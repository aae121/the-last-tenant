// Visitors and a very angry man.
// - Delivery riders ring at the front door now and then: the talabat rider or the 4 Seeds rider, every few minutes
//   at random (never both at once). The door swings open, he announces the order, walks in to the screaming lady (in bed or
//   wherever she's wandering), hands it over and leaves. (The door stays locked for you: it's part of the story.)
// - The father, a grumpy man in a galabeya, lives his life: football on the couch, cooking at the stove, and long
//   locked-door toilet visits. He no longer storms around fighting on his own: he only blows up when something
//   actually happens to him (you hit him).
// Voices: Microsoft Edge's natural (online, neural) voices when there's internet, one voice per character; the
// computer's built-in voices when offline or when an online voice fails. Always with subtitles.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import type { Lighting } from '../world/lighting';
import type { DoorObj } from '../world/world';
import type { AABB } from '../world/kit';
import { ROOMS } from '../world/world';
import { Nav, Mover } from './friends';
import type { Target } from './hit';

// ----------------------------------------------------------------------------------------------- speech
// Who gets which natural voice (Edge's online voices, by first name; the first one found is used).
const CAST: Record<string, string[]> = {
  mom: ['Jenny', 'Michelle', 'Aria'], dad: ['Roger', 'Davis', 'Guy'], omar: ['Andrew', 'Brian', 'Christopher'], karma: ['Ana', 'Maisie'], kid: ['Maisie', 'Ana'],
  cook: ['Mitchell', 'Luke', 'Eric'], bro0: ['Guy', 'Eric'], bro1: ['Christopher', 'Eric'], bro2: ['Ryan', 'Thomas'], bro3: ['Steffan', 'Liam'],
  chef: ['Connor', 'Liam'], maitre: ['Thomas', 'Ryan'], cashier: ['Emma', 'Libby', 'Clara'], staff: ['William', 'Liam'], barista: ['Brian', 'Eric'],
  rider1: ['Prabhat', 'William'], rider2: ['Liam', 'Connor'], announcer: ['Sonia', 'Libby'], nav: ['Aria', 'Jenny'], speaker: ['Eric', 'Guy'], crew: ['Michelle', 'Ava'],
};
const POOL = { m: ['Guy', 'Eric', 'Christopher', 'Steffan', 'William', 'Liam', 'Connor', 'Ryan', 'Brian', 'Prabhat', 'Thomas', 'James', 'Wayne', 'Sam', 'Luke'], f: ['Ava', 'Emma', 'Libby', 'Clara', 'Natasha', 'Emily', 'Neerja', 'Michelle', 'Sonia', 'Molly', 'Leah', 'Rosa', 'Luna'] };
function roleOf(who: string, pitch: number) {
  const w = who.toLowerCase();
  if (/\bmom\b|mother|madam|screaming lady/.test(w)) return 'mom';
  if (/\bdad\b|father/.test(w)) return 'dad';
  if (/karma/.test(w)) return 'karma';
  if (w === 'omar' || /omar ayman/.test(w)) return 'omar';
  if (/omar maher/.test(w)) return 'bro0'; if (/youssef/.test(w)) return 'bro1'; if (/zi?ad/.test(w)) return 'bro2'; if (/mohamed/.test(w)) return 'bro3';
  if (/old cook/.test(w) || w === 'cook') return 'cook';
  if (/chef|butcher|baker/.test(w)) return 'chef';
  if (/ma[iî]tre|waiter/.test(w)) return 'maitre';
  if (/cashier/.test(w)) return 'cashier';
  if (/barista/.test(w)) return 'barista';
  if (/talabat/.test(w)) return 'rider1'; if (/4 seeds/.test(w)) return 'rider2';
  if (/store speaker|announce/.test(w)) return 'announcer';
  if (/\bnav\b|navigation/.test(w)) return 'nav';
  if (/drive-thru|speaker/.test(w)) return 'speaker';
  if (/crew|window/.test(w)) return 'crew';
  if (/\bkid\b|child/.test(w)) return 'kid';
  return (pitch >= 1.15 ? 'f:' : 'm:') + w; // strangers: a steady voice of their own from the pool
}
let natDownUntil = 0; // only after the online voices fail again and again: built-in voices for a few seconds
let natFails: number[] = [];
/** An online voice failed: retry with natural voices; only three failures within 20 s pause them (for 6 s). */
function natFail() { const now = performance.now(); natFails = natFails.filter(t => now - t < 20000); natFails.push(now); if (natFails.length >= 3) { natDownUntil = now + 6000; natFails = []; } }
const natOk = () => navigator.onLine && performance.now() >= natDownUntil;
addEventListener('offline', () => (natDownUntil = Infinity));
addEventListener('online', () => (natDownUntil = 0));
const naturalVoices = (synth: SpeechSynthesis) => synth.getVoices().filter(v => !v.localService && /natural|online|google/i.test(v.name) && v.lang.toLowerCase().startsWith('en'));
/** The last few voice events, for checking which voice each character got: window.__voiceLog in the console. */
function vlog(ev: string) { const L = ((window as unknown as { __voiceLog?: string[] }).__voiceLog ??= []); L.push(`${(performance.now() / 1000).toFixed(1)}s ${ev}`); if (L.length > 80) L.shift(); }
// Edge lists its online voices a few seconds after the page opens: lines said before that wait for them (up to 4 s)
// instead of going out in the built-in voice.
let waiting: (() => void)[] = []; let waitT = 0;
const flushWaiting = () => { const w = waiting; waiting = []; clearTimeout(waitT); waitT = 0; for (const f of w) f(); };
window.speechSynthesis?.getVoices(); // Edge only starts loading its voice list when a page first asks for it
window.speechSynthesis?.addEventListener?.('voiceschanged', () => { if (waiting.length && naturalVoices(speechSynthesis).length) flushWaiting(); });
function pickNatural(role: string, all: SpeechSynthesisVoice[]) {
  // "Andrew" also finds "AndrewMultilingual" (Edge writes some names joined up)
  const find = (n: string) => all.find(v => new RegExp(`\\b${n}(?:Multilingual)?\\b`, 'i').test(v.name)) ?? all.find(v => v.name.toLowerCase().includes(n.toLowerCase()));
  for (const n of CAST[role] ?? []) { const v = find(n); if (v) return v; }
  const pool = POOL[role.startsWith('f:') ? 'f' : 'm'].map(find).filter((v): v is SpeechSynthesisVoice => !!v);
  const list = pool.length ? pool : all; let h = 0; for (const c of role) h = (h * 31 + c.charCodeAt(0)) | 0;
  return list[Math.abs(h) % list.length];
}
type SpeakOpts = { who?: string; lang?: string; pitch?: number; rate?: number; volume?: number };
/** Every line sent to the speech engine and not finished yet. Kept here (Edge forgets events of utterances nobody holds
 *  on to) and watched: when Edge stalls or quietly drops lines, they are said again, so no line goes silent. */
