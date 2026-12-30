// Procedural PBR textures. Everything is generated at load time:
// no external image assets and no frames from the reference video.
import * as THREE from 'three';

export function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable value noise on an n×n lattice. */
export class Noise {
  private g: Float32Array;
  constructor(private n: number, seed: number) {
    const r = mulberry(seed);
    this.g = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) this.g[i] = r();
  }
  v(x: number, y: number) {
    const n = this.n;
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % n) + n) % n, y0 = ((yi % n) + n) % n;
    const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = this.g[y0 * n + x0], b = this.g[y0 * n + x1], c = this.g[y1 * n + x0], d = this.g[y1 * n + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  fbm(x: number, y: number, oct = 4) {
    let s = 0, a = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) { s += a * this.v(x * f, y * f); norm += a; a *= 0.5; f *= 2; }
    return s / norm;
  }
}

export interface TexSet { map: THREE.Texture; normalMap?: THREE.Texture; roughnessMap?: THREE.Texture; }
type RGB = [number, number, number];

export const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (e0: number, e1: number, x: number) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

class Surf {
  col: Uint8ClampedArray; h: Float32Array; r: Float32Array;
  constructor(public w: number, public hgt: number = w) {
    this.col = new Uint8ClampedArray(w * this.hgt * 4);
    this.h = new Float32Array(w * this.hgt);
    this.r = new Float32Array(w * this.hgt);
  }
  set(i: number, c: RGB, h: number, r: number) {
    this.col[i * 4] = c[0]; this.col[i * 4 + 1] = c[1]; this.col[i * 4 + 2] = c[2]; this.col[i * 4 + 3] = 255;
    this.h[i] = h; this.r[i] = r;
  }
}

function toCanvas(w: number, h: number, data: Uint8ClampedArray) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.putImageData(new ImageData(data as unknown as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  return c;
}

function tex(c: HTMLCanvasElement, srgb: boolean) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function finish(s: Surf, normalStrength: number): TexSet {
  const { w, hgt: H } = s;
  const nrm = new Uint8ClampedArray(w * H * 4);
  const rgh = new Uint8ClampedArray(w * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const l = s.h[y * w + ((x - 1 + w) % w)], rr = s.h[y * w + ((x + 1) % w)];
    const u = s.h[((y - 1 + H) % H) * w + x], d = s.h[((y + 1) % H) * w + x];
    let nx = -(rr - l) * normalStrength, ny = (d - u) * normalStrength, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    nrm[i * 4] = (nx * 0.5 + 0.5) * 255; nrm[i * 4 + 1] = (ny * 0.5 + 0.5) * 255; nrm[i * 4 + 2] = (nz * 0.5 + 0.5) * 255; nrm[i * 4 + 3] = 255;
    const rv = clamp01(s.r[i]) * 255;
    rgh[i * 4] = rv; rgh[i * 4 + 1] = rv; rgh[i * 4 + 2] = rv; rgh[i * 4 + 3] = 255;
  }
  return {
    map: tex(toCanvas(w, H, s.col), true),
    normalMap: tex(toCanvas(w, H, nrm), false),
    roughnessMap: tex(toCanvas(w, H, rgh), false),
  };
}

/** Build a TexSet from a painted canvas, deriving height from luminance. */
export function fromCanvas(c: HTMLCanvasElement, normalStrength = 1.5, rough = 0.8, roughVar = 0.1, seed = 1): TexSet {
  const ctx = c.getContext('2d')!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const s = new Surf(c.width, c.height);
  const nz = new Noise(32, seed);
  for (let i = 0; i < c.width * c.height; i++) {
    const r = img.data[i * 4], g = img.data[i * 4 + 1], b = img.data[i * 4 + 2];
    const lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
    const x = i % c.width, y = (i / c.width) | 0;
    const n = nz.fbm((x / c.width) * 32, (y / c.height) * 32, 3);
    s.set(i, [r, g, b], lum * 0.6 + n * 0.4, rough + (n - 0.5) * roughVar);
  }
  return finish(s, normalStrength);
}

export function canvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

/** Draw a shape at x,y and at its wrapped copies, so the pattern tiles. */
function wrapDraw(w: number, h: number, x: number, y: number, pad: number, fn: (x: number, y: number) => void) {
  for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
    const X = x + ox, Y = y + oy;
    if (X > -pad && X < w + pad && Y > -pad && Y < h + pad) fn(X, Y);
  }
}

