import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  KeyRound,
  Loader2,
  Plug,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  Server,
  Settings,
  Sliders,
  Unplug,
  X,
} from 'lucide-react';
import {
  BrainConfig,
  DeviceNetworkState,
  DirectoryAccessMode,
  DirectoryConfig,
  PacketType,
  Room,
  RoomId,
  UiSettings,
  VocabularyTerm,
} from '../types/os';
import { PACKET_STYLE } from '../utils/directoryBus';
import {
  EXTERNAL_AI_PROVIDERS,
  ExternalProviderPreset,
  callExternalAiChat,
  detectExternalModels,
  inferPresetFromUrlOrToken,
  isHttpsMixedContentRisk,
  saveBrainPref,
  scanLocalAiPorts,
} from '../utils/externalAi';

interface BrainModalProps {
  initialTab?: 'server' | 'directory' | 'ui';
  brain: BrainConfig;
  deviceNet: DeviceNetworkState;
  directory: DirectoryConfig;
  vocabulary: VocabularyTerm[];
  rooms: Room[];
  libraryCount: number;
  uiSettings: UiSettings;
  onClose: () => void;
  onUpdateBrain: (next: BrainConfig) => void;
  onToggleInternetAccess: () => void;
  onRunWebLookup: (queryOrUrl: string) => Promise<{
    ok: boolean;
    via: string;
    summary: string;
    sources: { url: string; title?: string }[];
  }>;
  onUpdateDirectoryMode: (mode: DirectoryAccessMode) => void;
  onMountLocalFolder: () => Promise<string>;
  onExportDirectoryManifest: () => void;
  onAddVocabularyTerm: (term: Omit<VocabularyTerm, 'id'>) => void;
  onUpdateUiSettings: (next: UiSettings) => void;
}

