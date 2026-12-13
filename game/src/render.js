// Rendering as a draw-list: renderFrame() returns plain commands that the
// canvas executor paints in the browser and the screenshot tool paints with
// PIL, so screenshots are the game's real layout, colours and text.

import { CLASSES, SPECIALS } from './units.js';
import { W, H, TERRAIN, lanternLit } from './terrain.js';
import { activeUnit, living, reachableTiles, shotPreview, threatenedTiles, coverAt } from './battle.js';

export const VIEW = { w: 1280, h: 800, tile: 64, boardX: 24, boardY: 88 };
export const BUTTONS = [
  { id: 'special', label: 'Q  Special', x: 812, y: 470, w: 138, h: 40 },
  { id: 'heal', label: 'H  Heal', x: 962, y: 470, w: 138, h: 40 },
  { id: 'end', label: 'End turn ⏎', x: 1112, y: 470, w: 144, h: 40 },
  { id: 'threat', label: 'T  Threat', x: 812, y: 520, w: 138, h: 36 },
  { id: 'restart', label: 'R  Restart', x: 962, y: 520, w: 138, h: 36 },
  { id: 'next', label: 'Next battle →', x: 1112, y: 520, w: 144, h: 36 },
];

const C = {
  bg: '#0d1512', panel: '#16211c', panelEdge: '#2c4438', ink: '#e8f0e4',
  dim: '#9db8a4', gold: '#e8b64c', player: '#57c7a3', enemy: '#e0654f',
  plain: '#3d5747', plainAlt: '#36503f', reeds: '#3d5c3a', mound: '#5c5a3c',
  water: '#17384a', lantern: '#4a4230', stones: '#4c4f52',
  move: 'rgba(87,199,163,0.20)', threat: 'rgba(224,101,79,0.18)',
};

const tileXY = (x, y) => [VIEW.boardX + x * VIEW.tile, VIEW.boardY + y * VIEW.tile];

function unitSilhouette(cmds, u, cx, cy, r) {
  const col = u.side === 'player' ? C.player : C.enemy;
  const dark = '#10201a';
  const shape = CLASSES[u.cls].shape;
  if (shape === 'shield') {
    cmds.push({ t: 'poly', pts: [[cx, cy - r], [cx + r, cy - r * 0.6], [cx + r * 0.8, cy + r * 0.7], [cx, cy + r], [cx - r * 0.8, cy + r * 0.7], [cx - r, cy - r * 0.6]], fill: col, stroke: dark, lw: 2 });
    cmds.push({ t: 'line', x1: cx, y1: cy - r * 0.7, x2: cx, y2: cy + r * 0.7, stroke: dark, lw: 3 });
  } else if (shape === 'spear') {
    cmds.push({ t: 'poly', pts: [[cx, cy - r * 1.25], [cx + r * 0.55, cy + r * 0.4], [cx - r * 0.55, cy + r * 0.4]], fill: col, stroke: dark, lw: 2 });
    cmds.push({ t: 'line', x1: cx - r, y1: cy + r, x2: cx + r * 0.7, y2: cy - r * 0.9, stroke: C.gold, lw: 3 });
  } else if (shape === 'crossbow') {
    cmds.push({ t: 'circle', x: cx, y: cy, r: r * 0.72, fill: col, stroke: dark, lw: 2 });
    cmds.push({ t: 'line', x1: cx - r * 1.1, y1: cy - r * 0.5, x2: cx + r * 1.1, y2: cy - r * 0.5, stroke: dark, lw: 4 });
    cmds.push({ t: 'line', x1: cx, y1: cy - r * 0.5, x2: cx, y2: cy + r * 0.9, stroke: dark, lw: 4 });
  } else if (shape === 'lantern') {
    cmds.push({ t: 'rrect', x: cx - r * 0.6, y: cy - r * 0.85, w: r * 1.2, h: r * 1.7, r: 6, fill: col, stroke: dark, lw: 2 });
    cmds.push({ t: 'circle', x: cx, y: cy, r: r * 0.38, fill: '#ffe9a8' });
  } else if (shape === 'claw') {
    cmds.push({ t: 'circle', x: cx, y: cy, r: r * 0.8, fill: col, stroke: dark, lw: 2 });
    for (const s of [-1, 0, 1]) {
      cmds.push({ t: 'line', x1: cx + s * r * 0.5, y1: cy - r * 0.6, x2: cx + s * r * 0.8, y2: cy - r * 1.25, stroke: col, lw: 4 });
    }
  } else if (shape === 'maw') {
    cmds.push({ t: 'poly', pts: [[cx - r, cy - r * 0.7], [cx + r, cy - r * 0.7], [cx, cy + r]], fill: col, stroke: dark, lw: 2 });
    cmds.push({ t: 'circle', x: cx, y: cy - r * 0.25, r: r * 0.3, fill: dark });
  } else if (shape === 'horns') {
    cmds.push({ t: 'rrect', x: cx - r * 0.95, y: cy - r * 0.7, w: r * 1.9, h: r * 1.6, r: 8, fill: col, stroke: dark, lw: 2 });
    cmds.push({ t: 'poly', pts: [[cx - r, cy - r * 0.6], [cx - r * 1.35, cy - r * 1.3], [cx - r * 0.45, cy - r * 0.95]], fill: '#e8dcc0' });
    cmds.push({ t: 'poly', pts: [[cx + r, cy - r * 0.6], [cx + r * 1.35, cy - r * 1.3], [cx + r * 0.45, cy - r * 0.95]], fill: '#e8dcc0' });
  } else { // wisp
    cmds.push({ t: 'poly', pts: [[cx, cy - r * 1.2], [cx + r * 0.8, cy], [cx + r * 0.3, cy + r * 0.5], [cx, cy + r * 1.1], [cx - r * 0.3, cy + r * 0.5], [cx - r * 0.8, cy]], fill: col, stroke: dark, lw: 2 });
    cmds.push({ t: 'circle', x: cx - r * 0.25, y: cy - r * 0.2, r: 3, fill: '#fff' });
    cmds.push({ t: 'circle', x: cx + r * 0.25, y: cy - r * 0.2, r: 3, fill: '#fff' });
  }
}

