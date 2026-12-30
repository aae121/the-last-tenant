// Your own phone: a big, latest-style "Pro Max" smartphone you can pull out anywhere with I (or the 📱 button on a
// touch screen). Like in GTA it comes up in the corner while the world keeps going: you can still walk or drive with
// WASD. Click or tap the apps, or use the arrow keys, Enter, and Backspace / Esc to go back.
// Apps: Phone (call any number, any contact), Messages (texts with the bros, the family, the shops), Camera, Photos,
// Maps, Instagram, Snapchat, Music, Weather, Clock, Calculator, Notes and Settings. App and brand names are plain text
// only: every icon is drawn for the game. What you do is kept in this browser (localStorage).
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { speak } from './people';
import { cairoClock, weather, kindOf, KIND_TEXT, KIND_ICON } from './sky';
import { appScreens, appsTick } from './phoneapps';
import { socialScreens, socialTick } from './social';
import { NAMES, type Place } from './city';
import { AI, tidy, type Turn } from './ai';
import { PERSONAS, systemFor, primed } from './personas';
import './phone.css';

// ------------------------------------------------------------------------------------------------ data
export interface Contact { id: string; name: string; num: string; emoji: string; color: string; voice: string; pitch: number; kind: 'family' | 'bro' | 'shop' | 'custom' }
export interface Call { name: string; num: string; cid?: string; dir: 'out' | 'in' | 'missed'; at: number; dur: number }
export interface Msg { from: string; text?: string; img?: string; at: number }
export interface Photo { id: string; url: string; at: number; where: string }
export interface Note { id: string; text: string; at: number }
export interface Post { id: string; by: string; img: string; cap: string; where: string; at: number; likes: number }
export interface Cm { by: string; text: string; at: number }
export interface IgData { posts: Post[]; liked: Record<string, boolean>; saved: Record<string, boolean>; comments: Record<string, Cm[]>; notifs: { text: string; at: number }[]; story: string[]; followers: number }
export interface SnapData { streak: Record<string, number>; day: Record<string, string>; status: Record<string, '' | 'sent' | 'opened' | 'new' | 'seen'>; inbox: Record<string, { img: string; cap: string; at: number } | null>; chat: Record<string, Msg[]>; story: string[] }
export interface Data {
  v: 1; custom: Contact[]; favs: string[]; recents: Call[]; threads: Record<string, Msg[]>; unread: Record<string, number>;
  notes: Note[]; set: { wall: number; wallImg?: string; dnd: boolean; ring: number; voice: number; tone?: string }; ig: IgData; snap: SnapData;
}
const KEY = 'tlt-phone-v1', PKEY = 'tlt-phone-photos-v1';

export const CONTACTS: Contact[] = [
  { id: 'mom', name: 'Mom', num: '0100 555 0101', emoji: '❤️', color: '#e11d48', voice: 'Mom', pitch: 1.4, kind: 'family' },
  { id: 'dad', name: 'Dad', num: '0100 555 0102', emoji: '👨🏽', color: '#475569', voice: 'Dad', pitch: 0.6, kind: 'family' },
  { id: 'omar', name: 'Omar Ayman', num: '0111 555 0103', emoji: '💪', color: '#0ea5e9', voice: 'Omar', pitch: 0.78, kind: 'family' },
  { id: 'karma', name: 'Karma (iPad)', num: '0122 555 0104', emoji: '🎀', color: '#ec4899', voice: 'Karma', pitch: 1.5, kind: 'family' },
  { id: 'maher', name: 'Omar Maher', num: '0101 555 0201', emoji: '🦍', color: '#111827', voice: 'Omar Maher', pitch: 0.8, kind: 'bro' },
  { id: 'youssef', name: 'Youssef Tamer', num: '0102 555 0202', emoji: '🔥', color: '#7a1f2b', voice: 'Youssef Tamer', pitch: 0.9, kind: 'bro' },
  { id: 'zad', name: 'Ziad Sherif', num: '0103 555 0203', emoji: '😎', color: '#3f5d3a', voice: 'Ziad Sherif', pitch: 0.95, kind: 'bro' },
  { id: 'mohamed', name: 'Mohamed Essam', num: '0104 555 0204', emoji: '🏋️', color: '#1f3b73', voice: 'Mohamed Essam', pitch: 0.85, kind: 'bro' },
  { id: 'talabat', name: 'talabat', num: '0155 555 0301', emoji: '🛵', color: '#ff5a00', voice: 'talabat', pitch: 1.1, kind: 'shop' },
  { id: 'seeds', name: '4 Seeds', num: '0155 555 0302', emoji: '🍫', color: '#2f5d3a', voice: '4 Seeds', pitch: 1.1, kind: 'shop' },
  { id: 'seoudi', name: 'Seoudi Market', num: '02 5555 0303', emoji: '🛒', color: '#16a34a', voice: 'The cashier', pitch: 1.3, kind: 'shop' },
  { id: 'sizzler', name: 'Sizzler', num: '02 5555 0304', emoji: '🥩', color: '#b91c1c', voice: 'The maître d\'', pitch: 0.9, kind: 'shop' },
  { id: 'mcd', name: 'McDonald\'s', num: '02 5555 0305', emoji: '🍔', color: '#dc2626', voice: 'Crew', pitch: 1.15, kind: 'shop' },
];
export const BROS = ['omar', 'maher', 'youssef', 'zad', 'mohamed'];
export const GROUP = 'bros'; // the group chat
export const ME = 'me';

