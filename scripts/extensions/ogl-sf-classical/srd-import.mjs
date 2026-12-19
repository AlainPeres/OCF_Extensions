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
//   species, their characteristic dice and traits; the traits, with the few numbers the pack
//   applies (natural armor, initiative, a skill at 0, psionic or anti-psionic);
// - content/psionic-talents (Psionics): the five talents and their learning DMs;
// - content/weapons and content/armor (Equipment): melee and ranged weapons, grenades, heavy
//   weapons and armor with their numbers;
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
// The few traits the pack applies: natural armor, initiative, a skill at level 0, psionics.
const TRAIT_EFFECTS = {
  armored: { naturalArmor: 1 },
  'fast-metabolism': { initiative: 2 },
  'slow-metabolism': { initiative: -2 },
  flyer: { skill: 'skills.athletics' },
  'natural-weapon': { skill: 'skills.natural-weapons' },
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
    const [name, t, cost, , range, dmg, type] = r;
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
        technologyLevel: tl(t),
      },
    });
  }
  for (const r of tableRows(text, 'Common Personal Ranged Weapons')) {
    const [name, t, cost, , rof, range, dmg, type, recoil] = r;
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
        technologyLevel: tl(t),
      },
    });
  }
  // Grenades: thrown (Athletics) or from a launcher; the frag grenade's damage at 3 m.
  const g = text.slice(text.indexOf('### Grenades'));
  for (const r of tableRows(g, 'Ranged Weapon Accessories')) {
    const [name, t, cost, , dmg] = r;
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
        technologyLevel: tl(t),
      },
    });
  }
  for (const r of tableRows(text, 'Common Heavy Weapons')) {
    const [name, t, cost, , rof, range, dmg, recoil] = r;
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
        technologyLevel: tl(t),
      },
    });
  }
  const adesc = {};
  for (const [k, v] of Object.entries(desc)) adesc[k.replace(/ \(TL \d+\)$/, '')] = v;
  adesc['Hostile Env Vacc Suit'] = adesc['Hostile Environment Vacc Suit'];
  for (const r of tableRows(text, 'Common Personal Armor')) {
    const [name, t, ar, cost, , skill] = r;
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
        technologyLevel: tl(t),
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
  const sk = eff.filter((e) => e.skill).map((e) => e.skill);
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
for (const a of armor) {
  write('armor', a.id, 'armor', clean(a.fields));
  text(`armor.${a.id}.name`, a.name);
  text(`armor.${a.id}.description`, a.description);
}
mkdirSync(`${PACK}/i18n/en`, { recursive: true });
writeFileSync(
  `${PACK}/i18n/en/srd.yaml`,
  "# The SRD's texts for the content srd-import.mjs writes (generated: run the script again).\n" +
    stringify(texts, { lineWidth: 100, blockQuote: 'literal' }),
);
console.log(
  `${skills.size} skills, ${careers.length} careers, ${SPECIES.length} species, ${traits.size} traits, ` +
    `${Object.keys(TALENTS).length} talents, ${weapons.length} weapons, ${armor.length} armor`,
);
for (const r of report) console.log(`- ${r}`);
