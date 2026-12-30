// Omar, the big brother in the gaming room: shredded, permanently shirtless, sheep-curl hair with gold
// highlights, studying computer engineering at the white desk with both monitors on (they run off the UPS).
// He studies, glances at his own biceps, and every so often stands up to flex in the mirror, then sits back down.
// Talks normally; never shouts unless something happens to him.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import type { Target } from './hit';
import { Lifter, FLEX_POSE, FLEX, type Joints } from './lifter';
import { speak } from './people';

const SEAT = new THREE.Vector3(19.22, -0.29, 8.48);   // on the black mesh chair, facing the desk (+x)
const SPOT = new THREE.Vector3(18.7, 0, 7.95);        // the rug, room to flex
const MIRROR = new THREE.Vector3(16.85, 0, 6.55);     // the carved mirror leaning on the armchair
const ROOM = { x0: 16.4, x1: 20.4, z0: 5.3, z1: 9.5 };
const SIT: Pick<Joints, 'hip' | 'knee'> = { hip: [-1.5, -1.5], knee: [1.5, 1.5] };
const mir = (r: [number, number, number]): [number, number, number] => [r[0], -r[1], -r[2]];

const GREET = [
  'Yo. Don\'t touch the second monitor, the pipeline diagram took me an hour.',
  'Bro, close the door, I\'m in the zone. Logic design final is in two days.',
  'Oh hey. Did Mom say anything about dinner? I need protein to understand caches.',
  'Look at this. Five-stage pipeline. Look at these shoulders. Both are clean.',
];
const FLEXLINES = [
  'Okay. Quick break. Study, then flex. That\'s the system.',
  'Karnaugh maps done. Biceps check.',
  'You see this? Thirty pages of computer architecture and the pump is still there.',
  'The mirror says I\'m ready for the exam.',
  'One rep of flexing per slide. That\'s how engineers study.',
];
const STUDY = [
  ['Digital logic. You group the ones on a Karnaugh map in powers of two and the equation basically writes itself.', 'Like a split routine, but for Boolean algebra.'],
  ['Computer architecture. A pipeline does fetch, decode, execute, memory, write-back, all overlapping. Like supersets.', 'Hazards are when an instruction needs a result that isn\'t ready yet. Like me without pre-workout.'],
  ['Electronics. A CMOS inverter is just a PMOS on top and an NMOS on the bottom. One pulls up, one pulls down.', 'Push and pull. Every engineer is secretly a gym bro.'],
  ['Data structures. Big-O. Quadratic is fine for ten items and a disaster for a million.', 'Like my cardio.'],
  ['Memory hierarchy. Registers are tiny and fast, the SSD is huge and slow, and the caches sit in the middle.', 'L1 cache is basically my bicep. Small, fast, always ready.'],
];
const QUIZ: [string, string[], number, string][] = [
  ['How many stages in the classic MIPS pipeline?', ['Three', 'Five', 'Eight'], 1, 'Five. Fetch, decode, execute, memory, write-back.'],
  ['What does an inverter output when its input is 1?', ['0', '1', 'Depends on the pump'], 0, 'Zero. That\'s the whole job of a NOT gate.'],
  ['On a K-map you group ones in blocks of…', ['Any size', 'Powers of two', 'Odd numbers'], 1, 'Powers of two: one, two, four, eight.'],
  ['Which is fastest?', ['L1 cache', 'RAM', 'SSD'], 0, 'L1 cache. A few cycles. RAM is like a hundred.'],
  ['Binary search on a sorted list is…', ['O(n)', 'O(log n)', 'O(n²)'], 1, 'O(log n). You halve it every time.'],
  ['What is 1011 in binary, in decimal?', ['11', '13', '9'], 0, 'Eleven. Eight plus two plus one.'],
];

