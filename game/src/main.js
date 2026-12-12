// Lantern Deep — main loop and game state. Carry the light through five
// depths of stone maze: brass keys for locked doors, braziers against
// the draining oil, a map that inks in behind you, and every run timed
// and counted. Deterministic ?shot= scenes stage the screenshots.

import { generateMaze, findPath } from './maze-gen.js';
import { levelConfig, parSeconds } from './levels.js';
import { createPlayer, movePlayer, playerCell, nearLockedDoor, TILE } from './player.js';
import { createInput } from './input.js';
import { drawWorld } from './render.js';
import { drawMinimap } from './minimap.js';
import { drawHud, drawTitleScreen, drawLevelComplete, drawGameOver, drawPaused, formatTime } from './hud.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const baseSeed = Number(params.get('seed') || 7);

const game = {
  state: 'title', levelIndex: 0, config: null, maze: null, player: null,
  explored: new Set(), chalk: new Set(), takenKeys: new Set(), usedBraziers: new Set(),
  keysHeld: 0, totalKeys: 0, oil: 100, elapsed: 0, steps: 0, stars: 0, bestTime: null,
  particles: [], toast: null, darkness: 0.8, camX: 0, camY: 0, warnedLowOil: false,
  doorToastAt: -9, stepSoundAt: 0,
};
let view = { w: 1280, h: 800, camX: 0, camY: 0, time: 0 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = view.w * dpr;
  canvas.height = view.h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function startLevel(index, seed = baseSeed + index * 101) {
  game.levelIndex = index;
  game.config = levelConfig(index);
  game.maze = generateMaze(game.config, seed);
  game.player = createPlayer(game.maze.start);
  game.explored = new Set();
  game.chalk = new Set();
  game.takenKeys = new Set();
  game.usedBraziers = new Set();
  game.keysHeld = 0;
  game.totalKeys = game.maze.keys.size;
  game.oil = game.config.oil;
  game.elapsed = 0;
  game.steps = 0;
  game.particles = [];
  game.toast = null;
  game.warnedLowOil = false;
  game.darkness = 0.8;
  markExplored();
  snapCamera();
  announce(`${game.config.name}. Find ${game.totalKeys} brass key${game.totalKeys > 1 ? 's' : ''} and reach the glowing gate.`);
}

function announce(text) { statusEl.textContent = text; }
function toast(text, seconds = 2.6) {
  game.toast = { text, until: view.time + seconds };
  announce(text);
}

function markExplored() {
  const { x, y } = playerCell(game.player);
  const radius = game.oil / game.config.oil > 0.45 ? 3 : 2;
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    if (dx * dx + dy * dy > radius * radius + 2) continue;
    const cx = x + dx, cy = y + dy;
    if (cx >= 0 && cy >= 0 && cx < game.maze.cols && cy < game.maze.rows) {
      game.explored.add(cy * game.maze.cols + cx);
    }
  }
}

