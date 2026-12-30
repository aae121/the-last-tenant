// The flat's kitchen and its cat.
// The old cook: a furious old man in a chef's hat who rules the kitchen. Walk in and he barks at you: chicken or not?
// You answer (1/2 or tap). He also bakes whatever you bring him.
// The kitty: a ginger cat loose in the flat. She wanders and naps, bolts if you run or stomp up to her, and can be
// caught by sneaking up (crouch) or grabbing her while she sits. Put her down with G. She never attacks.
// Hand her to the old cook and he bakes her in the kitchen oven (off-screen, served under a silver lid).
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import type { AABB } from '../world/kit';
import { ROOMS } from '../world/world';
import { speak } from './people';
import type { Target } from './hit';

const CELL = 0.2, X0 = -0.5, Z0 = -4, NX = 158, NZ = 72;
const OVEN_SPOT = new THREE.Vector3(15.05, 0, 5.85);   // in front of the range (its door faces -x)
const CHEF_HOME = new THREE.Vector3(15.1, 0, 7.3);

// ----------------------------------------------------------------------------------------------- navigation
export class Nav {
  blocked = new Uint8Array(NX * NZ); cost = new Uint8Array(NX * NZ);
  constructor(colliders: AABB[]) {
    for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
      const x = X0 + (i + 0.5) * CELL, z = Z0 + (k + 0.5) * CELL;
      this.blocked[k * NX + i] = ROOMS.some(r => x >= r.x0 - 0.01 && x <= r.x1 + 0.01 && z >= r.z0 - 0.01 && z <= r.z1 + 0.01) ? 0 : 1; // inclusive: cells on a shared edge (a doorway) stay open
    }
    for (const c of colliders) {
      const wall = c.id === 'wall' || c.id === 'door-front';
      if (!wall && c.id?.startsWith('door-')) continue;
      const i0 = Math.max(0, Math.floor((c.minX - X0) / CELL)), i1 = Math.min(NX - 1, Math.floor((c.maxX - X0) / CELL));
      const k0 = Math.max(0, Math.floor((c.minZ - Z0) / CELL)), k1 = Math.min(NZ - 1, Math.floor((c.maxZ - Z0) / CELL));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { if (wall) this.blocked[k * NX + i] = 1; else this.cost[k * NX + i] = 1; }
    }
  }
  idx(x: number, z: number) { const i = Math.floor((x - X0) / CELL), k = Math.floor((z - Z0) / CELL); return i < 0 || k < 0 || i >= NX || k >= NZ ? -1 : k * NX + i; }
  free(x: number, z: number) { const j = this.idx(x, z); return j >= 0 && !this.blocked[j]; }
  /** Distance field toward (x, z): walk downhill to get there. */
  field(x: number, z: number, F: Float32Array) {
    F.fill(1e9); const start = this.idx(x, z); if (start < 0) return;
    const heap: number[] = []; F[start] = 0;
    const push = (n: number) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (F[heap[p]] <= F[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && F[heap[l]] < F[heap[m]]) m = l; if (r < heap.length && F[heap[r]] < F[heap[m]]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const seen = new Uint8Array(NX * NZ); push(start);
    while (heap.length) {
      const n = pop(); if (seen[n]) continue; seen[n] = 1;
      const i = n % NX, k = (n / NX) | 0, d = F[n];
      for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
        if (!di && !dk) continue; const ii = i + di, kk = k + dk; if (ii < 0 || kk < 0 || ii >= NX || kk >= NZ) continue;
        const m = kk * NX + ii; if (this.blocked[m]) continue;
        if (di && dk && (this.blocked[k * NX + ii] || this.blocked[kk * NX + i])) continue;
        const nd = d + (di && dk ? 1.414 : 1) * (this.cost[m] ? 5 : 1);
        if (nd < F[m]) { F[m] = nd; push(m); }
      }
    }
  }
  /** Unit direction downhill from (x, z), or null if there is no way. */
  down(x: number, z: number, F: Float32Array): [number, number] | null {
    const j = this.idx(x, z); if (j < 0) return null;
    const ci = j % NX, ck = (j / NX) | 0; let best = F[j], bi = 0, bk = 0;
    for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) { const ii = ci + di, kk = ck + dk; if (ii < 0 || kk < 0 || ii >= NX || kk >= NZ) continue; const f = F[kk * NX + ii]; if (f < best) { best = f; bi = di; bk = dk; } }
    if (!bi && !bk) return null; const l = Math.hypot(bi, bk); return [bi / l, bk / l];
  }
  clear(ax: number, az: number, bx: number, bz: number) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.1);
    for (let i = 1; i < n; i++) if (!this.free(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false;
    return true;
  }
  randomSpot(test: (x: number, z: number) => boolean = () => true) {
    for (let t = 0; t < 400; t++) {
      const r = ROOMS[Math.floor(Math.random() * ROOMS.length)];
      const x = r.x0 + 0.35 + Math.random() * (r.x1 - r.x0 - 0.7), z = r.z0 + 0.35 + Math.random() * (r.z1 - r.z0 - 0.7);
      const j = this.idx(x, z); if (j >= 0 && !this.blocked[j] && !this.cost[j] && test(x, z)) return new THREE.Vector3(x, 0, z);
    }
    return new THREE.Vector3(9, 0, 6.5);
  }
  /** The nearest free, furniture-free spot to (x, z). */
  nearFree(x: number, z: number) {
    for (let r = 0; r < 3; r += 0.1) for (let a = 0; a < Math.PI * 2; a += 0.4) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, j = this.idx(px, pz);
      if (j >= 0 && !this.blocked[j] && !this.cost[j]) return new THREE.Vector3(px, 0, pz);
      if (r === 0) break;
    }
    return new THREE.Vector3(x, 0, z);
  }
}

