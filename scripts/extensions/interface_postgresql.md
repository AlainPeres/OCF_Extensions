# Storing characters in PostgreSQL

A study, not implemented: how to keep the sheets' characters (`sagas-core`, `d100-heroic`,
`lovecraft-jazz-age`, `ogl-1e`, the universal page) in a PostgreSQL database instead of the YAML
files in `examples/characters/extensions/`.

## One schema for every system

An OCF character has the same shape whatever the game; only the keys change from one pack to
another. No table per system is needed.

| Part          | Holds                                                                     |
| ------------- | ------------------------------------------------------------------------- |
| header        | `specVersion`, `id`, `packs` (each pack's ID and version)                 |
| `values`      | the entered values, prefixed by the pack: `sagas-core:chars.str: 11`      |
| `features`    | the pack's items the character has (skills, species…), with their `state` |
| `inventory`   | the objects: the pack's item, `equipped`, the quantity                    |
| copies, state | depending on the pack (the Jazz Age's Bonds, for instance)                |

Only the **entered values** are stored (the rules' `input: true` fields). Computed values (Reflex
Dodge, thresholds, initiative, a derived Breaking Point…) are recomputed by the engine from the
pack. The **catalogue** (the lists of skills and weapons, the bestiary) stays in the pack.

## Recommended schema: the document as JSONB, plus a few columns

```sql
create table characters (
  id            text primary key,          -- sagas-core-jason-darnell
  pack_id       text not null,             -- sagas-core
  pack_version  text not null,             -- 0.1.0
  spec_version  text not null,             -- 0.4.0
  name          text,                      -- a copy of identity.name, for lists
  creating      boolean default false,     -- still being created
  doc           jsonb not null,            -- the whole OCF character
  updated_at    timestamptz default now()
);
create index on characters (pack_id);
create index on characters using gin (doc);
```

- `doc` reads back as is and goes through the validator and the engine with no conversion.
- The columns serve lists and filters (by system, by name).
- The JSONB can still be queried: `doc->'values'->>'sagas-core:chars.str'`.
- The pack version matters: when a pack's version goes up, its `upgrades/` scripts transform the
  document.

Normalized tables (`character_values`, `character_features`, `character_inventory`) are only worth
it for frequent cross-character queries ("every character with skill X"); otherwise they duplicate
what the JSONB already does.

## The list of data: SagaS as an example

It comes from the pack, not written by hand: the `input: true` fields of
`packs/sagas/core/rules/*.yaml`, plus each content type's own state.

- **Identity**: `identity.name`, `species`, `profession`, `description`, `background`,
  `possessions`.
- **Characteristics**: `chars.str`, `agi`, `end`, `dex`, `wit`, `wil`, `pre`, `ins`.
- **Creation**: `creation.points`, `social`, `cco`, `rco`, `spd`, `ini`; `universe.techLevel`.
- **Experience**: `xp.current`, `xp.earned`.
- **Health and conditions**: `injury.physical`, `stun.physical`, `injury.psychical`,
  `stun.psychical`; `state.fainted`, `shaken`, `stabilized`.
- **Combat**: `combat.initiative`, `species.speed`, `protection`, `armor.bullets`,
  `armor.resilient`, `shield.contact`, `shield.missile`.
- **Long tasks**: `long.total`, `target`, `failAt`, `steps`.
- **Features**: each skill with `learning` (and `specialty` for languages…), the species, the
  creature.
- **Inventory**: the pack's item, `equipped`, the quantity.

A small script could generate this list for any pack.

## The state in play (Play)

Everything that changes during play is part of the character: each "Save" in Play stores the
current state (injuries, stun, conditions, XP spent, equipped gear, long tasks; for the other
systems SAN, disorders, adaptation boxes, HP, Resources…).

What is **not** in the character:

- **the roll log**: it lives only in the page. To keep it, a separate table, for instance
  `rolls (character_id, at, action, result jsonb)`;
- **a paused action** (a choice waiting for an answer): in the server's session;
- **the page's settings** (difficulty, modifier, last file opened): in the browser's
  `localStorage`.

An option: save automatically after each action in Play (an `UPDATE` of the document) instead of
waiting for "Save".

## Where the database plugs in

All reading and writing of characters goes through the server in
[`universal-lib.ts`](universal-lib.ts):

| Route             | Today                                                 |
| ----------------- | ----------------------------------------------------- |
| `/api/characters` | lists the YAML files (filtered by pack)               |
| `/api/file`       | reads a character file                                |
| `/api/load`       | loads a file into a session                           |
| `/api/save`       | writes a session's character (`<pack>-<suffix>.yaml`) |
| `/api/save-file`  | writes a character sent by the page                   |

Replacing these reads and writes with a PostgreSQL module (the `pg` package, for instance) that
reads and writes the same document as JSONB is enough: the file name becomes the `id`, and the
sheets see no difference.

## A remote server: computing on the client

With the database on a server that delivers the sheets to clients, the computing should move to
the browser. Today each click of a sheet (a skill step, a roll, a purchase) is a round trip to the
server (`/api/compute`, `/api/act`): unnoticed locally, but on a remote server each action would
pay the network's latency and the load of the other users (a random SagaS character already takes
4 to 5 seconds of server time).

Nothing needs rewriting for that:

- **`@opencharacter/engine` is plain TypeScript**: its only dependency is `semver`, and it makes no
  Node call (files, network); it runs in a browser.
- **The packs already exist compiled**: `pnpm build:packs` writes each pack's `dist/release.json`
  (about 900 KB for `sagas-core`, some 60 KB gzipped; far less for `sagas-psionics` and
  `sagas-supers`).

### What the client carries

| What                                                                                                                | Does                           | Loaded                                |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------- |
| The engine (`computeSheet`, `startAction`, `continueAction`, `applyChanges`)                                        | sheet, rolls, actions, changes | once, cached by the browser           |
| `@opencharacter/text` and the packs' i18n                                                                           | the names and texts shown      | once                                  |
| The character's packs (`release.json` of `sagas-core`, plus `sagas-psionics` or `sagas-supers`), with `loadRuleset` | the rules                      | when a sheet opens, cached by version |
| The sheet's pages (Create, Play)                                                                                    | the interface                  | when a sheet opens                    |

The ruleset is loaded once a session; afterwards everything is computed locally in milliseconds
(sheet, costs, rolls, progression, random character). Only `loadPack`, which reads the packs from
disk on the server, becomes a `fetch` of the `release.json` files in the browser.

### What the server keeps

- **Serving** the pages, the engine and the packs as versioned static files, which the browser
  caches while the version doesn't change.
- **Reading and writing the characters** in PostgreSQL (the document as JSONB, as above): list,
  load, save.
- **Checking on save.** A client can send anything: the server computes the sheet again with the
  same engine and packs, and refuses or flags an invalid document or broken rules (a budget
  overspent…). Only when saving, not at each click.
- **For an online game**, if needed: rolling the rolls that matter on the server, or replaying them
  from a seed it gives, so that they can't be forged. Around a table of trust, the client's rolls
  are enough.

### What it changes in the code

- The pages call the engine directly instead of `/api/compute` and `/api/act`: `computeFor` and
  `actFor` (`universal-lib.ts`) move to a module shared by the client and the server.
- The pages' own data (`/api/data`, `sagas-lib.ts`) can stay on the server as a static file, or be
  drawn from the pack in the browser.
- A bundler (Vite, which the repository already uses for the editor) delivers the engine to the
  browser.

In short, a client needs only a recent browser: it downloads the engine and the packs once (a few
hundred KB compressed), computes everything locally, and calls the server only to list, load and
save characters.