// ------------------------------------------------------------------------------------------------ icons (drawn for the game)
const I = (d: string) => `<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true">${d}</svg>`;
export const SVG = {
  phone: I('<path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/>'),
  msg: I('<path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.6 3.5 6.1L4.7 21l4.1-2.3c1 .2 2.1.3 3.2.3 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/>'),
  cam: I('<path d="M9 4 7.2 6H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-3.2L15 4H9zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/>'),
  photos: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3" fill="#fff"/><circle cx="16.5" cy="8.8" r="2" fill="#f59e0b"/><path d="M3.5 18.5 9 11l4 5 2.5-3 5 5.5z" fill="#2563eb"/></svg>`,
  map: I('<path d="M15 4 9 2 3 4v18l6-2 6 2 6-2V2l-6 2zm-1 15.2-4-1.3V4.8l4 1.3v13.1z" opacity=".9"/><circle cx="17" cy="9" r="2.6" fill="#ef4444"/>'),
  ig: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="13" height="13" rx="3" fill="none" stroke="#fff" stroke-width="1.8"/><rect x="4" y="7" width="13" height="13" rx="3" fill="#fff"/><path d="M10.5 17.3s-3.3-2-3.3-4.2c0-1 .8-1.8 1.7-1.8.7 0 1.2.4 1.6.9.4-.5.9-.9 1.6-.9 1 0 1.7.8 1.7 1.8 0 2.2-3.3 4.2-3.3 4.2z" fill="#db2777"/></svg>`,
  snap: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C7 3 3 6.3 3 10.4c0 2.3 1.3 4.4 3.3 5.7L5.6 20l4-2.1c.8.2 1.6.3 2.4.3 5 0 9-3.3 9-7.4S17 3 12 3z" fill="#fff"/><path d="M13 6.5 9.5 11.5h2.6L11 15.5l3.6-5.2h-2.7z" fill="#facc15"/></svg>`,
  music: I('<path d="M19 3 9 5v10.6A3.5 3.5 0 1 0 11 18.7V9.1l6-1.2v5.7A3.5 3.5 0 1 0 19 16.7V3z"/>'),
  weather: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="9" r="4" fill="#fde047"/><path d="M8 20h9a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.4A3.3 3.3 0 0 0 8 20z" fill="#fff"/></svg>`,
  clock: '',
  calc: I('<rect x="4" y="3" width="16" height="18" rx="3" opacity=".25"/><rect x="6.5" y="5.5" width="11" height="4" rx="1"/><circle cx="8" cy="13" r="1.3"/><circle cx="12" cy="13" r="1.3"/><circle cx="16" cy="13" r="1.3" fill="#fb923c"/><circle cx="8" cy="17.5" r="1.3"/><circle cx="12" cy="17.5" r="1.3"/><circle cx="16" cy="17.5" r="1.3" fill="#fb923c"/>'),
  notes: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2.5" fill="#fff"/><rect x="4" y="3" width="16" height="4.5" rx="2" fill="#fbbf24"/><path d="M7 11h10M7 14h10M7 17h6" stroke="#a3a3a3" stroke-width="1.2"/></svg>`,
  gear: I('<path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/>'),
};
export type AppId = 'phone' | 'messages' | 'camera' | 'photos' | 'maps' | 'instagram' | 'snapchat' | 'music' | 'weather' | 'clock' | 'calculator' | 'notes' | 'settings' | 'health';
export const APPS: { id: AppId; name: string; bg: string; svg: string }[] = [
  { id: 'phone', name: 'Phone', bg: 'linear-gradient(160deg,#5ef08a,#16a34a)', svg: SVG.phone },
  { id: 'messages', name: 'Messages', bg: 'linear-gradient(160deg,#6ef59a,#22c55e)', svg: SVG.msg },
  { id: 'camera', name: 'Camera', bg: 'linear-gradient(160deg,#d4d4d8,#71717a)', svg: SVG.cam },
  { id: 'music', name: 'Music', bg: 'linear-gradient(160deg,#a78bfa,#6d28d9)', svg: SVG.music },
  { id: 'photos', name: 'Photos', bg: 'linear-gradient(160deg,#ffffff,#e5e7eb)', svg: SVG.photos },
  { id: 'maps', name: 'Maps', bg: 'linear-gradient(160deg,#2dd4bf,#0f766e)', svg: SVG.map },
  { id: 'instagram', name: 'Instagram', bg: 'linear-gradient(150deg,#8b5cf6,#db2777 55%,#f97316)', svg: SVG.ig },
  { id: 'snapchat', name: 'Snapchat', bg: 'linear-gradient(160deg,#fde047,#facc15)', svg: SVG.snap },
  { id: 'weather', name: 'Weather', bg: 'linear-gradient(160deg,#60a5fa,#1d4ed8)', svg: SVG.weather },
  { id: 'clock', name: 'Clock', bg: '#0b0b0d', svg: SVG.clock },
  { id: 'calculator', name: 'Calculator', bg: 'linear-gradient(160deg,#3f3f46,#18181b)', svg: SVG.calc },
  { id: 'notes', name: 'Notes', bg: 'linear-gradient(160deg,#fef3c7,#fde68a)', svg: SVG.notes },
  { id: 'settings', name: 'Settings', bg: 'linear-gradient(160deg,#a1a1aa,#52525b)', svg: SVG.gear },
  { id: 'health', name: 'Health', bg: 'linear-gradient(160deg,#fb7185,#e11d48)', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.8a4.2 4.2 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10z" fill="#fff"/><path d="M5 12.5h3.2l1.4-2.6 2.2 4.6 1.6-3h5.6" fill="none" stroke="#e11d48" stroke-width="1.5" stroke-linejoin="round"/></svg>' },
];
const DOCK: AppId[] = ['phone', 'messages', 'camera', 'music'];
export const WALLS = [
  'radial-gradient(120% 80% at 20% 0%,#ff9a3d 0%,#c2410c 30%,#431407 65%,#0c0a09 100%)',
  'radial-gradient(120% 90% at 80% 0%,#60a5fa 0%,#1e3a8a 40%,#0b1020 100%)',
  'linear-gradient(170deg,#e7d3b1 0%,#b08d5c 45%,#3b2a17 100%)',
  'linear-gradient(180deg,#0f172a 0%,#1e1b4b 45%,#7c2d12 85%,#f59e0b 100%)',
];
export const WALL_NAMES = ['Cosmic orange', 'Deep blue', 'Desert', 'Cairo night'];

export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]!));
export const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export const ago = (at: number) => { const s = (Date.now() - at) / 1000; return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
export const hhmm = (at: number) => cairoClock(at);
const digits = (s: string) => s.replace(/\D/g, '');

// ------------------------------------------------------------------------------------------------ conversations
/** One turn of a phone call: what they say, then your choices (none = they hang up). */
export interface Node { say: string[]; opts?: Opt[]; act?: () => void; sys?: string }
export interface Opt { label: string; to: () => Node }
/** What a caller from outside the phone (Mom's calls on an outing) wants to hear about their call. */
export interface CallHooks { answered?: () => void; declined?: () => void; missed?: () => void; after?: () => void }

// ------------------------------------------------------------------------------------------------ ringtones
// Original melodies, synthesised live (no recordings): marimba, bells, a soft pluck and an old-style bell phone.
type Timbre = 'marimba' | 'bell' | 'pluck' | 'classic';
export const RINGTONES: { id: string; name: string; notes: number[]; step: number; timbre: Timbre; gap: number }[] = [
  { id: 'daybreak', name: 'Daybreak', notes: [659, 988, 831, 1319, 0, 988, 1109, 1319, 1480, 0, 1319, 988], step: 0.13, timbre: 'marimba', gap: 0.55 },
  { id: 'ripple', name: 'Ripple', notes: [1568, 1319, 1175, 1568, 0, 1760, 1568, 1319, 1175, 0, 1047, 1175], step: 0.17, timbre: 'bell', gap: 0.7 },
  { id: 'lagoon', name: 'Lagoon', notes: [523, 659, 784, 659, 880, 784, 659, 523, 587, 659, 0, 0], step: 0.15, timbre: 'pluck', gap: 0.5 },
  { id: 'hilltop', name: 'Hilltop', notes: [784, 0, 784, 1047, 1175, 1047, 0, 988, 784, 880, 988, 0], step: 0.12, timbre: 'marimba', gap: 0.45 },
  { id: 'nightowl', name: 'Night Owl', notes: [392, 494, 587, 740, 587, 494, 0, 440, 554, 659, 554, 0], step: 0.16, timbre: 'marimba', gap: 0.6 },
  { id: 'lantern', name: 'Lantern', notes: [1175, 1480, 1760, 2349, 0, 1760, 1480, 0, 1175, 1319, 1480, 0], step: 0.18, timbre: 'bell', gap: 0.8 },
  { id: 'classic', name: 'Old Phone', notes: [1, 1], step: 1.15, timbre: 'classic', gap: 1.6 },
];
// Your own ringtones: audio files in the game's ringtones folder (app/public/ringtones), picked as 'file:<file name>'.
export const isFileTone = (id?: string): id is string => !!id && id.startsWith('file:');
/** A file's name as a ringtone name: "Arpeggio-EncoreInfinitum.m4r" → "Arpeggio (Encore Infinitum)". */
const fileLabel = (file: string) => file.replace(/\.[^.]+$/, '').replace(/_/g, ' ')
  .replace(/-((?:[A-Z][a-z]+){2,})$/, (_, v: string) => ` (${v.replace(/(?<=[a-z])(?=[A-Z])/g, ' ')})`).trim();
/** What the picked ringtone is called. */
export const toneName = (id?: string) => (isFileTone(id) ? fileLabel(id.slice(5)) : (RINGTONES.find(r => r.id === id) ?? RINGTONES[0]).name);
/** The audio files in the ringtones folder, read fresh each time (empty if there are none). */
export async function myTones(): Promise<string[]> {
  try { const r = await fetch('ringtones/index.json', { cache: 'no-store' }); const v = r.ok ? await r.json() : []; return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; }
  catch { return []; }
}
interface CallState {
  name: string; num: string; c: Contact | null; voice: string; pitch: number; dir: 'out' | 'in';
  phase: 'dial' | 'ring' | 'talk' | 'ended'; t: number; talkAt: number; log: { who: 'them' | 'me' | 'sys'; text: string }[];
  opts: Opt[]; busy: boolean; muted: boolean; speaker: boolean; after?: () => void; answerIn: number; outcome: () => Node | null; ringIv: number;
  hooks?: CallHooks; auto?: boolean; // auto: the phone jumped up by itself for this call (it goes away again after)
}

export class Phone {
  open = false; app: AppId | null = null;
  d: Data; photos: Photo[];
  readonly el: HTMLElement; readonly scr: HTMLElement; appEl: HTMLElement; private sbTime: HTMLElement; island: HTMLElement; private bannerEl: HTMLElement;
  private notesEl: HTMLElement; private latest: { el: HTMLElement; open: () => void } | null = null; private callNote: HTMLElement | null = null;
  /** A place picked on the phone (Maps, a meetup) that the car's navigation starts with. */
  pendingDest: Place | undefined;
  /** A meetup you arranged on a call: when you get there, they say hi. */
  meet: { id: string; place: Place; at: number; said: boolean; t: number } | null = null;
  stack: (() => void)[] = [];
  private focusEl: HTMLElement | null = null;
  keyHook: ((e: KeyboardEvent) => boolean) | null = null;
  onTick: ((dt: number) => void) | null = null; // the open screen's own per-frame work (timers, the live viewfinder…)
  call: CallState | null = null;
  private nextText = 160 + Math.random() * 140; private nextCall = 480 + Math.random() * 300;
  private noteT = 0; private secT = 0;
  // camera
  vf: HTMLCanvasElement | null = null; vfZoom = 1; vfFilter = 'none'; private shot: ((url: string) => void) | null = null;

  constructor(readonly g: Game, readonly P: Player, readonly A: Audio, readonly view: HTMLCanvasElement) {
    this.d = this.load(); this.photos = this.loadPhotos();
    this.el = document.createElement('div'); this.el.className = 'iph hidden';
    this.el.innerHTML = `<div class="ifr"><div class="ibtn b1"></div><div class="ibtn b2"></div><div class="ibtn b3"></div><div class="ibtn b4"></div><div class="ibtn b5"></div>
      <div class="iscr"><div class="isb"><span class="itime"></span><span class="iisl"></span><span class="isys"><i class="sig"><b></b><b></b><b></b><b></b></i> 5G <i class="bat"><b></b></i></span></div>
      <div class="iapp"></div><div class="ibanner hidden"></div><button class="ihome" data-home title="Home"></button></div></div>`;
    document.body.append(this.el);
    this.scr = this.el.querySelector('.iscr')!; this.appEl = this.el.querySelector('.iapp')!; this.sbTime = this.el.querySelector('.itime')!;
    this.island = this.el.querySelector('.iisl')!; this.bannerEl = this.el.querySelector('.ibanner')!;
    this.notesEl = document.createElement('div'); this.notesEl.className = 'inotes'; document.body.append(this.notesEl);
    for (const t of ['pointerdown', 'mousedown'] as const) this.notesEl.addEventListener(t, e => e.stopPropagation());
    // keep the game from seeing what happens on the phone
    for (const t of ['keydown', 'keyup', 'pointerdown', 'mousedown', 'wheel'] as const) this.el.addEventListener(t, e => e.stopPropagation());
    this.el.querySelector('[data-home]')!.addEventListener('click', () => this.home());
    this.island.addEventListener('click', () => { if (this.call) this.callScreen(); });
    this.el.addEventListener('mousemove', e => { const f = (e.target as HTMLElement).closest<HTMLElement>('[data-f]'); if (f && f !== this.focusEl) this.setFocus(f); });
    addEventListener('keydown', e => this.key(e), true);
    this.home(false);
  }

  // ---------------------------------------------------------------------------------------------- open / close
  canOpen() { const g = this.g; return g.ui.inGame && !g.ui.open && !g.squish?.active && !g.outing?.modalOpen; }
  show() {
    if (this.open || !this.canOpen()) return;
    this.open = true; this.el.classList.remove('hidden'); this.el.classList.toggle('touchy', this.g.ui.touchMode);
    [...this.notesEl.children].forEach(n => { if (n !== this.callNote) this.dismiss(n as HTMLElement); }); this.latest = null;
    this.notesEl.classList.add('away');
    void this.el.offsetWidth; this.el.classList.add('up');
    if (document.pointerLockElement) document.exitPointerLock();
    this.A.click(this.P.pos.clone().setY(1.2), 2400, 0.12);
    this.refresh();
  }
  hide() {
    if (!this.open) return;
    this.open = false; this.el.classList.remove('up'); this.el.classList.add('hidden'); this.notesEl.classList.remove('away');
    this.stopPreview();
    this.bannerEl.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (this.g.ui.inGame && !this.g.ui.open && !this.g.ui.touchMode) this.g.ui.onLock();
  }
  toggle() { if (this.open) this.hide(); else this.show(); }
  private typing() { const a = document.activeElement as HTMLElement | null; return !!a && this.el.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); }
  private key(e: KeyboardEvent) {
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    const t = e.target as HTMLElement | null, field = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
    if (!this.open) {
      if (e.code === 'KeyI' && !e.repeat && !field && this.canOpen()) {
        stop();
        const f = this.call && this.call.phase !== 'ended' ? () => this.callScreen() : this.latest?.el.isConnected ? this.latest.open : null; // I on a notification opens it
        this.show(); f?.();
      }
      return;
    }
    if (this.typing()) { if (e.code === 'Escape') { stop(); (document.activeElement as HTMLElement).blur(); } return; } // typing: the root keeps the keys from the game
    if (this.keyHook && this.keyHook(e)) { stop(); return; }
    const c = e.code;
    if (c === 'KeyI') { stop(); this.hide(); return; }
    if (c === 'Escape' || c === 'Backspace') { stop(); if (this.app || this.stack.length > 1) this.back(); else this.hide(); return; }
    if (c.startsWith('Arrow')) { stop(); this.moveFocus(c); return; }
    if (c === 'Enter' || c === 'NumpadEnter') { stop(); this.focusEl?.click(); return; }
  }

  // ---------------------------------------------------------------------------------------------- navigation
  /** Show a screen (and remember it, for Back). */
  go(render: () => void) { this.stack.push(render); this.paint(render); }
  /** Replace the current screen (tabs inside one app). */
  swap(render: () => void) { if (this.stack.length) this.stack[this.stack.length - 1] = render; else this.stack.push(render); this.paint(render); }
  refresh() { const r = this.stack[this.stack.length - 1]; if (r) this.paint(r, true); }
  back() { if (this.stack.length > 1) { this.stack.pop(); this.paint(this.stack[this.stack.length - 1]); } else this.home(); }
  private paint(render: () => void, keepFocus = false) {
    const fid = keepFocus ? this.focusEl?.dataset.fid : undefined;
    this.keyHook = null; this.onTick = null; this.vf = null;
    if (!keepFocus) this.stopPreview(); // leaving Settings › Ringtone stops the tone you were hearing
    render();
    const again = fid ? this.appEl.querySelector<HTMLElement>(`[data-fid="${fid}"]`) : null;
    this.setFocus(again ?? this.appEl.querySelector<HTMLElement>('[data-f]'));
  }
  home(anim = true) {
    this.app = null; this.stack = [() => this.homeScreen()]; this.paint(this.stack[0]);
    if (anim) this.appEl.classList.add('zoomout'), setTimeout(() => this.appEl.classList.remove('zoomout'), 250);
  }
  openApp(id: AppId) {
    this.app = id; this.stack = [];
    const r = appScreens[id as keyof typeof appScreens] ?? socialScreens[id as keyof typeof socialScreens];
    if (id === 'phone') this.go(() => this.phoneApp('fav'));
    else if (id === 'messages') this.go(() => this.threadList());
    else if (r) this.go(() => r(this));
    this.appEl.classList.add('zoomin'); setTimeout(() => this.appEl.classList.remove('zoomin'), 250);
  }
  private setFocus(el: HTMLElement | null) { this.focusEl?.classList.remove('pf'); this.focusEl = el; el?.classList.add('pf'); }
  private moveFocus(code: string) {
    const all = [...this.el.querySelectorAll<HTMLElement>('[data-f]')].filter(x => x.offsetParent !== null);
    if (!all.length) return;
    const cur = this.focusEl && all.includes(this.focusEl) ? this.focusEl : null;
    if (!cur) { this.setFocus(all[0]); return; }
    const r0 = cur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    const dx = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0, dy = code === 'ArrowUp' ? -1 : code === 'ArrowDown' ? 1 : 0;
    let best: HTMLElement | null = null, bs = Infinity;
    for (const el of all) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
      const along = x * dx + y * dy; if (along <= 2) continue;
      const side = Math.abs(dx ? y : x), s = along + side * 2.5; if (s < bs) { bs = s; best = el; }
    }
    if (best) { this.setFocus(best); best.scrollIntoView({ block: 'nearest' }); }
  }

  // ---------------------------------------------------------------------------------------------- helpers for screens
  /** A screen with a top bar (Back and a title) and a scrolling body. */
  page(title: string, body: string, o: { right?: string; tabs?: string; cls?: string; noBack?: boolean; dark?: boolean } = {}) {
    this.appEl.innerHTML = `<div class="pg ${o.cls ?? ''} ${o.dark ? 'dark' : ''}"><div class="pnav">${o.noBack ? '<span></span>' : '<button class="pback" data-f data-fid="back" data-back>‹ Back</button>'}<b>${title}</b><span class="pright">${o.right ?? ''}</span></div><div class="pbody">${body}</div>${o.tabs ?? ''}</div>`;
    this.on('[data-back]', () => this.back());
    return this.appEl;
  }
  /** A tab bar: [id, label, icon] */
  tabs(items: [string, string, string][], cur: string) { return `<div class="ptabs">${items.map(([id, l, ic]) => `<button data-f data-fid="tab-${id}" data-tab="${id}" class="${id === cur ? 'on' : ''}"><i>${ic}</i>${l}</button>`).join('')}</div>`; }
  on(sel: string, fn: (el: HTMLElement, e: Event) => void) { this.appEl.querySelectorAll<HTMLElement>(sel).forEach(el => el.addEventListener('click', e => { e.stopPropagation(); fn(el, e); })); }
  /** Typing in a box: Enter runs fn. */
  enter(sel: string, fn: (v: string, el: HTMLInputElement) => void) {
    const el = this.appEl.querySelector<HTMLInputElement>(sel); if (!el) return;
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); fn(el.value, el); } });
  }
  contact(id: string): Contact | undefined { return CONTACTS.find(c => c.id === id) ?? this.d.custom.find(c => c.id === id); }
  allContacts() { return [...CONTACTS, ...this.d.custom].sort((a, b) => a.name.localeCompare(b.name)); }
  avatar(c: Contact | undefined, size = 2.6) { return `<span class="av" style="--s:${size}em;background:${c?.color ?? '#64748b'}">${c ? c.emoji || esc(c.name[0]) : '?'}</span>`; }
  sound(kind: 'tap' | 'note' | 'send' | 'shutter' | 'ring' | 'end') {
    const A = this.A, v = this.d.set.ring;
    if (kind === 'note') { if (!this.d.set.dnd) A.tune(null, [1318, 1568, 2093], 0.09, 0.05 * v, 'sine'); }
    else if (kind === 'send') A.tone(null, 900, 0.12, 0.04 * v, 'sine', 1500);
    else if (kind === 'shutter') { A.click(this.P.pos.clone().setY(1.3), 4200, 0.45); setTimeout(() => A.click(this.P.pos.clone().setY(1.3), 2600, 0.35), 60); }
    else if (kind === 'ring') this.ringtone(this.d.set.tone);
    else if (kind === 'end') A.tune(null, [660, 440], 0.12, 0.05 * v, 'sine');
    else A.click(this.P.pos.clone().setY(1.2), 2800, 0.08);
  }
  /** Plays a ringtone once through (a file from your ringtones folder, or a built-in one); returns how long until a
   *  built-in one should repeat (ms). */
  ringtone(id?: string, vol = this.d.set.ring) {
    if (isFileTone(id)) { void this.playFile(id, vol, false).then(ok => { if (!ok) this.toneFailed(id, false); }); return 0; }
    const r = RINGTONES.find(x => x.id === id) ?? RINGTONES[0], A = this.A, v = 0.07 * vol;
    r.notes.forEach((f, i) => setTimeout(() => {
      if (!f) return;
      if (r.timbre === 'marimba') { A.tone(null, f, 0.42, v, 'sine'); A.tone(null, f * 4, 0.09, v * 0.22, 'sine'); A.tone(null, f * 2, 0.2, v * 0.18, 'triangle'); }
      else if (r.timbre === 'bell') { A.tone(null, f, 0.9, v * 0.8, 'sine'); A.tone(null, f * 2.76, 0.35, v * 0.2, 'sine'); A.tone(null, f * 5.4, 0.15, v * 0.08, 'sine'); }
      else if (r.timbre === 'pluck') { A.tone(null, f, 0.3, v, 'triangle'); A.tone(null, f * 2, 0.12, v * 0.3, 'sine'); }
      else for (let k = 0; k < 22; k++) setTimeout(() => A.tone(null, k % 2 ? 1320 : 1180, 0.03, v * 0.9, 'square'), k * 42); // the hammer on two bells
    }, i * r.step * 1000));
    return Math.round((r.notes.length * r.step + r.gap) * 1000);
  }
  private toneEl: HTMLAudioElement | null = null; private toneGain: GainNode | null = null; private toneTok = 0;
  /** Plays a ringtone file (once, or looping while a call rings) through the game's sound, at the ringer volume.
   *  Resolves false if it can't be played (the file is gone, or the browser can't read it). */
  private async playFile(id: string, vol: number, loop: boolean): Promise<boolean> {
    const tok = ++this.toneTok;
    if (!this.toneEl) {
      const el = document.createElement('audio'); el.preload = 'auto';
      try { const src = this.A.ctx.createMediaElementSource(el); this.toneGain = this.A.ctx.createGain(); src.connect(this.toneGain).connect(this.A.sfx); } catch { this.toneGain = null; } // else it plays straight out
      this.toneEl = el;
    }
    const el = this.toneEl, url = 'ringtones/' + encodeURIComponent(id.slice(5));
    el.pause(); el.loop = loop;
    if (el.dataset.src !== url) { el.src = url; el.dataset.src = url; }
    try { el.currentTime = 0; } catch { /* not loaded yet: it starts at 0 anyway */ }
    const v = 0.4 * Math.min(1.5, vol); // recordings are much louder than the built-in synth tones
    if (this.toneGain) { this.toneGain.gain.value = v; el.volume = 1; } else el.volume = Math.min(1, v);
    try { if (this.A.ctx.state !== 'running') await this.A.ctx.resume(); await el.play(); return true; }
    catch { if (tok !== this.toneTok) return true; el.removeAttribute('src'); delete el.dataset.src; el.load(); return false; } // stopped meanwhile isn't a failure
  }
  /** Stops a ringtone file that's playing. */
  stopTone() { this.toneTok++; this.toneEl?.pause(); }
  /** Stops a ringtone preview (Settings › Ringtone), but not a call that's ringing. */
  private stopPreview() { if (this.toneEl && !this.toneEl.loop) this.stopTone(); }
  private toneFailed(id: string, ringing: boolean) {
    this.g.ui.toast(`🔇 Can't play the ringtone "${fileLabel(id.slice(5))}" (the file is missing or in a format this browser can't play)${ringing ? `, so the phone rang with ${RINGTONES[0].name}` : ''}.`);
  }
  /** Rings for this incoming call until it's answered, declined or missed: the ringtone you picked, over and over. */
  private ringFor(call: CallState) {
    const synth = (id?: string) => { const r = () => { if (this.call !== call || call.phase !== 'ring') return; const ms = this.ringtone(id); call.ringIv = window.setTimeout(r, ms); }; r(); };
    const id = this.d.set.tone;
    if (!isFileTone(id)) { synth(id); return; }
    void this.playFile(id, this.d.set.ring, true).then(ok => {
      if (ok) { if (this.call !== call || call.phase !== 'ring') this.stopTone(); return; }
      this.toneFailed(id, true); synth(); // a ringtone that can't play must still ring
    });
  }
  private noteHead(app: AppId, title: string, text: string, when = 'now') {
    const a = APPS.find(x => x.id === app) ?? APPS[1];
    return `<span class="nic" style="background:${a.bg}">${a.svg || '⏰'}</span><div class="ntx"><div class="nh"><small>${esc(a.name)}</small><small>${when}</small></div><b class="nt">${esc(title)}</b><span class="nb">${esc(text)}</span></div>`;
  }
  /** A notification. With the phone in your hand: a banner at the top of its screen. Put away: a glass card in the
   *  bottom-right corner of the game (click it, or press I, to open it). */
  notify(title: string, text: string, open: () => void, app: AppId = 'messages') {
    this.sound('note');
    if (this.open) {
      this.bannerEl.innerHTML = this.noteHead(app, title, text); this.bannerEl.classList.remove('hidden');
      this.bannerEl.onclick = () => { this.bannerEl.classList.add('hidden'); open(); };
      clearTimeout(this.noteT); this.noteT = window.setTimeout(() => this.bannerEl.classList.add('hidden'), 4500);
      return;
    }
    this.card(app, title, text, open);
  }
  private card(app: AppId, title: string, text: string, open: () => void, sticky = false) {
    const el = document.createElement('div'); el.className = 'inote' + (sticky ? ' call' : '');
    el.innerHTML = this.noteHead(app, title, text) + (sticky ? '' : `<kbd>${this.g.ui.touchMode ? 'tap' : 'I'}</kbd>`);
    el.addEventListener('click', e => { if ((e.target as HTMLElement).closest('button')) return; this.dismiss(el); if (this.canOpen()) { this.show(); open(); } });
    this.notesEl.append(el);
    const cards = [...this.notesEl.children].filter(c => !c.classList.contains('out') && c !== this.callNote);
    if (cards.length > 4) this.dismiss(cards[0] as HTMLElement);
    this.latest = { el, open };
    if (!sticky) setTimeout(() => this.dismiss(el), 7000);
    return el;
  }
  private dismiss(el: HTMLElement) { if (el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 380); if (this.latest?.el === el) this.latest = null; }
  /** The ringing card for an incoming call while the phone is away: Accept / Decline right on it. */
  private ringCard() {
    const c = this.call; if (!c) return;
    this.dropCallNote();
    const el = this.card('phone', c.name, 'Incoming call…', () => this.callScreen(), true);
    el.insertAdjacentHTML('beforeend', `<div class="nbtn"><button class="decl" title="Decline">${SVG.phone}</button><button class="acc" title="Accept">${SVG.phone}</button></div>`);
    el.querySelector('.decl')!.addEventListener('click', () => this.decline());
    el.querySelector('.acc')!.addEventListener('click', () => { this.dropCallNote(); if (this.canOpen()) { this.show(); this.callScreen(); } this.answer(); });
    this.callNote = el;
  }
  private dropCallNote() { if (this.callNote) { this.dismiss(this.callNote); this.callNote = null; } }
  private decline() {
    const c = this.call; if (!c || c.phase !== 'ring') return;
    this.ringStop(); this.dropCallNote(); this.log({ name: c.name, num: c.num, cid: c.c?.id, dir: 'missed', at: Date.now(), dur: 0 }); this.call = null; this.paintIsland();
    if (this.open && this.appEl.querySelector('.cl')) this.back();
    c.hooks?.declined?.(); this.autoAway(c);
  }
  /** The phone popped up for this call by itself: put it away again once the call is over. */
  private autoAway(c: CallState) { if (c.auto && this.open && !this.call) setTimeout(() => { if (this.open && !this.call) this.hide(); }, 250); }
  /** The car drive starts at this place (if one was picked on the phone). */
  takeDest() { const d = this.pendingDest; this.pendingDest = undefined; return d; }
  /** A meetup agreed on a call: after you hang up, offer to head there now. */
  private arrange(id: string, place: Place) {
    this.meet = { id, place, at: Date.now(), said: false, t: 0 };
    const c = this.call; if (!c) return;
    c.after = () => {
      const o = this.g.outing; if (!o) return;
      const w = this.where(); if (w.at === place) return;
      const city = o.cityMap, omar = id === 'omar';
      this.hide();
      this.g.ui.choose(`Meet ${this.contact(id)?.name.split(' ')[0] ?? ''} at ${NAMES[place]}. Head there now?`, ['Yes, let\'s go', 'Later'], i => {
        if (i !== 0) { this.g.ui.toast(`Meetup saved. Open Maps on the phone (I) when you're ready.`); return; }
        if (city) { if (city.mapInfo().onFoot) this.g.ui.toast('Get back in the car (E at the car), then open Maps.'); else city.navTo(place); }
        else if (!o.active) { this.pendingDest = place; o.beginSolo(omar); }
        else o.homeAsk();
      }, 15000);
    };
  }
  private meetTick(dt: number) {
    const m = this.meet; if (!m || m.said) return;
    if (Date.now() - m.at > 45 * 60e3) { this.meet = null; return; }
    if (this.where().at !== m.place) { m.t = 0; return; }
    m.t += dt; if (m.t < 2.5) return;
    m.said = true;
    const c = this.contact(m.id); if (!c) return;
    const line = m.id === 'omar' ? pick(['We made it. Let\'s go, bro.', 'Okay, we\'re here. I\'m starving.']) : m.place === 'gym' ? pick(['There he is! Finally. Go warm up, we\'re on legs.', 'Yo! You actually came. Respect. Grab a bench.']) : pick(['Over here! We got a table for the boys.', 'Yo! We\'re inside already. Sit with the boys.']);
    this.g.ui.say(`${c.name.split(' ')[0]}: "${line}"`);
    speak(line, { who: c.voice, pitch: c.pitch, rate: 1.05, volume: 0.9 });
    if (m.id !== 'omar') { (this.d.threads[m.id] ??= []).push({ from: m.id, text: m.place === 'gym' ? 'here 💪' : 'we\'re inside 🥩', at: Date.now() }); this.save(); }
  }
  /** Start over: erase everything on the phone. */
  wipe() {
    localStorage.removeItem(KEY); localStorage.removeItem(PKEY);
    this.d = this.load(); this.photos = []; this.meet = null; this.home();
  }
  /** Where you are right now, for what people say and for the map. */
  where() {
    const o = this.g.outing as unknown as { active: boolean; stage: string | null; solo: boolean; withOmar: boolean; withDad: boolean; withGirl: boolean } | undefined;
    const out = !!o?.active, st = out ? o!.stage ?? 'home' : 'flat';
    const LABEL: Record<string, string> = { flat: 'Home', home: 'Home', stairs: 'The building stairs', street: 'Outside the building', drive: 'On the road', club: 'Moonlight Sports Club', mcd: 'McDonald\'s drive-thru', city: 'Driving in the city', gym: 'APEX gym', sizzler: 'Sizzler', seoudi: 'Seoudi Market' };
    return { out, at: st, label: LABEL[st] ?? 'Cairo', solo: out && o!.solo, momHere: out && !o!.solo, omarHere: out && o!.withOmar, dadHere: out && !o!.solo && o!.withDad, karmaHere: out && !o!.solo && o!.withGirl };
  }
  alive(id: string) {
    const g = this.g;
    if (id === 'mom') return !!g.lady?.alive;
    if (id === 'dad') return !!g.people?.dadAlive;
    if (id === 'omar') return !!g.omar?.alive;
    if (id === 'karma') return !g.s?.flags?.['dead-girl'];
    if (id === 'talabat' || id === 'seeds') return g.people?.riderOk(id === 'talabat' ? 'talabat' : '4 Seeds') ?? true;
    return true;
  }

  // ---------------------------------------------------------------------------------------------- persistence
  private load(): Data {
    const fresh: Data = { v: 1, custom: [], favs: ['mom', 'omar', 'dad'], recents: [], threads: {}, unread: {}, notes: [], set: { wall: 0, dnd: false, ring: 1, voice: 1 },
      ig: { posts: [], liked: {}, saved: {}, comments: {}, notifs: [], story: [], followers: 412 }, snap: { streak: {}, day: {}, status: {}, inbox: {}, chat: {}, story: [] } };
    try { const j = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Data> | null; if (j && j.v === 1) return { ...fresh, ...j, set: { ...fresh.set, ...j.set }, ig: { ...fresh.ig, ...j.ig }, snap: { ...fresh.snap, ...j.snap } }; } catch { /* first time */ }
    const t = Date.now();
    fresh.threads = {
      [GROUP]: [{ from: 'maher', text: 'leg day tomorrow. no excuses 🦵', at: t - 7200e3 }, { from: 'zad', text: 'i have a wedding 😭', at: t - 7100e3 }, { from: 'youssef', text: 'the wedding is in 3 weeks bro', at: t - 7000e3 }, { from: 'omar', text: '💀💀💀', at: t - 6900e3 }],
      mom: [{ from: 'mom', text: 'Did you eat?', at: t - 5400e3 }, { from: ME, text: 'yes mom', at: t - 5300e3 }, { from: 'mom', text: 'What did you eat', at: t - 5200e3 }],
      omar: [{ from: 'omar', text: 'bro did you take my shaker', at: t - 9000e3 }],
      karma: [{ from: 'karma', text: '🦄🦄🦄🦄🦄🦄', at: t - 12000e3 }],
    };
    fresh.unread = { [GROUP]: 1 };
    return fresh;
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* storage full */ } }
  private loadPhotos(): Photo[] { try { return JSON.parse(localStorage.getItem(PKEY) ?? '[]') as Photo[]; } catch { return []; } }
  savePhotos() {
    for (;;) { try { localStorage.setItem(PKEY, JSON.stringify(this.photos)); return; } catch { if (this.photos.length <= 1) return; this.photos.pop(); } } // full: the oldest photos go
  }
  addPhoto(url: string) { const p: Photo = { id: 'p' + Date.now().toString(36), url, at: Date.now(), where: this.where().label }; this.photos.unshift(p); if (this.photos.length > 40) this.photos.length = 40; this.savePhotos(); return p; }
  photo(id: string) { return this.photos.find(p => p.id === id); }

  // ---------------------------------------------------------------------------------------------- camera hook
  /** Take a picture of what you see (after the next frame is drawn). */
  takePhoto(cb: (url: string) => void) { this.shot = cb; }
  /** Called by the game right after each frame is drawn: the live viewfinder and photos. */
  afterRender() {
    if (!this.open) return;
    const src = this.view;
    const crop = (w: number, h: number) => { const ar = w / h; let sh = src.height / this.vfZoom, sw = sh * ar; if (sw > src.width / this.vfZoom) { sw = src.width / this.vfZoom; sh = sw / ar; } return [(src.width - sw) / 2, (src.height - sh) / 2, sw, sh] as const; };
    if (this.vf && this.vf.isConnected) {
      const c = this.vf, w = c.clientWidth, h = c.clientHeight; if (w && h) { if (c.width !== w) { c.width = w; c.height = h; } const x = c.getContext('2d')!; x.filter = this.vfFilter; x.drawImage(src, ...crop(w, h), 0, 0, w, h); x.filter = 'none'; }
    }
    if (this.shot) {
      const cb = this.shot; this.shot = null;
      const o = document.createElement('canvas'); o.width = 432; o.height = 936; const x = o.getContext('2d')!; x.filter = this.vfFilter; x.drawImage(src, ...crop(432, 936), 0, 0, 432, 936);
      cb(o.toDataURL('image/jpeg', 0.72));
    }
  }

  // ---------------------------------------------------------------------------------------------- every frame
  update(dt: number) {
    this.secT -= dt; if (this.secT <= 0) { this.secT = 1; this.sbTime.textContent = cairoClock(); this.paintIsland(); if (this.open && !this.app) this.homeClock(); }
    this.onTick?.(dt);
    if (this.call) this.callTick(dt);
    if (this.toneEl?.loop && !this.toneEl.paused && this.call?.phase !== 'ring') this.stopTone(); // never ring on with no call ringing
    socialTick(this, dt); appsTick(this, dt); this.meetTick(dt);
    if (!this.g.ui.inGame || this.g.paused) return;
    this.nextText -= dt; if (this.nextText <= 0) { this.nextText = 170 + Math.random() * 190; this.incomingText(); }
    this.nextCall -= dt; if (this.nextCall <= 0) { this.nextCall = 520 + Math.random() * 360; this.incomingCall(); }
  }
  private paintIsland() {
    const c = this.call, lib = this.g.outing?.lib;
    const k = c && c.phase !== 'ended' ? (c.phase === 'talk' ? 'call' : 'ringing') : lib?.playing ? 'music' : '';
    this.island.className = 'iisl ' + k;
    this.island.innerHTML = k === 'call' ? `<i class="dot"></i><span>${esc(c!.name)}</span><b>${this.dur(c!)}</b>` : k === 'ringing' ? `<i class="dot"></i><span>${esc(c!.name)}</span><b>${c!.dir === 'in' ? 'calling…' : 'ringing…'}</b>` : k === 'music' ? `<span>♫ ${esc(lib!.title)}</span><b class="eq"><i></i><i></i><i></i></b>` : '';
  }

  // ---------------------------------------------------------------------------------------------- home screen
  private homeScreen() {
    const wp = this.d.set.wallImg ? this.photo(this.d.set.wallImg) : undefined, w = wp ? `url(${wp.url}) center/cover` : WALLS[this.d.set.wall] ?? WALLS[0];
    const icon = (a: (typeof APPS)[number], dock = false) => {
      const n = a.id === 'messages' ? Object.values(this.d.unread).reduce((s, v) => s + v, 0) : a.id === 'phone' ? this.d.recents.filter(r => r.dir === 'missed' && r.at > (this.d.unread['__calls'] ?? 0)).length : 0;
      return `<button class="ap" data-f data-fid="app-${a.id}" data-app="${a.id}"><span class="ic ${a.id === 'clock' ? 'clockic' : ''}" style="background:${a.bg}">${a.id === 'clock' ? '<i class="ch"></i><i class="cm"></i><i class="cs"></i>' : a.svg}${n ? `<em>${n}</em>` : ''}</span>${dock ? '' : `<small>${a.name}</small>`}</button>`;
    };
    const grid = APPS.filter(a => !DOCK.includes(a.id));
    this.appEl.innerHTML = `<div class="hs" style="background:${w}">
      <div class="wid"><div class="wg weather" data-f data-fid="w-weather" data-app="weather"></div><div class="wg photos" data-f data-fid="w-photos" data-app="photos"></div></div>
      <div class="grid">${grid.map(a => icon(a)).join('')}</div>
      <div class="dock">${DOCK.map(id => icon(APPS.find(a => a.id === id)!, true)).join('')}</div></div>`;
    this.appEl.querySelectorAll<HTMLElement>('[data-app]').forEach(b => b.addEventListener('click', () => { this.sound('tap'); this.openApp(b.dataset.app as AppId); }));
    this.homeWidgets(); this.homeClock();
  }
  private homeWidgets() {
    const wv = this.appEl.querySelector<HTMLElement>('.wg.weather'), ph = this.appEl.querySelector<HTMLElement>('.wg.photos');
    if (wv) {
      const w = weather(), k = kindOf(w);
      wv.innerHTML = `<small>Cairo</small><b>${w.ok ? Math.round(w.temp) + '°' : '--°'}</b><span>${KIND_ICON[k]} ${w.ok ? KIND_TEXT[k] : 'no weather data'}</span><small>${cairoClock()}</small>`;
    }
    if (ph) { const p = this.photos[0]; ph.innerHTML = p ? `<img src="${p.url}" alt=""><small>${esc(p.where)}</small>` : '<span>📷</span><small>No photos yet. Open the Camera.</small>'; }
  }
  private homeClock() {
    const t = cairoClock(), [h, m] = t.split(':').map(Number), s = new Date().getSeconds();
    const ic = this.appEl.querySelector<HTMLElement>('.clockic'); if (!ic) return;
    ic.style.setProperty('--h', `${(h % 12) * 30 + m * 0.5}deg`); ic.style.setProperty('--m', `${m * 6}deg`); ic.style.setProperty('--s', `${s * 6}deg`);
  }

  // ============================================================================================== PHONE APP
  phoneApp(tab: 'fav' | 'recents' | 'contacts' | 'keypad', typed = '') {
    const tabs = this.tabs([['fav', 'Favorites', '★'], ['recents', 'Recents', '🕘'], ['contacts', 'Contacts', '👤'], ['keypad', 'Keypad', '⌗']], tab);
    if (tab === 'fav') {
      const favs = this.d.favs.map(id => this.contact(id)).filter((c): c is Contact => !!c);
      this.page('Favorites', favs.length ? `<div class="list">${favs.map(c => `<button class="row" data-f data-fid="fav-${c.id}" data-call="${c.id}">${this.avatar(c)}<span><b>${esc(c.name)}</b><small>mobile</small></span><i class="ri">📞</i></button>`).join('')}</div>` : '<p class="empty">No favorites yet. Open a contact and tap ☆.</p>', { tabs, noBack: true });
    } else if (tab === 'recents') {
      this.d.unread['__calls'] = Date.now(); this.save();
      const r = this.d.recents.slice(0, 60);
      this.page('Recents', r.length ? `<div class="list">${r.map((x, i) => `<button class="row ${x.dir === 'missed' ? 'missed' : ''}" data-f data-fid="rc-${i}" data-num="${esc(x.num)}"><span class="cdir">${x.dir === 'out' ? '↗' : x.dir === 'in' ? '↙' : '✕'}</span><span><b>${esc(x.name)}</b><small>${x.dir === 'missed' ? 'Missed' : x.dir === 'out' ? 'Outgoing' : 'Incoming'}${x.dur ? ' · ' + Math.floor(x.dur / 60) + ':' + String(Math.floor(x.dur % 60)).padStart(2, '0') : ''}</small></span><small class="when">${ago(x.at)}</small></button>`).join('')}</div>` : '<p class="empty">No calls yet.</p>',
        { tabs, noBack: true, right: r.length ? '<button data-f data-fid="clr" data-clear>Clear</button>' : '' });
      this.on('[data-clear]', () => { this.d.recents = []; this.save(); this.swap(() => this.phoneApp('recents')); });
    } else if (tab === 'contacts') {
      const all = this.allContacts(); let L = '';
      const html = all.map(c => { const h = c.name[0].toUpperCase(); const head = h !== L ? `<div class="lh">${esc(h)}</div>` : ''; L = h; return `${head}<button class="row" data-f data-fid="ct-${c.id}" data-open="${c.id}">${this.avatar(c, 2.2)}<span><b>${esc(c.name)}</b></span></button>`; }).join('');
      this.page('Contacts', `<div class="list">${html}</div>`, { tabs, noBack: true, right: '<button data-f data-fid="add" data-add>＋</button>' });
      this.on('[data-open]', el => this.go(() => this.contactCard(el.dataset.open!)));
      this.on('[data-add]', () => this.go(() => this.newContact('')));
    } else {
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'], sub: Record<string, string> = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ', 0: '+' };
      const known = typed ? this.byNumber(typed) : undefined;
      this.page('', `<div class="kp"><div class="kpnum">${esc(typed) || '&nbsp;'}</div><div class="kpwho">${known ? esc(known.name) : typed.length >= 3 ? '<button data-f data-fid="addnum" data-addnum>Add Number</button>' : '&nbsp;'}</div>
        <div class="kpgrid">${keys.map(k => `<button data-f data-fid="k${k}" data-k="${k}"><b>${k}</b><small>${sub[k] ?? '&nbsp;'}</small></button>`).join('')}</div>
        <div class="kpbot"><span></span><button class="kpcall" data-f data-fid="kcall" data-kcall>${SVG.phone}</button>${typed ? '<button class="kpdel" data-f data-fid="kdel" data-kdel>⌫</button>' : '<span></span>'}</div></div>`, { tabs, noBack: true, cls: 'kpg' });
      const press = (k: string) => { this.A.tone(null, 697 + '123456789*0#'.indexOf(k) * 37, 0.09, 0.04, 'sine'); if (typed.length < 16) this.swap(() => this.phoneApp('keypad', typed + k)); };
      this.on('[data-k]', el => press(el.dataset.k!));
      this.on('[data-kdel]', () => this.swap(() => this.phoneApp('keypad', typed.slice(0, -1))));
      this.on('[data-kcall]', () => { if (!typed) { const last = this.d.recents.find(r => r.dir === 'out'); if (last) this.swap(() => this.phoneApp('keypad', last.num)); return; } this.dial(typed); });
      this.on('[data-addnum]', () => this.go(() => this.newContact(typed)));
      this.keyHook = e => {
        if (/^(Digit|Numpad)[0-9]$/.test(e.code)) { press(e.code.slice(-1)); return true; }
        if (e.code === 'Backspace' && typed) { this.swap(() => this.phoneApp('keypad', typed.slice(0, -1))); return true; }
        if ((e.code === 'Enter' || e.code === 'NumpadEnter') && typed && this.focusEl?.dataset.fid?.startsWith('k') !== true) { this.dial(typed); return true; }
        return false;
      };
    }
    this.on('[data-tab]', el => this.swap(() => this.phoneApp(el.dataset.tab as 'fav')));
    this.on('[data-call]', el => this.startCall(this.contact(el.dataset.call!)!));
    this.on('[data-num]', el => this.dial(el.dataset.num!));
  }
  private byNumber(n: string) { const d = digits(n); return d.length >= 3 ? this.allContacts().find(c => digits(c.num) === d) : undefined; }
  contactCard(id: string) {
    const c = this.contact(id); if (!c) { this.back(); return; }
    const fav = this.d.favs.includes(id);
    this.page('', `<div class="card">${this.avatar(c, 5.5)}<h2>${esc(c.name)}</h2><p class="sub">${c.kind === 'shop' ? 'business' : c.kind === 'custom' ? 'contact' : 'mobile'} · ${esc(c.num)}</p>
      <div class="acts"><button data-f data-fid="cm" data-m>${SVG.msg}<small>message</small></button><button data-f data-fid="cc" data-c>${SVG.phone}<small>call</small></button><button data-f data-fid="cf" data-fav><b>${fav ? '★' : '☆'}</b><small>${fav ? 'favorite' : 'add favorite'}</small></button></div>
      ${c.kind === 'custom' ? '<button class="danger" data-f data-fid="cdel" data-del>Delete Contact</button>' : ''}</div>`);
    this.on('[data-m]', () => this.go(() => this.thread(id)));
    this.on('[data-c]', () => this.startCall(c));
    this.on('[data-fav]', () => { this.d.favs = fav ? this.d.favs.filter(x => x !== id) : [...this.d.favs, id]; this.save(); this.refresh(); });
    this.on('[data-del]', el => { if (el.dataset.sure) { this.d.custom = this.d.custom.filter(x => x.id !== id); this.d.favs = this.d.favs.filter(x => x !== id); this.save(); this.back(); } else { el.dataset.sure = '1'; el.textContent = 'Tap again to delete'; } });
  }
  private newContact(num: string) {
    this.page('New Contact', `<div class="form"><label>Name<input class="nm" maxlength="30" placeholder="First and last name"></label><label>Phone<input class="nu" maxlength="16" inputmode="tel" value="${esc(num)}" placeholder="010 0000 0000"></label><p class="err"></p><button class="pri" data-f data-fid="save" data-save>Save</button></div>`);
    const nm = this.appEl.querySelector<HTMLInputElement>('.nm')!, nu = this.appEl.querySelector<HTMLInputElement>('.nu')!, err = this.appEl.querySelector<HTMLElement>('.err')!;
    const save = () => {
      const n = nm.value.trim(), d = digits(nu.value);
      if (!n) { err.textContent = 'Add a name.'; nm.focus(); return; } if (d.length < 3) { err.textContent = 'Add a number (at least 3 digits).'; nu.focus(); return; }
      const colors = ['#0ea5e9', '#a855f7', '#f97316', '#14b8a6', '#eab308', '#ef4444'];
      const c: Contact = { id: 'c' + Date.now().toString(36), name: n, num: nu.value.trim(), emoji: '', color: pick(colors), voice: 'caller ' + d, pitch: 1, kind: 'custom' };
      this.d.custom.push(c); this.save(); this.stack.pop(); this.go(() => this.contactCard(c.id));
    };
    this.on('[data-save]', save); this.enter('.nm', () => nu.focus()); this.enter('.nu', save);
    setTimeout(() => nm.focus(), 50);
  }

  // ---------------------------------------------------------------------------------------------- calls
  dial(raw: string) {
    const d = digits(raw);
    const c = this.byNumber(raw);
    if (c) { this.startCall(c); return; }
    if (d.length < 3 || (d.length > 3 && d.length < 8)) { this.notify('Phone', 'That number is too short to call.', () => {}, 'phone'); return; }
    this.startCall(null, raw.trim());
  }
  startCall(c: Contact | null, num = c?.num ?? '') {
    if (this.call && this.call.phase !== 'ended') { this.callScreen(); return; }
    const d = digits(num);
    this.call = { name: c?.name ?? num, num, c, voice: c?.voice ?? 'caller ' + d, pitch: c?.pitch ?? (parseInt(d.slice(-2) || '0', 10) % 2 ? 1.3 : 0.9), dir: 'out',
      phase: 'dial', t: 0, talkAt: 0, log: [], opts: [], busy: false, muted: false, speaker: false, answerIn: 2.5 + Math.random() * 3.5, outcome: () => this.outgoing(c, d), ringIv: 0 };
    this.ringback(true);
    this.callScreen();
  }
  private ringback(on: boolean) {
    const c = this.call; if (!c) return;
    clearInterval(c.ringIv); c.ringIv = 0;
    if (on) { const r = () => this.A.tone(null, 425, 1.0, 0.035, 'sine'); r(); c.ringIv = window.setInterval(r, 3000); } // the Egyptian ringback: 425 Hz, a second on, two off
  }
  private dur(c: CallState) { const s = c.phase === 'talk' || c.phase === 'ended' ? Math.max(0, Math.floor((c.phase === 'ended' ? c.t : c.t) - c.talkAt)) : 0; return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  private callTick(dt: number) {
    const c = this.call!; c.t += dt;
    if (c.phase === 'dial' && c.t > c.answerIn) {
      this.ringback(false);
      const n = c.outcome();
      if (!n) { c.log.push({ who: 'sys', text: 'No answer.' }); this.endCall(false); return; }
      c.phase = 'talk'; c.talkAt = c.t; this.run(n); this.repaintCall();
    }
    if (c.phase === 'ring' && c.t > 16) { // you didn't pick up
      this.ringStop(); this.dropCallNote(); this.log({ name: c.name, num: c.num, cid: c.c?.id, dir: 'missed', at: Date.now(), dur: 0 }); this.call = null; this.paintIsland();
      if (this.open && this.appEl.querySelector('.cl')) this.back();
      c.hooks?.missed?.(); this.autoAway(c);
      this.notify(c.name, 'Missed call', () => { this.openApp('phone'); this.swap(() => this.phoneApp('recents')); }, 'phone');
      if (this.open && this.app === 'phone') this.refresh(); else if (this.open && !this.app) this.refresh();
    }
    if (c.phase === 'talk') { const el = this.appEl.querySelector('.cltime'); if (el) el.textContent = this.dur(c); }
  }
  private ringStop() { const c = this.call; if (c) { clearInterval(c.ringIv); clearTimeout(c.ringIv); c.ringIv = 0; } if (this.toneEl?.loop) this.stopTone(); }
  /** They talk: lines one after another, then your choices. */
  private run(n: Node) {
    const c = this.call; if (!c || c.phase !== 'talk') return;
    c.busy = true; c.opts = []; this.repaintCall();
    if (n.sys) c.log.push({ who: 'sys', text: n.sys });
    let wait = 350;
    for (const line of n.say) {
      setTimeout(() => {
        if (this.call !== c || c.phase !== 'talk') return;
        c.log.push({ who: 'them', text: line }); this.repaintCall();
        speak(line, { who: c.voice, pitch: c.pitch, rate: 1.05, volume: (c.speaker ? 1 : 0.8) * this.d.set.voice });
      }, wait);
      wait += 900 + line.length * 62;
    }
    setTimeout(() => {
      if (this.call !== c || c.phase !== 'talk') return;
      c.busy = false; n.act?.();
      if (n.opts?.length) { c.opts = n.opts; this.repaintCall(); } else setTimeout(() => { if (this.call === c && c.phase === 'talk') this.endCall(true); }, 900);
    }, wait);
  }
  private choose(o: Opt) { const c = this.call; if (!c || c.busy) return; c.log.push({ who: 'me', text: o.label }); c.opts = []; this.repaintCall(); setTimeout(() => this.run(o.to()), 500); }
  endCall(byThem = false) {
    const c = this.call; if (!c) return;
    this.ringStop(); this.dropCallNote();
    const wasTalk = c.phase === 'talk';
    if (c.phase === 'ring') { this.log({ name: c.name, num: c.num, cid: c.c?.id, dir: 'missed', at: Date.now(), dur: 0 }); }
    else this.log({ name: c.name, num: c.num, cid: c.c?.id, dir: c.dir, at: Date.now(), dur: wasTalk ? c.t - c.talkAt : 0 });
    c.phase = 'ended'; c.opts = []; c.log.push({ who: 'sys', text: byThem ? 'Call ended.' : 'You hung up.' }); this.sound('end');
    this.repaintCall();
    const after = c.after;
    setTimeout(() => { if (this.call === c) { this.call = null; this.paintIsland(); if (this.open && this.stack.length && this.appEl.querySelector('.cl')) this.back(); } after?.(); c.hooks?.after?.(); this.autoAway(c); }, 1400);
  }
  private log(r: Call) { this.d.recents.unshift(r); if (this.d.recents.length > 80) this.d.recents.length = 80; this.save(); }
  callScreen() {
    if (!this.call) return;
    if (this.appEl.querySelector('.cl')) { this.repaintCall(); return; }
    this.go(() => this.callView());
  }
  private repaintCall() { if (this.appEl.querySelector('.cl')) this.paint(() => this.callView(), true); this.paintIsland(); }
  private callView() {
    const c = this.call; if (!c) { this.appEl.innerHTML = '<div class="cl"><p class="empty">Call ended.</p></div>'; return; }
    const state = c.phase === 'dial' ? 'calling…' : c.phase === 'ring' ? 'incoming call' : c.phase === 'ended' ? 'call ended' : '';
    const logH = c.log.slice(-8).map(l => `<p class="${l.who}">${l.who === 'me' ? 'Me: ' : ''}${esc(l.text)}</p>`).join('');
    const opts = c.phase === 'talk' && !c.busy && c.opts.length ? `<div class="clopts">${c.opts.map((o, i) => `<button data-f data-fid="o${i}" data-o="${i}"><kbd>${i + 1}</kbd>${esc(o.label)}</button>`).join('')}</div>` : c.phase === 'talk' && c.busy ? '<div class="clopts"><span class="typing"><i></i><i></i><i></i></span></div>' : '';
    const btns = c.phase === 'ring'
      ? `<div class="clring"><button class="decl" data-f data-fid="decl" data-decl>${SVG.phone}<small>Decline</small></button><button class="acc" data-f data-fid="acc" data-acc>${SVG.phone}<small>Accept</small></button></div>`
      : `<div class="clbtns"><button data-f data-fid="mute" data-mute class="${c.muted ? 'on' : ''}"><b>${c.muted ? '🔇' : '🎤'}</b><small>${c.muted ? 'muted' : 'mute'}</small></button><button data-f data-fid="spk" data-spk class="${c.speaker ? 'on' : ''}"><b>🔊</b><small>speaker</small></button><button data-f data-fid="khome" data-khome><b>⌂</b><small>home</small></button></div>
         ${c.phase !== 'ended' ? `<button class="clend" data-f data-fid="end" data-end>${SVG.phone}</button>` : ''}`;
    this.appEl.innerHTML = `<div class="cl"><div class="clhead">${this.avatar(c.c ?? undefined, 4.5)}<h2>${esc(c.name)}</h2><p class="cltime">${state || this.dur(c)}</p></div><div class="cllog">${logH}</div>${opts}${btns}</div>`;
    this.on('[data-o]', el => this.choose(c.opts[+el.dataset.o!]));
    this.on('[data-end]', () => this.endCall(false));
    this.on('[data-mute]', () => { c.muted = !c.muted; this.repaintCall(); });
    this.on('[data-spk]', () => { c.speaker = !c.speaker; this.repaintCall(); });
    this.on('[data-khome]', () => this.home());
    this.on('[data-acc]', () => this.answer());
    this.on('[data-decl]', () => this.decline());
    this.keyHook = e => { const n = parseInt(e.key, 10); if (n >= 1 && n <= c.opts.length && !c.busy && c.phase === 'talk') { this.choose(c.opts[n - 1]); return true; } return false; };
    const lg = this.appEl.querySelector('.cllog'); if (lg) lg.scrollTop = lg.scrollHeight;
  }
  private answer() { const c = this.call; if (!c || c.phase !== 'ring') return; this.ringStop(); this.dropCallNote(); c.phase = 'talk'; c.talkAt = c.t; c.hooks?.answered?.(); const n = c.outcome(); this.repaintCall(); if (n) this.run(n); else this.endCall(true); }

  /** What happens when you call someone. */
  private outgoing(c: Contact | null, d: string): Node | null {
    const unreachable = (): Node => ({ say: ['The number you are calling cannot be reached at the moment. Please try again later.'], sys: 'Recorded message' });
    if (c && !this.alive(c.id)) { if (this.call) { this.call.voice = 'announcer'; } return unreachable(); }
    if (!c) {
      if (['122', '123', '180', '128', '112', '911'].includes(d)) { if (this.call) { this.call.voice = 'emergency operator'; this.call.pitch = 1.25; } return this.emergency(); }
      let h = 0; for (const ch of d) h = (h * 31 + ch.charCodeAt(0)) % 9973;
      const k = h % 5;
      if (k === 0) { if (this.call) this.call.voice = 'announcer'; return { say: ['The number you have dialled is not in service. Please check the number and try again.'], sys: 'Recorded message' }; }
      if (k === 1) return null; // nobody picks up
      if (k === 2) return { say: ['Hello? ...Who is this?'], opts: [{ label: 'Is this Ahmed?', to: () => ({ say: ['Ahmed? No. There\'s no Ahmed here. Wrong number.'] }) }, { label: 'Sorry, wrong number', to: () => ({ say: ['No problem. Good night.'] }) }] };
      if (k === 3) return { say: ['Aywa? Hello?'], opts: [{ label: 'Who is this?', to: () => ({ say: ['YOU called ME, my friend. ...Who are YOU?'], opts: [{ label: 'Sorry, wrong number', to: () => ({ say: ['It\'s okay. Take care.'] }) }, { label: 'Just saying hi', to: () => ({ say: ['Hi. ...Okay. Have a nice night, stranger.'] }) }] }) }, { label: 'Sorry, wrong number', to: () => ({ say: ['Okay, okay. Bye.'] }) }] };
      return { say: ['Hello, you have reached my voicemail. Leave a message after the tone.'], sys: 'Voicemail', act: () => this.A.tone(null, 1000, 0.5, 0.05, 'sine') };
    }
    return this.script(c.id, false);
  }
  private emergency(): Node {
    return { say: ['Emergency services. What is your emergency?'], opts: [
      { label: 'Sorry, I dialled by mistake', to: () => ({ say: ['Okay. Please keep this line free for real emergencies. Goodbye.'] }) },
      { label: 'No emergency, just testing my phone', to: () => ({ say: ['This number is only for real emergencies. Please do not call it to test. Goodbye.'] }) },
    ] };
  }
  /** The people you know. incoming = they called you. */
  private script(id: string, incoming: boolean): Node {
    const w = this.where(), bye = (line: string): Opt[] => [{ label: 'Okay, bye', to: () => ({ say: [line] }) }];
    const o = this.g.outing;
    const startOuting = (fn: () => void) => () => { if (this.call) this.call.after = () => { if (!o || o.active) return; this.hide(); setTimeout(fn, 300); }; };
    switch (id) {
      case 'mom': {
        if (w.momHere) return { say: ['I am RIGHT HERE. Next to you. Why are you calling me?!', 'Put the phone down and talk to my face.'] };
        if (!w.out) return { say: ['Why are you calling me? I am in the other room!', 'What? What do you want?'], opts: [
          { label: 'Let\'s all go out tonight', to: () => ({ say: ['Out? Now? ...Okay, okay. Where do you want to go?'], opts: ([['club', 'The scooter club'], ['mcd', 'McDonald\'s drive-thru'], ['seoudi', 'Seoudi Market'], ['sizzler', 'Sizzler'], ['gym', 'The gym']] as const).map(([d, l]) => ({ label: l, to: () => ({ say: [d === 'sizzler' ? 'Sizzler! Okay. Everybody wear something nice. I am getting the keys.' : d === 'gym' ? 'The gym, at this hour? Fine, Omar trains, we watch. Shoes on.' : d === 'seoudi' ? 'Seoudi, good, I need eggs anyway. Everybody to the door.' : d === 'mcd' ? 'McDonald\'s again? Drive-thru only, I am in my house clothes. Shoes on!' : 'The scooter club? Okay. Everybody to the door, now.'], act: startOuting(() => o?.begin(d)) }) })) }) },
          { label: 'What\'s for dinner?', to: () => ({ say: [pick(['Molokhia. Again. And you will say thank you.', 'There is rice and chicken in the fridge. Warm it in the microwave, not the oven!'])], opts: bye('Okay. And close the fridge properly.') }) },
          { label: 'Can I take the car later?', to: () => ({ say: ['The car? ...Drive slowly. Both hands on the wheel. If you scratch it, you are paying.'], opts: bye('And bring it back with petrol!') }) },
          { label: 'I love you, Mom', to: () => ({ say: ['...Are you okay? Did you break something?', 'I love you too, habibi.'] }) },
        ] };
        if (w.at === 'gym') return { say: ['Are you at that gym again? At this hour?'], opts: [{ label: 'One more set, Mom', to: () => ({ say: ['One more set, one more set. That is what you said last time, and you came back at six.'] }) }, { label: 'The bros say hi', to: () => ({ say: ['Hi to the boys. Tell them to eat something, they are all bones.'] }) }] };
        if (w.at === 'seoudi') return { say: ['Are you at Seoudi? Without me?! ...Okay. Since you are there.'], opts: [{ label: 'Do you need anything?', to: () => ({ say: ['Eggs, the thirty tray. White cheese, the salty one. Warm bread. And dish soap.'] }) }, { label: 'Just checking in', to: () => ({ say: ['Check the dates on the milk. Love you.'] }) }] };
        return { say: [pick(['Where ARE you? My car is not outside!', 'Finally you call! Are you okay?', 'Are you driving? Put your seatbelt on.'])], opts: [
          { label: 'I\'m fine, just out with the car', to: () => ({ say: ['Drive slowly. And come home before it gets too late.'] }) },
          { label: 'Do you need anything from outside?', to: () => ({ say: ['Bread. Milk. And YOU, home.'] }) },
          { label: 'Getting McDonald\'s', to: () => ({ say: ['Again? Bring me fries. Large. Don\'t tell your father.'] }) },
        ] };
      }
      case 'dad': {
        if (w.dadHere) return { say: ['I can see you. I am sitting right here. What is this, a test?'] };
        if (!w.out) return { say: ['Who is this? ...You are calling me from inside the house?'], opts: [
          { label: 'Can I have some money?', to: () => ({ say: ['Money? Ask your mother.', 'And turn off the lights in your room.'] }) },
          { label: 'Who\'s playing tonight?', to: () => ({ say: ['Al Ahly. Nine o\'clock. Don\'t talk to me during the match.'] }) },
          { label: 'Can you lower the TV?', to: () => ({ say: ['It is NOT loud. ...Fine. A little.'] }) },
        ] };
        return { say: ['Where are you this late?'], opts: [{ label: 'Out with the car', to: () => ({ say: ['With your mother\'s car. Check the oil. And the tyres.'] }) }, { label: 'At the gym', to: () => ({ say: ['Good. Straight back. Don\'t round your back on the deadlift.'] }) }] };
      }
      case 'omar': {
        if (w.omarHere) return { say: ['Bro. I am literally next to you.'] };
        const gym: Opt = { label: 'Gym? Right now?', to: () => ({ say: ['Say less. Grab your mom\'s car keys. I\'m at the door in two minutes.'], act: () => this.arrange('omar', 'gym') }) };
        if (w.out && w.solo) return { say: ['You went out WITHOUT me? Snake behaviour.', 'Bring me something back at least.'], opts: bye('Protein. Bring protein.') };
        return { say: [incoming ? 'Yo! You up? Gym or what?' : pick(['Yo, what\'s up?', 'Bro. Talk.', 'Yeah bro?'])], opts: [
          ...(w.out ? [] : [gym]),
          ...(w.out ? [] : [{ label: 'Wanna get food? I\'ll drive', to: (): Node => ({ say: ['Bulk season. Where?'], opts: [
            { label: 'Sizzler', to: () => ({ say: ['Steak. Yes. Shoes on, I\'m at the door.'], act: () => this.arrange('omar', 'sizzler') }) },
            { label: 'Seoudi Market', to: () => ({ say: ['Seoudi, I need chicken breast anyway. Let\'s go.'], act: () => this.arrange('omar', 'seoudi') }) },
            { label: 'Never mind', to: () => ({ say: ['You hyped me up for nothing. Bye.'] }) },
          ] }) }]),
          { label: 'Did you take my charger?', to: () => ({ say: ['...Which charger.', 'Okay yes. It\'s in my room. Don\'t come in.'] }) },
          { label: 'Nothing, bye', to: () => ({ say: ['Weird. Okay. Bye bro.'] }) },
        ] };
      }
      case 'karma': {
        if (w.karmaHere) return { say: ['I can SEE you! Why are you calling my iPad? Weirdo!'] };
        return { say: [incoming ? pick(['Hiiii! It\'s me, Karma! I\'m on Mama\'s iPad. Guess what? I drew a unicorn!', 'Hello? It\'s Karma! When are you coming back? I\'m bored!']) : 'Hello? Who is this? ...It\'s YOU! Why are you calling my iPad?!'], opts: [
          { label: 'Want a Happy Meal?', to: () => ({ say: ['YES! With the blue toy! ...Wait, are you serious? MOOOM!'] }) },
          { label: 'Give me back my charger', to: () => ({ say: ['It\'s MY charger now. You never use it. Bye!'] }) },
          { label: 'Go to sleep, it\'s late', to: () => ({ say: ['You are not my boss! ...Five more minutes.'] }) },
        ] };
      }
      case 'maher': case 'youssef': case 'zad': case 'mohamed': {
        const name = this.contact(id)!.name.split(' ')[0];
        if (w.at === 'gym') return { say: ['Bro, turn around. I\'m on the bench behind you.', 'Hang up and come spot me.'] };
        const L: Record<string, [string, string, string]> = {
          maher: ['Yo. Leg day. You coming or are you scared?', 'Two twenty on the deadlift. Clean. Ask anyone.', 'Bet. Nine o\'clock. Don\'t be late like last time.'],
          youssef: ['Bro I just finished chest, I\'m dead.', 'One forty bench. With a pause. I\'m serious.', 'Tomorrow? Yeah. Text me, I\'ll forget.'],
          zad: ['Habibi! I\'m cutting for the wedding, don\'t talk to me about food.', 'PR? I don\'t do PRs, I do aesthetics.', 'If I\'m not at the wedding, I\'m at the gym. Fine.'],
          mohamed: ['Salam bro. What\'s up?', 'One eighty squat. Belt, no straps.', 'Bet. I\'ll bring the pre-workout.'],
        };
        const l = L[id];
        const meetGym: Opt = { label: incoming ? 'I\'m coming. See you at APEX' : 'Meet me at APEX gym?', to: () => ({ say: [pick(['Bet. I\'m already warming up. Don\'t be late.', 'Say less. Squat rack, twenty minutes.', 'Pull up. I\'ll save you a bench.'])], act: () => this.arrange(id, 'gym') }) };
        const meetSiz: Opt = { label: incoming ? 'Sizzler instead?' : 'Sizzler tonight?', to: () => ({ say: [pick(['Steak? I\'m in. I\'ll get the boys, we\'ll grab a table.', 'Sizzler, yes. Bulk season. I\'m on my way.'])], act: () => this.arrange(id, 'sizzler') }) };
        return { say: [incoming ? pick(['Yo! You coming to APEX tonight or what?', 'Bro, where are you? The boys are at APEX.', 'Yo, we\'re getting Sizzler after the session. You in?']) : l[0]], opts: [
          meetGym, meetSiz,
          { label: 'What\'s your PR?', to: () => ({ say: [l[1]], opts: bye(`Later bro. ${name} out.`) }) },
          { label: incoming ? 'Not tonight, bro' : 'Just checking on you', to: () => ({ say: [incoming ? 'Weak. Tomorrow then, no excuses.' : 'Love you too bro. Now go eat.'] }) },
        ] };
      }
      case 'talabat': case 'seeds': {
        const t = id === 'talabat', menu = t ? [['Koshary, large', 85], ['Chicken shawarma meal', 140], ['Burger meal', 185]] as const : [['Molten Nutella keto cake', 160], ['Keto brownies box', 210], ['Protein pancakes', 175]] as const;
        return { say: [t ? 'talabat, good evening! What would you like to order?' : 'Hello, 4 Seeds! What can I get you tonight?'], opts: [
          ...menu.map(([item, price]) => ({ label: `${item} · ${price} EGP`, to: (): Node => {
            const ok = this.g.people?.order(t ? 'talabat' : '4 Seeds', 40) ?? false;
            if (!ok) return { say: ['I\'m sorry, there are no riders near you right now. Please try again later.'] };
            const now = Date.now(); (this.d.threads[id] ??= []).push({ from: id, text: `Order confirmed: ${item}, ${price} EGP. Your rider is on the way 🛵`, at: now }); this.d.unread[id] = (this.d.unread[id] ?? 0) + 1; this.save();
            return { say: [`One ${item.toLowerCase()}, ${price} pounds. The rider is on the way to your home, a few minutes.`, w.out ? 'He will ring the bell at your home address.' : 'He will ring the bell when he arrives.'] };
          } })),
          { label: 'Never mind', to: () => ({ say: ['No problem. Have a nice night!'] }) },
        ] };
      }
      case 'seoudi': return { say: ['Seoudi Market, good evening. How can I help you?'], opts: [
        { label: 'Are you open now?', to: () => ({ say: ['Yes, we are open late tonight, and the hot food counter is open too.'], opts: bye('Thank you for calling Seoudi.') }) },
        { label: 'Do you have molokhia today?', to: () => ({ say: ['Fresh molokhia, yes. And grilled chicken, and stuffed vine leaves.'] }) },
        { label: 'Do you deliver?', to: () => ({ say: ['Yes, through our app, usually within the hour.'] }) },
      ] };
      case 'sizzler': return { say: ['Sizzler, good evening! Would you like to book a table?'], opts: [
        ...[2, 4, 6].map(n => ({ label: `A table for ${n}`, to: () => ({ say: [`Done. A table for ${n}, under your name. See you soon!`] }) })),
        { label: 'What\'s the steak of the day?', to: () => ({ say: ['Ribeye, three hundred grams, with mushroom sauce and fries.'] }) },
      ] };
      case 'mcd': return { say: ['McDonald\'s, hello! For delivery please use the app. The drive-thru is open all night.'], opts: [
        { label: 'Which Happy Meal toy is it this week?', to: () => ({ say: ['Little cars this week. Blue, red or green, it\'s a surprise.'] }) },
        { label: 'Okay, thanks', to: () => ({ say: ['You\'re welcome. Have a good night!'] }) },
      ] };
      default: {
        const c = this.contact(id);
        return { say: ['Hello? ...Who is this?'], opts: [{ label: `It's me, ${c ? 'from your contacts' : 'a friend'}`, to: () => ({ say: ['Oh! Hi! Sorry, new phone, I lost all my numbers. Talk later?'] }) }, { label: 'Sorry, wrong number', to: () => ({ say: ['Okay, no problem. Bye.'] }) }] };
      }
    }
  }
  /** Somebody calls you now and then (not in Do Not Disturb). */
  private incomingCall() {
    if (this.call || this.d.set.dnd || this.g.ui.choosing) return;
    const w = this.where();
    const who = [...BROS.filter(b => b !== 'omar' || (this.alive('omar') && !w.omarHere)), ...(this.alive('karma') && !w.karmaHere ? ['karma'] : [])];
    const id = pick(who);
    this.ringIn(this.contact(id)!, () => this.script(id, true));
  }
  /** Someone calls you: the phone jumps up by itself, ringing, on the incoming-call screen (Accept / Decline).
   *  If it can't come up right now (a menu is open), the ringing card shows in the corner instead. */
  ringIn(c: Contact, outcome: () => Node | null, hooks?: CallHooks) {
    if (this.call) return false;
    const call: CallState = { name: c.name, num: c.num, c, voice: c.voice, pitch: c.pitch, dir: 'in', phase: 'ring', t: 0, talkAt: 0, log: [], opts: [], busy: false, muted: false, speaker: false, answerIn: 0, outcome, ringIv: 0, hooks };
    this.call = call;
    this.ringFor(call);
    if (!this.open && this.canOpen()) { call.auto = true; this.show(); }
    if (this.open) this.callScreen(); else this.ringCard();
    this.paintIsland();
    return true;
  }

  // ============================================================================================== MESSAGES
  private threadIds() {
    const ids = Object.keys(this.d.threads).filter(k => this.d.threads[k].length);
    return ids.sort((a, b) => (this.d.threads[b].at(-1)?.at ?? 0) - (this.d.threads[a].at(-1)?.at ?? 0));
  }
  threadName(id: string) { return id === GROUP ? 'Gym Bros 💪' : this.contact(id)?.name ?? id; }
  private threadList() {
    const ids = this.threadIds();
    const row = (id: string) => { const m = this.d.threads[id].at(-1)!; const u = this.d.unread[id] ?? 0; const who = id === GROUP && m.from !== ME ? (this.contact(m.from)?.name.split(' ')[0] ?? '') + ': ' : '';
      return `<button class="row th ${u ? 'unread' : ''}" data-f data-fid="th-${id}" data-th="${id}">${u ? '<i class="ud"></i>' : '<i class="ud off"></i>'}${id === GROUP ? '<span class="av grp" style="--s:2.6em">💪</span>' : this.avatar(this.contact(id))}<span><b>${esc(this.threadName(id))}</b><small>${esc(who + (m.text ?? '📷 Photo'))}</small></span><small class="when">${ago(m.at)}</small></button>`; };
    this.page('Messages', `<div class="list">${ids.map(row).join('')}</div>`, { noBack: true, right: '<button data-f data-fid="new" data-new title="New message">✎</button>' });
    this.on('[data-th]', el => this.go(() => this.thread(el.dataset.th!)));
    this.on('[data-new]', () => this.go(() => this.pickRecipient()));
  }
  private pickRecipient() {
    const list = [GROUP, ...this.allContacts().map(c => c.id)];
    this.page('New Message', `<div class="list">${list.map(id => `<button class="row" data-f data-fid="to-${id}" data-to="${id}">${id === GROUP ? '<span class="av grp" style="--s:2.2em">💪</span>' : this.avatar(this.contact(id), 2.2)}<span><b>${esc(this.threadName(id))}</b></span></button>`).join('')}</div>`);
    this.on('[data-to]', el => { this.stack.pop(); this.go(() => this.thread(el.dataset.to!)); });
  }
  thread(id: string) {
    const msgs = this.d.threads[id] ?? [];
    if (this.d.unread[id]) { delete this.d.unread[id]; this.save(); }
    let lastDay = '';
    const bub = (m: Msg, i: number) => {
      const day = new Date(m.at).toDateString(), head = day !== lastDay ? `<div class="mday">${day === new Date().toDateString() ? 'Today' : day.slice(0, 10)} ${hhmm(m.at)}</div>` : ''; lastDay = day;
      const from = m.from === ME ? 'me' : 'them', who = id === GROUP && m.from !== ME && msgs[i - 1]?.from !== m.from ? `<small class="mwho">${esc(this.contact(m.from)?.name ?? m.from)}</small>` : '';
      const img = m.img ? (m.img.startsWith('data:') ? m.img : this.photo(m.img)?.url) : undefined;
      return `${head}${who}<div class="mb ${from}">${img ? `<img src="${img}" alt="">` : ''}${m.text ? esc(m.text) : ''}</div>`;
    };
    const chips = this.suggestions(id);
    this.page(esc(this.threadName(id)), `<div class="msgs">${msgs.map(bub).join('')}<div class="mtyping hidden"><span class="typing"><i></i><i></i><i></i></span></div></div>`,
      { cls: 'thread', right: id === GROUP || this.contact(id)?.kind === 'shop' ? '' : `<button data-f data-fid="tcall" data-tcall>${SVG.phone}</button>` });
    const pg = this.appEl.querySelector('.pg')!;
    pg.insertAdjacentHTML('beforeend', `<div class="mchips">${chips.map((s, i) => `<button data-f data-fid="chip${i}" data-chip="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <div class="mbar"><button data-f data-fid="mph" data-mph title="Send a photo">📷</button><input class="min" maxlength="300" placeholder="Message"><button class="msend" data-f data-fid="msend" data-msend>↑</button></div>`);
    const input = this.appEl.querySelector<HTMLInputElement>('.min')!;
    const send = (text: string, img?: string) => { if (!text.trim() && !img) return; this.sendMsg(id, text.trim(), img); };
    this.on('[data-msend]', () => send(input.value));
    this.enter('.min', v => send(v));
    this.on('[data-chip]', el => send(el.dataset.chip!));
    this.on('[data-tcall]', () => { const c = this.contact(id); if (c) this.startCall(c); });
    this.on('[data-mph]', () => this.go(() => this.photoPicker(p => { this.back(); setTimeout(() => send('', p.id), 50); })));
    const box = this.appEl.querySelector('.msgs')!; box.scrollTop = box.scrollHeight;
  }
  /** Choose one of your photos (to text it, post it…). */
  photoPicker(done: (p: Photo) => void) {
    this.page('Choose a Photo', this.photos.length ? `<div class="pgrid">${this.photos.map(p => `<button data-f data-fid="pp-${p.id}" data-pp="${p.id}"><img src="${p.url}" alt=""></button>`).join('')}</div>` : '<p class="empty">No photos yet. Take some with the Camera.</p>');
    this.on('[data-pp]', el => done(this.photo(el.dataset.pp!)!));
  }
  private suggestions(id: string) {
    if (id === GROUP) return ['gym tonight? 💪', 'who\'s spotting me', '😂😂'];
    const c = this.contact(id);
    if (id === 'mom') return ['On my way home', 'I ate, don\'t worry', 'Love you ❤️'];
    if (id === 'dad') return ['Can I take the car?', 'Who won the match?', '👍'];
    if (id === 'karma') return ['go to sleep', 'stop using my charger', '🦄'];
    if (c?.kind === 'shop') return ['Where is my order?', 'Thank you!'];
    return ['yo', 'gym?', 'wya'];
  }
  sendMsg(id: string, text: string, img?: string) {
    (this.d.threads[id] ??= []).push({ from: ME, text: text || undefined, img, at: Date.now() }); this.save(); this.sound('send');
    if (this.app === 'messages') this.refresh();
    const replies = this.replyFor(id, text, !!img);
    // people (not shops' automatic answers, not photos) read the chat and write back with the chat AI
    if (replies.length && !img && AI.usable && this.contact(id)?.kind !== 'shop') { void this.aiReplies(id, replies); return; }
    let t = 1200 + Math.random() * 1500;
    for (const [from, r] of replies) {
      const at = t;
      setTimeout(() => this.typingDots(id), Math.max(300, at - 1100));
      setTimeout(() => this.deliver(id, from, r), at);
      t += 1500 + r.length * 45 + Math.random() * 1500;
    }
  }
  private viewing(id: string) { return this.open && this.app === 'messages' && !!this.appEl.querySelector('.thread') && this.appEl.querySelector('.pnav b')?.textContent === this.threadName(id); }
  private typingDots(id: string) { if (!this.viewing(id)) return; const ty = this.appEl.querySelector('.mtyping'); if (ty) { ty.classList.remove('hidden'); const b = this.appEl.querySelector('.msgs'); if (b) b.scrollTop = b.scrollHeight; } }
  private deliver(id: string, from: string, r: string) {
    (this.d.threads[id] ??= []).push({ from, text: r, at: Date.now() });
    if (this.viewing(id)) this.refresh(); else { this.d.unread[id] = (this.d.unread[id] ?? 0) + 1; this.notify(this.threadName(id), (id === GROUP ? (this.contact(from)?.name.split(' ')[0] ?? '') + ': ' : '') + r, () => { this.openApp('messages'); this.go(() => this.thread(id)); }); }
    this.save();
  }
  /** Replies written by the chat AI, one after another (in the group each one sees what the others just said). */
  private async aiReplies(id: string, replies: [string, string][]) {
    const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
    await wait(600 + Math.random() * 900); // they see it…
    for (const [from, canned] of replies) {
      this.typingDots(id);
      const t0 = performance.now();
      const r = await this.aiText(id, from, canned);
      const left = 900 + r.length * 35 - (performance.now() - t0); if (left > 0) await wait(left);
      this.deliver(id, from, r);
      await wait(700 + Math.random() * 1200);
    }
  }
  /** One text from someone, written by the AI from the chat so far (or the written reply if it can't). */
  private async aiText(id: string, from: string, fallback: string): Promise<string> {
    const p = PERSONAS[from]; if (!p) return fallback;
    const name = (f: string) => f === ME ? 'you' : (PERSONAS[f]?.name ?? this.contact(f)?.name ?? f).split(' ')[0];
    const turns: Turn[] = (this.d.threads[id] ?? []).slice(-12).map(m => {
      const t = m.text ?? (m.img ? '(sent a photo)' : '');
      return m.from === from ? { role: 'assistant' as const, content: t } : { role: 'user' as const, content: m.from === ME ? t : `(${name(m.from)} says) ${t}` };
    }).filter(t => t.content);
    const w = this.where();
    const fam = from === 'mom' || from === 'dad' || from === 'karma' || from === 'omar';
    const doing = fam ? (w.out ? `at home, and the one texting you is out, at ${w.label}` : 'at home, and the one texting you is in another room of the flat') : undefined;
    const others = id === GROUP ? [...BROS.filter(b => b !== from).map(b => PERSONAS[b]?.name ?? b)] : undefined;
    const sys = systemFor(p, { place: '', time: cairoClock(), doing, how: 'text', others }) + (id === GROUP ? '\nThis is your friends\' group chat, called Gym Bros. Lines starting with (Name says) are your friends.' : '');
    const r = await Promise.race([AI.reply({ system: sys, turns: primed(p, 'text', turns), kind: 'talk', maxTokens: 40, temperature: 0.75 }), new Promise<null>(res => setTimeout(() => res(null), AI.ready ? 20000 : 60000))]);
    return tidy(r, p.name, 160) ?? fallback;
  }
  /** One text back from someone (Snapchat chats use this too). */
  reply(id: string, text: string) { return this.replyFor(id, text, false)[0]?.[1] ?? pick(['😂', 'ok', 'lol']); }
  /** How people text back. */
  private replyFor(id: string, text: string, photo: boolean): [string, string][] {
    const s = text.toLowerCase(), has = (...w: string[]) => w.some(x => s.includes(x));
    const w = this.where();
    if (id === GROUP) {
      const who = [...BROS].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 2));
      return who.map(b => [b, this.broReply(b, s, photo)]);
    }
    if (this.contact(id)?.kind === 'bro' || id === 'omar') return [[id, this.broReply(id, s, photo)]];
    if (id === 'mom') {
      if (!this.alive('mom')) return [];
      if (photo) return [['mom', pick(['Who is that? Where are you?', 'Very nice. Now come home.', '❤️ Send it to your aunt too'])]];
      if (has('love')) return [['mom', 'Love you more ❤️ Did you eat?']];
      if (has('eat', 'ate', 'food', 'hungry')) return [['mom', pick(['What did you eat? Real food or McDonald\'s?', 'There is molokhia in the fridge.'])]];
      if (has('home', 'way', 'coming')) return [['mom', 'Drive slowly. Text me when you are downstairs.']];
      if (has('money', 'cash')) return [['mom', 'Ask your father.']];
      return [['mom', pick([w.out ? 'Where are you? Call me.' : 'I am in the next room, why are you texting me?', 'Okay habibi', 'Did you pray?', 'Bring bread on your way'])]];
    }
    if (id === 'dad') { if (!this.alive('dad')) return []; return [['dad', has('car') ? 'Ask your mother.' : has('match', 'won', 'score') ? 'Ahly 2-1. Of course.' : pick(['Ok.', '👍', 'Ask your mother.', 'Call me later.'])]]; }
    if (id === 'karma') { if (!this.alive('karma')) return []; return [['karma', has('sleep') ? 'NO 😤' : has('charger') ? 'what charger 😇' : pick(['🦄🦄🦄', 'can i use ur phone', 'lol', 'MOM SAYS COME HOME', 'ur weird 😂'])]]; }
    const c = this.contact(id);
    if (c?.kind === 'shop') return [[id, has('where', 'order', 'late') ? 'Your rider is on the way and will arrive shortly 🛵' : 'Thank you for your message! We\'ll get back to you soon.']];
    return [];
  }
  private broReply(b: string, s: string, photo: boolean) {
    const has = (...w: string[]) => w.some(x => s.includes(x));
    if (photo) return pick(['🔥🔥🔥', 'where is this', 'aesthetic 😮‍💨', 'bro is posing 💀', 'post it on insta']);
    if (has('gym', 'train', 'lift', 'workout', 'apex')) return pick(['say less 💪', 'apex at 9?', 'leg day or im not coming', 'already here bro', 'pull up']);
    if (has('food', 'eat', 'hungry', 'mcd', 'sizzler', 'koshary', 'burger')) return pick(['bulk season 🍔', 'sizzler on you?', 'i\'m cutting 😭', 'koshary at 2am is a lifestyle']);
    if (has('wya', 'where')) return pick(['home bro', 'at apex', 'in the car', 'sleeping. obviously.']);
    if (has('lol', 'haha', '😂', '💀')) return pick(['😂😂😂', 'dead 💀', 'stop 😭']);
    if (has('spot')) return pick(['i got you', 'not me, i spot like a ghost', 'call maher, he loves spotting']);
    if (has('yo', 'hi', 'hey', 'salam', 'ezayak')) return pick(['yo', 'wassup', 'ahlan 👋', 'hey bro']);
    const per: Record<string, string[]> = { omar: ['bro did you take my shaker', 'protein first, questions later'], maher: ['two twenty deadlift btw', 'legs. tomorrow. no excuses'], youssef: ['facts', 'idk bro ask ziad'], zad: ['the wedding bro 😭', 'i look good though'], mohamed: ['inshallah', 'bring pre-workout'] };
    return pick([...(per[b] ?? []), 'facts', 'real', '😂']);
  }
  /** A text now and then: the group chat, Mom, Karma… */
  private incomingText() {
    if (this.d.set.dnd) return;
    const w = this.where(), opts: [string, string, string][] = [];
    for (const b of BROS) opts.push([GROUP, b, pick(['who\'s training tonight', 'apex at 9?', 'new PR 💪💪', 'bro the wedding is in 3 weeks 😭', 'who took the 30kg dumbbells', 'sizzler after gym?', 'look at this 💀'])]);
    if (this.alive('mom') && !w.momHere) opts.push(['mom', 'mom', w.out ? pick(['Where are you?', 'Come home soon.', 'Drive slowly.']) : pick(['Dinner is ready', 'Close the window, it\'s cold', 'Did you take the remote?'])]);
    if (this.alive('karma') && !w.karmaHere) opts.push(['karma', 'karma', pick(['🦄', 'can i have ur fries', 'MOM SAYS COME', 'look 👀'])]);
    if (this.alive('omar') && !w.omarHere) opts.push(['omar', 'omar', pick(['gym?', 'bro', 'who ate my chicken'])]);
    const [tid, from, text] = pick(opts);
    (this.d.threads[tid] ??= []).push({ from, text, at: Date.now() }); this.d.unread[tid] = (this.d.unread[tid] ?? 0) + 1; this.save();
    this.notify(this.threadName(tid), (tid === GROUP ? (this.contact(from)?.name.split(' ')[0] ?? '') + ': ' : '') + text, () => { this.openApp('messages'); this.go(() => this.thread(tid)); });
    if (this.open && this.app === 'messages' && !this.appEl.querySelector('.thread')) this.refresh();
  }
}
