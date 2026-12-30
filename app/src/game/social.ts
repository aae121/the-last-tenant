// The phone's social apps: "Instagram" (an endless feed, Reels, stories, posting your own photos) and "Snapchat"
// (snaps to the bros, streaks, chats and stories). The names are plain text only; there are no logos. Everything you
// see in them is drawn by the game: gym PRs, food, cars, cats, Cairo views. No real people's pictures are used.
import type { Phone, Photo, AppId } from './phone';
import { esc, ago, pick, SVG, BROS } from './phone';

// ------------------------------------------------------------------------------------------------ accounts and art
interface Acct { id: string; handle: string; name: string; emoji: string; color: string; kinds: Kind[]; friend?: boolean }
type Kind = 'gym' | 'steak' | 'burger' | 'car' | 'cat' | 'skyline' | 'beach' | 'coffee' | 'scooter' | 'quote' | 'pyramids' | 'rainbow';
const ACCTS: Acct[] = [
  { id: 'omar', handle: 'omar.ayman', name: 'Omar Ayman', emoji: '💪', color: '#0ea5e9', kinds: ['gym', 'steak', 'quote'], friend: true },
  { id: 'maher', handle: 'omar.maher', name: 'Omar Maher', emoji: '🦍', color: '#111827', kinds: ['gym', 'gym', 'quote'], friend: true },
  { id: 'youssef', handle: 'youssef.tamer', name: 'Youssef Tamer', emoji: '🔥', color: '#7a1f2b', kinds: ['gym', 'burger', 'car'], friend: true },
  { id: 'zad', handle: 'ziad.sherif', name: 'Ziad Sherif', emoji: '😎', color: '#3f5d3a', kinds: ['beach', 'coffee', 'skyline'], friend: true },
  { id: 'mohamed', handle: 'mohamed.essam', name: 'Mohamed Essam', emoji: '🏋️', color: '#1f3b73', kinds: ['gym', 'steak', 'scooter'], friend: true },
  { id: 'karma', handle: 'karma.rainbows', name: 'Karma 🦄', emoji: '🎀', color: '#ec4899', kinds: ['rainbow', 'cat', 'rainbow'], friend: true },
  { id: 'mom', handle: 'mama.kitchen', name: 'Mom', emoji: '❤️', color: '#e11d48', kinds: ['steak', 'coffee', 'skyline'], friend: true },
  { id: 'eats', handle: 'cairo.eats', name: 'Cairo Eats', emoji: '🍽', color: '#ea580c', kinds: ['burger', 'steak', 'coffee'] },
  { id: 'gymeg', handle: 'gymbros.eg', name: 'Gym Bros EG', emoji: '🏋', color: '#0f172a', kinds: ['gym', 'quote'] },
  { id: 'kitties', handle: 'daily.kitties', name: 'Daily Kitties', emoji: '🐱', color: '#a16207', kinds: ['cat'] },
  { id: 'cars', handle: 'cairo.cars', name: 'Cairo Cars', emoji: '🏎', color: '#b91c1c', kinds: ['car', 'scooter'] },
  { id: 'views', handle: 'masr.views', name: 'Masr Views', emoji: '🌅', color: '#0369a1', kinds: ['skyline', 'pyramids', 'beach'] },
  { id: 'memes', handle: 'memes.masr', name: 'Memes Masr', emoji: '😂', color: '#7c3aed', kinds: ['quote'] },
];
const acct = (id: string) => ACCTS.find(a => a.id === id)!;
const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const QUOTES = ['leg day > every day', 'protein first.\nquestions later.', 'me: one more set\nalso me: 6 more sets', 'koshary at 2am\nis a lifestyle', 'when mom says\n"there is food at home"', 'bulk season\nnever ends', 'rest day? never\nheard of her', 'POV: the 30kg dumbbells\nare finally free', 'traffic on the ring road\nbuilt my patience', 'gym crush moved\nto my squat rack'];
const CAPS: Record<Kind, string[]> = {
  gym: ['new PR 💪 no straps', 'light weight baby', 'legs are shaking 😵', 'consistency > motivation', 'APEX at midnight hits different'],
  steak: ['ribeye night 🥩', 'medium rare or nothing', 'mom\'s cooking > everything ❤️', 'bulk season dinner'],
  burger: ['double smash 🍔', 'cheat meal earned', 'rate this 1-10'],
  car: ['night drive 🌙', 'sunset on the ring road', 'clean ✨'],
  cat: ['she owns the house now 🐱', 'caught in 4K', 'biscuits being made', 'zoomies at 2am'],
  skyline: ['Cairo nights 🌃', 'this city though', 'view from the roof'],
  beach: ['north coast mode 🌊', 'blue', 'take me back'],
  coffee: ['first coffee, then talk ☕', 'oat latte supremacy', 'study fuel'],
  scooter: ['scooter club ride 🛴', 'full speed', 'wind therapy'],
  quote: ['tag the bro 😂', 'too real', 'this is me', '💀💀'],
  pyramids: ['never gets old 🔺', 'golden hour at Giza', 'home 🇪🇬'],
  rainbow: ['i drew this 🦄🌈', 'for mama ❤️', 'UNICORN', 'rainbow day 🌈✨'],
};
const COMMENTS = ['🔥🔥🔥', 'beast mode', 'insane bro', 'where is this', 'need this rn', '😂😂😂', 'W', 'clean', 'invite me next time', 'bro is HIM', 'lets gooo', 'aesthetic', 'take me with you 😭', 'mashallah', 'bulk season 🍔', 'hahaha real'];

