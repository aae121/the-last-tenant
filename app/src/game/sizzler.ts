// SIZZLER ★★★★★: a five-star steakhouse in the city. Chandeliers, white tablecloths, an open flame grill, diners at
// every table and waiters carrying sizzling plates. You get a table for the family (Mom, Karma and the kitty),
// for yourself, or for the gym bros. The menu is a selection from Sizzler's real menu with calories and macros
// for every dish; the waiter brings it sizzling and you eat it bite by bite while the night's macros add up.
// Name only: no logos or brand artwork.
//
// Nutrition (kcal, protein, carbs, fat per dish) and US prices:
//  · dishcript.com/sizzler-menu (2026 table, citing Sizzler's own menu): tri-tip 6 / 8 oz, rib eye, NY strip,
//    Malibu chicken, Italian herb chicken, jumbo crispy shrimp, grilled salmon, double lobster tail, prices.
//  · CalorieKing (Steak & Malibu Chicken, Classic Steak Trio), FatSecret (Steak & Lobster) and the menu-data
//    figures for Steak & Jumbo Crispy Shrimp. Calories match Sizzler's own menu PDF (sizzler.com).
// Prices are shown in Egyptian pounds at roughly 50 EGP to the dollar.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { Lifter, type Joints } from './lifter';
import { BROS } from './gym';
import { buildPerson, posePerson, wear, type Person } from './extras';
import { speak } from './people';
import { PERSONAS, personTalker, personaFor, type Talker, type Persona } from './personas';

export const Z = new THREE.Vector3(-400, 0, -800); // the dining room

type Food = 'steak' | 'combo' | 'trio' | 'chicken' | 'herb' | 'shrimp' | 'salmon' | 'lobster' | 'surf';
export interface Dish { name: string; desc: string; kcal: number; p: number; c: number; f: number; egp: number; food: Food }
export const MENU: Dish[] = [
  { name: 'Tri-Tip Sirloin 6 oz', desc: 'Hand-cut, flame-grilled', kcal: 260, p: 36, c: 1, f: 12, egp: 840, food: 'steak' },
  { name: 'Tri-Tip Sirloin 8 oz', desc: 'Hand-cut, flame-grilled', kcal: 340, p: 48, c: 1, f: 16, egp: 1000, food: 'steak' },
  { name: 'Rib Eye 14 oz', desc: 'Marbled, char-crusted', kcal: 1100, p: 71, c: 3, f: 88, egp: 1750, food: 'steak' },
  { name: 'New York Strip 12 oz', desc: 'Thick cut, peppercorn edge', kcal: 830, p: 65, c: 2, f: 61, egp: 1450, food: 'steak' },
  { name: 'Steak & Malibu Chicken', desc: 'Tri-tip with the crispy Malibu chicken', kcal: 920, p: 58, c: 14, f: 73, egp: 1150, food: 'combo' },
  { name: 'Steak & Jumbo Crispy Shrimp', desc: 'Tri-tip with six jumbo shrimp', kcal: 720, p: 57, c: 47, f: 32, egp: 1200, food: 'surf' },
  { name: 'Steak & Lobster', desc: 'Tri-tip with a lobster tail', kcal: 720, p: 62, c: 2, f: 51, egp: 1800, food: 'surf' },
  { name: 'Classic Steak Trio', desc: 'Tri-tip, Malibu chicken and crispy shrimp', kcal: 1270, p: 73, c: 48, f: 89, egp: 1400, food: 'trio' },
  { name: 'Malibu Chicken', desc: 'Breaded, ham and Swiss, house sauce', kcal: 680, p: 21, c: 14, f: 60, egp: 650, food: 'chicken' },
  { name: 'Italian Herb Chicken', desc: 'Grilled breast, herbs and lemon', kcal: 230, p: 40, c: 2, f: 6, egp: 690, food: 'herb' },
  { name: 'Jumbo Crispy Shrimp (6)', desc: 'Golden fried, cocktail sauce', kcal: 430, p: 21, c: 46, f: 17, egp: 750, food: 'shrimp' },
  { name: 'Fresh Grilled Salmon', desc: '6 oz fillet, lemon butter', kcal: 370, p: 35, c: 3, f: 23, egp: 975, food: 'salmon' },
  { name: 'Double Lobster Tail', desc: 'Two tails, drawn butter', kcal: 580, p: 52, c: 2, f: 41, egp: 1500, food: 'lobster' },
];
const BITES = 5;

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const glow = (color: string, k = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: k });
function box(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; }
function cyl(p: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 24) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); p.add(c); return c; }
function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, rep?: [number, number]) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } t.anisotropy = 4; return t;
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

// the room (local coords): your table at the front, the others in rows, the grill at the back
const MINE = new THREE.Vector3(0, 0, 4.4), R_MINE = 1.45;
const TABLES: [number, number][] = [[-7.2, -4.2], [-3, -4.2], [3, -4.2], [7.2, -4.2], [-7.2, 1.6], [-3, 1.6], [3, 1.6], [7.2, 1.6], [-7.2, 6.4], [7.2, 6.4]];
const K = new THREE.Vector3(0, 0, -6.9), AIS = new THREE.Vector3(0, 0, -6.4), MID = new THREE.Vector3(0, 0, -1.3);
const SEAT_ANG = [0, 51.4, -51.4, 102.9, -102.9, 154.3, -154.3].map(d => (d * Math.PI) / 180); // 0 = your chair, facing the grill
const seatAt = (a: number, r = R_MINE) => new THREE.Vector3(MINE.x + Math.sin(a) * r, 0, MINE.z + Math.cos(a) * r);
const faceIn = (p: THREE.Vector3, c: THREE.Vector3) => Math.atan2(c.x - p.x, c.z - p.z);

export interface Fam {
  mom: { root: THREE.Group; body: THREE.Object3D; feet: THREE.Object3D[]; arms: THREE.Object3D[]; head: THREE.Object3D };
  girl: { root: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[]; body: THREE.Object3D; seated: THREE.Object3D[]; fore: THREE.Object3D[]; head: THREE.Object3D };
  kitty: { root: THREE.Group; head: THREE.Object3D; legs: THREE.Object3D[]; tailPivot: THREE.Object3D };
  dad: { root: THREE.Group; body: THREE.Object3D; arms: THREE.Object3D[]; head: THREE.Object3D };
  omar: Lifter;
}
export interface SizzlerHost { leave(): void; popup(t: string, big?: boolean): void; fam: Fam; family(): boolean; omarOnly(): boolean; setDuo(on: boolean): void; momOk(): boolean; karmaOk(): boolean; kittyOk(): boolean; dadOk(): boolean; omarOk(): boolean }
interface Mate { id: string; name: string; who: 'mom' | 'karma' | 'kitty' | 'bro' | 'dad' | 'omar'; obj: THREE.Object3D; seat: number; dish: number; pitch: number; lines: string[]; li: number; L?: Lifter; eatT: number }
interface Waiter { p: Person; tray: THREE.Mesh; path: THREE.Vector3[]; wait: number; job: 'idle' | 'fetch' | 'cook' | 'serve' | 'back'; yaw: number; spot: THREE.Vector3 | null }

