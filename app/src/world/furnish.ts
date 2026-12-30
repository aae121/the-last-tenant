// Furniture for every room, placed from the FLAT.md survey.
// Static parts are merged; interactive parts are returned as hotspots/dynamic objects.
import * as THREE from 'three';
import { Kit, Piece, boxGeo, mesh } from './kit';
import { RUGS, H } from './world';
import { bulbMaterial, type Materials } from './materials';
import type { Placement, Recolor } from './models';

export interface Hotspot { id: string; box: THREE.Box3; }
export interface Fixture { id: string; room: string; pos: THREE.Vector3; bulb: THREE.MeshStandardMaterial; on: boolean; color: number; intensity: number; circuit: 'west' | 'east'; }
export interface Furnished {
  hotspots: Hotspot[]; fixtures: Fixture[];
  clock: { hour: THREE.Object3D; minute: THREE.Object3D; second: THREE.Object3D; pos: THREE.Vector3 };
  fridge: { freezer: THREE.Group; main: THREE.Group; pos: THREE.Vector3; light: THREE.Vector3 };
  taps: Record<string, { stream: THREE.Mesh; pos: THREE.Vector3 }>;
  tv: { screen: THREE.MeshStandardMaterial; pos: THREE.Vector3 };
  radio: { pos: THREE.Vector3; dial: THREE.MeshStandardMaterial };
  mirrorSteam: { mat: THREE.MeshStandardMaterial; writing: THREE.MeshBasicMaterial; pos: THREE.Vector3 };
  drawer: { group: THREE.Group; pos: THREE.Vector3 };
  breaker: { door: THREE.Group; lever: THREE.Object3D; pos: THREE.Vector3 };
  anchors: Record<string, THREE.Vector3>;
  windows: THREE.Vector3[];
  models: Placement[];
}

