/**
 * Local Deterministic Packet-Programmer Bot Engine.
 *
 * Strictly locked to the Vibe Coding department (`factory2`).
 * Bots generate structured code/template packets offline with zero AI server calls.
 * Vibe Coding agents screen, edit/update, and approve packets in-house,
 * then push them to Ultron QA or directly into Production & Sale (Product Library).
 */

import {
  PacketType,
  VibeBotPacket,
  VibeCoderBot,
  VibePacketTemplateKind,
} from '../types/os';

export const VIBE_TEMPLATE_META: Record<
  VibePacketTemplateKind,
  {
    label: string;
    short: string;
    verb: string;
    packetType: PacketType;
    ext: 'html' | 'text';
    sampleTitles: string[];
  }
> = {
  html5_game: {
    label: 'HTML5 Arcade Micro-Game',
    short: 'HTML5',
    verb: 'COMPILE_GAME_PACK',
    packetType: 'CODE_BUILD',
    ext: 'html',
    sampleTitles: ['Neon Runner Micro-Kit', 'Orbit Dodge Arcade', 'Pulse Brick Breaker'],
  },
  web_widget: {
    label: 'Embeddable UI Widget',
    short: 'WIDGET',
    verb: 'BUILD_VIBE_WIDGET',
    packetType: 'CODE_BUILD',
    ext: 'html',
    sampleTitles: ['Pricing Tier Toggle Card', 'Live Countdown Banner', 'Creator Bio Link Deck'],
  },
  sprite_pipeline: {
    label: 'Sprite Sheet Packager',
    short: 'SPRITE',
    verb: 'STAGE_SPRITE_PIPELINE',
    packetType: 'RENDER_PACK',
    ext: 'text',
    sampleTitles: ['8-Frame Hero Walk Spec', 'Tilemap Atlas Builder', 'Icon Sheet Manifest'],
  },
  audio_bridge: {
    label: 'Audio Stem Cue Adapter',
    short: 'AUDIO',
    verb: 'STAGE_AUDIO_BRIDGE',
    packetType: 'AUDIO_STEM',
    ext: 'text',
    sampleTitles: ['SFX Trigger Cue Map', 'Seamless Loop Envelope', 'Voice Byte Bus Config'],
  },
  cli_script: {
    label: 'Batch Build Script',
    short: 'SCRIPT',
    verb: 'BUILD_VIBE_SCRIPT',
    packetType: 'CODE_BUILD',
    ext: 'text',
    sampleTitles: ['Bundle Minifier Routine', 'Asset Hash Verifier', 'Release ZIP Checklist'],
  },
  api_adapter: {
    label: 'Storefront Listing Adapter',
    short: 'ADAPTER',
    verb: 'BUILD_SALE_ADAPTER',
    packetType: 'ORDER_PACKET',
    ext: 'text',
    sampleTitles: ['Digital Download Packager', 'License Key Formatter', 'Bundle Metadata Schema'],
  },
};

export const DEFAULT_VIBE_BOTS: VibeCoderBot[] = [
  {
    id: 'vibe-bot-01',
    name: 'VIBE-BOT-01',
    lockedDepartment: 'factory2',
    specialty: 'html5_game',
    status: 'idle',
    autoMode: false,
    packetsBuilt: 1,
    lastBuiltAt: Date.now() - 180000,
  },
  {
    id: 'vibe-bot-02',
    name: 'VIBE-BOT-02',
    lockedDepartment: 'factory2',
    specialty: 'sprite_pipeline',
    status: 'idle',
    autoMode: false,
    packetsBuilt: 1,
    lastBuiltAt: Date.now() - 95000,
  },
  {
    id: 'vibe-bot-03',
    name: 'VIBE-BOT-03',
    lockedDepartment: 'factory2',
    specialty: 'api_adapter',
    status: 'idle',
    autoMode: false,
    packetsBuilt: 0,
    lastBuiltAt: null,
  },
];

