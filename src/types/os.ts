export type ViewTab =
  | 'agents'
  | 'map'
  | 'research'
  | 'factory1'
  | 'factory2'
  | 'library'
  | 'tasks'
  | 'logs';

export type RoomId =
  | 'bridge'
  | 'research'
  | 'security'
  | 'factory1'
  | 'factory2'
  | 'media'
  | 'archive';

export type AgentStatus = 'working' | 'routing' | 'idle' | 'holding';

export type DirectoryAccessMode = 'offline' | 'hybrid' | 'online';

export type PacketType =
  | 'INTEL_BRIEF'
  | 'SKU_BATCH'
  | 'RENDER_PACK'
  | 'AUDIO_STEM'
  | 'CODE_BUILD'
  | 'QA_CHECK'
  | 'COMPLIANCE_TOKEN'
  | 'DIR_MANIFEST'
  | 'ORDER_PACKET';

export type WorkerAccessKey =
  | 'etsy_orders'
  | 'youtube_thumbnails'
  | 'vibe_code_files'
  | 'media_stems'
  | 'research_intel'
  | 'qa_verify';

export interface VocabularyTerm {
  id: string;
  verb: string;
  packetType: PacketType;
  sourceRoom: RoomId;
  targetRoom: RoomId;
  directoryScope: 'offline' | 'online' | 'both';
  meaning: string;
}

export interface PacketVerificationInfo {
  status: 'pending' | 'verifying' | 'verified' | 'error';
  verifier: string;
  confidence?: number;
  notes?: string;
  checkedAt?: string;
}

export interface InfoPacket {
  id: string;
  code: string;
  packetType: PacketType;
  verb: string;
  fromRoomId: RoomId;
  toRoomId: RoomId;
  fromAgentId: string;
  fromAgentName: string;
  toAgentId: string;
  toAgentName: string;
  viaUltron: boolean;
  stage: 'to_ultron' | 'qa_review' | 'server_qa' | 'to_target';
  qaVerdict: 'pending' | 'approved' | 'revision';
  directoryChannel: 'offline' | 'online';
  orderStage?: 'to_be_fulfilled' | 'fulfilled';
  requiredAccess?: WorkerAccessKey;
  assistFromRoomId?: RoomId;
  serverVerification?: PacketVerificationInfo;
  summary: string;
  progress: number; // 0..1 within current leg
  createdAt: number;
}

export interface DirectoryConfig {
  accessMode: DirectoryAccessMode;
  offlineVaultCount: number;
  localFolderName: string | null;
  lastSyncedAt: string;
  autoPersistLibrary: boolean;
}

export interface Agent {
  id: string;
  name: string;
  roleClass: string;
  model: string;
  roomId: RoomId;
  homeRoomId: RoomId;
  assistingRoomId: RoomId | null;
  roomLabel: string;
  coreFunction: string;
  priorityRule: string;
  directive: string;
  status: AgentStatus;
  thought: string;
  progress: number;
  lv: number;
  xp: number;
  computePower: number;
  genres: string[];
  accessGrants: WorkerAccessKey[];
  directoryScope: 'offline' | 'online' | 'both';
  vocabularyTags: string[];
  x: number; // normalized 0..100 inside room
  y: number; // normalized 0..100 inside room
}

export interface LibraryItem {
  id: string;
  title: string;
  sector: string;
  agent: string;
  kind: 'png' | 'wav' | 'html' | 'text';
  createdAt: number;
  bytes: number;
  xpAwarded: number;
  dataUrl?: string;
  blob?: Blob;
  text?: string;
  note?: string;
  syncedToFolder?: boolean;
}

export interface BrainConfig {
  provider:
    | 'server-ai'
    | 'ollama'
    | 'llama'
    | 'lmstudio'
    | 'hermes'
    | 'openrouter'
    | 'groq'
    | 'deepseek'
    | 'together'
    | 'mistral'
    | 'huggingface'
    | 'anthropic'
    | 'openai'
    | 'custom';
  linkMode: 'server-ai' | 'open-source' | 'offline';
  url: string;
  model: string;
  apiKey: string;
  connected: boolean;
  serverAiAvailable: boolean;
  constantSync: boolean;
  autonomyControl: 'shared' | 'ultron-independent';
  lastPulseAt: string;
  pulseCount: number;
  statusText: string;
}

export interface Room {
  id: RoomId;
  name: string;
  subtitle: string;
  accent: 'green' | 'cyan' | 'red' | 'amber' | 'magenta' | 'yellow' | 'emerald';
  load: number;
  paused: boolean;
  power: number; // 0.25x to 3x Colony AGI power multiplier
  hasTerminal?: 'factory1' | 'factory2' | 'research';
  // Floorplan coordinates in 1000x640 viewBox
  rect: { x: number; y: number; w: number; h: number };
  description: string;
}

