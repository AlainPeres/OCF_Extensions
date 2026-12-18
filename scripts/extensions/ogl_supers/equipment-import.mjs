// The superhero SRD's gadgets and gear (sources/6_gadgets_gear/, Open Game Content) into the
// ogl-supers pack, from the tables of 001_gadgets_gear.md, 012_vehicles.md and
// 010_installations.md copied here:
// - content/gear/: general equipment, melee and ranged weapons, grenades and explosives, armor
//   and shields, with their effect rank, critical range, Protection and cost;
// - content/vehicles/: the stock vehicles, with their size, Strength, Speed, Defense, Toughness
//   and cost;
// - content/installations/: the installation archetypes, with their size, Toughness and base
//   cost;
// - content/facilities/: the vehicle and installation features, with their DC or bonus;
// - content/mecha/: the three sample mecha of 011_mecha.md, with their abilities, defenses,
//   main weapon and point total;
// - i18n/en/equipment.yaml: their names.
// Names and numbers only: the descriptions stay in the source.
//
// node scripts/extensions/ogl_supers/equipment-import.mjs
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { stringify } from 'yaml';

const PACK = 'packs/ogl/supers';
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// ---------------------------------------------------------------------------------------------
// Gear: [name, category, cost, fields]. General equipment is a 1-point Feature unless stated;
// a weapon's damage is Strength-based for melee and thrown weapons unless stated.

const feature =
  (category) =>
  (name, cost = 1, more = {}) => [name, category, cost, more];
const melee = (name, rank, critical, cost, more = {}) => [
  name,
  'melee',
  cost,
  {
    kind: 'attack',
    range: 'close',
    resistance: 'toughness',
    effectRank: rank,
    strengthBased: true,
    critical,
    ...more,
  },
];
const ranged = (name, category, rank, critical, cost, more = {}) => [
  name,
  category,
  cost,
  { kind: 'attack', range: 'ranged', resistance: 'toughness', effectRank: rank, critical, ...more },
];
const area = (name, category, rank, cost, more = {}) =>
  ranged(name, category, rank, 20, cost, { area: true, ...more });
const armor = (name, protection, cost, more = {}) => [
  name,
  'armor',
  cost,
  { kind: 'defense', protection, ...more },
];
const shield = (name, bonus, cost) => [
  name,
  'shield',
  cost,
  { kind: 'defense', activeDefense: bonus },
];
const electronics = feature('electronics');
const criminal = feature('criminal');
const surveillance = feature('surveillance');
const survival = feature('survival');

