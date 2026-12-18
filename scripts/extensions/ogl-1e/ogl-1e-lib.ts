// What only the first edition fantasy sheet's pages need from the server, as routes of the
// universal tools' server (universal-lib.ts): the pack's data the server's view doesn't carry
// (a spell's level on each list, a weapon's, item's or creature's fields, the classes' features
// by level), with their names (/api/data), and one item's description (/api/item). Everything else
// (computing the sheet, running actions, files) is the universal server's session calls.

import { loadPack } from '../universal-lib.ts';

export const PACK = 'ogl-1e';

type Any = any;

const local = (id: string) => id.replace(/^[^:]+:/, '');
const descriptionOf = (id: string) =>
  loadPack(PACK).text.message(PACK, `${local(id)}.description`) ?? '';

/** The pack's items of the types the pages show, by qualified ID: name, fields, tags. */
function sheetData() {
  const L = loadPack(PACK);
  const R: Any = L.ruleset;
  const items: Record<string, Any> = {};
  const TYPES = [
    'spell',
    'weapon',
    'armor',
    'gear',
    'magicItem',
    'class',
    'race',
    'feat',
    'creature',
    'buff',
    'affliction',
    'power',
  ];
  for (const [id, it] of Object.entries(R.content) as [string, Any][])
    if (TYPES.includes(local(it.type)))
      items[id] = {
        type: local(it.type),
        name: L.text.content(id),
        fields: it.fields ?? {},
        tags: it.tags ?? [],
        // A creature: its type's name (Magical beast).
        ...(local(it.type) === 'creature'
          ? { typeName: L.text.content(it.fields?.creatureType ?? '') }
          : {}),
      };
  // Each class's features, by the level its grant names ("self.level >= 3").
  const features: Record<string, Any[]> = {};
  for (const [id, it] of Object.entries(R.content) as [string, Any][]) {
    if (local(it.type) !== 'class') continue;
    features[id] = (it.grants ?? [])
      .map((g: Any) => ({ item: g.item, level: Number(/>=\s*(\d+)/.exec(g.when ?? '')?.[1] ?? 1) }))
      .filter((g: Any) => local(R.content[g.item]?.type ?? '') === 'feature')
      .map((g: Any) => ({ ...g, name: L.text.content(g.item) }));
  }
  // Each domain's, bloodline's and school's granted powers.
  const powers: Record<string, string[]> = {};
  for (const [id, it] of Object.entries(R.content) as [string, Any][])
    if (local(it.type) === 'classOption')
      for (const g of it.grants ?? [])
        if (local(R.content[g.item]?.type ?? '') === 'power') (powers[id] ??= []).push(g.item);
  return { pack: PACK, items, features, powers };
}

let cached: Any;
/** The pages' routes: /api/data (the pack's data), /api/item ({ id }: its description). */
export const sheetRoutes = (path: string, _query: URLSearchParams, body: Any) => {
  if (path === '/api/data') return (cached ??= sheetData());
  if (path === '/api/item')
    return { id: body?.id, description: descriptionOf(String(body?.id ?? '')) };
  return undefined;
};
