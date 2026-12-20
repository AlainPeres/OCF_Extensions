// What only the classical SF sheet's pages need from the server, as routes of the universal
// tools' server (universal-lib.ts): the pack's items the pages list (skills, careers and their
// rank titles, species, alien traits, psionic talents, weapons, armor, gear, trade goods) with their names,
// descriptions and fields, the homeworld's law descriptors, the connection lists and what a
// world's profile values mean (/api/data). Everything else (computing the sheet, running actions,
// files) is the universal server's session calls.

import { loadPack } from '../universal-lib.ts';

export const PACK = 'ogl-sf-classical';

type Any = any;

const local = (id: string) => id.replace(/^[^:]+:/, '');
const TYPES = [
  'skill',
  'career',
  'species',
  'alienTrait',
  'psionicTalent',
  'weapon',
  'armor',
  'gear',
  'robot',
  'vehicle',
  'ship',
  'tradeGood',
];

/** The pack's items of the types the pages show, by qualified ID. */
function sheetData() {
  const L = loadPack(PACK);
  const R: Any = L.ruleset;
  const msg = (key: string) => L.text.message(PACK, key);
  const items: Record<string, Any> = {};
  for (const [id, it] of Object.entries(R.content) as [string, Any][]) {
    const type = local(it.type);
    if (!TYPES.includes(type)) continue;
    items[id] = {
      type,
      name: String(L.text.content(id)),
      description: msg(`${local(id)}.description`) ?? '',
      fields: it.fields ?? {},
      // A career's rank titles (rank0…rank6), '' where it has none.
      ...(type === 'career'
        ? { ranks: [0, 1, 2, 3, 4, 5, 6].map((n) => msg(`${local(id)}.texts.rank${n}`) ?? '') }
        : {}),
    };
  }
  // The homeworld's law descriptors, by value.
  const law = Object.fromEntries(
    (R.fields[`${PACK}:homeworld.law`]?.values ?? []).map((v: string) => [
      v,
      msg(`fields.homeworld.law.values.${v}.name`) ?? v,
    ]),
  );
  // The connection lists (free text), with their names.
  const connections = ['contacts', 'allies', 'enemies', 'rivals'].map((k) => ({
    id: `connections.${k}`,
    label: msg(`fields.connections.${k}.name`) ?? k,
  }));
  // What a world's profile values mean (World Size to Starport Class Services), by field and value.
  const world = [
    'sizeText',
    'atmosphereText',
    'hydrographicsText',
    'populationText',
    'governmentText',
    'lawText',
    'starportText',
  ].map((k) => {
    const id = `${PACK}:world.${k}`;
    return {
      id: `world.${k}`,
      label: msg(`fields.world.${k}.name`) ?? k,
      values: Object.fromEntries(
        (R.fields[id]?.values ?? []).map((v: string) => [
          v,
          msg(`fields.world.${k}.values.${v}.name`) ?? v,
        ]),
      ),
    };
  });
  // An animal's terrain, type, subtype, locomotion, weapons and number appearing, by value.
  const animal = Object.fromEntries(
    ['terrain', 'kind', 'subtype', 'locomotion', 'weapons', 'appearing'].map((k) => [
      k,
      Object.fromEntries(
        (R.fields[`${PACK}:animal.${k}`]?.values ?? []).map((v: string) => [
          v,
          msg(`fields.animal.${k}.values.${v}.name`) ?? v,
        ]),
      ),
    ]),
  );
  return { pack: PACK, items, law, connections, world, animal };
}

let cached: Any;
/** The pages' route: /api/data (the pack's data). */
export const sheetRoutes = (path: string) => {
  if (path === '/api/data') return (cached ??= sheetData());
  return undefined;
};
