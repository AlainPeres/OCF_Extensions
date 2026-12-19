// The first edition fantasy bestiary (scripts/extensions/ogl-1e/sources/supplements/bestiary/,
// Open Game Content) into the ogl-1e pack: the creature types (classes: content/creature-types/),
// the monster feats (content/monster-feats/), natural attacks (content/natural-attacks/), a large
// creature's weapons at their damage (content/creature-weapons/), the creatures
// (content/creatures/) and their texts (i18n/en/bestiary.yaml). Each creature is then built by the
// engine (the creature start, rules/creatures.yaml): its hit points and skill ranks set so its
// sheet gives the bestiary's, its AC, saves, initiative, base attack, CMB and CMD compared with the
// bestiary's.
//
// The stat blocks are read from Monsters A-Z, repaired and checked.
//
// The Markdown comes from a two-column PDF: a block's lines are often out of order (its ecology
// between its defense and its statistics), its title may sit far from its lines, and about forty
// blocks are in tables that put two creatures side by side, one per column. So:
// 1. each table is unfolded column by column (a creature's lines back together);
// 2. the fields are read by their labels (XP, Init, AC, hp, Fort, Str, Base Atk…), not by their
//    place, into units that stay whole in the text: a header (XP, the type line, Init), a defense
//    (AC, hp, saves), statistics (ability scores, base attack, CMB, CMD);
// 3. each unit goes to the creature it agrees with: the header's XP with the title's CR, the
//    statistics' CMB with the header's size, the defense's Dex and size bonuses to AC with the
//    statistics and the header, its Hit Die with the type; nearer titles first;
// 4. CREATURE_FIX gives, by hand, what the reading can't sort out (SKIP_TITLES, LISTS_SWAP too);
// 5. every block is checked against itself (hit points from its Hit Dice, AC from its parts,
//    touch and flat-footed, CMB and CMD, XP from CR; --reading lists what fails), then its
//    sheet, built by the engine, against the book: saves, initiative, CMB and CMD that differ by
//    a little (a racial bonus, an aura, the book's own way) are made up by an effect of the item,
//    listed as an adjustment; the rest is reported.
//
// With tsx (the engine's sources); --differences lists each creature's numbers that differ from
// the bestiary and the adjustments, --no-engine writes without building; --reading, --json,
// --leftovers, --parsed, --show "Name", --feats "Name" and --feat-labels "Name" help review the
// reading:
//
//   npx tsx --conditions @opencharacter/source scripts/extensions/ogl-1e/bestiary-import.mjs

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { parse as parseYaml, stringify } from 'yaml';

const SRD = 'scripts/extensions/ogl-1e/sources/supplements/bestiary';
const PACK = 'packs/ogl/1e';
const argv = process.argv.slice(2);
const jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : undefined;

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const num = (s) => Number(String(s).replace(/[–−]/g, '-').replace(/,/g, '').replace(/^\+/, ''));
const mod = (s) => (s === undefined || s === null ? 0 : Math.floor((s - 10) / 2));

// --- The text: tables unfolded, titles marked, the rest plain ------------------------------------
const raw = readFileSync(`${SRD}/03_2_Monsters_A_Z.md`, 'utf8').replace(/\r\n/g, '\n');

/** A table's cells, column by column: each column's rows top to bottom, then the next column. */
function unfold(rows) {
  const grid = rows
    .filter((r) => !/^\|(\s*:?-+:?\s*\|)+\s*$/.test(r))
    .map((r) => r.replace(/^\||\|\s*$/g, '').split('|'));
  const width = Math.max(...grid.map((r) => r.length));
  const out = [];
  for (let c = 0; c < width; c++)
    for (const r of grid) if (r[c]?.trim()) out.push(r[c].replace(/<br>/g, '\n'));
  return out.join('\n');
}
const lines = raw.split('\n');
const unfolded = [];
for (let i = 0; i < lines.length; i++) {
  if (!lines[i].startsWith('|')) {
    unfolded.push(lines[i]);
    continue;
  }
  const rows = [];
  while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
  i--;
  unfolded.push(unfold(rows));
}

// Titles ("<mark>Aboleth CR 7</mark>", in a table cell "**Animated Object CR 3**") become
// "@@name|CR@@"; bold labels become plain words; marks, page numbers, heading signs and italics go.
const flat = unfolded
  .join('\n')
  // Two titles in one mark ("Ancient Bronze Dragon CR 18 Adult Bronze Dragon CR 13").
  .replace(
    /(<mark>[^<]*?CR (?:\d+\/\d+|\d+))\s+(?=[A-Z][^<]*CR [\d/—]+\s*<\/mark>)/g,
    '$1</mark>\n<mark>',
  )
  .replace(/<mark>\s*([^<]*?\S)\s+CR\s+(\d+\/\d+|\d+|—)\s*<\/mark>/g, '\n@@$1|$2@@\n')
  // A lycanthrope's hybrid form: its CR is its human form's ("=", filled below).
  .replace(/<mark>\s*([^<]*?\(Hybrid Form\))\s*<\/mark>/g, '\n@@$1|=@@\n')
  .replace(/\*\*([A-Z][A-Za-z ,'()-]*?)\s+CR\s+(\d+\/\d+|\d+|—)\*\*/g, '\n@@$1|$2@@\n')
  .replace(/<\/?(mark|u|sup)>/g, '')
  .replace(/^Page \d+\s*$/gm, '')
  .replace(/^#+\s*/gm, '')
  .replace(/[–−]/g, '-')
  .replace(/×/g, 'x')
  .replace(/\*\*/g, ' ')
  .replace(/(^|[\s(])_([^_\n]+)_(?=[\s,.;:)]|$)/gm, '$1$2')
  .replace(/[ \t]+/g, ' ')
  .replace(/ ([,;])/g, '$1');

// Titles that are no creature's: a second title of the same creature in a table (the giant
// eagle's, beside the electric eel), by name and which occurrence.
const SKIP_TITLES = [
  ['Giant Eagle', 0],
  ['Centipede Swarm', 0],
];
const titleSeen = new Map();
const titles = [...flat.matchAll(/@@([^|@]+)\|([^@]+)@@/g)]
  .filter((m) => {
    const name = m[1].trim().replace(/\s+/g, ' ');
    const n = titleSeen.get(name) ?? 0;
    titleSeen.set(name, n + 1);
    return !SKIP_TITLES.some(([s, k]) => s === name && k === n);
  })
  .map((m, i) => ({
    i,
    name: m[1].trim().replace(/\s+/g, ' '),
    cr: m[2],
    at: m.index,
    end: m.index + m[0].length,
  }));
titles.forEach((t, i) => (t.next = titles[i + 1]?.at ?? flat.length));
for (const t of titles.filter((x) => x.cr === '=')) {
  const base = t.name.replace(/\s*\(.*$/, '');
  t.cr = titles.find((x) => x !== t && x.name.startsWith(base) && x.cr !== '=')?.cr ?? '—';
}
/** The title a place in the text falls under (the last title before it), -1 before the first. */
const zoneOf = (at) => {
  let lo = 0;
  let hi = titles.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (titles[mid].at <= at) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
};

// --- Fields by label ---------------------------------------------------------------------------
const SIZES = 'Fine|Diminutive|Tiny|Small|Medium|Large|Huge|Gargantuan|Colossal';
const TYPES =
  'aberration|animal|construct|dragon|fey|humanoid|magical beast|monstrous humanoid|ooze|outsider|plant|undead|vermin';
const FIELDS = {
  xp: /\bXP ([\d,]+)/g,
  line: new RegExp(
    `\\b(LG|NG|CG|LN|N|CN|LE|NE|CE|Any alignment|Always [a-z ]+|Usually [a-z ]+)\\s+(${SIZES})\\s+(${TYPES})(?:\\s*\\(([^)]*)\\))?`,
    'g',
  ),
  init: /\bInit ([+-]\d+)/g,
  ac: /\bAC (\d+), touch (\d+), flat-footed (\d+)(?:,? ?\(([^)]*)\))?/g,
  hp: /\bhp (\d+) \(([^)]*)\)/g,
  saves: /\bFort ([+-]\d+), Ref ([+-]\d+), Will ([+-]\d+)/g,
  abilities:
    /\bStr ([\d-]+|—), Dex ([\d-]+|—), Con ([\d-]+|—), Int ([\d-]+|—), Wis ([\d-]+|—), Cha ([\d-]+|—)/g,
  atk: /\bBase Atk ([+-]\d+); CMB ([+-]?\d+|—)(?: \(([^)]*)\))?; CMD (\d+|—)/g,
  // The book's slips ("CMB +24, CMD 35", "Base Atk +15 (+35 grapple); CMB +31"): read only for a
  // creature left without a base attack line.
  atkSlip:
    /\bBase Atk ([+-]\d+) \([^)]*\); CMB ([+-]?\d+|—)(?: \(([^)]*)\))?; CMD (\d+|—)|\bBase Atk ([+-]\d+); CMB ([+-]?\d+|—)(?: \(([^)]*)\))?, CMD (\d+|—)/g,
};
const found = Object.fromEntries(
  Object.entries(FIELDS).map(([k, re]) => [
    k,
    [...flat.matchAll(re)].map((m) => ({
      at: m.index,
      // A slip's two forms: their groups as the base attack line's.
      m:
        k === 'atkSlip'
          ? Object.assign([m[0], m[1] ?? m[5], m[2] ?? m[6], m[3] ?? m[7], m[4] ?? m[8]], {
              index: m.index,
            })
          : m,
      used: false,
    })),
  ]),
);
/** The nearest free occurrence of a field within a window around a place; it's taken. */
function near(k, at, before, after) {
  let best;
  for (const o of found[k]) {
    if (o.used || o.at < at - before || o.at > at + after) continue;
    if (!best || Math.abs(o.at - at) < Math.abs(best.at - at)) best = o;
  }
  if (best) best.used = true;
  return best?.m;
}

// The units: each anchored on a field, its others the nearest ones.
const headers = found.xp.map((o) => {
  o.used = true;
  const line = near('line', o.at, 150, 400);
  return { at: o.at, xp: num(o.m[1]), line, init: near('init', line?.index ?? o.at, 100, 400) };
});
const defenses = found.ac.map((o) => {
  o.used = true;
  return {
    at: o.at,
    ac: o.m,
    hp: near('hp', o.at, 300, 500),
    saves: near('saves', o.at, 300, 700),
  };
});
// An animal companion's starting statistics ("Str 10, Dex 19, …; Special Qualities …") and a
// dragon's age-category base scores are no creature's: they're left out.
const COMPANION = /^[;,.]?\s*(Special (Qualities|Abilities|Attacks)|Ecology|\s*$)/;
const stats = found.abilities
  .filter((o) => {
    const after = flat.slice(o.at + o.m[0].length, o.at + o.m[0].length + 40);
    const companion = COMPANION.test(after) && !/Base Atk/.test(flat.slice(o.at, o.at + 400));
    o.used = companion;
    return !companion;
  })
  .map((o) => {
    o.used = true;
    return { at: o.at, abilities: o.m, atk: near('atk', o.at, 300, 400) };
  });

