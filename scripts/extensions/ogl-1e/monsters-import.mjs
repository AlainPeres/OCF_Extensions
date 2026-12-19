// The creatures' universal monster abilities (rules/monsters.yaml), read from their description
// (i18n/en/bestiary.yaml, written by bestiary-import.mjs): fast healing, regeneration, ferocity,
// and the special attacks with numbers (constrict, trample, rend, breath weapon, frightful
// presence, burn, powerful charge, rake, swallow whole, energy drain, stench, distraction, poison,
// gaze, paralysis, whirlwind), each with its dice, save DC, save and energy, its spell-like
// abilities, its roles (chapter 14), written into the
// creature's item (content/creatures/). Run after bestiary-import.mjs, which runs it at its end:
//
//   node scripts/extensions/ogl-1e/monsters-import.mjs

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parse, stringify } from 'yaml';

const PACK = 'packs/ogl/1e';
const texts = parse(readFileSync(`${PACK}/i18n/en/bestiary.yaml`, 'utf8'));
// The spells by name (the bestiary writes "greater teleport", the list "teleport, greater").
const spellIds = new Map(
  Object.entries(parse(readFileSync(`${PACK}/i18n/en/srd.yaml`, 'utf8')))
    .filter(([k]) => /^spells\.[^.]+\.name$/.test(k))
    .map(([k, v]) => [String(v).toLowerCase(), k.slice(0, -'.name'.length)]),
);
const spellOf = (name) => {
  const n = name
    .toLowerCase()
    .replace(
      /^(quickened|maximized|extended|empowered|silent|still|heightened|widened|enlarged) /,
      '',
    )
    .replace(/^(greater|lesser|mass) (.+)$/, '$2, $1');
  return spellIds.get(n) ?? spellIds.get(name.toLowerCase()) ?? '';
};
// Its spell-like abilities (the "Spell-like abilities: (CL n) At will— a (DC 15), b 3/day— c"
// line): each one's name, spell, uses (0 at will, −1 constant, else a day; a week's or a year's
// as a day's), DC (0: none).
const PERIOD = /(At will|Constant|\d+\/(?:day|week|month|year|hour))\s*—\s*/;
const readSla = (text) => {
  const line = /Spell-like abilities: \(CL (\d+)\w*[^)]*\)\s*(.*)/i.exec(text);
  if (!line) return null;
  const parts = line[2].split(new RegExp(`(${PERIOD.source})`)).filter((x) => x !== undefined);
  const out = [];
  let uses = null;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const head = /^(At will|Constant|(\d+)\/\w+)\s*—\s*$/.exec(p);
    if (head) {
      uses = head[1] === 'At will' ? 0 : head[1] === 'Constant' ? -1 : Number(head[2]);
      i++; // the captured period text repeats
      continue;
    }
    if (uses === null) continue;
    for (const raw of p.split(/,\s*(?![^(]*\))/)) {
      const name = raw
        .replace(/_/g, '')
        .replace(/\s*\(.*?\)/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!name || name.length > 40 || /[.;]/.test(name)) continue;
      out.push({ name, spell: spellOf(name), uses, dc: Number(/DC (\d+)/.exec(raw)?.[1] ?? 0) });
    }
  }
  return out.length ? { cl: Number(line[1]), list: out.slice(0, 40) } : null;
};

// Each kind: how it is written (its parenthesis), its save when the text names none.
const KINDS = [
  ['constrict', /\bconstrict \(([^)]*)\)/i, 'none'],
  ['trample', /\btrample \(([^)]*)\)/i, 'ref'],
  ['rend', /\brend \(([^)]*)\)/i, 'none'],
  ['breath', /\bbreath weapon \(([^)]*)\)/i, 'ref'],
  ['frightful-presence', /\bfrightful presence \(([^)]*)\)/i, 'will'],
  ['burn', /\bburn \(([^)]*)\)/i, 'ref'],
  ['powerful-charge', /\bpowerful charge \(([^)]*)\)/i, 'none'],
  ['rake', /\brake \(([^)]*)\)/i, 'none'],
  ['swallow-whole', /\bswallow whole \(([^)]*)\)/i, 'none'],
  ['energy-drain', /\benergy drain \(([^)]*)\)/i, 'fort'],
  ['stench', /\bstench \(([^)]*)\)/i, 'fort'],
  ['distraction', /\bdistraction \(([^)]*)\)/i, 'fort'],
  ['poison', /\bpoison \(([^)]*DC[^)]*)\)/i, 'fort'],
  ['gaze', /\bgaze \(([^)]*DC[^)]*)\)/i, 'fort'],
  ['paralysis', /\bparalysis \(([^)]*DC[^)]*)\)/i, 'fort'],
  ['whirlwind', /\bwhirlwind \(([^)]*DC[^)]*)\)/i, 'ref'],
];
const ENERGIES = ['acid', 'cold', 'electricity', 'fire', 'sonic'];
const SIDES = [2, 3, 4, 6, 8, 10, 12];

