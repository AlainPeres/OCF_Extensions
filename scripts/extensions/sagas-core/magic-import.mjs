// The SagaS magic supplement
// (scripts/extensions/sagas-core/sources/supplements/magic/magic.md, Open Game Content, adapted
// to SagaS 0.995) into the sagas-magic pack: content/domains/*.yaml (each domain's
// characteristic and spells), content/spells/*.yaml (each spell, a sagas-core skill acquired
// apart, from -15, raised by the pack's own action), content/spell-info/*.yaml (each spell's
// difficulty, whether it is a ritual, and what it does on the sheet), and the texts
// (i18n/en/magic.yaml: names, and each spell's description as the supplement writes it). The
// tarot part of the supplement is left out. Run it again after changing the supplement or the
// tables below; it replaces those files.
//
//   node scripts/extensions/sagas-core/magic-import.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { stringify } from 'yaml';

const PACK = 'packs/sagas/magic';
const SOURCE = 'scripts/extensions/sagas-core/sources/supplements/magic/magic.md';

// Domains as the supplement titles them, their id and characteristic. The supplement's EMP is
// Instinct and AST is Wit (the decisions on the old vocabulary). Fire, water, earth and air limit
// their damage to 4 dice (4Dmax).
const DOMAINS = [
  { title: 'Fire Magic', id: 'fire', name: 'Fire', char: 'ins', dmax: 4 },
  { title: 'Water Magic', id: 'water', name: 'Water', char: 'ins', dmax: 4 },
  { title: 'Earth Magic', id: 'earth', name: 'Earth', char: 'ins', dmax: 4 },
  { title: 'Air Magic', id: 'air', name: 'Air', char: 'ins', dmax: 4 },
  { title: 'Light Magic', id: 'light', name: 'Light', char: 'ins' },
  { title: 'Darkness Magic', id: 'darkness', name: 'Darkness', char: 'ins' },
  { title: 'Ether Magic', id: 'ether', name: 'Ether', char: 'ins' },
  { title: 'Nature Magic', id: 'nature', name: 'Nature', char: 'ins' },
  { title: 'Necromancy', id: 'necromancy', name: 'Necromancy', char: 'pre' },
  { title: 'Divination', id: 'divination', name: 'Divination', char: 'ins' },
  { title: 'Transformation', id: 'transformation', name: 'Transformation', char: 'ins' },
  { title: 'Healing', id: 'healing', name: 'Healing', char: 'ins' },
  { title: 'Illusion', id: 'illusion', name: 'Illusion', char: 'wit' },
  { title: 'Mind', id: 'mind', name: 'Mind', char: 'pre' },
  { title: 'Conjuration', id: 'conjuration', name: 'Conjuration', char: 'wit' },
  // "Usable by all": every mage has it with a domain bought, at no price of its own.
  { title: 'Usable by All', id: 'metamagic', name: 'Metamagic', char: 'wit', free: true },
];