// ---------------------------------------------------------------- generators

export interface TileOpts {
  px?: number; nx: number; ny?: number; base: string; vary?: number; grout: string; gw?: number;
  marble?: number; rough?: number; groutRough?: number; seed?: number; stagger?: boolean; bevel?: number; dirt?: number;
}
export function tiles(o: TileOpts): TexSet {
  const W = o.px ?? 512, ny = o.ny ?? o.nx;
  const s = new Surf(W);
  const base = hex(o.base), grout = hex(o.grout);
  const rnd = mulberry(o.seed ?? 7);
  const tileTint: number[] = []; for (let i = 0; i < 256; i++) tileTint.push(rnd());
  const nz = new Noise(64, (o.seed ?? 7) + 3);
  const gw = o.gw ?? 0.012, bevel = o.bevel ?? 0.02;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const fy = (y / W) * ny; const row = Math.floor(fy);
    const off = o.stagger && row % 2 ? 0.5 : 0;
    const fx = (x / W) * o.nx + off; const col = Math.floor(fx);
    const tx = fx - col, ty = fy - row;
    const ex = Math.min(tx, 1 - tx) / o.nx * W / W, ey = Math.min(ty, 1 - ty) / ny;
    const edge = Math.min(Math.min(tx, 1 - tx) / o.nx, Math.min(ty, 1 - ty) / ny); // in texture units
    void ex; void ey;
    const id = ((col % o.nx) + o.nx) % o.nx + row * 17;
    const tint = (tileTint[id % 256] - 0.5) * (o.vary ?? 0.06);
    const u = x / W, v = y / W;
    const n = nz.fbm(u * 16, v * 16, 4);
    if (edge < gw) {
      const g = mix(grout, [30, 25, 20], n * 0.25 + (o.dirt ?? 0) * 0.3);
      s.set(i, g, -1, o.groutRough ?? 0.95);
    } else {
      let c: RGB = [base[0] * (1 + tint), base[1] * (1 + tint), base[2] * (1 + tint)];
      if (o.marble) {
        const m = nz.fbm(u * 6 + id * 1.7, v * 6 + id * 0.9, 5);
        const vein = Math.pow(1 - Math.abs(Math.sin((u * 5 + v * 3 + m * 4 + id) * Math.PI)), 12);
        c = mix(c, [base[0] * 0.78, base[1] * 0.74, base[2] * 0.68], vein * o.marble + (m - 0.5) * 0.25 * o.marble);
        c = mix(c, [255, 252, 245], Math.max(0, n - 0.62) * 0.4 * o.marble);
      } else {
        c = mix(c, [base[0] * 0.9, base[1] * 0.9, base[2] * 0.9], (n - 0.5) * 0.4);
      }
      const bev = smooth(0, bevel / Math.max(o.nx, ny), edge - gw);
      const dirt = (o.dirt ?? 0) * Math.pow(1 - bev, 2) * 0.25;
      c = mix(c, [60, 50, 40], dirt);
      s.set(i, c, bev * 0.8 + n * 0.04, (o.rough ?? 0.3) + (n - 0.5) * 0.12 + (1 - bev) * 0.1);
    }
  }
  return finish(s, 3);
}

