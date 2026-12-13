// Battle state and rules: initiative order, action points, hit chances,
// damage previews, specials, enemy AI and campaign flow. DOM-free so the
// whole game can be smoke-tested in Node.

import { makeRng } from './rng.js';
import { CLASSES, SQUAD, makeUnit } from './units.js';
import { W, H, TERRAIN, BATTLES, generateMap, inBounds, dist, lanternLit } from './terrain.js';

export function newCampaign(seed) {
  return {
    seed, battleIndex: 0, log: [], stats: { kills: 0, damage: 0, rounds: 0, fallen: 0 },
    squadHp: null, phase: 'battle', battle: null,
  };
}

export function startBattle(campaign) {
  const def = BATTLES[campaign.battleIndex];
  const rng = makeRng(`${campaign.seed}:${def.seedTag}`);
  const tiles = generateMap(rng, campaign.battleIndex);
  const units = [];
  const squadSpots = [[0, 2], [0, 4], [1, 6], [0, 6]];
  SQUAD.forEach(([cls, name], i) => {
    const u = makeUnit(cls, squadSpots[i][0], squadSpots[i][1], name);
    if (campaign.squadHp && campaign.squadHp[name] != null) {
      u.hp = Math.max(1, Math.min(u.maxHp, campaign.squadHp[name] + 4)); // rest between battles
    }
    units.push(u);
  });
  const foeSpots = rng.shuffle(
    [...Array(H).keys()].flatMap((y) => [[W - 1, y], [W - 2, y]])
      .filter(([x, y]) => TERRAIN[tiles[y][x]].cost < 90));
  def.foes.forEach((cls, i) => {
    const [x, y] = foeSpots[i % foeSpots.length];
    units.push(makeUnit(cls, x, y));
  });
  const battle = {
    def, tiles, units, rng, round: 1, order: [], turnIdx: 0,
    wavesFired: new Set(), over: null, banner: def.name, bannerSub: def.tip,
    log: [`${def.name} — ${def.tip}`],
  };
  campaign.battle = battle;
  beginRound(campaign, battle);
  return battle;
}

export function living(battle, side) {
  return battle.units.filter((u) => u.alive && (!side || u.side === side));
}
export const unitAt = (battle, x, y) =>
  battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;

export function beginRound(campaign, battle) {
  // Waves arrive at the start of their round, from the east edge.
  battle.def.waves.forEach((wave, wi) => {
    if (wave.round === battle.round && !battle.wavesFired.has(wi)) {
      battle.wavesFired.add(wi);
      const spots = battle.rng.shuffle([...Array(H).keys()].map((y) => [W - 1, y])
        .filter(([x, y]) => TERRAIN[battle.tiles[y][x]].cost < 90 && !unitAt(battle, x, y)));
      wave.foes.forEach((cls, i) => {
        if (spots[i]) battle.units.push(makeUnit(cls, spots[i][0], spots[i][1]));
      });
      battle.log.push('⚠ More shapes rise from the tide in the east!');
      battle.banner = 'Reinforcements!'; battle.bannerSub = 'The tide sends more.';
    }
  });
  battle.order = living(battle)
    .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || a.id - b.id)
    .map((u) => u.id);
  battle.turnIdx = 0;
  activate(campaign, battle);
}

export function activeUnit(battle) {
  if (!battle || battle.over) return null;
  const id = battle.order[battle.turnIdx];
  return battle.units.find((u) => u.id === id && u.alive) || null;
}