/** Draw one picture (or one frame of a reel or story) of a kind of scene. t = seconds, for the moving ones. */
function draw(x: CanvasRenderingContext2D, k: Kind, w: number, h: number, t: number, seed: number) {
  const r = rng(seed), hue = Math.floor(r() * 360);
  const g = (a: string, b: string) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); x.fillStyle = gr; x.fillRect(0, 0, w, h); };
  const circle = (cx: number, cy: number, rr: number, c: string) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.fill(); };
  x.save();
  switch (k) {
    case 'gym': {
      g('#1b1f27', '#0b0d12'); x.fillStyle = '#2a2f3a'; for (let i = 0; i < 6; i++) x.fillRect(i * w / 6 + 6, h * 0.15, 4, h * 0.6);
      x.fillStyle = `hsla(${hue},80%,60%,.25)`; x.fillRect(0, h * 0.12, w, 3);
      const y = h * (0.55 - 0.18 * Math.max(0, Math.sin(t * 1.6))); x.fillStyle = '#c7ccd6'; x.fillRect(w * 0.08, y - 4, w * 0.84, 8);
      for (const s of [-1, 1]) for (let p = 0; p < 3; p++) { x.fillStyle = ['#d22', '#26c', '#222'][p]; const px = w / 2 + s * (w * 0.3 + p * w * 0.035); x.fillRect(px - w * 0.016, y - h * (0.11 - p * 0.02), w * 0.032, h * (0.22 - p * 0.04)); }
      x.fillStyle = '#111'; x.fillRect(w * 0.12, h * 0.8, w * 0.76, h * 0.03);
      break;
    }
    case 'steak': {
      g('#3b2416', '#1c110a'); circle(w / 2, h * 0.55, w * 0.38, '#f3f1ec'); circle(w / 2, h * 0.55, w * 0.33, '#e7e3da');
      x.fillStyle = '#7a3b1c'; x.beginPath(); x.ellipse(w * 0.47, h * 0.54, w * 0.2, w * 0.13, -0.3, 0, 7); x.fill();
      x.strokeStyle = '#3a1a0a'; x.lineWidth = w * 0.012; for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(w * (0.36 + i * 0.05), h * 0.47); x.lineTo(w * (0.46 + i * 0.05), h * 0.62); x.stroke(); }
      x.fillStyle = '#f2c94c'; for (let i = 0; i < 9; i++) x.fillRect(w * (0.62 + (i % 3) * 0.03), h * (0.5 + Math.floor(i / 3) * 0.04), w * 0.022, h * 0.07);
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; for (let i = 0; i < 3; i++) { x.beginPath(); const sx = w * (0.4 + i * 0.08); for (let j = 0; j < 12; j++) { const yy = h * 0.4 - j * h * 0.02, xx = sx + Math.sin(j * 0.8 + t * 3 + i) * 6; if (j) x.lineTo(xx, yy); else x.moveTo(xx, yy); } x.stroke(); }
      break;
    }
    case 'burger': {
      g(`hsl(${hue},60%,55%)`, `hsl(${hue + 30},60%,35%)`); const cx = w / 2, b = h * 0.62 + Math.sin(t * 2) * 4;
      x.fillStyle = '#d9a35b'; x.beginPath(); x.ellipse(cx, b + h * 0.07, w * 0.3, h * 0.04, 0, 0, 7); x.fill();
      x.fillStyle = '#5a2f17'; x.fillRect(cx - w * 0.3, b - h * 0.02, w * 0.6, h * 0.06);
      x.fillStyle = '#f7c948'; x.beginPath(); x.moveTo(cx - w * 0.32, b - h * 0.02); for (let i = 0; i <= 6; i++) x.lineTo(cx - w * 0.32 + i * w * 0.107, b - h * 0.02 + (i % 2 ? h * 0.04 : 0)); x.lineTo(cx + w * 0.32, b - h * 0.04); x.fill();
      x.fillStyle = '#4caf50'; x.fillRect(cx - w * 0.31, b - h * 0.06, w * 0.62, h * 0.03);
      x.fillStyle = '#e0a050'; x.beginPath(); x.ellipse(cx, b - h * 0.08, w * 0.3, h * 0.11, 0, Math.PI, 0); x.fill();
      x.fillStyle = '#fff6'; for (let i = 0; i < 9; i++) circle(cx + (r() - 0.5) * w * 0.4, b - h * (0.1 + r() * 0.07), 3, '#fff8');
      break;
    }
    case 'car': case 'scooter': {
      g(`hsl(${20 + hue % 30},90%,60%)`, '#2b1b3a'); circle(w * 0.5, h * 0.42, w * 0.13, '#ffd9a0');
      x.fillStyle = '#1b1325'; x.fillRect(0, h * 0.5, w, h * 0.5);
      x.strokeStyle = '#f6c343'; x.lineWidth = 4; for (let i = 0; i < 8; i++) { const z = ((i / 8 + t * 0.6) % 1), y0 = h * 0.5 + z * z * h * 0.5; x.beginPath(); x.moveTo(w / 2, y0); x.lineTo(w / 2, y0 + z * h * 0.06); x.stroke(); }
      x.strokeStyle = '#ffffff44'; x.beginPath(); x.moveTo(w * 0.45, h * 0.5); x.lineTo(0, h); x.moveTo(w * 0.55, h * 0.5); x.lineTo(w, h); x.stroke();
      if (k === 'car') { const cy = h * 0.8; x.fillStyle = '#0d0d10'; x.beginPath(); x.roundRect(w * 0.25, cy - h * 0.09, w * 0.5, h * 0.11, 14); x.fill(); x.beginPath(); x.roundRect(w * 0.32, cy - h * 0.15, w * 0.36, h * 0.08, 18); x.fill(); x.fillStyle = '#ff2a2a'; x.fillRect(w * 0.27, cy - h * 0.06, w * 0.09, h * 0.02); x.fillRect(w * 0.64, cy - h * 0.06, w * 0.09, h * 0.02); }
      else { const cy = h * 0.82 + Math.sin(t * 8) * 2; x.strokeStyle = '#0d0d10'; x.lineWidth = 6; x.beginPath(); x.moveTo(w * 0.44, cy); x.lineTo(w * 0.5, cy - h * 0.16); x.lineTo(w * 0.56, cy - h * 0.16); x.moveTo(w * 0.44, cy); x.lineTo(w * 0.62, cy); x.stroke(); circle(w * 0.42, cy, 10, '#0d0d10'); circle(w * 0.64, cy, 10, '#0d0d10'); for (let i = 0; i < 5; i++) { const z = (i / 5 + t * 0.5) % 1; x.fillStyle = '#14532d'; x.beginPath(); x.arc(w * (0.12 - z * 0.1), h * (0.52 + z * 0.4), 8 + z * 30, 0, 7); x.fill(); } }
      break;
    }
    case 'cat': {
      g('#f4e3c8', '#cbb08a'); x.fillStyle = '#a77b4f'; x.fillRect(0, h * 0.78, w, h * 0.22);
      const cx = w / 2, cy = h * 0.5, fur = ['#e8a24f', '#3a3a3a', '#f5f5f5', '#9a9a9a'][Math.floor(r() * 4)];
      x.strokeStyle = fur; x.lineWidth = w * 0.05; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx + w * 0.18, h * 0.76); x.quadraticCurveTo(cx + w * 0.38, h * 0.6, cx + w * 0.3 + Math.sin(t * 3) * w * 0.08, h * 0.45); x.stroke();
      x.fillStyle = fur; x.beginPath(); x.ellipse(cx, h * 0.7, w * 0.22, h * 0.12, 0, 0, 7); x.fill();
      circle(cx, cy, w * 0.2, fur);
      for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * w * 0.18, cy - w * 0.08); x.lineTo(cx + s * w * 0.15, cy - w * 0.28); x.lineTo(cx + s * w * 0.04, cy - w * 0.17); x.fill(); }
      const blink = (t % 3.2) < 0.15 ? 0.1 : 1; x.fillStyle = '#3c8d3c'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + s * w * 0.075, cy - w * 0.02, w * 0.035, w * 0.045 * blink, 0, 0, 7); x.fill(); }
      x.fillStyle = '#f08ca0'; x.beginPath(); x.moveTo(cx - 6, cy + w * 0.04); x.lineTo(cx + 6, cy + w * 0.04); x.lineTo(cx, cy + w * 0.06); x.fill();
      x.strokeStyle = '#0006'; x.lineWidth = 1.5; for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(cx + s * w * 0.05, cy + w * 0.06); x.lineTo(cx + s * w * 0.2, cy + w * (0.05 + i * 0.03)); x.stroke(); }
      break;
    }
    case 'skyline': case 'pyramids': {
      const sun = (t * 0.03) % 1; g(`hsl(${25 + sun * 10},85%,${62 - sun * 20}%)`, '#3b1d4a'); circle(w * 0.65, h * (0.38 + sun * 0.15), w * 0.1, '#ffe4a8');
      if (k === 'skyline') {
        x.fillStyle = '#1a1024'; let xx = 0; const rr = rng(seed + 9); while (xx < w) { const bw = 14 + rr() * 30, bh = h * (0.12 + rr() * 0.25); x.fillRect(xx, h * 0.7 - bh, bw, bh + h * 0.3); xx += bw + 2; }
        x.fillRect(w * 0.3, h * 0.25, 8, h * 0.45); x.beginPath(); x.ellipse(w * 0.3 + 4, h * 0.27, 12, 6, 0, 0, 7); x.fill(); // the tower
        for (const mx of [0.12, 0.8]) { x.fillRect(w * mx, h * 0.38, 5, h * 0.32); x.beginPath(); x.moveTo(w * mx - 2, h * 0.38); x.lineTo(w * mx + 2.5, h * 0.33); x.lineTo(w * mx + 7, h * 0.38); x.fill(); }
        x.fillStyle = '#2b5876aa'; x.fillRect(0, h * 0.82, w, h * 0.18); x.fillStyle = '#ffe4a855'; for (let i = 0; i < 6; i++) x.fillRect(w * 0.6 + Math.sin(t * 2 + i) * 8, h * (0.84 + i * 0.025), w * 0.1, 2);
      } else {
        x.fillStyle = '#e0b56a'; x.fillRect(0, h * 0.72, w, h * 0.28);
        for (const [px, s] of [[0.3, 0.32], [0.6, 0.26], [0.82, 0.14]] as const) { x.fillStyle = '#b8863b'; x.beginPath(); x.moveTo(w * (px - s), h * 0.74); x.lineTo(w * px, h * (0.74 - s * 1.1)); x.lineTo(w * (px + s), h * 0.74); x.fill(); x.fillStyle = '#9a6d2c'; x.beginPath(); x.moveTo(w * px, h * (0.74 - s * 1.1)); x.lineTo(w * (px + s), h * 0.74); x.lineTo(w * (px + s * 0.25), h * 0.74); x.fill(); }
      }
      break;
    }
    case 'beach': {
      g('#7dd3fc', '#e0f2fe'); x.fillStyle = '#0284c7'; x.fillRect(0, h * 0.45, w, h * 0.25);
      x.strokeStyle = '#ffffffaa'; x.lineWidth = 3; for (let i = 0; i < 4; i++) { x.beginPath(); for (let xx = 0; xx <= w; xx += 8) { const yy = h * (0.5 + i * 0.05) + Math.sin(xx * 0.04 + t * 2 + i) * 4; if (xx) x.lineTo(xx, yy); else x.moveTo(xx, yy); } x.stroke(); }
      x.fillStyle = '#fde68a'; x.fillRect(0, h * 0.7, w, h * 0.3); circle(w * 0.8, h * 0.15, w * 0.08, '#fff7c2');
      x.strokeStyle = '#78350f'; x.lineWidth = 5; x.beginPath(); x.moveTo(w * 0.3, h * 0.9); x.lineTo(w * 0.36, h * 0.62); x.stroke(); x.fillStyle = '#ef4444'; x.beginPath(); x.arc(w * 0.36, h * 0.63, w * 0.16, Math.PI, 0); x.fill();
      break;
    }
    case 'coffee': {
      g('#5b3a29', '#2e1d14'); circle(w / 2, h * 0.55, w * 0.32, '#f5f5f4'); circle(w / 2, h * 0.55, w * 0.26, '#7c4a2d'); circle(w / 2, h * 0.55, w * 0.22, '#c08552');
      x.fillStyle = '#f5e6d3'; x.beginPath(); x.moveTo(w / 2, h * 0.47); x.bezierCurveTo(w * 0.62, h * 0.43, w * 0.62, h * 0.56, w / 2, h * 0.63); x.bezierCurveTo(w * 0.38, h * 0.56, w * 0.38, h * 0.43, w / 2, h * 0.47); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 3; for (let i = 0; i < 2; i++) { x.beginPath(); for (let j = 0; j < 10; j++) { const yy = h * 0.3 - j * 8, xx = w * (0.46 + i * 0.08) + Math.sin(j * 0.9 + t * 3) * 5; if (j) x.lineTo(xx, yy); else x.moveTo(xx, yy); } x.stroke(); }
      break;
    }
    case 'rainbow': {
      g('#fdf2f8', '#fbcfe8'); const cols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
      cols.forEach((c, i) => { x.strokeStyle = c; x.lineWidth = w * 0.035; x.beginPath(); x.arc(w / 2, h * 0.7, w * (0.4 - i * 0.04), Math.PI, 0); x.stroke(); });
      for (let i = 0; i < 9; i++) { const sx = (r() * w + t * 20 * (i % 3 + 1)) % w, sy = r() * h * 0.5; x.fillStyle = '#facc15'; x.font = `${16 + i * 2}px system-ui`; x.fillText('★', sx, sy); }
      x.font = `${w * 0.22}px system-ui`; x.textAlign = 'center'; x.fillText('🦄', w / 2 + Math.sin(t * 2) * 10, h * 0.62);
      break;
    }
    case 'quote': {
      g(`hsl(${hue},70%,45%)`, `hsl(${hue + 40},70%,25%)`); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const q = QUOTES[Math.floor(r() * QUOTES.length)].split('\n'); x.font = `800 ${w * 0.075}px system-ui`;
      q.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (q.length - 1) / 2) * w * 0.1 + Math.sin(t * 2) * 2));
      x.font = `${w * 0.1}px system-ui`; x.fillText(pick(['💀', '😂', '😭', '💪']), w / 2, h * 0.8);
      break;
    }
  }
  x.restore();
}
const imgCache = new Map<string, string>();
function artUrl(k: Kind, seed: number, w = 360, h = 360) {
  const key = `${k}:${seed}:${w}x${h}`; let u = imgCache.get(key); if (u) return u;
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, k, w, h, 0.7, seed); u = c.toDataURL('image/jpeg', 0.8);
  if (imgCache.size > 160) imgCache.delete(imgCache.keys().next().value!); imgCache.set(key, u); return u;
}

