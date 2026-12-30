// Live TV pictures, drawn every frame on a canvas: original cartoon, football, soap opera, cooking show, news,
// ocean documentary, plus two little video games for the gaming room screen. No video files, nothing copied.
import * as THREE from 'three';

export const CHANNELS = ['Cartoon Cats', 'Football Live', 'Desert Hearts (soap)', 'Cooking with Tante Fifi', 'Flat News 24', 'Ocean Wonders'];
export const GAMES = ['Penalty Kings', 'Turbo Koshary Racer'];

/** What each channel says out loud now and then. */
export const TV_LINES: string[][] = [
  ['Come back here, you little cheese thief!', 'Meow meow MEOW! That means war!', 'Hee hee hee! You can\'t catch me!', 'Oof! Not the frying pan again!'],
  ['He shoots... he SCORES! GOOOOOOAL!', 'What a pass! What a pass, ladies and gentlemen!', 'The referee is blind! BLIND, I tell you!', 'Corner kick. The crowd is going crazy!'],
  ['You are not my brother. You were never my brother!', 'I sold the camel... for YOU, Leila!', 'Twenty years I waited at this well. Twenty years!', 'The inheritance... is a goat?!'],
  ['First, fry the onions until they are crispy and golden.', 'A little more garlic. No. MORE garlic.', 'If your mother-in-law complains, add more ghee.', 'And now, my darlings, we wait. Patience is an ingredient.'],
  ['Breaking news: a cat was seen sitting on a woman\'s head.', 'Delivery riders report getting lost inside one flat.', 'Local cook still demands that everyone eats chicken.', 'Weather: hot. Tomorrow: also hot.'],
  ['The octopus has three hearts, and all of them are shy.', 'Here, the clownfish guards his home. Fearless.', 'The sea turtle has travelled two thousand kilometres. For a jellyfish.', 'Deep below, something glows in the dark.'],
];

export class TvScreen {
  readonly mesh: THREE.Mesh;
  private cv = document.createElement('canvas');
  private c: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  ch = -1; on = false; t = 0;
  /** football / penalty scores */
  home = 1; away = 1; goalT = 0;
  pen = { shots: 0, goals: 0, phase: 0, aim: 1, dive: 1, scored: false };
  race = { pos: 6, km: 0, x: 0, end: 0 };
  private acc = 0;

  constructor(scene: THREE.Scene, public id: string, pos: THREE.Vector3, rotY: number, w: number, h: number, tiltX = 0) {
    this.cv.width = 320; this.cv.height = 180;
    this.c = this.cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    this.mesh.position.copy(pos); this.mesh.rotation.set(tiltX, rotY, 0, 'YXZ'); this.mesh.visible = false;
    scene.add(this.mesh);
  }
  get pos() { return this.mesh.position; }
  set(ch: number) { this.ch = ch; this.on = ch >= 0; this.mesh.visible = this.on; this.t = 0; }

  update(dt: number) {
    if (!this.on) return;
    this.t += dt; this.acc += dt; this.goalT -= dt;
    if (this.acc < 1 / 24) return; this.acc = 0;
    const c = this.c, t = this.t;
    c.save();
    [cartoon, football, soap, cooking, news, ocean, penalty, racer][this.ch]?.(c, t, this);
    c.restore();
    // a little channel badge in the corner
    if (this.ch < 6) { c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = 'bold 10px sans-serif'; c.fillText(`CH ${this.ch + 1}`, 288, 14); }
    this.tex.needsUpdate = true;
  }
}

// ------------------------------------------------------------------------------------------- drawing helpers
const W = 320, H = 180;
function circle(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, col: string, rot = 0) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill(); }
function banner(c: CanvasRenderingContext2D, text: string, col = '#c0142a') {
  c.fillStyle = col; c.fillRect(0, H - 22, W, 22); c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.fillText(text, 8, H - 7);
}

