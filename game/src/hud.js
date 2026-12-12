// Heads-up display and screens: the run is always timed and counted in
// plain sight — clock, steps, brass keys, lantern oil, and a compass
// whose needle trembles toward the exit gate.

import { panel } from './minimap.js';

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawHud(ctx, game, view) {
  const w = Math.min(560, view.w - 330);
  panel(ctx, 14, 14, w, 74);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8d9b0';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText(game.config.name, 28, 40);

  ctx.font = '700 21px Georgia, serif';
  ctx.fillStyle = '#fff3cf';
  ctx.fillText(`⏱ ${formatTime(game.elapsed)}`, 28, 70);
  ctx.fillText(`👣 ${game.steps}`, 150, 70);
  drawKeyIcons(ctx, game, 248, 58);

  // Lantern oil gauge: the run's real clock.
  const oilX = 28, oilY = 96, oilW = w - 28;
  panel(ctx, 14, 92, w, 34);
  ctx.font = '700 12px Georgia, serif';
  ctx.fillStyle = '#e8d9b0';
  ctx.fillText('LANTERN OIL', oilX, oilY + 16);
  const frac = Math.max(0, game.oil / game.config.oil);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(oilX + 92, oilY + 4, oilW - 104, 13, 6); ctx.fill();
  const grad = ctx.createLinearGradient(oilX + 92, 0, oilX + oilW, 0);
  grad.addColorStop(0, frac < 0.25 ? '#e05252' : '#ff7a26');
  grad.addColorStop(1, '#ffd94d');
  ctx.fillStyle = grad;
  if (frac > 0.01) {
    ctx.beginPath();
    ctx.roundRect(oilX + 92, oilY + 4, (oilW - 104) * frac, 13, 6);
    ctx.fill();
  }
  if (frac < 0.25 && Math.sin(view.time * 6) > 0) {
    ctx.fillStyle = '#ff8a8a';
    ctx.font = '700 12px Georgia, serif';
    ctx.fillText('FIND A BRAZIER!', oilX + 92, oilY + 30);
  }

  drawCompass(ctx, game, 52, view.h - 96);
  ctx.textAlign = 'left';
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(232, 217, 176, 0.85)';
  ctx.fillText('WASD / arrows or click to walk · Space chalk mark · R restart · M mute',
    104, view.h - 22);

  if (game.toast && view.time < game.toast.until) {
    ctx.font = '700 19px Georgia, serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(game.toast.text).width + 44;
    panel(ctx, view.w / 2 - tw / 2, view.h - 118, tw, 42);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(game.toast.text, view.w / 2, view.h - 91);
  }
}

function drawKeyIcons(ctx, game, x, y) {
  ctx.font = '700 15px Georgia, serif';
  ctx.fillStyle = '#b8a678';
  ctx.fillText('KEYS', x, y - 8);
  for (let i = 0; i < Math.max(1, game.totalKeys); i++) {
    const kx = x + 16 + i * 34, ky = y + 12;
    const held = i < game.keysHeld;
    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(-0.6);
    ctx.strokeStyle = held ? '#ffd94d' : 'rgba(160,150,130,0.4)';
    ctx.lineWidth = 3.4;
    if (held) { ctx.shadowColor = '#ffd94d'; ctx.shadowBlur = 8; }
    ctx.beginPath(); ctx.arc(-7, 0, 5.5, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(7, 6); ctx.moveTo(12, 0); ctx.lineTo(12, 7); ctx.stroke();
    ctx.restore();
  }
}

function drawCompass(ctx, game, cx, cy) {
  panel(ctx, cx - 38, cy - 38, 76, 76);
  ctx.strokeStyle = 'rgba(216,178,106,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 27, 0, 7); ctx.stroke();
  ctx.fillStyle = '#b8a678';
  ctx.font = '700 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - 31 + 11);
  const angle = Math.atan2(
    (game.maze.exit.y + 0.5) * 48 - game.player.y,
    (game.maze.exit.x + 0.5) * 48 - game.player.x);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#5dff9d';
  ctx.shadowColor = '#5dff9d';
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.moveTo(22, 0); ctx.lineTo(-6, -6); ctx.lineTo(-2, 0); ctx.lineTo(-6, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8d9b0';
  ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, 7); ctx.fill();
  ctx.font = '700 10px Georgia, serif';
  ctx.fillText('EXIT', cx, cy + 35);
}

export function drawTitleScreen(ctx, game, view) {
  ctx.fillStyle = 'rgba(6, 8, 16, 0.42)';
  ctx.fillRect(0, 0, view.w, view.h);
  const cx = view.w / 2;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = '#ffb84d';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText('LANTERN DEEP', cx, view.h * 0.30);
  ctx.restore();
  ctx.fillStyle = '#e8d9b0';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('Carry the light down. Find the brass keys. Reach the gate before the oil dies.',
    cx, view.h * 0.30 + 42);

  const bw = 560, bh = 196, bx = cx - bw / 2, by = view.h * 0.30 + 74;
  panel(ctx, bx, by, bw, bh);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#d8cba4';
  const lines = [
    '🗝  Brass keys open the locked doors on the true route',
    '🔥  Braziers refill your lantern — wrong turns burn oil',
    '🗺  The map inks in only where your light has been',
    '✕  Space leaves a chalk mark at junctions you have tried',
    '🧭  The compass needle always trembles toward the exit',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, by + 40 + i * 32));

  const pulse = 0.72 + Math.sin(view.time * 3) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#5dff9d';
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText('▶  Press ENTER or click to descend', cx, by + bh + 56);
  ctx.restore();
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = 'rgba(216, 203, 164, 0.8)';
  ctx.fillText('WASD / arrow keys or click to walk · every run timed and counted', cx, by + bh + 88);
}

