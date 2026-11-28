"use client";

import { useEffect, useRef, useState } from "react";
import type { SceneShot, ShotType } from "@prisma/client";
import { SHOT_TYPE_META } from "@/lib/studio/constants";
import { formatDuration, formatTimecode } from "@/lib/studio/plan";
import { cx } from "./ui";

type Props = {
  shots: SceneShot[];
  selectedId: string | null;
  busy: boolean;
  onSelect: (id: string) => void;
  onReorder: (order: string[]) => void;
  onResize: (id: string, durationSeconds: number) => void;
};

const PX_PER_SECOND = 14;
const MIN_BLOCK_WIDTH = 64;
const MIN_DURATION = 1;
const MAX_DURATION = 600;

const BLOCK_SURFACE: Record<ShotType, string> = {
  GENERATION: "border-violet-500/30 bg-gradient-to-br from-violet-500/25 to-indigo-500/10",
  SWAP: "border-amber-500/30 bg-gradient-to-br from-amber-500/25 to-orange-500/10",
  EXISTING_CLIP: "border-sky-500/30 bg-gradient-to-br from-sky-500/25 to-cyan-500/10",
  EDIT: "border-emerald-500/30 bg-gradient-to-br from-emerald-500/25 to-teal-500/10",
};

type ResizeState = {
  id: string;
  startX: number;
  startDuration: number;
  duration: number;
};

export default function Timeline({
  shots,
  selectedId,
  busy,
  onSelect,
  onReorder,
  onResize,
}: Props) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const [resize, setResize] = useState<ResizeState | null>(null);
  const resizeRef = useRef<ResizeState | null>(null);
  resizeRef.current = resize;

  const resizeId = resize?.id ?? null;

  useEffect(() => {
    if (!resizeId) return;
    const initial = resizeRef.current;
    if (!initial) return;

    const onPointerMove = (event: PointerEvent) => {
      const delta = (event.clientX - initial.startX) / PX_PER_SECOND;
      const duration = Math.min(
        MAX_DURATION,
        Math.max(MIN_DURATION, Math.round(initial.startDuration + delta))
      );
      setResize((current) => (current ? { ...current, duration } : current));
    };

    const onPointerUp = () => {
      const current = resizeRef.current;
      setResize(null);
      if (current && current.duration !== current.startDuration) {
        onResize(current.id, current.duration);
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [resizeId, onResize]);

  let cursor = 0;
  const blocks = shots.map((shot) => {
    const start = cursor;
    if (shot.is_active) cursor += shot.duration_seconds;
    return { shot, start };
  });
  const total = cursor;

  function handleDrop(targetId: string) {
    const dragged = dragId;
    setDragId(null);
    setDropId(null);
    if (!dragged || dragged === targetId) return;

    const ids = shots.map((shot) => shot.id);
    const from = ids.indexOf(dragged);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;

    const order = [...ids];
    order.splice(from, 1);
    order.splice(to, 0, dragged);
    onReorder(order);
  }

  function startResize(shot: SceneShot, event: React.PointerEvent) {
    if (busy) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(shot.id);
    setResize({
      id: shot.id,
      startX: event.clientX,
      startDuration: shot.duration_seconds,
      duration: shot.duration_seconds,
    });
  }

  return (
    <section
      className={cx(
        "rounded-2xl border border-white/[0.07] bg-[#111116]",
        resize && "select-none"
      )}
    >
      <header className="flex items-start justify-between gap-3 border-b border-white/[0.06] px-4 py-3">
        <div>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
            Timeline
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            {shots.length} plan(s) · {formatDuration(total)} au montage
          </p>
        </div>
        <span className="rounded-md border border-white/10 bg-[#0a0a0f] px-2 py-1 font-mono text-[11px] font-semibold text-zinc-200">
          {formatTimecode(total)}
        </span>
      </header>

      <div className="overflow-x-auto px-4 pb-3 pt-3">
        {shots.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500">
            Aucun plan dans la timeline. Ajoutez un plan pour commencer le montage.
          </p>
        ) : (
          <div className="flex min-w-full items-start gap-1.5">
            {blocks.map(({ shot, start }) => {
              const meta = SHOT_TYPE_META[shot.shot_type];
              const selected = shot.id === selectedId;
              const isResizing = resize?.id === shot.id;
              const seconds = isResizing ? resize.duration : shot.duration_seconds;
              const width = Math.max(MIN_BLOCK_WIDTH, seconds * PX_PER_SECOND);

              return (
                <div
                  key={shot.id}
                  style={{ width }}
                  className="relative shrink-0"
                  draggable={!busy && !isResizing}
                  onDragStart={(event) => {
                    setDragId(shot.id);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", shot.id);
                  }}
                  onDragOver={(event) => {
                    if (!dragId || dragId === shot.id) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDropId(shot.id);
                  }}
                  onDragLeave={() => setDropId((current) => (current === shot.id ? null : current))}
                  onDrop={(event) => {
                    event.preventDefault();
                    handleDrop(shot.id);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setDropId(null);
                  }}
                >
                  <span className="mb-1 block pl-0.5 font-mono text-[10px] text-zinc-500">
                    {formatTimecode(start)}
                  </span>

                  <div
                    role="button"
                    tabIndex={0}
                    aria-pressed={selected}
                    aria-label={`Plan ${shot.title}, ${seconds} secondes`}
                    onClick={() => onSelect(shot.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect(shot.id);
                      }
                    }}
                    className={cx(
                      "flex h-16 w-full cursor-grab flex-col justify-between overflow-hidden rounded-lg border px-2 py-1.5 text-left transition active:cursor-grabbing",
                      BLOCK_SURFACE[shot.shot_type],
                      selected
                        ? "border-violet-300/70 ring-2 ring-violet-500/30"
                        : "hover:border-white/30",
                      !shot.is_active && "border-dashed opacity-50",
                      dragId === shot.id && "opacity-40",
                      dropId === shot.id && "ring-2 ring-violet-400/60",
                      isResizing && "ring-2 ring-violet-300"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className={cx("h-1.5 w-1.5 shrink-0 rounded-full", meta.dot)} />
                      <span className="truncate text-[11px] font-medium text-zinc-100">
                        {shot.title}
                      </span>
                    </span>
                    <span className="flex items-baseline justify-between gap-1">
                      <span className="font-mono text-[10px] text-zinc-300">{seconds}s</span>
                      <span className="truncate text-[10px] text-zinc-500">{meta.label}</span>
                    </span>
                  </div>

                  <span
                    role="slider"
                    aria-label={`Durée de ${shot.title}`}
                    aria-valuemin={MIN_DURATION}
                    aria-valuemax={MAX_DURATION}
                    aria-valuenow={seconds}
                    tabIndex={-1}
                    title="Glisser pour ajuster la durée"
                    onPointerDown={(event) => startResize(shot, event)}
                    className={cx(
                      "absolute bottom-0 right-0 flex h-16 w-2 cursor-col-resize touch-none items-center justify-center rounded-r-lg transition",
                      isResizing ? "bg-violet-400/50" : "bg-transparent hover:bg-violet-400/30"
                    )}
                  />
                </div>
              );
            })}
            <div className="shrink-0 self-end pb-5 pl-1 font-mono text-[10px] text-zinc-500">
              {formatTimecode(total)}
            </div>
          </div>
        )}
      </div>

      <p className="border-t border-white/[0.06] px-4 py-2 text-[11px] text-zinc-600">
        Glissez un bloc pour changer l&apos;ordre des plans, étirez son bord droit pour ajuster sa
        durée, cliquez pour l&apos;éditer.
      </p>
    </section>
  );
}