// ------------------------------------------------------------------------------------------------ feed content
interface FeedPost { id: string; by: string; kind: Kind; seed: number; cap: string; likes: number; mins: number; mine?: boolean; img?: string }
function genPost(n: number): FeedPost {
  const r = rng(n * 7919 + 13), a = ACCTS[Math.floor(r() * ACCTS.length)], kind = a.kinds[Math.floor(r() * a.kinds.length)];
  return { id: 'g' + n, by: a.id, kind, seed: n * 31 + 7, cap: CAPS[kind][Math.floor(r() * CAPS[kind].length)], likes: Math.floor((a.friend ? 40 : 800) + r() * (a.friend ? 260 : 24000)), mins: 3 + n * 17 + Math.floor(r() * 30) };
}
const fmtN = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n);
function genComments(p: FeedPost, n = 3) { const r = rng(p.seed + 5); return Array.from({ length: n }, () => ({ by: ACCTS[Math.floor(r() * ACCTS.length)].handle, text: COMMENTS[Math.floor(r() * COMMENTS.length)] })); }

// ------------------------------------------------------------------------------------------------ the reel/story beat
/** A little procedural beat under the reels and stories, so they have sound. */
class Beat {
  private step = 0; private acc = 0; on = true;
  constructor(private ph: Phone, private bpm: number, private kind: Kind) {}
  tick(dt: number) {
    if (!this.on) return;
    this.acc += dt; const len = 60 / this.bpm / 2;
    while (this.acc > len) {
      this.acc -= len; const s = this.step++ % 16, A = this.ph.A;
      if (this.kind === 'cat') { if (s === 0 && this.step % 64 === 1) A.meow(this.ph.P.pos.clone().setY(1.3)); if (s % 4 === 0) A.tone(null, [523, 659, 784, 659][(s / 4) % 4], 0.18, 0.025, 'triangle'); continue; }
      if (s % 4 === 0) A.tone(null, 120, 0.16, 0.08, 'sine', 42);
      if (s % 4 === 2) A.tone(null, 7000, 0.025, 0.012, 'square');
      if (s === 4 || s === 12) A.tone(null, 1800, 0.06, 0.02, 'triangle', 900);
      if (s % 8 === 0 || s === 11) A.tone(null, [55, 55, 65, 49][Math.floor(this.step / 16) % 4], 0.22, 0.05, 'sawtooth');
      if (this.kind === 'gym' && s === 0 && this.step % 32 === 1) A.clank(this.ph.P.pos.clone().setY(1), 0.25);
      if (this.kind === 'steak' && s === 0 && this.step % 48 === 1) A.sizzle(this.ph.P.pos.clone().setY(1), 2, 0.12);
    }
  }
}

