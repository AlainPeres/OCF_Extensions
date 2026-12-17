// The SagaS super powers supplement
// (scripts/extensions/sagas-core/sources/supplements/supers/Supers3.md, Supers3 1999, Open Game
// Content, translated and adapted to SagaS 0.995) into the sagas-supers pack:
// content/super-powers/*.yaml (each power's family, rank, price: a base plus a price per unit of
// intensity, and the sheet effects of the few the sagas-core fields can show),
// content/traits/*.yaml (the advantages and disadvantages) and the texts
// (i18n/en/supers.yaml: each power's name, and its description as the supplement writes it,
// price included; the unit below is the table's own note).
// Increase a characteristic isn't a power here: the rules' hero-raise-characteristic and
// hero-raise-secondary buy a +1 with the hero's points, beyond the limits too. The structure is
// the table below; the descriptions are read from the supplement. Run it again
// after changing either; it replaces those files.
//
//   node scripts/extensions/sagas-core/supers-import.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { stringify } from 'yaml';

const PACK = 'packs/sagas/supers';
const SOURCE = 'scripts/extensions/sagas-core/sources/supplements/supers/Supers3.md';

// [heading as the supplement writes it, family, rank (minor *, intermediate **, major ***, or
// '' when the list doesn't rank it), base price, price per unit, the unit, options]. Options:
// max (most units), divisor (units per price unit: ½ per unit), none (the supplement gives no price: "variable"), heading (the supplement's,
// when it differs), effects (on the sheet). A price added to the table's (the power a damage zone
// releases, a shape change's forms, a duplicate's third) is the copy's extra price.
const POWERS = [
  [
    'Armor',
    'protection',
    'intermediate',
    0,
    2,
    '+1 of armor',
    { effects: [{ id: 'armor', target: 'sagas-core:protection', op: 'add', value: 'self.units' }] },
  ],
  ['Force field', 'protection', 'intermediate', 10, 2, '+1 of protection'],
  [
    'Absorption',
    'protection',
    'intermediate',
    10,
    5,
    'point of physical damage absorbed per attack',
  ],
  [
    'Physical regeneration',
    'protection',
    'intermediate',
    20,
    2,
    'point of physical damage recovered per round',
  ],
  [
    'Psychic regeneration',
    'protection',
    'intermediate',
    20,
    2,
    'point of psychical damage recovered per round',
  ],
  [
    'Hit points',
    'protection',
    'intermediate',
    0,
    1,
    '+3 maximum Physical Hit Points',
    {
      effects: [
        {
          id: 'hit-points',
          target: 'sagas-core:hp.physical.max',
          op: 'add',
          value: '3 * self.units',
        },
      ],
    },
  ],
  ['Resurrection', 'protection', 'major', 20, 1, 'resurrection point'],
  ['Healing', 'protection', 'major', 10, 1, 'healing point'],
  ['Resistance to vacuum', 'protection', 'intermediate', 20, 0, ''],
  ['No need for air', 'protection', 'intermediate', 10, 0, ''],
  ['No need for sleep', 'protection', 'intermediate', 10, 0, ''],
  ['No aging', 'protection', 'intermediate', 20, 0, ''],
  ['Mental armor', 'protection', 'minor', 0, 1, '+1 of mental armor'],
  ['Specific protection', 'protection', 'intermediate', 0, 0, '', { none: true }],
  ['Energy projection', 'attack', 'intermediate', 10, 3, '+2 of damage'],
  ['Contact weapon', 'attack', 'minor', 0, 1, '+1 of damage'],
  ['Physical mental attack', 'attack', 'intermediate', 10, 2, '+1 of physical damage'],
  ['Psychic mental attack', 'attack', 'intermediate', 10, 4, '+1 of psychic damage'],
  ['Draining', 'attack', 'major', 10, 5, 'point of the characteristic drained'],
  ['Control', 'attack', 'intermediate', 20, 1, '+1 of control bonus'],
  ['Transformation of the living', 'attack', 'major', 20, 5, 'transformation point'],
  ['Immobilization', 'attack', 'intermediate', 10, 1, '+1 of STR'],
  [
    'Transformation of inert matter',
    'attack',
    'major',
    20,
    2,
    'characteristic point changed (a point of armor counts double)',
  ],
  ['Telekinesis', 'attack', 'intermediate', 20, 1, '+1 of strength'],
  ['Illusion', 'attack', 'major', 5, 2, 'illusion point'],
  ['Suppression', 'attack', 'intermediate', 10, 2, '+1 of suppression'],
  ['Object creation', 'attack', 'major', 20, 2, 'creation point'],
  ['Conjuration', 'attack', 'major', 10, 2, 'conjuration die'],
  ['Poison', 'attack', 'intermediate', 0, 10, 'point of virulence', { max: 5 }],
  ['Blinding', 'attack', 'intermediate', 10, 5, 'blinding level'],
  ['Damage zone (personal)', 'attack', 'intermediate', 20, 0, '', { heading: 'Damage zone' }],
  ['Damage zone (barrier)', 'attack', 'intermediate', 10, 0, '', { heading: 'Damage zone' }],
  ['Damage zone (ground area)', 'attack', 'intermediate', 20, 0, '', { heading: 'Damage zone' }],
  ['Growth', 'alteration', 'major', 0, 10, '×2 height and ×8 mass'],
  ['Shrinking', 'alteration', 'major', 0, 5, 'height /2 and mass /8'],
  ['Invisibility', 'alteration', 'major', 0, 15, 'sense'],
  ['Intangibility', 'alteration', 'major', 30, 0, ''],
  ['Elongation', 'alteration', 'major', 10, 1, '½ m of elongation'],
  ['Extra limb', 'alteration', 'intermediate', 0, 5, 'limb'],
  ['Density increase', 'alteration', 'intermediate', 0, 10, '×2 mass'],
  ['Shape change', 'alteration', 'intermediate', 0, 5, 'form (plus any extra cost of the form)'],
  ['Imitation', 'alteration', 'major', 10, 1, '2 power points that can be copied'],
  ['Duplication', 'alteration', 'major', 0, 10, 'replica (plus a third of its cost)'],
  ['Flight', 'movement', 'major', 20, 1, 'SPD, from 0'],
  ['Teleportation', 'movement', 'major', 20, 1, 'distance increment on the TU, from 0'],
  [
    'Adherence',
    'movement',
    'intermediate',
    0,
    1,
    'point of STR of adherence, at ½',
    { divisor: 2 },
  ],
  ['Drilling', 'movement', 'major', 20, 5, '+1 SPD, from 0 (plus 2 per point of armor drilled)'],
  ['Super swimming', 'movement', 'intermediate', 5, 1, 'SPD, from 0'],
  ['Super jump', 'movement', 'intermediate', 5, 1, 'SPD, from 0'],
  ['Free movement', 'movement', 'intermediate', 10, 2, 'point of armor of the matter'],
  ['X vision', 'detection', 'intermediate', 5, 5, 'point of armor seen through'],
  ['Microscopic vision', 'detection', 'intermediate', 5, 1, 'TU line of magnification'],
  ['Telescopic vision', 'detection', 'intermediate', 5, 1, 'TU line of magnification'],
  ['Night vision', 'detection', 'intermediate', 5, 5, 'total darkness', { max: 1 }],
  ['Super hearing', 'detection', 'intermediate', 5, 1, 'TU line of range'],
  ['Super touch', 'detection', 'intermediate', 5, 1, 'TU line of sensitivity'],
  ['Super smell', 'detection', 'intermediate', 5, 1, 'TU line of sensitivity'],
  ['Radar sense', 'detection', 'intermediate', 10, 0, ''],
  ['Omnivision', 'detection', '', 10, 0, ''],
  ['Precognition', 'detection', 'major', 20, 1, 'time increment on the TU'],
  ['Retrocognition', 'detection', 'major', 20, 1, 'time increment on the TU'],
  ['Clairvoyance', 'detection', 'intermediate', 20, 1, 'distance increment on the TU'],
  ['Telepathy', 'detection', 'intermediate', 10, 2, 'telepathy point'],
  ['Mental search', 'detection', 'intermediate', 10, 1, 'range increment on the TU'],
  ['Information transfer', 'detection', 'intermediate', 10, 0, ''],
  [
    'Translation',
    'detection',
    'intermediate',
    0,
    10,
    'kind: languages, animals or plants',
    { max: 3 },
  ],
  ['Memory', 'detection', 'minor', 5, 0, ''],
  ['Calculation', 'detection', 'minor', 5, 0, ''],
];