function buildTemplateCode(kind: VibePacketTemplateKind, code: string, title: string): string {
  const safeTitle = title.replace(/[<>"']/g, '').trim() || 'Vibe Template';
  switch (kind) {
    case 'html5_game':
      return [
        `<!doctype html>`,
        `<!-- Packet: ${code} | Dept: factory2 (LOCKED) | Title: ${safeTitle} -->`,
        `<html><head><meta charset="utf-8"><title>${safeTitle}</title></head>`,
        `<body style="margin:0;background:#040a06;color:#22ff7a;font-family:monospace">`,
        `<canvas id="c" width="640" height="360"></canvas>`,
        `<script>`,
        `const ctx = document.getElementById('c').getContext('2d');`,
        `let x = 40, dir = 3, score = 0;`,
        `function tick() {`,
        `  ctx.fillStyle = '#040a06'; ctx.fillRect(0, 0, 640, 360);`,
        `  x += dir; if (x > 600 || x < 20) { dir *= -1; score += 1; }`,
        `  ctx.fillStyle = '#22ff7a'; ctx.fillRect(x, 160, 28, 28);`,
        `  ctx.fillText('${safeTitle} | SCORE: ' + score, 16, 28);`,
        `  requestAnimationFrame(tick);`,
        `}`,
        `tick();`,
        `</script></body></html>`,
      ].join('\n');

    case 'web_widget':
      return [
        `<!-- Packet: ${code} | Dept: factory2 (LOCKED) | Widget: ${safeTitle} -->`,
        `<section class="vibe-widget" style="background:#06120a;border:1px solid #22ff7a;padding:16px;color:#d8fbe4;font-family:sans-serif">`,
        `  <h3 style="margin:0 0 8px">${safeTitle}</h3>`,
        `  <p style="margin:0 0 12px;opacity:.85">Ready-to-embed component generated locally by Vibe Coding Bot.</p>`,
        `  <button type="button" onclick="this.textContent='Activated!'">Launch Widget</button>`,
        `</section>`,
      ].join('\n');

    case 'sprite_pipeline':
      return JSON.stringify(
        {
          packet: code,
          department: 'factory2',
          title: safeTitle,
          sheet: { frames: 8, frameWidth: 64, frameHeight: 64, format: 'png' },
          clips: { idle: [0, 1], run: [2, 3, 4, 5], action: [6, 7] },
          saleReady: true,
        },
        null,
        2
      );

    case 'audio_bridge':
      return JSON.stringify(
        {
          packet: code,
          department: 'factory2',
          title: safeTitle,
          sampleRate: 44100,
          channels: 1,
          cues: [
            { id: 'trigger_start', gain: 0.85, pitchHz: 440, decayMs: 180 },
            { id: 'trigger_hit', gain: 0.9, pitchHz: 180, decayMs: 240 },
          ],
          loopSeamless: true,
        },
        null,
        2
      );

    case 'cli_script':
      return [
        `// Packet: ${code} | Dept: factory2 (LOCKED) | Script: ${safeTitle}`,
        `export function verifyPacketBundle(files: { name: string; bytes: number }[]) {`,
        `  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);`,
        `  const valid = files.length > 0 && files.every((f) => f.bytes > 0);`,
        `  return { valid, fileCount: files.length, totalBytes };`,
        `}`,
      ].join('\n');

    case 'api_adapter':
      return JSON.stringify(
        {
          packet: code,
          department: 'factory2',
          listingTitle: safeTitle,
          skuType: 'digital_code_pack',
          license: 'commercial_single_buyer',
          fulfillment: 'instant_local_download',
          qaGate: 'in_house_or_ultron_qa',
          priceUsd: 19,
        },
        null,
        2
      );
  }
}

export function generateVibeBotPacket(params: {
  bot: VibeCoderBot;
  seq: number;
  templateKind?: VibePacketTemplateKind;
  customTitle?: string;
}): VibeBotPacket {
  const kind = params.templateKind ?? params.bot.specialty;
  const meta = VIBE_TEMPLATE_META[kind];
  const code = `VBP-${String(params.seq).padStart(3, '0')}`;
  const defaultTitle = meta.sampleTitles[params.seq % meta.sampleTitles.length];
  const title = params.customTitle?.trim() || `${defaultTitle} #${params.seq}`;
  const now = Date.now();

  return {
    id: `vbp-${now}-${Math.random().toString(36).slice(2, 6)}`,
    code,
    botId: params.bot.id,
    botName: params.bot.name,
    department: 'factory2',
    templateKind: kind,
    title,
    verb: meta.verb,
    packetType: meta.packetType,
    codeSnippet: buildTemplateCode(kind, code, title),
    version: 1,
    stage: 'in_house_draft',
    checksPassed: [],
    checkIssues: [],
    createdAt: now,
    updatedAt: now,
  };
}

/** Deterministic in-house safety, syntax, and department-lock screener. */
export function screenVibePacketInHouse(
  packet: VibeBotPacket,
  reviewerName: string
): VibeBotPacket {
  const passed: string[] = [];
  const issues: string[] = [];
  const body = packet.codeSnippet || '';

  if (packet.department === 'factory2') {
    passed.push('Dept Lock (factory2)');
  } else {
    issues.push('Packet escaped Vibe Coding lock.');
  }

  if (packet.title.trim().length >= 4 && body.trim().length >= 60) {
    passed.push('Payload Complete');
  } else {
    issues.push('Title or code template is too short for release.');
  }

  // Balanced delimiter sanity check for JS/JSON/HTML payloads
  const opens = (body.match(/\{/g) ?? []).length;
  const closes = (body.match(/\}/g) ?? []).length;
  const pOpens = (body.match(/\(/g) ?? []).length;
  const pCloses = (body.match(/\)/g) ?? []).length;
  if (opens === closes && pOpens === pCloses) {
    passed.push('Syntax Balance');
  } else {
    issues.push('Unbalanced braces or parentheses detected in code payload.');
  }

  // Basic safety scan (no eval, Function constructor, or obvious hardcoded API secret)
  const hasUnsafePattern =
    /\beval\s*\(|\bnew\s+Function\b|sk-[a-zA-Z0-9]{16,}|AIza[a-zA-Z0-9_-]{20,}/.test(body);
  if (!hasUnsafePattern) {
    passed.push('Security Scan');
  } else {
    issues.push('Unsafe dynamic execution or hardcoded key pattern detected.');
  }

  // License firewall check (blocks leaked GPL/copyleft headers from entering commercial packets)
  const hasCopyleftLeak =
    /GNU GENERAL PUBLIC LICENSE|GPL-?3\.0|id Software.*copyright|All rights reserved/i.test(body);
  if (!hasCopyleftLeak && packet.commercialSafe !== false) {
    passed.push('License Firewall');
  } else {
    issues.push('Copyleft/GPL header or non-commercial tag detected — rewrite cleanly.');
  }

  return {
    ...packet,
    stage: issues.length === 0 ? 'in_house_screened' : 'in_house_draft',
    checksPassed: passed,
    checkIssues: issues,
    screenedBy: reviewerName,
    updatedAt: Date.now(),
  };
}

export const INITIAL_VIBE_PACKETS: VibeBotPacket[] = (() => {
  const p1 = generateVibeBotPacket({
    bot: DEFAULT_VIBE_BOTS[0],
    seq: 101,
    templateKind: 'html5_game',
    customTitle: 'Neon Pulse Dodge Micro-Game',
  });
  const p2 = screenVibePacketInHouse(
    generateVibeBotPacket({
      bot: DEFAULT_VIBE_BOTS[1],
      seq: 102,
      templateKind: 'sprite_pipeline',
      customTitle: 'PixelLab 8-Frame Hero Sheet Spec',
    }),
    'CIPHER'
  );
  return [p2, p1];
})();
