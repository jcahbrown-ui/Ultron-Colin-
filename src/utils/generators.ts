// Procedural & local-first production engines ported from Colony AGI v7.6

export interface GeneratedAssetResult {
  dataUrl: string;
  blob: Blob;
  bytes: number;
}

export interface GeneratedAudioResult {
  url: string;
  blob: Blob;
  bytes: number;
}

export function hashStr(s: string): number {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export function seededRng(s: string): () => number {
  let a = hashStr(String(s));
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function makePalette(r: () => number, hueOverride?: number): string[] {
  const h = hueOverride != null ? (hueOverride + (r() - 0.5) * 30 + 360) % 360 : r() * 360;
  return [
    `hsl(${h},70%,28%)`,
    `hsl(${h},70%,48%)`,
    `hsl(${(h + 40) % 360},80%,65%)`,
    `hsl(${h},30%,10%)`,
  ];
}

function buildSpriteGrid(
  r: () => number,
  t: 'creature' | 'item' | 'tile' | 'hero' | 'enemy' | 'prop' | 'ui'
): number[][] {
  const g: number[][] = Array.from({ length: 16 }, () => Array(16).fill(0));
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (t === 'tile') {
        const v = r();
        g[y][x] = v < 0.1 ? 3 : v < 0.45 ? 2 : 1;
      } else if (t === 'item') {
        if (Math.abs(x - 7.5) + Math.abs(y - 7.5) < 6 + r() * 1.5) {
          g[y][x] = x + y < 14 ? 3 : x + y < 17 ? 2 : 1;
        }
      } else if (x < 8 && r() < 1.1 - 1.1 * Math.hypot((7.5 - x) / 7, (y - 7.5) / 7.5)) {
        g[y][x] = g[y][15 - x] = y < 6 ? 3 : r() < 0.5 ? 2 : 1;
      }
    }
  }
  if (t === 'creature' || t === 'hero' || t === 'enemy') {
    [5, 10].forEach((x) => {
      if (g[6][x]) g[6][x] = 4;
    });
  }
  if (t !== 'tile') {
    const o = g.map((a) => [...a]);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (
          !g[y][x] &&
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([a, b]) => g[y + b] && g[y + b][x + a])
        ) {
          o[y][x] = 4;
        }
      }
    }
    return o;
  }
  return g;
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  g: number[][],
  p: string[],
  ox: number,
  oy: number,
  s: number
) {
  g.forEach((row, j) =>
    row.forEach((v, i) => {
      if (v) {
        ctx.fillStyle = p[v - 1];
        ctx.fillRect(ox + i * s, oy + j * s, s, s);
      }
    })
  );
}

export function generateAgentAvatar(seedName: string, isHero = true): string {
  const r = seededRng('crew' + seedName);
  const p = makePalette(r);
  const c = makeCanvas(48, 48);
  const ctx = c.getContext('2d');
  if (ctx) {
    drawGrid(ctx, buildSpriteGrid(r, isHero ? 'hero' : 'creature'), p, 0, 0, 3);
  }
  return c.toDataURL('image/png');
}

export async function generateSpriteSheet(
  brief: string,
  spriteType: 'creature' | 'item' | 'tile' | 'hero' | 'enemy' | 'prop' | 'ui' = 'creature'
): Promise<GeneratedAssetResult> {
  const r = seededRng(brief + spriteType + Date.now().toString().slice(-4));
  const p = makePalette(r);
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#06110a';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 8; i++) {
    drawGrid(ctx, buildSpriteGrid(r, spriteType), p, (i % 4) * 128, (i >> 2) * 128, 8);
  }
  const dataUrl = c.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve) =>
    c.toBlob((b) => resolve(b ?? new Blob()), 'image/png')
  );
  return { dataUrl, blob, bytes: blob.size };
}

export async function generateThumbnailPng(
  headline: string,
  seed: string,
  style: 'neon' | 'fire' | 'ice' | 'pastel' | 'cyber' | 'forest' = 'neon'
): Promise<GeneratedAssetResult> {
  const c = makeCanvas(1280, 720);
  const x = c.getContext('2d')!;
  const r = seededRng(seed + 'thumb');
  const h = r() * 360;
  const st =
    {
      neon: [h, (h + 160) % 360],
      fire: [10, 45],
      ice: [190, 230],
      pastel: [320, 40],
      cyber: [180, 300],
      forest: [100, 140],
    }[style] || [h, (h + 160) % 360];

  const g = x.createLinearGradient(0, 0, 1280, 720);
  g.addColorStop(0, `hsl(${st[0]},80%,18%)`);
  g.addColorStop(1, `hsl(${st[1]},85%,45%)`);
  x.fillStyle = g;
  x.fillRect(0, 0, 1280, 720);

  x.save();
  x.translate(960, 360);
  for (let i = 0; i < 18; i++) {
    x.rotate(Math.PI / 9);
    x.fillStyle = `hsla(${st[1]},90%,70%,.12)`;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(900, -60);
    x.lineTo(900, 60);
    x.fill();
  }
  x.restore();

  const hr = seededRng(seed + 'hero');
  drawGrid(x, buildSpriteGrid(hr, 'creature'), makePalette(hr, st[1]), 740, 120, 30);

  const upper = headline.toUpperCase();
  const wrap = (maxW: number) => {
    const lines: string[] = [];
    let l = '';
    upper.split(' ').forEach((w) => {
      const n = l ? l + ' ' + w : w;
      if (x.measureText(n).width > maxW && l) {
        lines.push(l);
        l = w;
      } else {
        l = n;
      }
    });
    lines.push(l);
    return lines;
  };

  let fs = 160;
  let lines: string[] = [upper];
  for (; fs > 50; fs -= 10) {
    x.font = `900 ${fs}px Impact,"Arial Black",sans-serif`;
    lines = wrap(660);
    if (lines.length * fs <= 600 && lines.every((s) => x.measureText(s).width <= 680)) break;
  }

  x.lineJoin = 'round';
  x.lineWidth = fs / 6;
  x.strokeStyle = '#000';
  let y = 360 - lines.length * fs * 0.46 + fs * 0.8;
  lines.forEach((s, i) => {
    x.strokeText(s, 40, y);
    x.fillStyle = i % 2 ? '#ffe600' : '#fff';
    x.fillText(s, 40, y);
    y += fs * 0.95;
  });

  const dataUrl = c.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve) =>
    c.toBlob((b) => resolve(b ?? new Blob()), 'image/png')
  );
  return { dataUrl, blob, bytes: blob.size };
}

