import { defineConfig, type Plugin } from 'vite';
import { readdirSync, writeFileSync, existsSync, mkdirSync, statSync, createReadStream } from 'node:fs';
import { join, normalize, extname } from 'node:path';

// The in-game music library reads music/index.json (the songs in the music folder) and the phone's ringtone picker
// reads ringtones/index.json (your own ringtones in the ringtones folder). In dev they are answered live from public/;
// the build writes them next to the copied files. (The desktop launcher answers them live too, so new files show up
// without a rebuild.)
const AUDIO = /\.(mp3|m4a|m4r|aac|wav|ogg|oga|opus|flac|webm)$/i;
const FOLDERS = ['music', 'ringtones'];
const songs = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter(f => AUDIO.test(f)).sort((a, b) => a.localeCompare(b)) : []);
function musicList(): Plugin {
  return {
    name: 'music-list',
    configureServer(server) {
      for (const f of FOLDERS) server.middlewares.use(`/${f}/index.json`, (_req, res) => { res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(songs(join(server.config.publicDir, f)))); });
      server.middlewares.use((req, res, next) => { if (/\.m4r$/i.test((req.url ?? '').split('?')[0])) res.setHeader('Content-Type', 'audio/mp4'); next(); }); // iPhone ringtones: AAC audio
    },
    closeBundle() {
      for (const f of FOLDERS) {
        const out = join(import.meta.dirname, 'dist', f); if (!existsSync(out)) mkdirSync(out, { recursive: true });
        writeFileSync(join(out, 'index.json'), JSON.stringify(songs(join(import.meta.dirname, 'public', f))));
      }
    },
  };
}

// The local chat AI (game/ai: the model files and its WebGPU runtime) is served from this computer only, at /ai/.
// It lives outside public/ so the build doesn't copy 280 MB into dist; the launcher serves the same folder.
// The AI library asks for files as <model>/resolve/main/<file> (the Hugging Face layout): that part is dropped here.
const AI_DIR = join(import.meta.dirname, '..', 'ai');
const AI_TYPES: Record<string, string> = { '.json': 'application/json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.txt': 'text/plain' };
function localAI(): Plugin {
  return {
    name: 'local-ai',
    configureServer(server) {
      server.middlewares.use('/ai/', (req, res) => {
        const rel = decodeURIComponent((req.url ?? '/').split('?')[0]).replace('/resolve/main/', '/');
        const file = normalize(join(AI_DIR, rel));
        const st = file.startsWith(AI_DIR) && existsSync(file) ? statSync(file) : null;
        if (!st?.isFile()) { res.statusCode = 404; res.end('Not found'); return; }
        res.setHeader('Content-Type', AI_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream');
        res.setHeader('Content-Length', String(st.size)); res.setHeader('Cache-Control', 'no-cache');
        createReadStream(file).pipe(res);
      });
    },
  };
}

// Local-only build. Never deployed (see project rules).
export default defineConfig({
  base: './',
  plugins: [musicList(), localAI()],
  server: { host: '127.0.0.1', port: 5173, strictPort: false },
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 8000 },
});