type Line = { text: string; o: SpeakOpts; natural: boolean; tries: number; started: boolean; done: boolean; u?: SpeechSynthesisUtterance };
const live: Line[] = [];
let lastProgress = 0, resetting = false;
const touch = () => (lastProgress = performance.now());
function localVoice(want: string) {
  const l = speechSynthesis.getVoices().filter(v => v.localService);
  return l.find(v => v.lang.toLowerCase().startsWith(want)) ?? (want === 'en' ? l[0] : undefined);
}
/** Hand one line to the engine, with the natural voice or the built-in one. */
function send(L: Line, natural: boolean, why = '') {
  const synth = speechSynthesis, o = L.o, want = o.lang ?? 'en', who = o.who ?? '?', pitch = o.pitch ?? 1, rate = o.rate ?? 1;
  const voice = natural ? pickNatural(roleOf(who, pitch), naturalVoices(synth)) : localVoice(want);
  if (!voice) { vlog(`no voice at all · ${who}`); L.done = true; return; }
  L.natural = natural; L.started = false; L.done = false; L.tries++;
  const u = new SpeechSynthesisUtterance(L.text); u.voice = voice; u.lang = voice.lang; u.volume = o.volume ?? 1;
  if (natural) { u.pitch = rate >= 1.25 ? 1.08 : 1; u.rate = Math.min(1.25, Math.max(0.9, rate)); } // a real voice: keep its own pitch, a bit faster when shouting
  else { u.pitch = pitch; u.rate = rate; }
  const tag = `${who} → ${voice.name.replace(/^Microsoft /, '').replace(/ Online.*$/, '')}`;
  u.onstart = () => { if (L.u !== u) return; L.started = true; touch(); vlog((natural ? 'natural · ' : `built-in${why ? ' (' + why + ')' : ''} · `) + tag); };
  u.onboundary = () => { if (L.u === u) { L.started = true; touch(); } };
  u.onend = () => { if (L.u !== u) return; L.done = true; touch(); };
  u.onerror = e => {
    if (L.u !== u || resetting) return; touch();
    if (e.error === 'interrupted' || e.error === 'canceled') { L.done = true; return; }
    vlog(`error ${e.error} · ${tag}`);
    if (natural) { natFail(); const again = L.tries < 3 && natOk(); send(L, again, again ? '' : 'online voice error: ' + e.error); } else L.done = true;
  };
  L.u = u;
  if (!synth.speaking && !synth.pending) touch(); // the wait for this line starts now
  synth.speak(u);
}
/** Once a second: a stuck engine is restarted and every unfinished line is said again; lines Edge dropped are re-sent. */
function watchSpeech() {
  const synth = window.speechSynthesis; if (!synth) return;
  for (let i = live.length - 1; i >= 0; i--) if (live[i].done) live.splice(i, 1);
  if (!live.length) return;
  if (synth.paused) synth.resume();
  const now = performance.now(), head = live[0], quiet = now - lastProgress;
  const limit = head.started ? 3000 + head.text.length * 110 : head.natural ? 7000 : 4000; // a long line takes longer to say
  const dropped = !synth.speaking && !synth.pending && quiet > 1500; // the engine is idle but our lines never finished
  if (quiet < limit && !dropped) return;
  const rest = live.filter(l => !l.done);
  vlog(`${dropped ? 'engine dropped' : 'engine stuck'}: saying ${rest.length} line(s) again`);
  resetting = true; synth.cancel(); resetting = false; touch();
  for (const L of rest) {
    if (L.tries >= 4) { L.done = true; continue; } // three goes with natural voices and one with the built-in one: give up on this line
    if (L.natural && !L.started) natFail();
    const natural = L.natural && !L.started && L.tries < 3 && natOk();
    send(L, natural, natural ? '' : 'online voice stuck');
  }
}
if (typeof window !== 'undefined' && window.speechSynthesis) setInterval(watchSpeech, 1000);

/** Say a line out loud. who: the character (picks their natural voice). */
export function speak(text: string, o: SpeakOpts = {}, waited = false): boolean {
  const synth = window.speechSynthesis; if (!synth) return false;
  const want = o.lang ?? 'en';
  const L: Line = { text, o, natural: false, tries: 0, started: false, done: false };
  const go = (natural: boolean, why = '') => { live.push(L); send(L, natural, why); return !L.done || L.started; };
  if (want !== 'en') return go(false, 'not English');
  if (!navigator.onLine) return go(false, 'offline');
  if (!naturalVoices(synth).length) {
    if (!waited && performance.now() < 120000) { // still loading the voice list
      waiting.push(() => speak(text, o, true)); if (!waitT) waitT = window.setTimeout(flushWaiting, 8000); return true;
    }
    return go(false, 'no online voices in this browser');
  }
  if (performance.now() < natDownUntil) { // the online voices just failed several times: wait a moment for them rather than going robotic
    if (!waited) { setTimeout(() => speak(text, o, true), Math.min(6000, natDownUntil - performance.now()) + 50); return true; }
    return go(false, 'online voices keep failing');
  }
  return go(true);
}
// ----------------------------------------------------------------------------------------------- models
const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(g, m); me.position.set(x, y, z); return me; };

