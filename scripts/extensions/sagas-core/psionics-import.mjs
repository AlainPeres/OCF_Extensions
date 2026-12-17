// The SagaS psionics supplement
// (scripts/extensions/sagas-core/sources/supplements/psionics/Psionics.md, Psioniques 0.6 LLL,
// Open Game Content, translated and adapted to SagaS 0.995) into the sagas-psionics pack:
// content/disciplines/*.yaml (each discipline's characteristic, powers and connected
// disciplines), content/psi-powers/*.yaml (each power, a sagas-core skill acquired apart, from
// -15), content/psi-effects/*.yaml (each effect's power, modifier, resistance, damage and the
// variants it allows), and the texts (i18n/en/psionics.yaml: names, and each discipline's and
// effect's description as the supplement writes it). The structure is the table below; the
// descriptions are read from the supplement. Run it again after changing either; it replaces
// those files.
//
//   node scripts/extensions/sagas-core/psionics-import.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { stringify } from 'yaml';

const PACK = 'packs/sagas/psionics';
const SOURCE = 'scripts/extensions/sagas-core/sources/supplements/psionics/Psionics.md';

// Disciplines (section 1.2): characteristic, then the connected ones (section 4: both ways, and
// each is connected to itself, added below).
const DISCIPLINES = [
  { id: 'mind-bending', name: 'Mind Bending', char: 'pre', heading: '5.1' },
  { id: 'psychokinesis', name: 'Psychokinesis', char: 'wil', heading: '5.2' },
  { id: 'psychometabolism', name: 'Psychometabolism', char: 'end', heading: '5.3' },
  { id: 'electrokinesis', name: 'Electrokinesis', char: 'wil', heading: '5.4' },
  { id: 'mental-fortress', name: 'Mental Fortress', char: 'wil', heading: '5.5' },
  { id: 'necrokinesis', name: 'Necrokinesis', char: 'end', heading: '5.6' },
  { id: 'telepathy', name: 'Telepathy', char: 'wit', heading: '5.7' },
  { id: 'esp', name: 'ESP', char: 'ins', heading: '5.8' },
  { id: 'onirokinesis', name: 'Onirokinesis', char: 'ins', heading: '5.9' },
];
const CONNECTIONS = [
  ['telepathy', 'esp'],
  ['telepathy', 'mental-fortress'],
  ['telepathy', 'mind-bending'],
  ['psychokinesis', 'electrokinesis'],
  ['psychometabolism', 'necrokinesis'],
  ['esp', 'onirokinesis'],
];

// Powers by discipline, as the supplement titles them.
const POWERS = {
  'mind-bending': ['Clouding the Mind', 'Influence', 'Mind Crush'],
  psychokinesis: ['Thermokinesis', 'Telekinesis'],
  psychometabolism: ['Purity of Body', 'Unity of Mind', 'Unity of Body'],
  electrokinesis: ['Bioelectricity', 'Biomagnetism', 'Photomanipulation'],
  'mental-fortress': ['Mental Barrier', 'Null Field'],
  necrokinesis: ['The Way of Life', 'The Way of Death'],
  telepathy: ['Mind Sharing', 'Perfect Mind', 'Mind Manipulation'],
  esp: ['Psychometry', 'Visions'],
  onirokinesis: ['The Dream Walker', 'Ectoplasm', 'Waking Dream'],
};

