// The glossary's sample afflictions (Table 17-2 and the curses and diseases before it) as
// `affliction` content (rules/afflictions.yaml): content/afflictions and their names
// (i18n/en/afflictions.yaml). The numbers are kept in the tables below (the glossary's Markdown
// mixes its diseases' lines); a "see text" stays in the name's text; an unconsciousness's hours
// are rolled (1d3 × 600 rounds). Run
// it again after changing the tables; it replaces those files.
//
//   node scripts/extensions/ogl-1e/afflictions-import.mjs

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { stringify } from 'yaml';

const PACK = 'packs/ogl/1e';
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// A damage: "1d3 Con", "1 Con", "1 Con drain".
const dmg = (s) => {
  const m = s.match(/^(\d+(?:d\d+)?) (Str|Dex|Con|Int|Wis|Cha)( drain)?$/);
  if (!m) throw new Error(`damage: ${s}`);
  return {
    ability: m[2].toLowerCase(),
    dice: m[1].includes('d') ? m[1] : `${m[1]}d1`,
    drain: !!m[3],
  };
};

// Poisons: name, vector, DC, times (rounds or minutes), effect ("a and b", "first/then"),
// saves to cure, cost; extra fields.
const POISONS = [
  ['Arsenic', 'ingested', 13, 4, '1d2 Con', 1, 120],
  ['Belladonna', 'ingested', 14, 6, '1d2 Str', 1, 100],
  ['Black adder venom', 'injury', 11, 6, '1d2 Con', 1, 120],
  ['Black lotus extract', 'contact', 20, 6, '1d6 Con', 2, 4500],
  ['Bloodroot', 'injury', 12, 4, '1 Con and 1 Wis', 1, 100],
  [
    'Blue whinnis',
    'injury',
    14,
    2,
    '',
    1,
    120,
    {
      first: 'con',
      firstDice: '1d1',
      condition: 'unconscious',
      conditionDice: '1d3',
      conditionTimes: 600,
    },
  ],
  ['Burnt othur fumes', 'inhaled', 18, 6, '1 Con drain/1d3 Con', 2, 2100],
  ['Dark reaver powder', 'ingested', 18, 6, '1d3 Con and 1 Str', 2, 800],
  ['Deathblade', 'injury', 20, 6, '1d3 Con', 2, 1800],
  ['Dragon bile', 'contact', 26, 6, '1d3 Str', 0, 1500],
  [
    'Drow poison',
    'injury',
    13,
    2,
    '',
    1,
    75,
    { condition: 'unconscious', conditionDice: '2d4', conditionTimes: 600, firstRounds: 10 },
  ],
  ['Giant wasp poison', 'injury', 18, 6, '1d2 Dex', 1, 210],
  ['Greenblood oil', 'injury', 13, 4, '1 Con', 1, 100],
  ['Hemlock', 'ingested', 18, 6, '1d6 Dex', 2, 2500],
  ['Id moss', 'ingested', 14, 6, '1d3 Int', 1, 125],
  ['Insanity mist', 'inhaled', 15, 6, '1d3 Wis', 1, 1500],
  ["King's sleep", 'ingested', 19, 0, '1 Con drain', 2, 5000],
  ['Large scorpion venom', 'injury', 17, 6, '1d2 Str', 1, 200],
  ['Lich dust', 'ingested', 17, 6, '1d3 Str', 2, 400],
  ['Malyass root paste', 'contact', 16, 6, '1d2 Dex', 1, 250],
  ['Medium spider venom', 'injury', 14, 4, '1d2 Str', 1, 150],
  [
    'Nightmare vapor',
    'inhaled',
    20,
    6,
    '1 Wis',
    2,
    1800,
    { condition: 'confused', conditionRounds: 1 },
  ],
  ['Nitharit', 'contact', 13, 6, '1d3 Con', 1, 650],
  [
    'Oil of taggit',
    'ingested',
    15,
    1,
    '',
    1,
    90,
    { condition: 'unconscious', conditionDice: '1d3', conditionTimes: 600 },
  ],
  ['Purple worm poison', 'injury', 24, 6, '1d3 Str', 2, 700],
  ['Sassone leaf residue', 'contact', 16, 6, '1 Con', 1, 300, { hp: '2d12', hasHp: true }],
  ['Shadow essence', 'injury', 17, 6, '1 Str drain/1d2 Str', 1, 250],
  ['Small centipede poison', 'injury', 11, 4, '1 Dex', 1, 90],
  ['Striped toadstool', 'ingested', 11, 4, '1d3 Wis and 1 Int', 1, 180],
  [
    'Tears of death',
    'contact',
    22,
    6,
    '1d6 Con',
    0,
    6500,
    { condition: 'paralyzed', conditionRounds: 10 },
  ],
  ['Terinav root', 'contact', 16, 6, '1d3 Dex', 1, 400],
  ['Ungol dust', 'inhaled', 15, 4, '1 Cha drain/1d2 Cha', 1, 1000],
  ['Wolfsbane', 'ingested', 16, 6, '1d3 Con', 1, 500],
  ['Wyvern poison', 'injury', 17, 6, '1d4 Con', 2, 3000],
];
// Diseases: name, vector, DC, effect, saves to cure; extra fields.
const DISEASES = [
  ['Blinding sickness', 'ingested', 16, '1d4 Str', 2],
  ['Bubonic plague', 'injury', 17, '1d4 Con and 1 Cha', 2, { condition: 'fatigued' }],
  ['Cackle fever', 'inhaled', 16, '1d6 Wis', 2],
  ['Demon fever', 'injury', 18, '1d6 Con', 2],
  ['Devil chills', 'injury', 14, '1d4 Str', 3],
  ['Filth fever', 'injury', 12, '1d3 Dex and 1d3 Con', 2],
  ['Leprosy', 'contact', 12, '1d2 Cha', 2],
  ['Mindfire', 'inhaled', 12, '1d4 Int', 2],
  ['Red ache', 'injury', 15, '1d6 Str', 2],
  ['Shakes', 'contact', 13, '1d8 Dex', 2],
  ['Slimy doom', 'contact', 14, '1d4 Con', 2],
];
// Curses: name, save, DC, effect; extra fields; the content's own effects.
const CURSES = [
  ['Baleful polymorph spell', 'fort', 17, ''],
  [
    'Bestow curse trap',
    'will',
    14,
    '',
    {},
    [{ target: 'abilities.str.score', op: 'add', value: -6 }],
  ],
  ['Curse of the ages', 'will', 17, ''],
  ['Mummy rot', 'fort', 16, '1d6 Con and 1d6 Cha'],
  ['Unluck', 'will', 20, ''],
  ['Werewolf lycanthropy', 'fort', 15, ''],
];

