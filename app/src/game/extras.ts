// Props for the family's nights out: made-up passers-by (generic, nobody real), food you can hold and eat,
// the drive-thru restaurant with its menu board, and the little kiosks at the sports club.
import * as THREE from 'three';

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const glow = (color: string, k = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: k });
function box(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; }
function cyl(p: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); p.add(c); return c; }
function ball(p: THREE.Object3D, r: number, m: THREE.Material, x: number, y: number, z: number, seg = 12) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), m); s.position.set(x, y, z); p.add(s); return s; }
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function plane(p: THREE.Object3D, w: number, h: number, t: THREE.Texture, x: number, y: number, z: number, ry = 0, lit = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, transparent: true }));
  m.position.set(x, y, z); m.rotation.y = ry; p.add(m); return m;
}
export const rng = (seed: number) => { let r = (seed * 7919 + 1013) % 233280; return () => ((r = (r * 9301 + 49297) % 233280) / 233280); };

// ------------------------------------------------------------------------------------------- passers-by
// Made-up people (nobody real): jointed limbs (hip, knee, shoulder, elbow), a shaped torso, a face with a nose,
// ears and brows, everyday Cairo clothes in real-world muted colours, hair or a hijab, sometimes a beard or glasses.
// Geometry is shared by everyone; only the materials differ, so a crowd stays cheap.
export interface Person {
  root: THREE.Group; body: THREE.Group; legs: THREE.Group[]; arms: THREE.Group[]; head: THREE.Mesh;
  knees: THREE.Group[]; elbows: THREE.Group[];
  /** the meshes that make up the top (torso and sleeves): wear() swaps a uniform onto them */
  top: THREE.Mesh[];
}
let PG: ReturnType<typeof personGeo> | null = null;
function personGeo() {
  const cap = (r: number, len: number, seg = 10) => { const g = new THREE.CapsuleGeometry(r, len, 4, seg); g.translate(0, -(len / 2 + r), 0); return g; }; // hangs down from its joint
  const lathe = (pts: [number, number][], seg = 20, z = 0.66) => { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg); g.scale(1, 1, z); return g; };
  const shoe = new THREE.CapsuleGeometry(0.048, 0.17, 4, 8); shoe.rotateX(Math.PI / 2); shoe.scale(1.05, 0.75, 1);
  const hand = new THREE.SphereGeometry(0.05, 10, 8); hand.scale(0.75, 1.2, 0.45);
  const head = new THREE.SphereGeometry(0.112, 22, 16); head.scale(0.92, 1.1, 1);
  const jaw = new THREE.SphereGeometry(0.085, 16, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55); jaw.scale(1, 0.9, 1.08);
  const nose = new THREE.ConeGeometry(0.017, 0.045, 6); nose.rotateX(Math.PI * 0.55);
  const ear = new THREE.SphereGeometry(0.024, 8, 6); ear.scale(0.45, 1, 0.75);
  return {
    thigh: cap(0.074, 0.3), shin: cap(0.056, 0.33), shoe, upper: cap(0.047, 0.22, 8), fore: cap(0.04, 0.2, 8), hand,
    pelvis: lathe([[0, -0.03], [0.15, -0.02], [0.163, 0.06], [0.152, 0.14]], 20, 0.72),
    torso: lathe([[0, 0], [0.148, 0], [0.152, 0.08], [0.147, 0.2], [0.162, 0.34], [0.188, 0.47], [0.196, 0.53], [0.176, 0.58], [0.11, 0.615], [0, 0.625]]),
    skirt: new THREE.CylinderGeometry(0.19, 0.3, 0.86, 20, 1, true),
    neck: new THREE.CylinderGeometry(0.048, 0.056, 0.12, 10), head, jaw, nose, ear,
    eye: new THREE.SphereGeometry(0.013, 8, 6), brow: new THREE.BoxGeometry(0.036, 0.007, 0.01), mouth: new THREE.BoxGeometry(0.036, 0.006, 0.006),
    hair: (cov: number) => new THREE.SphereGeometry(0.121, 18, 10, 0, Math.PI * 2, 0, Math.PI * cov),
    beard: new THREE.SphereGeometry(0.097, 16, 10, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.56, Math.PI * 0.32),
    hijab: new THREE.SphereGeometry(0.134, 18, 12, Math.PI * 0.84, Math.PI * 1.32, 0, Math.PI * 0.8),
    hijabNeck: new THREE.CylinderGeometry(0.115, 0.2, 0.2, 18, 1, true),
    lens: new THREE.TorusGeometry(0.02, 0.003, 4, 14), bridge: new THREE.BoxGeometry(0.02, 0.003, 0.003),
  };
}
const SKIN = ['#d9ab84', '#c99a73', '#b9845c', '#a87350', '#e3bb95', '#8d5b3b', '#c28d66'];
const TOPS = ['#ecebe6', '#2c3e57', '#6b7078', '#3f4a3c', '#7a2e2e', '#c8b89a', '#1f2023', '#9c5a3c', '#d9d2c3', '#8a8f7a', '#3d2f2a', '#a8323e', '#e2d5b5', '#556b2f', '#704214', '#cfcfc9', '#5d7fa3', '#8c6d5a'];
const BOTTOMS = ['#2d3d57', '#3b4b66', '#1d1d20', '#8b7d62', '#55585e', '#4a4036', '#5b5146', '#2e2e33', '#6e6455'];
const SHOES = ['#1a1a1a', '#3a2a1e', '#e8e6e0', '#5a4a3a', '#2a2d33'];
const HAIR = ['#141010', '#1d1612', '#2a1e16', '#0e0d0d', '#3b2a1e'];
const HIJAB = ['#1f2023', '#4a3b4e', '#7a5c5c', '#2f3e57', '#b8a58c', '#d9cfc0', '#6b3d4a', '#55606b', '#8c7b6a'];
const DRESS = ['#1d1d1f', '#2a2733', '#3b3530', '#2b3442', '#4a3f4f'];
export function buildPerson(seed: number, kid = false): Person {
  const G = (PG ??= personGeo());
  const r = rng(seed + 11); const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const mat = (c: string, rough = 0.85, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, ...o });
  const woman = r() < 0.45;
  const skin = mat(pick(SKIN), 0.55), top = mat(pick(TOPS)), bottom = mat(pick(BOTTOMS), 0.9), shoeM = mat(pick(SHOES), 0.5), hairM = mat(pick(HAIR), 0.75);
  const hijab = woman && !kid && r() < 0.8 ? mat(pick(HIJAB), 0.95, { side: THREE.DoubleSide }) : null;
  const longDress = woman && !kid && r() < 0.55, longSleeves = !!hijab || r() < 0.45;
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const legs: THREE.Group[] = [], knees: THREE.Group[] = [], arms: THREE.Group[] = [], elbows: THREE.Group[] = [], topMeshes: THREE.Mesh[] = [];
  // legs: hip → knee → shoe on the ground
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.092, 0.92, 0); body.add(hip);
    mesh(G.thigh, bottom, hip);
    const knee = new THREE.Group(); knee.position.y = -0.43; hip.add(knee);
    mesh(G.shin, bottom, knee); mesh(G.shoe, shoeM, knee, 0, -0.445, 0.045);
    legs.push(hip); knees.push(knee);
  }
  mesh(G.pelvis, bottom, body, 0, 0.88, 0);
  if (longDress) mesh(G.skirt, mat(pick(DRESS), 0.9, { side: THREE.DoubleSide }), body, 0, 0.53, 0);
  topMeshes.push(mesh(G.torso, top, body, 0, 0.93, 0));
  // arms: shoulder → elbow → hand (the sleeve is always the arm's first child)
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.2, 1.47, 0); body.add(sh);
    topMeshes.push(mesh(G.upper, top, sh));
    const el = new THREE.Group(); el.position.y = -0.29; sh.add(el);
    const fore = mesh(G.fore, longSleeves ? top : skin, el); if (longSleeves) topMeshes.push(fore);
    mesh(G.hand, skin, el, 0, -0.3, 0.005);
    arms.push(sh); elbows.push(el);
  }
  mesh(G.neck, skin, body, 0, 1.585, 0);
  // the head: skull, jaw, nose, ears, eyes, brows, mouth
  const head = mesh(G.head, skin, body, 0, 1.71, 0.005);
  mesh(G.jaw, skin, head, 0, -0.025, 0.012);
  mesh(G.nose, skin, head, 0, -0.005, 0.112);
  for (const sx of [-1, 1]) {
    mesh(G.ear, skin, head, sx * 0.103, 0, -0.005);
    mesh(G.eye, mat('#1b1512', 0.3), head, sx * 0.038, 0.022, 0.1);
    const b = mesh(G.brow, hairM, head, sx * 0.039, 0.048, 0.104); b.rotation.z = sx * -0.12;
  }
  mesh(G.mouth, mat('#7a4a40', 0.6), head, 0, -0.058, 0.096);
  if (hijab) { // a headscarf framing the face, wrapped under the chin and over the shoulders
    mesh(G.hijab, hijab, head, 0, 0.004, -0.006);
    mesh(G.hijabNeck, hijab, head, 0, -0.16, -0.01);
  } else {
    const style = r(); const cov = woman ? 0.62 : style < 0.2 ? 0.3 : 0.38 + r() * 0.1;
    const h = mesh(G.hair(cov), hairM, head, 0, 0.012, -0.004); h.rotation.x = -0.32; h.scale.set(0.96, woman ? 1.05 : 1, 1.02);
    if (woman) { const back = mesh(G.hair(0.5), hairM, head, 0, -0.06, -0.03); back.scale.set(0.95, 1.5, 0.9); back.rotation.x = 0.5; } // longer hair down the back
    if (!woman && !kid && r() < 0.45) { // a trimmed beard or heavy stubble, common in Cairo
      const stubble = r() < 0.5, bc = new THREE.Color(stubble ? (skin.color as THREE.Color).getHex() : hairM.color.getHex()).multiplyScalar(stubble ? 0.62 : 1);
      mesh(G.beard, new THREE.MeshStandardMaterial({ color: bc, roughness: 1 }), head, 0, -0.022, 0.014);
      mesh(G.mouth, mat('#7a4a40', 0.6), head, 0, -0.058, 0.1); // lips stay visible through it
    }
  }
  if (!kid && r() < 0.18) { // glasses
    const frame = mat('#151515', 0.4);
    for (const sx of [-1, 1]) mesh(G.lens, frame, head, sx * 0.038, 0.022, 0.112);
    mesh(G.bridge, frame, head, 0, 0.024, 0.113);
  }
  if (kid) root.scale.setScalar(0.66);
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = false; });
  return { root, body, legs, arms, head, knees, elbows, top: topMeshes };
}
/** Put a uniform (a shop coat, a chef's whites, a waiter's vest) on a passer-by. */
export function wear(p: Person, m: THREE.Material, sleeves = true) {
  p.top.forEach((t, i) => { if (i === 0 || sleeves) t.material = m; });
}
/** walking / standing / sitting / riding poses: knees bend through the swing, elbows stay soft */
export function posePerson(p: Person, mode: 'walk' | 'stand' | 'sit' | 'ride' | 'cheer', t: number, phase = 0) {
  const a = t * 7 + phase, s = Math.sin(a), c = Math.cos(a);
  p.body.position.y = mode === 'sit' ? -0.42 : mode === 'walk' ? Math.abs(s) * 0.022 - 0.01 : 0;
  p.body.rotation.y = mode === 'walk' ? s * 0.05 : 0; // the hips and shoulders twist a little with each step
  p.body.rotation.z = mode === 'stand' ? Math.sin(t * 0.9 + phase) * 0.012 : 0; // weight shifting from foot to foot
  p.legs.forEach((l, i) => (l.rotation.x = mode === 'walk' ? s * (i ? 0.42 : -0.42) : mode === 'sit' ? -1.45 : mode === 'ride' ? (i ? 0.15 : -0.12) : 0));
  p.knees.forEach((k, i) => (k.rotation.x = mode === 'walk' ? 0.08 + Math.max(0, i ? -c : c) * 0.85 : mode === 'sit' ? 1.45 : mode === 'ride' ? 0.35 : 0.03));
  p.arms.forEach((ar, i) => {
    if (mode === 'walk') ar.rotation.set(s * (i ? -0.4 : 0.4), 0, (i ? 1 : -1) * 0.07);
    else if (mode === 'ride') ar.rotation.set(-1.2, 0, (i ? -1 : 1) * 0.15);
    else if (mode === 'cheer') ar.rotation.set(-2.9 + Math.sin(t * 9 + i) * 0.25, 0, (i ? 1 : -1) * 0.3);
    else if (mode === 'sit') ar.rotation.set(-0.5, 0, (i ? 1 : -1) * 0.1);
    else ar.rotation.set(i && Math.sin(t * 0.8 + phase) > 0.4 ? -0.9 + Math.sin(t * 5) * 0.2 : 0.05, 0, (i ? 1 : -1) * 0.08); // talking with one hand
  });
  p.elbows.forEach((e, i) => (e.rotation.x = mode === 'walk' ? -0.22 - Math.max(0, i ? s : -s) * 0.3 : mode === 'sit' ? -0.6 : mode === 'ride' ? -0.3 : mode === 'cheer' ? -0.2 : -0.12));
  p.head.rotation.y = mode === 'stand' || mode === 'sit' ? Math.sin(t * 0.5 + phase) * 0.5 : 0;
}

