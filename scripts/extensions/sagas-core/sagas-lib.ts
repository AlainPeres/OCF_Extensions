// What only the SagaS sheet's pages need from the server, as routes of the universal tools'
// server (universal-lib.ts): the data each mode's page builds on (characteristics, skills, weapons and armor as
// the pack's files write them, their names, the technological levels…) and sagas-create's random
// character. Everything else (computing the sheet, running actions, files) is the universal
// server's stateless calls.

import { computeSheet } from '../../../packages/engine/src/index.ts';
import { actFor, loadPack, packMessages } from '../universal-lib.ts';
import { parse } from 'yaml';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PACK = 'sagas-core';
const packDir = join(import.meta.dirname, '..', '..', '..', 'packs', 'sagas', 'core');
const names = packMessages(PACK) as Record<string, string>;
const nameOf = (key: string) => names[`${key}.name`] ?? key;
const key = (field: string) => `${PACK}:${field}`;

type Item = { id: string; name: string; fields: Record<string, unknown> };
/** A content folder's items as their files write them (local references), by name. */
const readContent = (folder: string): Item[] =>
  readdirSync(join(packDir, 'content', folder))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => parse(readFileSync(join(packDir, 'content', folder, f), 'utf8')))
    .map((c) => ({ id: c.id, name: nameOf(c.id), fields: c.fields ?? {} }))
    .toSorted((a, b) => a.name.localeCompare(b.name));

const CHARS = ['str', 'agi', 'end', 'dex', 'wit', 'wil', 'pre', 'ins'];
const SECONDARY = ['cco', 'rco', 'spd', 'ini'];
const skills = readContent('skills');
// The weapons, and the gear among them: a creature's attacks (natural weapons) aren't bought.
const allWeapons = readContent('weapons');
const weapons = allWeapons.filter((w) => !w.fields.natural);
// The species a character may belong to (rules/species.yaml), human first.
const species = readContent('species').toSorted(
  (a, b) => Number(b.id === 'species.human') - Number(a.id === 'species.human'),
);
// The bestiary's creatures, by name, for the creature start (rules/creatures.yaml).
const creatures = readContent('creatures').map((c) => ({
  id: key(c.id),
  name: c.name,
  category: c.fields.category,
}));
const armors = readContent('armor');
// The universe's technological levels, TL0 to TL8, by their names.
const techLevels = Array.from({ length: 9 }, (_, n) =>
  nameOf(`actions.set-tech-level.options.${n}`),
);

