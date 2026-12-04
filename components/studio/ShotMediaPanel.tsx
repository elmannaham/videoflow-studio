"use client";

import { useRef, useState } from "react";
import { Film, Link2, Loader2, Upload, X } from "lucide-react";
import { Button, Field, Panel, TextInput } from "./ui";

type Props = {
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
};

/** Import du média du plan : fichier vidéo (stocké côté serveur) ou lien de partage. */
export default function ShotMediaPanel({ value, busy, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/studio/media", { method: "POST", body });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.success === false) {
        throw new Error(payload.error || "Import impossible");
      }
      onChange(payload.data.url as string);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Import impossible");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <Panel
      title="Média du plan"
      subtitle="Importez une vidéo ou collez un lien de partage"
      action={<Film size={14} className="text-violet-300" />}
    >
      <div className="space-y-3">
        {value ? (
          <div className="relative overflow-hidden rounded-lg bg-black ring-1 ring-inset ring-white/10">
            <video
              src={value}
              controls
              preload="metadata"
              className="h-40 w-full bg-black object-contain"
            />
            <Button
              variant="danger"
              className="absolute right-2 top-2 h-7 px-2"
              onClick={() => onChange("")}
              disabled={busy || uploading}
              title="Retirer le média du plan"
            >
              <X size={12} /> Retirer
            </Button>
          </div>
        ) : (
          <div className="flex h-32 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-[#0a0a0f] text-center">
            <Film size={20} className="text-zinc-600" />
            <p className="text-[11px] text-zinc-500">Aucune vidéo importée pour ce plan</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="video/*"
            className="sr-only"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
          <Button
            variant="ghost"
            onClick={() => inputRef.current?.click()}
            disabled={uploading || busy}
          >
            {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            {uploading ? "Import en cours…" : "Importer une vidéo"}
          </Button>
          <span className="text-[11px] text-zinc-600">MP4, WebM, MOV · 200 Mo max.</span>
        </div>

        <Field
          label="Ou lien de partage"
          hint="Lien direct vers un fichier vidéo (Flow Music, Drive, stockage objet)"
        >
          <div className="flex items-center gap-2">
            <Link2 size={13} className="shrink-0 text-zinc-500" />
            <TextInput
              value={value}
              onChange={(event) => onChange(event.target.value)}
              placeholder="https://…/video.mp4"
            />
          </div>
        </Field>

        {error && <p className="text-[11px] text-rose-300">{error}</p>}
        <p className="text-[11px] text-zinc-600">
          Enregistrez le plan pour appliquer le média au montage.
        </p>
      </div>
    </Panel>
  );
}
