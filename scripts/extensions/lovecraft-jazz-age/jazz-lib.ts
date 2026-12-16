// What only the Jazz Age sheet's pages need from the server, as routes of the universal tools'
// server (universal-lib.ts): the pack's items the pages list, with their names and fields
// (/api/data: creatures, rituals, tomes, artifacts, weapons, armor, skills, archetypes, cults,
// disorders),
// and one item's description (/api/item). Everything else (computing the sheet, running actions,
// files) is the universal server's session calls.

import { loadPack } from '../universal-lib.ts';

export const PACK = 'lovecraft-jazz-age';

type Any = any;

const local = (id: string) => id.replace(/^[^:]+:/, '');
const descriptionOf = (id: string) =>
  loadPack(PACK).text.message(PACK, `${local(id)}.description`) ?? '';

const TYPES = [
  'creature',
  'ritual',
  'tome',
  'artifact',
  'cult',
  'weapon',
  'armor',
  'skill',
  'archetype',
  'disorder',
  'poison',
  'disease',
];

/** The pack's items of the types the pages show, by qualified ID: type, name, fields. */
function sheetData() {
  const L = loadPack(PACK);
  const R: Any = L.ruleset;
  const items: Record<string, Any> = {};
  for (const [id, it] of Object.entries(R.content) as [string, Any][])
    if (TYPES.includes(local(it.type)))
      items[id] = { type: local(it.type), name: L.text.content(id), fields: it.fields ?? {} };
  // A creature's status, the first line of its description ("Alien Race.").
  for (const [id, it] of Object.entries(items))
    if (it.type === 'creature')
      it.status = (descriptionOf(id).split('\n')[0] ?? '').replace(/\.$/, '');
  return { pack: PACK, items };
}

let cached: Any;
/** The pages' routes: /api/data (the pack's data), /api/item ({ id }: its description). */
export const sheetRoutes = (path: string, _query: URLSearchParams, body: Any) => {
  if (path === '/api/data') return (cached ??= sheetData());
  if (path === '/api/item')
    return { id: body?.id, description: descriptionOf(String(body?.id ?? '')) };
  return undefined;
};
