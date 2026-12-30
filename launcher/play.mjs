// Game launcher: serves the built game (app/dist) on this computer only (127.0.0.1) and opens it in its own
// app-style browser window. The page pings the launcher every few seconds; once the window has been closed
// for ~90 s the launcher quits by itself. Nothing is sent anywhere else. It also serves the chat AI's files (game/ai),
// which the game runs on this computer's graphics chip.
import { createServer } from 'node:http';
import { readFile, stat, readdir } from 'node:fs/promises';
import { existsSync, createReadStream } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, normalize, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist');
const PUB = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'public');
const AI = join(dirname(fileURLToPath(import.meta.url)), '..', 'ai');
const AI_TYPES = { '.json': 'application/json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.txt': 'text/plain' };
const AUDIO = /\.(mp3|m4a|m4r|aac|wav|ogg|oga|opus|flac|webm)$/i;
const FOLDERS = ['music', 'ringtones']; // the music library and your own phone ringtones
const PORT = 5199, URL_ = `http://127.0.0.1:${PORT}/`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.m4r': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac', '.webm': 'audio/webm' };
const PING = `<script>setInterval(()=>fetch('/__ping').catch(()=>{}),4000);fetch('/__ping');</script>`;

function openWindow() {
  const edge = ['ProgramFiles(x86)', 'ProgramFiles'].map(v => process.env[v] && join(process.env[v], 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(p => p && existsSync(p));
  const chrome = ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].map(v => process.env[v] && join(process.env[v], 'Google', 'Chrome', 'Application', 'chrome.exe')).find(p => p && existsSync(p));
  const exe = edge ?? chrome;
  if (exe) spawn(exe, [`--app=${URL_}`, '--start-maximized', '--autoplay-policy=no-user-gesture-required'], { detached: true, stdio: 'ignore' }).unref();
  else spawn('cmd', ['/c', 'start', '', URL_], { detached: true, stdio: 'ignore' }).unref();
}

let last = Date.now();
const server = createServer(async (req, res) => {
  last = Date.now();
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (path === '/__ping') { res.writeHead(204).end(); return; }
  if (path.startsWith('/ai/')) { // the local chat AI (game/ai): model files + WebGPU runtime, served from this computer only
    const f = normalize(join(AI, path.slice(4).replace('/resolve/main/', '/')));
    const st = f.startsWith(AI) ? await stat(f).catch(() => null) : null;
    if (!st?.isFile()) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': AI_TYPES[extname(f).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
    createReadStream(f).pipe(res); return;
  }
  const listed = FOLDERS.find(f => path === `/${f}/index.json`);
  if (listed) { // the music library / your ringtones: every audio file in dist/<folder> and public/<folder>, read fresh each time
    const list = new Set();
    for (const d of [join(ROOT, listed), join(PUB, listed)]) { try { for (const f of await readdir(d)) if (AUDIO.test(f)) list.add(f); } catch { /* folder missing */ } }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify([...list].sort((a, b) => a.localeCompare(b)))); return;
  }
  const file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try {
    let src = file;
    if (!(await stat(file).catch(() => null))?.isFile()) { // a song or ringtone you dropped in public/ but haven't built yet
      const alt = normalize(join(PUB, path)), dir = FOLDERS.find(f => path.startsWith(`/${f}/`));
      if (dir && alt.startsWith(join(PUB, dir)) && (await stat(alt).catch(() => null))?.isFile()) src = alt; else throw new Error('not a file');
    }
    let body = await readFile(src);
    if (file.endsWith('index.html')) body = Buffer.from(body.toString('utf8').replace('</body>', PING + '</body>'));
    res.writeHead(200, { 'Content-Type': TYPES[extname(src).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', 'Accept-Ranges': 'none' }).end(body);
  } catch { res.writeHead(404).end('Not found'); }
});

server.on('error', e => {
  if (e.code === 'EADDRINUSE') { openWindow(); process.exit(0); } // already running: just open another window
  throw e;
});
server.listen(PORT, '127.0.0.1', () => {
  openWindow();
  // minimised windows may only ping once a minute, so allow 90 s of silence before quitting
  setInterval(() => { if (Date.now() - last > 90000) process.exit(0); }, 5000);
});
