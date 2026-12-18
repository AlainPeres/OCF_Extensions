// The superhero SRD's ready-made characters (Open Game Content) into the ogl-supers pack, as
// content of type `archetype` (rules/archetypes.yaml): the 15 archetypes
// (sources/2_character_creation/005–019), the 3 constructs (sources/6_gadgets_gear/006–008) and
// the Gamemaster's sample characters (sources/7_gamemastering/004–022), these under generic role
// names: the pack holds no character's name.
//
// The blocks print totals; the sheet stores what is bought. Each block is encoded below by hand
// (its abilities, defenses and skills as printed, its advantages and powers), and the engine
// works out the rest: an ability's bought rank is its printed rank less what the powers add
// (Enhanced Strength, Growth…), a defense's bought ranks its printed value less the ability and
// the powers, a sample character's skill ranks its printed bonus less the ability. Where the
// block counts points the sheet doesn't, the difference is the archetype's `adjustment`.
// Options: the first listed. Equipment: the items of the block's Equipment line that the pack
// has (content/gear/, installations/, facilities/; a custom device, such as a costume or a
// utility belt, is left out), with the Equipment ranks they need added when the block has
// fewer (and the block's point total raised by as many). The Craftsman (advantages outside the
// SRD) and the slime creature (defenses beyond its power level) are left out.
//
// node --import tsx --conditions @opencharacter/source scripts/extensions/ogl_supers/archetypes-import.ts
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { parse, stringify } from 'yaml';
import { actFor, computeFor } from '../universal-lib.ts';

const PACK = 'packs/ogl/supers';
const ABILITIES = ['str', 'sta', 'agl', 'dex', 'fgt', 'int', 'awe', 'pre'] as const;
const DEFENSES = ['dodge', 'parry', 'fortitude', 'will'] as const;
const SKILLS = [
  'acrobatics',
  'athletics',
  'closeCombat',
  'deception',
  'expertise',
  'insight',
  'intimidation',
  'investigation',
  'perception',
  'persuasion',
  'rangedCombat',
  'sleightOfHand',
  'stealth',
  'technology',
  'treatment',
  'vehicles',
] as const;

type Ab = Partial<Record<(typeof ABILITIES)[number], number | null>>;
/** A power: effect, ranks, name, modifiers ('accurate:4'), trait (Enhanced), Strength-based,
 * cost per rank, extras, flaws, flat points, off, the array it's an Alternate Effect in. */
interface P {
  e: string;
  r: number;
  n: string;
  m?: string[];
  t?: string;
  s?: 1;
  c?: number;
  x?: number;
  f?: number;
  flat?: number;
  off?: 1;
  alt?: string;
}
interface Block {
  id: string;
  name: string;
  cat: 'archetype' | 'construct' | 'npc';
  level: number;
  points?: number;
  ab: Ab;
  /** Dodge, Parry, Fortitude, Will as printed (null: immune). */
  def: [number, number, number | null, number | null];
  /** Skill ranks, or the printed bonuses (`totals`). */
  sk: Partial<Record<(typeof SKILLS)[number], number>>;
  totals?: true;
  cc?: string;
  rc?: string;
  ex?: string;
  adv: Array<[string, number?, string?]>;
  pw: P[];
  /** Equipment: content IDs, or [ID, size steps, extra Toughness] for a headquarters. */
  gear?: Array<string | [string, number, number] | Device>;
}

const alt = (e: string, r: number, n: string, array: string, more: Partial<P> = {}): P => ({
  e,
  r,
  n,
  alt: array,
  ...more,
});

