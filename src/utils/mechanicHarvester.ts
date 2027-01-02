/**
 * License-Quarantined Mechanic Harvester & Two-Step Clean-Room Synthesizer.
 *
 * Step 1 (Study & Distill): Strictly filters file extensions and byte sizes, tags
 * the source license, and strips raw source code from GPL-3.0 / proprietary study
 * inputs into a pure, code-free MechanicSpec.
 *
 * Step 2 (Clean-Room Build): Vibe Coding bots read ONLY the distilled concept,
 * math/architecture notes, and target internal engine — never raw GPL code — to
 * produce fresh commercial-safe packets and assets inside ULTRON-OS.
 */

import {
  InternalEngineId,
  MechanicSpec,
  ResearchFile,
  SourceLicenseTag,
  VibeBotPacket,
  VibeCoderBot,
  VibePacketTemplateKind,
} from '../types/os';

export const ALLOWED_SOURCE_EXTENSIONS = [
  '.md',
  '.txt',
  '.gd',
  '.gdshader',
  '.rs',
  '.cpp',
  '.h',
  '.ts',
  '.js',
  '.html',
  '.json',
] as const;

export const MAX_HARVEST_BYTES = 256 * 1024; // 256 KB strict text-only cap

export interface LicenseMeta {
  id: SourceLicenseTag;
  label: string;
  shortLabel: string;
  commercialSafe: boolean;
  description: string;
}

export const LICENSE_META: Record<SourceLicenseTag, LicenseMeta> = {
  MIT: {
    id: 'MIT',
    label: 'MIT (Commercial Safe)',
    shortLabel: 'MIT SAFE',
    commercialSafe: true,
    description: 'Permissive license. Safe to adapt patterns and sell commercial outputs.',
  },
  APACHE_2: {
    id: 'APACHE_2',
    label: 'Apache-2.0 (Commercial Safe)',
    shortLabel: 'APACHE SAFE',
    commercialSafe: true,
    description: 'Permissive license with patent grant. Safe for commercial builds.',
  },
  GPL_3_STUDY: {
    id: 'GPL_3_STUDY',
    label: 'GPL-3.0 (Study Only — Firewall)',
    shortLabel: 'GPL STUDY',
    commercialSafe: false,
    description:
      'Copyleft source. Raw code is stripped in Step 1 so Step 2 writes 100% original code from math/behavior concepts only.',
  },
  PROPRIETARY_STUDY: {
    id: 'PROPRIETARY_STUDY',
    label: 'Research Study Only (Firewall)',
    shortLabel: 'STUDY ONLY',
    commercialSafe: false,
    description:
      'External market/design teardown. Raw copy and assets are stripped into original angle & structure notes.',
  },
};

export interface InternalEngineMeta {
  id: InternalEngineId;
  label: string;
  shortLabel: string;
  status: 'live' | 'staged';
  description: string;
  generatorKind?: 'game' | 'sprite' | 'loop' | 'sfx' | 'thumbnail';
  suggestedTemplate: VibePacketTemplateKind;
}

export const INTERNAL_ENGINES: Record<InternalEngineId, InternalEngineMeta> = {
  html5_canvas: {
    id: 'html5_canvas',
    label: 'HTML5 Canvas Game Engine',
    shortLabel: 'HTML5 LIVE',
    status: 'live',
    description: 'Compiles playable micro-games directly into Product Library.',
    generatorKind: 'game',
    suggestedTemplate: 'html5_game',
  },
  pixellab_sprite: {
    id: 'pixellab_sprite',
    label: 'PixelLab Sprite Sheet Engine',
    shortLabel: 'SPRITE LIVE',
    status: 'live',
    description: 'Renders 8-frame transparent sprite sheets into Product Library.',
    generatorKind: 'sprite',
    suggestedTemplate: 'sprite_pipeline',
  },
  webaudio_synth: {
    id: 'webaudio_synth',
    label: 'WebAudio Loop & SFX Synth',
    shortLabel: 'AUDIO LIVE',
    status: 'live',
    description: 'Synthesizes looping WAV stems and retro game SFX.',
    generatorKind: 'loop',
    suggestedTemplate: 'audio_bridge',
  },
  thumbnail_canvas: {
    id: 'thumbnail_canvas',
    label: '1280×720 Thumbnail Renderer',
    shortLabel: 'THUMB LIVE',
    status: 'live',
    description: 'Generates high-contrast promotional PNG visuals.',
    generatorKind: 'thumbnail',
    suggestedTemplate: 'web_widget',
  },
  godot4_gdscript: {
    id: 'godot4_gdscript',
    label: 'Godot 4.x GDScript / TSCN Scaffolder',
    shortLabel: 'GODOT SPEC',
    status: 'live',
    description: 'Outputs typed GDScript 2.0 & text-based .tscn scene packets.',
    suggestedTemplate: 'cli_script',
  },
  comfyui_bridge: {
    id: 'comfyui_bridge',
    label: 'ComfyUI Desktop LAN Bridge',
    shortLabel: 'COMFY STAGED',
    status: 'staged',
    description: 'Staged for local GPU hub (deterministic workflow JSON payloads ready).',
    suggestedTemplate: 'sprite_pipeline',
  },
};