function snapCamera() {
  const mazeW = game.maze.cols * TILE, mazeH = game.maze.rows * TILE;
  game.camX = clamp(game.player.x - view.w / 2, Math.min(0, mazeW - view.w), Math.max(0, mazeW - view.w));
  game.camY = clamp(game.player.y - view.h / 2, Math.min(0, mazeH - view.h), Math.max(0, mazeH - view.h));
  if (mazeW < view.w) game.camX = (mazeW - view.w) / 2;
  if (mazeH < view.h) game.camY = (mazeH - view.h) / 2;
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

const input = createInput(canvas, action => {
  if (shotMode) return;
  if (action === 'mute') { setMuted(!isMuted()); toast(isMuted() ? 'Sound off' : 'Sound on', 1.2); return; }
  if (action === 'confirm' || action === 'next') confirm();
  else if (action === 'restart' && game.state !== 'title') { startLevel(game.levelIndex); game.state = 'play'; }
  else if (action === 'pause') {
    if (game.state === 'play') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'play';
  } else if (action === 'chalk' && game.state === 'play') {
    const { x, y } = playerCell(game.player);
    const index = y * game.maze.cols + x;
    game.chalk.has(index) ? game.chalk.delete(index) : game.chalk.add(index);
    sfx.chalk();
  }
});

function confirm() {
  sfx.click();
  if (game.state === 'title') { startLevel(game.levelIndex); game.state = 'play'; }
  else if (game.state === 'complete') { startLevel(game.levelIndex + 1); game.state = 'play'; }
  else if (game.state === 'gameover') { startLevel(game.levelIndex); game.state = 'play'; }
  else if (game.state === 'paused') game.state = 'play';
}

function handleClick() {
  if (!input.click) return;
  const click = input.click;
  input.click = null;
  if (shotMode) return;
  if (game.state !== 'play') { confirm(); return; }
  const cell = {
    x: Math.floor((click.x + game.camX) / TILE),
    y: Math.floor((click.y + game.camY) / TILE),
  };
  if (cell.x < 0 || cell.y < 0 || cell.x >= game.maze.cols || cell.y >= game.maze.rows) return;
  const path = findPath(game.maze, playerCell(game.player), cell, game.keysHeld > 0);
  if (path && path.length > 1) {
    game.player.path = path.slice(1);
    sfx.click();
  } else {
    toast('No open route there — a locked door may bar the way', 1.8);
  }
}

function update(dt) {
  handleClick();
  updateParticles(dt);
  if (game.state !== 'play') return;

  game.elapsed += dt;
  game.oil -= game.config.drain * dt;
  if (game.oil < game.config.oil * 0.25 && !game.warnedLowOil) {
    game.warnedLowOil = true;
    sfx.lowOil();
    toast('The lantern gutters — find a brazier!', 3);
  }
  if (game.oil <= 0) {
    game.oil = 0;
    game.state = 'gameover';
    sfx.lose();
    announce('The lantern died. Press Enter to retry.');
    return;
  }

  const before = playerCell(game.player);
  const bumped = movePlayer(game.player, game.maze, input.dirX, input.dirY, dt);
  if (input.dirX || input.dirY) game.player.path = [];
  if (bumped && view.time - game.doorToastAt > 0.35) sfx.bump();
  if (game.player.moving && view.time - game.stepSoundAt > 0.34) {
    game.stepSoundAt = view.time;
    sfx.step();
  }
  const cell = playerCell(game.player);
  if (cell.x !== before.x || cell.y !== before.y) {
    game.steps++;
    markExplored();
    onEnterCell(cell);
  }
  tryDoor();
  spawnAmbientParticles(dt);

  const targetX = game.player.x - view.w / 2, targetY = game.player.y - view.h / 2;
  game.camX += (targetX - game.camX) * Math.min(1, dt * 6);
  game.camY += (targetY - game.camY) * Math.min(1, dt * 6);
  snapCameraClamp();
}

function snapCameraClamp() {
  const mazeW = game.maze.cols * TILE, mazeH = game.maze.rows * TILE;
  game.camX = mazeW < view.w ? (mazeW - view.w) / 2 : clamp(game.camX, 0, mazeW - view.w);
  game.camY = mazeH < view.h ? (mazeH - view.h) / 2 : clamp(game.camY, 0, mazeH - view.h);
}

function onEnterCell(cell) {
  const index = cell.y * game.maze.cols + cell.x;
  if (game.maze.keys.has(index) && !game.takenKeys.has(index)) {
    game.takenKeys.add(index);
    game.keysHeld++;
    sfx.key();
    burst(game.player.x, game.player.y, '#ffd94d', 22);
    toast('🗝 Brass key found!');
  }
  if (game.maze.braziers.has(index) && !game.usedBraziers.has(index)) {
    game.usedBraziers.add(index);
    game.oil = Math.min(game.config.oil, game.oil + 45);
    game.warnedLowOil = game.oil < game.config.oil * 0.25;
    sfx.brazier();
    burst(game.player.x, game.player.y, '#ff9a3c', 26);
    toast('🔥 Lantern refilled at the brazier');
  }
  if (cell.x === game.maze.exit.x && cell.y === game.maze.exit.y) completeLevel();
}

function tryDoor() {
  const doorIndex = nearLockedDoor(game.player, game.maze);
  if (doorIndex < 0) return;
  if (game.keysHeld > 0) {
    game.maze.doors.get(doorIndex).locked = false;
    game.keysHeld--;
    sfx.doorOpen();
    const cx = (doorIndex % game.maze.cols + 0.5) * TILE;
    const cy = (((doorIndex / game.maze.cols) | 0) + 0.5) * TILE;
    burst(cx, cy, '#ffd94d', 30);
    toast('🗝 The brass key turns — the door grinds open!');
  } else if (view.time - game.doorToastAt > 2.4) {
    game.doorToastAt = view.time;
    sfx.doorLocked();
    toast('🔒 Locked. A brass key hides somewhere behind you…');
  }
}

function completeLevel() {
  game.state = 'complete';
  const par = parSeconds(game.config, game.maze.solution.length);
  game.stars = game.elapsed <= par && game.oil > 22 ? 3 : game.elapsed <= par * 1.7 ? 2 : 1;
  const key = `lantern-deep-best-${game.levelIndex}`;
  const previous = Number(localStorage.getItem(key) || 0);
  if (!previous || game.elapsed < previous) localStorage.setItem(key, String(Math.round(game.elapsed)));
  game.bestTime = Number(localStorage.getItem(key));
  sfx.win();
  burst(game.player.x, game.player.y, '#5dff9d', 46);
  announce(`Gate reached in ${formatTime(game.elapsed)} with ${game.steps} steps.`);
}

function burst(x, y, colour, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 26 + Math.random() * 95;
    game.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 34,
      life: 0.7 + Math.random() * 0.7, maxLife: 1.4,
      size: 1.6 + Math.random() * 2.6, colour,
    });
  }
}

