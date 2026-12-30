// Talk to anyone: look at a person and press Enter (or T), type what you want to say, and they think it over and
// answer out loud in their own voice, written by the chat AI (ai.ts) from who they are (personas.ts), where you are
// and what you've said to each other before. People standing together join in: the family on the sofa, the bros at
// the table, the gym crew. Without the AI they answer with written lines that still follow what you said.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { speak } from './people';
import { AI, tidy, speakable, type Turn } from './ai';
import { PERSONAS, streetPersona, personaFor, systemFor, primed, writtenReply, type Persona, type Talker } from './personas';
import { cairoClock } from './sky';

export type { Talker };
interface Line { who: string; text: string }

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const PLACE: Record<string, string> = {
  street: 'the street outside your building in Cairo', city: 'a busy Cairo street at night', club: 'a floodlit sports club with a scooter track', mcd: 'a McDonald\'s drive-thru, in the car',
  drive: 'the car, driving across Cairo', stairs: 'the building stairs', gym: 'APEX, a luxury gym', sizzler: 'a table at Sizzler, a five-star steakhouse', seoudi: 'Seoudi Market, a big supermarket', home: 'home',
};
const MEM_KEY = 'tlt-talk';

export class Talk {
  open = false;
  private el: HTMLElement; private logEl: HTMLElement; private input: HTMLInputElement; private thinkEl: HTMLElement; private headEl: HTMLElement; private aiEl: HTMLElement;
  private hint: HTMLElement;
  private who: Talker | null = null; private members: Talker[] = [];
  private focus: Talker | null = null; private scanT = 0;
  private busy = false; private gen = 0;
  private mem: Record<string, Line[]> = {};
  private unwatch: (() => void) | null = null;

  constructor(private g: Game, private P: Player, private A: Audio) {
    try { this.mem = JSON.parse(localStorage.getItem(MEM_KEY) || '{}'); } catch { this.mem = {}; }
    this.hint = document.createElement('div'); this.hint.className = 'talkhint'; document.body.append(this.hint);
    this.el = document.createElement('div'); this.el.className = 'talkbox hidden';
    this.el.innerHTML = `<div class="tb-head"><b></b><span class="tb-x"><kbd>Esc</kbd> done</span></div><div class="tb-log"></div>
      <div class="tb-think hidden"><span class="typing"><i></i><i></i><i></i></span><span class="tb-tt"></span></div>
      <form class="tb-row"><input maxlength="220" autocomplete="off" spellcheck="true" enterkeyhint="send"><button type="submit">Say</button></form><div class="tb-ai"></div>`;
    document.body.append(this.el);
    this.headEl = this.el.querySelector('.tb-head b')!; this.logEl = this.el.querySelector('.tb-log')!; this.thinkEl = this.el.querySelector('.tb-think')!;
    this.input = this.el.querySelector('input')!; this.aiEl = this.el.querySelector('.tb-ai')!;
    this.el.querySelector('form')!.addEventListener('submit', e => { e.preventDefault(); this.send(); });
    this.el.querySelector('.tb-x')!.addEventListener('click', () => this.close());
    this.el.addEventListener('pointerdown', e => e.stopPropagation());
    this.input.addEventListener('keydown', e => {
      e.stopPropagation(); // typing never reaches the game's keys
      if (e.key === 'Escape') { e.preventDefault(); this.close(); }
      else if (e.key === 'Enter' && !this.input.value.trim()) { e.preventDefault(); this.close(true); }
    });
    addEventListener('keydown', e => {
      if (this.open || e.repeat) return;
      const t = e.target as HTMLElement | null; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      const key = e.code === 'Enter' || e.code === 'NumpadEnter' || (e.code === 'KeyT' && !this.g.outing?.inGym);
      if (!key || !this.canTalk()) return;
      const f = this.focus ?? this.scan(); if (!f) return;
      e.preventDefault(); e.stopImmediatePropagation(); this.start(f);
    });
    // the AI starts loading in the background once the page is up, so the first answer doesn't wait for it
    setTimeout(() => { if (AI.on) void AI.load(); }, 4000);
  }

