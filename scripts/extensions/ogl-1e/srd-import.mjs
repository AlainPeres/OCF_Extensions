// The first edition fantasy SRD (scripts/extensions/ogl-1e/sources/rules/, Open Game Content) into
// the ogl-1e pack: - rules/skills.yaml (chapter 4): each skill's fields (ranks, class skill, bonus:
// ranks, its
//   ability, +3 trained in a class skill, the armor check penalty, size; a trained-only skill
//   without ranks tagged untrained) and the ranks spent;
// - content/races (chapter 2): ability modifiers (or a +2 of the player's choice), size, speed,
//   racial skill and save bonuses, the human's bonus feat and skill ranks, the languages it
//   speaks and those it may learn;
// - content/languages (chapter 4, Linguistics): the languages, Druidic a secret one;
// - content/classes (chapter 3): hit die, skill ranks a level, base attack and save progressions
//   (the class type turns them into numbers), class skills, starting wealth, priorities for a
//   recommended start, the alignments it allows;
// - their texts (i18n/en/srd.yaml).
// Races and classes are data here, read from the chapters; skills are parsed. Run it again after
// changing the SRD's Markdown or this data; it replaces those files.
//
//   node scripts/extensions/ogl-1e/srd-import.mjs

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stringify } from 'yaml';

const PACK = 'packs/ogl/1e';
const SRD = 'scripts/extensions/ogl-1e/sources/rules';
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const camel = (s) => slug(s).replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const plain = (l) =>
  l
    .replace(/<\/?(mark|u|sup)>/g, '')
    .replace(/[#*_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const texts = {};
const report = [];
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

// --- Skills (chapter 4): "Name (Ability; Armor Check Penalty; Trained Only)", then the text -----
const ABILITY = { Str: 'str', Dex: 'dex', Con: 'con', Int: 'int', Wis: 'wis', Cha: 'cha' };
const KNOWLEDGE = [
  'arcana',
  'dungeoneering',
  'engineering',
  'geography',
  'history',
  'local',
  'nature',
  'nobility',
  'planes',
  'religion',
];
const parsed = [];
{
  const lines = readFileSync(`${SRD}/05_4_Skills.md`, 'utf8').replace(/\r\n/g, '\n').split('\n');
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    // The two columns of the book are sometimes mixed: a skill's heading may be bold at a
    // paragraph's start ("**Escape Artist (Dex; Armor Check Penalty)** Your training…", or
    // "**Acrobatics (Dex; Armor Check** … **Penalty) Check**").
    const bold = /^\*\*([A-Z][A-Za-z ]+?\s*\((?:Str|Dex|Con|Int|Wis|Cha)[^*]*)\*\*(.*)$/.exec(
      raw.trim(),
    );
    if (bold) {
      const closing = /\*\*Penalty\)/.exec(bold[2]);
      const head =
        plain(bold[1]) + (plain(bold[1]).endsWith(')') ? '' : closing ? ' Penalty)' : ')');
      const m = /^([A-Z][A-Za-z ]+?)\s*\((Str|Dex|Con|Int|Wis|Cha)([^)]*)\)/.exec(head);
      if (m && !parsed.some((s) => s.name === m[1].trim())) {
        cur = {
          name: m[1].trim(),
          ability: ABILITY[m[2]],
          armorPenalty: /Armor Check/i.test(m[3]),
          trainedOnly: /Trained Only/i.test(m[3]),
          text: [plain(bold[2].replace(/\*\*Penalty\)\s*/, ''))],
        };
        parsed.push(cur);
        continue;
      }
    }
    if (!/^#+ /.test(raw)) {
      if (cur && raw.trim() && !/^Page \d+/.test(raw.trim())) cur.text.push(plain(raw));
      continue;
    }
    // A heading may run on the next one, a blank line between ("Stealth (Dex; Armor Check" /
    // "Penalty)").
    let head = plain(raw);
    if (/\([^)]*$/.test(head)) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (/^#+ /.test(lines[j] ?? '')) {
        head += ' ' + plain(lines[j]);
        i = j;
      }
    }
    const m = /^([A-Z][A-Za-z ]+?)\s*\((Str|Dex|Con|Int|Wis|Cha)([^)]*)\)\s*$/.exec(head);
    if (!m) {
      if (
        cur &&
        !/Skill Descriptions|Using Skills|Acquiring|Skill Checks|Taking 10|Aid Another/.test(head)
      )
        cur.text.push(head);
      continue;
    }
    const [, name, ab, rest] = m;
    cur = {
      name: name.trim(),
      ability: ABILITY[ab],
      armorPenalty: /Armor Check/i.test(rest),
      trainedOnly: /Trained Only/i.test(rest),
      text: [],
    };
    parsed.push(cur);
  }
}
// One skill a Knowledge; Craft, Perform and Profession are one skill each here (their specialty is
// free text on the sheet).
const skills = [];
for (const s of parsed) {
  const description = s.text
    .filter((l) => l && !l.startsWith('|'))
    .slice(0, 6)
    .join('\n\n');
  if (s.name === 'Knowledge')
    for (const k of KNOWLEDGE)
      skills.push({
        ...s,
        key: camel(`knowledge ${k}`),
        name: `Knowledge (${k})`,
        trainedOnly: true,
        description,
      });
  else skills.push({ ...s, key: camel(s.name), description });
}
skills.sort((a, b) => a.name.localeCompare(b.name));
const skillKey = (name) => {
  const k = /^Knowledge \((\w+)\)$/.exec(name);
  if (k)
    return k[1] === 'all'
      ? KNOWLEDGE.map((x) => camel(`knowledge ${x}`))
      : [camel(`knowledge ${k[1]}`)];
  const key = camel(name);
  if (!skills.some((s) => s.key === key)) report.push(`no skill "${name}"`);
  return [key];
};

// rules/skills.yaml. The size bonus: Stealth +4 a size below Medium (×2 each step), Fly +2.
const SIZE_STEALTH = '[16, 12, 8, 4, 0, -4, -8, -12, -16][size.index]';
const SIZE_FLY = '[8, 6, 4, 2, 0, -2, -4, -6, -8][size.index]';
const skillFields = {};
for (const s of skills) {
  const p = `skills.${s.key}`;
  const parts = [
    `${p}.ranks`,
    `abilities.${s.ability}.mod`,
    `(${p}.classSkill && ${p}.ranks > 0 ? 3 : 0)`,
  ];
  if (s.armorPenalty) parts.push('- armor.checkPenalty');
  if (s.key === 'stealth') parts.push(`+ ${SIZE_STEALTH}`);
  if (s.key === 'fly') parts.push(`+ ${SIZE_FLY}`);
  const tags = ['skill'];
  // A trained-only skill without ranks is also tagged untrained: no check.
  if (s.trainedOnly) tags.push('trained-only', { formula: `${p}.ranks == 0 ? ['untrained'] : []` });
  if (s.armorPenalty) tags.push('armor-check');
  skillFields[`${p}.bonus`] = {
    type: 'integer',
    formula:
      parts.slice(0, 3).join(' + ') + (parts.length > 3 ? ' ' + parts.slice(3).join(' ') : ''),
    tags,
  };
  texts[`fields.${p}.bonus.name`] = s.name;
  texts[`fields.${p}.ranks.name`] = `${s.name}: ranks`;
  texts[`fields.${p}.classSkill.name`] = `${s.name}: class skill`;
  if (s.description) texts[`fields.${p}.bonus.description`] = s.description;
}
const rulesSkills = {
  families: { skill: skills.map((s) => s.key) },
  fields: {
    // Ranks, never above the character level; a class skill when a class says so.
    'skills.{skill}.ranks': {
      type: 'integer',
      input: true,
      default: 0,
      min: 0,
      max: 60,
      limits: { max: 'level.total' },
      tags: ['skill-ranks'],
    },
    'skills.{skill}.classSkill': { type: 'boolean', formula: false },
    // The specialties of Craft, Perform and Profession (free text).
    'skills.craft.specialty': { type: 'string', input: true, default: '' },
    'skills.perform.specialty': { type: 'string', input: true, default: '' },
    'skills.profession.specialty': { type: 'string', input: true, default: '' },
    ...skillFields,
    // The ranks spent, and those the classes, Intelligence, the race and the favored class give.
    'skills.ranksSpent': {
      type: 'integer',
      formula: "sumFields(f.value, 'skill-ranks' in f.tags)",
    },
    'skills.ranksAvailable': { type: 'integer', formula: 0 },
    'skills.ranksLeft': { type: 'integer', formula: 'skills.ranksAvailable - skills.ranksSpent' },
  },
  constraints: [{ id: 'skill-ranks-spent', check: 'skills.ranksSpent <= skills.ranksAvailable' }],
};
for (const k of ['craft', 'perform', 'profession'])
  texts[`fields.skills.${k}.specialty.name`] = `${k[0].toUpperCase() + k.slice(1)}: specialty`;
texts['fields.skills.ranksSpent.name'] = 'Skill ranks spent';
texts['fields.skills.ranksAvailable.name'] = 'Skill ranks';
texts['fields.skills.ranksLeft.name'] = 'Skill ranks left';

// --- Races (chapter 2) ---------------------------------------------------------------------------
// Ability modifiers, or a +2 of the player's choice (any); size, base speed; the racial skill
// bonuses. The rest of the traits is the description (its mechanics come with later lots).
const RACES = [
  [
    'Dwarf',
    { con: 2, wis: 2, cha: -2 },
    'medium',
    20,
    {},
    'Slow and Steady (speed never modified by armor or encumbrance), darkvision 60 ft., defensive training (+4 dodge AC against giants), greed (+2 Appraise on precious metals and gems), hatred (+1 attack against orcs and goblinoids), hardy (+2 saves against poison, spells and spell-like abilities), stability (+4 CMD against bull rush and trip), stonecunning (+2 Perception on unusual stonework), weapon familiarity (battleaxes, heavy picks, warhammers, "dwarven" weapons). Languages: Common and Dwarven.',
  ],
  [
    'Elf',
    { dex: 2, int: 2, con: -2 },
    'medium',
    30,
    { perception: 2 },
    'Low-light vision, elven immunities (immune to magic sleep, +2 saves against enchantment), elven magic (+2 caster level checks against spell resistance, +2 Spellcraft to identify magic items), keen senses (+2 Perception), weapon familiarity (longbows, longswords, rapiers, shortbows, "elven" weapons). Languages: Common and Elven.',
  ],
  [
    'Gnome',
    { con: 2, cha: 2, str: -2 },
    'small',
    20,
    { perception: 2 },
    'Small, low-light vision, defensive training (+4 dodge AC against giants), gnome magic (+1 illusion DCs; with Cha 11+, dancing lights, ghost sound, prestidigitation and speak with animals once a day), hatred (+1 attack against reptilian and goblinoid humanoids), illusion resistance (+2 saves), keen senses (+2 Perception), obsessive (+2 on a Craft or Profession), weapon familiarity ("gnome" weapons). Languages: Common, Gnome and Sylvan.',
  ],
  [
    'Half-elf',
    null,
    'medium',
    30,
    { perception: 2 },
    'A +2 to one ability score, low-light vision, adaptability (Skill Focus as a bonus feat), elf blood, elven immunities (immune to magic sleep, +2 saves against enchantment), keen senses (+2 Perception), multitalented (two favored classes). Languages: Common and Elven.',
  ],
  [
    'Half-orc',
    null,
    'medium',
    30,
    { intimidate: 2 },
    'A +2 to one ability score, darkvision 60 ft., intimidating (+2 Intimidate), orc blood, orc ferocity (once a day, fight on one more round below 0 hit points), weapon familiarity (greataxes, falchions, "orc" weapons). Languages: Common and Orc.',
  ],
  [
    'Halfling',
    { dex: 2, cha: 2, str: -2 },
    'small',
    20,
    { perception: 2, acrobatics: 2, climb: 2 },
    'Small, fearless (+2 saves against fear), halfling luck (+1 on all saves), keen senses (+2 Perception), sure-footed (+2 Acrobatics and Climb), weapon familiarity (slings, "halfling" weapons). Languages: Common and Halfling.',
  ],
  [
    'Human',
    null,
    'medium',
    30,
    {},
    'A +2 to one ability score, a bonus feat at 1st level, skilled (an additional skill rank at 1st level and each level). Languages: Common.',
  ],
];
// --- Languages (chapter 4, Linguistics) ----------------------------------------------------------
// The common languages and their typical speakers; Druidic, the druids' secret language, is never
// a bonus language.
const LANGUAGES = [
  ['Abyssal', 'demons and other chaotic evil outsiders'],
  ['Aklo', 'derros, inhuman or otherworldly monsters, evil fey'],
  ['Aquan', 'aquatic creatures, water-based creatures'],
  ['Auran', 'flying creatures, air-based creatures'],
  ['Celestial', 'angels and other good outsiders'],
  ['Common', 'humans and the core races'],
  ['Draconic', 'dragons, reptilian humanoids'],
  ['Druidic', 'druids only'],
  ['Dwarven', 'dwarves'],
  ['Elven', 'elves, half-elves'],
  ['Giant', 'cyclopses, ettins, giants, ogres, trolls'],
  ['Gnome', 'gnomes'],
  ['Goblin', 'bugbears, goblins, hobgoblins'],
  ['Gnoll', 'gnolls'],
  ['Halfling', 'halflings'],
  ['Ignan', 'fire-based creatures'],
  ['Infernal', 'devils and other lawful evil outsiders'],
  ['Orc', 'orcs, half-orcs'],
  ['Sylvan', 'centaurs, fey creatures, plant creatures, unicorns'],
  ['Terran', 'earth-based creatures'],
  ['Undercommon', 'drow, duergar, morlocks, svirfneblin'],
];
const languages = LANGUAGES.map(([name, speakers]) => {
  const id = `languages.${slug(name)}`;
  texts[`${id}.name`] = name;
  texts[`${id}.description`] = `Spoken by ${speakers}.`;
  return name === 'Druidic'
    ? { id, type: 'language', fields: { secret: true } }
    : { id, type: 'language' };
});
// What each race speaks from the start, and the bonus languages it chooses from (none listed:
// any but a secret one).
const RACE_LANGUAGES = {
  Dwarf: ['Common Dwarven', 'Giant Gnome Goblin Orc Terran Undercommon'],
  Elf: ['Common Elven', 'Celestial Draconic Gnoll Gnome Goblin Orc Sylvan'],
  Gnome: ['Common Gnome Sylvan', 'Draconic Dwarven Elven Giant Goblin Orc'],
  'Half-elf': ['Common Elven', ''],
  'Half-orc': ['Common Orc', 'Abyssal Draconic Giant Gnoll Goblin'],
  Halfling: ['Common Halfling', 'Dwarven Elven Gnome Goblin'],
  Human: ['Common', ''],
};
const languageIds = (s) => (s ? s.split(' ').map((n) => `languages.${slug(n)}`) : []);
const races = RACES.map(([name, mods, size, speed, bonus, traits]) => {
  const id = `races.${slug(name)}`;
  const effects = [];
  for (const [a, v] of Object.entries(mods ?? {}))
    effects.push({ target: `abilities.${a}.score`, op: 'add', value: v });
  for (const [k, v] of Object.entries(bonus))
    effects.push({ target: `skills.${k}.bonus`, op: 'add', value: v });
  if (name === 'Halfling')
    for (const s of ['fort', 'ref', 'will'])
      effects.push({ target: `saves.${s}.total`, op: 'add', value: 1 });
  if (name === 'Human') {
    effects.push({ target: 'feats.bonus', op: 'add', value: 1 });
    effects.push({ target: 'skills.ranksAvailable', op: 'add', value: 'level.total' });
  }
  // Everyone of a race fights unarmed: the unarmed strike is a standard copy of the race (a
  // creature, without one, fights with its own attacks).
  const item = {
    id,
    type: 'race',
    fields: {
      size,
      speed,
      languages: languageIds(RACE_LANGUAGES[name][0]),
      bonusLanguages: languageIds(RACE_LANGUAGES[name][1]),
    },
    effects,
    standardCopies: [{ type: 'weapon', where: 'item.id == @weapons.unarmed-strike' }],
  };
  // Half-elves, half-orcs and humans: +2 to one ability score, the highest recommended.
  if (!mods)
    item.choices = [
      {
        id: 'ability-bonus',
        recommend: "sortList(options, -fieldOf('abilities.{ability}.base', x))[0]",
        from: {
          options: ABILITIES.map((a) => ({
            id: a,
            effects: [{ target: `abilities.${a}.score`, op: 'add', value: 2 }],
          })),
        },
      },
    ];
  texts[`${id}.name`] = name;
  texts[`${id}.description`] = traits;
  if (!mods) {
    texts[`${id}.choices.ability-bonus.name`] = '+2 to one ability score';
    texts[`${id}.choices.ability-bonus.prompt`] = 'Which ability score gets the +2?';
    for (const a of ABILITIES)
      texts[`${id}.choices.ability-bonus.options.${a}.name`] = {
        str: 'Strength',
        dex: 'Dexterity',
        con: 'Constitution',
        int: 'Intelligence',
        wis: 'Wisdom',
        cha: 'Charisma',
      }[a];
  }
  return item;
});