const BLOCKS: Block[] = [
  // --- Archetypes (power level 10, 150 points).
  {
    id: 'battlesuit',
    name: 'Battlesuit',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 12, agl: 1, fgt: 8, awe: 2, sta: 1, dex: 2, int: 5, pre: 0 },
    def: [8, 8, 6, 8],
    sk: { expertise: 5, insight: 4, perception: 3, persuasion: 4, technology: 8 },
    ex: 'Business',
    adv: [
      ['accurate-attack'],
      ['improvised-tools'],
      ['inventor'],
      ['ranged-attack', 4],
      ['second-chance', 1, 'Technology checks'],
    ],
    pw: [
      { e: 'protection', r: 11, n: 'Armor', m: ['impervious', 'removable'] },
      { e: 'flight', r: 8, n: 'Boot Jets', m: ['removable'] },
      { e: 'communication', r: 2, n: 'Comm System', c: 4, m: ['removable'] },
      { e: 'immunity', r: 10, n: 'Life Support System', m: ['removable'] },
      { e: 'senses', r: 12, n: 'Sensors', m: ['removable'] },
      { e: 'enhanced-ability', r: 12, n: 'Servo Motors', t: 'str', m: ['removable'] },
      alt('blast', 12, 'Force Beams', 'Servo Motors'),
      { e: 'enhanced-defense', r: 2, n: 'Tactical Computer: Dodge', t: 'dodge' },
      { e: 'enhanced-ability', r: 4, n: 'Tactical Computer: Fighting', t: 'fgt' },
      { e: 'enhanced-advantage', r: 2, n: 'Tactical Computer: Ranged Attack', t: 'ranged-attack' },
    ],
  },
  {
    id: 'construct',
    name: 'Construct',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 11, agl: 3, fgt: 9, awe: 1, sta: null, dex: 3, int: 5, pre: 0 },
    def: [9, 9, null, 9],
    sk: { investigation: 2, perception: 5, persuasion: 4, technology: 5, vehicles: 2 },
    adv: [['eidetic-memory'], ['ranged-attack', 5]],
    pw: [
      { e: 'protection', r: 11, n: 'Armored', flat: 6 },
      { e: 'immunity', r: 30, n: 'Unliving', t: 'fortitude' },
      { e: 'blast', r: 10, n: 'Elemental' },
    ],
  },
  {
    id: 'crime-fighter',
    name: 'Crime Fighter',
    cat: 'archetype',
    gear: [
      'gear.comm-link',
      { id: 'gear.custom-device', name: 'Costume', points: 2, protection: 2 },
      { id: 'gear.custom-device', name: 'Grapple Gun (Movement 1, Swinging)', points: 2 },
      { id: 'gear.custom-device', name: 'Utility Belt (array: flash-bangs…)', points: 12 },
    ],
    level: 10,
    points: 150,
    ab: { str: 3, agl: 6, fgt: 12, awe: 4, sta: 3, dex: 6, int: 4, pre: 4 },
    def: [12, 12, 6, 10],
    sk: {
      acrobatics: 6,
      athletics: 6,
      closeCombat: 2,
      deception: 6,
      expertise: 4,
      insight: 6,
      intimidation: 8,
      investigation: 8,
      perception: 6,
      rangedCombat: 8,
      sleightOfHand: 4,
      stealth: 8,
      technology: 2,
      vehicles: 4,
    },
    cc: 'Unarmed',
    rc: 'Thrown',
    adv: [
      ['defensive-roll', 3],
      ['equipment', 4],
      ['uncanny-dodge'],
      ['agile-feint'],
      ['assessment'],
      ['benefit'],
      ['contacts'],
    ],
    pw: [],
  },
  {
    id: 'energy-controller',
    name: 'Energy Controller',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 1, agl: 4, fgt: 4, awe: 2, sta: 2, dex: 3, int: 0, pre: 2 },
    def: [8, 4, 7, 8],
    sk: { acrobatics: 6, deception: 7, insight: 4, perception: 4, persuasion: 4, rangedCombat: 5 },
    rc: 'Energy Control',
    adv: [
      ['accurate-attack'],
      ['all-out-attack'],
      ['power-attack'],
      ['precise-attack', 1, 'Ranged; Cover'],
      ['taunt'],
    ],
    pw: [
      { e: 'damage', r: 3, n: 'Energy Aura', m: ['reaction'] },
      { e: 'blast', r: 12, n: 'Energy Control' },
      alt('blast', 12, 'Alternate Effect 1', 'Energy Control'),
      alt('blast', 12, 'Alternate Effect 2', 'Energy Control'),
      alt('blast', 12, 'Alternate Effect 3', 'Energy Control'),
      { e: 'immunity', r: 5, n: 'Energy Immunity' },
      { e: 'flight', r: 7, n: 'Flight' },
      { e: 'protection', r: 10, n: 'Force Field', m: ['impervious', 'sustained'] },
      { e: 'feature', r: 1, n: 'Quick Change' },
    ],
  },
  {
    id: 'gadgeteer',
    name: 'Gadgeteer',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 0, agl: 1, fgt: 4, awe: 5, sta: 0, dex: 3, int: 10, pre: 0 },
    def: [8, 8, 7, 10],
    sk: {
      expertise: 10,
      insight: 5,
      investigation: 4,
      perception: 5,
      technology: 10,
      vehicles: 5,
    },
    ex: 'Science',
    adv: [
      ['beginners-luck'],
      ['defensive-roll', 2],
      ['eidetic-memory'],
      ['improved-initiative'],
      ['improvised-tools'],
      ['inspire', 2],
      ['inventor'],
      ['luck'],
      ['ranged-attack', 5],
      ['skill-mastery', 1, 'Technology'],
    ],
    pw: [
      { e: 'blast', r: 12, n: 'Blaster', m: ['removable:2'] },
      alt('dazzle', 12, 'Blaster: Dazzle', 'Blaster'),
      {
        e: 'protection',
        r: 10,
        n: 'Force Shield Belt',
        m: ['impervious', 'sustained', 'precise', 'removable'],
      },
      { e: 'flight', r: 5, n: 'Jet-Pack', m: ['removable'] },
      { e: 'quickness', r: 4, n: 'Quick-Thinking', m: ['limited'] },
    ],
  },
  {
    id: 'martial-artist',
    name: 'Martial Artist',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 4, agl: 6, fgt: 12, awe: 5, sta: 3, dex: 4, int: 0, pre: 0 },
    def: [13, 13, 11, 9],
    sk: {
      acrobatics: 10,
      athletics: 10,
      closeCombat: 3,
      expertise: 5,
      insight: 8,
      intimidation: 8,
      perception: 8,
      stealth: 8,
    },
    cc: 'Unarmed',
    ex: 'Philosophy',
    adv: [
      ['accurate-attack'],
      ['agile-feint'],
      ['all-out-attack'],
      ['assessment'],
      ['chokehold'],
      ['daze', 1, 'Intimidation'],
      ['defensive-attack'],
      ['defensive-roll', 4],
      ['evasion'],
      ['improved-critical', 1, 'Unarmed'],
      ['improved-defense'],
      ['improved-disarm'],
      ['improved-grab'],
      ['improved-initiative'],
      ['improved-smash'],
      ['improved-trip'],
      ['instant-up'],
      ['move-by-action'],
      ['power-attack'],
      ['precise-attack', 1, 'Close; Concealment'],
      ['prone-fighting'],
      ['redirect'],
      ['seize-initiative'],
      ['skill-mastery', 1, 'Acrobatics'],
      ['takedown'],
      ['trance'],
      ['uncanny-dodge'],
      ['weapon-break'],
    ],
    pw: [],
  },
  {
    id: 'mimic',
    name: 'Mimic',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 1, agl: 1, fgt: 8, awe: 1, sta: 1, dex: 1, int: 1, pre: 2 },
    def: [8, 8, 8, 8],
    sk: { deception: 6, expertise: 4, insight: 8, perception: 6 },
    adv: [['assessment']],
    pw: [{ e: 'variable', r: 12, n: 'Mimic' }],
  },
  {
    id: 'mystic',
    name: 'Mystic',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 0, agl: 1, fgt: 4, awe: 6, sta: 0, dex: 3, int: 3, pre: 4 },
    def: [8, 6, 6, 13],
    sk: { expertise: 10, insight: 6, intimidation: 4, perception: 4, sleightOfHand: 4 },
    ex: 'Magic',
    adv: [['fearless'], ['ranged-attack', 5], ['ritualist'], ['trance']],
    pw: [
      { e: 'remote-sensing', r: 10, n: 'Astral Projection', c: 3, m: ['subtle:2'] },
      alt('flight', 4, 'Levitation', 'Astral Projection'),
      alt('protection', 12, 'Mystic Shield', 'Astral Projection', {
        m: ['impervious', 'sustained'],
      }),
      { e: 'senses', r: 2, n: 'Mystic Senses' },
      { e: 'blast', r: 12, n: 'Spellcasting' },
      alt('blast', 12, 'Alternate Effect 1', 'Spellcasting'),
      alt('blast', 12, 'Alternate Effect 2', 'Spellcasting'),
      alt('blast', 12, 'Alternate Effect 3', 'Spellcasting'),
      alt('blast', 12, 'Alternate Effect 4', 'Spellcasting'),
      alt('blast', 12, 'Alternate Effect 5', 'Spellcasting'),
    ],
  },
  {
    id: 'paragon',
    name: 'Paragon',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 12, agl: 3, fgt: 8, awe: 1, sta: 12, dex: 3, int: 0, pre: 1 },
    def: [8, 8, 12, 8],
    sk: { expertise: 7, insight: 6, perception: 8, persuasion: 6, rangedCombat: 7 },
    rc: 'Throwing',
    adv: [['power-attack']],
    pw: [
      { e: 'flight', r: 9, n: 'Flight' },
      { e: 'enhanced-ability', r: 10, n: 'Invulnerability: Stamina', t: 'sta' },
      { e: 'immunity', r: 10, n: 'Invulnerability: Life Support' },
      { e: 'feature', r: 12, n: 'Invulnerability: Impervious Toughness' },
      { e: 'quickness', r: 2, n: 'Super-Speed' },
      { e: 'enhanced-ability', r: 10, n: 'Super-Strength', t: 'str' },
      {
        e: 'enhanced-ability',
        r: 2,
        n: 'Super-Strength: Lifting',
        t: 'str',
        m: ['limited'],
        off: 1,
      },
    ],
  },
  {
    id: 'powerhouse',
    name: 'Powerhouse',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 12, agl: 1, fgt: 6, awe: 1, sta: 14, dex: 1, int: 0, pre: 1 },
    def: [6, 6, 14, 6],
    sk: {
      closeCombat: 2,
      expertise: 6,
      insight: 5,
      intimidation: 7,
      perception: 5,
      rangedCombat: 7,
    },
    cc: 'Unarmed',
    rc: 'Throwing',
    adv: [['all-out-attack'], ['power-attack'], ['ultimate-effort', 1, 'Toughness checks']],
    pw: [
      { e: 'damage', r: 10, n: 'Shockwave', m: ['area', 'limited'] },
      alt('affliction', 10, 'Groundstrike', 'Shockwave', { m: ['area', 'limited'] }),
      { e: 'leaping', r: 10, n: 'Leaping' },
      { e: 'enhanced-ability', r: 10, n: 'Super-Stamina', t: 'sta' },
      { e: 'immunity', r: 12, n: 'Super-Stamina: Immunities' },
      { e: 'feature', r: 12, n: 'Super-Stamina: Impervious Toughness' },
      { e: 'enhanced-ability', r: 8, n: 'Super-Strength', t: 'str' },
      {
        e: 'enhanced-ability',
        r: 4,
        n: 'Super-Strength: Lifting',
        t: 'str',
        m: ['limited'],
        off: 1,
      },
    ],
  },
  {
    id: 'psychic',
    name: 'Psychic',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 0, agl: 1, fgt: 2, awe: 6, sta: 0, dex: 2, int: 2, pre: 3 },
    def: [8, 8, 6, 14],
    sk: { expertise: 6, insight: 6, perception: 4, persuasion: 8 },
    adv: [['ultimate-effort', 1, 'Will defense']],
    pw: [
      { e: 'senses', r: 2, n: 'Mental Awareness' },
      { e: 'move-object', r: 8, n: 'Telekinesis', flat: 4 },
      { e: 'protection', r: 12, n: 'Telekinetic Field', m: ['impervious', 'sustained'] },
      { e: 'flight', r: 5, n: 'Telekinetic Levitation' },
      { e: 'mind-reading', r: 5, n: 'Telepathy' },
      { e: 'communication', r: 2, n: 'Telepathy: Mental Communication', c: 4, m: ['area'] },
      alt('illusion', 4, 'Telepathic Illusion', 'Telepathy'),
      alt('mental-blast', 5, 'Mental Blast', 'Telepathy'),
    ],
  },
  {
    id: 'shapeshifter',
    name: 'Shapeshifter',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 1, agl: 2, fgt: 6, awe: 2, sta: 2, dex: 2, int: 1, pre: 3 },
    def: [8, 8, 8, 10],
    sk: { closeCombat: 4, deception: 6, expertise: 4, perception: 6, stealth: 6 },
    cc: 'Unarmed',
    ex: 'Zoology',
    adv: [['defensive-roll', 3], ['move-by-action'], ['taunt']],
    pw: [{ e: 'variable', r: 9, n: 'Shapeshift', x: 1 }],
  },
  {
    id: 'speedster',
    name: 'Speedster',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 2, agl: 4, fgt: 4, awe: 1, sta: 2, dex: 3, int: 0, pre: 2 },
    def: [15, 15, 10, 10],
    sk: {
      acrobatics: 4,
      athletics: 8,
      closeCombat: 6,
      deception: 6,
      expertise: 6,
      perception: 8,
      rangedCombat: 6,
      technology: 6,
    },
    cc: 'Unarmed',
    rc: 'Thrown',
    adv: [['defensive-roll', 3], ['instant-up'], ['move-by-action']],
    pw: [
      { e: 'damage', r: 3, n: 'Fast Attack', s: 1, m: ['multiattack', 'selective'] },
      alt('damage', 3, 'Fast Attack: Burst', 'Fast Attack', { s: 1, m: ['area', 'selective'] }),
      { e: 'enhanced-defense', r: 11, n: 'Fast Defense: Dodge', t: 'dodge' },
      { e: 'enhanced-defense', r: 11, n: 'Fast Defense: Parry', t: 'parry' },
      {
        e: 'enhanced-advantage',
        r: 3,
        n: 'Super-Speed: Initiative',
        t: 'improved-initiative',
      },
      { e: 'quickness', r: 10, n: 'Super-Speed: Quickness' },
      { e: 'speed', r: 15, n: 'Super-Speed' },
      { e: 'movement', r: 1, n: 'Run On Water', m: ['limited'] },
      { e: 'movement', r: 2, n: 'Run Up Walls', m: ['limited'] },
    ],
  },
  {
    id: 'warrior',
    name: 'Warrior',
    cat: 'archetype',
    level: 10,
    points: 150,
    ab: { str: 10, agl: 6, fgt: 10, awe: 4, sta: 8, dex: 4, int: 1, pre: 4 },
    def: [10, 10, 10, 10],
    sk: {
      acrobatics: 6,
      athletics: 5,
      expertise: 4,
      insight: 6,
      intimidation: 5,
      perception: 6,
      stealth: 4,
    },
    ex: 'History',
    adv: [
      ['agile-feint'],
      ['defensive-roll', 2],
      ['move-by-action'],
      ['power-attack'],
      ['ranged-attack', 4],
      ['takedown'],
      ['accurate-attack'],
      ['all-out-attack'],
      ['animal-empathy'],
      ['benefit'],
    ],
    pw: [
      {
        e: 'enhanced-ability',
        r: 2,
        n: 'Super-Strength: Lifting',
        t: 'str',
        m: ['limited'],
        off: 1,
      },
      { e: 'immunity', r: 1, n: 'Aquatic: Drowning' },
      { e: 'swimming', r: 6, n: 'Aquatic: Swimming' },
      { e: 'movement', r: 1, n: 'Aquatic: Environmental Adaptation' },
      { e: 'senses', r: 1, n: 'Aquatic: Low-light Vision' },
    ],
  },
  {
    id: 'weapon-master',
    name: 'Weapon Master',
    cat: 'archetype',
    // Its weapon (15 points), daggers: Strength-based Damage 2, Multiattack 5, thrown (Ranged 5:
    // a second copy, its points in the first's).
    gear: [
      { id: 'gear.custom-melee-weapon', name: 'Daggers', points: 15, rank: 2, multi: true },
      {
        id: 'gear.custom-thrown-weapon',
        name: 'Daggers (thrown)',
        points: 0,
        rank: 2,
        multi: true,
      },
    ],
    level: 10,
    points: 150,
    ab: { str: 3, agl: 5, fgt: 7, awe: 1, sta: 2, dex: 5, int: 0, pre: 2 },
    def: [12, 14, 8, 9],
    sk: {
      acrobatics: 8,
      athletics: 8,
      closeCombat: 6,
      deception: 8,
      expertise: 8,
      intimidation: 6,
      investigation: 6,
      perception: 8,
      rangedCombat: 8,
      sleightOfHand: 6,
      stealth: 8,
      vehicles: 4,
    },
    cc: 'Weapon',
    rc: 'Weapon',
    ex: 'Weapons',
    adv: [
      ['defensive-roll', 4],
      ['equipment', 5],
      ['evasion'],
      ['improved-critical', 1, 'Weapon'],
      ['accurate-attack'],
      ['agile-feint'],
      ['assessment'],
      ['connected'],
      ['contacts'],
      ['defensive-attack'],
    ],
    pw: [
      { e: 'deflect', r: 7, n: 'Blocking', m: ['removable:2'] },
      { e: 'affliction', r: 7, n: 'Crippling Strike', m: ['removable:2'] },
    ],
  },

  // --- Constructs.
  {
    id: 'giant-robot',
    name: 'Giant Robot',
    cat: 'construct',
    level: 8,
    points: 57,
    ab: { str: 16, sta: null, agl: 0, dex: 0, fgt: 0, int: null, awe: 0, pre: null },
    def: [-8, -8, null, null],
    sk: {},
    adv: [],
    pw: [
      { e: 'protection', r: 12, n: 'Armor', m: ['impervious'] },
      { e: 'growth', r: 16, n: 'Giant', m: ['permanent', 'innate'] },
      { e: 'immunity', r: 30, n: 'Robot', t: 'fortitude' },
    ],
  },
  {
    id: 'robot',
    name: 'Robot',
    cat: 'construct',
    level: 5,
    points: 25,
    ab: { str: 5, sta: null, agl: -1, dex: -1, fgt: 0, int: null, awe: 0, pre: null },
    def: [0, 0, null, null],
    sk: { closeCombat: 4 },
    cc: 'Unarmed',
    adv: [],
    pw: [
      { e: 'protection', r: 10, n: 'Armor', flat: 6 },
      { e: 'immunity', r: 30, n: 'Robot', t: 'fortitude' },
    ],
  },
  {
    id: 'zombie',
    name: 'Zombie',
    cat: 'construct',
    level: 2,
    points: 4,
    ab: { str: 2, sta: null, agl: -1, dex: -1, fgt: 1, int: null, awe: -1, pre: null },
    def: [0, 1, null, null],
    sk: {},
    adv: [],
    pw: [
      { e: 'immunity', r: 30, n: 'Undead', t: 'fortitude' },
      { e: 'protection', r: 3, n: 'Undead: Protection' },
    ],
  },

  // --- Sample characters (generic role names).
  ...[
    { id: 'basic-turret', name: 'Basic Turret', level: 4, points: 45, dex: 5, gun: 3, armor: 5 },
    {
      id: 'standard-turret',
      name: 'Standard Turret',
      level: 5,
      points: 60,
      dex: 6,
      gun: 4,
      armor: 6,
    },
    {
      id: 'advanced-turret',
      name: 'Advanced Turret',
      level: 6,
      points: 85,
      dex: 7,
      gun: 5,
      armor: 8,
    },
  ].map((t): Block => ({
    id: t.id,
    name: t.name,
    cat: 'npc',
    level: t.level,
    points: t.points,
    ab: { str: null, sta: null, agl: 0, dex: t.dex, fgt: 0, int: null, awe: 0, pre: null },
    def: [3, 3, null, 2],
    sk:
      t.gun === 3
        ? { perception: 7, rangedCombat: 5, stealth: 7 }
        : t.gun === 4
          ? { perception: 8, rangedCombat: 6, stealth: 10 }
          : { perception: 12, rangedCombat: 7, stealth: 14 },
    totals: true,
    rc: 'Guns',
    adv: t.gun === 3 ? [['improved-initiative']] : [['improved-aim'], ['improved-initiative', 2]],
    pw: [
      {
        e: 'blast',
        r: t.gun,
        n: 'Guns',
        m: [
          'extended-range:1',
          ...(t.gun > 3 ? ['multiattack'] : []),
          ...(t.gun === 4 ? ['penetrating:2'] : []),
        ],
      },
      ...(t.gun === 5 ? [{ e: 'blast', r: 6, n: 'Rocket-Propelled Grenade', m: ['area'] }] : []),
      { e: 'immunity', r: 30, n: 'Immunity to Fortitude', t: 'fortitude' },
      { e: 'senses', r: 6, n: 'Senses' },
      { e: 'shrinking', r: 6, n: 'Small', m: ['permanent', 'innate'] },
      { e: 'protection', r: t.armor, n: 'Durable Plating' },
    ],
  })),
  {
    id: 'bruiser',
    name: 'Bruiser',
    cat: 'npc',
    level: 7,
    points: 94,
    ab: { str: 6, agl: 3, fgt: 4, awe: 1, sta: 6, dex: 2, int: -1, pre: 0 },
    def: [6, 6, 9, 2],
    sk: {
      acrobatics: 9,
      athletics: 14,
      closeCombat: 8,
      deception: 4,
      intimidation: 10,
      perception: 7,
      rangedCombat: 7,
      sleightOfHand: 10,
      stealth: 8,
    },
    totals: true,
    cc: 'Unarmed, improvised',
    rc: 'Thrown',
    adv: [['all-out-attack'], ['improvised-weapon'], ['power-attack'], ['throwing-mastery', 1]],
    pw: [
      { e: 'leaping', r: 9, n: 'Leaping' },
      { e: 'protection', r: 2, n: 'Protection' },
    ],
  },
  {
    id: 'steel-brawler',
    name: 'Steel Brawler',
    cat: 'npc',
    gear: [
      ['installations.warehouse', 0, 2],
      'facilities.security-system',
      'gear.cell-phone',
      'gear.comm-link',
    ],
    level: 9,
    points: 126,
    ab: { str: 5, agl: 3, fgt: 4, awe: 3, sta: 5, dex: 2, int: 3, pre: 0 },
    def: [7, 7, 9, 7],
    sk: {
      athletics: 13,
      closeCombat: 10,
      deception: 10,
      insight: 8,
      intimidation: 11,
      investigation: 10,
      perception: 9,
      rangedCombat: 6,
    },
    totals: true,
    cc: 'Fists',
    rc: 'Thrown',
    adv: [
      ['connected'],
      ['contacts'],
      ['power-attack'],
      ['startle'],
      ['uncanny-dodge'],
      ['well-informed'],
    ],
    pw: [
      { e: 'growth', r: 3, n: 'Steel Form: Density', m: ['activation:1'] },
      { e: 'immunity', r: 13, n: 'Steel Form: Immunities' },
      { e: 'protection', r: 5, n: 'Steel Form: Protection', flat: 3 },
      { e: 'damage', r: 1, n: 'Steel Fists', s: 1 },
    ],
  },
  {
    id: 'criminal-minion',
    name: 'Criminal Minion',
    cat: 'npc',
    gear: ['gear.cell-phone', 'gear.multi-tool', 'gear.machine-pistol', 'gear.knife'],
    level: 4,
    ab: { str: 2, agl: 2, fgt: 3, awe: 0, sta: 2, dex: 3, int: -1, pre: 1 },
    def: [4, 4, 3, 2],
    sk: {
      acrobatics: 5,
      athletics: 8,
      closeCombat: 6,
      intimidation: 7,
      perception: 6,
      rangedCombat: 8,
      sleightOfHand: 9,
      stealth: 8,
    },
    totals: true,
    cc: 'All',
    rc: 'Guns',
    adv: [
      ['all-out-attack'],
      ['close-attack', 3],
      ['defensive-roll', 2],
      ['fearless'],
      ['power-attack'],
    ],
    pw: [],
  },
  {
    id: 'brute-warlord',
    name: 'Brute Warlord',
    cat: 'npc',
    level: 11,
    points: 165,
    ab: { str: 10, agl: 4, fgt: 6, awe: 1, sta: 7, dex: 1, int: -1, pre: 0 },
    def: [11, 11, 14, 8],
    sk: {
      acrobatics: 8,
      athletics: 4,
      closeCombat: 4,
      intimidation: 16,
      perception: 12,
      stealth: 3,
    },
    cc: 'Blades',
    adv: [
      ['all-out-attack'],
      ['diehard'],
      ['fearless'],
      ['great-endurance'],
      ['improved-smash'],
      ['power-attack'],
      ['ranged-attack', 5],
      ['startle'],
      ['throwing-mastery', 1],
    ],
    pw: [
      { e: 'feature', r: 9, n: 'Durability: Impervious Toughness' },
      { e: 'immunity', r: 11, n: 'Durability: Immunities' },
      { e: 'protection', r: 4, n: 'Durability: Protection' },
      { e: 'regeneration', r: 4, n: 'Durability: Regeneration' },
      { e: 'speed', r: 4, n: 'Faster' },
      {
        e: 'damage',
        r: 2,
        n: 'Signature Knives',
        s: 1,
        m: ['multiattack', 'penetrating:5', 'removable:2'],
        flat: 3,
      },
    ],
  },
  {
    id: 'duplicator',
    name: 'Duplicator',
    cat: 'npc',
    gear: ['gear.brass-knuckles', 'gear.heavy-pistol'],
    level: 7,
    ab: { str: 2, agl: 3, fgt: 3, awe: 1, sta: 2, dex: 3, int: 1, pre: 1 },
    def: [7, 6, 4, 4],
    sk: {
      acrobatics: 3,
      closeCombat: 8,
      deception: 6,
      insight: 7,
      perception: 7,
      rangedCombat: 9,
      sleightOfHand: 5,
      stealth: 3,
      technology: 9,
    },
    totals: true,
    cc: 'Unarmed',
    rc: 'Guns',
    adv: [
      ['close-attack', 3],
      ['defensive-roll', 4],
      ['improved-initiative', 2],
      ['jack-of-all-trades'],
      ['move-by-action'],
      ['quick-draw'],
      ['ranged-attack', 3],
      ['teamwork'],
    ],
    pw: [{ e: 'duplication', r: 6, n: 'Duplication' }],
  },
  {
    id: 'earth-controller',
    name: 'Earth Controller',
    cat: 'npc',
    level: 8,
    points: 90,
    ab: { str: 5, agl: 2, fgt: 3, awe: 1, sta: 5, dex: 2, int: -1, pre: -1 },
    def: [6, 6, 8, 3],
    sk: {
      athletics: 12,
      closeCombat: 7,
      deception: 7,
      intimidation: 12,
      perception: 8,
      rangedCombat: 7,
    },
    totals: true,
    cc: 'Unarmed, improvised',
    rc: 'Rocks',
    adv: [['all-out-attack'], ['attractive', 2], ['improvised-weapon', 2], ['power-attack']],
    pw: [
      { e: 'element-control', r: 6, n: 'Earth Control', m: ['limited'] },
      alt('flight', 6, 'Earth Control: Flight', 'Earth Control', { m: ['limited'] }),
      alt('affliction', 8, 'Earth Control: Earth Break', 'Earth Control', { m: ['area'] }),
      alt('burrowing', 6, 'Earth Control: Burrowing', 'Earth Control'),
      { e: 'protection', r: 3, n: 'Protection' },
    ],
  },
  {
    id: 'tree-brute',
    name: 'Tree Brute',
    cat: 'npc',
    level: 11,
    points: 165,
    ab: { str: 13, agl: 2, fgt: 5, awe: 2, sta: 10, dex: 0, int: 3, pre: 0 },
    def: [6, 8, 13, 9],
    sk: { athletics: 2, closeCombat: 4, intimidation: 10 },
    cc: 'Unarmed',
    adv: [
      ['all-out-attack'],
      ['diehard'],
      ['fast-grab'],
      ['improved-grab'],
      ['improved-hold'],
      ['power-attack'],
    ],
    pw: [
      { e: 'environment', r: 3, n: 'Glowing Spores' },
      { e: 'immunity', r: 10, n: 'Hard Bark: Immunity' },
      { e: 'protection', r: 4, n: 'Hard Bark: Protection' },
      { e: 'feature', r: 10, n: 'Hard Bark: Impervious Toughness' },
      { e: 'damage', r: 10, n: 'Vine Whip', m: ['area'] },
      alt('deflect', 8, 'Wooden Shield', 'Vine Whip', { m: ['limited'] }),
      { e: 'immortality', r: 2, n: 'Regrowth: Immortality', m: ['limited'] },
      { e: 'regeneration', r: 5, n: 'Regrowth: Regeneration' },
      { e: 'elongation', r: 1, n: 'Stretching: Elongation' },
      { e: 'growth', r: 4, n: 'Stretching: Growth' },
      { e: 'immunity', r: 2, n: 'Take Root', m: ['activation:1', 'quirk:1'], off: 1 },
    ],
  },
  {
    id: 'hitman',
    name: 'Hitman',
    cat: 'npc',
    gear: [
      'gear.binoculars',
      'gear.knife',
      'gear.machine-pistol',
      'gear.comm-link',
      'gear.sniper-rifle',
    ],
    level: 7,
    ab: { str: 2, agl: 4, fgt: 4, awe: 3, sta: 4, dex: 4, int: 2, pre: 1 },
    def: [8, 8, 5, 5],
    sk: {
      acrobatics: 10,
      athletics: 8,
      closeCombat: 7,
      deception: 9,
      insight: 9,
      intimidation: 5,
      perception: 8,
      rangedCombat: 9,
      sleightOfHand: 9,
      stealth: 10,
      vehicles: 10,
    },
    totals: true,
    cc: 'All',
    rc: 'Guns',
    adv: [
      ['accurate-attack'],
      ['all-out-attack'],
      ['close-attack', 3],
      ['defensive-roll', 2],
      ['improved-aim'],
      ['improved-initiative', 2],
      ['precise-attack'],
    ],
    pw: [],
  },
  {
    id: 'winged-shrinker',
    name: 'Winged Shrinker',
    cat: 'npc',
    level: 7,
    points: 114,
    ab: { str: 3, agl: 4, fgt: 4, awe: 0, sta: 3, dex: 4, int: 0, pre: 2 },
    def: [5, 5, 4, 9],
    sk: {
      acrobatics: 10,
      athletics: 10,
      closeCombat: 8,
      deception: 10,
      intimidation: 10,
      rangedCombat: 8,
      stealth: 8,
    },
    totals: true,
    cc: 'Swords',
    rc: 'Thrown',
    adv: [
      ['close-attack', 2],
      ['defensive-roll', 4],
      ['improved-initiative'],
      ['move-by-action'],
      ['ranged-attack', 2],
      ['throwing-mastery', 1],
    ],
    pw: [
      { e: 'flight', r: 6, n: 'Wings' },
      { e: 'shrinking', r: 8, n: 'Shrinking', off: 1 },
    ],
  },
  {
    id: 'mob-boss',
    name: 'Mob Boss',
    cat: 'npc',
    gear: [
      'gear.assault-rifle',
      'gear.brass-knuckles',
      'gear.bulletproof-vest',
      'gear.heavy-pistol',
      ['installations.house', 3, 2],
      'facilities.concealed',
      'facilities.security-system',
      'facilities.computer',
      'facilities.fire-prevention-system',
      'facilities.garage',
      'facilities.gym',
      'facilities.library',
      'facilities.living-space',
      'facilities.power-system',
    ],
    level: 8,
    ab: { str: 1, agl: 2, fgt: 4, awe: 3, sta: 2, dex: 4, int: 5, pre: 3 },
    def: [7, 7, 4, 6],
    sk: {
      athletics: 5,
      deception: 10,
      expertise: 12,
      insight: 10,
      intimidation: 10,
      perception: 7,
      persuasion: 11,
      rangedCombat: 10,
      sleightOfHand: 6,
    },
    totals: true,
    rc: 'Guns',
    ex: 'Politics',
    adv: [
      ['benefit', 1, 'Wealth: multimillionaire'],
      ['close-attack', 2],
      ['connected'],
      ['contacts'],
      ['defensive-attack'],
      ['defensive-roll', 1],
      ['diehard'],
      ['improved-aim'],
      ['improved-initiative', 3],
      ['minion', 4, 'Criminal Minion'],
    ],
    pw: [],
  },
  {
    id: 'police-officer',
    name: 'Police Officer',
    cat: 'npc',
    gear: [
      'gear.cell-phone',
      'gear.comm-link',
      'gear.flashlight',
      'gear.handcuffs',
      'gear.restraints',
      'gear.club',
      'gear.light-pistol',
      'gear.bulletproof-vest',
    ],
    level: 5,
    ab: { str: 2, agl: 2, fgt: 3, awe: 1, sta: 2, dex: 3, int: 0, pre: 1 },
    def: [5, 5, 3, 3],
    sk: {
      acrobatics: 4,
      athletics: 8,
      closeCombat: 5,
      expertise: 8,
      intimidation: 7,
      investigation: 6,
      perception: 7,
      persuasion: 3,
      rangedCombat: 9,
      treatment: 4,
    },
    totals: true,
    cc: 'Grab, unarmed',
    rc: 'Guns',
    ex: 'Law enforcement',
    adv: [
      ['accurate-attack'],
      ['close-attack', 3],
      ['equipment', 5],
      ['improved-grab'],
      ['improved-initiative'],
      ['power-attack'],
    ],
    pw: [],
  },
  {
    id: 'veteran-officer',
    name: 'Veteran Officer',
    cat: 'npc',
    gear: [
      'gear.bulletproof-vest',
      'gear.cell-phone',
      'gear.comm-link',
      'gear.heavy-pistol',
      'gear.handcuffs',
      'gear.restraints',
      'gear.shotgun',
    ],
    level: 6,
    ab: { str: 3, agl: 3, fgt: 3, awe: 1, sta: 2, dex: 3, int: 1, pre: 2 },
    def: [6, 6, 4, 2],
    sk: {
      acrobatics: 7,
      athletics: 7,
      closeCombat: 6,
      expertise: 7,
      insight: 7,
      intimidation: 8,
      investigation: 7,
      perception: 7,
      rangedCombat: 7,
      stealth: 7,
      treatment: 7,
      vehicles: 7,
    },
    totals: true,
    cc: 'All',
    rc: 'Guns',
    ex: 'Law enforcement',
    adv: [
      ['accurate-attack'],
      ['benefit', 1, 'Police clearance'],
      ['close-attack', 3],
      ['connected'],
      ['contacts'],
      ['fearless'],
      ['improved-aim'],
      ['improved-initiative', 2],
    ],
    pw: [],
  },
  {
    id: 'animal-marksman',
    name: 'Animal Marksman',
    cat: 'npc',
    gear: ['gear.blaster-rifle', 'gear.heavy-machine-gun', 'gear.light-rocket-launcher'],
    level: 10,
    points: 150,
    ab: { str: 0, agl: 6, fgt: 4, awe: 2, sta: 3, dex: 6, int: 4, pre: 3 },
    def: [12, 12, 7, 2],
    sk: {
      acrobatics: 2,
      athletics: 6,
      deception: 8,
      perception: 2,
      rangedCombat: 6,
      technology: 10,
      vehicles: 6,
    },
    rc: 'Guns',
    adv: [
      ['all-out-attack'],
      ['defensive-roll', 5],
      ['equipment', 11],
      ['evasion'],
      ['hide-in-plain-sight'],
      ['improved-initiative'],
      ['improvised-tools'],
      ['jack-of-all-trades'],
      ['precise-attack', 1, 'Ranged; Cover'],
      ['taunt'],
    ],
    pw: [
      { e: 'enhanced-skill', r: 4, n: 'Cybernetic Implants: Acrobatics', t: 'acrobatics' },
      { e: 'enhanced-skill', r: 4, n: 'Cybernetic Implants: Athletics', t: 'athletics' },
      { e: 'enhanced-skill', r: 4, n: 'Cybernetic Implants: Perception', t: 'perception' },
      { e: 'enhanced-defense', r: 4, n: 'Cybernetic Implants: Dodge', t: 'dodge' },
      { e: 'enhanced-defense', r: 4, n: 'Cybernetic Implants: Fortitude', t: 'fortitude' },
      { e: 'enhanced-defense', r: 6, n: 'Cybernetic Implants: Parry', t: 'parry' },
      {
        e: 'enhanced-advantage',
        r: 4,
        n: 'Cybernetic Implants: Close Attack',
        t: 'close-attack',
      },
      { e: 'leaping', r: 3, n: 'Genetic Alteration: Leaping' },
      { e: 'quickness', r: 4, n: 'Genetic Alteration: Quickness' },
      { e: 'senses', r: 2, n: 'Genetic Alteration: Senses' },
      { e: 'shrinking', r: 4, n: 'Small', m: ['permanent', 'innate'] },
    ],
  },
  {
    id: 'slugger',
    name: 'Slugger',
    cat: 'npc',
    level: 6,
    points: 93,
    ab: { str: 4, agl: 4, fgt: 4, awe: 2, sta: 4, dex: 4, int: 0, pre: 1 },
    def: [6, 6, 7, 3],
    sk: {
      acrobatics: 10,
      athletics: 10,
      closeCombat: 8,
      deception: 6,
      intimidation: 10,
      perception: 6,
      persuasion: 4,
      sleightOfHand: 8,
      stealth: 8,
      vehicles: 4,
    },
    totals: true,
    cc: 'Unarmed',
    adv: [['close-attack', 1], ['defensive-roll', 2], ['jack-of-all-trades'], ['power-attack']],
    pw: [
      { e: 'quickness', r: 3, n: 'Super Speed: Quickness' },
      { e: 'speed', r: 6, n: 'Super Speed' },
      {
        e: 'enhanced-advantage',
        r: 2,
        n: 'Super Speed: Initiative',
        t: 'improved-initiative',
      },
    ],
  },
  {
    id: 'pyrokinetic',
    name: 'Pyrokinetic',
    cat: 'npc',
    level: 7,
    ab: { str: 0, agl: 4, fgt: 4, awe: 0, sta: 2, dex: 4, int: 2, pre: 1 },
    def: [7, 7, 4, 7],
    sk: {
      acrobatics: 8,
      closeCombat: 8,
      deception: 9,
      insight: 4,
      intimidation: 9,
      perception: 8,
      persuasion: 5,
      rangedCombat: 8,
      sleightOfHand: 8,
      stealth: 12,
    },
    totals: true,
    cc: 'Energy',
    rc: 'Bolts',
    adv: [['all-out-attack'], ['defensive-roll', 4], ['improved-initiative']],
    pw: [
      { e: 'damage', r: 6, n: 'Flamethrower', m: ['area', 'secondary-effect'] },
      alt('blast', 6, 'Fire Bolt', 'Flamethrower'),
      alt('energy-aura', 6, 'Flaming Aura', 'Flamethrower'),
      { e: 'flight', r: 6, n: 'Flight' },
    ],
  },
  {
    id: 'witch',
    name: 'Witch',
    cat: 'npc',
    level: 8,
    ab: { str: 0, agl: 4, fgt: 2, awe: 2, sta: 2, dex: 4, int: 3, pre: 1 },
    def: [8, 6, 5, 6],
    sk: {
      closeCombat: 7,
      deception: 11,
      insight: 8,
      perception: 10,
      rangedCombat: 9,
      sleightOfHand: 8,
      stealth: 12,
      treatment: 9,
    },
    totals: true,
    cc: 'Poison',
    adv: [['accurate-attack'], ['improved-initiative', 2], ['move-by-action']],
    pw: [
      { e: 'force-field', r: 6, n: 'Force Field', m: ['activation:1'] },
      { e: 'magic', r: 7, n: 'Magic' },
      alt('affliction', 5, 'Magic: Sleep', 'Magic', { m: ['increased-range-perception'] }),
      alt('blast', 6, 'Magic: Fire', 'Magic', { m: ['area'] }),
      alt('energy-aura', 6, 'Magic: Poison Aura', 'Magic'),
      alt('healing', 8, 'Magic: Healing', 'Magic'),
      alt('weaken', 8, 'Magic: Weaken Strength', 'Magic'),
      alt('teleport', 6, 'Magic: Teleport', 'Magic'),
    ],
  },
];

