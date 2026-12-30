// Cairo apartment blocks: plaster fronts painted over real plaster photos (Poly Haven, CC0), in the city's sand,
// ochre, grey, cream and dusty-rose tones. Glass windows (they reflect the sky by day), wooden shutters open, half
// or closed, balconies stacked up a column with railings and the odd satellite dish, AC units with drip stains,
// dust and grime under the sills. A shine map makes the glass glossy and the plaster matte; a glow map lights some
// windows at night only. Street level is a row of small shops with plain painted signs and rolling shutters.
import * as THREE from 'three';
import { mulberry } from './textures';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { photoImage, photoTex, type PhotoSet } from './photo';

const COLS = 4, FLOORS = 6, COL_W = 4.75, FLOOR_H = 3.2;
const TILE_W = COLS * COL_W, TILE_H = FLOORS * FLOOR_H; // metres one copy of a front covers
export const SHOP_H = 3.6;                               // the shop row's height
const MW = 640, MH = 768;                                // colour canvas (the others are half size)

interface Variant { wall: string; plaster: PhotoSet; shutter: string; frame: string; balcony: number; seed: number }
const VARIANTS: Variant[] = [
  { wall: '#d6c09c', plaster: 'white_plaster_02', shutter: '#6b4a2e', frame: '#ebe2d2', balcony: 0.5, seed: 11 },  // sand
  { wall: '#caa877', plaster: 'brushed_concrete', shutter: '#3f5a3a', frame: '#efe6d2', balcony: 0.35, seed: 23 }, // ochre, green shutters
  { wall: '#b9b2a6', plaster: 'brushed_concrete', shutter: '#5a4634', frame: '#dcd7cd', balcony: 0.6, seed: 37 },  // grey block
  { wall: '#ddcdb4', plaster: 'white_plaster_02', shutter: '#7a5536', frame: '#f4efe4', balcony: 0.45, seed: 41 }, // pale cream
  { wall: '#c9a592', plaster: 'worn_plaster_wall', shutter: '#4a3a2c', frame: '#eee4d8', balcony: 0.5, seed: 53 }, // dusty rose, an older block
];
const DETAIL = 6; // plaster photo copies across (and up) one front tile, so the colour and the bumps line up

/** The photo as neutral grey detail around mid-grey: soft-light keeps each building's own paint colour. */
const details = new Map<HTMLImageElement, HTMLCanvasElement>();
function detail(img: HTMLImageElement, strength: number) {
  let cv = details.get(img);
  if (cv) return cv;
  const N = 512; const [c, x] = canvas(N, N);
  x.filter = 'grayscale(1)'; x.drawImage(img, 0, 0, N, N); x.filter = 'none';
  const d = x.getImageData(0, 0, N, N), p = d.data; let mean = 0;
  for (let i = 0; i < p.length; i += 4) mean += p[i];
  mean /= p.length / 4;
  for (let i = 0; i < p.length; i += 4) { const v = 128 + (p[i] - mean) * strength; p[i] = p[i + 1] = p[i + 2] = v; }
  x.putImageData(d, 0, 0); details.set(img, (cv = c));
  return cv;
}

type Ctx = CanvasRenderingContext2D;
const canvas = (w: number, h: number): [HTMLCanvasElement, Ctx] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
const shade = (hex: string, k: number) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return `#${c.getHexString()}`; };

interface Opening { x: number; y: number; w: number; h: number; shutter: number; lit: string | null; balcony: boolean }

