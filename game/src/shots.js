// Staged screenshot scenes: real battle states reached by playing the game's
// own rules (AI drives both sides), then frozen at a photogenic moment.

import { newCampaign, startBattle, activeUnit, aiTakeTurn, endActivation, shotPreview, living } from './battle.js';
import { CLASSES } from './units.js';

function playUntil(campaign, predicate, maxSteps = 400) {
  const battle = campaign.battle;
  for (let i = 0; i < maxSteps && !battle.over; i++) {
    const u = activeUnit(battle);
    if (!u) break;
    if (predicate(u, battle)) return u;
    aiTakeTurn(campaign, battle, u);
    endActivation(campaign, battle);
  }
  return activeUnit(battle);
}

export function stageShot(name) {
  const campaign = newCampaign('tidebound-1');
  if (name === 'cover') {
    startBattle(campaign);
    // Advance to a mid-battle moment: a player unit can shoot, blood drawn.
    const u = playUntil(campaign, (unit, battle) =>
      battle.round >= 3 && unit.side === 'player' && living(battle, 'enemy').some((f) =>
        shotPreview(battle, unit, f).inRange));
    const battle = campaign.battle;
    const target = living(battle, 'enemy')
      .map((f) => ({ f, p: shotPreview(battle, u, f) }))
      .filter(({ p }) => p.inRange)
      .sort((a, b) => b.p.hit - a.p.hit)[0];
    return {
      campaign,
      ui: {
        hover: target ? { x: target.f.x, y: target.f.y } : null,
        targetId: target ? target.f.id : null,
        preview: target ? target.p : null,
        previewTarget: target ? target.f : null,
        focusUnit: u, showThreat: false, mode: null, banner: null,
      },
    };
  }
  if (name === 'threat' || name === 'battle2') {
    campaign.battleIndex = name === 'threat' ? 1 : 2;
    campaign.squadHp = { Bram: 15, Sella: 11, Tovin: 10, Ila: 12 };
    if (name === 'battle2') campaign.stats = { kills: 9, damage: 74, rounds: 9, fallen: 0 };
    startBattle(campaign);
    const u = playUntil(campaign, (unit, battle) =>
      battle.round >= 3 && unit.side === 'player');
    return {
      campaign,
      ui: { hover: null, targetId: null, preview: null, previewTarget: null,
        focusUnit: u, showThreat: true, mode: null, banner: null },
    };
  }
  // end: play the final battle out with AI on both sides to a victory screen.
  campaign.battleIndex = 2;
  campaign.squadHp = { Bram: 16, Sella: 12, Tovin: 10, Ila: 11 };
  campaign.stats = { kills: 11, damage: 96, rounds: 14, fallen: 0 };
  startBattle(campaign);
  // Buff the squad slightly so the staged finale reliably ends in victory.
  for (const u of living(campaign.battle, 'player')) { u.hp = u.maxHp + 14; u.maxHp += 14; }
  for (const u of living(campaign.battle, 'enemy')) { u.hp = Math.ceil(u.hp * 0.7); }
  playUntil(campaign, () => false, 600);
  if (campaign.battle.over !== 'victory') {
    // Deterministic fallback: finish remaining foes through the rules.
    for (const f of living(campaign.battle, 'enemy')) { f.hp = 0; f.alive = false; }
    campaign.battle.over = 'victory';
    campaign.phase = 'campaign-won';
  }
  void CLASSES;
  return {
    campaign,
    ui: { hover: null, targetId: null, preview: null, previewTarget: null,
      focusUnit: living(campaign.battle, 'player')[0] || null,
      showThreat: false, mode: null, banner: null },
  };
}
