// The chapter 13 sample traps as `trap` content (rules/hazards.yaml): content/traps and their
// names (i18n/en/traps.yaml). The SRD's Markdown runs the trap blocks in two columns, so the
// numbers are kept in the table below, read from the blocks.
//   node scripts/extensions/ogl-1e/traps-import.mjs
// Fields: cr, kind, perceptionDc, disableDc, trigger, reset; avoid (a Reflex DC that avoids the
// trap); fall (a pit's dice); attack, touch, hitsDie (spikes: 1dN hits), damage; save (fort, ref
// or will), saveDc, saveMode, effect, fixed, reduced, empowered, energy; poison; neverMiss; drain;
// rounds.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const PACK = 'packs/ogl/1e';
const mech = { kind: 'mechanical' };
const magic = { kind: 'magic' };
const TRAPS = [
  [
    'arrow',
    'Arrow trap',
    { ...mech, cr: 1, p: 20, d: 20, trigger: 'touch', reset: 'none', attack: 15, damage: '1d8+1' },
  ],
  [
    'pit',
    'Pit trap',
    { ...mech, cr: 1, p: 20, d: 20, trigger: 'location', reset: 'manual', fall: '1d6', avoid: 20 },
  ],
  [
    'poisoned-dart',
    'Poisoned dart trap',
    {
      ...mech,
      cr: 1,
      p: 20,
      d: 20,
      trigger: 'touch',
      reset: 'none',
      attack: 10,
      damage: '1d3',
      poison: 'greenblood-oil',
    },
  ],
  [
    'swinging-axe',
    'Swinging axe trap',
    {
      ...mech,
      cr: 1,
      p: 20,
      d: 20,
      trigger: 'location',
      reset: 'manual',
      attack: 10,
      damage: '1d8+1',
    },
  ],
  [
    'burning-hands',
    'Burning hands trap',
    {
      ...magic,
      cr: 2,
      p: 26,
      d: 26,
      trigger: 'proximity',
      reset: 'automatic',
      save: 'ref',
      saveDc: 11,
      effect: '2d4',
      energy: 'fire',
    },
  ],
  [
    'javelin',
    'Javelin trap',
    {
      ...mech,
      cr: 2,
      p: 20,
      d: 20,
      trigger: 'location',
      reset: 'none',
      attack: 15,
      damage: '1d6+6',
    },
  ],
  [
    'spiked-pit',
    'Spiked pit trap',
    {
      ...mech,
      cr: 2,
      p: 20,
      d: 20,
      trigger: 'location',
      reset: 'manual',
      fall: '1d6',
      avoid: 20,
      attack: 10,
      hitsDie: 4,
      damage: '1d4+2',
    },
  ],
  [
    'acid-arrow',
    'Acid arrow trap',
    {
      ...magic,
      cr: 3,
      p: 27,
      d: 27,
      trigger: 'proximity',
      reset: 'none',
      attack: 2,
      touch: true,
      damage: '2d4',
      energy: 'acid',
      rounds: 4,
    },
  ],
  [
    'camouflaged-pit',
    'Camouflaged pit trap',
    { ...mech, cr: 3, p: 25, d: 20, trigger: 'location', reset: 'manual', fall: '3d6', avoid: 20 },
  ],
  [
    'electricity-arc',
    'Electricity arc trap',
    {
      ...mech,
      cr: 4,
      p: 25,
      d: 20,
      trigger: 'touch',
      reset: 'none',
      save: 'ref',
      saveDc: 20,
      effect: '4d6',
      energy: 'electricity',
    },
  ],
  [
    'wall-scythe',
    'Wall scythe trap',
    {
      ...mech,
      cr: 4,
      p: 20,
      d: 20,
      trigger: 'location',
      reset: 'automatic',
      attack: 20,
      damage: '2d4+6',
    },
  ],
  [
    'falling-block',
    'Falling block trap',
    {
      ...mech,
      cr: 5,
      p: 20,
      d: 20,
      trigger: 'location',
      reset: 'manual',
      attack: 15,
      damage: '6d6',
    },
  ],
  [
    'fireball',
    'Fireball trap',
    {
      ...magic,
      cr: 5,
      p: 28,
      d: 28,
      trigger: 'proximity',
      reset: 'none',
      save: 'ref',
      saveDc: 14,
      effect: '6d6',
      energy: 'fire',
    },
  ],
  [
    'flame-strike',
    'Flame strike trap',
    {
      ...magic,
      cr: 6,
      p: 30,
      d: 30,
      trigger: 'proximity',
      reset: 'none',
      save: 'ref',
      saveDc: 17,
      effect: '8d6',
      energy: 'fire',
    },
  ],
  [
    'wyvern-arrow',
    'Wyvern arrow trap',
    {
      ...mech,
      cr: 6,
      p: 20,
      d: 20,
      trigger: 'location',
      reset: 'none',
      attack: 15,
      damage: '1d6',
      poison: 'wyvern-poison',
    },
  ],
  [
    'frost-fangs',
    'Frost fangs trap',
    {
      ...mech,
      cr: 7,
      p: 25,
      d: 20,
      trigger: 'location',
      reset: 'none',
      save: 'ref',
      saveDc: 20,
      effect: '3d6',
      energy: 'cold',
      rounds: 3,
    },
  ],
  [
    'summon-monster-vi',
    'Summon monster VI trap',
    // Summons 1 Large elemental (the air one: the SRD names none).
    {
      ...magic,
      cr: 7,
      p: 31,
      d: 31,
      trigger: 'proximity',
      reset: 'none',
      summons: 'large-air-elemental',
    },
  ],
  [
    'camouflaged-spiked-pit',
    'Camouflaged spiked pit trap',
    {
      ...mech,
      cr: 8,
      p: 25,
      d: 20,
      trigger: 'location',
      reset: 'manual',
      fall: '5d6',
      avoid: 20,
      attack: 15,
      hitsDie: 4,
      damage: '1d6+5',
    },
  ],
  [
    'insanity-mist',
    'Insanity mist trap',
    {
      ...mech,
      cr: 8,
      p: 25,
      d: 20,
      trigger: 'location',
      reset: 'repair',
      neverMiss: true,
      poison: 'insanity-mist',
      poisonDelay: 1,
    },
  ],
  [
    'hail-of-arrows',
    'Hail of arrows trap',
    { ...mech, cr: 9, p: 25, d: 25, trigger: 'visual', reset: 'repair', attack: 20, damage: '6d6' },
  ],
  [
    'shocking-floor',
    'Shocking floor trap',
    {
      ...magic,
      cr: 9,
      p: 26,
      d: 26,
      trigger: 'proximity',
      reset: 'none',
      attack: 9,
      touch: true,
      damage: '4d6',
      energy: 'electricity',
      rounds: 6,
    },
  ],
  [
    'chamber-of-blades',
    'Chamber of blades trap',
    {
      ...mech,
      cr: 10,
      p: 25,
      d: 20,
      trigger: 'location',
      reset: 'repair',
      attack: 20,
      damage: '3d8+3',
      rounds: 4,
    },
  ],
  [
    'energy-drain',
    'Energy drain trap',
    {
      ...magic,
      cr: 10,
      p: 34,
      d: 34,
      trigger: 'visual',
      reset: 'none',
      attack: 10,
      touch: true,
      drain: '2d4',
    },
  ],
  [
    'cone-of-cold',
    'Cone of cold trap',
    {
      ...magic,
      cr: 11,
      p: 30,
      d: 30,
      trigger: 'proximity',
      reset: 'none',
      save: 'ref',
      saveDc: 17,
      effect: '15d6',
      energy: 'cold',
    },
  ],
  [
    'poisoned-pit',
    'Poisoned pit trap',
    {
      ...mech,
      cr: 12,
      p: 25,
      d: 20,
      trigger: 'location',
      reset: 'manual',
      fall: '5d6',
      avoid: 25,
      attack: 15,
      hitsDie: 4,
      damage: '1d6+5',
      poison: 'shadow-essence',
    },
  ],
  [
    'maximized-fireball',
    'Maximized fireball trap',
    {
      ...magic,
      cr: 13,
      p: 31,
      d: 31,
      trigger: 'proximity',
      reset: 'none',
      save: 'ref',
      saveDc: 14,
      fixed: 60,
      energy: 'fire',
    },
  ],
  [
    'harm',
    'Harm trap',
    {
      ...magic,
      cr: 14,
      p: 31,
      d: 31,
      trigger: 'touch',
      reset: 'none',
      attack: 6,
      touch: true,
      save: 'will',
      saveDc: 19,
      fixed: 130,
      leaveOne: true,
    },
  ],
  [
    'crushing-stone',
    'Crushing stone trap',
    {
      ...mech,
      cr: 15,
      p: 30,
      d: 20,
      trigger: 'location',
      reset: 'manual',
      attack: 15,
      damage: '16d6',
    },
  ],
  [
    'empowered-disintegrate',
    'Empowered disintegrate trap',
    {
      ...magic,
      cr: 16,
      p: 33,
      d: 33,
      trigger: 'visual',
      reset: 'none',
      attack: 9,
      touch: true,
      save: 'fort',
      saveDc: 19,
      saveMode: 'reduces',
      effect: '30d6',
      reduced: '5d6',
      empowered: true,
    },
  ],
  [
    'lightning-bolt-gallery',
    'Lightning bolt gallery trap',
    {
      ...magic,
      cr: 17,
      p: 29,
      d: 29,
      trigger: 'proximity',
      reset: 'none',
      save: 'ref',
      saveDc: 16,
      effect: '8d6',
      energy: 'electricity',
      rounds: 6,
    },
  ],
  [
    'deadly-spear',
    'Deadly spear trap',
    {
      ...mech,
      cr: 18,
      p: 30,
      d: 30,
      trigger: 'visual',
      reset: 'manual',
      attack: 20,
      damage: '1d8+6',
      poison: 'black-lotus-extract',
    },
  ],
  [
    'meteor-swarm',
    'Meteor swarm trap',
    {
      ...magic,
      cr: 19,
      p: 34,
      d: 34,
      trigger: 'visual',
      reset: 'none',
      attack: 9,
      touch: true,
      damage: '2d6',
      save: 'ref',
      saveDc: 23,
      effect: '6d6',
      energy: 'fire',
      // A hit: −4 on the save against its fire; the 3 other meteors' 18d6 fire, a save of its own.
      hitSave: -4,
      other: '18d6',
    },
  ],
  [
    'destruction',
    'Destruction trap',
    {
      ...magic,
      cr: 20,
      p: 34,
      d: 34,
      trigger: 'proximity',
      reset: 'none',
      save: 'fort',
      saveDc: 23,
      saveMode: 'reduces',
      fixed: 190,
      reduced: '10d6',
    },
  ],
];