// The archetypes' other options (Options, sources/2_character_creation): each one a start of its
// own, its block the archetype's with the option's changes.
function variant(base: string, id: string, name: string, change: (b: Block) => void) {
  const from = BLOCKS.find((b) => b.id === base);
  if (!from) throw new Error(`no block ${base}`);
  const b: Block = structuredClone(from);
  b.id = id;
  b.name = name;
  change(b);
  BLOCKS.splice(
    BLOCKS.indexOf(from) + 1 + BLOCKS.filter((x) => x.id.startsWith(`${base}-`)).length,
    0,
    b,
  );
}
const swap = (b: Block, e: string, ...by: P[]) => {
  const i = b.pw.findIndex((p) => p.e === e);
  b.pw.splice(i, 1, ...by);
};
// Construct: Soldier (a built-in weapon), Undead Revenant, Wraith, for the elemental blast.
variant('construct', 'construct-soldier', 'Construct (Soldier)', (b) =>
  swap(b, 'blast', { e: 'blast', r: 10, n: 'Built-in Weapon' }),
);
variant('construct', 'construct-revenant', 'Construct (Undead Revenant)', (b) =>
  swap(
    b,
    'blast',
    { e: 'immortality', r: 5, n: 'Undead Revenant: Immortality' },
    { e: 'regeneration', r: 10, n: 'Undead Revenant: Regeneration' },
  ),
);
variant('construct', 'construct-wraith', 'Construct (Wraith)', (b) =>
  swap(b, 'blast', { e: 'insubstantial', r: 4, n: 'Wraith' }),
);
// Crime Fighter: Sentinel (no commlink nor utility belt, a tonfa), Vehicle (a vehicle of up to
// 20 equipment points, 4 more ranks of Equipment, for the optional advantages).
variant('crime-fighter', 'crime-fighter-sentinel', 'Crime Fighter (Sentinel)', (b) => {
  b.gear = [
    { id: 'gear.custom-device', name: 'Costume', points: 2, protection: 2 },
    { id: 'gear.custom-device', name: 'Grapple Gun (Movement 1, Swinging)', points: 2 },
    { id: 'gear.custom-melee-weapon', name: 'Tonfa', points: 1, rank: 1 },
  ];
});
variant('crime-fighter', 'crime-fighter-vehicle', 'Crime Fighter (Vehicle)', (b) => {
  b.adv = [['defensive-roll', 3], ['equipment', 8], ['uncanny-dodge']];
  b.gear = [...(b.gear ?? []), 'vehicles.car'];
});
// Weapon Master: its other weapons (15 points each), or a motorcycle (10).
variant('weapon-master', 'weapon-master-bow', 'Weapon Master (Bow)', (b) => {
  b.gear = [{ id: 'gear.custom-ranged-weapon', name: 'Bow', points: 15, rank: 5, multi: true }];
});
variant('weapon-master', 'weapon-master-gun', 'Weapon Master (Gun)', (b) => {
  b.gear = [{ id: 'gear.custom-ranged-weapon', name: 'Gun', points: 15, rank: 5, multi: true }];
});
variant('weapon-master', 'weapon-master-sword', 'Weapon Master (Sword)', (b) => {
  b.gear = [
    {
      id: 'gear.custom-melee-weapon',
      name: 'Sword',
      points: 15,
      rank: 2,
      multi: true,
      penetrating: 5,
    },
  ];
});
// The whip: Damage 4 (not Strength-based), Multiattack, Improved Grab and Trip (its Improved
// Hold, an escaping target's −5, Reach 3 and Movement 1, swinging, in its 15 points, noted).
variant('weapon-master', 'weapon-master-whip', 'Weapon Master (Whip)', (b) => {
  b.gear = [
    {
      id: 'gear.custom-close-weapon',
      name: 'Whip',
      points: 15,
      rank: 4,
      multi: true,
      grabTrip: true,
      reach: 3,
    },
  ];
});
variant('weapon-master', 'weapon-master-motorcycle', 'Weapon Master (Motorcycle)', (b) => {
  b.gear = ['vehicles.motorcycle'];
});
// Psychic: Mind Control, Affliction 5 (Will; Dazed, Compelled, Controlled), Cumulative (an
// extra), Perception range, for the Telepathic Illusion.
variant('psychic', 'psychic-mind-control', 'Psychic (Mind Control)', (b) =>
  swap(
    b,
    'illusion',
    alt('affliction', 5, 'Mind Control', 'Telepathy', { m: ['increased-range-perception'], x: 1 }),
  ),
);
// Warrior: Strong (+2 Strength, −2 Fighting and Parry), Weapon (−3 Strength, a unique weapon:
// Strength-based Damage 3, Penetrating 5, Easily Removable).
variant('warrior', 'warrior-strong', 'Warrior (Strong)', (b) => {
  b.ab = { ...b.ab, str: (b.ab.str ?? 0) + 2, fgt: (b.ab.fgt ?? 0) - 2 };
  b.def = [b.def[0], b.def[1] - 2, b.def[2], b.def[3]];
});
variant('warrior', 'warrior-weapon', 'Warrior (Weapon)', (b) => {
  b.ab = { ...b.ab, str: (b.ab.str ?? 0) - 3 };
  b.pw.push({ e: 'damage', r: 3, n: 'Unique Weapon', s: 1, m: ['penetrating:5', 'removable:2'] });
});