export interface WoodOpts { base: string; dark: string; seed?: number; rough?: number; scale?: number; planks?: number; px?: number; figure?: number; }
export function wood(o: WoodOpts): TexSet {
  const W = o.px ?? 512; const s = new Surf(W);
  const base = hex(o.base), dark = hex(o.dark);
  const nz = new Noise(64, o.seed ?? 11), nz2 = new Noise(16, (o.seed ?? 11) + 9);
  const sc = o.scale ?? 1;
  const planks = o.planks ?? 0;
  const prand = mulberry((o.seed ?? 11) * 3); const pOff: number[] = []; for (let i = 0; i < 64; i++) pOff.push(prand());
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; const u = x / W, v = y / W;
    let pv = v, seam = 1, pid = 0;
    if (planks) { const fp = v * planks; pid = Math.floor(fp); pv = fp - pid; seam = smooth(0, 0.03, Math.min(pv, 1 - pv)); }
    const warp = nz2.fbm(u * 4, v * 4 + pid, 3) * 3;
    const g = nz.fbm(u * 2 * sc + pOff[pid % 64] * 7, (v * 40 * sc + warp), 4);
    const rings = 0.5 + 0.5 * Math.sin((v * 60 * sc + warp * 6 + g * 4) * (o.figure ?? 1));
    const t = clamp01(g * 0.7 + rings * 0.35 - 0.1);
    let c = mix(dark, base, t);
    c = mix(c, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], 1 - seam);
    s.set(i, c, t * 0.5 + seam * 0.5, (o.rough ?? 0.45) + (1 - t) * 0.1);
  }
  return finish(s, 2);
}

export interface FabricOpts { base: string; vary?: number; seed?: number; rough?: number; weave?: number; pile?: number; px?: number; }
export function fabric(o: FabricOpts): TexSet {
  const W = o.px ?? 256; const s = new Surf(W);
  const base = hex(o.base); const nz = new Noise(32, o.seed ?? 5);
  const wv = o.weave ?? 64;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; const u = x / W, v = y / W;
    const n = nz.fbm(u * 8, v * 8, 4);
    const pile = (o.pile ?? 0) * (nz.v(u * 32, v * 32) - 0.5);
    const weave = 0.5 + 0.25 * (Math.sin(u * wv * Math.PI * 2) * Math.sin(v * wv * Math.PI * 2));
    const t = (n - 0.5) * (o.vary ?? 0.15) + pile * 0.5;
    const c: RGB = [base[0] * (1 + t), base[1] * (1 + t), base[2] * (1 + t)];
    s.set(i, c, weave * 0.4 + n * 0.6 + pile, (o.rough ?? 0.9) + (n - 0.5) * 0.08);
  }
  return finish(s, 1.2);
}

export function plaster(base: string, seed = 3, vary = 0.04, rough = 0.92): TexSet {
  const W = 512; const s = new Surf(W);
  const b = hex(base); const nz = new Noise(64, seed);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; const u = x / W, v = y / W;
    const n = nz.fbm(u * 8, v * 8, 5), fine = nz.v(u * 64, v * 64);
    const t = (n - 0.5) * vary * 2 + (fine - 0.5) * vary * 0.5;
    s.set(i, [b[0] * (1 + t), b[1] * (1 + t), b[2] * (1 + t)], n * 0.6 + fine * 0.15, rough + (n - 0.5) * 0.05);
  }
  return finish(s, 0.9);
}

export function brushed(base: string, seed = 2, rough = 0.35): TexSet {
  const W = 256; const s = new Surf(W);
  const b = hex(base); const nz = new Noise(64, seed);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; const u = x / W, v = y / W;
    const n = nz.fbm(u * 2, v * 64, 3);
    const t = (n - 0.5) * 0.12;
    s.set(i, [b[0] * (1 + t), b[1] * (1 + t), b[2] * (1 + t)], n * 0.2, rough + (n - 0.5) * 0.15);
  }
  return finish(s, 0.4);
}