// --- Classes (chapter 3) ---------------------------------------------------------------------------
// Hit die, skill ranks a level, base attack (full, three quarters, half) and good saves, class
// skills, starting wealth (dice × 10 gp); the abilities a recommended start raises first, and
// the skills its ranks go to first.
const CLASSES = [
  [
    'Barbarian',
    'd12',
    4,
    'full',
    ['fort'],
    'Acrobatics, Climb, Craft, Handle Animal, Intimidate, Knowledge (nature), Perception, Ride, Survival, Swim',
    '3d6',
    'str con dex wis cha int',
    'Perception, Intimidate, Climb, Acrobatics, Survival, Swim',
  ],
  [
    'Bard',
    'd8',
    6,
    'medium',
    ['ref', 'will'],
    'Acrobatics, Appraise, Bluff, Climb, Craft, Diplomacy, Disguise, Escape Artist, Intimidate, Knowledge (all), Linguistics, Perception, Perform, Profession, Sense Motive, Sleight of Hand, Spellcraft, Stealth, Use Magic Device',
    '3d6',
    'cha dex con int wis str',
    'Perform, Diplomacy, Bluff, Perception, Sense Motive, Knowledge (local), Use Magic Device, Stealth',
  ],
  [
    'Cleric',
    'd8',
    2,
    'medium',
    ['fort', 'will'],
    'Appraise, Craft, Diplomacy, Heal, Knowledge (arcana), Knowledge (history), Knowledge (nobility), Knowledge (planes), Knowledge (religion), Linguistics, Profession, Sense Motive, Spellcraft',
    '4d6',
    'wis con str cha dex int',
    'Knowledge (religion), Heal, Spellcraft, Sense Motive',
  ],
  [
    'Druid',
    'd8',
    4,
    'medium',
    ['fort', 'will'],
    'Climb, Craft, Fly, Handle Animal, Heal, Knowledge (geography), Knowledge (nature), Perception, Profession, Ride, Spellcraft, Survival, Swim',
    '2d6',
    'wis con dex str int cha',
    'Knowledge (nature), Perception, Survival, Handle Animal, Heal, Spellcraft',
  ],
  [
    'Fighter',
    'd10',
    2,
    'full',
    ['fort'],
    'Climb, Craft, Handle Animal, Intimidate, Knowledge (dungeoneering), Knowledge (engineering), Profession, Ride, Survival, Swim',
    '5d6',
    'str con dex wis cha int',
    'Climb, Intimidate, Survival, Swim',
  ],
  [
    'Monk',
    'd8',
    4,
    'medium',
    ['fort', 'ref', 'will'],
    'Acrobatics, Climb, Craft, Escape Artist, Intimidate, Knowledge (history), Knowledge (religion), Perception, Perform, Profession, Ride, Sense Motive, Stealth, Swim',
    '1d6',
    'wis dex str con int cha',
    'Acrobatics, Perception, Stealth, Sense Motive, Climb, Escape Artist',
  ],
  [
    'Paladin',
    'd10',
    2,
    'full',
    ['fort', 'will'],
    'Craft, Diplomacy, Handle Animal, Heal, Knowledge (nobility), Knowledge (religion), Profession, Ride, Sense Motive, Spellcraft',
    '5d6',
    'str cha con wis dex int',
    'Diplomacy, Sense Motive, Heal, Knowledge (religion)',
  ],
  [
    'Ranger',
    'd10',
    6,
    'full',
    ['fort', 'ref'],
    'Climb, Craft, Handle Animal, Heal, Intimidate, Knowledge (dungeoneering), Knowledge (geography), Knowledge (nature), Perception, Profession, Ride, Spellcraft, Stealth, Survival, Swim',
    '5d6',
    'dex str wis con int cha',
    'Perception, Survival, Stealth, Knowledge (nature), Handle Animal, Climb, Swim, Heal',
  ],
  [
    'Rogue',
    'd8',
    8,
    'medium',
    ['ref'],
    'Acrobatics, Appraise, Bluff, Climb, Craft, Diplomacy, Disable Device, Disguise, Escape Artist, Intimidate, Knowledge (dungeoneering), Knowledge (local), Linguistics, Perception, Perform, Profession, Sense Motive, Sleight of Hand, Stealth, Swim, Use Magic Device',
    '4d6',
    'dex int con wis cha str',
    'Perception, Stealth, Disable Device, Acrobatics, Bluff, Sense Motive, Sleight of Hand, Use Magic Device, Climb, Escape Artist, Diplomacy, Knowledge (local)',
  ],
  [
    'Sorcerer',
    'd6',
    2,
    'half',
    ['will'],
    'Appraise, Bluff, Craft, Fly, Intimidate, Knowledge (arcana), Profession, Spellcraft, Use Magic Device',
    '2d6',
    'cha dex con int wis str',
    'Spellcraft, Knowledge (arcana), Use Magic Device, Bluff',
  ],
  [
    'Wizard',
    'd6',
    2,
    'half',
    ['will'],
    'Appraise, Craft, Fly, Knowledge (all), Linguistics, Profession, Spellcraft',
    '2d6',
    'int dex con wis cha str',
    'Spellcraft, Knowledge (arcana), Knowledge (planes), Knowledge (dungeoneering), Linguistics, Knowledge (history), Knowledge (nature), Knowledge (religion)',
  ],
];
const classes = CLASSES.map(([name, hitDie, ranks, bab, good, list, wealth, priority, first]) => {
  const id = `classes.${slug(name)}`;
  const classSkills = list.split(', ').flatMap(skillKey);
  const skillPriority = first.split(', ').flatMap(skillKey);
  for (const k of skillPriority)
    if (!classSkills.includes(k)) report.push(`${name}: ${k} is no class skill`);
  // The class skills a start spends ranks on: these first, then the rest, in the book's order.
  const order = [...skillPriority, ...classSkills.filter((k) => !skillPriority.includes(k))];
  texts[`${id}.name`] = name;
  return {
    id,
    type: 'class',
    fields: {
      hitDie: `1${hitDie}`,
      skillRanks: ranks,
      bab,
      goodFort: good.includes('fort'),
      goodRef: good.includes('ref'),
      goodWill: good.includes('will'),
      wealth,
      abilityPriority: priority.split(' ').map((a) => `abilities.${a}.score`),
      skillPriority: order,
    },
    effects: classSkills.map((k) => ({ target: `skills.${k}.classSkill`, op: 'set', value: true })),
  };
});

// --- Equipment (chapter 6) ---------------------------------------------------------------------
// Table 6–5 (weapons), 6–6 (armor and shields) and 6–9 (goods: adventuring gear, special
// substances, tools and kits, clothing). Costs in gold pieces, weights in pounds (a Medium
// character's). Ammunition rows become gear sold by the bundle (arrows, 20).
const equipment = readFileSync(`${SRD}/07_6_Equipment.md`, 'utf8')
  .replace(/\r\n/g, '\n')
  .split('\n');