/** Someone who walks around the flat on the nav grid. */
export class Mover {
  pos: THREE.Vector3; yaw = 0; private F = new Float32Array(NX * NZ); private goal = new THREE.Vector3(1e9, 0, 1e9); private T = 0;
  constructor(start: THREE.Vector3) { this.pos = start.clone(); }
  /** Step toward goal; true once within stopAt. */
  walk(nav: Nav, goal: THREE.Vector3, dt: number, speed: number, stopAt: number) {
    this.T -= dt;
    if (goal.distanceTo(this.goal) > 0.3 || this.T <= 0) { this.goal.copy(goal); nav.field(goal.x, goal.z, this.F); this.T = 0.8; }
    const d = Math.hypot(goal.x - this.pos.x, goal.z - this.pos.z); if (d < stopAt) return true;
    const dir = d < 0.7 && nav.clear(this.pos.x, this.pos.z, goal.x, goal.z) ? [(goal.x - this.pos.x) / d, (goal.z - this.pos.z) / d] : nav.down(this.pos.x, this.pos.z, this.F);
    if (!dir) return true;
    const nx = this.pos.x + dir[0] * speed * dt, nz = this.pos.z + dir[1] * speed * dt;
    if (nav.free(nx, nz)) { this.pos.x = nx; this.pos.z = nz; } else if (nav.free(nx, this.pos.z)) this.pos.x = nx; else if (nav.free(this.pos.x, nz)) this.pos.z = nz; // slide round corners
    this.turn(Math.atan2(dir[0], dir[1]), dt);
    return false;
  }
  turn(yaw: number, dt: number, rate = 6) { let dy = yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * rate); }
  face(p: THREE.Vector3, dt: number) { this.turn(Math.atan2(p.x - this.pos.x, p.z - this.pos.z), dt, 5); }
}

// ----------------------------------------------------------------------------------------------- models
const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(g, m); me.position.set(x, y, z); return me; };

