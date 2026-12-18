// Server of the universal sheet (universal.ts), and of the SagaS and D100 heroic sheets: any pack of
// packs/, in the browser, with nothing of the pack written here. It loads a pack with its dependencies and English text, keeps
// the character and any paused action per session, runs actions with the engine (startAction /
// continueAction) and hands each pause to the page with its text (describeNeed): a choice, an
// allocation (a budget or a list of values). Finished actions' changes for the character are
// applied (applyChanges); their rolls and outcome go back to the page. Forms for actions come
// from describeAction; input fields are set with `set` changes. Characters are listed from
// examples/characters/ (OCF's) and examples/characters/extensions/ (ours); a loaded one is saved
// back where it was, a new one to extensions/.
//
// Each session has a mode, create or play (/api/mode): in create mode, the pack's action groups
// are read as while creating, even once the character is finished, so the actions of play stay
// out of it. A new character starts in create mode, a loaded one in the mode its state calls for.
//
// Pages of a game's own (the SagaS tools) may keep the character themselves: the stateless calls
// (/api/compute, /api/act, /api/file, /api/save-file, /api/yaml-file) take it in each request.
// `serve` also takes a default pack and routes of a game's own (sagas-lib.ts).

import {
  applyChanges,
  computeSheet,
  continueAction,
  describeAction,
  loadRuleset,
  startAction,
} from '../../packages/engine/src/index.ts';
import { buildRelease } from '../../packages/engine/src/index.ts';
import { hiddenCopies, hiddenItems } from './display-lib.ts';
import { readPack } from '../../packages/engine/test/packs.ts';
import {
  createText,
  describeNeed,
  type Messages,
  type Text,
} from '../../packages/text/src/index.ts';
import { parse, stringify } from 'yaml';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { join, sep } from 'node:path';
import { exec, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const root = join(import.meta.dirname, '..', '..');
const packsDir = join(root, 'packs');
const charsDir = join(root, 'examples', 'characters');
const specText = parse(
  readFileSync(join(root, 'packages', 'spec', 'i18n', 'en.yaml'), 'utf8'),
) as Messages;

type Any = any; // engine data is plain JSON; the page only reads it

// ---------------------------------------------------------------------------------------------
// Files git has but the disk doesn't: the packs and example characters a sparse checkout leaves
// out (packs/orc/ on Windows, where its boosts/con.yaml can't exist: CON is a reserved name).
// Their YAML is read from HEAD into memory, never written to disk, so those packs still load.

const fromGit = new Map<string, string>(); // absolute path → text
const git = (args: string[], input?: string) =>
  execFileSync('git', ['-C', root, ...args], { input, maxBuffer: 1 << 30 });
function readFromGit() {
  let paths: string[];
  try {
    paths = git(['ls-tree', '-r', '--name-only', 'HEAD', '--', 'packs', 'examples/characters'])
      .toString('utf8')
      .split('\n')
      .filter(Boolean);
  } catch {
    return; // not a git clone: only the disk counts
  }
  const missingPacks = paths
    .map((p) => /^(packs\/[^/]+\/[^/]+)\/pack\.yaml$/.exec(p)?.[1])
    .filter((d): d is string => !!d && !existsSync(join(root, d)));
  const wanted = paths.filter(
    (p) =>
      p.endsWith('.yaml') &&
      (missingPacks.some((d) => p.startsWith(`${d}/`)) ||
        (/^examples\/characters\/[^/]+\.yaml$/.test(p) && !existsSync(join(root, p)))),
  );
  if (!wanted.length) return;
  // One `git cat-file --batch` for all: each answer is "<sha> blob <size>\n<content>\n".
  const out = git(['cat-file', '--batch'], wanted.map((p) => `HEAD:${p}`).join('\n') + '\n');
  let at = 0;
  for (const p of wanted) {
    const nl = out.indexOf(10, at);
    const header = out.toString('utf8', at, nl);
    at = nl + 1;
    if (header.endsWith(' missing')) continue;
    const size = Number(header.split(' ')[2]);
    fromGit.set(join(root, ...p.split('/')), out.toString('utf8', at, at + size));
    at += size + 1;
  }
}
readFromGit();

const has = (path: string) => fromGit.has(path) || existsSync(path);
const readText = (path: string) => fromGit.get(path) ?? readFileSync(path, 'utf8');
/** The YAML files git holds under a folder the disk doesn't have, in path order. */
const gitYamlUnder = (dir: string) =>
  [...fromGit.keys()].filter((k) => k.startsWith(dir + sep)).toSorted();

// ---------------------------------------------------------------------------------------------
// Packs: every packs/<game>/<pack>/pack.yaml, loaded on demand with its dependencies.

const yamlFiles = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir)
        .toSorted()
        .flatMap((n) =>
          statSync(join(dir, n)).isDirectory()
            ? yamlFiles(join(dir, n))
            : n.endsWith('.yaml')
              ? [join(dir, n)]
              : [],
        )
    : gitYamlUnder(dir);
const readYaml = (file: string): Any => parse(readText(file));

const packDirs = new Map<string, string>();
for (const game of readdirSync(packsDir)) {
  const g = join(packsDir, game);
  if (!statSync(g).isDirectory()) continue;
  for (const pack of readdirSync(g)) {
    const file = join(g, pack, 'pack.yaml');
    if (existsSync(file)) packDirs.set(readYaml(file).id as string, join(g, pack));
  }
}
for (const file of fromGit.keys()) {
  const dir = file.slice(0, -`${sep}pack.yaml`.length);
  if (file.endsWith(`${sep}pack.yaml`) && join(dir, '..', '..') === packsDir)
    packDirs.set(readYaml(file).id as string, dir);
}

/** A pack's release, as readPack builds it: rules and content in path order. */
const readRelease = (dir: string) =>
  existsSync(dir)
    ? readPack(dir)
    : buildRelease({
        manifest: readYaml(join(dir, 'pack.yaml')),
        rules: gitYamlUnder(join(dir, 'rules')).map(readYaml),
        content: gitYamlUnder(join(dir, 'content')).map(readYaml),
      });

/** A pack's English text: i18n/en.yaml and i18n/en/*.yaml, merged. */
const english = (dir: string): Messages =>
  Object.assign(
    {},
    ...[join(dir, 'i18n', 'en.yaml'), ...yamlFiles(join(dir, 'i18n', 'en'))]
      .filter(has)
      .map(readYaml),
  );

