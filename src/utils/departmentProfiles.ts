import {
  DepartmentProfileId,
  DepartmentShiftRecord,
  DepartmentSlotId,
  DepartmentSlotState,
} from '../types/os';

export interface DepartmentProfileMeta {
  id: DepartmentProfileId;
  shortLabel: string;
  label: string;
  accent: 'green' | 'cyan' | 'amber' | 'magenta' | 'yellow' | 'emerald';
  fixed: boolean;
  defaultGenre: string;
  defaultSubject: string;
  genrePresets: string[];
  defaultBatchScale: number;
  maxBatchScale: number;
  outputSpec: string;
  audioSpec: string;
  workflowLabel: string;
  agents: string[];
  seedOffset: number;
  roomSubtitle: string;
  description: string;
}

export const DEPARTMENT_PROFILES: Record<DepartmentProfileId, DepartmentProfileMeta> = {
  RESEARCH_LAB: {
    id: 'RESEARCH_LAB',
    shortLabel: 'RESEARCH',
    label: 'Research Lab',
    accent: 'cyan',
    fixed: true,
    defaultGenre: 'competitor_and_docs',
    defaultSubject: 'market_signal_distillation',
    genrePresets: ['competitor_and_docs', 'shader_benchmarks', 'etsy_bestsellers'],
    defaultBatchScale: 2,
    maxBatchScale: 16,
    outputSpec: 'Knowledge Cards · MD / JSON',
    audioSpec: 'Audio Off',
    workflowLabel: 'Offline RAG & Web Grounding',
    agents: ['NOVA', 'VECTOR', 'ATLAS'],
    seedOffset: 600_000,
    roomSubtitle: 'Fixed · Competitor Intel & Scraping',
    description: 'Permanently anchored research bay. Feeds verified signals to other departments and never shifts out.',
  },
  GAME_DEV: {
    id: 'GAME_DEV',
    shortLabel: 'GAME DEV',
    label: 'Game Dev Factory',
    accent: 'green',
    fixed: false,
    defaultGenre: 'dark_sci_fi_roguelite',
    defaultSubject: 'modular_station_corridor',
    genrePresets: ['dark_sci_fi_roguelite', 'cozy_pixel_farm', 'retro_arena_shooter'],
    defaultBatchScale: 4,
    maxBatchScale: 64,
    outputSpec: '1024×1024 POT RGBA · PNG / GLB',
    audioSpec: 'SFX · 44.1 kHz Mono · -16 LUFS',
    workflowLabel: 'Godot 4.x Asset & Scene Spec',
    agents: ['WorldBuilder', 'SpriteSmith', 'MeshForge'],
    seedOffset: 100_000,
    roomSubtitle: 'Game Dev · Godot 4 POT & GLB',
    description: 'Power-of-two textures, sprite sheets, modular .tscn scaffolds, and 3D prop specs for Godot 4.',
  },
  ETSY_SHOP: {
    id: 'ETSY_SHOP',
    shortLabel: 'ETSY SHOP',
    label: 'Etsy Print & Merch',
    accent: 'amber',
    fixed: false,
    defaultGenre: 'retro_botanical_apparel',
    defaultSubject: 'oversized_floral_tee',
    genrePresets: ['retro_botanical_apparel', 'office_humor_candle', 'custom_pet_portrait'],
    defaultBatchScale: 6,
    maxBatchScale: 64,
    outputSpec: '4500×5400 RGBA · 300 DPI PNG',
    audioSpec: 'Audio Off',
    workflowLabel: 'Printify DTG Print Pipeline',
    agents: ['MerchArchitect', 'TrendParser'],
    seedOffset: 200_000,
    roomSubtitle: 'Etsy · 4500×5400 300-DPI Merch',
    description: 'Printify-ready transparent artwork, SEO listing tags, candle labels, and merch mockup specs.',
  },
  CODE_LAB: {
    id: 'CODE_LAB',
    shortLabel: 'CODE LAB',
    label: 'Code Lab & Packets',
    accent: 'magenta',
    fixed: false,
    defaultGenre: 'python_automation_toolkit',
    defaultSubject: 'offline_asset_batch_cli',
    genrePresets: ['python_automation_toolkit', 'html5_arcade_demo', 'godot_gdscript_pack'],
    defaultBatchScale: 3,
    maxBatchScale: 32,
    outputSpec: 'Code Packets · PY / GD / HTML',
    audioSpec: 'UI Click · -20 LUFS WAV',
    workflowLabel: 'Local Packet & AST Screening',
    agents: ['ArchitectBot', 'QASentinel'],
    seedOffset: 300_000,
    roomSubtitle: 'Code Lab · Typed Scripts & Packets',
    description: 'Modular code templates, offline bots, HTML5 prototypes, and screened automation packets.',
  },
  AUDIO_STUDIO: {
    id: 'AUDIO_STUDIO',
    shortLabel: 'AUDIO',
    label: 'Audio & Foley Studio',
    accent: 'yellow',
    fixed: false,
    defaultGenre: 'ambient_industrial_synth',
    defaultSubject: 'derelict_airlock_atmosphere',
    genrePresets: ['ambient_industrial_synth', 'chiptune_boss_loop', 'retro_ui_sfx_pack'],
    defaultBatchScale: 4,
    maxBatchScale: 32,
    outputSpec: 'Seamless Loop · 48 kHz OGG / WAV',
    audioSpec: 'Stems · Stereo · -14 LUFS',
    workflowLabel: 'LUFS Normalization & Loop Slicer',
    agents: ['FoleySynth', 'LoopWeaver'],
    seedOffset: 400_000,
    roomSubtitle: 'Audio · WAV/OGG Stems (-14 LUFS)',
    description: 'Loopable ambient music stems and dry game SFX normalized with clean zero-crossing loops.',
  },
  MARKETING: {
    id: 'MARKETING',
    shortLabel: 'MARKETING',
    label: 'Marketing & Promo',
    accent: 'emerald',
    fixed: false,
    defaultGenre: 'high_contrast_indie_launch',
    defaultSubject: 'trailer_key_art_thumbnail',
    genrePresets: ['high_contrast_indie_launch', 'youtube_reaction_split', 'steam_capsule_pack'],
    defaultBatchScale: 5,
    maxBatchScale: 48,
    outputSpec: '1920×1080 16:9 · RGB PNG / WebP',
    audioSpec: 'Stinger · 4s Stereo · -14 LUFS',
    workflowLabel: '16:9 Thumbnail & Store Packager',
    agents: ['ClickFrame', 'TrendParser'],
    seedOffset: 500_000,
    roomSubtitle: 'Marketing · 16:9 Promo & Capsules',
    description: 'Click-ready 16:9 thumbnails, storefront capsules, and launch copy specs tuned for mobile screens.',
  },
};