function buildChef() {
  // a grumpy old cook: bald on top, wild white side hair, a huge white mustache, thick glasses, a red angry face,
  // striped shirt, a stained apron, a crooked chef's hat, and a wooden ladle he waves at you
  const root = new THREE.Group();
  const skin = std('#c9705a', { roughness: 0.6 }), white = std('#f4f1ea', { roughness: 0.95 }), black = std('#121212');
  const shirtT = (() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const c = cv.getContext('2d')!; c.fillStyle = '#e9e4d6'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#3b5f8f'; for (let x = 0; x < 64; x += 8) c.fillRect(x, 0, 3, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; })();
  const apronT = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d')!; c.fillStyle = '#f2efe6'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 14; i++) { c.fillStyle = ['#a8561b', '#c23b22', '#d8a520', '#6b4423'][i % 4]; c.globalAlpha = 0.6; c.beginPath(); c.ellipse(Math.random() * 128, 30 + Math.random() * 98, 3 + Math.random() * 9, 2 + Math.random() * 6, Math.random() * 3, 0, 7); c.fill(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const body = new THREE.Group(); root.add(body);
  for (const s of [-1, 1]) { body.add(mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.78, 10), std('#4a4a52'), s * 0.11, 0.39, 0)); body.add(mesh(new THREE.BoxGeometry(0.12, 0.07, 0.26), std('#2a1a10'), s * 0.11, 0.035, 0.04)); }
  const belly = mesh(new THREE.SphereGeometry(1, 18, 14), std('#ffffff', { map: shirtT }), 0, 1.08, 0.02); belly.scale.set(0.27, 0.36, 0.25); body.add(belly);
  const apron = mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.62, 18, 1, true, -1.1, 2.2), std('#ffffff', { map: apronT, side: THREE.DoubleSide }), 0, 0.88, 0.04); body.add(apron);
  body.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 10), skin, 0, 1.45, 0)); // neck
  const head = new THREE.Group(); head.position.y = 1.6; body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.13, 20, 16), skin); skull.scale.set(1, 1.05, 1); head.add(skull);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const tuft = mesh(new THREE.ConeGeometry(0.03, 0.12, 6), white, s * (0.12 + Math.random() * 0.03), -0.01 + i * 0.025, -0.06 + i * 0.03); tuft.rotation.z = -s * (1.1 + Math.random() * 0.5); head.add(tuft); } // wild white hair
    head.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), skin, s * 0.135, -0.01, 0)); // ears
    head.add(mesh(new THREE.SphereGeometry(0.024, 10, 8), std('#ffffff', { roughness: 0.3 }), s * 0.046, 0.025, 0.115));
    head.add(mesh(new THREE.SphereGeometry(0.009, 6, 5), black, s * 0.046, 0.025, 0.138));
    head.add(mesh(new THREE.TorusGeometry(0.036, 0.007, 6, 18), black, s * 0.047, 0.025, 0.13)); // thick glasses
    const brow = mesh(new THREE.BoxGeometry(0.075, 0.03, 0.03), white, s * 0.05, 0.075, 0.12); brow.rotation.z = s * 0.5; head.add(brow); // bushy white brows, furious
    const mst = mesh(new THREE.SphereGeometry(1, 12, 8), white, s * 0.045, -0.045, 0.12); mst.scale.set(0.06, 0.025, 0.035); mst.rotation.z = -s * 0.35; head.add(mst); // huge mustache
  }
  head.add(mesh(new THREE.BoxGeometry(0.03, 0.006, 0.006), black, 0, 0.025, 0.135)); // glasses bridge
  head.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), std('#b5513f'), 0, 0.0, 0.135)); // big red nose
  const mouth = mesh(new THREE.SphereGeometry(1, 12, 8), std('#3a0505'), 0, -0.08, 0.115); mouth.scale.set(0.04, 0.012, 0.02); head.add(mouth);
  const hat = new THREE.Group(); hat.position.set(0.02, 0.1, -0.01); hat.rotation.z = -0.25; head.add(hat); // crooked chef's hat
  hat.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 18), white));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; hat.add(mesh(new THREE.SphereGeometry(0.075, 12, 10), white, Math.cos(a) * 0.06, 0.12, Math.sin(a) * 0.06)); }
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.28, 1.34, 0); body.add(sh);
    sh.add(mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.55, 10), std('#ffffff', { map: shirtT }), 0, -0.27, 0));
    sh.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), skin, 0, -0.57, 0));
    arms.push(sh);
  }
  const ladle = new THREE.Group(); ladle.position.set(0, -0.58, 0.03); arms[1].add(ladle);
  ladle.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), std('#a0703c'), 0, -0.15, 0));
  ladle.add(mesh(new THREE.SphereGeometry(0.05, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#a0703c', { side: THREE.DoubleSide }), 0, -0.37, 0).rotateX(Math.PI) as THREE.Mesh);
  // steam from his ears when he's shouting
  const steam: THREE.Mesh[] = [];
  const steamM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false });
  for (let i = 0; i < 6; i++) { const p = mesh(new THREE.SphereGeometry(0.03, 8, 6), steamM.clone()); p.visible = false; head.add(p); steam.push(p); }
  // the serving plate, held out in front
  const plate = new THREE.Group(); plate.position.set(0, 1.0, 0.45); root.add(plate); plate.visible = false;
  plate.add(mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.018, 28), std('#fbfbf8', { roughness: 0.2 })));
  const chicken = new THREE.Group(); plate.add(chicken);
  const roast = std('#a8561b', { roughness: 0.45 });
  const breast = mesh(new THREE.SphereGeometry(1, 16, 12), roast, 0, 0.055, 0); breast.scale.set(0.085, 0.055, 0.1); chicken.add(breast);
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.07, 0.05, 0.04); leg.rotation.set(-0.5, 0, s * 0.5); chicken.add(leg);
    const th = mesh(new THREE.SphereGeometry(1, 12, 10), roast, 0, 0.03, 0); th.scale.set(0.035, 0.05, 0.035); leg.add(th);
    leg.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6), std('#efe6d2'), 0, 0.09, 0));
  }
  for (let i = 0; i < 5; i++) chicken.add(mesh(new THREE.SphereGeometry(0.014, 6, 5), std('#3f8f2a'), Math.cos(i * 1.3) * 0.12, 0.02, Math.sin(i * 1.3) * 0.11)); // parsley
  const cloche = mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std('#d9dde2', { metalness: 1, roughness: 0.18 }), 0, 0.01, 0); plate.add(cloche);
  cloche.add(mesh(new THREE.SphereGeometry(0.02, 10, 8), std('#d9dde2', { metalness: 1, roughness: 0.2 }), 0, 0.155, 0));
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
  return { root, body, head, mouth, arms, steam, plate, chicken, cloche };
}

