// Rendering the deep: procedural stone floors and brick walls, a hooded
// lantern-bearer, glowing braziers and exit gate, and a darkness overlay
// punched through by every light source. The maze stays faintly visible
// beyond the lantern so the route always reads.

import { NORTH, EAST, SOUTH, WEST } from './maze-gen.js';
import { TILE } from './player.js';
import { tileHash } from './rng.js';

let darkness = null;

export function drawWorld(ctx, game, view) {
  const { maze } = game;
  ctx.fillStyle = '#0a0c12';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(-view.camX, -view.camY);

  const x0 = Math.max(0, Math.floor(view.camX / TILE) - 1);
  const y0 = Math.max(0, Math.floor(view.camY / TILE) - 1);
  const x1 = Math.min(maze.cols - 1, Math.ceil((view.camX + view.w) / TILE) + 1);
  const y1 = Math.min(maze.rows - 1, Math.ceil((view.camY + view.h) / TILE) + 1);

  drawFloor(ctx, maze, x0, y0, x1, y1);
  drawChalkMarks(ctx, game);
  drawBraziers(ctx, game, view.time);
  drawKeys(ctx, game, view.time);
  drawDoors(ctx, game);
  drawExitGate(ctx, game, view.time);
  drawWalls(ctx, maze, x0, y0, x1, y1);
  drawLanternBearer(ctx, game, view.time);
  drawParticles(ctx, game);
  ctx.restore();

  drawDarkness(ctx, game, view);
}

function drawFloor(ctx, maze, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const h = tileHash(x, y);
    const light = 26 + h * 12;
    ctx.fillStyle = `rgb(${light * 0.92 | 0},${light | 0},${light * 1.35 | 0})`;
    ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
    if (h > 0.82) { // moss in the cracks
      ctx.fillStyle = 'rgba(74, 122, 74, 0.5)';
      ctx.beginPath();
      ctx.arc(x * TILE + 8 + h * 30, y * TILE + 10 + tileHash(y, x) * 28, 3 + h * 4, 0, 7);
      ctx.fill();
    }
    if (h < 0.14) { // a hairline crack
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      const cx = x * TILE + 8 + h * 200, cy = y * TILE + 6;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 7, cy + 14);
      ctx.lineTo(cx + 2, cy + 26);
      ctx.stroke();
    }
  }
}

function drawWalls(ctx, maze, x0, y0, x1, y1) {
  const half = 8;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const w = maze.walls[y * maze.cols + x];
    const left = x * TILE, top = y * TILE;
    if (w & NORTH) wallSegment(ctx, left - half, top - half, TILE + half * 2, half * 2, x, y, true);
    if (w & WEST) wallSegment(ctx, left - half, top - half, half * 2, TILE + half * 2, x, y, false);
    if ((w & EAST) && x === maze.cols - 1) wallSegment(ctx, left + TILE - half, top - half, half * 2, TILE + half * 2, x, y, false);
    if ((w & SOUTH) && y === maze.rows - 1) wallSegment(ctx, left - half, top + TILE - half, TILE + half * 2, half * 2, x, y, true);
  }
  // Stone pillars where walls meet give the corridors their rhythm.
  for (let y = y0; y <= y1 + 1; y++) for (let x = x0; x <= x1 + 1; x++) {
    ctx.fillStyle = '#4a5878';
    ctx.fillRect(x * TILE - 9, y * TILE - 9, 18, 18);
    ctx.fillStyle = '#67779e';
    ctx.fillRect(x * TILE - 9, y * TILE - 9, 18, 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.strokeRect(x * TILE - 9.5, y * TILE - 9.5, 19, 19);
  }
}

function wallSegment(ctx, x, y, w, h, cellX, cellY, horizontal) {
  const grad = horizontal
    ? ctx.createLinearGradient(x, y, x, y + h)
    : ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#5d6d94');
  grad.addColorStop(0.45, '#435274');
  grad.addColorStop(1, '#2c3852');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // Brick joints, offset per cell so no two stretches match.
  ctx.strokeStyle = 'rgba(10, 14, 24, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const joints = 3;
  for (let i = 1; i <= joints; i++) {
    const t = (i + tileHash(cellX, cellY, i) * 0.5) / (joints + 0.5);
    if (horizontal) { ctx.moveTo(x + w * t, y + 2); ctx.lineTo(x + w * t, y + h - 2); }
    else { ctx.moveTo(x + 2, y + h * t); ctx.lineTo(x + w - 2, y + h * t); }
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(190, 208, 240, 0.35)';
  if (horizontal) ctx.fillRect(x, y, w, 2.5); else ctx.fillRect(x, y, 2.5, h);
}

function drawChalkMarks(ctx, game) {
  ctx.strokeStyle = 'rgba(245, 240, 220, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const index of game.chalk) {
    const cx = (index % game.maze.cols + 0.5) * TILE;
    const cy = (((index / game.maze.cols) | 0) + 0.5) * TILE;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9);
    ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9);
    ctx.stroke();
  }
}

