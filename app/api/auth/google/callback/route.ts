import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  OAUTH_REDIRECT_COOKIE,
  OAUTH_STATE_COOKIE,
  exchangeGoogleCode,
  googleConfig,
  googleRedirectUri,
} from "@/lib/auth/google";
import { requestIsSecure, sessionCookie, signSessionToken } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url));
}

/** Retour de Google : vérifie l'état, crée la session et enregistre l'utilisateur. */
export async function GET(request: NextRequest) {
  const config = googleConfig();
  if (!config) return redirectTo(request, "/?auth=unavailable");

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return redirectTo(request, "/?auth=error");
  }

  const redirectUri =
    request.cookies.get(OAUTH_REDIRECT_COOKIE)?.value ?? googleRedirectUri(request);

  try {
    const profile = await exchangeGoogleCode(config, code, redirectUri);

    // Rattache la connexion Google au compte email/mot de passe existant (même adresse).
    const existing = await prisma.user.findFirst({
      where: { OR: [{ google_sub: profile.sub }, { email: profile.email }] },
      select: { id: true },
    });

    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            google_sub: profile.sub,
            email: profile.email,
            name: profile.name,
            picture_url: profile.picture_url,
            last_login_at: new Date(),
          },
        })
      : await prisma.user.create({
          data: {
            google_sub: profile.sub,
            email: profile.email,
            name: profile.name,
            picture_url: profile.picture_url,
          },
        });

    const token = signSessionToken(user.id);
    if (!token) return redirectTo(request, "/?auth=unconfigured");

    const response = redirectTo(request, "/?auth=success");
    response.cookies.set(sessionCookie(token, requestIsSecure(request)));
    response.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    response.cookies.set(OAUTH_REDIRECT_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    console.error("Google sign-in failed:", error);
    return redirectTo(request, "/?auth=error");
  }
}