function encodeWav(sampleRate: number, d: Float32Array): Blob {
  const n = d.length;
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  w(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  w(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  }
  return new Blob([v], { type: 'audio/wav' });
}

export async function generateAudioLoop(
  seed: string,
  mood: 'happy' | 'dark' | 'mystic' | 'epic' | 'chill' | 'tense' = 'epic',
  bpm = 115
): Promise<GeneratedAudioResult> {
  const r = seededRng(seed + 'music');
  const sr = 22050;
  const beat = 60 / Math.max(70, Math.min(170, bpm));
  const bars = 4;
  const dur = bars * 4 * beat;
  const oc = new OfflineAudioContext(1, Math.ceil(sr * dur), sr);
  const scales: Record<string, number[]> = {
    happy: [0, 2, 4, 5, 7, 9, 11],
    dark: [0, 2, 3, 5, 7, 8, 10],
    mystic: [0, 2, 3, 5, 7, 9, 10],
    epic: [0, 2, 4, 7, 9, 11, 14],
    chill: [0, 2, 3, 5, 7, 9, 10],
    tense: [0, 1, 3, 5, 6, 8, 10],
  };
  const sc = scales[mood] || scales.happy;
  const root = [110, 98, 123.47, 130.81][Math.floor(r() * 4)];
  const freq = (d: number) => root * 2 ** ((sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)) / 12);

  const note = (t: number, l: number, fr: number, type: OscillatorType, v: number) => {
    const o = oc.createOscillator();
    const g = oc.createGain();
    o.type = type;
    o.frequency.value = fr;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + l);
    o.connect(g);
    g.connect(oc.destination);
    o.start(t);
    o.stop(t + l);
  };

  const nb = oc.createBuffer(1, sr * 0.05, sr);
  const nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;

  const prog = [0, 5, 3, 4];
  let m = 9;
  for (let b = 0; b < bars; b++) {
    const d = prog[b % 4];
    const t0 = b * 4 * beat;
    for (let q = 0; q < 4; q++) {
      const t = t0 + q * beat;
      note(t, beat * 0.9, freq(d), 'triangle', 0.28);
      if (q % 2 === 0) {
        const o = oc.createOscillator();
        const g = oc.createGain();
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
        g.gain.setValueAtTime(0.45, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        o.connect(g);
        g.connect(oc.destination);
        o.start(t);
        o.stop(t + 0.16);
      }
      const h = oc.createBufferSource();
      const hg = oc.createGain();
      h.buffer = nb;
      hg.gain.setValueAtTime(0.06, t + beat / 2);
      hg.gain.exponentialRampToValueAtTime(0.001, t + beat / 2 + 0.04);
      h.connect(hg);
      hg.connect(oc.destination);
      h.start(t + beat / 2);

      for (let e = 0; e < 2; e++) {
        m = Math.max(7, Math.min(16, m + [-2, -1, 0, 1, 2][Math.floor(r() * 5)]));
        if (r() > 0.2) note(t + (e * beat) / 2, beat * 0.45, freq(m + d), 'square', 0.1);
      }
    }
  }

  const rendered = await oc.startRendering();
  const blob = encodeWav(rendered.sampleRate, rendered.getChannelData(0));
  return { url: URL.createObjectURL(blob), blob, bytes: blob.size };
}

export function generateSfxWav(prompt: string): GeneratedAudioResult {
  const txt = prompt.toLowerCase();
  const sr = 22050;
  const kind = /laser|pew|blaster/.test(txt)
    ? 'laser'
    : /coin|pickup|ding/.test(txt)
      ? 'coin'
      : /jump|boing|hop/.test(txt)
        ? 'jump'
        : /explo|boom|blast/.test(txt)
          ? 'boom'
          : /power/.test(txt)
            ? 'power'
            : 'beep';

  const dur = kind === 'boom' ? 0.7 : kind === 'power' ? 0.55 : 0.3;
  const n = Math.floor(sr * dur);
  const d = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const p = i / n;
    let f = 880;
    if (kind === 'laser') f = 1400 - 1200 * p;
    if (kind === 'coin') f = p < 0.35 ? 988 : 1319;
    if (kind === 'jump') f = 250 + 450 * p;
    if (kind === 'power') f = 300 * Math.pow(2, p * 3);
    ph += (6.2832 * f) / sr;
    d[i] =
      0.55 *
      (kind === 'boom'
        ? (Math.random() * 2 - 1) * (1 - p) * (1 - p)
        : (Math.sin(ph) > 0 ? 1 : -1) * 0.5 * Math.min(1, (1 - p) * 4) * Math.min(1, i / 180));
  }
  const blob = encodeWav(sr, d);
  return { url: URL.createObjectURL(blob), blob, bytes: blob.size };
}

export interface GameConceptDetection {
  mechanic: 'myst_fallout' | 'rpg' | 'platformer' | 'flappy' | 'breakout' | 'shooter' | 'catcher';
  label: string;
  summary: string;
  controls: string;
  theme: 'ashland' | 'neon';
}

export function detectGameConcept(brief: string): GameConceptDetection {
  const lower = brief.toLowerCase();
  if (
    /\b(myst|fallout|isometric|zomboid|point[\s-]*and[\s-]*click|hotspot|lockpick|perception|dialogue|dialogic|escoria|ink|puzzle\s*room|vault)\b/.test(
      lower
    )
  ) {
    return {
      mechanic: 'myst_fallout',
      label: 'Myst + Fallout + Morrowind Hybrid Demo',
      summary:
        'Two-mode PowerVR-safe slice: Myst first-person hotspot puzzle room (lore journal, rune dials, inventory key) + Fallout/Zomboid isometric grid (Fog-of-War, AP, survival stats, [Perception 6] / [Lockpick 45%] / [Lore] dialogue checks).',
      controls: 'Tap hotspots in Myst Room · Tap isometric tiles to spend AP & move · Switch modes anytime at top · Audio unlocks on first touch.',
      theme: 'ashland',
    };
  }
  if (/\b(rpg|morrowind|skyrim|oblivion|elder\s*scrolls|zelda|open[\s-]*world|dungeon|roguelike|roguelite|quest|adventure|fantasy|explore|exploration|souls)\b/.test(lower)) {
    const isAshland = /\b(morrowind|ash|vulcan|dark|doom|fog|moody|swamp|desert|sand)\b/.test(lower);
    return {
      mechanic: 'rpg',
      label: isAshland ? 'Open-World Ashland RPG Demo' : 'Top-Down Open-World RPG Demo',
      summary: 'Multi-cell grid streaming, shrine relics, roaming enemies, HP/XP/Leveling, fog lighting, and quest progress.',
      controls: 'Tap/drag on phone or WASD/Arrows to move · Tap again or Space to pulse-attack.',
      theme: isAshland ? 'ashland' : 'neon',
    };
  }
  if (/\b(platformer|mario|celeste|metroid|jump|side[\s-]*scroll|runner)\b/.test(lower)) {
    return {
      mechanic: 'platformer',
      label: 'Side-Scrolling Platformer Demo',
      summary: 'Gravity physics, elevated platforms, collectible shards, and patrolling hazards.',
      controls: 'Drag left/right + Tap (or Arrow keys + Space) to jump.',
      theme: 'neon',
    };
  }
  if (/\bflappy\b/.test(lower)) {
    return {
      mechanic: 'flappy',
      label: 'Flappy Arcade Demo',
      summary: 'One-tap vertical impulse flight through scrolling obstacle gates.',
      controls: 'Tap screen or Space to flap.',
      theme: 'neon',
    };
  }
  if (/\b(breakout|pong|arkanoid|brick|paddle)\b/.test(lower)) {
    return {
      mechanic: 'breakout',
      label: 'Breakout / Paddle Arcade Demo',
      summary: 'Paddle deflection physics with destructible brick rows and particles.',
      controls: 'Drag left/right or move pointer to control paddle.',
      theme: 'neon',
    };
  }
  if (/\b(shoot|shooter|invader|asteroid|galaga|shmup|bullet)\b/.test(lower)) {
    return {
      mechanic: 'shooter',
      label: 'Space Shooter Demo',
      summary: 'Auto-fire plasma bolts, descending enemy waves, and hit-shake explosions.',
      controls: 'Drag left/right or move pointer to aim ship.',
      theme: 'neon',
    };
  }
  return {
    mechanic: 'catcher',
    label: 'Arcade Catcher Demo',
    summary: 'Fast pickup/hazard dodging loop with escalating speed and combo scoring.',
    controls: 'Drag left/right or move pointer to catch gems and dodge hazards.',
    theme: 'neon',
  };
}

