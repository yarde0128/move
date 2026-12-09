export const INK = '#343b2b';
const GOLD = '#ffd15e';
const CREAM = '#fff0b5';
const SHADOW = '#e7a43f';
const LINE = '#5d472b';
const TAU = Math.PI * 2;

export function oval(ctx, x, y, rx, ry, fill, outline, width = 2, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function rounded(ctx, x, y, width, height, radius, fill, outline) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

export function star(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x + radius * 0.18, y - radius * 0.2, x + radius, y);
  ctx.quadraticCurveTo(x + radius * 0.18, y + radius * 0.2, x, y + radius);
  ctx.quadraticCurveTo(x - radius * 0.18, y + radius * 0.2, x - radius, y);
  ctx.quadraticCurveTo(x - radius * 0.18, y - radius * 0.2, x, y - radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

const FROG_BODY = new Path2D('M -26 -33 C -24 -46 -15 -50 0 -50 C 17 -50 24 -43 27 -32 C 34 -20 32 -10 21 -6 C 9 -1 -15 -2 -24 -8 C -32 -13 -33 -22 -26 -33 Z');
const FROG_HEAD = new Path2D('M -32 -43 C -33 -49 -28 -53 -24 -54 C -26 -67 -19 -74 -11 -73 C -5 -73 -1 -69 0 -63 C 3 -70 9 -74 17 -72 C 27 -71 30 -64 27 -55 C 34 -53 37 -48 34 -41 C 30 -30 17 -32 1 -32 C -12 -31 -31 -32 -32 -43 Z');
const BELLY = new Path2D('M -22 -26 C -21 -36 -11 -42 2 -41 C 18 -41 26 -31 26 -21 C 26 -11 19 -7 2 -7 C -15 -7 -25 -12 -22 -26 Z');
const MOUTH = new Path2D('M -16 -44 C -10 -40 8 -40 19 -46 C 18 -31 10 -27 1 -28 C -8 -29 -13 -33 -16 -44 Z');

function paintPath(ctx, path, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.fill(path);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.25;
    ctx.stroke(path);
  }
}

function curve(ctx, x, y, cx, cy, endX, endY, color, width) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(cx, cy, endX, endY);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.stroke();
}

function limb(ctx, start, joint, end) {
  curve(ctx, ...start, ...joint, ...end, LINE, 6.6);
  curve(ctx, ...start, ...joint, ...end, GOLD, 3.7);
}

function eye(ctx, x, y, expression, tilt = 0) {
  if (expression === 'laugh' || expression === 'blink') {
    curve(ctx, x - 5, y + 1, x, y - (expression === 'laugh' ? 9 : 0), x + 5, y + 1, LINE, 2);
    return;
  }
  oval(ctx, x, y, 8.2, 9.1, '#fffae3', LINE, 1.4, tilt);
  oval(ctx, x + 1.5, y + 0.25, 4.9, 6, '#7ea572', null, 0, tilt);
  oval(ctx, x + 2.4, y + 0.65, 2.9, 4.35, '#344934');
  oval(ctx, x + 1.1, y - 2.4, 1.5, 1.6, '#fffef1');
}

function drawFrog(ctx, pose, clock) {
  const running = pose === 'run';
  const kicking = running ? Math.sin(clock * 15) * 11 : 0;
  const airborne = pose === 'jump' || pose === 'fall';
  const laugh = pose === 'laugh';
  const blink = clock % 4.65 > 4.48 || pose === 'land';
  const expression = laugh ? 'laugh' : blink ? 'blink' : pose;
  const footY = airborne ? -4 : -2;
  const legLift = airborne ? -8 : 0;
  limb(ctx, [-13, -15], [-20 - kicking, -9], [-15 - kicking, footY + legLift]);
  limb(ctx, [13, -15], [20 + kicking, -9], [15 + kicking, footY]);
  oval(ctx, -13 - kicking, footY + legLift, 9.2, 3.4, SHADOW, LINE, 1.6, -0.14);
  oval(ctx, 17 + kicking, footY, 8.8, 3.5, GOLD, LINE, 1.6, 0.08);

  const leftHand = laugh ? [-12, -18] : airborne ? [-32, -30] : [-30 + kicking, -15];
  const rightHand = laugh ? [13, -19] : airborne ? [33, -39] : [32 - kicking, -17];
  limb(ctx, [-22, -37], [-36, -31], leftHand);
  limb(ctx, [23, -36], [39, -32], rightHand);

  paintPath(ctx, FROG_BODY, GOLD, LINE);
  paintPath(ctx, BELLY, CREAM);
  oval(ctx, 2, -18, 2.1, 1.35, '#d9a451');
  oval(ctx, -12, -24, 6.7, 5.4, '#fff6cb', null, 0, -0.6);

  if (laugh) {
    limb(ctx, [-23, -30], [-25, -18], leftHand);
    limb(ctx, [24, -29], [26, -17], rightHand);
  }
  oval(ctx, ...leftHand, 4.2, 3.4, GOLD, LINE, 1.3, -0.25);
  oval(ctx, ...rightHand, 4.1, 3.45, GOLD, LINE, 1.3, 0.12);

  ctx.save();
  ctx.rotate(laugh ? -0.08 : 0);
  paintPath(ctx, FROG_HEAD, GOLD, LINE);
  oval(ctx, 4, -43, 29.2, 9, '#ffe18a', null, 0, -0.045);
  eye(ctx, -12, -61, expression, -0.13);
  eye(ctx, 15, -61, expression, 0.12);
  oval(ctx, -23, -45, 5, 2.7, '#eab477', null, 0, -0.2);
  oval(ctx, 26, -45, 4.9, 2.7, '#eab477', null, 0, 0.16);
  oval(ctx, 1, -50, 0.9, 1.35, '#a47837', null, 0, 0.39);
  oval(ctx, 6, -51, 0.85, 1.2, '#a47837', null, 0, -0.29);
  if (laugh) {
    paintPath(ctx, MOUTH, '#65372d', LINE);
    oval(ctx, 2, -33, 8.3, 3.3, '#e88066', null, 0, 0.08);
    curve(ctx, -10, -42, 2, -39, 14, -44, '#fff5d9', 2.75);
  } else if (pose === 'hurt' || airborne) {
    oval(ctx, 5, -41, pose === 'hurt' ? 4.2 : 3.2, 4, '#92573a', LINE, 1.15);
  } else {
    curve(ctx, -10, -41, 3, -35, 16, -43, LINE, 2);
  }
  ctx.restore();
}

