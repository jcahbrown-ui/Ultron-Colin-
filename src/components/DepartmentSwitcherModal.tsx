import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Gamepad2,
  Layers,
  Lock,
  Megaphone,
  Music,
  Radar,
  ShoppingBag,
  Unlock,
  X,
} from 'lucide-react';
import {
  DepartmentProfileId,
  DepartmentShiftRecord,
  DepartmentSlotId,
  DepartmentSlotState,
} from '../types/os';
import {
  DEPARTMENT_PROFILES,
  DEPARTMENT_SLOT_META,
  DEPARTMENT_SLOT_ORDER,
  SHIFTABLE_PROFILE_IDS,
} from '../utils/departmentProfiles';

interface DepartmentSwitcherModalProps {
  slots: Record<DepartmentSlotId, DepartmentSlotState>;
  history: DepartmentShiftRecord[];
  initialBayId?: DepartmentSlotId;
  onShiftSlot: (
    slotId: DepartmentSlotId,
    profileId: DepartmentProfileId,
    overrides: { genre: string; subject: string; batchScale: number }
  ) => { ok: boolean; error?: string };
  onToggleLock: (slotId: DepartmentSlotId) => void;
  onResetOpenBays?: () => { resetCount: number; skipped: string[] };
  onClose: () => void;
}

const PROFILE_ICONS: Record<DepartmentProfileId, React.ComponentType<{ className?: string }>> = {
  RESEARCH_LAB: Radar,
  GAME_DEV: Gamepad2,
  ETSY_SHOP: ShoppingBag,
  CODE_LAB: Code2,
  AUDIO_STUDIO: Music,
  MARKETING: Megaphone,
};

const ACCENT_STYLES: Record<
  'green' | 'cyan' | 'amber' | 'magenta' | 'yellow' | 'emerald',
  { border: string; bg: string; text: string }
> = {
  green: { border: 'border-[#22FF7A]', bg: 'bg-[#22FF7A]/12', text: 'text-[#22FF7A]' },
  cyan: { border: 'border-[#38BDF8]', bg: 'bg-[#38BDF8]/12', text: 'text-[#38BDF8]' },
  amber: { border: 'border-[#F59E0B]', bg: 'bg-[#F59E0B]/12', text: 'text-[#F59E0B]' },
  magenta: { border: 'border-[#E879F9]', bg: 'bg-[#E879F9]/12', text: 'text-[#E879F9]' },
  yellow: { border: 'border-[#FACC15]', bg: 'bg-[#FACC15]/12', text: 'text-[#FACC15]' },
  emerald: { border: 'border-[#34D399]', bg: 'bg-[#34D399]/12', text: 'text-[#34D399]' },
};

