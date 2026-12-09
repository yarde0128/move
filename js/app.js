import { AudioManager } from './audio.js';
import { Input } from './input.js';
import { LEVELS } from './levels.js';
import { Run, STEP } from './run.js';
import { ArenaView, CanvasView, drawCover, drawResult, preload } from './render.js';

const PROGRESS = 'naiwa_cleared_v1';
const MAX_STEPS = 5;
const $ = id => document.getElementById(id);

function readProgress() {
  try {
    const value = Number(localStorage.getItem(PROGRESS));
    return Number.isInteger(value) && value >= 0 && value <= LEVELS.length ? value : 0;
  } catch {
    return 0;
  }
}

function saveProgress(value) {
  try {
    localStorage.setItem(PROGRESS, String(value));
  } catch {
    // Progress remains available for the current session.
  }
}

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

class Game {
  constructor() {
    this.completed = readProgress();
    this.run = null;
    this.paused = false;
    this.lastTime = null;
    this.accumulator = 0;
    this.clock = 0;
    this.coverClock = 0;
    this.lastCoverFrame = -Infinity;
    this.resultClock = 0;
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const touchLayout = matchMedia('(pointer: coarse), (any-pointer: coarse), (max-width: 760px)');
    const updateTouchLayout = () => {
      document.documentElement.toggleAttribute('data-touch', navigator.maxTouchPoints > 0 || touchLayout.matches);
    };
    touchLayout.addEventListener('change', updateTouchLayout);
    updateTouchLayout();
    this.audio = new AudioManager();
    this.menu = $('home');
    this.play = $('play');
    this.board = $('board');
    this.pausePanel = $('pause-panel');
    this.resultPanel = $('result-panel');
    this.pauseButton = $('pause');
    this.countIn = $('count-in');
    this.countValue = $('count-value');
    this.time = $('time');
    this.health = $('health');
    this.hearts = [...this.health.children];
    this.phase = $('phase');
    this.tip = $('tip');
    this.touchMove = $('touch-move');
    this.touchActions = $('touch-actions');
    this.cover = new CanvasView($('cover'));
    this.arena = new ArenaView($('arena'), this.reducedMotion);
    this.resultArt = new CanvasView($('result-art'), 640, 180);
    this.input = new Input($('stick'), $('jump'), $('drop'), () => this.playing);
    this.cards = this.buildCards();

    preload(LEVELS[0]);
    this.bindEvents();
    this.updateMenu();
    this.updateSound();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  get active() {
    return this.run?.state === 'ready' || this.run?.state === 'playing';
  }

  get playing() {
    return this.run?.state === 'playing' && !this.paused;
  }

  buildCards() {
    const list = $('level-list');
    const template = $('level-card');
    return LEVELS.map(level => {
      const button = template.content.firstElementChild.cloneNode(true);
      button.dataset.level = String(level.id);
      button.querySelector('img').src = new URL('../assets/naiwa/' + level.backdrop + '-preview.webp', import.meta.url);
      button.querySelector('.level-index').textContent = '第 ' + level.id + ' 关';
      button.querySelector('.level-name').textContent = level.name;
      button.querySelector('.level-time').textContent = level.duration + ' 秒';
      button.querySelector('.level-desc').textContent = level.description;
      button.addEventListener('click', () => this.start(level.id));
      list.append(button);
      return button;
    });
  }

  bindEvents() {
    $('start').addEventListener('click', () => this.start(Math.min(this.completed + 1, LEVELS.length)));
    $('brand').addEventListener('click', () => this.showHome());
    this.pauseButton.addEventListener('click', () => this.pause());
    $('resume').addEventListener('click', () => this.resume());
    $('pause-home').addEventListener('click', () => this.showHome());
    $('result-home').addEventListener('click', () => this.showHome());
    $('retry').addEventListener('click', () => this.start(this.run.level.id));
    $('next').addEventListener('click', () => this.start(this.run.level.id + 1));
    $('music').addEventListener('click', () => {
      this.audio.setMusicEnabled(!this.audio.musicEnabled);
      this.updateSound();
      this.audio.play('ui');
    });
    $('effects').addEventListener('click', () => {
      this.audio.setSfxEnabled(!this.audio.sfxEnabled);
      this.updateSound();
      this.audio.play('ui');
    });

    for (const type of ['pointerdown', 'click', 'keydown']) {
      window.addEventListener(type, () => this.audio.unlock(), { capture: true, passive: true });
    }
    window.addEventListener('keydown', event => this.handleDialogKeys(event));
    window.addEventListener('blur', () => {
      if (this.active) this.pause();
      else this.input.clear();
    });
    window.addEventListener('storage', event => {
      if (event.key === PROGRESS) {
        this.completed = Math.max(this.completed, readProgress());
        this.updateMenu();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      this.audio.setPaused(document.hidden || this.paused);
      this.resetTime();
    });
  }

  handleDialogKeys(event) {
    if (event.code === 'Escape' && this.active) {
      event.preventDefault();
      if (this.paused) this.resume();
      else this.pause();
      return;
    }
    const panel = this.paused ? this.pausePanel : this.resultPanel;
    if (event.code !== 'Tab' || panel.hidden) return;
    const buttons = [...panel.querySelectorAll('button:not([hidden])')];
    const first = buttons[0];
    const last = buttons.at(-1);
    const focused = document.activeElement;
    if (!panel.contains(focused) || (!event.shiftKey && focused === last) || (event.shiftKey && focused === first)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  updateSound() {
    $('music').setAttribute('aria-pressed', String(this.audio.musicEnabled));
    $('effects').setAttribute('aria-pressed', String(this.audio.sfxEnabled));
  }

  updateMenu() {
    $('progress').textContent = '已通关 ' + this.completed + ' / ' + LEVELS.length;
    $('start').firstChild.textContent = this.completed === 0 ? '开始挑战'
      : this.completed === LEVELS.length ? '重玩终场' : '继续挑战';
    for (const [index, button] of this.cards.entries()) {
      const id = index + 1;
      const status = button.querySelector('.level-status');
      button.disabled = id > this.completed + 1;
      status.textContent = button.disabled ? '通关上一关后解锁' : id <= this.completed ? '已通关 · 重玩' : '开始挑战 →';
    }
  }

  start(id) {
    const level = LEVELS[id - 1];
    if (!level || level.id > this.completed + 1) return;

    preload(level);
    this.audio.setPaused(false);
    this.audio.setScene(id);
    this.audio.play('ui');
    this.paused = false;
    this.clock = 0;
    this.resetTime();
    this.input.clear();
    this.arena.clearEffects();
    this.run = new Run(level, (name, position) => {
      this.audio.play(name);
      this.arena.effect(name, position);
    });

    this.menu.hidden = true;
    this.play.hidden = false;
    this.play.dataset.stage = String(id);
    this.pausePanel.hidden = true;
    this.resultPanel.hidden = true;
    this.pauseButton.hidden = false;
    this.pauseButton.disabled = false;
    $('stage-index').textContent = '第 ' + id + ' 关';
    $('stage-name').textContent = level.name;
    this.phase.hidden = !level.phases;
    this.updateHud();
    this.arena.resize();
    this.arena.draw(this.run, this.clock);
    this.board.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  showHome() {
    if (!this.run) return;
    this.run = null;
    this.paused = false;
    this.input.clear();
    this.resetTime();
    this.audio.setPaused(false);
    this.audio.setScene('menu');
    this.audio.play('ui');
    this.menu.hidden = false;
    this.play.hidden = true;
    this.pausePanel.hidden = true;
    this.resultPanel.hidden = true;
    this.updateMenu();
    this.cover.resize();
    $('start').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  pause() {
    if (!this.active || this.paused) return;
    this.paused = true;
    this.input.clear();
    this.run.clearInput();
    this.resetTime();
    this.audio.setPaused(true);
    this.pausePanel.hidden = false;
    this.pauseButton.disabled = true;
    this.updateHud();
    $('resume').focus({ preventScroll: true });
  }

  resume() {
    if (!this.paused || document.hidden) return;
    this.paused = false;
    this.pausePanel.hidden = true;
    this.pauseButton.disabled = false;
    this.resetTime();
    this.audio.setPaused(false);
    this.updateHud();
    this.board.focus({ preventScroll: true });
  }

  finish() {
    const { level, state, elapsed } = this.run;
    const success = state === 'victory';
    const final = level.id === LEVELS.length;
    if (success) {
      this.completed = Math.max(this.completed, readProgress(), level.id);
      saveProgress(this.completed);
      if (!final) preload(LEVELS[level.id]);
    }
    this.input.clear();
    this.audio.setScene(state);
    this.resultClock = 0;
    this.pauseButton.hidden = true;
    $('result-title').textContent = success ? (final ? '全员笑场！' : '挑战成功！') : '再试一次吧';
    $('result-detail').textContent = success
      ? (final ? '三关全部通关' : level.name + ' · 坚持了 ' + level.duration + ' 秒')
      : '坚持了 ' + elapsed.toFixed(1) + ' 秒';
    $('next').hidden = !success || final;
    this.resultPanel.hidden = false;
    this.resultArt.resize();
    drawResult(this.resultArt, level, success, 0, this.reducedMotion.matches);
    this.updateHud();
    $(success && !final ? 'next' : 'retry').focus({ preventScroll: true });
  }

  updateHud() {
    const { level, player, preparation, state, elapsed, phaseIndex, hazards, milk } = this.run;
    const remaining = Math.max(0, Math.ceil(level.duration - elapsed - STEP / 2));
    setText(this.time, String(remaining));
    this.time.classList.toggle('urgent', remaining <= 8);
    if (this.lastHealth !== player.hp) {
      this.lastHealth = player.hp;
      this.health.setAttribute('aria-label', '生命 ' + player.hp + ' / 3');
      this.hearts.forEach((heart, index) => heart.classList.toggle('lost', index >= player.hp));
    }
    if (level.phases) setText(this.phase, level.phases[phaseIndex].label);
    this.countIn.hidden = state !== 'ready' || this.paused;
    setText(this.countValue, String(Math.ceil(preparation - STEP / 2)));
    const touchDisabled = state !== 'playing' || this.paused;
    if (this.touchMove.inert !== touchDisabled) {
      this.touchMove.inert = touchDisabled;
      this.touchActions.inert = touchDisabled;
    }

    const lesson = hazards.find(hazard => hazard.lesson);
    const warning = hazards.find(hazard => !hazard.active && hazard.kind !== 'wave');
    let message = level.description;
    if (state === 'ready') message = '准备时间内，先看看平台的位置。';
    else if (lesson) message = lesson.lesson;
    else if (warning?.kind === 'beam') message = '聚光束已锁定，移出虚线范围。';
    else if (warning?.kind === 'pad') message = '冒泡的平台即将把站在上方的奶蛙弹下。';
    else if (warning?.kind === 'bubble') message = '追踪泡泡来了，保持移动。';
    else if (milk && player.hp < 3) message = '中央地面有一瓶奶，可以回复 1 点生命。';
    setText(this.tip, message);
    this.tip.classList.toggle('alert', Boolean(lesson || warning));
  }

  resetTime() {
    this.lastTime = null;
    this.accumulator = 0;
  }

  frame(timestamp) {
    const dt = this.lastTime === null ? 0 : Math.min((timestamp - this.lastTime) / 1000, STEP * MAX_STEPS);
    this.lastTime = timestamp;

    if (!this.run) {
      this.coverClock += dt;
      if (timestamp - this.lastCoverFrame >= 1000 / 30 || this.cover.dirty) {
        drawCover(this.cover, LEVELS[0], this.reducedMotion.matches ? 0 : this.coverClock);
        this.lastCoverFrame = timestamp;
      }
    } else if (this.paused) {
      if (this.arena.dirty) this.arena.draw(this.run, this.clock);
    } else if (this.active) {
      this.accumulator += dt;
      this.clock += dt;
      while (this.accumulator >= STEP && this.active) {
        this.run.step(this.input.consume());
        this.arena.updateEffects(STEP);
        this.accumulator -= STEP;
      }
      this.arena.draw(this.run, this.clock);
      if (this.active) this.updateHud();
      else this.finish();
    } else {
      if (this.arena.dirty) this.arena.draw(this.run, this.clock);
      if (this.resultArt.dirty || (this.run.state === 'victory' && !this.reducedMotion.matches && this.resultClock < 3.6)) {
        this.resultClock += dt;
        drawResult(this.resultArt, this.run.level, this.run.state === 'victory', this.resultClock, this.reducedMotion.matches);
      }
    }

    requestAnimationFrame(this.frame);
  }
}

// Keep the inspection entry point provided by the original game.
window.__game = new Game();
