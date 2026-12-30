// People on the street. Walk past and they chat to you about nothing much. Hit one and most of them hit you back
// until one of you goes down (cartoon knock-outs, like the flat: stars, a little ghost, a puff). Some run instead.
// You have health: get knocked out and you wake up at home. Hit someone with the car and they're thrown and stay down
// in a pool of blood, with their cash on the road for you to take. Crash into a car and its driver gets out, checks
// the damage, drags you out of yours and fights you (and he bleeds too).
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import type { Target } from './hit';
import { buildPerson, posePerson, type Person } from './extras';
import { speak } from './people';

const TALK = [
  'Good evening! Warm one tonight, isn\'t it?', 'Did you see the match? We were robbed. ROBBED.', 'Tomatoes went up again. Twenty pounds a kilo! Twenty!',
  'You look strong, ya basha. You train?', 'My wife sent me out for bread. At midnight. Bread.', 'Do you have a charger? My phone is on two percent.',
  'They dug up this street again. Third time this year.', 'Careful crossing, the microbuses here stop for nobody.', 'Is it me or is the moon huge tonight?',
  'The bakery on the corner has fresh bread at four. Trust me.', 'I\'ve been looking for parking for forty minutes.', 'Try the koshary place two streets down. Life-changing.',
  'Hey! I thought you were my cousin. Sorry, sorry.', 'Nice night for a walk, eh?', 'My son wants a scooter now. Everyone has a scooter.',
  'That gym on the corner is open all night. Who are these people?', 'The electricity cut twice today. Twice!', 'Have you eaten? You look hungry.',
  'Mango season is almost here. Best time of the year.', 'Don\'t buy a car now. Prices are crazy.',
];
const ANGRY = ['HEY! WHAT IS WRONG WITH YOU?!', 'YOU WANT A FIGHT?! COME ON THEN!', 'DID YOU JUST HIT ME?! ARE YOU CRAZY?!', 'OH, YOU\'RE DONE NOW! YOU\'RE DONE!', 'YA MAGNOON! COME HERE!'];
const SCARED = ['HELP! THIS GUY IS CRAZY!', 'LEAVE ME ALONE! I DID NOTHING!', 'SOMEBODY HELP!'];
const TAUNT = ['HAD ENOUGH?!', 'COME ON! IS THAT ALL?!', 'STAY DOWN!', 'YOU STARTED THIS!'];
const WITNESS = ['HE KNOCKED HIM OUT!', 'OH MY GOD! SOMEONE DO SOMETHING!', 'YA NAHAR ESWED!'];

interface Folk {
  p: Person; seed: number; pos: THREE.Vector3; yaw: number; hp: number; mode: 'walk' | 'talk' | 'fight' | 'flee' | 'down';
  path: THREE.Vector2[]; cum: number[]; len: number; s: number; dir: 1 | -1; sp: number; loop: boolean;
  talkT: number; talkCd: number; atk: number; wind: number; flinch: number; brave: boolean; pitch: number; lostT: number; phase: number;
}

const RUN_OVER = ['HE RAN HIM OVER!', 'OH MY GOD! HE HIT HIM WITH THE CAR!', 'SOMEBODY CALL AN AMBULANCE!', 'YA NAHAR ESWED! HE DIDN\'T EVEN BRAKE!'];

export interface BrawlHost {
  origin(): THREE.Vector3 | null; ko(): void; blocked(x: number, z: number): boolean; inCar(): boolean;
  /** Where the driver's door of your car is (while you're in it). */
  myDoor?(): THREE.Vector3 | null;
  /** An angry driver pulls you out of your car. */
  dragOut?(): void;
  /** Cash you picked up off the street goes in your wallet. */
  cash?(n: number): void;
}

