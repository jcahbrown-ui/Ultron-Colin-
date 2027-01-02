import React, { useState } from 'react';
import { ArrowLeft, FileSearch, Lock, Radar, Send, Sparkles } from 'lucide-react';
import { Agent, ResearchFile, ResearchTrack } from '../types/os';

interface ResearchLabViewProps {
  tracks: ResearchTrack[];
  activeTrackId: ResearchTrack['id'];
  agents: Agent[];
  onSelectTrack: (id: ResearchTrack['id']) => void;
  onBackToMap: () => void;
  onScanSignals: () => void;
  onDispatchFile: (file: ResearchFile) => void;
  onAskResearch: (prompt: string) => void;
  onAnalyzeCopy: (copy: string) => string;
}

export const ResearchLabView: React.FC<ResearchLabViewProps> = ({
  tracks,
  activeTrackId,
  agents,
  onSelectTrack,
  onBackToMap,
  onScanSignals,
  onDispatchFile,
  onAskResearch,
  onAnalyzeCopy,
}) => {
  const [question, setQuestion] = useState('');
  const [copyInput, setCopyInput] = useState('');
  const [analysisOutput, setAnalysisOutput] = useState('');
  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? tracks[0];
  const researchCrew = agents.filter((a) => a.roomId === 'research');

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    onAskResearch(question.trim());
    setQuestion('');
  };

  const handleRunCopyAnalysis = (e: React.FormEvent) => {
    e.preventDefault();
    const raw =
      copyInput.trim() ||
      'In My Garden Era oversized floral graphic tee. Cozy cottagecore gift for plant moms. Limited batch $28.99 — shop now and save 15% on 2+ tees!';
    const result = onAnalyzeCopy(raw);
    setAnalysisOutput(result);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 crt-grid">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Top Terminal Header */}
        <div className="border border-[#164429] bg-[#06120A] p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular tracking-[0.14em] text-[#38BDF8]">
              <span>RESEARCH LAB / COMPETITOR INTELLIGENCE</span>
              <span
                title="Research Lab is permanently fixed and cannot be shifted out"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] border border-[#38BDF8]/70 bg-[#38BDF8]/10 text-[#38BDF8]"
              >
                <Lock className="w-3 h-3" />
                <span>FIXED</span>
              </span>
            </div>
            <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-[0.06em] text-[#D8FBE4] mt-0.5">
              {activeTrack.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onScanSignals}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono-tabular border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 transition-colors cursor-pointer"
            >
              <Radar className="w-3.5 h-3.5" />
              <span>SCAN NEW SIGNALS</span>
            </button>
            <button
              onClick={onBackToMap}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-mono-tabular border border-[#22FF7A]/60 bg-[#0A2213] text-[#22FF7A] hover:bg-[#22FF7A]/15 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>MAP</span>
            </button>
          </div>
        </div>

        {/* 3-Column Research Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Research Track List */}
          <div className="lg:col-span-3 border border-[#164429] bg-[#06120A] p-3 space-y-2">
            <div className="text-[11px] font-mono-tabular tracking-wider text-[#6FA883] px-1 pb-1 border-b border-[#123721]">
              RESEARCH STREAMS
            </div>
            <div className="space-y-1.5">
              {tracks.map((track) => {
                const selected = track.id === activeTrack.id;
                return (
                  <button
                    key={track.id}
                    onClick={() => onSelectTrack(track.id)}
                    className={`w-full px-3 py-2.5 flex items-center justify-between text-xs font-mono-tabular border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#22FF7A] bg-[#22FF7A] text-[#041008] font-bold'
                        : 'border-[#123721] bg-[#040B06] text-[#C6F6D5] hover:border-[#256D43]'
                    }`}
                  >
                    <span>{track.code}</span>
                    <span className={selected ? 'text-[#052814]' : 'text-[#6FA883]'}>
                      {track.fileCount} FILES
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center: Competitor Replication Lab Spec, Copy Analyzer & Active Watch Queue */}
          <div className="lg:col-span-6 border border-[#164429] bg-[#06120A] p-4 space-y-4">
            <p className="text-xs text-[#C6F6D5] bg-[#040B06] border border-[#10301D] p-3 leading-relaxed">
              {activeTrack.summary}
            </p>

            <dl className="divide-y divide-[#10301D] border border-[#123721] bg-[#040B06] text-xs font-mono-tabular">
              <div className="grid grid-cols-12 px-3 py-2 gap-2">
                <dt className="col-span-4 text-[#6FA883]">OBJECTIVE</dt>
                <dd className="col-span-8 text-[#D8FBE4] font-sans">{activeTrack.objective}</dd>
              </div>
              <div className="grid grid-cols-12 px-3 py-2 gap-2">
                <dt className="col-span-4 text-[#6FA883]">CONFIDENCE</dt>
                <dd className="col-span-8 text-[#22FF7A] font-bold">{activeTrack.confidence}%</dd>
              </div>
              <div className="grid grid-cols-12 px-3 py-2 gap-2">
                <dt className="col-span-4 text-[#6FA883]">INBOUND YIELD</dt>
                <dd className="col-span-8 text-[#D8FBE4]">{activeTrack.inboundYield}</dd>
              </div>
              <div className="grid grid-cols-12 px-3 py-2 gap-2">
                <dt className="col-span-4 text-[#6FA883]">CADENCE</dt>
                <dd className="col-span-8 text-[#D8FBE4]">{activeTrack.cadence}</dd>
              </div>
              <div className="grid grid-cols-12 px-3 py-2 gap-2">
                <dt className="col-span-4 text-[#6FA883]">SOURCES</dt>
                <dd className="col-span-8 text-[#A3D9B5] font-sans">{activeTrack.sources}</dd>
              </div>
              <div className="grid grid-cols-12 px-3 py-2 gap-2">
                <dt className="col-span-4 text-[#6FA883]">DECISION RULE</dt>
                <dd className="col-span-8 text-[#F59E0B] font-sans">{activeTrack.decisionRule}</dd>
              </div>
            </dl>

            {/* Replicable Winner Queue */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono-tabular tracking-wider text-[#6FA883]">
                CAPTURED WINNERS · READY FOR REPLICATION
              </div>
              {activeTrack.files.map((file) => (
                <div
                  key={file.id}
                  className="border border-[#123721] bg-[#040B06] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono-tabular text-xs">
                      <span className="font-bold text-[#D8FBE4]">{file.title}</span>
                      <span className="text-[#22FF7A]">{file.signalStrength}% match</span>
                    </div>
                    <div className="text-[11px] text-[#6FA883] mt-0.5">
                      {file.source} · {file.winningAngle}
                    </div>
                  </div>

                  <button
                    onClick={() => onDispatchFile(file)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono-tabular font-semibold border border-[#22FF7A]/70 bg-[#22FF7A]/10 text-[#22FF7A] hover:bg-[#22FF7A]/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>REPLICATE TO {file.targetFactory.toUpperCase()}</span>
                  </button>
                </div>
              ))}
            </div>

            {/* Colony AGI Competitor Copy Analyzer */}
            <form onSubmit={handleRunCopyAnalysis} className="pt-3 border-t border-[#123721] space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#38BDF8]">
                <span className="flex items-center gap-1.5 font-semibold">
                  <FileSearch className="w-3.5 h-3.5" />
                  <span>COMPETITOR COPY ANALYZER → SAVES TO LIBRARY</span>
                </span>
              </div>
              <textarea
                rows={3}
                value={copyInput}
                onChange={(e) => setCopyInput(e.target.value)}
                placeholder="Paste any competitor Etsy listing, landing page, or Fiverr gig copy to extract Hook, Prices, CTAs, Keywords, and original angles..."
                className="w-full bg-[#040B06] border border-[#164429] p-2.5 text-xs font-mono-tabular text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#38BDF8]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 text-xs font-mono-tabular font-semibold border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 cursor-pointer"
              >
                ANALYZE &amp; ARCHIVE BRIEF (.TXT)
              </button>
              {analysisOutput && (
                <pre className="border border-[#123721] bg-[#040B06] p-3 text-[11px] font-mono-tabular text-[#9DFFc0] whitespace-pre-wrap">
                  {analysisOutput}
                </pre>
              )}
            </form>

            {/* Ask Nova / Research Input */}
            <form onSubmit={handleAsk} className="pt-2 border-t border-[#123721]">
              <label
                htmlFor="ask-research"
                className="block text-[10px] font-mono-tabular text-[#6FA883] mb-1.5"
              >
                ASK NOVA / REDIRECT RESEARCH QUEUE
              </label>
              <div className="flex gap-2">
                <input
                  id="ask-research"
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Tell the research agents what to investigate, restrict, or prioritize..."
                  className="flex-1 bg-[#040B06] border border-[#164429] px-3 py-2 text-xs font-mono-tabular text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#38BDF8]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>

          {/* Right: Research Crew */}
          <div className="lg:col-span-3 border border-[#164429] bg-[#06120A] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#123721] pb-2">
              <span className="text-xs font-mono-tabular font-semibold tracking-wider text-[#6FA883]">
                RESEARCH CREW
              </span>
              <span className="text-[11px] font-mono-tabular text-[#38BDF8]">
                {researchCrew.length} UNITS
              </span>
            </div>

            <div className="space-y-2.5">
              {researchCrew.map((agent) => (
                <div
                  key={agent.id}
                  className="border border-[#123721] bg-[#040B06] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between font-mono-tabular">
                    <span className="text-xs font-bold text-[#D8FBE4]">
                      {agent.name}{' '}
                      <span className="text-[10px] text-[#F59E0B]">LV {agent.lv}</span>
                    </span>
                    <span className="text-[11px] text-[#38BDF8]">{agent.progress}%</span>
                  </div>
                  <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                    {agent.roleClass} · {agent.model}
                  </div>
                  <p className="text-[11px] text-[#A3D9B5] leading-snug">{agent.thought}</p>
                  <div className="w-full h-1 bg-[#0B2214] overflow-hidden">
                    <div
                      className="h-full bg-[#38BDF8] transition-all duration-300"
                      style={{ width: `${agent.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