const read = (kind, text, fallbackSave) => {
  // Energy drain: its levels are the "dice" (2 levels: 2).
  const levels = kind === 'energy-drain' ? /(\d+) levels?/.exec(text) : null;
  const dice = /(\d+)d(\d+)\s*(?:([+-])\s*(\d+))?/.exec(text);
  const dc = /DC (\d+)/.exec(text);
  const save = /Reflex|Fortitude|Will/i.exec(text)?.[0].toLowerCase();
  const energy = ENERGIES.find((e) => new RegExp(`\\b${e}\\b`, 'i').test(text)) ?? 'none';
  const ok = dice && SIDES.includes(Number(dice[2]));
  return {
    kind,
    count: levels ? Number(levels[1]) : ok ? Number(dice[1]) : 0,
    sides: levels ? 0 : ok ? Number(dice[2]) : 0,
    bonus: !levels && ok && dice[4] ? Number(dice[4]) * (dice[3] === '-' ? -1 : 1) : 0,
    dc: dc ? Number(dc[1]) : 0,
    save: save === 'reflex' ? 'ref' : save === 'fortitude' ? 'fort' : (save ?? fallbackSave),
    energy: kind === 'breath' || kind === 'burn' ? (kind === 'burn' ? 'fire' : energy) : 'none',
    note: text.replace(/\s+/g, ' ').trim().slice(0, 120),
  };
};

// Its spells (the "Spells known: (CL 7th) 3rd (2/day)— a (DC 17) 2nd (4/day)— …" or "Spells
// prepared: (CL 5th) 3rd— a (2), b (DC 16) …" line): each spell's name, spell, level, times
// prepared (known: 0), DC; a day's spells of each level when known (−1: none; 0 at will).
const readSpells = (text) => {
  const line = /Spells (known|prepared): \(CL (\d+)\w*[^)]*\)\s*(.*)/i.exec(text);
  if (!line) return null;
  const head = /(\d)(?:st|nd|rd|th)?\s*(?:\((\d+)\/day\)|\(at will\))?\s*—/g;
  const marks = [...line[3].matchAll(head)];
  const list = [];
  const perDay = Array(10).fill(-1);
  for (let k = 0; k < marks.length; k++) {
    const m = marks[k];
    const level = Number(m[1]);
    const from = m.index + m[0].length;
    const to = k + 1 < marks.length ? marks[k + 1].index : line[3].length;
    perDay[level] = m[2] ? Number(m[2]) : /at will/.test(m[0]) || level === 0 ? 0 : -1;
    let body = line[3].slice(from, to);
    // The list ends where the stat block goes on (a domain or bloodline note, the next block).
    body = body.split(
      /\s(?:D domain|Domains?|Bloodline|Opposition|S spirit|Patron|[A-Z][a-z]+ Characters|-\s*$)/,
    )[0];
    for (const raw of body.split(/,\s*(?![^(]*\))/)) {
      const paren = /\(([^)]*)\)/.exec(raw)?.[1] ?? '';
      const name = raw
        .replace(/_/g, '')
        .replace(/\s*\(.*?\)/g, '')
        .replace(/\s+[A-Z](?:[a-z]+\b|\b(?![IVX])).*$/, '')
        .replace(/\s+-\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/D$/, '')
        .trim();
      if (!name || name.length > 40 || /[.;]/.test(name) || !/^[a-z]/.test(name)) continue;
      // The planetar's "cure moderate wounds (2)": the bestiary's columns cut it after
      // "cure moderate" (the solar's lines follow).
      const cut = name === 'cure moderate';
      list.push({
        name: cut ? 'cure moderate wounds' : name,
        spell: spellOf(cut ? 'cure moderate wounds' : name),
        level,
        count:
          line[1].toLowerCase() === 'prepared'
            ? cut
              ? 2
              : Number(/^(\d+)/.exec(paren)?.[1] ?? 1)
            : 0,
        dc: Number(/DC (\d+)/.exec(paren)?.[1] ?? 0),
      });
    }
  }
  return list.length
    ? { kind: line[1].toLowerCase(), cl: Number(line[2]), list: list.slice(0, 60), perDay }
    : null;
};