// --- Values ------------------------------------------------------------------------------------
const XP = {
  '1/8': 50,
  '1/6': 65,
  '1/4': 100,
  '1/3': 135,
  '1/2': 200,
  1: 400,
  2: 600,
  3: 800,
  4: 1200,
  5: 1600,
  6: 2400,
  7: 3200,
  8: 4800,
  9: 6400,
  10: 9600,
  11: 12800,
  12: 19200,
  13: 25600,
  14: 38400,
  15: 51200,
  16: 76800,
  17: 102400,
  18: 153600,
  19: 204800,
  20: 307200,
  21: 409600,
  22: 614400,
  23: 819200,
  24: 1228800,
  25: 1638400,
};
// Size: its modifier to AC and attacks (the reverse to CMB and CMD).
const SIZE_MOD = {
  Fine: 8,
  Diminutive: 4,
  Tiny: 2,
  Small: 1,
  Medium: 0,
  Large: -1,
  Huge: -2,
  Gargantuan: -4,
  Colossal: -8,
};
// Each type's Hit Die.
const HIT_DIE = {
  aberration: 8,
  animal: 8,
  construct: 10,
  dragon: 12,
  fey: 6,
  humanoid: 8,
  'magical beast': 10,
  'monstrous humanoid': 10,
  ooze: 8,
  outsider: 10,
  plant: 8,
  undead: 8,
  vermin: 8,
};

// The hit points and AC a CR typically gives (the bestiary's monster statistics by CR): a block
// far from them (under half or over twice the hit points, AC off by more than 6) is likely
// another creature's.
const CR_STATS = {
  '1/8': [5, 10],
  '1/6': [5, 10],
  '1/4': [6, 11],
  '1/3': [8, 11],
  '1/2': [10, 11],
  1: [15, 12],
  2: [20, 14],
  3: [30, 15],
  4: [40, 17],
  5: [55, 18],
  6: [70, 19],
  7: [85, 20],
  8: [100, 21],
  9: [115, 23],
  10: [130, 24],
  11: [145, 25],
  12: [160, 27],
  13: [180, 28],
  14: [200, 29],
  15: [220, 30],
  16: [240, 31],
  17: [270, 32],
  18: [300, 33],
  19: [330, 34],
  20: [370, 36],
  21: [400, 37],
  22: [440, 39],
  23: [480, 40],
  24: [520, 42],
  25: [560, 43],
};
const fitsCr = (cr, hp, ac) => {
  const [h, a] = CR_STATS[cr] ?? [];
  if (h === undefined) return true;
  return (Number.isNaN(hp) || (hp >= h / 2 && hp <= h * 2)) && Math.abs(ac - a) <= 6;
};

// Each type's base attack (a fraction of its Hit Dice) and good saves.
const BAB_RATE = {
  construct: 1,
  dragon: 1,
  'magical beast': 1,
  'monstrous humanoid': 1,
  outsider: 1,
  fey: 0.5,
};
const babFor = (type, hd) => Math.floor(hd * (BAB_RATE[type] ?? 0.75));
/** A humanoid's Hit Dice are class levels: any of the three progressions. */
const babAgrees = (type, hd, bab) =>
  type === 'humanoid'
    ? [hd, Math.floor((hd * 3) / 4), Math.floor(hd / 2)].includes(bab)
    : bab === babFor(type, hd);
const GOOD_SAVES = {
  aberration: ['will'],
  animal: ['fort', 'ref'],
  construct: [],
  dragon: ['fort', 'ref', 'will'],
  fey: ['ref', 'will'],
  humanoid: ['fort', 'ref', 'will'], // one of them, by creature: any may be good
  'magical beast': ['fort', 'ref'],
  'monstrous humanoid': ['ref', 'will'],
  ooze: [],
  outsider: ['fort', 'ref', 'will'], // two of them, by creature
  plant: ['fort'],
  undead: ['will'],
  vermin: ['fort'],
};
/** The Hit Dice in "8d8+48" (every die term's count). */
const hitDice = (hd) => [...hd.matchAll(/(\d+)d\d+/g)].reduce((a, m) => a + Number(m[1]), 0);
/**
 * Whether saves fit the type's progression and the abilities (Fort: Con, or Cha for undead;
 * Ref: Dex; Will: Wis), give or take 0 to 4 for feats and racial bonuses; a poor save may be good
 * for a type that picks its good saves.
 */
function savesAgree(type, hd, abilities, [fort, ref, will]) {
  const [, dex, con, , wis, cha] = abilities;
  const ab = { fort: type === 'undead' ? mod(cha) : mod(con), ref: mod(dex), will: mod(wis) };
  const good = 2 + Math.floor(hd / 2);
  const poor = Math.floor(hd / 3);
  const free = ['humanoid', 'outsider'].includes(type);
  return Object.entries({ fort, ref, will }).every(([k, v]) => {
    const bases = GOOD_SAVES[type]?.includes(k) ? (free ? [good, poor] : [good]) : [poor];
    return bases.some((b) => v - b - ab[k] >= 0 && v - b - ab[k] <= 4);
  });
}

const headerValues = (h) => ({
  xp: h.xp,
  ...(h.line
    ? {
        alignment: h.line[1],
        size: h.line[2],
        type: h.line[3],
        subtypes: h.line[4]?.split(',').map((s) => s.trim()) ?? [],
      }
    : {}),
  ...(h.init ? { init: num(h.init[1]) } : {}),
});
const statValues = (s) => ({
  abilities: s.abilities.slice(1, 7).map((x) => (x === '—' || x === '-' ? null : num(x))),
  ...(s.atk
    ? {
        bab: num(s.atk[1]),
        cmb: s.atk[2] === '—' ? null : num(s.atk[2]),
        cmbNote: s.atk[3],
        cmd: s.atk[4] === '—' ? null : num(s.atk[4]),
      }
    : {}),
});
const BONUS_TYPES =
  // Lowercase but Dex and Wis: a feat that slipped in ("Dodge") isn't a bonus type.
  /\b(Dex|dodge|natural|armor|shield|size|deflection|insight|luck|profane|sacred|racial|enhancement|Wis|monk|rage)\b/g;
/** An AC's parts ("+1 Dex, +11 natural, -2 size"), the conditional ones (after ";") left out. */
const acParts = (text) => {
  const parts = {};
  // Each part: its number, and the last bonus type it names (a line of another column may have
  // slipped in between: "+9 cast spells … natural").
  for (const p of (text ?? '').replace(/\s+/g, ' ').split(';')[0].split(',')) {
    const n = p.trim().match(/^([+-]\d+)\b/);
    const kind = [...p.matchAll(BONUS_TYPES)].at(-1)?.[0].toLowerCase();
    if (n && kind) parts[kind] = (parts[kind] ?? 0) + num(n[1]);
  }
  return parts;
};
const defenseValues = (d) => ({
  ac: num(d.ac[1]),
  touch: num(d.ac[2]),
  flatFooted: num(d.ac[3]),
  acParts: d.ac[4],
  ...(d.hp ? { hp: num(d.hp[1]), hd: d.hp[2] } : {}),
  ...(d.saves ? { fort: num(d.saves[1]), ref: num(d.saves[2]), will: num(d.saves[3]) } : {}),
});

// --- Units to creatures --------------------------------------------------------------------------
const creatures = titles
  .filter((t) => t.cr !== '—') // a hazard (the ant lion's sand trap), not a creature
  .map((t) => ({ t, name: t.name, id: `creatures.${slug(t.name)}`, cr: t.cr }));
const byTitle = new Map(creatures.map((c) => [c.t.i, c]));

/** How far a unit lies from a creature, in titles: 0 in its zone, else the titles between. */
const distance = (c, at) => Math.abs(zoneOf(at) - c.t.i);
const SPAN = 3;
/** Each unit to a creature, best score first; a score below `floor` is no match. */
function assign(units, key, score, floor = -Infinity) {
  const pairs = [];
  for (const u of units) {
    const z = zoneOf(u.at);
    for (let i = Math.max(0, z - SPAN); i <= Math.min(titles.length - 1, z + SPAN); i++) {
      const c = byTitle.get(i);
      if (!c) continue;
      const s = score(c, u) - 3 * distance(c, u.at);
      if (s > floor) pairs.push([s, c, u]);
    }
  }
  pairs.sort((a, b) => b[0] - a[0]);
  const taken = new Set();
  for (const [, c, u] of pairs) {
    if (c[key] || taken.has(u)) continue;
    c[key] = u;
    taken.add(u);
  }
}

// Headers: the XP the CR is worth.
assign(headers, 'header', (c, h) => (XP[c.cr] === h.xp ? 10 : -10), -8);
// Statistics: the CMB its size and Strength (Dexterity for Tiny or smaller) give.
const cmbAgrees = (size, s) => {
  const v = statValues(s);
  if (v.bab === undefined || !size) return 0;
  if (v.cmb === null) return 1;
  const [str, dex] = v.abilities;
  const sz = -SIZE_MOD[size];
  const ok = v.cmb === v.bab + mod(str) + sz || v.cmb === v.bab + mod(dex) + sz;
  return ok ? 6 : -2;
};
// A defense with the header: the size bonus to AC, the type's Hit Die; with the title: hit points
// and AC near what its CR gives.
const defenseAgrees = (c, d) => {
  let s = fitsCr(c.cr, num(d.hp?.[1] ?? NaN), num(d.ac[1])) ? 4 : -6;
  const size = c.header?.line?.[2];
  const type = c.header?.line?.[3];
  if (size && (acParts(d.ac[4]).size ?? 0) === SIZE_MOD[size]) s += 3;
  const die = d.hp?.[2].match(/\d+d(\d+)/)?.[1];
  if (type && die) s += Number(die) === HIT_DIE[type] ? 3 : 0;
  return s;
};
// A defense with statistics: the Dex bonus to AC, the base attack and saves its Hit Dice give.
const pairAgrees = (c, d, st) => {
  let s = 0;
  const type = c.header?.line?.[3];
  const sv = statValues(st);
  const parts = acParts(d.ac[4]);
  if (parts.dex !== undefined) s += parts.dex === mod(sv.abilities[1]) ? 3 : -2;
  const hd = d.hp ? hitDice(d.hp[2]) : undefined;
  if (type && hd && sv.bab !== undefined) s += babAgrees(type, hd, sv.bab) ? 6 : -2;
  if (type && hd && d.saves)
    s += savesAgree(type, hd, sv.abilities, d.saves.slice(1, 4).map(num)) ? 4 : -2;
  return s;
};
// Defense and statistics together: each pair near a creature, scored with the header and with
// each other; the best first (a creature may get one alone when no pair fits).
{
  const around = (c, units) => units.filter((u) => Math.abs(zoneOf(u.at) - c.t.i) <= SPAN);
  const options = [];
  for (const c of creatures) {
    const ds = around(c, defenses);
    const ss = around(c, stats);
    for (const d of ds) {
      const dScore = defenseAgrees(c, d) - 3 * distance(c, d.at);
      options.push([dScore - 4, c, d, undefined]);
      for (const st of ss)
        options.push([
          dScore +
            cmbAgrees(c.header?.line?.[2], st) -
            3 * distance(c, st.at) +
            pairAgrees(c, d, st),
          c,
          d,
          st,
        ]);
    }
    for (const st of ss)
      options.push([
        cmbAgrees(c.header?.line?.[2], st) - 3 * distance(c, st.at) - 4,
        c,
        undefined,
        st,
      ]);
  }
  options.sort((a, b) => b[0] - a[0]);
  const taken = new Set();
  for (const [, c, d, st] of options) {
    if ((d && (c.defense || taken.has(d))) || (st && (c.stats || taken.has(st)))) continue;
    if (d) {
      c.defense = d;
      taken.add(d);
    }
    if (st) {
      c.stats = st;
      taken.add(st);
    }
  }
}

