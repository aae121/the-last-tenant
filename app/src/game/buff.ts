// You, as the mirror sees you: a very, very muscular guy. Only ever drawn inside mirror reflections.
import * as THREE from 'three';

export const POSES = ['Double biceps', 'Front lat spread', 'Most muscular', 'Side chest', 'Kiss the bicep', 'Victory arms', 'Pec dance'];
export const POSE_LINES = [
  ['LOOK AT THESE GUNS!', 'Pew pew! Two loaded cannons!', 'Biceps the size of watermelons!'],
  ['Lats for DAYS!', 'I could fly with these wings!', 'Wider than the front door!'],
  ['RAAAAAAAH! MOST MUSCULAR!', 'Every vein says hello!', 'The mirror is about to crack!'],
  ['Side chest! Look at that profile!', 'Chest like a fridge door!', 'Turn. Squeeze. Perfection.'],
  ['Mwah! I love you, bicep.', 'Who\'s a good bicep? YOU are!', 'Mwah! Mwah! Marry me, bicep.'],
  ['CHAMPION OF THE FLAT!', 'And the winner of Mister Old Rent is... ME!', 'Thank you! Thank you! No photos!'],
  ['Left pec! Right pec! Left! Right!', 'They dance on their own!', 'Boom. Boom. Boom boom boom.'],
];

type R = [number, number, number];
interface Pose { sh: R; el: R; shL?: R; elL?: R; torso?: R; head?: R; lat?: number; trap?: number }
// right arm values (model's right side, -x); the left arm mirrors y/z unless given
const P: Pose[] = [
  { sh: [0, 0, -1.45], el: [0, 0, -1.85] },
  { sh: [0.1, 0, -0.75], el: [0, 0, 1.75], lat: 1.6 },
  { sh: [-0.55, 0, -0.45], el: [-0.2, 0, 1.6], torso: [0.18, 0, 0], trap: 1.5 },
  { sh: [-1.1, 0, 0.35], el: [-1.4, 0, 0], shL: [-0.7, 0, -0.2], elL: [-1.2, 0, 0], torso: [0, 0.5, 0] },
  { sh: [0, 0, -1.45], el: [0, 0, -1.9], shL: [0.05, 0, 0.12], elL: [-0.15, 0, 0], head: [0.15, -0.6, -0.25] },
  { sh: [0, 0, -2.6], el: [0, 0, -0.3], head: [-0.25, 0, 0] },
  { sh: [-0.3, 0, -0.35], el: [-1.6, 0, 0] },
];
const RELAX: Pose = { sh: [0, 0, -0.12], el: [-0.15, 0, 0] };

export class Buff {
  readonly root = new THREE.Group();
  private torso = new THREE.Group(); private head = new THREE.Group();
  private sh: THREE.Group[] = []; private el: THREE.Group[] = []; private peaks: THREE.Mesh[] = [];
  private pecs: THREE.Mesh[] = []; private lats: THREE.Mesh[] = []; private traps: THREE.Mesh[] = [];
  private grin: THREE.Mesh; private pucker: THREE.Mesh; private teeth: THREE.Mesh;
  pose = -1; private t = 0;
  /** Build: -1 skinny … 1 very overweight (your weight, body.ts). */
  fat = 0;
  private trunk!: THREE.Mesh; private belly!: THREE.Mesh; private chin!: THREE.Mesh; private legs: THREE.Mesh[] = []; private abs: THREE.Mesh[] = []; private built = NaN;

