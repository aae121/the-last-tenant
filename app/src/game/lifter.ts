// A lean, shredded, articulated lifter: you (only seen in mirrors, photos and set cameras) and the gym bros.
// Arms, legs, torso and head are jointed so the same body can bench, squat, curl, hang and flex.
import * as THREE from 'three';

export type Group = 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'legs' | 'abs';
export const GROUPS: Group[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'abs'];
type R = [number, number, number];
/** Joint targets. Arms: index 0 = the body's right arm (-x side); left mirrors y/z unless given. */
export interface Joints { sh: R; el: R; shL?: R; elL?: R; hip?: [number, number]; knee?: [number, number]; torso?: R; head?: R; y?: number; lat?: number }
export const FLEX = ['Double biceps', 'Front lat spread', 'Most muscular', 'Side chest', 'Abs and thigh', 'Victory'];
export const FLEX_POSE: Joints[] = [
  { sh: [0, 0, -1.45], el: [0, 0, -1.85] },
  { sh: [0.1, 0, -0.75], el: [0, 0, 1.75], lat: 1.7 },
  { sh: [-0.55, 0, -0.45], el: [-0.2, 0, 1.6], torso: [0.18, 0, 0] },
  { sh: [-1.1, 0, 0.35], el: [-1.4, 0, 0], shL: [-0.7, 0, -0.2], elL: [-1.2, 0, 0], torso: [0, 0.5, 0] },
  { sh: [0, 0, -2.75], el: [0, 0, -2.2], hip: [0, -0.35], knee: [0, 0.15] },
  { sh: [0, 0, -2.6], el: [0, 0, -0.3], head: [-0.25, 0, 0] },
];
export const RELAX: Joints = { sh: [0.05, 0, -0.14], el: [-0.2, 0, 0] };

export interface Look { skin: string; shorts: string; hair: 'fade' | 'curly' | 'buzz' | 'slick' | 'sheep'; beard: 'none' | 'stubble' | 'full'; top: 'tee' | 'tank' | 'none'; topColor: string; scale?: number; name?: string; shoes?: string }

export class Lifter {
  readonly root = new THREE.Group();
  readonly torso = new THREE.Group(); readonly head = new THREE.Group();
  readonly sh: THREE.Group[] = []; readonly el: THREE.Group[] = []; readonly hip: THREE.Group[] = []; readonly knee: THREE.Group[] = [];
  readonly hands: THREE.Object3D[] = []; readonly feet: THREE.Object3D[] = [];
  readonly back = new THREE.Object3D(); // where a squat bar rests
  readonly phone: THREE.Mesh;
  pump: Record<Group, number> = { chest: 0, back: 0, shoulders: 0, biceps: 0, triceps: 0, legs: 0, abs: 0 };
  private m: Record<Group | 'calves' | 'serratus', THREE.Mesh[]> = { chest: [], back: [], shoulders: [], biceps: [], triceps: [], legs: [], abs: [], calves: [], serratus: [] };
  private base = new Map<THREE.Mesh, THREE.Vector3>();
  private veins: THREE.Mesh[] = []; private shirt: THREE.Object3D[] = []; private tag?: THREE.Sprite;
  private grin: THREE.Mesh; private teeth: THREE.Mesh;
  topOn = true; private t = 0; target: Joints = RELAX;
  /** Build: -1 skinny, 0 as made, 1 very overweight (body.ts sets the player's from their weight). */
  fat = 0;
  private trunk!: THREE.Mesh; private neck!: THREE.Mesh; private bellySkin!: THREE.Mesh; private bellyTop: THREE.Mesh | null = null; private chin!: THREE.Mesh;
  private handles: THREE.Mesh[] = []; private shellBase = new THREE.Vector3(1, 1, 1); private fatApplied = NaN;

