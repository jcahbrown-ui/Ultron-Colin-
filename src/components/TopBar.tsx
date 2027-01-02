import React from 'react';
import { Activity, Brain, Cpu, FolderLock, Globe, Layers, OctagonX, Play, Settings, Shield, Wallet, Zap } from 'lucide-react';
import { OSState } from '../types/os';

interface TopBarProps {
  state: OSState;
  neuralDriftAlert?: boolean;
  onToggleMode: () => void;
  onToggleHalt: () => void;
  onOpenSettings: (tab?: 'server' | 'directory' | 'ui') => void;
  onNavigate: (view: OSState['activeView']) => void;
  onOpenColdWallet: () => void;
  onOpenSkillTree: () => void;
  onOpenNeuralSwarm: () => void;
  onOpenDepartments: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  state,
  neuralDriftAlert = false,
  onToggleMode,
  onToggleHalt,
  onOpenSettings,
  onNavigate,
  onOpenColdWallet,
  onOpenSkillTree,
  onOpenNeuralSwarm,
  onOpenDepartments,
}) => {
  const etsyTotal = state.etsyStores.reduce((sum, s) => sum + s.revenue, 0);
  const factory2Total = state.outputChannels.reduce((sum, c) => sum + c.revenue, 0);
  const fiverrTotal = state.outputChannels.find((c) => c.id === 'fiverr')?.revenue ?? 0;
  const totalRevenue = etsyTotal + factory2Total;

  const formatMoney = (val: number) =>
    val.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const dirModeLabel =
    state.directory.localFolderName
      ? `DIR: ${state.directory.localFolderName.slice(0, 10).toUpperCase()}`
      : state.directory.accessMode === 'online' && state.brain.connected
        ? 'DIR: ONLINE'
        : state.directory.accessMode === 'hybrid'
          ? state.brain.connected
            ? 'DIR: HYBRID · ON'
            : 'DIR: OFFLINE+HYB'
          : 'DIR: OFFLINE';

  const isOnlineLive = state.directory.accessMode !== 'offline' && state.brain.connected;

  return (
    <header className="h-12 sm:h-14 border-b border-[#164429] bg-[#06110A] px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-3 shrink-0 select-none overflow-hidden">
      {/* Zone 1: Brand wordmark */}
      <button
        onClick={() => onNavigate('map')}
        className="flex items-center gap-1.5 sm:gap-2.5 text-left group focus:outline-none whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span className="w-7 h-7 border border-[#22FF7A]/60 bg-[#22FF7A]/10 flex items-center justify-center text-[#22FF7A] group-hover:bg-[#22FF7A]/20 transition-colors">
          <Shield className="w-4 h-4" />
        </span>
        <span className="font-display text-xs sm:text-lg font-bold tracking-[0.1em] sm:tracking-[0.12em] text-[#22FF7A]">
          ULTRON
          <span className="hidden sm:inline">-OS</span>
        </span>
      </button>

      {/* Zone 2: Live Telemetry Readouts */}
      <div className="hidden lg:flex items-center gap-4 overflow-x-auto text-xs font-mono-tabular">
        <div className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0">
          <span className="text-[#6FA883]">REV</span>
          <span className="text-[#D8FBE4] font-semibold text-sm">{formatMoney(totalRevenue)}</span>
        </div>

        <span className="text-[#164429]">/</span>

        <button
          onClick={() => onNavigate('factory1')}
          className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0 hover:text-[#22FF7A] transition-colors cursor-pointer"
        >
          <span className="text-[#6FA883]">ETSY</span>
          <span className="text-[#F59E0B] font-semibold text-sm">{formatMoney(etsyTotal)}</span>
        </button>

        <span className="text-[#164429]">/</span>

        <button
          onClick={() => onNavigate('factory2')}
          className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0 hover:text-[#22FF7A] transition-colors cursor-pointer"
        >
          <span className="text-[#6FA883]">LAB</span>
          <span className="text-[#E879F9] font-semibold text-sm">{formatMoney(fiverrTotal)}</span>
        </button>

        <span className="text-[#164429]">/</span>

        <div className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0">
          <span className="text-[#6FA883]">QA</span>
          <span className="text-[#22FF7A] font-semibold">{state.qaStats.approved} PASS</span>
        </div>

        <span className="text-[#164429]">/</span>

        <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
          <span className="text-[#6FA883]">MORALE</span>
          <div className="w-14 h-2 bg-[#0B2214] border border-[#164429] overflow-hidden">
            <div
              className="h-full bg-[#22FF7A] transition-all duration-300"
              style={{ width: `${state.morale}%` }}
            />
          </div>
          <span className="text-[#22FF7A] font-semibold">{state.morale}%</span>
        </div>
      </div>

      {/* Zone 3: Core Controls (guaranteed single-row fit on mobile) */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          onClick={onOpenColdWallet}
          title="Open Ultron Cold Wallet & Bank Account Withdrawal Gateway"
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono-tabular font-semibold border border-[#22FF7A]/70 bg-[#22FF7A]/12 text-[#22FF7A] hover:bg-[#22FF7A]/22 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>VAULT: ${state.coldWallet.balanceUsd.toFixed(0)}</span>
        </button>

        <button
          onClick={onOpenSkillTree}
          title="View Worker Roster, AI Engines & Skill Trees"
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono-tabular font-semibold border border-[#38BDF8]/70 bg-[#38BDF8]/12 text-[#38BDF8] hover:bg-[#38BDF8]/22 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>SKILL TREES</span>
        </button>

        <button
          onClick={() => onOpenSettings('server')}
          aria-label="AI Brain Server Settings"
          title={
            state.brain.connected
              ? `AI Brain Connected (${state.brain.model})`
              : 'Connect or Configure AI Brain Server'
          }
          className={`w-8 h-8 sm:w-auto sm:h-auto flex items-center justify-center sm:gap-1.5 sm:px-2.5 sm:py-1.5 text-[11px] font-mono-tabular font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            state.brain.connected
              ? 'border-[#22FF7A]/80 bg-[#22FF7A]/12 text-[#22FF7A] hover:bg-[#22FF7A]/22'
              : 'border-[#F59E0B]/70 bg-[#F59E0B]/10 text-[#F59E0B] hover:bg-[#F59E0B]/20'
          }`}
        >
          <Brain className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">BRAIN</span>
        </button>

        <button
          onClick={onOpenNeuralSwarm}
          aria-label="Neural Engine and Swarm Sync"
          title="Open Standalone Neural Intent Engine, RAM Guard, Worker Pool & Swarm Sync"
          className={`w-8 h-8 sm:w-auto sm:h-auto flex items-center justify-center sm:gap-1.5 sm:px-2.5 sm:py-1.5 text-[11px] font-mono-tabular font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            neuralDriftAlert
              ? 'border-[#F43F5E] bg-[#F43F5E]/15 text-[#F43F5E] animate-pulse'
              : 'border-[#38BDF8]/70 bg-[#38BDF8]/12 text-[#38BDF8] hover:bg-[#38BDF8]/22'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">NEURAL</span>
        </button>

        <button
          onClick={onOpenDepartments}
          aria-label="Switch single bay department"
          title="Shift one bay's department profile at a time (Research Lab stays fixed)"
          className="w-8 h-8 sm:w-auto sm:h-auto flex items-center justify-center sm:gap-1.5 sm:px-2.5 sm:py-1.5 text-[11px] font-mono-tabular font-semibold border border-[#22FF7A]/70 bg-[#22FF7A]/10 text-[#22FF7A] hover:bg-[#22FF7A]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">DEPTS</span>
        </button>

        <button
          onClick={() => onOpenSettings('directory')}
          title="Open Offline / Online Directory & Vocabulary Matrix"
          className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono-tabular font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isOnlineLive
              ? 'border-[#38BDF8]/70 bg-[#38BDF8]/12 text-[#38BDF8] hover:bg-[#38BDF8]/20'
              : 'border-[#34D399]/60 bg-[#34D399]/10 text-[#34D399] hover:bg-[#34D399]/20'
          }`}
        >
          {isOnlineLive ? (
            <Globe className="w-3.5 h-3.5" />
          ) : (
            <FolderLock className="w-3.5 h-3.5" />
          )}
          <span>{dirModeLabel}</span>
        </button>

        <button
          onClick={onToggleMode}
          aria-label={`Mode: ${state.halted ? 'Halted' : state.mode}`}
          className={`h-8 sm:h-auto flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 sm:py-1.5 text-[10px] sm:text-xs font-mono-tabular font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            state.mode === 'autopilot' && !state.halted
              ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25'
              : 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B] hover:bg-[#F59E0B]/25'
          }`}
        >
          <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          <span className="sm:hidden">
            {state.halted ? 'HALT' : state.mode === 'autopilot' ? 'AUTO' : 'MAN'}
          </span>
          <span className="hidden sm:inline">
            MODE: {state.halted ? 'HALTED' : state.mode.toUpperCase()}
          </span>
        </button>

        <button
          onClick={onToggleHalt}
          aria-label={state.halted ? 'Resume all operations' : 'Stop all operations'}
          title={state.halted ? 'Resume all operations' : 'Emergency stop all operations'}
          className={`w-8 h-8 sm:w-auto sm:h-auto flex items-center justify-center sm:gap-1.5 sm:px-3 sm:py-1.5 text-xs font-mono-tabular font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            state.halted
              ? 'border-[#22FF7A] bg-[#22FF7A] text-[#041008] hover:bg-[#4ADE80]'
              : 'border-[#F43F5E]/80 bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E]/20'
          }`}
        >
          {state.halted ? <Play className="w-3.5 h-3.5" /> : <OctagonX className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{state.halted ? 'RESUME' : 'STOP ALL'}</span>
        </button>

        <button
          onClick={() => onOpenSettings('server')}
          aria-label="Settings and AI Server Portal"
          title={
            state.brain.connected
              ? `Settings · Online Brain (${state.brain.model})`
              : 'Settings, Directory & AI Server Portal'
          }
          className={`relative w-8 h-8 sm:w-auto sm:h-auto flex items-center justify-center sm:p-2 border transition-colors shrink-0 cursor-pointer ${
            state.brain.connected
              ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25'
              : 'border-[#164429] bg-[#07150C] text-[#87BA98] hover:border-[#22FF7A] hover:text-[#22FF7A]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span
            className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
              state.brain.connected ? 'bg-[#38BDF8]' : 'bg-[#22FF7A]/60'
            }`}
          />
        </button>
      </div>
    </header>
  );
};