// ---------------------------------------------------------------------------------------------

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const Q = (id: string) => `ogl-supers:${id}`;
const costMin = (e: string): number =>
  parse(readFileSync(`${PACK}/content/effects/${e}.yaml`, 'utf8')).fields?.costMin ?? 1;

/** The block's lists, with the bought ranks given. */
function lists(b: Block, abilities: number[], defenses: number[], skills: number[]) {
  const powers = b.pw;
  const modifierPowers: number[] = [];
  const modifiers: string[] = [];
  const modifierRanks: number[] = [];
  powers.forEach((p, i) => {
    for (const m of [...(p.m ?? []), ...(p.alt ? ['alternate-effect'] : [])]) {
      const [id, r] = m.split(':');
      modifierPowers.push(i);
      modifiers.push(`modifiers.${id}`);
      modifierRanks.push(r ? Number(r) : 0);
    }
  });
  return {
    category: b.cat,
    level: b.level,
    abilities,
    absent: ABILITIES.filter((a) => b.ab[a] === null),
    defenses,
    skills,
    closeCombat: b.cc ?? '',
    rangedCombat: b.rc ?? '',
    expertise: b.ex ?? '',
    advantages: b.adv.map(([id]) => `advantages.${id}`),
    advantageRanks: b.adv.map(([, r]) => r ?? 1),
    advantageSpecialties: b.adv.map(([, , s]) => s ?? ''),
    powers: powers.map((p) => `effects.${p.e}`),
    powerRanks: powers.map((p) => p.r),
    powerCost: powers.map((p) => p.c ?? costMin(p.e)),
    powerExtras: powers.map((p) => p.x ?? 0),
    powerFlaws: powers.map((p) => p.f ?? 0),
    powerFlat: powers.map((p) => p.flat ?? 0),
    powerActive: powers.map((p) => (p.off ? 0 : 1)),
    powerNames: powers.map((p) => p.n),
    powerArrays: powers.map((p) => p.alt ?? ''),
    powerTraits: powers.map((p) => p.t ?? ''),
    powerStrength: powers.map((p) => p.s ?? 0),
    modifierPowers,
    modifiers,
    modifierRanks,
    gear: (b.gear ?? []).map((g) => (typeof g === 'string' ? g : Array.isArray(g) ? g[0] : g.id)),
    gearSizeSteps: (b.gear ?? []).map((g) => (Array.isArray(g) ? g[1] : 0)),
    gearToughness: (b.gear ?? []).map((g) => (Array.isArray(g) ? g[2] : 0)),
    gearNames: (b.gear ?? []).map((g) => (isDevice(g) ? g.name : '')),
    gearPoints: (b.gear ?? []).map((g) => (isDevice(g) ? g.points : 0)),
    gearProtection: (b.gear ?? []).map((g) => (isDevice(g) ? (g.protection ?? 0) : 0)),
    gearRank: (b.gear ?? []).map((g) => (isDevice(g) ? (g.rank ?? 0) : 0)),
    gearMultiattack: (b.gear ?? []).map((g) => (isDevice(g) && g.multi ? 1 : 0)),
    gearPenetrating: (b.gear ?? []).map((g) => (isDevice(g) ? (g.penetrating ?? 0) : 0)),
    gearGrabTrip: (b.gear ?? []).map((g) => (isDevice(g) && g.grabTrip ? 1 : 0)),
    gearReach: (b.gear ?? []).map((g) => (isDevice(g) ? (g.reach ?? 0) : 0)),
  };
}