// ================================================================================================ INSTAGRAM
let feedN = 0, reelN = 0;
const IG_TABS = (cur: string) => [['home', 'Home', '⌂'], ['reels', 'Reels', '▶'], ['new', 'Post', '＋'], ['act', 'Activity', '♡'], ['me', 'Profile', '◉']].map(([id, l, i]) => `<button data-f data-fid="ig-${id}" data-igt="${id}" class="${cur === id ? 'on' : ''}" title="${l}">${i}</button>`).join('');
function igFrame(ph: Phone, tab: string, body: string, head = '') {
  ph.appEl.innerHTML = `<div class="ig"><div class="ighead">${head || '<b class="iglogo">Instagram</b><span></span><button data-f data-fid="igdm" data-dm title="Messages">' + SVG.msg + '</button>'}</div><div class="igbody">${body}</div><div class="igtabs">${IG_TABS(tab)}</div></div>`;
  ph.on('[data-igt]', el => { const t = el.dataset.igt!; ph.swap(() => (t === 'home' ? igHome : t === 'reels' ? igReels : t === 'new' ? igNew : t === 'act' ? igAct : igMe)(ph)); });
  ph.on('[data-dm]', () => { ph.openApp('messages'); });
}
function postHtml(ph: Phone, p: FeedPost) {
  const a = p.mine ? { handle: 'me', emoji: '😎', color: '#334155' } : acct(p.by), liked = !!ph.d.ig.liked[p.id], saved = !!ph.d.ig.saved[p.id];
  const mine = ph.d.ig.comments[p.id] ?? [], gen = p.mine ? [] : genComments(p, 2), all = [...gen.map(c => ({ by: c.by, text: c.text })), ...mine];
  const src = p.img ?? artUrl(p.kind, p.seed);
  return `<article class="igp" data-pid="${p.id}"><div class="igph"><span class="av" style="--s:2em;background:${a.color}">${a.emoji}</span><b>${esc(a.handle)}</b><small>${p.mins < 60 ? p.mins + 'm' : p.mins < 1440 ? Math.floor(p.mins / 60) + 'h' : Math.floor(p.mins / 1440) + 'd'}</small></div>
    <div class="igimg" data-dbl="${p.id}"><img src="${src}" alt="" loading="lazy"><i class="heart">❤</i></div>
    <div class="igact"><button data-f data-fid="lk-${p.id}" data-like="${p.id}" class="${liked ? 'on' : ''}">${liked ? '❤' : '♡'}</button><button data-f data-fid="cm-${p.id}" data-cm="${p.id}">💬</button><button data-f data-fid="sh-${p.id}" data-share="${p.id}">➤</button><span></span><button data-f data-fid="sv-${p.id}" data-save="${p.id}">${saved ? '🔖' : '⊡'}</button></div>
    <p class="iglikes"><b>${fmtN(p.likes + (liked ? 1 : 0))} likes</b></p><p class="igcap"><b>${esc(a.handle)}</b> ${esc(p.cap)}</p>
    ${all.slice(-2).map(c => `<p class="igc"><b>${esc(c.by)}</b> ${esc(c.text)}</p>`).join('')}${all.length > 2 ? `<button class="igmore" data-cm="${p.id}">View all ${all.length} comments</button>` : ''}</article>`;
}
const feedIndex = new Map<string, FeedPost>();
function bindPosts(ph: Phone, root: ParentNode) {
  const toggleLike = (id: string, force?: boolean) => {
    const on = force ?? !ph.d.ig.liked[id]; if (on) ph.d.ig.liked[id] = true; else delete ph.d.ig.liked[id]; ph.save();
    const art = root.querySelector<HTMLElement>(`[data-pid="${id}"]`); const p = feedIndex.get(id); if (!art || !p) return;
    const b = art.querySelector<HTMLElement>('[data-like]')!; b.classList.toggle('on', on); b.textContent = on ? '❤' : '♡';
    art.querySelector('.iglikes b')!.textContent = `${fmtN(p.likes + (on ? 1 : 0))} likes`;
    if (on) ph.A.tone(null, 1400, 0.05, 0.02, 'sine', 1900);
  };
  root.querySelectorAll<HTMLElement>('[data-like]:not([data-b])').forEach(el => { el.dataset.b = '1'; el.addEventListener('click', e => { e.stopPropagation(); toggleLike(el.dataset.like!); }); });
  root.querySelectorAll<HTMLElement>('[data-dbl]:not([data-b])').forEach(el => { el.dataset.b = '1'; el.addEventListener('dblclick', () => { toggleLike(el.dataset.dbl!, true); const h = el.querySelector('.heart')!; h.classList.remove('pop'); void (h as HTMLElement).offsetWidth; h.classList.add('pop'); }); });
  root.querySelectorAll<HTMLElement>('[data-save]:not([data-b])').forEach(el => { el.dataset.b = '1'; el.addEventListener('click', e => { e.stopPropagation(); const id = el.dataset.save!; if (ph.d.ig.saved[id]) delete ph.d.ig.saved[id]; else ph.d.ig.saved[id] = true; ph.save(); el.textContent = ph.d.ig.saved[id] ? '🔖' : '⊡'; }); });
  root.querySelectorAll<HTMLElement>('[data-cm]:not([data-b])').forEach(el => { el.dataset.b = '1'; el.addEventListener('click', e => { e.stopPropagation(); const p = feedIndex.get(el.dataset.cm!); if (p) ph.go(() => igComments(ph, p)); }); });
  root.querySelectorAll<HTMLElement>('[data-share]:not([data-b])').forEach(el => { el.dataset.b = '1'; el.addEventListener('click', e => { e.stopPropagation(); const p = feedIndex.get(el.dataset.share!); if (p) ph.go(() => sharePost(ph, p)); }); });
}
function igHome(ph: Phone) {
  ph.app = 'instagram';
  const stories = storyPeople(ph);
  feedN = 0; const first: FeedPost[] = [];
  const mine = ph.d.ig.posts.slice(0, 2).map(myPost); mine.forEach(p => feedIndex.set(p.id, p));
  for (let i = 0; i < 6; i++) { const p = genPost(feedN++); feedIndex.set(p.id, p); first.push(p); }
  const feed = [...mine, ...first];
  igFrame(ph, 'home', `<div class="stories">${storyRing(ph, 'me')}${stories.map(id => storyRing(ph, id)).join('')}</div><div class="feed">${feed.map(p => postHtml(ph, p)).join('')}</div><div class="igload"><span class="spin"></span></div>`);
  bindPosts(ph, ph.appEl); bindStories(ph, 'ig');
  const body = ph.appEl.querySelector<HTMLElement>('.igbody')!, feedEl = ph.appEl.querySelector<HTMLElement>('.feed')!;
  const more = () => { if (body.scrollTop + body.clientHeight < body.scrollHeight - 500) return; const html: string[] = []; for (let i = 0; i < 5; i++) { const p = genPost(feedN++); feedIndex.set(p.id, p); html.push(postHtml(ph, p)); } feedEl.insertAdjacentHTML('beforeend', html.join('')); bindPosts(ph, feedEl); };
  body.addEventListener('scroll', more); // the feed never ends
  ph.keyHook = e => { if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { body.scrollBy({ top: e.code === 'ArrowDown' ? 420 : -420, behavior: 'smooth' }); setTimeout(more, 350); return true; } return false; };
}
function myPost(p: { id: string; img: string; cap: string; at: number; likes: number }): FeedPost { return { id: p.id, by: 'me', kind: 'quote', seed: 0, cap: p.cap, likes: p.likes, mins: Math.max(1, Math.floor((Date.now() - p.at) / 60000)), mine: true, img: undefined }; }
function igComments(ph: Phone, p: FeedPost) {
  const list = () => [...(p.mine ? [] : genComments(p, 6)), ...(ph.d.ig.comments[p.id] ?? [])];
  ph.page('Comments', `<div class="list igcl">${list().map(c => `<div class="row"><span><b>${esc(c.by)}</b> ${esc(c.text)}</span></div>`).join('')}</div>`, { cls: 'igcom' });
  ph.appEl.querySelector('.pg')!.insertAdjacentHTML('beforeend', `<div class="mbar"><input class="min" maxlength="200" placeholder="Add a comment…"><button class="msend" data-f data-fid="cpost" data-post>Post</button></div>`);
  const inp = ph.appEl.querySelector<HTMLInputElement>('.min')!;
  const send = () => { const t = inp.value.trim(); if (!t) return; (ph.d.ig.comments[p.id] ??= []).push({ by: 'me', text: t, at: Date.now() }); ph.save(); ph.refresh(); };
  ph.on('[data-post]', send); ph.enter('.min', send);
}
function sharePost(ph: Phone, p: FeedPost) {
  const ids = ['bros', ...BROS, 'karma', 'mom'];
  ph.page('Send to', `<div class="list">${ids.map(id => `<button class="row" data-f data-fid="sp-${id}" data-to="${id}">${id === 'bros' ? '<span class="av grp" style="--s:2.2em">💪</span>' : ph.avatar(ph.contact(id), 2.2)}<span><b>${esc(ph.threadName(id))}</b></span><i class="ri">Send</i></button>`).join('')}</div>`);
  ph.on('[data-to]', el => { const a = p.mine ? 'me' : acct(p.by).handle; ph.sendMsg(el.dataset.to!, `look at this post by @${a}: "${p.cap}"`, p.img ?? artUrl(p.kind, p.seed, 240, 240)); el.querySelector('.ri')!.textContent = 'Sent ✓'; });
}

