// APEX 7★ Fitness: a made-up luxury gym, open all night. Marble, gold, warm LED coves and one huge mirror wall.
// Fourteen stations for every muscle group; sets are a timing game (hit the green zone = a clean rep), every rep pumps
// that group, and the pump shows on your body in the mirror. Shirt off, train with the bros, then everybody lines
// up for a mirror pic you can post to your (in-game) story or save as a PNG on this computer.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { Lifter, GROUPS, FLEX, FLEX_POSE, RELAX, standDrop, type Group, type Joints, type Look } from './lifter';
import { buildPerson, posePerson } from './extras';
import { speak } from './people';
import type { Fam } from './sizzler';
import { PERSONAS, personTalker, personaFor, type Talker } from './personas';

export const Y = new THREE.Vector3(600, 0, -800); // the gym hall
type R3 = [number, number, number];
type Kind = 'stand' | 'seat' | 'lie' | 'hang' | 'run';
type Prop = 'barbell' | 'squatbar' | 'dumbbells' | 'cable2' | 'cable1' | 'pulldown' | 'row' | 'pad' | 'belt' | 'none';
interface Def { name: string; group: Group | 'cardio'; x: number; z: number; yaw: number; kind: Kind; a: Joints; b: Joints; prop: Prop; seat?: number; lieZ?: number; cam: R3; look?: R3; buddy: 'same' | 'spot'; weights: [string, string, string]; feet: [number, number, number, number][] }
interface St extends Def { i: number; holder: THREE.Group; user: 'me' | number | null; bar?: THREE.Group; dbs?: THREE.Group[]; handle?: THREE.Object3D; lines: THREE.Line[]; pulleys: THREE.Vector3[]; stacks: THREE.Mesh[]; pad?: THREE.Mesh; belt?: THREE.Texture; rest?: THREE.Vector3 }
interface Bro { L: Lifter; name: string; st: number; mode: 'train' | 'walk' | 'rest' | 'join' | 'partner' | 'line' | 'pose'; path: THREE.Vector3[]; t: number; dur: number; talkCd: number; voice: number; pos: THREE.Vector3; yaw: number; hot: { id: string; box: THREE.Box3 }; pose: number; line?: THREE.Vector3 }

const SEAT: Pick<Joints, 'hip' | 'knee'> = { hip: [-1.5, -1.5], knee: [1.5, 1.5] };
const DEFS: Def[] = [
  { name: 'Barbell bench press', group: 'chest', x: -14, z: 6, yaw: Math.PI / 2, kind: 'lie', seat: 0.45, lieZ: 1.37, prop: 'barbell', a: { sh: [1.57, 0, -2.9], el: [0, 0, 0], hip: [0.35, 0.35], knee: [1.2, 1.2] }, b: { sh: [1.57, 0, -1.2], el: [0, 0, -1.94], hip: [0.35, 0.35], knee: [1.2, 1.2] }, cam: [2.0, 1.7, 1.9], look: [0, 0.8, 0.2], buddy: 'spot', weights: ['80 kg', '120 kg', '150 kg'], feet: [[-0.7, 0.7, -0.6, 0.6]] },
  { name: 'Cable crossover', group: 'chest', x: 14, z: 6.5, yaw: -Math.PI / 2, kind: 'stand', prop: 'cable2', a: { sh: [-0.25, 0, -1.35], el: [-0.35, 0, 0], torso: [0.25, 0, 0] }, b: { sh: [-1.25, 0, -0.3], el: [-0.2, 0, 0], torso: [0.3, 0, 0] }, cam: [1.6, 1.8, 3.0], look: [0, 1.2, 0], buddy: 'spot', weights: ['15 kg', '25 kg', '35 kg'], feet: [[-1.95, -1.45, -0.6, -0.1], [1.45, 1.95, -0.6, -0.1]] },
  { name: 'Lat pulldown', group: 'back', x: 14.5, z: -4, yaw: Math.PI / 2, kind: 'seat', seat: 0.45, prop: 'pulldown', a: { sh: [0, 0, -2.85], el: [0, 0, 0], ...SEAT }, b: { sh: [0, 0, -1.25], el: [0, 0, -1.75], torso: [-0.12, 0, 0], ...SEAT }, cam: [1.9, 1.8, -1.7], look: [0, 1.3, 0.1], buddy: 'spot', weights: ['70 kg', '90 kg', '110 kg'], feet: [[-0.45, 0.45, 0.55, 1.05], [-0.3, 0.3, -0.35, 0.3]] },
  { name: 'Seated cable row', group: 'back', x: 14.5, z: 1, yaw: Math.PI / 2, kind: 'seat', seat: 0.42, prop: 'row', a: { sh: [-1.45, 0, -0.12], el: [0, 0, 0], torso: [0.3, 0, 0], hip: [-1.45, -1.45], knee: [1.0, 1.0] }, b: { sh: [-0.15, 0, -0.3], el: [-1.55, 0, 0], torso: [-0.08, 0, 0], hip: [-1.45, -1.45], knee: [1.0, 1.0] }, cam: [-2.0, 1.5, 0.4], look: [0, 0.9, 0.3], buddy: 'spot', weights: ['60 kg', '80 kg', '100 kg'], feet: [[-0.35, 0.35, -0.65, 1.25]] },
  { name: 'Deadlift', group: 'back', x: -14, z: 0.5, yaw: Math.PI / 2, kind: 'stand', prop: 'barbell', a: { sh: [-1.15, 0, -0.06], el: [0, 0, 0], hip: [-0.9, -0.9], knee: [1.3, 1.3], torso: [1.15, 0, 0], head: [-0.6, 0, 0] }, b: { sh: [0, 0, -0.06], el: [0, 0, 0] }, cam: [2.3, 1.3, 1.9], look: [0, 0.8, 0.2], buddy: 'spot', weights: ['140 kg', '180 kg', '220 kg'], feet: [[-1.15, 1.15, 0.12, 0.48]] },
  { name: 'Back squat', group: 'legs', x: -14, z: -5, yaw: Math.PI / 2, kind: 'stand', prop: 'squatbar', a: { sh: [0.7, 0, -1.3], el: [0, 0, -1.9] }, b: { sh: [0.7, 0, -1.3], el: [0, 0, -1.9], hip: [-1.35, -1.35], knee: [2.0, 2.0], torso: [0.55, 0, 0], head: [-0.4, 0, 0] }, cam: [2.5, 1.5, 2.1], look: [0, 1.0, 0], buddy: 'spot', weights: ['100 kg', '140 kg', '180 kg'], feet: [[-0.75, -0.55, -0.7, 0.7], [0.55, 0.75, -0.7, 0.7]] },
  { name: 'Leg extension', group: 'legs', x: -1, z: 3, yaw: Math.PI, kind: 'seat', seat: 0.5, prop: 'pad', a: { sh: [-0.15, 0, -0.28], el: [-0.5, 0, 0], ...SEAT }, b: { sh: [-0.15, 0, -0.28], el: [-0.5, 0, 0], hip: [-1.5, -1.5], knee: [0.12, 0.12] }, cam: [1.9, 1.4, 1.9], look: [0, 0.8, 0.3], buddy: 'spot', weights: ['50 kg', '70 kg', '90 kg'], feet: [[-0.45, 0.8, -0.5, 0.35]] },
  { name: 'Seated dumbbell press', group: 'shoulders', x: -1.5, z: -8.5, yaw: Math.PI, kind: 'seat', seat: 0.45, prop: 'dumbbells', a: { sh: [0, 0, -1.4], el: [0, 0, -1.65], hip: [-1.45, -1.45], knee: [1.45, 1.45] }, b: { sh: [0, 0, -2.8], el: [0, 0, -0.2], hip: [-1.45, -1.45], knee: [1.45, 1.45] }, cam: [0.9, 1.7, -2.3], look: [0, 1.3, 0.6], buddy: 'same', weights: ['26 kg', '34 kg', '42 kg'], feet: [[-0.3, 0.3, -0.4, 0.3]] },
  { name: 'Lateral raises', group: 'shoulders', x: -5, z: -8.5, yaw: Math.PI, kind: 'stand', prop: 'dumbbells', a: { sh: [0, 0, -0.15], el: [-0.25, 0, 0] }, b: { sh: [0, 0, -1.45], el: [-0.25, 0, 0] }, cam: [0.9, 1.75, -2.3], look: [0, 1.35, 0.6], buddy: 'same', weights: ['12 kg', '16 kg', '22 kg'], feet: [] },
  { name: 'Dumbbell curls', group: 'biceps', x: -8.5, z: -8.5, yaw: Math.PI, kind: 'stand', prop: 'dumbbells', a: { sh: [0.05, 0, -0.12], el: [-0.1, 0, 0] }, b: { sh: [-0.1, 0, -0.12], el: [-2.3, 0, 0] }, cam: [0.9, 1.7, -2.3], look: [0, 1.3, 0.6], buddy: 'same', weights: ['18 kg', '24 kg', '30 kg'], feet: [] },
  { name: 'Triceps pushdown', group: 'triceps', x: -5, z: 3, yaw: Math.PI, kind: 'stand', prop: 'cable1', a: { sh: [0.2, 0, -0.12], el: [-1.95, 0, 0], torso: [0.18, 0, 0] }, b: { sh: [0.2, 0, -0.12], el: [-0.12, 0, 0], torso: [0.18, 0, 0] }, cam: [1.6, 1.6, -1.9], look: [0, 1.1, 0.3], buddy: 'spot', weights: ['35 kg', '45 kg', '60 kg'], feet: [[-0.35, 0.35, 0.4, 0.85]] },
  { name: 'Hanging leg raises', group: 'abs', x: 3, z: 3, yaw: Math.PI, kind: 'hang', seat: 0.35, prop: 'none', a: { sh: [-3.0, 0, -0.2], el: [0, 0, 0], knee: [0.1, 0.1] }, b: { sh: [-3.0, 0, -0.2], el: [0, 0, 0], hip: [-1.6, -1.6], knee: [0.15, 0.15], torso: [-0.15, 0, 0] }, cam: [2.0, 1.8, -2.0], look: [0, 1.4, 0], buddy: 'spot', weights: ['bodyweight', '+10 kg', '+20 kg'], feet: [[-0.8, -0.55, -0.2, 0.2], [0.55, 0.8, -0.2, 0.2]] },
  { name: 'Treadmill', group: 'cardio', x: 7.5, z: 3, yaw: Math.PI, kind: 'run', prop: 'belt', a: RELAX, b: RELAX, cam: [1.7, 1.6, -2.2], look: [0, 1.1, 0], buddy: 'spot', weights: ['10 km/h', '14 km/h', '18 km/h'], feet: [[-0.45, 0.45, -0.95, 1.1]] },
  { name: 'Treadmill', group: 'cardio', x: 10, z: 3, yaw: Math.PI, kind: 'run', prop: 'belt', a: RELAX, b: RELAX, cam: [1.7, 1.6, -2.2], look: [0, 1.1, 0], buddy: 'spot', weights: ['10 km/h', '14 km/h', '18 km/h'], feet: [[-0.45, 0.45, -0.95, 1.1]] },
];
const GNAME: Record<Group, string> = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', legs: 'Legs', abs: 'Abs' };
export const BROS: Look[] = [
  { name: 'Omar Maher', skin: '#c68a5e', hair: 'fade', beard: 'full', top: 'tank', topColor: '#111114', shorts: '#2b2b2b', scale: 1.03 },
  { name: 'Youssef Tamer', skin: '#d9a47a', hair: 'curly', beard: 'stubble', top: 'tee', topColor: '#7a1f2b', shorts: '#1b2a44', scale: 1.0 },
  { name: 'Ziad Sherif', skin: '#e8b991', hair: 'slick', beard: 'none', top: 'tank', topColor: '#f2f2f2', shorts: '#3f5d3a', scale: 1.04 },
  { name: 'Mohamed Essam', skin: '#a8714a', hair: 'buzz', beard: 'full', top: 'tee', topColor: '#1f3b73', shorts: '#222', scale: 1.02 },
];
const BRO_START = [0, 5, 2, 9, 7]; // Omar Ayman (the 5th, when he comes) starts on the dumbbell curls
const TALK = ['Bro. BRO. Your delts are popping today.', 'What are we hitting? Chest? It\'s always chest with you.', 'I took two scoops of pre. I can hear colours, bro.', 'The lighting in here is unreal. Every angle is a good angle.',
  'You need protein. I have a chicken breast in my bag. Don\'t ask.', 'Leg day is the best day. Don\'t look at me like that.', 'Shirt off, bro. The mirror is waiting.', 'Form first, ego second. Then ego.',
  'We\'re taking a mirror pic after this. No excuses.', 'My mum calls me every set too. Every single set.', 'Late-night gym crew. Nobody here but legends.', 'Drink water, bro. Pump needs water.'];
