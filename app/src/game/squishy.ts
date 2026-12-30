// The squishy collection on the sofra in the TV lounge, and a hands-on play mode:
// hold to squeeze (it squashes under your thumbs, crunches, squelches or pops), let go and it slowly rises back.
// Karma comes over to play with them too (see girl.ts). The glitter toothpaste bursts if squeezed too hard.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { speak } from './people';

export const SOFRA = new THREE.Vector3(26.9, 0, 5.4);
const TOP = 0.335; // sofra table-top height

type Kind = 'soft' | 'crunchy' | 'gooey' | 'pop' | 'scrunch' | 'paste' | 'acrylic';
export interface Sq {
  id: string; name: string; kind: Kind;
  rise: number; // how fast it comes back (slow-rising foam is low)
  root: THREE.Group; squash: THREE.Group; body?: THREE.Mesh; orig?: Float32Array; size: number;
  home: THREE.Vector3; homeYaw: number; dist: number; axis: 'y' | 'x';
  s: number; v: number; pressure: number; press: boolean; hardT: number; lastS: number; acc: number;
  holder: 'sofra' | 'player' | 'girl'; broken: number; parts: THREE.Mesh[]; blob?: THREE.Mesh; sparkle?: THREE.Points;
}

const LINES: Record<string, string[]> = {
  soft: ['Sooo soft...', 'It rises sooo slowly...', 'Squiiiish.', 'Like squeezing a cloud.'],
  crunchy: ['CRUNCH!', 'Crunch crunch crunch!', 'Crispy!', 'That crunch...!'],
  gooey: ['Squelch.', 'Jiggly!', 'Gooey!'],
  pop: ['Pop!', 'Pop pop pop!', 'Blip!'],
  scrunch: ['Scrunch!', 'Crinkle crinkle!'],
  paste: ['Sticky...', 'Glittery goo!', 'Careful...'],
  acrylic: ['Crunch!', 'Colour crunch!'],
};

function mat(color: string, o: THREE.MeshStandardMaterialParameters = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o }); }
function add(p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, s: [number, number, number] = [1, 1, 1], r: [number, number, number] = [0, 0, 0]) {
  const me = new THREE.Mesh(g, m); me.position.set(x, y, z); me.scale.set(...s); me.rotation.set(...r); p.add(me); return me;
}
/** Two little dot eyes and a smile, the way squishies always have. */
function face(p: THREE.Object3D, y: number, z: number, sc = 1, blush = true) {
  const k = mat('#1a1a1a', { roughness: 0.3 });
  for (const s of [-1, 1]) {
    add(p, new THREE.SphereGeometry(0.0055 * sc, 8, 6), k, s * 0.016 * sc, y, z);
    if (blush) add(p, new THREE.SphereGeometry(0.006 * sc, 8, 6), mat('#ff7f9e'), s * 0.027 * sc, y - 0.006 * sc, z - 0.002, [1.4, 0.6, 0.4]);
  }
  add(p, new THREE.TorusGeometry(0.006 * sc, 0.0015 * sc, 5, 10, Math.PI), k, 0, y - 0.008 * sc, z + 0.001, [1, 1, 1], [0, 0, Math.PI]);
}
function sparkles(n: number, r: number, color = '#ffffff') {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1); pos.set([Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r * 0.7, Math.sin(b) * Math.sin(a) * r], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.006, transparent: true, opacity: 0.9, depthWrite: false }));
}
const hsl = (i: number, n: number) => new THREE.Color().setHSL(i / n, 0.85, 0.55);