function cartoon(c: CanvasRenderingContext2D, t: number) {
  c.fillStyle = '#7fd3ff'; c.fillRect(0, 0, W, H);
  circle(c, 270, 35, 20, '#ffe14d');
  c.fillStyle = '#5cc24a'; c.beginPath(); c.moveTo(0, 130); for (let x = 0; x <= W; x += 20) c.lineTo(x, 125 + Math.sin(x * 0.03 + 1) * 12); c.lineTo(W, H); c.lineTo(0, H); c.fill();
  for (let i = 0; i < 3; i++) { const cx = ((i * 130 + t * 12) % 420) - 50; ell(c, cx, 30 + i * 12, 28, 10, '#fff'); ell(c, cx + 18, 25 + i * 12, 18, 9, '#fff'); }
  const mx = ((t * 90) % 440) - 60, my = 140 - Math.abs(Math.sin(t * 9)) * 10;
  // mouse
  ell(c, mx, my, 12, 8, '#9a9aa8'); circle(c, mx + 10, my - 7, 5, '#b4b4c4'); circle(c, mx + 13, my - 2, 2, '#000');
  c.strokeStyle = '#9a9aa8'; c.lineWidth = 2; c.beginPath(); c.moveTo(mx - 12, my); c.quadraticCurveTo(mx - 25, my - 15 + Math.sin(t * 20) * 5, mx - 30, my - 5); c.stroke();
  c.fillStyle = '#ffd400'; c.fillRect(mx + 6, my - 4, 8, 6); // stolen cheese
  // cat chasing, bouncing like crazy
  const cx = mx - 80 - Math.sin(t * 2) * 20, cy = 130 - Math.abs(Math.sin(t * 7)) * 30;
  ell(c, cx, cy, 24, 15, '#f08a24', Math.sin(t * 7) * 0.2); circle(c, cx + 22, cy - 14, 13, '#f6a03e');
  c.fillStyle = '#f6a03e'; c.beginPath(); c.moveTo(cx + 13, cy - 22); c.lineTo(cx + 16, cy - 34); c.lineTo(cx + 22, cy - 25); c.moveTo(cx + 25, cy - 25); c.lineTo(cx + 31, cy - 34); c.lineTo(cx + 33, cy - 20); c.fill();
  circle(c, cx + 20, cy - 16, 4, '#fff'); circle(c, cx + 29, cy - 16, 4, '#fff'); circle(c, cx + 21, cy - 16, 2, '#000'); circle(c, cx + 30, cy - 16, 2, '#000');
  c.strokeStyle = '#f08a24'; c.lineWidth = 5; c.beginPath(); c.moveTo(cx - 22, cy); c.quadraticCurveTo(cx - 40, cy - 30 + Math.sin(t * 15) * 10, cx - 30, cy - 40); c.stroke();
  c.fillStyle = '#e8501a'; c.font = 'bold 18px Comic Sans MS, sans-serif'; c.fillText('CARTOON CATS', 10, 22);
}

function football(c: CanvasRenderingContext2D, t: number, s: TvScreen) {
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#2f9a3a' : '#38a843'; c.fillRect(i * 40, 0, 40, H); }
  c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; c.strokeRect(10, 20, 300, 150); c.beginPath(); c.moveTo(160, 20); c.lineTo(160, 170); c.stroke();
  c.beginPath(); c.arc(160, 95, 25, 0, Math.PI * 2); c.stroke(); c.strokeRect(10, 60, 40, 70); c.strokeRect(270, 60, 40, 70);
  const bx = 160 + Math.sin(t * 0.9) * 120, by = 95 + Math.sin(t * 1.7) * 55;
  for (let i = 0; i < 11; i++) {
    const red = i < 6, px = bx + Math.sin(t * (0.8 + i * 0.13) + i) * (40 + i * 8) * (red ? 1 : -1), py = by + Math.cos(t * (0.7 + i * 0.11) + i * 2) * (30 + i * 4);
    circle(c, px, py, 5, red ? '#d8202a' : '#f5f5ff'); circle(c, px, py - 6, 3, '#6b4026');
  }
  circle(c, bx, by, 3, '#fff');
  if (Math.floor(t / 22) > Math.floor((t - 1 / 24) / 22) && t > 5) { if (Math.random() < 0.5) s.home++; else s.away++; s.goalT = 3; }
  c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(8, 4, 150, 16); c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif';
  c.fillText(`FALCONS ${s.home} - ${s.away} PHARAOHS   ${String(Math.floor(t / 2) % 90 + 1).padStart(2, '0')}'`, 13, 16);
  if (s.goalT > 0) { c.fillStyle = Math.floor(t * 6) % 2 ? '#ffe600' : '#ff2a2a'; c.font = 'bold 52px Impact, sans-serif'; c.fillText('GOOOAL!', 60, 110); }
}