const cells = (l) =>
  l
    .split('|')
    .slice(1, -1)
    // Footnote marks (<sup>) dropped: "+4<sup>3</sup>" is +4.
    .map((c) =>
      c
        .replace(/<br>/g, ' ')
        .replace(/<sup>.*?<\/sup>/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    );
const gp = (s) => {
  const m = /^([\d,]+)\s*(gp|sp|cp)$/.exec(s.replace(/\*/g, '').trim());
  if (!m) return undefined;
  const n = Number(m[1].replace(/,/g, ''));
  return m[2] === 'gp' ? n : m[2] === 'sp' ? n / 10 : n / 100;
};
const lbs = (s) => {
  const t = s.replace(/\*/g, '').replace(/\d+$/, '').trim();
  if (!t || t === '—') return 0;
  const m = /^(\d+)?(?:-?(\d+)\/(\d+))?\s*lbs?\.?/.exec(t);
  if (!m) return undefined;
  return (Number(m[1] ?? 0) || 0) + (m[2] ? Number(m[2]) / Number(m[3]) : 0);
};
const dice = (s) => {
  const d = s.split('/')[0].trim();
  return d === '—' ? undefined : /^\d+$/.test(d) ? `${d}d1` : d;
};
const AMMO = { arrows: 'arrows', bolts: 'bolts', bullets: 'bullets', darts: 'blowgun-darts' };
const weapons = [];
const gear = [];
{
  const start = equipment.findIndex((l) => l.startsWith('_Table 6-5'));
  const end = equipment.findIndex((l, i) => i > start && l.startsWith('1 Weight figures'));
  let category = 'simple';
  let use = 'light';
  for (const l of equipment.slice(start, end)) {
    if (!l.startsWith('|') || /^\|\s*-/.test(l)) continue;
    const c = cells(l);
    const head = c[0].replace(/[*_]/g, '').trim();
    if (/^(Simple|Martial|Exotic) Weapons/.test(head)) {
      category = head.split(' ')[0].toLowerCase();
      continue;
    }
    if (c[0].startsWith('_')) {
      use = /Unarmed/.test(head)
        ? 'unarmed'
        : /Light/.test(head)
          ? 'light'
          : /One-Handed/.test(head)
            ? 'one-handed'
            : /Two-Handed/.test(head)
              ? 'two-handed'
              : 'ranged';
      continue;
    }
    if (c.length < 8) continue;
    const name = head;
    const [cost, small, medium, critical, range, weight, type, special = ''] = c.slice(1);
    // Ammunition: "Arrows (20)", "Bolts, crossbow (10)", "Bullets, sling (10)".
    const ammo = /^(Arrows|Bolts|Bullets|Darts)\b.*\((\d+)\)$/.exec(name);
    if (ammo) {
      const id = `gear.${AMMO[ammo[1].toLowerCase()]}`;
      if (!gear.some((g) => g.id === id)) {
        const bundle = Number(ammo[2]);
        gear.push({
          id,
          type: 'gear',
          fields: {
            category: 'ammunition',
            cost: gp(cost) / bundle,
            weight: lbs(weight) / bundle,
            bundle,
            ammunition: AMMO[ammo[1].toLowerCase()],
          },
        });
        texts[`${id}.name`] = {
          arrows: 'Arrows',
          bolts: 'Crossbow bolts',
          bullets: 'Sling bullets',
          'blowgun-darts': 'Blowgun darts',
        }[AMMO[ammo[1].toLowerCase()]];
      }
      continue;
    }
    // Shields and spiked armor used as weapons come with their armor (below); the net, which
    // deals no damage, is gear (below).
    if (cost === 'special' || medium === '—') continue;
    // A weapon sold by the handful ("Shuriken (5)"): one, its cost and weight divided.
    const per = /^(.+?)\s*\((\d+)\)$/.exec(name);
    const unit = per ? Number(per[2]) : 1;
    const id = `weapons.${slug(per ? per[1] : name)}`;
    const crit = /^(?:(\d+)–20\/)?×(\d)/.exec(critical);
    const tags = [category, use === 'ranged' ? 'ranged' : 'melee'];
    if (use === 'light' || use === 'unarmed') tags.push('light');
    if (use === 'two-handed') tags.push('two-handed');
    if (use !== 'ranged' && range !== '—') tags.push('thrown');
    for (const p of special.split(',').map((s) => s.trim().replace(/\s+/g, '')))
      if (p && p !== '—') tags.push(p === 'tri' || p === 'trip' ? 'trip' : p);
    // Weapon Finesse's weapons: light ones, and these.
    if (
      [
        'weapons.rapier',
        'weapons.whip',
        'weapons.chain-spiked',
        'weapons.curve-blade-elven',
      ].includes(id)
    )
      tags.push('finesse');
    const fields = {
      category,
      use,
      damageSmall: dice(small),
      damageMedium: dice(medium),
      threat: crit?.[1] ? Number(crit[1]) : 20,
      multiplier: Number(crit?.[2] ?? 2),
      range: range === '—' ? 0 : Number(range.replace(/\D/g, '')),
      damageType: type,
      weight: (lbs(weight) ?? 0) / unit,
      cost: (gp(cost) ?? 0) / unit,
    };
    const ammunition =
      {
        'weapons.blowgun': 'blowgun-darts',
        'weapons.sling': 'bullets',
        'weapons.sling-staff-halfling': 'bullets',
      }[id] ??
      (/bow\b|bow,/.test(name) && !/cross/i.test(name)
        ? 'arrows'
        : name.startsWith('Crossbow')
          ? 'bolts'
          : undefined);
    if (ammunition) fields.ammunition = ammunition;
    weapons.push({ id, type: 'weapon', tags: [...new Set(tags)], fields });
    texts[`${id}.name`] = (per ? per[1] : name).replace(/\s+/g, ' ');
  }
}
// What Table 6–5 lists without a price of its own. A shield bash, a spiked shield and spiked
// armor are weapons the armor (or its spikes) gives: a standard copy of the shield, or of the
// spikes, usable while one of the armor it goes with is worn (`withArmor`). The net deals no
// damage: gear, its attack the player's.
const SHIELDS_LIGHT = ['armor.shield-light-wooden', 'armor.shield-light-steel'];
const SHIELDS_HEAVY = ['armor.shield-heavy-wooden', 'armor.shield-heavy-steel'];
const BODY_ARMOR = () =>
  armor.filter((a) => ['light', 'medium', 'heavy'].includes(a.fields.category)).map((a) => a.id);
const ARMOR_WEAPONS = [
  [
    'Shield bash, light',
    'shield-light',
    'light',
    '1d2',
    '1d3',
    'B',
    SHIELDS_LIGHT,
    'A bash with a light shield, as an off-hand light weapon (martial, bludgeoning). The shield loses its AC bonus until your next turn.',
  ],
  [
    'Shield bash, heavy',
    'shield-heavy',
    'one-handed',
    '1d3',
    '1d4',
    'B',
    SHIELDS_HEAVY,
    'A bash with a heavy shield, as an off-hand one-handed weapon (martial, bludgeoning). The shield loses its AC bonus until your next turn.',
  ],
  [
    'Spiked shield, light',
    'spiked-shield-light',
    'light',
    '1d3',
    '1d4',
    'P',
    SHIELDS_LIGHT,
    'A bash with a spiked light shield (martial, piercing), as a light shield bash.',
  ],
  [
    'Spiked shield, heavy',
    'spiked-shield-heavy',
    'one-handed',
    '1d4',
    '1d6',
    'P',
    SHIELDS_HEAVY,
    'A bash with a spiked heavy shield (martial, piercing), as a heavy shield bash.',
  ],
  [
    'Spiked armor',
    'spiked-armor',
    'light',
    '1d4',
    '1d6',
    'P',
    null,
    'The spikes of a suit of armor: extra piercing damage on a successful grapple, or a light off-hand melee attack (martial).',
  ],
];
const armor = [];
{
  const start = equipment.findIndex((l) => l.startsWith('_Table 6-6'));
  const end = equipment.findIndex((l, i) => i > start && l.startsWith('1 Weight figures'));
  let category = 'light';
  for (const l of equipment.slice(start, end)) {
    if (!l.startsWith('|') || /^\|\s*-/.test(l)) continue;
    const c = cells(l);
    const head = c[0].replace(/[*_]/g, '').trim();
    if (c[0].startsWith('_')) {
      category = /Light/.test(head)
        ? 'light'
        : /Medium/.test(head)
          ? 'medium'
          : /Heavy/.test(head)
            ? 'heavy'
            : /Shields/.test(head)
              ? 'shield'
              : 'extra';
      continue;
    }
    if (head === 'Armor' || category === 'extra') continue;
    const [cost, bonus, maxDex, penalty, failure, , , weight] = c.slice(1);
    const id = `armor.${slug(head)}`;
    const tower = id === 'armor.shield-tower';
    const fields = {
      category: tower ? 'tower' : category,
      bonus: Number(bonus.replace(/[^\d]/g, '')),
      maxDex: maxDex === '—' ? 99 : Number(maxDex.replace(/[^\d]/g, '')),
      checkPenalty: Number(penalty.replace(/[^\d]/g, '') || 0),
      spellFailure: Number(failure.replace(/[^\d]/g, '') || 0),
      weight: lbs(weight) ?? 0,
      cost: gp(cost) ?? 0,
    };
    const tags = [fields.category];
    // Metal armor and shields (a druid wears none: padded, leather, hide, wood).
    if (!/Padded|Leather|Hide|wooden|tower/i.test(head)) tags.push('metal');
    armor.push({ id, type: 'armor', tags, fields });
    texts[`${id}.name`] = head;
  }
}
{
  // Table 6–9: two tables side by side on a page, a heading row for each kind, "_Lock_" for
  // the rows below it ("Lock, simple").
  const start = equipment.findIndex((l) => l.startsWith('_Table 6-9'));
  const end = equipment.findIndex((l, i) => i > start && l.startsWith('— No weight'));
  const KINDS = {
    'Adventuring Gear': 'adventuring-gear',
    'Special Substances and Items': 'substance',
    'Tools and Skill Kits': 'tool',
    Clothing: 'clothing',
  };
  // The right-hand column starts with the rest of the clothing (Explorer's outfit…), whose
  // heading is at the foot of the left-hand one.
  const state = [
    { kind: 'adventuring-gear', group: '' },
    { kind: 'clothing', group: '' },
  ];
  for (const l of equipment.slice(start, end)) {
    if (!l.startsWith('|') || /^\|\s*-/.test(l)) continue;
    const c = cells(l);
    for (let k = 0; k * 3 < c.length; k++) {
      const [rawName = '', cost = '', weight = ''] = c.slice(k * 3, k * 3 + 3);
      const s = state[Math.min(k, 1)];
      const heading = /\*\*_(.+?)_\*\*/.exec(rawName.replace(/\*\*_\s*\*\*_/g, ''));
      if (heading || /\*\*_Adven_\*\*/.test(rawName)) {
        const h = /Adven/.test(rawName) ? 'Adventuring Gear' : heading[1].trim();
        s.kind = KINDS[h] ?? '';
        s.group = '';
        continue;
      }
      const name = rawName.replace(/[*]/g, '').trim();
      if (!name || name === 'Item' || !s.kind) continue;
      if (/^_.+_$/.test(name)) {
        s.group = name.replace(/_/g, '');
        continue;
      }
      const price = gp(cost.replace(/\s+/g, ''));
      if (price === undefined) continue;
      // A group's rows are its grades ("_Lock_": Simple, Average…); any other row ends it.
      if (!['Simple', 'Average', 'Good', 'Superior'].includes(name)) s.group = '';
      const full = s.group ? `${s.group}, ${name.toLowerCase()}` : name;
      const id = `gear.${slug(full)}`;
      if (gear.some((g) => g.id === id)) continue;
      gear.push({
        id,
        type: 'gear',
        fields: { category: s.kind, cost: price, weight: lbs(weight) ?? 0 },
      });
      texts[`${id}.name`] = full;
    }
  }
}

for (const [name, key, use, small, medium, type, worn, text] of ARMOR_WEAPONS) {
  const id = `weapons.${key}`;
  weapons.push({
    id,
    type: 'weapon',
    tags: ['martial', 'melee', ...(use === 'light' ? ['light'] : [])],
    fields: {
      category: 'martial',
      use,
      damageSmall: small,
      damageMedium: medium,
      damageType: type,
      withArmor: worn ?? BODY_ARMOR(),
    },
  });
  texts[`${id}.name`] = name;
  texts[`${id}.description`] = text;
}
// A light or heavy shield gives its bash.
for (const a of armor) {
  const bash = SHIELDS_LIGHT.includes(a.id)
    ? 'weapons.shield-light'
    : SHIELDS_HEAVY.includes(a.id)
      ? 'weapons.shield-heavy'
      : undefined;
  if (bash) a.standardCopies = [{ type: 'weapon', where: `item.id == @${bash}` }];
}
// Table 6–6's extras, and the goods the side-by-side tables of 6–9 scramble (food and drink,
// mounts and their gear, transport; services and lodging left out, barding priced from its
// armor): data from the book. Mounts and vehicles weigh nothing carried.
const GOODS = [
  // [name, cost (gp), weight (lb.), category, description, standard copies]
  [
    'Armor spikes',
    50,
    10,
    'extra',
    'Spikes added to a suit of armor: they deal piercing damage on a successful grapple, or as a light off-hand weapon (spiked armor).',
    ['weapons.spiked-armor'],
  ],
  [
    'Shield spikes',
    10,
    5,
    'extra',
    "Spikes on a light or heavy shield (never a buckler or a tower shield): its bash is a spiked shield's, a martial piercing weapon.",
    ['weapons.spiked-shield-light', 'weapons.spiked-shield-heavy'],
  ],
  [
    'Gauntlet, locked',
    8,
    5,
    'extra',
    "An armored gauntlet a weapon is attached to: +10 to CMD against being disarmed. The hand can't cast spells or use skills while it is locked.",
  ],
  [
    'Net',
    20,
    6,
    'adventuring-gear',
    'An exotic weapon: a ranged touch attack, 10 ft. at most, that entangles the target (−2 to attack, −4 Dex, half speed; DC 20 Escape Artist or DC 25 Strength to escape; 5 hit points).',
  ],
  [
    'Holly and mistletoe',
    0,
    0,
    'tool',
    'Druids commonly use these plants as divine focuses when casting spells.',
  ],
  ['Ale, gallon', 0.2, 8, 'food'],
  ['Ale, mug', 0.04, 1, 'food'],
  ['Banquet (per person)', 10, 0, 'food'],
  ['Bread, loaf of', 0.02, 0.5, 'food'],
  ['Cheese, hunk of', 0.1, 0.5, 'food'],
  ['Meat, chunk of', 0.3, 0.5, 'food'],
  ['Wine, common (pitcher)', 0.2, 6, 'food'],
  ['Wine, fine (bottle)', 10, 1.5, 'food'],
  ['Bit and bridle', 2, 1, 'mount-gear'],
  ['Feed (per day)', 0.05, 10, 'mount-gear'],
  ['Saddle, military', 20, 30, 'mount-gear'],
  ['Saddle, pack', 5, 15, 'mount-gear'],
  ['Saddle, riding', 10, 25, 'mount-gear'],
  ['Saddle, exotic, military', 60, 40, 'mount-gear'],
  ['Saddle, exotic, pack', 15, 20, 'mount-gear'],
  ['Saddle, exotic, riding', 30, 30, 'mount-gear'],
  ['Saddlebags', 4, 8, 'mount-gear'],
  ['Dog, guard', 25, 0, 'mount'],
  ['Dog, riding', 150, 0, 'mount'],
  ['Donkey or mule', 8, 0, 'mount'],
  ['Horse, heavy', 200, 0, 'mount'],
  ['Horse, heavy (combat trained)', 300, 0, 'mount'],
  ['Horse, light', 75, 0, 'mount'],
  ['Horse, light (combat trained)', 110, 0, 'mount'],
  ['Pony', 30, 0, 'mount'],
  ['Pony (combat trained)', 45, 0, 'mount'],
  ['Carriage', 100, 0, 'transport'],
  ['Cart', 15, 0, 'transport'],
  ['Galley', 30000, 0, 'transport'],
  ['Keelboat', 3000, 0, 'transport'],
  ['Longship', 10000, 0, 'transport'],
  ['Rowboat', 50, 0, 'transport'],
  ['Oar', 2, 10, 'transport'],
  ['Sailing ship', 10000, 0, 'transport'],
  ['Sled', 20, 0, 'transport'],
  ['Wagon', 35, 0, 'transport'],
  ['Warship', 25000, 0, 'transport'],
];
// The splash weapons (chapter 6): what they are, their direct hit's dice.
const SPLASH = {
  'Acid (flask)': { splash: 'acid', splashDice: '1d6' },
  "Alchemist's fire (flask)": { splash: 'fire', splashDice: '1d6' },
  'Holy water (flask)': { splash: 'holy', splashDice: '2d4' },
};
for (const [name, cost, weight, category, text, copies] of GOODS) {
  const id = `gear.${slug(name)}`;
  if (gear.some((g) => g.id === id)) {
    report.push(`gear already read: ${name}`);
    continue;
  }
  const g = { id, type: 'gear', fields: { category, cost, weight } };
  if (copies) g.standardCopies = copies.map((w) => ({ type: 'weapon', where: `item.id == @${w}` }));
  gear.push(g);
  texts[`${id}.name`] = name;
  if (text) texts[`${id}.description`] = text;
}
for (const g of gear) Object.assign(g.fields, SPLASH[texts[`${g.id}.name`]] ?? {});

// Weapon and armor proficiency (chapter 3): all simple, all martial, the weapons listed; armor by
// category, shields, tower shields. Races (chapter 2): their familiar weapons, and their own
// exotic ones as martial weapons.
const W = (list) => list.map((n) => `weapons.${slug(n)}`);
const PROFICIENCY = {
  Barbarian: { simple: 1, martial: 1, light: 1, medium: 1, shield: 1 },
  Bard: {
    simple: 1,
    light: 1,
    shield: 1,
    weapons: W(['Longsword', 'Rapier', 'Sap', 'Sword, short', 'Shortbow', 'Whip']),
  },
  Cleric: { simple: 1, light: 1, medium: 1, shield: 1 },
  Druid: {
    light: 1,
    medium: 1,
    shield: 1,
    weapons: W([
      'Club',
      'Dagger',
      'Dart',
      'Quarterstaff',
      'Scimitar',
      'Scythe',
      'Sickle',
      'Shortspear',
      'Sling',
      'Spear',
    ]),
  },
  Fighter: { simple: 1, martial: 1, light: 1, medium: 1, heavy: 1, shield: 1, tower: 1 },
  Monk: {
    weapons: W([
      'Club',
      'Crossbow, light',
      'Crossbow, heavy',
      'Dagger',
      'Handaxe',
      'Javelin',
      'Kama',
      'Nunchaku',
      'Quarterstaff',
      'Sai',
      'Shortspear',
      'Sword, short',
      'Shuriken',
      'Siangham',
      'Sling',
      'Spear',
    ]),
  },
  Paladin: { simple: 1, martial: 1, light: 1, medium: 1, heavy: 1, shield: 1 },
  Ranger: { simple: 1, martial: 1, light: 1, medium: 1, shield: 1 },
  Rogue: {
    simple: 1,
    light: 1,
    weapons: W(['Crossbow, hand', 'Rapier', 'Sap', 'Shortbow', 'Sword, short']),
  },
  Sorcerer: { simple: 1 },
  Wizard: { weapons: W(['Club', 'Dagger', 'Crossbow, heavy', 'Crossbow, light', 'Quarterstaff']) },
};
const FAMILIAR = {
  Dwarf: [W(['Battleaxe', 'Pick, heavy', 'Warhammer']), W(['Waraxe, dwarven', 'Urgrosh, dwarven'])],
  Elf: [
    W(['Longbow', 'Longbow, composite', 'Longsword', 'Rapier', 'Shortbow', 'Shortbow, composite']),
    W(['Curve blade, elven']),
  ],
  Gnome: [[], W(['Hammer, gnome hooked'])],
  'Half-orc': [W(['Falchion', 'Greataxe']), W(['Axe, orc double'])],
  Halfling: [W(['Sling']), W(['Sling staff, halfling'])],
};
const known = new Set(weapons.map((w) => w.id));
const grant = (id) => {
  if (!known.has(id)) report.push(`no weapon ${id}`);
  return { target: 'proficiencies.weapons', op: 'grant', value: { item: id } };
};
for (const c of classes) {
  const p = PROFICIENCY[texts[`${c.id}.name`]];
  for (const k of ['simple', 'martial', 'light', 'medium', 'heavy', 'shield', 'tower'])
    if (p[k]) c.effects.push({ target: `proficiency.${k}`, op: 'set', value: true });
  for (const w of p.weapons ?? []) c.effects.push(grant(w));
}
for (const r of races) {
  const f = FAMILIAR[texts[`${r.id}.name`]];
  if (!f) continue;
  for (const w of f[0]) r.effects.push(grant(w));
  for (const w of f[1]) r.effects.push({ ...grant(w), when: 'proficiency.martial' });
}
// Dwarves: slow and steady, their speed never reduced by armor or load.
races
  .find((r) => r.id === 'races.dwarf')
  .effects.push({ target: 'speed.steady', op: 'set', value: true });

// Starting kits (not in the SRD, which gives gold only): what a class's lowest starting wealth
// always buys, weapons and armor worn, the rest of the gold kept; and a free outfit (chapter 6:
// "an outfit worth 10 gp or less"). [weapons and armor], [[gear, quantity]], outfit.
const KITS = {
  Barbarian: [['weapons.greataxe', 'armor.leather'], []],
  Bard: [['weapons.rapier', 'armor.leather'], []],
  Cleric: [
    ['weapons.mace-heavy', 'armor.leather', 'armor.shield-light-wooden'],
    [
      ['gear.holy-symbol-wooden', 1],
      ['gear.backpack-empty', 1],
    ],
  ],
  Druid: [['weapons.quarterstaff', 'weapons.sling', 'armor.leather'], [['gear.bullets', 10]]],
  Fighter: [
    ['weapons.longsword', 'armor.hide', 'armor.shield-heavy-wooden'],
    [['gear.backpack-empty', 1]],
  ],
  Monk: [
    ['weapons.quarterstaff', 'weapons.sling'],
    [
      ['gear.bullets', 10],
      ['gear.backpack-empty', 1],
    ],
    'gear.monk-s-outfit',
  ],
  Paladin: [['weapons.longsword', 'armor.hide', 'armor.shield-heavy-wooden'], []],
  Ranger: [['weapons.shortbow', 'weapons.dagger', 'armor.leather'], [['gear.arrows', 20]]],
  Rogue: [['weapons.rapier', 'weapons.dagger', 'armor.leather'], [['gear.backpack-empty', 1]]],
  Sorcerer: [
    ['weapons.quarterstaff', 'weapons.dagger'],
    [
      ['gear.spell-component-pouch', 1],
      ['gear.backpack-empty', 1],
    ],
  ],
  Wizard: [
    ['weapons.quarterstaff', 'weapons.dagger'],
    [
      ['gear.spell-component-pouch', 1],
      ['gear.backpack-empty', 1],
    ],
  ],
};
const items = new Map([...weapons, ...armor, ...gear].map((it) => [it.id, it]));
for (const c of classes) {
  const [worn, packed, outfit = 'gear.explorer-s-outfit'] = KITS[texts[`${c.id}.name`]];
  for (const id of [...worn, ...packed.map(([g]) => g), outfit])
    if (!items.has(id)) report.push(`${c.id}: no item ${id}`);
  const cost =
    worn.reduce((s, id) => s + (items.get(id)?.fields.cost ?? 0), 0) +
    packed.reduce((s, [id, n]) => s + (items.get(id)?.fields.cost ?? 0) * n, 0);
  const lowest = Number(c.fields.wealth.split('d')[0]) * 10;
  if (cost > lowest) report.push(`${c.id}: kit ${cost} gp above the lowest wealth ${lowest} gp`);
  Object.assign(c.fields, {
    kit: worn,
    kitGear: packed.map(([id]) => id),
    kitGearQuantity: packed.map(([, n]) => n),
    outfit,
  });
}

// --- Feats (chapter 5) -------------------------------------------------------------------------
// Table 5–1: each feat's name (a * marks a combat feat), prerequisites and benefit. The
// prerequisites become data the feat choices check (eligible): ability minimums, base attack
// bonus, fighter, character and caster level, skill ranks, the feats it needs (all, or one of),
// a proficiency, a class feature. The benefit is the feat's description; the effects the sheet
// computes are written below (FEAT_EFFECTS), the rest stays text.
const featLines = readFileSync(`${SRD}/06_5_Feats.md`, 'utf8').replace(/\r\n/g, '\n').split('\n');
const FEAT_NAME_FIX = {
  Extra_Ki_: 'Extra Ki',
  IntimidatingProwess: 'Intimidating Prowess',
  'Improved LightningReflexes': 'Improved Lightning Reflexes',
};
const featRows = [];
{
  const start = featLines.findIndex((l) => l.startsWith('_Table 5-1'));
  const end = featLines.findIndex((l, i) => i > start && l.startsWith('## **Acrobatic**'));
  let category = 'general';
  for (const l of featLines.slice(start, end)) {
    if (!l.startsWith('|') || /^\|\s*-/.test(l)) continue;
    const c = l
      .split('|')
      .slice(1, -1)
      .map((x) => x.replace(/<\/?sup>/g, '').trim());
    if (/Item Creation Feats/.test(c[0])) category = 'item-creation';
    if (/Metamagic Feats/.test(c[0])) category = 'metamagic';
    if (!c[0] || c[0].startsWith('**')) continue;
    // Two rows merged into one ("Selective Channeling<br>Self-Sufficient").
    const names = c[0]
      .split('<br>')
      .map((s) => s.trim())
      .filter(Boolean);
    const prereqs = (c[1] ?? '').split('<br>').map((s) => s.trim());
    if (names[0] === 'Selective Channeling' && names.length === 2) {
      featRows.push({ name: names[0], prereq: prereqs[0], benefit: '', category });
      featRows.push({ name: names[1], prereq: prereqs[1], benefit: '', category });
      continue;
    }
    featRows.push({
      name: c[0].replace(/<br>/g, ' '),
      prereq: (c[1] ?? '').replace(/<br>/g, ' '),
      benefit: (c[2] ?? '').replace(/<br>/g, ' '),
      category,
    });
  }
}
for (const r of featRows) {
  r.combat = /\*/.test(r.name);
  r.name = r.name.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  r.name = FEAT_NAME_FIX[r.name] ?? r.name;
  r.prereq = r.prereq
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/,(?=\S)/g, ', ')
    .replace(/([a-z])(class feature)/g, '$1 $2')
    .replace(/Abilityto/g, 'Ability to')
    .replace(/^— \+2$/, '—')
    .trim();
  r.benefit = r.benefit
    .replace(/\s+/g, ' ')
    .replace(/^— \+2$/, '')
    .trim();
}
// The benefits the table lost (merged rows): from the descriptions.
const FEAT_BENEFIT_FIX = {
  Persuasive: '+2 bonus on Diplomacy and Intimidate checks',
  'Selective Channeling': 'Choose whom to affect with channel energy',
  'Self-Sufficient': '+2 bonus on Heal and Survival checks',
};
for (const r of featRows) if (FEAT_BENEFIT_FIX[r.name]) r.benefit = FEAT_BENEFIT_FIX[r.name];
const CRITICAL = [
  'Bleeding Critical',
  'Blinding Critical',
  'Critical Mastery',
  'Deafening Critical',
  'Exhausting Critical',
  'Sickening Critical',
  'Staggering Critical',
  'Stunning Critical',
  'Tiring Critical',
];
// Feats taken again for another weapon, skill, school, or more uses.
const REPEATABLE = [
  'Exotic Weapon Proficiency',
  'Martial Weapon Proficiency',
  'Weapon Focus',
  'Greater Weapon Focus',
  'Weapon Specialization',
  'Greater Weapon Specialization',
  'Improved Critical',
  'Skill Focus',
  'Spell Focus',
  'Greater Spell Focus',
  'Rapid Reload',
  'Extra Channel',
  'Extra Ki',
  'Extra Lay On Hands',
  'Extra Mercy',
  'Extra Performance',
  'Extra Rage',
  'Spell Mastery',
];
const featId = (name) => `feats.${slug(name)}`;
const featNames = featRows.map((r) => r.name).toSorted((a, b) => b.length - a.length);
const PROFICIENCY_FEATS = {
  'Armor Proficiency, Light': 'light',
  'Armor Proficiency, Medium': 'medium',
  'Shield Proficiency': 'shield',
};
const FEATURES = [
  [/Channel positive energy/i, 'channel-positive'],
  [/Channel negative energy/i, 'channel-negative'],
  [/Channel energy/i, 'channel'],
  [/Ki pool/i, 'ki'],
  [/Lay on hands/i, 'lay-on-hands'],
  [/Mercy class/i, 'mercy'],
  [/Bardic performance/i, 'performance'],
  [/Rage class/i, 'rage'],
  [/wild shape/i, 'wild-shape'],
  [/familiar/i, 'familiar'],
  [/cast arcane spells/i, 'arcane'],
  [/1st-level Wizard/i, 'wizard'],
];
const feats = featRows.map((r) => {
  const id = featId(r.name);
  const f = {
    category: CRITICAL.includes(r.name) ? 'critical' : r.combat ? 'combat' : r.category,
  };
  let rest = ` ${r.prereq} `;
  for (const [, ab, n] of rest.matchAll(/\b(Str|Dex|Con|Int|Wis|Cha) (\d+)/g))
    f[`min${ab}`] = Number(n);
  rest = rest.replace(/\b(Str|Dex|Con|Int|Wis|Cha) \d+/g, '');
  const take = (re, key, map = Number) => {
    const m = re.exec(rest);
    if (m) {
      f[key] = map(m[1]);
      rest = rest.replace(re, '');
    }
  };
  take(/base attack bonus \+(\d+)/i, 'minBab');
  take(/(\d+)(?:st|nd|rd|th)-level fighter/i, 'fighterLevel');
  take(/caster level (\d+)(?:st|nd|rd|th)/i, 'casterLevel');
  take(/Character level (\d+)(?:st|nd|rd|th)/i, 'characterLevel');
  if (/(\d+) ranks in any Craft or Profession/.test(rest)) {
    f.skill = 'craft';
    f.skillRanks = 5;
    rest = rest.replace(/\d+ ranks in any Craft or Profession skill/, '');
  }
  if (/Ride (\d+) rank/.test(rest)) {
    f.skill = 'ride';
    f.skillRanks = 1;
    rest = rest.replace(/Ride \d+ rank/, '');
  }
  if (/Any two critical feats/i.test(rest)) {
    f.criticalFeats = 2;
    rest = rest.replace(/Any two critical feats/i, '');
  }
  for (const [re, key] of FEATURES)
    if (re.test(rest)) {
      f.feature = key;
      rest = rest
        .replace(re, '')
        .replace(/class feature|\bfeature\b|see feat|Ability to acquire a|Ability to/gi, '');
      break;
    }
  const requires = [];
  const anyOf = / or /.test(rest);
  for (const n of featNames) {
    if (n === r.name) continue;
    const re = new RegExp(
      `\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*')}(?: \\(\\w+\\))?`,
    );
    if (re.test(rest)) {
      if (PROFICIENCY_FEATS[n]) f.requiresProficiency = PROFICIENCY_FEATS[n];
      else requires.push(featId(n));
      rest = rest.replace(re, '');
    }
  }
  if (requires.length) f[anyOf ? 'requiresAny' : 'requires'] = requires;
  rest = rest.replace(
    /Proficiency with weapon|Weapon proficiency \(crossbow\)|Ability to|\bor\b|[—,.\s]/gi,
    '',
  );
  if (rest) report.push(`${r.name}: prerequisite left "${rest}"`);
  if (REPEATABLE.includes(r.name)) f.repeatable = true;
  // A proficiency feat is no use to one already proficient.
  const grants = {
    'Armor Proficiency, Light': 'light',
    'Armor Proficiency, Medium': 'medium',
    'Armor Proficiency, Heavy': 'heavy',
    'Shield Proficiency': 'shield',
    'Tower Shield Proficiency': 'tower',
    'Simple Weapon Proficiency': 'simple',
  }[r.name];
  if (grants) f.grantsProficiency = grants;
  texts[`${id}.name`] = r.name;
  texts[`${id}.description`] = [
    r.benefit && `${r.benefit}.`,
    r.prereq && r.prereq !== '—' && `Prerequisites: ${r.prereq}.`,
  ]
    .filter(Boolean)
    .join(' ');
  const tags = [f.category];
  return { id, type: 'feat', tags, fields: f, effects: [] };
});

// What the sheet computes of each feat (the rest is its description). Skill pairs: +2 each, +4
// with 10 ranks in that skill.
const pair = (a, b) =>
  [a, b].map((s) => ({
    target: `skills.${s}.bonus`,
    op: 'add',
    value: `skills.${s}.ranks >= 10 ? 4 : 2`,
  }));
