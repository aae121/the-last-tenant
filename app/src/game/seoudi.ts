// SEOUDI MARKET: a big Cairo supermarket in the city, laid out like the real thing. Automatic doors, a row of
// trolleys, fresh produce in crates, eight aisles of shelves, dairy fridges, a butcher, a bakery that bakes twice a
// day, frozen chests, a hot-food counter with tables, and four checkout lanes with queues (lane 2 is express).
// You come with the family, alone, or with the gym bros. They walk the aisles behind you, comment on what you pick
// (Karma sneaks sweets into the trolley), and sit with you at the hot-food tables. At the end you queue at a lane,
// the cashier beeps every item through, and somebody pays. Name only: no logos or brand artwork.
//
// Sources: Seoudi runs hot-food counters in its bigger branches, bakeries baking fresh bread twice a day, butchery
// and fresh counters, and household goods (Enterprise, Oct 2024; Cairo360; Lebensmittel Zeitung on the Madinaty
// store). Prices are rough Cairo supermarket prices in EGP. Hot-food calories and macros are typical values per
// serving for these dishes (Seoudi doesn't publish nutrition for its hot food).
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { Lifter, type Joints } from './lifter';
import { BROS } from './gym';
import { buildPerson, posePerson, wear, type Person } from './extras';
import { speak } from './people';
import type { Fam } from './sizzler';
import { PERSONAS, personTalker, type Talker } from './personas';

export const Q = new THREE.Vector3(-1000, 0, -800); // the store (local coords: doors at +z, the back wall at -z)

// ------------------------------------------------------------------------------------------- what's for sale
interface Item { name: string; desc: string; egp: number }
interface Section { id: string; name: string; color: string; items: Item[] }
const it = (name: string, desc: string, egp: number): Item => ({ name, desc, egp });
const SECTIONS: Section[] = [
  { id: 'produce', name: 'Fresh produce', color: '#4caf50', items: [it('Tomatoes', '1 kg, local', 25), it('Cucumbers', '1 kg', 20), it('Potatoes', '1 kg', 18), it('Red onions', '1 kg', 22), it('Bananas', '1 kg', 45), it('Oranges', '1 kg, Baladi', 30), it('Red apples', '1 kg, imported', 95), it('Mangoes', '1 kg, in season', 80), it('Lemons', '1 kg', 40), it('Watermelon', 'whole, about 5 kg', 90), it('Strawberries', '500 g box', 60), it('Garlic', '250 g', 25)] },
  { id: 'dairy', name: 'Dairy, eggs & cheese', color: '#e3f2fd', items: [it('Full-fat milk', '1 L', 45), it('Labneh', '250 g', 55), it('Greek yogurt', '4 × 150 g', 70), it('White cheese (gebna beyda)', '500 g', 95), it('Roumy cheese', '250 g, aged', 120), it('Eggs', 'tray of 30', 210), it('Butter', '200 g', 110), it('Cheddar slices', '200 g', 95), it('Laban rayeb', '1 L', 40)] },
  { id: 'butcher', name: 'Butcher & poultry', color: '#c62828', items: [it('Chicken breast', '1 kg, fresh', 260), it('Whole chicken', 'about 1.4 kg', 230), it('Minced beef', '1 kg', 420), it('Beef steak', '500 g', 320), it('Kofta mix', '1 kg, spiced', 400), it('Lamb chops', '500 g', 380), it('Smoked turkey slices', '200 g', 120)] },
  { id: 'bakery', name: 'Bakery (fresh twice a day)', color: '#d7a35a', items: [it('Baladi bread', '5 loaves, still warm', 10), it('French baguette', 'crusty', 20), it('Butter croissants', '4 pieces', 80), it('Shami bread', '6 pieces', 25), it('Feteer meshaltet', 'flaky, buttery', 120), it('Konafa', '500 g tray', 150), it('Basbousa', '500 g tray', 110), it('Brown toast bread', 'sliced loaf', 45)] },
  { id: 'rice', name: 'Rice, pasta & oil', color: '#ffe082', items: [it('Egyptian rice', '1 kg', 40), it('Basmati rice', '1 kg', 120), it('Spaghetti', '400 g', 22), it('Penne', '400 g', 22), it('Sunflower oil', '1 L', 95), it('Olive oil', '500 ml, extra virgin', 260), it('Sugar', '1 kg', 38), it('Flour', '1 kg', 30), it('Vermicelli', '350 g', 20), it('Brown lentils', '1 kg', 70)] },
  { id: 'canned', name: 'Canned food & spices', color: '#ff8a65', items: [it('Ful medames', 'can, 400 g', 15), it('Tuna', 'can, 185 g', 65), it('Tomato paste', '360 g', 30), it('Chickpeas', 'can, 400 g', 25), it('Tahini', '300 g jar', 75), it('Honey', '500 g jar', 180), it('Cumin', '100 g', 35), it('Dukkah', '100 g', 40), it('Black pepper', '50 g', 30)] },
  { id: 'breakfast', name: 'Breakfast, tea & coffee', color: '#ffb74d', items: [it('Corn flakes', '375 g', 95), it('Oats', '500 g', 85), it('Halawa tahiniya', '450 g', 80), it('Hazelnut chocolate spread', '350 g jar', 180), it('Strawberry jam', '450 g', 60), it('Peanut butter', '340 g', 120), it('Black tea', '100 bags', 95), it('Turkish coffee', '250 g, with cardamom', 150)] },
  { id: 'sweets', name: 'Sweets & chocolate', color: '#ec407a', items: [it('Milk chocolate bar', '100 g', 25), it('Dark chocolate', '100 g, 70%', 60), it('Wafer bars', '6 pack', 45), it('Biscuits', 'family pack', 30), it('Gummy bears', '200 g', 35), it('Dates', '1 kg, Siwa', 90), it('Turkish delight', '250 g', 70)] },
  { id: 'snacks', name: 'Snacks & nuts', color: '#fdd835', items: [it('Potato chips', 'family bag', 30), it('Tortilla chips', '180 g', 40), it('Salted peanuts', '250 g', 55), it('Mixed nuts', '250 g, roasted', 160), it('Popcorn kernels', '500 g', 40), it('Rice cakes', '100 g', 45), it('Protein bar', '60 g, 20 g protein', 70), it('Sunflower seeds (lib)', '250 g', 45)] },
  { id: 'drinks', name: 'Drinks & juices', color: '#29b6f6', items: [it('Mineral water', '6 × 1.5 L', 60), it('Mango juice', '1 L', 40), it('Orange juice', '1 L', 45), it('Guava juice', '1 L', 40), it('Cola', '1 L', 25), it('Sparkling water', '6 × 330 ml', 75), it('Energy drink', '250 ml can', 40), it('Iced coffee', '240 ml can', 45)] },
  { id: 'frozen', name: 'Frozen', color: '#81d4fa', items: [it('Frozen peas', '400 g', 40), it('Frozen okra (bamia)', '400 g', 45), it('Frozen molokhia', '400 g', 35), it('Chicken nuggets', '1 kg', 220), it('Frozen pizza', 'margherita', 140), it('Ice cream', '1 L tub, mango', 120), it('Frozen shrimp', '500 g', 350), it('French fries', '1 kg', 90)] },
  { id: 'household', name: 'Household & cleaning', color: '#7e57c2', items: [it('Dish soap', '750 ml', 45), it('Laundry powder', '2.5 kg', 210), it('Paper towels', '4 rolls', 90), it('Toilet paper', '12 rolls', 150), it('Bleach', '1 L', 30), it('Trash bags', '30 bags', 40), it('Sponges', '5 pack', 25), it('Aluminium foil', '10 m', 50)] },
  { id: 'care', name: 'Personal care', color: '#26a69a', items: [it('Shampoo', '400 ml', 120), it('Shower gel', '500 ml', 85), it('Toothpaste', '100 ml', 50), it('Toothbrush', 'medium', 30), it('Deodorant', '150 ml', 110), it('Body lotion', '400 ml', 140), it('Hand soap', '500 ml', 40), it('Razor blades', '4 pack', 180)] },
];
interface Hot { name: string; desc: string; kcal: number; p: number; c: number; f: number; egp: number; col: string }
const HOT: Hot[] = [
  { name: 'Grilled chicken quarter & rice', desc: 'with salad and tahini', kcal: 650, p: 45, c: 60, f: 24, egp: 185, col: '#c98a3c' },
  { name: 'Beef kofta & rice', desc: 'charcoal grilled, tahini', kcal: 720, p: 38, c: 62, f: 34, egp: 210, col: '#6b3a1e' },
  { name: 'Molokhia, chicken & rice', desc: 'the Friday classic', kcal: 610, p: 40, c: 66, f: 18, egp: 175, col: '#3f6b1f' },
  { name: 'Koshary (medium)', desc: 'rice, lentils, pasta, crispy onions', kcal: 700, p: 22, c: 120, f: 14, egp: 85, col: '#b5651d' },
  { name: 'Macarona béchamel', desc: 'baked pasta, minced beef', kcal: 680, p: 28, c: 62, f: 34, egp: 120, col: '#e8c46a' },
  { name: 'Chicken shawarma plate', desc: 'garlic sauce, pickles, bread', kcal: 690, p: 42, c: 52, f: 34, egp: 195, col: '#d9a35a' },
  { name: 'Rotisserie half chicken', desc: 'golden, lemon and garlic', kcal: 820, p: 92, c: 0, f: 50, egp: 260, col: '#b8742a' },
  { name: 'Grilled salmon & vegetables', desc: 'lemon butter', kcal: 480, p: 38, c: 18, f: 28, egp: 340, col: '#ef8a6a' },
  { name: 'Stuffed vine leaves (12)', desc: 'rice, herbs, lemon', kcal: 420, p: 8, c: 58, f: 18, egp: 110, col: '#4f6b2a' },
  { name: 'Lentil soup', desc: 'with croutons and lemon', kcal: 230, p: 14, c: 36, f: 4, egp: 60, col: '#e0a030' },
  { name: 'Roast beef sandwich', desc: 'baguette, cheddar, pickles', kcal: 520, p: 32, c: 48, f: 20, egp: 150, col: '#a0522d' },
  { name: 'Om Ali', desc: 'warm pastry pudding, nuts', kcal: 560, p: 12, c: 62, f: 30, egp: 95, col: '#f3e0b0' },
];
const BITES = 5;

// ------------------------------------------------------------------------------------------- layout (local)
const SHELVES = [-3.5, 0, 3.5, 7]; // x of each double-sided shelf unit, running from z0 to z1
const SH_Z0 = -8.5, SH_Z1 = 1.0;
const FACES: [string, string][] = [['rice', 'canned'], ['breakfast', 'sweets'], ['snacks', 'drinks'], ['household', 'care']]; // [west face, east face]
const AISLES = [-5.3, -1.75, 1.75, 5.25, 8.8];
const FRONT = 2.3, BACK = -9.7; // the cross aisles
const LANES = [-4, -1.3, 1.4, 4.1]; // checkout counters (x); you queue on their -x side, facing +z
const qSpot = (lane: number, i: number) => new THREE.Vector3(LANES[lane] - 0.75, 0, i === 0 ? 5.9 : 4.8 - (i - 1) * 1.0);
const TABLE = new THREE.Vector3(11.4, 0, 5.0), R_SEAT = 1.3;
const SEATS = [0, 51.4, -51.4, 102.9, -102.9, 154.3, -154.3].map(d => d * Math.PI / 180);
const seatAt = (a: number, r = R_SEAT) => new THREE.Vector3(TABLE.x - Math.sin(a) * r, 0, TABLE.z + Math.cos(a) * r); // seat 0 faces the hot counter (−x side of the table)
const DOOR = new THREE.Vector3(0, 0, 11.2);

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const glow = (color: string, k = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: k });
function box(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; }
function cyl(p: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); p.add(c); return c; }
function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function sign(text: string, sub: string, bg: string, fg: string, w = 1024, h = 256) {
  return tex(w, h, c => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.textAlign = 'center'; c.font = `bold ${Math.round(h * (sub ? 0.42 : 0.55))}px system-ui, sans-serif`; c.fillText(text, w / 2, sub ? h * 0.52 : h * 0.68); if (sub) { c.font = `${Math.round(h * 0.2)}px system-ui, sans-serif`; c.fillText(sub, w / 2, h * 0.85); } });
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const yawTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);

