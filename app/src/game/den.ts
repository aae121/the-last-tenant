// TV time at home. Every few minutes one, two or three of the family (Mom, Karma, Omar, the kitty) get up from
// what they're doing, walk to a TV sofa, put something on and watch together. They chat now and then like any
// family on a sofa: who has the remote, homework, Omar's shirt situation. Nobody fights. After a while they
// wander back to their own rooms (the kitty just strolls off). Dad joins in the chat when he's on the sofa too.
// While someone is on the sofa their usual self is hidden (Lady/Girl/Omar/Friends `away`), and this file walks
// and poses a copy of them instead.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import type { AABB } from '../world/kit';
import { Nav, Mover, buildKitty } from './friends';
import { buildMom } from './lady';
import { buildGirl } from './girl';
import { Lifter, type Joints } from './lifter';
import { speak } from './people';
import { PERSONAS } from './personas';

type Who = 'mom' | 'karma' | 'omar' | 'kitty';
type Speaker = Who | 'dad';
const NAME: Record<Speaker, string> = { mom: 'Mom', karma: 'Karma', omar: 'Omar', kitty: 'The kitty', dad: 'Dad' };
const VOICE: Record<Speaker, [number, number]> = { mom: [1.0, 1.0], karma: [1.4, 1.1], omar: [0.78, 1.02], kitty: [1, 1], dad: [0.6, 1.0] };
const SPEED: Record<Who, number> = { mom: 0.9, karma: 1.5, omar: 1.25, kitty: 1.7 };

/** Sofa seats. yaw: which way a model (facing +z at 0) looks when sitting there. */
interface Seat { p: THREE.Vector3; yaw: number; tv: 'tv' | 'tv-lounge' }
const SEATS: Seat[] = [
  { p: new THREE.Vector3(1.72, 0, 8.62), yaw: Math.PI, tv: 'tv' },
  { p: new THREE.Vector3(3.08, 0, 8.62), yaw: Math.PI, tv: 'tv' },
  { p: new THREE.Vector3(0.52, 0, 7.25), yaw: Math.PI / 2, tv: 'tv' },
  { p: new THREE.Vector3(0.52, 0, 8.05), yaw: Math.PI / 2, tv: 'tv' },
  { p: new THREE.Vector3(26.7, 0, 2.25), yaw: 0, tv: 'tv-lounge' },
  { p: new THREE.Vector3(27.95, 0, 2.25), yaw: 0, tv: 'tv-lounge' },
];
const front = (s: Seat, d = 0.8) => new THREE.Vector3(s.p.x + Math.sin(s.yaw) * d, 0, s.p.z + Math.cos(s.yaw) * d);