/** Lay one front out (in metres from its bottom-left), the same for the colour, shine and glow canvases. */
function layout(v: Variant) {
  const rnd = mulberry(v.seed);
  const cols = Array.from({ length: COLS }, () => ({ balcony: rnd() < v.balcony, rail: rnd() < 0.6, dish: rnd() < 0.35 }));
  const open: Opening[] = [], ac: { x: number; y: number }[] = [];
  for (let f = 0; f < FLOORS; f++) for (let c = 0; c < COLS; c++) {
    const cx = (c + 0.5) * COL_W, y0 = f * FLOOR_H, b = cols[c].balcony;
    const q = rnd(), shutter = q < 0.35 ? 0 : q < 0.6 ? 1 : q < 0.8 ? 2 : 3; // open, half, closed, no shutters
    const lq = rnd(), lit = lq < 0.36 ? (lq < 0.05 ? '#bcd2ff' : lq < 0.1 ? '#fff1dc' : '#ffcf8a') : null;
    open.push(b ? { x: cx - 0.8, y: y0 + 0.15, w: 1.6, h: 2.3, shutter, lit, balcony: true } : { x: cx - 0.7, y: y0 + 0.95, w: 1.4, h: 1.5, shutter, lit, balcony: false });
    if (rnd() < 0.32) ac.push({ x: cx + (rnd() < 0.5 ? -1.55 : 0.95), y: y0 + (b ? 1.9 : 0.35) });
  }
  return { cols, open, ac, rnd };
}

