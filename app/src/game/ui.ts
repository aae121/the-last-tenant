// DOM user interface: title, HUD, pause/settings, inventory, evidence board, dialogue,
// keypad, radio tuner, 3D inspection, letters, finale and case summary.
import * as THREE from 'three';
import type { Game } from './game';
import { SUSPECTS, type Suspect } from './story';
import { speak } from './people';

const $ = <T extends HTMLElement = HTMLElement>(html: string) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild as T; };
const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));

export interface Settings { master: number; music: number; sensitivity: number; brightness: number; subtitles: boolean; headBob: boolean; quality: 'high' | 'low'; }
export const defaultSettings: Settings = { master: 0.8, music: 0.6, sensitivity: 1, brightness: 1, subtitles: true, headBob: true, quality: 'high' };

const ENDINGS: Record<string, { title: string; text: (thief: string) => string }> = {
  'box-home': { title: 'The Box Comes Home', text: t => `I lay it all out on the landing: the clock, the prints, the slip of the tongue. ${t} doesn't argue for long. By the time the sky goes grey the brass box is back on our dining table, the 1987 contract safe inside. Old rent, it turns out, really does outlive us all.` },
  'old-rent': { title: 'Old Rent Wins', text: t => `${t} hands the box over in silence. I open it at the kitchen table with Mrs. Nadia beside me: the contract, the gold pounds, and a bundle of letters addressed to "N.". I give her the letters. She reads them on the stairs until the dawn call ends. The contract stays with us. The building will never be sold out from under her father's rooms.` },
  'daughter': { title: "A Daughter's Box", text: () => `Mrs. Nadia doesn't deny it. "He was my father," she says, "and he never said it to my face." We make a deal on the landing at dawn: she keeps the letters and the gold, and the contract comes back to me. Some thefts are really inheritances that arrived by the wrong door.` },
  'half-truth': { title: 'Half the Truth', text: t => `I name ${t}. I'm right, and they know I'm right. But I can't prove it, and they walk back down the stairs smiling. The box never comes back. Sometimes being right isn't enough.` },
  'wrong-door': { title: 'The Wrong Door', text: t => `I point at the wrong person. The landing goes quiet, then very loud. By the time the shouting stops, ${t} has slipped away, and the brass box with them. The building will talk about this for years.` },
  'fajr': { title: 'Fajr', text: () => `I say nothing. The dawn call drifts over the rooftops and everyone goes back to bed. The hollow in the wall stays empty. Whoever took the box keeps it. Some nights you only survive.` },
};

export class UI {
  root: HTMLElement;
  settings: Settings;
  private hud!: HTMLElement; private promptEl!: HTMLElement; private sayEl!: HTMLElement; private toastEl!: HTMLElement; private objEl!: HTMLElement; private teachEl!: HTMLElement;
  private taught = new Set<string>();
  private modal: HTMLElement | null = null;
  private sayTimer = 0;
  onLock: () => void = () => {};
  onUnlock: () => void = () => {};
  onSettings: (s: Settings) => void = () => {};
  onTitle: () => void = () => {};
  inGame = false;

  constructor(private g: Game) {
    this.root = document.getElementById('ui')!;
    this.settings = { ...defaultSettings, ...JSON.parse(localStorage.getItem('tlt-settings') || '{}') };
    this.buildHud();
  }

