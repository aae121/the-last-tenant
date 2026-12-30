// Touch-screen controls, two-handed like most mobile games: the joystick in the bottom-left corner moves you, and a drag
// anywhere else on the screen (invisible, no control drawn) turns the view. Buttons sit on top for every action.
// They switch on the moment the screen is touched, and hide again if a mouse is used.
import type { Player } from './player';
import type { Game } from './game';
import type { UI } from './ui';

const key = (code: string) => { dispatchEvent(new KeyboardEvent('keydown', { code, key: code })); dispatchEvent(new KeyboardEvent('keyup', { code, key: code })); };

export class Touch {
  active = false;
  private el: HTMLElement; private knob: HTMLElement; private joy: HTMLElement;
  private joyId = -1; private lookId = -1; private lx = 0; private ly = 0; private cx = 0; private cy = 0;
  private runBtn!: HTMLButtonElement; private crouchBtn!: HTMLButtonElement; private dropBtn!: HTMLButtonElement; private eatBtn!: HTMLButtonElement;

  constructor(private P: Player, private G: Game, private ui: UI, canvas: HTMLCanvasElement) {
    this.el = document.createElement('div'); this.el.className = 'touch hidden';
    this.el.innerHTML = `<div class="lzone"></div><div class="mzone"></div><div class="joy"><div class="knob"></div></div>`;
    document.body.append(this.el);
    this.joy = this.el.querySelector('.joy')!; this.knob = this.el.querySelector('.knob')!;
    const btn = (label: string, css: string, cls: string, act: () => void) => {
      const b = document.createElement('button'); b.className = 'tb ' + cls; b.innerHTML = label; b.style.cssText = css;
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); act(); });
      this.el.append(b); return b;
    };
    btn('Use<kbd>E</kbd>', 'right:34px;bottom:120px', 'big', () => key('KeyE'));
    const hit = btn('Hit<kbd>Q</kbd><br><small>hold</small>', 'right:34px;bottom:225px', 'big hit', () => this.G.combat?.press());
    const rel = () => this.G.combat?.release();
    hit.addEventListener('pointerup', rel); hit.addEventListener('pointercancel', rel); hit.addEventListener('pointerleave', rel);
    this.runBtn = btn('Run<kbd>Shift</kbd>', 'right:130px;bottom:40px', '', () => { this.P.touchRun = !this.P.touchRun; });
    this.crouchBtn = btn('Crouch<kbd>C</kbd>', 'right:40px;bottom:30px', '', () => key('KeyC'));
    btn('Light<kbd>F</kbd>', 'right:140px;bottom:140px', '', () => key('KeyF'));
    this.dropBtn = btn('Drop<br>kitty<kbd>G</kbd>', 'right:140px;bottom:230px', '', () => key('KeyG'));
    this.eatBtn = btn('Eat<kbd>R</kbd>', 'right:240px;bottom:140px', '', () => key('KeyR'));
    btn('Talk<kbd>Enter</kbd>', 'right:240px;bottom:230px', '', () => this.G.talk?.tap());
    btn('❚❚<kbd>Esc</kbd>', 'right:20px;top:20px', 'small', () => { this.P.enabled = false; this.ui.pause(); });
    btn('Board<kbd>J</kbd>', 'right:80px;top:20px', 'small', () => key('KeyJ'));
    btn('Items<kbd>Tab</kbd>', 'right:140px;top:20px', 'small', () => key('Tab'));
    btn('Hint<kbd>H</kbd>', 'right:200px;top:20px', 'small', () => key('KeyH'));
    btn('Phone<kbd>I</kbd>', 'right:260px;top:20px', 'small', () => this.G.phone?.toggle());

    // move: the left side of the screen; the joystick jumps to wherever the thumb lands
    const mz = this.el.querySelector<HTMLElement>('.mzone')!, lz = this.el.querySelector<HTMLElement>('.lzone')!;
    const cap = (el: HTMLElement, id: number) => { try { el.setPointerCapture(id); } catch { /* not a live pointer */ } };
    mz.addEventListener('pointerdown', e => {
      e.preventDefault(); if (this.joyId !== -1) return;
      this.joyId = e.pointerId; cap(mz, e.pointerId);
      this.cx = e.clientX; this.cy = e.clientY;
      this.joy.classList.add('live');
      const r = this.joy.getBoundingClientRect(); this.cx = r.left + r.width / 2; this.cy = r.top + r.height / 2; // fixed stick: push from its centre
      this.moveJoy(e);
    });
    mz.addEventListener('pointermove', e => { if (e.pointerId === this.joyId) this.moveJoy(e); });
    const endJoy = (e: PointerEvent) => { if (e.pointerId !== this.joyId) return; this.resetJoy(); };
    mz.addEventListener('pointerup', endJoy); mz.addEventListener('pointercancel', endJoy); mz.addEventListener('lostpointercapture', endJoy);

    // look: the right side of the screen, with the other hand (works at the same time as moving)
    lz.addEventListener('pointerdown', e => {
      e.preventDefault(); if (this.lookId !== -1) return;
      this.lookId = e.pointerId; cap(lz, e.pointerId); this.lx = e.clientX; this.ly = e.clientY;
    });
    lz.addEventListener('pointermove', e => {
      if (e.pointerId !== this.lookId || !this.P.enabled) return;
      const s = 0.0065 * this.P.sensitivity;
      this.P.yaw -= (e.clientX - this.lx) * s; this.P.pitch = Math.max(-1.45, Math.min(1.45, this.P.pitch - (e.clientY - this.ly) * s));
      this.lx = e.clientX; this.ly = e.clientY;
    });
    const endLook = (e: PointerEvent) => { if (e.pointerId === this.lookId) this.lookId = -1; };
    lz.addEventListener('pointerup', endLook); lz.addEventListener('pointercancel', endLook); lz.addEventListener('lostpointercapture', endLook);
    // switch modes by what the player is actually using
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.active = true; else if (e.pointerType === 'mouse') this.active = false; }, { capture: true });
    if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) this.active = true;
  }

  private moveJoy(e: PointerEvent) {
    let dx = e.clientX - this.cx, dy = e.clientY - this.cy; const d = Math.hypot(dx, dy), max = 55;
    if (d > max) { dx *= max / d; dy *= max / d; }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.P.touchMove.x = dx / max; this.P.touchMove.y = -dy / max;
  }

  private resetJoy() {
    this.joyId = -1; this.P.touchMove.x = this.P.touchMove.y = 0; this.knob.style.transform = '';
    this.joy.classList.remove('live');
  }

  /** Every frame: show the controls only while actually playing. */
  update() {
    this.ui.touchMode = this.active;
    const show = this.active && this.ui.inGame && !this.ui.open && !this.G.modal();
    this.el.classList.toggle('hidden', !show);
    if (!show) { if (this.joyId !== -1 || this.P.touchMove.x || this.P.touchMove.y) this.resetJoy(); this.lookId = -1; return; }
    this.P.enabled = true;
    this.runBtn.classList.toggle('on', this.P.touchRun);
    this.crouchBtn.classList.toggle('on', this.P.crouch);
    this.dropBtn.classList.toggle('hidden', !this.G.friends?.carrying);
    this.eatBtn.classList.toggle('hidden', !this.G.life?.hasFood);
  }
}
