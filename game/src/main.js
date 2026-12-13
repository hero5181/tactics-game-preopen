// Tidebound Company — entry point. Wires campaign state, input and the
// enemy-turn ticker together; all rules live in battle.js.

import {
  newCampaign, startBattle, activeUnit, aiTakeTurn, endActivation,
  reachableTiles, shotPreview, resolveAttack, doMove, doSpecial, doHeal,
  unitAt, living,
} from './battle.js';
import { CLASSES } from './units.js';
import { renderFrame, paintCanvas, VIEW } from './render.js';
import { bindInput, buttonFromPoint } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w; canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let campaign, ui;
function freshUi() {
  return { hover: null, targetId: null, preview: null, previewTarget: null,
    focusUnit: null, showThreat: false, mode: null, banner: null, bannerSub: null };
}

function newGame(seed) {
  campaign = newCampaign(seed);
  startBattle(campaign);
  ui = freshUi();
  showBanner(campaign.battle.banner, campaign.battle.bannerSub);
  draw();
  maybeEnemyTurn();
}

function showBanner(title, sub) {
  ui.banner = title; ui.bannerSub = sub;
  setTimeout(() => { ui.banner = null; draw(); }, 1600);
}

function draw() {
  if (!ui.focusUnit || !ui.focusUnit.alive) ui.focusUnit = activeUnit(campaign.battle);
  paintCanvas(ctx, renderFrame(campaign, ui));
}

function afterAction() {
  const battle = campaign.battle;
  ui.preview = null; ui.previewTarget = null; ui.targetId = null; ui.mode = null;
  const u = activeUnit(battle);
  if (battle.over || (u && (u.ap <= 0))) {
    if (!battle.over) endActivation(campaign, battle);
  }
  draw();
  maybeEnemyTurn();
}

let enemyTimer = null;
function maybeEnemyTurn() {
  const battle = campaign.battle;
  if (battle.over || enemyTimer) return;
  const u = activeUnit(battle);
  if (!u || u.side !== 'enemy') return;
  ui.focusUnit = u;
  draw();
  enemyTimer = setTimeout(() => {
    enemyTimer = null;
    aiTakeTurn(campaign, battle, u);
    if (!battle.over) endActivation(campaign, battle);
    draw();
    maybeEnemyTurn();
  }, 650);
}

function clickTile(tile) {
  const battle = campaign.battle;
  if (battle.over) return;
  const u = activeUnit(battle);
  const clicked = unitAt(battle, tile.x, tile.y);
  if (clicked) ui.focusUnit = clicked;
  if (!u || u.side !== 'player') { draw(); return; }

  if (ui.mode === 'special' && clicked && clicked.side === 'enemy') {
    if (doSpecial(campaign, battle, u, clicked)) afterAction();
    return;
  }
  if (ui.mode === 'heal' && clicked && clicked.side === 'player') {
    doHeal(battle, u, clicked);
    afterAction();
    return;
  }
  if (clicked && clicked.side === 'enemy' && !u.acted) {
    const p = shotPreview(battle, u, clicked);
    if (p.inRange) {
      resolveAttack(campaign, battle, u, clicked);
      u.acted = true; u.ap--;
      afterAction();
      return;
    }
    battle.log.push(`${clicked.name} is out of ${u.name}'s range (${CLASSES[u.cls].range[0]}–${CLASSES[u.cls].range[1]}).`);
  }
  if (!clicked && !u.moved && reachableTiles(battle, u).has(`${tile.x},${tile.y}`)) {
    doMove(battle, u, tile.x, tile.y);
    afterAction();
    return;
  }
  draw();
}

function pressButton(id) {
  const battle = campaign.battle;
  const u = activeUnit(battle);
  if (id === 'restart') return newGame(campaign.seed);
  if (id === 'threat') { ui.showThreat = !ui.showThreat; return draw(); }
  if (id === 'next' && campaign.phase === 'battle-won') {
    campaign.battleIndex++;
    campaign.phase = 'battle';
    startBattle(campaign);
    ui = freshUi();
    showBanner(campaign.battle.banner, campaign.battle.bannerSub);
    draw();
    return maybeEnemyTurn();
  }
  if (!u || u.side !== 'player' || battle.over) return;
  if (id === 'end') { endActivation(campaign, battle); ui.mode = null; draw(); return maybeEnemyTurn(); }
  if (id === 'special' && !u.acted && u.cooldown === 0) {
    const kind = CLASSES[u.cls].special;
    if (kind === 'bastion' || kind === 'flare') {
      if (doSpecial(campaign, battle, u, null)) afterAction();
    } else { ui.mode = 'special'; draw(); }
  }
  if (id === 'heal' && u.cls === 'mender' && !u.acted) { ui.mode = 'heal'; draw(); }
}

if (shot) {
  const staged = stageShot(shot);
  campaign = staged.campaign;
  ui = staged.ui;
  draw();
} else {
  newGame(params.get('seed') || 'tidebound-1');
  bindInput(canvas, {
    hover({ tile }) {
      ui.hover = tile;
      const battle = campaign.battle;
      const u = activeUnit(battle);
      ui.preview = null; ui.previewTarget = null; ui.targetId = null;
      if (tile && u && u.side === 'player' && !u.acted) {
        const t = unitAt(battle, tile.x, tile.y);
        if (t && t.side === 'enemy') {
          const p = shotPreview(battle, u, t);
          if (p.inRange) { ui.preview = p; ui.previewTarget = t; ui.targetId = t.id; }
        }
      }
      draw();
    },
    click({ px, py, tile }) {
      const b = buttonFromPoint(px, py);
      if (b) return pressButton(b.id);
      if (tile) clickTile(tile);
    },
    key(k) {
      const key = k.toLowerCase();
      if (key === 'q') pressButton('special');
      else if (key === 'h') pressButton('heal');
      else if (key === 't') pressButton('threat');
      else if (key === 'r') pressButton('restart');
      else if (key === 'enter' || key === ' ') pressButton('end');
      else if (key === 'escape') { ui.mode = null; draw(); }
      else if (key === 'n') newGame(`tide-${Math.floor(Math.random() * 1e6)}`);
      void living;
    },
  });
}