/** Someone who died on the street: thrown through the air, then lying in a growing pool of blood. */
interface Fling { f: Folk; v: THREE.Vector3; y: number; spin: number; t: number; landed: boolean; gy: number }
interface Drop { m: THREE.Mesh; v: THREE.Vector3; gy: number }
interface Cash { g: THREE.Group; n: number; t: number; gy: number }
/** The driver whose car you crashed into: gets out, checks the damage, comes for you. */
interface Rage { f: Folk; car: THREE.Object3D; step: 'exit' | 'inspect' | 'approach' | 'fight' | 'back'; t: number; done: (parked: boolean) => void }
const BLOOD = new THREE.MeshStandardMaterial({ color: '#5c0007', roughness: 0.22, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const DROP = new THREE.MeshStandardMaterial({ color: '#8a0010', roughness: 0.3 });
const NOTE = [new THREE.MeshStandardMaterial({ color: '#6f9f5a', roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#c79a52', roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#5c7fb0', roughness: 0.8 })];

export class Brawl {
  hp = 100; active = false;
  private folk: Folk[] = []; private t = 0; private chatCd = 4; private hurtCd = 0; private regenT = 0; private koT = -1;
  private bar: HTMLElement; private fill: HTMLElement; private red: HTMLElement; private koEl: HTMLElement;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, private host: BrawlHost) {
    for (let i = 0; i < 17; i++) { // the 17th is never on the pavement: he's the driver of whichever car you crash into
      const p = buildPerson(400 + i * 13); p.root.visible = false; scene.add(p.root);
      this.folk.push({ p, seed: i, pos: new THREE.Vector3(), yaw: 0, hp: 100, mode: 'walk', path: [], cum: [0], len: 0, s: 0, dir: 1, sp: 1.2, loop: true, talkT: 0, talkCd: 0, atk: 0, wind: 0, flinch: 0, brave: i % 4 !== 3, pitch: 0.75 + (i % 5) * 0.08, lostT: 0, phase: i * 1.7 });
    }
    this.bar = document.createElement('div'); this.bar.className = 'hpbar hidden'; this.bar.innerHTML = '<span>❤</span><i><b></b></i>'; document.body.append(this.bar);
    this.fill = this.bar.querySelector('b')!;
    this.red = document.createElement('div'); this.red.className = 'hurt'; document.body.append(this.red);
    this.koEl = document.createElement('div'); this.koEl.className = 'koscreen hidden'; this.koEl.innerHTML = '<b>KNOCKED OUT</b><span>Lights out…</span>'; document.body.append(this.koEl);
  }

  /** Fill a street with people: each path is a list of [x, z] points (relative to o), walked as a loop or back and forth. */
  populate(o: THREE.Vector3, paths: number[][][], loop: boolean, n = 16) {
    this.active = true; this.hp = 100; this.koT = -1; this.chatCd = 3; this.koEl.classList.add('hidden');
    this.clearGore();
    this.folk.forEach((f, i) => {
      const on = i < Math.min(n, 16); f.p.root.visible = on; f.p.root.rotation.set(0, 0, 0); f.p.root.position.y = 0; if (!on) { f.mode = 'down'; return; }
      const pts = paths[i % paths.length].map(([x, z]) => new THREE.Vector2(o.x + x, o.z + z)); if (loop) pts.push(pts[0].clone());
      f.path = pts; f.cum = [0]; for (let k = 1; k < pts.length; k++) f.cum.push(f.cum[k - 1] + pts[k].distanceTo(pts[k - 1])); f.len = f.cum[f.cum.length - 1]; f.loop = loop;
      f.s = ((i * 37.3) % 1) * f.len; f.dir = i % 2 ? 1 : -1; f.sp = 1.0 + (i % 4) * 0.15;
      f.hp = 100; f.mode = 'walk'; f.talkCd = 0; f.flinch = 0; f.wind = 0; f.atk = 0;
      f.p.root.rotation.set(0, 0, 0); f.p.root.position.y = 0; this.place(f);
    });
    this.showBar();
  }
  clear() { this.active = false; this.clearGore(); this.folk.forEach(f => { f.p.root.visible = false; f.mode = 'down'; }); this.bar.classList.add('hidden'); }

  // ------------------------------------------------------------------------------------------- run over / road rage
  private flung: Fling[] = []; private drops: Drop[] = []; private stains: THREE.Mesh[] = []; private pools: { m: THREE.Mesh; t: number; size: number }[] = [];
  private cash: Cash[] = []; private rage: Rage | null = null;
  private clearGore() {
    for (const m of [...this.stains, ...this.pools.map(p => p.m), ...this.drops.map(d => d.m)]) this.scene.remove(m);
    for (const c of this.cash) this.scene.remove(c.g);
    this.flung = []; this.drops = []; this.stains = []; this.pools = []; this.cash = [];
    if (this.rage) { this.rage.done(false); this.rage = null; }
  }
  /** The car is about to hit someone at speed: they're thrown, and they don't get up. */
  runOver(p: THREE.Vector3, r: number, vel: THREE.Vector3) {
    if (!this.active) return false;
    const f = this.folk.find(o => o.mode !== 'down' && o.p.root.visible && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < r);
    if (!f) return false;
    const sp = vel.length();
    this.die(f, vel.clone().multiplyScalar(0.6).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)).setY(1.6 + sp * 0.14), true);
    return true;
  }
  private die(f: Folk, fling: THREE.Vector3, byCar: boolean) {
    if (this.rage?.f === f) { this.rage.done(true); this.rage = null; } // his car stays where he left it
    f.mode = 'down'; f.hp = 0; f.flinch = 0;
    const at = f.pos.clone().setY(1.1);
    this.A.thud(at, 1, 48); this.A.smack(at);
    if (byCar) this.A.ladyScream(f.pos.clone().setY(1.5), 0.3, 0.55 + f.pitch * 0.3);
    const gy = this.groundAt(f.pos.x, f.pos.z);
    this.spray(at.setY(gy + 1.1), fling, byCar ? 30 : 14, gy);
    f.p.root.rotation.order = 'YXZ';
    this.flung.push({ f, v: fling.clone(), y: 0, spin: (Math.random() - 0.5) * (byCar ? 9 : 2), t: 0, landed: false, gy });
    const w = this.folk.find(o => o !== f && o.mode !== 'down' && o.p.root.visible && o.pos.distanceTo(f.pos) < 18);
    if (w) setTimeout(() => this.say(w, byCar ? RUN_OVER[f.seed % RUN_OVER.length] : WITNESS[f.seed % WITNESS.length], true), 700);
    for (const o of this.folk) if (o !== f && (o.mode === 'walk' || o.mode === 'talk') && o.p.root.visible && o.pos.distanceTo(f.pos) < 16) { o.mode = 'flee'; o.lostT = 0; }
    if (!this.folk.some(o => o.mode === 'fight')) setTimeout(() => this.showBar(), 1500);
  }
  /** Blood spraying out at the hit. */
  /** The height of the street surface here (the pavement is a step up from the road). */
  private ray = new THREE.Raycaster();
  private groundAt(x: number, z: number) {
    this.ray.set(new THREE.Vector3(x, 2.5, z), new THREE.Vector3(0, -1, 0)); this.ray.far = 3.2;
    const skip = new Set<THREE.Object3D>(this.folk.map(f => f.p.root));
    const hit = this.ray.intersectObjects(this.scene.children, true).find(h => { let o: THREE.Object3D | null = h.object; while (o) { if (skip.has(o)) return false; o = o.parent; } return h.point.y < 0.8 && (h.object as THREE.Mesh).material !== BLOOD && (h.object as THREE.Mesh).material !== DROP; });
    return hit ? hit.point.y : 0;
  }
  private spray(at: THREE.Vector3, dir: THREE.Vector3, n: number, gy: number) {
    const d = dir.clone().setY(0); if (d.lengthSq() < 0.01) d.set(Math.random() - 0.5, 0, Math.random() - 0.5); d.normalize();
    for (let i = 0; i < n && this.drops.length < 120; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.018 + Math.random() * 0.03, 6, 4), DROP); m.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.3) * 0.4, (Math.random() - 0.5) * 0.3));
      this.scene.add(m);
      this.drops.push({ m, gy, v: d.clone().multiplyScalar(1 + Math.random() * 4).add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 1 + Math.random() * 2.8, (Math.random() - 0.5) * 2.4)) });
    }
  }
  private stain(x: number, z: number, r: number, gy = 0) {
    if (this.stains.length > 160) { const old = this.stains.shift()!; this.scene.remove(old); }
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 10), BLOOD); m.rotation.set(-Math.PI / 2, 0, Math.random() * 6); m.scale.set(1, 0.6 + Math.random() * 0.7, 1);
    m.position.set(x, gy + 0.013 + Math.random() * 0.004, z); this.scene.add(m); this.stains.push(m);
  }
  private dropCash(f: Folk, torso: THREE.Vector3) {
    const g = new THREE.Group(), n = 40 + Math.floor(Math.random() * 30) * 10;
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.006, 0.075), NOTE[(f.seed + i) % NOTE.length]); b.position.set((Math.random() - 0.5) * 0.12, 0.004 + i * 0.007, (Math.random() - 0.5) * 0.08); b.rotation.y = (Math.random() - 0.5) * 1.2; g.add(b); }
    const side = new THREE.Vector3(Math.cos(f.yaw), 0, -Math.sin(f.yaw)).multiplyScalar(0.55 * (f.seed % 2 ? 1 : -1));
    const gy = this.groundAt(torso.x + side.x, torso.z + side.z);
    g.position.set(torso.x + side.x, gy + 0.02, torso.z + side.z); this.scene.add(g); this.cash.push({ g, n, t: 0, gy });
  }
  /** You crashed into this car: its driver gets out, looks at the damage, then comes to pull you out of yours. */
  roadRage(car: THREE.Object3D, done: (parked: boolean) => void) {
    if (!this.active || this.rage) return false;
    const f = this.folk[16]; if (!f) return false;
    car.updateMatrixWorld();
    const door = [new THREE.Vector3(1.4, 0, 0.3), new THREE.Vector3(-1.4, 0, 0.3)].map(v => car.localToWorld(v)).find(p => !this.host.blocked(p.x, p.z));
    if (!door) return false;
    f.pos.set(door.x, 0, door.z); f.yaw = car.rotation.y; f.hp = 140; f.mode = 'walk'; f.brave = true; f.flinch = 0; f.wind = 0; f.atk = 0; f.lostT = 0;
    f.p.root.visible = true; f.p.root.rotation.set(0, f.yaw, 0); f.p.root.position.set(f.pos.x, 0, f.pos.z);
    this.rage = { f, car, step: 'exit', t: 0, done };
    this.A.thud(door.clone().setY(0.9), 0.5, 90); // his door
    return true;
  }
  private walkTo(f: Folk, x: number, z: number, sp: number, dt: number) {
    const dx = x - f.pos.x, dz = z - f.pos.z, d = Math.hypot(dx, dz); if (d < 0.05) return d;
    f.yaw = turn(f.yaw, Math.atan2(dx, dz), dt * 8);
    const step = Math.min(d, sp * dt), nx = f.pos.x + dx / d * step, nz = f.pos.z + dz / d * step;
    if (!this.host.blocked(nx, nz)) { f.pos.x = nx; f.pos.z = nz; } else if (!this.host.blocked(nx, f.pos.z)) f.pos.x = nx; else if (!this.host.blocked(f.pos.x, nz)) f.pos.z = nz;
    return d;
  }
  private updateRage(dt: number) {
    const r = this.rage!, f = r.f, me = this.P.pos, inCar = this.host.inCar(); r.t += dt;
    let anim: 'walk' | 'stand' = 'stand';
    const front = r.car.localToWorld(new THREE.Vector3(0, 0, 3.0));
    if (r.step === 'exit') { if (r.t > 0.7) { r.step = 'inspect'; r.t = 0; } }
    else if (r.step === 'inspect') {
      if (this.walkTo(f, front.x, front.z, 1.6, dt) > 0.35) anim = 'walk';
      else {
        f.yaw = turn(f.yaw, Math.atan2(r.car.position.x - f.pos.x, r.car.position.z - f.pos.z), dt * 6);
        if (r.t < 100) { r.t = 100; this.say(f, ['MY CAR! LOOK WHAT YOU DID TO MY CAR!', 'YA MAGNOON! MY BUMPER! MY BRAND NEW BUMPER!', 'IT\'S DENTED! THE WHOLE FRONT IS DENTED!'][Math.floor(Math.random() * 3)], true); }
        f.p.body.rotation.x = 0.45; f.p.head.rotation.x = 0.5; // bent over, staring at the dent
        if (r.t > 103) { r.step = 'approach'; r.t = 0; this.say(f, 'YOU! YES, YOU! GET OUT OF THE CAR!', true); }
      }
    } else if (r.step === 'approach') {
      const door = inCar ? this.host.myDoor?.() ?? null : null;
      if (!inCar) { r.step = 'fight'; f.mode = 'fight'; f.atk = 0.5; this.showBar(); return; }
      if (!door || Math.hypot(me.x - f.pos.x, me.z - f.pos.z) > 40 || r.t > 45) { r.step = 'back'; r.t = 0; this.say(f, 'YEAH, DRIVE AWAY! I HAVE YOUR NUMBER PLATE!', true); }
      else if (this.walkTo(f, door.x, door.z, 2.7, dt) > 0.55) anim = 'walk';
      else {
        this.A.click(door.clone().setY(1), 900, 0.6); this.A.thud(door.clone().setY(0.6), 0.7, 70); // yanks your door open
        this.host.dragOut?.();
        this.say(f, ['COME HERE! OUT! OUT OF THE CAR!', 'GET OUT HERE! YOU\'RE PAYING FOR THIS!'][Math.floor(Math.random() * 2)], true);
        r.step = 'fight'; f.mode = 'fight'; f.atk = 1.4; this.showBar(); return;
      }
    } else if (r.step === 'back') { // back to his car, and off he goes
      const door = r.car.localToWorld(new THREE.Vector3(1.4, 0, 0.3));
      if (this.walkTo(f, door.x, door.z, 1.8, dt) > 0.4 && r.t < 12) anim = 'walk';
      else { f.p.root.visible = false; f.mode = 'down'; this.A.thud(door.clone().setY(0.9), 0.5, 90); r.done(false); this.rage = null; return; }
    }
    const root = f.p.root; root.position.set(f.pos.x, 0, f.pos.z); root.rotation.y = f.yaw;
    posePerson(f.p, anim, this.t, f.phase);
    if (r.step === 'inspect' && anim === 'stand' && r.t >= 100) { f.p.body.rotation.x = 0.45; f.p.head.rotation.x = 0.5; f.p.arms.forEach((a, i) => a.rotation.set(-0.9, 0, (i ? 1 : -1) * 0.2)); }
    else if (r.step === 'approach') f.p.arms.forEach((a, i) => a.rotation.set(-0.4 + Math.sin(this.t * 9 + i * Math.PI) * 0.5, 0, (i ? 1 : -1) * 0.25));
  }
  private updateGore(dt: number) {
    for (const k of this.flung) {
      if (k.landed) continue;
      k.t += dt; const f = k.f;
      const nx = f.pos.x + k.v.x * dt, nz = f.pos.z + k.v.z * dt;
      if (!this.host.blocked(nx, nz)) { f.pos.x = nx; f.pos.z = nz; } else { k.v.x *= -0.3; k.v.z *= -0.3; }
      k.v.y -= 9.8 * dt; k.y = Math.max(0, k.y + k.v.y * dt);
      const r = f.p.root; r.position.set(f.pos.x, k.gy + k.y + 0.05, f.pos.z); f.yaw += k.spin * dt; r.rotation.y = f.yaw;
      r.rotation.x = Math.max(-Math.PI / 2, r.rotation.x - dt * 5);
      f.p.arms.forEach((a, i) => a.rotation.set(-2.4 + Math.sin(k.t * 20 + i) * 0.6, 0, (i ? 1 : -1) * 0.9)); // limp, flailing
      if (k.y <= 0 && k.t > 0.12) { // thud on the tarmac
        k.landed = true; r.rotation.x = -Math.PI / 2; k.gy = this.groundAt(f.pos.x, f.pos.z); r.position.y = k.gy + 0.06; f.p.arms.forEach((a, i) => a.rotation.set(-2.9, 0, (i ? 1 : -1) * 0.7));
        this.A.thud(f.pos.clone().setY(0.2), 0.8, 60);
        const torso = new THREE.Vector3(f.pos.x - Math.sin(f.yaw) * 0.85, 0, f.pos.z - Math.cos(f.yaw) * 0.85);
        const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 30), BLOOD); pool.rotation.set(-Math.PI / 2, 0, Math.random() * 6); pool.position.set(torso.x, k.gy + 0.011, torso.z); pool.scale.setScalar(0.1);
        this.scene.add(pool); this.pools.push({ m: pool, t: 0, size: 0.85 + Math.random() * 0.45 });
        for (let i = 0; i < 6; i++) this.stain(torso.x + (Math.random() - 0.5) * 1.8, torso.z + (Math.random() - 0.5) * 1.8, 0.05 + Math.random() * 0.12, k.gy);
        this.dropCash(f, torso);
      } else if (Math.random() < dt * 14) this.stain(f.pos.x, f.pos.z, 0.06 + Math.random() * 0.1, k.gy); // a trail where he skids
    }
    for (const p of this.pools) if (p.t < 6) { p.t += dt; const k = Math.min(1, p.t / 6); p.m.scale.set(p.size * (0.1 + 0.9 * Math.sqrt(k)), p.size * (0.1 + 0.75 * Math.sqrt(k)), 1); }
    this.drops = this.drops.filter(d => {
      d.v.y -= 9.8 * dt; d.m.position.addScaledVector(d.v, dt);
      if (d.m.position.y > d.gy + 0.02) return true;
      this.stain(d.m.position.x, d.m.position.z, 0.03 + Math.random() * 0.07, d.gy); this.scene.remove(d.m); return false;
    });
    // cash on the street: walk over it to pick it up
    const me = this.P.pos, onFoot = !this.host.inCar();
    this.cash = this.cash.filter(c => {
      c.t += dt; c.g.rotation.y += dt * 0.6; c.g.position.y = c.gy + 0.02 + Math.max(0, Math.sin(c.t * 3)) * 0.03;
      if (!onFoot || Math.hypot(me.x - c.g.position.x, me.z - c.g.position.z) > 1.3) return true;
      this.scene.remove(c.g); this.host.cash?.(c.n); this.A.chime(); this.g.ui.toast(`💵 +${c.n} EGP: took the cash out of his pocket.`); return false;
    });
  }

  targets(): Target[] {
    if (!this.active || this.host.inCar()) return [];
    return this.folk.filter(f => f.mode !== 'down' && f.p.root.visible).map(f => ({
      id: 'folk-' + f.seed, radius: 0.42,
      center: () => f.pos.clone().setY(1.3), alive: () => f.mode !== 'down',
      hit: (hard: boolean) => this.hitFolk(f, hard),
    }));
  }

  /** Who a passer-by is (for talking to them). */
  info(id: string) {
    const f = this.folk.find(o => 'folk-' + o.seed === id); if (!f) return null;
    return { seed: f.seed, pitch: f.pitch, doing: f.mode === 'talk' ? 'chatting with someone on the pavement' : f.mode === 'fight' ? 'in the middle of a fight' : f.mode === 'flee' ? 'running away from a fight' : 'walking down the street' };
  }
  /** Is someone standing where the car is about to be? (They shout at you; the car stops.) */
  carNear(p: THREE.Vector3, r: number) {
    if (!this.active) return false;
    const f = this.folk.find(o => o.mode !== 'down' && o.p.root.visible && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < r);
    if (f && f.talkCd < 30) { f.talkCd = 40; f.flinch = 1; this.say(f, ['HEY! EYES ON THE ROAD!', 'ARE YOU BLIND?! I\'M WALKING!', 'WHO GAVE YOU A LICENCE?!'][f.seed % 3], true); }
    return !!f;
  }
  private say(f: Folk, line: string, loud: boolean) {
    speak(line.toLowerCase(), { who: 'street ' + f.seed, lang: 'en', pitch: f.pitch + (loud ? 0.25 : 0), rate: loud ? 1.3 : 1.02, volume: loud ? 1 : 0.75 });
    this.g.ui.say(`Someone on the street: "${line}"`);
  }
  private hitFolk(f: Folk, hard: boolean) {
    f.hp -= hard ? 50 : 20; f.flinch = 1;
    const away = f.pos.clone().sub(this.P.pos).setY(0).normalize(); this.push(f, away.multiplyScalar(hard ? 0.7 : 0.35));
    if (f.hp <= 0) { if (this.rage?.f === f || f === this.folk[16]) this.die(f, away.clone().multiplyScalar(1.2).setY(1.2), false); else this.down(f); return; }
    if (this.rage?.f === f && this.rage.step !== 'fight') { this.rage.step = 'fight'; f.mode = 'walk'; }
    if (f.mode !== 'fight' && f.mode !== 'flee') {
      f.mode = f.brave ? 'fight' : 'flee'; f.atk = 0.6; f.lostT = 0;
      this.say(f, f.brave ? ANGRY[f.seed % ANGRY.length] : SCARED[f.seed % SCARED.length], true);
      this.A.ladyScream(f.pos.clone().setY(1.5), 0.5, 0.6 + f.pitch * 0.3);
    } else this.A.thud(f.pos.clone().setY(1.4), 0.3, 160);
    // people close by back off (the brave ones join in)
    for (const o of this.folk) if (o !== f && o.mode === 'walk' && o.p.root.visible && o.pos.distanceTo(f.pos) < 9) { o.mode = 'flee'; o.lostT = 0; }
    this.showBar();
  }
  private down(f: Folk) {
    f.mode = 'down'; this.A.thud(f.pos.clone().setY(1), 0.9, 55);
    this.g.combat?.kill(f.p.root, 1.75);
    const w = this.folk.find(o => o !== f && o.mode !== 'down' && o.p.root.visible && o.pos.distanceTo(f.pos) < 14);
    if (w) setTimeout(() => this.say(w, WITNESS[f.seed % WITNESS.length], true), 900);
    if (!this.folk.some(o => o.mode === 'fight')) setTimeout(() => this.showBar(), 1500);
  }
  private push(f: Folk, d: THREE.Vector3) { const nx = f.pos.x + d.x, nz = f.pos.z + d.z; if (!this.host.blocked(nx, nz)) { f.pos.x = nx; f.pos.z = nz; } }
  private place(f: Folk) {
    let i = 1; while (i < f.cum.length - 1 && f.cum[i] < f.s) i++;
    const a = f.path[i - 1], b = f.path[i], k = (f.s - f.cum[i - 1]) / Math.max(1e-6, f.cum[i] - f.cum[i - 1]);
    f.pos.set(a.x + (b.x - a.x) * k, 0, a.y + (b.y - a.y) * k); f.yaw = Math.atan2((b.x - a.x) * f.dir, (b.y - a.y) * f.dir);
  }
  private hurtMe(dmg: number, from: THREE.Vector3) {
    if (this.koT >= 0) return;
    this.hp = Math.max(0, this.hp - dmg); this.regenT = 5; this.showBar();
    this.A.smack(this.P.camera.position.clone()); this.A.thud(this.P.camera.position.clone(), 0.6, 75);
    this.red.classList.remove('on'); void this.red.offsetWidth; this.red.classList.add('on');
    const side = Math.sign((from.x - this.P.pos.x) * Math.cos(this.P.yaw) - (from.z - this.P.pos.z) * Math.sin(this.P.yaw)) || 1;
    this.P.yaw += side * 0.12; this.P.pitch += 0.06;
    const back = this.P.pos.clone().sub(from).setY(0).normalize().multiplyScalar(0.35); if (!this.host.blocked(this.P.pos.x + back.x, this.P.pos.z + back.z)) this.P.pos.add(back);
    if (this.hp <= 0) this.knockedOut();
  }
  private knockedOut() {
    if (this.rage) { this.rage.step = 'back'; this.rage.t = 0; this.rage.f.mode = 'walk'; }
    this.koT = 0; this.koEl.classList.remove('hidden'); this.A.thud(this.P.camera.position.clone(), 1, 45); this.P.frozen = true;
    const f = this.folk.find(o => o.mode === 'fight'); if (f) setTimeout(() => this.say(f, 'AND STAY DOWN!', true), 500);
  }
  private showBar() { const fighting = this.folk.some(f => f.mode === 'fight'); this.bar.classList.toggle('hidden', !this.active || (this.hp >= 100 && !fighting)); this.fill.style.width = this.hp + '%'; this.bar.classList.toggle('low', this.hp < 30); }

  update(dt: number) {
    if (!this.active) return;
    this.t += dt; this.chatCd -= dt; this.hurtCd -= dt;
    this.updateGore(dt);
    if (this.rage && this.rage.step !== 'fight' && this.koT < 0) this.updateRage(dt);
    if (this.koT >= 0) {
      this.koT += dt; this.P.pitch += (0.6 - this.P.pitch) * Math.min(1, dt * 2);
      if (this.koT > 3.2) { this.koT = -1; this.koEl.classList.add('hidden'); this.P.frozen = false; this.hp = 100; this.folk.forEach(f => { if (f.mode === 'fight') f.mode = 'walk'; }); this.host.ko(); }
      return;
    }
    if (this.regenT > 0) this.regenT -= dt; else if (this.hp < 100) { this.hp = Math.min(100, this.hp + dt * 5); this.showBar(); }
    const me = this.P.pos, inCar = this.host.inCar();
    for (const f of this.folk) {
      if (f.mode === 'down' || !f.p.root.visible) continue;
      if (this.rage?.f === f && this.rage.step !== 'fight') continue; // the angry driver has his own routine
      const d = Math.hypot(me.x - f.pos.x, me.z - f.pos.z);
      if (d > 70 && f.mode === 'walk') { f.s = (f.s + f.sp * dt * f.dir + f.len) % f.len; continue; } // far away: just move along
      f.flinch = Math.max(0, f.flinch - dt * 3); f.talkCd -= dt;
      const face = Math.atan2(me.x - f.pos.x, me.z - f.pos.z);
      let anim: 'walk' | 'stand' = 'stand';
      if (f.mode === 'walk') {
        if (!inCar && d < 2.3 && f.talkCd <= 0 && this.chatCd <= 0) { f.mode = 'talk'; f.talkT = 3.5; f.talkCd = 40; this.chatCd = 7; this.say(f, TALK[(f.seed * 7 + Math.floor(this.t)) % TALK.length], false); }
        else {
          const tgt = this.at(f, f.s), off = Math.hypot(tgt.x - f.pos.x, tgt.z - f.pos.z);
          if (off > 0.4) { f.yaw = turn(f.yaw, Math.atan2(tgt.x - f.pos.x, tgt.z - f.pos.z), dt * 6); this.push(f, new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw)).multiplyScalar(Math.min(off, f.sp * 1.3 * dt))); }
          else {
            f.s += f.sp * dt * f.dir;
            if (f.loop) f.s = (f.s + f.len) % f.len; else if (f.s > f.len || f.s < 0) { f.dir = f.s > f.len ? -1 : 1; f.s = THREE.MathUtils.clamp(f.s, 0, f.len); }
            const y0 = f.yaw; this.place(f); f.yaw = turn(y0, f.yaw, dt * 8);
          }
          anim = 'walk';
          if (!inCar && d < 0.6) { const away = f.pos.clone().sub(me).setY(0).normalize().multiplyScalar(0.6 - d); me.sub(away); }
        }
      } else if (f.mode === 'talk') {
        f.talkT -= dt; f.yaw = turn(f.yaw, face, dt * 5);
        if (f.talkT <= 0 || d > 4) f.mode = 'walk';
      } else if (f.mode === 'flee') {
        const away = Math.atan2(f.pos.x - me.x, f.pos.z - me.z); f.yaw = turn(f.yaw, away, dt * 6);
        this.push(f, new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw)).multiplyScalar(3.4 * dt)); anim = 'walk';
        f.lostT += dt; if (d > 22 || f.lostT > 12) { f.mode = 'walk'; this.snap(f); }
      } else if (f.mode === 'fight') {
        f.yaw = turn(f.yaw, face, dt * 7);
        if (inCar || d > 25) { f.lostT += dt; if (f.lostT > 4) { f.mode = 'walk'; if (this.rage?.f === f) { this.rage.step = 'back'; this.rage.t = 0; } else this.snap(f); this.showBar(); if (d < 40) this.say(f, 'YEAH, RUN! COWARD!', true); } }
        else f.lostT = 0;
        if (d > 1.3 && f.wind <= 0) { this.push(f, new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw)).multiplyScalar(Math.min(d - 1.25, 3.6 * dt))); anim = 'walk'; }
        f.atk -= dt;
        if (f.atk <= 0 && f.wind <= 0 && d < 1.7 && !inCar) f.wind = 0.38;
        if (f.wind > 0) {
          f.wind -= dt;
          if (f.wind <= 0) {
            f.atk = 0.9 + Math.random() * 0.7;
            const dz = Math.hypot(me.x - f.pos.x, me.z - f.pos.z);
            if (dz < 1.85) { this.hurtMe(7 + Math.floor(Math.random() * 7), f.pos); if (Math.random() < 0.25 && this.hurtCd <= 0) { this.hurtCd = 8; this.say(f, TAUNT[Math.floor(Math.random() * TAUNT.length)], true); } }
            else this.A.swish();
          }
        }
      }
      // pose
      const r = f.p.root; r.position.set(f.pos.x, 0, f.pos.z); r.rotation.y = f.yaw;
      posePerson(f.p, anim, this.t * (f.mode === 'flee' ? 1.7 : 1), f.phase);
      if (f.mode === 'fight') { // fists up, then the punch
        const punch = f.wind > 0 ? (f.wind > 0.12 ? -0.9 : -1.75) : -1.35;
        f.p.arms[0].rotation.set(punch, 0, f.wind > 0 && f.wind <= 0.12 ? 0.25 : -0.35); f.p.arms[1].rotation.set(-1.4, 0, 0.4);
        f.p.body.rotation.x = f.wind > 0 && f.wind <= 0.12 ? 0.15 : 0.05;
      } else if (f.mode === 'flee') f.p.arms.forEach((a, i) => a.rotation.set(-2.6 + Math.sin(this.t * 14 + i) * 0.3, 0, (i ? 1 : -1) * 0.4)); // hands in the air
      else f.p.body.rotation.x = 0;
      if (f.flinch > 0) { f.p.body.rotation.x = -0.35 * f.flinch; f.p.head.rotation.x = -0.4 * f.flinch; } else f.p.head.rotation.x = 0;
    }
  }
  /** Back onto the nearest point of the path after a chase. */
  private snap(f: Folk) { // pick the nearest point of the path; walk mode strolls back to it
    let best = 0, bd = 1e9; for (let s = 0; s < f.len; s += 1) { const p = this.at(f, s), dd = Math.hypot(p.x - f.pos.x, p.z - f.pos.z); if (dd < bd) { bd = dd; best = s; } }
    f.s = best;
  }
  private at(f: Folk, s: number) {
    let i = 1; while (i < f.cum.length - 1 && f.cum[i] < s) i++;
    const a = f.path[i - 1], b = f.path[i], k = (s - f.cum[i - 1]) / Math.max(1e-6, f.cum[i] - f.cum[i - 1]);
    return new THREE.Vector3(a.x + (b.x - a.x) * k, 0, a.y + (b.y - a.y) * k);
  }
}
function turn(a: number, b: number, k: number) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); }