// The fields left alone (their unit's anchor too far): to the creatures that lack them, nearer
// first, where they agree.
function assignLoose(k, has, put, score) {
  const pairs = [];
  for (const o of found[k]) {
    if (o.used) continue;
    const z = zoneOf(o.at);
    for (let i = Math.max(0, z - SPAN); i <= Math.min(titles.length - 1, z + SPAN); i++) {
      const c = byTitle.get(i);
      if (!c || has(c)) continue;
      pairs.push([score(c, o.m) - 3 * distance(c, o.at), c, o]);
    }
  }
  pairs.sort((a, b) => b[0] - a[0]);
  for (const [s, c, o] of pairs) {
    if (o.used || has(c) || s < -6) continue;
    o.used = true;
    put(c, o.m);
  }
}
const sizeOf = (c) => c.header?.line?.[2];
const typeOf = (c) => c.header?.line?.[3];
assignLoose(
  'line',
  (c) => !c.header || c.header.line,
  (c, m) => (c.header.line = m),
  (c, m) => {
    const parts = c.defense ? acParts(c.defense.ac[4]) : {};
    const die = c.defense?.hp?.[2].match(/\d+d(\d+)/)?.[1];
    return (
      ((parts.size ?? 0) === SIZE_MOD[m[2]] ? 3 : -3) +
      (die && Number(die) === HIT_DIE[m[3]] ? 3 : 0)
    );
  },
);
assignLoose(
  'atk',
  (c) => !c.stats || c.stats.atk,
  (c, m) => (c.stats.atk = m),
  (c, m) => cmbAgrees(sizeOf(c), { abilities: c.stats.abilities, atk: m }),
);
assignLoose(
  'atkSlip',
  (c) => !c.stats || c.stats.atk,
  (c, m) => (c.stats.atk = m),
  (c, m) => cmbAgrees(sizeOf(c), { abilities: c.stats.abilities, atk: m }),
);
assignLoose(
  'hp',
  (c) => !c.defense || c.defense.hp,
  (c, m) => (c.defense.hp = m),
  (c, m) => (Number(m[2].match(/\d+d(\d+)/)?.[1]) === HIT_DIE[typeOf(c)] ? 3 : 0),
);
assignLoose(
  'saves',
  (c) => !c.defense || c.defense.saves,
  (c, m) => (c.defense.saves = m),
  () => 0,
);
assignLoose(
  'init',
  (c) => !c.header || c.header.init,
  (c, m) => (c.header.init = m),
  () => 0,
);

// --- Corrections by hand: what the text gives a creature but the reading can't sort out (lines
// of two creatures fused in a table), its numbers as the block prints them.
// Where the text lost a line, the value the rules give is used, and said so.
const typeLine = (alignment, size, type, subtypes = []) => ({ alignment, size, type, subtypes });
const defense = (ac, touch, flatFooted, parts, hp, hd) => ({
  ac,
  touch,
  flatFooted,
  acParts: parts,
  hp,
  hd,
});
const saves = (fort, ref, will) => ({ fort, ref, will });
const atk = (bab, cmb, cmd) => ({ bab, cmb, cmd });
const CREATURE_FIX = {
  // Beside the giant eagle: its base attack line is next to the eagle's ability scores.
  'Electric Eel': atk(1, 1, 13),
  // Their type lines are lost in their tables' columns.
  'Riding Dog': typeLine('N', 'Medium', 'animal'),
  'Giant Frog': typeLine('N', 'Medium', 'animal'),
  Homunculus: typeLine('N', 'Tiny', 'construct'),
  Lion: typeLine('N', 'Large', 'animal'),
  'Dire Lion (Spotted Lion)': typeLine('N', 'Large', 'animal'),
  'Spider Swarm': typeLine('N', 'Diminutive', 'vermin', ['swarm']),
  // Beside the cheetah's (its OCR garbled): the leopard's defense is the right column's.
  Leopard: { ...defense(15, 14, 11, '+4 Dex, +1 natural', 19, '3d8+6'), ...saves(5, 7, 2) },
  // "AC27 touch 10 flat-footed 26" without commas; its hit points are its Hit Dice's line.
  'Adult White Dragon': {
    ...defense(27, 10, 26, '+1 Dex, +17 natural, -1 size', 149, '13d12+65'),
    ...saves(13, 9, 10),
  },
  // Its base attack line is lost: the rules' (8 HD outsider, Str 18, Large, Dodge).
  'Large Air Elemental': atk(8, 13, 31),
  // Its saves line nearby reads Fort +9, which no progression gives: the rules' (good Reflex,
  // Iron Will).
  'Huge Fire Elemental': saves(6, 14, 5),
  // "CMD -1" is garbled: the rules' (4 HD ooze, Str 10, Dex 1, Large).
  'Gelatinous Cube': atk(3, 4, 9),
  // The two snakes' blocks and the spectre's are interleaved: each snake its own (the venomous
  // snake's "flat-footed 3" is 13).
  'Constrictor Snake': {
    ...defense(15, 13, 12, '+3 Dex, +2 natural', 19, '3d8+6'),
    ...saves(4, 6, 2),
    abilities: [17, 17, 12, 1, 12, 2],
    ...atk(2, 5, 18),
  },
  'Venomous Snake': {
    ...defense(14, 11, 13, '+1 Dex, +3 natural', 13, '2d8+4'),
    ...saves(5, 4, 1),
    abilities: [8, 13, 14, 1, 13, 2],
    ...atk(1, 0, 11),
  },
  'Winter Wolf': saves(9, 6, 3),
  // "Con 25" is garbled ("—"); its CMB is cut: the rules' (8 HD construct, Str 18).
  'Wood Golem': { abilities: [18, 17, null, null, 17, 1], ...atk(8, 12, 25) },
  // The iron cobra's lines and the kobold's are crossed: each its own.
  'Iron Cobra': {
    ...defense(20, 13, 18, '+2 Dex, +7 natural, +1 size', 15, '1d10+10'),
    ...saves(0, 2, 0),
    abilities: [12, 15, null, null, 11, 1],
    ...atk(1, 1, 13),
  },
  // Its Wisdom and Charisma are cut ("Int 10,"): the kobold's racial scores on a warrior's.
  Kobold: {
    ...defense(15, 12, 14, '+2 armor, +1 Dex, +1 natural, +1 size', 4, '1d8'),
    ...saves(2, 1, -1),
    abilities: [9, 13, 10, 10, 9, 8],
    ...atk(1, -1, 10),
  },
  // Its Charisma is cut ("Wis 17,").
  Lammasu: { abilities: [23, 12, 19, 16, 17, 14], ...atk(9, 16, 27) },
  Shoggoth: { abilities: [40, 24, 31, 5, 22, 13], ...atk(17, 34, 51) },
  'Crag Linnorm': atk(15, 31, 45),
  // Side by side, each block agrees with itself and both went to the other: by their CR (7 and
  // 9), the elephant has 11 Hit Dice, the mastodon 14.
  Elephant: {
    ...defense(17, 8, 17, '+9 natural, -2 size', 93, '11d8+44'),
    ...saves(13, 7, 6),
    abilities: [30, 10, 19, 2, 13, 7],
    ...atk(8, 20, 30),
  },
  Mastodon: {
    ...defense(21, 9, 20, '+1 Dex, +12 natural, -2 size', 133, '14d8+70'),
    ...saves(14, 10, 7),
    abilities: [34, 12, 21, 2, 13, 7],
    ...atk(10, 24, 35),
  },
  // Its header is the giant centipede's neighbour; its ability scores are lost: those its AC (Dex
  // +4) and hit points (Con −1) show.
  'Centipede Swarm': {
    xp: 1200,
    ...typeLine('N', 'Diminutive', 'vermin', ['swarm']),
    init: 4,
    ...defense(18, 18, 14, '+4 Dex, +4 size', 31, '9d8-9'),
    ...saves(5, 7, 3),
    abilities: [1, 19, 8, null, 10, 2],
    bab: 6,
    cmb: null,
    cmd: null,
  },
  // A lycanthrope's hybrid form: its human form's header.
  'Wererat (Hybrid Form)': {
    xp: 600,
    ...typeLine('LE', 'Medium', 'humanoid', ['human', 'shapechanger']),
    classLevels: [['classes.rogue', 2]],
  },
  'Werewolf (Hybrid Form)': {
    xp: 600,
    ...typeLine('CE', 'Medium', 'humanoid', ['human', 'shapechanger']),
    classLevels: [['classes.fighter', 2]],
  },
};
// --- Checks ------------------------------------------------------------------------------------
const report = [];
for (const c of creatures) {
  const v = {
    ...(c.header ? headerValues(c.header) : {}),
    ...(c.defense ? defenseValues(c.defense) : {}),
    ...(c.stats ? statValues(c.stats) : {}),
  };
  // The corrections by hand (above) replace what was read.
  const { classLevels, ...fix } = CREATURE_FIX[c.name] ?? {};
  Object.assign(v, fix);
  if (classLevels) c.fixedClassLevels = classLevels;
  const problems = [];
  if (!c.header) problems.push('no header');
  else if (!c.header.line) problems.push('no type line');
  if (!c.defense) problems.push('no defense');
  else {
    if (v.hp === undefined) problems.push('no hp');
    if (v.fort === undefined) problems.push('no saves');
  }
  if (!c.stats) problems.push('no statistics');
  else if (v.bab === undefined) problems.push('no base attack');
  // A unit from outside the creature's zone may be a neighbour's that happens to agree.
  // It's a displaced block when the zone it lies in has no such unit of its own creature's; when
  // that creature has one there, it's a spare (an example, a variant) taken for lack of the
  // creature's own: to check by hand.
  const away = ['header', 'defense', 'stats'].filter((k) => c[k] && distance(c, c[k].at) > 0);
  if (away.length) c.borrowed = away;
  if (v.hp !== undefined && !fitsCr(c.cr, v.hp, v.ac))
    problems.push(`hp ${v.hp} or AC ${v.ac} far from CR ${c.cr}'s (${CR_STATS[c.cr]?.join(', ')})`);

  if (v.xp !== undefined && XP[c.cr] !== v.xp) problems.push(`XP ${v.xp} ≠ ${XP[c.cr]}`);
  if (v.hd) {
    let total = 0;
    let ok = true;
    for (const term of v.hd.replace(/\s/g, '').split(/(?=[+-])/)) {
      const d = term.match(/^([+-]?)(\d+)d(\d+)$/);
      if (d) total += ((d[1] === '-' ? -1 : 1) * (Number(d[2]) * (Number(d[3]) + 1))) / 2;
      else if (/^[+-]?\d+$/.test(term)) total += Number(term);
      else ok = false;
    }
    const first = v.hd.match(/^(\d+)d(\d+)/);
    const max = first ? Math.floor(total + (Number(first[2]) - 1) / 2) : total;
    if (ok && Math.floor(total) !== v.hp && max !== v.hp)
      problems.push(`hp ${v.hp} ≠ ${Math.floor(total)} (${v.hd})`);
  }
  // Base attack and saves from the type and Hit Dice (a creature with class levels differs: it's
  // reviewed by hand).
  if (v.type && v.hd && v.abilities) {
    const hd = hitDice(v.hd);
    if (v.bab !== undefined && !babAgrees(v.type, hd, v.bab))
      problems.push(`BAB ${v.bab} ≠ ${babFor(v.type, hd)} (${hd} HD ${v.type})`);
    if (v.fort !== undefined && !savesAgree(v.type, hd, v.abilities, [v.fort, v.ref, v.will]))
      problems.push(`saves ${v.fort}/${v.ref}/${v.will} off for ${hd} HD ${v.type}`);
  }
  if (v.acParts) {
    const parts = acParts(v.acParts);
    const sum = 10 + Object.values(parts).reduce((a, b) => a + b, 0);
    if (sum !== v.ac) problems.push(`AC ${v.ac} ≠ ${sum} (${v.acParts})`);
    const notTouch = (parts.armor ?? 0) + (parts.shield ?? 0) + (parts.natural ?? 0);
    if (v.ac - notTouch !== v.touch) problems.push(`touch ${v.touch} ≠ ${v.ac - notTouch}`);
    const notFlat = Math.max(0, parts.dex ?? 0) + (parts.dodge ?? 0);
    if (v.ac - notFlat !== v.flatFooted)
      problems.push(`flat-footed ${v.flatFooted} ≠ ${v.ac - notFlat}`);
  }
  if (v.abilities && v.size && v.bab !== undefined && v.cmb !== null) {
    const [str, dex] = v.abilities;
    const sz = -SIZE_MOD[v.size];
    if (v.cmb !== v.bab + mod(str) + sz && v.cmb !== v.bab + mod(dex) + sz)
      problems.push(`CMB ${v.cmb} ≠ ${v.bab + mod(str) + sz}`);
    const cmd = 10 + v.bab + mod(str) + mod(dex) + sz;
    if (v.cmd !== null && v.cmd < cmd) problems.push(`CMD ${v.cmd} < ${cmd}`);
  }
  c.values = v;
  c.problems = problems;
  if (problems.length) report.push(`${c.name} (CR ${c.cr}): ${problems.join('; ')}`);
}