const gear = [
  // General Equipment: Electronics, Criminal Gear, Surveillance Gear, Survival Gear.
  electronics('Camera'),
  electronics('Cell Phone'),
  electronics('Comm-link'),
  electronics('Computer'),
  electronics('Audio Recorder'),
  electronics('Video Camera', 2),
  criminal('Handcuffs'),
  criminal('Lock Release Gun'),
  criminal('Restraints'),
  surveillance('Binoculars', 1, { checkBonus: 5, bonusTo: 'perception' }),
  surveillance('Concealable Microphone'),
  surveillance('Mini-Tracer'),
  surveillance('Night Vision Goggles'),
  surveillance('Parabolic Microphone', 1, { checkBonus: 5, bonusTo: 'perception' }),
  survival('Camo Clothing', 1, { checkBonus: 5, bonusTo: 'stealth' }),
  survival('Flash Goggles', 1, { checkBonus: 5, bonusTo: 'resistance' }),
  survival('Flashlight'),
  survival('Fire Extinguisher'),
  survival('Gas Mask'),
  survival('GPS', 1, { checkBonus: 5, bonusTo: 'expertise' }),
  survival('Multi-tool'),
  survival('Rebreather'),
  survival('SCUBA Gear'),
  // Table: Melee Weapons. A Strength-based one breaks when wielded with more Strength than its
  // Toughness (Melee Weapons: 4 for wood, 7 or 8 for metal; the SRD names no weapon's).
  melee('Brass Knuckles', 1, 20, 1, { weaponToughness: 7 }),
  melee('Club', 2, 20, 2, { weaponToughness: 4 }),
  melee('Knife', 1, 19, 2, { weaponToughness: 7 }),
  melee('Pepper Spray', 4, 20, 2, { resistance: 'fortitude', strengthBased: false }),
  melee('Stun Gun', 5, 20, 5, { resistance: 'fortitude', strengthBased: false }),
  melee('Battleaxe', 3, 20, 3, { weaponToughness: 8 }),
  melee('Sword', 3, 19, 4, { weaponToughness: 8 }),
  melee('Spear', 3, 19, 4, { weaponToughness: 7 }),
  melee('Warhammer', 3, 20, 3, { weaponToughness: 8 }),
  melee('Chain', 2, 20, 6, { weaponToughness: 8 }),
  melee('Chainsaw', 6, 20, 6, { strengthBased: false }),
  melee('Nunchaku', 2, 19, 3, { weaponToughness: 4 }),
  ['Whip', 'melee', 5, { kind: 'general', range: 'close' }],
  // Table: Ranged Weapons.
  ranged('Holdout Pistol', 'ranged', 2, 20, 4),
  ranged('Light Pistol', 'ranged', 3, 20, 6),
  ranged('Heavy Pistol', 'ranged', 4, 20, 8),
  ranged('Machine Pistol', 'ranged', 3, 20, 9, { multiattack: true }),
  ranged('Submachine Gun', 'ranged', 4, 20, 12, { multiattack: true }),
  ranged('Shotgun', 'ranged', 5, 20, 10, { accurate: 1 }),
  ranged('Assault Rifle', 'ranged', 5, 20, 15, { multiattack: true }),
  ranged('Sniper Rifle', 'ranged', 5, 19, 11),
  ranged('Bow', 'ranged', 3, 20, 6),
  ranged('Crossbow', 'ranged', 3, 19, 7),
  ranged('Blaster Pistol', 'ranged', 5, 20, 10),
  ranged('Blaster Rifle', 'ranged', 8, 20, 16),
  ranged('Taser', 'ranged', 5, 20, 10, { resistance: 'fortitude' }),
  area('Flamethrower', 'ranged', 6, 13),
  area('Grenade Launcher', 'ranged', 5, 15),
  ranged('Rocket Launcher', 'ranged', 10, 20, 27),
  // The Animal Marksman's weapons (sources/7_gamemastering/017): their costs make its
  // Equipment 11 (55 points) with the blaster rifle; the rocket's burst (Damage 5 on the other
  // targets in the area) is an extra 5 points, its area rank kept in burstRank.
  ranged('Heavy Machine Gun', 'ranged', 6, 20, 18, { multiattack: true }),
  ranged('Light Rocket Launcher', 'ranged', 8, 20, 21, { burstRank: 5 }),
  ranged('Bolos', 'ranged', 3, 20, 6, { resistance: 'dodge' }),
  ranged('Boomerang', 'ranged', 1, 20, 2, { strengthBased: true }),
  ranged('Javelin', 'ranged', 2, 20, 4, { strengthBased: true }),
  ranged('Shuriken', 'ranged', 1, 20, 3, { multiattack: true }),
  // Table: Grenades and Explosives.
  area('Fragmentation Grenade', 'grenade', 5, 15),
  area('Smoke Grenade', 'grenade', 4, 12, { resistance: 'none' }),
  area('Flash-bang Grenade', 'grenade', 4, 16, { resistance: 'fortitude' }),
  area('Sleep Gas Grenade', 'grenade', 4, 12, { resistance: 'fortitude' }),
  area('Tear Gas Grenade', 'grenade', 4, 16, { resistance: 'fortitude' }),
  area('Dynamite', 'explosive', 5, 15),
  area('Plastic Explosive', 'explosive', 10, 30),
  // Table: Armor.
  armor('Leather', 1, 1),
  armor('Chain-mail', 3, 3),
  armor('Plate-mail', 5, 5),
  armor('Full-plate', 6, 6),
  armor('Undercover Shirt', 2, 2, { ballistic: true }),
  armor('Bulletproof Vest', 4, 3, { ballistic: true }),
  shield('Small Shield', 1, 2),
  shield('Medium Shield', 2, 4),
  shield('Large Shield', 3, 6),
  // Custom devices (Devices and Equipment): a sample character's own gear (a costume, a grapple
  // gun, a utility belt, a signature weapon), its points, Protection and effect rank set on the
  // copy (devicePoints, deviceProtection, deviceRank).
  ['Custom Device', 'custom', 0, {}],
  [
    'Custom Melee Weapon',
    'custom',
    0,
    { kind: 'attack', range: 'close', resistance: 'toughness', strengthBased: true },
  ],
  [
    'Custom Ranged Weapon',
    'custom',
    0,
    { kind: 'attack', range: 'ranged', resistance: 'toughness' },
  ],
  ['Custom Close Weapon', 'custom', 0, { kind: 'attack', range: 'close', resistance: 'toughness' }],
  [
    'Custom Thrown Weapon',
    'custom',
    0,
    { kind: 'attack', range: 'ranged', resistance: 'toughness', strengthBased: true },
  ],
];