  private canTalk() { const g = this.g; return g.ui.inGame && !g.ui.open && !g.paused && !g.modal() && !g.phone?.open && !g.ui.choosing && !g.outing?.busy && !g.friends?.carrying; }

  // ------------------------------------------------------------------------------------------- who's around
  /** Everyone you could talk to right now. */
  people(): Talker[] {
    const g = this.g, out: Talker[] = [], seen = new Set<string>();
    // 1) people you can bump into (the flat, the street): the same list the slipper uses
    for (const t of g.combat?.all() ?? []) {
      const id = t.id; let p: Persona | null = null, doing: string | undefined, hold: (() => void) | undefined, group: string | undefined;
      if (id === 'lady') { p = PERSONAS.mom; doing = g.lady?.doingText(); hold = () => g.lady?.hold(); }
      else if (id === 'girl') { p = PERSONAS.karma; doing = 'painting at your desk in the study'; }
      else if (id === 'omar') { p = PERSONAS.omar; doing = 'studying at your desk in the gaming room, shirtless'; }
      else if (id === 'man') { p = PERSONAS.dad; doing = g.people?.doingText(); }
      else if (id === 'talabat') { p = PERSONAS.talabat; doing = 'delivering an order to the flat'; }
      else if (id === '4seeds') { p = PERSONAS.seeds; doing = 'delivering an order to the flat'; }
      else if (id === 'cook') { p = PERSONAS.cook; doing = 'cooking in the kitchen'; }
      else if (id.startsWith('folk-')) { const f = g.outing?.folkInfo(id); if (f) { p = streetPersona(f.seed, f.pitch); doing = f.doing; } }
      if (!p || seen.has(id)) continue; seen.add(id);
      out.push({ id, persona: p, pos: () => t.center(), doing, hold, group });
    }
    // 2) people that are hotspots ("Talk · Mom", "Pet · the kitty"): the sofa, the gym, the table, the market, out with Mom
    for (const h of g.hot) {
      if (seen.has(h.id) || h.box.isEmpty()) continue;
      const pr = g.promptFor(h.id); const m = /^(Talk|Poke|Pet|Bother) · (.+?)(?: \((.+)\))?$/.exec(pr); if (!m) continue;
      const p = personaFor(m[2]); if (!p) continue;
      const hc = h.box.getCenter(new THREE.Vector3());
      if (out.some(o => o.persona.key === p.key && o.pos().distanceTo(hc) < 2.5)) continue; // the same person as above (Omar at his desk)
      const group = h.id.startsWith('den-') ? 'den' : h.id.startsWith('gym-') ? 'gym' : h.id.startsWith('sz-') ? 'sz' : h.id.startsWith('sd-') ? 'sd' : h.id.startsWith('out-') ? 'out' : undefined;
      const c = new THREE.Vector3(); seen.add(h.id);
      out.push({ id: h.id, persona: p, pos: () => h.box.getCenter(c), doing: m[3] ? m[3] : group === 'den' ? 'watching TV on the sofa' : undefined, group });
    }
    // 3) people modules list themselves (the club crowd, staff)
    for (const t of g.outing?.talkers() ?? []) if (!seen.has(t.id)) { seen.add(t.id); out.push(t); }
    return out;
  }

  /** The person under the crosshair, close enough to talk to. */
  private scan(): Talker | null {
    const cam = this.P.camera, ray = new THREE.Ray(); cam.getWorldPosition(ray.origin); cam.getWorldDirection(ray.direction);
    let best: Talker | null = null, bestS = Infinity;
    for (const t of this.people()) {
      const c = t.pos(), d = c.distanceTo(ray.origin);
      if (d > 3.6 || c.clone().sub(ray.origin).dot(ray.direction) <= 0) continue;
      const off = ray.distanceToPoint(c); if (off > Math.max(0.55, d * 0.26)) continue;
      if (this.g.occluded(ray, Math.max(0.1, d - 0.5))) continue;
      const s = off + d * 0.15; if (s < bestS) { best = t; bestS = s; }
    }
    return best;
  }

