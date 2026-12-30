// The music library: every song in the game's music folder (app/public/music, or dist/music for the desktop
// shortcut), plus any file you pick from your computer (kept in this browser only). One shared player plays it
// in every scene of the night out, with Mom or alone; your pick is remembered and the next track follows.
import type { Game } from './game';

export interface Track { name: string; title: string; artist: string; url?: string; blobKey?: string }
const AUDIO = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i;
const PICK_KEY = 'tlt-song';

function store(): Promise<IDBDatabase> { return new Promise((res, rej) => { const r = indexedDB.open('tlt-music', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function idbKeys(): Promise<string[]> { try { const db = await store(); return await new Promise(res => { const q = db.transaction('songs').objectStore('songs').getAllKeys(); q.onsuccess = () => res((q.result as IDBValidKey[]).map(String)); q.onerror = () => res([]); }); } catch { return []; } }
async function idbGet(k: string): Promise<Blob | null> { try { const db = await store(); return await new Promise(res => { const q = db.transaction('songs').objectStore('songs').get(k); q.onsuccess = () => res((q.result as Blob) ?? null); q.onerror = () => res(null); }); } catch { return null; } }
async function idbPut(k: string, b: Blob) { try { const db = await store(); db.transaction('songs', 'readwrite').objectStore('songs').put(b, k); } catch { /* storage blocked */ } }

/** A readable title from a file name: no extension, no download-site tags. */
export function prettify(file: string): { title: string; artist: string } {
  if (/^lola[-_ ]?el[-_ ]?banat/i.test(file) || file === 'lola') return { title: 'Lola El Banat', artist: 'Amr Diab' };
  let s = file.replace(AUDIO, '').replace(/[_]+/g, ' ');
  s = s.split(/\s+-\s+/).filter(p => !/موقع|www\.|\.com|\.net|mp3/i.test(p)).join(' - ').trim();
  s = s.replace(/^(اغنية|أغنية|song)\s+/i, '').trim();
  const parts = s.split(/\s+-\s+/);
  return parts.length > 1 ? { title: parts.slice(1).join(' - '), artist: parts[0] } : { title: s || file, artist: '' };
}

export class MusicLib {
  readonly el = new window.Audio();
  tracks: Track[] = []; idx = -1; private loaded = false; private loading: Promise<void> | null = null;
  private box: HTMLElement; private pick: HTMLInputElement; open = false;
  onChange: () => void = () => {};
  private urls = new Map<string, string>();

  constructor(private g: Game) {
    this.el.preload = 'auto';
    this.el.addEventListener('ended', () => this.next(true));
    this.el.addEventListener('play', () => this.paint()); this.el.addEventListener('pause', () => this.paint());
    this.pick = document.createElement('input'); this.pick.type = 'file'; this.pick.accept = 'audio/*'; this.pick.multiple = true; this.pick.style.display = 'none'; document.body.append(this.pick);
    this.pick.addEventListener('change', () => void this.addFiles([...(this.pick.files ?? [])]));
    this.box = document.createElement('div'); this.box.className = 'mlib hidden';
    this.box.innerHTML = `<div class="mlcard"><div class="mlhead"><b>🎵 Music library</b><span>Every song in the game's music folder. Pick one to play it.</span></div>
      <div class="mllist"></div>
      <div class="mlbar"><button data-l="prev">⏮<kbd>←</kbd></button><button data-l="play">⏯<kbd>Space</kbd></button><button data-l="next">⏭<kbd>→</kbd></button><button data-l="add">＋ Add song files</button><button data-l="close">Close<kbd>M</kbd></button></div>
      <div class="mlfoot">Put more songs in <code>app/public/music</code> (or <code>app/dist/music</code> for the desktop shortcut). Numbers 1–9 pick a track.</div></div>`;
    document.body.append(this.box);
    this.box.addEventListener('pointerdown', e => e.stopPropagation());
    this.box.querySelectorAll<HTMLButtonElement>('[data-l]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.l; if (a === 'prev') this.prev(); else if (a === 'next') this.next(); else if (a === 'play') this.toggle(); else if (a === 'add') this.pick.click(); else this.close();
    }));
    addEventListener('keydown', e => {
      if (!this.open) return;
      const n = parseInt(e.key, 10);
      if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); e.stopImmediatePropagation(); this.close(); }
      else if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); this.toggle(); }
      else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') { e.preventDefault(); e.stopImmediatePropagation(); this.next(); }
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); this.prev(); }
      else if (n >= 1 && n <= 9 && n <= this.tracks.length) { e.preventDefault(); e.stopImmediatePropagation(); void this.play(n - 1); }
    }, true);
  }

  /** Read the music folder (and the songs you added) again. */
  refresh(): Promise<void> {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const list: Track[] = [];
      try {
        const r = await fetch('music/index.json', { cache: 'no-store' });
        if (r.ok) { const names = (await r.json()) as string[]; for (const n of names) if (AUDIO.test(n)) list.push({ name: n, ...prettify(n), url: 'music/' + encodeURIComponent(n) }); }
      } catch { /* no list: fall back to the one song the game knows about */ }
      if (!list.length) { try { const r = await fetch('music/lola-elbanat.mp3', { method: 'HEAD' }); if (r.ok && (r.headers.get('content-type') ?? '').includes('audio')) list.push({ name: 'lola-elbanat.mp3', ...prettify('lola-elbanat.mp3'), url: 'music/lola-elbanat.mp3' }); } catch { /* offline */ } }
      for (const k of await idbKeys()) if (!list.some(t => t.name === k || (k === 'lola' && /^lola/i.test(t.name)))) list.push({ name: k, ...prettify(k), blobKey: k });
      const cur = this.current()?.name ?? localStorage.getItem(PICK_KEY);
      this.tracks = list; this.idx = Math.max(0, list.findIndex(t => t.name === cur)); if (!list.length) this.idx = -1;
      this.loaded = true; this.loading = null; this.paint();
    })();
    return this.loading;
  }
  current(): Track | null { return this.tracks[this.idx] ?? null; }
  get title() { return this.current()?.title ?? 'No songs yet'; }
  get artist() { return this.current()?.artist ?? ''; }
  get playing() { return !this.el.paused; }
  /** Load the chosen track without playing it. */
  async ready(): Promise<boolean> {
    if (!this.loaded) await this.refresh();
    const t = this.current(); if (!t) return false;
    const url = await this.urlOf(t); if (!url) return false;
    if (this.el.dataset.name !== t.name) { this.el.src = url; this.el.dataset.name = t.name; }
    return true;
  }
  private async urlOf(t: Track) {
    if (t.url) return t.url;
    if (!t.blobKey) return null;
    let u = this.urls.get(t.blobKey); if (u) return u;
    const b = await idbGet(t.blobKey); if (!b) return null; u = URL.createObjectURL(b); this.urls.set(t.blobKey, u); return u;
  }
  async play(i = this.idx) {
    if (!this.loaded) await this.refresh();
    if (!this.tracks.length) { this.openLib(); return false; }
    this.idx = (i + this.tracks.length) % this.tracks.length; localStorage.setItem(PICK_KEY, this.tracks[this.idx].name);
    if (!(await this.ready())) return false;
    this.el.volume = Math.min(1, this.g.ui.settings.master * 0.9);
    try { await this.el.play(); } catch { this.paint(); return false; }
    this.paint(); this.onChange(); return true;
  }
  pause() { this.el.pause(); this.paint(); }
  toggle() { if (this.el.paused) void this.play(); else this.pause(); }
  next(auto = false) { if (!this.tracks.length) return; if (auto && this.tracks.length === 1) { this.el.currentTime = 0; void this.el.play(); return; } void this.play(this.idx + 1); }
  prev() { if (!this.tracks.length) return; if (this.el.currentTime > 4) { this.el.currentTime = 0; return; } void this.play(this.idx - 1); }
  private async addFiles(files: File[]) {
    for (const f of files) await idbPut(f.name, f);
    this.pick.value = '';
    await this.refresh();
    const i = this.tracks.findIndex(t => t.name === files[0]?.name); if (i >= 0) void this.play(i);
    this.g.ui.toast(`${files.length} song${files.length === 1 ? '' : 's'} added to the library.`);
  }

  // ------------------------------------------------------------------------------------------- the screen
  openLib() {
    this.open = true; this.box.classList.remove('hidden'); document.body.classList.add('squishing');
    if (document.pointerLockElement) document.exitPointerLock();
    void this.refresh();
  }
  close() { if (!this.open) return; this.open = false; this.box.classList.add('hidden'); document.body.classList.remove('squishing'); this.g.ui.onLock(); }
  private paint() {
    const list = this.box.querySelector('.mllist')!;
    if (!this.tracks.length) { list.innerHTML = `<div class="mlempty">No songs found in the music folder yet. Use “Add song files” to pick some from your computer.</div>`; }
    else {
      list.innerHTML = this.tracks.map((t, i) => `<button class="mlt${i === this.idx ? ' on' : ''}" data-i="${i}"><kbd>${i < 9 ? i + 1 : ''}</kbd><span class="mln">${esc(t.title)}</span><span class="mla">${esc(t.artist || (t.blobKey ? 'added from this computer' : 'music folder'))}</span><span class="mlp">${i === this.idx && !this.el.paused ? '❚❚' : '▶'}</span></button>`).join('');
      list.querySelectorAll<HTMLButtonElement>('.mlt').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.i!; if (i === this.idx && !this.el.paused) this.pause(); else void this.play(i); }));
    }
    this.onChange();
  }
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