// ---------------------------------------------------------------------------------------------
// Table: Vehicles: [name, size, movement, Strength, Speed, Defense, Toughness, cost].

const sizes = {
  M: 'medium',
  L: 'large',
  H: 'huge',
  G: 'gargantuan',
  C: 'colossal',
  A: 'awesome',
};
const vehicles = [
  ['Motorcycle', 'M', 'ground', 1, 6, 10, 8, 10],
  ['Car', 'L', 'ground', 5, 5, 8, 8, 10],
  ['Police Cruiser', 'L', 'ground', 6, 6, 8, 9, 11],
  ['Limousine', 'H', 'ground', 8, 5, 6, 9, 6],
  ['Truck', 'H', 'ground', 9, 5, 6, 9, 7],
  ['Armored Car', 'H', 'ground', 8, 5, 6, 12, 8],
  ['Tank', 'H', 'ground', 10, 4, 6, 12, 65],
  ['APC', 'H', 'ground', 12, 4, 6, 12, 35],
  ['Bus', 'G', 'ground', 12, 5, 4, 11, 8],
  ['Semi', 'G', 'ground', 13, 5, 4, 11, 9],
  ['Train Engine', 'H', 'ground', 10, 5, 6, 10, 10],
  ['Jet-Ski', 'M', 'water', 1, 5, 10, 7, 8],
  ['Speedboat', 'L', 'water', 6, 6, 8, 7, 8],
  ['Yacht', 'H', 'water', 10, 5, 6, 9, 9],
  ['Cutter', 'G', 'water', 13, 5, 4, 12, 27],
  ['Destroyer', 'C', 'water', 16, 5, 2, 14, 38],
  ['Cruise Ship', 'A', 'water', 20, 5, 0, 15, 10],
  ['Battleship', 'A', 'water', 20, 5, 0, 16, 46],
  ['Submarine', 'C', 'water', 16, 5, 2, 13, 30],
  ['Helicopter', 'H', 'air', 8, 7, 6, 9, 16],
  ['Military Copter', 'H', 'air', 8, 8, 6, 11, 45],
  ['Private Jet', 'G', 'air', 12, 8, 4, 11, 19],
  ['Jumbo Jet', 'C', 'air', 16, 7, 2, 13, 18],
  ['Fighter Jet', 'H', 'air', 10, 12, 6, 10, 66],
  ['Bomber', 'C', 'air', 13, 9, 2, 13, 59],
  ['Space Shuttle', 'C', 'space', 16, 12, 2, 13, 28],
  ['Space Fighter', 'H', 'space', 10, 14, 6, 11, 56],
  ['Space Cruiser', 'C', 'space', 18, 14, 2, 15, 79],
  ['Space Battleship', 'A', 'space', 22, 16, 0, 18, 93],
  ['Dimension Hopper', 'H', 'dimensional', 8, 0, 6, 9, 8],
  ['Mole Machine', 'H', 'burrowing', 11, 4, 6, 12, 10],
  ['Time Machine', 'H', 'temporal', 8, 0, 6, 9, 8],
];