const left = (list, key) => list.filter((u) => !creatures.some((c) => c[key] === u)).length;
// The reading's own checks (--reading): what each block, as read, says against itself.
if (argv.includes('--reading')) {
  console.log(
    `${creatures.length} creatures read, ${creatures.length - report.length} pass every check, ${report.length} don't` +
      ` (units left over: ${left(headers, 'header')} headers, ${left(defenses, 'defense')} defenses, ${left(stats, 'stats')} statistics):`,
  );
  for (const r of report) console.log(`- ${r}`);
}
if (jsonOut)
  writeFileSync(
    jsonOut,
    JSON.stringify(
      creatures.map((c) => ({
        name: c.name,
        id: c.id,
        cr: c.cr,
        ...c.values,
        problems: c.problems,
        borrowed: c.borrowed,
      })),
      null,
      1,
    ),
  );
if (argv.includes('--leftovers'))
  for (const [list, key] of [
    [headers, 'header'],
    [defenses, 'defense'],
    [stats, 'stats'],
  ])
    for (const u of list.filter((x) => !creatures.some((c) => c[key] === x)))
      console.log(
        `left ${key} in ${titles[zoneOf(u.at)]?.name ?? '(before the first)'}: ${flat.slice(u.at, u.at + 90).replace(/\n/g, ' ')}`,
      );
// --show "Name": what a creature got and its zone's text, to review by hand.
if (argv.includes('--show')) {
  const name = argv[argv.indexOf('--show') + 1];
  for (const c of creatures.filter((x) => x.name === name)) {
    console.log(JSON.stringify({ ...c.values, problems: c.problems, borrowed: c.borrowed }));
    console.log(
      flat
        .slice(c.t.at, c.t.next)
        .replace(/\s*\n\s*/g, ' ¶ ')
        .slice(0, 2500),
    );
  }
}

const texts = {};
// --- The rest of each block: offense, feats, skills, languages, senses, class levels -------------
// The pack's names: weapons ("Sword, short" read as "short sword" too), feats, skills.
const srdText = parseYaml(readFileSync(`${PACK}/i18n/en/srd.yaml`, 'utf8'));
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const WEAPON_NAMES = new Map();
const FEAT_NAMES = new Map();
const SKILL_NAMES = new Map();
for (const [k, v] of Object.entries(srdText)) {
  let m = k.match(/^weapons\.([a-z0-9-]+)\.name$/);
  if (m) {
    WEAPON_NAMES.set(norm(v), `weapons.${m[1]}`);
    const [a, b] = v.split(/,\s*/);
    if (b) WEAPON_NAMES.set(norm(`${b} ${a}`), `weapons.${m[1]}`);
  }
  m = k.match(/^feats\.([a-z0-9-]+)\.name$/);
  if (m) FEAT_NAMES.set(norm(v), `feats.${m[1]}`);
  m = k.match(/^fields\.skills\.([a-zA-Z]+)\.bonus\.name$/);
  if (m) SKILL_NAMES.set(norm(v), m[1]);
}

