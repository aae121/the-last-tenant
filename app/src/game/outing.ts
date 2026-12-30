// A night out: down the building stairs with Mom, Karma and the kitty, into Mom's dark-blue Insignia-style
// liftback, a drive across the city with Karma blasting her song on the car screen, then electric scooters
// at a floodlit sports-club track. Everything out here lives far from the flat (the camera can't see it from
// home), and the flat's people pause while the family is out.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { speak, buildFather } from './people';
import { Lifter, FLEX_POSE, type Joints } from './lifter';
import { buildGirl } from './girl';
import { buildMom } from './lady';
import { buildKitty } from './friends';
import { buildPerson, posePerson, buildFood, MENU, buildDriveThru, buildWindowArm, buildKiosk, SHOPS, GACHA, type Person, type FoodKind } from './extras';
import { City, type Place } from './city';
import { Gym } from './gym';
import { Brawl } from './brawl';
import type { Target } from './hit';
import { MusicLib } from './music';
import { Sizzler } from './sizzler';
import { Seoudi } from './seoudi';
import { crowdPersona, personTalker, type Talker } from './personas';
import { kcalOf } from './body';

const S = new THREE.Vector3(0, 0, -300);   // the building + street
const D = new THREE.Vector3(300, 0, -300); // the drive (a treadmill city that streams past the car)
const C = new THREE.Vector3(0, 0, -540);   // the sports club
const M = new THREE.Vector3(300, 0, -560); // the drive-thru restaurant
const HOME = { x: 13.7, z: 4.75, yaw: Math.PI }; // just inside the front door
const CAR_BLUE = '#16264a'; // dark blue metallic

type Stage = 'stairs' | 'street' | 'drive' | 'club' | 'mcd' | 'home' | 'city' | 'gym' | 'sizzler' | 'seoudi';
type Dest = 'club' | 'mcd' | 'seoudi' | 'sizzler' | 'gym' | 'home';
const NEXT: Record<Dest, [string, string]> = { // where-next menu: [label, what Mom says]
  home: ['Home, please, Mom', 'Home. Bed. All of you. And I am checking the seats for crumbs.'],
  club: ['The scooter club', 'Scooters?! ...Fine. FINE. Nobody throw up in my car.'],
  mcd: ['McDonald\'s drive-thru', 'McDonald\'s?! ...Okay. Drive-thru. Everybody in the car!'],
  seoudi: ['Seoudi Market', 'Seoudi. Good, I need eggs anyway. Everybody in the car!'],
  sizzler: ['Sizzler steakhouse', 'Sizzler?! Who is paying? ...Fine. Everybody in the car, and wipe your faces.'],
  gym: ['APEX gym (Omar trains, we watch)', 'The gym?! Now?! ...Okay, I will sit and watch. Everybody in the car.'],
};
type Hot = { id: string; box: THREE.Box3 };
type Held = { name: string; kind: FoodKind; model: THREE.Group; left: number; total: number; squish: boolean };
type McPhase = 'in' | 'order' | 'toPay' | 'pay' | 'toPick' | 'pick' | 'toPark' | 'eat';
interface Crowd { p: Person; mode: 'ride' | 'walk' | 'sit' | 'stand' | 'vendor'; path?: Path; ws: number; sp: number; u: number; v: number; lat: number; sc?: { root: THREE.Group; wheels: THREE.Mesh[] }; phase: number; yaw: number; talkCd: number; cheerT: number; pos: THREE.Vector3; kid: boolean }
const CHAT = ['Nice night for it, isn\'t it?', 'Is that YOUR cat on a scooter?! Amazing.', 'Try the mango juice. Best in the city.', 'My son has done forty laps. Forty.', 'Careful on the ramp, it\'s steeper than it looks.', 'The corn here is the best, trust me.', 'They have a squishy shop now. My daughter spent all her money.', 'Ya salam, the floodlights make it feel like a stadium.'];
const VENDOR = ['Come, come! Fresh and hot!', 'Best in the club, I promise you.', 'Welcome! What would you like?', 'Special price for you tonight.'];

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const glow = (color: string, k = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: k });
function box(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; }
function cyl(p: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); p.add(c); return c; }
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return { t, cv };
}
/** A night facade: rows of windows, some lit warm, some blue TV-glow, most dark. */
function facade(seed: number, cols = 6, rows = 10) {
  let r = seed; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  return canvasTex(256, 512, c => {
    c.fillStyle = ['#8a7f70', '#a39886', '#6f6a64', '#9b8f7b'][seed % 4]; c.fillRect(0, 0, 256, 512);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const q = rnd(); c.fillStyle = q < 0.22 ? '#ffd38a' : q < 0.3 ? '#9fc4ff' : q < 0.36 ? '#ffb070' : '#20242c';
      c.fillRect(12 + x * (232 / cols), 14 + y * (490 / rows), 232 / cols - 18, 490 / rows - 22);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(12 + x * (232 / cols), 14 + y * (490 / rows) + 490 / rows - 26, 232 / cols - 18, 4); // balcony ledge
    }
  }).t;
}
const FACADES = [0, 1, 2, 3, 4, 5].map(i => facade(i * 7 + 3));
function building(p: THREE.Object3D, x: number, z: number, w: number, d: number, h: number, i: number) {
  const m = new THREE.MeshStandardMaterial({ map: FACADES[i % FACADES.length], emissiveMap: FACADES[i % FACADES.length], emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.9 });
  const b = box(p, w, h, d, m, x, h / 2, z); return b;
}

// ------------------------------------------------------------------------------------------- the car
interface Car { root: THREE.Group; wheels: THREE.Group[]; steer: THREE.Group; screen?: { cv: HTMLCanvasElement; t: THREE.CanvasTexture }; tail: THREE.MeshStandardMaterial }
function buildCar(color: string, interior: boolean): Car {
  const root = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.65, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
  const black = std('#0c0d10', { roughness: 0.4 }), chrome = std('#d8dde4', { metalness: 1, roughness: 0.18 });
  const W = 1.72;
  // lower body: a long, low liftback profile with real wheel arches
  const s = new THREE.Shape();
  s.moveTo(-2.3, 0.3); s.lineTo(-1.72, 0.3); s.absarc(-1.3, 0.33, 0.42, Math.PI, 0, true);
  s.lineTo(1.03, 0.3); s.absarc(1.45, 0.33, 0.42, Math.PI, 0, true);
  s.lineTo(2.33, 0.3); s.quadraticCurveTo(2.5, 0.38, 2.46, 0.6); s.quadraticCurveTo(2.42, 0.75, 2.18, 0.8);
  s.lineTo(1.05, 0.97); s.lineTo(-1.72, 1.0); s.quadraticCurveTo(-2.3, 1.0, -2.4, 0.86); s.lineTo(-2.44, 0.5); s.quadraticCurveTo(-2.42, 0.3, -2.3, 0.3);
  const bg = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 14 });
  bg.rotateY(-Math.PI / 2); bg.translate(W / 2, 0, 0);
  root.add(new THREE.Mesh(bg, paint));
  // glasshouse: steep windscreen, fastback rear glass
  const g = new THREE.Shape();
  g.moveTo(1.05, 0.97); g.lineTo(0.12, 1.39); g.quadraticCurveTo(-0.35, 1.47, -1.0, 1.43); g.lineTo(-1.74, 1.0); g.lineTo(1.05, 0.97);
  const gg = new THREE.ExtrudeGeometry(g, { depth: 1.5, bevelEnabled: false, curveSegments: 10 }); gg.rotateY(-Math.PI / 2); gg.translate(0.75, 0, 0);
  root.add(new THREE.Mesh(gg, new THREE.MeshPhysicalMaterial({ color: '#22324a', transparent: true, opacity: 0.62, roughness: 0.02, metalness: 0.6, envMapIntensity: 2.5, side: THREE.DoubleSide, depthWrite: false })));
  // roof skin + pillars in paint
  const r = new THREE.Shape(); r.moveTo(0.1, 1.385); r.quadraticCurveTo(-0.35, 1.475, -1.02, 1.44); r.lineTo(-0.98, 1.415); r.quadraticCurveTo(-0.35, 1.445, 0.08, 1.37); r.lineTo(0.1, 1.385);
  const rg = new THREE.ExtrudeGeometry(r, { depth: 1.46, bevelEnabled: false }); rg.rotateY(-Math.PI / 2); rg.translate(0.73, 0, 0); root.add(new THREE.Mesh(rg, paint));
  for (const sx of [-1, 1]) {
    const a = box(root, 0.06, 1.0, 0.07, paint, sx * 0.74, 1.185, 0.6); a.rotation.x = Math.atan2(-0.92, 0.42);
    box(root, 0.06, 0.44, 0.1, black, sx * 0.75, 1.2, -0.1);
    const cp = box(root, 0.07, 0.85, 0.22, paint, sx * 0.73, 1.2, -1.36); cp.rotation.x = Math.atan2(0.72, 0.43);
    box(root, 0.012, 0.02, 2.75, chrome, sx * 0.86, 0.995, -0.35); // window line trim
    for (const z of [1.0, -0.12, -1.12]) box(root, 0.006, 0.5, 0.008, black, sx * 0.915, 0.72, z); // door shut lines
    for (const z of [0.35, -0.72]) box(root, 0.025, 0.03, 0.14, chrome, sx * 0.925, 0.9, z); // handles
    const mir = box(root, 0.2, 0.1, 0.1, paint, sx * 0.96, 1.02, 0.92); mir.rotation.y = sx * 0.2;
  }
  // face: slim chrome-barred grille, wing-shaped daytime lights
  box(root, 0.9, 0.16, 0.05, black, 0, 0.6, 2.45); box(root, 0.96, 0.024, 0.02, chrome, 0, 0.64, 2.48);
  const badge = cyl(root, 0.065, 0.065, 0.02, chrome, 0, 0.64, 2.49, 24); badge.rotation.x = Math.PI / 2;
  box(root, 1.3, 0.13, 0.05, black, 0, 0.4, 2.44);
  for (const sx of [-1, 1]) {
    const hl = box(root, 0.42, 0.09, 0.12, glow('#f4f7ff', 3), sx * 0.62, 0.72, 2.32); hl.rotation.y = sx * 0.25;
    const drl = box(root, 0.36, 0.014, 0.02, glow('#ffffff', 4), sx * 0.6, 0.69, 2.39); drl.rotation.set(0, sx * 0.25, sx * 0.12);
  }
  const tail = new THREE.MeshStandardMaterial({ color: '#300', emissive: '#ff1a1a', emissiveIntensity: 1.6 });
  for (const sx of [-1, 1]) box(root, 0.52, 0.08, 0.06, tail, sx * 0.58, 0.9, -2.41);
  box(root, 0.5, 0.025, 0.02, chrome, 0, 0.88, -2.44);
  box(root, 0.5, 0.12, 0.02, std('#e8edf2'), 0, 0.55, -2.46); // blank number plate
  box(root, 0.5, 0.12, 0.02, std('#e8edf2'), 0, 0.42, 2.47);
  // wheels: five-spoke alloys
  const wheels: THREE.Group[] = [];
  for (const [x, z] of [[0.83, 1.45], [-0.83, 1.45], [0.83, -1.3], [-0.83, -1.3]]) {
    const w = new THREE.Group(); w.position.set(x, 0.33, z); root.add(w);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 28).rotateZ(Math.PI / 2), std('#111', { roughness: 0.9 })); w.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 28).rotateZ(Math.PI / 2), chrome); w.add(rim);
    for (let i = 0; i < 5; i++) { const sp = box(w, 0.26, 0.4, 0.05, std('#aab2bc', { metalness: 1, roughness: 0.3 }), 0, 0, 0); sp.rotation.x = i / 5 * Math.PI * 2; sp.scale.set(1, 1, 1); }
    wheels.push(w);
  }
  const steer = new THREE.Group();
  let screen: Car['screen'];
  if (interior) {
    const trim = std('#26272c', { roughness: 0.8 }), leather = std('#1c1c20', { roughness: 0.55 });
    box(root, 1.6, 0.05, 3.4, trim, 0, 0.33, -0.2);
    for (const sx of [-1, 1]) box(root, 0.05, 0.55, 2.7, trim, sx * 0.82, 0.72, -0.3);
    box(root, 1.42, 0.02, 1.5, std('#b9b2a4', { roughness: 0.95 }), 0, 1.415, -0.45);
    box(root, 1.6, 0.24, 0.5, std('#18191d', { roughness: 0.6 }), 0, 0.86, 0.97);
    box(root, 0.5, 0.1, 0.2, std('#18191d'), 0.38, 1.0, 0.82);
    box(root, 0.24, 0.3, 1.0, trim, 0, 0.55, 0.25);
    steer.position.set(0.38, 0.98, 0.6); steer.rotation.x = -0.3; root.add(steer);
    const wheelM = std('#141414', { roughness: 0.5 });
    steer.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 10, 32), wheelM));
    for (let i = 0; i < 3; i++) { const sp = box(steer, 0.17, 0.03, 0.02, wheelM, 0, 0, 0); sp.rotation.z = Math.PI / 2 + i * Math.PI * 2 / 3; sp.position.set(Math.cos(Math.PI / 2 + i * Math.PI * 2 / 3) * 0.085, Math.sin(Math.PI / 2 + i * Math.PI * 2 / 3) * 0.085, 0); }
    cyl(steer, 0.05, 0.05, 0.04, wheelM, 0, 0, 0).rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) { // front seats
      box(root, 0.5, 0.12, 0.5, leather, sx * 0.38, 0.52, 0.05);
      const back = box(root, 0.44, 0.5, 0.1, leather, sx * 0.38, 0.82, -0.24); back.rotation.x = -0.12;
      box(root, 0.2, 0.12, 0.08, leather, sx * 0.38, 1.12, -0.28);
    }
    box(root, 1.42, 0.14, 0.52, leather, 0, 0.52, -0.86);
    const rb = box(root, 1.42, 0.6, 0.12, leather, 0, 0.86, -1.16); rb.rotation.x = -0.15;
    screen = canvasTex(512, 300, () => {});
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.16), new THREE.MeshBasicMaterial({ map: screen.t, toneMapped: false }));
    sc.position.set(0, 1.03, 0.715); sc.rotation.set(-0.15, Math.PI, 0); root.add(sc);
  }
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
  return { root, wheels, steer, screen, tail };
}

// ------------------------------------------------------------------------------------------- scooters
function buildScooter(color: string, scale = 1) {
  const root = new THREE.Group(), g = new THREE.Group(); g.scale.setScalar(scale); root.add(g);
  const body = std(color, { roughness: 0.35, metalness: 0.3 }), black = std('#111', { roughness: 0.6 });
  box(g, 0.17, 0.045, 0.6, body, 0, 0.12, 0); box(g, 0.15, 0.006, 0.5, std('#1a1a1a', { roughness: 1 }), 0, 0.145, -0.02); // deck + grip tape
  box(g, 0.12, 0.01, 0.5, glow(color, 2.5), 0, 0.095, 0); // under-glow strip
  const wheels: THREE.Mesh[] = [];
  for (const z of [0.31, -0.31]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 18).rotateZ(Math.PI / 2), black); w.position.set(0, 0.1, z); g.add(w); wheels.push(w); }
  const stem = cyl(g, 0.018, 0.022, 0.98, body, 0, 0.6, 0.3, 10); stem.rotation.x = -0.12;
  const bar = cyl(g, 0.014, 0.014, 0.5, black, 0, 1.08, 0.24, 8); bar.rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) cyl(g, 0.02, 0.02, 0.1, std('#2b2b2b', { roughness: 0.9 }), sx * 0.22, 1.08, 0.24, 8).rotation.z = Math.PI / 2;
  box(g, 0.06, 0.04, 0.03, glow('#ffffff', 3), 0, 0.98, 0.33); // headlight
  box(g, 0.08, 0.04, 0.02, glow('#ff2a2a', 2), 0, 0.17, -0.31);
  return { root, wheels };
}

// ------------------------------------------------------------------------------------------- small helpers
class Path {
  pts: THREE.Vector3[]; cum = [0]; len = 0;
  constructor(o: THREE.Vector3, p: number[][]) {
    this.pts = p.map(a => new THREE.Vector3(o.x + a[0], o.y + a[1], o.z + a[2]));
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.len = this.cum[this.cum.length - 1];
  }
  at(s: number, out = new THREE.Vector3()) {
    s = THREE.MathUtils.clamp(s, 0, this.len); let i = 1; while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i], k = (s - this.cum[i - 1]) / Math.max(1e-6, this.cum[i] - this.cum[i - 1]);
    out.lerpVectors(a, b, k); const dx = b.x - a.x, dz = b.z - a.z;
    return { pos: out, yaw: Math.abs(dx) + Math.abs(dz) > 1e-4 ? Math.atan2(dx, dz) : null };
  }
}
const ang = (a: number, b: number, k: number) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; };