const yamlValue = (v) => (typeof v === 'string' ? `'${v}'` : String(v));
rmSync(`${PACK}/content/traps`, { recursive: true, force: true });
mkdirSync(`${PACK}/content/traps`, { recursive: true });
const names = [
  '# The chapter 13 sample traps, written by scripts/extensions/ogl-1e/traps-import.mjs.',
];
for (const [id, name, t] of TRAPS) {
  const f = {
    cr: t.cr,
    kind: t.kind,
    perceptionDc: t.p,
    disableDc: t.d,
    trigger: t.trigger,
    reset: t.reset,
  };
  if (t.avoid) Object.assign(f, { avoidSave: 'ref', avoidDc: t.avoid });
  if (t.fall) Object.assign(f, { hasFall: true, fall: t.fall });
  if (t.attack !== undefined)
    Object.assign(
      f,
      { hasAttack: true, attack: t.attack },
      t.damage ? { hitDamage: true, damage: t.damage } : {},
    );
  if (t.touch) f.touch = true;
  if (t.hitsDie) f.hitsDie = t.hitsDie;
  if (t.save) Object.assign(f, { saveFor: t.save, saveDc: t.saveDc });
  if (t.saveMode) f.saveMode = t.saveMode;
  if (t.effect) Object.assign(f, { hasEffect: true, effect: t.effect });
  if (t.fixed) Object.assign(f, { hasEffect: true, fixed: t.fixed });
  if (t.reduced) f.reduced = t.reduced;
  if (t.empowered) f.empowered = true;
  if (t.energy) f.energy = t.energy;
  if (t.neverMiss) f.neverMiss = true;
  if (t.poison) f.poison = `afflictions.${t.poison}`;
  if (t.poisonDelay) f.poisonDelay = t.poisonDelay;
  if (t.leaveOne) f.leaveOne = true;
  if (t.drain) Object.assign(f, { hasDrain: true, drain: t.drain });
  if (t.rounds) f.rounds = t.rounds;
  if (t.hitSave) f.hitSaveBonus = t.hitSave;
  if (t.other) Object.assign(f, { hasOther: true, other: t.other });
  if (t.summons) Object.assign(f, { summons: `creatures.${t.summons}`, summonCount: 1 });
  const body = Object.entries(f)
    .map(([k, v]) => `  ${k}: ${yamlValue(v)}`)
    .join('\n');
  writeFileSync(
    `${PACK}/content/traps/${id}.yaml`,
    `id: traps.${id}\ntype: trap\nfields:\n${body}\n`,
  );
  names.push(`traps.${id}.name: ${name}`);
}
writeFileSync(`${PACK}/i18n/en/traps.yaml`, `${names.join('\n')}\n`);
console.log(`${TRAPS.length} traps`);
