"use client";

import { Check, Eye, Pencil, X } from "lucide-react";
import type { SceneShot } from "@prisma/client";
import { RENDER_STATUS_META, SHOT_TYPE_META } from "@/lib/studio/constants";
import { formatDuration, formatTimecode } from "@/lib/studio/plan";
import { Badge, Button, cx } from "./ui";

type Props = {
  shot: SceneShot | null;
  timecode: number;
  busy: boolean;
  onToggleActive: (id: string, isActive: boolean) => void;
  onSelect: (id: string) => void;
};

/** Moniteur d'aperçu : montre le média du plan sous la tête de lecture. */
export default function TimelinePreview({
  shot,
  timecode,
  busy,
  onToggleActive,
  onSelect,
}: Props) {
  const type = shot ? SHOT_TYPE_META[shot.shot_type] : null;
  const status = shot ? RENDER_STATUS_META[shot.render_status] : null;

  return (
    <div className="flex items-center gap-3 border-t border-white/[0.06] px-4 py-3">
      <div className="relative flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#0a0a0f] ring-1 ring-inset ring-white/10">
        {shot?.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot.thumbnail_url} alt="" className="h-full w-full object-cover" />
        ) : shot?.media_url ? (
          <video
            src={`${shot.media_url}#t=0.1`}
            muted
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
          />
        ) : (
          <Eye size={16} className="text-zinc-600" />
        )}
        <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 py-0.5 font-mono text-[9px] font-semibold text-zinc-200">
          {formatTimecode(Math.floor(timecode))}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
          Aperçu du plan
        </p>
        {shot && type && status ? (
          <>
            <p className="truncate text-sm font-medium text-zinc-100">{shot.title}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Badge className={type.badge}>{type.label}</Badge>
              <span className="text-[11px] text-zinc-500">
                {formatDuration(shot.duration_seconds)}
              </span>
              <span className="text-[11px] text-zinc-600">· {status.label}</span>
              {!shot.is_active && (
                <span className="text-[11px] text-amber-300/80">hors montage</span>
              )}
            </div>
          </>
        ) : (
          <p className="mt-1 text-xs text-zinc-500">
            Aucun plan actif sous la tête de lecture.
          </p>
        )}
      </div>

      {shot && (
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant={shot.is_active ? "ghost" : "subtle"}
            className={cx("h-8 px-2", shot.is_active && "border-violet-400/40 text-violet-100")}
            aria-pressed={shot.is_active}
            aria-label={
              shot.is_active
                ? `Retirer ${shot.title} du montage`
                : `Ajouter ${shot.title} au montage`
            }
            title={shot.is_active ? "Retirer du montage" : "Ajouter au montage"}
            disabled={busy}
            onClick={() => onToggleActive(shot.id, !shot.is_active)}
          >
            {shot.is_active ? <Check size={13} /> : <X size={13} />}
            <span className="hidden sm:inline">
              {shot.is_active ? "Au montage" : "Hors montage"}
            </span>
          </Button>
          <Button
            variant="subtle"
            className="h-8 px-2"
            title="Ouvrir ce plan dans l'éditeur"
            onClick={() => onSelect(shot.id)}
          >
            <Pencil size={13} />
            <span className="hidden sm:inline">Éditer</span>
          </Button>
        </div>
      )}
    </div>
  );
}
