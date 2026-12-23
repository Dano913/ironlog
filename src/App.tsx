import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  CalendarDays,
  Cloud,
  Download,
  Dumbbell,
  Moon,
  Settings,
  Sun,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { DualTimerBar } from './components/DualTimerBar';
import { TodayView } from './components/TodayView';
import { GymProvider } from './context/GymContext';
import { ThemeProvider } from './context/ThemeContext';
import { useGym } from './context/useGym';
import { useTheme } from './context/useTheme';
import { useTimers } from './context/useTimers';
import type { ActiveTab } from './types/gym';
import { formatDuration, toISODate } from './utils/calculations';
import { SESSION_KEYS, readSessionValue } from './utils/syncCrypto';

const PlanHubView = lazy(() =>
  import('./components/PlanHubView').then((m) => ({ default: m.PlanHubView }))
);
const ProgressHubView = lazy(() =>
  import('./components/ProgressHubView').then((m) => ({ default: m.ProgressHubView }))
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
  { id: 'plan', label: 'Plan', icon: CalendarDays },
  { id: 'progress', label: 'Progreso', icon: TrendingUp },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

const IronLogShell: React.FC = () => {
  const { state, cloudSyncStatus } = useGym();
  const { theme, toggleTheme } = useTheme();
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
  const isLight = theme === 'light';

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-[var(--border)] bg-[var(--surface)] px-3.5 py-5 z-30">
        <div className="flex items-center gap-2.5 px-2 mb-7">
          <img
            src="./icon-192.png?v=6"
            alt="Kova"
            className="w-9 h-9 rounded-[var(--radius-sm)] border border-[var(--border)]"
          />
          <div className="min-w-0">
            <h1 className="font-bold text-base tracking-tight text-[var(--text)] leading-none">
              Kova
            </h1>
            <p className="text-[11px] text-[var(--text-dim)] mt-1">Entrenamiento &amp; Progreso</p>
          </div>
        </div>

        <nav aria-label="Navegación principal" className="space-y-1 flex-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setTab(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-sm)] text-sm font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)] font-semibold'
                    : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-3.5 border-t border-[var(--border)] space-y-2">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallPWA}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Instalar App</span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={timerBarOpen}
            onClick={() => setTimerBarOpen(!timerBarOpen)}
            className={`w-full flex items-center justify-between gap-2 py-2 px-3 rounded-[var(--radius-sm)] border text-xs font-medium tabular-nums transition-colors cursor-pointer ${
              anyRunning || timerBarOpen
                ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)] font-semibold'
                : 'bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border-[var(--border)] text-[var(--text)]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Timer className="w-3.5 h-3.5 shrink-0" />
              <span>{anyRunning ? 'En marcha' : 'Temporizadores'}</span>
            </span>
            {anyRunning && <span>{formatDuration(liveWorkout.remainingSec)}</span>}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isLight}
            title={isLight ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro beige'}
            className="w-full flex items-center justify-between gap-2 py-2 px-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              {isLight ? (
                <Moon className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Sun className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isLight ? 'Tema oscuro' : 'Tema claro beige'}</span>
            </span>
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-dim)]">
              {isLight ? 'Claro' : 'Oscuro'}
            </span>
          </button>

          {hasCloudSync && (
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-dim)] pt-1">
              <Cloud
                className="w-3.5 h-3.5 shrink-0"
                style={{
                  color:
                    cloudSyncStatus === 'synced'
                      ? 'var(--success)'
                      : cloudSyncStatus === 'syncing'
                      ? 'var(--accent-text)'
                      : cloudSyncStatus === 'error'
                      ? 'var(--danger)'
                      : 'var(--text-dim)',
                }}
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
      <div className="flex-1 md:pl-60 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)] px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./icon-192.png?v=6"
              alt="Kova"
              className="w-7 h-7 rounded-[var(--radius-sm)] border border-[var(--border)] shrink-0"
            />
            <span className="font-bold text-base tracking-tight text-[var(--text)] truncate">
              Kova
            </span>
            {hasCloudSync && (
              <Cloud
                className="w-3.5 h-3.5 shrink-0"
                style={{
                  color:
                    cloudSyncStatus === 'synced'
                      ? 'var(--success)'
                      : cloudSyncStatus === 'syncing'
                      ? 'var(--accent-text)'
                      : 'var(--text-dim)',
                }}
              />
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPWA}
                className="inline-flex items-center gap-1 px-2.5 h-9 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--on-accent)] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Instalar</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isLight ? 'Activar tema oscuro' : 'Activar tema claro beige'}
              title={isLight ? 'Tema oscuro' : 'Tema claro beige'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-pressed={timerBarOpen}
              onClick={() => setTimerBarOpen(!timerBarOpen)}
              className={`inline-flex items-center gap-1.5 px-2.5 h-9 rounded-[var(--radius-sm)] border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                anyRunning || timerBarOpen
                  ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text)]'
              }`}
            >
              <Timer className="w-3.5 h-3.5 shrink-0" />
              <span>{anyRunning ? formatDuration(liveWorkout.remainingSec) : 'Timers'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
          {tab === 'today' && (
            <TodayView selectedDate={selectedDate} onChangeDate={setSelectedDate} />
          )}
          <Suspense
            fallback={
              <div className="py-12 text-center text-xs text-[var(--text-dim)]">
                Cargando vista...
              </div>
            }
          >
            {tab === 'plan' && <PlanHubView onOpenDay={openDayInToday} />}
            {tab === 'progress' && <ProgressHubView onOpenDay={openDayInToday} />}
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

      {/* Mobile Bottom Tab Bar (4 áreas principales) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--surface)] border-t border-[var(--border)] px-2 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setTab(id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--accent-text)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
                <span className="text-[11px] leading-none">{label}</span>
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
    <ThemeProvider>
      <GymProvider>
        <IronLogShell />
      </GymProvider>
    </ThemeProvider>
  );
}

export default App;