export const DepartmentSwitcherModal: React.FC<DepartmentSwitcherModalProps> = ({
  slots,
  history,
  initialBayId,
  onShiftSlot,
  onToggleLock,
  onResetOpenBays,
  onClose,
}) => {
  const defaultBay: DepartmentSlotId =
    initialBayId && !slots[initialBayId].permanentLock ? initialBayId : 'factory1';

  const [selectedBayId, setSelectedBayId] = useState<DepartmentSlotId>(defaultBay);
  const activeBay = slots[selectedBayId];
  const [selectedProfileId, setSelectedProfileId] = useState<DepartmentProfileId>(
    DEPARTMENT_PROFILES[activeBay.profileId].fixed ? 'GAME_DEV' : activeBay.profileId
  );
  const [genre, setGenre] = useState(activeBay.genre);
  const [subject, setSubject] = useState(activeBay.subject);
  const [batchScale, setBatchScale] = useState(activeBay.batchScale);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const bay = slots[selectedBayId];
    if (!bay) return;
    const nextProfile = DEPARTMENT_PROFILES[bay.profileId].fixed ? 'GAME_DEV' : bay.profileId;
    setSelectedProfileId(nextProfile);
    setGenre(bay.genre);
    setSubject(bay.subject);
    setBatchScale(bay.batchScale);
    setNotice(null);
  }, [selectedBayId]);

  const handleChooseProfile = (profileId: DepartmentProfileId) => {
    const meta = DEPARTMENT_PROFILES[profileId];
    if (meta.fixed) return;
    setSelectedProfileId(profileId);
    setGenre(meta.defaultGenre);
    setSubject(meta.defaultSubject);
    setBatchScale(meta.defaultBatchScale);
    setNotice(null);
  };

  const handleApplyShift = () => {
    const res = onShiftSlot(selectedBayId, selectedProfileId, {
      genre: genre.trim(),
      subject: subject.trim(),
      batchScale,
    });
    if (!res.ok) {
      setNotice({ kind: 'err', text: res.error ?? 'Could not shift this bay.' });
      return;
    }
    const targetMeta = DEPARTMENT_PROFILES[selectedProfileId];
    const bayMeta = DEPARTMENT_SLOT_META[selectedBayId];
    setNotice({
      kind: 'ok',
      text: `${bayMeta.name} → ${targetMeta.label}. Other bays unchanged.`,
    });
  };

  const handleResetAllOpen = () => {
    if (!onResetOpenBays) return;
    const { resetCount, skipped } = onResetOpenBays();
    setNotice({
      kind: 'ok',
      text:
        resetCount > 0
          ? `Reset ${resetCount} open bay(s). Kept: ${skipped.join(', ')}.`
          : `Already default. Kept: ${skipped.join(', ')}.`,
    });
  };

  const stagedProfile = DEPARTMENT_PROFILES[selectedProfileId];
  const stagedAccent = ACCENT_STYLES[stagedProfile.accent];
  const bayLocked = activeBay.permanentLock || activeBay.locked;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Single-Bay Department Switcher"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88dvh] flex flex-col border border-[#22FF7A] bg-[#06120A] overflow-hidden"
      >
        {/* Sticky Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5 sm:py-3 border-b border-[#164429] bg-[#051009]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[9.5px] font-mono-tabular tracking-[0.12em] text-[#22FF7A]">
              <Layers className="w-3 h-3 shrink-0" />
              <span className="truncate">SINGLE-BAY PIVOT · RESEARCH FIXED</span>
            </div>
            <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-[#D8FBE4]">
              DEPARTMENT SWITCHER
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onResetOpenBays && (
              <button
                type="button"
                onClick={handleResetAllOpen}
                className="px-2 py-1.5 text-[9.5px] font-mono-tabular border border-[#164429] bg-[#040B06] text-[#87BA98] hover:border-[#F59E0B] hover:text-[#F59E0B] cursor-pointer whitespace-nowrap"
              >
                RESET OPEN
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Department Switcher"
              className="p-1.5 border border-[#164429] text-[#6FA883] hover:border-[#22FF7A] hover:text-[#22FF7A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3.5">
          {/* Step 1: Compact 2-Column Bay Grid */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono-tabular font-semibold tracking-wider text-[#6FA883]">
              1 · PICK ONE BAY
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
              {DEPARTMENT_SLOT_ORDER.map((slotId) => {
                const slot = slots[slotId];
                const slotMeta = DEPARTMENT_SLOT_META[slotId];
                const profile = DEPARTMENT_PROFILES[slot.profileId];
                const accent = ACCENT_STYLES[profile.accent];
                const Icon = PROFILE_ICONS[slot.profileId];
                const isSelected = slotId === selectedBayId;

                return (
                  <div
                    key={slotId}
                    className={`border p-2 sm:p-2.5 transition-colors ${
                      slot.permanentLock
                        ? 'border-[#38BDF8]/40 bg-[#040B06] opacity-90'
                        : isSelected
                          ? `${accent.border} ${accent.bg}`
                          : 'border-[#164429] bg-[#040B06] hover:border-[#256D43]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <button
                        type="button"
                        disabled={slot.permanentLock}
                        onClick={() => setSelectedBayId(slotId)}
                        className={`flex-1 min-w-0 text-left ${slot.permanentLock ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <div className="flex items-center gap-1 text-[9.5px] font-mono-tabular text-[#87BA98]">
                          <Icon className={`w-3 h-3 shrink-0 ${accent.text}`} />
                          <span className="truncate">{slotMeta.shortName}</span>
                        </div>
                        <div className={`text-xs font-bold font-mono-tabular mt-0.5 truncate ${accent.text}`}>
                          {profile.shortLabel}
                        </div>
                        <div className="text-[9.5px] text-[#87BA98] truncate">
                          {slot.batchScale}× · REV {slot.revision}
                        </div>
                      </button>

                      {slot.permanentLock ? (
                        <span
                          title="Research Lab is permanently fixed"
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[8.5px] font-mono-tabular border border-[#38BDF8]/60 bg-[#38BDF8]/10 text-[#38BDF8] shrink-0"
                        >
                          <Lock className="w-2.5 h-2.5" />
                          <span className="hidden sm:inline">FIXED</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleLock(slotId)}
                          title={slot.locked ? 'Unlock bay' : 'Pin bay'}
                          aria-label={slot.locked ? `Unlock ${slotMeta.name}` : `Pin ${slotMeta.name}`}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[8.5px] font-mono-tabular border cursor-pointer shrink-0 ${
                            slot.locked
                              ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                              : 'border-[#164429] text-[#6FA883] hover:border-[#22FF7A] hover:text-[#22FF7A]'
                          }`}
                        >
                          {slot.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                          <span className="hidden sm:inline">{slot.locked ? 'PINNED' : 'PIN'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step 2: Compact Profile Cards */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
              <span className="font-semibold tracking-wider text-[#6FA883]">
                2 · PROFILE FOR {DEPARTMENT_SLOT_META[selectedBayId].shortName}
              </span>
              <span className="text-[#87BA98]">Only this bay changes</span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-1.5 sm:gap-2">
              {SHIFTABLE_PROFILE_IDS.map((profileId) => {
                const meta = DEPARTMENT_PROFILES[profileId];
                const accent = ACCENT_STYLES[meta.accent];
                const Icon = PROFILE_ICONS[profileId];
                const selected = profileId === selectedProfileId;
                const isCurrent = activeBay.profileId === profileId;

                return (
                  <button
                    key={profileId}
                    type="button"
                    onClick={() => handleChooseProfile(profileId)}
                    className={`p-2 sm:p-2.5 border text-left transition-colors cursor-pointer ${
                      selected
                        ? `${accent.border} ${accent.bg}`
                        : 'border-[#164429] bg-[#040B06] hover:border-[#256D43]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${accent.text}`} />
                        <span className={`text-[11px] font-mono-tabular font-bold truncate ${accent.text}`}>
                          {meta.shortLabel}
                        </span>
                      </div>
                      {isCurrent && (
                        <span className="text-[8px] font-mono-tabular text-[#22FF7A] border border-[#22FF7A]/50 px-1 shrink-0">
                          ON
                        </span>
                      )}
                    </div>
                    <div className="text-[9.5px] text-[#D8FBE4] truncate mt-1">
                      {meta.outputSpec}
                    </div>
                    <div className="text-[9px] font-mono-tabular text-[#6FA883] truncate mt-0.5">
                      {meta.agents.join(' · ')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Tune Genre / Subject / Batch */}
          <div className="border border-[#164429] bg-[#040B06] p-2.5 sm:p-3 space-y-2.5">
            <div className="flex flex-wrap gap-1">
              {stagedProfile.genrePresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGenre(preset)}
                  className={`px-2 py-0.5 text-[9.5px] font-mono-tabular border cursor-pointer transition-colors ${
                    genre === preset
                      ? `${stagedAccent.border} ${stagedAccent.bg} ${stagedAccent.text}`
                      : 'border-[#164429] text-[#87BA98] hover:border-[#256D43]'
                  }`}
                >
                  {preset.replace(/_/g, ' ')}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs font-mono-tabular">
              <label className="sm:col-span-5 space-y-0.5">
                <span className="text-[9.5px] text-[#6FA883]">GENRE</span>
                <input
                  type="text"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full bg-[#06120A] border border-[#164429] px-2 py-1.5 text-[11px] text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                />
              </label>

              <label className="sm:col-span-5 space-y-0.5">
                <span className="text-[9.5px] text-[#6FA883]">SUBJECT</span>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-[#06120A] border border-[#164429] px-2 py-1.5 text-[11px] text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                />
              </label>

              <label className="sm:col-span-2 space-y-0.5">
                <span className="text-[9.5px] text-[#6FA883]">BATCH</span>
                <input
                  type="number"
                  min={1}
                  max={stagedProfile.maxBatchScale}
                  value={batchScale}
                  onChange={(e) => setBatchScale(Number(e.target.value) || 1)}
                  className="w-full bg-[#06120A] border border-[#164429] px-2 py-1.5 text-[11px] text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                />
              </label>
            </div>
          </div>

          {/* Recent History */}
          {history.length > 0 && (
            <div className="space-y-1">
              <div className="text-[9.5px] font-mono-tabular tracking-wider text-[#6FA883]">
                RECENT SHIFTS
              </div>
              <div className="divide-y divide-[#10301D] border border-[#123721] bg-[#040B06] max-h-24 overflow-y-auto">
                {history.slice(0, 5).map((entry) => (
                  <div
                    key={entry.id}
                    className="px-2.5 py-1 flex items-center justify-between gap-2 text-[10px] font-mono-tabular"
                  >
                    <span className="text-[#D8FBE4] truncate">
                      {DEPARTMENT_SLOT_META[entry.slotId].shortName}:{' '}
                      <span className="text-[#6FA883]">
                        {DEPARTMENT_PROFILES[entry.fromProfileId].shortLabel}
                      </span>{' '}
                      →{' '}
                      <span className="text-[#22FF7A]">
                        {DEPARTMENT_PROFILES[entry.toProfileId].shortLabel}
                      </span>
                    </span>
                    <span className="text-[#87BA98] shrink-0">{entry.timestamp}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Confirm Bar */}
        <div className="shrink-0 border-t border-[#164429] bg-[#051009] px-3 py-2.5 sm:px-4 space-y-2">
          {notice && (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[10.5px] font-mono-tabular border ${
                notice.kind === 'ok'
                  ? 'border-[#22FF7A]/70 bg-[#22FF7A]/10 text-[#22FF7A]'
                  : 'border-[#F43F5E]/70 bg-[#F43F5E]/10 text-[#F43F5E]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{notice.text}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono-tabular text-[#87BA98]">
              <span>{DEPARTMENT_SLOT_META[selectedBayId].shortName}</span>
              <ArrowRight className="w-3 h-3" />
              <span className={stagedAccent.text}>{stagedProfile.shortLabel}</span>
              <span className="text-[#4B7A5C]">· #{activeBay.seed}</span>
            </div>
            <button
              type="button"
              onClick={handleApplyShift}
              disabled={bayLocked}
              className="w-full sm:w-auto sm:min-w-[260px] py-2 px-4 text-xs font-mono-tabular font-bold border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {bayLocked
                ? `${DEPARTMENT_SLOT_META[selectedBayId].shortName} LOCKED — UNPIN FIRST`
                : `SHIFT ${DEPARTMENT_SLOT_META[selectedBayId].shortName} → ${stagedProfile.shortLabel}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