export const DEPARTMENT_PROFILE_LIST: DepartmentProfileMeta[] = [
  DEPARTMENT_PROFILES.GAME_DEV,
  DEPARTMENT_PROFILES.ETSY_SHOP,
  DEPARTMENT_PROFILES.CODE_LAB,
  DEPARTMENT_PROFILES.AUDIO_STUDIO,
  DEPARTMENT_PROFILES.MARKETING,
  DEPARTMENT_PROFILES.RESEARCH_LAB,
];

export const SHIFTABLE_PROFILE_IDS: DepartmentProfileId[] = [
  'GAME_DEV',
  'ETSY_SHOP',
  'CODE_LAB',
  'AUDIO_STUDIO',
  'MARKETING',
];

export const DEPARTMENT_SLOT_META: Record<
  DepartmentSlotId,
  { id: DepartmentSlotId; name: string; shortName: string; permanentLock: boolean }
> = {
  research: { id: 'research', name: 'Research Lab', shortName: 'RESEARCH', permanentLock: true },
  factory1: { id: 'factory1', name: 'Factory 1 Bay', shortName: 'FACTORY 1', permanentLock: false },
  factory2: { id: 'factory2', name: 'Lab Bay (Factory 2)', shortName: 'FACTORY 2', permanentLock: false },
  media: { id: 'media', name: 'Media & Audio Bay', shortName: 'MEDIA', permanentLock: false },
};

export const DEPARTMENT_SLOT_ORDER: DepartmentSlotId[] = [
  'research',
  'factory1',
  'factory2',
  'media',
];

const SLOTS_STORAGE_KEY = 'ultron_os_dept_slots_v1';
const HISTORY_STORAGE_KEY = 'ultron_os_dept_history_v1';