// Onsets (Table 17-2, the diseases' and curses' blocks): the dice and the unit; the others
// none (their first effect comes with the failed save).
const ONSETS = {
  Arsenic: ['1d1', 'minute', 10],
  Belladonna: ['1d1', 'minute', 10],
  'Black lotus extract': ['1d1', 'minute', 1],
  Bloodroot: ['1d1', 'round', 1],
  'Dark reaver powder': ['1d1', 'minute', 10],
  Hemlock: ['1d1', 'minute', 10],
  'Id moss': ['1d1', 'minute', 10],
  "King's sleep": ['1d1', 'day', 1],
  'Lich dust': ['1d1', 'minute', 10],
  'Malyass root paste': ['1d1', 'minute', 1],
  Nitharit: ['1d1', 'minute', 1],
  'Oil of taggit': ['1d1', 'minute', 1],
  'Sassone leaf residue': ['1d1', 'minute', 1],
  'Striped toadstool': ['1d1', 'minute', 10],
  'Tears of death': ['1d1', 'minute', 1],
  'Terinav root': ['1d1', 'minute', 1],
  Wolfsbane: ['1d1', 'minute', 10],
  'Blinding sickness': ['1d3', 'day', 1],
  'Bubonic plague': ['1d1', 'day', 1],
  'Cackle fever': ['1d1', 'day', 1],
  'Demon fever': ['1d1', 'day', 1],
  'Devil chills': ['1d4', 'day', 1],
  'Filth fever': ['1d3', 'day', 1],
  Leprosy: ['2d4', 'week', 1],
  Mindfire: ['1d1', 'day', 1],
  'Red ache': ['1d3', 'day', 1],
  Shakes: ['1d1', 'day', 1],
  'Slimy doom': ['1d1', 'day', 1],
  'Mummy rot': ['1d1', 'minute', 1],
};
const onsetFields = (name) => {
  const o = ONSETS[name];
  return o ? { onsetUnit: o[1], onset: o[0], onsetTimes: o[2] } : {};
};

const effectFields = (effect) => {
  const f = {};
  if (!effect) return f;
  let rest = effect;
  if (effect.includes('/')) {
    const [first, then] = effect.split('/');
    const d = dmg(first);
    Object.assign(f, { first: d.ability, firstDice: d.dice, firstDrain: d.drain });
    rest = then;
  }
  rest.split(' and ').forEach((part, i) => {
    const d = dmg(part);
    const n = i + 1;
    f[`ability${n}`] = d.ability;
    f[`dice${n}`] = d.dice;
    if (d.drain) f[`drain${n}`] = true;
  });
  return f;
};

rmSync(`${PACK}/content/afflictions`, { recursive: true, force: true });
mkdirSync(`${PACK}/content/afflictions`, { recursive: true });
const texts = {};
const write = (name, kind, fields, effects) => {
  const id = slug(name);
  const item = {
    id: `afflictions.${id}`,
    type: 'affliction',
    tags: ['affliction'],
    fields: { kind, ...fields },
  };
  if (effects?.length) item.effects = effects;
  writeFileSync(`${PACK}/content/afflictions/${id}.yaml`, stringify(item, { lineWidth: 100 }));
  texts[`afflictions.${id}.name`] = name;
};
for (const [name, vector, dc, times, effect, cure, cost, extra = {}] of POISONS)
  write(name, 'poison', {
    vector,
    dc,
    times,
    cure,
    cost,
    ...effectFields(effect),
    ...onsetFields(name),
    ...extra,
  });
for (const [name, vector, dc, effect, cure, extra = {}] of DISEASES)
  write(name, 'disease', {
    vector,
    dc,
    cure,
    ...effectFields(effect),
    ...onsetFields(name),
    ...extra,
  });
for (const [name, save, dc, effect, extra = {}, effects] of CURSES)
  write(
    name,
    'curse',
    { save, dc, cure: 0, ...effectFields(effect), ...onsetFields(name), ...extra },
    effects,
  );
writeFileSync(
  `${PACK}/i18n/en/afflictions.yaml`,
  "# The afflictions' names: generated by scripts/extensions/ogl-1e/afflictions-import.mjs.\n" +
    stringify(texts, { lineWidth: 100 }),
);
console.log(`${Object.keys(texts).length} afflictions`);
