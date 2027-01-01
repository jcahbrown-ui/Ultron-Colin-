import React from 'react';
import { Bot, CheckCircle2, DownloadCloud, Cpu, Shield, X } from 'lucide-react';
import { WorkerSkillProfile } from '../types/os';

interface WorkerSkillTreeModalProps {
  profiles: WorkerSkillProfile[];
  onTriggerDownload: (agentId: string, skillId: string) => void;
  onClose: () => void;
}

export const WorkerSkillTreeModal: React.FC<WorkerSkillTreeModalProps> = ({
  profiles,
  onTriggerDownload,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl border border-[#38BDF8] bg-[#06120A] p-5 space-y-4 shadow-[0_0_40px_rgba(56,189,248,0.25)] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#164429] pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#38BDF8]" />
            <div>
              <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                STATION ARCHITECTURE · WORKER ROSTER &amp; SKILL TREES
              </div>
              <h2 className="font-display text-lg font-bold text-[#D8FBE4]">
                ASSOCIATED AI ENGINES &amp; SKILL CONNECTION MATRIX
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 border border-[#164429] text-[#6FA883] hover:text-[#38BDF8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#87BA98]">
          Ultron oversees all worker nodes, associated AI models, and skill tree connections. Trigger necessary downloads or bridge integrations below when prompted by Ultron.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profiles.map((profile) => (
            <div key={profile.agentId} className="border border-[#164429] bg-[#040B06] p-4 space-y-3">
              <div className="flex items-start justify-between gap-2 border-b border-[#10301D] pb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 border border-[#38BDF8]/60 bg-[#38BDF8]/10 flex items-center justify-center text-[#38BDF8]">
                    <Bot className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="font-mono-tabular text-sm font-bold text-[#D8FBE4]">
                      {profile.agentName}
                    </div>
                    <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                      {profile.role}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 text-[10px] font-mono-tabular border border-[#38BDF8]/50 bg-[#38BDF8]/10 text-[#38BDF8]">
                  {profile.aiEngine}
                </span>
              </div>

              {/* Skill Tree Nodes */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono-tabular tracking-wider text-[#6FA883]">
                  SKILL TREE &amp; CONNECTIONS
                </div>
                {profile.skills.map((skill) => (
                  <div
                    key={skill.id}
                    className="border border-[#123721] bg-[#030805] p-2.5 flex items-start justify-between gap-3 text-xs font-mono-tabular"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-[#D8FBE4] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#22FF7A] shrink-0" />
                        <span className="truncate">{skill.title}</span>
                      </div>
                      <p className="text-[11px] text-[#87BA98] font-sans">{skill.description}</p>
                    </div>

                    {skill.requiredDownload && (
                      <button
                        onClick={() => onTriggerDownload(profile.agentId, skill.id)}
                        className="px-2.5 py-1 border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <DownloadCloud className="w-3 h-3" />
                        <span>DOWNLOAD</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
