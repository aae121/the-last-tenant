// Everyday life in the flat: TV channels, fridge food, cooking (eggs, molokhia, tea, popcorn, fries), sandwiches,
// flexing in every mirror, the gym corner, naps, flushing, laundry, the laptop and more.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import type { Hotspot } from '../world/furnish';
import type { Lighting } from '../world/lighting';
import { speak } from './people';
import { kcalOf } from './body';
import { TvScreen, CHANNELS, GAMES, TV_LINES } from './tv';
import { Buff, POSES, POSE_LINES } from './buff';

export type Food = 'bread' | 'cheese' | 'eggs' | 'tomato' | 'watermelon' | 'juice' | 'molokhia' | 'hotMolokhia' | 'sandwich' | 'friedEggs' | 'tea' | 'popcorn' | 'fries' | 'salad';
const FRIDGE: [Food, string][] = [['bread', 'Baladi bread'], ['cheese', 'White cheese'], ['eggs', 'Eggs'], ['tomato', 'Tomatoes'], ['watermelon', 'Watermelon slice'], ['juice', 'Mango juice'], ['molokhia', 'Yesterday\'s molokhia']];
const NAMES: Record<Food, string> = { bread: 'baladi bread', cheese: 'white cheese', eggs: 'eggs', tomato: 'tomatoes', watermelon: 'watermelon', juice: 'mango juice', molokhia: 'cold molokhia', hotMolokhia: 'hot molokhia', sandwich: 'sandwich', friedEggs: 'fried eggs', tea: 'mint tea', popcorn: 'popcorn', fries: 'fries', salad: 'salad' };
const EAT: Record<Food, string> = {
  bread: 'Plain bread. Dry, but honest.', cheese: 'Salty white cheese straight from the tub. Heaven.', eggs: 'Raw eggs, like a real bodybuilder. Gulp. ...Disgusting. But GAINS.',
  tomato: 'I bite the tomato like an apple. Juice everywhere.', watermelon: 'Ice-cold watermelon. Life is good.', juice: 'Mango juice. Slurrrrp. Empty.',
  molokhia: 'Cold molokhia with my fingers. Nobody saw that.', hotMolokhia: 'Hot molokhia with garlic. My grandmother would cry with pride.',
  sandwich: 'CRUNCH. The best sandwich ever made in this flat.', friedEggs: 'Golden fried eggs. Pure protein. The muscles say thank you.',
  tea: 'Hot sweet tea with mint. Ahhh.', popcorn: 'Popcorn! Movie night.', fries: 'Crispy fries. Air fryer magic.', salad: 'Tomato and cheese salad. I feel lighter already.',
};
/** The sofas facing the TVs: where you sit, where you stand up, and which way faces the screen. */
const COUCH = [
  { id: 'couch-family', tv: 'tv', box: [new THREE.Vector3(2.4, 0.55, 8.6), new THREE.Vector3(2.1, 0.9, 0.85)], sit: new THREE.Vector3(2.4, 0, 8.55), stand: new THREE.Vector3(2.4, 0, 7.55), yaw: 0 },
  { id: 'couch-side', tv: 'tv', box: [new THREE.Vector3(0.5, 0.55, 7.65), new THREE.Vector3(0.85, 0.9, 1.5)], sit: new THREE.Vector3(0.6, 0, 7.65), stand: new THREE.Vector3(1.45, 0, 7.4), yaw: -Math.PI / 2 },
  { id: 'couch-lounge', tv: 'tv-lounge', box: [new THREE.Vector3(27.55, 0.55, 2.3), new THREE.Vector3(2.0, 0.9, 0.85)], sit: new THREE.Vector3(27.4, 0, 2.3), stand: new THREE.Vector3(27.3, 0, 3.1), yaw: Math.PI },
] as const;
const MIRRORS = ['round-mirror', 'gilt-mirror', 'lounge-mirror', 'master-mirror', 'mirror-bath1', 'mirror-bath2', 'carved-mirror'];
const FILLINGS: Food[] = ['cheese', 'tomato', 'friedEggs', 'hotMolokhia', 'molokhia'];
type R3 = [number, number, number];

