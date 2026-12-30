// The game's chat AI: a small language model (Qwen2.5 0.5B Instruct, Apache-2.0) that runs on this computer's
// graphics chip through WebGPU (WebLLM). No account, no key, nothing sent anywhere: the model files are served by
// the game's own local server from game/ai. It runs in a web worker so the game keeps drawing while it thinks.
// Everyone in the game uses it: talk to people face to face, the phone's chats, the group chat, table talk.
// If this browser can't run it (no WebGPU) or it's switched off in Settings, people answer with written lines.
import type { WebWorkerMLCEngine, ChatCompletionMessageParam, AppConfig, InitProgressReport } from '@mlc-ai/web-llm';

const MODEL = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC';
const LIB = 'Qwen2-0.5B-Instruct-q4f16_1_cs1k-webgpu.wasm';

export type AIState = 'off' | 'idle' | 'loading' | 'ready' | 'unsupported' | 'error';
export interface Turn { role: 'user' | 'assistant'; content: string }
export interface Ask {
  system: string;
  turns: Turn[];
  /** 'talk': somebody is waiting for this answer. 'ambient': background chatter, dropped if anything else needs the AI. */
  kind?: 'talk' | 'ambient';
  maxTokens?: number;
  temperature?: number;
}
interface Job { ask: Ask; done: (s: string | null) => void; at: number }

class LocalAI {
  state: AIState = localStorage.getItem('tlt-ai') === 'off' ? 'off' : 'idle';
  progress = 0; note = '';
  private engine: WebWorkerMLCEngine | null = null;
  private worker: Worker | null = null;
  private loading: Promise<boolean> | null = null;
  /** Times the graphics chip dropped the model this session and it was started again. */
  private restarts = 0;
  private queue: Job[] = []; private running: Job | null = null;
  private subs = new Set<() => void>();

  /** Called whenever the state or loading progress changes (the phone's Settings shows it). */
  watch(f: () => void) { this.subs.add(f); return () => this.subs.delete(f); }
  private emit() { for (const f of this.subs) { try { f(); } catch { /* a closed screen */ } } }

  get on() { return this.state !== 'off'; }
  /** Writing an answer right now (the game draws fewer frames meanwhile, so the graphics chip can think). */
  get busy() { return !!this.running; }
  /** Someone is waiting for this answer (not background chatter). */
  get busyTalk() { return !!this.running && (this.running.ask.kind ?? 'talk') === 'talk'; }
  get ready() { return this.state === 'ready'; }
  /** Will an answer come from the AI (now or once it has loaded)? */
  get usable() { return this.state === 'ready' || this.state === 'loading' || this.state === 'idle'; }

  setOn(on: boolean) {
    localStorage.setItem('tlt-ai', on ? 'on' : 'off');
    if (!on) { this.state = 'off'; this.note = ''; this.flush(); this.emit(); return; }
    if (this.state === 'off' || this.state === 'error') { this.restarts = 0; this.state = this.engine ? 'ready' : 'idle'; this.note = ''; this.emit(); void this.load(); }
  }

