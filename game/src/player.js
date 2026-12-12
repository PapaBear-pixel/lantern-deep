// The lantern-bearer: smooth pixel movement with wall sliding, plus
// click-to-move path following. One cell is TILE pixels square.

import { NORTH, EAST, SOUTH, WEST } from './maze-gen.js';

export const TILE = 48;
const RADIUS = 13;
const WALL_HALF = 7;
const SPEED = 205;

export function createPlayer(start) {
  return {
    x: (start.x + 0.5) * TILE,
    y: (start.y + 0.5) * TILE,
    faceX: 1, faceY: 0,
    moving: false,
    walkPhase: 0,
    path: [],          // click-to-move waypoints, cell centres
    cellX: start.x, cellY: start.y,
  };
}

export function playerCell(player) {
  return { x: Math.floor(player.x / TILE), y: Math.floor(player.y / TILE) };
}

// Returns true if the player bumped a wall this frame (for sound/feel).
export function movePlayer(player, maze, dirX, dirY, dt) {
  let vx = dirX, vy = dirY;
  if (!vx && !vy && player.path.length) {
    const target = player.path[0];
    const dx = (target.x + 0.5) * TILE - player.x;
    const dy = (target.y + 0.5) * TILE - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 5) player.path.shift();
    else { vx = dx / dist; vy = dy / dist; }
  }
  player.moving = !!(vx || vy);
  if (!player.moving) return false;
  player.faceX = vx; player.faceY = vy;
  player.walkPhase += dt * 11;

  const stepX = vx * SPEED * dt, stepY = vy * SPEED * dt;
  let bumped = false;
  if (stepX && !tryMove(player, maze, stepX, 0)) bumped = true;
  if (stepY && !tryMove(player, maze, 0, stepY)) bumped = true;
  if (bumped && player.path.length && !dirX && !dirY) player.path = [];
  return bumped;
}

function tryMove(player, maze, dx, dy) {
  const nx = player.x + dx, ny = player.y + dy;
  if (collides(maze, nx, ny)) return false;
  player.x = nx; player.y = ny;
  return true;
}

function collides(maze, px, py) {
  const cx = Math.floor(px / TILE), cy = Math.floor(py / TILE);
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) {
        if (rectHit(px, py, x * TILE, y * TILE, TILE, TILE)) return true;
        continue;
      }
      const w = maze.walls[y * maze.cols + x];
      const left = x * TILE, top = y * TILE;
      if ((w & NORTH) && rectHit(px, py, left - WALL_HALF, top - WALL_HALF, TILE + WALL_HALF * 2, WALL_HALF * 2)) return true;
      if ((w & SOUTH) && rectHit(px, py, left - WALL_HALF, top + TILE - WALL_HALF, TILE + WALL_HALF * 2, WALL_HALF * 2)) return true;
      if ((w & WEST) && rectHit(px, py, left - WALL_HALF, top - WALL_HALF, WALL_HALF * 2, TILE + WALL_HALF * 2)) return true;
      if ((w & EAST) && rectHit(px, py, left + TILE - WALL_HALF, top - WALL_HALF, WALL_HALF * 2, TILE + WALL_HALF * 2)) return true;
      const door = maze.doors.get(y * maze.cols + x);
      if (door && door.locked && rectHit(px, py, left + 5, top + 5, TILE - 10, TILE - 10)) return true;
    }
  }
  return false;
}

function rectHit(px, py, rx, ry, rw, rh) {
  const nearestX = Math.max(rx, Math.min(px, rx + rw));
  const nearestY = Math.max(ry, Math.min(py, ry + rh));
  const dx = px - nearestX, dy = py - nearestY;
  return dx * dx + dy * dy < RADIUS * RADIUS;
}

// Is the player close enough to a locked door to try its handle?
export function nearLockedDoor(player, maze) {
  const { x, y } = playerCell(player);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const cx = x + dx, cy = y + dy;
    if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) continue;
    const door = maze.doors.get(cy * maze.cols + cx);
    if (!door || !door.locked) continue;
    const dist = Math.hypot((cx + 0.5) * TILE - player.x, (cy + 0.5) * TILE - player.y);
    if (dist < TILE * 1.15) return cy * maze.cols + cx;
  }
  return -1;
}