export function drawLevelComplete(ctx, game, view) {
  dim(ctx, view);
  const cx = view.w / 2, cy = view.h / 2;
  const bw = 520, bh = 404;
  panel(ctx, cx - bw / 2, cy - bh / 2, bw, bh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5dff9d';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('✦ THE GATE OPENS ✦', cx, cy - bh / 2 + 64);
  ctx.fillStyle = '#e8d9b0';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText(`${game.config.name} cleared`, cx, cy - bh / 2 + 96);

  for (let i = 0; i < 3; i++) {
    drawStar(ctx, cx - 64 + i * 64, cy - bh / 2 + 150, 27, i < game.stars);
  }
  ctx.font = '700 22px Georgia, serif';
  ctx.fillStyle = '#fff3cf';
  const rows = [
    ['⏱  Time', formatTime(game.elapsed), game.bestTime ? `best ${formatTime(game.bestTime)}` : ''],
    ['👣  Steps', String(game.steps), `route ${game.maze.solution.length}`],
    ['🗺  Charted', `${Math.round(100 * game.explored.size / (game.maze.cols * game.maze.rows))}%`, ''],
    ['🔥  Oil left', `${Math.max(0, Math.round(game.oil))}`, ''],
  ];
  rows.forEach(([label, value, note], i) => {
    const y = cy - bh / 2 + 208 + i * 37;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b8a678';
    ctx.fillText(label, cx - 190, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(value, cx + 90, y);
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '16px Georgia, serif';
    ctx.fillText(note, cx + 200, y);
    ctx.font = '700 22px Georgia, serif';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5dff9d';
  ctx.font = '700 23px Georgia, serif';
  ctx.fillText('Press ENTER to descend deeper ↓', cx, cy + bh / 2 - 30);
}

export function drawGameOver(ctx, game, view) {
  dim(ctx, view, 0.72);
  const cx = view.w / 2, cy = view.h / 2;
  const bw = 520, bh = 300;
  panel(ctx, cx - bw / 2, cy - bh / 2, bw, bh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e05252';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('THE LANTERN DIES', cx, cy - bh / 2 + 72);
  ctx.fillStyle = '#e8d9b0';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('Darkness keeps what it catches. The map remembers, though.', cx, cy - bh / 2 + 108);
  ctx.font = '700 21px Georgia, serif';
  ctx.fillStyle = '#fff3cf';
  ctx.fillText(`⏱ ${formatTime(game.elapsed)}    👣 ${game.steps} steps    🗺 ${Math.round(100 * game.explored.size / (game.maze.cols * game.maze.rows))}% charted`,
    cx, cy - bh / 2 + 168);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText('Press ENTER to relight and retry', cx, cy + bh / 2 - 42);
}

export function drawPaused(ctx, view) {
  dim(ctx, view, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('PAUSED', view.w / 2, view.h / 2);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#e8d9b0';
  ctx.fillText('Press P to keep walking', view.w / 2, view.h / 2 + 40);
}

function dim(ctx, view, alpha = 0.5) {
  ctx.fillStyle = `rgba(6, 8, 16, ${alpha})`;
  ctx.fillRect(0, 0, view.w, view.h);
}

function drawStar(ctx, cx, cy, r, filled) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 ? r * 0.45 : r;
    const x = cx + Math.cos(angle) * rad, y = cy + Math.sin(angle) * rad;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  if (filled) {
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd94d';
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(216, 178, 106, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}