export function buildKitty() {
  const root = new THREE.Group();
  const ginger = std('#d77a2a', { roughness: 0.9 }), cream = std('#f3e3c8', { roughness: 0.9 }), pink = std('#e98a95');
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32; const c = cv.getContext('2d')!;
  c.fillStyle = '#d77a2a'; c.fillRect(0, 0, 128, 32); c.fillStyle = '#a9531a';
  for (const u of [10, 22, 34, 46, 74, 86, 98, 110]) c.fillRect(u, 0, 4, 22); // tabby bands over the back, belly left plain
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const body = mesh(new THREE.SphereGeometry(1, 16, 12), std('#ffffff', { roughness: 0.9, map: tex }), 0, 0.17, 0); body.scale.set(0.085, 0.085, 0.17); root.add(body);
  const chest = mesh(new THREE.SphereGeometry(1, 12, 10), cream, 0, 0.15, 0.1); chest.scale.set(0.06, 0.065, 0.06); root.add(chest);
  const head = new THREE.Group(); head.position.set(0, 0.26, 0.17); root.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.07, 16, 12), ginger));
  const muzzle = mesh(new THREE.SphereGeometry(1, 10, 8), cream, 0, -0.02, 0.055); muzzle.scale.set(0.035, 0.025, 0.025); head.add(muzzle);
  head.add(mesh(new THREE.SphereGeometry(0.008, 6, 5), pink, 0, -0.005, 0.072));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.028, 0.06, 4), ginger, s * 0.04, 0.065, -0.005); ear.rotation.z = -s * 0.25; head.add(ear);
    head.add(mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: '#7fdc4a' }), s * 0.027, 0.012, 0.06));
    head.add(mesh(new THREE.SphereGeometry(0.005, 6, 4), new THREE.MeshBasicMaterial({ color: '#000000' }), s * 0.027, 0.012, 0.071));
  }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.2, -0.16), new THREE.Vector3(0, 0.3, -0.24), new THREE.Vector3(0, 0.42, -0.22), new THREE.Vector3(0.03, 0.46, -0.16)]), 12, 0.016, 6), ginger);
  const tailPivot = new THREE.Group(); tailPivot.add(tail); root.add(tailPivot);
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.05, 0.11], [0.05, 0.11], [-0.05, -0.11], [0.05, -0.11]]) {
    const g = new THREE.Group(); g.position.set(x, 0.13, z); root.add(g);
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.13, 6), ginger, 0, -0.065, 0));
    g.add(mesh(new THREE.SphereGeometry(0.02, 6, 5), cream, 0, -0.125, 0.006));
    legs.push(g);
  }
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
  return { root, head, legs, tailPivot, body };
}

// ----------------------------------------------------------------------------------------------- the pair
type ChefMode = 'idle' | 'ask' | 'serve' | 'refused' | 'toOven' | 'cooking' | 'present' | 'home';
type KittyMode = 'wander' | 'sit' | 'bolt' | 'carried' | 'chef' | 'oven' | 'gone';
const ASKS = [
  'YOU! YES, YOU! DO YOU WANT CHICKEN OR NOT?!',
  'I\'VE BEEN STANDING AT THIS STOVE SINCE DAWN! CHICKEN?! YES OR NO?!',
  'DON\'T JUST STAND IN MY KITCHEN LIKE A LAMP POST! CHICKEN OR NOT?!',
  'I AM ASKING ONE TIME! ONE! DO! YOU! WANT! CHICKEN?!',
];