function soap(c: CanvasRenderingContext2D, t: number) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ff7b39'); g.addColorStop(0.6, '#ffb347'); g.addColorStop(1, '#c9822f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  circle(c, 160, 120, 40, '#ffdf6e');
  c.fillStyle = '#d9a45a'; c.beginPath(); c.moveTo(0, 140); c.quadraticCurveTo(80, 110, 160, 140); c.quadraticCurveTo(240, 165, 320, 130); c.lineTo(320, 180); c.lineTo(0, 180); c.fill();
  const shot = Math.floor(t / 3.2) % 4, zoom = 1 + (t % 3.2) * 0.12;
  c.translate(160, 100); c.scale(zoom, zoom); c.translate(-160, -100);
  const face = (x: number, skin: string, hair: string, mustache: boolean, shocked: boolean) => {
    circle(c, x, 90, 34, skin); c.fillStyle = hair; c.beginPath(); c.arc(x, 82, 35, Math.PI, 0); c.fill();
    circle(c, x - 12, 88, shocked ? 7 : 5, '#fff'); circle(c, x + 12, 88, shocked ? 7 : 5, '#fff'); circle(c, x - 12, 89, 3, '#000'); circle(c, x + 12, 89, 3, '#000');
    if (mustache) { c.fillStyle = '#2b1a10'; c.fillRect(x - 14, 104, 28, 5); }
    ell(c, x, 113, shocked ? 7 : 9, shocked ? 9 : 2, '#5a1010');
    c.fillStyle = '#3a2a5a'; c.fillRect(x - 30, 124, 60, 60);
  };
  if (shot === 0 || shot === 2) { face(110, '#d79a6c', '#1b120c', true, shot === 2); face(215, '#e4ae85', '#3a1f14', false, shot === 0); }
  else face(160, shot === 1 ? '#d79a6c' : '#e4ae85', shot === 1 ? '#1b120c' : '#3a1f14', shot === 1, true);
  c.setTransform(1, 0, 0, 1, 0, 0);
  const lines = ['"You are NOT my brother!"', '"I sold the camel... for you!"', '"Twenty years at this well!"', '"The inheritance... is a GOAT?!"'];
  banner(c, lines[Math.floor(t / 6.4) % 4], 'rgba(60,0,30,0.85)');
  c.fillStyle = '#fff3c4'; c.font = 'italic bold 14px Georgia, serif'; c.fillText('Desert Hearts', 10, 20);
}

function cooking(c: CanvasRenderingContext2D, t: number) {
  for (let y = 0; y < H; y += 20) for (let x = 0; x < W; x += 20) { c.fillStyle = (x + y) % 40 ? '#f4f1e8' : '#7ec8c0'; c.fillRect(x, y, 20, 20); }
  c.fillStyle = '#8a5a3a'; c.fillRect(0, 120, W, 60);
  // pot + steam
  c.fillStyle = '#444'; c.fillRect(170, 92, 80, 34); ell(c, 210, 92, 40, 8, '#c8792b');
  for (let i = 0; i < 4; i++) { const k = (t * 0.8 + i * 0.25) % 1; circle(c, 200 + Math.sin(t * 3 + i) * 10 + i * 6, 85 - k * 60, 6 + k * 8, `rgba(255,255,255,${0.6 - k * 0.6})`); }
  // Tante Fifi
  c.fillStyle = '#fff'; c.fillRect(80, 85, 60, 60); circle(c, 110, 70, 22, '#e2a77a');
  c.fillStyle = '#fff'; c.fillRect(94, 26, 32, 28); circle(c, 100, 30, 11, '#fff'); circle(c, 120, 30, 11, '#fff'); circle(c, 110, 24, 12, '#fff');
  circle(c, 103, 68, 3, '#000'); circle(c, 117, 68, 3, '#000'); ell(c, 110, 80, 7, 3 + Math.abs(Math.sin(t * 8)) * 3, '#8a1a1a');
  c.save(); c.translate(140, 100); c.rotate(-0.6 + Math.sin(t * 5) * 0.5); c.fillStyle = '#c99a5a'; c.fillRect(0, -3, 60, 6); c.restore(); // stirring spoon
  banner(c, 'COOKING WITH TANTE FIFI  ·  Koshary in 5 minutes (it takes 2 hours)', '#1f7a6f');
}

