// The superhero SRD's powers (sources/5_powers/, Open Game Content) into the ogl-supers pack:
// - the 40 effects (their pages 026 to 065) and 19 sample powers (pages 004 to 023), as content
//   of type `effect` with their type, action, range, duration, resistance and cost per rank;
// - the extras and flaws (067_modifiers.md), as templates applied to a power: a fixed cost per
//   rank or flat in the template fields `perRank` and `flat`, a cost the player sets (ranks of a
//   flat modifier, a variable cost) in a state key of the template;
// - rules/power-costs.yaml: the powers' cost and the attack powers' limit, whose formulas name
//   every such state key.
// Names and numbers only: the descriptions stay in the source.
//
// node scripts/extensions/ogl_supers/powers-import.mjs
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { stringify } from 'yaml';

const SRC = 'scripts/extensions/ogl_supers/sources/5_powers';
const PACK = 'packs/ogl/supers';

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const title = (s) =>
  s
    .toLowerCase()
    .replace(/(^|[\s(-])([a-z])/g, (_, p, c) => p + c.toUpperCase())
    .replace(/’/g, "'");

// ---------------------------------------------------------------------------------------------
// Effects: "**Action**: Standard •", "**Range**: Close •", "**Duration**: Instant •",
// "**Cost**: 2 points per rank" (or "1–5 points per rank", "As base Trait").

const word = (s) =>
  s
    .trim()
    .toLowerCase()
    .replace(/\s*•.*$/, '');
const effects = [];
for (const file of readdirSync(SRC).filter((f) => /^0\d\d_effects_effect_descriptions_/.test(f))) {
  const text = readFileSync(`${SRC}/${file}`, 'utf8');
  const head = text.match(/^### (.+?) \((ATTACK|CONTROL|DEFENSE|GENERAL|MOVEMENT|SENSORY)\)/m);
  if (!head) throw new Error(`no heading in ${file}`);
  const flat = text.replace(/\*\*/g, '').replace(/\s*\n\s*(?=Range:|Duration:|Cost:)/g, ' • ');
  const get = (k) => flat.match(new RegExp(`${k}: ([^•\\n]+)`))?.[1];
  const cost = get('Cost');
  const m = cost.match(/(\d+)\s*[–-]\s*(\d+)/) ?? cost.match(/(\d+)/);
  effects.push({
    id: slug(head[1]),
    name: title(head[1]),
    kind: head[2].toLowerCase(),
    action: word(get('Action')),
    range: word(get('Range')),
    duration: word(get('Duration')),
    costMin: m ? Number(m[1]) : null,
    costMax: m ? Number(m[2] ?? m[1]) : null,
  });
}
if (effects.length !== 40) throw new Error(`expected 40 effects, found ${effects.length}`);

// Enhanced Trait costs as the trait it enhances: one effect a kind of trait (an ability 2 a
// rank, a defense or an advantage 1, a skill 1 for 2 ranks, cost 0 in the fractional scale).
const enhanced = effects.findIndex((e) => e.id === 'enhanced-trait');
effects.splice(
  enhanced,
  1,
  ...[
    ['ability', 'Enhanced Trait (Ability)', 2],
    ['defense', 'Enhanced Trait (Defense)', 1],
    ['skill', 'Enhanced Trait (Skill)', 0],
    ['advantage', 'Enhanced Trait (Advantage)', 1],
  ].map(([k, name, c]) => ({
    ...effects[enhanced],
    id: `enhanced-${k}`,
    name,
    costMin: c,
    costMax: c,
  })),
);

// The sample powers: an effect with its usual modifiers, taken as a whole (pages 004 to 023;
// Alternate Form, a set of effects, is built from them instead).
const samples = [
  ['blast', 'attack', 'standard', 'ranged', 'instant', 2, 2, 'toughness'],
  ['dazzle', 'attack', 'standard', 'ranged', 'instant', 2, 2, 'fortitude-or-will'],
  ['duplication', 'control', 'standard', 'close', 'sustained', 3, 3],
  ['element-control', 'control', 'standard', 'perception', 'sustained', 2, 2, 'strength'],
  ['energy-absorption', 'general', 'reaction', 'personal', 'sustained', 1, 2],
  ['energy-aura', 'attack', 'reaction', 'close', 'instant', 4, 4, 'toughness'],
  ['energy-control', 'attack', 'standard', 'ranged', 'instant', 2, 2, 'toughness'],
  ['force-field', 'defense', 'free', 'personal', 'sustained', 1, 1],
  ['invisibility', 'sensory', 'free', 'personal', 'sustained', 4, 8],
  ['magic', 'attack', 'standard', 'ranged', 'instant', 2, 2, 'toughness'],
  ['mental-blast', 'attack', 'standard', 'perception', 'instant', 4, 4, 'will'],
  ['mimic', 'general', 'move', 'personal', 'sustained', 8, 8],
  ['mind-control', 'attack', 'standard', 'perception', 'instant', 4, 4, 'will'],
  ['power-lifting', 'general', 'free', 'personal', 'sustained', 1, 1],
  ['shapeshift', 'general', 'move', 'personal', 'sustained', 8, 8],
  ['sleep', 'attack', 'standard', 'ranged', 'instant', 2, 2, 'fortitude'],
  ['snare', 'attack', 'standard', 'ranged', 'instant', 3, 3, 'dodge'],
  ['strike', 'attack', 'standard', 'close', 'instant', 1, 1, 'toughness'],
  ['suffocation', 'attack', 'standard', 'ranged', 'instant', 4, 4, 'fortitude'],
  ['super-speed', 'general', 'free', 'personal', 'sustained', 3, 3],
];
const sampleNames = {
  'power-lifting': 'Power-Lifting',
  'super-speed': 'Super-Speed',
};

// What each effect resists with, and its own numbers on the sheet.
const resistance = {
  affliction: 'fortitude-or-will',
  damage: 'toughness',
  'element-control': 'strength',
  illusion: 'awareness',
  'mind-reading': 'will',
  'move-object': 'strength',
  nullify: 'will',
  weaken: 'fortitude-or-will',
};
const own = {
  // Protection and Force Field: +1 Toughness a rank.
  protection: { effects: [toughness()] },
  'force-field': { effects: [toughness()] },
  // Damage may be Strength-based: Strength adds to its rank.
  damage: { state: { strengthBased: { type: 'boolean', default: false } } },
  // Enhanced Trait: + its rank to the trait, chosen when the power is taken.
  'enhanced-ability': {
    state: {
      ability: {
        type: 'enum',
        values: ['str', 'sta', 'agl', 'dex', 'fgt', 'int', 'awe', 'pre'],
        default: 'str',
      },
    },
    effects: [
      {
        target: { formula: "'abilities.' + self.ability + '.rank'" },
        op: 'add',
        value: 'self.ranks',
        when: 'self.active',
      },
    ],
  },
  'enhanced-defense': {
    state: {
      defense: {
        type: 'enum',
        values: ['dodge', 'parry', 'fortitude', 'toughness', 'will'],
        default: 'dodge',
      },
    },
    effects: [
      {
        target: { formula: "'defenses.' + self.defense" },
        op: 'add',
        value: 'self.ranks',
        when: 'self.active',
      },
    ],
  },
  // Immunity (Immunity): what it covers. A broad immunity makes its resistance checks succeed
  // (rules/combat.yaml): all Fortitude or Will effects (30 ranks), all Toughness effects (80),
  // entrapment (grabs, snares and bonds, 5); another (a descriptor, an environment) is noted.
  immunity: {
    state: {
      covers: {
        type: 'enum',
        values: ['other', 'fortitude', 'will', 'toughness', 'entrapment'],
        default: 'other',
      },
    },
  },
  'enhanced-skill': {
    state: {
      skill: {
        type: 'enum',
        values: [
          'acrobatics',
          'athletics',
          'close-combat',
          'deception',
          'expertise',
          'insight',
          'intimidation',
          'investigation',
          'perception',
          'persuasion',
          'ranged-combat',
          'sleight-of-hand',
          'stealth',
          'technology',
          'treatment',
          'vehicles',
        ],
        default: 'perception',
      },
    },
    effects: [
      {
        target: {
          formula:
            "'skills.' + (self.skill == 'close-combat' ? 'closeCombat' : self.skill == 'ranged-combat' ? 'rangedCombat' : self.skill == 'sleight-of-hand' ? 'sleightOfHand' : self.skill) + '.total'",
        },
        op: 'add',
        value: 'self.ranks',
        when: 'self.active',
      },
    ],
  },
  'enhanced-advantage': { state: { advantage: { type: 'string', default: '' } } },
  // Growth: +1 Strength and Stamina a rank, +1 Intimidation every 2, −1 Stealth a rank, −1 Dodge
  // and Parry every 2 (rounded up).
  growth: {
    effects: [
      add('abilities.str.rank', 'self.ranks'),
      // An absent Stamina (a construct's) stays absent.
      { ...add('abilities.sta.rank', 'self.ranks'), when: 'self.active && !abilities.sta.absent' },
      add('skills.intimidation.total', 'floor(self.ranks / 2)'),
      add('skills.stealth.total', '-self.ranks'),
      add('defenses.dodge', '-floor((self.ranks + 1) / 2)'),
      add('defenses.parry', '-floor((self.ranks + 1) / 2)'),
    ],
  },
  // Shrinking: −1 Strength every 4 ranks, + half its rank to Dodge and Parry, + its rank to
  // Stealth, − half its rank to Intimidation.
  shrinking: {
    effects: [
      add('abilities.str.rank', '-floor(self.ranks / 4)'),
      add('defenses.dodge', 'floor(self.ranks / 2)'),
      add('defenses.parry', 'floor(self.ranks / 2)'),
      add('skills.stealth.total', 'self.ranks'),
      add('skills.intimidation.total', '-floor(self.ranks / 2)'),
    ],
  },
  // Invisibility: 4 points (normal sight) or 8 (all visual senses), not ranked.
  invisibility: { fields: { maxRanks: 1 } },
};
// The names of the Enhanced Trait choices.
const valueNames = {
  str: 'Strength',
  sta: 'Stamina',
  agl: 'Agility',
  dex: 'Dexterity',
  fgt: 'Fighting',
  int: 'Intellect',
  awe: 'Awareness',
  pre: 'Presence',
  dodge: 'Dodge',
  parry: 'Parry',
  fortitude: 'Fortitude',
  toughness: 'Toughness',
  will: 'Will',
  'close-combat': 'Close Combat',
  'ranged-combat': 'Ranged Combat',
  'sleight-of-hand': 'Sleight of Hand',
};
for (const v of [
  'acrobatics',
  'athletics',
  'deception',
  'expertise',
  'insight',
  'intimidation',
  'investigation',
  'perception',
  'persuasion',
  'stealth',
  'technology',
  'treatment',
  'vehicles',
])
  valueNames[v] = v[0].toUpperCase() + v.slice(1);
Object.assign(valueNames, {
  'immunity.other': 'Something else (noted)',
  'immunity.fortitude': 'All Fortitude effects',
  'immunity.will': 'All Will effects',
  'immunity.toughness': 'All Toughness effects',
  'immunity.entrapment': 'Entrapment (grabs, snares, bonds)',
});
function add(target, value) {
  return { target, op: 'add', value, when: 'self.active' };
}
function toughness() {
  return add('defenses.toughness', 'self.ranks');
}

const all = [
  ...effects.map((e) => ({ ...e, sample: false })),
  ...samples.map(([id, kind, action, range, duration, costMin, costMax, res]) => ({
    id,
    name: sampleNames[id] ?? title(id.replace(/-/g, ' ')),
    kind,
    action,
    range,
    duration,
    costMin,
    costMax,
    resistance: res,
    sample: true,
  })),
];
for (const e of all) {
  if (e.costMin === null) throw new Error(`no cost for ${e.id}`);
  e.resistance ??= resistance[e.id] ?? (e.kind === 'attack' ? 'toughness' : 'none');
}

// ---------------------------------------------------------------------------------------------
// Modifiers: [id, name, extra (true) or flaw, per rank, flat, state key {min, max} if the player
// sets its cost (per rank or flat), what it changes on the power, appliesTo's condition].
// A state key's value is the modifier's rank: a flat modifier's points, a per-rank one's cost.

const mods = [
  // Extras.
  ['accurate', 'Accurate', true, 0, 0, { flat: [1, 20] }, null, "item.kind == 'attack'"],
  ['affects-corporeal', 'Affects Corporeal', true, 0, 0, { flat: [1, 20] }],
  ['affects-insubstantial', 'Affects Insubstantial', true, 0, 0, { flat: [1, 2] }],
  ['affects-objects', 'Affects Objects', true, 1, 0],
  ['affects-only-objects', 'Affects Only Objects', true, 0, 0],
  ['affects-others', 'Affects Others', true, 1, 0],
  ['affects-only-others', 'Affects Only Others', true, 0, 0],
  ['alternate-effect', 'Alternate Effect', true, 0, 0, { alternate: [1, 2] }],
  ['alternate-resistance', 'Alternate Resistance (+0)', true, 0, 0],
  ['alternate-resistance-lower', 'Alternate Resistance (+1)', true, 1, 0],
  // Each +1 more a rank (in `extras`) moves the area's distance rank up by 1.
  ['area', 'Area', true, 1, 0, null, { area: 'true' }],
  [
    'attack',
    'Attack',
    true,
    0,
    0,
    null,
    { kind: 'attack', range: 'close' },
    "item.range == 'personal'",
  ],
  ['contagious', 'Contagious', true, 1, 0],
  ['dimensional', 'Dimensional', true, 0, 0, { flat: [1, 3] }],
  [
    'extended-range',
    'Extended Range',
    true,
    0,
    0,
    { flat: [1, 20] },
    null,
    "item.range == 'ranged'",
  ],
  ['feature', 'Feature', true, 0, 0, { flat: [1, 20] }],
  ['homing', 'Homing', true, 0, 0, { flat: [1, 20] }, null, "item.kind == 'attack'"],
  ['impervious', 'Impervious', true, 1, 0],
  [
    'increased-duration',
    'Increased Duration',
    true,
    1,
    0,
    null,
    { duration: "prior.duration == 'instant' ? 'concentration' : 'continuous'" },
    "item.duration == 'instant' || item.duration == 'sustained'",
  ],
  ['increased-mass', 'Increased Mass', true, 0, 0, { flat: [1, 20] }],
  [
    'increased-range',
    'Increased Range',
    true,
    1,
    0,
    null,
    { range: "prior.range == 'close' ? 'ranged' : 'perception'" },
    "item.range == 'close' || item.range == 'ranged'",
  ],
  [
    'increased-range-perception',
    'Increased Range (Close to Perception)',
    true,
    2,
    0,
    null,
    { range: "'perception'" },
    "item.range == 'close'",
  ],
  ['incurable', 'Incurable', true, 0, 1],
  ['indirect', 'Indirect', true, 0, 0, { flat: [1, 4] }],
  ['innate', 'Innate', true, 0, 1],
  ['insidious', 'Insidious', true, 0, 1],
  ['linked', 'Linked', true, 0, 0],
  ['multiattack', 'Multiattack', true, 1, 0],
  ['penetrating', 'Penetrating', true, 0, 0, { flat: [1, 20] }],
  ['precise', 'Precise', true, 0, 1],
  ['reach', 'Reach', true, 0, 0, { flat: [1, 20] }],
  ['reaction', 'Reaction (+1)', true, 1, 0, null, { action: "'reaction'" }],
  ['reaction-standard', 'Reaction (+3)', true, 3, 0, null, { action: "'reaction'" }],
  ['reversible', 'Reversible', true, 0, 1],
  ['ricochet', 'Ricochet', true, 0, 0, { flat: [1, 20] }, null, "item.kind == 'attack'"],
  ['secondary-effect', 'Secondary Effect', true, 1, 0],
  ['selective', 'Selective', true, 1, 0],
  ['sleep', 'Sleep', true, 0, 0],
  ['split', 'Split', true, 0, 0, { flat: [1, 20] }],
  ['subtle', 'Subtle', true, 0, 0, { flat: [1, 2] }],
  [
    'sustained',
    'Sustained',
    true,
    0,
    0,
    null,
    { duration: "'sustained'" },
    "item.duration == 'permanent'",
  ],
  ['triggered', 'Triggered', true, 0, 0, { flat: [1, 20] }],
  ['variable-descriptor', 'Variable Descriptor', true, 0, 0, { flat: [1, 2] }],
  // Flaws.
  ['activation', 'Activation', false, 0, 0, { flat: [1, 2] }],
  ['check-required', 'Check Required', false, 0, 0, { flat: [1, 20] }],
  [
    'concentration',
    'Concentration',
    false,
    -1,
    0,
    null,
    { duration: "'concentration'" },
    "item.duration == 'sustained'",
  ],
  [
    'diminished-range',
    'Diminished Range',
    false,
    0,
    0,
    { flat: [1, 20] },
    null,
    "item.range == 'ranged'",
  ],
  ['distracting', 'Distracting', false, -1, 0],
  ['fades', 'Fades', false, -1, 0],
  ['feedback', 'Feedback', false, -1, 0],
  ['grab-based', 'Grab-Based', false, -1, 0],
  ['inaccurate', 'Inaccurate', false, 0, 0, { flat: [1, 20] }, null, "item.kind == 'attack'"],
  ['increased-action', 'Increased Action (−1)', false, -1, 0],
  ['increased-action-2', 'Increased Action (−2)', false, -2, 0],
  ['increased-action-3', 'Increased Action (−3)', false, -3, 0],
  ['limited', 'Limited', false, -1, 0],
  ['noticeable', 'Noticeable', false, 0, -1],
  [
    'permanent',
    'Permanent',
    false,
    -1,
    0,
    null,
    { duration: "'permanent'" },
    "item.duration == 'sustained' || item.duration == 'continuous'",
  ],
  ['quirk', 'Quirk', false, 0, 0, { flat: [1, 20] }],
  [
    'reduced-range',
    'Reduced Range',
    false,
    -1,
    0,
    null,
    { range: "prior.range == 'perception' ? 'ranged' : 'close'" },
    "item.range == 'ranged' || item.range == 'perception'",
  ],
  [
    'reduced-range-close',
    'Reduced Range (Perception to Close)',
    false,
    -2,
    0,
    null,
    { range: "'close'" },
    "item.range == 'perception'",
  ],
  ['removable', 'Removable', false, 0, 0, { removable: [1, 2] }],
  ['resistible', 'Resistible', false, -1, 0],
  ['sense-dependent', 'Sense-Dependent', false, -1, 0],
  ['side-effect', 'Side Effect (−1)', false, -1, 0],
  ['side-effect-2', 'Side Effect (−2)', false, -2, 0],
  ['tiring', 'Tiring', false, -1, 0],
  ['uncontrolled', 'Uncontrolled', false, -1, 0],
  ['unreliable', 'Unreliable', false, -1, 0],
].map(([id, name, extra, perRank, flat, keyed, sets, where]) => ({
  id,
  name,
  extra,
  perRank,
  flat,
  keyed,
  sets,
  where,
}));

// ---------------------------------------------------------------------------------------------
// Writing.

rmSync(`${PACK}/content/effects`, { recursive: true, force: true });
rmSync(`${PACK}/content/modifiers`, { recursive: true, force: true });
mkdirSync(`${PACK}/content/effects`, { recursive: true });
mkdirSync(`${PACK}/content/modifiers`, { recursive: true });
const names = {};
for (const e of all) {
  const fields = { kind: e.kind, action: e.action, range: e.range, duration: e.duration };
  if (e.resistance !== 'none') fields.resistance = e.resistance;
  fields.costMin = e.costMin;
  if (e.costMax !== e.costMin) fields.costMax = e.costMax;
  else if (e.costMin !== 1) fields.costMax = e.costMax;
  if (e.sample) fields.sample = true;
  Object.assign(fields, own[e.id]?.fields);
  const item = { id: `effects.${e.id}`, type: 'effect', fields };
  if (own[e.id]?.state) item.state = own[e.id].state;
  if (own[e.id]?.effects) item.effects = own[e.id].effects;
  writeFileSync(`${PACK}/content/effects/${e.id}.yaml`, stringify(item, { lineWidth: 0 }));
  names[`effects.${e.id}.name`] = e.name;
  for (const [key, decl] of Object.entries(own[e.id]?.state ?? {}))
    for (const v of decl.values ?? [])
      names[`effects.${e.id}.state.${key}.values.${v}.name`] =
        valueNames[`${e.id}.${v}`] ?? valueNames[v];
}
const stateKeys = { perRank: [], flat: [], alternate: [], removable: [] };
for (const m of mods) {
  const item = {
    id: `modifiers.${m.id}`,
    type: 'template',
    appliesTo: m.where ? { type: 'effect', where: m.where } : { type: 'effect' },
    tags: [m.extra ? 'extra' : 'flaw'],
  };
  const fields = {};
  if (m.perRank)
    fields.perRank = `prior.perRank ${m.perRank > 0 ? '+' : '-'} ${Math.abs(m.perRank)}`;
  if (m.flat) fields.flat = `prior.flat ${m.flat > 0 ? '+' : '-'} ${Math.abs(m.flat)}`;
  for (const [k, v] of Object.entries(m.sets ?? {}))
    fields[k] =
      k === 'kind' || k === 'range'
        ? v.includes("'")
          ? { formula: v }
          : v
        : k === 'area'
          ? v
          : { formula: v };
  if (Object.keys(fields).length) item.fields = fields;
  if (m.keyed) {
    const [use, [min, max]] = Object.entries(m.keyed)[0];
    const key = camel(m.id);
    item.state = { [key]: { type: 'integer', default: Math.max(min, 1), min, max } };
    stateKeys[use].push({ key, sign: m.extra ? 1 : -1 });
  }
  writeFileSync(`${PACK}/content/modifiers/${m.id}.yaml`, stringify(item, { lineWidth: 0 }));
  names[`modifiers.${m.id}.name`] = `{base}, ${m.name}`;
}
writeFileSync(
  `${PACK}/i18n/en/powers.yaml`,
  "# The effects', sample powers' and modifiers' names (sources/5_powers/, Open Game Content):\n" +
    '# generated by scripts/extensions/ogl_supers/powers-import.mjs.\n' +
    stringify(names, { lineWidth: 0 }),
);

// The cost formulas, over a copy (`copy.`) for the aggregates.
const st = (k) => `(has(copy.state.${k}) ? copy.state.${k} : 0)`;
const sum = (list) => list.map(({ key, sign }) => `${sign > 0 ? '+' : '-'} ${st(key)}`).join(' ');
const perRank =
  '(copy.state.costPerRank + copy.fields.perRank + copy.state.extras - copy.state.flaws)';
const flat = `(copy.fields.flat + copy.state.flat + copy.state.partialRanks * copy.state.partialPerRank ${sum(stateKeys.flat)})`;
// Cost per rank 1 or more: that many points a rank; below 1, 1 point for 2 ranks at 0, 3 at −1…
const byRanks = `(${perRank} >= 1 ? ${perRank} * copy.state.ranks : (copy.state.ranks + 1 - ${perRank}) / (2 - ${perRank}))`;
const total = `max(1, floor(${byRanks}) + ${flat})`;
const alternate = st('alternateEffect');
const removable = st('removable');
const attack = `(copy.fields.range == 'perception' || copy.fields.area ? 2 * copy.state.ranks : copy.state.ranks + ((has(copy.state.strengthBased) && copy.state.strengthBased) ? abilities.str.rank : 0) + (copy.fields.range == 'close' ? max(attack.close, attack.closeSkill) : max(attack.ranged, attack.rangedSkill)) + 2 * ${st('accurate')} - 2 * ${st('inaccurate')})`;
const rules = {
  fields: {
    // Every power but the Alternate Effects, at its full cost.
    'points.powersBase': {
      type: 'integer',
      formula: `sumCopies(${total}, copy.type == 'effect' && ${alternate} == 0)`,
    },
    // The Alternate Effects: 1 point each, 2 if dynamic.
    'points.powersAlternate': {
      type: 'integer',
      formula: `sumCopies(${alternate}, copy.type == 'effect')`,
    },
    // Removable: 1 point less per 5 of the power's cost (2 if easily removed).
    'points.powersRemovable': {
      type: 'integer',
      formula: `sumCopies(${removable} * floor(${total} / 5), copy.type == 'effect' && ${alternate} == 0 && ${removable} > 0)`,
    },
    'points.powers': {
      type: 'integer',
      formula: 'points.powersBase + points.powersAlternate - points.powersRemovable',
    },
    // Alternate Effects costing more than their array's primary power (Alternate Effect): counted
    // by each effect copy (rules/powers.yaml, its `effects`, written below).
    'limits.alternates': { type: 'integer', formula: '0' },
    // Attack powers over the limit: attack bonus + effect rank above twice the power level (a
    // perception or area power, with no attack check: twice its rank).
    'limits.powers': {
      type: 'integer',
      formula: `countCopies(copy.type == 'effect' && copy.fields.kind == 'attack' && ${attack} > 2 * power.level)`,
    },
  },
};
writeFileSync(
  `${PACK}/rules/power-costs.yaml`,
  "# The powers' cost (Modifiers, Power Cost) and the attack powers' limit (Power Level): generated by\n" +
    '# scripts/extensions/ogl_supers/powers-import.mjs, as they name the state key of every modifier\n' +
    '# whose cost the player sets. A power: ((cost per rank + extras − flaws) × ranks) + flat\n' +
    '# modifiers, at least 1; below 1 a rank, 1 point for 2 ranks (3, 4…); Removable takes 1 or 2\n' +
    '# points per 5; an Alternate Effect costs 1 point (2 if dynamic).\n' +
    stringify(rules, { lineWidth: 0 }),
);
// The Alternate Effect check, on the effect type (rules/powers.yaml, between its markers): this
// copy (\`self\`, \`item\`) an Alternate Effect of an array whose primary (the power named as its
// array, not an Alternate Effect) costs less.
const selfOf = (f) => f.replaceAll('copy.state.', 'self.').replaceAll('copy.fields.', 'item.');
const primary = `copy.type == 'effect' && copy.state.name == self.array && ${alternate} == 0`;
const check = `${selfOf(alternate)} > 0 && self.array != '' && countCopies(${primary}) > 0 && ${selfOf(total)} > maxCopies(${total}, ${primary})`;
const powersFile = `${PACK}/rules/powers.yaml`;
const block = [
  '    # BEGIN generated by powers-import.mjs: an Alternate Effect costing more than its primary.',
  '    effects:',
  '      - target: limits.alternates',
  '        op: add',
  '        value: 1',
  `        when: ${JSON.stringify(check)}`,
  '    # END generated',
].join('\n');
const text = readFileSync(powersFile, 'utf8');
writeFileSync(powersFile, text.replace(/    # BEGIN generated[\s\S]*?    # END generated/, block));
console.log(`${all.length} effects and sample powers, ${mods.length} modifiers`);
