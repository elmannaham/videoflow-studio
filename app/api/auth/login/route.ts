import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, errorHandler, unauthorizedError, validationError } from "@/lib/errors";
import { normalizeEmail, verifyPassword } from "@/lib/auth/password";
import { requestIsSecure, sessionCookie, signSessionToken } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Connexion email / mot de passe. */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
      password?: unknown;
    } | null;
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === "string" ? body.password : "";

    if (!email || !password) throw validationError("Email et mot de passe requis");

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw unauthorizedError("Email ou mot de passe incorrect");
    }

    const token = signSessionToken(user.id);
    if (!token) {
      throw new ApiError(500, "Session non configurée (AUTH_SECRET manquant)", "AUTH_NOT_CONFIGURED");
    }

    await prisma.user.update({ where: { id: user.id }, data: { last_login_at: new Date() } });

    const response = NextResponse.json({
      success: true,
      data: {
        user: { id: user.id, email: user.email, name: user.name, picture_url: user.picture_url },
      },
    });
    response.cookies.set(sessionCookie(token, requestIsSecure(request)));
    return response;
  } catch (error) {
    return errorHandler(error);
  }
}