// ------------------------------------------------------------------------------------------- the slides
const SLIDES: { course: string; title: string; draw: (c: CanvasRenderingContext2D) => void }[] = [
  { course: 'CMPE 260 · Digital Logic Design', title: 'Karnaugh maps', draw: c => {
    const v = [[0, 1, 1, 0], [0, 1, 1, 0], [1, 1, 0, 0], [1, 1, 0, 0]], x0 = 70, y0 = 112, s = 34;
    c.font = '14px sans-serif'; c.fillStyle = '#9fb4d8'; ['00', '01', '11', '10'].forEach((t, i) => { c.fillText(t, x0 + i * s + 9, y0 - 8); c.fillText(t, x0 - 26, y0 + i * s + 22); });
    c.fillText('AB', x0 - 30, y0 - 22); c.fillText('CD', x0 + s * 4 + 8, y0 - 8);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { c.strokeStyle = '#5b6b8a'; c.strokeRect(x0 + k * s, y0 + r * s, s, s); c.fillStyle = '#fff'; c.font = 'bold 18px monospace'; c.fillText(String(v[r][k]), x0 + k * s + 11, y0 + r * s + 23); }
    c.lineWidth = 3; c.strokeStyle = '#ff7a59'; c.strokeRect(x0 + s + 3, y0 + 3, s * 2 - 6, s * 2 - 6); c.strokeStyle = '#4cd38a'; c.strokeRect(x0 + 3, y0 + s * 2 + 3, s * 2 - 6, s * 2 - 6); c.lineWidth = 1;
    c.fillStyle = '#ffd36b'; c.font = 'bold 20px monospace'; c.fillText('F = A\'D + AC\'', 270, 160);
    c.fillStyle = '#c9d4ea'; c.font = '15px sans-serif'; ['• group 1s in powers of two', '• wrap around the edges', '• bigger groups = fewer literals'].forEach((t, i) => c.fillText(t, 262, 200 + i * 24));
  } },
  { course: 'CMPE 340 · Computer Architecture', title: '5-stage pipeline', draw: c => {
    const st = ['IF', 'ID', 'EX', 'MEM', 'WB'], col = ['#4c8dff', '#9b6bff', '#ff7a59', '#ffcc4d', '#4cd38a'];
    c.font = '13px sans-serif'; c.fillStyle = '#9fb4d8'; for (let k = 0; k < 8; k++) c.fillText('c' + (k + 1), 118 + k * 46, 98);
    for (let i = 0; i < 4; i++) { c.fillStyle = '#c9d4ea'; c.font = '13px monospace'; c.fillText(['lw  $t0', 'add $t1', 'sub $t2', 'sw  $t3'][i], 30, 124 + i * 40);
      st.forEach((s, j) => { const x = 106 + (i + j) * 46, y = 106 + i * 40; c.fillStyle = col[j]; c.fillRect(x, y, 42, 28); c.fillStyle = '#0d1220'; c.font = 'bold 13px sans-serif'; c.fillText(s, x + (s.length > 2 ? 4 : 11), y + 19); }); }
    c.fillStyle = '#ffd36b'; c.font = '15px sans-serif'; c.fillText('Hazard: add needs $t0 from lw → forward or stall 1 cycle', 30, 286);
  } },
  { course: 'ELEC 230 · Electronics', title: 'CMOS inverter', draw: c => {
    c.strokeStyle = '#c9d4ea'; c.lineWidth = 2; c.beginPath();
    c.moveTo(150, 90); c.lineTo(150, 130); c.moveTo(150, 170); c.lineTo(150, 210); c.moveTo(150, 250); c.lineTo(150, 280); c.moveTo(130, 130); c.lineTo(130, 170); c.moveTo(130, 210); c.lineTo(130, 250);
    c.moveTo(138, 130); c.lineTo(150, 130); c.moveTo(138, 170); c.lineTo(150, 170); c.moveTo(138, 210); c.lineTo(150, 210); c.moveTo(138, 250); c.lineTo(150, 250);
    c.moveTo(70, 190); c.lineTo(110, 190); c.lineTo(110, 150); c.lineTo(122, 150); c.moveTo(110, 190); c.lineTo(110, 230); c.lineTo(130, 230); c.moveTo(150, 190); c.lineTo(210, 190); c.stroke();
    c.beginPath(); c.arc(126, 150, 4, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1;
    c.fillStyle = '#9fb4d8'; c.font = '14px sans-serif'; c.fillText('VDD', 136, 84); c.fillText('GND', 136, 296); c.fillText('Vin', 40, 194); c.fillText('Vout', 214, 194); c.fillText('PMOS', 160, 154); c.fillText('NMOS', 160, 234);
    c.fillStyle = '#fff'; c.font = 'bold 16px monospace'; c.fillText('Vin | Vout', 300, 130); c.fillText(' 0  |  1', 300, 160); c.fillText(' 1  |  0', 300, 188);
    c.fillStyle = '#c9d4ea'; c.font = '14px sans-serif'; c.fillText('Static power ≈ 0', 300, 230); c.fillText('Pull-up + pull-down', 300, 254);
  } },
  { course: 'CMPE 210 · Data Structures', title: 'Growth rates (Big-O)', draw: c => {
    const ox = 60, oy = 280, w = 380, h = 180; c.strokeStyle = '#9fb4d8'; c.beginPath(); c.moveTo(ox, oy - h); c.lineTo(ox, oy); c.lineTo(ox + w, oy); c.stroke();
    const fs: [string, string, (x: number) => number][] = [['O(1)', '#4cd38a', () => 0.08], ['O(log n)', '#4c8dff', x => Math.log2(1 + x * 15) / 4 * 0.5], ['O(n)', '#ffcc4d', x => x * 0.6], ['O(n log n)', '#ff7a59', x => x * Math.log2(1 + x * 15) / 4 * 0.9], ['O(n²)', '#ff4d8d', x => x * x * 1.4]];
    fs.forEach(([n, col, f], i) => { c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); for (let k = 0; k <= 60; k++) { const x = k / 60, y = Math.min(1, f(x)); k ? c.lineTo(ox + x * w, oy - y * h) : c.moveTo(ox + x * w, oy - y * h); } c.stroke(); c.fillStyle = col; c.font = 'bold 13px monospace'; c.fillText(n, 360, 108 + i * 18); });
    c.lineWidth = 1; c.fillStyle = '#9fb4d8'; c.font = '13px sans-serif'; c.fillText('n →', ox + w - 20, oy + 18); c.fillText('time', 20, oy - h + 10);
  } },
  { course: 'CMPE 260 · Digital Logic Design', title: 'Finite state machine (101 detector)', draw: c => {
    const n: [number, number, string][] = [[100, 190, 'S0'], [230, 190, 'S1'], [360, 190, 'S2']];
    c.lineWidth = 2; n.forEach(([x, y, s], i) => { c.strokeStyle = i === 2 ? '#4cd38a' : '#c9d4ea'; c.beginPath(); c.arc(x, y, 32, 0, Math.PI * 2); c.stroke(); if (i === 2) { c.beginPath(); c.arc(x, y, 26, 0, Math.PI * 2); c.stroke(); } c.fillStyle = '#fff'; c.font = 'bold 18px sans-serif'; c.fillText(s, x - 13, y + 6); });
    c.strokeStyle = '#ffcc4d'; c.beginPath(); c.moveTo(132, 180); c.lineTo(198, 180); c.moveTo(262, 180); c.lineTo(328, 180); c.moveTo(340, 222); c.quadraticCurveTo(230, 290, 120, 222); c.stroke(); c.lineWidth = 1;
    c.fillStyle = '#ffd36b'; c.font = '15px monospace'; c.fillText('1', 160, 172); c.fillText('0', 290, 172); c.fillText('1 / out=1', 196, 282);
    c.fillStyle = '#c9d4ea'; c.font = '14px sans-serif'; c.fillText('Moore machine · output on state S2', 110, 110);
  } },
  { course: 'CMPE 340 · Computer Architecture', title: 'Memory hierarchy', draw: c => {
    const L: [string, string, string][] = [['Registers', '<1 ns', '#ff4d8d'], ['L1 cache', '~1 ns', '#ff7a59'], ['L2 cache', '~4 ns', '#ffcc4d'], ['L3 cache', '~12 ns', '#4cd38a'], ['DRAM', '~80 ns', '#4c8dff'], ['SSD', '~100 µs', '#9b6bff']];
    L.forEach(([n, t, col], i) => { const w = 90 + i * 52, x = 190 - w / 2, y = 92 + i * 33; c.fillStyle = col; c.fillRect(x + 40, y, w, 28); c.fillStyle = '#0d1220'; c.font = 'bold 13px sans-serif'; c.fillText(n, x + 46 + w / 2 - n.length * 3.6, y + 19); c.fillStyle = '#c9d4ea'; c.font = '13px monospace'; c.fillText(t, 390, y + 19); });
    c.fillStyle = '#9fb4d8'; c.font = '13px sans-serif'; c.fillText('faster, smaller ↑   ↓ bigger, cheaper', 120, 300);
  } },
  { course: 'CMPE 370 · Embedded Systems', title: 'Verilog: 4-bit counter', draw: c => {
    const code = ['module counter(', '  input  clk, rst,', '  output reg [3:0] q', ');', '  always @(posedge clk)', '    if (rst) q <= 4\'b0000;', '    else     q <= q + 1;', 'endmodule'];
    c.font = '16px monospace'; code.forEach((l, i) => { c.fillStyle = /module|input|output|always|if|else|reg|posedge/.test(l) ? '#ff9ad5' : '#e6edf7'; c.fillText(l, 40, 106 + i * 24); });
    c.fillStyle = '#4cd38a'; c.font = '14px sans-serif'; c.fillText('✓ synthesis OK · 4 flip-flops', 40, 308);
  } },
  { course: 'ELEC 250 · Signals & Systems', title: 'Fourier series: square wave', draw: c => {
    const ox = 40, oy = 196, w = 420; c.strokeStyle = '#3a4560'; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + w, oy); c.stroke();
    [[1, '#4c8dff'], [3, '#9b6bff'], [9, '#ffcc4d']].forEach(([n, col]) => { c.strokeStyle = col as string; c.lineWidth = 2; c.beginPath(); for (let k = 0; k <= 200; k++) { const t = k / 200 * Math.PI * 4; let y = 0; for (let m = 1; m <= (n as number); m += 2) y += Math.sin(m * t) / m; k ? c.lineTo(ox + k / 200 * w, oy - y * 70) : c.moveTo(ox, oy - y * 70); } c.stroke(); });
    c.lineWidth = 1; c.fillStyle = '#ffd36b'; c.font = '16px monospace'; c.fillText('x(t) = (4/π) Σ sin(kωt)/k, k odd', 60, 300);
  } },
];
function paintSlide(cv: HTMLCanvasElement, i: number, page: number) {
  const c = cv.getContext('2d')!, s = SLIDES[i % SLIDES.length];
  const g = c.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0, '#141b2e'); g.addColorStop(1, '#0b0f1b'); c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#22304f'; c.fillRect(0, 0, cv.width, 30); c.fillStyle = '#8fb0ff'; c.font = '13px sans-serif'; c.fillText(s.course, 12, 20); c.fillStyle = '#6c7a99'; c.fillText(`${page} / 42`, cv.width - 58, 20);
  c.fillStyle = '#ffffff'; c.font = 'bold 22px sans-serif'; c.fillText(s.title, 22, 64); c.fillStyle = '#ffcc4d'; c.fillRect(22, 72, 46, 3);
  s.draw(c);
}

