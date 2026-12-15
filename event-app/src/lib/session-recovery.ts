import type {
  AuthChangeEvent,
  Session,
  SupabaseClient,
} from "@supabase/supabase-js";

type Auth = Pick<SupabaseClient["auth"], "refreshSession">;
type Fetch = typeof globalThis.fetch;
type IssueKind = "clock" | "retry" | "signin";
type Issue = { kind: IssueKind; userId: string };

export const retrySessionReadsEvent = "svdt:retry-session-reads";

export const sessionMessages: Record<IssueKind, string> = {
  clock:
    "Databázová služba zatím nepřijala čas vydání přihlášení. Po chvíli zkus načíst údaje znovu.",
  retry: "Přihlášení se teď nepodařilo ověřit. Zkus to znovu.",
  signin:
    "Přihlášení vypršelo. Přihlas se znovu stejným účtem, aby ses mohl vrátit k rozepsané práci.",
};

const readRpcs = new Set([
  "budget_items",
  "crew_brigades_board",
  "crew_finance",
  "crew_member_directory",
  "crew_role",
  "crew_shift_names",
  "crew_staffing",
  "crew_transfer_history_index",
  "crew_transfer_history_row",
  "operations_registration_access",
  "partner_directory",
  "partner_amounts",
  "partner_invoices",
  "partner_ledger",
  "partner_ledger_details",
  "partner_payment_receipt",
]);

const terminalRefreshErrors = new Set([
  "refresh_token_not_found",
  "refresh_token_already_used",
  "session_not_found",
  "session_expired",
  "invalid_grant",
]);

type ServiceError = {
  code?: string;
  error_code?: string;
  error?: string;
  message?: string;
};

async function responseError(response: Response): Promise<ServiceError> {
  try {
    return (await response.clone().json()) ?? {};
  } catch {
    return {};
  }
}

function jwtFailure(error: ServiceError) {
  if (error.code !== "PGRST303" && error.code !== "PGRST301") return null;
  const message = error.message ?? "";
  if (/^jwt (issued at future|not yet valid)\b/i.test(message)) return "clock";
  if (/^jwt expired\b/i.test(message)) return "expired";
  return null;
}

function localResponse(kind: IssueKind, read: boolean) {
  // Existing adapters interpret raw 401/403 as authorization loss and clear drafts.
  // This response represents only errors already identified as session failures.
  return Response.json(
    {
      code: "SVDT_SESSION_" + kind.toUpperCase(),
      message:
        sessionMessages[kind] +
        (!read && kind !== "signin"
          ? " Uložení můžeš zopakovat ve formuláři."
          : ""),
    },
    { status: 400 },
  );
}

async function settle(ms: number, signal?: AbortSignal | null) {
  signal?.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", abort, { once: true });
  });
}

export async function retryAuthRead<
  T extends { error: null | { name?: string; status?: number } },
>(read: () => Promise<T>) {
  const result = await read();
  if (
    result.error &&
    (result.error.name === "AuthRetryableFetchError" ||
      [502, 503, 504].includes(result.error.status ?? 0))
  ) {
    await settle(350);
    return read();
  }
  return result;
}