export interface Loaded {
  id: string;
  ruleset: Any;
  text: Text;
  releases: Any[];
}
const loadedPacks = new Map<string, Loaded>();

/** The pack and its dependencies, dependencies first. */
export function loadPack(id: string): Loaded {
  const hit = loadedPacks.get(id);
  if (hit) return hit;
  const order: string[] = [];
  const visit = (p: string) => {
    if (order.includes(p)) return;
    const dir = packDirs.get(p);
    if (!dir) throw new Error(`pack ${p} not found under packs/`);
    for (const dep of Object.keys(readYaml(join(dir, 'pack.yaml')).dependencies ?? {})) visit(dep);
    order.push(p);
  };
  visit(id);
  const releases = order.map((p) => readRelease(packDirs.get(p)!));
  const result: Any = loadRuleset(releases);
  if (!result.ok)
    throw new Error(`cannot load ${id}: ${JSON.stringify(result.errors).slice(0, 500)}`);
  const ruleset = result.ruleset;
  const text = createText({
    languages: ['en'],
    packs: { en: Object.fromEntries(order.map((p) => [p, english(packDirs.get(p)!)])) },
    spec: { en: specText },
    contentTypes: ruleset.contentTypes,
    content: ruleset.content,
    display: ruleset.rules?.display,
    enumOrigins: ruleset.enumOrigins,
    optionOrigins: ruleset.optionOrigins,
    familyOrigins: ruleset.familyOrigins,
  });
  const loaded = { id, ruleset, text, releases };
  loadedPacks.set(id, loaded);
  return loaded;
}

/** A pack's English messages, by key (i18n/en.yaml and i18n/en/*.yaml). */
export const packMessages = (id: string): Messages => {
  const dir = packDirs.get(id);
  if (!dir) throw new Error(`pack ${id} not found under packs/`);
  return english(dir);
};

const local = (qid: string) => qid.slice(qid.indexOf(':') + 1);
const packOf = (qid: string) => qid.slice(0, qid.indexOf(':'));

/** A message from the pack that owns a qualified ID, else from any loaded pack. */
function packMessage(L: Loaded, owner: string, key: string): string | undefined {
  return (
    L.text.message(owner, key) ??
    L.releases.map((r) => L.text.message(r.manifest.id, key)).find((m) => m !== undefined)
  );
}

function packList() {
  return [...packDirs.entries()]
    .map(([id, dir]) => {
      // Whether the pack declares creation starts (read without loading the pack).
      const creation = yamlFiles(join(dir, 'rules')).some((f) => /^creation:/m.test(readText(f)));
      return { id, name: (english(dir)['pack.name'] as string | undefined) ?? id, creation };
    })
    .toSorted((a, b) => a.name.localeCompare(b.name));
}

function startsOf(L: Loaded) {
  return (L.ruleset.creation ?? []).map((s: Any) => ({
    id: s.id,
    pack: s.pack,
    random: !!s.random,
    name: L.text.message(s.pack, `creation.${s.id}.name`) ?? s.id,
    description: L.text.message(s.pack, `creation.${s.id}.description`) ?? '',
  }));
}

// ---------------------------------------------------------------------------------------------
// Sessions: the character and the paused action, kept here between the page's calls.

interface Session {
  pack: string;
  character: Any;
  paused?: Any;
  policy?: Any;
  /** The running action, for the outcome's text. */
  action?: { id: string; entry?: string };
  file?: string | undefined;
  /** The page's mode: in create mode, the action groups are read as while creating. */
  mode?: 'create' | 'play';
  /** A preview's session (previewView): its view has no preview of its own. */
  previewing?: boolean;
}
const sessions = new Map<string, Session>();
/** A session's mode: the one the page chose, else the character's state's. */
const modeOf = (S: Session) => S.mode ?? (S.character.creating === true ? 'create' : 'play');
const PAUSE = { choices: 'pause', allocations: 'pause' }; // dice are rolled by the engine

function newCharacter(L: Loaded, id: string) {
  return {
    specVersion: L.releases[0].manifest.specVersion,
    id,
    packs: L.releases.map((r) => ({ id: r.manifest.id, version: r.manifest.version })),
    creating: true,
  };
}

/** A value as text: a content item's ID by its name, a list item by item, a roll by its notation. */
const show = (v: unknown, L?: Loaded): string => {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) return v.map((x) => show(x, L)).join(', ');
  if (typeof v === 'string' && L?.ruleset.content?.[v]) return L.text.content(v);
  if (typeof v === 'object') return (v as Any).text ?? (v as Any).notation ?? JSON.stringify(v);
  return String(v);
};
const errorText = (L: Loaded, errors: Any[]) =>
  errors.map((e: Any) => L.text.error(e) || e.code).join('; ');
const allCopies = (character: Any): Any[] => [
  ...(character.features ?? []),
  ...(character.inventory ?? []),
];

/** A copy's name: its item's (or nameFrom's), with its text state (a specialty…) when it has one. */
function copyName(L: Loaded, sheet: Any, c: Any) {
  const name = sheet?.copyNames?.[c.id] || L.text.copy({ item: c.item, templates: c.templates });
  const extra = Object.values(c.state ?? {}).find(
    (v) => typeof v === 'string' && v !== '' && v !== name,
  );
  return extra ? `${name} (${extra})` : name;
}

/** An action as the sheet lists it, named; an item's action carries its copy's name. */
function actionLabel(L: Loaded, character: Any, sheet: Any, a: { id: string; entry?: string }) {
  const name = L.text.action(a.id);
  const c = a.entry ? allCopies(character).find((x) => x.id === a.entry) : undefined;
  return c ? `${copyName(L, sheet, c)}: ${name}` : name;
}

