// The classical SF SRD (scripts/extensions/ogl-sf-classical/sources/rules/, Open Game Content)
// into the ogl-sf-classical pack:
// - content/skills (Skills): every skill, a cascade skill with its specializations (`cascade`)
//   and every skill with the cascades it belongs to (`groups`: Grav Vehicle is in Aircraft and
//   Vehicle); a skill a career table names but the skill list doesn't (Prospecting) by name only;
// - content/careers (Character Creation, Career Tables): every career whose table the sources
//   hold (a `| Career | …` table, then its sections up to the next heading: rows of that table or
//   tables of their own under a bold caption), with its checks, ranks and rank skills, skill
//   tables, Cash and Material Benefits; the Draft's roll (The Draft) and the Drifter;
// - content/species and content/alien-traits (On Alien Species): the human and the five sample
//   species, their characteristic dice and traits; the traits, with the numbers the pack applies
//   (TRAIT_EFFECTS: natural armor, initiative, a skill at 0, psionics, checks' and damage DMs,
//   the Dexterity halved on land, the great leap);
// - content/psionic-talents (Psionics): the five talents and their learning DMs;
// - content/weapons and content/armor (Equipment): melee and ranged weapons, grenades, heavy
//   weapons and armor with their numbers, and the vehicular turret weapons (vehicle-…);
// - content/gear (Equipment): communicators, computers, software, drugs, explosives, personal
//   devices, sensory aids, shelters, survival equipment, tools, ammunition, weapon accessories;
// - content/robots (Equipment, Robots and Drones): each stat block, its programs as software gear
//   and its integral weapon (in content/weapons, `integral`, no cost);
// - content/vehicles (the common vehicles' pages): chassis, Hull, Structure, armor, speeds,
//   Agility, crew, passengers, cargo, cost and TL, and the skill that drives it;
// - content/ships (Common Vessels): the vessels and small craft, their tons, Hull, Structure,
//   armor, jump, thrust, fuel, cargo, hardpoints, crew, cost and TL;
// - content/ship-weapons (Armaments, Space Combat): turret and bay weapons and missiles, their
//   damage, radiation, cost, TL and attack difficulty by range;
// - the texts of a world's profile values (Worlds: World Size to Starport Class Services);
// - content/trade-goods (Trade and Commerce): the Common Goods and the Trade Goods, their lot
//   (D66), base price, tons available and Purchase and Sale DMs by trade code;
// - their texts (i18n/en/srd.yaml).
// Run it again after changing the sources; it replaces
// those folders and that file.
//
//   node scripts/extensions/ogl-sf-classical/srd-import.mjs

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { stringify } from 'yaml';