export const BrainModal: React.FC<BrainModalProps> = ({
  initialTab = 'server',
  brain,
  deviceNet,
  directory,
  vocabulary,
  rooms,
  libraryCount,
  uiSettings,
  onClose,
  onUpdateBrain,
  onToggleInternetAccess,
  onRunWebLookup,
  onUpdateDirectoryMode,
  onMountLocalFolder,
  onExportDirectoryManifest,
  onAddVocabularyTerm,
  onUpdateUiSettings,
}) => {
  const [tab, setTab] = useState<'server' | 'directory' | 'ui'>(initialTab);
  const [provider, setProvider] = useState<BrainConfig['provider']>(brain.provider);
  const [linkMode, setLinkMode] = useState<BrainConfig['linkMode']>(brain.linkMode);
  const [url, setUrl] = useState(brain.url);
  const [model, setModel] = useState(brain.model);
  const [apiKey, setApiKey] = useState(brain.apiKey);
  const [showKeyField, setShowKeyField] = useState(
    Boolean(brain.apiKey) ||
      EXTERNAL_AI_PROVIDERS.some((p) => p.id === brain.provider && p.needsExternalKey)
  );
  const [testing, setTesting] = useState(false);
  const [scanningLocal, setScanningLocal] = useState(false);
  const [localFound, setLocalFound] = useState<
    Array<{ provider: BrainConfig['provider']; label: string; url: string; models: string[] }>
  >([]);
  const [feedback, setFeedback] = useState(brain.statusText);
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [webInput, setWebInput] = useState('');
  const [webLoading, setWebLoading] = useState(false);
  const [webResult, setWebResult] = useState<string | null>(null);

  // Directory & Vocabulary states
  const [dirNotice, setDirNotice] = useState(
    directory.localFolderName
      ? `Local folder "${directory.localFolderName}" mounted · Offline Vault active.`
      : 'Offline localStorage Vault active · Optional local folder mount ready.'
  );
  const [newVerb, setNewVerb] = useState('');
  const [newPacketType, setNewPacketType] = useState<PacketType>('INTEL_BRIEF');
  const [newSourceRoom, setNewSourceRoom] = useState<RoomId>('research');
  const [newTargetRoom, setNewTargetRoom] = useState<RoomId>('factory1');
  const [newScope, setNewScope] = useState<'offline' | 'online' | 'both'>('both');
  const [newMeaning, setNewMeaning] = useState('');

  const handleSelectPreset = (preset: ExternalProviderPreset) => {
    setProvider(preset.id);
    setLinkMode(preset.linkMode);
    if (preset.url) setUrl(preset.url);
    else if (preset.id === 'custom' && url.startsWith('/api/')) setUrl('');
    setModel(preset.model);
    setShowKeyField(preset.needsExternalKey || (preset.id !== 'server-ai' && Boolean(apiKey)));
    setDetectedModels([]);
    setFeedback(`${preset.label}: ${preset.hint}`);
  };

  const handleUrlInputChange = (nextUrl: string) => {
    setUrl(nextUrl);
    const inferred = inferPresetFromUrlOrToken(nextUrl);
    if (inferred && inferred.id && inferred.id !== 'server-ai') {
      setProvider(inferred.id);
      setLinkMode('open-source');
      if (inferred.needsExternalKey) setShowKeyField(true);
      if (!model || EXTERNAL_AI_PROVIDERS.some((p) => p.model === model)) {
        if (inferred.model) setModel(inferred.model);
      }
      setFeedback(`Auto-detected ${inferred.label} · click Test & Connect.`);
    }
  };

  const handleTokenInputChange = (nextKey: string) => {
    setApiKey(nextKey);
    const inferred = inferPresetFromUrlOrToken(nextKey);
    if (inferred && inferred.id && inferred.id !== 'server-ai') {
      setProvider(inferred.id);
      setLinkMode('open-source');
      if (inferred.url) setUrl(inferred.url);
      if (inferred.model) setModel(inferred.model);
      setFeedback(`Detected ${inferred.label} token · endpoint & model filled automatically.`);
    }
  };

  const handleScanLocal = async () => {
    setScanningLocal(true);
    setFeedback('Scanning local ports (Ollama 11434, LM Studio 1234, llama.cpp 8080, vLLM 8000)...');
    const found = await scanLocalAiPorts();
    setLocalFound(found);
    if (found.length > 0) {
      const first = found[0];
      setProvider(first.provider);
      setLinkMode('open-source');
      setUrl(first.url);
      if (first.models.length > 0) {
        setDetectedModels(first.models);
        setModel(first.models[0]);
      }
      setFeedback(
        `Detected ${found.map((f) => f.label).join(', ')} · click Test & Connect.`
      );
    } else {
      const httpsNote =
        typeof window !== 'undefined' && window.location.protocol === 'https:'
          ? ' (On HTTPS/mobile, paste an https:// Cloudflare/ngrok tunnel URL or use OpenRouter/Groq/DeepSeek/HuggingFace.)'
          : '';
      setFeedback(`No local AI port responded.${httpsNote}`);
    }
    setScanningLocal(false);
  };

  const handleAutoDetect = async () => {
    if (provider === 'server-ai') {
      setTesting(true);
      setFeedback('Probing /api/ultron/status...');
      try {
        const res = await fetch('/api/ultron/status');
        const data = (await res.json()) as {
          serverAiAvailable?: boolean;
          model?: string;
          hydrogenCooldown?: boolean;
        };
        if (data.serverAiAvailable) {
          const detectedModel = data.model ?? 'gemini-helium';
          setModel(detectedModel);
          setFeedback(
            data.hydrogenCooldown
              ? `Server AI active on fast fallback (${detectedModel})`
              : `Server AI ready (${detectedModel})`
          );
        } else {
          setFeedback('Server reachable · GEMINI_API_KEY missing in Settings > Secrets.');
        }
      } catch {
        setFeedback('Server route unreachable.');
      } finally {
        setTesting(false);
      }
      return;
    }

    setTesting(true);
    setFeedback(`Scanning models at ${url.trim() || 'endpoint'}...`);
    const scan = await detectExternalModels({
      url,
      apiKey,
      providerHint: provider,
    });
    if (scan.normalizedUrl && scan.normalizedUrl !== url) {
      setUrl(scan.normalizedUrl);
    }
    if (scan.ok && scan.models.length > 0) {
      setDetectedModels(scan.models);
      setModel(scan.models[0]);
      setFeedback(`Found ${scan.models.length} model(s) · Selected ${scan.models[0]}`);
    } else if (scan.ok) {
      setFeedback('Endpoint reachable · Enter/confirm model ID and click Test & Connect.');
    } else {
      setFeedback(scan.error || 'Could not reach endpoint.');
    }
    setTesting(false);
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setTesting(true);

    if (provider === 'server-ai') {
      setFeedback('Linking ULTRON to Server AI...');
      try {
        const res = await fetch('/api/ultron/status');
        const data = (await res.json()) as { serverAiAvailable?: boolean; model?: string };
        if (!res.ok || !data.serverAiAvailable) {
          const msg = 'Server AI Secret not configured in Settings > Secrets.';
          const nextCfg: BrainConfig = {
            ...brain,
            provider: 'server-ai',
            linkMode: 'offline',
            url: '/api/ultron',
            model: model || data.model || 'gemini-helium',
            connected: false,
            serverAiAvailable: false,
            statusText: msg,
          };
          saveBrainPref(nextCfg);
          onUpdateBrain(nextCfg);
          setFeedback(msg);
          return;
        }
        const chosenModel =
          model === 'gemini-3.5-flash-lite' || model === 'gemini-helium'
            ? model
            : data.model ?? 'gemini-helium';
        const statusText = `SERVER AI LIVE · ${chosenModel}`;
        const nextCfg: BrainConfig = {
          ...brain,
          provider: 'server-ai',
          linkMode: 'server-ai',
          url: '/api/ultron',
          model: chosenModel,
          connected: true,
          serverAiAvailable: true,
          statusText,
        };
        saveBrainPref(nextCfg);
        onUpdateBrain(nextCfg);
        setFeedback(statusText);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed';
        setFeedback(`Server AI link failed (${msg})`);
      } finally {
        setTesting(false);
      }
      return;
    }

    const preset = EXTERNAL_AI_PROVIDERS.find((p) => p.id === provider);
    const cleanUrl = url.trim().replace(/\/+$/, '');
    let cleanModel = model.trim() || preset?.model || 'default';

    // If model is missing/generic, try auto-detecting models before testing chat
    if (!cleanModel || cleanModel === 'default' || cleanModel === 'local-model') {
      setFeedback('Auto-detecting model & connecting via universal relay...');
      const scan = await detectExternalModels({ url: cleanUrl, apiKey, providerHint: provider });
      if (scan.models.length > 0) {
        cleanModel = scan.models[0];
        setDetectedModels(scan.models);
        setModel(cleanModel);
      }
    } else {
      setFeedback(`Connecting ${cleanModel}...`);
    }

    const chatTest = await callExternalAiChat({
      url: cleanUrl,
      model: cleanModel,
      apiKey,
      providerHint: provider,
      messages: [{ role: 'user', content: 'Reply OK.' }],
      maxTokens: 16,
    });

    if (chatTest.ok) {
      const finalUrl = chatTest.normalizedUrl || cleanUrl;
      setUrl(finalUrl);
      const statusText = `${(preset?.label ?? provider).toUpperCase()} LIVE · ${cleanModel}`;
      const nextCfg: BrainConfig = {
        ...brain,
        provider,
        linkMode: 'open-source',
        url: finalUrl,
        model: cleanModel,
        apiKey: apiKey.trim(),
        connected: true,
        statusText,
      };
      saveBrainPref(nextCfg);
      onUpdateBrain(nextCfg);
      setLinkMode('open-source');
      setFeedback(statusText);
    } else {
      const errMsg = chatTest.error || 'Connection failed';
      const statusText = `Offline fallback (${errMsg})`;
      const nextCfg: BrainConfig = {
        ...brain,
        provider,
        linkMode: 'offline',
        url: cleanUrl,
        model: cleanModel,
        apiKey: apiKey.trim(),
        connected: false,
        statusText,
      };
      saveBrainPref(nextCfg);
      onUpdateBrain(nextCfg);
      setFeedback(statusText);
    }
    setTesting(false);
  };

  const handleDisconnect = () => {
    const statusText = 'Offline local engines active';
    const nextCfg: BrainConfig = {
      ...brain,
      linkMode: 'offline',
      apiKey: '',
      connected: false,
      statusText,
    };
    saveBrainPref(nextCfg);
    onUpdateBrain(nextCfg);
    setLinkMode('offline');
    setApiKey('');
    setFeedback(statusText);
  };

  const handleAddVocab = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanVerb = newVerb.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_');
    if (!cleanVerb) return;
    onAddVocabularyTerm({
      verb: cleanVerb,
      packetType: newPacketType,
      sourceRoom: newSourceRoom,
      targetRoom: newTargetRoom,
      directoryScope: newScope,
      meaning: newMeaning.trim() || `Route ${newPacketType} via Ultron QA`,
    });
    setNewVerb('');
    setNewMeaning('');
    setDirNotice(`Added vocabulary verb "${cleanVerb}" to station directory.`);
  };

  const handleWebTest = async () => {
    const q = webInput.trim() || 'trending Etsy handmade gift trends 2026';
    setWebLoading(true);
    setWebResult(null);
    const res = await onRunWebLookup(q);
    setWebResult(`[${res.via.toUpperCase()}] ${res.summary}`);
    setWebLoading(false);
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] flex flex-col border border-[#22FF7A] bg-[#06120A] shadow-[0_0_32px_rgba(34,255,122,0.14)] overflow-hidden"
      >
        {/* Sticky Header + Tabs */}
        <div className="shrink-0 bg-[#051009] border-b border-[#164429] px-3.5 py-2.5 sm:px-4 sm:py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-[#22FF7A]" />
              <h2 className="font-display text-sm sm:text-base font-bold tracking-[0.12em] text-[#D8FBE4]">
                SYSTEM SETTINGS
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="p-1.5 border border-[#164429] text-[#6FA883] hover:border-[#22FF7A] hover:text-[#22FF7A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px] sm:text-[11px] font-mono-tabular">
            <button
              type="button"
              onClick={() => setTab('server')}
              className={`flex items-center justify-center gap-1 px-2 py-1.5 border cursor-pointer whitespace-nowrap ${
                tab === 'server'
                  ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] font-semibold'
                  : 'border-[#164429] text-[#6FA883] hover:text-[#D8FBE4]'
              }`}
            >
              <Server className="w-3 h-3 shrink-0" />
              <span>AI SERVER</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('directory')}
              className={`flex items-center justify-center gap-1 px-2 py-1.5 border cursor-pointer whitespace-nowrap ${
                tab === 'directory'
                  ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399] font-semibold'
                  : 'border-[#164429] text-[#6FA883] hover:text-[#D8FBE4]'
              }`}
            >
              <BookOpen className="w-3 h-3 shrink-0" />
              <span className="sm:hidden">DIR &amp; VOCAB</span>
              <span className="hidden sm:inline">DIRECTORY &amp; VOCAB</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('ui')}
              className={`flex items-center justify-center gap-1 px-2 py-1.5 border cursor-pointer whitespace-nowrap ${
                tab === 'ui'
                  ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] font-semibold'
                  : 'border-[#164429] text-[#6FA883] hover:text-[#D8FBE4]'
              }`}
            >
              <Sliders className="w-3 h-3 shrink-0" />
              <span className="sm:hidden">UI</span>
              <span className="hidden sm:inline">CONSOLE UI</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">

        {tab === 'server' && (
          <form onSubmit={handleConnect} className="space-y-3 text-xs font-mono-tabular">
            {/* Compact One-Tap Provider Grid: Built-In + Local OSS + Cloud Open/External AI */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6FA883]">
                <span>1-CLICK PROVIDER PRESETS (CORS-FREE PROXY FOR EXTERNAL URLS)</span>
                <button
                  type="button"
                  onClick={() => void handleScanLocal()}
                  disabled={scanningLocal}
                  className="flex items-center gap-1 px-2 py-0.5 border border-[#38BDF8]/60 bg-[#38BDF8]/10 text-[#38BDF8] hover:bg-[#38BDF8]/20 cursor-pointer"
                >
                  {scanningLocal ? (
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  ) : (
                    <Radar className="w-2.5 h-2.5" />
                  )}
                  <span>SCAN LOCAL PORTS</span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {EXTERNAL_AI_PROVIDERS.map((p) => {
                  const active = provider === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPreset(p)}
                      className={`py-1.5 px-2 border text-[10.5px] truncate cursor-pointer transition-colors ${
                        active
                          ? p.id === 'server-ai'
                            ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] font-semibold'
                            : 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] font-semibold'
                          : 'border-[#123721] bg-[#040B06] text-[#87BA98] hover:border-[#256D43]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {localFound.length > 0 && (
              <div className="border border-[#22FF7A]/40 bg-[#05180C] p-2 space-y-1">
                <div className="text-[10px] text-[#22FF7A] font-semibold">
                  LOCAL AI SERVERS DETECTED:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {localFound.map((f) => (
                    <button
                      key={f.url}
                      type="button"
                      onClick={() => {
                        setProvider(f.provider);
                        setUrl(f.url);
                        if (f.models[0]) {
                          setDetectedModels(f.models);
                          setModel(f.models[0]);
                        }
                      }}
                      className="px-2 py-0.5 border border-[#22FF7A]/60 bg-[#22FF7A]/10 text-[#D8FBE4] text-[10px] cursor-pointer"
                    >
                      {f.label} ({f.models.length} models)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {provider === 'server-ai' ? (
              <div className="border border-[#38BDF8]/40 bg-[#040E14] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#38BDF8]">
                    IN-APP ULTRON SERVER AI (AUTO-FALLBACK ENABLED)
                  </span>
                  <button
                    type="button"
                    onClick={handleAutoDetect}
                    disabled={testing}
                    className="flex items-center gap-1 text-[10px] text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    <RefreshCw className={`w-2.5 h-2.5 ${testing ? 'animate-spin' : ''}`} />
                    <span>CHECK SERVER</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'gemini-helium', label: 'Gemini Helium (Fast Default)' },
                    { id: 'gemini-3.5-flash-lite', label: 'Flash Lite (Fast / High Quota)' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setModel(m.id)}
                      className={`py-1 px-2 border text-[10px] truncate cursor-pointer ${
                        model === m.id
                          ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#D8FBE4] font-semibold'
                          : 'border-[#123721] bg-[#040B06] text-[#87BA98]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10.5px] text-[#87BA98] font-sans leading-relaxed">
                  Server AI runs through <span className="text-[#D8FBE4] font-mono">/api/ultron/*</span>{' '}
                  and automatically switches to <span className="text-[#38BDF8] font-mono">gemini-3.5-flash-lite</span> if Free Tier hits quota.
                </p>
              </div>
            ) : (
              <>
                {/* Streamlined External AI Endpoint + Model Row */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-7">
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="ai-url" className="text-[10px] text-[#6FA883]">
                        ANY AI URL (TUNNEL, API BASE, OR /v1)
                      </label>
                      <button
                        type="button"
                        onClick={handleAutoDetect}
                        disabled={testing}
                        className="flex items-center gap-1 text-[10px] text-[#38BDF8] hover:underline cursor-pointer"
                      >
                        <RefreshCw className={`w-2.5 h-2.5 ${testing ? 'animate-spin' : ''}`} />
                        <span>AUTO-DETECT</span>
                      </button>
                    </div>
                    <input
                      id="ai-url"
                      type="text"
                      value={url}
                      onChange={(e) => handleUrlInputChange(e.target.value)}
                      placeholder="https://...trycloudflare.com or https://api.deepseek.com"
                      className="w-full bg-[#040B06] border border-[#164429] px-2.5 py-1.5 text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#22FF7A]"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label htmlFor="ai-model" className="block text-[10px] text-[#6FA883] mb-1">
                      MODEL ID
                    </label>
                    <input
                      id="ai-model"
                      type="text"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder="llama3.2 / deepseek-chat / openrouter/free"
                      className="w-full bg-[#040B06] border border-[#164429] px-2.5 py-1.5 text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#22FF7A]"
                    />
                  </div>
                </div>

                {isHttpsMixedContentRisk(url) && (
                  <div className="border border-[#F59E0B]/50 bg-[#1B1204] px-2.5 py-1.5 text-[10.5px] text-[#FCD34D] font-sans">
                    Tip: You are viewing ULTRON-OS over HTTPS. Browsers block plain{' '}
                    <span className="font-mono">http://127.0.0.1</span> calls from remote/mobile devices — paste a free{' '}
                    <span className="font-mono">https://</span> Cloudflare/ngrok tunnel URL or use OpenRouter / Groq / DeepSeek / HuggingFace above.
                  </div>
                )}

                {detectedModels.length > 0 && (
                  <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                    {detectedModels.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setModel(m)}
                        className={`px-2 py-0.5 border text-[10px] cursor-pointer ${
                          model === m
                            ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A]'
                            : 'border-[#164429] bg-[#040B06] text-[#87BA98]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  {!showKeyField ? (
                    <button
                      type="button"
                      onClick={() => setShowKeyField(true)}
                      className="flex items-center gap-1.5 text-[10px] text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>+ PASTE EXTERNAL TOKEN / KEY (AUTO-DETECTS PROVIDER)</span>
                    </button>
                  ) : (
                    <div>
                      <label htmlFor="ai-key" className="block text-[10px] text-[#6FA883] mb-1">
                        EXTERNAL PROVIDER TOKEN (OPTIONAL · AUTO-DETECTS PREFIX)
                      </label>
                      <input
                        id="ai-key"
                        type="password"
                        value={apiKey}
                        onChange={(e) => handleTokenInputChange(e.target.value)}
                        placeholder="sk-or-... / gsk_... / hf_... / sk-ant-... (optional for Ollama/LM Studio)"
                        className="w-full bg-[#040B06] border border-[#164429] px-2.5 py-1.5 text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#22FF7A]"
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Constant Update Links & Autonomous Controller */}
            <div className="border border-[#123721] bg-[#040B06] p-3 space-y-2">
              <div className="flex items-center justify-between text-[10px] text-[#6FA883]">
                <span>ULTRON CONSTANT UPDATE LINK &amp; CONTROL</span>
                <span className="text-[#34D399]">
                  PULSE #{brain.pulseCount} · {brain.lastPulseAt}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBrain({
                      ...brain,
                      constantSync: !brain.constantSync,
                      statusText: !brain.constantSync
                        ? 'Constant SSE update link enabled'
                        : 'Constant SSE update link paused',
                    })
                  }
                  className={`py-1.5 px-2.5 border flex items-center justify-between cursor-pointer ${
                    brain.constantSync
                      ? 'border-[#22FF7A] bg-[#22FF7A]/12 text-[#22FF7A]'
                      : 'border-[#164429] text-[#6FA883]'
                  }`}
                >
                  <span>CONSTANT UPDATE LINK</span>
                  <span className="font-bold">{brain.constantSync ? 'LIVE' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateBrain({
                      ...brain,
                      autonomyControl:
                        brain.autonomyControl === 'ultron-independent'
                          ? 'shared'
                          : 'ultron-independent',
                      statusText:
                        brain.autonomyControl === 'ultron-independent'
                          ? 'Shared Operator + Ultron control'
                          : 'Ultron Independent autonomous routing active',
                    })
                  }
                  className={`py-1.5 px-2.5 border flex items-center justify-between cursor-pointer ${
                    brain.autonomyControl === 'ultron-independent'
                      ? 'border-[#38BDF8] bg-[#38BDF8]/12 text-[#38BDF8]'
                      : 'border-[#164429] text-[#87BA98]'
                  }`}
                >
                  <span>CONTROL MODE</span>
                  <span className="font-bold">
                    {brain.autonomyControl === 'ultron-independent' ? 'INDEPENDENT' : 'SHARED'}
                  </span>
                </button>
              </div>
            </div>

            {/* Device Internet & Web Grounding Capabilities */}
            <div className="border border-[#123721] bg-[#040B06] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                <span className="flex items-center gap-1.5 text-[#6FA883]">
                  <Globe className="w-3 h-3 text-[#22FF7A]" />
                  <span>DEVICE INTERNET &amp; WEB CAPABILITIES</span>
                </span>
                <span className="text-[#38BDF8]">
                  {deviceNet.deviceOnline ? 'DEVICE ONLINE' : 'DEVICE OFFLINE'} ·{' '}
                  {deviceNet.effectiveType}
                  {deviceNet.downlinkMbps !== null ? ` · ${deviceNet.downlinkMbps} Mbps` : ''}
                  {deviceNet.rttMs !== null ? ` · ${deviceNet.rttMs}ms` : ''} ·{' '}
                  {deviceNet.hardwareCores} CORES
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleInternetAccess}
                  className={`px-2.5 py-1.5 border flex items-center gap-1.5 cursor-pointer ${
                    deviceNet.internetAccessEnabled
                      ? 'border-[#22FF7A] bg-[#22FF7A]/12 text-[#22FF7A]'
                      : 'border-[#F43F5E]/70 bg-[#F43F5E]/10 text-[#F43F5E]'
                  }`}
                >
                  <span>
                    INTERNET ACCESS: {deviceNet.internetAccessEnabled ? 'ENABLED' : 'LOCKED'}
                  </span>
                </button>

                <div className="flex-1 min-w-[200px] flex gap-1.5">
                  <input
                    type="text"
                    value={webInput}
                    onChange={(e) => setWebInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleWebTest();
                      }
                    }}
                    placeholder="Query web or https://... URL via device + Search"
                    className="flex-1 bg-[#06120A] border border-[#164429] px-2.5 py-1.5 text-[11px] text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#38BDF8]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleWebTest()}
                    disabled={webLoading}
                    className="px-2.5 py-1.5 border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {webLoading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Search className="w-3 h-3" />
                    )}
                    <span>WEB TEST</span>
                  </button>
                </div>
              </div>

              {(webResult || deviceNet.lastWebSources.length > 0) && (
                <div className="border-t border-[#10301D] pt-2 space-y-1.5">
                  {webResult && (
                    <div className="text-[11px] text-[#C6F6D5] font-sans leading-snug">
                      {webResult}
                    </div>
                  )}
                  {deviceNet.lastWebSources.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {deviceNet.lastWebSources.map((src, idx) => (
                        <a
                          key={`${src.url}-${idx}`}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[10px] text-[#38BDF8] hover:bg-[#38BDF8]/20 max-w-[240px] truncate"
                        >
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{src.title || src.url}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Compact Status Bar */}
            <div className="border border-[#123721] bg-[#040B06] px-3 py-2 text-[11px] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {brain.connected ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#22FF7A] shrink-0" />
                ) : (
                  <Plug className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                )}
                <span className="text-[#C6F6D5] truncate">{feedback}</span>
              </div>
              <span className="text-[10px] text-[#38BDF8] shrink-0 uppercase">{linkMode}</span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              {brain.connected ? (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-[#F43F5E]/60 bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E]/20 cursor-pointer"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  <span>DISCONNECT</span>
                </button>
              ) : (
                <span className="text-[10px] text-[#5C9270]">Offline local QA &amp; generators ready</span>
              )}

              <button
                type="submit"
                disabled={testing}
                className="flex items-center gap-1.5 px-4 py-1.5 border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 font-semibold cursor-pointer"
              >
                {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plug className="w-3.5 h-3.5" />}
                <span>TEST &amp; CONNECT</span>
              </button>
            </div>
          </form>
        )}

        {tab === 'directory' && (
          <div className="space-y-3 text-xs font-mono-tabular">
            {/* Access Mode Selector */}
            <div className="border border-[#123721] bg-[#040B06] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#6FA883]">
                  DIRECTORY ACCESS ROUTING (ULTRON &amp; WORKERS)
                </span>
                <span className="text-[10px] text-[#34D399]">
                  {libraryCount} LIVE · {directory.offlineVaultCount} INDEXED
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'offline', label: 'OFFLINE VAULT' },
                    { id: 'hybrid', label: 'HYBRID (AUTO)' },
                    { id: 'online', label: 'ONLINE LINK' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateDirectoryMode(opt.id)}
                    className={`py-1.5 border cursor-pointer ${
                      directory.accessMode === opt.id
                        ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399] font-semibold'
                        : 'border-[#164429] text-[#87BA98]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Local Folder Mount & Manifest Sync */}
            <div className="border border-[#123721] bg-[#040B06] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] text-[#6FA883]">OFFLINE WORKSPACE FOLDER</div>
                  <div className="text-[#D8FBE4] font-semibold">
                    {directory.localFolderName
                      ? `Mounted: /${directory.localFolderName}`
                      : 'Browser Local Vault (Mount optional disk folder)'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const msg = await onMountLocalFolder();
                      setDirNotice(msg);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 border border-[#34D399]/70 bg-[#34D399]/10 text-[#34D399] hover:bg-[#34D399]/20 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>MOUNT FOLDER</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportDirectoryManifest}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 border border-[#22FF7A]/70 bg-[#22FF7A]/10 text-[#22FF7A] hover:bg-[#22FF7A]/20 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>MANIFEST</span>
                  </button>
                </div>
              </div>
              <div className="text-[11px] text-[#87BA98] border-t border-[#10301D] pt-1.5">
                {dirNotice}
              </div>
            </div>

            {/* Shared Station Vocabulary Registry */}
            <div className="border border-[#123721] bg-[#040B06] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#6FA883]">
                  STATION PACKET VOCABULARY ({vocabulary.length} VERBS)
                </span>
                <span className="text-[10px] text-[#38BDF8]">WAREHOUSE ↔ ULTRON QA</span>
              </div>

              <div className="max-h-40 overflow-y-auto divide-y divide-[#10301D] border border-[#10301D]">
                {vocabulary.map((term) => {
                  const style = PACKET_STYLE[term.packetType];
                  return (
                    <div key={term.id} className="px-2.5 py-1.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#D8FBE4]">{term.verb}</span>
                          <span
                            className="px-1 py-0.2 text-[9px] border"
                            style={{ borderColor: style.color, color: style.color }}
                          >
                            {style.short}
                          </span>
                          <span className="text-[9px] text-[#6FA883] uppercase">
                            [{term.directoryScope}]
                          </span>
                        </div>
                        <div className="text-[10px] text-[#87BA98] font-sans truncate">
                          {term.sourceRoom.toUpperCase()} → ULTRON QA → {term.targetRoom.toUpperCase()} ·{' '}
                          {term.meaning}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add Vocabulary Verb (responsive mobile layout) */}
              <form onSubmit={handleAddVocab} className="space-y-2 pt-2 border-t border-[#10301D]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={newVerb}
                    onChange={(e) => setNewVerb(e.target.value)}
                    placeholder="NEW VERB (e.g. AUDIT_MUG)"
                    className="w-full bg-[#06120A] border border-[#164429] px-2.5 py-1.5 text-[11px] text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#34D399]"
                  />
                  <select
                    value={newPacketType}
                    onChange={(e) => setNewPacketType(e.target.value as PacketType)}
                    className="w-full bg-[#06120A] border border-[#164429] px-2 py-1.5 text-[11px] text-[#D8FBE4] focus:outline-none focus:border-[#34D399]"
                  >
                    {Object.keys(PACKET_STYLE).map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    value={newSourceRoom}
                    onChange={(e) => setNewSourceRoom(e.target.value as RoomId)}
                    aria-label="Source room"
                    className="w-full bg-[#06120A] border border-[#164429] px-1.5 py-1.5 text-[10.5px] text-[#D8FBE4]"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        From: {r.id}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newTargetRoom}
                    onChange={(e) => setNewTargetRoom(e.target.value as RoomId)}
                    aria-label="Target room"
                    className="w-full bg-[#06120A] border border-[#164429] px-1.5 py-1.5 text-[10.5px] text-[#D8FBE4]"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        To: {r.id}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newScope}
                    onChange={(e) => setNewScope(e.target.value as 'offline' | 'online' | 'both')}
                    aria-label="Directory scope"
                    className="w-full bg-[#06120A] border border-[#164429] px-1.5 py-1.5 text-[10.5px] text-[#D8FBE4]"
                  >
                    <option value="both">Both</option>
                    <option value="offline">Offline</option>
                    <option value="online">Online</option>
                  </select>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newMeaning}
                    onChange={(e) => setNewMeaning(e.target.value)}
                    placeholder="Meaning for Ultron & workers..."
                    className="flex-1 min-w-0 bg-[#06120A] border border-[#164429] px-2.5 py-1.5 text-[11px] text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#34D399]"
                  />
                  <button
                    type="submit"
                    aria-label="Add vocabulary verb"
                    className="px-3 py-1.5 flex items-center gap-1 border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 text-[11px] font-semibold cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ADD</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {tab === 'ui' && (
          <div className="space-y-3 text-xs font-mono-tabular">
            {/* Motion & Animations Level */}
            <div className="border border-[#123721] bg-[#040B06] p-3 space-y-2">
              <div className="text-[10px] text-[#6FA883]">MAP, PACKETS &amp; CONVEYOR ANIMATIONS</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['full', 'standard', 'reduced'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onUpdateUiSettings({ ...uiSettings, animationLevel: lvl })}
                    className={`py-1.5 border uppercase cursor-pointer ${
                      uiSettings.animationLevel === lvl
                        ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] font-semibold'
                        : 'border-[#164429] text-[#87BA98]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Autopilot Tick Cadence */}
            <div className="border border-[#123721] bg-[#040B06] p-3 space-y-2">
              <div className="text-[10px] text-[#6FA883]">AUTOPILOT AGENT CADENCE</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'FAST (0.9s)', ms: 900 },
                  { label: 'LIVE (1.4s)', ms: 1400 },
                  { label: 'CALM (2.6s)', ms: 2600 },
                ].map((opt) => (
                  <button
                    key={opt.ms}
                    type="button"
                    onClick={() => onUpdateUiSettings({ ...uiSettings, tickMs: opt.ms })}
                    className={`py-1.5 border cursor-pointer ${
                      uiSettings.tickMs === opt.ms
                        ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] font-semibold'
                        : 'border-[#164429] text-[#87BA98]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Phosphor Visual Toggles */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateUiSettings({ ...uiSettings, crtGrid: !uiSettings.crtGrid })}
                className={`py-2 px-3 border flex items-center justify-between cursor-pointer ${
                  uiSettings.crtGrid
                    ? 'border-[#22FF7A] bg-[#22FF7A]/10 text-[#22FF7A]'
                    : 'border-[#164429] bg-[#040B06] text-[#6FA883]'
                }`}
              >
                <span>CRT GRID</span>
                <span>{uiSettings.crtGrid ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateUiSettings({ ...uiSettings, scanlines: !uiSettings.scanlines })}
                className={`py-2 px-3 border flex items-center justify-between cursor-pointer ${
                  uiSettings.scanlines
                    ? 'border-[#22FF7A] bg-[#22FF7A]/10 text-[#22FF7A]'
                    : 'border-[#164429] bg-[#040B06] text-[#6FA883]'
                }`}
              >
                <span>SCANLINES</span>
                <span>{uiSettings.scanlines ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