/** What the page shows of the character: fields by display group, copies, issues, actions. */
function view(sid: string, extra: Record<string, unknown> = {}) {
  const S = sessions.get(sid)!;
  const L = loadPack(S.pack);
  const R = L.ruleset;
  const t = L.text;
  const sheet: Any = computeSheet(R, S.character);
  const values = sheet.values ?? {};
  const fieldRow = (id: string) => {
    const def = R.fields[id] ?? {};
    const v = values[id]?.value;
    return {
      id,
      label: t.field(id),
      value:
        def.type === 'enum' && typeof v === 'string'
          ? t.fieldValue(id, v)
          : def.type === 'set' && Array.isArray(v)
            ? v.map((m) => t.setMember(String(m), packOf(id))).join(', ')
            : show(v, L),
    };
  };
  // Field groups from the display hints; without them, every shown field in ruleset order.
  const fieldGroups = (sheet.groups ?? []).filter(
    (g: Any) => g.shown !== false && g.fields?.length,
  );
  const groups = fieldGroups.length
    ? fieldGroups.map((g: Any) => ({
        label:
          L.releases.map((r) => t.message(r.manifest.id, `groups.${g.id}.label`)).find(Boolean) ??
          g.id,
        fields: g.fields.map(fieldRow),
      }))
    : [
        {
          label: 'Fields',
          fields: Object.keys(values)
            .filter((id) => values[id]?.shown !== false && R.fields[id])
            .map(fieldRow),
        },
      ];
  // Copies the pack's display hints hide (SagaS: a skill above the universe's technological
  // level, never raised).
  const hiddenByPack = hiddenCopies(sheet);
  const copy = (c: Any, where: string) => {
    const type = R.content[c.item]?.type;
    const ct: Any = type ? R.contentTypes?.[type] : undefined;
    // A numeric state's initial value: a number, or one of the item's fields (`item.base`).
    const initial = (d: Any): number | undefined => {
      if (typeof d === 'number') return d;
      const m = typeof d === 'string' ? /^item\.(\w+)$/.exec(d) : null;
      if (!m) return undefined;
      const v = R.content[c.item]?.fields?.[m[1]!] ?? ct?.fields?.[m[1]!]?.default;
      return typeof v === 'number' ? v : undefined;
    };
    // Changed: a numeric state away from its initial value (points spent on a skill, uses…).
    const changed = Object.entries(ct?.state ?? {}).some(([k, d]: Any) => {
      if (!['integer', 'decimal'].includes(d.type) || c.state?.[k] === undefined) return false;
      const i = initial(d.default);
      return i !== undefined && Number(c.state[k]) !== i;
    });
    // The first number the sheet computes for the copy (a skill's total…), for "> 0".
    const score = Object.values(sheet.copies?.[c.id] ?? {}).find((v) => typeof v === 'number');
    return {
      id: c.id,
      item: c.item,
      where,
      type: type ? t.type(type) : '',
      typeId: type ?? '',
      hidden: hiddenByPack.has(c.id),
      changed,
      score,
      // With its text state, a specialty for instance: "Foreign languages (German)".
      label: copyName(L, sheet, c),
      equipped: !!c.equipped,
      quantity: c.quantity,
      state: Object.entries(c.state ?? {}).map(([k, v]) => ({
        label: t.state(c.item, k, type),
        value: show(v, L),
      })),
      computed: Object.entries(sheet.copies?.[c.id] ?? {}).map(([k, v]) => ({
        key: k,
        value: show(v, L),
      })),
    };
  };
  // The file's copies, then the standard copies not saved yet (every character holds them: a
  // SagaS skill at its initial level, an unarmed attack…), each in its list: `inventory` for a
  // carried type, `features` otherwise.
  const listOf = (item: string) =>
    R.contentTypes?.[R.content[item]?.type]?.carried ? 'inventory' : 'features';
  const copies = [
    ...(S.character.features ?? []).map((c: Any) => copy(c, 'features')),
    ...(S.character.inventory ?? []).map((c: Any) => copy(c, 'inventory')),
    ...(sheet.standardCopies ?? [])
      .filter((s: Any) => !s.saved)
      .map((s: Any) => copy({ id: s.entry, item: s.item }, listOf(s.item))),
  ];
  // The pack's action groups (display hints, `kind: actions`): each listed action's group, the
  // first shown group holding it, by its label; `actionGroups` keeps their order.
  const groupLabel = (id: string) =>
    L.releases.map((r) => t.message(r.manifest.id, `groups.${id}.label`)).find(Boolean) ?? id;
  const actionKey = (a: Any) => [a.action, a.entry ?? '', a.source ?? ''].join('|');
  const groupOfAction = new Map<string, string>();
  const actionGroups: string[] = [];
  // Held by a group the hints hide now (SagaS: the actions of play while creating), by no shown one.
  const inHiddenGroup = new Set<string>();
  // In create mode, the groups as a character being created sees them: the actions of play stay
  // hidden once the character is finished too.
  const asCreated = modeOf(S) === 'create' && S.character.creating !== true;
  const groupSheet: Any = asCreated ? computeSheet(R, { ...S.character, creating: true }) : sheet;
  for (const g of groupSheet.groups ?? [])
    if (Array.isArray(g.actions) && g.shown === false)
      for (const i of g.actions)
        if (groupSheet.actions?.[i]) inHiddenGroup.add(actionKey(groupSheet.actions[i]));
  // An action a character being created doesn't have at all (SagaS: advancement) is hidden too.
  const whileCreating = new Set((groupSheet.actions ?? []).map(actionKey));
  for (const g of groupSheet.groups ?? []) {
    if (!Array.isArray(g.actions) || g.shown === false) continue;
    const label = groupLabel(g.id);
    for (const i of g.actions) {
      const a = groupSheet.actions?.[i];
      if (!a || groupOfAction.has(actionKey(a))) continue;
      groupOfAction.set(actionKey(a), label);
      if (!actionGroups.includes(label)) actionGroups.push(label);
    }
  }
  // The actions available now, the rules' and the items' (`entry`, the copy).
  // `start`: run from a creation start; `forCreation`: tagged `creation` (local or qualified).
  const actions = (sheet.actions ?? [])
    .filter((a: Any) => a.listed !== false)
    .map((a: Any) => {
      const ref = {
        id: a.action,
        ...(a.entry ? { entry: a.entry } : {}),
        ...(a.source ? { source: a.source } : {}),
      };
      const d: Any = describeAction(R, S.character, ref as Any);
      const tags: string[] = d.action?.tags ?? [];
      return {
        ...ref,
        label: actionLabel(L, S.character, sheet, ref),
        name: t.action(a.action),
        start: !a.entry && (R.creation ?? []).some((s: Any) => s.action === a.action),
        group: groupOfAction.get(actionKey(a)),
        hiddenByPack:
          !groupOfAction.has(actionKey(a)) &&
          (inHiddenGroup.has(actionKey(a)) || (asCreated && !whileCreating.has(actionKey(a)))),
        forCreation: tags.some((x) => x === 'creation' || x.endsWith(':creation')),
      };
    });
  // Input fields the sheet shows: a `hidden` one (an in-between helper, such as a skill's
  // advancement credit) is never shown, not even when editing; nor one its showWhen hides.
  const inputs = Object.entries(R.fields)
    .filter(
      ([id, d]: Any) =>
        d.input &&
        ['string', 'integer', 'boolean', 'enum', 'decimal'].includes(d.type) &&
        values[id]?.shown !== false,
    )
    .map(([id, d]: Any) => ({
      id,
      label: t.field(id),
      type: d.type,
      value: S.character.values?.[id] ?? d.default ?? '',
      values:
        d.type === 'enum'
          ? (d.values ?? []).map((v: string) => ({ id: v, label: t.fieldValue(id, v) }))
          : undefined,
      min: typeof d.min === 'number' ? d.min : undefined,
      max: typeof d.max === 'number' ? d.max : undefined,
    }));
  // What the rules offer now: an action to run (with `followUp`), or changes to apply.
  const offers = (sheet.offers ?? []).map((o: Any) => ({
    id: o.id,
    kind: o.kind,
    required: !!o.required,
    action: o.action,
    params: o.params,
    changes: o.changes,
    forOther: !!o.character || (o.to && o.to !== 'self'),
    label: o.action
      ? actionLabel(L, S.character, sheet, o.action)
      : (t.message(packOf(o.followUp ?? ''), `followUps.${local(o.followUp ?? '')}.name`) ??
        o.followUp ??
        o.id),
  }));
  return {
    sid,
    pack: S.pack,
    file: S.file,
    // A new character's file is <pack>-<suffix>.yaml: the suffix suggested, from its name.
    suffix: fileSuffix(
      Object.entries(S.character.values ?? {}).find(([k]) => /(^|:)identity\.name$/.test(k))?.[1],
    ),
    character: S.character,
    creating: !!S.character.creating,
    mode: modeOf(S),
    groups,
    // Every computed value by field ID, for what the groups don't show (a condition's flag).
    values: Object.fromEntries(Object.entries(values).map(([k, x]: Any) => [k, x?.value])),
    copies,
    // The pack's content types with items, for the "Not held" list (/api/catalog).
    contentTypes: Object.keys(R.contentTypes ?? {})
      .map((id) => ({
        id,
        label: t.type(id),
        list: R.contentTypes[id].carried ? 'inventory' : 'features',
        count: Object.values(R.content).filter((i: Any) => i.type === id).length,
      }))
      .filter((x) => x.count > 0),
    // Content applied to the character (a spell on them), with its state (a magnitude).
    applied: (S.character.applied ?? []).map((a: Any) => ({
      id: a.id,
      source: a.source,
      label: R.content[a.source] ? t.content(a.source) : a.source,
      state: a.state ?? {},
    })),
    issues: (sheet.issues ?? []).map((i: Any) => t.issue(i)),
    pending: (sheet.pending ?? []).length,
    actions,
    actionGroups,
    situational: (sheet.situational ?? []).map((id: string) => ({ id, label: t.situational(id) })),
    offers,
    inputs,
    starts: startsOf(L),
    paused: S.paused ? pauseView(L, S) : undefined,
    preview: S.paused && !S.previewing ? previewView(sid) : undefined,
    ...extra,
  };
}

