// Flat layout (from FLAT.md / floorplan.svg) and the architectural shell.
// Coordinates in metres: x = east, z = south (matches the SVG), y = up.
import * as THREE from 'three';
import { Kit, boxGeo } from './kit';
import type { Materials } from './materials';
import { cityNight } from './textures';

export const H = 2.9;          // ceiling height
const INS = 0.06;              // wall half-thickness inset

export type Surface = 'tile' | 'wet' | 'rug';
export interface Room {
  id: string; name: string; x0: number; x1: number; z0: number; z1: number;
  floor: keyof Materials; wall: keyof Materials; cornice?: boolean; surface: Surface;
}
export const ROOMS: Room[] = [
  { id: 'reception', name: 'Reception', x0: 0, x1: 12.5, z0: 4, z1: 9.2, floor: 'floor', wall: 'wallCream', cornice: true, surface: 'tile' },
  { id: 'corridor', name: 'Corridor', x0: 12.5, x1: 24.5, z0: 4, z1: 5.3, floor: 'floor', wall: 'wallOff', cornice: true, surface: 'tile' },
  { id: 'kitchen', name: 'Kitchen', x0: 13.9, x1: 16.3, z0: 5.3, z1: 9.5, floor: 'floorKitchen', wall: 'wallKitchen', surface: 'tile' },
  { id: 'gaming', name: 'Gaming Room', x0: 16.4, x1: 20.4, z0: 5.3, z1: 9.5, floor: 'floor', wall: 'wallOff', cornice: true, surface: 'tile' },
  { id: 'study', name: 'Study Bedroom', x0: 20.5, x1: 24.5, z0: 5.3, z1: 9.3, floor: 'floor', wall: 'wallCream', cornice: true, surface: 'tile' },
  { id: 'bath1', name: 'Bathroom', x0: 22.6, x1: 24.4, z0: 1.2, z1: 4, floor: 'floorBath', wall: 'wallBath', surface: 'wet' },
  { id: 'lounge', name: 'TV Lounge', x0: 24.5, x1: 29.5, z0: 1.8, z1: 7.4, floor: 'floor', wall: 'wallCream', cornice: true, surface: 'tile' },
  { id: 'hall', name: 'Inner Hall', x0: 24.6, x1: 26.0, z0: -0.7, z1: 1.8, floor: 'floor', wall: 'wallOff', surface: 'tile' },
  { id: 'bath2', name: 'Second Bathroom', x0: 22.6, x1: 24.6, z0: -2.6, z1: 1.2, floor: 'floorBathDiag', wall: 'wallBath', surface: 'wet' },
  { id: 'master', name: 'Large Bedroom', x0: 26.0, x1: 30.6, z0: -3.4, z1: 1.8, floor: 'floor', wall: 'wallCream', cornice: true, surface: 'tile' },
];