// ------------------------------------------------------------------------------------------------ reels
interface Reel { n: number; by: string; kind: Kind; seed: number; cap: string; likes: number; bpm: number }
function genReel(n: number): Reel { const r = rng(n * 104729 + 3), a = ACCTS[Math.floor(r() * ACCTS.length)], kind = a.kinds[Math.floor(r() * a.kinds.length)]; return { n, by: a.id, kind, seed: n * 977 + 11, cap: CAPS[kind][Math.floor(r() * CAPS[kind].length)], likes: Math.floor(2000 + r() * 900000), bpm: 92 + Math.floor(r() * 50) }; }
function igReels(ph: Phone) {
  const R = genReel(reelN), a = acct(R.by), id = 'r' + R.n, liked = !!ph.d.ig.liked[id];
  ph.appEl.innerHTML = `<div class="reel"><canvas class="rcv"></canvas><div class="rtop"><b>Reels</b><button data-f data-fid="rmute" data-mute>${muted ? '🔇' : '🔊'}</button></div>
    <div class="rrail"><button data-f data-fid="rlk" data-rl class="${liked ? 'on' : ''}"><b>${liked ? '❤' : '♡'}</b><small>${fmtN(R.likes + (liked ? 1 : 0))}</small></button><button data-f data-fid="rcm" data-rc><b>💬</b><small>${fmtN(Math.floor(R.likes / 90))}</small></button><button data-f data-fid="rsh" data-rs><b>➤</b><small>Share</small></button></div>
    <div class="rinfo"><span class="av" style="--s:1.8em;background:${a.color}">${a.emoji}</span><b>${esc(a.handle)}</b><p>${esc(R.cap)}</p><small>♫ ${esc(a.handle)} · original audio</small></div>
    <div class="rhint">${reelN ? '' : 'Scroll or ↑ ↓ for the next reel'}</div><div class="rprog"><i></i></div><div class="igtabs">${IG_TABS('reels')}</div></div>`;
  ph.on('[data-igt]', el => { const t = el.dataset.igt!; if (t !== 'reels') ph.swap(() => (t === 'home' ? igHome : t === 'new' ? igNew : t === 'act' ? igAct : igMe)(ph)); });
  const cv = ph.appEl.querySelector<HTMLCanvasElement>('.rcv')!, x = cv.getContext('2d')!, prog = ph.appEl.querySelector<HTMLElement>('.rprog i')!;
  const beat = new Beat(ph, R.bpm, R.kind); beat.on = !muted;
  let t = 0;
  const next = (d: number) => { reelN = Math.max(0, reelN + d); ph.swap(() => igReels(ph)); };
  ph.onTick = dt => {
    t += dt; beat.tick(dt);
    const w = cv.clientWidth, h = cv.clientHeight; if (w && cv.width !== w) { cv.width = w; cv.height = h; }
    if (w) draw(x, R.kind, cv.width, cv.height, t, R.seed);
    prog.style.width = `${(t % 12) / 12 * 100}%`;
  };
  ph.on('[data-mute]', el => { muted = !muted; beat.on = !muted; el.textContent = muted ? '🔇' : '🔊'; });
  ph.on('[data-rl]', el => { const on = !ph.d.ig.liked[id]; if (on) ph.d.ig.liked[id] = true; else delete ph.d.ig.liked[id]; ph.save(); el.classList.toggle('on', on); el.innerHTML = `<b>${on ? '❤' : '♡'}</b><small>${fmtN(R.likes + (on ? 1 : 0))}</small>`; });
  cv.addEventListener('dblclick', () => { ph.d.ig.liked[id] = true; ph.save(); const b = ph.appEl.querySelector<HTMLElement>('[data-rl]'); if (b) { b.classList.add('on'); b.innerHTML = `<b>❤</b><small>${fmtN(R.likes + 1)}</small>`; } });
  ph.on('[data-rc]', () => { const fp: FeedPost = { id, by: R.by, kind: R.kind, seed: R.seed, cap: R.cap, likes: R.likes, mins: 60 }; feedIndex.set(id, fp); ph.go(() => igComments(ph, fp)); });
  ph.on('[data-rs]', () => { const fp: FeedPost = { id, by: R.by, kind: R.kind, seed: R.seed, cap: R.cap, likes: R.likes, mins: 60 }; ph.go(() => sharePost(ph, fp)); });
  let wheelLock = 0;
  ph.appEl.querySelector('.reel')!.addEventListener('wheel', e => { const now = performance.now(); if (now < wheelLock) return; wheelLock = now + 600; next((e as WheelEvent).deltaY > 0 ? 1 : -1); });
  let sy = 0; cv.addEventListener('pointerdown', e => (sy = e.clientY)); cv.addEventListener('pointerup', e => { const d = e.clientY - sy; if (Math.abs(d) > 50) next(d < 0 ? 1 : -1); });
  ph.keyHook = e => { if (e.code === 'ArrowDown' || e.code === 'Space') { next(1); return true; } if (e.code === 'ArrowUp') { next(-1); return true; } return false; };
}
let muted = false;

