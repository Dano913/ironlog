import React, { useState } from 'react';
import { ExternalLink, Film, Play, Volume2, X } from 'lucide-react';
import { getExerciseMediaList } from '../data/exerciseMedia';

function formatClipDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface ExerciseThumbProps {
  exerciseId: string;
  exerciseName: string;
  size?: 'sm' | 'md';
  onOpen: (exerciseId: string, exerciseName: string) => void;
}

export const ExerciseThumb: React.FC<ExerciseThumbProps> = ({
  exerciseId,
  exerciseName,
  size = 'md',
  onOpen,
}) => {
  const list = getExerciseMediaList(exerciseId);
  const first = list[0];
  if (!first) return null;

  const dim = size === 'sm' ? 'w-10 h-10 rounded-lg' : 'w-12 h-12 rounded-xl';
  const count = list.length;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen(exerciseId, exerciseName);
      }}
      title={
        count > 1
          ? `Ver ${count} vídeos técnicos (${list.map((v) => v.source).join(' + ')})`
          : `Ver vídeo técnico (${formatClipDuration(first.durationSec)}) · ${first.source}`
      }
      className={`group relative ${dim} overflow-hidden border border-[var(--border)] hover:border-[var(--active-border)] bg-[var(--bg)] shrink-0 transition-colors cursor-pointer`}
    >
      {first.poster ? (
        <img
          src={first.poster}
          alt={exerciseName}
          loading="lazy"
          className="w-full h-full object-cover opacity-85 group-hover:opacity-100 group-hover:scale-105 transition duration-200"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-zinc-500">
          <Film className="w-4 h-4" />
        </div>
      )}
      <span className="absolute inset-0 bg-black/30 group-hover:bg-black/15 flex items-center justify-center transition">
        <span className="w-5 h-5 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center shadow">
          <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
        </span>
      </span>
      {count > 1 ? (
        <span className="absolute top-0.5 right-0.5 px-1 py-px rounded bg-[var(--accent)] text-[9px] font-extrabold text-[var(--on-accent)] tabular-nums leading-none">
          {count}
        </span>
      ) : null}
      {first.durationSec > 0 && size === 'md' && (
        <span className="absolute bottom-0.5 right-0.5 px-1 py-px rounded bg-black/80 text-[9px] font-bold text-white tabular-nums leading-none">
          {formatClipDuration(first.durationSec)}
        </span>
      )}
    </button>
  );
};

interface ExerciseDemoModalProps {
  target: { exerciseId: string; exerciseName: string; notes?: string } | null;
  onClose: () => void;
}

export const ExerciseDemoModal: React.FC<ExerciseDemoModalProps> = ({ target, onClose }) => {
  const [selection, setSelection] = useState<{ exerciseId: string; idx: number }>({
    exerciseId: '',
    idx: 0,
  });

  if (!target) return null;
  const list = getExerciseMediaList(target.exerciseId);
  if (list.length === 0) return null;
  const activeIdx = selection.exerciseId === target.exerciseId ? selection.idx : 0;
  const media = list[Math.min(activeIdx, list.length - 1)];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)]">
                <Volume2 className="w-3 h-3" />
                {media.source}
              </span>
              {media.durationSec > 0 && (
                <span className="text-[11px] font-semibold text-zinc-400 tabular-nums">
                  {formatClipDuration(media.durationSec)}
                </span>
              )}
              {list.length > 1 && (
                <span className="text-[11px] text-zinc-500">
                  Vídeo {Math.min(activeIdx, list.length - 1) + 1}/{list.length}
                </span>
              )}
            </div>
            <h3 className="text-base font-bold text-white truncate mt-1">
              {target.exerciseName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Multi-video switcher tabs */}
        {list.length > 1 && (
          <div className="px-3 py-2 bg-zinc-950/90 border-b border-zinc-800 flex items-center gap-1.5 overflow-x-auto">
            {list.map((v, idx) => {
              const isActive = idx === Math.min(activeIdx, list.length - 1);
              return (
                <button
                  key={v.clip}
                  type="button"
                  onClick={() => setSelection({ exerciseId: target.exerciseId, idx })}
                  className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                    isActive
                      ? 'bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)]'
                      : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                  }`}
                >
                  <span>{idx + 1}.</span>
                  <span className="truncate">{v.source}</span>
                  <span className="text-[10px] opacity-75 tabular-nums">
                    ({formatClipDuration(v.durationSec)})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Full Video Player with Audio & Controls */}
        <div className="bg-black flex items-center justify-center">
          <video
            key={media.clip}
            src={media.clip}
            poster={media.poster || undefined}
            controls
            autoPlay
            playsInline
            preload="metadata"
            className="w-full max-h-[60vh] object-contain"
          />
        </div>

        {/* Footer info & YouTube link */}
        <div className="p-4 space-y-3 bg-zinc-900">
          {target.notes && (
            <p className="text-xs text-zinc-300 bg-zinc-950/70 border border-zinc-800 rounded-xl px-3 py-2">
              <strong className="text-[var(--accent-text)]">Clave técnica:</strong> {target.notes}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-zinc-400 truncate">{media.title}</span>
            <a
              href={media.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold shrink-0 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              YouTube
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