export function crumpled(base: string, seed = 4): TexSet {
  const W = 256; const s = new Surf(W);
  const b = hex(base); const nz = new Noise(16, seed);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; const u = x / W, v = y / W;
    const n = Math.abs(nz.fbm(u * 6, v * 6, 5) - 0.5) * 2;
    s.set(i, [b[0] * (0.85 + n * 0.3), b[1] * (0.85 + n * 0.3), b[2] * (0.85 + n * 0.3)], 1 - n, 0.3 + n * 0.3);
  }
  return finish(s, 6);
}

// ------------------------------------------------------- painted patterns

/** Gold damask on dark brown: lounge feature wall. */
export function damask(bg: string, fg: string): TexSet {
  const W = 512; const [c, x] = canvas(W);
  x.fillStyle = bg; x.fillRect(0, 0, W, W);
  const motif = (cx: number, cy: number, s: number) => {
    x.save(); x.translate(cx, cy); x.scale(s, s);
    for (const side of [1, -1]) {
      x.save(); x.scale(side, 1);
      x.beginPath();
      x.moveTo(0, -120);
      x.bezierCurveTo(30, -100, 25, -70, 8, -55);
      x.bezierCurveTo(50, -70, 85, -40, 60, -5);
      x.bezierCurveTo(95, 10, 90, 55, 50, 60);
      x.bezierCurveTo(60, 85, 35, 110, 0, 125);
      x.lineTo(0, 100);
      x.bezierCurveTo(20, 85, 30, 70, 20, 55);
      x.bezierCurveTo(50, 40, 50, 15, 30, 10);
      x.bezierCurveTo(45, -20, 25, -40, 5, -30);
      x.closePath(); x.fill();
      x.beginPath(); x.ellipse(70, -60, 10, 22, 0.6, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(75, 80, 8, 18, -0.5, 0, Math.PI * 2); x.fill();
      x.restore();
    }
    x.beginPath(); x.arc(0, 0, 14, 0, Math.PI * 2); x.fill();
    x.restore();
  };
  x.fillStyle = fg;
  for (const [mx, my] of [[128, 128], [384, 384]]) wrapDraw(W, W, mx, my, 140, (a, b) => motif(a, b, 0.95));
  x.globalAlpha = 0.35;
  for (const [mx, my] of [[384, 128], [128, 384]]) wrapDraw(W, W, mx, my, 60, (a, b) => { x.beginPath(); x.arc(a, b, 26, 0, Math.PI * 2); x.fill(); });
  x.globalAlpha = 1;
  return fromCanvas(c, 2.5, 0.55, 0.2, 21);
}

/** Plum wallpaper with gold botanical branches: corridor entrance. */
export function botanical(bg: string, fg: string, seed = 31): TexSet {
  const W = 512; const [c, x] = canvas(W);
  x.fillStyle = bg; x.fillRect(0, 0, W, W);
  const r = mulberry(seed);
  x.strokeStyle = fg; x.fillStyle = fg; x.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const sx = r() * W, sy = r() * W;
    const pts: [number, number][] = [[sx, sy]];
    let a = r() * Math.PI * 2;
    for (let j = 0; j < 6; j++) { a += (r() - 0.5) * 1.2; const p = pts[pts.length - 1]; pts.push([p[0] + Math.cos(a) * 40, p[1] + Math.sin(a) * 40]); }
    wrapDraw(W, W, 0, 0, W, (ox, oy) => {
      x.lineWidth = 4; x.beginPath(); x.moveTo(pts[0][0] + ox, pts[0][1] + oy);
      for (const p of pts.slice(1)) x.lineTo(p[0] + ox, p[1] + oy);
      x.stroke();
      for (let j = 1; j < pts.length; j++) {
        const p = pts[j];
        for (const side of [-1, 1]) {
          x.save(); x.translate(p[0] + ox, p[1] + oy); x.rotate(a + side * 0.9 + j);
          x.beginPath(); x.ellipse(14, 0, 16, 6, 0, 0, Math.PI * 2); x.fill(); x.restore();
        }
        if (j % 3 === 0) {
          x.save(); x.translate(p[0] + ox, p[1] + oy);
          for (let q = 0; q < 6; q++) { x.rotate(Math.PI / 3); x.beginPath(); x.ellipse(10, 0, 10, 5, 0, 0, Math.PI * 2); x.fill(); }
          x.restore();
        }
      }
    });
  }
  return fromCanvas(c, 2, 0.6, 0.2, seed);
}