/**
 * While an action is paused, the character as it would be: the answers given so far (and the
 * dice rolled), the rest as recommended, its changes applied to a copy. A paused action
 * proposes nothing until it finishes, so a page shows the choices made at once this way
 * (`preview`: the groups, values, copies and issues of that character). None when it can't
 * finish so.
 */
function previewView(sid: string) {
  const S = sessions.get(sid)!;
  const L = loadPack(S.pack);
  const needs = S.paused?.needs;
  if (!needs) return undefined;
  const answer =
    needs.kind === 'choice'
      ? { option: needs.recommended ?? needs.options?.[0] }
      : needs.kind === 'allocate'
        ? { amounts: needs.allocate?.recommended ?? {} }
        : undefined;
  if (!answer || (needs.kind === 'choice' && !answer.option)) return undefined;
  try {
    const done: Any = continueAction(L.ruleset, S.paused, answer as Any, {});
    if (done.status !== 'finished') return undefined;
    const mine = (done.proposedChanges ?? [])
      .filter((p: Any) => p.to === 'self' && !p.character)
      .map((p: Any) => p.change);
    const applied: Any = applyChanges(L.ruleset, S.character, mine);
    if (!applied.ok) return undefined;
    // The same view, of a session holding that character (and no pause).
    const tmp = randomUUID();
    sessions.set(tmp, { ...S, character: applied.character, paused: undefined, previewing: true });
    try {
      const v: Any = view(tmp);
      return {
        character: v.character,
        groups: v.groups,
        values: v.values,
        copies: v.copies,
        issues: v.issues,
      };
    } finally {
      sessions.delete(tmp);
    }
  } catch {
    return undefined;
  }
}

/** A pause as the page shows it: the step's title, the options or fields with their labels. */
/**
 * The tags of the step a pause is on (its path's last step, in the action that defines it): a
 * pause on a step tagged `identity` (or `<x>.identity`) shows the character's identity fields.
 */
function stepTags(L: Loaded, needs: Any): string[] {
  const id = String(needs.step ?? '')
    .split('/')
    .pop()
    ?.replace(/\[\d+\]$/, '');
  // A rules action by its qualified ID, or an item's (`<item>#<action>`).
  const [owner = '', own] = String(needs.action ?? '').split('#');
  const R: Any = L.ruleset;
  const action: Any = own
    ? (R.content?.[owner]?.actions ?? []).find((a: Any) => a.id === own)
    : R.rules?.actions?.[owner];
  const find = (steps: Any[] | undefined): Any => {
    for (const s of steps ?? []) {
      if (s.id === id) return s;
      const inner = find(s.steps) ?? (s.cases ?? []).map((c: Any) => find(c.steps)).find(Boolean);
      if (inner) return inner;
    }
    return undefined;
  };
  return (find(action?.steps)?.tags ?? []).filter((x: unknown) => typeof x === 'string');
}

