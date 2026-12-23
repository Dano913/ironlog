import React, { Suspense, lazy, useState } from 'react';
import { Scale, TrendingUp } from 'lucide-react';
import type { ProgressHubTab } from '../types/gym';

const ProgressView = lazy(() =>
  import('./ProgressView').then((m) => ({ default: m.ProgressView }))
);
const BodyView = lazy(() => import('./BodyView').then((m) => ({ default: m.BodyView })));

interface ProgressHubViewProps {
  onOpenDay: (iso: string) => void;
}

const PROGRESS_TABS: {
  id: ProgressHubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'training', label: 'Entreno y PRs', icon: TrendingUp },
  { id: 'body', label: 'Cuerpo', icon: Scale },
];

export const ProgressHubView: React.FC<ProgressHubViewProps> = ({ onOpenDay }) => {
  const [subTab, setSubTab] = useState<ProgressHubTab>('training');

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Secciones de progreso"
        className="grid grid-cols-2 gap-1 p-1 rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--border)] max-w-md"
      >
        {PROGRESS_TABS.map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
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
          <div className="py-12 text-center text-xs text-[var(--text-dim)]">
            Cargando progreso...
          </div>
        }
      >
        {subTab === 'training' ? <ProgressView onOpenDay={onOpenDay} /> : <BodyView />}
      </Suspense>
    </div>
  );
};