export type OpeningKind = 'door' | 'arch' | 'window';
export interface Opening {
  id: string; kind: OpeningKind;
  axis: 'x' | 'z';          // 'x': wall runs along x (fixed z = line); 'z': wall runs along z (fixed x = line)
  line: number; a: number; b: number; bottom: number; top: number;
  wood?: boolean; hingeAtA?: boolean; swing?: 1 | -1; locked?: boolean; exterior?: boolean; frosted?: boolean;
}
export const OPENINGS: Opening[] = [
  { id: 'arch-reception', kind: 'arch', axis: 'z', line: 12.5, a: 4.06, b: 5.24, bottom: 0, top: 2.5 },
  { id: 'door-front', kind: 'door', axis: 'x', line: 4, a: 13.2, b: 14.2, bottom: 0, top: 2.2, wood: true, hingeAtA: true, swing: -1, locked: true },
  { id: 'door-kitchen', kind: 'door', axis: 'x', line: 5.3, a: 14.1, b: 14.9, bottom: 0, top: 2.1, hingeAtA: true, swing: 1 },
  { id: 'door-gaming', kind: 'door', axis: 'x', line: 5.3, a: 19.4, b: 20.2, bottom: 0, top: 2.1, hingeAtA: false, swing: 1 },
  { id: 'door-study', kind: 'door', axis: 'x', line: 5.3, a: 20.7, b: 21.5, bottom: 0, top: 2.1, hingeAtA: true, swing: 1 },
  { id: 'door-bath1', kind: 'door', axis: 'x', line: 4, a: 22.8, b: 23.55, bottom: 0, top: 2.1, hingeAtA: true, swing: -1 },
  { id: 'arch-lounge', kind: 'arch', axis: 'z', line: 24.5, a: 4.06, b: 5.24, bottom: 0, top: 2.5 },
  { id: 'door-hall', kind: 'door', axis: 'x', line: 1.8, a: 24.9, b: 25.7, bottom: 0, top: 2.1, hingeAtA: true, swing: -1 },
  { id: 'door-bath2', kind: 'door', axis: 'z', line: 24.6, a: -0.4, b: 0.35, bottom: 0, top: 2.1, hingeAtA: true, swing: -1 },
  { id: 'door-master', kind: 'door', axis: 'z', line: 26.0, a: 0.1, b: 0.9, bottom: 0, top: 2.1, hingeAtA: true, swing: 1 },
  // windows
  { id: 'win-salon', kind: 'window', axis: 'x', line: 9.2, a: 5.8, b: 7.2, bottom: 0.6, top: 2.4, exterior: true },
  { id: 'win-family-w', kind: 'window', axis: 'z', line: 0, a: 5.5, b: 7.0, bottom: 0.9, top: 2.4, exterior: true },
  { id: 'win-family-s', kind: 'window', axis: 'x', line: 9.2, a: 1.0, b: 2.4, bottom: 0.9, top: 2.4, exterior: true },
  { id: 'win-kitchen', kind: 'window', axis: 'x', line: 9.5, a: 14.6, b: 15.6, bottom: 1.4, top: 2.3, exterior: true },
  { id: 'win-gaming', kind: 'window', axis: 'x', line: 9.5, a: 17.6, b: 19.0, bottom: 0.9, top: 2.3, exterior: true },
  { id: 'win-study', kind: 'window', axis: 'x', line: 9.3, a: 21.8, b: 23.2, bottom: 0.9, top: 2.3, exterior: true },
  { id: 'win-bath1', kind: 'window', axis: 'z', line: 22.6, a: 2.0, b: 2.8, bottom: 1.6, top: 2.3, exterior: true, frosted: true },
  { id: 'win-lounge-n', kind: 'window', axis: 'z', line: 29.5, a: 2.5, b: 3.7, bottom: 0.9, top: 2.4, exterior: true },
  { id: 'win-lounge-s', kind: 'window', axis: 'z', line: 29.5, a: 5.0, b: 6.2, bottom: 0.9, top: 2.4, exterior: true },
  { id: 'win-bath2', kind: 'window', axis: 'x', line: -2.6, a: 23.2, b: 24.0, bottom: 1.6, top: 2.3, exterior: true, frosted: true },
  { id: 'win-master', kind: 'window', axis: 'x', line: -3.4, a: 27.2, b: 29.4, bottom: 0.9, top: 2.4, exterior: true },
];

export interface Rug { x0: number; x1: number; z0: number; z1: number; }
export const RUGS: Rug[] = [];

export function roomAt(x: number, z: number): Room | undefined {
  return ROOMS.find(r => x >= r.x0 - 0.02 && x <= r.x1 + 0.02 && z >= r.z0 - 0.02 && z <= r.z1 + 0.02);
}
export function surfaceAt(x: number, z: number): Surface {
  if (RUGS.some(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)) return 'rug';
  return roomAt(x, z)?.surface ?? 'tile';
}

export interface DoorObj {
  id: string; pivot: THREE.Group; open: boolean; angle: number; target: number; locked: boolean;
  collider: { enabled?: boolean }; opening: Opening; swingSign: number;
}