  // ------------------------------------------------------------------ HUD
  private buildHud() {
    this.hud = $(`<div class="hud hidden"><div class="crosshair"></div><div class="prompt"></div><div class="objective"></div><div class="teach"></div><div class="say"></div><div class="toast"></div></div>`);
    this.root.append(this.hud);
    this.promptEl = this.hud.querySelector('.prompt')!; this.sayEl = this.hud.querySelector('.say')!; this.toastEl = this.hud.querySelector('.toast')!;
    this.objEl = this.hud.querySelector('.objective')!; this.teachEl = this.hud.querySelector('.teach')!;
  }
  showHud(v: boolean) { this.hud.classList.toggle('hidden', !v); }
  /** Set while the touch controls are in use: on-screen hints then name the buttons instead of keys. */
  touchMode = false;
  prompt(t: string) { this.promptEl.textContent = t ? (this.touchMode ? '[Use] ' : '[E] ') + t : ''; this.promptEl.classList.toggle('on', !!t); this.hud.querySelector('.crosshair')!.classList.toggle('on', !!t); }
  say(t: string) {
    if (!this.settings.subtitles && !t.startsWith('"')) { /* descriptions still show: they are gameplay text */ }
    this.sayEl.textContent = t; this.sayEl.classList.add('on');
    clearTimeout(this.sayTimer); this.sayTimer = window.setTimeout(() => this.sayEl.classList.remove('on'), Math.max(4000, t.length * 55));
  }
  toast(t: string) { const el = $(`<div class="t">${esc(t)}</div>`); this.toastEl.append(el); setTimeout(() => el.classList.add('out'), 3500); setTimeout(() => el.remove(), 4200); }
  // ------------------------------------------------------------------ quick answers (characters asking you things)
  private choiceEl: HTMLElement | null = null; private choiceKey?: (e: KeyboardEvent) => void; private choiceTimer = 0;
  get choosing() { return !!this.choiceEl; }
  /** Show answer buttons without pausing: press 1–4 or tap one. cb(-1) if nobody answers in time. */
  choose(question: string, options: string[], cb: (i: number) => void, timeout = 12000) {
    this.endChoice();
    const el = $(`<div class="choice"><div class="q">${esc(question)}</div>${options.map((o, i) => `<button data-c="${i}"><kbd>${i + 1}</kbd> ${esc(o)}</button>`).join('')}<div class="bar"></div></div>`);
    const done = (i: number) => { if (this.choiceEl !== el) return; this.endChoice(); cb(i); };
    el.querySelectorAll<HTMLButtonElement>('[data-c]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); done(+b.dataset.c!); }));
    this.choiceKey = e => { const n = parseInt(e.key, 10); if (n >= 1 && n <= options.length && !this.open) { e.preventDefault(); done(n - 1); } };
    addEventListener('keydown', this.choiceKey);
    this.choiceTimer = window.setTimeout(() => done(-1), timeout);
    (el.querySelector('.bar') as HTMLElement).style.animationDuration = timeout + 'ms';
    this.root.append(el); this.choiceEl = el;
  }
  endChoice() { this.choiceEl?.remove(); this.choiceEl = null; if (this.choiceKey) removeEventListener('keydown', this.choiceKey); this.choiceKey = undefined; clearTimeout(this.choiceTimer); }
  objective() { this.objEl.textContent = this.g.objectiveText(); this.objEl.classList.add('flash'); setTimeout(() => this.objEl.classList.remove('flash'), 1200); }
  teach(key: string) {
    if (this.taught.has(key)) return; this.taught.add(key);
    const T: Record<string, string> = { move: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · mouse to look', flash: "It's dark. <kbd>F</kbd> phone flashlight", interact: '<kbd>E</kbd> interact / examine', run: '<kbd>Shift</kbd> run · <kbd>C</kbd> crouch', board: '<kbd>J</kbd> evidence board · <kbd>Tab</kbd> pockets · <kbd>H</kbd> hint · <kbd>I</kbd> your phone', hit: 'Click or <kbd>Q</kbd> to hit with your slipper · hold for a HARD hit', eat: '<kbd>R</kbd> (or <kbd>E</kbd> at nothing) to eat what you hold' };
    const TT: Record<string, string> = { move: 'Left thumb: joystick to move · drag anywhere else to look', flash: "It's dark. Tap <kbd>Light</kbd>", interact: 'Tap <kbd>Use</kbd> to interact / examine', run: 'Tap <kbd>Run</kbd> to run · <kbd>Crouch</kbd> to crouch', board: '<kbd>Board</kbd> evidence · <kbd>Items</kbd> pockets · <kbd>Hint</kbd>', hit: 'Hold <kbd>Hit</kbd> to swing your slipper · hold longer for a HARD hit', eat: 'Tap <kbd>Eat</kbd> to eat what you hold' };
    const el = $(`<div class="chip">${(this.touchMode ? TT : T)[key]}</div>`); this.teachEl.append(el);
    setTimeout(() => el.classList.add('out'), 7000); setTimeout(() => el.remove(), 7800);
  }

  // ------------------------------------------------------------------ modal plumbing
  get open() { return !!this.modal; }
  private show(el: HTMLElement, closeable = true) {
    this.close(false); this.modal = el; this.root.append(el); this.g.paused = true; this.onUnlock();
    if (closeable) el.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => this.close()));
  }
  close(resume = true) {
    if (this.modal) { this.modal.remove(); this.modal = null; }
    if (resume && this.inGame) { this.g.paused = false; this.onLock(); }
  }