function news(c: CanvasRenderingContext2D, t: number) {
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0c2a6b'); g.addColorStop(1, '#1b4fb0'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,255,255,0.1)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(250, 70, 20 + i * 12, 0, Math.PI * 2); c.stroke(); }
  c.fillStyle = '#ddd'; c.fillRect(0, 118, W, 40);
  c.fillStyle = '#20232b'; c.fillRect(110, 88, 100, 60); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(150, 88); c.lineTo(160, 110); c.lineTo(170, 88); c.fill(); c.fillStyle = '#b0182a'; c.fillRect(157, 92, 6, 18);
  circle(c, 160, 66, 22, '#c98d63'); c.fillStyle = '#222'; c.beginPath(); c.arc(160, 60, 23, Math.PI, 0); c.fill();
  circle(c, 152, 66, 2.5, '#000'); circle(c, 168, 66, 2.5, '#000'); ell(c, 160, 77, 6, 1 + Math.abs(Math.sin(t * 9)) * 3, '#6a1010');
  c.fillStyle = '#c0142a'; c.fillRect(0, 140, 80, 18); c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.fillText('BREAKING', 10, 153);
  const heads = '  CAT SEEN SITTING ON WOMAN\'S HEAD  ·  OLD COOK STILL DEMANDS EVERYONE EATS CHICKEN  ·  GIRL RUINS PAINTING FOR 60TH TIME  ·  MAN WITH HUGE MUSCLES SPOTTED FLEXING IN MIRROR  ·  ANGRY NEIGHBOUR TURNS OFF ALL LIGHTS AGAIN  ·';
  c.fillStyle = '#ffe600'; c.fillRect(80, 140, 240, 18); c.save(); c.beginPath(); c.rect(80, 140, 240, 18); c.clip();
  c.fillStyle = '#111'; c.font = 'bold 12px sans-serif'; const wTxt = c.measureText(heads).width; const off = (t * 50) % wTxt;
  c.fillText(heads + heads, 80 - off, 153); c.restore();
  c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.fillText('FLAT NEWS 24', 10, 20);
  c.fillStyle = '#0a1a40'; c.fillRect(0, 160, W, 20); c.fillStyle = '#9fc2ff'; c.font = '11px sans-serif'; c.fillText(`03:${String(7 + Math.floor(t / 60)).padStart(2, '0')}  ·  LIVE`, 10, 174);
}

function ocean(c: CanvasRenderingContext2D, t: number) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d8fd1'); g.addColorStop(1, '#062a52'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(255,255,255,0.06)'; c.beginPath(); const x = (i * 60 + t * 10) % 360 - 20; c.moveTo(x, 0); c.lineTo(x + 30, 0); c.lineTo(x - 20, H); c.lineTo(x - 40, H); c.fill(); }
  c.fillStyle = '#d8c27a'; c.fillRect(0, 160, W, 20);
  for (let i = 0; i < 7; i++) { c.strokeStyle = '#2e8b3e'; c.lineWidth = 4; c.beginPath(); const x = 20 + i * 47; c.moveTo(x, 165); c.quadraticCurveTo(x + Math.sin(t * 2 + i) * 15, 130, x + Math.sin(t * 1.5 + i) * 8, 100 + (i % 3) * 10); c.stroke(); }
  const fish = (x: number, y: number, s: number, col: string, dir: number) => {
    c.save(); c.translate(x, y); c.scale(dir * s, s); ell(c, 0, 0, 16, 9, col); c.fillStyle = col; c.beginPath(); c.moveTo(-14, 0); c.lineTo(-26, -9 + Math.sin(t * 12) * 3); c.lineTo(-26, 9 + Math.sin(t * 12) * 3); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-4, -9, 3, 18); circle(c, 8, -2, 2.5, '#000'); c.restore();
  };
  for (let i = 0; i < 6; i++) { const dir = i % 2 ? 1 : -1, x = dir > 0 ? ((t * (20 + i * 6) + i * 70) % 380) - 30 : 350 - ((t * (18 + i * 5) + i * 60) % 380); fish(x, 40 + i * 20 + Math.sin(t + i) * 6, 0.7 + (i % 3) * 0.25, ['#ff8a1f', '#ffd21f', '#ff4f8a', '#4fe0ff'][i % 4], dir); }
  for (let i = 0; i < 10; i++) { const k = (t * 0.3 + i * 0.1) % 1; circle(c, 30 + i * 30 + Math.sin(t * 2 + i) * 5, 170 - k * 180, 2 + (i % 3), 'rgba(255,255,255,0.5)'); }
  c.fillStyle = '#e6f6ff'; c.font = 'bold 14px sans-serif'; c.fillText('OCEAN WONDERS', 10, 20);
}