export function createSessionRecovery(
  getAuth: () => Auth | undefined,
  transport: Fetch = (input, init) => globalThis.fetch(input, init),
) {
  let session: Session | null = null;
  let issue: Issue | null = null;
  let blockedToken: string | undefined;
  let sessionEpoch = 0;
  let snapshot: { issue: Issue | null; userId: string | null } = {
    issue: null,
    userId: null,
  };
  let refresh: { epoch: number; pending: Promise<Session | null> } | undefined;
  const listeners = new Set<() => void>();

  function publish(next: Issue | null) {
    const userId = session?.user.id ?? null;
    if (
      issue?.kind === next?.kind &&
      issue?.userId === next?.userId &&
      snapshot.userId === userId
    )
      return;
    issue = next;
    snapshot = { issue, userId };
    listeners.forEach((listen) => listen());
  }

  function observe(event: AuthChangeEvent, next: Session | null) {
    const before = session?.user.id ?? issue?.userId;
    session = next;
    if (event === "SIGNED_OUT" && issue?.kind === "signin") {
      publish(issue);
      return;
    }
    if (before !== next?.user.id) {
      sessionEpoch++;
      blockedToken = undefined;
      publish(null);
    } else if (
      next &&
      issue?.kind === "signin" &&
      next.access_token !== blockedToken
    ) {
      blockedToken = undefined;
      publish(null);
    }
  }

  function refreshAccess(userId: string, token: string, epoch: number) {
    if (session?.user.id !== userId || sessionEpoch !== epoch)
      return Promise.resolve(null);
    if (session.access_token !== token) return Promise.resolve(session);
    if (refresh?.epoch === epoch) return refresh.pending;
    const pending = (async () => {
      try {
        const result = await getAuth()?.refreshSession();
        if (result?.data.session?.user.id === userId && sessionEpoch === epoch)
          return result.data.session;
      } catch {
        // Keep the draft and let the user retry a failed refresh.
      }
      return null;
    })();
    refresh = { pending, epoch };
    void pending.finally(() => {
      if (refresh?.pending === pending) refresh = undefined;
    });
    return pending;
  }

  function fetchFor(baseUrl: string): Fetch {
    const base = new URL(baseUrl.replace(/\/?$/, "/"));
    const restPath = new URL("rest/v1/", base).pathname;
    const tokenPath = new URL("auth/v1/token", base).pathname;
    return async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.origin !== base.origin) return transport(input, init);
      const owner = session?.user.id;
      const epoch = sessionEpoch;

      if (
        url.pathname === tokenPath &&
        url.searchParams.get("grant_type") === "refresh_token"
      ) {
        const response = await transport(input, init);
        if (
          owner &&
          epoch === sessionEpoch &&
          [400, 401, 403].includes(response.status)
        ) {
          const error = await responseError(response);
          const code = error.error_code ?? error.code ?? error.error ?? "";
          if (
            epoch === sessionEpoch &&
            session &&
            (refresh?.epoch === epoch ||
              (session.expires_at ?? Infinity) * 1000 <= Date.now()) &&
            terminalRefreshErrors.has(code)
          ) {
            blockedToken = session.access_token;
            publish({ kind: "signin", userId: owner });
          }
        }
        return response;
      }

      if (!url.pathname.startsWith(restPath)) return transport(input, init);
      if (
        issue?.kind === "signin" &&
        (!session || session.access_token === blockedToken)
      )
        return localResponse("signin", true);

      const token = session?.access_token;
      const headers = new Headers(
        init?.headers ?? (input instanceof Request ? input.headers : undefined),
      );
      const sameAccount = () =>
        sessionEpoch === epoch && session?.user.id === owner;
      const method = (
        init?.method ?? (input instanceof Request ? input.method : "GET")
      ).toUpperCase();
      const resource = url.pathname.slice(restPath.length);
      const read =
        method === "GET" ||
        method === "HEAD" ||
        (method === "POST" &&
          resource.startsWith("rpc/") &&
          readRpcs.has(resource.slice(4)));
      const signal =
        init?.signal ?? (input instanceof Request ? input.signal : undefined);

      // SDK requests are URL + init. Avoid replaying an arbitrary Request body.
      let response = await transport(input, init);
      if (
        !owner ||
        !token ||
        headers.get("Authorization") !== `Bearer ${token}` ||
        response.status !== 401
      )
        return response;

      let failure = jwtFailure(await responseError(response));
      if (!failure) return response;
      if (!sameAccount())
        return localResponse(
          issue?.kind === "signin" && issue.userId === owner
            ? "signin"
            : "retry",
          read,
        );
      if (failure === "clock" && read && !(input instanceof Request)) {
        for (const delay of [350, 1000]) {
          await settle(delay, signal);
          if (!sameAccount())
            return localResponse(
              issue?.kind === "signin" && issue.userId === owner
                ? "signin"
                : "retry",
              read,
            );
          response = await transport(input, init);
          failure =
            response.status === 401
              ? jwtFailure(await responseError(response))
              : null;
          if (failure !== "clock") break;
        }
        if (!failure) return response;
      }

      if (failure === "expired") {
        const renewed = await refreshAccess(owner, token, epoch);
        signal?.throwIfAborted();
        if (renewed && sameAccount()) {
          if (!read || input instanceof Request)
            return localResponse("retry", false);
          headers.set("Authorization", `Bearer ${renewed.access_token}`);
          response = await transport(input, { ...init, headers });
          failure =
            response.status === 401
              ? jwtFailure(await responseError(response))
              : null;
          if (!failure) return response;
        }
      }

      if (sessionEpoch !== epoch) return localResponse("retry", read);
      const kind =
        issue?.kind === "signin"
          ? "signin"
          : failure === "clock"
            ? "clock"
            : "retry";
      publish({ kind, userId: owner });
      return localResponse(kind, read);
    };
  }

  return {
    observe,
    fetchFor,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    keepWorkspace(userId: string | null) {
      return !!userId && issue?.kind === "signin" && issue.userId === userId;
    },
    loadAgain(userId: string) {
      if (session?.user.id !== userId || session.access_token === blockedToken)
        return false;
      publish(null);
      window.dispatchEvent(new Event(retrySessionReadsEvent));
      return true;
    },
    abandon() {
      blockedToken = undefined;
      publish(null);
    },
  };
}