const MOM = ['Order whatever you want. Within reason. ...Not the lobster.', 'Sit up straight. This is a five-star place.', 'Did you wash your hands? Show me.', 'You took my CAR to get here. We will talk about that at home.', 'Your father proposed to me in a place like this. He ordered for me. I hated it.'];
const KARMA = ['Can I have the lobster? Mom said no. YOU say yes.', 'They have cloth napkins. We are FANCY now.', 'I\'m taking a picture of my food for my friends. Don\'t be in it.', 'If you touch my chicken you\'re dead.', 'Is this place five stars because of the chandeliers? I counted. There are four.'];
const DAD = ['Order what you like. I am paying. ...Your mother is paying.', 'In my day a steak was a steak. No sauce, no lobster.', 'Ya salam. This meat is cooked properly. Tell the chef.', 'Omar, chew. It is not a race.', 'This is better than the wedding we went to last month.'];
const OMAR = ['Eight-ounce tri-tip. Forty-eight grams of protein. Dad, that\'s science.', 'I\'m eating for two. Me and my shoulders.', 'Karma, I\'ll trade you my broccoli for your chicken. ...No? Fair.', 'After this I\'m studying. Digestion is my break.', 'Mom, can I get a second steak? It\'s for my exam. Brain food.'];
const BRO_LINES = [
  ['Bro. Forty-eight grams of protein in the eight-ounce tri-tip. FORTY-EIGHT.', 'Rib eye, fourteen ounces. Bulk season, bro.'],
  ['Cheat meal? Bro, this IS the meal plan.', 'The trio has seventy-three grams of protein. That\'s a whole leg day.'],
  ['Herb chicken. Two hundred thirty calories. I\'m cutting for summer, bro.', 'Don\'t tempt me with the Malibu chicken. Sixty grams of fat, bro!'],
  ['I tracked this whole menu in my app before we came in.', 'Waiter! Another tri-tip! ...for the gains.'],
];

