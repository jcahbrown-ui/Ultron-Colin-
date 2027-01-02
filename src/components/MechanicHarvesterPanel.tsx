import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Cpu,
  Download,
  Filter,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  InternalEngineId,
  MechanicSpec,
  ResearchFile,
  SourceLicenseTag,
} from '../types/os';
import {
  ALLOWED_SOURCE_EXTENSIONS,
  INTERNAL_ENGINE_LIST,
  INTERNAL_ENGINES,
  LICENSE_META,
  MAX_HARVEST_BYTES,
} from '../utils/mechanicHarvester';
import { exportGodotProjectFromSpec } from '../utils/godotExport';

interface MechanicHarvesterPanelProps {
  specs: MechanicSpec[];
  researchFiles: ResearchFile[];
  onDistillManual: (params: {
    title: string;
    sourceOrigin: string;
    sourceFileName: string;
    rawText: string;
    licenseTag: SourceLicenseTag;
    targetEngine: InternalEngineId;
  }) => { ok: boolean; error?: string };
  onDistillResearch: (file: ResearchFile) => { ok: boolean; error?: string };
  onSynthesizePacket: (specId: string) => void;
  onBuildAssetFromSpec: (spec: MechanicSpec) => Promise<void>;
  onDeleteSpec: (specId: string) => void;
}

