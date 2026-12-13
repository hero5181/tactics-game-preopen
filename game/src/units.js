// Unit classes for the Tidebound Company and the things that hunt them.
// Each class has a distinct silhouette glyph, range band and one special.

export const CLASSES = {
  warden: {
    name: 'Warden', side: 'player', glyph: 'W', shape: 'shield',
    hp: 18, move: 4, speed: 5, dmg: [4, 6], range: [1, 1], hit: 90,
    special: 'bastion', blurb: 'Shieldwall anchor. Pushes enemies back.',
  },
  lancer: {
    name: 'Lancer', side: 'player', glyph: 'L', shape: 'spear',
    hp: 13, move: 5, speed: 7, dmg: [4, 7], range: [1, 2], hit: 85,
    special: 'skewer', blurb: 'Reach 2. Skewer hits a whole line.',
  },
  arbalist: {
    name: 'Arbalist', side: 'player', glyph: 'A', shape: 'crossbow',
    hp: 11, move: 4, speed: 6, dmg: [3, 6], range: [3, 5], hit: 80,
    special: 'pin', blurb: 'Long bolts. Pinning shot roots a foe.',
  },
  mender: {
    name: 'Mender', side: 'player', glyph: 'M', shape: 'lantern',
    hp: 12, move: 4, speed: 6, dmg: [2, 4], range: [1, 3], hit: 85,
    special: 'flare', blurb: 'Heals allies. Flare blinds a cluster.',
  },
  husk: {
    name: 'Husk', side: 'enemy', glyph: 'h', shape: 'claw',
    hp: 9, move: 4, speed: 5, dmg: [3, 5], range: [1, 1], hit: 80,
    special: null, blurb: 'Drowned thrall. Comes in numbers.',
  },
  spitter: {
    name: 'Spitter', side: 'enemy', glyph: 's', shape: 'maw',
    hp: 8, move: 3, speed: 6, dmg: [2, 5], range: [2, 4], hit: 75,
    special: null, blurb: 'Spits marsh venom from the reeds.',
  },
  brute: {
    name: 'Brute', side: 'enemy', glyph: 'B', shape: 'horns',
    hp: 20, move: 3, speed: 4, dmg: [5, 8], range: [1, 1], hit: 75,
    special: null, blurb: 'A wall of sodden muscle. Shoves hard.',
  },
  shade: {
    name: 'Shade', side: 'enemy', glyph: 'x', shape: 'wisp',
    hp: 8, move: 6, speed: 9, dmg: [3, 6], range: [1, 1], hit: 85,
    special: null, blurb: 'Fast. Hunts whoever stands alone.',
  },
};

export const SPECIALS = {
  bastion: { name: 'Bastion', key: 'Q', desc: 'Self + adjacent allies gain Armor (-2 dmg) for 2 rounds.' },
  skewer: { name: 'Skewer', key: 'Q', desc: 'Strike every enemy in a straight line up to 3 tiles.' },
  pin: { name: 'Pinning Shot', key: 'Q', desc: 'Bolt that Roots the target: no move next activation.' },
  flare: { name: 'Lantern Flare', key: 'Q', desc: 'Blind enemies within 2 tiles (-35% hit) for 1 round.' },
};

let nextId = 1;
export function makeUnit(cls, x, y, name) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name: name || c.name, side: c.side,
    x, y, hp: c.hp, maxHp: c.hp, ap: 0, moved: false, acted: false,
    rooted: 0, blinded: 0, armored: 0, marked: 0, cooldown: 0,
    alive: true, kills: 0, damageDealt: 0,
  };
}

export const SQUAD = [
  ['warden', 'Bram'], ['lancer', 'Sella'], ['arbalist', 'Tovin'], ['mender', 'Ila'],
];
