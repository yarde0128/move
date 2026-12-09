import { PREPARATION, WORLD } from './levels.js';

export const STEP = 1 / 60;
export const BODY = { halfWidth: 14, height: 34 };

const GROUND = { x: 0, y: WORLD.ground, width: WORLD.width };
const GRAVITY = 1660;
const JUMP_SPEED = 730;
const MOVE_SPEED = 280;
const COYOTE_TIME = 0.09;
const JUMP_BUFFER = 0.12;
const HIT_COOLDOWN = 1.1;
const WAVE_WIDTH = 42;
const WAVE_HEIGHT = 34;
const BUBBLE_RADIUS = 13;
const BEAM_WIDTH = 82;

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function overlaps(player, { x, y, width, height }) {
  return player.x + BODY.halfWidth > x
    && player.x - BODY.halfWidth < x + width
    && player.y > y
    && player.y - BODY.height < y + height;
}

function overlapsBubble(player, bubble) {
  const closestX = clamp(bubble.x, player.x - BODY.halfWidth, player.x + BODY.halfWidth);
  const closestY = clamp(bubble.y, player.y - BODY.height, player.y);
  return (bubble.x - closestX) ** 2 + (bubble.y - closestY) ** 2 < bubble.radius ** 2;
}

export class Run {
  constructor(level, emit) {
    this.level = level;
    this.emit = emit;
    this.state = 'ready';
    this.preparation = PREPARATION;
    this.elapsed = 0;
    this.cueIndex = 0;
    this.phaseIndex = 0;
    this.hazards = [];
    this.milk = null;
    this.player = {
      x: WORLD.width / 2,
      y: WORLD.ground,
      vx: 0,
      vy: 0,
      facing: 1,
      standing: GROUND,
      coyote: 0,
      bufferedJump: 0,
      dropThrough: 0,
      hp: 3,
      invincible: 0,
      landing: 0
    };
  }

  clearInput() {
    this.player.bufferedJump = 0;
  }

  step(input) {
    if (this.state === 'ready') {
      const before = Math.ceil(this.preparation);
      this.preparation = Math.max(0, this.preparation - STEP);
      if (this.preparation < STEP / 2) {
        this.preparation = 0;
        this.state = 'playing';
        this.emit('start');
      } else if (Math.ceil(this.preparation) < before) {
        this.emit('tick');
      }
      return;
    }
    if (this.state !== 'playing') return;

    this.elapsed = Math.min(this.level.duration, this.elapsed + STEP);
    this.updatePhase();
    this.updatePlayer(input);
    this.updateCues();
    this.updateHazards();
    this.pickupMilk();

    if (this.player.hp === 0) {
      this.state = 'defeated';
    } else if (this.level.duration - this.elapsed < STEP / 2) {
      this.elapsed = this.level.duration;
      this.state = 'victory';
    }
  }

  updatePhase() {
    const next = this.level.phases?.[this.phaseIndex + 1];
    if (next && this.elapsed + STEP / 2 >= next.at) {
      this.phaseIndex += 1;
      this.emit('phase');
    }
  }

  updatePlayer({ direction, jump, drop }) {
    const player = this.player;
    player.invincible = Math.max(0, player.invincible - STEP);
    player.landing = Math.max(0, player.landing - STEP);
    player.dropThrough = Math.max(0, player.dropThrough - STEP);
    player.coyote = player.standing ? COYOTE_TIME : Math.max(0, player.coyote - STEP);
    player.bufferedJump = jump ? JUMP_BUFFER : Math.max(0, player.bufferedJump - STEP);

    const target = direction * MOVE_SPEED;
    const acceleration = direction === 0 ? 2600 : 2250;
    player.vx += clamp(target - player.vx, -acceleration * STEP, acceleration * STEP);
    if (direction !== 0) player.facing = Math.sign(direction);

    const nextX = player.x + player.vx * STEP;
    player.x = clamp(nextX, BODY.halfWidth, WORLD.width - BODY.halfWidth);
    if (player.x !== nextX) player.vx = 0;

    if (drop && player.standing && player.standing !== GROUND) {
      this.dropPlayer(175);
      this.emit('drop', player);
    } else if (player.bufferedJump > 0 && player.coyote > 0) {
      player.vy = -JUMP_SPEED;
      player.standing = null;
      player.coyote = 0;
      player.bufferedJump = 0;
      this.emit('jump', player);
    }

    const previousY = player.y;
    const previousStanding = player.standing;
    player.vy = Math.min(player.vy + GRAVITY * STEP, 910);
    player.y += player.vy * STEP;
    player.standing = null;

    if (player.vy < 0) return;

    const platform = player.dropThrough === 0 && this.level.platforms.find(candidate => (
      previousY <= candidate.y
      && player.y >= candidate.y
      && player.x + BODY.halfWidth > candidate.x
      && player.x - BODY.halfWidth < candidate.x + candidate.width
    ));
    const floor = platform || (player.y >= GROUND.y && GROUND);
    if (!floor) return;

    player.standing = floor;
    player.y = floor.y;
    player.vy = 0;
    if (!previousStanding) {
      player.landing = 0.17;
      this.emit('land', player);
    }
  }