function pauseView(L: Loaded, S: Session) {
  const needs = S.paused.needs;
  const described: Any = describeNeed(L.ruleset, L.text, needs, { character: S.character });
  const copies = allCopies(S.character);
  // A copy the running action has just added isn't on the character yet: its generated instance
  // ID is the item's local ID with dashes and a number (skills-handcrafts-1 for skills.handcrafts).
  const copyLabel = (id: string) => {
    const c = copies.find((x: Any) => x.id === id);
    if (c) return copyName(L, undefined, c);
    const stem = id.replace(/-\d+$/, '');
    const item = Object.keys(L.ruleset.content).find((q) => local(q).replace(/\./g, '-') === stem);
    return item ? `${L.text.content(item)} (new)` : id;
  };
  // A copy of the character is named as on the sheet, with its specialty ("Foreign languages
  // (German)"): the engine's label is the item's name alone, the same for every copy.
  const label = (id: string) => {
    const c = copies.find((x: Any) => x.id === id);
    if (c) return copyName(L, undefined, c);
    const l = described.options?.find((o: Any) => o.id === id)?.label;
    return l === undefined || l === id ? copyLabel(id) : l;
  };
  return {
    action: L.text.action(needs.action),
    step: needs.step,
    kind: needs.kind,
    title: described.title,
    options: (needs.options ?? []).map((id: string) => ({ id, label: label(id) })),
    recommended: needs.recommended,
    allocate: needs.allocate
      ? {
          ...needs.allocate,
          fields: needs.allocate.fields.map((f: Any) => ({
            ...f,
            label: described.fields?.find((x: Any) => x.id === f.id)?.label ?? L.text.field(f.id),
          })),
        }
      : undefined,
    dice: described.dice,
    identity: stepTags(L, needs).some((x) => x === 'identity' || x.endsWith('.identity')),
    unsupported: !['choice', 'allocate', 'dice'].includes(needs.kind),
  };
}

/** A text, or the fallback when the text helper has none (or throws). */
const named = (f: () => string, fallback: string) => {
  try {
    return f() || fallback;
  } catch {
    return fallback;
  }
};

/** The rolls of a finished action's log: the step's name, the dice and faces, total and band. */
function rollsOf(L: Loaded, log: Any[]) {
  return (log ?? [])
    .filter((e: Any) => e.kind === 'dice' && e.items)
    .map((e: Any) => ({
      label: named(() => L.text.stepName({ action: e.action, step: e.step }), e.step),
      roll: named(() => L.text.roll(e.items), ''),
      faces: e.faces,
      total: e.total,
      band: e.band ? named(() => L.text.band(e.bandSet, e.band), e.band) : undefined,
      draw: !!e.draw,
    }));
}

/** A finished, paused or failed action: apply the changes for the character, or keep the pause. */
function settle(sid: string, result: Any) {
  const S = sessions.get(sid)!;
  const L = loadPack(S.pack);
  if (result.ok === false) {
    S.paused = undefined;
    return view(sid, { error: errorText(L, result.errors) });
  }
  if (result.status === 'paused') {
    S.paused = result;
    return view(sid);
  }
  S.paused = undefined;
  const proposed: Any[] = result.proposedChanges ?? [];
  const mine = proposed.filter((p) => p.to === 'self' && !p.character).map((p) => p.change);
  // Changes for a target, a role or a link belong to other characters: listed, not applied.
  const others = proposed
    .filter((p) => !(p.to === 'self' && !p.character))
    .map((p) => ({ to: typeof p.to === 'string' ? p.to : JSON.stringify(p.to), change: p.change }));
  const before = computeSheet(L.ruleset, S.character) as Any;
  if (mine.length) {
    const applied: Any = applyChanges(L.ruleset, S.character, mine);
    if (!applied.ok) return view(sid, { error: errorText(L, applied.errors) });
    S.character = applied.character;
  }
  const after = computeSheet(L.ruleset, S.character) as Any;
  // What the changes did to the character's fields, as the page shows them.
  const changed = Object.keys(after.values ?? {})
    .filter(
      (id) =>
        L.ruleset.fields[id] &&
        show(before.values?.[id]?.value, L) !== show(after.values[id].value, L),
    )
    .map((id) => ({
      label: L.text.field(id),
      from: show(before.values?.[id]?.value, L),
      to: show(after.values[id].value, L),
    }));
  const action = S.action ?? { id: '' };
  const res = result.outcome?.result;
  const resultText = res
    ? (packMessage(L, packOf(action.id), `actions.${local(action.id)}.results.${res}.name`) ?? res)
    : '';
  const outcome = {
    action: actionLabel(L, S.character, after, action),
    result: resultText,
    data: Object.entries(result.outcome?.data ?? {}).map(([k, v]) => ({
      key: k,
      value: show(v, L),
    })),
    rolls: rollsOf(L, result.log),
    changed,
    others,
  };
  return view(sid, { outcome, message: `${outcome.action}: ${resultText || 'done'}` });
}

/** describeAction, with labels for the parameters, their values and the IDs they take. */
function describe(
  L: Loaded,
  character: Any,
  action: { id: string; entry?: string; source?: string },
) {
  const d: Any = describeAction(L.ruleset, character, action as Any);
  if (!d.action) return { error: errorText(L, d.errors ?? []) };
  const a = d.action;
  const nameOf = (id: string) =>
    L.ruleset.content[id]
      ? L.text.content(id)
      : L.ruleset.fields[id]
        ? L.text.field(id)
        : L.text.tag(id);
  return {
    ...action,
    label: actionLabel(L, character, computeSheet(L.ruleset, character), action),
    params: (a.params ?? [])
      .filter((p: Any) => !p.fixed && !p.derived)
      .map((p: Any) => ({
        ...p,
        label: p.addedBy ? L.text.addedParam(p.addedBy, p.name) : L.text.param(a.definedBy, p.name),
        values: p.values?.map((v: string) => ({
          id: v,
          label: L.text.paramValue(a.definedBy, p.name, v),
        })),
        options: p.options?.map((id: string) => ({ id, label: nameOf(id) })),
      })),
  };
}