export function furnish(kit: Kit, M: Materials): Furnished {
  const hotspots: Hotspot[] = [];
  const fixtures: Fixture[] = [];
  const anchors: Record<string, THREE.Vector3> = {};
  const C = M.clothes;
  // Realistic CC0 models (Poly Haven) that replace the drawn furniture; see models.ts.
  const models: Placement[] = [];
  const xz = (v: THREE.Vector3) => ({ x: v.x, z: v.z });
  const RED_GILT: Recolor = { fabric: '#4a0812', frame: '#b8902f', gilt: true, split: 0.36 };
  const MAUVE: Recolor = { fabric: '#8c6a66', whole: true };
  const model = (p: Piece, id: string, size: [number, number, number], recolor?: Recolor, y = 0, rot = 0) => models.push({ id, x: p.x, z: p.z, rotY: p.rotY + rot, y, size, recolor });

  const spot = (id: string, cx: number, cy: number, cz: number, w: number, h: number, d: number) => {
    hotspots.push({ id, box: new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(cx, cy, cz), new THREE.Vector3(w, h, d)) });
  };
  /** hotspot in a piece's local frame (axis-aligned after rotation) */
  const pspot = (p: Piece, id: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const c = p.world(x, y, z); const rot = Math.abs(Math.sin(p.rotY)) > 0.7;
    spot(id, c.x, c.y, c.z, rot ? d : w, h, rot ? w : d);
  };
  const rug = (mat: THREE.Material, cx: number, cz: number, w: number, d: number, rotY = 0, oval = false) => {
    const g = oval ? new THREE.CircleGeometry(0.5, 32) : new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2); g.scale(w, 1, d);
    if (oval || mat === M.rugShag || mat === M.rugTeal || mat === M.runner || mat === M.runnerStripes) {
      const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
    }
    kit.addStatic(g, mat, new THREE.Matrix4().makeRotationY(rotY).setPosition(cx, 0.008, cz));
    const rw = Math.abs(Math.sin(rotY)) > 0.7 ? d : w, rd = Math.abs(Math.sin(rotY)) > 0.7 ? w : d;
    RUGS.push({ x0: cx - rw / 2, x1: cx + rw / 2, z0: cz - rd / 2, z1: cz + rd / 2 });
  };
  const fixture = (id: string, room: string, x: number, y: number, z: number, color: number, intensity: number, circuit: 'west' | 'east') => {
    const bulb = bulbMaterial('#' + color.toString(16).padStart(6, '0'));
    fixtures.push({ id, room, pos: new THREE.Vector3(x, y, z), bulb, on: false, color, intensity, circuit });
    return bulb;
  };

  // --------------------------------------------------------- furniture types
  const sofa = (p: Piece, w: number, mat: THREE.Material, gilded = false, cushions: THREE.Material[] = [], real?: [string, Recolor]) => {
    if (real) { model(p, real[0], [w, 1.05, 0.9], real[1]); if (cushions.length) models.push({ id: 'throw_pillows_01', ...xz(p.world(0, 0, -0.12)), rotY: p.rotY, y: 0.42, size: [Math.min(0.9, w * 0.45), 0.45, 0.35] }); p.blob(w, 0.85).solid(w, 0.85); return; }
    const frame = gilded ? M.gold : mat;
    p.box(w, 0.42, 0.82, mat, 0, 0.1, 0).box(w, 0.5, 0.22, mat, 0, 0.42, -0.3).box(0.18, 0.28, 0.8, mat, -w / 2 + 0.09, 0.42, 0).box(0.18, 0.28, 0.8, mat, w / 2 - 0.09, 0.42, 0);
    if (gilded) { p.box(w + 0.06, 0.06, 0.06, M.gold, 0, 0.92, -0.38).torus(0.18, 0.025, M.gold, 0, 0.95, -0.39, [0, 0, 0], Math.PI).box(w, 0.04, 0.05, M.gold, 0, 0.1, 0.4); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.cyl(0.03, 0.025, 0.1, frame, sx * (w / 2 - 0.08), 0, sz * 0.33);
    const n = Math.max(2, Math.round(w / 0.6));
    for (let i = 0; i < n; i++) p.box(w / n - 0.04, 0.12, 0.6, mat, -w / 2 + (i + 0.5) * (w / n), 0.52, 0.06);
    cushions.forEach((cm, i) => p.box(0.4, 0.38, 0.12, cm, -w / 2 + 0.45 + i * ((w - 0.9) / Math.max(1, cushions.length - 1)), 0.62, -0.13, [-0.25, 0, (i % 2 ? 0.1 : -0.1)]));
    p.blob(w, 0.85).solid(w, 0.85);
  };
  const armchair = (p: Piece, mat: THREE.Material, gilded = false, real?: Recolor) => {
    if (real) { model(p, 'ArmChair_01', [0.78, 1.05, 0.8], real); p.blob(0.8, 0.8).solid(0.75, 0.75); return; }
    p.box(0.75, 0.4, 0.75, mat, 0, 0.1, 0).box(0.75, 0.6, 0.18, mat, 0, 0.4, -0.3).box(0.14, 0.25, 0.7, mat, -0.31, 0.4, 0).box(0.14, 0.25, 0.7, mat, 0.31, 0.4, 0);
    if (gilded) p.torus(0.3, 0.025, M.gold, 0, 0.98, -0.35, [0, 0, 0], Math.PI).box(0.05, 0.55, 0.05, M.gold, -0.36, 0.1, -0.36).box(0.05, 0.55, 0.05, M.gold, 0.36, 0.1, -0.36);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.cyl(0.025, 0.02, 0.1, gilded ? M.gold : M.darkWood, sx * 0.32, 0, sz * 0.32);
    p.blob(0.8, 0.8).solid(0.75, 0.75);
  };
  const chair = (p: Piece, seat: THREE.Material, real?: Recolor) => {
    if (real) { model(p, 'dining_chair_02', [0.48, 1.0, 0.55], real); p.blob(0.5, 0.5); return; }
    p.box(0.46, 0.08, 0.46, seat, 0, 0.44, 0).box(0.46, 0.55, 0.07, seat, 0, 0.5, -0.21);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(0.04, 0.44, 0.04, M.walnut, sx * 0.2, 0, sz * 0.2);
    p.blob(0.5, 0.5);
  };
  const cabinet = (p: Piece, w: number, h: number, d: number, mat: THREE.Material, glass = false) => {
    p.box(w, h, d, mat, 0, 0, 0);
    if (glass) { p.box(w * 0.42, h * 0.6, 0.01, M.glass, -w * 0.23, h * 0.3, d / 2 + 0.005).box(w * 0.42, h * 0.6, 0.01, M.glass, w * 0.23, h * 0.3, d / 2 + 0.005); }
    p.box(w * 0.46, h * (glass ? 0.25 : 0.9), 0.015, mat, -w * 0.24, glass ? 0.05 : h * 0.05, d / 2 + 0.008).box(w * 0.46, h * (glass ? 0.25 : 0.9), 0.015, mat, w * 0.24, glass ? 0.05 : h * 0.05, d / 2 + 0.008);
    p.box(0.02, 0.1, 0.02, M.brass, -0.03, h * 0.5, d / 2 + 0.02).box(0.02, 0.1, 0.02, M.brass, 0.03, h * 0.5, d / 2 + 0.02);
    p.blob(w, d).solid(w, d);
  };
  const bed = (p: Piece, w: number, l: number, head: THREE.Material, cover: THREE.Material, headH = 0.9) => {
    p.box(w, 0.32, l, head, 0, 0.05, 0).box(w - 0.04, 0.2, l - 0.05, M.plasticWhite, 0, 0.37, 0.02).box(w + 0.02, 0.06, l - 0.25, cover, 0, 0.55, 0.12);
    p.box(w + 0.06, headH, 0.07, head, 0, 0.05, -l / 2).box(w * 0.36, 0.14, 0.4, M.plasticWhite, -w * 0.22, 0.58, -l / 2 + 0.28);
    if (w > 1.2) p.box(w * 0.36, 0.14, 0.4, M.plasticWhite, w * 0.22, 0.58, -l / 2 + 0.28);
    p.blob(w, l).solid(w, l);
  };
  const pile = (p: Piece, x: number, z: number, n: number, y = 0, spread = 0.35, seed = 1) => {
    let s = seed;
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let i = 0; i < n; i++) p.sphere(0.18 + r() * 0.12, C[Math.floor(r() * C.length)], x + (r() - 0.5) * spread, y + 0.05 + r() * 0.1, z + (r() - 0.5) * spread, [1.4, 0.35 + r() * 0.2, 1.1], 10);
  };
  const plant = (p: Piece, x: number, z: number, h = 1.2) => {
    p.cyl(0.18, 0.14, 0.32, M.terracotta, x, 0, z);
    for (let i = 0; i < 14; i++) { const a = i * 2.4, rr = 0.1 + (i % 4) * 0.06; p.sphere(0.12, M.leaf, x + Math.cos(a) * rr, 0.45 + (i / 14) * (h - 0.4), z + Math.sin(a) * rr, [1.3, 0.25, 0.7], 8); }
    p.cyl(0.015, 0.02, h - 0.2, M.darkWood, x, 0.3, z).blob(0.4, 0.4, x, z).solid(0.36, 0.36, x, z);
  };
  const books = (p: Piece, x: number, y: number, z: number, n: number) => {
    for (let i = 0; i < n; i++) p.box(0.2 - (i % 3) * 0.02, 0.03, 0.14, C[(i * 5) % C.length], x, y + i * 0.032, z, [0, i * 0.3, 0]);
  };
  const bottle = (p: Piece, x: number, y: number, z: number, mat: THREE.Material = M.plasticClear, h = 0.3) => p.cyl(0.04, 0.04, h, mat, x, y, z, 10).cyl(0.015, 0.03, 0.06, M.plasticBlue, x, y + h, z, 8);
  const curtains = (cx: number, cz: number, axis: 'x' | 'z', width: number, drape: THREE.Material, sheer: THREE.Material | null, inward: number, top = 2.65, full = false) => {
    const p = kit.piece(cx, cz, axis === 'x' ? 0 : Math.PI / 2);
    const iz = inward * 0.12;
    p.cyl(0.015, 0.015, width + 0.6, M.brass, 0, top, iz, 8, [0, 0, Math.PI / 2]);
    const fold = (w: number, h: number, mat: THREE.Material, x: number, zoff: number, folds: number, amp: number) => {
      const g = new THREE.PlaneGeometry(w, h, folds * 4, 2);
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / w) * folds * Math.PI * 2) * amp);
      g.computeVertexNormals();
      const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
      p.geo(g, mat, [x, top - h / 2 - 0.02, iz + zoff]);
    };
    const h = top - 0.03;
    if (sheer) fold(width + 0.3, h, sheer, 0, -inward * 0.04, Math.round(width * 4), 0.025);
    if (full) fold(width + 0.4, h, drape, 0, inward * 0.03, Math.round(width * 3), 0.05);
    else for (const s of [-1, 1]) fold(0.55, h, drape, s * (width / 2 + 0.12), inward * 0.03, 3, 0.06);
  };
  const chandelier = (id: string, room: string, x: number, z: number, circuit: 'west' | 'east', arms = 6, r = 0.35, real = true) => {
    const bulb = fixture(id, room, x, H - 0.75, z, 0xffe6c4, 55, circuit);
    const p = kit.piece(x, z);
    if (real) { const d = r * 2.4; model(p, 'Chandelier_03', [d, 0.95, d], undefined, H - 0.95); for (let i = 0; i < arms; i++) { const a = (i / arms) * Math.PI * 2; p.geo(new THREE.SphereGeometry(0.028, 8, 6), bulb, [Math.cos(a) * r * 0.9, H - 0.68, Math.sin(a) * r * 0.9]); } return; }
    p.cyl(0.01, 0.01, 0.45, M.gold, 0, H - 0.45, 0, 6).sphere(0.07, M.gold, 0, H - 0.5, 0).cyl(0.06, 0.12, 0.08, M.gold, 0, H - 0.08, 0);
    p.torus(r, 0.012, M.gold, 0, H - 0.78, 0, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2, bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      p.cyl(0.018, 0.012, 0.04, M.gold, bx, H - 0.8, bz, 8);
      p.geo(new THREE.SphereGeometry(0.035, 8, 6), bulb, [bx, H - 0.72, bz]);
      p.sphere(0.012, M.glass, bx, H - 0.9, bz);
    }
    p.geo(new THREE.SphereGeometry(0.05, 10, 8), bulb, [0, H - 0.62, 0]);
  };
  const lantern = (id: string, room: string, x: number, z: number, circuit: 'west' | 'east') => {
    const bulb = fixture(id, room, x, H - 0.45, z, 0xfff0d8, 30, circuit);
    const p = kit.piece(x, z);
    p.cyl(0.006, 0.006, 0.25, M.blackMetal, 0, H - 0.25, 0, 6).cyl(0.09, 0.09, 0.02, M.blackMetal, 0, H - 0.27, 0, 12).cyl(0.09, 0.09, 0.02, M.blackMetal, 0, H - 0.55, 0, 12);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.cyl(0.005, 0.005, 0.28, M.blackMetal, Math.cos(a) * 0.09, H - 0.55, Math.sin(a) * 0.09, 4); }
    p.geo(new THREE.SphereGeometry(0.04, 10, 8), bulb, [0, H - 0.43, 0]);
  };
  const flush = (id: string, room: string, x: number, z: number, circuit: 'west' | 'east', color = 0xfff4e0, intensity = 30) => {
    const bulb = fixture(id, room, x, H - 0.15, z, color, intensity, circuit);
    kit.piece(x, z).geo(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bulb, [0, H - 0.01, 0]).cyl(0.17, 0.17, 0.02, M.chrome, 0, H - 0.02, 0);
  };
  const sw = (room: string, x: number, z: number, nx: number, nz: number) => {
    const p = kit.piece(x + nx * 0.005, z + nz * 0.005, Math.atan2(nx, nz));
    p.box(0.08, 0.12, 0.012, M.plasticBlack, 0, 1.25, 0).box(0.03, 0.05, 0.01, M.plasticWhite, 0, 1.285, 0.01);
    pspot(p, 'sw-' + room, 0, 1.31, 0.03, 0.14, 0.18, 0.08);
  };
  const ac = (x: number, z: number, rot: number, y = 2.45) => kit.piece(x, z, rot).box(0.85, 0.28, 0.2, M.plasticWhite, 0, y, 0.1).box(0.8, 0.02, 0.02, M.plasticBlack, 0, y + 0.03, 0.2);
  const shelf = (p: Piece, w: number, y: number) => p.box(w, 0.025, 0.22, M.whiteLam, 0, y, 0.11);

  // ================================================================ RECEPTION
  // Arch panels along the north wall
  for (const ax of [6.5, 9.0, 11.2, 3.2]) {
    const p = kit.piece(ax, 4.07);
    p.torus(1.0, 0.018, M.trim, 0, 1.9, 0.01, [0, 0, 0], Math.PI).box(0.03, 1.4, 0.03, M.trim, -1.0, 0.5, 0.01).box(0.03, 1.4, 0.03, M.trim, 1.0, 0.5, 0.01).box(2.03, 0.03, 0.03, M.trim, 0, 0.48, 0.01);
  }
  // calligraphy plaque
  { const p = kit.piece(6.5, 4.07); p.box(1.06, 0.66, 0.03, M.gold, 0, 1.62, 0.015).geo(new THREE.PlaneGeometry(0.96, 0.56), M.plaque, [0, 1.95, 0.035]); pspot(p, 'plaque', 0, 1.95, 0.05, 1.1, 0.7, 0.1); }
  // sconces
  for (const sx of [7.9, 10.1]) {
    const bulb = fixture('sconce-' + sx, 'reception', sx, 2.0, 4.25, 0xffe0b8, 12, 'west');
    const p = kit.piece(sx, 4.07);
    p.box(0.08, 0.14, 0.02, M.brass, 0, 1.85, 0.01).cyl(0.01, 0.01, 0.16, M.brass, 0, 1.9, 0.09, 6, [Math.PI / 2, 0, 0]).geo(new THREE.CylinderGeometry(0.06, 0.09, 0.12, 14, 1, true), bulb, [0, 2.0, 0.17]);
    p.box(0.36, 0.28, 0.02, M.gold, 0, 1.25, 0.01).box(0.3, 0.22, 0.01, M.paper, 0, 1.28, 0.02);
  }
  // wall clock (dynamic hands)
  const clockPos = new THREE.Vector3(8.2, 2.35, 4.08);
  const clockG = new THREE.Group(); clockG.position.copy(clockPos);
  { const rim = mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 32), M.gold); clockG.add(rim);
    const face = mesh(new THREE.CircleGeometry(0.165, 32), M.clockFace, 0, 0, 0.005); clockG.add(face); }
  const hand = (len: number, w: number, z: number) => { const g = new THREE.Group(); const m = mesh(boxGeo(w, len, 0.004), M.blackMetal, 0, len / 2 - 0.02, z); g.add(m); g.position.z = 0.01; clockG.add(g); return g; };
  const hour = hand(0.09, 0.012, 0.004), minute = hand(0.14, 0.008, 0.008), second = hand(0.15, 0.003, 0.012);
  kit.scene.add(clockG); spot('clock', clockPos.x, clockPos.y, clockPos.z + 0.05, 0.4, 0.4, 0.12);

  // gilded salon
  sofa(kit.piece(6.5, 4.55), 2.3, M.velvetRed, true, [], ['Sofa_01', RED_GILT]);
  armchair(kit.piece(4.95, 6.0, Math.PI / 2), M.velvetRed, true, RED_GILT);
  armchair(kit.piece(5.2, 8.55, Math.PI), M.velvetRed, true, RED_GILT);
  rug(M.rugRed, 6.5, 6.6, 3.0, 2.0);
  { const p = kit.piece(7.7, 8.8); p.box(0.45, 0.55, 0.45, M.whiteLam, 0, 0, 0).solid(0.45, 0.45);
    for (let i = 0; i < 4; i++) p.box(0.44, 0.9, 0.03, M.greyMetal, 0.55, 0, -0.1 + i * 0.05, [-0.18, 0, 0]);
    p.solid(0.5, 0.3, 0.55, 0); pspot(p, 'folding-chairs', 0.55, 0.5, 0, 0.5, 1, 0.4); }
  curtains(6.5, 9.14, 'x', 1.4, M.tealDrape, M.sheer, -1);
  curtains(1.7, 9.14, 'x', 1.4, M.mauveDrape, M.sheer, -1);
  curtains(0.06, 6.25, 'z', 1.5, M.mauveDrape, M.sheer, 1);
  spot('curtain-teal', 6.5, 1.5, 8.95, 2.2, 2.4, 0.3);

  // dining
  rug(M.rugFaded, 10.4, 6.6, 3.8, 2.6);
  { const p = kit.piece(10.4, 6.6);
    const top = new THREE.CylinderGeometry(1, 1, 0.05, 40); top.scale(1.35, 1, 0.62);
    p.geo(top, M.walnut, [0, 0.75, 0]).cyl(0.18, 0.3, 0.7, M.walnut, -0.7, 0, 0).cyl(0.18, 0.3, 0.7, M.walnut, 0.7, 0, 0).box(1.6, 0.08, 0.5, M.walnut, 0, 0, 0);
    p.box(1.9, 0.004, 0.35, M.beigeFabric, 0, 0.776, 0);
    p.cyl(0.05, 0.04, 0.18, M.glass, -0.3, 0.78, 0).sphere(0.06, M.flowerRed, -0.32, 1.0, 0.02).sphere(0.05, M.flowerYellow, -0.25, 0.98, -0.03).sphere(0.05, M.flowerRed, -0.3, 1.03, -0.05);
    p.cyl(0.05, 0.05, 0.1, M.plasticClear, 0.05, 0.78, 0.05).box(0.32, 0.02, 0.24, M.plasticBlack, 0.5, 0.78, 0.1);
    p.box(0.35, 0.38, 0.18, M.tote, 0.25, 0.78, -0.12, [0, 0.3, 0]).box(0.22, 0.04, 0.14, M.plasticGreen, -0.7, 0.78, 0.2);
    p.blob(2.8, 1.4).solid(2.6, 1.15);
    pspot(p, 'dining-table', 0, 0.85, 0, 2.6, 0.3, 1.2);
    pspot(p, 'laptop', 0.5, 0.8, 0.1, 0.36, 0.08, 0.28);
    pspot(p, 'tote', 0.25, 0.97, -0.12, 0.38, 0.4, 0.22);
  }
  const chairPos: [number, number, number, boolean][] = [[9.6, 5.8, 0, true], [10.4, 5.8, 0, false], [11.2, 5.8, 0, true], [9.6, 7.4, Math.PI, false], [10.4, 7.4, Math.PI, true], [11.2, 7.4, Math.PI, false], [8.85, 6.6, Math.PI / 2, true], [11.95, 6.6, -Math.PI / 2, false]];
  for (const [x, z, r, pink] of chairPos) { const p = kit.piece(x, z, r + Math.PI); chair(p, pink ? M.pinkVelvet : M.cream, { fabric: pink ? '#9a5a5a' : '#cdbfa6', whole: true }); p.solid(0.46, 0.46); }
  // china cabinet, cupboard, rolled rug, scooter
  { const p = kit.piece(11.9, 4.32); model(p, 'vintage_cabinet_01', [0.95, 2.1, 0.5]); p.blob(0.9, 0.48).solid(0.9, 0.48);
    pspot(p, 'china-cabinet', 0, 1.0, 0.1, 0.9, 2.0, 0.5); anchors['china-cabinet'] = p.world(0, 0.5, 0.3); }
  { const p = kit.piece(10.95, 4.33); cabinet(p, 0.8, 1.95, 0.5, M.darkWood); pspot(p, 'cupboard', 0, 1, 0.1, 0.8, 1.9, 0.5); }
  { const p = kit.piece(10.42, 4.3); p.cyl(0.11, 0.11, 2.0, M.plasticClear, 0, 0, 0, 12, [0.08, 0, 0.05]).cyl(0.1, 0.1, 1.98, M.rugBeige, 0, 0, 0, 12, [0.08, 0, 0.05]); pspot(p, 'rolled-rug', 0, 1, 0, 0.3, 2, 0.3); }
  { const p = kit.piece(10.15, 4.35, 0.2); p.box(0.1, 0.02, 0.5, M.plasticRed, 0, 0.08, 0).cyl(0.012, 0.012, 0.8, M.chrome, 0, 0.1, 0.24, 6, [0.15, 0, 0]).torus(0.04, 0.015, M.rubber, 0, 0.05, 0.24, [0, Math.PI / 2, 0]).torus(0.04, 0.015, M.rubber, 0, 0.05, -0.24, [0, Math.PI / 2, 0]); pspot(p, 'scooter', 0, 0.45, 0, 0.3, 0.9, 0.6); }

  // family area
  sofa(kit.piece(2.4, 8.65, Math.PI), 2.1, M.mauve, false, [M.orangeTiger], ['sofa_03', MAUVE]);
  sofa(kit.piece(0.5, 7.65, Math.PI / 2), 1.5, M.mauve, false, [M.orangeTiger], ['sofa_03', MAUVE]);
  armchair(kit.piece(3.95, 8.25, Math.PI + 0.5), M.mauve, false, MAUVE);
  rug(M.rugShag, 2.2, 6.9, 2.8, 2.0);
  { const p = kit.piece(2.2, 6.9); p.cyl(0.45, 0.45, 0.012, M.glass, 0, 0.45, 0, 32).torus(0.42, 0.02, M.gold, 0, 0.44, 0, [Math.PI / 2, 0, 0]).cyl(0.03, 0.03, 0.44, M.gold, 0.25, 0, 0.1).cyl(0.03, 0.03, 0.44, M.gold, -0.2, 0, 0.2).cyl(0.03, 0.03, 0.44, M.gold, 0, 0, -0.28).torus(0.3, 0.02, M.gold, 0, 0.05, 0, [Math.PI / 2, 0, 0]);
    books(p, -0.15, 0.46, 0.05, 5); bottle(p, 0.15, 0.46, -0.1); bottle(p, 0.25, 0.46, 0.05); p.box(0.05, 0.02, 0.16, M.plasticBlack, 0.05, 0.46, 0.2);
    p.solid(0.9, 0.9); pspot(p, 'coffee-table', 0, 0.55, 0, 0.9, 0.3, 0.9); }
  { const p = kit.piece(2.0, 4.07); p.box(1.3, 0.76, 0.05, M.screen, 0, 1.2, 0.03).box(1.34, 0.8, 0.03, M.plasticBlack, 0, 1.18, 0.01); }
  const tvScreen = new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color('#9ab0ff'), emissiveIntensity: 0, roughness: 0.2 });
  { const sc = mesh(new THREE.PlaneGeometry(1.26, 0.72), tvScreen, 2.0, 1.58, 4.135); kit.scene.add(sc);
    const p = kit.piece(2.0, 4.32); p.box(1.6, 0.45, 0.4, M.darkWood, 0, 0, 0).blob(1.6, 0.4).solid(1.6, 0.4); pspot(p, 'tv', 0, 1.6, -0.2, 1.4, 0.85, 0.2); }
  { const p = kit.piece(3.55, 4.4); p.cyl(0.18, 0.2, 0.04, M.plasticBlack, 0, 0, 0).cyl(0.015, 0.015, 1.1, M.greyMetal, 0, 0, 0).cyl(0.25, 0.25, 0.12, M.gymBlue, 0, 1.3, 0, 20, [Math.PI / 2, 0, 0]).solid(0.4, 0.4); pspot(p, 'fan', 0, 1.0, 0, 0.5, 1.5, 0.4); }
  { const p = kit.piece(0.95, 4.5); p.cyl(0.3, 0.32, 0.25, M.plasticBlack, 0, 0, 0).cyl(0.16, 0.16, 1.1, M.plasticRed, 0, 0.25, 0).cyl(0.165, 0.165, 0.12, M.plasticBlack, 0, 0.8, 0).blob(0.6, 0.6).solid(0.6, 0.6); pspot(p, 'punching-bag', 0, 0.8, 0, 0.6, 1.4, 0.6); }
  { const p = kit.piece(1.55, 4.85); p.sphere(0.32, M.gymBlue, 0, 0.32, 0, [1, 1, 1], 20).blob(0.6, 0.6).solid(0.5, 0.5); pspot(p, 'gym-ball', 0, 0.32, 0, 0.66, 0.66, 0.66); }
  { const p = kit.piece(0.45, 4.6, Math.PI / 2); p.box(0.75, 0.12, 0.25, M.darkSteel, 0, 0, 0).box(0.7, 1.4, 0.06, M.greyMetal, 0, 0.1, -0.05, [-0.12, 0, 0]).box(0.1, 1.2, 0.04, M.plasticRed, -0.3, 0.12, 0.0, [-0.12, 0, 0]).sphere(0.25, C[0], 0, 1.3, 0.05, [1.3, 0.5, 0.6]).solid(0.8, 0.5); pspot(p, 'treadmill', 0, 0.8, 0, 0.8, 1.6, 0.5); }
  { const p = kit.piece(3.25, 4.45); p.box(0.25, 0.08, 0.7, M.plasticBlack, 0, 0, 0).cyl(0.03, 0.03, 0.8, M.plasticBlack, 0, 0.08, 0.15).box(0.3, 0.08, 0.3, M.plasticBlack, 0, 0.85, 0.15).cyl(0.02, 0.02, 0.5, M.plasticBlack, 0, 0.6, -0.2, 6, [0.4, 0, 0]).box(0.35, 0.03, 0.05, M.plasticBlack, 0, 1.1, -0.3).torus(0.16, 0.04, M.plasticBlack, 0, 0.3, 0, [0, Math.PI / 2, 0]).solid(0.35, 0.75); pspot(p, 'exercise-bike', 0, 0.6, 0, 0.4, 1.2, 0.8); }
  { const p = kit.piece(4.3, 5.8, Math.PI / 2); p.torus(0.33, 0.03, M.rubber, -0.5, 0.35, 0, [0, 0, 0]).torus(0.33, 0.03, M.rubber, 0.5, 0.35, 0, [0, 0, 0]).cyl(0.02, 0.02, 0.9, M.plasticGreen, 0, 0.45, 0, 6, [0, 0, Math.PI / 2]).cyl(0.02, 0.02, 0.6, M.plasticBlack, 0.2, 0.4, 0, 6, [0, 0, 0.6]).box(0.25, 0.06, 0.1, M.plasticBlack, -0.15, 0.85, 0).box(0.05, 0.03, 0.55, M.plasticBlack, 0.45, 0.95, 0).solid(1.3, 0.2); pspot(p, 'mountain-bike', 0, 0.5, 0, 1.4, 1, 0.3); }
  { const p = kit.piece(4.25, 6.6); p.box(0.3, 0.42, 0.18, M.plasticRed, 0, 0, 0); }
  { const p = kit.piece(0.3, 9.0); p.box(0.4, 0.55, 0.35, M.medWood, 0, 0, 0).sphere(0.12, new THREE.MeshStandardMaterial({ color: '#8fd9c4', roughness: 0.95 }), 0, 0.68, 0, [1, 1.2, 1]).solid(0.4, 0.35); pspot(p, 'plush', 0, 0.68, 0, 0.3, 0.3, 0.3); }
  { const p = kit.piece(3.3, 4.07); p.box(0.55, 0.45, 0.03, M.gold, 0, 1.6, 0.015).box(0.47, 0.37, 0.01, M.plasticPink, 0, 1.64, 0.032); pspot(p, 'painting', 0, 1.82, 0.05, 0.6, 0.5, 0.1); }
  { const p = kit.piece(2.1, 7.1); p.box(0.1, 0.03, 0.26, M.rubber, -0.08, 0.008, 0, [0, 0.2, 0]).box(0.1, 0.03, 0.26, M.rubber, 0.08, 0.008, 0.03, [0, -0.1, 0]); pspot(p, 'slides', 0, 0.05, 0, 0.35, 0.1, 0.35); }

  chandelier('chand-family', 'reception', 2.2, 6.6, 'west');
  chandelier('chand-salon', 'reception', 6.5, 6.6, 'west', 8, 0.42);
  chandelier('chand-dining', 'reception', 10.4, 6.6, 'west');
  sw('reception', 12.42, 5.5, -1, 0);

  // ================================================================ CORRIDOR
  rug(M.runner, 18.5, 4.65, 11.0, 0.75);
  { const p = kit.piece(18.5, 4.65); for (const sx of [-5.5, 5.5]) for (let i = 0; i < 14; i++) p.box(0.004, 0.003, 0.05, M.cream, sx + Math.sign(sx) * 0.025, 0.008, -0.33 + i * 0.05); }
  rug(M.rugRed, 14.5, 5.08, 0.5, 0.3);
  // console + round mirror + phone
  { const p = kit.piece(13.55, 5.24, Math.PI); // kept clear of the reception arch so you can walk past the china cabinet
    model(p, 'ClassicConsole_01', [1.1, 0.8, 0.36]);
    p.torus(0.34, 0.06, M.darkWood, 0, 1.55, -0.14, [0, 0, 0]).box(0.15, 0.1, 0.12, M.paper, 0.38, 0.82, 0);
    p.blob(1.1, 0.35).solid(1.1, 0.34);
    pspot(p, 'console', 0, 0.75, 0, 1.1, 0.2, 0.35);
    anchors['phone'] = p.world(-0.3, 0.82, 0);
    anchors['round-mirror'] = p.world(0, 1.55, -0.12);
    pspot(p, 'round-mirror', 0, 1.55, -0.12, 0.8, 0.8, 0.1);
  }
  // phone
  { const p = kit.piece(anchors['phone'].x, anchors['phone'].z, Math.PI);
    const cream = new THREE.MeshStandardMaterial({ color: '#e7dcc2', roughness: 0.35 });
    p.box(0.2, 0.08, 0.22, cream, 0, 0.82, 0).cyl(0.06, 0.07, 0.02, M.plasticClear, 0, 0.9, 0.03, 16).box(0.22, 0.04, 0.05, cream, 0, 0.92, -0.06);
    pspot(p, 'phone', 0, 0.9, 0, 0.26, 0.15, 0.26); }
  // intercom
  { const p = kit.piece(14.5, 4.065); p.box(0.1, 0.22, 0.05, new THREE.MeshStandardMaterial({ color: '#e9e4d6', roughness: 0.4 }), 0, 1.35, 0.025).box(0.05, 0.18, 0.04, M.plasticBlack, 0.02, 1.37, 0.06); pspot(p, 'intercom', 0, 1.46, 0.06, 0.18, 0.3, 0.12); }
  spot('door-front', 13.7, 1.1, 4.0, 1.0, 2.2, 0.2);
  // breaker box (dynamic door + lever)
  const breakerPos = new THREE.Vector3(15.4, 1.7, 4.07);
  const breakerDoor = new THREE.Group();
  const breakerLever = new THREE.Group();
  { const p = kit.piece(15.4, 4.06); p.box(0.4, 0.5, 0.09, M.greyMetal, 0, 1.45, 0.045);
    for (let i = 0; i < 6; i++) p.box(0.03, 0.06, 0.02, M.plasticBlack, -0.14 + i * 0.05, 1.68, 0.1);
    breakerDoor.position.set(15.2, 1.45, 4.155); const leaf = mesh(boxGeo(0.4, 0.5, 0.012), M.greyMetal, 0.2, 0.25, 0); breakerDoor.add(leaf); kit.scene.add(breakerDoor);
    breakerLever.position.set(15.52, 1.56, 4.15); breakerLever.add(mesh(boxGeo(0.04, 0.08, 0.03), M.plasticRed, 0, 0.03, 0)); kit.scene.add(breakerLever);
    pspot(p, 'breaker', 0, 1.7, 0.12, 0.45, 0.55, 0.15); }
  // exhaust fan + clothes line
  { const p = kit.piece(18.15, 4.065); p.box(0.3, 0.3, 0.04, M.plasticWhite, 0, 2.25, 0.02).cyl(0.11, 0.11, 0.02, M.plasticBlue, 0, 2.4, 0.04, 12, [Math.PI / 2, 0, 0]).cyl(0.003, 0.003, 2.4, M.greyMetal, 1.3, 2.55, 0.05, 4, [0, 0, Math.PI / 2]); pspot(p, 'exhaust-fan', 0, 2.4, 0.05, 0.35, 0.35, 0.1); }
  for (const lx of [14.6, 17.6, 20.6, 23.6]) lantern('lantern-' + lx, 'corridor', lx, 4.65, lx < 19 ? 'west' : 'east');
  sw('corridor', 12.7, 4.065, 0, 1);

  // ================================================================ KITCHEN
  rug(M.runnerStripes, 15.1, 7.6, 0.6, 2.8);
  { // west counter
    const p = kit.piece(14.25, 7.8, Math.PI / 2);
    p.box(3.2, 0.86, 0.58, M.darkWood, 0, 0, 0).box(3.24, 0.04, 0.62, M.marbleGrey, 0, 0.86, 0.01);
    for (let i = 0; i < 5; i++) p.box(0.6, 0.7, 0.01, M.darkWood, -1.25 + i * 0.63, 0.08, 0.295).box(0.12, 0.015, 0.02, M.chrome, -1.25 + i * 0.63, 0.7, 0.31);
    p.box(0.5, 0.3, 0.38, M.steel, 1.1, 0.9, -0.05).box(0.32, 0.22, 0.01, M.screen, 1.04, 0.94, 0.141); // microwave
    p.cyl(0.08, 0.09, 0.22, M.steel, 0.45, 0.9, 0.05).cyl(0.07, 0.09, 0.32, M.plasticClear, 0.1, 0.9, 0.05).cyl(0.09, 0.09, 0.1, M.plasticWhite, 0.1, 0.9, 0.05);
    p.box(0.3, 0.3, 0.3, M.plasticBlack, -0.3, 0.9, 0).cyl(0.06, 0.06, 0.26, M.paper, -0.75, 0.9, 0.12).cyl(0.01, 0.06, 0.02, M.chrome, -0.75, 0.9, 0.12);
    bottle(p, -1.0, 0.9, 0.05, M.flowerYellow, 0.28); bottle(p, -1.1, 0.9, -0.08); bottle(p, -1.25, 0.9, 0.02, M.plasticClear, 0.38);
    // upper cabinets with green glass
    p.box(3.0, 0.7, 0.34, M.darkWood, 0, 1.55, -0.12);
    for (let i = 0; i < 5; i++) { if (i === 2) continue; p.box(0.54, 0.62, 0.02, M.medWood, -1.2 + i * 0.6, 1.59, 0.06).box(0.4, 0.46, 0.01, M.darkWood, -1.2 + i * 0.6, 1.67, 0.072).box(0.015, 0.1, 0.02, M.chrome, -1.2 + i * 0.6 + (i < 2 ? 0.22 : -0.22), 1.62, 0.08); }
    p.solid(3.2, 0.6);
    pspot(p, 'microwave', 1.1, 1.05, 0, 0.5, 0.3, 0.4); pspot(p, 'kettle', 0.45, 1.0, 0.05, 0.2, 0.25, 0.2); pspot(p, 'air-fryer', -0.3, 1.05, 0, 0.3, 0.3, 0.3); pspot(p, 'upper-cabinets', 0, 1.9, -0.1, 3, 0.7, 0.35);
    anchors['kitchen-cabinet'] = p.world(-0.6, 1.7, 0); }
  { // range
    const p = kit.piece(15.92, 5.82, -Math.PI / 2);
    p.box(0.9, 0.88, 0.62, M.steel, 0, 0, 0).box(0.76, 0.45, 0.01, M.screen, 0, 0.2, 0.311).box(0.9, 0.02, 0.62, M.darkSteel, 0, 0.88, 0);
    for (let i = 0; i < 5; i++) { const bx = [-0.28, 0.28, -0.28, 0.28, 0][i], bz = [-0.15, -0.15, 0.15, 0.15, 0][i]; p.cyl(0.06, 0.07, 0.03, M.blackMetal, bx, 0.9, bz, 12); p.cyl(0.02, 0.02, 0.03, M.chrome, -0.3 + i * 0.15, 0.75, 0.32, 8, [Math.PI / 2, 0, 0]); }
    p.box(0.95, 0.65, 0.02, M.foil, 0, 0.95, -0.3, [0.1, 0, 0]).solid(0.9, 0.62);
    pspot(p, 'range', 0, 0.9, 0, 0.9, 0.3, 0.62); }
  { // sink unit + tap
    const p = kit.piece(15.98, 7.15, -Math.PI / 2);
    p.box(1.4, 0.04, 0.6, M.steel, 0, 0.86, 0).box(0.5, 0.2, 0.45, M.darkSteel, -0.3, 0.68, 0).box(0.5, 0.2, 0.45, M.darkSteel, 0.3, 0.68, 0);
    for (const sx of [-0.65, 0.65]) for (const sz of [-0.25, 0.25]) p.cyl(0.015, 0.015, 0.86, M.steel, sx, 0, sz, 6);
    p.cyl(0.015, 0.015, 0.3, M.chrome, 0, 0.88, -0.24, 8).cyl(0.012, 0.012, 0.2, M.chrome, 0, 1.16, -0.15, 8, [Math.PI / 2, 0, 0]);
    bottle(p, 0.55, 0.88, -0.2, M.plasticPink, 0.2); bottle(p, 0.6, 0.88, -0.1, M.plasticGreen, 0.18);
    p.cyl(0.07, 0.06, 0.1, M.terracotta, -0.6, 0.88, -0.22).sphere(0.1, M.leaf, -0.6, 1.05, -0.22, [1, 0.8, 1]);
    p.solid(1.4, 0.6);
    pspot(p, 'tap-kitchen', 0, 1.1, -0.15, 0.3, 0.3, 0.3);
    anchors['under-sink'] = p.world(0, 0.4, 0); pspot(p, 'under-sink', 0, 0.4, 0.1, 1.2, 0.6, 0.4); }
  const kitchenStream = mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.25, 6), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.6, roughness: 0.05 }));
  kitchenStream.position.copy(new THREE.Vector3(15.98 - 0.07, 0.98, 7.15)); kitchenStream.visible = false; kit.scene.add(kitchenStream);
  { const p = kit.piece(15.96, 8.3, -Math.PI / 2); p.box(0.6, 0.85, 0.6, M.plasticWhite, 0, 0, 0).box(0.56, 0.08, 0.01, M.greyMetal, 0, 0.72, 0.301).solid(0.6, 0.6); pspot(p, 'dishwasher', 0, 0.6, 0, 0.6, 0.5, 0.6); }
  // fridge
  const fridgePos = new THREE.Vector3(15.93, 0, 9.02);
  const fridgeFreezer = new THREE.Group(), fridgeMain = new THREE.Group();
  { const p = kit.piece(15.93, 9.02, -Math.PI / 2);
    p.box(0.7, 1.75, 0.66, M.steel, 0, 0, -0.02).box(0.64, 1.66, 0.02, M.plasticWhite, 0, 0.05, 0.3);
    p.box(0.6, 0.02, 0.55, M.glass, 0, 0.55, 0.0).box(0.6, 0.02, 0.55, M.glass, 0, 0.85, 0.0);
    p.box(0.5, 0.06, 0.3, new THREE.MeshStandardMaterial({ color: '#f1e7c8', roughness: 0.6 }), -0.05, 0.57, 0).sphere(0.04, M.paper, -0.15, 0.62, 0).sphere(0.04, M.paper, -0.05, 0.62, 0).sphere(0.04, M.paper, 0.05, 0.62, 0);
    p.cyl(0.05, 0.05, 0.12, M.flowerRed, 0.18, 0.87, 0.05).cyl(0.06, 0.06, 0.1, M.plasticClear, 0.05, 0.87, -0.05).box(0.25, 0.15, 0.2, M.plasticWhite, -0.15, 0.87, 0);
    p.box(0.25, 0.12, 0.2, new THREE.MeshStandardMaterial({ color: '#a8243e' }), 0.1, 1.35, 0).box(0.2, 0.1, 0.25, M.paper, -0.15, 1.35, 0);
    p.box(0.6, 0.02, 0.55, M.plasticWhite, 0, 1.3, 0);
    p.solid(0.72, 0.7);
    const hinge = p.world(-0.35, 0, 0.32);
    fridgeFreezer.position.set(hinge.x, 1.28, hinge.z); fridgeFreezer.rotation.y = -Math.PI / 2;
    fridgeFreezer.add(mesh(boxGeo(0.7, 0.46, 0.05), M.steel, 0.35, 0.23, 0.0)); fridgeFreezer.add(mesh(boxGeo(0.02, 0.3, 0.03), M.darkSteel, 0.64, 0.12, 0.04));
    fridgeMain.position.set(hinge.x, 0.02, hinge.z); fridgeMain.rotation.y = -Math.PI / 2;
    fridgeMain.add(mesh(boxGeo(0.7, 1.24, 0.05), M.steel, 0.35, 0.62, 0)); fridgeMain.add(mesh(boxGeo(0.02, 0.4, 0.03), M.darkSteel, 0.64, 1.0, 0.04));
    fridgeMain.add(mesh(boxGeo(0.12, 0.09, 0.005), new THREE.MeshStandardMaterial({ color: '#f4f0a0' }), 0.5, 1.1, 0.027));
    kit.scene.add(fridgeFreezer, fridgeMain);
    pspot(p, 'fridge', 0, 0.85, 0.3, 0.7, 1.7, 0.15); pspot(p, 'freezer', 0, 1.5, 0.3, 0.7, 0.4, 0.16);
    anchors['freezer'] = p.world(0, 1.45, 0.1); }
  // water heater, pipes, exhaust, gas box, bin, broom
  { const p = kit.piece(16.22, 7.0, -Math.PI / 2); p.cyl(0.2, 0.2, 0.55, M.plasticWhite, 0, 2.05, 0.08, 20, [0, 0, Math.PI / 2]).cyl(0.01, 0.01, 0.5, M.copperPipe, 0.1, 1.55, 0.05, 6); pspot(p, 'water-heater-kitchen', 0, 2.25, 0.1, 0.6, 0.45, 0.45); }
  { const p = kit.piece(16.22, 6.35); p.cyl(0.015, 0.015, H, M.copperPipe, 0, 0, 0, 8); p.cyl(0.012, 0.012, 4.0, M.copperPipe, 0, 2.6, 1.0, 8, [Math.PI / 2, 0, 0]); pspot(p, 'pipes', 0, 1.5, 0, 0.1, 2.8, 0.1); }
  { const p = kit.piece(15.9, 9.43, Math.PI); p.box(0.3, 0.3, 0.05, M.plasticWhite, 0, 2.3, 0).cyl(0.12, 0.12, 0.02, M.greyMetal, 0, 2.45, 0.03, 12, [Math.PI / 2, 0, 0]); }
  { const p = kit.piece(14.2, 9.43, Math.PI); p.box(0.18, 0.22, 0.1, M.greyMetal, 0, 1.9, 0); pspot(p, 'gas-box', 0, 2.0, 0.05, 0.25, 0.3, 0.15); }
  { const p = kit.piece(15.05, 9.2); p.cyl(0.17, 0.15, 0.5, M.plasticRed, 0, 0, 0).sphere(0.18, M.binBag, 0, 0.52, 0, [1, 0.5, 1]).cyl(0.012, 0.012, 1.3, M.medWood, 0.22, 0, 0, 6, [0.3, 0, 0.1]).solid(0.36, 0.36); pspot(p, 'bin', 0, 0.4, 0, 0.4, 0.7, 0.4); }
  flush('light-kitchen', 'kitchen', 15.1, 7.4, 'west', 0xfff8ec, 35);
  sw('kitchen', 14.0, 5.45, 1, 0);

  // ================================================================ GAMING ROOM
  bed(kit.piece(16.98, 8.42, Math.PI), 1.0, 2.0, M.teak, C[9]);
  { const p = kit.piece(16.98, 8.42, Math.PI); p.box(1.0, 0.05, 0.9, C[2], 0, 0.6, 0.3, [0, 0.1, 0]); pile(p, 0, 0.6, 3, 0.6, 0.5, 3); pspot(p, 'bed-gaming', 0, 0.6, 0, 1, 0.3, 2); anchors['bed-gaming'] = p.world(0, 0.3, 0.8); }
  { const p = kit.piece(17.8, 9.2); p.box(0.4, 0.5, 0.38, M.teak, 0, 0, 0).solid(0.4, 0.38); pspot(p, 'bedside-gaming', 0, 0.45, 0, 0.42, 0.2, 0.4); }
  { const p = kit.piece(16.85, 6.55, Math.PI / 2); armchair(p, M.velvetRed); pile(p, 0, 0, 6, 0.55, 0.5, 9);
    p.torus(0.42, 0.06, M.trim, 0, 0.9, -0.5, [-0.2, 0, 0]); pspot(p, 'carved-mirror', 0, 0.9, -0.45, 0.9, 0.9, 0.2); pspot(p, 'clothes-chair', 0, 0.7, 0, 0.8, 0.5, 0.8); }
  { const p = kit.piece(17.3, 5.6); p.box(1.4, 0.5, 0.42, M.teak, 0, 0, 0).box(1.3, 0.75, 0.05, M.screen, 0, 0.5, -0.1, [-0.12, 0, 0]);
    p.box(0.08, 0.3, 0.24, M.plasticWhite, 0.45, 0.5, 0.05).box(0.12, 0.03, 0.08, M.plasticWhite, 0.1, 0.5, 0.1, [0, 0.4, 0]).box(0.12, 0.03, 0.08, M.plasticWhite, -0.15, 0.5, 0.12, [0, -0.3, 0]);
    p.solid(1.4, 0.42); pspot(p, 'console-games', 0.3, 0.6, 0.05, 0.5, 0.3, 0.3); pspot(p, 'tv-gaming', 0, 0.9, -0.1, 1.3, 0.8, 0.1); shelf(p, 1.2, 1.8); }
  rug(M.rugTeal, 18.4, 7.4, 1.8, 1.2, 0, true);
  { const p = kit.piece(20.05, 8.65, -Math.PI / 2);
    p.box(1.6, 0.03, 0.65, M.whiteLam, 0, 0.73, 0).box(0.03, 0.73, 0.6, M.whiteLam, -0.78, 0, 0).box(0.03, 0.73, 0.6, M.whiteLam, 0.78, 0, 0);
    p.box(0.55, 0.33, 0.02, M.screen, -0.35, 0.95, -0.15).box(0.6, 0.36, 0.02, M.screen, 0.32, 0.95, -0.15).box(0.04, 0.2, 0.04, M.plasticBlack, -0.35, 0.76, -0.17).box(0.04, 0.2, 0.04, M.plasticBlack, 0.32, 0.76, -0.17);
    p.box(0.44, 0.02, 0.14, M.plasticBlack, 0, 0.76, 0.08).box(0.21, 0.01, 0.29, M.paper, 0.5, 0.76, 0.12, [0, 0.2, 0]).cyl(0.05, 0.05, 0.12, M.paper, -0.65, 0.76, 0.15).cyl(0.06, 0.08, 0.02, M.plasticWhite, 0.7, 0.76, -0.15).cyl(0.01, 0.01, 0.35, M.plasticWhite, 0.7, 0.78, -0.15).sphere(0.06, M.plasticWhite, 0.66, 1.15, -0.12);
    p.solid(1.6, 0.65); pspot(p, 'desk-gaming', 0, 0.85, 0, 1.6, 0.3, 0.65); pspot(p, 'notebook', 0.5, 0.78, 0.12, 0.3, 0.06, 0.32); anchors['desk-gaming'] = p.world(0.5, 0.78, 0.12); }
  { const p = kit.piece(19.35, 8.4, Math.PI / 2); p.cyl(0.3, 0.3, 0.06, M.plasticBlack, 0, 0.05, 0, 5).cyl(0.03, 0.03, 0.4, M.chrome, 0, 0.05, 0).box(0.5, 0.08, 0.5, M.plasticBlack, 0, 0.45, 0).box(0.48, 0.6, 0.06, M.plasticBlack, 0, 0.55, -0.24).solid(0.5, 0.5); }
  { const p = kit.piece(20.1, 6.65, -Math.PI / 2); p.box(0.8, 1.6, 0.4, M.blackLam, 0, 0, 0); for (let i = 0; i < 4; i++) { p.box(0.76, 0.02, 0.38, M.whiteLam, 0, 0.35 + i * 0.35, 0); pile(p, 0, 0.0, 1, 0.38 + i * 0.35, 0.3, 20 + i); } p.sphere(0.16, M.plasticBlue, 0.1, 1.72, 0, [1, 0.8, 1.2]).solid(0.8, 0.4); pspot(p, 'open-wardrobe', 0, 0.9, 0.1, 0.8, 1.6, 0.4); }
  { const p = kit.piece(20.1, 7.5, -Math.PI / 2); cabinet(p, 0.8, 1.9, 0.5, M.whiteLam); pspot(p, 'white-wardrobe', 0, 1, 0.1, 0.8, 1.8, 0.5); }
  curtains(18.3, 9.44, 'x', 1.4, M.blueDrape, null, -1);
  { const p = kit.piece(18.3, 9.62); for (let i = 0; i < 12; i++) p.box(1.38, 0.02, 0.04, M.medWood, 0, 0.95 + i * 0.11, 0, [0.6, 0, 0]); }
  ac(18.3, 9.44, Math.PI, 2.5);
  { const p = kit.piece(18.2, 7.0); p.box(0.06, 0.03, 0.12, M.plasticWhite, 0, 0, 0, [0, 0.5, 0]).box(0.06, 0.03, 0.12, M.plasticWhite, 0.2, 0, 0.1).box(0.3, 0.3, 0.06, M.tote, -0.5, 0, -0.2, [0.9, 0.2, 0]); pspot(p, 'socks', 0, 0.05, 0, 0.4, 0.1, 0.3); }
  flush('light-gaming', 'gaming', 18.4, 7.4, 'east');
  sw('gaming', 20.33, 5.5, -1, 0);

  // ================================================================ STUDY BEDROOM
  { const p = kit.piece(20.86, 7.9, Math.PI / 2); // set back from the doorway so you can walk in
    p.box(1.8, 2.0, 0.6, M.orangeVeneer, 0, 0, 0);
    for (const sx of [-0.45, 0.45]) p.box(0.85, 0.6, 0.01, M.frosted, sx, 0.75, 0.305).box(0.85, 0.02, 0.012, M.chrome, sx, 0.74, 0.31).box(0.85, 0.02, 0.012, M.chrome, sx, 1.36, 0.31);
    p.box(0.5, 1.9, 0.5, M.orangeVeneer, 1.15, 0, 0); for (let i = 0; i < 5; i++) p.box(0.46, 0.02, 0.46, M.teak, 1.15, 0.35 + i * 0.35, 0.02);
    p.box(0.7, 0.2, 0.45, M.plasticBlue, 0, 2.0, 0).solid(2.3, 0.6, 0.25, 0);
    pspot(p, 'sliding-wardrobe', 0, 1, 0.3, 1.8, 2, 0.1); pspot(p, 'suitcase', 0, 2.1, 0, 0.7, 0.2, 0.45); anchors['suitcase'] = p.world(0, 2.1, 0); }
  bed(kit.piece(23.94, 8.22, Math.PI), 1.0, 2.0, M.orangeVeneer, C[7]);
  { const p = kit.piece(23.94, 8.22, Math.PI); pile(p, 0, 0.3, 4, 0.6, 0.6, 5); pspot(p, 'bed-study', 0, 0.6, 0, 1, 0.3, 2); anchors['mattress-study'] = p.world(0, 0.45, 0.5); }
  { const p = kit.piece(23.15, 9.0, Math.PI); p.box(0.4, 0.5, 0.38, M.orangeVeneer, 0, 0, 0).box(0.36, 0.01, 0.01, M.teak, 0, 0.25, 0.2).solid(0.4, 0.38); pspot(p, 'nightstand-study', 0, 0.4, 0, 0.42, 0.3, 0.4); }
  curtains(22.5, 9.24, 'x', 3.4, M.leafCurtain, null, -1, 2.7, true);
  spot('curtain-leaf', 22.5, 1.5, 9.05, 3.6, 2.5, 0.3);
  ac(22.5, 9.24, Math.PI, 2.55);
  rug(M.rugBeige, 22.4, 7.3, 2.0, 1.6);
  { const p = kit.piece(23.1, 5.36); p.box(1.0, 1.4, 0.04, M.gold, 0, 0.85, 0.02).geo(new THREE.PlaneGeometry(0.88, 1.28), M.chrome, [0, 1.55, 0.045]); pspot(p, 'gilt-mirror', 0, 1.55, 0.06, 1.0, 1.4, 0.12); anchors['gilt-mirror'] = p.world(0, 1.55, 0.06); }
  { const p = kit.piece(24.43, 6.6, -Math.PI / 2);
    for (let i = 0; i < 6; i++) p.box(0.21, 0.29, 0.004, M.paper, -0.5 + (i % 3) * 0.25, 1.5 + Math.floor(i / 3) * 0.34, 0.003);
    p.box(0.5, 0.36, 0.02, M.darkWood, 0.45, 1.75, 0.01).box(0.42, 0.28, 0.005, M.paper, 0.45, 1.79, 0.022);
    pspot(p, 'papers-wall', 0, 1.8, 0.05, 1.4, 0.8, 0.1); }
  { const p = kit.piece(24.15, 6.3, -Math.PI / 2);
    p.box(1.2, 0.03, 0.55, M.teak, 0, 0.73, 0).box(0.5, 0.7, 0.5, M.teak, -0.32, 0, 0).box(0.03, 0.7, 0.5, M.teak, 0.58, 0, 0);
    p.box(0.6, 0.36, 0.03, M.screen, 0.1, 0.92, -0.15).box(0.05, 0.16, 0.05, M.plasticBlack, 0.1, 0.76, -0.15).cyl(0.035, 0.035, 0.22, M.plasticRed, -0.4, 0.76, -0.1).cyl(0.05, 0.04, 0.08, M.terracotta, 0.45, 0.76, -0.1).sphere(0.07, M.leaf, 0.45, 0.88, -0.1);
    p.box(0.3, 0.04, 0.06, M.plasticWhite, 0.1, 0.76, 0.1).solid(1.2, 0.55);
    pspot(p, 'desk-study', 0, 0.85, 0, 1.2, 0.3, 0.55); anchors['desk-study'] = p.world(-0.3, 0.6, 0.1); }
  { const p = kit.piece(23.5, 6.4, Math.PI / 2); p.cyl(0.3, 0.3, 0.06, M.plasticBlack, 0, 0.05, 0, 5).cyl(0.03, 0.03, 0.4, M.chrome, 0, 0.05, 0).box(0.5, 0.08, 0.5, M.plasticBlack, 0, 0.45, 0).box(0.48, 0.6, 0.06, M.plasticBlack, 0, 0.55, -0.24).box(0.5, 0.5, 0.08, C[10], 0, 0.6, -0.2).solid(0.5, 0.5); pspot(p, 'jacket-chair', 0, 0.8, -0.2, 0.55, 0.6, 0.3); }
  { const p = kit.piece(24.43, 8.6, -Math.PI / 2); shelf(p, 1.0, 1.75); p.box(0.18, 0.14, 0.02, M.darkWood, -0.3, 1.78, 0.05).cyl(0.04, 0.035, 0.07, M.plasticBlack, 0, 1.78, 0.1).sphere(0.06, M.leaf, 0, 1.88, 0.1).box(0.06, 0.12, 0.03, M.plasticWhite, 0.2, 1.78, 0.08); pspot(p, 'shelf-study', 0, 1.85, 0.11, 1.0, 0.25, 0.25); }
  { const p = kit.piece(21.5, 8.6); pile(p, 0, 0, 5, 0, 0.7, 31); p.sphere(0.25, M.binBag, 0.5, 0.2, 0.2, [1, 0.8, 1]); pspot(p, 'clothes-floor', 0, 0.15, 0, 1, 0.3, 0.8); }
  flush('light-study', 'study', 22.5, 7.3, 'east');
  sw('study', 20.57, 5.5, 1, 0);

  // ================================================================ BATHROOM 1
  { const p = kit.piece(23.5, 1.62); p.box(1.62, 0.55, 0.72, M.ceramic, 0, 0, 0).box(1.4, 0.02, 0.52, new THREE.MeshStandardMaterial({ color: '#d0d4d6', roughness: 0.1 }), 0, 0.54, 0.0).box(0.8, 0.01, 0.4, M.plasticPink, 0.1, 0.56, 0);
    p.cyl(0.012, 0.012, 1.1, M.chrome, 0.6, 0.9, -0.33, 8).box(0.1, 0.06, 0.05, M.chrome, 0.6, 0.75, -0.32).solid(1.62, 0.72); pspot(p, 'tub-1', 0, 0.55, 0, 1.6, 0.2, 0.7); }
  { const p = kit.piece(24.15, 2.55, -Math.PI / 2);
    p.cyl(0.08, 0.12, 0.75, M.ceramic, 0, 0, 0).box(0.55, 0.14, 0.42, M.ceramic, 0, 0.75, 0.02).cyl(0.012, 0.012, 0.14, M.chrome, 0, 0.89, -0.14, 8);
    p.box(0.5, 0.65, 0.12, M.chrome, 0, 1.25, -0.16);
    p.solid(0.55, 0.45); pspot(p, 'tap-bath1', 0, 0.95, -0.1, 0.25, 0.2, 0.2); pspot(p, 'basin-1', 0, 0.82, 0.05, 0.55, 0.15, 0.4); }
  const steamMat = new THREE.MeshStandardMaterial({ color: '#eef2f4', roughness: 0.02, metalness: 0.9 });
  const writingMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const mirrorPos = new THREE.Vector3(24.15 - 0.165, 1.6, 2.55);
  { const m = mesh(new THREE.PlaneGeometry(0.46, 0.6), steamMat); m.position.copy(mirrorPos); m.rotation.y = -Math.PI / 2; kit.scene.add(m);
    const w = mesh(new THREE.PlaneGeometry(0.44, 0.58), writingMat); w.position.copy(mirrorPos).add(new THREE.Vector3(-0.003, 0, 0)); w.rotation.y = -Math.PI / 2; kit.scene.add(w);
    spot('mirror-bath1', mirrorPos.x, mirrorPos.y, mirrorPos.z, 0.1, 0.62, 0.48); }
  const bathStream = mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.12, 6), (kitchenStream.material as THREE.Material).clone() as THREE.MeshStandardMaterial);
  bathStream.position.set(24.15 - 0.12, 0.84, 2.55); bathStream.visible = false; kit.scene.add(bathStream);
  { const p = kit.piece(24.2, 2.0, -Math.PI / 2); p.cyl(0.18, 0.18, 0.5, M.plasticWhite, 0, 1.95, 0.05, 20).cyl(0.008, 0.008, 0.6, M.greyMetal, 0.08, 1.35, 0.05, 6); pspot(p, 'heater-bath1', 0, 2.2, 0.05, 0.4, 0.55, 0.4); }
  { const p = kit.piece(24.1, 3.45, -Math.PI / 2); p.box(0.38, 0.4, 0.5, M.ceramic, 0, 0, 0.05).box(0.4, 0.4, 0.18, M.ceramic, 0, 0.4, -0.18).cyl(0.05, 0.05, 0.1, M.paper, 0, 0.8, -0.18).solid(0.4, 0.6); pspot(p, 'toilet-1', 0, 0.5, 0, 0.4, 0.4, 0.6); }
  { const p = kit.piece(22.85, 2.45); p.cyl(0.18, 0.15, 0.5, M.plasticGreen, 0, 0, 0).sphere(0.15, C[10], 0, 0.5, 0, [1, 0.6, 1]).cyl(0.1, 0.1, 0.25, M.plasticBlue, 0.15, 0, 0.4).box(0.3, 0.04, 0.3, M.plasticBlack, 0.3, 0, 0.9).cyl(0.01, 0.01, 1.3, M.medWood, -0.1, 0, -0.35, 6, [0.25, 0, 0]).solid(0.4, 0.4); pspot(p, 'laundry-basket', 0, 0.35, 0, 0.4, 0.6, 0.4); pspot(p, 'scale', 0.3, 0.03, 0.9, 0.35, 0.08, 0.35); }
  flush('light-bath1', 'bath1', 23.5, 2.6, 'east', 0xf0f4ff, 25);
  sw('bath1', 22.67, 3.7, 1, 0);

  // ================================================================ LOUNGE
  { const p = kit.piece(27.0, 7.34, Math.PI); p.box(1.6, 0.92, 0.05, M.screen, 0, 1.1, 0.03).blob(0.1, 0.1); }
  { const p = kit.piece(27.0, 7.15, Math.PI); p.box(1.8, 0.45, 0.4, M.darkWood, 0, 0, 0).cyl(0.07, 0.06, 0.28, M.glass, 0.6, 0.45, 0).sphere(0.12, M.plasticPink, 0.6, 0.8, 0).solid(1.8, 0.4); pspot(p, 'tv-lounge', 0, 1.5, 0.15, 1.6, 0.9, 0.1); }
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.75), M.torn); g.position.set(25.6, 1.05, 7.33); g.rotation.y = Math.PI; kit.scene.add(g);
    spot('torn-wallpaper', 25.6, 1.05, 7.3, 0.6, 0.8, 0.12); anchors['torn-wallpaper'] = new THREE.Vector3(25.6, 1.05, 7.3); }
  { const p = kit.piece(24.82, 6.45, Math.PI / 2);
    p.box(1.7, 0.85, 0.5, M.walnut, 0, 0, 0); for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) p.box(0.5, 0.36, 0.01, M.walnut, -0.55 + i * 0.55, 0.06 + k * 0.4, 0.255).box(0.08, 0.02, 0.02, M.brass, -0.55 + i * 0.55, 0.26 + k * 0.4, 0.27);
    p.box(1.8, 1.3, 0.05, M.walnut, 0, 0.85, -0.22).geo(new THREE.PlaneGeometry(1.6, 1.1), M.chrome, [0, 1.5, -0.19]);
    pile(p, 0.3, 0, 3, 0.85, 0.6, 41); p.solid(1.7, 0.5);
    pspot(p, 'dresser-lounge', 0, 0.6, 0.2, 1.7, 0.7, 0.2); pspot(p, 'lounge-mirror', 0, 1.5, -0.18, 1.6, 1.1, 0.1); }
  const drawerG = new THREE.Group();
  { const c = new THREE.Vector3(24.82 + 0.255, 0.24, 6.45 + 0.55); drawerG.position.copy(c); drawerG.rotation.y = Math.PI / 2;
    drawerG.add(mesh(boxGeo(0.5, 0.36, 0.02), M.walnut, 0, 0, 0)); drawerG.add(mesh(boxGeo(0.08, 0.02, 0.02), M.brass, 0, 0.1, 0.02));
    const lock = mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 12, Math.PI), M.brass, 0, 0.03, 0.04); drawerG.add(lock); drawerG.add(mesh(boxGeo(0.06, 0.05, 0.02), M.brass, 0, 0.0, 0.04));
    kit.scene.add(drawerG); spot('locked-drawer', c.x + 0.03, c.y, c.z, 0.1, 0.4, 0.55); }
  sofa(kit.piece(27.55, 2.3), 2.0, M.navyVelvet, false, [M.plasticPink as THREE.Material, C[0]]);
  armchair(kit.piece(26.15, 2.35), M.beigeFabric);
  { const p = kit.piece(26.15, 2.35); p.box(0.7, 0.05, 0.6, C[10], 0, 0.85, -0.2, [0.5, 0, 0]); }
  { const p = kit.piece(27.4, 3.55); p.box(1.2, 0.05, 0.6, M.teak, 0, 0.4, 0).box(1.1, 0.25, 0.5, M.cream, 0, 0.12, 0).box(0.25, 0.15, 0.15, M.plasticPink, -0.3, 0.45, 0).box(0.2, 0.2, 0.12, M.tote, 0.2, 0.45, 0.05).blob(1.2, 0.6).solid(1.2, 0.6); pspot(p, 'coffee-table-lounge', 0, 0.5, 0, 1.2, 0.3, 0.6); }
  plant(kit.piece(29.1, 4.35), 0, 0, 1.6);
  spot('plant', 29.1, 0.8, 4.35, 0.5, 1.6, 0.5);
  { const p = kit.piece(28.6, 6.8); // child's bicycle
    p.torus(0.18, 0.025, M.rubber, -0.3, 0.2, 0, [0, 0, 0]).torus(0.18, 0.025, M.rubber, 0.3, 0.2, 0, [0, 0, 0]).cyl(0.018, 0.018, 0.6, M.plasticPink, 0, 0.32, 0, 6, [0, 0, Math.PI / 2]).cyl(0.018, 0.018, 0.4, M.plasticPink, 0.15, 0.3, 0, 6, [0, 0, 0.7]).box(0.18, 0.04, 0.08, M.plasticBlack, -0.12, 0.52, 0).box(0.04, 0.02, 0.35, M.plasticPink, 0.32, 0.62, 0).torus(0.06, 0.015, M.plasticWhite, -0.35, 0.06, 0.18, [0, 0, 0]).solid(0.8, 0.4); pspot(p, 'child-bike', 0, 0.35, 0, 0.8, 0.7, 0.4); }
  { const p = kit.piece(25.75, 6.95); p.box(0.6, 0.02, 0.4, M.blackMetal, 0, 0.65, 0).cyl(0.01, 0.01, 0.75, M.blackMetal, 0, 0, 0, 4, [0, 0, 0.6]).cyl(0.01, 0.01, 0.75, M.blackMetal, 0, 0, 0, 4, [0, 0, -0.6]).box(0.4, 0.15, 0.3, M.cardboard, 0, 0.67, 0).solid(0.6, 0.4); pspot(p, 'folding-table', 0, 0.75, 0, 0.6, 0.3, 0.4); }
  // radio on the folding table
  const radioDial = new THREE.MeshStandardMaterial({ color: '#f2d9a0', emissive: new THREE.Color('#ffb84a'), emissiveIntensity: 0 });
  { const p = kit.piece(25.75, 6.85, Math.PI); p.box(0.3, 0.17, 0.12, M.teak, 0, 0.82, 0).box(0.12, 0.06, 0.005, radioDial, 0.06, 0.92, 0.063).cyl(0.04, 0.04, 0.005, M.blackMetal, -0.08, 0.9, 0.063, 12, [Math.PI / 2, 0, 0]).cyl(0.004, 0.004, 0.35, M.chrome, 0.12, 0.99, 0, 4, [0, 0, -0.4]); pspot(p, 'radio', 0, 0.9, 0, 0.32, 0.2, 0.15); }
  { const p = kit.piece(29.2, 7.1); p.cyl(0.13, 0.15, 0.03, M.blackMetal, 0, 0, 0).cyl(0.012, 0.012, 1.5, M.blackMetal, 0, 0, 0).cyl(0.15, 0.2, 0.3, M.paper, 0, 1.45, 0, 16).solid(0.3, 0.3); fixture('lamp-lounge', 'lounge', 29.2, 1.5, 7.1, 0xffe6c4, 18, 'east'); pspot(p, 'floor-lamp', 0, 1.2, 0, 0.35, 1.6, 0.35); }
  { const p = kit.piece(27.3, 6.5); p.box(0.7, 0.01, 0.5, M.plasticGreen, 0, 0, 0, [0, 0.3, 0]).sphere(0.22, M.binBag, 0.8, 0.18, 0.2, [1, 0.8, 1]); pspot(p, 'green-board', 0, 0.05, 0, 0.8, 0.1, 0.6); }
  { const p = kit.piece(28.9, 2.3); p.cyl(0.22, 0.22, 0.03, M.whiteLam, 0, 0.5, 0, 20).cyl(0.02, 0.02, 0.5, M.chrome, 0, 0, 0).solid(0.44, 0.44); }
  curtains(29.44, 3.1, 'z', 1.2, M.navyDrape, M.sheer, -1);
  curtains(29.44, 5.6, 'z', 1.2, M.peachDrape, M.sheer, -1);
  ac(26.5, 1.86, 0, 2.5);
  chandelier('chand-lounge', 'lounge', 27.0, 4.6, 'east', 5, 0.32);
  sw('lounge', 24.57, 5.5, 1, 0);

  // ================================================================ INNER HALL
  flush('light-hall', 'hall', 25.3, 0.5, 'east', 0xfff0d8, 18);
  sw('hall', 25.93, 1.5, -1, 0);
  { const p = kit.piece(25.3, -0.64); p.box(0.6, 0.9, 0.3, M.plasticWhite, 0, 0, 0.15).sphere(0.12, C[3], 0.1, 0.98, 0.15).solid(0.6, 0.3, 0, 0.15); pspot(p, 'shoe-cabinet', 0, 0.7, 0.15, 0.6, 0.5, 0.3); anchors['shoe-cabinet'] = p.world(0, 0.5, 0.3); }

  // ================================================================ BATHROOM 2
  { const p = kit.piece(23.02, -1.75, Math.PI / 2); p.box(1.6, 0.55, 0.72, M.ceramic, 0, 0, 0).box(1.4, 0.02, 0.52, new THREE.MeshStandardMaterial({ color: '#d0d4d6', roughness: 0.1 }), 0, 0.54, 0).cyl(0.012, 0.012, 1.2, M.chrome, -0.5, 0.9, -0.33, 8).solid(1.6, 0.72); pspot(p, 'tub-2', 0, 0.55, 0, 1.6, 0.2, 0.7); }
  { const p = kit.piece(22.85, 0.05, Math.PI / 2); p.box(0.6, 0.8, 0.45, M.whiteLam, 0, 0, 0).box(0.5, 0.12, 0.4, M.ceramic, 0, 0.8, 0.02).cyl(0.012, 0.012, 0.14, M.chrome, 0, 0.92, -0.15, 8).box(0.5, 0.9, 0.02, M.chrome, 0, 1.15, -0.2).solid(0.6, 0.45); pspot(p, 'basin-2', 0, 0.9, 0, 0.6, 0.2, 0.45); pspot(p, 'mirror-bath2', 0, 1.6, -0.18, 0.5, 0.9, 0.08); }
  { const p = kit.piece(24.2, -2.15, -Math.PI / 2); p.box(0.38, 0.4, 0.5, M.ceramic, 0, 0, 0.05).box(0.4, 0.4, 0.18, M.ceramic, 0, 0.4, -0.18).solid(0.4, 0.6); pspot(p, 'toilet-2', 0, 0.5, 0, 0.4, 0.4, 0.6); }
  { const p = kit.piece(24.25, 0.85, -Math.PI / 2); p.box(0.6, 0.85, 0.6, M.plasticWhite, 0, 0, 0).cyl(0.2, 0.2, 0.01, M.glass, 0, 0.86, 0, 20); pile(p, 0, 0, 3, 0.86, 0.3, 51); p.solid(0.6, 0.6); pspot(p, 'washer', 0, 0.85, 0, 0.6, 0.4, 0.6); anchors['washer'] = p.world(0, 0.6, 0); }
  { const p = kit.piece(23.6, -2.55); p.cyl(0.18, 0.18, 0.5, M.plasticWhite, 0, 2.0, 0.2, 20); }
  rug(M.orangeTiger, 23.6, 0.1, 0.7, 0.45);
  { const p = kit.piece(23.5, -1.0); p.cyl(0.15, 0.12, 0.3, M.plasticPink, 0, 0, 0); }
  flush('light-bath2', 'bath2', 23.6, -0.7, 'east', 0xf0f4ff, 25);
  sw('bath2', 24.53, 0.6, -1, 0);

  // ================================================================ LARGE BEDROOM
  { const p = kit.piece(28.2, 1.42, Math.PI);
    p.box(2.4, 2.25, 0.6, M.walnut, 0, 0, 0).box(2.5, 0.12, 0.66, M.walnut, 0, 2.25, 0);
    for (const sx of [-1.15, 1.15]) p.box(0.12, 2.1, 0.04, M.darkWood, sx, 0.05, 0.31);
    p.box(0.55, 1.95, 0.03, M.pine, -0.25, 0.15, 0.6, [0, 0.9, 0]).box(0.55, 1.95, 0.03, M.pine, 0.6, 0.15, 0.55, [0, -0.7, 0]);
    pile(p, 0, 0.2, 5, 0.4, 1.6, 61); pile(p, 0, 0.2, 4, 1.2, 1.6, 62);
    p.solid(2.4, 0.6); pspot(p, 'big-wardrobe', 0, 1.1, 0.35, 2.4, 2.2, 0.2); anchors['big-wardrobe'] = p.world(0, 1.2, 0.2); }
  bed(kit.piece(29.5, -0.8, -Math.PI / 2), 1.6, 2.0, M.walnut, C[4], 1.2);
  { const p = kit.piece(29.5, -0.8, -Math.PI / 2); p.box(1.65, 0.04, 1.4, C[3], 0, 0.6, 0.2); pile(p, 0, 0.2, 7, 0.6, 1.1, 71); pspot(p, 'bed-master', 0, 0.65, 0, 1.6, 0.3, 2); anchors['bed-master'] = p.world(0.4, 0.4, 0.9); }
  for (const z of [-1.95, 0.35]) { const p = kit.piece(30.3, z, -Math.PI / 2); p.box(0.45, 0.55, 0.4, M.walnut, 0, 0, 0); bottle(p, 0.1, 0.55, 0); p.solid(0.45, 0.4); pspot(p, 'bedside-master-' + (z < 0 ? 'n' : 's'), 0, 0.5, 0, 0.45, 0.2, 0.4); }
  { const p = kit.piece(30.54, -0.8, -Math.PI / 2); p.box(0.7, 0.5, 0.03, M.gold, 0, 1.55, 0.015).box(0.62, 0.42, 0.01, new THREE.MeshStandardMaterial({ color: '#3a5a6a', roughness: 0.8 }), 0, 1.59, 0.032); pspot(p, 'painting-master', 0, 1.8, 0.05, 0.7, 0.5, 0.1); }
  { const p = kit.piece(26.33, -1.9, Math.PI / 2);
    p.box(1.8, 0.8, 0.5, M.walnut, 0, 0, 0).box(1.9, 1.6, 0.06, M.walnut, 0, 0.8, -0.22).geo(new THREE.PlaneGeometry(1.6, 1.3), M.chrome, [0, 1.55, -0.185]);
    pile(p, 0, 0, 6, 0.8, 1.4, 81); p.box(0.3, 0.3, 0.2, M.cardboard, -0.6, 0.8, 0.05); p.solid(1.8, 0.5);
    pspot(p, 'dresser-master', 0, 0.9, 0.2, 1.8, 0.3, 0.3); pspot(p, 'master-mirror', 0, 1.55, -0.18, 1.6, 1.3, 0.1); anchors['dresser-master'] = p.world(0.5, 0.85, 0.1); }
  { const p = kit.piece(27.3, 0.85); p.cyl(0.2, 0.22, 0.04, M.darkWood, 0, 0, 0).cyl(0.025, 0.025, 1.75, M.darkWood, 0, 0, 0); for (let i = 0; i < 4; i++) p.cyl(0.01, 0.01, 0.2, M.darkWood, Math.cos(i * 1.57) * 0.08, 1.65, Math.sin(i * 1.57) * 0.08, 4, [Math.sin(i * 1.57) * 0.8, 0, -Math.cos(i * 1.57) * 0.8]); p.sphere(0.25, C[11], 0, 1.4, 0, [1, 1.6, 0.7]).solid(0.4, 0.4); pspot(p, 'coat-rack', 0, 1.2, 0, 0.5, 1.8, 0.5); }
  { const p = kit.piece(27.2, -0.6, 0.6); chair(p, M.velvetRed); p.torus(0.22, 0.03, M.walnut, 0, 1.05, -0.21, [0, 0, 0], Math.PI).solid(0.46, 0.46); }
  { const p = kit.piece(30.0, -3.05); p.box(1.0, 0.03, 0.55, M.blackLam, 0, 0.75, 0); for (const sx of [-0.45, 0.45]) p.box(0.04, 0.75, 0.5, M.blackLam, sx, 0, 0);
    p.box(0.25, 0.15, 0.18, M.plasticClear, -0.2, 0.78, 0).cyl(0.04, 0.04, 0.12, M.plasticBlue, 0.15, 0.78, 0.1); for (let i = 0; i < 8; i++) p.cyl(0.004, 0.004, 0.16, C[(i * 3) % C.length], 0.15 + Math.cos(i) * 0.02, 0.85, 0.1 + Math.sin(i) * 0.02, 4, [0.15 * Math.cos(i), 0, 0.15 * Math.sin(i)]);
    for (let i = 0; i < 4; i++) p.cyl(0.03, 0.03, 0.02, C[i + 2], 0.3, 0.78 + i * 0.022, -0.1, 12);
    p.solid(1.0, 0.55); pspot(p, 'craft-desk', 0, 0.85, 0, 1.0, 0.3, 0.55); }
  { const p = kit.piece(26.6, -3.1); p.box(0.55, 0.8, 0.45, M.whiteLam, 0, 0, 0).box(0.1, 0.004, 0.08, M.plasticPink, 0.1, 0.4, 0.226, [0, 0, 0.6]).box(0.08, 0.004, 0.12, M.plasticGreen, -0.1, 0.55, 0.226, [0, 0, -0.4]).solid(0.55, 0.45); pspot(p, 'splatter-cabinet', 0, 0.5, 0.1, 0.55, 0.8, 0.45); }
  { const p = kit.piece(28.0, 0.8); p.box(0.4, 0.65, 0.4, M.plasticBrown, 0, 0, 0).box(0.38, 0.01, 0.38, M.paper, 0, 0.65, 0).solid(0.4, 0.4); pspot(p, 'drawer-cart', 0, 0.4, 0, 0.42, 0.7, 0.42); }
  { const p = kit.piece(27.8, -2.2); pile(p, 0, 0, 5, 0, 0.8, 91); p.box(0.4, 0.3, 0.25, M.cardboard, 0.7, 0, 0.3, [0, 0.4, 0]); pspot(p, 'clothes-master', 0, 0.15, 0, 1, 0.35, 0.8); }
  curtains(28.3, -3.34, 'x', 2.2, M.plumDrape, M.beigeSheer, 1);
  ac(27.0, 1.74, Math.PI, 2.55);
  flush('light-master', 'master', 28.3, -0.8, 'east', 0xffecd0, 40);
  sw('master', 26.07, 1.2, 1, 0);

  return {
    hotspots, fixtures,
    clock: { hour, minute, second, pos: clockPos },
    fridge: { freezer: fridgeFreezer, main: fridgeMain, pos: fridgePos, light: new THREE.Vector3(15.7, 1.0, 9.0) },
    taps: { 'tap-kitchen': { stream: kitchenStream, pos: new THREE.Vector3(15.9, 1.0, 7.15) }, 'tap-bath1': { stream: bathStream, pos: new THREE.Vector3(24.0, 0.9, 2.55) } },
    tv: { screen: tvScreen, pos: new THREE.Vector3(2.0, 1.5, 4.2) },
    radio: { pos: new THREE.Vector3(25.75, 0.9, 6.85), dial: radioDial },
    mirrorSteam: { mat: steamMat, writing: writingMat, pos: mirrorPos },
    drawer: { group: drawerG, pos: drawerG.position.clone() },
    breaker: { door: breakerDoor, lever: breakerLever, pos: breakerPos },
    anchors, models,
    windows: [new THREE.Vector3(6.5, 1.5, 9.2), new THREE.Vector3(18.3, 1.5, 9.5), new THREE.Vector3(22.5, 1.5, 9.3), new THREE.Vector3(15.1, 1.8, 9.5), new THREE.Vector3(29.5, 1.5, 4.4), new THREE.Vector3(28.3, 1.5, -3.4)],
  };
}
