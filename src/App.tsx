import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  CalendarDays,
  Cloud,
  Download,
  Dumbbell,
  Flame,
  Scale,
  Settings,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { DualTimerBar } from './components/DualTimerBar';
import { TodayView } from './components/TodayView';
import { GymProvider } from './context/GymContext';
import { useGym } from './context/useGym';
import { useTimers } from './context/useTimers';
import type { ActiveTab } from './types/gym';
import { formatDuration, toISODate } from './utils/calculations';
import { SESSION_KEYS, readSessionValue } from './utils/syncCrypto';

const WeeklyView = lazy(() =>
  import('./components/WeeklyView').then((m) => ({ default: m.WeeklyView }))
);
const PlanView = lazy(() =>
  import('./components/PlanView').then((m) => ({ default: m.PlanView }))
);
const ProgressView = lazy(() =>
  import('./components/ProgressView').then((m) => ({ default: m.ProgressView }))
);
const BodyView = lazy(() =>
  import('./components/BodyView').then((m) => ({ default: m.BodyView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'today', label: 'Hoy', icon: Dumbbell },
  { id: 'week', label: 'Semana', icon: CalendarDays },
  { id: 'plan', label: 'Plan', icon: Flame },
  { id: 'progress', label: 'Progreso', icon: TrendingUp },
  { id: 'body', label: 'Cuerpo', icon: Scale },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

const IronLogShell: React.FC = () => {
  const { state, cloudSyncStatus } = useGym();
  const {
    timerBarOpen,
    setTimerBarOpen,
    workoutTimer,
    exerciseTimer,
    getLiveWorkoutTimer,
  } = useTimers();
  const [tab, setTab] = useState<ActiveTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => toISODate());
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPWA = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const openDayInToday = (iso: string) => {
    setSelectedDate(iso);
    setTab('today');
  };

  const hasCloudSync = Boolean(
    state.settings.autoCloudSync &&
      (state.settings.syncKey?.trim().length ?? 0) >= 6 &&
      readSessionValue(SESSION_KEYS.syncToken).trim()
  );

  const liveWorkout = getLiveWorkoutTimer();
  const anyRunning = workoutTimer.running || exerciseTimer.running;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-zinc-800/80 bg-zinc-950/95 px-4 py-6 z-30">
        <div className="flex items-center gap-3 px-2 mb-8">
          <img
            src="./icon-192.png?v=4"
            alt="Kova"
            className="w-10 h-10 rounded-xl shadow-lg shadow-orange-500/20"
          />
          <div>
            <h1 className="font-extrabold text-lg tracking-tight text-white leading-none">
              Kova
            </h1>
            <p className="text-[11px] text-zinc-500 mt-0.5">Entrenamiento &amp; Progreso</p>
          </div>
        </div>

        <nav className="space-y-1 flex-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-zinc-800/80 space-y-2">
          {installPrompt && (
            <button
              onClick={handleInstallPWA}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Instalar App
            </button>
          )}
          <button
            onClick={() => setTimerBarOpen(!timerBarOpen)}
            className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-semibold tabular-nums transition cursor-pointer ${
              anyRunning
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
            }`}
          >
            <Timer
              className={`w-4 h-4 ${anyRunning ? 'text-emerald-400 animate-pulse' : 'text-emerald-400'}`}
            />
            {anyRunning
              ? `Temporizadores · ${formatDuration(liveWorkout.remainingSec)}`
              : 'Temporizadores (2)'}
          </button>
          {hasCloudSync && (
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 pt-1">
              <Cloud
                className={`w-3.5 h-3.5 ${
                  cloudSyncStatus === 'synced'
                    ? 'text-emerald-400'
                    : cloudSyncStatus === 'syncing'
                    ? 'text-sky-400 animate-pulse'
                    : 'text-zinc-500'
                }`}
              />
              <span>
                {cloudSyncStatus === 'syncing'
                  ? 'Sincronizando...'
                  : cloudSyncStatus === 'synced'
                  ? 'Nube al día'
                  : 'Sync activo'}
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 bg-zinc-950/90 backdrop-blur-lg border-b border-zinc-800/80 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="./icon-192.png?v=4" alt="Kova" className="w-8 h-8 rounded-lg" />
            <span className="font-extrabold text-base tracking-tight text-white">Kova</span>
            {hasCloudSync && (
              <Cloud
                className={`w-3.5 h-3.5 ${
                  cloudSyncStatus === 'synced'
                    ? 'text-emerald-400'
                    : cloudSyncStatus === 'syncing'
                    ? 'text-sky-400 animate-pulse'
                    : 'text-zinc-500'
                }`}
              />
            )}
          </div>
          <div className="flex items-center gap-2">
            {installPrompt && (
              <button
                onClick={handleInstallPWA}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                Instalar
              </button>
            )}
            <button
              onClick={() => setTimerBarOpen(!timerBarOpen)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold tabular-nums ${
                anyRunning
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-200'
              }`}
            >
              <Timer
                className={`w-3.5 h-3.5 ${anyRunning ? 'text-emerald-400 animate-pulse' : 'text-emerald-400'}`}
              />
              {anyRunning ? formatDuration(liveWorkout.remainingSec) : 'Timers'}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
          {tab === 'today' && (
            <TodayView selectedDate={selectedDate} onChangeDate={setSelectedDate} />
          )}
          <Suspense
            fallback={
              <div className="py-12 text-center text-xs text-zinc-500">Cargando vista...</div>
            }
          >
            {tab === 'week' && <WeeklyView onOpenDay={openDayInToday} />}
            {tab === 'plan' && <PlanView />}
            {tab === 'progress' && <ProgressView onOpenDay={openDayInToday} />}
            {tab === 'body' && <BodyView />}
            {tab === 'settings' && (
              <SettingsView
                canInstallPWA={Boolean(installPrompt)}
                onInstallPWA={handleInstallPWA}
              />
            )}
          </Suspense>
        </main>
      </div>

      {/* Floating Dual Timers Bar */}
      <DualTimerBar />

      {/* Mobile Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-zinc-950/95 backdrop-blur-xl border-t border-zinc-800/90 px-2 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-6 h-16">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex flex-col items-center justify-center gap-1 transition ${
                  active ? 'text-emerald-400' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.3]' : ''}`} />
                <span className="text-[10px] font-semibold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export function App() {
  return (
    <GymProvider>
      <IronLogShell />
    </GymProvider>
  );
}

export default App;
