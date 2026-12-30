// Your body: energy, calories in and out, activity, weight, and a shape that follows it.
// Everything you do burns energy: just being alive (a steady basal burn), walking, running, the gym, the scooter,
// working out at home. Eating refuels you by the calories in the meal (each dish's figure, or a typical figure for
// that food). Run low and the phone's Health app tells you to refuel; run out and your body burns fat, so you lose
// weight. Eat past full and the extra is stored as fat, so you gain weight. The weight shows: a belly, a wider
// waist and thicker arms and legs when you're heavier, a narrower frame when you're thinner, on the body you see
// when you look down and in the gym mirror.
// Game time is compressed so this plays out in a session: a full stomach lasts roughly 40 minutes of play and
// about 600 kcal of surplus or deficit moves your weight by 1 kg (in real life it's about 7,700).
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import { Lifter, RELAX } from './lifter';
import type { Phone } from './phone';

const KEY = 'tlt-body';
const CAP = 2000;            // a full tank, kcal
const BASAL = 0.75;          // kcal per second just being alive (compressed)
const WALK = 0.045, RUN = 0.07; // kcal per metre
const PER_KG = 600;          // kcal of surplus/deficit per kg (compressed)
const START_KG = 75, HEIGHT_M = 1.76;
/** How much faster the body runs than the clock: at rest BASAL is a real resting burn of about 1.25 kcal a minute. */
const BODY_TIME = 36;

interface Meal { name: string; kcal: number; at: number }
interface State {
  v: 1; fuel: number; kg: number; day: string;
  eaten: number; burned: number; active: number; metres: number;
  meals: Meal[]; trend: { at: number; kg: number }[];
  /** notification switches, so each alert fires once per dip */
  warned: { hungry: boolean; low: boolean; empty: boolean; full: boolean };
  noteKg: number; milestone: number; shape: number;
}

/** Typical calories for food that doesn't list its own (published nutrition figures, rounded). */
const KCAL: Record<string, number> = {
  // McDonald's (Egypt menu, approx.)
  'Big Mac': 550, 'Big Tasty': 840, 'McChicken': 400, 'Cheeseburger': 300, 'McNuggets (6)': 260, 'Large Fries': 490, 'Happy Meal': 475,
  'McFlurry Oreo': 340, 'Apple Pie': 230, 'Large Coke': 290,
  // the sports-club kiosks
  'Grilled corn': 150, 'Salty popcorn': 380, 'Caramel popcorn': 480, 'Mango juice': 180, 'Sugar-cane juice': 240, 'Strawberry juice': 150,
  'Chocolate cone': 260, 'Strawberry cone': 240, 'Mango cone': 240,
  // home food (a portion)
  bread: 250, cheese: 200, eggs: 210, tomato: 45, watermelon: 85, juice: 180, molokhia: 250, hotMolokhia: 450, sandwich: 420, friedEggs: 280,
  tea: 60, popcorn: 380, fries: 450, salad: 120,
};
export function kcalOf(name: string, fallback = 250) { return KCAL[name] ?? fallback; }

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const fresh = (): State => ({ v: 1, fuel: CAP * 0.7, kg: START_KG, day: today(), eaten: 0, burned: 0, active: 0, metres: 0, meals: [], trend: [{ at: Date.now(), kg: START_KG }], warned: { hungry: false, low: false, empty: false, full: false }, noteKg: START_KG, milestone: 0, shape: 0 });

export class Body {
  s: State;
  /** The body you see when you look down (first person). */
  private self = new Lifter({ skin: '#c98a5c', hair: 'fade', beard: 'stubble', top: 'tee', topColor: '#2a2a2e', shorts: '#101012' });
  get selfRoot() { return this.self.root; }
  private lastDist = 0; private saveT = 0; private extra = 0; private recent: number[] = []; private recentT = 0;
  private hud: HTMLElement; private toastK = 0; private toastFrom = -1; private toastT = 0;

  constructor(scene: THREE.Scene, private g: Game, private P: Player) {
    this.s = this.load();
    this.self.firstPerson(); this.self.root.visible = false; scene.add(this.self.root);
    this.hud = document.createElement('div'); this.hud.className = 'bodyhud hidden';
    this.hud.innerHTML = '<i class="bh-bar"><u></u></i><span class="bh-t"></span>';
    document.getElementById('ui')?.append(this.hud) ?? document.body.append(this.hud);
    this.lastDist = P.distance;
  }

