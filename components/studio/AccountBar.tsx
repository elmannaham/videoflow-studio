"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn, LogOut } from "lucide-react";
import AuthForm, { type SessionState } from "./AuthForm";
import { Button, cx } from "./ui";

/** Compte connecté : nom, déconnexion, et formulaire de connexion si déconnecté. */
export default function AccountBar() {
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/auth/session", { cache: "no-store" });
    const payload = await response.json().catch(() => null);
    if (payload?.success) setSession(payload.data as SessionState);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      // Le serveur réaffiche l'écran de connexion du studio.
      router.refresh();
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
          <AuthForm
            session={session}
            onAuthenticated={async () => {
              setOpen(false);
              await load();
            }}
          />
        </div>
      )}
    </div>
  );
}
