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

export function generateVibeGameHtml(title: string, brief: string): string {
  const h = hashStr(title + brief) % 360;
  const mk = /flappy/i.test(brief)
    ? 'flappy'
    : /breakout|pong|arkanoid/i.test(brief)
      ? 'breakout'
      : /shoot|invader|asteroid|galaga/i.test(brief)
        ? 'shooter'
        : 'catcher';

  const MECH: Record<string, string> = {
    catcher: `let px=180,it=[],sc=0,lv=3;function ini(){it=[];sc=0;lv=3}function stp(){if(T%38==0)it.push({x:20+rnd()*320,y:-10,b:rnd()<.35,v:2+sc/30});it=it.filter(i=>{i.y+=i.v;if(i.y>430&&i.y<470&&Math.abs(i.x-px)<28){i.b?(lv--,shake=10):sc++;boom(i.x,i.y,i.b?'#f44':'#ff0');return false}return i.y<500});if(lv<=0)ini()}function drw(){it.forEach(i=>{X.fillStyle=i.b?'#e33':C2;X.fillRect(i.x-8,i.y-8,16,16)});X.fillStyle=C1;X.fillRect(px-24,450,48,14)}function mv(x){px=x}function tp(){}function hud(){return'SCORE '+sc+'  LIVES '+lv}`,
    flappy: `let by=240,vy=0,pp=[],sc=0,dead=0;function ini(){by=240;vy=0;pp=[];sc=0;dead=0}function stp(){if(dead)return;vy+=.45;by+=vy;if(T%90==0)pp.push({x:380,g:110+rnd()*200});pp.forEach(q=>{q.x-=2.4;if(!q.s&&q.x<80){q.s=1;sc++}if(q.x<110&&q.x>50&&(by<q.g-70||by>q.g+70)){dead=1;shake=14;boom(80,by,'#f66')}});pp=pp.filter(q=>q.x>-40);if(by>480||by<0)dead=1}function drw(){pp.forEach(q=>{X.fillStyle=C2;X.fillRect(q.x,0,40,q.g-70);X.fillRect(q.x,q.g+70,40,480)});X.fillStyle=C1;X.fillRect(70,by-10,22,20)}function mv(){}function tp(){if(dead)ini();vy=-7}function hud(){return dead?'TAP TO RETRY '+sc:'SCORE '+sc}`,
    breakout: `let px=180,bx=180,by=380,vx=2.4,vy=-3,br=[],sc=0;function ini(){br=[];for(let r=0;r<5;r++)for(let c=0;c<8;c++)br.push({x:c*44+4,y:r*20+50,a:1});bx=180;by=380;vx=2.4;vy=-3;sc=0}function stp(){bx+=vx;by+=vy;if(bx<5||bx>355)vx=-vx;if(by<5)vy=-vy;if(by>440&&by<456&&Math.abs(bx-px)<34&&vy>0){vy=-vy;vx=(bx-px)/10}br.forEach(b=>{if(b.a&&bx>b.x&&bx<b.x+40&&by>b.y&&by<b.y+16){b.a=0;vy=-vy;sc++;boom(bx,by,C2)}});if(by>490||!br.some(b=>b.a))ini()}function drw(){br.forEach(b=>{if(b.a){X.fillStyle=C2;X.fillRect(b.x,b.y,40,16)}});X.fillStyle=C1;X.fillRect(px-34,450,68,10);X.fillRect(bx-4,by-4,8,8)}function mv(x){px=x}function tp(){}function hud(){return'SCORE '+sc}`,
    shooter: `let px=180,bl=[],en=[],sc=0,lv=3;function ini(){bl=[];en=[];sc=0;lv=3}function stp(){if(T%12==0)bl.push({x:px,y:440});if(T%30==0)en.push({x:20+rnd()*320,y:-10,v:1.4+sc/60});bl.forEach(b=>b.y-=7);en.forEach(e=>{bl.forEach(b=>{if(b.y>0&&Math.abs(b.x-e.x)<14&&Math.abs(b.y-e.y)<14){b.y=-99;boom(e.x,e.y,'#fa0');e.y=999;sc++}});if(e.y>470&&e.y<900){e.y=999;lv--;shake=10}});bl=bl.filter(b=>b.y>0);en=en.filter(e=>e.y<500);if(lv<=0)ini()}function drw(){bl.forEach(b=>{X.fillStyle=C2;X.fillRect(b.x-2,b.y,4,10)});en.forEach(e=>{X.fillStyle='#e44';X.fillRect(e.x-12,e.y-10,24,20)});X.fillStyle=C1;X.beginPath();X.moveTo(px,430);X.lineTo(px-16,462);X.lineTo(px+16,462);X.fill()}function mv(x){px=x}function tp(){}function hud(){return'SCORE '+sc+'  LIVES '+lv}`,
  };

  const safeTitle = JSON.stringify(title.slice(0, 28)).replace(/</g, '\\u003c');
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