export class Sizzler {
  active = false; modal = false;
  private grp = new THREE.Group(); private hots: { id: string; box: THREE.Box3 }[] = [];
  private party: 'family' | 'alone' | 'bros' | null = null; private seatT = -1; private seated = false; private from = new THREE.Vector3();
  private order = MENU.map(() => 0); private sel = 0; private ordered = false; private served = false; private paid = false;
  private mates: Mate[] = []; private bros: Lifter[] = [];
  private plates = new THREE.Group(); private mine: { dish: number; left: number; mesh: THREE.Object3D }[] = [];
  private ate = { kcal: 0, p: 0, c: 0, f: 0 }; private bill: { who: string; dish: number }[] = [];
  private diners: { p: Person; phase: number; eatT: number }[] = []; private waiters: Waiter[] = []; private chefs: Person[] = [];
  private flames: THREE.MeshStandardMaterial[] = []; private winM = new THREE.MeshBasicMaterial({ color: '#05070c', toneMapped: false }); private steam: THREE.Points; private steamT = 0;
  private t = 0; private tuneT = 2; private clinkT = 1; private talkCd = 0;
  private hud: HTMLElement; private menuEl: HTMLElement;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, private host: SizzlerHost) {
    this.grp.position.copy(Z); this.grp.visible = false; scene.add(this.grp);
    this.buildRoom();
    this.grp.add(this.plates);
    const sg = new THREE.BufferGeometry(), sp = new Float32Array(90 * 3); for (let i = 0; i < 90; i++) sp.set([(Math.random() - 0.5) * 1.1, Math.random() * 0.6, (Math.random() - 0.5) * 1.1], i * 3);
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.steam = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#f2efe8', size: 0.018, transparent: true, opacity: 0.35, depthWrite: false }));
    this.steam.position.set(MINE.x, 0.85, MINE.z); this.steam.visible = false; this.grp.add(this.steam);
    for (const id of ['sz-mom', 'sz-karma', 'sz-kitty', 'sz-dad', 'sz-omar', 'sz-bro-0', 'sz-bro-1', 'sz-bro-2', 'sz-bro-3', 'sz-waiter', 'sz-exit']) { const h = { id, box: new THREE.Box3() }; this.hots.push(h); g.hot.push(h); }
    // HUD + menu
    this.hud = document.createElement('div'); this.hud.className = 'szhud hidden';
    this.hud.innerHTML = `<div class="szs"></div><div class="szk"><button data-z="menu">📖 Menu<kbd>O</kbd></button><button data-z="eat">🍴 Eat<kbd>E</kbd></button><button data-z="bill">🧾 Bill<kbd>B</kbd></button><button data-z="leave">🚪 Leave<kbd>G</kbd></button></div>`;
    document.body.append(this.hud);
    this.hud.querySelectorAll<HTMLButtonElement>('[data-z]').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); const a = b.dataset.z;
      if (a === 'menu') this.openMenu(); else if (a === 'eat') this.bite(); else if (a === 'bill') this.billAsk(); else this.leaveAsk();
    }));
    this.menuEl = document.createElement('div'); this.menuEl.className = 'szm hidden';
    this.menuEl.innerHTML = `<div class="szc"><div class="szh"><b>SIZZLER</b><span>★★★★★ Steakhouse · tonight's menu</span></div><div class="szl"></div><div class="szmates"></div><div class="szt"></div>
      <div class="szb"><button data-m="order">🔥 Order for the table<kbd>Enter</kbd></button><button data-m="close">Close<kbd>Esc</kbd></button></div>
      <div class="szf">↑ ↓ choose · ← → or − + amount · calories and macros per dish (Sizzler's menu figures) · prices in EGP</div></div>`;
    document.body.append(this.menuEl);
    this.menuEl.addEventListener('pointerdown', e => e.stopPropagation());
    this.menuEl.querySelector('[data-m="order"]')!.addEventListener('click', () => this.placeOrder());
    this.menuEl.querySelector('[data-m="close"]')!.addEventListener('click', () => this.closeMenu());
    addEventListener('keydown', e => {
      if (!this.active || this.g.paused || this.g.ui.open) return;
      if (this.modal) {
        const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
        if (e.code === 'Escape' || e.code === 'KeyO') { stop(); this.closeMenu(); }
        else if (e.code === 'ArrowDown' || e.code === 'KeyS') { stop(); this.sel = (this.sel + 1) % MENU.length; this.drawMenu(); }
        else if (e.code === 'ArrowUp' || e.code === 'KeyW') { stop(); this.sel = (this.sel + MENU.length - 1) % MENU.length; this.drawMenu(); }
        else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Equal' || e.code === 'NumpadAdd') { stop(); this.add(this.sel, 1); }
        else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'Minus' || e.code === 'NumpadSubtract') { stop(); this.add(this.sel, -1); }
        else if (e.code === 'Enter' || e.code === 'NumpadEnter') { stop(); this.placeOrder(); }
        else if (e.code === 'KeyM') stop(); // the music library stays shut while the menu is open
        return;
      }
      if (e.code === 'KeyO' && !e.repeat) this.openMenu(); else if (e.code === 'KeyB' && !e.repeat) this.billAsk();
    }, { capture: true });
  }

  // ------------------------------------------------------------------------------------------- the room
  private buildRoom() {
    const g = this.grp;
    const floor = tex(512, 512, c => { for (let i = 0; i < 8; i++) { const v = 40 + ((i * 37) % 5) * 6; c.fillStyle = `rgb(${v + 34},${v + 16},${v})`; c.fillRect(0, i * 64, 512, 62); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, i * 64 + 62, 512, 2); c.fillRect(((i * 173) % 512), i * 64, 2, 62); for (let k = 0; k < 30; k++) { c.fillStyle = 'rgba(0,0,0,.06)'; c.fillRect(Math.random() * 512, i * 64 + Math.random() * 60, 60 + Math.random() * 80, 1); } } }, [6, 5]);
    const damask = tex(256, 256, c => { c.fillStyle = '#4a1218'; c.fillRect(0, 0, 256, 256); c.strokeStyle = 'rgba(214,170,90,.18)'; c.lineWidth = 3; for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192]]) { c.beginPath(); c.ellipse(x, y, 34, 52, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x, y - 52); c.lineTo(x, y + 52); c.stroke(); } }, [8, 2]);
    const wood = std('#3a2116', { roughness: 0.45 }), gold = std('#c9a24a', { metalness: 1, roughness: 0.25 }), cloth = std('#f4f1ea', { roughness: 0.9 }), wall = new THREE.MeshStandardMaterial({ map: damask, roughness: 0.8 });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), new THREE.MeshStandardMaterial({ map: floor, roughness: 0.35, metalness: 0.05 })); fl.rotation.x = -Math.PI / 2; g.add(fl);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 13), std('#6b1420', { roughness: 0.95 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.005, 1.5); g.add(rug);
    box(g, 24, 0.1, 18, std('#1c1310', { roughness: 0.9 }), 0, 4.4, 0); // ceiling
    for (const [w, d, x, z] of [[24, 0.2, 0, -9], [24, 0.2, 0, 9], [0.2, 18, -12, 0], [0.2, 18, 12, 0]] as [number, number, number, number][]) {
      box(g, w, 4.4, d, wall, x, 2.2, z); box(g, Math.max(w, 0.24), 1.1, Math.max(d, 0.24), wood, x, 0.55, z); box(g, Math.max(w, 0.26), 0.06, Math.max(d, 0.26), gold, x, 1.12, z); box(g, Math.max(w, 0.26), 0.1, Math.max(d, 0.26), gold, x, 4.3, z);
    }
    // tall windows on both side walls: the night (or day) outside
    for (const sx of [-1, 1]) for (const z of [-5.5, -1.5, 2.5, 6.5]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), this.winM); w.position.set(sx * 11.88, 2.3, z); w.rotation.y = -sx * Math.PI / 2; g.add(w); box(g, 0.08, 2.8, 1.8, gold, sx * 11.86, 2.3, z).scale.set(1, 1, 1); box(g, 0.1, 2.6, 0.06, gold, sx * 11.84, 2.3, z); box(g, 0.1, 0.06, 1.6, gold, sx * 11.84, 2.3, z); }
    // the grill kitchen at the back, behind a marble pass
    box(g, 12, 1.05, 0.6, std('#e9e4dc', { roughness: 0.25 }), 0, 0.525, -7.6); box(g, 12.1, 0.05, 0.7, gold, 0, 1.07, -7.6);
    box(g, 11, 0.9, 0.7, std('#2b2b2e', { metalness: 0.6, roughness: 0.4 }), 0, 0.45, -8.55);
    for (let i = 0; i < 5; i++) { const m = glow('#ff6a1a', 2.5); this.flames.push(m); box(g, 1.6, 0.08, 0.5, m, -4 + i * 2, 0.95, -8.55); }
    box(g, 11, 0.7, 1, std('#1d1d20', { metalness: 0.8, roughness: 0.3 }), 0, 3.6, -8.4); // hood
    const sign = tex(1024, 256, c => { c.fillStyle = '#120c09'; c.fillRect(0, 0, 1024, 256); c.fillStyle = '#e8c46a'; c.font = 'bold 150px Georgia, serif'; c.textAlign = 'center'; c.fillText('SIZZLER', 512, 160); c.font = '44px Georgia, serif'; c.fillText('★ ★ ★ ★ ★   STEAKHOUSE', 512, 228); });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false })); s.position.set(0, 2.55, -8.88); g.add(s);
    const kl = new THREE.PointLight('#ff8a3c', 6, 9, 1.6); kl.position.set(0, 1.6, -8); g.add(kl);
    for (const x of [-2.5, 2.5]) { const c = buildPerson(100 + x * 7); this.chefs.push(c); c.root.position.set(x, 0, -8.05); c.root.rotation.y = 0; cyl(c.body, 0.13, 0.11, 0.26, std('#ffffff'), 0, 1.9, 0, 14); wear(c, std('#f6f6f2')); g.add(c.root); }
    // chandeliers
    for (const [x, z] of [[-5, -3], [5, -3], [-5, 4], [5, 4], [0, 0.5]] as [number, number][]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 30), gold); ring.rotation.x = Math.PI / 2; ring.position.set(x, 3.5, z); g.add(ring);
      cyl(g, 0.01, 0.01, 0.9, gold, x, 3.95, z, 6);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glow('#ffd9a0', 3)); b.position.set(x + Math.cos(a) * 0.55, 3.58, z + Math.sin(a) * 0.55); g.add(b); }
      const l = new THREE.PointLight('#ffc98a', 7, 11, 1.4); l.position.set(x, 3.3, z); g.add(l);
    }
    g.add(new THREE.HemisphereLight('#ffe2c4', '#2a1612', 0.55));
    // the front: glass doors, the maître d's stand, a wine wall
    for (const sx of [-1, 1]) box(g, 1.1, 2.6, 0.06, std('#9fb4c4', { transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.4 }), sx * 0.6, 1.3, 8.86);
    box(g, 2.6, 0.12, 0.3, gold, 0, 2.66, 8.85);
    box(g, 0.9, 1.15, 0.55, wood, -2.8, 0.575, 7.8); box(g, 0.95, 0.04, 0.6, gold, -2.8, 1.17, 7.8); cyl(g, 0.08, 0.1, 0.25, glow('#ffd9a0', 2), -2.6, 1.32, 7.75, 12);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { box(g, 0.08, 0.32, 0.08, std(['#3b0d16', '#1d2b16', '#5c1a1a'][(i + j) % 3], { roughness: 0.2 }), 11.7, 0.9 + j * 0.55, -8 + i * 0.32 + 0.16).rotation.z = Math.PI / 2; }
    box(g, 0.3, 3.2, 2.2, wood, 11.75, 1.8, -7.1);
    for (const [x, z] of [[-11, 8], [11, 8], [-11, -8.2]] as [number, number][]) { cyl(g, 0.25, 0.2, 0.6, std('#2a2a2a'), x, 0.3, z, 14); const pl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), std('#2f5a2a', { roughness: 0.9 })); pl.position.set(x, 1.0, z); pl.scale.y = 1.4; g.add(pl); }
    // tables: white cloth, a candle, chairs
    const chair = (x: number, z: number, yaw: number) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = yaw; box(c, 0.46, 0.06, 0.46, std('#7a1622', { roughness: 0.7 }), 0, 0.46, 0); box(c, 0.46, 0.62, 0.06, wood, 0, 0.8, -0.22); for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) box(c, 0.04, 0.44, 0.04, wood, a, 0.22, b); g.add(c); };
    const table = (x: number, z: number, r: number) => {
      cyl(g, r, r, 0.04, cloth, x, 0.76, z, 32); cyl(g, r + 0.02, r + 0.06, 0.5, cloth, x, 0.52, z, 32); cyl(g, 0.12, 0.2, 0.3, wood, x, 0.15, z, 12);
      cyl(g, 0.03, 0.03, 0.12, std('#f6efe0'), x, 0.84, z, 8); const fl2 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), glow('#ffb44a', 4)); fl2.position.set(x, 0.92, z); g.add(fl2);
      cyl(g, 0.04, 0.05, 0.12, std('#ddeef5', { transparent: true, opacity: 0.5 }), x + 0.15, 0.84, z - 0.1, 10); const rose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), std('#b3122a')); rose.position.set(x + 0.15, 0.94, z - 0.1); g.add(rose);
    };
    table(MINE.x, MINE.z, 1.05); SEAT_ANG.forEach(a => { const p = seatAt(a); chair(p.x, p.z, faceIn(p, MINE)); });
    const plateM = std('#fbfbfb', { roughness: 0.3 }), meat = std('#5a2e1a', { roughness: 0.8 });
    TABLES.forEach(([x, z], ti) => {
      table(x, z, 0.85); const c = new THREE.Vector3(x, 0, z);
      [0, 1, 2, 3].forEach(k => {
        const a = (k / 4) * Math.PI * 2 + 0.3, p = new THREE.Vector3(x + Math.sin(a) * 1.22, 0, z + Math.cos(a) * 1.22); chair(p.x, p.z, faceIn(p, c));
        if ((ti * 7 + k * 3) % 5 === 4) return; // an empty chair here and there
        const d = buildPerson(ti * 10 + k + 3); d.root.position.copy(p); d.root.rotation.y = faceIn(p, c); g.add(d.root); this.diners.push({ p: d, phase: ti * 1.7 + k, eatT: (ti + k) % 4 });
        const pp = new THREE.Vector3(x + Math.sin(a) * 0.55, 0, z + Math.cos(a) * 0.55); cyl(g, 0.17, 0.17, 0.02, plateM, pp.x, 0.79, pp.z, 20); box(g, 0.14, 0.035, 0.09, meat, pp.x, 0.81, pp.z);
      });
    });
    // waiters: black vest, white sleeves, bow tie, a silver tray
    for (let i = 0; i < 2; i++) {
      const p = buildPerson(70 + i * 13); const vest = std('#141416'), white = std('#f7f7f5');
      wear(p, white); p.top[0].material = vest; box(p.body, 0.12, 0.05, 0.02, std('#0b0b0b'), 0, 1.48, 0.135);
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 20), std('#cfd3d6', { metalness: 0.9, roughness: 0.2 })); tray.position.set(0.32, 1.25, 0.25); tray.visible = false; p.body.add(tray);
      p.root.position.copy(i ? AIS : K); g.add(p.root);
      this.waiters.push({ p, tray, path: [], wait: 1 + i * 3, job: 'idle', yaw: 0, spot: null });
    }
  }

  // ------------------------------------------------------------------------------------------- in and out
  enter() {
    this.active = true; this.grp.visible = true; this.modal = false; this.party = null; this.seated = false; this.seatT = -1;
    this.order.fill(0); this.sel = 0; this.ordered = this.served = this.paid = false; this.ate = { kcal: 0, p: 0, c: 0, f: 0 }; this.bill = []; this.clearPlates();
    const P = this.P; P.pos.set(Z.x, 0, Z.z + 8.1); P.yaw = 0; P.pitch = -0.06; P.frozen = true; P.eyeOverride = null; P.lift = 0; P.roll = 0;
    this.scene.fog = null; this.hud.classList.remove('hidden'); this.drawHud();
    this.waiters.forEach((w, i) => { w.path = []; w.spot = null; w.wait = 1 + i * 3; w.job = 'idle'; w.tray.visible = false; w.p.root.position.copy(i ? AIS : K); });
    this.setHot('sz-exit', new THREE.Vector3(0, 1.3, 8.8), new THREE.Vector3(2.4, 2.6, 0.5));
    this.A.tune(null, [523, 659, 784, 1047], 0.22, 0.04, 'sine');
    this.host.setDuo(false);
    if (this.host.family()) { setTimeout(() => { if (!this.active || this.party) return; this.say('The maître d\'', 'Good evening! A table for the whole family? Right this way.', 1.0); this.sit('family'); }, 700); return; }
    const fam = this.famNames(), duo = this.host.omarOnly();
    const opts = duo ? ['Omar and me (a table for two)', fam ? `Call the family to meet us (${fam})` : ''] : [fam ? `With the family (${fam})` : '', 'Just me', 'Me and the gym bros (they\'re already here)'];
    const kinds: ('duo' | 'family' | 'alone' | 'bros')[] = duo ? ['duo', 'family'] : ['family', 'alone', 'bros'];
    const map: ('duo' | 'family' | 'alone' | 'bros')[] = []; const shown: string[] = []; opts.forEach((o, i) => { if (o) { shown.push(o); map.push(kinds[i]); } });
    const pick = (k: 'duo' | 'family' | 'alone' | 'bros') => { if (k === 'duo') { this.host.setDuo(true); this.sit('family'); } else this.sit(k); };
    setTimeout(() => {
      if (!this.active || this.party) return;
      this.say('The maître d\'', 'Good evening, and welcome to Sizzler. A table for how many tonight?', 1.0);
      this.g.ui.choose('Welcome to Sizzler ★★★★★. A table for…', shown, i => { if (this.active && !this.party) pick(i >= 0 ? map[i] : map[0]); }, 20000);
    }, 700);
  }
  exit() {
    if (!this.active && !this.grp.visible) return;
    this.active = false; this.grp.visible = false; this.modal = false; this.menuEl.classList.add('hidden'); this.hud.classList.add('hidden'); document.body.classList.remove('squishing');
    this.hots.forEach(h => h.box.makeEmpty());
    const P = this.P; P.frozen = false; P.eyeOverride = null;
    const f = this.host.fam; f.mom.body.position.y = 0; f.mom.feet.forEach(x => (x.visible = true)); f.mom.arms.forEach(a => a.rotation.set(0, 0, 0)); f.girl.legs.forEach(l => (l.rotation.x = 0)); f.girl.arms.forEach(a => a.rotation.set(0, 0, 0));
    f.dad.body.position.y = 0; f.dad.arms.forEach(a => a.rotation.set(0, 0, 0)); f.omar.root.scale.setScalar(1);
    for (const m of this.mates) if (m.who !== 'bro') { this.scene.attach(m.obj); m.obj.visible = false; }
    this.bros.forEach(b => (b.root.visible = false));
    this.mates = []; this.party = null;
  }
  private famNames() {
    const n = [this.host.momOk() ? 'Mom' : '', this.host.dadOk() ? 'Dad' : '', this.host.omarOk() ? 'Omar' : '', this.host.karmaOk() ? 'Karma' : '', this.host.kittyOk() ? 'the kitty' : ''].filter(Boolean);
    return n.length ? n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : '';
  }
  private setHot(id: string, c: THREE.Vector3, size: THREE.Vector3) { this.hots.find(h => h.id === id)!.box.setFromCenterAndSize(c.clone().add(Z), size); }

  /** The maître d' walks you to the front table; whoever you came with is already sitting there. */
  private sit(party: 'family' | 'alone' | 'bros') {
    this.party = party; this.mates = [];
    const f = this.host.fam;
    const place = (o: THREE.Object3D, s: number, y: number) => { const p = seatAt(SEAT_ANG[s]); this.grp.add(o); o.position.set(p.x, y, p.z); o.rotation.set(0, faceIn(p, MINE), 0); o.visible = true; };
    if (party === 'family') {
      if (this.host.momOk()) { place(f.mom.root, 3, 0.05); f.mom.body.position.y = -0.48; f.mom.feet.forEach(x => (x.visible = false)); f.mom.arms.forEach(a => a.rotation.set(-0.7, 0, 0)); this.mates.push({ id: 'sz-mom', name: 'Mom', who: 'mom', obj: f.mom.root, seat: 3, dish: 11, pitch: 1.0, lines: MOM, li: 0, eatT: 2 }); }
      if (this.host.karmaOk()) { place(f.girl.root, 4, 0); f.girl.legs.forEach(l => (l.rotation.x = -1.45)); f.girl.arms.forEach(a => a.rotation.set(-0.8, 0, 0)); this.mates.push({ id: 'sz-karma', name: 'Karma', who: 'karma', obj: f.girl.root, seat: 4, dish: 8, pitch: 1.35, lines: KARMA, li: 0, eatT: 0 }); }
      if (this.host.dadOk()) { place(f.dad.root, 5, 0.05); f.dad.body.position.y = -0.48; f.dad.arms.forEach(a => a.rotation.set(-0.8, 0, 0)); this.mates.push({ id: 'sz-dad', name: 'Dad', who: 'dad', obj: f.dad.root, seat: 5, dish: 3, pitch: 0.6, lines: DAD, li: 0, eatT: 3 }); }
      if (this.host.omarOk()) { const L = f.omar; place(L.root, 2, -0.29); L.root.scale.setScalar(1); L.showTag(false); L.target = this.broPose(0); this.mates.push({ id: 'sz-omar', name: 'Omar', who: 'omar', obj: L.root, seat: 2, dish: 1, pitch: 0.78, lines: OMAR, li: 0, L, eatT: 1.5 }); }
      if (this.host.kittyOk()) { place(f.kitty.root, 1, 0.5); this.mates.push({ id: 'sz-kitty', name: 'The kitty', who: 'kitty', obj: f.kitty.root, seat: 1, dish: 0, pitch: 1, lines: [], li: 0, eatT: 1 }); }
    } else if (party === 'bros') {
      if (!this.bros.length) BROS.forEach(look => { const L = new Lifter(look); L.pump = { chest: 0.55, back: 0.6, shoulders: 0.5, biceps: 0.6, triceps: 0.5, legs: 0.45, abs: 0.5 }; this.bros.push(L); });
      const dishes = [2, 7, 9, 1];
      this.bros.forEach((L, i) => { const s = [1, 2, 3, 4][i]; place(L.root, s, -0.29); L.showTag(true); L.target = this.broPose(0); this.mates.push({ id: 'sz-bro-' + i, name: L.look.name!, who: 'bro', obj: L.root, seat: s, dish: dishes[i], pitch: 0.72 + i * 0.06, lines: BRO_LINES[i], li: 0, L, eatT: i }); });
    }
    this.from.copy(this.P.pos); this.seatT = 0;
    const hello = party === 'family' ? (this.host.momOk() ? ['Mom', 'There you are. Sit. And put your phone away, this is a nice place.'] : this.host.karmaOk() ? ['Karma', 'FINALLY. I\'m starving. I\'m ordering the most expensive thing.'] : this.host.omarOk() ? ['Omar', 'Table for two, bro. Steak, double. We earned it.'] : null)
      : party === 'bros' ? [this.bros[0].look.name!, 'BROOO! Post-workout feast! We already know what we\'re ordering.'] : ['The maître d\'', 'Right this way. Our best table, by the grill.'];
    if (hello) setTimeout(() => this.say(hello[0], hello[1], hello[0] === 'Mom' ? 1 : hello[0] === 'Karma' ? 1.35 : hello[0] === 'Omar' ? 0.78 : 0.75), 600);
    if (party === 'family' && this.host.kittyOk()) setTimeout(() => this.A.meow(this.worldOf(seatAt(SEAT_ANG[1])).setY(0.9)), 2600);
  }
  private broPose(eat: number): Joints { return { sh: [-0.55 - eat * 0.6, 0, -0.14], shL: [-0.5, 0, 0.14], el: [-0.95 - eat * 0.7, 0, 0], elL: [-0.9, 0, 0], torso: [0.1, 0, 0], head: [0.1 + eat * 0.15, 0, 0], hip: [-1.5, -1.5], knee: [1.5, 1.5] }; }
  private worldOf(v: THREE.Vector3) { return v.clone().add(Z); }

  // ------------------------------------------------------------------------------------------- the menu
  private openMenu() {
    if (!this.active || !this.seated || this.modal) return;
    if (this.served && this.mine.length) { this.g.ui.toast('Finish what\'s on your plate first (E to eat).'); return; }
    this.modal = true; this.order.fill(0); this.drawMenu(); this.menuEl.classList.remove('hidden'); document.body.classList.add('squishing');
    if (document.pointerLockElement) document.exitPointerLock();
  }
  private closeMenu() { if (!this.modal) return; this.modal = false; this.menuEl.classList.add('hidden'); document.body.classList.remove('squishing'); this.g.ui.onLock(); }
  private add(i: number, d: number) { this.order[i] = Math.max(0, Math.min(4, this.order[i] + d)); this.sel = i; if (d > 0) this.A.click(this.P.camera.position, 1800, 0.12); this.drawMenu(); }
  private drawMenu() {
    const list = this.menuEl.querySelector('.szl')!;
    list.innerHTML = MENU.map((m, i) => `<div class="szr${i === this.sel ? ' sel' : ''}${this.order[i] ? ' on' : ''}" data-i="${i}"><div class="szn"><b>${esc(m.name)}</b><span>${esc(m.desc)}</span></div>
      <div class="szmac"><i class="k">${m.kcal} kcal</i><i>P ${m.p} g</i><i>C ${m.c} g</i><i>F ${m.f} g</i></div><div class="szp">${fmt(m.egp)} EGP</div>
      <div class="szq"><button data-a="-" data-i="${i}">−</button><em>${this.order[i]}</em><button data-a="+" data-i="${i}">+</button></div></div>`).join('');
    list.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); this.add(+b.dataset.i!, b.dataset.a === '+' ? 1 : -1); }));
    list.querySelectorAll<HTMLElement>('.szr').forEach(r => r.addEventListener('click', () => { this.sel = +r.dataset.i!; this.drawMenu(); }));
    list.querySelector('.szr.sel')?.scrollIntoView({ block: 'nearest' });
    const sum = this.order.reduce((s, q, i) => ({ n: s.n + q, kcal: s.kcal + q * MENU[i].kcal, p: s.p + q * MENU[i].p, c: s.c + q * MENU[i].c, f: s.f + q * MENU[i].f, egp: s.egp + q * MENU[i].egp }), { n: 0, kcal: 0, p: 0, c: 0, f: 0, egp: 0 });
    this.menuEl.querySelector('.szt')!.innerHTML = sum.n ? `<b>Your order:</b> ${sum.n} dish${sum.n > 1 ? 'es' : ''} · <b>${fmt(sum.kcal)} kcal</b> · P ${sum.p} g · C ${sum.c} g · F ${sum.f} g · ${fmt(sum.egp)} EGP` : 'Pick something: + on a dish (or → on the highlighted one).';
    const mates = this.ordered ? [] : this.mates.map(m => `${m.who === 'kitty' ? 'The kitty' : esc(m.name)}: ${esc(MENU[m.dish].name)}${m.who === 'kitty' ? ', cut small' : ''}`);
    this.menuEl.querySelector('.szmates')!.textContent = mates.length ? 'The table is having: ' + mates.join(' · ') : '';
  }
  private placeOrder() {
    if (!this.order.some(q => q)) { this.g.ui.toast('Pick at least one dish first.'); return; }
    const first = !this.ordered; this.closeMenu();
    this.order.forEach((q, i) => { for (let k = 0; k < q; k++) this.bill.push({ who: 'You', dish: i }); });
    if (first) this.mates.forEach(m => this.bill.push({ who: m.name, dish: m.dish }));
    const myP = this.order.reduce((s, q, i) => s + q * MENU[i].p, 0), myK = this.order.reduce((s, q, i) => s + q * MENU[i].kcal, 0);
    this.ordered = true; this.served = false; this.pending = this.order.slice(); this.pendingMates = first;
    const w = this.waiters[0]; w.job = 'fetch'; w.path = (w.spot ? this.route(w.spot, false) : []).concat([K.clone()]); w.spot = null; w.wait = 0;
    this.say('The waiter', 'Excellent choice. Coming right up, sizzling.', 0.95);
    const bro = this.mates.find(m => m.who === 'bro'), mom = this.mates.find(m => m.who === 'mom'), karma = this.mates.find(m => m.who === 'karma');
    setTimeout(() => {
      if (!this.active) return;
      if (bro) this.say(bro.name, myP >= 60 ? `${myP} grams of protein?! That's my boy! GAINS!` : `Only ${myP} grams of protein, bro? Add a steak. Add TWO steaks.`, bro.pitch);
      else if (mom) this.say('Mom', myK > 1200 ? `${fmt(myK)} calories?! Who is going to carry you to the car?` : 'Good. A sensible order. I raised you well.', 1);
      else if (karma) this.say('Karma', 'Malibu chicken for me. With the CHEESE. Don\'t look at my calories.', 1.35);
    }, 2200);
  }
  private pending: number[] = []; private pendingMates = false;
  private mineSpot() { return new THREE.Vector3(0, 0, 2.6); }
  /** Kitchen → a spot by a table, through the aisles (local coords). fromKitchen=true starts at the pass. */
  private route(spot: THREE.Vector3, fromKitchen = true) {
    const pts: THREE.Vector3[] = [AIS.clone()];
    if (spot.z < -3) pts.push(new THREE.Vector3(spot.x, 0, -6.4));
    else if (Math.abs(spot.x) > 5 && spot.z > 3) pts.push(MID.clone(), new THREE.Vector3(Math.sign(spot.x) * 5.1, 0, -1.3));
    else pts.push(MID.clone(), new THREE.Vector3(spot.x, 0, -1.3));
    pts.push(spot.clone()); if (!fromKitchen) pts.reverse(); return pts;
  }
  private serve() {
    // your dishes, side by side in front of your chair; the table's in front of theirs
    const mySeat = SEAT_ANG[0], n = this.pending.reduce((s, q) => s + q, 0); let k = 0;
    this.pending.forEach((q, i) => { for (let j = 0; j < q; j++) { const side = (k - (n - 1) / 2) * 0.4, base = seatAt(mySeat, 0.62); const m = this.food(MENU[i].food); m.position.set(base.x + side, 0, base.z); this.plates.add(m); this.mine.push({ dish: i, left: BITES, mesh: m }); k++; } });
    if (this.pendingMates) for (const m of this.mates) { const p = seatAt(SEAT_ANG[m.seat], 0.62); const f = this.food(MENU[m.dish].food); f.position.set(p.x, 0, p.z); if (m.who === 'kitty') f.scale.setScalar(0.7); this.plates.add(f); }
    this.served = true; this.steam.visible = true; this.steamT = 30;
    this.A.sizzle(this.worldOf(MINE).setY(0.9), 5, 0.55);
    this.host.popup('🔥 SIZZLING!', true); this.drawHud();
    const kitty = this.mates.find(m => m.who === 'kitty'); if (kitty) setTimeout(() => this.A.purr(), 1500);
    this.g.ui.toast('E to eat (look at someone and E to talk) · O order more · B bill');
  }
  private food(kind: Food) {
    const g = new THREE.Group();
    cyl(g, 0.2, 0.18, 0.02, std('#fbfbfb', { roughness: 0.25 }), 0, 0.79, 0, 24); cyl(g, 0.205, 0.205, 0.004, std('#c9a24a', { metalness: 1, roughness: 0.3 }), 0, 0.802, 0, 24);
    const steak = () => { const s = box(g, 0.15, 0.035, 0.1, std('#5b2b17', { roughness: 0.75 }), -0.03, 0.82, 0); for (let i = 0; i < 3; i++) box(s, 0.01, 0.002, 0.1, std('#1c0d06'), -0.05 + i * 0.05, 0.018, 0).rotation.y = 0.5; return s; };
    const chick = (x: number) => { box(g, 0.13, 0.03, 0.09, std('#d29a3c', { roughness: 0.8 }), x, 0.82, 0.02); box(g, 0.11, 0.008, 0.07, std('#f3dd8a', { roughness: 0.5 }), x, 0.84, 0.02); };
    const shrimp = (x: number, n: number) => { for (let i = 0; i < n; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.011, 6, 10, Math.PI * 1.4), std('#e8a04a', { roughness: 0.8 })); s.position.set(x + (i % 3) * 0.04 - 0.04, 0.82, 0.04 - Math.floor(i / 3) * 0.05); s.rotation.x = -Math.PI / 2; g.add(s); } };
    const lob = (x: number) => { const l = box(g, 0.05, 0.035, 0.13, std('#c8321e', { roughness: 0.6 }), x, 0.825, 0); box(l, 0.04, 0.012, 0.11, std('#f6ead2'), 0, 0.02, 0); };
    if (kind === 'steak') { steak().scale.set(1.25, 1.2, 1.25); cyl(g, 0.035, 0.035, 0.03, std('#3e7a2c'), 0.09, 0.82, 0.04, 8); }
    else if (kind === 'combo') { steak(); chick(0.08); }
    else if (kind === 'surf') { steak(); lob(0.1); }
    else if (kind === 'trio') { steak(); chick(0.08); shrimp(0.02, 3); }
    else if (kind === 'chicken') { chick(-0.02); chick(0.07); }
    else if (kind === 'herb') { box(g, 0.15, 0.03, 0.1, std('#e3c08a', { roughness: 0.7 }), 0, 0.82, 0); for (let i = 0; i < 6; i++) box(g, 0.012, 0.004, 0.012, std('#2f6b25'), -0.05 + Math.random() * 0.1, 0.838, -0.03 + Math.random() * 0.06); }
    else if (kind === 'shrimp') shrimp(0, 6);
    else if (kind === 'salmon') { box(g, 0.15, 0.03, 0.08, std('#ef8a6a', { roughness: 0.6 }), 0, 0.82, 0); cyl(g, 0.03, 0.03, 0.006, std('#f6e15a'), 0.09, 0.84, 0.04, 10); }
    else { lob(-0.04); lob(0.05); }
    return g;
  }
  private clearPlates() { for (const c of [...this.plates.children]) this.plates.remove(c); this.mine = []; this.steam.visible = false; }

  // ------------------------------------------------------------------------------------------- eating, talking, paying
  private bite() {
    if (!this.seated) return;
    const d = this.mine[0];
    if (!d) { if (!this.ordered) this.openMenu(); else if (!this.served) this.g.ui.toast('The waiter is on his way with it. Smell that grill.'); else this.g.ui.toast('Clean plate. O to order more, B for the bill.'); return; }
    const m = MENU[d.dish]; d.left--;
    this.g.body?.eat(m.kcal / BITES, m.name);
    this.ate.kcal += m.kcal / BITES; this.ate.p += m.p / BITES; this.ate.c += m.c / BITES; this.ate.f += m.f / BITES;
    this.A.munch(); const k = Math.max(0.15, d.left / BITES); d.mesh.children.slice(2).forEach(c => c.scale.set(k, 1, k));
    this.host.popup(`+${Math.round(m.kcal / BITES)} kcal · +${Math.round(m.p / BITES)} g protein`);
    if (d.left <= 0) { d.mesh.children.slice(2).forEach(c => (c.visible = false)); this.mine.shift(); if (!this.mine.length) this.cleanPlate(); }
    this.drawHud();
  }
  private cleanPlate() {
    this.host.popup('CLEAN PLATE', true);
    const bro = this.mates.find(m => m.who === 'bro'), mom = this.mates.find(m => m.who === 'mom'), karma = this.mates.find(m => m.who === 'karma');
    setTimeout(() => {
      if (!this.active) return;
      if (bro) this.say(bro.name, `${Math.round(this.ate.p)} grams of protein down! Tomorrow we hit chest AND back!`, bro.pitch);
      else if (mom) this.say('Mom', 'You ate everything. Good. Now you can carry the leftovers... there are no leftovers.', 1);
      else if (karma) this.say('Karma', 'You ate SO fast. Are you a dog? ...Can I have dessert?', 1.35);
      else this.say('The waiter', 'Compliments to the grill, I take it? Shall I bring the bill?', 0.95);
    }, 900);
  }
  private talk(m: Mate) {
    if (m.who === 'kitty') { const p = m.obj.getWorldPosition(new THREE.Vector3()).setY(0.9); if (Math.random() < 0.5) this.A.meow(p); else this.A.purr(); this.g.ui.say(this.served ? 'The kitty stares at your steak without blinking. Then at you. Then at the steak.' : 'The kitty sits on her own velvet chair like she owns the restaurant.'); return; }
    this.say(m.name, m.lines[m.li % m.lines.length], m.pitch); m.li++;
  }
  /** Table talk: written by the chat AI from what everyone (you too) said lately; the scripted lines if it can't. */
  private banter(m: Mate) {
    const p = personaFor(m.name), all = this.mates.map(x => personaFor(x.name)).filter((x): x is Persona => !!x);
    const doing = this.served ? 'eating dinner together' : this.ordered ? 'waiting for the food' : 'looking at the menu';
    const ok = !!p && !!this.g.talk?.banter(p, all, 'a table at Sizzler, a five-star steakhouse in Cairo', doing, (q, text) => {
      const mm = this.mates.find(x => personaFor(x.name) === q); if (this.active && this.seated && mm) this.say(mm.name, text, mm.pitch);
    });
    if (!ok) this.talk(m);
  }
  private say(who: string, text: string, pitch: number) { this.g.ui.say(`${who}: "${text}"`); speak(text, { who, lang: 'en', pitch, rate: 1.05, volume: 0.8 }); }
  billAsk() {
    if (!this.seated) return;
    if (!this.bill.length) { this.g.ui.toast('Nothing ordered yet. O for the menu.'); return; }
    const total = this.bill.reduce((s, b) => s + MENU[b.dish].egp, 0), n = this.bill.length;
    const payer = this.party === 'family' && this.host.momOk() ? 'Mom pays. (She will mention the car later.)' : this.party === 'bros' ? `Split five ways: ${fmt(total / 5)} EGP each.` : 'On your own card.';
    this.g.ui.choose(`The bill: ${n} dish${n > 1 ? 'es' : ''} · ${fmt(total)} EGP. ${payer} You ate ${fmt(this.ate.kcal)} kcal · P ${Math.round(this.ate.p)} g · C ${Math.round(this.ate.c)} g · F ${Math.round(this.ate.f)} g.`, ['Pay and leave a big tip', 'Not yet'], i => {
      if (i !== 0) return; this.paid = true; this.A.chime(); this.host.popup('PAID · thank you!', true);
      this.say('The waiter', 'Thank you so much. We hope to see you again at Sizzler.', 0.95); this.drawHud();
      if (this.party === 'bros') setTimeout(() => this.say(this.bros[2].look.name!, 'Bro, did you just pay for the trio? I owe you a pre-workout.', 0.84), 2000);
    }, 15000);
  }
  leaveAsk() {
    if (!this.active || this.modal) return;
    const unpaid = this.bill.length > 0 && !this.paid, left = this.mine.length > 0;
    this.g.ui.choose(unpaid ? 'Leave Sizzler? The bill gets paid on the way out.' : left ? 'Leave? There\'s still food on your plate.' : 'Leave Sizzler and go back to the car?', ['Back to the car', 'Stay'], i => {
      if (i !== 0) return;
      if (unpaid) { this.paid = true; this.A.chime(); }
      if (this.party === 'family' && this.host.momOk()) this.say('Mom', this.host.family() ? 'Lovely dinner. Everybody say thank you to the waiter.' : 'Straight home after this. And drive SLOWLY. With my car.', 1);
      else if (this.party === 'family' && this.host.omarOk()) this.say('Omar', 'Bulk dinner complete. Good call, bro.', 0.78);
      else if (this.party === 'bros') this.say(this.bros[0].look.name!, 'Good feast, bros! Gym at six! SIX!', 0.72);
      this.host.leave();
    }, 12000);
  }
  /** Staff you can talk to (talk.ts). */
  talkers(): Talker[] {
    if (!this.active) return [];
    return [...this.waiters.map((w, i) => personTalker('sz-waiter-' + i, w.p, i ? PERSONAS.waiter : PERSONAS.maitre, w.job === 'serve' ? 'carrying plates to a table' : 'looking after the guests')), ...this.chefs.map((p, i) => personTalker('sz-chef-' + i, p, PERSONAS.chef, 'grilling steaks'))].filter((t): t is Talker => !!t);
  }
  prompt(id: string) {
    const m = this.mates.find(x => x.id === id); if (m) return m.who === 'kitty' ? 'Pet · the kitty' : `Talk · ${m.name}`;
    if (id === 'sz-waiter') return this.seated ? 'Call the waiter · order more' : 'The waiter';
    if (id === 'sz-exit') return 'Leave · back to the car';
    return '';
  }
  interact(id: string) {
    if (this.modal || !this.active) return;
    const m = this.mates.find(x => x.id === id); if (m) return this.talk(m);
    if (id === 'sz-waiter') { if (this.seated) this.openMenu(); return; }
    if (id === 'sz-exit') return this.leaveAsk();
    if (this.seated) this.bite();
  }
  private drawHud() {
    const s = this.hud.querySelector('.szs')!, a = this.ate;
    s.innerHTML = `<b>SIZZLER ★★★★★</b><span>Tonight: <b>${fmt(a.kcal)} kcal</b> · P ${Math.round(a.p)} g · C ${Math.round(a.c)} g · F ${Math.round(a.f)} g</span>${this.mine.length ? `<span>On your plate: ${esc(MENU[this.mine[0].dish].name)} (${this.mine[0].left}/${BITES} bites)</span>` : this.ordered && !this.served ? '<span>Your order is on the grill…</span>' : ''}${this.paid ? '<span>Bill paid ✓</span>' : ''}`;
  }

  // ------------------------------------------------------------------------------------------- per frame
  update(dt: number) {
    if (!this.active) return;
    this.t += dt; const t = this.t, P = this.P;
    // the window colour follows Cairo's sky (the outing updates scene.background while you're in here)
    this.winM.color.copy(this.scene.background as THREE.Color).multiplyScalar(0.85);
    this.flames.forEach((m, i) => (m.emissiveIntensity = 2 + Math.sin(t * 9 + i * 1.7) * 0.7 + Math.sin(t * 23 + i) * 0.4));
    // the walk to your table
    if (this.seatT >= 0) {
      this.seatT += dt; const k = Math.min(1, this.seatT / 2.4), e = k * k * (3 - 2 * k), dest = this.worldOf(seatAt(SEAT_ANG[0], R_MINE + 0.05));
      P.pos.lerpVectors(this.from, dest, e); P.yaw += (0 - P.yaw) * Math.min(1, dt * 3); P.eyeOverride = 1.6 - e * 0.45;
      if (k >= 1) { this.seatT = -1; this.seated = true; P.eyeOverride = 1.15; this.drawHud(); setTimeout(() => { if (this.active && !this.ordered) { this.say('The waiter', 'Good evening. Your menus. The grill is very hot tonight.', 0.95); this.openMenu(); } }, 700); }
    }
    // diners: eating, talking with their hands
    for (const d of this.diners) {
      posePerson(d.p, 'sit', t, d.phase); d.eatT -= dt;
      if (d.eatT < 0) { const a = d.p.arms[1]; a.rotation.x = -1.25 + Math.sin(t * 6) * 0.15; if (d.eatT < -1.4) d.eatT = 3 + ((d.phase * 13) % 5); }
    }
    for (const c of this.chefs) { c.arms[0].rotation.x = -1.0 + Math.sin(t * 5 + c.root.position.x) * 0.35; c.arms[1].rotation.x = -0.8 + Math.sin(t * 4.3) * 0.25; c.head.rotation.x = 0.3; }
    // waiters
    this.waiters.forEach((w, i) => this.waiterStep(w, i, dt));
    const w0 = this.waiters[0].p.root.position; this.setHot('sz-waiter', w0.clone().setY(1.0), new THREE.Vector3(0.8, 2, 0.8));
    // your table
    for (const m of this.mates) {
      const wp = m.obj.getWorldPosition(new THREE.Vector3());
      this.setHot(m.id, wp.clone().sub(Z).setY(m.who === 'kitty' ? 0.75 : 1.05), m.who === 'kitty' ? new THREE.Vector3(0.5, 0.5, 0.5) : new THREE.Vector3(0.75, 1.3, 0.75));
      m.eatT -= dt; const eating = this.served && m.eatT < 0;
      if (m.eatT < -1.2) m.eatT = 2.5 + Math.random() * 3;
      if (m.L) { m.L.target = this.broPose(eating ? 0.5 + Math.sin(t * 7) * 0.5 : 0); m.L.update(dt); }
      else if (m.who === 'mom') { this.host.fam.mom.arms[1].rotation.x = eating ? -1.3 + Math.sin(t * 6) * 0.15 : -0.7; this.host.fam.mom.head.rotation.y = Math.sin(t * 0.4) * 0.35; }
      else if (m.who === 'dad') { this.host.fam.dad.arms[1].rotation.x = eating ? -1.3 + Math.sin(t * 6) * 0.15 : -0.8; this.host.fam.dad.head.rotation.y = Math.sin(t * 0.3 + 2) * 0.3; }
      else if (m.who === 'karma') { this.host.fam.girl.arms[0].rotation.x = eating ? -1.4 + Math.sin(t * 7) * 0.2 : -0.8; }
      else if (m.who === 'kitty') { this.host.fam.kitty.head.rotation.x = this.served ? Math.sin(t * 3) * 0.2 - 0.2 : 0; }
    }
    // the bros talk macros now and then (only to you, in their normal voices)
    this.talkCd -= dt;
    if (this.seated && !this.modal && this.talkCd <= 0 && this.mates.length) { this.talkCd = 22 + Math.random() * 14; const m = this.mates[Math.floor(Math.random() * this.mates.length)]; if (m.who !== 'kitty') this.banter(m); else this.A.meow(m.obj.getWorldPosition(new THREE.Vector3()).setY(0.9)); }
    if (this.steamT > 0) { this.steamT -= dt; const pos = this.steam.geometry.getAttribute('position') as THREE.BufferAttribute, a = pos.array as Float32Array; for (let i = 1; i < a.length; i += 3) { a[i] += dt * 0.3; if (a[i] > 0.6) a[i] = 0; } pos.needsUpdate = true; (this.steam.material as THREE.PointsMaterial).opacity = Math.min(0.35, this.steamT / 10); if (this.steamT <= 0) this.steam.visible = false; }
    // a soft piano and cutlery around the room
    this.tuneT -= dt; if (this.tuneT <= 0) { this.tuneT = 7 + Math.random() * 4; const roots = [262, 294, 330, 349, 392]; const r = roots[Math.floor(Math.random() * roots.length)]; this.A.tune(null, [r, r * 1.25, r * 1.5, r * 2, r * 1.5, r * 1.25], 0.34, 0.018, 'sine'); }
    this.clinkT -= dt; if (this.clinkT <= 0) { this.clinkT = 1.2 + Math.random() * 2.5; const d = this.diners[Math.floor(Math.random() * this.diners.length)]; if (d) this.A.click(d.p.root.getWorldPosition(new THREE.Vector3()).setY(0.8), 5200 + Math.random() * 1500, 0.05); }
  }
  private waiterStep(w: Waiter, i: number, dt: number) {
    const r = w.p.root, t = this.t;
    if (w.path.length) {
      const to = w.path[0], d = to.clone().sub(r.position); d.y = 0; const dist = d.length();
      if (dist < 0.08) { w.path.shift(); }
      else { r.position.addScaledVector(d.normalize(), Math.min(dist, 1.5 * dt)); const yaw = Math.atan2(d.x, d.z); let dy = yaw - w.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); w.yaw += dy * Math.min(1, dt * 8); r.rotation.y = w.yaw; }
      posePerson(w.p, 'walk', t, i); if (w.tray.visible) w.p.arms[1].rotation.set(-1.4, 0, 0.1);
      return;
    }
    posePerson(w.p, 'stand', t, i); if (w.tray.visible) w.p.arms[1].rotation.set(-1.4, 0, 0.1);
    w.wait -= dt; if (w.wait > 0) return;
    if (w.job === 'fetch') { w.job = 'cook'; w.wait = 5; r.rotation.y = w.yaw = Math.PI; this.flames.forEach(m => (m.emissiveIntensity = 5)); this.A.sizzle(this.worldOf(new THREE.Vector3(0, 1, -8.5)), 4.5, 0.35); return; }
    if (w.job === 'cook') { w.job = 'serve'; w.tray.visible = true; w.path = this.route(this.mineSpot()); w.spot = this.mineSpot(); return; }
    if (w.job === 'serve') { w.job = 'back'; w.tray.visible = false; w.wait = 0.6; this.serve(); return; }
    if (w.job === 'back') { w.job = 'idle'; w.path = this.route(this.mineSpot(), false).concat([K.clone()]); w.spot = null; w.wait = 2; return; }
    // idle: carry plates to the other tables
    if (w.spot) { w.path = this.route(w.spot, false).concat([K.clone()]); w.spot = null; w.wait = 1.5 + i; return; }
    if (r.position.distanceTo(K) > 0.5) { w.path = [AIS.clone(), K.clone()]; w.wait = 1; return; }
    const [tx, tz] = TABLES[Math.floor(Math.random() * TABLES.length)];
    const spot = tz < -3 ? new THREE.Vector3(tx, 0, -6.0) : tz > 3 ? new THREE.Vector3(Math.sign(tx) * 5.1, 0, tz) : new THREE.Vector3(tx, 0, -0.45);
    w.tray.visible = true; w.path = this.route(spot); w.spot = spot; w.wait = 2.5;
    setTimeout(() => { if (w.job === 'idle') w.tray.visible = false; }, 9000);
  }
}
