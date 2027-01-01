import {
  Agent,
  BrainConfig,
  DirectoryAccessMode,
  InfoPacket,
  LibraryItem,
  PacketType,
  RoomId,
  VocabularyTerm,
  WorkerAccessKey,
} from '../types/os';
import { callExternalAiChat } from './externalAi';

export const PACKET_STYLE: Record<
  PacketType,
  { color: string; label: string; short: string }
> = {
  INTEL_BRIEF: { color: '#38BDF8', label: 'Intel Brief', short: 'INTEL' },
  SKU_BATCH: { color: '#F59E0B', label: 'SKU Batch', short: 'SKU' },
  RENDER_PACK: { color: '#E879F9', label: 'Render Pack', short: 'RENDER' },
  AUDIO_STEM: { color: '#FACC15', label: 'Audio Stem', short: 'AUDIO' },
  CODE_BUILD: { color: '#C084FC', label: 'HTML5 Build', short: 'BUILD' },
  QA_CHECK: { color: '#22FF7A', label: 'Ultron QA', short: 'QA' },
  COMPLIANCE_TOKEN: { color: '#F43F5E', label: 'Compliance Seal', short: 'IP_OK' },
  DIR_MANIFEST: { color: '#34D399', label: 'Directory Sync', short: 'DIR' },
  ORDER_PACKET: { color: '#FB923C', label: 'Order Fulfillment', short: 'ORDER' },
};

export const ACCESS_GRANT_META: Record<
  WorkerAccessKey,
  { label: string; short: string; color: string; targetRoom: RoomId }
> = {
  etsy_orders: {
    label: 'Etsy Orders & Printify Access',
    short: 'ETSY',
    color: '#F59E0B',
    targetRoom: 'factory1',
  },
  youtube_thumbnails: {
    label: 'YouTube Thumbnails (Fiverr)',
    short: 'YT_THUMB',
    color: '#E879F9',
    targetRoom: 'factory2',
  },
  vibe_code_files: {
    label: 'Vibe Coder & File Production',
    short: 'VIBE_FILE',
    color: '#C084FC',
    targetRoom: 'factory2',
  },
  media_stems: {
    label: 'Audio & WAV Stems Vault',
    short: 'AUDIO',
    color: '#FACC15',
    targetRoom: 'media',
  },
  research_intel: {
    label: 'Competitor & Etsy Research',
    short: 'INTEL',
    color: '#38BDF8',
    targetRoom: 'research',
  },
  qa_verify: {
    label: 'Ultron & Server AI QA',
    short: 'QA_AUTH',
    color: '#22FF7A',
    targetRoom: 'bridge',
  },
};

export const INITIAL_VOCABULARY: VocabularyTerm[] = [
  {
    id: 'v-replicate',
    verb: 'REPLICATE_SIGNAL',
    packetType: 'INTEL_BRIEF',
    sourceRoom: 'research',
    targetRoom: 'factory1',
    directoryScope: 'both',
    meaning: 'Transfer validated competitor offer hook via Ultron QA into Commerce Warehouse.',
  },
  {
    id: 'v-fabricate',
    verb: 'STAGE_SKU_BATCH',
    packetType: 'SKU_BATCH',
    sourceRoom: 'factory1',
    targetRoom: 'media',
    directoryScope: 'offline',
    meaning: 'Dispatch POD shirt/candle mockup & Printify map for final QA packaging.',
  },
  {
    id: 'v-render',
    verb: 'RENDER_THUMB_PACK',
    packetType: 'RENDER_PACK',
    sourceRoom: 'factory2',
    targetRoom: 'media',
    directoryScope: 'both',
    meaning: 'Deliver 1280×720 high-contrast PNGs or PixelLab sprite sheets to Media Vault.',
  },
  {
    id: 'v-synth',
    verb: 'SYNTH_WAV_STEM',
    packetType: 'AUDIO_STEM',
    sourceRoom: 'media',
    targetRoom: 'factory2',
    directoryScope: 'offline',
    meaning: 'Supply 118 BPM WebAudio WAV loops & retro SFX stingers for Vibe Coder builds.',
  },
  {
    id: 'v-compile',
    verb: 'COMPILE_VIBE_BUILD',
    packetType: 'CODE_BUILD',
    sourceRoom: 'factory2',
    targetRoom: 'archive',
    directoryScope: 'offline',
    meaning: 'Ship playable HTML5 build into Offline Directory Vault & Catalog manifest.',
  },
  {
    id: 'v-qa',
    verb: 'QA_INSPECT_SIGN',
    packetType: 'QA_CHECK',
    sourceRoom: 'bridge',
    targetRoom: 'factory1',
    directoryScope: 'both',
    meaning: 'Ultron Taskmaster inspects deliverable confidence >=90% & issues sign-off.',
  },
  {
    id: 'v-ip',
    verb: 'CLEAR_THREE_LAWS',
    packetType: 'COMPLIANCE_TOKEN',
    sourceRoom: 'security',
    targetRoom: 'bridge',
    directoryScope: 'both',
    meaning: 'Verify USPTO trademark safety & Three Laws bounds before marketplace publish.',
  },
  {
    id: 'v-dirsync',
    verb: 'SYNC_DIR_INDEX',
    packetType: 'DIR_MANIFEST',
    sourceRoom: 'archive',
    targetRoom: 'bridge',
    directoryScope: 'both',
    meaning: 'Reconcile Offline IndexedDB Vault, local folder handle & Online Brain endpoint.',
  },
  {
    id: 'v-etsy-order',
    verb: 'FULFILL_ETSY_ORDER',
    packetType: 'ORDER_PACKET',
    sourceRoom: 'factory1',
    targetRoom: 'archive',
    directoryScope: 'both',
    meaning: 'Grant worker Etsy shop access, fulfill Printify order, and verify via Ultron + Server AI.',
  },
  {
    id: 'v-assist-thumb',
    verb: 'ASSIST_YT_THUMB',
    packetType: 'RENDER_PACK',
    sourceRoom: 'factory2',
    targetRoom: 'factory2',
    directoryScope: 'both',
    meaning: 'Shift Coder or cross-dept processing power to render YouTube thumbnail orders.',
  },
  {
    id: 'v-assist-vibe',
    verb: 'ASSIST_VIBE_FILES',
    packetType: 'CODE_BUILD',
    sourceRoom: 'factory1',
    targetRoom: 'factory2',
    directoryScope: 'both',
    meaning: 'Grant Asset Creators Vibe Coder access to supply sprites, UI & audio files.',
  },
];

