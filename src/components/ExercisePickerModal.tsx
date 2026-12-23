import React, { useMemo, useState } from 'react';
import { Dumbbell, Plus, Search, X } from 'lucide-react';
import { useGym } from '../context/useGym';
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup } from '../types/gym';
import { ExerciseDemoModal, ExerciseThumb } from './ExerciseDemoModal';

interface ExercisePickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
  excludeIds?: string[];
  title?: string;
}

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  open,
  onClose,
  onSelect,
  excludeIds = [],
  title = 'Añadir ejercicio',
}) => {
  const { state, addCustomExercise } = useGym();
  const [query, setQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'Todos'>('Todos');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState<MuscleGroup>('Pecho');
  const [newEquipment, setNewEquipment] = useState('');
  const [demoTarget, setDemoTarget] = useState<{
    exerciseId: string;
    exerciseName: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.exercises.filter((ex) => {
      if (selectedMuscle !== 'Todos' && ex.muscleGroup !== selectedMuscle) return false;
      if (q && !ex.name.toLowerCase().includes(q) && !ex.muscleGroup.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [state.exercises, query, selectedMuscle]);

  if (!open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = addCustomExercise(newName, newMuscle, newEquipment);
    onSelect(created);
    setNewName('');
    setNewEquipment('');
    setShowCreate(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--active)] text-[var(--accent-text)] flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-base text-white">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Create toggle */}
        <div className="p-4 space-y-3 border-b border-zinc-800/80">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar ejercicio (ej. Press banca, Sentadilla...)"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
                autoFocus
              />
            </div>
            <button
              onClick={() => setShowCreate((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition shrink-0 ${
                showCreate
                  ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                  : 'bg-zinc-800 text-zinc-200 border-zinc-700 hover:bg-zinc-700'
              }`}
            >
              <Plus className="w-4 h-4" />
              Nuevo
            </button>
          </div>

          {showCreate && (
            <form
              onSubmit={handleCreate}
              className="p-3.5 rounded-xl bg-zinc-950 border border-[var(--active-border)] space-y-2.5"
            >
              <p className="text-xs font-semibold text-[var(--accent-text)]">Crear ejercicio personalizado</p>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nombre del ejercicio"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newMuscle}
                  onChange={(e) => setNewMuscle(e.target.value as MuscleGroup)}
                  className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-2 text-sm text-zinc-200 focus:outline-none focus:border-[var(--accent)]"
                >
                  {MUSCLE_GROUPS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newEquipment}
                  onChange={(e) => setNewEquipment(e.target.value)}
                  placeholder="Equipo (opcional)"
                  className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-2 text-sm text-zinc-200 focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold transition"
                >
                  Guardar y añadir
                </button>
              </div>
            </form>
          )}

          {/* Muscle filter pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(['Todos', ...MUSCLE_GROUPS] as const).map((muscle) => (
              <button
                key={muscle}
                onClick={() => setSelectedMuscle(muscle)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition ${
                  selectedMuscle === muscle
                    ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                    : 'bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                {muscle}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/60">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-zinc-500 text-sm">
              No se encontraron ejercicios. Pulsa <strong className="text-zinc-300">Nuevo</strong>{' '}
              para crearlo.
            </div>
          ) : (
            filtered.map((ex) => {
              const alreadyAdded = excludeIds.includes(ex.id);
              return (
                <div
                  key={ex.id}
                  onClick={() => {
                    onSelect(ex);
                    onClose();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(ex);
                      onClose();
                    }
                  }}
                  className="w-full px-5 py-3 flex items-center justify-between hover:bg-zinc-800/60 text-left transition group cursor-pointer gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ExerciseThumb
                      exerciseId={ex.id}
                      exerciseName={ex.name}
                      size="sm"
                      onOpen={(id, name) => setDemoTarget({ exerciseId: id, exerciseName: name })}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-100 group-hover:text-[var(--accent-text)] transition truncate">
                        {ex.name}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {ex.muscleGroup}
                        {ex.equipment ? ` · ${ex.equipment}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-lg shrink-0 ${
                      alreadyAdded
                        ? 'bg-zinc-800 text-zinc-400'
                        : 'bg-[var(--active)] text-[var(--accent-text)] group-hover:bg-[var(--accent)] group-hover:text-zinc-950 transition'
                    }`}
                  >
                    {alreadyAdded ? 'Añadir otra vez' : '+ Elegir'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
      <ExerciseDemoModal target={demoTarget} onClose={() => setDemoTarget(null)} />
    </div>
  );
};