  private load(): State {
    try { const s = JSON.parse(localStorage.getItem(KEY) || 'null') as State | null; if (s && s.v === 1 && Number.isFinite(s.kg)) return { ...fresh(), ...s, warned: { ...fresh().warned, ...s.warned } }; } catch { /* a fresh body */ }
    return fresh();
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* storage full */ } }
  /** New game: back to the starting body. */
  reset() { this.s = fresh(); this.lastDist = this.P.distance; this.save(); }

  // ------------------------------------------------------------------------------------------- numbers
  get energy() { return Math.round(this.s.fuel / CAP * 100); }
  get bmi() { return this.s.kg / (HEIGHT_M * HEIGHT_M); }
  /** -1 skinny … 0 as you started … 1 very overweight */
  get fat() { const d = this.s.kg - START_KG; return THREE.MathUtils.clamp(d >= 0 ? d / 20 : d / 14, -1, 1); }
  get shapeText() { const b = this.bmi; return b < 18.5 ? 'Underweight' : b < 25 ? 'Healthy weight' : b < 30 ? 'Overweight' : 'Obese'; }
  /** kcal per minute over the last minute or so, for the activity level */
  get rate() { return this.recent.length ? this.recent.reduce((a, b) => a + b, 0) / this.recent.length * 60 : BASAL * 60; }
  get level() { const r = this.rate - BASAL * 60; return r < 3 ? 'Resting' : r < 8 ? 'Light activity' : r < 20 ? 'Active' : 'Very active'; }

  // ------------------------------------------------------------------------------------------- in and out
  /** You ate something: refuel by its calories. Past full, the extra becomes weight. */
  eat(kcal: number, name: string) {
    if (!(kcal > 0)) return;
    this.rollDay();
    const s = this.s, before = this.energy;
    s.fuel += kcal; s.eaten += kcal;
    const last = s.meals[0];
    if (last && last.name === name && Date.now() - last.at < 10 * 60000) { last.kcal += kcal; last.at = Date.now(); } else { s.meals.unshift({ name, kcal, at: Date.now() }); s.meals.length = Math.min(s.meals.length, 12); }
    if (s.fuel > CAP) { const extra = s.fuel - CAP; s.fuel = CAP; this.changeKg(extra / PER_KG); }
    if (s.fuel > CAP * 0.35) s.warned.hungry = s.warned.low = s.warned.empty = false;
    this.toastK += kcal; if (this.toastFrom < 0) this.toastFrom = before;
    clearTimeout(this.toastT); this.toastT = window.setTimeout(() => { this.g.ui.toast(`🍽️ +${Math.round(this.toastK)} kcal · energy ${this.toastFrom}% → ${this.energy}%`); this.toastK = 0; this.toastFrom = -1; }, 1400);
    if (this.energy >= 90 && !s.warned.full) { s.warned.full = true; this.note('You\'re full', `Energy ${this.energy}%. Anything more you eat now gets stored as fat: you'll gain weight.`); }
    this.save();
  }
  /** Burned some energy doing something (a gym set, a workout, a fight…). */
  burn(kcal: number) { this.extra += kcal; }

  private spend(kcal: number) {
    const s = this.s; s.fuel -= kcal; s.burned += kcal;
    if (s.fuel < 0) { const short = -s.fuel; s.fuel = 0; this.changeKg(-short / PER_KG); }
    if (s.fuel < CAP * 0.8) s.warned.full = false;
  }
  private changeKg(d: number) {
    const s = this.s; s.kg = THREE.MathUtils.clamp(s.kg + d, 48, 140);
    const moved = s.kg - s.noteKg;
    if (Math.abs(moved) >= 0.4) {
      s.noteKg = s.kg;
      if (moved > 0) this.note('Weight gain', `+${moved.toFixed(1)} kg · now ${s.kg.toFixed(1)} kg. You ate more than your body burned, so the extra went on as fat.`);
      else this.note('Weight loss', `${moved.toFixed(1)} kg · now ${s.kg.toFixed(1)} kg. You're burning more than you eat. Eat something to stop losing weight.`);
      const last = s.trend[s.trend.length - 1]; if (!last || Date.now() - last.at > 60000) s.trend.push({ at: Date.now(), kg: +s.kg.toFixed(1) }); else last.kg = +s.kg.toFixed(1);
      if (s.trend.length > 40) s.trend.splice(0, s.trend.length - 40);
    }
    const shape = Math.round(this.fat * 4) / 4; // every quarter step of the build
    if (shape !== s.shape) {
      const up = shape > s.shape; s.shape = shape;
      if (shape !== 0) this.note('Your body is changing', up ? (shape > 0 ? `You're visibly heavier now (${s.kg.toFixed(1)} kg): a belly, a thicker waist. ${this.shapeText}.` : `You're filling back out (${s.kg.toFixed(1)} kg).`) : (shape < 0 ? `You're visibly thinner now (${s.kg.toFixed(1)} kg). ${this.shapeText}.` : `You're slimming down (${s.kg.toFixed(1)} kg).`));
      else this.note('Your body is changing', `Back to your usual build (${s.kg.toFixed(1)} kg).`);
    }
  }
  private rollDay() {
    const d = today(); if (this.s.day === d) return;
    this.s.day = d; this.s.eaten = 0; this.s.burned = 0; this.s.active = 0; this.s.metres = 0; this.s.milestone = 0;
  }
  private note(title: string, text: string) {
    const ph: Phone | undefined = this.g.phone;
    if (ph) ph.notify(title, text, () => ph.openApp('health'), 'health'); else this.g.ui.toast(`${title}: ${text}`);
  }

  // ------------------------------------------------------------------------------------------- every frame
  update(dt: number) {
    const P = this.P, g = this.g, s = this.s;
    const playing = g.ui.inGame && !g.paused && !g.ui.open;
    this.updateSelf(dt, playing);
    const gm = g.outing?.gymMe; if (gm) gm.fat = this.fat;
    if (!playing) { this.lastDist = P.distance; this.hud.classList.add('hidden'); return; }
    this.rollDay();
    // movement: what you walked or ran since last frame (drives and rides don't count as walking)
    const dd = Math.max(0, Math.min(5, P.distance - this.lastDist)); this.lastDist = P.distance;
    const onFoot = !P.frozen && P.eyeOverride === null;
    const move = onFoot ? dd * (P.running ? RUN : WALK) : 0;
    const act = this.extra + move; this.extra = 0;
    const k = BASAL * dt + act;
    this.spend(k); s.active += act; s.metres += onFoot ? dd : 0;
    this.recentT += dt; this.recent.push(k / Math.max(dt, 1e-3)); if (this.recent.length > 90) this.recent.shift();
    // alerts
    const e = s.fuel / CAP;
    if (e < 0.35 && !s.warned.hungry) { s.warned.hungry = true; this.note('Time to refuel', `Energy ${this.energy}% · you're getting hungry. Eat something: the fridge, a delivery, a restaurant. If you don't, you'll start losing weight.`); }
    if (e < 0.15 && !s.warned.low) { s.warned.low = true; this.note('Running low on energy', `Energy ${this.energy}% · you're very hungry and can barely sprint. Eat now, or your body starts burning fat and you lose weight.`); }
    if (e <= 0 && !s.warned.empty) { s.warned.empty = true; this.note('Out of energy', 'You\'re running on empty: no sprinting, and every minute without food burns fat. You\'re losing weight. Go eat anything.'); }
    const steps = [150, 300, 600, 1000, 1500];
    const m = steps.findIndex(x => s.active < x); const reached = m < 0 ? steps.length : m;
    if (reached > s.milestone) { s.milestone = reached; this.note('Activity', `${steps[reached - 1]} active kcal burned today (${Math.round(s.burned)} kcal in total). Activity level: ${this.level}.`); }
    // what it does to you
    P.canRun = s.fuel > CAP * 0.03;
    P.speedMul = 1 - Math.max(0, this.fat) * 0.18 - (s.fuel <= 0 ? 0.1 : 0);
    this.drawHud();
    this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 5; this.save(); }
  }

  private drawHud() {
    const e = this.energy; this.hud.classList.remove('hidden'); this.hud.classList.toggle('touch', this.g.ui.touchMode);
    const bar = this.hud.querySelector<HTMLElement>('.bh-bar u')!; bar.style.width = e + '%';
    this.hud.classList.toggle('low', e < 35); this.hud.classList.toggle('empty', e < 15);
    this.hud.querySelector('.bh-t')!.textContent = `⚡ ${e}%  ·  🔥 ${Math.round(this.s.burned)} kcal  ·  ${this.s.kg.toFixed(1)} kg`;
  }

  /** The body under you: shown when you're on your feet in first person (hidden when sitting, driving, crouching, in the gym which has its own). */
  private updateSelf(dt: number, playing: boolean) {
    const P = this.P, o = this.g.outing, me = this.self;
    const show = playing && P.eyeOverride === null && !P.frozen && !P.crouch && !(o?.active && (o.inGym || o.busy));
    me.root.visible = show; if (!show) return;
    const yaw = P.yaw, fw = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    // the eyes sit at the front of the head: the body is a little behind them, so looking down shows the chest and belly
    me.root.position.copy(P.pos).addScaledVector(fw, -0.23); me.root.position.y = P.pos.y + (P.lift ?? 0) - 0.04;
    me.root.rotation.set(0, yaw + Math.PI, 0); me.root.scale.setScalar(P.height / 1.67);
    me.fat = this.fat;
    const sp = Math.min(1, P.vel.length() / 2), sw = Math.sin(P.bobT) * 0.55 * sp;
    me.target = { ...RELAX, sh: [sw * 0.7, 0, -0.14], shL: [-sw * 0.7, 0, 0.14], hip: [-sw, sw], knee: [Math.max(0, sw) * 0.9, Math.max(0, -sw) * 0.9] };
    me.update(dt, 14);
  }
}

