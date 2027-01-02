import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Code2,
  Edit3,
  Lock,
  Pause,
  Play,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import {
  Agent,
  VibeBotPacket,
  VibeCoderBot,
  VibePacketStage,
  VibePacketTemplateKind,
} from '../types/os';
import { VIBE_TEMPLATE_META } from '../utils/vibePacketBots';

interface VibeCodingBotDeckProps {
  bots: VibeCoderBot[];
  packets: VibeBotPacket[];
  vibeAgents: Agent[];
  isPaused: boolean;
  onToggleBotAuto: (botId: string) => void;
  onBuildPacket: (botId: string, templateKind?: VibePacketTemplateKind, customTitle?: string) => void;
  onScreenPacket: (packetId: string, reviewerName: string) => void;
  onUpdatePacket: (packetId: string, title: string, codeSnippet: string, editorName: string) => void;
  onApprovePacket: (packetId: string, reviewerName: string) => void;
  onPushPacketToQa: (packetId: string, reviewerName: string) => void;
  onSendPacketToSale: (packetId: string, reviewerName: string) => void;
  onDeletePacket: (packetId: string) => void;
}

const STAGE_META: Record<VibePacketStage, { label: string; cls: string }> = {
  in_house_draft: {
    label: 'IN-HOUSE DRAFT',
    cls: 'border-[#F59E0B]/70 bg-[#F59E0B]/10 text-[#F59E0B]',
  },
  in_house_screened: {
    label: 'SCREENED OK',
    cls: 'border-[#38BDF8]/70 bg-[#38BDF8]/10 text-[#38BDF8]',
  },
  in_house_approved: {
    label: 'APPROVED IN-HOUSE',
    cls: 'border-[#22FF7A]/70 bg-[#22FF7A]/12 text-[#22FF7A]',
  },
  pushed_to_qa: {
    label: 'AT ULTRON QA',
    cls: 'border-[#C084FC]/70 bg-[#C084FC]/12 text-[#C084FC]',
  },
  sent_to_sale: {
    label: 'SENT TO SALE',
    cls: 'border-[#34D399] bg-[#34D399]/15 text-[#34D399]',
  },
};

