// The saltmarsh battlefield: seeded terrain whose cover, height and
// lantern-light change every plan. 12 x 9 grid.

export const W = 12, H = 9;

export const TERRAIN = {
  plain:   { name: 'Causeway', cost: 1, cover: 0,  high: false, glyph: '' },
  reeds:   { name: 'Reeds',    cost: 2, cover: 20, high: false, glyph: '≋' },
  mound:   { name: 'Mound',    cost: 2, cover: 0,  high: true,  glyph: '▲' },
  water:   { name: 'Deep water', cost: 99, cover: 0, high: false, glyph: '~' },
  lantern: { name: 'Lantern post', cost: 99, cover: 0, high: false, glyph: '✦' },
  stones:  { name: 'Standing stones', cost: 99, cover: 30, high: false, glyph: '▦' },
};

export const BATTLES = [
  {
    name: 'I. The Drowned Causeway', seedTag: 'causeway',
    foes: ['husk', 'husk', 'spitter', 'shade'],
    waves: [], tip: 'Reeds give cover. Lantern light steadies your aim.',
  },
  {
    name: 'II. Reeds of the Hollow Bell', seedTag: 'bell',
    foes: ['husk', 'spitter', 'spitter', 'shade', 'brute'],
    waves: [{ round: 3, foes: ['husk', 'shade'] }],
    tip: 'A Brute holds the bell. Pin it, flank it, do not trade blows.',
  },
  {
    name: 'III. The Tide Comes In', seedTag: 'tide',
    foes: ['brute', 'shade', 'shade', 'spitter', 'husk', 'husk'],
    waves: [{ round: 3, foes: ['spitter', 'shade'] }, { round: 5, foes: ['brute'] }],
    tip: 'Hold the lanterns. The tide sends more. End it fast.',
  },
];

export function generateMap(rng, battleIndex) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) row.push('plain');
    tiles.push(row);
  }
  // A winding water channel down the middle, crossed by causeway gaps.
  let cx = 5 + rng.int(0, 1);
  for (let y = 0; y < H; y++) {
    tiles[y][cx] = 'water';
    if (rng.chance(0.55)) cx = Math.max(4, Math.min(7, cx + rng.int(-1, 1)));
  }
  for (const gy of [1 + rng.int(0, 1), 4, 6 + rng.int(0, 1)]) {
    for (let x = 0; x < W; x++) if (tiles[gy][x] === 'water') tiles[gy][x] = 'plain';
  }
  const scatter = (kind, n, xLo, xHi) => {
    let placed = 0, guard = 0;
    while (placed < n && guard++ < 200) {
      const x = rng.int(xLo, xHi), y = rng.int(0, H - 1);
      if (tiles[y][x] === 'plain') { tiles[y][x] = kind; placed++; }
    }
  };
  scatter('reeds', 12 + battleIndex * 2, 2, 10);
  scatter('mound', 5, 2, 10);
  scatter('stones', 3, 3, 9);
  scatter('lantern', 3, 2, 9);
  // Deployment columns stay clear.
  for (let y = 0; y < H; y++) { tiles[y][0] = 'plain'; tiles[y][1] = tiles[y][1] === 'water' ? 'plain' : tiles[y][1]; tiles[y][W - 1] = 'plain'; }
  // Guarantee a walkable route west→east; carve a causeway if scatter sealed it.
  const passable = (x, y) => TERRAIN[tiles[y][x]].cost < 90;
  const seen = new Set();
  const queue = [];
  for (let y = 0; y < H; y++) if (passable(0, y)) { seen.add(`0,${y}`); queue.push([0, y]); }
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (inBounds(nx, ny) && passable(nx, ny) && !seen.has(key)) { seen.add(key); queue.push([nx, ny]); }
    }
  }
  if (![...Array(H).keys()].some((y) => seen.has(`${W - 1},${y}`))) {
    for (let x = 0; x < W; x++) tiles[4][x] = 'plain';
  }
  return tiles;
}

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function lanternLit(tiles, x, y) {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (Math.abs(dx) + Math.abs(dy) <= 2 && inBounds(x + dx, y + dy)
        && tiles[y + dy][x + dx] === 'lantern') return true;
  }
  return false;
}