export function computeSlotSeed(
  profileId: DepartmentProfileId,
  genre: string,
  subject: string,
  seedOffset: number
): number {
  const input = `${profileId}|${genre.trim().toLowerCase()}|${subject.trim().toLowerCase()}|${seedOffset}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 900_000_000) + seedOffset;
}

function makeDefaultSlot(
  slotId: DepartmentSlotId,
  profileId: DepartmentProfileId,
  locked: boolean
): DepartmentSlotState {
  const meta = DEPARTMENT_PROFILES[profileId];
  return {
    slotId,
    profileId,
    genre: meta.defaultGenre,
    subject: meta.defaultSubject,
    batchScale: meta.defaultBatchScale,
    locked,
    permanentLock: DEPARTMENT_SLOT_META[slotId].permanentLock,
    revision: 1,
    seed: computeSlotSeed(profileId, meta.defaultGenre, meta.defaultSubject, meta.seedOffset),
    updatedAt: 'BOOT',
  };
}

export function createDefaultDepartmentSlots(): Record<DepartmentSlotId, DepartmentSlotState> {
  return {
    research: makeDefaultSlot('research', 'RESEARCH_LAB', true),
    factory1: makeDefaultSlot('factory1', 'ETSY_SHOP', false),
    factory2: makeDefaultSlot('factory2', 'CODE_LAB', false),
    media: makeDefaultSlot('media', 'AUDIO_STUDIO', false),
  };
}

export function loadDepartmentSlots(): Record<DepartmentSlotId, DepartmentSlotState> {
  const defaults = createDefaultDepartmentSlots();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(SLOTS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<DepartmentSlotId, DepartmentSlotState>>;
    const merged: Record<DepartmentSlotId, DepartmentSlotState> = { ...defaults };
    for (const slotId of DEPARTMENT_SLOT_ORDER) {
      if (slotId === 'research') {
        merged.research = defaults.research;
        continue;
      }
      const saved = parsed[slotId];
      if (!saved || !DEPARTMENT_PROFILES[saved.profileId] || DEPARTMENT_PROFILES[saved.profileId].fixed) {
        continue;
      }
      merged[slotId] = {
        ...saved,
        slotId,
        permanentLock: false,
      };
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function saveDepartmentSlots(slots: Record<DepartmentSlotId, DepartmentSlotState>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SLOTS_STORAGE_KEY, JSON.stringify(slots));
  } catch {
    // ignore storage quota errors
  }
}

export function loadDepartmentShiftHistory(): DepartmentShiftRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed.slice(0, 12) as DepartmentShiftRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveDepartmentShiftHistory(history: DepartmentShiftRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 12)));
  } catch {
    // ignore storage quota errors
  }
}

export function applySingleBayShift(
  slots: Record<DepartmentSlotId, DepartmentSlotState>,
  slotId: DepartmentSlotId,
  nextProfileId: DepartmentProfileId,
  overrides: { genre?: string; subject?: string; batchScale?: number },
  timestamp: string
): {
  nextSlots: Record<DepartmentSlotId, DepartmentSlotState>;
  record: DepartmentShiftRecord | null;
  error?: string;
} {
  const current = slots[slotId];
  if (!current) {
    return { nextSlots: slots, record: null, error: 'Unknown bay selected.' };
  }
  if (current.permanentLock || current.locked) {
    return {
      nextSlots: slots,
      record: null,
      error: `${DEPARTMENT_SLOT_META[slotId].name} is locked and cannot be shifted.`,
    };
  }
  const targetMeta = DEPARTMENT_PROFILES[nextProfileId];
  if (!targetMeta || targetMeta.fixed) {
    return {
      nextSlots: slots,
      record: null,
      error: `${targetMeta?.label ?? nextProfileId} is a fixed department and cannot be reassigned.`,
    };
  }

  const genre = (overrides.genre?.trim() || targetMeta.defaultGenre).slice(0, 64);
  const subject = (overrides.subject?.trim() || targetMeta.defaultSubject).slice(0, 96);
  const batchScale = Math.max(
    1,
    Math.min(overrides.batchScale ?? targetMeta.defaultBatchScale, targetMeta.maxBatchScale)
  );
  const nextSlot: DepartmentSlotState = {
    ...current,
    profileId: nextProfileId,
    genre,
    subject,
    batchScale,
    revision: current.revision + 1,
    seed: computeSlotSeed(nextProfileId, genre, subject, targetMeta.seedOffset),
    updatedAt: timestamp,
  };

  const record: DepartmentShiftRecord = {
    id: `dshift-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    slotId,
    fromProfileId: current.profileId,
    toProfileId: nextProfileId,
    genre,
    subject,
    batchScale,
    revision: nextSlot.revision,
    timestamp,
  };

  return {
    nextSlots: {
      ...slots,
      [slotId]: nextSlot,
    },
    record,
  };
}
