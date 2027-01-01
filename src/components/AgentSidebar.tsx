import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Agent } from '../types/os';
import { generateAgentAvatar } from '../utils/generators';

interface AgentSidebarProps {
  agents: Agent[];
  selectedAgentId: string;
  halted?: boolean;
  onSelectAgent: (agentId: string) => void;
  onInspectAgent: (agentId: string) => void;
}

export const AgentSidebar: React.FC<AgentSidebarProps> = ({
  agents,
  selectedAgentId,
  halted = false,
  onSelectAgent,
  onInspectAgent,
}) => {
  const [query, setQuery] = useState('');

  const avatars = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of agents) {
      map[a.id] = generateAgentAvatar(a.name, a.id === 'ultron');
    }
    return map;
  }, [agents]);

  const filtered = agents.filter(
    (a) =>
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      a.roomLabel.toLowerCase().includes(query.toLowerCase()) ||
      a.roleClass.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <aside className="w-64 border-r border-[#164429] bg-[#050E08] flex flex-col shrink-0 h-full overflow-hidden">
      <div className="px-3.5 py-3 border-b border-[#164429] flex items-center justify-between gap-2">
        <span className="font-display text-xs font-semibold tracking-[0.12em] text-[#6FA883]">
          AGENTS · {agents.length} LINKED
        </span>
      </div>

      <div className="p-2.5 border-b border-[#164429]/70">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#568968] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter agent or sector..."
            className="w-full bg-[#07150C] border border-[#164429] pl-8 pr-2.5 py-1.5 text-xs font-mono-tabular text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#22FF7A]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#10301D]">
        {filtered.map((agent) => {
          const isSelected = agent.id === selectedAgentId;
          const isHolding = halted || agent.status === 'holding';
          return (
            <button
              key={agent.id}
              onClick={() => onSelectAgent(agent.id)}
              onDoubleClick={() => onInspectAgent(agent.id)}
              className={`w-full px-3 py-2.5 flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#22FF7A] text-[#041008]'
                  : 'hover:bg-[#0B1E12] text-[#C6F6D5]'
              }`}
            >
              <img
                src={avatars[agent.id]}
                alt={agent.name}
                width={32}
                height={32}
                className={`w-8 h-8 border shrink-0 [image-rendering:pixelated] bg-[#030A05] ${
                  isSelected ? 'border-[#041008]' : 'border-[#164429]'
                }`}
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 font-mono-tabular">
                  <span className="text-xs font-bold tracking-wider truncate">{agent.name}</span>
                  <span
                    className={`text-[10px] shrink-0 font-semibold ${
                      isSelected
                        ? 'text-[#052913]'
                        : isHolding
                          ? 'text-[#F59E0B]'
                          : 'text-[#22FF7A]'
                    }`}
                  >
                    LV {agent.lv}
                  </span>
                </div>
                <div
                  className={`text-[10px] truncate ${
                    isSelected ? 'text-[#083018] font-medium' : 'text-[#5C9270]'
                  }`}
                >
                  {isHolding ? 'HOLD · ' : ''}
                  {agent.roomLabel.replace(' · Commerce Bay', '').replace(' · Precision Bay', '')}
                </div>
              </div>
            </button>
          );
        })}

        {filtered.length === 0 && (
          <div className="p-4 text-xs font-mono-tabular text-[#568968] text-center">
            No matching agents found.
          </div>
        )}
      </div>

      <div className="px-3.5 py-2 border-t border-[#164429] bg-[#040B06] flex items-center justify-between text-[11px] font-mono-tabular text-[#5C9270]">
        <span>ACTIVE</span>
        <span className={halted ? 'text-[#F43F5E]' : 'text-[#22FF7A]'}>
          {halted
            ? 'ALL HALTED'
            : `${agents.filter((a) => a.status !== 'holding').length}/${agents.length} WORKING`}
        </span>
      </div>
    </aside>
  );
};