// chats: each needs every speaker on the sofa (or Dad on his couch); 'any' lines are said by whoever is there
const CHATS: [Speaker, string][][] = [
  [['mom', 'Karma, feet off the sofa.'], ['karma', 'They\'re clean, Mom! I washed them... this week.']],
  [['mom', 'Is this the same series as yesterday?'], ['karma', 'It\'s episode forty, Mom. You fell asleep at thirty-one.']],
  [['mom', 'Omar, put a shirt on, we\'re watching TV.'], ['omar', 'It\'s hot, Mom. And the gains need air.']],
  [['mom', 'Did you finish studying?'], ['omar', 'Ten-minute break. The pipeline diagram isn\'t going anywhere.']],
  [['karma', 'Omar, flex during the adverts.'], ['omar', 'Only during the adverts. I\'m a professional.']],
  [['karma', 'What\'s a Karnaugh map?'], ['omar', 'A treasure map for engineers. I\'ll show you on my monitor later.']],
  [['karma', 'Can we watch cartoons?'], ['mom', 'After this one. Then cartoons. Then bed.']],
  [['omar', 'Mom, is there chicken in the fridge?'], ['mom', 'There is chicken for DINNER. Not for your protein.']],
  [['dad', 'Where is the remote?'], ['mom', 'In your hand. Like every day.']],
  [['dad', 'Omar, you study or you lift?'], ['omar', 'Both, Dad. Study, then flex. It\'s a system.']],
  [['dad', 'Karma, what are we watching?'], ['karma', 'You can stay if you\'re quiet. And no football.']],
  [['dad', 'In my day there were two channels and we were happy.'], ['omar', 'In your day the TV weighed more than me, Dad.']],
  [['mom', 'Look at this chef. Nobody cooks like that at home.'], ['dad', 'I do. Sometimes.']],
  [['kitty', ''], ['karma', 'The kitty likes this show! She\'s watching!']],
  [['kitty', ''], ['mom', 'Who let the cat on the sofa? ...Fine. She can stay.']],
  [['kitty', ''], ['omar', 'Even the kitty is cutting. Look at that posture.']],
];
const SOLO: Record<Who, string[]> = {
  mom: ['Five minutes of TV. Then the dishes.', 'Ahh. My knees thank me.', 'This actress has had the same face for thirty years. How?'],
  karma: ['Shh! It\'s the good part!', 'I would be a better presenter than her.', 'I\'m not tired. I\'m resting my eyes.'],
  omar: ['Leg day. I\'m not getting up again.', 'Studying is a marathon. This is the water station.', 'Two episodes, then back to logic gates.'],
  kitty: [],
};
const HELLO: Record<Who, string[]> = {
  mom: ['Sit with me. Not too close, I have a blanket situation.', 'Come, sit. Do you want tea?'],
  karma: ['You can sit, but I have the remote.', 'Shh, sit, it\'s just starting.'],
  omar: ['Bro, sit. Leg day, I can\'t move anyway.', 'Pull up. This show is fire.'],
  kitty: [],
};
const ARRIVE: Record<Who, string[]> = {
  mom: ['I need a break. Let\'s see what\'s on.', 'Let me sit for five minutes.'],
  karma: ['TV time!', 'I finished a painting. TV time.'],
  omar: ['Study break. Ten minutes. Maybe twenty.', 'My eyes need a break from slides.'],
  kitty: [],
};
const LEAVE: Record<Who, string[]> = {
  mom: ['Okay. Back to my blankets.', 'Enough TV. My bed is calling.'],
  karma: ['I\'m going to paint what I just saw.', 'Bye, TV. Back to my painting.'],
  omar: ['Break over. Logic design waits for nobody.', 'Back to the slides. And maybe a pump in the mirror.'],
  kitty: [],
};

interface Watcher {
  who: Who; mv: Mover; seat: Seat | null; step: 'go' | 'sit' | 'leave'; t: number; dur: number; home: THREE.Vector3;
  obj: THREE.Group; hot: { id: string; box: THREE.Box3 }; talkCd: number;
}