/** A custom device (gear.custom-device, gear.custom-melee-weapon, gear.custom-ranged-weapon):
 * its name, its points, its Protection and its effect rank, from the block's Equipment. */
type Device = {
  id: string;
  name: string;
  points: number;
  protection?: number;
  rank?: number;
  multi?: true;
  penetrating?: number;
  /** A weapon that gives Improved Grab, Improved Hold and Improved Trip (a whip). */
  grabTrip?: true;
  /** Reach ranks of a close weapon (a whip's 3). */
  reach?: number;
};
function isDevice(g: unknown): g is Device {
  return typeof g === 'object' && g !== null && !Array.isArray(g);
}

/** A block's equipment in equipment points: gear at its cost, a headquarters at its cost and
 * size steps (+1 a point of Toughness for 2), a feature at 1 (one rank). */
function gearCost(b: Block) {
  let total = 0;
  for (const g of b.gear ?? []) {
    if (isDevice(g)) {
      total += g.points;
      continue;
    }
    const [id, steps, tough] = typeof g === 'string' ? [g, 0, 0] : g;
    const [folder, slug] = id.split('.');
    const item = parse(readFileSync(`${PACK}/content/${folder}/${slug}.yaml`, 'utf8'));
    total +=
      folder === 'facilities'
        ? 1
        : folder === 'installations'
          ? Math.max(0, item.fields.cost + steps + Math.ceil(tough / 2))
          : item.fields.cost;
  }
  return total;
}

