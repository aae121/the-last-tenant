// The phone's everyday apps: Camera, Photos, Maps, Music, Weather, Clock, Calculator, Notes and Settings.
import type { Phone, Photo } from './phone';
import { esc, ago, WALLS, WALL_NAMES, SVG, RINGTONES, isFileTone, toneName, myTones } from './phone';
import { weather, refreshWeather, kindOf, KIND_TEXT, KIND_ICON, cairoClock } from './sky';
import { LOTS, ROADS, PLACES, NAMES, ICON, COLOR, type Place } from './city';
import { igShare, snapShare } from './social';
import { AI } from './ai';
import { healthScreen } from './body';

// ------------------------------------------------------------------------------------------------ timers that keep running with the phone away
const sw = { on: false, t: 0, laps: [] as number[] };
const tm = { on: false, left: 0, total: 0 };
export function appsTick(ph: Phone, dt: number) {
  if (sw.on) sw.t += dt;
  if (tm.on) { tm.left -= dt; if (tm.left <= 0) { tm.on = false; tm.left = 0; ph.A.tune(null, [1568, 1319, 1568, 1319, 1568, 2093], 0.14, 0.07, 'sine'); ph.notify('Clock', 'Timer done ⏰', () => { ph.openApp('clock'); ph.swap(() => clock(ph, 'timer')); }, 'clock'); } }
}
const fmt = (s: number, cs = false) => { const m = Math.floor(s / 60), r = s - m * 60; return `${String(m).padStart(2, '0')}:${cs ? r.toFixed(2).padStart(5, '0') : String(Math.ceil(r - 1e-6) % 60 === 0 && r > 59 ? 0 : Math.floor(r)).padStart(2, '0')}`; };

// ================================================================================================ CAMERA
function camera(ph: Phone) {
  const FILTERS: [string, string][] = [['Original', 'none'], ['Vivid', 'saturate(1.6) contrast(1.1)'], ['Warm', 'sepia(.35) saturate(1.3) hue-rotate(-10deg)'], ['Cool', 'saturate(1.1) hue-rotate(15deg) brightness(1.05)'], ['Mono', 'grayscale(1) contrast(1.15)'], ['Noir', 'grayscale(1) contrast(1.6) brightness(.85)']];
  const last = ph.photos[0];
  ph.appEl.innerHTML = `<div class="cam"><div class="camtop"><button data-f data-fid="cx" data-x>✕</button><span class="camz">${FILTERS.find(f => f[1] === ph.vfFilter)?.[0] ?? 'Original'}</span><span></span></div>
    <div class="camvf"><canvas class="vf"></canvas><div class="camgrid"></div><div class="camflash"></div></div>
    <div class="camzoom">${[1, 2, 5].map(z => `<button data-f data-fid="z${z}" data-z="${z}" class="${ph.vfZoom === z ? 'on' : ''}">${z}×</button>`).join('')}</div>
    <div class="camfil">${FILTERS.map(([n, f], i) => `<button data-f data-fid="fl${i}" data-fl="${i}" class="${ph.vfFilter === f ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="cambot"><button class="camthumb" data-f data-fid="cth" data-th>${last ? `<img src="${last.url}" alt="">` : ''}</button><button class="shutter" data-f data-fid="shut" data-shut title="Take photo (Space)"></button><span class="cammode">PHOTO</span></div></div>`;
  ph.vf = ph.appEl.querySelector('.vf');
  const shoot = () => {
    ph.sound('shutter');
    const fl = ph.appEl.querySelector<HTMLElement>('.camflash'); fl?.classList.remove('go'); void fl?.offsetWidth; fl?.classList.add('go');
    ph.takePhoto(url => { const p = ph.addPhoto(url); const th = ph.appEl.querySelector('.camthumb'); if (th) th.innerHTML = `<img src="${p.url}" alt="">`; });
  };
  ph.on('[data-shut]', shoot);
  ph.on('[data-x]', () => ph.home());
  ph.on('[data-th]', () => { if (ph.photos.length) ph.go(() => viewPhoto(ph, ph.photos[0].id)); });
  ph.on('[data-z]', el => { ph.vfZoom = +el.dataset.z!; ph.refresh(); });
  ph.on('[data-fl]', el => { ph.vfFilter = FILTERS[+el.dataset.fl!][1]; ph.refresh(); });
  ph.keyHook = e => { if (e.code === 'Space') { shoot(); return true; } return false; };
}

