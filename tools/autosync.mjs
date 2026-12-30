// Keeps this folder and its GitHub repository in step, by itself:
//  - pulls from GitHub every 5 minutes (and at start),
//  - watches the game's files; a minute after you stop changing them it regenerates README.md, commits and pushes.
// Private and copyrighted files never go up: .gitignore keeps them out, and this script double-checks before every
// commit (and refuses files over 50 MB). Started at logon by the "TheLastTenant AutoSync" scheduled task; stop it
// with:  schtasks /End /TN "TheLastTenant AutoSync"   Log: tools/autosync.log
import { watch, appendFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOG = join(ROOT, 'tools', 'autosync.log');
const QUIET_MS = 60_000, PULL_MS = 5 * 60_000;
const NEVER = [/\.mp4$/i, /\.mov$/i, /^study\//, /^granny/i, /^iOS-26-Ringtones\//, /^ai\//, /^app\/public\/music\/.+\.(mp3|m4a|wav|ogg|flac|aac|opus)$/i, /^app\/public\/ringtones\/.+\.(m4r|mp3|m4a|wav|ogg|flac|aac|opus)$/i, /(^|\/)\.env/];
const IGNORE_EVENTS = /(^|[\\/])(\.git|node_modules|dist)([\\/]|$)|autosync\.log$|README\.md$/;

const log = m => { const line = `${new Date().toISOString()} ${m}\n`; try { appendFileSync(LOG, line); } catch { /* log not writable */ } };
const git = (...args) => new Promise((res, rej) => execFile('git', args, { cwd: ROOT, maxBuffer: 1 << 24 }, (e, out, err) => (e ? rej(new Error((err || e.message).trim())) : res(out.trim()))));
const node = (...args) => new Promise((res, rej) => execFile(process.execPath, args, { cwd: ROOT }, e => (e ? rej(e) : res())));

let busy = false, timer = null, again = false;

async function pull() {
  try { const out = await git('pull', '--rebase', '--autostash', '--quiet'); if (out) log('pulled: ' + out); }
  catch (e) { log('pull failed: ' + e.message); try { await git('rebase', '--abort'); } catch { /* no rebase in progress */ } }
}

async function sync() {
  if (busy) { again = true; return; }
  busy = true;
  try {
    await node(join(ROOT, 'tools', 'readme.mjs')).catch(e => log('readme failed: ' + e.message));
    await git('add', '-A');
    const staged = (await git('diff', '--cached', '--name-only')).split('\n').filter(Boolean);
    if (!staged.length) return;
    const bad = staged.filter(f => NEVER.some(r => r.test(f)) || (() => { try { return statSync(join(ROOT, f)).size > 50 * 1024 * 1024; } catch { return false; } })());
    if (bad.length) { await git('reset', '--quiet', '--', ...bad); log('kept out (private, copyrighted or too big): ' + bad.join(', ')); }
    const left = (await git('diff', '--cached', '--name-only')).split('\n').filter(Boolean);
    if (!left.length) return;
    const names = left.map(f => f.split('/').pop());
    const msg = `Update ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` and ${names.length - 4} more` : ''}\n\nAuto-synced by tools/autosync.mjs.`;
    await git('commit', '--quiet', '-m', msg);
    await pull();
    await git('push', '--quiet');
    log(`pushed ${left.length} file(s): ${names.slice(0, 8).join(', ')}`);
  } catch (e) { log('sync failed: ' + e.message); }
  finally { busy = false; if (again) { again = false; schedule(); } }
}

function schedule() { clearTimeout(timer); timer = setTimeout(sync, QUIET_MS); }

watch(ROOT, { recursive: true }, (_ev, file) => { if (file && !IGNORE_EVENTS.test(file)) schedule(); });
log('autosync started');
await pull();
schedule(); // catch anything changed while it wasn't running
setInterval(pull, PULL_MS);