// Advantages and disadvantages (the supplement's last part): [id, name, kind, price, options,
// description]. Options: variable (the copy's price, from min to max), limited (a limited
// secondary characteristic: 5 × (8 − the limit)), normal (no super powers, characteristics at the
// human limits), repeatable (taken more than once: a sense, a limb, a fear…), skills (the skills an advantage brings to 0 for one point, at once). Wealth and
// poverty are the base rules' social class.
const KNOWLEDGE = [
  'general-culture',
  'history',
  'archeology',
  'paleontology',
  'law',
  'occultism',
  'other-knowledge',
];
const LANGUAGES = ['foreign-languages'];
const SCIENCES = [
  'physics',
  'chemistry',
  'astronomy',
  'zoology',
  'botany',
  'biology',
  'geology',
  'medicine',
  'psychiatry',
  'other-sciences',
];
const TECHNIQUES = [
  'computer-science',
  'security-systems',
  'explosives',
  'electricity',
  'electronics',
  'mechanical',
  'handcrafts',
  'other-techniques',
];
const TRAITS = [
  [
    'allies',
    'Allies',
    'advantage',
    0,
    { repeatable: true, variable: [0, 100] },
    'Allies. The supplement gives no cost: the referee sets it.',
  ],
  ['beauty', 'Beauty', 'advantage', 5, { charm: 1 }, 'Beauty: +1 Charm.'],
  [
    'acuity-sight-hearing',
    'Acuity of sight or hearing',
    'advantage',
    10,
    { repeatable: true },
    'Acuity of a sense (+1): sight or hearing.',
  ],
  [
    'acuity-other',
    'Acuity of another sense',
    'advantage',
    5,
    { repeatable: true },
    'Acuity of a sense (+1): a sense other than sight and hearing.',
  ],
  ['ambidexterity', 'Ambidexterity', 'advantage', 5, {}, 'Ambidexterity.'],
  [
    'scholar',
    'Scholar',
    'advantage',
    10,
    { skills: KNOWLEDGE },
    'The knowledge skills need only one point to be brought to 0, and can be brought there at once.',
  ],
  [
    'gift-of-tongues',
    'Gift of tongues',
    'advantage',
    5,
    { skills: LANGUAGES },
    'The languages need only one point to be brought to 0, and can be brought there at once.',
  ],
  [
    'scientific-gift',
    'Scientific gift',
    'advantage',
    5,
    { skills: SCIENCES },
    'The sciences need only one point to be brought to 0, and can be brought there at once.',
  ],
  [
    'resourcefulness',
    'Resourcefulness',
    'advantage',
    10,
    { skills: TECHNIQUES },
    'The technique skills need only one point to be brought to 0, and can be brought there at once.',
  ],
  [
    'enemies',
    'Enemies',
    'disadvantage',
    0,
    { repeatable: true, variable: [0, 100] },
    'Enemies. The supplement gives no cost: the referee sets it.',
  ],
  ['ugliness', 'Ugliness', 'disadvantage', 5, { charm: -1 }, 'Ugliness: −1 Charm.'],
  [
    'deficiency-sight-hearing',
    'Deficiency of sight or hearing',
    'disadvantage',
    10,
    { repeatable: true },
    'Deficiency of a sense: sight or hearing.',
  ],
  [
    'deficiency-other',
    'Deficiency of another sense',
    'disadvantage',
    5,
    { repeatable: true },
    'Deficiency of a sense: a sense other than sight and hearing.',
  ],
  [
    'limb-loss',
    'Loss of or damage to a limb',
    'disadvantage',
    10,
    { repeatable: true },
    'Loss of or damage to a limb.',
  ],
  [
    'limited-secondary',
    'Limited secondary characteristic',
    'disadvantage',
    0,
    { repeatable: true, limited: true },
    'A secondary characteristic limited to a value below 8: 5 × (8 − the limit) points.',
  ],
  [
    'code-of-conduct',
    'Code of conduct',
    'disadvantage',
    0,
    { repeatable: true, variable: [5, 20] },
    'Code of conduct, 5 to 20 points.',
  ],
  [
    'irrational-fear',
    'Irrational fear',
    'disadvantage',
    0,
    { repeatable: true, variable: [5, 20] },
    'Irrational fear, 5 to 20 points.',
  ],
  [
    'obsession',
    'Obsession',
    'disadvantage',
    0,
    { repeatable: true, variable: [5, 20] },
    'Obsession, 5 to 20 points.',
  ],
  [
    'normal',
    'Normal',
    'disadvantage',
    20,
    { normal: true },
    'No super powers, and characteristics limited to 20 except SPD, limited to 16.',
  ],
];

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const clean = (s) => s.replace(/\s+/g, ' ').replace(/\\\*/g, '*').replace(/\*\*/g, '').trim();
const md = readFileSync(SOURCE, 'utf8').replace(/\r\n/g, '\n');