const OWN = ['The bench is my office, bro.', 'I never skip leg day. Never. Look at these calves.', 'My back is so wide I need two doors.', 'Arm day specialist, at your service.', 'I revised a whole chapter of digital logic between sets. Karnaugh maps and curls, bro.'];
// the family on the bench by the door, cheering you on
const FAM_LINES: Record<string, string[]> = {
  mom: ['Careful with your BACK! You only have one back!', 'Not so heavy, habibi! ...Okay, that was impressive.', 'Drink water! I brought water. Here. WATER.', 'Why is everyone shouting? Is this normal?'],
  dad: ['In my day we lifted cement bags. For free.', 'Good form. Your grandfather had arms like that.', 'Is the membership expensive? ...Don\'t tell me.', 'Respectable. Very respectable.'],
  karma: ['Do a backflip! ...Okay, do another rep then.', 'I can lift the pink dumbbell. Watch. ...Never mind.', 'Your face goes SO red. I\'m filming it.', 'Can I try the treadmill? On the slowest speed?'],
};
const FAM_CHEER: Record<string, string[]> = { mom: ['Bravo, habibi!', 'Yalla! Good boy!'], dad: ['That\'s my son!', 'Strong! Very strong!'], karma: ['GO GO GO!', 'WOOO! Beast mode!'] };
const HYPE = ['LIGHT WORK!', 'ONE MORE! ONE MORE!', 'IT\'S ALL YOU, BRO!', 'LET\'S GOOO!', 'BEAST MODE!'];
const GRIND = ['PUSH! PUSH! PUSH!', 'DON\'T YOU DARE QUIT!', 'SQUEEZE IT! UP! UP!'];
const DONE = ['That pump is CRAZY, bro!', 'Look at the veins on you!', 'Clean reps. Respect.', 'You\'re getting huge, I swear.'];
const SHIRT = ['SHIRT\'S OFF! IT\'S GETTING SERIOUS!', 'BRO IS SHREDDED! LOOK AT THOSE ABS!', 'COVER UP, YOU\'RE BLINDING US!'];

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const glow = (color: string, k = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: k });
function box(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; }
function cyl(p: THREE.Object3D, r: number, h: number, m: THREE.Material, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 16) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); c.position.set(x, y, z); if (axis === 'x') c.rotation.z = Math.PI / 2; if (axis === 'z') c.rotation.x = Math.PI / 2; p.add(c); return c; }
function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, rep?: [number, number]) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
}
const marble = (base: string, vein: string, rep: [number, number]) => tex(512, 512, c => {
  c.fillStyle = base; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) { c.strokeStyle = vein; c.globalAlpha = 0.1 + Math.random() * 0.25; c.lineWidth = 0.6 + Math.random() * 2.2; c.beginPath(); let x = Math.random() * 512, y = 0; c.moveTo(x, y); while (y < 512) { x += (Math.random() - 0.5) * 60; y += 20 + Math.random() * 40; c.lineTo(x, y); } c.stroke(); }
  c.globalAlpha = 1;
}, rep);
const mirJ = (r: R3): R3 => [r[0], -r[1], -r[2]];
function full(j: Joints) { return { sh: j.sh, el: j.el, shL: j.shL ?? mirJ(j.sh), elL: j.elL ?? mirJ(j.el), hip: j.hip ?? [0, 0] as [number, number], knee: j.knee ?? [0, 0] as [number, number], torso: j.torso ?? [0, 0, 0] as R3, head: j.head ?? [0, 0, 0] as R3, lat: j.lat ?? 1 }; }
function lerpJ(a: Joints, b: Joints, k: number): Joints {
  const A = full(a), B = full(b), l3 = (x: R3, y: R3): R3 => [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k], l2 = (x: [number, number], y: [number, number]): [number, number] => [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k];
  return { sh: l3(A.sh, B.sh), el: l3(A.el, B.el), shL: l3(A.shL, B.shL), elL: l3(A.elL, B.elL), hip: l2(A.hip, B.hip), knee: l2(A.knee, B.knee), torso: l3(A.torso, B.torso), head: l3(A.head, B.head), lat: A.lat + (B.lat - A.lat) * k };
}
const walkJ = (t: number): Joints => { const s = Math.sin(t * 7.5); return { sh: [s * 0.45, 0, -0.16], shL: [-s * 0.45, 0, 0.16], el: [-0.35, 0, 0], elL: [-0.35, 0, 0], hip: [-s * 0.45, s * 0.45], knee: [Math.max(0, s) * 0.6, Math.max(0, -s) * 0.6] }; };
const runJ = (t: number): Joints => { const s = Math.sin(t * 11); return { sh: [s * 0.7, 0, -0.12], shL: [-s * 0.7, 0, 0.12], el: [-1.45, 0, 0], elL: [-1.45, 0, 0], hip: [-s * 0.7, s * 0.7], knee: [0.3 + Math.max(0, s) * 1.1, 0.3 + Math.max(0, -s) * 1.1], torso: [0.1, 0, 0] }; };
const SPOT: Joints = { sh: [-1.15, 0, -0.2], el: [-0.6, 0, 0], torso: [0.25, 0, 0] };
const CLAP = (t: number): Joints => { const c = Math.abs(Math.sin(t * 7)); return { sh: [-1.25, 0, -0.1 - c * 0.5], el: [-0.5, 0, 0] }; };

export interface GymCrew { omar: boolean; mom: boolean; dad: boolean; karma: boolean; kitty: boolean }
export interface GymHost { popup(t: string, big?: boolean): void; leave(): void; posted(v: boolean): void; ringMom(): void; momAlive(): boolean; fam: Fam; crew(): GymCrew }