export interface ResearchFile {
  id: string;
  title: string;
  source: string;
  signalStrength: number;
  winningAngle: string;
  targetFactory: 'Factory 1' | 'Factory 2';
}

export interface ResearchTrack {
  id: 'compete' | 'etsy' | 'software' | 'blogs' | 'ai-news' | 'directories';
  code: string;
  label: string;
  fileCount: number;
  summary: string;
  objective: string;
  confidence: number;
  inboundYield: string;
  cadence: string;
  sources: string;
  decisionRule: string;
  files: ResearchFile[];
}

export interface PipelineStep {
  id: string;
  index: string;
  title: string;
  description: string;
  activeTag: string;
  status: 'active' | 'queued' | 'complete';
  progress: number;
}

export interface DesignCard {
  id: string;
  title: string;
  category: string;
  confidence: number;
  artworkKey:
    | 'garden-era'
    | 'coffee-cozy'
    | 'book-club'
    | 'weekend-market'
    | 'candle-problem'
    | 'candle-emails'
    | 'candle-nerve'
    | 'candle-battery'
    | 'portrait-royal'
    | 'portrait-couple'
    | 'portrait-home'
    | 'portrait-astro'
    | 'thumb-storm'
    | 'thumb-money'
    | 'thumb-dinner'
    | 'thumb-subway'
    | 'asset-tracker'
    | 'asset-sentiment'
    | 'asset-heatmap'
    | 'asset-radar';
  tags: string[];
  price: number;
  orders: number;
  mockupType: 'tshirt' | 'candle' | 'canvas' | 'thumbnail';
}

export interface EtsyStore {
  id: 'etsy1' | 'etsy2' | 'etsy3';
  code: string;
  label: string;
  revenue: number;
  orders: number;
  visits: number;
  conversionRate: number;
  prompt: string;
  steps: PipelineStep[];
  designs: DesignCard[];
}

export interface OutputChannel {
  id: 'fiverr' | 'assets' | 'affiliate' | 'software' | 'music';
  code: string;
  label: string;
  revenue: number;
  orders: number;
  subtitle: string;
  prompt: string;
  steps: PipelineStep[];
  designs: DesignCard[];
}

export type TaskStatus =
  | 'completed'
  | 'failed'
  | 'in_progress'
  | 'research_query'
  | 'research_faulted';

export interface ShiftObjective {
  id: string;
  label: string;
  sector: string;
  status: TaskStatus;
  done: boolean;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  sector: string;
  agent: string;
  message: string;
  kind: 'info' | 'revenue' | 'command' | 'warning';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'ultron' | 'system';
  sender: string;
  text: string;
  timestamp: string;
  via?: string;
  actionsTaken?: string[];
  sources?: { url: string; title?: string }[];
}

export interface UiSettings {
  animationLevel: 'full' | 'standard' | 'reduced';
  crtGrid: boolean;
  scanlines: boolean;
  tickMs: number;
}

export interface DeviceNetworkState {
  deviceOnline: boolean;
  internetAccessEnabled: boolean;
  effectiveType: string;
  downlinkMbps: number | null;
  rttMs: number | null;
  hardwareCores: number;
  lastWebQuery: string | null;
  lastWebSources: { url: string; title?: string }[];
}

export interface ColdWalletTransaction {
  id: string;
  type: 'deposit' | 'withdrawal' | 'revenue_ingress';
  amount: number;
  department: string;
  reason: string;
  status: 'approved_by_ultron' | 'pending_compliance' | 'released';
  timestamp: string;
}

export interface ColdWalletState {
  encrypted: boolean;
  passwordHash?: string;
  balanceUsd: number;
  address: string;
  transactions: ColdWalletTransaction[];
}

export interface WorkerSkillNode {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  requiredDownload?: string;
}

export interface WorkerSkillProfile {
  agentId: string;
  agentName: string;
  role: string;
  aiEngine: string;
  skills: WorkerSkillNode[];
  connectionStatus: 'connected' | 'needs_download' | 'syncing';
}

export type VibePacketBotStatus = 'idle' | 'building' | 'paused';

export type VibePacketStage =
  | 'in_house_draft'
  | 'in_house_screened'
  | 'in_house_approved'
  | 'pushed_to_qa'
  | 'sent_to_sale';