// Effects by power: [id, name as the supplement writes it (its nth use when it is used more than
// once), modifier, options]. Options: r (resistance: mental or physical), d (damage dice per
// degree of success: 1 or 2), b (the effect bonus on the TU line of the skill is added), k
// (psychical damage), s (stun, or 'either'), m (a multiple variant at a further -I), a (an area
// variant at -I), p (a precise variant at -I).
// What some effects do on the sheet. heals: the psion recovers physical damage, a point a round
// while it is kept active (round: stun first), N D6* at once (dice), or all of it (all). armor:
// while active, the skill's score / armor added to the protection (and no armor piercing: proof).
// wall: a Mental Barrier effect used to oppose a direct psionic attack (psi-defend). nullField:
// while active, -II to any psionic activity, the psion's own (all) or not (others).
const PLAY = {
  regeneration: { fields: { heals: 'round' } },
  'self-healing': { fields: { heals: 'dice' } },
  'total-self-healing': { fields: { heals: 'all' } },
  'iron-body': { fields: { armor: 3 }, effects: armorEffects(3) },
  'diamond-body': { fields: { armor: 2 }, effects: armorEffects(2) },
  'flower-body': { fields: { armor: 2, proof: true }, effects: armorEffects(2, true) },
  'psi-wall': { fields: { wall: 'wall' } },
  rebound: { fields: { wall: 'rebound' } },
  ricochet: { fields: { wall: 'ricochet' } },
  'null-field': { fields: { nullField: 'all' } },
  'null-field-sparing': { fields: { nullField: 'others' } },
  // use: what the effect does on the sheet besides (rules/psionics.yaml). A pool of N D6* that
  // absorbs damage (shield: physical, mind-shield: psychical); an armor of the score against some
  // attacks (ward; ward-laser: lasers too); an attack at the score (punch, grapple, throw) or a
  // lasting one (fists-4, fists-6, flower-fists, living-laser); the score used for other rolls
  // (prowess, union, unity, sensing, pattern) or +II to them (senses); damage moved onto the
  // psion (transfer); psychic damage healed (heal-mind); a poison or disease removed (cure);
  // time before asphyxia (hibernation); learning points (learn-1 to learn-3); rerolls
  // (time-sense); the prior knowledge's modifier (psychonavigation); -M a simulacrum.
  'kinetic-armor': { fields: { use: 'shield' } },
  'kinetic-field': { fields: { use: 'shield' } },
  'clear-mind': { fields: { use: 'mind-shield' } },
  'electromagnetic-armor': { fields: { use: 'ward' } },
  'electromagnetic-field': { fields: { use: 'ward-laser' } },
  'mind-punch': { fields: { use: 'punch' } },
  'mind-grapple': { fields: { use: 'grapple' } },
  throw: { fields: { use: 'throw' } },
  'iron-fists': { fields: { use: 'fists-4' } },
  'diamond-fists': { fields: { use: 'fists-6' } },
  'flower-fists': { fields: { use: 'flower-fists' } },
  'living-laser': { fields: { use: 'living-laser' } },
  prowess: { fields: { use: 'prowess' } },
  'union-of-mind': { fields: { use: 'union' } },
  unity: { fields: { use: 'unity' } },
  'sharpened-senses': { fields: { use: 'senses' } },
  'sensing-the-pattern': { fields: { use: 'sensing' } },
  'one-with-the-pattern': { fields: { use: 'pattern' } },
  healing: { fields: { use: 'transfer' } },
  'heal-the-mind': { fields: { use: 'heal-mind' } },
  'pure-body': { fields: { use: 'cure' } },
  'cure-poison': { fields: { use: 'cure' } },
  'cure-disease': { fields: { use: 'cure' } },
  hibernation: { fields: { use: 'hibernation' } },
  'fast-learning': { fields: { use: 'learn-1' } },
  'fast-learning-double': { fields: { use: 'learn-2' } },
  'fast-learning-triple': { fields: { use: 'learn-3' } },
  'time-sense': { fields: { use: 'time-sense' } },
  psychonavigation: { fields: { use: 'psychonavigation' } },
  simulacrum: { fields: { use: 'simulacrum' } },
  'nightmare-killer': { fields: { use: 'simulacrum' } },
};
function armorEffects(divisor, proof = false) {
  const effects = [
    {
      id: 'armor',
      target: 'sagas-core:protection',
      op: 'add',
      value: `floor(self.score / ${divisor})`,
    },
  ];
  // Not subject to armor piercing: a resilience above any piercing (4 halvings at most).
  if (proof)
    effects.push({ id: 'proof', target: 'sagas-core:armor.resilient', op: 'add', value: 4 });
  return effects;
}

