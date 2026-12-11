import React, { useRef, useState } from 'react';
import { ExternalLink, Film, Pause, Play, X } from 'lucide-react';
import { EXERCISE_MEDIA, type ExerciseMedia } from '../data/exerciseMedia';

export function getExerciseMedia(exerciseId: string): ExerciseMedia | undefined {
  return EXERCISE_MEDIA[exerciseId];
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
  const media = getExerciseMedia(exerciseId);
  if (!media) return null;

  const dim = size === 'sm' ? 'w-9 h-9 rounded-lg' : 'w-11 h-11 rounded-xl';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen(exerciseId, exerciseName);
      }}
      title={`Ver técnica en bucle · ${media.source}`}
      className={`group relative ${dim} overflow-hidden border border-zinc-700/80 hover:border-emerald-400/70 bg-zinc-950 shrink-0 transition cursor-pointer`}
    >
      {media.poster ? (
        <img
          src={media.poster}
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
        <span className="w-5 h-5 rounded-full bg-emerald-500/90 text-zinc-950 flex items-center justify-center shadow">
          <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
        </span>
      </span>
    </button>
  );
};

interface ExerciseDemoModalProps {
  target: { exerciseId: string; exerciseName: string; notes?: string } | null;
  onClose: () => void;
}

export const ExerciseDemoModal: React.FC<ExerciseDemoModalProps> = ({ target, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [paused, setPaused] = useState(false);

  if (!target) return null;
  const media = getExerciseMedia(target.exerciseId);
  if (!media) return null;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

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
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                GIF · {media.source}
              </span>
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

        {/* Looping MP4 Video (GIF-style) */}
        <div className="relative bg-black flex items-center justify-center">
          <video
            ref={videoRef}
            key={media.clip}
            src={media.clip}
            poster={media.poster || undefined}
            autoPlay
            loop
            muted
            playsInline
            onClick={togglePlay}
            className="w-full max-h-[58vh] object-contain cursor-pointer"
          />
          <button
            type="button"
            onClick={togglePlay}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-700/80 text-xs font-semibold text-white backdrop-blur-sm transition cursor-pointer"
          >
            {paused ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current text-emerald-400" />
                Reanudar
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-emerald-400" />
                Pausar
              </>
            )}
          </button>
        </div>

        {/* Footer info & YouTube link */}
        <div className="p-4 space-y-3 bg-zinc-900">
          {target.notes && (
            <p className="text-xs text-zinc-300 bg-zinc-950/70 border border-zinc-800 rounded-xl px-3 py-2">
              <strong className="text-emerald-400">Clave técnica:</strong> {target.notes}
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