// ---------------------------------------------------------------------------------------------
// Stateless calls: the page keeps the character and sends it with each request.

/** The character's pack: the one asked for, else its last one. */
const packFor = (character: Any, pack?: string): string => {
  const ids: string[] = (character?.packs ?? []).map((x: Any) => x.id);
  const id = pack && (ids.includes(pack) || !ids.length) ? pack : ids.at(-1);
  if (!id) throw new Error('the character names no pack');
  return id;
};
/**
 * The ruleset a character is computed with: its last pack, which loads the packs it depends on (an
 * add-on such as sagas-psionics after sagas-core), else the pack given. The values keep the
 * prefix of every pack but packFor's.
 */
const rulesetFor = (character: Any, pack?: string): string =>
  (character?.packs ?? []).at(-1)?.id ?? packFor(character, pack);

/**
 * The sheet as a page of a game's own uses it: values without the pack's prefix, the copies'
 * computed values, the issues, and what the pack's display hints hide: copies, and the pack's
 * items not held that would be hidden once held (gear above a level, a skill to learn…).
 */
export function computeFor(character: Any, pack?: string) {
  const id = packFor(character, pack);
  const L = loadPack(rulesetFor(character, pack));
  const s: Any = computeSheet(L.ruleset, character);
  const values: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(s.values ?? {}) as Any)
    values[k.startsWith(`${id}:`) ? k.slice(id.length + 1) : k] = v?.value;
  const held = new Set(allCopies(character).map((c: Any) => c.item));
  const standard = new Set((s.standardCopies ?? []).map((x: Any) => x.item));
  const candidates = Object.keys(L.ruleset.content).filter((q) => !held.has(q) && !standard.has(q));
  return {
    values,
    copies: s.copies,
    issues: [...(s.errors ?? []), ...(s.issues ?? [])],
    hidden: [...hiddenCopies(s)],
    hiddenItems: [...hiddenItems(L.ruleset, character, s, candidates)],
  };
}

/**
 * A character file with its standard copies under their fixed IDs (the qualified item ID with
 * hyphens: sagas-core-skills-dodge): older files named them freely ("dodge").
 */
export function adoptStandardIds(character: Any, pack?: string) {
  const L = loadPack(rulesetFor(character, pack));
  const s: Any = computeSheet(L.ruleset, character);
  const entryOf = new Map((s.standardCopies ?? []).map((x: Any) => [x.item, x.entry]));
  for (const c of character.features ?? []) {
    const e = entryOf.get(c.item);
    if (e && c.id !== e && !(character.features ?? []).some((o: Any) => o !== c && o.id === e))
      c.id = e;
  }
  return character;
}

/**
 * Runs one action on the character the page sends; the changes it proposes for the character are
 * applied. With `answers` (the page's picks), the choices pause and take them in turn; a pause
 * left over that can end with "#done" (a repeated step) ends there. The rolls come back with
 * their dice, band and degree.
 */
export function actFor(character: Any, input: Any, pack?: string) {
  const L = loadPack(rulesetFor(character, pack));
  const run = input.answers?.length ? { ...input, policy: { choices: 'pause' } } : input;
  let r: Any = startAction(L.ruleset, character, run);
  for (let n = 0; r.status === 'paused' && n < 100; n++) {
    const options = (r.needs?.options ?? []).map((o: Any) => (typeof o === 'string' ? o : o.id));
    if (!options.includes('#done')) break;
    r = continueAction(L.ruleset, r, { option: '#done' } as Any, run.policy);
  }
  if (r.status !== 'finished')
    return { result: { status: r.status, errors: r.errors, needs: r.needs }, character };
  const rolls = (r.log ?? [])
    .filter((l: Any) => l.kind === 'dice')
    .map((l: Any) => ({
      step: l.step,
      total: l.total,
      band: l.band,
      degree: l.bandValue,
      score: l.summary?.flags?.score,
      modifier: l.summary?.flags?.modifier,
      parts: (l.items ?? []).map((i: Any) =>
        i.kind === 'dice'
          ? { dice: (i.faces ?? []).map((x: Any) => ({ v: x.value, x: !!x.exploded })) }
          : { flat: i.value },
      ),
    }));
  let next = character;
  const changes = (r.proposedChanges ?? [])
    .filter((c: Any) => c.to === 'self')
    .map((c: Any) => c.change);
  let applyErrors: unknown;
  if (changes.length) {
    const applied: Any = applyChanges(L.ruleset, character, changes);
    if (applied.ok && applied.character) next = applied.character;
    else applyErrors = applied.errors;
  }
  return {
    result: { status: r.status, outcome: r.outcome, rolls, changes, applyErrors },
    character: next,
  };
}

/** Options of `serve`: a default pack, and a game's own routes (null: not theirs). */
export interface ServeOptions {
  pack?: string;
  /** Other pages, by path (`/create`), as files of scripts/extensions/: a game's sheet's modes. */
  pages?: Record<string, string>;
  routes?: (path: string, query: URLSearchParams, body: Any) => unknown;
}

// ---------------------------------------------------------------------------------------------
// HTTP

const send = (
  res: ServerResponse,
  status: number,
  body: unknown,
  type = 'application/json; charset=utf-8',
) => {
  res.writeHead(status, { 'content-type': type });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};
const body = (req: IncomingMessage): Promise<Any> =>
  new Promise((ok, fail) => {
    let s = '';
    req.on('data', (c) => (s += c));
    req.on('end', () => {
      try {
        ok(s ? JSON.parse(s) : {});
      } catch (e) {
        fail(e);
      }
    });
  });
const session = (sid: string) => {
  const S = sessions.get(sid);
  if (!S) throw new Error('unknown session: start or load a character again');
  return S;
};
const safeName = (s: string) => s.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '');
/** A file name's suffix from free text: lower case, accents dropped, words joined by dashes. */
export const fileSuffix = (s: unknown) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// Character files are named relative to examples/characters/: `name.yaml` (OCF's examples) or
// `extensions/name.yaml` (ours). Nothing else gets through, so no path leaves those two folders.
const EXT = 'extensions';
const charFile = (s: string) => {
  const m = /^extensions[/\\](.+)$/.exec(String(s ?? ''));
  return m ? `${EXT}/${safeName(m[1] ?? '')}` : safeName(String(s ?? ''));
};
const charPath = (file: string) => join(charsDir, ...file.split('/'));
// A folder's characters, with those git has there but the disk doesn't (the ORC examples).
const yamlIn = (dir: string, prefix = '') =>
  [
    ...new Set([
      ...(existsSync(dir) ? readdirSync(dir) : []),
      ...gitYamlUnder(dir)
        .map((k) => k.slice(dir.length + 1))
        .filter((f) => !f.includes(sep)),
    ]),
  ]
    .filter((f) => f.endsWith('.yaml'))
    .toSorted()
    .map((f) => prefix + f);