  // ------------------------------------------------------------------ title & opening
  title() {
    this.inGame = false; this.showHud(false); this.endChoice();
    const auto = (this.g.constructor as typeof Game).slotMeta('auto');
    const el = $(`<div class="screen title"><div class="logo"><div class="ar">إيجار قديم</div><div class="en">THE LAST TENANT</div><div class="tag">A Cairo flat, on Cairo's real time and weather.</div></div>
      <div class="menu">${auto ? `<button data-a="continue">Continue <small>saved at ${auto.time}</small></button>` : ''}<button data-a="new">New game</button><button data-a="load">Load game</button><button data-a="settings">Settings</button><button data-a="credits">Credits</button></div>
      <div class="foot">Keyboard &amp; mouse or touch screen · headphones recommended</div></div>`);
    this.show(el, false);
    el.querySelector('[data-a=new]')!.addEventListener('click', () => { this.close(false); this.g.newGame(); });
    el.querySelector('[data-a=continue]')?.addEventListener('click', () => { if (this.g.load('auto')) this.enter(); });
    el.querySelector('[data-a=load]')!.addEventListener('click', () => this.slots('load', () => this.title()));
    el.querySelector('[data-a=settings]')!.addEventListener('click', () => this.settingsPanel(() => this.title()));
    el.querySelector('[data-a=credits]')!.addEventListener('click', () => this.credits());
  }
  private credits() {
    const el = $(`<div class="screen panel credits"><h2>Credits</h2><p>Design, code, the flat, the city, the people, procedural textures and synthesised sound: made for this project in Three.js, TypeScript and Vite.</p>
      <p><b>Poly Haven</b> (polyhaven.com, CC0): furniture models and the photo textures for roads, pavements, plaster and building fronts.</p>
      <p><b>BigSoundBank</b> (bigsoundbank.com, Joseph Sardin, CC0): recorded sound effects and the cat's meows.</p>
      <p><b>Chat AI</b>: WebLLM (Apache-2.0) running Qwen2.5-0.5B-Instruct (Qwen team, Alibaba Cloud, Apache-2.0) in MLC's 4-bit build, on this PC. Nothing you type leaves the computer.</p>
      <p><b>Weather</b>: Open-Meteo (CC BY 4.0). <b>Voices</b>: Microsoft Edge's online voices when connected, your computer's voices otherwise.</p>
      <p>Three.js © three.js authors (MIT). No frames, photos or people from the home video are used. All characters are fictional. The full list is in CREDITS.md.</p><button data-a="b">Back</button></div>`);
    this.show(el, false); el.querySelector('[data-a=b]')!.addEventListener('click', () => this.title());
  }
  opening() {
    const lines = [`Cairo, ${this.g.clockText()}.`, 'Home. Omar is studying, Karma is painting, Mom is under her nine blankets.', 'Mom\'s car keys are on the hook by the door.', 'The whole city is out there.'];
    const el = $(`<div class="screen opening"><div class="lines"></div><div class="skip">click to skip</div></div>`);
    this.show(el, false);
    const box = el.querySelector('.lines')!;
    let i = 0; let done = false;
    const finish = () => { if (done) return; done = true; this.enter(); this.teach('move'); this.objective(); };
    const next = () => { if (done) return; if (i >= lines.length) { setTimeout(finish, 1800); return; } const l = $(`<p>${lines[i++]}</p>`); box.append(l); setTimeout(next, 2400); };
    next(); el.addEventListener('click', finish);
  }
  enter() { this.close(false); this.inGame = true; this.showHud(true); this.objective(); this.g.paused = false; this.onLock(); }

  actCard(n: number) {
    const names = ['', 'The Locked Flat', "The Tenant's Letters", 'The Daughter Upstairs', 'Old Rent'];
    const el = $(`<div class="actcard"><small>ACT ${['', 'I', 'II', 'III', 'IV'][n]}</small><div>${names[n]}</div></div>`);
    this.root.append(el); setTimeout(() => el.classList.add('out'), 3500); setTimeout(() => el.remove(), 4500);
    this.objective();
  }

