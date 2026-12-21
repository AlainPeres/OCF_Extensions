# Classical SF SRD rules (OCF pack)

The character rules of a classical science-fiction 2d6 game, as its OGL System Reference
Document gives them (its rules, in `scripts/extensions/ogl-sf-classical/sources/rules/`). The
trademarks the document reserves and those its section 15 notices name are their owners': this
pack uses a generic name and claims no compatibility with them (`pack.yaml` and `LICENSE` hold
the license and its section 15).

- six characteristics on 2D6 (or the species' dice), their modifier (the score divided by three,
  less 2: 0-2 −2 … 33+ +9);
- 70 skills; a cascade skill (Gun Combat, Melee Combat, Gunnery, Animals, Sciences, Vehicle,
  Aircraft, Watercraft) gains one of its specializations, and holding one makes the others of
  the cascade level 0; untrained −3, less a level of Jack-of-All-Trades each;
- checks: 2D6 + skill + characteristic DM + difficulty (Simple +6 to Formidable −6), 8+, the
  Effect; an attack with a weapon (its skill, the difficulty its range category gives at each
  range band, aiming, cover, movement, dodge, parry, stance, bursts) and its damage dice plus
  the Effect; initiative; damage to Endurance then Strength or Dexterity, the armor (Reflec
  against lasers, worn with other armor), an Effect of 6+ dealing at least 1; wounded, seriously
  wounded, unconscious (two at 0), dead (three); healing;
- equipment in use: accessories fitted to a weapon (laser and telescopic sights +1 each to an
  aimed attack, the gyrostabilizer's recoil penalty one less), drugs (a combat drug +4 initiative
  and 2 less damage, a metabolic accelerator +8, their wearing off, stims against fatigue), an
  Expert program on an Intelligence or Education check, sleep;
- Psionic Strength, tested with the referee's permission (2D6 less the terms served), learning
  the five talents, their checks and costs, recovery, inhibitors;
- the homeworld: its Universal World Profile, rolled with the world rules or entered, its law
  and trade codes, and the skills they give;
- creation, guided and random: species, characteristics, the homeworld, background skills
  (homeworld and education), then careers one after another up to seven terms: qualification (−2 a previous
  career) or the Drifter or the Draft (once), basic training, survival (or a mishap: the SRD's
  optional rule, recommended), commission and advancement with the rank skills, Skills and
  Training (two rolls in a career without ranks), aging and its crisis, injuries and their
  crisis (the medical care added to the debt, less the employer's share; lost points bought back
  at Cr5,000), anagathics (a second Survival check, their cost, a DM on aging, the shock of
  stopping), reenlistment (a 12 must stay), mustering out
  (Cash, three at most, and Material Benefits: a Weapon benefit a weapon of the player's choice,
  later ones a level of its skill) and retirement pay, then the debt paid and the starting
  equipment bought with
  the cash held;
- 6 species and 33 alien traits (natural armor, initiative, a skill at 0, psionic and
  anti-psionic, Natural Pilot, Natural Swimmer, Natural Weapon, Cold-Blooded, Amphibious and Great
  Leaper applied); 39 weapons, 75 vehicular turret weapons, 9 armors and 131 pieces of gear (communicators,
  computers and software, drugs, explosives, devices, survival equipment, tools, ammunition,
  weapon accessories) with their numbers, carried in the inventory; 7 robots and drones, made by
  the Robot start as their own sheet (Hull, Structure, damage by location as a vehicle, the
  options: armor, integral systems and weapons, with the price) or carried; 20 vehicles (chassis, Hull, Structure, armor, speeds, Agility, crew, cargo, cost, the
  skill that drives it), carried, their damage noted on the vehicle; 24 spacecraft (vessels and
  small craft: tons, Hull, Structure, armor, jump, thrust, fuel, cargo, hardpoints, crew, cost),
  carried, their space combat damage noted on the ship; 12 ship weapons and missiles, with a
  gunner's attack, a missile's impact, a ship's initiative, the Crew Damage table, battlefield
  repairs, sand, point defense, screens and abstract boarding; vehicle combat: driving (evasive action, ramming, stunts, weaving) and collisions,
  with the Vehicle Design System's longer range bands; the Vehicle Design System itself, as a
  design sheet made by the Vehicle design start (chassis, armor, drives, controls,
  accommodations, the configuration, armor, drive and control options, communications, sensors,
  computer, life support, additional components and anti-missile systems, gun ports, weapons
  mounted on fixed, pintle or ring mounts or in turrets, heavy, light, rotary or coaxial,
  ammunition, missiles and ordnance bays, with missiles, torpedoes and bombs launched; secondary
  drives, jump jets, cargo trailers, refueling stations, research labs, manipulator arms; animal-drawn
  and sailing vehicles; speed, agility, cargo, weapon points and
  price computed, with the 25% price floor); ship design the same way, made by the
  Ship design start (hull or small craft, armor, drives, fuel, bridge, computer, electronics,
  quarters, components, turrets, bays, screens and ammunition, armor options, alternative star
  drives and power plants, software, armories, launch tubes and hangars; performance, crew, cargo
  and price computed); a design carries its own vehicle or ship, which takes the design's damage; speculative trade: 42 trade goods, a supplier or a buyer found, the goods a
  supplier has, a purchase or sale price (Modified Price Table, local brokers), the deal closed
  or refused, the cargo carried with its cost; a starship's business: the freight and passengers
  a port offers, a trip's revenue (freight, passages, mail, low passengers revived), charters,
  the monthly expenses and skipped maintenance; a jump (the plot, a course tape bought, the
  engineer, the Jump Success Roll: accurate, inaccurate or a misjump); a designed vehicle's rounds
  of ammunition counted and reloaded, and its laser guidance; worlds: the current world's profile rolled
  (Universal World Profile, bases, belts and gas giants, travel zone) or entered, with what each
  value means; encounters: space encounters (and debris), social encounters (legal, random,
  patron, rumor), law enforcement, sentencing, influencing attitudes, wilderness encounters, and
  animals, each its own sheet made by the Animal start, with its reaction; star mapping: a
  subsector, quadrant or sector's systems rolled, their trade routes mapped, each system named
  and visited, each subsector named (the Subsector start, or on a character's sheet).

The content is written by `scripts/extensions/ogl-sf-classical/srd-import.mjs` from the SRD's
Markdown: the 24 careers, each with its checks, ranks and rank skills, four skill tables, Cash
and Material Benefits; the Drifter and the Draft's six careers among them.

The sheet `scripts/extensions/ogl-sf-classical/classical.ts` (port 5185) creates and plays its
characters in the browser.

Connections (contacts, allies, enemies, rivals) are free-text lists on the sheet: the SRD has no
rule for them.

Not yet modelled: the alien traits that only describe (an environment, a reaction, a check the
referee calls for), the species' maturity and aging ages; the effects of a robot's system hits; vehicle movement, a jump jet unit's flying speed; ship briefing rooms and the beam laser's price; polity borders and communications routes; the referee's own encounter tables and events.