/** What the supplement says under a power's heading, up to the next heading. */
function describe(heading) {
  const i = md.indexOf(`\n### ${heading}\n`);
  if (i < 0) throw new Error(`No power ${heading}`);
  const rest = md.slice(i + heading.length + 6);
  const end = rest.search(/\n#{2,3} /);
  return clean(
    (end < 0 ? rest : rest.slice(0, end))
      .split('\n')
      .map((l) => l.replace(/^- /, '• '))
      .join('\n'),
  );
}

// How an attack power is used in play: the score its attack rolls under (a secondary
// characteristic, Presence or Instinct), the damage per unit added to the degree's dice (DMAX 4,
// "4D" in the supplement), what the target resists with, and the damage's kind.
const ATTACKS = {
  'energy-projection': { attack: 'rco', damagePerUnit: 2, dmax: 4 },
  'contact-weapon': { attack: 'cco', damagePerUnit: 1, dmax: 4 },
  'physical-mental-attack': { attack: 'pre', damagePerUnit: 1, dmax: 4, defense: 'physical' },
  'psychic-mental-attack': {
    attack: 'pre',
    damagePerUnit: 1,
    dmax: 4,
    defense: 'mental',
    damageKind: 'psychical',
  },
  // The damage, divided by 3, goes to the target's Will.
  control: { attack: 'pre', damagePerUnit: 1, defense: 'mental', damageKind: 'psychical' },
  'transformation-of-the-living': { attack: 'ins', defense: 'physical' },
  immobilization: { attack: 'rco' },
  blinding: { attack: 'rco', defense: 'physical' },
  // Damage recovered each round, injuries first (regenerate).
  'physical-regeneration': { regenerates: 'physical' },
  'psychic-regeneration': { regenerates: 'psychical' },
  // The protections hero-take-damage applies: a force field on stops ranged physical damage up
  // to its protection, absorption takes physical damage per attack, mental armor a mental attack's.
  'force-field': { protects: 'field' },
  absorption: { protects: 'absorption' },
  'mental-armor': { protects: 'mental' },
  // Intangibility (normal physical attacks pass through) and invisibility, switched on and off
  // at will; suppression rolls INS with its units (use-suppression); telekinesis is used with
  // Ranged Combat, its units a strength at range.
  intangibility: { protects: 'intangible', toggles: true },
  invisibility: { toggles: true },
  suppression: { suppresses: true },
  telekinesis: { attack: 'rco' },
  // Healing and resurrection roll under their units (use-healing, use-resurrection); draining is
  // an attack by contact, its points drained on the target (hero-drained); extra limbs give one
  // more attack each.
  healing: { heals: true },
  resurrection: { resurrects: true },
  draining: { attack: 'cco', drains: true },
  'extra-limb': { limbs: true },
  // Body alterations, switched on (switch-power): what they add to STR, END and SPD.
  growth: { alters: 'growth' },
  shrinking: { alters: 'shrinking' },
  'density-increase': { alters: 'density' },
  elongation: { alters: 'elongation' },
  // What the units read on the TU, shown by the sheet.
  flight: { reach: 'speed' },
  'super-swimming': { reach: 'speed' },
  'super-jump': { reach: 'speed' },
  drilling: { reach: 'speed' },
  teleportation: { reach: 'distance' },
  clairvoyance: { reach: 'distance' },
  'mental-search': { reach: 'distance' },
  'super-hearing': { reach: 'line' },
  'super-touch': { reach: 'line' },
  'super-smell': { reach: 'line' },
  'microscopic-vision': { reach: 'line' },
  'telescopic-vision': { reach: 'line' },
  precognition: { reach: 'duration' },
  retrocognition: { reach: 'duration' },
};
// The effects of a body alteration on: what switch-power worked out for STR, END and SPD.
const ALTER_EFFECTS = [
  { id: 'str', target: 'sagas-core:chars.str', op: 'add', value: 'self.active ? self.strAdd : 0' },
  { id: 'end', target: 'sagas-core:chars.end', op: 'add', value: 'self.active ? self.endAdd : 0' },
  { id: 'spd', target: 'sagas-core:sec.spd', op: 'add', value: 'self.active ? self.spdAdd : 0' },
];

rmSync(`${PACK}/content/super-powers`, { recursive: true, force: true });
mkdirSync(`${PACK}/content/super-powers`, { recursive: true });
rmSync(`${PACK}/content/traits`, { recursive: true, force: true });
mkdirSync(`${PACK}/content/traits`, { recursive: true });
mkdirSync(`${PACK}/i18n/en`, { recursive: true });

const texts = {};
for (const [name, family, rank, base, perUnit, _unit, o = {}] of POWERS) {
  const id = slug(name);
  const fields = { family };
  if (rank) fields.rank = rank;
  if (base) fields.base = base;
  if (perUnit) fields.perUnit = perUnit;
  if (o.max) fields.maxUnits = o.max;
  if (o.divisor) fields.divisor = o.divisor;
  if (o.none) fields.priceGiven = false;
  Object.assign(fields, ATTACKS[id] ?? {});
  const description = describe(o.heading ?? name);
  // "Needs concentration": active while the hero concentrates.
  if (/needs\s+concentration|concentration\s+for/i.test(description)) fields.concentration = true;
  const item = { id: `super-powers.${id}`, type: 'power', fields };
  if (o.effects) item.effects = o.effects;
  if (['growth', 'density', 'elongation'].includes(fields.alters)) item.effects = ALTER_EFFECTS;
  writeFileSync(`${PACK}/content/super-powers/${id}.yaml`, stringify(item, { lineWidth: 0 }));
  texts[`super-powers.${id}.name`] = name;
  texts[`super-powers.${id}.description`] = description;
}
for (const [id, name, kind, price, o, description] of TRAITS) {
  const fields = { kind };
  if (price) fields.price = price;
  if (o.variable) [fields.minPrice, fields.maxPrice] = o.variable;
  if (o.variable) fields.variable = true;
  if (o.limited) fields.limited = true;
  if (o.normal) fields.normal = true;
  if (o.repeatable) fields.repeatable = true;
  // Beauty and Ugliness: +1 or -1 to the Charm skill (its bonus, while the trait is held).
  if (o.charm) fields.charm = o.charm;
  if (o.skills) fields.skills = o.skills.map((s) => `skills.${s}`);
  writeFileSync(
    `${PACK}/content/traits/${id}.yaml`,
    stringify({ id: `traits.${id}`, type: 'trait', fields }, { lineWidth: 0 }),
  );
  texts[`traits.${id}.name`] = name;
  texts[`traits.${id}.description`] = description;
}
writeFileSync(
  `${PACK}/i18n/en/supers.yaml`,
  '# The super powers of the supplement (Supers3.md, Open Game Content): generated from it by\n' +
    '# scripts/extensions/sagas-core/supers-import.mjs.\n' +
    stringify(texts, { lineWidth: 0 }),
);
console.log(`${POWERS.length} powers, ${TRAITS.length} advantages and disadvantages`);
