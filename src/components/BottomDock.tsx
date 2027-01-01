import React from 'react';
import {
  Bot,
  CheckSquare,
  Map as MapIcon,
  MessageSquare,
  MonitorPlay,
  Package,
  Radar,
  ShoppingBag,
  Terminal,
} from 'lucide-react';
import { ViewTab } from '../types/os';

interface BottomDockProps {
  activeView: ViewTab;
  libraryCount: number;
  chatOpen: boolean;
  chatCount: number;
  onSelectView: (view: ViewTab) => void;
  onToggleChat: () => void;
}

const NAV_ITEMS: { id: ViewTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'agents', label: 'AGENTS', icon: Bot },
  { id: 'map', label: 'MAP', icon: MapIcon },
  { id: 'research', label: 'RESEARCH', icon: Radar },
  { id: 'factory1', label: 'FACTORY 1 · ETSY', icon: ShoppingBag },
  { id: 'factory2', label: 'LAB · CODE & ASSETS', icon: MonitorPlay },
  { id: 'library', label: 'LIBRARY', icon: Package },
  { id: 'tasks', label: 'TASKS', icon: CheckSquare },
  { id: 'logs', label: 'LOGS', icon: Terminal },
];

export const BottomDock: React.FC<BottomDockProps> = ({
  activeView,
  libraryCount,
  chatOpen,
  chatCount,
  onSelectView,
  onToggleChat,
}) => {
  return (
    <nav
      aria-label="Primary Console Navigation"
      className="h-12 border-t border-[#164429] bg-[#06110A] px-4 flex items-center justify-center gap-2 shrink-0 overflow-x-auto"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeView === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onSelectView(item.id)}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-mono-tabular font-semibold tracking-wider border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A]'
                : 'border-[#164429] bg-[#07150C] text-[#6FA883] hover:text-[#D8FBE4] hover:border-[#256D43]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>
              {item.label}
              {item.id === 'library' && libraryCount > 0 ? ` (${libraryCount})` : ''}
            </span>
          </button>
        );
      })}

      <span className="h-5 w-px bg-[#164429] mx-0.5 shrink-0" />

      <button
        type="button"
        onClick={onToggleChat}
        className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-mono-tabular font-semibold tracking-wider border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          chatOpen
            ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8]'
            : 'border-[#22FF7A]/60 bg-[#0A2213] text-[#22FF7A] hover:bg-[#22FF7A]/15'
        }`}
      >
        <MessageSquare className="w-3.5 h-3.5" />
        <span>DIRECTION CHAT ({chatCount})</span>
      </button>
    </nav>
  );
};
