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
      max: 20,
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
    // Shields and spiked armor used as weapons come with their armor; the net has no damage.
    if (cost === 'special' || medium === '—') {
      report.push(`weapon left out: ${name}`);
      continue;
    }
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
    texts[`${id}.name`] = name.replace(/\s+/g, ' ');
  }
}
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
      `\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\// --- Writing ----').replace(/ /g, '\\s*')}(?: \\(\\w+\\))?`,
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
  'improved-vital-strike': 'vitalStrike',
  'greater-vital-strike': 'vitalStrike',
};
// A sub-choice: the weapon (proficiency feats, focus, specialization, critical), the skill, the
// school. Each feat's eligible weapons; the attack reads the picks (picksOf).
const PROFICIENT =
  "item.id in proficiencies.weapons || (item.category == 'simple' && proficiency.simple) || (item.category == 'martial' && proficiency.martial)";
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
write('weapons', weapons);
write('armor', armor);
write('gear', gear);
write('feats', feats);
writeFileSync(
  `${PACK}/rules/feat-slots.yaml`,
  '# The feat choices (chapter 5), generated by scripts/extensions/PF1_SRD/srd-import.mjs: a slot a\n' +
    '# feat the character level and race give, each feat eligible when its prerequisites (its data)\n' +
    '# are met. The fighter class has the same eligibility for its bonus feats.\n' +
    stringify(featSlots, { lineWidth: 100 }),
);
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
console.log(
  `${skills.length} skills, ${races.length} races, ${classes.length} classes, ${weapons.length} weapons, ${armor.length} armor, ${gear.length} gear, ${feats.length} feats`,
);
if (report.length) console.log(report.join('\n'));
