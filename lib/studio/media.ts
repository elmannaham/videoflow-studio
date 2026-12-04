import path from "node:path";

/** Taille maximale d'une vidéo importée (200 Mo). */
export const MAX_MEDIA_BYTES = 200 * 1024 * 1024;

export const MEDIA_EXTENSIONS = [".mp4", ".webm", ".mov", ".m4v", ".ogv"];

const CONTENT_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".ogv": "video/ogg",
};

/**
 * Dossier de stockage des vidéos importées. Hors du dépôt par défaut
 * (`.uploads/`, ignoré par Git) ; surchargeable via STUDIO_UPLOAD_DIR pour
 * monter un volume persistant.
 */
export function mediaDirectory() {
  return process.env.STUDIO_UPLOAD_DIR || path.join(process.cwd(), ".uploads");
}

export function mediaContentType(fileName: string) {
  return CONTENT_TYPES[path.extname(fileName).toLowerCase()] ?? "application/octet-stream";
}