// ------------------------------------------------------------------------------------------- food (life-size, held in your hand)
export type FoodKind = 'burger' | 'burger3' | 'burgerBig' | 'chicken' | 'nuggets' | 'fries' | 'happy' | 'flurry' | 'pie' | 'drink' | 'corn' | 'popcorn' | 'juice' | 'cone' | 'squishy';
const archTex = (bg: string | null) => canvasTex(128, 128, c => {
  if (bg) { c.fillStyle = bg; c.fillRect(0, 0, 128, 128); }
  c.strokeStyle = '#ffc72c'; c.lineWidth = 15; c.lineCap = 'butt';
  c.beginPath(); c.moveTo(14, 112); c.bezierCurveTo(14, -10, 62, -10, 64, 70); c.bezierCurveTo(66, -10, 114, -10, 114, 112); c.stroke();
});
const ARCH_RED = archTex('#da291c');
export function buildFood(kind: FoodKind, color = '#ff9ec7', variant = 0): THREE.Group {
  const g = new THREE.Group();
  const bun = std('#c47f2c', { roughness: 0.55 }), patty = std('#4a2a17', { roughness: 0.9 }), cheese = std('#f6b81c', { roughness: 0.5 }), lettuce = std('#5fae3c', { roughness: 0.8 });
  const burger = (layers: [THREE.Material | 'bun' | 'cheese', number][]) => {
    let y = 0; cyl(g, 0.055, 0.053, 0.02, bun, 0, 0.01, 0, 20); y = 0.02;
    for (const [m, h] of layers) {
      if (m === 'bun') { cyl(g, 0.055, 0.055, h, bun, 0, y + h / 2, 0, 20); }
      else if (m === 'cheese') { const c = box(g, 0.1, h, 0.1, cheese, 0, y + h / 2, 0); c.rotation.y = Math.PI / 4; }
      else cyl(g, 0.058, 0.058, h, m, 0, y + h / 2, 0, 20);
      y += h;
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.056, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), bun); top.scale.y = 0.62; top.position.y = y; g.add(top);
    const sesame = std('#f3e7c4'); for (let i = 0; i < 14; i++) { const a = i * 2.4, rr = 0.012 + (i % 5) * 0.008; const s = ball(g, 0.004, sesame, Math.cos(a) * rr, 0, Math.sin(a) * rr, 5); s.scale.set(1, 0.5, 1.6); s.position.y = y + Math.sqrt(Math.max(0, 0.056 * 0.056 - rr * rr)) * 0.62; }
  };
  const cup = (rt: number, rb: number, h: number, t: THREE.Texture | null, col = '#ffffff') => { const m = cyl(g, rt, rb, h, new THREE.MeshStandardMaterial({ color: t ? '#ffffff' : col, map: t ?? undefined, roughness: 0.5 }), 0, h / 2, 0, 24); return m; };
  switch (kind) {
    case 'burger': burger([[patty, 0.014], ['cheese', 0.004], [lettuce, 0.006]]); break;
    case 'burger3': burger([[patty, 0.013], ['cheese', 0.004], [lettuce, 0.005], ['bun', 0.012], [patty, 0.013], [lettuce, 0.005]]); break; // three-part bun
    case 'burgerBig': burger([[patty, 0.018], ['cheese', 0.004], [std('#d6362c'), 0.006], [lettuce, 0.006]]); g.scale.setScalar(1.18); break;
    case 'chicken': burger([[std('#d9a050', { roughness: 0.95 }), 0.018], [std('#f4f1e6'), 0.004], [lettuce, 0.006]]); break;
    case 'fries': {
      const carton = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.034, 0.1, 4, 1, true).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: '#ffffff', map: ARCH_RED, roughness: 0.6, side: THREE.DoubleSide })); carton.position.y = 0.05; g.add(carton);
      const fry = std('#f5c542', { roughness: 0.7 }); const r = rng(variant + 5);
      for (let i = 0; i < 22; i++) { const f = box(g, 0.008, 0.085 + r() * 0.03, 0.008, fry, (r() - 0.5) * 0.05, 0.1, (r() - 0.5) * 0.05); f.rotation.set((r() - 0.5) * 0.4, r() * 3, (r() - 0.5) * 0.4); }
      break;
    }
    case 'drink': case 'juice': {
      if (kind === 'drink') { cup(0.045, 0.035, 0.15, canvasTex(128, 64, c => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#da291c'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(i * 24, 64); c.quadraticCurveTo(i * 24 + 14, 30, i * 24 + 4, 0); c.lineTo(i * 24 + 12, 0); c.quadraticCurveTo(i * 24 + 22, 30, i * 24 + 10, 64); c.fill(); } })); cyl(g, 0.047, 0.047, 0.01, std('#f4f4f4'), 0, 0.153, 0, 24); }
      else { cyl(g, 0.04, 0.032, 0.13, new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, roughness: 0.05 }), 0, 0.065, 0, 20); cyl(g, 0.036, 0.03, 0.11, std(color, { roughness: 0.3 }), 0, 0.058, 0, 20); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, roughness: 0.05 })); dome.position.y = 0.13; dome.scale.y = 0.5; g.add(dome); }
      const straw = cyl(g, 0.004, 0.004, 0.12, std(kind === 'drink' ? '#da291c' : '#1e9be0'), 0.012, 0.19, 0, 8); straw.rotation.z = -0.15;
      break;
    }
    case 'flurry': case 'cone': {
      if (kind === 'flurry') { cup(0.045, 0.035, 0.08, canvasTex(128, 64, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 64); c.strokeStyle = '#1e5bc6'; c.lineWidth = 6; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(i * 40, 70, 40, Math.PI, 0); c.stroke(); } })); }
      else { const w = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.11, 16).rotateX(Math.PI), std('#d9a35a', { roughness: 0.9 })); w.position.y = 0.055; g.add(w); }
      const top = ball(g, kind === 'flurry' ? 0.042 : 0.034, std(kind === 'flurry' ? '#f8f4ec' : color, { roughness: 0.45 }), 0, kind === 'flurry' ? 0.088 : 0.12, 0, 16); top.scale.y = 0.8;
      if (kind === 'flurry') { const crumb = std('#2a1a12'); const r = rng(9); for (let i = 0; i < 18; i++) box(g, 0.006, 0.006, 0.006, crumb, (r() - 0.5) * 0.06, 0.09 + r() * 0.03, (r() - 0.5) * 0.06); box(g, 0.008, 0.11, 0.004, std('#f0f0f0'), 0.015, 0.12, 0).rotation.z = -0.2; }
      break;
    }
    case 'nuggets': {
      const b = box(g, 0.11, 0.045, 0.075, new THREE.MeshStandardMaterial({ color: '#ffffff', map: ARCH_RED, roughness: 0.6 }), 0, 0.022, 0);
      const lid = box(g, 0.11, 0.004, 0.075, std('#da291c'), 0, 0.075, -0.06); lid.rotation.x = -1.2; void b;
      const n = std('#d4a046', { roughness: 0.95 }); for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.019, 0), n); m.scale.set(1.25, 0.6, 1); m.position.set(-0.035 + (i % 3) * 0.035, 0.052, -0.015 + Math.floor(i / 3) * 0.03); m.rotation.y = i; g.add(m); }
      break;
    }
    case 'happy': {
      box(g, 0.12, 0.08, 0.09, new THREE.MeshStandardMaterial({ color: '#ffffff', map: archTex('#da291c'), roughness: 0.6 }), 0, 0.04, 0);
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 16, Math.PI), std('#ffc72c')); h.position.y = 0.08; g.add(h);
      const toy = ball(g, 0.018, std('#4cc9f0', { roughness: 0.4 }), 0.03, 0.095, 0.02, 10); ball(toy, 0.006, std('#111'), 0.007, 0.004, 0.016, 5); ball(toy, 0.006, std('#111'), -0.007, 0.004, 0.016, 5);
      break;
    }
    case 'pie': box(g, 0.1, 0.028, 0.045, new THREE.MeshStandardMaterial({ color: '#ffffff', map: ARCH_RED, roughness: 0.6 }), 0, 0.014, 0); box(g, 0.02, 0.022, 0.04, std('#e2a84e', { roughness: 0.9 }), 0.058, 0.014, 0); break;
    case 'corn': {
      const t = canvasTex(64, 128, c => { c.fillStyle = '#f2c230'; c.fillRect(0, 0, 64, 128); for (let y = 0; y < 128; y += 6) for (let x = (y / 6) % 2 * 4; x < 64; x += 8) { c.fillStyle = '#e8b11f'; c.fillRect(x, y, 6, 4); } c.fillStyle = 'rgba(40,20,0,0.55)'; for (let i = 0; i < 9; i++) c.fillRect(0, i * 15 + 4, 64, 4); });
      const cob = cyl(g, 0.022, 0.019, 0.15, new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), 0, 0.075, 0, 16); void cob;
      const husk = std('#9cb35a', { roughness: 0.95, side: THREE.DoubleSide }); for (let i = 0; i < 3; i++) { const h = box(g, 0.03, 0.08, 0.002, husk, 0, 0.0, 0); h.rotation.set(0.35, i * 2.1, 0); h.translateZ(0.018); }
      break;
    }
    case 'popcorn': {
      const t = canvasTex(64, 32, c => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#d6262c'; c.fillRect(i * 8, 0, 8, 32); } });
      const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.036, 0.11, 20, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide })); tub.position.y = 0.055; g.add(tub);
      const pc = std('#fbf3dc', { roughness: 0.9 }); const r = rng(3); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.011, 0), pc); m.position.set((r() - 0.5) * 0.08, 0.11 + r() * 0.03, (r() - 0.5) * 0.08); g.add(m); }
      break;
    }
    case 'squishy': {
      const m = std(color, { roughness: 0.45 }); const b = ball(g, 0.05, m, 0, 0.045, 0, 20); b.scale.set(1, 0.85, 0.95);
      const eye = std('#1a1a1a', { roughness: 0.3 }); for (const sx of [-1, 1]) { ball(g, 0.007, eye, sx * 0.018, 0.055, 0.046, 8); ball(g, 0.009, std('#ff7fa8'), sx * 0.032, 0.04, 0.04, 8).scale.set(1, 0.5, 0.4); }
      if (variant === 1) for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.03, 8), m); e.position.set(sx * 0.03, 0.09, 0); e.rotation.z = -sx * 0.3; g.add(e); } // cat ears
      if (variant === 2) { const pit = ball(g, 0.022, std('#7a4a26', { roughness: 0.5 }), 0, 0.035, 0.035, 12); pit.scale.z = 0.5; } // avocado stone
      if (variant === 3) { const sp = std('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.8 }); const r = rng(4); for (let i = 0; i < 20; i++) { const a = r() * 6.28, bb = r() * 3.14; ball(g, 0.003, sp, Math.cos(a) * Math.sin(bb) * 0.051, 0.045 + Math.cos(bb) * 0.043, Math.sin(a) * Math.sin(bb) * 0.048, 4); } } // galaxy glitter
      if (variant === 4) for (const sx of [-1, 1]) ball(g, 0.016, m, sx * 0.025, 0.088, 0.01, 10); // frog eyes on top
      if (variant === 5) { for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const gl = cyl(g, 0.004, 0.006, 0.03, std('#ff5fa2'), sx * (0.045 + k * 0.004), 0.06 + k * 0.012, -0.01, 6); gl.rotation.z = sx * (1.0 + k * 0.25); } } // axolotl gills
      break;
    }
  }
  g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = false; });
  return g;
}