function buildRider(jacket: string, helmet: string, bag: string) {
  const root = new THREE.Group();
  const skin = std('#a8724c'), dark = std('#22252b');
  for (const s of [-1, 1]) { root.add(mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.8, 10), dark, s * 0.1, 0.4, 0)); root.add(mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), std('#f2f2f2'), s * 0.1, 0.035, 0.04)); }
  const torso = mesh(new THREE.CapsuleGeometry(0.19, 0.4, 6, 14), std(jacket), 0, 1.08, 0); torso.scale.set(1, 1, 0.75); root.add(torso);
  root.add(mesh(new THREE.BoxGeometry(0.3, 0.05, 0.02), std('#e8e8e8', { emissive: '#666666' }), 0, 1.05, 0.15)); // reflective strip
  root.add(mesh(new THREE.SphereGeometry(0.11, 16, 12), skin, 0, 1.55, 0));
  const lid = mesh(new THREE.SphereGeometry(0.135, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), std(helmet, { roughness: 0.25 }), 0, 1.56, -0.01); root.add(lid);
  const visor = mesh(new THREE.BoxGeometry(0.22, 0.05, 0.02), std('#111111', { roughness: 0.1, metalness: 0.5 }), 0, 1.675, 0.11); visor.rotation.x = -0.6; root.add(visor); // visor flipped up
  for (const s of [-1, 1]) root.add(mesh(new THREE.SphereGeometry(0.013, 6, 5), dark, s * 0.04, 1.56, 0.1));
  root.add(mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI), dark, 0, 1.5, 0.1).rotateX(Math.PI) as THREE.Mesh); // smile
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.25, 1.32, 0); root.add(sh);
    sh.add(mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.55, 10), std(jacket), 0, -0.27, 0));
    sh.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), skin, 0, -0.56, 0));
    arms.push(sh);
  }
  // the order: an insulated bag held out in the left hand
  const box = mesh(new THREE.BoxGeometry(0.34, 0.3, 0.26), std(bag, { roughness: 0.5 }), -0.05, 0.85, 0.32); root.add(box);
  root.add(mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 12, Math.PI), dark, -0.05, 1.0, 0.32));
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
  return { root, arms, box };
}

export function buildFather() { return buildAngryMan(); }
function buildAngryMan() {
  const root = new THREE.Group();
  const robe = std('#9aa7b0', { roughness: 0.9 }), red = std('#b9825f', { roughness: 0.6 }), black = std('#151515'), white = std('#f5f5f0');
  const body = new THREE.Group(); root.add(body);
  const gal = mesh(new THREE.CylinderGeometry(0.22, 0.33, 1.25, 18), robe, 0, 0.66, 0); body.add(gal); // galabeya
  body.add(mesh(new THREE.SphereGeometry(0.24, 16, 12), robe, 0, 1.27, 0));
  body.add(mesh(new THREE.BoxGeometry(0.06, 0.3, 0.01), std('#6e7c86'), 0, 1.27, 0.22)); // placket
  for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.11, 0.05, 0.26), std('#5a3a22'), s * 0.11, 0.03, 0.05)); // plastic slippers
  const head = new THREE.Group(); head.position.y = 1.6; body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.135, 20, 16), red); skull.scale.set(1, 1.08, 1); head.add(skull);
  for (const s of [-1, 1]) {
    const tuft = mesh(new THREE.SphereGeometry(0.06, 10, 8), std('#bdbdbd', { roughness: 1 }), s * 0.12, 0.02, -0.03); tuft.scale.set(0.6, 1, 1.2); head.add(tuft); // grey sides, bald top
    head.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), red, s * 0.14, -0.01, 0)); // ears
    head.add(mesh(new THREE.SphereGeometry(0.026, 10, 8), white, s * 0.048, 0.03, 0.118));
    head.add(mesh(new THREE.SphereGeometry(0.008, 6, 5), black, s * 0.048, 0.03, 0.142));
    const brow = mesh(new THREE.BoxGeometry(0.07, 0.022, 0.02), black, s * 0.05, 0.075, 0.122); brow.rotation.z = s * 0.12; head.add(brow); // bushy brows
  }
  head.add(mesh(new THREE.ConeGeometry(0.022, 0.05, 6), red, 0, -0.005, 0.135).rotateX(Math.PI / 2) as THREE.Mesh); // nose
  const stache = mesh(new THREE.SphereGeometry(1, 12, 8), black, 0, -0.045, 0.12); stache.scale.set(0.075, 0.02, 0.03); head.add(stache);
  const mouth = mesh(new THREE.SphereGeometry(1, 12, 8), std('#3a0505'), 0, -0.085, 0.118); mouth.scale.set(0.04, 0.03, 0.02); head.add(mouth);
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.27, 1.38, 0); body.add(sh);
    sh.add(mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.55, 10), robe, 0, -0.27, 0));
    sh.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), red, 0, -0.57, 0)); // fist
    arms.push(sh);
  }
  // steam out of his ears when he's shouting
  const steam: THREE.Mesh[] = [];
  const steamM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false });
  for (let i = 0; i < 8; i++) { const p = mesh(new THREE.SphereGeometry(0.03, 8, 6), steamM.clone()); p.visible = false; head.add(p); steam.push(p); }
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
  return { root, body, head, arms, mouth, steam };
}