export class Squishies {
  items: Sq[] = [];
  active = false;
  private cur = 0; private hand = new THREE.Group(); private light = new THREE.PointLight('#fff1dc', 3, 2.5);
  private thumbs: THREE.Mesh[] = []; private crumbs: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];
  private ui: HTMLElement; private meterEl: HTMLElement; private nameEl: HTMLElement; private infoEl: HTMLElement; private popEl: HTMLElement; private splatEl: HTMLElement;
  private sat = 0; private level = 1; private combo = 0; private comboT = 0; private acrylic = 0; private acrylicColor = 0; private lineT = 0;
  private dragX = -1; private spin = 0; private keyHold = false; private ptrHold = false;
  private tubes!: THREE.InstancedMesh;
  onBurst?: (it: Sq) => void;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio) {
    this.buildSofra();
    this.buildAll();
    // hands for play mode
    P.camera.add(this.hand); this.hand.visible = false; this.hand.add(this.light);
    const skin = mat('#d39a72', { roughness: 0.6 });
    for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.07, 6, 12), skin); t.rotation.z = Math.PI / 2 + (i ? 0.4 : -0.4); this.hand.add(t); this.thumbs.push(t); }
    // the play screen
    this.ui = document.createElement('div'); this.ui.className = 'squish hidden';
    this.ui.innerHTML = `<div class="sqzone"></div>
      <div class="sqtop"><div class="sqname"></div><div class="sqmeter"><i></i><span>SATISFACTION</span></div><div class="sqinfo"></div></div>
      <div class="sqpop"></div><div class="sqsplat"></div>
      <div class="sqbar"><button data-a="prev">◀</button><button data-a="hold" class="hold">HOLD TO<br>SQUEEZE</button><button data-a="next">▶</button><button data-a="done">Done</button></div>
      <div class="sqhelp">Hold the mouse button, <kbd>Space</kbd> or your finger to squeeze · hold longer to squeeze harder · drag to turn · <kbd>A</kbd>/<kbd>D</kbd> switch · <kbd>Esc</kbd> done</div>`;
    document.body.append(this.ui);
    this.meterEl = this.ui.querySelector('.sqmeter i')!; this.nameEl = this.ui.querySelector('.sqname')!; this.infoEl = this.ui.querySelector('.sqinfo')!;
    this.popEl = this.ui.querySelector('.sqpop')!; this.splatEl = this.ui.querySelector('.sqsplat')!;
    const zone = this.ui.querySelector<HTMLElement>('.sqzone')!;
    zone.addEventListener('pointerdown', e => { e.preventDefault(); this.ptrHold = true; this.dragX = e.clientX; try { zone.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
    zone.addEventListener('pointermove', e => { if (this.dragX >= 0) { this.spin += (e.clientX - this.dragX) * 0.012; this.dragX = e.clientX; } });
    const up = () => { this.ptrHold = false; this.dragX = -1; };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    this.ui.querySelectorAll<HTMLButtonElement>('[data-a]').forEach(b => {
      const a = b.dataset.a;
      if (a === 'hold') { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.ptrHold = true; }); const u = () => (this.ptrHold = false); b.addEventListener('pointerup', u); b.addEventListener('pointerleave', u); b.addEventListener('pointercancel', u); }
      else b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (a === 'prev') this.switch(-1); else if (a === 'next') this.switch(1); else this.stop(); });
    });
    addEventListener('keydown', e => {
      if (!this.active) return;
      if (e.code === 'Space') { e.preventDefault(); this.keyHold = true; }
      else if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.switch(-1);
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.switch(1);
      else if (e.code === 'Escape' || e.code === 'KeyX' || e.code === 'Tab') { e.preventDefault(); this.stop(); }
    });
    addEventListener('keyup', e => { if (e.code === 'Space') this.keyHold = false; });
    addEventListener('mousedown', e => { if (this.active && e.button === 0 && e.target === this.ui.querySelector('.sqzone')) this.ptrHold = true; });
    addEventListener('mouseup', () => (this.ptrHold = false));
  }

  // ------------------------------------------------------------------------------------------- the sofra + collection
  private buildSofra() {
    const wood = mat('#8a5a32', { roughness: 0.45 }), dark = mat('#5e3a1e', { roughness: 0.6 });
    const g = new THREE.Group(); g.position.copy(SOFRA); this.scene.add(g);
    add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.035, 40), wood, 0, TOP - 0.018, 0);
    add(g, new THREE.TorusGeometry(0.5, 0.012, 8, 40), dark, 0, TOP - 0.015, 0, [1, 1, 1], [Math.PI / 2, 0, 0]);
    // carved legs
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.025, 0.035, TOP - 0.03, 8), dark, Math.cos(a) * 0.38, (TOP - 0.03) / 2, Math.sin(a) * 0.38); }
    add(g, new THREE.TorusGeometry(0.38, 0.012, 6, 30), dark, 0, 0.08, 0, [1, 1, 1], [Math.PI / 2, 0, 0]);
    // floor cushions around it
    const cush = ['#c43c4a', '#2f6db0', '#e0a92a', '#3c8a5a'];
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; const c = add(g, new THREE.CylinderGeometry(0.22, 0.24, 0.1, 20), mat(cush[i], { roughness: 0.9 }), Math.cos(a) * 0.75, 0.05, Math.sin(a) * 0.75); c.scale.set(1, 1, 0.85); c.receiveShadow = true; }
    this.g.hot.push({ id: 'sofra', box: new THREE.Box3().setFromCenterAndSize(SOFRA.clone().setY(0.35), new THREE.Vector3(1.0, 0.35, 1.0)) });
    // the sofra is solid: you can't walk through it
    const cols = (this.g as unknown as { colliders: { minX: number; maxX: number; minZ: number; maxZ: number; id?: string; enabled?: boolean }[] }).colliders;
    cols.push({ minX: SOFRA.x - 0.48, maxX: SOFRA.x + 0.48, minZ: SOFRA.z - 0.48, maxZ: SOFRA.z + 0.48, id: 'sofra' });
  }

  private make(id: string, name: string, kind: Kind, rise: number, x: number, z: number, yaw: number, dist: number, build: (sq: THREE.Group) => THREE.Mesh | undefined, axis: 'y' | 'x' = 'y') {
    const root = new THREE.Group(), squash = new THREE.Group(); root.add(squash);
    const body = build(squash);
    const box = new THREE.Box3().setFromObject(squash), size = box.getSize(new THREE.Vector3());
    squash.position.y = -box.min.y; // sit on its base
    const it: Sq = { id, name, kind, rise, root, squash, body, orig: body ? (body.geometry.attributes.position.array as Float32Array).slice() : undefined, size: Math.max(size.x, size.y, size.z),
      home: SOFRA.clone().add(new THREE.Vector3(x, TOP, z)), homeYaw: yaw, dist, axis, s: 0, v: 0, pressure: 0, press: false, hardT: 0, lastS: 0, acc: 0, holder: 'sofra', broken: 0, parts: [] };
    root.position.copy(it.home); root.rotation.y = yaw;
    root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.scene.add(root); this.items.push(it); return it;
  }

  private buildAll() {
    const dumpling = (sq: THREE.Group, r: number, m: THREE.Material) => {
      const b = add(sq, new THREE.SphereGeometry(r, 36, 24), m, 0, 0, 0, [1, 0.62, 0.82]);
      for (let i = 0; i < 7; i++) add(sq, new THREE.SphereGeometry(r * 0.16, 10, 8), m, (i - 3) * r * 0.24, r * 0.6, 0, [1, 1.3, 1]); // the pinched pleats
      face(sq, r * 0.12, r * 0.8, r / 0.06);
      return b;
    };
    this.make('pink', 'Pink dumpling', 'soft', 0.35, -0.22, 0.18, 0.3, 0.32, sq => dumpling(sq, 0.06, mat('#ffb0c8', { roughness: 0.75 })));
    const glit = this.make('glitter', 'Glitter dumpling', 'soft', 0.4, -0.05, 0.3, -0.2, 0.32, sq => dumpling(sq, 0.06, mat('#e6d4ff', { roughness: 0.25, metalness: 0.55 })));
    glit.sparkle = sparkles(140, 0.065); glit.squash.add(glit.sparkle);
    this.make('butter', 'Rainbow butter', 'soft', 0.3, 0.18, 0.26, 0.6, 0.32, sq => {
      const geo = new THREE.BoxGeometry(0.12, 0.05, 0.065, 24, 8, 12); const p = geo.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const c = hsl(Math.floor((p.getX(i) + 0.06) / 0.12 * 6.99) / 7, 1); col.set([c.r, c.g, c.b], i * 3); }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const b = add(sq, geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
      add(sq, new THREE.BoxGeometry(0.03, 0.012, 0.03), mat('#ffe27a'), 0.02, 0.031, 0); face(sq, 0.008, 0.0335, 0.9);
      return b;
    });
    this.make('duck', 'Giant crunchy duck', 'crunchy', 2.2, 0.02, -0.02, -0.4, 0.62, sq => {
      const y = mat('#ffd62e', { roughness: 0.5 });
      const b = add(sq, new THREE.SphereGeometry(0.115, 40, 28), y, 0, 0, 0, [1.1, 0.85, 1]);
      add(sq, new THREE.SphereGeometry(0.075, 24, 18), y, 0.06, 0.1, 0); // head
      add(sq, new THREE.SphereGeometry(0.035, 12, 8), mat('#ff8a1e'), 0.13, 0.09, 0, [1.4, 0.5, 1]); // beak
      add(sq, new THREE.SphereGeometry(0.05, 12, 8), y, -0.1, 0.035, 0, [1, 0.6, 0.5], [0, 0, 0.6]); // tail
      for (const s of [-1, 1]) { add(sq, new THREE.SphereGeometry(0.011, 8, 6), mat('#111', { roughness: 0.2 }), 0.1, 0.12, s * 0.035); add(sq, new THREE.SphereGeometry(0.05, 12, 8), y, -0.01, 0.0, s * 0.1, [1.2, 0.6, 0.35]); }
      return b;
    });
    this.make('mini', 'Mini dumpling', 'soft', 0.6, 0.3, 0.05, 0.2, 0.2, sq => dumpling(sq, 0.026, mat('#fff4e2', { roughness: 0.8 })));
    this.make('vaseline', 'Vaseline jelly jar', 'gooey', 3, 0.3, -0.16, 0, 0.3, sq => {
      const b = add(sq, new THREE.CylinderGeometry(0.045, 0.045, 0.055, 32, 8), mat('#f6e7a8', { roughness: 0.08, transparent: true, opacity: 0.82 }));
      add(sq, new THREE.CylinderGeometry(0.047, 0.047, 0.018, 32), mat('#2a5fb5', { roughness: 0.35 }), 0, 0.036, 0);
      add(sq, new THREE.CylinderGeometry(0.0455, 0.0455, 0.02, 32, 1, true), mat('#ffffff'), 0, 0.0, 0); face(sq, 0.0, 0.047, 0.8, false);
      return b;
    });
    this.make('chicken', 'Crispy fried chicken', 'crunchy', 1.8, 0.16, -0.3, 2.2, 0.3, sq => {
      const geo = new THREE.SphereGeometry(0.05, 30, 20); const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(p.getX(i) * 180) * Math.sin(p.getY(i) * 170) * Math.sin(p.getZ(i) * 160)) * 0.08; p.setXYZ(i, p.getX(i) * k * 1.35, p.getY(i) * k * 0.85, p.getZ(i) * k); } // crispy bumps
      geo.computeVertexNormals();
      const b = add(sq, geo, mat('#c46f22', { roughness: 0.8 }));
      add(sq, new THREE.CylinderGeometry(0.01, 0.01, 0.06, 10), mat('#f3ead8'), -0.085, 0, 0, [1, 1, 1], [0, 0, Math.PI / 2]);
      add(sq, new THREE.SphereGeometry(0.014, 10, 8), mat('#f3ead8'), -0.118, 0, 0, [1, 1, 1.4]);
      return b;
    });
    const grapes = this.make('grapes', 'Popping grapes', 'pop', 1.5, -0.32, -0.12, 0.5, 0.3, sq => {
      const m = mat('#6b2a8c', { roughness: 0.2 });
      const b = add(sq, new THREE.SphereGeometry(0.02, 16, 12), m, 0, 0.03, 0);
      const spots = [[-0.02, 0.03, 0.012], [0.02, 0.03, -0.01], [0, 0.03, -0.022], [-0.012, 0.0, -0.008], [0.014, 0.0, 0.012], [-0.01, 0.0, 0.02], [0.008, -0.028, 0], [-0.012, -0.026, -0.006]];
      for (const s of spots) add(sq, new THREE.SphereGeometry(0.019, 14, 10), m, s[0], s[1] + 0.03, s[2]);
      add(sq, new THREE.CylinderGeometry(0.003, 0.003, 0.03, 6), mat('#4a7a2a'), 0, 0.075, 0);
      return b;
    });
    grapes.parts = grapes.squash.children.filter(c => (c as THREE.Mesh).geometry instanceof THREE.SphereGeometry) as THREE.Mesh[];
    this.make('book', 'Crunchy book', 'crunchy', 2.4, -0.18, -0.32, 0.9, 0.34, sq => {
      const b = add(sq, new THREE.BoxGeometry(0.1, 0.03, 0.14, 12, 4, 16), mat('#d23b3b', { roughness: 0.5 }));
      add(sq, new THREE.BoxGeometry(0.094, 0.024, 0.005), mat('#fbf6e8'), 0.002, 0, 0.068); add(sq, new THREE.BoxGeometry(0.005, 0.024, 0.13), mat('#fbf6e8'), 0.048, 0, 0);
      const cover = new THREE.Group(); cover.position.set(0, 0.0152, 0.01); cover.rotation.x = -Math.PI / 2; sq.add(cover); face(cover, 0, 0, 1.2, true); // a cute face on the cover
      return b;
    });
    this.make('pen', 'Scrunchy pen', 'scrunch', 2.5, 0.0, 0.42, 0.1, 0.3, sq => {
      let b: THREE.Mesh | undefined;
      for (let i = 0; i < 9; i++) { const m = add(sq, new THREE.CylinderGeometry(0.013, 0.013, 0.014, 16), mat(i % 2 ? '#3a7bd5' : '#8fc4ff', { roughness: 0.4 }), -0.065 + i * 0.016, 0, 0, [1, 1, 1], [0, 0, Math.PI / 2]); if (!b) b = m; }
      add(sq, new THREE.ConeGeometry(0.013, 0.03, 16), mat('#f2f2f2'), 0.085, 0, 0, [1, 1, 1], [0, 0, -Math.PI / 2]);
      add(sq, new THREE.CylinderGeometry(0.014, 0.014, 0.02, 16), mat('#1d3f8a'), -0.08, 0, 0, [1, 1, 1], [0, 0, Math.PI / 2]);
      return undefined;
    }, 'x');
    const ac = this.make('acrylic', '60 crunchy acrylic paints', 'acrylic', 2.2, 0.3, 0.3, -0.5, 0.26, sq => {
      const b = add(sq, new THREE.CylinderGeometry(0.016, 0.016, 0.06, 20, 6), mat(hsl(0, 60).getStyle(), { roughness: 0.35 }), 0, 0, 0, [1, 1, 0.55], [0, 0, Math.PI / 2]);
      add(sq, new THREE.CylinderGeometry(0.008, 0.01, 0.014, 12), mat('#111'), 0.037, 0, 0, [1, 1, 1], [0, 0, -Math.PI / 2]);
      return b;
    });
    ac.parts = [ac.body!];
    this.make('ramen', 'Crunchy noodle ramen', 'crunchy', 2.0, -0.32, 0.12, 0, 0.36, sq => {
      add(sq, new THREE.CylinderGeometry(0.06, 0.042, 0.05, 32, 1), mat('#d8302a', { roughness: 0.35 }), 0, -0.01, 0);
      const b = add(sq, new THREE.CylinderGeometry(0.056, 0.056, 0.016, 32, 4), mat('#f2d08a', { roughness: 0.7 }), 0, 0.018, 0);
      for (let i = 0; i < 10; i++) { const pts = []; for (let k = 0; k <= 12; k++) pts.push(new THREE.Vector3(-0.045 + k * 0.0075, Math.sin(k * 1.4 + i) * 0.004, Math.sin(k * 0.9 + i * 2) * 0.006 + (i - 5) * 0.009)); add(sq, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0028, 5), mat('#f7dc98', { roughness: 0.6 }), 0, 0.027, 0); }
      add(sq, new THREE.SphereGeometry(0.016, 14, 10), mat('#fffaf0'), 0.022, 0.03, -0.015, [1, 0.5, 1.2]); add(sq, new THREE.SphereGeometry(0.008, 10, 8), mat('#ffb21e'), 0.022, 0.036, -0.015, [1, 0.5, 1]);
      add(sq, new THREE.BoxGeometry(0.004, 0.035, 0.03), mat('#1d3a1d'), -0.03, 0.04, 0.02, [1, 1, 1], [0.2, 0, 0.3]);
      face(sq, 0.0, 0.058, 1, true);
      return b;
    });
    const tp = this.make('toothpaste', 'Glitter toothpaste', 'paste', 1.6, 0.12, 0.08, 1.2, 0.3, sq => {
      const b = add(sq, new THREE.CylinderGeometry(0.022, 0.022, 0.13, 24, 12), mat('#f4fbff', { roughness: 0.3 }), 0, 0, 0, [1, 1, 0.55], [0, 0, Math.PI / 2]);
      for (const x of [-0.03, 0.0, 0.03]) add(sq, new THREE.CylinderGeometry(0.0222, 0.0222, 0.006, 24), mat(x ? '#2aa8e0' : '#e0304a'), x, 0, 0, [1, 1, 0.56], [0, 0, Math.PI / 2]);
      add(sq, new THREE.CylinderGeometry(0.01, 0.014, 0.022, 16), mat('#2aa8e0'), 0.075, 0, 0, [1, 1, 1], [0, 0, -Math.PI / 2]);
      add(sq, new THREE.BoxGeometry(0.006, 0.046, 0.016), mat('#dfe8ee'), -0.068, 0, 0);
      face(sq, 0.004, 0.0125, 0.9, true);
      return b;
    });
    tp.blob = add(tp.root, new THREE.SphereGeometry(0.02, 18, 12), mat('#c8f2ff', { roughness: 0.15, metalness: 0.3, emissive: '#204050' }), 0.095, 0.02, 0); tp.blob.scale.setScalar(0.001);
    tp.sparkle = sparkles(60, 0.02, '#bff6ff'); tp.blob.add(tp.sparkle);
    // the other 59 acrylic squishies, lined up in rainbow order along the edge
    const tubeGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.032, 10); tubeGeo.rotateZ(Math.PI / 2);
    this.tubes = new THREE.InstancedMesh(tubeGeo, new THREE.MeshStandardMaterial({ roughness: 0.35 }), 59);
    const mtx = new THREE.Matrix4();
    for (let i = 0; i < 59; i++) {
      const a = -0.6 + (i % 30) / 29 * 1.5 + (i >= 30 ? 0.025 : 0), r = i < 30 ? 0.455 : 0.425;
      mtx.makeRotationY(-a + Math.PI / 2).setPosition(SOFRA.x + Math.cos(a) * r, TOP + 0.009, SOFRA.z + Math.sin(a) * r);
      this.tubes.setMatrixAt(i, mtx); this.tubes.setColorAt(i, hsl(i + 1, 60));
    }
    this.tubes.castShadow = true; this.scene.add(this.tubes);
  }

  // ------------------------------------------------------------------------------------------- play mode (you)
  prompt() { return this.active ? '' : 'Play · squishies'; }
  start() {
    const avail = this.items.filter(i => i.holder === 'sofra');
    if (!avail.length) { this.g.ui.say('Karma has them all. She is hugging them and glaring at me.'); return; }
    if (this.items.some(i => i.holder === 'girl')) { this.g.ui.say('Karma: "THOSE ARE MINE! ...FINE. BUT DON\'T BREAK THEM!"'); speak('those are mine! ...fine. but don\'t break them!', { who: 'Karma', pitch: 1.5, rate: 1.2 }); }
    this.active = true; this.P.frozen = true; this.P.eyeOverride = 0.95; // kneel at the low table
    const d = SOFRA.clone().sub(this.P.pos); this.P.yaw = Math.atan2(-d.x, -d.z); this.P.pitch = -0.3;
    if (document.pointerLockElement) document.exitPointerLock();
    this.ui.classList.remove('hidden'); this.hand.visible = true; document.body.classList.add('squishing');
    this.cur = Math.max(0, this.items.findIndex(i => i.holder === 'sofra'));
    this.pick(this.cur);
    this.g.ui.say('I kneel at the sofra. Squishy time.');
  }
  stop() {
    if (!this.active) return;
    const it = this.items[this.cur]; if (it.holder === 'player') this.putBack(it);
    this.active = false; this.P.frozen = false; this.P.eyeOverride = null; this.ptrHold = this.keyHold = false;
    this.ui.classList.add('hidden'); this.hand.visible = false; document.body.classList.remove('squishing'); this.splatEl.innerHTML = '';
    this.g.ui.onLock();
  }
  private switch(d: number) {
    const old = this.items[this.cur]; if (old.holder === 'player') this.putBack(old);
    for (let k = 0; k < this.items.length; k++) { this.cur = (this.cur + d + this.items.length) % this.items.length; if (this.items[this.cur].holder === 'sofra') break; }
    this.pick(this.cur);
  }
  private pick(i: number) {
    const it = this.items[i]; if (it.holder !== 'sofra') return;
    it.holder = 'player'; this.hand.add(it.root); it.root.position.set(0, -0.02 - it.size * 0.25, -it.dist); it.root.rotation.set(0.35, it.axis === 'x' ? 0 : -0.6, 0); this.spin = 0;
    this.nameEl.textContent = it.name + (it.broken > 0 ? ' (burst!)' : '');
    this.A.click(this.P.camera.position, 900, 0.3);
  }
  private putBack(it: Sq) { it.holder = 'sofra'; it.press = false; it.pressure = 0; this.scene.add(it.root); it.root.position.copy(it.home); it.root.rotation.set(0, it.homeYaw, 0); }

  // ------------------------------------------------------------------------------------------- Karma borrows one
  girlTake(): Sq | null {
    const free = this.items.filter(i => i.holder === 'sofra' && !i.broken);
    if (!free.length) return null;
    const tp = free.find(i => i.id === 'toothpaste');
    const it = tp && Math.random() < 0.4 ? tp : free[Math.floor(Math.random() * free.length)];
    it.holder = 'girl'; return it;
  }
  girlReturn(it: Sq) { this.putBack(it); }

  // ------------------------------------------------------------------------------------------- per frame
  update(dt: number) {
    const cam = this.P.camera.getWorldPosition(new THREE.Vector3());
    if (this.active) {
      const it = this.items[this.cur];
      const holding = this.ptrHold || this.keyHold;
      if (it.holder === 'player') {
        it.press = holding && it.broken <= 0;
        it.root.rotation.y += (this.spin - 0) * 0.0; it.root.rotation.y = (it.axis === 'x' ? 0 : -0.6) + this.spin;
        // thumbs pressing from above and below
        const h = it.size * (it.axis === 'x' ? 0.35 : 0.42), sq = 1 - 0.6 * Math.max(0, it.s);
        const c = it.root.position;
        this.thumbs[0].position.set(c.x + 0.01, c.y + it.size * 0.25 + h * sq + 0.03, c.z + 0.02);
        this.thumbs[1].position.set(c.x - 0.01, c.y + it.size * 0.25 - h * sq - 0.03, c.z + 0.02);
        this.thumbs.forEach(t => (t.visible = it.press || it.s > 0.05));
      }
      this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
      this.meterEl.style.width = Math.round(this.sat * 100) + '%';
      this.infoEl.textContent = it.id === 'acrylic' ? `Acrylic squishies squished: ${this.acrylic}/60` : `Relax level ${this.level}${this.combo > 1 ? `  ·  combo x${this.combo}` : ''}`;
    }
    for (const it of this.items) this.step(it, dt, cam);
    // crumbs
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const c = this.crumbs[i]; c.t -= dt; c.v.y -= 2.5 * dt; c.m.position.addScaledVector(c.v, dt);
      if (c.t <= 0) { c.m.removeFromParent(); this.crumbs.splice(i, 1); }
    }
  }

  private step(it: Sq, dt: number, cam: THREE.Vector3) {
    if (it.broken > 0) { it.broken -= dt; if (it.broken <= 0) this.repair(it); }
    // pressure builds while held: tap = little squish, hold = full squeeze, keep holding = HARD
    if (it.press) { it.pressure = Math.min(1, it.pressure + dt * 1.1); if (it.pressure >= 1) it.hardT += dt; } else { it.pressure = 0; it.hardT = 0; }
    const prev = it.s;
    if (it.press) { it.s += (it.pressure - it.s) * Math.min(1, dt * (it.kind === 'crunchy' || it.kind === 'acrylic' ? 9 : 5)); it.v = 0; }
    else if (it.rise < 1) it.s = Math.max(0, it.s - it.rise * dt * (0.4 + it.s)); // slow-rising foam
    else { it.v += (-it.rise * it.rise * 4 * it.s - it.rise * 1.2 * it.v) * dt; it.s += it.v * dt; } // springy, wobbles back
    const ds = it.s - prev;
    // shape
    const s = it.s, bulge = 1 + 0.38 * s;
    if (it.axis === 'x') it.squash.scale.set(1 - 0.55 * s, 1 + 0.2 * s, 1 + 0.2 * s);
    else it.squash.scale.set(bulge, 1 - 0.58 * s, bulge * (it.kind === 'paste' ? 1.1 : 1));
    if (it.body && it.orig && it.kind !== 'pop') this.dent(it);
    if (it.sparkle) { (it.sparkle.material as THREE.PointsMaterial).opacity = 0.5 + Math.sin(this.now() * 9 + it.home.x) * 0.3 + s * 0.3; it.sparkle.rotation.y += dt * (0.3 + s * 3); }
    if (it.kind === 'pop') it.parts.forEach((p, i) => { const on = s > (i + 1) / (it.parts.length + 1); const k = on ? 0.45 : 1; p.scale.y += (k - p.scale.y) * Math.min(1, dt * 20); p.scale.x = p.scale.z = 1 + (1 - p.scale.y) * 0.4; });
    if (it.kind === 'paste' && it.blob) { const b = Math.max(0, (s - 0.45) * 1.8) + (it.broken > 0 ? 0 : 0); it.blob.scale.setScalar(Math.max(0.001, b)); it.blob.position.x = 0.095 + b * 0.012; }
    // sounds + effects at the squishy itself
    const at = it.root.getWorldPosition(new THREE.Vector3()), mine = it.holder === 'player';
    if (ds > 0) {
      it.acc += ds;
      const step = it.kind === 'crunchy' || it.kind === 'acrylic' ? 0.05 : it.kind === 'scrunch' ? 0.07 : it.kind === 'pop' ? 1 : 0.22;
      while (it.acc > step) {
        it.acc -= step;
        if (it.kind === 'crunchy' || it.kind === 'acrylic') { this.A.click(at, 1500 + Math.random() * 3000, mine ? 0.55 : 0.35); this.A.hum(at, 0.05, 2600 + Math.random() * 1500, 1.4, mine ? 0.12 : 0.07, 'highpass'); if (mine) this.crumb(it); }
        else if (it.kind === 'scrunch') this.A.hum(at, 0.1, 2200 + Math.random() * 1200, 2.5, 0.1);
        else if (it.kind === 'soft' || it.kind === 'paste') { this.A.hum(at, 0.4, 260 + Math.random() * 80, 0.8, mine ? 0.14 : 0.08, 'lowpass'); }
        else if (it.kind === 'gooey') this.A.tone(at, 130, 0.45, 0.07, 'sine', 70);
      }
      if (it.kind === 'pop') { const n = it.parts.length + 1; if (Math.floor(it.s * n) > Math.floor(prev * n)) this.A.tone(at, 650 + Math.random() * 350, 0.09, mine ? 0.14 : 0.08, 'sine', 170); }
      if (mine) this.gain(ds * (it.kind === 'soft' ? 0.15 : 0.2));
    }
    if (prev > 0.75 && it.s <= 0.75 && !it.press && mine) this.release(it);
    if (it.kind === 'paste' && it.hardT > 0.7 && it.broken <= 0) this.burst(it, at);
    it.lastS = it.s;
  }
  private dent(it: Sq) {
    const pos = it.body!.geometry.attributes.position as THREE.BufferAttribute, o = it.orig!, s = Math.max(0, it.s);
    let maxY = 0; for (let i = 1; i < o.length; i += 3) maxY = Math.max(maxY, o[i]);
    const rad = it.size * 0.3;
    for (let i = 0; i < pos.count; i++) {
      const x = o[i * 3], y = o[i * 3 + 1], z = o[i * 3 + 2], r = Math.hypot(x, z), f = Math.exp(-(r / rad) * (r / rad));
      const top = y > 0 ? y / (maxY || 1) : 0;
      pos.setXYZ(i, x * (1 + 0.12 * s * (1 - Math.abs(y) / (maxY || 1))), y - top * f * s * maxY * 0.55, z * (1 + 0.12 * s * (1 - Math.abs(y) / (maxY || 1))));
    }
    pos.needsUpdate = true; it.body!.geometry.computeVertexNormals();
  }
  private crumb(it: Sq) {
    const colors: Record<string, string> = { duck: '#ffd62e', chicken: '#b8641c', book: '#fbf6e8', ramen: '#f2d08a', acrylic: hsl(this.acrylicColor, 60).getStyle() };
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: colors[it.id] ?? '#ffffff' }));
    m.position.copy(it.root.position).add(new THREE.Vector3((Math.random() - 0.5) * it.size * 0.5, it.size * 0.3, (Math.random() - 0.5) * 0.05));
    this.hand.add(m); this.crumbs.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.2), t: 0.7 });
  }
  /** A full squeeze, let go: combos, lines, the acrylic counter. */
  private release(it: Sq) {
    this.combo++; this.comboT = 1.6;
    if (it.id === 'acrylic') {
      this.acrylic = Math.min(60, this.acrylic + 1); this.acrylicColor = (this.acrylicColor + 1) % 60;
      (it.body!.material as THREE.MeshStandardMaterial).color.copy(hsl(this.acrylicColor, 60));
      if (this.acrylic === 60) { this.popup('ALL 60 SQUISHED! ✦', true); this.A.chime(); }
      else this.popup(`${this.acrylic}/60`);
    } else this.popup(this.rand(LINES[it.kind]) + (this.combo > 2 ? `  x${this.combo}` : ''));
    this.lineT -= 1;
    if (this.lineT <= 0) { this.lineT = 4; if (Math.random() < 0.5) this.g.ui.say(this.rand(['So satisfying.', 'My stress is leaving my body.', 'I could do this all night.', 'Okay. One more. ...One more.', 'This is better than the gym. Don\'t tell the gym.'])); }
  }
  private gain(x: number) {
    this.sat += x * (1 + this.combo * 0.15);
    if (this.sat >= 1) { this.sat = 0; this.level++; this.popup(`MAXIMUM SATISFACTION! Relax level ${this.level}`, true); this.A.chime(); }
  }
  private popup(t: string, big = false) {
    const el = document.createElement('div'); el.className = 'p' + (big ? ' big' : ''); el.textContent = t;
    el.style.left = 35 + Math.random() * 30 + '%'; this.popEl.append(el); setTimeout(() => el.remove(), 1400);
  }
  private burst(it: Sq, at: THREE.Vector3) {
    it.broken = 15; it.press = false; it.pressure = 0; it.hardT = 0; it.s = 0;
    it.squash.visible = false; if (it.blob) it.blob.scale.setScalar(0.001);
    this.A.thud(at, 0.5, 140); this.A.hum(at, 0.5, 1400, 0.6, 0.35); this.A.tone(at, 900, 0.3, 0.08, 'sine', 200);
    for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.004 + Math.random() * 0.006, 6, 4), new THREE.MeshStandardMaterial({ color: i % 3 ? '#c8f2ff' : '#ffffff', emissive: '#3a6070', metalness: 0.5, roughness: 0.2 })); m.position.copy(at); this.scene.add(m); this.crumbs.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 1.4, (Math.random() - 0.5) * 1.6), t: 0.9 }); }
    if (it.holder === 'player') {
      this.nameEl.textContent = it.name + ' (burst!)';
      this.splatEl.innerHTML = Array.from({ length: 9 }, () => `<i style="left:${5 + Math.random() * 80}%;top:${5 + Math.random() * 70}%;width:${60 + Math.random() * 160}px;height:${50 + Math.random() * 120}px"></i>`).join('');
      setTimeout(() => (this.splatEl.innerHTML = ''), 6000);
      this.g.ui.say('SPLAT! I squeezed too hard. Glittery toothpaste goo all over my face. It smells like mint and regret.');
    }
    this.onBurst?.(it);
  }
  private repair(it: Sq) { it.squash.visible = true; if (this.active && this.items[this.cur] === it) this.nameEl.textContent = it.name; }
  private rand<T>(a: T[]) { return a[Math.floor(Math.random() * a.length)]; }
  private t0 = performance.now(); private now() { return (performance.now() - this.t0) / 1000; }

  reset() { this.stop(); for (const it of this.items) { if (it.holder !== 'sofra') this.putBack(it); it.broken = 0; it.squash.visible = true; it.s = 0; } }
}
