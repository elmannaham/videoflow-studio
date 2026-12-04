"use client";

import { useCallback, useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { Button, cx } from "./ui";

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

function GoogleMark() {
  return (
    <span aria-hidden className="text-[13px] font-bold leading-none text-[#4285F4]">
      G
    </span>
  );
}

/** Connexion Google : identifie l'utilisateur et rattache les médias importés à son compte. */
export default function AccountBar() {
  const [session, setSession] = useState<SessionState | null>(null);
  const [showSetup, setShowSetup] = useState(false);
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

  if (!session.configured) {
    return (
      <div className={cx("flex flex-wrap items-center gap-2", showSetup && "basis-full")}>
        <Button
          variant="ghost"
          className="h-9"
          onClick={() => setShowSetup((value) => !value)}
          title="Renseignez GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET"
        >
          <GoogleMark /> Google à configurer
        </Button>
        {showSetup && (
          <div className="w-full rounded-xl border border-white/10 bg-[#0a0a0f] p-3 text-[11px] leading-relaxed text-zinc-400">
            <p className="font-semibold text-zinc-200">Connecter un compte Google</p>
            <p className="mt-1">
              Renseignez <code className="text-zinc-300">GOOGLE_CLIENT_ID</code> et{" "}
              <code className="text-zinc-300">GOOGLE_CLIENT_SECRET</code> (Google Cloud Console →
              Identifiants OAuth), puis redémarrez le studio.
            </p>
            <p className="mt-2 text-zinc-500">URI de redirection autorisée :</p>
            <code className="mt-1 block break-all rounded-md bg-black/40 p-2 text-[10px] text-violet-200">
              {session.redirect_uri}
            </code>
          </div>
        )}
      </div>
    );
  }

  return (
    <a
      href="/api/auth/google/start"
      className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-zinc-200 transition hover:bg-white/[0.08]"
    >
      <GoogleMark /> Se connecter avec Google
    </a>
  );
}