// ----------------------------------------------------------------------------------------------- visitors + angry man
const RIDERS = [
  { name: 'talabat', line: 'Hi, talabat came! Your order is here!', jacket: '#ff5a00', helmet: '#ff6a10', bag: '#ff5a00', every: 300, first: 180 },
  { name: '4 Seeds', line: 'Hello, this is 4 Seeds. Your molten Nutella keto is here!', jacket: '#2f5d3a', helmet: '#f1ead8', bag: '#6b3e22', every: 300, first: 330 },
];
const DOOR_SPOT = new THREE.Vector3(13.7, 0, 4.4);
const SCOLD_SPOT = new THREE.Vector3(28.0, 0, -0.2); // at the foot of her bed // just inside the front door, clear of its frame
const SHOUTS = [
  'WHO LEFT THE ROOM LIGHT ON?!',
  'OH, WHAT A DISASTER! THE ELECTRICITY BILL, PEOPLE!',
  'DO I WORK FOR THE ELECTRICITY COMPANY?!',
  'EVERY DAY THE SAME THING! EVERY DAY!',
  'I AM NOT A BANK! NOT A BANK!',
];

type ManMode = 'wander' | 'storm' | 'rant' | 'pause' | 'scold' | 'scoldRant' | 'chore';
const COUCHES = [
  { stand: new THREE.Vector3(27.3, 0, 3.0), sit: new THREE.Vector3(27.3, 0, 2.25), yaw: 0, tv: 'tv-lounge' },
  { stand: new THREE.Vector3(2.4, 0, 7.7), sit: new THREE.Vector3(2.4, 0, 8.6), yaw: Math.PI, tv: 'tv' },
];
const STOVE = new THREE.Vector3(15.3, 0, 6.1);
const TOILETS = [
  { room: 'bath1', door: 'door-bath1', out: new THREE.Vector3(23.17, 0, 4.65), inn: new THREE.Vector3(23.5, 0, 3.2), yaw: Math.PI / 2 },
  { room: 'bath2', door: 'door-bath2', out: new THREE.Vector3(25.25, 0, 0.0), inn: new THREE.Vector3(23.75, 0, -1.7), yaw: Math.PI / 2 },
];
const TV_GRUMBLES = ['PASS IT! PASS IT, YOU DONKEY!', 'WHO WATCHES THIS NONSENSE?!', 'THE REFEREE IS BLIND! BLIND!', 'IN MY DAY, TV WAS BETTER!', 'TURN IT UP! ...WAIT, I HAVE THE REMOTE.', 'ADVERTS! ALWAYS ADVERTS!'];
const COOK_LINES = ['WHERE IS THE SALT?! WHO MOVED THE SALT?!', 'NOBODY CAN COOK EXCEPT ME!', 'TOO MUCH OIL! ...MORE OIL!', 'THIS GAS BILL WILL KILL ME!', 'SMELLS LIKE MY MOTHER\'S KITCHEN!'];
const OCCUPIED = ['OCCUPIED!!! I AM IN HERE! WAIT!', 'SOMEBODY IS INSIDE! CAN\'T A MAN HAVE FIVE MINUTES?!', 'GO AWAY! WAIT YOUR TURN!', 'DON\'T TOUCH THAT DOOR! I AM BUSY!', 'IS THERE NO PRIVACY IN THIS HOUSE?! WAIT!!'];
const SCOLD_FAR = [
  'Please, a little quieter. People are sleeping.',
  'AGAIN?! WHAT IS IT NOW?! I\'M COMING IN THERE!',
  'ENOUGH WITH THE SCREAMING! THE WHOLE BUILDING CAN HEAR YOU!',
];
const SCOLD_NEAR = [
  'YOU! YES, YOU! ONE MORE SCREAM AND I CUT THE ELECTRICITY TO THIS WHOLE FLAT!',
  'WHAT KIND OF A HOUSE IS THIS?! SCREAMING! DELIVERIES! LIGHTS! I CAN\'T TAKE IT!',
  'STOP! SCREAMING! STOP IT! MY BLOOD PRESSURE, WOMAN! MY BLOOD PRESSURE!',
];

export class People {
  private nav: Nav;
  private riders = RIDERS.map(r => ({ ...r, t: r.first, model: buildRider(r.jacket, r.helmet, r.bag), step: 'off' as 'off' | 'ring' | 'door' | 'in' | 'give' | 'out' | 'leave', st: 0, mv: new Mover(DOOR_SPOT), dead: false, key: r.name === 'talabat' ? 'talabat' : '4seeds' }));
  private man = buildAngryMan();
  private mPos = new THREE.Vector3(9, 0, 6.5); private mYaw = 0; private mMode: ManMode = 'wander'; private mT = 0;
  private mGoal = new THREE.Vector3(); private mField = new Float32Array(158 * 72); private mFieldT = 0;
  private targetRoom = ''; private checkT = 3; private grumbleT = 8; private now = 0; private shoutT = 0; private shoutIdx = 0;
  private front?: DoorObj; private scoldCd = 10; private replied = false; private manDead = false;

  constructor(scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, private L: Lighting, doors: DoorObj[], colliders: AABB[]) {
    this.nav = new Nav(colliders);
    this.front = doors.find(d => d.id === 'door-front');
    for (const r of this.riders) { r.model.root.visible = false; scene.add(r.model.root); }
    scene.add(this.man.root);
    this.pickWander();
  }

  reset() {
    const fl = this.g.s.flags;
    for (const r of this.riders) { r.t = r.first; r.step = 'off'; r.model.root.visible = false; r.model.box.visible = true; r.model.root.rotation.x = 0; r.dead = !!fl['dead-' + r.key]; }
    this.manDead = !!fl['dead-man']; this.man.root.visible = !this.manDead; this.man.root.rotation.x = 0;
    if (this.front) this.front.target = 0;
    this.mPos.copy(this.nav.randomSpot((x, z) => Math.hypot(x - this.P.pos.x, z - this.P.pos.z) > 6));
    if (this.chore) this.endChore(); this.sitting = false; this.choreT = 20;
    this.mMode = 'wander'; this.pickWander(); this.checkT = 6;
  }