// The psionics universe (packs/sagas/psionics): its disciplines and powers (skills learned
// apart), and the effects Play activates, with their qualified IDs.
const PSI = 'sagas-psionics';
const psiDir = join(packDir, '..', 'psionics');
const psiNames = packMessages(PSI) as Record<string, string>;
const psiRead = (folder: string) =>
  readdirSync(join(psiDir, 'content', folder))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => parse(readFileSync(join(psiDir, 'content', folder, f), 'utf8')))
    .map((c) => ({
      id: `${PSI}:${c.id}`,
      name: psiNames[`${c.id}.name`] ?? c.id,
      description: psiNames[`${c.id}.description`] ?? '',
      fields: c.fields ?? {},
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
const psiPowers = psiRead('psi-powers');
const psionics = {
  pack: PSI,
  disciplines: psiRead('disciplines').map((d) => ({
    ...d,
    fields: {
      ...d.fields,
      powers: (d.fields.powers as string[]).map((x) => `${PSI}:${x}`),
      connected: (d.fields.connected as string[]).map((x) => `${PSI}:${x}`),
    },
  })),
  powers: psiPowers,
  effects: psiRead('psi-effects').map((e) => ({
    ...e,
    fields: { ...e.fields, power: `${PSI}:${e.fields.power}` },
  })),
};

// The magic universe (packs/sagas/magic): its domains, its spells (skills learned apart) and
// their casting data, the pack's defaults filled in.
const MAG = 'sagas-magic';
const magDir = join(packDir, '..', 'magic');
const magNames = packMessages(MAG) as Record<string, string>;
const magRead = (folder: string, defaults: Record<string, unknown> = {}) =>
  readdirSync(join(magDir, 'content', folder))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => parse(readFileSync(join(magDir, 'content', folder, f), 'utf8')))
    .map((c) => ({
      id: `${MAG}:${c.id}`,
      name: magNames[`${c.id}.name`] ?? c.id,
      description: magNames[`${c.id}.description`] ?? '',
      fields: { ...defaults, ...c.fields },
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
const magSpells = magRead('spells');
const magic = {
  pack: MAG,
  domains: magRead('domains', { free: false }).map((d) => ({
    ...d,
    fields: { ...d.fields, spells: (d.fields.spells as string[]).map((x) => `${MAG}:${x}`) },
  })),
  spells: magSpells,
  infos: magRead('spell-info', {
    ritual: false,
    damage: 'none',
    bonus: 0,
    dmax: 0,
    damageKind: 'physical',
    resistance: 'none',
    armor: 0,
    heals: 'none',
    reflects: false,
    barrier: false,
    secondary: 'none',
    mass: 1,
    size: 'none',
    shapeshift: false,
    creature: false,
  }).map((i) => ({
    ...i,
    fields: {
      ...i.fields,
      domain: `${MAG}:${i.fields.domain}`,
      spell: `${MAG}:${i.fields.spell}`,
      ...(i.fields.weapon ? { weapon: `${MAG}:${i.fields.weapon}` } : {}),
    },
  })),
};

// The supers universe (packs/sagas/supers): its powers and its advantages and disadvantages, the
// pack's defaults filled in where a file doesn't write them.
const SUP = 'sagas-supers';
const supDir = join(packDir, '..', 'supers');
const supNames = packMessages(SUP) as Record<string, string>;
const supRead = (folder: string, defaults: Record<string, unknown>) =>
  readdirSync(join(supDir, 'content', folder))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => parse(readFileSync(join(supDir, 'content', folder, f), 'utf8')))
    .map((c) => ({
      id: `${SUP}:${c.id}`,
      name: supNames[`${c.id}.name`] ?? c.id,
      description: supNames[`${c.id}.description`] ?? '',
      fields: { ...defaults, ...c.fields },
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
const supers = {
  pack: SUP,
  // A package's item (Packages): its copies group powers by name.
  packageItem: `${SUP}:packages.package`,
  families: Object.fromEntries(
    ['movement', 'attack', 'protection', 'detection', 'alteration'].map((f) => [
      f,
      supNames[`types.power.fields.family.values.${f}.name`] ?? f,
    ]),
  ),
  powers: supRead('super-powers', {
    rank: 'none',
    base: 0,
    perUnit: 0,
    divisor: 1,
    maxUnits: 0,
    priceGiven: true,
    attack: 'none',
    damagePerUnit: 0,
    dmax: 0,
    defense: 'none',
    damageKind: 'physical',
    concentration: false,
    regenerates: 'none',
    protects: 'none',
    toggles: false,
    suppresses: false,
    alters: 'none',
    reach: 'none',
    heals: false,
    resurrects: false,
    drains: false,
    limbs: false,
  }),
  traits: supRead('traits', {
    price: 0,
    variable: false,
    minPrice: 0,
    maxPrice: 0,
    limited: false,
    normal: false,
    repeatable: false,
    skills: [],
  }),
};

/** sagas-create's data. */
const createData = {
  pack: PACK,
  psionics,
  magic,
  supers,
  chars: CHARS.map((c) => ({ key: `chars.${c}`, name: nameOf(`fields.chars.${c}`) })),
  secondary: SECONDARY.map((c) => ({ key: c, name: nameOf(`fields.sec.${c}`) })),
  skills,
  weapons,
  armors,
  techLevels,
  creatures,
  species: species.map((s) => ({ id: key(s.id), name: s.name, fields: s.fields })),
  // Constraint messages, by constraint ID.
  constraints: Object.fromEntries(
    Object.entries(names)
      .filter(([k]) => k.startsWith('constraints.'))
      .map(([k, v]) => [k.slice('constraints.'.length), v]),
  ),
  fieldNames: Object.fromEntries(
    [...CHARS.map((c) => `chars.${c}`), ...SECONDARY.map((c) => `sec.${c}`)].map((k) => [
      k,
      nameOf(`fields.${k}`),
    ]),
  ),
};

/** sagas-play's data. */
const playData = {
  pack: PACK,
  psionics,
  magic,
  supers,
  chars: CHARS.map((c) => ({ key: `chars.${c}`, name: nameOf(`fields.chars.${c}`) })),
  secondary: SECONDARY.map((c) => ({ key: `sec.${c}`, name: nameOf(`fields.sec.${c}`) })),
  situational: Object.keys(loadPack(PACK).ruleset.rules?.situational ?? {})
    .filter((q) => q.startsWith(`${PACK}:`))
    .map((q) => {
      const id = q.slice(PACK.length + 1);
      return { id, name: nameOf(`situational.${id}`) };
    }),
  bands: Object.fromEntries(
    ['natural-two', 'natural-twelve', 'success', 'automatic-failure', 'failure'].map((b) => [
      b,
      nameOf(`bands.degree.${b}`),
    ]),
  ),
  items: Object.fromEntries([
    ...[...skills, ...allWeapons, ...armors, ...readContent('creatures'), ...species].map(
      (i) => [key(i.id), i] as const,
    ),
    ...psiPowers.map((i) => [i.id, i] as const),
    ...magSpells.map((i) => [i.id, i] as const),
    // A blade spell's weapon, in hand while it lasts (never bought).
    ...magRead('weapons').map((i) => [i.id, i] as const),
  ]),
  techLevels,
};

// --- sagas-create's random character ------------------------------------------------------------
type Character = {
  specVersion: string;
  id: string;
  packs: { id: string; version: string }[];
  values: Record<string, number>;
  features: { id: string; item: string; state: { learning: number } }[];
  inventory: { id: string; item: string; equipped: boolean }[];
};
const stdId = (qid: string) => qid.replace(':', '-').replace(/\./g, '-');
const standard = new Set(
  skills.filter((s) => !s.fields.generic && !s.fields.variableBase).map((s) => key(s.id)),
);
// The points left, alone (asked at every step).
const remaining = (ch: Character) =>
  (
    computeSheet(loadPack(PACK).ruleset, ch as never) as unknown as {
      values: Record<string, { value: unknown }>;
    }
  ).values[key('points.remaining')]?.value as number;
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)]!;
const addGear = (ch: Character, item: Item) => {
  let local = item.id.split('.')[1] ?? item.id;
  while (ch.inventory.some((i) => i.id === local)) local += '-2';
  ch.inventory.push({ id: local, item: key(item.id), equipped: true });
};
/** Skills and gear exist from their technological level on. */
const inUniverse = (item: Item, tl: number) => Number(item.fields.techLevel ?? 0) <= tl;

/** A random character: characteristics, skills and gear of the universe's level, within the points. */
function randomCharacter(points: number, id: string, tl: number): Character {
  const ch: Character = {
    specVersion: '0.4.0',
    id,
    packs: [{ id: PACK, version: '0.1.0' }],
    values: { [key('creation.points')]: points, [key('universe.techLevel')]: tl },
    features: [],
    inventory: [],
  };
  const ok = (list: Item[]) => list.filter((s) => inUniverse(s, tl));
  for (const c of CHARS) ch.values[key(`chars.${c}`)] = 5;
  const budget = remaining(ch);
  let fails = 0;
  while (remaining(ch) > budget / 2 && fails < 50) {
    const k = key(`chars.${pick(CHARS)}`);
    const before = ch.values[k] ?? 5;
    if (before >= 15) {
      fails++;
      continue;
    }
    ch.values[k] = before + 1;
    if (remaining(ch) < budget / 2) {
      ch.values[k] = before;
      fails++;
    }
  }
  // Generic skills are left out: they need a specialty, which only the player can name. The
  // others are standard copies, saved once raised.
  const chosen = ok(skills)
    .filter((s) => standard.has(key(s.id)))
    .toSorted(() => Math.random() - 0.5)
    .slice(0, 4 + Math.floor(Math.random() * 5));
  for (const sk of chosen)
    ch.features.push({
      id: stdId(key(sk.id)),
      item: key(sk.id),
      state: { learning: Number(sk.fields.base ?? 0) },
    });
  fails = 0;
  while (fails < 50) {
    const f = pick(ch.features);
    const before = f.state.learning;
    // Steps of 5 below 0 (-15, -10, -5, 0), then 1 by 1.
    f.state.learning = before < 0 ? before + 5 : before + 1;
    if (remaining(ch) < 0) {
      f.state.learning = before;
      fails++;
    }
  }
  const usable = ok(weapons).filter((w) =>
    ch.features.some((f) => f.item === key(String(w.fields.skill))),
  );
  if (ok(weapons).length) addGear(ch, pick(usable.length ? usable : ok(weapons)));
  // A light protection: leather or kevlar, else any of the universe.
  const light = ok(armors).filter((a) => /leather|kevlar/.test(a.id));
  if (ok(armors).length) addGear(ch, pick(light.length ? light : ok(armors)));
  return ch;
}

// --- A random psion or hero ----------------------------------------------------------------------
// The SagaS character above, then its universe's pack and its powers, through the packs' actions
// (learn-psi-power, buy-super-power), so the prices are the packs'.
type Any = any; // oxlint-disable-line typescript/no-explicit-any
// A value of the character's sheet, by its qualified ID, computed with its last pack.
const valueOf = (ch: Any, qid: string) =>
  (computeSheet(loadPack(ch.packs.at(-1).id).ruleset, ch) as Any).values[qid]?.value as
    | number
    | undefined;
const act = (ch: Any, pack: string, action: string, input: Any = {}) =>
  actFor({ ...ch, creating: true }, { action: { id: `${pack}:${action}` }, ...input });

/** A psion: three tenths of the points kept for 1 to 3 powers, learned and raised with them. */
function randomPsion(points: number, id: string, tl: number): Any {
  const reserve = Math.round(points * 0.3);
  let ch: Any = randomCharacter(points - reserve, id, tl);
  ch.values[key('creation.points')] = points;
  ch.packs.push({ id: PSI, version: '0.1.0' });
  const wanted = 1 + Math.floor(Math.random() * 3);
  for (let n = 0, tries = 0; n < wanted && tries < 20; tries++) {
    const disc = pick(psionics.disciplines);
    const held = new Set(ch.features.map((f: Any) => f.item));
    const open = disc.fields.powers.filter((p: string) => !held.has(p));
    if (!open.length) continue;
    const out: Any = act(ch, PSI, 'learn-psi-power', {
      answers: [{ option: disc.id }, { option: pick(open) }],
    });
    if (out.result.outcome?.result !== 'learned') continue;
    ch = out.character;
    n++;
  }
  delete ch.creating;
  // The points left raise the powers, steps of 5 below 0, then 1 by 1.
  const powers = ch.features.filter((f: Any) => psiPowers.some((p) => p.id === f.item));
  for (let fails = 0; powers.length && fails < 40;) {
    const f = pick(powers) as Any;
    const before = f.state.learning;
    f.state.learning = before < 0 ? before + 5 : before + 1;
    if ((valueOf(ch, key('points.remaining')) ?? 0) < 0) {
      f.state.learning = before;
      fails++;
    }
  }
  return ch;
}

/** A mage: three tenths of the points kept for 1 to 2 domains (natural or not) and spells of
 * them, written on the sheet and raised with those points. */
function randomMage(points: number, id: string, tl: number): Any {
  const reserve = Math.round(points * 0.3);
  let ch: Any = randomCharacter(points - reserve, id, tl);
  ch.values[key('creation.points')] = points;
  ch.packs.push({ id: MAG, version: '0.1.0' });
  const bought = magic.domains.filter((d) => !d.fields.free);
  const wanted = 1 + Math.floor(Math.random() * 2);
  for (let n = 0, tries = 0; n < wanted && tries < 20; tries++) {
    const d = pick(bought);
    if (ch.features.some((f: Any) => f.item === d.id)) continue;
    const out: Any = act(ch, MAG, 'learn-magic-domain', {
      params: { natural: Math.random() < 0.5 },
      answers: [{ option: d.id }],
    });
    if (out.result.outcome?.result !== 'learned') continue;
    ch = out.character;
    n++;
    // Three to five of its spells (rituals aside) on the sheet.
    const spells = (d.fields.spells as string[]).filter(
      (s) => !magic.infos.find((i) => i.fields.spell === s)?.fields.ritual,
    );
    for (let k = 3 + Math.floor(Math.random() * 3); k > 0 && spells.length; k--) {
      const s = spells.splice(Math.floor(Math.random() * spells.length), 1)[0]!;
      const learned: Any = act(ch, MAG, 'learn-spell', { answers: [{ option: s }] });
      if (learned.result.outcome?.result === 'learned') ch = learned.character;
    }
  }
  delete ch.creating;
  // The points left raise the spells, steps of 5 below 0, then 1 by 1.
  const spells = ch.features.filter((f: Any) => magSpells.some((p) => p.id === f.item));
  for (const f of spells) f.state ??= { learning: -15 };
  for (let fails = 0; spells.length && fails < 40;) {
    const f = pick(spells) as Any;
    const before = f.state.learning;
    f.state.learning = before < 0 ? before + 5 : before + 1;
    if ((valueOf(ch, key('points.remaining')) ?? 0) < 0) {
      f.state.learning = before;
      fails++;
    }
  }
  return ch;
}

/** A hero: a SagaS character, then powers bought with the hero's points until they run out. */
function randomHero(points: number, id: string, tl: number): Any {
  let ch: Any = randomCharacter(points, id, tl);
  ch.packs.push({ id: SUP, version: '0.1.0' });
  const priced = supers.powers.filter((p) => p.fields.priceGiven && p.fields.perUnit);
  for (let tries = 0; tries < 40 && (valueOf(ch, `${SUP}:supers.remaining`) ?? 0) >= 5; tries++) {
    const it = pick(priced);
    if (ch.features.some((f: Any) => f.item === it.id)) continue;
    const most = Number(it.fields.maxUnits) || 8;
    const out: Any = act(ch, SUP, 'buy-super-power', {
      params: { units: 1 + Math.floor(Math.random() * most) },
      answers: [{ option: it.id }],
    });
    if (out.result.outcome?.result === 'bought') ch = out.character;
  }
  delete ch.creating;
  return ch;
}

/** The SagaS sheet's routes (sagas.ts): each mode's data (`?for=create|play`), a random character. */
export const sheetRoutes = (path: string, query: URLSearchParams) => {
  if (path === '/api/data') return query.get('for') === 'play' ? playData : createData;
  if (path === '/api/random') {
    const points = Number(query.get('points') ?? 150);
    const tl = Math.min(8, Math.max(0, Number(query.get('tl') ?? 2) || 0));
    const universe = query.get('universe');
    const make =
      universe === 'psionics'
        ? randomPsion
        : universe === 'supers'
          ? randomHero
          : universe === 'magic'
            ? randomMage
            : randomCharacter;
    return make(points, query.get('id') || `sagas-${Date.now().toString(36)}`, tl);
  }
  return undefined;
};