/** Ochre curtain fabric with a brown leaf print: study bedroom. */
export function leafPrint(seed = 41): TexSet {
  const W = 512; const [c, x] = canvas(W);
  const g = x.createLinearGradient(0, 0, W, W); g.addColorStop(0, '#d9a91c'); g.addColorStop(0.5, '#e8bd2a'); g.addColorStop(1, '#c98f1a');
  x.fillStyle = g; x.fillRect(0, 0, W, W);
  const r = mulberry(seed);
  for (let k = 0; k < 26; k++) {
    const px = r() * W, py = r() * W, rot = r() * Math.PI * 2, sc = 0.6 + r() * 0.7;
    const col = r() < 0.6 ? '#5a3214' : r() < 0.5 ? '#b5651d' : '#8fa33a';
    wrapDraw(W, W, px, py, 80, (a, b) => {
      x.save(); x.translate(a, b); x.rotate(rot); x.scale(sc, sc); x.fillStyle = col;
      x.beginPath(); x.moveTo(0, -50);
      x.bezierCurveTo(30, -30, 30, 20, 0, 50); x.bezierCurveTo(-30, 20, -30, -30, 0, -50); x.fill();
      x.strokeStyle = '#e8bd2a'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -45); x.lineTo(0, 45); x.stroke();
      for (let q = -3; q <= 3; q++) { x.beginPath(); x.moveTo(0, q * 12); x.lineTo(16, q * 12 - 10); x.moveTo(0, q * 12); x.lineTo(-16, q * 12 - 10); x.stroke(); }
      x.restore();
    });
  }
  return fromCanvas(c, 1, 0.9, 0.05, seed);
}

/** Patchwork kilim runner (one square = one repeat). */
export function patchwork(seed = 51): TexSet {
  const W = 512; const [c, x] = canvas(W);
  const pal = ['#2f4a6d', '#6b7f8f', '#a14a2a', '#d9cdb4', '#3d3a38', '#7a5a3a', '#4f6b5a', '#b98a5a', '#8c2f2f'];
  const r = mulberry(seed);
  const n = 4, s = W / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = pal[Math.floor(r() * pal.length)], b = pal[Math.floor(r() * pal.length)];
    x.fillStyle = a; x.fillRect(i * s, j * s, s, s);
    x.fillStyle = b; const kind = Math.floor(r() * 4);
    if (kind === 0) for (let q = 0; q < 6; q++) x.fillRect(i * s, j * s + q * s / 6, s, s / 14);
    else if (kind === 1) { x.beginPath(); x.moveTo(i * s + s / 2, j * s + 8); x.lineTo(i * s + s - 8, j * s + s / 2); x.lineTo(i * s + s / 2, j * s + s - 8); x.lineTo(i * s + 8, j * s + s / 2); x.fill(); }
    else if (kind === 2) for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) if ((q + p) % 2) x.fillRect(i * s + q * s / 4, j * s + p * s / 4, s / 4, s / 4);
    else { x.lineWidth = 6; x.strokeStyle = b; x.strokeRect(i * s + 10, j * s + 10, s - 20, s - 20); x.strokeRect(i * s + 26, j * s + 26, s - 52, s - 52); }
    x.globalAlpha = 0.18; x.fillStyle = '#000';
    for (let q = 0; q < 220; q++) x.fillRect(i * s + r() * s, j * s + r() * s, 2, 2);
    x.globalAlpha = 1;
  }
  return fromCanvas(c, 2.5, 0.95, 0.05, seed);
}