export const INTERNAL_ENGINE_LIST: InternalEngineMeta[] = Object.values(INTERNAL_ENGINES);

export function getFileExtension(fileName: string): string {
  const clean = fileName.trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx) : '';
}

export function validateHarvestFile(fileName: string, byteSize: number): {
  ok: boolean;
  ext: string;
  error?: string;
} {
  const ext = getFileExtension(fileName);
  if (!ext || !(ALLOWED_SOURCE_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      ok: false,
      ext: ext || '(none)',
      error: `Blocked file type "${ext || 'unknown'}". Only text/code files are allowed (${ALLOWED_SOURCE_EXTENSIONS.join(', ')}).`,
    };
  }
  if (byteSize <= 0) {
    return {
      ok: false,
      ext,
      error: 'Source payload is empty.',
    };
  }
  if (byteSize > MAX_HARVEST_BYTES) {
    return {
      ok: false,
      ext,
      error: `Blocked oversized file (${(byteSize / 1024).toFixed(0)} KB). Max allowed is ${MAX_HARVEST_BYTES / 1024} KB.`,
    };
  }
  return { ok: true, ext };
}

/**
 * Strips raw code syntax, comments, copyright headers, and identifier-heavy lines
 * so Step 2 never sees raw GPL or proprietary source code.
 */