export function renderFrame(campaign, ui) {
  const battle = campaign.battle;
  const cmds = [];
  const text = (s, x, y, size = 16, fill = C.ink, align = 'left', bold = false) =>
    cmds.push({ t: 'text', s, x, y, size, fill, align, bold });
  cmds.push({ t: 'rect', x: 0, y: 0, w: VIEW.w, h: VIEW.h, fill: C.bg });

  // Top bar: title, battle, round, seed.
  text('TIDEBOUND COMPANY', 24, 34, 26, C.gold, 'left', true);
  text(`${battle.def.name}   ·   Round ${battle.round}   ·   seed ${campaign.seed}`,
    420, 34, 17, C.dim);
  text(`Foes left: ${living(battle, 'enemy').length}`, 1256, 34, 17, C.enemy, 'right', true);

  // Turn-order strip.
  text('TURN ORDER', 24, 66, 13, C.dim, 'left', true);
  battle.order.forEach((id, i) => {
    const u = battle.units.find((x) => x.id === id);
    if (!u) return;
    const x = 130 + i * 52;
    const isActive = i === battle.turnIdx && !battle.over;
    cmds.push({ t: 'rrect', x, y: 44, w: 46, h: 34, r: 6,
      fill: !u.alive ? '#222' : isActive ? C.gold : C.panel,
      stroke: u.side === 'player' ? C.player : C.enemy, lw: isActive ? 3 : 2 });
    text(u.alive ? CLASSES[u.cls].glyph : '✕', x + 23, 66, 18,
      isActive ? '#10201a' : C.ink, 'center', true);
    if (u.alive) text(`${u.hp}`, x + 40, 74, 11, isActive ? '#10201a' : C.dim, 'right');
  });

  // Board.
  const active = activeUnit(battle);
  const reach = active && active.side === 'player' && !active.moved && !battle.over
    ? reachableTiles(battle, active) : new Map();
  const threat = ui.showThreat ? threatenedTiles(battle) : new Set();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [px, py] = tileXY(x, y);
    const kind = battle.tiles[y][x];
    let fill = C[kind] || C.plain;
    if (kind === 'plain' && (x + y) % 2) fill = C.plainAlt;
    cmds.push({ t: 'rect', x: px, y: py, w: VIEW.tile, h: VIEW.tile, fill, stroke: 'rgba(0,0,0,0.35)', lw: 1 });
    if (lanternLit(battle.tiles, x, y)) {
      cmds.push({ t: 'rect', x: px, y: py, w: VIEW.tile, h: VIEW.tile, fill: 'rgba(232,182,76,0.10)' });
    }
    if (threat.has(`${x},${y}`)) {
      cmds.push({ t: 'rect', x: px, y: py, w: VIEW.tile, h: VIEW.tile, fill: C.threat });
    }
    if (reach.has(`${x},${y}`)) {
      cmds.push({ t: 'rrect', x: px + 4, y: py + 4, w: VIEW.tile - 8, h: VIEW.tile - 8, r: 8, fill: C.move });
    }
    const glyph = TERRAIN[kind].glyph;
    if (glyph) text(glyph, px + VIEW.tile - 6, py + 18, 15,
      kind === 'lantern' ? C.gold : 'rgba(232,240,228,0.55)', 'right');
    if (kind === 'lantern') cmds.push({ t: 'circle', x: px + 32, y: py + 34, r: 10, fill: '#ffe9a8', stroke: C.gold, lw: 3 });
    if (kind === 'water') {
      cmds.push({ t: 'line', x1: px + 10, y1: py + 26, x2: px + 30, y2: py + 26, stroke: 'rgba(140,200,230,0.5)', lw: 3 });
      cmds.push({ t: 'line', x1: px + 34, y1: py + 44, x2: px + 54, y2: py + 44, stroke: 'rgba(140,200,230,0.5)', lw: 3 });
    }
    if (ui.hover && ui.hover.x === x && ui.hover.y === y) {
      cmds.push({ t: 'rect', x: px + 1, y: py + 1, w: VIEW.tile - 2, h: VIEW.tile - 2, stroke: '#ffffff', lw: 2 });
    }
  }

  // Units.
  for (const u of battle.units) {
    if (!u.alive) continue;
    const [px, py] = tileXY(u.x, u.y);
    const cx = px + 32, cy = py + 30;
    if (active && u.id === active.id && !battle.over) {
      cmds.push({ t: 'circle', x: cx, y: cy, r: 29, stroke: C.gold, lw: 3 });
    }
    if (ui.targetId === u.id) {
      cmds.push({ t: 'circle', x: cx, y: cy, r: 29, stroke: '#ff5544', lw: 3 });
    }
    unitSilhouette(cmds, u, cx, cy, 17);
    text(CLASSES[u.cls].glyph, cx, cy + 5, 15, '#0d1512', 'center', true);
    // HP bar + number.
    cmds.push({ t: 'rect', x: px + 6, y: py + 52, w: 52, h: 7, fill: '#101a14' });
    cmds.push({ t: 'rect', x: px + 6, y: py + 52, w: 52 * (u.hp / u.maxHp), h: 7,
      fill: u.hp / u.maxHp > 0.4 ? '#7ed957' : '#e0654f' });
    text(`${u.hp}`, px + 60, py + 50, 12, C.ink, 'right', true);
    const status = [u.rooted && '⚓', u.blinded && '◐', u.armored && '⛨', u.marked && '◎']
      .filter(Boolean).join(' ');
    if (status) text(status, px + 5, py + 16, 13, C.gold);
    if (u.side === 'player') {
      for (let i = 0; i < u.ap; i++) {
        cmds.push({ t: 'circle', x: px + 12 + i * 13, y: py + 12, r: 5, fill: C.gold });
      }
    }
  }

  // Right panel.
  cmds.push({ t: 'rrect', x: 812, y: 88, w: 444, h: 368, r: 10, fill: C.panel, stroke: C.panelEdge, lw: 2 });
  const focus = ui.focusUnit || active;
  if (focus) {
    const c = CLASSES[focus.cls];
    text(`${focus.name} — ${c.name}`, 832, 122, 24, focus.side === 'player' ? C.player : C.enemy, 'left', true);
    text(`HP ${focus.hp}/${focus.maxHp}   Move ${c.move}   Range ${c.range[0]}–${c.range[1]}   Dmg ${c.dmg[0]}–${c.dmg[1]}`,
      832, 150, 16, C.ink);
    text(c.blurb, 832, 174, 15, C.dim);
    const tile = battle.tiles[focus.y][focus.x];
    text(`Standing: ${TERRAIN[tile].name}${coverAt(battle, focus.x, focus.y) ? ` (cover ${coverAt(battle, focus.x, focus.y)})` : ''}${lanternLit(battle.tiles, focus.x, focus.y) ? ' · lantern-lit' : ''}`,
      832, 198, 15, C.dim);
    if (c.special) {
      const sp = SPECIALS[c.special];
      text(`${sp.name} [Q]${focus.cooldown ? ` — cooldown ${focus.cooldown}` : ' — ready'}`, 832, 228, 16, C.gold, 'left', true);
      text(sp.desc, 832, 250, 14, C.dim);
    }
  }
  // Shot preview / intent box.
  cmds.push({ t: 'rrect', x: 832, y: 268, w: 404, h: 104, r: 8, fill: '#101a14', stroke: C.panelEdge, lw: 1 });
  if (ui.preview && active) {
    const p = ui.preview;
    text(`SHOT PREVIEW → ${ui.previewTarget.name}`, 848, 294, 15, C.gold, 'left', true);
    text(`${p.hit}% to hit   ·   ${p.dmgLo}–${p.dmgHi} damage${p.dmgHi >= ui.previewTarget.hp ? '   ·   LETHAL?' : ''}`,
      848, 322, 20, C.ink, 'left', true);
    text(p.reasons.length ? p.reasons.join(' · ') : 'clean shot', 848, 348, 14, C.dim);
  } else if (battle.over) {
    text(battle.over === 'victory' ? 'VICTORY — the marsh is quiet.' : 'DEFEAT — the tide takes the company.',
      848, 310, 19, battle.over === 'victory' ? C.player : C.enemy, 'left', true);
    text(campaign.phase === 'campaign-won' ? 'Campaign complete!' : 'Press Next battle or R to retry.',
      848, 338, 15, C.dim);
  } else if (active && active.side === 'enemy') {
    text(`ENEMY TURN — ${active.name} is moving…`, 848, 310, 18, C.enemy, 'left', true);
    text('Red wash (T) shows tiles enemies can strike.', 848, 338, 14, C.dim);
  } else if (active) {
    text(`${active.name} to act — ${active.ap} AP`, 848, 294, 17, C.player, 'left', true);
    text('Click a green tile to move. Click a foe in', 848, 320, 15, C.dim);
    text('range to attack. Hover a foe for the preview.', 848, 342, 15, C.dim);
  }
  // Log.
  text('BATTLE LOG', 832, 398, 13, C.dim, 'left', true);
  battle.log.slice(-3).forEach((line, i) => {
    text(line.length > 58 ? line.slice(0, 57) + '…' : line, 832, 420 + i * 17, 14, C.ink);
  });

  // Buttons.
  for (const b of BUTTONS) {
    const enabled = b.id === 'next' ? campaign.phase === 'battle-won'
      : b.id === 'heal' ? !!(active && active.cls === 'mender' && !active.acted)
      : b.id === 'special' ? !!(active && active.side === 'player' && !active.acted && active.cooldown === 0)
      : true;
    cmds.push({ t: 'rrect', x: b.x, y: b.y, w: b.w, h: b.h, r: 8,
      fill: enabled ? '#22382c' : '#182420', stroke: enabled ? C.player : C.panelEdge, lw: 2 });
    text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 6, 16, enabled ? C.ink : C.dim, 'center', true);
  }
  if (ui.mode) text(`Mode: ${ui.mode} — click a target (Esc cancels)`, 812, 592, 16, C.gold, 'left', true);
  text('Squad: W Warden · L Lancer · A Arbalist · M Mender', 812, 622, 15, C.dim);
  text('Foes: h Husk · s Spitter · B Brute · x Shade', 812, 644, 15, C.dim);

  // Bottom bar: legend + controls + credits.
  text('≋ reeds = cover 20   ▲ mound = high ground +10   ✦ lantern = +5 aim nearby   ▦ stones = cover   ~ deep water blocks',
    24, 692, 15, C.dim);
  text('Mouse: select / move / attack    Keys: Q special · H heal · T threat · Enter end turn · R restart · N new seed',
    24, 720, 15, C.dim);
  text('All art & code original — no external assets.', 24, 748, 14, C.dim);
  text(`Campaign: battle ${campaign.battleIndex + 1}/3 · kills ${campaign.stats.kills} · damage ${campaign.stats.damage}`,
    1256, 748, 15, C.dim, 'right');

  // Banner / end overlay.
  if (ui.banner) {
    cmds.push({ t: 'rect', x: 0, y: 300, w: VIEW.w, h: 150, fill: 'rgba(8,14,11,0.82)' });
    text(ui.banner, VIEW.w / 2, 368, 52, C.gold, 'center', true);
    if (ui.bannerSub) text(ui.bannerSub, VIEW.w / 2, 408, 20, C.ink, 'center');
  }
  if (campaign.phase === 'campaign-won' || campaign.phase === 'defeat') {
    cmds.push({ t: 'rect', x: 0, y: 240, w: VIEW.w, h: 270, fill: 'rgba(8,14,11,0.88)' });
    text(campaign.phase === 'campaign-won' ? 'THE LANTERNS HOLD' : 'THE TIDE PREVAILS',
      VIEW.w / 2, 340, 56, campaign.phase === 'campaign-won' ? C.gold : C.enemy, 'center', true);
    text(`Rounds ${campaign.stats.rounds} · Kills ${campaign.stats.kills} · Damage dealt ${campaign.stats.damage} · Fallen ${campaign.stats.fallen}`,
      VIEW.w / 2, 392, 21, C.ink, 'center');
    text('Press R to play again with the same seed, N for a new one.', VIEW.w / 2, 432, 17, C.dim, 'center');
  }
  return cmds;
}