/** Burgundy salon rug with cream border and three medallions. Use with 0..1 UVs. */
export function medallionRug(): TexSet {
  const [c, x] = canvas(1024, 682);
  x.fillStyle = '#e6d8bb'; x.fillRect(0, 0, 1024, 682);
  x.fillStyle = '#7d1424'; x.fillRect(40, 40, 944, 602);
  x.strokeStyle = '#e6d8bb'; x.lineWidth = 4; x.strokeRect(70, 70, 884, 542);
  x.fillStyle = '#c9a24a';
  for (let k = 0; k < 40; k++) { x.beginPath(); x.arc(55 + k * 23.6, 55, 5, 0, 7); x.fill(); x.beginPath(); x.arc(55 + k * 23.6, 627, 5, 0, 7); x.fill(); }
  for (let m = 0; m < 3; m++) {
    const cx = 512 + (m - 1) * 220, cy = 341;
    x.fillStyle = '#e6d8bb'; x.fillRect(cx - 80, cy - 80, 160, 160);
    x.fillStyle = '#7d1424'; x.fillRect(cx - 64, cy - 64, 128, 128);
    x.fillStyle = '#c9a24a';
    x.beginPath(); x.moveTo(cx, cy - 56); x.lineTo(cx + 56, cy); x.lineTo(cx, cy + 56); x.lineTo(cx - 56, cy); x.fill();
    x.fillStyle = '#e6d8bb'; x.beginPath(); x.arc(cx, cy, 18, 0, 7); x.fill();
  }
  const r = mulberry(61); x.globalAlpha = 0.12; x.fillStyle = '#000';
  for (let q = 0; q < 4000; q++) x.fillRect(r() * 1024, r() * 682, 2, 2);
  x.globalAlpha = 1;
  return fromCanvas(c, 2, 0.95, 0.05, 61);
}

/** Faded grey-beige ornamental rug under the dining table. */
export function fadedRug(): TexSet {
  const [c, x] = canvas(1024, 682);
  x.fillStyle = '#a9a196'; x.fillRect(0, 0, 1024, 682);
  const r = mulberry(71);
  x.strokeStyle = '#7d756c'; x.lineWidth = 10; x.strokeRect(30, 30, 964, 622); x.lineWidth = 3; x.strokeRect(55, 55, 914, 572);
  x.globalAlpha = 0.45;
  for (let k = 0; k < 60; k++) {
    x.fillStyle = r() < 0.5 ? '#c9bfb2' : '#8a6f6a';
    x.save(); x.translate(100 + r() * 824, 100 + r() * 482); x.rotate(r() * 3);
    x.beginPath(); x.ellipse(0, 0, 20 + r() * 50, 8 + r() * 20, 0, 0, 7); x.fill(); x.restore();
  }
  x.globalAlpha = 0.25; x.fillStyle = '#fff';
  for (let q = 0; q < 6000; q++) x.fillRect(r() * 1024, r() * 682, 2, 1);
  x.globalAlpha = 1;
  return fromCanvas(c, 1.5, 0.95, 0.05, 71);
}

export function stripes(colors: string[], seed = 81): TexSet {
  const W = 256; const [c, x] = canvas(W);
  const r = mulberry(seed); let y = 0; let k = 0;
  while (y < W) { const h = 4 + r() * 14; x.fillStyle = colors[k % colors.length]; x.fillRect(0, y, W, h); y += h; k++; }
  x.globalAlpha = 0.2; x.fillStyle = '#000';
  for (let q = 0; q < 3000; q++) x.fillRect(r() * W, r() * W, 1, 2);
  x.globalAlpha = 1;
  return fromCanvas(c, 2, 0.95, 0.05, seed);
}