function drawEgg(ctx, clock, laugh) {
  oval(ctx, -10, -2, 7.8, 3.7, SHADOW, LINE, 1.5);
  oval(ctx, 12, -2, 8, 3.8, GOLD, LINE, 1.5);
  const shell = new Path2D('M -27 -24 C -26 -41 -13 -63 1 -63 C 16 -63 27 -41 28 -24 C 31 -5 17 -1 0 -2 C -17 -2 -30 -7 -27 -24 Z');
  paintPath(ctx, shell, '#f9cc5e', LINE);
  oval(ctx, -12, -34, 7.5, 16, '#ffe88e', null, 0, 0.39);
  oval(ctx, 2, -18, 17, 9, '#ffe69a');
  const expression = laugh ? 'laugh' : clock % 4.9 > 4.67 ? 'blink' : 'idle';
  eye(ctx, -10, -35, expression);
  eye(ctx, 12, -35, expression);
  oval(ctx, 2, -24, 3, 2.1, '#956443');
}

function drawMouse(ctx, clock, laugh) {
  curve(ctx, 15, -13, 48, -3, 39, -29, LINE, 5.5);
  curve(ctx, 15, -13, 48, -3, 39, -29, SHADOW, 2.9);
  oval(ctx, -16, -2, 9.2, 3.7, SHADOW, LINE, 1.5);
  oval(ctx, 17, -2, 9.2, 3.7, GOLD, LINE, 1.5);
  for (const x of [-22, 22]) {
    oval(ctx, x, -56, 15.5, 15.5, GOLD, LINE, 2.2);
    oval(ctx, x, -56, 9.3, 9.3, '#eeb277');
  }
  oval(ctx, 0, -26, 29.5, 25, GOLD, LINE, 2.2);
  oval(ctx, 3, -20, 19.3, 15.4, CREAM);
  const expression = laugh ? 'laugh' : clock % 5 > 4.8 ? 'blink' : 'idle';
  eye(ctx, -12, -34, expression);
  eye(ctx, 13, -34, expression);
  oval(ctx, 4, -24, 4.8, 3, '#93523b');
  curve(ctx, -2, -18, 4, -12, 12, -20, LINE, 1.6);
  for (const x of [-24, 26]) oval(ctx, x, -20, 4.1, 2.3, '#eab477');
}

export function character(ctx, { x, y, scale = 1, variant = 'frog', pose = 'idle',
  clock = 0, facing = 1, landing = 0, shadow = true, alpha = 1 }) {
  const airborne = pose === 'jump' || pose === 'fall';
  const laugh = pose === 'laugh';
  const run = pose === 'run';
  const lift = airborne ? 0 : Math.abs(Math.sin(clock * (run ? 15 : laugh ? 10 : 2.3))) * (run ? 3 : laugh ? 5 : 1.4);
  const squash = landing * 0.48;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (shadow && !airborne) oval(ctx, 0, 1, 26 * scale, 5 * scale, '#2b392949');
  ctx.translate(0, -lift * scale);
  ctx.scale(facing * scale * (1 + squash), scale * (1 - squash));
  if (run || airborne) ctx.rotate(run ? 0.09 : pose === 'jump' ? -0.06 : 0.08);
  if (variant === 'egg') drawEgg(ctx, clock, laugh);
  else if (variant === 'mouse') drawMouse(ctx, clock, laugh);
  else drawFrog(ctx, pose, clock);
  ctx.restore();
}

export function bottle(ctx, x, y, clock) {
  ctx.save();
  ctx.translate(x, y + Math.sin(clock * 4.7) * 2);
  oval(ctx, 0, 16, 12, 3, '#554f3859');
  rounded(ctx, -10, -9, 20, 23, 7, '#fff5d3', LINE);
  rounded(ctx, -6, -14, 12, 7, 2, '#86c5a2', LINE);
  rounded(ctx, -8, -4, 16, 11, 3, '#bad9ac');
  star(ctx, 0, 2, 5, '#f9fff0');
  ctx.restore();
}