// What some spells do on the sheet (by spell id). damage: the degree's dice (within the domain's
// DMAX or the spell's) plus the intensity's effect bonus on the TU (intensity), or a fixed bonus
// (fixed, with bonus); kind: physical, psychical, or both (a physical and a psychic roll). armor:
// added to the protection while the spell lasts. heals: the degree's D6* recovered, physical or
// psychical. resistance: what the target resists it with (Mental or Physical Resistance).
const PLAY = {
  'fire-fireball': { damage: 'intensity' },
  'water-water-jet': { damage: 'intensity', use: 'knockback' },
  'water-ice-projectiles': { damage: 'intensity', use: 'needles' },
  'earth-stone-projectile': { damage: 'intensity' },
  'earth-dust-projectile': { damage: 'intensity' },
  'air-lightning-bolt': { damage: 'intensity' },
  'air-sonic-attack': { damage: 'intensity' },
  'air-poisoned-air': { resistance: 'physical' },
  'light-ray-of-light': { damage: 'intensity' },
  'light-blindness': { resistance: 'physical' },
  'darkness-cold': { damage: 'intensity' },
  'ether-void-attack': { damage: 'intensity' },
  'ether-disintegration': { damage: 'intensity' },
  'necromancy-death-touch': { damage: 'fixed', bonus: 6, dmax: 4, kind: 'both' },
  'necromancy-fear': { resistance: 'mental' },
  'necromancy-magical-death': { damage: 'fixed', bonus: 21, dmax: 4, resistance: 'mental' },
  'necromancy-rot': { resistance: 'physical', use: 'rot' },
  'necromancy-wound': { resistance: 'physical' },
  'necromancy-disease': { resistance: 'physical' },
  'necromancy-curse': { resistance: 'mental' },
  'illusion-confusion': { resistance: 'mental' },
  'illusion-blindness': { resistance: 'mental' },
  'illusion-nightmare': {
    damage: 'intensity',
    kind: 'psychical',
    resistance: 'mental',
    creature: true,
  },
  'mind-mental-attack': { damage: 'intensity', kind: 'psychical', resistance: 'mental' },
  'mind-madness': { damage: 'intensity', kind: 'psychical', resistance: 'mental' },
  'mind-control': { resistance: 'mental' },
  'mind-mind-probe': { resistance: 'mental' },
  'mind-forgetfulness': { resistance: 'mental' },
  'mind-possession': { resistance: 'mental' },
  'mind-sleep': { resistance: 'mental' },
  'transformation-petrification': { resistance: 'physical' },
  'transformation-polymorph-other-into-animal': { resistance: 'physical' },
  'transformation-polymorph-other-into-monster': { resistance: 'physical' },
  'transformation-polymorph-other-into-object': { resistance: 'physical' },
  'fire-fire-body': { armor: 15, use: 'immune-fire' },
  'fire-fire-armor': { reflects: true },
  'darkness-cold-armor': { reflects: true },
  'fire-fire-blade': { weapon: 'magic-fire-blade' },
  'water-ice-blade': { weapon: 'magic-ice-blade' },
  'light-blade-of-light': { weapon: 'magic-blade-of-light' },
  'darkness-cold-blade': { weapon: 'magic-cold-blade' },
  'metamagic-magical-protection': { barrier: true },
  'transformation-increase-secondary-skills-qs': { secondary: 'increase' },
  'transformation-decrease-secondary-skills-qs': { secondary: 'decrease' },
  'transformation-enlarge': { size: 'enlarge' },
  'transformation-shrink': { size: 'shrink' },
  'transformation-personal-shapeshifting-into-anything': { shapeshift: true },
  'illusion-materialization': { creature: true },
  'illusion-permanent-materialization': { creature: true },
  'water-water-body': { armor: 20, use: 'immune-water' },
  'water-ice-armor': { armor: 10 },
  'earth-stone-armor': { armor: 10 },
  'earth-stone-body': { armor: 20, mass: 8 },
  'earth-metal-body': { armor: 25, mass: 10 },
  'healing-heal-physical-wounds': { heals: 'physical' },
  'healing-heal-psychic-wounds': { heals: 'psychical' },
  // use: what else a spell does on the sheet. A form that physical attacks pass through
  // (gaseous: but fire, electricity and energy; intangible; shadow: cold neither), an immunity
  // (fire, cold, water and acid, void: the resistances, which give no figure, and the bodies),
  // an intensity's needles fired as an automatic weapon's bullets, a knockback of the
  // intensity, rot (1 damage a round for the intensity's duration), a reflection (a roll under
  // the intensity), a reroll (temporal alteration).
  'air-gaseous-form': { use: 'gaseous' },
  'ether-intangibility': { use: 'intangible' },
  'necromancy-spectral-form': { use: 'intangible' },
  'darkness-shadow-body': { use: 'shadow' },
  'fire-fire-resistance': { use: 'immune-fire' },
  'water-cold-resistance': { use: 'immune-cold' },
  'darkness-cold-resistance': { use: 'immune-cold' },
  'ether-void-resistance': { use: 'immune-void' },
  'metamagic-spell-reflection': { use: 'reflection' },
  'divination-temporal-alteration': { use: 'reroll' },
};

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const clean = (s) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/\$([^$]*)\$/g, (_, m) =>
      m
        .replace(/\\text\{([^}]*)\}/g, '$1')
        .replace(/\\times/g, '×')
        .replace(/\^\{?\*\}?/g, '*')
        .replace(/[{}\\]/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    // The old vocabulary (the decisions): CMN is Close Combat, psy and phy the psychic and
    // physical damage, PER and EMP Instinct, PRE Presence.
    .replace(/\(CMN\)/g, '(Close Combat)')
    .replace(/\bphy\b/g, 'physical')
    .replace(/\bpsy\b/g, 'psychic')
    .replace(/\bPSY points\b/g, 'psychic hit points')
    .replace(/\bPRE\b/g, 'Presence')
    .replace(/\bPER\b/g, 'Instinct')
    .replace(/\bSPE\b/g, 'skills')
    .replace(/Secondary Skills \/ QS/g, 'Secondary Characteristics')
    .trim();

const md = readFileSync(SOURCE, 'utf8').replace(/\r\n/g, '\n');
const body = md.slice(md.indexOf('# DOMAINS OF MAGIC'), md.indexOf('# TAROT CORRESPONDENCES'));

rmSync(`${PACK}/content`, { recursive: true, force: true });
for (const d of ['domains', 'spells', 'spell-info', 'weapons'])
  mkdirSync(`${PACK}/content/${d}`, { recursive: true });
mkdirSync(`${PACK}/i18n/en`, { recursive: true });
const write = (path, data) => writeFileSync(path, stringify(data, { lineWidth: 0 }));
const texts = {};

// The blades of the four domains: the weapon in hand while the spell lasts (a sword, so the
// Sword skill). Fire: 12 + ignition on touch; ice: 12 + armor piercing. The light and cold
// blades have no figure in the supplement: 12 like the others.
const BLADES = [
  { id: 'magic-fire-blade', name: 'Fire blade', ap: 0 },
  { id: 'magic-ice-blade', name: 'Ice blade', ap: 1 },
  { id: 'magic-blade-of-light', name: 'Blade of light', ap: 0 },
  { id: 'magic-cold-blade', name: 'Cold blade', ap: 0 },
];
for (const b of BLADES) {
  write(`${PACK}/content/weapons/${b.id}.yaml`, {
    id: `weapons.${b.id}`,
    type: 'weapon',
    tags: ['spell'],
    fields: {
      kind: 'melee',
      skill: 'skills.sword',
      damageBonus: 12,
      dmax: 4,
      size: 2,
      ...(b.ap ? { ap: b.ap } : {}),
      techLevel: 0,
    },
  });
  texts[`weapons.${b.id}.name`] = `${b.name} (spell)`;
}
let count = 0;

for (const d of DOMAINS) {
  const start = body.search(new RegExp(`\\n## ${d.title}`));
  if (start < 0) throw new Error(`No domain ${d.title}`);
  const rest = body.slice(start + 1);
  const end = rest.slice(1).search(/\n## |\n---/);
  const block = end < 0 ? rest : rest.slice(0, end + 1);
  // The domain's note (its damage), before the list.
  const note = block
    .split('\n')
    .slice(1)
    .filter((l) => l.trim() && !/^\s*-/.test(l) && !l.startsWith('_('))
    .join(' ');
  const spells = [];
  let ritual = false;
  for (const line of block.split('\n')) {
    if (/^\s*- \*\*Ritual:\*\*/.test(line)) ritual = true;
    const m = line.match(/_([^_]+?)(?: \((\d+)\))?:?_:?\s*(.*)$/);
    if (!m || !/^\s*-/.test(line)) continue;
    const [, rawName, diff, rest2] = m;
    const name = rawName.replace(/:$/, '').trim();
    const id = `${d.id}-${slug(name)}`;
    const play = PLAY[id] ?? {};
    const fields = {
      domain: `domains.${d.id}`,
      spell: `spells.${id}`,
      difficulty: Number(diff ?? 0),
    };
    if (ritual) fields.ritual = true;
    if (play.damage) {
      fields.damage = play.damage;
      if (play.bonus) fields.bonus = play.bonus;
      const dmax = play.dmax ?? d.dmax;
      if (dmax) fields.dmax = dmax;
      if (play.kind) fields.damageKind = play.kind;
    }
    if (play.resistance) fields.resistance = play.resistance;
    if (play.armor) fields.armor = play.armor;
    if (play.heals) fields.heals = play.heals;
    for (const k of [
      'reflects',
      'barrier',
      'secondary',
      'mass',
      'size',
      'shapeshift',
      'creature',
      'use',
    ])
      if (play[k]) fields[k] = play[k];
    if (play.weapon) fields.weapon = `weapons.${play.weapon}`;
    write(`${PACK}/content/spells/${id}.yaml`, {
      id: `spells.${id}`,
      type: 'skill',
      tags: ['spell'],
      fields: {
        characteristic: `chars.${d.char}`,
        base: -15,
        techLevel: 0,
        acquired: true,
        ownAdvancement: true,
      },
    });
    write(`${PACK}/content/spell-info/${id}.yaml`, {
      id: `spell-info.${id}`,
      type: 'spellInfo',
      fields,
      ...(play.armor
        ? {
            effects: [
              { id: 'armor', target: 'sagas-core:protection', op: 'add', value: play.armor },
            ],
          }
        : {}),
    });
    texts[`spells.${id}.name`] = `${d.name}: ${name}`;
    texts[`spell-info.${id}.name`] = `${d.name}: ${name}`;
    // The target resists with Mental or Physical Resistance (the decisions), not a characteristic.
    const resisted = { mental: 'Mental Resistance', physical: 'Physical Resistance' }[
      play.resistance
    ];
    let description = clean(rest2);
    if (resisted)
      description = description
        .replace(/[Rr]esisted with (Willpower|Presence|Instinct)/g, `resisted with ${resisted}`)
        .replace(/^resisted/, 'Resisted')
        .replace(
          /makes a Presence roll against intensity/,
          `makes a ${resisted} roll against intensity`,
        )
        .replace(/resisted with Presence/g, `resisted with ${resisted}`)
        .replace(/\. resisted/g, '. Resisted');
    if (description) texts[`spell-info.${id}.description`] = description;
    spells.push(`spells.${id}`);
    count++;
  }
  write(`${PACK}/content/domains/${d.id}.yaml`, {
    id: `domains.${d.id}`,
    type: 'domain',
    fields: {
      characteristic: `chars.${d.char}`,
      spells,
      ...(d.free ? { free: true } : {}),
    },
  });
  texts[`domains.${d.id}.name`] = d.name;
  if (note) texts[`domains.${d.id}.description`] = clean(note);
}

writeFileSync(
  `${PACK}/i18n/en/magic.yaml`,
  '# The domains and spells of the magic supplement (magic.md, Open Game Content): generated\n' +
    '# from it by scripts/extensions/sagas-core/magic-import.mjs.\n' +
    stringify(texts, { lineWidth: 0 }),
);
console.log(`${DOMAINS.length} domains, ${count} spells`);