export type VibePacketTemplateKind =
  | 'html5_game'
  | 'web_widget'
  | 'sprite_pipeline'
  | 'audio_bridge'
  | 'cli_script'
  | 'api_adapter';

export interface VibeCoderBot {
  id: string;
  name: string;
  lockedDepartment: 'factory2';
  specialty: VibePacketTemplateKind;
  status: VibePacketBotStatus;
  autoMode: boolean;
  packetsBuilt: number;
  lastBuiltAt: number | null;
}

export type SourceLicenseTag = 'MIT' | 'APACHE_2' | 'GPL_3_STUDY' | 'PROPRIETARY_STUDY';

export type InternalEngineId =
  | 'html5_canvas'
  | 'pixellab_sprite'
  | 'webaudio_synth'
  | 'thumbnail_canvas'
  | 'godot4_gdscript'
  | 'comfyui_bridge';

export interface MechanicSpec {
  id: string;
  code: string;
  title: string;
  sourceOrigin: string;
  sourceFileName: string;
  sourceFileExt: string;
  sourceBytes: number;
  licenseTag: SourceLicenseTag;
  commercialSafe: boolean;
  firewallPassed: boolean;
  rawSourceStripped: boolean;
  distilledConcept: string;
  mathNotes: string;
  targetEngine: InternalEngineId;
  suggestedTemplate: VibePacketTemplateKind;
  researchFileId?: string;
  status: 'distilled' | 'synthesized';
  linkedPacketCode?: string;
  linkedLibraryTitle?: string;
  createdAt: number;
}

export interface VibeBotPacket {
  id: string;
  code: string;
  botId: string;
  botName: string;
  department: 'factory2';
  templateKind: VibePacketTemplateKind;
  title: string;
  verb: string;
  packetType: PacketType;
  codeSnippet: string;
  version: number;
  stage: VibePacketStage;
  checksPassed: string[];
  checkIssues: string[];
  screenedBy?: string;
  updatedBy?: string;
  destination?: 'ultron_qa' | 'in_house_sale';
  sourceLicense?: SourceLicenseTag;
  commercialSafe?: boolean;
  mechanicSpecCode?: string;
  internalEngine?: InternalEngineId;
  firewallNote?: string;
  createdAt: number;
  updatedAt: number;
}

export type DepartmentProfileId =
  | 'RESEARCH_LAB'
  | 'GAME_DEV'
  | 'ETSY_SHOP'
  | 'CODE_LAB'
  | 'AUDIO_STUDIO'
  | 'MARKETING';

export type DepartmentSlotId = 'research' | 'factory1' | 'factory2' | 'media';

export interface DepartmentSlotState {
  slotId: DepartmentSlotId;
  profileId: DepartmentProfileId;
  genre: string;
  subject: string;
  batchScale: number;
  locked: boolean;
  permanentLock: boolean;
  revision: number;
  seed: number;
  updatedAt: string;
}

export interface DepartmentShiftRecord {
  id: string;
  slotId: DepartmentSlotId;
  fromProfileId: DepartmentProfileId;
  toProfileId: DepartmentProfileId;
  genre: string;
  subject: string;
  batchScale: number;
  revision: number;
  timestamp: string;
}

export interface OSState {
  mode: 'autopilot' | 'manual';
  halted: boolean;
  morale: number;
  selectedAgentId: string;
  selectedRoomId: RoomId;
  activeView: ViewTab;
  activeEtsyStoreId: 'etsy1' | 'etsy2' | 'etsy3';
  activeOutputChannelId: 'fiverr' | 'assets' | 'affiliate' | 'software' | 'music';
  activeResearchTrackId: ResearchTrack['id'];
  departmentSlots: Record<DepartmentSlotId, DepartmentSlotState>;
  departmentShiftHistory: DepartmentShiftRecord[];
  brain: BrainConfig;
  deviceNet: DeviceNetworkState;
  directory: DirectoryConfig;
  coldWallet: ColdWalletState;
  workerSkills: WorkerSkillProfile[];
  vocabulary: VocabularyTerm[];
  packets: InfoPacket[];
  qaStats: {
    approved: number;
    revised: number;
    relayed: number;
  };
  uiSettings: UiSettings;
  library: LibraryItem[];
  agents: Agent[];
  rooms: Room[];
  researchTracks: ResearchTrack[];
  etsyStores: EtsyStore[];
  outputChannels: OutputChannel[];
  objectives: ShiftObjective[];
  taskAutoPrune?: boolean;
  vibeBots: VibeCoderBot[];
  vibePackets: VibeBotPacket[];
  mechanicSpecs: MechanicSpec[];
  logs: LogEntry[];
  chatMessages: ChatMessage[];
}
