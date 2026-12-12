// Maze generation: a recursive-backtracker labyrinth, lightly braided so
// wrong turns loop back instead of always dead-ending, then dressed with
// locked doors on the true route, keys hidden off it, and oil braziers.

import { makeRng, rngInt, shuffle } from './rng.js';

export const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;
export const DIRS = [
  { dx: 0, dy: -1, wall: NORTH, opposite: SOUTH },
  { dx: 1, dy: 0, wall: EAST, opposite: WEST },
  { dx: 0, dy: 1, wall: SOUTH, opposite: NORTH },
  { dx: -1, dy: 0, wall: WEST, opposite: EAST },
];

export function generateMaze(config, seed) {
  // Retry with a shifted seed until the locked doors truly gate the exit:
  // braided loops must never let a player stroll past a door keyless.
  for (let attempt = 0; attempt < 40; attempt++) {
    const maze = buildMaze(config, seed + attempt * 7919, attempt);
    const blocked = new Set(maze.doors.keys());
    const { dist } = bfs(maze.walls, maze.cols, maze.rows, maze.start, blocked);
    if (!maze.doors.size || dist[maze.exit.y * maze.cols + maze.exit.x] < 0) return maze;
  }
  return buildMaze(config, seed, 99);
}

function buildMaze(config, seed, attempt) {
  const rng = makeRng(seed);
  const { cols, rows } = config;
  const walls = new Uint8Array(cols * rows).fill(15);
  carvePassages(rng, walls, cols, rows);
  braidLoops(rng, walls, cols, rows, attempt > 12 ? 0 : config.braid);

  const start = { x: 0, y: rows - 1 };
  const fromStart = bfs(walls, cols, rows, start, null);
  const exit = farthestCell(fromStart, cols);
  const solution = tracePath(fromStart, cols, exit);

  const doors = placeDoors(config, solution);
  const keys = placeKeys(rng, walls, cols, rows, start, solution, doors);
  const braziers = placeBraziers(rng, walls, cols, rows, start, exit, doors, keys, config.braziers);

  return { cols, rows, walls, start, exit, solution, doors, keys, braziers, seed };
}

function carvePassages(rng, walls, cols, rows) {
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[(rows - 1) * cols] = 1;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter(d => {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[rngInt(rng, options.length)];
    const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
    walls[cell.y * cols + cell.x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
    visited[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
}

// Knock out a few extra walls so the maze has loops worth remembering.
function braidLoops(rng, walls, cols, rows, fraction) {
  const deadEnds = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const w = walls[y * cols + x];
    if ([1, 2, 4, 8].filter(bit => w & bit).length === 3) deadEnds.push({ x, y });
  }
  for (const cell of shuffle(rng, deadEnds)) {
    if (rng() > fraction) continue;
    const closed = DIRS.filter(d => {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      return (walls[cell.y * cols + cell.x] & d.wall) &&
        nx >= 0 && ny >= 0 && nx < cols && ny < rows;
    });
    if (!closed.length) continue;
    const dir = closed[rngInt(rng, closed.length)];
    walls[cell.y * cols + cell.x] &= ~dir.wall;
    walls[(cell.y + dir.dy) * cols + cell.x + dir.dx] &= ~dir.opposite;
  }
}

// Breadth-first distances + parents; `blocked` cells cannot be entered.
export function bfs(walls, cols, rows, from, blocked) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const parent = new Int32Array(cols * rows).fill(-1);
  const queue = [from.y * cols + from.x];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head], x = at % cols, y = (at / cols) | 0;
    for (const d of DIRS) {
      if (walls[at] & d.wall) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const next = ny * cols + nx;
      if (dist[next] >= 0 || (blocked && blocked.has(next))) continue;
      dist[next] = dist[at] + 1;
      parent[next] = at;
      queue.push(next);
    }
  }
  return { dist, parent };
}

function farthestCell({ dist }, cols) {
  let best = 0;
  for (let i = 1; i < dist.length; i++) if (dist[i] > dist[best]) best = i;
  return { x: best % cols, y: (best / cols) | 0 };
}

function tracePath({ parent }, cols, to) {
  const path = [];
  for (let at = to.y * cols + to.x; at >= 0; at = parent[at]) path.push(at);
  return path.reverse();
}

// Doors sit on the true route, spaced so each key hunt is its own leg.
function placeDoors(config, solution) {
  const doors = new Map();
  const n = solution.length;
  for (let i = 0; i < config.doors; i++) {
    const at = Math.floor(n * (i + 1) / (config.doors + 1));
    const cell = solution[Math.min(n - 2, Math.max(2, at))];
    if (!doors.has(cell)) doors.set(cell, { locked: true });
  }
  return doors;
}

// Each key hides off-route in the region reachable before its door:
// a detour you must take, never a lock you cannot open.
function placeKeys(rng, walls, cols, rows, start, solution, doors) {
  const keys = new Set();
  const onSolution = new Set(solution);
  const doorCells = [...doors.keys()];
  doorCells.forEach((doorCell, i) => {
    const blocked = new Set(doorCells.slice(i));
    const { dist } = bfs(walls, cols, rows, start, blocked);
    const candidates = [];
    for (let cell = 0; cell < cols * rows; cell++) {
      if (dist[cell] < 4 || onSolution.has(cell) || keys.has(cell) || doors.has(cell)) continue;
      const deadEnd = [1, 2, 4, 8].filter(bit => walls[cell] & bit).length === 3;
      candidates.push({ cell, score: dist[cell] + (deadEnd ? 14 : 0) + rng() * 6 });
    }
    candidates.sort((a, b) => b.score - a.score);
    if (candidates.length) keys.add(candidates[0].cell);
    else keys.add(solution[Math.max(1, solution.indexOf(doorCell) - 3)]);
  });
  return keys;
}

function placeBraziers(rng, walls, cols, rows, start, exit, doors, keys, count) {
  const braziers = new Set();
  const taken = new Set([...doors.keys(), ...keys, start.y * cols + start.x, exit.y * cols + exit.x]);
  const cells = shuffle(rng, Array.from({ length: cols * rows }, (_, i) => i));
  for (const cell of cells) {
    if (braziers.size >= count) break;
    if (taken.has(cell)) continue;
    const x = cell % cols, y = (cell / cols) | 0;
    const nearAnother = [...braziers].some(b =>
      Math.abs((b % cols) - x) + Math.abs(((b / cols) | 0) - y) < 5);
    if (!nearAnother) braziers.add(cell);
  }
  return braziers;
}

// Click-to-move pathfinding over open passages; locked doors block.
export function findPath(maze, from, to, hasKey) {
  const blocked = new Set();
  for (const [cell, door] of maze.doors) if (door.locked && !hasKey) blocked.add(cell);
  const { dist, parent } = bfs(maze.walls, maze.cols, maze.rows, from, blocked);
  const target = to.y * maze.cols + to.x;
  if (dist[target] < 0) return null;
  return tracePath({ parent }, maze.cols, to).map(cell =>
    ({ x: cell % maze.cols, y: (cell / maze.cols) | 0 }));
}
