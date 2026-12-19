# First Edition fantasy rules (OCF pack)

The character rules of a first edition d20 fantasy game, as its OGL System Reference Document
gives them. The document's trademarks are its publisher's Product Identity: this pack uses a
generic name (`pack.yaml` and `LICENSE` hold the license, its section 15 and the Product Identity
statement).

The first six lots hold the core of a character, its combat, its equipment, its feats, its
class features, its spells, its magic items, and the prestige and NPC classes; the bestiary adds
the creatures:

- six ability scores (point buy at 10, 15, 20 or 25 points, or 4d6 drop the lowest, 3d6 or
  2d6 + 6), their modifiers, an increase every 4th level;
- 7 races: ability modifiers (or a +2 of the player's choice), size, speed, racial skill and save
  bonuses, the human's bonus feat and skill rank;
- 11 classes, one copy a class, multiclassing free: hit die, base attack bonus (full, three
  quarters, half) and saves (good or poor) by level, skill ranks a level, class skills, starting
  wealth, the favored class bonus (a hit point or a skill rank);
- 35 skills (ten Knowledges; Craft, Perform and Profession with a free-text specialty): ranks
  never above the level, +3 in a class skill with a rank, armor check penalty, size, trained-only
  skills unusable without ranks;
- hit points (the first die at its maximum, then rolled or half the die + 1, Constitution each
  level), nonlethal damage, disabled, dying and dead; experience on the slow, medium or fast
  track;
- Armor Class (touch, flat-footed), CMB and CMD, initiative, speed, melee and ranged attacks,
  the extra attacks of a full attack;
- d20 checks: ability, skill, saving throws and combat maneuvers (a natural 20 succeeds, a 1
  fails), attacks (critical threats confirmed by a second roll), initiative; damage and healing;
- 71 weapons, 18 armor and shields, 111 items of gear, with costs and weights; weapon and armor
  proficiencies by class and race; the armor worn (AC, maximum Dexterity, check penalty, arcane
  spell failure, speed) and the load carried (encumbrance by Strength and size);
- weapon attacks: proficiency, full attack, two-weapon fighting, range increments, threat
  range, confirmation and critical multiplier, Strength to damage by grip; buying, finding and
  dropping items;
- 176 feats with their prerequisites (only eligible feats are offered), a feat at every odd level,
  the human's bonus feat, the fighter's bonus combat feats; the effects of about 60 (skills,
  saves, initiative, Toughness, Dodge, proficiencies, maneuvers, Weapon Focus and
  Specialization, Improved Critical, Weapon Finesse, Two-Weapon Fighting, Power Attack, Deadly
  Aim, Point-Blank and Rapid Shot, Vital Strike, Combat Expertise…), the others as text;
- 124 class features granted by level, with their descriptions, and the classes' choices (rage
  powers, rogue talents, mercies, domains, bloodlines, schools, bonds, weapon groups, favored
  enemies and terrains, the monk's, ranger's and wizard's bonus feats); daily resources (rage,
  performance, channel energy, lay on hands, smite, wild shape, ki, stunning fist) and rest;
  rage, inspire courage and smite evil as toggles; sneak attack, weapon and armor training,
  bravery, the monk's AC, unarmed damage and speed, divine grace, trap sense, damage reduction;
  saves against fear, poison, spells and the like; the racial traits' numbers;
- 616 spells with their school and levels by class; the spells a day of the seven casting
  classes (with the bonus spells of the ability and the cleric's domain slot), the spells known of
  the sorcerer and bard, the wizard's spellbook; preparing and casting (save DC, caster level,
  arcane spell failure), rest; each casting class with its own magic, as many as a character has;
- 313 magic items with their slot, price and text, the common ones' numbers (ring of
  protection, cloak of resistance, amulet of natural armor, bracers of armor, belts and
  headbands, skill items), one item a body slot; masterwork and magic weapons and armor
  (enhancement +1 to +5); potions, scrolls and wands of a spell;
- 5 NPC classes and 10 prestige classes (their requirements checked where they are numbers,
  their features by level, their spellcasting levels);
- the bestiary: 357 creatures computed by the same rules as a character (a creature start,
  `create-creature`), their racial Hit Dice as levels of the 13 creature types (classes never
  offered to a character), their class levels, feats, skill ranks and natural attacks (primary
  or secondary, Multiattack); nine sizes, abilities a creature lacks, undead and constructs'
  hit points; each gives the book's AC, saves, initiative, base attack, CMB and CMD;
- creation, guided and random (`create-character`, `create-random-character`), with a starting
  kit per class, and level-up;
- the hazards: 33 sample traps (`spring-trap`) and trap design, cave-ins, slimes and molds,
  altitude, forest fires, wind and weather, getting lost, siege engines, pursuit; mounted combat
  (Ride, the lance's charge); the gamemaster's tables (encounters, treasure, wealth, NPC gear,
  cost of living); random height and weight; cursed items, artifacts and intelligent items
  (their powers from the tables); afflictions' onset; protection from alignments and fear;
  plant shape and elemental body IV; the granted powers of the domains, bloodlines and schools
  (uses, attacks, dice, saves, resistances); the animal companion and its picks; the monsters'
  simple templates, added Hit Dice and CR, fast healing, regeneration, ferocity and special
  attacks; an intelligent item's spell powers; a magic for each casting class, prestige classes
  advancing one or two of them; the familiar; the creatures' spell-like abilities and spells;
  the acquired and inherited templates (ghost, half-celestial, half-dragon, half-fiend, lich,
  skeleton, skeletal champion, vampire, zombie; an undead's racial Hit Dice as d8s); class
  levels added to a creature (its roles, Table 16; in the class it casts as, they advance its
  stat block's spells); the companion's special attacks; incorporeal creatures, frightful
  presence's rounds, unconsciousness from poisons, the familiar's Alertness, the companion's
  link; the splash weapons (acid, alchemist's fire, holy water);
- a sheet of its own in the extensions (`scripts/extensions/ogl-1e/ogl-1e.ts`: Create and Play).

Not yet modelled: the granted powers with no number; the familiar's and companion's powers
with no number, the familiar's own sheet; the creatures' abilities without numbers, what a
template changes with no number (a ghost's fly speed), the spell levels and prepared
spells a creature's class levels add to its stat block; a cursed item's or an artifact's effects; a universalist's opposition schools still
picked; beyond 20th level, and what the game master decides at the table.