const FEAT_EFFECTS = {
  acrobatic: pair('acrobatics', 'fly'),
  alertness: pair('perception', 'senseMotive'),
  'animal-affinity': pair('handleAnimal', 'ride'),
  athletic: pair('climb', 'swim'),
  deceitful: pair('bluff', 'disguise'),
  'deft-hands': pair('disableDevice', 'sleightOfHand'),
  'magical-aptitude': pair('spellcraft', 'useMagicDevice'),
  persuasive: pair('diplomacy', 'intimidate'),
  'self-sufficient': pair('heal', 'survival'),
  stealthy: pair('escapeArtist', 'stealth'),
  'great-fortitude': [{ target: 'saves.fort.total', op: 'add', value: 2 }],
  'iron-will': [{ target: 'saves.will.total', op: 'add', value: 2 }],
  'lightning-reflexes': [{ target: 'saves.ref.total', op: 'add', value: 2 }],
  'improved-initiative': [{ target: 'initiative.total', op: 'add', value: 4 }],
  toughness: [{ target: 'hp.max', op: 'add', value: 'max(3, level.total)' }],
  dodge: [{ target: 'ac.dodge', op: 'add', value: 1 }],
  fleet: [
    {
      target: 'speed.land',
      op: 'add',
      value: 5,
      when: "armor.weight != 'heavy' && armor.weight != 'medium' && carrying.load == 'light'",
    },
  ],
  'intimidating-prowess': [
    { target: 'skills.intimidate.bonus', op: 'add', value: 'max(0, abilities.str.mod)' },
  ],
  'armor-proficiency-light': [{ target: 'proficiency.light', op: 'set', value: true }],
  'armor-proficiency-medium': [{ target: 'proficiency.medium', op: 'set', value: true }],
  'armor-proficiency-heavy': [{ target: 'proficiency.heavy', op: 'set', value: true }],
  'shield-proficiency': [{ target: 'proficiency.shield', op: 'set', value: true }],
  'tower-shield-proficiency': [{ target: 'proficiency.tower', op: 'set', value: true }],
  'simple-weapon-proficiency': [{ target: 'proficiency.simple', op: 'set', value: true }],
  'arcane-armor-training': [{ target: 'armor.spellFailure', op: 'add', value: -10 }],
  'arcane-armor-mastery': [{ target: 'armor.spellFailure', op: 'add', value: -20 }],
  'shield-focus': [{ target: 'ac.shield', op: 'add', value: 1, when: 'ac.shield > 0' }],
  'greater-shield-focus': [{ target: 'ac.shield', op: 'add', value: 1, when: 'ac.shield > 0' }],
  'two-weapon-defense': [{ target: 'ac.shield', op: 'add', value: 1, when: 'combat.offHand' }],
  'combat-reflexes': [
    { target: 'combat.attacksOfOpportunity', op: 'add', value: 'max(0, abilities.dex.mod)' },
  ],
  'defensive-combat-training': [
    { target: 'cmd.total', op: 'add', value: 'level.total - combat.bab' },
  ],
  'agile-maneuvers': [
    { target: 'cmb.total', op: 'add', value: 'max(0, abilities.dex.mod - abilities.str.mod)' },
  ],
};
for (const [m, improved, greater] of [
  ['bullRush', 'improved-bull-rush', 'greater-bull-rush'],
  ['disarm', 'improved-disarm', 'greater-disarm'],
  ['grapple', 'improved-grapple', 'greater-grapple'],
  ['overrun', 'improved-overrun', 'greater-overrun'],
  ['sunder', 'improved-sunder', 'greater-sunder'],
  ['trip', 'improved-trip', 'greater-trip'],
]) {
  FEAT_EFFECTS[improved] = [
    { target: `cmb.${m}`, op: 'add', value: 2 },
    { target: `cmd.${m}`, op: 'add', value: 2 },
  ];
  FEAT_EFFECTS[greater] = [
    { target: `cmb.${m}`, op: 'add', value: 2 },
    { target: `cmd.${m}`, op: 'add', value: 2 },
  ];
}
// The feats read by the weapon attack and the defensive options (equipment.yaml, combat.yaml).
const FLAGS = {
  'power-attack': 'powerAttack',
  'deadly-aim': 'deadlyAim',
  'combat-expertise': 'combatExpertise',
  'point-blank-shot': 'pointBlank',
  'precise-shot': 'preciseShot',
  'rapid-shot': 'rapidShot',
  'weapon-finesse': 'weaponFinesse',
  'two-weapon-fighting': 'twoWeapon',
  'double-slice': 'doubleSlice',
  'improved-unarmed-strike': 'unarmed',
  'critical-focus': 'criticalFocus',
  'vital-strike': 'vitalStrike',
  'stunning-fist': 'stunningFist',
  'improved-vital-strike': 'vitalStrike',
  'greater-vital-strike': 'vitalStrike',
};
// A sub-choice: the weapon (proficiency feats, focus, specialization, critical), the skill, the
// school. Each feat's eligible weapons (a creature's natural attacks too); the attack reads the
// picks (picksOf).
const PROFICIENT =
  "item.id in proficiencies.weapons || (item.category == 'simple' && proficiency.simple) || (item.category == 'martial' && proficiency.martial) || item.category == 'natural'";
const WEAPON_CHOICE = {
  'exotic-weapon-proficiency': `item.category == 'exotic' && !(item.id in proficiencies.weapons)`,
  'martial-weapon-proficiency': `item.category == 'martial' && !proficiency.martial && !(item.id in proficiencies.weapons)`,
  'weapon-focus': PROFICIENT,
  'improved-critical': PROFICIENT,
  'greater-weapon-focus': "item.id in picksOf('feats.weapon-focus', 'weapon')",
  'weapon-specialization': "item.id in picksOf('feats.weapon-focus', 'weapon')",
  'greater-weapon-specialization':
    "item.id in picksOf('feats.weapon-specialization', 'weapon') && item.id in picksOf('feats.greater-weapon-focus', 'weapon')",
  'rapid-reload': "item.ammunition == 'bolts'",
};
const SCHOOLS = [
  'abjuration',
  'conjuration',
  'divination',
  'enchantment',
  'evocation',
  'illusion',
  'necromancy',
  'transmutation',
];
for (const f of feats) {
  const key = f.id.slice('feats.'.length);
  f.effects.push(...(FEAT_EFFECTS[key] ?? []));
  if (FLAGS[key]) f.effects.push({ target: `feat.${FLAGS[key]}`, op: 'add', value: 1 });
  if (WEAPON_CHOICE[key]) {
    const grants = key.endsWith('proficiency');
    f.choices = [
      {
        id: 'weapon',
        from: { type: 'weapon', where: 'item.id != @weapons.unarmed-strike' },
        // Not one this feat already has, but its own pick.
        eligible: `(${WEAPON_CHOICE[key]}) && (!(item.id in picksOf('${f.id}', 'weapon')) || item.id in choice.picks)`,
        // A weapon carried and wielded first.
        recommend: '(filterList(options, x in combat.wielded) + options)[0]',
        ...(grants
          ? {
              effects: [
                { target: 'proficiencies.weapons', op: 'grant', value: { formula: 'pick.id' } },
              ],
            }
          : {}),
      },
    ];
    texts[`${f.id}.choices.weapon.prompt`] = 'Which weapon?';
  }
  if (key === 'skill-focus') {
    f.choices = [
      {
        id: 'skill',
        // The skill with the most ranks (option IDs are the skills' in kebab case).
        recommend: `sortList(options, -[${skills.map((s) => `skills.${s.key}.ranks`).join(', ')}][indexOf([${skills.map((s) => `'${slug(s.name)}'`).join(', ')}], x)])[0]`,
        from: {
          options: skills.map((s) => ({
            id: slug(s.name),
            effects: [
              {
                target: `skills.${s.key}.bonus`,
                op: 'add',
                value: `skills.${s.key}.ranks >= 10 ? 6 : 3`,
              },
            ],
          })),
        },
      },
    ];
    texts[`${f.id}.choices.skill.prompt`] = 'Which skill?';
    for (const s of skills) texts[`${f.id}.choices.skill.options.${slug(s.name)}.name`] = s.name;
  }
  if (key === 'spell-focus' || key === 'greater-spell-focus') {
    f.choices = [{ id: 'school', recommend: 'options[0]', from: { values: SCHOOLS } }];
    texts[`${f.id}.choices.school.prompt`] = 'Which school of magic?';
    for (const s of SCHOOLS)
      texts[`${f.id}.choices.school.options.${s}.name`] = s[0].toUpperCase() + s.slice(1);
  }
  if (!f.effects.length) delete f.effects;
}
for (const id of [
  ...Object.keys(FEAT_EFFECTS),
  ...Object.keys(FLAGS),
  ...Object.keys(WEAPON_CHOICE),
])
  if (!feats.some((f) => f.id === `feats.${id}`)) report.push(`no feat ${id}`);
// Half-elves' adaptability: Skill Focus as a bonus feat.
races.find((r) => r.id === 'races.half-elf').grants = [{ item: 'feats.skill-focus' }];

// Who may take a feat (the feat choices' eligible): its prerequisites (the data above) met, not
// held already unless it can be taken again; a pick stays eligible for its own choice.
const FEAT_ELIGIBLE = [
  'item.id in choice.picks || ((item.repeatable || !(item.id in feats.held))',
  ...ABILITIES.map((a) => `abilities.${a}.score >= item.min${a[0].toUpperCase() + a.slice(1)}`),
  'combat.bab >= item.minBab',
  'classes.fighterLevel >= item.fighterLevel',
  'level.total >= item.characterLevel',
  'casting.level >= item.casterLevel',
  'countList(item.requires, !(x in feats.held)) == 0',
  '(size(item.requiresAny) == 0 || countList(item.requiresAny, x in feats.held) > 0)',
  "(item.requiresProficiency == '' || (item.requiresProficiency == 'light' && proficiency.light) || (item.requiresProficiency == 'medium' && proficiency.medium) || (item.requiresProficiency == 'shield' && proficiency.shield))",
  "(item.grantsProficiency == '' || !((item.grantsProficiency == 'light' && proficiency.light) || (item.grantsProficiency == 'medium' && proficiency.medium) || (item.grantsProficiency == 'heavy' && proficiency.heavy) || (item.grantsProficiency == 'shield' && proficiency.shield) || (item.grantsProficiency == 'tower' && proficiency.tower) || (item.grantsProficiency == 'simple' && proficiency.simple)))",
  "(item.feature == '' || item.feature in classes.features)",
  "(item.skill == '' || fieldOf('skills.{skill}.ranks', item.skill) >= item.skillRanks)",
  "countCopies(copy.type == 'feat' && itemField(copy.item, 'category', '') == 'critical') >= item.criticalFeats)",
].join('\n  && ');

// The feats a recommended start takes first, by class; a class's fighter bonus feats too.
const FEAT_PRIORITY = {
  Barbarian: [
    'power-attack',
    'toughness',
    'cleave',
    'improved-initiative',
    'weapon-focus',
    'great-fortitude',
    'iron-will',
    'endurance',
    'diehard',
    'dodge',
    'great-cleave',
    'improved-critical',
  ],
  Bard: [
    'weapon-finesse',
    'dodge',
    'improved-initiative',
    'skill-focus',
    'toughness',
    'iron-will',
    'lightning-reflexes',
    'mobility',
    'persuasive',
    'deceitful',
  ],
  Cleric: [
    'toughness',
    'improved-initiative',
    'combat-casting',
    'iron-will',
    'great-fortitude',
    'lightning-reflexes',
    'dodge',
    'spell-focus',
    'weapon-focus',
  ],
  Druid: [
    'toughness',
    'improved-initiative',
    'combat-casting',
    'iron-will',
    'great-fortitude',
    'lightning-reflexes',
    'spell-focus',
    'dodge',
  ],
  Fighter: [
    'power-attack',
    'weapon-focus',
    'cleave',
    'toughness',
    'improved-initiative',
    'dodge',
    'weapon-specialization',
    'iron-will',
    'great-cleave',
    'improved-critical',
    'greater-weapon-focus',
    'critical-focus',
    'great-fortitude',
    'lightning-reflexes',
    'vital-strike',
  ],
  Monk: [
    'dodge',
    'improved-initiative',
    'weapon-finesse',
    'combat-reflexes',
    'toughness',
    'mobility',
    'iron-will',
    'great-fortitude',
  ],
  Paladin: [
    'power-attack',
    'toughness',
    'weapon-focus',
    'cleave',
    'improved-initiative',
    'iron-will',
    'great-fortitude',
    'dodge',
    'great-cleave',
  ],
  Ranger: [
    'point-blank-shot',
    'precise-shot',
    'rapid-shot',
    'weapon-focus',
    'deadly-aim',
    'improved-initiative',
    'toughness',
    'manyshot',
    'improved-precise-shot',
    'dodge',
  ],
  Rogue: [
    'weapon-finesse',
    'dodge',
    'improved-initiative',
    'toughness',
    'skill-focus',
    'mobility',
    'iron-will',
    'combat-expertise',
    'two-weapon-fighting',
  ],
  Sorcerer: [
    'improved-initiative',
    'toughness',
    'combat-casting',
    'iron-will',
    'spell-focus',
    'dodge',
    'great-fortitude',
    'lightning-reflexes',
    'spell-penetration',
  ],
  Wizard: [
    'improved-initiative',
    'toughness',
    'combat-casting',
    'iron-will',
    'spell-focus',
    'dodge',
    'great-fortitude',
    'lightning-reflexes',
    'spell-penetration',
  ],
};
for (const c of classes) {
  const list = FEAT_PRIORITY[texts[`${c.id}.name`]].map((k) => `feats.${k}`);
  for (const id of list) if (!feats.some((f) => f.id === id)) report.push(`${c.id}: no feat ${id}`);
  c.fields.featPriority = list;
}
// Fighters: a bonus combat feat at 1st level and every even level.
classes.find((c) => c.id === 'classes.fighter').choices = [
  {
    id: 'bonus-feat',
    slots: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
    when: 'self.level >= slot',
    addAs: 'copy',
    from: { type: 'feat', where: "item.category in ['combat', 'critical']" },
    eligible: FEAT_ELIGIBLE,
    // The class's priorities first, a feat not held yet before one taken again.
    recommend:
      '(filterList(item.featPriority, x in options && !(x in feats.held)) + filterList(options, !(x in feats.held)) + options)[0]',
  },
];
texts['classes.fighter.choices.bonus-feat.prompt'] = 'Fighter bonus feat (level {slot})';

// rules/feat-slots.yaml: one choice a feat the character level and race give (feats.total), the
// starting class's feats recommended first.
const featSlots = {
  choices: [
    {
      id: 'feat',
      slots: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      when: 'feats.gained >= slot',
      addAs: 'copy',
      from: { type: 'feat' },
      eligible: FEAT_ELIGIBLE,
      recommend:
        "(filterList(itemField(classes.starting, 'featPriority', []), x in options && !(x in feats.held)) + filterList(options, !(x in feats.held)) + options)[0]",
    },
  ],
};
texts['rules.choices.feat.prompt'] = 'Feat {slot}';
// --- Class features (chapter 3) ------------------------------------------------------------------
// Each class's features by level (the "Special" column of Tables 3–2 to 3–17, written here: the
// tables' columns are mixed in the Markdown), each a `feature` the class grants at its level,
// with its description from the class's text; the options its choices offer (rage powers, rogue
// talents and advanced talents, mercies, domains, bloodlines, arcane schools, weapon groups,
// favored enemies and terrains), read from the text. What the sheet computes of them is in
// rules/class-features.yaml and the effects below.
const classLines = readFileSync(`${SRD}/04_3_Classes.md`, 'utf8')
  .replace(/\r\n/g, '\n')
  .split('\n');