function drawBraziers(ctx, game, time) {
  for (const index of game.maze.braziers) {
    const cx = (index % game.maze.cols + 0.5) * TILE;
    const cy = (((index / game.maze.cols) | 0) + 0.5) * TILE;
    const used = game.usedBraziers.has(index);
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 15, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6b4a26';
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 16, 7, 0, 0, 7); ctx.fill();
    ctx.fillRect(cx - 3, cy + 6, 6, 9);
    if (used) {
      ctx.fillStyle = '#555';
      ctx.beginPath(); ctx.ellipse(cx, cy + 2, 11, 4, 0, 0, 7); ctx.fill();
      continue;
    }
    const flicker = 1 + Math.sin(time * 9 + index) * 0.16;
    flame(ctx, cx, cy + 2, 13 * flicker, '#ff7a26');
    flame(ctx, cx, cy + 2, 8 * flicker, '#ffb84d');
    flame(ctx, cx, cy + 2, 4.5 * flicker, '#fff0b3');
  }
}

function flame(ctx, cx, baseY, size, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.55, baseY);
  ctx.quadraticCurveTo(cx - size * 0.5, baseY - size * 1.1, cx, baseY - size * 1.9);
  ctx.quadraticCurveTo(cx + size * 0.5, baseY - size * 1.1, cx + size * 0.55, baseY);
  ctx.closePath();
  ctx.fill();
}

