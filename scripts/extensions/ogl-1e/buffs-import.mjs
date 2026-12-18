// The spells' effects on whoever receives them (chapter 10), as `buff` content (rules/buffs.yaml):
// content/buffs and their names (i18n/en/buffs.yaml). The numbers are the SRD's, kept in the
// table below; a spell with variants (a polymorph's forms, resist energy's energies) has one
// buff each. Run it again after changing the table; it replaces those files.
//
//   node scripts/extensions/ogl-1e/buffs-import.mjs

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { parse, stringify } from 'yaml';

const PACK = 'packs/ogl/1e';
const srd = parse(readFileSync(`${PACK}/i18n/en/srd.yaml`, 'utf8'));

// Durations in rounds: a round, a minute (10 rounds), 10 minutes, an hour.
const R = 1;
const MIN = 10;
const TEN = 100;
const HOUR = 600;
const CL = 'self.casterLevel';
const at = (target, value, op = 'atLeast') => ({ target, op, value });
const add = (target, value) => ({ target, op: 'add', value });
const bonus = (type, rolls, value) => rolls.map((r) => at(`bonus.${r}.${type}`, value));
const penalty = (rolls, value) => rolls.map((r) => add(`penalty.${r}`, value));
const set = (target, value) => ({ target, op: 'set', value });
const sizeTo = (index) => set('size.index', index);
const ability = (a, n) => add(`abilities.${a}.size`, n);
const natural = (n) => add('ac.natural', n);

// id: [spell, name (when not the spell's), duration, numbers, effects]
const BUFFS = [];
const buff = (id, spell, name, duration, extra, effects) =>
  BUFFS.push({ id, spell, name, duration, extra, effects });

// Bless: +1 morale on attacks and on saves against fear.
buff('bless', 'bless', null, { perLevel: MIN }, {}, [
  ...bonus('morale', ['attack'], 1),
  at('bonus.vsFear.morale', 1),
]);
buff('bane', 'bane', null, { perLevel: MIN }, {}, penalty(['attack'], -1));
buff(
  'aid',
  'aid',
  null,
  { perLevel: MIN },
  { temp: ['1d8', 1, 10] },
  bonus('morale', ['attack'], 1),
);
buff(
  'prayer',
  'prayer',
  null,
  { perLevel: R },
  {},
  bonus('luck', ['attack', 'damage', 'saves', 'skills'], 1),
);
buff(
  'prayer-foe',
  'prayer',
  'Prayer (foe)',
  { perLevel: R },
  {},
  penalty(['attack', 'damage', 'saves', 'skills'], -1),
);
buff(
  'heroism',
  '',
  'Heroism',
  { perLevel: TEN },
  {},
  bonus('morale', ['attack', 'saves', 'skills'], 2),
);
buff('heroism-greater', 'heroism-greater', null, { perLevel: MIN }, { temp: [null, 1, 20] }, [
  ...bonus('morale', ['attack', 'saves', 'skills'], 4),
  set('cond.fear', false),
  set('immune.fear', true),
]);
buff(
  'good-hope',
  'good-hope',
  null,
  { perLevel: MIN },
  {},
  bonus('morale', ['attack', 'damage', 'saves', 'skills', 'checks'], 2),
);
buff(
  'crushing-despair',
  'crushing-despair',
  null,
  { perLevel: MIN },
  {},
  penalty(['attack', 'damage', 'saves', 'skills', 'checks'], -2),
);
buff(
  'divine-favor',
  'divine-favor',
  null,
  { fixed: MIN },
  {},
  bonus('luck', ['attack', 'damage'], `min(3, max(1, floor(${CL} / 3)))`),
);
buff('divine-power', 'divine-power', null, { perLevel: R }, { temp: [null, 1, 40] }, [
  ...bonus('luck', ['attack', 'damage'], `min(6, max(1, floor(${CL} / 3)))`),
  set('combat.extraAttack', true),
]);
buff('haste', 'haste', null, { perLevel: R }, {}, [
  add('attack.melee', 1),
  add('attack.ranged', 1),
  add('ac.dodge', 1),
  add('saves.ref.total', 1),
  at('speed.enhancement', 'min(30, speed.base)'),
  set('combat.extraAttack', true),
]);
buff('slow', 'slow', null, { perLevel: R }, {}, [
  add('attack.melee', -1),
  add('attack.ranged', -1),
  add('ac.misc', -1),
  add('saves.ref.total', -1),
  { target: 'speed.land', op: 'multiply', value: 0.5 },
]);
buff('shield-of-faith', 'shield-of-faith', null, { perLevel: MIN }, {}, [
  at('ac.deflection', `min(5, 2 + floor(${CL} / 6))`),
]);
buff('mage-armor', 'mage-armor', null, { perLevel: HOUR }, {}, [at('ac.armor', 4)]);
buff('shield', 'shield', null, { perLevel: MIN }, {}, [at('ac.shield', 4)]);
buff('barkskin', 'barkskin', null, { perLevel: TEN }, {}, [
  at('ac.natural', `min(5, 2 + floor(max(0, ${CL} - 3) / 3))`),
]);
for (const [spell, a] of [
  ['bull-s-strength', 'str'],
  ['cat-s-grace', 'dex'],
  ['bear-s-endurance', 'con'],
  ['fox-s-cunning', 'int'],
  ['owl-s-wisdom', 'wis'],
  ['eagle-s-splendor', 'cha'],
])
  buff(spell, spell, null, { perLevel: MIN }, {}, [at(`abilities.${a}.enhancement`, 4)]);
