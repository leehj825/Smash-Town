import type { Input } from './input';
import { bi } from './i18n';

/** One thing F could do right here. */
export interface Choice { label: string; run: () => void }

/**
 * The picker shown when F could mean more than one thing (a door beside a person or a car). Tap a button or press its number;
 * F again takes the highlighted one. It does not pause the game, and goes away when you walk off or leave it alone.
 */
export class Choices {
  private el: HTMLElement | null = null;
  private list: Choice[] = [];
  private sel = 0;
  private x = 0;
  private z = 0;
  private t = 0;

  get open(): boolean { return this.list.length > 0; }

  show(list: Choice[], x: number, z: number): void {
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'choose'; document.body.appendChild(this.el); }
    this.list = list.slice(0, 4); this.sel = 0; this.x = x; this.z = z; this.t = 6;
    const buttons = this.list.map((c, i) => this.button(`${i + 1}. ${c.label}`, () => this.pick(i)));
    const cancel = this.button(bi('Cancel', '취소'), () => this.close());
    cancel.className = 'choose-close';
    this.el.replaceChildren(...buttons, cancel);
    this.mark();
    this.el.classList.add('open');
    try { document.exitPointerLock?.(); } catch { /* optional */ }
  }

  private button(text: string, onTap: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onTap(); });
    return b;
  }

  private mark(): void {
    this.el?.querySelectorAll('button:not(.choose-close)').forEach((b, i) => b.classList.toggle('sel', i === this.sel));
  }

  private pick(i: number): void {
    const c = this.list[i];
    this.close();
    c?.run();
  }

  close(): void {
    if (!this.open) return;
    this.list = [];
    this.el?.classList.remove('open');
  }

  /** Each frame, before the F key and the slot keys are read. `here` is false once the player cannot choose any more. */
  update(dt: number, input: Input, here: boolean, x: number, z: number): void {
    if (!this.open) return;
    this.t -= dt;
    if (!here || this.t <= 0 || Math.hypot(x - this.x, z - this.z) > 1.5) { this.close(); return; }
    for (let i = 0; i < this.list.length; i++) if (input.wasPressed('Digit' + (i + 1))) { this.pick(i); return; }
    const step = (input.wasPressed('WheelUp') ? 1 : 0) - (input.wasPressed('WheelDown') ? 1 : 0);
    if (step) { this.sel = (this.sel + step + this.list.length) % this.list.length; this.t = 6; this.mark(); }
    const f = input.wasPressed('KeyF'), e = input.wasPressed('KeyE');
    if (f || e) this.pick(this.sel);
  }
}