export class Omar {
  readonly L = new Lifter({ skin: '#c58a5e', hair: 'sheep', beard: 'stubble', top: 'none', topColor: '#222', shorts: '#3b3f47', shoes: '#e8e8e8' });
  private mode: 'study' | 'peek' | 'stand' | 'flex' | 'sit' = 'study'; private t = 0; private modeT = 0; private next = 14 + Math.random() * 8;
  private head = 0; private glance = 0; private flexN = 0; private pose = 0; private dead = false; private slaps = 0;
  private talkCd = 0; private inRoom = true; private chatting = false; private quizN = 0; private topic = 0;
  private screens: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture }[] = []; private slideT = 0; private slide = 0;
  private hot = { id: 'omar', box: new THREE.Box3() };
  private glow = new THREE.PointLight('#a9c4ff', 2.2, 3.4, 2);

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio) {
    for (const k of Object.keys(this.L.pump) as (keyof Lifter['pump'])[]) this.L.pump[k] = 0.55;
    this.L.root.position.copy(SEAT); this.L.root.rotation.y = Math.PI / 2; this.L.target = this.studyPose();
    scene.add(this.L.root);
    // both monitors (they sit on the white desk, faces toward the chair at -x)
    const mons: [number, number, number, number][] = [[8.30, 1.115, 0.53, 0.31], [8.97, 1.13, 0.58, 0.34]];
    mons.forEach(([z, y, w, h], i) => {
      const cv = document.createElement('canvas'); cv.width = 480; cv.height = Math.round(480 * h / w);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      m.position.set(20.183, y, z); m.rotation.y = -Math.PI / 2; scene.add(m);
      this.screens.push({ cv, tex }); paintSlide(cv, i * 3, 7 + i * 11); tex.needsUpdate = true;
    });
    this.glow.position.set(19.85, 1.2, 8.63); scene.add(this.glow);
    g.hot.push(this.hot);
  }

  get alive() { return !this.dead; }
  /** On the TV sofa with the family (the den runs him there): his chair is empty meanwhile. */
  away = false;
  get free() { return !this.dead && !this.away && this.mode === 'study' && !this.chatting; }
  get home() { return SPOT.clone(); }
  setAway(on: boolean) {
    this.away = on; this.L.root.visible = !on && !this.dead;
    if (!on) { this.L.root.position.copy(SEAT); this.L.root.rotation.set(0, Math.PI / 2, 0); this.mode = 'study'; this.modeT = 0; this.next = 20 + Math.random() * 10; }
  }
  reset() {
    this.dead = !!this.g.s.flags['dead-omar']; this.L.root.visible = !this.dead; this.L.root.rotation.set(0, Math.PI / 2, 0);
    this.L.root.position.copy(SEAT); this.mode = 'study'; this.modeT = 0; this.next = 14 + Math.random() * 8; this.slaps = 0; this.talkCd = 0; this.inRoom = true; this.chatting = false;
    this.L.target = this.studyPose(); this.L.face(false);
  }
  private isIn() { const p = this.P.pos; return p.x > ROOM.x0 && p.x < ROOM.x1 && p.z > ROOM.z0 && p.z < ROOM.z1; }
  private say(line: string) {
    speak(line.toLowerCase(), { who: 'Omar', lang: 'en', pitch: 0.78, rate: 1.02, volume: 0.75 });
    this.g.ui.say(`Omar: "${line}"`);
  }
  private studyPose(): Joints {
    const typing = Math.sin(this.t * 9) * 0.06;
    return { sh: [-0.55, 0, -0.1], el: [-1.0 + typing, 0, 0], shL: [-0.55, 0, 0.1], elL: [-1.0 - typing, 0, 0], torso: [0.16, 0, 0], head: [0.24, this.head, 0], ...SIT };
  }

  // ------------------------------------------------------------------------------------------- talking
  deskPrompt() { return this.dead ? 'Examine · Omar\'s desk (the slides are still up)' : 'Talk · Omar (studying)'; }
  prompt() { return this.dead ? '' : this.mode === 'flex' ? 'Talk · Omar (flexing)' : 'Talk · Omar'; }
  talk() {
    if (this.dead) { this.g.ui.say('Both monitors still glow: Karnaugh maps on one, a pipeline diagram on the other. Nobody turns the page.'); return; }
    if (this.chatting) return; this.chatting = true;
    this.g.ui.choose(this.mode === 'flex' ? 'Omar, mid-flex, watching himself in the mirror.' : 'Omar, shirtless, deep in his slides.', ['What are you studying?', 'Quiz me on your slides', 'Flex for me', 'Let him study'], i => {
      this.chatting = false; this.talkCd = 18;
      if (i === 0) { const s = STUDY[this.topic++ % STUDY.length]; this.say(s[0]); setTimeout(() => !this.dead && this.say(s[1]), 4200); this.L.face(false); }
      else if (i === 1) this.quiz();
      else if (i === 2) { this.say('You asked. I deliver.'); this.startFlex(true); }
      else if (i === 3) this.say('Thanks bro. Close the door on your way out.');
    }, 12000);
  }
  private quiz() {
    const q = QUIZ[this.quizN++ % QUIZ.length];
    this.say(q[0]);
    setTimeout(() => this.g.ui.choose(`Omar's quiz: ${q[0]}`, q[1], k => {
      if (k === q[2]) { this.A.tune(null, [523, 659, 784], 0.1, 0.04, 'square'); this.say(`Correct! ${q[3]} You should do my problem sets.`); this.L.face(true); setTimeout(() => this.L.face(false), 1500); }
      else this.say(k < 0 ? `Too slow. ${q[3]}` : `Nope. ${q[3]} Don't worry, you're still my favourite.`);
    }, 12000), 900);
  }

  // ------------------------------------------------------------------------------------------- flexing
  private startFlex(forYou = false) {
    if (this.dead || this.mode === 'flex' || this.mode === 'stand') return;
    this.mode = 'stand'; this.modeT = 0; this.flexN = 0; this.pose = Math.floor(Math.random() * FLEX_POSE.length);
    if (!forYou && this.isIn() && Math.random() < 0.7) setTimeout(() => !this.dead && this.say(FLEXLINES[Math.floor(Math.random() * FLEXLINES.length)]), 500);
  }
  private faceYaw() {
    const to = this.isIn() ? this.P.pos : MIRROR, r = this.L.root.position;
    return Math.atan2(to.x - r.x, to.z - r.z);
  }

  // ------------------------------------------------------------------------------------------- combat
  targets(): Target[] {
    return [{
      id: 'omar', radius: 0.45, alive: () => !this.dead,
      center: () => this.L.root.position.clone().setY(this.mode === 'study' || this.mode === 'peek' ? 1.05 : 1.3),
      hit: hard => {
        this.g.ui.endChoice(); this.chatting = false;
        if (!hard && this.slaps < 2) {
          this.slaps++; this.A.thud(this.L.root.position.clone().setY(1.2), 0.3, 160);
          this.say(this.slaps === 1 ? 'Bro. Was that a slap or a high five? I didn\'t feel anything.' : 'Again?! Okay, okay, I see you want the gun show.');
          this.startFlex(true); return;
        }
        this.say(hard ? 'OW! MY SLIDES! I HAD AN EXAM...!' : 'THAT ONE ACTUALLY HURT! WHY?!');
        this.dead = true; this.g.s.flags['dead-omar'] = true;
        this.g.combat?.kill(this.L.root, this.mode === 'study' || this.mode === 'peek' ? 1.3 : 1.75); this.g.autosave();
      },
    }];
  }

  // ------------------------------------------------------------------------------------------- per frame
  update(dt: number) {
    if (this.dead || this.away) { this.hot.box.makeEmpty(); return; }
    this.t += dt; this.modeT += dt; this.talkCd -= dt;
    // the slides flip every 14 s, each monitor on its own course
    this.slideT += dt; if (this.slideT > 14) { this.slideT = 0; this.slide++; this.screens.forEach((s, i) => { paintSlide(s.cv, this.slide + i * 3, 8 + ((this.slide * 3 + i * 11) % 34)); s.tex.needsUpdate = true; }); }
    const L = this.L, r = L.root, inRoom = this.isIn();
    if (inRoom && !this.inRoom && this.talkCd <= 0 && !this.chatting) { this.talkCd = 30; setTimeout(() => !this.dead && this.isIn() && this.say(GREET[Math.floor(Math.random() * GREET.length)]), 700); }
    this.inRoom = inRoom;
    const sitting = this.mode === 'study' || this.mode === 'peek' || this.mode === 'sit';
    // glance between the two monitors (and up at you when you're near)
    this.glance -= dt; if (this.glance <= 0) { this.glance = 2 + Math.random() * 3; this.head = Math.random() < 0.5 ? 0.18 : -0.55; }
    if (this.mode === 'study') {
      if (this.chatting || (inRoom && this.P.pos.distanceTo(r.position) < 1.6)) this.head = Math.max(-1.1, Math.min(1.1, Math.atan2(-(this.P.pos.z - r.position.z), this.P.pos.x - r.position.x)));
      L.target = this.studyPose(); L.face(false);
      this.next -= dt;
      if (this.next <= 0 && !this.chatting) { this.next = 16 + Math.random() * 12; if (Math.random() < 0.45) { this.mode = 'peek'; this.modeT = 0; } else this.startFlex(); }
    } else if (this.mode === 'peek') { // a quick biceps check without getting up
      const p = FLEX_POSE[0]; L.target = { ...this.studyPose(), shL: mir(p.sh), elL: mir(p.el), head: [0.25, 0.75, 0] }; L.face(true);
      if (this.modeT > 2.4) { this.mode = 'study'; this.modeT = 0; }
    } else if (this.mode === 'stand') {
      r.position.lerp(SPOT, Math.min(1, dt * 5)); r.rotation.y += (this.faceYaw() - r.rotation.y) * Math.min(1, dt * 6);
      L.target = { sh: [0.05, 0, -0.2], el: [-0.3, 0, 0] };
      if (this.modeT > 0.7) { this.mode = 'flex'; this.modeT = 0; this.A.thud(r.position.clone().setY(1), 0.15, 120); }
    } else if (this.mode === 'flex') {
      r.position.lerp(SPOT, Math.min(1, dt * 5)); const want = this.faceYaw(); let d = want - r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); r.rotation.y += d * Math.min(1, dt * 4);
      L.target = FLEX_POSE[this.pose]; L.face(true);
      if (this.modeT > 2.6) { this.modeT = 0; this.flexN++; this.pose = (this.pose + 1 + Math.floor(Math.random() * 3)) % FLEX_POSE.length;
        if (this.flexN === 1 && inRoom && Math.random() < 0.5) this.say(`${FLEX[this.pose]}. Rate it out of ten. Wrong answers only... no, right answers only.`);
        if (this.flexN >= 3 && !this.chatting) { this.mode = 'sit'; this.modeT = 0; L.face(false); } }
    } else if (this.mode === 'sit') {
      r.position.lerp(SEAT, Math.min(1, dt * 5)); let d = Math.PI / 2 - r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); r.rotation.y += d * Math.min(1, dt * 6);
      L.target = this.studyPose();
      if (this.modeT > 0.8) { r.position.copy(SEAT); r.rotation.y = Math.PI / 2; this.mode = 'study'; this.modeT = 0; }
    }
    L.update(dt, sitting ? 8 : 10);
    // talk hotspot around him
    const c = r.position; this.hot.box.set(new THREE.Vector3(c.x - 0.35, 0.3, c.z - 0.35), new THREE.Vector3(c.x + 0.35, sitting ? 1.5 : 1.9, c.z + 0.35));
  }
}
