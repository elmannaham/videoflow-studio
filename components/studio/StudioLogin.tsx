"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clapperboard, Loader2, LockKeyhole } from "lucide-react";
import AuthForm, { type SessionState } from "./AuthForm";

/** Écran d'accès au studio : la connexion est obligatoire. */
export default function StudioLogin() {
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (!cancelled && payload?.success) setSession(payload.data as SessionState);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#08080b] px-4 py-10 text-zinc-300">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#15151c] via-[#111116] to-[#0e0e13] p-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300 ring-1 ring-inset ring-violet-500/30">
            <Clapperboard size={18} />
          </span>
          <div className="leading-tight">
            <p className="font-display text-sm font-semibold tracking-tight text-white">
              VideoFlow Studio
            </p>
            <p className="text-[11px] text-zinc-500">Studio privé · accès réservé aux comptes</p>
          </div>
        </div>

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5">
          <LockKeyhole size={14} className="mt-0.5 shrink-0 text-violet-300" />
          <p className="text-xs leading-relaxed text-zinc-400">
            Connectez-vous pour accéder au studio et à vos projets.
          </p>
        </div>

        <div className="mt-4">
          {session ? (
            <AuthForm
              session={session}
              autoFocus
              onAuthenticated={() => router.refresh()}
            />
          ) : (
            <div className="flex items-center justify-center py-6 text-sm text-zinc-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Chargement…
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