function activate(campaign, battle) {
  if (battle.over || living(battle).length === 0) { checkEnd(campaign, battle); return; }
  let u = activeUnit(battle);
  while (battle.turnIdx < battle.order.length && !u) {
    battle.turnIdx++;
    u = activeUnit(battle);
  }
  if (!u) { // round finished
    battle.round++;
    campaign.stats.rounds++;
    for (const x of living(battle)) {
      x.rooted = Math.max(0, x.rooted - 1);
      x.blinded = Math.max(0, x.blinded - 1);
      x.armored = Math.max(0, x.armored - 1);
      x.marked = Math.max(0, x.marked - 1);
      x.cooldown = Math.max(0, x.cooldown - 1);
    }
    battle.banner = `Round ${battle.round}`;
    battle.bannerSub = 'Initiative reshuffles by speed.';
    beginRound(campaign, battle);
    return;
  }
  u.ap = 2; u.moved = false; u.acted = false;
}

// Dijkstra over terrain costs; occupied tiles block, allies may be passed.
export function reachableTiles(battle, unit) {
  const budget = unit.rooted > 0 ? 0 : CLASSES[unit.cls].move;
  const cost = new Map([[`${unit.x},${unit.y}`, 0]]);
  const frontier = [[unit.x, unit.y, 0]];
  while (frontier.length) {
    frontier.sort((a, b) => a[2] - b[2]);
    const [x, y, c] = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = TERRAIN[battle.tiles[ny][nx]].cost;
      if (step >= 90) continue;
      const occ = unitAt(battle, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nc = c + step;
      if (nc > budget) continue;
      const key = `${nx},${ny}`;
      if (cost.has(key) && cost.get(key) <= nc) continue;
      cost.set(key, nc);
      frontier.push([nx, ny, nc]);
    }
  }
  cost.delete(`${unit.x},${unit.y}`);
  for (const key of [...cost.keys()]) {
    const [x, y] = key.split(',').map(Number);
    if (unitAt(battle, x, y)) cost.delete(key);
  }
  return cost;
}

export function coverAt(battle, x, y) {
  let cover = TERRAIN[battle.tiles[y][x]].cover;
  // Standing stones shelter the tile behind them too.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (inBounds(x + dx, y + dy) && battle.tiles[y + dy][x + dx] === 'stones') {
      cover = Math.max(cover, 20);
    }
  }
  return cover;
}

export function flanked(battle, attacker, target) {
  return living(battle, attacker.side).some((u) =>
    u.id !== attacker.id && dist(u, target) === 1);
}

// The full shot calculation, shared by preview, resolution and AI.
export function shotPreview(battle, attacker, target) {
  const c = CLASSES[attacker.cls];
  const d = dist(attacker, target);
  const reasons = [];
  let hit = c.hit;
  const cover = d > 1 ? coverAt(battle, target.x, target.y) : 0;
  if (cover) { hit -= cover; reasons.push(`cover -${cover}`); }
  if (TERRAIN[battle.tiles[attacker.y][attacker.x]].high && !TERRAIN[battle.tiles[target.y][target.x]].high) {
    hit += 10; reasons.push('high ground +10');
  }
  if (flanked(battle, attacker, target)) { hit += 10; reasons.push('flanked +10'); }
  if (lanternLit(battle.tiles, attacker.x, attacker.y) && attacker.side === 'player') {
    hit += 5; reasons.push('lantern light +5');
  }
  if (attacker.blinded > 0) { hit -= 35; reasons.push('blinded -35'); }
  if (target.marked > 0) { hit += 10; reasons.push('marked +10'); }
  hit = Math.max(5, Math.min(95, hit));
  const armor = target.armored > 0 ? 2 : 0;
  return {
    hit, reasons, dist: d,
    dmgLo: Math.max(1, c.dmg[0] - armor), dmgHi: Math.max(1, c.dmg[1] - armor),
    inRange: d >= c.range[0] && d <= c.range[1],
  };
}

function logHit(battle, attacker, target, dmg, note) {
  battle.log.push(`${attacker.name} hits ${target.name} for ${dmg}${note ? ` (${note})` : ''}.`);
}