// ---------------------------------------------------------------------------------------------
// Table: Installation Archetypes: [id, name, size, Toughness, base cost].

const installations = [
  ['apartment', 'Apartment (1 BR)', 'diminutive', 4, -4],
  ['cottage', 'Cottage', 'tiny', 6, -1],
  ['townhouse', 'Townhouse/Brownstone', 'tiny', 6, -1],
  ['house', 'House', 'small', 6, 0],
  ['warehouse', 'Warehouse', 'medium', 6, 1],
  ['large-warehouse', 'Large Warehouse', 'large', 6, 2],
  ['mansion', 'Mansion', 'large', 6, 2],
  ['cavern', 'Cavern', 'large', 8, 4],
  ['cave-complex', 'Cave Complex', 'huge', 8, 5],
  ['castle', 'Castle', 'huge', 8, 5],
  ['skyscraper-floors', 'Skyscraper (4–6 Floors)', 'large', 8, 4],
  ['skyscraper', 'Skyscraper (Whole Building)', 'gargantuan', 8, 6],
  ['estate', 'Estate (Includes Grounds)', 'large', 6, 3],
  ['village', 'Village', 'colossal', 6, 5],
  ['complex', 'Complex (Interconnected Structures)', 'colossal', 8, 7],
  ['massive-complex', 'Complex (Massive)', 'awesome', 8, 8],
  ['satellite', 'Satellite', 'gargantuan', 10, 8],
];

// ---------------------------------------------------------------------------------------------
// Vehicle Features and Installation Features: [name, used by, fields]. A feature with a DC or a
// bonus: its value at rank 1, + step a rank, at most max; maxRanks 0 for no maximum.

const more = (value, step = 0, max = 0) => ({ value, step, max, maxRanks: step ? 0 : 1 });
const facilities = [
  ['Alarm', 'vehicle', more(20, 5)],
  ['Autopilot', 'vehicle', more(4, 4)],
  ['Caltrops', 'vehicle'],
  ['Communications', 'both'],
  ['Computer', 'both'],
  ['Dual Size', 'both'],
  ['Hidden Compartments', 'vehicle', more(20, 5)],
  ['Navigation System', 'vehicle', more(5)],
  ['Oil Slick', 'vehicle', more(15)],
  ['Remote Control', 'vehicle'],
  ['Combat Simulator', 'installation'],
  ['Concealed', 'installation', more(10, 5, 30)],
  ['Deathtraps', 'installation'],
  ['Defense System', 'installation'],
  ['Dimensional Portal', 'installation'],
  ['Dock', 'installation'],
  ['Fire Prevention System', 'installation'],
  ['Garage', 'installation'],
  ['Grounds', 'installation'],
  ['Gym', 'installation'],
  ['Hangar', 'installation'],
  ['Holding Cells', 'installation'],
  ['Infirmary', 'installation'],
  ['Intelligent', 'installation'],
  ['Isolated', 'installation'],
  ['Laboratory', 'installation'],
  ['Library', 'installation'],
  ['Living Space', 'installation'],
  ['Movable', 'installation'],
  ['Personnel', 'installation'],
  ['Power System', 'installation'],
  ['Remote Feature', 'installation'],
  ['Sealed', 'installation'],
  ['Secret', 'installation'],
  ['Security System', 'installation', more(20, 5, 40)],
  ['Self-Repairing', 'installation'],
  ['Teleport Lock', 'installation'],
  ['Temporal Limbo', 'installation'],
  ['Transport', 'installation'],
  ['Trophy Room', 'installation'],
  ['Variable Environment', 'installation'],
  ['Workshop', 'installation'],
];