function paintColour(c: Ctx, v: Variant, L: ReturnType<typeof layout>, img: HTMLImageElement | null) {
  const sx = MW / TILE_W, sy = MH / TILE_H, X = (m: number) => m * sx, Y = (m: number) => MH - m * sy;
  const rnd = mulberry(v.seed + 7);
  // the plaster: the paint colour, with the photo's stains, trowel marks and cracks laid over it
  c.fillStyle = v.wall; c.fillRect(0, 0, MW, MH);
  if (img) {
    const det = detail(img, v.plaster === 'worn_plaster_wall' ? 0.7 : 1.6), tw = MW / DETAIL, th = MH / DETAIL;
    c.globalCompositeOperation = 'soft-light';
    for (let j = 0; j < DETAIL; j++) for (let i = 0; i < DETAIL; i++) c.drawImage(det, i * tw, j * th, tw, th);
    c.globalCompositeOperation = 'source-over';
  }
  // dust: darker toward the top edge and the ground, patchy
  const gr = c.createLinearGradient(0, 0, 0, MH); gr.addColorStop(0, 'rgba(70,55,40,0.10)'); gr.addColorStop(0.5, 'rgba(70,55,40,0)'); gr.addColorStop(1, 'rgba(70,55,40,0.14)');
  c.fillStyle = gr; c.fillRect(0, 0, MW, MH);
  for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '80,64,48' : '255,250,240'},${0.03 + rnd() * 0.05})`; const r = 20 + rnd() * 70; c.beginPath(); c.ellipse(rnd() * MW, rnd() * MH, r, r * (0.4 + rnd()), 0, 0, Math.PI * 2); c.fill(); }
  // floor slabs: a thin ledge line each floor
  for (let f = 1; f <= FLOORS; f++) { c.fillStyle = shade(v.wall, 0.82); c.fillRect(0, Y(f * FLOOR_H) - 2, MW, 3); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, Y(f * FLOOR_H) - 4, MW, 2); }
  // grime streaks under the sills
  for (const o of L.open) { const g2 = c.createLinearGradient(0, Y(o.y), 0, Y(o.y - 1.3)); g2.addColorStop(0, 'rgba(55,42,30,0.22)'); g2.addColorStop(1, 'rgba(55,42,30,0)'); c.fillStyle = g2; c.fillRect(X(o.x + 0.1), Y(o.y), X(o.w - 0.2), sy * 1.3); }
  // windows and balcony doors
  for (const o of L.open) {
    const x = X(o.x), y = Y(o.y + o.h), w = o.w * sx, h = o.h * sy;
    c.fillStyle = shade(v.wall, 0.7); c.fillRect(x - 4, y - 4, w + 8, h + 8);       // the reveal (shadowed depth)
    const gl = c.createLinearGradient(0, y, 0, y + h); gl.addColorStop(0, '#59636d'); gl.addColorStop(1, '#1f252c');
    c.fillStyle = gl; c.fillRect(x, y, w, h);                                           // glass
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.moveTo(x, y + h * 0.7); c.lineTo(x + w * 0.5, y); c.lineTo(x + w * 0.75, y); c.lineTo(x, y + h); c.fill();
    c.fillStyle = v.frame; c.fillRect(x, y, w, 3); c.fillRect(x, y + h - 3, w, 3); c.fillRect(x, y, 3, h); c.fillRect(x + w - 3, y, 3, h); c.fillRect(x + w / 2 - 1.5, y, 3, h);
    if (!o.balcony) { c.fillStyle = shade(v.wall, 1.08); c.fillRect(x - 6, y + h, w + 12, 5); } // the sill
    // wooden shutters (sheesh): slats, open to the sides / half / closed
    const slats = (sx0: number, sw: number) => { c.fillStyle = v.shutter; c.fillRect(sx0, y, sw, h); c.fillStyle = shade(v.shutter, 0.62); for (let k = y + 3; k < y + h; k += 4) c.fillRect(sx0 + 2, k, sw - 4, 1.5); c.fillStyle = shade(v.shutter, 1.25); c.fillRect(sx0, y, sw, 2); };
    if (o.shutter === 0) { slats(x - w / 2 - 2, w / 2); slats(x + w + 2, w / 2); }
    else if (o.shutter === 1) { slats(x, w / 2); slats(x + w + 2, w / 2); }
    else if (o.shutter === 2) slats(x, w);
  }
  // balconies: a slab across the column, a railing (iron bars or a plastered parapet), sometimes a satellite dish
  L.cols.forEach((col, ci) => {
    if (!col.balcony) return;
    const cx = (ci + 0.5) * COL_W;
    for (let f = 0; f < FLOORS; f++) {
      const y0 = f * FLOOR_H + 0.12, x0 = X(cx - 1.8), bw = 3.6 * sx;
      c.fillStyle = 'rgba(30,22,15,0.25)'; c.fillRect(x0, Y(y0) , bw, 6);              // the slab's shadow
      c.fillStyle = shade(v.wall, 1.05); c.fillRect(x0, Y(y0 + 0.18), bw, 0.18 * sy);   // the slab edge
      const top = Y(y0 + 1.15), rh = 0.97 * sy;
      if (col.rail) { c.fillStyle = '#26282b'; c.fillRect(x0, top, bw, 3); for (let k = x0; k < x0 + bw; k += 5) c.fillRect(k, top, 1.6, rh); }
      else { c.fillStyle = shade(v.wall, 0.94); c.fillRect(x0, top, bw, rh); c.fillStyle = 'rgba(55,42,30,0.15)'; c.fillRect(x0, top + rh - 6, bw, 6); }
      if (col.dish && f % 2 === 1) { c.fillStyle = '#e8e6e0'; c.beginPath(); c.ellipse(X(cx + 1.2), Y(y0 + 1.5), 0.32 * sx, 0.36 * sy, -0.3, 0, Math.PI * 2); c.fill(); c.fillStyle = '#9a9890'; c.fillRect(X(cx + 1.2) - 1, Y(y0 + 1.5), 2, 0.4 * sy); }
    }
  });
  // AC units and their drip stains
  for (const a of L.ac) {
    const x = X(a.x), y = Y(a.y + 0.55), w = 0.8 * sx, h = 0.55 * sy;
    const g3 = c.createLinearGradient(0, y + h, 0, y + h + 1.8 * sy); g3.addColorStop(0, 'rgba(50,38,28,0.35)'); g3.addColorStop(1, 'rgba(50,38,28,0)');
    c.fillStyle = g3; c.fillRect(x + w * 0.45, y + h, 4, 1.8 * sy);
    c.fillStyle = '#e6e3dc'; c.fillRect(x, y, w, h); c.fillStyle = '#b8b4ab'; for (let k = 3; k < h - 2; k += 3) c.fillRect(x + 2, y + k, w - 4, 1);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + h, w, 2);
  }
}

function paintShine(c: Ctx, v: Variant, L: ReturnType<typeof layout>) {
  const W2 = MW / 2, H2 = MH / 2, sx = W2 / TILE_W, sy = H2 / TILE_H, X = (m: number) => m * sx, Y = (m: number) => H2 - m * sy;
  const g = (k: number) => `rgb(${k},${k},${k})`; // roughness is read from green: 0 = mirror, 255 = matte
  c.fillStyle = g(236); c.fillRect(0, 0, W2, H2);
  for (const o of L.open) {
    const x = X(o.x), y = Y(o.y + o.h), w = o.w * sx, h = o.h * sy;
    c.fillStyle = g(22); c.fillRect(x, y, w, h);
    c.fillStyle = g(190);
    if (o.shutter === 0) { c.fillRect(x - w / 2 - 1, y, w / 2, h); c.fillRect(x + w + 1, y, w / 2, h); }
    else if (o.shutter === 1) { c.fillRect(x, y, w / 2, h); c.fillRect(x + w + 1, y, w / 2, h); }
    else if (o.shutter === 2) c.fillRect(x, y, w, h);
  }
  c.fillStyle = g(140); for (const a of L.ac) c.fillRect(X(a.x), Y(a.y + 0.55), 0.8 * sx, 0.55 * sy);
}

function paintGlow(c: Ctx, L: ReturnType<typeof layout>) {
  const W2 = MW / 2, H2 = MH / 2, sx = W2 / TILE_W, sy = H2 / TILE_H, X = (m: number) => m * sx, Y = (m: number) => H2 - m * sy;
  c.fillStyle = '#000'; c.fillRect(0, 0, W2, H2);
  for (const o of L.open) {
    if (!o.lit) continue;
    const x = X(o.x), y = Y(o.y + o.h), w = o.w * sx, h = o.h * sy;
    if (o.shutter === 2) { c.fillStyle = o.lit; c.globalAlpha = 0.35; for (let k = y + 1; k < y + h; k += 2) c.fillRect(x, k, w, 1); c.globalAlpha = 1; continue; } // light through the slats
    const gx = o.shutter === 1 ? x + w / 2 : x, gw = o.shutter === 1 ? w / 2 : w;
    const gr = c.createRadialGradient(gx + gw / 2, y + h * 0.35, 1, gx + gw / 2, y + h * 0.4, Math.max(gw, h) * 0.8);
    gr.addColorStop(0, o.lit); gr.addColorStop(1, shade(o.lit, 0.45));
    c.fillStyle = gr; c.fillRect(gx, y, gw, h);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(gx, y, gw * 0.22, h); c.fillRect(gx + gw * 0.78, y, gw * 0.22, h); // curtains
  }
}

interface Front { map: THREE.CanvasTexture; rough: THREE.CanvasTexture; glow: THREE.CanvasTexture; plaster: PhotoSet }
const fronts: Front[] = [];
function front(i: number): Front {
  const k = ((i % VARIANTS.length) + VARIANTS.length) % VARIANTS.length;
  if (fronts[k]) return fronts[k];
  const v = VARIANTS[k], L = layout(v);
  const [cm, xm] = canvas(MW, MH), [cr, xr] = canvas(MW / 2, MH / 2), [cg, xg] = canvas(MW / 2, MH / 2);
  paintColour(xm, v, L, null); paintShine(xr, v, L); paintGlow(xg, L);
  const map = new THREE.CanvasTexture(cm), rough = new THREE.CanvasTexture(cr), glow = new THREE.CanvasTexture(cg);
  map.colorSpace = glow.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, rough, glow]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  void photoImage(v.plaster).then(img => { paintColour(xm, v, L, img); map.needsUpdate = true; }).catch(() => { /* the painted version stays */ });
  return (fronts[k] = { map, rough, glow, plaster: v.plaster });
}

/** Whole floors: a front height that never cuts through a window (the parapet goes on top). */
export const storeys = (n: number) => n * FLOOR_H;

/** Four walls of a box (no top or bottom), UVs counted in texture tiles so one shared material fits every size.
 *  unitW: metres per tile across; units(width) rounds a wall to whole columns or shops; v runs 0 → vTiles. */
function walls(w: number, d: number, h: number, units: (width: number) => number, vTiles: number, start: () => number) {
  const faces: THREE.BufferGeometry[] = [];
  for (const [width, ry, x, z] of [[w, 0, 0, d / 2], [w, Math.PI, 0, -d / 2], [d, Math.PI / 2, w / 2, 0], [d, -Math.PI / 2, -w / 2, 0]] as const) {
    const g = new THREE.PlaneGeometry(width, h), uv = g.getAttribute('uv') as THREE.BufferAttribute, u0 = start(), ru = units(width);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * ru, uv.getY(i) * vTiles);
    g.rotateY(ry); g.translate(x, 0, z); faces.push(g);
  }
  return mergeGeometries(faces)!;
}

/** Every Cairo block in a district, batched: one mesh per paint (and one for all the shop rows), so a whole city of
 *  buildings costs a dozen draw calls. Materials are shared; glow() lists the ones whose windows light up at night. */
export class Blocks {
  private fac: THREE.BufferGeometry[][] = VARIANTS.map(() => []);
  private par: THREE.BufferGeometry[][] = VARIANTS.map(() => []);
  private shops: THREE.BufferGeometry[] = [];
  private col = 0; private shop = 0;
  /** A block: `floors` plastered floors over a row of small shops (or not), a parapet round the roof. */
  add(variant: number, w: number, d: number, floors: number, x: number, z: number, shops: boolean) {
    const k = ((variant % VARIANTS.length) + VARIANTS.length) % VARIANTS.length, base = shops ? SHOP_H : 0, h = storeys(floors);
    const f = walls(w, d, h, width => Math.max(1, Math.round(width / COL_W)) / COLS, h / TILE_H, () => (this.col++ % COLS) / COLS); // each wall starts at a different column
    f.translate(x, base + h / 2, z); this.fac[k].push(f);
    if (shops) { const s = walls(w + 0.04, d + 0.04, SHOP_H, width => Math.max(1, Math.round(width / SHOP_W)) / SHOP_N, 1, () => ((this.shop++ * 3) % SHOP_N) / SHOP_N); s.translate(x, SHOP_H / 2, z); this.shops.push(s); }
    const p = new THREE.BoxGeometry(w + 0.3, 0.9, d + 0.3); p.translate(x, base + h + 0.45, z); this.par[k].push(p);
    return base + h + 0.9;
  }
  /** Merge everything into the scene. Returns the materials whose glow follows the street lights. */
  build(parent: THREE.Object3D): THREE.MeshStandardMaterial[] {
    const glow: THREE.MeshStandardMaterial[] = [];
    const put = (list: THREE.BufferGeometry[], m: THREE.Material) => { if (!list.length) return; const g = mergeGeometries(list)!; list.forEach(x => x.dispose()); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; parent.add(o); };
    VARIANTS.forEach((v, k) => {
      const f = front(k), nm = photoTex(f.plaster, 'nor_gl', DETAIL, DETAIL);
      const m = new THREE.MeshStandardMaterial({ map: f.map, roughnessMap: f.rough, roughness: 1, emissiveMap: f.glow, emissive: '#ffffff', emissiveIntensity: 0, normalMap: nm, normalScale: new THREE.Vector2(0.6, 0.6) });
      if (this.fac[k].length) glow.push(m);
      put(this.fac[k], m);
      // the parapet and roof: plain plaster in the building's paint, sharing the front's plaster bumps (no extra photos on the graphics chip)
      put(this.par[k], new THREE.MeshStandardMaterial({ color: v.wall, roughness: 0.95, normalMap: photoTex(f.plaster, 'nor_gl', 8, 0.4), normalScale: new THREE.Vector2(0.7, 0.7) }));
    });
    if (this.shops.length) { const t = shopRow(), m = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.6 }); glow.push(m); put(this.shops, m); }
    this.fac = VARIANTS.map(() => []); this.par = VARIANTS.map(() => []); this.shops = [];
    return glow;
  }
}

// ----------------------------------------------------------------------------------------- the shops at street level
const SHOPS = ['صيدلية', 'بقالة', 'مخبز', 'كشري', 'موبايلات', 'مكوجي', 'عصير قصب', 'حلاق', 'خضار وفاكهة', 'فول وطعمية', 'أدوات منزلية', 'ورق وأقلام'];
const SIGN = ['#1f6f4a', '#b3261e', '#1d4e89', '#d98e04', '#6d2e8a', '#0f766e', '#7c2d12', '#334155'];
const SHOP_W = 4.85, SHOP_N = 8, SW = 2048, SH = Math.round(SW / (SHOP_W * SHOP_N) * SHOP_H);
let shopTex: { map: THREE.CanvasTexture; glow: THREE.CanvasTexture } | null = null;
function shopRow() {
  if (shopTex) return shopTex;
  const [cm, c] = canvas(SW, SH), [cg, g] = canvas(SW, SH), rnd = mulberry(97), s = SW / (SHOP_W * SHOP_N);
  c.fillStyle = '#cbbfa9'; c.fillRect(0, 0, SW, SH); g.fillStyle = '#000'; g.fillRect(0, 0, SW, SH);
  for (let i = 0; i < SHOP_N; i++) {
    const x = i * SHOP_W * s, w = SHOP_W * s, pil = 0.3 * s, signH = 0.75 * s, top = 0.15 * s;
    c.fillStyle = '#b5a68c'; c.fillRect(x, 0, pil, SH); c.fillRect(x + w - pil, 0, pil, SH);       // pillars
    const col = SIGN[Math.floor(rnd() * SIGN.length)], name = SHOPS[Math.floor(rnd() * SHOPS.length)];
    c.fillStyle = col; c.fillRect(x + pil, top, w - 2 * pil, signH);                                   // the sign board
    c.fillStyle = '#ffffff'; c.font = `bold ${Math.round(signH * 0.6)}px Tahoma, "Segoe UI", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(name, x + w / 2, top + signH / 2);
    g.fillStyle = shade(col, 1.4); g.fillRect(x + pil, top, w - 2 * pil, signH); g.fillStyle = '#ffffff'; g.font = c.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, x + w / 2, top + signH / 2);
    const fy = top + signH + 0.1 * s, fh = SH - fy;
    if (rnd() < 0.3) { // closed: a rolling steel shutter
      c.fillStyle = '#8d9194'; c.fillRect(x + pil, fy, w - 2 * pil, fh); c.fillStyle = '#6c7073'; for (let k = fy; k < SH; k += 5) c.fillRect(x + pil, k, w - 2 * pil, 1.5);
    } else {            // open: a glass front, the shop lit inside, shelves of goods
      const iw = w - 2 * pil, back = c.createLinearGradient(0, fy, 0, SH); back.addColorStop(0, '#5a5650'); back.addColorStop(1, '#2c2a27');
      c.fillStyle = back; c.fillRect(x + pil, fy, iw, fh);
      for (let r = 0; r < 4; r++) {
        const sy0 = fy + 8 + r * fh / 4.3; c.fillStyle = '#8a8378'; c.fillRect(x + pil + 4, sy0 + fh / 6, iw - 8, 2); // the shelf
        for (let k = 0; k < 11; k++) { c.fillStyle = `hsl(${Math.floor(rnd() * 360)},${12 + rnd() * 22}%,${32 + rnd() * 30}%)`; c.fillRect(x + pil + 6 + k * (iw - 12) / 11, sy0 + rnd() * 4, (iw - 12) / 11 - 2, fh / 6 - 2); }
      }
      c.fillStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.moveTo(x + pil, SH); c.lineTo(x + pil + iw * 0.4, fy); c.lineTo(x + pil + iw * 0.6, fy); c.lineTo(x + pil + iw * 0.2, SH); c.fill(); // glass sheen
      c.fillStyle = '#d8d4cc'; c.fillRect(x + w / 2 - 1.5, fy, 3, fh);
      // after dark the shop glows from inside: the goods themselves, brighter under the strip lights at the top
      const lit = rnd() < 0.5 ? '#fff4dc' : '#e8f2ff';
      g.drawImage(cm, x + pil, fy, iw, fh, x + pil, fy, iw, fh);
      const lg = g.createLinearGradient(0, fy, 0, SH); lg.addColorStop(0, lit); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.3; g.fillStyle = lg; g.fillRect(x + pil, fy, iw, fh); g.globalAlpha = 1;
    }
  }
  const map = new THREE.CanvasTexture(cm), glow = new THREE.CanvasTexture(cg);
  map.colorSpace = glow.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, glow]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return (shopTex = { map, glow });
}