export const VibeCodingBotDeck: React.FC<VibeCodingBotDeckProps> = ({
  bots,
  packets,
  vibeAgents,
  isPaused,
  onToggleBotAuto,
  onBuildPacket,
  onScreenPacket,
  onUpdatePacket,
  onApprovePacket,
  onPushPacketToQa,
  onSendPacketToSale,
  onDeletePacket,
}) => {
  const [filter, setFilter] = useState<'all' | 'in_house' | 'approved' | 'qa' | 'sale'>('all');
  const [selectedBotId, setSelectedBotId] = useState<string>(bots[0]?.id ?? 'vibe-bot-01');
  const [templateKind, setTemplateKind] = useState<VibePacketTemplateKind>('html5_game');
  const [customTitle, setCustomTitle] = useState('');
  const [reviewerName, setReviewerName] = useState<string>(vibeAgents[0]?.name ?? 'CIPHER');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCode, setEditCode] = useState('');

  const filteredPackets = packets.filter((p) => {
    if (filter === 'in_house') {
      return p.stage === 'in_house_draft' || p.stage === 'in_house_screened';
    }
    if (filter === 'approved') return p.stage === 'in_house_approved';
    if (filter === 'qa') return p.stage === 'pushed_to_qa';
    if (filter === 'sale') return p.stage === 'sent_to_sale';
    return true;
  });

  const openEditor = (pkt: VibeBotPacket) => {
    if (editingId === pkt.id) {
      setEditingId(null);
      return;
    }
    setEditingId(pkt.id);
    setEditTitle(pkt.title);
    setEditCode(pkt.codeSnippet);
  };

  const handleManualBuild = (e: React.FormEvent) => {
    e.preventDefault();
    onBuildPacket(selectedBotId, templateKind, customTitle.trim() || undefined);
    setCustomTitle('');
  };

  return (
    <section
      aria-label="Vibe Coding Local Packet-Programmer Bots"
      className="border border-[#C084FC]/60 bg-[#06120A] p-4 space-y-3.5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#123721] pb-2.5">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#C084FC]" />
          <span className="text-xs font-mono-tabular font-bold tracking-wider text-[#D8FBE4]">
            LOCAL PACKET-PROGRAMMER BOTS
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono-tabular border border-[#C084FC]/60 bg-[#C084FC]/10 text-[#C084FC]">
            <Lock className="w-2.5 h-2.5" />
            <span>LOCKED TO VIBE CODING (FACTORY 2)</span>
          </span>
        </div>

        <div className="flex items-center gap-2 text-[10.5px] font-mono-tabular">
          <span className="text-[#6FA883]">REVIEWING AGENT:</span>
          <select
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            className="bg-[#040B06] border border-[#164429] px-2 py-1 text-[#22FF7A] focus:outline-none"
          >
            {(vibeAgents.length > 0 ? vibeAgents : [{ id: 'cipher', name: 'CIPHER' }]).map((a) => (
              <option key={a.id} value={a.name}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Dedicated Bot Roster */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 font-mono-tabular text-xs">
        {bots.map((bot) => (
          <div
            key={bot.id}
            className="border border-[#164429] bg-[#040B06] p-3 flex flex-col justify-between gap-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold text-[#D8FBE4] flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5 text-[#C084FC]" />
                  <span>{bot.name}</span>
                </div>
                <div className="text-[10px] text-[#6FA883] mt-0.5">
                  {VIBE_TEMPLATE_META[bot.specialty].label}
                </div>
              </div>
              <span
                className={`px-1.5 py-0.5 text-[9.5px] border ${
                  bot.autoMode && !isPaused
                    ? 'border-[#22FF7A] bg-[#22FF7A]/12 text-[#22FF7A]'
                    : 'border-[#164429] text-[#6FA883]'
                }`}
              >
                {isPaused ? 'HOLD' : bot.autoMode ? 'AUTO' : 'IDLE'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#10301D]">
              <span className="text-[10px] text-[#87BA98]">{bot.packetsBuilt} BUILT</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleBotAuto(bot.id)}
                  className={`px-2 py-1 text-[10px] border flex items-center gap-1 cursor-pointer ${
                    bot.autoMode
                      ? 'border-[#F59E0B]/70 text-[#F59E0B] bg-[#F59E0B]/10'
                      : 'border-[#164429] text-[#87BA98] hover:border-[#22FF7A] hover:text-[#22FF7A]'
                  }`}
                >
                  {bot.autoMode ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                  <span>{bot.autoMode ? 'PAUSE' : 'AUTO'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onBuildPacket(bot.id)}
                  className="px-2 py-1 text-[10px] border border-[#C084FC]/70 bg-[#C084FC]/12 text-[#C084FC] hover:bg-[#C084FC]/22 cursor-pointer font-semibold"
                >
                  BUILD
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Offline Program Builder */}
      <form
        onSubmit={handleManualBuild}
        className="grid grid-cols-1 lg:grid-cols-12 gap-2 font-mono-tabular text-xs border border-[#123721] bg-[#040B06] p-2.5"
      >
        <select
          value={selectedBotId}
          onChange={(e) => setSelectedBotId(e.target.value)}
          className="lg:col-span-2 bg-[#06120A] border border-[#164429] px-2 py-1.5 text-[#D8FBE4] focus:outline-none"
        >
          {bots.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={templateKind}
          onChange={(e) => setTemplateKind(e.target.value as VibePacketTemplateKind)}
          className="lg:col-span-3 bg-[#06120A] border border-[#164429] px-2 py-1.5 text-[#D8FBE4] focus:outline-none"
        >
          {(Object.keys(VIBE_TEMPLATE_META) as VibePacketTemplateKind[]).map((k) => (
            <option key={k} value={k}>
              {VIBE_TEMPLATE_META[k].label}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={customTitle}
          onChange={(e) => setCustomTitle(e.target.value)}
          placeholder="Optional packet title (zero AI tokens, offline template)..."
          className="lg:col-span-5 bg-[#06120A] border border-[#164429] px-2.5 py-1.5 text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#C084FC]"
        />

        <button
          type="submit"
          className="lg:col-span-2 px-3 py-1.5 border border-[#C084FC] bg-[#C084FC]/15 text-[#C084FC] hover:bg-[#C084FC]/25 font-semibold cursor-pointer"
        >
          + CREATE PACKET
        </button>
      </form>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[10.5px]">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `ALL (${packets.length})` },
              {
                id: 'in_house',
                label: `IN-HOUSE (${packets.filter((p) => p.stage === 'in_house_draft' || p.stage === 'in_house_screened').length})`,
              },
              {
                id: 'approved',
                label: `APPROVED (${packets.filter((p) => p.stage === 'in_house_approved').length})`,
              },
              {
                id: 'qa',
                label: `ULTRON QA (${packets.filter((p) => p.stage === 'pushed_to_qa').length})`,
              },
              {
                id: 'sale',
                label: `FOR SALE (${packets.filter((p) => p.stage === 'sent_to_sale').length})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-2.5 py-1 border cursor-pointer ${
                filter === t.id
                  ? 'border-[#22FF7A] bg-[#22FF7A]/12 text-[#22FF7A]'
                  : 'border-[#164429] bg-[#040B06] text-[#6FA883] hover:text-[#D8FBE4]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="text-[#6FA883]">
          Screen &amp; update in-house, then push to Ultron QA or directly to Sale.
        </span>
      </div>

      {/* Packet Queue */}
      {filteredPackets.length === 0 ? (
        <div className="border border-dashed border-[#164429] bg-[#040B06] p-4 text-center text-xs font-mono-tabular text-[#6FA883]">
          No code packets in this stage. Click BUILD on a local bot above to create one offline.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
          {filteredPackets.map((pkt) => {
            const stageMeta = STAGE_META[pkt.stage];
            const isEditing = editingId === pkt.id;
            const canReleaseToSale =
              pkt.stage === 'in_house_approved' || pkt.stage === 'pushed_to_qa';

            return (
              <div
                key={pkt.id}
                className="border border-[#164429] bg-[#040B06] p-3 space-y-2 font-mono-tabular text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[#C084FC] font-bold">{pkt.code}</span>
                      <span className="text-[#D8FBE4] font-semibold font-sans">{pkt.title}</span>
                      <span className="text-[10px] text-[#6FA883]">v{pkt.version}</span>
                      <span className={`px-1.5 py-0.5 text-[9.5px] border ${stageMeta.cls}`}>
                        {stageMeta.label}
                      </span>
                      {pkt.mechanicSpecCode && (
                        <span className="px-1.5 py-0.5 text-[9.5px] border border-[#22FF7A]/60 bg-[#22FF7A]/10 text-[#22FF7A]">
                          CLEAN-ROOM · {pkt.mechanicSpecCode}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#6FA883] mt-0.5">
                      By {pkt.botName} · {VIBE_TEMPLATE_META[pkt.templateKind].short} · Verb: {pkt.verb}
                      {pkt.screenedBy ? ` · Screened: ${pkt.screenedBy}` : ''}
                      {pkt.updatedBy ? ` · Edited: ${pkt.updatedBy}` : ''}
                    </div>
                    {pkt.firewallNote && (
                      <div className="text-[9.5px] text-[#38BDF8] mt-0.5">{pkt.firewallNote}</div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeletePacket(pkt.id)}
                    aria-label={`Delete packet ${pkt.code}`}
                    className="p-1 text-[#5C9270] hover:text-[#F43F5E] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* In-House Check Summary */}
                {(pkt.checksPassed.length > 0 || pkt.checkIssues.length > 0) && (
                  <div className="flex flex-wrap gap-1.5 text-[9.5px]">
                    {pkt.checksPassed.map((c) => (
                      <span
                        key={c}
                        className="px-1.5 py-0.5 border border-[#22FF7A]/40 bg-[#22FF7A]/10 text-[#22FF7A]"
                      >
                        ✓ {c}
                      </span>
                    ))}
                    {pkt.checkIssues.map((iss) => (
                      <span
                        key={iss}
                        className="px-1.5 py-0.5 border border-[#F43F5E]/60 bg-[#F43F5E]/10 text-[#F43F5E]"
                      >
                        ! {iss}
                      </span>
                    ))}
                  </div>
                )}

                {/* Inline Code / Template Editor */}
                {isEditing && (
                  <div className="border border-[#164429] bg-[#06120A] p-2.5 space-y-2">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-[#040B06] border border-[#164429] px-2.5 py-1 text-xs text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                    />
                    <textarea
                      rows={6}
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value)}
                      className="w-full bg-[#040B06] border border-[#164429] p-2 text-[11px] font-mono-tabular text-[#A3D9B5] focus:outline-none focus:border-[#22FF7A]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 text-[10px] border border-[#164429] text-[#6FA883] cursor-pointer"
                      >
                        CANCEL
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdatePacket(pkt.id, editTitle, editCode, reviewerName);
                          setEditingId(null);
                        }}
                        className="px-3 py-1 text-[10px] border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] font-semibold cursor-pointer"
                      >
                        SAVE UPDATE (v{pkt.version + 1})
                      </button>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#10301D]">
                  <button
                    type="button"
                    onClick={() => openEditor(pkt)}
                    className="flex items-center gap-1 px-2 py-1 text-[10px] border border-[#164429] text-[#D8FBE4] hover:border-[#22FF7A] cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{isEditing ? 'CLOSE CODE' : 'INSPECT / EDIT'}</span>
                  </button>

                  {pkt.stage !== 'sent_to_sale' && (
                    <button
                      type="button"
                      onClick={() => onScreenPacket(pkt.id, reviewerName)}
                      className="flex items-center gap-1 px-2 py-1 text-[10px] border border-[#38BDF8]/60 bg-[#38BDF8]/10 text-[#38BDF8] hover:bg-[#38BDF8]/20 cursor-pointer"
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>IN-HOUSE SCREEN</span>
                    </button>
                  )}

                  {pkt.stage === 'in_house_screened' && (
                    <button
                      type="button"
                      onClick={() => onApprovePacket(pkt.id, reviewerName)}
                      className="flex items-center gap-1 px-2 py-1 text-[10px] border border-[#22FF7A]/70 bg-[#22FF7A]/12 text-[#22FF7A] hover:bg-[#22FF7A]/22 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>APPROVE IN-HOUSE</span>
                    </button>
                  )}

                  {pkt.stage !== 'pushed_to_qa' && pkt.stage !== 'sent_to_sale' && (
                    <button
                      type="button"
                      onClick={() => onPushPacketToQa(pkt.id, reviewerName)}
                      className="flex items-center gap-1 px-2 py-1 text-[10px] border border-[#C084FC]/70 bg-[#C084FC]/12 text-[#C084FC] hover:bg-[#C084FC]/22 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>PUSH TO ULTRON QA</span>
                    </button>
                  )}

                  {canReleaseToSale && (
                    <button
                      type="button"
                      onClick={() => onSendPacketToSale(pkt.id, reviewerName)}
                      className="flex items-center gap-1 px-2 py-1 text-[10px] border border-[#34D399] bg-[#34D399]/15 text-[#34D399] hover:bg-[#34D399]/25 font-semibold cursor-pointer ml-auto"
                    >
                      <ShoppingBag className="w-3 h-3" />
                      <span>SEND TO SALE (LIBRARY)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