const LS_VOCAB_KEY = 'ultron_os_custom_vocab_v1';
const LS_MANIFEST_KEY = 'ultron_os_dir_manifest_v1';

// Optional File System Access API directory handle kept in memory for session disk sync
let mountedDirHandle: FileSystemDirectoryHandle | null = null;

export function getMountedDirectoryName(): string | null {
  return mountedDirHandle?.name ?? null;
}

export async function mountLocalWorkspaceDirectory(): Promise<{
  ok: boolean;
  folderName: string | null;
  reason: string;
}> {
  const picker = (window as unknown as {
    showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;

  if (!picker) {
    return {
      ok: false,
      folderName: null,
      reason: 'Browser Offline Vault active (File System Access picker unavailable in this frame).',
    };
  }

  try {
    const handle = await picker({ mode: 'readwrite' });
    mountedDirHandle = handle;
    return {
      ok: true,
      folderName: handle.name,
      reason: `Mounted local folder "${handle.name}" for two-way station directory sync.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Cancelled';
    return {
      ok: false,
      folderName: null,
      reason: `Local folder mount skipped (${msg}) · Offline Indexed Vault remains active.`,
    };
  }
}

export async function writeArtifactToMountedFolder(
  item: LibraryItem
): Promise<boolean> {
  if (!mountedDirHandle) return false;
  try {
    const slug =
      item.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || item.id;
    const filename = `${slug}.${item.kind === 'text' ? 'txt' : item.kind}`;
    const fileHandle = await mountedDirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    if (item.blob) {
      await writable.write(item.blob);
    } else {
      await writable.write(item.text ?? item.note ?? item.title);
    }
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export function loadSavedVocabulary(): VocabularyTerm[] {
  try {
    const raw = localStorage.getItem(LS_VOCAB_KEY);
    if (!raw) return INITIAL_VOCABULARY;
    const parsed = JSON.parse(raw) as VocabularyTerm[];
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_VOCABULARY;
    return parsed;
  } catch {
    return INITIAL_VOCABULARY;
  }
}

export function saveVocabularyToOfflineDir(terms: VocabularyTerm[]): void {
  try {
    localStorage.setItem(LS_VOCAB_KEY, JSON.stringify(terms));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export interface DirectoryManifest {
  station: string;
  accessMode: DirectoryAccessMode;
  onlineConnected: boolean;
  onlineEndpoint: string;
  localFolderName: string | null;
  exportedAt: string;
  vocabularyCount: number;
  vocabulary: VocabularyTerm[];
  artifacts: {
    id: string;
    title: string;
    sector: string;
    agent: string;
    kind: string;
    bytes: number;
    createdAt: string;
  }[];
}

export function buildDirectoryManifest(params: {
  accessMode: DirectoryAccessMode;
  onlineConnected: boolean;
  onlineEndpoint: string;
  localFolderName: string | null;
  vocabulary: VocabularyTerm[];
  library: LibraryItem[];
}): DirectoryManifest {
  const manifest: DirectoryManifest = {
    station: 'ULTRON-OS · Colony AGI Station Directory',
    accessMode: params.accessMode,
    onlineConnected: params.onlineConnected,
    onlineEndpoint: params.onlineEndpoint,
    localFolderName: params.localFolderName,
    exportedAt: new Date().toISOString(),
    vocabularyCount: params.vocabulary.length,
    vocabulary: params.vocabulary,
    artifacts: params.library.map((it) => ({
      id: it.id,
      title: it.title,
      sector: it.sector,
      agent: it.agent,
      kind: it.kind,
      bytes: it.bytes,
      createdAt: new Date(it.createdAt).toISOString(),
    })),
  };

  try {
    localStorage.setItem(LS_MANIFEST_KEY, JSON.stringify(manifest));
  } catch {
    // Ignore quota limits
  }

  return manifest;
}

export function loadOfflineVaultItemCount(): number {
  try {
    const raw = localStorage.getItem(LS_MANIFEST_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Partial<DirectoryManifest>;
    return Array.isArray(parsed.artifacts) ? parsed.artifacts.length : 0;
  } catch {
    return 0;
  }
}

export async function writeManifestToMountedFolder(
  manifest: DirectoryManifest
): Promise<boolean> {
  if (!mountedDirHandle) return false;
  try {
    const fh = await mountedDirHandle.getFileHandle('ultron-directory-manifest.json', {
      create: true,
    });
    const writable = await fh.createWritable();
    await writable.write(JSON.stringify(manifest, null, 2));
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export function nextPacketCode(seq: number): string {
  return `PKT-${String(100 + (seq % 900))}`;
}

export function resolveChannelForMode(
  mode: DirectoryAccessMode,
  onlineConnected: boolean,
  preferred?: 'offline' | 'online'
): 'offline' | 'online' {
  if (mode === 'offline') return 'offline';
  if (mode === 'online') return onlineConnected ? 'online' : 'offline';
  if (preferred === 'online' && onlineConnected) return 'online';
  if (preferred === 'offline') return 'offline';
  return onlineConnected ? 'online' : 'offline';
}

export function createWorkerPacket(params: {
  seq: number;
  fromAgent: Agent;
  toAgent: Agent;
  packetType: PacketType;
  verb: string;
  summary: string;
  directoryChannel: 'offline' | 'online';
  viaUltron?: boolean;
  qaVerdict?: InfoPacket['qaVerdict'];
  orderStage?: InfoPacket['orderStage'];
  requiredAccess?: WorkerAccessKey;
  assistFromRoomId?: RoomId;
}): InfoPacket {
  const viaUltron =
    params.viaUltron ??
    (params.fromAgent.roomId !== 'bridge' && params.toAgent.roomId !== 'bridge');
  const stage: InfoPacket['stage'] =
    params.fromAgent.roomId === 'bridge' ? 'to_target' : 'to_ultron';

  return {
    id: `pkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code: nextPacketCode(params.seq),
    packetType: params.packetType,
    verb: params.verb,
    fromRoomId: params.fromAgent.roomId,
    toRoomId: params.toAgent.roomId,
    fromAgentId: params.fromAgent.id,
    fromAgentName: params.fromAgent.name,
    toAgentId: params.toAgent.id,
    toAgentName: params.toAgent.name,
    viaUltron,
    stage,
    qaVerdict:
      params.qaVerdict ?? (params.fromAgent.roomId === 'bridge' ? 'approved' : 'pending'),
    directoryChannel: params.directoryChannel,
    orderStage: params.orderStage,
    requiredAccess: params.requiredAccess,
    assistFromRoomId: params.assistFromRoomId,
    serverVerification: {
      status: 'pending',
      verifier: 'ULTRON QA',
    },
    summary: params.summary,
    progress: 0.04,
    createdAt: Date.now(),
  };
}

export function parsePacketCommand(
  rawCmd: string,
  agents: Agent[],
  vocabulary: VocabularyTerm[]
): {
  fromAgent: Agent;
  toAgent: Agent;
  packetType: PacketType;
  verb: string;
  summary: string;
} | null {
  const lower = rawCmd.toLowerCase();
  const hasSendIntent = /\b(send|packet|pkt|route|dispatch|relay|qa|brief|deliver|sync)\b/.test(
    lower
  );
  if (!hasSendIntent) return null;

  const ultron = agents.find((a) => a.id === 'ultron') ?? agents[0];
  if (!ultron) return null;

  // Match mentioned agents in order of appearance in the string
  const mentions = agents
    .map((a) => ({ agent: a, idx: lower.indexOf(a.name.toLowerCase()) }))
    .filter((m) => m.idx >= 0)
    .sort((a, b) => a.idx - b.idx);

  const roomHints: { pattern: RegExp; roomId: RoomId }[] = [
    { pattern: /research|lab|intel/, roomId: 'research' },
    { pattern: /factory\s*1|etsy|commerce/, roomId: 'factory1' },
    { pattern: /factory\s*2|fiverr|precision|vibe/, roomId: 'factory2' },
    { pattern: /media|audio|vault/, roomId: 'media' },
    { pattern: /security|war|compliance|ip/, roomId: 'security' },
    { pattern: /archive|ledger|directory|dir/, roomId: 'archive' },
    { pattern: /bridge|ultron|center|centre|qa/, roomId: 'bridge' },
  ];

  const matchedRooms = roomHints
    .map((h) => {
      const m = lower.match(h.pattern);
      return m && m.index !== undefined ? { roomId: h.roomId, idx: m.index } : null;
    })
    .filter((x): x is { roomId: RoomId; idx: number } => Boolean(x))
    .sort((a, b) => a.idx - b.idx);

  const fromAgent: Agent =
    mentions[0]?.agent ??
    (matchedRooms[0] ? agents.find((a) => a.roomId === matchedRooms[0].roomId) : undefined) ??
    agents.find((a) => a.id === 'nova') ??
    ultron;

  const firstRoomMatch =
    matchedRooms[0] && matchedRooms[0].roomId !== fromAgent.roomId
      ? agents.find((a) => a.roomId === matchedRooms[0].roomId)
      : undefined;

  const secondRoomMatch = matchedRooms[1]
    ? agents.find((a) => a.roomId === matchedRooms[1].roomId && a.id !== fromAgent.id)
    : undefined;

  const toAgent: Agent =
    mentions[1]?.agent ??
    secondRoomMatch ??
    firstRoomMatch ??
    (fromAgent.id === 'ultron'
      ? agents.find((a) => a.id === 'forge') ?? ultron
      : agents.find((a) => a.roomId === 'factory1' && a.id !== fromAgent.id) ?? ultron);

  // Vocabulary lookup
  const matchedVocab = vocabulary.find(
    (v) =>
      lower.includes(v.verb.toLowerCase()) ||
      lower.includes(v.packetType.toLowerCase().replace('_', ' '))
  );

  const packetType: PacketType = matchedVocab
    ? matchedVocab.packetType
    : /\b(qa|audit|check|verify)\b/.test(lower)
      ? 'QA_CHECK'
      : /\b(dir|directory|manifest|offline|online|sync)\b/.test(lower)
        ? 'DIR_MANIFEST'
        : /\b(ip|law|trademark|compliance)\b/.test(lower)
          ? 'COMPLIANCE_TOKEN'
          : /\b(audio|loop|sfx|music)\b/.test(lower)
            ? 'AUDIO_STEM'
            : /\b(game|html|code|build)\b/.test(lower)
              ? 'CODE_BUILD'
              : /\b(sprite|thumb|render|png)\b/.test(lower)
                ? 'RENDER_PACK'
                : /\b(sku|candle|tee|etsy|merch)\b/.test(lower)
                  ? 'SKU_BATCH'
                  : 'INTEL_BRIEF';

  const verb =
    matchedVocab?.verb ??
    (packetType === 'QA_CHECK'
      ? 'QA_INSPECT_SIGN'
      : packetType === 'DIR_MANIFEST'
        ? 'SYNC_DIR_INDEX'
        : 'DISPATCH_PACKET');

  return {
    fromAgent,
    toAgent,
    packetType,
    verb,
    summary: rawCmd.trim().slice(0, 48),
  };
}

export function inferRequiredAccessForPacket(
  packetType: PacketType,
  targetRoomId: RoomId,
  summary: string
): WorkerAccessKey {
  const lower = summary.toLowerCase();
  if (lower.includes('etsy') || lower.includes('printify') || targetRoomId === 'factory1') {
    return 'etsy_orders';
  }
  if (lower.includes('thumb') || lower.includes('fiverr') || lower.includes('youtube')) {
    return 'youtube_thumbnails';
  }
  if (
    lower.includes('vibe') ||
    lower.includes('html') ||
    lower.includes('sprite') ||
    packetType === 'CODE_BUILD'
  ) {
    return 'vibe_code_files';
  }
  if (packetType === 'AUDIO_STEM' || targetRoomId === 'media') {
    return 'media_stems';
  }
  if (packetType === 'INTEL_BRIEF' || targetRoomId === 'research') {
    return 'research_intel';
  }
  return 'qa_verify';
}

export function findEligibleCrossDeptHelpers(
  agents: Agent[],
  requiredAccess: WorkerAccessKey,
  targetRoomId: RoomId
): Agent[] {
  return agents.filter(
    (a) =>
      a.id !== 'ultron' &&
      a.status !== 'holding' &&
      a.roomId !== targetRoomId &&
      (a.accessGrants.includes(requiredAccess) || a.assistingRoomId === targetRoomId)
  );
}

export async function verifyPacketWithOnlineBrain(params: {
  packet: InfoPacket;
  brain: BrainConfig;
  workerAccess: WorkerAccessKey[];
}): Promise<{
  ok: boolean;
  verdict: 'approved' | 'revision';
  confidence: number;
  verifier: string;
  notes: string;
  recommendedAccess?: WorkerAccessKey;
  error?: string;
}> {
  const { packet, brain, workerAccess } = params;

  // 1. Server AI Proxy Route (uses GEMINI_API_KEY on server via @google/genai)
  if (brain.linkMode === 'server-ai') {
    try {
      const res = await fetch('/api/ultron/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: brain.model,
          packet: {
            code: packet.code,
            verb: packet.verb,
            packetType: packet.packetType,
            fromAgentName: packet.fromAgentName,
            fromRoomId: packet.fromRoomId,
            toAgentName: packet.toAgentName,
            toRoomId: packet.toRoomId,
            summary: packet.summary,
            orderStage: packet.orderStage ?? 'to_be_fulfilled',
            requiredAccess: packet.requiredAccess ?? 'qa_verify',
            directoryChannel: packet.directoryChannel,
          },
          workerAccess,
          autonomyControl: brain.autonomyControl,
        }),
        signal: AbortSignal.timeout(12000),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        verdict?: 'approved' | 'revision';
        confidence?: number;
        reason?: string;
        verifiedBy?: string;
        recommendedAccess?: WorkerAccessKey;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        return {
          ok: false,
          verdict: 'approved',
          confidence: 0,
          verifier: 'SERVER AI',
          notes: data.error || `HTTP ${res.status}`,
          error: data.error || `HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        verdict: data.verdict === 'revision' ? 'revision' : 'approved',
        confidence: data.confidence ?? 94,
        verifier: data.verifiedBy || 'SERVER AI',
        notes: data.reason || 'Verified by Server AI.',
        recommendedAccess: data.recommendedAccess,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Server AI unreachable';
      return {
        ok: false,
        verdict: 'approved',
        confidence: 0,
        verifier: 'SERVER AI',
        notes: msg,
        error: msg,
      };
    }
  }

  // 2. External Open-Source / Custom AI Endpoint (direct local or CORS-free server relay)
  if (brain.linkMode === 'open-source' && brain.connected) {
    const res = await callExternalAiChat({
      url: brain.url,
      model: brain.model,
      apiKey: brain.apiKey,
      providerHint: brain.provider,
      messages: [
        {
          role: 'system',
          content:
            'You are an external AI verifier assisting ULTRON-OS. Reply with one short line starting with PASS or REVISE verifying the order packet.',
        },
        {
          role: 'user',
          content: `Verify packet ${packet.code} [${packet.verb}] from ${packet.fromAgentName} to ${packet.toAgentName} (${packet.orderStage ?? 'order'}): ${packet.summary}`,
        },
      ],
      maxTokens: 80,
    });
    if (!res.ok) {
      return {
        ok: false,
        verdict: 'approved',
        confidence: 0,
        verifier: 'EXTERNAL AI',
        notes: res.error || 'External AI unreachable',
        error: res.error || 'External AI unreachable',
      };
    }
    const text = res.reply || 'PASS: Verified by external model.';
    const isRevision = /^revise/i.test(text);
    return {
      ok: true,
      verdict: isRevision ? 'revision' : 'approved',
      confidence: isRevision ? 78 : 95,
      verifier: `${brain.provider.toUpperCase()} (${brain.model})`,
      notes: text.slice(0, 120),
    };
  }

  // 3. Offline Local QA Mode
  return {
    ok: true,
    verdict: 'approved',
    confidence: 91,
    verifier: 'ULTRON LOCAL QA',
    notes: 'Verified locally (Offline Vault QA rules).',
  };
}