  constructor(scene: THREE.Scene) {
    const skin = new THREE.MeshStandardMaterial({ color: '#c98a5c', roughness: 0.32, metalness: 0.05 }); // freshly oiled
    const dark = new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: 0.8 });
    const shorts = new THREE.MeshStandardMaterial({ color: '#1d2f6b', roughness: 0.7 });
    const white = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.5 });
    const red = new THREE.MeshStandardMaterial({ color: '#d0202a', roughness: 0.6 });
    const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, s: R = [1, 1, 1], r: R = [0, 0, 0]) => {
      const me = new THREE.Mesh(g, m); me.position.set(x, y, z); me.scale.set(...s); me.rotation.set(...r); me.castShadow = true; parent.add(me); return me;
    };
    const sph = (r: number) => new THREE.SphereGeometry(r, 18, 14);
    const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 12);
    // legs (tree trunks) + sneakers
    for (const s of [-1, 1]) {
      this.legs.push(add(this.root, cap(0.105, 0.34), skin, s * 0.11, 0.64, 0, [1, 1, 0.95]));
      this.legs.push(add(this.root, cap(0.075, 0.3), skin, s * 0.11, 0.27, -0.01, [1, 1, 1.1]));
      add(this.root, new THREE.BoxGeometry(0.12, 0.08, 0.26), white, s * 0.11, 0.04, 0.04);
      add(this.root, cap(0.12, 0.12), shorts, s * 0.11, 0.8, 0, [1.05, 1, 1]);
    }
    add(this.root, new THREE.BoxGeometry(0.38, 0.16, 0.24), shorts, 0, 0.92, 0);
    // torso (V-taper)
    this.torso.position.y = 0.98; this.root.add(this.torso);
    this.trunk = add(this.torso, new THREE.CylinderGeometry(0.25, 0.17, 0.52, 20), skin, 0, 0.26, 0, [1, 1, 0.62]);
    this.belly = add(this.torso, new THREE.SphereGeometry(0.17, 20, 14), skin, 0, 0.13, 0.05, [1.1, 0.95, 0.9]); this.belly.visible = false;
    for (const s of [-1, 1]) {
      this.pecs.push(add(this.torso, sph(0.12), skin, s * 0.095, 0.41, 0.09, [1.05, 0.72, 0.6]));
      this.lats.push(add(this.torso, sph(0.11), skin, s * 0.19, 0.3, -0.02, [0.55, 1.35, 0.9]));
      this.traps.push(add(this.torso, sph(0.09), skin, s * 0.1, 0.55, -0.03, [1.25, 0.7, 0.8]));
      for (let i = 0; i < 3; i++) this.abs.push(add(this.torso, new THREE.SphereGeometry(0.035, 10, 8), skin, s * 0.042, 0.08 + i * 0.075, 0.105, [1, 0.85, 0.45])); // six-pack
      add(this.torso, sph(0.105), skin, s * 0.27, 0.48, 0, [1, 0.95, 1]); // deltoid
      // arm: shoulder → elbow → fist
      const sh = new THREE.Group(); sh.position.set(s * 0.29, 0.46, 0); this.torso.add(sh); this.sh.push(sh);
      add(sh, cap(0.085, 0.16), skin, 0, -0.15, 0, [1, 1, 1]);
      this.peaks.push(add(sh, sph(0.075), skin, 0, -0.15, 0.045, [0.95, 1.25, 1]));
      add(sh, sph(0.06), skin, 0, -0.14, -0.05, [1, 1.4, 1]); // triceps
      const el = new THREE.Group(); el.position.set(0, -0.31, 0); sh.add(el); this.el.push(el);
      add(el, cap(0.062, 0.18), skin, 0, -0.13, 0, [1, 1, 1]);
      add(el, sph(0.058), skin, 0, -0.29, 0, [1, 1.05, 1.1]);
      add(el, new THREE.TorusGeometry(0.06, 0.015, 6, 14), red, 0, -0.22, 0, [1, 1, 1], [Math.PI / 2, 0, 0]); // wristband
    }
    add(this.torso, new THREE.CylinderGeometry(0.07, 0.085, 0.1, 12), skin, 0, 0.6, 0);
    // head
    this.head.position.y = 0.66; this.torso.add(this.head);
    add(this.head, sph(0.11), skin, 0, 0.0, 0, [0.95, 1.08, 1]);
    add(this.head, new THREE.BoxGeometry(0.2, 0.05, 0.2), dark, 0, 0.1, -0.005); // flat-top
    add(this.head, new THREE.TorusGeometry(0.105, 0.016, 6, 20), red, 0, 0.06, 0, [1, 1, 1], [Math.PI / 2, 0, 0]); // headband
    add(this.head, sph(0.1), dark, 0, -0.04, 0.012, [0.98, 0.7, 0.95]).scale.set(1.0, 0.55, 0.96); // stubble jaw
    for (const s of [-1, 1]) {
      add(this.head, sph(0.018), white, s * 0.04, 0.02, 0.095);
      add(this.head, sph(0.009), dark, s * 0.04, 0.02, 0.11);
      add(this.head, new THREE.BoxGeometry(0.045, 0.012, 0.01), dark, s * 0.042, 0.05, 0.1, [1, 1, 1], [0, 0, s * -0.25]); // confident brows
      add(this.head, sph(0.022), skin, s * 0.108, 0.0, 0, [0.5, 1, 0.8]); // ears
    }
    add(this.head, sph(0.02), skin, 0, -0.005, 0.11, [0.8, 1, 1]); // nose
    this.chin = add(this.head, sph(0.07), skin, 0, -0.088, 0.03, [1.2, 0.6, 1]); this.chin.visible = false;
    this.grin = add(this.head, new THREE.TorusGeometry(0.035, 0.009, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: '#6a1414' }), 0, -0.045, 0.1, [1, 1, 1], [0, 0, Math.PI]);
    this.teeth = add(this.head, new THREE.BoxGeometry(0.06, 0.022, 0.01), white, 0, -0.05, 0.105); this.teeth.visible = false;
    this.pucker = add(this.head, new THREE.TorusGeometry(0.014, 0.008, 6, 12), new THREE.MeshStandardMaterial({ color: '#8a2a2a' }), 0, -0.05, 0.108); this.pucker.visible = false;
    this.root.visible = false; scene.add(this.root);
  }

  /** Follow the player: feet on the floor where you stand, facing where you look. */
  place(pos: THREE.Vector3, yaw: number) { this.root.position.set(pos.x, 0, pos.z); this.root.rotation.y = yaw + Math.PI; }

  /** A belly, a thicker waist and limbs when heavier; narrower when thinner. */
  private build() {
    const f = this.fat; if (f === this.built) return; this.built = f;
    const big = Math.max(0, f), thin = Math.max(0, -f), girth = 1 + big * 0.42 - thin * 0.2, limb = 1 + big * 0.34 - thin * 0.24;
    this.trunk.scale.set(girth, 1, 0.62 * (girth + big * 0.25));
    const kk = 0.55 + big * 0.75; this.belly.visible = big > 0.04; this.belly.scale.set(1.1 * kk, 0.95 * Math.min(1.25, kk), 0.9 * kk); this.belly.position.z = 0.03 + big * 0.1;
    this.chin.visible = big > 0.45; this.abs.forEach(a => (a.visible = big < 0.3));
    this.legs.forEach(l => l.scale.set(limb, 1, limb * (l.position.y > 0.5 ? 0.95 : 1.1))); // thigh, shin
    this.sh.forEach((s, i) => { s.scale.set(limb, 1, limb); s.position.x = (i ? 1 : -1) * 0.29 * (1 + big * 0.2); });
  }
  update(dt: number) {
    this.build();
    this.t += dt; const t = this.t, k = Math.min(1, dt * 9);
    const p = this.pose >= 0 ? P[this.pose] : RELAX;
    const lerp = (o: THREE.Object3D, r: R) => { o.rotation.x += (r[0] - o.rotation.x) * k; o.rotation.y += (r[1] - o.rotation.y) * k; o.rotation.z += (r[2] - o.rotation.z) * k; };
    // index 0 = model's right (-x side), 1 = left (+x side): mirror y/z for the left arm
    lerp(this.sh[0], p.sh); lerp(this.el[0], p.el);
    const mir = (r: R): R => [r[0], -r[1], -r[2]];
    lerp(this.sh[1], p.shL ?? mir(p.sh)); lerp(this.el[1], p.elL ?? mir(p.el));
    lerp(this.torso, p.torso ?? [0, 0, 0]); lerp(this.head, p.head ?? [0, 0, 0]);
    const tremble = this.pose >= 0 ? Math.sin(t * 45) * 0.01 : 0;
    this.torso.position.x = tremble;
    const pump = this.pose >= 0 ? 1.12 + Math.sin(t * 5) * 0.1 : 1;
    this.peaks.forEach(m => m.scale.set(0.95 * pump, 1.25 * pump, pump));
    const lat = p.lat ?? 1; this.lats.forEach(m => { m.scale.x += (0.55 * lat - m.scale.x) * k; m.position.x = Math.sign(m.position.x) * (0.19 + (lat - 1) * 0.06); });
    const trap = p.trap ?? 1; this.traps.forEach(m => { m.scale.y += (0.7 * trap - m.scale.y) * k; });
    this.pecs.forEach((m, i) => { const b = this.pose === 6 ? (Math.floor(t * 3) % 2 === i ? 1.25 : 0.9) : this.pose >= 0 ? 1.08 : 1; m.scale.set(1.05 * b, 0.72 * b, 0.6 * b); });
    this.root.position.y = this.pose === 5 ? Math.abs(Math.sin(t * 4)) * 0.05 : 0;
    // faces
    this.teeth.visible = this.pose === 2 || this.pose === 5; this.pucker.visible = this.pose === 4; this.grin.visible = !this.pucker.visible && !this.teeth.visible;
  }
}