const headingAt = (re) => classLines.findIndex((l) => re.test(l));
const BOUNDS = {};
{
  const starts = [
    ['Barbarian', /^## \*\*Barbarian Class Skills/],
    ['Bard', /^## \*\*Bard\*\*/],
    ['Cleric', /^## \*\*Cleric\*\*/],
    ['Druid', /^# \*\*Druid\*\*/],
    ['Fighter', /^# \*\*Fighter\*\*/],
    ['Monk', /^# \*\*Monk Class Skills/],
    ['Paladin', /^# \*\*Paladin\*\*/],
    ['Ranger', /^# \*\*Ranger\*\*/],
    ['Rogue', /^# \*\*Rogue\*\*/],
    ['Sorcerer', /^# \*\*Sorcerer\*\*/],
    ['Wizard', /^# \*\*Wizard Class Features/],
  ].map(([n, re]) => [n, headingAt(re)]);
  starts.forEach(([n, s], i) => (BOUNDS[n] = [s, starts[i + 1]?.[1] ?? classLines.length]));
}
const clean = (l) =>
  l
    .replace(/<\/?(sup|br|mark)>/g, ' ')
    .replace(/[*_]/g, '')
    .replace(/\\/g, '')
    .replace(/\s+/g, ' ')
    .trim();
// A paragraph and what follows it, up to the next heading or bold paragraph.
const paragraphFrom = (i, end, stop = /^(\*\*|#|_[A-Z]|• _)/) => {
  const out = [
    clean(
      classLines[i]
        .replace(/^\*\*[^*]+\*\*\s*:?\s*/, '')
        .replace(/^_[^_]+_\s*:?\s*/, '')
        .replace(/^• _[^_]+_\s*:?\s*/, ''),
    ),
  ];
  for (let j = i + 1; j < end && out.join(' ').length < 1400; j++) {
    const l = classLines[j].trim();
    if (!l || /^Page \d+/.test(l) || l.startsWith('|')) continue;
    if (stop.test(l)) break;
    out.push(clean(l));
  }
  return out.join(' ').replace(/\s+/g, ' ').trim();
};
const describe = (cls, name, alias) => {
  const [s, e] = BOUNDS[cls];
  const want = (alias ?? name).toLowerCase();
  for (let i = s; i < e; i++) {
    // A bold paragraph ("**Rage (Ex)** :"), or an italic one (the bard's performances).
    const m =
      /^\*\*([^*]+)\*\*/.exec(classLines[i].trim()) ?? /^_([^_]+)_\s*:/.exec(classLines[i].trim());
    if (
      m &&
      clean(m[1])
        .toLowerCase()
        .replace(/\s*\((ex|su|sp)\)$/, '')
        .startsWith(want)
    )
      return paragraphFrom(i, e);
  }
  report.push(`${cls}: no description for ${name}`);
  return '';
};
// [name, level, alias in the text]
const CLASS_FEATURES = {
  Barbarian: [
    ['Fast Movement', 1],
    ['Rage', 1],
    ['Rage Powers', 2],
    ['Uncanny Dodge', 2],
    ['Trap Sense', 3],
    ['Improved Uncanny Dodge', 5],
    ['Damage Reduction', 7],
    ['Greater Rage', 11],
    ['Indomitable Will', 14],
    ['Tireless Rage', 17],
    ['Mighty Rage', 20],
  ],
  Bard: [
    ['Bardic Knowledge', 1],
    ['Bardic Performance', 1],
    ['Cantrips', 1],
    ['Countersong', 1],
    ['Distraction', 1],
    ['Fascinate', 1],
    ['Inspire Courage', 1],
    ['Versatile Performance', 2],
    ['Well-Versed', 2],
    ['Inspire Competence', 3],
    ['Lore Master', 5],
    ['Suggestion', 6],
    ['Dirge of Doom', 8],
    ['Inspire Greatness', 9],
    ['Jack-of-All-Trades', 10],
    ['Soothing Performance', 12],
    ['Frightening Tune', 14],
    ['Inspire Heroics', 15],
    ['Mass Suggestion', 18],
    ['Deadly Performance', 20],
  ],
  Cleric: [
    ['Aura', 1],
    ['Channel Energy', 1],
    ['Domains', 1],
    ['Orisons', 1],
    ['Spontaneous Casting', 1],
  ],
  Druid: [
    ['Nature Bond', 1],
    ['Nature Sense', 1],
    ['Orisons', 1],
    ['Wild Empathy', 1],
    ['Woodland Stride', 2],
    ['Trackless Step', 3],
    ["Resist Nature's Lure", 4],
    ['Wild Shape', 4],
    ['Venom Immunity', 9],
    ['A Thousand Faces', 13],
    ['Timeless Body', 15],
  ],
  Fighter: [
    ['Bonus Feats', 1],
    ['Bravery', 2],
    ['Armor Training', 3],
    ['Weapon Training', 5],
    ['Armor Mastery', 19],
    ['Weapon Mastery', 20],
  ],
  Monk: [
    ['AC Bonus', 1],
    ['Bonus Feat', 1],
    ['Flurry of Blows', 1],
    ['Stunning Fist', 1],
    ['Unarmed Strike', 1],
    ['Evasion', 2],
    ['Fast Movement', 3],
    ['Maneuver Training', 3],
    ['Still Mind', 3],
    ['Ki Pool', 4],
    ['Slow Fall', 4],
    ['High Jump', 5],
    ['Purity of Body', 5],
    ['Wholeness of Body', 7],
    ['Improved Evasion', 9],
    ['Diamond Body', 11],
    ['Abundant Step', 12],
    ['Diamond Soul', 13],
    ['Quivering Palm', 15],
    ['Timeless Body', 17],
    ['Tongue of the Sun and Moon', 17],
    ['Empty Body', 19],
    ['Perfect Self', 20],
  ],
  Paladin: [
    ['Aura of Good', 1],
    ['Detect Evil', 1],
    ['Smite Evil', 1],
    ['Divine Grace', 2],
    ['Lay On Hands', 2],
    ['Aura of Courage', 3],
    ['Divine Health', 3],
    ['Mercy', 3],
    ['Channel Positive Energy', 4],
    ['Divine Bond', 5],
    ['Aura of Resolve', 8],
    ['Aura of Justice', 11],
    ['Aura of Faith', 14],
    ['Aura of Righteousness', 17],
    ['Holy Champion', 20],
  ],
  Ranger: [
    ['Favored Enemy', 1],
    ['Track', 1],
    ['Wild Empathy', 1],
    ['Combat Style Feat', 2, 'Combat Style'],
    ['Endurance', 3],
    ['Favored Terrain', 3],
    ["Hunter's Bond", 4],
    ['Woodland Stride', 7],
    ['Swift Tracker', 8],
    ['Evasion', 9],
    ['Quarry', 11],
    ['Camouflage', 12],
    ['Improved Evasion', 16],
    ['Hide in Plain Sight', 17],
    ['Improved Quarry', 19],
    ['Master Hunter', 20],
  ],
  Rogue: [
    ['Sneak Attack', 1],
    ['Trapfinding', 1],
    ['Evasion', 2],
    ['Rogue Talents', 2],
    ['Trap Sense', 3],
    ['Uncanny Dodge', 4],
    ['Improved Uncanny Dodge', 8],
    ['Advanced Talents', 10],
    ['Master Strike', 20],
  ],
  Sorcerer: [
    ['Bloodline', 1],
    ['Cantrips', 1],
    ['Eschew Materials', 1],
  ],
  Wizard: [
    ['Arcane Bond', 1],
    ['Arcane School', 1],
    ['Cantrips', 1],
    ['Scribe Scroll', 1],
    ['Bonus Feats', 5],
  ],
};
const features = [];
for (const c of classes) {
  const cls = texts[`${c.id}.name`];
  c.grants = c.grants ?? [];
  for (const [name, level, alias] of CLASS_FEATURES[cls]) {
    const id = `features.${slug(cls)}-${slug(name)}`;
    features.push({ id, type: 'feature', fields: { class: c.id, level }, effects: [] });
    texts[`${id}.name`] = name;
    const d = describe(cls, name, alias);
    if (d) texts[`${id}.description`] = d;
    c.grants.push({ item: id, when: `self.level >= ${level}` });
  }
}

// The options of the class choices: `classOption` items, each with its kind and the class level
// it needs (from "at least Nth level" in its text, or the level its list opens at).
const options = [];
const option = (kind, name, description, minLevel = 0, extra = {}) => {
  const id = `options.${kind}-${slug(name)}`;
  if (options.some((o) => o.id === id)) return;
  options.push({
    id,
    type: 'classOption',
    fields: { kind, minLevel, ...extra.fields },
    ...(extra.effects ? { effects: extra.effects } : {}),
  });
  texts[`${id}.name`] = name;
  if (description) texts[`${id}.description`] = description;
};
const italics = (cls, from, to, kind, levelOf = () => 0) => {
  const [s, e] = BOUNDS[cls];
  const a = classLines.findIndex((l, i) => i >= s && from.test(l));
  const b = to ? classLines.findIndex((l, i) => i > a && to.test(l)) : e;
  for (let i = a; i < (b < 0 ? e : b); i++) {
    // "_Animal Fury (Ex)_ :", "_Bleeding Attack\* (Ex)_ :", "_Combat Trick_ :".
    const m = /^_([^_]+?)\\?\*?(?:\s*\((Ex|Su|Sp)\))?_\s*:/.exec(classLines[i].trim());
    if (!m) continue;
    const text = paragraphFrom(i, e);
    const at = /at least (\d+)(?:st|nd|rd|th) level/.exec(text);
    option(kind, clean(m[1]).replace(/\*$/, ''), text, at ? Number(at[1]) : levelOf(i));
  }
};
italics('Barbarian', /^\*\*Rage Powers/, /^\*\*Uncanny Dodge/, 'rage-power');
italics('Rogue', /^\*\*Rogue Talents/, /^\*\*Advanced Talents/, 'rogue-talent');
italics('Rogue', /^\*\*Advanced Talents/, /^\*\*Master Strike/, 'advanced-talent', () => 10);
{
  // Mercies: "• _Fatigued_ : …", each list opening at 3rd, 6th, 9th, 12th level.
  const [s, e] = BOUNDS.Paladin;
  let level = 3;
  for (let i = s; i < e; i++) {
    const l = classLines[i].trim();
    const at = /^At (\d+)(?:st|nd|rd|th) level, a paladin adds/.exec(l);
    if (at) level = Number(at[1]);
    const m = /^• _([^_]+)_\s*:/.exec(l);
    if (m) option('mercy', clean(m[1]), paragraphFrom(i, e), level);
  }
}
// A section under a "# **Name Domain**" heading (domains, bloodlines, schools): its text.
const sections = (cls, re, kind, nameOf = (n) => n, extra = () => ({})) => {
  const [s, e] = BOUNDS[cls];
  for (let i = s; i < e; i++) {
    const m = re.exec(classLines[i].trim());
    if (!m) continue;
    const end = classLines.findIndex((l, j) => j > i && l.startsWith('# '));
    const body = classLines
      .slice(i + 1, end < 0 ? e : end)
      .filter((l) => l.trim() && !/^Page \d+/.test(l.trim()) && !l.startsWith('|'));
    const text = body.map(clean).join('\n\n').slice(0, 2500);
    option(kind, nameOf(clean(m[1])), text, 0, extra(body));
  }
};
sections('Cleric', /^# \*\*(.+) Domain\*\*$/, 'domain');
sections('Wizard', /^# \*\*(.+) School\*\*$/, 'school');
{
  const [, e] = BOUNDS.Sorcerer;
  const s = classLines.findIndex((l) => l.startsWith('# **Sorcerer Bloodlines'));
  for (let i = s + 1; i < e; i++) {
    const m = /^# \*\*([A-Z][a-z]+)\*\*$/.exec(classLines[i].trim());
    if (!m) continue;
    const end = classLines.findIndex((l, j) => j > i && /^# \*\*[A-Z][a-z]+\*\*$/.test(l));
    const body = classLines
      .slice(i + 1, end < 0 ? e : end)
      .filter((l) => l.trim() && !/^Page \d+/.test(l.trim()) && !l.startsWith('|'));
    // Its class skill: "## **Class Skill** : Knowledge (planes)."
    const skillLine = body.map(clean).find((l) => /^Class Skill ?:/.test(l));
    // "Knowledge (any one)" (arcane): Knowledge (arcana) here.
    const skillName = skillLine
      ?.replace(/^Class Skill ?:\s*/, '')
      .replace(/\.$/, '')
      .replace('(any one)', '(arcana)');
    const key = skillName ? skillKey(skillName)[0] : undefined;
    option(
      'bloodline',
      clean(m[1]),
      body.map(clean).join('\n\n').slice(0, 2500),
      0,
      key ? { effects: [{ target: `skills.${key}.classSkill`, op: 'set', value: true }] } : {},
    );
  }
}
// The words of a weapon's name in any order ("dwarven waraxe" is "Waraxe, dwarven").
const words = (n) =>
  n.toLowerCase().replace(/[(),]/g, ' ').split(/\s+/).filter(Boolean).toSorted().join(' ');
{
  // Weapon groups: "_Axes_ : battleaxe, dwarven waraxe, …".
  const [s, e] = BOUNDS.Fighter;
  const a = classLines.findIndex((l, i) => i >= s && l.startsWith('**Weapon Training'));
  const b = classLines.findIndex((l, i) => i > a && l.startsWith('**Armor Mastery'));
  const text = classLines.slice(a, b < 0 ? e : b).join(' ');
  const byWords = new Map(weapons.map((w) => [words(texts[`${w.id}.name`]), w]));
  for (const [, g, list] of text.matchAll(/_([A-Z][A-Za-z, ]+)_\s*:\s*([^_]+)/g)) {
    const group = slug(g.split(', ').toReversed().join(' '));
    for (const n of list
      .replace(/\band\b/g, ',')
      .replace(/\.\s*$/, '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)) {
      const w = byWords.get(words(n)) ?? byWords.get(words(n.replace(/s$/, '')));
      if (w) w.tags = [...new Set([...w.tags, `group.${group}`])];
      else if (
        !/shield|spiked|natural|net|ranseur|bardiche|sling staff|javelin|throwing|bola|dart|trident/.test(
          n,
        )
      )
        report.push(`weapon group ${group}: no weapon ${n}`);
    }
    option(
      'weapon-group',
      g.split(', ').toReversed().join(' '),
      `${clean(g)}: ${clean(list)}`.trim(),
    );
  }
}
{
  // Favored enemies (Table 3–12) and terrains (3–14): one option each.
  const table = (re) => {
    const s = classLines.findIndex((l) => re.test(l));
    const rows = [];
    for (
      let i = s + 1;
      i < classLines.length && (classLines[i].startsWith('|') || !classLines[i].trim());
      i++
    )
      if (classLines[i].startsWith('|') && !/^\|\s*-/.test(classLines[i]))
        rows.push(...classLines[i].split('|').slice(1, -1).map(clean));
    return rows.filter((r) => r && !/^Type \(Subtype\)$/.test(r));
  };
  for (const n of table(/^_Table 3-12/)) option('favored-enemy', n, '');
  for (const n of table(/^_Table 3-14/)) option('favored-terrain', n.replace(/\s*\(.*$/, ''), n);
}
// Weapon groups declared as tags.
const GROUPS = [
  ...new Set(weapons.flatMap((w) => w.tags.filter((t) => t.startsWith('group.')))),
].toSorted();

// The classes' choices: options of a kind, a slot a level the class gains one at; the bonds
// (nature, divine, hunter's, arcane) as options of their own; the free and bonus feats.
const BONDS = {
  'nature-bond': [
    [
      'Animal companion',
      'An animal companion that advances with the druid (the companion rules come later).',
    ],
    [
      'Domain',
      'A cleric domain: Air, Animal, Earth, Fire, Plant, Water or Weather (its powers as the domain says).',
    ],
  ],
  'divine-bond': [
    ['Weapon', 'A celestial spirit enhances a weapon (+1 at 5th level, +1 every three levels).'],
    ['Mount', 'A celestial mount, a loyal steed.'],
  ],
  'hunters-bond': [
    ['Companions', 'Half the favored enemy bonus to allies within 30 ft. as a move action.'],
    ['Animal companion', 'An animal companion at the ranger level −3.'],
  ],
  'arcane-bond': [
    [
      'Bonded object',
      'An amulet, ring, staff, wand or weapon: a spell from the spellbook once a day.',
    ],
    ['Familiar', 'A familiar, an animal companion and servant.'],
  ],
};
for (const [bond, list] of Object.entries(BONDS))
  for (const [name, text] of list)
    option(
      'bond',
      `${bond.replace(/s?-bond$/, '')} ${name}`.replace(/^hunter /, "hunter's "),
      text,
    );
const bondIds = (bond) =>
  options
    .filter((o) => o.id.startsWith(`options.bond-${slug(bond.replace(/s?-bond$/, ''))}`))
    .map((o) => o.id);
const kindOf = (kind) => ({ type: 'classOption', where: `item.kind == '${kind}'` });
const levelSlots = (from, step, to = 20) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const CLASS_CHOICES = {
  Barbarian: [
    {
      id: 'rage-power',
      slots: levelSlots(2, 2),
      when: 'self.level >= slot',
      unique: 'rage-powers',
      from: kindOf('rage-power'),
      eligible: 'self.level >= item.minLevel',
      recommend: 'options[0]',
    },
  ],
  Cleric: [
    { id: 'domains', pick: 2, unique: 'domains', from: kindOf('domain'), recommend: 'options[0]' },
  ],
  Druid: [
    {
      id: 'nature-bond',
      from: {
        items: [
          ...bondIds('nature-bond'),
          ...['air', 'animal', 'earth', 'fire', 'plant', 'water', 'weather'].map(
            (d) => `options.domain-${d}`,
          ),
        ],
      },
      recommend: 'options[0]',
    },
  ],
  Fighter: [
    {
      id: 'weapon-training',
      slots: [5, 9, 13, 17],
      when: 'self.level >= slot',
      unique: 'weapon-groups',
      from: kindOf('weapon-group'),
      recommend: 'options[0]',
    },
  ],
  Monk: [],
  Paladin: [
    {
      id: 'mercy',
      slots: levelSlots(3, 3, 18),
      when: 'self.level >= slot',
      unique: 'mercies',
      from: kindOf('mercy'),
      eligible: 'self.level >= item.minLevel',
      recommend: 'options[0]',
    },
    {
      id: 'divine-bond',
      when: 'self.level >= 5',
      from: { items: bondIds('divine-bond') },
      recommend: 'options[0]',
    },
  ],
  Ranger: [
    {
      id: 'favored-enemy',
      slots: [1, 5, 10, 15, 20],
      when: 'self.level >= slot',
      unique: 'favored-enemies',
      from: kindOf('favored-enemy'),
      recommend: 'options[0]',
    },
    {
      id: 'favored-terrain',
      slots: [3, 8, 13, 18],
      when: 'self.level >= slot',
      unique: 'favored-terrains',
      from: kindOf('favored-terrain'),
      recommend: 'options[0]',
    },
    {
      id: 'combat-style',
      when: 'self.level >= 2',
      from: { values: ['archery', 'two-weapon'] },
      recommend: "'archery'",
    },
    {
      id: 'hunters-bond',
      when: 'self.level >= 4',
      from: { items: bondIds('hunters-bond') },
      recommend: 'options[0]',
    },
  ],
  Rogue: [
    {
      id: 'rogue-talent',
      slots: levelSlots(2, 2),
      when: 'self.level >= slot',
      unique: 'rogue-talents',
      from: { type: 'classOption', where: "item.kind in ['rogue-talent', 'advanced-talent']" },
      eligible: "item.kind == 'rogue-talent' || slot >= 10",
      recommend: 'options[0]',
    },
  ],
  Sorcerer: [{ id: 'bloodline', from: kindOf('bloodline'), recommend: 'options[0]' }],
  Wizard: [
    {
      id: 'arcane-school',
      from: kindOf('school'),
      recommend: '(filterList(options, x == @options.school-universalist) + options)[0]',
    },
    { id: 'arcane-bond', from: { items: bondIds('arcane-bond') }, recommend: 'options[0]' },
    // A specialist's two opposition schools (not its own, not universalist). A universalist
    // picks them too (a choice can't read another's picks), but they then count for nothing.
    {
      id: 'opposition-schools',
      pick: 2,
      from: kindOf('school'),
      eligible:
        "item.id != @options.school-universalist && !(item.id in picksOf('classes.wizard', 'arcane-school'))",
      recommend: 'options[0]',
    },
  ],
};
const textOf = {
  'rage-power': 'Rage power (level {slot})',
  domains: 'Domains',
  'nature-bond': 'Nature bond',
  'weapon-training': 'Weapon training (level {slot})',
  mercy: 'Mercy (level {slot})',
  'divine-bond': 'Divine bond',
  'favored-enemy': 'Favored enemy (level {slot})',
  'favored-terrain': 'Favored terrain (level {slot})',
  'combat-style': 'Combat style',
  'hunters-bond': "Hunter's bond",
  'rogue-talent': 'Rogue talent (level {slot})',
  bloodline: 'Bloodline',
  'arcane-school': 'Arcane school',
  'arcane-bond': 'Arcane bond',
  'opposition-schools': 'Opposition schools',
};
// The monk's, ranger's and wizard's bonus feats: from a list (the monk's and ranger's
// ignoring prerequisites), by the slot's level.
const F = (list) => list.map((n) => `feats.${slug(n)}`);
const MONK_FEATS = [
  F([
    'Catch Off-Guard',
    'Combat Reflexes',
    'Deflect Arrows',
    'Dodge',
    'Improved Grapple',
    'Scorpion Style',
    'Throw Anything',
  ]),
  F([
    "Gorgon's Fist",
    'Improved Bull Rush',
    'Improved Disarm',
    'Improved Feint',
    'Improved Trip',
    'Mobility',
  ]),
  F(['Improved Critical', "Medusa's Wrath", 'Snatch Arrows', 'Spring Attack']),
];
const STYLE_FEATS = {
  archery: [
    F(['Far Shot', 'Point-Blank Shot', 'Precise Shot', 'Rapid Shot']),
    F(['Improved Precise Shot', 'Manyshot']),
    F(['Pinpoint Targeting', 'Shot on the Run']),
  ],
  'two-weapon': [
    F(['Double Slice', 'Improved Shield Bash', 'Quick Draw', 'Two-Weapon Fighting']),
    F(['Improved Two-Weapon Fighting', 'Two-Weapon Defense']),
    F(['Greater Two-Weapon Fighting', 'Two-Weapon Rend']),
  ],
};
const listFormula = (lists, at) =>
  lists
    .map((l, i) => `(slot >= ${at[i]} && item.id in [${l.map((x) => '@' + x).join(', ')}])`)
    .join(' || ');
for (const l of [...MONK_FEATS, ...Object.values(STYLE_FEATS).flat()].flat())
  if (!feats.some((f) => f.id === l)) report.push(`no feat ${l}`);
CLASS_CHOICES.Monk.push({
  id: 'bonus-feat',
  slots: [1, 2, 6, 10, 14, 18],
  when: 'self.level >= slot',
  addAs: 'copy',
  from: { type: 'feat' },
  eligible: `(${listFormula(MONK_FEATS, [1, 6, 10])}) && (!(item.id in feats.held) || item.id in choice.picks)`,
  recommend: '(filterList(options, !(x in feats.held)) + options)[0]',
});
textOf['bonus-feat'] = 'Bonus feat (level {slot})';
CLASS_CHOICES.Ranger.push({
  id: 'style-feat',
  slots: [2, 6, 10, 14, 18],
  when: 'self.level >= slot',
  addAs: 'copy',
  from: { type: 'feat' },
  eligible: `((picksOf('combat-style') + ['archery'])[0] == 'archery' && (${listFormula(STYLE_FEATS.archery, [2, 6, 10])}) || (picksOf('combat-style') + ['archery'])[0] == 'two-weapon' && (${listFormula(STYLE_FEATS['two-weapon'], [2, 6, 10])})) && (!(item.id in feats.held) || item.id in choice.picks)`,
  recommend: '(filterList(options, !(x in feats.held)) + options)[0]',
});
textOf['style-feat'] = 'Combat style feat (level {slot})';
CLASS_CHOICES.Wizard.push({
  id: 'bonus-feat',
  slots: [5, 10, 15, 20],
  when: 'self.level >= slot',
  addAs: 'copy',
  from: {
    type: 'feat',
    where: "item.category in ['metamagic', 'item-creation'] || item.id == @feats.spell-mastery",
  },
  eligible: FEAT_ELIGIBLE,
  recommend: '(filterList(options, !(x in feats.held)) + options)[0]',
});
// The feats a class gives: the monk's Improved Unarmed Strike and Stunning Fist, the ranger's
// Endurance (3rd), the sorcerer's Eschew Materials, the wizard's Scribe Scroll.
const FREE_FEATS = {
  Monk: [
    ['improved-unarmed-strike', 1],
    ['stunning-fist', 1],
  ],
  Ranger: [['endurance', 3]],
  Sorcerer: [['eschew-materials', 1]],
  Wizard: [['scribe-scroll', 1]],
};
for (const c of classes) {
  const cls = texts[`${c.id}.name`];
  for (const ch of CLASS_CHOICES[cls] ?? []) {
    c.choices = [...(c.choices ?? []), ch];
    texts[`${c.id}.choices.${ch.id}.prompt`] = textOf[ch.id] ?? ch.id;
    if (ch.from.values)
      for (const v of ch.from.values)
        texts[`${c.id}.choices.${ch.id}.options.${v}.name`] = {
          archery: 'Archery',
          'two-weapon': 'Two-weapon combat',
        }[v];
  }
  for (const [feat, level] of FREE_FEATS[cls] ?? [])
    c.grants.push({
      item: `feats.${feat}`,
      when: `self.level >= ${level}`,
      waivePrerequisites: true,
    });
}
// Weapon training: a group's bonus, +1 the slot it was picked at and +1 for each later slot
// reached (the earliest group gains the new +1; the book lets the fighter pick which).
const fighter = classes.find((c) => c.id === 'classes.fighter');
const camelGroup = (g) => camel(g.replace(/^blades-(.+)$/, '$1-blades'));
for (const g of GROUPS) {
  const key = g.slice('group.'.length);
  const opt = `options.weapon-group-${key}`;
  if (!options.some((o) => o.id === opt)) report.push(`no option ${opt}`);
  const slots = [5, 9, 13, 17];
  const value = slots
    .map(
      (s, k) =>
        `(@${opt} in picksOf('weapon-training-${s}') ? 1${slots
          .slice(k + 1)
          .map((t) => ` + (self.level >= ${t} ? 1 : 0)`)
          .join('')} : 0)`,
    )
    .join(' + ');
  fighter.effects.push({ target: `weaponTraining.${camelGroup(key)}`, op: 'add', value });
}

// Racial traits with a number (chapter 2): vision; saves against poison, spells, enchantment,
// illusion, fear; stability (+4 CMD against bull rush and trip); defensive training (+4 dodge AC
// against giants); hatred (+1 attack against the race's foes); gnomes' obsessive (+2 to a Craft
// or Profession).
const RACIAL = {
  Dwarf: [
    ['senses.vision', 'set', 'darkvision'],
    ['saves.vs.poison', 'add', 2],
    ['saves.vs.spells', 'add', 2],
    ['cmd.bullRush', 'add', 4],
    ['cmd.trip', 'add', 4],
    ['ac.vsGiants', 'add', 4],
    ['attack.vsHated', 'add', 1],
  ],
  Elf: [
    ['senses.vision', 'set', 'low-light'],
    ['saves.vs.enchantment', 'add', 2],
  ],
  Gnome: [
    ['senses.vision', 'set', 'low-light'],
    ['saves.vs.illusion', 'add', 2],
    ['ac.vsGiants', 'add', 4],
    ['attack.vsHated', 'add', 1],
  ],
  'Half-elf': [
    ['senses.vision', 'set', 'low-light'],
    ['saves.vs.enchantment', 'add', 2],
  ],
  'Half-orc': [['senses.vision', 'set', 'darkvision']],
  Halfling: [['saves.vs.fear', 'add', 2]],
  Human: [],
};
for (const r of races) {
  for (const [target, op, v] of RACIAL[texts[`${r.id}.name`]])
    r.effects.push({ target, op, value: typeof v === 'string' ? `'${v}'` : v });
  if (r.id === 'races.gnome') {
    r.choices = [
      ...(r.choices ?? []),
      {
        id: 'obsessive',
        recommend: 'options[0]',
        from: {
          options: [
            { id: 'craft', effects: [{ target: 'skills.craft.bonus', op: 'add', value: 2 }] },
            {
              id: 'profession',
              effects: [{ target: 'skills.profession.bonus', op: 'add', value: 2 }],
            },
          ],
        },
      },
    ];
    texts['races.gnome.choices.obsessive.prompt'] = 'Obsessive: +2 to which skill?';
    texts['races.gnome.choices.obsessive.options.craft.name'] = 'Craft';
    texts['races.gnome.choices.obsessive.options.profession.name'] = 'Profession';
  }
}

// --- Spells (chapter 10) -------------------------------------------------------------------------
// Each spell of the Spell List ("## **<mark>Acid Arrow</mark>**"): its school and its level for
// each class (the mechanics), and its description: the header lines (school, casting time,
// components, range, target or area or effect, duration, saving throw, spell resistance), then
// the text.
const spellLines = readFileSync(`${SRD}/11_10_Spells.md`, 'utf8')
  .replace(/\r\n/g, '\n')
  .split('\n');
// Three spells the book's columns scramble: the "Ghost Sound" heading holds the end of ghoul
// touch, "Giant Form I" holds ghost sound, "Ghoul touch" holds its own start then giant form I.
// Their lines put back under their headings.
{
  const at = (name) => spellLines.findIndex((l) => l.trim() === `# **<mark>${name}</mark>**`);
  const [gs, gf, gt, next] = ['Ghost Sound', 'Giant Form I', 'Ghoul touch', 'Giant Form II'].map(
    at,
  );
  if ([gs, gf, gt, next].every((i) => i > 0) && gs < gf && gf < gt && gt < next) {
    const ghoulTail = spellLines.slice(gs + 1, gf);
    const ghostSound = spellLines.slice(gf + 1, gt);
    const ghoul = spellLines.slice(gt + 1, next);
    const split = ghoul.findIndex((l) => l.startsWith('**School** transmutation'));
    if (split > 0) {
      spellLines.splice(
        gs,
        next - gs,
        spellLines[gs],
        ...ghostSound,
        spellLines[gf],
        ...ghoul.slice(split),
        spellLines[gt],
        ...ghoul.slice(0, split),
        ...ghoulTail,
      );
    } else report.push('spells: the ghoul touch block moved');
  } else report.push('spells: the ghost sound blocks moved');
}
// Expeditious retreat: its header is mixed into eyebite's (eyebite then took its levels), its
// text ends etherealness's block. Eyebite's header put right, expeditious retreat's heading and
// header put before its text.
{
  const at = (name) => spellLines.findIndex((l) => l.trim() === `# **<mark>${name}</mark>**`);
  const [eth, runes, eye] = ['Etherealness', 'Explosive Runes', 'Eyebite'].map(at);
  const range = spellLines.findIndex(
    (l, i) => i > eth && i < runes && l.trim() === '## **Range** personal',
  );
  const eyeHead = spellLines.findIndex(
    (l, i) => i > eye && l.includes('<mark>Expeditious Retreat</mark>'),
  );
  if (eth > 0 && runes > eth && range > 0 && eye > runes && eyeHead > eye) {
    spellLines[eyeHead] =
      '**School** necromancy; **Level** bard 6, sorcerer/wizard 6 **Casting Time** 1 standard action **Components** V, S **Range** close (25 ft. + 5 ft./2 levels) **Target** one living creature';
    spellLines.splice(
      range,
      0,
      '# **<mark>Expeditious Retreat</mark>**',
      '**School** transmutation; **Level** bard 1, sorcerer/wizard 1 **Casting Time** 1 standard action **Components** V, S',
    );
  } else report.push('spells: the expeditious retreat blocks moved');
}
const SPELL_CLASS = {
  'sorcerer/wizard': 'levelWizard',
  wizard: 'levelWizard',
  sorcerer: 'levelWizard',
  cleric: 'levelCleric',
  druid: 'levelDruid',
  bard: 'levelBard',
  paladin: 'levelPaladin',
  ranger: 'levelRanger',
};
const spells = [];
// The spells whose school and level lines the book's columns put in another spell's block (and
// a few whose level line is broken): their school and levels, as the SRD gives them.
const SPELL_FIX = {
  'Blade Barrier': ['evocation', 'cleric 6'],
  'Calm Animals': ['enchantment', 'druid 1, ranger 1'],
  'Calm Emotions': ['enchantment', 'bard 2, cleric 2'],
  'Cause Fear': ['necromancy', 'bard 1, cleric 1, sorcerer/wizard 1'],
  'Continual Flame': ['evocation', 'cleric 3, sorcerer/wizard 2'],
  'Control Water': ['transmutation', 'cleric 4, druid 4, sorcerer/wizard 6'],
  'Death Ward': ['necromancy', 'cleric 4, druid 5, paladin 4'],
  'Diminish Plants': ['transmutation', 'druid 3, ranger 3'],
  'Flame Strike': ['evocation', 'cleric 5, druid 4'],
  Foresight: ['divination', 'druid 9, sorcerer/wizard 9'],
  Glibness: ['transmutation', 'bard 3'],
  'Heat Metal': ['transmutation', 'druid 2'],
  'Hold Monster': ['enchantment', 'bard 4, sorcerer/wizard 5'],
  Ironwood: ['transmutation', 'druid 6'],
  Levitate: ['transmutation', 'sorcerer/wizard 2'],
  'Magic Fang, Greater': ['transmutation', 'druid 3, ranger 3'],
  'Planar Ally, Greater': ['conjuration', 'cleric 8'],
  'Plant Shape II': ['transmutation', 'sorcerer/wizard 6'],
  'Power Word Kill': ['enchantment', 'sorcerer/wizard 9'],
  'Power Word Stun': ['enchantment', 'sorcerer/wizard 8'],
  'Prismatic Sphere': ['abjuration', 'sorcerer/wizard 9'],
  Scare: ['necromancy', 'bard 2, sorcerer/wizard 2'],
  'Shadow Conjuration, Greater': ['illusion', 'sorcerer/wizard 7'],
  'Shrink Item': ['transmutation', 'sorcerer/wizard 3'],
  'Solid Fog': ['conjuration', 'sorcerer/wizard 4'],
  Telekinesis: ['transmutation', 'sorcerer/wizard 5'],
  Tongues: ['divination', 'bard 2, cleric 4, sorcerer/wizard 3'],
  Binding: ['enchantment', 'sorcerer/wizard 8'],
  'Planar Binding, Greater': ['conjuration', 'sorcerer/wizard 8'],
  'Planar Binding, Lesser': ['conjuration', 'sorcerer/wizard 5'],
};
{
  const start = spellLines.findIndex((l) => l.startsWith('# **Spell List'));
  const heads = [];
  // A spell's heading: "## **<mark>Acid Arrow</mark>**", or a few without the mark
  // ("## **Consecrate**"); not a header field set as a heading ("### **Saving Throw** …").
  const FIELD =
    /\*\*(School|Level|Casting Time|Components|Range|Target|Targets|Area|Effect|Duration|Saving Throw|Spell Resistance)\*\*/;
  for (let i = start + 1; i < spellLines.length; i++) {
    // (Banishment's heading lacks the bold: "## <mark>Banishment</mark>".)
    const m =
      /^#+ \*\*(?:<mark>)?([^*<]+?)(?:<\/mark>)?\*\*\s*$/.exec(spellLines[i].trim()) ??
      /^#+ <mark>([^*<]+?)<\/mark>\s*$/.exec(spellLines[i].trim());
    if (m && !FIELD.test(spellLines[i]) && /^[A-Z]/.test(m[1])) heads.push([i, clean(m[1])]);
  }
  heads.forEach(([i, name], k) => {
    const end = heads[k + 1]?.[0] ?? spellLines.length;
    const lines = spellLines
      .slice(i + 1, end)
      .map((l) => l.replace(/^#+ /, '').trim())
      .filter((l) => l && !/^Page \d+$/.test(l) && !l.startsWith('|'));
    // The header: the lines that hold "**Field**" marks, wherever the book's columns put them;
    // the text: the others.
    const header = lines.filter((l) => FIELD.test(l));
    const head = header.join(' ');
    const field = (label) => {
      const re = new RegExp(`\\*\\*${label}\\*\\*\\s*([^*]*?)\\s*(?=\\*\\*[A-Z][a-z]|$)`);
      const m = re.exec(head);
      return m ? m[1].replace(/;\s*$/, '').trim() : '';
    };
    const fix = SPELL_FIX[name];
    const school = fix?.[0] ?? field('School');
    if (!school) return;
    const id = `spells.${slug(name)}`;
    if (spells.some((s) => s.id === id)) return;
    const fields = { school: school.split(/[\s(]/)[0].toLowerCase() };
    for (const part of (fix?.[1] ?? field('Level')).split(',')) {
      const m = /^\s*([a-z/]+)\s+(\d)/.exec(part);
      if (m && SPELL_CLASS[m[1]]) fields[SPELL_CLASS[m[1]]] = Number(m[2]);
    }
    const labels = [
      ['School', 'School'],
      ['Level', 'Level'],
      ['Casting Time', 'Casting time'],
      ['Components', 'Components'],
      ['Range', 'Range'],
      ['Target', 'Target'],
      ['Targets', 'Targets'],
      ['Area', 'Area'],
      ['Effect', 'Effect'],
      ['Duration', 'Duration'],
      ['Saving Throw', 'Saving throw'],
      ['Spell Resistance', 'Spell resistance'],
    ];
    const summary = labels
      .map(([l, t]) => [t, field(l)])
      .filter(([, v]) => v)
      .map(([t, v]) => `**${t}** ${clean(v)}`)
      .join('; ');
    const body = lines
      .filter((l) => !FIELD.test(l))
      .map(clean)
      .join('\n\n')
      .slice(0, 2500);
    spells.push({ id, type: 'spell', tags: [fields.school], fields });
    texts[`${id}.name`] = name;
    texts[`${id}.description`] = `${summary}\n\n${body}`.trim();
  });
}

// Spells per day (Tables 3–3, 3–5, 3–6, 3–11, 3–13, 3–16, 3–17: their columns are mixed in the
// Markdown, so written here), by class level 1 to 20, spell levels 0 to 9; −1: none yet, 0:
// only the bonus spells. And the spells known of the spontaneous casters (sorcerer, bard).
const fill = (rows, width) => rows.map((r) => [...r, ...Array(width - r.length).fill(-1)]);
const FULL = fill(
  [
    [3, 1],
    [4, 2],
    [4, 2, 1],
    [4, 3, 2],
    [4, 3, 2, 1],
    [4, 3, 3, 2],
    [4, 4, 3, 2, 1],
    [4, 4, 3, 3, 2],
    [4, 4, 4, 3, 2, 1],
    [4, 4, 4, 3, 3, 2],
    [4, 4, 4, 4, 3, 2, 1],
    [4, 4, 4, 4, 3, 3, 2],
    [4, 4, 4, 4, 4, 3, 2, 1],
    [4, 4, 4, 4, 4, 3, 3, 2],
    [4, 4, 4, 4, 4, 4, 3, 2, 1],
    [4, 4, 4, 4, 4, 4, 3, 3, 2],
    [4, 4, 4, 4, 4, 4, 4, 3, 2, 1],
    [4, 4, 4, 4, 4, 4, 4, 3, 3, 2],
    [4, 4, 4, 4, 4, 4, 4, 4, 3, 3],
    [4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  ],
  10,
);
const SORCERER = fill(
  [
    [-1, 3],
    [-1, 4],
    [-1, 5],
    [-1, 6, 3],
    [-1, 6, 4],
    [-1, 6, 5, 3],
    [-1, 6, 6, 4],
    [-1, 6, 6, 5, 3],
    [-1, 6, 6, 6, 4],
    [-1, 6, 6, 6, 5, 3],
    [-1, 6, 6, 6, 6, 4],
    [-1, 6, 6, 6, 6, 5, 3],
    [-1, 6, 6, 6, 6, 6, 4],
    [-1, 6, 6, 6, 6, 6, 5, 3],
    [-1, 6, 6, 6, 6, 6, 6, 4],
    [-1, 6, 6, 6, 6, 6, 6, 5, 3],
    [-1, 6, 6, 6, 6, 6, 6, 6, 4],
    [-1, 6, 6, 6, 6, 6, 6, 6, 5, 3],
    [-1, 6, 6, 6, 6, 6, 6, 6, 6, 4],
    [-1, 6, 6, 6, 6, 6, 6, 6, 6, 6],
  ],
  10,
);
const SORCERER_KNOWN = fill(
  [
    [4, 2],
    [5, 2],
    [5, 3],
    [6, 3, 1],
    [6, 4, 2],
    [7, 4, 2, 1],
    [7, 5, 3, 2],
    [8, 5, 3, 2, 1],
    [8, 5, 4, 3, 2],
    [9, 5, 4, 3, 2, 1],
    [9, 5, 5, 4, 3, 2],
    [9, 5, 5, 4, 3, 2, 1],
    [9, 5, 5, 4, 4, 3, 2],
    [9, 5, 5, 4, 4, 3, 2, 1],
    [9, 5, 5, 4, 4, 4, 3, 2],
    [9, 5, 5, 4, 4, 4, 3, 2, 1],
    [9, 5, 5, 4, 4, 4, 3, 3, 2],
    [9, 5, 5, 4, 4, 4, 3, 3, 2, 1],
    [9, 5, 5, 4, 4, 4, 3, 3, 3, 2],
    [9, 5, 5, 4, 4, 4, 3, 3, 3, 3],
  ],
  10,
);
const BARD = fill(
  [
    [-1, 1],
    [-1, 2],
    [-1, 3],
    [-1, 3, 1],
    [-1, 4, 2],
    [-1, 4, 3],
    [-1, 4, 3, 1],
    [-1, 4, 4, 2],
    [-1, 5, 4, 3],
    [-1, 5, 4, 3, 1],
    [-1, 5, 4, 4, 2],
    [-1, 5, 5, 4, 3],
    [-1, 5, 5, 4, 3, 1],
    [-1, 5, 5, 4, 4, 2],
    [-1, 5, 5, 5, 4, 3],
    [-1, 5, 5, 5, 4, 3, 1],
    [-1, 5, 5, 5, 4, 4, 2],
    [-1, 5, 5, 5, 5, 4, 3],
    [-1, 5, 5, 5, 5, 5, 4],
    [-1, 5, 5, 5, 5, 5, 5],
  ],
  10,
);
const BARD_KNOWN = fill(
  [
    [4, 2],
    [5, 3],
    [6, 4],
    [6, 4, 2],
    [6, 4, 3],
    [6, 4, 4],
    [6, 5, 4, 2],
    [6, 5, 4, 3],
    [6, 5, 4, 4],
    [6, 5, 5, 4, 2],
    [6, 6, 5, 4, 3],
    [6, 6, 5, 4, 4],
    [6, 6, 5, 5, 4, 2],
    [6, 6, 6, 5, 4, 3],
    [6, 6, 6, 5, 4, 4],
    [6, 6, 6, 5, 5, 4, 2],
    [6, 6, 6, 6, 5, 4, 3],
    [6, 6, 6, 6, 5, 4, 4],
    [6, 6, 6, 6, 5, 5, 4],
    [6, 6, 6, 6, 6, 5, 5],
  ],
  10,
);
const HALF = fill(
  [
    [-1],
    [-1],
    [-1],
    [-1, 0],
    [-1, 1],
    [-1, 1],
    [-1, 1, 0],
    [-1, 1, 1],
    [-1, 2, 1],
    [-1, 2, 1, 0],
    [-1, 2, 1, 1],
    [-1, 2, 2, 1],
    [-1, 3, 2, 1, 0],
    [-1, 3, 2, 1, 1],
    [-1, 3, 2, 2, 1],
    [-1, 3, 3, 2, 1],
    [-1, 4, 3, 2, 1],
    [-1, 4, 3, 2, 2],
    [-1, 4, 3, 3, 2],
    [-1, 4, 4, 3, 3],
  ],
  10,
);
// The casting classes: their table, ability, spell level field, and whether they prepare.
const CASTERS = {
  bard: {
    table: BARD,
    known: BARD_KNOWN,
    ability: 'cha',
    field: 'levelBard',
    prepares: false,
    arcane: true,
  },
  cleric: { table: FULL, ability: 'wis', field: 'levelCleric', prepares: true, domain: true },
  druid: { table: FULL, ability: 'wis', field: 'levelDruid', prepares: true },
  paladin: { table: HALF, ability: 'cha', field: 'levelPaladin', prepares: true, offset: 3 },
  ranger: { table: HALF, ability: 'wis', field: 'levelRanger', prepares: true, offset: 3 },
  sorcerer: {
    table: SORCERER,
    known: SORCERER_KNOWN,
    ability: 'cha',
    field: 'levelWizard',
    prepares: false,
    arcane: true,
  },
  wizard: { table: FULL, ability: 'int', field: 'levelWizard', prepares: true, arcane: true },
};
// rules/spell-slots.yaml: each casting class's spells a day by spell level (the table, a
// cleric's domain slot and a specialist wizard's school slot, the bonus spells of its ability;
// none while the ability is below 10 + the spell level), the spells it has prepared or cast,
// those left, and a bard's or sorcerer's spells known. Every class has every level (0 where
// its table has none), so the actions read them with fieldOf.
const tableFormula = (table) => `[${table.map((r) => `[${r.join(', ')}]`).join(', ')}]`;
const slotFields = {};
const slotConstraints = [];
for (const [c, k] of Object.entries(CASTERS)) {
  const C = c[0].toUpperCase() + c.slice(1);
  texts[`fields.casting.${c}.casterLevel.name`] = `${C}: caster level`;
  texts[`fields.casting.${c}.maxLevel.name`] = `${C}: highest spell level`;
  texts[`fields.casting.${c}.concentration.name`] = `${C}: concentration`;
  texts[`fields.casting.${c}.dcBase.name`] = `${C}: spell DC (+ spell level)`;
  for (let L = 0; L <= 9; L++) {
    const row = k.table.map((r) => r[L] ?? -1);
    slotFields[`spells.${c}.base${L}`] = {
      type: 'integer',
      formula: row.every((x) => x < 0)
        ? '-1'
        : `casting.${c}.level < 1 ? -1 : [${row.join(', ')}][min(20, casting.${c}.level) - 1]`,
    };
    const extra =
      L === 0
        ? ''
        : c === 'cleric'
          ? ' + 1'
          : c === 'wizard'
            ? " + (wizard.school != '' ? 1 : 0)"
            : '';
    const bonus =
      L === 0
        ? ''
        : ` + (casting.${c}.mod >= ${L} ? floor((casting.${c}.mod - ${L}) / 4) + 1 : 0)${extra}`;
    slotFields[`spells.${c}.slots${L}.max`] = {
      type: 'integer',
      formula: `spells.${c}.base${L} < 0 || casting.${c}.score < ${10 + L} ? 0 : spells.${c}.base${L}${bonus}`,
    };
    slotFields[`spells.${c}.slots${L}.used`] = { type: 'integer', input: true, default: 0, min: 0 };
    // The spells prepared, and those prepared still to cast: each spell copy of the class adds
    // its own (the spell type's effects, magic.yaml).
    slotFields[`spells.${c}.slots${L}.prepared`] = { type: 'integer', formula: 0 };
    slotFields[`spells.${c}.slots${L}.preparedLeft`] = { type: 'integer', formula: 0 };
    slotFields[`spells.${c}.slots${L}.left`] = {
      type: 'integer',
      formula: k.prepares
        ? `spells.${c}.slots${L}.preparedLeft`
        : `max(0, spells.${c}.slots${L}.max - spells.${c}.slots${L}.used)`,
    };
    // The spells a spontaneous caster knows of the level (its choices' count).
    slotFields[`spells.${c}.known${L}.max`] = {
      type: 'integer',
      formula: k.known
        ? `casting.${c}.level < 1 ? 0 : max(0, [${k.known.map((r) => r[L] ?? -1).join(', ')}][min(20, casting.${c}.level) - 1])`
        : '0',
    };
    texts[`fields.spells.${c}.known${L}.max.name`] = `${C}: level ${L} spells known`;
    texts[`fields.spells.${c}.slots${L}.max.name`] = `${C}: level ${L} spells a day`;
    texts[`fields.spells.${c}.slots${L}.used.name`] = `${C}: level ${L} spells cast (spontaneous)`;
    texts[`fields.spells.${c}.slots${L}.prepared.name`] = `${C}: level ${L} spells prepared`;
    texts[`fields.spells.${c}.slots${L}.left.name`] = `${C}: level ${L} spells left`;
    if (k.prepares && row.some((x) => x >= 0)) {
      slotConstraints.push({
        id: `spells-prepared-${c}-${L}`,
        check: `spells.${c}.slots${L}.prepared <= spells.${c}.slots${L}.max`,
      });
      texts[`constraints.spells-prepared-${c}-${L}`] =
        `No more ${c} level ${L} spells prepared than the spells a day allow.`;
    }
  }
}
const spellSlots = { fields: slotFields, constraints: slotConstraints };

// The spellcasters' choices: the spells a sorcerer and a bard know (a choice a spell level, its
// count from the spells known table), a wizard's spellbook (every cantrip, 3 + Intelligence
// modifier 1st-level spells at 1st level, 2 more of a level he can cast at each new level).
const KNOWN_LEVELS = {
  Sorcerer: [0, 9, SORCERER_KNOWN, 'levelWizard'],
  Bard: [0, 6, BARD_KNOWN, 'levelBard'],
};
const wizardCantrips = spells.filter((s) => s.fields.levelWizard === 0).length;
for (const c of classes) {
  const cls = texts[`${c.id}.name`];
  const knownLevels = KNOWN_LEVELS[cls];
  if (knownLevels) {
    const [from, to, table, field] = knownLevels;
    for (let L = from; L <= to; L++) {
      const id = `spells-known-${L}`;
      c.choices = [
        ...(c.choices ?? []),
        {
          id,
          when: `self.level >= ${table.findIndex((r) => r[L] > 0) + 1}`,
          addAs: 'copy',
          pick: `${tableFormula(table)}[self.level - 1][${L}]`,
          unique: 'spells',
          from: { type: 'spell', where: `item.${field} == ${L}` },
          recommend: 'options[0]',
        },
      ];
      texts[`${c.id}.choices.${id}.prompt`] =
        L === 0 ? 'Cantrips known' : `Level ${L} spells known`;
    }
  }
  if (cls === 'Wizard') {
    c.choices = [
      ...(c.choices ?? []),
      {
        id: 'spellbook-cantrips',
        addAs: 'copy',
        pick: wizardCantrips,
        unique: 'spells',
        from: { type: 'spell', where: 'item.levelWizard == 0' },
        recommend: 'options[0]',
      },
      {
        id: 'spellbook-first',
        addAs: 'copy',
        pick: 'max(1, 3 + abilities.int.mod)',
        unique: 'spells',
        from: { type: 'spell', where: 'item.levelWizard == 1' },
        recommend: 'options[0]',
      },
      {
        id: 'spellbook',
        slots: levelSlots(2, 1),
        when: 'self.level >= slot',
        addAs: 'copy',
        pick: 2,
        unique: 'spells',
        from: { type: 'spell', where: 'item.levelWizard >= 1' },
        eligible: 'item.levelWizard <= floor((slot + 1) / 2)',
        recommend: "sortList(options, -itemField(x, 'levelWizard', 0))[0]",
      },
    ];
    texts[`${c.id}.choices.spellbook-cantrips.prompt`] = 'Spellbook: every cantrip';
    texts[`${c.id}.choices.spellbook-first.prompt`] =
      'Spellbook: 1st-level spells (3 + Int modifier)';
    texts[`${c.id}.choices.spellbook.prompt`] = 'Spellbook: 2 new spells (level {slot})';
  }
}

// --- NPC classes (chapter 14) --------------------------------------------------------------------
// The five NPC classes (written: the chapter's tables and paragraphs are mixed), with the
// classes' type: hit die, ranks, base attack, good saves, class skills, proficiencies, wealth.
const NPC_CLASSES = [
  [
    'Adept',
    'd6',
    2,
    'half',
    ['will'],
    'Craft, Handle Animal, Heal, Knowledge (all), Profession, Spellcraft, Survival',
    '1d6',
    'wis con dex int cha str',
    { simple: 1 },
  ],
  [
    'Aristocrat',
    'd8',
    4,
    'medium',
    ['will'],
    'Appraise, Bluff, Craft, Diplomacy, Disguise, Handle Animal, Intimidate, Knowledge (all), Linguistics, Perception, Perform, Profession, Ride, Sense Motive, Swim, Survival',
    '4d6',
    'cha int dex con wis str',
    { simple: 1, martial: 1, light: 1, medium: 1, heavy: 1, shield: 1, tower: 1 },
  ],
  [
    'Commoner',
    'd6',
    2,
    'half',
    [],
    'Climb, Craft, Handle Animal, Perception, Profession, Ride, Swim',
    '1d4',
    'str con dex wis int cha',
    { weapons: ['weapons.club'] },
  ],
  [
    'Expert',
    'd8',
    6,
    'medium',
    ['will'],
    '',
    '3d6',
    'int dex con wis cha str',
    { simple: 1, light: 1 },
  ],
  [
    'Warrior',
    'd10',
    2,
    'full',
    ['fort'],
    'Climb, Craft, Handle Animal, Intimidate, Profession, Ride, Swim',
    '2d6',
    'str con dex wis int cha',
    { simple: 1, martial: 1, light: 1, medium: 1, heavy: 1, shield: 1, tower: 1 },
  ],
];
const npcLines = readFileSync(`${SRD}/15_14_NPC_Classes.md`, 'utf8')
  .replace(/\r\n/g, '\n')
  .split('\n');
for (const [name, hitDie, ranks, bab, good, list, wealth, priority, prof] of NPC_CLASSES) {
  const id = `classes.${slug(name)}`;
  const classSkills = list ? list.split(', ').flatMap(skillKey) : [];
  const effects = classSkills.map((k) => ({
    target: `skills.${k}.classSkill`,
    op: 'set',
    value: true,
  }));
  for (const k of ['simple', 'martial', 'light', 'medium', 'heavy', 'shield', 'tower'])
    if (prof[k]) effects.push({ target: `proficiency.${k}`, op: 'set', value: true });
  for (const w of prof.weapons ?? [])
    effects.push({ target: 'proficiencies.weapons', op: 'grant', value: { item: w } });
  const item = {
    id,
    type: 'class',
    fields: {
      hitDie: `1${hitDie}`,
      skillRanks: ranks,
      bab,
      goodFort: good.includes('fort'),
      goodRef: good.includes('ref'),
      goodWill: good.includes('will'),
      wealth,
      abilityPriority: priority.split(' ').map((a) => `abilities.${a}.score`),
      skillPriority: classSkills,
      npc: true,
    },
    effects,
  };
  // The expert's ten class skills, of the player's choice.
  if (name === 'Expert')
    item.choices = [
      {
        id: 'class-skills',
        pick: 10,
        recommend: 'options[0]',
        from: {
          options: skills.map((s) => ({
            id: slug(s.name),
            effects: [{ target: `skills.${s.key}.classSkill`, op: 'set', value: true }],
          })),
        },
      },
    ];
  if (name === 'Expert') {
    texts[`${id}.choices.class-skills.prompt`] = 'Ten class skills';
    for (const s of skills)
      texts[`${id}.choices.class-skills.options.${slug(s.name)}.name`] = s.name;
  }
  // Its description: the chapter's paragraphs about it, from its heading.
  const at = npcLines.findIndex((l) => l.trim() === `## **${name}**`);
  const text =
    at < 0
      ? ''
      : npcLines
          .slice(at + 1, at + 14)
          .filter(
            (l) =>
              l.trim() &&
              !l.startsWith('|') &&
              !/^Page \d+/.test(l.trim()) &&
              !l.startsWith('_Table'),
          )
          .map(clean)
          .join('\n\n')
          .slice(0, 1500);
  texts[`${id}.name`] = name;
  if (text) texts[`${id}.description`] = text;
  classes.push(item);
}

// --- Prestige classes (chapter 11) ---------------------------------------------------------------
// Each one's table (Tables 11–1 to 11–11: base attack and saves by level, the special column, the
// levels that add a spellcasting level), requirements (as prerequisites the sheet checks where
// they are numbers: base attack, ranks, feats, race, sneak attack, spells; the rest as text),
// hit die, ranks, class skills, and its features by level with their descriptions. The
// chronicler is the book's "Pathfinder chronicler", a name the publisher keeps as Product
// Identity.
const presLines = readFileSync(`${SRD}/12_11_Prestige_Classes.md`, 'utf8')
  .replace(/\r\n/g, '\n')
  .replace(/Pathfinder [Cc]hronicler/g, (m) => (m[10] === 'C' ? 'Chronicler' : 'chronicler'))
  .replace(/Pathfinder/g, 'chronicler')
  .split('\n');
const PRESTIGE = {
  'Arcane Archer': { hd: 'd10', wealth: '4d6' },
  'Arcane Trickster': { hd: 'd6', wealth: '4d6' },
  Assassin: { hd: 'd8', wealth: '4d6' },
  'Dragon Disciple': { hd: 'd12', wealth: '4d6' },
  Duelist: { hd: 'd10', wealth: '4d6' },
  'Eldritch Knight': { hd: 'd10', wealth: '4d6' },
  Loremaster: { hd: 'd6', wealth: '4d6' },
  'Mystic Theurge': { hd: 'd6', wealth: '4d6' },
  Chronicler: { hd: 'd8', wealth: '4d6' },
  Shadowdancer: { hd: 'd8', wealth: '4d6' },
};
const reqStarts = presLines
  .map((l, i) => (/^#+ \*\*(?:[A-Za-z ]+ )?Requirements\*\*/.test(l.trim()) ? i : -1))
  .filter((i) => i >= 0);
const prestigeNames = Object.keys(PRESTIGE);
const prestigeFeatures = [];
prestigeNames.forEach((name, k) => {
  const id = `classes.${slug(name)}`;
  const s = reqStarts[k];
  const e = reqStarts[k + 1] ?? presLines.length;
  const section = presLines.slice(s, e);
  // The table: "_Table 11-N: Name_", its rows by level.
  const t = presLines.findIndex((l) => new RegExp(`^_Table 11-\\d+: ${name}_`).test(l.trim()));
  const rows = [];
  for (let i = t + 1; i < presLines.length && rows.length < 10; i++) {
    const l = presLines[i];
    if (!l.startsWith('|') || /^\|\s*-/.test(l)) continue;
    const c = l.split('|').slice(1, -1).map(clean);
    const lv = /^(\d+)(st|nd|rd|th)$/.exec(c[0]);
    if (lv)
      rows.push({
        level: Number(lv[1]),
        bab: Number(c[1].replace(/[^\d]/g, '')),
        fort: Number(c[2].replace(/[^\d]/g, '')),
        ref: Number(c[3].replace(/[^\d]/g, '')),
        will: Number(c[4].replace(/[^\d]/g, '')),
        special: c[5] ?? '',
        spells: c.slice(6).join(' '),
      });
  }
  if (rows.length !== 10) report.push(`${name}: ${rows.length} table rows`);
  const babOf = rows.at(-1)?.bab === 10 ? 'full' : rows.at(-1)?.bab === 7 ? 'medium' : 'half';
  const good = (k2) => (rows.at(-1)?.[k2] ?? 0) >= 5;
  // "+1 level of existing class" in the special or spells column (a spellcasting level).
  const castingLevels = rows
    .filter((r) => /\+1 level of existing/.test(`${r.special} ${r.spells}`))
    .map((r) => r.level);
  const text = section.map(clean).join(' ');
  const ranks = Number(/Skill Ranks at Each Level\s*:\s*(\d+)/.exec(text)?.[1] ?? 2);
  const skillLine =
    /class skills \(and the key ability for each skill\) are (.+?)\./.exec(text)?.[1] ?? '';
  const classSkills = [
    ...skillLine.matchAll(/([A-Z][A-Za-z ]+?(?: \([a-z ]+\))?) \((?:Str|Dex|Con|Int|Wis|Cha)\)/g),
  ]
    .map((m) => m[1].replace(/^and /, '').trim())
    .flatMap((n) =>
      /^Knowledge \(all\)$/.test(n)
        ? skillKey(n)
        : /^(Craft|Perform|Profession) \(/.test(n)
          ? skillKey(n.replace(/ \(.*\)/, ''))
          : skills.some((x) => x.name === n)
            ? skillKey(n)
            : [],
    );
  // Requirements: the bold labels of the requirements' part, up to the class skills.
  const reqText = section
    .slice(0, section.findIndex((l) => /Class Skills/.test(l)) + 1 || undefined)
    .join(' ');
  const req = (label) =>
    clean(
      new RegExp(`\\*\\*${label}\\*\\*\\s*:\\s*(.*?)(?=\\*\\*[A-Z][A-Za-z ]+\\*\\*\\s*:|$)`).exec(
        reqText,
      )?.[1] ?? '',
    );
  const prerequisites = [];
  const pre = (pid, when, phrase) => {
    prerequisites.push({ id: pid, when });
    texts[`${id}.prerequisites.${pid}`] = phrase;
  };
  const bab = /\+(\d+)/.exec(req('Base Attack Bonus'));
  if (bab) pre('base-attack', `combat.bab >= ${bab[1]}`, `Base attack bonus +${bab[1]}`);
  for (const [, n, r] of req('Skills').matchAll(
    /([A-Z][A-Za-z ]+?(?: \([a-z ]+\))?) (\d+) ranks/g,
  )) {
    const sk = n.startsWith('Knowledge (any')
      ? null
      : skillKey(n.replace(/ \((oratory|scribe|dance)\)/, ''))[0];
    if (sk) pre(`skill-${slug(n)}`, `skills.${sk}.ranks >= ${r}`, `${n} ${r} ranks`);
  }
  for (const f of featNames)
    // "Point Blank Shot" in the requirements is the feat "Point-Blank Shot".
    if (
      new RegExp(`\\b${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[- ]/g, '[- ]')}\\b`).test(
        req('Feats'),
      )
    )
      if (!prerequisites.some((p) => p.id === `feat-${slug(f)}`))
        pre(`feat-${slug(f)}`, `@${featId(f)} in feats.held`, f);
  const race = req('Race');
  if (race.startsWith('Elf or half-elf'))
    pre('race', 'creature.race in [@races.elf, @races.half-elf]', 'Elf or half-elf');
  const sneak = /Sneak attack \+(\d)d6/.exec(req('Special'));
  if (sneak) pre('sneak-attack', `sneakAttack.dice >= ${sneak[1]}`, `Sneak attack +${sneak[1]}d6`);
  const spellReq = `${req('Spells')} ${req('Spellcasting')}`;
  const arcane = /(\d)(?:st|nd|rd|th)[- ]level arcane|arcane spell of (\d)(?:st|nd|rd|th)/.exec(
    spellReq,
  );
  if (arcane)
    pre(
      'arcane-spells',
      `casting.arcane && casting.maxLevel >= ${arcane[1] ?? arcane[2]}`,
      `Arcane spells of level ${arcane[1] ?? arcane[2]}`,
    );
  const divine = /(\d)(?:st|nd|rd|th)-level divine/.exec(spellReq);
  if (divine)
    pre(
      'divine-spells',
      `!casting.arcane && casting.maxLevel >= ${divine[1]}`,
      `Divine spells of level ${divine[1]}`,
    );
  if (/proficient with all martial/i.test(req('Weapon Proficiency')))
    pre('martial', 'proficiency.martial', 'Proficient with all martial weapons');
  const requirementText = [
    'Race',
    'Alignment',
    'Base Attack Bonus',
    'Skills',
    'Feats',
    'Languages',
    'Spells',
    'Spellcasting',
    'Weapon Proficiency',
    'Special',
  ]
    .map((l) => [l, req(l)])
    .filter(([, v]) => v)
    .map(([l, v]) => `**${l}** ${v}`)
    .join('; ');
  // Its features: the special column's entries by level (numbered tiers folded: "Sneak attack
  // +2d6"), described by the section's bold or italic paragraphs.
  const grants = [];
  for (const r of rows)
    for (const raw of r.special.replace(/\+1 level of existing class/g, '').split(/,(?![^(]*\))/)) {
      const fname = clean(raw)
        .replace(/\s*\+\d+(d6)?.*$/, '')
        .replace(/\s*\(.*$/, '')
        .replace(/^\+\d+ /, '')
        .replace(/\s+\d+\/day$/, '')
        .trim();
      if (!fname || fname === '—') continue;
      const fid = `features.${slug(name)}-${slug(fname)}`;
      if (prestigeFeatures.some((x) => x.id === fid)) continue;
      const at = section.findIndex((l) => {
        const m = /^\*\*([^*]+)\*\*|^_([^_]+)_\s*:/.exec(l.trim());
        return (
          m &&
          clean(m[1] ?? m[2])
            .toLowerCase()
            .replace(/\s*\((ex|su|sp)\)$/, '')
            .startsWith(fname.toLowerCase())
        );
      });
      const description =
        at < 0
          ? ''
          : (() => {
              const out = [];
              for (let j = s + at; j < e && out.join(' ').length < 1200; j++) {
                const l = presLines[j].trim();
                if (!l || /^Page \d+/.test(l) || l.startsWith('|')) continue;
                if (j > s + at && /^(\*\*|#)/.test(l)) break;
                out.push(clean(l.replace(/^\*\*[^*]+\*\*\s*:?\s*/, '')));
              }
              return out.join(' ');
            })();
      prestigeFeatures.push({
        id: fid,
        type: 'feature',
        fields: { class: id, level: r.level },
        effects: [],
      });
      texts[`${fid}.name`] = fname[0].toUpperCase() + fname.slice(1);
      if (description) texts[`${fid}.description`] = description;
      grants.push({ item: fid, when: `self.level >= ${r.level}` });
    }
  texts[`${id}.name`] = name;
  texts[`${id}.description`] = `${requirementText}`;
  classes.push({
    id,
    type: 'class',
    fields: {
      hitDie: `1${PRESTIGE[name].hd}`,
      skillRanks: ranks,
      bab: babOf,
      goodFort: good('fort'),
      goodRef: good('ref'),
      goodWill: good('will'),
      wealth: PRESTIGE[name].wealth,
      skillPriority: classSkills,
      prestige: true,
      castingLevels,
      // The class its spellcasting levels advance: an arcane one (arcane archer, dragon
      // disciple, eldritch knight), an arcane and a divine one (mystic theurge), any one.
      castingKind: /Mystic Theurge/.test(name)
        ? 'both'
        : /Arcane Archer|Dragon Disciple|Eldritch Knight/.test(name)
          ? 'arcane'
          : 'any',
    },
    effects: classSkills.map((sk) => ({
      target: `skills.${sk}.classSkill`,
      op: 'set',
      value: true,
    })),
    prerequisites,
    grants,
  });
});
features.push(...prestigeFeatures);

// --- Magic items (chapter 16) --------------------------------------------------------------------
// Each item of the chapter ("## **<mark>Ring of Blinking</mark>**", then "**Aura** …; **CL** 7th",
// "**Slot** ring; **Price** 27,000 gp; **Weight** —", its description): its category (specific
// armor, shield or weapon, ring, rod, staff, wondrous item), slot, price, weight and caster level,
// its text as the description. What the sheet computes of the common ones is written below
// (ITEM_EFFECTS); a potion, a scroll and a wand of a spell are generic items.
const itemLines = readFileSync(`${SRD}/17_16_Magic_Items.md`, 'utf8')
  .replace(/\r\n/g, '\n')
  .split('\n');
const SLOTS = [
  'armor',
  'belt',
  'body',
  'chest',
  'eyes',
  'feet',
  'hands',
  'head',
  'headband',
  'neck',
  'ring',
  'shield',
  'shoulders',
  'wrist',
  'none',
];
// Price (gp), slot, weight (lbs.) of the items the book's columns scramble (their lines in other
// items' blocks), from the SRD's tables (and a category its place mistakes); a metamagic rod at
// its lesser price.
const ITEM_FIX = {
  'Demon Armor': [52260, 'armor', 50, 'armor'],
  'Rapier of Puncturing': [50320, 'none', 2],
  'Ring of Invisibility': [20000, 'ring', 0],
  'Ring of Djinni Calling': [125000, 'ring', 0],
  'Rod of the Viper': [19000, 'none', 5],
  'Bead of Force': [3000, 'none', 0],
  'Crown of Blasting, Major': [23760, 'head', 1],
  'Glove of Storing': [10000, 'hands', 0],
  'Orb of Storms': [48000, 'none', 6],
  'Metamagic, Extend': [3000, 'none', 5],
};
const magicItems = [];
{
  const mark = (re) => itemLines.findIndex((l) => re.test(l));
  const shieldsAt = mark(/Specific Shields/);
  const weaponsAt = mark(/^# \*\*Weapons\*\*/);
  const potionsAt = mark(/^# \*\*Potions\*\*/);
  const wondrousAt = mark(/<mark>Amulet of Mighty Fists<\/mark>/);
  // The specific cursed items, then the minor and major artifacts: no price (an artifact can't
  // be bought; a cursed item is found, or comes of a failed creation).
  const cursedAt = mark(/Specific Cursed Items/);
  const minorAt = mark(/^# \*\*Minor Artifacts\*\*/);
  const majorAt = mark(/^# \*\*Major Artifacts\*\*/);
  const heads = [];
  // An item's heading: "## **<mark>Bag of Holding</mark>**", or four without the mark.
  const UNMARKED = [
    'Gauntlet of Rust',
    'Gem of Brightness',
    'Helm of Comprehend Languages and Read Magic',
    'Rod of Flame Extinguishing',
  ];
  for (let i = 0; i < itemLines.length; i++) {
    const m =
      /^#+ \*\*<mark>(.+?)<\/mark>\*\*\s*$/.exec(itemLines[i].trim()) ??
      /^#+ \*\*([A-Z][^*<]+?)\*\*\s*$/.exec(itemLines[i].trim());
    if (m && (m[0].includes('<mark>') || UNMARKED.includes(m[1].trim())))
      heads.push([i, clean(m[1])]);
  }
  heads.forEach(([i, name], k) => {
    const end = heads[k + 1]?.[0] ?? itemLines.length;
    const lines = itemLines
      .slice(i + 1, end)
      .map((l) => l.replace(/^#+ /, '').trim())
      .filter((l) => l && !/^Page \d+$/.test(l) && !l.startsWith('|'));
    const head = lines.filter((l) => /\*\*(Aura|CL|Slot|Price|Weight)\*\*/.test(l)).join(' ');
    const field = (label) =>
      clean(
        new RegExp(`\\*\\*${label}\\*\\*\\s*([^*]*?)\\s*(?=\\*\\*[A-Z]|$)`).exec(head)?.[1] ?? '',
      ).replace(/;$/, '');
    // The items whose price, slot and weight lines the book's columns put in other blocks: as
    // the SRD's tables give them.
    const fix = ITEM_FIX[name];
    const price = fix ? `${fix[0].toLocaleString('en-US')} gp` : field('Price');
    const special = i > cursedAt;
    if (!price && !special) return;
    const id = `magic-items.${slug(name)}`;
    if (magicItems.some((x) => x.id === id)) return;
    const slotText = (fix?.[1] ?? field('Slot')).toLowerCase();
    const slot = SLOTS.find((s) => slotText.startsWith(s)) ?? 'none';
    let category =
      i < shieldsAt
        ? 'armor'
        : i < weaponsAt
          ? 'shield'
          : i < potionsAt
            ? 'weapon'
            : name.startsWith('Ring of')
              ? 'ring'
              : /^Rod of|^Rod\b|^Immovable Rod/.test(name)
                ? 'rod'
                : name.startsWith('Staff of')
                  ? 'staff'
                  : i >= wondrousAt
                    ? 'wondrous'
                    : 'wondrous';
    if (special)
      category = name.startsWith('Ring of')
        ? 'ring'
        : name.startsWith('Rod of')
          ? 'rod'
          : name.startsWith('Staff of')
            ? 'staff'
            : /Armor|Plate/.test(name) && slot === 'body'
              ? 'armor'
              : /Spear|Sword|Axe|Mace|Arrow|Blade/.test(name)
                ? 'weapon'
                : 'wondrous';
    if (fix?.[3]) category = fix[3];
    const priceGp = Number((/([\d,]+)\s*gp/.exec(price)?.[1] ?? '0').replace(/,/g, ''));
    const fields = {
      category,
      slot,
      price: priceGp,
      weight: fix ? fix[2] : (lbs(field('Weight')) ?? 0),
      casterLevel: Number(/(\d+)/.exec(field('CL'))?.[1] ?? 0),
    };
    if (special && i < minorAt) fields.cursed = true;
    if (i > minorAt) fields.artifact = i > majorAt ? 'major' : 'minor';
    // The description: what follows "Description" up to "Construction".
    const d = lines.findIndex((l) => /^\*\*Description\*\*$/.test(l));
    const c = lines.findIndex((l) => /^\*\*(Construction|Creation)\*\*$/.test(l));
    const body = lines
      .slice(d < 0 ? 0 : d + 1, c < 0 ? lines.length : c)
      .filter((l) => !/\*\*(Aura|CL|Slot|Price|Weight|Requirements|Cost)\*\*/.test(l));
    magicItems.push({ id, type: 'magicItem', tags: [category], fields });
    texts[`${id}.name`] = name;
    texts[`${id}.description`] = [
      `**Aura** ${field('Aura')}; **CL** ${field('CL')}; **Slot** ${fix?.[1] ?? field('Slot')}; **Price** ${price || '—'}; **Weight** ${fix ? (fix[2] ? `${fix[2]} lbs.` : '—') : field('Weight')}`,
      body.map(clean).join('\n\n').slice(0, 2000),
    ]
      .join('\n\n')
      .trim();
  });
}
// The common items' numbers. A bonus that comes in steps (+1 to +5, +2/+4/+6) is the copy's state
// `bonus`; bonuses of one kind don't stack (atLeast: the best counts).
const ab = (a, v = 'self.bonus') => [
  { target: `abilities.${a}.enhancement`, op: 'atLeast', value: v, when: 'self.equipped' },
];
const skill = (s, v) => ({
  target: `skills.${s}.bonus`,
  op: 'add',
  value: v,
  when: 'self.equipped',
});
const ITEM_EFFECTS = {
  'amulet-of-natural-armor': [
    [1, 5],
    [{ target: 'ac.natural', op: 'atLeast', value: 'self.bonus', when: 'self.equipped' }],
  ],
  'ring-of-protection': [
    [1, 5],
    [{ target: 'ac.deflection', op: 'atLeast', value: 'self.bonus', when: 'self.equipped' }],
  ],
  'cloak-of-resistance': [
    [1, 5],
    [{ target: 'saves.resistance', op: 'atLeast', value: 'self.bonus', when: 'self.equipped' }],
  ],
  'bracers-of-armor': [
    [1, 8],
    [{ target: 'ac.armor', op: 'atLeast', value: 'self.bonus', when: 'self.equipped' }],
  ],
  'belt-of-giant-strength': [[2, 6], ab('str')],
  'belt-of-incredible-dexterity': [[2, 6], ab('dex')],
  'belt-of-mighty-constitution': [[2, 6], ab('con')],
  'belt-of-physical-perfection': [
    [2, 6],
    [...ab('str'), ...ab('dex'), ...ab('con')],
  ],
  'headband-of-alluring-charisma': [[2, 6], ab('cha')],
  'headband-of-inspired-wisdom': [[2, 6], ab('wis')],
  'headband-of-vast-intelligence': [[2, 6], ab('int')],
  'headband-of-mental-superiority': [
    [2, 6],
    [...ab('int'), ...ab('wis'), ...ab('cha')],
  ],
  'boots-of-elvenkind': [null, [skill('acrobatics', 5)]],
  'cloak-of-elvenkind': [null, [skill('stealth', 5)]],
  'eyes-of-the-eagle': [null, [skill('perception', 5)]],
  'gloves-of-swimming-and-climbing': [null, [skill('climb', 5), skill('swim', 5)]],
  'ring-of-climbing': [null, [skill('climb', 5)]],
  'ring-of-climbing-improved': [null, [skill('climb', 10)]],
  'ring-of-jumping': [null, [skill('acrobatics', 5)]],
  'ring-of-jumping-improved': [null, [skill('acrobatics', 10)]],
  'ring-of-swimming': [null, [skill('swim', 5)]],
  'ring-of-swimming-improved': [null, [skill('swim', 10)]],
  'circlet-of-persuasion': [
    null,
    [
      'bluff',
      'diplomacy',
      'disguise',
      'handleAnimal',
      'intimidate',
      'perform',
      'useMagicDevice',
    ].map((s) => skill(s, 3)),
  ],
  'boots-of-striding-and-springing': [
    null,
    [{ target: 'speed.land', op: 'add', value: 10, when: 'self.equipped' }],
  ],
};
// Items whose entry the Markdown loses (its columns mixed, or only in the price tables): their
// name, slot, price (the lowest bonus's), caster level and what they do, as the SRD gives them.
const ITEM_FALLBACK = {
  'cloak-of-resistance': [
    'Cloak of Resistance',
    'shoulders',
    1000,
    5,
    'A +1 to +5 resistance bonus on all saving throws.',
  ],
  'headband-of-inspired-wisdom': [
    'Headband of Inspired Wisdom',
    'headband',
    4000,
    8,
    'A +2, +4 or +6 enhancement bonus to Wisdom.',
  ],
  'cloak-of-elvenkind': [
    'Cloak of Elvenkind',
    'shoulders',
    2500,
    3,
    'A +5 competence bonus on Stealth checks.',
  ],
  'ring-of-jumping-improved': [
    'Ring of Jumping, Improved',
    'ring',
    10000,
    7,
    'A +10 competence bonus on Acrobatics checks to jump.',
  ],
  'ring-of-swimming': [
    'Ring of Swimming',
    'ring',
    2500,
    2,
    'A +5 competence bonus on Swim checks.',
  ],
  'ring-of-swimming-improved': [
    'Ring of Swimming, Improved',
    'ring',
    10000,
    7,
    'A +10 competence bonus on Swim checks.',
  ],
};
for (const [key, [range, effects]] of Object.entries(ITEM_EFFECTS)) {
  let it = magicItems.find((x) => x.id === `magic-items.${key}`);
  const fb = ITEM_FALLBACK[key];
  if (!it && fb) {
    it = {
      id: `magic-items.${key}`,
      type: 'magicItem',
      tags: [fb[1] === 'ring' ? 'ring' : 'wondrous'],
      fields: {
        category: fb[1] === 'ring' ? 'ring' : 'wondrous',
        slot: fb[1],
        price: fb[2],
        weight: fb[1] === 'shoulders' ? 1 : 0,
        casterLevel: fb[3],
      },
    };
    magicItems.push(it);
    texts[`${it.id}.name`] = fb[0];
    texts[`${it.id}.description`] = fb[4];
  }
  if (!it) {
    report.push(`no magic item ${key}`);
    continue;
  }
  it.effects = effects;
  if (range) Object.assign(it.fields, { bonusMin: range[0], bonusMax: range[1] });
}
// A potion, a scroll, a wand: of a spell (a potion up to 3rd level, a wand up to 4th), used once
// (a wand has 50 charges).
for (const [key, name, max, text] of [
  [
    'potion',
    'Potion',
    3,
    'A potion holds a spell of up to 3rd level (one that targets a creature); drinking it casts the spell on the drinker.',
  ],
  [
    'scroll',
    'Scroll',
    9,
    'A scroll holds a spell; reading it casts the spell, by a caster who has it on their list.',
  ],
  [
    'wand',
    'Wand',
    4,
    'A wand holds a spell of up to 4th level and 50 charges; each use casts the spell and spends a charge.',
  ],
]) {
  const id = `magic-items.${key}`;
  magicItems.push({
    id,
    type: 'magicItem',
    tags: ['consumable'],
    fields: {
      category: key,
      slot: 'none',
      price: 0,
      weight: key === 'potion' ? 0.1 : key === 'wand' ? 0.1 : 0,
      casterLevel: 1,
    },
    choices: [
      {
        id: 'spell',
        recommend: 'options[0]',
        from: {
          type: 'spell',
          where: `(item.levelWizard >= 0 && item.levelWizard <= ${max}) || (item.levelCleric >= 0 && item.levelCleric <= ${max}) || (item.levelDruid >= 0 && item.levelDruid <= ${max})`,
        },
      },
    ],
  });
  texts[`${id}.name`] = name;
  texts[`${id}.description`] = text;
  texts[`${id}.choices.spell.prompt`] = 'Of which spell?';
}

// --- Writing ---------------------------------------------------------------------------------------
const write = (folder, list) => {
  rmSync(`${PACK}/content/${folder}`, { recursive: true, force: true });
  mkdirSync(`${PACK}/content/${folder}`, { recursive: true });
  for (const it of list)
    writeFileSync(
      `${PACK}/content/${it.id.replace('.', '/')}.yaml`,
      stringify(it, { lineWidth: 100 }),
    );
};
rmSync(`${PACK}/content/skills`, { recursive: true, force: true });
// The alignments a class allows (chapter 3): a barbarian any nonlawful, a druid any neutral, a
// monk any lawful, a paladin lawful good; the others any (a cleric's within one step of the
// deity's, which the player keeps to).
const ALIGNMENTS = [
  'lawful-good',
  'neutral-good',
  'chaotic-good',
  'lawful-neutral',
  'neutral',
  'chaotic-neutral',
  'lawful-evil',
  'neutral-evil',
  'chaotic-evil',
];
const ALLOWED = {
  'classes.barbarian': ALIGNMENTS.filter((a) => !a.startsWith('lawful')),
  'classes.druid': ALIGNMENTS.filter((a) => a.includes('neutral')),
  'classes.monk': ALIGNMENTS.filter((a) => a.startsWith('lawful')),
  'classes.paladin': ['lawful-good'],
};
for (const c of classes) if (ALLOWED[c.id]) c.fields.alignments = ALLOWED[c.id];
write('languages', languages);
write('races', races);
// A creature's class levels (the bestiary's creature start) make no choices on its sheet: its
// domains, bloodline or spells are in its stat block (creature.sheet, an input the start sets).
for (const c of classes)
  for (const ch of c.choices ?? [])
    ch.when = ch.when ? `(${ch.when}) && !creature.sheet` : '!creature.sheet';
write('classes', classes);
write('weapons', weapons);
write('armor', armor);
write('gear', gear);
write('feats', feats);
write('features', features);
write('options', options);
write('spells', spells);
write('magic-items', magicItems);
writeFileSync(
  `${PACK}/rules/spell-slots.yaml`,
  '# The spells a day, prepared, cast and known (chapters 3 and 9), generated by\n' +
    "# scripts/extensions/ogl-1e/srd-import.mjs from the classes' tables.\n" +
    stringify(spellSlots, { lineWidth: 100 }),
);
writeFileSync(
  `${PACK}/rules/feat-slots.yaml`,
  '# The feat choices (chapter 5), generated by scripts/extensions/ogl-1e/srd-import.mjs: a slot a\n' +
    '# feat the character level and race give, each feat eligible when its prerequisites (its data)\n' +
    '# are met. The fighter class has the same eligibility for its bonus feats.\n' +
    stringify(featSlots, { lineWidth: 100 }),
);
mkdirSync(`${PACK}/rules`, { recursive: true });
writeFileSync(
  `${PACK}/rules/skills.yaml`,
  "# The skills (chapter 4), generated by scripts/extensions/ogl-1e/srd-import.mjs: each one's ranks\n" +
    '# (never above the character level), whether a class makes it a class skill, and its bonus (ranks,\n' +
    '# ability modifier, +3 for a class skill with a rank, the armor check penalty where it applies,\n' +
    '# the size bonus to Stealth and Fly; the race adds its own). The ranks spent never pass those the\n' +
    '# classes give (skills.ranksAvailable, from the class type).\n' +
    stringify(rulesSkills, { lineWidth: 100 }),
);
mkdirSync(`${PACK}/i18n/en`, { recursive: true });
writeFileSync(
  `${PACK}/i18n/en/srd.yaml`,
  "# The SRD's skills, races and classes (scripts/extensions/ogl-1e/sources/rules/):\n# generated by srd-import.mjs.\n" +
    stringify(texts, { lineWidth: 100, blockQuote: 'literal' }),
);
console.log(
  `${skills.length} skills, ${languages.length} languages, ${races.length} races, ${classes.length} classes, ${weapons.length} weapons, ${armor.length} armor, ${gear.length} gear, ${feats.length} feats, ${features.length} class features, ${options.length} class options, ${spells.length} spells, ${magicItems.length} magic items`,
);
if (report.length) console.log(report.join('\n'));
// The options' granted powers (domains, bloodlines, schools): their own import, on the options
// just written.
await import('./powers-import.mjs');