// what the family and the bros say in each section
type Who = 'mom' | 'karma' | 'dad' | 'omar' | 'kitty' | 'bro';
const COMMENTS: Partial<Record<Who, Record<string, string[]>>> = {
  mom: { produce: ['Not those tomatoes. Feel them. Firm. THOSE.', 'Get two kilos of potatoes. Your brother eats one kilo alone.'], dairy: ['Check the date on the milk. The BACK ones are fresher.', 'White cheese for breakfast. The salty one.'], butcher: ['Ask him to mince it in front of you. In front of you!'], bakery: ['Warm bread. Don\'t eat it in the car. ...Okay, one.'], rice: ['Egyptian rice, not that basmati. We are not a hotel.'], household: ['Dish soap. And sponges. Nobody in this house buys sponges but me.'], sweets: ['ONE chocolate. One.'], drinks: ['Water. Six bottles. Nobody drinks water in this house.'], frozen: ['Frozen molokhia is fine. Don\'t tell your grandmother.'] },
  karma: { sweets: ['Chocolate! Gummy bears! Wafers! I need ALL of them.', 'Mom said one. One BAG.'], snacks: ['Chips for the movie night. The big bag.'], bakery: ['Croissants! Can we get croissants?'], frozen: ['MANGO ICE CREAM. Please. Please please.'], produce: ['Strawberries! I\'ll wash them myself. Probably.'], care: ['Can I get the strawberry shampoo?'] },
  dad: { bakery: ['Baladi bread, still warm. Get ten. Get twenty.'], butcher: ['Ask for the good kofta. Tell him your father sent you.'], breakfast: ['Turkish coffee. With cardamom. The one in the gold bag.'], canned: ['Ful. Four cans. A man needs his ful.'], produce: ['Watermelon. Knock on it. If it sounds like a door, take it.'], drinks: ['No cola. ...One cola.'] },
  omar: { butcher: ['Chicken breast. Two kilos. Minimum.', 'Lean mince, bro. Ninety-five percent lean.'], dairy: ['Greek yogurt. Thirty grams of protein. Take six.', 'Eggs. The thirty tray. Each.'], snacks: ['Protein bars. The twenty-gram ones.'], breakfast: ['Oats and peanut butter. That\'s my whole personality.'], sweets: ['Dark chocolate only. Seventy percent. It\'s basically a supplement.'], drinks: ['Energy drink for the study session. Just one.'] },
  bro: { butcher: ['CHICKEN BREAST, BRO! Clear the shelf!', 'Steak. Five hundred grams. Each.'], dairy: ['Eggs, bro! Thirty! Raw! ...Okay, boiled.', 'Greek yogurt is a cheat code.'], snacks: ['Protein bars! Grab the whole box.'], sweets: ['Bro... that\'s a lot of sugar. ...Get me one too.'], breakfast: ['Oats. Peanut butter. Bulk season.'], drinks: ['Water, bro. Hydration is gains.'], produce: ['Bananas. Pre-workout of champions.'], bakery: ['Carbs are fuel, bro. Fuel!'] },
};
const ROAM: Partial<Record<Who, string[]>> = {
  mom: ['Stay close. It\'s a big place.', 'Did you write a list? Of course you didn\'t.', 'Look at these prices. In my day, a kilo of meat was five pounds.'],
  karma: ['This place is HUGE. I could live here.', 'Can I push the trolley? I won\'t crash. Much.', 'Race you to the ice cream!'],
  dad: ['Why do they always move the coffee aisle?', 'I only came for the bread. And the coffee. And the ful.', 'Who is paying? ...I am looking at your mother.'],
  omar: ['Every aisle is a cardio session.', 'I\'m reading the protein on everything. Don\'t rush me.', 'Supermarket shopping is basically farmer\'s walks.'],
  bro: ['Bro, this is the gym of food.', 'Macros, bro. Read the macros.', 'Shopping cart deadlift, bro. Let\'s go.'],
};

interface Mate { who: Who; name: string; obj: THREE.Group; pitch: number; L?: Lifter; hot: { id: string; box: THREE.Box3 }; lag: number; pos: THREE.Vector3; yaw: number; dish: number; inCart?: boolean }
interface Shopper { p: Person; cart: THREE.Group; mode: 'in' | 'shop' | 'queue' | 'till' | 'out' | 'gone'; path: THREE.Vector3[]; wait: number; stops: number; lane: number; yaw: number; t: number }
interface Line { item: Item; sec: string; qty: number }

export interface SeoudiHost { leave(): void; popup(t: string, big?: boolean): void; fam: Fam; family(): boolean; omarOnly(): boolean; setDuo(on: boolean): void; momOk(): boolean; karmaOk(): boolean; kittyOk(): boolean; dadOk(): boolean; omarOk(): boolean }

