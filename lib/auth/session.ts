import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { unauthorizedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

/** Origine publique de la requête (derrière le proxy de prévisualisation). */
export function requestOrigin(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto =
    request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return host ? `${proto}://${host}` : request.nextUrl.origin;
}

export function requestIsSecure(request: NextRequest) {
  return requestOrigin(request).startsWith("https://");
}

export const SESSION_COOKIE = "vf_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

type SessionPayload = { uid: string; exp: number };

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  picture_url: string | null;
};

function authSecret() {
  return process.env.AUTH_SECRET?.trim() || null;
}

function sign(body: string, secret: string) {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

/** Jeton de session signé (HMAC SHA-256) : `payload.signature`. */
export function signSessionToken(userId: string, now = Date.now()): string | null {
  const secret = authSecret();
  if (!secret) return null;
  const payload: SessionPayload = {
    uid: userId,
    exp: Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function verifySessionToken(token: string, now = Date.now()): string | null {
  const secret = authSecret();
  if (!secret) return null;

  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  const expected = Buffer.from(sign(body, secret));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    if (!payload.uid || typeof payload.exp !== "number") return null;
    if (payload.exp * 1000 <= now) return null;
    return payload.uid;
  } catch {
    return null;
  }
}

/** Utilisateur associé au cookie de session (null si absent, invalide ou expiré). */
export async function sessionUserFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const userId = verifySessionToken(token);
  if (!userId) return null;

  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, picture_url: true },
  });
}

/** Exige une session valide : lève une erreur 401 sinon. */
export async function requireSessionUser(request: NextRequest): Promise<SessionUser> {
  const user = await sessionUserFromToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!user) throw unauthorizedError("Connectez-vous pour accéder au studio");
  return user;
}

export function sessionCookie(token: string, secure: boolean) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure,
  };
}