const PACK = 'packs/ogl/sf-classical';
const SRD = 'scripts/extensions/ogl-sf-classical/sources/rules';
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const plain = (s) =>
  s
    .replace(/\\\*/g, '*')
    .replace(/\*\*\*(.*?)\*\*\*/g, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    // The SRD's reserved trademark, which the pack doesn't use ("a … campaign" reads "a campaign").
    .replace(/\bCepheus Engine\s+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
// A paragraph of a description: a table stays a table (one row a line, its cells unpadded), a
// "Table: …" caption bold; any other text is joined into one line.
const paragraph = (p) => {
  if (p.trimStart().startsWith('|'))
    return p
      .split('\n')
      .map((l) =>
        /^\|[\s|:-]+\|$/.test(l.trim())
          ? `|${cells(l)
              .map(() => ' --- ')
              .join('|')}|`
          : `| ${cells(l).map(plain).join(' | ')} |`,
      )
      .join('\n');
  const t = plain(p);
  return t.startsWith('Table: ') ? `**${t.slice(7)}**` : t;
};
const read = (prefix) => {
  const f = readdirSync(SRD).find((n) => n.startsWith(prefix));
  return readFileSync(`${SRD}/${f}`, 'utf8').replace(/\r\n/g, '\n');
};
const cells = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());
const texts = {};
const report = [];
const CHARS = { Str: 'str', Dex: 'dex', End: 'end', Int: 'int', Edu: 'edu', Soc: 'soc' };

// --- Skills -------------------------------------------------------------------------------------
const SKILL_ALIASES = {
  'jack-o-trades': 'jack-of-all-trades',
  pilot: 'piloting',
  'jack-of-all-trades-jack-o-trades-or-jot': 'jack-of-all-trades',
};
const skillId = (name) => {
  const s = slug(name.replace(/\(Cascade Skill\)/, ''));
  return SKILL_ALIASES[s] ?? s;
};
const skills = new Map();
{
  const text = read('020_');
  const body = text.slice(text.indexOf('## Skill Descriptions'), text.indexOf('## Gaining New'));
  const parts = body.split(/\n### /).slice(1);
  for (const part of parts) {
    const [head, ...rest] = part.split('\n');
    const name = head.replace(/\(Cascade Skill\)/, '').trim();
    const id = skillId(name);
    const desc = rest.join('\n').trim().split(/\n\n+/).map(paragraph).filter(Boolean).join('\n\n');
    const m = desc.match(/must immediately select one of the following: (.*?)\s*\./);
    const cascade = m
      ? m[1]
          .split(/,\s*(?:or\s+)?|\s+or\s+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map(skillId)
      : [];
    const display = id === 'jack-of-all-trades' ? 'Jack-of-All-Trades' : name;
    skills.set(id, { id, name: display, description: desc, cascade, groups: [] });
  }
  // The cascades each skill belongs to, nested ones included (Vehicle > Aircraft > Grav Vehicle).
  const parentOf = new Map();
  for (const s of skills.values()) for (const c of s.cascade) parentOf.set(c, s.id);
  for (const s of skills.values()) {
    for (let p = parentOf.get(s.id); p; p = parentOf.get(p)) s.groups.push(p);
  }
}

// --- Careers ------------------------------------------------------------------------------------
const careerNames = new Map();
const draft = new Map();
{
  const text = read('003_');
  for (const m of text.matchAll(/^- \*\*(.+?):?\*\*:? (.*)$/gm)) {
    if (text.indexOf(m[0]) > text.indexOf('### Career Descriptions')) careerNames.set(m[1], m[2]);
    if (careerNames.size >= 24) break;
  }
  const d = text.slice(text.indexOf('Table: The Draft'));
  for (const m of d.matchAll(/^\|\s*(\d)\s*\|\s*(.+?)\s*\|$/gm)) {
    draft.set(slug(m[2].replace(/\(.*\)/, '')), Number(m[1]));
    if (draft.size >= 6) break;
  }
}
// The full name of a table's column ("Aerospace Defense" is Aerospace System Defense).
const fullCareer = (col) => {
  const words = col.toLowerCase().split(/\s+/);
  for (const n of careerNames.keys()) {
    const nw = n.toLowerCase().split(/\s+/);
    if (words.every((w) => nw.includes(w))) return n;
  }
  report.push(`career column without a description: ${col}`);
  return col;
};
const check = (s) => {
  const m = s.match(/^(Str|Dex|End|Int|Edu|Soc) (\d+)\+$/);
  return m ? [CHARS[m[1]], Number(m[2])] : ['', 0];
};
const unknownSkills = new Set();
const tableEntry = (s) => {
  const c = s.match(/^\+1 (Str|Dex|End|Int|Edu|Soc)$/);
  if (c) return CHARS[c[1]];
  const id = skillId(s);
  if (!skills.has(id)) unknownSkills.add(s);
  return `skills.${id}`;
};
const benefit = (s) => {
  if (s === '—' || s === '--' || s === '') return '';
  const c = s.match(/^\+1 (Str|Dex|End|Int|Edu|Soc)$/);
  if (c) return CHARS[c[1]];
  return slug(s);
};
const CHECKS = ['Qualifications', 'Survival', 'Commission', 'Advancement', 'Re-enlistment'];
// A table's section, whatever its wording: a row label ("Adv Education") in the one-table layout,
// a bold caption ("**Skills and Training — Personal Development**") when each section has its table.
const SECTIONS = [
  ['Ranks', 'Ranks and Skills'],
  ['Material', 'Material Benefits'],
  ['Cash', 'Cash Benefits'],
  ['Personal Development', 'Personal Development'],
  ['Service', 'Service Skills'],
  ['Specialist', 'Specialist'],
  ['Adv', 'Adv Education'],
];
const sectionOf = (label) => SECTIONS.find(([k]) => label.includes(k))?.[1] ?? label;
// An empty cell: "—" or "--".
const empty = (v) => (v === '--' || v === '' ? '—' : v);
const careers = [];
for (const file of readdirSync(SRD)) {
  const lines = readFileSync(`${SRD}/${file}`, 'utf8').replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    // Cells, not the raw line: a formatter may pad the columns.
    if (
      cells(lines[i])[0] !== 'Career' ||
      plain(cells(lines[i + 2] ?? '')[0] ?? '') !== 'Qualifications'
    )
      continue;
    const cols = cells(lines[i]).slice(1);
    const list = cols.map((col) => {
      const name = fullCareer(col);
      return { id: slug(name), name, description: careerNames.get(name) ?? '', col };
    });
    // Every row up to the next heading: one table holding every section, or a table a section.
    let section = '';
    const tables = {};
    for (let j = i + 1; j < lines.length && !/^#{1,3} /.test(lines[j]); j++) {
      const l = lines[j].trim();
      const caption = l.match(/^\*\*(.+?)\*\*/);
      if (caption && !l.startsWith('|')) {
        section = sectionOf(caption[1]);
        continue;
      }
      if (!l.startsWith('|') || /^\|[\s|:-]+\|$/.test(l)) continue;
      const [label, ...vals] = cells(l).map(plain).map(empty);
      if (/^\d+$/.test(label)) (tables[section] ??= []).push(vals);
      else if (CHECKS.includes(label)) tables[label] = [vals];
      else if (!['Career', 'Rank', 'Roll'].includes(label)) section = sectionOf(label);
    }
    list.forEach((c, k) => {
      const get = (label) => (tables[label]?.[0]?.[k] ?? '—').trim();
      const col = (label) => (tables[label] ?? []).map((r) => (r[k] ?? '—').trim());
      const [qualificationChar, qualificationTarget] = check(get('Qualifications'));
      const [survivalChar, survivalTarget] = check(get('Survival'));
      const [commissionChar, commissionTarget] = check(get('Commission'));
      const [advancementChar, advancementTarget] = check(get('Advancement'));
      const reenlistTarget = Number(get('Re-enlistment').replace('+', '')) || 0;
      const ranks = col('Ranks and Skills');
      const rankTitles = [];
      const rankSkill = [];
      const rankLevel = [];
      let maxRank = 0;
      ranks.forEach((r, n) => {
        if (r !== '—') maxRank = n;
        const m = r.match(/^(.*?)\s*(?:\[(.+?)-(\d)\])?$/);
        rankTitles.push(r === '—' ? '' : m[1]);
        rankSkill.push(m[2] ? tableEntry(m[2]) : '');
        rankLevel.push(m[3] ? Number(m[3]) : 0);
      });
      const fields = {
        qualificationChar,
        qualificationTarget,
        survivalChar,
        survivalTarget,
        commissionChar: commissionChar || 'edu',
        commissionTarget,
        advancementChar: advancementChar || 'edu',
        advancementTarget,
        reenlistTarget,
        draftRoll: draft.get(c.id) ?? 0,
        drifter: c.id === 'drifter',
        maxRank,
        rankSkill,
        rankLevel,
        personal: col('Personal Development').map(tableEntry),
        service: col('Service Skills').map(tableEntry),
        specialist: col('Specialist').map(tableEntry),
        advanced: col('Adv Education').map(tableEntry),
        cash: col('Cash Benefits').map((v) => Number(v.replace(/,/g, '')) || 0),
        benefits: col('Material Benefits').map(benefit),
      };
      careers.push({ ...c, fields, rankTitles });
    });
  }
}
// The share of medical care an employer pays (Medical Care, Table: Medical Bills): the percent on
// 2D6 + rank of 4+, 8+ and 12+, by career.
{
  const text = read('003_');
  const rows = text
    .slice(text.indexOf('Table: Medical Bills'))
    .split('\n')
    .filter((l) => l.startsWith('|'));
  for (const l of rows.slice(2)) {
    const [names, ...pcts] = cells(l);
    const share = pcts.map((p) => Number(p.replace('%', '')));
    for (const name of names.split(/,\s*/)) {
      const c = careers.find((x) => x.name === name);
      if (c) c.fields.medicalBills = share;
      else report.push(`medical bills for an unknown career: ${name}`);
    }
  }
  for (const c of careers) if (!c.fields.medicalBills) report.push(`no medical bills: ${c.name}`);
}
for (const name of unknownSkills) {
  const id = skillId(name);
  skills.set(id, { id, name, description: '', cascade: [], groups: [] });
  report.push(`skill named by a career table, not in the skill list: ${name}`);
}

// --- Species and alien traits -------------------------------------------------------------------
const traits = new Map();
{
  const text = read('003_');
  const t = text.slice(text.indexOf('### Alien Species Trait Descriptions'));
  for (const m of t.matchAll(/^- \*\*(.+?):?\*\*:?[\s\u00a0]+(.*)$/gm)) {
    const id = slug(m[1].replace(/\(Characteristic\)/, ''));
    traits.set(id, { id, name: m[1], description: plain(m[2]) });
  }
}
// The traits the pack applies: natural armor, initiative, a skill at level 0, psionics, a DM to
// some skills' checks, to swimming checks, to a natural weapon's damage, to initiative in extreme
// cold, the Dexterity halved on land, the great leap.
const TRAIT_EFFECTS = {
  amphibious: { landDexHalved: true },
  armored: { naturalArmor: 1 },
  'cold-blooded': { coldInitiative: -2 },
  'fast-metabolism': { initiative: 2 },
  'slow-metabolism': { initiative: -2 },
  flyer: { skill: 'skills.athletics' },
  'great-leaper': { skill: 'skills.athletics', leaper: true },
  'natural-pilot': { checkDm: 2, checkSkills: ['skills.piloting', 'skills.navigation'] },
  'natural-swimmer': { swimmingDm: 2 },
  'natural-weapon': { skill: 'skills.natural-weapons', naturalWeaponDamage: 1 },
  psionic: { psionic: true },
  'anti-psionic': { antiPsionic: true },
};
// The species (On Alien Species, Game Mechanics), as data: each characteristic's dice (2D6 when
// not given) and traits. Speeds are traits here (Fast Speed, Slow Speed), by name.
const SPECIES = [
  { id: 'human', name: 'Human', dice: {}, traits: [] },
  {
    id: 'avian',
    name: 'Avian',
    dice: { str: '1d6', dex: '3d6', end: '1d6' },
    traits: ['flyer', 'low-gravity-adaptation', 'natural-pilot', 'slow-speed', 'small'],
  },
  { id: 'esper', name: 'Esper', dice: {}, traits: ['psionic'] },
  {
    id: 'insectan',
    name: 'Insectan',
    dice: { dex: '2d6+2' },
    traits: [
      'armored',
      'bad-first-impression',
      'caste',
      'cold-blooded',
      'fast-speed',
      'great-leaper',
      'hive-mentality',
    ],
  },
  {
    id: 'merfolk',
    name: 'Merfolk',
    dice: {},
    traits: ['amphibious', 'aquatic', 'natural-swimmer', 'water-dependent'],
  },
  {
    id: 'reptilian',
    name: 'Reptilian',
    dice: { str: '2d6+1', dex: '2d6+1', end: '2d6-2' },
    traits: [
      'anti-psionic',
      'fast-speed',
      'heat-endurance',
      'low-light-vision',
      'natural-weapon',
      'low-gravity-adaptation',
    ],
  },
];
traits.set('fast-speed', { id: 'fast-speed', name: 'Fast Speed', description: '' });
traits.set('slow-speed', { id: 'slow-speed', name: 'Slow Speed', description: '' });
const speciesText = {};
{
  const text = read('003_');
  speciesText.human = plain(text.slice(text.indexOf('## On Alien Species')).split('\n\n')[1]);
  for (const [h, id] of [
    ['Avians', 'avian'],
    ['Espers', 'esper'],
    ['Insectans', 'insectan'],
    ['Merfolk', 'merfolk'],
    ['Reptilians', 'reptilian'],
  ]) {
    const s = text.slice(text.indexOf(`### ${h}\n`));
    const paras = s.split(/\n\n+/);
    speciesText[id] = [plain(paras[1]), plain(paras[3])].join('\n\n');
  }
}

// --- Psionic talents ----------------------------------------------------------------------------
const TALENTS = { awareness: 1, clairvoyance: 3, telekinesis: 2, telepathy: 4, teleportation: 0 };
const talentText = {};
{
  const text = read('018_');
  for (const id of Object.keys(TALENTS)) {
    const name = id[0].toUpperCase() + id.slice(1);
    const s = text.slice(text.indexOf(`## ${name}\n`) + name.length + 4);
    const end = s.search(/\n#{2,3} /);
    talentText[id] = s
      .slice(0, end)
      .trim()
      .split(/\n\n+/)
      .filter((p) => !p.startsWith('|') && !p.startsWith('Table:'))
      .map(paragraph)
      .join('\n\n');
  }
}

// --- Weapons and armor --------------------------------------------------------------------------
const weapons = [];
const armor = [];
const credits = (s) => {
  const v = s.replace(/^Cr|,/g, '');
  return /^\d+$/.test(v) ? Number(v) : undefined;
};
const tl = (s) => (/^\d+$/.test(s) ? Number(s) : undefined);
// A weight in kg: "1.5", "15 kg", "250g", "3kg"; "—" for none.
const kg = (s = '') => {
  const m = s.replace(/,/g, '').match(/^([\d.]+)\s*(kg|g)?$/);
  if (!m) return undefined;
  return m[2] === 'g' ? Number(m[1]) / 1000 : Number(m[1]);
};
const dice = (s) => {
  const m = s.match(/^(\d+)D6$/i);
  return m ? `${m[1]}d6` : undefined;
};
const descriptions = (text) => {
  const out = {};
  for (const m of text.matchAll(/^- \*\*(.+?)\*\* (.*)$/gm)) out[m[1]] = plain(m[2]);
  return out;
};
const tableRows = (text, title) => {
  const i = text.indexOf(`Table: ${title}`);
  if (i < 0) return [];
  const lines = text.slice(i).split('\n').slice(2);
  const rows = [];
  for (const l of lines.slice(2)) {
    if (!l.startsWith('|')) break;
    rows.push(cells(l));
  }
  return rows;
};
const RANGED_SKILL = (name, range, type) => {
  if (/^(Bow|Crossbow)$/.test(name)) return 'skills.archery';
  if (/Shotgun/.test(name)) return 'skills.shotgun';
  if (type === 'E')
    return /pistol/.test(range) && /Pistol/.test(name)
      ? 'skills.energy-pistol'
      : 'skills.energy-rifle';
  return /pistol/.test(range) || /Revolver/.test(name) ? 'skills.slug-pistol' : 'skills.slug-rifle';
};
const MELEE_SKILL = {
  B: 'skills.bludgeoning-weapons',
  P: 'skills.piercing-weapons',
  S: 'skills.slashing-weapons',
};
{
  const text = read('005_');
  const desc = descriptions(text);
  for (const r of tableRows(text, 'Common Melee Personal Weapons')) {
    const [name, t, cost, wgt, range, dmg, type] = r;
    const thrown = /thrown/.test(range);
    weapons.push({
      id: slug(name),
      name,
      description: desc[name] ?? '',
      fields: {
        weaponType: 'melee',
        skill: name === 'Unarmed Strike' ? 'skills.natural-weapons' : MELEE_SKILL[type[0]],
        damage: dice(dmg),
        range: /extended/.test(range) ? 'extended-reach' : 'close-quarters',
        thrown,
        damageType: type,
        cost: credits(cost),
        weight: kg(wgt),
        technologyLevel: tl(t),
      },
    });
  }
  for (const r of tableRows(text, 'Common Personal Ranged Weapons')) {
    const [name, t, cost, wgt, rof, range, dmg, type, recoil] = r;
    weapons.push({
      id: slug(name),
      name,
      description: desc[name] ?? '',
      fields: {
        weaponType: 'ranged',
        skill: RANGED_SKILL(name, range, type),
        damage: dice(dmg),
        range: slug(range.replace(/^ranged \((.*)\)$/, '$1')),
        rateOfFire: rof,
        recoil: recoil === 'Yes',
        damageType: type,
        cost: credits(cost),
        weight: kg(wgt),
        technologyLevel: tl(t),
      },
    });
  }
  // Grenades: thrown (Athletics) or from a launcher; the frag grenade's damage at 3 m.
  const g = text.slice(text.indexOf('### Grenades'));
  for (const r of tableRows(g, 'Ranged Weapon Accessories')) {
    const [name, t, cost, wgt, dmg] = r;
    weapons.push({
      id: `${slug(name)}-grenade`,
      name: `${name} Grenade`,
      description: desc[name] ?? '',
      fields: {
        weaponType: 'thrown',
        skill: 'skills.athletics',
        damage: dice(dmg.split('/')[0]) ?? (/^(\d+)D6 stun/.test(dmg) ? undefined : undefined),
        range: 'thrown',
        cost: credits(cost),
        weight: kg(wgt),
        technologyLevel: tl(t),
      },
    });
  }
  for (const r of tableRows(text, 'Common Heavy Weapons')) {
    const [name, t, cost, wgt, rof, range, dmg, recoil] = r;
    const key = Object.keys(desc).find((k) => k === name || k.startsWith(`${name} (`));
    weapons.push({
      id: slug(name),
      name,
      description: key ? desc[key] : '',
      fields: {
        weaponType: 'heavy',
        skill: 'skills.heavy-weapons',
        damage: dice(dmg),
        range: slug(range.replace(/^ranged \((.*)\)$/, '$1')),
        rateOfFire: rof,
        recoil: recoil === 'Yes',
        cost: credits(cost),
        weight: kg(wgt),
        technologyLevel: tl(t),
      },
    });
  }
  const adesc = {};
  for (const [k, v] of Object.entries(desc)) adesc[k.replace(/ \(TL \d+\)$/, '')] = v;
  adesc['Hostile Env Vacc Suit'] = adesc['Hostile Environment Vacc Suit'];
  for (const r of tableRows(text, 'Common Personal Armor')) {
    const [name, t, ar, cost, wgt, skill] = r;
    const [p, l] = ar.replace(/\\?\*/g, '').split('/');
    armor.push({
      id: slug(name),
      name,
      description: adesc[name] ?? '',
      fields: {
        protection: Number(p),
        ...(l === undefined ? {} : { protectionLaser: Number(l) }),
        skill: skill === '—' ? undefined : `skills.${skillId(skill)}`,
        cost: credits(cost),
        weight: kg(wgt),
        technologyLevel: tl(t),
      },
    });
  }
}

// --- Equipment ----------------------------------------------------------------------------------
// The chapter's other tables, as gear: each section's first table and its described items. The
// robots (stat blocks, below) are their own type; the vehicles are left out.
// A described item by its table name: exact, without a plural's s, or the description's name
// a prefix of it ("Medicinal Slow" for Medicinal Slow Drug).
const findDesc = (desc, name) =>
  desc[name] ??
  desc[name.replace(/s$/, '')] ??
  Object.entries(desc).find(([k]) => name.startsWith(`${k} `))?.[1];
const gear = [];
{
  const text = read('005_');
  // A section (## or ###) up to the next heading of its level or above.
  const section = (heading) => {
    const i = text.indexOf(`\n${heading}\n`);
    if (i < 0) throw new Error(`no section ${heading}`);
    const level = heading.match(/^#+/)[0].length;
    const rest = text.slice(i + heading.length + 2);
    const end = rest.search(new RegExp(`\\n#{1,${level}} `));
    return end < 0 ? rest : rest.slice(0, end);
  };
  // A section's first table: its rows as cells, an empty first cell continuing the row above.
  const firstTable = (body) => {
    const lines = body.split('\n');
    const start = lines.findIndex((l) => l.startsWith('|'));
    const rows = [];
    for (const l of lines.slice(start + 2)) {
      if (!l.startsWith('|')) break;
      rows.push(cells(l));
    }
    return rows;
  };
  // Described items, "- **Name** text", by name; a name's "(TL n)" or "(abbreviation)" dropped.
  const described = (body) => {
    const out = {};
    for (const m of body.matchAll(/^- \*\*(.+?):?\*\*:? (.*)$/gm)) {
      out[m[1].replace(/\s*\(.*\)$/, '')] = {
        text: plain(m[2]),
        tl: m[1].match(/\(TL (\d+)\)/)?.[1],
      };
    }
    return out;
  };
  const add = (category, name, fields, desc, id = slug(name)) => {
    const d = findDesc(desc, name);
    if (!d) report.push(`gear without a description: ${name}`);
    gear.push({ id, name, description: d?.text ?? '', fields: { category, ...fields } });
  };
  // Name, TL, cost, weight tables.
  for (const [heading, category] of [
    ['## Communicators', 'communicator'],
    ['## Drugs', 'drug'],
    ['## Personal Devices', 'personal-device'],
    ['## Sensory Aids', 'sensory-aid'],
    ['## Shelters', 'shelter'],
    ['## Survival Equipment', 'survival'],
    ['## Tools', 'tool'],
  ]) {
    const body = section(heading);
    const desc = described(body);
    for (const [name, t, cost, wgt] of firstTable(body)) {
      add(
        category,
        name,
        { cost: credits(cost.replace(/\+$/, '')), weight: kg(wgt), technologyLevel: tl(t) },
        desc,
      );
    }
  }
  // Computers: one by TL (its Model the rating), the terminal and the options.
  {
    const body = section('## Computers');
    for (const [t, model, mass, cost] of firstTable(body)) {
      const n = t.replace('TL ', '');
      gear.push({
        id: `computer-tl${n}`,
        name: `Computer (${t})`,
        description: '',
        fields: {
          category: 'computer',
          rating: Number(model.replace('Model ', '')),
          cost: credits(cost),
          weight: kg(mass),
          technologyLevel: Number(n),
        },
      });
    }
    const desc = described(body);
    add(
      'computer',
      'Computer Terminal',
      { technologyLevel: tl(desc['Computer Terminal'].tl) },
      desc,
    );
    const opts = described(section('### Computer Options'));
    for (const name of ['Data Display/Recorder', 'Data Wafer'])
      add('computer-option', name, { technologyLevel: tl(opts[name].tl) }, opts);
  }
  // Software: one item a rating ("Security/1"), its description the program's and the rating's.
  {
    let program = '';
    let general = '';
    for (const [name, rating, t, cost, about] of firstTable(section('### Computer Software'))) {
      if (name) [program, general] = [name, plain(about)];
      const r = rating.replace('+', '');
      const own = name ? '' : plain(about);
      const fullName = /^\d+$/.test(r) ? `${program}/${r}` : program;
      gear.push({
        id: `software-${slug(fullName)}`,
        name: fullName,
        description: [general, own].filter(Boolean).join('\n\n'),
        fields: {
          category: 'software',
          rating: /^\d+$/.test(r) ? Number(r) : undefined,
          cost: cost === 'Included' ? 0 : credits(cost.replace(/ to .*/, '')),
          technologyLevel: tl(t),
        },
      });
    }
  }
  // Explosives: damage dice (times a multiplier) and radius.
  {
    const body = section('## Explosives');
    const desc = described(body);
    for (const [name, t, dmg, radius, cost] of firstTable(body)) {
      const m = dmg.match(/^(\d+D6)(?: x (\d+))?$/);
      add(
        'explosive',
        name,
        {
          damage: dice(m[1]),
          damageMultiplier: m[2] ? Number(m[2]) : undefined,
          radius: dice(radius.replace(/ meters$/, '')),
          cost: credits(cost),
          technologyLevel: tl(t),
        },
        desc,
      );
    }
  }
  // Ammunition: a weapon's, its rounds.
  const weaponIds = new Set(weapons.map((w) => w.id));
  for (const title of ['Common Ranged Ammunition', 'Common Heavy Weapon Ammunition']) {
    for (const [name, t, cost, wgt, rounds] of tableRows(text, title)) {
      const w = slug(name);
      if (!weaponIds.has(w)) report.push(`ammunition for an unknown weapon: ${name}`);
      gear.push({
        id: `ammunition-${w}`,
        name: `${name} Ammunition`,
        description: '',
        fields: {
          category: 'ammunition',
          weapon: weaponIds.has(w) ? `weapons.${w}` : undefined,
          rounds,
          cost: credits(cost),
          weight: kg(wgt),
          technologyLevel: tl(t),
        },
      });
    }
  }
  // Ranged weapon accessories (the first table of that title: the grenades share it).
  {
    const desc = described(section('#### Ranged Weapon Options'));
    for (const [name, t, cost, wgt] of tableRows(text, 'Ranged Weapon Accessories'))
      add(
        'weapon-accessory',
        name,
        { cost: credits(cost), weight: kg(wgt), technologyLevel: tl(t) },
        desc,
        `accessory-${slug(name)}`,
      );
  }
}

// --- Robots and drones ---------------------------------------------------------------------------
// Each stat block (Robots and Drones): characteristics (a drone has no Int, Edu or Soc), Hull and
// Structure, armor, size (Huge, Tiny), programs (Intellect, Expert … with their rating), its
// weapon (an integral weapon, written as a weapon of its own; "Any gun": the owner's pick), price
// and TL. The section's opening paragraphs are the type's text.
const robots = [];
// A stat block's number after its label ("Hull 2").
const statNum = (t, name) => {
  const m = t.match(new RegExp(`${name} (\\d+)`));
  return m ? Number(m[1]) : undefined;
};
{
  const all = read('005');
  const sec = all.slice(
    all.indexOf('## Robots and Drones'),
    all.indexOf('### Robot and Drone Options'),
  );
  const blocks = sec.split(/\n(?=-? ?\*\*[A-Z][A-Za-z ]+ \(TL \d+\)\*\*)/).slice(1);
  for (const b of blocks) {
    const head = b.match(/\*\*([A-Za-z ]+) \(TL (\d+)\)\*\*\s*([^\n]*)/);
    const [, name, techLevel, description] = head;
    const id = slug(name);
    const traitLine = (b.match(/\*\*Traits\*\*:\s*([^\n]*)/) ?? [])[1] ?? '';
    const weapon = (b.match(/\*\*Weapons\*\*:\s*([^\n]*)/) ?? [])[1] ?? '';
    const price = (b.match(/\*\*Price\*\*:\s*Cr([\d,]+)/) ?? [])[1];
    const programs = [
      ...traitLine.matchAll(/(Intellect|Expert[A-Za-z ()]*|Medicine|Translator)\/(\d)/g),
    ].map(([, prog, r]) =>
      prog === 'Intellect'
        ? `gear.software-intellect-${r}`
        : prog === 'Translator'
          ? `gear.software-translator-${r}`
          : `gear.software-expert-${r}`,
    );
    const fields = {
      kind: /Intelligence \d/.test(b) ? 'robot' : 'drone',
      str: statNum(b, 'Strength'),
      dex: statNum(b, 'Dexterity'),
      int: statNum(b, 'Intelligence'),
      edu: statNum(b, 'Education'),
      soc: statNum(b, 'Social Standing'),
      hull: statNum(b, 'Hull'),
      structure: statNum(b, 'Structure'),
      armor: statNum(traitLine, 'Armor') ?? 0,
      size: /\bHuge\b/.test(traitLine) ? 'huge' : /\bTiny\b/.test(traitLine) ? 'tiny' : undefined,
      programs: programs.length ? [...new Set(programs)] : undefined,
      anyGun: /Any gun/.test(weapon) || undefined,
      cost: price ? Number(price.replace(/,/g, '')) : undefined,
      technologyLevel: Number(techLevel),
    };
    const w = weapon.match(/^([A-Za-z ]+) \(([A-Za-z ]+), (\d+D6) damage\)/);
    if (w) {
      const wid = slug(w[1]).startsWith('robot-') ? slug(w[1]) : `robot-${slug(w[1])}`;
      if (!weapons.some((x) => x.id === wid))
        weapons.push({
          id: wid,
          name: w[1],
          description: `An integral weapon of robots (${name}).`,
          fields: {
            weaponType: 'melee',
            skill: `skills.${slug(w[2])}`,
            damage: w[3].toLowerCase(),
            range: 'close-quarters',
            integral: true,
          },
        });
      fields.weapon = `weapons.${wid}`;
    }
    robots.push({ id, name, description: plain(description), traits: plain(traitLine), fields });
  }
  if (robots.length !== 7) report.push(`robots: ${robots.length} read, 7 expected`);
}

// --- Vehicles -----------------------------------------------------------------------------------
// The common vehicles (Common Aircraft, Grav Vehicles, Ground Vehicles, Watercraft, Uncommon
// Vehicles): each section's opening paragraph gives its chassis (open or closed, tons, Hull,
// Structure and armor; a large ship's personal-combat scale), speeds, Agility DM, crew, cargo and
// cost. The passengers are counted by hand (the SRD words them in many ways); the skill is the
// pack's pick by propulsion (the stagecoach's, drawn by beasts: Riding). The text is the text.
const vehicles = [];
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10 };
const wordNum = (w) => (w in WORDS ? WORDS[w] : Number(w));
const VEHICLE_SKILL = {
  biplane: 'winged-aircraft',
  helicopter: 'rotor-aircraft',
  'twin-engine-jet': 'winged-aircraft',
  'afv-tracked': 'tracked-vehicle',
  'atv-tracked': 'tracked-vehicle',
  'ground-car': 'wheeled-vehicle',
  stagecoach: 'riding',
  van: 'wheeled-vehicle',
  destroyer: 'ocean-ships',
  hovercraft: 'rotor-aircraft',
  'motor-boat': 'motorboats',
  steamship: 'ocean-ships',
  submersible: 'submarine',
  'tunnel-boring-machine': 'mole',
};
const PASSENGERS = {
  biplane: 1,
  helicopter: 7,
  'twin-engine-jet': 7,
  'air-raft': 3,
  'g-carrier': 12,
  'grav-bike': 0,
  'grav-floater': 0,
  'grav-tank': 12,
  speeder: 1,
  'afv-tracked': 6,
  'atv-tracked': 7,
  'ground-car': 4,
  stagecoach: 6,
  van: 1,
  destroyer: 40,
  hovercraft: 15,
  'motor-boat': 8,
  steamship: 10,
  submersible: 10,
  'tunnel-boring-machine': 1,
};
// "KCr30,580" (the Grav Floater) is KCr30.580, as its design table's total says.
const VEHICLE_COST = { 'grav-floater': 30580 };
for (const [file, category] of [
  ['006', 'aircraft'],
  ['007', 'grav'],
  ['008', 'ground'],
  ['010', 'watercraft'],
  ['013', 'uncommon'],
]) {
  for (const sec of read(file)
    .split(/\n(?=## TL\d+ )/)
    .slice(1)) {
    const [, techLevel, name] = sec.match(/^## TL(\d+) ([^\n]+)/);
    const id = slug(name);
    const body = sec.slice(
      sec.indexOf('\n'),
      sec.includes('Table:') ? sec.indexOf('Table:') : undefined,
    );
    const p = body.trim().split(/\n\s*\n/)[0];
    const m = (re) => p.match(re);
    const chassis = m(
      /\b(open|closed) ([a-z0-9.]+)-ton chassis \((\d+) Hull, (\d+) Structure[^)]*?Armor (\d+)\)/i,
    );
    if (!chassis) {
      report.push(`vehicle ${name}: no chassis`);
      continue;
    }
    const speed = (label) => {
      const x = m(new RegExp(`${label} of ([\\d,.]+) ?(kph|meters/hour)`));
      if (!x) return undefined;
      const v = Number(x[1].replace(/,/g, ''));
      return x[2] === 'kph' ? v : v / 1000;
    };
    const agility = m(/Agili+ty DM of ([+\-–−]?\d+)/);
    const crew = m(/crew of ([a-z0-9]+)/i);
    const cargo = m(/Cargo capacity is ([\d,.]+) (kiloliters|liters|tons)/);
    const cost = m(/costs (K?)Cr([\d,.]+)/);
    const fields = {
      category,
      skill: `skills.${VEHICLE_SKILL[id] ?? (category === 'grav' ? 'grav-vehicle' : '')}`,
      open: chassis[1].toLowerCase() === 'open',
      tons: wordNum(chassis[2]),
      hull: Number(chassis[3]),
      structure: Number(chassis[4]),
      armor: Number(chassis[5]),
      topSpeed: speed('top speed'),
      cruiseSpeed: speed('cruising speed'),
      agility: agility ? Number(agility[1].replace(/[–−]/, '-')) : undefined,
      crew: crew ? wordNum(crew[1]) : undefined,
      passengers: PASSENGERS[id],
      cargo: cargo ? Number(cargo[1].replace(/,/g, '')) : undefined,
      cargoUnit: cargo ? cargo[2] : undefined,
      cost:
        VEHICLE_COST[id] ??
        (cost ? Math.round(Number(cost[2].replace(/,/g, '')) * (cost[1] ? 1000 : 1)) : undefined),
      technologyLevel: Number(techLevel),
    };
    for (const k of ['tons', 'crew'])
      if (Number.isNaN(fields[k])) report.push(`vehicle ${name}: ${k} unread`);
    if (fields.skill === 'skills.') report.push(`vehicle ${name}: no skill`);
    if (fields.passengers === undefined) report.push(`vehicle ${name}: no passengers`);
    vehicles.push({ id, name, description: plain(body.trim()), fields });
  }
}
if (vehicles.length !== 20) report.push(`vehicles: ${vehicles.length} read, 20 expected`);

// --- Spacecraft ---------------------------------------------------------------------------------
// The common vessels and small craft (Common Vessels): each section's opening paragraph gives its
// hull (tons, Hull, Structure), jump and thrust, fuel, hardpoints, cargo, armor, crew and cost.
// The passengers stay in the text (the SRD words them in many ways). The text is the text.
const ships = [];
const NUMBER_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  fifty: 50,
};
const countWord = (w) =>
  w.toLowerCase() in NUMBER_WORDS ? NUMBER_WORDS[w.toLowerCase()] : Number(w);
for (const sec of read('009')
  .split(/\n(?=##+ TL ?\d+ )/)
  .slice(1)) {
  const [, techLevel, name] = sec.match(/^##+ TL ?(\d+) ([^\n]+)/);
  const id = slug(name.replace(/’/g, ''));
  const body = sec.slice(
    sec.indexOf('\n'),
    sec.includes('Table:') ? sec.indexOf('Table:') : undefined,
  );
  const p = body.trim().split(/\n\s*\n/)[0];
  const m = (re) => p.match(re);
  const hull = m(/([\d,]+)-ton hull \((\d+) Hull, (\d+) Structure/);
  if (!hull) {
    report.push(`ship ${name}: no hull`);
    continue;
  }
  const jump = m(/Jump-(\d)/);
  const thrust = m(/(\d+)-G acceleration/);
  const fuel = m(/Fuel tankage of ([\d.,]+) tons/);
  const hardpoints = m(/has (no|[a-z0-9]+) hardpoints?/i);
  const cargo = m(/Cargo capacity is ([\d.,]+) tons/);
  const armorMatch = m(/armored with [^(.]*\((\d+) points?\)/);
  const crew = m(/crew of ([a-z0-9]+)/i);
  const cost = m(/costs MCr([\d.,]+)/);
  const fields = {
    tons: Number(hull[1].replace(/,/g, '')),
    hull: Number(hull[2]),
    structure: Number(hull[3]),
    armor: armorMatch ? Number(armorMatch[1]) : 0,
    jump: jump ? Number(jump[1]) : 0,
    thrust: thrust ? Number(thrust[1]) : undefined,
    fuel: fuel ? Number(fuel[1].replace(/,/g, '')) : undefined,
    cargo: cargo ? Number(cargo[1].replace(/,/g, '')) : 0,
    hardpoints: hardpoints ? (hardpoints[1] === 'no' ? 0 : countWord(hardpoints[1])) : 0,
    crew: crew ? countWord(crew[1]) : undefined,
    cost: cost ? Math.round(Number(cost[1].replace(/,/g, '')) * 1e6) : undefined,
    technologyLevel: Number(techLevel),
  };
  for (const k of ['hardpoints', 'crew'])
    if (Number.isNaN(fields[k])) report.push(`ship ${name}: ${k} unread`);
  ships.push({ id, name, description: plain(body.trim()), fields });
}
if (ships.length !== 24) report.push(`ships: ${ships.length} read, 24 expected`);

// --- Ship weapons -------------------------------------------------------------------------------
// The turret and bay weapons and the missiles (Ship Design, Armaments): mount, damage, the
// radiation crew hit, meson guns ignoring armor, the pulse laser's DM -2, cost and TL; each beam's
// attack difficulty by range (Space Combat Attack Difficulties by Weapon Type; -99: no attack at
// that range). Launchers fire missiles, which can't be used at Adjacent or Close range; a smart
// missile always hits on 8+. The beam laser is in the difficulties and the notes, not the table:
// its damage comes from Scaling Damage, and it has no cost or TL here.
const shipWeapons = [];
// The number of D6 in "3D6 + radiation hit"; a cost in MCr as credits.
const d6Count = (d) => (d.match(/(\d+)D6/) ?? [])[1];
const megaCredits = (c) => (/^[\d.]+$/.test(c) ? Math.round(Number(c) * 1e6) : undefined);
{
  const design = read('011');
  const combat = read('022');
  const DIFF = { Routine: 2, Average: 0, Difficult: -2, 'Very Difficult': -4, '—': -99 };
  const rangeDms = new Map(
    tableRows(combat, 'Space Combat Attack Difficulties by Weapon Type').map(([w, ...r]) => [
      w,
      r.map((d) => DIFF[d] ?? -99),
    ]),
  );
  const missileRanges = [-99, -99, 0, 0, 0, 0, 0];
  for (const [name, techLevel, , damage, cost] of tableRows(design, 'Turret Weapons'))
    shipWeapons.push({ name, mount: 'turret', tl: techLevel, damage, cost });
  shipWeapons.push({ name: 'Beam Laser', mount: 'turret' });
  for (const [name, techLevel, , damage, cost] of tableRows(design, 'Bay Weapons'))
    shipWeapons.push({ name, mount: 'bay', tl: techLevel, damage, cost });
  for (const [name, techLevel, damage, cost] of tableRows(design, 'Missile Types'))
    shipWeapons.push({
      name: `${name} Missile`,
      mount: 'missile',
      tl: techLevel,
      damage,
      cost: Number(cost.replace(/[^\d]/g, '')),
    });
  // Against a personal-scale target (Scaling Damage): the dice, times 50 (a sandcaster's 8D6 as
  // is), and 4D6x10 rads for some. The beam laser's ship damage is its dice there (1D6).
  const scaling = new Map(tableRows(combat, 'Scaling Damage').map(([w, d]) => [w, d]));
  for (const w of shipWeapons) {
    const base = w.name.replace(/ Missile$/, '');
    const twin = shipWeapons.filter((x) => x.name === w.name).length > 1;
    const personal =
      scaling.get(twin ? `${w.name} (${w.mount})` : w.name) ?? scaling.get(`${w.name} (bay)`);
    if (twin && w.mount === 'bay') w.label = `${w.name} (Bay)`;
    w.id = slug(
      w.mount === 'bay' && shipWeapons.some((x) => x.mount === 'turret' && x.name === w.name)
        ? `${w.name} bay`
        : w.name,
    );
    const launcher = /^Missile (Rack|Bank)$/.test(w.name);
    w.fields = {
      mount: w.mount,
      damage:
        w.damage && d6Count(w.damage)
          ? `${d6Count(w.damage)}d6`
          : !w.damage && personal && d6Count(personal)
            ? `${d6Count(personal)}d6`
            : undefined,
      personalDamage: personal && d6Count(personal) ? `${d6Count(personal)}d6` : undefined,
      personalMultiplier: personal && /x50/.test(personal) ? 50 : undefined,
      personalRads: (personal && /rads/.test(personal)) || undefined,
      radiation:
        /radi?a?tion/.test(w.damage ?? '') || /Fusion Gun|Meson Gun/.test(w.name) || undefined,
      ignoresArmor: /Meson Gun/.test(w.name) || undefined,
      attackDm: w.name === 'Pulse Laser' ? -2 : undefined,
      // A sandcaster's attack (Special Weapon Rules): 1 point of damage.
      fixedDamage: w.name === 'Sandcaster' ? 1 : undefined,
      launcher: launcher || undefined,
      missileToHit: base === 'Smart' ? 8 : undefined,
      rangeDms: w.mount === 'missile' ? undefined : launcher ? missileRanges : rangeDms.get(w.name),
      cost: typeof w.cost === 'number' ? w.cost : w.cost ? megaCredits(w.cost) : undefined,
      technologyLevel: w.tl ? Number(w.tl) : undefined,
    };
    if (w.mount !== 'missile' && !w.fields.rangeDms)
      report.push(`ship weapon ${w.name}: no ranges`);
  }
  if (shipWeapons.length !== 12)
    report.push(`ship weapons: ${shipWeapons.length} read, 12 expected`);
}

// --- Vehicular weapons --------------------------------------------------------------------------
// The Vehicle Design System's turret weapons (Vehicular Turret Weapons), as heavy weapons (Heavy
// Weapons skill) mounted on vehicles: range category, damage, rate of fire, radius in meters,
// recoil, cost, spaces and TL; a pulse weapon's DM -2 and a meson weapon ignoring armor (Special Weapon
// Rules). The missile rack has neither range nor damage: its missiles' are.
{
  const VDS_RANGE = {
    'ranged (rifle)': 'rifle',
    'ranged (very long)': 'very-long',
    'ranged (v long)': 'very-long',
    'ranged (distant)': 'distant',
    'ranged (v distant)': 'very-distant',
    'ranged (extreme)': 'extreme',
    'ranged (continental)': 'continental',
  };
  // Vehicular Weapon Ammunition: the design's ammunition (`design.ammo.*`) each weapon fires.
  const VDS_AMMO = {
    'Artillery Gun': 'artilleryGun',
    Autocannon: 'autocannon',
    'Ballista/Catapult': 'ballista',
    'Gauss Cannon': 'gaussCannon',
    Howitzer: 'howitzer',
    'Machine Gun': 'machineGun',
    'Mass Driver': 'massDriver',
    Mortar: 'mortar',
    Railgun: 'railgun',
    'Rocket Artillery': 'rocketArtillery',
  };
  let count = 0;
  for (const [name, techLevel, price, spaces, rof, range, damage, radius, recoil] of tableRows(
    read('014'),
    'Vehicular Turret Weapons',
  )) {
    // The missile rack: its range and damage are its missiles' (`launch-vehicle-munition`).
    const rack = name === 'Missile Rack';
    const category = rack ? undefined : VDS_RANGE[range];
    if (!category && !rack) {
      report.push(`vehicular weapon ${name}: range ${range}`);
      continue;
    }
    count++;
    weapons.push({
      id: `vehicle-${slug(name)}`,
      name,
      fields: {
        weaponType: 'heavy',
        skill: 'skills.heavy-weapons',
        range: category,
        damage: rack ? undefined : damage.toLowerCase(),
        rateOfFire: rof,
        radius: radius.match(/([\d.]+)m/) ? Number(radius.match(/([\d.]+)m/)[1]) : undefined,
        recoil: recoil === 'Yes' || undefined,
        attackDm: /Pulse/.test(name) ? -2 : undefined,
        ignoresArmor: /Meson/.test(name) || undefined,
        vehicleMounted: true,
        ammo: VDS_AMMO[name.replace(/-TL.*$/, '').trim()],
        laserGuided: /^(Mortar|Howitzer|Artillery Gun|Autocannon)\b/.test(name) || undefined,
        cost: Number(price.replace(/[^\d]/g, '')),
        spaces: Number(spaces),
        technologyLevel: Number(techLevel),
      },
    });
  }
  if (count !== 76) report.push(`vehicular weapons: ${count} read, 76 expected`);
}

// --- Trade goods --------------------------------------------------------------------------------
// The Common Goods (lots 1 to 6) and the Trade Goods (lots 11 to 66, the D66 roll) of Trade and
// Commerce: base price, tons available (dice times 5 or not), and the Purchase and Sale DMs by
// trade code. Lots 61-65 are illegal (black market only); lot 66 is unusual cargo, which has no
// numbers.
// A Trade Goods table's tons ("2D6x5") and DMs ("Ht +2, In +3").
const tradeTons = (t) => {
  const m = /^(\d)D6(?:x(\d+))?$/.exec(t.replace(/\s/g, ''));
  return m ? { tons: `${m[1]}d6`, tonsMultiplier: m[2] ? Number(m[2]) : undefined } : {};
};
const tradeDms = (t) => {
  const out = { codes: [], dms: [] };
  for (const m of t.matchAll(/([A-Z][a-z])\s*\+(\d+)/g)) {
    out.codes.push(m[1].toLowerCase());
    out.dms.push(Number(m[2]));
  }
  return out;
};
const tradeGoods = [];
{
  const src = read('012_');
  const lines = src.split('\n');
  const table = (caption) => {
    const at = lines.findIndex((l) => l.trim() === `Table: ${caption}`);
    const rows = [];
    for (let i = at + 1; i < lines.length; i++) {
      const l = lines[i].trim();
      if (!l) {
        if (rows.length) break;
        continue;
      }
      if (!l.startsWith('|')) break;
      if (/^\|[\s|:-]+\|$/.test(l)) continue;
      rows.push(cells(l));
    }
    return rows.slice(1);
  };
  table('Common Goods').forEach(([name, cost, t], n) =>
    tradeGoods.push({
      id: slug(name),
      name,
      fields: {
        lot: n + 1,
        common: true,
        basePrice: Number(cost.replace(/\D/g, '')),
        ...tradeTons(t),
      },
    }),
  );
  for (const [d66, name, price, t, purchase, sale] of table('Trade Goods')) {
    const lot = Number(d66);
    const p = tradeDms(purchase);
    const s = tradeDms(sale);
    tradeGoods.push({
      id: slug(name),
      name,
      fields: {
        lot,
        illegal: lot >= 61 && lot <= 65 ? true : undefined,
        unusual: lot === 66 ? true : undefined,
        basePrice: lot === 66 ? undefined : Number(price.replace(/\D/g, '')),
        ...tradeTons(t),
        purchaseCodes: p.codes.length ? p.codes : undefined,
        purchaseDms: p.dms.length ? p.dms : undefined,
        saleCodes: s.codes.length ? s.codes : undefined,
        saleDms: s.dms.length ? s.dms : undefined,
      },
    });
  }
  const note = /\*\*\\\*Note\*\*:\s*(.*)/.exec(src);
  const unusual = tradeGoods.find((g) => g.fields.unusual);
  if (unusual && note) unusual.description = plain(note[1]);
  if (tradeGoods.length !== 42) report.push(`trade goods: ${tradeGoods.length} read, 42 expected`);
}

// Non-empty parts, joined by commas.
const joinParts = (parts) => parts.filter((x) => x && x !== '—').join(', ');

// --- Worlds -------------------------------------------------------------------------------------
// What each value of a world's profile means (Worlds): World Size (diameter, gravity),
// Atmosphere (pressure, survival gear), Hydrographics (percentage, description), World
// Population (range, comparison), World Government, Law Level (descriptor, what isn't allowed)
// and Starport Class Services, as the texts of the world.*Text fields' values.
{
  const src = read('024_');
  const lines = src.split('\n');
  const table = (caption) => {
    const at = lines.findIndex((l) => l.trim() === `Table: ${caption}`);
    const rows = [];
    for (let i = at + 1; i < lines.length; i++) {
      const l = lines[i].trim();
      if (!l) {
        if (rows.length) break;
        continue;
      }
      if (!l.startsWith('|')) break;
      if (/^\|[\s|:-]+\|$/.test(l)) continue;
      rows.push(cells(l).map(plain));
    }
    return rows.slice(1);
  };
  const put = (field, pre, rows, f) => {
    rows.forEach((r, n) => (texts[`fields.world.${field}.values.${pre}${n}.name`] = f(r)));
    if (!rows.length) report.push(`worlds: no rows for ${field}`);
  };
  put('sizeText', 's', table('World Size'), ([, km, g]) => `${km}, gravity ${g}`);
  put('atmosphereText', 'a', table('Atmosphere'), ([, name, pressure, needs]) =>
    joinParts([name, `pressure ${pressure}`, needs ? `needs ${needs}` : '']),
  );
  put('hydrographicsText', 'h', table('Hydrographics'), ([, pct, d]) => joinParts([pct, d]));
  put('populationText', 'p', table('World Population'), ([, name, range, cmp]) =>
    joinParts([name, range !== '0' ? range : '', cmp]),
  );
  put('governmentText', 'g', table('World Government'), ([, name]) => name);
  put('lawText', 'l', table('Law Level'), ([, d, banned]) => `${d}: ${banned}`);
  for (const [cls, d, fuel, maint, yard, bases] of table('Starport Class Services'))
    texts[`fields.world.starportText.values.${cls.toLowerCase()}.name`] =
      `${cls} (${d}): fuel ${fuel.toLowerCase()}, annual maintenance ${maint.toLowerCase()}, shipyard: ${yard}, bases: ${bases}`;
}

// An action's result text key.
const resultKey = (action, result) => `actions.${action}.results.${result}.name`;

// --- Encounters ---------------------------------------------------------------------------------
// The encounter tables' entries as the texts of the encounter actions' results (Starship
// Encounters: each type's 1D6 table, the warships; Social Encounters: Random Encounters, Patron
// Encounters, Random Rumor Content), and the animals' weapons (Animal Weapon Ranges) as weapons.
{
  const rowsOf = (src, caption) => {
    const lines = src.split('\n');
    const at = lines.findIndex((l) => l.trim() === `Table: ${caption}`);
    const rows = [];
    if (at < 0) return rows;
    for (let i = at + 1; i < lines.length; i++) {
      const l = lines[i].trim();
      if (!l) {
        if (rows.length) break;
        continue;
      }
      if (!l.startsWith('|')) break;
      if (/^\|[\s|:-]+\|$/.test(l)) continue;
      rows.push(cells(l).map(plain));
    }
    return rows.slice(1);
  };
  const starship = read('023_');
  const types = {
    'alien-vessel': 'Alien Vessel',
    astrogation: 'Astrogation',
    derelict: 'Derelict',
    'hostile-vessel': 'Hostile Vessel',
    'merchant-vessel': 'Merchant Vessel',
    'military-vessel': 'Military Vessel',
    'personal-vessel': 'Personal Vessel',
    spacecraft: 'Spacecraft',
    'space-habitat': 'Space Habitat',
    'space-junk': 'Space Junk',
  };
  for (const [id, caption] of Object.entries(types)) {
    const rows = rowsOf(starship, `${caption} Encounter Type`);
    if (rows.length !== 6) report.push(`starship encounters: ${caption}: ${rows.length} rows`);
    for (const [n, entry] of rows) {
      const warship = /^(Warship) \((.*)\)$/.exec(entry);
      if (warship) {
        for (const part of warship[2].split(';')) {
          const name = part.replace(/^\s*[\d-]+:\s*/, '').trim();
          texts[
            resultKey('starship-encounter', `warship-${name.toLowerCase().replace(/\s+/g, '-')}`)
          ] = `${caption}: ${warship[1]}, ${name.toLowerCase()}`;
        }
      } else texts[resultKey('starship-encounter', `${id}-${n}`)] = `${caption}: ${entry}`;
    }
  }
  texts[resultKey('starship-encounter', 'referees-choice')] =
    rowsOf(starship, 'Starship Encounters').find(([n]) => n === '12')?.[1] ?? "Referee's Choice";
  const social = read('021_');
  for (const [kind, caption] of [
    ['random', 'Random Encounters'],
    ['patron', 'Patron Encounters'],
    ['rumor', 'Random Rumor Content'],
  ]) {
    const rows = rowsOf(social, caption);
    if (rows.length !== 36) report.push(`social encounters: ${caption}: ${rows.length} rows`);
    for (const [n, entry] of rows) texts[resultKey('social-encounter', `${kind}-${n}`)] = entry;
  }
  const wilderness = read('017_');
  rowsOf(wilderness, 'Animal Weapons').forEach(([, entry], n) => {
    texts[`fields.animal.weapons.values.w${n + 1}.name`] = entry;
  });
  for (const [name, range] of rowsOf(wilderness, 'Animal Weapon Ranges')) {
    const id = `animal-${name.toLowerCase()}`;
    weapons.push({
      id,
      name: `${name} (animal)`,
      fields: {
        weaponType: range.startsWith('ranged') ? 'ranged' : 'melee',
        skill: 'skills.natural-weapons',
        damage: '1d6',
        range: range.includes('extended')
          ? 'extended-reach'
          : range.includes('thrown')
            ? 'thrown'
            : 'close-quarters',
        integral: true,
        animal: true,
      },
    });
  }
}

// --- Write --------------------------------------------------------------------------------------
const clean = (o) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''));
const write = (dir, id, type, fields, comment) => {
  mkdirSync(`${PACK}/content/${dir}`, { recursive: true });
  const doc = {
    id: `${dir}.${id}`,
    type,
    ...(fields && Object.keys(fields).length ? { fields } : {}),
  };
  writeFileSync(
    `${PACK}/content/${dir}/${id}.yaml`,
    (comment ? `# ${comment}\n` : '') + stringify(doc, { lineWidth: 100 }),
  );
};
const text = (key, value) => {
  if (value) texts[key] = value;
};
for (const dir of [
  'skills',
  'careers',
  'species',
  'alien-traits',
  'psionic-talents',
  'weapons',
  'armor',
  'gear',
  'robots',
  'vehicles',
  'ships',
  'ship-weapons',
  'trade-goods',
  'assignments',
]) {
  rmSync(`${PACK}/content/${dir}`, { recursive: true, force: true });
}
for (const s of [...skills.values()].toSorted((a, b) => a.id.localeCompare(b.id))) {
  write(
    'skills',
    s.id,
    'skill',
    clean({
      cascade: s.cascade.length ? s.cascade.map((c) => `skills.${c}`) : undefined,
      groups: s.groups.length ? s.groups.map((g) => `skills.${g}`) : undefined,
    }),
  );
  text(`skills.${s.id}.name`, s.name);
  text(`skills.${s.id}.description`, s.description);
}
for (const c of careers) {
  write('careers', c.id, 'career', c.fields);
  text(`careers.${c.id}.name`, c.name);
  text(`careers.${c.id}.description`, c.description);
  c.rankTitles.forEach((t, n) => text(`careers.${c.id}.texts.rank${n}`, t));
}
for (const t of [...traits.values()].toSorted((a, b) => a.id.localeCompare(b.id))) {
  write('alien-traits', t.id, 'alienTrait', TRAIT_EFFECTS[t.id] ?? {});
  text(`alien-traits.${t.id}.name`, t.name);
  text(`alien-traits.${t.id}.description`, t.description);
}
for (const s of SPECIES) {
  const fields = {};
  for (const [c, d] of Object.entries(s.dice)) fields[`${c}Dice`] = d;
  fields.traits = s.traits.map((t) => `alien-traits.${t}`);
  const eff = s.traits.map((t) => TRAIT_EFFECTS[t] ?? {});
  const armorPts = eff.reduce((a, e) => a + (e.naturalArmor ?? 0), 0);
  const init = eff.reduce((a, e) => a + (e.initiative ?? 0), 0);
  const sk = [...new Set(eff.filter((e) => e.skill).map((e) => e.skill))];
  if (armorPts) fields.naturalArmor = armorPts;
  if (init) fields.initiativeMod = init;
  if (sk.length) fields.skills = sk;
  if (eff.some((e) => e.psionic)) fields.psionic = true;
  if (eff.some((e) => e.antiPsionic)) fields.antiPsionic = true;
  if (!fields.traits.length) delete fields.traits;
  write('species', s.id, 'species', fields);
  text(`species.${s.id}.name`, s.name);
  text(`species.${s.id}.description`, speciesText[s.id]);
}
for (const [id, dm] of Object.entries(TALENTS)) {
  write('psionic-talents', id, 'psionicTalent', { learningDm: dm });
  text(`psionic-talents.${id}.name`, id[0].toUpperCase() + id.slice(1));
  text(`psionic-talents.${id}.description`, talentText[id]);
}
for (const w of weapons) {
  write('weapons', w.id, 'weapon', clean(w.fields));
  text(`weapons.${w.id}.name`, w.name);
  text(`weapons.${w.id}.description`, w.description);
}
for (const w of shipWeapons) {
  write('ship-weapons', w.id, 'shipWeapon', clean(w.fields));
  text(`ship-weapons.${w.id}.name`, w.label ?? w.name);
}
for (const sh of ships) {
  write('ships', sh.id, 'ship', clean(sh.fields));
  text(`ships.${sh.id}.name`, sh.name);
  text(`ships.${sh.id}.description`, sh.description);
}
for (const v of vehicles) {
  write('vehicles', v.id, 'vehicle', clean(v.fields));
  text(`vehicles.${v.id}.name`, v.name);
  text(`vehicles.${v.id}.description`, v.description);
}
// The design sheets' own vehicle and ship (the pack's, not the SRD's): a vehicle or ship design
// carries one, which takes its damage; its Hull, Structure and armor are the design's.
write('vehicles', 'designed', 'vehicle', { designed: true });
write('ships', 'designed', 'ship', { designed: true });
for (const r of robots) {
  write('robots', r.id, 'robot', clean(r.fields));
  text(`robots.${r.id}.name`, r.name);
  text(`robots.${r.id}.description`, `${r.description} Traits: ${r.traits}.`);
}
for (const a of armor) {
  write('armor', a.id, 'armor', clean(a.fields));
  text(`armor.${a.id}.name`, a.name);
  text(`armor.${a.id}.description`, a.description);
}
for (const g of gear) {
  write('gear', g.id, 'gear', clean(g.fields));
  text(`gear.${g.id}.name`, g.name);
  text(`gear.${g.id}.description`, g.description);
}
for (const g of tradeGoods) {
  write('trade-goods', g.id, 'tradeGood', clean(g.fields));
  text(`trade-goods.${g.id}.name`, g.name);
  text(`trade-goods.${g.id}.description`, g.description);
}
mkdirSync(`${PACK}/i18n/en`, { recursive: true });
writeFileSync(
  `${PACK}/i18n/en/srd.yaml`,
  "# The SRD's texts for the content srd-import.mjs writes (generated: run the script again).\n" +
    stringify(texts, { lineWidth: 100, blockQuote: 'literal' }),
);
console.log(
  `${skills.size} skills, ${careers.length} careers, ${SPECIES.length} species, ${traits.size} traits, ` +
    `${Object.keys(TALENTS).length} talents, ${weapons.length} weapons, ${armor.length} armor, ${gear.length} gear`,
);
for (const r of report) console.log(`- ${r}`);