  constructor(readonly look: Look) {
    const skin = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.34, metalness: 0.04 }); // pumped and sweaty
    const vein = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.skin).multiplyScalar(0.72).lerp(new THREE.Color('#5a6aa0'), 0.25), roughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: '#15100c', roughness: 0.85 });
    const shorts = new THREE.MeshStandardMaterial({ color: look.shorts, roughness: 0.75 });
    const shoe = new THREE.MeshStandardMaterial({ color: look.shoes ?? '#f2f2f2', roughness: 0.5 });
    const top = new THREE.MeshStandardMaterial({ color: look.topColor, roughness: 0.8 });
    const white = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.5 });
    const sph = (r: number) => new THREE.SphereGeometry(r, 16, 12), cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 5, 12);
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, s: R = [1, 1, 1], r: R = [0, 0, 0], grp?: keyof Lifter['m']) => {
      const me = new THREE.Mesh(g, mat); me.position.set(x, y, z); me.scale.set(...s); me.rotation.set(...r); p.add(me);
      if (grp) { this.m[grp].push(me); this.base.set(me, me.scale.clone()); }
      return me;
    };
    // legs: hip → knee → foot
    for (const s of [-1, 1]) {
      const h = new THREE.Group(); h.position.set(s * 0.11, 0.92, 0); this.root.add(h); this.hip.push(h);
      add(h, cap(0.095, 0.3), skin, 0, -0.24, 0, [1, 1, 0.95], [0, 0, 0], 'legs');
      add(h, sph(0.075), skin, -s * 0.03, -0.36, 0.05, [0.9, 1.1, 0.8], [0, 0, 0], 'legs'); // teardrop quad
      add(h, sph(0.07), skin, s * 0.035, -0.2, 0.06, [0.8, 1.6, 0.7], [0, 0, 0], 'legs');   // outer sweep
      add(h, cap(0.115, 0.1), shorts, 0, -0.08, 0, [1.06, 1, 1.04]);
      const k = new THREE.Group(); k.position.y = -0.46; h.add(k); this.knee.push(k);
      add(k, cap(0.068, 0.28), skin, 0, -0.2, -0.005);
      add(k, sph(0.06), skin, 0, -0.13, -0.04, [1, 1.5, 1], [0, 0, 0], 'calves');
      add(k, new THREE.BoxGeometry(0.115, 0.075, 0.27), shoe, 0, -0.42, 0.045);
      const f = new THREE.Object3D(); f.position.set(0, -0.42, 0.05); k.add(f); this.feet.push(f);
    }
    add(this.root, new THREE.BoxGeometry(0.36, 0.15, 0.23), shorts, 0, 0.93, 0);
    // torso: tight waist, wide lats
    this.torso.position.y = 0.98; this.root.add(this.torso);
    this.trunk = add(this.torso, new THREE.CylinderGeometry(0.235, 0.155, 0.52, 20), skin, 0, 0.26, 0, [1, 1, 0.6]);
    // a belly and love handles that only show when the body carries extra weight (fat > 0)
    this.bellySkin = add(this.torso, new THREE.SphereGeometry(0.16, 20, 14), skin, 0, 0.13, 0.05, [1.1, 0.95, 0.9]); this.bellySkin.visible = false;
    for (const s of [-1, 1]) { const h = add(this.torso, new THREE.SphereGeometry(0.09, 14, 10), skin, s * 0.15, 0.07, -0.01, [0.8, 0.7, 1]); h.visible = false; this.handles.push(h); }
    for (const s of [-1, 1]) {
      add(this.torso, sph(0.11), skin, s * 0.092, 0.41, 0.085, [1.08, 0.66, 0.55], [0, 0, 0], 'chest');
      add(this.torso, sph(0.1), skin, s * 0.18, 0.3, -0.02, [0.55, 1.4, 0.9], [0, 0, 0], 'back');
      add(this.torso, sph(0.08), skin, s * 0.095, 0.55, -0.035, [1.25, 0.65, 0.75], [0, 0, 0], 'back'); // traps
      for (let i = 0; i < 4; i++) add(this.torso, new THREE.SphereGeometry(0.031, 10, 8), skin, s * 0.04, 0.03 + i * 0.066, 0.1 - i * 0.004, [1.05, 0.82, 0.45], [0, 0, 0], 'abs'); // eight-pack
      add(this.torso, sph(0.05), skin, s * 0.125, 0.1, 0.06, [0.45, 1.6, 0.5], [0, 0, s * 0.15], 'abs'); // obliques
      for (let i = 0; i < 3; i++) add(this.torso, new THREE.SphereGeometry(0.022, 8, 6), skin, s * 0.17, 0.24 + i * 0.045, 0.06, [0.8, 0.6, 0.5], [0, 0, 0], 'serratus');
      add(this.torso, sph(0.095), skin, s * 0.265, 0.47, 0, [1, 0.95, 1], [0, 0, 0], 'shoulders'); // round delts
      const sh = new THREE.Group(); sh.position.set(s * 0.285, 0.46, 0); this.torso.add(sh); this.sh.push(sh);
      add(sh, cap(0.078, 0.16), skin, 0, -0.15, 0);
      add(sh, sph(0.07), skin, 0, -0.15, 0.04, [0.95, 1.25, 1], [0, 0, 0], 'biceps');
      add(sh, sph(0.058), skin, 0, -0.13, -0.045, [1, 1.45, 1], [0, 0, 0], 'triceps');
      this.veins.push(add(sh, new THREE.CylinderGeometry(0.0045, 0.0045, 0.17, 5), vein, s * 0.012, -0.15, 0.108, [1, 1, 1], [0.1, 0, s * 0.12]));
      const el = new THREE.Group(); el.position.set(0, -0.31, 0); sh.add(el); this.el.push(el);
      add(el, cap(0.058, 0.18), skin, 0, -0.13, 0);
      add(el, sph(0.055), skin, 0, -0.06, 0.01, [1, 1.3, 1], [0, 0, 0], 'biceps'); // forearm brachioradialis
      for (const dz of [0.045, 0.02]) this.veins.push(add(el, new THREE.CylinderGeometry(0.004, 0.004, 0.2, 5), vein, s * 0.01 * (dz > 0.03 ? 1 : -2), -0.13, dz + 0.02, [1, 1, 1], [0.05, 0, s * 0.1]));
      add(el, sph(0.052), skin, 0, -0.29, 0, [1, 1.05, 1.15]);
      const hand = new THREE.Object3D(); hand.position.set(0, -0.3, 0.01); el.add(hand); this.hands.push(hand);
    }
    this.neck = add(this.torso, new THREE.CylinderGeometry(0.068, 0.085, 0.11, 12), skin, 0, 0.6, 0);
    this.back.position.set(0, 0.56, -0.13); this.torso.add(this.back);
    // shirt / stringer
    if (look.top !== 'none') {
      const shell = add(this.torso, new THREE.CylinderGeometry(look.top === 'tank' ? 0.22 : 0.262, 0.2, 0.56, 20), top, 0, 0.27, 0, [1, 1, 0.74]); this.shirt.push(shell); this.shellBase.copy(shell.scale);
      this.bellyTop = add(this.torso, new THREE.SphereGeometry(0.168, 20, 14), top, 0, 0.13, 0.05, [1.1, 0.95, 0.9]); this.bellyTop.visible = false;
      if (look.top === 'tee') for (let i = 0; i < 2; i++) { const sl = add(this.sh[i], new THREE.CylinderGeometry(0.095, 0.088, 0.15, 12), top, 0, -0.07, 0); this.shirt.push(sl); }
      const logo = add(this.torso, new THREE.PlaneGeometry(0.16, 0.05), new THREE.MeshBasicMaterial({ map: tagTex('APEX', '#ffffff', 'rgba(0,0,0,0)', 128, 40, 30) , transparent: true }), 0, 0.42, 0.172); this.shirt.push(logo);
    }
    // head
    this.head.position.y = 0.67; this.torso.add(this.head);
    add(this.head, sph(0.105), skin, 0, 0, 0, [0.95, 1.08, 1]);
    const hair = look.hair;
    if (hair === 'sheep') { // a big woolly mop of tight curls, the top ones bleached gold
      const gold = new THREE.MeshStandardMaterial({ color: '#e0ac45', roughness: 0.55, metalness: 0.12 }), deep = new THREE.MeshStandardMaterial({ color: '#2b1a0f', roughness: 0.9 });
      for (let i = 0; i < 90; i++) {
        const u = (i + 0.5) / 90, y = 1 - u * 1.3, r = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.39996, x = r * Math.cos(th), z = r * Math.sin(th);
        if (z > 0.28 && y < 0.5) continue; // keep the face and forehead clear
        const tip = y > 0.55 ? i % 4 !== 0 : y > 0.15 ? i % 3 === 0 : false;
        add(this.head, sph(0.031 + (i % 3) * 0.005), tip ? gold : deep, x * 0.118, 0.03 + y * 0.105, z * 0.112 - 0.01);
      }
    } else if (hair === 'curly') for (let i = 0; i < 22; i++) { const a = i * 2.4, b = 0.25 + (i % 5) * 0.12; add(this.head, sph(0.032), dark, Math.cos(a) * Math.sin(b * 2) * 0.09, 0.07 + Math.cos(b * 2) * 0.03, Math.sin(a) * Math.sin(b * 2) * 0.09 - 0.01); }
    else add(this.head, new THREE.SphereGeometry(0.111, 16, 10, 0, Math.PI * 2, 0, Math.PI * (hair === 'buzz' ? 0.36 : hair === 'slick' ? 0.42 : 0.38)), dark, 0, hair === 'slick' ? 0.015 : 0.01, -0.006, [1, hair === 'fade' ? 1.25 : 1, 1], [hair === 'slick' ? -0.25 : -0.15, 0, 0]);
    if (look.beard !== 'none') add(this.head, sph(0.1), dark, 0, -0.045, 0.012, [0.98, look.beard === 'full' ? 0.62 : 0.5, 0.96]);
    this.chin = add(this.head, sph(0.07), skin, 0, -0.085, 0.03, [1.2, 0.6, 1]); this.chin.visible = false; // a double chin (heavy builds)
    for (const s of [-1, 1]) {
      add(this.head, sph(0.017), white, s * 0.04, 0.02, 0.092); add(this.head, sph(0.008), dark, s * 0.04, 0.02, 0.106);
      add(this.head, new THREE.BoxGeometry(0.045, 0.012, 0.01), dark, s * 0.042, 0.05, 0.097, [1, 1, 1], [0, 0, s * -0.2]);
      add(this.head, sph(0.021), skin, s * 0.103, 0, 0, [0.5, 1, 0.8]);
    }
    add(this.head, sph(0.019), skin, 0, -0.005, 0.105, [0.8, 1, 1]);
    this.grin = add(this.head, new THREE.TorusGeometry(0.032, 0.008, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: '#6a1414' }), 0, -0.045, 0.096, [1, 1, 1], [0, 0, Math.PI]);
    this.teeth = add(this.head, new THREE.BoxGeometry(0.055, 0.02, 0.01), white, 0, -0.05, 0.1); this.teeth.visible = false;
    this.phone = add(this.hands[0], new THREE.BoxGeometry(0.075, 0.155, 0.01), new THREE.MeshStandardMaterial({ color: '#111216', roughness: 0.25, metalness: 0.5 }), 0, -0.02, 0.05, [1, 1, 1], [0, 0, 0]);
    this.phone.visible = false;
    if (look.name) { this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex(look.name, '#fff', 'rgba(10,10,14,0.72)', 512, 96, 46), depthTest: false, transparent: true })); this.tag.scale.set(0.9, 0.17, 1); this.tag.position.y = 2.05; this.tag.renderOrder = 5; this.root.add(this.tag); }
    if (look.scale) this.root.scale.setScalar(look.scale);
    this.root.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh) { me.castShadow = false; me.receiveShadow = false; } });
    this.setTop(look.top !== 'none');
  }
  setTop(on: boolean) {
    this.topOn = on && this.shirt.length > 0; this.shirt.forEach(s => (s.visible = this.topOn));
    const covered = this.topOn && this.look.top === 'tee';
    [...this.m.chest, ...this.m.abs, ...this.m.serratus].forEach(me => (me.visible = !this.topOn)); // under the shirt
    this.m.back.forEach(me => (me.visible = !covered || me.position.y > 0.5));
    this.fatApplied = NaN; // the belly follows the shirt
  }
  /** Seen from inside (the player's own body in first person): no head or neck in front of the eyes. */
  firstPerson() {
    this.head.visible = false; this.neck.visible = false; this.showTag(false);
    // no flat lids on the torso and shirt: looking down you see the chest and belly curve away, and your feet
    this.trunk.geometry.dispose(); this.trunk.geometry = new THREE.CylinderGeometry(0.235, 0.155, 0.52, 20, 1, true);
    const shell = this.shirt[0] as THREE.Mesh | undefined;
    if (shell?.isMesh) { shell.geometry.dispose(); shell.geometry = new THREE.CylinderGeometry(this.look.top === 'tank' ? 0.22 : 0.262, 0.2, 0.56, 20, 1, true); }
  }
  /** Shape the body for its build (fat): a belly, a wider waist, thicker or thinner limbs, the six-pack fading. */
  private applyBuild() {
    const f = this.fat; if (f === this.fatApplied) return; this.fatApplied = f;
    const big = Math.max(0, f), thin = Math.max(0, -f);
    const girth = 1 + big * 0.42 - thin * 0.2, limb = 1 + big * 0.34 - thin * 0.24;
    this.trunk.scale.set(girth, 1, 0.6 * (girth + big * 0.25));
    this.shirt[0]?.scale.set(this.shellBase.x * girth, this.shellBase.y, this.shellBase.z * (girth + big * 0.25));
    const showBelly = big > 0.04, k = 0.55 + big * 0.75, bz = 0.03 + big * 0.1;
    for (const b of [this.bellySkin, this.bellyTop]) { if (!b) continue; b.scale.set(1.1 * k, 0.95 * Math.min(1.25, k), 0.9 * k); b.position.z = bz; }
    this.bellySkin.visible = showBelly && !this.topOn; if (this.bellyTop) this.bellyTop.visible = showBelly && this.topOn;
    this.handles.forEach((h, i) => { h.visible = big > 0.25 && !this.topOn; h.scale.set(0.8 * (0.6 + big), 0.7 * (0.6 + big), 1 * (0.6 + big)); h.position.x = (i ? 1 : -1) * (0.15 + big * 0.05); });
    this.chin.visible = big > 0.45; this.chin.scale.set(1.2, 0.6 * (0.6 + big * 0.6), 1);
    for (let i = 0; i < 2; i++) {
      this.hip[i].scale.set(limb, 1, limb); this.sh[i].scale.set(limb, 1, limb);
      this.sh[i].position.x = (i ? 1 : -1) * 0.285 * (1 + big * 0.2 - thin * 0.06);
      this.hip[i].position.x = (i ? 1 : -1) * 0.11 * (1 + big * 0.15);
    }
    // definition fades under the fat; skinny keeps it but smaller
    if (!this.topOn) [...this.m.abs, ...this.m.serratus].forEach(me => (me.visible = big < 0.3));
  }
  showTag(on: boolean) { if (this.tag) this.tag.visible = on; }
  /** smile wide (flexing) or not */
  face(big: boolean) { this.teeth.visible = big; this.grin.visible = !big; }
  update(dt: number, k = 9) {
    this.applyBuild();
    this.t += dt; const j = this.target, a = Math.min(1, dt * k);
    const lerp = (o: THREE.Object3D, r: R) => { o.rotation.x += (r[0] - o.rotation.x) * a; o.rotation.y += (r[1] - o.rotation.y) * a; o.rotation.z += (r[2] - o.rotation.z) * a; };
    const mir = (r: R): R => [r[0], -r[1], -r[2]];
    lerp(this.sh[0], j.sh); lerp(this.el[0], j.el); lerp(this.sh[1], j.shL ?? mir(j.sh)); lerp(this.el[1], j.elL ?? mir(j.el));
    const hip = j.hip ?? [0, 0], knee = j.knee ?? [0, 0];
    for (let i = 0; i < 2; i++) { this.hip[i].rotation.x += (hip[i] - this.hip[i].rotation.x) * a; this.knee[i].rotation.x += (knee[i] - this.knee[i].rotation.x) * a; }
    lerp(this.torso, j.torso ?? [0, 0, 0]); lerp(this.head, j.head ?? [0, 0, 0]);
    // pump: every group swells with the work it got
    const P = this.pump, flex = j.lat ?? 1;
    const sw = (g: keyof Lifter['m'], p: number, ax: R = [1, 1, 1]) => this.m[g].forEach(me => { const b = this.base.get(me)!; me.scale.set(b.x * (1 + p * ax[0]), b.y * (1 + p * ax[1]), b.z * (1 + p * ax[2])); });
    sw('chest', P.chest * 0.22, [1, 1, 1.3]); sw('back', P.back * 0.2 + (flex - 1) * 0.5, [1.4, 0.6, 1]); sw('shoulders', P.shoulders * 0.2); sw('biceps', P.biceps * 0.24 + (this.flexing ? 0.08 + Math.sin(this.t * 5) * 0.04 : 0));
    sw('triceps', P.triceps * 0.22); sw('legs', P.legs * 0.16); sw('calves', P.legs * 0.15); sw('abs', P.abs * 0.18, [1, 1, 1.6]); sw('serratus', P.abs * 0.2);
    const arms = Math.max(P.biceps, P.triceps); this.veins.forEach(v => { v.visible = arms > 0.35; v.scale.set(1 + arms * 0.6, 1, 1 + arms * 0.6); });
  }
  get flexing() { return FLEX_POSE.includes(this.target); }
}

export function tagTex(text: string, fg: string, bg: string, w: number, h: number, size: number) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!;
  c.fillStyle = bg; c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
  c.fillStyle = fg; c.font = `bold ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Height offset that keeps the feet on the floor for a standing pose (legs bend, the body drops). */
export function standDrop(hip: number, knee: number) { return 0.46 * Math.cos(hip) + 0.42 * Math.cos(hip + knee) - 0.88; }