/** A sheet built straight from the lists (as the start builds it), for the derivation. */
function sheet(b: Block, L: Any, points: number, adjustment: number) {
  const values: Record<string, unknown> = {
    [Q('power.level')]: b.level,
    [Q('points.starting')]: points,
    [Q('points.adjustment')]: adjustment,
  };
  ABILITIES.forEach((a, i) => {
    values[Q(`abilities.${a}.base`)] = L.abilities[i];
    if (L.absent.includes(a)) values[Q(`abilities.${a}.absent`)] = true;
  });
  DEFENSES.forEach((d, i) => (values[Q(`defenses.${d}.ranks`)] = L.defenses[i]));
  SKILLS.forEach((s, i) => (values[Q(`skills.${s}.ranks`)] = L.skills[i]));
  const features: Any[] = [];
  L.advantages.forEach((a: string, i: number) =>
    features.push({
      id: `adv${i}`,
      item: Q(a),
      state: { ranks: L.advantageRanks[i], specialty: L.advantageSpecialties[i] },
    }),
  );
  b.pw.forEach((p, i) => {
    const state: Record<string, unknown> = {
      ranks: p.r,
      extras: p.x ?? 0,
      flaws: p.f ?? 0,
      flat: p.flat ?? 0,
      active: !p.off,
      name: p.n,
      array: p.alt ?? '',
    };
    state.costPerRank = p.c ?? costMin(p.e);
    if (p.t) {
      const key = {
        'enhanced-ability': 'ability',
        'enhanced-defense': 'defense',
        'enhanced-skill': 'skill',
        'enhanced-advantage': 'advantage',
        immunity: 'covers',
      }[p.e];
      if (key) state[key] = p.t;
    }
    if (p.s) state.strengthBased = true;
    const templates: Any[] = [];
    L.modifiers.forEach((m: string, j: number) => {
      if (L.modifierPowers[j] !== i) return;
      templates.push(Q(m));
      const key = m
        .replace('modifiers.', '')
        .replace(/-([a-z])/g, (_: string, c: string) => c.toUpperCase());
      if (L.modifierRanks[j] > 0) state[key] = L.modifierRanks[j];
    });
    features.push({ id: `pow${i}`, item: Q(`effects.${p.e}`), state, templates });
  });
  return {
    specVersion: '0.4.0',
    id: b.id,
    packs: [{ id: 'ogl-supers', version: '0.1.0' }],
    features,
    values,
    creating: true,
  };
}

