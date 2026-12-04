import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { errorHandler, validationError } from "@/lib/errors";
import { MAX_MEDIA_BYTES, MEDIA_EXTENSIONS, mediaDirectory } from "@/lib/studio/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) throw validationError("Aucun fichier reçu");
    if (!file.type.startsWith("video/")) {
      throw validationError("Seuls les fichiers vidéo sont acceptés");
    }
    if (file.size === 0) throw validationError("Le fichier est vide");
    if (file.size > MAX_MEDIA_BYTES) {
      throw validationError("Fichier trop volumineux (200 Mo maximum)");
    }

    const extension = path.extname(file.name).toLowerCase();
    const safeExtension = MEDIA_EXTENSIONS.includes(extension) ? extension : ".mp4";
    const fileName = `${randomUUID()}${safeExtension}`;

    const directory = mediaDirectory();
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, fileName), Buffer.from(await file.arrayBuffer()));

    return NextResponse.json({
      success: true,
      data: { url: `/api/studio/media/${fileName}` },
    });
  } catch (error) {
    return errorHandler(error);
  }
}
