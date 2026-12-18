// The granted powers of the domains, bloodlines and arcane schools (chapter 3) as `power` content
// (rules/powers.yaml): content/powers, their names (i18n/en/powers.yaml), and each option's
// `grants` (content/options/domain-*, bloodline-*, school-*). Run after srd-import.mjs, which
// writes the options (it runs this one at its end).
//   node scripts/extensions/ogl-1e/powers-import.mjs
// The uses, attack, dice, bonus and save come from the SRD's text; the passive effects
// (resistances, immunities, bonuses) from the table below. The SRD's two-column pages put some
// powers under the wrong heading: MOVED puts them back.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const PACK = 'packs/ogl/1e';
const SRD = 'scripts/extensions/ogl-1e/sources/rules/04_3_Classes.md';
const slug = (s) =>
  s
    .toLowerCase()
    .replaceAll(/['’]/g, '')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');

// --- Reading the powers -------------------------------------------------------------------------
const lines = readFileSync(SRD, 'utf8')
  .replaceAll('**', '')
  .replaceAll(/<\/?mark>/g, '')
  .split('\n');
const start = lines.findIndex((l) => l === '# Domains');
const bloodlines = lines.findIndex((l) => l === '# Sorcerer Bloodlines');
const schools = lines.findIndex((l) => l === '# Arcane Schools');
const powers = [];
let kind = null;
let option = null;
let cur = null;
const flush = () => {
  if (cur) powers.push(cur);
  cur = null;
};
for (let i = start; i < lines.length; i++) {
  const l = lines[i];
  if (l.startsWith('|') || /^Page \d+/.test(l)) continue;
  let m = l.match(/^# (.+?) Domain$/);
  if (m && i < bloodlines) {
    flush();
    [kind, option] = ['domain', m[1]];
    continue;
  }
  m = l.match(/^# ([A-Z][a-z]+)$/);
  if (m && i > bloodlines && i < schools) {
    flush();
    [kind, option] = ['bloodline', m[1]];
    continue;
  }
  m = l.match(/^# (.+?) School$/);
  if (m && i > schools) {
    flush();
    [kind, option] = ['school', m[1]];
    continue;
  }
  if (l.startsWith('# ')) {
    flush();
    kind = null;
    continue;
  }
  if (!kind) continue;
  m = l.match(/^_([^_]+?) \((Sp|Su|Ex)\)_\s*:\s*(.*)/);
  if (m) {
    flush();
    cur = { kind, option, name: m[1].trim(), text: m[3] };
    continue;
  }
  if (l.startsWith('Bloodline Arcana')) {
    flush();
    powers.push({ kind, option, name: 'Bloodline Arcana', text: l.split(':').slice(1).join(':') });
    continue;
  }
  if (
    /^(Domain Spells|Bonus Spells|Bonus Feats|Class Skill|Granted Powers?|Bloodline Powers|## )/.test(
      l,
    )
  ) {
    flush();
    continue;
  }
  if (cur && l.trim()) cur.text += ` ${l.trim()}`;
}
flush();

// The powers the page layout puts under another heading, and the familiar's lines read as a
// school's.
const MOVED = {
  'Rune/Resistant Touch': 'Protection',
  'Rune/Aura of Protection': 'Protection',
  'Repose/Blast Rune': 'Rune',
  'Repose/Spell Rune': 'Rune',
  'Necromancy/Telekinetic Fist': 'Transmutation',
  'Necromancy/Change Shape': 'Transmutation',
};
const DROPPED = new Set(['Transmutation/Alertness', 'Transmutation/Improved Evasion']);
const list = [];
for (const p of powers) {
  const key = `${p.option}/${p.name}`;
  if (DROPPED.has(key)) continue;
  if (MOVED[key]) p.option = MOVED[key];
  list.push(p);
}
// A domain's own granted power with a number (Protection's resistance bonus on saves) and the
// class skills a domain makes, as a power of its own.
const GRANTED = [
  ['domain', 'Protection', 'Protective Faith'],
  ['domain', 'Animal', 'Nature Lore'],
  ['domain', 'Knowledge', 'Scholar'],
  ['domain', 'Trickery', 'Deceiver'],
];
for (const [k, o, n] of GRANTED) list.push({ kind: k, option: o, name: n, text: '' });

// --- Classifying a power from its text ----------------------------------------------------------
function classify(t) {
  const f = {};
  let m = t.match(/^(?:Starting )?[Aa]t (\d+)(?:st|nd|rd|th) level/);
  if (m) f.minLevel = Number(m[1]);
  const mod = '(?:Wisdom|Charisma|Intelligence) modifier';
  if ((m = t.match(new RegExp(`(rounds|minutes) per day equal to 3 \\+ your ${mod}`))))
    Object.assign(f, { uses: 'ability', unit: m[1] });
  else if (new RegExp(`times per day equal to 3 \\+ your ${mod}`).test(t)) f.uses = 'ability';
  else if ((m = t.match(/(rounds|minutes) per day equal to 3 \+ your \w+ level/)))
    Object.assign(f, { uses: 'level-plus-3', unit: m[1] });
  else if ((m = t.match(/(rounds|minutes) per day equal to 1\/2 your \w+ level/)))
    Object.assign(f, { uses: 'half-level', unit: m[1] });
  else if ((m = t.match(/(rounds|minutes) per day equal to your \w+ level/)))
    Object.assign(f, { uses: 'level', unit: m[1] });
  else if (/bolts of lightning per day equal to your \w+ level/.test(t)) f.uses = 'level';
  else if ((m = t.match(/(\d+) feet per \w+ level per day/)))
    Object.assign(f, { uses: 'level', unit: 'feet', perLevel: Number(m[1]) });
  else if ((m = t.match(/equal to (\d+) times your \w+ level per day/)))
    Object.assign(f, { uses: 'level', unit: 'points', perLevel: Number(m[1]) });
  else if (
    (m = t.match(
      /once per day at (\d+)\w+ level,? and (?:an|one) additional time per day for every four/,
    ))
  )
    Object.assign(f, { uses: 'per-four', usesFrom: Number(m[1]) });
  else if (
    (m = t.match(
      /once per day at (\d+)\w+ level,? and (?:an|one) additional time per day for every two/,
    ))
  )
    Object.assign(f, { uses: 'per-two', usesFrom: Number(m[1]) });
  else if (
    (m = t.match(/once per day at (\d+)\w+ level and one additional time per day for every four/))
  )
    Object.assign(f, { uses: 'per-four', usesFrom: Number(m[1]) });
  else if (/At 17th level, you can use this ability twice per day/.test(t)) f.uses = 'breath';
  else if (/once per day|Once per day/.test(t)) f.uses = 'once';
  else if (/\bat will\b/.test(t)) f.uses = 'at-will';
  if (/ranged touch attack/.test(t) && !/single attack using a melee weapon/.test(t))
    f.attack = 'ranged-touch';
  else if (/melee touch attack|successful touch attack/.test(t)) f.attack = 'melee-touch';
  else if (/automatically strikes/.test(t)) f.attack = 'auto';
  const energy = '(acid|cold|electricity|fire|sonic|nonlethal|bludgeoning|piercing|slashing)';
  if (
    (m = t.match(
      new RegExp(`(\\d+d\\d+) points of (?:${energy} )?damage of your energy type per \\w+ level`),
    ))
  )
    Object.assign(f, { dice: m[1], scale: 'dice-level', energy: 'chosen' });
  else if ((m = t.match(new RegExp(`(\\d+d\\d+) points of ${energy} damage per \\w+ level`))))
    Object.assign(f, { dice: m[1], scale: 'dice-level', energy: m[2] });
  else if ((m = t.match(/(\d+d\d+) points of damage of your energy type/)))
    Object.assign(f, { dice: m[1], energy: 'chosen' });
  else if ((m = t.match(new RegExp(`(\\d+d\\d+) points? of (?:${energy} )?damage`))))
    Object.assign(f, { dice: m[1], ...(m[2] ? { energy: m[2] } : {}) });
  else if ((m = t.match(/heal(?:ing)? (?:it (?:of|for) )?(\d+d\d+)/)))
    Object.assign(f, { dice: m[1], heal: true });
  if (f.dice && !f.scale) {
    if (
      /[+-] ?1 (?:point )?(?:for every|per) two \w+ levels/.test(t) ||
      /plus 1 for every two/.test(t)
    )
      f.scale = 'half';
    else if (/\+ 1 point per \w+ level/.test(t)) f.scale = 'level';
    else if (/plus the damage from your intense spells/.test(t)) f.scale = 'half';
  }
  if (!f.dice) {
    if (/equal to 1\/2 your \w+ level \(minimum/.test(t) && /bonus/.test(t)) f.scale = 'half';
    else if (/bonus equal to your \w+ level|damage equal to your \w+ level/.test(t))
      f.scale = 'level';
  }
  if (/DC (?:of|equal to|is equal to|of this save is equal to) 10 \+ 1\/2 your \w+ level/.test(t)) {
    m = t.match(/(Reflex|Will|Fortitude) save/);
    f.save = m ? { Reflex: 'ref', Will: 'will', Fortitude: 'fort' }[m[1]] : 'will';
  }
  return f;
}

// --- The passive effects, by option/power -------------------------------------------------------
// [level, target, op, value] rows; `L` in a value is the class level's field.
const R = (e, rows) => rows.map(([lv, v]) => [lv, `resist.${e}`, 'atLeast', v]);
const I = (lv, e) => [lv, `immune.${e}`, 'set', true];
const PASSIVE = {
  // Fated: + luck on saves and AC while flat-footed (surprised, unaware), +1 at 7th and every 4.
  'Destined/Fated': [
    'saves.fort.total',
    'saves.ref.total',
    'saves.will.total',
    'ac.total',
    'ac.touch',
    'ac.flatFooted',
  ].map((t) => [3, t, 'add', '1 + floor((L - 3) / 4)', 'condition.flatfooted']),
  'Air/Electricity Resistance': [
    ...R('electricity', [
      [6, 10],
      [12, 20],
    ]),
    I(20, 'electricity'),
  ],
  'Earth/Acid Resistance': [
    ...R('acid', [
      [6, 10],
      [12, 20],
    ]),
    I(20, 'acid'),
  ],
  'Fire/Fire Resistance': [
    ...R('fire', [
      [6, 10],
      [12, 20],
    ]),
    I(20, 'fire'),
  ],
  'Water/Cold Resistance': [
    ...R('cold', [
      [6, 10],
      [12, 20],
    ]),
    I(20, 'cold'),
  ],
  'Protection/Protective Faith': [[1, 'saves.resistance', 'atLeast', '1 + floor(L / 5)']],
  'Animal/Nature Lore': [[1, 'skills.knowledgeNature.classSkill', 'set', true]],
  'Knowledge/Scholar': [
    'Arcana',
    'Dungeoneering',
    'Engineering',
    'Geography',
    'History',
    'Local',
    'Nature',
    'Nobility',
    'Planes',
    'Religion',
  ].map((k) => [1, `skills.knowledge${k}.classSkill`, 'set', true]),
  'Trickery/Deceiver': ['bluff', 'disguise', 'stealth'].map((k) => [
    1,
    `skills.${k}.classSkill`,
    'set',
    true,
  ]),
  'Animal/Animal Companion': [[4, 'companion.fromDomain', 'add', 'L - 3']],
  'Aberrant/Alien Resistance': [[15, 'sr.value', 'atLeast', 'L + 10']],
  'Aberrant/Aberrant Form': [[20, 'dr.value', 'atLeast', 5]],
  'Abyssal/Demon Resistances': [
    ...R('electricity', [
      [3, 5],
      [9, 10],
    ]),
    [3, 'saves.vs.poison', 'add', 'L >= 9 ? 4 : 2'],
  ],
  'Abyssal/Strength of the Abyss': [
    [9, 'abilities.str.score', 'add', 'L >= 17 ? 6 : L >= 13 ? 4 : 2'],
  ],
  'Abyssal/Demonic Might': [
    I(20, 'electricity'),
    ...R('acid', [[20, 10]]),
    ...R('cold', [[20, 10]]),
    ...R('fire', [[20, 10]]),
  ],
  'Celestial/Celestial Resistances': [
    ...R('acid', [
      [3, 5],
      [9, 10],
    ]),
    ...R('cold', [
      [3, 5],
      [9, 10],
    ]),
  ],
  'Celestial/Ascension': [
    I(20, 'acid'),
    I(20, 'cold'),
    ...R('electricity', [[20, 10]]),
    ...R('fire', [[20, 10]]),
    [20, 'saves.vs.poison', 'add', 4],
  ],
  'Draconic/Dragon Resistances': [
    ...['acid', 'cold', 'electricity', 'fire', 'sonic'].flatMap((e) => [
      [3, `resist.${e}`, 'atLeast', 'L >= 9 ? 10 : 5', `self.energyPick == '${e}'`],
    ]),
    [3, 'ac.natural', 'add', 'L >= 15 ? 4 : L >= 9 ? 2 : 1'],
  ],
  'Draconic/Power of Wyrms': ['acid', 'cold', 'electricity', 'fire', 'sonic'].map((e) => [
    20,
    `immune.${e}`,
    'set',
    true,
    `self.energyPick == '${e}'`,
  ]),
  'Elemental/Elemental Resistance': ['acid', 'cold', 'electricity', 'fire', 'sonic'].map((e) => [
    3,
    `resist.${e}`,
    'atLeast',
    'L >= 9 ? 20 : 10',
    `self.energyPick == '${e}'`,
  ]),
  'Elemental/Elemental Body': ['acid', 'cold', 'electricity', 'fire', 'sonic'].map((e) => [
    20,
    `immune.${e}`,
    'set',
    true,
    `self.energyPick == '${e}'`,
  ]),
  'Infernal/Infernal Resistances': [
    ...R('fire', [
      [3, 5],
      [9, 10],
    ]),
    [3, 'saves.vs.poison', 'add', 'L >= 9 ? 4 : 2'],
  ],
  'Infernal/Power of the Pit': [I(20, 'fire'), ...R('acid', [[20, 10]]), ...R('cold', [[20, 10]])],
  "Undead/Death's Gift": [
    ...R('cold', [
      [3, 5],
      [9, 10],
    ]),
  ],
  'Undead/One of Us': [I(20, 'cold'), [20, 'dr.value', 'atLeast', 5]],
  'Abjuration/Resistance': ['acid', 'cold', 'electricity', 'fire', 'sonic'].flatMap((e) => [
    [1, `resist.${e}`, 'atLeast', 'L >= 11 ? 10 : 5', `self.energyPick == '${e}' && L < 20`],
    [20, `immune.${e}`, 'set', true, `self.energyPick == '${e}'`],
  ]),
  'Divination/Forewarned': [[1, 'initiative.total', 'add', 'max(1, floor(L / 2))']],
  'Enchantment/Enchanting Smile': ['bluff', 'diplomacy', 'intimidate'].map((k) => [
    1,
    `skills.${k}.bonus`,
    'add',
    'min(6, 2 + floor(L / 5))',
  ]),
  'Transmutation/Physical Enhancement': ['str', 'dex', 'con'].map((a) => [
    1,
    `abilities.${a}.enhancement`,
    'atLeast',
    'min(5, 1 + floor(L / 5))',
    `self.abilityPick == '${a}'`,
  ]),
};
// The powers whose energy or ability the character chooses.
const CHOOSE = {
  'Draconic/Dragon Resistances': 'energy',
  'Draconic/Power of Wyrms': 'energy',
  'Draconic/Breath Weapon': 'energy',
  'Draconic/Claws': 'energy',
  'Elemental/Elemental Ray': 'energy',
  'Elemental/Elemental Resistance': 'energy',
  'Elemental/Elemental Blast': 'energy',
  'Elemental/Elemental Body': 'energy',
  'Abjuration/Resistance': 'energy',
  'Transmutation/Physical Enhancement': 'ability',
};
// Corrections to the text's reading.
const FIX = {
  'Weather/Storm Burst': { scale: 'half' },
  // Claws: 1d4 (1d3 Small), 1d6 from 7th level, + 1d6 (fire; the dragon's energy) from 11th.
  'Abyssal/Claws': { dice: '1d4', scale: 'claws', energy: 'fire' },
  'Draconic/Claws': { dice: '1d4', scale: 'claws', energy: 'chosen' },
  'Knowledge/Lore Keeper': { uses: 'at-will', scale: 'level' },
  'Sun/Nimbus of Light': { scale: 'level' },
  'Celestial/Heavenly Fire': { energy: 'divine' },
  'Abjuration/Protective Ward': { scale: 'none' },
  'Repose/Blast Rune': { uses: 'ability' },
  'Rune/Blast Rune': { uses: 'ability' },
  'Aberrant/Long Limbs': { attack: undefined },
  'Charm/Charming Smile': { uses: 'level', unit: 'rounds' },
  'Good/Touch of Good': { scale: 'half' },
  'War/Battle Rage': { scale: 'half' },
  'Strength/Might of the Gods': { scale: 'level' },
  'Healing/Rebuke Death': { heal: true },
  'Community/Calming Touch': { heal: true, energy: 'nonlethal' },
  'Weather/Lightning Lord': { dice: '3d6', energy: 'electricity' },
  'Divination/Forewarned': { scale: undefined },
};

// --- Writing ------------------------------------------------------------------------------------
const yamlValue = (v) =>
  typeof v === 'string' && !/^[a-z0-9-]+$/i.test(v) ? JSON.stringify(v) : String(v);
const levelField = {
  domain: 'powers.level.domain',
  bloodline: 'powers.level.bloodline',
  school: 'powers.level.school',
};
rmSync(`${PACK}/content/powers`, { recursive: true, force: true });
mkdirSync(`${PACK}/content/powers`, { recursive: true });
const names = [
  '# English names of the ogl-1e granted powers (scripts/extensions/ogl-1e/powers-import.mjs).',
];
const grants = new Map();
const ids = new Set();
for (const p of list) {
  const key = `${p.option}/${p.name}`;
  const optionId = `${p.kind}-${slug(p.option)}`;
  const id = `${slug(p.option)}-${slug(p.name)}`;
  if (ids.has(id)) throw new Error(`duplicate power ${id}`);
  ids.add(id);
  const f = { kind: p.kind, option: `options.${optionId}`, ...classify(p.text), ...FIX[key] };
  for (const k of Object.keys(f)) if (f[k] === undefined) delete f[k];
  if (CHOOSE[key]) f.choose = CHOOSE[key];
  if (f.dice) Object.assign(f, { hasDice: true });
  const fields = Object.entries(f)
    .map(([k, v]) => `  ${k}: ${yamlValue(v)}`)
    .join('\n');
  const L = levelField[p.kind];
  const effects = (PASSIVE[key] ?? []).map(([lv, target, op, value, cond]) => {
    const v = typeof value === 'string' ? JSON.stringify(value.replaceAll('L', L)) : String(value);
    const when = [`${L} >= ${lv}`, cond?.replaceAll('L', L)].filter(Boolean).join(' && ');
    return `  - { target: ${target}, op: ${op}, value: ${v}, when: ${JSON.stringify(when)} }`;
  });
  writeFileSync(
    `${PACK}/content/powers/${id}.yaml`,
    `id: powers.${id}\ntype: power\nfields:\n${fields}\n${effects.length ? `effects:\n${effects.join('\n')}\n` : ''}`,
  );
  names.push(`powers.${id}.name: ${JSON.stringify(p.name)}`);
  if (!grants.has(optionId)) grants.set(optionId, []);
  grants.get(optionId).push(`powers.${id}`);
}
writeFileSync(`${PACK}/i18n/en/powers.yaml`, `${names.join('\n')}\n`);

// Each option grants its powers (the block replaced on each run).
for (const file of readdirSync(`${PACK}/content/options`)) {
  if (!/^(domain|bloodline|school)-/.test(file)) continue;
  const path = `${PACK}/content/options/${file}`;
  const text = readFileSync(path, 'utf8').replace(/\ngrants:\n(?: {2}- .*\n)*/, '\n');
  const own = grants.get(file.replace('.yaml', ''));
  if (!own) {
    writeFileSync(path, text);
    continue;
  }
  writeFileSync(
    path,
    `${text.trimEnd()}\ngrants:\n${own.map((g) => `  - { item: ${g} }`).join('\n')}\n`,
  );
}
console.log(`${list.length} powers`);