export function paintCanvas(ctx, cmds) {
  for (const c of cmds) {
    if (c.t === 'rect' || c.t === 'rrect') {
      ctx.beginPath();
      if (c.t === 'rrect') ctx.roundRect(c.x, c.y, c.w, c.h, c.r || 0);
      else ctx.rect(c.x, c.y, c.w, c.h);
      if (c.fill) { ctx.fillStyle = c.fill; ctx.fill(); }
      if (c.stroke) { ctx.strokeStyle = c.stroke; ctx.lineWidth = c.lw || 1; ctx.stroke(); }
    } else if (c.t === 'circle') {
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      if (c.fill) { ctx.fillStyle = c.fill; ctx.fill(); }
      if (c.stroke) { ctx.strokeStyle = c.stroke; ctx.lineWidth = c.lw || 1; ctx.stroke(); }
    } else if (c.t === 'line') {
      ctx.beginPath(); ctx.moveTo(c.x1, c.y1); ctx.lineTo(c.x2, c.y2);
      ctx.strokeStyle = c.stroke; ctx.lineWidth = c.lw || 1; ctx.stroke();
    } else if (c.t === 'poly') {
      ctx.beginPath();
      c.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      if (c.fill) { ctx.fillStyle = c.fill; ctx.fill(); }
      if (c.stroke) { ctx.strokeStyle = c.stroke; ctx.lineWidth = c.lw || 1; ctx.stroke(); }
    } else if (c.t === 'text') {
      ctx.font = `${c.bold ? '700 ' : ''}${c.size}px system-ui, sans-serif`;
      ctx.fillStyle = c.fill;
      ctx.textAlign = c.align || 'left';
      ctx.fillText(c.s, c.x, c.y);
    }
  }
}
