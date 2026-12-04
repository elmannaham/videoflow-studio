"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, LogIn, LogOut } from "lucide-react";
import { Button, Field, TextInput, cx } from "./ui";

type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  picture_url: string | null;
};

type SessionState = {
  configured: boolean;
  user: SessionUser | null;
  redirect_uri: string;
};

type Mode = "login" | "register";

function GoogleMark() {
  return (
    <span aria-hidden className="text-[13px] font-bold leading-none text-[#4285F4]">
      G
    </span>
  );
}

/** Connexion : email / mot de passe ou Google. Les médias importés sont rattachés au compte. */
export default function AccountBar() {
  const [session, setSession] = useState<SessionState | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/auth/session", { cache: "no-store" });
    const payload = await response.json().catch(() => null);
    if (payload?.success) setSession(payload.data as SessionState);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(mode === "login" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.success === false) {
        throw new Error(payload.error || "Connexion impossible");
      }
      setEmail("");
      setPassword("");
      setOpen(false);
      await load();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Connexion impossible");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (!session) return null;

  if (session.user) {
    const label = session.user.name || session.user.email;
    return (
      <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0a0a0f] py-1 pl-1 pr-1.5">
        {session.user.picture_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={session.user.picture_url}
            alt=""
            referrerPolicy="no-referrer"
            className="h-7 w-7 rounded-md object-cover"
          />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-violet-500/20 text-xs font-semibold text-violet-200">
            {label.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 leading-tight">
          <p className="max-w-[150px] truncate text-xs font-semibold text-zinc-100">{label}</p>
          <p className="max-w-[150px] truncate text-[10px] text-zinc-500">{session.user.email}</p>
        </div>
        <button
          type="button"
          onClick={signOut}
          disabled={busy}
          aria-label="Se déconnecter"
          title="Se déconnecter"
          className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200 disabled:opacity-40"
        >
          <LogOut size={13} />
        </button>
      </div>
    );
  }

  return (
    <div className={cx("flex flex-wrap items-center gap-2", open && "basis-full")}>
      <Button
        variant="ghost"
        className="h-9"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <LogIn size={13} /> Se connecter
      </Button>

      {open && (
        <div className="w-full rounded-xl border border-white/10 bg-[#0a0a0f] p-3">
          <div className="flex w-fit items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
            {(["login", "register"] as Mode[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode(value);
                  setError(null);
                }}
                aria-pressed={mode === value}
                className={cx(
                  "rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition",
                  mode === value
                    ? "bg-violet-500/20 text-violet-200 ring-1 ring-inset ring-violet-500/40"
                    : "text-zinc-500 hover:text-zinc-200"
                )}
              >
                {value === "login" ? "Se connecter" : "Créer un compte"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-2">
            <Field label="Email" className="min-w-[200px] flex-1">
              <TextInput
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="vous@exemple.com"
                className="h-9"
              />
            </Field>
            <Field label="Mot de passe" className="min-w-[180px] flex-1">
              <TextInput
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={mode === "register" ? "8 caractères minimum" : "Votre mot de passe"}
                className="h-9"
              />
            </Field>
            <Button
              type="submit"
              variant="primary"
              className="h-9"
              disabled={busy || !email.trim() || password.length < (mode === "register" ? 8 : 1)}
            >
              {busy ? <Loader2 size={13} className="animate-spin" /> : <LogIn size={13} />}
              {mode === "login" ? "Se connecter" : "Créer le compte"}
            </Button>
          </form>

          {error && <p className="mt-2 text-[11px] text-rose-300">{error}</p>}

          <div className="mt-3 border-t border-white/[0.06] pt-3">
            {session.configured ? (
              <a
                href="/api/auth/google/start"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-zinc-200 transition hover:bg-white/[0.08]"
              >
                <GoogleMark /> Continuer avec Google
              </a>
            ) : (
              <div className="text-[11px] leading-relaxed text-zinc-500">
                <span className="font-semibold text-zinc-300">Google non configuré</span> —
                renseignez <code className="text-zinc-300">GOOGLE_CLIENT_ID</code> et{" "}
                <code className="text-zinc-300">GOOGLE_CLIENT_SECRET</code> pour l&apos;activer.
                <code className="mt-1 block break-all rounded-md bg-black/40 p-2 text-[10px] text-violet-200">
                  {session.redirect_uri}
                </code>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
