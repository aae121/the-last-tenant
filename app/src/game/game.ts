// Game logic: interactions, story state, dialogue, evidence board, puzzles, saves, endings.
import * as THREE from 'three';
import type { Furnished, Hotspot } from '../world/furnish';
import type { Friends } from './friends';
import type { People } from './people';
import type { Lady } from './lady';
import type { Girl } from './girl';
import type { Omar } from './omar';
import type { Den } from './den';
import { cairoClock } from './sky';
import type { Combat } from './hit';
import type { Life } from './life';
import type { Squishies } from './squishy';
import type { Outing } from './outing';
import type { Phone } from './phone';
import type { Talk } from './talk';
import type { Body } from './body';
import type { DoorObj } from '../world/world';
import { OPENINGS, RUGS, surfaceAt, roomAt } from '../world/world';
import type { Lighting } from '../world/lighting';
import type { Audio } from '../engine/audio';
import type { Player } from './player';
import type { AABB } from '../world/kit';
import { CLUES, DESCRIPTIONS, LETTERS, LINKS, SUSPECTS, TELLS, TOPICS, type Suspect } from './story';
import { UI } from './ui';

const EAST = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const ITEM_NAMES: Record<string, string> = {
  'ice-block': 'Odd ice block', 'small-key': 'Small brass key', knife: 'Butter knife', 'old-key': 'Old door key (1987)',
  hairclip: TELLS.nadia.itemName, bead: TELLS.saber.itemName, ticket: TELLS.karim.itemName,
};
const ITEM_TEXT: Record<string, string> = {
  'ice-block': 'A block of ice from the back of the freezer. Something small and metal is frozen inside.',
  'small-key': 'A small brass key, still cold. Stamped "China cab." on the bow.',
  knife: 'A blunt butter knife. Good for prying, bad for butter.',
  'old-key': 'A heavy old key wrapped in cloth. It looks exactly like our front door key, only older.',
  hairclip: 'A little cat-shaped hair clip, enamel chipped.', bead: 'A single amber bead from a prayer string.', ticket: 'A crumpled valet parking ticket from a club in Zamalek.',
};
const ITEM_BACK: Record<string, string> = {
  'old-key': 'Engraved on the back of the bow: "١٩٨٧ · ف.م" (1987 · F.M.)',
  hairclip: TELLS.nadia.itemBack, bead: TELLS.saber.itemBack, ticket: TELLS.karim.itemBack,
  'small-key': 'Scratched on the back: "behind the glass".',
};

export interface State {
  v: number; thief: Suspect; code: string; itemAnchor: string; time: number;
  flags: Record<string, boolean>; items: string[]; clues: string[]; links: { a: string; b: string; r: string }[];
  trust: Record<Suspect, number>; cornered: Record<Suspect, boolean>; guarded: boolean; asked: string[];
  power: boolean; heater: boolean; doors: Record<string, boolean>; fixtures: Record<string, boolean>;
  player: { x: number; z: number; yaw: number }; act: number; hints: number; wrongLinks: number; bluffs: { ok: number; fail: number };
  sulk: Partial<Record<Suspect, number>>; ended?: string; playSeconds: number;
}

/** Things to do in the flat and around the city (the pause screen and Hint rotate through them). */
const IDEAS = [
  'Omar is studying in the gaming room. Quiz him on his slides.',
  'The front door: go out with Mom, Karma and the kitty, or take Mom\'s car alone.',
  'Drive to Sizzler for a five-star steak dinner, with the family, alone or with the gym bros.',
  'Go to Seoudi Market: take a trolley, shop eight aisles, the butcher and the bakery, eat hot food at the tables, then queue at a checkout.',
  'Sit on the sofa in the TV room and watch TV. Sometimes the family comes and watches with you.',
  'Take the whole family anywhere: at the front door pick where Mom drives everyone (club, McDonald\'s, Seoudi, Sizzler or the gym), and after each stop choose where to go next.',
  'Go to the gym with Omar Ayman: you drive Mom\'s car, he rides shotgun, then trains with the bros.',
  'APEX 7★ gym: train every muscle group, then a mirror pic with the boys.',
  'Karma is painting in the study. She does not want to be bothered.',
  'Raid the fridge and eat something (R eats what you hold).',
  'Press M in the car for the music library and pick your song.',
  'The scooter club: race Karma and the kitty round the track.',
  'McDonald\'s drive-thru: order for the whole car.',
  'Find the kitty and pick her up.',
];

export class Game {
  s!: State;
  ui: UI;
  hot: Hotspot[];
  private focus: Hotspot | null = null;
  private taps: Record<string, boolean> = { 'tap-kitchen': false, 'tap-bath1': false };
  private steam = 0; private tvOn = false; private radioOn = false;
  private fridgeOpen = { freezer: false, main: false };
  private breakerOpen = false;
  private timeAcc = 0; private ringing: string | null = null; private ringTimer = 0;
  private knockPending = false;
  paused = true;
  friends?: Friends;
  people?: People;
  lady?: Lady;
  girl?: Girl; omar?: Omar; den?: Den;
  combat?: Combat;
  life?: Life;
  squish?: Squishies;
  outing?: Outing;
  phone?: Phone;
  talk?: Talk;
  body?: Body;
  /** a full-screen thing (squishies, the drive-thru menu, a conversation) owns the mouse and keys */
  modal() { return !!this.squish?.active || !!this.outing?.modalOpen || !!this.talk?.open; }
  private skipLife = false;
  /** Doors someone has locked from inside: trying them calls this instead of opening. */
  locks: Record<string, () => void> = {};
  setDoor(id: string, open: boolean) { const d = this.doors.find(x => x.id === id); if (d && d.open !== open) this.swing(d); }

