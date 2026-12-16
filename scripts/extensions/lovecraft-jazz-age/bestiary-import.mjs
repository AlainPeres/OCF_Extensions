// The Open Cthulhu Mythos
// (scripts/extensions/lovecraft-jazz-age/sources/supplements/open-cthulhu-mythos/, Open Game
// Content) into the lovecraft-jazz-age pack: its rituals (content/rituals/, a summoning ritual of
// one entity its own), its unnatural entities as creatures (content/creatures/), their attacks as
// natural weapons (content/natural-attacks/), the skills only creatures have
// (content/creature-skills/), and their texts (i18n/en/bestiary.yaml). Run it after srd-import.mjs
// (the pack's skills) and again after changing the Markdown; it replaces those files. --list prints
// what it read of each ritual and entity; --check then builds each creature with the engine (the
// creature start) and compares its sheet with its entry.
//
//   node scripts/extensions/lovecraft-jazz-age/bestiary-import.mjs [--list]
//   node --import tsx --conditions @opencharacter/source scripts/extensions/lovecraft-jazz-age/bestiary-import.mjs --check

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stringify } from 'yaml';

const PACK = 'packs/lovecraft/jazz-age';
const DIR = 'scripts/extensions/lovecraft-jazz-age/sources/supplements/open-cthulhu-mythos';
const RITUALS = `${DIR}/4_10_RITUALS_Based_on_Lovecrafts_Fiction.md`;
const ENTITIES = `${DIR}/8_50_Unnatural_ENTITIES_from_Lovecrafts_Fiction.md`;
const TABLES = `${DIR}/3_Quick_Reference_Tables.md`;
const LIST = process.argv.includes('--list');
const report = [];
const texts = {};

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/^the /, '')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
// Markdown emphasis, underlines, headings and HTML stripped; spaces before punctuation closed.
const plain = (l) =>
  l
    .replace(/<!--.*?-->/g, '')
    .replace(/<br>/g, ' ')
    .replace(/<\/?[a-z]+>/g, '')
    .replace(/^#+\s*/, '')
    .replace(/\*+/g, '')
    .replace(/(^|[\s(“"])_+|_+(?=$|[\s).,;:!?”"])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:)!?])/g, '$1')
    .replace(/\(\s+/g, '(')
    .trim();
// The SRD's "Protagonist" is "character" in this pack: capitalized at a sentence's start.
const ourWord = (l) =>
  l
    .replace(/(^|[.!?:]\s+|"|\()Protagonist(s?)\b/g, (_, pre, pl) => `${pre}Character${pl}`)
    .replace(/\bProtagonist(s?)\b/g, (_, pl) => `character${pl}`);
const range = (s) => {
  const m = /(\d+)\s*%?\s*[–-]\s*(\d+)/.exec(s);
  return m ? Math.round((Number(m[1]) + Number(m[2])) / 2) : Number(String(s).replace('%', ''));
};
const dice = (s) => s.replace(/D/g, 'd');

// --- Rituals: "1.N Name" headings, 1.1 to 1.21 -------------------------------------------------
// Each: its summary, "Study: time; SAN loss.", "Activation: time; WP cost, SAN loss.", its text.
// The Willpower cost is the Game Moderator's where the entry gives a rule ("WP = POW of the
// victim", "10 WP per 10 m radius", a cost by distance). Summon Entities' examples (one entity
// each: "Summon Shoggoth (POW 18)", their own time and cost) are rituals of their own, learned
// as the general one is.
const rituals = [];
{
  const rl = readFileSync(RITUALS, 'utf8').replace(/\r\n/g, '\n').split('\n');
  const at = [];
  rl.forEach((l, i) => {
    const m = /^(?:#+\s*)?1\.(\d+)\s+(.+?)\s*$/.exec(l);
    if (m && Number(m[1]) >= 1 && Number(m[1]) <= 21) at.push({ at: i, title: plain(m[2]) });
  });
  const end = rl.findIndex((l) => /1\.22 Building New Rituals/.test(l));
  const TIMES = /\b(hours?|days?|weeks?|months?|years?)\b/gi;
  const ritual = (title, body, study) => {
    const flat = plain(body.join(' '));
    const r = { id: `rituals.${slug(title)}`, name: title };
    const studyText = study ?? /Study:\s*(.*?)(?=\s*Activation:)/.exec(flat)?.[1] ?? '';
    r.studySan = dice(/(\d+D\d+|\d+)\s*SAN/.exec(studyText)?.[1] ?? '1');
    const last = [...studyText.split(';')[0].matchAll(TIMES)].at(-1)?.[1].toLowerCase() ?? '';
    r.elaborate = /month|year/.test(last);
    const act = /Activation:\s*(.*?)(?=\s*Description:|$)/.exec(flat)?.[1] ?? '';
    if (!/variable|=|×|WP per/i.test(act.split(/WP/).slice(0, 2).join('WP')))
      r.activationWp = /(\d+D\d+|\d+)\s*WP/.exec(act)?.[1];
    if (r.activationWp) r.activationWp = dice(r.activationWp);
    const san = /(\d+D\d+|\d+)\s*SAN/.exec(act)?.[1];
    if (san) r.activationSan = dice(san);
    r.body = body;
    return r;
  };
  at.forEach((h, k) => {
    const body = rl.slice(h.at + 1, k + 1 < at.length ? at[k + 1].at : end);
    const r = ritual(h.title, body);
    rituals.push(r);
    if (h.title !== 'Summon Entities') return;
    // The examples: "Summon X (POW n)", then "approx. 30 minutes; 12 WP, 1D10 SAN", then its text.
    const starts = [];
    body.forEach((l, i) => {
      const m = /^(?:#+\s*)?_?(Summon .+?) \(POW [^)]*\)_?\s*$/.exec(plain(l) ? l.trim() : '');
      if (m) starts.push({ i, title: plain(m[1]) });
    });
    const stop = body.findIndex((l) => l.trim().startsWith('A Summoning ritual usually requires'));
    starts.forEach((s, j) => {
      const block = body.slice(s.i + 1, j + 1 < starts.length ? starts[j + 1].i : stop);
      const first = block.findIndex((l) => plain(l) && !/^\s*\d+\s*$/.test(l));
      const cost = plain(block[first]);
      const v = ritual(
        s.title,
        [`**Activation:** ${cost}`, ...block.slice(first + 1)],
        `days; ${r.studySan.toUpperCase()} SAN`,
      );
      v.variantOf = r.id;
      v.activationLine = cost;
      rituals.push(v);
    });
    // The general ritual's text stops before the examples: they are rituals of their own.
    r.body = [...body.slice(0, starts[0].i), ...body.slice(stop)];
  });
}
const ritualIds = new Map(rituals.map((r) => [slug(r.name), r.id]));

// --- Tomes (3.N), artifacts (2.N) and cults (4.N) ----------------------------------------------
// The entries of one file: "N.M Title" headings (with or without #; a subtitle in italics after the
// title on the same line is the text's), up to the "Designing New …" section or the file's end.
const sectionsOf = (file, n) => {
  const ls = readFileSync(`${DIR}/${file}`, 'utf8').replace(/\r\n/g, '\n').split('\n');
  const at = [];
  ls.forEach((l, i) => {
    const m = new RegExp(String.raw`^(?:#+\s*)?(?:\*\*_?)?${n}\.(\d+)\s+(.+?)\s*$`).exec(l);
    if (m && Number(m[1]) >= 1 && !m[2].startsWith('Designing')) at.push({ at: i, title: m[2] });
  });
  const stop = ls.findIndex((l) => new RegExp(String.raw`${n}\.\d+ Designing`).test(l));
  return at.map((h, k) => {
    const [title, subtitle] = h.title.split(/\s+_(?=[^_]+_\s*$)/);
    const body = ls.slice(
      h.at + 1,
      k + 1 < at.length ? at[k + 1].at : stop > h.at ? stop : ls.length,
    );
    if (subtitle) body.unshift(`_${subtitle}`);
    return { title: plain(title).replace(/^CTHULHU CULT$/, 'Cthulhu Cult (Angell’s files)'), body };
  });
};
// "Label: text" ("**Rituals:**", "**SAN Loss** :"), up to the next label of the entry.
const LABELS = String.raw`(?:Language|Eras Available|Study Time & SAN loss|Unnatural Skill|Other Benefits|Rituals?|Content|Activation Cost|SAN Loss|Description)`;
// Within its paragraph: the prose after it is the description's.
const labelIn = (body, label) => {
  const re = new RegExp(String.raw`(?:^|\s)${label}\s*:\s*(.*?)(?=\s${LABELS}\s*:|$)`, 'i');
  for (const para of body.join('\n').split(/\n\s*\n/)) {
    const m = re.exec(plain(para));
    if (m) return m[1].trim();
  }
  return '';
};
const tomes = sectionsOf('6_30_TOMES_of_Arcane_Lore.md', 3).map((s) => {
  const t = { id: `tomes.${slug(s.title)}`, name: s.title, body: s.body };
  const study = labelIn(s.body, 'Study Time & SAN loss');
  const sans = [...study.matchAll(/(\d+D\d+)\s*SAN/g)].map((m) => dice(m[1]));
  t.studySan = sans[0];
  if (sans[1] && sans[1] !== sans[0]) t.studySanOther = sans[1];
  if (!t.studySan) report.push(`tome ${t.name}: no study SAN loss`);
  t.rituals = readRituals(labelIn(s.body, 'Rituals'), t);
  return t;
});
const artifacts = sectionsOf('5_20_Unnatural_ARTIFACTS.md', 2).map((s) => {
  const a = { id: `artifacts.${slug(s.title)}`, name: s.title, body: s.body };
  const act = labelIn(s.body, 'Activation Cost');
  a.activationWp = /(\d+D\d+)\s*WP/.exec(act)?.[1] && dice(/(\d+D\d+)\s*WP/.exec(act)[1]);
  // Its own SAN Loss line ("1D10 for the Sabaoth", "0/1D4"), else the activation's "1D10 SAN".
  const san = labelIn(s.body, 'SAN Loss');
  const test = /(\d+(?:D\d+)?)\s*\/\s*(\d+D\d+)/.exec(san);
  const loss = san ? /(\d+D\d+)/.exec(san) : /(\d+D\d+)\s*SAN/.exec(act);
  if (test) [a.sanSuccess, a.sanFailure] = [dice(test[1]), dice(test[2])];
  else if (loss && !/^none/i.test(san)) a.sanLoss = dice(loss[1]);
  const rit = labelIn(s.body, 'Rituals?');
  a.rituals = /^none/i.test(rit) ? [] : readRituals(rit, a);
  return a;
});
// A cult is its text: the rituals and entities it names are the description's.
const cults = sectionsOf('7_40_CULTS_with_Mythos_Associations.md', 4).map((s) => ({
  id: `cults.${slug(s.title.replace(/\s*\(.*\)$/, ''))}`,
  name: s.title,
  body: s.body,
  rituals: [],
}));

// --- The entries: "5.N Name" headings, 5.1 to 5.40 ----------------------------------------------
const lines = readFileSync(ENTITIES, 'utf8').replace(/\r\n/g, '\n').split('\n');
const heads = [];
lines.forEach((l, i) => {
  const m = /^(?:#+\s*)?(?:\*\*_?)?5\.(\d+)\s+(.+?)\s*$/.exec(l);
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 40)
    heads.push({ at: i, n: Number(m[1]), title: plain(m[2]) });
});
const DESIGN = lines.findIndex((l) => /5\.41 Designing New Entities/.test(l));
const entries = heads.map((h, k) => ({
  ...h,
  body: lines.slice(h.at + 1, k + 1 < heads.length ? heads[k + 1].at : DESIGN),
}));
// Elder Zoogs, a block of the Zoogs' entry up to its Yog-Sothothery, are a creature of their own.
{
  const zoogs = entries.find((e) => e.title === 'Zoogs');
  const a = zoogs.body.findIndex((l) => /Elder Zoogs_/.test(l));
  const b = zoogs.body.findIndex((l, i) => i > a && /Yog-Sothothery/.test(l));
  entries.push({ n: 40.5, title: 'Elder Zoogs', body: zoogs.body.slice(a + 1, b) });
  zoogs.body = [...zoogs.body.slice(0, a), ...zoogs.body.slice(b)];
}

// The quick reference table: each entity's status ("Alien Race", "Outer God"…).
const status = new Map();
for (const l of readFileSync(TABLES, 'utf8').replace(/\r\n/g, '\n').split('\n')) {
  const cells = l.split('|').slice(1, -1).map(plain);
  if (cells.length === 4 && /\/|\?\?\?/.test(cells[3]) && cells[0] !== 'Entity')
    status.set(slug(cells[0]), cells[2]);
}

// --- Reading an entry ----------------------------------------------------------------------------
const SIZES = [
  ['extremely small', 'extremely-small'],
  ['extremely large', 'extremely-large'],
  ['very small', 'very-small'],
  ['very large', 'very-large'],
  ['small', 'small'],
  ['medium', 'medium'],
  ['large', 'large'],
];
// The pack's skills, by the names the entries use; the creatures' own skills.
const SKILLS = {
  alertness: 'alertness',
  athletics: 'athletics',
  craft: 'craft',
  disguise: 'disguise',
  dodge: 'dodge',
  'foreign language': 'foreign-language',
  'foreign languages': 'foreign-language',
  history: 'history',
  insight: 'insight',
  'military science': 'military-training',
  occult: 'occult',
  science: 'science',
  search: 'search',
  stealth: 'stealth',
  swim: 'swim',
  track: 'track',
  tracking: 'track',
  unnatural: 'unnatural',
};
// "Dreamlands Lore" is Regional Lore with the specialty Dreamlands.
const SPECIAL = { 'dreamlands lore': ['regional-lore', 'Dreamlands'] };
const CREATURE_SKILLS = {
  dreaming: 'Dreaming',
  flicker: 'Flicker',
  fly: 'Fly',
  flying: 'Fly',
  pursue: 'Pursue',
};
// What the entries leave to the text, or give in a form a sheet can't hold.
const FIX = {
  // HP: 10 per size category; a Medium Colour's.
  'colour-out-of-space': { hp: 30, size: 'varies' },
  // Their block of the Zoogs' entry gives no SAN loss nor status: the Zoogs'.
  'elder-zoogs': { sanSuccess: '0', sanFailure: '1', status: 'Dreamlands Race' },
};
const labelled = (flat, label) => {
  // Up to the next label, or the next special ability ("KNOCK DOWN:").
  const m = new RegExp(
    `(?:^|\\s)${label}:\\s*(.*?)(?=\\s(?:Size category|Movement|Armor|vs Lethal Damage|Attacks|Skills|Rituals|SAN Loss):|\\s[A-Z][A-Z’' -]{3,}(?:\\s\\([^)]*\\))?:|$)`,
  ).exec(flat);
  return m?.[1].trim();
};

function read(e) {
  const id = slug(e.title.replace(/\s*\(entity\)$/, ''));
  const flat = plain(e.body.join(' '));
  const c = { id: `creatures.${id}`, local: id, name: e.title.replace(/\s*\(entity\)$/, '') };
  const stat = (k) => {
    const m = new RegExp(`\\b${k}\\s*(N/A|\\d+(?:\\s*[–-]\\s*\\d+)?)`).exec(flat);
    return m ? (m[1] === 'N/A' ? 0 : range(m[1])) : undefined;
  };
  c.pow = stat('POW');
  c.godlike = stat('STR') === undefined && stat('DEX') === undefined;
  if (!c.godlike) {
    for (const k of ['STR', 'CON', 'DEX', 'INT', 'HP', 'WP']) c[k.toLowerCase()] = stat(k);
    const size = (labelled(flat, 'Size category') ?? '').toLowerCase();
    c.size = SIZES.find(([w]) => size.includes(w))?.[1] ?? 'medium';
    const armor = labelled(flat, 'Armor') ?? '';
    c.armor = /^(none|only)/i.test(armor) ? 0 : Number(/(\d+)/.exec(armor)?.[1] ?? 0);
    c.skills = readSkills(labelled(flat, 'Skills') ?? '', c);
    c.attacks = readAttacks(labelled(flat, 'Attacks') ?? '', c);
  }
  c.rituals = readRituals(labelled(flat, 'Rituals') ?? '', c);
  const san = /SAN Loss:\s*(\d+(?:D\d+)?)\s*\/\s*(\d+(?:D\d+)?)/.exec(flat);
  if (san) [c.sanSuccess, c.sanFailure] = [dice(san[1]), dice(san[2])];
  else if (!FIX[id]?.sanFailure) report.push(`${c.name}: no SAN loss`);
  c.status = status.get(id) ?? status.get(slug(c.name.replace(/\s*\(.*\)/, '')));
  Object.assign(c, FIX[id]);
  if (!c.godlike && c.wp !== undefined && c.wp !== c.pow)
    report.push(`${c.name}: WP ${c.wp} ≠ POW ${c.pow}`);
  c.description = describe(e.body, c);
  return c;
}

// "Aklo Sabaoth (Dagon and Hydra), Summon Entities (Shoggoth), Inflict Harm.": the rituals, a
// summoning of one entity its own ritual where there is one ("Summon Shoggoth"); the entity
// contacted or summoned otherwise is the description's.
function readRituals(text, c) {
  const out = [];
  const byLength = rituals
    .filter((r) => !r.variantOf)
    .toSorted((a, z) => z.name.length - a.name.length);
  for (const part of text.replace(/\.$/, '').split(/,(?![^(]*\))/)) {
    const lower = part.toLowerCase().replace(/summon entity\b/, 'summon entities');
    const r = byLength.find((x) => lower.includes(x.name.toLowerCase()));
    if (!r) {
      if (part.trim().length < 50 && /[A-Z]/.test(part))
        report.push(`${c.name}: ritual "${part.trim()}" unknown`);
      continue;
    }
    const target = /\(([^)]*)\)/.exec(part)?.[1];
    const own =
      r.name === 'Summon Entities' &&
      target &&
      (ritualIds.get(`summon-${slug(target)}`) ??
        ritualIds.get(`summon-${slug(target).replace(/s$/, '')}`));
    out.push(own || r.id);
  }
  return [...new Set(out)];
}

// "Alertness (odors) 60%, Athletics 30–60%, …": the pack's skills (and their specialties), the
// creatures' own; the rest is text.
function readSkills(text, c) {
  const out = { names: [], ratings: [], specialties: [], own: [], ownRatings: [] };
  for (const m of text.matchAll(
    /([A-Z][A-Za-z ]*?)\s*(?:\(([^)]*)\))?\s+(\d+(?:\s*[–-]\s*\d+)?)%/g,
  )) {
    const name = m[1].trim().toLowerCase();
    const rating = range(m[3]);
    if (SPECIAL[name]) {
      out.names.push(SPECIAL[name][0]);
      out.specialties.push(SPECIAL[name][1]);
      out.ratings.push(rating);
    } else if (SKILLS[name]) {
      out.names.push(SKILLS[name]);
      out.specialties.push(m[2] ?? '');
      out.ratings.push(rating);
    } else if (CREATURE_SKILLS[name]) {
      out.own.push(`creature-skills.${slug(CREATURE_SKILLS[name])}`);
      out.ownRatings.push(rating);
    } else report.push(`${c.name}: skill "${m[0]}" left to the text`);
  }
  if (text && !out.names.length && !out.own.length)
    report.push(`${c.name}: skills "${text}" left to the text`);
  return out;
}

// "Claw Rake 50%, Lethality 10% (plus KNOCK DOWN…). Bite 40%, damage 1D8+2": each attack's name,
// chance, damage dice or Lethality and armor piercing. The notes are the description's.
const attacks = new Map();
function readAttacks(text, c) {
  const out = [];
  // A name is capitalized, isn't one of an attack's own words ("Lethality 10%") nor a special
  // ability's ("STUN damage").
  const named = String.raw`(?:\(\d×\)\s*)?(?!(?:Lethality|Lethal|Armor|Kill|Can|See|The|Range|Plus)\b|[A-Z]{2,}\b)[A-Z][A-Za-z&/’' -]*?`;
  const re = new RegExp(
    String.raw`(${named})\s+(\d+%(?:\s*[–-]\s*\d+%)?)(.*?)(?=[.,]?\s+${named}\s+\d+%|$)`,
    'g',
  );
  for (const m of text.matchAll(re)) {
    const name = m[1].replace(/^\(\d×\)\s*/, '').trim();
    const rest = m[3];
    const a = { name, chance: range(m[2]) };
    const dmg = /damage\s+(\d+D\d+(?:\s*[+-]\s*\d+)?|\d+)\b/i.exec(rest);
    if (dmg) a.damage = dice(dmg[1].replace(/\s+/g, ''));
    const leth = /Lethality\s+(\d+)%/i.exec(rest);
    if (leth) a.lethality = Number(leth[1]);
    const ap = /Armor Piercing\s+(\d+)/i.exec(rest);
    if (ap) a.armorPiercing = Number(ap[1]);
    if (!a.damage && !a.lethality)
      report.push(`${c.name}: attack ${name} without damage (its text)`);
    // A flat damage ("damage 1") is a die of one face.
    if (a.damage && /^\d+$/.test(a.damage)) a.damage = `${a.damage}d1`;
    a.skill = /spear|saber|dagger|weapon|trident/i.test(name)
      ? 'melee-weapons'
      : /gun|slingshot/i.test(name)
        ? 'firearms'
        : 'unarmed-combat';
    const key = slug(
      [name, a.damage, a.lethality && `l${a.lethality}`, a.armorPiercing && `ap${a.armorPiercing}`]
        .filter(Boolean)
        .join(' '),
    );
    a.id = `natural-attacks.${key}`;
    attacks.set(a.id, a);
    out.push(a);
  }
  if (text && !out.length) report.push(`${c.name}: attacks "${text}" not read`);
  return out;
}

// The description: the entry's text without its stat table, page numbers and markup, a paragraph
// a page break cut joined again; its status first.
function describe(body, c) {
  const paras = [];
  let cur = [];
  const flush = () => {
    if (cur.length) paras.push(cur.join(' '));
    cur = [];
  };
  for (const raw of body) {
    if (/^\s*\|/.test(raw) || /^\s*\d+\s*$/.test(raw)) continue;
    const l = plain(raw);
    if (!l) {
      flush();
      continue;
    }
    // The stat lines (Rat Things', Leng Folk's…).
    if (/^STR\s*\d/.test(l)) continue;
    cur.push(l);
  }
  flush();
  // A paragraph a page number cut: no closing punctuation, the next one starts in lower case.
  const joined = [];
  for (const p of paras) {
    const last = joined.at(-1);
    if (last && !/[.:!?”"…)]$/.test(last) && /^[a-z]/.test(p))
      joined[joined.length - 1] = `${last} ${p}`;
    else joined.push(p);
  }
  const head = c.status ? [/[?."”]$/.test(c.status) ? c.status : `${c.status}.`] : [];
  const kept = joined.map(withoutReserved).filter((p) => !/^["“]?\[…\]["”]?\.?$/.test(p));
  return ourWord([...head, ...kept].join('\n\n'));
}

// The names the Open Cthulhu Mythos reserves as Product Identity (Cthulhu Eternal, APOCTHULHU,
// FHTAGN) stay out of the pack's texts: the chant of Lovecraft's Cthulhu worshippers, which holds
// the last, is "[…]" where the entries quote it (a paragraph of the chant alone goes).
const RESERVED = /cthulhu eternal|apocthulhu|fhtagn/i;
function withoutReserved(p) {
  return p
    .replace(/["“]Ph['’]nglui[^"”]*?fhtagn([.!]?)["”]/g, '"[…]$1"')
    .replace(/Ph['’]nglui.*?fhtagn([.!]?)/g, '[…]$1')
    .replace(/(?:Cthulhu )?fhtagn!?\s*/gi, '');
}

const creatures = entries.map(read);

// --- Writing ------------------------------------------------------------------------------------
const write = (folder, items) => {
  rmSync(`${PACK}/content/${folder}`, { recursive: true, force: true });
  mkdirSync(`${PACK}/content/${folder}`, { recursive: true });
  for (const it of items)
    writeFileSync(`${PACK}/content/${it.id.replace('.', '/')}.yaml`, stringify(it));
};
for (const s of Object.values(SKILLS).concat(Object.values(SPECIAL).map((x) => x[0])))
  if (!existsSync(`${PACK}/content/skills/${s}.yaml`)) report.push(`no pack skill ${s}`);
// What a ritual's effect does that the rules resolve (rules/rituals.yaml); the others are their text.
const RITUAL_EFFECTS = {
  'rituals.accelerated-healing': 'healing',
  'rituals.annihilation': 'annihilation',
  'rituals.banish-entity': 'banish',
  'rituals.body-swap': 'body-swap',
  'rituals.dominate-will': 'domination',
  'rituals.elder-sign': 'ward',
  'rituals.erase-memories': 'erase-memories',
  'rituals.inflict-harm': 'harm',
  'rituals.music-of-the-spheres': 'unnatural',
  'rituals.summon-entities': 'summon',
  'rituals.aklo-sabaoth': 'contact',
  'rituals.dho-hna-formula': 'vision',
  'rituals.elixir-of-life': 'reanimate',
  'rituals.essential-saltes': 'resurrect',
  'rituals.forge-ancestral-bond': 'ancestral',
  'rituals.open-dimensional-rift': 'rift',
  'rituals.powder-of-ibn-ghazi': 'reveal',
  'rituals.voorish-sign': 'reveal',
  'rituals.prolong-life': 'prolong',
  'rituals.see-through-the-ages': 'foresight',
  'rituals.sign-of-koth': 'koth',
};
write(
  'rituals',
  rituals.map((r) => {
    texts[`${r.id}.name`] = r.name;
    const general = rituals.find((x) => x.id === r.variantOf);
    const head = general
      ? [
          `A Summon Entities ritual for one entity, learned as ${general.name} is (study: days; ${general.studySan.toUpperCase()} SAN).`,
        ]
      : [];
    texts[`${r.id}.description`] = [...head, describe(r.body, {})].join('\n\n');
    const fields = { studySan: r.studySan };
    if (r.elaborate) fields.elaborate = true;
    if (r.activationWp) fields.activationWp = r.activationWp;
    if (r.activationSan) fields.activationSan = r.activationSan;
    const effect = RITUAL_EFFECTS[r.id] ?? (r.variantOf ? 'summon' : undefined);
    if (effect) fields.effect = effect;
    return { id: r.id, type: 'ritual', fields };
  }),
);
// What a tome does beyond its SAN loss and Unnatural, as its entry says ("Other Benefits", the
// SAN test after the study, an automatic ritual, what pursues the scholar): rules/lore.yaml plays
// it. "A skill for Dreamlands knowledge" is Regional Lore (the Dreamlands specialty, picked);
// "Dreamlands manipulation" is Dreaming. The Pnakotic Manuscripts' and the Books of Hsan's
// Dreamlands version is their other one.
const TOME_EFFECTS = {
  'tomes.azathoth-and-other-horrors': {
    aftermath: 'disorder',
    aftermathDisorder: 'disorders.azathoths-nightmares',
  },
  'tomes.book-of-azathoth': {
    bonus: [['creature-skills.dreaming', 10]],
    aftermath: 'motivation',
    glimpseSan: '1d4',
  },
  'tomes.book-of-dzyan': { aftermath: 'motivation' },
  'tomes.brick-cylinders-of-kadatheron': {
    bonus: [['skills.regional-lore', 15]],
    aftermath: 'motivation',
  },
  'tomes.daemonolatreiae-libri-iii': {
    bonus: [['skills.occult', 5]],
    aftermath: 'disorder',
    aftermathDisorder: 'disorders.punish-the-persecutor',
  },
  'tomes.ilarnek-papyri': { bonus: [['skills.regional-lore', 10]], aftermath: 'motivation' },
  'tomes.king-in-yellow-play': { aftermath: 'disorder', aftermathDisorder: 'disorders.obsession' },
  'tomes.liber-damnatus-damnationum': { bonus: [['skills.occult', 10]], curse: 'shadow' },
  'tomes.nameless-book': { grantsRitual: 'rituals.see-through-the-ages', curse: 'vision' },
  'tomes.necronomicon': { bonus: [['skills.occult', 10]], curse: 'devouring-things' },
  'tomes.pnakotic-manuscripts': {
    bonus: [['skills.regional-lore', 10]],
    aftermath: 'disorder',
    aftermathDisorder: 'disorders.blurred-reality',
    otherOnly: true,
  },
  'tomes.scientific-notes-of-dr-herbert-west': {
    bonus: [
      ['skills.science', 10],
      ['skills.medicine', 10],
    ],
    aftermath: 'motivation',
  },
  'tomes.seven-cryptic-books-of-hsan': { bonus: [['skills.regional-lore', 10]], otherOnly: true },
};
const tomeEffects = (id) => {
  const { bonus = [], ...rest } = TOME_EFFECTS[id] ?? {};
  return {
    ...(bonus.length
      ? { bonusSkills: bonus.map((b) => b[0]), bonusAmounts: bonus.map((b) => b[1]) }
      : {}),
    ...rest,
  };
};
// What an artifact's use does beyond its costs: the implant's SAN paid once, the tiaras sparing
// the Esoteric Order's priests, the idol's nightly SAN tests.
const ARTIFACT_EFFECTS = {
  'artifacts.mi-go-communication-implant': { sanOnce: true },
  'artifacts.golden-tiaras-of-the-deep-ones': { initiatesExempt: true },
  'artifacts.cthulhu-idol': { nightly: true },
  'artifacts.jade-soul-amulet': { summonsHunter: true },
};
for (const [folder, list, type, fields] of [
  [
    'tomes',
    tomes,
    'tome',
    (x) => ({
      studySan: x.studySan,
      ...(x.studySanOther ? { studySanOther: x.studySanOther } : {}),
      ...tomeEffects(x.id),
    }),
  ],
  [
    'artifacts',
    artifacts,
    'artifact',
    (x) => ({
      ...Object.fromEntries(
        ['activationWp', 'sanLoss', 'sanSuccess', 'sanFailure']
          .filter((k) => x[k])
          .map((k) => [k, x[k]]),
      ),
      ...ARTIFACT_EFFECTS[x.id],
    }),
  ],
  ['cults', cults, 'cult', () => ({})],
])
  write(
    folder,
    list.map((x) => {
      texts[`${x.id}.name`] = x.name;
      texts[`${x.id}.description`] = describe(x.body, {});
      const f = fields(x);
      if (x.rituals.length) f.rituals = x.rituals;
      return { id: x.id, type, fields: f };
    }),
  );
const ownSkills = [...new Set(Object.values(CREATURE_SKILLS))];
write(
  'creature-skills',
  ownSkills.map((name) => {
    const id = `creature-skills.${slug(name)}`;
    texts[`${id}.name`] = name;
    texts[`${id}.description`] =
      `A creature's skill (${name}): its rating is the creature's entry's.`;
    return { id, type: 'skill', fields: { base: 0, creature: true } };
  }),
);
write(
  'natural-attacks',
  [...attacks.values()].map((a) => {
    texts[`${a.id}.name`] = a.name;
    const fields = { skill: `skills.${a.skill}`, natural: true };
    if (a.damage) fields.damage = a.damage;
    if (a.lethality) fields.lethality = a.lethality;
    if (a.armorPiercing) fields.armorPiercing = a.armorPiercing;
    return { id: a.id, type: 'weapon', fields };
  }),
);
// How a creature takes damage, from its entry: its "vs Lethal Damage" category and the special
// abilities that change the damage it takes or its tests (rules/creatures.yaml).
const VS_LETHAL = [
  [/^PARTIALLY IMMUNE.*50%/s, 'star-spawn'],
  [/^PARTIALLY IMMUNE/, 'lesser-digit'],
  [/^PARTIALLY RESILIENT/, 'weapon-resilient'],
  [/^PARTIALLY NON/, 'non-corporeal'],
  [/^RESILIENT TO FIREARMS/, 'firearm-resilient'],
  [/^HIGHLY RESILIENT|^LARGE/, 'highly-resilient'],
  [/^RESILIENT.*(less|subtracting)[^.]*armor/s, 'resilient-armor'],
  [/^RESILIENT/, 'resilient'],
  [/^MASSIVE/, 'massive'],
  [/^UNEARTHLY/, 'odd-even'],
  [/^SUSCEPTIBLE/, 'susceptible'],
  [/^IMMUNE/, 'immune'],
];
const TRAITS = [
  [/^UNNATURAL ORGANISM:/m, 'unnatural-organism'],
  [/^FORMLESS:[^\n]*critical/m, 'unnatural-organism'],
  [/^RESILIENT TO PUNCTURE AND BULLETS:/m, 'puncture-resistant'],
  [/^RESISTANT TO PHYSICAL DAMAGE:/m, 'physical-resistant'],
  [/^UNNATURAL MATTER:/m, 'unnatural-matter'],
  [/^UNNATURAL ARMOR:/m, 'unnatural-armor'],
  [/^TRANSCENDENCE:/m, 'transcendent'],
  [/^VULNERABILITY TO ELECTRICITY:/m, 'electricity-vulnerable'],
  [/^VULNERABILITY TO SUNLIGHT:/m, 'sunlight-vulnerable'],
  [/^REGENERATION:/m, 'regeneration'],
  [/^FLICKER:/m, 'flicker'],
  [/^FEAST ON CORPSES:/m, 'feast'],
  [/^FRENZY:/m, 'frenzy'],
  [/UNNATURAL (?:SWIFTNESS|SPEED):/m, 'swift'],
];
function damageTraits(text) {
  const vs = /vs Lethal Damage:\s*([^\n]*)/.exec(text)?.[1] ?? '';
  const vsLethal = VS_LETHAL.find(([re]) => re.test(vs))?.[1] ?? 'normal';
  const traits = [...new Set(TRAITS.filter(([re]) => re.test(text)).map(([, t]) => t))];
  const light = /^(?:SENSITIVITY TO LIGHT|SENSITIVE TO LIGHT|LIGHT SENSITIVITY):([^\n]*)/m.exec(
    text,
  )?.[1];
  const lightSensitivity = !light
    ? 'none'
    : /candlelight/.test(light)
      ? 'strong'
      : /[–-]40%/.test(light)
        ? 'normal'
        : 'mild';
  return { vsLethal, traits, lightSensitivity };
}
write(
  'creatures',
  creatures.map((c) => {
    texts[`${c.id}.name`] = c.name;
    texts[`${c.id}.description`] = c.description;
    const fields = c.godlike
      ? { godlike: true, pow: c.pow }
      : {
          size: c.size,
          str: c.str,
          con: c.con,
          dex: c.dex,
          int: c.int,
          pow: c.pow,
          hp: c.hp,
          armor: c.armor,
        };
    if (c.sanSuccess) Object.assign(fields, { sanSuccess: c.sanSuccess, sanFailure: c.sanFailure });
    if (!c.godlike)
      Object.assign(fields, {
        skillNames: c.skills.names,
        skillRatings: c.skills.ratings,
        skillSpecialties: c.skills.specialties,
        creatureSkills: c.skills.own,
        creatureSkillRatings: c.skills.ownRatings,
        attacks: c.attacks.map((a) => a.id),
        attackChances: c.attacks.map((a) => a.chance),
      });
    if (c.rituals.length) fields.rituals = c.rituals;
    if (!c.godlike) {
      const d = damageTraits(c.description);
      if (d.vsLethal !== 'normal') fields.vsLethal = d.vsLethal;
      if (d.traits.length) fields.traits = d.traits;
      if (d.lightSensitivity !== 'none') fields.lightSensitivity = d.lightSensitivity;
    }
    return { id: c.id, type: 'creature', fields };
  }),
);
for (const [k, v] of Object.entries(texts))
  if (RESERVED.test(v)) throw new Error(`${k}: a name the Open Cthulhu Mythos reserves`);
writeFileSync(
  `${PACK}/i18n/en/bestiary.yaml`,
  "# The Open Cthulhu Mythos' rituals and entities, their attacks and the creatures' own skills\n# (scripts/extensions/lovecraft-jazz-age/sources/supplements/open-cthulhu-mythos/):\n# generated by bestiary-import.mjs.\n" +
    stringify(texts, { lineWidth: 100, blockQuote: 'literal' }),
);
if (LIST)
  for (const r of rituals)
    console.log(
      `${r.name}: study ${r.studySan}${r.elaborate ? ' (Elaborate)' : ''}; activation ${r.activationWp ?? '—'} WP, ${r.activationSan ?? '—'} SAN`,
    );
if (LIST) {
  for (const x of tomes)
    console.log(
      `tome ${x.name}: ${x.studySan}${x.studySanOther ? ` / ${x.studySanOther}` : ''}; ${x.rituals.join(', ')}`,
    );
  for (const x of artifacts)
    console.log(
      `artifact ${x.name}: ${x.activationWp ?? '—'} WP, SAN ${x.sanLoss ?? (x.sanFailure ? `${x.sanSuccess}/${x.sanFailure}` : '—')}; ${x.rituals.join(', ')}`,
    );
  for (const x of cults) console.log(`cult ${x.name}: ${x.rituals.join(', ')}`);
}
if (LIST)
  for (const c of creatures) {
    const s = c.godlike
      ? `POW ${c.pow} (god-like)`
      : `STR ${c.str} CON ${c.con} DEX ${c.dex} INT ${c.int} POW ${c.pow} HP ${c.hp} AP ${c.armor} ${c.size}`;
    console.log(`${c.name} [${c.status ?? '?'}]: ${s}; SAN ${c.sanSuccess}/${c.sanFailure}`);
    if (c.rituals.length) console.log(`  rituals: ${c.rituals.join(', ')}`);
    if (c.godlike) continue;
    console.log(
      `  skills: ${c.skills.names.map((n, i) => `${n}${c.skills.specialties[i] ? ` (${c.skills.specialties[i]})` : ''} ${c.skills.ratings[i]}`).join(', ')}${c.skills.own.length ? `; own: ${c.skills.own.map((n, i) => `${n} ${c.skills.ownRatings[i]}`).join(', ')}` : ''}`,
    );
    console.log(
      `  attacks: ${c.attacks.map((a) => `${a.name} ${a.chance}% ${a.damage ?? ''}${a.lethality ? ` L${a.lethality}` : ''}${a.armorPiercing ? ` AP${a.armorPiercing}` : ''}`).join('; ')}`,
    );
  }
console.log(
  `${rituals.length} rituals, ${tomes.length} tomes, ${artifacts.length} artifacts, ${cults.length} cults, ${creatures.length} creatures (${creatures.filter((c) => c.godlike).length} god-like), ${attacks.size} natural attacks, ${ownSkills.length} creature skills`,
);
if (report.length) console.log(report.join('\n'));

// --- --check: each creature through the pack's creature start -----------------------------------
// Its sheet against its entry: the stats, Hit Points, Willpower, Armor, each skill's rating, each
// attack's chance, its rituals, no bare hands, the sheet finished and no rules issue.
if (process.argv.includes('--check')) {
  const { applyChanges, computeSheet, startAction } =
    await import('../../../packages/engine/src/index.ts');
  const { loadPack } = await import('../universal-lib.ts');
  const P = 'lovecraft-jazz-age';
  const L = loadPack(P);
  const R = L.ruleset;
  let good = 0;
  const problems = [];
  for (const c of creatures.filter((x) => !x.godlike)) {
    const ch = {
      specVersion: L.releases[0].manifest.specVersion,
      id: 'creature-check',
      packs: L.releases.map((r) => ({ id: r.manifest.id, version: r.manifest.version })),
      creating: true,
    };
    const r = startAction(R, ch, {
      action: { id: `${P}:create-creature` },
      answers: [{ option: `${P}:${c.id}` }],
      policy: { choices: 'pause' },
    });
    if (r.status !== 'finished') {
      problems.push(`${c.name}: the start ${r.status}`);
      continue;
    }
    const a = applyChanges(
      R,
      ch,
      r.proposedChanges.filter((x) => x.to === 'self').map((x) => x.change),
    );
    if (!a.ok) {
      problems.push(`${c.name}: ${JSON.stringify(a.errors).slice(0, 200)}`);
      continue;
    }
    const s = computeSheet(R, a.character);
    const V = (f) => s.values[`${P}:${f}`]?.value;
    const copies = [
      ...(a.character.features ?? []),
      ...(a.character.inventory ?? []),
      ...(s.standardCopies ?? []).map((x) => ({ id: x.entry, item: x.item })),
    ];
    const held = (item) => copies.filter((x) => x.item === `${P}:${item}`);
    const rating = (item) => {
      const saved = held(item).find((x) => x.state?.rating !== undefined);
      return saved ? saved.state.rating : R.content[`${P}:${item}`]?.fields.base;
    };
    const bad = [
      ['STR', c.str, V('stats.str')],
      ['CON', c.con, V('stats.con')],
      ['DEX', c.dex, V('stats.dex')],
      ['INT', c.int, V('stats.int')],
      ['POW', c.pow, V('stats.pow')],
      ['HP', c.hp, V('hp.max')],
      ['WP', c.wp ?? c.pow, V('wp.max')],
      ['Armor', c.armor, V('armor.worn')],
      ...c.skills.names.map((k, i) => [k, c.skills.ratings[i], rating(`skills.${k}`)]),
      ...c.skills.own.map((k, i) => [k, c.skills.ownRatings[i], rating(k)]),
      ...c.attacks.map((x) => [x.name, x.chance, held(x.id)[0]?.state?.chance]),
    ]
      .filter(([, book, sheet]) => book !== sheet)
      .map(([k, book, sheet]) => `${k} ${book} ≠ ${sheet}`);
    for (const id of c.rituals) if (!held(id).length) bad.push(`no ${id}`);
    if (held('weapons.bare-hands-and-feet').length) bad.push('bare hands');
    if (a.character.creating) bad.push('still being created');
    const issues = [...(s.errors ?? []), ...(s.issues ?? [])];
    if (issues.length) bad.push(`issues ${JSON.stringify(issues).slice(0, 200)}`);
    if (bad.length) problems.push(`${c.name}: ${bad.join('; ')}`);
    else good++;
  }
  console.log(`--check: ${good} creature sheets match their entries`);
  if (problems.length) console.log(problems.join('\n'));
}