  // ------------------------------------------------------------------ pause / settings / saves
  pause() {
    if (this.modal || !this.inGame) return;
    const el = $(`<div class="screen panel pause"><h2>Paused</h2><div class="sub">${this.g.clockText()} · ${esc(this.g.roomName())}</div><p class="obj">${esc(this.g.objectiveText())}</p>
      <button data-a="resume">Resume</button><button data-a="keys">Controls · all keyboard shortcuts</button><button data-a="hint">Hint</button><button data-a="save">Save game</button><button data-a="load">Load game</button><button data-a="settings">Settings</button><button data-a="quit">Quit to title</button></div>`);
    this.show(el);
    el.querySelector('[data-a=resume]')!.addEventListener('click', () => this.close());
    el.querySelector('[data-a=hint]')!.addEventListener('click', () => this.hintPanel());
    el.querySelector('[data-a=keys]')!.addEventListener('click', () => this.controlsPanel(() => this.pause2()));
    el.querySelector('[data-a=save]')!.addEventListener('click', () => this.slots('save', () => this.pause2()));
    el.querySelector('[data-a=load]')!.addEventListener('click', () => this.slots('load', () => this.pause2()));
    el.querySelector('[data-a=settings]')!.addEventListener('click', () => this.settingsPanel(() => this.pause2()));
    el.querySelector('[data-a=quit]')!.addEventListener('click', () => { this.g.autosave(); this.close(false); this.onTitle(); this.title(); });
  }
  private pause2() { this.close(false); this.pause(); }
  /** Every keyboard shortcut, with the ones for where you are right now first. */
  controlsPanel(back: () => void) {
    const K = (k: string) => k.split(' / ').map(x => `<kbd>${esc(x)}</kbd>`).join(' / ');
    const S: Record<string, [string, [string, string][]]> = {
      walk: ['Walking around', [['W A S D / ← ↑ → ↓', 'move'], ['Mouse', 'look around'], ['Shift', 'run'], ['C', 'crouch'], ['E', 'use / talk / pick up · sit on a TV sofa'], ['W A S D / Space', 'stand up from the sofa'], ['Q / Left click', 'hit (hold for a hard one)'], ['I', 'your phone: calls, texts, maps, camera, Instagram, Snapchat (WASD still walks)'], ['F', 'phone flashlight'], ['R', 'eat what you\'re holding'], ['G', 'put the kitty down (home) · leave (outside)'], ['Tab', 'inventory'], ['J', 'evidence board'], ['H', 'hint'], ['Esc', 'pause']]],
      car: ['Driving', [['W / ↑', 'gas'], ['S / ↓', 'brake, then reverse'], ['A D / ← →', 'steer'], ['Shift', 'turbo'], ['Space', 'handbrake'], ['B', 'horn'], ['P', 'autodrive on / off'], ['K', 'skip the drive'], ['G', 'choose a destination'], ['C / V', 'driver\'s seat / chase camera'], ['N', 'next car-screen tab'], ['M', 'music library'], ['E', 'park and go in · stopped: get out'], ['Controller', 'RT gas · LT brake · stick steer · RB turbo · B handbrake · A park · X horn · Y camera']]],
      scooter: ['Scooter', [['W / ↑', 'go'], ['S / ↓', 'brake'], ['A D / ← → / Mouse', 'steer'], ['Shift', 'boost'], ['B / Space', 'bell'], ['E', 'get off'], ['G', 'leave the club']]],
      foot: ['On foot in the city', [['Q / Left click', 'hit someone (hold for a hard one)'], ['E', 'chat · get back in the car']]],
      gym: ['APEX 7★ gym', [['E', 'train on a machine · talk to a bro'], ['Space / E / Enter / Click', 'lift when the marker is in the green'], ['T', 'shirt off / on'], ['Y', 'flex in the mirror'], ['P', 'mirror pic (with the boys or solo)'], ['G', 'leave']]],
      sizzler: ['Sizzler steakhouse', [['O', 'menu (↑ ↓ choose · ← → or − + amount · Enter order · Esc close)'], ['E', 'eat a bite · talk to whoever you look at'], ['B', 'the bill'], ['G', 'leave · back to the car'], ['M', 'music library']]],
      seoudi: ['Seoudi Market', [['E', 'take a trolley · shop the shelf you look at · join a checkout queue · talk'], ['↑ ↓ / − + / Enter', 'pick items in a section, then put them in the trolley'], ['L', 'your trolley (− to put things back) · the receipt after paying'], ['E (hot food counter)', 'order, sit at the table and eat bite by bite'], ['G', 'stand up · leave the queue · leave the store'], ['M', 'music library']]],
      out: ['Night out', [['M', 'music library (← → change song · Space play/pause · 1–9 pick)'], ['G', 'leave · go home'], ['E', 'take a bite (holding food)'], ['N', 'next thing in your hands'], ['C', 'family car: change the camera view · otherwise give food to the kitty'], ['V', 'give food to Karma'], ['X', 'put the food away'], ['1–9', 'answer a question on screen']]],
    };
    const where = this.g.outing?.where() ?? 'home';
    const first = where === 'city-car' ? 'car' : where === 'scooter' ? 'scooter' : where === 'city-foot' ? 'foot' : where === 'gym' ? 'gym' : where === 'sizzler' ? 'sizzler' : where === 'seoudi' ? 'seoudi' : where === 'home' ? 'walk' : 'out';
    const order = [first, ...['walk', 'car', 'scooter', 'gym', 'sizzler', 'seoudi', 'foot', 'out'].filter(k => k !== first)];
    const sec = (k: string, now: boolean) => `<section class="keys${now ? ' now' : ''}"><h3>${now ? 'Right now · ' : ''}${S[k][0]}</h3>${S[k][1].map(([a, b]) => `<div><span>${K(a)}</span><em>${esc(b)}</em></div>`).join('')}</section>`;
    const el = $(`<div class="screen panel controls"><h2>Controls</h2><div class="keygrid">${order.map((k, i) => sec(k, i === 0)).join('')}</div><button data-a="b">Back</button></div>`);
    this.show(el, false); el.querySelector('[data-a=b]')!.addEventListener('click', back);
  }
  hintPanel() {
    let level = 0;
    const el = $(`<div class="screen panel"><h2>Hint</h2><p class="obj">${esc(this.g.objectiveText())}</p><p class="hint"></p><button data-a="more">Nudge</button><button data-close>Back to the flat</button></div>`);
    this.show(el);
    const btn = el.querySelector<HTMLButtonElement>('[data-a=more]')!, p = el.querySelector('.hint')!;
    btn.addEventListener('click', () => { p.textContent = this.g.hint(level); level++; btn.textContent = level === 1 ? 'Stronger nudge' : level === 2 ? 'Show solution' : 'Solution shown'; btn.disabled = level > 2; });
  }
  slots(mode: 'save' | 'load', back: () => void) {
    const G = this.g.constructor as typeof Game;
    const row = (k: string, label: string) => { const m = G.slotMeta(k); return `<button data-s="${k}" ${mode === 'load' && !m ? 'disabled' : ''}>${label}<small>${m ? `${m.time} · act ${m.act} · ${m.when}` : 'empty'}</small></button>`; };
    const el = $(`<div class="screen panel"><h2>${mode === 'save' ? 'Save game' : 'Load game'}</h2>${mode === 'load' ? row('auto', 'Autosave') : ''}${row('slot1', 'Slot 1')}${row('slot2', 'Slot 2')}${row('slot3', 'Slot 3')}<button data-a="b">Back</button></div>`);
    this.show(el, false);
    el.querySelectorAll<HTMLButtonElement>('[data-s]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.s!;
      if (mode === 'save') { this.g.save(k); this.toast('Saved.'); back(); }
      else if (this.g.load(k)) { this.enter(); this.toast('Loaded.'); }
    }));
    el.querySelector('[data-a=b]')!.addEventListener('click', back);
  }
  settingsPanel(back: () => void) {
    const s = this.settings;
    const el = $(`<div class="screen panel settings"><h2>Settings</h2>
      <label>Master volume <input type="range" min="0" max="1" step="0.05" data-k="master" value="${s.master}"></label>
      <label>Music volume <input type="range" min="0" max="1" step="0.05" data-k="music" value="${s.music}"></label>
      <label>Mouse sensitivity <input type="range" min="0.3" max="2.5" step="0.05" data-k="sensitivity" value="${s.sensitivity}"></label>
      <label>Brightness <input type="range" min="0.5" max="2" step="0.05" data-k="brightness" value="${s.brightness}"></label>
      <label class="check"><input type="checkbox" data-k="subtitles" ${s.subtitles ? 'checked' : ''}> Subtitles for voices</label>
      <label class="check"><input type="checkbox" data-k="headBob" ${s.headBob ? 'checked' : ''}> Head bob</label>
      <label>Graphics quality <select data-k="quality"><option value="high" ${s.quality === 'high' ? 'selected' : ''}>High (sharper)</option><option value="low" ${s.quality === 'low' ? 'selected' : ''}>Low (faster)</option></select></label>
      <button data-a="b">Back</button></div>`);
    this.show(el, false);
    el.querySelectorAll<HTMLInputElement>('input,select').forEach(inp => inp.addEventListener('input', () => {
      const k = inp.dataset.k as keyof Settings;
      (s as unknown as Record<string, unknown>)[k] = inp.type === 'checkbox' ? inp.checked : inp.tagName === 'SELECT' ? inp.value : parseFloat(inp.value);
      localStorage.setItem('tlt-settings', JSON.stringify(s)); this.onSettings(s);
    }));
    el.querySelector('[data-a=b]')!.addEventListener('click', back);
  }

  // ------------------------------------------------------------------ inventory & reading
  inventory() {
    if (this.modal) return;
    const items = this.g.s.items.map(i => `<button class="item" data-i="${i}"><b>${esc(this.g.itemName(i))}</b><small>${esc(this.g.itemText(i))}</small></button>`).join('');
    const letters = (['letter1', 'letter2', 'letter3'] as const).filter(l => this.g.hasClue(l)).map(l => `<button class="item" data-l="${l}"><b>${esc(this.g.letterTitle(l))}</b><small>Read</small></button>`).join('');
    const el = $(`<div class="screen panel inv"><h2>Pockets <span class="sub">${this.g.clockText()}</span></h2>
      <div class="items"><div class="item static"><b>Phone</b><small>Flashlight on <kbd>F</kbd>. Battery 31%. No signal on the internet, but the landline works.</small></div>${items}${letters}</div>
      <button data-close>Close <kbd>Tab</kbd></button></div>`);
    this.show(el);
    el.querySelectorAll<HTMLButtonElement>('[data-i]').forEach(b => b.addEventListener('click', () => this.inspect(b.dataset.i!)));
    el.querySelectorAll<HTMLButtonElement>('[data-l]').forEach(b => b.addEventListener('click', () => this.read(b.dataset.l as 'letter1')));
  }
  read(id: 'letter1' | 'letter2' | 'letter3') {
    const el = $(`<div class="screen letter"><div class="paper"><h3>${esc(this.g.letterTitle(id))}</h3><pre>${esc(this.g.letterText(id))}</pre></div><button data-close>Fold the letter</button></div>`);
    this.show(el);
    this.g.ui.objective();
  }

  // ------------------------------------------------------------------ 3D inspection
  inspect(item: string) {
    const el = $(`<div class="screen inspect"><h2>${esc(this.g.itemName(item))}</h2><canvas width="460" height="380"></canvas><p class="d">${esc(this.g.itemText(item))}</p><p class="found"></p><div class="sub">Drag to rotate. Look at every side.</div><button data-close>Put it away</button></div>`);
    this.show(el);
    const canvas = el.querySelector('canvas')!;
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 460 / 380, 0.01, 10); cam.position.set(0, 0, 0.6);
    sc.add(new THREE.HemisphereLight('#fff6e0', '#202030', 2), new THREE.DirectionalLight('#ffffff', 2.5).translateX(1).translateY(1).translateZ(1));
    const obj = itemModel(item); sc.add(obj);
    let dragging = false, lx = 0, ly = 0, rx = 0.3, ry = 0.4, seen = false, alive = true;
    canvas.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!dragging) return; ry += (e.clientX - lx) * 0.01; rx += (e.clientY - ly) * 0.01; lx = e.clientX; ly = e.clientY; });
    canvas.addEventListener('pointerup', () => (dragging = false));
    const back = this.g.itemBack(item); const foundEl = el.querySelector('.found')!;
    const loop = () => {
      if (!alive || !el.isConnected) { r.dispose(); return; }
      obj.rotation.set(rx, ry, 0);
      const front = new THREE.Vector3(0, 0, 1).applyEuler(obj.rotation);
      if (back && !seen && front.z < -0.55) {
        seen = true; foundEl.textContent = back; foundEl.classList.add('on');
        if (['hairclip', 'bead', 'ticket'].includes(item)) this.g.addClue('item');
      }
      r.render(sc, cam); requestAnimationFrame(loop);
    };
    loop();
    el.querySelector('[data-close]')!.addEventListener('click', () => { alive = false; });
  }

  // ------------------------------------------------------------------ puzzles
  keypad() {
    const d = [0, 0, 0];
    const el = $(`<div class="screen panel keypad"><h2>Brass padlock</h2><div class="dials">${d.map((_, i) => `<div class="dial"><button data-u="${i}">▲</button><span data-v="${i}">0</span><button data-d="${i}">▼</button></div>`).join('')}</div><p class="msg">Three dials, 0 to 9. The brass is worn shiny around them.</p><button data-a="try">Pull the shackle</button><button data-close>Step back</button></div>`);
    this.show(el);
    const upd = () => d.forEach((v, i) => (el.querySelector(`[data-v="${i}"]`)!.textContent = String(v)));
    el.querySelectorAll<HTMLButtonElement>('[data-u]').forEach(b => b.addEventListener('click', () => { d[+b.dataset.u!] = (d[+b.dataset.u!] + 1) % 10; upd(); }));
    el.querySelectorAll<HTMLButtonElement>('[data-d]').forEach(b => b.addEventListener('click', () => { d[+b.dataset.d!] = (d[+b.dataset.d!] + 9) % 10; upd(); }));
    el.querySelector('[data-a=try]')!.addEventListener('click', () => {
      if (this.g.tryCode(d.join(''))) { /* game opens the letter */ }
      else el.querySelector('.msg')!.textContent = 'The shackle won\'t move.';
    });
  }
  radio() {
    const el = $(`<div class="screen panel radio"><h2>Fathy's radio</h2><div class="freq">88.0 <small>MHz</small></div><input type="range" min="88" max="108" step="0.1" value="88"><p class="msg">Static. Turn the dial slowly and listen.</p><button data-a="off">Switch off</button></div>`);
    this.show(el, false);
    const inp = el.querySelector('input')!, fq = el.querySelector('.freq')!, msg = el.querySelector('.msg')!;
    let hold = 0, solved = this.g.hasClue('letter3');
    const timer = setInterval(() => {
      const f = parseFloat(inp.value); fq.innerHTML = f.toFixed(1) + ' <small>MHz</small>';
      const dd = this.g.radioTune(f);
      if (!solved && dd < 0.15) { hold += 0.1; msg.textContent = 'An old oud melody, clear as a bell…'; if (hold > 2) { solved = true; msg.textContent = 'Click. Something opens at the back of the radio.'; setTimeout(() => { clearInterval(timer); this.g.radioOff(); this.g.radioSolved(); }, 900); } }
      else { hold = 0; if (!solved) msg.textContent = dd < 1.2 ? 'A melody, faint under the hiss…' : 'Static.'; }
    }, 100);
    el.querySelector('[data-a=off]')!.addEventListener('click', () => { clearInterval(timer); this.g.radioOff(); this.close(); });
  }

  // ------------------------------------------------------------------ evidence board
  board() {
    if (this.modal) return;
    const g = this.g;
    const cards = [...g.s.clues, ...g.s.links.map(l => l.r)];
    const pos: Record<string, [number, number]> = JSON.parse(localStorage.getItem('tlt-board') || '{}');
    const el = $(`<div class="screen board"><div class="cork"><svg class="lines"></svg></div><div class="bar"><span class="msg">Click two notes to link them. Wrong links are allowed and can mislead you.</span><button data-close>Close <kbd>J</kbd></button></div></div>`);
    this.show(el);
    const cork = el.querySelector<HTMLElement>('.cork')!, svg = el.querySelector('svg')!, msg = el.querySelector('.msg')!;
    let sel: string | null = null;
    const isConcl = (id: string) => id.startsWith('concl') || id.startsWith('theory');
    const W = cork.clientWidth || 1200;
    const place = (id: string, i: number) => pos[id] ?? [30 + (i % 6) * ((W - 60) / 6), 30 + Math.floor(i / 6) * 150];
    const make = (id: string, i: number) => {
      const c = $(`<div class="card ${isConcl(id) ? (id.startsWith('theory') ? 'theory' : 'concl') : ''}" data-id="${id}"><b>${esc(g.clueTitle(id))}</b><p>${esc(g.clueText(id))}</p></div>`);
      const [x, y] = place(id, i); c.style.left = x + 'px'; c.style.top = y + 'px';
      let drag = false, moved = false, ox = 0, oy = 0;
      c.addEventListener('pointerdown', e => { drag = true; moved = false; ox = e.clientX - c.offsetLeft; oy = e.clientY - c.offsetTop; c.setPointerCapture(e.pointerId); });
      c.addEventListener('pointermove', e => { if (!drag) return; const nx = e.clientX - ox, ny = e.clientY - oy; if (Math.abs(nx - c.offsetLeft) + Math.abs(ny - c.offsetTop) > 3) moved = true; c.style.left = nx + 'px'; c.style.top = ny + 'px'; drawLines(); });
      c.addEventListener('pointerup', () => { drag = false; pos[id] = [c.offsetLeft, c.offsetTop]; localStorage.setItem('tlt-board', JSON.stringify(pos)); if (!moved) clickCard(id); });
      cork.append(c);
    };
    const clickCard = (id: string) => {
      if (isConcl(id)) { msg.textContent = 'Conclusions are final. Link the raw notes instead.'; return; }
      if (!sel) { sel = id; cork.querySelector(`[data-id="${id}"]`)!.classList.add('sel'); msg.textContent = 'Now pick a second note.'; return; }
      if (sel === id) { cork.querySelector(`[data-id="${id}"]`)!.classList.remove('sel'); sel = null; return; }
      const r = g.link(sel, id); cork.querySelector(`[data-id="${sel}"]`)!.classList.remove('sel'); sel = null;
      if (!r.ok) { msg.textContent = r.msg!; return; }
      msg.textContent = (r.theory ? 'New theory: ' : 'Conclusion: ') + r.title + (r.theory ? '' : ' New questions may open up when you talk to people.');
      const id2 = g.s.links[g.s.links.length - 1].r; make(id2, cork.querySelectorAll('.card').length); drawLines();
    };
    const drawLines = () => {
      svg.innerHTML = '';
      for (const l of g.s.links) for (const end of [l.a, l.b]) {
        const a = cork.querySelector<HTMLElement>(`[data-id="${end}"]`), b = cork.querySelector<HTMLElement>(`[data-id="${l.r}"]`); if (!a || !b) continue;
        const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        ln.setAttribute('x1', String(a.offsetLeft + 90)); ln.setAttribute('y1', String(a.offsetTop + 12)); ln.setAttribute('x2', String(b.offsetLeft + 90)); ln.setAttribute('y2', String(b.offsetTop + 12));
        ln.setAttribute('class', l.r.startsWith('theory') ? 'th' : ''); svg.append(ln);
      }
    };
    if (!cards.length) msg.textContent = 'Nothing pinned yet. Examine things in the flat: what you learn ends up here.';
    cards.forEach(make); drawLines();
  }

  // ------------------------------------------------------------------ dialogue
  phone(ringing: string | null) {
    if (ringing) return this.talk(ringing as Suspect, 'phone', true);
    const el = $(`<div class="screen panel"><h2>Rotary phone</h2><p class="sub">Numbers are written on a card tucked under the phone.</p><button data-s="nadia">Call Mrs. Nadia (flat 9)</button><button data-s="karim">Call Karim (landlord's nephew)</button><button data-close>Hang up</button></div>`);
    this.show(el);
    el.querySelectorAll<HTMLButtonElement>('[data-s]').forEach(b => b.addEventListener('click', () => this.talk(b.dataset.s as Suspect, 'phone')));
  }
  talk(sp: Suspect, via: 'phone' | 'intercom' | 'door', incoming = false) {
    const g = this.g; const S = SUSPECTS[sp];
    const opener: Record<Suspect, string> = incoming
      ? { nadia: '"I heard noises on your landing tonight. Are you alright, habibi?"', saber: '', karim: '"Bro, it\'s Karim. My uncle asked me to check the building. Everything good up there?"' }
      : { nadia: '"Who calls at this hour? …Oh, it\'s you."', saber: via === 'door' ? '"It\'s Saber, ya beh. I saw your lights flashing from the street. All well?"' : '"Aywa, ya beh? It\'s late!"', karim: '"Yeah? Who is this? …Oh. You."' };
    const el = $(`<div class="screen panel talk"><h2>${S.name} <span class="sub">${S.role} · ${via === 'door' ? 'through the front door' : via}</span></h2><div class="log"></div><div class="opts"></div></div>`);
    this.show(el, false);
    const log = el.querySelector('.log')!, opts = el.querySelector('.opts')!;
    const line = (who: string, t: string) => {
      log.append($(`<p class="${who}">${esc(t)}</p>`)); log.scrollTop = log.scrollHeight;
      if (who === 'them') { const said = (t.match(/"([^"]+)"/g) ?? []).map(q => q.slice(1, -1)).join(' '); if (said) speak(said, { who: S.name, pitch: sp === 'nadia' ? 1.3 : 0.9, rate: 1.02, volume: 0.85 }); }
    };
    line('them', opener[sp] || '"Yes?"');
    let bluffed = false;
    const render = () => {
      opts.innerHTML = '';
      for (const t of g.topicsFor(sp)) { const b = $(`<button>${esc(t.label)}</button>`); b.addEventListener('click', () => { line('me', t.label); line('them', g.ask(sp, t.id)); render(); }); opts.append(b); }
      const ev = [...g.s.clues.filter(c => !c.startsWith('profile') && !c.startsWith('letter')), ...g.s.links.filter(l => l.r.startsWith('concl')).map(l => l.r)];
      if (ev.length) {
        const sel = $<HTMLSelectElement>(`<select><option value="">Present evidence…</option>${ev.map(c => `<option value="${c}">${esc(g.clueTitle(c))}</option>`).join('')}</select>`);
        sel.addEventListener('change', () => { if (!sel.value) return; line('me', 'About this: ' + g.clueTitle(sel.value) + '…'); line('them', g.present(sp, sel.value)); render(); });
        opts.append(sel);
      }
      if (!bluffed) { const b = $(`<button class="bluff">Bluff: "I saw you on the stairs."</button>`); b.addEventListener('click', () => { bluffed = true; line('them', g.bluff(sp)); render(); }); opts.append(b); }
      const h = $(`<button class="end">${via === 'door' ? 'Step back from the door' : 'Hang up'}</button>`); h.addEventListener('click', () => { g.autosave(); this.close(); }); opts.append(h);
    };
    render();
  }

  // ------------------------------------------------------------------ finale & ending
  finale() {
    const el = $(`<div class="screen panel finale"><h2>The landing</h2><p>The old key turns. Fathy was right: nobody ever changed the locks. The stairwell light flickers on. Am Saber is halfway up the stairs with his ring of keys, Mrs. Nadia stands at her door in her coat, and Karim is leaning on the banister with his phone.</p><p>They're all looking at me.</p><div class="opts">${(['nadia', 'saber', 'karim'] as Suspect[]).map(s => `<button data-s="${s}">Accuse ${SUSPECTS[s].name}</button>`).join('')}<button data-s="none">Say nothing</button><button data-close>Not yet. Go back inside.</button></div></div>`);
    this.show(el);
    el.querySelectorAll<HTMLButtonElement>('[data-s]').forEach(b => b.addEventListener('click', () => this.ending(this.g.accuse(b.dataset.s === 'none' ? null : b.dataset.s as Suspect))));
  }
  ending(id: string) {
    const g = this.g, sm = g.summary(), E = ENDINGS[id];
    const li = (a: string[]) => a.length ? a.map(x => `<li>${esc(x)}</li>`).join('') : '<li class="none">none</li>';
    const el = $(`<div class="screen panel ending"><small>ENDING</small><h1>${E.title}</h1><p class="story">${esc(E.text(sm.thief))}</p>
      <h3>Case summary</h3><p>The thief was <b>${esc(sm.thief)}</b>. You had ${sm.support} solid piece(s) of evidence against them. Finished at ${sm.time}, ${sm.minutes} min played, ${sm.hints} hint(s) used, bluffs ${sm.bluffs.ok} won / ${sm.bluffs.fail} failed.</p>
      <div class="cols"><div><h4>Found</h4><ul>${li(sm.found)}</ul></div><div><h4>Missed</h4><ul>${li(sm.missed)}</ul></div><div><h4>Got wrong</h4><ul>${li([...sm.theories, ...sm.wrongMatches, ...sm.herrings.map(h => 'Red herring noted: ' + h)])}</ul></div></div>
      <p class="sub">Each new game picks a different thief at random, so the clues change.</p><button data-a="t">Return to title</button></div>`);
    this.show(el, false); this.inGame = false; this.showHud(false);
    el.querySelector('[data-a=t]')!.addEventListener('click', () => { this.onTitle(); this.title(); });
  }
}

