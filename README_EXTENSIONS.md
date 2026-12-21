# Extensions

Additions to the Open Character Format (OCF) repository: a pack for the _Rules of SagaS 0.995 LLL
(OGL)_, with its bestiary and its psionics, magic and supers supplements, a Jazz Age Lovecraftian
investigation pack from an OGL System Reference Document (with the creatures, rituals, tomes,
artifacts and cults of the Open Cthulhu Mythos), a D100 heroic fantasy pack from a System Resource
Document under Creative Commons Attribution 4.0, a first edition d20 fantasy pack from an OGL
Reference Document (its rules, bestiary and sheet pages), an open superhero pack and a classical
2d6 science-fiction pack, each from an OGL System Reference Document; each game with a sheet to
create and play characters in the browser, and a universal sheet for any pack. This repository
(<https://github.com/AlainPeres/OCF_Extensions>, the `origin` remote) keeps OCF's whole history, with OCF's repository as the `upstream` remote. None of the additions is
part of OCF; the rest of the repo (spec, engine, other packs) is OCF's, unchanged.

Everything runs from the repo's TypeScript sources, so nothing needs a build: the scripts import
`packages/engine/src` and `packages/text/src` directly.

## Getting the repository

| System          | Procedure                                                  | What you get                                      | Tested                             |
| --------------- | ---------------------------------------------------------- | ------------------------------------------------- | ---------------------------------- |
| Linux           | [Linux](#linux)                                            | Everything: 25 packs, ORC included                | Not yet                            |
| macOS           | [macOS](#macos)                                            | Everything: 25 packs, ORC included                | Not yet                            |
| Windows         | [Windows](#windows)                                        | 23 packs on disk; ORC only in the universal tools | Yes, clone from GitHub, 2026-11-23 |
| Windows via WSL | [Windows, cloned through WSL](#windows-cloned-through-wsl) | As Windows; a full clone stays in WSL             | Yes, 2026-11-24                    |

Linux and macOS take the same commands. Windows needs a few more (no checkout at first,
`core.protectNTFS`, a sparse checkout, two links to remove) because of `boosts/con.yaml` ([The ORC
packs are left out](#the-orc-packs-are-left-out)).

### Requirements

- **Git**: see each system below.
- **Node 26** (`.nvmrc`; the root `package.json` asks for `>=26`). A version manager is the easy
  way: in the repo folder, `nvm install` (nvm, on Linux and macOS) or `fnm use --install-if-missing`
  (fnm, anywhere) read `.nvmrc`; with nvm-windows, `nvm install 26` then `nvm use 26`.
- **pnpm 10** (`packageManager: pnpm@10.20.0`): `npm install -g pnpm@10.20.0`. Node 25 and later
  no longer ship Corepack, so `corepack enable` isn't there with Node 26.

Check them: `git --version`, `node --version` (v26…), `pnpm --version` (10.20.0).

### Linux

Git from the distribution (`sudo apt install git` on Debian and Ubuntu, `sudo dnf install git` on
Fedora). Then, in the folder that will hold the clone:

```sh
git clone https://github.com/AlainPeres/OCF_Extensions.git
cd OCF_Extensions
git remote add upstream https://github.com/pixelqueue/opencharacter.git
pnpm install --frozen-lockfile
pnpm validate
```

What you should get:

- `pnpm install` ends with `Done in …`;
- `pnpm validate` ends with `Validated 25 pack(s) […] 66 character file(s) and 1 export(s): 0
  error(s), 0 warning(s)` (the 25 packs: OCF's 16, `orc-2e` and `orc-sf-2e` included, and our 9;
  the 66 characters: OCF's 30 examples, the 19 ORC ones and our 17 in `extensions/`);
- `git status` says `nothing to commit, working tree clean`.

No sparse checkout and no `core.protectNTFS`: every file is on disk, and the universal tools read
the ORC packs from it. `pnpm test` runs, but a few OCF tests that list the official packs fail
because of our packs ([GitHub setup](#github-setup)).

### macOS

Git from the Xcode command-line tools (`xcode-select --install`) or Homebrew (`brew install git`),
Node from nvm, fnm or Homebrew (`brew install node@26`). Then the same commands and results as
[Linux](#linux).

The macOS file system ignores case by default (`a.yaml` and `A.yaml` would be one file), but no two
paths in the repository differ only by case, so nothing clashes. The tools open the browser with
`open`.

### Windows

Git for Windows (<https://git-scm.com/download/win>), with its defaults. Node from the installer at
<https://nodejs.org> or a version manager. PowerShell, in the folder that will hold the clone (here
`D:\Developpement\FichiersTypescript\OCF_Test`, for instance):

```powershell
git clone --no-checkout https://github.com/AlainPeres/OCF_Extensions.git
cd OCF_Extensions
git config core.protectNTFS false
git sparse-checkout set --no-cone '/*' '!packs/orc/' '!examples/characters/orc-*.yaml'
git checkout main
git remote add upstream https://github.com/pixelqueue/opencharacter.git
pnpm install --frozen-lockfile
cmd /c rmdir packages\packs\node_modules\@opencharacter\orc-2e
cmd /c rmdir packages\packs\node_modules\@opencharacter\orc-sf-2e
pnpm validate
```

Step by step:

1. **`git clone --no-checkout`** downloads the history (about 15 MB) and writes no file yet: a plain
   clone would stop on `error: invalid path 'packs/orc/2e/content/boosts/con.yaml'`.
2. **`git config core.protectNTFS false`**, in the clone's folder: lets git hold `con.yaml` in its
   index. It is never written to disk, but without this git refuses it even there
   ([`core.protectNTFS`](#coreprotectntfs) below).
3. **`git sparse-checkout set`** leaves out `packs/orc/` and the 19 `orc-*.yaml` example
   characters, whose pack is missing.
4. **`git checkout main`** writes the files: `Updating files: 100% (20545/20545), done.` (the
   count grows with the repository: 19,702 when tested), then `Already on 'main'`.
5. **`git remote add upstream`**: OCF's repository, to keep up with it
   ([After cloning](#after-cloning)).
6. **`pnpm install --frozen-lockfile`** ends with `Done in …`. Its warning `Ignored build scripts:
   esbuild` is pnpm 10's default and harmless.
7. **The two `rmdir`** remove the links pnpm makes to the missing ORC packs
   ([pnpm's links to the ORC packs](#pnpms-links-to-the-orc-packs)). They print nothing.
8. **`pnpm validate`** takes a few seconds, then ends with `Validated 23 pack(s) […] 47 character
   file(s) and 1 export(s): 0 error(s), 0 warning(s)`.

`git status` then says `nothing to commit, working tree clean`, with `You are in a sparse checkout
with 74% of tracked files present`.

In Git Bash instead of PowerShell, the commands are the same except the two `rmdir`:
`cmd //c rmdir 'packages\packs\node_modules\@opencharacter\orc-2e'` (and the same for
`orc-sf-2e`). To delete a clone later, use `cmd /c rmdir /s /q <folder>` from PowerShell: it
never follows a link, and it is the fastest. A clone's links all point inside it, which
`check-links.ts` confirms ([Deleting a folder that holds
junctions](#deleting-a-folder-that-holds-junctions)).

What works: the SagaS, Jazz Age, D100 heroic, first edition fantasy, superhero and classical SF
sheets, the universal sheet
(which even loads the ORC packs, from git: [PF2 in the universal
tools](#pf2-in-the-universal-tools)), `pnpm validate` on the 23 packs on disk, `pnpm typecheck`,
and merges from `upstream`. What doesn't: `pnpm validate` and `pnpm test` on the ORC packs,
editing them, and `pnpm lint` on OCF's files ([GitHub setup](#github-setup)).

#### `core.protectNTFS`

On Windows, git refuses paths NTFS would treat specially: reserved names (`CON`, `PRN`, `AUX`,
`NUL`, `COM1`…), 8.3 short names (`GIT~1` can stand for `.git`), names ending in a dot or a space,
alternate data streams (`file:stream`). It is a security check: a crafted repository could
otherwise write into `.git` (a hook git then runs). Without `--global`,
`git config core.protectNTFS false` writes to this clone's `.git/config` only; other repositories
keep the check, and a clone never inherits it, so every Windows clone sets it again. The risk is
limited to what this repository fetches, its own `origin` and OCF's `upstream`; don't use the
setting to clone unknown repositories. `git config core.protectNTFS true` undoes it, but then any
command that reads the whole tree (`checkout` of another commit, `merge`, `restore`) fails on
`con.yaml` and can leave the index broken.

- **Without it,** `git checkout main` stops on `error: invalid path '…/boosts/con.yaml'` and writes
  nothing (`pnpm install` then finds no `package.json`).

- **If it was turned back on and the index broke** (`git status` showing `pnpm-lock.yaml` and
  `pnpm-workspace.yaml` deleted although they are on disk): set it to `false` again, then rebuild
  the index from `HEAD` and reapply the sparse checkout. Neither touches the files on disk:

  ```sh
  git config core.protectNTFS false
  git read-tree HEAD
  git sparse-checkout reapply
  git status    # clean
  ```

- **To keep the check on,** a cone-mode sparse checkout with a sparse index works
  (`git sparse-checkout set --cone --sparse-index` with every folder but `packs/orc`): `packs/orc/`
  stays one folder entry in the index, so `con.yaml` never shows up. But cone mode can't leave out
  single files: the 19 `orc-*.yaml` example characters come back on disk, and `pnpm validate` then
  reports some 300 errors about them.

### Windows, cloned through WSL

WSL (a Linux inside Windows) serves only to clone here: in its own file system `con.yaml` is an
ordinary name, so a plain `git clone` works. The clone is then copied to a Windows folder, without
the ORC files, and used there as a [Windows](#windows) clone. Node and pnpm aren't needed in WSL,
only git and rsync. Tested on 2026-11-24 (Ubuntu 22.04).

The result is the same as the [Windows](#windows) procedure, which is quicker (no copy). This route
is for when a full clone, `packs/orc/` included, is wanted somewhere: in WSL, it can be kept.

#### 1. Install WSL and Ubuntu (once)

In an administrator PowerShell:

```powershell
wsl --install -d Ubuntu      # then restart Windows
wsl -l -v                    # lists the installed distributions, for instance Ubuntu-22.04
```

At the first start, Ubuntu asks for a Linux user name and password (for `sudo`; they have nothing
to do with the Windows account). Open it from the Start menu ("Ubuntu") or with `wsl` in PowerShell.

#### 2. Install git and rsync (once)

In the Ubuntu terminal:

```sh
sudo apt update && sudo apt install -y git rsync
git --version                # 2.34 or later (Ubuntu 22.04 has 2.34.1)
```

#### 3. Clone in WSL

In the Linux home folder (`~`), not under `/mnt/c` or `/mnt/d`: those are the Windows disks, where
Windows' naming rules apply (`con.yaml` again).

```sh
cd ~
git clone https://github.com/AlainPeres/OCF_Extensions.git
cd OCF_Extensions
git remote add upstream https://github.com/pixelqueue/opencharacter.git
ls packs/orc/2e/content/boosts    # cha.yaml con.yaml dex.yaml int.yaml str.yaml wis.yaml
git status                        # nothing to commit, working tree clean
```

The remotes are set here, so the copy has them too.

`~` is `/home/<user>`, inside the distribution's virtual disk, one `ext4.vhdx` file (under
`%LOCALAPPDATA%\Packages\CanonicalGroupLimited.Ubuntu…\LocalState\` by default, or wherever the
distribution was moved; `wsl --unregister` deletes it). Windows Explorer shows it at
`\\wsl.localhost\Ubuntu-22.04\home\<user>`, or under "Linux" in its left pane: reading files there
is fine, but don't open or edit the `.vhdx` itself.

#### 4. Copy to a Windows folder

Still in Ubuntu:

```sh
mkdir -p /mnt/d/Developpement/FichiersTypescript/OCF_Test
rsync -a --exclude '/packs/orc/' --exclude '/examples/characters/orc-*.yaml' \
  ~/OCF_Extensions/ /mnt/d/Developpement/FichiersTypescript/OCF_Test/OCF_Extensions/
echo $?                           # 0: everything copied
```

- `D:\Developpement\FichiersTypescript\OCF_Test` is
  `/mnt/d/Developpement/FichiersTypescript/OCF_Test`
  in WSL.
- The two `--exclude` leave out `packs/orc/` (it holds the two `con.yaml`, which Windows can't
  create) and the 19 ORC example characters (their pack is missing), as a Windows clone does. Their
  leading `/` ties each pattern to the clone's root.
- The source ends with `/`: rsync copies the folder's content into `OCF_Extensions/`.
- `.git` goes along whole: history, remotes, branches and stashes.
- The copy takes several minutes (about 20,000 files, crossing to the Windows disk) and prints
  nothing until it ends. Run again, it copies only what changed.
- Don't copy with Windows Explorer from `\\wsl.localhost\…`: it stops on `con.yaml`.

#### 5. Adopt the copy in Windows

In PowerShell:

```powershell
cd D:\Developpement\FichiersTypescript\OCF_Test\OCF_Extensions
git status --short | Measure-Object    # Count about 6,950: the ORC files, seen as deleted
git config core.protectNTFS false
git sparse-checkout set --no-cone '/*' '!packs/orc/' '!examples/characters/orc-*.yaml'
git status                             # nothing to commit, working tree clean, 74% present
pnpm install --frozen-lockfile
cmd /c rmdir packages\packs\node_modules\@opencharacter\orc-2e
cmd /c rmdir packages\packs\node_modules\@opencharacter\orc-sf-2e
pnpm validate                          # Validated 23 pack(s) […] 47 character file(s) […] 0 error(s)
```

- The copied `.git` comes from Linux, without a sparse checkout, so git first sees the left-out
  ORC files as deleted. The sparse checkout tells it they are left out on purpose.
- `core.protectNTFS false` isn't needed for that, but it is for every later command that reads the
  whole tree: without it, `git checkout` of another commit or `git merge upstream/main` stops on
  `con.yaml` and leaves `pnpm-lock.yaml` and `pnpm-workspace.yaml` deleted in the index
  ([`core.protectNTFS`](#coreprotectntfs) says how to repair that).
- `pnpm install` and the two `rmdir` are those of [Windows](#windows), steps 6 and 7.
- Line endings: the files keep Linux's LF. With Git for Windows' default (`core.autocrlf true`) git
  sees no change, and files it writes later get CRLF; both are fine.

The copy is then an ordinary Windows clone: everything in [Windows](#windows) applies.

#### 6. Clean up

- **The WSL clone,** once copied: keep it as a full reference, or remove it with
  `rm -rf ~/OCF_Extensions` in Ubuntu (Linux's `rm` doesn't follow links, so it touches nothing
  outside the folder). If kept, don't work in both: push from the Windows copy, and
  `git pull` in WSL before copying again.
- **To copy again from scratch,** delete the Windows copy first, with `cmd /c rmdir /s /q <folder>`
  from PowerShell ([Deleting a folder that holds
  junctions](#deleting-a-folder-that-holds-junctions)).
- **WSL itself,** if it served only for this: `wsl --unregister Ubuntu-22.04` deletes the
  distribution and **everything** in it.

### After cloning

Keep up with OCF:

```sh
git fetch upstream
git log --oneline HEAD..upstream/main    # what OCF has that this repository doesn't
git merge upstream/main
pnpm install --frozen-lockfile           # if the merge changed pnpm-lock.yaml
```

On Windows, remove the two ORC links again after the install. Then run the checks of [GitHub
setup](#github-setup) before pushing, and restart a running tool.

## OCF version

Merged with this commit of the OCF repository, `upstream/main` on 2026-11-26:

|                 |                                                                  |
| --------------- | ---------------------------------------------------------------- |
| Repository      | <https://github.com/pixelqueue/opencharacter> (branch `main`)    |
| Commit          | `5a560a87e9f0fc5b1db739ab1b7865de478de2ad`                       |
| Date            | 2026-11-24                                                       |
| Message         | Engine and text: add-on pack bugs (#281) (#283)                  |
| Release tag     | `@opencharacter/5e-srd-5.1@0.4.0` (the latest; no release since) |
| Spec and engine | 0.4.0                                                            |

History of the merges:

| Date       | OCF commit | What it brought                                                                                                      |
| ---------- | ---------- | -------------------------------------------------------------------------------------------------------------------- |
| 2026-11-02 | `c3a1de41` | The base: Version Packages (#209)                                                                                    |
| 2026-11-24 | `48b47969` | Dependency updates only: semver, intl-messageformat, astro, starlight, oxfmt 0.79, oxlint, vitest, vite              |
| 2026-11-26 | `5a560a87` | Engine and text: add-on pack bug fixes; Draw Steel: edges against a creature, next-turn durations; conformance cases |

A later OCF commit may change the spec or the engine and break the pack or the tools: merge as in
[After cloning](#after-cloning), then run the checks and the tools. To see which OCF commit a clone
holds: `git log -1 upstream/main`, or `git merge-base HEAD upstream/main`.

## What was added

Each game's folder in `scripts/extensions/` keeps what its pack is made from apart from the code:
`sources/rules/` holds the rules' Markdown with their license or terms of use,
`sources/supplements/<name>/` each supplement's (a bestiary, the Open Cthulhu Mythos, SagaS's psionics, super powers and magic), with its
own license where it has one; the imports, the sheet's server and its pages stay beside `sources/`.

| Path                                                           | What                                                                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `packs/sagas/core/`                                            | The `sagas-core` pack (rules, 119 skills, 187 weapons, 14 armor, 15 species, 123 creatures)                   |
| `scripts/extensions/sagas-core/sagas.ts` + `.html`             | SagaS sheet: Create and Play in one page, for SagaS, SagaS Psionics, Magic and Supers                         |
| `scripts/extensions/sagas-core/sagas-create.html`              | The SagaS sheet's Create mode                                                                                 |
| `scripts/extensions/sagas-core/sagas-play.html`                | The SagaS sheet's Play mode                                                                                   |
| `scripts/extensions/sagas-core/sagas-lib.ts`                   | The SagaS pages' own routes: their data (psionics and supers included), a random character                    |
| `scripts/extensions/universal-lib.ts`                          | Shared server of the universal tools and of every game's sheet                                                |
| `scripts/extensions/display-lib.ts`                            | What a pack's display hints hide, for the SagaS and universal tools                                           |
| `scripts/extensions/universal.ts` + `.html`                    | Universal sheet for any pack: Create and Play                                                                 |
| `scripts/extensions/sagas-core/sources/rules/`                 | The rules the pack models (OGL)                                                                               |
| `scripts/extensions/sagas-core/sources/supplements/creatures/` | The bestiary the creatures come from (Open Game Content)                                                      |
| `scripts/extensions/sagas-core/sources/supplements/psionics/`  | _Psioniques 0.6_ in English, adapted to the base rules (OGL), for `sagas-psionics`                            |
| `scripts/extensions/sagas-core/sources/supplements/supers/`    | _Supers3_ (1999) in English, adapted to SagaS 0.995 (OGL), for `sagas-supers`                                 |
| `scripts/extensions/sagas-core/sources/supplements/magic/`     | The SagaS magic supplement in English (OGL), for `sagas-magic` (its tarot part left out)                      |
| `scripts/extensions/sagas-core/bestiary-import.mjs`            | The bestiary into the pack: creatures, species (`--check`: each creature)                                     |
| `packs/sagas/psionics/`                                        | The `sagas-psionics` pack (9 disciplines, 23 powers, 99 effects), on `sagas-core`                             |
| `scripts/extensions/sagas-core/psionics-import.mjs`            | The psionics supplement into the pack: disciplines, powers, effects                                           |
| `packs/sagas/magic/`                                           | The `sagas-magic` pack (16 domains, 200 spells, 4 magic blades), on `sagas-core`                              |
| `scripts/extensions/sagas-core/magic-import.mjs`               | The magic supplement into the pack: domains, spells, their casting data                                       |
| `packs/sagas/supers/`                                          | The `sagas-supers` pack (68 super powers, 19 advantages and disadvantages, packages), on `sagas-core`         |
| `scripts/extensions/sagas-core/supers-import.mjs`              | The super powers supplement into the pack: powers, prices                                                     |
| `packs/d100/heroic/`                                           | The `d100-heroic` pack (rules, 33 skills, 93 weapons, 163 spells, 14 species, 72 creatures)                   |
| `scripts/extensions/d100-heroic/sources/rules/`                | The SRD chapters the pack models (Markdown), and its terms of use                                             |
| `scripts/extensions/d100-heroic/d100.ts` + `.html`             | D100 heroic sheet: Create and Play in one page                                                                |
| `scripts/extensions/d100-heroic/d100-create.html`              | The D100 heroic sheet's Create mode                                                                           |
| `scripts/extensions/d100-heroic/d100-play.html`                | The D100 heroic sheet's Play mode                                                                             |
| `scripts/extensions/validate-pack.ts`                          | `pnpm validate`'s checks on one pack and its characters                                                       |
| `scripts/extensions/check-links.ts`                            | Before deleting a folder: where its links point, without following                                            |
| `scripts/extensions/interface_postgresql.md`                   | A study: storing the sheets' characters in PostgreSQL (not implemented)                                       |
| `packs/lovecraft/jazz-age/`                                    | The `lovecraft-jazz-age` pack (rules, 44 skills, 11 archetypes, 26 rituals, 41 creatures)                     |
| `scripts/extensions/lovecraft-jazz-age/sources/rules/`         | The Jazz Age SRD the pack models (Markdown), and its OGL                                                      |
| `scripts/extensions/lovecraft-jazz-age/sources/supplements/`   | The Open Cthulhu Mythos (`open-cthulhu-mythos/`), and its OGL                                                 |
| `scripts/extensions/lovecraft-jazz-age/jazz.ts` + `.html`      | Jazz Age sheet: Create and Play in one page                                                                   |
| `scripts/extensions/lovecraft-jazz-age/jazz-create.html`       | The Jazz Age sheet's Create mode                                                                              |
| `scripts/extensions/lovecraft-jazz-age/jazz-play.html`         | The Jazz Age sheet's Play mode                                                                                |
| `scripts/extensions/lovecraft-jazz-age/jazz-lib.ts`            | The Jazz Age pages' own routes: the pack's data, an item's description                                        |
| `scripts/extensions/lovecraft-jazz-age/srd-import.mjs`         | The SRD into the pack: skills, archetypes, weapons, armor                                                     |
| `scripts/extensions/lovecraft-jazz-age/bestiary-import.mjs`    | The Open Cthulhu Mythos into the pack: rituals (and their effects), tomes, artifacts, cults, creatures        |
| `packs/ogl/1e/`                                                | The `ogl-1e` pack (rules, 26 classes, 176 feats, 616 spells, 259 items, 357 creatures)                        |
| `scripts/extensions/ogl-1e/sources/rules/`                     | The first edition fantasy SRD the pack models (Markdown), and its OGL                                         |
| `scripts/extensions/ogl-1e/ogl-1e.ts` + `.html`                | First edition fantasy sheet: Create and Play in one page                                                      |
| `scripts/extensions/ogl-1e/ogl-1e-create.html`                 | The first edition fantasy sheet's Create mode                                                                 |
| `scripts/extensions/ogl-1e/ogl-1e-play.html`                   | The first edition fantasy sheet's Play mode                                                                   |
| `scripts/extensions/ogl-1e/ogl-1e-lib.ts`                      | The first edition fantasy pages' own routes: the pack's data, an item's description                           |
| `scripts/extensions/ogl-1e/srd-import.mjs`                     | The SRD into the pack: races, classes, feats, spells, equipment and magic items                               |
| `scripts/extensions/ogl-1e/sources/supplements/bestiary/`      | The bestiary the pack models (Markdown), and its OGL                                                          |
| `scripts/extensions/ogl-1e/bestiary-import.mjs`                | The bestiary into the pack: creature types, creatures, natural attacks, monster feats                         |
| `packs/ogl/supers/`                                            | The `ogl-supers` pack (core, advantages, powers, modifiers, combat, equipment, archetypes)                    |
| `scripts/extensions/ogl_supers/sources/`                       | The superhero SRD the pack models (Markdown), and its OGL                                                     |
| `scripts/extensions/ogl_supers/srd-import.mjs`                 | The SRD into the pack: the advantages (names, kind, ranks)                                                    |
| `scripts/extensions/ogl_supers/powers-import.mjs`              | The SRD into the pack: effects, sample powers, extras and flaws, the cost formulas                            |
| `scripts/extensions/ogl_supers/equipment-import.mjs`           | The SRD into the pack: gear, vehicles, headquarters and their features                                        |
| `scripts/extensions/ogl_supers/archetypes-import.ts`           | The SRD's archetypes, constructs and sample characters into the pack, checked in the engine                   |
| `scripts/extensions/ogl_supers/supers.ts` + `.html`            | Open superhero sheet: Create and Play in one page                                                             |
| `scripts/extensions/ogl_supers/supers-create.html`             | The superhero sheet's Create mode                                                                             |
| `scripts/extensions/ogl_supers/supers-play.html`               | The superhero sheet's Play mode                                                                               |
| `scripts/extensions/ogl_supers/supers-lib.ts`                  | The superhero pages' own route: the pack's data (effects, extras and flaws, advantages, gear…)                |
| `packs/ogl/sf-classical/`                                      | The `ogl-sf-classical` pack (characteristics, 70 skills, checks, combat, psionics, careers one after another) |
| `scripts/extensions/ogl-sf-classical/sources/rules/`           | The classical SF SRD the pack models (Markdown), and its OGL                                                  |
| `scripts/extensions/ogl-sf-classical/srd-import.mjs`           | The SRD into the pack: skills, careers, species and traits, talents, weapons, armor                           |
| `scripts/extensions/ogl-sf-classical/classical.ts` + `.html`   | Classical SF sheet: Create and Play in one page                                                               |
| `scripts/extensions/ogl-sf-classical/classical-create.html`    | The classical SF sheet's Create mode                                                                          |
| `scripts/extensions/ogl-sf-classical/classical-play.html`      | The classical SF sheet's Play mode                                                                            |
| `scripts/extensions/ogl-sf-classical/classical-common.js`      | What both modes share: the sheet read from the session, the UPP, careers, skills, pauses, files               |
| `scripts/extensions/ogl-sf-classical/classical-lib.ts`         | The classical SF pages' own route: the pack's data (skills, careers and their ranks, species, items…)         |
| `examples/characters/extensions/`                              | SagaS, Jazz Age, D100 heroic, first edition and classical SF example characters, and those the sheets save    |
| `.vscode/launch.json`, `.vscode/settings.json`                 | Run and debug the current TS file from VS Code                                                                |

Our files stay apart from OCF's: scripts in `scripts/extensions/`, characters in
`examples/characters/extensions/`. `pnpm validate` reads `examples/characters/` with its
sub-folders, so it still checks them.

## Running the tools

Every tool is a script of `scripts/extensions/`, run from the repo root by Node with `tsx` and the
repo's source condition (so nothing needs a build):

```sh
node --import tsx --conditions @opencharacter/source scripts/extensions/<path to the tool> [options]
```

### The sheets

Each starts a local server (127.0.0.1 only) and opens its page in the browser; Ctrl+C in the
terminal stops it. `--port N` changes the port, `--no-open` doesn't open the browser. Run the
`.ts` file, not the `.html`: the page needs its server.

| Sheet                                 | Port | Command                                                                                                 |
| ------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------- |
| SagaS (Create and Play)               | 5180 | `node --import tsx --conditions @opencharacter/source scripts/extensions/sagas-core/sagas.ts`           |
| Jazz Age (Create and Play)            | 5182 | `node --import tsx --conditions @opencharacter/source scripts/extensions/lovecraft-jazz-age/jazz.ts`    |
| D100 heroic (Create and Play)         | 5181 | `node --import tsx --conditions @opencharacter/source scripts/extensions/d100-heroic/d100.ts`           |
| First edition fantasy (Create, Play)  | 5183 | `node --import tsx --conditions @opencharacter/source scripts/extensions/ogl-1e/ogl-1e.ts`              |
| Open superheroes (Create, Play)       | 5184 | `node --import tsx --conditions @opencharacter/source scripts/extensions/ogl_supers/supers.ts`          |
| Classical SF (Create, Play)           | 5185 | `node --import tsx --conditions @opencharacter/source scripts/extensions/ogl-sf-classical/classical.ts` |
| Universal (any pack, Create and Play) | 5176 | `node --import tsx --conditions @opencharacter/source scripts/extensions/universal.ts`                  |

The seven can run at once, on their own ports. Two copies of one sheet need `--port` for the
second.

### The command-line tools

They print their result and end; no server.

| Tool                                             | Does                                                                                                                                                  |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `validate-pack.ts <pack> […]`                    | `pnpm validate`'s checks on the packs given (IDs or folders) and their characters                                                                     |
| `check-links.ts <folder> [--all]`                | Before deleting a folder: where its links point ([Deleting a folder that holds junctions](#deleting-a-folder-that-holds-junctions))                   |
| `sagas-core/bestiary-import.mjs`                 | The SagaS bestiary into the pack: creatures, their attacks, species                                                                                   |
| `sagas-core/bestiary-import.mjs --check`         | Each creature through the creature start, against the bestiary                                                                                        |
| `sagas-core/psionics-import.mjs`                 | The psionics supplement into `sagas-psionics`: disciplines, powers, effects and their texts                                                           |
| `sagas-core/supers-import.mjs`                   | The super powers supplement into `sagas-supers`: powers, prices and their texts                                                                       |
| `sagas-core/magic-import.mjs`                    | The magic supplement into `sagas-magic`: domains, spells, their casting data and texts                                                                |
| `lovecraft-jazz-age/srd-import.mjs`              | The Jazz Age SRD into the pack: skills, archetypes, weapons, armor                                                                                    |
| `lovecraft-jazz-age/bestiary-import.mjs`         | The Open Cthulhu Mythos into the pack: rituals, tomes, artifacts, cults, creatures (after `srd-import.mjs`)                                           |
| `lovecraft-jazz-age/bestiary-import.mjs --check` | Each creature through the creature start, against its entry                                                                                           |
| `ogl-1e/srd-import.mjs`                          | The first edition fantasy SRD into the pack: skills (`rules/skills.yaml`), races, classes, features, weapons, armor, gear, feats, spells, magic items |
| `ogl-1e/bestiary-import.mjs`                     | The first edition fantasy bestiary into the pack, each creature built by the engine and compared with the book (`--differences`)                      |
| `ogl_supers/srd-import.mjs`                      | The superhero SRD into the pack: the 74 advantages and their names                                                                                    |
| `ogl_supers/powers-import.mjs`                   | The superhero SRD's powers into the pack: effects, sample powers, modifiers (templates), `rules/power-costs.yaml`                                     |
| `ogl_supers/equipment-import.mjs`                | The superhero SRD's gadgets and gear into the pack: gear, vehicles, installation archetypes, vehicle and headquarters features                        |
| `ogl_supers/archetypes-import.ts`                | The superhero SRD's ready-made characters into the pack, their bought ranks worked out in the engine; each start then run and checked                 |

```sh
node --import tsx --conditions @opencharacter/source scripts/extensions/validate-pack.ts sagas-core d100-heroic
node --import tsx scripts/extensions/check-links.ts D:\Developpement\FichiersTypescript\OCF_Test
node --import tsx --conditions @opencharacter/source scripts/extensions/sagas-core/bestiary-import.mjs
node --import tsx --conditions @opencharacter/source scripts/extensions/sagas-core/bestiary-import.mjs --check
node scripts/extensions/sagas-core/psionics-import.mjs
node scripts/extensions/sagas-core/supers-import.mjs
node scripts/extensions/lovecraft-jazz-age/srd-import.mjs
node scripts/extensions/lovecraft-jazz-age/bestiary-import.mjs
node --import tsx --conditions @opencharacter/source scripts/extensions/lovecraft-jazz-age/bestiary-import.mjs --check
node scripts/extensions/ogl-1e/srd-import.mjs
node --import tsx --conditions @opencharacter/source scripts/extensions/ogl-1e/bestiary-import.mjs --differences
node scripts/extensions/ogl_supers/srd-import.mjs
node scripts/extensions/ogl_supers/powers-import.mjs
node scripts/extensions/ogl_supers/equipment-import.mjs
node --import tsx --conditions @opencharacter/source scripts/extensions/ogl_supers/archetypes-import.ts
```

### From VS Code

Three ways, all from the repo folder opened in VS Code:

- **F5**: open the tool's `.ts` file (`sagas.ts`, `jazz.ts`, `d100.ts`, `ogl-1e.ts`, `supers.ts`, `universal.ts`,
  `validate-pack.ts`…)
  and press F5. The launch configuration "Exécuter le fichier TS courant (tsx)" runs the open file
  with the command above, in the integrated terminal, and stops at breakpoints. Shift+F5 stops it.
  It runs without arguments: for `validate-pack.ts`, `check-links.ts` or `--port`, use the
  terminal.
- **Code Runner**: the ▶ button at the top right of the open `.ts` file (the Code Runner
  extension) does the same, after saving the file. The stop button, or Ctrl+C in the terminal,
  stops it.
- **The terminal** (Ctrl+ù, or Terminal → New Terminal): type the command, with any argument.

Characters are saved to `examples/characters/extensions/` (an existing file is never overwritten
without asking). The SagaS, Jazz Age, D100 heroic, first edition, superhero and classical SF sheets list the characters
of `examples/characters/` that use their pack. The universal sheet lists OCF's example characters
(`examples/characters/`) and ours
(`extensions/…`); a loaded character is saved back where it was, and a new one, or one saved under
another name, goes to `extensions/`. Every sheet names a new character's file after the system, the
pack's ID, and a suffix it asks for on the first save (the character's name suggested, in lower
case and without accents): `extensions/ogl-1e-elise-dupont.yaml`, the character's ID the same name.
The universal and D100 heroic sheets also take a file name typed in their field.

## The SagaS pack (`packs/sagas/core`)

Pack ID `sagas-core`, version 0.1.0, spec 0.4.0, licensed under OGL 1.0a (license text and
section 15 in `pack.yaml`, the bestiary's line included). Mechanics live in `rules/` and
`content/`, all English text in `i18n/en.yaml`, but the creatures' and the species' in
`i18n/en/creatures.yaml` and `i18n/en/species.yaml`.
`pnpm validate` passes with no error or warning.

### Rules (`rules/`)

- **`stats.yaml`**: the eight main characteristics (base 5), the secondary ones (Close Combat,
  Ranged Combat, Speed, Initiative) with their creation bonuses, the species' base Speed
  (`species.speed`, 6 for a human: Speed = base Speed + (END + AGI) / 4 + creation bonus),
  characteristic bonuses from the Universal Table, shock thresholds, physical and psychical hit
  points, injuries and stun, states (unconscious, dead, confused, mad), protection and impact
  bonus, simultaneous studies, Reflex Dodge, and the creation points: budget (150/250/350 and the
  social class), the cost of the characteristics (3/6/12/24/48 a point, from the species'
  baseline: 5 plus its modifier), of the secondary ones (three times as much) and of the skills.
- **`identity.yaml`**: free-text fields: name, species (default Human; emptied when a species or a
  creature copy says what the character is), profession, description, background, possessions.
- **`skills.yaml`**: the skill content type. Each copy has a learning level, an initial level and a
  specialty. Its total is the characteristic plus the learning level, and its grade runs from
  incompetent to master. Every character knows every skill at its initial level at least (an
  unlearned skill can still be rolled), so each skill that isn't generic is a **standard copy**
  (`standardCopies`): on every sheet, with its total and its roll, saved in the character file
  only once raised, under a fixed ID, the qualified ID with hyphens (`sagas-core-skills-dodge`).
  Generic and "Other" skills have one copy per specialty, added with `learn-specialty`. The list
  of standard copies is fixed when the pack loads, so it can't follow the universe's
  technological level: skills above it are on the sheet too, at their initial level, and the
  actions don't raise them. Constraints:
  - learning never below the initial level;
  - below 0, learning moves in steps of 5: −15 → −10 → −5 → 0, 1 point each;
  - a generic skill needs a specialty;
  - only a generic skill may be taken more than once (once per specialty);
  - the initial level is the skill's own, or −15, −10, −5 or 0 for an "Other" skill.
- **`checks.yaml`**: the 2d6\* roll under a score (`degree-roll`), with the degree, natural 2 and
  12, automatic failure, difficulty and situation degree modifiers, and situational choices
  (attack in the back, aim…). `characteristic-check`, `skill-check` and `opposed-check` use it.
  `damage` rolls the degree's dice, capped at the weapon's DMAX. `take-damage` subtracts the
  protection less the armor piercing (or none for an attack that ignores armor), then deals stun
  or injuries and rolls shock. Recovery (section 5.6): `rest-short` (10 minutes after damage: stun
  cured, 5 physical injuries healed per degree of an Endurance roll) and `rest-day` (once a day
  after a sleep: stun cured, the degree of an Endurance roll in physical injuries, +I with
  complete rest, and of a Presence roll in psychical ones; doubled in a medical institution). A
  failed shock roll faints (`state.fainted`, physical) or confuses (`state.shaken`, psychical);
  the rests clear both. A character at its hit points is dying (`state.dying`): `bleed` loses 1
  injury every 4 rounds. First aid is rolled by the helper on their own sheet (a skill check), and
  the patient's player reports it with `first-aid-received`: woken, stabilized
  (`state.stabilized`, ended by new physical damage), or a fumble (an Endurance shock roll;
  failed, the injuries go to the death threshold). `resist-poison`: Physical Resistance against
  the virulence, plus first aid's degree as reported; a final degree of I resists. No sheet acts
  on another: what one character does to another goes through the players.
  Further rules of the book:
  - **called shots** (7.4): beside the −I situations (`calledShotArmor`, `calledShotShock`),
    `take-damage` halves the protection (`halveArmor`, a weak point) or the shock threshold
    (`halveShock`, a vital point) when the shot hit;
  - **madness** (5.5): psychical injuries at the psychical hit points plus Presence make the
    character mad (`state.madness`), and it stays after the injuries heal: `madness-treated`
    (a long-term treatment) cures it once the psychical injuries are gone. What form it takes is
    the referee's;
  - **skill bonuses**: a skill copy's `bonus` (a trait's, Beauty's +1 in Charm) adds to its total
    and to its rolls.
- **`gear.yaml`**: weapons (kind, skill, damage bonus, required Strength, DMAX, range on the
  Universal Table, armor piercing (AP), technological level; for the examples of 14.3, shots,
  rate of fire, weight, tripod) with their damage action: extra dice for bursts and bullets, a
  charge's speed bonus; armor and shields: protection, bullet protection, resilient armor (RA)
  and shield parry bonuses count while equipped. `take-damage` halves the protection for each
  point of AP above the RA (7.4), using the bullet protection against bullets or impact.
- **`creation.yaml`**: the creation starts and their actions (below).
- **`advancement.yaml`**: the evolution of the characters
  ([below](#advancement-rulesadvancementyaml)).
- **`display.yaml`**: display hints (never part of the calculations). Field groups, for the sheets
  that follow them (the universal sheet in Play): identity, characteristics, secondary
  characteristics, bonuses, shock thresholds and protection, health, combat, martial arts (with a
  style), a long-term action
  (while one is on), progression, creation points (while creating). Action groups, by their tags:
  checks, combat, health and rest, dangers, the long-term action, progression (with learning a
  generic skill), creation (while creating; the others then hidden). Content groups keep to the
  universe's technological level: skills of that level (and any raised above it), weapons and
  armor of that level; what lies above goes to hidden groups (`showWhen: 'false'`), so an app
  doesn't show it. A carried weapon above the level still shows: a group holding a copy that
  isn't standard always does.
- **`combat.yaml`**: the fight (7): `roll-initiative` (1d6* + Initiative, kept in
  `combat.initiative`, +10 after a round passed), `reflex-dodge`, shield parry bonuses, the
  Speed bonus of a charge (on a mount, `damage`'s `mountSpeed`: twice the bonus of the mount's
  speed on the TU; `bodyCharge`: a creature or a mount charging with its body takes half the
  damage dealt; the weapon size modifiers, x2, x4 and x8 human, +I to +III, are situational
  choices), and the martial arts (7.5): a style (`martial.style`) giving each domain
  (strikes, projections, holds) its learning level and equivalent Strength, a strike's damage
  (`martial-strike-damage`: DMAX 2 or 3, the equivalent Strength's bonus), a projection's
  (`projection-damage`), and Dodge and Initiative at least the martial arts learning level. The
  combat modifiers of section 12 are situations (range, concealment, invisible opponent, parry
  modifiers, shield, stun instead of injury, move-by attack, shotgun). Parry and dodge are skill
  rolls; the degree is reported to the attacker. Section 7.4 also has:
  - **grappling**: `grapple-start` sets who holds whom after the grab's hit (`combat.grapple`,
    a weapon blocked in `combat.weaponBlocked`); `grapple-hold` is the grappler's attack degree
    (DA) each round on Strength, or a martial arts hold's equivalent Strength
    (`combat.grappleDegree`); `grapple-escape` frees the one held with a Strength degree above
    the DA (+I at once after the grab), which also frees a blocked weapon. The one held's last
    degree (DD), given to `grapple-hold`, is kept in `combat.escapeDegree`: the grappler's attack
    with a weapon takes −DD (the `grappleWeapon` situation). `grapple-disarm` is the Strength
    opposition that makes the opponent drop a weapon;
  - **defense** (7.3): `defend` rolls a dodge (AGI + Dodge's learning), a Reflex Dodge or a
    parry (the weapon's score given) against the attacker's degree (DA): stopped when the
    defense's degree is at least the DA. A parry won by −II or better gives a counterattack; a
    dodge won by −II or better gives +I on the next dodge (`combat.edge`, the `dodgeEdge`
    situation, used once);
  - **two weapons**: `two-weapon-attack` rolls each weapon's skill score, each limited by the
    "with 2 weapons" skill (`twoWeapons.cco`, `twoWeapons.rco`; boxing and kung fu grant the
    martial arts level), and keeps the better, with no secondary-hand penalty;
  - **automatic fire**: `burst-fire` rolls each burst's bullets (1d6* + 1, at most the rate of
    fire): the first burst's bullets are the most targets, and a single target takes +1d6* per
    burst (extra dice within the DMAX). A burst cut short by an empty magazine (the shots left,
    when counted) gives no extra die;
  - **objects and structures**: `damage-structure` with the materials of table 16 (armor,
    resilient armor, hit points for 1 m x 1 m x 10 cm, times the thickness) or another object
    (its protection, as hit points too, at least 1): armor piercing above the resilience halves
    the armor; injuries reaching the hit points destroy it, more than a fifth at once (a shock)
    put it out of use. A full round halves the damage; with bare hands otherwise, the breaker
    takes the damage, at most the object's maximum impact bonus (2 x armor + a fifth of its hit
    points, as for a character: the book doesn't say how it is worked out).
- **`dangers.yaml`**: falls (1d6* per 3 m), holding one's breath (2 x Endurance rounds, then
  Endurance rolls at -I more each period; unprepared, the rolls start at once; Swimming or
  Diving can replace Endurance under water, their total: Speed plus their learning), suffocation (1d6* stun a round), flames (1d6* or
  2d6*) and explosions (base + relative degree x 1d6*, with armor piercing), each taken with
  `take-damage`. The book doesn't say whether armor protects from falls, suffocation and flames:
  it doesn't here.
- **`long-term.yaml`**: long-term actions (4.3): `long-start` (degrees to reach, failure
  threshold, and its kind: general, an interrogation (8.2), a seduction (8.4) or a chase (9)),
  `long-step` (a roll less the opposition's, added to the total).
- **`social.yaml`**: social interactions (8). `social-check` is the quick action in opposition of
  an influence (Intimidation, Persuasion, Charm, Bluff or Eloquence against the target's Mental
  Resistance, 8.1) or a deception (Persuasion, Charm or Bluff against its Psychology, 8.3): the
  role-playing gives −I or +I; a deception that fails tells the target a lie was told; a
  marginal victory (a degree of success of I, the book doesn't define it otherwise) wins a +I
  (`social.edge`) used later in the scene against the same target, lost by `social-scene-ends`.
- **`checks.yaml`** also gives skill rolls help (4.4: the first helper adds half their total,
  the second a quarter, the third an eighth), a neighboring skill (4.5: half its total) and a
  skill used at the same time (4.6: the weaker total).
- **`species.yaml`**: the species of a player character ([below](#species-rulesspeciesyaml)).
- **`inventory.yaml`**: equipment after creation: `acquire-item` (a weapon, natural weapons aside,
  or an armor or shield, of the universe's technological level: its kind, then the item picked)
  and `drop-item` on each weapon and protection.
- **`creatures.yaml`**: creature sheets, for the referee ([below](#creatures-rulescreaturesyaml)).
- **`tags.yaml`**: the tags `advancement`, `characteristic`, `check`, `combat`, `creation`,
  `damage`, `danger`, `health` and `secondary-bonus`.

### Content (`content/`)

- **Skills (119)**: the 108 of section 17, plus an "Other" skill per characteristic (Other
  (Strength) … Other (Speed)) whose initial level is chosen when learned. Generic skills, to be
  specialized: Foreign languages, Handcrafts, Mind games, Games of accuracy, Other arts, Other
  knowledge, Other sciences, Other techniques, and the eleven "Other" skills.
- **Weapons (98)**: sections 14.1 and 14.2, each with its DMAX, plus its range and AP for the
  ranged ones; and the 36 TL4/TL5 examples of 14.3 (`weapons.example-…`: pistols, revolvers,
  rifles, assault rifles, submachine guns, shotguns, a machine gun, heavy weapons), TL4 before
  1900 and TL5 after.
- **Armor (14)**: section 15, shields included.
- **Species (15)**: human and the bestiary's 14 fantasy peoples
  ([below](#species-rulesspeciesyaml)).
- **Creatures (123)** and their attacks (89 natural weapons, `weapons.cr-…`): the bestiary's
  ([below](#creatures-rulescreaturesyaml)).

### Creation (`rules/creation.yaml`)

Three creation starts: the guided and the random one, as every OCF pack that starts a sheet has,
and the creature start ([Creatures](#creatures-rulescreaturesyaml)).

- **Guided** (`create-character`): it asks, in order:

  1. the species (human recommended);
  2. the power level (150, 250 or 350 points);
  3. the social class (privileged −10, average, less favored +10);
  4. the universe's technological level (TL0–TL8), which limits the skills and gear offered;
  5. the main characteristics, bought at their cost from the species' baseline (a human's
     Strength at most 20, `limits.human`);
  6. the secondary characteristic bonuses (a human's Speed at most 16);
  7. the skills of the universe to raise, one step at a time while the points last;
  8. weapons and armor.

  It leaves the character being created (`creating: true`), so generic skills can be added next.

- **Random**: the same action, which keeps a human, draws the power level, spends three fifths
  of the points on the characteristics, draws 1d6 + 3 skills to study, raises each one step and
  spreads the rest of the points over them, and takes a weapon and an armor. It finishes the
  creation itself.

- Both record the technological level in `universe.techLevel`, for the advancement actions.

- **`learn-specialty`**: learns a generic skill with a specialty (a text parameter), its initial
  level for an "Other" skill, then its level step by step: with creation points while the
  character is being created, with experience points afterwards.

- **`finish-creation`**: ends a creation the guided start left open.

- **Constraint `creation-within-budget`**: while the character is being created, no more points
  may be spent than the budget allows; a creature isn't bought with points.

The creation actions (`create-character`, `choose-species`, `learn-specialty`,
`finish-creation`, `create-creature`) carry the `creation` tag, which the universal sheet's Create
mode uses to show them first when a pack has no action groups.

### Creatures (`rules/creatures.yaml`)

From the bestiary `scripts/extensions/sagas-core/sources/supplements/creatures/SagaS_Creatures.md`
(draft v0.3, 123 creatures: animals, fantasy peoples, undead, monsters; Open Game Content for SagaS
0.995 LLL), by `scripts/extensions/sagas-core/bestiary-import.mjs`. A creature sheet is a character
made with the **creature** start (`create-creature`): it asks the creature, then sets its eight
characteristics, its species' base Speed and its protection, raises its skills, adds its attacks
(equipped) and finishes the sheet at once.

- **The derived values are the pack's formulas**: Initiative, Close and Ranged Combat, Speed, hit
  points, shock thresholds, Max Impact and Reflex Dodge. The bestiary uses the same, and
  `bestiary-import.mjs --check` finds every creature's sheet as the bestiary gives it (its
  "immune" mental values aside: the pack has no immunity).
- **Skills** are learning levels over their characteristic, so that the total is the bestiary's;
  Flight, which the pack has no skill for, is "Other (Agility)" with the specialty Flight. Below
  0 a learning level moves in steps of 5, and a skill is never below its initial level, so 11
  totals differ from the bestiary's by 1 to 3: Swimming for the Domestic Dog, Wolf, Black and
  Brown Bears, Leopard, Tiger, Horse, Giant Rat and Rat Swarm, Jump for the Horse and the
  Velociraptor. The import lists them.
- **Attacks** are natural weapons (`natural`), one per name, damage bonus, DMAX and range, shared
  by the creatures that have them. Each copy holds its score (`score`): its attack is the
  `natural-attack` action, a degree roll at that score, with no skill; its damage is the usual
  `damage`. An attack without the Strength bonus (a shot, a breath, a draining touch) is
  "ranged", since the damage action adds the bonus to melee attacks only.
- **Text**: the creature's description (`i18n/en/creatures.yaml`) holds the rest of its stat
  block: type, size, weight and threat, every movement mode, its attacks with their notes
  (venom, grapple, reach…), its skills as written, its special abilities and variants. They are
  the referee's to apply.
- The bestiary is a draft: after changing it, run the import again, then `--check` and
  `validate-pack.ts sagas-core`:

  ```sh
  node --import tsx --conditions @opencharacter/source scripts/extensions/sagas-core/bestiary-import.mjs
  node --import tsx --conditions @opencharacter/source scripts/extensions/sagas-core/bestiary-import.mjs --check
  ```

### Species (`rules/species.yaml`)

A player character's species: human, the rules' baseline (5 in every main characteristic, base
Speed 6), or one of the bestiary's 14 fantasy peoples with a "Racial template" (High, Wood and
Dark Elf, Mountain and Hill Dwarf, Orc, Goblin, Hobgoblin, Bugbear, Kobold, Halfling, Gnoll,
Lizardfolk, and the Centaur, a horse-man hybrid). `bestiary-import.mjs` makes them with the
creatures; peoples with the same template are one (the Orc Warchief is an Orc), and a trained
individual's own additions ("Warden training adds…") aren't the species'.

- A species is a copy on the character, one at most (constraint `one-species`). Its modifiers add
  to the main characteristics (effects), and its base Speed is the character's (`species.speed`).
- **The modifiers are free**: the creation points are the cost of each final value less that of
  the species' baseline (5 plus the modifier, `race.*`). A point above it costs what the final
  value says (3/6/12/24/48), as for a human: a dwarf's END 10 costs 12, as a human's from 8.
- **`choose-species`** (while creating) picks it, replacing any other; the guided start asks it
  first. Both empty the species field (free text): the sheets name the species from its copy.
- Its description holds the template as written, its size and base Speed, and the special
  abilities of the bestiary's stat block (night vision, keen senses, dwarven resilience…): the
  referee's to apply.
- Characters without a species copy are humans, as before.

### Advancement (`rules/advancement.yaml`)

The evolution of the characters (section 3.4), once the creation is finished. Experience points
go to a pool, `xp.current`; each purchase takes its price from it, at the creation costs for the
current value. The creation counters (`points.*`) don't take part: a budget recomputed from the
values would charge again for the secondary bonuses when a main characteristic rises (their raw
value rises with it), and a skill bought with a trainer at full price.

| Action                   | Does                                                                                                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `gain-experience`        | 5 points after a scenario, plus a bonus of 0 to 5 for exceptional role-playing (`xp.earned` totals them)                                                                                               |
| `improve-characteristic` | +1 to a main characteristic: 3, 6, 12, 24 or 48 points by the new value; a human's Strength stops at 20 (`human-limit`)                                                                                |
| `improve-secondary`      | +1 to a secondary one (to its bought bonus, `creation.cco`…): three times as much; a human's Speed stops at 16                                                                                         |
| `improve-skill`          | one step of a skill of the universe (any copy: a standard one, from its initial level, or a specialty's): 1 point a step of 5 below 0, then 1, 2, 4, 8 or 16 a level; half (rounded up) with a trainer |
| `set-tech-level`         | the universe's technological level; skills above it lose their points (not given back): a standard one goes back to its initial level, a generic one's specialties are removed                         |

The improvements are offered as soon as the creation is finished, and end with "not enough
experience points" when the pool can't pay. A generic or "Other" skill's new specialty is
learned with `learn-specialty`, which asks it (and its initial level). The trainer halves skills
only, as
the book says ("total skill level"). Not modelled: the referee's agreement on each choice, and the
limit on simultaneous studies (`study.limit`, shown as a reminder). Characters made before this
have `universe.techLevel` 2 by default: `set-tech-level` corrects it. Files written before the
standard copies named a skill's copy freely (`dodge`): the SagaS sheet renames it when it loads it
(`sagas-core-skills-dodge`); the two characters in `extensions/` are converted.

### Not yet modelled

The French translation; what an influence or a
seduction brings about is the referee's, and so are a natural 2's advantage, a 12's fumble, a
minor character's death at the shock, a poison's effects besides its damage, the form a madness
takes and a vehicle's shock in a chase (a function out of order). Over several targets, the extra
dice of automatic fire are shared at the table.

## The SagaS psionics, magic and supers packs

Three add-on packs on `sagas-core`, one per setting: the psionics supplement
(`packs/sagas/psionics`, `sagas-psionics`), the magic one (`packs/sagas/magic`, `sagas-magic`)
and the super powers one (`packs/sagas/supers`, `sagas-supers`). They are separate universes: a
character takes one or none. Each is generated by its import script from the English text in
`sources/supplements/`; its rules (`rules/psionics.yaml`, `rules/magic.yaml`,
`rules/supers.yaml`) are written by hand. The SagaS sheet shows all three (below).

`sagas-core` has two hooks for them: a skill's `acquired` field (an acquired skill, a psionic
power or a spell, is never a standard copy: a character has it only once bought) and its
`ownAdvancement` field (a spell, raised by the magic pack's own action, not `improve-skill`).

**Psionics.** A power is a `sagas-core` skill (`psi-powers.*`, tagged `psi`, acquired, from −15),
so it is rolled, raised at creation and improved with experience as any skill. A discipline
(`disciplines.*`) lists its powers and the disciplines it is connected to (itself included, both
ways); a copy records a discipline known. An effect (`psi-effects.*`, type `psiEffect`) names its
power, its modifier, the resistance it calls for, its damage (N or 2N D6\*, plus the effect bonus
of the TU line of the skill for some) and the variants it allows (multiple, area, precise).

- `learn-psi-power`: a discipline, then one of its powers not held, at 5 points (the first, or a
  discipline connected to one known) or 10; creation points while creating (`psi.purchase`,
  added to the points spent), experience points afterwards; then raised step by step.
- `use-psi-effect`: an effect of a power held, at its modifier, −I for a multiple or area variant,
  −I for a precise one from 0 (the reference: a +I effect's precise variant is at −I), −I per +5
  shift, +I with a focus, plus any other modifier. Below −II
  overall it ends `too-hard`. R is the degree with the modifiers, below 0 too (an automatic
  failure takes only a penalty): R > 0 works and rolls the damage for the target (doubled when
  precise), R = 0 does nothing, R < 0 deals −R D6\* of psychic injuries to the psion
  (`take-damage`). With `sustain`, an effect that works (R ≥ 1) is kept active while the psion
  concentrates: a `psiEffect` copy with its degree, score and variant (`psi.active` counts them,
  `psi.concentrating` those kept by concentration). With `timed`, it lasts its duration on the TU
  at the score (+5 a shift) instead, in rounds of 3 s (the copy's `rounds`). With `nullField`
  (or while the psion's own null field is active, `psi.inNullField`) the modifier takes −II.
  A healing effect recovers physical damage, injuries first: Self-healing (R)D6\*, Total
  self-healing everything (`healed`); Regeneration, kept active, recovers 1 a round (stun
  first). Iron, Diamond and Flower body add their protection (score / 3, / 2, / 2; Flower body
  also +4 resilient armor) while active.
- `psi-defend`: a defense against a direct psionic attack of degree R (`attack`): a parry with
  any psionic power held, or a Mental Barrier's Psi wall (+I), Rebound (0, sent back) or
  Ricochet (−I, redirected). The defense's R at least the attack's (and ≥ 1) stops it
  (`stopped`, `rebounded`, `redirected`), else `hit`; below −II it is `too-hard`, below 0 a
  backlash.
- `psi-mind-held`: a suggestion or a domination not resisted holds the mind (`psi.mindHeld`, with
  the psion's R in `psi.mindHeldR`) while the psion concentrates; `psi-mind-released` frees it
  when the psion stops. `psi-break-free`: a dominated character given an order perceived as
  suicidal rolls Mental Resistance at +I, a degree at least the psion's R freeing them.
- `hypnosis-request`: a new request to a hypnotized target, a roll under the Influence power at
  −I per request already made, opposed by the target's Mental Resistance when they perceive the
  behavior harms them; a failure and the behavior is no longer changed.
- `psi-dazed`: dazed by a Daze or a fit of dementia not resisted: −I for N rounds (`psi.dazed`,
  the effect's R; the longer of two holds), counted down by `psi-rounds-pass`.
- `end-psi-effect`: one active effect ends.
- `psi-concentration`: a strong disturbance, a Mental Resistance roll, or `lost` (unconscious,
  dead, confused): on a failure every effect kept by concentration ends.
- `psi-rounds-pass`: rounds pass; the effects with a duration count it down, and end when it runs
  out; an active Regeneration recovers 1 a round. A constraint flags active effects left
  on an unconscious psion (`psi-effects-end`).

What the effects do (an effect's `use`, written by `psionics-import.mjs`):

- **Shields**: Kinetic armor or field, Clear mind and the electromagnetic armor or field. Kept
  active, the first two hold a pool of R D6\* (`psi.shield`, `psi.mindShield`) that
  `psi-take-damage` uses up before `take-damage`; the effect gives way when it is empty. An
  electromagnetic ward stops its score of electric and ferromagnetic damage (`psi.ward`; the
  laser one laser damage too). The damage's kind is `against`. They last their duration on the TU
  even without `timed`.
- **Strikes** (`psi-strike`, on the active effect): Iron and Diamond fists, Flower fists, the
  living laser. A roll at the effect's score (the laser: Close Combat plus Brawling's learning),
  then min(R, 2) D6\* plus the score's effect bonus (DMAX 4 for iron, 6 for diamond; the laser
  has no DMAX, armor piercing 3, STR's bonus; Flower fists ignore armor and put the defense at
  −I). Punch, Grapple and Throw report their damage with the effect.
- **Assisted rolls** (`psi-assisted-roll`): Prowess (STR's bonus to the damage), Union of mind
  (a STR, AGI, DEX or SPD skill at the effect's score), Unity (+I), Sharpened senses (a skill at
  its total +II), Sensing and One with the pattern (+II).
- **Healing**: Healing moves R D6\* of damage from the subject onto the psion (`transfer`, as
  stun by default, through `take-damage`); Heal the mind heals R D6\* of psychical damage. The
  subject records them with `psi-healed`; `psi-revived` brings a dead subject back, and
  `spark-of-life` (Purity of body) is a last roll at death.
- **Cures**: Pure body, Cure poison and Cure disease: a roll against the `virulence`.
  Hibernation adds +5 per degree on the TU to the time before suffocating (`breathShift`).
- **Fast learning**: N, 2N or 3N experience points a month, added to the pool.
- **Time sense**: R rerolls for 10 rounds (`psi.rerolls`, `psi-reroll-used`).
- **Psychonavigation**: −IV to +II by what is known of the subject (`prior`); **Simulacrum**: −I
  for each one already made (`simulacra`), −II for the Nightmare killer.
- **What a target suffers**: `psi-paralyzed` (Paralyzing touch, −I to physical actions),
  `psi-pain` (Pain touch, an Endurance shock roll), `psi-flash` (dazzled for N rounds unless a
  Physical Resistance roll succeeds), `psi-sleep` (Sleep, resisted like a poison of virulence
  score / 3: the stun of the degree's dice).

**Supers.** A power (`super-powers.*`, type `power`) has its family, rank, base price, price per
unit (`divisor`: units per price unit, 2 for Adherence's ½ per point of STR) and most units; a
copy holds its intensity (`units`), its attributes' modifier, what it is chosen for, and an extra
price: the power a damage zone releases (the zone is three powers, personal, barrier and ground
area), a shape change's forms, a third of a duplicate's cost, or the whole price of Specific
protection, the one power the supplement gives none ("variable"). Its price is
`(base + perUnit × units / divisor) × (10 + modifier) / 10`, rounded, the modifier at −8 at
least, plus the extra price. The modifier is the copy's own plus its attributes on the TU
(`rangeShift`, `durationShift`, `areaShift`: + the increment, − the difference); a duration
bought (`timed`) frees a power from concentration: switched on, it lasts its duration on the TU
(8 + `durationShift`), counted down in rounds (`rounds`).

The hero's points (`supers.points`, 50 as a guide: the referee chooses the value) are a pool apart from the creation points: they buy
powers (`supers.purchase`), and characteristics and skills (`supers.boost`), at the base rules'
prices up to the human limits (20, 16 for SPD) and at 1 per +1 beyond (2 for a secondary
characteristic): that is Increase a characteristic, so it isn't a power. What `sagas-core` counts
as creation points spent for those raises (`supers.covered`, 48 for a +1 beyond 20) is given back
to the creation points, which the hero's points never touch. After the creation, all is paid with
experience points.

- `set-hero-points`: the hero's points the referee chooses, while creating; spending more than
  them is flagged.
- `buy-super-power`: a power at an intensity and a modifier.
- `raise-super-power`: more units for a power held, at the difference of price.
- `hero-raise-characteristic`, `hero-raise-secondary`: +1 with the hero's points (experience
  points after the creation), below and beyond the limits.
- `hero-raise-skill`: one step of a skill with the hero's points, while creating.
- Packages (`package`, one copy per package; a power's `group` names its package and
  `packageMod` is the package's discount, added to the power's modifier, floor −8): a simple
  package (the dearest power at full price, the others at −5), a package reconfigurable in powers
  or in points (the N dearest at full price, the others at −8, plus an overall modifier: frequency
  +20 every round, +15 every five rounds, +10 an hour, +5 a day; condition 0 automatic and any, −5
  a roll or random, −10 both; +10 in points), and a combination (every power at full price, the
  package +5 per power). The package's `cost` is its powers' prices × (10 + the overall modifier)
  / 10.
- Armor adds its units to the protection, Hit points 3 per unit to the Physical Hit Points, extra
  limbs one more attack each (`supers.extraAttacks`).
- `switch-power`: a power that needs concentration (`concentration`, 15 of them: force field,
  telekinesis, illusion…), a body alteration (`alters`) or a power with a duration bought, on or
  off (its `active` state; `supers.concentrating` counts those held by concentration). Switched
  on, a body alteration works out what it adds (`strAdd`, `endAdd`, `spdAdd`, its effects while
  on): growth ×2 height and ×8 mass a unit, density ×2 mass, elongation ½ m (SPD from a height of
  the elongation), read on the TU's weight column for STR (the hero's carried weight times the
  mass) and the least END (90 kg at 8 times the mass), its speed column for SPD; shrinking changes
  none of them.
- `use-healing`: a roll under the healing points, the ill's virulence a penalty; its degree adds
  to the subject's Physical Resistance against a disease or a poison and gives that many D6\* of
  damage recovered, at once on oneself (`regenerate`).
- `use-resurrection`: a roll under the resurrection points, at −score/2 of the time since the
  death.
- `hero-drained`: points of a characteristic drained by a draining (an attack by contact, at
  Close Combat), taken off for 15 minutes (`supers.drained.*`, `supers.drainRounds`).
- `supers-concentration`: a strong disturbance, a Mental Resistance roll, or `lost`: on a failure
  every power on goes off. A constraint flags powers left on an unconscious hero
  (`concentration-ends`).
- `regenerate`: physical or psychic regeneration, its units' points recovered in a round, injuries
  first, then stun.
- `hero-take-damage`: damage taken through the hero's protections (a power's `protects`), then
  sagas-core's `take-damage` for the rest: a force field on stops ranged physical damage up to its
  protection and goes off when more gets through (its 1 Physical Hit Point), not in close combat;
  mental armor removes a mental attack's damage up to its units; absorption takes physical damage
  up to its units per attack, every 10 a temporary power point (`supers.powerPoints`, at most its
  units) for 15 minutes from the last.
- Intangibility and invisibility (`toggles`) are switched on and off at will (`switch-power`).
  Intangible (`supers.intangible`), a normal physical attack passes through `hero-take-damage`;
  an energy attack (`energy`), a mental one or psychical damage still reaches the hero.
- `use-suppression`: an INS roll with the suppression's units as a bonus; a success takes those
  units of intensity off the power to suppress. Telekinesis is used with Ranged Combat, its units
  a strength at range.
- `hero-mind-reached`: a mind reached by control, telepathy or a mental search: mental armor
  takes its units off the points. A third of the control points left damages the Will
  (`supers.willDamage`); at 0 Will left, the hero is controlled (`supers.controlled`). The
  telepathy points left say how deep the mind is probed, a search margin left above 0 that the
  hero is detected.
- `break-control`: a Mental Resistance roll against the controller's Presence (its modifier) heals
  the Will; before the control is complete, the controller out of sight or range heals it too.
- `supers-rounds-pass`: rounds pass: regeneration recovers its points each round, absorption's
  power points and a draining run out after 300 rounds, a power on for a duration goes off when
  it runs out.
- What units read on the TU (`reach`: a speed for flight, swimming, jump and drilling, a distance
  for teleportation, clairvoyance and a mental search, a duration for precognition and
  retrocognition, a line for the visions and super senses) is shown by the sheet.

The advantages and disadvantages (`traits.*`, type `trait`, 19 of them) are paid with the hero's
points too (`supers.traits`): an advantage costs its price, a disadvantage gives it. Their price
is fixed (Beauty 5, Scholar 10…), or chosen within a range for Allies and Enemies (0 to 100, set
by the referee) and the code of conduct, irrational fear and obsession (5 to 20), or 5 × (8 −
limit) for a limited secondary characteristic. Scholar, Gift of tongues, Scientific gift and
Resourcefulness name a group of skills (knowledge, languages, sciences, techniques); wealth and
poverty stay the core's social class. Two constraints check them: a limited secondary
characteristic stays at its limit, a Normal has no power, no characteristic above 20 and no SPD
above 16. Beauty and Ugliness change Charm (below); the acuities, deficiencies and a lost limb are described, not applied.

- `take-trait`, `drop-trait`: take or drop an advantage or disadvantage, while creating.
- `hero-skill-to-zero`: a skill of a group an advantage opens, from below 0 to 0, for 1 hero's
  point.
- Beauty gives +1 to Charm, Ugliness −1 (the skill's `bonus`, set by `take-trait` and taken back
  by `drop-trait`).

What a hero suffers from another's powers:

- `hero-transformed`: Transformation of the living, a characteristic changed (±) for 15 minutes
  (`supers.transformed.*`, 300 rounds counted by `supers-rounds-pass`).
- `hero-blinded`: Blindness, a Physical Resistance roll opposed by a roll under the power's
  level; lost, the sense is gone for 10 minutes (`supers.blinded`, `supers.blindedSense`).
- `hero-immobilized`, `break-immobilization`: Immobilization at a strength; a Strength roll
  opposed by a roll under it frees the hero.

**Magic** (`packs/sagas/magic`, `sagas-magic`, from `magic.md` by `magic-import.mjs`; its tarot
part is left out). The supplement's old vocabulary is today's: EMP and PER are Instinct, AST is
Wit, CMN is Close Combat, psy the psychic damage; a target resists with Mental or Physical
Resistance. A domain (`domains.*`: its characteristic and spells) is bought with
`learn-magic-domain`: 10 points natural (learned by instinct), 5 otherwise (`magic.purchase`
counts among the points spent; experience points after the creation); metamagic, usable by all,
comes with the first domain. Each spell is a `sagas-core` skill (`spells.*`, tagged `spell`,
acquired, from −15) written on the sheet with `learn-spell` (free: the domain paid for it), raised
with the creation points, then with `improve-spell`: a non-natural mage needs a trainer (a master
or a grimoire). `sagas-core`'s second hook is for it: a skill with `ownAdvancement` is left out of
`improve-skill`. A spell's casting data (`spell-info.*`, type `spellInfo`) give its difficulty,
whether it is a ritual, its damage (the degree's dice within the domain's DMAX, 4 for fire,
water, earth and air, plus the intensity's effect bonus on the TU, or a fixed bonus; physical,
psychic or both), its target's resistance, an armor while it lasts, a healing. `cast-spell` rolls
under the spell's skill (−15 when not written) at minus its difficulty, +I prepared, +I touching,
−I per +5 on the TU of range, duration, intensity or area (8 at the start; an area is a sphere
whose diameter is the TU distance / 10): R ≥ I casts it (damage for the target, healing, on
oneself when told, a spell that lasts its duration on the TU in rounds, with its armor); a failure
costs max(1, −R) D6\* of psychic damage, half of it as stun. `end-spell` and `magic-rounds-pass`
end the lasting spells.

What the spells do on the sheet while they last:

- **Blades** (fire, ice, light, cold): the blade is a weapon of the pack (`weapons.magic-*`, the
  Sword skill, +12, DMAX 4; the ice blade with armor piercing 1), put in hand when the spell is
  kept and taken away when it ends. The supplement gives no figure for the light and cold blades:
  +12 like the others.
- **Fire and cold armor** (`reflects`): a close combat attacker takes double the damage it dealt.
  **Magical protection** (`barrier`): a barrier of the intensity's points (8 at the start), used
  up by the damage; the spell ends when it is empty. Both go through `mage-take-damage`, then
  `sagas-core`'s `take-damage`.
- **Stone and metal body** (`mass` ×8 and ×10): STR and END adapted to the mass, read on the TU as
  for the supers' alterations, with their armor. **Enlarge**: height ×2 and mass ×8 a degree (up
  to VI), STR and END adapted; **shrink**: height ÷2 a degree, reported only. The supplement gives
  no figure for either: this scale is the supers' growth.
- **Secondary characteristics raised**: 5 + 5 × R points spread on CCO, RCO, INI and SPD
  (`spread-secondary`, 1 a +1); **lowered**: the points a target loses are reported.
- **Shapeshifting into anything**: 10 + 10 × R modification points (`shape-change`): STR, AGI,
  SPD, END and INS (the old FOR, MAN, DEP, SAN and END, PER) 1 a +1, armor 1 a point, flight 10,
  water breathing 5, fast swimming 2, jump 5, a natural melee weapon 1 a +1 (4D), a ranged one 2 a
  +1. The supplement gives no price for the characteristics: 1 a +1.
- **Materialization and nightmare** (`creature`): the creature's characteristics, the magician's
  - 5 + 5 × R, with no skills, are reported.
- **Resisting a spell** (`resist-spell`): Mental or Physical Resistance; the degree must reach
  the spell's R (and I), and against an intensity (Magical Death) the degree of a roll under the
  intensity's score.
- **Suppress Magic** (`dispel-spell`): an opposition between the spell's total (its difficulty in
  the modifier) and the score of the spell to cancel; won, it is `dispelled`, else it `held`.
  Only Suppress Permanent Magic cancels a permanent spell (`beyond`).
- **Forms and resistances** (a spell's `use`): Gaseous form, Shadow body, Spectral form and
  Intangibility make the mage immune to ordinary physical damage (not to energy; gaseous not to
  fire, shadow and spectral not to light's energy); Fire body and Fire resistance to fire, Water
  body to water, the Cold resistances (water, darkness) to cold, Void resistance to the void.
  `mage-take-damage` takes the damage's kind (`against`) and answers `immune`. The supplement
  gives no figure for the resistances: they are immunities.
- **Ice projectiles**: the intensity in ice needles (an automatic weapon); **Water jet**: a
  knockback with a force of the intensity (8 + 5 a shift on the TU).
- **Rot** (`magic-rotting`, on the target): 1 injury a round, for the intensity's duration on the
  TU in rounds (`magic.rot`), through `magic-rounds-pass`.
- **Spell reflection** (`reflect-spell`): while it lasts, a roll under its intensity against an
  incoming spell's R sends it back.
- **Temporal alteration**: rerolls (`magic.rerolls`, `magic-reroll-used`).

### Not yet modelled (psionics, magic and supers)

The ranges and areas read on the TU are shown by the sheet, not computed by the pack; so are the
movement and detection powers. Homunculi, simulacra, materialized creatures and elementals are
not sheets of their own. The special backgrounds, the kinds of psion (awakened, dormant, wild)
and a random start with powers in the packs themselves (the sheet draws one) are left out. The
referee's: what absorption's power points are used for, what a probe of telepathy reveals, a
suppressed power's lost intensity, and the narrative powers and spells (illusions, visions,
detections, telepathy, conjurations, shape changes and polymorphs, imitation, duplication, object
creation, hypnosis's memories and behaviors). Not applied: the damage zone, specific protection,
the resistances to air, sleep and aging, the acuities and deficiencies of the senses,
ambidexterity, a blindness's effect on the rolls, and rituals' and effects' own times. A body
alteration on raises STR, END and SPD, so an experience raise priced while it is on is priced at
the altered value; so does a lasting spell or a transformation.

## The SagaS tools

**`sagas.ts`** is the SagaS sheet: one page with two modes, Create (`sagas-create.html`) and Play
(`sagas-play.html`), switched in its header. Each mode is its page, framed and kept loaded, so each
keeps what it shows. Changing modes passes the character on when it changed since it was last
passed on (a load, a roll, an edit), with the file it came from. Each page asks for its own data
(`/api/data?for=create|play`) and has a small hook (`window.ocfCharacter`) the sheet uses; the
page shown reads its list of saved characters again (`listed`), so one Create just saved can be
loaded in Play. Play saves a character back to its file, which goes with it both ways (Create
passes it on while the character keeps its ID); one without a file, made in Create and not saved,
is named as in Create (`sagas-core-<suffix>.yaml`, the suffix asked for), and a failed save says
why. In both pages, as in the other sheets, the YAML button shows the character as YAML beside
the sheet, kept up to date, and hides it again.

The universe is chosen in Create (Creation, Universe): SagaS, SagaS Psionics, SagaS Magic or SagaS
Supers, which adds `sagas-psionics`, `sagas-magic` or `sagas-supers` to the character's packs; leaving one, its copies
and values are taken out (after asking). Its file is then named after the universe's pack (`sagas-psionics-<suffix>.yaml`). A
psion's Create has a Psionic powers section: a discipline and one of its powers not held, learned
with `learn-psi-power` (5 or 10 points, shown in the button), then raised as a skill; taking one
out prices the others again in the order learned and drops a discipline no power holds. Play
lists the powers held among the skills (rolled as skills), and a Psionic powers section lists
their effects for the variant chosen (individual, multiple, area; precise; a focus; +5 shifts),
each activated with `use-psi-effect` and the roll options' modifier; the log gives R, the damage
for the target or the backlash taken, and what the effect reaches on the TU at the skill's score
(+5 a shift): its range, its area radius (the score − 5), its duration when it doesn't last while
concentrating, and up to R targets for a multiple effect. "Keep it active" sustains an effect that
works, "Keep it for its duration" keeps it for its duration on the TU: the active effects are
listed, each with its rounds left or "concentration" and its End button, with a concentration roll
and End all for those kept by concentration.

A hero's Create has a Super powers section: the hero's points (50 as a guide) and what is left;
powers bought by family, each with its units, modifier, what it is for and an extra price, its
cost the pack's formula (summed here into `supers.purchase`); advantages and disadvantages, with a
variable price or a limited secondary characteristic's limit; packages (name, kind, how many at
once, frequency, condition), each power put in one from its row, the discounts set by price and
the package's cost counted instead of its powers'; and +1 to a characteristic or one
step of a skill with the hero's points (the pack's `hero-raise-*` actions), which can be undone;
an advantage opening skills (Scholar…) brings one below 0 to 0 for 1 hero's point
(`hero-skill-to-zero`).
Play lists the powers and the advantages, and pays with experience points: one more unit
(`raise-super-power`), a new power (`buy-super-power`), +1 to a characteristic
(`hero-raise-characteristic`, `hero-raise-secondary`: 1 per +1 beyond the human limits). An
attack power is used as a weapon: its copy offers sagas-core's `natural-attack` at its score (Close
or Ranged Combat, Presence, Instinct) and `damage` (the degree's dice, at most its DMAX, plus its
units' damage), its fields (`attack`, `damagePerUnit`, `dmax`, `defense`, `damageKind`) set by
`supers-import.mjs` for energy projection, contact weapon, the mental attacks, control,
transformation of the living, immobilization and blinding; the log says what the target resists
with. A power that needs concentration has an On/Off switch; the powers on are listed with a
concentration roll and All off. A regeneration power has its Regenerate button (a round). The
protections are summed up under the powers (force field, absorption and its power points, mental
armor, regeneration), and a hero's Take damage goes through them (`hero-take-damage`), with Close
combat, Mental attack and Energy boxes. Mind reached applies mental armor to a control, telepathy or a
mental search (`hero-mind-reached`); the Will left shows with a Break free roll and, before the
control is complete, Controller out of sight. Drained takes points of a characteristic off for 15
minutes (`hero-drained`). Each power shows under "For" what it reads on the TU (a speed, a
distance, a duration, a line), its range, area and bought duration, what a body alteration adds
when on, and the rounds left; a body alteration, intangibility, invisibility and a power with a
duration bought have an On/Off switch; suppression has its roll; healing and resurrection have their roll (healing on oneself or for psychical damage, two
boxes). A hero's Create has, per power, its range, duration and area increments and "lasts" (a
duration bought), priced in its cost. For a psion or a hero, Health has a Time row: Rounds pass
(`psi-rounds-pass`, `supers-rounds-pass`). A psion's Play also has In a null field (−II) for the
activation, a Defend row (`psi-defend`: the mode, the parrying power, the attack's R) and, for
any character, Resist a psionic attack: a Mental or Physical Resistance roll whose degree, at
least the attack's R, resists it (compared by the sheet, not the pack); "if not resisted" says
what a failure brings: dazed for R rounds (`psi-dazed`, −I then added to every roll), or the mind
held by a suggestion or a domination (`psi-mind-held`), shown beside it with Break free (a
domination) and Released. A psion with Influence has a Hypnosis row: a new request, its number
and the target's opposition (`hypnosis-request`). A second row gives what some effects need:
what is known (Psychonavigation), the simulacra made, the virulence (the cures), the damage moved
and "as stun" (Healing). An active effect that strikes or helps a roll has its own roll button
(`psi-strike`, `psi-assisted-roll`, with the skill for Union of mind, Unity and Sharpened
senses). Health has a "Psionics received" row (healed, revived, spark of life, paralyzed and
its end, pain, dazzled, sleep, a reroll used); a psion with a shield or a ward takes damage
through `psi-take-damage`, with the damage's kind.

A mage's Create has a Magic section: a domain bought (natural or not), a spell of a domain bought
written on the sheet, the spells raised as skills; taking a domain out takes its spells with it.
Play's Magic section lists the spells of the domains bought (those written first, the others at
−15), cast with `cast-spell` and the options (prepared, touch, +5 range, duration, intensity or
area, it lasts, healing on oneself), each with its +1 (`improve-spell`, greyed for a non-natural
domain without the Trainer box); a domain is bought and a spell written with experience points;
the lasting spells show their rounds left, ended by End or by Rounds pass (Health, Time), with
what they add, a barrier's points left, and the points to spread of a secondary characteristics
spell or a shape (Spread, Shape). A blade appears in Gear and attacks like a sword. For a mage,
Health's Take damage has Close combat (a returning armor) and goes through the magical protection,
and the Resist row becomes Resist a spell, with the intensity to reach. Suppress Magic and
Suppress Permanent Magic have a Dispel roll against the score of the spell to cancel ("to
cancel", and "permanent" for a permanent one; `dispel-spell`). Take damage then also has the
damage's kind (fire, cold, void…) for the forms and resistances, and Health a "Magic received"
row: rotting, Reflect (`reflect-spell`) and a reroll used. A hero's Health has a "Powers
received" row: transformed, blinded, immobilized and Break free.

The random character follows the universe: a psion keeps three tenths of the points for 1 to 3
powers (`learn-psi-power`) and raises them with what is left; a mage keeps as much for 1 or 2
domains (`learn-magic-domain`, natural or not) and 3 to 5 of their spells (`learn-spell`), raised
with what is left; a hero buys powers
(`buy-super-power`) until the hero's points run out. It takes a few seconds; the button waits.

The server computes a character with its last pack, which loads those it depends on (a psion with
`sagas-psionics`, a hero with `sagas-supers`), and keeps `sagas-core`'s values without their prefix.

The sheet is the universal tools' server (`universal-lib.ts`) with pages of its own, like the
D100 heroic sheet. Unlike it, the SagaS pages keep the character themselves and send it with each
request: they use the server's stateless calls.

| Call                                                 | Does                                                                                           |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `GET /api/characters?pack=sagas-core`                | The characters of `examples/characters/` that use the pack                                     |
| `GET /api/file?file=`                                | A character file, its standard copies under their fixed IDs                                    |
| `POST /api/compute {character}`                      | The sheet: values without the pack's prefix, copies, issues, what the hints hide               |
| `POST /api/act {character, input}`                   | Runs one action, applies its changes to the character: the result, the character and its sheet |
| `POST /api/yaml-file {character}`                    | The character as YAML                                                                          |
| `POST /api/save-file {character, file?, overwrite?}` | Saves to `extensions/` (`<id>.yaml` by default); 409 if the file exists without `overwrite`    |

`serve(title, page, port, {pack, routes, pages})` takes the default pack, the other pages it serves
(a sheet's modes, `/create` and `/play`) and the routes only SagaS needs
(`sagas-lib.ts`): `/api/data` (characteristics, skills, weapons and armor as the pack's files
write them, their names, the situations, the technological levels, for Create the bestiary's
creatures, and for both the psionics' disciplines, powers and effects and the supers' powers and
advantages, with their packs' defaults) and, for Create, `/api/random?points&tl&id`. Nothing of the rules is recoded there: the
costs, totals and actions
come from the engine.

- **Create** (`sagas-create.html`): point costs come from the pack's formulas; the page
  recodes no rule. Its sections, in order:

  1. identity: name, species (picked from the pack's, none for a human), or a creature,
     **Base Speed**, profession, description. Base Speed is the species' base Speed, which Speed
     starts from (Speed = base Speed + (END + AGI) / 4 + creation bonus). A species sets it (4 for
     a dwarf, 5 for a halfling, 6 for a human or an elf, 13 for a centaur) and the field shows it,
     locked; without one it is typed (6 by default, left out of the file);
  2. creation points (150/250/350 or any number), social class and the universe's technological
     level: what the pack's display hints hide isn't offered (skills, weapons and protections
     above it), and lowering it removes the skills learned above it (after a confirmation);
  3. characteristics and secondary bonuses;
  4. skills, grouped by characteristic: specialties for generic skills, an initial level for the
     "Other" ones;
  5. weapons and armor: DMAX for every weapon, range with its distance for ranged ones;
  6. possessions and background.

  The creation section also picks the universe (SagaS, SagaS Psionics, SagaS Supers), and a
  psion's or a hero's page adds its Psionic powers or Super powers section after the skills
  (see "The SagaS psionics and supers packs" above).

  A live summary of the points and rules issues runs alongside, with a random character button,
  load and save. In the identity, under the species, "Creature" makes a creature sheet of the
  bestiary instead (the pack's creature start: a familiar, a mount, an opponent), at once over
  another creature, after a confirmation over a character begun; it shows the creature of a
  creature sheet, and "— (a character)" turns one back into an empty character; natural
  weapons aren't offered as gear. A creature then grows in Play as a character does (experience,
  characteristics, skills). In the identity, "Species" picks the
  species (its copy, as `choose-species` does): each characteristic then shows its species
  modifier and its total, and Base Speed follows the species.

- **Play** (`sagas-play.html`): a play sheet, its sections by theme (character, checks, combat,
  health and dangers, long-term action, progression), the header linking to each:

  - identity, with Initiative, Speed and Reflex Dodge in the header;
  - characteristic and skill rolls with difficulty, modifier and situation, and the Reflex Dodge
    roll beside its value among the bonuses and thresholds. Skills are grouped by
    characteristic and filtered (all, points spent, total > 0), with one row per specialty;
  - weapons with attack, damage and parry, DMAX, AP and range (a creature's attack at its own
    score, without parry); extra dice (bursts, bullets), charge, the mount's speed and a charge with the body for the
    damage; help,
    neighboring and simultaneous skills for skill rolls; Drop on each weapon and protection,
    and Acquire (a weapon or a protection of the universe's level), through the pack's actions;
  - combat: initiative (kept for the fight), Reflex Dodge, Dodge, Defend (a dodge, Reflex Dodge
    or parry against the attacker's DA: stopped, counterattack, +I on the next dodge), martial
    arts (style, strike and projection damage), a grapple (I hold / I'm held, the one held's DD,
    attack degree, free myself, disarm while holding), two weapons
    (the better roll, then its damage), automatic fire (bursts, shots left, single target: the
    bullets, then the attack and its extra dice), breaking an object (a material of table 16 or
    another object's protection), the combat modifiers among the situations;
  - social interactions: influence or deceive (the skills of each, the target's total, the
    role-playing, a +I won used, the scene's end);
  - Take damage has the called shot's halved armor and shock threshold; a Conditions row shows
    madness (with Madness treated), the +I of a dodge and the supplements' states;
  - dangers: fall, holding one's breath (Endurance, Swimming or Diving, prepared or not) and
    suffocation, flames, explosion; a long-term action
    (start with its kind, then a roll a step with a skill, against an opposition: Interrogation
    or Intimidation for an interrogation, Charm for a seduction; for a chase, Speed on foot, or
    the weaker of a vehicle's or a mount's speed and the driving skill, two skills at once, 4.6);
  - taking damage with armor piercing, bullets or impact, or ignoring armor; recovery: 10 minutes
    of rest, a day's rest (complete rest, medical institution), healing by hand; first aid
    received (woken, stabilized, fumble), bleeding while dying, resisting a poison; badges for
    fainted, dying, stabilized and confused by a shock;
  - progression, with the pack's advancement actions: experience points at the end of a
    scenario (plus a bonus), a main or secondary characteristic raised (its cost in each option,
    marked when the XP can't pay), a skill raised one step with ▲ in the skills table (with a
    trainer: half cost; from its initial level for one never raised), a generic one learned with
    its specialty, and the universe's technological level set (skills above it lose their
    points, after a confirmation). The skills table lists what the pack's display hints show
    (the skills of that level, plus any raised above it), with the engine's totals (every skill
    is a standard copy); so does the list of generic skills to learn;
  - possessions, background and a roll log, where each progression shows the XP left;
  - for a psion, the powers held among the skills and their effects to activate; for a hero, the
    powers (one more unit, a new power) and +1 to a characteristic, paid with experience points,
    and the advantages and disadvantages.

## The D100 heroic pack (`packs/d100/heroic`)

Pack ID `d100-heroic`, version 0.1.0, spec 0.4.0, licensed under `CC-BY-4.0`. It models a System
Resource Document (v1.2) whose chapters are in `scripts/extensions/d100-heroic/sources/rules/`, with
its "How to Use the SRD" (`how_to_use_the_openquest_srd.md`). That document sets the terms the pack
follows:

- its **Attribution Notice**, verbatim, is the pack's `credit` (in `pack.yaml` and `LICENSE`);
- **no trademark outside the license text**: the game's name appears only in that notice, so the
  pack, its ID and its sheet carry a generic name (as OCF's `orc-2e` does for its game). Its
  former ID, which named the game, changed on 2026-11-27;
- **no logo**, and **the SRD's text only**: nothing from the full rulebook. A `not-affiliated`
  notice says the pack isn't the publisher's product.

The D100 heroic sheet ([below](#the-d100-heroic-tools)) and the universal sheet show it;
`examples/characters/extensions/d100-heroic-rurik.yaml` and `d100-heroic-tulsa.yaml` are
characters made in the sheet, `d100-dragon.yaml` a creature. `pnpm validate` passes with no error or warning.

### Rules (`rules/`)

- **`stats.yaml`**:
  - the characteristics (8 by default);
  - the damage modifier, a dice value from STR + SIZ (-1D6 to +1D6, then a D6 more for every 15);
  - hit points ((SIZ + CON) / 2 rounded up), with the damage taken kept as wounds (`hp.wounds`);
  - magic points (POW) and those spent; movement (15 m, halved when overloaded);
  - the states: mortal wound (0 hit points or fewer), stabilised, surgery done, unconscious, no
    magic points left;
  - armour points: the best armour worn, since armours don't layer;
  - encumbrance (the items' ENC against STR + SIZ), fortune points, money in silver pieces and
    the optional Wealth rule;
  - the combat skills and resistances as fields, for the combat actions (a copy's computed total
    can't feed a field).
- **`identity.yaml`**: name, species, concept, Saga and Quest motives, background, appearance,
  age, other possessions.
- **`skills.yaml`**: the `skill` type. Its base comes from one or two characteristics, a
  multiplier and a bonus (`(char1 + char2) x times + plus`); its state holds the creation points
  (30 at most) and the growth (+5% steps). The total is at most 100%; expertise and "physical"
  (DEX or STR) are computed. Every skill without a descriptor is a standard copy. A `bonus` state
  holds points gained or lost outside growth (an idol's visions, a ransom). A skill's test adds
  the Enhance and Hinder (Skill) on it (the applied entries whose `skill` is the skill's item), and
  Thunder's Voice and a Stink Bomb to Influence; a Hinder ends with the test.
- **`checks.yaml`**: the `test` bands (critical, success, fumble, failure on D100: doubles, 00
  read as 100), `skill-test` and `opposed-test`. A skill test runs from a skill (its copy), an
  attack from a weapon: an action content uses is listed only on its copies. A character shaken by
  Fear or Madness tests every skill at -20%.
- **`combat.yaml`**:
  - the `weapon` type (kind, damage dice, hands, ENC, cost, range, rounds per shot, mechanism,
    thrown damage, shield size) and the `armour` type;
  - 32 combat situations (the close and ranged tables, cover, Great and All-Out Attacks, the
    shield actions, pitch black, mounted, a missile under Sureshot);
  - `attack`, `unarmed-attack`, `defend`, `damage`, `unarmed-damage`, `take-damage`;
  - the light as the character sees it: partial darkness, dark and pitch black, shifted by Dark
    Sight (pitch black seen as dark) and Night Sight (partial darkness as lit, dark as partial),
    the species' or creature's (`vision.dark`, `vision.night`). Attacks and defences take -20%,
    -50%, -50% (ranged attacks -100% in pitch black); `look` is a vision-based Perception test
    (-20%, -50%, near impossible), with the share of movement left;
  - mounted, the weapon skill is at most Riding; `control-mount`: an untrained mount's Riding test
    each round (failed, it flees);
  - Sureshot on the character: a ranged attack hits unless it fumbles, and the spell is spent;
    Multimissile: the attack gives its extra missiles, and is spent; parrying or dodging a missile
    under Sureshot is at -20%;
  - `take-damage` takes the damage's element: a Resist (Element) against it takes 2 points a
    magnitude off;
  - `surprise` (unaware: Perception against the ambushers' best Deception, Athletics, Riding or
    Driving; lost, surprised a round, fumbled, defenceless; ambushing: the other way round),
    `flee` (faster: away; else opposed Athletics: escaped, caught with +20% to the pursuers, or
    caught and surprised on a fumble) and `ransom` (Wealth -1D20%, with the Wealth rules).
- **`health.yaml`**:
  - `healing-received`: the patient records the healer's successful test, since one sheet never
    acts on another;
  - `magic-healing`: a Resilience test wakes a mortally wounded patient;
  - `natural-healing`: CON / 4 a day, mortal wounds only after surgery or magic;
  - `recover-magic`, and `spend-fortune` (avoiding death sets 1 hit point and unconscious).
- **`creation.yaml`**: the guided and random starts, the four pools as constraints,
  `learn-specialty`, `finish-creation`.
- **`advancement.yaml`**: growth points, `gain-growth`, `improve-skill`,
  `improve-characteristic`, `end-downtime`, and `motive-award` (the end of a Quest: +5 for the
  Saga motive completed, +2 for the Quest motive, +1 for each motive brought into play but not
  completed).
- **`magic.yaml`**:
  - the casting skills and Religion (Own) as fields; the paths: a Personal Magic specialist
    (Shaman, Wise), a Sorcery rank (Apprentice, Adept, Magus), a religion (its name) and its rank
    (lay member, Initiate, Priest, Holy Warrior); the magnitude known and its limit (POW, twice
    for a Wise), the spells a wand or staff focuses;
  - three spell types, `personal`, `sorcery` and `divine` (a type name is one lowercase word:
    one schema forbids hyphens, another capitals), with the same traits (magnitude, variable,
    resist, touch, instant, permanent, concentration, ranged, area, duration, common, descriptor);
  - `cast-personal` (calm: it just works; under duress a Personal Magic Casting test: the
    magnitude in magic points, 1 on a critical or a failure, the magnitude on a fumble; a variable
    spell may be cast lower; Enhance or Hinder (Skill) names its skill and may be split: the
    caster keeps some magnitude points, the rest go to as many more targets, each recording its
    part, and the result says how many are left for them), `cast-sorcery` (magnitude, duration and range manipulated up to the
    skill's step, a magic point a step; +20% with the focus; a critical costs only the base point;
    magic points from the stone or bound spirits apart), `cast-divine` (always cast, no magic
    points, spent until regained; a variable spell split) and `regain-divine` (a worshipper duty
    or a fortune point; the downtime regains them all);
  - learning: `learn-personal-spell` (1 growth point a magnitude, free within the six points at
    creation), `raise-personal-spell`, `learn-sorcery-spell` (3), `learn-divine-spell` (2 a
    magnitude, 2 at most below Priest), `raise-divine-spell`;
  - the paths: `become-specialist` (Shaman or Wise: POW 14, Personal Magic Casting 50%, five
    points; a Shaman gets the Shamanism skill), `sorcery-rank` (Apprentice 25% and two points:
    Personal and Divine Magic given up, their growth points back, Mystic Vision free; Adept 50%,
    POW 15, five spells, five points; Magus 90%, ten spells, ten points), `religion-rank` (20%,
    40% and two points, 75% and five, 50% with a combat skill at 75% and five) and
    `leave-religion`;
  - `spirit-combat`: Shamanism or Persistence against the spirit's result; the loser loses 1D6
    magic points less a Spirit Shield, plus 1D6 for every ten POW above 20 of the winner. Given the
    spirit's POW, a Spirit Block (POW 10, 17, 26… by magnitude) or a Spirit Resistance (the
    recipient's POW plus its magnitude) wards it off; a spirit that possesses (covertly or
    dominantly) takes a mortal it brings to 0 magic points (`state.possessed`, until
    `spirit-driven-out`). `bind-spirit`: a Shaman who knows Call Spirit binds a beaten spirit for
    one action, or for a growth point to lasting service (a magic spirit becomes a store of its
    magic points);
  - `unlearn-spell` on each spell (its growth points back: one a magnitude of Personal Magic, two
    of Divine Magic, three for Sorcery) and `give-up-rank` (a Shaman's or Wise's five points back,
    or a rank of a religion or of Sorcery down one, its cost back); `idol-vision`: a Lay Member's
    vision at an idol, +1D10% to Religion (Own);
  - constraints: the magnitude limits, six points at creation, Divine Magic for an Initiate or
    higher, a sorcerer without Personal or Divine Magic, a Wise without Divine Magic, the focus
    limit;
  - the spells on the character: a spell cast with `onSelf`, or recorded with `spell-received`
    when another character cast it (one sheet never acts on another), is an applied entry at its
    magnitude, until `end-spell` (listed on it). The spells that change a number carry
    `scope: applied` effects on `spell.*` fields, which the actions read: Protection and Shield
    (armour points), Weapon Enhance, Fanaticism, Berserk, Speedart, Coordination (skill
    bonuses), Strength, Damage Boosting, Dull Weapon (damage), Fireblade (+1D10), True (Weapon)
    (doubled dice), Pierce (armour ignored, passed to the target's `take-damage`), Mobility,
    Haste, Slow, Hamper (movement), Vigour (hit points, at most doubled), Damage Resistance,
    Spirit Shield, Demoralise (combat skills halved) and Befuddle (INT skills -20%), Thunder's
    Voice (+20% Influence), Enhance and Diminish (characteristic) (the descriptor's
    characteristic), Mindblast (INT), Enhance and Hinder (Skill) (the skill the entry names). A
    weapon spell counts for every attack of the character while it lasts. `spell-received` meets
    the wards first (`spell-ward`, below), and takes the skill an Enhance (Skill) raises;
  - the Wise's magical places (`create-magic-place`: a seclusion or sanctuary holds its magic
    points, `mp.locked`, until `end-magic-place`; a place of power is a store), `make-store`
    (Create Magic Point Store's item, reusable for a growth point), and `apotheosis`: Great
    Spirit, One with Reality, Ascended Immortal or Deity (POW then grows past its maximum); a
    Magus transcends on reaching the rank: damage goes to magic points, and physical healing no
    longer works.
- **`spells.yaml`**: the spells' numbers on the one they reach, which records the spell cast on it
  at the caster's magnitude and rolls on its own sheet:
  - `spell-ward`, before any spell: Countermagic (against a hostile spell, one of its magnitude or
    less; it ends once it has tried), Reflection (sends back one of its magnitude or less),
    Absorption (turns it into magic points, up to POW), each ended when beaten, and Spell
    Resistance (one of lower magnitude, and it stays);
  - `spell-struck`: the wards, the resistance test (Dodge, Persistence or Resilience as the spell
    says; -25% after a Sorcery critical; +10% a magnitude of a Resist (Element) against the
    spell's element), then the effect: Disruption (1D4 a magnitude), Frostbite (1D8), Energy
    Projection (twice the magnitude, magical protection only), Lightning Strike (1D6 a
    magnitude), Sunspear (4D6), all ignoring armour; Firearrow (1D10, set on fire) and Ignite
    (1D6 a round); Sap Energy (fatigue); Vomit (rounds, 1D6 on a fumble); Scare (1D6 rounds);
    Fear and Madness (their tables: coma and half the hit points, or INT -1D4; fleeing or raving,
    with the random action; shaken, -20% for 20 - POW rounds; proof against them for POW rounds);
    Stink Bomb (each round 1D4, unconscious on a fumble, -20% Influence); Palsy (paralysed when
    the magnitude is above a quarter of the hit points); Venom (Potency 5 x magnitude, then the
    magnitude each round); Touch of Death; Mindblast, Diminish (characteristic) and Hinder
    (Skill) (entries on the sheet); Tap (characteristic) (1D6 lost for good, if the magnitude
    reaches the characteristic); Leap on the unwilling (a fall of 2 m a magnitude); Whirlwind
    (caught 1D6 m up); Drive Out Spirit (the possessing spirit's Persistence at -10% a magnitude);
  - `magic-dispelled`: Dispel Magic, Neutralise Magic or Dismiss Magic cast on the character,
    past the wards. Against one spell (its entry; on the sheet, "Dismissed?" on each spell), gone
    if the magnitude reaches it; against the character, a combined magnitude up to its own, most
    powerful first: Dispel and Dismiss stop at the first spell too strong, Neutralise passes it by
    and goes on (the ten strongest spells are looked at);
  - `fire-round` (the fire's die each round, or put out), `whirlwind-round` (1D6: up 1D10, the
    same, down 1D6; thrown out past the top or landing, a fall), `spell-effects-end`;
  - `healing-spell`, past Spell Resistance and Absorption: Heal (a hit point a magnitude; at 6 a
    mortal wound back to 1; at 5 a poison or disease cured, not its penalties), Treat Wounds (a
    magnitude a round; at 6 a mortal wound back to 1), Divine Heal (every hit point, the disease
    or poison and what it did), Restore Energy (a fatigue level a magnitude), Remove Disease (the
    magnitude against the Potency, opposed: won, the disease, its penalties and the hit points it
    took are gone), Resurrect (within POW days: alive at 1 hit point, cured).
- **`items.yaml`**: magic items, the `magicItem` type (the spell's ID and magic, magnitude,
  descriptor, form, reusable, a matrix's skill, hardened, discharged).
  - `make-magic-item` needs the spell and the making spell (at the magnitude or more): a charm
    (Create Charms; reusable for a growth point), a potion (Create Potion or Make Potion: the
    Personal Magic's magic points paid now, 1 GD a magnitude), a scroll (Create Scroll or Make
    Scroll: 1 GD a magnitude, a Personal Magic one reusable for a growth point), a spell matrix
    (Make Spell Matrix: 10 GD and a growth point, another to harden it; it keeps the enchanter's
    Sorcery Casting), a blessed item (Create Blessed Items, a Priest's: the Divine spell is
    forgotten). 20 SP make a GD; with the Wealth rules the money is the Referee's.
  - `use-magic-item`: a charm or a Personal Magic scroll casts with the wielder's skill and magic
    points, a potion at once and free, a Sorcery scroll on a Sorcery Casting test (failed, it
    stays; fumbled, it fades), a matrix at its enchanter's skill with the wielder's magic points,
    a blessed item always (then discharged: `recharge-blessed` at a temple). A single-use item is
    gone once used; on oneself, the spell becomes an entry on the sheet.
- **`stores.yaml`**: the `store` type (the sorcerer's stone, holding up to POW, magic point
  stores, places of power, bound magic spirits), `draw-store` (magic points ready to cast with,
  `mp.borrowed`, which the casting actions spend first) and `charge-store` (refilled from the
  character's own). An Apprentice gets the wand; an Adept the stone and the staff (1D10, two
  hands).
- **`spot.yaml`** (Spot Rules):
  - fatigue (`fatigue.level`): `fatigue-test` (Resilience after draining activity, -20% for
    heavy activity while fatigued, -20% overloaded or deprived; failed, fatigued, then heavily
    fatigued; a fumble, unconscious 3D6 minutes) and `rest-fatigue` (20 - CON hours). Fatigued,
    every skill test is at -20% (-50% heavily), DEX and INT -3 (rules effects on the
    characteristics, so every skill based on them follows) and movement down a quarter;
  - exposure, starvation and thirst (`deprivation`: 1D6 a day each; no natural healing
    meanwhile); `travel-day` (the movement rate in kilometres, a Natural Lore test off road);
  - `fall` (1D6 a metre after the first, the Athletics test, a soft surface), `suffocate`
    (holding one's breath CON rounds, then Resilience at -10% a round; water, vacuum, smoke,
    poison gas), `burn` (1 to 3D6 a round; metal armour no help);
  - poisons and diseases: `resist-poison` and `resist-disease`, Resilience against the Potency,
    both rolled on the sheet (the potency is no character), with a healer's tenth of Healing;
    their damage rolled and taken; a disease is tested again after each delay until shaken off.
    Their effect on a characteristic (a penalty, Gorgon venom's CON -3, or halving it, the Shakes'
    DEX) is kept apart (`afflict.*`, rules effects on the characteristics), with the hit points a
    disease took (`disease.wounds`), until `affliction-over` (the poison's duration over, the
    disease overcome) or a spell cures them;
  - Cushion Fall on the character: no falling damage; Skin of Life (three points of SIZ a
    magnitude): no suffocating in water, vacuum or smoke.
- **`creatures.yaml`**: creature sheets, for the Referee. The `creature` type holds a creature
  of the Creatures chapter: characteristic dice and averages (none for a spirit's STR, CON, DEX
  and SIZ: no body, so never a mortal wound), movement, flying and swimming, armour, Loot Factor,
  its skills at the book's values (local skill IDs and percentages in step, and skills with a
  descriptor: Lore (Undead)…), its attacks, its Personal Magic spells and a Troll's regeneration
  (`regenerate`, 1D6 a round). The `creature` start
  (`create-creature`) takes the averages or rolls, sets each skill's `fixed` state (a value in
  place of base, points and growth: every field that totals a skill reads it first), adds the
  attacks (ready) and spells, and finishes the sheet at once. A creature's characteristics may
  pass a human's limits, and its spells the creation's six points. Spirit Combat is a skill of
  its own (`magic.spiritCombat`), which `spirit-combat` uses first. Dwarves have Dark Sight;
  goblins, orcs, trolls and vampires Night Sight. `roll-loot`: a hoard by Loot Factor (+1 to +3
  for a group): coppers, silver and gold, and the minor and major magic items by their chances (a
  magic user's POW for the lower factors), a Relic or Artefact at 6; `roll-magic-item`: an
  item's magic (1D6: 1-4 Personal, 5 Divine, 6 Sorcery), its spells and their magnitude.
- **`species.yaml`**: non-human adventurers (optional, with the Referee's permission): the
  `species` type (characteristic dice, the averages in brackets, movement, flying and swimming,
  natural armour, natural weapons, a Troll's regeneration). Its effects set each
  characteristic's maximum (`charmax.*`: the highest roll plus three, 21 for a human), the
  movement and the natural armour (the best of it and worn armour: armours don't layer), and
  Dark Sight (a dwarf) or Night Sight. `regenerate` heals a Troll 1D6 a round.
- **`social.yaml`** (social combat): `fast-talk` (opposed Influence, -20% for each failed
  argument, convinced 1D20 minutes or for good), `oratory-start`, `oratory` (1D10 of the
  audience a success, +/-10 on a critical or fumble, -20% after a failure) and `oratory-defence`
  (the defending orator's result), `intimidate` (a test, its one modifier) and
  `social-exchange` (a prolonged social combat's score); -20% beyond two metres unless a Master.
- **`inventory.yaml`**: equipment after creation: `acquire-item` (a weapon, natural ones aside,
  an armour or a general item: its kind, then the item picked; with `pay`, its cost times the
  quantity comes from the money, else "not enough money") and `drop-item` on each one (all of
  it, or some of a stack).
- **`gear.yaml`**, **`display.yaml`**, **`tags.yaml`**: general items (ENC, cost, what a
  container holds); the sheet's groups, fields and actions (tests, combat, health and rest,
  dangers and travel, social combat, magic, growth, creation); the tags.

### Content (`content/`)

- **Skills (33)**: the Characters chapter's 32 skill bases, and Spirit Combat, a creature's own
  (`rules/creatures.yaml`). Culture (Other), Language (Other), Lore and Religion (Other) are taken
  once per descriptor; Shamanism only by a Shaman.
- **Weapons (93)**: the tables' 43 (close weapons, shields, missile and thrown weapons, one item
  per name: "Club, Hatchet" is two items), the sorcerer's staff (`stores.yaml`), the species'
  5 natural weapons (`weapons.natural-…`: bite, claw, gore, head-butt, kick) and the creatures'
  44 attacks of their own (`weapons.cr-…`, below).
- **Armour (5)** and **gear (66)**: the general items, ammunition, food and trail rations, the
  sorcerer's wand, and the animals (a horse, a mule, a hawk…), saddle and bridle, cart, chariot
  and wagon (lodging and travel are services, not items). Belongings that are no item of the pack
  are free text, `identity.possessions`, one per line.
- **Species (14)**: human and the 13 non-human adventurers (`rules/species.yaml`).
- **Spells (163)**: 70 of Personal Magic, 39 of Sorcery, 54 of Divine Magic (the Axe Maidens'
  Earth Scream included), their traits read from the chapters' italic lines by a script. A spell
  with a descriptor (Detect (Type), Energy Projection (Type), Call (Elemental)…) is taken once per
  descriptor. Their names and traits are in the pack, and the effects that change a number of the
  sheet (`rules/magic.yaml`, `rules/spells.yaml`); the rest of their text is the book's.
  Countermagic, instant in the book, is kept on the recipient as an entry until a hostile spell
  comes.
- **Magic item (1)**: one item, `items.magic-item`, whose copy holds the spell it stores.
- **Creatures (72)**: the chapter's 42 (the four nymphs and five spirits each their own), the
  four sizes of elemental and the werewolf's two forms, and the 24 animals of the Animal
  Statistics Tables, read from the chapter by a script. Their attacks are the pack's weapons when
  named so (War Hammer, Light Crossbow…), else their own (`weapons.cr-…`: Bite (1D10)…), natural,
  with the damage less the damage modifier the book includes; a natural attack listed under
  Unarmed Combat attacks with it (the weapon's `skill`). Their special rules and the magic not
  modelled (Sorcery, Divine Magic, a dragon's or vampire's other version) are their description.
  An elemental's engulfing has no damage modifier; its CON is its SIZ, so its hit points are.

### Creation (`rules/creation.yaml`)

1. The species: human (the random start's), or one of 13 others. Then the characteristics: by
   points or by dice. A non-human by points starts from its averages with ten points to spread,
   up to its maximum; by dice it rolls its own. By points, every characteristic starts from 3 (INT
   and
   SIZ from 8) with 55 points to spread, 18 at most: the book's 8 each and 30 points, lowering
   allowed. By dice, 3D6 (SIZ and INT 2D6 + 6). The random start rolls.
2. Resources: starting cash (4D6 x 10 SP) or the optional Wealth skill.
3. The four pools, +5% a pick on a skill of the group, 30 at most a skill: resistances 50,
   combat 50, knowledge 50 (the guided start may keep some for skills with a descriptor) and
   practical 75 (Wealth only with its rule). An automatic run spreads them evenly; the random
   start draws each pick.
4. An arms package: leather armour, a ranged weapon and a dagger, with a two-handed close weapon,
   or a one-handed one and a small or medium shield. Then a backpack, rope, two weeks of food,
   flint and tinder and a waterskin.
5. Age (2D6 + 16) and fortune points (2).

Between the pools and the cash comes step 5: six points of Personal Magic, each spell at its
magnitude, then +1 at a time on variable ones; the random start draws them.

The guided start leaves the character being created. `learn-specialty` adds Lore (Alchemy),
Language (Goblinoid)… with what is left of the knowledge pool, `learn-personal-spell` a spell
(with a descriptor too) within the six points, and `finish-creation` ends it. The concept,
motives and background are text the player writes on the sheet.

### Choices made where the SRD is open

- Growth costs follow the expertise table (1, 2, 3, 5, then 10 to reach 100%), not the summary's
  flat +5% for 1 point.
- A Master's automatic critical earns no growth point, since there is no roll.
- Recovering magic points: a quarter of POW is rounded up.
- Damage that the damage modifier brings below 1 is 1.
- The thrown dagger, knife, hatchet and shortspear are the close weapons with their thrown
  damage; the thrown table's other cost isn't kept.
- Within a group of the ranged table (wind, movement, visibility) only one modifier counts: the
  player ticks one.
- Becoming an Apprentice costs two growth points, as the rank's own text says (the summary table
  says one).
- A converted Shaman or Wise gets back the growth points of their spells, not the five of the
  path.
- The religions' other requirements (their skills at 25% or 75%, a vacancy for a Priest), which
  spells a religion teaches and the Holy Warriors' special spells at any magnitude are the
  Referee's: the pack checks the Religion skill, the ranks and the magnitudes.
- A wand focuses two spells (an Apprentice's), a staff one per ten points of Sorcery Casting (at
  least two, from Adept).
- Heal at magnitude 6 on a mortal wound heals its magnitude, and at least back to 1 hit point.
- Remove Disease's "opposed roll of the spell's magnitude against the Potency" is read as written:
  the magnitude is the score.
- Sureshot's hit: the attack's target becomes 100%, so only 00 fails.
- Diminish (characteristic) isn't held at 1, Tap's characteristic at 0 doesn't kill: the
  Referee's.
- A spell's descriptor names the characteristic (STR, Str, Strength…) or the element (Fire,
  fire…) it acts on.

### Not yet modelled

What the SRD leaves to the Referee or the story, and a few limits:

- the effects of the spells that don't change a number of the sheet (Detect, Light, Illusion,
  Push/Pull, Dominate…), and a Neutralise or Dismiss Magic cast as a reaction against a spell
  being cast (the caster's story: the spell never reaches the sheet);
- the sorcerer's familiar and the priest's Allied Spirit (each its own character), the other
  effects of Transcendence and Ascension (immortality, immunities);
- a poison's or disease's effects other than damage and characteristics (sleep, paralysis,
  hallucinations: the player notes them);
- movement in the dark (`look` gives the share of it left), ships and naval combat (a vessel isn't
  a character), lodging and travel (services, not items), animals' and transport's costs. Breaking
  objects is an Athletics test;
- the narrative abilities of creatures (breath, gaze…) and the Referee's choices: a fumble's
  effect, whether a surrender is accepted, a madness's random actions played out.

## The D100 heroic tools

**`d100.ts`** is the D100 heroic sheet: one page with two modes, Create
(`d100-create.html`) and Play (`d100-play.html`), switched in its header. Each mode is
its page, framed and kept loaded, so each keeps what it shows. The character is the server's
session: changing modes gives the other page the session, which sets its own mode (`/api/mode`),
so the play actions show in Play only. Each page has a small hook (`window.ocfCharacter`) the
sheet uses; the page shown reads its list of saved characters again (`listed`), so one Create just
saved can be loaded in Play. The Jazz Age and first edition sheets work the same way.

The sheet is the universal tools' server (`universal-lib.ts`) with pages of its own: the pack's
actions, pauses and texts come from the engine, the pages lay them out for this pack. It lists the
characters of `examples/characters/` that use `d100-heroic` and saves to `extensions/`.

- **Create** (`d100-create.html`): a new character (or one being created), then the guided
  or random start.
  - Each pause of the guided start is asked in turn: the species, the method, the
    characteristic points (with each one's limit), cash or Wealth, the arms package and weapons,
    Personal Magic spells (a "Done" button ends the picks).
  - The four skill pools are each one table: every skill of the group, its total and the points
    already in it, an amount to add (+5% steps, 30 at most), what is left; "Spread evenly" fills it.
    The page then answers the step pick by pick, and ends it ("#done") when points may be kept.
  - Then the character's finishing: a skill with a descriptor (learn-specialty), a Personal Magic
    spell (learn-personal-spell), and Finish the creation; the character's text (name, concept,
    motives, age, background…).
  - Beside it, the sheet as it stands: species, characteristics, attributes, the pools spent
    against their size, the skills by group with their totals, spells and equipment.
- **Play** (`d100-play.html`): a play sheet in three columns.
  - The character: characteristics, hit and magic points, armour, damage modifier, movement,
    fortune, growth, encumbrance and money; the conditions as badges (mortal wound, unconscious,
    fatigue…); every input field under "Edit the sheet"; the equipment, and the possessions as
    free text (a box under it, saved as typed).
  - Skills by group (total, expertise, raised this downtime) with a Test button, and the test
    options shared by every test: difficulty, magic and other modifiers, assistance.
  - Combat: each weapon's Attack and Damage (aim, critical, Great Attack, charge, thrown),
    unarmed attack, Dodge and Parry (defences already made), taking damage (ignoring armour,
    Pierce, the element), and the situations the pack offers, as checkboxes (pitch black,
    mounted, a missile under Sureshot among them). Each weapon and item has Drop; Acquire an item
    is among the other actions (Equipment). A magic item shows its form, spell and magnitude, with
    Use (under duress and on oneself as the Magic section says) and Recharge.
  - The badges add the spells' and dangers' states: dead, paralysed, shaken (its rounds), proof
    against Fear or Madness, on fire, in a whirlwind, possessed, in a Stink Bomb's gas, the
    characteristics a poison or disease took, Dark Sight and Night Sight.
  - Magic: each spell's actions (cast, raise, regain), with the casting options (under duress, on
    oneself, magnitude; Sorcery's magnitude, duration, range and focus; an Enhance or Hinder
    (Skill) takes the skill its descriptor names, and on oneself asks the points kept); the spells
    on the
    character, each with End and Dismissed? (a Dismiss Magic's magnitude against it); the
    stores, with Draw and Refill.
  - The rolls of each action, its result and what it changed; the other actions by theme
    (tests, combat, health, dangers and travel, social combat, magic, growth, loot), each with its
    form: a spell struck, a healing spell, a dispel, surprise, running away, a look in the dark,
    the motives, a hoard; a pause (the
    skill to raise, the spell to learn) is answered on the page. The themes are the pack's
    action groups (`rules/display.yaml`), in its order: an action the page has no control of its
    own for appears under its group, or under "Other" if it has none.

For these pages, the universal server's view also gives each copy's item, the step of a pause
and the content applied to the character (`applied`, with its state): additions the universal
sheet doesn't use.

## The Jazz Age pack (`packs/lovecraft/jazz-age`)

Pack ID `lovecraft-jazz-age`, version 0.1.0, spec 0.4.0, licensed under OGL 1.0a. It models an
any-time Lovecraftian investigation game's OGL System Reference Document, as localized for the Jazz
Age (the world between the World Wars); its chapters are in
`scripts/extensions/lovecraft-jazz-age/sources/rules/`. All its text is Open Game Content but the
game's name and logo, its publisher's Product Identity: the pack, its ID and its sheet carry a
generic name, and that name appears only in the section 15 notices the license requires (`pack.yaml`
and `LICENSE` hold the license, section 15 with the pack's own line, and the Product Identity
statement). Its creatures, rituals, tomes, artifacts and cults come from the _Open Cthulhu Mythos_
(`scripts/extensions/lovecraft-jazz-age/sources/supplements/open-cthulhu-mythos/`), Open Game
Content under the same license but for three game names; its line in section 15 and its Product
Identity statement are in `pack.yaml` and `LICENSE` too.

### Rules (`rules/`)

- **`stats.yaml`**: six stats (3 to 18, tested at ×5; a creature's up to hundreds, 0 for a stat it
  lacks), the upbringing's harshness, Hit Points ((STR + CON) / 2 rounded up; unconscious at 2, dead
  at 0, or at 0 STR or CON for a character), Willpower Points (POW; a breakdown at 1 or 2, −20% to every test; no control at 0), Sanity
  (POW × 5, or × 4 after a harsh upbringing), the Breaking Point (SAN − POW), Maximum SAN (99 −
  Unnatural) and Recovery SAN, the damage bonus.
- **`skills.yaml`**: the `skill` type, a rating from its base; every skill is a standard copy, a
  typed one (Science, Foreign Language…) with a specialty (`name-specialty`), another specialty
  another copy (`learn-specialty`). No skill above 80% at creation (a creature's aside). A
  creature's own skill (Dreaming, Fly, Flicker, Pursue) is no standard copy: only the creatures that
  have it hold it. Experience (2.10.4): a skill at 1% or more (Unnatural aside, a creature's too)
  used and failed gets a check (its `checked` state): `skill-test` puts it on a failure or a
  fumble, `attack` on the attack's skill; `mark-skill` puts or erases one by hand (a task failed
  without a roll because it needs more skill). At the end of the session `improve-checked`, run on
  each checked copy, adds its own 1D4 (99% at most) and erases the check.
- **`checks.yaml`**: the test on 1D100 (critical on 01 or matching digits, fumble on 100 or
  matching digits, as the bands' names say; ±20% or ±40%; 1% to 99%), `skill-test`, `stat-test`,
  `luck-roll` (50%), `resources-test` (at hand, with what is stowed, or all of it, × 5),
  `opposed-test` (3.5: each side under its own chance; both succeed, a critical beats a success,
  else the higher roll wins; both fail, `neither`, the lower roll given for the Game Moderator's
  choice; given its `skill`, a failed roll checks it for experience). Each test takes a `kind` (ordinary, concentration, social, getting help, long-term,
  resisting an episode) for the disorders' episodes and the drugs (`disorders.yaml`); a CHA test
  is a social one.
- **`archetypes.yaml`**: the `archetype` type: its skills and ratings, those to choose from, its
  starting Resources and number of Bonds; bare hands and feet, its standard copy.
- **`resources.yaml`** and **`bonds.yaml`**: Resources (at hand, stowed, in storage, check
  boxes) and Bonds, each a copy with its name, its kind (individual: at most CHA; community: at
  most 20) and its score (`name-bond`, `adjust-bond`). Bonus picks traded for Community Bonds at
  creation (2.9): `bonds.boosts` and `bonds.boost`, `bonds.lows` (create-character's
  `bondTrade`); a Community Bond named afterwards takes them in turn (raised, 20 at most, or set
  to 1), its `trade` state keeping which.
- **`combat.yaml`**: weapons (skill, damage dice or Lethality, the damage bonus, armor piercing) and
  armor; `attack` (the weapon's skill), `damage` (dice and bonus, or a Lethality roll whose failure
  deals the two dice's sum; doubled by a critical), `take-damage` (the best armor worn, less armor
  piercing). The combat options (4.2.2) are the attack's params: aimed, a sight, point-blank, an
  explosive's Kill Radius, a target still, surprise (+20% each, at most +40%); range, visibility,
  the target's movement and the attacker's condition (−20% or −40% each); a called shot past cover
  or armor (−20% or −40%, `ignoresBodyArmor`) and the optional shots: double (−20%, a second
  attack roll at the same chance, its result `second`), stun (−20%, `stuns`), flesh wound (−40%, `halfDamage`: `damage` with `half`,
  rounded up) and head shot (−40%). A success by surprise or a head shot is a critical hit. The
  outcome gives the modifier in all. `damage`'s lethal outcome gives the dice's sum too, and both
  outcomes the Lethality. `take-damage` takes the target's protection (4.9): exposed, behind cover
  (the cover's Armor added to the armor worn; a lethal hit deals its dice's sum instead of killing),
  huge (a Lethality rating deals itself as damage), fragile (any damage, or a lethal hit, drops it to 0) or transcendent (unharmed). `damage-object` damages a structure or a vehicle (4.7): its Hit
  Points and Armor, a Lethality rating or damage, armor piercing → destroyed, damaged or unharmed,
  the damage and the Hit Points left. Explosions are an attack with `explosive` (one roll per target
  in the Kill Radius) and a Lethality damage. Bare hands and feet are a standard copy of every archetype, so of every character (a
  creature, without one, has only its own attacks), with their attack and damage. A creature's
  natural attack (`natural`) attacks at its own chance, the copy's (`chance`), not its skill's; one
  without damage dice or Lethality (a grab, a wind blast) has no damage action, its effect is the
  creature's description. `inflict-damage` deals damage without a weapon on the sheet (an improvised
  one, or the GM's dice or Lethality). Selective fire (4.6.2): a weapon with `selectiveFire` (the
  Thompson) attacks with a `fire` mode (single shot, short or long burst, short or long spray;
  the outcome's `rounds` and `killRadius`); its damage with `single` is its `singleDamage` (the
  Thompson's .45, the large caliber pistol's 1D10+2, our reading of "ordinary damage"), else its
  Lethality. `concentrated-fire` (the optional rule): the attackers' count, their hits and a
  critical among them → a terror zone, a terror zone and a random target hit, or nothing.
- **`health.yaml`**: `healing-received` (first aid or treatment, 1D4, as the healer's test
  went), `recuperate` (CON×5, 1 HP a day), Willpower spent and regained (none while an
  addiction goes unfed, `craving`).
- **`sanity.yaml`**: `sanity-test` (the loss on a success and on a failure; a critical loses the
  least, a fumble the most; the Breaking Point gives a disorder and resets; the kind of trauma,
  unnatural, violence or helplessness: adapted to it, the test always succeeds; each loss from
  violence or helplessness marks a box, temporary insanity (5 or more in one roll) or the
  Breaking Point erases them, the third adapts the character, 1D6 CHA and every Bond for
  violence, 1D6 POW for helplessness, 7.9.1; projecting onto a Bond, 7.9.2, `project`: 1D4
  Willpower spent and, with at least 1 WP left, the loss reduced by as much and a Bond picked
  losing as much), `repress-insanity` (7.9.3: 1D4 Willpower, a Bond picked losing as much, then a
  SAN test that represses temporary insanity or an episode), `regain-sanity`,
  `lose-sanity` (a loss without a test: a ritual's cost, an Unnatural Insight). Both run
  `sanity-aftermath` (`disorders.yaml`) on the loss, with the trauma and temporary insanity's
  stance (`stance`, or the trauma's usual one); `repress-insanity` takes what it represses
  (`what`: temporary insanity or the acute episodes) and, repressed, ends it.
- **`disorders.yaml`** (7.5 to 7.7): temporary insanity, 5 SAN or more in one roll
  (`san.insanity`: flee, struggle or submit; left to the rules, flee from the unnatural, struggle
  against violence, submit to helplessness; fleeing lasts CON turns, `san.fleeTurns`, then the
  character falls exhausted, `insanity-turn` setting `fatigue.exhausted`); going insane or gaining a disorder from the unnatural gives
  Unnatural +5 (from 0) or +1, Maximum SAN and SAN following (7.6.4; after a tome's study, on top
  of what the study gave). `insanity-turn` (a turn passes), `end-insanity` (safe, restrained,
  snapped out), `talk-down` (someone's Psychoanalyze: ends the insanity or the acute episodes),
  `insane-insight` (the optional rule: an INT × 5 test, a failure an insight). The `disorder`
  type: each disorder a copy, named for the case (which phobia, which addiction), with what
  triggers its acute episode (2 SAN or more in one roll, temporary insanity or the Breaking Point,
  reminders, the trigger's presence) and what the episode does. `gain-disorder` (one of the 14
  sample disorders; `san.disordersToName`, the disorders the Breaking Point gave not yet chosen);
  the loss sets the episodes off; on the copy, `face-trigger` (a phobia's or philia's: a SAN test
  to resist, failed an episode, a phobia's in the flee or submit stance), `trigger-episode`,
  `end-episode`, `feed-addiction` (the craving over, −20% for a few hours), `addiction-day` (24
  hours unfed: 1D6 WP, `desperate` at 2 WP or fewer), `drop-disorder`. In an episode the tests
  (`checks.yaml`) apply its effect: mania, concentration at one-fifth; megalomania, getting help or
  making an impression fails; obsession, long-term actions −20%; melancholia, 1D4 WP each test;
  a schizoid character's social tests are halved, at one-fifth in an episode. The other
  disorders' episodes are the Game Moderator's. `set-intoxication`: a sedative (+20% to resist an
  episode), drink or other drugs (+10%), an addiction fed; −20% to every other test; an addiction
  cancels the bonus (any addiction, not only to that drug). A disorder to choose while on
  stimulants, a sedative or drink is likely an addiction to them (`disorder.addictionLikely`, a
  badge: the Game Moderator's call).
- **`creation.yaml`**: `create-character`, guided and random, in the book's order: the
  upbringing, the stats (72 points or 4D6 drop the lowest, placed at will), the Harsh bonuses,
  SAN and the Breaking Point, the archetype (its skills, those chosen from its list, its
  Resources, its Bonds at CHA), the adversity picks (1 or 2, +20 to First Aid, Military
  Training, Regional Lore or Survival), Resources traded for bonus picks, Community Bonds traded
  for them (`bondTrade`: +5, +7 or +9 to one, +5 to two, or one or two at 1 for extra picks), the
  ten bonus picks
  (+20, 80% at most, never Unnatural), then the mental damage of a harsh upbringing (2.11):
  Harsh, with CHA or POW under 7, 1D4 off two Bonds (kept as the Bond's `scar` when it is
  named); Very Harsh, a POW × 4 test (failed: a starting disorder, counted in `san.disorders`
  and named in the Disorders text) and, with CHA or POW under 10, adapted to violence (CHA and
  every Bond −1D6, a Community Bond named later too) or to helplessness (POW −1D6, the
  Breaking Point following), `adapted.violence` or `adapted.helplessness`. The steps after the
  upbringing read the proposed sheet, so its Harsh bonuses apply. The guided start leaves the
  character being created, to name the Bonds and specialties, then `finish-creation`; the
  random start finishes.
- **`inventory.yaml`**: equipment after creation: `acquire-item` (a weapon, bare hands and the
  natural attacks aside, an armor, a tome or an artifact: its kind, then the item picked) and
  `drop-item` on each one (a natural attack aside).
- **`creatures.yaml`**: the `creature` type and the **creature** start (`create-creature`), for the
  Game Moderator: the creature a copy, its stats (CHA 0), Hit Points and Armor as its entry gives
  them (effects of the copy), its skill ratings (a specialty from the entry: Alertness (odors),
  Dreamlands Lore as Regional Lore (Dreamlands), Military Science as Military Training), its own
  skills, its attacks at their chances and the rituals it knows; SAN POW × 5; the sheet finished at
  once. Willpower is POW, as the entries give it. The 11 god-like powers (POW and a physical attack
  only, their encounters the story's) have no sheet: their entry is their description. A range in an
  entry (a Resurrected Corpse's STR 8–16, Athletics 30–60%) is its middle; the Colour Out Of Space
  has a Medium one's 30 HP. `witness-creature`, on a character's sheet: an entity picked, the SAN
  test with its two losses (1/1D8 for a Deep One); its other costs (an Unnatural Insight, a loss by
  size or by dream) are its description's. Each creature also carries how Lethal damage affects it
  (`vsLethal`), its traits and its sensitivity to light, which `bestiary-import.mjs` reads from
  its entry. `take-damage` applies them (with the attack's Lethality, its source, a critical hit and
  the rolls some need, rolled when not given):
  - **Against Lethal damage:** as a human; susceptible (killed); resilient (the damage, no kill);
    resilient with Armor (the damage less Armor, 1 at least); highly resilient (the Lethality less
    Armor); resilient to weapons (the Lethality, killed by other means); resilient to firearms
    (the damage less Armor); massive (1 HP below Lethality 25%); the roll's lesser digit; 1 HP
    below Lethality 50% (the Star Spawn); unharmed on an odd attack roll (the Mi-Go);
    non-corporeal (nothing below 15% or on an odd roll, else the Lethality); immune.
  - **Traits:** an unnatural organism (no double damage from a critical), puncturing weapons and
    firearms halved, physical damage halved, unnatural matter (1 HP at most but from electricity),
    unnatural armor (no armor piercing), transcendent (unharmed), electricity doubled, and Flicker
    (a test of the creature's skill first: a success, unaffected; the result `flickered`).
  - **Abilities:** `regenerate` (1D4 HP), `sunlight-minute` (2D10), `elder-sign-turn` (1D4 POW, the
    Willpower with it; driven off at 0), `feast-on-corpses` (a Ghoul's 1D4 HP a day). The traits
    `feast`, `frenzy` (`attack` takes `frenzy`, −20%: a Moon Beast's two attacks) and `swift` (a
    very fast target that dodges firearms, for the attacker's movement option) are read too.
  - **Light:** `creature.light` (darkness to bright light) gives the light-sensitive (mild, normal,
    strong) a penalty on every test (`creature.lightPenalty`, −20% or −40%).
- **`threats.yaml`**: fear in combat (4.8) and the other threats (4.11), none stopped by armor.
  - **Fear:** `brave-terror`: going into a Terror-Inducing attack's area costs 1 SAN (none adapted
    to violence), or the character goes to ground.
  - **Poisons** (the `poison` type, the SRD's 7): `poisoned`, its Lethality (or one given), then a
    CON × 5 test (+20% hospitalized): half the dice's sum, 1 HP on a critical, double on a fumble;
    an antidote after the onset halves the Lethality and the damage.
  - **Diseases** (the `disease` type, the SRD's 5): `catch-disease` puts its copy on the sheet;
    `disease-interval` on the copy (its Speed), a CON × 5 test with its penalty: half its damage
    and recovered, or its damage and another interval, double on a fumble; treated, halved. While
    ill (`threat.ill`), `recuperate` gives no HP. `drop-disease`: cured. Caught as persistent, a
    disease recovered lies dormant (the HP it took back); `resurgence`, after the character is
    badly hurt or meets another poison or disease, a CON × 5 test, failed: it is back.
  - **Gas mask** (`armor.gas-mask`, 4.10.6): worn (`wear-item` puts an armor on or takes it off),
    it stops a gas (phosgene, mustard gas: `protected`) and costs −20% to Alertness and Search.
  - **Falls and impacts:** `fall` (1 to 3 yards 1D6, 2D6 uncontrolled; farther, Lethality 1% a
    yard), `impact` (Lethality 10% each 25 mph, doubled into a wall); survived, a CON × 5 test or
    stunned. `lethal-harm` is their Lethality roll.
  - **Suffocation, fire:** `suffocation-turn` (CON × 5: 1 HP, else 1D6); `fire-turn` (minor 1,
    moderate 1D6, large 2D6, major a Lethality 10% roll; then a DEX × 5 test or on fire,
    `threat.burning`, half the fire's damage each turn), `extinguish`.
  - **Cold:** `cold-interval` (every five minutes: CON × 5 or 1 CON; at CON 1, 1D8 HP), `warm-up`
    (1 CON a minute back).
  - **Hunger and thirst:** `starvation-week` (CON × 2 or Survival: failed, 1D2, 1D4, 2D4… CON),
    `fed`; `thirst-day` (failed, 1D4 STR and 1D4 CON), `water-day` (1D2 of each back).
- **`conditions.yaml`**: conditions in combat (4.1, 4.2.2) and what creatures inflict.
  - **The conditions:** prone, pinned, held (a Ghoul worrying, a Shoggoth engulfing), stunned,
    paralyzed, −20% for a few turns after a paralysis (`condition.penalty`, on every test), a
    venom's turns to its onset, a coma, a blighted place.
  - **`creature-hit`:** a creature's hit beyond its damage: knocked down, pinned, worried, engulfed
    (dodged: unaffected), a Leng Spider's venom (stunned, onset in 1D6 turns), a Mi-Go lightning
    gun's paralysis, The Colour's corrosive touch (1D6 HP and WP).
  - **`condition-turn`:** a hold's toll (1D4 HP; engulfed, 1D6 SAN too), a CON × 5 test against a
    stun, another against a paralysis (then −20% for 1D20 turns), and the venom's onset (a CON × 5
    test, failed: a coma).
  - **Getting free:** `escape` (4.1.6: STR × 5 or Unarmed Combat, the better, opposed by the
    holder's chance), `stand-up`, `clear-conditions` (the fight over).
  - **Stun:** `take-damage` stuns after a stun attack (`stun`) or a hit taking half the current HP
    (4.2.2); electricity goes through the armor worn.
  - **The Colour's blight** (`set-blight`, `blight-week`: 1D4 SAN): no HP from `recuperate`, 1D4 WP
    at most from a night's sleep.
- **`mythos.yaml`**: the Mythos's powers on a character, the target's part of the rituals:
  - `resist-mind-control`: Dominate Will, Body Swap, Erase Memories or a call; an opposed POW × 5
    test. Body Swap opposes POW less the SAN the earlier swaps took (no test at 3 or less) and
    costs 0/1D6 SAN; Erase Memories gives no test after a critical activation. Dominate Will:
    unmasked on a critical, resisted for 1D6 WP, or taken over 1D10 minutes (hours after the
    caster's critical or the target's fumble).
  - `annihilation-strike`: Lethality 10% (20% after a critical) through any armor. Not slain, the
    POW × 5 test sets the damage from the roll's dice (half and 1D4 WP, the sum, 1 HP, twice the
    sum; doubled after a critical); 1/1D10 SAN.
  - `ritual-harm`: 2 HP per WP through a direct link, 1 through an indirect one, doubled after a
    critical; CON × 5 (+20% treated) halves it, a critical breaks the link.
  - `ritual-healing`: HP up to the WP, a year of age each; `bind-entity`: an opposed POW × 5 test or
    1 POW sacrificed; `brain-cylinder`: a consciousness carried off, 1D4/1D8 SAN.
  - `reanimated`: brought back by the Elixir of Life, 1D8/1D20 SAN; `ancestral-bond` (Forge
    Ancestral Bond), on the descendant come of age: an Individual Bond with the ancestor at half
    its CHA; `rift-dissociation` (the Open Dimensional Rift used often): a Luck roll, failed, an
    entity of the rift shadows the character (`mythos.haunted`); `mythos-clear` lifts it, or the
    mark of Aklo Sabaoth (`mythos.marked`), the Hound of Death (`mythos.hunted`) or the formed
    shadow (`mythos.shadowFormed`), when the Game Moderator says.
- **`rituals.yaml`**: the `ritual` type, a ritual learned a copy. `learn-ritual` (after the time
  of study): a SAN test that must fail to learn it, then the study's SAN loss (a success costs
  nothing and teaches nothing); an Elaborate ritual (months or years of study) adds 1% to
  Unnatural. `perform-ritual`, on the copy: the Willpower sacrificed (the ritual's dice, or as
  many as the Game Moderator sets where the entry gives a rule), POW sacrificed for good (10 WP
  each), the Ritual Activation Test (a roll above SAN activates it, matching digits above it a
  critical success, matching digits under it a fumble), on a failure abandon (half the points
  back) or force it (1 POW), then the SAN loss (the ritual's, or the one the Game Moderator sets
  for a failure), with the Breaking Point. Each ritual names its `effect` (healing, annihilation,
  banish, body swap, domination, ward, erase memories, harm, unnatural, summon, contact, vision,
  reanimate, resurrect, ancestral, rift, reveal, prolong, foresight, koth). On the caster,
  `perform-ritual` plays its part: Music of the Spheres adds the SAN lost to Unnatural; a fumbled
  Inflict Harm costs as many HP as the WP invested; a fumbled Annihilation strikes the caster;
  Aklo Sabaoth invoked marks the caster for good; See Through the Ages fumbled brings nightmares
  (the next sleep needs a SAN test), a critical lets the caster pick the moment (in the
  outcome). Its costs follow the options: the Dho-Hna Formula by distance (1D4, 1D6 or 1D10 WP;
  a journey twice the WP and 1D10 SAN, a gaze 1D4, 1D6 at another world), the Sign of Koth
  against every kind (2D6 WP, 1D6 SAN), Essential Saltes reversed (1D4 SAN), Prolong Life with a
  human (1D10 SAN), the SAN doubled for kin or an Individual Bond. Prolong Life's outcome gives
  the life gained (an animal, a month per 10 HP; a human, a year per 10 years left; doubled on a
  critical) or lost to a fumble; the Powder of Ibn-Ghazi's and the Voorish Sign's, the turns the
  invisible is seen (10, 1). The target's part is `mythos.yaml`'s.
- **`lore.yaml`**: the `tome`, `artifact` and `cult` types. Researching the Mythos (9.1): before
  its study, a tome needs an Immersion test (`immersion-test` on its copy; `account-immersion`
  for another account, its potential Unnatural gain given): Unnatural × 10, less 0, 10, 20, 30 or
  40 by the Unnatural it may give (a tome's: its study's highest SAN loss, the other version's if
  read). Unnatural at 0, the researcher is unconvinced and nothing changes; failed, the account is
  gibberish to them for good; a critical, obsessed (half the time); its outcome is the copy's
  `immersion` state. `research-gain` is the Game Moderator's reward: a skill's copy gains points
  (1D4 to 1D10 to a knowledge skill, up to +15 in Unnatural; Maximum SAN follows). Finding and
  reading an account (Foreign Language, Occult, History…) are skill tests, its time the Game
  Moderator's. A tome is carried; `study-tome`, on its copy once its study is finished (by a
  reader immersed in it; a glimpse needs no immersion), costs its SAN loss without a test (or the other version's, where
  the entry gives two: the Necronomicon in English or not) and adds as many percentiles to
  Unnatural; its rituals are listed, each then learned with `learn-ritual`. Its other benefits,
  as `bestiary-import.mjs` reads them from its entry:
  - **Skills raised:** Occult (+5 or +10), Science and Medicine (+10 each, Dr West's notes),
    Regional Lore for the Dreamlands (+10, +15 for the Brick Cylinders), Dreaming (+10, the Book of
    Azathoth). The copy raised is picked (a typed skill's specialty).
  - **The SAN test after the study:** failed, a disorder (Azathoth's Nightmares, Punish the
    Persecutor, Blurred Reality: 3 disorders of their own, `content/disorders/`; the King in
    Yellow's obsession) or an obsessive motivation (the result says it; the player writes it).
  - **Other version only:** the Pnakotic Manuscripts' and the Books of Hsan's benefits apply to
    their Dreamlands version.
  - **The Nameless Book** teaches See Through The Ages, its study's SAN lost too; studied, every
    loss of 2 SAN or more activates the ritual by itself (`lose-sanity` runs `nameless-vision`:
    1D4 WP, then 1D4 SAN, which calls no other vision).
  - **A glimpse into the Book of Azathoth, unsigned:** 1D4 SAN (as much Unnatural), nothing else.
  - **What follows the scholar:** the copy remembers the study (`studied`). The Necronomicon's
    devouring things are `curse-check` (a D100 of 50 or less: one manifests) each time the
    character loses control; the Liber Damnatus' shadow follows the reader (`mythos.shadowed`) and
    takes solid form at their next Breaking Point (`mythos.shadowFormed`, until destroyed).

  An artifact is carried; `use-artifact` needs no learning and no activation test: its Willpower
  dice (or as many as the Game Moderator sets), then its SAN loss, without a test or as a SAN test
  where the entry gives two (the Mi-Go brain cylinder's 0/1D4). Some differ:
  - the communication implant's SAN loss is paid once, at the implantation;
  - the Deep Ones' tiaras cost an initiate (`initiate`) no SAN;
  - `artifact-night` is the Cthulhu idol's night near it, a SAN test whose losses are the
    dreams';
  - the Jade Soul-Amulet, activated, summons a Hound of Death that hunts its owner
    (`mythos.hunted`, until it is slain).

  The Shining Trapezohedron's and the Silver Key's gates are the rituals they allow (the Dho-Hna
  Formula); the Haunter of the Dark's manifestation is the Game Moderator's.

  On the subject's side (`mythos.yaml`): `brain-cylinder` (1D4/1D8 SAN), and the Great Race's
  apparatus, a source of `resist-mind-control`. A cult is its text.

- **`pursuit.yaml`** (3.6): a chase, `start-pursuit` (the character's side, pursuer or quarry, and
  the wins needed, 1 to 3), `pursuit-test` (an opposed test of the two sides' chances, each with
  its advantage, +20% or +40%; one side always wins, both failing the lower roll; a critical
  counts two wins, a fumble two failures; wins cancel out, `pursuit.score`; at the wins needed,
  escaped, caught up, caught or lost them; seeking an edge, won, +20% to the next roll, +40% on a
  critical; an attack instead, the other side wins the exchange), `end-pursuit`.
- **`fatigue.yaml`** (3.7): `exhaustion` (exhausted, −20% to every test, and 1D6 WP; again, 1D6
  more), `take-stimulant` (the penalty offset for 1D6 or 2D6 hours, no sleep meanwhile, each
  dose after the first 1D6 WP), `stimulant-wears-off`, `sleep` (a full night: 1D6 WP, none while
  an addiction goes unfed, exhaustion, sickness and doses gone; after temporary insanity or a new
  disorder, a SAN test first, +20% sedated, failed the character wakes in terror: no Willpower,
  still exhausted, sick after a sedative, −20% until a full night's rest).
- **`downtime.yaml`** (8.2): the personal pursuits, SAN gained up to Recovery SAN, most letting a
  Bond lapse (−1, picked; `neglect-bond`): `fulfil-responsibilities` (an Individual Bond: a SAN
  test, the Bond +1D6 up to CHA, +1 on a failure, a critical +1 SAN, a fumble the Bond −1D4 and 1
  SAN), `replenish-resources` (the check boxes erased), `gain-favour` (a Community Bond: a SAN
  test, then a D100 above the Bond × 5 raises it by 1, 2 on a critical; a fumble −1D3 and 1 SAN),
  `back-to-nature` (a SAN test: +1D4, 4 on a critical, +1 on a failure, −1D4 on a fumble),
  `new-bond` (CHA × 5: an Individual Bond at half CHA or a Community Bond at half the Resources
  rating, another Bond strained, −1D4 or −1), `therapy` (the listener's Psychoanalyze, halved if
  the account sounds delusional; truthful +1D6 SAN, 6 on a critical, else 1D4, 4; a fumble −1;
  talking it out, two rolls that must both succeed, +1D3 or 1D2; a critical, two talking it out,
  cures a disorder picked, marked `cured`, with a Bond with the listener, half CHA or +1D4, and
  another Bond strained; a cured disorder has no episodes and comes back if the SAN test fails
  when the next disorder is gained), `train-skill` on a skill's copy (a failed test +3D6%, 99 at
  most; a skill at 0% with no base needs a trainer; never Unnatural) and `train-stat` (a failed
  test × 5, +1, 18 at most), `personal-motivation` (a SAN test: +1, 1D4 on a critical, −1 on a
  fumble). Exhaustion and a sedative's sickness weigh on every test (`fatigue.penalty`,
  `checks.yaml`); temporary insanity and a new disorder make the next sleep need a SAN test.
- **`display.yaml`**, **`identity.yaml`**, **`tags.yaml`**: the sheet's field and action groups,
  the free text (name, age, home, motivations, disorders, equipment), the tags.

### Content (`content/`)

From `scripts/extensions/lovecraft-jazz-age/srd-import.mjs`, which reads the SRD's Markdown: the 44
skills of the base ratings table with each one's description, the 11 Jazz Age archetypes, the
example weapons (20) and armor (3, and the military gas mask); and the Bond item. The 14 sample disorders (`disorders/`: what
triggers the episode, its effect) are written by hand, their text from the SRD
(`i18n/en/disorders.yaml`). So are the SRD's 7 poisons (`poisons/`) and 5 diseases
(`diseases/`), their text in `i18n/en/threats.yaml`. Run it again after changing the SRD:

```sh
node scripts/extensions/lovecraft-jazz-age/srd-import.mjs
```

From `scripts/extensions/lovecraft-jazz-age/bestiary-import.mjs`, which reads the Open Cthulhu
Mythos' Markdown (`sources/supplements/open-cthulhu-mythos/`): its 21 rituals and the 5 summonings
of one entity that Summon Entities gives as examples (Night-gaunt, Winged Servant, the Dark Man,
Shoggoth, Star Spawn: each learned on its own, at its own cost), each with its study and activation
costs and its text; its 40 entries and the Elder Zoogs as 41 creatures; their attacks as 45 natural
weapons (`natural-attacks/`, one per name, chance aside, damage or Lethality and armor piercing);
the 4 skills only creatures have (`creature-skills/`); and its 14 tomes (their study's SAN loss, a
second version's, the rituals they hold), 8 artifacts (their Willpower and SAN costs, the rituals
they allow) and 8 cults, each with its whole entry as its description. A creature's description is
its whole entry: its status from the quick reference tables, its text, its size, movement, how
Lethal damage affects it, its attacks and skills as written, its special abilities, its SAN loss,
its Yog-Sothothery and quotations (the Cthulhu worshippers' chant, which holds a name the Mythos
reserves, is "[…]" where they quote it). What a sheet can't hold stays text: the Great Race's
knowledge skills at 80%, the Mi-Go's lightning gun, the Night-gaunt's clasp, the Polyp's wind blast. It also reads what the sheet
plays: each ritual's `effect`, each creature's resistance to Lethal damage, traits and sensitivity
to light (`rules/creatures.yaml`), each tome's benefits and each artifact's peculiarities
(`rules/lore.yaml`).
Run it after `srd-import.mjs`, then `--check` builds each creature with the engine and compares its
sheet with its entry (all 30 match); format the pack after it (the import writes plain YAML):

```sh
node scripts/extensions/lovecraft-jazz-age/bestiary-import.mjs
node --import tsx --conditions @opencharacter/source scripts/extensions/lovecraft-jazz-age/bestiary-import.mjs --check
npx oxfmt packs/lovecraft/jazz-age
```

`examples/characters/extensions/jazz-test.yaml` is a character made by the random start;
`lovecraft-jazz-age-mx0iotmx.yaml` one made in the sheet by the guided start, still being created;
`jazz-deep-one.yaml` a Deep One made by the creature start; `jazz-occultist.yaml` a character of
the random start who acquired the Necronomicon, studied it (its SAN lost, as much Unnatural) and
learned the Elder Sign.

### Not yet modelled

What the SRD leaves to the Game Moderator or to the players' story: suppression (named, not
described), combat during a chase (its attacks are the combat actions), the episodes the Game
Moderator plays out (amnesia, paranoia, fugue…), permanent insanity's forms, the downtime
vignette's "what changed", the time a Mythos account's study takes, the knowledge the tomes give,
what the rituals' visions, contacts, journeys and raised dead bring (Aklo Sabaoth's truths, the
Dho-Hna Formula's or the rift's destinations and the POW they may take, the Essential Saltes'
raised, the Voorish Sign's other uses, the Haunter of the Dark), Banish's toll (the Game Moderator
sets the WP), and the creatures' abilities that are only story (flight, telepathy, shape
shifting, invisibility, camouflage, a Moon Beast's leap, a Leng Spider's eggs, The Colour's
growth and aging, the Hound's curse: their text). Prolong Life's years don't change the age (it
is text; the outcome gives them). Inflict Harm's later turns or days are each a new
`ritual-harm`, the pinned target's +20% is the attack's "target still". A drug's frequent use is
not counted: the addiction badge shows while the character is under it.

## The Jazz Age sheet

**`jazz.ts`** (port 5182) is the Jazz Age sheet: one page with two modes, Create
(`jazz-create.html`) and Play (`jazz-play.html`), switched in its header, as the first edition
fantasy sheet's ([below](#the-first-edition-fantasy-sheet)): each mode its page, framed and kept
loaded, the character the server's session passed from one to the other. The server is the
universal tools' (`universal-lib.ts`) with the routes of `jazz-lib.ts`: `/api/data`, the pack's
items the pages list (creatures with their status, rituals, tomes, artifacts, cults, weapons,
armor, skills, archetypes) with their names and fields, and `/api/item`, one item's description.
It lists the characters of `examples/characters/` that use `lovecraft-jazz-age` and saves to
`extensions/`. The universal sheet still opens the pack too.

- **Create** (`jazz-create.html`): a new character, then the guided, random or creature start (the
  creatures in a table: name, status, size, STR, CON, POW, Hit Points, Armor, the SAN loss to
  witness them, filtered by name and status); each pause as a form (a choice, the stats' points or
  rolled values to place); after a guided start, the Bonds to name (individual or community) and
  the typed skills' specialties, then Finish the creation; the identity; the character as it
  stands (stats at × 5, Hit Points, Willpower, SAN and Breaking Point, the skills above their base,
  Bonds, rituals, equipment), a preview while a choice is pending.
- **Play** (`jazz-play.html`):
  - the character (archetype, upbringing, home, disorders; a creature: its status, size, the SAN
    loss to witness it, its description on demand); states as badges (unconscious, Breaking Point
    reached, breakdown…); the stats (a click: a test at × 5, at the difficulty of the header; with
    the header's "opposed by" above 0, an opposed test against that chance, skills too);
    Hit Points, Willpower, SAN, Breaking Point, Maximum and Recovery SAN, Unnatural, disorders,
    the damage bonus, armor, Resources; a Luck roll and a Resources test;
  - Sanity: a SAN test (its two losses; "project onto" a Bond picked beside it; temporary
    insanity's stance), Repress insanity (the same Bond; temporary insanity or an episode),
    Witness a creature, SAN lost without a test (the trauma and stance too) or regained;
    temporary insanity (its stance and turns left, Turn passes, Over, Talk down with the
    helper's Psychoanalyze, Insane insight); the disorders (each with what triggers its episode,
    what the episode does, the episode as a badge, its text, its actions: Face the trigger,
    Episode, Episode over, Feed it, 24 h without, Remove), Gain a disorder (named for the case),
    the intoxication; the header's test kind (concentration, social…) for the episodes' effects;
    badges for temporary insanity, an episode, intoxication and the disorders to choose;
  - combat: each weapon with its skill or chance, its damage or Lethality and armor piercing,
    Attack (with the combat options below the table: the bonuses as boxes, range, visibility, the
    target's movement, the attacker's condition and the shot as lists; a selective-fire weapon's
    mode on its row, its single shot's damage), Damage (a critical hit doubles it, a flesh wound
    halves it), Drop; concentrated fire's terror (the optional rule: attackers, hits, a
    critical); damage taken (armor piercing, ignoring armor,
    lethal; the protection: exposed, behind cover with its Armor, huge with a Lethality, fragile,
    transcendent), a structure or a vehicle damaged, and damage dealt without a weapon on the
    sheet; the log leaves out the flags that are off; healing, recuperating, Willpower spent
    and regained; exhaustion, a stimulant (common or hard) and its wearing off, a full night's
    sleep (sedated or not);
  - pursuit: the side and the wins needed, Start, the chase's state (ahead, behind, the edge),
    the skill to roll (Athletics first), both sides' advantages and the other side's chance, the
    exchange (chase, seek an edge, attack instead), Chase roll, End;
  - the skills above 0%, best first (a click: a test), each with its check box (✔ after a failed
    test or attack; a click puts or erases it), and End of the session (+1D4 to each checked
    skill, one die each); the Bonds, ±1;
  - downtime: the Bond it is about (Fulfil responsibilities, Gain favour), Back to nature,
    Personal motivation, Replenish Resources, a New Bond (named, community or not), Train a skill
    (with a trainer) or a stat, Therapy (the listener's Psychoanalyze and name, talking it out,
    the truth, taken for delusions); the Bond that lapses is asked for; badges for exhaustion, a
    stimulant, a sedative's sickness and a sleep that needs a SAN test;
  - a creature: its resistance to Lethal damage and traits, the light (its penalty), Regenerate,
    A minute in sunlight, A turn inside an Elder Sign, Feast on corpses; damage taken also takes
    a stun attack and its source
    (puncturing, electricity, not a weapon), a critical hit and the Lethality and attack rolls (0:
    rolled); the attack's frenzy; Conditions: Hit by a creature (the effect, dodged), A turn under
    the conditions, Escape (the holder's chance), Stand up, Conditions over; the conditions as
    badges; under Exhaustion and sleep, the blighted place and A week in the blight; Other
    threats: Brave a terror or Go to ground, Poisoned (a poison or a Lethality, hospitalized, an
    antidote), Catch a disease (persistent or not; each one caught with An interval, or
    Resurgence? when dormant, and Cured); an armor's Put on or Take off; Fall, Impact, a turn
    in the fire or burning, Put out, a turn suffocating, the cold and warmth, hunger and thirst;
  - the rituals known, their costs, their effect and text, Perform (Willpower or POW sacrificed, abandon or
    force a failed activation, the SAN loss of a failure), and Learn a ritual (a tome's on the
    sheet first); researching the Mythos: another account's Immersion test (the Unnatural it may
    give) and the Research reward (a skill's copy, its points); the Mythos powers on the character: Resist a mind taken over (the source, the
    caster's POW, the SAN lost to earlier swaps, a critical activation), Struck by Annihilation,
    Harmed by a ritual (WP, link, critical, treated, no longer resisting), Healed by a ritual,
    Bind a summoned entity (its POW, or 1 POW sacrificed), Carried off in a brain cylinder,
    Reanimated by the Elixir of Life, Unmoored in time, the rift's entity gone, Aklo Sabaoth's
    mark lifted, the Hound of Death slain, the shadow destroyed, a Bond with the ancestor (its name and CHA); a ritual's own options on its row
    (Dho-Hna's distance and journey, the Elder Sign in the air, Koth's every kind, Saltes reversed, Prolong Life's sacrifice,
    its HP or years, kin or a Bond); the marks as badges (marked, shadowed by the rift, hunted, a
    shadow following or formed, an addiction likely); an opposed test from the header on a skill
    checks it when failed; the Great Race's apparatus among the sources of a mind taken over;
  - armor, tomes (their immersion, the Immersion test until it is taken, Study, the other version, a glimpse unsigned; the pick of the skill raised;
    what the study gives and what follows; "Lost control: devouring things?" once the
    Necronomicon is studied) and artifacts (Use, as an initiate; A night near it, the Sanity
    section's losses), their text; Acquire a weapon,
    an armor, a tome or an artifact; other equipment as free text (`identity.equipment`, a box
    under it, saved as typed); the log of the rolls and what they changed.

## The first edition fantasy pack (`packs/ogl/1e`)

Pack ID `ogl-1e`, version 0.1.0, spec 0.4.0, licensed under OGL 1.0a. It models a first edition d20
fantasy game's OGL Reference Document; its chapters are in
`scripts/extensions/ogl-1e/sources/rules/`. The game mechanics are Open Game Content; the
trademarks, proper names (characters, deities…), places and the like are its publisher's Product
Identity: the pack, its ID and its sheet carry a generic name, the trademarks appear only in the
section 15 notices the license requires, and the pack holds no proper name (`pack.yaml` and
`LICENSE` hold the license, section 15 with the pack's own line, and the Product Identity and Open
Content statements).

It holds the first six lots: the core of a character, its combat and equipment, its feats, its
class features and racial traits, its spells, its magic items, and the prestige and NPC classes;
its own sheet pages; and the bestiary, its creatures computed by the same rules as a character
([below](#lots)).

### Rules (`rules/`)

- **`core.yaml`**: the six ability scores (`base`, generated or bought, with the increases; `score`,
  with the race's modifiers and the best enhancement bonus; `mod`), the character level (the
  classes' levels), the slow, medium and fast experience tracks, hit points (the hit dice rolled,
  Constitution each level, the favored class's), nonlethal damage, disabled, dying (below 0) and
  dead (at minus Constitution), staggered and unconscious; a feat at every odd level plus the
  race's, an ability increase every 4th level; identity and gold. The nine sizes (Fine to Colossal,
  `size.index` for the tables); an ability a creature lacks (`abilities.con.none`: its modifier 0);
  an undead adds its Charisma to hit points and Fortitude, a construct gets hit points by size. The
  `race` type sets size and speed, and lists the languages it speaks and the bonus languages it
  chooses from; the `language` type, one copy a language spoken (Druidic secret); the `class` type,
  one copy a class with its level, adds its base attack bonus (full, three quarters, half) and saves
  (good 2 + level/2, poor level/3) across classes, its skill ranks (state `ranks`, gained level by
  level, so a later Intelligence increase gives none back) and its favored class bonuses
  (`favoredHp`, `favoredSkill`). An NPC class (`npc`) is a class like the others; a prestige class
  (`prestige`) has its good saves +1 at 1st level, poor ones (level + 1)/3, and its levels in
  `castingLevels` add a spellcasting level. A creature type (`creatureType`, the bestiary's racial
  Hit Dice) is a class never offered to a character, up to 60 levels, its good saves per copy
  (`perCopy`: an outsider's two are its own).
- **`skills.yaml`** (generated): 35 skills, each with its ranks (never above the level), a
  class skill flag (set by the classes) and its bonus: ranks, the ability modifier, +3 in a class
  skill with a rank, the armor check penalty where it applies, the size bonus to Stealth and
  Fly, the race's bonus. A trained-only skill without ranks is tagged `untrained`. The ranks
  spent never pass those the classes give (`skill-ranks-spent`).
- **`combat.yaml`**: base attack bonus, the three saves (with the best resistance bonus), the size
  modifier (Fine +8 to Colossal −8; a Tiny or smaller creature, or one without Strength, makes its
  combat maneuvers with Dexterity), Armor Class (the armor and shield worn; natural armor,
  deflection and dodge from items, feats and class features; the maximum Dexterity bonus, the
  armor's or the load's, the lower; the check penalty, the higher), touch and flat-footed, CMB and
  CMD, initiative, speed, melee and ranged attacks, the extra attacks of a full attack;
  `saving-throw` and `combat-maneuver` (a natural 20 succeeds, a natural 1 fails), `attack-roll` (a
  natural 1 misses, a roll in the threat range that hits threatens, confirmed by a second roll
  against the AC), `initiative`, `take-damage` (lethal or nonlethal), `heal`.
- **`equipment.yaml`**: the `weapon` type (simple, martial or exotic; unarmed, light, one-handed,
  two-handed or ranged; damage for a Small and a Medium wielder, threat range and multiplier, range
  increment, ammunition; held in the main hand, both hands or the off hand), the `armor` type
  (light, medium, heavy, shield, tower: bonus, maximum Dexterity, check penalty, arcane spell
  failure) and `gear`, costs in gold and weights in pounds. The proficiencies (all simple, all
  martial, the weapons listed; armor by category, shields, tower shields) come from the classes and
  races. The armor worn sets AC, the maximum Dexterity bonus, the check penalty and the spell
  failure; medium or heavy armor, or a medium or heavy load (Table 7–4, by Strength and size), slows
  30 ft. to 20 and 20 to 15 (dwarves: never). Armor without proficiency puts its check penalty on
  attacks. The unarmed strike is a standard copy of every race (a creature, without one, fights with
  its own attacks). A creature's natural attack is a weapon of the `natural` category, primary
  (Strength, 1.5 times as the only one) or secondary (−5, −2 with Multiattack; half Strength),
  proficiency needless. `weapon-attack`, on each weapon: Strength in melee, Dexterity at range or
  thrown; −4 without proficiency; −5 for each attack after the first of a full attack; two-weapon
  fighting (−6/−10, −4/−8 with a light off-hand weapon); −2 a range increment; the threat range and
  confirmation; the damage (Strength ×1.5 two-handed, ×0.5 in the off hand, a bow's penalty only,
  the sling's whole; the dice and bonuses again for each multiple of a critical). `acquire-item`
  (paid from the gold, or found) and `drop-item`. With the feats: Weapon Finesse, Weapon Focus and
  Greater (+1 each), Weapon Specialization and Greater (+2 damage each), Improved Critical (the
  threat range doubled), Critical Focus (+4 to confirm), Two-Weapon Fighting (−4, or −2 with a light
  off-hand weapon), Double Slice, Improved Unarmed Strike (lethal), Precise Shot; and the options
  Power Attack and Deadly Aim (−1 attack, +2 damage, a step more every 4 points of base attack;
  Power Attack's damage ×1.5 two-handed, ×0.5 off-hand), Point-Blank Shot (+1/+1), Rapid Shot (−2),
  Vital Strike (the dice again, not multiplied).
- **`feats.yaml`**: the `feat` type and its prerequisites as data (ability scores, base attack
  bonus, fighter, character and caster level, the feats needed, all or one of them, a
  proficiency, a class feature, skill ranks, critical feats); what they read (each class's
  level, a caster level until the magic lot, the class features by level); the defensive
  options (fighting defensively, total defense, Combat Expertise: their attack penalty and
  dodge AC); each maneuver's bonuses (Improved and Greater feats, +2 each to the check and to the
  defense); attacks of opportunity (Combat Reflexes).
- **`feat-slots.yaml`** (generated): one choice a feat the level and race give (a feat at every
  odd level, the human's bonus one), each feat eligible when its prerequisites are met and not
  held yet unless it can be taken again; the starting class's feats recommended first, then
  those not held. The fighter class has the same choice for its bonus combat feats (1st level
  and every even level). A feat with a target asks it: a weapon (Weapon Focus, Improved
  Critical, Martial and Exotic Weapon Proficiency…, the weapon wielded first), a skill (Skill
  Focus, +3, +6 with 10 ranks), a school. The slots open by `feats.gained`, the count of feats
  the creation and each level-up set: a choice's condition reads only input fields.
- **`class-features.yaml`**: the `feature` type (each class grants its features at their level, with
  their description) and the `classOption` type (what the classes' choices offer); the daily
  resources (rage and performance rounds, channel energy, lay on hands, smite evil, wild shape, ki,
  stunning fist: a day's, spent, left) with `use-resource`, `channel-energy` (its dice and DC),
  `lay-on-hands` and `rest` (8 hours: everything renewed, the spell slots and prepared spells too, a
  hit point a level); the saves against fear, poison, disease, spells, enchantments, illusions,
  traps and fey (`saving-throw`'s `against`); AC against traps and giants, attack against hated
  foes, damage reduction, spell resistance, vision. By class level: rage (a toggle: +4 Strength and
  Constitution, +2 Will, −2 AC; greater and mighty rage), fast movement, trap sense, damage
  reduction, indomitable will; bardic knowledge, inspire courage (a toggle: attack, damage, saves
  against fear); channel energy; nature sense, resist nature's lure, wild empathy; bravery, armor
  training (maximum Dexterity, check penalty, speed in medium and heavy armor), weapon training by
  group, armor mastery; the monk's AC bonus (Wisdom, +1 every 4 levels, unarmored and unencumbered),
  unarmed damage by level and size, fast movement, maneuver training, still mind, ki, diamond soul;
  smite evil (a toggle: attack and AC + Charisma, damage + level), divine grace, lay on hands;
  track, the first favored enemy's and terrain's bonus; sneak attack (an option of the weapon
  attack, its dice not multiplied), trapfinding. Racial traits: vision, the dwarf's hardiness and
  stability, the elves' and half-elves' resistance to enchantments, the gnome's to illusions and its
  obsessive skill, the halfling's against fear, defensive training, hatred.
- **`magic.yaml`**: the `spell` type (its school, its level on each list: bard, cleric, druid,
  paladin, ranger, sorcerer/wizard) and each spellcasting class's magic (since lot 14): its
  ability, caster level (a paladin's and ranger's less 3), highest spell level, concentration,
  save DCs (10 + spell level + modifier), arcane spell failure (a bard casts freely in light
  armor); the casting class tracked (the highest-level one) for what reads one caster level. A spell on the sheet is a copy: a sorcerer's or bard's
  known spells and a wizard's spellbook come from the class's choices, a cleric, druid, paladin
  or ranger adds the spells they prepare from the whole list (`add-spell`, any caster can note a
  spell found too). On each spell: `prepare-spell` and `unprepare-spell` (prepared casters, no
  more than the level's spells a day), `cast-spell` (a prepared spell, or a slot of its level for
  the spontaneous casters; cantrips and orisons at will; a d100 against the arcane spell
  failure; its DC and caster level). `rest` (`class-features.yaml`) renews the slots and the
  prepared spells.
- **`spell-slots.yaml`** (generated): the spells a day by spell level (Tables 3–3 to 3–17,
  written in the import: the Markdown mixes their columns), with the cleric's domain slot and the
  bonus spells of the ability (none while it is below 10 + the spell level); the spells
  prepared, cast and left; the spells known of the sorcerer and the bard. A constraint per level:
  no more spells prepared than the spells a day.
- **`magic-items.yaml`**: the `magicItem` type (its category, body slot, price, weight, caster
  level; for an item that comes in steps, its bonus range and the copy's `bonus`, set by
  `set-item-bonus`), one item worn a slot and two rings (`one-item-a-slot`), `use-magic-item`
  (a potion or scroll used up, a wand's charge spent), `acquire-magic-item` (bought from the
  gold, or found). The common items' numbers are their effects, the best of a kind counting
  (enhancement to abilities, deflection, natural armor, resistance to saves, armor bonus):
  ring of protection, cloak of resistance, amulet of natural armor, bracers of armor, the
  belts and headbands, and the skill items (boots and cloak of elvenkind, eyes of the eagle,
  rings of climbing, jumping and swimming…). Masterwork and magic weapons and armor are their
  copies' state, `improve-item` (`equipment.yaml`): +1 to hit for masterwork, the enhancement
  bonus to attack and damage, or to the armor's or shield's bonus, the check penalty 1 less.
- **`checks.yaml`**: `ability-check` and `skill-check` (a d20 plus the bonus, against a DC
  when given; a trained-only skill without ranks: `untrained`).
- **`creation.yaml`**: `create-character`, guided: the race, the class (the favored class), the
  alignment (one the class allows: a barbarian any nonlawful, a druid any neutral, a monk any
  lawful, a paladin lawful good), then a step tagged `creation.identity` where the sheet asks for
  the name, age, height, weight and deity (free text, which no step can ask for); the ability
  scores (point buy at 10, 15, 20 or 25 points, each score from 7, or 4d6 drop the lowest, 3d6,
  2d6 + 6 placed at will), the race's +2 where it has one, then `start-class`: the favored class
  bonus, the skill ranks (one at most a skill, the class's first recommended), the languages (the
  race's, then a bonus language a point of Intelligence modifier and a rank of Linguistics, from
  the race's list, any but Druidic for a human or half-elf), the first hit die at its maximum, the
  starting wealth (the class's dice × 10 gp), the class's starting kit (or all the gold), a free
  outfit, the feats (and a fighter's bonus feat), full hit points.
  `create-random-character`: 4d6 drop the lowest placed by the class's priorities, a random race,
  class, alignment and bonus languages, every other pick recommended.
- **`creatures.yaml`**: the `creature` type (CR and XP, alignment, size, creature type and
  racial Hit Dice, subtypes, good saves, class levels, ability scores and those it lacks,
  natural armor, speeds, space and reach, senses, languages, hit points, feats and those with a
  choice, skill ranks, attacks; its own effects: racial skill bonuses, AC bonuses, adjustments)
  and the `creature` start (`create-creature`): the creature picked, its ability scores, its
  racial Hit Dice as levels of its type and its class levels (which make no choices on its sheet:
  `creature.sheet`; its domains, bloodline, spells are in its stat block), its feats, ranks and
  attacks, full hit points; finished at once, for the game master to play.
- **`advancement.yaml`**: `level-up` (offered when the experience reaches the next level): a
  class held or a new one (multiclassing has no requirement), its hit die (rolled, or half the
  die + 1), its skill ranks, the favored class bonus in the favored class, +1 to an ability every
  4th level, the ranks to spend, the feat of an odd level and a fighter's bonus feat.
- **`display.yaml`**, **`tags.yaml`**: the sheet's field and action groups, the tags. The
  specialty of Craft, Perform or Profession (one skill each, its specialty noted as text, which no
  rule reads) shows once the skill has a rank; "Other languages" is free text for the languages
  learned after creation (the race's and the bonus ones are copies).
- **`conditions.yaml`**: the conditions of the glossary (blinded… stunned) as flags with their
  rounds left, and their numbers (−2 to attacks, saves and checks when sickened or shaken, −4 to
  melee and AC against melee when prone, AC and Dexterity lost when helpless, flat-footed or
  stunned…); fear's steps (shaken, frightened, panicked, cowering), negative levels (−1 to every
  d20 roll and 5 hit points each, a Fortitude save a day to shed them), temporary hit points
  (lost first, the largest kept), stable, energy resistance, immunity and vulnerability.
  `set-condition`, `frightened`, `fear-ends`, `rounds-pass` (conditions and spell effects count
  down and end), `energy-drained`, `gain-temporary-hp`, `stabilize`. Damage (`combat.yaml`) goes
  through energy resistance, damage reduction and temporary hit points; nonlethal damage past the
  maximum hit points becomes lethal; ability damage, drain and penalties lower the score; age's
  modifiers (middle, old, venerable) apply. The situational modifiers of an attack (flanking,
  charging, higher ground, squeezing, underwater, a prone, helpless, pinned or defenseless
  target, cover and concealment, aid another) are the pack's `situational` choices.
- **`buffs.yaml`**: the `buff` type, a spell's effect on the character (its caster level, rounds
  left, the amount rolled), its bonuses by type (morale, luck, competence, insight, sacred,
  profane: the largest of each type counts) to attack, damage, saves, skills, checks and AC,
  its penalties, its size change, speed, concealment, extra attack and polymorph (one at a time).
  `receive-buff` (the same buff again replaces it; temporary hit points, the largest kept),
  `end-buff`, `healed-by-spell` (cure and inflict spells, undead reversed, a Will save for half).
  The 66 effects (bless, haste, the +4 ability spells, enlarge person, stoneskin, mage armor,
  barkskin, resist energy, beast shape and elemental body forms…) are written by
  `scripts/extensions/ogl-1e/buffs-import.mjs`.
- **`afflictions.yaml`**: the `affliction` type (poison, disease or curse: its save, DC,
  frequency, cure in consecutive saves, effects on one or two abilities, damage or drain, hit
  points, a condition). `contract-affliction` (the save, +2 DC a dose past the first),
  `affliction-tick` (each frequency: the save, the effect, the streak toward the cure, the end
  after its last time), `cure-affliction`. The 34 poisons of Table 17–2, 11 diseases and 6 curses
  come from `scripts/extensions/ogl-1e/afflictions-import.mjs`.
- **`magic.yaml`** (more): the metamagic feats (a spell prepared or cast in a higher slot, the
  feat needed), a specialist wizard's school (one more slot a level) and opposition schools (two
  slots to prepare one of theirs), Spell Focus and Greater Spell Focus in the DC, a cleric's
  spontaneous cure or inflict spell, `identify-spell` (Spellcraft 15 + the level),
  `concentration-check`, `spell-penetration`, `dispel-check`, `copy-spell` (to the spellbook:
  10 × level² gp, Spellcraft 15 + level, +2 in the specialist's school).
- **`crafting.yaml`**: `craft-magic-item`: the feat by category, the price (potion, scroll, wand
  from the spell's level and caster level; the others the item's), half of it in gold, a day a
  1,000 gp, Spellcraft 5 + caster level, +5 a requirement missing; failed, or cursed by 5 or more.
- **`environment.yaml`**: falls (1d6 each 10 ft., the first die nonlethal on a jump, water),
  falling objects, the exposures (heat, cold, smoke, starvation, thirst, holding one's breath,
  drowning, suffocation: the DC rising each check), catching fire and burning, acid, lava and
  boiling water, traps (their attack or save, Perception to find, Disable Device), breaking and
  damaging objects (hardness, hit points, size), overland travel (terrain, forced march).
- **`restrictions.yaml`**: a class's alignment and the druid's metal armor as rules issues.
- **`companions.yaml`**: the familiar's bonus to its master, and wild shape (the forms a druid's
  level allows, its daily uses, an hour a level).
- `advancement.yaml` (more): `award-experience`, the XP of a CR shared by the party.
  `class-features.yaml` (more): rest also heals a point of ability damage each and ends fatigue.
  Their English text is in `i18n/en/rules.yaml`.
- **`hazards.yaml`**: the `trap` type and the 33 sample traps of chapter 13 (written by
  `scripts/extensions/ogl-1e/traps-import.mjs`, the SRD's two-column blocks read into a table):
  `spring-trap` (a save that avoids a pit, its fall, up to four attacks or spikes against AC or
  touch AC, a save for half, that negates or that reduces the damage, empowered, its energy, its
  poison contracted, its negative levels); `design-trap` (Tables 13-3 and 13-4: the CR from the
  DCs, the attack and the damage rounded to 10, ×2 for several targets and × rounds; a magic
  trap's 1 + its spell level or its damage; the cost and the Craft (traps) DC). Cave-ins and
  avalanches (`buried-zone`, `buried-minute`, `dig-out`), brown mold, green slime and yellow mold
  (`dungeon-growth`), altitude (`altitude`, acclimated or not), forest fires (`forest-fire`); the
  wind and the weather (`env.wind`, `env.weather`, `env.ice`): ranged attacks, Perception, Fly
  and Acrobatics penalties, `wind-force` (checked or blown away), `storm-damage` (sandstorm,
  duststorm, lightning, tornado); getting lost (`navigate`, `recognize-lost`, `set-course`), the
  siege engines (`siege-fire`: catapults against DC 15 with the earlier misses, the ballista, the
  ram), evasion and pursuit (`pursuit`). Their English text is in `i18n/en/hazards.yaml`.
- **`mounted.yaml`**: mounted (combat-trained, military saddle, bareback), the mount's double
  move or run (−4 or −8 to ranged attacks, a situational choice), the lance's double damage on a
  mounted charge (`weapon-attack`), `ride-check` (the Ride tasks and their DCs; a failed soft fall
  1d6 and prone), `dropped-unconscious` (50 %, 75 % in a military saddle, to stay in the saddle).
- **`gamemastering.yaml`**: `design-encounter` (APL, the CR by difficulty, the XP budget, a group's
  CR), `encounter-treasure` (Table 12-5, ×3 for NPCs), the expected wealth by level
  (`wealth.expected`), `npc-gear` (Table 15-4), the cost of living (`living.lifestyle`,
  `pay-living`, the first bracket the character affords), `height-weight` (Table 7-3, during
  creation).
- `magic-items.yaml` (more): the specific cursed items and the artifacts (minor and major) as
  magic items (`cursed`, `artifact`); intelligent items (alignment, Int, Wis and Cha, communication,
  senses, powers, special purpose and dedicated power): their Ego, their price, their languages,
  `item-conflict` (a Will save against the Ego), and a negative level for a wielder whose
  alignment clashes (`negative.items`).

### Content (`content/`)

From `scripts/extensions/ogl-1e/srd-import.mjs`: the 21 languages of Linguistics; the 7 races
(ability modifiers or a +2 of the player's choice, size, speed, the racial skill and save bonuses,
the human's bonus feat and rank, their languages and bonus languages; the other traits as their
description) and the 11 classes (hit die, ranks a level, base attack and saves, class skills,
starting wealth, weapon and armor proficiencies, a starting kit, the alignments allowed, and for a
recommended start the abilities and skills first); the 76 weapons, 18 armor and shields and 153
items of gear of Tables 6–5, 6–6 and 6–9 (adventuring gear, special substances, tools and kits,
clothing; ammunition sold by the bundle). A light or heavy shield gives its bash, a weapon that
attacks only while the shield is worn (`withArmor`), and so do armor spikes and shield spikes
(spiked armor, a spiked shield); the net, which deals no damage, is gear. Table 6–6's extras, the
food and drink, mounts, their gear and transport (from the book's lists: the side-by-side tables
of 6–9 scramble them) and holly and mistletoe are gear too; lodging and services are left out,
barding priced from its armor. Belongings that are no item of the pack are free text,
`identity.possessions`, one per line; the 176 feats of Table 5–1, their prerequisites read from
the table, their benefit as their description, and the effects of about 60 of them (skills, saves,
initiative, Toughness, Dodge, proficiencies, maneuvers, Fleet, the armor and shield feats…; the
attack feats through the weapon attack). The other feats are on the sheet with their text: those
that need class features, spells or rules not modelled yet (metamagic, item creation, channel
energy), and those that change how a fight goes rather than a number (Cleave, Spring Attack,
Mobility…). The 124 class features of the 11 classes (their levels written from Tables 3–2 to 3–17,
whose columns the Markdown mixes; their descriptions from the text) and 182 class options (28 rage
powers, 17 rogue talents and advanced talents, 15 mercies, 34 domains, 10 bloodlines, 9 arcane
schools, the bonds, 14 weapon groups, favored enemies and terrains), with the classes' choices at
their levels: rage powers, rogue talents, mercies, weapon training, favored enemies and terrains by
slot; domains, bloodline, school, bonds; the monk's bonus feats (by level), the ranger's combat
style and its feats, the wizard's bonus feats; the feats a class gives (the monk's Improved Unarmed
Strike and Stunning Fist, the ranger's Endurance, the sorcerer's Eschew Materials, the wizard's
Scribe Scroll). The weapons carry their groups (Weapon Training). The 616 spells of the Spell List
(their school and levels from their header, the rest of the header and the text as their
description; 30 whose header lines the book's columns put in another spell's block have their school
and levels written in the import, and the lines of ghost sound, giant form I and ghoul touch, which
the columns scramble, put back under their headings), and the casters' choices: the sorcerer's and
bard's spells known by level, the wizard's spellbook (every cantrip, 3 + Intelligence modifier
1st-level spells, 2 more a level). It also The 5 NPC classes (adept, aristocrat, commoner, expert
with 10 class skills of its choice, warrior; written, the chapter's tables mixed). The 10 prestige
classes, their tables read from chapter 11 (base attack, saves: a good one +1 at 1st level; the
levels adding a level of spellcasting to the class the character casts with), their features by
level (80) with their descriptions, their hit die, ranks and class skills, and their requirements:
the numbers as prerequisites the sheet checks (base attack, ranks, feats, race, sneak attack, spell
levels, martial proficiency), the rest (alignment, languages, a special deed) in the class's
description. The book's "Pathfinder chronicler" is the chronicler: the name is its publisher's
Product Identity. The 313 magic items of chapter 16 (their category, slot, price, weight, caster
level, aura and text; 16 whose entry the Markdown loses written in the import), and the potion,
scroll and wand of a spell. It also writes `rules/skills.yaml`, `rules/feat-slots.yaml` and
`rules/spell-slots.yaml`, and the texts (`i18n/en/srd.yaml`). Run it again after changing the SRD:

```sh
node scripts/extensions/ogl-1e/srd-import.mjs
```

From `scripts/extensions/ogl-1e/bestiary-import.mjs`, the bestiary
(`sources/supplements/bestiary/`, Monsters A-Z): the 13 creature types (`creature-types/`: Hit Die,
base attack, good saves, skill ranks, class skills), the 12 monster feats (`monster-feats/`:
Multiattack's effect, the others as text), 111 natural attacks (`natural-attacks/`, one a kind,
damage and rank: `bite-1d8`) and 26 weapons at a large creature's damage (`creature-weapons/`), and
357 creatures (`creatures/`) with their names (`i18n/en/bestiary.yaml`). The Markdown comes from a
two-column PDF: a block's lines out of order, its title far from them, two creatures side by side in
a table. The import unfolds the tables, reads the fields by their labels into units that stay whole
(a header, a defense, statistics, an offense, a feats list), and gives each to the creature it
agrees with: XP with CR, CMB with size, Dex and size bonuses to AC, Hit Die with type, base attack
and saves with Hit Dice, the number of feats with Hit Dice (the three ages of a dragon, mixed in
their tables). AC comes from the three numbers printed (AC, touch, flat-footed), not its parts. What
the reading can't sort out is corrected by hand (`CREATURE_FIX`, each with why: a block lost or
garbled, two blocks swapped; where the text lost a line, the rules' value, said so). Then each
creature is built by the engine (the creature start): its hit points and skill ranks set so its
sheet gives the book's (a skill past what its Hit Dice allow, a racial bonus); its AC, saves,
initiative, base attack, CMB and CMD compared with the book's. All 357 give the book's numbers; for
67, a small difference (an aura, a racial bonus, a feat whose name the text lost, the book's own
way: a Tiny creature's CMB on its Strength) is made up by an effect of the item, which
`--differences` lists. Each creature's description is what surely belongs to it: its line in italics
(below its section heading, or its family's: "Elemental, Earth"; about 200 of them), the stat
block's lines that are text (aura, defensive abilities, damage reduction, immunities, resistances,
spell resistance, weaknesses, special attacks, spell-like abilities and spells, special qualities,
gear), its ecology (environment, organization, treasure) and its special abilities ("Wounding (Ex)
…"); the prose paragraphs, which the columns often mix between neighbours, are left out.

```sh
node --import tsx --conditions @opencharacter/source scripts/extensions/ogl-1e/bestiary-import.mjs --differences
```

`examples/characters/extensions/ogl-1e-test.yaml` is a dwarf barbarian made by the guided start
with every recommended pick (greataxe and leather armor, Power Attack).

The starting kits aren't in the SRD, which gives gold only: each is what the class's lowest
wealth always buys (a fighter's longsword, hide armor, heavy wooden shield and backpack), the rest
of the gold kept. Left out of the tables: the shields and spiked armor as weapons, the net, food
and lodging, mounts, transport, services, special materials. Metal armor and
shields are tagged `metal`; the druid's ban on them came with a later lot (`restrictions.yaml`).

In the class features, a new weapon group or favored enemy or terrain gives its extra +1 or +2 to
the earliest one (the book lets the player pick which). Flurry of blows (an attack option), the
familiar's bonus, the powers of domains, bloodlines and schools and the animal companion came
with later lots (below).

In the magic, each class casts on its own since lot 14 (below). The cleric's domain slot takes any spell (the book: a domain spell);
spontaneous cure and inflict spells, metamagic, a specialist wizard's extra slot and
prohibited schools, and the spells' effects are text. The spells a recommended start takes
(known, in the spellbook) are the first in alphabetical order.

A prestige class can be taken at level-up whatever its requirements: one not met is a rules
issue on the sheet. The mystic theurge advances the casting class tracked only. No
creation start offers a prestige class, and the random one no NPC class either. The magic weapon
and armor special abilities (flaming, keen…) and the special materials apply their numbers;
the random treasure tables are left out.

### Lots

1. The core (done).
2. Combat and equipment (done).
3. Feats, the fighter's bonus feats included (done).
4. Class features by level (rage, sneak attack, weapon training…) and the racial traits (done).
5. Magic: spells per day, spells known and prepared, the spells (done).
6. Magic items, prestige classes, NPC classes (done).
7. Sheet pages of its own (done).
8. The bestiary: creature types, creatures, natural attacks, monster feats, the creature start
   (done).
9. The numeric rules left: conditions, spell effects, afflictions, metamagic and schools, item
   creation, the environment, experience (done).
10. Traps, natural hazards, weather, getting lost, siege engines, pursuit, mounted combat, the
    gamemaster's tables, random height and weight, cursed items, artifacts and intelligent items
    (done).
11. The numeric rules left after that (done):
    - an affliction's onset (`onset-over` ends it; ticks wait), and the first effect at
      exposure when there is no onset; a trap's poison goes through `contract-affliction`, with
      the insanity mist's 1-round delay;
    - the harm trap leaves 1 hit point;
    - the spell effects' bonuses against fear (bless, remove fear), immunity to fear (greater
      heroism, heroes' feast: `frightened` and fear saves), protection from evil, good, chaos
      and law (`ac.vs.{foe}`, the saving throw's `foe`);
    - plant shape I to III and elemental body IV;
    - the hawk's and owl's +3 Perception by the light (`env.light`, on the Play sheet's
      weather block);
    - an intelligent item's powers and dedicated powers chosen from the SRD's tables (their Ego
      and price), and the dedicated luck power (+2 luck while it pursues its purpose);
    - a metamagic spell's name has no trailing space.
12. The granted powers and the animal companion (done):
    - 156 powers (`content/powers/`, type `power` in `rules/powers.yaml`) of the 34 domains, 10
      bloodlines and 8 schools, read from the SRD by `scripts/extensions/ogl-1e/powers-import.mjs`
      (run at the end of `srd-import.mjs`), each granted by its option (`grants:`) from its
      level: its uses a day (3 + the ability, the level, half of it, one a day, the breath's 1 to
      3…), the touch attack, the dice (by level or half of it), the energy, the healing, the
      save and its DC (10 + half the level + the ability). `use-power` spends them, `rest`
      renews them;
    - the passive powers' numbers: the energy resistances of the domains and bloodlines (and
      immunity at 20th level), natural armor, damage reduction, poison saves, the abjurer's
      resistance, the diviner's initiative, the transmuter's physical enhancement, Protective
      Faith's resistance bonus, the class skills of Nature Lore, Scholar and Deceiver;
    - `choose-power`: a draconic or elemental bloodline's energy, the transmuter's ability, for
      every power of the option at once;
    - the animal companion (`rules/companions.yaml`): its kind among the SRD's 18 starting
      animals, its effective druid level (a druid's, a ranger's minus 3, the Animal domain's
      minus 3), its advancement at 4th or 7th level, Hit Dice, base attack, abilities and their
      increases, hit points, AC, saves, attack and CMD, skill ranks, feats, bonus tricks,
      evasion, devotion, multiattack and improved evasion;
    - Play: the powers in a table (left today, Use, Choose) and the companion's block (its kind
      picked, its numbers).
13. Monsters and the last numbers (done):
    - the simple templates (`rules/monsters.yaml`, `creature.template`, their rebuild rules):
      advanced, celestial and fiendish (darkvision, resistances and DR by Hit Dice, SR of the new
      CR + 5, smite 1/day: + Charisma to hit, + Hit Dice to damage), giant and young (a size up
      or down, abilities, natural armor, natural attacks' dice a step up or down);
    - `advance-creature`: racial Hit Dice added (the type's levels, skill ranks, the average hit
      points of its Hit Die) and size categories gained (Table 14's abilities and natural
      armor); the new CR from the hit points added (Table 13) and the template's, and its XP;
    - the universal monster rules with numbers: fast healing and regeneration (`creature-turn`;
      regeneration keeps the creature alive until its weakness stops it), ferocity; 158 special
      attacks of 141 creatures (constrict, trample, rend, breath weapon, frightful presence, burn,
      powerful charge, rake, swallow whole, energy drain, stench, distraction, poison, gaze,
      paralysis, whirlwind) read from their stat block by
      `scripts/extensions/ogl-1e/monsters-import.mjs` (run at the end of `bestiary-import.mjs`,
      which now keeps the hit points line's fast healing or regeneration), each rolled with its
      DC (`use-creature-ability`);
    - the animal companion's feats, skill ranks (its skills) and tricks, checked against what
      it gains;
    - an intelligent item's spell powers: the spell named, its uses a day (3/day, 1/day, at will),
      its DC (10 + level + the item's best mental modifier); `item-power`, renewed by `rest`;
    - the summon monster trap's elemental, the meteor swarm trap's −4 after a hit and the other
      meteors' 18d6;
    - the claws' dice (1d4, 1d3 Small, 1d6 from 7th level, + 1d6 energy from 11th) and Fated's
      luck bonus while flat-footed;
    - Play: a creature's template, Add Hit Dice…, Start of turn, its special attacks as buttons;
      the companion's picks; an intelligent item's powers as buttons (their spell in Mind…).

14. Casting in several classes (done):
    - each of the seven casting classes has its own magic (`magic.yaml`, the families `caster`
      and `spellLevel`): `casting.<class>.level`, ability, caster level, highest spell level,
      concentration, DC base, arcane spell failure; its spells a day, prepared, cast and left,
      and known, by level (`spell-slots.yaml`, `spells.<class>.slots<level>.*`, generated by
      `srd-import.mjs` for every class and level); a character casts with every class it has,
      whatever their number;
    - a spell copy holds its class (`caster` state): set by `add-spell` (its `caster` parameter)
      and `copy-spell` (wizard), else the class whose choices picked it (a sorcerer's or bard's
      known spells, a wizard's spellbook), else the casting class tracked (older sheets keep
      working);
    - cast, prepare, unprepare, spontaneous casting, metamagic read the spell's class: its
      slots, caster level, DC, arcane spell failure; the concentration check, spell penetration
      and dispel check take the class (`caster` parameter, the casting class tracked by default);
      rest renews the bard's and sorcerer's slots;
    - `casting.class` and `casting.casterLevel`, `casting.dcBase`… stay, for the casting class
      tracked (feats, crafting, the universal sheet);
    - Play: one block a casting class (caster level, DC, concentration, its slots, its spells by
      level), a spell's class changed from a list (the classes casting that have it on their
      list), Add a spell asks for the class when there are several.
15. The last numeric rules of the SRD and the bestiary (done):
    - prestige classes advance two classes: a class's `castingKind` (`any`, `arcane`, `both`:
      the mystic theurge, written by `srd-import.mjs`) gives `casting.prestige`,
      `casting.prestigeArcane`, `casting.prestigeDivine`; each goes to the class the player
      picks (`casting.prestigeClass`, `…ArcaneClass`, `…DivineClass`), else the highest of its
      kind; a spell can be held by up to seven classes (one copy a class, `spells.<class>.held`);
    - the familiar (`companions.yaml`, `familiar.kind`): the bestiary's animal at its master's
      level (wizard and sorcerer levels): Hit Dice, half the master's hit points, natural armor
      and Intelligence by level, the master's base saves and attack, spell resistance from 11th,
      its abilities by level;
    - the creatures' spell-like abilities and spells (`monsters-import.mjs` reads them from the
      stat block: 503 spell-like abilities on 83 creatures, 397 spells on 27): `use-spell-like`
      and `cast-creature-spell` spend a use (a day's, a prepared spell's, a known level's), give
      the caster level and DC; rest renews them;
    - a template's or size's damage dice step on constrict, rend, rake, trample and powerful
      charge (`creature.damageStep`);
    - the acquired and inherited templates (`creature.acquired`): ghost, half-celestial,
      half-dragon (its dragon, `creature.dragonKind`), half-fiend (three abilities +4,
      `creature.plus4.*`), lich, skeleton, skeletal champion, vampire, zombie: CR (the skeleton's
      and zombie's by Hit Dice), abilities, undead (Charisma for hit points and Fortitude),
      natural armor, deflection, darkvision, DR, SR, resistances and immunities, racial skill
      bonuses, fast healing, smite, a skeleton's and zombie's saves and a zombie's base attack,
      channel resistance, a half-celestial's or half-fiend's spell-like abilities by Hit Dice;
      `use-template-attack` rolls a half-dragon's breath (once a day), a ghost's corrupting touch,
      a lich's touch, a vampire's energy drain, with the DC;
    - class levels added to a creature (Table 16): the creature's roles (chapter 14, read by
      `monsters-import.mjs`, 332 creatures) make a class key; key levels add 1 CR each, others 1
      per 2 until they reach its CR; heroic levels adjust its abilities by +4, +4, +2, +2, +0, −2
      (`creature.classAdjust.*`, checked); a creature with no role gains none;
    - the animal companion's special attacks (`companion-special`): trip, grab (+4), rake,
      constrict, poison (its DC), death roll, with its CMB;
    - Play: the acquired template, the dragon and the +4 abilities, the template attack, the
      spell-like abilities and spells as buttons with their uses left, the class levels added and
      their adjustments; the companion's special attacks, the familiar; which class a prestige
      class advances.
16. The templates' remaining numbers (done):
    - `use-template-attack` takes the attack: the special one, the natural attacks a template
      gives (Table 17 by size: a half-dragon's or half-fiend's claws and bite, a skeleton's
      claws, a vampire's slam, a zombie's slam a size larger; to hit, damage), a ghost's
      corrupting gaze, draining touch (heals 5), frightful moan, malevolence, telekinesis (one
      for every 3 CR, picked: `creature.ghost.*`, checked);
    - `use-template-sla`: a half-celestial's or half-fiend's spell-like abilities by Hit Dice,
      their uses a day counted, caster level its Hit Dice, DC 10 + the spell's level + Charisma;
    - `apply-acquired-template` (once): a skeleton or zombie drops its class levels, feats and
      skill ranks (Improved Initiative, Toughness), a zombie gains its Hit Dice by size, a
      skeletal champion 2, a creature without racial Hit Dice 1;
    - Table 16's spellcasting classes are key only for the class the creature casts as
      (`castsAs`, read by `monsters-import.mjs` from its spells' lists);
    - Play: the template's attacks as buttons, the ghost's picks, the template spell-like
      abilities with their uses, Apply its Hit Dice.
17. The creatures' last numbers (done):
    - an undead template (ghost, lich, skeleton, skeletal champion, vampire, zombie) makes the
      racial Hit Dice d8s: the hit points change by half the difference a die (a magical
      beast's d10s: −1 a Hit Die; a half-dragon keeps its dice, as the SRD says);
    - class levels added in the class a creature casts as (`creature.castsAsAdded`) stack with
      its stat block's spells: their caster level rises, and a known spell's uses a day of each
      level the creature has gain the class table's difference between the old and the new
      caster level (`creature.spellsADay*`; a vampire sorcerer 8 made 10: caster level 10, 4th
      level spells 5 → 7 a day);
    - Play: the stat block's spells show the new caster level and uses a day.
18. The SRD's last numbers, checked again (done):
    - incorporeal (its subtype, or a ghost: `creature.incorporeal`): `take-damage` takes the
      damage's source (mundane: none, magic: half, force, incorporeal or ghost touch: all), and
      its attacks are touch attacks (`vsTouch` in the attack's result);
    - frightful presence: its 5d6 rounds rolled, and the most Hit Dice a foe may have;
    - the condition unconscious (helpless), and an affliction's condition for rolled rounds
      (`conditionDice` × `conditionTimes`) or for the first failed save (`firstRounds`): drow
      poison (1 minute, then 2d4 hours), oil of taggit and blue whinnis (1d3 hours);
    - the familiar within arm's reach gives its master Alertness (`familiar.near`); the animal
      companion's link, +4 on wild empathy and Handle Animal checks regarding it
      (`companion.regarding`);
    - imports put right: swallow whole's AC and hit points (read again from the bestiary),
      banishment and expeditious retreat (their headings badly formed), eyebite's levels, the
      planetar's spells the columns cut (cure moderate wounds and the rest of 2nd and 1st level);
    - Play: the damage's source, the familiar's and companion's boxes, the incorporeal line.
19. Splash weapons and the last import gaps (done):
    - the splash weapons (acid, alchemist's fire, holy water: `splash` and `splashDice` on the
      gear): `throw-splash-weapon`, a ranged touch attack against the AC given (or a grid
      intersection, AC 5), the direct hit's dice, 1 point of splash, alchemist's fire's 1d6 burn
      the next round, holy water harming only undead and evil outsiders, a miss's 1d8 direction,
      the flask spent; Play: a Throw button on the gear;
    - 14 magic items the import missed (their heading not marked, or their price, slot and weight
      lost in the Markdown): bead of force, crown of blasting (major), demon armor, gauntlet of
      rust, gem of brightness, glove of storing, helm of comprehend languages and read magic,
      metamagic rod (extend), orb of storms, rapier of puncturing, ring of djinni calling, ring of
      invisibility, rod of flame extinguishing, rod of the viper;
    - the shocker lizard's and the dire shark's descriptions, mixed in the bestiary's text, put
      right: the shark has its swallow whole again, the lizard no longer.

### Not yet modelled

- The powers with no number (their effect is in their name only, their description isn't
  imported).
- The animal companion's and familiar's share spells, link and other powers with no number; the
  familiar's own sheet (its numbers are on the master's).
- The creatures' special abilities without numbers (text in their description); a special
  attack's effect on its target (grabbed, swallowed, frightened), set on the target's sheet.
- What a template changes with no number: a ghost's fly speed (text). A creature's class levels give its stat block no spell level it didn't have, nor prepared
  spells: those are picked by the game master.
- An affliction's other effects with no number (see text).
- Protection from evil's other parts (the mental control it blocks, the summoned creatures it
  keeps away).
- A universalist still picks opposition schools (they count for nothing): a choice's condition
  can read only input fields, not the school picked.
- A cursed item's and an artifact's effects (text); an intelligent item's purpose's foes, and
  its powers that cast no spell (limbs, fly, change shape) beyond their Ego and price; the
  "other" powers are entered by hand.
- Beyond 20th level: the SRD gives guidelines only.
- Left to the game master: a change of alignment, the treasure tables' rolls, movement on the
  grid, the weather's rolls, the chase's terrain.

## The first edition fantasy sheet

**`ogl-1e.ts`** (port 5183) is the first edition fantasy sheet: one page with two modes, Create
(`ogl-1e-create.html`) and Play (`ogl-1e-play.html`), switched in its header, as the D100 heroic
sheet's ([above](#the-d100-heroic-tools)): each mode its page, framed and kept loaded, the character
the server's session passed from one to the other. The server is the universal tools'
(`universal-lib.ts`) with the routes of `ogl-1e-lib.ts`: `/api/data`, the pack's data the view
doesn't carry (a spell's level on each list, a weapon's, item's or creature's fields, each class's
features by level, with their names), and `/api/item`, one item's description. It lists the
characters of `examples/characters/` that use `ogl-1e` and saves to `extensions/`.

- **Create** (`ogl-1e-create.html`): a new character, then the guided, random or creature start (the
  bestiary's creatures in a table: name, CR, type, size, alignment, filtered by name, type and CR
  range, a click picking one); each pause of the guided one as a form: a choice (race, class,
  alignment, method, points, favored class bonus, languages, equipment, feats…) as buttons, the
  recommended one marked, "Recommended for the rest" taking it and every later one; points to spend
  (ability scores, skill ranks) as amounts, with the recommended ones. The identity (name,
  alignment, age, height, weight, deity, other languages, the specialties of Craft, Perform and
  Profession with a rank, the advancement track…) as fields, shown in the pause after the alignment, then in
  their own section. Beside it, the character as it stands: race and classes (a creature: its CR and
  XP, type and Hit Dice), ability scores, hit points, AC, saves, attacks, CMB and CMD, skills with
  ranks, languages, feats, class features, spells and equipment, the rules issues. While the guided
  start is paused, that panel is a preview: the choices made so far, the rest as recommended (the
  server's view carries it, `preview`, worked out by finishing the action on a copy).
- **Play** (`ogl-1e-play.html`):
  - the character: race, classes and levels, alignment, experience, gold, languages (a creature: its
    CR and XP, alignment, size, type and subtypes, Hit Dice and class levels, speeds, space and
    reach, senses, languages, its description on demand); conditions as badges (dying, staggered,
    raging…); ability scores (a click: an ability check); hit points, AC, touch and flat-footed,
    saves, base attack, melee and ranged, CMB and CMD, initiative, speed, damage reduction, spell
    resistance, vision;
  - saving throws with what they are against (fear, poison, spells…) and a DC; the toggles the
    character has (fighting defensively, total defense, Combat Expertise, rage, inspire courage,
    smite evil); each weapon with its damage and critical, Attack (target AC, the attack of a
    full attack, a bonus, and the options of the feats held: Power Attack, Deadly Aim, Rapid
    Shot, Point-Blank Shot, Vital Strike, sneak attack, two weapons, thrown, into melee), Wield
    or Put away (a creature's natural attacks counted, "2 × Claw", neither wielded nor dropped);
    combat maneuvers and initiative;
  - damage (or nonlethal), healing, rest, level-up when it is offered;
  - the class's daily resources (a day, left, Use 1), channel energy and lay on hands, the class
    features reached and the feats (a click: the description);
  - skills with their ranks and bonus (a click: a check, with the DC);
  - spells: for each casting class, its caster level, DC and concentration, the spells a day by
    level (prepared or known, left), its spells by level with Prepare, Unprepare and Cast (a
    click on the name: the description) and their class (a list), Add a spell;
  - equipment: armor, gear and magic items with Wear or Remove, Use, Bonus (an item that comes in
    steps), Drop; a potion's, scroll's or wand's spell picked from the list it allows; the load;
    Acquire an item or a magic item (paid from the gold, or found); a shield bash or spikes
    with Attack while their armor is worn; the possessions as free text (a box under the
    equipment, saved as typed); a cursed item's or artifact's badge, Mind… (an intelligent item's
    scores, communication, senses, powers and purpose; its Ego and price) and Conflict;
  - the situational modifiers of an attack (flanking, cover, the mount moving…) above the weapons,
    sent with the roll; the options flurry of blows and against an aligned foe;
  - Conditions and effects: the conditions on (End), the ability damage, drain and penalties, the
    spell effects with their rounds left, the afflictions with their DC, saves and times (Its
    frequency comes round, Cured); the wind, the weather, ice, acclimated and buried, with the
    penalties they give; mounted (combat-trained, military saddle, bareback); the lifestyle and
    the expected wealth;
  - the granted powers of the domains, bloodline or school (kind and level, uses left, Use with
    the touch AC or the rounds spent, Choose for an energy or an ability), and the animal
    companion (its kind picked from a list; its level, Hit Dice, hit points, AC, saves, attack,
    CMD, speed, abilities and what it gains);
  - Rules: every action of the new rules in groups (conditions, afflictions, spell effects,
    environment, gamemaster, crafting…), each a form from its parameters (a trap picked from the
    list in a pause);
  - spells: Metamagic… (prepare or cast with the feats held), Spontaneous… (a cleric's cure or
    inflict), Identify;
  - the pauses (a feat or spell to pick at level-up…), the log of rolls and their outcome, the
    YAML.

`/api/data` also carries the spell effects and afflictions, and the view (`universal-lib.ts`)
every computed value (`values`), for the flags no field group shows (a condition).

The pages were driven in a headless Edge (its DevTools protocol): loading, attacks, saves,
checks, resources, magic items, a wand's spell, a wizard's spells prepared and cast, the starts,
a creature picked and played (the owlbear: the book's numbers, its claw at +8), without a script
error; then bless and aid received, a condition set and run down, a fall, a poison contracted and
its tick, an attack flanking (+2), experience awarded; a severe wind (ranged, Perception and
Fly −4), mounted, an intelligent sword (Ego 14, its Charisma raised: 16) in conflict with a
chaotic good wielder (a negative level), a fireball trap picked and sprung, a catapult, an
encounter designed, a month's living paid. The metamagic and spontaneous buttons were
tested in the engine only: no example character holds spells.

## The open superhero pack (`packs/ogl/supers`)

Pack ID `ogl-supers`, version 0.1.0, spec 0.4.0, licensed under OGL 1.0a. It models the Open Game
Content of a third edition superhero d20 game, as the d20herosrd site gives it; its pages are in
`scripts/extensions/ogl_supers/sources/`. The game's name, its publisher's and the two terms the
publisher reserves are Product Identity: the pack carries a generic name, uses the site's own
replacements ("Character Points", "Victory Points"), and names the game only in the section 15
notices the license requires (`pack.yaml` and `LICENSE`). It holds names and numbers only, no
descriptions: the site also shows a CC BY-SA badge, a question left open.

### Lots

The rules come in six lots: (1) the core, (2) powers, extras and flaws, (3) combat, conditions,
extra effort and Victory Points, (4) equipment, vehicles and headquarters, (5) archetypes and NPCs
as ready starts, (6) the sheet. All six are done (the sheet: [below](#the-superhero-sheet)):

- **Points** (`rules/core.yaml`): the power level, 15 starting points a level, points earned,
  spent on abilities (2 a rank; an absent ability gives 10 back), defenses (1 a rank), skills (1
  for 2 ranks) and advantages (1 a rank); `points.remaining`.
- **Abilities**: the 8 (`str`, `sta`, `agl`, `dex`, `fgt`, `int`, `awe`, `pre`), bought from 0,
  down to −5, or absent.
- **Defenses**: Dodge (Agility), Parry (Fighting), Fortitude (Stamina) and Will (Awareness) with
  ranks bought; Toughness from Stamina and Defensive Roll. Initiative (Agility, +4 a rank of
  Improved Initiative), close and ranged attack bonuses (Close Attack, Ranged Attack), unarmed
  damage (Strength).
- **Skills** (`rules/skills.yaml`): the 16 and their ability; Close Combat, Ranged Combat and
  Expertise with a free-text specialty; trained-only skills unusable without a rank unless the
  hero has Jack-of-All-Trades. Field names are camelCase (`skills.closeCombat`) and the skill
  check's values kebab-case (`close-combat`), as the format requires.
- **Advantages** (`rules/advantages.yaml`, `content/advantages/`): 74, generated by
  `srd-import.mjs`, with their kind (combat, fortune, general, skill), whether ranked, their
  maximum ranks (0: none) and Luck's half the power level; a copy's ranks and specialty.
- **Limits** (`rules/limits.yaml`): constraints on the points budget, skill modifiers (power
  level + 10), attack + unarmed damage, Dodge or Parry + Toughness and Fortitude + Will (twice the
  power level), and advantage ranks.
- **Checks** (`rules/checks.yaml`): ability, skill, resistance, opposed and initiative; d20 +
  bonus against a DC, routine checks (the die counts 10), degrees of success and failure (one per
  5 points; a natural 20 adds one), an opposed tie to the higher bonus, then a die.
- **Creation** (`rules/creation.yaml`): guided and random. The power level (10 recommended),
  abilities, defenses, skills, powers, then advantages. The guided start recommends 4 in each
  ability, defenses to 8, 2 ranks in each skill and neither power nor advantage: 96 of 150
  points, the rest for the powers the player picks. The random one spends most of its points at
  random within the limits, takes up to three powers and advantages with what is left.
- **Advancement** (`rules/advancement.yaml`): points awarded, a new session (1 Victory Point).
- **Powers** (`rules/powers.yaml`, `content/effects/`): a power is a copy of an effect at its
  ranks, with the player's name, descriptors and array. 43 effects (Enhanced Trait split into
  Ability 2 a rank, Defense 1, Skill 1 for 2 ranks and Advantage 1) and 20 sample powers (Blast,
  Force Field…; Alternate Form, a set of effects, is left out), generated by `powers-import.mjs`
  from the effects' pages: type, action, range, duration, resistance, cost per rank (a range for
  Environment, Illusion, Remote Sensing, Transform and Invisibility: the player's
  `costPerRank`). A copy's ranks start at the power level for an attack, half for another.
- **Extras and flaws** (`content/modifiers/`): 69 templates applied to a power (the format's
  templates), tagged `extra` or `flaw`. A fixed cost sits in the template fields `perRank` and
  `flat`; a modifier with ranks or a choice of cost (Accurate, Feature, Subtle, Activation,
  Removable…) keeps its rank in a state key of its own. A modifier whose cost per rank varies is
  one template a cost (Reaction +1 or +3, Increased Action −1 to −3, Side Effect, Affects
  Others and Affects Only Others…). Some change the power: Increased Range (one step, or Close to
  Perception), Reduced Range, Increased Duration, Concentration, Permanent, Sustained, Reaction,
  Attack. The copy's `extras`, `flaws` and `flat` take the rest (an effect's own modifiers, the
  further distance of an Area).
- **Cost** (`rules/power-costs.yaml`, generated, as its formulas name every modifier's state
  key): ((cost per rank + extras − flaws) × ranks) + flat modifiers, at least 1; below 1 a rank,
  1 point for 2 ranks at 0, 3 at −1…; Removable 1 (or 2) points less per 5; an Alternate Effect
  1 point, 2 if dynamic. Split into three fields, as a formula holds at most 4,096 characters.
- **On the sheet**: a power's rank (a Strength-based Damage adds Strength), resistance DC (rank +
  15 against Toughness, + 10 otherwise) and attack bonus (+2 a rank of Accurate). Protection and
  Force Field add to Toughness, Enhanced Trait to its trait, Growth and Shrinking change
  Strength, Stamina, Dodge, Parry, Stealth and Intimidation, while the power is on
  (`toggle-power`; a permanent one always is). An effect check (`effect-check`): d20 + rank,
  graded. The attack and effect limit counts attack powers (twice the rank for a perception one),
  and a power's ranks stay within its maximum.

- **Conditions** (`rules/combat.yaml`): the 29 of the SRD as flags (`conditions.*`); the combined
  ones count as the basic ones they hold (`status.*`, hidden): defenseless (active defenses 0)
  and vulnerable (halved, rounded up) on `defenses.dodgeActive` and `parryActive` and their
  defense classes (10 more), impaired −2 and disabled −5 on every roll tagged `check`.
- **Attacks**: `attack`, on an attack power (its attack bonus, its DC), and `unarmed-attack`
  (Fighting or Close Combat, Strength damage), against the target's defense given as a
  number: a natural 1 misses, a natural 20 hits, a threat (20, less a rank of Improved Critical
  each: `attack.threat`) that beats the defense class is a critical hit, its DC 5 more. The
  maneuvers (Accurate, All-Out, Defensive, Power, 1 or 2 points; All-Out and Defensive shift the
  active defenses until the next turn), range (medium −2, long −5), cover and concealment (−2,
  −5), aim (`aim`: +5 close, +2 ranged, vulnerable meanwhile), charge (−2), a prone target or
  attacker. A perception power hits with no check.
- **Resistance**: `resist-damage` (Toughness less `damage.penalty` against rank + 15): one degree
  of failure −1 to further checks, two dazed, three staggered (staggered again: incapacitated and
  prone), four incapacitated; incapacitated already, dying; dying already, dead; a minion takes
  the worst. `resist-affliction`: Dodge, Fortitude or Will against rank + 10, the attacker's
  three conditions at one, two and three degrees; ongoing, resisted again at the end of the turn,
  a success removes them.
- **Recovery**: `recover` (once a conflict: the worst damage or fatigue condition, +2 active
  defenses until the next turn), `recover-condition` (a minute of rest), `dying-check`
  (Fortitude DC 15: two degrees of success stabilize, three degrees of failure in all kill),
  `end-conflict`, `clear-conditions`.
- **Extra effort** (`extra-effort`, once a turn): its benefit (Strength or speed +1 until the
  next turn; the others told in the roll's bonus); `start-turn` brings the fatigue (fatigued,
  exhausted, incapacitated) unless a Victory Point is spent, and ends what lasted a turn.
- **Victory Points** (`spend-victory`): improve a roll (a new d20, 1 to 10 counting 10 more),
  recover (dazed, fatigued or stunned removed, exhausted to fatigued), the other uses noted.
- **Maneuvers** (`rules/maneuvers.yaml`, a seventh lot after the six, from Action & Adventure's
  actions and maneuvers): `grab` (a close attack against Parry, then the target resists the
  Strength, Dexterity with Grabbing Finesse, or a grab rank, with the better of its Strength and
  Dodge: one degree of failure restrained, two or more bound; an improved hold adds the degrees;
  Fast Grab skips the attack), `release`, `resist-grab` and `escape` on the grabbed hero's sheet
  (the better of Athletics and Acrobatics against 10 + the grabber's rank, −5 against Improved
  Hold); grabbing makes the hero hindered and, without Improved Grab or Grabbing Finesse,
  vulnerable. `trip` (Parry −2, then an opposed Acrobatics or Athletics check; lost, the
  defender trips back), `disarm` (−2, ranged −5, then damage against Strength; lost with a melee
  weapon, disarmed back), `smash` (−5 against a held object) — Improved Trip, Disarm and Smash
  remove the penalty and the counter. `demoralize` (Intimidation, or Deception with Taunt,
  against Insight or Will: impaired, four degrees disabled), `feint` (Deception, Acrobatics or
  the speed rank with Agile Feint, Intimidation with Startle: the target vulnerable), `defend`
  then `defend-roll` for each attack (the active defense opposed, a roll of 10 or less counting
  10 more, +2 with Improved Defense), `aid` (DC 10, +5 with Teamwork: the ally's +2 or +5),
  `team-attack` (the main rank +2 or +5 by the others' degrees; an attack's outcome now gives its
  degrees), `slam` (the better of the speed rank and unarmed damage + 1, +1 at full speed; half
  of it to resist), `stand` (a free action at DC 20 Acrobatics, or with Instant Up) and `run`
  (DC 15 Athletics: +1 ground speed for the round). Attacks take a target vulnerable (defense
  halved) or defenseless (a finishing attack: a hit at close range is critical). Speed ranks
  (`speed.ground`, `speed.flight`, `speed.swimming`): the Speed, Flight and Swimming powers on (a
  walker's rank 0, swimming 2 less), −1 hindered, +1 running and with extra effort. The Play page
  shows them, the attack's target, and the maneuvers as forms in their group. Tested in the engine on the Speedster (speeds 15 / — / 13):
  a grab after a hit at rank 12 (bound, the hero hindered: ground 14, vulnerable, then not with
  Improved Grab), released; grabbed at rank 30 (bound, Parry 0) then escaped; trips (Improved
  Trip: no tripping back), disarms, smashes, demoralizing (four degrees: disabled), feints;
  defending against a check of 35 (always hit, 80 % with Improved Defense, as expected); a team
  attack (rank 8 → 13), a slam at full speed (rank 16, 8 to resist), running (ground 16, back to
  15 at the next turn), a finishing attack; in Edge, grab, release, trip, feint, run and a
  finishing attack from the Play page, without a script error.
- **Vehicles, chases and the equipment rules** (an eighth lot, from Gadgets & Gear and Action &
  Adventure): vehicles as alternates (`equipment.vehicleArray`: the dearest's full cost, 1 point
  each other) and shared with the team (a vehicle's `share` state: the points this hero pays);
  the Durable, Minion and Summonable modifiers on a vehicle (`modifier` state; character points
  added to `points.spent` through `equipment.vehicleModifiers`: Durable ceil(cost / 5), Minion
  twice, Summonable with restoration twice): Durable staggers at the fourth degree, a Minion is
  destroyed by any failure, `summon-vehicle` sends it away and calls it back (restored, damage and
  strain gone, with that option). `redline` pushes a vehicle a speed rank higher for the round,
  each time a step worse (impaired −2 to its checks, disabled −5 and a rank slower, immobilized);
  `repair` mends the strain. Chases and races (`rules/chases.yaml`): `chase-start` (successes
  needed, 3 by default), `chase-check` (Acrobatics, Athletics, Expertise, Stealth, Deception or
  another trait, DC 15 by default; +2 to the faster side at two ranks of speed apart, +5 at three;
  degrees of success and failure tallied: won at the needed successes, out at as many failures),
  and `vehicle-chase` on a vehicle (Vehicles with its damage and strain, its current speed). A
  melee weapon's Toughness (`weaponToughness`, generated: 4 for wood, 7 or 8 for metal; the SRD
  names none) breaks it on a hit when the wielder's Strength is higher; a broken weapon can't
  attack until repaired. Skill checks take tools (makeshift −2, none −5). The Play page shows a
  weapon's breaking, a vehicle's strain, stagger, absence and current speed, its share and
  modifier, the vehicles-as-alternates box, the chase tally and the tools. Tested in the engine
  on the Powerhouse with Equipment 10: a car (10) and a fighter jet, 76 points, 67 as alternates,
  the jet shared at 5; Durable 2 character points; a club breaking at Strength 12 then repaired;
  a car redlined to immobilized (speed 6, 4, 0) then repaired; 374 crashes in 400 strained
  control checks; a Minion destroyed 294 times in 400 hits at rank 8; chase tallies won and out;
  Athletics with tools 22.1 on average, makeshift 20.8, none 17.5; in Edge, the box, the share
  and the modifier, a redline, a chase check and a check without tools, without a script error.
- **Mecha and the sample characters' equipment** (a ninth lot): `rules/mecha.yaml`, a `mecha`
  bought with equipment points (its point total; `equipmentRanks` the Equipment ranks it needs,
  `combineRanks` a composite's Combine rank, the total / 15), with its own Strength, Agility,
  Dexterity, Fighting, Awareness, Dodge, Parry, Toughness, ground speed and flight, and a main
  weapon (rank, close or ranged, area). `mecha-check`: the pilot's skill ranks with the mecha's
  ability (Vehicles with its Dexterity, trained only; Acrobatics and Stealth its Agility,
  Athletics its Strength, Perception its Awareness; or Vehicles for an Agility or Strength
  skill); `mecha-attack`: its Fighting or Dexterity, the pilot's Close or Ranged Attack ranks and
  Close or Ranged Combat ranks (or another count), its Strength unarmed, an area weapon without a
  check; `mecha-effort`: extra effort's stress (impaired −2, disabled −5 and −1 speed rank,
  immobilized); `object-damage` as a character takes damage (staggered at three degrees, out at
  four, destroyed after), a minion out at any failure; `repair` at DC 15, DC 25 once staggered.
  `content/mecha/`: the three sample mecha (`equipment-import.mjs`). The ready-made start now
  adds the equipment a block lists that the pack has (`gear`, a headquarters with its size steps
  and Toughness, its features), after creation (three sample characters' weapons go past their
  power level's limit, as printed); `archetypes-import.ts` adds the Equipment ranks a block
  lacks for it (the Steel Brawler 1, the Criminal Minion 3, the Duplicator 2, the Hitman 5, the
  Veteran Officer 5, the Mob Boss 8) and raises a printed total by as many. The Play page lists
  mecha with their stat line and adds them. Tested in the engine: the Special Tactics Armored Unit
  (86, 18 Equipment ranks, Combine 6) and the Titan-V (135, 27) on 221 equipment points; its
  pulse rifle at +14 for a pilot with Ranged Attack 6 and 6 ranks; stress to immobilized (no
  check then) and a DC 15 repair; the Titan-V's first hit at rank 30 (DC 45): 201 disabled, 75
  staggered, 12 damaged, 12 unhurt in 300, as a character's degrees give; a staggered repair at
  DC 25; every start finishing; in Edge, the Mob Boss with his gear and house and a STAU: its
  attack at +8 (the book's, Ranged Combat 6), a pilot check, stress and damage, without a script
  error. The weapon's breaking badge now reads the computed value (it showed on every item).

- **Equipment points** (`rules/equipment.yaml`): 5 a rank of the Equipment advantage
  (`equipment.points`), spent on gear, vehicles, headquarters and their features
  (`equipment.spent`, `remaining`, a constraint over the budget). An Alternate item, vehicle or
  headquarters costs 1 point.
- **Gear** (`content/gear/`, 72, generated by `equipment-import.mjs` from the SRD's tables): general
  equipment (1-point Features, the video camera 2; an equipment bonus noted), melee and ranged
  weapons, grenades and explosives with their effect rank, resistance, Strength-based or not,
  Accurate (the shotgun), Multiattack, area and critical range; armor and shields. A weapon
  attacks with `attack`, as a power does: its attack bonus (+2 for a laser sight), its DC, its
  threat (its critical range less a rank of Improved Critical each), −1 a time it was damaged;
  an area weapon (and now an area power, the Area template setting the template field `area`)
  hits with no check, its targets' Dodge DC given. The gear attack limit is checked as the
  powers'. Accessories cost 1 point each.
- **Armor and shields**: armor worn adds its Protection to Toughness, but only above the
  Protection and Force Field powers that are on, since equipment bonuses don't stack (only the
  best armor counts); modern armor (limited to ballistic attacks) adds only to `resist-damage`'s
  new `ballistic` option. A shield carried adds its bonus to Dodge and Parry.
- **Vehicles** (`content/vehicles/`, 32): the stock vehicles with size, movement, Strength, Speed,
  Defense, Toughness and cost; Strength, Toughness, Defense and Speed raised at 1 point a rank (2
  a rank of Speed for an air or space vehicle), power points added. `vehicle-control` (Vehicles
  against DC 15, open −5, tight +5, +5 for each other control check, −1 a time damaged): a crash's
  Damage (Speed, +1 against a vehicle, +1 a size category of difference, +2 or +5 at two or three
  degrees of failure) and its Dodge DC; `vehicle-evade` (the check + the size's Defense modifier
  as the Defense this round).
- **Headquarters** (`content/installations/`, the 17 archetypes): size and Toughness, the size
  moved up or down a category a point, +2 Toughness a point, power points; the cost at least 0.
- **Features** (`content/facilities/`, 42: 10 for vehicles, 30 for headquarters, 2 for both): 1
  point a rank, the vehicle or headquarters named in `of`, free for an Alternate one; a DC or a
  bonus raised a rank (Alarm, Hidden Compartments, Security System DC 20 +5 a rank, at most 40;
  Concealed +10 DC, +5 a rank, at most +30; Autopilot Vehicles 4 a rank; Navigation System +5).
- **Damage and repair**: `object-damage` for a vehicle or headquarters (Toughness less its damage
  against rank + 15: one or two degrees damaged, three no longer functions, four or three again
  destroyed); `repair` for any of them (Technology against the build DC − 5, −5 without tools; a
  jury-rig, 5 less, fixes one problem: a disabled vehicle works again, or −1 damage).
- **Inventing and rituals** (`invent`, for an Inventor or a Ritualist): the design and
  construction checks (Technology, Expertise for a magical invention or a ritual) against 10 + the
  cost, a jury-rig for a Victory Point against 15 + the cost; a mishap at three degrees of failure
  or a natural 1; the time (hours, minutes or rounds) in the result.

- **Ready-made characters** (`rules/archetypes.yaml`, `content/archetypes/`, 37): the 15
  archetypes (power level 10, 150 points), the 3 constructs (giant robot, robot, zombie) and 19
  of the Gamemaster's sample characters under generic role names (three turrets, Bruiser, Steel
  Brawler, Criminal Minion, Brute Warlord, Duplicator, Earth Controller, Tree Brute, Hitman,
  Winged Shrinker, Mob Boss, Police Officer, Veteran Officer, Animal Marksman, Slugger,
  Pyrokinetic, Witch). An archetype is a stat block as lists: the bought ranks of abilities,
  defenses and skills, the advantages (ranks, specialty) and the powers (ranks, cost per rank,
  name, array, the trait an Enhanced effect raises, Strength-based) with their extras and flaws
  (templates, ranks). The `archetype` start (`create-from-archetype`) copies it onto the sheet
  and finishes creation. `archetypes-import.ts` encodes each block by hand and lets the engine
  work out what is bought (a printed rank less Enhanced Trait or Growth; a defense less its
  ability and powers; a sample character's skill bonus less its ability, its Close and Ranged
  Combat bonuses less the attack bonus), then sets the archetype's `adjustment`
  (`points.adjustment`, added to the points spent) to what the block counts and the sheet
  doesn't (a second Close Combat or Expertise, a device's Removable over several powers, an
  effect's own modifiers). Options: the first listed ("choose three Alternate Effects": copies
  of the primary power, for the player to rename); equipment: the Equipment advantage's points,
  unspent. Two rules changed for the blocks: an absent Stamina stays absent under Growth (a
  giant robot), and an area attack power counts twice its rank in the attack limit, as a
  perception one does. An Enhanced Advantage power that is on now counts for Close Attack, Ranged
  Attack, Improved Initiative and Defensive Roll, as the bought advantage does.

Tested in the engine: the equipment budget (Equipment 3: 15 points, 18 spent with a sword, a
light pistol and its laser sight, a vest and a shield); plate-mail over Stamina 2 (Toughness 7),
the same with Protection 4 (still 7), a vest only against a ballistic attack (+4) and not
another; a shield (+2 Dodge and Parry); a sword (rank 5, DC 20, threat 19: 45.6 % hits and
11.0 % criticals in 2,000 attacks against defense 6, 45 % and 10 % expected), a knife with
Improved Critical 2 (threat 17), a damaged sword (−1), a grenade and an area Blast with no check;
the gear limit at power level 4; a car with +1 Speed and an Alternate jet (12 points), two ranks
of Autopilot (Vehicles 8), 156 crashes in 300 control checks at DC 20 with Vehicles 9 (55 %
expected), evasive maneuvers, a car hit until destroyed and no longer repairable, a jury-rig
then a repair; a warehouse with Toughness +2 (2 points), Concealed 3 (+20) and a Security System
held at DC 40; inventing without the advantage, a routine design, a jury-rig spending the last
Victory Point then refused. Blast 8 against defense 8 with Improved Critical 2 (34 % hits, 15 %
critical in 500 attacks, as expected), a Power Attack's DC, Toughness 4 against DC 23 (the
degrees as expected in 400 checks), a hero hit until dead, Recover then rest, an Affliction to
three degrees then shaken off, the impaired penalty, extra effort's Strength and fatigue (and a
Victory Point against it), an improved roll, the dying check; and for the earlier lots, both
starts (96 points for the guided one, about 150 with three powers for
the random one, no issue), nine power costs (Blast 10: 20; Damage 8 Accurate 2 with Increased
Range: 18; Protection 6 Limited: 3; Flight 10 Removable: 16; an Alternate Effect: 1…), the trait
changes of Protection, Growth and Enhanced Trait on and off, the degrees (Perception 6 against
DC 15: 57 % successes in 400 rolls, 60 % expected, a natural 20 adding a degree), every check,
and each constraint on a hero over the limits. For lot 5, every one of the 37
starts, run as a player runs it: creation finished, no rules issue, 0 points left, Dodge,
Parry, Fortitude and Will as printed.

### The superhero sheet

**`supers.ts`** (port 5184) is the pack's sheet: one page with two modes, Create
(`supers-create.html`) and Play (`supers-play.html`), switched in its header, as the first
edition fantasy sheet's ([above](#the-first-edition-fantasy-sheet)): each mode its page, framed
and kept loaded, the character the server's session passed from one to the other. The server is
the universal tools' (`universal-lib.ts`) with the route of `supers-lib.ts`: `/api/data`, the
pack's effects, extras and flaws (their names without the template's `{base}, `, their ranked
state key), advantages, gear, vehicles, headquarters, features and archetypes, with their fields
and tags. It lists the characters of `examples/characters/` that use `ogl-supers` and saves to
`extensions/`.

- **Create** (`supers-create.html`): a new hero, then the guided, random or ready-made start (the
  50 archetypes and their options, constructs and sample characters); each pause as a form (power level, abilities,
  defenses, skills, powers, advantages…), the recommended choice marked, "Recommended for the
  rest" taking it and every later one. The identity (name, real name, origin, motivation, the
  specialties of Close Combat, Ranged Combat and Expertise, complications, description) as fields.
  Beside it, the hero as it stands: abilities (— when absent), defenses, initiative, attacks and
  unarmed damage, the points by trait with the adjustment, skills with ranks, advantages with
  ranks, powers (name, effect and ranks, extras and flaws, the power it is an alternate of), the
  rules issues; while the guided start is paused, a preview (the rest as recommended).
- **Play** (`supers-play.html`):
  - the hero: archetype, power level, points spent of the total, real name; the conditions on
    and the damage penalty as badges, extra effort's coming fatigue; abilities (a click: an
    ability check), defenses (a click: a resistance check), initiative, close and ranged attack,
    unarmed damage, Victory Points; the DC, bonus and routine those checks use;
  - combat: the attack options (target defense, maneuver, trade, range, cover, concealment,
    aimed, charge, target prone, routine, bonus) and every attack (unarmed, each attack power,
    each weapon, with its bonus, rank and DC); a hit (damage rank, critical, ballistic, minion);
    an affliction (its rank, the defense, a condition for each degree, ongoing); recover, a minute
    of rest, the dying check, extra effort (its benefit), the start of the turn (a Victory Point
    against fatigue), the end of the conflict; Victory Points spent (improve a roll, recover…);
  - the 29 conditions as boxes, and Clear every condition;
  - powers: name and ranks edited, rank and DC, Turn on / off, Effect check, the extras and flaws
    (× removes one, the list adds one), Remove; Add a power (an effect, named);
  - skills (a click: a check), advantages (ranks edited, Remove, Add);
  - equipment: the points spent of the Equipment advantage's, each item with its actions (a
    vehicle's control check, evasive maneuvers, damage; a headquarters' features…), armor and
    shields worn or not, Remove; Add gear, a vehicle, a headquarters or a feature;
  - Rules: the other actions in groups (checks, advancement, combat…), each a form from its
    parameters;
  - the pauses, the log of rolls and their outcome (a value without a label of its own, an
    internal state, left out), the YAML.

The pages were driven in a headless Edge (its DevTools protocol), without a script error: the
three starts (the Speedster ready-made: 150 of 150 points, its powers with their extras and
flaws; the random: 140; the guided with the recommended choices: 96) and the switch to Play in
the frame; then ability, skill, resistance, initiative and effect checks, a power's attack (a
critical against defense 12), an unarmed one, damage 10 (dazed, −1), an affliction to the
second degree, Recover (+2 Dodge and Parry), extra effort (Strength +1) then its fatigue bought
off with the last Victory Point, prone set then every condition cleared, the end of the
conflict; Damage's ranks raised (points 150 → 156, DC 22), Accurate added then removed, a
defense power turned off (Dodge 15 → 4) and on, Flight added, the Equipment advantage at rank 3
(15 points), a blaster pistol (10) and its attack, leather worn (Toughness 5 → 6) and not, an
APC and its control check (a crash), Character Points awarded.

**Custom devices, equipment bonuses, archetype options.** A block's own gear is a custom device
(`gear.custom-device`, `custom-melee-weapon`, `custom-ranged-weapon`), its points
(`devicePoints`), Protection (`deviceProtection`: a costume is armor) and effect rank
(`deviceRank`) set on the copy, in the equipment points; the Crime Fighter's costume, grapple
gun and utility belt (Toughness 8, as printed) and the Weapon Master's daggers (Strength-based
Damage 2, 15 points). A gear item's equipment bonus (`checkBonus`) says what it's to
(`bonusTo`: Perception for binoculars and the parabolic microphone, Stealth for camouflage,
Expertise for the GPS, resistance checks for flash goggles); a skill or resistance check with
`gearBonus` adds the highest that applies (bonuses don't stack); a multi-tool makes doing
without tools −2, not −5. The Animal Marksman's heavy machine gun (Damage 6, Multiattack, 18
points) and light rocket launcher (Damage 8, its burst Damage 5 on the others in the area:
`burstRank`, the attack giving its DCs; 21 points) make its Equipment 11 exactly. The
archetypes' options are starts of their own: Construct (Soldier, Undead Revenant, Wraith),
Crime Fighter (Sentinel, Vehicle: Equipment 8 and a car), Psychic (Mind Control), Warrior
(Strong, Weapon); the 45 starts finish (the three officers' and the minion's weapons past their
power level, as printed). On Play: the check row's "equipment bonus" box; a custom device's
name, points, Protection and rank; a power's settings (the array it's an alternate of, cost per
rank, extras, flaws, flat points, descriptors and its effect's own: Strength-based, the trait
of an Enhanced Trait). Driven in Edge without a script error: the daggers' rank 2 → 3 (DC 21),
Crippling Strike made an alternate of Blocking, an extra rank, a Perception check with the box.

**Alternate Effects, Alternate Form, Multiattack, movement, a mecha's daze.** An Alternate
Effect costs at most its array's primary (the power named as its array): `limits.alternates`
counts the others (each effect copy's `effects`, written into rules/powers.yaml by
powers-import.mjs) and the `alternate-effect-cost` constraint holds them, while
`limits.checkAlternates` is on (the ready-made starts turn it off: the book prices the Psychic's,
Earth Controller's, Pyrokinetic's and Witch's arrays as a whole). On Play, naming the array also
adds or removes the Alternate Effect modifier, so its cost drops to 1 (Weapon Master: powers
10 → 6 and back). An Alternate Form is the powers sharing a `form` name, assumed or left together
(`assume-form`), an Activation flaw on one of them for its action. Multiattack against a single
target (an attack option, for a Multiattack power, weapon or custom device): DC +2 at two degrees,
+5 at three or more (1,000 dagger attacks: DC 20, 22 and 25 as expected). Burrowing (rank − 5) and
Leaping (distance rank, rank − 2) join the speeds. A mecha takes damage as a character does: dazed
at two degrees (until `mecha-turn-end`; 400 hits at rank 10 on the STAU: 128 unhurt, 87 damaged,
90 dazed, 95 staggered). The Weapon Master's daggers are a melee and a thrown copy (Multiattack,
the thrown one's points in the first's), and its other options are starts (Bow, Gun, Sword,
Motorcycle): 49 starts finish.

**Impervious and Penetrating, several targets, the whip.** Impervious Toughness
(`defenses.impervious`: the highest Protection or Force Field on with the Impervious extra)
ignores damage of a rank up to half of it, rounded up; a Penetrating attack is then resisted at
its Penetrating rank (`resist-damage`'s `penetrating`; the attack gives it, a power's Penetrating
or a custom device's `devicePenetrating`), and a Multiattack's DC increase (`dcIncrease`) doesn't
pierce it (the Battlesuit, Impervious 11: damage 6 ignored, 6 with Penetrating 2 resisted at DC
17, 7 at 22). Multiattack against several targets: one check each at −1 a target (`targets`;
500 sword attacks: 23.4 for one target, 18.2 for five). The Weapon Master's sword has
Penetrating 5, and its whip is a start too (`gear.custom-close-weapon`, Damage 4 not
Strength-based, Multiattack): 50 starts finish. On Play: the attack's Multiattack targets, the
damage's Multiattack DC increase and Penetrating, a custom weapon's Penetrating.

**Partial modifiers, Improved Aim, a weapon's grab and trip, the weapons lock.** A partial
modifier is on some ranks only: an effect copy's `partialRanks` times `partialPerRank` (+ an
extra, − a flaw) in its flat cost (powers-import.mjs), and a partial Area's ranks (`areaRanks`)
the burst on the others around the target (Damage 7 with Area on 4 ranks: 7 + 4 points, DC 22,
the others DC 19, Dodge 14). Improved Aim, the advantage or a weapon's targeting scope (`scope`,
1 point), doubles aiming's bonus (the Animal Marksman's rifle: 22, aimed 24, with a scope 26). A
weapon that grabs or trips (`grantsGrab`, `grantsTrip`, carried) gives Improved Grab (no longer
vulnerable while grabbing) and Improved Trip: the whip has both. A mecha's weapons lock
(`mecha-attack`'s `lock`): acquired by a check made in advance, the locked weapon hits when fired;
broken by another action (`mecha-break-lock`), +2 to the next attack with it, none if the target
was concealed. On Play: a weapon's laser sight and scope, a custom weapon's Improved Grab and
Trip, a power's partial modifier and Area ranks, the lock's badges.

**Impervious on other defenses, Immunity, Reach and Improved Hold.** An Enhanced Defense with the
Impervious extra makes that defense Impervious (`defenses.imperviousDodge`, `…Fortitude`,
`…Will`; on Toughness it joins `defenses.impervious`): an effect of a rank up to half of it has no
effect, unless Penetrating (`resist-affliction`'s `penetrating`, and `resistance-check`'s `rank`
and `penetrating`). Immunity says what it covers (`covers`, powers-import.mjs): all Fortitude or
Will effects at 30 ranks, all Toughness effects at 80, entrapment at 5 (`immunity.*`); their
resistance checks succeed by themselves (result `immune`), entrapment against grabs and escapes,
and a narrower immunity (a descriptor) is ticked on the check (`immune`). The ready-made starts
with Immunity to Fortitude effects (Construct, Robot, Undead…) have it. A close effect's or
weapon's reach in feet (`reachFeet`: 5, and 5 a rank of Reach, `deviceReach` on a custom weapon);
Improved Hold, the advantage or a weapon's (`grantsHold`), is in the grab's result
(`improvedHold`) for the target's escape at −5. The whip has Reach 3 (20 feet) and Improved Hold.
Tested on the engine (Impervious Will 10: rank 5 ignored, rank 5 with Penetrating 2 resisted at
DC 12, rank 6 at DC 16; the Construct immune to Fortitude checks and Fortitude afflictions) and on
Play in Edge (no JS error). On Play: the check row's effect rank, the hit's and the affliction's
immune box and the affliction's Penetrating, the Impervious defenses and immunities beside the
defenses, a custom weapon's Improved Hold and Reach, the reach of the attacks and powers.

### Not yet modelled

The effects' own modifiers (entered as generic extras, flaws and flat points); an Alternate Effect's cost against an array priced as a whole (the check compares it with
the one power named as its array; the ready-made starts turn it off, their blocks pricing some
arrays as a whole); the numbers of the other effects (senses, immunities…); delaying, readying,
the initiative order and an Indirect attack's surprise (left to the table; a surprised target is
"vulnerable" on the attack); Set-Up (a feint's or demoralizing's benefit passed to allies, noted);
dragging a grabbed target; a Multiattack's covering attack (cover for an ally, whose degree the
SRD doesn't give); the narrower immunities (a descriptor, an environment: ticked on the check)
and immunity to critical hits (on the attacker's side); the advantages' effects beyond their
points and the numbers above; equipment's effects beyond the numbers above (the general items'
Features, stun ammo's nonlethal damage (no rule in numbers), a custom device's effects beyond its
numbers: a utility belt's array, a grapple gun's swinging), a chase's obstacles and the GM's other chase maneuvers, a feature's effect beyond
its DC or bonus, the installations' power level, devices borrowed or on hand for a Victory Point;
a mecha's powers beyond its main weapon (as `powers` points), morphing and composite mecha (the
Combine rank shown); the options that are only a choice of descriptor (the
Energy Controller's energy), the Gimmick option (a 10-point device of
powers the player picks); the Duplicator's and the Mob Boss's minions; the Craftsman (advantages
outside the SRD) and the slime creature (defenses beyond its power level).

## The classical SF pack (`packs/ogl/sf-classical`)

The character rules of a classical science-fiction 2d6 game, from a complete OGL System Reference
Document (`scripts/extensions/ogl-sf-classical/sources/rules/`, Markdown): several careers one
after another, reenlistment, and every number of its equipment. The pack's ID is `ogl-sf-classical`, its license OGL 1.0a (`pack.yaml` and
`LICENSE` hold the full text and the document's ten section 15 lines). The document reserves two
trademarks and offers a compatibility license for them: the pack uses neither and claims no
compatibility, with a generic name.

### Content (`content/`, written by `srd-import.mjs`)

`scripts/extensions/ogl-sf-classical/srd-import.mjs` reads the Markdown and writes the content
and its texts (`i18n/en/srd.yaml`); `rules/` and `i18n/en.yaml` are written by hand. Run it again
after changing the sources.

- 70 skills: a cascade skill lists its specializations (`cascade`), every skill the cascades it
  belongs to (`groups`: Grav Vehicle is in Aircraft and in Vehicle). Prospecting and Perception,
  which career tables name but the skill list doesn't, by name only;
- the 24 careers (any file's `| Career | …` table, and the tables after it up to the next
  heading: one table holding every section or a table a section, under a bold caption), with
  their checks, ranks (titles as texts, `rank0`…`rank6`) and rank skills, their four skill
  tables, Cash and Material Benefits, their Draft roll. Pilot, in rank skills, is Piloting;
- 6 species (characteristic dice, traits, what the pack applies of them), 33 alien traits with
  the numbers the pack applies (natural armor, initiative, a skill at 0, psionic or anti-psionic,
  Natural Pilot's +2 to Piloting and Navigation checks, Natural Swimmer's +2 to swimming checks,
  Natural Weapon's +1 damage with the unarmed strike, Cold-Blooded's −2 to initiative in extreme
  cold, Amphibious's Dexterity halved out of water, Great Leaper's Athletics 0 and leap), the 5
  psionic talents with their learning DM;
- 39 weapons (skill, range category, damage dice, rate of fire, recoil, cost, weight, TL), 75
  vehicular turret weapons (`vehicle-…`, Heavy Weapons, their range category, damage, rate of
  fire, blast radius, the pulse lasers' -2, the meson guns ignoring armor; not on sale at creation)
  and 9
  armors (rating, against lasers, skill, cost, weight, TL);
- 131 pieces of gear (`category`, cost, weight, TL): communicators, computers by TL (their Model
  as `rating`), the terminal and two options, software a rating each (Security/2), drugs,
  explosives (damage, a multiplier, radius), personal devices, sensory aids, shelters, survival
  equipment, tools, ammunition (its weapon, rounds) and weapon accessories. Weapons, armor and
  gear are carried (in the inventory, gear with its quantity); weapons and armor are equipped;
- 7 robots and drones (`robot`: the autodoc, cargo robot, combat drone, personal drone, probe
  drone, repair robot and servitor; a drone has no Int, Edu or Soc), each with its
  characteristics, Hull, Structure, armor, size, programs (software gear), integral weapon, cost
  and TL; their 4 integral weapons (`integral: true`, no cost: never bought nor a benefit);
- 20 vehicles (`vehicle`, from the common aircraft, grav, ground, watercraft and uncommon
  vehicles' pages): an open or closed chassis, tons, Hull, Structure, armor (a large ship's
  personal-combat scale), top and cruising speeds in kph, Agility DM, crew, passengers (counted
  by hand), cargo in the SRD's unit, cost and TL, and the skill that drives it (the pack's pick by
  propulsion; the stagecoach, drawn by beasts: Riding). Their text is the SRD's paragraph;
- 24 spacecraft (`ship`, Common Vessels): 18 vessels and 6 small craft, each with its tons, Hull,
  Structure, armor, jump, thrust, fuel and cargo in tons, hardpoints, crew, cost and TL (the
  passengers, staterooms and weapons stay in its text, the SRD's paragraph);
- a design's own vehicle and ship (`vehicles.designed`, `ships.designed`, `designed: true`; the
  pack's, written by the import): a vehicle or ship design carries one from its start, and its
  Hull, Structure and armor are the design's, so `vehicle-damage` and `ship-damage` damage the
  design (a ship's small-craft column and Thrust too, its price for the expenses; a vehicle's
  agility, and the driving skill by its propulsion for `drive-vehicle`). They are not offered to
  add to an inventory;
- 12 ship weapons (`shipWeapon`, Armaments): the turret and bay weapons and the three missiles,
  each with its damage (the beam laser's from Scaling Damage), radiation hit, meson guns ignoring
  armor, attack DM, attack difficulty by range (Space Combat Attack Difficulties by Weapon Type),
  damage against a personal-scale target, cost and TL;
- 42 trade goods (`tradeGood`, Trade and Commerce): the six Common Goods (lots 1 to 6) and the
  Trade Goods by their D66 roll (11 to 66), each with its base price (Cr a ton), the tons a
  supplier has (dice, times 5 or not) and its Purchase and Sale DMs by trade code; 61 to 65
  illegal (black market only), unusual cargo (66) without numbers. Carried as cargo: one copy, its
  quantity the tons held, with what they cost (`paid`);
- 7 animal weapons (`weapons.animal-*`, Animal Weapon Ranges: claws, hooves, horns, projectile,
  stinger, teeth, thrasher), `integral` and `animal` (their damage by the animal's Strength);
- the encounter tables as texts: each starship encounter type's 1D6 table (the warships apart),
  Random Encounters, Patron Encounters and Random Rumor Content (D66), Animal Weapons.

### Rules (`rules/`)

- **`core.yaml`**: characteristics (the modifier: the score divided by three, less 2, up to +9),
  Psionic Strength, injury states (unconscious with two physical characteristics at 0, dead
  with three), money, retirement pay and the material benefits, the untrained DM, the content
  types (weapons, armor and gear carried, weapons and armor equippable);
- **`combat.yaml`**: checks (a cascade's other specializations at 0; an Expert program on an
  Intelligence or Education check: the skill at its Rating −1, or +1 above it), an attack with a
  weapon (the difficulty its range category gives at each band, out of range beyond, aiming,
  cover, movement, dodge, parry, stance, bursts; the accessories fitted to it: +1 each for laser
  and telescopic sights when aimed, laser telescopic sights both, the gyrostabilizer's recoil
  penalty one less; its damage dice plus the Effect), initiative (+4 on a combat drug, +8 on a
  metabolic accelerator), damage (where it starts and goes next, armor and Reflec against
  lasers, 2 less on a combat drug) and healing;
- **`equipment.yaml`**: `fit-accessory` (an accessory carried onto a weapon carried, noted on
  its copy), `use-drug` (one of the quantity used; a combat drug or a metabolic accelerator in
  effect, a stim removing fatigue for 1 damage, one more each dose before sleep),
  `drug-wears-off` (fatigued after a combat drug, 2D6 damage and exhausted after a metabolic
  accelerator) and `sleep`;
- **`core.yaml`**, the homeworld: its Universal World Profile as fields (starport, size,
  atmosphere, hydrographics, population, government, law level, technology level), its law
  descriptor and trade codes computed from it (UWP Values for Trade Codes), and its skills
  (Homeworld Skills: Gun Combat up to Medium Law, Melee Combat at High Law, the pack counting
  Extreme Law as High; then one per trade code). `roll-homeworld` rolls the profile with
  `roll-world` (worlds.yaml) and the world rules (size, atmosphere, hydrographics, population with its DMs, starport, government,
  law level, technology level with its DMs and minimums); a homeworld has people, so a population
  of 0 is read as 1. A background pick offers a homeworld skill only if neither it nor one of its
  specializations is held; once none is left, the education list. Connections: the SRD has no
  rule for them, so the pack keeps the table's own as four free-text lists (contacts, allies,
  enemies, rivals), with no rule reading them;
- the alien traits' effects, read from the trait copies: a skill check adds Natural Pilot's DM
  (Piloting, Navigation) and, with the `swimming` situational choice, Natural Swimmer's; an
  attack with the unarmed strike adds Natural Weapon's damage; `roll-initiative` adds
  Cold-Blooded's −2 with `extremeCold`; Amphibious halves the Dexterity (rounded down) unless
  `state.inWater`; `great-leap` (Great Leaper only) is an Athletics check (Dex), a success
  jumping four squares plus the Effect;
- robots and drones: a robot is its own sheet, made by the `robot` start (`create-robot`: a model,
  and for the combat drone a gun among the ranged weapons; its characteristics, End 7 for a DM of
  0, Hull, Structure and armor set, its weapon equipped and its programs carried). It takes damage
  as a vehicle (`robot-damage`): the armor taken off, the Vehicle Damage table's hits (single,
  double, triple; past 33 points, a single hit per 3 more and a double per 6), each at a 2D6
  location: Hull (2, 6, 8; Structure once the Hull is gone), armor (7), power plant (3), sensors
  (4, 11), weapon or limb (5, 9), drive (10), computer (12). Destroyed at Structure 0, exploded
  below it. A character can also carry one, in the inventory. Its options (`robot-options`, at
  creation and in play, one at a time; the random robot takes none): armor +5 for 25% of the
  model's price, an integral system (a piece of gear built in for its price +50%) and an integral
  weapon (Cr10,000 + its price, ready), neither one already held; the price is noted on the robot
  (`robot.price`, the model's and a combat drone's gun to start), the owner's to pay;
- vehicles: carried, the owner's; `vehicle-damage` notes the damage on the vehicle's copy: its
  armor (less the armor hits) taken off, the Vehicle Damage table's hits, each at a 2D6 location
  (Hull 2, 6, 8, 12; sensors 3, 11; drive 4, 10; weapon 5, 9; armor 7). Once the Hull is gone, a
  Hull hit is the same row's internal hit (Structure, or the cockpit on 12: the pilot takes the
  damage, in the result). Destroyed at Structure 0, exploded below it;
- spacecraft: carried as well; `ship-damage` notes the damage on the ship's copy: its armor taken
  off, the Space Combat Damage table's hits (by 4 points; past 44, a single hit per 3 more and a
  double per 6), each at a 2D6 location. A vessel uses the External column until its Hull is
  gone, then the Internal one; a small craft (under 100 tons) its own column. A system takes three
  hits, later ones counting as Hull hits (sensors, M-drive, turret, armor at 0) or Structure hits
  (J-drive, power plant, bay, fuel, hold, bridge); Hull hits past the Hull are Structure hits.
  Destroyed at Structure 0. The crew hits and the power plant's radiation hit are in the result;
- **`space.yaml`**, space combat from a crew member's seat: `ship-attack` (a gunner: Turret or
  Bay Weapons, Dex by default, at the weapon's difficulty for the range, the pulse laser's -2,
  the target's evasive maneuvers and dodge, other DMs; a hit rolls the weapon's damage, a
  sandcaster's 1 point; a personal-scale target: -4 and the Scaling Damage dice times 50, with
  4D6x10 rads for some; a launcher fires a missile, whose to-hit roll comes from the check's
  Effect, 8+ for a smart missile, with its turns to impact), `missile-impact` (2D6 against that
  roll, -2 for a dodge; its damage and radiation hit), `ship-initiative` (2D6, +1 for the greater
  Thrust, the Captain's Tactics Effect; the reactions it gives), `crew-damage` (the Crew Damage
  table, Normal or Radiation, with a DM) and `ship-repair` (an Education-based Mechanics check
  repairing one to three hits of a system on a ship carried); the reactions `fire-sand` (a
  Turret Weapons check: 1D6 off an incoming beam, one call per beam, or 8D6 to each boarder),
  `point-defense` (a turret laser against a missile, destroyed, or a boarder, at the laser's
  personal-scale damage; -1 per further shot) and `trigger-screens` (Screens at level 0 or more,
  the matching screen: 2D6 + the level off the damage, the damper's removed radiation hit, the
  meson screens' radiation DM); `boarding-round`, a round of the abstract boarding rules (opposed
  Intelligence-based Tactics, the opponent's total given; a tie to the higher Intelligence; the
  degree, the internal hit or 2D6 internal damage, the next round's DM+2);
- **`vehicles.yaml`**, vehicle combat: `drive-vehicle` (the vehicle's skill, Dex, its Agility,
  -1 per drive hit, disabled at three; control, evasive action whose Effect is the attackers'
  negative DM, ramming, a stunt, weaving at a penalty, a failed weave a crash) and `collision`
  (1D6 per 10 kph to the vehicle through `vehicle-damage`, a quarter to secured passengers, the
  others thrown 3 m per 10 kph). The attack reads the Vehicle Design System's range bands (very
  long to continental), a weapon's own DM and +1 against a vehicle (`targetVehicle`);
- **`design.yaml`**, the Vehicle Design System as a design sheet, made by the `vehicle` start
  (`create-vehicle`): its choices are input fields (chassis 1 to Q, open or closed, armor material
  and 5% steps, reinforced Hull and Structure, propulsion and power plant with their drive codes,
  `auto` taking the smallest reaching the performance wanted, fuel hours, controls, agility bought
  or given up, accommodations, the standard design discount; the configuration options:
  environmental protection, open cargo bed or frame, self-sealing, streamlining, submersible,
  hydrofoils, wave-piercing hull; electrostatic armor, Reflec, stealth; fuel efficiency, extra
  wheels or legs, off-road, tilt rotors; the autopilot, communications and their type, sensors,
  computer, life support; the additional components and anti-missile systems by number, floats,
  folding wings, a full galley, an operating theater, holding tanks, a hot tub, refrigeration;
  gun ports; ammunition in spaces, tactical missiles and the ordnance carried, in a dedicated or
  general-purpose ordnance bay; a secondary propulsion, jump jets, a cargo trailer, a refueling
  station, research lab space, the manipulator arms' Strength and Dexterity; powered, animal-drawn
  or sailing), and formulas give the rest from the SRD's tables: tons and spaces, Hull, Structure
  and armor (and against lasers), each part's spaces and price, the drive performance on the
  chassis, speed, cruising speed and range (animal-drawn: by the animals' Strength, walking speed,
  Endurance and gait; sailing: by the wind and the medium), a secondary drive's performance and
  speed, a trailer's towing speed, a refueling station's hours, fuel, agility and initiative, the sensors' Comms DM,
  a submersible's dive depths, the cargo left, price (a chassis' cuts stop at 25% of its price),
  construction time and TL, and the design's problems (a power plant smaller than the
  propulsion, no movement, more parts than spaces, no cockpit, an option on the wrong vehicle,
  environmental protection without life support, more weapons than weapon points, a weapon too
  big for its mount, missiles without a missile rack, a dedicated bay with more than one
  ordnance type; an ordnance bay takes a weapon point per 60 of its spaces).
  `mount-vehicle-weapon` puts a vehicular weapon on it (fixed, pintle or ring, powered or not, a
  small or large turret, pop-up, a gun shield; its heavy, light or rotary version; coaxial, all
  its copies in one turret, a weapon point more for each beyond the first; how many) and
  `unmount-vehicle-weapon` takes it off: the weapons' spaces, weapon points, price and TL are
  read from those copies. The attack reads a mounted weapon's version: +1D6 heavy, -1D6 light or
  rotary, a light one's range a band farther; +1 with the laser guidance component against a
  stationary target for a weapon the SRD lists as laser-guided (mortars, howitzers, artillery guns,
  autocannons). A weapon that fires ammunition counts its rounds (`design.roundsFired.*`, a burst
  its 3 to 100): its spaces of ammunition give the rounds it carries (`design.roundsLeft.*`), and
  an attack beyond them is refused (`no-ammo`); `reload-vehicle-weapons` fills them again.
  `launch-vehicle-munition` fires a missile, torpedo
  or bomb the design carries (not at Personal or Close range, nor beyond its own): the gunner's
  Turret Weapons or Bay Weapons check gives the to-hit roll by its Effect (a smart missile's is
  8+; +1 with a missile guidance system against a moving target), then the damage, a nuclear or
  antimatter missile's radiation hit, a nuclear or antimatter bomb or torpedo's rads, and the
  turns to impact; the design carries one fewer;
- **`ship-design.yaml`**, Ship Design and Construction as a design sheet, made by the `ship` start
  (`create-ship`): hull (100 to 5,000 tons, or a small craft of 10 to 95 tons with its own
  tables), configuration, armor steps, the Thrust and Jump wanted (drive codes `auto` or set; the
  power plant at least the larger), jumps and weeks of fuel, bridge or cockpit, computer and its
  options, electronics, staterooms, berths and barracks, the additional components, turrets
  (single, double, triple, pop-up, fixed), turret and bay weapons, screens, missiles and sand, the
  armor options (Reflec, self-sealing, stealth), the star drive (jump, warp, teleport,
  hyperspace) and power plant (fusion, fission, antimatter), the software (Auto-Repair, Evade,
  Fire Control, Jump Control), armories, launch tubes, hangars, escape pods, repair drones and a
  custom hangar, the standard design discount. Formulas give the Hull and Structure, armor, drive performance, each
  part's tons and price (MCr), fuel, hardpoints, minimum crew, cargo, price, construction weeks
  and TL, and the design's problems (power plant too small, more parts than tons, mounts or
  weapons, a small craft's limits, too little fuel, scoops on a distributed hull, software rated
  above the computer, a hull too big for the hyperspace portal);
- **`trade.yaml`**, speculative trade (Trade and Commerce) on the world the character is on now
  (`world.*`: its profile entered, its trade codes computed as the homeworld's):
  `find-trader` finds a supplier or a buyer (Broker, a black market's Streetwise, or online with
  Computer on a TL 8+ world; the starport's DM, -1 a previous attempt this month,
  `trade.attempts`); `goods-available` lists a supplier's goods in `trade.available.lot*` (every
  Common Good, 1D6 D66 rolls, 61 to 65 only on a black market, which also has the illegal goods
  the world's trade codes call for); `buy-goods` and `sell-goods` get a price (Broker with Int or
  Soc, the largest Purchase DM less the largest Sale DM, or the reverse to sell, the other party's
  DM, the Modified Price Table; a local broker's skill, 1 to 4 within the starport's maximum, for
  5% a level, paid at once) through `trade-price`, and leave the offer on the table
  (`trade.offer*`); `close-deal` accepts it (the cash paid or received, the tons into or out of
  the hold, a sale's profit on their cost) or refuses it;
- **`starship.yaml`**, a starship's business (Starship Revenue, Starship Expenses):
  `available-freight` rolls the freight and passengers the current world's starport offers
  (Available Freight and Passengers); `ship-revenue` pays a trip (Cr1,000 a ton of freight, the
  high, middle and low passages, double occupancy, a mail contract and its 1D6-1 tons), within
  what the steward can look after (two high or five middle passengers a level of Steward, level 0
  included, a ton of luxuries a level), each low passenger revived on Endurance, Easy (+4), with
  the medic's assistance; `charter` (a non-starship by the ton and hour, a starship by the
  two-week block); `ship-expenses`, a month's mortgage (1/240 of the cash price, less the ship
  shares), salaries, life support, fuel (refused where the starport doesn't sell it), port fees
  and maintenance, paid from the cash, the rest to the debt; `maintenance-check`, skipped
  maintenance (2D6 + the months, a system degraded on 8+, 1 to 3 hits); `jump`, a jump (Jump
  Procedure): the navigator's plot (Navigation, Education, Easy (+4), -1 a parsec; a failed plot
  stops the jump, or misjumps if the crew jumps anyway), a plot made earlier, or a course tape
  (-1 a month out of date), the engineer's Engineering (Education, Average) whose Effect helps
  the Jump Success Roll (2D6; -2 a jump drive hit, read on the ship, -2 unrefined fuel, -8 within
  the hundred-diameter limit): misjump on 0 or less (1D6 x 1D6 parsecs), accurate on 8+,
  inaccurate otherwise (1D6 days' travel), with the 148 + 6D6 hours in jump space and the
  critical hit of a hard emergence; `buy-jump-tape`, a course tape bought (Cr1,000 a parsec, at a
  Class D or better starport on a populated world);
- **`worlds.yaml`**, Worlds: `roll-world` rolls a world's Universal World Profile, each value
  from those before it (Size, Atmosphere, Hydrographics with their DMs, Population with its DMs,
  Starport, Government, Law Level, Technology Level with its DMs and minimums; an uninhabited
  world has Government, Law and TL 0), for the current world (`world.*`) or the homeworld
  (`roll-homeworld` uses it, a homeworld inhabited); for the current world also the system's
  Population Modifier (1 to 9, the profile's one digit, though 2D6-2 may give 10), planetoid
  belts and gas giants, the bases and their code (naval, scout, pirate) and the Amber Zone it is
  a candidate for (Atmosphere 10+, Government 0, 7 or 10, Law Level 0 or 9+; a Red Zone is the
  referee's). The world's name, hex and allegiance are entered; what each value means (World
  Size to Starport Class Services) are formula fields whose texts the import takes from the SRD's
  tables;
- **Star mapping** (`worlds.yaml`): a map is a subsector (8 hexes by 10), a quadrant (2
  subsectors by 2) or a sector (4 by 4), its subsectors named (A to D, or A to P), its systems the sheet's
  features (`system`, `content/systems/system.yaml`, written by hand): each copy holds its column,
  row and cube coordinate across the whole map (distances in parsecs on the hex grid; trade
  routes cross subsectors), its primary world's profile,
  name, allegiance, travel zone, trade codes and trade routes. `roll-subsector-column` rolls a
  column's ten hexes in one subsector row (1D6 + the density's DM, a world on 4+: rift -2, sparse -1, dense +1; `roll-world` with
  `target: none` gives the profile as its data); `clear-subsector` removes them; `edit-system`
  names a system, its allegiance (Polities and World Allegiance) and zone; `visit-system` makes it
  the current world; `system-trade-routes` maps a system's trade routes (Trade Route Worlds: within
  four parsecs, Industrial or High Tech with Asteroid, Desert, Ice-Capped or Non-Industrial, High
  Population or Rich with Agricultural, Garden or Water World, joined by a Jump-1 or Jump-2 route:
  within two parsecs, or through a system within two of both); `subsector-trade-routes` those
  of a column's ten hexes. A map is rolled and mapped ten hexes at a time: one action runs at most
  1,000 steps. The Subsector start makes a sheet for it; a character can hold one too.
- **`encounters.yaml`**, encounters: `starship-encounter` (Starship Encounters: 1D6, a 6 an
  encounter; its type on 2D6 and its 1D6 table, a warship on 1D6 more; the range, Very Long in
  deep space or Medium near a planet, one category closer on a failed Comms check, the IFF
  transponder DM+4; whether it is a debris hazard, a Comms DM-2 or a jettisoned cargo pod);
  `space-hazard` (debris: 1D6 per point of Thrust unless a Piloting check succeeds, on a ship
  carried); `social-encounter` (Encounter Types Overview: legal on the Law Level or less on 2D6,
  random 8+, patron 9+, rumor 7+; the D66 tables); `law-enforcement` (Potential Law Enforcement
  Encounters: 2D6 + the situation's DM below the Law Level: a check, an investigation or
  combat); `sentencing` (2D6 + the crime's DM from the Law Level, the smuggled goods' law level
  for smuggling, an Advocate check's Effect off; the sentence with its fine, months or years
  rolled); `influence-attitude` (a Difficult Soc check, Liaison by default: one step better, two
  on an exceptional success, one worse on an exceptional failure); `wilderness-encounter` (5+ on
  1D6, the type from the 1D6 or 2D6 Animal Encounter Table Template, an event on the 2D6 one);
  `animal-reaction` (Animal Reactions by Subtype, on an animal's sheet). An animal is its own
  sheet, made by the `animal` start (`create-animal`, creation.yaml): its terrain and type (or
  the 1D6 template's), the locomotion and DMs of the Terrain DM Chart, its subtype, Size (weight,
  Str, Dex, End dice), Int 0 or 1, Instinct and Pack (in Edu's and Soc's places) with the
  subtype's modifiers, the number appearing by Pack, its weapons (equipped, the attack's damage
  by Strength plus their dice), armor (natural armor) and speed, Athletics, Recon, Survival and
  Natural Weapons with 1D6 ranks spread among them, the subtype's skills first. A characteristic
  goes up to 54 for an animal's 9D6.
- **`psionics.yaml`**: learning a talent, a talent's check and its cost, recovery, inhibitors;
- **`creation.yaml`**: `create-character` (guided and random): species, characteristics,
  Psionic Strength, the homeworld (its profile rolled by `roll-homeworld`, or the one set on the
  sheet), background skills (the first two from the homeworld's, the rest from education),
  the rule for a failed survival roll (a mishap, the SRD's optional rule, recommended, or death),
  then careers one after another (`serve-career`, a sub-action, since groups don't nest):
  qualification (−2 a previous career, failed after a crisis), the Drifter or the Draft (once),
  basic training, the rank 0 skill, then terms: anagathics or not (a second Survival check, 1D6 x
  Cr2,500 of debt, a DM on aging of the terms taken in a row; stopping is an aging roll at once),
  survival, commission or advancement and the rank skill, Skills and Training (`training-roll`,
  one to three a term), aging (`creation-aging`), reenlistment (a 12 must stay, within seven
  terms); mustering out, a Weapon benefit a weapon of the player's choice, gun or blade
  (`benefit-weapon`: later ones a level of its skill, or another weapon); then the starting
  equipment (`buy-equipment`: weapons, armor and gear one at a time with the cash held, only what
  it pays for, one already held adding to its quantity; the random start buys nothing), the
  debt paid from the cash first (Medical Debt). An injury's lost points may be bought back at
  Cr5,000 each, and the employer pays a share of that care and of an injury crisis
  (`creation-medical`: 2D6 + rank on the career's Medical Bills line, `medicalBills`).
  `gain-skill` picks a cascade's specialization; `creation-mishap`, `creation-injury` and
  `creation-crisis` (a characteristic at 0 costs 1D6 x Cr10,000 of debt and comes back to 1) do
  the rest. The example character is
  `examples/characters/extensions/ogl-sf-classical-teo-varga.yaml` (a random start: a Belter's
  term ended by a mishap, then three as an Agent, an auto pistol from his benefit, his cash gone
  to his debt). 300 random and 100 guided starts finish in the engine.

### The classical SF sheet

**`classical.ts`** (port 5185) is the pack's sheet: one page with two modes, Create
(`classical-create.html`) and Play (`classical-play.html`), switched in its header, as the
superhero sheet's ([above](#the-superhero-sheet)): each mode its page, framed and kept loaded, the
character the server's session passed from one to the other. The server is the universal tools'
(`universal-lib.ts`) with the route of `classical-lib.ts`: `/api/data`, the pack's skills,
careers (with their rank titles), species, alien traits, psionic talents, weapons, armor, gear and
trade goods, with their fields and descriptions. `classical-common.js`, served by the same server, holds what
both modes share. It lists the characters of `examples/characters/` that use `ogl-sf-classical`
and saves to `extensions/`.

- **Create** (`classical-create.html`): a new character, then the guided or random start; each
  pause as a form, the recommended choice marked, "Recommended for the rest" taking it and every
  later one. Beside it, the character as it grows: species, UPP and age, the characteristics and
  their DMs, the careers with their terms and rank titles, the skills, alien traits, cash and
  debt, the equipment and the history (mishaps, injuries, crises in words). The identity (name,
  gender, homeworld's name), the homeworld (its UWP, law and trade codes, and its profile as
  inputs, for "The profile on the sheet"), the connections (each list's entries, one added by its
  field or removed by its ×) and the YAML. A robot (the Robot start) shows its model, Hull,
  Structure, armor (with its upgrades) and price. A vehicle design (the Vehicle design start) shows
  its editor instead of the homeworld and connections: every choice, recomputed at once, and what
  it gives (speed, agility, spaces by part, cargo, the sensors' DM, autopilot, dive depths, its
  weapons and weapon points, price, problems); Play shows the same summary, and mounts weapons
  through Other actions. A ship
  design (the Ship design start) shows its own editor and summary the same way. An animal (the
  Animal start) shows its line in the Universal Animal Format (weight, subtype and type, terrain
  and locomotion, profile, number appearing, weapons with their damage, armor, speed), Ins and
  Pack for Edu and Soc, and no homeworld, connections, world or trade. The encounters run from
  Other actions. The star map section (a character's or a Subsector sheet's): its name, extent,
  density and subsectors' names, Roll the map and Trade routes (ten hexes at a time, with the
  progress shown), Clear, the map (the hexes, the subsectors' borders, letters and names,
  each system's starport, world (blue with water), gas giant, name and zone ring, the trade
  routes drawn; a quadrant's and a sector's hexes smaller) and the list (hex, subsector, name, UWP, bases, codes, zone, allegiance, routes), each system
  to Go to (the current world) or to Name.
- **Play** (`classical-play.html`): a characteristic clicked rolls its check (difficulty, bonus;
  in water, for an amphibious species); a skill clicked rolls a skill check (characteristic,
  difficulty, an Expert program held, bonus, swimming), any other skill from the list. Damage (its
  Effect, a laser) and healing, the drug wearing off, sleep; the initiative and its roll (extreme
  cold), aiming, and the attack with all its parameters and the pack's situational modifiers. The
  equipment: quantity, worn or ready, a drug taken, an accessory fitted to a weapon, an item
  removed; a weapon, armor or piece of gear added, bought from the cash or not. Psionics once the
  Psi is tested: a talent used, learned, the Psi recovered. The careers, the cash, debt and age,
  the identity, the homeworld's UWP, law and trade codes, the connections, any other action the
  pack offers as a form, and the last result with its rolls and what it changed. A robot shows its
  model, its Hull and Structure left, its armor and the hits by location, and takes damage as a
  vehicle; its price, and its integral systems and weapons marked in the inventory; Destroyed or Exploded as badges. Robots, vehicles and spacecraft can be added to the inventory;
  the integral weapons can't. A vehicle carried shows its Hull, Structure and armor left and its
  hits, and takes damage from its row; a spacecraft as well, with its systems' hits. The world
  the character is on: its line (name, hex, UWP, bases, trade codes, zone, PBG, allegiance), what
  each value means, rolled or entered. Trade: the attempts this month and the black market; a supplier or a buyer found, the supplier's goods listed (tons,
  base price, each to buy), the offer on the table to accept or refuse; the cargo in the
  inventory with what it cost, each to sell. A starship's business: the freight and passengers on
  offer, a trip's revenue, a charter, the month's expenses (the first ship carried by default)
  and skipped maintenance. A form's optional choice (a ship, an Expert program) may be "none".

Driven in a headless browser: a random and a guided start, then Teo Varga in Play (checks, a
Cloth armor worn for 9, a laser sight fitted, the combat drug for +4 initiative, an attack,
damage stopped by the armor, the drug worn off and slept off), the switch from one mode to
the other, and a homeworld set to an asteroid (C000744-C, As Ht Na Va) whose skills the first
background pick offers. A cargo robot made by the Robot start (Str 30, Hull 2, Structure 2, armor
8), then 20 and 40 points of damage: hits on its limb and drive, its armor down to 5. A repair
robot made with armor +5 and an integral dagger: armor 5, Cr22,510, the dagger marked integral. A
vehicle design changed to a 5-ton grav vehicle (fusion, two steps of bonded superdense, advanced
controls, +1 agility): armor 18, 300 kph, Cr260,006, then Cr234,006 as a standard design. An
8-ton vehicle with hostile protection, class II communications, standard sensors, a model 1
computer, an autopilot, an airlock, two gun ports and Reflec: armor 6 against lasers, sensors
DM -4, design TL 10, Cr1,509,631; open, an option on the wrong vehicle; in Play, a TL7 pulse
laser in a small turret: 3.5 spaces, 1 of 1 weapon points, Cr108,000 more. A
ship design set as the Merchant Trader, with Jump Control/1: 85 tons of cargo and MCr34.93 (the
SRD's, 85 tons and MCr34.929); then Reflec, a hyperspace drive, an antimatter plant, an air/raft
hangar and Evade/1: armor 5 against lasers, no fuel, 94 tons of cargo, the software too big for
the model 2 computer; then a 10-ton small craft with a pulse laser, its problems listed. A
G/Carrier added to Teo Varga (Hull 1, Structure 2, armor 18), then 30 and 50 points of damage:
its Hull gone, then exploded. A Merchant Trader added (Hull 4, Structure 4, armor 2), then 20 and
three times 30 points of damage: Hull and armor gone, hits on the hold, the power plant (a
radiation hit) and the crew. A 5-ton grav vehicle design (Hull 1, Structure 1, armor 18) damaged
in Play on its own copy: 30 points, a weapon hit; 60, exploded; a 200-ton ship design, 40
points: Hull gone, a power plant hit. The Fire Sand, Point Defense, Trigger Screens and Boarding Action
forms run. A vehicular machine gun added and fired, a ground car driven, then a
collision at 45 kph: its damage on the ground car's cockpit. Teo Varga on a world set to
A875944-D (Hi Ht In): a supplier looked for, the goods listed, a ton of Basic Consumable Goods
bought for Cr2,000, a sale offer refused, then a sale at Cr600 (a loss of Cr1,400). At a class B
starport: the freight and passengers on offer, 40 tons and 5 low passengers delivered (Cr45,000,
the five revived), a month's salaries without a ship (Cr10,000), skipped maintenance, a charter.
A world rolled for Teo Varga (AAB877A-B, Fl, bases A, an Amber Zone candidate, PBG 212, each
value's meaning shown), then named Regina in hex 1910, a Red Zone. In the engine, 400 worlds
rolled keep the SRD's constraints (an uninhabited world's Government, Law and TL at 0,
Hydrographics 0 at Size 0 or 1, a belt around a Size 0 world, the bases their starports allow,
the TL minimums). An animal made by the Animal start (Jungle, Carnivore: a 1kg pouncer flyer,
1810D8, #App 2D6, claws +1 and stinger +1 for 2D6) and its reaction rolled; the space encounter,
space debris, social encounter, law enforcement, sentencing, attitude and wilderness forms run
for Teo Varga. In the engine: an encounter in 18% of the checks (a 6 on 1D6), every one of the 63
entries reached (the three warships among them), a failed Comms check a range closer; 300
animals made at random, every subtype among them, each with weapons and skills; a chaser's
reaction; an animal's claws hitting for 2D6 + the Effect. A subsector rolled for Teo Varga (39
systems, 85 trade routes drawn), a system named Regina (allegiance Na) and visited: the current
world D864A9D-4, Hi Lt, an Amber Zone. In the engine: 38 to 59 systems out of 80 for a standard
or dense subsector, 13 for a rift, 27 for a sparse one; every system's trade routes the same as a
separate count's (114 to 176 a subsector); a visited system's profile and trade codes the same as
the world's. A quadrant (163 systems, 293 trade routes, 52 of them between subsectors) and a
sector (628 systems, 1,306 routes, 389 between subsectors) rolled in the engine, every route the
same as the separate count's. On the sheet: a quadrant rolled in 9 seconds (144 systems), its 196
routes in 15, its last system visited; a sector rolled in about two minutes (639 systems), its
1,149 routes in about three and a half, its subsectors lettered A to P.

### Not yet modelled

The other items' effects (narrative, in their text: panaceas, the telescopic
sights' alignment, a silencer, explosives multiplied by the Demolitions Effect, the Intelligent
Interface an Expert program needs); the alien traits that only describe (an environment, a
reaction, a check the referee calls for: Caste's halved social DMs, Engineered's medical DM, Fast
Metabolism's halved Endurance for fatigue, Huge's +1 to be hit, Notable and Weak's racial maximum,
speeds) and the species' maturity and aging ages; the robots' traits, the
effects of a system's hits (in their text), and a vehicle's further system hits (a third
sensors hit stays a sensors hit); vehicle movement and speeds, which are the referee's; in the
Vehicle Design System, a jump jet unit's flying speed (the SRD gives it no base speed), a heavy or rotary
weapon's rate of fire, one mount per weapon
(the same for all its copies; a coaxial turret holds copies of one weapon); the rest of space combat (range and positions
are the referee's, the pilot's and sensor operator's actions, docking among them, are skill checks
whose DMs go to the attack; sand canisters are the gunner's to count; a boarding's internal
damage is applied by hand), the radiation hit's armor DM applied by hand, a dreadnought's two sections; in ship design, briefing rooms
(no size or price; their +1 Tactics DM to plan a mission is the referee's), the beam laser (unpriced); in trade, the time a search or a deal takes, the law level's
restrictions (the referee's) and unusual cargo; in worlds, polity borders and communications
routes (the referee's lines); in encounters, the referee's own tables (an animal is
made one at a time), the 2D6 template's events, the police's further response after a check.

## The universal tools

They work for any pack under `packs/`, with nothing of a pack written in their code: the engine
says what to ask (`startAction` pauses, `describeAction` parameters) and the pack's i18n gives the
text (`@opencharacter/text`, `describeNeed`).

**`universal.ts`** is one page with two modes, switched in its header. A new character starts in
Create; a loaded one in Create while it is being created, else in Play. The mode is the server
session's (`/api/mode`): in Create, the pack's action groups are read as while creating, even once
the character is finished (after a random start, or one loaded), so a pack that hides its actions
of play while creating (SagaS, Jazz Age, D100 heroic, first edition) keeps them out of Create. A
pack that doesn't (Fate, 5e, Draw Steel…) shows them in both modes. The page also loads, saves (a
loaded character back where it was, any other to `extensions/`) and shows the YAML.

- **Create**: pick a pack, a new or saved character, and one of the pack's creation starts.

  - **Pauses**: each pause becomes a form: a list of options with the recommendation, a budget
    allocation with the cost of each amount, or values to hand out. "Finish automatically" takes
    every recommendation. A pause on a step tagged `identity` (or `<x>.identity`, the first
    edition's `creation.identity`) shows the character's `identity.*` input fields above its
    options, the languages and notes aside: the name, age and the like are typed there.
  - **Actions**: with the pack's action groups, the actions of the groups shown, under each
    group's heading, the others folded away; without groups, the actions tagged `creation` come
    first and the others are folded away. One click opens the action's form, built from its
    parameters.
  - **Input fields** can be edited; beside them, the character as it stands: rules issues, fields
    by group, the copies as one table per content type with their total in its own column.

  The guided and random starts of 15 packs on disk were tested (the first edition pack's, so far,
  with the engine only), and the random starts of the two ORC packs (PF2, read from git on
  Windows: [PF2 in the universal tools](#pf2-in-the-universal-tools)).

- **Play**: load any example character and play it:

  - **Actions**: the rules' actions, under the pack's action groups (its display hints, in their
    order; the others under "Other"); in one row without groups. The items' actions stay on
    their copies. One click runs an action with its defaults; "…" opens its form.
  - **Sheet**: fields by display group and rules issues.
  - **Abilities** and **Items**: the character's copies in its two lists, `features` (skills,
    spells, class features…) and `inventory` (what it carries, the types marked `carried`), each
    with its state, its computed values and its actions. They include the standard copies not
    saved yet (every SagaS skill at its initial level). A copy is named with its text state (a
    specialty: "Foreign languages (German)"). The pack's display hints decide what shows: a copy
    only hidden groups list is left out, and the title counts it ("34 hidden by the pack": SagaS
    skills above the universe's technological level). "Not held" leaves out the items the hints
    would hide once held, found on one trial sheet that holds them all. Each list has its own
    filters, and a text filter:
    - Abilities, by mode: all; changed (a number in its state away from its initial value: for
      SagaS, points spent on a skill); total > 0 (the first number the sheet computes for it).
    - Items, by type and by mode: all; changed (for an item, a number in its state away from its
      initial value, such as uses or charges taken; SagaS weapons and armor have none, so the
      list stays empty); not held (the pack's items of the chosen type the character doesn't
      carry, greyed, with their fields; no actions of their own: a rules action adds them,
      such as `acquire-item` in the SagaS, Jazz Age, D100 heroic and first edition packs).
    - The three sections fold (click their title); the filters and folds are kept between
      sessions.
  - **Situation**: the situational choices apply to the next action.
  - **Log**: each roll's dice, faces, total and band, the outcome's data, and which fields changed.
    Changes meant for another character are listed but not applied.
  - **Offers**: the rules' follow-ups can be run or dismissed.
  - **Input fields** can be edited.

  Tested on the example characters on disk (32 at the time), and the 19 ORC ones read from git on
  Windows.

There is no "Improve" mode: OCF has no common mark for a pack's advancement actions (SagaS,
D100 heroic and a few others tag them `advancement`, Fate `milestone`, others nothing), so they stay
in Play, under the group each pack gives them.

An answer that doesn't fit a pause (an allocation over its budget or past a field's limit) leaves
the pause as it was: the page shows the engine's reason and asks again, and the action isn't
lost.

Limits of the universal tools:

- Handoff pauses (another character's turn in an action) aren't answered.
- Only on/off situational choices are offered.
- Pending choices outside an action are counted but not answered.
- A pack without fields display groups shows its fields in one table.

## VS Code setup

- `.vscode/launch.json`: "Exécuter le fichier TS courant (tsx)" runs the open file with
  `--import tsx --conditions @opencharacter/source`, in the integrated terminal (F5).
- `.vscode/settings.json`:
  - Code Runner runs TypeScript the same way, in the terminal, after saving (the ▶ button);
  - `yaml.schemaStore.enable: false` stops SchemaStore from validating every `dice.yaml` against
    an unrelated schema;
  - the explorer indents a folder's files by 16 pixels (`workbench.tree.indent`, 8 by default) and
    always shows the indent guides (`workbench.tree.renderIndentGuides`): a sub-folder's files, such
    as `examples/characters/extensions/`'s, stand apart from their parent's.

## GitHub setup

This repository (`origin`, <https://github.com/AlainPeres/OCF_Extensions>) keeps OCF's history,
with the OCF repository as `upstream`. It inherits OCF's workflows, and they don't fit a fork
that adds a pack:

- **CI is disabled** (Actions → CI → Disable workflow). OCF's tests treat every pack under
  `packs/` as an official one: `build.test.ts` and `validate.test.ts` expect an exact list of
  packs, `packages.test.ts` expects 20 published packages (OCF's 4 packages and 16 packs), and
  `licenses.test.ts` expects the `@opencharacter/packs` bundle's LICENSE to name every pack. With
  our packs (`packs/sagas/core`, `packs/sagas/magic`, `packs/sagas/psionics`,
  `packs/sagas/supers`, `packs/lovecraft/jazz-age`, `packs/d100/heroic`, `packs/ogl/1e`,
  `packs/ogl/supers`) they fail: `packages.test.ts` finds 28 packages (26 on Windows, without the
  ORC packs).
  Adapting them would mean changing OCF's files and conflicts on every merge from `upstream`.
- **Release is disabled** too. On every push to `main` it would try to publish to npm, under the
  `@opencharacter` scope, every package not yet there, `@opencharacter/sagas-core`,
  `@opencharacter/sagas-magic`, `@opencharacter/sagas-psionics`, `@opencharacter/sagas-supers`,
  `@opencharacter/lovecraft-jazz-age`, `@opencharacter/d100-heroic`, `@opencharacter/ogl-1e` and
  `@opencharacter/ogl-supers` included.
- **Website** (`pages.yml`) runs only by hand; it stays as is.
- **Dependabot is off**: `.github/dependabot.yml` is removed and its settings are off (Settings →
  Code security). Dependency updates come with the merges from `upstream`.

Disabling a workflow changes no file, so merges from `upstream` aren't affected. Re-enable one
from the same menu.

Without CI, check locally before pushing:

```sh
npx oxlint --deny-warnings
npx oxfmt --check packs/sagas packs/lovecraft packs/d100 packs/ogl scripts/extensions README_EXTENSIONS.md
pnpm typecheck
pnpm validate
```

While working on one pack, `scripts/extensions/validate-pack.ts` runs the same checks on it
alone, in a few seconds instead of half a minute: the pack (its schemas, references, formulas,
texts and engine load; its dependencies are loaded with it, not checked) and the example
characters that use it. `pnpm validate` still checks the whole repository before a commit.

```sh
node --import tsx --conditions @opencharacter/source scripts/extensions/validate-pack.ts d100-heroic
node --import tsx --conditions @opencharacter/source scripts/extensions/validate-pack.ts packs/sagas/core
```

It takes pack IDs or folders, several at once, and exits 1 on any error. Characters with
homebrew, or using a pack it didn't load, are left to `pnpm validate`.

`pnpm lint` runs `oxfmt --check` on every file. With `core.autocrlf`, OCF's files are CRLF on
disk, so on Windows it flags almost all of them; check only the files you changed, as above.

On Windows, `pnpm test` fails in many places that have nothing to do with our packs: the ORC packs
are missing, paths use `\`, symlinks need rights, and `git archive` stops on `con.yaml`.

### Our changes to OCF's files

Two OCF bugs are fixed here, in OCF's own files: a merge from `upstream` keeps them unless OCF
changes the same lines (then take OCF's version if it fixes the bug, or reapply the line).

- **`scripts/validate/checks.ts`** (`ungroupedFields`): a fields group's `members` query that
  names fields by `@ID` (`item.id in [@hp.current, @hp.max]`, as our packs do) was evaluated
  without resolving the `@ID`, so `hp.current` never equalled the field's qualified ID
  `ogl-1e:hp.current` and every such field was reported "in no display group" (506 false
  warnings). The query now resolves `@ID` to the field's qualified ID, as computeSheet does.
- **`scripts/release/packages.test.ts`**: each `publishable` test compared `repository.directory`
  (`packages/engine`) with a folder built by `join`, `packages\engine` on Windows; it now compares
  it with `/` separators.

## Windows notes

### The ORC packs are left out

`packs/orc/2e/content/boosts/con.yaml` and `packs/orc/sf-2e/content/boosts/con.yaml` can't exist on
Windows: `CON` is a reserved device name (like `PRN`, `AUX`, `NUL`, `COM1`…), whatever the
extension. Git can't check them out, so this clone uses a sparse checkout that leaves out the whole
`packs/orc/` folder and the ORC example characters:

```sh
git sparse-checkout list    # /*  !packs/orc/  !examples/characters/orc-*.yaml
```

The consequences:

- the ORC packs (`orc-2e`, `orc-sf-2e`) aren't on disk, so `pnpm validate` checks 20 packs (OCF's 13 others and our 7);
- the ORC example characters (`examples/characters/orc-*.yaml`) aren't on disk either, since their
  pack is missing. Git knows they are left out on purpose, so `git status` stays clean;
- the tests that read the ORC packs fail with `ENOENT … packs/orc/2e/pack.yaml`;
- `git sparse-checkout disable` would bring the folder back, but on Windows the checkout of
  `con.yaml` fails;
- the universal tools still load both packs, from git (next section);
- the clone has `core.protectNTFS` set to `false`, or git couldn't even hold `con.yaml` in its
  index ([Windows](#windows)).

The real fix belongs to OCF. The file exists because each attribute boost is a content item, one
file per attribute (`content/boosts/str.yaml` … `con.yaml`). The 5e packs model the same need
without one: `ability` is a family (`[str, dex, con, …]`), and a choice picks plain values
(`from: { values: [int, wis, cha] }` in `packs/5e/srd-5.2/content/backgrounds/acolyte.yaml`) with
an effect on the matching field. Modelling boosts that way, or renaming the six boost items,
would make the repository checkable on Windows; either needs upgrade scripts for saved
characters, so it is OCF's to do. An issue proposing both goes on the OCF repository (Issues, or
Discussions: there is no other forum).

### PF2 in the universal tools

The ORC packs are the rules of Pathfinder Second Edition and Starfinder Second Edition, as Paizo
released them under the ORC License:

| Pack        | Name in the tools                          | Game                                                                            |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------------------- |
| `orc-2e`    | Second Edition fantasy rules (ORC)         | Pathfinder 2e, the Remaster: Player Core, Player Core 2, GM Core's player rules |
| `orc-sf-2e` | Second Edition science-fantasy rules (ORC) | Starfinder 2e: Starfinder Player Core                                           |

The ORC License covers the game mechanics, not the Reserved Material: the "Pathfinder" and
"Starfinder" trademarks and the setting. So the packs carry generic names, the books' credit line
in `pack.yaml`, and none of the world (Golarion, deities, nations, planes, characters).

On Windows they aren't on disk, so `universal-lib.ts` reads them from git instead. At start, it
lists what `HEAD` holds under `packs/` and `examples/characters/` but the disk doesn't, reads that
YAML into memory with one `git cat-file --batch`, and builds each pack as `readPack` does (rules
and content in path order). Nothing is written to disk, and nothing in the code names the ORC
packs: any pack a sparse checkout leaves out is read the same way. On macOS or Linux the
files are on disk and this doesn't kick in.

- Both packs are listed with their two creation starts, guided and random.
- The 19 ORC example characters (`orc-*.yaml`: 17 for `orc-2e`, 2 for `orc-sf-2e`) are listed and
  load. Saving one writes it to
  `examples/characters/extensions/`, since its own place is left out of the checkout.
- The version read is the commit checked out (`HEAD`): after `git merge upstream/main`, restart the
  tool to get the new one.
- The first load of `orc-2e` takes about 6 seconds (over 4,600 content files).
- Only the universal server does this: `pnpm validate` and `pnpm test` still skip the ORC packs, and
  the packs can't be edited on Windows.

### pnpm's links to the ORC packs

pnpm fills `node_modules` with links (junctions) to the workspace packages.
`packages/packs/package.json` lists both ORC packs as dependencies (`"@opencharacter/orc-2e":
"workspace:^"`), so `pnpm install --frozen-lockfile` succeeds but creates two links to the missing
`packs/orc/` folders:

```text
packages\packs\node_modules\@opencharacter\orc-2e
packages\packs\node_modules\@opencharacter\orc-sf-2e
```

They are broken, and Windows Explorer stops on them when copying the folder. Remove them after each
install; `cmd /c rmdir <link>` (without `/s`) removes a junction only, never what it points to:

```powershell
cmd /c rmdir packages\packs\node_modules\@opencharacter\orc-2e
cmd /c rmdir packages\packs\node_modules\@opencharacter\orc-sf-2e
```

If an install ever fails because it can't find those workspace packages, remove the two lines from
`packages/packs/package.json` locally, then tell git to ignore that local change so it is never
committed:

```sh
git update-index --skip-worktree packages/packs/package.json
```

(`git update-index --no-skip-worktree packages/packs/package.json` undoes it.)

### Reinstalling dependencies (`pnpm install`)

Our packs' `package.json` (`packs/sagas/core`, `packs/sagas/magic`, `packs/sagas/psionics`,
`packs/sagas/supers`, `packs/lovecraft/jazz-age`, `packs/d100/heroic`, `packs/ogl/1e`,
`packs/ogl/supers`) make them
workspace packages, like every pack, and `pnpm-lock.yaml` has their entries (a dev dependency on
the engine each, and for the three SagaS supplements a dependency on `sagas-core`,
`workspace:^`, added by hand like the other packs'). So `pnpm
install --frozen-lockfile` works as is, then remove the two ORC links
([above](#pnpms-links-to-the-orc-packs)).

Don't run a plain `pnpm install` on Windows: it would rewrite `pnpm-lock.yaml` without the ORC
packs, which aren't on disk. If a merge from `upstream` ever drops one of their entries (a frozen
install then stops with `ERR_PNPM_OUTDATED_LOCKFILE`), add it back in path order
(`packs/d100/heroic` before `packs/draw-steel/heroes`, `packs/lovecraft/jazz-age` before
`packs/mork-borg/core`, `packs/ogl/1e` then `packs/ogl/supers` before `packs/orc/2e`, `packs/sagas/core`, then
`packs/sagas/magic`, `packs/sagas/psionics` and `packs/sagas/supers`, before `packs/swn/revised`),
the same for all but the path:

```yaml
packs/sagas/core:
  devDependencies:
    '@opencharacter/engine':
      specifier: workspace:*
      version: link:../../../packages/engine
```

A SagaS supplement adds its dependency on `sagas-core`:

```yaml
packs/sagas/magic:
  dependencies:
    '@opencharacter/sagas-core':
      specifier: workspace:^
      version: link:../core
  devDependencies:
    '@opencharacter/engine':
      specifier: workspace:*
      version: link:../../../packages/engine
```

Reinstall when VS Code or `tsc` can't find a dependency's types, for instance "Cannot find type
definition file for 'vite/client'" in `apps/web-editor/tsconfig.json`. An interrupted copy of
`node_modules` can leave package links empty (`vite`, `react`, `react-dom`, `yaml` in
`apps/web-editor`, `astro` and `tsx` in `apps/website`), and the install recreates them. Then
reload the VS Code window (Ctrl+Shift+P, "Developer: Reload Window") if the error stays.

### Copying the repository folder

To get the repository on another machine or folder, clone it ([Getting the
repository](#getting-the-repository)). This section is for copying a working folder as it is, as
this one was first made from an earlier local folder, `opencharacter`. To copy a clone from WSL,
see [Windows, cloned through WSL](#windows-cloned-through-wsl).

Windows Explorer stops on the first broken link and can't leave a folder out. Use `robocopy`,
Windows' command-line copy tool. It takes two folders, `robocopy <source> <destination> [options]`,
and skips files already up to date, so running it again copies only what changed. Exit codes 0 to
7 mean success; 8 or more mean errors.

Useful options:

| Option                  | Effect                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| `/E`                    | subfolders, empty ones included                                                             |
| `/XD node_modules dist` | leaves out every folder with these names                                                    |
| `/XJ`                   | skips junctions and symbolic links                                                          |
| `/SJ` `/SL`             | copies junctions and symbolic links as links, not their content                             |
| `/MT:16`                | 16 files at a time: much faster on an SSD with many small files (lower it on a hard disk)   |
| `/R:1 /W:1`             | 1 retry after 1 second on an error (the default waits 30 s, a million times)                |
| `/NFL /NDL /NP`         | no file, folder or percentage lines: the copy runs silently and prints a summary at the end |
| `/L`                    | dry run: lists what would be copied                                                         |

#### Recommended: everything but `node_modules`, then reinstall

pnpm's links (junctions) always hold an **absolute** path, so a copied `node_modules` still leads
into the original folder. Leave it out and let pnpm build a fresh one in the copy:

```powershell
robocopy "D:\Developpement\FichiersTypescript\OCF\opencharacter" "D:\Developpement\FichiersTypescript\OCF\OCF_Extensions" /E /XD node_modules /XJ /MT:16 /R:1 /W:1 /NFL /NDL /NP
cd "D:\Developpement\FichiersTypescript\OCF\OCF_Extensions"
pnpm install --frozen-lockfile
```

`.git` is copied, sparse checkout included. The copy is complete and independent of the original.

#### Copying everything, `node_modules` included

```powershell
robocopy "D:\Developpement\FichiersTypescript\OCF\opencharacter" "D:\Developpement\FichiersTypescript\OCF\OCF_Extensions" /E /SJ /SL /MT:16 /R:1 /W:1 /NFL /NDL /NP
```

With `/SJ` the junctions are copied as junctions, but they still point into the **original**
folder. The copy works only while the original exists under its name: delete, move or rename the
original and the copy's `node_modules` is broken (scripts, `tsc` and pnpm fail). Without `/SJ`,
robocopy copies what each junction points to instead: every package many times over, much bigger
and slower, and pnpm's layout is lost.

To make such a copy independent, rebuild `node_modules` in the copy: remove every `node_modules`
of the copy with `cmd /c rmdir /s /q`, then reinstall as above:

```powershell
cd "D:\Developpement\FichiersTypescript\OCF\OCF_Extensions"
Get-ChildItem . , packages, apps, packs\*\* -Directory -Filter node_modules -Force | % { cmd /c rmdir /s /q "$($_.FullName)" }
```

This was done for this clone on 2026-11-22: its 1,057 junctions all pointed into
`opencharacter`, and none does after the reinstall. To check, list each link's target without
following it, for instance with Node (`fs.readdirSync(dir, { withFileTypes: true })`,
`isSymbolicLink()`, `fs.readlinkSync()`), and look for the original folder's path.

#### Deleting a folder that holds junctions

The risk is a tool that enters a junction while deleting and empties what it points to. How much
that matters depends on where the junctions point:

- **A clone** (`git clone`, then `pnpm install`): every junction pnpm makes points inside the clone
  itself (`node_modules\.pnpm\…`, the workspace packages), and the files from pnpm's global store
  are hard links, which can be deleted without touching the store. Deleting the clone deletes
  nothing else (checked on a clone: its 1,350 links all point inside it).
- **A copy** (`robocopy /SJ`, or any copy of a `node_modules`): its junctions keep their absolute
  paths, so they point into **another** folder. A tool that follows them deletes that folder's
  files.

**Check first**, with `scripts/extensions/check-links.ts`: it lists the folder's links without
following any, and says whether one points outside it (exit code 0: none; 1: some, listed).

```powershell
node --import tsx scripts/extensions/check-links.ts D:\Developpement\FichiersTypescript\OCF_Test
# D:\…\OCF_Test: 7140 folders, 1350 links.
# Every link points inside the folder: deleting it touches nothing else.
```

**Then delete with `cmd /c rmdir /s /q <folder>`**: it removes each junction as a link, without
entering it, and is the fastest. Avoid the other tools on a folder whose links point outside:

| Tool                                  | Behaviour                                                                   |
| ------------------------------------- | --------------------------------------------------------------------------- |
| `cmd /c rmdir /s /q <folder>`         | Removes each junction without entering it. Safe in every case, the fastest  |
| Windows Explorer                      | Not to be trusted with such a folder: see the incident below. Slow, besides |
| `Remove-Item -Recurse` (PowerShell 5) | Can follow junctions: never on a folder whose junctions point elsewhere     |

With Windows Explorer, on a clone, use Shift+Delete: a plain Delete sends the folder to the Recycle
Bin, often too small for it. It may stop on paths too long in `node_modules\.pnpm` or on broken
links (the two ORC links, if still there); finish then with `cmd /c rmdir /s /q`.

**The incident of 2026-11-26.** This repository was first a copy of `opencharacter` (above).
Deleting `opencharacter` at 17:53 emptied part of this repository at 17:56: 8,784 files of
`packages/spec` (only folders and some hundred files left) and the files of packages in
`node_modules\.pnpm` (`yaml`, `ajv`…), their folders kept. So `opencharacter` then held
junctions pointing into this repository, and the deletion followed them. How they got there, and
why the deletion followed them, can't be told now that the folder is gone. It was repaired with:

```powershell
git restore packages/spec                  # the deleted files, from the last commit
pnpm install --frozen-lockfile --force     # a plain install keeps the emptied package folders
cmd /c rmdir packages\packs\node_modules\@opencharacter\orc-2e
cmd /c rmdir packages\packs\node_modules\@opencharacter\orc-sf-2e
pnpm typecheck; pnpm validate
```

#### Before deleting the original

Rename it first (`opencharacter` → `opencharacter_old`), then test the copy:

```powershell
pnpm validate
node --import tsx --conditions @opencharacter/source scripts/extensions/universal.ts
```

If everything works while the original has another name, the copy no longer depends on it. That
says nothing of the other way round: the original may hold links into the copy. Before deleting
`opencharacter_old`, run `check-links.ts` on it; with any link outside it, rebuild its
`node_modules` first or keep it. Then delete it with `cmd /c rmdir /s /q`.

### PowerShell and UTF-8

Windows PowerShell 5 reads files in the ANSI code page unless told otherwise, so a
`Get-Content`/`Set-Content` round trip garbles non-ASCII characters (`→` becomes `â†’`). Pass
`-Encoding utf8` on reads, or edit files with VS Code or Node. `Set-Content -Encoding utf8` also
adds
a BOM.
