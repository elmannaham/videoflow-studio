import { NextRequest, NextResponse } from "next/server";
import { errorHandler } from "@/lib/errors";
import { requireSessionUser } from "@/lib/auth/session";
import { deleteProject, getProject, updateProject } from "@/lib/studio/service";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    await requireSessionUser(request);
    const { id } = await params;
    const project = await getProject(id);
    return NextResponse.json({ success: true, data: project });
  } catch (error) {
    return errorHandler(error);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    await requireSessionUser(request);
    const { id } = await params;
    const body = await request.json();
    const project = await updateProject(id, body);
    return NextResponse.json({ success: true, data: project });
  } catch (error) {
    return errorHandler(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    await requireSessionUser(request);
    const { id } = await params;
    const result = await deleteProject(id);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return errorHandler(error);
  }
}