buff('enlarge-person', 'enlarge-person', null, { perLevel: MIN }, {}, [
  add('size.index', 1),
  ability('str', 2),
  ability('dex', -2),
]);
buff('reduce-person', 'reduce-person', null, { perLevel: MIN }, {}, [
  add('size.index', -1),
  ability('str', -2),
  ability('dex', 2),
]);
buff('resistance', 'resistance', null, { fixed: MIN }, {}, [at('saves.resistance', 1)]);
buff('stoneskin', 'stoneskin', null, { perLevel: TEN }, {}, [at('dr.value', 10)]);
buff('false-life', 'false-life', null, { perLevel: HOUR }, { temp: ['1d10', 1, 10] }, []);
buff(
  'ray-of-enfeeblement',
  'ray-of-enfeeblement',
  null,
  { perLevel: R },
  { amount: ['1d6', 2, 5] },
  [add('abilities.str.penalty', 'self.amount')],
);
buff('blur', 'blur', null, { perLevel: MIN }, {}, [at('defense.concealment', 20)]);
buff('displacement', 'displacement', null, { perLevel: R }, {}, [at('defense.concealment', 50)]);
buff('invisibility', 'invisibility', null, { perLevel: MIN }, {}, [
  at('defense.concealment', 50),
  add('cond.attack', 2),
]);
buff('invisibility-greater', 'invisibility-greater', null, { perLevel: R }, {}, [
  at('defense.concealment', 50),
  add('cond.attack', 2),
]);
// Remove fear: +4 morale against fear, and the fear suppressed.
buff('remove-fear', 'remove-fear', null, { fixed: TEN }, {}, [
  set('cond.fear', false),
  at('bonus.vsFear.morale', 4),
]);
// Protection from evil (good, chaos, law): +2 deflection to AC and +2 resistance on saves
// against what such creatures do.
for (const [foe, spell] of [
  ['evil', 'protection-from-evil'],
  ['good', 'protection-from-good'],
  ['chaos', 'protection-from-chaos'],
  ['law', 'protection-from-law'],
])
  buff(spell, spell, null, { perLevel: MIN }, {}, [set(`protection.${foe}`, true)]);
buff('longstrider', 'longstrider', null, { perLevel: HOUR }, {}, [at('speed.enhancement', 10)]);
buff('expeditious-retreat', '', 'Expeditious Retreat', { perLevel: MIN }, {}, [
  at('speed.enhancement', 30),
]);
buff(
  'guidance',
  'guidance',
  null,
  { fixed: MIN },
  {},
  bonus('competence', ['attack', 'saves', 'skills', 'checks'], 1),
);
buff('virtue', 'virtue', null, { fixed: MIN }, { temp: [null, 1, 1] }, []);
buff('heroes-feast', 'heroes-feast', null, { fixed: 12 * HOUR }, { temp: ['1d8', 2, 10] }, [
  ...bonus('morale', ['attack'], 1),
  add('saves.will.total', 1),
  set('cond.fear', false),
  set('immune.fear', true),
]);
buff('rage', 'rage', null, { perLevel: R }, {}, [
  add('abilities.str.score', 2),
  add('abilities.con.score', 2),
  add('saves.will.total', 1),
  add('ac.misc', -2),
]);
buff('righteous-might', 'righteous-might', null, { perLevel: R }, {}, [
  add('size.index', 1),
  ability('str', 4),
  ability('con', 4),
  ability('dex', -2),
  natural(2),
  at('dr.value', `${CL} >= 15 ? 10 : 5`),
]);
for (const [e, n] of [
  ['acid', 'Acid'],
  ['cold', 'Cold'],
  ['electricity', 'Electricity'],
  ['fire', 'Fire'],
  ['sonic', 'Sonic'],
])
  buff(`resist-energy-${e}`, 'resist-energy', `Resist Energy (${n})`, { perLevel: TEN }, {}, [
    at(`resist.${e}`, `${CL} >= 11 ? 30 : ${CL} >= 7 ? 20 : 10`),
  ]);