  /** Start the model (once). Resolves true when it can answer. */
  load(): Promise<boolean> {
    if (this.state === 'off') return Promise.resolve(false);
    if (this.engine) return Promise.resolve(true);
    if (this.loading) return this.loading;
    this.loading = (async () => {
      this.state = 'loading'; this.progress = 0; this.note = 'Waking up the AI…'; this.emit();
      try {
        const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu;
        const adapter = gpu ? await gpu.requestAdapter() : null;
        if (!adapter) { this.fail('unsupported', 'This browser has no WebGPU, so the AI can\'t run here.'); return false; }
        if (!adapter.features.has('shader-f16')) { this.fail('unsupported', 'This graphics chip can\'t run the AI model (no 16-bit shaders).'); return false; }
        const base = new URL('ai/', location.href).href;
        const appConfig: AppConfig = {
          model_list: [{ model: `${base}${MODEL}/resolve/main/`, model_id: MODEL, model_lib: `${base}libs/${LIB}`, low_resource_required: true, vram_required_MB: 944.62, overrides: { context_window_size: 2048 } }],
        };
        const { CreateWebWorkerMLCEngine } = await import('@mlc-ai/web-llm');
        const worker = this.worker = new Worker(new URL('./aiworker.ts', import.meta.url), { type: 'module' });
        this.engine = await CreateWebWorkerMLCEngine(worker, MODEL, {
          appConfig,
          initProgressCallback: (r: InitProgressReport) => { this.progress = r.progress; this.note = r.text; this.emit(); },
        });
        if ((this.state as AIState) === 'off') return false;
        this.state = 'ready'; this.progress = 1; this.note = this.restarts ? 'Ready again · running on this PC' : 'Ready · running on this PC'; this.emit();
        this.pump();
        return true;
      } catch (e) {
        console.warn('chat AI failed to start', e);
        this.loading = null;
        // right after the chip dropped the model, the browser can refuse the chip for a little while: wait and try again
        if (this.restarts > 0 && (this.state as AIState) !== 'off') { this.crashed(); return false; }
        this.fail('error', 'The AI couldn\'t start on this graphics chip. People answer with written lines. Switch it off and on in Settings to try again.');
        return false;
      } finally { this.loading = null; }
    })();
    return this.loading;
  }
  private fail(s: AIState, note: string) { this.drop(); this.state = s; this.note = note; this.flush(); this.emit(); }
  /** Let go of the model and its worker, which frees the graphics memory it held. */
  private drop() {
    const e = this.engine; this.engine = null;
    void e?.unload().catch(() => { /* already gone */ });
    this.worker?.terminate(); this.worker = null;
  }
  /**
   * The graphics chip dropped the model (on a laptop it shares the computer's memory, and when that runs short the
   * browser takes the chip back). Start it again a couple of times; people answer with written lines meanwhile.
   */
  private crashed() {
    this.drop();
    if (this.state === 'off') return;
    if (++this.restarts > 3) { this.fail('error', 'The AI keeps stopping: the graphics chip is short on memory. People answer with written lines. Switch it off and on to try again.'); return; }
    this.state = 'idle'; this.note = 'The graphics chip dropped the AI. Starting it again…'; this.emit();
    const wait = [3000, 10000, 25000][this.restarts - 1]; // give the browser time to hand the chip back
    setTimeout(() => { if (this.state === 'idle') void this.load().then(ok => { if (ok) this.pump(); }); }, wait);
  }
  private flush() { const q = this.queue; this.queue = []; for (const j of q) j.done(null); }

  /** One reply. null when the AI can't answer (off, unsupported, failed, or a background line that got dropped). */
  reply(ask: Ask): Promise<string | null> {
    if (!this.usable) return Promise.resolve(null);
    return new Promise(done => {
      const job: Job = { ask, done, at: performance.now() };
      if ((ask.kind ?? 'talk') === 'talk') {
        // somebody is waiting: jump the queue, and cut off background chatter that's being written right now
        this.queue = this.queue.filter(j => { if ((j.ask.kind ?? 'talk') === 'ambient') { j.done(null); return false; } return true; });
        this.queue.push(job);
        if (this.running && (this.running.ask.kind ?? 'talk') === 'ambient') void this.engine?.interruptGenerate();
      } else {
        if (this.queue.length || (this.running && (this.running.ask.kind ?? 'talk') === 'talk')) { done(null); return; } // busy: skip the chatter
        this.queue.push(job);
      }
      if (!this.engine) void this.load().then(ok => { if (ok) this.pump(); });
      else this.pump();
    });
  }

  private async pump() {
    if (this.running || !this.engine || !this.queue.length) return;
    const job = this.queue.shift()!;
    if ((job.ask.kind ?? 'talk') === 'ambient' && performance.now() - job.at > 8000) { job.done(null); this.pump(); return; }
    this.running = job;
    try {
      const messages: ChatCompletionMessageParam[] = [{ role: 'system', content: job.ask.system }, ...merge(job.ask.turns)];
      const r = await this.engine.chat.completions.create({
        messages, max_tokens: job.ask.maxTokens ?? 64, temperature: job.ask.temperature ?? 0.7, top_p: 0.9,
        frequency_penalty: 0.4, presence_penalty: 0.2, stream: false,
      });
      const text = r.choices[0]?.message?.content ?? '';
      job.done(r.choices[0]?.finish_reason === 'abort' ? null : text || null);
    } catch (e) {
      console.warn('chat AI reply failed', e);
      job.done(null);
      const msg = String((e as Error)?.message ?? e);
      // after a lost device every call fails ("already been disposed", "Model not loaded"): start over rather than stay broken
      if (/disposed|not loaded|device|lost|OOM|memory|reload/i.test(msg)) this.crashed();
    } finally { this.running = null; this.pump(); }
  }
}

