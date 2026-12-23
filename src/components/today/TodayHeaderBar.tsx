import React from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Dumbbell, Home } from 'lucide-react';
import {
  DAY_NAMES_SHORT,
  type RoutineCategory,
  type RoutineTemplate,
  type WeeklySchedule,
  type WorkoutSession,
} from '../../types/gym';
import { addDaysISO, formatDateEs } from '../../utils/calculations';

interface TodayHeaderBarProps {
  selectedDate: string;
  todayISO: string;
  weekDates: string[];
  onChangeDate: (iso: string) => void;
  sessionStatusByDate: Map<string, 'completed' | 'in_progress'>;
  weeklySchedule: WeeklySchedule;
  homeSchedule: WeeklySchedule;
  workoutTab: RoutineCategory;
  onChangeTab: (tab: RoutineCategory) => void;
  gymCompletedToday: boolean;
  homeCompletedToday: boolean;
  scheduledGymRoutine?: RoutineTemplate;
  scheduledHomeRoutine?: RoutineTemplate;
  visibleDaySessions: WorkoutSession[];
  currentSessionId?: string;
  onSelectSession: (sessionId: string) => void;
}

export const TodayHeaderBar: React.FC<TodayHeaderBarProps> = ({
  selectedDate,
  todayISO,
  weekDates,
  onChangeDate,
  sessionStatusByDate,
  weeklySchedule,
  homeSchedule,
  workoutTab,
  onChangeTab,
  gymCompletedToday,
  homeCompletedToday,
  scheduledGymRoutine,
  scheduledHomeRoutine,
  visibleDaySessions,
  currentSessionId,
  onSelectSession,
}) => {
  return (
    <div className="space-y-3">
      {/* Cabecera unificada: fecha + tira semanal + selector Gimnasio / Casa y Cardio */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="p-3.5 sm:p-4 space-y-3">
          {/* Fila fecha + navegación semanal */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-semibold capitalize text-[var(--text)] truncate">
              {formatDateEs(selectedDate, { weekday: 'long', day: 'numeric', month: 'long' })}
            </h2>
            <div className="flex items-center gap-1 shrink-0">
              {selectedDate !== todayISO && (
                <button
                  type="button"
                  onClick={() => onChangeDate(todayISO)}
                  className="px-2.5 h-8 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-xs font-medium text-[var(--text)] mr-1 transition-colors cursor-pointer"
                >
                  Hoy
                </button>
              )}
              <button
                type="button"
                onClick={() => onChangeDate(addDaysISO(selectedDate, -7))}
                className="w-8 h-8 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center justify-center transition-colors cursor-pointer"
                title="Semana anterior"
                aria-label="Semana anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onChangeDate(addDaysISO(selectedDate, 7))}
                className="w-8 h-8 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center justify-center transition-colors cursor-pointer"
                title="Semana siguiente"
                aria-label="Semana siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tira de 7 días */}
          <div className="grid grid-cols-7 gap-1.5">
            {weekDates.map((iso, idx) => {
              const dow = idx as 0 | 1 | 2 | 3 | 4 | 5 | 6;
              const isSelected = iso === selectedDate;
              const isToday = iso === todayISO;
              const dayNum = Number(iso.split('-')[2]);
              const status = sessionStatusByDate.get(iso);
              const hasScheduled = Boolean(weeklySchedule[dow] || homeSchedule[dow]);

              return (
                <button
                  type="button"
                  key={iso}
                  onClick={() => onChangeDate(iso)}
                  aria-pressed={isSelected}
                  className={`flex flex-col items-center py-2 px-1 rounded-[var(--radius)] border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                      : isToday
                      ? 'bg-[var(--surface-2)] text-[var(--text)] border-[var(--active-border)] hover:bg-[var(--surface-3)]'
                      : 'bg-transparent text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider ${
                      isSelected ? 'text-[var(--on-accent)]/85' : 'text-[var(--text-dim)]'
                    }`}
                  >
                    {DAY_NAMES_SHORT[dow]}
                  </span>
                  <span className="text-sm sm:text-base font-bold tabular-nums mt-0.5 leading-tight">
                    {dayNum}
                  </span>
                  <div className="h-2 mt-1 flex items-center justify-center">
                    {status === 'completed' ? (
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          backgroundColor: isSelected ? 'var(--on-accent)' : 'var(--accent)',
                        }}
                      />
                    ) : status === 'in_progress' ? (
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          backgroundColor: isSelected ? 'var(--on-accent)' : 'var(--warning)',
                        }}
                      />
                    ) : hasScheduled ? (
                      <span
                        className="w-1 h-1 rounded-full"
                        style={{
                          backgroundColor: isSelected
                            ? 'rgba(255, 255, 255, 0.55)'
                            : 'var(--border-strong)',
                        }}
                      />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selector segmentado integrado: Gimnasio | Casa y Cardio */}
        <div className="px-3.5 sm:px-4 py-2 border-t border-[var(--border)] bg-[var(--surface-2)]/50">
          <div className="grid grid-cols-2 gap-1.5" role="tablist" aria-label="Tipo de sesión">
            <button
              type="button"
              role="tab"
              aria-selected={workoutTab === 'gym'}
              onClick={() => onChangeTab('gym')}
              className={`flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                workoutTab === 'gym'
                  ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                  : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] border-transparent hover:bg-[var(--surface-2)]'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Gimnasio</span>
              {gymCompletedToday ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
              ) : scheduledGymRoutine ? (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
              ) : null}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={workoutTab === 'home'}
              onClick={() => onChangeTab('home')}
              className={`flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                workoutTab === 'home'
                  ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                  : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] border-transparent hover:bg-[var(--surface-2)]'
              }`}
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Casa y Cardio</span>
              {homeCompletedToday ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
              ) : scheduledHomeRoutine ? (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
              ) : null}
            </button>
          </div>
        </div>
      </div>

      {/* Selector de sesiones múltiples en el mismo día */}
      {visibleDaySessions.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {visibleDaySessions.map((s) => (
            <button
              type="button"
              key={s.id}
              onClick={() => onSelectSession(s.id)}
              className={`px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                currentSessionId === s.id
                  ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {s.routineName} {s.status === 'completed' ? '✓' : '· En curso'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