// ------------------------------------------------------------------------------------------------ stories (shared by both apps)
const STORY_IDS = ['omar', 'maher', 'youssef', 'zad', 'mohamed', 'karma', 'mom', 'kitties', 'views'];
const seenKey = (id: string) => `${id}:${new Date().toDateString()}`;
const seenSet = new Set<string>(JSON.parse(localStorage.getItem('tlt-phone-seen') ?? '[]') as string[]);
function storyPeople(ph: Phone) { return STORY_IDS.filter(id => id === 'kitties' || id === 'views' || ph.alive(id)).sort((a, b) => +seenSet.has(seenKey(a)) - +seenSet.has(seenKey(b))); }
function myStory(ph: Phone, app: 'ig' | 'snap') { const list = app === 'ig' ? ph.d.ig.story : ph.d.snap.story; return list.map(s => { const [id, at] = s.split('|'); return { id, at: +at }; }).filter(s => Date.now() - s.at < 86400e3 && ph.photo(s.id)); }
function storyRing(ph: Phone, id: string, app: 'ig' | 'snap' = 'ig') {
  if (id === 'me') { const has = myStory(ph, app).length; return `<button class="sto ${has ? '' : 'add'}" data-f data-fid="st-me" data-sto="me"><span class="ring ${has ? 'mine' : 'none'}"><span class="av" style="--s:3.4em;background:#334155">😎</span>${has ? '' : '<em>＋</em>'}</span><small>Your story</small></button>`; }
  const a = acct(id), seen = seenSet.has(seenKey(id));
  return `<button class="sto" data-f data-fid="st-${id}" data-sto="${id}"><span class="ring ${seen ? 'seen' : ''}"><span class="av" style="--s:3.4em;background:${a.color}">${a.emoji}</span></span><small>${esc(a.handle)}</small></button>`;
}
function bindStories(ph: Phone, app: 'ig' | 'snap') {
  ph.on('[data-sto]', el => {
    const id = el.dataset.sto!;
    if (id === 'me') { if (myStory(ph, app).length) ph.go(() => storyView(ph, ['me'], 0, app)); else ph.go(() => ph.photoPicker(p => { addStory(ph, p, app); ph.back(); ph.refresh(); })); return; }
    const ids = storyPeople(ph); ph.go(() => storyView(ph, ids, Math.max(0, ids.indexOf(id)), app));
  });
}
function addStory(ph: Phone, p: Photo, app: 'ig' | 'snap') {
  (app === 'ig' ? ph.d.ig.story : ph.d.snap.story).push(`${p.id}|${Date.now()}`); ph.save();
  // the bros watch it, and someone reacts a bit later
  later(ph, 20 + Math.random() * 40, () => { const b = pick(BROS); const r = pick(['🔥🔥', 'where is this', 'W', 'aesthetic', 'take me next time']); const c = ph.contact(b)!; ph.d.threads[b] ??= []; ph.d.threads[b].push({ from: b, text: `replied to your story: ${r}`, at: Date.now() }); ph.d.unread[b] = (ph.d.unread[b] ?? 0) + 1; ph.save(); ph.notify(c.name, `replied to your story: ${r}`, () => { ph.openApp('messages'); ph.go(() => ph.thread(b)); }, app === 'ig' ? 'instagram' : 'snapchat'); });
}
/** Stories: tap the right side for the next one, the left side to go back; ← → too. Reply or react at the bottom. */
function storyView(ph: Phone, ids: string[], who: number, app: 'ig' | 'snap', frame = 0) {
  const id = ids[who];
  if (!id) { ph.back(); return; }
  const mine = id === 'me', mineList = mine ? myStory(ph, app) : [];
  const a = mine ? null : acct(id), count = mine ? mineList.length : 3;
  if (!mine) { seenSet.add(seenKey(id)); localStorage.setItem('tlt-phone-seen', JSON.stringify([...seenSet].slice(-200))); }
  const seed = (id.length * 131 + new Date().getDate() * 17) * 10 + frame, kind = mine ? 'quote' : a!.kinds[frame % a!.kinds.length];
  ph.appEl.innerHTML = `<div class="story"><canvas class="scv"></canvas>${mine ? `<img class="simg" src="${ph.photo(mineList[frame].id)!.url}" alt="">` : ''}
    <div class="sbars">${Array.from({ length: count }, (_, i) => `<i class="${i < frame ? 'done' : ''}"><b></b></i>`).join('')}</div>
    <div class="shead">${mine ? '<span class="av" style="--s:1.9em;background:#334155">😎</span><b>Your story</b>' : `<span class="av" style="--s:1.9em;background:${a!.color}">${a!.emoji}</span><b>${esc(a!.handle)}</b>`}<small>${mine ? ago(mineList[frame].at) : (frame + 1) * 2 + 'h'}</small><button data-f data-fid="sx" data-x>✕</button></div>
    <div class="stapl"></div><div class="stapr"></div>
    ${mine ? `<div class="sfoot"><span class="sviews">👁 ${3 + Math.floor((Date.now() - mineList[frame].at) / 60000) % 9} views</span><button class="sec" data-f data-fid="sdel" data-del>Delete</button></div>` : `<div class="sfoot"><input class="sreply" maxlength="120" placeholder="Reply to ${esc(a!.handle.split('.')[0])}…"><button data-f data-fid="sr1" data-r="😂">😂</button><button data-f data-fid="sr2" data-r="🔥">🔥</button><button data-f data-fid="sr3" data-r="😍">😍</button></div>`}</div>`;
  const cv = ph.appEl.querySelector<HTMLCanvasElement>('.scv')!, x = cv.getContext('2d')!, bar = ph.appEl.querySelectorAll<HTMLElement>('.sbars i')[frame]?.querySelector('b');
  const go = (d: number) => { const f = frame + d; if (f >= count) ph.swap(() => storyView(ph, ids, who + 1, app)); else if (f < 0) { if (who > 0) ph.swap(() => storyView(ph, ids, who - 1, app)); } else ph.swap(() => storyView(ph, ids, who, app, f)); };
  let t = 0, paused = false; const beat = mine ? null : new Beat(ph, 100, kind as Kind); if (beat) beat.on = !muted;
  ph.onTick = dt => {
    if (!paused) { t += dt; beat?.tick(dt); }
    const w = cv.clientWidth, h = cv.clientHeight; if (w && cv.width !== w) { cv.width = w; cv.height = h; }
    if (!mine && w) draw(x, kind as Kind, cv.width, cv.height, t, seed);
    if (bar) bar.style.width = `${Math.min(1, t / 5) * 100}%`;
    if (t >= 5) { t = -99; go(1); }
  };
  ph.on('.stapr', () => go(1)); ph.on('.stapl', () => go(-1)); ph.on('[data-x]', () => ph.back());
  ph.on('[data-del]', () => { const list = app === 'ig' ? ph.d.ig.story : ph.d.snap.story; const k = list.findIndex(s => s.startsWith(mineList[frame].id + '|')); if (k >= 0) list.splice(k, 1); ph.save(); ph.back(); });
  const reply = (text: string) => { const thread = ph.contact(id) ? id : null; if (thread) ph.sendMsg(thread, `replied to your story: ${text}`); else { ph.notify(a!.name, 'Reply sent', () => {}, app === 'ig' ? 'instagram' : 'snapchat'); } go(1); };
  ph.on('[data-r]', el => reply(el.dataset.r!));
  const inp = ph.appEl.querySelector<HTMLInputElement>('.sreply');
  if (inp) { inp.addEventListener('focus', () => (paused = true)); inp.addEventListener('blur', () => (paused = false)); ph.enter('.sreply', v => { if (v.trim()) reply(v.trim()); }); }
  let sx = 0; cv.parentElement!.addEventListener('pointerdown', e => (sx = e.clientX)); cv.parentElement!.addEventListener('pointerup', e => { const d = e.clientX - sx; if (Math.abs(d) > 60) ph.swap(() => storyView(ph, ids, who + (d < 0 ? 1 : -1), app)); });
  ph.keyHook = e => { if (e.code === 'ArrowRight') { go(1); return true; } if (e.code === 'ArrowLeft') { go(-1); return true; } if (e.code === 'ArrowDown') { ph.swap(() => storyView(ph, ids, who + 1, app)); return true; } if (e.code === 'ArrowUp' && who > 0) { ph.swap(() => storyView(ph, ids, who - 1, app)); return true; } return false; };
}