  // ------------------------------------------------------------------------------------------- deliveries
  // ring -> door opens, he announces the order -> walks in to the lady (in bed or wherever she's wandering)
  // -> hands it over -> walks back out -> the door closes behind him.
  /** Is this delivery rider still around (for the phone)? */
  riderOk(name: string) { const r = this.riders.find(x => x.name === name); return !!r && !r.dead; }
  /** An order from the phone: the rider rings the bell in about `inSec` seconds (once you're home). */
  order(name: string, inSec = 40) { const r = this.riders.find(x => x.name === name); if (!r || r.dead) return false; if (r.step === 'off') r.t = Math.min(r.t, inSec); return true; }
  private updateRiders(dt: number) {
    const busy = this.riders.some(r => r.step !== 'off');
    for (const r of this.riders) {
      const m = r.model, k = this.now;
      if (r.dead) continue;
      if (r.step === 'off') {
        r.t -= dt;
        if (r.t <= 0 && !busy) { r.t = r.every * (0.8 + Math.random() * 0.8); /* occasional: roughly every 4 to 8 minutes */ r.step = 'ring'; r.st = 1.1; this.A.ring(DOOR_SPOT.clone().setY(1.5), 2); }
        continue;
      }
      r.st -= dt;
      let walking = false;
      switch (r.step) {
        case 'ring':
          if (r.st <= 0) {
            if (this.front) this.front.target = 0.85; // swings open; it stays locked for you
            m.root.visible = true; r.mv.pos.copy(DOOR_SPOT); r.mv.yaw = 0;
            speak(r.line, { who: r.name, lang: 'en', pitch: 1.1, rate: 1.05 });
            this.g.ui.say(`Delivery (${r.name}): "${r.line}"`);
            r.step = 'door'; r.st = 3.2;
          }
          break;
        case 'door':
          m.arms[1].rotation.x = -2.6 + Math.sin(k * 8) * 0.35; m.arms[1].rotation.z = 0.3; // waving
          if (r.st <= 0) { r.step = 'in'; r.st = 40; if (this.front) this.front.target = 0; }
          break;
        case 'in': {
          const lady = this.g.lady;
          if (!lady || r.st <= 0 || !lady.alive) {
            if (lady && !lady.alive) { const l = 'Madam? Hello? ...Nobody? Fine, I\'ll leave it by the door.'; speak(l, { who: r.name, lang: 'en', pitch: 1.1 }); if (r.mv.pos.distanceTo(this.P.pos) < 8) this.g.ui.say(`Delivery (${r.name}): "${l}"`); }
            r.step = 'out'; r.st = 40; break;
          }
          const spot = lady.deliverySpot();
          if (r.mv.pos.distanceTo(spot) < 2.5) lady.hold();
          if (r.mv.walk(this.nav, spot, dt, 1.8, lady.out ? 0.85 : 0.2)) {
            r.step = 'give'; r.st = 3;
            this.g.ui.say(`Delivery (${r.name}): "${r.name === 'talabat' ? 'Your order, madam! Enjoy!' : 'One molten Nutella keto, madam!'}"`);
            speak(r.name === 'talabat' ? 'Your order, madam! Enjoy!' : 'One molten Nutella keto, madam!', { who: r.name, lang: 'en', pitch: 1.1, rate: 1.05 });
            setTimeout(() => { lady.receive(r.name, r.bag); m.box.visible = false; }, 1200);
          } else walking = true;
          break;
        }
        case 'give': {
          const lady = this.g.lady; if (lady) { lady.hold(); r.mv.face(lady.out ? lady.deliverySpot() : new THREE.Vector3(30, 0, -0.8), dt); }
          if (r.st <= 0) { r.step = 'out'; r.st = 40; }
          break;
        }
        case 'out':
          if (r.mv.walk(this.nav, DOOR_SPOT, dt, 2.0, 0.2) || r.st <= 0) { r.step = 'leave'; r.st = 1.4; if (this.front) this.front.target = 0.85; }
          else walking = true;
          break;
        case 'leave':
          r.mv.turn(Math.PI, dt);
          if (r.st <= 0) { m.root.visible = false; m.box.visible = true; r.step = 'off'; if (this.front) this.front.target = 0; this.A.thud(DOOR_SPOT.clone().setY(1), 0.5, 80); }
          break;
      }
      m.root.position.set(r.mv.pos.x, walking ? Math.abs(Math.sin(k * 9)) * 0.04 : 0, r.mv.pos.z); m.root.rotation.y = r.mv.yaw;
      if (r.step !== 'door') { m.arms[1].rotation.x = walking ? Math.sin(k * 9) * 0.5 : 0; m.arms[1].rotation.z = 0; }
      m.arms[0].rotation.x = m.box.visible ? -1.0 : (walking ? -Math.sin(k * 9) * 0.5 : 0); // holding the bag out
    }
  }

  // ------------------------------------------------------------------------------------------- getting hit
  targets(): Target[] {
    const list: Target[] = [{
      id: 'man', radius: 0.45, alive: () => !this.manDead, center: () => this.mPos.clone().setY(1.35),
      hit: hard => {
        if (this.chore) this.endChore();
        if (!hard) { this.mMode = 'rant'; this.mT = 3; this.shout(false, 'YOU HIT ME?! WITH A SLIPPER?! IN MY OWN HOUSE?!'); return; }
        this.manDead = true; this.g.s.flags['dead-man'] = true; this.shout(false, 'AAARGH! MY ELECTRICITY BILL...!');
        this.g.combat?.kill(this.man.root, 1.6); this.g.autosave();
      },
    }];
    for (const r of this.riders) list.push({
      id: r.key, radius: 0.45, alive: () => !r.dead && r.model.root.visible, center: () => r.mv.pos.clone().setY(1.3),
      hit: hard => {
        const say = (l: string) => { speak(l, { who: r.name, lang: 'en', pitch: 1.1, rate: 1.2 }); this.g.ui.say(`Delivery (${r.name}): "${l}"`); };
        if (!hard) { say('HEY! OW! I\'M JUST THE DELIVERY GUY!'); return; }
        say('AAAH! ONE STAR! ONE STAR REVIEW!');
        r.dead = true; this.g.s.flags['dead-' + r.key] = true; r.step = 'off'; if (this.front) this.front.target = 0;
        this.g.combat?.kill(r.model.root, 1.55); this.g.autosave();
      },
    });
    return list;
  }

