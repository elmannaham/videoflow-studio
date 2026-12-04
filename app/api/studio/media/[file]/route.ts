import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { errorHandler } from "@/lib/errors";
import { requireSessionUser } from "@/lib/auth/session";
import { mediaContentType, mediaDirectory } from "@/lib/studio/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ file: string }>;
}

function notFound() {
  return new NextResponse("Média introuvable", { status: 404 });
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    await requireSessionUser(request);
  } catch (error) {
    return errorHandler(error);
  }

  const { file } = await params;
  const fileName = path.basename(file);

  if (!/^[a-z0-9-]+\.[a-z0-9]+$/i.test(fileName)) return notFound();

  const fullPath = path.join(mediaDirectory(), fileName);
  let size: number;
  try {
    const info = await stat(fullPath);
    if (!info.isFile()) return notFound();
    size = info.size;
  } catch {
    return notFound();
  }

  const headers = new Headers({
    "Content-Type": mediaContentType(fileName),
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  });

  // Lecture partielle : nécessaire pour que le lecteur vidéo puisse se déplacer.
  const range = request.headers.get("range");
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    const start = match?.[1] ? Number(match[1]) : 0;
    const end = match?.[2] ? Math.min(Number(match[2]), size - 1) : size - 1;

    if (!match || start > end || start >= size) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` },
      });
    }

    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));

    return new NextResponse(
      Readable.toWeb(createReadStream(fullPath, { start, end })) as ReadableStream,
      { status: 206, headers }
    );
  }

  headers.set("Content-Length", String(size));

  return new NextResponse(Readable.toWeb(createReadStream(fullPath)) as ReadableStream, {
    status: 200,
    headers,
  });
}
