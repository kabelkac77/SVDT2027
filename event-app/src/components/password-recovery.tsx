"use client";
import { ThemeSwitch } from "@/components/theme-switch";
import { appPath } from "@/lib/app-path";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/lib/backend";
import {
  passwordProblem,
  recoveryRequestNotice,
} from "@/lib/password-recovery";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || sent) return;
    const db = supabase();
    if (!db) {
      setError("Obnova hesla čeká na dokončení nastavení aplikace.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      // Use the application's root callback, also supported by the existing Site URL.
      // Both login entry points forward recovery fragments before loading any data.
      const result = await db.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}${appPath("/")}`,
      });
      if (result.error) {
        setError(
          result.error.status === 429
            ? "Příliš mnoho požadavků. Počkej chvíli a zkus to znovu."
            : "E-mail se nepodařilo odeslat. Zkus to později nebo kontaktuj správce.",
        );
      } else {
        setEmail("");
        setSent(true);
      }
    } catch {
      setError(
        "E-mail se nepodařilo odeslat. Zkontroluj připojení a zkus to znovu.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <main className="auth">
          <ThemeSwitch />
      <a className="wordmark" href={appPath("/")}>
        SVDT<span>ORGANIZACE</span>
      </a>
      <h1>Zapomenuté heslo</h1>
      {sent ? (
        <p role="status">{recoveryRequestNotice}</p>
      ) : (
        <form onSubmit={submit}>
          <p>
            Zadej e-mail svého účtu. Pošleme ti odkaz pro nastavení nového
            hesla.
          </p>
          <label>
            E-mail
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={500}
              value={email}
              disabled={busy}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Odesílám…" : "Poslat odkaz pro obnovu hesla"}
          </button>
        </form>
      )}
      <div className="auth-links">
        <a href={appPath("/")}>Zpět k přihlášení</a>
      </div>
    </main>
  );
}

export function ResetPassword() {
  const [state, setState] = useState<"checking" | "ready" | "invalid" | "done">(
    "checking",
  );
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false),
    identity = useRef<string | null>(null),
    completed = useRef(false),
    live = useRef(false),
    epoch = useRef(0);
  const passwordInput = useRef<HTMLInputElement>(null),
    confirmationInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    live.current = true;
    const ticket = ++epoch.current;
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const callbackError = fragment.has("error") || fragment.has("error_code");
    const db = supabase();
    const cleanUrl = () =>
      window.history.replaceState(null, "", window.location.pathname);
    if (!db || callbackError) {
      cleanUrl();
      setState("invalid");
      return () => {
        live.current = false;
        epoch.current++;
      };
    }
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((event, session) => {
      if (!live.current || completed.current) return;
      if (
        event === "SIGNED_OUT" ||
        (identity.current &&
          session?.user.id &&
          identity.current !== session.user.id)
      ) {
        epoch.current++;
        identity.current = null;
        setPassword("");
        setConfirmation("");
        setState("invalid");
      }
    });
    // getUser validates the session with Auth; a URL fragment alone never enables a password change.
    db.auth
      .getUser()
      .then(({ data, error }) => {
        if (!live.current || epoch.current !== ticket) return;
        cleanUrl();
        identity.current = error ? null : (data.user?.id ?? null);
        setState(identity.current ? "ready" : "invalid");
      })
      .catch(() => {
        if (live.current && epoch.current === ticket) {
          cleanUrl();
          setState("invalid");
        }
      });
    return () => {
      live.current = false;
      epoch.current++;
      subscription.unsubscribe();
    };
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || state !== "ready" || !identity.current) return;
    const problem = passwordProblem(password, confirmation);
    if (problem) {
      setError(problem);
      (password.length < 8
        ? passwordInput
        : confirmationInput
      ).current?.focus();
      return;
    }
    const db = supabase();
    if (!db) {
      setState("invalid");
      return;
    }
    const actor = identity.current,
      ticket = epoch.current;
    const current = () =>
      live.current && epoch.current === ticket && identity.current === actor;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { error } = await db.auth.updateUser({ password });
      if (!current()) return;
      if (error) {
        setError(
          error.code === "same_password"
            ? "Zvol jiné heslo než dosud."
            : error.code === "weak_password"
              ? "Heslo nesplňuje požadavky služby. Zvol silnější heslo."
              : "Heslo se nepodařilo změnit. Zkus to znovu nebo si vyžádej nový odkaz.",
        );
        return;
      }
      completed.current = true;
      identity.current = null;
      setPassword("");
      setConfirmation("");
      setState("done");
      // Password change already succeeded. A logout failure must not report it as a failed change.
      try {
        await db.auth.signOut({ scope: "local" });
      } catch {
        /* User can continue with the existing authenticated session. */
      }
    } catch {
      if (current())
        setError(
          "Výsledek změny hesla se nepodařilo ověřit. Zkus se přihlásit novým heslem, případně si vyžádej nový odkaz.",
        );
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }
  return (
    <main className="auth">
          <ThemeSwitch />
      <a className="wordmark" href={appPath("/")}>
        SVDT<span>ORGANIZACE</span>
      </a>
      <h1>Nové heslo</h1>
      {state === "checking" && (
        <p role="status">Ověřuji odkaz pro obnovu hesla…</p>
      )}
      {state === "invalid" && (
        <>
          <p role="alert">
            Odkaz je neplatný nebo vypršel. Vyžádej si nový odkaz pro obnovu
            hesla.
          </p>
          <a href={appPath("/zapomenute-heslo")}>Poslat nový odkaz</a>
        </>
      )}
      {state === "ready" && (
        <form onSubmit={submit}>
          <p>Zvol si nové heslo, alespoň 8 znaků.</p>
          <label>
            Nové heslo
            <input
              ref={passwordInput}
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              disabled={busy}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label>
            Nové heslo znovu
            <input
              ref={confirmationInput}
              name="confirmation"
              type="password"
              autoComplete="new-password"
              required
              value={confirmation}
              disabled={busy}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Ukládám…" : "Uložit nové heslo"}
          </button>
        </form>
      )}
      {state === "done" && (
        <>
          <p role="status">
            Heslo bylo změněno. Pokračuj do aplikace s novým heslem.
          </p>
          <a href={appPath("/")}>Pokračovat do Partnerů</a>
        </>
      )}
      {state !== "done" && (
        <div className="auth-links">
          <a href={appPath("/")}>Zpět k přihlášení</a>
        </div>
      )}
    </main>
  );
}