const EFFECTS = {
  'Clouding the Mind': [['daze', 'Daze', 0, { r: 'mental', m: 1, a: 1 }]],
  Influence: [
    ['suggestion', 'Suggestion', 0, { r: 'mental', m: 1, a: 1 }],
    ['hypnosis', 'Hypnosis', -1, { r: 'mental' }],
    ['domination', 'Domination', -1, { r: 'mental', m: 1, a: 1 }],
  ],
  'Mind Crush': [
    ['mental-attack', 'Mental attack', 0, { r: 'mental', d: 1, k: 1, m: 1, a: 1 }],
    ['dementia', 'Dementia', -1, { r: 'mental', d: 2, k: 1, m: 1, a: 1 }],
  ],
  Thermokinesis: [
    ['cryokinesis', 'Cryokinesis', 1, { d: 1, b: 1, s: 'either', m: 1, a: 1, p: 1 }],
    ['pyrokinesis', 'Pyrokinesis', 1, { d: 2, b: 1, m: 1, a: 1, p: 1 }],
    ['ignition', 'Ignition', 1, { m: 1, a: 1, p: 1 }],
    ['freezing', 'Freezing', 1, { m: 1, a: 1, p: 1 }],
  ],
  Telekinesis: [
    ['mind-punch', 'Mind punch', 1, { m: 1, a: 1, p: 1 }],
    ['mind-grapple', 'Mind grapple', 1, { m: 1, a: 1, p: 1 }],
    ['throw', 'Throw', 1, { m: 1, a: 1, p: 1 }],
    ['kinetic-armor', 'Kinetic armor', 1, {}],
    ['kinetic-field', 'Kinetic field', 0, {}],
  ],
  'Purity of Body': [
    ['regeneration', 'Regeneration', 0, {}],
    ['pure-body', 'Pure body', 0, {}],
    ['hibernation', 'Hibernation', 0, {}],
    ['spark-of-life', 'Spark of life', 0, { r: 'physical' }],
    ['self-healing', 'Self-healing', -1, {}],
    ['total-self-healing', 'Total self-healing', -2, {}],
    ['body-repair', 'Body repair', -2, {}],
    ['rejuvenation', 'Rejuvenation', -3, {}],
  ],
  'Unity of Mind': [
    ['prowess', 'Prowess', 0, {}],
    ['sharpened-senses', 'Sharpened senses', 0, {}],
    ['union-of-mind', 'Union of mind', -1, {}],
    ['unity', 'Unity', -2, {}],
  ],
  'Unity of Body': [
    ['iron-body', 'Iron body', 0, {}],
    ['iron-fists', 'Iron fists', 0, {}],
    ['diamond-body', 'Diamond body', -1, {}],
    ['diamond-fists', 'Diamond fists', -1, {}],
    ['flower-body', 'Flower body', -2, {}],
    ['flower-fists', 'Flower fists', -2, {}],
  ],
  Bioelectricity: [
    ['bioelectric-bolt', 'Bioelectric bolt', 1, { d: 2, b: 1, m: 1, a: 1 }],
    ['electrical-detection', 'Electrical detection', 1, {}],
    ['shutdown', 'Shutdown', 1, { m: 1, a: 1 }],
    ['surge', 'Surge', 0, {}],
  ],
  Biomagnetism: [
    ['electromagnetic-armor', 'Electromagnetic armor', 1, {}],
    ['magnetic-manipulation', 'Magnetic manipulation', 1, { m: 1, a: 1 }],
    ['electromagnetic-field', 'Electromagnetic field', 0, {}],
  ],
  Photomanipulation: [
    ['spectrum-sense', 'Spectrum sense', 1, {}],
    ['spectrum-distortion', 'Spectrum distortion', 1, {}],
    ['electromagnetic-pulse', 'Electromagnetic pulse', 1, { m: 1, a: 1 }],
    ['living-laser', 'Living laser', 0, { m: 1, a: 1 }],
    ['flash', 'Flash', 0, { r: 'physical' }],
  ],
  'Mental Barrier': [
    ['psi-wall', 'Psi wall', 1, {}],
    ['rebound', 'Rebound', 0, {}],
    ['ricochet', 'Ricochet', -1, {}],
  ],
  'Null Field': [
    ['null-field', ['Null field', 0], 1, {}],
    ['null-field-sparing', ['Null field', 1], 0, {}],
  ],
  'The Way of Life': [
    ['healing', 'Healing', 1, {}],
    ['healing-touch', 'Healing touch', 0, { m: 1, a: 1 }],
    ['cure-poison', 'Cure poison', 0, {}],
    ['cure-disease', 'Cure disease', 0, {}],
    ['touch-of-life', 'Touch of life', -2, {}],
  ],
  'The Way of Death': [
    ['fatigue-touch', 'Fatigue touch', 1, { d: 2, s: 'stun', m: 1, a: 1 }],
    ['paralyzing-touch', 'Paralyzing touch', 1, {}],
    ['deadly-touch', 'Deadly touch', 0, { d: 2, m: 1, a: 1 }],
    ['pain-touch', 'Pain touch', 0, { m: 1, a: 1 }],
    ['life-theft', 'Life theft', -2, { d: 2 }],
    ['time-theft', 'Time theft', -2, {}],
  ],
  'Mind Sharing': [
    ['empathy', 'Empathy', 0, {}],
    ['mind-touch', 'Mind touch', 0, { m: 1, a: 1 }],
    ['read-surface-thoughts', 'Read surface thoughts', -1, {}],
    ['sense-minds', 'Sense minds', -1, {}],
    ['read-deep-thoughts', 'Read deep thoughts', -2, {}],
    ['read-deep-memory', 'Read deep memory', -2, {}],
  ],
  'Perfect Mind': [
    ['hypermnesia', 'Hypermnesia', 0, {}],
    ['fast-learning', ['Fast learning', 0], 0, {}],
    ['clear-mind', 'Clear mind', 0, {}],
    ['fast-learning-double', ['Fast learning', 1], -1, {}],
    ['fast-learning-triple', ['Fast learning', 2], -2, {}],
  ],
  'Mind Manipulation': [
    ['heal-the-mind', ['Heal the mind', 0], 0, {}],
    ['cure-madness', ['Heal the mind', 1], -1, {}],
    ['concealment', 'Concealment', -1, {}],
    ['implant-false-memories', 'Implant false memories', -2, {}],
    ['erase-memory', 'Erase memory', -2, {}],
  ],
  Psychometry: [
    ['danger-sense', 'Danger sense', 1, {}],
    ['object-reading', 'Object reading', 1, {}],
    ['postcognition', 'Postcognition', 1, {}],
    ['sensing-the-pattern', "Sensing the pattern's disturbance", 1, {}],
    ['one-with-the-pattern', 'One with the pattern', 0, {}],
  ],
  Visions: [
    ['precognition', 'Precognition', 1, {}],
    ['psychonavigation', 'Psychonavigation', 1, {}],
    ['time-sense', 'Time sense', 0, {}],
    ['noetic-journey', 'Noetic journey', -1, {}],
  ],
  'The Dream Walker': [
    ['sleep', 'Sleep', 0, { r: 'mental' }],
    ['dream-reading', 'Dream reading', 0, {}],
    ['enter-the-dream', 'Enter the dream', 0, {}],
    ['nightmare', 'Nightmare', -1, {}],
  ],
  Ectoplasm: [
    ['homunculus', 'Homunculus', 0, {}],
    ['simulacrum', 'Simulacrum', -1, {}],
    ['nightmare-killer', 'Nightmare killer', -2, {}],
  ],
  'Waking Dream': [
    ['angelic-transformation', 'Angelic transformation', 0, {}],
    ['demonic-transformation', 'Demonic transformation', 0, {}],
    ['improved-angelic-transformation', 'Improved angelic transformation', -1, {}],
    ['improved-demonic-transformation', 'improved demonic transformation', -1, {}],
    ['supreme-angelic-transformation', 'Supreme angelic transformation', -2, {}],
    ['supreme-demonic-transformation', 'supreme demonic transformation', -2, {}],
  ],
};

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const clean = (s) => s.replace(/\s+/g, ' ').replace(/\\\*/g, '*').replace(/\*\*/g, '').trim();
const cells = (l) =>
  l
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim());
const md = readFileSync(SOURCE, 'utf8').replace(/\r\n/g, '\n');