// ================================================================================================ PHOTOS
function photos(ph: Phone) {
  ph.page('Photos', ph.photos.length ? `<p class="psub">${ph.photos.length} photo${ph.photos.length === 1 ? '' : 's'}</p><div class="pgrid">${ph.photos.map(p => `<button data-f data-fid="ph-${p.id}" data-ph="${p.id}"><img src="${p.url}" alt=""></button>`).join('')}</div>` : '<div class="emptybig"><b>No photos yet</b><p>Photos you take with the Camera show up here.</p><button class="pri" data-f data-fid="gocam" data-cam>Open Camera</button></div>', { noBack: true });
  ph.on('[data-ph]', el => ph.go(() => viewPhoto(ph, el.dataset.ph!)));
  ph.on('[data-cam]', () => ph.openApp('camera'));
}
export function viewPhoto(ph: Phone, id: string) {
  const p = ph.photo(id); if (!p) { ph.back(); return; }
  const i = ph.photos.indexOf(p);
  ph.page(`<small>${esc(p.where)}</small><br>${new Date(p.at).toLocaleDateString()} ${cairoClock(p.at)}`, `<div class="pview"><img src="${p.url}" alt=""></div>
    <div class="pacts"><button data-f data-fid="sig" data-ig>${SVG.ig}<small>Post</small></button><button data-f data-fid="ssn" data-sn>${SVG.snap}<small>Snap</small></button><button data-f data-fid="smsg" data-msg>${SVG.msg}<small>Send</small></button><button data-f data-fid="swall" data-wall><b>🖼</b><small>Wallpaper</small></button><button data-f data-fid="sdel" data-del><b>🗑</b><small>Delete</small></button></div>`,
    { cls: 'photo', dark: true, right: `${i > 0 ? '<button data-f data-fid="pprev" data-prev>‹</button>' : ''}${i < ph.photos.length - 1 ? '<button data-f data-fid="pnext" data-next>›</button>' : ''}` });
  ph.on('[data-prev]', () => ph.swap(() => viewPhoto(ph, ph.photos[i - 1].id)));
  ph.on('[data-next]', () => ph.swap(() => viewPhoto(ph, ph.photos[i + 1].id)));
  ph.on('[data-ig]', () => igShare(ph, p));
  ph.on('[data-sn]', () => snapShare(ph, p));
  ph.on('[data-msg]', () => ph.go(() => sendTo(ph, p)));
  ph.on('[data-wall]', el => { ph.d.set.wallImg = p.id; ph.save(); el.innerHTML = '<b>✓</b><small>Set</small>'; });
  ph.on('[data-del]', el => {
    if (!el.dataset.sure) { el.dataset.sure = '1'; el.innerHTML = '<b>🗑</b><small>Tap again</small>'; return; }
    ph.photos.splice(i, 1); ph.savePhotos(); if (ph.d.set.wallImg === p.id) { delete ph.d.set.wallImg; ph.save(); } ph.back();
  });
  ph.keyHook = e => { if (e.code === 'ArrowLeft' && i > 0) { ph.swap(() => viewPhoto(ph, ph.photos[i - 1].id)); return true; } if (e.code === 'ArrowRight' && i < ph.photos.length - 1) { ph.swap(() => viewPhoto(ph, ph.photos[i + 1].id)); return true; } return false; };
}
function sendTo(ph: Phone, p: Photo) {
  const ids = ['bros', 'omar', 'maher', 'youssef', 'zad', 'mohamed', 'mom', 'dad', 'karma'];
  ph.page('Send to…', `<div class="list">${ids.map(id => `<button class="row" data-f data-fid="st-${id}" data-st="${id}">${id === 'bros' ? '<span class="av grp" style="--s:2.2em">💪</span>' : ph.avatar(ph.contact(id), 2.2)}<span><b>${esc(ph.threadName(id))}</b></span></button>`).join('')}</div>`);
  ph.on('[data-st]', el => { const id = el.dataset.st!; ph.sendMsg(id, '', p.id); ph.app = 'messages'; ph.go(() => ph.thread(id)); });
}

