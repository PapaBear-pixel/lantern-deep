// The fog-of-war map: blank parchment until your lantern has been there.
// Explored corridors ink themselves in; the exit only appears once seen,
// though the compass needle always trembles toward it.

import { NORTH, EAST, SOUTH, WEST } from './maze-gen.js';

export function drawMinimap(ctx, game, x, y, w, h) {
  const { maze, explored, chalk, player } = game;
  ctx.save();
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#e8d9b0';
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP OF THE DEEP', x + 12, y + 20);
  const pct = Math.round(100 * explored.size / (maze.cols * maze.rows));
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b8a678';
  ctx.fillText(`${pct}% charted`, x + w - 12, y + 20);

  const mapX = x + 10, mapY = y + 28, mapW = w - 20, mapH = h - 40;
  const cell = Math.min(mapW / maze.cols, mapH / maze.rows);
  const ox = mapX + (mapW - cell * maze.cols) / 2;
  const oy = mapY + (mapH - cell * maze.rows) / 2;
  ctx.fillStyle = '#141824';
  ctx.fillRect(ox - 3, oy - 3, cell * maze.cols + 6, cell * maze.rows + 6);

  for (const index of explored) {
    const cx = index % maze.cols, cy = (index / maze.cols) | 0;
    ctx.fillStyle = '#2c3550';
    ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
  }
  ctx.strokeStyle = '#93a7d4';
  ctx.lineWidth = Math.max(1.4, cell * 0.22);
  ctx.beginPath();
  for (const index of explored) {
    const cx = index % maze.cols, cy = (index / maze.cols) | 0;
    const px = ox + cx * cell, py = oy + cy * cell;
    const walls = maze.walls[index];
    if (walls & NORTH) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (walls & WEST) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if ((walls & EAST) && !explored.has(index + 1)) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if ((walls & SOUTH) && !explored.has(index + maze.cols)) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  for (const index of chalk) dot(ctx, ox, oy, cell, maze, index, '#f5f0dc', 0.16);
  for (const index of maze.braziers) if (explored.has(index)) dot(ctx, ox, oy, cell, maze, index, '#ff9a3c', 0.24);
  for (const index of maze.keys) if (explored.has(index)) dot(ctx, ox, oy, cell, maze, index, '#ffd94d', 0.26);
  for (const [index, door] of maze.doors) {
    if (explored.has(index)) dot(ctx, ox, oy, cell, maze, index, door.locked ? '#e05252' : '#7dd87d', 0.3);
  }

  const exitIndex = maze.exit.y * maze.cols + maze.exit.x;
  if (explored.has(exitIndex)) {
    const ex = ox + (maze.exit.x + 0.5) * cell, ey = oy + (maze.exit.y + 0.5) * cell;
    ctx.fillStyle = '#5dff9d';
    ctx.shadowColor = '#5dff9d';
    ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(3, cell * 0.34), 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#c9ffe0';
    ctx.font = '700 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', ex, ey - cell * 0.55);
  }

  const px = ox + (player.x / 48) * cell, py = oy + (player.y / 48) * cell;
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = '#ffb84d';
  ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(px, py, Math.max(2.6, cell * 0.3), 0, 7); ctx.fill();
  ctx.restore();
}

function dot(ctx, ox, oy, cell, maze, index, colour, scale) {
  const cx = index % maze.cols, cy = (index / maze.cols) | 0;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, Math.max(1.8, cell * scale), 0, 7);
  ctx.fill();
}

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16, 19, 30, 0.88)';
  ctx.strokeStyle = 'rgba(216, 178, 106, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}
