import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Edit2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import { useTimers } from '../context/useTimers';
import { formatDuration } from '../utils/calculations';

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const DualTimerBar: React.FC = () => {
  const {
    timerBarOpen,
    setTimerBarOpen,
    workoutTimer,
    exerciseTimer,
    timerNowMs,
    getLiveWorkoutTimer,
    toggleWorkoutTimer,
    resetWorkoutTimer,
    setWorkoutRemainingSec,
    adjustWorkoutRemainingSec,
    switchExercisePhase,
    toggleExerciseTimerPause,
    resetExerciseTimer,
    setExerciseRemainingSec,
    adjustExerciseRemainingSec,
  } = useTimers();

  const [collapsed, setCollapsed] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState(false);
  const [workoutMinInput, setWorkoutMinInput] = useState('90');
  const [editingExercise, setEditingExercise] = useState(false);
  const [exMinInput, setExMinInput] = useState('15');
  const [exSecInput, setExSecInput] = useState('00');

  if (!timerBarOpen) return null;

  const wLive = getLiveWorkoutTimer();
  const wPct =
    wLive.targetSec > 0 ? Math.min(100, Math.max(0, (wLive.remainingSec / wLive.targetSec) * 100)) : 0;

  const exDelta =
    exerciseTimer.running && exerciseTimer.startedAtMs
      ? Math.max(0, Math.floor((timerNowMs - exerciseTimer.startedAtMs) / 1000))
      : 0;
  const exRawSpent = exerciseTimer.setAccumulatedSec + exerciseTimer.restAccumulatedSec + exDelta;
  const exClampedDelta =
    exRawSpent > exerciseTimer.targetSec
      ? Math.max(0, exDelta - (exRawSpent - exerciseTimer.targetSec))
      : exDelta;
  const exSetSec =
    exerciseTimer.setAccumulatedSec + (exerciseTimer.phase === 'set' ? exClampedDelta : 0);
  const exRestSec =
    exerciseTimer.restAccumulatedSec + (exerciseTimer.phase === 'rest' ? exClampedDelta : 0);
  const exSpentSec = exSetSec + exRestSec;
  const exRemainingSec = Math.max(0, exerciseTimer.targetSec - exSpentSec);
  const exLapSec = exerciseTimer.lapAccumulatedSec + exClampedDelta;
  const exDone = exRemainingSec <= 0;
  const exPct =
    exerciseTimer.targetSec > 0
      ? Math.min(100, Math.max(0, (exRemainingSec / exerciseTimer.targetSec) * 100))
      : 0;

  const isSetPhase = exerciseTimer.phase === 'set';
  const isRestPhase = exerciseTimer.phase === 'rest';

  const openWorkoutEdit = () => {
    setWorkoutMinInput(String(Math.max(1, Math.round(wLive.remainingSec / 60))));
    setEditingWorkout(true);
  };

  const submitWorkoutEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Math.min(300, parseInt(workoutMinInput, 10) || 90));
    setWorkoutRemainingSec(mins * 60);
    setEditingWorkout(false);
  };

  const openExerciseEdit = () => {
    const mins = Math.floor(exRemainingSec / 60);
    const secs = exRemainingSec % 60;
    setExMinInput(String(mins));
    setExSecInput(String(secs).padStart(2, '0'));
    setEditingExercise(true);
  };

  const submitExerciseEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, Math.min(180, parseInt(exMinInput, 10) || 0));
    const secs = Math.max(0, Math.min(59, parseInt(exSecInput, 10) || 0));
    const total = Math.max(30, mins * 60 + secs);
    setExerciseRemainingSec(total);
    setEditingExercise(false);
  };

  if (collapsed) {
    return (
      <div className="fixed bottom-20 md:bottom-5 right-3 md:right-6 z-40">
        <button
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-zinc-900/95 border border-zinc-700/80 shadow-2xl backdrop-blur-xl text-xs cursor-pointer hover:border-emerald-500/50 transition"
        >
          <span className="flex items-center gap-1.5 font-bold tabular-nums text-white">
            <Clock
              className={`w-3.5 h-3.5 ${
                wLive.isDone
                  ? 'text-amber-400 animate-pulse'
                  : workoutTimer.running
                  ? 'text-emerald-400 animate-pulse'
                  : 'text-zinc-400'
              }`}
            />
            {formatCountdown(wLive.remainingSec)}
          </span>
          <span className="h-3.5 w-px bg-zinc-700" />
          <span className="flex items-center gap-1.5 font-bold tabular-nums text-zinc-200">
            <Timer
              className={`w-3.5 h-3.5 ${
                exDone
                  ? 'text-amber-400 animate-pulse'
                  : exerciseTimer.running
                  ? isSetPhase
                    ? 'text-emerald-400 animate-pulse'
                    : 'text-sky-400 animate-pulse'
                  : 'text-zinc-400'
              }`}
            />
            {formatCountdown(exRemainingSec)}
          </span>
          <ChevronUp className="w-4 h-4 text-zinc-400" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.25rem)] max-w-2xl">
      <div className="rounded-2xl border border-zinc-700/80 bg-zinc-900/95 shadow-2xl shadow-black/75 backdrop-blur-xl overflow-hidden">
        {/* Top bar controls */}
        <div className="px-3.5 py-1.5 bg-zinc-950/70 border-b border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-semibold uppercase tracking-wider text-zinc-400">
            Temporizadores (cuenta atrás)
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCollapsed(true)}
              className="p-1 rounded-md hover:bg-zinc-800 text-zinc-400 hover:text-white transition"
              title="Minimizar"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setTimerBarOpen(false)}
              className="p-1 rounded-md hover:bg-zinc-800 text-zinc-400 hover:text-white transition"
              title="Ocultar panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Two Editable Countdown Timers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-zinc-800">
          {/* TIMER 1: Full Workout Countdown */}
          <div className="flex flex-col justify-between">
            <div className="h-1 w-full bg-zinc-800">
              <div
                className={`h-full transition-all duration-500 ${
                  wLive.isDone ? 'bg-amber-400' : 'bg-emerald-500'
                }`}
                style={{ width: `${wLive.isDone ? 100 : wPct}%` }}
              />
            </div>

            <div className="px-3.5 py-2.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {wLive.isDone ? (
                      <BellRing className="w-3.5 h-3.5 text-amber-400 animate-pulse shrink-0" />
                    ) : (
                      <Clock
                        className={`w-3.5 h-3.5 shrink-0 ${
                          workoutTimer.running ? 'text-emerald-400' : 'text-zinc-500'
                        }`}
                      />
                    )}
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Entreno total
                    </span>
                  </div>

                  {editingWorkout ? (
                    <form onSubmit={submitWorkoutEdit} className="flex items-center gap-1.5 mt-1">
                      <input
                        type="number"
                        min={1}
                        max={300}
                        value={workoutMinInput}
                        onChange={(e) => setWorkoutMinInput(e.target.value)}
                        className="w-16 bg-zinc-950 border border-emerald-500/60 rounded-lg px-2 py-1 text-sm font-bold text-white text-center tabular-nums focus:outline-none"
                        autoFocus
                      />
                      <span className="text-xs text-zinc-400">min</span>
                      <button
                        type="submit"
                        className="p-1.5 rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                        title="Guardar"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingWorkout(false)}
                        className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <button
                      onClick={openWorkoutEdit}
                      className="group flex items-center gap-1.5 mt-0.5 cursor-pointer text-left"
                      title="Pulsa para editar el tiempo del entreno"
                    >
                      <span
                        className={`text-2xl font-extrabold tabular-nums leading-tight ${
                          wLive.isDone ? 'text-amber-400' : 'text-white group-hover:text-emerald-300'
                        }`}
                      >
                        {wLive.isDone ? '¡Tiempo!' : formatCountdown(wLive.remainingSec)}
                      </span>
                      <Edit2 className="w-3.5 h-3.5 text-zinc-500 group-hover:text-emerald-400 transition" />
                    </button>
                  )}

                  <p className="text-[11px] text-zinc-500 tabular-nums mt-0.5">
                    Transcurrido {formatCountdown(wLive.elapsedSec)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => toggleWorkoutTimer()}
                    className={`p-2 rounded-xl transition cursor-pointer ${
                      workoutTimer.running
                        ? 'bg-zinc-800 hover:bg-zinc-700 text-white'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                    }`}
                    title={workoutTimer.running ? 'Pausar entreno' : 'Iniciar / reanudar entreno'}
                  >
                    {workoutTimer.running ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" />
                    )}
                  </button>
                  <button
                    onClick={() => resetWorkoutTimer()}
                    className="p-2 rounded-xl bg-zinc-800/70 hover:bg-zinc-700 text-zinc-400 hover:text-white transition"
                    title="Reiniciar temporizador del entreno"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Quick +/- adjust buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => adjustWorkoutRemainingSec(-300)}
                  className="flex-1 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-[11px] font-semibold text-zinc-300 flex items-center justify-center gap-0.5 transition cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                  5 min
                </button>
                <button
                  onClick={() => adjustWorkoutRemainingSec(300)}
                  className="flex-1 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-[11px] font-semibold text-zinc-300 flex items-center justify-center gap-0.5 transition cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  5 min
                </button>
                <button
                  onClick={openWorkoutEdit}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-[11px] font-semibold text-emerald-300 transition cursor-pointer"
                >
                  Editar
                </button>
              </div>
            </div>
          </div>

          {/* TIMER 2: Current Exercise Countdown (Sets + Rest) */}
          <div className="flex flex-col justify-between">
            <div className="h-1 w-full bg-zinc-800">
              <div
                className={`h-full transition-all duration-500 ${
                  exDone ? 'bg-amber-400' : isRestPhase ? 'bg-sky-400' : 'bg-emerald-500'
                }`}
                style={{ width: `${exDone ? 100 : exPct}%` }}
              />
            </div>

            <div className="px-3.5 py-2.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {exDone ? (
                      <BellRing className="w-3.5 h-3.5 text-amber-400 animate-pulse shrink-0" />
                    ) : (
                      <Dumbbell
                        className={`w-3.5 h-3.5 shrink-0 ${
                          exerciseTimer.running
                            ? isSetPhase
                              ? 'text-emerald-400'
                              : 'text-sky-400'
                            : 'text-zinc-500'
                        }`}
                      />
                    )}
                    <span className="text-[11px] font-semibold text-zinc-300 truncate">
                      {exerciseTimer.exerciseName}
                    </span>
                  </div>

                  {editingExercise ? (
                    <form onSubmit={submitExerciseEdit} className="flex items-center gap-1 mt-1">
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={exMinInput}
                        onChange={(e) => setExMinInput(e.target.value)}
                        className="w-12 bg-zinc-950 border border-sky-500/60 rounded-lg px-1.5 py-1 text-sm font-bold text-white text-center tabular-nums focus:outline-none"
                        autoFocus
                      />
                      <span className="text-zinc-400 font-bold">:</span>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={exSecInput}
                        onChange={(e) => setExSecInput(e.target.value)}
                        className="w-12 bg-zinc-950 border border-sky-500/60 rounded-lg px-1.5 py-1 text-sm font-bold text-white text-center tabular-nums focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="p-1.5 rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                        title="Guardar"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingExercise(false)}
                        className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                      <button
                        onClick={openExerciseEdit}
                        className="group flex items-center gap-1.5 cursor-pointer text-left"
                        title="Pulsa para editar el tiempo del ejercicio"
                      >
                        <span
                          className={`text-2xl font-extrabold tabular-nums leading-tight ${
                            exDone ? 'text-amber-400' : 'text-white group-hover:text-sky-300'
                          }`}
                        >
                          {exDone ? '¡Tiempo!' : formatCountdown(exRemainingSec)}
                        </span>
                        <Edit2 className="w-3.5 h-3.5 text-zinc-500 group-hover:text-sky-400 transition" />
                      </button>
                      {exerciseTimer.phase !== 'idle' && !exDone && (
                        <span
                          className={`text-[11px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                            isSetPhase
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {isSetPhase ? 'Serie' : 'Desc.'} {formatDuration(exLapSec)}
                        </span>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] text-zinc-500 tabular-nums mt-0.5">
                    Series {formatDuration(exSetSec)} · Desc. {formatDuration(exRestSec)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={toggleExerciseTimerPause}
                    className={`p-2 rounded-xl transition cursor-pointer ${
                      exerciseTimer.running
                        ? 'bg-zinc-800 hover:bg-zinc-700 text-white'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                    }`}
                    title={
                      exerciseTimer.running ? 'Pausar ejercicio' : 'Iniciar / reanudar ejercicio'
                    }
                  >
                    {exerciseTimer.running ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" />
                    )}
                  </button>
                  <button
                    onClick={resetExerciseTimer}
                    className="p-2 rounded-xl bg-zinc-800/70 hover:bg-zinc-700 text-zinc-400 hover:text-white transition"
                    title="Reiniciar tiempo del ejercicio"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Phase Toggle + Quick +/- adjust */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={switchExercisePhase}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                    isSetPhase && exerciseTimer.running
                      ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40'
                      : isRestPhase && exerciseTimer.running
                      ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40'
                      : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
                  }`}
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  {exerciseTimer.phase === 'idle'
                    ? 'Empezar serie'
                    : isSetPhase
                    ? 'A descanso'
                    : 'A serie'}
                </button>
                <button
                  onClick={() => adjustExerciseRemainingSec(-60)}
                  className="px-2 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-[11px] font-semibold text-zinc-300 transition cursor-pointer"
                  title="Restar 1 minuto"
                >
                  -1m
                </button>
                <button
                  onClick={() => adjustExerciseRemainingSec(60)}
                  className="px-2 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-[11px] font-semibold text-zinc-300 transition cursor-pointer"
                  title="Sumar 1 minuto"
                >
                  +1m
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