  // ------------------------------------------------------------------------------------------- the conversation
  private start(t: Talker) {
    this.who = t; this.open = true; this.busy = false; this.gen++;
    this.members = [t, ...(t.group ? this.people().filter(o => o.id !== t.id && o.group === t.group && o.pos().distanceTo(this.P.pos) < 4.5) : [])];
    this.P.enabled = false; if (document.pointerLockElement) document.exitPointerLock();
    this.g.ui.prompt(''); this.hint.classList.remove('on');
    const names = this.members.map(m => m.persona.name);
    this.headEl.textContent = names.length > 1 ? `${names[0]} & ${names.slice(1).join(', ')}` : names[0];
    this.input.placeholder = t.persona.cat ? 'Say something to the kitty…' : `Say something to ${t.persona.name.replace(/^The /, 'the ')}…`;
    this.renderLog(); this.el.classList.remove('hidden'); this.thinkEl.classList.add('hidden');
    this.unwatch?.(); this.unwatch = AI.watch(() => this.renderAI()); this.renderAI();
    setTimeout(() => this.input.focus(), 30);
    if (AI.on) void AI.load();
  }
  close(relock = false) {
    if (!this.open) return;
    this.open = false; this.gen++; this.busy = false; this.who = null; this.members = [];
    this.el.classList.add('hidden'); this.input.blur(); this.input.value = '';
    this.unwatch?.(); this.unwatch = null;
    this.P.enabled = true;
    if (this.g.ui.inGame && !this.g.ui.open && !this.g.ui.touchMode && (relock || document.hasFocus())) {
      this.g.ui.onLock();
      // Esc doesn't count as a click for the browser, so it may refuse to grab the mouse again: say how
      setTimeout(() => { if (!document.pointerLockElement && this.g.ui.inGame && !this.g.ui.open && !this.g.modal() && !this.g.phone?.open) this.g.ui.toast('Click to look around again.'); }, 400);
    }
  }

  private memKey(t: Talker) { return t.persona.key === 'street' || t.persona.key === 'kid' || t.persona.key === 'vendor' ? t.id : t.persona.key; }
  private log(): Line[] { const t = this.who; if (!t) return []; return (this.mem[this.memKey(t)] ??= []); }
  private remember(line: Line) {
    for (const m of this.members) { const k = this.memKey(m); const L = (this.mem[k] ??= []); L.push(line); if (L.length > 14) L.splice(0, L.length - 14); }
    const keys = Object.keys(this.mem); if (keys.length > 60) for (const k of keys.slice(0, keys.length - 60)) delete this.mem[k];
    try { localStorage.setItem(MEM_KEY, JSON.stringify(this.mem)); } catch { /* storage full: the talk still works */ }
  }
  private renderLog() {
    const L = this.log().slice(-6);
    this.logEl.innerHTML = L.length ? L.map(l => `<div class="${l.who === 'you' ? 'me' : 'them'}">${l.who === 'you' ? '' : `<b>${esc(this.short(l.who))}</b> `}${esc(l.text)}</div>`).join('') : `<div class="tb-empty">Type anything. They'll answer in their own words.</div>`;
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }
  private short(name: string) { return name.replace(/^The /, ''); }
  private renderAI() {
    const s = AI.state;
    this.aiEl.textContent = s === 'ready' ? 'AI: on · running on this PC' : s === 'loading' ? `AI: waking up · ${Math.round(AI.progress * 100)}%` : s === 'idle' ? 'AI: starting…'
      : s === 'off' ? 'AI: off (Phone · Settings) · written answers' : s === 'unsupported' ? 'AI: can\'t run in this browser · written answers' : 'AI: stopped · written answers';
    if (this.busy && this.who) this.thinkEl.querySelector('.tb-tt')!.textContent = `${this.short(this.who.persona.name)} is thinking${AI.state === 'loading' ? ` (the AI is waking up: ${Math.round(AI.progress * 100)}%)` : '…'}`;
  }