/** Small procedural models for the inspection view. */
function itemModel(item: string): THREE.Object3D {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 1, roughness: 0.3 });
  const key = (scale: number, engraved: boolean) => {
    const k = new THREE.Group();
    k.add(new THREE.Mesh(new THREE.TorusGeometry(0.05 * scale, 0.015 * scale, 10, 24), brass));
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01 * scale, 0.01 * scale, 0.18 * scale, 10), brass); shaft.rotation.z = Math.PI / 2; shaft.position.x = 0.14 * scale; k.add(shaft);
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.015 * scale, 0.035 * scale, 0.008 * scale), brass); t.position.set((0.17 + i * 0.03) * scale, -0.02 * scale, 0); k.add(t); }
    if (engraved) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d')!; x.fillStyle = '#7a5a1a'; x.font = 'bold 34px serif'; x.textAlign = 'center'; x.fillText('١٩٨٧', 64, 44); const t = new THREE.CanvasTexture(c); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.08 * scale, 0.04 * scale), new THREE.MeshStandardMaterial({ map: t, transparent: true })); p.position.z = -0.016 * scale; p.rotation.y = Math.PI; k.add(p); }
    k.position.x = -0.1 * scale; return k;
  };
  const backLabel = (text: string, w: number, h: number, z: number) => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#222'; x.font = 'bold 40px monospace'; x.textAlign = 'center'; x.fillText(text, 128, 80); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), transparent: true })); p.position.z = z; p.rotation.y = Math.PI; return p; };
  if (item === 'old-key') g.add(key(1.2, true));
  else if (item === 'small-key') { g.add(key(0.8, false)); g.add(backLabel('behind the glass', 0.12, 0.06, -0.02)); }
  else if (item === 'ice-block') { g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), new THREE.MeshStandardMaterial({ color: '#dff2ff', roughness: 0.05, transparent: true, opacity: 0.55 }))); const k = key(0.5, false); g.add(k); }
  else if (item === 'knife') { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.004), new THREE.MeshStandardMaterial({ color: '#ddd', metalness: 1, roughness: 0.2 })); g.add(m); }
  else if (item === 'hairclip') { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.01), new THREE.MeshStandardMaterial({ color: '#7a7a8a', roughness: 0.3 })); g.add(m); for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.025, 4), m.material); e.position.set(-0.045 + sx * 0.012, 0.035, 0); g.add(e); } g.add(backLabel('N', 0.05, 0.03, -0.006)); }
  else if (item === 'bead') { g.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), new THREE.MeshStandardMaterial({ color: '#d98a1a', roughness: 0.2, transparent: true, opacity: 0.9 }))); const h = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), new THREE.MeshStandardMaterial({ color: '#e8e2d0' })); h.position.z = -0.051; h.rotation.y = Math.PI; g.add(h); }
  else if (item === 'ticket') { g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.002), new THREE.MeshStandardMaterial({ color: '#f0eee6', roughness: 0.9 }))); g.add(backLabel('IN 02:22', 0.14, 0.07, -0.0015)); }
  return g;
}