export const MechanicHarvesterPanel: React.FC<MechanicHarvesterPanelProps> = ({
  specs,
  researchFiles,
  onDistillManual,
  onDistillResearch,
  onSynthesizePacket,
  onBuildAssetFromSpec,
  onDeleteSpec,
}) => {
  const [title, setTitle] = useState('');
  const [origin, setOrigin] = useState('');
  const [fileName, setFileName] = useState('mechanic_note.md');
  const [licenseTag, setLicenseTag] = useState<SourceLicenseTag>('GPL_3_STUDY');
  const [targetEngine, setTargetEngine] = useState<InternalEngineId>('godot4_gdscript');
  const [rawText, setRawText] = useState('');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [buildingSpecId, setBuildingSpecId] = useState<string | null>(null);
  const [filterLicense, setFilterLicense] = useState<'all' | 'safe' | 'study'>('all');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !rawText.trim()) {
      setNotice({ kind: 'err', text: 'Enter a mechanic title and paste study text/code first.' });
      return;
    }
    const res = onDistillManual({
      title: title.trim(),
      sourceOrigin: origin.trim() || 'Manual Study Input',
      sourceFileName: fileName.trim() || 'note.md',
      rawText,
      licenseTag,
      targetEngine,
    });
    if (!res.ok) {
      setNotice({ kind: 'err', text: res.error ?? 'Source rejected by file/size filter.' });
      return;
    }
    setNotice({
      kind: 'ok',
      text:
        licenseTag === 'MIT' || licenseTag === 'APACHE_2'
          ? `Distilled "${title.trim()}" as ${LICENSE_META[licenseTag].shortLabel}. Ready for Step 2.`
          : `Firewall stripped raw ${LICENSE_META[licenseTag].shortLabel} code into a code-free spec. Ready for clean-room Step 2.`,
    });
    setTitle('');
    setOrigin('');
    setRawText('');
  };

  const handlePullResearch = (file: ResearchFile) => {
    const res = onDistillResearch(file);
    if (!res.ok) {
      setNotice({ kind: 'err', text: res.error ?? 'Could not distill research file.' });
      return;
    }
    setNotice({
      kind: 'ok',
      text: `Pulled "${file.title}" from fixed Research Lab & stripped into a clean-room spec.`,
    });
  };

  const handleBuildAsset = async (spec: MechanicSpec) => {
    setBuildingSpecId(spec.id);
    try {
      await onBuildAssetFromSpec(spec);
    } finally {
      setBuildingSpecId(null);
    }
  };

  const filteredSpecs = specs.filter((s) => {
    if (filterLicense === 'safe') return s.commercialSafe;
    if (filterLicense === 'study') return !s.commercialSafe;
    return true;
  });

  const isQuarantined = licenseTag === 'GPL_3_STUDY' || licenseTag === 'PROPRIETARY_STUDY';

  return (
    <section
      aria-label="License-Quarantined Mechanic Harvester"
      className="border border-[#38BDF8]/60 bg-[#06120A] p-4 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#123721] pb-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular font-bold tracking-wider text-[#38BDF8]">
            <ShieldCheck className="w-4 h-4" />
            <span>LICENSE-TAGGED MECHANIC HARVESTER · 2-STEP FIREWALL</span>
          </div>
          <p className="text-[11px] text-[#87BA98] mt-1">
            Step 1 filters file types &amp; size and strips raw GPL/study code into a code-free spec.
            Step 2 builds original commercial-safe packets and assets using your internal engines.
          </p>
        </div>
        <span className="text-[10px] font-mono-tabular px-2 py-1 border border-[#164429] bg-[#040B06] text-[#6FA883]">
          ALLOW: {ALLOWED_SOURCE_EXTENSIONS.slice(0, 6).join(' ')} · MAX {MAX_HARVEST_BYTES / 1024} KB
        </span>
      </div>

      {/* Internal Engine Access Strip */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-[#6FA883]">
          <Cpu className="w-3.5 h-3.5 text-[#22FF7A]" />
          <span>INTERNAL ENGINE ACCESS (BOTS ROUTE SPECS TO THESE ENGINES)</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono-tabular">
          {INTERNAL_ENGINE_LIST.map((eng) => (
            <div
              key={eng.id}
              className={`border px-2.5 py-2 text-[10px] ${
                eng.status === 'live'
                  ? 'border-[#22FF7A]/40 bg-[#040B06] text-[#D8FBE4]'
                  : 'border-[#F59E0B]/40 bg-[#040B06] text-[#A3D9B5]'
              }`}
              title={eng.description}
            >
              <div
                className={`font-bold ${
                  eng.status === 'live' ? 'text-[#22FF7A]' : 'text-[#F59E0B]'
                }`}
              >
                {eng.shortLabel}
              </div>
              <div className="text-[9.5px] text-[#87BA98] truncate mt-0.5">{eng.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Step 1: Pull from Fixed Research Lab OR Manual Quarantine Input */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Pull live research signals */}
        <div className="lg:col-span-4 border border-[#164429] bg-[#040B06] p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10.5px] font-mono-tabular font-semibold text-[#38BDF8]">
            <Radar className="w-3.5 h-3.5" />
            <span>STEP 1A · PULL FROM FIXED RESEARCH</span>
          </div>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
            {researchFiles.slice(0, 6).map((rf) => (
              <div
                key={rf.id}
                className="border border-[#123721] bg-[#06120A] p-2 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#D8FBE4] truncate">
                    {rf.title}
                  </div>
                  <div className="text-[9.5px] text-[#87BA98] truncate">{rf.source}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handlePullResearch(rf)}
                  className="px-2 py-1 text-[9.5px] font-mono-tabular border border-[#38BDF8]/70 bg-[#38BDF8]/10 text-[#38BDF8] hover:bg-[#38BDF8]/20 cursor-pointer shrink-0"
                >
                  DISTILL
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Manual Source Intake + Strict File/Size/License Gate */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 border border-[#164429] bg-[#040B06] p-3 space-y-2.5 font-mono-tabular text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold text-[#38BDF8]">
              STEP 1B · QUARANTINE &amp; DISTILL SOURCE (SEPARATE FROM CODE-WRITING)
            </span>
            {isQuarantined && (
              <span className="inline-flex items-center gap-1 text-[9.5px] px-1.5 py-0.5 border border-[#F59E0B]/70 bg-[#F59E0B]/10 text-[#F59E0B]">
                <ShieldAlert className="w-3 h-3" />
                <span>FIREWALL: CODE STRIPPED</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mechanic title (e.g. Corridor Volumetric Fog)"
              className="sm:col-span-5 bg-[#06120A] border border-[#164429] px-2.5 py-1.5 text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#38BDF8]"
            />
            <input
              type="text"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Repo / origin (optional)"
              className="sm:col-span-4 bg-[#06120A] border border-[#164429] px-2.5 py-1.5 text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#38BDF8]"
            />
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="file.gd / .rs / .cpp / .md"
              className="sm:col-span-3 bg-[#06120A] border border-[#164429] px-2.5 py-1.5 text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <select
              value={licenseTag}
              onChange={(e) => setLicenseTag(e.target.value as SourceLicenseTag)}
              className="sm:col-span-5 bg-[#06120A] border border-[#164429] px-2.5 py-1.5 text-[#D8FBE4] focus:outline-none"
            >
              {(Object.keys(LICENSE_META) as SourceLicenseTag[]).map((key) => (
                <option key={key} value={key}>
                  {LICENSE_META[key].label}
                </option>
              ))}
            </select>

            <select
              value={targetEngine}
              onChange={(e) => setTargetEngine(e.target.value as InternalEngineId)}
              className="sm:col-span-4 bg-[#06120A] border border-[#164429] px-2.5 py-1.5 text-[#D8FBE4] focus:outline-none"
            >
              {INTERNAL_ENGINE_LIST.map((eng) => (
                <option key={eng.id} value={eng.id}>
                  → {eng.label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="sm:col-span-3 px-3 py-1.5 border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 font-semibold cursor-pointer"
            >
              STEP 1 · DISTILL
            </button>
          </div>

          <textarea
            rows={2}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste study snippet, algorithm note, or doc excerpt (binaries like .png/.glb/.exe are auto-blocked)..."
            className="w-full bg-[#06120A] border border-[#164429] p-2 text-[11px] text-[#A3D9B5] placeholder-[#4B7A5C] focus:outline-none focus:border-[#38BDF8]"
          />

          {notice && (
            <div
              className={`flex items-center gap-2 px-2.5 py-1.5 text-[11px] border ${
                notice.kind === 'ok'
                  ? 'border-[#22FF7A]/60 bg-[#22FF7A]/10 text-[#22FF7A]'
                  : 'border-[#F43F5E]/60 bg-[#F43F5E]/10 text-[#F43F5E]'
              }`}
            >
              {notice.kind === 'ok' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{notice.text}</span>
            </div>
          )}
        </form>
      </div>

      {/* Step 2: Distilled Specs Queue -> Clean-Room Build */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono-tabular">
          <div className="flex items-center gap-1.5 text-[#22FF7A] font-semibold">
            <Filter className="w-3.5 h-3.5" />
            <span>STEP 2 · CLEAN-ROOM SPECS ({filteredSpecs.length})</span>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                { id: 'all', label: `ALL (${specs.length})` },
                { id: 'safe', label: `MIT/APACHE (${specs.filter((s) => s.commercialSafe).length})` },
                { id: 'study', label: `STUDY FIREWALL (${specs.filter((s) => !s.commercialSafe).length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterLicense(f.id)}
                className={`px-2 py-0.5 border cursor-pointer ${
                  filterLicense === f.id
                    ? 'border-[#22FF7A] bg-[#22FF7A]/12 text-[#22FF7A]'
                    : 'border-[#164429] bg-[#040B06] text-[#6FA883] hover:text-[#D8FBE4]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredSpecs.map((spec) => {
            const lic = LICENSE_META[spec.licenseTag];
            const eng = INTERNAL_ENGINES[spec.targetEngine];
            const canBuildAsset = Boolean(eng.generatorKind);
            const busy = buildingSpecId === spec.id;

            return (
              <div
                key={spec.id}
                className="border border-[#164429] bg-[#040B06] p-3 flex flex-col justify-between gap-2.5 font-mono-tabular text-xs"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[#38BDF8] font-bold">{spec.code}</span>
                        <span
                          className={`px-1.5 py-0.5 text-[9px] border ${
                            spec.commercialSafe
                              ? 'border-[#22FF7A]/60 bg-[#22FF7A]/10 text-[#22FF7A]'
                              : 'border-[#F59E0B]/70 bg-[#F59E0B]/10 text-[#F59E0B]'
                          }`}
                        >
                          {lic.shortLabel}
                        </span>
                        {spec.rawSourceStripped && (
                          <span className="px-1.5 py-0.5 text-[9px] border border-[#38BDF8]/50 text-[#38BDF8]">
                            CODE STRIPPED
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-sans font-semibold text-[#D8FBE4] mt-1">
                        {spec.title}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteSpec(spec.id)}
                      aria-label={`Delete spec ${spec.code}`}
                      className="p-1 text-[#5C9270] hover:text-[#F43F5E] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-[10px] text-[#6FA883] truncate">
                    {spec.sourceOrigin} · {spec.sourceFileExt} · {(spec.sourceBytes / 1024).toFixed(1)} KB
                  </div>

                  <p className="text-[11px] font-sans text-[#C6F6D5] leading-snug">
                    {spec.distilledConcept}
                  </p>
                  <div className="text-[9.5px] text-[#87BA98]">{spec.mathNotes}</div>
                  <div className="text-[10px] text-[#C084FC]">
                    ENGINE: {eng.label} ({eng.status.toUpperCase()})
                  </div>
                  {(spec.linkedPacketCode || spec.linkedLibraryTitle) && (
                    <div className="text-[9.5px] text-[#22FF7A]">
                      {spec.linkedPacketCode ? `Packet: ${spec.linkedPacketCode}` : ''}
                      {spec.linkedPacketCode && spec.linkedLibraryTitle ? ' · ' : ''}
                      {spec.linkedLibraryTitle ? 'Asset in Library' : ''}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#10301D]">
                  <button
                    type="button"
                    onClick={() => onSynthesizePacket(spec.id)}
                    className="flex-1 min-w-[96px] inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[10px] font-semibold border border-[#C084FC]/70 bg-[#C084FC]/12 text-[#C084FC] hover:bg-[#C084FC]/22 cursor-pointer"
                  >
                    <Code2 className="w-3 h-3" />
                    <span>PACKET</span>
                  </button>
                  {canBuildAsset && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleBuildAsset(spec)}
                      className="flex-1 min-w-[96px] inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[10px] font-semibold border border-[#22FF7A]/70 bg-[#22FF7A]/12 text-[#22FF7A] hover:bg-[#22FF7A]/22 cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{busy ? 'BUILD...' : 'ASSET'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const out = exportGodotProjectFromSpec(spec);
                      setNotice({
                        kind: 'ok',
                        text: `Exported ${out.filename} (${(out.bytes / 1024).toFixed(1)} KB) — ready for Godot 4 Android Editor.`,
                      });
                    }}
                    title="Export ready-to-open Godot 4 Android Editor project (.ZIP with GL Compatibility renderer)"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2 py-1.5 text-[10px] font-semibold border border-[#38BDF8]/70 bg-[#38BDF8]/12 text-[#38BDF8] hover:bg-[#38BDF8]/22 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>EXPORT GODOT 4 ANDROID (.ZIP)</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
