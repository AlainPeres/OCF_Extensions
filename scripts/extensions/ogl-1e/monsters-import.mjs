// The creatures' universal monster abilities (rules/monsters.yaml), read from their description
// (i18n/en/bestiary.yaml, written by bestiary-import.mjs): fast healing, regeneration, ferocity,
// and the special attacks with numbers (constrict, trample, rend, breath weapon, frightful
// presence, burn, powerful charge, rake, swallow whole, energy drain, stench, distraction, poison,
// gaze, paralysis, whirlwind), each with its dice, save DC, save and energy, written into the
// creature's item (content/creatures/). Run after bestiary-import.mjs, which runs it at its end:
//
//   node scripts/extensions/ogl-1e/monsters-import.mjs

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parse, stringify } from 'yaml';

const PACK = 'packs/ogl/1e';
const texts = parse(readFileSync(`${PACK}/i18n/en/bestiary.yaml`, 'utf8'));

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

let total = 0;
let withAny = 0;
for (const file of readdirSync(`${PACK}/content/creatures`)) {
  const path = `${PACK}/content/creatures/${file}`;
  const item = parse(readFileSync(path, 'utf8'));
  const text = texts[`${item.id}.description`] ?? '';
  const found = [];
  for (const [kind, re, save] of KINDS) {
    const m = re.exec(text);
    if (m) found.push(read(kind, m[1], save));
  }
  const fast = /\bfast healing (\d+)/i.exec(text);
  const regen = /\bregeneration (\d+)/i.exec(text);
  const f = item.fields;
  for (const k of Object.keys(f)) if (k.startsWith('ability') || k === 'fastHealing') delete f[k];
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
