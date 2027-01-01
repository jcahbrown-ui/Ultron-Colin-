import React, { useState } from 'react';
import {
  CheckCheck,
  CheckSquare,
  Plus,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { Room, ShiftObjective, TaskStatus } from '../types/os';

interface TasksViewProps {
  objectives: ShiftObjective[];
  rooms: Room[];
  taskAutoPrune?: boolean;
  onToggleObjective: (id: string) => void;
  onSetObjectiveStatus: (id: string, status: TaskStatus) => void;
  onDeleteObjective: (id: string) => void;
  onClearCompleted: () => void;
  onClearFailed: () => void;
  onToggleAutoPrune: () => void;
  onAddObjective: (label: string, sector: string, status?: TaskStatus) => void;
}

type TaskFilter = 'all' | 'active' | 'completed' | 'faulted';

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'research_query', label: 'Research Query' },
  { value: 'research_faulted', label: 'Research Faulted' },
  { value: 'failed', label: 'Failed' },
];

export const TasksView: React.FC<TasksViewProps> = ({
  objectives,
  rooms,
  taskAutoPrune = false,
  onToggleObjective,
  onSetObjectiveStatus,
  onDeleteObjective,
  onClearCompleted,
  onClearFailed,
  onToggleAutoPrune,
  onAddObjective,
}) => {
  const [label, setLabel] = useState('');
  const [sector, setSector] = useState('Factory 1');
  const [newStatus, setNewStatus] = useState<TaskStatus>('in_progress');
  const [filter, setFilter] = useState<TaskFilter>('all');

  const completedCount = objectives.filter(
    (o) => o.done || o.status === 'completed'
  ).length;
  const faultedCount = objectives.filter(
    (o) => o.status === 'failed' || o.status === 'research_faulted'
  ).length;
  const activeCount = objectives.length - completedCount;

  const filteredObjectives = objectives.filter((obj) => {
    const status = obj.status ?? (obj.done ? 'completed' : 'in_progress');
    if (filter === 'completed') return obj.done || status === 'completed';
    if (filter === 'faulted') return status === 'failed' || status === 'research_faulted';
    if (filter === 'active') return !(obj.done || status === 'completed');
    return true;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    onAddObjective(label.trim(), sector, newStatus);
    setLabel('');
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 crt-grid">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="border border-[#164429] bg-[#06120A] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono-tabular tracking-[0.14em] text-[#6FA883]">
                OPERATIONAL DIRECTIVES · ULTRON TASK MANAGER
              </div>
              <h1 className="font-display text-2xl font-bold text-[#D8FBE4] mt-0.5">
                SHIFT OBJECTIVES &amp; SECTOR LOAD
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleAutoPrune}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono-tabular font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  taskAutoPrune
                    ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A]'
                    : 'border-[#164429] bg-[#040B06] text-[#87BA98] hover:border-[#22FF7A]/60'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AUTO-CLEAR: {taskAutoPrune ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onClearCompleted}
                disabled={completedCount === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono-tabular font-semibold border border-[#22FF7A] bg-[#22FF7A]/10 text-[#22FF7A] hover:bg-[#22FF7A]/25 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>CLEAR COMPLETED ({completedCount})</span>
              </button>

              {faultedCount > 0 && (
                <button
                  type="button"
                  onClick={onClearFailed}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono-tabular font-semibold border border-[#F43F5E]/80 bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E]/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>CLEAR FAULTED ({faultedCount})</span>
                </button>
              )}
            </div>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono-tabular">
            <div className="border border-[#123721] bg-[#040B06] px-3 py-2">
              <div className="text-[10px] text-[#6FA883]">TOTAL</div>
              <div className="text-lg font-bold text-[#D8FBE4]">{objectives.length}</div>
            </div>
            <div className="border border-[#123721] bg-[#040B06] px-3 py-2">
              <div className="text-[10px] text-[#6FA883]">ACTIVE</div>
              <div className="text-lg font-bold text-[#F59E0B]">{activeCount}</div>
            </div>
            <div className="border border-[#123721] bg-[#040B06] px-3 py-2">
              <div className="text-[10px] text-[#6FA883]">COMPLETED</div>
              <div className="text-lg font-bold text-[#22FF7A]">{completedCount}</div>
            </div>
            <div className="border border-[#123721] bg-[#040B06] px-3 py-2">
              <div className="text-[10px] text-[#6FA883]">FAULTED</div>
              <div className="text-lg font-bold text-[#F43F5E]">{faultedCount}</div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Add new autonomous shift objective..."
              className="flex-1 bg-[#040B06] border border-[#164429] px-3 py-2 text-xs font-mono-tabular text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#22FF7A]"
            />
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="bg-[#040B06] border border-[#164429] px-3 py-2 text-xs font-mono-tabular text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.name.split(' · ')[0]}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as TaskStatus)}
              className="bg-[#040B06] border border-[#164429] px-2.5 py-2 text-xs font-mono-tabular text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
            >
              {STATUS_OPTIONS.filter((opt) => opt.value !== 'completed').map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-mono-tabular font-semibold border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ADD OBJECTIVE</span>
            </button>
          </form>

          {/* Filter Bar & Legend */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-1 border-t border-[#123721]">
            <div className="flex flex-wrap gap-1.5 font-mono-tabular text-[11px]">
              {(
                [
                  { id: 'all', label: `ALL (${objectives.length})` },
                  { id: 'active', label: `ACTIVE (${activeCount})` },
                  { id: 'completed', label: `COMPLETED (${completedCount})` },
                  { id: 'faulted', label: `FAULTED (${faultedCount})` },
                ] as { id: TaskFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 border cursor-pointer transition-colors ${
                    filter === tab.id
                      ? 'border-[#22FF7A] bg-[#0D2B19] text-[#22FF7A] font-semibold'
                      : 'border-[#123721] bg-[#040B06] text-[#6FA883] hover:text-[#D8FBE4]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="text-[10px] font-mono-tabular text-[#6FA883] flex flex-wrap gap-3 items-center">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#22FF7A]/25 border border-[#22FF7A] inline-block" /> Completed
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#F59E0B]/25 border border-[#F59E0B] inline-block" /> In Progress
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#38BDF8]/25 border border-[#38BDF8] inline-block" /> Research
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#C084FC]/25 border border-[#C084FC] inline-block" /> Res. Faulted
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#F43F5E]/25 border border-[#F43F5E] inline-block" /> Failed
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredObjectives.length === 0 ? (
              <div className="border border-[#123721] bg-[#040B06] px-4 py-8 text-center text-xs font-mono-tabular text-[#6FA883]">
                {objectives.length === 0
                  ? 'All tasks cleared. Add a new directive above or speak directly to Ultron.'
                  : 'No tasks match this filter.'}
              </div>
            ) : (
              filteredObjectives.map((obj) => {
                const status = obj.status ?? (obj.done ? 'completed' : 'in_progress');
                const isDone = obj.done || status === 'completed';
                const boxStyle =
                  status === 'completed'
                    ? 'border-[#22FF7A] bg-[#22FF7A]/10 text-[#22FF7A]'
                    : status === 'failed'
                    ? 'border-[#F43F5E] bg-[#F43F5E]/10 text-[#F43F5E]'
                    : status === 'research_query'
                    ? 'border-[#38BDF8] bg-[#38BDF8]/10 text-[#38BDF8]'
                    : status === 'research_faulted'
                    ? 'border-[#C084FC] bg-[#C084FC]/10 text-[#C084FC]'
                    : 'border-[#F59E0B] bg-[#F59E0B]/10 text-[#F59E0B]';

                const labelStyle = isDone
                  ? 'line-through text-[#87BA98]'
                  : 'text-[#D8FBE4]';

                return (
                  <div
                    key={obj.id}
                    className={`w-full px-3.5 py-2.5 border ${boxStyle} flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleObjective(obj.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      {isDone ? (
                        <CheckSquare className="w-4 h-4 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 shrink-0" />
                      )}
                      <span className={`text-xs font-mono-tabular font-semibold ${labelStyle}`}>
                        {obj.label}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                      <span className="text-[10px] font-mono-tabular px-2 py-0.5 border border-current opacity-80 whitespace-nowrap uppercase">
                        {obj.sector}
                      </span>

                      <select
                        aria-label={`Change status for ${obj.label}`}
                        value={status}
                        onChange={(e) =>
                          onSetObjectiveStatus(obj.id, e.target.value as TaskStatus)
                        }
                        className="bg-[#040B06] border border-current/60 px-2 py-1 text-[10px] font-mono-tabular uppercase text-[#D8FBE4] focus:outline-none cursor-pointer"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => onDeleteObjective(obj.id)}
                        title="Delete task"
                        aria-label={`Delete ${obj.label}`}
                        className="p-1.5 border border-current/40 bg-[#040B06] hover:border-[#F43F5E] hover:text-[#F43F5E] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Sector Capacity Matrix */}
        <div className="border border-[#164429] bg-[#06120A] p-5">
          <div className="text-xs font-mono-tabular tracking-wider text-[#6FA883] mb-3">
            FACILITY SECTOR ALLOCATION
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {rooms.map((room) => (
              <div key={room.id} className="border border-[#123721] bg-[#040B06] p-3.5">
                <div className="flex items-center justify-between font-mono-tabular text-xs">
                  <span className="font-bold text-[#D8FBE4]">{room.name}</span>
                  <span className={room.paused ? 'text-[#F59E0B]' : 'text-[#22FF7A]'}>
                    {room.paused ? 'HOLD' : `${room.load}%`}
                  </span>
                </div>
                <div className="text-[11px] text-[#6FA883] mt-1">{room.subtitle}</div>
                <div className="mt-2.5 w-full h-1.5 bg-[#0B2214]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      room.paused ? 'bg-[#F59E0B]' : 'bg-[#22FF7A]'
                    }`}
                    style={{ width: `${room.load}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
