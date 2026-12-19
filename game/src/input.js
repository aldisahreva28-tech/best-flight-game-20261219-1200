// Keyboard and mouse controls. Keys are tracked as a set; the mouse steers by its
// offset from screen centre while held (or always, once the pilot moves it), and the
// wheel works the throttle. One-shot actions queue up for the main loop to consume.
import { clamp } from './config.js';

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.actions = [];
    this.mouse = { x: 0.5, y: 0.5, down: false, seen: false };
    this.wheelDelta = 0;
    canvas.addEventListener('keydown', () => {});
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.actions.push(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = clamp((e.clientX - r.left) / r.width, 0, 1);
      this.mouse.y = clamp((e.clientY - r.top) / r.height, 0, 1);
      this.mouse.seen = true;
    });
    canvas.addEventListener('pointerdown', (e) => {
      this.mouse.down = true;
      const r = canvas.getBoundingClientRect();
      this.actions.push('click:' + ((e.clientX - r.left) / r.width).toFixed(3) + ':' +
        ((e.clientY - r.top) / r.height).toFixed(3));
    });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheelDelta += e.deltaY < 0 ? 0.09 : -0.09;
    }, { passive: false });
  }
  takeActions() { const a = this.actions; this.actions = []; return a; }
  axis(negKeys, posKeys) {
    let v = 0;
    for (const k of negKeys) if (this.keys.has(k)) v -= 1;
    for (const k of posKeys) if (this.keys.has(k)) v += 1;
    return v;
  }
  // The per-step control sample the flight model consumes.
  sample() {
    let pitch = this.axis(['s', 'arrowdown'], ['w', 'arrowup']);
    let roll = this.axis(['a', 'arrowleft'], ['d', 'arrowright']);
    if (this.mouse.down && this.mouse.seen) {
      roll += clamp((this.mouse.x - 0.5) * 2.4, -1, 1);
      pitch += clamp((0.5 - this.mouse.y) * 2.2, -1, 1);
    }
    let throttleDelta = this.axis(['control', 'f'], ['shift', 'r']);
    if (this.wheelDelta !== 0) { throttleDelta += this.wheelDelta * 8; this.wheelDelta = 0; }
    return {
      pitch: clamp(pitch, -1, 1),
      roll: clamp(roll, -1, 1),
      throttleDelta: clamp(throttleDelta, -1.6, 1.6),
      rudder: this.axis(['q'], ['e']),
      boost: this.keys.has(' '),
      brake: this.keys.has('b'),
    };
  }
}
export const CONTROLS_TEXT = [
  'W / S or ↑ ↓ — pitch        A / D or ← → — bank & turn',
  'Shift / Ctrl or R / F — throttle        mouse wheel — throttle',
  'Hold mouse & move — steer        Q / E — rudder        Space — boost',
  'B — wheel brake        C — cockpit / chase        P — pause        H — help        M — mute',
];
