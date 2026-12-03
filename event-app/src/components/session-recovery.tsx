"use client";

import {
  createContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { appPath } from "@/lib/app-path";
import { sessionRecovery, supabase } from "@/lib/backend";
import { retryAuthRead, sessionMessages } from "@/lib/session-recovery";

export const SessionWorkspaceAvailable = createContext(true);

export function SessionRecovery({
  userId,
  loginPath,
  children,
}: {
  userId: string;
  loginPath: "/" | "/crew";
  children: ReactNode;
}) {
  const snapshot = useSyncExternalStore(
    sessionRecovery.subscribe,
    sessionRecovery.getSnapshot,
    () => null,
  );
  const issue = snapshot?.issue?.userId === userId ? snapshot.issue.kind : null;
  const needsSignIn = issue === "signin";
  const hideWorkspace = needsSignIn || snapshot?.userId !== userId;
  const dialog = useRef<HTMLDialogElement>(null);
  const wasHeld = useRef(false);
  const [checking, setChecking] = useState(false);
  const [hint, setHint] = useState("");

  useEffect(() => {
    const element = dialog.current!;
    if (issue && !element.open) element.showModal();
    if (!issue && element.open) element.close();
    if (wasHeld.current && !issue) sessionRecovery.loadAgain(userId);
    wasHeld.current = needsSignIn;
  }, [issue, needsSignIn, userId]);

  async function retry() {
    if (checking) return;
    if (!needsSignIn) {
      sessionRecovery.loadAgain(userId);
      return;
    }
    const client = supabase();
    if (!client) return;
    setChecking(true);
    setHint("");
    try {
      const { data } = await retryAuthRead(() => client.auth.getSession());
      if (!(
        data.session?.user.id === userId && sessionRecovery.loadAgain(userId)
      ))
        setHint(
          "Přihlášení zatím není k dispozici. Otevři přihlašovací stránku v nové záložce.",
        );
    } catch {
      setHint("Přihlášení se nepodařilo ověřit. Zkus to znovu.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <>
      <div hidden={hideWorkspace} inert={hideWorkspace}>
        <SessionWorkspaceAvailable.Provider value={!hideWorkspace && !issue}>
          {children}
        </SessionWorkspaceAvailable.Provider>
      </div>
      <dialog
        ref={dialog}
        className="panel session-recovery"
        aria-labelledby="session-recovery-title"
        onCancel={(event) => event.preventDefault()}
      >
        {issue && (
          <>
            <h2 id="session-recovery-title">Obnovení přihlášení</h2>
            <p role="alert">{sessionMessages[issue]}</p>
            {hint && <p role="status">{hint}</p>}
            <div className="form-actions">
              {needsSignIn && (
                <a
                  href={appPath(loginPath)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Přihlásit se v nové záložce ↗
                </a>
              )}
              <button
                type="button"
                onClick={() => void retry()}
                disabled={checking}
              >
                {checking ? "Ověřuji…" : "Zkusit znovu"}
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