function foodMesh(kind: Food): THREE.Group {
  const g = new THREE.Group();
  const m = (c: string, r = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, s: R3 = [1, 1, 1], r: R3 = [0, 0, 0]) => { const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z); me.scale.set(...s); me.rotation.set(...r); g.add(me); return me; };
  const sph = (r: number) => new THREE.SphereGeometry(r, 14, 10), cyl = (a: number, b: number, h: number, seg = 16) => new THREE.CylinderGeometry(a, b, h, seg);
  const bowl = (fill: string) => { add(cyl(0.07, 0.045, 0.045), m('#f2f0ea', 0.3)); add(cyl(0.064, 0.064, 0.005), m(fill, 0.5), 0, 0.02, 0); };
  switch (kind) {
    case 'bread': add(sph(0.075), m('#d6a35a'), 0, 0, 0, [1, 0.28, 1]); break;
    case 'cheese': add(new THREE.BoxGeometry(0.09, 0.05, 0.07), m('#f7f3e3', 0.35)); break;
    case 'eggs': for (const x of [-0.025, 0.025]) add(sph(0.024), m('#f1e6cf', 0.4), x, 0, 0, [1, 1.3, 1]); break;
    case 'tomato': add(sph(0.04), m('#d4261b', 0.25)); add(cyl(0.012, 0.012, 0.01, 6), m('#3c8a2a'), 0, 0.04, 0); break;
    case 'watermelon':
      add(cyl(0.095, 0.095, 0.024, 16), m('#2f7a2a'), 0, 0, 0, [1, 1, 1], [Math.PI / 2, 0, 0]).geometry = new THREE.CylinderGeometry(0.095, 0.095, 0.024, 12, 1, false, -Math.PI / 6 + Math.PI, Math.PI / 3);
      add(new THREE.CylinderGeometry(0.086, 0.086, 0.026, 12, 1, false, -Math.PI / 6 + Math.PI, Math.PI / 3), m('#ee3a4a', 0.4), 0, 0, 0, [1, 1, 1], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 4; i++) add(sph(0.005), m('#111'), -0.02 + i * 0.013, -0.04 - (i % 2) * 0.012, 0.014);
      g.position.y = 0.06; break;
    case 'juice': add(new THREE.BoxGeometry(0.05, 0.09, 0.035), m('#ff9b1f', 0.4)); add(cyl(0.004, 0.004, 0.06, 6), m('#fff'), 0.012, 0.065, 0); break;
    case 'molokhia': bowl('#3f6b22'); break;
    case 'hotMolokhia': bowl('#4f8a2a'); break;
    case 'salad': bowl('#3c8a2a'); for (let i = 0; i < 5; i++) add(sph(0.014), m(i % 2 ? '#d4261b' : '#f7f3e3'), Math.cos(i * 1.3) * 0.03, 0.028, Math.sin(i * 1.3) * 0.03); break;
    case 'sandwich':
      add(cyl(0.07, 0.07, 0.02), m('#d6a35a'), 0, -0.02, 0); add(cyl(0.072, 0.072, 0.008), m('#f7f3e3', 0.35), 0, -0.005, 0); add(cyl(0.07, 0.07, 0.008), m('#d4261b', 0.3), 0, 0.004, 0);
      add(sph(0.072), m('#d6a35a'), 0, 0.01, 0, [1, 0.3, 1]); break;
    case 'friedEggs': add(cyl(0.09, 0.075, 0.012), m('#ffffff', 0.25)); for (const x of [-0.03, 0.03]) { add(sph(0.035), m('#fbfbf6', 0.3), x, 0.008, 0, [1, 0.12, 0.9]); add(sph(0.014), m('#f4b200', 0.25), x, 0.012, 0, [1, 0.6, 1]); } break;
    case 'tea': add(cyl(0.028, 0.022, 0.075), m('#c06a1a', 0.05, { transparent: true, opacity: 0.75 })); add(sph(0.012), m('#2f8a2a'), 0.01, 0.04, 0, [1, 0.3, 1.6]); break;
    case 'popcorn': add(cyl(0.07, 0.05, 0.06), m('#d8202a', 0.5)); for (let i = 0; i < 12; i++) add(sph(0.014), m('#fff6d8', 0.7), Math.cos(i * 2.4) * 0.045 * Math.random(), 0.035 + Math.random() * 0.02, Math.sin(i * 2.4) * 0.045 * Math.random()); break;
    case 'fries': add(new THREE.BoxGeometry(0.07, 0.07, 0.04), m('#d8202a', 0.5)); for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(0.008, 0.07, 0.008), m('#f6c445', 0.6), -0.028 + i * 0.008, 0.05 + (i % 3) * 0.008, (i % 2) * 0.01 - 0.005, [1, 1, 1], [0, 0, (i - 4) * 0.05]); break;
  }
  return g;
}

interface Act { t: number; dur: number; tick?: (k: number, dt: number) => void; done?: () => void; freeze?: boolean; back?: THREE.Vector3 }