// The monster feats (Monster Feats): their names and benefits; Multiattack's effect.
const monsterFeats = [];
{
  const t = readFileSync(`${SRD}/09_8_Monster_Feats.md`, 'utf8').replace(/\r\n/g, '\n');
  const heads = [...t.matchAll(/^#+ \*\*([A-Z][^*(]+?)(?: \((Combat|Item Creation)\))?\*\*\s*$/gm)];
  heads.forEach((h, i) => {
    const name = h[1].trim();
    if (name.startsWith('Prerequisite')) return;
    const body = t.slice(h.index + h[0].length, heads[i + 1]?.index ?? t.length);
    const benefit = body.match(/\*\*Benefit\*\*\s*:\s*([^\n]+)/)?.[1];
    const id = `monster-feats.${slug(name)}`;
    FEAT_NAMES.set(norm(name), id);
    texts[`${id}.name`] = name;
    if (benefit) texts[`${id}.description`] = benefit.replace(/[*_]/g, '').trim();
    monsterFeats.push({
      id,
      type: 'feat',
      fields: {
        category:
          h[2] === 'Item Creation' ? 'item-creation' : h[2] === 'Combat' ? 'combat' : 'general',
        repeatable: /gain this feat multiple times|take this feat multiple times/i.test(body),
      },
      ...(name === 'Multiattack'
        ? { effects: [{ target: 'feat.multiattack', op: 'add', value: 1 }] }
        : {}),
    });
  });
}

// A label's text: from the label to the next label (or a prose line).
const LABELS = [
  'Init',
  'Senses',
  'Aura',
  'Defense',
  'AC',
  'hp',
  'Fort',
  'Defensive Abilities',
  'DR',
  'Immune',
  'Resist',
  'SR',
  'Weaknesses',
  'Offense',
  'Speed',
  'Melee',
  'Ranged',
  'Space',
  'Reach',
  'Special Attacks',
  'Spell-Like Abilities',
  'Spells Prepared',
  'Spells Known',
  'Statistics',
  'Str',
  'Base Atk',
  'Feats',
  'Skills',
  'Racial Modifiers',
  'Languages',
  'SQ',
  'Ecology',
  'Environment',
  'Organization',
  'Treasure',
  'Special Abilities',
  'Gear',
  'Combat Gear',
  'XP',
];
const STOP = new RegExp(
  `[;\\s](?:${LABELS.join('|')})\\b|@@|\\n(?=[A-Z][a-z]+ [a-z]+ [a-z]+ [a-z]+ [a-z]+)`,
);
function labelText(label, from, to) {
  const s = flat.slice(Math.max(0, from), to);
  const m = s.match(new RegExp(`(?:^|[\\s;])${label}\\s+`));
  if (!m) return undefined;
  const rest = s.slice(m.index + m[0].length);
  const end = rest.search(STOP);
  return (end < 0 ? rest : rest.slice(0, end))
    .replace(/\s+/g, ' ')
    .replace(/[;,]\s*$/, '')
    .trim();
}
/** Parts at the top level (not inside parentheses or brackets). */
function topSplit(s, sep = ',') {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === sep && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// Offenses: a Speed, its Melee, Ranged, Space and Reach nearby; to the creature whose attack
// bonus its statistics give, nearer titles first.
const offenses = [...flat.matchAll(/\bSpeed (\d+ ft\.|[a-z]+ \d+ ft\.)/g)].map((m) => {
  // Up to the next Speed: past it, the lines are another creature's (two side by side).
  const nextSpeed = flat.slice(m.index + 6).search(/\bSpeed (\d+ ft\.|[a-z]+ \d+ ft\.)/);
  const end = Math.min(
    flat.length,
    m.index + 900,
    nextSpeed < 0 ? flat.length : m.index + 6 + nextSpeed,
  );
  const zone = flat.slice(m.index, end);
  return {
    at: m.index,
    speed: labelText('Speed', m.index - 1, end),
    melee: labelText('Melee', m.index, end),
    ranged: labelText('Ranged', m.index, end),
    space: zone.match(/\bSpace ([\d½/-]+ (?:ft\.|feet))/)?.[1],
    reach: zone.match(/\bReach ([\d½/]+ (?:ft\.|feet))/)?.[1],
    specialAttacks: labelText('Special Attacks', m.index, end),
  };
});
const firstBonus = (text) =>
  num(text?.match(/ ([+-]\d+)(?:\/[+-]\d+)*\s*(?:touch\s*)?\(/)?.[1] ?? NaN);
{
  const options = [];
  for (const c of creatures) {
    if (!c.stats) continue;
    const sv = statValues(c.stats);
    const size = SIZE_MOD[sizeOf(c)] ?? 0;
    for (const o of offenses) {
      const d = Math.abs(zoneOf(o.at) - c.t.i);
      if (d > SPAN) continue;
      let s = -3 * d;
      const b = firstBonus(o.melee ?? o.ranged);
      if (!Number.isNaN(b) && sv.bab !== undefined) {
        const base = [mod(sv.abilities[0]), mod(sv.abilities[1])].map((a) => sv.bab + a + size);
        s += base.some((x) => b - x >= -5 && b - x <= 6) ? 4 : -4;
      }
      options.push([s, c, o]);
    }
  }
  options.sort((a, b) => b[0] - a[0]);
  const taken = new Set();
  for (const [, c, o] of options) {
    if (c.offense || taken.has(o)) continue;
    c.offense = o;
    taken.add(o);
  }
}

// Attacks: "2 claws +6 (1d4+3), bite +6 (1d6+3 plus grab)"; "or" gives another set (all kept).
const NATURAL = {
  bite: ['bite', 'B, P, S'],
  claw: ['claw', 'B, S'],
  gore: ['gore', 'P'],
  hoof: ['hoof', 'B'],
  hooves: ['hoof', 'B'],
  tentacle: ['tentacle', 'B'],
  wing: ['wing', 'B'],
  pincer: ['pincers', 'B'],
  pincers: ['pincers', 'B'],
  'tail slap': ['tail-slap', 'B'],
  slam: ['slam', 'B'],
  sting: ['sting', 'P'],
  talon: ['talon', 'S'],
};
const naturalFor = (name) => {
  const n = norm(name);
  return NATURAL[n] ?? NATURAL[n.replace(/s$/, '')] ?? NATURAL[n.replace(/es$/, '')];
};
const MAGIC_WORDS =
  /\b(masterwork|mwk|flaming|frost|shock|keen|disrupting|holy|unholy|ghost touch|defending|speed|vorpal|returning|thundering|wounding|bane|seeking|distance|burst|icy|anarchic|axiomatic|cold iron|silver|adamantine|alchemical|small|large|huge|gargantuan|colossal)\b/g;
function parseAttacks(text) {
  if (!text) return [];
  const out = [];
  for (const alt of text.split(/\s+or\s+/))
    for (const part of topSplit(alt)) {
      const m = part.match(
        /^(?:(\d+)\s+)?(.+?)\s+([+-]\d+)(?:\/[+-]\d+)*\s*(?:melee |ranged )?(?:touch\s*)?\(([^)]*)\)?/,
      );
      if (!m) continue;
      const name = m[2]
        .trim()
        .toLowerCase()
        .replace(/^\+\d+\s+/, '');
      const dice = m[4].match(/(\d+d\d+)/)?.[1];
      out.push({ count: Number(m[1] ?? 1), name, bonus: num(m[3]), dice, raw: part });
    }
  return out;
}
function weaponFor(name) {
  const n = norm(name);
  if (WEAPON_NAMES.has(n)) return WEAPON_NAMES.get(n);
  const plain = norm(n.replace(MAGIC_WORDS, ' '));
  if (WEAPON_NAMES.has(plain)) return WEAPON_NAMES.get(plain);
  const single = plain.replace(/s$/, '');
  if (WEAPON_NAMES.has(single)) return WEAPON_NAMES.get(single);
  // "composite longbow" is "Longbow, composite", read both ways above; else the longest ending.
  let best;
  for (const [k, v] of WEAPON_NAMES)
    if ((plain.endsWith(` ${k}`) || plain === k) && (!best || k.length > best[0].length))
      best = [k, v];
  return best?.[1];
}

// Feats ("Weapon Focus (bite)", "Improved InitiativeB": a bonus feat), skills ("Knowledge
// (planes) +22", "Stealth +11 (+15 in undergrowth)"), languages, senses, class levels.
const CLASSES =
  'adept|aristocrat|commoner|expert|warrior|barbarian|bard|cleric|druid|fighter|monk|paladin|ranger|rogue|sorcerer|wizard|abjurer|conjurer|diviner|enchanter|evoker|illusionist|necromancer|transmuter';
// A specialist wizard (a lich's necromancer levels) is a wizard.
const SPECIALIST =
  /^(abjurer|conjurer|diviner|enchanter|evoker|illusionist|necromancer|transmuter)$/;
// The bestiary's abbreviations and slips.
const ALIASES = [
  [/^knowl\b/, 'knowledge'],
  [/^percep\b/, 'perception'],
  [/^s motive\b/, 'sense motive'],
  [/^handle animals\b/, 'handle animal'],
  [/^imp\b/, 'improved'],
  [/^lighting reflexes$/, 'lightning reflexes'],
];
const unalias = (s) => ALIASES.reduce((x, [re, to]) => x.replace(re, to), norm(s));
// A copy: the aliases are added while it is read.
for (const [k, v] of new Map(FEAT_NAMES)) FEAT_NAMES.set(unalias(k), v);
function skillKey(name) {
  const n = unalias(name);
  if (SKILL_NAMES.has(n)) return SKILL_NAMES.get(n);
  const base = n.replace(/\s.*$/, '');
  if (['craft', 'perform', 'profession'].includes(base)) return base;
  if (base === 'knowledge') return SKILL_NAMES.get(n) ?? 'knowledgeArcana';
  return undefined;
}
// Where each Feats list begins.
const FEATS_AT = [...flat.matchAll(/\bFeats\s/g)].map((m) => m.index);
// Each "Feats" list to a creature: a creature has one feat every odd Hit Die (bonus feats aside),
// so the list whose length its Hit Dice call for, near its statistics (after them first), with
// Improved Initiative when its initiative shows it. The dragons' tables mix three ages: there the
// count tells them apart.
{
  const lists = [...flat.matchAll(/\bFeats\s/g)].map((m) => {
    const text = labelText('Feats', m.index - 1, m.index + 1200) ?? '';
    const names = topSplit(text)
      .map((f) =>
        f
          .replace(/\s*\([^)]*\)/g, '')
          .replace(/B$/, '')
          .trim(),
      )
      .filter((n) => FEAT_NAMES.has(unalias(n)));
    return {
      at: m.index,
      count: names.length,
      initiative: names.some((n) => /initiative/i.test(n)),
    };
  });
  const options = [];
  for (const c of creatures) {
    if (!c.stats || !c.defense?.hp) continue;
    const hd = hitDice(c.defense.hp[2]);
    const want = Math.floor((hd + 1) / 2);
    const dex = mod(statValues(c.stats).abilities[1]);
    const init = c.header?.init ? num(c.header.init[1]) : undefined;
    for (const l of lists) {
      const d = l.at - c.stats.at;
      if (d < -3000 || d > 3000) continue;
      let s = -Math.abs(d) / 600 - (d < 0 ? 1 : 0);
      s += l.count === want ? 4 : Math.abs(l.count - want) === 1 ? 2 : -Math.abs(l.count - want);
      if (init !== undefined) s += l.initiative === init - dex >= 4 ? 2 : -2;
      options.push([s, c, l]);
    }
  }
  options.sort((a, b) => b[0] - a[0]);
  const taken = new Set();
  for (const [, c, l] of options) {
    if (c.featsAt !== undefined || taken.has(l)) continue;
    c.featsAt = l.at;
    taken.add(l);
  }
  // By hand: two creatures whose lists (feats, skills, languages) went to each other.
  const LISTS_SWAP = [['Constrictor Snake', 'Venomous Snake']];
  for (const [a, b] of LISTS_SWAP) {
    const [x, y] = [a, b].map((n) => creatures.find((c) => c.name === n));
    [x.featsAt, y.featsAt] = [y.featsAt, x.featsAt];
  }
}

for (const c of creatures) {
  const unknown = [];
  if (c.stats) {
    // From its Feats (assigned above) to its Languages; else from its statistics.
    const from = c.featsAt ?? c.stats.at;
    // Up to the next Feats list: past it, the skills and languages are another creature's.
    const nextFeats = FEATS_AT.find((at) => at > from) ?? flat.length;
    const to = Math.min(flat.length, from + 1600, nextFeats);
    const feats = c.featsAt === undefined ? undefined : labelText('Feats', from - 1, to);
    c.feats = [];
    c.featPicks = [];
    for (const f of topSplit(feats ?? '')) {
      const name = f
        .replace(/\s*\([^)]*\)/g, '')
        .replace(/B$/, '')
        .trim();
      const id = FEAT_NAMES.get(unalias(name));
      if (id) {
        c.feats.push(id);
        c.featPicks.push(f.match(/\(([^)]*)\)/)?.[1]?.trim() ?? '');
      } else if (name) unknown.push(`feat "${name}"`);
    }
    const skills = labelText('Skills', from, to);
    c.skills = [];
    for (const s of topSplit(skills ?? '')) {
      const m = s.match(/^(.+?)\s+([+-]\d+)/);
      if (!m) continue;
      const key = skillKey(m[1]);
      if (key && !c.skills.some((x) => x.key === key)) c.skills.push({ key, bonus: num(m[2]) });
      else if (!key) unknown.push(`skill "${m[1]}"`);
    }
    c.languages = labelText('Languages', from, to) ?? '';
  }
  if (c.header) {
    const from = c.header.at;
    const senses = labelText('Senses', from, from + 700);
    c.senses = senses?.replace(/;?\s*Perception [+-]\d+.*$/, '') ?? '';
    const before = flat.slice(
      Math.max(0, (c.header.line?.index ?? from) - 80),
      c.header.line?.index ?? from,
    );
    c.classLevels = [...before.matchAll(new RegExp(`\\b(${CLASSES}) (\\d+)\\b`, 'g'))].map((m) => [
      `classes.${SPECIALIST.test(m[1]) ? 'wizard' : m[1]}`,
      Number(m[2]),
    ]);
  }
  c.attacks = [
    ...parseAttacks(c.offense?.melee).map((a) => ({ ...a, ranged: false })),
    ...parseAttacks(c.offense?.ranged).map((a) => ({ ...a, ranged: true })),
  ];
  for (const a of c.attacks) {
    a.weapon = naturalFor(a.name) ? undefined : weaponFor(a.name);
    if (!a.weapon && !naturalFor(a.name)) a.natural = [slug(a.name.replace(/s$/, '')), 'B'];
    else if (!a.weapon) a.natural = naturalFor(a.name);
    if (!a.dice) unknown.push(`attack "${a.raw}" (no damage dice)`);
  }
  c.unknown = unknown;
}