/** Wall overlays (wallpaper sections etc.): [roomId, side, from, to, material]. */
const OVERLAYS: [string, 'N' | 'S' | 'W' | 'E', number, number, keyof Materials][] = [
  ['corridor', 'S', 12.5, 13.9, 'wallpaperPlum'],
  ['corridor', 'N', 12.5, 13.2, 'wallpaperPlum'],
  ['lounge', 'S', 24.5, 29.5, 'wallpaperDamask'],
];

export function buildShell(kit: Kit, M: Materials) {
  const doors: DoorObj[] = [];
  const mat = (k: keyof Materials) => M[k] as THREE.Material;

  for (const r of ROOMS) {
    const x0 = r.x0 + INS, x1 = r.x1 - INS, z0 = r.z0 + INS, z1 = r.z1 - INS;
    const w = x1 - x0, d = z1 - z0;
    // floor & ceiling
    const fl = new THREE.PlaneGeometry(w, d); fl.rotateX(-Math.PI / 2); setPlaneUV(fl, x0, z0);
    kit.addStatic(fl, mat(r.floor), new THREE.Matrix4().makeTranslation(x0 + w / 2, 0, z0 + d / 2));
    const ce = new THREE.PlaneGeometry(w, d); ce.rotateX(Math.PI / 2);
    kit.addStatic(ce, M.ceiling, new THREE.Matrix4().makeTranslation(x0 + w / 2, H, z0 + d / 2));

    const sides: { side: 'N' | 'S' | 'W' | 'E'; axis: 'x' | 'z'; line: number; s0: number; s1: number }[] = [
      { side: 'N', axis: 'x', line: r.z0, s0: x0, s1: x1 },
      { side: 'S', axis: 'x', line: r.z1, s0: x0, s1: x1 },
      { side: 'W', axis: 'z', line: r.x0, s0: z0, s1: z1 },
      { side: 'E', axis: 'z', line: r.x1, s0: z0, s1: z1 },
    ];
    for (const s of sides) {
      const ops = OPENINGS.filter(o => o.axis === s.axis && Math.abs(o.line - s.line) < 0.2 && o.b > s.s0 && o.a < s.s1);
      const len = s.s1 - s.s0;
      // u runs along the wall as seen from inside the room
      const toU = (p: number) => (s.side === 'N' || s.side === 'E') ? p - s.s0 : s.s1 - p;
      // The wall face is built from plain rectangles around each opening (doorways reach the floor, and
      // triangulating a hole that touches the wall's edge left the doorway filled in).
      const holes = ops.map(o => {
        const ua = toU(Math.max(o.a, s.s0)), ub = toU(Math.min(o.b, s.s1));
        return { u0: Math.max(0, Math.min(ua, ub)), u1: Math.min(len, Math.max(ua, ub)), bot: Math.max(0, o.bottom), top: Math.min(H, o.top) };
      }).sort((p, q) => p.u0 - q.u0);
      const rects: [number, number, number, number][] = [];
      let uc = 0;
      for (const h of holes) {
        if (h.u0 > uc) rects.push([uc, h.u0, 0, H]);
        const a = Math.max(uc, h.u0);
        if (h.u1 > a) { if (h.bot > 0) rects.push([a, h.u1, 0, h.bot]); if (h.top < H) rects.push([a, h.u1, h.top, H]); }
        uc = Math.max(uc, h.u1);
      }
      if (uc < len) rects.push([uc, len, 0, H]);
      const rectGeo = (x0r: number, x1r: number, y0r: number, y1r: number) => { const sh = new THREE.Shape(); sh.moveTo(x0r, y0r); sh.lineTo(x1r, y0r); sh.lineTo(x1r, y1r); sh.lineTo(x0r, y1r); sh.closePath(); return new THREE.ShapeGeometry(sh); };
      const m = wallMatrix(s.side, s.s0, s.s1, s.axis === 'x' ? (s.side === 'N' ? z0 : z1) : (s.side === 'W' ? x0 : x1));
      for (const [a, b, c, d] of rects) if (b - a > 0.001 && d - c > 0.001) kit.addStatic(rectGeo(a, b, c, d), mat(r.wall), m);
      // overlays (wallpaper), clipped to the same rectangles
      for (const ov of OVERLAYS.filter(o => o[0] === r.id && o[1] === s.side)) {
        const ua = toU(Math.max(ov[2], s.s0)), ub = toU(Math.min(ov[3], s.s1)); const ou0 = Math.min(ua, ub), ou1 = Math.max(ua, ub);
        for (const [a, b, c, d] of rects) {
          const x0r = Math.max(a, ou0), x1r = Math.min(b, ou1), y0r = Math.max(c, 0.1), y1r = Math.min(d, H - 0.1);
          if (x1r - x0r > 0.001 && y1r - y0r > 0.001) { const og = rectGeo(x0r, x1r, y0r, y1r); og.translate(0, 0, 0.004); kit.addStatic(og, mat(ov[4]), m); }
        }
      }
      // wall solid segments: colliders, skirting, cornice
      const segs: [number, number][] = [];
      let cur = s.s0;
      const doorOps = ops.filter(o => o.bottom <= 0).sort((p, q) => p.a - q.a);
      for (const o of doorOps) { if (o.a > cur) segs.push([cur, o.a]); cur = Math.max(cur, o.b); }
      if (cur < s.s1) segs.push([cur, s.s1]);
      const fixed = s.axis === 'x' ? (s.side === 'N' ? z0 : z1) : (s.side === 'W' ? x0 : x1);
      const out = (s.side === 'N' || s.side === 'W') ? -1 : 1;
      for (const [p0, p1] of segs) {
        if (s.axis === 'x') kit.collide(p0, p1, fixed, fixed + out * 0.12, 'wall');
        else kit.collide(fixed, fixed + out * 0.12, p0, p1, 'wall');
        const L = p1 - p0, mid = (p0 + p1) / 2;
        const skMat = r.surface === 'wet' ? M.wallBath : M.skirting;
        const sk = boxGeo(s.axis === 'x' ? L : 0.014, 0.09, s.axis === 'x' ? 0.014 : L);
        const pos = s.axis === 'x' ? new THREE.Vector3(mid, 0.045, fixed - out * 0.007) : new THREE.Vector3(fixed - out * 0.007, 0.045, mid);
        if (r.surface !== 'wet' && r.id !== 'kitchen') kit.addStatic(sk, skMat, new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z));
      }
      if (r.cornice) {
        const L = len;
        const c1 = boxGeo(s.axis === 'x' ? L : 0.06, 0.12, s.axis === 'x' ? 0.06 : L);
        const c2 = boxGeo(s.axis === 'x' ? L : 0.11, 0.05, s.axis === 'x' ? 0.11 : L);
        const mid = (s.s0 + s.s1) / 2;
        const p1 = s.axis === 'x' ? new THREE.Vector3(mid, H - 0.06, fixed - out * 0.03) : new THREE.Vector3(fixed - out * 0.03, H - 0.06, mid);
        const p2 = s.axis === 'x' ? new THREE.Vector3(mid, H - 0.025, fixed - out * 0.055) : new THREE.Vector3(fixed - out * 0.055, H - 0.025, mid);
        kit.addStatic(c1, M.trim, new THREE.Matrix4().makeTranslation(p1.x, p1.y, p1.z));
        kit.addStatic(c2, M.trim, new THREE.Matrix4().makeTranslation(p2.x, p2.y, p2.z));
      }
    }
  }

  // Openings: reveals, frames, doors, windows
  for (const o of OPENINGS) {
    const depth = o.exterior ? 0.3 : 0.16;
    const off = o.exterior ? outwardSign(o) * 0.08 : 0;
    const W = o.b - o.a, mid = (o.a + o.b) / 2;
    const place = (along: number, y: number, across: number) => o.axis === 'x' ? new THREE.Vector3(along, y, o.line + across) : new THREE.Vector3(o.line + across, y, along);
    const bx = (la: number, h: number, dp: number) => o.axis === 'x' ? boxGeo(la, h, dp) : boxGeo(dp, h, la);
    const revealMat = o.kind === 'window' ? M.wallOff : M.wallOff;
    const hgt = o.top - o.bottom;
    // side reveals and head
    for (const e of [o.a, o.b]) { const p = place(e + (e === o.a ? -0.01 : 0.01), o.bottom + hgt / 2, off); kit.addStatic(bx(0.02, hgt, depth), revealMat, tr(p)); }
    { const p = place(mid, o.top + 0.01, off); kit.addStatic(bx(W + 0.04, 0.02, depth), revealMat, tr(p)); }
    if (o.kind === 'window') {
      const sill = place(mid, o.bottom - 0.015, off - outwardSign(o) * 0.04);
      kit.addStatic(bx(W + 0.12, 0.03, depth + 0.08), M.marbleGrey, tr(sill));
      // frame + mullion + glass
      const fz = off + outwardSign(o) * 0.05;
      for (const e of [o.a + 0.03, o.b - 0.03, mid]) kit.addStatic(bx(0.05, hgt, 0.06), M.plasticWhite, tr(place(e, o.bottom + hgt / 2, fz)));
      for (const yy of [o.bottom + 0.03, o.top - 0.03, o.bottom + hgt * 0.72]) kit.addStatic(bx(W, 0.05, 0.06), M.plasticWhite, tr(place(mid, yy, fz)));
      const gl = o.axis === 'x' ? new THREE.PlaneGeometry(W, hgt) : new THREE.PlaneGeometry(W, hgt).rotateY(Math.PI / 2);
      kit.addStatic(gl, o.frosted ? M.frostedAmber : M.glass, tr(place(mid, o.bottom + hgt / 2, fz)));
    } else {
      // architrave on both faces
      for (const side of [-1, 1]) {
        const ac = side * (depth / 2 + 0.01);
        for (const e of [o.a - 0.04, o.b + 0.04]) kit.addStatic(bx(0.08, o.top + 0.04, 0.02), M.trim, tr(place(e, (o.top + 0.04) / 2, ac)));
        kit.addStatic(bx(W + 0.16, 0.08, 0.02), M.trim, tr(place(mid, o.top + 0.04, ac)));
      }
    }
    if (o.kind === 'door') {
      const hinge = o.hingeAtA ? o.a + 0.01 : o.b - 0.01;
      const pivot = new THREE.Group();
      pivot.position.copy(place(hinge, 0, 0));
      const dir = o.hingeAtA ? 1 : -1;
      const panelMat = o.wood ? M.doorWood : M.doorWhite;
      const leaf = new THREE.Group();
      const pw = W - 0.02, ph = o.top - 0.01;
      const slab = new THREE.Mesh(boxGeo(pw, ph, 0.04), panelMat); slab.position.set(dir * pw / 2, ph / 2, 0);
      leaf.add(slab);
      // raised panels: two lower, one arched-top upper, both faces
      for (const f of [-1, 1]) {
        for (const [py, phh] of [[0.45, 0.55], [1.2, 0.7]] as const) {
          const pn = new THREE.Mesh(boxGeo(pw * 0.62, phh, 0.012), panelMat);
          pn.position.set(dir * pw / 2, py + phh / 2, f * 0.024); leaf.add(pn);
        }
        const arc = new THREE.Mesh(new THREE.TorusGeometry(pw * 0.31, 0.01, 6, 20, Math.PI), M.trim === panelMat ? panelMat : panelMat);
        arc.position.set(dir * pw / 2, 1.9, f * 0.026); leaf.add(arc);
        const handle = new THREE.Mesh(boxGeo(0.12, 0.02, 0.02), o.wood ? M.brass : M.chrome);
        handle.position.set(dir * (pw - 0.08) - dir * 0.04, 1.0, f * 0.05); leaf.add(handle);
        const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12).rotateX(Math.PI / 2), o.wood ? M.brass : M.chrome);
        rose.position.set(dir * (pw - 0.08), 1.0, f * 0.03); leaf.add(rose);
      }
      leaf.traverse(c => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } });
      pivot.add(leaf);
      if (o.axis === 'z') pivot.rotation.y = -Math.PI / 2;
      kit.scene.add(pivot);
      const col = o.axis === 'x' ? kit.collide(o.a, o.b, o.line - 0.05, o.line + 0.05, o.id) : kit.collide(o.line - 0.05, o.line + 0.05, o.a, o.b, o.id);
      slab.userData.interact = o.id;
      leaf.children.forEach(c => (c.userData.interact = o.id));
      doors.push({ id: o.id, pivot, open: false, angle: 0, target: 0, locked: !!o.locked, collider: col, opening: o, swingSign: (o.swing ?? 1) * dir * (o.axis === 'x' ? -1 : 1) });
      (pivot.userData as { base: number }).base = pivot.rotation.y;
    }
  }
  return doors;
}

