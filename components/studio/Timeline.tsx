"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Film } from "lucide-react";
import type { SceneShot, ShotType } from "@prisma/client";
import { SHOT_TYPE_META } from "@/lib/studio/constants";
import { formatDuration, formatTimecode } from "@/lib/studio/plan";
import TimelinePreview from "./TimelinePreview";
import { cx } from "./ui";

type Props = {
  shots: SceneShot[];
  selectedId: string | null;
  busy: boolean;
  onSelect: (id: string) => void;
  onReorder: (order: string[]) => void;
  onResize: (id: string, durationSeconds: number) => void;
  onToggleActive: (id: string, isActive: boolean) => void;
};

const PX_PER_SECOND = 14;
const GAP = 6; // gap-1.5 between blocks
const MIN_BLOCK_WIDTH = 80;
const BLOCK_HEIGHT = 88;
const HOVER_CARD_WIDTH = 240;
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
  onToggleActive,
}: Props) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const [resize, setResize] = useState<ResizeState | null>(null);
  const resizeRef = useRef<ResizeState | null>(null);
  resizeRef.current = resize;
  const [playhead, setPlayhead] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const [hover, setHover] = useState<{
    shot: SceneShot;
    x: number;
    y: number;
    above: boolean;
  } | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);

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
  const safePlayhead = Math.min(playhead, total);

  let shotAtPlayhead: SceneShot | null = null;
  for (const block of blocks) {
    if (block.shot.is_active && block.start <= safePlayhead) shotAtPlayhead = block.shot;
  }

  useEffect(() => {
    setPlayhead((current) => Math.min(current, total));
  }, [total]);

  useEffect(() => {
    if (!scrubbing) return;
    const onMove = (event: PointerEvent) => {
      const row = rowRef.current;
      if (!row) return;
      setPlayhead(xToTime(event.clientX - row.getBoundingClientRect().left));
    };
    const onStop = () => setScrubbing(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onStop);
    window.addEventListener("pointercancel", onStop);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onStop);
      window.removeEventListener("pointercancel", onStop);
    };
  }, [scrubbing, shots]);

  function blockWidth(shot: SceneShot, seconds = shot.duration_seconds) {
    return Math.max(MIN_BLOCK_WIDTH, seconds * PX_PER_SECOND);
  }

  function timeToX(time: number) {
    let x = 0;
    let elapsed = 0;
    for (const shot of shots) {
      const width = blockWidth(shot);
      if (shot.is_active) {
        if (time <= elapsed + shot.duration_seconds) {
          const ratio = shot.duration_seconds ? (time - elapsed) / shot.duration_seconds : 0;
          return x + ratio * width;
        }
        elapsed += shot.duration_seconds;
      }
      x += width + GAP;
    }
    return Math.max(0, x - GAP);
  }

  function xToTime(x: number) {
    let cursorX = 0;
    let elapsed = 0;
    for (const shot of shots) {
      const width = blockWidth(shot);
      if (shot.is_active) {
        if (x <= cursorX + width) {
          const ratio = width ? Math.min(1, Math.max(0, (x - cursorX) / width)) : 0;
          return Math.min(total, elapsed + ratio * shot.duration_seconds);
        }
        elapsed += shot.duration_seconds;
      }
      cursorX += width + GAP;
    }
    return total;
  }

  function startScrub(event: React.PointerEvent) {
    const row = rowRef.current;
    if (!row) return;
    event.preventDefault();
    event.stopPropagation();
    setPlayhead(xToTime(event.clientX - row.getBoundingClientRect().left));
    setScrubbing(true);
  }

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

  function showHover(shot: SceneShot, element: HTMLElement) {
    if (dragId || resize) return;
    const rect = element.getBoundingClientRect();
    const left = Math.max(
      12,
      Math.min(rect.left, window.innerWidth - HOVER_CARD_WIDTH - 12)
    );
    const above = rect.top > 220;
    setHover({ shot, x: left, y: above ? rect.top - 8 : rect.bottom + 8, above });
  }

  function hideHover(shotId: string) {
    setHover((current) => (current?.shot.id === shotId ? null : current));
  }

  function startResize(shot: SceneShot, event: React.PointerEvent) {
    if (busy) return;
    event.preventDefault();
    event.stopPropagation();
    setHover(null);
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
        (resize || scrubbing) && "select-none"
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
        <span
          title="Tête de lecture / durée totale"
          className="rounded-md border border-white/10 bg-[#0a0a0f] px-2 py-1 font-mono text-[11px] font-semibold text-zinc-200"
        >
          {formatTimecode(Math.floor(safePlayhead))} / {formatTimecode(total)}
        </span>
      </header>

      <div className="overflow-x-auto px-4 pb-3 pt-3">
        {shots.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500">
            Aucun plan dans la timeline. Ajoutez un plan pour commencer le montage.
          </p>
        ) : (
          <div
            ref={rowRef}
            onPointerDown={(event) => {
              if (event.target !== event.currentTarget) return;
              startScrub(event);
            }}
            className="relative flex min-w-full items-start gap-1.5 pt-4"
          >
            {blocks.map(({ shot, start }) => {
              const meta = SHOT_TYPE_META[shot.shot_type];
              const selected = shot.id === selectedId;
              const isResizing = resize?.id === shot.id;
              const seconds = isResizing ? resize.duration : shot.duration_seconds;
              const width = blockWidth(shot, seconds);

              return (
                <div
                  key={shot.id}
                  style={{ width }}
                  className="relative shrink-0"
                  draggable={!busy && !isResizing}
                  onDragStart={(event) => {
                    setHover(null);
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
                    onMouseEnter={(event) => showHover(shot, event.currentTarget)}
                    onMouseLeave={() => hideHover(shot.id)}
                    onFocus={(event) => showHover(shot, event.currentTarget)}
                    onBlur={() => hideHover(shot.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect(shot.id);
                      }
                    }}
                    style={{ height: BLOCK_HEIGHT }}
                    className={cx(
                      "relative flex w-full cursor-grab flex-col overflow-hidden rounded-lg border text-left transition active:cursor-grabbing",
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
                    <span className="relative flex h-10 w-full shrink-0 items-center justify-center overflow-hidden bg-[#0a0a0f]/45">
                      {shot.thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={shot.thumbnail_url}
                          alt=""
                          className="pointer-events-none h-full w-full object-cover"
                        />
                      ) : shot.media_url ? (
                        <video
                          src={`${shot.media_url}#t=0.1`}
                          muted
                          playsInline
                          preload="metadata"
                          className="pointer-events-none h-full w-full object-cover"
                        />
                      ) : (
                        <Film size={13} className="pointer-events-none text-white/30" />
                      )}
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-gradient-to-t from-[#0a0a0f]/70 to-transparent" />
                    </span>
                    <span className="relative flex flex-1 flex-col justify-center gap-0.5 px-2 py-1.5">
                      <span className="flex min-w-0 items-center gap-1.5 pr-4">
                        <span className={cx("h-1.5 w-1.5 shrink-0 rounded-full", meta.dot)} />
                        <span className="truncate text-[11px] font-medium text-zinc-100">
                          {shot.title}
                        </span>
                      </span>
                      <span className="flex items-baseline justify-between gap-1">
                        <span className="font-mono text-[10px] text-zinc-300">{seconds}s</span>
                        <span className="truncate text-[10px] text-zinc-400">{meta.label}</span>
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-pressed={shot.is_active}
                      aria-label={
                        shot.is_active
                          ? `Retirer ${shot.title} du montage`
                          : `Ajouter ${shot.title} au montage`
                      }
                      title={shot.is_active ? "Retirer du montage" : "Ajouter au montage"}
                      disabled={busy}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleActive(shot.id, !shot.is_active);
                      }}
                      className={cx(
                        "absolute right-1 top-1 z-10 flex h-4 w-4 items-center justify-center rounded border transition disabled:opacity-40",
                        shot.is_active
                          ? "border-violet-300/70 bg-violet-500/80 text-white"
                          : "border-white/30 bg-black/50 text-transparent hover:border-white/60"
                      )}
                    >
                      <Check size={10} strokeWidth={3} />
                    </button>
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
                      "absolute bottom-0 right-0 flex h-[88px] w-2 cursor-col-resize touch-none items-center justify-center rounded-r-lg transition",
                      isResizing ? "bg-violet-400/50" : "bg-transparent hover:bg-violet-400/30"
                    )}
                  />
                </div>
              );
            })}
            {total > 0 && (
              <div
                className="pointer-events-none absolute bottom-0 top-0 z-10 w-0"
                style={{ left: timeToX(safePlayhead) }}
              >
                <span className="absolute inset-y-0 left-0 w-px -translate-x-1/2 bg-violet-300/80" />
                <button
                  type="button"
                  role="slider"
                  aria-label="Tête de lecture"
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={Math.round(safePlayhead)}
                  aria-valuetext={formatTimecode(Math.floor(safePlayhead))}
                  title={`Tête de lecture ${formatTimecode(Math.floor(safePlayhead))} — glisser pour déplacer`}
                  onPointerDown={startScrub}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                    event.preventDefault();
                    const delta = event.key === "ArrowLeft" ? -1 : 1;
                    setPlayhead((current) =>
                      Math.min(total, Math.max(0, Math.round(current) + delta))
                    );
                  }}
                  className={cx(
                    "pointer-events-auto absolute left-0 top-0 h-3.5 w-3.5 -translate-x-1/2 cursor-ew-resize rounded-full border border-violet-200 shadow-[0_0_0_3px_rgba(139,92,246,0.25)] transition hover:bg-violet-300 focus:outline-none focus:ring-2 focus:ring-violet-300",
                    scrubbing ? "bg-violet-200" : "bg-violet-400"
                  )}
                />
              </div>
            )}
            <div className="shrink-0 self-end pb-5 pl-1 font-mono text-[10px] text-zinc-500">
              {formatTimecode(total)}
            </div>
          </div>
        )}
      </div>

      <TimelinePreview
        shot={shotAtPlayhead}
        timecode={safePlayhead}
        busy={busy}
        onToggleActive={onToggleActive}
        onSelect={onSelect}
      />

      {hover && (
        <div
          role="tooltip"
          className={cx(
            "pointer-events-none fixed z-50 rounded-xl border border-white/10 bg-[#14141a] p-2 shadow-2xl shadow-black/60",
            hover.above && "-translate-y-full"
          )}
          style={{ left: hover.x, top: hover.y, width: HOVER_CARD_WIDTH }}
        >
          <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg bg-[#0a0a0f] ring-1 ring-inset ring-white/10">
            {hover.shot.thumbnail_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={hover.shot.thumbnail_url}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : hover.shot.media_url ? (
              <video
                src={hover.shot.media_url}
                autoPlay
                muted
                loop
                playsInline
                className="h-full w-full object-cover"
              />
            ) : (
              <span
                className={cx(
                  "flex h-full w-full items-center justify-center bg-gradient-to-br",
                  BLOCK_SURFACE[hover.shot.shot_type]
                )}
              >
                <Film size={20} className="text-white/30" />
              </span>
            )}
            <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
              {hover.shot.duration_seconds}s
            </span>
          </div>
          <p className="mt-2 truncate text-xs font-medium text-zinc-100">{hover.shot.title}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-500">
            <span
              className={cx("h-1.5 w-1.5 rounded-full", SHOT_TYPE_META[hover.shot.shot_type].dot)}
            />
            {SHOT_TYPE_META[hover.shot.shot_type].label}
            <span>·</span>
            {hover.shot.is_active ? "Au montage" : "Hors montage"}
            {!hover.shot.thumbnail_url && !hover.shot.media_url && <span>· aucun aperçu</span>}
          </p>
        </div>
      )}

      <p className="border-t border-white/[0.06] px-4 py-2 text-[11px] text-zinc-600">
        Glissez un bloc pour changer l&apos;ordre des plans, étirez son bord droit pour ajuster sa
        durée, cochez un bloc pour l&apos;inclure au montage, survolez un bloc pour agrandir son
        aperçu média, déplacez la tête de lecture pour prévisualiser le média.
      </p>
    </section>
  );
}
