// Driving Mom's car yourself: a night city grid with traffic, four places to go (home, the gym, the scooter
// club, the drive-thru), a car screen with turn-by-turn Maps, music and Mom's calls. Keyboard, touch or gamepad.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { speak } from './people';
import { Sky, cairoClock, weather, KIND_TEXT, KIND_ICON } from './sky';
import type { Brawl } from './brawl';
import type { Node as PhoneNode } from './phone';
import { photoMat } from '../world/photo';
import { Blocks } from '../world/facades';

export type Place = 'home' | 'gym' | 'club' | 'mcd' | 'sizzler' | 'seoudi';
export interface CarLike { root: THREE.Group; wheels: THREE.Group[]; steer: THREE.Group; screen?: { cv: HTMLCanvasElement; t: THREE.CanvasTexture } }
export interface Host {
  car: CarLike;
  enter(place: Place): void;
  engine(freq: number, gain: number): void;
  song(): { state: 'ok' | 'none' | 'unknown'; playing: boolean; t: number; d: number; title: string; artist: string };
  songToggle(): void; songPick(): void;
  popup(t: string, big?: boolean): void;
  shirtless(): boolean; storyPosted(): boolean;
}

export const W = new THREE.Vector3(900, 0, -300); // the city
export const ROADS = [-90, -30, 30, 90], HALF = 5;
export const NAMES: Record<Place, string> = { home: 'Home', gym: 'APEX 7★ Fitness', club: 'Moonlight Sports Club', mcd: 'McDonald\'s Drive-Thru', sizzler: 'Sizzler Steakhouse', seoudi: 'Seoudi Market' };
export const ICON: Record<Place, string> = { home: '🏠', gym: '🏋️', club: '🛴', mcd: '🍔', sizzler: '🥩', seoudi: '🛒' };
export const COLOR: Record<Place, string> = { home: '#60a5fa', gym: '#fbbf24', club: '#4ade80', mcd: '#f87171', sizzler: '#e11d48', seoudi: '#16a34a' };
export interface Lot { x0: number; x1: number; z0: number; z1: number; spawn: [number, number]; entry: [number, number] }
export const LOTS: Record<Place, Lot> = {
  home: { x0: -70, x1: -50, z0: -85, z1: -72, spawn: [-60, -76], entry: [-60, -90] },
  mcd: { x0: 50, x1: 70, z0: -85, z1: -72, spawn: [60, -76], entry: [60, -90] },
  club: { x0: -70, x1: -50, z0: 35, z1: 48, spawn: [-60, 44], entry: [-60, 30] },
  gym: { x0: 50, x1: 70, z0: 35, z1: 48, spawn: [60, 44], entry: [60, 30] },
  sizzler: { x0: -10, x1: 10, z0: 35, z1: 48, spawn: [0, 44], entry: [0, 30] },
  seoudi: { x0: -10, x1: 10, z0: -85, z1: -72, spawn: [0, -76], entry: [0, -90] },
};
export const PLACES: Place[] = ['gym', 'sizzler', 'seoudi', 'club', 'mcd', 'home'];

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const glow = (color: string, k = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: k });
function box(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; }
function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
const sign = (text: string, sub: string, bg: string, fg: string) => tex(1024, 256, c => { c.fillStyle = bg; c.fillRect(0, 0, 1024, 256); c.fillStyle = fg; c.font = 'bold 120px sans-serif'; c.textAlign = 'center'; c.fillText(text, 512, 140); c.font = '54px sans-serif'; c.fillText(sub, 512, 220); });

const onRoad = (x: number, z: number) => ROADS.some(r => (Math.abs(z - r) < HALF && Math.abs(x) <= 95) || (Math.abs(x - r) < HALF && Math.abs(z) <= 95));
const inLot = (x: number, z: number) => (Object.keys(LOTS) as Place[]).find(k => { const l = LOTS[k]; return x > l.x0 && x < l.x1 && z > l.z0 - 0.5 && z < l.z1; });
const drivable = (x: number, z: number) => onRoad(x, z) || !!inLot(x, z);

interface Traffic { car: CarLike; pts: THREE.Vector2[]; cum: number[]; len: number; s: number; sp: number; v: number; pos: THREE.Vector3; yaw: number; hold?: boolean }

