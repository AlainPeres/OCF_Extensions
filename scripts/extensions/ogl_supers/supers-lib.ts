// What only the superhero sheet's pages need from the server, as routes of the universal tools'
// server (universal-lib.ts): the pack's items the pages list (effects, extras and flaws,
// advantages, gear, vehicles, headquarters and their features, archetypes) with their names,
// fields and tags (/api/data). Everything else (computing the sheet, running actions, files) is
// the universal server's session calls.

import { loadPack } from '../universal-lib.ts';

export const PACK = 'ogl-supers';

type Any = any;

const local = (id: string) => id.replace(/^[^:]+:/, '');
const TYPES = [
  'effect',
  'template',
  'advantage',
  'gear',
  'vehicle',
  'installation',
  'facility',
  'mecha',
  'archetype',
];

/** The pack's items of the types the pages show, by qualified ID: type, name, fields, tags. */
function sheetData() {
  const L = loadPack(PACK);
  const R: Any = L.ruleset;
  const items: Record<string, Any> = {};
  for (const [id, it] of Object.entries(R.content) as [string, Any][])
    if (TYPES.includes(local(it.type)))
      items[id] = {
        type: local(it.type),
        // A template's name is a pattern ("{base}, Accurate"): the pages show the modifier alone.
        name: String(L.text.content(id)).replace(/^\{base\},\s*/, ''),
        fields: it.fields ?? {},
        tags: (it.tags ?? []).map(local),
        // A template's own state key (a ranked extra or flaw: Accurate, Removable…).
        stateKeys: Object.keys(it.state ?? {}),
        // An effect's own settings (Damage: Strength-based; Enhanced Trait: its trait), for the
        // Play page to edit.
        ...(local(it.type) === 'effect' && it.state ? { stateDefs: it.state } : {}),
      };
  return { pack: PACK, items };
}

let cached: Any;
/** The pages' route: /api/data (the pack's data). */
export const sheetRoutes = (path: string) => {
  if (path === '/api/data') return (cached ??= sheetData());
  return undefined;
};