function outwardSign(o: Opening) {
  // exterior walls: the side of the line with no room
  const probe = 0.3;
  const inside = (x: number, z: number) => !!roomAt(x, z);
  const mid = (o.a + o.b) / 2;
  if (o.axis === 'x') return inside(mid, o.line + probe) ? -1 : 1;
  return inside(o.line + probe, mid) ? -1 : 1;
}

function tr(p: THREE.Vector3) { return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z); }

function setPlaneUV(g: THREE.BufferGeometry, x0: number, z0: number) {
  const pos = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
  g.computeBoundingBox(); const bb = g.boundingBox!;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) - bb.min.x + x0, -(pos.getZ(i) - bb.min.z) - z0);
}

function wallMatrix(side: 'N' | 'S' | 'W' | 'E', s0: number, s1: number, fixed: number) {
  const m = new THREE.Matrix4();
  if (side === 'N') m.makeTranslation(s0, 0, fixed);
  else if (side === 'S') m.makeRotationY(Math.PI).setPosition(s1, 0, fixed);
  else if (side === 'W') m.makeRotationY(Math.PI / 2).setPosition(fixed, 0, s1);
  else m.makeRotationY(-Math.PI / 2).setPosition(fixed, 0, s0);
  return m;
}

/** City backdrops beyond the windows: a night and a day painting of each view (the live Cairo sky picks one). */
export interface Backdrop { mat: THREE.MeshBasicMaterial; night: THREE.Texture; day: THREE.Texture }
export function buildExterior(scene: THREE.Scene): Backdrop[] {
  const views: Backdrop[] = [];
  const mk = (w: number, h: number, seed: number, moon: boolean) => { const night = cityNight(seed, moon), day = cityNight(seed, moon, true), mat = new THREE.MeshBasicMaterial({ map: night, color: '#8c8c8c', fog: false }); views.push({ mat, night, day }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); };
  const south = mk(90, 45, 1, true); south.position.set(15, 4, 26); south.rotation.y = Math.PI; scene.add(south);
  const east = mk(60, 30, 2, false); east.position.set(46, 3, 2); east.rotation.y = -Math.PI / 2; scene.add(east);
  const north = mk(90, 45, 3, false); north.position.set(15, 4, -22); scene.add(north);
  const west = mk(60, 30, 4, false); west.position.set(-16, 3, 6); west.rotation.y = Math.PI / 2; scene.add(west);
  // light-well void behind the bathroom window and the stair landing behind the front door
  const lw = new THREE.Mesh(boxGeo(10, H, 2.7), new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 1, side: THREE.BackSide }));
  lw.position.set(17.5, H / 2, 2.6); scene.add(lw);
  return views;
}