/** The model wants user/assistant turns to alternate: join neighbours that share a role. */
function merge(turns: Turn[]): ChatCompletionMessageParam[] {
  const out: Turn[] = [];
  for (const t of turns) { const last = out[out.length - 1]; if (last && last.role === t.role) last.content += '\n' + t.content; else out.push({ ...t }); }
  while (out.length && out[0].role === 'assistant') out.shift(); // a conversation starts with somebody talking to them
  return out as ChatCompletionMessageParam[];
}

export const AI = new LocalAI();

/** Tidy what the model wrote into one or two spoken sentences in character (or null if it went off the rails). */
export function tidy(raw: string | null, name: string, maxLen = 220): string | null {
  if (!raw) return null;
  let s = raw.replace(/\r/g, '').trim();
  s = s.split(/\n+/).map(x => x.trim()).filter(Boolean)[0] ?? ''; // first line only
  const first = name.split(' ')[0];
  s = s.replace(new RegExp(`^(\\*\\*)?(${escapeRe(name)}|${escapeRe(first)}|me|you|assistant)(\\*\\*)?\\s*[:：-]\\s*`, 'i'), ''); // "Mom: ..."
  s = s.replace(new RegExp(`^(${escapeRe(name)}|${escapeRe(first)}|${escapeRe(name.replace(/^The /i, ''))}),\\s+`, 'i'), ''); // talking to themselves by name
  s = s.replace(/^[a-z]/, c => c.toUpperCase());
  s = s.replace(/\*[^*]{1,60}\*/g, ' ').replace(/\([^)]{1,60}\)/g, ' ').replace(/\[[^\]]{1,60}\]/g, ' '); // *smiles* (laughs) [sighs]
  s = s.replace(/^["“”'`]+|["“”'`]+$/g, '').replace(/\s+/g, ' ').trim();
  if (/\b(as an ai|language model|i'?m an ai|i am an ai|assistant|openai|qwen|alibaba|chatbot|pretend|role-?play|fictional|virtual|physical (body|frame)|i don'?t have a (body|physical))\b/i.test(s)) return null;
  if (!/[a-z\u0600-\u06ff]/i.test(s) && !/[\p{Extended_Pictographic}]/u.test(s)) return null;
  if (gibberish(s)) return null;
  // keep at most two sentences, leaving out help-desk lines a real person wouldn't say
  const parts = (s.match(/[^.!?…]+[.!?…]+["”']?|[^.!?…]+$/g) ?? [s]).map(x => x.trim()).filter(x => x && !HELPDESK.test(x));
  if (!parts.length) return null;
  s = parts.slice(0, 2).join(' ').replace(/\s+/g, ' ').trim();
  if (s.length > maxLen) { const cut = s.slice(0, maxLen); s = cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).replace(/[,;:]$/, '') + '…'; }
  return s.length >= 1 ? s : null;
}
// The small model sometimes slides into made-up words. Real English almost always has a few of these in it.
const COMMON = new Set(('the a an i you he she we they it is are was were be been am do does did don\'t not no yes yeah to of in on at for with from by and or but so if then ' +
  'my your his her our their me him us them this that these those what why how when where who which can could will would should just now here there ' +
  'have has had get got go going come came want know think see look like love good great fine ok okay sure right well too very really all some more ' +
  'one two time day night today tonight eat food bro mom dad habibi please thanks thank sorry hey hi hello oh ha haha lol yo man up out about let\'s i\'m it\'s ' +
  'you\'re that\'s what\'s can\'t won\'t didn\'t isn\'t make take give tell said say need again still never always much many little big new old nice').split(' '));
const HELPDESK = /\b(how (can|may) i (help|assist)|what can i do for you( today)?|is there anything (else )?i can|could you (please )?(clarify|provide|explain)|more (context|details|information)|i'?m not sure what you mean|i (can'?t|cannot) help (you )?with|i'?m (sorry|afraid),? (but )?i (can'?t|cannot|don'?t|am unable)|i'?m (here|happy) to (help|assist)|feel free to|let me know if)\b/i;
function gibberish(s: string) {
  const words = s.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length < 4) return false;
  const known = words.filter(w => COMMON.has(w)).length;
  return known / words.length < 0.2;
}
function escapeRe(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
/** Emoji and symbols make the speech voices read out their names: leave them out of what's spoken. */
export function speakable(s: string) { return s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim(); }