// Spells the bestiary's columns lose after a cut (the planetar's end of 2nd level and its 1st
// level, after "cure moderate"): level, name, times prepared.
const LOST_SPELLS = {
  'creatures.planetar': [
    [2, "eagle's splendor", 1],
    [1, 'bless', 2],
    [1, 'cure light wounds', 4],
    [1, 'shield of faith', 1],
  ],
};

// The class a creature casts as (Table 16: a spellcasting class is key only when its spells
// stack): known spells a sorcerer's (a bard's when most are on the bard's list only), prepared
// ones the list most of them are on (cleric, druid, wizard).
const spellLists = new Map(
  readdirSync(`${PACK}/content/spells`).map((f) => {
    const it = parse(readFileSync(`${PACK}/content/spells/${f}`, 'utf8'));
    return [it.id, it.fields ?? {}];
  }),
);
const castsAsOf = (sp) => {
  const on = (key) => sp.list.filter((a) => spellLists.get(a.spell)?.[key] !== undefined).length;
  if (sp.kind === 'known') {
    const bard = on('levelBard');
    return bard > on('levelWizard') ? 'classes.bard' : 'classes.sorcerer';
  }
  const counts = [
    ['classes.cleric', on('levelCleric')],
    ['classes.druid', on('levelDruid')],
    ['classes.wizard', on('levelWizard')],
  ].toSorted((a, b) => b[1] - a[1]);
  return counts[0][0];
};

// Its roles (the bestiary's chapter 14: the key classes when it gains class levels): the lists
// name a creature ("black dragon": every black dragon's age; "drow noble"), the longest match.
const ROLES = {
  'Any Role': 'any',
  'Combat Role': 'combat',
  'Spell Role': 'spell',
  'Skill Role': 'skill',
  'Special Role': 'special',
  'No Role': 'none',
};
const roleNames = [];
{
  const md = readFileSync(
    `${PACK}/../../../scripts/extensions/ogl-1e/sources/supplements/bestiary/15_14_Monster_Roles.md`,
    'utf8',
  );
  let role = '';
  for (const line of md.split(/\r?\n/)) {
    const h = /^##\s*\**(?:<mark>)?([^<*]+?)(?:<\/mark>)?\**\s*$/.exec(line);
    if (h) {
      role = ROLES[h[1].trim()] ?? '';
      continue;
    }
    if (!role || !line.trim() || /^Page \d+/.test(line.trim())) continue;
    for (const part of line.split(',')) {
      const n = part.replace(/[*_]/g, '').replace(/\d+/g, '').trim().toLowerCase();
      if (n && !/^[a-z]$/.test(n)) roleNames.push([n, role]);
    }
  }
}
const rolesOf = (name) => {
  const n = ` ${name.toLowerCase().replace(/[(),]/g, ' ').replace(/\s+/g, ' ')} `;
  const hits = roleNames.filter(([r]) => n.includes(` ${r} `));
  if (!hits.length) return [];
  const longest = Math.max(...hits.map(([r]) => r.length));
  return [...new Set(hits.filter(([r]) => r.length === longest).map(([, role]) => role))];
};

let total = 0;
// Swallow whole: the description cut its parenthesis at the line's end (its AC and hit points
// lost); the bestiary's text gives them back, the occurrence nearest the creature's "Name CR".
const SOURCE = readFileSync(
  'scripts/extensions/ogl-1e/sources/supplements/bestiary/03_2_Monsters_A_Z.md',
  'utf8',
)
  .replace(/<br>/g, ' ')
  .split('\n');
