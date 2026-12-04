import { NextRequest, NextResponse } from "next/server";
import { errorHandler } from "@/lib/errors";
import { requireSessionUser } from "@/lib/auth/session";
import { listExportPresets } from "@/lib/studio/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireSessionUser(request);
    const presets = await listExportPresets();
    return NextResponse.json({ success: true, data: presets });
  } catch (error) {
    return errorHandler(error);
  }
}