/** Black panel with abstract gold strokes: decorative only, not real script. */
export function plaqueTexture(): THREE.Texture {
  const [c, x] = canvas(512, 300);
  x.fillStyle = '#0d0b09'; x.fillRect(0, 0, 512, 300);
  x.strokeStyle = '#d4af56'; x.lineCap = 'round';
  const r = mulberry(91);
  for (let line = 0; line < 3; line++) {
    let px = 440, py = 80 + line * 70;
    for (let k = 0; k < 14; k++) {
      x.lineWidth = 2 + r() * 5;
      const nx = px - 18 - r() * 18, ny = 80 + line * 70 + (r() - 0.5) * 20;
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo((px + nx) / 2, py - 30 * r(), nx, ny); x.stroke();
      if (r() < 0.4) { x.beginPath(); x.arc(nx + 5, ny - 18, 2.5, 0, 7); x.fillStyle = '#d4af56'; x.fill(); }
      px = nx; py = ny;
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function clockFace(): THREE.Texture {
  const [c, x] = canvas(256);
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, '#f6efdc'); g.addColorStop(1, '#d9ccb0');
  x.fillStyle = g; x.beginPath(); x.arc(128, 128, 128, 0, 7); x.fill();
  x.fillStyle = '#2a2018';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2; const big = i % 5 === 0;
    x.save(); x.translate(128, 128); x.rotate(a); x.fillRect(-(big ? 2 : 1), -118, big ? 4 : 2, big ? 14 : 6); x.restore();
  }
  x.font = 'bold 28px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) { const a = (h / 12) * Math.PI * 2; x.fillText(String(h), 128 + Math.sin(a) * 88, 128 - Math.cos(a) * 88); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Opposite buildings and sky at night, seen through the windows. */
/** The view from the flat's windows. day = the same rooftops in Cairo daylight (sandy concrete, dark glass, blue sky). */
export function cityNight(seed: number, moon = false, day = false): THREE.Texture {
  const W = 2048, H = 1024; const [c, x] = canvas(W, H);
  const sky = x.createLinearGradient(0, 0, 0, H);
  if (day) { sky.addColorStop(0, '#5f9fd8'); sky.addColorStop(0.5, '#a9cbe6'); sky.addColorStop(0.8, '#dfe3dc'); sky.addColorStop(1, '#e6d6b8'); }
  else { sky.addColorStop(0, '#05070f'); sky.addColorStop(0.55, '#121a2e'); sky.addColorStop(0.75, '#2a2633'); sky.addColorStop(1, '#3a2a1e'); }
  x.fillStyle = sky; x.fillRect(0, 0, W, H);
  const r = mulberry(seed);
  x.fillStyle = '#ffffff';
  for (let i = 0; i < 160; i++) { x.globalAlpha = day ? 0 : r() * 0.5; if (day) r(); x.fillRect(r() * W, r() * H * 0.4, 1.5, 1.5); }
  x.globalAlpha = 1;
  if (moon && !day) {
    const mg = x.createRadialGradient(1500, 170, 10, 1500, 170, 160);
    mg.addColorStop(0, 'rgba(220,230,255,0.9)'); mg.addColorStop(0.2, 'rgba(160,180,230,0.25)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = mg; x.fillRect(1300, 0, 400, 360);
    x.fillStyle = '#eef2ff'; x.beginPath(); x.arc(1500, 170, 34, 0, 7); x.fill();
    x.fillStyle = 'rgba(160,170,200,0.35)'; x.beginPath(); x.arc(1490, 160, 8, 0, 7); x.arc(1512, 182, 6, 0, 7); x.fill();
  }
  let bx = -20;
  while (bx < W) {
    const bw = 160 + r() * 260, top = H * (0.18 + r() * 0.25);
    const tone = 20 + r() * 18;
    // daylight: Cairo's sand-coloured concrete; t2 maps the night tone onto it so the shading stays the same
    const T = (d: number, a = 0, b = 0, cc = 0) => day ? `rgb(${Math.round(150 + (tone + d) * 2.2 + a)},${Math.round(132 + (tone + d) * 2 + b)},${Math.round(104 + (tone + d) * 1.7 + cc)})` : `rgb(${tone + d + a},${tone + d + b},${tone + d + cc})`;
    x.fillStyle = day ? T(0) : `rgb(${tone + 8},${tone + 4},${tone})`; x.fillRect(bx, top, bw, H - top);
    // rooftop clutter: water tanks, dishes, antennas
    for (let k = 0; k < 4; k++) {
      const kx = bx + r() * bw; x.fillStyle = day ? T(-30) : `rgb(${tone - 6},${tone - 8},${tone - 10})`;
      if (r() < 0.5) { x.fillRect(kx, top - 18, 22, 18); } else { x.beginPath(); x.arc(kx, top - 8, 10, Math.PI, 0); x.fill(); }
      x.fillRect(kx + 10, top - 40, 2, 40);
    }
    const cols = Math.floor(bw / 46), rows = Math.floor((H - top) / 58);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const wx = bx + 14 + i * 46, wy = top + 20 + j * 58;
      const p = r();
      if (p < 0.13) { const k = r() < 0.7; x.fillStyle = day ? (k ? '#4a5866' : '#8fa9bd') : k ? '#e7a54a' : '#f3d28a'; }
      else if (p < 0.17) { x.fillStyle = day ? '#9db8cc' : '#6f8fd6'; }
      else { x.fillStyle = day ? T(-40, -10, -6, 0) : `rgb(${tone - 8},${tone - 9},${tone - 6})`; }
      x.fillRect(wx, wy, 24, 30);
      if (p < 0.17) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(wx, wy, 24, 4); }
      if (r() < 0.25) { x.fillStyle = day ? T(14, 12, 10, 8) : `rgb(${tone + 14},${tone + 12},${tone + 10})`; x.fillRect(wx - 6, wy + 30, 36, 4); }
      if (r() < 0.08) { x.fillStyle = '#d8d8d0'; x.fillRect(wx - 2, wy - 12, 28, 10); }
    }
    bx += bw + 6 + r() * 30;
  }
  const street = x.createLinearGradient(0, H * 0.85, 0, H);
  street.addColorStop(0, 'rgba(255,150,60,0)'); street.addColorStop(1, day ? 'rgba(230,210,170,0.3)' : 'rgba(255,150,60,0.35)');
  x.fillStyle = street; x.fillRect(0, H * 0.85, W, H * 0.15);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function radialTex(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 128): THREE.Texture {
  const [c, x] = canvas(size);
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/** Flashlight cookie: hot centre, faint ring, dark edge. */
export function flashlightCookie(): THREE.Texture {
  const [c, x] = canvas(256);
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, '#f4f0e6'); g.addColorStop(0.55, '#8c8a84');
  g.addColorStop(0.62, '#b8b4aa'); g.addColorStop(0.7, '#5a5854'); g.addColorStop(1, '#000000');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Torn wallpaper patch: plaster colour with a ragged alpha edge. */
export function tornPatch(): THREE.Texture {
  const [c, x] = canvas(256);
  x.clearRect(0, 0, 256, 256);
  const r = mulberry(99);
  x.beginPath();
  const pts = 40;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2; const rad = 90 + (r() - 0.5) * 40 + Math.sin(a * 3) * 14;
    const px = 128 + Math.cos(a) * rad * 0.8, py = 128 + Math.sin(a) * rad;
    if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
  }
  x.closePath();
  x.fillStyle = '#d8cdb8'; x.fill();
  x.strokeStyle = '#f1ead9'; x.lineWidth = 5; x.stroke();
  x.globalAlpha = 0.25; x.fillStyle = '#7a6a55';
  for (let q = 0; q < 900; q++) x.fillRect(40 + r() * 176, 30 + r() * 196, 2, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