export interface MenuItem { id: string; name: string; price: number; icon: string; bites: number; kind: FoodKind }
export const MENU: MenuItem[] = [
  { id: 'bigmac', name: 'Big Mac', price: 175, icon: '🍔', bites: 6, kind: 'burger3' },
  { id: 'bigtasty', name: 'Big Tasty', price: 230, icon: '🍔', bites: 7, kind: 'burgerBig' },
  { id: 'mcchicken', name: 'McChicken', price: 150, icon: '🍔', bites: 5, kind: 'chicken' },
  { id: 'cheese', name: 'Cheeseburger', price: 70, icon: '🍔', bites: 4, kind: 'burger' },
  { id: 'nuggets', name: 'McNuggets (6)', price: 120, icon: '🍗', bites: 6, kind: 'nuggets' },
  { id: 'fries', name: 'Large Fries', price: 75, icon: '🍟', bites: 6, kind: 'fries' },
  { id: 'happy', name: 'Happy Meal', price: 140, icon: '🎁', bites: 5, kind: 'happy' },
  { id: 'mcflurry', name: 'McFlurry Oreo', price: 85, icon: '🍦', bites: 5, kind: 'flurry' },
  { id: 'pie', name: 'Apple Pie', price: 45, icon: '🥧', bites: 3, kind: 'pie' },
  { id: 'coke', name: 'Large Coke', price: 45, icon: '🥤', bites: 4, kind: 'drink' },
];