/** The text between a heading line starting with `start` and the next heading of that level or above. */
function section(start, level) {
  const i = md.indexOf('\n' + start);
  if (i < 0) throw new Error(`No section ${start}`);
  const rest = md.slice(i + 1);
  const end = rest.slice(1).search(new RegExp(`\\n#{1,${level}} `));
  return end < 0 ? rest : rest.slice(0, end + 1);
}

/** What the supplement says of an effect: the text after its italic name, up to the next item. */
function describe(block, name, nth = 0) {
  const marker = `_${name}_`.toLowerCase();
  const lower = block.toLowerCase();
  let at = -1;
  for (let k = 0; k <= nth; k++) {
    at = lower.indexOf(marker, at + 1);
    if (at < 0) throw new Error(`No effect ${name} (${nth})`);
  }
  const after = block.slice(at + marker.length);
  // The item ends at the next list item or modifier line (a line starting with "-"), or at a
  // blank line; a note or a table indented under it stays with it.
  const stop = after.search(/\n\s*- |\n\n(?! {2,})/);
  // A table under the item (Psychonavigation's modifiers) becomes "row: value" pairs.
  const raw = (stop < 0 ? after : after.slice(0, stop))
    .split('\n')
    .filter((l) => !/^\s*\|\s*-/.test(l))
    .map((l) => (/^\s*\|/.test(l) ? ` ${cells(l).join(': ')};` : l))
    .join('\n')
    .replace(/(\S[^;\n]*: \S+;)\s*(?=[^;]*: Modifier;)/, '$1')
    .replace(/[^\n;]*: Modifier;/, '')
    .replace(/;\s*$/, '.');
  const text = clean(raw);
  // Named in a list with others ("_Read surface thoughts_, _sense minds_"): no text of its own.
  if (text === '' || text === '.' || text.startsWith(',')) return '';
  const t = text.replace(/^[.:]\s*/, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

rmSync(`${PACK}/content/disciplines`, { recursive: true, force: true });
rmSync(`${PACK}/content/psi-powers`, { recursive: true, force: true });
rmSync(`${PACK}/content/psi-effects`, { recursive: true, force: true });
for (const d of ['disciplines', 'psi-powers', 'psi-effects'])
  mkdirSync(`${PACK}/content/${d}`, { recursive: true });
mkdirSync(`${PACK}/i18n/en`, { recursive: true });

const write = (path, data) => writeFileSync(path, stringify(data, { lineWidth: 0 }));
const texts = {};
let effectCount = 0;

for (const d of DISCIPLINES) {
  const block = section(`### ${d.heading}. `, 3);
  const connected = [d.id];
  for (const [a, b] of CONNECTIONS) {
    if (a === d.id) connected.push(b);
    if (b === d.id) connected.push(a);
  }
  const powers = POWERS[d.id].map((p) => `psi-powers.${slug(p.replace(/^The /, ''))}`);
  write(`${PACK}/content/disciplines/${d.id}.yaml`, {
    id: `disciplines.${d.id}`,
    type: 'discipline',
    fields: {
      characteristic: `chars.${d.char}`,
      powers,
      connected: connected.map((c) => `disciplines.${c}`),
    },
  });
  texts[`disciplines.${d.id}.name`] = d.name;
  // The discipline's description: its paragraph under the heading.
  const intro = block.split('\n\n')[1];
  texts[`disciplines.${d.id}.description`] = clean(intro);

  for (const p of POWERS[d.id]) {
    const pid = slug(p.replace(/^The /, ''));
    write(`${PACK}/content/psi-powers/${pid}.yaml`, {
      id: `psi-powers.${pid}`,
      type: 'skill',
      tags: ['psi'],
      fields: { characteristic: `chars.${d.char}`, base: -15, techLevel: 0, acquired: true },
    });
    texts[`psi-powers.${pid}.name`] = p;
    const pblock = section(`#### ${p}\n`, 4);
    for (const [eid, nameRef, modifier, o] of EFFECTS[p]) {
      const [name, nth] = Array.isArray(nameRef) ? nameRef : [nameRef, 0];
      const fields = { power: `psi-powers.${pid}`, modifier };
      if (o.r) fields.resistance = o.r;
      if (o.d) fields.damage = o.d;
      if (o.b) fields.effectBonus = true;
      if (o.k) fields.damageKind = 'psychical';
      if (o.s) fields.damageAs = o.s;
      if (o.m) fields.multiple = true;
      if (o.a) fields.area = true;
      if (o.p) fields.precise = true;
      Object.assign(fields, PLAY[eid]?.fields ?? {});
      write(`${PACK}/content/psi-effects/${eid}.yaml`, {
        id: `psi-effects.${eid}`,
        type: 'psiEffect',
        fields,
        ...(PLAY[eid]?.effects ? { effects: PLAY[eid].effects } : {}),
      });
      const display = name.charAt(0).toUpperCase() + name.slice(1);
      texts[`psi-effects.${eid}.name`] =
        eid === 'null-field-sparing'
          ? 'Null field (sparing the psion)'
          : eid === 'fast-learning-double'
            ? 'Fast learning (2N points)'
            : eid === 'fast-learning-triple'
              ? 'Fast learning (3N points)'
              : eid === 'cure-madness'
                ? 'Heal the mind (madness)'
                : display;
      let description = describe(pblock, name, nth);
      // The supplement's note under Telekinesis is about Mind grapple.
      if (eid === 'kinetic-armor') {
        const [own, note] = description.split(' Note: ');
        description = own;
        texts['psi-effects.mind-grapple.description'] += ` ${note}`;
      }
      if (description) texts[`psi-effects.${eid}.description`] = description;
      effectCount++;
    }
  }
}

writeFileSync(
  `${PACK}/i18n/en/psionics.yaml`,
  '# The disciplines, powers and effects of the psionics supplement (Psionics.md, Open Game\n' +
    '# Content): generated from it by scripts/extensions/sagas-core/psionics-import.mjs.\n' +
    stringify(texts, { lineWidth: 0 }),
);
console.log(
  `${DISCIPLINES.length} disciplines, ${Object.values(POWERS).flat().length} powers, ${effectCount} effects`,
);
