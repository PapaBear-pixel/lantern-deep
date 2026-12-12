// The descent: five named depths. Each is bigger, darker and thirstier
// than the last, and locked doors multiply as the lantern oil shrinks.

export const LEVELS = [
  { name: 'Depth I · The Threshold', cols: 13, rows: 9,  doors: 1, braziers: 3, oil: 100, drain: 0.55, braid: 0.10 },
  { name: 'Depth II · Moss Galleries', cols: 17, rows: 11, doors: 1, braziers: 4, oil: 100, drain: 0.65, braid: 0.12 },
  { name: 'Depth III · The Brass Vaults', cols: 21, rows: 13, doors: 2, braziers: 5, oil: 95, drain: 0.75, braid: 0.14 },
  { name: 'Depth IV · Drowned Halls', cols: 25, rows: 15, doors: 2, braziers: 6, oil: 90, drain: 0.85, braid: 0.16 },
  { name: 'Depth V · Heart of the Deep', cols: 29, rows: 17, doors: 3, braziers: 7, oil: 90, drain: 0.95, braid: 0.18 },
];

export function levelConfig(index) {
  if (index < LEVELS.length) return LEVELS[index];
  // Beyond the named depths the maze keeps growing, one ring at a time.
  const extra = index - LEVELS.length + 1;
  const last = LEVELS[LEVELS.length - 1];
  return {
    name: `Depth ${index + 1} · The Unmapped Dark`,
    cols: last.cols + extra * 2,
    rows: last.rows + extra,
    doors: Math.min(4, last.doors + Math.floor(extra / 2)),
    braziers: last.braziers + extra,
    oil: 90,
    drain: Math.min(1.25, last.drain + extra * 0.05),
    braid: 0.18,
  };
}

// Par time in seconds for the star rating: a brisk, mostly-right route.
export function parSeconds(config, solutionLength) {
  return Math.round(solutionLength * 0.85 + config.doors * 12);
}
