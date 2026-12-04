import { NextRequest, NextResponse } from "next/server";
import { errorHandler } from "@/lib/errors";
import { googleConfig, googleRedirectUri } from "@/lib/auth/google";
import { SESSION_COOKIE, sessionUserFromToken } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await sessionUserFromToken(request.cookies.get(SESSION_COOKIE)?.value);

    return NextResponse.json({
      success: true,
      data: {
        configured: Boolean(googleConfig()),
        user,
        redirect_uri: googleRedirectUri(request),
      },
    });
  } catch (error) {
    return errorHandler(error);
  }
}