const ZERO = (n: number) => Array.from({ length: n }, () => 0);
const content: Array<{ b: Block; fields: Any }> = [];
let failures = 0;

for (const b of BLOCKS) {
  // 0. The equipment's Equipment ranks: added when the block has fewer, its total raised.
  const need = Math.ceil(gearCost(b) / 5);
  const eq = b.adv.find(([id]) => id === 'equipment');
  const had = eq ? (eq[1] ?? 1) : 0;
  if (need > had) {
    if (eq) eq[1] = need;
    else b.adv.push(['equipment', need]);
    if (b.points !== undefined) b.points += need - had;
    console.log(`${b.id}: Equipment ${had} → ${need} for its gear`);
  }
  // 1. The abilities: printed less what the powers add.
  let L = lists(b, ZERO(8), ZERO(4), ZERO(16));
  let c = computeFor(sheet(b, L, 0, 0)).values;
  const abilities = ABILITIES.map((a) =>
    b.ab[a] === null || b.ab[a] === undefined
      ? 0
      : (b.ab[a] as number) - (c[`abilities.${a}.rank`] as number),
  );
  // 2. The defenses and the skills: printed less the ability and the powers.
  L = lists(b, abilities, ZERO(4), ZERO(16));
  c = computeFor(sheet(b, L, 0, 0)).values;
  const defenses = DEFENSES.map((d, i) =>
    b.def[i] === null ? 0 : Math.max(0, (b.def[i] as number) - (c[`defenses.${d}`] as number)),
  );
  // A sample character's Close Combat and Ranged Combat bonuses are its attack bonuses: the
  // skill's ranks add to Close Attack or Ranged Attack.
  const base = (s: string) =>
    s === 'closeCombat'
      ? (c['attack.close'] as number)
      : s === 'rangedCombat'
        ? (c['attack.ranged'] as number)
        : (c[`skills.${s}.total`] as number);
  const skills = SKILLS.map((s) =>
    b.sk[s] === undefined
      ? 0
      : b.totals
        ? Math.max(0, (b.sk[s] as number) - base(s))
        : (b.sk[s] as number),
  );
  // 3. The points: the block's, the difference in the adjustment.
  L = lists(b, abilities, defenses, skills);
  c = computeFor(sheet(b, L, 0, 0)).values;
  const spent = c['points.spent'] as number;
  const points = b.points ?? spent;
  const adjustment = points - spent;
  const fields = { ...L, points, adjustment };
  content.push({ b, fields });
  const parts = ['abilities', 'defenses', 'skills', 'advantages', 'powers'].map(
    (k) => `${k} ${c[`points.${k}`]}`,
  );
  console.log(
    `${b.id}: ${parts.join(', ')}; spent ${spent}, points ${points}, adjustment ${adjustment}`,
  );
}