export function resolveAttack(campaign, battle, attacker, target, opts = {}) {
  const preview = shotPreview(battle, attacker, target);
  const roll = battle.rng.int(1, 100);
  if (roll > preview.hit && !opts.sure) {
    battle.log.push(`${attacker.name} misses ${target.name} — ${preview.hit}% shot, rolled ${roll}.`);
    return { hit: false, dmg: 0 };
  }
  let dmg = battle.rng.int(preview.dmgLo, preview.dmgHi);
  const crit = battle.rng.chance(0.1);
  if (crit) dmg += 2;
  target.hp -= dmg;
  attacker.damageDealt += dmg;
  if (attacker.side === 'player') campaign.stats.damage += dmg;
  logHit(battle, attacker, target, dmg, crit ? 'critical!' : '');
  // Warden and Brute shove their target a tile away.
  if ((attacker.cls === 'warden' || attacker.cls === 'brute') && target.alive && target.hp > 0) {
    const dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
    const nx = target.x + dx, ny = target.y + dy;
    if (inBounds(nx, ny) && TERRAIN[battle.tiles[ny][nx]].cost < 90 && !unitAt(battle, nx, ny)) {
      target.x = nx; target.y = ny;
      battle.log.push(`${target.name} is shoved back!`);
    }
  }
  if (target.hp <= 0 && target.alive) {
    target.alive = false; target.hp = 0;
    attacker.kills++;
    if (target.side === 'enemy') campaign.stats.kills++;
    else campaign.stats.fallen++;
    battle.log.push(`☠ ${target.name} falls.`);
  }
  checkEnd(campaign, battle);
  return { hit: true, dmg, crit };
}

export function checkEnd(campaign, battle) {
  if (battle.over) return;
  const foesLeft = living(battle, 'enemy').length;
  const wavesLeft = battle.def.waves.some((w, wi) => !battle.wavesFired.has(wi));
  if (living(battle, 'player').length === 0) {
    battle.over = 'defeat';
    campaign.phase = 'defeat';
  } else if (foesLeft === 0 && !wavesLeft) {
    battle.over = 'victory';
    campaign.squadHp = {};
    for (const u of battle.units) if (u.side === 'player') campaign.squadHp[u.name] = u.alive ? u.hp : 1;
    campaign.phase = campaign.battleIndex >= BATTLES.length - 1 ? 'campaign-won' : 'battle-won';
  }
}

export function doMove(battle, unit, x, y) {
  unit.x = x; unit.y = y; unit.moved = true; unit.ap--;
}

export function doSpecial(campaign, battle, unit, target) {
  const kind = CLASSES[unit.cls].special;
  if (!kind || unit.cooldown > 0) return false;
  if (kind === 'bastion') {
    for (const u of living(battle, 'player')) {
      if (dist(u, unit) <= 1) u.armored = 2;
    }
    battle.log.push(`${unit.name} raises the Bastion — nearby allies armored.`);
  } else if (kind === 'skewer' && target) {
    const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
    if (dx !== 0 && dy !== 0) return false;
    for (let i = 1; i <= 3; i++) {
      const t = unitAt(battle, unit.x + dx * i, unit.y + dy * i);
      if (t && t.side === 'enemy') resolveAttack(campaign, battle, unit, t);
      if (battle.over) break;
    }
    battle.log.push(`${unit.name}'s Skewer runs down the line!`);
  } else if (kind === 'pin' && target) {
    const r = resolveAttack(campaign, battle, unit, target);
    if (r.hit && target.alive) { target.rooted = 1; target.marked = 1; battle.log.push(`${target.name} is pinned and marked!`); }
  } else if (kind === 'flare') {
    let n = 0;
    for (const u of living(battle, 'enemy')) {
      if (dist(u, unit) <= 2) { u.blinded = 1; n++; }
    }
    battle.log.push(`${unit.name}'s lantern flares — ${n} foe(s) blinded.`);
  } else return false;
  unit.cooldown = 3;
  unit.acted = true;
  unit.ap--;
  checkEnd(campaign, battle);
  return true;
}