// The polymorphs (wild shape takes them too): the form's size, size bonuses and natural armor.
const SIZES = { diminutive: 1, tiny: 2, small: 3, medium: 4, large: 5, huge: 6 };
const forms = (spell, label, list) => {
  for (const [form, name, size, mods, nat, more = []] of list)
    buff(`${spell}-${form}`, spell, `${label} (${name})`, { perLevel: MIN }, { polymorph: true }, [
      sizeTo(SIZES[size]),
      ...Object.entries(mods).map(([a, n]) => ability(a, n)),
      natural(nat),
      ...more,
    ]);
};
forms('beast-shape-i', 'Beast Shape I', [
  ['small', 'Small animal', 'small', { dex: 2 }, 1],
  ['medium', 'Medium animal', 'medium', { str: 2 }, 2],
]);
forms('beast-shape-ii', 'Beast Shape II', [
  ['tiny', 'Tiny animal', 'tiny', { dex: 4, str: -2 }, 1],
  ['large', 'Large animal', 'large', { str: 4, dex: -2 }, 4],
]);
forms('beast-shape-iii', 'Beast Shape III', [
  ['diminutive', 'Diminutive animal', 'diminutive', { dex: 6, str: -4 }, 1],
  ['huge', 'Huge animal', 'huge', { str: 6, dex: -4 }, 6],
  ['small-beast', 'Small magical beast', 'small', { dex: 4 }, 2],
  ['medium-beast', 'Medium magical beast', 'medium', { str: 4 }, 4],
]);
// Elemental body: a fire elemental resists fire 20 and is vulnerable to cold.
const fire = [at('resist.fire', 20), set('vulnerable.cold', true)];
forms('elemental-body-i', 'Elemental Body I', [
  ['air', 'Small air elemental', 'small', { dex: 2 }, 2],
  ['earth', 'Small earth elemental', 'small', { str: 2 }, 4],
  ['fire', 'Small fire elemental', 'small', { dex: 2 }, 2, fire],
  ['water', 'Small water elemental', 'small', { con: 2 }, 4],
]);
forms('elemental-body-ii', 'Elemental Body II', [
  ['air', 'Medium air elemental', 'medium', { dex: 4 }, 3],
  ['earth', 'Medium earth elemental', 'medium', { str: 4 }, 5],
  ['fire', 'Medium fire elemental', 'medium', { dex: 4 }, 3, fire],
  ['water', 'Medium water elemental', 'medium', { con: 4 }, 5],
]);
forms('elemental-body-iii', 'Elemental Body III', [
  ['air', 'Large air elemental', 'large', { str: 2, dex: 4 }, 4],
  ['earth', 'Large earth elemental', 'large', { str: 6, dex: -2, con: 2 }, 6],
  ['fire', 'Large fire elemental', 'large', { dex: 4, con: 2 }, 4, fire],
  ['water', 'Large water elemental', 'large', { str: 2, dex: -2, con: 6 }, 6],
]);
forms('elemental-body-iv', 'Elemental Body IV', [
  ['air', 'Huge air elemental', 'huge', { str: 4, dex: 6 }, 4, [at('dr.value', 5)]],
  ['earth', 'Huge earth elemental', 'huge', { str: 8, dex: -2, con: 4 }, 6, [at('dr.value', 5)]],
  ['fire', 'Huge fire elemental', 'huge', { dex: 6, con: 4 }, 4, [...fire, at('dr.value', 5)]],
  ['water', 'Huge water elemental', 'huge', { str: 4, dex: -2, con: 8 }, 6, [at('dr.value', 5)]],
]);
// Plant shape: the plant's size, its size bonuses and natural armor.
forms('plant-shape-i', 'Plant Shape I', [
  ['small', 'Small plant', 'small', { con: 2 }, 2],
  ['medium', 'Medium plant', 'medium', { str: 2, con: 2 }, 2],
]);
forms('plant-shape-ii', 'Plant Shape II', [
  ['large', 'Large plant', 'large', { str: 4, con: 2 }, 4],
]);
forms('plant-shape-iii', 'Plant Shape III', [
  ['huge', 'Huge plant', 'huge', { str: 8, dex: -2, con: 4 }, 6],
]);

rmSync(`${PACK}/content/buffs`, { recursive: true, force: true });
mkdirSync(`${PACK}/content/buffs`, { recursive: true });
const texts = {};
for (const b of BUFFS) {
  const fields = { spell: b.spell ? `spells.${b.spell}` : '' };
  if (b.duration.perLevel) fields.roundsPerLevel = b.duration.perLevel;
  if (b.duration.fixed) fields.roundsFixed = b.duration.fixed;
  if (b.extra.temp) {
    const [dice, per, max] = b.extra.temp;
    if (dice) Object.assign(fields, { tempDice: dice, tempRoll: true });
    Object.assign(fields, { tempPerLevel: per, tempMax: max });
  }
  if (b.extra.amount) {
    const [dice, per, max] = b.extra.amount;
    Object.assign(fields, {
      amountDice: dice,
      amountRoll: true,
      amountPerLevel: per,
      amountMax: max,
    });
  }
  if (b.extra.polymorph) fields.polymorph = true;
  const item = { id: `buffs.${b.id}`, type: 'buff', tags: ['buff'], fields };
  if (b.effects.length) item.effects = b.effects;
  writeFileSync(`${PACK}/content/buffs/${b.id}.yaml`, stringify(item, { lineWidth: 100 }));
  texts[`buffs.${b.id}.name`] = b.name ?? srd[`spells.${b.spell}.name`] ?? b.id;
}
writeFileSync(
  `${PACK}/i18n/en/buffs.yaml`,
  "# The buffs' names: generated by scripts/extensions/ogl-1e/buffs-import.mjs.\n" +
    stringify(texts, { lineWidth: 100 }),
);
console.log(`${BUFFS.length} buffs`);
