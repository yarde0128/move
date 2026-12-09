import { character, bottle, oval, rounded, star, INK } from './art.js';
import { WORLD } from './levels.js';

const { width: W, height: H, ground: GROUND } = WORLD;
const BACKDROPS = new Map();
const PAPER = '#fff7de';
const DANGER = '#a83b38';
const DANGER_LIGHT = '#ffebbb';

const THEMES = {
  pond: { surface: '#74ab77', edge: '#477755', stripe: '#a4d493', accent: '#fbdf8b' },
  workshop: { surface: '#b88463', edge: '#81593d', stripe: '#f5cc8e', accent: '#ffeab1' },
  stage: { surface: '#65547f', edge: '#3d365f', stripe: '#bfa0cb', accent: '#ffe0a0' }
};

export function preload(level) {
  if (BACKDROPS.has(level.backdrop)) return;
  const image = new Image();
  image.decoding = 'async';
  image.src = new URL('../assets/naiwa/' + level.backdrop + '.webp', import.meta.url);
  BACKDROPS.set(level.backdrop, image);
}

export class CanvasView {
  constructor(canvas, width = W, height = H) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = width;
    this.height = height;
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(this.canvas.clientWidth * dpr);
    const height = Math.round(this.canvas.clientHeight * dpr);
    if (!width || !height) return;
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.dirty = true;
  }

  begin() {
    const { canvas, ctx } = this;
    ctx.setTransform(canvas.width / this.width, 0, 0, canvas.height / this.height, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    this.dirty = false;
    return ctx;
  }
}

function background(ctx, level) {
  const image = BACKDROPS.get(level.backdrop);
  if (image?.complete && image.naturalWidth) {
    ctx.drawImage(image, 0, 0, W, H);
  } else {
    ctx.fillStyle = level.sky;
    ctx.fillRect(0, 0, W, H);
  }
}

export function drawCover(view, level, clock) {
  const ctx = view.begin();
  background(ctx, level);
  const pool = ctx.createLinearGradient(340, 0, 640, 328);
  pool.addColorStop(0, '#fff5c700');
  pool.addColorStop(1, '#faeab960');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  oval(ctx, 395, 301, 189, 39, '#4576604f');
  oval(ctx, 390, 288, 173, 37, '#658d5f', '#47764f', 3);
  oval(ctx, 390, 279, 170, 34, '#a2c880', '#47764f', 3);
  oval(ctx, 389, 275, 144, 23, '#b9d58e');
  oval(ctx, 391, 289, 112, 8, '#e3ebb04d');
  star(ctx, 254, 106, 18 + Math.sin(clock * 2) * 2, '#fff5be');
  star(ctx, 511, 118, 12, '#fff1ad');
  star(ctx, 556, 178, 7, '#fff9dc');
  star(ctx, 287, 183, 6, '#fff9dc');

  character(ctx, { x: 340, y: 267, scale: 2.65, pose: clock % 8.4 > 5.1 ? 'laugh' : 'idle', clock });
  character(ctx, { x: 223, y: 286, scale: 1.14, variant: 'egg', clock: clock + 1, facing: 1 });
  character(ctx, { x: 501, y: 286, scale: 1.22, variant: 'mouse', clock: clock + 2, facing: -1 });
  oval(ctx, 174, 275, 10, 3, '#fff3cf7f');
  oval(ctx, 568, 259, 15, 3, '#fff3cf7f');
}

function drawGround(ctx, theme, stage) {
  ctx.fillStyle = theme.edge;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, GROUND + 4, W, 23);
  ctx.fillStyle = theme.stripe;
  ctx.fillRect(0, GROUND, W, 4);
  ctx.fillStyle = '#fff8d638';
  ctx.fillRect(0, GROUND + 11, W, 1.5);

  for (let x = 8; x < W; x += stage === 2 ? 23 : 33) {
    if (stage === 3) {
      star(ctx, x, GROUND + 17, 2.9, theme.accent);
    } else if (stage === 2) {
      oval(ctx, x, GROUND + 18, 2.1, 2.1, '#ffd69b');
    } else {
      oval(ctx, x, GROUND + 17 + (x % 7), 3.8, 1.75, '#d0e5a07a', null, 0, -0.29);
    }
  }
}

function drawPlatform(ctx, platform, theme, stage, danger, clock) {
  const { x, y, width } = platform;
  const hot = danger?.active;
  const outline = hot ? DANGER : theme.edge;
  const fill = hot ? '#ec9879' : theme.surface;
  rounded(ctx, x, y, width, 15, stage === 1 ? 8 : 5, fill, outline);
  rounded(ctx, x + 3, y + 2, width - 6, 4, 2, hot ? DANGER_LIGHT : theme.stripe);
  for (let dot = x + 12; dot < x + width - 8; dot += 19) {
    oval(ctx, dot, y + 10, 2.2, 1.1, hot ? '#ffdfa4' : '#ffffff47');
  }
  if (!danger) return;

  ctx.save();
  ctx.strokeStyle = DANGER;
  ctx.lineWidth = 2;
  const marker = hot ? [] : [5, 4];
  ctx.setLineDash(marker);
  ctx.strokeRect(x - 2, y - 3, width + 4, 20);
  ctx.restore();
  for (let dot = x + 12; dot < x + width - 8; dot += 24) {
    const lift = (clock * 31 + dot) % 19;
    oval(ctx, dot, y - 5 - lift, 2.6 + lift * 0.12, 2.6 + lift * 0.12, '#fff0bbad', DANGER, 0.85);
  }
}