  constructor(private f: Furnished, private doors: DoorObj[], private L: Lighting, private A: Audio, private P: Player, private colliders: AABB[], private camera: THREE.Camera) {
    this.hot = [...f.hotspots];
    for (const d of doors) {
      const o = d.opening; const mid = (o.a + o.b) / 2, w = o.b - o.a;
      const c = o.axis === 'x' ? new THREE.Vector3(mid, 1.05, o.line) : new THREE.Vector3(o.line, 1.05, mid);
      const size = o.axis === 'x' ? new THREE.Vector3(w, 2.1, 0.25) : new THREE.Vector3(0.25, 2.1, w);
      // interior doors were removed: open doorways so every room can be seen from outside (only the front door remains)
      if (!d.opening.wood) { d.pivot.visible = false; continue; }
      if (d.id !== 'door-front') this.hot.push({ id: d.id, box: new THREE.Box3().setFromCenterAndSize(c, size) });
    }
    this.hot.push({ id: 'runner', box: new THREE.Box3(new THREE.Vector3(13.2, 0, 4.3), new THREE.Vector3(24.0, 0.12, 5.0)) });
    this.hot.push({ id: 'bath-window', box: new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(22.62, 1.95, 2.4), new THREE.Vector3(0.15, 0.7, 0.8)) });
    this.ui = new UI(this);
    P.onStep = run => { A.footstep(surfaceAt(P.pos.x, P.pos.z), run, P.pos); };
    void RUGS; void OPENINGS;
  }

  // ------------------------------------------------------------------ lifecycle
  newGame() {
    const thieves: Suspect[] = ['nadia', 'saber', 'karim'];
    const anchors = ['bed-gaming', 'shoe-cabinet', 'washer', 'dresser-master', 'desk-study'];
    this.s = {
      v: 1, thief: thieves[Math.floor(Math.random() * 3)],
      code: String(100 + Math.floor(Math.random() * 900)),
      itemAnchor: anchors[Math.floor(Math.random() * anchors.length)],
      time: 3 * 60 + 7, flags: {}, items: [], clues: [], links: [],
      trust: { nadia: 1, saber: 1, karim: 0 }, cornered: { nadia: false, saber: false, karim: false }, guarded: false, asked: [],
      power: true, heater: false, doors: {}, fixtures: {}, player: { x: 18.2, z: 7.3, yaw: -0.64 }, act: 1, hints: 0, wrongLinks: 0, bluffs: { ok: 0, fail: 0 },
      sulk: {}, playSeconds: 0,
    };
    for (const fx of this.L.fixtures) this.s.fixtures[fx.id] = true; // the lights are on at home
    this.body?.reset();
    this.apply();
    this.ui.opening();
  }

  /** Push saved state into the world. */
  apply() {
    const s = this.s;
    this.P.pos.set(s.player.x, 0, s.player.z); this.P.yaw = s.player.yaw; this.P.pitch = -0.05;
    for (const d of this.doors) { const open = !d.opening.wood || !!s.doors[d.id]; d.open = open; d.target = open ? 1 : 0; d.angle = d.target; d.collider.enabled = !open; d.locked = false; this.setDoorRot(d); }
    for (const fx of this.L.fixtures) fx.on = !!s.fixtures[fx.id];
    this.setPower(s.power, true);
    this.placeDroppedItem();
    this.L.flashlight.intensity = s.flags['flash'] ? 28 : 0;
    this.A.setTension(s.act - 1);
    this.L.bakeShadows();
    this.friends?.reset(); this.people?.reset(); this.lady?.reset(); this.girl?.reset(); this.omar?.reset(); this.den?.reset(); this.life?.reset(); this.squish?.reset();
  }

  save(slot: string) {
    const s = this.s; s.player = this.outing?.active ? { x: 13.7, z: 4.75, yaw: Math.PI } : { x: this.P.pos.x, z: this.P.pos.z, yaw: this.P.yaw }; // saved while out: you'll be home
    s.doors = Object.fromEntries(this.doors.map(d => [d.id, d.open]));
    s.fixtures = Object.fromEntries(this.L.fixtures.map(f => [f.id, f.on]));
    localStorage.setItem('tlt-' + slot, JSON.stringify(s));
    localStorage.setItem('tlt-' + slot + '-meta', JSON.stringify({ when: new Date().toLocaleString(), time: this.clockText(), act: s.act }));
  }
  static slotMeta(slot: string): { when: string; time: string; act: number } | null { try { return JSON.parse(localStorage.getItem('tlt-' + slot + '-meta') || 'null'); } catch { return null; } }
  load(slot: string) {
    const raw = localStorage.getItem('tlt-' + slot); if (!raw) return false;
    this.s = JSON.parse(raw); this.apply(); return true;
  }
  autosave() { if (!this.s.ended) this.save('auto'); }

  // ------------------------------------------------------------------ helpers
  has(item: string) { return this.s.items.includes(item); }
  hasClue(id: string) { return this.s.clues.includes(id); }
  /** The clock everywhere in the game is Cairo's real time. */
  clockText() { return cairoClock(); }
  advance(min: number) { this.s.time += min; }
  flag(f: string) { return !!this.s.flags[f]; }
  setFlag(f: string) { this.s.flags[f] = true; }

  addClue(id: string, silent = false) {
    if (this.hasClue(id)) return;
    this.s.clues.push(id);
    if (!silent) { this.A.chime(); this.ui.toast('New note on the evidence board: ' + this.clueTitle(id)); this.ui.teach('board'); }
    this.autosave();
  }
  clueTitle(id: string) {
    if (id === 'mirror') return 'Numbers in the steam';
    const c = CLUES.find(c => c.id === id); if (c) return c.title;
    const l = LINKS.find(l => l.result === id); return l ? l.title : id;
  }
  clueText(id: string) {
    if (id === 'mirror') return `Written in the steam, in a shaky old hand: ${this.s.code.split('').map(d => EAST[+d]).join('  ')}`;
    const c = CLUES.find(c => c.id === id); if (c) return c.text(this.s.thief);
    const l = LINKS.find(l => l.result === id); return l ? l.text(this.s.thief) : '';
  }
  give(item: string) { if (!this.has(item)) { this.s.items.push(item); this.A.chime(); this.ui.toast('Picked up: ' + ITEM_NAMES[item]); } }
  take(item: string) { this.s.items = this.s.items.filter(i => i !== item); }
  itemName(i: string) { return ITEM_NAMES[i] ?? i; }
  itemText(i: string) { return ITEM_TEXT[i] ?? ''; }
  itemBack(i: string) { return ITEM_BACK[i]; }

  setAct(n: number) {
    if (this.s.act >= n) return; this.s.act = n; this.A.setTension(n - 1);
    this.ui.actCard(n);
  }

  setPower(on: boolean, silent = false) {
    this.s.power = on; this.L.power = on; this.A.power = on;
    if (!on) { this.tvOn = false; this.L.tvOn = false; this.radioOn = false; }
    if (!silent) this.A.thud(this.f.breaker.pos, 0.5, 60);
  }

  // ------------------------------------------------------------------ per frame
  update(dt: number) {
    if (!this.s) return;
    this.s.playSeconds += dt;
    // door animation
    for (const d of this.doors) {
      if (Math.abs(d.angle - d.target) > 0.001) { d.angle += Math.sign(d.target - d.angle) * Math.min(Math.abs(d.target - d.angle), dt * 1.6); this.setDoorRot(d); if (Math.abs(d.angle - d.target) < 0.002) this.L.bakeShadows(); }
    }
    // fridge doors
    const fz = this.f.fridge;
    fz.freezer.rotation.y = THREE.MathUtils.lerp(fz.freezer.rotation.y, -Math.PI / 2 + (this.fridgeOpen.freezer ? 1.7 : 0), dt * 6);
    fz.main.rotation.y = THREE.MathUtils.lerp(fz.main.rotation.y, -Math.PI / 2 + (this.fridgeOpen.main ? 1.7 : 0), dt * 6);
    this.L.fridgeLight.position.copy(fz.light);
    this.L.fridgeLight.intensity = this.fridgeOpen.main && this.s.power ? 6 : 0;
    this.A.fridgeLevel = this.fridgeOpen.main || this.fridgeOpen.freezer ? 0.09 : 0.05;
    // breaker
    this.f.breaker.door.rotation.y = THREE.MathUtils.lerp(this.f.breaker.door.rotation.y, this.breakerOpen ? -1.9 : 0, dt * 6);
    this.f.breaker.lever.rotation.x = THREE.MathUtils.lerp(this.f.breaker.lever.rotation.x, this.s.power ? 0 : Math.PI * 0.6, dt * 8);
    // drawer
    const dg = this.f.drawer.group; const dOpen = this.flag('drawer-open') ? 0.3 : 0;
    dg.position.x = THREE.MathUtils.lerp(dg.position.x, this.f.drawer.pos.x + dOpen, dt * 5);
    // taps, steam
    for (const [id, on] of Object.entries(this.taps)) { const t = this.f.taps[id]; t.stream.visible = on; if (this.A.taps[id]) this.A.taps[id].gain.value = on ? 0.12 : 0; }
    const hot = this.taps['tap-bath1'] && this.s.heater && this.s.power;
    this.steam = THREE.MathUtils.clamp(this.steam + (hot ? dt / 8 : -dt / 25), 0, 1);
    this.f.mirrorSteam.mat.roughness = 0.02 + this.steam * 0.7; this.f.mirrorSteam.mat.metalness = 0.9 - this.steam * 0.6;
    this.f.mirrorSteam.writing.opacity = this.steam > 0.6 ? (this.steam - 0.6) * 2.2 : 0;
    if (this.steam > 0.85 && !this.hasClue('mirror')) { this.addClue('mirror'); this.ui.say('The steam clings to the mirror… except where a finger once wrote numbers. They glow through the fog.'); this.advance(4); }
    // TV / radio
    this.f.tv.screen.emissiveIntensity = this.tvOn && this.s.power ? 0.6 + Math.random() * 0.5 : 0;
    this.L.tvOn = this.tvOn;
    if (this.A.tv) this.A.tv.gain.value = this.tvOn && this.s.power ? 0.05 : 0;
    this.f.radio.dial.emissiveIntensity = this.radioOn && this.s.power ? 1.5 : 0;
    // clock hands
    const cairo = cairoClock().split(':').map(Number), cMin = (cairo[0] || 0) * 60 + (cairo[1] || 0) + new Date().getSeconds() / 60, sec = new Date().getSeconds();
    this.f.clock.second.rotation.z = -(Math.floor(sec) / 60) * Math.PI * 2;
    this.f.clock.minute.rotation.z = -((cMin % 60) / 60) * Math.PI * 2;
    this.f.clock.hour.rotation.z = -(((cMin / 60) % 12) / 12) * Math.PI * 2;
    // time drifts forward slowly while playing (1 game min per 45 s)
    if (!this.paused && !this.s.ended) { this.timeAcc += dt; if (this.timeAcc > 45) { this.timeAcc = 0; this.advance(1); } }
    this.timedEvents(dt);
    this.draftEvent();
    this.updateFocus();
    if (this.outing?.active) { this.outing.update(this.paused ? 0 : dt); this.combat?.update(this.paused ? 0 : dt); } // the whole family is out: the flat waits
    else { this.friends?.update(dt); this.people?.update(dt); this.lady?.update(dt); this.girl?.update(dt); this.omar?.update(dt); this.den?.update(dt); this.combat?.update(this.paused ? 0 : dt); this.life?.update(this.paused ? 0 : dt); this.squish?.update(this.paused ? 0 : dt); }
  }

  private setDoorRot(d: DoorObj) {
    const base = d.opening.axis === 'z' ? -Math.PI / 2 : 0;
    const ease = d.angle * d.angle * (3 - 2 * d.angle);
    d.pivot.rotation.y = base + d.swingSign * ease * 1.75;
  }

  private timedEvents(dt: number) {
    if (this.ringing) { this.ringTimer -= dt; if (this.ringTimer <= 0) this.ringing = null; }
  }

  /** The flat changes when you're not looking, for a reason you can find: the bathroom window's draft. */
  private draftEvent() {
    const bath = this.doors.find(d => d.id === 'door-bath1')!, gaming = this.doors.find(d => d.id === 'door-gaming')!;
    if (this.flag('draft-done') || !bath.open || !gaming.open || !gaming.pivot.visible) return;
    const gpos = new THREE.Vector3(19.8, 1.2, 5.3);
    const toDoor = gpos.clone().sub(this.camera.position); const dist = toDoor.length();
    const fwd = new THREE.Vector3(); this.camera.getWorldDirection(fwd);
    if (dist > 5 && fwd.dot(toDoor.normalize()) < 0.2) {
      this.setFlag('draft-done'); gaming.open = false; gaming.target = 0; gaming.collider.enabled = true;
      this.A.thud(gpos, 0.35, 120); this.A.click(gpos, 2000, 0.4);
    }
  }

  // ------------------------------------------------------------------ focus & interaction
  private updateFocus() {
    // mid-conversation: no "[E] Examine…" prompts under the chat box
    if (this.talk?.open) { this.focus = null; this.ui.prompt(''); return; }
    const ray = new THREE.Ray(); this.camera.getWorldPosition(ray.origin); this.camera.getWorldDirection(ray.direction);
    let best: Hotspot | null = null, bestD = 2.3; const hit = new THREE.Vector3();
    for (const h of this.hot) {
      if (ray.intersectBox(h.box, hit)) { const d = hit.distanceTo(ray.origin); if (d < bestD && !this.occluded(ray, d)) { best = h; bestD = d; } }
    }
    if (best && best.id === 'item-drop' && this.flag('drop-taken')) best = null;
    let fp = this.friends?.prompt() ?? null;
    const lp = this.lady?.prompt() ?? null; if (!fp) fp = lp;
    if (fp) best = null;
    this.focus = best;
    this.ui.prompt(fp ?? (best ? this.promptFor(best.id) : ''));
    if (best) this.ui.teach('interact');
  }
  occluded(ray: THREE.Ray, d: number) {
    for (let t = 0.15; t < d - 0.12; t += 0.08) {
      const x = ray.origin.x + ray.direction.x * t, z = ray.origin.z + ray.direction.z * t, y = ray.origin.y + ray.direction.y * t;
      if (y < 0.05 || y > 2.85) continue;
      for (const c of this.colliders) if (c.enabled !== false && c.id && (c.id === 'wall' || c.id.startsWith('door-')) && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ) return true;
    }
    return false;
  }

  promptFor(id: string): string {
    const name = (n: string, act = 'Examine') => `${act} · ${n}`;
    if (id === 'door-front' && this.outing) return 'Go out · with Mom, or take her car alone';
    if (id.startsWith('door-')) { const d = this.doors.find(x => x.id === id); return d ? name('door', d.open ? 'Close' : 'Open') : ''; }
    if (id.startsWith('sw-')) return name('light switch', 'Flip');
    if (id === 'sofra') return this.squish?.prompt() ?? '';
    if (id.startsWith('out-') || id.startsWith('gym-') || id.startsWith('city-') || id.startsWith('sz-') || id.startsWith('sd-')) return this.outing?.prompt(id) ?? '';
    if (id.startsWith('den-')) return this.den?.prompt(id) ?? '';
    const life = this.life?.prompt(id); if (life) return life;
    const m: Record<string, string> = {
      breaker: this.breakerOpen ? (this.s.power ? 'Switch off · main breaker' : 'Switch on · main breaker') : 'Open · breaker box',
      tv: this.tvOn ? 'Turn off · TV' : 'Turn on · TV', radio: this.radioOn ? 'Tune · radio' : 'Turn on · radio',
      'tap-kitchen': this.taps['tap-kitchen'] ? (this.has('ice-block') ? 'Hold the ice under the water' : 'Turn off · tap') : 'Run · kitchen tap',
      'tap-bath1': this.taps['tap-bath1'] ? 'Turn off · tap' : 'Run · basin tap',
      'heater-bath1': this.s.heater ? 'Switch off · water heater' : 'Switch on · water heater',
      fridge: this.fridgeOpen.main ? 'Close · fridge' : 'Open · fridge', freezer: this.fridgeOpen.freezer ? (this.flag('ice-taken') ? 'Close · freezer' : 'Take · ice block') : 'Open · freezer',
      phone: this.ringing ? 'Answer · phone' : 'Call · phone', intercom: 'Call · intercom (gate)',
      'door-front': this.has('old-key') ? 'Unlock · front door' : this.knockPending ? 'Talk · through the door' : 'Try · front door',
      'locked-drawer': this.flag('drawer-open') ? 'Examine · drawer' : 'Dial · padlock', 'china-cabinet': this.has('small-key') && !this.flag('cabinet-open') ? 'Unlock · cabinet drawer' : 'Examine · china cabinet',
      'item-drop': 'Pick up · something small', dishwasher: this.flag('knife-taken') ? 'Examine · dishwasher' : 'Open · dishwasher',
      'torn-wallpaper': this.has('knife') && this.hasClue('letter3') && !this.flag('old-key-taken') ? 'Pry · false floor' : 'Examine · torn wallpaper',
      runner: 'Examine · corridor runner', 'bed-master': this.lady?.bedPrompt() ?? 'Examine · bed', 'desk-study': this.girl?.deskPrompt() ?? 'Examine · desk', 'desk-gaming': this.omar?.deskPrompt() ?? 'Examine · desk', omar: this.omar?.prompt() ?? '',
    };
    return m[id] ?? name(id.replace(/-/g, ' ').replace(/\d/g, '').trim());
  }

  /** Run a hotspot's original (mystery) behaviour, skipping the everyday activities. */
  examine(h: Hotspot) { const f = this.focus; this.focus = h; this.skipLife = true; try { this.interact(); } finally { this.skipLife = false; this.focus = f; } }

  interact() {
    if (this.modal()) return;
    if (this.outing?.active) { if (!this.paused) this.outing.interact(this.focus?.id ?? ''); return; }
    if (!this.paused && !this.skipLife && (this.friends?.interact() || this.lady?.interact())) return;
    const h = this.focus;
    if (!h && !this.paused && this.life?.eat()) return;
    if (!h || this.paused) return;
    if (h.id === 'sofra') { this.squish?.start(); return; }
    if (h && h.id.startsWith('den-') && this.den?.interact(h.id)) return;
    if (!this.skipLife && this.life?.interact(h)) return;
    const id = h.id; const s = this.s;
    const desc = (k = id) => DESCRIPTIONS[k] ?? '';
    if (id === 'bed-master' && this.lady) return this.lady.poke();
    if (id === 'desk-study' && this.girl) return this.girl.bother();
    if ((id === 'desk-gaming' || id === 'omar') && this.omar) return this.omar.talk();
    if (id === 'door-front' && this.outing && !this.skipLife) return this.outing.offer(() => this.toggleDoor(id));
    if (id.startsWith('door-')) return this.toggleDoor(id);
    if (id.startsWith('sw-')) {
      const room = id.slice(3); const fx = this.L.fixtures.filter(f => f.room === room);
      const on = !fx.some(f => f.on); fx.forEach(f => (f.on = on)); this.A.click(h.box.getCenter(new THREE.Vector3()));
      if (!s.power) this.ui.say('Click. Nothing. The whole flat is dead.');
      return;
    }
    switch (id) {
      case 'breaker':
        if (!this.breakerOpen) { this.breakerOpen = true; this.A.creak(this.f.breaker.pos, 0.3); this.ui.say('The breakers sit in a neat row. The big red one is the main switch.'); return; }
        this.setPower(!s.power);
        this.ui.say(s.power ? 'Power back on. The fridge hums again.' : 'Click. The whole flat goes dark and silent.');
        return;
      case 'tv': this.tvOn = !this.tvOn && s.power; this.A.click(this.f.tv.pos); this.ui.say(this.tvOn ? 'Static. The satellite box has lost its signal again.' : s.power ? 'The screen goes dark.' : 'No power.'); return;
      case 'radio': return this.radio();
      case 'tap-kitchen': case 'tap-bath1': {
        if (id === 'tap-kitchen' && this.taps[id] && this.has('ice-block')) { this.take('ice-block'); this.give('small-key'); this.ui.say('The ice cracks under the water and a small brass key drops into the sink.'); this.advance(3); this.autosave(); return; }
        this.taps[id] = !this.taps[id]; this.A.click(this.f.taps[id].pos, 1200);
        if (id === 'tap-bath1' && this.taps[id] && !(s.heater && s.power)) this.ui.say('The water runs ice cold.');
        return; }
      case 'heater-bath1': s.heater = !s.heater; this.A.click(h.box.getCenter(new THREE.Vector3()), 1800); this.ui.say(s.heater ? (s.power ? 'The heater\'s red lamp glows. It ticks as it warms.' : 'The switch clicks, but the lamp stays dark.') : 'Heater off.'); return;
      case 'fridge': this.fridgeOpen.main = !this.fridgeOpen.main; this.A.click(this.f.fridge.pos.clone().setY(1), 900, 0.5); if (this.fridgeOpen.main) this.ui.say('Eggs, jars, half a watermelon, yesterday\'s molokhia. Normal fridge. Thank God.'); return;
      case 'freezer':
        if (!this.fridgeOpen.freezer) { this.fridgeOpen.freezer = true; this.A.click(this.f.fridge.pos.clone().setY(1.5), 900, 0.5); this.ui.say(this.flag('ice-taken') ? 'Frozen bread and chicken.' : 'Behind the frozen bread there\'s an odd block of ice, too clear to be from the ice tray. Something metal glints inside.'); return; }
        if (!this.flag('ice-taken')) { this.setFlag('ice-taken'); this.give('ice-block'); this.ui.inspect('ice-block'); return; }
        this.fridgeOpen.freezer = false; return;
      case 'phone': return this.ui.phone(this.ringing);
      case 'intercom': this.A.buzz(h.box.getCenter(new THREE.Vector3())); return this.ui.talk('saber', 'intercom');
      case 'door-front': return this.frontDoor();
      case 'china-cabinet':
        if (this.has('small-key') && !this.flag('cabinet-open')) {
          this.setFlag('cabinet-open'); this.take('small-key'); this.A.click(h.box.getCenter(new THREE.Vector3()), 2200);
          this.addClue('letter1', true); this.addClue('receipt', true); this.advance(4); this.setAct(2);
          this.ui.read('letter1'); this.ui.toast('Found: Letter 1 and a 1987 rent receipt.'); return;
        }
        return this.ui.say(desc() + (this.flag('cabinet-open') ? ' The drawer is empty now.' : ''));
      case 'locked-drawer':
        if (this.flag('drawer-open')) return this.ui.say('The drawer is open and empty except for a few watch screws.');
        return this.ui.keypad();
      case 'torn-wallpaper':
        if (!this.flag('cavity-seen')) { this.setFlag('cavity-seen'); this.addClue('cavity'); this.advance(3); this.ui.say('The patch I glued back last week has been ripped open. The hollow behind it is empty. Only a clean rectangle in the dust where the brass box sat. Someone took it tonight.'); this.ui.objective(); return; }
        if (this.has('knife') && this.hasClue('letter3') && !this.flag('old-key-taken')) { this.setFlag('old-key-taken'); this.give('old-key'); this.advance(4); this.setAct(4); this.ui.inspect('old-key'); this.ui.say('The knife lifts a thin false floor in the hollow. Underneath, wrapped in cloth: a heavy old key.'); return; }
        return this.ui.say(this.hasClue('letter3') ? 'The false floor needs a blade to lift.' : 'An empty hollow and a rectangle in the dust.');
      case 'range':
        if (!s.power) return this.ui.say('The range\'s little clock is dark without power.');
        this.addClue('oven-clock'); return this.ui.say('The range clock blinks 02:41: frozen at the moment the power died, now blinking back.');
      case 'console': this.addClue('smell'); return this.ui.say(this.clueText('smell'));
      case 'runner': {
        const corridorLights = this.L.fixtures.filter(f => f.room === 'corridor').some(f => f.on) && s.power;
        if (this.flag('flash') && !corridorLights) { this.addClue('prints'); return this.ui.say('Low flashlight beam, lights off: footprints rise out of the dust on the runner. ' + TELLS[s.thief].print); }
        return this.ui.say(corridorLights ? 'In the full light the runner just looks dusty.' : 'Too dark to see anything on the runner.');
      }
      case 'bin': this.addClue('cigarette'); return this.ui.say(this.clueText('cigarette'));
      case 'rolled-rug': this.addClue('rug-drag'); return this.ui.say(this.clueText('rug-drag'));
      case 'scooter': this.addClue('scooter'); return this.ui.say(this.clueText('scooter'));
      case 'dishwasher': if (!this.flag('knife-taken')) { this.setFlag('knife-taken'); this.give('knife'); return this.ui.say('Clean cutlery drying in the rack. I take a butter knife.'); } return this.ui.say(desc());
      case 'item-drop': this.setFlag('drop-taken'); this.give(TELLS[s.thief].item); this.dropMesh?.removeFromParent(); return this.ui.inspect(TELLS[s.thief].item);
      case 'mirror-bath1': return this.ui.say(this.hasClue('mirror') ? this.clueText('mirror') : desc());
      case 'bath-window': return this.ui.say(DESCRIPTIONS['bath-window'] + (this.flag('draft-done') ? ' That draft must be what pushed the gaming room door shut.' : ''));
      case 'clock': return this.ui.say(desc() + ' It reads ' + this.clockText() + '.');
      default: return this.ui.say(desc() || 'Nothing remarkable.');
    }
  }

  private toggleDoor(id: string) {
    const d = this.doors.find(x => x.id === id)!;
    if (this.locks[id] && !d.open) { this.A.rattle(d.pivot.position.clone().setY(1.1)); this.locks[id](); return; }
    this.swing(d);
  }
  private swing(d: DoorObj) {
    d.open = !d.open; d.target = d.open ? 1 : 0; d.collider.enabled = !d.open;
    const p = d.pivot.position.clone().setY(1.1);
    this.A.door(p, d.open);
  }

  private frontDoor() {
    const p = new THREE.Vector3(13.7, 1.1, 4);
    if (this.has('old-key')) { this.A.click(p, 1400, 0.6); this.A.creak(p, 1.2); return this.ui.finale(); }
    if (this.knockPending) { this.knockPending = false; return this.ui.talk('saber', 'door'); }
    this.A.rattle(p); this.ui.say(DESCRIPTIONS['door-front']);
    if (!this.flag('tried-door')) { this.setFlag('tried-door'); this.ui.objective(); }
  }

  private radio() {
    if (!this.s.power) return this.ui.say('The radio needs power.');
    this.radioOn = true; this.ui.radio();
  }
  radioTune(freq: number) {
    const d = Math.abs(freq - 98.7);
    if (this.A.radio) { this.A.radio.static.gain.value = 0.02 + Math.min(1, d / 3) * 0.12; this.A.radio.tone.gain.value = Math.max(0, 1 - d / 1.2) * 0.25; }
    return d;
  }
  radioOff() { this.radioOn = false; if (this.A.radio) { this.A.radio.static.gain.value = 0; this.A.radio.tone.gain.value = 0; } }
  radioSolved() {
    if (this.hasClue('letter3')) return;
    this.addClue('letter3', true); this.advance(5); this.setAct(3);
    this.ui.read('letter3'); this.ui.toast('A panel clicks open on the radio\'s back: Letter 3.');
  }
  tryCode(code: string) {
    if (code === this.s.code) {
      this.setFlag('drawer-open'); this.addClue('letter2', true); this.advance(4); this.A.click(this.f.drawer.pos, 2600, 0.6);
      this.ui.read('letter2'); this.ui.toast('The padlock springs open. Letter 2.'); return true;
    }
    this.A.rattle(this.f.drawer.pos); return false;
  }

  dropMesh?: THREE.Object3D;
  private placeDroppedItem() {
    this.dropMesh?.removeFromParent();
    this.hot = this.hot.filter(h => h.id !== 'item-drop');
    if (this.flag('drop-taken')) return;
    const a = this.f.anchors[this.s.itemAnchor]; if (!a) return;
    const pos = a.clone(); pos.y = this.s.itemAnchor === 'washer' ? 0.02 : 0.02;
    const mat = new THREE.MeshStandardMaterial({ color: this.s.thief === 'saber' ? '#d98a1a' : this.s.thief === 'nadia' ? '#7a7a8a' : '#f0f0e8', roughness: 0.4, emissive: '#151008' });
    const m = new THREE.Mesh(this.s.thief === 'saber' ? new THREE.SphereGeometry(0.02, 10, 8) : new THREE.BoxGeometry(0.07, 0.01, 0.04), mat);
    // floor near the anchor so it can be spotted with the flashlight
    m.position.set(pos.x + 0.25, 0.012, pos.z + 0.25); m.castShadow = true;
    (this.camera.parent as THREE.Scene).add(m);
    this.dropMesh = m;
    this.hot.push({ id: 'item-drop', box: new THREE.Box3().setFromCenterAndSize(m.position, new THREE.Vector3(0.3, 0.15, 0.3)) });
  }

  // ------------------------------------------------------------------ dialogue
  topicsFor(sp: Suspect) {
    return TOPICS.filter(t => !t.needs || this.links().includes(t.needs));
  }
  links() { return this.s.links.map(l => l.r); }
  ask(sp: Suspect, topicId: string): string {
    const s = this.s; const t = TOPICS.find(x => x.id === topicId)!;
    if ((s.sulk[sp] ?? 0) > s.time) return '"I don\'t want to talk to you right now."';
    const key = sp + ':' + topicId; const again = s.asked.includes(key); if (!again) s.asked.push(key);
    let reply = t.reply(s.thief, sp, { trust: s.trust[sp], cornered: s.cornered[sp], daughterKnown: this.links().includes('concl-daughter') });
    if (topicId === 'about') this.addClue('profile-' + sp);
    if (topicId === 'where' && sp === s.thief) this.addClue('slip');
    if (topicId === 'power' && sp === s.thief) s.cornered[sp] = true;
    if (t.trust && !again) s.trust[sp] += t.trust;
    if (topicId === 'daughter' && sp === 'nadia') this.setFlag('daughter-talked');
    if (again) reply = '(They sigh.) ' + reply;
    this.advance(1);
    return reply;
  }
  present(sp: Suspect, clue: string): string {
    const s = this.s, thief = s.thief;
    const pointing = ['prints', 'item', 'smell', 'slip', 'oven-clock', 'concl-power', 'concl-prints-' + sp, 'concl-item-' + sp, 'concl-smell-' + sp];
    this.advance(1);
    if (sp === thief && pointing.includes(clue) && (clue === 'item' || clue === 'slip' || this.supportFor(sp) >= 1)) {
      s.cornered[sp] = true;
      return ({ nadia: '"…Where did you find that?" A long pause. "Fine. I was in your flat. I only wanted what my father left."', saber: '"Ya beh… that\'s, that\'s from the stairs, anyone could…" His voice cracks. "I have debts. Bad ones."', karim: '"Okay, okay. I was there. I didn\'t break anything. Let\'s talk like adults, bro."' } as Record<Suspect, string>)[sp] + ' (Their story has changed.)';
    }
    if (sp !== thief && pointing.includes(clue)) { s.trust[sp] -= 1; return ({ nadia: '"You think that\'s mine? I\'m seventy-one years old, habibi."', saber: '"Not mine, ya beh. Wallahi. Ask the others."', karim: '"That\'s got nothing to do with me. Careful who you accuse."' } as Record<Suspect, string>)[sp]; }
    return '"I don\'t see what that has to do with me."';
  }
  bluff(sp: Suspect): string {
    const s = this.s; this.advance(1);
    if (sp === s.thief) {
      if (this.supportFor(sp) >= 1) { s.cornered[sp] = true; s.bluffs.ok++; return '"I saw you on the stairs at 2:40," I lie. Silence on the line. "…What do you want from me?" (The bluff worked. They\'re rattled.)'; }
      s.guarded = true; s.bluffs.fail++; s.sulk[sp] = s.time + 6; return '"I saw you on the stairs at 2:40," I lie. A laugh. "No, you didn\'t." Click. (Failed bluff: they\'ll be harder to crack now.)';
    }
    s.trust[sp] -= 2; s.bluffs.fail++; s.sulk[sp] = s.time + 6;
    return '"I saw you on the stairs at 2:40," I lie. "Then you need glasses. Don\'t call me again tonight." (Failed bluff: they won\'t talk for a while.)';
  }
  supportFor(sp: Suspect) {
    const L = this.links(); let n = 0;
    if (L.includes('concl-power') && this.s.thief === sp) n++;
    for (const k of ['prints', 'item', 'smell']) if (L.includes(`concl-${k}-${sp}`) && this.s.thief === sp) n++;
    if (this.s.cornered[sp] && this.s.thief === sp) n++;
    if (this.flag('daughter-talked') && sp !== 'nadia' && this.s.thief === sp) n++;
    return n;
  }

  // ------------------------------------------------------------------ evidence board
  link(a: string, b: string): { ok: boolean; title?: string; text?: string; theory?: boolean; msg?: string } {
    const def = LINKS.find(l => (l.a === a && l.b === b) || (l.a === b && l.b === a));
    if (!def) { return { ok: false, msg: 'Those two notes don\'t connect.' }; }
    if (this.links().includes(def.result)) return { ok: false, msg: 'Already linked.' };
    this.s.links.push({ a, b, r: def.result });
    if (!def.correct) this.s.wrongLinks++;
    this.A.chime(def.correct);
    this.autosave();
    return { ok: true, title: def.title, text: def.text(this.s.thief), theory: !def.correct };
  }

  // ------------------------------------------------------------------ hints & objectives
  stage(): number {
    const s = this;
    if (!s.s.power && !s.flag('power-restored')) return 0;
    if (!s.flag('cavity-seen')) return 1;
    if (!s.hasClue('letter1')) return 2;
    if (!s.hasClue('mirror')) return 3;
    if (!s.hasClue('letter2')) return 4;
    if (!s.hasClue('letter3')) return 5;
    if (!s.has('old-key')) return 6;
    return 7;
  }
  /** No case to solve: the HUD line is just Cairo's time and something to do. */
  objectiveText() { return `Cairo ${cairoClock()} · ${IDEAS[Math.floor(Date.now() / 90000) % IDEAS.length]}`; }
  hint(level: number) {
    const H = [IDEAS[(this.s.hints + level) % IDEAS.length], IDEAS[(this.s.hints + level + 3) % IDEAS.length], IDEAS[(this.s.hints + level + 6) % IDEAS.length]];
    this.s.hints++;
    return H[Math.min(2, level)];
  }

  // ------------------------------------------------------------------ endings
  accuse(sp: Suspect | null): string {
    const s = this.s;
    if (sp === null) s.ended = 'fajr';
    else if (sp !== s.thief) s.ended = 'wrong-door';
    else {
      const need = s.guarded ? 3 : 2;
      if (this.supportFor(sp) >= need) s.ended = this.links().includes('concl-daughter') ? (sp === 'nadia' ? 'daughter' : 'old-rent') : 'box-home';
      else s.ended = 'half-truth';
    }
    localStorage.removeItem('tlt-auto'); localStorage.removeItem('tlt-auto-meta');
    return s.ended;
  }
  summary() {
    const s = this.s;
    const core = ['cavity', 'breaker', 'oven-clock', 'prints', 'smell', 'item', 'slip', 'letter1', 'letter2', 'letter3', 'receipt', 'mirror', 'profile-nadia', 'profile-saber', 'profile-karim'];
    const found = core.filter(c => this.hasClue(c)), missed = core.filter(c => !this.hasClue(c));
    const herrings = ['cigarette', 'rug-drag', 'scooter'].filter(c => this.hasClue(c));
    const theories = s.links.filter(l => l.r.startsWith('theory')).map(l => this.clueTitle(l.r));
    const wrongMatches = s.links.filter(l => /concl-(prints|item|smell)-/.test(l.r) && !l.r.endsWith(s.thief)).map(l => this.clueTitle(l.r) + ' (' + l.r.split('-').pop() + ')');
    return { found: found.map(c => this.clueTitle(c)), missed: missed.map(c => this.clueTitle(c)), herrings: herrings.map(c => this.clueTitle(c)), theories, wrongMatches, thief: SUSPECTS[s.thief].name, support: this.supportFor(s.thief), hints: s.hints, bluffs: s.bluffs, time: this.clockText(), minutes: Math.round(s.playSeconds / 60) };
  }

  letterTitle(id: keyof typeof LETTERS) { return LETTERS[id].title; }
  letterText(id: keyof typeof LETTERS) { return LETTERS[id].text; }
  roomName() { return roomAt(this.P.pos.x, this.P.pos.z)?.name ?? ''; }
  toggleFlashlight() { this.s.flags['flash'] = !this.s.flags['flash']; this.L.flashlight.intensity = this.s.flags['flash'] ? 28 : 0; this.A.click(this.P.pos.clone().setY(1.3), 4000, 0.3); }
}