// ------------------------------------------------------------------------------------------- video games
function penalty(c: CanvasRenderingContext2D, t: number, s: TvScreen) {
  c.fillStyle = '#2f9a3a'; c.fillRect(0, 0, W, H); c.fillStyle = '#0b1a3a'; c.fillRect(0, 0, W, 40);
  for (let i = 0; i < 40; i++) circle(c, i * 8 + 4, 10 + (i % 3) * 9 + Math.abs(Math.sin(t * 6 + i)) * 2, 3, ['#ffcc00', '#ff3355', '#ffffff'][i % 3]);
  c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(70, 50, 180, 80); c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 1;
  for (let x = 75; x < 250; x += 10) { c.beginPath(); c.moveTo(x, 50); c.lineTo(x, 130); c.stroke(); }
  const p = s.pen, k = Math.min(1, p.phase);
  const kx = 160 + (p.phase > 0 ? (p.dive - 1) * 65 * k : Math.sin(t * 3) * 12);
  c.fillStyle = '#ffe600'; c.fillRect(kx - 10, 85 - (p.phase > 0 ? 10 * k : 0), 20, 40); circle(c, kx, 78 - (p.phase > 0 ? 10 * k : 0), 8, '#c98d63');
  const tx = 160 + (p.aim - 1) * 70, ty = 75;
  const bx = 160 + (tx - 160) * k, by = 165 - (165 - ty) * k;
  circle(c, bx, by, 6 - 2 * k, '#fff');
  c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.fillText(`PENALTY KINGS   SHOTS ${p.shots}/5   GOALS ${p.goals}`, 8, 175);
  if (p.phase >= 1) { c.font = 'bold 40px Impact, sans-serif'; c.fillStyle = p.scored ? '#ffe600' : '#ff3b3b'; c.fillText(p.scored ? 'GOAL!' : 'SAVED!', 105, 115); }
  if (p.phase === 0 && p.shots < 5) { c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.fillText('Pick where to shoot!', 100, 150); }
}

function racer(c: CanvasRenderingContext2D, t: number, s: TvScreen) {
  const r = s.race; const g = c.createLinearGradient(0, 0, 0, 80); g.addColorStop(0, '#ff9a3c'); g.addColorStop(1, '#ffd27a'); c.fillStyle = g; c.fillRect(0, 0, W, 80);
  c.fillStyle = '#c99a5a'; c.fillRect(0, 80, W, 100);
  for (let i = 0; i < 3; i++) { c.fillStyle = '#b07a3a'; c.beginPath(); const px = (i * 140 - t * 10) % 460 + 40; c.moveTo(px - 30, 80); c.lineTo(px, 45); c.lineTo(px + 30, 80); c.fill(); }
  const curve = Math.sin(t * 0.5) * 40;
  for (let y = 80; y < H; y += 4) { const k = (y - 80) / 100, half = 10 + k * 150, cx = 160 + curve * (1 - k);
    c.fillStyle = '#444'; c.fillRect(cx - half, y, half * 2, 4); c.fillStyle = Math.floor(y / 8 + t * 20) % 2 ? '#fff' : '#d22'; c.fillRect(cx - half - 6 * k - 1, y, 6 * k + 1, 4); c.fillRect(cx + half, y, 6 * k + 1, 4);
    if (Math.floor(y / 10 + t * 25) % 2) { c.fillStyle = '#ffd400'; c.fillRect(cx - 1 - k, y, 2 + 2 * k, 4); } }
  // rival cars
  for (let i = 0; i < 2; i++) { const k = ((t * 0.4 + i * 0.5) % 1), y = 80 + k * 100, cx = 160 + curve * (1 - k) + (i ? 1 : -1) * k * 60; c.fillStyle = i ? '#2a6cff' : '#22b14c'; c.fillRect(cx - 6 - 14 * k, y - 4 - 10 * k, 12 + 28 * k, 8 + 16 * k); }
  // your car: a tuk-tuk-ish koshary cart with flames
  r.x = Math.sin(t * 1.3) * 50; const px = 160 + r.x;
  c.fillStyle = '#e8202a'; c.fillRect(px - 24, 140, 48, 24); c.fillStyle = '#ffe14d'; c.fillRect(px - 18, 128, 36, 14); c.fillStyle = '#111'; c.fillRect(px - 26, 158, 10, 10); c.fillRect(px + 16, 158, 10, 10);
  c.fillStyle = Math.floor(t * 20) % 2 ? '#ff7a00' : '#ffd400'; c.beginPath(); c.moveTo(px - 8, 164); c.lineTo(px, 176 + Math.random() * 4); c.lineTo(px + 8, 164); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(6, 6, 170, 18); c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.fillText(`TURBO KOSHARY RACER  POS ${r.pos}/8`, 10, 19);
  if (r.end > 0) { c.fillStyle = r.pos === 1 ? '#ffe600' : '#fff'; c.font = 'bold 30px Impact, sans-serif'; c.fillText(r.pos === 1 ? '1ST PLACE!' : `FINISHED ${r.pos}TH`, 70, 100); }
}