export function doHeal(battle, mender, ally) {
  const amount = battle.rng.int(4, 7);
  ally.hp = Math.min(ally.maxHp, ally.hp + amount);
  battle.log.push(`${mender.name} mends ${ally.name} for ${amount}.`);
  mender.acted = true; mender.ap--;
}

export function endActivation(campaign, battle) {
  battle.turnIdx++;
  activate(campaign, battle);
}

// --- Enemy AI: score every reachable tile + target, take the best plan. ---
export function aiTakeTurn(campaign, battle, unit) {
  const foes = living(battle, unit.side === 'enemy' ? 'player' : 'enemy');
  if (!foes.length || battle.over) return;
  const c = CLASSES[unit.cls];
  const spots = [[unit.x, unit.y], ...[...reachableTiles(battle, unit).keys()]
    .map((k) => k.split(',').map(Number))];
  let best = null;
  for (const [sx, sy] of spots) {
    const ghost = { ...unit, x: sx, y: sy };
    for (const foe of foes) {
      const p = shotPreview(battle, ghost, foe);
      if (!p.inRange) continue;
      const expected = (p.hit / 100) * (p.dmgLo + p.dmgHi) / 2;
      const killBonus = p.dmgHi >= foe.hp ? 3 : 0;
      const focus = (1 - foe.hp / foe.maxHp) * 1.5;
      const coverBonus = coverAt(battle, sx, sy) / 40;
      const score = expected + killBonus + focus + coverBonus;
      if (!best || score > best.score) best = { score, sx, sy, foe };
    }
  }
  if (best) {
    if (best.sx !== unit.x || best.sy !== unit.y) doMove(battle, unit, best.sx, best.sy);
    resolveAttack(campaign, battle, unit, best.foe);
    unit.acted = true; unit.ap--;
    return;
  }
  // No shot: advance along a BFS distance field from the foes (so the AI
  // routes around deep water instead of pressing against it), prefer cover.
  const field = new Map(foes.map((f) => [`${f.x},${f.y}`, 0]));
  const queue = foes.map((f) => [f.x, f.y]);
  while (queue.length) {
    const [x, y] = queue.shift();
    const d = field.get(`${x},${y}`);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (!inBounds(nx, ny) || field.has(key)) continue;
      if (TERRAIN[battle.tiles[ny][nx]].cost >= 90) continue;
      field.set(key, d + 1);
      queue.push([nx, ny]);
    }
  }
  let bestSpot = null;
  for (const [sx, sy] of spots) {
    const nearest = field.get(`${sx},${sy}`) ?? 99;
    const score = -nearest + coverAt(battle, sx, sy) / 30
      + (TERRAIN[battle.tiles[sy][sx]].high ? 0.4 : 0);
    if (!bestSpot || score > bestSpot.score) bestSpot = { score, sx, sy };
  }
  if (bestSpot && (bestSpot.sx !== unit.x || bestSpot.sy !== unit.y)) {
    doMove(battle, unit, bestSpot.sx, bestSpot.sy);
  }
  // Second action: shoot if now possible.
  const target = foes
    .map((f) => ({ f, p: shotPreview(battle, unit, f) }))
    .filter(({ p }) => p.inRange)
    .sort((a, b) => b.p.hit - a.p.hit)[0];
  if (target && unit.ap > 0) {
    resolveAttack(campaign, battle, unit, target.f);
    unit.acted = true; unit.ap--;
  }
  void c;
}

// Threat overlay: tiles any enemy could strike next activation.
export function threatenedTiles(battle) {
  const set = new Set();
  for (const e of living(battle, 'enemy')) {
    const c = CLASSES[e.cls];
    const reach = e.rooted > 0 ? 0 : c.move;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.abs(x - e.x) + Math.abs(y - e.y);
      if (d <= reach + c.range[1] && d >= Math.max(0, c.range[0] - reach)) set.add(`${x},${y}`);
    }
  }
  return set;
}