// ===========================================================================================
export class Outing {
  active = false;
  stage: Stage | null = null;
  private t = 0; private sceneT = 0;
  private car: Car; private traffic: Car[] = [];
  private mom = buildMom(); private girl = buildGirl(); private kitty = buildKitty();
  // Dad and Omar come along on family outings too
  private dad = buildFather(); private bro = new Lifter({ skin: '#c58a5e', hair: 'sheep', beard: 'stubble', top: 'none', topColor: '#222', shorts: '#3b3f47', shoes: '#e8e8e8' });
  private duo = false; private omarCd = 30;
  private withDad = false; private withOmar = false; private xPath: { dad?: Path; omar?: Path } = {}; private xS = { dad: 0, omar: 0 }; private xIn = { dad: false, omar: false };
  private broT = 0; private broPose = 0; private camView = 0; private kitY = 0.58;
  private floorClip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.34)];
  private clipIn(o: THREE.Object3D, on: boolean) { o.traverse(m => { const me = m as THREE.Mesh; if (me.isMesh) (Array.isArray(me.material) ? me.material : [me.material]).forEach(x => (x.clippingPlanes = on ? this.floorClip : null)); }); }
  private withGirl = true; private withKitty = true;
  private hemi = new THREE.HemisphereLight('#8fa6d8', '#26262c', 0);
  private lights: THREE.PointLight[] = [];
  private stars: THREE.Points;
  private hot: Hot[] = [];
  private fadeEl: HTMLElement; private hud: HTMLElement; private hudSpd: HTMLElement; private hudLap: HTMLElement; private pop: HTMLElement; private songBtn: HTMLElement;
  private stairs!: Path; private walk: { mom?: Path; girl?: Path; kitty?: Path } = {}; private ws = { mom: 0, girl: 0, kitty: 0 };
  private seatedIn = { mom: false, girl: false, kitty: false };
  private lines: [number, () => void][] = []; private askCount = 0; private driveLen = 60; private going = false;
  private dest: Dest = 'club'; private from: Stage | null = null; private firstDest: Dest = 'club'; private visited = { club: false, mcd: false };
  // drive-thru
  private mpath!: Path; private mStops: number[] = []; private mq = { phase: 'in' as McPhase, s: 0, v: 0, t: 0 }; private carYaw = 0;
  private order: number[] = MENU.map(() => 0); private orderLog: number[] = []; menuOpen = false; private menuEl!: HTMLElement;
  private payArm!: THREE.Group; private bagArm!: THREE.Group; private girlFood: THREE.Group | null = null; private girlBiteT = 3; private eatT = 0; private askedNext = false; private momBit = false; private girlStole = false;
  // held food / squishies, pocket money
  private held: Held[] = []; private heldI = 0; private biteT = 0; private squishK = 0; private handDown = false; private hand = new THREE.Group(); private eatEl!: HTMLElement; private walEl!: HTMLElement;
  private money = 500; private momCash = 0; private kitFed = 0;
  /** Driving Mom's car alone (no family): the city, the gym, the club and the drive-thru by yourself. */
  solo = false; private city: City; private gym: Gym; private brawl: Brawl; private koMsg = false; private storyPosted = false;
  get modalOpen() { return this.menuOpen || this.lib?.open || (this.gym?.active && this.gym.modal) || (this.sizzler?.active && this.sizzler.modal) || (this.seoudi?.active && this.seoudi.modal); }
  private sizzler!: Sizzler; private seoudi!: Seoudi;
  /** Where you are, for the Controls screen. */
  /** The city drive, for the phone's Maps (null unless you're in it). */
  get cityMap() { return this.active && this.stage === 'city' ? this.city : null; }
  where(): string { if (!this.active) return 'home'; if (this.stage === 'city') return this.city.onFoot ? 'city-foot' : 'city-car'; if (this.stage === 'club' && this.riding) return 'scooter'; return this.stage ?? 'home'; }
  targets(): Target[] { return this.active && (this.stage === 'street' || this.stage === 'city') ? this.brawl.targets() : []; }
  /** In the gym (T there takes the shirt off, so it doesn't open a chat). */
  /** The sky's light outdoors (null indoors and at home): see Sky.envFor. */
  skyLight(r: THREE.WebGLRenderer) { return this.city.sky.envFor(r); }
  get inGym() { return this.active && this.stage === 'gym'; }
  /** Your body in the gym (mirror, sets, photos): it takes your build. */
  get gymMe() { return this.gym?.me; }
  /** Doing something that keeps your hands full (lifting, driving, riding): no chatting. */
  get busy() { return this.active && (this.gym.busy || this.going || !!this.riding || this.stage === 'drive' || this.stage === 'mcd' || (this.stage === 'city' && !this.city.onFoot)); }
  /** Who a passer-by on the street is (talk.ts). */
  folkInfo(id: string) { return this.active ? this.brawl.info(id) : null; }
  /** People out here you can talk to: the crowd at the club, staff in the gym, the market and the restaurant. */
  talkers(): Talker[] {
    if (!this.active) return [];
    if (this.stage === 'gym') return this.gym.talkers();
    if (this.stage === 'seoudi') return this.seoudi.talkers();
    if (this.stage === 'sizzler') return this.sizzler.talkers();
    if (this.stage !== 'club') return [];
    const out: Talker[] = [];
    this.crowd.forEach((c, i) => {
      if (c.mode === 'ride') return; // whizzing past on a scooter
      const pitch = c.kid ? 1.35 : 0.8 + (i % 6) * 0.09;
      const t = personTalker('club-' + i, c.p, crowdPersona(i, c.kid, pitch, c.mode === 'vendor'), c.mode === 'vendor' ? 'selling snacks at your kiosk' : c.mode === 'sit' ? 'sitting on a bench by the track' : c.mode === 'walk' ? 'walking around the track' : 'watching the scooter races');
      if (t) out.push(t);
    });
    return out;
  }
  // the crowd at the club
  private crowd: Crowd[] = []; private shopBoxes: { c: THREE.Vector3; s: THREE.Vector3 }[] = []; private chatCd = 0; private bumpCd = 0;
  // drive
  private tiles: THREE.Group[] = []; private travel = 0; private speed = 0; private oncoming: { car: Car; z: number }[] = []; private leader?: Car;
  private cpMode: 'off' | 'home' | 'playing' | 'missing' = 'off'; private cpT = 0; private songReady: 'unknown' | 'ok' | 'none' = 'unknown';
  /** The music library: one player for every scene, with Mom or alone. */
  readonly lib: MusicLib; private get songEl() { return this.lib.el; }
  // club
  private curve!: THREE.CatmullRomCurve3; private track: THREE.Vector3[] = []; private normals: THREE.Vector3[] = []; private ramp = { p: new THREE.Vector3(), t: new THREE.Vector3(), n: new THREE.Vector3() };
  private mine = buildScooter('#22c55e'); private girlSc = buildScooter('#ff2d95'); private kitSc = buildScooter('#ff9a1f', 0.55);
  private hands: THREE.Mesh[] = []; private riding = false; private v = 0; private lift = 0; private vy = 0; private wasGround = 0; private boost = false; private bellCd = 0; private hitCd = 0; private passCd = 0;
  private lap = { started: false, t0: 0, next: 0, best: 0, count: 0 };
  private ai = { girl: { u: 0.05, v: 0, mode: 'walk' as 'walk' | 'join' | 'ride' | 'sit', lat: -0.6 }, kitty: { u: 0.1, v: 0, mode: 'walk' as 'walk' | 'join' | 'ride' | 'sit', lat: 0.9 } };
  private girlPos = new THREE.Vector3(); private kitPos = new THREE.Vector3(); private girlYaw = 0; private kitYaw = 0; private kitMeowT = 10; private kitHitCd = 0; private skyMode: 'off' | 'out' | 'in' = 'off';
  private motor?: { osc: { frequency: { value: number } }; g: GainNode }; private engine?: { osc: { frequency: { value: number } }; g: GainNode };

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, renderer: THREE.WebGLRenderer) {
    scene.add(this.hemi);
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight('#ffd9a8', 0, 34, 1.4); scene.add(l); this.lights.push(l); }
    // stars that follow you around outside
    const sp = new Float32Array(1400 * 3);
    for (let i = 0; i < 1400; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * 0.45 * Math.PI; sp.set([Math.cos(a) * Math.cos(b) * 95, Math.sin(b) * 95 + 4, Math.sin(a) * Math.cos(b) * 95], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#dfe8ff', size: 0.35, sizeAttenuation: true, fog: false })); this.stars.visible = false; scene.add(this.stars);
    this.car = buildCar(CAR_BLUE, true); scene.add(this.car.root);
    // models: strip Karma's desk chair and brush; she's coming out
    this.girl.root.children.filter(c => (c as THREE.Mesh).isMesh).forEach(c => this.girl.root.remove(c));
    this.girl.root.rotation.set(0, 0, 0); this.girl.tip.parent!.visible = false;
    for (const m of [this.mom.root, this.girl.root, this.kitty.root, this.dad.root, this.bro.root]) scene.add(m);
    renderer.localClippingEnabled = true; // whoever sits in the car is cut off at the car floor (long robes would poke out underneath)
    this.dad.steam.forEach(s => (s.visible = false)); this.dad.root.visible = this.bro.root.visible = false;
    for (const k of Object.keys(this.bro.pump) as (keyof Lifter['pump'])[]) this.bro.pump[k] = 0.55;
    this.buildStairs(); this.buildStreet(); this.buildDrive(); this.buildClub(); this.buildMcd();
    for (const id of ['out-car-back', 'out-car-drive', 'out-scooter', 'out-car-home', 'out-mom', ...SHOPS.map((_, i) => 'out-shop-' + i)]) { const h = { id, box: new THREE.Box3() }; this.hot.push(h); g.hot.push(h); }
    // driving alone: the city, the gym, people on the street
    this.brawl = new Brawl(scene, g, P, A, {
      origin: () => null, ko: () => this.knockedOut(), blocked: (x, z) => this.blocked(x, z, 0.3),
      inCar: () => this.stage === 'city' && !this.city.onFoot,
      myDoor: () => this.stage === 'city' ? this.city.driverDoor() : null,
      dragOut: () => this.city.dragOut(),
      cash: n => { this.money += n; this.updateHud(); },
    });
    this.city = new City(scene, g, P, A, {
      car: this.car,
      enter: (p: Place) => { if (!this.going) this.fade(() => this.setup(p === 'home' ? 'home' : p)); },
      engine: (freq, gain) => { this.startEngine(); if (this.engine) { this.engine.osc.frequency.value = freq; this.engine.g.gain.value = gain; } },
      song: () => ({ state: this.songReady, playing: !this.songEl.paused, t: this.songEl.currentTime, d: isFinite(this.songEl.duration) ? this.songEl.duration : 0, title: this.lib.title, artist: this.lib.artist }),
      songToggle: () => { if (!this.songEl.paused) this.lib.pause(); else void this.lib.play(); },
      songPick: () => this.lib.openLib(),
      popup: (t, big) => this.popup(t, big),
      shirtless: () => this.gym.shirtOff, storyPosted: () => this.storyPosted,
    }, c => buildCar(c, false), this.lights);
    this.city.brawl = this.brawl;
    this.gym = new Gym(scene, g, P, A, renderer, {
      popup: (t, big) => this.popup(t, big),
      leave: () => { if (this.going) return; if (this.solo) this.fade(() => this.setup('city', 'gym')); else this.nextStop('gym'); },
      posted: v => (this.storyPosted = v), ringMom: () => { if (this.solo) this.city.phone.ring('gym'); }, momAlive: () => !!this.g.lady?.alive,
      fam: { mom: this.mom, girl: this.girl, kitty: this.kitty, dad: this.dad, omar: this.bro },
      crew: () => this.solo ? { omar: this.withOmar, mom: false, dad: false, karma: false, kitty: false } : { omar: this.withOmar, mom: true, dad: this.withDad, karma: this.withGirl, kitty: this.withKitty },
    });
    this.sizzler = new Sizzler(scene, g, P, A, {
      leave: () => { if (this.going) return; if (this.solo) this.fade(() => this.setup('city', 'sizzler')); else this.nextStop('sizzler'); },
      popup: (t, big) => this.popup(t, big),
      fam: { mom: this.mom, girl: this.girl, kitty: this.kitty, dad: this.dad, omar: this.bro },
      family: () => !this.solo, omarOnly: () => this.solo && this.withOmar, setDuo: v => (this.duo = v), ...this.famOk(),
    });
    this.seoudi = new Seoudi(scene, g, P, A, {
      leave: () => { if (this.going) return; if (this.solo) this.fade(() => this.setup('city', 'seoudi')); else this.nextStop('seoudi'); },
      popup: (t, big) => this.popup(t, big), family: () => !this.solo, omarOnly: () => this.solo && this.withOmar, setDuo: v => (this.duo = v),
      fam: { mom: this.mom, girl: this.girl, kitty: this.kitty, dad: this.dad, omar: this.bro },
      ...this.famOk(),
    });
    P.camera.add(this.hand); this.hand.position.set(0.13, -0.15, -0.36); this.hand.visible = false;
    // UI
    this.fadeEl = document.createElement('div'); this.fadeEl.className = 'ofade'; document.body.append(this.fadeEl);
    this.hud = document.createElement('div'); this.hud.className = 'ohud hidden';
    this.hud.innerHTML = `<div class="ospd"></div><div class="olap"></div><div class="opop"></div>
      <div class="obtns"><button data-a="bell">🔔 Bell<kbd>B</kbd></button><button data-a="boost">🔥 Boost<kbd>Shift</kbd></button><button data-a="off">Get off<kbd>E</kbd></button><button data-a="home">Leave<kbd>G</kbd></button><button data-a="view">🎥 View<kbd>C</kbd></button><button data-a="song">🎵 Music<kbd>M</kbd></button></div>
      <div class="owal"></div>
      <div class="oeat hidden"><div class="oen"></div><div class="oeb"><button data-e="bite">Bite<kbd>E</kbd></button><button data-e="next">Next<kbd>N</kbd></button><button data-e="kitty">Give the kitty<kbd>C</kbd></button><button data-e="girl">Give Karma<kbd>V</kbd></button><button data-e="away">Hide<kbd>X</kbd></button></div><div class="oek">E bite · N next · C give the kitty · V give Karma · X hide</div></div>`;
    document.body.append(this.hud);
    this.walEl = this.hud.querySelector('.owal')!; this.eatEl = this.hud.querySelector('.oeat')!;
    this.eatEl.querySelectorAll<HTMLButtonElement>('[data-e]').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); const a = b.dataset.e;
      if (a === 'bite') this.bite(); else if (a === 'next') this.nextHeld(); else if (a === 'kitty') this.giveKitty(); else if (a === 'girl') this.giveGirl(); else this.toggleHand();
    }));
    // the drive-thru order screen
    this.menuEl = document.createElement('div'); this.menuEl.className = 'mcd hidden';
    this.menuEl.innerHTML = `<div class="mcard"><div class="mhead"><b>Drive-thru order</b><span>Mom pays. Order for everyone: tap an item to add it · keys 1–0 add · Shift+key removes · Enter orders</span></div>
      <div class="mgrid">${MENU.map((m, i) => `<div class="mi"><button class="madd" data-i="${i}"><span class="ic">${m.icon}</span><span class="nm">${m.name}</span><span class="pr">${m.price} EGP</span><kbd>${(i + 1) % 10}</kbd></button><button class="mminus" data-i="${i}" aria-label="Remove one ${m.name}">−</button><span class="mqty" data-q="${i}"></span></div>`).join('')}</div>
      <div class="mfoot"><div class="mlist"></div><div class="mtot"></div><button class="mclear">Clear</button><button class="morder">Place order</button></div></div>`;
    document.body.append(this.menuEl);
    this.menuEl.querySelectorAll<HTMLButtonElement>('.madd').forEach(b => b.addEventListener('click', () => this.addItem(+b.dataset.i!)));
    this.menuEl.querySelectorAll<HTMLButtonElement>('.mminus').forEach(b => b.addEventListener('click', () => this.removeItem(+b.dataset.i!)));
    this.menuEl.querySelector('.mclear')!.addEventListener('click', () => { this.order.fill(0); this.orderLog = []; this.drawOrder(); });
    this.menuEl.querySelector('.morder')!.addEventListener('click', () => this.placeOrder());
    addEventListener('keydown', e => {
      if (!this.menuOpen) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const n = /^Digit(\d)$/.exec(e.code); if (n) { const i = (+n[1] + 9) % 10; if (e.shiftKey) this.removeItem(i); else this.addItem(i); return; }
      if (e.code === 'Backspace') { const i = this.orderLog.pop(); if (i !== undefined) { this.order[i]--; this.drawOrder(); } }
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') this.placeOrder();
      else if (e.code === 'Escape') { if (this.solo) this.g.ui.say('I am AT the speaker. Pick something.'); else this.say('Mom', 'We are AT the speaker. Just pick something!'); }
    }, { capture: true });
    this.hudSpd = this.hud.querySelector('.ospd')!; this.hudLap = this.hud.querySelector('.olap')!; this.pop = this.hud.querySelector('.opop')!; this.songBtn = this.hud.querySelector('[data-a="song"]')!;
    this.hud.querySelectorAll<HTMLButtonElement>('[data-a]').forEach(b => {
      const a = b.dataset.a;
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (a === 'bell') this.bell(); else if (a === 'boost') this.boost = true; else if (a === 'off') this.interact(''); else if (a === 'home') this.homeAsk(); else if (a === 'song') this.lib.openLib(); else if (a === 'view') this.nextView(); });
      if (a === 'boost') { const up = () => (this.boost = false); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up); }
    });
    addEventListener('keydown', e => {
      if (!this.active || this.g.paused || this.g.ui.open || this.menuOpen) return;
      if (e.code === 'KeyC' && this.stage === 'drive' && !e.repeat) { this.nextView(); return; }
      if (this.held.length && !this.riding) {
        if (e.code === 'Space') { e.preventDefault(); this.bite(); return; }
        if (e.code === 'KeyN') { this.nextHeld(); return; }
        if (e.code === 'KeyC') { this.giveKitty(); return; }
        if (e.code === 'KeyV') { this.giveGirl(); return; }
        if (e.code === 'KeyX') { this.toggleHand(); return; }
      }
      if ((e.code === 'Space' || e.code === 'KeyB') && this.riding) { e.preventDefault(); this.bell(); }
      else if (e.code === 'KeyM' && !e.repeat) this.lib.openLib();
      else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.boost = true;
    });
    addEventListener('keyup', e => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.boost = false; });
    this.lib = new MusicLib(g); void this.lib.refresh();
  }

  // ===================================================================================== building the places
  private buildStairs() {
    const o = S, grp = new THREE.Group(); grp.position.copy(o); this.scene.add(grp);
    const stone = std('#a8a196', { roughness: 0.6 }), wall = std('#d9cfbd', { roughness: 0.95 }), dado = std('#6f8a84', { roughness: 0.9 }), rail = std('#3b2a1c', { roughness: 0.5 });
    const flight = (x0: number, yTop: number, z0: number, sgn: 1 | -1) => { // 10 steps down from z0, 0.15 rise, 0.3 run each
      for (let i = 0; i < 10; i++) box(grp, 1.85, 0.3, 0.3, stone, x0, yTop - 0.15 * (i + 1) - 0.15, z0 + sgn * (0.3 * i + 0.15));
      const r = box(grp, 0.05, 0.05, 3.35, rail, x0 > 0 ? 0.17 : -0.17, yTop - 0.75 + 0.9, -4.5); r.rotation.x = sgn < 0 ? -Math.atan2(1.5, 3) : Math.atan2(1.5, 3);
    };
    for (const top of [6, 3]) {
      flight(1.0, top, -3, -1); flight(-1.0, top - 1.5, -6, 1);
      box(grp, 4.1, 0.2, 1.4, stone, 0, top - 1.5 - 0.1, -6.7); // half landing
      box(grp, 4.1, 0.2, 1.8, stone, 0, top - 0.1, -2.1); // floor landing
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glow('#fff2d0', 3)); bulb.position.set(0, top + 2.5, -2.4); grp.add(bulb);
      // the flat door on the top floor, a neighbour's below (no names, no numbers)
      box(grp, 0.95, 2.1, 0.06, std(top === 6 ? '#5a3a22' : '#4a4038', { roughness: 0.5 }), -1.0, top + 1.05, -1.22);
      box(grp, 0.12, 0.03, 0.05, std('#c9a55a', { metalness: 1, roughness: 0.3 }), -0.65, top + 1.0, -1.18);
    }
    box(grp, 6, 0.1, 7.6, stone, 0, -0.05, -3.7); // ground lobby
    box(grp, 0.2, 9, 6.3, wall, 2.1, 4.5, -4.3); box(grp, 0.2, 9, 6.3, wall, -2.1, 4.5, -4.3); box(grp, 4.4, 9, 0.2, wall, 0, 4.5, -7.5);
    box(grp, 0.2, 1.1, 6.3, dado, 2.0, 0.55, -4.3); box(grp, 0.2, 1.1, 6.3, dado, -2.0, 0.55, -4.3);
    box(grp, 0.2, 8, 3.0, wall, 0, 4, -4.5); // stair core
    box(grp, 4.4, 6.5, 0.2, wall, 0, 4.75 + 1.5, -1.2); // wall above the lobby with the flat doors
    box(grp, 4.4, 0.2, 7.6, wall, 0, 8.6, -3.7); // ceiling
    const lb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glow('#fff2d0', 3)); lb.position.set(0, 2.6, -0.6); grp.add(lb);
    this.stairs = new Path(o, [[-1.0, 6, -1.75], [0.9, 6, -2.5], [1.0, 6, -3.0], [1.0, 4.5, -6.0], [1.0, 4.5, -6.75], [-1.0, 4.5, -6.75], [-1.0, 4.5, -6.0], [-1.0, 3, -3.0], [-0.9, 3, -2.4], [0.9, 3, -2.5], [1.0, 3, -3.0], [1.0, 1.5, -6.0], [1.0, 1.5, -6.75], [-1.0, 1.5, -6.75], [-1.0, 1.5, -6.0], [-1.0, 0, -3.0], [-0.5, 0, -1.4], [0, 0, 0], [0, 0, 1.4]]);
  }

  private buildStreet() {
    const o = S, grp = new THREE.Group(); grp.position.copy(o); this.scene.add(grp);
    const asphalt = std('#24262b', { roughness: 0.95 }), walk = std('#8d8679', { roughness: 0.95 }), curb = std('#c9c3b5');
    box(grp, 60, 0.04, 2.6, walk, 2, -0.02, 1.3); box(grp, 60, 0.04, 8.8, asphalt, 2, -0.03, 7.0); box(grp, 60, 0.04, 2.6, walk, 2, -0.02, 12.7);
    box(grp, 60, 0.1, 0.18, curb, 2, 0.02, 2.6); box(grp, 60, 0.1, 0.18, curb, 2, 0.02, 11.4);
    for (let x = -26; x < 30; x += 4) box(grp, 2, 0.01, 0.14, std('#e6e2d6'), x, 0.005, 7.0); // centre dashes
    // our building: the lobby door gap is the way out
    const fm = new THREE.MeshStandardMaterial({ map: FACADES[1], emissiveMap: FACADES[1], emissive: '#fff', emissiveIntensity: 0.35, roughness: 0.9 });
    box(grp, 11, 18, 0.3, fm, -6.4, 9, -0.15); box(grp, 11, 18, 0.3, fm, 6.4, 9, -0.15); box(grp, 1.8, 15.5, 0.3, fm, 0, 10.25, -0.15);
    box(grp, 2.0, 0.35, 0.6, std('#3a3a3a'), 0, 2.6, 0.2); // little canopy
    building(grp, -18, -6, 13, 12, 22, 3); building(grp, 18, -6, 13, 12, 14, 4);
    for (let i = 0; i < 5; i++) building(grp, -22 + i * 11, 19, 10, 10, 10 + ((i * 7) % 5) * 4, i + 2);
    // street lamps + trees
    for (const x of [-9, 5, 18]) { cyl(grp, 0.07, 0.09, 5.6, std('#3c4046'), x, 2.8, 2.3); box(grp, 0.08, 0.08, 1.6, std('#3c4046'), x, 5.55, 3.0); box(grp, 0.4, 0.12, 0.25, glow('#ffc070', 4), x, 5.45, 3.7); }
    for (const x of [-4, 10, 14]) { cyl(grp, 0.12, 0.16, 2.6, std('#4a3424'), x, 1.3, 1.6); const c = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 10), std('#2f4a2a', { roughness: 1 })); c.position.set(x, 3.4, 1.6); c.scale.set(1, 0.8, 1); grp.add(c); }
    // neighbours' cars
    for (const [x, col] of [[-7, '#e8e8e8'], [12.5, '#8a1c1c'], [21, '#3a3a3a']] as const) { const c = buildCar(col, false); c.root.position.set(o.x + x, 0, o.z + 3.75); c.root.rotation.y = -Math.PI / 2; this.scene.add(c.root); this.traffic.push(c); this.solid(o.x + x - 2.45, o.x + x + 2.45, o.z + 2.85, o.z + 4.65); }
    // walls around the street area
    this.solid(o.x + 0.55, o.x + 5.45, o.z + 2.85, o.z + 4.65, 'car-street'); // Mom's car
    this.solid(o.x - 14, o.x + 26, o.z - 0.3, o.z + 0.15); this.solid(o.x - 14.5, o.x - 13.5, o.z, o.z + 14); this.solid(o.x + 25.5, o.x + 26.5, o.z, o.z + 14); this.solid(o.x - 14, o.x + 26, o.z + 13.2, o.z + 13.6);
  }
  private solid(minX: number, maxX: number, minZ: number, maxZ: number, id = 'wall-out') {
    const c = { minX, maxX, minZ, maxZ, id, enabled: true }; (this.g as unknown as { colliders: typeof c[] }).colliders.push(c); return c;
  }

  private buildDrive() {
    const o = D;
    const asphalt = std('#202226', { roughness: 0.95 }), walk = std('#7f786c'), curb = std('#c9c3b5'), median = std('#3a4a2c', { roughness: 1 });
    const dash = canvasTex(32, 256, c => { c.fillStyle = '#202226'; c.fillRect(0, 0, 32, 256); c.fillStyle = '#e8e4d8'; c.fillRect(12, 0, 8, 128); }).t; dash.wrapT = THREE.RepeatWrapping; dash.repeat.set(1, 4);
    for (let i = 0; i < 5; i++) {
      const t = new THREE.Group(); t.position.set(o.x, 0, o.z + i * 40 - 40); this.scene.add(t); this.tiles.push(t);
      box(t, 3.6, 0.04, 40, asphalt, 0, -0.02, 20); box(t, 3.6, 0.04, 40, asphalt, 4.4, -0.02, 20);
      box(t, 0.12, 0.01, 40, new THREE.MeshStandardMaterial({ map: dash, roughness: 0.9 }), 4.4, 0.002, 20); // oncoming lane centre dashes
      box(t, 0.1, 0.01, 40, std('#e8e4d8'), -1.75, 0.002, 20); // our lane's edge line
      box(t, 0.8, 0.18, 40, median, 2.2, 0.06, 20); box(t, 0.9, 0.2, 40, curb, 2.2, 0.03, 20).scale.set(1, 0.6, 1);
      box(t, 2.4, 0.12, 40, walk, -3.0, 0.03, 20); box(t, 2.4, 0.12, 40, walk, 7.4, 0.03, 20);
      for (const z of [0, 20]) { // median lamps + palms
        cyl(t, 0.07, 0.09, 6.5, std('#3c4046'), 2.2, 3.25, z); for (const sx of [-1, 1]) { box(t, 1.4, 0.07, 0.07, std('#3c4046'), 2.2 + sx * 0.7, 6.4, z); box(t, 0.4, 0.1, 0.22, glow('#ffc070', 4), 2.2 + sx * 1.35, 6.32, z); }
        const palm = new THREE.Group(); palm.position.set(2.2, 0, z + 10); t.add(palm);
        cyl(palm, 0.12, 0.2, 5, std('#6b5236', { roughness: 1 }), 0, 2.5, 0, 8);
        for (let k = 0; k < 7; k++) { const f = box(palm, 0.35, 0.03, 2.2, std('#2f5a2a', { roughness: 1 }), 0, 5, 0); f.geometry.translate(0, 0, 1.1); f.rotation.set(0.5, k / 7 * Math.PI * 2, 0); }
      }
      for (let k = 0; k < 3; k++) { building(t, -9 - (k % 2) * 2, 6 + k * 13, 10, 11, 9 + ((i * 3 + k * 5) % 6) * 3, i + k); building(t, 13.5 + (k % 2) * 2, 6 + k * 13, 10, 11, 8 + ((i * 5 + k * 3) % 6) * 3, i + k + 2); }
      // shop signs glowing at street level
      const sign = canvasTex(256, 64, c => { const n = ['JUICE', 'PHARMACY', 'BAKERY', 'KOSHARY', 'MOBILES', 'SWEETS'][(i * 2) % 6]; c.fillStyle = ['#0d3b66', '#14532d', '#7c2d12', '#581c87'][i % 4]; c.fillRect(0, 0, 256, 64); c.fillStyle = '#fff'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.fillText(n, 128, 46); }).t;
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false })); sm.position.set(-4.0, 3.2, 14); sm.rotation.y = Math.PI / 2; t.add(sm);
    }
    // lane dashes as their own long strip so they scroll with the tiles
    for (let i = 0; i < 3; i++) {
      const c = buildCar(['#d9d9d9', '#b8860b', '#2e5c8a'][i], false); c.root.position.set(o.x + 4.4, 0, o.z + 30 + i * 50); c.root.rotation.y = Math.PI; this.scene.add(c.root); this.oncoming.push({ car: c, z: 30 + i * 50 });
    }
    this.leader = buildCar('#f1f1f1', false); this.leader.root.position.set(o.x, 0, o.z + 22); this.scene.add(this.leader.root);
  }

  private buildClub() {
    const o = C, grp = new THREE.Group(); grp.position.copy(o); this.scene.add(grp);
    const asphalt = std('#2a2c31', { roughness: 0.95 }), turf = std('#1f3a24', { roughness: 1 }), fence = std('#2f6d4a', { roughness: 0.6, metalness: 0.4, transparent: true, opacity: 0.85 });
    box(grp, 46, 0.04, 12, asphalt, 0, -0.02, 14.5); // car park
    for (let x = -18; x <= 18; x += 3) box(grp, 0.1, 0.005, 4.5, std('#e8e4d8'), x, 0.005, 15.5);
    box(grp, 46, 0.04, 42, turf, 0, -0.025, -12.5);
    // the track
    const pts = [[-11, 0], [-15, -10], [-9, -23], [3, -27], [14, -21], [10, -12], [15, -3], [6, 2]].map(([x, z]) => new THREE.Vector3(o.x + x, 0, o.z + z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    this.track = this.curve.getSpacedPoints(240).slice(0, 240);
    this.normals = this.track.map((p, i) => { const q = this.track[(i + 1) % 240], d = q.clone().sub(p).normalize(); return new THREE.Vector3(-d.z, 0, d.x); });
    const tex = canvasTex(64, 256, c => {
      c.fillStyle = '#34363c'; c.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 900; i++) { c.fillStyle = Math.random() < 0.5 ? '#2c2e33' : '#3d4046'; c.fillRect(Math.random() * 64, Math.random() * 256, 1.5, 1.5); }
      c.fillStyle = '#f2efe6'; c.fillRect(2, 0, 3, 256); c.fillRect(59, 0, 3, 256); c.fillRect(30, 0, 4, 120);
    }).t; tex.wrapT = THREE.RepeatWrapping;
    const stripes = canvasTex(8, 64, c => { c.fillStyle = '#d9262c'; c.fillRect(0, 0, 8, 32); c.fillStyle = '#f5f5f5'; c.fillRect(0, 32, 8, 32); }).t; stripes.wrapT = THREE.RepeatWrapping;
    const ribbon = (inner: number, outer: number, y: number, m: THREE.Material, vScale: number) => {
      const pos: number[] = [], uv: number[] = [], idx: number[] = []; let acc = 0;
      for (let i = 0; i <= 240; i++) {
        const p = this.track[i % 240], n = this.normals[i % 240]; if (i) acc += p.distanceTo(this.track[(i - 1) % 240]);
        pos.push(p.x + n.x * inner - o.x, y, p.z + n.z * inner - o.z, p.x + n.x * outer - o.x, y, p.z + n.z * outer - o.z); uv.push(0, acc / vScale, 1, acc / vScale);
        if (i < 240) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gm.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gm.setIndex(idx); gm.computeVertexNormals();
      const me = new THREE.Mesh(gm, m); grp.add(me); return me;
    };
    const tm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide }); ribbon(-2.4, 2.4, 0.01, tm, 8);
    const cm = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.7, side: THREE.DoubleSide }); ribbon(2.4, 2.9, 0.02, cm, 2); ribbon(-2.9, -2.4, 0.02, cm, 2);
    // start / finish chequers
    const chk = canvasTex(64, 16, c => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * 4, y * 4, 4, 4); } }).t;
    const sl = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.8), new THREE.MeshStandardMaterial({ map: chk, roughness: 0.8 })); sl.rotation.x = -Math.PI / 2;
    const t0 = this.track[1].clone().sub(this.track[0]); sl.rotation.z = -Math.atan2(t0.x, t0.z) + Math.PI / 2; sl.position.copy(this.track[0]).sub(o).setY(0.03); grp.add(sl);
    // cones
    const cone = std('#ff6a13', { roughness: 0.5 });
    for (let i = 0; i < 240; i += 12) for (const sd of [-1, 1]) { const p = this.track[i], n = this.normals[i]; const c = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 10), cone); c.position.set(p.x + n.x * sd * 3.2 - o.x, 0.19, p.z + n.z * sd * 3.2 - o.z); grp.add(c); }
    // the jump ramp
    const ri = 100; this.ramp.p.copy(this.track[ri]); this.ramp.t.copy(this.track[ri + 1]).sub(this.track[ri]).normalize(); this.ramp.n.set(-this.ramp.t.z, 0, this.ramp.t.x);
    const rs = new THREE.Shape(); rs.moveTo(0, 0); rs.lineTo(2, 0.35); rs.lineTo(2.1, 0.35); rs.lineTo(2.1, 0); rs.lineTo(0, 0);
    const rg = new THREE.ExtrudeGeometry(rs, { depth: 2.2, bevelEnabled: false }); rg.rotateY(-Math.PI / 2); rg.translate(1.1, 0, 0);
    const rm = new THREE.Mesh(rg, std('#f2c230', { roughness: 0.6 })); rm.position.copy(this.ramp.p).sub(o); rm.rotation.y = Math.atan2(this.ramp.t.x, this.ramp.t.z); grp.add(rm);
    // fence with the gate, entrance arch with the club's sign
    box(grp, 19.5, 1.8, 0.06, fence, -12.25, 0.9, 8.5); box(grp, 19.5, 1.8, 0.06, fence, 12.25, 0.9, 8.5);
    for (const sx of [-1, 1]) cyl(grp, 0.15, 0.15, 4, std('#e8e2d6'), sx * 2.5, 2, 8.5);
    const signT = canvasTex(512, 96, c => { c.fillStyle = '#0b2a4a'; c.fillRect(0, 0, 512, 96); c.fillStyle = '#ffd166'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('MOONLIGHT SPORTS CLUB', 256, 50); c.fillStyle = '#9fe7ff'; c.font = 'bold 24px sans-serif'; c.fillText('E-SCOOTER TRACK  ·  OPEN ALL NIGHT', 256, 84); }).t;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.05), new THREE.MeshBasicMaterial({ map: signT, toneMapped: false, side: THREE.DoubleSide })); sm.position.set(0, 4.3, 8.5); grp.add(sm);
    // rental kiosk + rack
    box(grp, 2.2, 2.5, 1.8, std('#e9e3d3'), 17, 1.25, 5.8); box(grp, 2.4, 0.15, 2.0, std('#d9262c'), 17, 2.58, 5.8);
    const kt = canvasTex(256, 64, c => { c.fillStyle = '#111'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#7CFC00'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('E-SCOOTERS', 128, 42); }).t;
    const km = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.5), new THREE.MeshBasicMaterial({ map: kt, toneMapped: false })); km.position.set(17, 2.1, 4.89); km.rotation.y = Math.PI; grp.add(km);
    box(grp, 3.6, 0.06, 0.06, std('#9aa0a6', { metalness: 1, roughness: 0.3 }), 11.5, 0.6, 7.2);
    // benches, floodlights
    box(grp, 2.2, 0.08, 0.5, std('#7a5230'), -13, 0.45, 5.6); box(grp, 2.2, 0.5, 0.08, std('#7a5230'), -13, 0.7, 5.9);
    for (const [x, z] of [[-19, -29], [19, -29], [19, 6.5], [-19, 6.5]]) { cyl(grp, 0.15, 0.2, 12, std('#5a5f66'), x, 6, z); box(grp, 1.6, 0.6, 0.3, glow('#fffbe8', 4), x, 12, z); this.solid(o.x + x - 0.25, o.x + x + 0.25, o.z + z - 0.25, o.z + z + 0.25); }
    // city all around
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; building(grp, Math.cos(a) * 62, Math.sin(a) * 62 - 8, 14, 14, 14 + (i % 5) * 6, i); }
    // walls and furniture you bump into
    this.solid(o.x - 22, o.x - 2.6, o.z + 8.35, o.z + 8.65, 'fence'); this.solid(o.x + 2.6, o.x + 22, o.z + 8.35, o.z + 8.65, 'fence');
    this.solid(o.x - 23, o.x - 22, o.z - 33, o.z + 21); this.solid(o.x + 22, o.x + 23, o.z - 33, o.z + 21); this.solid(o.x - 23, o.x + 23, o.z - 33, o.z - 32); this.solid(o.x - 23, o.x + 23, o.z + 20.5, o.z + 21.5);
    this.solid(o.x + 15.9, o.x + 18.1, o.z + 4.9, o.z + 6.7); this.solid(o.x - 14.1, o.x - 11.9, o.z + 5.35, o.z + 6.0);
    this.solid(o.x - 7.45, o.x - 2.55, o.z + 12.6, o.z + 14.4, 'car-club');
    for (const sc of [this.mine, this.girlSc, this.kitSc]) this.scene.add(sc.root);
    const skin = std('#c98a5c', { roughness: 0.6 });
    for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin); h.scale.set(1, 0.8, 1.3); h.position.set(sx * 0.21, 1.1, 0.22); h.visible = false; this.mine.root.add(h); this.hands.push(h); }
    // little kiosks along the back of the car park, facing the track
    SHOPS.forEach((shop, i) => {
      const x = shop.kind === 'gacha' ? 19.8 : 3.6 + i * 3.9, z = 18.7;
      const k = buildKiosk(grp, x, z, shop); this.shopBoxes.push({ c: k.front.clone().add(o).setY(1.1), s: k.size });
      this.solid(o.x + x - (shop.kind === 'gacha' ? 0.4 : 1.25), o.x + x + (shop.kind === 'gacha' ? 0.4 : 1.25), o.z + z - (shop.kind === 'gacha' ? 0.35 : 0.8), o.z + z + 0.8);
      if (shop.kind !== 'gacha') this.addPerson('vendor', { at: [x, z + 0.25], yaw: Math.PI, seed: 40 + i });
    });
    // a second bench and a picnic blanket in the infield
    box(grp, 2.2, 0.08, 0.5, std('#7a5230'), -7, 0.45, 5.6); box(grp, 2.2, 0.5, 0.08, std('#7a5230'), -7, 0.7, 5.9); this.solid(o.x - 8.1, o.x - 5.9, o.z + 5.35, o.z + 6.0);
    const blanket = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, c => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#d9262c' : '#f4f1e6'; c.fillRect(x * 8, y * 8, 8, 8); } }).t, roughness: 0.9 }));
    blanket.rotation.x = -Math.PI / 2; blanket.position.set(-1, 0.01, -14); grp.add(blanket);
    // the crowd: riders on the track, people strolling, sitting, watching
    const cols = ['#3b82f6', '#f43f5e', '#facc15', '#a855f7', '#14b8a6', '#f97316', '#e5e7eb'];
    for (let i = 0; i < 7; i++) this.addPerson('ride', { seed: 100 + i, kid: i % 3 === 2, u: i / 7 + 0.07, lat: [-1.5, 1.2, -0.3, 1.7, -1.1, 0.4, -1.8][i], sp: 3.4 + (i * 0.47) % 2.6, color: cols[i] });
    const loops = [
      [[-19, 0, 11.2], [-8.6, 0, 11.2], [-8.6, 0, 17.2], [1.5, 0, 17.0], [1.5, 0, 11.0], [19, 0, 11.0], [19, 0, 16.6], [1.6, 0, 16.6], [1.6, 0, 11.4], [-19, 0, 11.2]],
      [[-20, 0, 7.9], [-3, 0, 7.9], [-0.5, 0, 10.4], [0.5, 0, 7.9], [18, 0, 7.9], [0.5, 0, 8.0], [-0.5, 0, 10.0], [-3, 0, 8.0], [-20, 0, 7.9]],
      [[-7, 0, -12], [-3, 0, -19], [4, 0, -20], [2, 0, -10], [-3, 0, -6], [-7, 0, -12]],
    ];
    for (let i = 0; i < 8; i++) this.addPerson('walk', { seed: 200 + i, kid: i === 3 || i === 6, path: new Path(o, loops[i % 3]), ws: i * 7.3, sp: i === 3 || i === 6 ? 1.9 : 1.05 + (i % 3) * 0.12 });
    for (const [x, z, s] of [[-1.7, -14.3, 300], [-0.3, -13.6, 301], [-0.9, -14.8, 302], [-7.6, 5.55, 303], [-6.4, 5.55, 304]]) this.addPerson('sit', { at: [x, z], yaw: z > 0 ? Math.PI : Math.atan2(-1 - x, -14 - z), seed: s });
    for (const [x, z, s, kid] of [[-18, 7.0, 400, 0], [-17.2, 7.1, 401, 1], [6.5, 7.0, 402, 0], [7.3, 6.9, 403, 0], [0.6, 15.6, 404, 0], [1.3, 16.1, 405, 0]]) this.addPerson('stand', { at: [x, z], yaw: z < 9 ? Math.PI : Math.PI * 0.6, seed: s, kid: !!kid });
  }
  private addPerson(mode: Crowd['mode'], o: { at?: number[]; yaw?: number; seed: number; kid?: boolean; path?: Path; ws?: number; sp?: number; u?: number; lat?: number; color?: string }) {
    const p = buildPerson(o.seed, o.kid); this.scene.add(p.root); p.root.visible = false;
    const c: Crowd = { p, mode, path: o.path, ws: o.ws ?? 0, sp: o.sp ?? 1, u: o.u ?? 0, v: o.sp ?? 0, lat: o.lat ?? 0, phase: o.seed * 1.7, yaw: o.yaw ?? 0, talkCd: 0, cheerT: 0, pos: new THREE.Vector3(), kid: !!o.kid };
    if (o.at) { c.pos.set(C.x + o.at[0], 0, C.z + o.at[1]); p.root.position.copy(c.pos); p.root.rotation.y = c.yaw; }
    if (mode === 'ride') { c.sc = buildScooter(o.color ?? '#3b82f6', o.kid ? 0.8 : 1); this.scene.add(c.sc.root); c.sc.root.visible = false; }
    this.crowd.push(c);
  }
  private crowdShow(on: boolean) { for (const c of this.crowd) { c.p.root.visible = on; if (c.sc) c.sc.root.visible = on; } }
  private updateCrowd(dt: number) {
    const P = this.P, t = this.t; this.chatCd -= dt; this.bumpCd -= dt;
    for (const c of this.crowd) {
      c.talkCd -= dt; c.cheerT -= dt;
      if (c.mode === 'ride' && c.sc) {
        c.u = (c.u + c.v * dt / this.curve.getLength()) % 1;
        const i = Math.floor(c.u * 240) % 240, fr = c.u * 240 - Math.floor(c.u * 240), p0 = this.track[i], p1 = this.track[(i + 1) % 240];
        c.pos.lerpVectors(p0, p1, fr).addScaledVector(this.normals[i], c.lat);
        c.yaw = ang(c.yaw, Math.atan2(p1.x - p0.x, p1.z - p0.z), Math.min(1, dt * 6));
        const h = this.rampHeight(c.pos.x, c.pos.z), deck = c.kid ? 0.11 : 0.14;
        c.sc.root.position.set(c.pos.x, h, c.pos.z); c.sc.root.rotation.set(0, c.yaw, 0); c.sc.wheels.forEach(w => (w.rotation.x += c.v * dt / 0.1));
        c.p.root.position.set(c.pos.x, h + deck, c.pos.z); c.p.root.rotation.set(0, c.yaw, 0); posePerson(c.p, 'ride', t, c.phase);
      } else if (c.mode === 'walk' && c.path) {
        c.ws = (c.ws + c.sp * dt) % c.path.len; const a = c.path.at(c.ws); c.pos.copy(a.pos);
        if (a.yaw !== null) c.yaw = ang(c.yaw, a.yaw, Math.min(1, dt * 6));
        c.p.root.position.copy(c.pos); c.p.root.rotation.y = c.yaw; posePerson(c.p, 'walk', t * (c.kid ? 1.5 : 1), c.phase);
      } else { posePerson(c.p, c.cheerT > 0 ? 'cheer' : c.mode === 'sit' ? 'sit' : 'stand', t, c.phase); if (c.mode === 'sit' && c.pos.z < C.z) { c.p.body.position.y = -0.8; c.p.knees.forEach((k, i) => (k.rotation.x = i ? 0.5 : 0.2)); } } // on the picnic blanket, legs out in front
      // you can't walk through people
      const dx = P.pos.x - c.pos.x, dz = P.pos.z - c.pos.z, d = Math.hypot(dx, dz);
      const near = c.mode === 'ride' ? 0.75 : 0.5;
      if (d < near && d > 1e-3) {
        if (this.riding && Math.abs(this.v) > 2.5 && this.bumpCd <= 0) {
          this.bumpCd = 4; this.v = -this.v * 0.3; this.A.thud(c.pos.clone().setY(0.8), 0.7, 85); this.popup('BONK!');
          this.shout(c, c.kid ? 'HEY! I\'m telling my mama!' : 'HEY! WATCH WHERE YOU\'RE GOING!');
        }
        if (c.mode !== 'ride') { P.pos.x = c.pos.x + dx / d * near; P.pos.z = c.pos.z + dz / d * near; }
      }
      // standing folks cheer when you fly past them (an event, not a habit)
      if ((c.mode === 'stand' || c.mode === 'sit') && this.riding && this.v > 5 && d < 6 && c.cheerT < -8) { c.cheerT = 2.2; if (this.chatCd <= 0) { this.chatCd = 4; this.talk(c, ['WOOO! GO GO GO!', 'Yalla, faster!', 'Look at him go!'][Math.floor(Math.random() * 3)], 0.7); } }
      // a word with whoever you walk up to
      if (!this.riding && d < 2.4 && c.talkCd <= 0 && this.chatCd <= 0 && c.mode !== 'ride' && c.mode !== 'walk') { c.talkCd = 45; this.chatCd = 9; this.talk(c, c.mode === 'vendor' ? VENDOR[Math.floor(Math.random() * VENDOR.length)] : CHAT[Math.floor(Math.random() * CHAT.length)], 0.5); }
    }
  }
  private talk(c: Crowd, line: string, vol: number) { speak(line.toLowerCase(), { who: c.kid ? 'kid' : 'crowd ' + c.phase.toFixed(2), lang: 'en', pitch: c.kid ? 1.6 : 0.9 + (c.phase % 0.6), rate: 1.05, volume: vol }); this.g.ui.say(`${c.kid ? 'A kid' : c.mode === 'vendor' ? 'The seller' : 'Someone'}: "${line}"`); }
  private shout(c: Crowd, line: string) { speak(line.toLowerCase(), { who: c.kid ? 'kid' : 'crowd ' + c.phase.toFixed(2), lang: 'en', pitch: c.kid ? 1.7 : 1.0, rate: 1.3, volume: 1 }); this.g.ui.say(`${c.kid ? 'A kid' : 'Someone'}: "${line}"`); }

  private buildMcd() {
    const o = M, grp = new THREE.Group(); grp.position.copy(o); this.scene.add(grp);
    buildDriveThru(grp);
    // the city around it, a street with parked cars
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; building(grp, Math.cos(a) * 58, Math.sin(a) * 58, 14, 14, 12 + (i % 4) * 7, i + 3); }
    box(grp, 8, 0.03, 90, std('#25272b', { roughness: 0.95 }), 17, 0.0, 0);
    for (let z = -40; z < 40; z += 6) box(grp, 0.15, 0.005, 2.6, std('#e8e4d8'), 17, 0.02, z);
    for (const [x, z, c, y] of [[-0.6, -8.2, '#c9c9c9', Math.PI], [5.0, -8.2, '#8a1c1c', Math.PI], [-6.2, -8.2, '#1f1f22', Math.PI]] as [number, number, string, number][]) { const car = buildCar(c, false); car.root.position.set(o.x + x, 0, o.z + z); car.root.rotation.y = y; this.scene.add(car.root); }
    this.mpath = new Path(o, [[9.5, 0, 34], [9.5, 0, 9.2], [9.5, 0, 1.5], [9.5, 0, -2.5], [9.5, 0, -11.5], [7.6, 0, -14.4], [4.2, 0, -14.6], [2.4, 0, -12.6], [2.2, 0, -8.2]]);
    this.mStops = [this.mpath.cum[1], this.mpath.cum[2], this.mpath.cum[3]];
    this.payArm = buildWindowArm('card'); this.payArm.position.set(o.x + 6.6, 1.32, o.z + 1.5); this.payArm.visible = false; this.scene.add(this.payArm);
    this.bagArm = buildWindowArm('bag'); this.bagArm.position.set(o.x + 6.6, 1.38, o.z - 2.5); this.bagArm.visible = false; this.scene.add(this.bagArm);
  }

  // ===================================================================================== starting, stages, coming home
  offer(fallback: () => void) {
    const lady = this.g.lady;
    const omarOk = !!this.g.omar?.alive, omarOpt = 'Go to the gym with Omar Ayman (I drive Mom\'s car, he rides shotgun)';
    if (!lady || !lady.alive) { this.g.ui.choose('The front door. Mom\'s car keys hang by it. Nobody will drive me anywhere anymore.', ['Take the keys and drive alone', ...(omarOk ? [omarOpt] : []), 'Just check the door'], i => { if (i === 0) this.beginSolo(); else if (i === 1 && omarOk) this.beginSolo(true); else fallback(); }, 15000); return; }
    const fam = ['Mom', ...(this.g.people?.dadAlive ? ['Dad'] : []), ...(this.g.omar?.alive ? ['Omar'] : []), ...(this.g.s.flags['dead-girl'] ? [] : ['Karma'])];
    const who = fam.join(', ') + (this.g.friends?.kittyStatus() === 'baked' ? '' : ' and the kitty');
    const opts = [`Go out with ${who}: Mom drives, you pick the place`, ...(omarOk ? [omarOpt] : []), 'Take Mom\'s car keys and drive alone', 'Just check the door'];
    const acts: (() => void)[] = [() => this.pickFamilyDest(fallback), ...(omarOk ? [() => this.beginSolo(true)] : []), () => this.beginSolo(), fallback];
    this.g.ui.choose('The front door. Mom\'s car keys hang right next to it.', opts, i => (acts[i] ?? fallback)(), 15000);
  }
  private pickFamilyDest(fallback: () => void) {
    const ds: Dest[] = ['club', 'mcd', 'seoudi', 'sizzler', 'gym'];
    const labels = ['The scooter club', 'McDonald\'s drive-thru', 'Seoudi Market (a big family shop)', 'Sizzler steakhouse (family dinner)', 'APEX gym (Omar trains with me, everyone watches)'];
    this.g.ui.choose('Where are we all going?', [...labels, 'Never mind'], i => { if (i >= 0 && i < ds.length) this.begin(ds[i]); else fallback(); }, 15000);
  }
  /** Ok-functions for who sits at the table / shops with you (Sizzler, Seoudi). 'duo' = just Omar and me. */
  private famOk() {
    return {
      momOk: () => !this.duo && (!this.solo || !!this.g.lady?.alive),
      karmaOk: () => !this.duo && (this.solo ? !this.g.s.flags['dead-girl'] : this.withGirl),
      kittyOk: () => !this.duo && (this.solo ? this.g.friends?.kittyStatus() !== 'baked' : this.withKitty),
      dadOk: () => !this.duo && (this.solo ? !!this.g.people?.dadAlive : this.withDad),
      omarOk: () => this.duo || (this.solo ? !!this.g.omar?.alive : this.withOmar),
    };
  }
  /** After a stop with the family: go anywhere else, or home. */
  private nextStop(here: Dest) {
    if (this.going) return;
    const ds = (Object.keys(NEXT) as Dest[]).filter(d => d !== here);
    this.g.ui.choose('Where to next, everyone?', [...ds.map(d => NEXT[d][0]), 'Stay a bit longer'], i => {
      if (i < 0 || i >= ds.length || this.going) return; const d = ds[i];
      this.say('Mom', NEXT[d][1]);
      if (this.withGirl && d !== 'home') setTimeout(() => this.say('Karma', d === 'mcd' ? 'YESSS! Happy Meal!' : d === 'sizzler' ? 'STEAK! The biggest one!' : d === 'gym' ? 'I\'m filming your face when you lift.' : d === 'seoudi' ? 'I\'m pushing the trolley!' : 'ONE MORE LAP!'), 1500);
      else if (this.withGirl) setTimeout(() => this.say('Karma', 'Nooo! ...ugh, fine.'), 1500);
      this.go(d);
    }, 12000);
  }
  beginSolo(omar = false) {
    if (this.active || this.going) return;
    this.solo = true; this.withGirl = false; this.withKitty = false; this.withDad = false; this.withOmar = omar && !!this.g.omar?.alive; this.storyPosted = false;
    if (this.g.friends?.kittyStatus() === 'carried') this.g.friends.drop();
    this.visited = { club: false, mcd: false }; this.money = 500; this.momCash = 0; this.clearHeld(); this.city.phone.reset();
    if (this.withOmar) { this.g.ui.say('Omar is already at the door in his gym shorts, shaker in hand. \"Bro. Gym. Now. You drive, I\'ll do the music.\"'); speak('bro. gym. now. you drive, i\'ll do the music.', { who: 'Omar', lang: 'en', pitch: 0.78, rate: 1.05, volume: 0.8 }); this.fade(() => this.setup('stairs')); return; }
    this.g.ui.say(this.g.lady?.alive ? 'I slide Mom\'s car keys off the hook. Quietly. She\'s asleep under nine blankets. She will never know. (She will call.)' : 'Mom\'s car keys, off the hook. Just me tonight.');
    this.fade(() => this.setup('stairs'));
  }
  begin(dest: Dest = 'club') {
    if (this.active || this.going) return;
    this.solo = false;
    this.withGirl = !this.g.s.flags['dead-girl']; this.withKitty = this.g.friends?.kittyStatus() !== 'baked';
    this.withDad = !!this.g.people?.dadAlive; this.withOmar = !!this.g.omar?.alive;
    if (this.g.friends?.kittyStatus() === 'carried') this.g.friends.drop();
    this.firstDest = dest; this.visited = { club: false, mcd: false }; this.money = 500; this.momCash = 0; this.clearHeld();
    this.say('Mom', dest === 'sizzler' ? 'Sizzler?! A proper dinner out? ...Okay. Everybody wear something NICE. Not the football shirt. Bring the cat, she\'ll cry if we leave her.' : dest === 'gym' ? 'The gym?! At this hour?! ...Fine. Omar trains, I sit and watch, and NOBODY hurts their back. Shoes on, and bring the cat.' : dest === 'seoudi' ? 'Seoudi? Good idea, the fridge is EMPTY. I\'m writing a list. Shoes on, everyone. And bring the cat, she likes the trolley.' : dest === 'club' ? 'Scooters?! At this hour?! ...Fine. FINE. Shoes on, everyone. And bring the cat, she\'ll destroy the flat if we leave her.'
      : 'McDonald\'s?! At THIS hour?! ...Drive-thru. I am NOT getting out of the car in my house clothes. Shoes on, everyone. And bring the cat.');
    this.fade(() => this.setup('stairs'));
  }
  private fade(mid: () => void) {
    this.going = true; this.fadeEl.classList.add('on');
    setTimeout(() => { mid(); setTimeout(() => { this.fadeEl.classList.remove('on'); this.going = false; }, 150); }, 650);
  }
  /** Drive somewhere: the drive scene, then that place. */
  private go(dest: Dest) {
    this.from = this.stage; this.dest = dest;
    this.driveLen = dest === 'home' ? 26 : this.from === 'street' ? (dest === 'club' ? 60 : 42) : 32;
    this.fade(() => this.setup('drive'));
  }
  /** Set a stage up from scratch (also used by tests). */
  setup(st: Stage, at: Place = 'home') {
    const P = this.P;
    if (st !== 'city') this.city.exit(); if (st !== 'gym') this.gym.exit(); if (st !== 'sizzler') this.sizzler.exit(); if (st !== 'seoudi') this.seoudi.exit(); this.brawl.clear();
    this.stage = st; this.sceneT = 0; this.lines = []; this.active = st !== 'home'; this.duo = false;
    // Cairo's live sky outdoors (the street, the club, the drive-thru, the drive) and through the gym's windows
    this.skyMode = st === 'street' || st === 'club' || st === 'mcd' || st === 'drive' ? 'out' : st === 'gym' || st === 'sizzler' || st === 'seoudi' ? 'in' : 'off';
    this.hot.forEach(h => h.box.makeEmpty());
    this.mom.root.visible = !this.solo; this.girl.root.visible = this.withGirl; this.kitty.root.visible = this.withKitty;
    if (this.riding) this.dismount();
    this.extrasSetup(st);
    this.crowdShow(st === 'club'); this.menuClose(); this.payArm.visible = this.bagArm.visible = false;
    if (st === 'home') return this.finish();
    this.scene.fog = new THREE.Fog('#05070c', 22, 100); this.stars.visible = st !== 'stairs' && st !== 'city' && st !== 'gym' && st !== 'sizzler' && st !== 'seoudi'; this.hemi.intensity = st === 'stairs' ? 0.25 : st === 'city' || st === 'gym' || st === 'sizzler' || st === 'seoudi' ? 0 : 0.5;
    if (this.skyMode !== 'off') { this.city.sky.show(true); this.stars.visible = false; }
    this.hud.classList.toggle('hidden', st === 'city' || st === 'gym' || st === 'sizzler' || st === 'seoudi'); this.updateHud();
    P.frozen = false; P.eyeOverride = null; P.lift = 0; P.roll = 0; this.cpMode = 'off';
    if (this.engine) this.engine.g.gain.value = 0;
    if (st === 'city') {
      this.unseatAll(); this.mom.root.visible = this.girl.root.visible = this.kitty.root.visible = false; this.stopSongBtn();
      this.lights.forEach(l => { l.distance = 26; l.color.set('#ffc070'); });
      const ride = this.solo && this.withOmar;
      if (ride) this.omarShotgun();
      const viaPhone = at === 'home' ? this.g.phone?.takeDest() : undefined; /* a place picked on the phone (Maps or a meetup) */
      this.city.enter(at, viaPhone ?? (ride && at === 'home' ? 'gym' : undefined)); this.startEngine();
      if (at === 'home') this.lines.push([2.5, () => this.playSong()]);
      if (ride) { this.omarCd = 40; this.lines.push([1.2, () => this.extraSay('Omar', at === 'home' ? 'APEX is on the map, bro. Seven-star. Put on something with bass.' : at === 'gym' ? 'Good sesh, bro. Where now? Somewhere with protein.' : 'Back in the car. Where to, driver?')]); }
      return;
    }
    if (st === 'sizzler') { this.unseatAll(); this.mom.root.visible = this.girl.root.visible = this.kitty.root.visible = false; this.stopSong(); this.lights.forEach(l => (l.intensity = 0)); this.sizzler.enter(); return; }
    if (st === 'seoudi') { this.unseatAll(); this.mom.root.visible = this.girl.root.visible = this.kitty.root.visible = false; this.stopSong(); this.lights.forEach(l => (l.intensity = 0)); this.seoudi.enter(); return; }
    if (st === 'gym') { this.unseatAll(); this.mom.root.visible = this.girl.root.visible = this.kitty.root.visible = false; this.stopSong(); this.lights.forEach(l => (l.intensity = 0)); this.gym.enter(); return; }
    if (st === 'stairs') {
      this.unseatAll(); P.frozen = true; P.yaw = Math.PI * 0.5 + Math.PI; P.pitch = -0.15;
      this.lights.forEach((l, i) => { l.position.copy(S).add(new THREE.Vector3(0, [7.5, 4.5, 2.4][i], [-3, -5, -1.5][i])); l.intensity = 9; l.distance = 9; l.color.set('#ffe8c0'); });
      this.ws = { mom: 3.4, girl: 2.0, kitty: 4.4 };
      if (this.solo) this.lines.push([1.2, () => this.g.ui.say('The elevator is broken. Again. Top floor, all the way down, jingling Mom\'s keys.')], [4.5, () => this.extraSay('Omar', 'Stairs are the warm-up, bro. Calves first, then chest.')], [9, () => this.extraSay('Omar', 'Did you bring your shaker? I brought two. One is for you.')]);
      else this.lines.push([3.2, () => this.extraSay('Dad', 'Ninety-six steps. I counted them in 1998. Still ninety-six.')], [7.2, () => this.extraSay('Omar', 'Stairs are free cardio. Calves, let\'s go.')], [1.2, () => this.say('Mom', 'The elevator is broken. Again. Of course it is.')], [5, () => this.withGirl && this.say('Karma', 'Mom, why is it ALWAYS broken? We live on the top floor!')], [9, () => this.withKitty && this.A.meow(this.kitty.root.position.clone().setY(0.3))]);
      this.girlStand(); this.momStand();
    }
    if (st === 'street') {
      P.pos.copy(S).add(new THREE.Vector3(0, 0, 1.5)); P.yaw = Math.PI + 0.6; P.pitch = -0.05;
      this.parkCar(S.x + 3, S.z + 3.75, -Math.PI / 2); this.unseatAll();
      this.lights.forEach((l, i) => { l.position.copy(S).add(new THREE.Vector3([-9, 5, 18][i], 5.2, 3.7)); l.intensity = 60; l.distance = 22; l.color.set('#ffc98a'); });
      this.walk = { mom: new Path(S, [[0.2, 0, 1.2], [-0.4, 0, 3.0], [-0.1, 0, 5.1], [2.6, 0, 5.0]]), girl: new Path(S, [[-0.4, 0, 1.1], [1.5, 0, 2.1], [2.6, 0, 2.3]]), kitty: new Path(S, [[0.6, 0, 1.3], [3.9, 0, 2.2]]) };
      this.ws = { mom: 0, girl: 0, kitty: 0 }; this.seatedIn = { mom: false, girl: false, kitty: false };
      this.girlStand(); this.momStand();
      this.brawl.populate(S, [[[-12, 1.3], [24, 1.3]], [[-12, 12.4], [24, 12.4]], [[24, 1.5], [-12, 1.5]]], false, this.solo ? 6 : 4);
      if (this.solo) {
        this.mom.root.visible = false; this.seatedIn = { mom: true, girl: true, kitty: true };
        this.setHot('out-car-drive', new THREE.Vector3(S.x + 3, 0.8, S.z + 3.75), new THREE.Vector3(4.9, 1.6, 1.9));
        this.g.ui.toast('Mom\'s blue car: E to get in the driver\'s seat. People on the street will chat (and fight back if you hit them).');
      } else {
        this.setHot('out-car-back', new THREE.Vector3(S.x + 3, 0.8, S.z + 3.75), new THREE.Vector3(4.9, 1.6, 1.9));
        this.lines.push([1.8, () => this.extraSay('Dad', 'I\'m in the back. Your mother doesn\'t let me drive her car.')], [0.6, () => this.say('Mom', 'The blue one. Don\'t touch the paint, I just washed it.')], [3, () => this.withGirl && this.say('Karma', 'SHOTGUN! I\'m in the front! You\'re in the back with the cat.')]);
        this.g.ui.toast('Get in the back of Mom\'s blue car (E).');
      }
    }
    if (st === 'drive') {
      this.parkCar(D.x, D.z, 0); this.seatAll();
      P.frozen = true; P.pos.set(D.x - 0.05, 0, D.z - 0.72); P.yaw = this.camView === 3 ? Math.PI / 2 : Math.PI; P.pitch = [-0.1, -0.16, -0.38, -0.05][this.camView]; P.eyeOverride = 1.24; this.applyView();
      if (this.dest !== 'home') this.lines.push([9, () => this.extraSay('Dad', 'Your mother drives like she is late for her own wedding. ...I said nothing.')], [16, () => this.extraSay('Omar', 'Bro, move your leg. These seats were not made for quads.')], [30, () => this.extraSay('Dad', 'Turn this song down a little. ...A little more. Good.')]);
      else this.lines.push([9, () => this.extraSay('Omar', 'Good night out. I\'m doing push-ups before bed.')], [18, () => this.extraSay('Dad', 'Everybody straight to sleep. Except me. There is a match.')]);
      this.travel = 0; this.speed = 0; this.askCount = 0; this.cpMode = 'off'; this.cpT = 0; this.drawScreen();
      this.lights[0].position.set(D.x, 1.36, D.z + 0.35); this.lights[0].intensity = 0.35; this.lights[0].distance = 2.2; this.lights[0].color.set('#cfe0ff');
      this.lights[1].intensity = this.lights[2].intensity = 18; this.lights[1].distance = this.lights[2].distance = 26; this.lights[1].color.set('#ffc070'); this.lights[2].color.set('#ffc070');
      this.startEngine();
      const dest = this.dest, fromHome = this.from === 'street';
      if (dest !== 'home') this.lines.push(
        [1.0, () => this.say('Mom', fromHome ? 'Seatbelts. Everyone. Yes, the cat too.' : 'Seatbelts! And if anyone is sticky, don\'t touch the windows.')],
        [3.4, () => { if (this.withGirl) this.say('Karma', this.lib.artist === 'Amr Diab' ? (fromHome ? 'I\'m putting on Amr Diab. Lola El Banat. Don\'t even argue, Mom.' : 'Lola El Banat again. It\'s the law.') : `I'm putting on ${this.lib.title}. Don't even argue, Mom.`); this.cpMode = 'home'; this.cpT = 0; }],
        [6.0, () => this.playSong()],
      );
      if (dest === 'club' && fromHome) this.lines.push(
        [13, () => this.say('Mom', 'Not so loud! My ears!')],
        [19, () => this.withKitty && this.A.meow(this.kitty.root.getWorldPosition(new THREE.Vector3()))],
        [26, () => this.withGirl && this.say('Karma', 'Mom, drive faster. A man on a donkey cart just passed us.')],
        [38, () => this.say('Mom', 'Almost there. Who wants fresh juice after?')],
        [46, () => this.withGirl && this.say('Karma', 'ME! Mango! With the cream on top!')],
      );
      else if (dest === 'club') this.lines.push(
        [12, () => this.say('Mom', 'If anyone throws up on my seats, you are walking home.')],
        [20, () => this.withGirl && this.say('Karma', 'I have burger power now. I am going to DESTROY you on the track.')],
      );
      else if (dest === 'mcd' && fromHome) this.lines.push(
        [12, () => this.say('Mom', 'Not so loud! My ears!')],
        [18, () => this.withGirl && this.say('Karma', 'I want a Happy Meal. For the toy. I am NOT a baby, I just want the toy.')],
        [26, () => this.say('Mom', 'Drive-thru ONLY. I am in my house clothes. Nobody is getting out.')],
        [34, () => this.withGirl && this.say('Karma', 'I can see the M! I CAN SEE THE M!')],
      );
      else if (dest === 'sizzler') this.lines.push(
        [12, () => this.say('Mom', 'Sizzler. Fancy place. Everybody behave. Karma, NO crawling under the table.')],
        [19, () => this.withGirl && this.say('Karma', 'I\'m getting the biggest steak. Bigger than Omar\'s.')],
        [26, () => this.extraSay('Omar', 'Rib eye. Fourteen ounces. Seventy grams of protein, bro.')],
        [33, () => this.extraSay('Dad', 'And who is paying for this? ...I am looking at your mother.')],
      );
      else if (dest === 'gym') this.lines.push(
        [12, () => this.say('Mom', 'A gym. At night. With the whole family. ...What has my life become.')],
        [19, () => this.extraSay('Omar', 'Today we hit everything, bro. And your sister films the PRs.')],
        [26, () => this.withGirl && this.say('Karma', 'Can I lift the pink dumbbells? Can I? CAN I?')],
        [33, () => this.extraSay('Dad', 'In my day the gym was carrying the gas cylinder up five floors.')],
      );
      else if (dest === 'seoudi') this.lines.push(
        [12, () => this.say('Mom', 'The list: rice, oil, eggs, bread, cheese, chicken, dish soap. NOTHING else. ...And maybe dates.')],
        [19, () => this.withGirl && this.say('Karma', 'Can I push the trolley? Please? I\'ll be careful. I\'ll be SO careful.')],
        [26, () => this.extraSay('Omar', 'I\'m getting two kilos of chicken breast. Don\'t judge me.')],
        [33, () => this.say('Mom', 'And NOBODY touches the chocolate aisle.')],
        [38, () => this.withGirl && this.say('Karma', 'I can see the big green sign!')],
      );
      else if (dest === 'mcd') this.lines.push(
        [11, () => this.withGirl && this.say('Karma', 'Racing makes me SO hungry. I could eat the kitty. ...Joking. Kind of.')],
        [19, () => this.say('Mom', 'Drive-thru only. And NOBODY eats in my car. ...Okay, everybody eats in my car. Napkins.')],
        [25, () => this.withGirl && this.say('Karma', 'I can see the M!')],
      );
      else this.lines.push(
        [1.0, () => this.say('Mom', 'Home. Bed. All of you. No arguments.')],
        [3.0, () => { this.cpMode = 'home'; this.cpT = 0; }], [4.5, () => this.playSong()],
        [6, () => this.withGirl && this.say('Karma', 'That was the best night ever. If you tell anyone I said that, you\'re dead.')],
        [14, () => this.withGirl && this.say('Karma', 'zzz... mmh... no, MY scooter... zzz')],
      );
      this.g.ui.toast('E: talk to Mom (or skip the drive) · C: camera view · M: music');
    }
    if (st === 'club') {
      this.stopSong(); this.visited.club = true;
      this.parkCar(C.x - 5, C.z + 13.5, -Math.PI / 2);
      P.pos.set(C.x - 3.6, 0, C.z + 11.7); P.yaw = -0.84; P.pitch = -0.05;
      this.lights.forEach((l, i) => { l.position.copy(C).add(new THREE.Vector3([0, -12, 12][i], 11, [-24, -6, -6][i])); l.intensity = 520; l.distance = 48; l.color.set('#fff6e0'); });
      this.walk = { mom: new Path(C, [[-4.2, 0, 11.6], [-0.6, 0, 9.6], [-0.6, 0, 7.0], [-12.8, 0, 5.15]]), girl: new Path(C, [[-3.2, 0, 11.9], [0.6, 0, 9.6], [0.6, 0, 7.0], [11.5, 0, 6.6]]), kitty: new Path(C, [[-2.8, 0, 11.4], [1.2, 0, 9.4], [1.2, 0, 7.0], [12.5, 0, 6.5]]) };
      this.ws = { mom: 0, girl: 0, kitty: 0 }; this.seatedIn = { mom: false, girl: false, kitty: false };
      this.unseatAll(); this.girlStand(); this.momStand(); this.setGirlFood(null);
      this.ai.girl.mode = 'walk'; this.ai.kitty.mode = 'walk';
      this.placeScooter(this.mine, C.x + 10.5, C.z + 6.5, Math.PI); this.placeScooter(this.girlSc, C.x + 11.5, C.z + 6.5, Math.PI); this.placeScooter(this.kitSc, C.x + 12.5, C.z + 6.5, Math.PI); // facing the track
      this.girlSc.root.visible = this.withGirl; this.kitSc.root.visible = this.withKitty;
      this.lap = { started: false, t0: 0, next: 0, best: this.lap.best, count: 0 };
      this.setHot('out-car-home', new THREE.Vector3(C.x - 5, 0.8, C.z + 13.5), new THREE.Vector3(4.9, 1.6, 1.9));
      this.shopBoxes.forEach((b, i) => this.setHot('out-shop-' + i, b.c, b.s));
      if (this.solo) { this.mom.root.visible = false; this.lines.push([0.8, () => this.g.ui.say(`Just me, a scooter and ${this.money} pounds for the kiosks.`)]); }
      else this.lines.push([6, () => this.extraSay('Dad', 'I will sit here with your mother. Somebody bring me a tea.')], [10, () => this.extraSay('Omar', 'I\'ll stay by the track. The crowd deserves a show.')], [0.8, () => this.say('Mom', 'Go on. Half an hour. I\'m sitting right there on that bench, watching EVERYTHING. Here\'s 500 pounds for the kiosks.')], [3.2, () => this.withGirl && this.say('Karma', 'Race you! Loser washes all sixty paint brushes!')]);
      this.g.ui.toast('Grab the green scooter at the rack (E). Kiosks behind the car park sell food and squishies. G or E at the car: leave.');
    }
    if (st === 'mcd') {
      this.stopSong(); this.visited.mcd = true; this.cpMode = 'off'; this.drawScreen();
      this.seatAll(); const p0 = this.mpath.at(0); this.carYaw = p0.yaw ?? Math.PI; this.parkCar(p0.pos.x, p0.pos.z, this.carYaw);
      P.frozen = true; P.yaw = this.carYaw + Math.PI; P.pitch = -0.08; P.eyeOverride = 1.24; this.seatPlayer();
      this.mq = { phase: 'in', s: 0, v: 3, t: 0 }; this.order.fill(0); this.orderLog = []; this.setGirlFood(null); this.girlStole = true;
      this.hemi.intensity = 0.6;
      const L = this.lights;
      L[0].position.copy(M).add(new THREE.Vector3(8.8, 2.6, 9.2)); L[0].intensity = 14; L[0].distance = 9; L[0].color.set('#fff2d0');
      L[1].position.copy(M).add(new THREE.Vector3(8.0, 2.7, -0.5)); L[1].intensity = 18; L[1].distance = 10; L[1].color.set('#ffe9c2');
      L[2].position.copy(M).add(new THREE.Vector3(3, 6.5, -12)); L[2].intensity = 45; L[2].distance = 24; L[2].color.set('#ffe3b0');
      this.startEngine();
      if (this.solo) { this.mom.root.visible = false; this.g.ui.toast('I roll into the drive-thru. Look around with the mouse (or drag).'); }
      else {
        this.lines.push([0.8, () => this.say('Mom', 'Music OFF. I can\'t hear the speaker over Amr Diab.')], [2.2, () => this.withGirl && this.say('Karma', 'Ugh. FINE.')]);
        this.g.ui.toast('Mom pulls into the drive-thru. Look around with the mouse (or drag).');
      }
    }
  }
  private finish() {
    const P = this.P;
    this.stopSong(); if (this.engine) this.engine.g.gain.value = 0; if (this.motor) this.motor.g.gain.value = 0;
    this.scene.fog = null; this.stars.visible = false; this.hemi.intensity = 0; this.lights.forEach(l => (l.intensity = 0));
    this.hud.classList.add('hidden'); this.active = false; this.stage = null; this.lines = [];
    this.clearHeld(); this.setGirlFood(null);
    P.pos.set(HOME.x, 0, HOME.z); P.yaw = HOME.yaw; P.pitch = -0.05; P.frozen = false; P.eyeOverride = null; P.lift = 0; P.roll = 0;
    this.g.lady?.reset(); this.g.girl?.reset();
    this.city.exit(); this.gym.exit(); this.sizzler.exit(); this.seoudi.exit(); this.brawl.clear(); P.camera.position.set(P.pos.x, 1.6, P.pos.z);
    if (this.koMsg) this.g.ui.say(this.solo ? 'I wake up on the sofa at home with a bag of frozen peas on my face. Somebody drove me back. Mom\'s car keys are on the hook. Nobody is talking about it.' : 'I wake up on the sofa at home with a bag of frozen peas on my face. Mom is NOT happy.');
    else this.g.ui.say(this.solo ? 'Home. I hang Mom\'s car keys back on the hook, exactly where they were. She will never know.' : 'Home again. Mom drags herself back under her nine blankets, Karma stomps to her desk, and the flat smells of night air, petrol and fries.');
    this.koMsg = false; this.solo = false;
  }
  private knockedOut() { if (this.going) return; this.koMsg = true; this.fade(() => this.setup('home')); }
  private stopSongBtn() { this.songBtn.classList.remove('show'); }
  homeAsk() {
    if (!this.active || this.going || this.menuOpen) return;
    if (this.stage === 'city') { this.city.ask(); return; }
    if (this.stage === 'gym') { this.gym.leaveAsk(); return; }
    if (this.stage === 'sizzler') { this.sizzler.leaveAsk(); return; }
    if (this.stage === 'seoudi') { this.seoudi.leaveAsk(); return; }
    if (this.solo && this.stage === 'street') { this.g.ui.choose('Go back upstairs?', ['Yes, back home', 'Not yet'], i => { if (i === 0) this.fade(() => this.setup('home')); }, 12000); return; }
    if (this.solo && this.stage === 'club') { this.g.ui.choose('Leave the sports club?', ['Back to the car', 'Not yet'], i => { if (i === 0) this.fade(() => this.setup('city', 'club')); }, 12000); return; }
    if (this.stage === 'drive') { this.say('Mom', 'We ARE going. Sit still.'); return; }
    if (this.stage === 'mcd') { if (this.mq.phase === 'eat') this.mcdNext(); else if (this.solo) this.g.ui.say('Still in the queue. Patience.'); else this.say('Mom', 'We are IN the queue! Patience!'); return; }
    if (this.stage === 'street') {
      this.g.ui.choose('Go back home?', ['Yes, back upstairs', 'Not yet'], i => { if (i === 0) { this.say('Mom', 'Changed your mind? Fine. Back upstairs. All those stairs. For NOTHING.'); this.fade(() => this.setup('home')); } }, 12000);
      return;
    }
    if (this.stage !== 'club') return;
    this.nextStop('club');
  }
  private toMcd() {
    this.say('Mom', this.visited.mcd ? 'AGAIN?! ...Fine. But I\'m not paying for another Big Tasty.' : 'McDonald\'s?! ...Okay. Drive-thru. Everybody in the car!');
    if (this.withGirl) setTimeout(() => this.say('Karma', 'YESSS! Happy Meal! Happy Meal!'), 1500);
    this.go('mcd');
  }
  private mcdNext() {
    if (this.going) return;
    if (this.solo) { this.g.ui.choose('Full. Where now?', ['Back on the road', 'Stay a bit longer'], i => { if (i === 0) this.fade(() => this.setup('city', 'mcd')); }, 12000); return; }
    this.nextStop('mcd');
  }

  // ===================================================================================== interaction
  prompt(id: string) {
    if (id === 'out-car-back') return 'Get in · the back seat of Mom\'s car';
    if (id === 'out-car-drive') return 'Drive · Mom\'s car (driver\'s seat)';
    if (id === 'city-car') return 'Drive · get back in the car';
    if (id.startsWith('gym-')) return this.gym.prompt(id);
    if (id.startsWith('sz-')) return this.sizzler.prompt(id);
    if (id.startsWith('sd-')) return this.seoudi.prompt(id);
    if (id === 'out-scooter') return 'Ride · electric scooter';
    if (id === 'out-car-home') return this.solo ? 'Drive · back to the car' : 'Leave · home or somewhere else';
    if (id === 'out-mom') return 'Talk · Mom';
    if (id.startsWith('out-shop-')) { const s = SHOPS[+id.slice(9)]; return s ? `Buy · ${s.title.toLowerCase().replace(/(^|\s)\S/g, m => m.toUpperCase())}` : ''; }
    return '';
  }
  interact(id: string) {
    if (this.going || this.menuOpen) return;
    if (this.stage === 'city') { this.city.interact(id); return; }
    if (this.stage === 'gym') { this.gym.interact(id); return; }
    if (this.stage === 'sizzler') { this.sizzler.interact(id); return; }
    if (this.stage === 'seoudi') { this.seoudi.interact(id); return; }
    if (this.riding) { this.dismount(); return; }
    if (id === 'out-car-drive') { this.A.thud(this.car.root.position.clone().setY(0.9), 0.6, 80); this.fade(() => this.setup('city', 'home')); return; }
    if (id.startsWith('out-shop-')) { this.shop(+id.slice(9)); return; }
    if (this.held.length && !id.startsWith('out-')) { this.bite(); return; }
    if (this.stage === 'drive') {
      this.g.ui.choose('In the back seat.', ['Are we there yet?', this.dest === 'home' ? 'Skip to home' : this.dest === 'seoudi' ? 'Skip to Seoudi Market' : this.dest === 'sizzler' ? 'Skip to Sizzler' : this.dest === 'gym' ? 'Skip to the gym' : this.dest === 'mcd' ? 'Skip to McDonald\'s' : 'Skip to the sports club'], i => {
        if (i === 1) { this.arrive(); return; }
        if (i !== 0) return;
        this.askCount++;
        const r = ['Ten more minutes.', 'Ask me ONE more time...', 'YES! FINE! WE\'RE HERE! Happy?!'];
        this.say('Mom', r[Math.min(2, this.askCount - 1)]); if (this.askCount >= 3) setTimeout(() => this.arrive(), 1400);
      }, 10000);
      return;
    }
    if (this.stage === 'mcd') { if (this.mq.phase === 'eat') this.mcdNext(); else if (this.solo) this.g.ui.say('Still in the queue.'); else this.say('Mom', this.mq.phase === 'order' ? 'Hurry up, decide!' : 'Sit still, we\'re nearly at the window.'); return; }
    if (id === 'out-car-back') { this.say('Mom', 'In you get. Mind the cat.'); this.A.thud(this.car.root.position.clone().setY(0.9), 0.6, 80); this.go(this.firstDest); return; }
    if (id === 'out-scooter') { this.mount(); return; }
    if (id === 'out-car-home') { this.homeAsk(); return; }
    if (id === 'out-mom') {
      this.g.ui.choose('Mom is filming everything on her phone.', ['Watch me, Mom!', 'Can I have more pocket money?', 'Can we get McDonald\'s?', 'Let\'s go home, Mom'], i => {
        if (i === 0) this.say('Mom', this.lap.best ? `I saw! ${this.lap.best.toFixed(1)} seconds! I'm sending it to the whole family group.` : 'I\'m watching! I\'m filming! Go, go!');
        else if (i === 1) {
          if (this.momCash < 3) { this.momCash++; this.money += 100; this.A.chime(); this.updateHud(); this.say('Mom', ['Here. A hundred. And I want CHANGE back.', 'ANOTHER hundred?! What are you buying, the whole kiosk?', 'LAST one. The bank of Mom is closing.'][this.momCash - 1]); }
          else this.say('Mom', 'The bank of Mom is CLOSED. Go and ride your scooter.');
        }
        else if (i === 2) this.toMcd();
        else if (i === 3) this.homeAsk();
      }, 10000);
    }
  }
  private arrive() {
    if (this.going) return;
    const d = this.dest; this.fade(() => this.setup(d === 'home' ? 'home' : d));
  }

  // ===================================================================================== kiosks, pocket money, things in your hand
  private shop(i: number) {
    const s = SHOPS[i]; if (!s) return;
    if (s.kind === 'gacha') {
      this.g.ui.choose(`Mystery squishy machine · 30 EGP a turn · I have ${this.money} EGP`, ['Turn the handle (30 EGP)', 'Walk away'], k => {
        if (k !== 0 || !this.pay(30)) return;
        const r = Math.random(), tier = r < 0.08 ? 'LEGENDARY' : r < 0.35 ? 'rare' : 'common';
        const pool = GACHA.filter(q => q.rare === tier), q = pool[Math.floor(Math.random() * pool.length)];
        const at = this.P.camera.position.clone();
        for (let n = 0; n < 6; n++) setTimeout(() => this.A.click(at, 900 + n * 120, 0.25), n * 110);
        setTimeout(() => {
          this.A.tone(null, tier === 'common' ? 660 : 990, 0.15, 0.06, 'square', tier === 'common' ? 880 : 1760);
          this.popup(tier === 'common' ? `${q.name}!` : `★ ${tier.toUpperCase()} ★  ${q.name}!`, true);
          this.addHeld({ name: q.name, kind: 'squishy', color: q.color, variant: q.variant, bites: 0, squish: true });
          if (tier === 'LEGENDARY' && this.withGirl) setTimeout(() => this.say('Karma', `WAIT. Is that a ${q.name.toUpperCase()}?! Those are IMPOSSIBLE to get! TRADE ME!`), 1300);
        }, 750);
      }, 12000);
      return;
    }
    this.g.ui.choose(`${s.title} · I have ${this.money} EGP`, [...s.items.map(it => `${it.name} · ${it.price} EGP`), 'Nothing, thanks'], k => {
      if (k < 0 || k >= s.items.length) return; const it = s.items[k]; if (!this.pay(it.price)) return;
      const seller = this.crowd.find(c => c.mode === 'vendor' && c.pos.distanceTo(this.P.pos) < 4);
      if (seller) this.talk(seller, it.squish ? 'Squeeze it gently! ...Or not. It\'s yours now.' : ['Bil hana wel shefa! Enjoy!', 'Here you go, fresh!', 'Enjoy, my friend!'][Math.floor(Math.random() * 3)], 0.6);
      this.addHeld(it);
    }, 14000);
  }
  private pay(n: number) {
    if (this.money < n) { this.g.ui.say(`Not enough money: it's ${n} EGP and I have ${this.money}. Mom might give me more.`); this.A.tone(null, 220, 0.2, 0.05, 'square'); return false; }
    this.money -= n; this.A.chime(); this.updateHud(); return true;
  }
  private addHeld(it: { name: string; kind: FoodKind; color?: string; variant?: number; bites: number; squish?: boolean }) {
    const model = buildFood(it.kind, it.color, it.variant ?? 0);
    this.held.push({ name: it.name, kind: it.kind, model, left: it.bites, total: Math.max(1, it.bites), squish: !!it.squish });
    this.heldI = this.held.length - 1; this.handDown = false; this.showHeld();
  }
  private clearHeld() { this.held = []; this.heldI = 0; this.showHeld(); }
  private showHeld() {
    this.hand.clear(); const h = this.held[this.heldI];
    if (h) { this.hand.add(h.model); h.model.rotation.set(0.3, -0.5, 0.05); }
    this.hand.visible = !!h && !this.handDown && !this.riding;
    this.eatEl.classList.toggle('hidden', !h || this.riding);
    if (!h) return;
    const sip = h.kind === 'drink' || h.kind === 'juice';
    this.eatEl.querySelector('.oen')!.textContent = `${h.name}${h.squish ? ' · squishy' : ` · ${h.left} ${sip ? 'sip' : 'bite'}${h.left === 1 ? '' : 's'} left`}${this.held.length > 1 ? `   (${this.heldI + 1} of ${this.held.length})` : ''}`;
    const btn = (k: string) => this.eatEl.querySelector<HTMLElement>(`[data-e="${k}"]`)!;
    btn('bite').textContent = this.handDown ? 'Hold it' : h.squish ? 'Squeeze' : sip ? 'Sip' : 'Bite';
    btn('next').style.display = this.held.length > 1 ? '' : 'none';
    const kittyOk = this.withKitty && !h.squish && !['drink', 'juice', 'cone', 'flurry'].includes(h.kind);
    btn('kitty').style.display = kittyOk ? '' : 'none'; btn('girl').style.display = this.withGirl ? '' : 'none';
    btn('away').textContent = this.handDown ? 'Show' : 'Hide';
    this.eatEl.querySelector('.oek')!.textContent = `E or Space ${h.squish ? 'squeeze' : sip ? 'sip' : 'bite'}${this.held.length > 1 ? ' · N next' : ''}${kittyOk ? ' · C give the kitty' : ''}${this.withGirl ? ' · V give Karma' : ''} · X ${this.handDown ? 'show' : 'hide'}`;
  }
  private bite() {
    const h = this.held[this.heldI]; if (!h || this.biteT > 0) return;
    if (this.handDown) { this.handDown = false; this.showHeld(); return; }
    this.biteT = 0.35; const at = this.P.camera.position.clone();
    if (h.squish) { this.squishK = 1; this.A.hum(null, 0.3, 380, 1.5, 0.12, 'lowpass'); this.A.click(at, 700, 0.15); this.popup(['squish!', 'sooo soft...', '*squeeeeze*', 'mmm, slow rise', 'so satisfying'][Math.floor(Math.random() * 5)]); return; }
    h.left--;
    this.g.body?.eat(kcalOf(h.name) / h.total, h.name);
    const k = h.kind;
    if (k === 'drink' || k === 'juice') { this.A.hum(null, 0.55, 1100, 4, 0.1); this.popup('slurrrp'); }
    else if (k === 'fries' || k === 'popcorn' || k === 'nuggets' || k === 'corn') { for (let i = 0; i < 4; i++) setTimeout(() => this.A.click(at, 2500 + Math.random() * 1500, 0.2), i * 55); this.popup('crunch'); }
    else if (k === 'flurry' || k === 'cone') { this.A.tone(null, 330, 0.12, 0.03, 'sine', 260); this.popup('mmm, cold'); }
    else { this.A.thud(at, 0.2, 150); setTimeout(() => this.A.thud(at, 0.15, 130), 160); this.popup(['nom', 'NOM', 'mmm', 'so good'][Math.floor(Math.random() * 4)]); }
    if (h.left <= 0) this.finishItem(h); else this.showHeld();
  }
  private finishItem(h: Held, msg = `${h.name}: all gone!`) {
    this.popup(msg, true); const j = this.held.indexOf(h); if (j >= 0) this.held.splice(j, 1);
    this.heldI = Math.min(this.heldI, Math.max(0, this.held.length - 1)); this.showHeld(); this.checkDone();
  }
  private checkDone() {
    if (this.held.length || this.stage !== 'mcd' || this.mq.phase !== 'eat' || this.askedNext) return;
    this.askedNext = true;
    this.lines.push([this.sceneT + 1.2, () => { if (!this.solo) this.say('Mom', 'Everyone done? Napkins in the bag. ALL of them.'); }], [this.sceneT + 3.4, () => this.mcdNext()]);
  }
  private nextHeld() { if (this.held.length < 2) return; this.heldI = (this.heldI + 1) % this.held.length; this.handDown = false; this.showHeld(); }
  private toggleHand() { if (!this.held.length) return; this.handDown = !this.handDown; this.showHeld(); }
  private giveKitty() {
    const h = this.held[this.heldI]; if (!h || !this.withKitty) return;
    if (h.squish || ['drink', 'juice', 'cone', 'flurry'].includes(h.kind)) { this.g.ui.say('The kitty sniffs it and looks at me like I am stupid.'); return; }
    const kp = this.kitty.root.getWorldPosition(new THREE.Vector3());
    if (this.stage === 'club' && kp.distanceTo(this.P.pos) > 2.5) { this.g.ui.say('The kitty is too busy zooming around on her scooter.'); return; }
    this.A.meow(kp.clone().setY(kp.y + 0.3)); h.left -= 1; this.kitFed = 1.4; this.popup('the kitty gobbles it up!');
    if (h.left <= 0) this.finishItem(h, 'the kitty finished it!'); else this.showHeld();
  }
  private giveGirl() {
    const h = this.held[this.heldI]; if (!h || !this.withGirl) return;
    const inCar = this.stage === 'mcd' || this.stage === 'drive';
    if (h.squish) this.say('Karma', `A ${h.name.toUpperCase()}?! For ME?! ...Okay. You are officially not the worst. Don't tell anyone I said that.`);
    else this.say('Karma', inCar ? 'Mine now. No take-backs.' : 'For me?! ...Thanks. I\'m still beating you next lap.');
    this.A.chime();
    if (inCar) this.setGirlFood(h.kind);
    const j = this.held.indexOf(h); this.held.splice(j, 1); this.heldI = Math.min(this.heldI, Math.max(0, this.held.length - 1)); this.showHeld(); this.checkDone();
  }
  private setGirlFood(kind: FoodKind | null) {
    if (this.girlFood) { this.girlFood.removeFromParent(); this.girlFood = null; }
    if (!kind) return;
    this.girlFood = buildFood(kind, '#ff9ec7'); this.girlFood.position.set(0, -0.3, 0.05); this.girlFood.rotation.x = Math.PI / 2; this.girl.fore[1].add(this.girlFood);
  }

  // ===================================================================================== the drive-thru
  private seatPlayer() { this.car.root.updateMatrixWorld(); const w = this.car.root.localToWorld(this.solo ? new THREE.Vector3(0.38, 0, -0.12) : new THREE.Vector3(-0.05, 0, -0.72)); this.P.pos.set(w.x, 0, w.z); }
  private openMenu() {
    this.menuOpen = true; this.order.fill(0); this.orderLog = []; this.drawOrder();
    this.menuEl.classList.remove('hidden'); document.body.classList.add('squishing');
    if (document.pointerLockElement) document.exitPointerLock();
  }
  private menuClose() { if (!this.menuOpen) return; this.menuOpen = false; this.menuEl.classList.add('hidden'); document.body.classList.remove('squishing'); this.g.ui.onLock(); }
  private addItem(i: number) { if (!MENU[i] || this.order[i] >= 9) return; this.order[i]++; this.orderLog.push(i); this.A.click(this.P.camera.position, 1800, 0.12); this.drawOrder(); }
  private removeItem(i: number) { if (!this.order[i]) return; this.order[i]--; const j = this.orderLog.lastIndexOf(i); if (j >= 0) this.orderLog.splice(j, 1); this.drawOrder(); }
  private orderTotal() { return this.order.reduce((s, q, i) => s + q * MENU[i].price, 0); }
  private orderText() { return this.order.map((q, i) => (q ? `${q} ${MENU[i].name}` : '')).filter(Boolean).join(', '); }
  private drawOrder() {
    this.menuEl.querySelectorAll<HTMLElement>('[data-q]').forEach(e => { const q = this.order[+e.dataset.q!]; e.textContent = q ? '×' + q : ''; e.parentElement!.classList.toggle('on', q > 0); });
    this.menuEl.querySelector('.mlist')!.textContent = this.orderText() || 'Nothing yet. (Karma wants a Happy Meal.)';
    this.menuEl.querySelector('.mtot')!.textContent = `${this.orderTotal()} EGP`;
  }
  private placeOrder() {
    const total = this.orderTotal();
    if (!total) { if (this.solo) this.g.ui.say('I have to order SOMETHING. The cashier is staring.'); else this.say('Mom', 'You have to order SOMETHING. We are not here for the view.'); return; }
    this.menuClose();
    const text = this.orderText(), spk = M.clone().add(new THREE.Vector3(7.95, 1.25, 7.6));
    this.A.hum(spk, 0.3, 2300, 2, 0.06);
    speak(`${text}. that's ${total} pounds. please drive to the first window.`.toLowerCase(), { who: 'drive-thru speaker', lang: 'en', pitch: 0.95, rate: 1.15, volume: 0.85 });
    this.g.ui.say(`Speaker: "${text}. That's ${total} pounds. Please drive to the first window."`);
    const happy = this.order[MENU.findIndex(m => m.id === 'happy')] > 0;
    if (this.withGirl) this.lines.push([this.sceneT + 5, () => this.say('Karma', happy ? 'HAPPY MEAL! I hope the toy is the blue one.' : 'No Happy Meal?! I asked for ONE thing! ...Fine. I\'m eating YOUR fries.')]);
    this.girlStole = happy || !this.withGirl;
    this.lines.push([this.sceneT + 7.5, () => { if (this.mq.phase === 'order') { this.mq.phase = 'toPay'; this.mq.t = 0; } }]);
  }
  private mArrive(ph: McPhase) {
    const T = this.sceneT, spk = M.clone().add(new THREE.Vector3(7.95, 1.25, 7.6));
    const crew = (line: string, who = 'Crew') => { speak(line.toLowerCase(), { who, lang: 'en', pitch: 1.15, rate: 1.1, volume: 0.8 }); this.g.ui.say(`${who}: "${line}"`); };
    if (ph === 'order') this.lines.push(
      [T + 0.6, () => { this.A.hum(spk, 0.3, 2300, 2, 0.06); crew('Welcome to McDonald\'s! Can I take your order?', 'Speaker'); }],
      [T + 2.6, () => this.withGirl && this.say('Karma', 'HAPPY MEAL! With the toy! I\'m not a baby, I just want the toy.')],
      [T + 4.6, () => { if (this.solo) this.g.ui.say(`My order. My rules. I have ${this.money} pounds.`); else this.say('Mom', 'Nothing for me, I\'ll just eat from everyone else\'s. You order. Quickly.'); this.openMenu(); }],
    );
    if (ph === 'pay') {
      const total = this.orderTotal();
      this.lines.push(
        [T + 0.8, () => crew(`Hi! That's ${total} pounds, please.`, 'Cashier')],
        [T + 2.4, () => { if (!this.solo) { this.say('Mom', total > 600 ? `${total} pounds?! Are we feeding the whole building?! ...Here.` : total < 150 ? 'That\'s it? What a cheap date. Here.' : `${total} pounds. For BURGERS. ...Here, card.`); return; } if (this.money >= total) { this.money -= total; this.g.ui.say(`I tap my card. ${this.money} pounds left.`); } else { this.money = 0; this.g.ui.say('My card is short... I hand over every note I have and the cashier lets the rest go. Legend.'); } this.updateHud(); }],
        [T + 3.8, () => this.A.tone(null, 2400, 0.15, 0.06, 'square')],
        [T + 4.6, () => crew('Thank you! Next window, please.', 'Cashier')],
      );
    }
    if (ph === 'pick') this.lines.push(
      [T + 0.7, () => crew('Here you go! Enjoy your meal!')],
      [T + 1.5, () => this.withGirl && this.say('Karma', 'GIVE IT! GIVE IT! GIVE IT!')],
      [T + 3.0, () => {
        this.A.thud(this.car.root.position.clone().setY(1), 0.3, 200);
        const hi = MENU.findIndex(m => m.id === 'happy');
        if (this.withGirl) { if (this.order[hi] > 0) { this.order[hi]--; this.setGirlFood('happy'); } else this.setGirlFood(null); }
      }],
    );
    if (ph === 'eat') {
      this.eatT = 0; this.askedNext = false; this.momBit = false; this.girlBiteT = 2;
      this.order.forEach((q, i) => { for (let k = 0; k < q; k++) this.addHeld(MENU[i]); });
      this.heldI = 0; this.showHeld();
      if (this.solo) this.g.ui.say('Parked. Engine off. Just me, the food, and Mom\'s spotless seats. Careful.'); else this.say('Mom', 'Napkins! EVERYONE gets a napkin! Not ONE crumb in my car!');
      this.g.ui.toast('E or Space: bite · N: next · C: feed the kitty · V: give Karma · G: where next');
      this.checkDone();
    }
  }
  private updateMcd(dt: number) {
    const q = this.mq, P = this.P; q.t += dt;
    const driveTo = (target: number, next: McPhase) => {
      const left = target - q.s, want = Math.min(4.2, Math.max(0.35, left * 1.1));
      q.v += (want - q.v) * Math.min(1, dt * 2); q.s = Math.min(target, q.s + q.v * dt);
      if (target - q.s < 0.03) { q.s = target; q.v = 0; q.phase = next; q.t = 0; this.mArrive(next); }
    };
    if (q.phase === 'in') driveTo(this.mStops[0], 'order');
    else if (q.phase === 'toPay') driveTo(this.mStops[1], 'pay');
    else if (q.phase === 'toPick') driveTo(this.mStops[2], 'pick');
    else if (q.phase === 'toPark') driveTo(this.mpath.len, 'eat');
    else if (q.phase === 'pay' && q.t > 6.2) { q.phase = 'toPick'; q.t = 0; }
    else if (q.phase === 'pick' && q.t > 4.8) { q.phase = 'toPark'; q.t = 0; }
    // the car follows the lane; you turn with it
    const a = this.mpath.at(q.s), prev = this.carYaw;
    if (a.yaw !== null) this.carYaw = ang(this.carYaw, a.yaw, Math.min(1, dt * 3.2));
    this.car.root.position.set(a.pos.x, 0, a.pos.z); this.car.root.rotation.set(0, this.carYaw, 0);
    P.yaw += this.carYaw - prev; this.seatPlayer(); P.eyeOverride = 1.24;
    this.car.wheels.forEach(w => (w.rotation.x += q.v * dt / 0.33)); this.car.steer.rotation.z = THREE.MathUtils.clamp((this.carYaw - prev) / Math.max(dt, 1e-3), -1, 1) * 1.6;
    if (this.engine) { this.engine.osc.frequency.value = 36 + q.v * 4; this.engine.g.gain.value = 0.004 + q.v * 0.007; }
    // the windows: the card machine, then the bag
    this.payArm.visible = q.phase === 'pay' && q.t > 0.4 && q.t < 5.8; this.payArm.position.x = M.x + 6.6 + Math.min(1, (q.t - 0.4) / 0.6) * 0.62;
    const bt = q.phase === 'pick' ? q.t : -1; this.bagArm.visible = bt > 0.3 && bt < 3.0;
    this.bagArm.position.x = M.x + 6.6 + Math.min(1, (bt - 0.3) / 0.6) * 0.62 + Math.max(0, Math.min(1, (bt - 2.1) / 0.7)) * 0.75;
    // Mom reaches out of her window to pay and to grab the bag
    if (this.solo) this.car.steer.rotation.z *= 0.5;
    const m = this.mom, reach = (q.phase === 'pay' && q.t > 2.2 && q.t < 4.6) || (q.phase === 'pick' && q.t > 1.6 && q.t < 3.0);
    const target = reach ? new THREE.Euler(-0.5, 0, 1.35) : new THREE.Euler(-1.3, 0, 0.2);
    m.arms[0].rotation.x += (target.x - m.arms[0].rotation.x) * Math.min(1, dt * 6); m.arms[0].rotation.z += (target.z - m.arms[0].rotation.z) * Math.min(1, dt * 6);
    m.head.rotation.y = reach || q.phase === 'order' ? 0.9 : q.phase === 'eat' ? Math.sin(this.t * 0.4) * 0.4 : 0;
    // Karma: grabby hands, then munching
    const G = this.girl, R = G.arms[1];
    if (q.phase === 'eat' && this.girlFood) {
      this.girlBiteT -= dt; const up = this.girlBiteT < 0.7;
      R.rotation.set(up ? -1.75 : -0.7, 0, up ? -0.25 : 0.05); G.fore[1].rotation.x = up ? -1.5 : -0.9;
      if (this.girlBiteT <= 0) { this.girlBiteT = 2.8 + Math.random() * 2; this.A.thud(G.root.getWorldPosition(new THREE.Vector3()).setY(1.1), 0.06, 170); }
    } else { R.rotation.set(-0.4, 0, 0.05); G.fore[1].rotation.x = -0.9; }
    G.head.rotation.set(-0.05, q.phase === 'pick' ? 0.7 : q.phase === 'eat' ? 2.2 + Math.sin(this.t * 0.6) * 0.3 : 0, 0); // turns round to watch you eat
    this.kittyPose(0, 0); if (this.kitFed > 0) { this.kitFed -= dt; this.kitty.head.rotation.x = Math.sin(this.t * 22) * 0.3; } else this.kitty.head.rotation.x = 0;
    if (q.phase !== 'eat') return;
    this.eatT += dt;
    if (!this.girlStole && this.eatT > 7) { // no Happy Meal for her: the Happy Meal tax
      this.girlStole = true; const f = this.held.find(h => h.kind === 'fries') ?? this.held.find(h => !h.squish);
      if (f) { f.left -= 2; this.setGirlFood(f.kind); this.say('Karma', 'Mine now. That\'s the no-Happy-Meal tax.'); this.popup('Karma stole some!'); if (f.left <= 0) this.finishItem(f, 'Karma ate the rest!'); else this.showHeld(); }
    }
    if (!this.momBit && !this.solo && this.eatT > 14 && this.held.length) {
      this.momBit = true; const h = this.held[this.heldI];
      if (!h.squish) { h.left -= 1; this.say('Mom', 'Mmm. Just ONE bite. Mothers don\'t count.'); this.popup('Mom took a bite!'); if (h.left <= 0) this.finishItem(h, 'Mom finished it!'); else this.showHeld(); }
    }
    if (this.withKitty && Math.floor(this.eatT / 10) !== Math.floor((this.eatT - dt) / 10)) this.A.meow(this.kitty.root.getWorldPosition(new THREE.Vector3()).setY(1)); // begging
  }
  private updateHand(dt: number) {
    const h = this.held[this.heldI]; if (!h) return;
    this.biteT = Math.max(0, this.biteT - dt); this.squishK = Math.max(0, this.squishK - dt * 2.5);
    const k = this.biteT > 0 ? Math.sin((1 - this.biteT / 0.35) * Math.PI) : 0;
    this.hand.position.set(0.13 - k * 0.1, -0.15 + k * 0.08, -0.36 + k * 0.16);
    const base = h.squish ? 1 : 0.45 + 0.55 * Math.max(0, h.left) / h.total, sq = h.squish ? this.squishK : 0;
    h.model.scale.set(base * (1 + sq * 0.35), base * (1 - sq * 0.5), base * (1 + sq * 0.35));
    this.hand.visible = !this.handDown && !this.riding;
  }
  private say(who: string, line: string) {
    const v = who === 'Mom' ? { pitch: 1.45, rate: 1.1 } : { pitch: 1.65, rate: 1.2 };
    speak(line.toLowerCase(), { who, lang: 'en', ...v, volume: 0.8 }); this.g.ui.say(`${who}: "${line}"`);
  }
  private yell(who: 'Mom' | 'Karma', line: string, at: THREE.Vector3) {
    this.A.ladyScream(at.clone().setY(1.4), 1.0, who === 'Mom' ? 1 : 1.25);
    speak(line.toLowerCase(), { who, lang: 'en', pitch: who === 'Mom' ? 1.8 : 1.6, rate: 1.35, volume: 1 }); this.g.ui.say(`${who}: "${line}"`);
  }
  private setHot(id: string, c: THREE.Vector3, size: THREE.Vector3) { this.hot.find(h => h.id === id)!.box.setFromCenterAndSize(c, size); }

  // ===================================================================================== characters
  private momStand() { const m = this.mom; m.body.position.y = 0; m.feet.forEach(f => (f.visible = true)); m.arms.forEach((a, i) => a.rotation.set(-1.1, 0, -(i ? 1 : -1) * 0.9)); }
  private girlStand() { const m = this.girl; m.seated.forEach(x => (x.visible = false)); m.legs.forEach(l => { l.visible = true; l.rotation.x = 0; }); m.body.position.set(0, 0.84, 0); m.body.rotation.set(0, 0, 0); this.girl.root.scale.setScalar(1); }
  private girlSit() { const m = this.girl; m.seated.forEach(x => (x.visible = true)); m.legs.forEach(l => (l.visible = false)); m.body.position.set(0, 0.52, 0); m.body.rotation.set(0, 0, 0); }
  private dadStand() { const d = this.dad; d.body.position.y = 0; d.arms.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * 0.12)); }
  private dadSit(y = -0.48) { const d = this.dad; d.body.position.y = y; d.arms.forEach((a, i) => a.rotation.set(-0.9, 0, (i ? 1 : -1) * 0.1)); }
  private broSit(): Joints { return { sh: [-0.4, 0, -0.2], el: [-1.0, 0, 0], shL: [-0.4, 0, 0.2], elL: [-1.0, 0, 0], hip: [-1.5, -1.5], knee: [1.5, 1.5], head: [0.05, 0, 0] }; }
  private broWalk(s: number): Joints { return { sh: [s * 0.5, 0, -0.14], el: [-0.3, 0, 0], shL: [-s * 0.5, 0, 0.14], elL: [-0.3, 0, 0], hip: [s * 0.45, -s * 0.45], knee: [Math.max(0, -s) * 0.6, Math.max(0, s) * 0.6] }; }
  /** Dad and Omar, wherever the family is right now. */
  private extrasSetup(st: Stage) {
    if (this.bro.root.parent === this.car.root) { this.scene.attach(this.bro.root); this.clipIn(this.bro.root, false); this.bro.root.rotation.set(0, 0, 0); } // out of the passenger seat
    this.dad.root.visible = this.withDad; this.bro.root.visible = this.withOmar; this.bro.root.scale.setScalar(1); this.bro.showTag(false);
    this.xPath = {}; this.xS = { dad: 0, omar: 0 }; this.xIn = { dad: false, omar: false };
    if (st === 'stairs') { this.dadStand(); }
    else if (st === 'street') {
      this.dadStand();
      this.xPath = { dad: new Path(S, [[0.9, 0, 0.9], [1.8, 0, 2.9], [3.6, 0, 2.3]]), omar: new Path(S, [[-0.9, 0, 1.6], [0.4, 0, 3.6], [1.6, 0, 5.1]]) };
    } else if (st === 'club') {
      // Dad sits on the bench next to Mom; Omar stands by the track and flexes for the crowd
      this.dad.root.position.set(C.x - 12.0, 0.05, C.z + 5.5); this.dad.root.rotation.set(0, Math.PI, 0); this.dadSit();
      this.bro.root.position.set(C.x - 10.6, 0, C.z + 5.3); this.bro.root.rotation.set(0, Math.PI, 0); this.broT = 0;
    } else if (st !== 'drive' && st !== 'mcd') { this.dad.root.visible = this.bro.root.visible = false; }
  }
  private extrasUpdate(dt: number) {
    const t = this.t;
    if (this.stage === 'street') {
      for (const who of ['dad', 'omar'] as const) {
        const path = this.xPath[who], r = who === 'dad' ? this.dad.root : this.bro.root; if (!path || this.xIn[who] || !r.visible) continue;
        this.xS[who] += dt * (who === 'dad' ? 1.05 : 1.3); const a = path.at(this.xS[who]); r.position.copy(a.pos); if (a.yaw !== null) r.rotation.y = ang(r.rotation.y, a.yaw, Math.min(1, dt * 8));
        const moving = this.xS[who] < path.len;
        if (who === 'dad') this.dad.root.position.y = moving ? Math.abs(Math.sin(t * 7)) * 0.03 : 0;
        else { this.bro.target = this.broWalk(moving ? Math.sin(t * 7) : 0); this.bro.update(dt, 10); }
        if (!moving) { this.xIn[who] = true; r.visible = false; this.A.thud(this.car.root.position.clone().setY(0.9), 0.4, who === 'dad' ? 75 : 85); }
      }
    } else if (this.stage === 'drive' || this.stage === 'mcd') {
      if (this.withOmar) { this.bro.target = { ...this.broSit(), head: [0.05, Math.sin(t * 0.5) * 0.3 + (this.cpMode === 'playing' ? Math.sin(t * 4.2) * 0.15 : 0), 0] }; this.bro.update(dt, 8); }
      if (this.withDad) { this.dad.head.rotation.y = Math.sin(t * 0.27 + 1) * 0.35; }
    } else if (this.stage === 'city' && this.solo && this.withOmar) {
      this.bro.target = { ...this.broSit(), head: [0.05, Math.sin(t * 0.45) * 0.35 + (!this.songEl.paused ? Math.sin(t * 4.2) * 0.12 : 0), 0] }; this.bro.update(dt, 8);
      this.omarCd -= dt;
      if (this.omarCd <= 0) { this.omarCd = 45 + Math.random() * 30; const l = ['Bro, indicators exist. Use them.', 'This song is a PR song. Turn it up.', 'Your mom just texted me: drive slowly. How does she KNOW?', 'Left here. ...Your other left, bro.', 'After the gym: chicken breast and rice. Non-negotiable.', 'Did you see that guy\'s traps at the light? Unreal.']; this.extraSay('Omar', l[Math.floor(Math.random() * l.length)]); }
    } else if (this.stage === 'club') {
      if (this.withOmar) {
        this.broT -= dt; if (this.broT <= 0) { this.broT = 3 + Math.random() * 2; this.broPose = Math.floor(Math.random() * FLEX_POSE.length); }
        this.bro.target = FLEX_POSE[this.broPose]; this.bro.face(true); this.bro.update(dt, 8);
      }
      if (this.withDad) { this.dad.head.rotation.y = Math.sin(t * 0.4) * 0.5; }
    }
  }
  private extraSay(who: 'Dad' | 'Omar', line: string) {
    if (who === 'Dad' ? !this.withDad : !this.withOmar) return;
    speak(line.toLowerCase(), { who, lang: 'en', pitch: who === 'Dad' ? 0.6 : 0.78, rate: 1.02, volume: 0.8 }); this.g.ui.say(`${who}: "${line}"`);
  }
  // ---- the family car's camera: back seat, chase, high, side
  private nextView() {
    if (this.stage !== 'drive') return;
    this.camView = (this.camView + 1) % 4;
    this.g.ui.toast(['Back seat view', 'Chase view: behind the car', 'High view', 'Side view'][this.camView]);
    const P = this.P; P.yaw = this.camView === 3 ? Math.PI / 2 : Math.PI; P.pitch = [-0.1, -0.16, -0.38, -0.05][this.camView];
  }
  private applyView() {
    const P = this.P, bob = this.car.root.position.y;
    if (this.camView === 0) { P.pos.set(D.x - 0.05, 0, D.z - 0.72); P.eyeOverride = 1.24 + bob; }
    else if (this.camView === 1) { P.pos.set(D.x, 0, D.z - 6.8); P.eyeOverride = 2.3; }
    else if (this.camView === 2) { P.pos.set(D.x, 0, D.z - 10.5); P.eyeOverride = 5.6; }
    else { P.pos.set(D.x + 4.6, 0, D.z + 0.3); P.eyeOverride = 1.25; }
  }
  private parkCar(x: number, z: number, yaw: number) { this.car.root.position.set(x, 0, z); this.car.root.rotation.set(0, yaw, 0); }
  private seatAll() {
    const car = this.car.root, m = this.mom;
    car.add(m.root); m.root.position.set(0.38, 0.5, 0.05); m.root.rotation.set(0, 0, 0); m.body.position.y = -0.8; m.feet.forEach(f => (f.visible = false));
    m.arms.forEach((a, i) => a.rotation.set(-1.3, 0, (i ? -1 : 1) * 0.2));
    car.add(this.girl.root); this.girl.root.position.set(-0.38, 0.1, 0.05); this.girl.root.rotation.set(0, 0, 0); this.girl.root.scale.setScalar(0.92); this.girlSit();
    car.add(this.kitty.root);
    if (this.withDad || this.withOmar) { this.kitty.root.position.set(0.05, 0.96, 0.78); this.kitty.root.rotation.set(0, Math.PI, 0); this.kitY = 0.96; } // loafing on the dashboard, facing everyone (the back seat is full)
    else { this.kitty.root.position.set(0.42, 0.58, -0.86); this.kitty.root.rotation.set(0, Math.PI * 0.85, 0); this.kitY = 0.58; }
    if (this.withOmar) { car.add(this.bro.root); this.bro.root.position.set(0.46, -0.3, -0.78); this.bro.root.rotation.set(0, 0, 0); this.bro.root.scale.setScalar(0.9); this.bro.target = this.broSit(); this.bro.update(1, 30); }
    if (this.withDad) { car.add(this.dad.root); this.dad.root.position.set(-0.5, 0.5, -0.78); this.dad.root.rotation.set(0, 0, 0); this.dadSit(-0.88); }
    this.dad.root.visible = this.withDad; this.bro.root.visible = this.withOmar; this.xIn = { dad: true, omar: true };
    this.girl.root.position.y = 0.05;
    for (const r of [this.mom.root, this.girl.root, this.dad.root, this.bro.root]) this.clipIn(r, true);
    this.seatedIn = { mom: true, girl: true, kitty: true };
  }
  /** Omar in the passenger seat of Mom's car while I drive (the city). */
  private omarShotgun() {
    const r = this.bro.root; this.car.root.add(r); r.visible = true; r.position.set(-0.4, -0.18, -0.2); r.rotation.set(0, 0, 0); r.scale.setScalar(0.9);
    this.bro.showTag(false); this.bro.target = this.broSit(); this.bro.update(1, 30); this.clipIn(r, true);
  }
  private unseatAll() { for (const r of [this.mom.root, this.girl.root, this.kitty.root, this.dad.root, this.bro.root]) { this.scene.attach(r); r.rotation.set(0, 0, 0); } this.dadStand(); this.xIn = { dad: false, omar: false }; for (const r of [this.mom.root, this.girl.root, this.dad.root, this.bro.root]) this.clipIn(r, false); this.girl.root.scale.setScalar(1); this.seatedIn = { mom: false, girl: false, kitty: false }; }
  private animWalkers(dt: number, speed: number) {
    const t = this.t;
    const step = (who: 'mom' | 'girl' | 'kitty', path: Path | undefined, sp: number): boolean => {
      if (!path || this.seatedIn[who]) return false;
      const before = this.ws[who]; this.ws[who] = Math.min(path.len, before + sp * dt);
      const r = who === 'mom' ? this.mom.root : who === 'girl' ? this.girl.root : this.kitty.root;
      const { pos, yaw } = path.at(this.ws[who]); r.position.copy(pos); if (yaw !== null) r.rotation.y = ang(r.rotation.y, yaw, Math.min(1, dt * 10));
      return this.ws[who] < path.len - 0.01;
    };
    const mm = step('mom', this.walk.mom, speed), gm = step('girl', this.walk.girl, speed * 1.05), km = step('kitty', this.walk.kitty, speed * 1.3);
    // mom shuffles in her slippers, Karma stomps, the kitty hops
    if (!this.seatedIn.mom) { this.mom.feet.forEach((f, i) => (f.position.z = 0.04 + (mm ? Math.sin(t * 8 + i * Math.PI) * 0.1 : 0))); this.mom.body.position.y = mm ? Math.abs(Math.sin(t * 8)) * 0.02 : 0; }
    this.girl.legs.forEach((l, i) => (l.rotation.x = gm ? Math.sin(t * 9 + i * Math.PI) * 0.6 : 0)); this.girl.arms.forEach((a, i) => a.rotation.set(gm ? Math.sin(t * 9 + i * Math.PI) * 0.5 : 0, 0, (i ? 1 : -1) * 0.1));
    this.girl.hair.rotation.z = Math.sin(t * 6) * 0.08;
    this.kittyPose(km ? 1.2 : 0, 0);
    return { mm, gm, km };
  }
  private kittyPose(speed: number, ride: number) {
    const k = this.kitty, t = this.t, hop = speed > 0 ? Math.abs(Math.sin(t * 9)) * 0.06 : 0;
    k.root.position.y = (ride ? ride : (this.seatedIn.kitty ? this.kitY : 0)) + hop;
    k.body.rotation.x = ride ? -0.5 : this.seatedIn.kitty ? -0.45 : 0; k.body.rotation.z = speed > 0 && !ride ? Math.sin(t * 14) * 0.25 : 0;
    k.legs.forEach((l, i) => { l.rotation.x = ride ? (i < 2 ? -1.3 : 0.2) : speed > 0 ? Math.sin(t * 9 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.9 : (this.seatedIn.kitty && i > 1 ? -1.2 : 0); });
    k.tailPivot.rotation.y = ride ? k.tailPivot.rotation.y + 0.4 : k.tailPivot.rotation.y * 0.9; k.tailPivot.rotation.z = Math.sin(t * 3) * 0.4;
    k.head.rotation.y = Math.sin(t * 0.9) * 0.5;
  }

  // ===================================================================================== the car screen + the song
  private drawScreen() {
    const sc = this.car.screen; if (!sc) return; const c = sc.cv.getContext('2d')!, t = this.t;
    c.fillStyle = '#05070b'; c.fillRect(0, 0, 512, 300);
    if (this.cpMode === 'off') { c.fillStyle = '#1b2433'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('12:00  ·  20°C', 256, 160); sc.t.needsUpdate = true; return; }
    c.fillStyle = '#e8ecf2'; c.font = 'bold 18px sans-serif'; c.textAlign = 'left'; c.fillText('3:29', 14, 24); c.textAlign = 'right'; c.fillText('5G ▮▮▮', 498, 24);
    if (this.cpMode === 'home') {
      const apps = [['Music', '#fc3c44'], ['Maps', '#34c759'], ['Phone', '#30d158'], ['Messages', '#32ade6'], ['Podcasts', '#af52de'], ['Radio', '#ff9f0a'], ['Calendar', '#ff453a'], ['Settings', '#8e8e93']];
      apps.forEach(([n, col], i) => { const x = 40 + (i % 4) * 115, y = 50 + Math.floor(i / 4) * 120; c.fillStyle = col; c.beginPath(); c.roundRect(x, y, 78, 78, 18); c.fill(); c.fillStyle = '#fff'; c.font = '15px sans-serif'; c.textAlign = 'center'; c.fillText(n, x + 39, y + 100); if (i === 0) { c.font = 'bold 40px sans-serif'; c.fillText('♪', x + 39, y + 54); } });
    } else {
      const g = c.createLinearGradient(20, 50, 190, 220); g.addColorStop(0, '#f72585'); g.addColorStop(0.5, '#7209b7'); g.addColorStop(1, '#4cc9f0');
      c.fillStyle = g; c.beginPath(); c.roundRect(24, 50, 170, 170, 14); c.fill();
      const lib = this.lib, fit = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText(lib.artist === 'Amr Diab' ? 'عمرو دياب' : '♪', 109, 145);
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = 'bold 30px sans-serif'; c.fillText(fit(lib.title, 17), 214, 92);
      c.fillStyle = '#aab3c0'; c.font = '22px sans-serif'; c.fillText(fit(lib.artist || `Track ${lib.idx + 1} of ${lib.tracks.length}`, 22), 214, 126);
      if (this.cpMode === 'missing') { c.fillStyle = '#ffb4b4'; c.font = 'bold 19px sans-serif'; c.fillText('No music found', 214, 170); c.fillStyle = '#c9d2de'; c.font = '17px sans-serif'; c.fillText('Press M (or Add song) for', 214, 198); c.fillText('the music library', 214, 222); }
      else {
        const el = this.songEl, d = isFinite(el.duration) ? el.duration : 0, p = d ? el.currentTime / d : 0;
        c.fillStyle = '#2a3140'; c.fillRect(214, 188, 270, 6); c.fillStyle = '#fc3c44'; c.fillRect(214, 188, 270 * p, 6);
        const f = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
        c.fillStyle = '#aab3c0'; c.font = '15px sans-serif'; c.fillText(f(el.currentTime), 214, 214); c.textAlign = 'right'; c.fillText(d ? f(d) : '--:--', 484, 214);
        c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = 'bold 34px sans-serif'; c.fillText('⏮   ' + (el.paused ? '▶' : '❚❚') + '   ⏭', 250, 268);
        for (let i = 0; i < 12; i++) { const h = el.paused ? 4 : 6 + Math.abs(Math.sin(t * (5 + i) + i)) * 28; c.fillStyle = '#4cc9f0'; c.fillRect(214 + i * 9, 160 - h, 6, h); }
      }
    }
    sc.t.needsUpdate = true;
  }
  private async resolveSong() {
    this.songReady = (await this.lib.ready()) ? 'ok' : 'none'; return this.songReady;
  }
  /** The car screen starts the music by itself (in Mom's car and when you drive alone). */
  private playSong() {
    if (this.stage !== 'drive' && this.stage !== 'city') return;
    void this.resolveSong().then(st => {
      if (this.stage !== 'drive' && this.stage !== 'city') return;
      if (st === 'ok') { this.cpMode = 'playing'; void this.lib.play().then(ok => { if (!ok) this.cpMode = 'missing'; }); this.songBtn.classList.remove('show'); }
      else { this.cpMode = 'missing'; if (this.stage === 'drive') this.songBtn.classList.add('show'); if (this.withGirl && this.stage === 'drive') this.say('Karma', 'WHAT?! There\'s no music on your phone?! Mom! (Press M for the music library.)'); else if (this.stage === 'city') this.g.ui.toast('No songs in the music folder yet: press M for the music library.'); }
    });
  }
  private stopSong() { this.songEl.pause(); this.songBtn.classList.remove('show'); }
  private startEngine() {
    if (!this.A.started) return;
    if (!this.engine) this.engine = this.A.engineSound(42, 160);
  }

  // ===================================================================================== scooters
  private placeScooter(sc: { root: THREE.Group }, x: number, z: number, yaw: number) { this.scene.attach(sc.root); sc.root.position.set(x, 0, z); sc.root.rotation.set(0, yaw, 0); }
  private mount() {
    const P = this.P, sc = this.mine.root;
    P.pos.set(sc.position.x, 0, sc.position.z); P.yaw = sc.rotation.y + Math.PI; P.pitch = -0.25;
    this.riding = true; this.showHeld(); this.hands.forEach(h => (h.visible = true)); this.v = 0; this.lift = 0; this.vy = 0; P.frozen = true; P.eyeOverride = 1.74;
    if (!this.motor && this.A.started) this.motor = this.A.engineSound(70, 900);
    this.A.tone(null, 880, 0.12, 0.06, 'sine', 1320);
    this.g.ui.toast('W / ↑ go · S / ↓ brake · A D / ← → or mouse steer · Shift boost · B or Space bell · E get off');
    this.updateHud();
  }
  private dismount() {
    const P = this.P; this.riding = false; this.showHeld(); this.hands.forEach(h => (h.visible = false)); P.frozen = false; P.eyeOverride = null; P.lift = 0; P.roll = 0; this.v = 0;
    if (this.motor) this.motor.g.gain.value = 0;
    P.pos.addScaledVector(new THREE.Vector3(Math.cos(P.yaw), 0, -Math.sin(P.yaw)), 0.5); // step off to the right
    this.updateHud();
  }
  private bell() { if (this.bellCd > 0) return; this.bellCd = 0.8; this.A.bikeBell(this.P.pos.clone().setY(1)); }
  private rampHeight(x: number, z: number) {
    const r = this.ramp, dx = x - (r.p.x - r.t.x), dz = z - (r.p.z - r.t.z); const a = dx * r.t.x + dz * r.t.z, b = dx * r.n.x + dz * r.n.z;
    return a > 0 && a < 2.1 && Math.abs(b) < 1.1 ? Math.min(0.35, 0.35 * a / 2) : 0;
  }
  private blocked(x: number, z: number, r = 0.32) {
    for (const c of (this.g as unknown as { colliders: { minX: number; maxX: number; minZ: number; maxZ: number; enabled?: boolean }[] }).colliders) if (c.enabled !== false && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    return false;
  }
  private nearestTrack(p: THREE.Vector3) { let bi = 0, bd = 1e9; for (let i = 0; i < 240; i++) { const d = this.track[i].distanceToSquared(p); if (d < bd) { bd = d; bi = i; } } return { i: bi, d: Math.sqrt(bd) }; }
  private ride(dt: number) {
    const P = this.P, k = P.keys;
    const f = THREE.MathUtils.clamp((k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + P.touchMove.y, -1, 1);
    const st = THREE.MathUtils.clamp((k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + P.touchMove.x, -1, 1);
    const boost = this.boost || P.touchRun, vmax = boost ? 9.5 : 6.5, air = this.lift > this.rampHeight(P.pos.x, P.pos.z) + 0.02;
    if (!air) {
      if (f > 0) this.v += (this.v < vmax ? 4.2 * f : -3) * dt; else if (f < 0) this.v += (this.v > 0.2 ? -7 : -2.5) * -f * dt; else this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 1.2 * dt);
      this.v = THREE.MathUtils.clamp(this.v, -2, vmax + 0.5);
    }
    P.yaw -= st * dt * (0.5 + 1.8 * Math.min(1, Math.abs(this.v) / 4)) * (this.v < -0.1 ? -1 : 1);
    const nx = P.pos.x - Math.sin(P.yaw) * this.v * dt, nz = P.pos.z - Math.cos(P.yaw) * this.v * dt;
    if (this.blocked(nx, nz)) {
      if (Math.abs(this.v) > 3) { this.A.thud(P.pos.clone().setY(0.6), 0.8, 70); this.popup('BONK!'); if (this.hitCd <= 0 && !this.solo) { this.hitCd = 6; this.yell('Mom', 'CAREFUL!! THAT\'S A RENTAL!', this.mom.root.position); } }
      else this.A.thud(P.pos.clone().setY(0.6), 0.3, 90);
      this.v = -this.v * 0.3;
    } else { P.pos.x = nx; P.pos.z = nz; }
    // ramp + airtime
    const gnd = this.rampHeight(P.pos.x, P.pos.z);
    if (this.lift <= gnd + 0.001) { const climb = (gnd - this.wasGround) / Math.max(dt, 1e-3); if (this.vy < -3) { this.A.thud(P.pos.clone().setY(0.2), 0.6, 110); this.popup('WOOOO! BIG AIR!'); } this.vy = gnd > 0 ? climb : 0; this.lift = gnd; }
    else { this.vy -= 9.8 * dt; this.lift += this.vy * dt; if (this.lift < gnd) this.lift = gnd; }
    if (gnd === 0 && this.wasGround > 0.25 && this.v > 3) { this.vy = this.v * 0.35; this.lift = this.wasGround + 0.01; }
    this.wasGround = gnd;
    P.lift = this.lift; P.roll = ang(P.roll, -st * Math.min(1, Math.abs(this.v) / 5) * 0.12, Math.min(1, dt * 6)); P.eyeOverride = 1.74;
    const sc = this.mine.root; sc.position.set(P.pos.x - Math.sin(P.yaw) * 0.42, this.lift, P.pos.z - Math.cos(P.yaw) * 0.42); // the bars sit just below your view
    sc.rotation.set(0, P.yaw + Math.PI, -P.roll * 1.5);
    this.mine.wheels.forEach(w => (w.rotation.x += this.v * dt / 0.1));
    if (this.motor) { this.motor.osc.frequency.value = 70 + Math.abs(this.v) * 38 + (boost ? 40 : 0); this.motor.g.gain.value = Math.abs(this.v) > 0.1 ? 0.012 + Math.abs(this.v) * 0.004 : 0; }
    // laps: four checkpoints, start/finish at the chequers
    const nt = this.nearestTrack(P.pos);
    if (nt.d < 5) {
      const L = this.lap, cps = [60, 120, 180];
      if (!L.started && nt.i < 5) { L.started = true; L.t0 = this.t; L.next = 0; this.popup('GO!'); }
      else if (L.started && L.next < 3 && Math.abs(nt.i - cps[L.next]) < 8) L.next++;
      else if (L.started && L.next === 3 && nt.i < 5) {
        const time = this.t - L.t0; L.count++; const best = !L.best || time < L.best; if (best) L.best = time;
        this.popup(`LAP ${L.count}: ${time.toFixed(1)} s${best ? '  ★ BEST' : ''}`, true); this.A.tune(null, best ? [660, 880, 1320] : [660, 880], 0.12, 0.05, 'square');
        L.t0 = this.t; L.next = 0;
        if (best && L.count > 1 && !this.solo) this.say('Mom', 'NEW RECORD! I got it on video!');
      }
    }
  }
  private updateHud() {
    const riding = this.riding, club = this.stage === 'club';
    this.hud.classList.toggle('riding', riding); this.hud.classList.toggle('club', club); this.hud.classList.toggle('driving', this.stage === 'drive');
    if (!riding) { this.hudSpd.textContent = ''; this.hudLap.textContent = club ? 'G: leave' : ''; }
    this.walEl.textContent = (club || (this.solo && this.stage === 'mcd')) && !riding ? `💵 ${this.money} EGP` : '';
  }
  private popup(t: string, big = false) { const el = document.createElement('div'); el.className = 'p' + (big ? ' big' : ''); el.textContent = t; this.pop.append(el); setTimeout(() => el.remove(), 1700); }

  // ===================================================================================== the AI riders
  private aiRide(dt: number, who: 'girl' | 'kitty') {
    const a = this.ai[who], sc = who === 'girl' ? this.girlSc : this.kitSc, pos = who === 'girl' ? this.girlPos : this.kitPos;
    const target = 5.6 + (who === 'kitty' ? 1.1 + Math.sin(this.t * 0.7) * 1.2 : Math.sin(this.t * 0.4) * 0.8);
    if (a.mode === 'join') { // roll from the rack onto the track
      const j = this.track[0].clone().addScaledVector(this.normals[0], a.lat); const d = j.clone().sub(pos); const dist = d.length();
      a.v = Math.min(4, a.v + 2 * dt); if (dist < 0.5) { a.mode = 'ride'; a.u = 0; } else pos.addScaledVector(d.normalize(), a.v * dt);
      const yaw = Math.atan2(d.x, d.z); if (who === 'girl') this.girlYaw = ang(this.girlYaw, yaw, dt * 5); else this.kitYaw = ang(this.kitYaw, yaw, dt * 5);
    } else if (a.mode === 'ride') {
      a.v += (target - a.v) * Math.min(1, dt * 1.5); a.u = (a.u + a.v * dt / this.curve.getLength()) % 1;
      const i = Math.floor(a.u * 240) % 240, fr = a.u * 240 - Math.floor(a.u * 240), p0 = this.track[i], p1 = this.track[(i + 1) % 240];
      pos.lerpVectors(p0, p1, fr).addScaledVector(this.normals[i], a.lat + (who === 'kitty' ? Math.sin(this.t * 2.3) * 0.6 : 0));
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z); if (who === 'girl') this.girlYaw = ang(this.girlYaw, yaw, dt * 6); else this.kitYaw = ang(this.kitYaw, yaw, dt * 8);
    }
    const yaw = who === 'girl' ? this.girlYaw : this.kitYaw, h = this.rampHeight(pos.x, pos.z);
    sc.root.position.set(pos.x, h, pos.z); sc.root.rotation.set(0, yaw, 0); sc.wheels.forEach(w => (w.rotation.x += a.v * dt / (who === 'girl' ? 0.1 : 0.055)));
    if (who === 'girl') {
      const m = this.girl; m.root.position.set(pos.x, h + 0.14, pos.z); m.root.rotation.set(0, yaw, 0);
      m.legs[0].rotation.x = 0.18; m.legs[1].rotation.x = -0.2; m.body.rotation.x = 0.12; m.arms.forEach((ar, i) => ar.rotation.set(-1.25, 0, (i ? -1 : 1) * 0.15)); m.fore.forEach(f => (f.rotation.x = -0.3));
      m.hair.rotation.z = Math.sin(this.t * 18) * 0.12; m.hair.rotation.x = -0.15;
    } else { this.kitty.root.position.set(pos.x, 0, pos.z); this.kitty.root.rotation.set(0, yaw, 0); this.kittyPose(0, h + 0.1); }
  }

  // ===================================================================================== per frame
  update(dt: number) {
    if (!this.active) return;
    this.hud.classList.toggle('dim', this.g.paused || this.g.ui.open); // menus over the game hide the trip's buttons
    this.t += dt; this.sceneT += dt; this.bellCd -= dt; this.hitCd -= dt; this.passCd -= dt;
    const P = this.P;
    this.stars.position.set(P.pos.x, 0, P.pos.z); this.updateHand(dt);
    if (this.skyMode !== 'off') { const { day } = this.city.sky.update(dt, P.pos, { indoor: this.skyMode === 'in', keepFog: true }); if (this.skyMode === 'out') this.hemi.intensity = 0.5 * (1 - day); }
    for (let i = this.lines.length - 1; i >= 0; i--) if (this.sceneT >= this.lines[i][0]) { const f = this.lines[i][1]; this.lines.splice(i, 1); f(); }
    // the kitty talks on her own: a meow now and then, a purr when you're right next to her
    if (this.withKitty && this.kitty.root.visible) {
      this.kitMeowT -= dt;
      if (this.kitMeowT <= 0) {
        this.kitMeowT = 14 + Math.random() * 16;
        const kp = this.kitty.root.getWorldPosition(new THREE.Vector3()), d = kp.distanceTo(P.pos);
        if (d < 1.6 && Math.random() < 0.4) this.A.purr(); else if (d < 18) this.A.meow(kp.setY(kp.y + 0.35));
      }
    }
    this.extrasUpdate(dt);
    switch (this.stage) {
      case 'stairs': {
        const sp = 1.55, s = Math.min(this.stairs.len, this.sceneT * sp);
        const me = this.stairs.at(s); P.pos.set(me.pos.x, 0, me.pos.z); P.eyeOverride = me.pos.y + 1.6 + Math.sin(s * 9) * 0.02;
        const look = this.stairs.at(s + 1.2); if (look.yaw !== null) P.yaw = ang(P.yaw, look.yaw + Math.PI, Math.min(1, dt * 2.5)); // head turns with the stairs
        P.pitch += ((look.pos.y < me.pos.y - 0.1 ? -0.45 : -0.12) - P.pitch) * Math.min(1, dt * 2);
        const follow = (r: THREE.Object3D, ahead: number) => { const a = this.stairs.at(s + ahead); r.position.copy(a.pos); if (a.yaw !== null) r.rotation.y = ang(r.rotation.y, a.yaw, Math.min(1, dt * 8)); };
        follow(this.mom.root, this.ws.mom); follow(this.girl.root, this.ws.girl); follow(this.kitty.root, this.ws.kitty);
        if (this.withDad) { follow(this.dad.root, 5.6); this.dad.root.position.y += Math.abs(Math.sin(this.t * 7)) * 0.03; }
        if (this.withOmar) { follow(this.bro.root, 6.8); this.bro.target = this.broWalk(Math.sin(this.t * 8)); this.bro.update(dt, 10); }
        this.mom.feet.forEach((f, i) => (f.position.z = 0.04 + Math.sin(this.t * 8 + i * Math.PI) * 0.1)); this.girl.legs.forEach((l, i) => (l.rotation.x = Math.sin(this.t * 9 + i * Math.PI) * 0.6)); this.kittyPose(1.2, 0);
        this.kitty.root.position.y = this.stairs.at(s + this.ws.kitty).pos.y; // stay on the steps
        if (s >= this.stairs.len && !this.going) this.fade(() => this.setup('street'));
        break;
      }
      case 'street': {
        this.brawl.update(dt);
        if (this.solo) break;
        const { mm, gm, km } = this.animWalkers(dt, 1.3);
        if (!mm && !this.seatedIn.mom) { this.seatedIn.mom = true; this.mom.root.visible = false; this.A.thud(this.car.root.position.clone().setY(0.9), 0.5, 90); }
        if (!gm && !this.seatedIn.girl) { this.seatedIn.girl = true; this.girl.root.visible = false; this.A.thud(this.car.root.position.clone().setY(0.9), 0.5, 95); }
        if (!km && this.withKitty) this.kittyPose(0, 0);
        break;
      }
      case 'drive': {
        const end = this.driveLen;
        this.speed += ((this.sceneT > end - 6 ? 2 : 14) - this.speed) * Math.min(1, dt * (this.sceneT < 3 ? 0.4 : 0.6));
        this.travel += this.speed * dt;
        for (const t of this.tiles) { t.position.z -= this.speed * dt; if (t.position.z < D.z - 80) t.position.z += 200; }
        for (const o of this.oncoming) { o.z -= (this.speed + 13) * dt; if (o.z < -60) o.z += 170; o.car.root.position.z = D.z + o.z; o.car.wheels.forEach(w => (w.rotation.x -= (this.speed + 13) * dt / 0.33)); }
        if (this.leader) { this.leader.root.position.z = D.z + 20 + Math.sin(this.t * 0.2) * 4; this.leader.wheels.forEach(w => (w.rotation.x += this.speed * dt / 0.33)); }
        this.car.wheels.forEach(w => (w.rotation.x += this.speed * dt / 0.33));
        const steer = Math.sin(this.t * 0.35) * 0.25 + Math.sin(this.t * 1.7) * 0.05; this.car.steer.rotation.z = steer;
        this.car.root.rotation.z = -steer * 0.02; this.car.root.position.y = Math.sin(this.t * 11) * 0.004 * (this.speed / 14);
        this.applyView();
        for (let i = 1; i < 3; i++) this.lights[i].position.set(D.x + 2.2 + (i === 1 ? -1.35 : 1.35), 6.2, D.z + 20 * i - (this.travel % 20) - 10);
        // Mom drives, Karma taps the screen, the kitty loafs
        const m = this.mom; m.arms[0].rotation.z = 0.2 + steer * 0.4; m.arms[1].rotation.z = -0.2 + steer * 0.4; m.head.rotation.y = Math.sin(this.t * 0.3) * 0.15;
        const gR = this.girl.arms[1], tap = this.cpMode === 'home' && this.cpT < 2.5;
        gR.rotation.set(tap ? -1.35 : -0.4, 0, tap ? -0.65 : 0.05); this.girl.fore[1].rotation.x = tap ? -0.3 : -0.9;
        this.girl.head.rotation.set(this.dest === 'home' && this.sceneT > 14 ? 0.5 : -0.05, this.cpMode === 'playing' ? Math.sin(this.t * 4.2) * 0.25 : -0.3, 0); // head-bopping (or asleep on the way home)
        this.girl.hair.rotation.z = this.cpMode === 'playing' ? Math.sin(this.t * 8.4) * 0.12 : 0;
        this.kittyPose(0, 0);
        this.cpT += dt; if (Math.floor(this.cpT * 4) !== Math.floor((this.cpT - dt) * 4)) this.drawScreen();
        if (this.engine) { this.engine.osc.frequency.value = 38 + this.speed * 3.2; this.engine.g.gain.value = 0.005 + Math.min(0.06, this.speed * 0.005); }
        if (this.sceneT >= end && !this.going) this.arrive();
        break;
      }
      case 'mcd': this.updateMcd(dt); break;
      case 'city': this.city.update(dt); this.brawl.update(dt); break;
      case 'gym': this.gym.update(dt); if (this.solo) this.city.phone.update(dt, 'gym', 0); break; // Mom only calls when she isn't there
      case 'sizzler': this.sizzler.update(dt); if (this.solo) this.city.phone.update(dt, 'sizzler', 0); break;
      case 'seoudi': this.seoudi.update(dt); if (this.solo) this.city.phone.update(dt, 'seoudi', 0); break;
      case 'club': {
        const { mm, gm, km } = this.animWalkers(dt, 1.35);
        if (!mm && !this.seatedIn.mom && !this.solo) { // sits on the bench and films
          this.seatedIn.mom = true; const r = this.mom.root; r.position.set(C.x - 12.8, 0.05, C.z + 5.5); r.rotation.y = Math.PI; this.mom.body.position.y = -0.48; this.mom.feet.forEach(f => (f.visible = false));
          this.mom.arms[1].rotation.set(-1.6, 0, -0.3); this.setHot('out-mom', new THREE.Vector3(C.x - 12.8, 0.8, C.z + 5.5), new THREE.Vector3(1.2, 1.6, 1.0));
        }
        if (this.seatedIn.mom) this.mom.head.rotation.y = Math.atan2(P.pos.x - this.mom.root.position.x, P.pos.z - this.mom.root.position.z) - Math.PI;
        if (this.withGirl && !gm && this.ai.girl.mode === 'walk') { this.ai.girl.mode = 'join'; this.girlPos.copy(this.girlSc.root.position); this.girlYaw = 0; this.ai.girl.v = 0; this.girlStand(); }
        if (this.withKitty && !km && this.ai.kitty.mode === 'walk') { this.ai.kitty.mode = 'join'; this.kitPos.copy(this.kitSc.root.position); this.kitYaw = 0; this.ai.kitty.v = 0; this.A.meow(this.kitPos.clone().setY(0.3)); }
        if (this.withGirl && this.ai.girl.mode !== 'walk') this.aiRide(dt, 'girl');
        if (this.withKitty && this.ai.kitty.mode !== 'walk') this.aiRide(dt, 'kitty');
        if (this.riding) {
          this.ride(dt);
          const sp = Math.abs(this.v) * 3.6; this.hudSpd.textContent = `${sp.toFixed(0)} km/h${this.boost || P.touchRun ? '  BOOST' : ''}`;
          const L = this.lap; this.hudLap.textContent = L.started ? `Lap ${L.count + 1}  ${(this.t - L.t0).toFixed(1)} s${L.best ? `   best ${L.best.toFixed(1)} s` : ''}` : 'Cross the chequered line to start a lap';
          // bumping into Karma, overtaking her (things she WILL scream about)
          if (this.withGirl && this.hitCd <= 0 && P.pos.distanceTo(this.girlPos) < 0.9 && Math.abs(this.v) > 2.5) { this.hitCd = 6; this.v *= -0.3; this.ai.girl.v = 0.5; this.A.thud(this.girlPos.clone().setY(0.6), 0.8, 80); this.yell('Karma', 'OWWW! YOU RAMMED ME! MOOOM! HE RAMMED ME!', this.girlPos); setTimeout(() => this.say('Mom', 'Both of you, BE NICE!'), 1600); }
          // bumping into the kitty on her little scooter: an outraged yowl and a hiss
          this.kitHitCd -= dt;
          if (this.withKitty && this.kitHitCd <= 0 && P.pos.distanceTo(this.kitPos) < 0.8 && Math.abs(this.v) > 2) {
            this.kitHitCd = 5; this.v *= -0.3; this.ai.kitty.v = 0.4; const kp = this.kitPos.clone().setY(0.4);
            this.A.thud(kp, 0.5, 120); this.A.yowl(kp, 1.15, 0.35); setTimeout(() => this.A.hiss(kp, 0.35), 450); this.popup('MRRRAOW!');
            if (!this.solo && this.hitCd <= 0) { this.hitCd = 6; setTimeout(() => this.yell('Mom', 'THE CAT!! Watch where you\'re going!', this.mom.root.position), 900); }
          } else if (this.withKitty && this.kitHitCd <= 0 && this.riding && P.pos.distanceTo(this.kitPos) < 2 && this.v > this.ai.kitty.v + 1.5) { this.kitHitCd = 18; this.A.meow(this.kitPos.clone().setY(0.4)); } // you zoom past: an annoyed meow
          if (this.withGirl && this.passCd <= 0 && this.ai.girl.mode === 'ride' && P.pos.distanceTo(this.girlPos) < 2.2 && this.v > this.ai.girl.v + 1) { this.passCd = 25; this.yell('Karma', 'HEY! NO OVERTAKING ON THE LEFT! THAT\'S ILLEGAL!', this.girlPos); }
        }
        this.updateCrowd(dt);
        if (this.riding) this.hot.find(h => h.id === 'out-scooter')!.box.makeEmpty();
        else this.setHot('out-scooter', this.mine.root.position.clone().setY(0.6), new THREE.Vector3(0.8, 1.3, 0.9));
        break;
      }
    }
  }
}