  // ------------------------------------------------------------------------------------------- his daily life: TV on the couch, cooking, the toilet
  private chore: '' | 'tv' | 'cook' | 'toilet' = ''; private step = ''; private choreT = 20; private doT = 0; private lineT = 0;
  private couch = COUCHES[0]; private wc = TOILETS[0]; private sitting = false;
  /** Where he sits when he's watching TV (null when he isn't). */
  get onCouch() { return !this.manDead && this.chore === 'tv' && this.step === 'watch' ? this.couch.sit.clone() : null; }
  get dadAlive() { return !this.manDead; }
  /** What Dad is up to right now (the chat AI is told). */
  doingText() {
    if (this.chore === 'tv') return this.step === 'watch' ? 'watching football on TV from the sofa' : 'going to watch TV';
    if (this.chore === 'cook') return 'cooking in the kitchen';
    if (this.chore === 'toilet') return this.step === 'inside' ? 'in the bathroom' : 'on your way to the bathroom';
    return 'pacing around the flat, checking which lights are on';
  }
  private roomOf(p: THREE.Vector3) { return ROOMS.find(r => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1)?.id ?? ''; }
  private say(line: string, loud = true) {
    const d = this.mPos.distanceTo(this.P.pos);
    if (!loud && line === line.toUpperCase()) line = (line.charAt(0) + line.slice(1).toLowerCase()).replace(/\bi\b/g, 'I'); // talking, not shouting
    if (loud) { speak(line.toLowerCase(), { who: 'Dad', lang: 'en', pitch: 0.4, rate: 1.25 }); this.shoutT = 1.6; }
    else if (d < 7) speak(line.toLowerCase(), { who: 'Dad', lang: 'en', pitch: 0.6, rate: 1.05, volume: 0.55 }); // just talking
    if (loud || d < 7) this.g.ui.say(`Dad${d < 7 ? '' : ' (somewhere in the flat)'}: "${line}"`);
  }
  private startChore() {
    const opts: ('tv' | 'cook' | 'toilet')[] = ['tv', 'tv', 'cook', 'toilet'];
    this.chore = opts[Math.floor(Math.random() * opts.length)];
    if (this.chore === 'tv') { const free = COUCHES.filter(c => c.sit.distanceTo(this.P.pos) > 1.5); this.couch = free[Math.floor(Math.random() * free.length)] ?? COUCHES[0]; }
    if (this.chore === 'toilet') {
      const pr = this.roomOf(this.P.pos), free = TOILETS.filter(t => t.room !== pr);
      if (!free.length) { this.chore = 'tv'; this.couch = COUCHES[0]; } else this.wc = free[Math.floor(Math.random() * free.length)];
    }
    this.step = 'go'; this.mMode = 'chore'; this.mFieldT = 0;
    this.say(({ tv: ['Time to watch some TV.', 'Where is the remote...'], cook: ['I am hungry. I will cook something.', 'Let me make some food.'], toilet: ['I need the bathroom.', 'Nature is calling.'] } as Record<string, string[]>)[this.chore][Math.floor(Math.random() * 2)], false);
  }
  /** Stand up / unlock / switch off, whatever he was busy with. */
  private endChore(quiet = true) {
    if (this.chore === 'cook') this.g.life?.npcCook(false);
    if (this.chore === 'toilet' && this.step !== 'go') { delete this.g.locks[this.wc.door]; this.g.setDoor(this.wc.door, true); }
    if (this.sitting) { this.sitting = false; this.mPos.copy(this.chore === 'tv' ? this.couch.stand : this.mPos); }
    this.chore = ''; this.step = ''; this.choreT = 25 + Math.random() * 25;
    if (!quiet) this.grumbleT = 1;
  }
  private updateChore(dt: number): number {
    let speed = 0; this.lineT -= dt;
    switch (this.chore) {
      case 'tv': {
        const c = this.couch;
        if (this.step === 'go') {
          if (this.walk(c.stand, dt, 1.1, 0.35)) {
            this.step = 'watch'; this.doT = 25 + Math.random() * 15; this.sitting = true; this.lineT = 4;
            const sc = this.g.life?.screen(c.tv);
            if (sc && this.g.s.power) {
              const playerWatching = sc.on && sc.pos.distanceTo(this.P.pos) < 6;
              if (!sc.on || playerWatching) this.g.life?.setChannel(c.tv, 1);
              this.say(playerWatching ? 'Mind if I put the football on? Thank you.' : 'Ahh. Finally. Football.', false);
            } else this.say('No electricity. Great. I will stare at the black screen then.', false);
          } else speed = 1.1;
        } else {
          this.mPos.copy(c.sit); this.mYaw = c.yaw; this.doT -= dt;
          if (this.lineT <= 0) { this.lineT = 8 + Math.random() * 6; this.say(TV_GRUMBLES[Math.floor(Math.random() * TV_GRUMBLES.length)], false); }
          if (this.doT <= 0) {
            const sc = this.g.life?.screen(c.tv);
            if (sc?.on && sc.pos.distanceTo(this.P.pos) > 6) { this.g.life?.setChannel(c.tv, -1); this.say('TV off. Electricity is not free.', false); }
            this.endChore(); this.mMode = 'wander'; this.pickWander();
          }
        }
        break;
      }
      case 'cook': {
        if (this.step === 'go') {
          if (this.walk(STOVE, dt, 1.2, 0.3)) {
            if (!this.g.life?.npcCook(true)) { this.say('WHO IS USING MY STOVE?! UNBELIEVABLE!'); this.endChore(); this.mMode = 'wander'; this.pickWander(); break; }
            this.step = 'cooking'; this.doT = 14; this.lineT = 2;
          } else speed = 1.2;
        } else {
          this.mYaw += (Math.PI / 2 - this.mYaw) * Math.min(1, dt * 5); this.doT -= dt;
          if (this.lineT <= 0) { this.lineT = 5 + Math.random() * 3; this.say(COOK_LINES[Math.floor(Math.random() * COOK_LINES.length)], false); }
          if (this.doT <= 0) { this.g.life?.npcCook(false); this.A.munch(); this.say('I burnt it... I will eat it anyway. Mmph. Delicious.', false); this.endChore(); this.mMode = 'wander'; this.pickWander(); }
        }
        break;
      }
      case 'toilet': {
        const w = this.wc;
        if (this.step === 'go') {
          if (this.walk(w.out, dt, 1.4, 0.35)) { this.g.setDoor(w.door, true); this.step = 'enter'; } else speed = 1.4;
        } else if (this.step === 'enter') {
          if (this.walk(w.inn, dt, 1.0, 0.25)) {
            if (this.roomOf(this.P.pos) === w.room) { this.say('YOU ARE IN HERE?! IN MY BATHROOM?! UNBELIEVABLE!'); this.endChore(); this.mMode = 'wander'; this.pickWander(); break; }
            this.g.setDoor(w.door, false); this.A.click(w.out.clone().setY(1), 2200, 0.6);
            this.g.locks[w.door] = () => this.say(OCCUPIED[Math.floor(Math.random() * OCCUPIED.length)]);
            this.step = 'inside'; this.doT = 16 + Math.random() * 8; this.sitting = true; this.lineT = 6;
          } else speed = 1.0;
        } else if (this.step === 'inside') {
          this.doT -= dt; this.mYaw = w.yaw;
          if (this.lineT <= 0) { this.lineT = 9 + Math.random() * 6; if (this.mPos.distanceTo(this.P.pos) < 6) this.say(['Ahhh... peace and quiet. Finally.', 'Hmm hmm hmm... (he is humming an old song)', 'Who used all the toilet paper?! WHO?!'][Math.floor(Math.random() * 3)], false); }
          if (this.doT <= 0) {
            this.sitting = false; delete this.g.locks[w.door];
            this.A.flush(w.inn.clone().setY(0.6));
            this.g.setDoor(w.door, true); this.step = 'leave';
          }
        } else {
          if (this.walk(w.out, dt, 1.2, 0.35)) { this.chore = ''; this.step = ''; this.choreT = 30 + Math.random() * 25; this.mMode = 'wander'; this.pickWander(); this.say('THE BATHROOM IS FREE! ...DON\'T GO IN THERE FOR A WHILE.', false); }
          else speed = 1.2;
        }
        break;
      }
      default: this.mMode = 'wander'; this.pickWander();
    }
    return speed;
  }