export class Gym {
  active = false; modal = false; shirtOff = false; storyPosted = false;
  readonly me = new Lifter({ skin: '#c98a5c', hair: 'fade', beard: 'stubble', top: 'tee', topColor: '#2a2a2e', shorts: '#101012' });
  private grp = new THREE.Group(); private st: St[] = []; private bros: Bro[] = []; private allBros: Bro[] = []; private omarBro!: Bro;
  private crew: GymCrew = { omar: false, mom: false, dad: false, karma: false, kitty: false };
  private watchers: { who: 'mom' | 'dad' | 'karma' | 'kitty'; obj: THREE.Group; hot: { id: string; box: THREE.Box3 } }[] = []; private famCd = 20; private hots: { id: string; box: THREE.Box3 }[] = [];
  private refl!: Reflector; private frame = 0; private reflFrame = -1; private t = 0;
  private mode: 'free' | 'set' | 'photo' | 'flex' = 'free'; private flexT = 0;
  private camP = new THREE.Vector3(); private camT = -1;
  private set = { s: -1, level: 0, rep: 0, reps: 10, anim: -1, grind: false, zone: 0.5, w: 0.2, sp: 2.4, ph: 0, gain: 0.07, partner: -1, grinds: 0, done: false };
  private stats = { sets: 0, reps: 0, prs: 0 }; private sessionDone = false; private chatCd = 6; private lastMe = new THREE.Vector3(); private meWalk = 0;
  private hud: HTMLElement; private setEl: HTMLElement; private storyEl: HTMLElement; private flashEl: HTMLElement;
  private photo: { at: THREE.Vector3; t: number; step: number; pose: number; cv?: HTMLCanvasElement; withBros: boolean } | null = null;
  private barista = buildPerson(7311);

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, private renderer: THREE.WebGLRenderer, private host: GymHost) {
    this.grp.position.copy(Y); this.grp.visible = false; scene.add(this.grp);
    this.buildHall();
    DEFS.forEach((d, i) => this.buildStation(d, i));
    this.grp.updateMatrixWorld(true);
    this.grp.add(this.me.root); this.me.root.visible = false; this.me.showTag(false);
    BROS.forEach((look, i) => {
      const L = new Lifter(look); L.pump = { chest: 0.55, back: 0.6, shoulders: 0.5, biceps: 0.6, triceps: 0.5, legs: 0.45, abs: 0.5 };
      const hot = { id: 'gym-bro-' + i, box: new THREE.Box3() }; this.hots.push(hot); g.hot.push(hot);
      this.allBros.push({ L, name: look.name!, st: -1, mode: 'rest', path: [], t: 0, dur: 20, talkCd: 8 + i * 5, voice: 0.72 + i * 0.06, pos: new THREE.Vector3(), yaw: 0, hot, pose: 0 });
    });
    { // Omar Ayman from home trains with the bros when he comes along (his own model, borrowed from the outing)
      const hot = { id: 'gym-bro-4', box: new THREE.Box3() }; this.hots.push(hot); g.hot.push(hot);
      this.omarBro = { L: host.fam.omar, name: 'Omar Ayman', st: -1, mode: 'rest', path: [], t: 0, dur: 20, talkCd: 14, voice: 0.78, pos: new THREE.Vector3(), yaw: 0, hot, pose: 0 }; this.allBros.push(this.omarBro);
    }
    this.bros = this.allBros.slice(0, 4);
    for (const w of ['mom', 'dad', 'karma', 'kitty']) { const h = { id: 'gym-fam-' + w, box: new THREE.Box3() }; this.hots.push(h); g.hot.push(h); }
    // a waiting bench by the door (where the family sits and watches)
    const bench = new THREE.Group(); bench.position.set(-7.6, 0, 9.0); this.grp.add(bench);
    const wood = new THREE.MeshStandardMaterial({ color: '#3a3f47', roughness: 0.5, metalness: 0.4 }), pad = new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.7 });
    const bx = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); bench.add(b); };
    bx(2.6, 0.08, 0.5, pad, 0, 0.44, 0); bx(2.6, 0.45, 0.06, pad, 0, 0.72, 0.24); for (const x of [-1.2, 1.2]) bx(0.06, 0.42, 0.45, wood, x, 0.21, 0);
    this.col(-8.95, -6.25, 8.7, 9.3);
    for (const id of ['gym-mirror', 'gym-exit', 'gym-bar', ...this.st.map(s => 'gym-st-' + s.i)]) { const h = { id, box: new THREE.Box3() }; this.hots.push(h); g.hot.push(h); }
    // UI
    this.hud = document.createElement('div'); this.hud.className = 'ghud hidden';
    this.hud.innerHTML = `<div class="gp"><b>PUMP</b>${GROUPS.map(g => `<div class="gr" data-g="${g}"><span>${GNAME[g]}</span><i><u></u></i></div>`).join('')}<div class="gs"></div></div>
      <div class="gb"><button data-g="shirt">👕 Shirt off <kbd>T</kbd></button><button data-g="flex">💪 Flex <kbd>Y</kbd></button><button data-g="pic">📸 Mirror pic <kbd>P</kbd></button><button data-g="leave">🚪 Leave <kbd>G</kbd></button></div>`;
    document.body.append(this.hud);
    this.hud.querySelectorAll<HTMLButtonElement>('[data-g]').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); const a = b.dataset.g;
      if (a === 'shirt') this.toggleShirt(); else if (a === 'flex') this.flexAsk(); else if (a === 'pic') this.photoAsk(); else this.leaveAsk();
    }));
    this.setEl = document.createElement('div'); this.setEl.className = 'gset hidden';
    this.setEl.innerHTML = `<div class="gst"></div><div class="gsr"></div><div class="gsb"><i class="z"></i><i class="m"></i></div><button class="gsl">LIFT</button><div class="gsh">Space · E · click · tap LIFT, when the marker is in the green</div>`;
    document.body.append(this.setEl);
    this.setEl.querySelector('.gsl')!.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.lift(); });
    this.storyEl = document.createElement('div'); this.storyEl.className = 'gstory hidden'; document.body.append(this.storyEl);
    this.flashEl = document.createElement('div'); this.flashEl.className = 'gflash'; document.body.append(this.flashEl);
    addEventListener('keydown', e => {
      if (!this.active || this.g.paused || this.g.ui.open) return;
      if (this.mode === 'set') { if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.lift(); } return; }
      if (this.modal) return;
      if (e.code === 'KeyT') this.toggleShirt(); else if (e.code === 'KeyY') this.flexAsk(); else if (e.code === 'KeyP') this.photoAsk();
    }, { capture: true });
    addEventListener('mousedown', e => { if (this.active && this.mode === 'set' && e.button === 0 && !this.g.ui.open) this.lift(); });
  }

  // ------------------------------------------------------------------------------------------- the hall
  private col(x0: number, x1: number, z0: number, z1: number) { (this.g as unknown as { colliders: object[] }).colliders.push({ minX: Y.x + x0, maxX: Y.x + x1, minZ: Y.z + z0, maxZ: Y.z + z1, id: 'gym', enabled: true }); }
  private buildHall() {
    const g = this.grp, gold = std('#c9a24a', { metalness: 1, roughness: 0.22 }), white = marble('#efece6', '#8a8780', [3, 1]);
    const floor = new THREE.MeshPhysicalMaterial({ map: marble('#16161a', '#3a3a44', [6, 4]), roughness: 0.3, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.18 });
    box(g, 36, 0.1, 24, floor, 0, -0.05, 0);
    const rubber = std('#141416', { roughness: 0.95 });
    for (const [x, z, w, d] of [[-14.2, 0.5, 4.6, 17], [14.4, 1, 4.4, 15], [-5, -8.5, 10, 3.2]]) box(g, w, 0.015, d, rubber, x, 0.008, z);
    const wallM = new THREE.MeshStandardMaterial({ map: white, roughness: 0.3, color: '#cfcac2' });
    box(g, 0.3, 6.4, 24, wallM, -18.15, 3.2, 0); box(g, 0.3, 6.4, 24, wallM, 18.15, 3.2, 0);
    for (const s of [-1, 1]) for (let z = -10; z <= 10; z += 4) box(g, 0.05, 5.6, 2.6, std('#3b2a1e', { roughness: 0.55 }), s * 17.97, 3.1, z); // walnut panels between the gold strips
    box(g, 15.6, 6.4, 0.3, wallM, -10.2, 3.2, 12.15); box(g, 15.6, 6.4, 0.3, wallM, 10.2, 3.2, 12.15); box(g, 4.8, 3.2, 0.3, wallM, 0, 4.8, 12.15);
    box(g, 36.6, 6.4, 0.3, std('#0d0d10'), 0, 3.2, -12.15);
    box(g, 36, 0.2, 24, std('#101014', { roughness: 0.8 }), 0, 6.45, 0); // ceiling
    // ceiling light panels, LED coves, gold trims
    for (const x of [-12, -6, 0, 6, 12]) for (const z of [-7, 0, 7]) box(g, 3.2, 0.04, 1.2, glow('#fff3dc', 2.2), x, 6.33, z);
    for (const s of [-1, 1]) { box(g, 0.08, 0.06, 23.4, glow('#ffc970', 3), s * 17.9, 6.1, 0); box(g, 0.06, 0.04, 23.4, glow('#ffc970', 2.2), s * 17.95, 0.12, 0); }
    box(g, 35.6, 0.06, 0.08, glow('#ffc970', 3), 0, 6.1, 11.9); box(g, 35.6, 0.06, 0.08, glow('#ffe2a8', 4), 0, 4.05, -11.88); // vanity strip above the mirror
    for (let x = -16; x <= 16; x += 4) for (const s of [-1, 1]) box(g, 0.06, 6.4, 0.06, gold, s * 17.98, 3.2, x * 0.7);
    for (const z of [-6, 6]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.06, 10, 48), glow('#ffd889', 3.2)); ring.rotation.x = Math.PI / 2; ring.position.set(0, 5.2, z); g.add(ring); const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.04, 8, 40), gold); r2.rotation.x = Math.PI / 2; r2.position.set(0, 5.5, z); g.add(r2); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; box(g, 0.02, 1.1, 0.02, gold, Math.cos(a) * 1.2, 5.85, z + Math.sin(a) * 1.2); } }
    // the mirror wall
    const k = 0.6 * Math.min(devicePixelRatio, 1.5);
    this.refl = new Reflector(new THREE.PlaneGeometry(30, 3.5), { textureWidth: Math.round(innerWidth * k), textureHeight: Math.round(innerHeight * k), color: 0xd8d8d8, clipBias: 0.003, multisample: 0 });
    this.refl.position.set(0, 2.15, -11.98); g.add(this.refl);
    const orig = this.refl.onBeforeRender.bind(this.refl);
    this.refl.onBeforeRender = (...args: Parameters<Reflector['onBeforeRender']>) => {
      if (this.reflFrame === this.frame) return; this.reflFrame = this.frame;
      const was = this.me.root.visible; if (this.mode === 'free' || this.mode === 'photo' || this.mode === 'flex') this.me.root.visible = true;
      orig(...args); this.me.root.visible = was;
    };
    box(g, 30.3, 0.08, 0.08, gold, 0, 3.92, -11.95); box(g, 30.3, 0.08, 0.08, gold, 0, 0.38, -11.95);
    // the dumbbell rack along the mirror
    const frame = std('#18181c', { metalness: 0.7, roughness: 0.3 }), chrome = std('#dde1e6', { metalness: 1, roughness: 0.12 }), head = std('#121214', { roughness: 0.4 });
    box(g, 11, 0.06, 0.6, frame, -6, 0.45, -10.7); box(g, 11, 0.06, 0.5, frame, -6, 0.8, -10.75);
    for (let i = 0; i < 20; i++) { const x = -11.2 + i * 0.55, y = i % 2 ? 0.86 : 0.51, r = 0.06 + (i % 10) * 0.007; cyl(g, 0.016, 0.32, chrome, x, y + r, -10.7, 'x', 8); for (const s of [-1, 1]) { const h = cyl(g, r, 0.09, head, x + s * 0.2, y + r, -10.7, 'x', 6); void h; cyl(g, r * 0.5, 0.092, gold, x + s * 0.2, y + r, -10.7, 'x', 6); } }
    this.col(-11.6, -0.4, -11.05, -10.4);
    // reception desk, the logo, the protein bar, plants
    box(g, 4, 1.1, 0.8, new THREE.MeshStandardMaterial({ map: marble('#f4f1ea', '#a9a49a', [2, 1]), roughness: 0.25 }), -11, 0.55, 9.6); box(g, 4.1, 0.05, 0.9, gold, -11, 1.12, 9.6); this.col(-13.05, -8.95, 9.15, 10.05);
    const logo = tex(1024, 256, c => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, 1024, 256); c.shadowColor = '#ffcf66'; c.shadowBlur = 30; c.fillStyle = '#ffd87a'; c.font = 'bold 150px Georgia, serif'; c.textAlign = 'center'; c.fillText('APEX 7★', 512, 160); c.shadowBlur = 0; c.font = '40px Georgia, serif'; c.fillStyle = '#f4e3b8'; c.fillText('F I T N E S S   ·   A L L   N I G H T', 512, 225); });
    const lg = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: logo, transparent: true, toneMapped: false })); lg.position.set(-11, 3.4, 11.98); lg.rotation.y = Math.PI; g.add(lg);
    const lg2 = lg.clone(); lg2.position.set(0, 5.4, -11.9); lg2.rotation.y = 0; lg2.scale.setScalar(0.8); g.add(lg2);
    box(g, 5, 1.05, 0.7, std('#0f0f12', { roughness: 0.3 }), 12, 0.525, 9.7); box(g, 5.1, 0.05, 0.8, gold, 12, 1.07, 9.7); this.col(9.45, 14.55, 9.3, 10.1);
    box(g, 5, 0.04, 0.3, frame, 12, 2.0, 11.85); box(g, 5, 0.04, 0.3, frame, 12, 2.5, 11.85);
    for (let i = 0; i < 16; i++) { const b = cyl(g, 0.05, 0.24, glow(['#7cf0c8', '#ffb347', '#f48fb1', '#9fd4ff'][i % 4], 1.4), 9.8 + i * 0.3, i < 8 ? 2.14 : 2.64, 11.85, 'y', 8); if (i >= 8) b.position.x -= 2.4; }
    const blender = cyl(g, 0.08, 0.3, std('#cfe6ff', { transparent: true, opacity: 0.5, roughness: 0.1 }), 11, 1.25, 9.6); void blender;
    this.grp.add(this.barista.root); this.barista.root.position.set(12, 0, 10.7); this.barista.root.rotation.y = Math.PI;
    const pot = std('#1b1b1e', { roughness: 0.4 }), leaf = std('#2f6d3a', { roughness: 0.8 });
    for (const [x, z] of [[-16.8, 10.8], [16.8, 10.8], [-16.8, -10.6], [16.8, -10.6], [-3.2, 10.8], [3.2, 10.8]]) { cyl(g, 0.35, 0.8, pot, x, 0.4, z); for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), leaf); l.scale.set(0.5, 1.6, 0.25); l.position.set(x + Math.cos(i) * 0.15, 1.4, z + Math.sin(i) * 0.15); l.rotation.set(Math.sin(i) * 0.5, i, Math.cos(i) * 0.5); g.add(l); } this.col(x - 0.4, x + 0.4, z - 0.4, z + 0.4); }
    // the glass entrance
    const glass = new THREE.MeshPhysicalMaterial({ color: '#9fb6c8', transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0.1 });
    box(g, 4.4, 3.1, 0.04, glass, 0, 1.55, 12.1); box(g, 0.08, 3.2, 0.12, gold, 0, 1.6, 12.08); box(g, 4.6, 0.1, 0.14, gold, 0, 3.15, 12.08);
    // walls
    this.col(-18.4, -17.8, -12.5, 12.5); this.col(17.8, 18.4, -12.5, 12.5); this.col(-18.4, 18.4, -12.5, -11.75); this.col(-18.4, 18.4, 11.85, 12.5);
    // the lights (only on while you're inside: they live in the hall)
    const hemi = new THREE.HemisphereLight('#fff1dc', '#2a2420', 0.65); g.add(hemi);
    for (const [x, z, i, c] of [[-9, -4, 26, '#ffe7c4'], [9, -4, 26, '#ffe7c4'], [-9, 6, 22, '#ffe0b8'], [9, 6, 22, '#ffe0b8'], [-5, -9.5, 18, '#fff4e2'], [5, -9.5, 18, '#fff4e2']] as const) {
      const l = new THREE.PointLight(c, i, 22, 1.3); l.position.set(x, z < -9 ? 3.6 : 5.6, z); g.add(l);
    }
  }

  private buildStation(d: Def, i: number) {
    const holder = new THREE.Group(); holder.position.set(d.x, 0, d.z); holder.rotation.y = d.yaw; this.grp.add(holder);
    const s: St = { ...d, i, holder, user: null, lines: [], pulleys: [], stacks: [] };
    const frame = std('#17181c', { metalness: 0.75, roughness: 0.3 }), chrome = std('#dde1e6', { metalness: 1, roughness: 0.12 }), pad = std('#121214', { roughness: 0.45 }), gold = std('#c9a24a', { metalness: 1, roughness: 0.22 });
    const plateM = std('#0e0e10', { roughness: 0.5 });
    const barbell = () => { const b = new THREE.Group(); cyl(b, 0.014, 2.2, chrome, 0, 0, 0, 'x', 10); for (const sx of [-1, 1]) { cyl(b, 0.026, 0.42, chrome, sx * 0.88, 0, 0, 'x', 10); for (let k = 0; k < 2; k++) { cyl(b, 0.225, 0.045, plateM, sx * (0.72 + k * 0.05), 0, 0, 'x', 28); cyl(b, 0.08, 0.05, gold, sx * (0.72 + k * 0.05), 0, 0, 'x', 16); } } holder.add(b); return b; };
    const dumbbell = () => { const b = new THREE.Group(); cyl(b, 0.016, 0.16, chrome, 0, 0, 0, 'x', 8); for (const sx of [-1, 1]) { cyl(b, 0.075, 0.1, plateM, sx * 0.13, 0, 0, 'x', 6); cyl(b, 0.04, 0.102, gold, sx * 0.13, 0, 0, 'x', 6); } holder.add(b); return b; };
    const stack = (x: number, z: number) => { box(holder, 0.34, 2.3, 0.08, frame, x, 1.15, z - 0.12); const m = box(holder, 0.3, 0.55, 0.2, plateM, x, 0.35, z); for (let k = 0; k < 6; k++) box(holder, 0.31, 0.012, 0.21, gold, x, 0.1 + k * 0.09, z); cyl(holder, 0.008, 2.2, chrome, x - 0.08, 1.15, z, 'y', 6); cyl(holder, 0.008, 2.2, chrome, x + 0.08, 1.15, z, 'y', 6); s.stacks.push(m); return m; };
    const line = () => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#2a2a2a' })); holder.add(l); s.lines.push(l); return l; };
    const pulley = (x: number, y: number, z: number) => { cyl(holder, 0.06, 0.04, chrome, x, y, z, 'x', 12); s.pulleys.push(new THREE.Vector3(x, y, z)); line(); };
    const benchPad = (w: number, l: number, y: number, z: number) => { box(holder, w, 0.09, l, pad, 0, y - 0.045, z); box(holder, w + 0.01, 0.012, l + 0.01, gold, 0, y - 0.095, z); box(holder, 0.08, y - 0.1, 0.08, frame, 0, (y - 0.1) / 2, z - l / 2 + 0.1); box(holder, 0.08, y - 0.1, 0.08, frame, 0, (y - 0.1) / 2, z + l / 2 - 0.1); };
    switch (i) {
      case 0: { benchPad(0.32, 1.1, 0.45, 0); for (const sx of [-1, 1]) { box(holder, 0.06, 1.35, 0.06, frame, sx * 0.58, 0.675, -0.1); box(holder, 0.1, 0.05, 0.1, chrome, sx * 0.55, 1.16, -0.07); } box(holder, 1.25, 0.06, 0.3, frame, 0, 0.03, -0.1); s.bar = barbell(); s.rest = new THREE.Vector3(0, 1.2, -0.07); break; }
      case 1: { for (const sx of [-1, 1]) { box(holder, 0.5, 2.45, 0.5, frame, sx * 1.7, 1.225, -0.35); stack(sx * 1.7, -0.05); pulley(sx * 1.6, 2.2, -0.1); } box(holder, 3.9, 0.12, 0.12, frame, 0, 2.5, -0.35); const h = new THREE.Group(); for (const sx of [-1, 1]) { const dh = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 14), chrome); dh.position.x = sx; h.add(dh); } s.handle = h; holder.add(h); break; }
      case 2: { benchPad(0.42, 0.42, 0.45, 0); box(holder, 0.38, 0.1, 0.12, pad, 0, 0.8, 0.32); box(holder, 0.06, 0.35, 0.06, frame, 0, 0.62, 0.38); stack(0, 0.85); box(holder, 0.1, 0.1, 1.0, frame, 0, 2.45, 0.45); pulley(0, 2.35, 0.12); const bar = new THREE.Group(); cyl(bar, 0.015, 1.15, chrome, 0, 0, 0, 'x', 8); for (const sx of [-1, 1]) cyl(bar, 0.022, 0.16, pad, sx * 0.5, -0.04, 0, 'y', 8); s.handle = bar; holder.add(bar); break; }
      case 3: { box(holder, 0.34, 0.09, 1.0, pad, 0, 0.375, -0.15); box(holder, 0.1, 0.33, 1.6, frame, 0, 0.165, 0.2); box(holder, 0.5, 0.35, 0.05, frame, 0, 0.2, 0.75); stack(0, 1.15); pulley(0, 0.62, 1.05); const v = new THREE.Group(); cyl(v, 0.014, 0.2, chrome, 0, 0, 0, 'x', 8); s.handle = v; holder.add(v); break; }
      case 4: { box(holder, 2.6, 0.03, 2.4, std('#6b4a2e', { roughness: 0.7 }), 0, 0.016, 0.2); s.bar = barbell(); s.rest = new THREE.Vector3(0, 0.225, 0.3); break; }
      case 5: { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(holder, 0.08, 2.4, 0.08, frame, sx * 0.65, 1.2, sz * 0.6); for (const sz of [-1, 1]) box(holder, 1.38, 0.08, 0.08, frame, 0, 2.4, sz * 0.6); for (const sx of [-1, 1]) { box(holder, 0.1, 0.08, 0.14, chrome, sx * 0.62, 1.4, -0.5); box(holder, 0.06, 0.06, 1.25, chrome, sx * 0.65, 0.8, 0); } box(holder, 2.6, 0.03, 2.4, std('#6b4a2e', { roughness: 0.7 }), 0, 0.016, 0); s.bar = barbell(); s.rest = new THREE.Vector3(0, 1.48, -0.5); break; }
      case 6: { benchPad(0.42, 0.5, 0.5, -0.05); const back = box(holder, 0.42, 0.75, 0.09, pad, 0, 0.92, -0.33); back.rotation.x = -0.15; stack(0.6, -0.15); const roller = cyl(holder, 0.055, 0.34, pad, 0, 0.18, 0.5, 'x', 12); s.pad = roller; for (const sx of [-1, 1]) box(holder, 0.04, 0.04, 0.25, chrome, sx * 0.27, 0.55, 0.05); break; }
      case 7: { benchPad(0.38, 0.42, 0.45, 0); box(holder, 0.38, 1.0, 0.09, pad, 0, 0.95, -0.27); box(holder, 0.39, 1.01, 0.012, gold, 0, 0.95, -0.322); s.dbs = [dumbbell(), dumbbell()]; s.rest = new THREE.Vector3(0.42, 0.08, 0.2); break; }
      case 8: case 9: { s.dbs = [dumbbell(), dumbbell()]; s.rest = new THREE.Vector3(0.45, 0.08, -0.2); break; }
      case 10: { box(holder, 0.5, 2.4, 0.3, frame, 0, 1.2, 0.72); stack(0, 0.55); pulley(0, 2.15, 0.48); const rope = new THREE.Group(); for (const sx of [-1, 1]) { const r = cyl(rope, 0.015, 0.22, std('#1a1a1a', { roughness: 0.9 }), sx * 0.05, -0.1, 0, 'y', 6); r.rotation.z = sx * 0.3; } s.handle = rope; holder.add(rope); break; }
      case 11: { for (const sx of [-1, 1]) { box(holder, 0.08, 2.5, 0.08, frame, sx * 0.68, 1.25, 0); box(holder, 0.2, 0.06, 0.5, pad, sx * 0.42, 1.25, 0.05); } cyl(holder, 0.018, 1.45, chrome, 0, 2.42, 0, 'x', 10); box(holder, 0.6, 0.6, 0.06, pad, 0, 1.4, -0.12); break; }
      default: { box(holder, 0.8, 0.16, 1.9, frame, 0, 0.08, 0.1); const bt = tex(64, 256, c => { c.fillStyle = '#151515'; c.fillRect(0, 0, 64, 256); c.fillStyle = '#262626'; for (let y = 0; y < 256; y += 16) c.fillRect(0, y, 64, 3); }, [1, 4]); s.belt = bt; box(holder, 0.6, 0.02, 1.7, new THREE.MeshStandardMaterial({ map: bt, roughness: 0.9 }), 0, 0.17, 0.1); for (const sx of [-1, 1]) box(holder, 0.05, 1.15, 0.05, frame, sx * 0.38, 0.65, 0.95); box(holder, 0.8, 0.35, 0.12, frame, 0, 1.3, 0.98); box(holder, 0.6, 0.25, 0.01, glow('#5ad1ff', 1.5), 0, 1.32, 0.915); break; }
    }
    // colliders (in the hall's frame; yaws are multiples of 90°)
    const c = Math.round(Math.cos(d.yaw)), sn = Math.round(Math.sin(d.yaw));
    for (const [x0, x1, z0, z1] of d.feet) {
      const pts = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => [d.x + x * c + z * sn, d.z - x * sn + z * c]);
      this.col(Math.min(...pts.map(p => p[0])), Math.max(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[1])));
    }
    this.st.push(s);
    this.propIdle(s);
  }

  // ------------------------------------------------------------------------------------------- bodies on stations
  private pose(L: Lifter, s: St, k: number, dt: number, partner: 'same' | 'spot' | null = null) {
    const r = L.root;
    if (partner === 'spot') { L.target = s.kind === 'run' ? CLAP(this.t) : SPOT; L.update(dt, 10); r.position.set(s.kind === 'lie' ? 0 : 1.25, 0, s.kind === 'lie' ? -0.95 : 0.25); r.rotation.set(0, s.kind === 'lie' ? 0 : -1.2, 0); return; }
    if (partner === 'same') { const j = lerpJ(s.a, s.b, k); j.hip = [0, 0]; j.knee = [0, 0]; L.target = j; L.update(dt, 16); r.position.set(1.35, 0, 0.1); r.rotation.set(0, 0, 0); this.holdDbs(L, null); return; }
    L.target = s.kind === 'run' ? runJ(this.t * (0.8 + k * 0.4)) : lerpJ(s.a, s.b, k); L.update(dt, s.kind === 'run' ? 20 : 16);
    if (s.kind === 'stand') { const h = L.hip[0].rotation.x, kn = L.knee[0].rotation.x; r.position.set(0, standDrop(h, kn), 0.46 * Math.sin(h) + 0.42 * Math.sin(h + kn)); r.rotation.set(0, 0, 0); }
    else if (s.kind === 'seat') { r.position.set(0, (s.seat ?? 0.45) + 0.1 - 0.92, 0); r.rotation.set(0, 0, 0); }
    else if (s.kind === 'lie') { r.rotation.set(-Math.PI / 2, 0, 0); r.position.set(0, (s.seat ?? 0.45) + 0.14, s.lieZ ?? 1.37); }
    else if (s.kind === 'hang') { r.position.set(0, s.seat ?? 0.35, 0); r.rotation.set(0, 0, 0); }
    else { r.position.set(0, 0.18 + Math.abs(Math.sin(this.t * 11)) * 0.04, 0.1); r.rotation.set(0, 0, 0); }
  }
  private holdDbs(L: Lifter, s: St | null) { if (s?.dbs) s.dbs.forEach((d, i) => { L.hands[i].add(d); d.position.set(0, -0.02, 0.01); d.rotation.set(0, 0, 0); }); }
  private propIdle(s: St) {
    if (s.bar && s.rest) { s.bar.position.copy(s.rest); s.bar.quaternion.identity(); }
    if (s.dbs && s.rest) s.dbs.forEach((d, i) => { s.holder.attach(d); d.position.set(s.rest!.x + (i ? 0.25 : 0), s.rest!.y, s.rest!.z); d.rotation.set(0, Math.PI / 2, 0); });
    s.stacks.forEach(m => (m.position.y = 0.35));
    const idle: Record<number, THREE.Vector3> = { 2: new THREE.Vector3(0, 1.95, 0.12), 3: new THREE.Vector3(0, 0.62, 0.95), 10: new THREE.Vector3(0, 1.75, 0.48) };
    if (s.handle) { const p = idle[s.i] ?? new THREE.Vector3(); s.handle.position.copy(p); if (s.i === 1) s.handle.children.forEach((h, k) => h.position.set(s.pulleys[k].x, s.pulleys[k].y - 0.5, s.pulleys[k].z)); }
    this.cables(s);
  }
  private cables(s: St) {
    s.lines.forEach((l, k) => {
      const end = s.i === 1 && s.handle ? s.handle.children[k].getWorldPosition(new THREE.Vector3()) : s.handle?.getWorldPosition(new THREE.Vector3());
      if (!end) return; s.holder.worldToLocal(end);
      const pos = l.geometry.getAttribute('position') as THREE.BufferAttribute; pos.setXYZ(0, s.pulleys[k].x, s.pulleys[k].y, s.pulleys[k].z); pos.setXYZ(1, end.x, end.y, end.z); pos.needsUpdate = true; l.geometry.computeBoundingSphere();
    });
  }
  /** Props follow the hands of whoever is on the station. */
  private propUse(s: St, L: Lifter, k: number, dt: number) {
    L.root.updateMatrixWorld(true);
    const hw = L.hands.map(h => s.holder.worldToLocal(h.getWorldPosition(new THREE.Vector3())));
    const mid = hw[0].clone().add(hw[1]).multiplyScalar(0.5);
    if (s.prop === 'barbell' && s.bar) { s.bar.position.copy(mid); s.bar.position.y = Math.max(0.225, mid.y); const dir = hw[1].clone().sub(hw[0]); dir.y *= 0.3; s.bar.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.lengthSq() > 1e-4 ? dir.normalize() : new THREE.Vector3(1, 0, 0)); }
    if (s.prop === 'squatbar' && s.bar) { const b = s.holder.worldToLocal(L.back.getWorldPosition(new THREE.Vector3())); s.bar.position.copy(b); s.bar.quaternion.identity(); }
    if (s.handle && s.i !== 1) { s.handle.position.copy(mid); }
    if (s.i === 1 && s.handle) s.handle.children.forEach((h, j) => h.position.copy(hw[j]));
    if (s.pad) { const f = L.feet.map(ft => s.holder.worldToLocal(ft.getWorldPosition(new THREE.Vector3()))); s.pad.position.set(0, (f[0].y + f[1].y) / 2 + 0.06, (f[0].z + f[1].z) / 2 - 0.02); }
    s.stacks.forEach(m => (m.position.y = 0.35 + k * 0.38));
    if (s.belt) s.belt.offset.y -= dt * (1.5 + k);
    this.cables(s);
  }

  // ------------------------------------------------------------------------------------------- in and out
  enter() {
    this.active = true; this.grp.visible = true; this.mode = 'free'; this.modal = false;
    const P = this.P; P.pos.set(Y.x, 0, Y.z + 9.5); P.yaw = 0; P.pitch = -0.04; P.frozen = false; P.eyeOverride = null; P.lift = 0; P.roll = 0;
    this.scene.fog = null; this.hud.classList.remove('hidden'); this.drawHud();
    this.st.forEach(s => { s.user = null; this.propIdle(s); });
    this.crew = this.host.crew(); this.bros = this.crew.omar ? this.allBros.slice() : this.allBros.slice(0, 4);
    if (this.crew.omar) { const L = this.omarBro.L; this.grp.attach(L.root); L.root.scale.setScalar(1); L.root.rotation.set(0, 0, 0); }
    this.placeWatchers();
    this.bros.forEach((b, i) => { b.mode = 'rest'; b.st = -1; this.seat(b, BRO_START[i]); b.t = i * 6; b.dur = 22 + i * 5; b.L.root.visible = true; b.L.showTag(true); });
    this.setHot('gym-mirror', new THREE.Vector3(0, 2, -11.6), new THREE.Vector3(29, 3.2, 0.6));
    this.setHot('gym-exit', new THREE.Vector3(0, 1.4, 11.7), new THREE.Vector3(4.2, 2.8, 0.6));
    this.setHot('gym-bar', new THREE.Vector3(12, 1.1, 9.7), new THREE.Vector3(5, 0.5, 0.9));
    this.st.forEach(s => this.setHot('gym-st-' + s.i, new THREE.Vector3(s.x, 1.0, s.z), new THREE.Vector3(1.5, 2, 1.5)));
    this.g.ui.toast('APEX 7★ Fitness. E on any machine to train it · T shirt off · Y flex · P mirror pic with the boys');
    const famHere = this.watchers.length > 0;
    setTimeout(() => this.broSay(this.bros[0], famHere ? 'YOOO! He brought the WHOLE family! Respect! Hello, auntie! Bro, full sesh today, let\'s show them!' : this.crew.omar ? 'YOOO! He\'s here, and he brought Omar! Five of us! Full sesh, let\'s GO!' : 'YOOO! He\'s here! Bro, it\'s chest and everything day. Let\'s get this full sesh done!', true), 1500);
    if (this.crew.omar) setTimeout(() => this.active && this.broSay(this.omarBro, 'I\'ll take the curls. Then we spot each other on bench. Deal?', false), 4200);
    if (famHere) setTimeout(() => { const w = this.watchers.find(x => x.who === 'mom') ?? this.watchers.find(x => x.who !== 'kitty'); if (w && this.active) this.famSay(w.who, w.who === 'mom' ? 'We\'ll sit here. Don\'t mind us. And NOTHING too heavy.' : w.who === 'dad' ? 'Go on. Show me what I\'m paying for.' : 'I\'m filming EVERYTHING.'); }, 6500);
  }
  /** The family who came along sit on the bench by the door (Omar trains with the bros instead). */
  private placeWatchers() {
    this.watchers = []; const f = this.host.fam, c = this.crew;
    const add = (who: 'mom' | 'dad' | 'karma' | 'kitty', obj: THREE.Group, x: number, y: number, z: number) => { this.grp.attach(obj); obj.visible = true; obj.position.set(x, y, z); obj.rotation.set(0, Math.PI, 0); obj.scale.setScalar(1); this.watchers.push({ who, obj, hot: this.hots.find(h => h.id === 'gym-fam-' + who)! }); };
    if (c.mom) { add('mom', f.mom.root, -8.3, 0.05, 9.0); f.mom.body.position.y = -0.48; f.mom.feet.forEach(x => (x.visible = false)); f.mom.arms.forEach((a, i) => a.rotation.set(-0.7, 0, (i ? -1 : 1) * 0.3)); }
    if (c.kitty) add('kitty', f.kitty.root, -7.5, 0.48, 9.0);
    if (c.dad) { add('dad', f.dad.root, -6.7, 0.05, 9.0); f.dad.body.position.y = -0.48; f.dad.arms.forEach((a, i) => a.rotation.set(-0.6, 0, (i ? -1 : 1) * 0.35)); }
    if (c.karma) { add('karma', f.girl.root, -5.6, 0, 8.6); f.girl.seated.forEach(x => (x.visible = false)); f.girl.legs.forEach(l => { l.visible = true; l.rotation.x = 0; }); f.girl.body.position.set(0, 0.84, 0); }
    for (const w of this.watchers) w.hot.box.setFromCenterAndSize(w.obj.getWorldPosition(new THREE.Vector3()).setY(w.who === 'kitty' ? 0.6 : 1.0), w.who === 'kitty' ? new THREE.Vector3(0.5, 0.5, 0.5) : new THREE.Vector3(0.7, 1.4, 0.7));
  }
  private famSay(who: string, line: string) {
    if (who === 'kitty') { this.A.meow(Y.clone().add(new THREE.Vector3(-7.5, 0.6, 9))); return; }
    const name = who === 'mom' ? 'Mom' : who === 'dad' ? 'Dad' : 'Karma';
    speak(line, { who: name, lang: 'en', pitch: who === 'mom' ? 1.0 : who === 'dad' ? 0.6 : 1.35, rate: 1.05, volume: 0.8 }); this.g.ui.say(`: \"${line}\"`);
  }
  private famCheer() { const w = this.watchers.filter(x => x.who !== 'kitty'); if (!w.length || Math.random() < 0.4) return; const p = w[Math.floor(Math.random() * w.length)], l = FAM_CHEER[p.who]; setTimeout(() => this.active && this.famSay(p.who, l[Math.floor(Math.random() * l.length)]), 2200); }
  private updateWatchers(dt: number) {
    if (!this.watchers.length) return;
    const me = this.myLocal(), t = this.t, f = this.host.fam;
    for (const w of this.watchers) { const p = w.obj.position, face = Math.atan2(me.x - p.x, me.z - p.z); w.obj.rotation.y = turn(w.obj.rotation.y, face, dt * 1.5); }
    if (this.crew.karma) { f.girl.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 2 + i) * 0.08)); f.girl.root.position.y = Math.abs(Math.sin(t * 1.3)) * 0.02; }
    if (this.crew.kitty) { f.kitty.tailPivot.rotation.y = Math.sin(t * 2.2) * 0.4; f.kitty.head.rotation.y = Math.sin(t * 0.7) * 0.4; }
    this.famCd -= dt;
    if (this.famCd <= 0 && this.mode === 'free' && !this.modal) { this.famCd = 35 + Math.random() * 25; const pool = this.watchers.filter(x => x.who !== 'kitty'); const w = pool[Math.floor(Math.random() * pool.length)]; if (w) { const l = FAM_LINES[w.who]; this.famSay(w.who, l[Math.floor(Math.random() * l.length)]); } else this.famSay('kitty', ''); }
  }
  exit() {
    if (this.watchers.length || this.crew.omar) { // give the family and Omar back to the outing
      const f = this.host.fam;
      for (const w of this.watchers) { this.scene.attach(w.obj); w.obj.visible = false; w.obj.rotation.set(0, 0, 0); }
      f.mom.body.position.y = 0; f.mom.feet.forEach(x => (x.visible = true)); f.dad.body.position.y = 0; f.girl.root.position.y = 0;
      if (this.crew.omar) { const s = this.st[this.omarBro.st]; if (s && s.user === this.allBros.indexOf(this.omarBro)) { s.user = null; this.propIdle(s); } this.omarBro.st = -1; this.scene.attach(this.omarBro.L.root); this.omarBro.L.root.visible = false; this.omarBro.L.root.rotation.set(0, 0, 0); this.omarBro.L.showTag(false); }
      this.watchers = []; this.crew = { omar: false, mom: false, dad: false, karma: false, kitty: false };
    }
    this.active = false; this.grp.visible = false; this.mode = 'free'; this.modal = false;
    this.hud.classList.add('hidden'); this.setEl.classList.add('hidden'); this.closeStory(); document.body.classList.remove('lifting');
    this.hots.forEach(h => h.box.makeEmpty());
  }
  private setHot(id: string, c: THREE.Vector3, size: THREE.Vector3) { this.hots.find(h => h.id === id)!.box.setFromCenterAndSize(c.clone().add(Y), size); }
  /** Mid-set, posing for a photo or flexing: no chatting. */
  get busy() { return this.active && this.mode !== 'free'; }
  /** Staff you can talk to (talk.ts). */
  talkers(): Talker[] { if (!this.active) return []; const t = personTalker('gym-barista', this.barista, PERSONAS.barista, 'making protein shakes behind the bar'); return t ? [t] : []; }
  prompt(id: string) {
    if (id.startsWith('gym-st-')) { const s = this.st[+id.slice(7)]; return `Train · ${s.name}${s.group === 'cardio' ? ' (warm-up)' : ` (${GNAME[s.group]})`}`; }
    if (id.startsWith('gym-bro-')) return this.bros[+id.slice(8)] ? `Talk · ${this.bros[+id.slice(8)].name}` : '';
    if (id.startsWith('gym-fam-')) { const w = id.slice(8); return w === 'kitty' ? 'Pet · the kitty (on the bench)' : `Talk · ${w === 'mom' ? 'Mom' : w === 'dad' ? 'Dad' : 'Karma'}`; }
    if (id === 'gym-mirror') return 'Mirror · flex or take a pic';
    if (id === 'gym-exit') return 'Leave · back to the car';
    if (id === 'gym-bar') return 'Protein bar · free shakes for members';
    return '';
  }
  interact(id: string) {
    if (this.modal || this.mode !== 'free') return;
    if (id.startsWith('gym-st-')) return this.stationAsk(+id.slice(7));
    if (id.startsWith('gym-bro-')) { if (this.bros[+id.slice(8)]) this.broAsk(+id.slice(8)); return; }
    if (id.startsWith('gym-fam-')) { const w = id.slice(8); if (w === 'kitty') { this.A.purr(); this.g.ui.say('The kitty lies on the gym bench like she owns a membership. She purrs at the clanking.'); } else { const l = FAM_LINES[w]; this.famSay(w, l[Math.floor(Math.random() * l.length)]); } return; }
    if (id === 'gym-mirror') return this.g.ui.choose('The mirror wall. Perfect lighting.', ['Flex', 'Mirror pic with the boys', 'Mirror pic, just me', this.shirtOff ? 'Shirt back on' : 'Take the shirt off'], i => { if (i === 0) this.flexAsk(); else if (i === 1) this.startPhoto(true); else if (i === 2) this.startPhoto(false); else if (i === 3) this.toggleShirt(); }, 12000);
    if (id === 'gym-exit') return this.leaveAsk();
    if (id === 'gym-bar') return this.g.ui.choose('The protein bar', ['Chocolate whey shake', 'Mango and banana smoothie', 'Black coffee (pre-workout)', 'Nothing'], i => {
      if (i < 0 || i > 2) return; this.A.hum(this.barista.root.getWorldPosition(new THREE.Vector3()).setY(1.2), 1.6, 300, 1, 0.08); this.A.chime();
      GROUPS.forEach(gp => (this.me.pump[gp] = Math.min(1, this.me.pump[gp] + 0.04))); this.drawHud();
      speak(['one chocolate shake, extra scoop, coming up.', 'one mango smoothie. good choice, champ.', 'black coffee. you are going to see through time.'][i], { who: 'barista', lang: 'en', pitch: 1.05, rate: 1.05, volume: 0.75 });
      this.host.popup(['protein! +pump', 'so fresh! +pump', 'ENERGY! +pump'][i]);
    }, 12000);
  }
  leaveAsk() {
    if (this.modal || this.mode !== 'free') return;
    this.g.ui.choose(this.sessionDone ? 'Full sesh done. Leave the gym?' : `Leave already? ${this.trained()}/7 muscle groups trained.`, ['Back to the car', 'Not yet'], i => {
      if (i !== 0) return;
      this.broSay(this.bros[1], this.sessionDone ? 'Good sesh, bro! Same time tomorrow!' : 'Leaving?! We didn\'t even hit everything!', false);
      this.host.leave();
    }, 12000);
  }
  private trained() { return GROUPS.filter(g => this.me.pump[g] >= 0.5).length; }

  // ------------------------------------------------------------------------------------------- shirt, flex
  toggleShirt() {
    if (this.modal) return;
    this.shirtOff = !this.shirtOff; this.me.setTop(!this.shirtOff); this.drawHud();
    this.A.hum(null, 0.4, 900, 1, 0.05);
    if (this.shirtOff) { this.host.popup('SHIRT OFF', true); const b = this.nearBro(12); if (b) this.broSay(b, SHIRT[Math.floor(Math.random() * SHIRT.length)], true); else this.g.ui.say('Shirt off. Shredded. Lean. The lighting does the rest.'); }
    else this.g.ui.say('Shirt back on. For now.');
  }
  flexAsk() {
    if (this.modal || this.mode !== 'free') return;
    this.g.ui.choose('Pick a pose for the mirror', FLEX, i => {
      if (i < 0) return; this.mode = 'flex'; this.flexT = 4; this.me.target = FLEX_POSE[i]; this.me.face(true);
      this.A.thud(this.P.pos.clone().setY(1), 0.15, 120);
      const b = this.nearBro(8); if (b) setTimeout(() => this.broSay(b, ['Look at that ' + FLEX[i].toLowerCase() + '! Insane!', 'Bro, the separation!', 'Stage ready, I swear!'][i % 3], false), 600);
    }, 12000);
  }

  // ------------------------------------------------------------------------------------------- sets
  private stationAsk(i: number) {
    const s = this.st[i], used = typeof s.user === 'number' ? this.bros[s.user] : null;
    const free = this.bros.filter(b => b.mode !== 'partner' && b.mode !== 'join');
    const partner = free.sort((a, b) => a.pos.distanceTo(this.myLocal()) - b.pos.distanceTo(this.myLocal()))[0];
    const opts = [`Working set · ${s.weights[0]}`, `Heavy set · ${s.weights[1]}`, `PR attempt · ${s.weights[2]}`];
    if (partner) opts.push(`Train with ${partner.name}`);
    opts.push('Not now');
    this.g.ui.choose(`${s.name}${s.group === 'cardio' ? ' · warm-up' : ` · ${GNAME[s.group]}`}${used ? ` · ${used.name} is on it` : ''}`, opts, k => {
      if (k < 0 || k >= opts.length - 1) return;
      if (used) { this.broSay(used, 'All yours, bro. I\'m done here.', false); this.leaveStation(used); this.walkAway(used); }
      if (k === 3 && partner) { this.g.ui.choose(`Training with ${partner.name}. How heavy?`, [`Working set · ${s.weights[0]}`, `Heavy set · ${s.weights[1]}`, `PR attempt · ${s.weights[2]}`], w => { if (w >= 0) this.startSet(i, w, partner); }, 12000); return; }
      this.startSet(i, k, null);
    }, 12000);
  }
  private startSet(i: number, level: number, partner: Bro | null) {
    const s = this.st[i]; if (s.user !== null && s.user !== 'me') return;
    s.user = 'me'; this.mode = 'set'; this.modal = true;
    const S = this.set; Object.assign(S, { s: i, level, rep: 0, reps: s.group === 'cardio' ? 8 : 10, anim: -1, grind: false, w: [0.26, 0.17, 0.1][level], sp: [2.3, 2.9, 3.5][level], ph: Math.random() * 6, gain: [0.075, 0.09, 0.12][level], partner: partner ? this.bros.indexOf(partner) : -1, grinds: 0, done: false });
    S.zone = 0.3 + Math.random() * 0.4;
    this.grp.attach(this.me.root); s.holder.add(this.me.root); this.me.root.visible = true; this.me.face(false);
    if (s.prop === 'dumbbells') this.holdDbs(this.me, s);
    if (partner) { this.leaveStation(partner); partner.mode = 'join'; partner.path = this.route(partner.pos, s.holder.localToWorld(new THREE.Vector3(s.buddy === 'same' ? 1.35 : 1.25, 0, s.kind === 'lie' ? -0.95 : 0.2)).sub(Y)); this.broSay(partner, s.buddy === 'same' ? 'Let\'s go, same weight, together!' : 'I got you, bro. I\'m spotting. All you.', false); }
    this.P.frozen = true; document.body.classList.add('lifting');
    this.setEl.classList.remove('hidden'); this.drawSet();
    this.A.click(this.P.camera.position.clone(), 600, 0.2);
  }
  private lift() {
    const S = this.set; if (this.mode !== 'set' || S.anim >= 0 || S.done) return;
    const m = 0.5 + 0.5 * Math.sin(S.ph), good = Math.abs(m - S.zone) < S.w / 2;
    S.grind = !good; S.anim = 0; if (!good) S.grinds++;
    const s = this.st[S.s];
    this.A.clank(s.holder.getWorldPosition(new THREE.Vector3()).setY(0.8), good ? 0.3 : 0.45);
    if (!good) { this.host.popup('GRIND!'); const b = this.helper() ?? this.nearBro(10); if (b && S.grinds <= 2) this.broSay(b, GRIND[Math.floor(Math.random() * GRIND.length)], true); }
  }
  private repDone() {
    const S = this.set, s = this.st[S.s]; S.rep++; this.stats.reps++;
    const g = s.group, mult = S.partner >= 0 ? 1.25 : 1;
    this.g.body?.burn(g === 'cardio' ? 6 : [3.5, 5, 7][S.level] ?? 4); // every rep costs energy: heavier costs more
    if (g !== 'cardio') this.me.pump[g] = Math.min(1, this.me.pump[g] + (S.grind ? 0.035 : S.gain) * mult);
    else GROUPS.forEach(gp => (this.me.pump[gp] = Math.min(1, this.me.pump[gp] + 0.006)));
    this.drawHud(); this.drawSet();
    if (!S.grind) { this.host.popup(S.rep >= S.reps - 1 ? 'ONE MORE!' : `${S.rep}`); this.A.tone(null, 520 + S.rep * 40, 0.08, 0.04, 'square'); }
    if (S.level === 2 && S.grinds >= 3) { this.endSet(false); return; }
    if (S.rep === 6 && S.partner >= 0) this.broSay(this.bros[S.partner], HYPE[Math.floor(Math.random() * HYPE.length)], true);
    if (S.rep >= S.reps) this.endSet(true);
    S.zone = 0.25 + Math.random() * 0.5;
  }
  private endSet(ok: boolean) {
    const S = this.set, s = this.st[S.s]; S.done = true; this.stats.sets++;
    const helper = this.helper();
    if (ok) {
      const pr = S.level === 2; if (pr) this.stats.prs++;
      this.A.tune(null, pr ? [523, 659, 784, 1046] : [523, 784], 0.12, 0.05, 'square');
      this.host.popup(s.group === 'cardio' ? 'WARMED UP!' : `${GNAME[s.group as Group].toUpperCase()} PUMP ${Math.round(this.me.pump[s.group as Group] * 100)}%`, true);
      const b = helper ?? this.nearBro(14);
      if (b) this.broSay(b, pr ? 'NEW PR! NEW PR! THAT WAS ' + s.weights[2].toUpperCase() + '!' : DONE[Math.floor(Math.random() * DONE.length)], pr);
      this.famCheer();
    } else {
      this.A.clank(s.holder.getWorldPosition(new THREE.Vector3()).setY(0.5), 0.9); this.A.thud(s.holder.getWorldPosition(new THREE.Vector3()).setY(0.5), 0.5, 60); this.host.popup('FAILED REP', true);
      if (helper) this.broSay(helper, 'GOT IT, GOT IT! I got the bar! ...Too heavy today. Next time.', true); else this.g.ui.say('The bar wins this one. Next time.');
    }
    setTimeout(() => this.finishSet(), 1300);
  }
  private finishSet() {
    const S = this.set, s = this.st[S.s]; if (!s) return;
    s.user = null; this.propIdle(s); this.grp.attach(this.me.root); this.me.root.visible = false;
    this.setEl.classList.add('hidden'); document.body.classList.remove('lifting'); this.mode = 'free'; this.modal = false; this.P.frozen = false;
    const out = s.holder.localToWorld(new THREE.Vector3(s.kind === 'lie' ? 1.2 : 0, 0, s.kind === 'lie' ? 0 : -1.4)); // step off facing the machine
    if (!this.blocked(out.x, out.z)) this.P.pos.set(out.x, 0, out.z);
    this.P.yaw = Math.atan2(-(s.holder.position.x + Y.x - this.P.pos.x), -(s.holder.position.z + Y.z - this.P.pos.z)); this.P.pitch = -0.1;
    const h = this.helper(); if (h) { this.free(h); h.mode = 'rest'; h.t = 0; h.dur = 4; }
    S.s = -1; S.partner = -1;
    if (!this.sessionDone && this.trained() === 7) this.sessionComplete();
  }
  private helper() { return this.set.partner >= 0 ? this.bros[this.set.partner] : null; }
  private sessionComplete() {
    this.sessionDone = true; this.drawHud();
    this.A.tune(null, [523, 659, 784, 1046, 1318], 0.14, 0.06, 'square');
    this.host.popup('FULL GYM SESH COMPLETE', true);
    this.g.ui.say(`Full session: ${this.stats.sets} sets, ${this.stats.reps} reps, ${this.stats.prs} PR${this.stats.prs === 1 ? '' : 's'}. Every muscle group pumped. I am so shredded right now.`);
    this.bros.forEach((b, i) => setTimeout(() => { if (i === 0) this.broSay(b, 'FULL SESH DONE! MIRROR PIC! NOW! EVERYBODY TO THE MIRROR!', true); }, 1200 + i * 400));
  }
  private drawSet() {
    const S = this.set, s = this.st[S.s]; if (!s) return;
    this.setEl.querySelector('.gst')!.textContent = `${s.name} · ${s.weights[S.level]}${S.partner >= 0 ? ` · with ${this.bros[S.partner].name}` : ''}`;
    this.setEl.querySelector('.gsr')!.textContent = `Rep ${Math.min(S.rep + 1, S.reps)} / ${S.reps}${S.level === 2 ? ` · grinds ${S.grinds}/3` : ''}`;
    const z = this.setEl.querySelector<HTMLElement>('.z')!; z.style.left = ((S.zone - S.w / 2) * 100) + '%'; z.style.width = (S.w * 100) + '%';
  }
  private drawHud() {
    this.hud.querySelectorAll<HTMLElement>('[data-g]').forEach(e => { const g = e.dataset.g as Group; if (!GROUPS.includes(g)) return; const p = this.me.pump[g]; (e.querySelector('u') as HTMLElement).style.width = (p * 100) + '%'; e.classList.toggle('ok', p >= 0.5); });
    this.hud.querySelector('.gs')!.textContent = this.sessionDone ? '★ FULL SESH COMPLETE' : `${this.trained()} / 7 groups trained`;
    this.hud.querySelector('[data-g="shirt"]')!.innerHTML = `👕 ${this.shirtOff ? 'Shirt on' : 'Shirt off'} <kbd>T</kbd>`;
  }

  // ------------------------------------------------------------------------------------------- the bros
  private myLocal() { return this.P.pos.clone().sub(Y); }
  private nearBro(r: number) { const me = this.myLocal(); return this.bros.filter(b => b.pos.distanceTo(me) < r).sort((a, b) => a.pos.distanceTo(me) - b.pos.distanceTo(me))[0]; }
  private broSay(b: Bro, line: string, loud: boolean) {
    speak(line.toLowerCase(), { who: b.name, lang: 'en', pitch: b.voice + (loud ? 0.15 : 0), rate: loud ? 1.25 : 1.05, volume: loud ? 1 : 0.8 });
    this.g.ui.say(`${b.name}: "${line}"`);
  }
  private seat(b: Bro, i: number) {
    const s = this.st[i]; if (!s || s.user !== null) return false;
    s.user = this.bros.indexOf(b); b.st = i; b.mode = 'train'; b.t = 0; b.dur = 20 + Math.random() * 18;
    s.holder.add(b.L.root); b.L.root.position.set(0, 0, 0); if (s.prop === 'dumbbells') this.holdDbs(b.L, s);
    b.pos.set(s.x, 0, s.z); return true;
  }
  private leaveStation(b: Bro) {
    const s = this.st[b.st]; if (s && s.user === this.bros.indexOf(b)) { s.user = null; this.propIdle(s); }
    this.free(b); b.st = -1;
  }
  /** Back into the hall's frame, standing. */
  private free(b: Bro) {
    const r = b.L.root; this.grp.attach(r); r.position.y = 0; const e = new THREE.Euler().setFromQuaternion(r.quaternion, 'YXZ'); r.rotation.set(0, e.y, 0);
    b.pos.set(r.position.x, 0, r.position.z); b.yaw = e.y;
  }
  private route(a: THREE.Vector3, t: THREE.Vector3) { const lane = -2; return [new THREE.Vector3(a.x, 0, lane), new THREE.Vector3(t.x, 0, lane), t.clone().setY(0)]; }
  private walkAway(b: Bro) {
    const free = this.st.filter(s => s.user === null && s.i !== this.set.s && s.group !== 'cardio');
    const s = free[Math.floor(Math.random() * free.length)]; if (!s) { b.mode = 'rest'; b.t = 0; b.dur = 8; return; }
    b.mode = 'walk'; b.path = this.route(b.pos, new THREE.Vector3(s.x, 0, s.z)); b.st = -1; (b as Bro & { goal?: number }).goal = s.i;
  }
  broAsk(i: number) {
    const b = this.bros[i];
    this.g.ui.choose(`${b.name}${b.mode === 'train' && this.st[b.st] ? ` · on the ${this.st[b.st].name.toLowerCase()}` : ''}`, ['What\'s up, bro?', 'Rate my physique', 'Mirror pic with the boys', 'Spot me on the bench'], k => {
      if (k === 0) this.broSay(b, Math.random() < 0.4 ? OWN[i] : TALK[Math.floor(Math.random() * TALK.length)], false);
      else if (k === 1) { const avg = GROUPS.reduce((a, g) => a + this.me.pump[g], 0) / 7; this.broSay(b, this.shirtOff ? (avg > 0.6 ? 'Ten out of ten. Shredded. Lean. Veins everywhere. I\'m jealous, bro.' : 'Lean, bro. Really lean. Get the pump going and you\'re a ten.') : 'I can\'t rate a T-shirt, bro. Shirt off first.', false); }
      else if (k === 2) this.startPhoto(true);
      else if (k === 3) { if (this.st[0].user === null || this.st[0].user === i) { if (this.st[0].user === i) this.leaveStation(b); this.startSet(0, 1, b); } else this.broSay(b, 'Bench is taken right now, bro. Pick something else.', false); }
    }, 12000);
  }
  private updateBros(dt: number) {
    const me = this.myLocal();
    this.chatCd -= dt;
    this.bros.forEach((b, i) => {
      b.t += dt; b.talkCd -= dt;
      const L = b.L, s = this.st[b.st];
      if (b.mode === 'train' && s) {
        const cyc = (b.t % 2.8) / 2.8, k = b.t % 20 > 15 ? 0 : 0.5 - 0.5 * Math.cos(cyc * Math.PI * 2); // reps, then a breather
        this.pose(L, s, s.kind === 'run' ? 0.5 : k, dt); this.propUse(s, L, k, dt);
        L.face(k > 0.85);
        if (b.t > b.dur && this.mode !== 'photo') { this.leaveStation(b); this.walkAway(b); }
      } else if (b.mode === 'walk' || b.mode === 'join' || b.mode === 'line') {
        const tgt = b.path[0];
        if (!tgt) {
          if (b.mode === 'walk') { const goal = (b as Bro & { goal?: number }).goal ?? -1; if (!this.seat(b, goal)) { b.mode = 'rest'; b.t = 0; b.dur = 5; } }
          else if (b.mode === 'join') { b.mode = 'partner'; const st = this.st[this.set.s]; if (st) { st.holder.add(L.root); } }
          else { b.mode = 'pose'; L.root.rotation.y = Math.PI; }
          return;
        }
        const d = tgt.clone().sub(b.pos); d.y = 0; const dist = d.length(), sp = b.mode === 'walk' ? 1.4 : b.mode === 'line' ? 4 : 2.6;
        if (dist < 0.08) { b.path.shift(); return; }
        b.pos.addScaledVector(d.normalize(), Math.min(dist, sp * dt)); b.yaw = turn(b.yaw, Math.atan2(d.x, d.z), dt * 8);
        L.root.position.set(b.pos.x, Math.abs(Math.sin(b.t * 7.5)) * 0.02, b.pos.z); L.root.rotation.set(0, b.yaw, 0); L.target = walkJ(b.t * (sp / 1.4)); L.update(dt, 12); L.face(false);
      } else if (b.mode === 'partner') {
        const st = this.st[this.set.s];
        if (!st || this.mode !== 'set') { this.free(b); b.mode = 'rest'; b.t = 0; b.dur = 3; }
        else this.pose(L, st, this.repK(), dt, st.buddy);
      } else if (b.mode === 'pose') {
        const pz = FLEX_POSE[(this.photo?.pose ?? 0)];
        L.target = this.photo && this.photo.step >= 1 ? (i % 2 && this.photo.pose === 3 ? FLEX_POSE[0] : pz) : RELAX; L.update(dt, 8); L.face(!!this.photo && this.photo.step >= 1);
      } else { // rest: stand around, drink water, look at you
        L.target = { sh: [-0.1, 0, -0.18], el: [i % 2 ? -1.9 : -0.3, 0, 0] }; L.update(dt, 6);
        if (b.L.root.parent === this.grp) { const face = Math.atan2(me.x - b.pos.x, me.z - b.pos.z); if (b.pos.distanceTo(me) < 5) { b.yaw = turn(b.yaw, face, dt * 3); L.root.rotation.y = b.yaw; } }
        if (b.t > b.dur) this.walkAway(b);
      }
      // chatting when you walk up (normal voice)
      if (this.mode === 'free' && !this.modal && b.talkCd <= 0 && this.chatCd <= 0 && b.pos.distanceTo(me) < 2.6) { b.talkCd = 30; this.chatCd = 9; const p = personaFor(b.name); if (!p || !this.g.talk?.banter(p, [p], 'APEX, a luxury gym', b.mode === 'train' ? 'between sets' : 'resting between sets', (_q, text) => { if (this.active) this.broSay(b, text, false); }, 0)) this.broSay(b, Math.random() < 0.35 ? OWN[i] : TALK[(i * 3 + Math.floor(this.t)) % TALK.length], false); }
      const w = L.root.getWorldPosition(new THREE.Vector3()); b.hot.box.setFromCenterAndSize(w.setY(1.1), new THREE.Vector3(0.9, 2.1, 0.9));
    });
  }
  private repK() { const S = this.set; if (S.anim < 0) return 0; const dur = S.grind ? 2.2 : 1.1, u = S.anim / dur, up = S.grind ? 0.6 : 0.42; return u < up ? Math.sin((u / up) * Math.PI / 2) : Math.cos(((u - up) / (1 - up)) * Math.PI / 2); }

  // ------------------------------------------------------------------------------------------- mirror pics + the story
  photoAsk() { if (this.modal || this.mode !== 'free') return; this.g.ui.choose('Mirror pic', ['With the boys', 'Just me'], i => { if (i >= 0) this.startPhoto(i === 0); }, 10000); }
  private startPhoto(withBros: boolean) {
    if (this.modal || this.mode !== 'free') return;
    this.mode = 'photo'; this.modal = true;
    const at = new THREE.Vector3(6, 0, -9.2); this.photo = { at, t: 0, step: 0, pose: 0, withBros };
    this.P.pos.set(Y.x + at.x, 0, Y.z + at.z); this.P.yaw = 0; this.P.pitch = -0.02; this.P.frozen = true;
    this.grp.attach(this.me.root); this.me.root.position.copy(at); this.me.root.rotation.set(0, Math.PI, 0);
    if (withBros) {
      const spots = [[5.05, -9.3], [6.95, -9.3], [4.15, -9.05], [7.85, -9.05], [6.0, -8.7]];
      this.bros.forEach((b, i) => { if (b.mode === 'partner') this.grp.attach(b.L.root); this.leaveStation(b); b.mode = 'line'; b.path = [new THREE.Vector3(b.pos.x, 0, -6), new THREE.Vector3(spots[i][0], 0, -6), new THREE.Vector3(spots[i][0], 0, spots[i][1])]; });
      this.broSay(this.bros[0], 'MIRROR PIC! Everybody line up! Ziad, you\'re blocking my lats!', true);
    }
    this.g.ui.toast(withBros ? 'The boys are lining up…' : 'Strike a pose…');
  }
  private photoUpdate(dt: number) {
    const p = this.photo!; p.t += dt;
    // phone up in the right hand; the left arm does the pose
    const pose = FLEX_POSE[p.pose], j = full(pose);
    this.me.target = p.step >= 1 ? { ...pose, sh: [-1.3, 0.2, -0.35], el: [-1.0, 0, 0.3], shL: j.shL, elL: j.elL } : { sh: [-1.3, 0.2, -0.35], el: [-1.0, 0, 0.3] };
    this.me.phone.visible = true; this.me.update(dt, 8); this.me.face(p.step >= 1);
    this.P.yaw = 0; this.P.pitch += (-0.03 - this.P.pitch) * Math.min(1, dt * 3);
    if (p.step === 0) {
      const ready = !p.withBros || this.bros.every(b => b.mode === 'pose') || p.t > 9;
      if (ready) { p.step = 0.5; if (p.withBros) this.bros.forEach(b => { if (b.mode !== 'pose') { const end = b.path[b.path.length - 1]; if (end) b.pos.copy(end); b.L.root.position.set(b.pos.x, 0, b.pos.z); b.L.root.rotation.set(0, Math.PI, 0); b.path = []; b.mode = 'pose'; } }); this.g.ui.choose('Everybody pose!', FLEX, i => { p.pose = Math.max(0, i); p.step = 1; p.t = 0; }, 12000); }
    } else if (p.step === 1) {
      const n = 3 - Math.floor(p.t); if (Math.floor(p.t - dt) !== Math.floor(p.t) && n > 0) { this.host.popup(String(n), true); this.A.tone(null, 880, 0.08, 0.04, 'sine'); }
      if (p.t >= 3) { p.step = 2; this.capture(); }
    }
  }
  private capture() {
    const p = this.photo!; this.frame++;
    this.renderer.render(this.scene, this.P.camera);
    const src = this.renderer.domElement, out = document.createElement('canvas'); out.width = 720; out.height = 1280;
    let sh = src.height, sw = sh * 9 / 16; if (sw > src.width) { sw = src.width; sh = sw * 16 / 9; }
    out.getContext('2d')!.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, 720, 1280);
    p.cv = out;
    this.A.click(this.P.camera.position.clone(), 3200, 0.3); this.A.hum(null, 0.12, 2500, 2, 0.08, 'highpass');
    this.flashEl.classList.remove('on'); void this.flashEl.offsetWidth; this.flashEl.classList.add('on');
    setTimeout(() => this.openStory(), 450);
  }
  private openStory() {
    const p = this.photo; if (!p?.cv) return;
    const tags = p.withBros ? this.bros.map(b => b.name) : [];
    const caps = ['PUMP 💪', 'chest day? every day', 'APEX 7★ · late sesh', 'the boys', 'shredded szn'];
    let cap = this.sessionDone ? 'full sesh ✅' : caps[0];
    this.storyEl.innerHTML = `<div class="scard"><div class="sph"><canvas></canvas></div><div class="sside"><b>Your story</b><div class="scap">${[...new Set([cap, ...caps])].map(c => `<button data-c="${c}">${c}</button>`).join('')}</div>${tags.length ? `<div class="stag">Tagged: ${tags.join(', ')}</div>` : ''}<div class="sbt"><button class="spost">Post to story</button><button class="ssave">Save photo</button><button class="sretake">Retake</button><button class="sclose">Close</button></div><div class="sfeed"></div></div></div>`;
    this.storyEl.classList.remove('hidden'); document.body.classList.add('squishing'); if (document.pointerLockElement) document.exitPointerLock();
    const view = this.storyEl.querySelector('canvas')!; view.width = 720; view.height = 1280;
    const compose = () => {
      const c = view.getContext('2d')!; c.drawImage(p.cv!, 0, 0);
      const gr = c.createLinearGradient(0, 0, 0, 220); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 720, 220);
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(24, 20, 672, 5);
      c.fillStyle = '#fff'; c.font = 'bold 30px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('me', 100, 78); c.font = '24px system-ui, sans-serif'; c.fillStyle = '#ddd'; c.fillText('now', 150, 78);
      c.fillStyle = '#c9a24a'; c.beginPath(); c.arc(60, 68, 26, 0, Math.PI * 2); c.fill(); c.fillStyle = '#111'; c.font = 'bold 24px system-ui'; c.textAlign = 'center'; c.fillText('💪', 60, 77);
      c.font = 'bold 64px system-ui, sans-serif'; const w = c.measureText(cap).width + 60; c.fillStyle = 'rgba(255,255,255,0.92)'; c.beginPath(); c.roundRect(360 - w / 2, 860, w, 96, 22); c.fill(); c.fillStyle = '#111'; c.fillText(cap, 360, 930);
      tags.forEach((t, i) => { c.font = 'bold 30px system-ui, sans-serif'; const tw = c.measureText(t).width + 36, y = 1000 + i * 54; c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.roundRect(360 - tw / 2, y, tw, 44, 12); c.fill(); c.fillStyle = '#fff'; c.fillText(t, 360, y + 32); });
    };
    compose();
    this.storyEl.querySelectorAll<HTMLButtonElement>('[data-c]').forEach(b => { b.classList.toggle('on', b.dataset.c === cap); b.addEventListener('click', () => { cap = b.dataset.c!; this.storyEl.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); compose(); }); });
    this.storyEl.querySelector('.ssave')!.addEventListener('click', () => { const a = document.createElement('a'); a.download = `mirror-pic-${Date.now()}.png`; a.href = view.toDataURL('image/png'); a.click(); this.host.popup('saved to your downloads'); });
    this.storyEl.querySelector('.sretake')!.addEventListener('click', () => { this.closeStory(); this.endPhoto(); this.startPhoto(p.withBros); });
    this.storyEl.querySelector('.sclose')!.addEventListener('click', () => { this.closeStory(); this.endPhoto(); });
    this.storyEl.querySelector('.spost')!.addEventListener('click', e => { (e.currentTarget as HTMLButtonElement).disabled = true; this.post(tags.length > 0); });
  }
  private post(withBros: boolean) {
    this.storyPosted = true; this.host.posted(true); this.A.chime();
    const feed = this.storyEl.querySelector('.sfeed')!, add = (t: string, d: number) => setTimeout(() => { const el = document.createElement('div'); el.textContent = t; feed.append(el); this.A.click(this.P.camera.position.clone(), 1600, 0.06); }, d);
    feed.innerHTML = '<div class="sv">Posted ✓ · <span>0</span> views</div>';
    const v = feed.querySelector('span')!; let n = 0; const iv = setInterval(() => { n += 1 + Math.floor(Math.random() * 9); v.textContent = String(n); if (n > 140) clearInterval(iv); }, 160);
    const r = withBros ? ['Omar Maher reacted 🔥', 'Youssef Tamer: "BEAST MODE"', 'Ziad Sherif: "send me the workout"', 'Mohamed Essam reacted 💪'] : ['Omar Maher: "where are the boys??"', 'Ziad Sherif reacted 🔥'];
    r.forEach((t, i) => add(t, 900 + i * 1100));
    if (this.host.momAlive()) { add(this.shirtOff ? 'Mom: "PUT A SHIRT ON. ...You look healthy though ❤"' : 'Mom: "Eat something!! ❤"', 900 + r.length * 1100 + 600); setTimeout(() => this.host.ringMom(), 14000); }
  }
  private closeStory() { if (this.storyEl.classList.contains('hidden')) return; this.storyEl.classList.add('hidden'); document.body.classList.remove('squishing'); this.g.ui.onLock(); }
  private endPhoto() {
    this.photo = null; this.mode = 'free'; this.modal = false; this.P.frozen = false; this.me.phone.visible = false; this.me.face(false);
    this.bros.forEach((b, i) => { if (b.mode === 'pose' || b.mode === 'line') { this.free(b); b.mode = 'rest'; b.t = 0; b.dur = 3 + i * 2; } });
  }

  // ------------------------------------------------------------------------------------------- per frame
  private blocked(x: number, z: number) { return (this.g as unknown as { colliders: { minX: number; maxX: number; minZ: number; maxZ: number; enabled?: boolean }[] }).colliders.some(c => c.enabled !== false && x + 0.3 > c.minX && x - 0.3 < c.maxX && z + 0.3 > c.minZ && z - 0.3 < c.maxZ); }
  update(dt: number) {
    if (!this.active) return;
    this.t += dt; this.frame++;
    this.hud.classList.toggle('dim', this.g.paused || this.g.ui.open || this.mode !== 'free');
    this.updateBros(dt); this.updateWatchers(dt);
    posePerson(this.barista, 'stand', this.t, 2);
    const P = this.P, cam = P.camera;
    if (this.mode === 'set') {
      const S = this.set, s = this.st[S.s];
      S.ph += dt * S.sp; const m = 0.5 + 0.5 * Math.sin(S.ph); (this.setEl.querySelector('.m') as HTMLElement).style.left = (m * 100) + '%';
      if (S.anim >= 0 && !S.done) { S.anim += dt; if (S.anim >= (S.grind ? 2.2 : 1.1)) { S.anim = -1; this.repDone(); } }
      const k = this.repK();
      this.pose(this.me, s, s.kind === 'run' ? (S.anim >= 0 ? 1 : 0.4) : k, dt); this.propUse(s, this.me, k, dt);
      if (S.grind && S.anim >= 0) this.me.root.position.x += Math.sin(this.t * 60) * 0.004; // shaking
      this.me.face(k > 0.8 && !S.grind);
      // the set camera, slowly drifting
      const sway = Math.sin(this.t * 0.25) * 0.35;
      const cp = s.holder.localToWorld(new THREE.Vector3(s.cam[0] + sway, s.cam[1], s.cam[2])), lk = s.holder.localToWorld(new THREE.Vector3(...(s.look ?? [0, 1, 0])));
      if (this.camT < 0) this.camP.copy(cam.position); this.camT = 1;
      this.camP.lerp(cp, Math.min(1, dt * 4)); cam.position.copy(this.camP); cam.lookAt(lk);
    } else if (this.mode === 'photo' && this.photo) { this.camT = -1; this.photoUpdate(dt); }
    else {
      this.camT = -1;
      // you, only in the mirror: walking, idling, flexing
      const me = this.me, lp = this.myLocal(), moved = lp.distanceTo(this.lastMe) / Math.max(dt, 1e-3); this.lastMe.copy(lp);
      this.meWalk += dt * Math.min(1.6, moved / 1.6);
      me.root.position.set(lp.x, 0, lp.z); me.root.rotation.set(0, P.yaw + Math.PI, 0);
      if (this.mode === 'flex') { this.flexT -= dt; if (this.flexT <= 0) { this.mode = 'free'; me.face(false); } }
      else me.target = moved > 0.4 ? walkJ(this.meWalk) : RELAX;
      me.update(dt, 10); me.root.visible = false;
    }
  }
}
function turn(a: number, b: number, k: number) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); }
