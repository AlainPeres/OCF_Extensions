// The first edition fantasy SRD (scripts/extensions/PF1_SRD/, Open Game Content) into the ogl-1e
// pack:
// - rules/skills.yaml (chapter 4): each skill's fields (ranks, class skill, bonus: ranks, its
//   ability, +3 trained in a class skill, the armor check penalty, size; a trained-only skill
//   without ranks tagged untrained) and the ranks spent;
// - content/races (chapter 2): ability modifiers (or a +2 of the player's choice), size, speed,
//   racial skill and save bonuses, the human's bonus feat and skill ranks;
// - content/classes (chapter 3): hit die, skill ranks a level, base attack and save progressions
//   (the class type turns them into numbers), class skills, starting wealth, priorities for a
//   recommended start;
// - their texts (i18n/en/srd.yaml).
// Races and classes are data here, read from the chapters; skills are parsed. Run it again after
// changing the SRD's Markdown or this data; it replaces those files.
//
//   node scripts/extensions/PF1_SRD/srd-import.mjs

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stringify } from 'yaml';

const PACK = 'packs/ogl/1e';
const SRD = 'scripts/extensions/PF1_SRD';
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
const SIZE_STEALTH =
  "[8, 4, 0, -4, -8][indexOf(['tiny', 'small', 'medium', 'large', 'huge'], creature.size)]";
const SIZE_FLY =
  "[4, 2, 0, -2, -4][indexOf(['tiny', 'small', 'medium', 'large', 'huge'], creature.size)]";
const fields = {};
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
  fields[`${p}.bonus`] = {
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
      max: 20,
      limits: { max: 'level.total' },
      tags: ['skill-ranks'],
    },
    'skills.{skill}.classSkill': { type: 'boolean', formula: false },
    // The specialties of Craft, Perform and Profession (free text).
    'skills.craft.specialty': { type: 'string', input: true, default: '' },
    'skills.perform.specialty': { type: 'string', input: true, default: '' },
    'skills.profession.specialty': { type: 'string', input: true, default: '' },
    ...fields,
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
  const item = { id, type: 'race', fields: { size, speed }, effects };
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
write('races', races);
write('classes', classes);
mkdirSync(`${PACK}/rules`, { recursive: true });
writeFileSync(
  `${PACK}/rules/skills.yaml`,
  "# The skills (chapter 4), generated by scripts/extensions/PF1_SRD/srd-import.mjs: each one's ranks\n" +
    '# (never above the character level), whether a class makes it a class skill, and its bonus (ranks,\n' +
    '# ability modifier, +3 for a class skill with a rank, the armor check penalty where it applies,\n' +
    '# the size bonus to Stealth and Fly; the race adds its own). The ranks spent never pass those the\n' +
    '# classes give (skills.ranksAvailable, from the class type).\n' +
    stringify(rulesSkills, { lineWidth: 100 }),
);
mkdirSync(`${PACK}/i18n/en`, { recursive: true });
writeFileSync(
  `${PACK}/i18n/en/srd.yaml`,
  "# The SRD's skills, races and classes (scripts/extensions/PF1_SRD/): generated by srd-import.mjs.\n" +
    stringify(texts, { lineWidth: 100, blockQuote: 'literal' }),
);
console.log(`${skills.length} skills, ${races.length} races, ${classes.length} classes`);
if (report.length) console.log(report.join('\n'));