// ------------------------------------------------------------------------------------------- the drive-thru restaurant
/** Builds the restaurant into grp (local coords): building at the origin, the drive-thru lane at x = +9.5 heading
 *  north (-z), the menu board at z = +9, pay window z = +1.5, pick-up window z = -2.5, car park to the north. */
export function buildDriveThru(grp: THREE.Group) {
  const asphalt = std('#2a2c31', { roughness: 0.95 }), curb = std('#b9b4a8', { roughness: 0.9 }), grass = std('#26472c', { roughness: 1 }), white = std('#e8e4d8');
  box(grp, 90, 0.04, 90, asphalt, 0, -0.02, 0);
  box(grp, 1.0, 0.16, 22, curb, 11.4, 0.08, 3); box(grp, 0.8, 0.12, 21, grass, 11.4, 0.13, 3); // island between lane and street
  box(grp, 0.1, 0.005, 40, white, 8.2, 0.005, 10); // lane edge
  const lane = canvasTex(256, 1024, c => { c.fillStyle = 'rgba(0,0,0,0)'; c.fillRect(0, 0, 256, 1024); c.fillStyle = '#f2d23a'; c.font = 'bold 70px sans-serif'; c.textAlign = 'center'; c.save(); c.translate(128, 520); c.fillText('DRIVE', 0, -40); c.fillText('THRU', 0, 40); c.restore(); c.beginPath(); c.moveTo(128, 80); c.lineTo(190, 200); c.lineTo(150, 200); c.lineTo(150, 330); c.lineTo(106, 330); c.lineTo(106, 200); c.lineTo(66, 200); c.fill(); });
  const lp = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 9.6), new THREE.MeshStandardMaterial({ map: lane, transparent: true, roughness: 0.8 })); lp.rotation.x = -Math.PI / 2; lp.position.set(9.6, 0.01, 19); grp.add(lp);
  // the building: dark modern box, wood panel, red band with the name, yellow arch feature
  const wall = std('#3a3a3f', { roughness: 0.8 }), wood = std('#8a5a32', { roughness: 0.7 }), red = std('#da291c', { roughness: 0.6 });
  box(grp, 14, 4.2, 10, wall, 0, 2.1, 0); box(grp, 14.6, 0.35, 10.6, std('#222226'), 0, 4.35, 0);
  box(grp, 14.3, 0.9, 10.3, red, 0, 3.75, 0);
  const name = canvasTex(1024, 128, c => { c.fillStyle = '#ffc72c'; c.font = 'bold 92px sans-serif'; c.textAlign = 'center'; c.fillText("McDonald's", 512, 100); });
  plane(grp, 7, 0.88, name, -1.5, 3.75, 5.17); plane(grp, 6, 0.75, name, 7.17, 3.75, 0, Math.PI / 2);
  const archT = archTex(null); plane(grp, 1.5, 1.5, archT, 5.2, 3.75, 5.18); plane(grp, 1.0, 1.0, archT, 7.18, 3.75, -4.0, Math.PI / 2);
  box(grp, 3.4, 3.0, 0.1, wood, 4.6, 1.5, 5.04);
  const inside = canvasTex(512, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#fff3d6'); g.addColorStop(1, '#e9b770'); c.fillStyle = g; c.fillRect(0, 0, 512, 256); c.fillStyle = 'rgba(120,60,20,0.55)'; for (let i = 0; i < 6; i++) { c.fillRect(30 + i * 80, 170, 50, 10); c.fillRect(50 + i * 80, 180, 8, 60); } c.fillStyle = 'rgba(218,41,28,0.8)'; c.fillRect(0, 20, 512, 26); c.fillStyle = '#fff'; c.font = 'bold 20px sans-serif'; c.fillText('ORDER HERE  ·  KIOSK  ·  McCAFÉ', 120, 40); });
  plane(grp, 8.4, 2.6, inside, -2.4, 1.6, 5.06);
  for (let i = 0; i < 5; i++) box(grp, 0.08, 2.7, 0.12, std('#18181b'), -6.6 + i * 2.1, 1.6, 5.1);
  // drive-thru windows on the east wall
  const winT = (label: string) => canvasTex(512, 160, c => { c.fillStyle = '#ffc72c'; c.fillRect(0, 0, 512, 160); c.fillStyle = '#27251f'; c.font = 'bold 84px sans-serif'; c.textAlign = 'center'; c.fillText(label, 256, 112); });
  const winLit = canvasTex(256, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f2c98a'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(160,160,170,0.6)'; c.fillRect(20, 150, 216, 14); c.fillStyle = 'rgba(218,41,28,0.5)'; c.fillRect(40, 60, 70, 60); c.fillStyle = 'rgba(80,80,90,0.5)'; c.fillRect(150, 70, 60, 50); });
  for (const [z, label] of [[1.5, 'PAY HERE'], [-2.5, 'COLLECT HERE']] as [number, string][]) {
    plane(grp, 1.3, 1.05, winLit, 7.02, 1.5, z, Math.PI / 2);
    box(grp, 0.12, 0.08, 1.45, std('#c9ccd1', { metalness: 0.8, roughness: 0.3 }), 7.06, 0.96, z); box(grp, 0.12, 0.08, 1.45, std('#c9ccd1', { metalness: 0.8, roughness: 0.3 }), 7.06, 2.04, z);
    box(grp, 0.4, 0.05, 0.5, std('#c9ccd1', { metalness: 0.8, roughness: 0.3 }), 7.2, 0.95, z); // little counter
    box(grp, 0.9, 0.12, 1.8, red, 7.45, 2.45, z); plane(grp, 1.3, 0.4, winT(label), 7.92, 2.45, z, Math.PI / 2);
  }
  // menu board + speaker
  const board = new THREE.Group(); board.position.set(7.9, 0, 9.2); board.rotation.y = Math.PI / 2; grp.add(board);
  for (const sx of [-1, 1]) cyl(board, 0.07, 0.07, 1.2, std('#222'), sx * 1.1, 0.6, -0.05, 8);
  box(board, 2.6, 1.7, 0.18, std('#1b1b1f'), 0, 1.95, -0.12);
  const mt = canvasTex(1024, 640, c => {
    c.fillStyle = '#121214'; c.fillRect(0, 0, 1024, 640);
    c.fillStyle = '#da291c'; c.fillRect(0, 0, 1024, 92); c.fillStyle = '#ffc72c'; c.font = 'bold 64px sans-serif'; c.textAlign = 'left'; c.fillText("McDonald's  DRIVE-THRU", 34, 68);
    MENU.forEach((m, i) => { const x = 40 + (i % 2) * 500, y = 160 + Math.floor(i / 2) * 92; c.font = '54px sans-serif'; c.fillText(m.icon, x, y + 4); c.fillStyle = '#ffffff'; c.font = 'bold 40px sans-serif'; c.fillText(m.name, x + 74, y - 6); c.fillStyle = '#ffc72c'; c.font = 'bold 34px sans-serif'; c.fillText(`${m.price} EGP`, x + 74, y + 32); });
  });
  plane(board, 2.45, 1.55, mt, 0, 1.95, -0.02);
  const spk = new THREE.Group(); spk.position.set(7.95, 0, 7.6); grp.add(spk);
  cyl(spk, 0.08, 0.08, 1.0, std('#222'), 0, 0.5, 0, 8); box(spk, 0.4, 0.55, 0.3, red, 0, 1.25, 0); box(spk, 0.02, 0.3, 0.2, std('#111'), 0.21, 1.25, 0); box(spk, 0.55, 0.06, 0.45, std('#ffc72c'), 0, 1.56, 0);
  // clearance bar over the lane entrance
  for (const x of [8.0, 11.2]) cyl(grp, 0.09, 0.09, 3, std('#ffc72c'), x, 1.5, 14.5, 10);
  const clr = canvasTex(512, 96, c => { c.fillStyle = '#ffc72c'; c.fillRect(0, 0, 512, 96); c.fillStyle = '#27251f'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.fillText('DRIVE THRU ▲ 2.4 m', 256, 66); });
  box(grp, 3.4, 0.4, 0.2, std('#ffc72c'), 9.6, 2.9, 14.5); plane(grp, 3.2, 0.36, clr, 9.6, 2.9, 14.62);
  // tall pole sign
  cyl(grp, 0.25, 0.3, 11, std('#5a5f66'), -10, 5.5, 12, 12);
  const pole = new THREE.Group(); pole.position.set(-10, 11.6, 12); grp.add(pole);
  box(pole, 3.4, 2.6, 0.4, red, 0, 0, 0); plane(pole, 2.6, 2.6, archTex(null), 0, 0.1, 0.21); plane(pole, 2.6, 2.6, archTex(null), 0, 0.1, -0.21, Math.PI);
  // car-park lines, lamps, palms, a little playground fence
  for (let x = -14; x <= 4; x += 2.8) box(grp, 0.1, 0.005, 4.6, white, x, 0.005, -17);
  box(grp, 22, 0.005, 0.1, white, -5, 0.005, -14.7);
  for (const [x, z] of [[-16, -10], [14, -12], [14, 20], [-16, 10]]) { cyl(grp, 0.1, 0.12, 7, std('#4a4f56'), x, 3.5, z, 8); box(grp, 1.0, 0.18, 0.45, glow('#fff3d0', 4), x, 7.0, z); }
  for (const [x, z] of [[-9, 6.5], [-3, 6.5], [12.5, -6], [12.5, 26]]) {
    const palm = new THREE.Group(); palm.position.set(x, 0, z); grp.add(palm);
    cyl(palm, 0.12, 0.2, 5, std('#6b5236', { roughness: 1 }), 0, 2.5, 0, 8);
    for (let k = 0; k < 7; k++) { const f = box(palm, 0.35, 0.03, 2.2, std('#2f5a2a', { roughness: 1 }), 0, 5, 0); f.geometry.translate(0, 0, 1.1); f.rotation.set(0.5, k / 7 * Math.PI * 2, 0); }
  }
  grp.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
  return { menuTex: mt };
}