// Write the content and the names.
rmSync(`${PACK}/content/archetypes`, { recursive: true, force: true });
mkdirSync(`${PACK}/content/archetypes`, { recursive: true });
const names: string[] = [
  "# The ready-made characters' names (Open Game Content; the sample characters under generic",
  '# role names): generated by scripts/extensions/ogl_supers/archetypes-import.ts.',
];
for (const { b, fields } of content) {
  writeFileSync(
    `${PACK}/content/archetypes/${b.id}.yaml`,
    stringify({ id: `archetypes.${b.id}`, type: 'archetype', fields }, { flow: false }),
  );
  names.push(`archetypes.${b.id}.name: ${b.name}`);
}
writeFileSync(`${PACK}/i18n/en/archetypes.yaml`, names.join('\n') + '\n');

// Check: each start, as a player runs it, gives the printed defenses and no rules issue.
for (const { b } of content) {
  const blank = {
    specVersion: '0.4.0',
    id: `t-${b.id}`,
    packs: [{ id: 'ogl-supers', version: '0.1.0' }],
    features: [],
    values: {},
    creating: true,
  };
  const r = actFor(blank, {
    action: { id: Q('create-from-archetype') },
    answers: [{ option: Q(`archetypes.${b.id}`) }],
  });
  const res: Any = r.result;
  if (res.status !== 'finished' || res.applyErrors || res.errors?.length) {
    failures++;
    console.log(
      `  ${b.id}: ${res.status}`,
      JSON.stringify(res.errors ?? res.applyErrors ?? res.needs).slice(0, 600),
    );
    continue;
  }
  const s = computeFor(r.character);
  const v = s.values;
  const got = [
    v['defenses.dodge'],
    v['defenses.parry'],
    v['defenses.fortitude'],
    v['defenses.will'],
  ];
  const diff = DEFENSES.filter((_, i) => b.def[i] !== null && got[i] !== b.def[i]).map(
    (d) => `${d} ${got[DEFENSES.indexOf(d)]}/${b.def[DEFENSES.indexOf(d)]}`,
  );
  const msg = [
    `remaining ${v['points.remaining']}`,
    `toughness ${v['defenses.toughness']}`,
    `creating ${r.character.creating ?? false}`,
    ...(diff.length ? [`defenses ${diff.join(' ')}`] : []),
    ...(s.issues.length ? [`issues ${JSON.stringify(s.issues).slice(0, 300)}`] : []),
  ];
  // A rules issue only from its gear (a sample character's weapon past the limits) is the
  // block's own, not a failure.
  const own = s.issues.every((i: Any) => /gear-attack-limit/.test(JSON.stringify(i)));
  if (v['points.remaining'] !== 0 || !own || r.character.creating || diff.length) failures++;
  console.log(`  ${b.id}: ${msg.join('; ')}`);
}
console.log(failures ? `${failures} failing` : 'all starts finish');