  dropPlayer(speed) {
    this.player.standing = null;
    this.player.coyote = 0;
    this.player.bufferedJump = 0;
    this.player.dropThrough = 0.26;
    this.player.vy = speed;
    this.player.y += 2;
  }

  updateCues() {
    const cues = this.level.cues;
    while (this.cueIndex < cues.length && cues[this.cueIndex].at <= this.elapsed + STEP / 2) {
      this.spawn(cues[this.cueIndex]);
      this.cueIndex += 1;
    }
  }

  spawn(cue) {
    const { kind, side } = cue;
    if (kind === 'milk') {
      this.milk = { x: WORLD.width / 2, y: WORLD.ground - 17 };
      this.emit('milkReady', this.milk);
      return;
    }
    const hazard = { ...cue, warning: cue.lesson ? 1.35 : 1.06, age: 0, active: false };
    if (kind === 'wave') {
      hazard.x = side > 0 ? -WAVE_WIDTH : WORLD.width;
      hazard.y = (cue.layer === 'ground' ? WORLD.ground : this.level.platforms[0].y) - WAVE_HEIGHT;
      hazard.width = WAVE_WIDTH;
      hazard.height = WAVE_HEIGHT;
    } else if (kind === 'bubble') {
      hazard.x = side > 0 ? -BUBBLE_RADIUS : WORLD.width + BUBBLE_RADIUS;
      hazard.y = clamp(this.player.y - BODY.height / 2, 143, WORLD.ground - BUBBLE_RADIUS - 2);
      hazard.radius = BUBBLE_RADIUS;
      hazard.angle = side > 0 ? 0 : Math.PI;
    } else if (kind === 'beam') {
      hazard.x = clamp(this.player.x - BEAM_WIDTH / 2, 0, WORLD.width - BEAM_WIDTH);
      hazard.y = 0;
      hazard.width = BEAM_WIDTH;
      hazard.height = WORLD.ground;
    } else {
      hazard.target = this.level.platforms[cue.platform];
    }
    this.hazards.push(hazard);
    this.emit('warning', hazard);
  }

  updateHazards() {
    for (const hazard of this.hazards) {
      hazard.age += STEP;
      if (!hazard.active) {
        if (hazard.age < hazard.warning) continue;
        hazard.active = true;
        hazard.age = 0;
        this.emit(hazard.kind, hazard);
      }

      if (hazard.kind === 'pad') {
        if (this.player.standing === hazard.target) {
          this.dropPlayer(290);
          this.emit('eject', this.player);
        }
        hazard.done = hazard.age >= 2.2;
      } else if (hazard.kind === 'bubble') {
        this.updateBubble(hazard);
      } else if (hazard.kind === 'wave') {
        hazard.x += hazard.side * this.level.waveSpeed * STEP;
        if (overlaps(this.player, hazard)) this.damage();
        hazard.done = hazard.x < -hazard.width || hazard.x > WORLD.width;
      } else {
        if (overlaps(this.player, hazard)) this.damage();
        hazard.done = hazard.age >= 0.44;
      }
    }
    for (let i = this.hazards.length - 1; i >= 0; i -= 1) {
      if (this.hazards[i].done) this.hazards.splice(i, 1);
    }
  }

  updateBubble(bubble) {
    const target = Math.atan2(this.player.y - BODY.height / 2 - bubble.y, this.player.x - bubble.x);
    const difference = target - bubble.angle;
    const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
    bubble.angle += clamp(turn, -1.6 * STEP, 1.6 * STEP);
    bubble.x += Math.cos(bubble.angle) * 174 * STEP;
    bubble.y += Math.sin(bubble.angle) * 174 * STEP;

    const collided = overlapsBubble(this.player, bubble);
    if (collided) this.damage();
    if (collided || bubble.age >= 4) {
      bubble.done = true;
      this.emit('pop', bubble);
    }
  }

  damage() {
    const player = this.player;
    if (player.invincible > 0 || player.hp === 0) return;
    player.hp -= 1;
    player.invincible = HIT_COOLDOWN;
    this.emit('hit', player);
  }

  pickupMilk() {
    const milk = this.milk;
    if (!milk || this.player.hp === 0 || this.player.hp === 3) return;
    if (overlaps(this.player, { x: milk.x - 13, y: milk.y - 14, width: 26, height: 28 })) {
      this.player.hp += 1;
      this.milk = null;
      this.emit('pickup', milk);
    }
  }
}
