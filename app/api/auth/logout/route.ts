import { NextRequest, NextResponse } from "next/server";
import { errorHandler } from "@/lib/errors";
import { SESSION_COOKIE } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const response = NextResponse.json({ success: true, data: { signedOut: true } });
    response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    return errorHandler(error);
  }
}
