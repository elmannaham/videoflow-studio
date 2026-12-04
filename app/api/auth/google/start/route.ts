import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  OAUTH_REDIRECT_COOKIE,
  OAUTH_STATE_COOKIE,
  googleAuthUrl,
  googleConfig,
  googleRedirectUri,
} from "@/lib/auth/google";
import { requestIsSecure } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Démarre la connexion Google (OAuth 2.0, code d'autorisation). */
export async function GET(request: NextRequest) {
  const config = googleConfig();
  if (!config) {
    return new NextResponse(null, { status: 307, headers: { Location: "/?auth=unavailable" } });
  }

  const redirectUri = googleRedirectUri(request);
  const state = randomBytes(16).toString("hex");
  const response = NextResponse.redirect(googleAuthUrl(config, redirectUri, state));

  const cookieBase = {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600,
    secure: requestIsSecure(request),
  };
  response.cookies.set(OAUTH_STATE_COOKIE, state, cookieBase);
  response.cookies.set(OAUTH_REDIRECT_COOKIE, redirectUri, cookieBase);

  return response;
}