// ----------------------------------------------------------------------------------------- the phone's Health app
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]!));
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
export function healthScreen(ph: Phone) {
  const b = ph.g.body; if (!b) { ph.page('Health', '<p class="empty">Health data isn\'t available.</p>', { noBack: true }); return; }
  const s = b.s, e = b.energy, R = 44, C = 2 * Math.PI * R;
  const ring = (pct: number, col: string) => `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${col}" stroke-opacity=".22" stroke-width="10"/><circle cx="50" cy="50" r="${R}" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.max(0, Math.min(1, pct)))}" transform="rotate(-90 50 50)"/>`;
  const status = e < 15 ? 'Out of energy: eat now' : e < 35 ? 'Hungry: time to refuel' : e >= 90 ? 'Full: more food = weight gain' : 'Fuelled';
  const d = s.kg - START_KG;
  const trend = s.trend.slice(-12), lo = Math.min(...trend.map(t => t.kg), s.kg) - 0.5, hi = Math.max(...trend.map(t => t.kg), s.kg) + 0.5;
  const pts = [...trend.map(t => t.kg), s.kg].map((kg, i, a) => `${(i / Math.max(1, a.length - 1)) * 100},${36 - ((kg - lo) / (hi - lo)) * 32}`).join(' ');
  ph.page('Health', `<div class="hl">
    <div class="hlcard hlsum"><svg viewBox="0 0 100 100" class="hlring">${ring(e / 100, e < 15 ? '#ef4444' : e < 35 ? '#f59e0b' : '#22c55e')}<text x="50" y="47" text-anchor="middle" class="hlbig">${e}%</text><text x="50" y="62" text-anchor="middle" class="hlsm">energy</text></svg>
      <div><b>${esc(status)}</b><small>Activity: ${esc(b.level)} · ${(b.rate / BODY_TIME).toFixed(1)} kcal/min</small></div></div>
    <div class="hlgrid">
      <div class="hlcard"><small>Eaten today</small><b>${Math.round(s.eaten)}<i> kcal</i></b></div>
      <div class="hlcard"><small>Burned today</small><b>${Math.round(s.burned)}<i> kcal</i></b></div>
      <div class="hlcard"><small>Active calories</small><b>${Math.round(s.active)}<i> kcal</i></b></div>
      <div class="hlcard"><small>Walked</small><b>${(s.metres / 1000).toFixed(2)}<i> km</i></b><small>${Math.round(s.metres / 0.75).toLocaleString()} steps</small></div>
    </div>
    <div class="hlcard"><div class="hlrow"><span><small>Weight</small><b>${s.kg.toFixed(1)}<i> kg</i></b></span><span class="hlr"><small>${d >= 0 ? '+' : ''}${d.toFixed(1)} kg since you started</small><small>BMI ${b.bmi.toFixed(1)} · ${esc(b.shapeText)}</small></span></div>
      <svg viewBox="0 0 100 38" preserveAspectRatio="none" class="hltrend"><polyline points="${pts}" fill="none" stroke="#a855f7" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg></div>
    <p class="setlab">MEALS</p>
    <div class="hlcard">${s.meals.length ? s.meals.map(m => `<div class="hlrow"><span>${esc(m.name)}</span><span class="hlr"><b>${Math.round(m.kcal)} kcal</b><small>${ago(m.at)}</small></span></div>`).join('') : '<p class="empty">Nothing yet. Eat something to refuel.</p>'}</div>
    <p class="setnote">How it works: moving burns energy (running more than walking, the gym most), and food refuels you by its calories. Run out and your body burns fat, so you lose weight. Eat past full and the extra is stored, so you gain weight. Your body shows it. Your body runs on game time, about ${BODY_TIME}× faster than the clock, so a full stomach lasts about 45 minutes of play.</p>
  </div>`, { noBack: true, cls: 'healthpg' });
}
