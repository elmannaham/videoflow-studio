import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, conflictError, errorHandler, validationError } from "@/lib/errors";
import { hashPassword, isValidEmail, normalizeEmail } from "@/lib/auth/password";
import { requestIsSecure, sessionCookie, signSessionToken } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Création de compte email / mot de passe. */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
      password?: unknown;
    } | null;
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === "string" ? body.password : "";

    if (!isValidEmail(email)) throw validationError("Adresse email invalide");
    if (password.length < 8) throw validationError("Mot de passe : 8 caractères minimum");

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) throw conflictError("Un compte existe déjà avec cet email");

    const user = await prisma.user.create({
      data: {
        email,
        password_hash: hashPassword(password),
        name: email.split("@")[0],
      },
    });

    const token = signSessionToken(user.id);
    if (!token) {
      throw new ApiError(500, "Session non configurée (AUTH_SECRET manquant)", "AUTH_NOT_CONFIGURED");
    }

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