// --- Descriptions: what surely belongs to a creature ---------------------------------------------
// Its line in italics above its title, the stat block's lines that are text (aura, defensive
// abilities, special attacks, spell-like abilities and spells, special qualities, gear), its
// ecology (environment, organization, treasure) and its special abilities ("Grab (Ex) …"): from
// its zone (its title to the next one), else beside its units. The prose paragraphs, which the
// columns often mix between neighbours, are left out.
const clean = (s) =>
  s
    ?.replace(/\s+/g, ' ')
    .replace(/\s+([,;.)])/g, '$1')
    .trim();
/** "Earth Elemental" turned round: "Elemental, Earth" (a section heading's form). */
const turned = (n) => {
  const w = n.split(' ');
  return w.length > 1 ? `${w.at(-1)}, ${w.slice(0, -1).join(' ')}` : '';
};
function describe(c) {
  const parts = [];
  // The italic line: in the Markdown, the first one after the creature's heading ("# **Bat
  // Swarm**", "# **Bear, Grizzly**" for the grizzly bear, "# **Elemental, Earth**" for a small
  // earth elemental: its name, its family's without a size or age, each also turned round). One
  // found only near its title may be a neighbour's: left out.
  const plain = c.t.name.replace(/\s*\(.*$/, '');
  const family = plain.replace(
    /^(Small|Medium|Large|Huge|Greater|Elder|Young|Adult|Ancient|Juvenile|Mature)\s+/,
    '',
  );
  const headings = [c.t.name, plain, turned(plain), family, turned(family)];
  let flavor;
  for (const h of headings.filter(Boolean)) {
    const hm = raw.match(
      new RegExp(`\\n#+ \\*\\*${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\*\\*\\s*\\n`),
    );
    if (hm) {
      // Right below it (blank lines aside): further down, it may be a neighbour's.
      const below = raw.slice(hm.index + hm[0].length).match(/^\s*_([^_\n]{20,})_\s*\n/);
      flavor = below?.[1];
      if (flavor) break;
    }
  }
  if (flavor) parts.push(clean(flavor.replace(/\*+/g, '')));
  const zone = [c.t.end, c.t.next];
  // Beside a unit: up to the next unit of its kind (past it, another creature's lines).
  const around = (unit, len, list = []) => {
    if (!unit) return undefined;
    const next = list.find((u) => u.at > unit.at)?.at ?? flat.length;
    return [unit.at - 50, Math.min(unit.at + len, next)];
  };
  const find = (label, ...windows) => {
    for (const w of windows.filter(Boolean)) {
      const t = labelText(label, w[0], w[1]);
      if (t) return clean(t);
    }
    return undefined;
  };
  const statLines = [
    ['Aura', find('Aura', around(c.header, 700, headers), zone)],
    // Fast healing or regeneration, on the hit points' line ("hp 63 (6d8+36); regeneration 5").
    [
      'Healing',
      (() => {
        const w = around(c.defense, 900, defenses);
        return w
          ? flat
              .slice(w[0], w[1])
              .match(/\b(fast healing \d+|regeneration \d+(?: \([^)]*\))?)/i)?.[1]
          : undefined;
      })(),
    ],
    ['Defensive abilities', find('Defensive Abilities', around(c.defense, 900, defenses))],
    ['DR', find('DR', around(c.defense, 900, defenses))],
    ['Immune', find('Immune', around(c.defense, 900, defenses))],
    ['Resist', find('Resist', around(c.defense, 900, defenses))],
    ['SR', find('SR', around(c.defense, 900, defenses))],
    ['Weaknesses', find('Weaknesses', around(c.defense, 900, defenses))],
    ['Special attacks', c.offense?.specialAttacks && clean(c.offense.specialAttacks)],
    ['Spell-like abilities', find('Spell-Like Abilities', around(c.offense, 1200, offenses))],
    ['Spells prepared', find('Spells Prepared', around(c.offense, 1500, offenses))],
    ['Spells known', find('Spells Known', around(c.offense, 1500, offenses))],
    [
      'Special qualities',
      find('SQ', c.featsAt !== undefined ? [c.featsAt, c.featsAt + 900] : undefined),
    ],
    ['Gear', find('Gear', c.featsAt !== undefined ? [c.featsAt, c.featsAt + 900] : undefined)],
    ['Environment', find('Environment', zone, around(c.stats, 1500, stats))],
    ['Organization', find('Organization', zone, around(c.stats, 1500, stats))],
    ['Treasure', find('Treasure', zone, around(c.stats, 1500, stats))],
  ]
    // A short value ends where a sentence of prose begins ("incidental An adult basilisk is…").
    .map(([l, t]) => [
      l,
      t
        ?.replace(/\s+[A-Z][a-z]*(\s+[a-z0-9'’,]+){3}.*$/, '')
        .replace(/\s+Special Features$/, '')
        .replace(/[,;]$/, ''),
    ])
    .filter(([, t]) => t && t.length < 900);
  for (const [label, t] of statLines) parts.push(`${label}: ${t}`);
  // Special abilities: "Name (Ex|Su|Sp) text", in its zone.
  const z = flat.slice(zone[0], zone[1]);
  const seen = new Set();
  for (const m of z.matchAll(
    /(?:^|\n)\s*([A-Z][A-Za-z'’ ,-]{2,40} \((?:Ex|Su|Sp|EX|SU|SP)\))\s+([^\n]{20,})/g,
  )) {
    if (seen.has(m[1]) || seen.size >= 10) continue;
    seen.add(m[1]);
    parts.push(`${clean(m[1])} ${clean(m[2])}`);
  }
  return parts.join('\n\n');
}
for (const c of creatures) c.description = describe(c);
// By hand: the dire shark's and the shocker lizard's table mixes their lines (the shoggoth's
// ecology too): their descriptions as the bestiary gives them.
const DESCRIPTION_FIX = {
  'Dire Shark (Megalodon)': [
    "Large as a dragon, this shark's jaws open to reveal a cavernous, tooth-lined gullet capable of swallowing a horse whole.",
    'Special attacks: swallow whole (2d6+15 damage, AC 17, 11 hp)',
    'Environment: any ocean',
    'Organization: solitary',
    'Treasure: none',
  ],
  'Shocker Lizard': [
    'This dog-sized lizard has two horns, one on either side of its head, and green scales that crackle with sparks of lightning.',
    'Immune: electricity',
    'Special attacks: shock',
    'Environment: warm marshes',
    'Organization: solitary, pair, clutch (3-6), or colony (7-12)',
    'Treasure: incidental',
    'Electricity Sense (Ex) Shocker lizards automatically detect any electrical discharges within 100 feet.',
    'Shock (Su) Shocker lizards can deliver an electrical shock to a single opponent within 5 feet. This attack deals 1d8 points of nonlethal electricity damage to living opponents (Reflex DC 12 half). This save DC is Constitution-based. Additionally, if two or more shocker lizards are within 20 feet of each other, they can work together to create a lethal shock once every 1d4 rounds. This effect has a radius of 20 feet, centered on any one contributing lizard. All creatures within that radius take 2d8 points of lethal electricity damage for each lizard contributing to the shock, to a maximum of 12d8. A Reflex save (DC 10 + the number of lizards contributing) halves the damage.',
  ],
};
for (const c of creatures)
  if (DESCRIPTION_FIX[c.t.name]) c.description = DESCRIPTION_FIX[c.t.name].join('\n\n');

// --- Creature types (Creature Types): classes whose levels are a creature's racial Hit Dice ----
// Hit Die, skill ranks a Hit Die, base attack, good saves (a creature may differ: an outsider's
// two, a humanoid's one; its copy says), class skills.
const CREATURE_TYPES = [
  [
    'aberration',
    'Aberration',
    '1d8',
    4,
    'medium',
    ['will'],
    [
      'acrobatics',
      'climb',
      'escapeArtist',
      'fly',
      'intimidate',
      'perception',
      'spellcraft',
      'stealth',
      'survival',
      'swim',
    ],
  ],
  [
    'animal',
    'Animal',
    '1d8',
    2,
    'medium',
    ['fort', 'ref'],
    ['acrobatics', 'climb', 'fly', 'perception', 'stealth', 'swim'],
  ],
  ['construct', 'Construct', '1d10', 2, 'full', [], []],
  [
    'dragon',
    'Dragon',
    '1d12',
    6,
    'full',
    ['fort', 'ref', 'will'],
    [
      'appraise',
      'bluff',
      'climb',
      'craft',
      'diplomacy',
      'fly',
      'heal',
      'intimidate',
      'knowledgeArcana',
      'knowledgeDungeoneering',
      'knowledgeEngineering',
      'knowledgeGeography',
      'knowledgeHistory',
      'knowledgeLocal',
      'knowledgeNature',
      'knowledgeNobility',
      'knowledgePlanes',
      'knowledgeReligion',
      'linguistics',
      'perception',
      'senseMotive',
      'spellcraft',
      'stealth',
      'survival',
      'swim',
      'useMagicDevice',
    ],
  ],
  [
    'fey',
    'Fey',
    '1d6',
    6,
    'half',
    ['ref', 'will'],
    [
      'acrobatics',
      'bluff',
      'climb',
      'craft',
      'diplomacy',
      'disguise',
      'escapeArtist',
      'fly',
      'knowledgeGeography',
      'knowledgeLocal',
      'knowledgeNature',
      'perception',
      'perform',
      'senseMotive',
      'sleightOfHand',
      'stealth',
      'swim',
      'useMagicDevice',
    ],
  ],
  [
    'humanoid',
    'Humanoid',
    '1d8',
    2,
    'medium',
    ['ref'],
    ['climb', 'craft', 'handleAnimal', 'heal', 'profession', 'ride', 'survival'],
  ],
  [
    'magical-beast',
    'Magical beast',
    '1d10',
    2,
    'full',
    ['fort', 'ref'],
    ['acrobatics', 'climb', 'fly', 'perception', 'stealth', 'swim'],
  ],
  [
    'monstrous-humanoid',
    'Monstrous humanoid',
    '1d10',
    4,
    'full',
    ['ref', 'will'],
    ['climb', 'craft', 'fly', 'intimidate', 'perception', 'ride', 'stealth', 'survival', 'swim'],
  ],
  ['ooze', 'Ooze', '1d8', 2, 'medium', [], []],
  [
    'outsider',
    'Outsider',
    '1d10',
    6,
    'full',
    ['ref', 'will'],
    ['bluff', 'craft', 'knowledgePlanes', 'perception', 'senseMotive', 'stealth'],
  ],
  ['plant', 'Plant', '1d8', 2, 'medium', ['fort'], ['perception', 'stealth']],
  [
    'undead',
    'Undead',
    '1d8',
    4,
    'medium',
    ['will'],
    [
      'climb',
      'disguise',
      'fly',
      'intimidate',
      'knowledgeArcana',
      'knowledgeReligion',
      'perception',
      'senseMotive',
      'spellcraft',
      'stealth',
    ],
  ],
  ['vermin', 'Vermin', '1d8', 2, 'medium', ['fort'], []],
];
const creatureTypes = CREATURE_TYPES.map(([key, name, hitDie, ranks, bab, good, skillList]) => {
  texts[`creature-types.${key}.name`] = name;
  return {
    id: `creature-types.${key}`,
    type: 'class',
    fields: {
      hitDie,
      skillRanks: ranks,
      bab,
      goodFort: good.includes('fort'),
      goodRef: good.includes('ref'),
      goodWill: good.includes('will'),
      // No starting wealth: a creature isn't bought equipment.
      wealth: '1d6',
      creatureType: true,
    },
    ...(skillList.length
      ? {
          effects: skillList.map((s) => ({
            target: `skills.${s}.classSkill`,
            op: 'set',
            value: true,
          })),
        }
      : {}),
  };
});

// --- The creatures' items --------------------------------------------------------------------------
// Natural attacks (one item a kind, damage and rank: natural-attacks.bite-1d8), a Large creature's
// weapons at their damage (creature-weapons.greatclub-2d8), the creatures. A creature is written
// when its header, defense and statistics are whole; the others are in the report.
const ALIGNMENT = {
  LG: 'lawful-good',
  NG: 'neutral-good',
  CG: 'chaotic-good',
  LN: 'lawful-neutral',
  N: 'neutral',
  CN: 'chaotic-neutral',
  LE: 'lawful-evil',
  NE: 'neutral-evil',
  CE: 'chaotic-evil',
};
const alignmentOf = (a) => {
  if (ALIGNMENT[a]) return ALIGNMENT[a];
  const w = norm(a.replace(/^(always|usually)\s+/i, ''));
  const [law, good] = [
    /lawful/.test(w) ? 'lawful' : /chaotic/.test(w) ? 'chaotic' : 'neutral',
    /good/.test(w) ? 'good' : /evil/.test(w) ? 'evil' : 'neutral',
  ];
  return law === 'neutral' && good === 'neutral' ? 'neutral' : `${law}-${good}`;
};
const title = (s) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, ' ');
const naturalItems = new Map();
const weaponItems = new Map();
const readWeapon = (id) =>
  parseYaml(readFileSync(`${PACK}/content/weapons/${id.slice('weapons.'.length)}.yaml`, 'utf8'));
const featFinesse = 'feats.weapon-finesse';
const FEAT_CHOICE = {
  weapon: [
    'feats.weapon-focus',
    'feats.improved-critical',
    'feats.greater-weapon-focus',
    'feats.weapon-specialization',
    'feats.greater-weapon-specialization',
    'feats.martial-weapon-proficiency',
    'feats.exotic-weapon-proficiency',
    'feats.rapid-reload',
  ],
  skill: ['feats.skill-focus'],
  school: ['feats.spell-focus', 'feats.greater-spell-focus'],
};
const written = [];
for (const c of creatures) {
  const v = c.values;
  // Whole: read or corrected by hand.
  const whole = ['type', 'size', 'alignment', 'xp', 'ac', 'touch', 'flatFooted', 'hp', 'hd', 'fort']
    .concat(['ref', 'will', 'abilities', 'bab', 'cmb', 'cmd'])
    .every((k) => v[k] !== undefined);
  if (!whole) continue;
  const hd = hitDice(v.hd);
  const classLevels = c.fixedClassLevels ?? c.classLevels ?? [];
  const classTotal = classLevels.reduce((a, [, n]) => a + n, 0);
  const racial = Math.max(0, hd - classTotal);
  const type = `creature-types.${slug(v.type)}`;
  const [, , , , , goods] = CREATURE_TYPES.find(([k]) => `creature-types.${k}` === type);
  // An outsider's or racial humanoid's good saves: those its saves show (the save nearer the good
  // progression than the poor one, its ability taken off).
  let good = goods;
  if (racial > 0 && ['outsider', 'humanoid'].includes(v.type)) {
    const [, dex, con, , wis, cha] = v.abilities;
    const ab = { fort: v.type === 'undead' ? mod(cha) : mod(con), ref: mod(dex), will: mod(wis) };
    const g = 2 + Math.floor(racial / 2);
    const p = Math.floor(racial / 3);
    good = ['fort', 'ref', 'will'].filter((k) => {
      // The save feats it has (Great Fortitude, Lightning Reflexes, Iron Will) taken off too.
      const feat = {
        fort: 'feats.great-fortitude',
        ref: 'feats.lightning-reflexes',
        will: 'feats.iron-will',
      }[k];
      const base =
        { fort: v.fort, ref: v.ref, will: v.will }[k] - ab[k] - (c.feats?.includes(feat) ? 2 : 0);
      return Math.abs(base - g) < Math.abs(base - p);
    });
  }
  const names = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const none = names.filter((_, i) => v.abilities[i] === null);
  const parts = acParts(v.acParts);
  const speedText = c.offense?.speed ?? '';
  // Attacks: natural ones by their bonus (well below the primary bonus: secondary).
  const sizeAtk = SIZE_MOD[v.size];
  const finesse = c.feats?.includes(featFinesse);
  const primary =
    v.bab +
    Math.max(mod(v.abilities[0] ?? 10), finesse ? mod(v.abilities[1] ?? 10) : -99) +
    sizeAtk;
  const multi = c.feats?.includes('monster-feats.multiattack');
  const attacks = [];
  for (const a of c.attacks ?? []) {
    if (!a.dice) continue;
    let id;
    if (a.weapon) {
      const base = readWeapon(a.weapon);
      if (base.fields.damageMedium === a.dice) id = a.weapon;
      else {
        id = `creature-weapons.${a.weapon.slice('weapons.'.length)}-${a.dice}`;
        if (!weaponItems.has(id)) {
          weaponItems.set(id, {
            id,
            type: 'weapon',
            fields: { ...base.fields, damageSmall: a.dice, damageMedium: a.dice },
            ...(base.tags ? { tags: base.tags } : {}),
          });
          texts[`${id}.name`] = `${srdText[`${a.weapon}.name`]} (${a.dice})`;
        }
      }
    } else {
      const [kind, dtype] = a.natural;
      const secondary = !a.ranged && a.bonus <= primary - (multi ? 2 : 4);
      id = `natural-attacks.${kind}-${a.dice}${secondary ? '-secondary' : ''}`;
      if (!naturalItems.has(id)) {
        naturalItems.set(id, {
          id,
          type: 'weapon',
          fields: {
            category: 'natural',
            use: a.ranged ? 'ranged' : 'light',
            damageSmall: a.dice,
            damageMedium: a.dice,
            damageType: dtype,
            natural: secondary ? 'secondary' : 'primary',
            ...(a.ranged ? { range: 10 } : {}),
          },
        });
        texts[`${id}.name`] = `${title(kind)} (${a.dice}${secondary ? ', secondary' : ''})`;
      }
    }
    const at = attacks.find((x) => x.id === id);
    if (at) at.count = Math.max(at.count, a.count);
    else attacks.push({ id, count: a.count, name: a.name });
  }
  const effects = [];
  // A creature is proficient with the weapons its block gives it.
  for (const a of attacks)
    if (!a.id.startsWith('natural-attacks.'))
      effects.push({
        target: 'proficiencies.weapons',
        op: 'grant',
        value: { formula: `@${a.id}` },
      });
  // AC from the three numbers the block prints (its parts may be cut by a line of another
  // column): armor, shield and natural armor are AC − touch (armor and shield as written, the
  // rest natural); dodge is AC − flat-footed less the Dex bonus (beyond the Dodge feat's);
  // deflection, and the other touch bonuses (insight, profane…) with it, what touch has past 10,
  // Dex, size and dodge.
  const dexAc = v.abilities[1] === null ? 0 : mod(v.abilities[1]);
  const sizeAc = SIZE_MOD[v.size];
  const ac = {};
  ac.armor = parts.armor ?? 0;
  ac.shield = parts.shield ?? 0;
  ac.natural = v.ac - v.touch - ac.armor - ac.shield;
  ac.dodge = v.ac - v.flatFooted - Math.max(0, dexAc);
  ac.touchOther = v.touch - 10 - dexAc - sizeAc - ac.dodge;
  const acAdd = (target, value) => value && effects.push({ target, op: 'add', value });
  acAdd('ac.armor', ac.armor);
  acAdd('ac.shield', ac.shield);
  acAdd('ac.dodge', ac.dodge - (c.feats?.includes('feats.dodge') ? 1 : 0));
  // As deflection (insight, profane, sacred and luck count the same: touch AC and CMD).
  acAdd('ac.deflection', ac.touchOther);
  // Feats with a choice (a weapon, a skill, a school): the creature's attack, skill or school they
  // name; one that names nothing known is left out (in the report).
  const plainFeats = [];
  const choiceFeats = { weapon: [], skill: [], school: [] };
  (c.feats ?? []).forEach((id, i) => {
    const kind = Object.keys(FEAT_CHOICE).find((k) => FEAT_CHOICE[k].includes(id));
    const pick = c.featPicks?.[i] ?? '';
    if (!kind) return plainFeats.includes(id) || plainFeats.push(id);
    // A weapon proficiency feat: the creature has it already (its weapons are granted).
    if (['feats.martial-weapon-proficiency', 'feats.exotic-weapon-proficiency'].includes(id))
      return;
    let option;
    if (kind === 'weapon') {
      const p = norm(pick).replace(/s$/, '');
      option =
        attacks.find((a) => norm(a.name).replace(/s$/, '') === p)?.id ??
        attacks.find((a) => norm(a.name).includes(p) || p.includes(norm(a.name).replace(/s$/, '')))
          ?.id;
    } else if (kind === 'skill') {
      const key = skillKey(pick);
      option = key?.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
    } else
      // A school, maybe shortened ("enchant").
      option = [
        'abjuration',
        'conjuration',
        'divination',
        'enchantment',
        'evocation',
        'illusion',
        'necromancy',
        'transmutation',
      ].find((s) => norm(pick) && s.startsWith(norm(pick)));
    if (option && !choiceFeats[kind].some(([f, o]) => f === id && o === option))
      choiceFeats[kind].push([id, option]);
    else if (!option) c.unknown.push(`feat choice "${id} (${pick})"`);
  });
  const levels = racial + classTotal;
  const conMod =
    v.type === 'undead' ? mod(v.abilities[5]) : none.includes('con') ? 0 : mod(v.abilities[2]);
  const constructHp =
    v.type === 'construct'
      ? [0, 0, 0, 10, 20, 30, 40, 60, 80][SIZES.split('|').indexOf(v.size)]
      : 0;
  const item = {
    id: c.id,
    type: 'creature',
    fields: {
      cr: c.cr,
      xp: v.xp,
      alignment: alignmentOf(v.alignment),
      size: v.size.toLowerCase(),
      creatureType: type,
      hitDice: racial,
      subtypes: v.subtypes,
      goodFort: good.includes('fort'),
      goodRef: good.includes('ref'),
      goodWill: good.includes('will'),
      classes: classLevels.map(([k]) => k),
      classLevels: classLevels.map(([, n]) => n),
      ...Object.fromEntries(names.map((k, i) => [k, v.abilities[i] ?? 10])),
      none,
      naturalArmor: ac.natural,
      speed: /^\d/.test(speedText) ? num(speedText.match(/^(\d+)/)[1]) : 0,
      speeds: speedText,
      space: c.offense?.space ?? '5 ft.',
      reach: c.offense?.reach ?? '5 ft.',
      senses: c.senses ?? '',
      languages: c.languages ?? '',
      hpBase: Math.max(1, v.hp - conMod * levels - constructHp),
      feats: plainFeats,
      weaponFeats: choiceFeats.weapon.map(([id]) => id),
      weaponPicks: choiceFeats.weapon.map(([, o]) => o),
      skillFeats: choiceFeats.skill.map(([id]) => id),
      skillPicks: choiceFeats.skill.map(([, o]) => o),
      schoolFeats: choiceFeats.school.map(([id]) => id),
      schoolPicks: choiceFeats.school.map(([, o]) => o),
      skillNames: (c.skills ?? []).map((s) => s.key),
      skillRanks: (c.skills ?? []).map(() => 0),
      ranksTotal: 0,
      attacks: attacks.map((a) => a.id),
      attackCounts: attacks.map((a) => a.count),
    },
    ...(effects.length ? { effects } : {}),
  };
  texts[`${c.id}.name`] = c.name;
  if (c.description) texts[`${c.id}.description`] = c.description;
  written.push({ c, item });
}

// The same name twice (Giant Eagle, a variant's block): the second gets a number.
{
  const seen = new Map();
  for (const w of written) {
    const n = (seen.get(w.item.id) ?? 0) + 1;
    seen.set(w.item.id, n);
    if (n > 1) {
      const old = w.item.id;
      w.item.id = `${old}-${n}`;
      w.c.id = w.item.id;
      texts[`${w.item.id}.name`] = `${w.c.name} (${n})`;
    }
  }
}

// --- Writing -----------------------------------------------------------------------------------
const write = (folder, list) => {
  rmSync(`${PACK}/content/${folder}`, { recursive: true, force: true });
  mkdirSync(`${PACK}/content/${folder}`, { recursive: true });
  for (const it of list)
    writeFileSync(
      `${PACK}/content/${folder}/${it.id.slice(folder.length + 1)}.yaml`,
      stringify(it, { lineWidth: 100 }),
    );
};
const writeAll = () => {
  write('creature-types', creatureTypes);
  write('monster-feats', monsterFeats);
  write('natural-attacks', [...naturalItems.values()]);
  write('creature-weapons', [...weaponItems.values()]);
  write(
    'creatures',
    written.map((w) => w.item),
  );
  writeFileSync(
    `${PACK}/i18n/en/bestiary.yaml`,
    '# The bestiary (scripts/extensions/ogl-1e/sources/supplements/bestiary/):\n# generated by bestiary-import.mjs.\n' +
      stringify(texts, { lineWidth: 100, blockQuote: 'literal' }),
  );
};
writeAll();

// --- Calibration: each creature built by the engine (the creature start) --------------------
// Its hit points and skill ranks are set so the sheet gives the bestiary's (a skill's bonus past
// what ranks give, the most the creature's Hit Dice allow, is a racial bonus: an effect of its
// item); AC, saves, initiative, CMB, CMD and the first attack are compared: the report lists the
// differences. Run with tsx (the engine's sources): see the head of the file.
const calibration = [];
const adjustments = [];
if (!argv.includes('--no-engine')) {
  const { actFor, computeFor, loadPack } = await import('../universal-lib.ts');
  const L = loadPack('ogl-1e');
  const blank = () => ({
    specVersion: L.releases[0].manifest.specVersion,
    id: 'creature',
    packs: L.releases.map((r) => ({ id: r.manifest.id, version: r.manifest.version })),
    creating: true,
  });
  const build = (id) =>
    actFor(
      blank(),
      {
        action: { id: 'ogl-1e:create-creature' },
        policy: {},
        answers: [{ option: `ogl-1e:${id}` }],
      },
      'ogl-1e',
    );
  for (const w of written) {
    const { c, item } = w;
    const v = c.values;
    const r = build(item.id);
    if (r.result.status !== 'finished' || r.result.applyErrors) {
      calibration.push(
        `${c.name}: not built (${JSON.stringify(r.result.errors ?? r.result.applyErrors).slice(0, 200)})`,
      );
      continue;
    }
    const got = computeFor(r.character, 'ogl-1e').values;
    item.fields.hpBase = Math.max(1, item.fields.hpBase + v.hp - got['hp.max']);
    // Skills: the fewest ranks (at most the levels) that come nearest, the rest racial.
    const levels = got['level.total'];
    const ranks = [];
    const racialSkills = [];
    for (const s of c.skills ?? []) {
      const need = s.bonus - got[`skills.${s.key}.bonus`];
      const cls = got[`skills.${s.key}.classSkill`];
      let best = 0;
      for (let n = 0; n <= levels; n++) {
        const gives = n + (cls && n > 0 ? 3 : 0);
        const bestGives = best + (cls && best > 0 ? 3 : 0);
        if (Math.abs(need - gives) < Math.abs(need - bestGives)) best = n;
      }
      ranks.push(best);
      const rest = need - best - (cls && best > 0 ? 3 : 0);
      if (rest) racialSkills.push({ target: `skills.${s.key}.bonus`, op: 'add', value: rest });
    }
    item.fields.skillRanks = ranks;
    item.fields.ranksTotal = ranks.reduce((a, b) => a + b, 0);
    if (racialSkills.length) item.effects = [...(item.effects ?? []), ...racialSkills];
    // Saves, initiative, CMB and CMD: a racial bonus, an aura, a feat the text lost or the book's
    // own way makes up a small difference (up to 8): an effect of the item, listed
    // (--differences) as an adjustment.
    const adjusted = [];
    for (const [label, want, field] of [
      ['Fort', v.fort, 'saves.fort.total'],
      ['Ref', v.ref, 'saves.ref.total'],
      ['Will', v.will, 'saves.will.total'],
      ['Init', v.init, 'initiative.total'],
      // CMB and CMD: the book's own (a Tiny creature's on its Strength, an incorporeal one's,
      // a racial bonus).
      ['CMB', v.cmb ?? undefined, 'cmb.total'],
      ['CMD', v.cmd ?? undefined, 'cmd.total'],
    ]) {
      const d = want === undefined ? 0 : want - got[field];
      if (!d || Math.abs(d) > 8) continue;
      item.effects = [...(item.effects ?? []), { target: field, op: 'add', value: d }];
      got[field] = want;
      adjusted.push(`${label} ${d > 0 ? '+' : ''}${d}`);
    }
    if (adjusted.length) adjustments.push(`${c.name}: ${adjusted.join(', ')}`);
    // The rest: compared.
    const diffs = [];
    const cmp = (label, want, have) =>
      want !== undefined &&
      want !== null &&
      have !== undefined &&
      want !== have &&
      diffs.push(`${label} ${have} (book ${want})`);
    cmp('AC', v.ac, got['ac.total']);
    cmp('touch', v.touch, got['ac.touch']);
    cmp('flat-footed', v.flatFooted, got['ac.flatFooted']);
    cmp('Fort', v.fort, got['saves.fort.total']);
    cmp('Ref', v.ref, got['saves.ref.total']);
    cmp('Will', v.will, got['saves.will.total']);
    cmp('Init', v.init, got['initiative.total']);
    cmp('BAB', v.bab, got['combat.bab']);
    cmp('CMB', v.cmb, got['cmb.total']);
    cmp('CMD', v.cmd, got['cmd.total']);
    w.diffs = diffs;
    if (diffs.length) calibration.push(`${c.name}: ${diffs.join(', ')}`);
  }
  writeAll();
}

const unwritten = creatures.filter((c) => !written.some((w) => w.c === c));
console.log(
  `${written.length} creatures written` +
    (unwritten.length ? ` (not: ${unwritten.map((c) => c.name).join(', ')})` : '') +
    '; ' +
    `${written.filter((w) => w.diffs && !w.diffs.length).length} match the bestiary in every number, ${calibration.length} don't:`,
);
if (argv.includes('--differences')) {
  for (const line of calibration) console.log(`- ${line}`);
  console.log(`Adjusted (saves, initiative, CMB, CMD) for ${adjustments.length} creatures:`);
  for (const line of adjustments) console.log(`  ${line}`);
}

if (argv.includes('--parsed')) {
  const all = creatures;
  const n = (f) => all.filter(f).length;
  console.log(
    'offense',
    n((c) => c.offense),
    'attacks',
    n((c) => c.attacks.length),
    'feats',
    n((c) => c.feats?.length),
    'skills',
    n((c) => c.skills?.length),
    'class levels',
    n((c) => c.classLevels?.length),
  );
  const unk = new Map();
  for (const c of all) for (const u of c.unknown) unk.set(u, (unk.get(u) ?? 0) + 1);
  console.log(
    [...unk]
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, 70)
      .map(([k, v]) => `${v} ${k}`)
      .join('\n'),
  );
}
if (argv.includes('--feats')) {
  const name = argv[argv.indexOf('--feats') + 1];
  const c = creatures.find((x) => x.name === name);
  console.log(JSON.stringify({ feats: c.feats, picks: c.featPicks, unknown: c.unknown }));
  console.log(flat.slice(c.stats.at, c.stats.at + 700).replace(/\s*\n\s*/g, ' ¶ '));
}
if (argv.includes('--feat-labels')) {
  const name = argv[argv.indexOf('--feat-labels') + 1];
  const c = creatures.find((x) => x.name === name);
  for (const m of flat.matchAll(/\bFeats\b/g))
    if (Math.abs(m.index - c.stats.at) < 6000)
      console.log(
        m.index - c.stats.at,
        titles[zoneOf(m.index)]?.name,
        '|',
        flat.slice(m.index, m.index + 110).replace(/\s+/g, ' '),
      );
  for (const s of stats)
    if (Math.abs(s.at - c.stats.at) < 6000)
      console.log('stats at', s.at - c.stats.at, creatures.find((x) => x.stats === s)?.name);
}
await import('./monsters-import.mjs');