export function generateVibeGameHtml(title: string, brief: string): string {
  const concept = detectGameConcept(brief);
  const mk = concept.mechanic;
  const h = concept.theme === 'ashland' ? 28 : hashStr(title + brief) % 360;
  const safeTitle = JSON.stringify(title.slice(0, 32)).replace(/</g, '\\u003c');

  if (mk === 'myst_fallout') {
    const safeHtmlTitle = title.replace(/</g, '&lt;').slice(0, 48);
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>${safeHtmlTitle}</title>
<style>
  *{box-sizing:border-box}
  html,body{margin:0;height:100dvh;background:#0a0b09;color:#e9e3d5;font-family:monospace;overflow:hidden;touch-action:manipulation}
  #app{height:100dvh;width:100%;max-width:480px;margin:0 auto;display:flex;flex-direction:column;border-left:1px solid #2e382e;border-right:1px solid #2e382e;background:#10120f}
  #err{display:none;background:#450a0a;color:#fecaca;border-bottom:1px solid #ef4444;padding:6px 10px;font-size:11px}
  #top{display:flex;gap:6px;padding:8px;background:#0d100c;border-bottom:1px solid #2c3e2c;align-items:center}
  .tab{flex:1;padding:7px 8px;border:1px solid #355435;background:#141b13;color:#a8bfa0;font-family:monospace;font-size:11px;font-weight:bold;cursor:pointer}
  .tab.on{border-color:#f59e0b;background:#291f0b;color:#fbbf24}
  #stageWrap{position:relative;flex:1;min-height:0;overflow:hidden}
  canvas{width:100%;height:100%;display:block;touch-action:none}
  #dlg{display:none;position:absolute;left:8px;right:8px;bottom:8px;background:rgba(12,14,11,0.95);border:1px solid #f59e0b;padding:10px;font-size:11px;line-height:1.4;max-height:52%;overflow-y:auto}
  #dlg h4{margin:0 0 6px;color:#fbbf24;font-size:11.5px;letter-spacing:.06em}
  #dlg p{margin:0 0 8px;color:#e6e1d3}
  .choices{display:flex;flex-direction:column;gap:5px}
  .ch{padding:7px 8px;text-align:left;background:#182017;border:1px solid #486b48;color:#d8fbe4;font-family:monospace;font-size:10.5px;cursor:pointer}
  .ch.skill{border-color:#38bdf8;color:#7dd3fc}
  #hud{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:6px 8px;background:#0c0f0b;border-top:1px solid #2c3e2c;font-size:10px}
  .stat{border:1px solid #253425;padding:3px 5px;background:#131712}
  .stat b{display:block;color:#fbbf24;font-size:11px}
  #bot{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 8px 8px;background:#090b08;border-top:1px solid #1f2b1f;font-size:10px}
  #inv{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#a7f3d0}
  #act{padding:6px 10px;border:1px solid #22ff7a;background:#0f2919;color:#22ff7a;font-family:monospace;font-size:10.5px;font-weight:bold;cursor:pointer}
</style></head><body>
<div id="app">
  <div id="err"></div>
  <div id="top">
    <button id="mMyst" class="tab on" type="button">MYST ROOM</button>
    <button id="mIso" class="tab" type="button">FALLOUT ISO</button>
  </div>
  <div id="stageWrap">
    <canvas id="c"></canvas>
    <div id="dlg">
      <h4 id="dTitle">NOTE</h4>
      <p id="dText"></p>
      <div id="dChoices" class="choices"></div>
    </div>
  </div>
  <div id="hud">
    <div class="stat">HP<b id="sHp">88</b></div>
    <div class="stat">AP<b id="sAp">8/8</b></div>
    <div class="stat">RAD<b id="sRad">12%</b></div>
    <div class="stat">HUNGER<b id="sFood">76%</b></div>
  </div>
  <div id="bot">
    <span id="inv">INV: Brass Lens</span>
    <button id="act" type="button">END TURN</button>
  </div>
</div>
<script>
(function(){
  var errEl = document.getElementById('err');
  window.onerror = function(msg){
    errEl.style.display = 'block';
    errEl.textContent = 'Runtime error: ' + String(msg);
  };

  var audioCtx = null;
  function unlockAudio(){
    try{
      if(!audioCtx){
        var AC = window.AudioContext || window.webkitAudioContext;
        if(AC) audioCtx = new AC();
      }
      if(audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    }catch(e){}
  }
  function beep(freq, dur, type){
    if(!audioCtx) return;
    try{
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.08, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    }catch(e){}
  }

  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var wrap = document.getElementById('stageWrap');
  var W = 360, H = 480;
  function resize(){
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = wrap.getBoundingClientRect();
    W = Math.max(240, Math.round(r.width));
    H = Math.max(240, Math.round(r.height));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  var state = {
    mode: 'myst',
    hp: 88, ap: 8, maxAp: 8, rad: 12, food: 76,
    perc: 6, lockpick: 48, lore: 72,
    inv: ['Brass Lens'],
    dial: [0, 0, 0], // Target: [2, 1, 3]
    vaultOpen: false,
    noteRead: false,
    px: 2, py: 2,
    crateLooted: false,
    npcTalked: false,
    seen: {'2,2':1,'1,2':1,'3,2':1,'2,1':1,'2,3':1}
  };

  var targetCode = [2, 1, 3];
  var runeLabels = ['ASH', 'SUN', 'KEY', 'EYE'];

  var sHp = document.getElementById('sHp');
  var sAp = document.getElementById('sAp');
  var sRad = document.getElementById('sRad');
  var sFood = document.getElementById('sFood');
  var invEl = document.getElementById('inv');
  var actBtn = document.getElementById('act');
  var dlg = document.getElementById('dlg');
  var dTitle = document.getElementById('dTitle');
  var dText = document.getElementById('dText');
  var dChoices = document.getElementById('dChoices');
  var mMyst = document.getElementById('mMyst');
  var mIso = document.getElementById('mIso');

  function syncHud(){
    sHp.textContent = String(state.hp);
    sAp.textContent = state.ap + '/' + state.maxAp;
    sRad.textContent = state.rad + '%';
    sFood.textContent = state.food + '%';
    invEl.textContent = 'INV: ' + state.inv.join(', ');
    actBtn.textContent = state.mode === 'iso' ? 'END TURN' : 'INSPECT';
  }

  function closeDlg(){ dlg.style.display = 'none'; }
  function openDlg(title, text, choices){
    dTitle.textContent = title;
    dText.textContent = text;
    dChoices.innerHTML = '';
    choices.forEach(function(ch){
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ch' + (ch.skill ? ' skill' : '');
      b.textContent = ch.label;
      b.onclick = function(){ unlockAudio(); beep(520, 0.06, 'sine'); ch.run(); };
      dChoices.appendChild(b);
    });
    dlg.style.display = 'block';
  }

  function revealAround(x, y){
    for(var dy=-2; dy<=2; dy++){
      for(var dx=-2; dx<=2; dx++){
        if(Math.abs(dx)+Math.abs(dy)<=2){
          state.seen[(x+dx)+','+(y+dy)] = 1;
        }
      }
    }
  }

  mMyst.onclick = function(){
    unlockAudio(); beep(380, 0.07);
    state.mode = 'myst';
    mMyst.className = 'tab on'; mIso.className = 'tab';
    closeDlg(); syncHud();
  };
  mIso.onclick = function(){
    unlockAudio(); beep(440, 0.07);
    state.mode = 'iso';
    mIso.className = 'tab on'; mMyst.className = 'tab';
    closeDlg(); syncHud();
  };

  actBtn.onclick = function(){
    unlockAudio();
    if(state.mode === 'iso'){
      state.ap = state.maxAp;
      state.food = Math.max(0, state.food - 4);
      state.rad = Math.min(99, state.rad + 1);
      beep(240, 0.1, 'sawtooth');
      syncHud();
    } else {
      openDlg('OBSERVATORY NOTES', 'Three ash-wood dials align with the vault hatch. Hint from the journal: KEY (2), SUN (1), EYE (3).', [{label:'Close', run:closeDlg}]);
    }
  };

  function getHotspots(){
    return [
      { id:'journal', label:'LORE JOURNAL', x:W*0.18, y:H*0.62, w:W*0.24, h:H*0.18, color:'#38bdf8' },
      { id:'dial0', label:'D1: '+runeLabels[state.dial[0]], x:W*0.35, y:H*0.26, w:W*0.14, h:H*0.14, color:'#f59e0b' },
      { id:'dial1', label:'D2: '+runeLabels[state.dial[1]], x:W*0.51, y:H*0.26, w:W*0.14, h:H*0.14, color:'#f59e0b' },
      { id:'dial2', label:'D3: '+runeLabels[state.dial[2]], x:W*0.67, y:H*0.26, w:W*0.14, h:H*0.14, color:'#f59e0b' },
      { id:'hatch', label: state.vaultOpen ? 'VAULT OPEN' : 'LOCKED HATCH', x:W*0.42, y:H*0.46, w:W*0.36, h:H*0.24, color: state.vaultOpen ? '#22ff7a' : '#d97706' }
    ];
  }

  function isoCenter(gx, gy){
    var tw = Math.min(48, W / 8.8);
    var th = tw * 0.5;
    var ox = W * 0.5;
    var oy = H * 0.22;
    return { x: ox + (gx - gy) * (tw * 0.5), y: oy + (gx + gy) * (th * 0.5), tw: tw, th: th };
  }

  function drawMyst(){
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#16110d'); g.addColorStop(0.55, '#2b2017'); g.addColorStop(1, '#120e0b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // Perspective room walls
    ctx.strokeStyle = '#5c4632'; ctx.lineWidth = 2;
    ctx.strokeRect(W*0.12, H*0.12, W*0.76, H*0.66);
    ctx.beginPath();
    ctx.moveTo(0,0); ctx.lineTo(W*0.12,H*0.12);
    ctx.moveTo(W,0); ctx.lineTo(W*0.88,H*0.12);
    ctx.moveTo(0,H); ctx.lineTo(W*0.12,H*0.78);
    ctx.moveTo(W,H); ctx.lineTo(W*0.88,H*0.78);
    ctx.stroke();

    // Title band
    ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 12px monospace';
    ctx.fillText('OBSIDIAN ARCHIVE · NODE 01', 16, 24);
    ctx.fillStyle = '#a89f91'; ctx.font = '10px monospace';
    ctx.fillText('Tap journal, spin dials to match rune clue, open hatch', 16, 40);

    var hs = getHotspots();
    hs.forEach(function(h){
      ctx.fillStyle = h.id === 'hatch' && state.vaultOpen ? 'rgba(34,255,122,0.18)' : 'rgba(245,158,11,0.12)';
      ctx.strokeStyle = h.color; ctx.lineWidth = 1.5;
      ctx.fillRect(h.x, h.y, h.w, h.h);
      ctx.strokeRect(h.x, h.y, h.w, h.h);
      ctx.fillStyle = h.color; ctx.font = 'bold 10px monospace';
      ctx.fillText(h.label, h.x + 6, h.y + h.h * 0.54);
    });
  }

  function drawIso(){
    ctx.fillStyle = '#0d100c'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 12px monospace';
    ctx.fillText('ASHLAND OUTPOST · ISOMETRIC GRID', 16, 24);
    ctx.fillStyle = '#a8bfa0'; ctx.font = '10px monospace';
    ctx.fillText('Tap tile to move (1 AP) · Reach crate or Scout NPC', 16, 40);

    for(var gy=0; gy<7; gy++){
      for(var gx=0; gx<7; gx++){
        var p = isoCenter(gx, gy);
        var vis = Boolean(state.seen[gx+','+gy]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.th/2);
        ctx.lineTo(p.x + p.tw/2, p.y);
        ctx.lineTo(p.x, p.y + p.th/2);
        ctx.lineTo(p.x - p.tw/2, p.y);
        ctx.closePath();
        ctx.fillStyle = !vis ? '#0b0c0a' : ((gx+gy)%2===0 ? '#242b21' : '#2e362a');
        ctx.fill();
        ctx.strokeStyle = !vis ? '#141713' : '#41523a';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Props
        if(vis && gx===5 && gy===2 && !state.crateLooted){
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(p.x-7, p.y-9, 14, 12);
        }
        if(vis && gx===4 && gy===5){
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.arc(p.x, p.y-7, 7, 0, 6.283); ctx.fill();
          ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 9px monospace';
          ctx.fillText('SCOUT', p.x-14, p.y-17);
        }
        if(gx===state.px && gy===state.py){
          ctx.fillStyle = '#22ff7a';
          ctx.beginPath(); ctx.arc(p.x, p.y-8, 8, 0, 6.283); ctx.fill();
          ctx.strokeStyle = '#041008'; ctx.stroke();
        }
      }
    }
  }

  function handleTap(cx, cy){
    unlockAudio();
    if(dlg.style.display === 'block') return;
    if(state.mode === 'myst'){
      var hs = getHotspots();
      for(var i=0;i<hs.length;i++){
        var h = hs[i];
        if(cx>=h.x && cx<=h.x+h.w && cy>=h.y && cy<=h.y+h.h){
          if(h.id === 'journal'){
            state.noteRead = true;
            if(state.inv.indexOf('Ash Journal')===-1) state.inv.push('Ash Journal');
            beep(580, 0.09);
            openDlg('MORROWIND LORE JOURNAL', '"The Ash-Watcher sealed the vault under three marks: KEY (2), SUN (1), EYE (3). Speak to the Scout outside the Fallout gate for salvage codes."', [
              { label:'[Lore 72%] Cross-reference vault sigils', skill:true, run:function(){ openDlg('LORE INSIGHT', 'Dial order confirmed: D1=KEY, D2=SUN, D3=EYE. Unlocking grants a Dwarven Cipher Key.', [{label:'Close', run:closeDlg}]); } },
              { label:'Close', run:closeDlg }
            ]);
          } else if(h.id.indexOf('dial')===0){
            var idx = Number(h.id.slice(4));
            state.dial[idx] = (state.dial[idx] + 1) % 4;
            beep(300 + state.dial[idx]*90, 0.07, 'square');
            if(state.dial[0]===targetCode[0] && state.dial[1]===targetCode[1] && state.dial[2]===targetCode[2]){
              state.vaultOpen = true;
              if(state.inv.indexOf('Cipher Key')===-1) state.inv.push('Cipher Key');
              beep(720, 0.22, 'triangle');
              openDlg('MECHANISM UNLOCKED', 'Stone tumblers click open. You recover the Cipher Key and reveal a passage to the Ashland Outpost.', [
                { label:'Switch to Fallout Iso Grid', run:function(){ mIso.click(); } },
                { label:'Stay in Myst Room', run:closeDlg }
              ]);
            }
          } else if(h.id === 'hatch'){
            if(state.vaultOpen){
              mIso.click();
            } else {
              beep(170, 0.14, 'sawtooth');
              openDlg('LOCKED HATCH', 'Heavy brass bolt holds fast. Spin D1/D2/D3 to match the Ash Journal — or attempt a lockpick.', [
                { label:'[Lockpick '+state.lockpick+'%] Bypass latch', skill:true, run:function(){ state.vaultOpen=true; beep(660,0.18); openDlg('LATCH BYPASSED', 'Click! Your pick snaps the auxiliary pin. Vault hatch unlocked.', [{label:'Enter Fallout Iso', run:function(){mIso.click();}}]); } },
                { label:'Step back', run:closeDlg }
              ]);
            }
          }
          syncHud();
          return;
        }
      }
      return;
    }

    // Isometric tile hit check
    var best = null, bestD = 32;
    for(var gy=0; gy<7; gy++){
      for(var gx=0; gx<7; gx++){
        var p = isoCenter(gx, gy);
        var d = Math.hypot(cx - p.x, cy - p.y);
        if(d < bestD){ bestD = d; best = {x:gx, y:gy}; }
      }
    }
    if(!best) return;
    if(state.ap <= 0){
      beep(160, 0.1, 'sawtooth');
      openDlg('OUT OF ACTION POINTS', 'Tap END TURN to restore AP (costs 4% Hunger and +1% RAD).', [{label:'End Turn Now', run:function(){ actBtn.click(); closeDlg(); }}, {label:'Wait', run:closeDlg}]);
      return;
    }
    var dist = Math.abs(best.x - state.px) + Math.abs(best.y - state.py);
    if(dist === 0) return;
    var cost = Math.min(state.ap, dist);
    state.px = best.x; state.py = best.y;
    state.ap = Math.max(0, state.ap - cost);
    revealAround(state.px, state.py);
    beep(260 + state.px*20, 0.05, 'triangle');

    if(state.px===5 && state.py===2 && !state.crateLooted){
      state.crateLooted = true;
      state.food = Math.min(100, state.food + 20);
      if(state.inv.indexOf('Ration Pack')===-1) state.inv.push('Ration Pack');
      openDlg('SALVAGE CRATE', 'Found a sealed Ration Pack (+20% Hunger) and clean water.', [{label:'Take & Close', run:closeDlg}]);
    } else if(state.px===4 && state.py===5){
      state.npcTalked = true;
      openDlg('ASHLAND SCOUT', '"Quiet out there, stranger. That Obsidian vault north of here hides pre-war navigation maps."', [
        { label:'[Perception '+state.perc+'] Spot hidden supply tag', skill:true, run:function(){ state.rad = Math.max(0, state.rad-5); openDlg('PERCEPTION CHECK PASSED', 'You notice a lead-lined filter pouch on the scout belt (-5% RAD).', [{label:'Close', run:closeDlg}]); syncHud(); } },
        { label:'[Lore 72%] Quote the Ash Journal', skill:true, run:function(){ openDlg('LORE CHECK PASSED', '"You read the old tongues. Keep heading north — Godot 4 .ZIP export keeps the full scene intact."', [{label:'Close', run:closeDlg}]); } },
        { label:'Leave', run:closeDlg }
      ]);
    }
    syncHud();
  }

  canvas.addEventListener('pointerdown', function(e){
    var r = canvas.getBoundingClientRect();
    handleTap(e.clientX - r.left, e.clientY - r.top);
  });

  function loop(){
    try{
      if(state.mode === 'myst') drawMyst();
      else drawIso();
    }catch(e){
      errEl.style.display = 'block';
      errEl.textContent = 'Render error: ' + String(e);
    }
    requestAnimationFrame(loop);
  }
  syncHud();
  requestAnimationFrame(loop);
})();
</script></body></html>`;
  }

  if (mk === 'rpg') {
    const isAsh = concept.theme === 'ashland';
    const sky = isAsh ? '#1b1410' : '#081216';
    const groundA = isAsh ? '#3b2f24' : '#142b23';
    const groundB = isAsh ? '#4a3a2a' : '#1b3a2f';
    const water = isAsh ? '#2a3d42' : '#15394f';
    const fogTint = isAsh ? 'rgba(28,18,12,0.42)' : 'rgba(6,16,18,0.36)';
    const accent = isAsh ? '#f59e0b' : '#22ff7a';
    const npcCol = isAsh ? '#38bdf8' : '#fde047';

    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>${title.replace(/</g, '&lt;')}</title>
<style>
  html,body{margin:0;height:100%;background:${sky};color:#f5f0e6;font-family:monospace;overflow:hidden;touch-action:none}
  body{display:grid;place-items:center}
  #wrap{position:relative;width:100%;max-width:420px;height:100%;max-height:700px;display:flex;flex-direction:column;border:1px solid ${accent}80;background:${sky}}
  canvas{flex:1;width:100%;display:block;touch-action:none}
  #toast{position:absolute;left:10px;right:10px;bottom:62px;padding:8px 10px;background:rgba(10,8,6,0.88);border:1px solid ${accent};font-size:12px;line-height:1.35;pointer-events:none;opacity:0;transition:opacity .2s}
  #toast.show{opacity:1}
  #bar{display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#0a0907;border-top:1px solid ${accent}55;font-size:11px;gap:6px}
  button{background:${accent}22;color:${accent};border:1px solid ${accent};padding:6px 10px;font-family:monospace;font-weight:bold;cursor:pointer}
</style></head><body>
<div id="wrap">
  <canvas id="c" width="360" height="520"></canvas>
  <div id="toast"></div>
  <div id="bar">
    <span id="meta">CELL 0,0 · LV 1</span>
    <button id="atk" type="button">STRIKE</button>
    <button id="rst" type="button">NEW</button>
  </div>
</div>
<script>
const TT=${safeTitle};
const c=document.getElementById('c'),X=c.getContext('2d'),toastEl=document.getElementById('toast'),metaEl=document.getElementById('meta');
let seed=${hashStr(title + brief)};
function cellRng(cx,cy){let a=(seed^Math.imul(cx,374761393)^Math.imul(cy,668265263))>>>0;return()=>{a=(a+0x6d2b79f5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
const COLS=12,ROWS=16,T=30;
let cells={},cx=0,cy=0,px=180,py=260,tx=180,ty=260,dragging=false;
let hp=100,maxHp=100,xp=0,lv=1,relics=0,goal=5,gold=0,pulse=0,toastT=0,tick=0;
const keys={};
function show(msg){toastEl.textContent=msg;toastEl.classList.add('show');toastT=210}
function getCell(gx,gy){
  const k=gx+','+gy;if(cells[k])return cells[k];
  const r=cellRng(gx,gy),tiles=[],props=[],foes=[],items=[];
  for(let y=0;y<ROWS;y++){const row=[];for(let x=0;x<COLS;x++){const n=r();row.push(n<0.09&&!(gx===0&&gy===0&&x>3&&x<8&&y>5&&y<11)?2:n<0.55?0:1)}tiles.push(row)}
  const propN=5+Math.floor(r()*5);
  for(let i=0;i<propN;i++)props.push({x:24+r()*312,y:54+r()*410,s:8+r()*10,kind:r()<0.5?'pillar':'tree'});
  const foeN=(gx===0&&gy===0)?1:2+Math.floor(r()*2);
  for(let i=0;i<foeN;i++)foes.push({x:40+r()*280,y:80+r()*360,hp:2+Math.abs(gx)+Math.abs(gy),cd:0});
  if(r()<0.85||(gx===0&&gy===0))items.push({x:44+r()*272,y:76+r()*350,kind:(gx===0&&gy===0)||r()<0.45?'relic':'gold',taken:false});
  const npc=(gx===0&&gy===0)?{x:180,y:130,line:'Outlander! Cross cell borders & gather '+goal+' relics.'}:(r()<0.35?{x:180,y:150,line:'Shrine Cell ['+gx+','+gy+']: Ash storms thicken ahead.'}:null);
  cells[k]={gx,gy,tiles,props,foes,items,npc};return cells[k];
}
function reset(){cells={};cx=0;cy=0;px=180;py=290;tx=px;ty=py;hp=100;maxHp=100;xp=0;lv=1;relics=0;gold=0;pulse=0;getCell(0,0);show('Walk across borders to stream new cells! Find '+goal+' relics.')}
function strike(){
  pulse=14;const cell=getCell(cx,cy);let hit=false;
  cell.foes.forEach(f=>{const d=Math.hypot(f.x-px,f.y-py);if(f.hp>0&&d<64){f.hp-=2+Math.floor(lv/2);hit=true;if(f.hp<=0){xp+=20;gold+=8;show('Ash-wraith banished! +20 XP, +8 gold.');if(xp>=lv*40){xp=0;lv++;maxHp+=15;hp=maxHp;show('LEVEL UP! Now LV '+lv+' (HP restored).')}}}});
  cell.foes=cell.foes.filter(f=>f.hp>0);
  if(cell.npc&&Math.hypot(cell.npc.x-px,cell.npc.y-py)<58)show(cell.npc.line);
  if(!hit&&cell.foes.length===0&&!(cell.npc&&Math.hypot(cell.npc.x-px,cell.npc.y-py)<58))show('Pulse wave echoed across Cell ['+cx+','+cy+'].');
}
function step(){
  tick++;if(toastT>0){toastT--;if(toastT===0)toastEl.classList.remove('show')}
  if(pulse>0)pulse--;
  let dx=0,dy=0;
  if(keys['ArrowLeft']||keys['a'])dx-=1;if(keys['ArrowRight']||keys['d'])dx+=1;
  if(keys['ArrowUp']||keys['w'])dy-=1;if(keys['ArrowDown']||keys['s'])dy+=1;
  if(dx||dy){const m=Math.hypot(dx,dy);px+=dx/m*2.7;py+=dy/m*2.7;tx=px;ty=py}
  else if(dragging){const vx=tx-px,vy=ty-py,d=Math.hypot(vx,vy);if(d>4){px+=vx/d*2.7;py+=vy/d*2.7}}
  if(px<8){cx--;px=348;tx=px;show('Streamed Cell ['+cx+','+cy+']')}
  if(px>352){cx++;px=12;tx=px;show('Streamed Cell ['+cx+','+cy+']')}
  if(py<42){cy--;py=470;ty=py;show('Streamed Cell ['+cx+','+cy+']')}
  if(py>478){cy++;py=50;ty=py;show('Streamed Cell ['+cx+','+cy+']')}
  const cell=getCell(cx,cy);
  cell.items.forEach(it=>{if(!it.taken&&Math.hypot(it.x-px,it.y-py)<24){it.taken=true;if(it.kind==='relic'){relics++;xp+=25;show(relics>=goal?'QUEST COMPLETE! All '+goal+' relics recovered!':'Relic found ('+relics+'/'+goal+')! +25 XP.')}else{gold+=15;show('Pouch found: +15 gold.')}}});
  cell.foes.forEach(f=>{const d=Math.hypot(px-f.x,py-f.y);if(d<180&&d>14){f.x+=(px-f.x)/d*0.95;f.y+=(py-f.y)/d*0.95}if(d<22&&f.cd<=0){hp=Math.max(0,hp-8);f.cd=55;if(hp===0){show('Defeated! Starting fresh expedition...');setTimeout(reset,900)}}if(f.cd>0)f.cd--});
  metaEl.textContent='CELL '+cx+','+cy+' · LV '+lv+' · '+relics+'/'+goal+' RELICS';
}
function draw(){
  const cell=getCell(cx,cy);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){const t=cell.tiles[y][x];X.fillStyle=t===2?water:t===1?groundB:groundA;X.fillRect(x*T,y*T,T+1,T+1)}
  cell.props.forEach(p=>{X.fillStyle=p.kind==='pillar'?'#5c5347':'#2b3d2d';X.fillRect(p.x-p.s/2,p.y-p.s/2,p.s,p.s*1.2);X.fillStyle='rgba(0,0,0,0.28)';X.fillRect(p.x-p.s/2+3,p.y+p.s*0.5,p.s,4)});
  cell.items.forEach(it=>{if(it.taken)return;X.fillStyle=it.kind==='relic'?accent:'#facc15';const b=Math.sin(tick*0.1)*2;X.beginPath();X.arc(it.x,it.y+b,7,0,Math.PI*2);X.fill();X.strokeStyle='#fff';X.stroke()});
  if(cell.npc){X.fillStyle=npcCol;X.fillRect(cell.npc.x-8,cell.npc.y-10,16,20);X.fillStyle='#fff';X.font='10px monospace';X.fillText('!',cell.npc.x-2,cell.npc.y-14)}
  cell.foes.forEach(f=>{X.fillStyle='#e11d48';X.beginPath();X.arc(f.x,f.y,10,0,Math.PI*2);X.fill();X.fillStyle='#fecdd3';X.fillRect(f.x-4,f.y-3,2,2);X.fillRect(f.x+2,f.y-3,2,2)});
  if(pulse>0){X.strokeStyle=accent;X.lineWidth=3;X.globalAlpha=pulse/14;X.beginPath();X.arc(px,py,64-(pulse*2.6),0,Math.PI*2);X.stroke();X.globalAlpha=1;X.lineWidth=1}
  X.fillStyle='#f8fafc';X.beginPath();X.arc(px,py,9,0,Math.PI*2);X.fill();X.strokeStyle=accent;X.lineWidth=2;X.stroke();X.lineWidth=1;
  const g=X.createRadialGradient(px,py,55,px,py,240);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'${fogTint}');X.fillStyle=g;X.fillRect(0,0,360,520);
  X.fillStyle='rgba(8,6,5,0.82)';X.fillRect(0,0,360,36);
  X.fillStyle='#f8fafc';X.font='bold 12px monospace';X.fillText(TT,8,15);
  X.fillStyle=accent;X.font='11px monospace';X.fillText('HP '+hp+'/'+maxHp+'  XP '+xp+'  GOLD '+gold,8,29);
  X.fillStyle='#222';X.fillRect(268,9,84,8);X.fillStyle=hp>35?accent:'#f43f5e';X.fillRect(268,9,84*(hp/maxHp),8);
}
function loop(){step();draw();requestAnimationFrame(loop)}
function pt(e){const r=c.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*360,y:(e.clientY-r.top)/r.height*520}}
c.onpointerdown=e=>{const p=pt(e);dragging=true;tx=p.x;ty=p.y;if(Math.hypot(p.x-px,p.y-py)<48)strike()};
c.onpointermove=e=>{if(!dragging)return;const p=pt(e);tx=p.x;ty=p.y};
c.onpointerup=()=>{dragging=false};c.onpointercancel=()=>{dragging=false};
document.getElementById('atk').onclick=strike;
document.getElementById('rst').onclick=reset;
window.onkeydown=e=>{keys[e.key]=true;if(e.key===' '){e.preventDefault();strike()}};
window.onkeyup=e=>{keys[e.key]=false};
reset();loop();
<\/script></body></html>`;
  }

  const MECH: Record<string, string> = {
    catcher: `let px=180,it=[],sc=0,lv=3;function ini(){it=[];sc=0;lv=3}function stp(){if(T%38==0)it.push({x:20+rnd()*320,y:-10,b:rnd()<.35,v:2+sc/30});it=it.filter(i=>{i.y+=i.v;if(i.y>430&&i.y<470&&Math.abs(i.x-px)<28){i.b?(lv--,shake=10):sc++;boom(i.x,i.y,i.b?'#f44':'#ff0');return false}return i.y<500});if(lv<=0)ini()}function drw(){it.forEach(i=>{X.fillStyle=i.b?'#e33':C2;X.fillRect(i.x-8,i.y-8,16,16)});X.fillStyle=C1;X.fillRect(px-24,450,48,14)}function mv(x){px=x}function tp(){}function hud(){return'SCORE '+sc+'  LIVES '+lv}`,
    flappy: `let by=240,vy=0,pp=[],sc=0,dead=0;function ini(){by=240;vy=0;pp=[];sc=0;dead=0}function stp(){if(dead)return;vy+=.45;by+=vy;if(T%90==0)pp.push({x:380,g:110+rnd()*200});pp.forEach(q=>{q.x-=2.4;if(!q.s&&q.x<80){q.s=1;sc++}if(q.x<110&&q.x>50&&(by<q.g-70||by>q.g+70)){dead=1;shake=14;boom(80,by,'#f66')}});pp=pp.filter(q=>q.x>-40);if(by>480||by<0)dead=1}function drw(){pp.forEach(q=>{X.fillStyle=C2;X.fillRect(q.x,0,40,q.g-70);X.fillRect(q.x,q.g+70,40,480)});X.fillStyle=C1;X.fillRect(70,by-10,22,20)}function mv(){}function tp(){if(dead)ini();vy=-7}function hud(){return dead?'TAP TO RETRY '+sc:'SCORE '+sc}`,
    breakout: `let px=180,bx=180,by=380,vx=2.4,vy=-3,br=[],sc=0;function ini(){br=[];for(let r=0;r<5;r++)for(let c=0;c<8;c++)br.push({x:c*44+4,y:r*20+50,a:1});bx=180;by=380;vx=2.4;vy=-3;sc=0}function stp(){bx+=vx;by+=vy;if(bx<5||bx>355)vx=-vx;if(by<5)vy=-vy;if(by>440&&by<456&&Math.abs(bx-px)<34&&vy>0){vy=-vy;vx=(bx-px)/10}br.forEach(b=>{if(b.a&&bx>b.x&&bx<b.x+40&&by>b.y&&by<b.y+16){b.a=0;vy=-vy;sc++;boom(bx,by,C2)}});if(by>490||!br.some(b=>b.a))ini()}function drw(){br.forEach(b=>{if(b.a){X.fillStyle=C2;X.fillRect(b.x,b.y,40,16)}});X.fillStyle=C1;X.fillRect(px-34,450,68,10);X.fillRect(bx-4,by-4,8,8)}function mv(x){px=x}function tp(){}function hud(){return'SCORE '+sc}`,
    shooter: `let px=180,bl=[],en=[],sc=0,lv=3;function ini(){bl=[];en=[];sc=0;lv=3}function stp(){if(T%12==0)bl.push({x:px,y:440});if(T%30==0)en.push({x:20+rnd()*320,y:-10,v:1.4+sc/60});bl.forEach(b=>b.y-=7);en.forEach(e=>{bl.forEach(b=>{if(b.y>0&&Math.abs(b.x-e.x)<14&&Math.abs(b.y-e.y)<14){b.y=-99;boom(e.x,e.y,'#fa0');e.y=999;sc++}});if(e.y>470&&e.y<900){e.y=999;lv--;shake=10}});bl=bl.filter(b=>b.y>0);en=en.filter(e=>e.y<500);if(lv<=0)ini()}function drw(){bl.forEach(b=>{X.fillStyle=C2;X.fillRect(b.x-2,b.y,4,10)});en.forEach(e=>{X.fillStyle='#e44';X.fillRect(e.x-12,e.y-10,24,20)});X.fillStyle=C1;X.beginPath();X.moveTo(px,430);X.lineTo(px-16,462);X.lineTo(px+16,462);X.fill()}function mv(x){px=x}function tp(){}function hud(){return'SCORE '+sc+'  LIVES '+lv}`,
    platformer: `let px=60,py=360,vx=0,vy=0,gr=false,sc=0,tx=60,pl=[{x:0,y:430,w:360},{x:30,y:345,w:110},{x:195,y:285,w:125},{x:65,y:215,w:110},{x:210,y:150,w:110}],cn=[];function spawn(){cn=pl.slice(1).map(p=>({x:p.x+p.w/2,y:p.y-18,t:0}))}function ini(){px=60;py=360;vx=0;vy=0;sc=0;spawn()}function stp(){vx=(tx-px)*0.12;px=Math.max(12,Math.min(348,px+vx));vy+=.48;const prev=py;py+=vy;gr=false;pl.forEach(p=>{if(vy>=0&&prev+16<=p.y+4&&py+16>=p.y&&px>p.x-8&&px<p.x+p.w+8){py=p.y-16;vy=0;gr=true}});cn.forEach(k=>{if(!k.t&&Math.hypot(k.x-px,k.y-py)<22){k.t=1;sc+=10;boom(k.x,k.y,'#ff0')}});if(cn.every(k=>k.t))spawn()}function drw(){pl.forEach(p=>{X.fillStyle=C2;X.fillRect(p.x,p.y,p.w,10)});cn.forEach(k=>{if(!k.t){X.fillStyle='#facc15';X.fillRect(k.x-6,k.y-6,12,12)}});X.fillStyle=C1;X.fillRect(px-10,py-16,20,32)}function mv(x){tx=x}function tp(){if(gr)vy=-10.5}function hud(){return'SHARDS '+sc}`,
  };

  return `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>${title.replace(/</g, '&lt;')}</title><body style="margin:0;background:#020805;display:grid;place-items:center;height:100vh"><canvas id=c width=360 height=480 style="max-height:100vh;max-width:100vw;touch-action:none;border:1px solid #22ff7a"></canvas><script>
const C1='hsl(${h},80%,60%)',C2='hsl(${(h + 50) % 360},85%,62%)',BG='hsl(${h},50%,8%)',TT=${safeTitle};
const c=document.getElementById('c'),X=c.getContext('2d');let T=0,shake=0,P=[],S=[];const rnd=Math.random;
for(let i=0;i<60;i++)S.push({x:rnd()*360,y:rnd()*480,z:.5+rnd()*2});
function boom(x,y,col){for(let i=0;i<14;i++)P.push({x:x,y:y,vx:(rnd()-.5)*6,vy:(rnd()-.5)*6,l:30,c:col})}
function bgd(){X.fillStyle=BG;X.fillRect(0,0,360,480);S.forEach(s=>{s.y+=s.z;X.fillStyle='#fff8';X.fillRect(s.x,s.y,s.z,s.z);if(s.y>480){s.y=0;s.x=rnd()*360}})}
function loop(){T++;stp();X.save();if(shake>0){X.translate((rnd()-.5)*shake,(rnd()-.5)*shake);shake--}bgd();drw();P=P.filter(p=>{p.x+=p.vx;p.y+=p.vy;p.l--;X.globalAlpha=p.l/30;X.fillStyle=p.c;X.fillRect(p.x,p.y,3,3);X.globalAlpha=1;return p.l>0});X.restore();X.fillStyle='#fff';X.font='14px monospace';X.fillText(TT+' · '+hud(),8,18);requestAnimationFrame(loop)}
${MECH[mk]}
const pos=e=>{const b=c.getBoundingClientRect();return(e.clientX-b.left)/b.width*360};
c.onpointermove=e=>mv(pos(e));c.onpointerdown=e=>{mv(pos(e));tp();boom(pos(e),400,C2)};
ini();loop();
<\/script>`;
}

export function analyzeCompetitorCopy(copy: string): string {
  const stop = new Set(
    'this that with your from have will they them what when where which about into more than then just like make made very also been were their there here only over such most some other'.split(
      ' '
    )
  );
  const freq: Record<string, number> = {};
  (copy.toLowerCase().match(/[a-z']{4,}/g) || [])
    .filter((a) => !stop.has(a))
    .forEach((a) => {
      freq[a] = (freq[a] || 0) + 1;
    });
  const top = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const prices = copy.match(/[$£€]\s?\d+(?:\.\d\d)?/g) || [];
  const ctas = [
    ...new Set(
      (
        copy.match(/\b(buy|get|free|now|shop|try|save|download|join|start|limited)\b/gi) || []
      ).map((s) => s.toLowerCase())
    ),
  ];
  const first = copy.split(/[.\n!?]/)[0]?.trim() || copy.slice(0, 60);
  return [
    `HOOK: ${first}`,
    `PRICES: ${prices.join(', ') || 'none detected'}`,
    `CTAS: ${ctas.join(', ') || 'none detected'}`,
    `KEYWORDS: ${top.map((a) => `${a[0]} x${a[1]}`).join(', ') || 'none'}`,
    '',
    'ORIGINAL ANGLES TO REPLICATE:',
    `1. Same promise as "${first.slice(0, 55)}", aimed at a sharper sub-niche.`,
    `2. Swap opener to a ${/\?/.test(first) ? 'bold claim' : 'curiosity question'} using "${top[0]?.[0] || 'your niche'}".`,
    `3. Undercut price anchor (${prices[0] || '$24.99'}) with a multi-item digital or POD bundle.`,
  ].join('\n');
}

// Pure-JS CRC32 + Uncompressed ZIP builder (from Colony AGI)
const CRC_TABLE = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(u: Uint8Array): number {
  let c = -1;
  for (let i = 0; i < u.length; i++) c = CRC_TABLE[(c ^ u[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

export function createZipBlob(files: { name: string; bytes: Uint8Array }[]): Blob {
  const enc = new TextEncoder();
  const parts: BlobPart[] = [];
  const central: ArrayBuffer[] = [];
  let offset = 0;

  for (const f of files) {
    const nm = enc.encode(f.name);
    const c = crc32(f.bytes);
    const n = f.bytes.length;

    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x0800, true);
    h.setUint16(12, 0x21, true);
    h.setUint32(14, c, true);
    h.setUint32(18, n, true);
    h.setUint32(22, n, true);
    h.setUint16(26, nm.length, true);
    parts.push(h.buffer, nm as unknown as BlobPart, f.bytes as unknown as BlobPart);

    const g = new DataView(new ArrayBuffer(46));
    g.setUint32(0, 0x02014b50, true);
    g.setUint16(4, 20, true);
    g.setUint16(6, 20, true);
    g.setUint16(8, 0x0800, true);
    g.setUint16(14, 0x21, true);
    g.setUint32(16, c, true);
    g.setUint32(20, n, true);
    g.setUint32(24, n, true);
    g.setUint16(28, nm.length, true);
    g.setUint32(42, offset, true);
    central.push(g.buffer, nm.buffer as ArrayBuffer);

    offset += 30 + nm.length + n;
  }

  const cs = central.reduce((s, b) => s + b.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, cs, true);
  end.setUint32(16, offset, true);

  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}