function stripRawCodeToConcept(raw: string, fallbackTitle: string): {
  concept: string;
  mathNotes: string;
} {
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ')
    .replace(/#.*$/gm, ' ')
    .replace(/gnu general public license|gpl-?3\.?0|copyright\s+\(c\)[^\n]*/gi, ' ')
    .replace(/[{}();=[\]<>|&*^%$#@!~`\\]/g, ' ')
    .replace(/\b(function|func|const|let|var|class|struct|return|import|export|include|define|void|int|float|pub|fn|impl)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const lower = `${fallbackTitle} ${stripped}`.toLowerCase();
  const mechanics: string[] = [];

  if (/shadow|light|volumetric|fog|rim|contrast|stencil/.test(lower)) {
    mechanics.push('High-contrast directional lighting, depth fog falloff, and rim separation');
  }
  if (/cell|stream|chunk|world|tile|grid|corridor|level|map/.test(lower)) {
    mechanics.push('Grid-based spatial chunk streaming with deterministic neighbor loading');
  }
  if (/sprite|anim|frame|walk|pixel|atlas|sheet/.test(lower)) {
    mechanics.push('Fixed-grid multi-frame animation cycle with explicit state transitions');
  }
  if (/audio|loop|sfx|sound|lufs|bpm|synth|music|stem/.test(lower)) {
    mechanics.push('Tempo-locked seamless loop envelope with safe peak headroom');
  }
  if (/ecs|entity|component|system|signal|state|physics|velocity|collision/.test(lower)) {
    mechanics.push('Decoupled entity-component update loop using typed event signals');
  }
  if (/thumbnail|hook|price|bundle|etsy|candle|floral|print|mockup|tag/.test(lower)) {
    mechanics.push('Clear focal hierarchy, scannable value hook, and repeatable product layout');
  }

  const concept =
    mechanics.length > 0
      ? mechanics.join('; ') + '.'
      : `Original behavioral pattern distilled from "${fallbackTitle}" with all source code removed.`;

  const mathNotes =
    mechanics.length > 0
      ? [
          'Deterministic seed-driven parameters',
          'Normalized bounds (0..1 progress, clamped delta time)',
          'Clean separation between state data and renderer output',
        ].join(' · ')
      : 'Parameterized timing, bounded state transitions, and zero copied identifiers.';

  return { concept, mathNotes };
}

export function inferTargetEngine(text: string): InternalEngineId {
  const lower = text.toLowerCase();
  if (/godot|tscn|gdscript|shadow|cell|stream|ecs|bevy|shader|3d/.test(lower)) {
    return 'godot4_gdscript';
  }
  if (/audio|loop|sfx|sound|wav|ogg|lufs|music|synth|bpm/.test(lower)) {
    return 'webaudio_synth';
  }
  if (/sprite|pixel|frame|character|tile|sheet|atlas/.test(lower)) {
    return 'pixellab_sprite';
  }
  if (/thumbnail|hook|youtube|split|reaction|banner|capsule|floral|candle|mockup/.test(lower)) {
    return 'thumbnail_canvas';
  }
  return 'html5_canvas';
}

export function distillMechanicFromSource(params: {
  seq: number;
  title: string;
  sourceOrigin: string;
  sourceFileName: string;
  rawText: string;
  licenseTag: SourceLicenseTag;
  targetEngine?: InternalEngineId;
  researchFileId?: string;
}): { spec?: MechanicSpec; error?: string } {
  const bytes = new Blob([params.rawText]).size;
  const check = validateHarvestFile(params.sourceFileName, bytes);
  if (!check.ok) {
    return { error: check.error };
  }

  const licenseMeta = LICENSE_META[params.licenseTag];
  const { concept, mathNotes } = stripRawCodeToConcept(params.rawText, params.title);
  const engineId = params.targetEngine ?? inferTargetEngine(`${params.title} ${params.rawText}`);
  const engineMeta = INTERNAL_ENGINES[engineId];

  const spec: MechanicSpec = {
    id: `mec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code: `MEC-${String(params.seq).padStart(3, '0')}`,
    title: params.title.trim() || params.sourceFileName,
    sourceOrigin: params.sourceOrigin.trim() || 'Manual Input',
    sourceFileName: params.sourceFileName.trim(),
    sourceFileExt: check.ext,
    sourceBytes: bytes,
    licenseTag: params.licenseTag,
    commercialSafe: licenseMeta.commercialSafe,
    firewallPassed: true,
    rawSourceStripped: true,
    distilledConcept: concept,
    mathNotes,
    targetEngine: engineId,
    suggestedTemplate: engineMeta.suggestedTemplate,
    researchFileId: params.researchFileId,
    status: 'distilled',
    createdAt: Date.now(),
  };

  return { spec };
}

export function distillMechanicFromResearchFile(
  file: ResearchFile,
  seq: number
): { spec?: MechanicSpec; error?: string } {
  const combined = `${file.title}. ${file.winningAngle}. Source: ${file.source}`;
  return distillMechanicFromSource({
    seq,
    title: file.title,
    sourceOrigin: `Research Lab · ${file.source}`,
    sourceFileName: `${file.id.replace(/[^a-z0-9_-]/gi, '_')}.md`,
    rawText: combined,
    licenseTag: 'PROPRIETARY_STUDY',
    researchFileId: file.id,
  });
}

function buildCleanRoomCode(spec: MechanicSpec, packetCode: string): string {
  const slug =
    spec.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32) || 'mechanic_unit';

  const firewallHeader = spec.commercialSafe
    ? `Adapted from permissive ${spec.licenseTag} spec (${spec.code})`
    : `Clean-room original built ONLY from stripped ${spec.licenseTag} concept spec (${spec.code})`;

  if (spec.targetEngine === 'godot4_gdscript') {
    const className = slug
      .split('_')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join('');
    return [
      `# Packet: ${packetCode} | Dept: factory2 (LOCKED) | Engine: Godot 4.x`,
      `# Firewall: ${firewallHeader}`,
      `# Concept: ${spec.distilledConcept}`,
      `class_name ${className}Controller`,
      `extends Node2D`,
      ``,
      `signal mechanic_updated(phase: float, active_seed: int)`,
      ``,
      `@export var deterministic_seed: int = 42042`,
      `@export var cycle_speed: float = 1.0`,
      `var _phase: float = 0.0`,
      ``,
      `func _ready() -> void:`,
      `\temit_signal("mechanic_updated", _phase, deterministic_seed)`,
      ``,
      `func _process(delta: float) -> void:`,
      `\t_phase = fmod(_phase + max(delta, 0.0) * cycle_speed, 1.0)`,
      `\temit_signal("mechanic_updated", _phase, deterministic_seed)`,
    ].join('\n');
  }

  if (spec.targetEngine === 'pixellab_sprite' || spec.targetEngine === 'comfyui_bridge') {
    return JSON.stringify(
      {
        packet: packetCode,
        department: 'factory2',
        engine: spec.targetEngine,
        commercialSafe: true,
        firewall: firewallHeader,
        title: spec.title,
        conceptSpec: spec.distilledConcept,
        mathConstraints: spec.mathNotes,
        output: { format: 'png', frames: 8, width: 512, height: 256, alpha: true },
      },
      null,
      2
    );
  }

  if (spec.targetEngine === 'webaudio_synth') {
    return JSON.stringify(
      {
        packet: packetCode,
        department: 'factory2',
        engine: 'webaudio_synth',
        commercialSafe: true,
        firewall: firewallHeader,
        title: spec.title,
        conceptSpec: spec.distilledConcept,
        audioTarget: { sampleRate: 44100, lufsTarget: -14.0, truePeakDbtp: -1.0, seamlessLoop: true },
      },
      null,
      2
    );
  }

  const safeTitle = spec.title.replace(/[<>"']/g, '');
  return [
    `<!doctype html>`,
    `<!-- Packet: ${packetCode} | Dept: factory2 | Firewall: ${firewallHeader} -->`,
    `<html><head><meta charset="utf-8"><title>${safeTitle}</title></head>`,
    `<body style="margin:0;background:#040b06;color:#22ff7a;font-family:monospace">`,
    `<canvas id="stage" width="640" height="360"></canvas>`,
    `<script>`,
    `const ctx = document.getElementById('stage').getContext('2d');`,
    `let t = 0;`,
    `function frame() {`,
    `  t += 0.03;`,
    `  ctx.fillStyle = '#040b06'; ctx.fillRect(0, 0, 640, 360);`,
    `  const x = 320 + Math.cos(t) * 180;`,
    `  const y = 180 + Math.sin(t * 2) * 70;`,
    `  ctx.fillStyle = '#22ff7a'; ctx.fillRect(x - 14, y - 14, 28, 28);`,
    `  ctx.fillText('${safeTitle} · ${packetCode} (CLEAN-ROOM)', 16, 26);`,
    `  requestAnimationFrame(frame);`,
    `}`,
    `frame();`,
    `</script></body></html>`,
  ].join('\n');
}

export function synthesizeCleanRoomPacket(params: {
  spec: MechanicSpec;
  bot: VibeCoderBot;
  seq: number;
}): VibeBotPacket {
  const code = `VBP-${String(params.seq).padStart(3, '0')}`;
  const now = Date.now();
  const firewallNote = params.spec.commercialSafe
    ? `Direct permissive pattern (${params.spec.licenseTag}) via ${params.spec.code}.`
    : `Clean-room synthesis from code-free concept spec (${params.spec.code}); raw ${params.spec.licenseTag} source excluded.`;

  return {
    id: `vbp-${now}-${Math.random().toString(36).slice(2, 6)}`,
    code,
    botId: params.bot.id,
    botName: params.bot.name,
    department: 'factory2',
    templateKind: params.spec.suggestedTemplate,
    title: `${params.spec.title} (Clean Build)`,
    verb: params.spec.targetEngine === 'godot4_gdscript' ? 'BUILD_GODOT_SPEC' : 'CLEAN_ROOM_BUILD',
    packetType:
      params.spec.targetEngine === 'webaudio_synth'
        ? 'AUDIO_STEM'
        : params.spec.targetEngine === 'pixellab_sprite' ||
            params.spec.targetEngine === 'thumbnail_canvas'
          ? 'RENDER_PACK'
          : 'CODE_BUILD',
    codeSnippet: buildCleanRoomCode(params.spec, code),
    version: 1,
    stage: 'in_house_draft',
    checksPassed: [],
    checkIssues: [],
    sourceLicense: params.spec.licenseTag,
    commercialSafe: true,
    mechanicSpecCode: params.spec.code,
    internalEngine: params.spec.targetEngine,
    firewallNote,
    createdAt: now,
    updatedAt: now,
  };
}

const MECHANICS_STORAGE_KEY = 'ultron_os_mechanic_specs_v1';

export const INITIAL_MECHANIC_SPECS: MechanicSpec[] = [
  {
    id: 'mec-seed-1',
    code: 'MEC-001',
    title: 'Modular Station Mood Lighting',
    sourceOrigin: 'id-Software/DOOM-3-BFG (neo/renderer)',
    sourceFileName: 'lighting_notes.md',
    sourceFileExt: '.md',
    sourceBytes: 1840,
    licenseTag: 'GPL_3_STUDY',
    commercialSafe: false,
    firewallPassed: true,
    rawSourceStripped: true,
    distilledConcept:
      'High-contrast directional key lighting paired with volumetric depth fog and crisp silhouette rim separation for corridor readability.',
    mathNotes: 'Normalized attenuation curve · bounded ambient floor · deterministic seed variance.',
    targetEngine: 'godot4_gdscript',
    suggestedTemplate: 'cli_script',
    status: 'distilled',
    createdAt: Date.now() - 320_000,
  },
  {
    id: 'mec-seed-2',
    code: 'MEC-002',
    title: 'Entity-Component Update Loop',
    sourceOrigin: 'bevyengine/bevy (crates/bevy_ecs)',
    sourceFileName: 'ecs_schedule.rs',
    sourceFileExt: '.rs',
    sourceBytes: 4210,
    licenseTag: 'APACHE_2',
    commercialSafe: true,
    firewallPassed: true,
    rawSourceStripped: true,
    distilledConcept:
      'Decoupled entity-component update loop using typed state transitions and predictable per-frame ordering.',
    mathNotes: 'Fixed timestep accumulation · clamped delta · zero shared mutable state.',
    targetEngine: 'html5_canvas',
    suggestedTemplate: 'html5_game',
    status: 'distilled',
    createdAt: Date.now() - 190_000,
  },
  {
    id: 'mec-seed-3',
    code: 'MEC-003',
    title: 'Grid Cell World Streaming',
    sourceOrigin: 'OpenMW/openmw (apps/openmw/mwworld)',
    sourceFileName: 'cell_streaming.cpp',
    sourceFileExt: '.cpp',
    sourceBytes: 6120,
    licenseTag: 'GPL_3_STUDY',
    commercialSafe: false,
    firewallPassed: true,
    rawSourceStripped: true,
    distilledConcept:
      'Grid-based spatial chunk streaming loading active neighbors around player coordinates and unloading distant sectors cleanly.',
    mathNotes: 'Integer cell coordinates · hysteresis unload radius · deterministic cell seeding.',
    targetEngine: 'pixellab_sprite',
    suggestedTemplate: 'sprite_pipeline',
    status: 'distilled',
    createdAt: Date.now() - 80_000,
  },
];

export function loadMechanicSpecs(): MechanicSpec[] {
  if (typeof window === 'undefined') return INITIAL_MECHANIC_SPECS;
  try {
    const raw = window.localStorage.getItem(MECHANICS_STORAGE_KEY);
    if (!raw) return INITIAL_MECHANIC_SPECS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as MechanicSpec[])
      : INITIAL_MECHANIC_SPECS;
  } catch {
    return INITIAL_MECHANIC_SPECS;
  }
}

export function saveMechanicSpecs(specs: MechanicSpec[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MECHANICS_STORAGE_KEY, JSON.stringify(specs.slice(0, 32)));
  } catch {
    // ignore storage quota errors
  }
}