// ================================================================================================ MAPS
function maps(ph: Phone) {
  const city = ph.g.outing?.cityMap ?? null, w = ph.where();
  const atPlace: Place | null = city ? null : !w.out || w.at === 'home' || w.at === 'stairs' || w.at === 'street' ? 'home' : (['gym', 'sizzler', 'seoudi', 'mcd', 'club'] as string[]).includes(w.at) ? w.at as Place : null;
  ph.page('Maps', `<div class="map"><canvas class="mapcv"></canvas><div class="mapinfo"></div></div>
    <div class="list maplist">${PLACES.map(p => `<button class="row" data-f data-fid="mp-${p}" data-p="${p}"><span class="av" style="--s:2.2em;background:${COLOR[p]}">${ICON[p]}</span><span><b>${esc(NAMES[p])}</b><small class="mdist" data-d="${p}"></small></span><i class="ri">›</i></button>`).join('')}</div>`, { noBack: true, cls: 'maps' });
  const cv = ph.appEl.querySelector<HTMLCanvasElement>('.mapcv')!, info = ph.appEl.querySelector<HTMLElement>('.mapinfo')!;
  const me = () => { if (city) { const m = city.mapInfo(); return { x: m.x, z: m.z, yaw: m.yaw, m }; } const l = atPlace ? LOTS[atPlace] : null; return l ? { x: l.spawn[0], z: l.spawn[1], yaw: Math.PI, m: null } : null; };
  const km = (ax: number, az: number, bx: number, bz: number) => (Math.abs(ax - bx) + Math.abs(az - bz)) * 0.028; // the drive is squeezed: one step on the map is about 28 m of Cairo
  const dists = () => { const m = me(); ph.appEl.querySelectorAll<HTMLElement>('.mdist').forEach(el => { const p = el.dataset.d as Place, l = LOTS[p]; if (!m) { el.textContent = ''; return; } const d = km(m.x, m.z, l.entry[0], l.entry[1]); el.textContent = (atPlace === p ? 'You are here · ' : '') + (d < 0.15 ? 'here' : `${d.toFixed(1)} km · ${Math.max(1, Math.round(d / 0.45))} min by car`); }); };
  const draw = () => {
    const W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (cv.width !== W * 2) { cv.width = W * 2; cv.height = H * 2; }
    const x = cv.getContext('2d')!, s = (Math.min(W, H) * 2) / 210, cx = W, cy = H, P = (a: number, b: number) => [cx + a * s, cy + b * s] as const;
    x.fillStyle = '#e8eef3'; x.fillRect(0, 0, W * 2, H * 2);
    x.fillStyle = '#cfe8cf'; for (const bx of [-60, 0, 60]) for (const bz of [-60, 0, 60]) { const [a, b] = P(bx - 22, bz - 22); x.fillRect(a, b, 44 * s, 44 * s); }
    x.fillStyle = '#fff'; x.strokeStyle = '#c3ccd6'; x.lineWidth = 2;
    for (const r of ROADS) { let [a, b] = P(-100, r - 5); x.fillRect(a, b, 200 * s, 10 * s); [a, b] = P(r - 5, -100); x.fillRect(a, b, 10 * s, 200 * s); }
    x.strokeStyle = '#f6c343'; x.setLineDash([6, 8]); x.lineWidth = 2;
    for (const r of ROADS) { x.beginPath(); let [a, b] = P(-100, r); x.moveTo(a, b); [a, b] = P(100, r); x.lineTo(a, b); x.stroke(); x.beginPath(); [a, b] = P(r, -100); x.moveTo(a, b); [a, b] = P(r, 100); x.lineTo(a, b); x.stroke(); }
    x.setLineDash([]);
    for (const p of PLACES) { const l = LOTS[p]; const [a, b] = P(l.x0, l.z0); x.fillStyle = COLOR[p] + 'cc'; x.fillRect(a, b, (l.x1 - l.x0) * s, (l.z1 - l.z0) * s); const [tx, ty] = P((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2); x.font = `${Math.round(9 * s)}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ICON[p], tx, ty); }
    const m = me();
    if (m?.m?.route.length) { x.strokeStyle = '#2563eb'; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); let [a, b] = P(m.x, m.z); x.moveTo(a, b); for (const [rx, rz] of m.m.route) { [a, b] = P(rx, rz); x.lineTo(a, b); } x.stroke(); }
    if (m?.m?.onFoot) { const [a, b] = P(m.m.carX, m.m.carZ); x.font = `${Math.round(8 * s)}px system-ui`; x.fillText('🚗', a, b); }
    if (m) { const [a, b] = P(m.x, m.z); x.save(); x.translate(a, b); x.rotate(-m.yaw + Math.PI); x.fillStyle = 'rgba(37,99,235,.18)'; x.beginPath(); x.arc(0, 0, 26, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill(); x.fillStyle = '#2563eb'; x.beginPath(); x.arc(0, 0, 8, 0, 7); x.fill(); x.beginPath(); x.moveTo(0, -22); x.lineTo(7, -10); x.lineTo(-7, -10); x.fill(); x.restore(); }
    info.innerHTML = city ? (() => { const mi = city.mapInfo(); return mi.dest ? `<b>→ ${esc(NAMES[mi.dest])}</b><span>${mi.auto ? 'Autodrive on' : mi.onFoot ? 'On foot · get back in the car' : 'Follow the blue line'}</span>` : `<b>${mi.onFoot ? 'On foot' : 'Driving'}</b><span>Pick a place below to start a route</span>`; })()
      : `<b>${esc(w.label)}</b><span>${atPlace ? 'Pick a place to get directions' : 'Directions start from the car'}</span>`;
  };
  draw(); dists();
  let acc = 0; ph.onTick = dt => { acc += dt; if (acc > 0.25) { acc = 0; draw(); dists(); } };
  ph.on('[data-p]', el => ph.go(() => place(ph, el.dataset.p as Place, atPlace)));
}
function place(ph: Phone, p: Place, atPlace: Place | null) {
  const city = ph.g.outing?.cityMap ?? null, o = ph.g.outing, w = ph.where();
  const from = city ? (() => { const m = city.mapInfo(); return [m.x, m.z]; })() : atPlace ? LOTS[atPlace].entry : null;
  const l = LOTS[p], d = from ? (Math.abs(from[0] - l.entry[0]) + Math.abs(from[1] - l.entry[1])) * 0.028 : 0;
  const here = (!city && atPlace === p) || d < 0.15;
  const HOURS: Record<Place, string> = { home: 'Your home', gym: 'Open 24 hours', club: 'Open until 2 AM', mcd: 'Drive-thru open 24 hours', sizzler: 'Open until 1 AM', seoudi: 'Open until 2 AM' };
  const opts: [string, string][] = [];
  if (here) { /* nothing to route */ }
  else if (city) opts.push(['route', city.mapInfo().onFoot ? 'Directions (get back in the car first)' : 'Start route']);
  else if (!w.out && p !== 'home') { opts.push(['fam', 'Go with the family (Mom drives)']); opts.push(['solo', 'Drive there yourself (Mom\'s car)']); }
  else if (w.out && p !== atPlace) opts.push(['leave', 'Leave here and head out']);
  ph.page(esc(NAMES[p]), `<div class="card"><span class="av" style="--s:5em;background:${COLOR[p]}">${ICON[p]}</span><h2>${esc(NAMES[p])}</h2><p class="sub">${HOURS[p]}</p>
    <p class="sub">${here ? 'You are here.' : from ? `${d.toFixed(1)} km · about ${Math.max(1, Math.round(d / 0.45))} min by car` : 'Open the map from the car for directions.'}</p>
    <div class="vlist">${opts.map(([k, t]) => `<button class="pri" data-f data-fid="go-${k}" data-go="${k}">${t}</button>`).join('')}</div></div>`);
  ph.on('[data-go]', el => {
    const k = el.dataset.go!;
    if (k === 'route' && city) { if (city.mapInfo().onFoot) { ph.notify('Maps', 'Get back in the car first (E at the car).', () => {}, 'maps'); return; } ph.hide(); city.navTo(p); }
    else if (k === 'fam' && o) { if (!ph.g.lady?.alive) { ph.notify('Maps', 'Nobody is left to drive you. Take the car yourself.', () => {}, 'maps'); return; } ph.hide(); o.begin(p as 'club'); }
    else if (k === 'solo' && o) { ph.pendingDest = p; ph.hide(); o.beginSolo(); }
    else if (k === 'leave' && o) { ph.hide(); o.homeAsk(); }
  });
}

// ================================================================================================ MUSIC
function music(ph: Phone) {
  const lib = ph.g.outing?.lib;
  if (!lib) { ph.page('Music', '<p class="empty">Music isn\'t ready yet.</p>', { noBack: true }); return; }
  const t = lib.current();
  ph.page('Music', `<div class="mus"><div class="musart" style="background:linear-gradient(140deg,hsl(${(t?.title.length ?? 3) * 37 % 360} 70% 55%),hsl(${(t?.artist.length ?? 5) * 53 % 360} 70% 30%))">♫</div>
    <b class="must">${esc(lib.title)}</b><span class="musa">${esc(lib.artist || (t ? '' : 'Add songs to listen'))}</span>
    <div class="musbar"><i></i></div><div class="mustime"><span class="m0">0:00</span><span class="m1">0:00</span></div>
    <div class="musbtn"><button data-f data-fid="mprev" data-prev>⏮</button><button class="big" data-f data-fid="mplay" data-play>${lib.playing ? '⏸' : '▶'}</button><button data-f data-fid="mnext" data-next>⏭</button></div>
    <input class="musvol" type="range" min="0" max="1" step="0.05" value="${lib.el.volume}" aria-label="Volume"></div>
    <div class="list">${lib.tracks.map((x, i) => `<button class="row ${i === lib.idx ? 'on' : ''}" data-f data-fid="tr${i}" data-tr="${i}"><span class="trn">${i === lib.idx && lib.playing ? '♫' : i + 1}</span><span><b>${esc(x.title)}</b><small>${esc(x.artist)}</small></span></button>`).join('')}</div>
    <div class="vlist"><button class="sec" data-f data-fid="madd" data-add>Add songs from this computer…</button></div>`, { noBack: true });
  const re = () => setTimeout(() => ph.refresh(), 250);
  ph.on('[data-play]', () => { lib.toggle(); re(); });
  ph.on('[data-next]', () => { lib.next(); re(); });
  ph.on('[data-prev]', () => { lib.prev(); re(); });
  ph.on('[data-tr]', el => { void lib.play(+el.dataset.tr!).then(() => ph.refresh()); });
  ph.on('[data-add]', () => { ph.hide(); lib.openLib(); });
  ph.appEl.querySelector<HTMLInputElement>('.musvol')!.addEventListener('input', e => { lib.el.volume = +(e.target as HTMLInputElement).value; });
  const bar = ph.appEl.querySelector<HTMLElement>('.musbar i')!, m0 = ph.appEl.querySelector<HTMLElement>('.m0')!, m1 = ph.appEl.querySelector<HTMLElement>('.m1')!;
  const mm = (s: number) => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';
  ph.appEl.querySelector<HTMLElement>('.musbar')!.addEventListener('click', e => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); if (isFinite(lib.el.duration)) lib.el.currentTime = lib.el.duration * (((e as MouseEvent).clientX - r.left) / r.width); });
  let name = lib.title, playing = lib.playing;
  ph.onTick = () => { const e = lib.el; bar.style.width = `${isFinite(e.duration) && e.duration ? (e.currentTime / e.duration) * 100 : 0}%`; m0.textContent = mm(e.currentTime); m1.textContent = mm(e.duration); if (lib.title !== name || lib.playing !== playing) { name = lib.title; playing = lib.playing; ph.refresh(); } };
  ph.keyHook = e => { if (e.code === 'Space') { lib.toggle(); re(); return true; } return false; };
}

// ================================================================================================ WEATHER
function weatherApp(ph: Phone) {
  const w = weather(), k = kindOf(w);
  const sky: Record<string, string> = { clear: 'linear-gradient(180deg,#2b6cd4,#79b0f0)', cloudy: 'linear-gradient(180deg,#4a6d96,#9bb5cf)', overcast: 'linear-gradient(180deg,#59636e,#9aa4ae)', fog: 'linear-gradient(180deg,#8c8f93,#c4c4c0)', rain: 'linear-gradient(180deg,#37475a,#6c7d90)', storm: 'linear-gradient(180deg,#1f2733,#4a5260)', dust: 'linear-gradient(180deg,#a37b45,#d9b47a)' };
  ph.page('', `<div class="wx" style="background:${sky[k]}"><small>MY LOCATION</small><h1>Cairo</h1><b class="wxt">${w.ok ? Math.round(w.temp) + '°' : '--°'}</b><span>${KIND_ICON[k]} ${w.ok ? KIND_TEXT[k] : 'No weather data yet'}</span>
    <div class="wxgrid"><div><small>WIND</small><b>${w.ok ? Math.round(w.wind) + ' km/h' : '--'}</b></div><div><small>CLOUD COVER</small><b>${w.ok ? Math.round(w.cloud) + '%' : '--'}</b></div><div><small>DUST</small><b>${w.ok ? (w.dust > 150 ? 'High' : w.dust > 60 ? 'Moderate' : 'Low') : '--'}</b></div><div><small>LOCAL TIME</small><b>${cairoClock()}</b></div></div>
    <p class="wxup">${w.ok ? `Updated ${ago(w.at)} ago · Open-Meteo` : 'The game gets live Cairo weather when you are online.'}</p><button class="sec" data-f data-fid="wxr" data-r>Refresh</button></div>`, { noBack: true, cls: 'wxp' });
  ph.on('[data-r]', el => { el.textContent = 'Refreshing…'; void refreshWeather(true).then(() => ph.refresh(), () => { el.textContent = 'Offline. Try again later.'; }); });
}

// ================================================================================================ CLOCK
function clock(ph: Phone, tab: 'world' | 'stopwatch' | 'timer' = 'world') {
  const tabs = ph.tabs([['world', 'World Clock', '🌐'], ['stopwatch', 'Stopwatch', '⏱'], ['timer', 'Timers', '⏲']], tab);
  if (tab === 'world') {
    const Z: [string, string][] = [['Cairo', 'Africa/Cairo'], ['Dubai', 'Asia/Dubai'], ['Riyadh', 'Asia/Riyadh'], ['London', 'Europe/London'], ['New York', 'America/New_York'], ['Tokyo', 'Asia/Tokyo']];
    const row = () => Z.map(([n, z]) => { const t = new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); return `<div class="row wc"><span><small>${n === 'Cairo' ? 'Here' : ''}</small><b>${n}</b></span><b class="wct">${t}</b></div>`; }).join('');
    ph.page('World Clock', `<div class="list wcl">${row()}</div>`, { tabs, noBack: true });
    let acc = 0; ph.onTick = dt => { acc += dt; if (acc > 1) { acc = 0; const l = ph.appEl.querySelector('.wcl'); if (l) l.innerHTML = row(); } };
  } else if (tab === 'stopwatch') {
    ph.page('Stopwatch', `<div class="swt">${fmt(sw.t, true)}</div><div class="swb"><button class="sec" data-f data-fid="swl" data-l>${sw.on ? 'Lap' : 'Reset'}</button><button class="${sw.on ? 'stop' : 'go'}" data-f data-fid="sws" data-s>${sw.on ? 'Stop' : 'Start'}</button></div>
      <div class="list">${sw.laps.map((l, i) => `<div class="row"><span>Lap ${sw.laps.length - i}</span><b>${fmt(l, true)}</b></div>`).join('')}</div>`, { tabs, noBack: true });
    ph.on('[data-s]', () => { sw.on = !sw.on; ph.refresh(); });
    ph.on('[data-l]', () => { if (sw.on) sw.laps.unshift(sw.t); else { sw.t = 0; sw.laps = []; } ph.refresh(); });
    ph.onTick = () => { const el = ph.appEl.querySelector('.swt'); if (el) el.textContent = fmt(sw.t, true); };
  } else {
    ph.page('Timers', tm.on || tm.left > 0 ? `<div class="swt">${fmt(tm.left)}</div><div class="swb"><button class="sec" data-f data-fid="tmc" data-c>Cancel</button><button class="${tm.on ? 'stop' : 'go'}" data-f data-fid="tmp" data-p>${tm.on ? 'Pause' : 'Resume'}</button></div>`
      : `<p class="psub">Start a timer</p><div class="tmgrid">${[1, 2, 3, 5, 10, 15, 30, 60].map(m => `<button data-f data-fid="tm${m}" data-m="${m}"><b>${m}</b><small>min</small></button>`).join('')}</div>`, { tabs, noBack: true });
    ph.on('[data-m]', el => { tm.total = tm.left = +el.dataset.m! * 60; tm.on = true; ph.refresh(); });
    ph.on('[data-c]', () => { tm.on = false; tm.left = 0; ph.refresh(); });
    ph.on('[data-p]', () => { tm.on = !tm.on; ph.refresh(); });
    ph.onTick = () => { const el = ph.appEl.querySelector('.swt'); if (el) el.textContent = fmt(tm.left); if (!tm.on && tm.left <= 0 && el) ph.refresh(); };
  }
  ph.on('[data-tab]', el => ph.swap(() => clock(ph, el.dataset.tab as 'world')));
}

// ================================================================================================ CALCULATOR
function calculator(ph: Phone) {
  let cur = '0', acc: number | null = null, op: string | null = null, fresh = true;
  const ops: Record<string, (a: number, b: number) => number> = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
  const show = (n: number) => !isFinite(n) ? 'Error' : String(Math.abs(n) >= 1e12 || (Math.abs(n) < 1e-7 && n !== 0) ? n.toExponential(5) : +n.toPrecision(10));
  const keys = ['AC', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '='];
  ph.appEl.innerHTML = `<div class="calc"><div class="cdisp">0</div><div class="ckeys">${keys.map(k => `<button data-f data-fid="c${keys.indexOf(k)}" data-ck="${k}" class="${'÷×−+='.includes(k) ? 'op' : 'AC±%'.includes(k) && k.length ? (['AC', '±', '%'].includes(k) ? 'fn' : '') : ''} ${k === '0' ? 'zero' : ''}">${k}</button>`).join('')}</div></div>`;
  const disp = ph.appEl.querySelector<HTMLElement>('.cdisp')!;
  const paint = () => { disp.textContent = cur.length > 9 ? show(+cur) : cur; disp.style.fontSize = cur.length > 7 ? '2.1em' : ''; ph.appEl.querySelectorAll<HTMLElement>('[data-ck]').forEach(b => b.classList.toggle('sel', b.dataset.ck === op && fresh)); const ac = ph.appEl.querySelector('[data-ck="AC"]'); if (ac) ac.textContent = cur !== '0' && !fresh ? 'C' : 'AC'; };
  const press = (k: string) => {
    if (/^[0-9]$/.test(k)) { cur = fresh || cur === '0' ? k : cur.length < 12 ? cur + k : cur; fresh = false; }
    else if (k === '.') { if (fresh) { cur = '0.'; fresh = false; } else if (!cur.includes('.')) cur += '.'; }
    else if (k === 'AC') { if (cur !== '0' && !fresh) { cur = '0'; fresh = true; } else { cur = '0'; acc = null; op = null; fresh = true; } }
    else if (k === '±') { cur = cur.startsWith('-') ? cur.slice(1) : cur === '0' ? '0' : '-' + cur; }
    else if (k === '%') { cur = show(+cur / 100); }
    else if (k in ops || k === '=') {
      if (op && acc !== null && !fresh) { const r = ops[op](acc, +cur); cur = show(r); acc = r; } else acc = +cur;
      op = k === '=' ? null : k; fresh = true; if (k === '=') acc = null;
    }
    paint();
  };
  ph.appEl.querySelectorAll<HTMLElement>('[data-ck]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); press(b.dataset.ck!); }));
  const KEYMAP: Record<string, string> = { '+': '+', '-': '−', '*': '×', 'x': '×', '/': '÷', '=': '=', Enter: '=', '%': '%', '.': '.', ',': '.', Delete: 'AC', c: 'AC' };
  ph.keyHook = e => {
    if (/^[0-9]$/.test(e.key)) { press(e.key); return true; }
    if (e.key === 'Backspace' && !fresh && cur !== '0') { cur = cur.length > 1 ? cur.slice(0, -1) : '0'; paint(); return true; }
    const k = KEYMAP[e.key]; if (k && !(e.key === 'Enter' && ph.appEl.querySelector('.pf') && !(ph.appEl.querySelector('.pf') as HTMLElement).dataset.ck)) { press(k); return true; }
    return false;
  };
}

// ================================================================================================ NOTES
function notes(ph: Phone) {
  const n = [...ph.d.notes].sort((a, b) => b.at - a.at);
  ph.page('Notes', n.length ? `<div class="list">${n.map(x => `<button class="row note" data-f data-fid="n-${x.id}" data-n="${x.id}"><span><b>${esc(x.text.split('\n')[0].slice(0, 40) || 'New Note')}</b><small>${ago(x.at)} · ${esc(x.text.split('\n').slice(1).join(' ').slice(0, 40) || 'No additional text')}</small></span></button>`).join('')}</div>` : '<div class="emptybig"><b>No notes</b><p>Write down a gym plan, a shopping list, anything.</p></div>',
    { noBack: true, right: '<button data-f data-fid="nnew" data-new title="New note">✎</button>' });
  ph.on('[data-n]', el => ph.go(() => note(ph, el.dataset.n!)));
  ph.on('[data-new]', () => { const x = { id: 'n' + Date.now().toString(36), text: '', at: Date.now() }; ph.d.notes.push(x); ph.save(); ph.go(() => note(ph, x.id)); });
}
function note(ph: Phone, id: string) {
  const x = ph.d.notes.find(n => n.id === id); if (!x) { ph.back(); return; }
  ph.page('', `<textarea class="ntext" maxlength="4000" placeholder="Start typing…">${esc(x.text)}</textarea>`, { cls: 'notep', right: '<button data-f data-fid="ndel" data-del>Delete</button>' });
  const ta = ph.appEl.querySelector<HTMLTextAreaElement>('.ntext')!;
  ta.addEventListener('input', () => { x.text = ta.value; x.at = Date.now(); ph.save(); });
  ph.on('[data-del]', el => { if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Sure?'; return; } ph.d.notes = ph.d.notes.filter(n => n !== x); ph.save(); ph.back(); });
  const back = ph.appEl.querySelector('[data-back]'); back?.addEventListener('click', () => { if (!x.text.trim()) { ph.d.notes = ph.d.notes.filter(n => n !== x); ph.save(); } }, { capture: true });
  setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 60);
}

// ================================================================================================ SETTINGS
function settings(ph: Phone) {
  const s = ph.d.set;
  ph.page('Settings', `<div class="set">
    <div class="setcard me"><span class="av" style="--s:3.4em;background:#334155">😎</span><span><b>Me</b><small>iPhone 18 Pro Max · Cosmic Orange · 1 TB</small></span></div>
    <p class="setlab">WALLPAPER</p><div class="walls">${WALLS.map((w, i) => `<button data-f data-fid="wl${i}" data-w="${i}" class="${!s.wallImg && s.wall === i ? 'on' : ''}" style="background:${w}" title="${WALL_NAMES[i]}"></button>`).join('')}${s.wallImg && ph.photo(s.wallImg) ? `<button class="on" data-f data-fid="wlp" data-w="-1" style="background:url(${ph.photo(s.wallImg)!.url}) center/cover" title="Your photo"></button>` : ''}</div>
    <p class="setnote">Tip: any photo can be your wallpaper (Photos › Wallpaper).</p>
    <p class="setlab">SOUNDS & FOCUS</p>
    <div class="setcard"><label class="setrow"><span>🌙 Do Not Disturb</span><input type="checkbox" class="sw" data-dnd ${s.dnd ? 'checked' : ''}></label>
    <label class="setrow"><span>🔔 Ringer & alerts</span><input type="range" min="0" max="1.5" step="0.1" value="${s.ring}" data-ring></label>
    <button class="setrow setlink" data-f data-fid="tones" data-tones><span>🎵 Ringtone</span><b>${esc(toneName(s.tone))} ›</b></button>
    <label class="setrow"><span>📞 Call volume</span><input type="range" min="0.2" max="1.2" step="0.1" value="${s.voice}" data-voice></label></div>
    <p class="setlab">CHAT AI</p>
    <div class="setcard"><label class="setrow"><span>🧠 People answer with AI</span><input type="checkbox" class="sw" data-ai ${AI.on ? 'checked' : ''}></label>
    <div class="setrow"><span>Status</span><b data-aist></b></div></div>
    <p class="setnote">Everyone in the game reads what you say or text and answers in their own words. A small AI model (Qwen2.5 0.5B) runs on this PC's graphics chip: no account, nothing is sent anywhere. Off: people answer with written lines.</p>
    <p class="setlab">STORAGE</p>
    <div class="setcard"><div class="setrow"><span>Photos</span><b>${ph.photos.length}</b></div><div class="setrow"><span>Messages</span><b>${Object.values(ph.d.threads).reduce((a, t) => a + t.length, 0)}</b></div><div class="setrow"><span>Notes</span><b>${ph.d.notes.length}</b></div></div>
    <p class="setlab">ABOUT</p>
    <div class="setcard"><div class="setrow"><span>Shortcut</span><b>I opens and closes the phone</b></div><div class="setrow"><span>Moving</span><b>WASD still walks and drives</b></div><div class="setrow"><span>Keys</span><b>Arrows · Enter · Esc back</b></div></div>
    <div class="vlist"><button class="danger" data-f data-fid="reset" data-reset>Erase All Content and Settings</button></div></div>`, { noBack: true });
  ph.on('[data-w]', el => { const i = +el.dataset.w!; if (i >= 0) { s.wall = i; delete s.wallImg; } ph.save(); ph.refresh(); });
  const q = <T extends HTMLElement>(sel: string) => ph.appEl.querySelector<T>(sel)!;
  q<HTMLInputElement>('[data-ai]').addEventListener('change', e => { AI.setOn((e.target as HTMLInputElement).checked); });
  const st = q<HTMLElement>('[data-aist]');
  const showAI = () => { st.textContent = aiStatus(); };
  showAI(); const off = AI.watch(() => { if (!st.isConnected) { off(); return; } showAI(); });
  q<HTMLInputElement>('[data-dnd]').addEventListener('change', e => { s.dnd = (e.target as HTMLInputElement).checked; ph.save(); });
  q<HTMLInputElement>('[data-ring]').addEventListener('change', e => { s.ring = +(e.target as HTMLInputElement).value; ph.save(); ph.sound('note'); });
  q<HTMLInputElement>('[data-voice]').addEventListener('change', e => { s.voice = +(e.target as HTMLInputElement).value; ph.save(); });
  ph.on('[data-tones]', () => ph.go(() => tones(ph)));
  ph.on('[data-reset]', el => {
    if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'This erases photos, messages and notes. Tap again.'; return; }
    ph.wipe();
  });
}

/** The chat AI's state, in a few words. */
function aiStatus() {
  switch (AI.state) {
    case 'ready': return 'On · running on this PC';
    case 'loading': return `Loading · ${Math.round(AI.progress * 100)}%`;
    case 'idle': return 'Starting…';
    case 'off': return 'Off';
    case 'unsupported': return 'Can\'t run in this browser (no WebGPU)';
    default: return 'Stopped · switch it off and on to retry';
  }
}

/** Settings › Ringtone: your own ringtones (the files in the game's ringtones folder) and the built-in ones.
 *  Tap one to hear it and pick it; the phone rings with it whenever someone calls. */
let toneFiles: string[] = [], toneRead = false;
function tones(ph: Phone) {
  const s = ph.d.set, cur = s.tone ?? RINGTONES[0].id;
  const row = (id: string, fid: string, name: string, extra = '') => `<button class="setrow setlink" data-f data-fid="t-${fid}" data-tone="${esc(id)}"><span>${id === cur ? '✓ ' : '　'}${esc(name)}${extra}</span><b>${id === cur ? '♫' : ''}</b></button>`;
  const gone = toneRead && isFileTone(cur) && !toneFiles.includes(cur.slice(5)) ? `<p class="setnote">"${esc(toneName(cur))}" isn't in the ringtones folder any more, so calls ring with ${esc(RINGTONES[0].name)} until you pick another.</p>` : '';
  ph.page('Ringtone', `<div class="set"><p class="setlab">MY RINGTONES</p>
    ${toneFiles.length ? `<div class="setcard">${toneFiles.map((f, i) => row('file:' + f, 'f' + i, toneName('file:' + f))).join('')}</div>` : ''}${gone}
    <p class="setnote">${toneFiles.length ? 'Your ringtone files.' : toneRead ? 'None yet.' : 'Reading the ringtones folder…'} Put ringtone files you own (M4R, M4A, MP3, WAV, OGG…) in the game's ringtones folder, app › public › ringtones, and they show up here.</p>
    <p class="setlab">BUILT-IN</p><div class="setcard">${RINGTONES.map(r => row(r.id, r.id, r.name, r.id === RINGTONES[0].id ? ' (Default)' : '')).join('')}</div>
    <p class="setnote">Plays when someone calls. Tap a tone to hear it.</p></div>`);
  ph.on('[data-tone]', el => { s.tone = el.dataset.tone!; ph.save(); ph.ringtone(s.tone); ph.refresh(); });
  // the folder is read fresh each time: show what's in it now
  const page = ph.appEl.firstElementChild;
  void myTones().then(list => {
    const same = toneRead && list.join('\n') === toneFiles.join('\n'); toneFiles = list; toneRead = true;
    if (!same && ph.appEl.firstElementChild === page && page?.isConnected) ph.refresh();
  });
}

export const appScreens = { camera, photos, maps, music, weather: weatherApp, clock: (ph: Phone) => clock(ph), calculator, notes, settings, health: healthScreen };