// ------------------------------------------------------------------------------------------------ posting
function igNew(ph: Phone) {
  if (!ph.photos.length) { igFrame(ph, 'new', '<div class="emptybig"><b>Nothing to post yet</b><p>Take a photo with the Camera first, then share it here.</p><button class="pri" data-f data-fid="igcam" data-cam>Open Camera</button></div>'); ph.on('[data-cam]', () => ph.openApp('camera')); return; }
  igFrame(ph, 'new', `<p class="psub">New post · pick a photo</p><div class="pgrid">${ph.photos.map(p => `<button data-f data-fid="ip-${p.id}" data-ip="${p.id}"><img src="${p.url}" alt=""></button>`).join('')}</div>`);
  ph.on('[data-ip]', el => ph.go(() => igCompose(ph, ph.photo(el.dataset.ip!)!)));
}
function igCompose(ph: Phone, p: Photo) {
  ph.page('New post', `<div class="igcomp"><img src="${p.url}" alt=""><label>Caption<textarea class="igcapin" maxlength="200" placeholder="Write a caption…"></textarea></label><p class="sub">📍 ${esc(p.where)}</p>
    <div class="vlist"><button class="pri" data-f data-fid="igshare" data-share>Share post</button><button class="sec" data-f data-fid="igstory" data-story>Add to your story</button></div></div>`);
  const cap = ph.appEl.querySelector<HTMLTextAreaElement>('.igcapin')!;
  ph.on('[data-share]', () => { postMine(ph, p, cap.value.trim()); ph.app = 'instagram'; ph.stack.length = 0; ph.go(() => igMe(ph)); });
  ph.on('[data-story]', () => { addStory(ph, p, 'ig'); ph.app = 'instagram'; ph.stack.length = 0; ph.go(() => igHome(ph)); });
}
function postMine(ph: Phone, p: Photo, cap: string) {
  const id = 'm' + Date.now().toString(36);
  ph.d.ig.posts.unshift({ id, by: 'me', img: p.id, cap: cap || '📍 ' + p.where, where: p.where, at: Date.now(), likes: 0 }); ph.save();
  // likes and comments roll in over the next minutes
  const fans = [...BROS, 'karma', 'mom'].filter(f => ph.alive(f));
  fans.forEach((f, i) => later(ph, 8 + i * (6 + Math.random() * 14), () => {
    const post = ph.d.ig.posts.find(x => x.id === id); if (!post) return;
    post.likes += 1 + Math.floor(Math.random() * 12); ph.d.ig.followers += Math.random() < 0.3 ? 1 : 0;
    const name = acct(f).handle, c = Math.random() < 0.55 ? pick(f === 'mom' ? ['❤️❤️ my son', 'so handsome mashallah', 'come home now'] : f === 'karma' ? ['🦄🦄', 'ur weird', 'i want 1'] : COMMENTS) : null;
    if (c) (ph.d.ig.comments[id] ??= []).push({ by: name, text: c, at: Date.now() });
    const text = c ? `${name} commented: ${c}` : `${name} liked your post`;
    ph.d.ig.notifs.unshift({ text, at: Date.now() }); ph.d.ig.notifs.length = Math.min(ph.d.ig.notifs.length, 60); ph.save();
    if (i % 2 === 0 || c) ph.notify('Instagram', text, () => { ph.openApp('instagram'); ph.swap(() => igAct(ph)); }, 'instagram');
  }));
}
function igAct(ph: Phone) {
  const n = ph.d.ig.notifs;
  igFrame(ph, 'act', n.length ? `<div class="list">${n.map(x => `<div class="row"><span>${esc(x.text)}</span><small class="when">${ago(x.at)}</small></div>`).join('')}</div>` : '<div class="emptybig"><b>No activity yet</b><p>Post a photo and the bros will show up here.</p></div>', '<b>Activity</b>');
}
function igMe(ph: Phone) {
  const posts = ph.d.ig.posts;
  igFrame(ph, 'me', `<div class="igme"><span class="av" style="--s:5em;background:#334155">😎</span><div class="igstats"><span><b>${posts.length}</b><small>posts</small></span><span><b>${ph.d.ig.followers}</b><small>followers</small></span><span><b>318</b><small>following</small></span></div></div>
    <p class="igbio"><b>me</b><br>gym · Cairo · family first</p>
    ${posts.length ? `<div class="pgrid">${posts.map(p => `<button data-f data-fid="mp-${p.id}" data-mp="${p.id}"><img src="${ph.photo(p.img)?.url ?? ''}" alt=""></button>`).join('')}</div>` : '<div class="emptybig"><b>Share your first photo</b><button class="pri" data-f data-fid="first" data-first>New post</button></div>'}`, '<b>me</b><span></span><span></span>');
  ph.on('[data-first]', () => ph.swap(() => igNew(ph)));
  ph.on('[data-mp]', el => ph.go(() => igMine(ph, el.dataset.mp!)));
}
function igMine(ph: Phone, id: string) {
  const p = ph.d.ig.posts.find(x => x.id === id); if (!p) { ph.back(); return; }
  const fp: FeedPost = { ...myPost(p), img: ph.photo(p.img)?.url }; feedIndex.set(fp.id, fp);
  ph.page('Post', `<div class="feed">${postHtml(ph, fp)}</div><div class="vlist"><button class="danger" data-f data-fid="dp" data-delpost>Delete post</button></div>`);
  bindPosts(ph, ph.appEl);
  ph.on('[data-delpost]', el => { if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Tap again to delete'; return; } ph.d.ig.posts = ph.d.ig.posts.filter(x => x.id !== id); ph.save(); ph.back(); });
}
/** From Photos: share a photo to Instagram. */
export function igShare(ph: Phone, p: Photo) { ph.app = 'instagram'; ph.go(() => igCompose(ph, p)); }

// ================================================================================================ SNAPCHAT
const SNAP_FRIENDS = ['omar', 'maher', 'youssef', 'zad', 'mohamed', 'karma'];
const STREAK0: Record<string, number> = { omar: 212, maher: 87, youssef: 34, zad: 151, mohamed: 9, karma: 3 };
function snapFrame(ph: Phone, tab: 'chat' | 'cam' | 'stories', body: string, head: string) {
  ph.appEl.innerHTML = `<div class="sc ${tab}"><div class="schead">${head}</div><div class="scbody">${body}</div><div class="sctabs">${[['chat', '💬', 'Chat'], ['cam', '◎', 'Camera'], ['stories', '👥', 'Stories']].map(([id, i, l]) => `<button data-f data-fid="sc-${id}" data-sct="${id}" class="${id === tab ? 'on' : ''}" title="${l}">${i}<small>${l}</small></button>`).join('')}</div></div>`;
  ph.on('[data-sct]', el => { const t = el.dataset.sct!; ph.swap(() => (t === 'chat' ? snapChat : t === 'cam' ? snapCam : snapStories)(ph)); });
}
const streak = (ph: Phone, id: string) => ph.d.snap.streak[id] ?? STREAK0[id] ?? 0;
function snapCam(ph: Phone) {
  ph.app = 'snapchat';
  snapFrame(ph, 'cam', `<div class="camvf sccam"><canvas class="vf"></canvas><div class="camflash"></div></div><button class="shutter snapbtn" data-f data-fid="snapshut" data-shut title="Snap (Space)"></button>`, '<b class="sclogo">Snapchat</b>');
  ph.vf = ph.appEl.querySelector('.vf'); ph.vfZoom = 1; ph.vfFilter = 'none';
  const shoot = () => { ph.sound('shutter'); const fl = ph.appEl.querySelector<HTMLElement>('.camflash'); fl?.classList.remove('go'); void fl?.offsetWidth; fl?.classList.add('go'); ph.takePhoto(url => { const p = ph.addPhoto(url); ph.go(() => snapEdit(ph, p)); }); };
  ph.on('[data-shut]', shoot);
  ph.keyHook = e => { if (e.code === 'Space') { shoot(); return true; } return false; };
}
function snapEdit(ph: Phone, p: Photo) {
  ph.appEl.innerHTML = `<div class="snapedit"><img src="${p.url}" alt=""><input class="sncap" maxlength="60" placeholder="Add a caption…"><div class="snbot"><button data-f data-fid="snx" data-x>✕</button><button class="pri" data-f data-fid="snto" data-to>Send To ➤</button></div></div>`;
  ph.on('[data-x]', () => ph.back());
  ph.on('[data-to]', () => { const cap = ph.appEl.querySelector<HTMLInputElement>('.sncap')!.value.trim(); ph.go(() => snapSendTo(ph, p, cap)); });
  setTimeout(() => ph.appEl.querySelector<HTMLInputElement>('.sncap')?.focus(), 60);
}
function snapSendTo(ph: Phone, p: Photo, cap: string) {
  const sel = new Set<string>();
  const friends = SNAP_FRIENDS.filter(f => ph.alive(f));
  ph.page('Send To…', `<div class="list"><button class="row" data-f data-fid="sn-story" data-pick="story"><span class="av" style="--s:2.2em;background:#334155">😎</span><span><b>My Story</b><small>friends can see it for 24h</small></span><i class="chk"></i></button>
    ${friends.map(f => `<button class="row" data-f data-fid="sn-${f}" data-pick="${f}">${ph.avatar(ph.contact(f), 2.2)}<span><b>${esc(ph.contact(f)!.name)}</b><small>${streak(ph, f) ? '🔥 ' + streak(ph, f) : ''}</small></span><i class="chk"></i></button>`).join('')}</div>`);
  ph.appEl.querySelector('.pg')!.insertAdjacentHTML('beforeend', '<div class="vlist sendbar"><button class="pri" data-f data-fid="snsend" data-send disabled>Send ➤</button></div>');
  const btn = ph.appEl.querySelector<HTMLButtonElement>('[data-send]')!;
  ph.on('[data-pick]', el => { const k = el.dataset.pick!; if (sel.has(k)) sel.delete(k); else sel.add(k); el.classList.toggle('on', sel.has(k)); btn.disabled = !sel.size; btn.textContent = sel.size ? `Send to ${sel.size} ➤` : 'Send ➤'; });
  ph.on('[data-send]', () => {
    if (!sel.size) return;
    for (const k of sel) { if (k === 'story') addStory(ph, p, 'snap'); else sendSnap(ph, k, p, cap); }
    ph.sound('send'); ph.stack.length = 0; ph.go(() => snapChat(ph));
  });
}
function sendSnap(ph: Phone, f: string, p: Photo, cap: string) {
  const s = ph.d.snap, today = new Date().toDateString();
  s.status[f] = 'sent'; (s.chat[f] ??= []).push({ from: 'me', text: cap ? `📸 Snap: ${cap}` : '📸 Snap', at: Date.now() });
  if (s.day[f] !== today) { s.day[f] = today; s.streak[f] = streak(ph, f) + 1; }
  ph.save();
  later(ph, 6 + Math.random() * 10, () => { if (ph.d.snap.status[f] === 'sent') ph.d.snap.status[f] = 'opened'; ph.save(); if (ph.app === 'snapchat') ph.refresh(); });
  later(ph, 25 + Math.random() * 45, () => { // they snap back
    const a = acct(f), kind = a.kinds[Math.floor(Math.random() * a.kinds.length)];
    const capBack = f === 'karma' ? pick(['look 🦄', 'my drawing', 'hiii']) : pick(['bro 😂', 'here rn', 'pull up', 'leg day 😵', 'dinner 🔥', 'u up?']);
    ph.d.snap.inbox[f] = { img: `${kind}:${Date.now() % 100000}`, cap: capBack, at: Date.now() }; ph.d.snap.status[f] = 'new'; ph.save();
    ph.notify(ph.contact(f)!.name, 'sent you a Snap', () => { ph.openApp('snapchat'); ph.swap(() => snapChat(ph)); }, 'snapchat');
    if (ph.app === 'snapchat') ph.refresh();
  });
}
function snapChat(ph: Phone) {
  ph.app = 'snapchat';
  const s = ph.d.snap, friends = SNAP_FRIENDS.filter(f => ph.alive(f));
  const st = (f: string) => { const v = s.status[f] ?? ''; return v === 'new' ? '<i class="sn new">■</i> New Snap' : v === 'sent' ? '<i class="sn sent">➤</i> Delivered' : v === 'opened' ? '<i class="sn op">▷</i> Opened' : v === 'seen' ? '<i class="sn seen">□</i> Received' : 'Tap to chat'; };
  snapFrame(ph, 'chat', `<div class="list">${friends.map(f => `<button class="row" data-f data-fid="scf-${f}" data-fr="${f}">${ph.avatar(ph.contact(f), 2.4)}<span><b>${esc(ph.contact(f)!.name)}</b><small>${st(f)}</small></span><small class="streak">${streak(ph, f) ? '🔥' + streak(ph, f) : ''}</small></button>`).join('')}</div>`, '<b>Chat</b><span></span><button data-f data-fid="sccam2" data-cam2 title="Camera">◎</button>');
  ph.on('[data-cam2]', () => ph.swap(() => snapCam(ph)));
  ph.on('[data-fr]', el => { const f = el.dataset.fr!; if (s.status[f] === 'new' && s.inbox[f]) ph.go(() => openSnap(ph, f)); else ph.go(() => snapThread(ph, f)); });
}
function openSnap(ph: Phone, f: string) {
  const sn = ph.d.snap.inbox[f]; if (!sn) { ph.back(); return; }
  const [kind, seed] = sn.img.split(':');
  ph.appEl.innerHTML = `<div class="story"><canvas class="scv"></canvas><div class="shead">${ph.avatar(ph.contact(f), 1.9)}<b>${esc(ph.contact(f)!.name)}</b><small>${ago(sn.at)}</small><span class="sncount">5</span></div>${sn.cap ? `<div class="sncapshow">${esc(sn.cap)}</div>` : ''}<div class="stapr full"></div></div>`;
  const cv = ph.appEl.querySelector<HTMLCanvasElement>('.scv')!, x = cv.getContext('2d')!; let t = 0;
  const done = () => { ph.d.snap.status[f] = 'seen'; ph.d.snap.inbox[f] = null; ph.save(); ph.swap(() => snapThread(ph, f)); };
  ph.onTick = dt => { t += dt; const w = cv.clientWidth, h = cv.clientHeight; if (w && cv.width !== w) { cv.width = w; cv.height = h; } if (w) draw(x, kind as Kind, cv.width, cv.height, t, +seed); const c = ph.appEl.querySelector('.sncount'); if (c) c.textContent = String(Math.max(0, Math.ceil(5 - t))); if (t >= 5) { t = -99; done(); } };
  ph.on('.stapr', done);
}
function snapThread(ph: Phone, f: string) {
  const s = ph.d.snap, msgs = s.chat[f] ?? [];
  ph.page(esc(ph.contact(f)!.name), `<div class="msgs snapmsgs">${msgs.map(m => `<div class="snm ${m.from === 'me' ? 'me' : 'them'}"><small>${m.from === 'me' ? 'ME' : esc(ph.contact(f)!.name.split(' ')[0].toUpperCase())}</small><p>${esc(m.text ?? '')}</p></div>`).join('') || '<p class="empty">Say hi, or send a Snap 📸</p>'}</div>`, { cls: 'thread', right: `<button data-f data-fid="stcam" data-cam>📸</button>` });
  ph.appEl.querySelector('.pg')!.insertAdjacentHTML('beforeend', '<div class="mbar"><input class="min" maxlength="200" placeholder="Send a chat"><button class="msend" data-f data-fid="snsnd" data-snd>↑</button></div>');
  const inp = ph.appEl.querySelector<HTMLInputElement>('.min')!;
  const send = () => {
    const t = inp.value.trim(); if (!t) return;
    (s.chat[f] ??= []).push({ from: 'me', text: t, at: Date.now() }); ph.save(); ph.sound('send'); ph.refresh();
    later(ph, 2 + Math.random() * 4, () => { const r = ph.reply(f, t); (s.chat[f] ??= []).push({ from: f, text: r, at: Date.now() }); ph.save(); if (ph.app === 'snapchat' && ph.appEl.querySelector('.snapmsgs')) ph.refresh(); else ph.notify(ph.contact(f)!.name, r, () => { ph.openApp('snapchat'); ph.go(() => snapThread(ph, f)); }, 'snapchat'); });
  };
  ph.on('[data-snd]', send); ph.enter('.min', send);
  ph.on('[data-cam]', () => ph.swap(() => snapCam(ph)));
  const box = ph.appEl.querySelector('.msgs')!; box.scrollTop = box.scrollHeight;
}
function snapStories(ph: Phone) {
  ph.app = 'snapchat';
  const ids = storyPeople(ph).filter(id => SNAP_FRIENDS.includes(id));
  snapFrame(ph, 'stories', `<p class="psub">Friends</p><div class="stories grid">${storyRing(ph, 'me', 'snap')}${ids.map(id => storyRing(ph, id, 'snap')).join('')}</div>
    <p class="psub">Discover</p><div class="disc">${['views', 'kitties', 'cars', 'eats'].map(id => { const a = acct(id); return `<button data-f data-fid="dc-${id}" data-dc="${id}"><img src="${artUrl(a.kinds[0], id.length * 99, 200, 300)}" alt=""><b>${esc(a.name)}</b></button>`; }).join('')}</div>`, '<b>Stories</b>');
  bindStories(ph, 'snap');
  ph.on('[data-dc]', el => ph.go(() => storyView(ph, [el.dataset.dc!], 0, 'snap')));
}
/** From Photos: send a photo as a Snap. */
export function snapShare(ph: Phone, p: Photo) { ph.app = 'snapchat'; ph.go(() => snapSendTo(ph, p, '')); }

// ------------------------------------------------------------------------------------------------ timing
const timers: { t: number; fn: () => void }[] = [];
/** Run fn after `sec` seconds of game time (survives the phone being closed). */
function later(_ph: Phone, sec: number, fn: () => void) { timers.push({ t: sec, fn }); }
export function socialTick(_ph: Phone, dt: number) {
  for (let i = timers.length - 1; i >= 0; i--) { const x = timers[i]; x.t -= dt; if (x.t <= 0) { timers.splice(i, 1); try { x.fn(); } catch (e) { console.warn(e); } } }
}

export const socialScreens: Partial<Record<AppId, (ph: Phone) => void>> = { instagram: igHome, snapchat: snapCam };