function spawnAmbientParticles(dt) {
  if (Math.random() < dt * 14) {
    const ex = (game.maze.exit.x + 0.5) * TILE, ey = (game.maze.exit.y + 0.5) * TILE;
    game.particles.push({
      x: ex + (Math.random() - 0.5) * 26, y: ey + 16,
      vx: (Math.random() - 0.5) * 12, vy: -26 - Math.random() * 30,
      life: 1.6, maxLife: 1.6, size: 2.2, colour: '#8affbe',
    });
  }
  for (const index of game.maze.braziers) {
    if (game.usedBraziers.has(index) || Math.random() > dt * 9) continue;
    const cx = (index % game.maze.cols + 0.5) * TILE;
    const cy = (((index / game.maze.cols) | 0) + 0.5) * TILE;
    game.particles.push({
      x: cx + (Math.random() - 0.5) * 12, y: cy - 8,
      vx: (Math.random() - 0.5) * 10, vy: -34 - Math.random() * 26,
      life: 0.9, maxLife: 0.9, size: 2, colour: '#ffb84d',
    });
  }
}

function updateParticles(dt) {
  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy -= 22 * dt;
    pt.life -= dt;
  }
  game.particles = game.particles.filter(pt => pt.life > 0);
}

function draw() {
  view.camX = game.camX;
  view.camY = game.camY;
  drawWorld(ctx, game, view);
  if (game.state !== 'title') {
    drawHud(ctx, game, view);
    const mapW = 302;
    const mapH = Math.min(308, 42 + (mapW - 20) * game.maze.rows / game.maze.cols);
    drawMinimap(ctx, game, view.w - mapW - 14, 14, mapW, mapH);
  }
  if (game.state === 'title') drawTitleScreen(ctx, game, view);
  else if (game.state === 'complete') drawLevelComplete(ctx, game, view);
  else if (game.state === 'gameover') drawGameOver(ctx, game, view);
  else if (game.state === 'paused') drawPaused(ctx, view);
}

// --- Deterministic screenshot scenes: real game state, staged ------------
function exploreAlongSolution(fraction, radius = 2) {
  const upto = Math.floor(game.maze.solution.length * fraction);
  for (let i = 0; i <= upto; i++) {
    const index = game.maze.solution[i];
    const cx = index % game.maze.cols, cy = (index / game.maze.cols) | 0;
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < game.maze.cols && y < game.maze.rows) {
        game.explored.add(y * game.maze.cols + x);
      }
    }
  }
}

function placePlayerAtSolution(fraction) {
  const index = game.maze.solution[Math.floor(game.maze.solution.length * fraction)];
  game.player.x = (index % game.maze.cols + 0.5) * TILE;
  game.player.y = (((index / game.maze.cols) | 0) + 0.5) * TILE;
  game.player.faceX = 1; game.player.faceY = 0;
  snapCamera();
}

function setupShot(name) {
  view.time = 2.4;
  if (name === 'start') {
    startLevel(2, baseSeed + 202);
    game.state = 'title';
    game.darkness = 0.52;
    exploreAlongSolution(0.55, 3);
    placePlayerAtSolution(0.3);
    game.camX = (game.maze.cols * TILE - view.w) / 2;
    game.camY = (game.maze.rows * TILE - view.h) / 2;
  } else if (name === 'play') {
    startLevel(2, baseSeed + 202);
    game.state = 'play';
    exploreAlongSolution(0.52);
    placePlayerAtSolution(0.5);
    game.elapsed = 83; game.steps = 87; game.oil = 62;
    game.keysHeld = 1;
    game.chalk.add(game.maze.solution[Math.floor(game.maze.solution.length * 0.34)]);
    toast('🗝 Brass key found!', 99);
  } else if (name === 'key') {
    startLevel(2, baseSeed + 202);
    game.state = 'play';
    const doorIndex = [...game.maze.doors.keys()][0];
    const before = game.maze.solution[game.maze.solution.indexOf(doorIndex) - 1];
    exploreAlongSolution(game.maze.solution.indexOf(doorIndex) / game.maze.solution.length);
    game.player.x = (before % game.maze.cols + 0.5) * TILE;
    game.player.y = (((before / game.maze.cols) | 0) + 0.5) * TILE;
    const dx = (doorIndex % game.maze.cols) - (before % game.maze.cols);
    const dy = ((doorIndex / game.maze.cols) | 0) - ((before / game.maze.cols) | 0);
    game.player.faceX = dx; game.player.faceY = dy;
    game.elapsed = 64; game.steps = 58; game.oil = 74;
    game.keysHeld = 1;
    snapCamera();
    toast('🔒 Locked door — your brass key fits!', 99);
  } else if (name === 'end') {
    startLevel(1, baseSeed + 101);
    game.state = 'complete';
    exploreAlongSolution(1, 2);
    placePlayerAtSolution(0.999);
    game.elapsed = 74; game.steps = 96; game.oil = 41;
    game.stars = 3; game.bestTime = 74;
    game.keysHeld = 0;
  }
  markExplored();
  for (let i = 0; i < 26; i++) spawnAmbientParticles(0.12);
  updateParticles(0.3);
}

if (shotMode) setupShot(shotMode);
else { startLevel(0); game.state = 'title'; game.darkness = 0.58; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    view.time += dt;
    update(dt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