// ------------------------------------------------------------------------------------------- Mom on the phone
type Where = 'car' | 'gym' | 'club' | 'mcd' | 'sizzler' | 'seoudi';
export class MomPhone {
  state: 'idle' | 'ring' | 'talk' = 'idle'; talkT = 0;
  private next = 40; private calls = 0; private declines = 0; private ringIv = 0; private ringId = 0; private yelled = false;
  crashes = 0;
  constructor(private g: Game, private A: Audio, private host: Host) {}
  reset() { this.next = 40; this.calls = 0; this.declines = 0; this.end(); }
  private mom(line: string, loud = false) { speak(line.toLowerCase(), { who: 'Mom', lang: 'en', pitch: loud ? 1.8 : 1.45, rate: loud ? 1.35 : 1.1, volume: loud ? 1 : 0.85 }); this.g.ui.say(`Mom (phone): "${line}"`); }
  private end() { this.state = 'idle'; clearInterval(this.ringIv); this.ringIv = 0; }
  update(dt: number, where: Where, kmh: number) {
    if (!this.g.lady?.alive) return;
    if (this.state === 'talk') { this.talkT += dt; if (where === 'car' && kmh > 75 && !this.yelled) { this.yelled = true; this.A.tone(null, 900, 0.5, 0.08, 'sawtooth', 1500); this.mom('WHY IS THE ENGINE SCREAMING?! SLOW DOWN! RIGHT NOW!', true); } return; }
    if (this.state === 'ring' || this.calls >= 5) return;
    this.next -= dt; if (this.next <= 0) this.ring(where);
  }
  /** Mom calls (or you call her from the car screen). Her calls ring your iPhone: it pops up by itself. */
  ring(where: Where, byMe = false) {
    if (this.state !== 'idle' || !this.g.lady?.alive) return;
    if (byMe) { this.state = 'talk'; this.talkT = 0; this.yelled = false; this.next = 100 + Math.random() * 60; this.play(this.node(where, true)); return; }
    const ph = this.g.phone, mc = ph?.contact('mom');
    if (ph && mc) {
      const ok = ph.ringIn(mc, () => this.node(where, false), {
        answered: () => { this.state = 'talk'; this.talkT = 0; this.yelled = false; this.next = 100 + Math.random() * 60; },
        declined: () => { this.state = 'idle'; this.declines++; this.next = 14; this.g.ui.say('I decline. She will call again. She ALWAYS calls again.'); },
        missed: () => { this.state = 'idle'; this.declines++; this.next = 20; },
        after: () => this.end(),
      });
      if (ok) { this.state = 'ring'; this.calls++; } else this.next = 25; // you're on another call: she tries again later
      return;
    }
    // no phone (shouldn't happen): the old ring on the car speakers
    this.state = 'ring'; this.calls++;
    const tone = () => this.A.tune(null, [988, 784, 988, 784, 0, 0], 0.12, 0.05, 'sine'); tone(); this.ringIv = window.setInterval(tone, 1500);
    const id = ++this.ringId;
    setTimeout(() => { if (this.state === 'ring' && this.ringId === id) { clearInterval(this.ringIv); this.ringIv = 0; this.state = 'idle'; this.declines++; this.next = 20; this.g.ui.toast('📞 Missed call from Mom.'); } }, 12800);
    this.g.ui.choose('📞 Mom is calling…', ['Answer', 'Decline'], i => {
      clearInterval(this.ringIv); this.ringIv = 0; this.ringId++;
      if (i === 0) { this.state = 'talk'; this.talkT = 0; this.yelled = false; this.next = 100 + Math.random() * 60; this.play(this.node(where, false)); }
      else { this.state = 'idle'; this.declines++; this.next = 14; }
    }, 12000);
  }
  /** Plays a conversation through the game's own subtitles and choices (the car screen's Phone tab). */
  private play(n: PhoneNode) {
    let wait = 0; for (const l of n.say) { setTimeout(() => this.mom(l, l === l.toUpperCase() || /[A-Z]{4,}/.test(l)), wait); wait += 900 + l.length * 62; }
    setTimeout(() => {
      if (n.opts?.length) this.g.ui.choose('Talking to Mom', n.opts.map(o => o.label), i => this.play(n.opts![Math.max(0, i)].to()), 12000);
      else setTimeout(() => this.end(), 1200);
    }, wait);
  }
  /** The conversation: what she says, what you can answer. */
  private node(where: Where, byMe: boolean): PhoneNode {
    const angry = this.declines > 0 && !byMe; this.declines = 0;
    const bye = where === 'car' ? 'Okay. Love you. Drive SLOWLY. Both hands on the wheel.' : 'Okay. Love you. Don\'t come home too late.';
    const opts = (list: [string, string][]) => list.map(([label, reply]) => ({ label, to: () => ({ say: [reply, bye] }) }));
    const lead = angry ? ['WHY did you decline me?! I thought you were DEAD in a ditch!'] : [];
    if (byMe) return { say: ['You called ME? Is everything okay?! What happened?!'], opts: opts([['Everything\'s fine, I just wanted to say hi', 'Oh. ...That\'s sweet. You scared me. Hi, habibi.'], ['Can you make dinner when I\'m back?', 'Dinner? Now?! ...There\'s rice in the fridge. I\'ll warm it.'], ['Do you need anything from outside?', 'Bread. And milk. And come home.']]) };
    if (this.crashes >= 3 && where === 'car') { this.crashes = 0; return { say: [...lead, 'Why does my car app say COLLISION DETECTED?! THREE TIMES?!'], opts: opts([['It was a pothole, Mom', 'A pothole. Three potholes. Hmm.'], ['Your app is broken', 'My app is NOT broken. YOU are broken.']]) }; }
    if (where === 'gym') return { say: [...lead, this.host.storyPosted() && this.host.shirtless() ? 'I saw your story. PUT. A SHIRT. ON. ...You look healthy though. Tell your friends hi.' : 'Are you at that gym again? At this hour? Who goes to the gym this late?!'], opts: opts([['Just one more set, Mom', 'One more set, one more set. That\'s what you said last time and came back at SIX.'], ['The bros say hi', 'Hi to the boys. Tell Omar his mother called me too.'], ['I\'m eating clean, don\'t worry', 'Clean?! I saw the McDonald\'s bag in my car last week.']]) };
    if (where === 'seoudi') return { say: [...lead, 'Are you at Seoudi? Without me?! ...Okay. Since you are there.'], opts: opts([['Do you need anything, Mom?', 'Eggs, the thirty tray. White cheese, the salty one. Bread from the bakery, still warm. And dish soap.'], ['I\'m eating at the hot food counter', 'Hot food? Their molokhia is not like mine. ...Is it good? Don\'t tell me it\'s good.'], ['I\'m in the queue', 'Then put the phone down and pay. Check the receipt!']]) };
    return { say: [...lead, ['Where ARE you? I looked out the window and my CAR is not there.', 'Are you driving? Are you wearing your seatbelt?', 'Are you okay? You didn\'t say goodbye.'][this.calls % 3]], opts: opts([['Driving to the gym, Mom', 'The GYM? Now?! ...Fine. Drive slowly and don\'t park near the trees, the birds.'], ['Getting McDonald\'s', 'McDonald\'s again? Bring me fries. Large. Don\'t tell your father.'], ['Going to Seoudi Market', 'Seoudi? Good. Get eggs, bread, white cheese and dish soap. And check the dates on the milk!'], ['Just driving around', 'Driving around in MY car. With MY petrol. Come home soon.']]) };
  }
}
// ===========================================================================================
export class City {
  active = false;
  private grp = new THREE.Group();
  private traffic: Traffic[] = [];
  private v = 0; private steer = 0; private yaw = 0; private chase = false; private hornCd = 0; private crashCd = 0; private thinkCd = 0;
  private dest: Place | null = null; private route: THREE.Vector2[] = []; private routeT = 0; private spoken = ''; private arrivedSaid = false;
  private tab: 'maps' | 'music' | 'phone' = 'maps';
  private panel: HTMLElement; private hud: HTMLElement; private hint: HTMLElement; private spd: HTMLElement;
  private head = new THREE.SpotLight('#fff6e0', 0, 60, 0.55, 0.5, 1.2); private wheelHands: THREE.Mesh[] = [];
  private padPrev: boolean[] = []; private turbo = false; private auto = false; private stuckT = 0; private revT = 0; private blockT = 0; private ignoreT = 0;
  private solids: [number, number, number, number][] = [];
  phone: MomPhone; sky: Sky; onFoot = false; private lampM!: THREE.MeshStandardMaterial; private facadeM: THREE.MeshStandardMaterial[] = []; private carCol = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, id: 'city-car', enabled: false };
  private carHot = { id: 'city-car', box: new THREE.Box3() }; private bumpCd = 0; private boltCd = 0; private revBeepT = 0;
  brawl?: Brawl;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, private host: Host, mkCar: (c: string) => CarLike, private lights: THREE.PointLight[]) {
    this.grp.position.copy(W); scene.add(this.grp); this.grp.visible = false;
    this.phone = new MomPhone(g, A, host);
    this.build(mkCar);
    this.sky = new Sky(scene, () => { if (this.boltCd <= 0) { this.boltCd = 2; setTimeout(() => this.A.thud(this.P.camera.position.clone().add(new THREE.Vector3(30, 20, 0)), 1, 38), 700 + Math.random() * 1500); } });
    (g as unknown as { colliders: object[] }).colliders.push(this.carCol); g.hot.push(this.carHot);
    // the car-screen panel (the same canvas as the screen in the dashboard)
    this.panel = document.createElement('div'); this.panel.className = 'cplay hidden';
    this.panel.innerHTML = `<div class="cpt"><button data-t="maps" class="on">Maps<kbd>N</kbd></button><button data-t="music">Music</button><button data-t="phone">Phone</button></div><div class="cpc"></div>
      <div class="cpd">${PLACES.map(p => `<button data-d="${p}">${ICON[p]} ${p === 'mcd' ? 'McDonald\'s' : p === 'club' ? 'Scooters' : p === 'gym' ? 'Gym' : p === 'sizzler' ? 'Sizzler' : p === 'seoudi' ? 'Seoudi' : 'Home'}</button>`).join('')}<button data-a="auto">🤖 Autodrive<kbd>P</kbd></button><button data-a="skip">⏩ Skip drive<kbd>K</kbd></button></div>
      <div class="cpm"><button data-m="play">⏯ Play / pause</button><button data-m="pick">🎵 Music library <kbd>M</kbd></button></div>
      <div class="cpp"><button data-p="call">📞 Call Mom</button></div><div class="cph">G destination · P autodrive · K skip · N next screen · M music</div>`;
    document.body.append(this.panel);
    this.panel.querySelectorAll<HTMLButtonElement>('[data-t]').forEach(b => b.addEventListener('click', () => this.setTab(b.dataset.t as 'maps')));
    this.panel.querySelectorAll<HTMLButtonElement>('[data-d]').forEach(b => b.addEventListener('click', () => this.go(b.dataset.d as Place)));
    this.panel.querySelector('[data-a="auto"]')!.addEventListener('click', () => this.toggleAuto());
    this.panel.querySelector('[data-a="skip"]')!.addEventListener('click', () => this.skip());
    this.panel.querySelector('[data-m="play"]')!.addEventListener('click', () => this.host.songToggle());
    this.panel.querySelector('[data-m="pick"]')!.addEventListener('click', () => this.host.songPick());
    this.panel.querySelector('[data-p="call"]')!.addEventListener('click', () => this.phone.ring('car', true));
    this.panel.addEventListener('pointerdown', e => e.stopPropagation());
    this.hud = document.createElement('div'); this.hud.className = 'chud hidden';
    this.hud.innerHTML = `<div class="cspd"></div><div class="chint"></div><div class="cbtn"><button data-c="horn">📯 Horn<kbd>B</kbd></button><button data-c="view">🎥 View<kbd>C</kbd></button><button data-c="turbo">🔥 Turbo<kbd>Shift</kbd></button><button data-c="auto">🤖 Autodrive<kbd>P</kbd></button><button data-c="skip">⏩ Skip drive<kbd>K</kbd></button><button data-c="music">🎵 Music<kbd>M</kbd></button><button data-c="park">🚪 Park · get out<kbd>E</kbd></button></div>`;
    document.body.append(this.hud); this.spd = this.hud.querySelector('.cspd')!; this.hint = this.hud.querySelector('.chint')!;
    this.hud.querySelectorAll<HTMLButtonElement>('[data-c]').forEach(b => {
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const c = b.dataset.c; if (c === 'horn') this.horn(); else if (c === 'view') this.chase = !this.chase; else if (c === 'turbo') this.turbo = true; else if (c === 'auto') this.toggleAuto(); else if (c === 'skip') this.skip(); else if (c === 'music') this.host.songPick(); else this.interact(); });
      if (b.dataset.c === 'turbo') for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => (this.turbo = false));
    });
    addEventListener('keydown', e => {
      if (!this.active || this.g.paused || this.g.ui.open) return;
      if (this.onFoot) return;
      if (e.code === 'KeyB') this.horn(); else if (e.code === 'KeyC' || e.code === 'KeyV') this.chase = !this.chase;
      else if (e.code === 'KeyN') this.setTab(this.tab === 'maps' ? 'music' : this.tab === 'music' ? 'phone' : 'maps');
      else if (e.code === 'KeyP' && !e.repeat) this.toggleAuto();
      else if (e.code === 'KeyK' && !e.repeat) this.skip();
    });
  }

  // ------------------------------------------------------------------------------------------- the city itself
  /** Cairo apartment blocks (plastered floors over small shops), batched into a few meshes when the city is built. */
  private blocks = new Blocks();
  private block(_g: THREE.Object3D, variant: number, w: number, d: number, floors: number, x: number, z: number, shops: boolean) { this.blocks.add(variant, w, d, floors, x, z, shops); }
  private build(mkCar: (c: string) => CarLike) {
    const g = this.grp;
    // ground: real photo surfaces (Poly Haven, CC0): concrete pavers on the pavements, worn asphalt on the roads
    box(g, 260, 0.04, 260, photoMat('interlocking_concrete_pavers', 217, 217, { color: new THREE.Color(1.3, 1.26, 1.2) }), 0, -0.03, 0);
    const roadX = photoMat('asphalt_02', 50, 2.5, { color: '#a4a4a4' }), roadZ = photoMat('asphalt_02', 2.5, 50, { color: '#a4a4a4' });
    // painted lines: matte paint that still catches headlights a little at night (road paint has glass beads in it)
    const line = std('#dcd8cc', { roughness: 0.6, emissive: '#e8e4d8', emissiveIntensity: 0.12 }), yel = glow('#f2c94c', 0.8);
    for (const r of ROADS) {
      box(g, 200, 0.02, HALF * 2, roadX, 0, 0.0, r); box(g, HALF * 2, 0.021, 200, roadZ, r, 0.0, 0);
      for (let s = -95; s < 95; s += 6) { if (ROADS.some(q => Math.abs(s + 1.5 - q) < 6)) continue; box(g, 3, 0.03, 0.18, line, s + 1.5, 0.01, r); box(g, 0.18, 0.03, 3, line, r, 0.01, s + 1.5); }
      for (const q of ROADS) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) box(g, dz ? HALF * 2 : 0.5, 0.03, dz ? 0.5 : HALF * 2, glow('#f5f5f5', 0.5), q + dx * 6.2, 0.011, r + dz * 6.2).visible = q === r ? false : true; // stop lines (decor)
      void yel;
    }
    // blocks of buildings, leaving room for the four places
    let n = 0; const curb = std('#a8a39a', { roughness: 0.9 }), walk = photoMat('interlocking_concrete_pavers', 42, 42, { color: new THREE.Color(1.38, 1.34, 1.28) });
    const cells = [[-85, -35], [-25, 25], [35, 85]];
    for (const [x0, x1] of cells) for (const [z0, z1] of cells) {
      box(g, x1 - x0, 0.16, z1 - z0, [curb, curb, walk, curb, curb, curb], (x0 + x1) / 2, 0.08, (z0 + z1) / 2); // a raised pavement with a concrete kerb
      for (const [bx, bz] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const cx = x0 + (x1 - x0) * bx, cz = z0 + (z1 - z0) * bz;
        if ((Object.keys(LOTS) as Place[]).some(k => { const l = LOTS[k]; return Math.abs(cx - (l.x0 + l.x1) / 2) < 16 && cz > l.z0 - 14 && cz < l.z1 + 16; })) continue;
        this.block(g, n % 5, 19, 19, 2 + ((n * 37) % 7), cx, cz, true); n++;
        this.solid(cx - 9.6, cx + 9.6, cz - 9.6, cz + 9.6);
      }
    }
    const ring: [number, number][] = []; for (let k = 0; k < 8; k++) { const t = -105 + k * 30; ring.push([t, -116], [t, 116], [-116, t], [116, t]); }
    for (let i = 0; i < ring.length; i++) this.block(g, i % 5, 24, 24, 5 + (i % 5) * 2, ring[i][0], ring[i][1], true);
    for (const [x0, x1, z0, z1] of [[-100, -97, -100, 100], [97, 100, -100, 100], [-100, 100, -100, -97], [-100, 100, 97, 100]]) this.solid(x0, x1, z0, z1);
    // street lamps (instanced)
    const lampPts: THREE.Vector3[] = [];
    for (const r of ROADS) for (let s = -84; s <= 84; s += 24) { lampPts.push(new THREE.Vector3(s, 0, r + 6.6), new THREE.Vector3(r - 6.6, 0, s + 12)); }
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 6.5, 6), std('#3c4046'), lampPts.length), headM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.16, 0.4), this.lampM = glow('#ffcf8a', 4), lampPts.length);
    const mm = new THREE.Matrix4(); lampPts.forEach((p, i) => { pole.setMatrixAt(i, mm.makeTranslation(p.x, 3.25, p.z)); headM.setMatrixAt(i, mm.makeTranslation(p.x, 6.45, p.z)); });
    g.add(pole, headM);
    // the four places
    for (const k of Object.keys(LOTS) as Place[]) {
      const l = LOTS[k], cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2;
      box(g, l.x1 - l.x0, 0.03, l.z1 - l.z0, photoMat('asphalt_02', (l.x1 - l.x0) / 4, (l.z1 - l.z0) / 4, { color: '#8e8e8e' }), cx, 0.01, cz);
      const edge = glow(COLOR[k], 2.2);
      box(g, l.x1 - l.x0, 0.04, 0.25, edge, cx, 0.03, l.z1); box(g, 0.25, 0.04, l.z1 - l.z0, edge, l.x0, 0.03, cz); box(g, 0.25, 0.04, l.z1 - l.z0, edge, l.x1, 0.03, cz);
      for (let x = l.x0 + 3.3; x < l.x1 - 1; x += 3.3) box(g, 0.12, 0.03, 4.5, glow('#d8d4c8', 0.5), x, 0.03, l.z1 - 2.6);
      // a floating map pin you can see from afar
      const pin = new THREE.Group(); pin.position.set(cx, 14, cz + 6); g.add(pin);
      const pc = glow(COLOR[k], 2.5); const ball = new THREE.Mesh(new THREE.SphereGeometry(1.4, 18, 14), pc); ball.position.y = 1.2; pin.add(ball);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.6, 18).rotateX(Math.PI), pc); cone.position.y = -0.8; pin.add(cone);
      this.pins.push(pin);
      const bz = l.z1 + 9;
      if (k === 'home') {
        this.block(g, 0, 22, 14, 7, cx, bz, false); this.solid(cx - 11, cx + 11, bz - 7, bz + 7);
        const s = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: sign('HOME', 'our building · top floor', '#0b2a4a', '#ffffff'), toneMapped: false })); s.position.set(cx, 2.2, bz - 7.05); s.rotation.y = Math.PI; g.add(s);
      } else if (k === 'gym') {
        box(g, 26, 9, 14, new THREE.MeshPhysicalMaterial({ color: '#1b2430', roughness: 0.08, metalness: 0.7, envMapIntensity: 1.5 }), cx, 4.5, bz); this.solid(cx - 13, cx + 13, bz - 7, bz + 7);
        for (let i = 0; i < 6; i++) box(g, 3.2, 6.5, 0.1, glow(i % 2 ? '#ffe6b0' : '#fff3d6', 1.6), cx - 10 + i * 4, 3.6, bz - 7.06);
        box(g, 26.4, 0.4, 14.4, glow('#fbbf24', 2.5), cx, 9.1, bz);
        const s = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: sign('APEX 7★', 'FITNESS · OPEN 24/7', '#0d0d10', '#f5c542'), toneMapped: false })); s.position.set(cx, 11.5, bz - 6); s.rotation.y = Math.PI; g.add(s);
      } else if (k === 'sizzler') {
        // a dark stone steakhouse with warm windows, a red awning and a gold sign
        box(g, 20, 8, 12, std('#2a2420', { roughness: 0.8 }), cx, 4, bz); this.solid(cx - 10, cx + 10, bz - 6, bz + 6);
        for (let i = 0; i < 5; i++) box(g, 2.4, 3.6, 0.1, glow('#ffc27a', 1.4), cx - 8 + i * 4, 2.6, bz - 6.06);
        box(g, 20.4, 0.3, 12.4, std('#c9a24a', { metalness: 1, roughness: 0.3 }), cx, 8.1, bz);
        const aw = box(g, 8, 0.12, 2.2, std('#8a1020'), cx, 4.8, bz - 7); aw.rotation.x = 0.25;
        for (const sx of [-1, 1]) { box(g, 0.2, 3.4, 0.2, std('#1d1d20'), cx + sx * 5, 1.7, bz - 8.4); box(g, 0.5, 0.6, 0.5, glow('#ffd9a0', 3), cx + sx * 5, 3.6, bz - 8.4); }
        const s = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: sign('SIZZLER', '★★★★★ STEAKHOUSE', '#120c09', '#e8c46a'), toneMapped: false })); s.position.set(cx, 6.2, bz - 6.07); s.rotation.y = Math.PI; g.add(s);
      } else if (k === 'seoudi') {
        // a big white supermarket box with a glass front, a green band and the name in plain letters; trolleys outside
        box(g, 30, 9, 14, std('#ecebe6', { roughness: 0.85 }), cx, 4.5, bz); this.solid(cx - 15, cx + 15, bz - 7, bz + 7);
        box(g, 30.4, 1.6, 14.4, std('#1f7a3a', { roughness: 0.6 }), cx, 8.4, bz);
        for (let i = 0; i < 7; i++) if (i !== 3) box(g, 3.4, 3.6, 0.1, glow('#f4fbff', 1.3), cx - 12 + i * 4, 2.2, bz - 7.06);
        box(g, 3.2, 3.0, 0.1, glow('#dff3ff', 1.8), cx, 1.6, bz - 7.06);
        const aw = box(g, 7, 0.14, 2.2, std('#1f7a3a'), cx, 4.2, bz - 8); aw.rotation.x = 0.2;
        const s = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({ map: sign('SEOUDI MARKET', 'groceries · butcher · bakery · hot food', '#1f7a3a', '#ffffff'), toneMapped: false })); s.position.set(cx, 6.2, bz - 7.08); s.rotation.y = Math.PI; g.add(s);
        const wire = std('#c3c8ce', { metalness: 0.8, roughness: 0.3 });
        for (let i = 0; i < 7; i++) { box(g, 0.55, 0.5, 0.85, wire, cx + 8 + i * 0.25, 0.7, bz - 9.2); box(g, 0.6, 0.05, 0.05, std('#1f7a3a'), cx + 8 + i * 0.25, 1.0, bz - 9.7); }
      } else if (k === 'club') {
        box(g, 26, 2, 0.1, std('#2f6d4a', { transparent: true, opacity: 0.85 }), cx, 1, bz - 4); this.solid(cx - 13, cx + 13, bz - 4.2, bz - 3.8);
        for (const sx of [-1, 1]) { box(g, 0.3, 12, 0.3, std('#5a5f66'), cx + sx * 12, 6, bz); box(g, 1.6, 0.6, 0.3, glow('#fffbe8', 4), cx + sx * 12, 12, bz); }
        const s = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: sign('MOONLIGHT', 'SPORTS CLUB · E-SCOOTERS', '#0b2a4a', '#ffd166'), toneMapped: false })); s.position.set(cx, 4.5, bz - 4.1); s.rotation.y = Math.PI; g.add(s);
      } else {
        box(g, 16, 4.5, 11, std('#3a3a3f'), cx, 2.25, bz); this.solid(cx - 8, cx + 8, bz - 5.5, bz + 5.5); box(g, 16.3, 0.9, 11.3, std('#da291c'), cx, 4.1, bz);
        const arches = tex(256, 256, c => { c.strokeStyle = '#ffc72c'; c.lineWidth = 30; c.beginPath(); c.moveTo(28, 230); c.bezierCurveTo(28, -20, 124, -20, 128, 140); c.bezierCurveTo(132, -20, 228, -20, 228, 230); c.stroke(); });
        box(g, 0.4, 11, 0.4, std('#5a5f66'), cx + 9, 5.5, bz - 6); const s = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: arches, transparent: true, toneMapped: false, side: THREE.DoubleSide })); s.position.set(cx + 9, 12.5, bz - 6); g.add(s);
        const t2 = new THREE.Mesh(new THREE.PlaneGeometry(8, 1), new THREE.MeshBasicMaterial({ map: sign('DRIVE-THRU', 'open all night', '#da291c', '#ffc72c'), toneMapped: false })); t2.position.set(cx, 4.1, bz - 5.7); t2.rotation.y = Math.PI; g.add(t2);
      }
    }
    // traffic going round the blocks, on the right
    const loops = [[[-30, -30], [30, -30], [30, 30], [-30, 30]], [[-90, -90], [90, -90], [90, 90], [-90, 90]], [[-90, -30], [-90, 90], [30, 90], [30, -30]], [[90, 30], [-30, 30], [-30, -90], [90, -90]]];
    const cols = ['#d9d9d9', '#b8860b', '#2e5c8a', '#8a1c1c', '#f1f1f1', '#1f1f22', '#4a6b3a', '#c0c0c0'];
    for (let i = 0; i < 8; i++) {
      const L = loops[i % 4], dir = i % 2 ? 1 : -1, raw = (dir > 0 ? L : [...L].reverse()).map(([x, z]) => new THREE.Vector2(x, z));
      const pts: THREE.Vector2[] = [];
      for (let k = 0; k < raw.length; k++) { // shift each corner into the right-hand lane
        const a = raw[(k - 1 + raw.length) % raw.length], b = raw[k], c = raw[(k + 1) % raw.length];
        const d1 = b.clone().sub(a).normalize(), d2 = c.clone().sub(b).normalize(), n1 = new THREE.Vector2(-d1.y, d1.x), n2 = new THREE.Vector2(-d2.y, d2.x);
        pts.push(b.clone().add(n1.add(n2).multiplyScalar(2.5)));
      }
      pts.push(pts[0].clone());
      const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + pts[k].distanceTo(pts[k - 1]));
      const car = mkCar(cols[i]); car.root.visible = false; this.scene.add(car.root);
      this.traffic.push({ car, pts, cum, len: cum[cum.length - 1], s: (i * 53) % cum[cum.length - 1], sp: 9 + (i % 3) * 2, v: 0, pos: new THREE.Vector3(), yaw: 0 });
    }
    this.facadeM.push(...this.blocks.build(g)); // every apartment block, merged into a few meshes
  }
  private pins: THREE.Group[] = [];
  private solid(x0: number, x1: number, z0: number, z1: number) { this.solids.push([x0 - 0.2, x1 + 0.2, z0 - 0.2, z1 + 0.2]); (this.g as unknown as { colliders: object[] }).colliders.push({ minX: W.x + x0, maxX: W.x + x1, minZ: W.z + z0, maxZ: W.z + z1, id: 'city', enabled: true }); }
  /** The sidewalk loops round each block, for the people on foot. */
  walkLoops(): number[][][] { const cells = [[-85, -35], [-25, 25], [35, 85]], out: number[][][] = []; for (const [x0, x1] of cells) for (const [z0, z1] of cells) out.push([[x0 + 1.6, z0 + 1.6], [x1 - 1.6, z0 + 1.6], [x1 - 1.6, z1 - 1.6], [x0 + 1.6, z1 - 1.6]]); return out; }

  // ------------------------------------------------------------------------------------------- in and out
  /** preset: drive straight there (e.g. Omar wants the gym) instead of asking where to. */
  enter(at: Place, preset?: Place) {
    const car = this.host.car, l = LOTS[at];
    this.active = true; this.grp.visible = true; this.traffic.forEach(t => (t.car.root.visible = true));
    this.yaw = Math.PI; this.v = 0; this.steer = 0; this.chase = false; this.arrivedSaid = true; this.spoken = ''; this.onFoot = false;
    car.root.position.set(W.x + l.spawn[0], 0, W.z + l.spawn[1]); car.root.rotation.set(0, this.yaw, 0);
    car.wheels.slice(0, 2).forEach(w => (w.rotation.order = 'YXZ'));
    if (!this.wheelHands.length) { const skin = std('#c98a5c', { roughness: 0.6 }); for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), skin); h.scale.set(1, 1, 1.4); h.position.set(sx * 0.17, 0.02, 0.02); car.steer.add(h); this.wheelHands.push(h); } }
    this.scene.add(this.head, this.head.target); this.sky.show(true);
    this.seatIn();
    this.panel.classList.remove('hidden'); this.hud.classList.remove('hidden');
    const cv = car.screen?.cv; if (cv) { cv.classList.add('cpcv'); this.panel.querySelector('.cpc')!.append(cv); }
    this.setTab('maps');
    this.brawl?.populate(W, this.walkLoops(), true, 16);
    this.auto = false; this.drawAuto();
    if (preset) this.go(preset);
    else if (at === 'home') this.g.ui.choose('Mom\'s car, all mine. Where to?', ['APEX 7★ gym', 'Sizzler ★★★★★ steakhouse', 'Seoudi Market (groceries and hot food)', 'Scooter club', 'McDonald\'s drive-thru', 'Just drive around'], i => { if (i >= 0 && i < 5) this.go((['gym', 'sizzler', 'seoudi', 'club', 'mcd'] as Place[])[i]); }, 15000);
    else { this.setDest(null); this.g.ui.toast('Pick where to go on the car screen (or press G).'); }
    this.g.ui.toast('W / S or ↑ / ↓ gas & brake · A / D or ← / → steer · Shift turbo · Space handbrake · P autodrive · K skip · B horn · C camera · E stopped: get out');
    const w = weather(); setTimeout(() => { const ww = weather(); if (ww.ok) this.g.ui.toast(`Cairo now: ${cairoClock()} · ${Math.round(ww.temp)}°C, ${KIND_TEXT[this.sky.kind]}`); else this.g.ui.toast(`Cairo now: ${cairoClock()}`); }, w.ok ? 300 : 3500);
  }
  exit() {
    this.active = false; this.grp.visible = false; this.traffic.forEach(t => (t.car.root.visible = false));
    this.panel.classList.add('hidden'); this.hud.classList.add('hidden'); this.head.intensity = 0; this.scene.remove(this.head, this.head.target);
    this.sky.show(false); (this.scene.background as THREE.Color).set('#05070c');
    this.wheelHands.forEach(h => (h.visible = false)); this.host.engine(40, 0);
    this.onFoot = false; this.carCol.enabled = false; this.carHot.box.makeEmpty(); this.brawl?.clear();
  }
  /** The car's chimes: a seatbelt ding-ding-ding getting in, a door chime getting out. */
  private chime(inCar: boolean) { if (inCar) this.A.tune(null, [880, 0, 880, 0, 880], 0.22, 0.03, 'sine'); else this.A.tune(null, [1175, 880], 0.28, 0.03, 'sine'); }
  private seatIn() {
    this.chime(true);
    this.onFoot = false; this.carCol.enabled = false; this.carHot.box.makeEmpty();
    this.wheelHands.forEach(h => (h.visible = true));
    this.P.frozen = true; this.P.eyeOverride = 1.2; this.P.yaw = this.yaw + Math.PI; this.P.pitch = -0.08; this.P.lift = 0; this.P.roll = 0;
    this.panel.classList.remove('hidden'); this.hud.classList.remove('foot');
  }
  /** Your driver's door (for the angry driver to come and open). */
  driverDoor() { if (this.onFoot || !this.active) return null; const car = this.host.car.root; car.updateMatrixWorld(); return car.localToWorld(new THREE.Vector3(1.25, 0, -0.1)); }
  /** Someone yanked your door open and pulled you out onto the road. */
  dragOut() {
    if (this.onFoot || !this.active) return;
    this.getOut(true);
    const P = this.P; P.eyeOverride = 0.35; P.pitch = 0.5; // on the ground, looking up at him
    setTimeout(() => { if (P.eyeOverride === 0.35) P.eyeOverride = null; }, 1400);
    this.g.ui.toast('He dragged you out of the car! Click / Q to hit back (hold for a hard one).');
  }
  private getOut(dragged = false) {
    const car = this.host.car.root; car.updateMatrixWorld();
    const spots = [new THREE.Vector3(1.7, 0, 0.2), new THREE.Vector3(-1.7, 0, 0.2), new THREE.Vector3(0, 0, -3.4)].map(v => car.localToWorld(v));
    const free = spots.find(p => !this.blocked(p.x, p.z)); if (!free) { this.g.ui.say('No room to open the door here.'); return; }
    this.onFoot = true; this.v = 0; this.auto = false; this.drawAuto(); this.host.engine(40, 0); this.A.thud(car.position.clone().setY(0.9), 0.5, 85); this.chime(false);
    this.P.pos.set(free.x, 0, free.z); this.P.frozen = false; this.P.eyeOverride = null; this.P.yaw = this.yaw + Math.PI;
    this.wheelHands.forEach(h => (h.visible = false));
    // the parked car is solid, and E on it gets you back in
    const c = Math.abs(Math.cos(this.yaw)), s = Math.abs(Math.sin(this.yaw)), hx = c * 0.95 + s * 2.4, hz = s * 0.95 + c * 2.4;
    Object.assign(this.carCol, { minX: car.position.x - hx, maxX: car.position.x + hx, minZ: car.position.z - hz, maxZ: car.position.z + hz, enabled: true });
    this.carHot.box.setFromCenterAndSize(car.position.clone().setY(0.8), new THREE.Vector3(hx * 2 + 0.2, 1.6, hz * 2 + 0.2));
    this.panel.classList.add('hidden'); this.hud.classList.add('foot');
    if (!dragged) this.g.ui.toast('On foot. People on the sidewalks will chat. Click / Q to hit (hold for a hard one). E at the car to drive.');
  }
  private blocked(x: number, z: number) { return (this.g as unknown as { colliders: { minX: number; maxX: number; minZ: number; maxZ: number; enabled?: boolean }[] }).colliders.some(c => c.enabled !== false && x + 0.35 > c.minX && x - 0.35 < c.maxX && z + 0.35 > c.minZ && z - 0.35 < c.maxZ); }
  /** For the phone's Maps: where you are in the city (relative to its centre), which way you face, and the route. */
  mapInfo() {
    const car = this.host.car.root.position, p = this.onFoot ? this.P.pos : car;
    return { x: p.x - W.x, z: p.z - W.z, yaw: this.onFoot ? this.P.yaw + Math.PI : this.yaw, onFoot: this.onFoot, dest: this.dest, route: this.route.map(v => [v.x, v.y] as [number, number]), auto: this.auto, carX: car.x - W.x, carZ: car.z - W.z };
  }
  /** The phone's Maps "Go": route there, then ask how (drive / autodrive / skip). */
  navTo(p: Place) { this.go(p); }
  /** G: pick a destination */
  ask() { if (this.onFoot) { this.g.ui.say('I need to be in the car to use the map. E at the car.'); return; } this.g.ui.choose('Navigate to…', PLACES.map(p => NAMES[p]), i => { if (i >= 0) this.go(PLACES[i]); }, 12000); }
  /** Pick a destination, then how to get there: drive, let the car drive, or skip straight there. */
  private go(p: Place) {
    if (this.onFoot) { this.g.ui.say('I need to be in the car for that. E at the car.'); return; }
    this.setDest(p);
    this.g.ui.choose(`Route to ${NAMES[p]}`, ['Drive myself', 'Autodrive · the car drives itself', 'Skip the drive'], i => { if (i === 1) this.toggleAuto(true); else if (i === 2) this.skip(); }, 12000);
  }
  private toggleAuto(on = !this.auto) {
    if (this.onFoot) return;
    if (on && !this.dest) { this.g.ui.toast('Pick a destination first.'); this.ask(); return; }
    this.auto = on; this.stuckT = 0; this.revT = 0; this.drawAuto();
    if (on) { this.g.ui.toast('Autodrive on. Touch the pedals or the steering to take over.'); this.voice('Autodrive engaged.'); } else this.g.ui.toast('Autodrive off.');
  }
  private drawAuto() { this.panel.querySelector('[data-a="auto"]')?.classList.toggle('on', this.auto); this.hud.querySelector('[data-c="auto"]')?.classList.toggle('on', this.auto); }
  private skip() {
    if (this.onFoot) { this.g.ui.say('Back in the car first.'); return; }
    if (!this.dest) { this.g.ui.toast('Pick a destination first, then skip.'); this.ask(); return; }
    const d = this.dest; this.auto = false; this.drawAuto(); this.v = 0; this.host.engine(40, 0); this.host.enter(d);
  }
  private open(x: number, z: number) { return Math.abs(x) < 96.5 && Math.abs(z) < 96.5 && !this.solids.some(s => x > s[0] && x < s[1] && z > s[2] && z < s[3]); }
  /** The car drives itself along the route, keeping right, slowing for corners, traffic and the car park. */
  private autopilot(dt: number): { thr: number; brk: number; st: number } {
    const c = this.host.car.root.position, r = this.route, me = new THREE.Vector2(c.x - W.x, c.z - W.z), stop = { thr: 0, brk: 1, st: 0 };
    if (!this.dest) { this.auto = false; this.drawAuto(); return stop; }
    if (r.length < 2) return stop;
    const end = r[r.length - 1], left = me.distanceTo(end), lot = inLot(me.x, me.y);
    if (lot === this.dest && left < 5) { if (Math.abs(this.v) < 0.8) { this.auto = false; this.drawAuto(); this.interact(); } return stop; }
    if (this.revT > 0) { this.revT -= dt; return { thr: 0, brk: 1, st: this.steer > 0 ? -1 : 1 }; }
    let need = 5 + Math.abs(this.v) * 0.35, tgt = end.clone();
    for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1], seg = a.distanceTo(b); if (seg < 0.01) continue;
      if (need <= seg) { const d = b.clone().sub(a).divideScalar(seg), lane = i < r.length - 2 && seg > 9 ? 2.3 : 0; tgt = a.clone().addScaledVector(d, need); tgt.x += -d.y * lane; tgt.y += d.x * lane; break; }
      need -= seg;
    }
    let err = Math.atan2(tgt.x - me.x, tgt.y - me.y) - this.yaw; err = Math.atan2(Math.sin(err), Math.cos(err));
    const st = THREE.MathUtils.clamp(-err * 2.4, -1, 1), turn = this.nextTurn();
    let vt = 13; if (Math.abs(err) > 0.3) vt = 6; if (turn.dir !== 'arrive' && turn.dist < 22) vt = Math.min(vt, turn.dist < 11 ? 4.5 : 6.5); if (left < 24) vt = Math.min(vt, 3 + left * 0.3);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    // give way to traffic ahead, but don't wait forever in a stand-off (they wait for us too)
    this.ignoreT -= dt;
    const jam = this.traffic.some(t => { const dx = t.pos.x - c.x, dz = t.pos.z - c.z, ah = dx * fx + dz * fz; return ah > 0 && ah < 10 && Math.abs(dx * fz - dz * fx) < 2.4; });
    if (jam && this.ignoreT <= 0) { vt = 0; this.blockT += dt; if (this.blockT > 2.5) { this.blockT = 0; this.ignoreT = 4; this.horn(); } } else if (!jam) this.blockT = 0;
    // wedged against something: back up a little, then try again
    if (Math.abs(this.v) < 0.4) {
      this.stuckT += dt;
      if (this.stuckT > 1.6) {
        this.stuckT = 0;
        const close = this.traffic.filter(t => t.pos.distanceTo(c) < 8);
        if (close.length) { close.forEach(t => { t.s = (t.s - 14 + t.len) % t.len; t.v = 0; }); this.ignoreT = 3; this.horn(); } // they back up and wave you through
        else if (vt > 0) this.revT = 1.1;
      }
    } else this.stuckT = 0;
    return this.v < vt - 0.5 ? { thr: 0.75, brk: 0, st } : this.v > vt + 1 ? { thr: 0, brk: 0.55, st } : { thr: 0, brk: 0, st };
  }
  private setDest(p: Place | null) {
    this.dest = p; this.route = []; this.routeT = 0; this.spoken = ''; this.arrivedSaid = false;
    this.panel.querySelectorAll<HTMLElement>('[data-d]').forEach(b => b.classList.toggle('on', b.dataset.d === p));
    this.pins.forEach((pin, i) => (pin.visible = !p || (Object.keys(LOTS) as Place[])[i] === p));
    if (p) { this.setTab('maps'); this.voice(`Starting route to ${NAMES[p].replace('7★', 'seven star').replace('\'', '')}.`); }
  }
  private setTab(t: 'maps' | 'music' | 'phone') { this.tab = t; this.panel.dataset.tab = t; this.panel.querySelectorAll<HTMLElement>('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); }
  private voice(line: string) { speak(line.toLowerCase(), { who: 'nav', lang: 'en', pitch: 1.05, rate: 1.05, volume: 0.7 }); }
  private horn() { if (this.hornCd > 0) return; this.hornCd = 0.5; this.A.horn(this.host.car.root.position.clone().setY(1)); }
  interact(id = '') {
    if (this.onFoot) { if (id === 'city-car' || this.host.car.root.position.distanceTo(this.P.pos) < 3.6) { this.A.thud(this.host.car.root.position.clone().setY(0.9), 0.5, 85); this.seatIn(); } return; }
    const c = this.host.car.root.position, lot = inLot(c.x - W.x, c.z - W.z);
    if (lot && Math.abs(this.v) < 2.5) { this.host.engine(40, 0); this.host.enter(lot); return; }
    if (lot) { this.g.ui.say('Slow down first, then park.'); return; }
    if (Math.abs(this.v) < 1.2) { this.g.ui.choose('Stopped by the sidewalk.', ['Get out and walk around', 'Navigate to…', 'Keep driving'], i => { if (i === 0) this.getOut(); else if (i === 1) this.ask(); }, 12000); return; }
    this.ask();
  }

  // ------------------------------------------------------------------------------------------- per frame
  update(dt: number) {
    if (!this.active) return;
    const dimUi = this.g.paused || this.g.ui.open; this.panel.classList.toggle('dim', dimUi); this.hud.classList.toggle('dim', dimUi);
    const P = this.P, k = P.keys, car = this.host.car;
    this.hornCd -= dt; this.crashCd -= dt; this.thinkCd -= dt; this.bumpCd -= dt; this.boltCd -= dt;
    // Cairo's sky right now: day/night light on the lamps, windows and headlights
    const { day, dim } = this.sky.update(dt, this.onFoot ? P.pos : car.root.position);
    const lightsOn = Math.max(1 - day, dim * 0.8);
    this.lampM.emissiveIntensity = 0.25 + lightsOn * 3.8; this.facadeM.forEach(m => (m.emissiveIntensity = lightsOn * 1.25)); // lit windows and shop fronts after dark
    this.head.intensity = this.onFoot ? 0 : 6 + lightsOn * 60;
    this.lights.forEach(l => (l.intensity = (1 - day) * 22));
    if (this.onFoot) {
      this.updTraffic(dt, P.pos);
      this.spd.textContent = `${cairoClock()}  ${KIND_ICON[this.sky.kind]}${weather().ok ? ` ${Math.round(weather().temp)}°C` : ''}`;
      this.hint.textContent = 'On foot · E at the car to drive · click / Q to hit';
      this.hud.classList.remove('lot'); this.phone.update(dt, 'car', 0); this.pins.forEach(p => (p.rotation.y += dt));
      return;
    }
    // inputs: keyboard, touch stick, gamepad
    let thr = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) + Math.max(0, P.touchMove.y), brk = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + Math.max(0, -P.touchMove.y);
    let st = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + P.touchMove.x;
    let turbo = this.turbo || k.has('ShiftLeft') || k.has('ShiftRight') || P.touchRun, hand = k.has('Space');
    const pad = navigator.getGamepads?.()[0];
    if (pad) {
      const ax = pad.axes[0] ?? 0; if (Math.abs(ax) > 0.12) st += ax;
      thr += pad.buttons[7]?.value ?? 0; brk += pad.buttons[6]?.value ?? 0; turbo = turbo || !!pad.buttons[5]?.pressed; hand = hand || !!pad.buttons[1]?.pressed;
      const edge = (i: number) => { const now = !!pad.buttons[i]?.pressed, was = this.padPrev[i]; this.padPrev[i] = now; return now && !was; };
      if (edge(0)) this.interact(); if (edge(2)) this.horn(); if (edge(3)) this.chase = !this.chase; if (edge(9)) this.ask();
    }
    // touching the controls takes the wheel back from the autopilot
    if (this.auto && (thr > 0.05 || brk > 0.05 || Math.abs(st) > 0.15 || hand)) { this.auto = false; this.g.ui.toast('Autodrive off. You\'re driving.'); this.drawAuto(); }
    if (this.auto) { const a = this.autopilot(dt); thr = a.thr; brk = a.brk; st = a.st; turbo = false; }
    thr = Math.min(1, thr); brk = Math.min(1, brk); st = THREE.MathUtils.clamp(st, -1, 1);
    // an easy, forgiving saloon: gentle top speed, strong brakes, quick self-centring steering
    const wet = this.sky.kind === 'rain' || this.sky.kind === 'storm', vmax = turbo ? 30 : 19;
    if (thr > 0 && this.v > -0.5) this.v += (this.v < vmax ? (turbo ? 10 : 7) * thr : -5) * dt;
    else if (thr > 0) this.v = Math.min(0, this.v + 14 * thr * dt); // gas while rolling back: stop first
    if (brk > 0) this.v += (this.v > 0.3 ? (wet ? -13 : -18) : this.v > -6 ? -5 : 0) * brk * dt;
    if (!thr && !brk) this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), (2.2 + Math.abs(this.v) * 0.04) * dt);
    if (hand) this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 12 * dt);
    const sMax = 0.62 / (1 + Math.abs(this.v) * 0.03);
    this.steer += (st * sMax - this.steer) * Math.min(1, dt * (st ? 8 : 10));
    const yawRate = this.v * Math.tan(this.steer) / 2.75 * (hand && Math.abs(this.v) > 6 ? 1.5 : 1) * (wet ? 0.95 : 1);
    const prevYaw = this.yaw; this.yaw -= yawRate * dt;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const px = car.root.position.x, pz = car.root.position.z, nx = px + fx * this.v * dt, nz = pz + fz * this.v * dt;
    // roads, sidewalks, car parks: all fine. Only buildings and the edge of town stop you.
    const ok = (x: number, z: number, yw: number) => { const s = Math.sin(yw), c = Math.cos(yw); return [[0.85, 2.3], [-0.85, 2.3], [0.85, -2.3], [-0.85, -2.3], [0, 2.3], [0, -2.3]].every(([a, b]) => this.open(x - W.x + c * a + s * b, z - W.z - s * a + c * b)); };
    // people in the way: you stamp on the brakes, they shout at you
    const front = new THREE.Vector3(nx + fx * 2.2 * Math.sign(this.v || 1), 0, nz + fz * 2.2 * Math.sign(this.v || 1));
    // fast enough and they're done for: thrown over the bonnet, and the car barely slows
    if (Math.abs(this.v) > 4.5 && this.brawl?.runOver(front, 1.7, new THREE.Vector3(fx, 0, fz).multiplyScalar(this.v))) {
      this.v *= 0.8; this.phone.crashes++; let n = 0; const iv = setInterval(() => { P.pitch += (Math.random() - 0.5) * 0.06; if (++n > 8) clearInterval(iv); }, 30);
      if (this.thinkCd <= 0) { this.thinkCd = 12; setTimeout(() => this.g.ui.say(['...Was that a person?', 'Oh no. Oh no no no.', 'He came out of nowhere!'][Math.floor(Math.random() * 3)]), 900); }
    }
    else if (Math.abs(this.v) > 0.3 && this.brawl?.carNear(front, 1.9)) { if (Math.abs(this.v) > 3 && this.bumpCd <= 0) { this.bumpCd = 2; this.A.tone(car.root.position.clone().setY(0.5), 160, 0.25, 0.05, 'sawtooth', 90); } this.v = 0; }
    const near = this.traffic.find(t => t.pos.distanceTo(new THREE.Vector3(nx, 0, nz)) < 3.6);
    if (near || !ok(nx, nz, this.yaw)) {
      // slide along walls instead of bouncing off them
      const sx = ok(nx, pz, this.yaw) && !near, sz = ok(px, nz, this.yaw) && !near;
      if (Math.abs(this.v) > 8 && this.crashCd <= 0) {
        this.crashCd = 1.5; this.A.thud(car.root.position.clone().setY(0.8), 0.7, 60); this.host.popup('BONK!'); this.phone.crashes++;
        if (this.thinkCd <= 0) { this.thinkCd = 12; this.g.ui.say(['Mom is going to KILL me.', 'That wall came out of nowhere.', 'Nobody saw that. NOBODY saw that.'][Math.floor(Math.random() * 3)]); }
        if (near) {
          near.v = 0; setTimeout(() => this.A.horn(near.pos.clone().setY(1), 0.4), 300);
          // road rage: the other driver gets out
          if (!near.hold && this.brawl?.roadRage(near.car.root, parked => { near.hold = parked; })) near.hold = true;
        }
      }
      if (sx) car.root.position.x = nx; else if (sz) car.root.position.z = nz;
      this.v *= sx || sz ? 0.92 : near ? 0 : -0.15;
      if (!ok(car.root.position.x, car.root.position.z, this.yaw)) this.yaw = prevYaw;
    } else car.root.position.set(nx, 0, nz);
    car.root.rotation.set(0, this.yaw, -this.steer * Math.min(1, Math.abs(this.v) / 20) * 0.05);
    car.wheels.forEach((w, i) => { w.rotation.x += this.v * dt / 0.33; if (i < 2) w.rotation.y = this.steer; });
    car.steer.rotation.z = -this.steer * 2.6;
    // the engine: almost silent at a standstill, louder as you speed up (and when you press the gas)
    const sp = Math.abs(this.v);
    this.host.engine(38 + sp * 4.2 % 60 + (turbo && thr ? 30 : 0), 0.004 + Math.min(0.05, sp * 0.0026) + thr * Math.min(0.018, 0.004 + sp * 0.002));
    // reversing: beep beep beep
    this.revBeepT -= dt;
    if (this.v < -0.4 && this.revBeepT <= 0) { this.revBeepT = 0.62; this.A.tone(null, 1250, 0.2, 0.028, 'sine'); }
    // the camera: driver's seat (look around with the mouse) or chase
    car.root.updateMatrixWorld();
    const seat = car.root.localToWorld(new THREE.Vector3(0.38, 0, -0.12)); P.pos.set(seat.x, 0, seat.z); P.yaw += this.yaw - prevYaw; P.eyeOverride = 1.2;
    const cam = P.camera;
    if (this.chase) { cam.position.set(car.root.position.x - fx * 7.5, 3.1, car.root.position.z - fz * 7.5); cam.lookAt(car.root.position.x + fx * 4, 1.0, car.root.position.z + fz * 4); }
    else { cam.position.set(seat.x, 1.2, seat.z); cam.rotation.set(P.pitch, P.yaw, 0, 'YXZ'); }
    this.head.position.copy(car.root.localToWorld(new THREE.Vector3(0, 0.75, 2.4))); this.head.target.position.copy(car.root.localToWorld(new THREE.Vector3(0, 0, 22)));
    this.lights.forEach((l, i) => { const a = [14, -8, 34][i]; l.position.set(car.root.position.x + fx * a, 6.2, car.root.position.z + fz * a); });
    this.updTraffic(dt, car.root.position);
    this.pins.forEach(p => (p.rotation.y += dt));
    // navigation
    const kmh = Math.abs(this.v) * 3.6;
    this.routeT -= dt; if (this.dest && this.routeT <= 0) { this.routeT = 0.5; this.route = this.plan(new THREE.Vector2(car.root.position.x - W.x, car.root.position.z - W.z), this.dest); }
    const lot = inLot(car.root.position.x - W.x, car.root.position.z - W.z);
    this.spd.textContent = `${kmh.toFixed(0)} km/h ${this.v < -0.3 ? 'R' : 'D'}${turbo && thr ? '  TURBO' : ''}`;
    this.hint.textContent = lot ? `${NAMES[lot]}: E (or Ⓐ) to park and go in` : this.dest ? `${this.auto ? '🤖 Autodrive ' : ''}→ ${NAMES[this.dest]}${this.auto ? '' : ' · P autodrive · K skip'}` : 'G: choose a destination';
    this.hud.classList.toggle('lot', !!lot);
    if (lot && lot === this.dest && !this.arrivedSaid) { this.arrivedSaid = true; this.voice(`You have arrived at ${NAMES[lot].replace('7★', 'seven star').replace('\'', '')}.`); }
    this.phone.update(dt, 'car', kmh);
    this.draw(kmh);
  }
  private updTraffic(dt: number, me: THREE.Vector3) {
    for (const t of this.traffic) {
      if (t.hold) { t.v = 0; continue; } // stopped after a crash: its driver is out on the road
      const toMe = me.clone().sub(t.pos), ahead = toMe.x * Math.sin(t.yaw) + toMe.z * Math.cos(t.yaw), side = Math.abs(toMe.x * Math.cos(t.yaw) - toMe.z * Math.sin(t.yaw));
      const want = ahead > 0 && ahead < 10 && side < 2.6 ? 0 : t.sp; t.v += (want - t.v) * Math.min(1, dt * (want ? 0.8 : 3));
      t.s = (t.s + t.v * dt) % t.len; let i = 1; while (i < t.cum.length - 1 && t.cum[i] < t.s) i++;
      const a = t.pts[i - 1], b = t.pts[i], f = (t.s - t.cum[i - 1]) / (t.cum[i] - t.cum[i - 1]);
      t.pos.set(W.x + a.x + (b.x - a.x) * f, 0, W.z + a.y + (b.y - a.y) * f);
      const ty = Math.atan2(b.x - a.x, b.y - a.y); let d = ty - t.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); t.yaw += d * Math.min(1, dt * 4);
      t.car.root.position.copy(t.pos); t.car.root.rotation.set(0, t.yaw, 0); t.car.wheels.forEach(w => (w.rotation.x += t.v * dt / 0.33));
    }
  }

  // ------------------------------------------------------------------------------------------- routing on the road grid
  private plan(p: THREE.Vector2, dest: Place): THREE.Vector2[] {
    const l = LOTS[dest], entry = new THREE.Vector2(l.entry[0], l.entry[1]), lotC = new THREE.Vector2((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2);
    const inL = inLot(p.x, p.y); const start = inL ? new THREE.Vector2(LOTS[inL].entry[0], LOTS[inL].entry[1]) : p.clone();
    if (inL === dest) return [p, lotC];
    const ends = (q: THREE.Vector2): THREE.Vector2[] => {
      const out: THREE.Vector2[] = []; const snap = (v: number) => ROADS.reduce((a, r) => (Math.abs(r - v) < Math.abs(a - v) ? r : a), ROADS[0]);
      const onH = ROADS.find(r => Math.abs(q.y - r) < HALF + 1), onV = ROADS.find(r => Math.abs(q.x - r) < HALF + 1);
      if (onH !== undefined) { const lo = Math.max(...ROADS.filter(r => r <= q.x), -90), hi = Math.min(...ROADS.filter(r => r >= q.x), 90); out.push(new THREE.Vector2(lo, onH), new THREE.Vector2(hi, onH)); }
      if (onV !== undefined) { const lo = Math.max(...ROADS.filter(r => r <= q.y), -90), hi = Math.min(...ROADS.filter(r => r >= q.y), 90); out.push(new THREE.Vector2(onV, lo), new THREE.Vector2(onV, hi)); }
      if (!out.length) out.push(new THREE.Vector2(snap(q.x), snap(q.y)));
      return out;
    };
    const key = (v: THREE.Vector2) => `${v.x},${v.y}`;
    const dij = (s: THREE.Vector2) => { // tiny grid: 16 nodes
      const dist = new Map<string, number>([[key(s), 0]]), prev = new Map<string, string>(), q = [key(s)], done = new Set<string>();
      while (q.length) {
        q.sort((a, b) => dist.get(a)! - dist.get(b)!); const u = q.shift()!; if (done.has(u)) continue; done.add(u);
        const [ux, uz] = u.split(',').map(Number); const i = ROADS.indexOf(ux), j = ROADS.indexOf(uz);
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { if (a < 0 || b < 0 || a > 3 || b > 3) continue; const v = `${ROADS[a]},${ROADS[b]}`, nd = dist.get(u)! + 60; if (nd < (dist.get(v) ?? 1e9)) { dist.set(v, nd); prev.set(v, u); q.push(v); } }
      }
      return { dist, prev };
    };
    let best: THREE.Vector2[] = [], bestD = 1e9;
    { // already on the same stretch of road as the destination: straight there
      const A = ends(start), B = ends(entry);
      for (let i = 0; i + 1 < A.length; i += 2) for (let j = 0; j + 1 < B.length; j += 2) if (A[i].equals(B[j]) && A[i + 1].equals(B[j + 1])) { bestD = start.distanceTo(entry); best = []; }
    }
    for (const a of ends(start)) { const { dist, prev } = dij(a); for (const b of ends(entry)) {
      const d = start.distanceTo(a) + (dist.get(key(b)) ?? 1e9) + b.distanceTo(entry); if (d >= bestD) continue;
      const path: THREE.Vector2[] = []; let c: string | undefined = key(b); while (c) { const [x, z] = c.split(',').map(Number); path.unshift(new THREE.Vector2(x, z)); c = prev.get(c); }
      bestD = d; best = path;
    } }
    const r = [p, ...(inL ? [start] : []), ...best, entry, lotC];
    return r.filter((v, i) => i === 0 || v.distanceTo(r[i - 1]) > 0.5);
  }
  private nextTurn(): { dist: number; dir: 'left' | 'right' | 'straight' | 'arrive' } {
    const r = this.route; if (r.length < 2) return { dist: 0, dir: 'arrive' };
    let d = r[0].distanceTo(r[1]);
    for (let i = 1; i < r.length - 1; i++) {
      const a = r[i].clone().sub(r[i - 1]).normalize(), b = r[i + 1].clone().sub(r[i]).normalize(), cross = a.x * b.y - a.y * b.x;
      if (Math.abs(cross) > 0.5 && i < r.length - 2) return { dist: d, dir: cross > 0 ? 'right' : 'left' };
      d += r[i].distanceTo(r[i + 1]);
    }
    return { dist: d, dir: 'arrive' };
  }

  // ------------------------------------------------------------------------------------------- the screen
  /** Cairo time + weather, top right of the car screen */
  private clock(c: CanvasRenderingContext2D) {
    const w = weather(); c.textAlign = 'right'; c.fillStyle = '#ffffff'; c.font = 'bold 20px sans-serif';
    c.fillText(`${w.ok ? `${KIND_ICON[this.sky.kind]} ${Math.round(w.temp)}°  ` : ''}${cairoClock()}`, 500, this.tab === 'maps' ? 24 : 30);
  }
  private draw(kmh: number) {
    const sc = this.host.car.screen; if (!sc) return; const c = sc.cv.getContext('2d')!, w = 512, h = 300;
    const car = this.host.car.root.position, px = car.x - W.x, pz = car.z - W.z, yw = this.yaw;
    const ph = this.phone.state;
    c.fillStyle = '#10141b'; c.fillRect(0, 0, w, h);
    if (ph !== 'idle') { // incoming / ongoing call
      c.fillStyle = '#1c2533'; c.fillRect(0, 0, w, h); c.fillStyle = '#34c759'; c.beginPath(); c.arc(256, 110, 52, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 52px sans-serif'; c.textAlign = 'center'; c.fillText('M', 256, 128);
      c.font = 'bold 30px sans-serif'; c.fillText('Mom', 256, 200); c.font = '20px sans-serif'; c.fillStyle = '#b8c2cf';
      const t = this.phone.talkT; c.fillText(ph === 'ring' ? 'incoming call…' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, 256, 232);
      sc.t.needsUpdate = true; return;
    }
    if (this.tab === 'music' || this.tab === 'phone') {
      const s = this.host.song();
      const g = c.createLinearGradient(20, 40, 190, 210); g.addColorStop(0, '#f72585'); g.addColorStop(0.5, '#7209b7'); g.addColorStop(1, '#4cc9f0');
      c.fillStyle = g; c.beginPath(); c.roundRect(24, 46, 160, 160, 14); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.font = 'bold 28px sans-serif'; c.textAlign = 'center'; c.fillText('عمرو دياب', 104, 136);
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = 'bold 28px sans-serif'; c.fillText(this.tab === 'phone' ? 'Phone' : (s.title.length > 18 ? s.title.slice(0, 17) + '…' : s.title), 206, 84);
      c.fillStyle = '#aab3c0'; c.font = '20px sans-serif';
      if (this.tab === 'phone') { c.fillText('Mom · mobile', 206, 118); c.fillText('Tap "Call Mom" below', 206, 148); }
      else if (s.state === 'none') { c.fillStyle = '#ffb4b4'; c.fillText('No songs found yet', 206, 156); c.fillStyle = '#c9d2de'; c.font = '17px sans-serif'; c.fillText('"Music library" below (M)', 206, 184); }
      else {
        c.fillText(s.artist || 'Music library · M', 206, 116);
        const p = s.d ? s.t / s.d : 0; c.fillStyle = '#2a3140'; c.fillRect(206, 170, 280, 6); c.fillStyle = '#fc3c44'; c.fillRect(206, 170, 280 * p, 6);
        for (let i = 0; i < 12; i++) { const hh = s.playing ? 6 + Math.abs(Math.sin(performance.now() / 1000 * (5 + i) + i)) * 26 : 4; c.fillStyle = '#4cc9f0'; c.fillRect(206 + i * 9, 158 - hh, 6, hh); }
        c.fillStyle = '#fff'; c.font = 'bold 30px sans-serif'; c.fillText(s.playing ? '❚❚  playing' : '▶  paused', 206, 230);
      }
      c.fillStyle = '#aab3c0'; c.font = '16px sans-serif'; c.textAlign = 'right'; c.fillText(`${kmh.toFixed(0)} km/h`, 498, 290);
      this.clock(c); sc.t.needsUpdate = true; return;
    }
    // Maps: heading-up, the car near the bottom
    const S = 1.25, cx = 256, cy = 212, fx = Math.sin(yw), fz = Math.cos(yw), rx = -fz, rz = fx;
    const tf = (x: number, z: number): [number, number] => { const dx = x - px, dz = z - pz; return [cx + (dx * rx + dz * rz) * S, cy - (dx * fx + dz * fz) * S]; };
    c.lineCap = 'round';
    c.strokeStyle = '#3a414d'; c.lineWidth = HALF * 2 * S + 2;
    for (const r of ROADS) { c.beginPath(); c.moveTo(...tf(-95, r)); c.lineTo(...tf(95, r)); c.stroke(); c.beginPath(); c.moveTo(...tf(r, -95)); c.lineTo(...tf(r, 95)); c.stroke(); }
    for (const k of Object.keys(LOTS) as Place[]) { const l = LOTS[k]; const [x, y] = tf((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2); c.fillStyle = k === this.dest ? COLOR[k] : '#2b313b'; c.beginPath(); c.arc(x, y, k === this.dest ? 13 : 10, 0, Math.PI * 2); c.fill(); c.font = '15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ICON[k], x, y + 1); }
    c.textBaseline = 'alphabetic';
    if (this.route.length > 1) {
      for (const [col, lw] of [['#1d4ed8', 9], ['#60a5fa', 5]] as [string, number][]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); this.route.forEach((v, i) => { const [x, y] = tf(v.x, v.y); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); }
    }
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(cx, cy - 13); c.lineTo(cx + 9, cy + 9); c.lineTo(cx, cy + 4); c.lineTo(cx - 9, cy + 9); c.closePath(); c.fill();
    // top banner + bottom bar
    c.fillStyle = '#0f5132'; c.fillRect(0, 0, w, 58);
    c.fillStyle = '#fff'; c.textAlign = 'left';
    if (this.dest) {
      const n = this.nextTurn(), m = Math.max(0, Math.round(n.dist / 10) * 10);
      c.font = 'bold 40px sans-serif'; c.fillText(n.dir === 'left' ? '↰' : n.dir === 'right' ? '↱' : n.dir === 'arrive' ? '⚑' : '↑', 16, 44);
      c.font = 'bold 24px sans-serif'; c.fillText(n.dir === 'arrive' ? (n.dist < 25 ? `Arrived: ${NAMES[this.dest]}` : `${NAMES[this.dest]} · ${m} m`) : m < 10 ? `Turn ${n.dir} now` : `Turn ${n.dir} in ${m} m`, 66, 38);
      if (n.dir !== 'arrive' && n.dist < 45) { const kk = `${this.dest}:${this.route[Math.min(2, this.route.length - 1)].x},${this.route[Math.min(2, this.route.length - 1)].y}:${n.dir}`; if (kk !== this.spoken) { this.spoken = kk; this.voice(`In ${Math.max(10, m)} meters, turn ${n.dir}.`); } }
      let total = 0; for (let i = 1; i < this.route.length; i++) total += this.route[i].distanceTo(this.route[i - 1]);
      c.fillStyle = 'rgba(16,20,27,0.88)'; c.fillRect(0, h - 40, w, 40); c.fillStyle = '#34d399'; c.font = 'bold 20px sans-serif'; c.fillText(`${Math.max(1, Math.round(total / 9 / 60))} min`, 14, h - 13);
      c.fillStyle = '#c9d2de'; c.font = '18px sans-serif'; c.fillText(`${(total / 1000).toFixed(1)} km · ${kmh.toFixed(0)} km/h`, 90, h - 13);
    } else { c.font = 'bold 24px sans-serif'; c.fillText('Where to? Pick a place below', 16, 38); }
    const s = this.host.song(); if (s.playing) { c.fillStyle = '#fc3c44'; c.font = 'bold 16px sans-serif'; c.textAlign = 'right'; c.fillText('♪ ' + (s.title.length > 26 ? s.title.slice(0, 25) + '…' : s.title), 498, this.dest ? h - 13 : 290); }
    this.clock(c);
    sc.t.needsUpdate = true;
  }
}