  private send() {
    const text = this.input.value.trim().slice(0, 220); if (!text || !this.who) return;
    if (this.busy) return; // one thing at a time: wait for the answer
    this.input.value = '';
    this.remember({ who: 'you', text }); this.renderLog();
    // in a group, whoever you name answers first
    const low = text.toLowerCase();
    const named = this.members.find(m => { const n = m.persona.name.toLowerCase().replace(/^the /, ''); return low.includes(n.split(' ')[0]) && n.split(' ')[0].length > 2; });
    const first = named ?? this.who;
    void this.answer(first, text, true);
  }

  private async answer(t: Talker, said: string, mainReply: boolean) {
    const my = this.gen; this.busy = true;
    this.thinkEl.classList.remove('hidden'); this.renderAI();
    this.thinkEl.querySelector('.tb-tt')!.textContent = `${this.short(t.persona.name)} is thinking…`;
    const started = performance.now();
    let reply: string | null = null;
    if (AI.usable) {
      const ask = { system: this.system(t), turns: primed(t.persona, 'face', this.turns(t)), kind: 'talk' as const, maxTokens: t.persona.cat ? 10 : 52 };
      const timeout = new Promise<null>(r => setTimeout(() => r(null), AI.ready ? 20000 : 90000));
      reply = tidy(await Promise.race([AI.reply(ask), timeout]), t.persona.name);
      if (!reply && AI.ready && this.gen === my) reply = tidy(await Promise.race([AI.reply({ ...ask, temperature: 0.6 }), new Promise<null>(r => setTimeout(() => r(null), 15000))]), t.persona.name);
    }
    if (this.gen !== my) return;
    if (!reply) { reply = writtenReply(t.persona, said); const wait = 700 + Math.random() * 900 - (performance.now() - started); if (wait > 0) await new Promise(r => setTimeout(r, wait)); if (this.gen !== my) return; }
    this.thinkEl.classList.add('hidden'); this.busy = false;
    this.remember({ who: t.persona.name, text: reply }); this.renderLog();
    this.say(t, reply);
    // somebody else in the group might chip in
    if (mainReply) {
      const others = this.members.filter(m => m.id !== t.id && !m.persona.cat);
      if (others.length && Math.random() < 0.5) {
        const o = others[Math.floor(Math.random() * others.length)];
        setTimeout(() => { if (this.gen === my && this.open && !this.busy) void this.answer(o, reply!, false); }, 1600 + reply.length * 40);
      }
    }
  }

  private say(t: Talker, text: string) {
    const p = t.persona;
    this.g.ui.say(`${p.name}: "${text}"`);
    if (p.cat) { this.A.meow(t.pos().clone()); return; }
    const s = speakable(text); if (s) speak(s, { who: p.voice, lang: 'en', pitch: p.pitch, rate: 1.02, volume: 0.9 });
  }

  private place() { const st = this.g.outing?.active ? this.g.outing.stage ?? 'home' : 'home'; return st === 'home' ? 'home, in the family flat in Cairo' : PLACE[st] ?? 'Cairo'; }
  private system(t: Talker) {
    const others = this.members.filter(m => m.id !== t.id).map(m => m.persona.name);
    return systemFor(t.persona, { place: this.place(), time: cairoClock(), doing: t.doing, how: 'face', others });
  }
  /** The conversation so far, from this person's side: what they said is theirs, everyone else talks to them. */
  private turns(t: Talker): Turn[] {
    const L = (this.mem[this.memKey(t)] ?? []).slice(-10);
    return L.map(l => l.who === t.persona.name ? { role: 'assistant' as const, content: l.text } : { role: 'user' as const, content: l.who === 'you' ? l.text : `(${l.who} says) ${l.text}` });
  }