export class Life {
  private screens: Record<string, TvScreen> = {};
  private hands: Food[] = [];
  private hand = new THREE.Group(); private handItem: THREE.Object3D | null = null; private biteT = 0;
  private act: Act | null = null;
  private board = new THREE.Group(); private pan = new THREE.Group(); private flame: THREE.Mesh; private panEggs = new THREE.Group(); private pot: THREE.Mesh;
  private steam: THREE.Mesh[] = []; private steamAt: THREE.Vector3 | null = null; private mwGlow: THREE.Mesh;
  private buff: Buff; private mirror: { refl: Reflector; center: THREE.Vector3; id: string; h: Hotspot } | null = null;
  private frame = 0; private reflFrame = -1;
  private fade: HTMLDivElement;
  private now = 0;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, private L: Lighting) {
    // TV pictures sit just in front of the real screens
    this.screens['tv'] = new TvScreen(scene, 'tv', new THREE.Vector3(2.0, 1.58, 4.143), 0, 1.26, 0.72);
    this.screens['tv-lounge'] = new TvScreen(scene, 'tv-lounge', new THREE.Vector3(27.0, 1.56, 7.282), Math.PI, 1.56, 0.9);
    this.screens['tv-gaming'] = new TvScreen(scene, 'tv-gaming', new THREE.Vector3(17.3, 0.879, 5.53), 0, 1.26, 0.72, -0.12);
    for (const s of Object.values(this.screens)) (s as TvScreen & { lineT?: number }).lineT = 4;
    // food in your hand
    P.camera.add(this.hand); this.hand.position.set(0.2, -0.21, -0.42); this.hand.rotation.set(0.35, -0.3, 0);
    // kitchen props: cutting board, pan + flame, molokhia pot, kettle steam, microwave glow
    const wood = new THREE.MeshStandardMaterial({ color: '#b98a52', roughness: 0.7 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.26), wood); board.position.set(14.2, 0.91, 8.4); scene.add(board);
    this.board.position.set(14.2, 0.94, 8.4); scene.add(this.board);
    this.g.hot.push({ id: 'cutting-board', box: new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(14.22, 0.96, 8.4), new THREE.Vector3(0.34, 0.2, 0.32)) });
    const iron = new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.5, metalness: 0.6 });
    this.pan.position.set(15.77, 0.945, 6.1);
    this.pan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.04, 20), iron));
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.03), iron); handle.position.set(-0.22, 0.02, 0); this.pan.add(handle);
    this.pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.008, 20), new THREE.MeshStandardMaterial({ color: '#4f8a2a', roughness: 0.4 })); this.pot.position.y = 0.022; this.pot.visible = false; this.pan.add(this.pot);
    this.pan.add(this.panEggs);
    for (const x of [-0.04, 0.045]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 8), new THREE.MeshStandardMaterial({ color: '#fbfbf6', roughness: 0.3 })); w.scale.set(1, 0.1, 0.9); w.position.set(x, 0.024, 0); this.panEggs.add(w);
      const y = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshStandardMaterial({ color: '#f4b200', roughness: 0.25 })); y.scale.set(1, 0.6, 1); y.position.set(x, 0.03, 0); this.panEggs.add(y);
    }
    this.panEggs.visible = false;
    this.flame = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 18), new THREE.MeshBasicMaterial({ color: '#4fa8ff', transparent: true, opacity: 0.85 }));
    this.flame.rotation.x = Math.PI / 2; this.flame.position.set(15.77, 0.935, 6.1); this.flame.visible = false; scene.add(this.flame);
    this.pan.visible = false; scene.add(this.pan);
    for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); this.steam.push(s); }
    this.mwGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.21), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.85 }));
    this.mwGlow.position.set(14.396, 1.06, 6.76); this.mwGlow.rotation.y = Math.PI / 2; this.mwGlow.visible = false; scene.add(this.mwGlow);
    // the sofas in front of the TVs: sit down and watch
    for (const c of COUCH) this.g.hot.push({ id: c.id, box: new THREE.Box3().setFromCenterAndSize(c.box[0], c.box[1]) });
    addEventListener('keydown', e => {
      if (!this.seat || this.g.ui.open || this.g.modal()) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) this.standUp();
    });
    this.buff = new Buff(scene);
    this.fade = document.createElement('div'); this.fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity 1.2s;z-index:5';
    document.body.append(this.fade);
  }

  // ------------------------------------------------------------------------------------------- helpers
  private npcFryT = 0;
  private say(t: string) { this.g.ui.say(t); }
  private loud(who: string, line: string, pitch = 1, rate = 1.05) { this.g.ui.say(`${who}: "${line}"`); speak(line, { who, pitch, rate }); }
  private pick<T>(a: T[]) { return a[Math.floor(Math.random() * a.length)]; }
  private has(f: Food) { return this.hands.includes(f); }
  private take(f: Food) { const i = this.hands.indexOf(f); if (i >= 0) this.hands.splice(i, 1); this.refreshHand(); }
  private give(f: Food) { this.hands.push(f); this.refreshHand(); this.g.ui.teach('eat'); this.g.ui.toast(`In your hands: ${this.hands.map(h => NAMES[h]).join(', ')}`); }
  private full() { if (this.hands.length >= 4) { this.say('My hands are full. Big hands, but full. Eat something first (Use with nothing in front of you, or the Eat button).'); return true; } return false; }
  private refreshHand() {
    if (this.handItem) this.hand.remove(this.handItem);
    this.handItem = null;
    const top = this.hands[this.hands.length - 1];
    if (top) { this.handItem = foodMesh(top); this.hand.add(this.handItem); }
  }
  get hasFood() { return this.hands.length > 0; }
  get busy() { return !!this.act; }
  screen(id: string) { return this.screens[id]; }
  private start(a: Omit<Act, 't'>) {
    if (this.act) { this.say('One thing at a time. Even with muscles like these.'); return false; }
    this.act = { t: 0, ...a }; if (a.freeze) this.P.frozen = true; return true;
  }
  private steamAtPos(p: THREE.Vector3 | null) { this.steamAt = p; if (!p) this.steam.forEach(s => (s.visible = false)); }

  /** Use with nothing in front of you: eat whatever you're holding. */
  eat() {
    const f = this.hands.pop(); if (!f) return false;
    this.g.body?.eat(kcalOf(f), NAMES[f].replace(/^./, c => c.toUpperCase()));
    this.A.munch(); this.biteT = 1.2; const item = this.handItem; this.handItem = null;
    setTimeout(() => { if (item) this.hand.remove(item); this.refreshHand(); }, 1200);
    this.say(EAT[f] + (this.hands.length ? ` Still holding: ${this.hands.map(h => NAMES[h]).join(', ')}.` : ''));
    return true;
  }

  // ------------------------------------------------------------------------------------------- the TV sofas
  private seat: (typeof COUCH)[number] | null = null;
  get seated() { return !!this.seat; }
  private sitDown(c: (typeof COUCH)[number]) {
    if (this.act) { this.say('One thing at a time.'); return; }
    this.seat = c; const P = this.P;
    P.pos.set(c.sit.x, 0, c.sit.z); P.yaw = c.yaw; P.pitch = -0.05; P.frozen = true; P.eyeOverride = 1.08; P.crouch = false;
    this.A.thud(c.sit.clone().setY(0.5), 0.35, 70);
    const sc = this.screens[c.tv];
    this.say(sc?.on ? 'I sink into the sofa. Perfect view of the TV.' : 'I sink into the sofa. Look at the TV and press E to turn it on. (E on the sofa or any move key to stand up.)');
  }
  standUp() {
    const c = this.seat; if (!c) return;
    this.seat = null; const P = this.P; P.pos.set(c.stand.x, 0, c.stand.z); P.frozen = false; P.eyeOverride = null;
  }
  // ------------------------------------------------------------------------------------------- prompts
  prompt(id: string): string | null {
    const sc = this.screens[id];
    const couch = COUCH.find(c => c.id === id); if (couch) return this.seat === couch ? 'Stand up · sofa' : 'Sit · sofa (watch TV)';
    if (id === 'tv' || id === 'tv-lounge') return !this.g.s.power ? 'TV · no power' : sc.on ? `Change channel · ${CHANNELS[sc.ch] ?? 'TV'}` : 'Turn on · TV';
    if (id === 'tv-gaming' || id === 'console-games') return this.g.s.power ? 'Play · video games' : 'Console · no power';
    if (MIRRORS.includes(id)) return this.mirror?.id === id ? 'Strike a pose · mirror' : 'Look in · mirror (flex!)';
    const m: Record<string, string> = {
      fridge: 'Grab food · fridge', 'cutting-board': 'Make food · cutting board', range: 'Cook · stove', kettle: 'Make tea · kettle', microwave: 'Make popcorn · microwave', 'air-fryer': 'Make fries · air fryer',
      'punching-bag': 'Punch · punching bag', treadmill: 'Run · treadmill', 'exercise-bike': 'Ride · exercise bike', 'gym-ball': 'Bounce · gym ball',
      'mountain-bike': 'Ring the bell · bike', 'child-bike': 'Ring the bell · little bike',
      'bed-gaming': 'Nap or jump · bed', 'bed-study': 'Nap or jump · bed', 'toilet-1': 'Flush · toilet', 'toilet-2': 'Flush · toilet',
      'basin-1': 'Wash up · basin', 'basin-2': 'Wash up · basin', scale: 'Weigh yourself · scale', washer: 'Run a wash · washing machine',
      laptop: 'Use · laptop', plant: 'Water · plant', 'coffee-table': 'Snack · bowl of dates', 'coffee-table-lounge': 'Snack · bowl of nuts',
      'dining-table': this.hasFood ? 'Sit and eat · dining table' : 'Examine · dining table',
      'clothes-floor': 'Fold · clothes', 'clothes-master': 'Fold · clothes', 'clothes-chair': 'Fold · clothes', socks: 'Pair up · socks',
    };
    return m[id] ?? null;
  }

  /** Returns true if this was an everyday activity (handled here). */
  interact(h: Hotspot): boolean {
    const id = h.id;
    const couch = COUCH.find(c => c.id === id); if (couch) { if (this.seat) this.standUp(); else this.sitDown(couch); return true; }
    if (this.mirror && this.mirror.id !== id && MIRRORS.includes(id)) this.endMirror();
    if (MIRRORS.includes(id)) { this.useMirror(h); return true; }
    switch (id) {
      case 'tv': case 'tv-lounge': this.tvMenu(id); return true;
      case 'tv-gaming': case 'console-games': this.gameMenu(); return true;
      case 'fridge': this.fridgeMenu(); return true;
      case 'cutting-board': this.boardMenu(); return true;
      case 'range': this.stoveMenu(h); return true;
      case 'kettle': this.kettle(); return true;
      case 'microwave': this.microwave(); return true;
      case 'air-fryer': this.airFryer(); return true;
      case 'punching-bag': this.punch(h); return true;
      case 'treadmill': this.workout(h, 'treadmill'); return true;
      case 'exercise-bike': this.workout(h, 'bike'); return true;
      case 'gym-ball': this.workout(h, 'ball'); return true;
      case 'mountain-bike': case 'child-bike': { this.A.bikeBell(h.box.getCenter(new THREE.Vector3())); this.say('Ring ring! Nobody moves out of the way. Nobody is there.'); return true; }
      case 'bed-gaming': case 'bed-study': this.bedMenu(h); return true;
      case 'toilet-1': case 'toilet-2': this.A.flush(h.box.getCenter(new THREE.Vector3())); this.say(this.pick(['FWOOOSH. Satisfying.', 'Flushed. The pipes gurgle for a long time. Too long.', 'FWOOSH. The water swirls like my thoughts.'])); return true;
      case 'basin-1': case 'basin-2': this.basinMenu(h); return true;
      case 'scale': this.A.click(h.box.getCenter(new THREE.Vector3()), 900, 0.5); this.say(this.pick(['The needle spins... 104 kg. Pure muscle. The scale whimpers.', 'ERROR. The scale gave up.', '98 kg. I must have flexed too hard and evaporated some.'])); return true;
      case 'washer': this.washer(h); return true;
      case 'laptop': this.laptop(); return true;
      case 'plant': this.A.water(h.box.getCenter(new THREE.Vector3()), 1.8); this.say('I water the plant. It looks happier. Honestly, same.'); return true;
      case 'coffee-table': this.A.munch(); this.say('A sticky date from the bowl. Sweet. Then another. Then six more.'); return true;
      case 'coffee-table-lounge': this.A.munch(); this.say('A handful of roasted nuts. Crunch crunch. Protein.'); return true;
      case 'dining-table': if (!this.hasFood) return false; this.say('I sit at the big table like a king.'); setTimeout(() => this.eat(), 600); return true;
      case 'clothes-floor': case 'clothes-master': case 'clothes-chair': this.A.click(h.box.getCenter(new THREE.Vector3()), 400, 0.3); this.say(this.pick(['I fold everything into perfect squares. My mother would be proud.', 'Folded. Then I find one more sock. It has no partner. It never will.'])); return true;
      case 'socks': this.say('I try to pair the socks. Seven socks. Seven different colours. Forget it.'); return true;
    }
    return false;
  }

  // ------------------------------------------------------------------------------------------- TV
  private tvMenu(id: string) {
    if (!this.g.s.power) { this.say('No power. The TV is just a big black mirror.'); return; }
    const sc = this.screens[id];
    this.g.ui.choose(sc.on ? 'Change the channel' : 'Turn on the TV: pick a channel', [...CHANNELS, ...(sc.on ? ['Turn it off'] : [])], i => {
      if (i < 0) return;
      if (i >= CHANNELS.length) { sc.set(-1); this.A.click(sc.pos); this.say('The screen goes dark.'); return; }
      this.setChannel(id, i);
    }, 20000);
  }
  /** Also used by the father when he watches TV. */
  setChannel(id: string, ch: number) {
    const sc = this.screens[id]; if (!sc || !this.g.s.power) return;
    sc.set(ch); this.A.click(sc.pos); if (ch < 0) return;
    const jingles = [[784, 988, 1175, 988, 1319], [523, 523, 784, 784, 1047], [440, 415, 392, 370, 349], [659, 784, 880, 784, 659], [880, 0, 880, 1175, 880], [392, 494, 587, 784, 587]];
    this.A.tune(sc.pos, jingles[ch] ?? [600], 0.14, 0.05, ch === 2 ? 'sine' : 'square');
    (sc as TvScreen & { lineT?: number }).lineT = 2.5;
  }
  private gameMenu() {
    if (!this.g.s.power) { this.say('No power, no games. The worst kind of night.'); return; }
    this.g.ui.choose('Pick a game', [...GAMES, 'Never mind'], i => {
      if (i === 0) this.penalty(true);
      else if (i === 1) this.racer();
    }, 15000);
  }
  private penalty(first = false) {
    const sc = this.screens['tv-gaming'];
    if (first) { sc.set(6); sc.pen = { shots: 0, goals: 0, phase: 0, aim: 1, dive: 1, scored: false }; this.A.tune(sc.pos, [523, 659, 784, 1047], 0.12); }
    const p = sc.pen;
    if (p.shots >= 5) {
      const l = p.goals >= 4 ? 'FIVE STARS! PENALTY KING OF THE FLAT!' : p.goals >= 2 ? `${p.goals} goals out of 5. Not bad, not great.` : `${p.goals} out of 5. The goalkeeper is laughing at me.`;
      this.say(l); this.A.tune(sc.pos, p.goals >= 3 ? [784, 988, 1175, 1568] : [392, 370, 349, 330], 0.15); return;
    }
    this.g.ui.choose(`Penalty ${p.shots + 1} of 5: where do you shoot?`, ['Top left', 'Middle', 'Top right', 'Quit'], i => {
      if (i < 0 || i === 3) { sc.set(-1); return; }
      p.aim = i; p.dive = Math.floor(Math.random() * 3); p.scored = p.aim !== p.dive || Math.random() < 0.15; p.phase = 0.001;
      this.A.thud(sc.pos, 0.4, 120);
      setTimeout(() => { if (p.scored) { this.A.tune(sc.pos, [784, 1047, 1319], 0.1); this.loud('The game', 'GOOOOAL!', 1.2, 1.2); } else { this.A.tone(sc.pos, 220, 0.5, 0.08, 'sawtooth'); this.say('SAVED! The goalkeeper dives the right way.'); } }, 800);
      setTimeout(() => { p.shots++; if (p.scored) p.goals++; p.phase = 0; this.penalty(); }, 2200);
    }, 20000);
  }
  private racer() {
    const sc = this.screens['tv-gaming']; sc.set(7); sc.race = { pos: 8, km: 0, x: 0, end: 0 };
    this.A.tune(sc.pos, [330, 392, 494, 659], 0.12, 0.06, 'sawtooth');
    let n = 0;
    const lap = () => {
      if (sc.ch !== 7) return;
      if (n++ >= 4) { sc.race.end = 1; this.say(sc.race.pos === 1 ? 'FIRST PLACE! The koshary cart is unstoppable!' : `Finished ${sc.race.pos}th. The cart smells like burnt lentils.`); this.A.tune(sc.pos, sc.race.pos <= 2 ? [784, 988, 1175, 1568] : [392, 370, 349], 0.15); return; }
      this.g.ui.choose(`Lap ${n} of 4 · position ${sc.race.pos}/8`, ['NITRO BOOST!', 'Drift the corner', 'Honk the horn', 'Quit'], i => {
        if (i === 3) { sc.set(-1); return; }
        const gain = i === 0 ? (Math.random() < 0.7 ? 2 : -1) : i === 1 ? (Math.random() < 0.5 ? 3 : -2) : (Math.random() < 0.3 ? 1 : 0);
        sc.race.pos = THREE.MathUtils.clamp(sc.race.pos - gain, 1, 8);
        if (i === 2) this.A.tone(sc.pos, 420, 0.4, 0.1, 'square');
        else this.A.hum(sc.pos, 1, 300, 1, 0.15, 'lowpass');
        this.say(gain > 0 ? `Overtook ${gain}! Position ${sc.race.pos}.` : gain < 0 ? `Spun out! Position ${sc.race.pos}.` : 'BEEP BEEP! Nobody cares.');
        setTimeout(lap, 1800);
      }, 15000);
    };
    setTimeout(lap, 1500);
  }

  // ------------------------------------------------------------------------------------------- kitchen
  private fridgeMenu() {
    const fo = (this.g as unknown as { fridgeOpen: { main: boolean } }).fridgeOpen;
    if (!fo.main) { fo.main = true; this.A.click(new THREE.Vector3(15.9, 1, 8.9), 900, 0.5); }
    this.g.ui.choose('What do you grab?', [...FRIDGE.map(f => f[1]), 'Close the fridge'], i => {
      if (i < 0) return;
      if (i >= FRIDGE.length) { fo.main = false; this.A.click(new THREE.Vector3(15.9, 1, 8.9), 700, 0.4); return; }
      if (this.full()) return;
      this.give(FRIDGE[i][0]); this.A.click(new THREE.Vector3(15.9, 1, 8.9), 1600, 0.25);
      setTimeout(() => this.fridgeMenu(), 350);
    }, 20000);
  }
  private boardMenu() {
    const fill = FILLINGS.filter(f => this.has(f));
    const opts = ['Make a sandwich', 'Make a salad', 'Never mind'];
    this.g.ui.choose(`Cutting board · holding: ${this.hands.length ? this.hands.map(h => NAMES[h]).join(', ') : 'nothing'}`, opts, i => {
      if (i === 0) {
        if (!this.has('bread') || !fill.length) { this.say('A sandwich needs bread and something to put inside: cheese, tomatoes, fried eggs, even molokhia. The fridge has it all.'); return; }
        this.build('sandwich', ['bread', ...fill]);
      } else if (i === 1) {
        if (!this.has('tomato')) { this.say('A salad needs tomatoes at least. Check the fridge.'); return; }
        this.build('salad', ['tomato', ...(this.has('cheese') ? ['cheese' as Food] : [])]);
      }
    }, 15000);
  }
  private build(result: Food, used: Food[]) {
    const layers = result === 'sandwich' ? ['bread', ...used.filter(u => u !== 'bread'), 'bread'] as Food[] : used;
    if (!this.start({ dur: 3.2, done: () => {
      this.board.clear(); used.forEach(u => this.take(u)); this.give(result);
      this.A.chime(); this.say(result === 'sandwich' ? `Done! A ${used.filter(u => u !== 'bread').map(u => NAMES[u]).join(' and ')} sandwich. A masterpiece.` : 'A fresh salad. Look at me, being healthy.');
    }, tick: k => {
      const n = Math.min(layers.length, Math.floor(k * (layers.length + 0.5)) + 1);
      while (this.board.children.length < n) {
        const i = this.board.children.length, me = foodMesh(layers[i]);
        if (result === 'sandwich') { me.scale.set(1, i === 0 || i === layers.length - 1 ? 0.6 : 0.7, 1); me.position.y = i * 0.022; }
        else me.position.set((i - 0.5) * 0.07, 0.02, 0);
        this.board.add(me); this.A.click(this.board.position, 700 + i * 120, 0.35);
      }
    } })) return;
    this.say(result === 'sandwich' ? 'Slice, stack, squash...' : 'Chop chop chop...');
  }
  private stoveMenu(h: Hotspot) {
    this.g.ui.choose('The stove', ['Fry the eggs', 'Heat up the molokhia', 'Read the range clock', 'Never mind'], i => {
      if (i === 2) { this.g.examine(h); return; }
      if (i === 0) {
        if (!this.has('eggs')) { this.say('I need eggs first. The fridge has some.'); return; }
        this.cook('eggs', 'friedEggs', 5, 'Sizzzzle... The eggs spit oil at me. I respect them.', 'Two perfect fried eggs, sunny side up.');
      } else if (i === 1) {
        if (!this.has('molokhia')) { this.say('The molokhia is in the fridge. Cold. Waiting.'); return; }
        this.cook('molokhia', 'hotMolokhia', 5, 'The molokhia bubbles. The whole kitchen smells of garlic.', 'Hot molokhia. The smell could wake the dead.');
      }
    }, 15000);
  }
  private cook(raw: Food, done: Food, dur: number, startLine: string, doneLine: string) {
    const eggs = raw === 'eggs';
    if (!this.start({ dur, tick: (k) => {
      this.flame.scale.setScalar(0.9 + Math.random() * 0.25);
      if (eggs) this.panEggs.scale.setScalar(Math.min(1, 0.4 + k)); else this.pot.position.y = 0.022 + Math.sin(this.now * 20) * 0.003;
      if (!eggs && Math.random() < 0.06) this.A.hum(this.pan.position, 0.6, 900, 0.7, 0.1, 'bandpass'); /* the pot bubbling */
    }, done: () => {
      this.flame.visible = false; this.pan.visible = false; this.panEggs.visible = false; this.pot.visible = false; this.steamAtPos(null);
      this.give(done); this.A.chime(); this.say(doneLine + ' (Use with nothing in front of you to eat.)');
    } })) return;
    this.take(raw); this.pan.visible = true; this.flame.visible = true; this.panEggs.visible = eggs; this.pot.visible = !eggs;
    this.steamAtPos(this.pan.position.clone().setY(1.0));
    this.A.click(this.pan.position, 2600, 0.5); if (eggs) this.A.sizzle(this.pan.position, dur, 0.4); this.say(startLine);
  }
  /** The father cooking: the same pan and flame, sizzling on their own. */
  private npcCooking = false;
  npcCook(on: boolean) {
    if (on) { if (this.pan.visible) return false; this.npcCooking = true; this.pan.visible = this.flame.visible = this.panEggs.visible = true; this.panEggs.scale.setScalar(1); this.steamAtPos(this.pan.position.clone().setY(1.0)); return true; }
    if (this.npcCooking) { this.npcCooking = false; this.pan.visible = this.flame.visible = this.panEggs.visible = false; this.steamAtPos(null); }
    return true;
  }
  private machine(pos: THREE.Vector3, dur: number, food: Food, startLine: string, doneLine: string, glow = false, pops = false, whistle = false) {
    if (this.full()) return;
    if (!this.g.s.power && !whistle) { this.say('No power. The machine is dead.'); return; }
    if (!this.start({ dur, tick: (k) => {
      if (pops && k > 0.35 && Math.random() < 0.25) this.A.click(pos, 1200 + Math.random() * 800, 0.35);
    }, done: () => {
      this.mwGlow.visible = false; this.steamAtPos(null);
      if (whistle) this.A.kettle(pos); else { this.A.tone(pos, 1760, 0.25, 0.1); setTimeout(() => this.A.tone(pos, 1760, 0.4, 0.1), 300); }
      this.give(food); this.say(doneLine);
    } })) return;
    if (glow) this.mwGlow.visible = true;
    if (whistle) this.steamAtPos(pos.clone().setY(1.15));
    this.A.hum(pos, dur, whistle ? 700 : 160, whistle ? 0.6 : 2, whistle ? 0.06 : 0.1, whistle ? 'bandpass' : 'lowpass');
    this.say(startLine);
  }
  private kettle() { this.machine(new THREE.Vector3(14.3, 1.05, 7.35), 4, 'tea', 'The kettle rumbles. Tea with mint coming up.', 'Tea is ready: a little glass of sweet mint tea, Egyptian sugar levels.', false, false, true); }
  private microwave() { this.machine(new THREE.Vector3(14.2, 1.05, 6.7), 5, 'popcorn', 'Mmmmmmm goes the microwave. Then... pop. Pop pop. POPOPOPOP.', 'DING! Popcorn. Perfect for the TV.', true, true); }
  private airFryer() { this.machine(new THREE.Vector3(14.25, 1.05, 8.1), 6, 'fries', 'The air fryer whooshes like a jet engine.', 'Ding! Golden, crispy fries.'); }

  // ------------------------------------------------------------------------------------------- mirrors & flexing
  private useMirror(h: Hotspot) {
    if (!this.mirror) {
      const c = h.box.getCenter(new THREE.Vector3()), sz = h.box.getSize(new THREE.Vector3());
      const alongX = sz.x < sz.z; const n = new THREE.Vector3(alongX ? Math.sign(this.P.pos.x - c.x) || 1 : 0, 0, alongX ? 0 : Math.sign(this.P.pos.z - c.z) || 1);
      const w = (alongX ? sz.z : sz.x) * 0.88, ht = sz.y * 0.88, thin = alongX ? sz.x : sz.z;
      const geo = h.id === 'round-mirror' ? new THREE.CircleGeometry(Math.min(w, ht) / 2, 40) : new THREE.PlaneGeometry(w, ht);
      const k = 0.6 * Math.min(devicePixelRatio, 1.5);
      const refl = new Reflector(geo, { textureWidth: Math.round(innerWidth * k), textureHeight: Math.round(innerHeight * k), color: 0xc8c8c8, clipBias: 0.003, multisample: 0 });
      refl.position.copy(c).addScaledVector(n, thin / 2 + 0.006); refl.rotation.y = Math.atan2(n.x, n.z);
      // the muscle man is only visible inside the reflection
      const orig = refl.onBeforeRender.bind(refl);
      refl.onBeforeRender = (...args: Parameters<typeof refl.onBeforeRender>) => {
        if (this.reflFrame === this.frame) return; this.reflFrame = this.frame;
        this.buff.place(this.P.pos, this.P.yaw); this.buff.fat = this.g.body?.fat ?? 0; this.buff.root.visible = true; this.hand.visible = false;
        const self = this.g.body?.selfRoot, was = !!self?.visible; if (self) self.visible = false;
        orig(...args);
        this.buff.root.visible = false; this.hand.visible = true; if (self) self.visible = was;
      };
      this.scene.add(refl);
      this.mirror = { refl, center: c, id: h.id, h };
      // face the mirror
      const d = Math.hypot(this.P.pos.x - c.x, this.P.pos.z - c.z);
      this.P.yaw = Math.atan2(n.x, n.z); this.P.pitch = THREE.MathUtils.clamp(Math.atan2(c.y - 1.5, Math.max(0.5, d)), -0.5, 0.3);
      if (d < 0.9) { const back = c.clone().addScaledVector(n, 1.2); if (this.free(back)) this.P.pos.set(back.x, 0, back.z); }
      this.say(this.pick(['Hello, handsome.', 'Look at this beast in the mirror. Oh wait, that\'s me.', 'The mirror needs a wider frame for these shoulders.']));
    }
    this.poseMenu();
  }
  private free(p: THREE.Vector3) { return !(this.g as unknown as { colliders: { minX: number; maxX: number; minZ: number; maxZ: number; enabled?: boolean }[] }).colliders.some(c => c.enabled !== false && p.x + 0.25 > c.minX && p.x - 0.25 < c.maxX && p.z + 0.25 > c.minZ && p.z - 0.25 < c.maxZ); }
  private poseMenu() {
    const m = this.mirror; if (!m) return;
    const extra = m.id === 'mirror-bath1' ? ['Look closely at the mirror'] : [];
    this.g.ui.choose('Strike a pose!', [...POSES, ...extra, 'Done'], i => {
      if (!this.mirror) return;
      if (i < 0 || i === POSES.length + extra.length) { this.endMirror(); return; }
      if (i >= POSES.length) { this.g.examine(m.h); setTimeout(() => this.poseMenu(), 2500); return; }
      this.buff.pose = i;
      const line = this.pick(POSE_LINES[i]);
      this.loud('Me, flexing', line, 0.55, 1.1); this.A.thud(this.P.pos.clone().setY(1.3), 0.25, 70);
      if (Math.random() < 0.35) setTimeout(() => this.heckle(), 2300);
      setTimeout(() => this.poseMenu(), 1800);
    }, 30000);
  }
  private heckle() {
    const g = this.g; const opts: [string, string][] = [];
    if (g.girl && !g.s.flags['dead-girl']) opts.push(['Karma, from the study', 'STOP GRUNTING! NOBODY CARES ABOUT YOUR MUSCLES!']);
    if (!g.s.flags['dead-man']) opts.push(['Dad', 'Who is grunting in there? ...Oh, it\'s you. Good form. Keep your back straight.']);
    if (g.lady?.alive) opts.push(['The screaming lady', 'IS SOMEONE DYING OUT THERE?! AAAAH!']);
    if (opts.length) { const [who, l] = this.pick(opts); this.loud(who, l, who === 'Dad' ? 0.7 : 1.4, 1.15); }
  }
  endMirror() {
    const m = this.mirror; if (!m) return; this.mirror = null;
    this.scene.remove(m.refl); m.refl.dispose(); this.buff.pose = -1; this.buff.root.visible = false;
    if (this.g.ui.choosing) this.g.ui.endChoice();
  }

  // ------------------------------------------------------------------------------------------- gym, beds, bathroom, odds and ends
  private punch(h: Hotspot) {
    const p = h.box.getCenter(new THREE.Vector3());
    this.g.ui.choose('Punching bag', ['Jab, jab, hook!', 'Spinning kick', 'RAGE MODE', 'Never mind'], i => {
      if (i < 0 || i === 3) return;
      const hits = [3, 1, 9][i];
      for (let k = 0; k < hits; k++) setTimeout(() => { this.A.thud(p, 0.6, 70 + Math.random() * 30); this.P.pitch += (Math.random() - 0.5) * 0.04; }, k * (i === 2 ? 140 : 260));
      this.say(['Jab! Jab! HOOK! The bag swings like it owes me money.', 'I spin... I kick... I mostly hit it. The bag respects me now.', 'AAAAAAARGH! POW POW POW POW POW! The whole wall shakes.'][i]);
      if (i === 2) setTimeout(() => this.heckle(), 1500);
    }, 15000);
  }
  private workout(h: Hotspot, kind: 'treadmill' | 'bike' | 'ball') {
    const c = h.box.getCenter(new THREE.Vector3()), back = this.P.pos.clone(), dur = kind === 'ball' ? 5 : 8;
    let stepT = 0;
    if (!this.start({ dur, freeze: true, back, tick: (k, dt) => {
      stepT -= dt;
      if (kind === 'treadmill') { this.P.eyeOverride = 1.78 + Math.abs(Math.sin(this.now * 9)) * 0.05; if (stepT <= 0) { stepT = 0.33; this.A.thud(c, 0.25, 90); } }
      else if (kind === 'bike') { this.P.eyeOverride = 1.45 + Math.sin(this.now * 8) * 0.015; if (stepT <= 0) { stepT = 0.4; this.A.click(c, 600, 0.2); } }
      else { this.P.eyeOverride = 1.15 + Math.abs(Math.sin(this.now * 5)) * 0.22; if (stepT <= 0) { stepT = Math.PI / 5; this.A.thud(c, 0.15, 160); } }
    }, done: () => {
      this.g.body?.burn({ treadmill: 95, bike: 70, ball: 25 }[kind]);
      this.say({ treadmill: 'Ran 1.3 km. The neighbours downstairs hate me. Worth it.', bike: 'Pedalled to Alexandria and back. In my mind.', ball: 'Boing. Boing. Boing. My core is unbreakable.' }[kind]);
    } })) return;
    this.P.pos.set(c.x, 0, c.z);
    if (kind === 'treadmill') this.A.hum(c, dur, 120, 2, 0.12, 'lowpass');
    this.say({ treadmill: 'Beep beep. Speed 12. Let\'s GO.', bike: 'Pedal pedal pedal...', ball: 'I sit on the big ball and bounce.' }[kind]);
  }
  private bedMenu(h: Hotspot) {
    const c = h.box.getCenter(new THREE.Vector3()), back = this.P.pos.clone();
    this.g.ui.choose('The bed', ['Take a nap', 'Jump on the bed', 'Never mind'], i => {
      if (i === 0) {
        if (!this.start({ dur: 7, freeze: true, back, tick: k => {
          this.P.eyeOverride = 0.8; this.fade.style.opacity = k < 0.75 ? '0.95' : '0';
          if (Math.random() < 0.012) this.A.hum(c, 1.4, 160, 3, 0.12, 'bandpass');
        }, done: () => { this.fade.style.opacity = '0'; this.say('Ten minutes of the best sleep of my life. Then I remember the flat is chaos.'); } })) return;
        this.P.pos.set(c.x, 0, c.z); this.say('I lie down for a second... zzz...');
      } else if (i === 1) {
        if (!this.start({ dur: 5, freeze: true, back, tick: () => {
          const b = Math.abs(Math.sin(this.now * 5)); this.P.eyeOverride = 2.0 + b * 0.5; if (b < 0.08 && Math.random() < 0.5) this.A.creak(c, 0.25);
        }, done: () => { this.g.body?.burn(20); this.say('WHEEEE! The bed springs scream for mercy.'); } })) return;
        this.P.pos.set(c.x, 0, c.z); this.say('Boing! Boing! BOING!');
      }
    }, 15000);
  }
  private basinMenu(h: Hotspot) {
    const p = h.box.getCenter(new THREE.Vector3());
    this.g.ui.choose('The basin', ['Wash your face', 'Brush your teeth', 'Never mind'], i => {
      if (i === 0) { this.A.water(p, 2.5); this.say('Cold water on the face. SPLASH. Wide awake now.'); }
      else if (i === 1) { for (let k = 0; k < 10; k++) setTimeout(() => this.A.hum(p, 0.15, 3500, 2, 0.08), k * 180); this.say('Brush brush brush. Minty fresh. Perfect smile for the mirror.'); }
    }, 15000);
  }
  private washer(h: Hotspot) {
    const p = h.box.getCenter(new THREE.Vector3());
    if (!this.g.s.power) { this.say('No power. The laundry stays dirty. Like my soul.'); return; }
    if (!this.start({ dur: 8, tick: () => { if (Math.random() < 0.08) this.A.thud(p, 0.2, 60); } , done: () => { this.A.tone(p, 1500, 0.3, 0.08); this.say('Beep beep beep. Laundry done. It smells like flowers and regret.'); } })) return;
    this.A.hum(p, 8, 90, 1.5, 0.18, 'lowpass'); this.say('The washer starts spinning. It thumps like a drum solo.');
  }
  private laptop() {
    this.g.ui.choose('The laptop', ['Watch cat videos', 'Order food online', 'Scroll social media', 'Never mind'], i => {
      if (i === 0) this.say('A cat falls off a sofa. Then another one. I watch forty-five of them. No regrets.');
      else if (i === 1) {
        const riders = (this.g.people as unknown as { riders?: { step: string; t: number }[] } | undefined)?.riders ?? [];
        const r = riders.find(x => x.step === 'off');
        if (r) { r.t = Math.min(r.t, 8); this.say('Ordered a huge koshary. Delivery in... 8 seconds?! ...Wait, it says it goes to the lady in the big bedroom?!'); }
        else this.say('The app says: "All riders are busy. Somewhere in your flat."');
      }
      else if (i === 2) this.say(this.pick(['Someone posted a photo of a cat sitting on a woman\'s head. It has 2 million likes.', 'Gym bro post: "Never skip arm day." I comment: "Never."', 'My aunt shared a 40-minute voice note. I am not listening to it.']));
    }, 15000);
  }

  // ------------------------------------------------------------------------------------------- per frame
  update(dt: number) {
    this.frame++; this.now += dt;
    const power = this.g.s.power;
    for (const sc of Object.values(this.screens)) { if (!power && sc.on) sc.set(-1); sc.update(dt); if (sc.ch === 6 && sc.pen.phase > 0 && sc.pen.phase < 1) sc.pen.phase = Math.min(1, sc.pen.phase + dt * 1.3); }
    if (this.screens['tv'].on) this.L.tvOn = true;
    // the nearest TV that's on talks now and then
    let near: TvScreen | null = null, nd = 7;
    for (const sc of Object.values(this.screens)) if (sc.on && sc.ch < 6) { const d = sc.pos.distanceTo(this.P.pos.clone().setY(1.5)); if (d < nd) { nd = d; near = sc; } }
    if (near) {
      const n = near as TvScreen & { lineT: number }; n.lineT -= dt;
      if (n.lineT <= 0 && !this.g.ui.choosing) { n.lineT = 7 + Math.random() * 5; this.loud(`TV · ${CHANNELS[near.ch]}`, this.pick(TV_LINES[near.ch]), [1.4, 1.1, 0.9, 1.25, 1.0, 0.85][near.ch], 1.0); }
    }
    // timed activity
    const a = this.act;
    if (a) {
      a.t += dt; const k = Math.min(1, a.t / a.dur); a.tick?.(k, dt);
      if (k >= 1) { this.act = null; if (a.freeze) { this.P.frozen = false; this.P.eyeOverride = null; if (a.back) this.P.pos.copy(a.back); } a.done?.(); }
    }
    if (this.npcCooking) { this.flame.scale.setScalar(0.9 + Math.random() * 0.25); if (this.now > this.npcFryT) { this.npcFryT = this.now + 3.9; this.A.sizzle(this.pan.position, 4, 0.3); } }
    // steam
    if (this.steamAt) this.steam.forEach((s, i) => { const q = (this.now * 0.6 + i / this.steam.length) % 1; s.visible = true; s.position.set(this.steamAt!.x + Math.sin(this.now * 2 + i) * 0.04, this.steamAt!.y + q * 0.4, this.steamAt!.z + Math.cos(this.now * 2 + i) * 0.04); s.scale.setScalar(0.6 + q * 1.5); (s.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - q); });
    if (this.mwGlow.visible) (this.mwGlow.material as THREE.MeshBasicMaterial).opacity = 0.7 + Math.sin(this.now * 10) * 0.1;
    // eating animation: lift to the mouth and shrink
    if (this.biteT > 0) { this.biteT -= dt; const b = Math.sin(Math.max(0, this.biteT) / 1.2 * Math.PI); this.hand.position.set(0.2 - b * 0.15, -0.21 + b * 0.12, -0.42 + b * 0.15); this.hand.scale.setScalar(this.biteT > 0 ? 0.3 + 0.7 * (this.biteT / 1.2) : 1); }
    else { this.hand.position.set(0.2, -0.21 + Math.sin(this.now * 2) * 0.005, -0.42); this.hand.scale.setScalar(1); }
    // mirror: flex until you walk away
    if (this.mirror) {
      this.buff.update(dt);
      if (Math.hypot(this.P.pos.x - this.mirror.center.x, this.P.pos.z - this.mirror.center.z) > 3.2) this.endMirror();
    }
  }

  reset() {
    if (this.seat) this.standUp();
    this.hands = []; this.refreshHand(); this.endMirror(); this.board.clear();
    if (this.act?.freeze) { this.P.frozen = false; this.P.eyeOverride = null; }
    this.act = null; this.npcCooking = false; this.fade.style.opacity = '0'; this.pan.visible = this.flame.visible = this.mwGlow.visible = false; this.steamAtPos(null);
    for (const sc of Object.values(this.screens)) sc.set(-1);
  }
}