/** The cashier's arm reaching out of a drive-thru window (just a sleeve and a hand) holding something. */
export function buildWindowArm(holding: 'card' | 'bag') {
  const g = new THREE.Group(), sleeve = std('#27251f'), skin = std('#c68a5e', { roughness: 0.6 });
  const arm = box(g, 0.5, 0.1, 0.1, sleeve, 0.25, 0, 0); void arm; ball(g, 0.05, skin, 0.52, 0, 0, 10);
  if (holding === 'card') { box(g, 0.06, 0.12, 0.16, std('#2b2b30'), 0.6, 0.02, 0); box(g, 0.005, 0.06, 0.1, glow('#7fd3ff', 1.5), 0.633, 0.04, 0); }
  else {
    const bag = new THREE.Group(); bag.position.set(0.62, -0.08, 0); g.add(bag);
    box(bag, 0.2, 0.26, 0.14, new THREE.MeshStandardMaterial({ color: '#c9a777', roughness: 0.95 }), 0, 0, 0);
    plane(bag, 0.12, 0.12, archTex(null), 0.101, 0.03, 0, Math.PI / 2, false);
    const tray = new THREE.Group(); tray.position.set(0.0, -0.12, 0.2); bag.add(tray);
    for (const [x, c] of [[-0.05, '#da291c'], [0.05, '#ffffff']] as [number, string][]) cyl(tray, 0.035, 0.028, 0.14, std(c), x, 0.07, 0, 12);
  }
  return g;
}