export class Den {
  private nav: Nav; private now = 0; private nextT = 45 + Math.random() * 30; private chatT = 14; private ws: Watcher[] = [];
  private mom = buildMom(); private girl = buildGirl(); private kitty = buildKitty();
  private omar = new Lifter({ skin: '#c58a5e', hair: 'sheep', beard: 'stubble', top: 'none', topColor: '#222', shorts: '#3b3f47', shoes: '#e8e8e8' });
  private hots: Record<Who, { id: string; box: THREE.Box3 }>;
  private greeted = false;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, colliders: AABB[]) {
    this.nav = new Nav(colliders);
    for (const k of Object.keys(this.omar.pump) as (keyof Lifter['pump'])[]) this.omar.pump[k] = 0.55;
    const g0 = this.girl; g0.seated.forEach(x => (x.visible = false)); g0.legs.forEach(l => (l.visible = true));
    g0.root.children.forEach(c => { if (c !== g0.body && !g0.legs.includes(c as THREE.Group)) c.visible = false; }); // no desk chair
    g0.root.position.set(0, 0, 0); g0.root.rotation.set(0, 0, 0);
    for (const o of [this.mom.root, this.girl.root, this.kitty.root, this.omar.root]) { o.visible = false; scene.add(o); }
    this.hots = { mom: { id: 'den-mom', box: new THREE.Box3() }, karma: { id: 'den-karma', box: new THREE.Box3() }, omar: { id: 'den-omar', box: new THREE.Box3() }, kitty: { id: 'den-kitty', box: new THREE.Box3() } };
    for (const h of Object.values(this.hots)) g.hot.push(h);
  }

  private objOf(w: Who): THREE.Group { return w === 'mom' ? this.mom.root : w === 'karma' ? this.girl.root : w === 'kitty' ? this.kitty.root : this.omar.root; }
  private on(w: Speaker) { return w === 'dad' ? !!this.g.people?.onCouch : this.ws.some(x => x.who === w && x.step === 'sit'); }
  private say(w: Speaker, line: string, pos?: THREE.Vector3) {
    if (w === 'kitty') { const p = (pos ?? this.objOf('kitty').position).clone().setY(0.6); if (Math.random() < 0.5) this.A.meow(p); else this.A.purr(); return; }
    const p = pos ?? (w === 'dad' ? this.g.people?.onCouch : this.objOf(w).position) ?? this.P.pos;
    if (p.distanceTo(this.P.pos) > 9) return; // out of earshot
    const [pitch, rate] = VOICE[w]; speak(line, { who: NAME[w], lang: 'en', pitch, rate, volume: 0.7 });
    this.g.ui.say(`${NAME[w]}: "${line}"`);
  }
  private pick<T>(a: T[]) { return a[Math.floor(Math.random() * a.length)]; }

  /** Who could come and watch right now. */
  private free(w: Who) {
    if (this.ws.some(x => x.who === w)) return false;
    const g = this.g;
    if (w === 'mom') return !!g.lady?.alive && !!g.lady.calm && !g.lady.away;
    if (w === 'karma') return !!g.girl?.free;
    if (w === 'omar') return !!g.omar?.free;
    return !!g.friends?.kittyFree && g.friends.kittyStatus() !== 'baked';
  }
  private seatTaken(s: Seat, me?: Watcher) {
    if (this.ws.some(w => w !== me && w.seat === s)) return true;
    if (this.P.pos.distanceTo(s.p) < 0.5) return true;
    const mom = this.g.lady?.couchSeat; if (mom && mom.distanceTo(s.p) < 0.5) return true; // Mom resting there between chores
    const dad = this.g.people?.onCouch; return !!dad && dad.distanceTo(s.p) < 0.5;
  }
  /** Is someone from the TV break sitting on (or heading for) the seat at p? */
  seatBusy(p: THREE.Vector3) { return this.ws.some(w => !!w.seat && w.seat.p.distanceTo(p) < 0.5); }
  private startBreak() {
    const pool = (['mom', 'karma', 'omar', 'kitty'] as Who[]).filter(w => this.free(w)); if (!pool.length) return;
    const tv: Seat['tv'] = Math.random() < 0.75 ? 'tv' : 'tv-lounge';
    const n = Math.min(pool.length, 1 + Math.floor(Math.random() * 3));
    for (let i = 0; i < n; i++) {
      const w = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      const seat = SEATS.find(s => s.tv === tv && !this.seatTaken(s)); if (!seat) break;
      this.join(w, seat);
    }
  }
  private join(w: Who, seat: Seat) {
    const g = this.g; let home: THREE.Vector3;
    if (w === 'mom') { home = g.lady!.bedSide(); g.lady!.setAway(true); }
    else if (w === 'karma') { home = g.girl!.home; g.girl!.setAway(true); }
    else if (w === 'omar') { home = g.omar!.home; g.omar!.setAway(true); }
    else { home = g.friends!.kittyAt(); g.friends!.setKittyAway(true); }
    const obj = this.objOf(w); obj.visible = true; this.stand(w);
    const mv = new Mover(home); mv.yaw = Math.atan2(seat.p.x - home.x, seat.p.z - home.z);
    this.ws.push({ who: w, mv, seat, step: 'go', t: 0, dur: 70 + Math.random() * 70, home, obj, hot: this.hots[w], talkCd: 0 });
    if (w !== 'kitty' && Math.random() < 0.6) setTimeout(() => this.say(w, this.pick(ARRIVE[w]), mv.pos), 400);
  }
  private finish(x: Watcher) {
    const g = this.g; x.obj.visible = false; x.hot.box.makeEmpty();
    if (x.who === 'mom') g.lady?.setAway(false);
    else if (x.who === 'karma') g.girl?.setAway(false);
    else if (x.who === 'omar') g.omar?.setAway(false);
    else g.friends?.setKittyAway(false, x.mv.pos.clone());
    this.ws.splice(this.ws.indexOf(x), 1);
  }
  /** Everyone goes straight back (a new game, an outing). */
  reset() {
    for (const x of [...this.ws]) this.finish(x);
    this.nextT = 45 + Math.random() * 30; this.chatT = 14;
  }

  // ------------------------------------------------------------------------------------------- poses
  private stand(w: Who) {
    if (w === 'mom') { const m = this.mom; m.body.position.y = 0; m.feet.forEach(f => (f.visible = true)); }
    else if (w === 'karma') { const m = this.girl; m.body.position.set(0, 0.84, 0); m.body.rotation.set(0, 0, 0); m.legs.forEach(l => (l.rotation.x = 0)); }
    else if (w === 'kitty') this.kitty.root.scale.set(1, 1, 1);
  }
  private pose(x: Watcher, moving: boolean, dt: number) {
    const t = this.now, sit = x.step === 'sit' && !moving, o = x.obj;
    o.position.set(x.mv.pos.x, 0, x.mv.pos.z); o.rotation.y = x.mv.yaw;
    if (x.who === 'mom') {
      const m = this.mom;
      if (sit) { o.position.y = 0.05; m.body.position.y = -0.48; m.feet.forEach(f => (f.visible = false)); m.arms.forEach(a => a.rotation.set(-0.55, 0, 0)); m.head.rotation.set(0.05, Math.sin(t * 0.4) * 0.15, 0); }
      else { o.position.y = moving ? Math.abs(Math.sin(t * 6)) * 0.02 : 0; m.body.position.y = 0; m.feet.forEach((f, i) => { f.visible = true; f.position.z = 0.04 + (moving ? Math.sin(t * 6 + i * Math.PI) * 0.08 : 0); }); m.arms.forEach((a, i) => a.rotation.set(-1.1, 0, -(i ? 1 : -1) * 0.9)); }
    } else if (x.who === 'karma') {
      const m = this.girl;
      if (sit) { m.body.position.y = 0.5; m.body.rotation.x = -0.08; m.legs.forEach(l => (l.rotation.x = -1.45)); m.arms.forEach((a, i) => a.rotation.set(-0.5, 0, (i ? 1 : -1) * 0.15)); m.fore.forEach(f => (f.rotation.x = -0.5)); m.head.rotation.set(0, Math.sin(t * 0.6) * 0.2, 0); }
      else { o.position.y = moving ? Math.abs(Math.sin(t * 12)) * 0.04 : 0; m.body.position.y = 0.84; m.body.rotation.x = 0; m.legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(t * 11 + i * Math.PI) * 0.7 : 0)); m.arms.forEach((a, i) => a.rotation.set(moving ? Math.sin(t * 11 + i * Math.PI + Math.PI) * 0.6 : 0, 0, (i ? 1 : -1) * 0.1)); m.fore.forEach(f => (f.rotation.x = -0.2)); }
    } else if (x.who === 'omar') {
      const L = this.omar; let j: Joints;
      if (sit) { o.position.y = -0.33; j = { sh: [-0.35, 0, -0.18], el: [-0.9, 0, 0], shL: [-0.35, 0, 0.18], elL: [-0.9, 0, 0], torso: [-0.1, 0, 0], head: [0.05, Math.sin(t * 0.5) * 0.12, 0], hip: [-1.5, -1.5], knee: [1.5, 1.5] }; }
      else { const s = moving ? Math.sin(t * 7) : 0; j = { sh: [s * 0.5, 0, -0.14], el: [-0.3, 0, 0], shL: [-s * 0.5, 0, 0.14], elL: [-0.3, 0, 0], hip: [s * 0.45, -s * 0.45], knee: [Math.max(0, -s) * 0.6, Math.max(0, s) * 0.6] }; }
      L.target = j; L.update(dt, sit ? 6 : 10);
    } else {
      const k = this.kitty;
      if (sit) { o.position.y = 0.46; k.root.scale.set(1, 0.82, 0.9); k.legs.forEach(l => (l.rotation.x = 0)); k.head.rotation.set(0.1, Math.sin(t * 0.7) * 0.3, 0); k.tailPivot.rotation.y = Math.sin(t * 1.5) * 0.4; }
      else { k.root.scale.set(1, 1, 1); k.legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(t * 14 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.6 : 0)); k.tailPivot.rotation.y = Math.sin(t * 3) * 0.3; }
    }
    const c = o.position, tall = x.who === 'kitty' ? 0.45 : sit ? 1.3 : 1.75, base = x.who === 'kitty' ? c.y : 0.2;
    x.hot.box.set(new THREE.Vector3(c.x - 0.32, base, c.z - 0.32), new THREE.Vector3(c.x + 0.32, base + tall, c.z + 0.32));
  }

  // ------------------------------------------------------------------------------------------- talking to them
  prompt(id: string) {
    const x = this.ws.find(w => w.hot.id === id); if (!x) return null;
    if (x.who === 'kitty') return 'Pet · the kitty (on the sofa)';
    return `Talk · ${NAME[x.who]}${x.step === 'sit' ? ' (watching TV)' : ''}`;
  }
  interact(id: string) {
    const x = this.ws.find(w => w.hot.id === id); if (!x) return false;
    if (x.who === 'kitty') { this.A.purr(); this.g.ui.say('The kitty leans into my hand and purrs like a little engine. She does not take her eyes off the TV.'); return true; }
    if (x.talkCd > 0) { this.say(x.who, x.who === 'mom' ? 'Shh. Later, habibi.' : x.who === 'karma' ? 'Shhh!' : 'Bro, after this scene.'); return true; }
    x.talkCd = 8;
    this.say(x.who, this.pick(x.step === 'sit' ? [...SOLO[x.who], ...HELLO[x.who]] : ARRIVE[x.who]));
    return true;
  }
  /** Is anyone from the family on a sofa right now? */
  get busy() { return this.ws.length > 0; }

  // ------------------------------------------------------------------------------------------- per frame
  update(dt: number) {
    const g = this.g, s = g.s; if (!s || g.paused || s.ended) return;
    if (g.outing?.active) { if (this.ws.length) this.reset(); return; }
    this.now += dt; this.nextT -= dt; this.chatT -= dt;
    if (this.nextT <= 0) { this.nextT = 100 + Math.random() * 100; this.startBreak(); }
    for (const x of [...this.ws]) {
      x.t += dt; x.talkCd -= dt; let moving = false;
      if (x.step === 'go' && x.seat) {
        if (this.seatTaken(x.seat, x) && x.mv.pos.distanceTo(x.seat.p) > 0.6) { const alt = SEATS.find(st => st.tv === x.seat!.tv && !this.seatTaken(st, x)); if (alt) x.seat = alt; else { x.step = 'leave'; continue; } }
        const goal = x.mv.pos.distanceTo(front(x.seat)) > 0.35 && x.mv.pos.distanceTo(x.seat.p) > 0.4 ? front(x.seat) : x.seat.p;
        if (goal === x.seat.p) { x.mv.pos.lerp(x.seat.p, Math.min(1, dt * 4)); x.mv.turn(x.seat.yaw, dt, 6); if (x.mv.pos.distanceTo(x.seat.p) < 0.05) { x.step = 'sit'; x.t = 0; this.sat(x); } }
        else moving = !x.mv.walk(this.nav, goal, dt, SPEED[x.who], 0.3);
        if (!moving && goal !== x.seat.p) { x.mv.pos.lerp(x.seat.p, Math.min(1, dt * 3)); }
      } else if (x.step === 'sit' && x.seat) {
        x.mv.pos.copy(x.seat.p); x.mv.yaw = x.seat.yaw;
        if (x.t > x.dur) {
          x.step = 'leave'; x.mv.pos.copy(front(x.seat, 0.55)); this.stand(x.who);
          if (x.who !== 'kitty' && Math.random() < 0.7) this.say(x.who, this.pick(LEAVE[x.who]));
          if (x.who === 'kitty') x.home = this.nav.randomSpot((px, pz) => Math.hypot(px - x.mv.pos.x, pz - x.mv.pos.z) > 3);
          this.maybeTvOff(x.seat.tv); x.seat = null;
        }
      } else if (x.step === 'leave') {
        if (x.mv.walk(this.nav, x.home, dt, SPEED[x.who], 0.25)) { this.finish(x); continue; }
        moving = true;
      }
      this.pose(x, moving, dt);
    }
    // the player sits down next to them
    const seated = !!g.life?.seated, near = this.ws.filter(x => x.step === 'sit' && x.mv.pos.distanceTo(this.P.pos) < 2.2 && x.who !== 'kitty');
    if (seated && near.length && !this.greeted) { this.greeted = true; const x = this.pick(near); this.say(x.who, this.pick(HELLO[x.who])); this.chatT = Math.max(this.chatT, 10); }
    if (!seated) this.greeted = false;
    if (this.chatT <= 0) { this.chatT = 20 + Math.random() * 15; this.chat(); }
  }
  private sat(x: Watcher) {
    const seat = x.seat!; this.A.thud(seat.p.clone().setY(0.45), 0.25, 80);
    const sc = this.g.life?.screen(seat.tv);
    if (sc && !sc.on && x.who !== 'kitty' && this.g.s.power) {
      const ch = x.who === 'karma' ? 0 : x.who === 'omar' ? 3 : 2;
      this.g.life?.setChannel(seat.tv, ch);
      if (Math.random() < 0.5) this.say(x.who, x.who === 'karma' ? 'Remote is MINE.' : x.who === 'omar' ? 'Let\'s see what\'s on.' : 'Let me find something nice.');
    }
    if (x.who === 'kitty') { this.A.meow(seat.p.clone().setY(0.6)); }
  }
  private maybeTvOff(tv: Seat['tv']) {
    const stillWatching = this.ws.some(w => w.step === 'sit' && w.seat?.tv === tv) || (this.g.life?.seated && this.P.pos.distanceTo(SEATS.find(s => s.tv === tv)!.p) < 3) || (this.g.people?.onCouch && this.g.people.onCouch.distanceTo(SEATS.find(s => s.tv === tv)!.p) < 3);
    const sc = this.g.life?.screen(tv);
    if (!stillWatching && sc?.on && sc.pos.distanceTo(this.P.pos) > 6) this.g.life?.setChannel(tv, -1);
  }
  private chat() {
    const sitting = this.ws.filter(x => x.step === 'sit');
    if (!sitting.length) return;
    // the chat AI writes sofa talk from what's been said lately (you too); the written chats when it can't
    const who: Speaker[] = [...sitting.map(x => x.who).filter(w => w !== 'kitty'), ...(this.g.people?.onCouch ? ['dad' as const] : [])];
    if (who.length && this.P.pos.distanceTo(sitting[0].obj.position) < 9) {
      const pers = (w: Speaker) => PERSONAS[w === 'mom' ? 'mom' : w === 'dad' ? 'dad' : w === 'karma' ? 'karma' : 'omar'];
      const first = this.pick(who);
      const ok = this.g.talk?.banter(pers(first), who.map(pers), 'home, on the sofa in front of the TV', 'watching TV together', (p, text) => { const w = who.find(x => pers(x) === p); if (w && this.on(w)) this.say(w, text); }, who.length > 1 ? 1 : 0);
      if (ok) return;
    }
    const ok = CHATS.filter(c => c.every(([w]) => this.on(w)));
    if (ok.length && (sitting.length > 1 || this.g.people?.onCouch || Math.random() < 0.5)) {
      const c = this.pick(ok); let delay = 0;
      for (const [w, line] of c) { setTimeout(() => { if (this.on(w)) this.say(w, line); }, delay); delay += w === 'kitty' ? 1500 : 3600; }
      return;
    }
    const x = this.pick(sitting); if (x.who === 'kitty') this.say('kitty', ''); else this.say(x.who, this.pick(SOLO[x.who]));
  }
}