function warningArrow(ctx, hazard) {
  const x = hazard.side > 0 ? 21 : W - 21;
  const y = hazard.kind === 'wave' ? hazard.y + hazard.height / 2 : hazard.y;
  const progress = hazard.age / hazard.warning;
  if (hazard.kind === 'wave') {
    ctx.save();
    ctx.fillStyle = '#fff0c929';
    ctx.fillRect(0, hazard.y, W, hazard.height);
    ctx.strokeStyle = '#a83b38a8';
    ctx.lineWidth = 1.35;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(0, hazard.y);
    ctx.lineTo(W, hazard.y);
    ctx.stroke();
    ctx.restore();
  }
  oval(ctx, x, y, 15, 15, PAPER, DANGER, 2.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(hazard.side, 1);
  ctx.strokeStyle = DANGER;
  ctx.lineWidth = 2.75;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(6, 0);
  ctx.moveTo(1, -5);
  ctx.lineTo(7, 0);
  ctx.lineTo(1, 5);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, 18.3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  ctx.strokeStyle = DANGER_LIGHT;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawWave(ctx, wave, stage) {
  const { x, y, width, height, side } = wave;
  ctx.save();
  ctx.translate(side > 0 ? x : x + width, y);
  ctx.scale(side, 1);
  const outline = stage === 3 ? '#4d3159' : '#215d5f';
  const fill = stage === 3 ? '#f1aa86' : '#78c7bd';
  rounded(ctx, 0, 0, width, height, 5, fill, outline);
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let offset = 1; offset <= 2; offset += 1) {
    ctx.beginPath();
    ctx.moveTo(offset * 8, 7);
    ctx.quadraticCurveTo(19 + offset * 9, 17, offset * 8, 27);
    ctx.stroke();
  }
  oval(ctx, width - 7, 8, 3, 2.1, '#fff6dc');
  ctx.restore();
}

function drawBubble(ctx, hazard) {
  oval(ctx, hazard.x, hazard.y, hazard.radius, hazard.radius, '#fff0b8db', '#79574e', 2.2);
  oval(ctx, hazard.x - 4.5, hazard.y - 5, 4.4, 2.35, '#fffdf1', null, 0, -0.48);
  star(ctx, hazard.x + 4, hazard.y + 4, 4, '#e29883');
}

function drawBeam(ctx, hazard) {
  const { x, width, height, active } = hazard;
  ctx.save();
  ctx.fillStyle = active ? '#ffe0a6c9' : '#fff0bc2b';
  ctx.fillRect(x, 0, width, height);
  if (active) {
    const gleam = ctx.createLinearGradient(x, 0, x + width, 0);
    gleam.addColorStop(0, '#fff6c86f');
    gleam.addColorStop(0.5, '#fff8daeb');
    gleam.addColorStop(1, '#fff6c86f');
    ctx.fillStyle = gleam;
    ctx.fillRect(x + 3, 0, width - 6, height);
  }
  ctx.strokeStyle = active ? '#fff1c9' : '#ffecb7';
  ctx.lineWidth = active ? 2 : 2.6;
  ctx.setLineDash(active ? [] : [8, 6]);
  ctx.beginPath();
  ctx.moveTo(x + 1, 0); ctx.lineTo(x + 1, height);
  ctx.moveTo(x + width - 1, 0); ctx.lineTo(x + width - 1, height);
  ctx.stroke();
  star(ctx, x + width / 2, 29, 10, '#fff3c2');
  ctx.restore();
}

function drawHelper(ctx, run, clock) {
  const { level, hazards } = run;
  const notice = hazards.find(hazard => !hazard.active);
  if (level.id === 3) {
    ctx.save();
    const show = hazards.some(hazard => hazard.active);
    oval(ctx, 320, 148, 49, 9, '#34305660');
    rounded(ctx, 287, 138, 66, 8, 4, '#ac8fbc');
    character(ctx, { x: 320, y: 139, scale: 1.16, clock, pose: show ? 'laugh' : 'idle', shadow: false, alpha: 0.6 });
    ctx.restore();
  }
  const x = level.id === 2 ? 585 : 48;
  const y = level.id === 3 ? 112 : 154;
  const demonstration = level.id === 1 && notice?.lesson;
  const drop = demonstration && notice.layer === 'air';
  const arc = demonstration && clock > 0 ? Math.sin(Math.PI * (notice.age / notice.warning)) : 0;
  const baseY = y - (drop ? 17 : 0);
  oval(ctx, x, baseY + 4, 36, 7, level.id === 3 ? '#9480ac' : '#85a97b', '#555e4c70', 1);
  character(ctx, {
    x,
    y: baseY + (drop ? arc * 22 : -arc * 21),
    scale: level.id === 3 ? 0.82 : 0.71,
    variant: level.helper,
    clock,
    facing: level.id === 2 ? -1 : 1,
    pose: demonstration ? (drop ? 'fall' : 'jump') : notice ? 'laugh' : 'idle'
  });
  if (notice) star(ctx, level.id === 2 ? 605 : 70, level.id === 3 ? 61 : 102, 7, '#fff1ac');
}

export class ArenaView extends CanvasView {
  constructor(canvas, reducedMotion) {
    super(canvas);
    this.reducedMotion = reducedMotion;
    this.particles = [];
  }

  clearEffects() {
    this.particles.length = 0;
  }

  effect(name, position) {
    if (this.reducedMotion.matches || !position) return;
    const palette = { land: '#fff1c9', hit: '#ea987e', pickup: '#fff494', pop: '#fff1bb', eject: '#edb184' };
    const color = palette[name];
    if (!color) return;
    const count = name === 'land' ? 6 : 13;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const speed = 22 + Math.random() * 70;
      if (this.particles.length >= 96) this.particles.shift();
      this.particles.push({
        x: position.x, y: position.y - (name === 'hit' ? 17 : 2),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 20,
        life: 0.32 + Math.random() * 0.28, size: 1.4 + Math.random() * 2.8, color
      });
    }
  }

  updateEffects(step) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      particle.life -= step;
      if (particle.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * step;
      particle.y += particle.vy * step;
      particle.vy += 105 * step;
    }
  }

  draw(run, clock) {
    const ctx = this.begin();
    const { level, player } = run;
    const theme = THEMES[level.backdrop];
    const motion = this.reducedMotion.matches ? 0 : clock;

    background(ctx, level);
    drawHelper(ctx, run, motion);
    drawGround(ctx, theme, level.id);
    for (const platform of level.platforms) {
      drawPlatform(ctx, platform, theme, level.id, run.hazards.find(hazard => hazard.target === platform), motion);
    }
    if (run.milk) bottle(ctx, run.milk.x, run.milk.y, motion);
    for (const hazard of run.hazards) {
      if (hazard.kind === 'beam') drawBeam(ctx, hazard);
      if (hazard.kind === 'pad' || hazard.kind === 'beam') continue;
      if (!hazard.active) warningArrow(ctx, hazard);
      else if (hazard.kind === 'wave') drawWave(ctx, hazard, level.id);
      else drawBubble(ctx, hazard);
    }

    let pose = 'idle';
    if (run.state === 'victory') pose = 'laugh';
    else if (player.invincible > 0.85 || run.state === 'defeated') pose = 'hurt';
    else if (!player.standing) pose = player.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(player.vx) > 24) pose = 'run';
    else if (player.landing > 0.1) pose = 'land';

    const alpha = player.invincible > 0 && !this.reducedMotion.matches && Math.floor(clock * 14) % 2 ? 0.63 : 1;
    character(ctx, {
      x: player.x, y: player.y, scale: 0.68, facing: player.facing, pose,
      clock: motion, landing: player.landing, alpha
    });
    if (player.invincible > 0) {
      oval(ctx, player.x + 19, player.y - 40, 5.5, 5.5, PAPER, INK, 1.1);
      star(ctx, player.x + 19, player.y - 40, 3.5, '#d89167');
    }

    for (const particle of this.particles) {
      ctx.globalAlpha = Math.min(1, particle.life * 4);
      star(ctx, particle.x, particle.y, particle.size, particle.color);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawResult(view, level, success, clock, reducedMotion) {
  const ctx = view.begin();
  const motion = reducedMotion ? 0 : clock;
  const all = success && level.id === 3;
  const celebration = success ? 'laugh' : 'idle';
  oval(ctx, 320, 156, all ? 250 : 190, 19, '#f2e5b5');
  if (all) {
    character(ctx, { x: 130, y: 150, scale: 1.37, variant: 'egg', pose: celebration, clock: motion + 0.3 });
    character(ctx, { x: 500, y: 148, scale: 1.39, variant: 'mouse', pose: celebration, clock: motion + 0.7 });
    character(ctx, { x: 393, y: 150, scale: 1.05, pose: celebration, clock: motion + 1.3 });
  } else {
    character(ctx, { x: 406, y: 153, scale: 1.27, variant: level.helper, pose: celebration, clock: motion, facing: -1 });
  }
  character(ctx, { x: all ? 270 : 274, y: 148, scale: 1.72, pose: success ? 'laugh' : 'hurt', clock: motion });
  if (!success) return;
  for (let i = 0; i < 14; i += 1) {
    const x = 86 + (i * 91) % 477;
    const y = 19 + (i * 33 + motion * 23) % 113;
    star(ctx, x, y, 3 + i % 5, i % 2 ? '#e5a66b' : '#8db68a');
  }
}