export class Seoudi {
  active = false; modal = false;
  private grp = new THREE.Group(); private hots: { id: string; box: THREE.Box3 }[] = [];
  private party: 'family' | 'alone' | 'bros' | null = null; private mates: Mate[] = []; private bros: Lifter[] = [];
  private crumbs: THREE.Vector3[] = [];
  private cart = new THREE.Group(); private cartItems = new THREE.Group(); private hasCart = false; private lines: Line[] = [];
  private bagged = false; private paid = false; private spent = 0; private receipt: string[] = [];
  private shoppers: Shopper[] = []; private staff: Person[] = []; private cashiers: Person[] = [];
  private lane = -1; private qIdx = -1; private scanT = 0; private scanI = 0; private queue: (Shopper | 'me')[][] = LANES.map(() => []);
  private seated = false; private seatT = -1; private from = new THREE.Vector3(); private plates = new THREE.Group(); private mine: { dish: number; left: number; mesh: THREE.Group }[] = []; private cookT = -1; private pending: number[] = [];
  private ate = { kcal: 0, p: 0, c: 0, f: 0 };
  private t = 0; private talkCd = 12; private annT = 25; private karmaSneak = 0; private beltT = 0;
  private winM = new THREE.MeshStandardMaterial({ color: '#cfe3ee', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2, depthWrite: false }); private belts: THREE.Texture[] = [];
  private doors: THREE.Mesh[] = [];
  private hud: HTMLElement; private pick: HTMLElement;
  private pk: { mode: 'shelf' | 'hot' | 'cart'; sec?: Section; qty: number[]; sel: number } = { mode: 'shelf', qty: [], sel: 0 };

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, private host: SeoudiHost) {
    this.grp.position.copy(Q); this.grp.visible = false; scene.add(this.grp);
    this.build(); this.buildCart(); this.grp.add(this.plates);
    const ids = ['sd-trolley', 'sd-hot', 'sd-exit', ...SECTIONS.map(s => 'sd-sec-' + s.id), ...LANES.map((_, i) => 'sd-lane-' + i), ...Array.from({ length: 6 }, (_, i) => 'sd-mate-' + i)];
    for (const id of ids) { const h = { id, box: new THREE.Box3() }; this.hots.push(h); g.hot.push(h); }
    this.hud = document.createElement('div'); this.hud.className = 'szhud sdhud hidden';
    this.hud.innerHTML = `<div class="szs"></div><div class="szk"><button data-z="cart">🛒 Trolley<kbd>L</kbd></button><button data-z="use">✋ Use<kbd>E</kbd></button><button data-z="leave">🚪 Leave<kbd>G</kbd></button></div>`;
    document.body.append(this.hud);
    this.hud.querySelectorAll<HTMLButtonElement>('[data-z]').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); const a = b.dataset.z;
      if (a === 'cart') this.openCart(); else if (a === 'use') this.g.interact(); else this.leaveAsk();
    }));
    this.pick = document.createElement('div'); this.pick.className = 'szm sdm hidden';
    this.pick.innerHTML = `<div class="szc"><div class="szh"><b>SEOUDI MARKET</b><span class="sdt"></span></div><div class="szl"></div><div class="szmates"></div><div class="szt"></div>
      <div class="szb"><button data-m="ok"></button><button data-m="close">Close<kbd>Esc</kbd></button></div><div class="szf"></div></div>`;
    document.body.append(this.pick);
    this.pick.addEventListener('pointerdown', e => e.stopPropagation());
    this.pick.querySelector('[data-m="ok"]')!.addEventListener('click', () => this.confirm());
    this.pick.querySelector('[data-m="close"]')!.addEventListener('click', () => this.closePick());
    addEventListener('keydown', e => {
      if (!this.active || this.g.paused || this.g.ui.open) return;
      const n = this.pk.qty.length;
      if (this.modal) {
        const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
        if (e.code === 'Escape' || (e.code === 'KeyL' && this.pk.mode === 'cart')) { stop(); this.closePick(); }
        else if (e.code === 'ArrowDown' || e.code === 'KeyS') { stop(); this.pk.sel = (this.pk.sel + 1) % n; this.drawPick(); }
        else if (e.code === 'ArrowUp' || e.code === 'KeyW') { stop(); this.pk.sel = (this.pk.sel + n - 1) % n; this.drawPick(); }
        else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Equal' || e.code === 'NumpadAdd') { stop(); this.bump(this.pk.sel, 1); }
        else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'Minus' || e.code === 'NumpadSubtract') { stop(); this.bump(this.pk.sel, -1); }
        else if (e.code === 'Enter' || e.code === 'NumpadEnter') { stop(); this.confirm(); }
        else if (e.code === 'KeyM') stop();
        return;
      }
      if (e.code === 'KeyL' && !e.repeat) this.openCart();
    }, { capture: true });
  }

  // =========================================================================================== the building
  private col(x0: number, x1: number, z0: number, z1: number) { (this.g as unknown as { colliders: object[] }).colliders.push({ minX: Q.x + x0, maxX: Q.x + x1, minZ: Q.z + z0, maxZ: Q.z + z1, id: 'seoudi', enabled: true }); }
  private build() {
    const g = this.grp;
    // floor: big pale terrazzo tiles; white walls; a bright ceiling of light panels
    const tile = tex(512, 512, c => { c.fillStyle = '#e9e6df'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 1800; i++) { c.fillStyle = ['#cfc9bd', '#b9b2a4', '#f6f3ec', '#a49d90'][i % 4]; c.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3); } c.strokeStyle = '#c4beb2'; c.lineWidth = 3; for (let k = 0; k <= 512; k += 128) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke(); c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke(); } });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(8, 6.5);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(32, 26), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.35 })); fl.rotation.x = -Math.PI / 2; g.add(fl);
    const wall = std('#f4f2ec', { roughness: 0.85 }), green = std('#1f7a3a', { roughness: 0.6 }), steel = std('#b9bec4', { metalness: 0.7, roughness: 0.35 }), dark = std('#2b2e33');
    box(g, 32, 0.1, 26, std('#f7f7f5', { roughness: 0.9 }), 0, 4.6, 0); // ceiling
    for (let x = -13; x <= 13; x += 3.25) for (let z = -10; z <= 10; z += 3) box(g, 1.6, 0.04, 0.5, glow('#fffaf0', 1.8), x, 4.54, z);
    box(g, 32, 4.6, 0.2, wall, 0, 2.3, -13); box(g, 0.2, 4.6, 26, wall, -16, 2.3, 0); box(g, 0.2, 4.6, 26, wall, 16, 2.3, 0);
    // the front: a glass shop window with the sky behind it, and the automatic doors in the middle
    for (const [x0, x1] of [[-16, -1.6], [1.6, 16]]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 3.2), this.winM); w.position.set((x0 + x1) / 2, 1.9, 13.02); w.rotation.y = Math.PI; g.add(w); box(g, x1 - x0, 0.3, 0.25, green, (x0 + x1) / 2, 0.15, 13); box(g, x1 - x0, 1.1, 0.25, wall, (x0 + x1) / 2, 4.05, 13); this.col(x0, x1, 12.8, 13.3); }
    for (const sx of [-1, 1]) { const d = box(g, 1.55, 2.9, 0.06, std('#bcd3df', { transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.3 }), sx * 0.78, 1.45, 12.95); this.doors.push(d); }
    box(g, 3.4, 0.5, 0.3, green, 0, 3.15, 12.95);
    // outside: the car park under street lamps, seen through the glass
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), std('#2a2c31', { roughness: 0.95 })); lot.rotation.x = -Math.PI / 2; lot.position.set(0, -0.01, 33.2); g.add(lot);
    box(g, 40, 0.15, 3, std('#9a958a'), 0, 0.07, 14.6);
    for (let x = -16; x <= 16; x += 3.2) box(g, 0.12, 0.02, 5, glow('#d8d4c8', 0.5), x, 0.01, 21);
    const lampM = glow('#ffd9a0', 3), poleM = std('#4a4f57');
    for (const x of [-14, 0, 14]) { box(g, 0.18, 7, 0.18, poleM, x, 3.5, 26); box(g, 1.0, 0.25, 0.5, lampM, x, 7, 26); const l = new THREE.PointLight('#ffc98a', 25, 22, 1.4); l.position.set(x, 6.6, 26); g.add(l); }
    const carCol = ['#c9c9c9', '#1f1f22', '#8a1c1c', '#2e5c8a', '#e8e8e8', '#4a6b3a'];
    carCol.forEach((c, i) => { const x = -14.4 + i * 5.6 + (i > 2 ? 3.2 : 0), m = std(c, { metalness: 0.5, roughness: 0.35 }); box(g, 1.8, 0.7, 4.2, m, x, 0.55, 21); box(g, 1.6, 0.6, 2.2, m, x, 1.2, 21.2); box(g, 1.5, 0.45, 2.0, std('#20262e', { roughness: 0.1 }), x, 1.22, 21.2); });
    for (let i = 0; i < 5; i++) { const c = this.trolleyMesh(); c.position.set(9 + i * 0.25, 0, 16); g.add(c); }
    this.col(-16.2, -15.9, -13, 13); this.col(15.9, 16.2, -13, 13); this.col(-16, 16, -13.2, -12.9);
    // a green band all round with the store name
    for (const [w, x, z, ry] of [[32, 0, -12.88, 0], [26, -15.88, 0, Math.PI / 2], [26, 15.88, 0, -Math.PI / 2]] as [number, number, number, number][]) { const b = box(g, w, 0.5, 0.04, green, x, 3.6, z); b.rotation.y = ry; }
    const name = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: sign('SEOUDI MARKET', 'fresh every day', '#1f7a3a', '#ffffff'), toneMapped: false })); name.position.set(0, 3.9, 12.85); name.rotation.y = Math.PI; g.add(name);
    const hang = (text: string, x: number, z: number, ry = 0, col = '#1f7a3a') => { const s = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.7), new THREE.MeshBasicMaterial({ map: sign(text, '', col, '#ffffff', 1024, 224), toneMapped: false, side: THREE.DoubleSide })); s.position.set(x, 3.5, z); s.rotation.y = ry; g.add(s); cyl(g, 0.01, 0.01, 0.75, steel, x - 1.3, 4.2, z, 4); cyl(g, 0.01, 0.01, 0.75, steel, x + 1.3, 4.2, z, 4); };
    // ---- the shelves: double-sided units with products as coloured packs
    const packG = new THREE.BoxGeometry(1, 1, 1), bottleG = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
    const packs: { x: number; y: number; z: number; w: number; h: number; d: number; c: THREE.Color }[] = [], bottles: typeof packs = [];
    const rnd = (s: number) => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
    SHELVES.forEach((sx, u) => {
      const len = SH_Z1 - SH_Z0, cz = (SH_Z0 + SH_Z1) / 2;
      box(g, 0.12, 2.1, len, std('#d9dde1', { roughness: 0.5 }), sx, 1.05, cz); box(g, 0.95, 0.12, len, dark, sx, 0.06, cz);
      for (const y of [0.35, 0.8, 1.25, 1.7]) box(g, 0.95, 0.03, len, steel, sx, y, cz);
      box(g, 0.95, 2.15, 0.06, std('#e8eaed'), sx, 1.07, SH_Z1); box(g, 0.95, 2.15, 0.06, std('#e8eaed'), sx, 1.07, SH_Z0);
      this.col(sx - 0.5, sx + 0.5, SH_Z0 - 0.05, SH_Z1 + 0.05);
      FACES[u].forEach((sid, side) => {
        const sec = SECTIONS.find(s => s.id === sid)!, base = new THREE.Color(sec.color), dir = side ? 1 : -1;
        for (const y of [0.37, 0.82, 1.27, 1.72]) for (let z = SH_Z0 + 0.15; z < SH_Z1 - 0.1; z += 0.17) {
          const k = rnd(u * 1000 + side * 500 + y * 37 + z * 13), c = base.clone().offsetHSL((k - 0.5) * 0.25, (rnd(k * 9) - 0.5) * 0.3, (rnd(k * 7) - 0.5) * 0.35);
          if (sid === 'drinks' && y < 1.5) bottles.push({ x: sx + dir * 0.3, y: y + 0.17, z, w: 0.09, h: 0.32, d: 0.09, c });
          else { const h = 0.12 + k * 0.2; packs.push({ x: sx + dir * (0.24 + rnd(k * 3) * 0.08), y: y + 0.015 + h / 2, z, w: 0.22, h, d: 0.13 + rnd(k * 5) * 0.03, c }); }
        }
        // the end cap label facing the checkouts, and a section sign hanging over the aisle
        const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.24), new THREE.MeshBasicMaterial({ map: sign(sec.name.split(' ')[0], '', sec.color, '#111', 512, 280), toneMapped: false })); lab.position.set(sx + dir * 0.24, 2.0, SH_Z1 + 0.04); g.add(lab);
        hang(sec.name, sx + dir * 1.75, side ? -1.6 : -6.0, Math.PI / 2, '#1f7a3a');
      });
    });
    // ---- fresh produce: crates on tables near the entrance
    const fruitG = new THREE.SphereGeometry(1, 8, 6), fruit: { x: number; y: number; z: number; r: number; c: THREE.Color }[] = [];
    const crates: [string, number][] = [['#e8452c', 0.045], ['#3f8f2f', 0.04], ['#b88a4a', 0.045], ['#f6c33a', 0.04], ['#f08a1c', 0.045], ['#c0182c', 0.045], ['#f4b400', 0.05], ['#f5e663', 0.035], ['#8a5a9a', 0.04]];
    const wood = std('#a87a4a', { roughness: 0.85 });
    [[-12.5, 4.2], [-12.5, 7.4], [-9, 4.2], [-9, 7.4]].forEach(([tx, tz], ti) => {
      box(g, 2.6, 0.75, 1.5, std('#6b4a2a'), tx, 0.375, tz); this.col(tx - 1.35, tx + 1.35, tz - 0.8, tz + 0.8);
      for (let k = 0; k < 4; k++) {
        const cx = tx - 0.65 + (k % 2) * 1.3, cz = tz - 0.37 + Math.floor(k / 2) * 0.74, [col, r] = crates[(ti * 4 + k) % crates.length];
        box(g, 1.2, 0.18, 0.66, wood, cx, 0.84, cz);
        for (let i = 0; i < 46; i++) fruit.push({ x: cx + (rnd(ti * 99 + k * 7 + i) - 0.5) * 1.05, y: 0.95 + rnd(i * 3.1 + k) * 0.08, z: cz + (rnd(ti * 51 + k * 11 + i * 1.7) - 0.5) * 0.55, r, c: new THREE.Color(col).offsetHSL(0, 0, (rnd(i) - 0.5) * 0.12) });
      }
    });
    for (let i = 0; i < 14; i++) fruit.push({ x: -14.6 + (i % 7) * 0.32, y: 0.2, z: 1.6 + Math.floor(i / 7) * 0.34, r: 0.17, c: new THREE.Color('#2f6b2a') }); // watermelons in a bin
    box(g, 2.5, 0.25, 0.8, wood, -13.65, 0.12, 1.75);
    hang('FRESH PRODUCE', -10.8, 2.6);
    // ---- the back wall: dairy fridges, the butcher, the bakery
    const fridgeIn = glow('#f2f7ff', 0.9);
    box(g, 9, 2.3, 0.9, std('#e9edf1'), -10.5, 1.15, -12.4); box(g, 8.6, 1.9, 0.05, fridgeIn, -10.5, 1.2, -11.94); this.col(-15, -6, -12.9, -11.9);
    for (let i = 0; i < 6; i++) box(g, 0.04, 2.0, 0.08, steel, -14.7 + i * 1.7, 1.2, -11.92);
    for (const y of [0.55, 0.95, 1.35, 1.75]) for (let x = -14.6; x < -6.4; x += 0.2) packs.push({ x, y: y + 0.09, z: -12.1, w: 0.14, h: 0.18, d: 0.1, c: new THREE.Color(['#ffffff', '#e3f2fd', '#fff3c4', '#d0e8ff', '#f8e1e7'][Math.floor(rnd(x * 7 + y) * 5)]) });
    hang('DAIRY & CHEESE', -10.5, -11.2);
    // butcher: a chilled glass counter with cuts of meat
    box(g, 6, 0.95, 1.0, std('#f1f1f1'), -2.5, 0.475, -11.2); box(g, 6, 0.45, 0.9, std('#cfe3ea', { transparent: true, opacity: 0.4, roughness: 0.05 }), -2.5, 1.15, -11.15); this.col(-5.5, 0.5, -12.9, -10.6);
    for (let i = 0; i < 14; i++) { const red = i % 3 !== 2; box(g, 0.3, 0.06, 0.2, std(red ? '#9e2a2b' : '#f0d8b8', { roughness: 0.7 }), -5.1 + i * 0.4, 0.98, -11.15 + (i % 2) * 0.2); }
    box(g, 6, 2.2, 0.1, std('#ffffff', { roughness: 0.4 }), -2.5, 1.9, -12.75);
    hang('BUTCHER', -2.5, -10.4, 0, '#8a1f1f');
    // bakery: wooden racks of bread and an oven glowing at the back
    box(g, 6.5, 0.95, 1.0, std('#8a5a32'), 4.75, 0.475, -11.2); this.col(1.5, 8.0, -12.9, -10.6);
    const loaf = std('#c98a4a', { roughness: 0.8 }), baladi = std('#d9a86a', { roughness: 0.9 });
    for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6), baladi); b.scale.set(1, 0.25, 1); b.position.set(2.0 + i * 0.5, 1.0, -11.2 + (i % 2) * 0.25); g.add(b); }
    for (const y of [1.3, 1.75, 2.2]) { box(g, 6.3, 0.03, 0.45, wood, 4.75, y, -12.55); for (let i = 0; i < 18; i++) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.25, 4, 8), loaf); l.rotation.z = Math.PI / 2; l.position.set(1.9 + i * 0.33, y + 0.06, -12.55); g.add(l); } }
    box(g, 1.6, 1.2, 0.1, glow('#ff8a2a', 1.6), 7.2, 0.9, -12.85);
    hang('BAKERY · fresh twice a day', 4.75, -10.4, 0, '#8a5a32');
    // ---- frozen: chest freezers along the right wall
    for (let i = 0; i < 3; i++) { const z = -9.5 + i * 2.6; box(g, 1.3, 0.85, 2.3, std('#f4f6f8'), 14.9, 0.425, z); box(g, 1.15, 0.03, 2.15, glow('#bfe6ff', 0.8), 14.9, 0.86, z); for (let k = 0; k < 10; k++) packs.push({ x: 14.6 + (k % 2) * 0.55, y: 0.78, z: z - 0.9 + Math.floor(k / 2) * 0.45, w: 0.4, h: 0.1, d: 0.3, c: new THREE.Color(['#81d4fa', '#ffcc80', '#a5d6a7', '#f48fb1'][k % 4]) }); }
    this.col(14.2, 15.9, -10.8, -2.4);
    hang('FROZEN', 13.0, -6.5, Math.PI / 2, '#1565c0');
    // ---- hot food: a heated glass counter with trays, heat lamps, a chef; tables in front
    box(g, 1.1, 0.95, 5.0, std('#3a3a3e', { metalness: 0.5 }), 15.0, 0.475, 0.2); box(g, 0.9, 0.4, 4.8, std('#d8e8ee', { transparent: true, opacity: 0.35, roughness: 0.05 }), 14.6, 1.15, 0.2); this.col(14.4, 15.9, -2.4, 2.8);
    HOT.slice(0, 10).forEach((h, i) => box(g, 0.32, 0.05, 0.4, std(h.col, { roughness: 0.7 }), 14.75 + (i % 2) * 0.36, 0.98, -1.9 + Math.floor(i / 2) * 0.95));
    for (let i = 0; i < 5; i++) box(g, 0.3, 0.06, 0.3, glow('#ff7a2a', 2.2), 14.9, 1.75, -1.8 + i * 1.0);
    hang('HOT FOOD · eat in', 13.2, 0.2, Math.PI / 2, '#b23a1e');
    const tw = std('#e9e2d6', { roughness: 0.5 }), chairM = std('#1f7a3a', { roughness: 0.6 });
    const table = (x: number, z: number) => { cyl(g, 0.9, 0.9, 0.05, tw, x, 0.76, z, 28); cyl(g, 0.08, 0.3, 0.74, dark, x, 0.37, z, 10); this.col(x - 0.85, x + 0.85, z - 0.85, z + 0.85); };
    table(TABLE.x, TABLE.z); table(TABLE.x, TABLE.z + 4.0);
    const chair = (p: THREE.Vector3, c: THREE.Vector3) => { const o = new THREE.Group(); o.position.copy(p); o.rotation.y = yawTo(p, c); box(o, 0.44, 0.05, 0.44, chairM, 0, 0.46, 0); box(o, 0.44, 0.5, 0.05, chairM, 0, 0.74, -0.2); for (const [a, b] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) box(o, 0.03, 0.46, 0.03, steel, a, 0.23, b); g.add(o); };
    SEATS.forEach(a => chair(seatAt(a), TABLE));
    const t2 = TABLE.clone().setZ(TABLE.z + 4.0);
    [0, 1, 2, 3].forEach(k => { const a = k * Math.PI / 2 + 0.4, p = new THREE.Vector3(t2.x + Math.sin(a) * 1.25, 0, t2.z + Math.cos(a) * 1.25); chair(p, t2); if (k < 3) { const d = buildPerson(400 + k); d.root.position.copy(p); d.root.rotation.y = yawTo(p, t2); g.add(d.root); this.staff.push(d); (d as Person & { diner?: boolean }).diner = true; box(g, 0.3, 0.03, 0.22, std(HOT[k * 3].col), t2.x + Math.sin(a) * 0.5, 0.8, t2.z + Math.cos(a) * 0.5); } });
    // ---- checkout lanes: counter, moving belt, till screen, a numbered light
    const belt = tex(64, 256, c => { c.fillStyle = '#1b1c1f'; c.fillRect(0, 0, 64, 256); c.fillStyle = '#2c2e33'; for (let y = 0; y < 256; y += 16) c.fillRect(0, y, 64, 3); });
    belt.wrapS = belt.wrapT = THREE.RepeatWrapping; belt.repeat.set(1, 3);
    LANES.forEach((x, i) => {
      box(g, 0.8, 0.85, 2.6, std('#dcdfe3'), x, 0.425, 6.4); const bt = belt.clone(); bt.needsUpdate = true; this.belts.push(bt);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.6), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.8 })); b.rotation.x = -Math.PI / 2; b.position.set(x, 0.855, 5.95); g.add(b);
      const scr = box(g, 0.32, 0.22, 0.03, glow('#7fd6ff', 1.2), x + 0.15, 1.15, 7.0); scr.rotation.y = -0.6;
      box(g, 0.5, 0.25, 0.4, dark, x + 0.15, 0.97, 7.1);
      cyl(g, 0.03, 0.03, 1.4, steel, x - 0.38, 1.55, 7.5, 6);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), new THREE.MeshBasicMaterial({ map: sign(String(i + 1), i === 1 ? 'EXPRESS · 10 items or less' : 'open', '#1f7a3a', '#ffffff', 256, 180), toneMapped: false, side: THREE.DoubleSide })); lab.position.set(x - 0.38, 2.45, 7.5); g.add(lab);
      this.col(x - 0.42, x + 0.42, 5.1, 7.7);
      const c = buildPerson(300 + i * 5); wear(c, green); c.root.position.set(x + 0.75, 0, 6.6); c.root.rotation.y = -Math.PI / 2; g.add(c.root); this.cashiers.push(c);
      for (let k = 0; k < 3; k++) box(g, 0.25, 0.04, 0.35, std(['#2e7d32', '#f9a825', '#1565c0'][k]), x + 0.3, 0.12 + k * 0.05, 7.4); // carrier bags
    });
    // the staff: butcher, baker, hot-food chef, a man stacking shelves
    const staffAt = (seed: number, x: number, z: number, ry: number, coat: string, hat: boolean) => { const p = buildPerson(seed); wear(p, std(coat)); if (hat) cyl(p.body, 0.13, 0.11, 0.22, std('#ffffff'), 0, 1.9, 0, 12); p.root.position.set(x, 0, z); p.root.rotation.y = ry; g.add(p.root); this.staff.push(p); return p; };
    staffAt(501, -2.5, -12.2, 0, '#f5f5f5', true); staffAt(502, 4.5, -12.0, 0, '#f2e6d2', true); staffAt(503, 15.55, 0.3, -Math.PI / 2, '#ffffff', true); staffAt(504, 8.8, -4.0, Math.PI / 2, '#1f7a3a', false);
    // the trolley bay by the doors
    for (let i = 0; i < 6; i++) { const c = this.trolleyMesh(); c.position.set(5.2 + i * 0.22, 0, 10.6); c.rotation.y = Math.PI; g.add(c); }
    this.col(4.6, 7.2, 10.1, 11.1);
    // the light: bright and even, like a real supermarket
    g.add(new THREE.HemisphereLight('#ffffff', '#c9c4b8', 1.5));
    const d = new THREE.DirectionalLight('#ffffff', 0.7); d.position.set(4, 10, 6); d.target.position.set(0, 0, 0); g.add(d, d.target);
    // instanced packs, bottles and fruit
    const mk = (geo: THREE.BufferGeometry, list: typeof packs) => { const m = new THREE.InstancedMesh(geo, std('#ffffff', { roughness: 0.55 }), list.length); const M = new THREE.Matrix4(); list.forEach((p, i) => { m.setMatrixAt(i, M.compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion(), new THREE.Vector3(p.w, p.h, p.d))); m.setColorAt(i, p.c); }); g.add(m); };
    mk(packG, packs); mk(bottleG, bottles);
    const fm = new THREE.InstancedMesh(fruitG, std('#ffffff', { roughness: 0.5 }), fruit.length); const M = new THREE.Matrix4();
    fruit.forEach((f, i) => { fm.setMatrixAt(i, M.compose(new THREE.Vector3(f.x, f.y, f.z), new THREE.Quaternion(), new THREE.Vector3(f.r, f.r, f.r))); fm.setColorAt(i, f.c); }); g.add(fm);
    // other shoppers, each with a trolley
    for (let i = 0; i < 11; i++) { const p = buildPerson(600 + i * 7); const cart = this.trolleyMesh(true); g.add(p.root, cart); this.shoppers.push({ p, cart, mode: 'gone', path: [], wait: i * 2.5, stops: 0, lane: -1, yaw: 0, t: 0 }); }
  }
  private trolleyMesh(loaded = false) {
    const c = new THREE.Group(), wire = std('#c3c8ce', { metalness: 0.8, roughness: 0.3 }), red = std('#1f7a3a');
    box(c, 0.55, 0.02, 0.85, wire, 0, 0.45, 0); // basket floor
    for (const sx of [-1, 1]) { box(c, 0.02, 0.42, 0.85, wire, sx * 0.275, 0.66, 0); for (let k = 0; k < 6; k++) box(c, 0.012, 0.42, 0.012, wire, sx * 0.275, 0.66, -0.4 + k * 0.16); }
    box(c, 0.55, 0.42, 0.02, wire, 0, 0.66, 0.42); box(c, 0.55, 0.42, 0.02, wire, 0, 0.66, -0.42);
    for (let k = 0; k < 4; k++) box(c, 0.55, 0.012, 0.012, wire, 0, 0.5 + k * 0.12, 0.42);
    box(c, 0.6, 0.04, 0.04, red, 0, 0.98, -0.5); // handle
    for (const [x, z] of [[-0.22, 0.32], [0.22, 0.32], [-0.22, -0.32], [0.22, -0.32]]) { box(c, 0.02, 0.4, 0.02, wire, x, 0.25, z); cyl(c, 0.05, 0.05, 0.04, std('#222'), x, 0.05, z, 10).rotation.z = Math.PI / 2; }
    if (loaded) for (let k = 0; k < 6; k++) box(c, 0.16, 0.14 + (k % 3) * 0.05, 0.2, std(SECTIONS[(k * 5) % SECTIONS.length].color), -0.15 + (k % 3) * 0.15, 0.55, -0.2 + Math.floor(k / 3) * 0.3);
    return c;
  }
  private buildCart() { this.cart = this.trolleyMesh(); this.cart.add(this.cartItems); this.cart.visible = false; this.grp.add(this.cart); }

  // =========================================================================================== in & out
  enter() {
    this.active = true; this.grp.visible = true; this.party = null; this.mates = []; this.crumbs = [];
    this.lines = []; this.hasCart = false; this.cart.visible = false; this.bagged = this.paid = false; this.spent = 0; this.receipt = []; this.redrawCart();
    this.lane = -1; this.qIdx = -1; this.queue = LANES.map(() => []); this.seated = false; this.seatT = -1; this.cookT = -1; this.clearPlates(); this.ate = { kcal: 0, p: 0, c: 0, f: 0 };
    this.shoppers.forEach((s, i) => { s.mode = 'gone'; s.wait = 0.5 + i * 2.2; s.p.root.visible = s.cart.visible = false; s.path = []; });
    // a few people already shopping and queuing so the store isn't empty when you walk in
    this.shoppers.slice(0, 6).forEach((s, i) => { s.wait = 0; this.spawn(s, i < 3 ? 'queue' : 'shop'); });
    const P = this.P; P.pos.set(Q.x, 0, Q.z + 10.6); P.yaw = 0; P.pitch = -0.05; P.frozen = false; P.eyeOverride = null; P.lift = 0; P.roll = 0;
    this.scene.fog = null; this.hud.classList.remove('hidden'); this.drawHud();
    this.A.tune(null, [659, 523], 0.35, 0.05, 'sine');
    this.host.setDuo(false);
    if (this.host.family()) { this.sit('family'); return; }
    const fam = this.famNames(), duo = this.host.omarOnly();
    const opts = duo ? ['Omar and me', fam ? `Call the family to meet us (${fam})` : ''] : [fam ? `With the family (${fam}): they meet me here` : '', 'Just me', 'With the gym bros (they\'re by the trolleys)'];
    const kinds: ('duo' | 'family' | 'alone' | 'bros')[] = duo ? ['duo', 'family'] : ['family', 'alone', 'bros'];
    const map: ('duo' | 'family' | 'alone' | 'bros')[] = [], shown: string[] = []; opts.forEach((o, i) => { if (o) { shown.push(o); map.push(kinds[i]); } });
    const pick = (k: 'duo' | 'family' | 'alone' | 'bros') => { if (k === 'duo') { this.host.setDuo(true); this.sit('family'); } else this.sit(k); };
    setTimeout(() => { if (this.active && !this.party) this.g.ui.choose(duo ? 'Seoudi Market. Omar is grabbing a trolley already.' : 'Seoudi Market. Who\'s shopping with me?', shown, i => { if (this.active && !this.party) pick(i >= 0 ? map[i] : map[0]); }, 20000); }, 600);
  }
  exit() {
    if (!this.active && !this.grp.visible) return;
    this.active = false; this.grp.visible = false; this.modal = false; this.pick.classList.add('hidden'); this.hud.classList.add('hidden'); document.body.classList.remove('squishing');
    this.hots.forEach(h => h.box.makeEmpty());
    const P = this.P; P.frozen = false; P.eyeOverride = null;
    const f = this.host.fam;
    for (const m of this.mates) {
      if (m.who === 'bro') { m.obj.visible = false; continue; }
      this.scene.attach(m.obj); m.obj.visible = false; m.obj.scale.setScalar(1);
    }
    f.mom.body.position.y = 0; f.mom.feet.forEach(x => (x.visible = true)); f.dad.body.position.y = 0; f.girl.legs.forEach(l => (l.rotation.x = 0)); f.girl.body.position.y = 0.84;
    this.mates = []; this.party = null;
  }
  private famNames() {
    const h = this.host, n = [h.momOk() ? 'Mom' : '', h.dadOk() ? 'Dad' : '', h.omarOk() ? 'Omar' : '', h.karmaOk() ? 'Karma' : '', h.kittyOk() ? 'the kitty' : ''].filter(Boolean);
    return n.length ? n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : '';
  }
  /** Who came along. They follow you round the store. */
  private sit(party: 'family' | 'alone' | 'bros') {
    this.party = party; this.mates = []; const f = this.host.fam, h = this.host; let lag = 1;
    const add = (who: Who, name: string, obj: THREE.Group, pitch: number, L?: Lifter) => {
      this.grp.add(obj); obj.visible = true; obj.scale.setScalar(1); const n = this.mates.length, pos = new THREE.Vector3([-0.8, 0.8, -1.6, 1.6, 0][n] ?? 0, 0, [11.1, 11.1, 11.5, 11.5, 12.0][n] ?? 12);
      const hot = this.hots.find(x => x.id === 'sd-mate-' + this.mates.length)!;
      this.mates.push({ who, name, obj, pitch, L, hot, lag: lag++, pos, yaw: Math.PI, dish: 0 });
    };
    if (party === 'family') {
      if (h.momOk()) { add('mom', 'Mom', f.mom.root, 1.0); f.mom.body.position.y = 0; f.mom.feet.forEach(x => (x.visible = true)); }
      if (h.dadOk()) { add('dad', 'Dad', f.dad.root, 0.6); f.dad.body.position.y = 0; }
      if (h.omarOk()) { add('omar', 'Omar', f.omar.root, 0.78, f.omar); f.omar.showTag(false); }
      if (h.karmaOk()) { add('karma', 'Karma', f.girl.root, 1.35); f.girl.seated.forEach(x => (x.visible = false)); f.girl.legs.forEach(l => { l.visible = true; l.rotation.x = 0; }); f.girl.body.position.set(0, 0.84, 0); f.girl.root.scale.setScalar(1); }
      if (h.kittyOk()) add('kitty', 'The kitty', f.kitty.root, 1);
      const dishes: Record<string, number> = { mom: 7, dad: 1, omar: 6, karma: 4, kitty: 6 };
      this.mates.forEach(m => (m.dish = dishes[m.who] ?? 0));
    } else if (party === 'bros') {
      if (!this.bros.length) BROS.forEach(look => { const L = new Lifter(look); L.pump = { chest: 0.55, back: 0.6, shoulders: 0.5, biceps: 0.6, triceps: 0.5, legs: 0.45, abs: 0.5 }; this.bros.push(L); });
      this.bros.forEach((L, i) => { add('bro', L.look.name!, L.root, 0.72 + i * 0.06, L); L.showTag(true); this.mates[this.mates.length - 1].dish = [6, 0, 5, 1][i]; });
    }
    for (const m of this.mates) { m.obj.position.copy(m.pos); m.obj.rotation.set(0, m.yaw, 0); }
    const hello: [string, string, number] | null = party === 'family' ? (h.momOk() ? ['Mom', 'Get a trolley. A BIG one. And stay where I can see you.', 1] : h.dadOk() ? ['Dad', 'Bread, coffee, ful. Then home. Quick.', 0.6] : h.omarOk() ? ['Omar', 'Chicken breast aisle first, bro. Then oats. Then Greek yogurt. Then more chicken.', 0.78] : null)
      : party === 'bros' ? [this.bros[0].look.name!, 'BRO! Grocery haul day! Chicken breast or death!', 0.72] : null;
    if (hello) setTimeout(() => this.say(hello[0], hello[1], hello[2]), 700);
    this.g.ui.toast('Take a trolley by the doors (E). Look at a shelf and press E to shop. L: your trolley. Pay at a checkout lane.');
  }
  leaveAsk() {
    if (!this.active || this.modal) return;
    if (this.seated) { this.standUp(); return; }
    if (this.lane >= 0) { this.g.ui.choose('Leave the queue?', ['Leave the queue', 'Keep waiting'], i => { if (i === 0) this.leaveQueue(); }, 10000); return; }
    const unpaid = this.lines.length > 0 && !this.paid;
    if (unpaid) { this.g.ui.choose(`My trolley has ${this.count()} items I haven\'t paid for.`, ['Go to a checkout and pay', 'Put everything back and leave', 'Keep shopping'], i => { if (i === 0) this.g.ui.toast('Look at the end of a checkout queue (lanes 1–4) and press E.'); else if (i === 1) { this.lines = []; this.redrawCart(); this.goOut(); } }, 15000); return; }
    this.g.ui.choose('Leave Seoudi Market?', ['Out to the car', 'Not yet'], i => { if (i === 0) this.goOut(); }, 10000);
  }
  private goOut() {
    if (this.party === 'family' && this.host.momOk()) this.say('Mom', this.paid ? 'Everybody carry a bag. Yes, you too, Karma.' : 'We came all this way and bought NOTHING?', 1);
    else if (this.party === 'bros') this.say(this.bros[0].look.name!, 'Haul secured! Meal prep Sunday, bros!', 0.72);
    this.host.leave();
  }

  // =========================================================================================== talking
  private say(who: string, text: string, pitch: number) { this.g.ui.say(`${who}: "${text}"`); speak(text, { who, lang: 'en', pitch, rate: 1.05, volume: 0.8 }); }
  private mateSays(m: Mate, text: string) { if (m.who === 'kitty') { this.A.meow(m.obj.getWorldPosition(new THREE.Vector3()).setY(0.4)); return; } this.say(m.name, text, m.pitch); }
  private comment(sec: string) {
    const opts = this.mates.flatMap(m => { const l = COMMENTS[m.who]?.[sec]; return l ? [{ m, l }] : []; });
    if (!opts.length) return; const o = opts[Math.floor(Math.random() * opts.length)];
    setTimeout(() => this.active && this.mateSays(o.m, o.l[Math.floor(Math.random() * o.l.length)]), 500);
  }

  // =========================================================================================== the picker (shelves, hot food, your trolley)
  private openSection(id: string) {
    const sec = SECTIONS.find(s => s.id === id); if (!sec) return;
    if (this.paid) { this.g.ui.toast('Already paid. Leave with G (or keep looking around).'); return; }
    if (!this.hasCart) this.takeCart(true);
    this.pk = { mode: 'shelf', sec, qty: sec.items.map(() => 0), sel: 0 }; this.openPick(); this.comment(id);
  }
  private openHot() {
    if (this.seated && this.mine.length) { this.g.ui.toast('Finish what\'s on your plate first (E to eat).'); return; }
    if (this.cookT >= 0) { this.g.ui.toast('The chef is plating your order.'); return; }
    this.pk = { mode: 'hot', qty: HOT.map(() => 0), sel: 0 }; this.openPick();
    this.say('The chef', 'Everything is hot and fresh. What can I get you?', 0.85);
  }
  openCart() {
    if (!this.active || this.modal) return;
    if (!this.lines.length) { this.g.ui.toast(this.hasCart ? 'The trolley is empty. Look at a shelf and press E.' : 'No trolley yet. Take one by the doors (E).'); return; }
    if (this.paid) { this.g.ui.say(`Receipt · ${this.receipt.join(' · ')}`); return; }
    this.pk = { mode: 'cart', qty: this.lines.map(l => l.qty), sel: 0 }; this.openPick();
  }
  private openPick() { this.modal = true; this.drawPick(); this.pick.classList.remove('hidden'); document.body.classList.add('squishing'); if (document.pointerLockElement) document.exitPointerLock(); }
  private closePick() { if (!this.modal) return; this.modal = false; this.pick.classList.add('hidden'); document.body.classList.remove('squishing'); this.g.ui.onLock(); }
  private bump(i: number, d: number) { const max = this.pk.mode === 'hot' ? 4 : 12; this.pk.qty[i] = Math.max(0, Math.min(max, this.pk.qty[i] + d)); this.pk.sel = i; if (d > 0) this.A.click(this.P.camera.position, 1600, 0.1); this.drawPick(); }
  private drawPick() {
    const pk = this.pk, list = this.pick.querySelector('.szl')!;
    const rows = pk.mode === 'shelf' ? pk.sec!.items.map(x => ({ name: x.name, desc: x.desc, egp: x.egp, mac: '' }))
      : pk.mode === 'hot' ? HOT.map(x => ({ name: x.name, desc: x.desc, egp: x.egp, mac: `<i class="k">${x.kcal} kcal</i><i>P ${x.p} g</i><i>C ${x.c} g</i><i>F ${x.f} g</i>` }))
      : this.lines.map(l => ({ name: l.item.name, desc: l.item.desc, egp: l.item.egp, mac: '' }));
    this.pick.querySelector('.sdt')!.textContent = pk.mode === 'shelf' ? pk.sec!.name : pk.mode === 'hot' ? 'Hot food · eat in at the tables' : 'My trolley · − to put things back';
    list.innerHTML = rows.map((r, i) => `<div class="szr${i === pk.sel ? ' sel' : ''}${pk.qty[i] ? ' on' : ''}" data-i="${i}"><div class="szn"><b>${esc(r.name)}</b><span>${esc(r.desc)}</span></div><div class="szmac">${r.mac}</div><div class="szp">${fmt(r.egp)} EGP</div>
      <div class="szq"><button data-a="-" data-i="${i}">−</button><em>${pk.qty[i]}</em><button data-a="+" data-i="${i}">+</button></div></div>`).join('');
    list.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); this.bump(+b.dataset.i!, b.dataset.a === '+' ? 1 : -1); }));
    list.querySelectorAll<HTMLElement>('.szr').forEach(r => r.addEventListener('click', () => { this.pk.sel = +r.dataset.i!; this.drawPick(); }));
    list.querySelector('.szr.sel')?.scrollIntoView({ block: 'nearest' });
    const sum = rows.reduce((s, r, i) => s + r.egp * pk.qty[i], 0), n = pk.qty.reduce((s, q) => s + q, 0);
    const okB = this.pick.querySelector<HTMLButtonElement>('[data-m="ok"]')!;
    okB.innerHTML = pk.mode === 'shelf' ? '🛒 Put in the trolley<kbd>Enter</kbd>' : pk.mode === 'hot' ? '🍽 Order and sit down<kbd>Enter</kbd>' : '✓ Done<kbd>Enter</kbd>';
    const hs = pk.mode === 'hot' ? HOT.reduce((s, x, i) => ({ k: s.k + x.kcal * pk.qty[i], p: s.p + x.p * pk.qty[i], c: s.c + x.c * pk.qty[i], f: s.f + x.f * pk.qty[i] }), { k: 0, p: 0, c: 0, f: 0 }) : null;
    this.pick.querySelector('.szt')!.innerHTML = pk.mode === 'cart' ? `<b>Trolley:</b> ${n} items · <b>${fmt(sum)} EGP</b>` : n ? `<b>${n} picked</b> · ${fmt(sum)} EGP${hs ? ` · <b>${fmt(hs.k)} kcal</b> · P ${hs.p} g · C ${hs.c} g · F ${hs.f} g` : ''} · trolley so far ${fmt(this.total())} EGP` : `Pick something: + on a row (or → on the highlighted one). Trolley: ${this.count()} items · ${fmt(this.total())} EGP`;
    const mates = pk.mode === 'hot' ? this.mates.map(m => `${m.who === 'kitty' ? 'The kitty' : m.name}: ${HOT[m.dish].name}${m.who === 'kitty' ? ' (the chicken, picked off the bone)' : ''}`) : [];
    this.pick.querySelector('.szmates')!.textContent = mates.length ? 'The table is having: ' + mates.join(' · ') : '';
    this.pick.querySelector('.szf')!.textContent = pk.mode === 'hot' ? '↑ ↓ choose · ← → or − + amount · Enter order · typical calories and macros per serving · prices in EGP' : '↑ ↓ choose · ← → or − + amount · Enter confirm · Esc close · prices in EGP';
  }
  private confirm() {
    const pk = this.pk;
    if (pk.mode === 'shelf') {
      const sec = pk.sec!; let n = 0;
      sec.items.forEach((x, i) => { if (!pk.qty[i]) return; n += pk.qty[i]; const l = this.lines.find(y => y.item === x); if (l) l.qty += pk.qty[i]; else this.lines.push({ item: x, sec: sec.id, qty: pk.qty[i] }); });
      this.closePick(); if (!n) return;
      this.A.thud(this.cart.getWorldPosition(new THREE.Vector3()).setY(0.6), 0.25, 140); this.redrawCart(); this.host.popup(`+${n} in the trolley · ${fmt(this.total())} EGP`);
      return;
    }
    if (pk.mode === 'cart') { this.lines.forEach((l, i) => (l.qty = pk.qty[i])); this.lines = this.lines.filter(l => l.qty > 0); this.closePick(); this.redrawCart(); return; }
    if (!pk.qty.some(q => q)) { this.g.ui.toast('Pick at least one dish.'); return; }
    this.pending = pk.qty.slice(); this.closePick(); this.cookT = 3.5;
    const first = !this.plates.userData.mates, cost = HOT.reduce((s, x, i) => s + x.egp * pk.qty[i], 0) + (first ? this.mates.filter(m => m.who !== 'kitty').reduce((s, m) => s + HOT[m.dish].egp, 0) : 0);
    this.spent += cost;
    const payer = this.party === 'family' && this.host.momOk() ? 'Mom pays at the counter' : this.party === 'family' && this.host.dadOk() ? 'Dad pays at the counter' : this.party === 'bros' ? `split five ways, ${fmt(cost / 5)} EGP each` : 'paid at the counter';
    this.host.popup(`🍽 ${fmt(cost)} EGP · ${payer}`);
    this.say('The chef', 'Two minutes. Grab a table, I\'ll bring it over.', 0.85);
    if (!this.seated) this.walkToSeat();
  }
  private count() { return this.lines.reduce((s, l) => s + l.qty, 0); }
  private total() { return this.lines.reduce((s, l) => s + l.qty * l.item.egp, 0); }

  // =========================================================================================== the trolley
  private takeCart(auto = false) {
    if (this.hasCart) return; this.hasCart = true; this.cart.visible = true; this.drawHud(); this.A.click(this.P.pos.clone().setY(0.8), 900, 0.2);
    this.g.ui.toast(auto ? 'I grab a trolley from the row by the doors.' : 'Trolley! It pulls a little to the left. They all do.');
    const kit = this.mates.find(m => m.who === 'kitty'); if (kit) { kit.inCart = true; this.cart.add(kit.obj); kit.obj.position.set(0, 0.95, -0.3); kit.obj.rotation.set(0, Math.PI, 0); setTimeout(() => this.active && this.say('Karma', 'The kitty is riding in the trolley! In the baby seat!', 1.35), 900); }
  }
  private redrawCart() {
    for (const c of [...this.cartItems.children]) this.cartItems.remove(c);
    let k = 0;
    for (const l of this.lines) for (let q = 0; q < l.qty && k < 48; q++, k++) {
      const sec = SECTIONS.find(s => s.id === l.sec)!, col = this.bagged ? ['#2e7d32', '#f9a825', '#1565c0'][k % 3] : sec.color;
      const b = box(this.cartItems, 0.13, 0.1 + ((k * 7) % 5) * 0.025, 0.15, std(col, { roughness: 0.6 }), -0.18 + (k % 4) * 0.12, 0.52 + Math.floor(k / 16) * 0.13, -0.3 + (Math.floor(k / 4) % 4) * 0.18);
      b.rotation.y = ((k * 13) % 7) * 0.08;
    }
    this.drawHud();
  }

  // =========================================================================================== queueing and paying
  private joinLane(i: number) {
    if (this.lane >= 0) return;
    if (this.paid) { this.g.ui.toast('Already paid. G to leave.'); return; }
    if (!this.lines.length) { this.g.ui.toast('Nothing to pay for yet. Fill the trolley first.'); return; }
    if (i === 1 && this.count() > 10) { this.say('The cashier', `Sorry, this is the express lane. Ten items or less. You have ${this.count()}.`, 1.1); return; }
    const q = this.queue[i]; if (q.length >= 4) { this.g.ui.toast('That queue is too long. Try another lane.'); return; }
    q.push('me'); this.lane = i; this.qIdx = q.length - 1; this.P.frozen = true; this.scanT = 0; this.scanI = 0;
    if (this.party === 'family') { const m = this.mates.find(x => x.who === 'dad' || x.who === 'mom'); if (m) this.mateSays(m, q.length > 2 ? 'Of course we picked the slowest lane. Every time.' : 'Good, a short queue.'); }
    else if (this.party === 'bros') this.mateSays(this.mates[1] ?? this.mates[0], 'Queue cardio, bro. Calf raises while we wait.');
    this.g.ui.toast('In the queue. G to leave it.');
  }
  private leaveQueue() {
    if (this.lane < 0) return; const q = this.queue[this.lane]; q.splice(q.indexOf('me'), 1); this.lane = -1; this.qIdx = -1; this.P.frozen = false;
  }
  private payAsk() {
    const total = this.total(), n = this.count();
    const payer = this.party === 'family' && this.host.momOk() ? 'Mom pays (she checks every line on the receipt).' : this.party === 'family' && this.host.dadOk() ? 'Dad pays, sighing.' : this.party === 'bros' ? `Split five ways: ${fmt(total / 5)} EGP each.` : 'On my own card.';
    this.g.ui.choose(`${n} items · ${fmt(total)} EGP. ${payer}`, ['Pay by card', 'Pay cash'], k => {
      this.paid = true; this.spent += total; this.A.chime(); this.host.popup(`PAID · ${fmt(total)} EGP`, true);
      this.receipt = this.lines.map(l => `${l.qty}× ${l.item.name} ${fmt(l.qty * l.item.egp)}`).concat([`TOTAL ${fmt(total)} EGP`]);
      this.bagged = true; this.redrawCart();
      this.say('The cashier', k === 1 ? 'Here is your change. Thank you, come again!' : 'Approved. Thank you for shopping at Seoudi!', 1.1);
      if (this.party === 'family' && this.host.momOk()) setTimeout(() => this.active && this.say('Mom', total > 2500 ? `${fmt(total)} pounds?! What did you PUT in there?` : 'Good. Reasonable. Now everybody carry a bag.', 1), 2200);
      const q = this.queue[this.lane]; q.splice(q.indexOf('me'), 1); this.lane = -1; this.qIdx = -1; this.P.frozen = false;
      this.g.ui.toast('Bagged. Grab a hot meal at the counter, or G to head out to the car.');
    }, 20000);
  }

  // =========================================================================================== hot food at the tables
  private walkToSeat() { this.from.copy(this.P.pos); this.seatT = 0; this.P.frozen = true; }
  private standUp() { this.seated = false; this.P.frozen = false; this.P.eyeOverride = null; const p = seatAt(SEATS[0], R_SEAT + 0.7).add(Q); this.P.pos.set(p.x, 0, p.z); this.placeMatesStanding(); this.drawHud(); }
  private placeMatesStanding() { const f = this.host.fam; f.mom.body.position.y = 0; f.mom.feet.forEach(x => (x.visible = true)); f.dad.body.position.y = 0; f.girl.body.position.y = 0.84; f.girl.legs.forEach(l => (l.rotation.x = 0)); for (const m of this.mates) if (m.who === 'kitty' && this.hasCart) { m.inCart = true; this.cart.add(m.obj); m.obj.position.set(0, 0.95, -0.3); m.obj.rotation.set(0, Math.PI, 0); } }
  private seatMates() {
    const f = this.host.fam;
    this.mates.forEach((m, i) => {
      const s = seatAt(SEATS[i + 1]); if (m.inCart) { m.inCart = false; this.grp.attach(m.obj); }
      m.pos.copy(s); m.yaw = yawTo(s, TABLE); m.obj.position.copy(s); m.obj.rotation.set(0, m.yaw, 0);
      if (m.who === 'mom') { m.obj.position.y = 0.05; f.mom.body.position.y = -0.48; f.mom.feet.forEach(x => (x.visible = false)); }
      else if (m.who === 'dad') { m.obj.position.y = 0.05; f.dad.body.position.y = -0.48; }
      else if (m.who === 'karma') { f.girl.body.position.y = 0.5; f.girl.legs.forEach(l => (l.rotation.x = -1.45)); }
      else if (m.who === 'kitty') m.obj.position.y = 0.5;
      else if (m.L) { m.obj.position.y = -0.29; m.L.target = this.sitPose(0); }
    });
  }
  private sitPose(eat: number): Joints { return { sh: [-0.55 - eat * 0.6, 0, -0.14], shL: [-0.5, 0, 0.14], el: [-0.95 - eat * 0.7, 0, 0], elL: [-0.9, 0, 0], torso: [0.1, 0, 0], head: [0.1 + eat * 0.15, 0, 0], hip: [-1.5, -1.5], knee: [1.5, 1.5] }; }
  private serve() {
    const n = this.pending.reduce((s, q) => s + q, 0); let k = 0; const base = seatAt(SEATS[0], 0.6);
    this.pending.forEach((q, i) => { for (let j = 0; j < q; j++) { const m = this.plate(HOT[i].col); m.position.set(base.x, 0, base.z + (k - (n - 1) / 2) * 0.36); this.plates.add(m); this.mine.push({ dish: i, left: BITES, mesh: m }); k++; } });
    if (!this.plates.userData.mates) { this.plates.userData.mates = true; this.mates.forEach((m, i) => { const p = seatAt(SEATS[i + 1], 0.6); const pl = this.plate(HOT[m.dish].col); pl.position.copy(p); if (m.who === 'kitty') pl.scale.setScalar(0.6); this.plates.add(pl); }); }
    this.pending = []; this.A.click(this.P.pos.clone().setY(0.8), 2400, 0.15); this.host.popup('🍽 Hot and fresh!', true); this.drawHud();
    this.g.ui.toast('E to eat · look at someone and E to talk · G to stand up');
  }
  private plate(col: string) { const g = new THREE.Group(); cyl(g, 0.17, 0.15, 0.02, std('#fbfbfb', { roughness: 0.3 }), 0, 0.79, 0, 20); const food = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), std(col, { roughness: 0.75 })); food.scale.set(1, 0.32, 0.8); food.position.y = 0.82; g.add(food); return g; }
  private clearPlates() { for (const c of [...this.plates.children]) this.plates.remove(c); this.plates.userData.mates = false; this.mine = []; }
  private bite() {
    const d = this.mine[0];
    if (!d) { if (this.cookT >= 0) this.g.ui.toast('The chef is bringing it.'); else this.openHot(); return; }
    const h = HOT[d.dish]; d.left--; this.g.body?.eat(h.kcal / BITES, h.name); this.ate.kcal += h.kcal / BITES; this.ate.p += h.p / BITES; this.ate.c += h.c / BITES; this.ate.f += h.f / BITES;
    this.A.munch(); const k = Math.max(0.12, d.left / BITES); d.mesh.children[1].scale.set(k, 0.32 * k + 0.05, 0.8 * k);
    this.host.popup(`+${Math.round(h.kcal / BITES)} kcal · +${Math.round(h.p / BITES)} g protein`);
    if (d.left <= 0) { d.mesh.children[1].visible = false; this.mine.shift(); if (!this.mine.length) { this.host.popup('CLEAN PLATE', true); const m = this.mates.find(x => x.who !== 'kitty'); if (m) setTimeout(() => this.active && this.mateSays(m, m.who === 'mom' ? 'Good. Now we finish the shopping.' : m.who === 'bro' ? `${Math.round(this.ate.p)} grams of protein, bro! Supermarket gains!` : m.who === 'omar' ? 'Clean plate. Protein window: secured.' : m.who === 'dad' ? 'Not bad for a supermarket. Not bad at all.' : 'You ate SO fast.'), 800); } }
    this.drawHud();
  }

  // =========================================================================================== prompts & E
  /** Staff you can talk to (talk.ts). */
  talkers(): Talker[] {
    if (!this.active) return [];
    return [...this.cashiers.map((p, i) => personTalker('sd-cashier-' + i, p, PERSONAS.cashier, 'scanning shopping at a checkout')), ...this.staff.map((p, i) => personTalker('sd-staff-' + i, p, PERSONAS.clerk, 'stacking a shelf'))].filter((t): t is Talker => !!t);
  }
  prompt(id: string) {
    if (id === 'sd-trolley') return this.hasCart ? 'The trolley bay' : 'Take a trolley';
    if (id === 'sd-hot') return this.seated ? 'Order more · hot food' : 'Order · hot food counter';
    if (id === 'sd-exit') return 'Leave · out to the car';
    if (id.startsWith('sd-sec-')) { const s = SECTIONS.find(x => 'sd-sec-' + x.id === id); return s ? `Shop · ${s.name}` : ''; }
    if (id.startsWith('sd-lane-')) { const i = +id.slice(8), n = this.queue[i].length; return this.lane >= 0 ? 'In the queue' : `Join the queue · lane ${i + 1}${i === 1 ? ' (express ≤10)' : ''} · ${n ? `${n} ahead` : 'nobody waiting'}`; }
    if (id.startsWith('sd-mate-')) { const m = this.mates[+id.slice(8)]; return m ? m.who === 'kitty' ? 'Pet · the kitty' : `Talk · ${m.name}` : ''; }
    return '';
  }
  interact(id: string) {
    if (this.modal || !this.active || this.seatT >= 0) return;
    if (id === 'sd-trolley') { this.takeCart(); return; }
    if (id === 'sd-hot') { this.openHot(); return; }
    if (id === 'sd-exit') { this.leaveAsk(); return; }
    if (id.startsWith('sd-sec-')) { this.openSection(id.slice(7)); return; }
    if (id.startsWith('sd-lane-')) { this.joinLane(+id.slice(8)); return; }
    if (id.startsWith('sd-mate-')) { const m = this.mates[+id.slice(8)]; if (!m) return; if (m.who === 'kitty') { this.A.purr(); this.g.ui.say(m.inCart ? 'The kitty sits in the trolley\'s baby seat like a queen being driven through her kingdom.' : 'The kitty headbutts my hand and purrs.'); return; } const l = ROAM[m.who]; if (l) this.mateSays(m, l[Math.floor(Math.random() * l.length)]); return; }
    if (this.seated) this.bite();
  }
  private drawHud() {
    const s = this.hud.querySelector('.szs')!, a = this.ate;
    s.innerHTML = `<b>SEOUDI MARKET</b><span>${this.hasCart ? `Trolley: <b>${this.count()} items</b> · ${fmt(this.total())} EGP${this.paid ? ' · paid ✓' : ''}` : 'No trolley yet · by the doors'}</span>${a.kcal ? `<span>Eaten: <b>${fmt(a.kcal)} kcal</b> · P ${Math.round(a.p)} g · C ${Math.round(a.c)} g · F ${Math.round(a.f)} g</span>` : ''}${this.mine.length ? `<span>On my plate: ${esc(HOT[this.mine[0].dish].name)} (${this.mine[0].left}/${BITES})</span>` : this.cookT >= 0 ? '<span>The chef is plating…</span>' : ''}${this.lane >= 0 ? `<span>Queue, lane ${this.lane + 1}: ${this.qIdx === 0 ? 'my turn' : `${this.qIdx} ahead`}</span>` : ''}`;
  }

  // =========================================================================================== other shoppers
  private aislePath(from: THREE.Vector3, to: THREE.Vector3) {
    const ax = AISLES.reduce((b, x) => Math.abs(x - from.x) < Math.abs(b - from.x) ? x : b, AISLES[0]), bx = AISLES.reduce((b, x) => Math.abs(x - to.x) < Math.abs(b - to.x) ? x : b, AISLES[0]);
    if (Math.abs(ax - bx) < 0.1 && Math.abs(from.x - ax) < 0.5) return [new THREE.Vector3(ax, 0, to.z)];
    const cross = Math.abs(from.z - FRONT) + Math.abs(to.z - FRONT) < Math.abs(from.z - BACK) + Math.abs(to.z - BACK) ? FRONT : BACK;
    return [new THREE.Vector3(from.x, 0, cross), new THREE.Vector3(bx, 0, cross), new THREE.Vector3(bx, 0, to.z)];
  }
  private spawn(s: Shopper, mode: 'shop' | 'queue') {
    s.p.root.visible = s.cart.visible = true; s.stops = 1 + Math.floor(Math.random() * 4); s.t = Math.random() * 10;
    if (mode === 'queue') { const lane = [0, 2, 3, 0, 2][Math.floor(Math.random() * 5)]; const q = this.queue[lane]; if (q.length < 3) { q.push(s); s.lane = lane; s.mode = 'queue'; s.p.root.position.copy(qSpot(lane, q.length - 1)); s.path = []; return; } }
    const x = AISLES[Math.floor(Math.random() * AISLES.length)]; s.p.root.position.set(x, 0, -9 + Math.random() * 10); s.mode = 'shop'; s.path = []; s.wait = 1 + Math.random() * 3;
  }
  private stepShopper(s: Shopper, dt: number) {
    const r = s.p.root, t = this.t;
    if (s.mode === 'gone') { s.wait -= dt; if (s.wait <= 0) { s.p.root.visible = s.cart.visible = true; r.position.copy(DOOR); s.mode = 'in'; s.path = [new THREE.Vector3(0, 0, 8.6), new THREE.Vector3(-5.3, 0, 8.6), new THREE.Vector3(-5.3, 0, FRONT)]; s.stops = 2 + Math.floor(Math.random() * 4); } return; }
    let moving = false;
    if (s.path.length) {
      const to = s.path[0], d = to.clone().sub(r.position); d.y = 0; const dist = d.length();
      if (dist < 0.06) s.path.shift(); else { r.position.addScaledVector(d.normalize(), Math.min(dist, 1.0 * dt)); let dy = Math.atan2(d.x, d.z) - s.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); s.yaw += dy * Math.min(1, dt * 6); moving = true; }
    } else {
      s.wait -= dt;
      if (s.mode === 'in') { s.mode = 'shop'; s.wait = 0.5; }
      else if (s.mode === 'shop' && s.wait <= 0) {
        if (s.stops-- > 0) { const to = new THREE.Vector3(AISLES[Math.floor(Math.random() * AISLES.length)], 0, -9 + Math.random() * 10); s.path = this.aislePath(r.position, to); s.wait = 2 + Math.random() * 4; }
        else { const lane = [0, 2, 3, 0, 2, 1][Math.floor(Math.random() * 6)]; const q = this.queue[lane]; if (q.length < 4) { q.push(s); s.lane = lane; s.mode = 'queue'; const spot = qSpot(lane, q.length - 1); s.path = [...this.aislePath(r.position, new THREE.Vector3(r.position.x, 0, FRONT)), new THREE.Vector3(spot.x, 0, FRONT), spot]; } else s.stops = 1; }
      }
      else if (s.mode === 'queue') { const i = this.queue[s.lane].indexOf(s); const spot = qSpot(s.lane, i); if (r.position.distanceTo(spot) > 0.08) s.path = [spot]; else if (i === 0) { s.mode = 'till'; s.wait = 5 + Math.random() * 5; } s.yaw += (0 - s.yaw) * Math.min(1, dt * 4); }
      else if (s.mode === 'till') { if (Math.random() < dt * 2.2) this.beep(s.lane, 0.04); if (s.wait <= 0) { const q = this.queue[s.lane]; q.splice(q.indexOf(s), 1); s.mode = 'out'; s.path = [new THREE.Vector3(LANES[s.lane] - 0.75, 0, 8.4), new THREE.Vector3(0, 0, 9.5), DOOR.clone()]; } }
      else if (s.mode === 'out') { s.mode = 'gone'; s.p.root.visible = s.cart.visible = false; s.wait = 6 + Math.random() * 12; }
    }
    if (s.mode === 'queue' && !s.path.length) s.yaw = 0;
    r.rotation.y = s.yaw; posePerson(s.p, moving ? 'walk' : 'stand', t + s.t, s.t);
    if (!moving && s.mode === 'shop' && s.wait > 1) { s.p.arms[1].rotation.x = -1.3 + Math.sin(t * 2 + s.t) * 0.2; r.rotation.y = s.yaw + (Math.round(r.position.x) % 2 ? Math.PI / 2 : -Math.PI / 2) * 0.6; }
    else { s.p.arms.forEach(a => (a.rotation.x = -0.9)); } // hands on the trolley
    const fwd = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw)); s.cart.position.copy(r.position).addScaledVector(fwd, 0.7); s.cart.rotation.y = s.yaw + Math.PI;
  }
  private beep(lane: number, vol = 0.07) { this.A.click(new THREE.Vector3(Q.x + LANES[lane] + 0.15, 1, Q.z + 6.9), 2900, vol); }

  // =========================================================================================== per frame
  update(dt: number) {
    if (!this.active) return;
    this.t += dt; const t = this.t, P = this.P, L = P.pos.clone().sub(Q);
    // automatic doors slide open when someone is near
    const near = L.distanceTo(new THREE.Vector3(0, 0, 12.8)) < 2.6 || this.shoppers.some(s => s.p.root.visible && s.p.root.position.distanceTo(new THREE.Vector3(0, 0, 12.4)) < 2.2);
    this.doors.forEach((d, i) => { const want = (i ? 1 : -1) * (near ? 1.55 : 0.78); d.position.x += (want - d.position.x) * Math.min(1, dt * 5); });
    this.belts.forEach(b => (b.offset.y = (b.offset.y + dt * 0.3) % 1));
    // shoppers and staff
    for (const s of this.shoppers) this.stepShopper(s, dt);
    this.staff.forEach((p, i) => { if ((p as Person & { diner?: boolean }).diner) { posePerson(p, 'sit', t, i); p.arms[1].rotation.x = -1.2 + Math.sin(t * 5 + i) * 0.2; } else { posePerson(p, 'stand', t, i); p.arms[0].rotation.x = -1.0 + Math.sin(t * 3 + i * 2) * 0.3; p.arms[1].rotation.x = -0.8 + Math.sin(t * 2.6 + i) * 0.3; } });
    this.cashiers.forEach((c, i) => { posePerson(c, 'stand', t, i); const busy = this.queue[i][0] !== undefined; c.arms[1].rotation.x = busy ? -1.1 + Math.sin(t * 9 + i) * 0.35 : -0.3; });
    // your trolley rolls in front of you
    if (this.hasCart) {
      if (this.seated || this.seatT >= 0) { this.cart.position.copy(seatAt(SEATS[0], R_SEAT + 0.9)); this.cart.rotation.y = Math.PI / 2; }
      else { const f = new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); this.cart.position.copy(L).addScaledVector(f, 0.95).setY(0); this.cart.rotation.y = P.yaw; }
    }
    // the queue: step forward when the line moves; beep my items through at the till
    if (this.lane >= 0) {
      const q = this.queue[this.lane]; this.qIdx = q.indexOf('me'); const spot = qSpot(this.lane, this.qIdx).add(Q);
      P.pos.lerp(new THREE.Vector3(spot.x, 0, spot.z), Math.min(1, dt * 2.5)); P.yaw += (Math.PI - P.yaw) * Math.min(1, dt * 2);
      if (this.qIdx === 0 && P.pos.distanceTo(spot) < 0.15) {
        const items = this.lines.flatMap(l => Array.from({ length: l.qty }, () => l.item));
        this.scanT -= dt;
        if (this.scanI >= 0 && this.scanI < items.length && this.scanT <= 0) { this.scanT = 0.45; this.beep(this.lane); this.host.popup(`BEEP · ${items[this.scanI].name} · ${fmt(items[this.scanI].egp)} EGP`); this.scanI++; if (this.scanI === 1) this.say('The cashier', 'Good evening! Do you have a loyalty card? ...No problem.', 1.1); }
        else if (this.scanI >= items.length && this.scanT <= 0 && this.scanI !== -1) { this.scanI = -1; this.payAsk(); }
      }
      this.drawHud();
    }
    // walking to the hot-food table
    if (this.seatT >= 0) {
      this.seatT += dt; const k = Math.min(1, this.seatT / 2.2), e = k * k * (3 - 2 * k), dest = seatAt(SEATS[0], R_SEAT + 0.05).add(Q);
      P.pos.lerpVectors(this.from, dest, e); let dy = yawTo(dest, TABLE.clone().add(Q)) + Math.PI - P.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); P.yaw += dy * Math.min(1, dt * 3); P.eyeOverride = 1.6 - e * 0.45;
      if (k >= 1) { this.seatT = -1; this.seated = true; P.eyeOverride = 1.15; this.seatMates(); this.drawHud(); }
    }
    if (this.cookT >= 0) { this.cookT -= dt; if (this.cookT < 0 && this.seated) this.serve(); else if (this.cookT < 0) this.cookT = 0.1; }
    // the family / bros follow you: each walks to where you were a few steps ago
    const last = this.crumbs[this.crumbs.length - 1];
    if (!this.seated && this.seatT < 0 && (!last || last.distanceTo(L) > 0.3)) { this.crumbs.push(L.clone()); if (this.crumbs.length > 60) this.crumbs.shift(); }
    for (const m of this.mates) this.stepMate(m, dt);
    // chatter and store announcements
    this.talkCd -= dt;
    if (this.talkCd <= 0 && !this.modal && this.mates.length) { this.talkCd = 24 + Math.random() * 16; const m = this.mates[Math.floor(Math.random() * this.mates.length)]; const l = ROAM[m.who]; if (m.who === 'kitty') this.A.meow(m.obj.getWorldPosition(new THREE.Vector3()).setY(0.5)); else if (l) this.mateSays(m, l[Math.floor(Math.random() * l.length)]); }
    this.annT -= dt;
    if (this.annT <= 0) { this.annT = 55 + Math.random() * 40; const a = ['Fresh baladi bread is out of the oven at the bakery.', 'Today at the butcher: fresh kofta, made in store.', 'Hot food counter: molokhia and grilled chicken, ready now.', 'Checkout lane two is express: ten items or less.']; this.A.tune(null, [784, 659, 523], 0.32, 0.05, 'sine'); setTimeout(() => { if (!this.active) return; const l = a[Math.floor(Math.random() * a.length)]; speak(l, { who: 'store speakers', lang: 'en', pitch: 1.1, rate: 1.0, volume: 0.4 }); this.g.ui.say(`Store speakers: "${l}"`); }, 1300); }
    // Karma sneaks sweets into the trolley now and then
    const karma = this.mates.find(m => m.who === 'karma');
    if (karma && this.hasCart && !this.paid && this.lane < 0) { this.karmaSneak -= dt; if (this.karmaSneak <= 0) { this.karmaSneak = 70 + Math.random() * 60; if (this.lines.length && Math.random() < 0.7) { const sw = SECTIONS.find(s => s.id === 'sweets')!, x = sw.items[Math.floor(Math.random() * sw.items.length)]; const l = this.lines.find(y => y.item === x); if (l) l.qty++; else this.lines.push({ item: x, sec: 'sweets', qty: 1 }); this.redrawCart(); this.say('Karma', `I put ${x.name.toLowerCase()} in the trolley. Don't look. It was always there.`, 1.35); } } }
    this.updateHots(L);
  }
  private stepMate(m: Mate, dt: number) {
    const t = this.t, f = this.host.fam;
    if (m.inCart) { m.obj.rotation.y = Math.PI + Math.sin(t * 0.8) * 0.4; f.kitty.head.rotation.y = Math.sin(t * 1.3) * 0.5; return; }
    if (this.seated) {
      const eating = this.plates.userData.mates && Math.sin(t * 0.9 + m.lag) > 0.3;
      if (m.L) { m.L.target = this.sitPose(eating ? 0.5 + Math.sin(t * 7) * 0.5 : 0); m.L.update(dt); }
      else if (m.who === 'mom') f.mom.arms[1].rotation.x = eating ? -1.3 + Math.sin(t * 6) * 0.15 : -0.7;
      else if (m.who === 'dad') f.dad.arms[1].rotation.x = eating ? -1.3 + Math.sin(t * 6) * 0.15 : -0.8;
      else if (m.who === 'karma') f.girl.arms[0].rotation.x = eating ? -1.4 + Math.sin(t * 7) * 0.2 : -0.8;
      return;
    }
    const idx = this.crumbs.length - 1 - m.lag * 4; const goal = idx >= 0 ? this.crumbs[idx] : null;
    let moving = false;
    if (goal) { const d = goal.clone().sub(m.pos); d.y = 0; const dist = d.length(); if (dist > 0.12) { const sp = Math.min(dist * 2.2, m.who === 'kitty' ? 2.4 : 2.0); m.pos.addScaledVector(d.normalize(), Math.min(dist, sp * dt)); let dy = Math.atan2(d.x, d.z) - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.yaw += dy * Math.min(1, dt * 7); moving = sp > 0.25; } }
    if (!moving && this.lane < 0) { const L = this.P.pos.clone().sub(Q); let dy = yawTo(m.pos, L) - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.yaw += dy * Math.min(1, dt * 2); }
    m.obj.position.set(m.pos.x, 0, m.pos.z); m.obj.rotation.y = m.yaw;
    const s = moving ? Math.sin(t * 7 + m.lag) : 0;
    if (m.L) { m.L.target = { sh: [s * 0.5, 0, -0.14], el: [-0.3, 0, 0], shL: [-s * 0.5, 0, 0.14], elL: [-0.3, 0, 0], hip: [s * 0.45, -s * 0.45], knee: [Math.max(0, -s) * 0.6, Math.max(0, s) * 0.6] }; m.L.update(dt, 10); }
    else if (m.who === 'mom') { f.mom.feet.forEach((x, i) => (x.position.z = 0.04 + (moving ? Math.sin(t * 7 + i * Math.PI) * 0.08 : 0))); f.mom.arms.forEach((a, i) => a.rotation.set(-1.1, 0, -(i ? 1 : -1) * 0.9)); m.obj.position.y = moving ? Math.abs(s) * 0.02 : 0; }
    else if (m.who === 'dad') { m.obj.position.y = moving ? Math.abs(s) * 0.03 : 0; f.dad.arms.forEach((a, i) => a.rotation.set(moving ? (i ? -s : s) * 0.4 : 0, 0, (i ? 1 : -1) * 0.12)); }
    else if (m.who === 'karma') { f.girl.legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(t * 11 + i * Math.PI) * 0.7 : 0)); m.obj.position.y = moving ? Math.abs(Math.sin(t * 11)) * 0.04 : 0; }
    else if (m.who === 'kitty') { f.kitty.legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(t * 14 + (i % 2 ? Math.PI : 0)) * 0.6 : 0)); f.kitty.tailPivot.rotation.y = Math.sin(t * 3) * 0.3; }
  }
  private updateHots(L: THREE.Vector3) {
    const set = (id: string, c: THREE.Vector3, s: THREE.Vector3) => this.hots.find(h => h.id === id)!.box.setFromCenterAndSize(c.clone().add(Q), s);
    const off = (id: string) => this.hots.find(h => h.id === id)!.box.makeEmpty();
    if (this.lane >= 0 || this.seatT >= 0) { this.hots.forEach(h => h.box.makeEmpty()); return; }
    set('sd-trolley', new THREE.Vector3(5.8, 0.7, 10.6), new THREE.Vector3(2.6, 1.4, 1.0));
    set('sd-exit', new THREE.Vector3(0, 1.4, 12.9), new THREE.Vector3(3.2, 2.8, 0.4));
    set('sd-hot', new THREE.Vector3(14.6, 1.1, 0.2), new THREE.Vector3(0.9, 1.2, 4.8));
    // shelf faces (both sides of every unit), produce tables, the back counters, the freezers
    SECTIONS.forEach(s => off('sd-sec-' + s.id));
    SHELVES.forEach((sx, u) => FACES[u].forEach((sid, side) => set('sd-sec-' + sid, new THREE.Vector3(sx + (side ? 0.3 : -0.3), 1.0, (SH_Z0 + SH_Z1) / 2), new THREE.Vector3(0.45, 2.0, SH_Z1 - SH_Z0))));
    set('sd-sec-produce', new THREE.Vector3(-10.75, 0.9, 5.3), new THREE.Vector3(6.4, 0.6, 4.8));
    set('sd-sec-dairy', new THREE.Vector3(-10.5, 1.2, -12.0), new THREE.Vector3(9, 2, 0.6));
    set('sd-sec-butcher', new THREE.Vector3(-2.5, 1.0, -11.2), new THREE.Vector3(6, 1.2, 1.0));
    set('sd-sec-bakery', new THREE.Vector3(4.75, 1.2, -11.6), new THREE.Vector3(6.5, 1.8, 1.6));
    set('sd-sec-frozen', new THREE.Vector3(14.9, 0.8, -6.6), new THREE.Vector3(1.3, 0.6, 7.6));
    LANES.forEach((_, i) => { const n = this.queue[i].length, s = qSpot(i, Math.min(3, n)); set('sd-lane-' + i, s.clone().setY(1.0), new THREE.Vector3(1.0, 2.0, 1.0)); });
    for (let i = 0; i < 6; i++) { const m = this.mates[i]; if (!m) { off('sd-mate-' + i); continue; } const p = m.obj.getWorldPosition(new THREE.Vector3()).sub(Q); set('sd-mate-' + i, p.setY(m.who === 'kitty' ? 0.5 : 1.1), m.who === 'kitty' ? new THREE.Vector3(0.5, 0.5, 0.5) : new THREE.Vector3(0.7, 1.4, 0.7)); }
    void L;
  }
}