const SWALLOWS = SOURCE.flatMap((l, i) =>
  [...l.matchAll(/swallow whole \(([^)]*)\)/gi)].map((m) => ({
    i,
    inner: m[1].replace(/\s+/g, ' ').trim(),
  })),
);
const swallowOf = (name, prefix) => {
  const found = SWALLOWS.filter((s) => s.inner.startsWith(prefix));
  if (found.length <= 1) return found[0];
  const at = SOURCE.findIndex((l) => l.includes(`${name} CR`));
  return found.toSorted((a, b) => Math.abs(a.i - at) - Math.abs(b.i - at))[0];
};
let withAny = 0;
let slas = 0;
let withSla = 0;
let withRole = 0;
let spells = 0;
let withSpells = 0;
for (const file of readdirSync(`${PACK}/content/creatures`)) {
  const path = `${PACK}/content/creatures/${file}`;
  const item = parse(readFileSync(path, 'utf8'));
  const text = texts[`${item.id}.description`] ?? '';
  const found = [];
  for (const [kind, re, save] of KINDS) {
    const m = re.exec(text);
    if (!m) continue;
    const cut = kind === 'swallow-whole' ? /swallow whole \(([^\n)]*)/i.exec(text)[1].trim() : '';
    const whole = cut && swallowOf(texts[`${item.id}.name`] ?? '', cut);
    found.push(read(kind, whole ? whole.inner : m[1], save));
  }
  const fast = /\bfast healing (\d+)/i.exec(text);
  const regen = /\bregeneration (\d+)/i.exec(text);
  const f = item.fields;
  for (const k of Object.keys(f))
    if (
      k.startsWith('ability') ||
      k.startsWith('sla') ||
      k === 'fastHealing' ||
      k === 'roles' ||
      k.startsWith('spell')
    )
      delete f[k];
  const roles = rolesOf(texts[`${item.id}.name`] ?? '');
  if (roles.length) {
    f.roles = roles;
    withRole++;
  }
  const sla = readSla(text);
  if (sla) {
    f.slaCl = sla.cl;
    f.slaNames = sla.list.map((a) => a.name);
    f.slaSpells = sla.list.map((a) => a.spell);
    f.slaUses = sla.list.map((a) => a.uses);
    f.slaDcs = sla.list.map((a) => a.dc);
    slas += sla.list.length;
    withSla++;
  }
  const sp = readSpells(text);
  for (const [level, name, count] of LOST_SPELLS[item.id] ?? [])
    sp?.list.push({ name, spell: spellOf(name), level, count, dc: 0 });
  if (sp) {
    f.spellKind = sp.kind;
    f.spellCl = sp.cl;
    f.spellNames = sp.list.map((a) => a.name);
    f.spellIds = sp.list.map((a) => a.spell);
    f.spellLevels = sp.list.map((a) => a.level);
    f.spellCounts = sp.list.map((a) => a.count);
    f.spellDcs = sp.list.map((a) => a.dc);
    f.spellPerDay = sp.perDay;
    f.castsAs = [castsAsOf(sp)];
    spells += sp.list.length;
    withSpells++;
  }
  delete f.regeneration;
  delete f.ferocity;
  if (fast) f.fastHealing = Number(fast[1]);
  if (regen) f.regeneration = Number(regen[1]);
  if (/\bferocity\b/i.test(text)) f.ferocity = true;
  if (found.length) {
    f.abilityKinds = found.map((a) => a.kind);
    f.abilityCounts = found.map((a) => a.count);
    f.abilitySides = found.map((a) => a.sides);
    f.abilityBonuses = found.map((a) => a.bonus);
    f.abilityDcs = found.map((a) => a.dc);
    f.abilitySaves = found.map((a) => a.save);
    f.abilityEnergies = found.map((a) => a.energy);
    f.abilityNotes = found.map((a) => a.note);
  }
  if (found.length || fast || regen) withAny++;
  total += found.length;
  writeFileSync(path, stringify(item, { lineWidth: 100 }));
}
console.log(`${total} special attacks, ${withAny} creatures`);
console.log(`${slas} spell-like abilities, ${withSla} creatures`);
console.log(`${withRole} creatures with a role`);
console.log(`${spells} spells, ${withSpells} creatures`);