// ------------------------------------------------------------------------------------------- club kiosks
export type KioskKind = 'corn' | 'juice' | 'ice' | 'squishy' | 'gacha';
export interface ShopItem { name: string; price: number; kind: FoodKind; color?: string; variant?: number; bites: number; squish?: boolean }
export const SHOPS: { kind: KioskKind; title: string; sub: string; color: string; items: ShopItem[] }[] = [
  { kind: 'corn', title: 'CORN & POPCORN', sub: 'grilled on coals', color: '#b45309', items: [
    { name: 'Grilled corn', price: 30, kind: 'corn', bites: 6 }, { name: 'Salty popcorn', price: 25, kind: 'popcorn', bites: 7 }, { name: 'Caramel popcorn', price: 35, kind: 'popcorn', bites: 7 }] },
  { kind: 'juice', title: 'FRESH JUICE', sub: 'mango · cane · strawberry', color: '#15803d', items: [
    { name: 'Mango juice', price: 45, kind: 'juice', color: '#ffb31a', bites: 4 }, { name: 'Sugar-cane juice', price: 20, kind: 'juice', color: '#c8d98a', bites: 4 }, { name: 'Strawberry juice', price: 40, kind: 'juice', color: '#e8344e', bites: 4 }] },
  { kind: 'ice', title: 'ICE CREAM', sub: 'cones & cups', color: '#db2777', items: [
    { name: 'Chocolate cone', price: 35, kind: 'cone', color: '#5a3320', bites: 5 }, { name: 'Strawberry cone', price: 35, kind: 'cone', color: '#ff8fb0', bites: 5 }, { name: 'Mango cone', price: 35, kind: 'cone', color: '#ffc04d', bites: 5 }] },
  { kind: 'squishy', title: 'SQUISHY WORLD', sub: 'squeeze me!', color: '#7c3aed', items: [
    { name: 'Kitty squishy', price: 120, kind: 'squishy', color: '#ffb36b', variant: 1, bites: 0, squish: true }, { name: 'Avocado squishy', price: 90, kind: 'squishy', color: '#9ccc4a', variant: 2, bites: 0, squish: true },
    { name: 'Galaxy dumpling', price: 110, kind: 'squishy', color: '#3b2a7a', variant: 3, bites: 0, squish: true }, { name: 'Mochi frog', price: 70, kind: 'squishy', color: '#5fd17a', variant: 4, bites: 0, squish: true }] },
  { kind: 'gacha', title: 'MYSTERY SQUISHY', sub: '30 EGP a capsule', color: '#0e7490', items: [{ name: 'Mystery capsule', price: 30, kind: 'squishy', bites: 0, squish: true }] },
];
export const GACHA: { name: string; color: string; variant: number; rare: string }[] = [
  { name: 'Peach bun', color: '#ffc2a8', variant: 0, rare: 'common' }, { name: 'Mint bear', color: '#9ff0d0', variant: 1, rare: 'common' }, { name: 'Lemon blob', color: '#fff27a', variant: 0, rare: 'common' },
  { name: 'Grape kitty', color: '#b48cff', variant: 1, rare: 'rare' }, { name: 'Night galaxy bun', color: '#1d2a6b', variant: 3, rare: 'rare' }, { name: 'Glitter axolotl', color: '#ffb0d4', variant: 5, rare: 'LEGENDARY' },
];
export function buildKiosk(grp: THREE.Group, x: number, z: number, shop: typeof SHOPS[number]) {
  const k = new THREE.Group(); k.position.set(x, 0, z); grp.add(k); // faces -z (toward the track)
  const body = std('#efe8d8', { roughness: 0.85 }), dark = std('#2a2a2e'), col = std(shop.color, { roughness: 0.6 });
  if (shop.kind === 'gacha') { // a capsule machine, not a stall
    box(k, 0.7, 0.9, 0.6, col, 0, 0.45, 0); box(k, 0.5, 0.12, 0.08, dark, 0, 0.55, -0.32);
    const dome = ball(k, 0.36, new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, roughness: 0.05 }), 0, 1.25, 0, 20); void dome;
    const cols = ['#ff5f7e', '#ffd23f', '#4cc9f0', '#7bd389', '#b48cff', '#ff9f1c']; const r = rng(17);
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, rr = r() * 0.26, y = 1.0 + r() * 0.3; ball(k, 0.055, std(cols[i % 6], { roughness: 0.3 }), Math.cos(a) * rr, y, Math.sin(a) * rr, 10); }
    cyl(k, 0.08, 0.08, 0.05, std('#d9d9d9', { metalness: 0.8, roughness: 0.3 }), 0, 0.75, -0.31, 14).rotation.x = Math.PI / 2;
    const sg = canvasTex(256, 64, c => { c.fillStyle = shop.color; c.fillRect(0, 0, 256, 64); c.fillStyle = '#fff'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText(shop.title, 128, 30); c.font = '18px sans-serif'; c.fillText(shop.sub, 128, 54); });
    plane(k, 0.9, 0.22, sg, 0, 1.75, 0, Math.PI);
    return { front: new THREE.Vector3(x, 0, z - 0.9), size: new THREE.Vector3(1.0, 2, 1.0) };
  }
  box(k, 2.4, 1.0, 1.5, body, 0, 0.5, 0); // counter base
  box(k, 2.5, 0.06, 0.4, std('#c9a77a'), 0, 1.03, -0.62); // counter top
  for (const sx of [-1, 1]) box(k, 0.1, 1.5, 1.5, body, sx * 1.15, 1.75, 0);
  box(k, 2.4, 1.5, 0.08, body, 0, 1.75, 0.71);
  const stripes = canvasTex(256, 32, c => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#ffffff' : shop.color; c.fillRect(i * 16, 0, 16, 32); } });
  const aw = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.9), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.8, side: THREE.DoubleSide })); aw.position.set(0, 2.45, -0.95); aw.rotation.x = -Math.PI / 2 + 0.45; k.add(aw);
  box(k, 2.5, 0.12, 1.6, col, 0, 2.55, 0);
  const sg = canvasTex(512, 128, c => { c.fillStyle = shop.color; c.fillRect(0, 0, 512, 128); c.fillStyle = '#fff'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.fillText(shop.title, 256, 66); c.font = '28px sans-serif'; c.fillText(shop.sub, 256, 108); });
  plane(k, 2.3, 0.58, sg, 0, 2.95, -0.1, Math.PI);
  box(k, 2.4, 0.62, 0.06, std('#1b1b1f'), 0, 2.95, -0.06);
  const bulbs = glow('#ffe7a8', 3); for (let i = 0; i < 9; i++) ball(k, 0.035, bulbs, -1.2 + i * 0.3, 2.1 - Math.sin(i / 8 * Math.PI) * 0.12, -1.28, 6);
  // what's on display
  const r = rng(x * 13 + 7);
  if (shop.kind === 'corn') {
    box(k, 0.9, 0.12, 0.4, dark, -0.55, 1.12, -0.5); box(k, 0.8, 0.02, 0.32, glow('#ff6a1a', 2.5), -0.55, 1.185, -0.5);
    for (let i = 0; i < 5; i++) { const c = buildFood('corn'); c.rotation.z = Math.PI / 2; c.position.set(-0.85 + i * 0.13, 1.22, -0.5); k.add(c); }
    box(k, 0.55, 0.6, 0.45, new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, roughness: 0.05 }), 0.6, 1.36, -0.45); box(k, 0.55, 0.06, 0.45, std('#d6262c'), 0.6, 1.69, -0.45);
    const pc = std('#fbf3dc', { roughness: 0.9 }); for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 0), pc); m.position.set(0.6 + (r() - 0.5) * 0.45, 1.1 + r() * 0.18, -0.45 + (r() - 0.5) * 0.35); k.add(m); }
  } else if (shop.kind === 'juice') {
    const fr = [std('#ffb31a', { roughness: 0.5 }), std('#e8344e', { roughness: 0.5 }), std('#f28c28', { roughness: 0.5 })];
    for (let i = 0; i < 30; i++) ball(k, 0.05, fr[i % 3], -0.9 + r() * 0.8, 1.1 + r() * 0.12, -0.55 + r() * 0.25, 10);
    for (let i = 0; i < 8; i++) { const s = cyl(k, 0.025, 0.025, 1.6, std('#a7b85a', { roughness: 0.9 }), 0.9 + (i % 3) * 0.06, 1.3, 0.45, 8); s.rotation.z = 0.2 + (i % 3) * 0.05; }
    for (let i = 0; i < 4; i++) { const c = buildFood('juice', ['#ffb31a', '#c8d98a', '#e8344e', '#ffb31a'][i]); c.scale.setScalar(1.6); c.position.set(0.15 + i * 0.16, 1.06, -0.6); k.add(c); }
  } else if (shop.kind === 'ice') {
    box(k, 1.6, 0.25, 0.5, new THREE.MeshPhysicalMaterial({ color: '#dff4ff', transparent: true, opacity: 0.4, roughness: 0.05 }), 0, 1.18, -0.45);
    ['#5a3320', '#ff8fb0', '#ffc04d', '#f8f4ec', '#9ff0d0', '#b48cff'].forEach((c, i) => { const tub = box(k, 0.22, 0.08, 0.3, std(c, { roughness: 0.5 }), -0.6 + i * 0.24, 1.1, -0.45); tub.scale.y = 1 + (i % 2) * 0.2; });
    for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 12).rotateX(Math.PI), std('#d9a35a', { roughness: 0.9 })); c.position.set(0.9, 1.12 + i * 0.03, -0.45); k.add(c); }
  } else if (shop.kind === 'squishy') {
    const cols = ['#ffb36b', '#9ccc4a', '#3b2a7a', '#5fd17a', '#ff9ec7', '#fff27a', '#b48cff', '#7fd3ff'];
    for (let row = 0; row < 3; row++) {
      box(k, 2.1, 0.04, 0.35, std('#ffffff'), 0, 1.35 + row * 0.38, 0.45);
      for (let i = 0; i < 9; i++) { const s = buildFood('squishy', cols[(i + row * 3) % 8], (i + row) % 6); s.scale.setScalar(1.3); s.position.set(-0.95 + i * 0.24, 1.37 + row * 0.38, 0.45); s.rotation.y = Math.PI; k.add(s); }
    }
    for (let i = 0; i < 5; i++) { const s = buildFood('squishy', cols[i], i % 6); s.scale.setScalar(1.4); s.position.set(-0.7 + i * 0.35, 1.06, -0.6); s.rotation.y = Math.PI + (r() - 0.5); k.add(s); }
  }
  k.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = false; });
  return { front: new THREE.Vector3(x, 0, z - 1.4), size: new THREE.Vector3(2.6, 2.2, 1.2) };
}