function drawKeys(ctx, game, time) {
  for (const index of game.maze.keys) {
    if (game.takenKeys.has(index)) continue;
    const cx = (index % game.maze.cols + 0.5) * TILE;
    const cy = (((index / game.maze.cols) | 0) + 0.5) * TILE + Math.sin(time * 2.6 + index) * 3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.6);
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-9, 0, 7, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(15, 0); ctx.stroke();
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(9, 0); ctx.lineTo(9, 7);
    ctx.moveTo(15, 0); ctx.lineTo(15, 9);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDoors(ctx, game) {
  for (const [index, door] of game.maze.doors) {
    const left = (index % game.maze.cols) * TILE;
    const top = ((index / game.maze.cols) | 0) * TILE;
    if (!door.locked) { // swung open: just the frame and a fallen bar
      ctx.strokeStyle = 'rgba(150, 110, 60, 0.8)';
      ctx.lineWidth = 4;
      ctx.strokeRect(left + 4, top + 4, TILE - 8, TILE - 8);
      continue;
    }
    const grad = ctx.createLinearGradient(left, top, left + TILE, top);
    grad.addColorStop(0, '#5a3d20');
    grad.addColorStop(0.5, '#7a552c');
    grad.addColorStop(1, '#4c3319');
    ctx.fillStyle = grad;
    ctx.fillRect(left + 3, top + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(left + 3 + i * (TILE - 6) / 4, top + 4);
      ctx.lineTo(left + 3 + i * (TILE - 6) / 4, top + TILE - 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#2e2e38'; // iron bands
    ctx.fillRect(left + 3, top + 10, TILE - 6, 5);
    ctx.fillRect(left + 3, top + TILE - 15, TILE - 6, 5);
    // Brass lock plate, big enough to read at a glance.
    const cx = left + TILE / 2, cy = top + TILE / 2;
    ctx.fillStyle = '#c9a13b';
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#3a2a08';
    ctx.beginPath(); ctx.arc(cx, cy - 2, 3.4, 0, 7); ctx.fill();
    ctx.fillRect(cx - 2, cy - 1, 4, 7);
  }
}

function drawExitGate(ctx, game, time) {
  const { exit } = game.maze;
  const cx = (exit.x + 0.5) * TILE, cy = (exit.y + 0.5) * TILE;
  const pulse = 0.75 + Math.sin(time * 2.2) * 0.25;
  ctx.save();
  ctx.shadowColor = '#5dff9d';
  ctx.shadowBlur = 26 * pulse;
  ctx.strokeStyle = '#8affbe';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy + 20);
  ctx.lineTo(cx - 16, cy - 6);
  ctx.quadraticCurveTo(cx, cy - 26, cx + 16, cy - 6);
  ctx.lineTo(cx + 16, cy + 20);
  ctx.stroke();
  ctx.shadowBlur = 0;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  glow.addColorStop(0, `rgba(160, 255, 200, ${0.75 * pulse})`);
  glow.addColorStop(1, 'rgba(80, 255, 160, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7); ctx.fill();
  // Stairs rising into the light.
  ctx.fillStyle = 'rgba(220, 255, 235, 0.9)';
  for (let i = 0; i < 3; i++) ctx.fillRect(cx - 12 + i * 2, cy + 16 - i * 7, 24 - i * 4, 3.4);
  ctx.restore();
}

function drawLanternBearer(ctx, game, time) {
  const p = game.player;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2.2 : Math.sin(time * 2) * 0.8;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(0, 15, 13, 5, 0, 0, 7); ctx.fill();
  // Cloak
  const cloak = ctx.createLinearGradient(0, -16, 0, 16);
  cloak.addColorStop(0, '#7a4a8f');
  cloak.addColorStop(1, '#4a2a63');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.quadraticCurveTo(14, -8, 12, 14);
  ctx.quadraticCurveTo(0, 19, -12, 14);
  ctx.quadraticCurveTo(-14, -8, 0, -17);
  ctx.fill();
  // Hood and face in shadow
  ctx.fillStyle = '#5d3873';
  ctx.beginPath(); ctx.arc(0, -11, 9.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#1c1426';
  ctx.beginPath(); ctx.arc(p.faceX * 2.5, -10 + p.faceY * 2, 6.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(p.faceX * 2.5 - 2.4, -11 + p.faceY * 2, 1.3, 0, 7);
  ctx.arc(p.faceX * 2.5 + 2.4, -11 + p.faceY * 2, 1.3, 0, 7);
  ctx.fill();
  // The lantern, held toward the facing side, swinging as you walk.
  const swing = p.moving ? Math.sin(p.walkPhase) * 3 : Math.sin(time * 1.8) * 1.2;
  const lx = p.faceX * 15 + swing * 0.4, ly = 2 + p.faceY * 6 + Math.abs(swing) * 0.3;
  ctx.strokeStyle = '#2c2c34';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(p.faceX * 7, -2); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.shadowColor = '#ffb84d';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#3a2c14';
  ctx.fillRect(lx - 5.5, ly - 8, 11, 14);
  ctx.fillStyle = '#ffcf7a';
  ctx.fillRect(lx - 3.6, ly - 5.5, 7.2, 9);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(lx, ly, 2.6, 0, 7); ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    const fade = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = fade * 0.9;
    ctx.fillStyle = pt.colour;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * fade + 0.4, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDarkness(ctx, game, view) {
  if (!darkness) darkness = document.createElement('canvas');
  if (darkness.width !== view.w || darkness.height !== view.h) {
    darkness.width = view.w; darkness.height = view.h;
  }
  const dctx = darkness.getContext('2d');
  dctx.globalCompositeOperation = 'source-over';
  dctx.clearRect(0, 0, view.w, view.h);
  dctx.fillStyle = `rgba(5, 7, 16, ${game.darkness})`;
  dctx.fillRect(0, 0, view.w, view.h);
  dctx.globalCompositeOperation = 'destination-out';

  const oilFrac = Math.max(0, game.oil / game.config.oil);
  const flicker = 1 + Math.sin(view.time * 7.3) * 0.025 + Math.sin(view.time * 13.7) * 0.018;
  const radius = (150 + 235 * oilFrac) * flicker;
  punchLight(dctx, game.player.x - view.camX, game.player.y - view.camY, radius, 0.96);

  for (const index of game.maze.braziers) {
    if (game.usedBraziers.has(index)) continue;
    const cx = (index % game.maze.cols + 0.5) * TILE - view.camX;
    const cy = (((index / game.maze.cols) | 0) + 0.5) * TILE - view.camY;
    if (cx > -160 && cy > -160 && cx < view.w + 160 && cy < view.h + 160) {
      punchLight(dctx, cx, cy, 130, 0.85);
    }
  }
  const ex = (game.maze.exit.x + 0.5) * TILE - view.camX;
  const ey = (game.maze.exit.y + 0.5) * TILE - view.camY;
  punchLight(dctx, ex, ey, 170, 0.92);
  for (const index of game.maze.keys) {
    if (game.takenKeys.has(index)) continue;
    const cx = (index % game.maze.cols + 0.5) * TILE - view.camX;
    const cy = (((index / game.maze.cols) | 0) + 0.5) * TILE - view.camY;
    punchLight(dctx, cx, cy, 74, 0.7);
  }
  ctx.drawImage(darkness, 0, 0);

  // Warm tint inside the lantern's reach.
  const warm = ctx.createRadialGradient(
    game.player.x - view.camX, game.player.y - view.camY, 10,
    game.player.x - view.camX, game.player.y - view.camY, radius);
  warm.addColorStop(0, 'rgba(255, 176, 84, 0.16)');
  warm.addColorStop(1, 'rgba(255, 176, 84, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, view.w, view.h);
}

function punchLight(dctx, x, y, radius, strength) {
  const grad = dctx.createRadialGradient(x, y, 4, x, y, radius);
  grad.addColorStop(0, `rgba(0,0,0,${strength})`);
  grad.addColorStop(0.55, `rgba(0,0,0,${strength * 0.72})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  dctx.fillStyle = grad;
  dctx.beginPath(); dctx.arc(x, y, radius, 0, 7); dctx.fill();
}