export class Friends {
  private nav: Nav;
  private chef = buildChef(); private kitty = buildKitty();
  private cm = new Mover(CHEF_HOME); private cMode: ChefMode = 'idle'; private cT = 0; private askCd = 0; private shoutT = 0;
  private kPos = new THREE.Vector3(); private kYaw = 0; private kMode: KittyMode = 'wander'; private kT = 0;
  private kField = new Float32Array(NX * NZ); private kTarget = new THREE.Vector3(); private kScareCd = 0;
  private meowT = 8; private grumbleT = 5; private now = 0; private inKitchen = false;
  private focus: 'chef' | 'kitty' | null = null;
  private lastP = new THREE.Vector3(); private purr?: { stop(): void };
  private ovenLight: THREE.PointLight; private ovenGlow: THREE.Mesh; private cookDead = false;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, colliders: AABB[]) {
    this.nav = new Nav(colliders);
    scene.add(this.chef.root, this.kitty.root);
    this.ovenLight = new THREE.PointLight('#ff7a2a', 0, 3, 2); this.ovenLight.position.set(15.4, 0.45, 5.82); scene.add(this.ovenLight);
    this.ovenGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.43), new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0, toneMapped: false }));
    this.ovenGlow.position.set(15.598, 0.425, 5.82); this.ovenGlow.rotation.y = -Math.PI / 2; scene.add(this.ovenGlow);
  }

  /** New game or load. */
  reset() {
    const s = this.g.s;
    this.dropPurr();
    if (this.kitty.root.parent !== this.scene) this.scene.add(this.kitty.root);
    this.kitty.root.scale.setScalar(1); this.kitty.root.rotation.set(0, 0, 0);
    this.cm.pos.copy(CHEF_HOME); this.cm.yaw = -Math.PI / 2; this.cMode = 'idle'; this.askCd = 0; this.inKitchen = false;
    this.cookDead = !!s.flags['dead-cook']; this.chef.root.visible = !this.cookDead; this.chef.root.rotation.x = 0;
    this.chef.plate.visible = false; this.ovenLight.intensity = 0; (this.ovenGlow.material as THREE.MeshBasicMaterial).opacity = 0;
    if (s.flags['kitty-baked']) { this.kMode = 'gone'; this.kitty.root.visible = false; }
    else { this.kMode = 'wander'; this.kitty.root.visible = true; this.kPos.copy(this.nav.randomSpot((x, z) => Math.hypot(x - this.P.pos.x, z - this.P.pos.z) > 8)); this.newKittyTarget(); }
  }

  get carrying() { return this.kMode === 'carried'; }
  targets(): Target[] {
    return [{
      id: 'cook', radius: 0.5, alive: () => !this.cookDead, center: () => this.cm.pos.clone().setY(1.3),
      hit: hard => {
        if (this.cMode === 'ask') { this.g.ui.endChoice(); this.cMode = 'idle'; }
        if (!hard) { this.yell('YOU HIT AN OLD MAN?! WITH A SLIPPER?! AFTER I FED YOU?!'); this.askCd = 30; return; }
        this.yell('AAARGH! WHO WILL COOK FOR YOU NOW?!');
        this.cookDead = true; this.g.s.flags['dead-cook'] = true; this.chef.plate.visible = false;
        this.ovenLight.intensity = 0; (this.ovenGlow.material as THREE.MeshBasicMaterial).opacity = 0;
        if (this.kMode === 'chef' || this.kMode === 'oven') { // she gets away
          this.scene.add(this.kitty.root); this.kitty.root.scale.setScalar(1); this.kitty.root.rotation.set(0, 0, 0);
          this.kPos.copy(this.nav.nearFree(OVEN_SPOT.x - 0.3, OVEN_SPOT.z + 0.5)); this.bolt();
          setTimeout(() => this.g.ui.toast('The kitty leaps free and bolts out of the kitchen!'), 1500);
        }
        this.g.combat?.kill(this.chef.root, 1.6); this.g.autosave();
      },
    }];
  }
  /** Where the kitty is, for people who gossip about her. */
  kittyStatus(): 'baked' | 'carried' | string {
    if (this.kMode === 'gone' || this.kMode === 'oven' || this.kMode === 'chef') return 'baked';
    if (this.kMode === 'carried') return 'carried';
    return ROOMS.find(r => this.kPos.x > r.x0 && this.kPos.x < r.x1 && this.kPos.z > r.z0 && this.kPos.z < r.z1)?.name ?? 'Corridor';
  }

  // ------------------------------------------------------------------------------------------- interaction
  /** What the crosshair is on, if it's one of us. Called from the game's focus pass. */
  prompt(): string | null {
    this.focus = null;
    if (this.g.paused) return null;
    const cam = this.P.camera, ray = new THREE.Ray(); cam.getWorldPosition(ray.origin); cam.getWorldDirection(ray.direction);
    const look = (p: THREE.Vector3, y: number, r: number, max: number) => {
      const c = new THREE.Vector3(p.x, y, p.z), d = c.distanceTo(ray.origin);
      return d < max && ray.distanceToPoint(c) < r && c.clone().sub(ray.origin).dot(ray.direction) > 0 && this.nav.clear(ray.origin.x, ray.origin.z, p.x, p.z) ? d : Infinity;
    };
    const dk = !this.kittyAway && (this.kMode === 'wander' || this.kMode === 'sit' || this.kMode === 'bolt') ? look(this.kPos, 0.2, 0.32, 2.0) : Infinity;
    const dc = this.cookDead ? Infinity : look(this.cm.pos, 1.2, 0.5, 2.6);
    if (dk < dc && dk < Infinity) { this.focus = 'kitty'; return 'Catch · kitty'; }
    if (dc < Infinity) {
      this.focus = 'chef';
      if (this.kMode === 'carried') return 'Give the kitty · the old cook';
      if (this.cMode === 'toOven' || this.cMode === 'cooking') return 'The old cook is busy';
      return 'Talk · the old cook';
    }
    return null;
  }
  /** E pressed: returns true if one of us handled it. */
  interact() {
    if (this.focus === 'kitty') { this.tryCatch(); return true; }
    if (this.focus === 'chef') { this.talkChef(); return true; }
    return false;
  }
  /** G: put the kitty down. */
  drop() {
    if (this.kMode !== 'carried') return false;
    this.dropPurr(); this.scene.add(this.kitty.root); this.kitty.root.scale.setScalar(1); this.kitty.root.rotation.set(0, 0, 0);
    const f = new THREE.Vector3(-Math.sin(this.P.yaw), 0, -Math.cos(this.P.yaw));
    const spot = this.P.pos.clone().addScaledVector(f, 0.6);
    this.kPos.copy(this.nav.free(spot.x, spot.z) ? spot : this.P.pos); this.kYaw = this.P.yaw + Math.PI;
    this.A.meow(this.kPos.clone().setY(0.3));
    this.kMode = 'bolt'; this.kScareCd = 3; this.newKittyTarget(true);
    this.g.ui.say('I set her down. She hits the floor running, tail straight up, and vanishes down the flat.');
    return true;
  }

  private tryCatch() {
    const d = this.kPos.distanceTo(this.P.pos);
    if (d > 1.5) { this.g.ui.say('Too far. I need to get closer, quietly.'); return; }
    if (this.kMode === 'sit' || this.P.crouch) {
      this.kMode = 'carried'; this.A.meow(this.kPos.clone().setY(0.3));
      this.P.camera.add(this.kitty.root); this.kitty.root.position.set(0.05, -0.4, -0.62); this.kitty.root.rotation.set(0.25, Math.PI + 0.3, 0); this.kitty.root.scale.setScalar(0.75);
      this.purr = this.A.purr(true);
      this.g.ui.say('Got her! A warm, wriggling, purring ginger loaf.');
      this.g.ui.toast('Take her to the old cook in the kitchen (E on him), or press G to put her down.');
    } else {
      this.bolt(); this.g.ui.say('She slips out of my hands and is gone. Sneak up on her: crouch (C), or grab her while she sits.');
    }
  }
  private yell(line: string, extra = '') {
    this.shoutT = 2.4;
    this.A.bellow(this.cm.pos.clone().setY(1.6));
    speak(line.toLowerCase(), { who: 'old cook', lang: 'en', pitch: 0.45, rate: 1.25, volume: 1 });
    this.g.ui.say(`The old cook: "${line}"${extra}`);
    if (this.cm.pos.distanceTo(this.P.pos) < 5) { let n = 0; const iv = setInterval(() => { this.P.yaw += (Math.random() - 0.5) * 0.02; if (++n > 12) clearInterval(iv); }, 40); }
  }
  private talkChef() {
    if (this.kMode === 'carried') { this.takeKitty(); return; }
    if (this.cMode === 'toOven' || this.cMode === 'cooking') { this.yell('NOT NOW! CAN\'T YOU SEE THE OVEN IS ON?!'); return; }
    if (this.cMode === 'ask' || this.cMode === 'serve' || this.cMode === 'refused' || this.cMode === 'present') return;
    this.ask();
  }
  private ask() {
    this.cMode = 'ask'; this.askCd = 30;
    this.yell(ASKS[Math.floor(Math.random() * ASKS.length)]);
    this.g.ui.choose('The old cook glares at you, ladle raised. Chicken?', ['Yes, chicken please!', 'No, thank you.'], i => {
      if (this.cMode !== 'ask') return;
      if (i === 0) {
        this.cMode = 'serve'; this.cT = 0;
        this.chef.plate.visible = true; this.chef.chicken.visible = true; this.chef.cloche.visible = false;
        this.A.thud(this.cm.pos.clone().setY(1), 0.5, 120);
        this.yell('FINALLY! A DECISION! HERE! EAT! AND DON\'T LEAVE A SINGLE BONE!', ' He shoves a steaming grilled chicken at you.');
      } else if (i === 1) {
        this.cMode = 'refused'; this.cT = 0;
        this.chef.plate.visible = true; this.chef.chicken.visible = true; this.chef.cloche.visible = false;
        this.yell('NO?! NO?!! I PLUCKED THIS CHICKEN WITH MY OWN HANDS! FINE! I\'LL EAT IT MYSELF!', ' He tears into the chicken, glaring at you the whole time.');
      } else {
        this.cMode = 'idle';
        this.yell('HELLO?! ARE YOU DEAF?! FORGET IT! NOBODY APPRECIATES ME IN THIS HOUSE!');
      }
    }, 10000);
  }
  private takeKitty() {
    this.dropPurr(); this.kMode = 'chef'; this.scene.add(this.kitty.root); this.kitty.root.scale.setScalar(1);
    this.cMode = 'toOven';
    this.yell('A CAT?! IN MY KITCHEN?! ...GIVE IT HERE. INTO THE OVEN. TONIGHT WE EAT SOMETHING NEW!', ' He grabs her by the scruff and stomps to the oven.');
  }
  private dropPurr() { this.purr?.stop(); this.purr = undefined; }

  // ------------------------------------------------------------------------------------------- kitty
  private newKittyTarget(far = false) {
    this.kTarget.copy(this.nav.randomSpot((x, z) => !far || Math.hypot(x - this.P.pos.x, z - this.P.pos.z) > 6));
    this.nav.field(this.kTarget.x, this.kTarget.z, this.kField);
  }
  private bolt() {
    this.kMode = 'bolt'; this.kScareCd = 5; this.newKittyTarget(true);
    this.A.meow(this.kPos.clone().setY(0.3));
  }
  /** The kitty on the TV sofa with the family (the den runs her there). */
  kittyAway = false;
  get kittyFree() { return !this.kittyAway && (this.kMode === 'wander' || this.kMode === 'sit'); }
  kittyAt() { return this.kPos.clone(); }
  setKittyAway(on: boolean, back?: THREE.Vector3) {
    this.kittyAway = on; this.kitty.root.visible = !on;
    if (!on) { if (back) this.kPos.copy(back); this.kMode = 'wander'; this.newKittyTarget(); }
  }
  private updateKitty(dt: number, moved: number) {
    const k = this.kitty, t = this.now;
    if (this.kittyAway) { k.root.visible = false; return; }
    if (this.kMode === 'gone' || this.kMode === 'oven') { k.root.visible = false; return; }
    k.root.visible = true;
    if (this.kMode === 'carried') { // squirming in your arms
      k.root.rotation.z = Math.sin(t * 3) * 0.08; k.head.rotation.y = Math.sin(t * 1.3) * 0.5;
      k.tailPivot.rotation.z = Math.sin(t * 4) * 0.3; for (const l of k.legs) l.rotation.x = 0.6;
      return;
    }
    if (this.kMode === 'chef') { // dangling from the cook's hands
      const f = new THREE.Vector3(Math.sin(this.cm.yaw), 0, Math.cos(this.cm.yaw));
      k.root.position.copy(this.cm.pos).addScaledVector(f, 0.42).setY(0.85); k.root.rotation.set(0, this.cm.yaw, 0);
      k.tailPivot.rotation.z = Math.sin(t * 5) * 0.4; for (const l of k.legs) l.rotation.x = 0.5 + Math.sin(t * 9 + l.position.x * 40) * 0.3;
      return;
    }
    const d = this.kPos.distanceTo(this.P.pos);
    this.kScareCd -= dt;
    if (this.kMode !== 'bolt' && this.kScareCd <= 0 && ((this.P.running && moved > 0 && d < 3.5) || (!this.P.crouch && moved > 0 && d < 1.1))) this.bolt();
    let speed = 0;
    if (this.kMode === 'sit') { this.kT -= dt; if (this.kT <= 0) { this.kMode = 'wander'; this.newKittyTarget(); } }
    else {
      speed = this.kMode === 'bolt' ? 3.0 : 0.85;
      const dir = this.kPos.distanceTo(this.kTarget) < 0.3 ? null : this.nav.down(this.kPos.x, this.kPos.z, this.kField);
      if (!dir) { this.kMode = 'sit'; this.kT = 3 + Math.random() * 5; speed = 0; }
      else {
        const nx = this.kPos.x + dir[0] * speed * dt, nz = this.kPos.z + dir[1] * speed * dt;
        if (this.nav.free(nx, nz)) { this.kPos.x = nx; this.kPos.z = nz; } else if (this.nav.free(nx, this.kPos.z)) this.kPos.x = nx; else if (this.nav.free(this.kPos.x, nz)) this.kPos.z = nz;
        let dy = Math.atan2(dir[0], dir[1]) - this.kYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.kYaw += dy * Math.min(1, dt * 8);
      }
    }
    this.pose(speed);
    this.meowT -= dt;
    if (this.meowT <= 0) { this.meowT = 7 + Math.random() * 10; if (d < 12) this.A.meow(this.kPos.clone().setY(0.3)); }
  }


  /** Funky cat moves: a bouncy, butt-wiggling hop when walking; flailing, tail-spinning zoomies when running. */
  private pose(speed: number, air = 0) {
    const k = this.kitty, t = this.now, sit = this.kMode === 'sit', zoom = speed > 2;
    const hop = speed > 0 ? Math.abs(Math.sin(t * (zoom ? 16 : 7))) * (zoom ? 0.1 : 0.07) : 0;
    k.root.position.set(this.kPos.x, air + hop, this.kPos.z);
    k.root.rotation.set(0, this.kYaw + (zoom ? Math.sin(t * 11) * 0.35 : 0), speed > 0 ? Math.sin(t * (zoom ? 16 : 7)) * (zoom ? 0.12 : 0.22) : 0); // wobbly zig-zag + side roll
    k.body.rotation.x = sit ? -0.45 : (zoom ? Math.sin(t * 16) * 0.15 : 0); k.body.position.y = sit ? 0.15 : 0.17;
    k.body.scale.set(0.085, 0.085, 0.17 * (zoom ? 1 + Math.sin(t * 16) * 0.18 : 1)); // stretch-and-squash gallop
    k.body.rotation.z = speed > 0 && !zoom ? Math.sin(t * 14) * 0.25 : 0; // butt wiggle
    k.legs.forEach((l, i) => {
      if (air > 0.05 && speed === 0 && !sit) { l.rotation.x = i < 2 ? -1.2 : 1.2; return; } // superman leap
      l.rotation.x = speed > 0 ? Math.sin(t * (zoom ? 18 : 9) + (i === 0 || i === 3 ? 0 : Math.PI)) * (zoom ? 1.3 : 0.9) : (sit && i > 1 ? -1.2 : 0);
    });
    if (zoom) k.tailPivot.rotation.y += 0.5; else k.tailPivot.rotation.y *= 0.9; // helicopter tail
    k.tailPivot.rotation.z = Math.sin(t * (sit ? 1.5 : speed > 0 ? 8 : 3)) * (sit ? 0.15 : 0.45);
    k.head.rotation.y = sit ? Math.sin(t * 0.8) * 0.6 : speed > 0 && !zoom ? Math.sin(t * 7) * 0.3 : 0;
    k.head.rotation.x = sit ? -0.2 : speed > 0 ? Math.sin(t * 14) * 0.15 : 0;
  }

  // ------------------------------------------------------------------------------------------- the old cook
  private isInKitchen() { const p = this.P.pos; return p.x > 13.9 && p.x < 16.3 && p.z > 5.3 && p.z < 9.5; }
  private updateChef(dt: number) {
    const c = this.chef, t = this.now, m = this.cm; this.askCd -= dt; this.shoutT -= dt;
    const inK = this.isInKitchen();
    if (inK && !this.inKitchen && this.cMode === 'idle' && this.askCd <= 0 && this.kMode !== 'carried') this.ask();
    if (inK && !this.inKitchen && this.kMode === 'carried' && this.cMode === 'idle') this.yell('IS THAT A CAT?! BRING IT HERE! HURRY UP!');
    this.inKitchen = inK;
    let moving = false, armsOut = false, angry = this.shoutT > 0;
    switch (this.cMode) {
      case 'idle': case 'ask':
        if (inK || this.cMode === 'ask') m.face(this.P.pos, dt); else m.turn(-Math.PI / 2 + Math.sin(t * 0.5) * 0.4, dt); // stirring at the stove
        this.grumbleT -= dt; if (this.grumbleT <= 0) { this.grumbleT = 7 + Math.random() * 7; this.A.grumble(m.pos.clone().setY(1.6)); }
        if (this.cMode === 'ask') angry = true;
        break;
      case 'serve':
        m.face(this.P.pos, dt); armsOut = true; this.cT += dt;
        if (this.cT > 2.2 && c.chicken.visible) {
          c.chicken.visible = false; this.A.munch();
          const tip = this.g.hint(0);
          this.yell('GOOD! NOW LISTEN TO AN OLD MAN!', ` He jabs the ladle at you. "${tip}"`);
        }
        if (this.cT > 3.4) { c.plate.visible = false; this.cMode = 'idle'; }
        break;
      case 'refused':
        m.face(this.P.pos, dt); this.cT += dt; angry = true;
        if (this.cT > 1.2 && this.cT < 4 && Math.floor(this.cT * 2.5) !== Math.floor((this.cT - dt) * 2.5)) this.A.munch();
        if (this.cT > 4.2) { c.chicken.visible = false; c.plate.visible = false; this.cMode = 'idle'; this.yell('DELICIOUS! YOUR LOSS!'); }
        break;
      case 'toOven':
        armsOut = true;
        if (m.walk(this.nav, OVEN_SPOT, dt, 1.2, 0.15)) { this.cMode = 'cooking'; this.cT = 0; this.kMode = 'oven'; this.A.click(OVEN_SPOT.clone().setY(0.5), 900, 0.6); this.A.thud(OVEN_SPOT.clone().setY(0.5), 0.4, 120); }
        else moving = true;
        break;
      case 'cooking': {
        m.turn(Math.PI / 2, dt); this.cT += dt;
        const glow = Math.min(1, this.cT / 1.5) * (0.85 + Math.sin(t * 9) * 0.1);
        this.ovenLight.intensity = glow * 2.5; (this.ovenGlow.material as THREE.MeshBasicMaterial).opacity = glow * 0.75;
        if (Math.floor(this.cT * 2) !== Math.floor((this.cT - dt) * 2)) this.A.click(OVEN_SPOT.clone().setY(0.9), 2400, 0.12); // timer ticking
        if (this.cT > 8) {
          this.ovenLight.intensity = 0; (this.ovenGlow.material as THREE.MeshBasicMaterial).opacity = 0;
          this.A.chime(true);
          c.plate.visible = true; c.chicken.visible = false; c.cloche.visible = true;
          this.kMode = 'gone'; this.g.s.flags['kitty-baked'] = true; this.cMode = 'present'; this.cT = 0;
          this.yell('DINNER! BAKED KITTY, CHEF\'S SPECIAL! AND YOU ARE WASHING THE DISHES!', ' He holds up a silver dish. The lid stays on.');
          this.g.autosave();
        }
        break;
      }
      case 'present': armsOut = true; m.face(this.P.pos, dt); this.cT += dt; if (this.cT > 5) { c.plate.visible = false; this.cMode = 'home'; } break;
      case 'home': if (m.walk(this.nav, CHEF_HOME, dt, 1.0, 0.15)) this.cMode = 'idle'; else moving = true; break;
    }
    // pose: always seething
    c.root.position.set(m.pos.x, moving ? Math.abs(Math.sin(t * 8)) * 0.03 : 0, m.pos.z); c.root.rotation.y = m.yaw;
    c.body.rotation.z = Math.sin(t * (angry ? 28 : 5)) * (angry ? 0.025 : 0.008);
    c.head.rotation.y = angry ? Math.sin(t * 8) * 0.2 : Math.sin(t * 0.7) * 0.2;
    c.arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      if (armsOut) { a.rotation.x = -1.35; a.rotation.z = s * -0.2; }
      else if (angry) { a.rotation.x = i ? -2.5 + Math.sin(t * 13) * 0.5 : -1.2 + Math.sin(t * 16) * 0.3; a.rotation.z = s * -0.25; } // ladle shaking in the air
      else { a.rotation.x = i ? -0.9 + Math.sin(t * 4) * 0.25 : -0.2; a.rotation.z = s * 0.15; } // stirring
    });
    c.mouth.scale.set(0.04, this.shoutT > 0 ? 0.035 + Math.abs(Math.sin(t * 20)) * 0.015 : 0.01, 0.02);
    c.steam.forEach((p, i) => {
      p.visible = angry; if (!angry) return;
      const ph = (t * 1.4 + i / c.steam.length) % 1, s = i % 2 ? 1 : -1;
      p.position.set(s * (0.16 + ph * 0.08), ph * 0.3, -0.01); p.scale.setScalar(0.6 + ph * 1.5);
      (p.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - ph);
    });
  }

  update(dt: number) {
    const s = this.g.s; if (!s || this.g.paused || s.ended) return;
    this.now += dt;
    const moved = this.P.pos.distanceTo(this.lastP); this.lastP.copy(this.P.pos);
    if (!this.cookDead) this.updateChef(dt); this.updateKitty(dt, moved);
  }
}