/** Serves `page` (next to this file) and the API on 127.0.0.1; `--port` and `--no-open` from argv. */
export function serve(
  title: string,
  page: string,
  defaultPort: number,
  options: ServeOptions = {},
) {
  const argv = process.argv.slice(2);
  const port = Number(argv[argv.indexOf('--port') + 1]) || defaultPort;
  const pagePath = join(import.meta.dirname, page);

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const p = url.pathname;
      if (p === '/' || p === '/index.html')
        return send(res, 200, readFileSync(pagePath, 'utf8'), 'text/html; charset=utf-8');
      if (options.pages?.[p])
        return send(
          res,
          200,
          readFileSync(join(import.meta.dirname, options.pages[p]), 'utf8'),
          'text/html; charset=utf-8',
        );
      if (p === '/api/packs') return send(res, 200, packList());
      if (p === '/api/characters') {
        const pack = url.searchParams.get('pack');
        const list = [...yamlIn(charsDir), ...yamlIn(join(charsDir, EXT), `${EXT}/`)].filter(
          (f) => {
            try {
              return !pack || (readYaml(charPath(f)).packs ?? []).some((x: Any) => x.id === pack);
            } catch {
              return false;
            }
          },
        );
        return send(res, 200, list);
      }
      if (p === '/api/file') {
        // A character file, its standard copies under their fixed IDs.
        const file = charFile(url.searchParams.get('file') ?? '');
        return send(res, 200, adoptStandardIds(readYaml(charPath(file)), options.pack));
      }
      if (req.method !== 'POST') {
        const own = options.routes?.(p, url.searchParams, undefined);
        if (own !== undefined && own !== null) return send(res, 200, own);
        return send(res, 404, { error: 'not found' });
      }
      const b = await body(req);

      // Stateless calls: the character comes with the request.
      if (p === '/api/compute')
        return send(res, 200, computeFor(b.character, b.pack ?? options.pack));
      if (p === '/api/act') {
        const out = actFor(b.character, b.input ?? {}, b.pack ?? options.pack);
        return send(res, 200, { ...out, sheet: computeFor(out.character, b.pack ?? options.pack) });
      }
      if (p === '/api/yaml-file')
        return send(res, 200, stringify(b.character), 'text/yaml; charset=utf-8');
      if (p === '/api/save-file') {
        // To extensions/: the file given, else <id>.yaml; an existing one only with `overwrite`.
        const id = safeName(String(b.character?.id ?? ''));
        if (!id) return send(res, 400, { error: 'the character has no ID' });
        let file = charFile(b.file || `${EXT}/${id}.yaml`).replace(/(\.yaml)?$/, '.yaml');
        if (!file.startsWith(`${EXT}/`)) file = `${EXT}/${file}`;
        const path = charPath(file);
        if (existsSync(path) && !b.overwrite) return send(res, 409, { error: 'exists', file });
        mkdirSync(join(charsDir, EXT), { recursive: true });
        writeFileSync(path, stringify(b.character));
        return send(res, 200, { file: `examples/characters/${file}` });
      }
      {
        const own = options.routes?.(p, url.searchParams, b);
        if (own !== undefined && own !== null) return send(res, 200, own);
      }

      if (p === '/api/new') {
        const L = loadPack(b.pack);
        const sid = randomUUID();
        sessions.set(sid, {
          pack: b.pack,
          character: newCharacter(L, safeName(b.id || `${b.pack}-${Date.now().toString(36)}`)),
          mode: 'create',
        });
        return send(res, 200, view(sid));
      }
      if (p === '/api/load') {
        const file = charFile(b.file);
        const character = readYaml(charPath(file));
        // The pack asked for if the character uses it, else the character's last pack.
        const ids: string[] = (character.packs ?? []).map((x: Any) => x.id);
        const pack = b.pack && ids.includes(b.pack) ? b.pack : ids.at(-1);
        if (!pack) throw new Error(`${file} names no pack`);
        loadPack(pack);
        const sid = randomUUID();
        // One read from git (not on disk) is saved as a new file, so to extensions/.
        sessions.set(sid, {
          pack,
          character,
          file: fromGit.has(charPath(file)) ? undefined : file,
        });
        return send(res, 200, view(sid));
      }
      if (p === '/api/view') return send(res, 200, view((session(b.sid), b.sid)));
      if (p === '/api/mode') {
        // The page's mode: create or play.
        if (b.mode !== 'create' && b.mode !== 'play')
          return send(res, 400, { error: `unknown mode ${b.mode}` });
        session(b.sid).mode = b.mode;
        return send(res, 200, view(b.sid));
      }
      if (p === '/api/catalog') {
        // The pack's items of one content type the character holds no copy of, by name, with
        // their fields as text (a skill's characteristic, initial level, technological level…).
        const S = session(b.sid);
        const L = loadPack(S.pack);
        // Held: the file's copies and the standard ones, saved or not.
        const base: Any = computeSheet(L.ruleset, S.character);
        const held = new Set([
          ...allCopies(S.character).map((c: Any) => c.item),
          ...(base.standardCopies ?? []).map((s: Any) => s.item),
        ]);
        const ids = Object.keys(L.ruleset.content).filter(
          (id) => L.ruleset.content[id]!.type === b.type && !held.has(id),
        );
        // What the pack's display hints would hide once held (SagaS: gear above the universe's
        // technological level).
        const hiddenIds = hiddenItems(L.ruleset, S.character, base, ids);
        const items = ids
          .map((id) => [id, L.ruleset.content[id]] as [string, Any])
          .map(([id, i]: Any) => ({
            id,
            hidden: hiddenIds.has(id),
            label: L.text.content(id),
            fields: Object.entries(i.fields ?? {})
              .filter(([, v]) => v !== false && v !== '' && v !== null && typeof v !== 'object')
              .map(
                ([k, v]) =>
                  `${L.text.typeField(b.type, k)}: ${typeof v === 'string' && L.ruleset.fields[v] ? L.text.field(v) : show(v, L)}`,
              ),
          }))
          .toSorted((a, z) => a.label.localeCompare(z.label));
        return send(res, 200, { type: b.type, items });
      }

      if (p === '/api/start') {
        // A creation start: its action and params; a random start runs on its own.
        const S = session(b.sid);
        const L = loadPack(S.pack);
        const start = (L.ruleset.creation ?? []).find(
          (s: Any) => s.id === b.start && (!b.startPack || s.pack === b.startPack),
        );
        if (!start) return send(res, 400, { error: `no creation start ${b.start}` });
        S.action = { id: start.action };
        S.policy = start.random ? {} : PAUSE;
        return send(
          res,
          200,
          settle(
            b.sid,
            startAction(L.ruleset, S.character, {
              action: { id: start.action },
              params: start.params ?? {},
              policy: S.policy,
            } as Any),
          ),
        );
      }
      if (p === '/api/describe') {
        const S = session(b.sid);
        return send(
          res,
          200,
          describe(loadPack(S.pack), S.character, {
            id: b.action,
            ...(b.entry ? { entry: b.entry } : {}),
            ...(b.source ? { source: b.source } : {}),
          }),
        );
      }
      if (p === '/api/run') {
        // An action: the rules' or an item's (`entry`), an offer's (`followUp`), with params and
        // situational choices; `auto` takes every recommendation.
        const S = session(b.sid);
        const L = loadPack(S.pack);
        const ref = {
          id: b.action,
          ...(b.entry ? { entry: b.entry } : {}),
          ...(b.source ? { source: b.source } : {}),
          ...(b.followUp ? { followUp: b.followUp } : {}),
        };
        S.action = { id: b.action, ...(b.entry ? { entry: b.entry } : {}) };
        S.policy = b.auto ? {} : PAUSE;
        // `answers`: the first pauses' answers, given ahead (an item picked in the page).
        const input = {
          action: ref,
          params: b.params ?? {},
          situational: b.situational ?? {},
          policy: S.policy,
          ...(b.answers ? { answers: b.answers } : {}),
        };
        return send(res, 200, settle(b.sid, startAction(L.ruleset, S.character, input as Any)));
      }
      if (p === '/api/answer') {
        // One answer to the pause; `auto` lets the engine take every later recommendation.
        const S = session(b.sid);
        if (!S.paused) return send(res, 400, { error: 'nothing is paused' });
        const L = loadPack(S.pack);
        if (b.auto) S.policy = {};
        const next: Any = continueAction(L.ruleset, S.paused, b.answer, S.policy);
        // An answer that doesn't fit (over a budget, past a limit) leaves the pause as it was:
        // the player answers again, with the engine's reason, and the action isn't lost.
        if (next.ok === false && next.errors?.every((e: Any) => e.code === 'answer-mismatch'))
          return send(
            res,
            200,
            view(b.sid, {
              error: `${errorText(L, next.errors)} (${next.errors
                .map((e: Any) => e.data?.reason)
                .filter(Boolean)
                .join('; ')})`,
            }),
          );
        return send(res, 200, settle(b.sid, next));
      }
      if (p === '/api/cancel') {
        session(b.sid).paused = undefined;
        return send(res, 200, view(b.sid, { message: 'Action cancelled; nothing was applied.' }));
      }
      if (p === '/api/set' || p === '/api/changes') {
        // A field's input value, or any changes (an offer's, dismissing a follow-up…).
        const S = session(b.sid);
        const L = loadPack(S.pack);
        const changes =
          p === '/api/set' ? [{ type: 'set', field: b.field, value: b.value }] : b.changes;
        const applied: Any = applyChanges(L.ruleset, S.character, changes as Any);
        if (!applied.ok)
          return send(res, 200, view(b.sid, { error: errorText(L, applied.errors) }));
        S.character = applied.character;
        return send(res, 200, view(b.sid, b.message ? { message: b.message } : {}));
      }
      if (p === '/api/yaml')
        return send(res, 200, stringify(session(b.sid).character), 'text/yaml; charset=utf-8');
      if (p === '/api/save') {
        const S = session(b.sid);
        // A new character with a suffix: extensions/<pack>-<suffix>.yaml, its ID the same name.
        if (b.suffix !== undefined) {
          const suffix = fileSuffix(b.suffix);
          if (!suffix) return send(res, 400, { error: 'the file name needs a suffix' });
          const name = `${S.pack}-${suffix}`;
          const file = `${EXT}/${name}.yaml`;
          if (existsSync(charPath(file)) && !b.overwrite)
            return send(res, 409, { error: `${file} already exists` });
          S.character = { ...S.character, id: name };
          mkdirSync(join(charsDir, EXT), { recursive: true });
          writeFileSync(charPath(file), stringify(S.character));
          S.file = file;
          return send(res, 200, { saved: `examples/characters/${file}`, file });
        }
        // A loaded character is saved back where it was; any other file goes to extensions/.
        let file = charFile(b.file || S.file || `${S.character.id}.yaml`).replace(
          /(\.yaml)?$/,
          '.yaml',
        );
        if (file !== S.file && !file.startsWith(`${EXT}/`)) file = `${EXT}/${file}`;
        const path = charPath(file);
        if (existsSync(path) && !b.overwrite && file !== S.file)
          return send(res, 409, { error: `${file} already exists` });
        mkdirSync(join(charsDir, EXT), { recursive: true });
        writeFileSync(path, stringify(S.character));
        S.file = file;
        return send(res, 200, { saved: `examples/characters/${file}` });
      }
      return send(res, 404, { error: 'not found' });
    } catch (e) {
      return send(res, 500, { error: e instanceof Error ? e.message : String(e) });
    }
  });

  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}/`;
    console.log(`${title}: ${url}  (Ctrl+C to stop)`);
    if (!argv.includes('--no-open'))
      exec(
        process.platform === 'win32'
          ? `start "" "${url}"`
          : process.platform === 'darwin'
            ? `open "${url}"`
            : `xdg-open "${url}"`,
      );
  });
}
