import React, { Suspense, lazy, useState } from 'react';
import { Activity, CalendarDays, Dumbbell, Utensils } from 'lucide-react';
import type { PlanHubTab } from '../types/gym';

const WeeklyView = lazy(() =>
  import('./WeeklyView').then((m) => ({ default: m.WeeklyView }))
);
const PlanView = lazy(() => import('./PlanView').then((m) => ({ default: m.PlanView })));

interface PlanHubViewProps {
  onOpenDay: (iso: string) => void;
}

const PLAN_TABS: {
  id: PlanHubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'schedule', label: 'Horario y Rutinas', icon: CalendarDays },
  { id: 'energy', label: 'Energía', icon: Activity },
  { id: 'muscles', label: 'Músculos', icon: Dumbbell },
  { id: 'nutrition', label: 'Nutrición', icon: Utensils },
];

export const PlanHubView: React.FC<PlanHubViewProps> = ({ onOpenDay }) => {
  const [subTab, setSubTab] = useState<PlanHubTab>('schedule');

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Secciones del plan"
        className="flex items-center gap-1 overflow-x-auto p-1 rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--border)]"
      >
        {PLAN_TABS.map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(id)}
              className={`flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                  : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <Suspense
        fallback={
          <div className="py-12 text-center text-xs text-[var(--text-dim)]">Cargando plan...</div>
        }
      >
        {subTab === 'schedule' ? (
          <WeeklyView onOpenDay={onOpenDay} />
        ) : (
          <PlanView controlledSubTab={subTab} />
        )}
      </Suspense>
    </div>
  );
};