  // ------------------------------------------------------------------------------------------- the angry man
  private pickWander() {
    const r = ROOMS[Math.floor(Math.random() * ROOMS.length)];
    this.mGoal.copy(this.nav.randomSpot((x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)); this.mFieldT = 0;
  }
  private switchPos(room: string) {
    const h = this.g.hot.find(x => x.id === 'sw-' + room); return h ? h.box.getCenter(new THREE.Vector3()) : null;
  }
  private litRoom() {
    const rooms = [...new Set(this.L.fixtures.filter(f => this.L.fixtureLit(f)).map(f => f.room))].filter(r => this.switchPos(r));
    if (!rooms.length) return '';
    return rooms.sort((a, b) => this.switchPos(a)!.distanceTo(this.mPos) - this.switchPos(b)!.distanceTo(this.mPos))[0];
  }
  /** The lady screamed: he storms over to shout back at her. */
  ladyScreamed() {
    if (this.manDead || this.scoldCd > 0 || this.mMode === 'storm' || this.mMode === 'scold' || this.mMode === 'scoldRant') return;
    if (this.chore === 'toilet' && this.step === 'inside') { this.scoldCd = 20; this.say('I AM ON THE TOILET, WOMAN! STOP SCREAMING! LET ME FINISH!'); return; }
    this.scoldCd = 40; this.say(['What is it now? ...Women.', 'Again? I am trying to relax here.', 'Somebody check on her. Not me. I am busy.'][Math.floor(Math.random() * 3)], false);
  }
  private shout(first = false, said?: string) {
    const i = first ? 0 : 1 + Math.floor(Math.random() * (SHOUTS.length - 1)); this.shoutIdx = i; this.shoutT = 2.2;
    const line = said ?? SHOUTS[i];
    speak(line.toLowerCase(), { who: 'Dad', lang: 'en', pitch: 0.4, rate: 1.3, volume: 1 });
    this.A.bellow(this.mPos.clone().setY(1.6));
    const d = this.mPos.distanceTo(this.P.pos);
    this.g.ui.say(`Dad${d < 6 ? '' : ' (somewhere in the flat)'}: "${line}"`);
    if (d < 6) { let n = 0; const iv = setInterval(() => { this.P.yaw += (Math.random() - 0.5) * 0.02; this.P.pitch += (Math.random() - 0.5) * 0.015; if (++n > 14) clearInterval(iv); }, 40); }
  }
  private walk(goal: THREE.Vector3, dt: number, speed: number, stopAt: number) {
    if (goal.distanceTo(this.mGoal) > 0.3 || this.mFieldT <= 0) { if (goal !== this.mGoal) this.mGoal.copy(goal); this.nav.field(this.mGoal.x, this.mGoal.z, this.mField); this.mFieldT = 0.7; }
    const d = Math.hypot(this.mGoal.x - this.mPos.x, this.mGoal.z - this.mPos.z); if (d < stopAt) return true;
    const dir = this.nav.down(this.mPos.x, this.mPos.z, this.mField); if (!dir) return true;
    const nx = this.mPos.x + dir[0] * speed * dt, nz = this.mPos.z + dir[1] * speed * dt;
    if (this.nav.free(nx, nz)) { this.mPos.x = nx; this.mPos.z = nz; } else if (this.nav.free(nx, this.mPos.z)) this.mPos.x = nx; else if (this.nav.free(this.mPos.x, nz)) this.mPos.z = nz;
    let dy = Math.atan2(dir[0], dir[1]) - this.mYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.mYaw += dy * Math.min(1, dt * 7);
    return false;
  }
  private updateMan(dt: number) {
    this.mFieldT -= dt; this.shoutT -= dt; this.scoldCd -= dt;
    let speed = 0;
    switch (this.mMode) {
      case 'wander':
        this.choreT -= dt; if (this.choreT <= 0 && this.g.ui.inGame) { this.startChore(); break; }
        if (this.walk(this.mGoal, dt, 0.9, 0.4)) { this.mMode = 'pause'; this.mT = 1.5 + Math.random() * 2; } else speed = 0.9;
        this.grumbleT -= dt; if (this.grumbleT <= 0) { this.grumbleT = 25 + Math.random() * 25; this.A.grumble(this.mPos.clone().setY(1.6)); }
        break;
      case 'pause': this.mT -= dt; if (this.mT <= 0) { this.mMode = 'wander'; this.pickWander(); } break;
      case 'storm': {
        const sp = this.switchPos(this.targetRoom);
        if (!sp || !this.L.fixtures.some(f => f.room === this.targetRoom && this.L.fixtureLit(f))) { this.mMode = 'wander'; this.pickWander(); break; }
        if (this.walk(sp, dt, 2.3, 0.75)) {
          for (const f of this.L.fixtures) if (f.room === this.targetRoom) f.on = false;
          this.A.click(sp, 1800, 0.9); this.A.thud(sp, 0.5, 70);
          this.mMode = 'rant'; this.mT = 3; this.shout(false);
        } else { speed = 2.3; if (this.shoutT < -2.5) this.shout(false); }
        break;
      }
      case 'scold': { // marching to wherever she is
        const lady = this.g.lady; this.mT -= dt;
        if (!lady || this.mT <= 0) { this.mMode = 'wander'; this.pickWander(); break; }
        if (this.walk(lady.out ? lady.deliverySpot() : SCOLD_SPOT, dt, 2.1, lady.out ? 1.4 : 0.4)) {
          this.mMode = 'scoldRant'; this.mT = 5; this.replied = false;
          this.shout(false, SCOLD_NEAR[Math.floor(Math.random() * SCOLD_NEAR.length)]);
        } else speed = 2.1;
        break;
      }
      case 'scoldRant': { // nose to nose, fists in the air; she screams right back
        const lady = this.g.lady; this.mT -= dt;
        if (lady) { const lp = lady.voicePos(); let dy = Math.atan2(lp.x - this.mPos.x, lp.z - this.mPos.z) - this.mYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.mYaw += dy * Math.min(1, dt * 5); lady.hold(); }
        if (!this.replied && this.mT < 3) { this.replied = true; lady?.replyToMan(); }
        if (this.mT <= 0) { this.mMode = 'wander'; this.pickWander(); this.checkT = 2; this.grumbleT = 1; }
        break;
      }
      case 'chore': speed = this.updateChore(dt); break;
      case 'rant':
        this.mT -= dt; { let dy = Math.atan2(this.P.pos.x - this.mPos.x, this.P.pos.z - this.mPos.z) - this.mYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.mYaw += dy * Math.min(1, dt * 4); }
        if (this.mT <= 0) { this.mMode = 'wander'; this.pickWander(); }
        break;
    }
    // pose: always seething; stomping, shaking fists, steam when shouting
    const m = this.man, t = this.now, angry = this.mMode !== 'wander' && this.mMode !== 'pause' && this.mMode !== 'chore';
    m.root.position.set(this.mPos.x, this.sitting ? -0.36 : speed > 0 ? Math.abs(Math.sin(t * speed * 4)) * 0.05 : 0, this.mPos.z); m.root.rotation.y = this.mYaw;
    m.body.rotation.z = Math.sin(t * (angry ? 30 : 6)) * (angry ? 0.025 : 0.01); // trembling with rage
    m.head.rotation.y = angry ? Math.sin(t * 9) * 0.25 : Math.sin(t * 0.7) * 0.3;
    m.head.rotation.x = angry ? -0.15 : 0;
    m.arms.forEach((a, i) => {
      if (angry) { a.rotation.x = -2.5 + Math.sin(t * 14 + i * Math.PI) * 0.5; a.rotation.z = (i ? 1 : -1) * -0.3; } // fists in the air
      else if (this.sitting) { a.rotation.x = -1.1 + (i && this.shoutT > 0 ? Math.sin(t * 14) * 0.6 : 0); a.rotation.z = (i ? 1 : -1) * 0.1; } // hands on knees, waving at the TV
      else if (this.chore === 'cook' && this.step === 'cooking') { a.rotation.x = i ? -1.3 + Math.sin(t * 6) * 0.25 : -0.9; a.rotation.z = i ? Math.cos(t * 6) * 0.25 : -0.2; } // stirring
      else { a.rotation.x = speed > 0 ? Math.sin(t * speed * 4 + i * Math.PI) * 0.5 : -0.3; a.rotation.z = (i ? 1 : -1) * 0.25; } // hands on hips-ish
    });
    const yell = this.shoutT > 0;
    m.mouth.scale.set(0.045, yell ? 0.05 + Math.abs(Math.sin(t * 20)) * 0.02 : 0.015, 0.02);
    m.steam.forEach((p, i) => {
      p.visible = angry;
      if (!angry) return;
      const ph = (t * 1.4 + i / m.steam.length) % 1, s = i % 2 ? 1 : -1;
      p.position.set(s * (0.16 + ph * 0.08), 0.0 + ph * 0.35, -0.01); p.scale.setScalar(0.6 + ph * 1.6);
      (p.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - ph);
    });
  }

  update(dt: number) {
    const s = this.g.s; if (!s || this.g.paused || s.ended) return;
    this.now += dt;
    this.updateRiders(dt);
    if (!this.manDead) this.updateMan(dt);
  }
}