// ---------------------------------------------------------------------------------------------
// Mecha (011_mecha.md's sample mecha): [name, size, STR, AGL, DEX, FGT, AWE, ground speed,
// flight, Dodge, Parry, Toughness, main weapon (rank, range, area), point total]. The size from
// Growth (4 ranks a size rank, from a human's medium); the ground speed rank is the size rank
// (0 at huge), at least 0. The Kerberos's main attack is its Strength (Dimensional Fist; its
// Vortex is an Affliction, left to its powers); its Toughness counts its shield generator.

const mecha = [
  [
    'Special Tactics Armored Unit',
    'large',
    8,
    0,
    2,
    4,
    0,
    0,
    0,
    6,
    6,
    10,
    [8, 'ranged', false],
    86,
  ],
  ['Kerberos', 'gargantuan', 14, 5, 5, 6, 3, 1, 6, 6, 6, 16, [0, 'close', false], 140],
  ['Titan-V', 'colossal', 16, 2, 4, 4, 1, 2, 0, 4, 4, 16, [13, 'ranged', false], 135],
];

// ---------------------------------------------------------------------------------------------
// Writing.

const names = {};
const write = (folder, prefix, id, type, fields, name) => {
  writeFileSync(
    `${PACK}/content/${folder}/${id}.yaml`,
    stringify({ id: `${prefix}.${id}`, type, fields }, { lineWidth: 0 }),
  );
  names[`${prefix}.${id}.name`] = name;
};
for (const folder of ['gear', 'vehicles', 'installations', 'facilities', 'mecha']) {
  rmSync(`${PACK}/content/${folder}`, { recursive: true, force: true });
  mkdirSync(`${PACK}/content/${folder}`, { recursive: true });
}
for (const [name, category, cost, fields] of gear)
  write('gear', 'gear', slug(name), 'gear', { category, ...fields, cost }, name);
for (const [name, size, movement, strength, speed, defense, toughness, cost] of vehicles)
  write(
    'vehicles',
    'vehicles',
    slug(name),
    'vehicle',
    { size: sizes[size], movement, strength, speed, defense, toughness, cost },
    name,
  );
for (const [id, name, size, toughness, cost] of installations)
  write('installations', 'installations', id, 'installation', { size, toughness, cost }, name);
for (const [name, usedBy, fields] of facilities)
  write('facilities', 'facilities', slug(name), 'facility', { usedBy, ...fields }, name);
for (const [
  name,
  size,
  str,
  agl,
  dex,
  fgt,
  awe,
  speed,
  flight,
  dodge,
  parry,
  toughness,
  weapon,
  cost,
] of mecha)
  write(
    'mecha',
    'mecha',
    slug(name),
    'mecha',
    {
      size,
      str,
      agl,
      dex,
      fgt,
      awe,
      speed,
      flight,
      dodge,
      parry,
      toughness,
      weaponRank: weapon[0],
      weaponRange: weapon[1],
      weaponArea: weapon[2],
      cost,
    },
    name,
  );
writeFileSync(
  `${PACK}/i18n/en/equipment.yaml`,
  "# The gear's, vehicles', installations', features' and mecha's names (sources/6_gadgets_gear/, Open\n" +
    '# Game Content): generated by scripts/extensions/ogl_supers/equipment-import.mjs.\n' +
    stringify(names, { lineWidth: 0 }),
);
console.log(
  `${gear.length} items of gear, ${vehicles.length} vehicles, ${installations.length} installations, ${facilities.length} features, ${mecha.length} mecha`,
);
