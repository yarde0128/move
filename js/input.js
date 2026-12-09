import { clamp } from './run.js';

const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const JUMP = ['Space', 'KeyW', 'ArrowUp'];
const DROP = ['KeyS', 'ArrowDown'];
const GAME_KEYS = [...LEFT, ...RIGHT, ...JUMP, ...DROP];

export class Input {
  constructor(stick, jump, drop, enabled) {
    this.keys = new Set();
    this.stick = stick;
    this.enabled = enabled;
    this.stickPointer = null;
    this.stickDirection = 0;
    this.jump = false;
    this.drop = false;
    this.pressed = new Map();

    window.addEventListener('keydown', event => this.keyDown(event));
    window.addEventListener('keyup', event => this.keys.delete(event.code));

    stick.addEventListener('pointerdown', event => {
      if (!this.enabled() || this.stickPointer !== null || event.button !== 0) return;
      event.preventDefault();
      this.stickPointer = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      this.moveStick(event);
    });
    stick.addEventListener('pointermove', event => {
      if (this.stickPointer === event.pointerId) this.moveStick(event);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      stick.addEventListener(name, event => {
        if (this.stickPointer === event.pointerId) this.resetStick();
      });
    }

    this.bindAction(jump, 'jump');
    this.bindAction(drop, 'drop');
  }

  keyDown(event) {
    if (!this.enabled() || !GAME_KEYS.includes(event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'Space' && event.target.closest?.('button')) return;
    event.preventDefault();
    this.keys.add(event.code);
    if (event.repeat) return;
    if (JUMP.includes(event.code)) this.jump = true;
    if (DROP.includes(event.code)) this.drop = true;
  }

  moveStick(event) {
    const rect = this.stick.getBoundingClientRect();
    const range = Math.max(1, (rect.width - 40) / 2 - 3);
    const offset = clamp(event.clientX - (rect.left + rect.width / 2), -range, range);
    this.stick.style.setProperty('--stick-x', offset + 'px');
    const normalized = offset / range;
    this.stickDirection = Math.abs(normalized) < 0.16 ? 0 : normalized;
  }

  resetStick() {
    const pointer = this.stickPointer;
    this.stickPointer = null;
    this.stickDirection = 0;
    this.stick.style.removeProperty('--stick-x');
    if (pointer !== null && this.stick.hasPointerCapture(pointer)) this.stick.releasePointerCapture(pointer);
  }

  bindAction(button, action) {
    button.addEventListener('pointerdown', event => {
      if (!this.enabled() || this.pressed.has(button) || event.button !== 0) return;
      event.preventDefault();
      this.pressed.set(button, event.pointerId);
      button.setPointerCapture(event.pointerId);
      button.classList.add('pressed');
      this[action] = true;
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(name, event => {
        if (this.pressed.get(button) !== event.pointerId) return;
        this.pressed.delete(button);
        button.classList.remove('pressed');
      });
    }
    button.addEventListener('click', event => {
      if (event.detail === 0 && this.enabled()) this[action] = true;
    });
  }

  consume() {
    const left = LEFT.some(code => this.keys.has(code));
    const right = RIGHT.some(code => this.keys.has(code));
    const input = {
      direction: clamp(Number(right) - Number(left) + this.stickDirection, -1, 1),
      jump: this.jump,
      drop: this.drop
    };
    this.jump = false;
    this.drop = false;
    return input;
  }

  clear() {
    this.keys.clear();
    this.jump = false;
    this.drop = false;
    this.resetStick();
    for (const [button, pointer] of this.pressed) {
      button.classList.remove('pressed');
      if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
    }
    this.pressed.clear();
  }
}