  // ------------------------------------------------------------------------------------------- every frame
  update(dt: number) {
    if (this.open) {
      const t = this.who;
      if (!t || !this.g.ui.inGame || this.g.ui.open) { this.close(); return; }
      t.hold?.();
      if (t.pos().distanceTo(this.P.pos) > 6.5 || !this.people().some(p => p.id === t.id)) { this.g.ui.toast(`${t.persona.name} walked off.`); this.close(); }
      return;
    }
    this.scanT -= dt; if (this.scanT > 0) return; this.scanT = 0.15;
    this.focus = this.canTalk() ? this.scan() : null;
    const f = this.focus;
    if (f) { this.hint.innerHTML = `<kbd>${this.g.ui.touchMode ? 'Talk' : 'Enter'}</kbd> Talk to ${esc(f.persona.cat ? 'the kitty' : f.persona.name.replace(/^The /, 'the '))}`; this.hint.classList.add('on'); }
    else this.hint.classList.remove('on');
  }
  /** The touch screen's Talk button. */
  tap() { if (this.open) { this.close(); return; } if (!this.canTalk()) return; const f = this.focus ?? this.scan(); if (f) this.start(f); else this.g.ui.toast('Look at someone to talk to them.'); }

  // ------------------------------------------------------------------------------------------- background chatter
  /**
   * Chatter in a group (the bros at the table, the family on the sofa, the gym crew): someone says something new,
   * written by the AI from what's been said lately (including what you said to them), and maybe someone answers.
   * Returns false when the AI can't do it right now: then the caller uses its own written lines.
   */
  banter(who: Persona, everyone: Persona[], place: string, doing: string | undefined, say: (p: Persona, text: string) => void, answers = 1): boolean {
    if (!AI.ready || this.open || who.cat) return false;
    const go = async (p: Persona, left: number) => {
      const line = await this.chatter(p, everyone, place, doing);
      if (!line || this.open) return;
      this.rememberFor(everyone, { who: p.name, text: line });
      say(p, line);
      const next = everyone.filter(x => x !== p && !x.cat);
      if (left > 0 && next.length && Math.random() < 0.6) setTimeout(() => { if (!this.open) void go(next[Math.floor(Math.random() * next.length)], left - 1); }, 2200 + line.length * 45);
    };
    void go(who, answers);
    return true;
  }
  private rememberFor(people: Persona[], line: Line) {
    for (const p of people) { if (p.cat) continue; const L = (this.mem[p.key] ??= []); L.push(line); if (L.length > 14) L.splice(0, L.length - 14); }
    try { localStorage.setItem(MEM_KEY, JSON.stringify(this.mem)); } catch { /* storage full */ }
  }
  private async chatter(p: Persona, group: Persona[], place: string, doing?: string): Promise<string | null> {
    const sys = systemFor(p, { place, time: cairoClock(), doing, how: 'face', others: [...group.filter(x => x !== p && !x.cat).map(x => x.name), 'you'] })
      + '\nSay something new to the group: a joke, a question, a reaction to what was just said, or a bit of news. Keep it short.';
    const last = (this.mem[p.key] ?? []).slice(-6);
    const turns: Turn[] = last.length ? last.map(l => l.who === p.name ? { role: 'assistant' as const, content: l.text } : { role: 'user' as const, content: l.who === 'you' ? l.text : `(${l.who} says) ${l.text}` }) : [{ role: 'user', content: '(Everyone is together. Start a conversation.)' }];
    if (turns[turns.length - 1].role === 'assistant') turns.push({ role: 'user', content: '(Keep the conversation going.)' });
    return tidy(await AI.reply({ system: sys, turns: primed(p, 'face', turns), kind: 'ambient', maxTokens: 40, temperature: 0.8 }), p.name, 160);
  }
}