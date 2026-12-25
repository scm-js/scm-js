# Attribution and third-party notices

Where the code, algorithms, reference tables, format knowledge, game data, artwork and
dependencies in scmJS come from, and on what terms. Checked against the repository on
2026-09-23.

Attribution and permission are different things. A credit here does not grant a license
the owner has not granted, and the project's [MIT license](LICENSE) covers only original
project code and the assets the project has the right to license.

## scmJS

- **scmJS** is maintained by Jeany and released under the [MIT license](LICENSE).
- The commit history is the contributor record. Parts of the code were written with AI
  coding assistants: GitHub Copilot's coding agent produced the initial React scaffold
  and the first splash screen (pull requests 1 to 4, committed as `copilot-swe-agent`),
  and later work carries `Co-Authored-By` trailers naming the Claude model used. All of it
  was directed, reviewed and is maintained by Jeany, who is responsible for it.
- **Artwork.** `public/icon.png`, `public/favicon.svg`, `public/icon-oauth.svg` (and the
  `icon-512.png` / `icon-120.png` rendered from it for the OAuth providers' consoles), the
  app logo component and the splash screen's wireframe globe are one original drawing, made
  for this project.
- **Screenshots.** The pictures in `docs/images/` show the editor with Blizzard's own
  maps open (Big Game Hunters, Binary Burghs, Crescent Moon and Ground Zero, from the
  game's Maps folder), so they contain Blizzard's terrain and unit art. They document the
  editor and are not offered as reusable assets. The recording of an idle SCV
  (`trigscript-idle-workers.webp`) was made by
  [mstephenhunt](https://github.com/mstephenhunt), who wrote the feature it shows.
- **Showcase maps.** The maps offered for download in `docs/images/` beside the
  TrigScript guide's Showcase are built from scripts in the TrigScript repository. Their
  sound is made by the scripts, except in the Für Elise map, whose piano is rendered from
  the [Salamander Grand Piano V3](https://sfzinstruments.github.io/pianos/salamander) by
  Alexander Holm (CC BY 3.0) and whose strings, crash and timpani are rendered from [VSCO 2
  Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios (CC0).
  The map's description carries the same credits. Beethoven's score is in the public
  domain; the transcription and the arrangement are the project's own.
- **Related repositories** under [github.com/scm-js](https://github.com/scm-js), each with
  its own LICENSE:
  - the plugins (`plugin-*`, MIT, copyright scmJS): the ten defaults (eudplib, Image to
    Terrain, Paint, Repair, scmjs.dev, scmscx.com, Stamp Library, TrigEdit, TrigScript and
    Walkability) and the others (Aftermath, API Playground, Magenta, Melee Wizard,
    Section Explorer, Timelapse, Hello World and the older AI plugin);
  - `plugin-api` (the published typings), `registry` (the plugin index) and `.github` (the
    shared plugin workflow and the organisation profile);
  - `site` (scmjs.dev), and `docs` and `nightly` (deploy targets);
  - private: `ai-server` (the scmjs.dev account, AI and shared-map server),
    `cloudflare-blizzard-forwarder` (the game-data download forwarder),
    `cloudflare-link-previews` (preview cards for editor links) and
    `cloudflare-scm-scx-forwarder` (the scmscx.com plugin's forwarder).

  A plugin that adapts outside work records it in its own repository: the Walkability
  plugin's analysis follows the method of the BWEM library (Brood War Easy Map, by Igor
  Dimitrijevic), and the eudplib plugin carries eudplib, euddraft and Pyodide (see
  [Plugin runtimes](#plugin-runtimes) below).

## StarCraft and Brood War data

StarCraft, StarCraft: Brood War, StarEdit, their names and terminology, and the game data
described below belong to Blizzard Entertainment or their respective rights holders. None
of it is licensed by this project's MIT license. This project is not affiliated with or
endorsed by Blizzard Entertainment.

**The repository tracks no Blizzard data.** The editor's graphics are read out of the
game's own archives, `StarDat.mpq` and `BrooDat.mpq`, on the user's machine, by one of
three routes, all of which produce the same files:

- `npm run extract`, for a source checkout, writes them into `public/` (gitignored, see
  [its README](public/README.md)).
- Help ▸ Game Data… extracts from archives the user picks, or the desktop app finds, into
  the browser's private storage or the app's data folder.
- Help ▸ Game Data… can also download Blizzard's own free StarEdit package from
  Blizzard's server and extract the two archives it carries. The request goes through a
  Cloudflare Worker at `gamedata.scmjs.dev` because Blizzard's server sends no
  cross-origin header; the worker forwards range requests and stores nothing.

| Generated paths | What they are |
| --- | --- |
| `public/tileset/*.{cv5,vf4,vr4,vx4,wpe}` | tileset groups, flags, minitiles, megatiles and palettes |
| `public/tileset/*.pcx`, `*.dddata.bin`, `stat_txt.tbl` | effect colour remaps, the doodad placement table, the game's name strings |
| `public/arr/*.dat`, `images.tbl` | the unit, weapon, upgrade and technology tables and the image lookup chain |
| `public/game/tunit.pcx`, `public/scripts/iscript.bin` | team colours and the animation scripts |
| `public/unit/**/*.grp`, `*.lo?` | sprite frames and overlay positions |
| `public/**/manifest.json` | inventories written by the extraction (project-generated, listing Blizzard's files) |

The extraction code is the project's own; running it does not change who owns its
output. It is meant for data from a StarCraft installation the user is entitled to use.
The Blizzard maps and archives used by the tests live in `fixtures/`, gitignored for the
same reason.

**Distribution.** This file cannot supply permission to redistribute Blizzard's data. No
build, installer, container image or hosted site of this project carries the extracted
files or the archives, and a fork, release or hosted build must keep it that way unless
its maintainer has independently confirmed the right to do otherwise. The container
image's web server answers 404 for the data paths for this reason.

**Game facts written into the source.** Some of Blizzard's data is reproduced as
constants so the editor works without the extracted files:

- `src/formats/chk/sections/vcod.ts` holds the 1040-byte `VCOD` verification table
  StarEdit writes into every map it creates. The game refuses a map without one, so an
  editor that creates maps has to write it, as every open-source editor does.
- `DEFAULT_UPGRADE_MAX` in `src/formats/chk/sections/settings.ts` is the `maxRepeats`
  column of `upgrades.dat`, so a new map carries StarEdit's defaults.
- `src/data/gameNames.ts` pins the unit, weapon, upgrade and technology names from
  `stat_txt.tbl` where they differ from StarEdit's, so a mod's renames can be told apart.
- `FOG_TINT` in `src/components/viewport/fog.ts` is one colour per tileset averaged from
  the game's `dark.pcx` remap.
- The names and vocabulary in `src/data/units.ts`, `weapons.ts`, `sprites.ts`,
  `players.ts`, `tilesets.ts` and `triggerDefs.ts` are StarEdit's terminology and the
  mapping community's names for the game's concepts.

## Adapted code and reference tables

### Chkdraft

[Chkdraft](https://github.com/TheNitesWhoSay/Chkdraft) is an open-source StarCraft map
editor by Justin Forsberg (`jjf28`, now `TheNitesWhoSay`), MIT-licensed, copyright
2015-2026 Justin Forsberg. It is the one project whose code this editor adapts, in these
places, each carrying a provenance comment:

| In scmJS | From Chkdraft |
| --- | --- |
| `src/editor/isom.ts` | The isometric terrain brush: a TypeScript port of Chkdraft's reverse-engineering of StarEdit's isometric behaviour and its shape and link model. |
| `src/data/isomTables.ts` | The per-tileset ISOM terrain numbering and adjacency lists, copied from `mapping_core/sc.h` and transformed. |
| `src/formats/tileset/cycle.ts` | The palette-cycling band tables per tileset, from Chkdraft's colour cycler. The renderer and the game-frame timing are this project's. |
| `src/data/tilesets.ts` | The terrain names per tileset, checked against the extracted files in `tests/palette.test.ts`. |

The relevant upstream files are in Chkdraft's
[`src/mapping_core/`](https://github.com/TheNitesWhoSay/Chkdraft/tree/master/src/mapping_core)
(`sc.h`, `sc.cpp`, `scenario.h`, `scenario.cpp`). Chkdraft's MIT notice is reproduced at
the end of this file.

### iscript

`src/formats/dat/iscript.ts` is the project's own decoder and animator for the game's
animation bytecode. Its opcode names, animation slot order and argument layouts follow
the community's disassemblers, none of whose code is included:

- [PyMS](https://github.com/poiuyqwert/PyMS) by Zach Zahos (`poiuyqwert`), an
  MIT-licensed Brood War modding suite; its PyICE component is the iscript reference.
- [IceCC](https://github.com/andreas-volz/icecc), by Jeff Pang (2000-2002) with
  modifications by ShadowFlare (2006-2007), GPL-2.0. A reference only.

### QR Code generator

`cli/src/qr.ts`, the encoder behind the command's `--qr`, follows the structure of
[Project Nayuki's QR Code generator library](https://www.nayuki.io/page/qr-code-generator-library),
MIT-licensed, copyright Project Nayuki: its count of data modules, alignment pattern
spacing, Reed–Solomon divisor and block interleaving. It is cut down to byte mode and two
error-correction levels; the penalty rules are written from the QR Code standard
(ISO/IEC 18004). The file carries a provenance comment.

### Format references

The file formats are decoded independently in `src/formats/`, from these public
descriptions:

- [Staredit Network's `scenario.chk` reference](https://wiki.staredit.net/wiki/Scenario.chk):
  the CHK sections, their records and sizes, and how the game treats repeated sections.
- [Staredit Network's terrain format reference](https://wiki.staredit.net/wiki/Terrain_Format):
  CV5, VF4, VX4 and VX4EX, VR4, WPE and `dddata.bin`.
- [Staredit Network's colour code table](https://wiki.staredit.net/wiki/Color): the text
  control bytes and what the game draws for each, in `src/editor/textColors.ts`.
- **SCMDraft 2's TrigEdit syntax** is the text trigger format `src/formats/triggers/text.ts`
  prints and parses, and `src/data/triggerDefs.ts` orders arguments the same way, so
  triggers move between the two editors as text. The `.trg` import and export are
  SCMDraft's raw record format.
- The deaths-table address the EUD helpers use (`DEATHS_TABLE_ADDRESS` in
  `src/data/triggerDefs.ts`) is the community's published figure for 1.16.1. The game
  table addresses TrigScript's `stats()` reads and writes, and the ones Magenta uses, are
  the same community figures (the offsets eudplib is built on), each checked by playing a
  probe map in StarCraft: Remastered, which emulates 1.16.1's memory layout.
- `src/formats/wav.ts` follows the RIFF/WAVE container and the IMA and Microsoft ADPCM
  specifications as published; the codecs are original.
- PyMS, above, is also the compatibility reference for the DAT, GRP, PCX, TBL and LO
  decoders, and for the mod codecs beside them: the field names and layouts of every
  `.dat` table (`src/formats/dat/schema.ts`), and the text forms PyDAT, PyTBL, PyLO, PyICE
  and PyAI write, which those codecs read and write. None of its code is included.
- [aise](https://github.com/neivv/aise) by neivv (Apache-2.0) is the reference for the AI
  script commands it adds (opcode numbers, as PyMS lists them); a reference only.
- GPTP's DatExtend and grafting loaders, as published with Cosmonarchy's sources, are the
  reference for the `.datex` table layout and the `.graft` binary files; the CMBW editor's
  `graftc` notes are the reference for the `.graft` text. References only.
- The PNG specification (W3C) for `src/formats/png.ts`; zlib is the platform's.
- Maps written by StarEdit and Blizzard's own maps are the ground truth the tests
  re-encode byte for byte. They stay in the gitignored `fixtures/`.

## Editors this one learns from

Design and behaviour references only; no code from them is used:

- **StarEdit** (Blizzard Entertainment, 1998), the official editor whose file output and
  isometric brush this editor reproduces.
- **SCMDraft 2**, by Suicidal Insanity with community collaborators including
  DarkWizzard, at [Stormcoast Fortress](https://www.stormcoast-fortress.net/): the layer
  organisation, the non-isometric terrain modes, placement options, brush shortcuts, the
  undo depth and the text trigger syntax.
- **StarForge**, by Heimdal, with the later StarForge:Ultimate work by Heimdal, Clokr and
  zergstain: the raw tile browsing workflow.
- **Chkdraft**, by Justin Forsberg, as a behaviour reference beyond the code listed above.

## Software dependencies

Exact versions and license identifiers are in `package-lock.json`. Each package keeps its
own license; being listed here does not relicense it.

### In the web bundle

| Project | Use | License |
| --- | --- | --- |
| [React](https://github.com/facebook/react) and React DOM | the interface | MIT, Meta Platforms, Inc. and affiliates |
| [Jotai](https://github.com/pmndrs/jotai) | application state | MIT, copyright 2020 Poimandres |
| [Radix UI](https://github.com/radix-ui/primitives) | menus, tabs, tooltips, popovers, context menus | MIT, copyright 2022 WorkOS |
| [Lucide](https://github.com/lucide-icons/lucide), through `lucide-react` | the interface icons | ISC, Lucide Icons and Contributors; some icons derive from Feather Icons, MIT, copyright Cole Bemis |
| [mopaq](https://github.com/jeany55/mopaq) | reading and writing MPQ archives, including PKWARE DCL | MIT, copyright 2026 Jeany |
| [kascade](https://github.com/jeany55/kascade) | reading files out of a StarCraft: Remastered installation (CASC storage) | MIT, copyright 2026 Jeany |
| [TypeScript](https://github.com/microsoft/TypeScript) | transpiling `.ts` plugins in the browser, in a worker | Apache-2.0, Microsoft Corporation |
| The ten default plugins | compiled into the bundle from their repositories at the tags pinned in `src/plugins/defaults.ts` | MIT, copyright scmJS |

The build writes the license text of every one of these into `THIRD-PARTY-NOTICES.txt`
at the root of the bundle (`scripts/lib/notices.mjs`, run from `vite.config.ts`), so the
web zip, the installers, the hosted sites and the container image all carry them. The
list is read from `package.json`'s dependencies and from the vendored plugins rather than
kept by hand, and a dependency with no license file fails the build.

### In the `scmjs` command

The command line (`cli/`) is built into one file from the editor's own code and these
packages:

| Project | Use | License |
| --- | --- | --- |
| [Commander.js](https://github.com/tj/commander.js) | the commands, their options and help | MIT, copyright 2011 TJ Holowaychuk |
| [picocolors](https://github.com/alexeyraspopov/picocolors) | colour in the terminal | ISC, Oleksii Raspopov, Kostiantyn Denysov, Anton Verinov |
| [@scm-js/replay](https://github.com/scm-js/replay) | reading replays | MIT, copyright 2026 scmJS |
| [mopaq](https://github.com/jeany55/mopaq) | reading MPQ archives | MIT, copyright 2026 Jeany |
| [kascade](https://github.com/jeany55/kascade) | `map preview`: the tileset out of a StarCraft: Remastered installation | MIT, copyright 2026 Jeany |
| [fflate](https://github.com/101arrowz/fflate), through mopaq | zlib decompression | MIT, copyright Arjun Barrett |
| [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) | `scmjs mcp`: the Model Context Protocol server | MIT, copyright 2024 Anthropic, PBC |
| [TypeScript](https://github.com/microsoft/TypeScript) | compiling a map's TrigScript script; not in the command, but the MCP bundle (`.mcpb`) carries a copy with its licence in `server/typescript/` | Apache-2.0, Microsoft Corporation |
| [Zod](https://github.com/colinhacks/zod) and [zod-to-json-schema](https://github.com/StefanTerdell/zod-to-json-schema) | the MCP tools' input schemas | MIT, copyright 2025 Colin McDonnell; ISC, copyright 2020 Stefan Terdell |
| [Ajv](https://github.com/ajv-validator/ajv) with ajv-formats, fast-deep-equal, fast-uri and json-schema-traverse, through the SDK | JSON Schema validation | MIT, copyright 2015–2021 Evgeny Poberezkin; fast-uri BSD-3-Clause, copyright Gary Court and the Fastify team |
| [vscode-languageserver](https://github.com/microsoft/vscode-languageserver-node) with vscode-languageserver-protocol, vscode-languageserver-types, vscode-jsonrpc and vscode-languageserver-textdocument | `scmjs lsp`: the Language Server Protocol server | MIT, copyright Microsoft Corporation |

Its build (`scripts/build-cli.mjs`) writes their license texts into
`cli/dist/THIRD-PARTY-NOTICES.txt`, which the published package carries. The list is read
from the modules the bundle holds, so a new import cannot go in without its license.

### In the `@scm-js/core` library

The library (`core/`, [docs/core.md](docs/core.md)) is built from the editor's own code
with [mopaq](https://github.com/jeany55/mopaq) as its one dependency, installed rather than
compiled in. Its build (`scripts/build-core.mjs`) writes `core/dist/THIRD-PARTY-NOTICES.txt`
only when a package's code is in the bundle, which today none is.

### Plugin runtimes

Two default plugins load large parts of themselves at run time instead of compiling them
into the bundle. The hosted editor fetches them from jsDelivr on first use; the desktop app
and the container image carry the eudplib runtime in `plugin-runtime/` so they work
offline (`scripts/bundle-plugin-runtimes.mjs`), and add its license files to their
`THIRD-PARTY-NOTICES.txt`.

| Project | Use | License |
| --- | --- | --- |
| [eudplib](https://github.com/armoha/eudplib) | the EUD trigger compiler behind the eudplib plugin, built for Pyodide with a build-configuration patch; its Python is unchanged | MIT, trgk and Armoha |
| [euddraft](https://github.com/armoha/euddraft) | its plugin loader and eight bundled plugins (MSQC among them), unchanged, driving eudplib as euddraft does | MIT, copyright 2014-2017 trgk; its notice also carries BlackBone's (MIT, copyright 2015 DarthTon) |
| [Pyodide](https://github.com/pyodide/pyodide) | CPython compiled to WebAssembly, which runs eudplib in a worker; redistributed unchanged | MPL-2.0, Pyodide contributors; CPython and its standard library under the PSF License |
| [typing_extensions](https://github.com/python/typing_extensions) | a dependency of eudplib, as Pyodide publishes it | PSF-2.0 |
| [Monaco Editor](https://github.com/microsoft/monaco-editor) | the TrigScript code editor, the plugin's own build of it served from jsDelivr at a tag of `plugin-trigscript`; not carried by any build | MIT, Microsoft Corporation |

### In the desktop app

| Project | Use | License |
| --- | --- | --- |
| [Electron](https://github.com/electron/electron) | the application shell; it bundles Chromium and Node.js, whose notices ship inside the Electron distribution | MIT, Electron contributors |
| [electron-updater](https://github.com/electron-userland/electron-builder) | in-app updates | MIT, copyright 2015 Loopline Systems |

### Build and development only

| Project | Use | License |
| --- | --- | --- |
| [Vite](https://github.com/vitejs/vite) and [`@vitejs/plugin-react`](https://github.com/vitejs/vite-plugin-react) | bundling | MIT, VoidZero Inc. and Vite contributors; Yuxi (Evan) You and Vite contributors |
| [Vitest](https://github.com/vitest-dev/vitest) | tests | MIT, VoidZero Inc. and Vitest contributors |
| [Oxlint](https://github.com/oxc-project/oxc) | linting | MIT, VoidZero Inc. and contributors |
| [electron-builder](https://github.com/electron-userland/electron-builder) | packaging the desktop app | MIT, copyright 2015 Loopline Systems |
| [dts-bundle-generator](https://github.com/timocov/dts-bundle-generator) | bundling the plugin typings | MIT, copyright 2017 Evgeniy Timokhov |
| [marked](https://github.com/markedjs/marked) | rendering the documentation site | MIT, MarkedJS |
| [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped) type packages | React and Node types | MIT, Microsoft Corporation and contributors |
| [Playwright](https://github.com/microsoft/playwright) and [sharp](https://github.com/lovell/sharp) | the guide's screenshots; installed ad hoc, not dependencies | Apache-2.0, Microsoft Corporation; Apache-2.0, Lovell Fuller and contributors |

### Services and infrastructure

- **GitHub** hosts the repositories, the releases, the Actions builds (`actions/checkout`,
  `setup-node`, `upload-artifact`, `download-artifact`, `upload-pages-artifact`,
  `deploy-pages`, and `docker/setup-buildx-action`, `login-action`, `metadata-action`,
  `build-push-action`), GitHub Pages for the hosted editor and the docs, and the GitHub
  Container Registry for the image.
- The **container image** is built on `nginx:alpine` (nginx, BSD-2-Clause; Alpine Linux
  packages under their own licenses).
- **npm** publishes `@scm-js/plugin-api`.
- **Cloudflare** serves `scmjs.dev` (the site and the editor at `scmjs.dev/editor`) and runs the Workers for the game-data
  download, the scmscx.com plugin and editor link previews. The hosted editor (`scmjs.dev/editor` and its nightly) and the
  documentation load Cloudflare Web Analytics, which counts page views without cookies; a
  desktop app or container build does not load it.
- **scmjs.dev** accounts, the AI assistant and shared maps are served by the project's
  `ai-server`, which signs people in through Discord, Google or Battle.net, stores saved
  maps on Google Cloud Storage and sends assistant requests to Anthropic's API. Only the
  scmjs.dev plugin talks to it.
- **jsDelivr** serves plugins' run-time files (Monaco, Pyodide, the eudplib wheel) to the
  hosted editor.
- **scmscx.com**, the community map archive, is what the scmscx.com plugin searches,
  through the routes its own site uses. It is not affiliated with this project.

## Maintenance rule

When adding an external resource:

1. Put a short provenance comment beside copied or adapted algorithms and tables.
2. Add the project, author or maintainer, source URL, exact use and license here.
3. Preserve any required copyright and license notice.
4. Record the source and license of every imported image, sound, font, map or data file.
5. Keep Blizzard's archives, extracted data and maps out of git unless redistribution
   permission has been established.

## MIT notice for Chkdraft and MIT-licensed dependencies

The copyright holders of each MIT-licensed project are named above. The shipped code and
adapted material under this notice carry these copyrights:

- Copyright (c) 2015-2026 Justin Forsberg (Chkdraft)
- Copyright (c) Project Nayuki (QR Code generator library, adapted in the `scmjs` command)
- Copyright (c) Meta Platforms, Inc. and affiliates (React and React DOM)
- Copyright (c) 2020 Poimandres (Jotai)
- Copyright (c) 2022 WorkOS (Radix UI)
- Copyright (c) 2026 Jeany (mopaq, kascade)
- Copyright (c) 2026 scmJS (the default plugins)
- Copyright (c) 2013-present Cole Bemis (Feather-derived Lucide icons)
- Copyright (c) Electron contributors (Electron, desktop app)
- Copyright (c) 2015 Loopline Systems (electron-updater, desktop app)
- Copyright (c) 2014-2017 trgk (euddraft; eudplib by trgk and Armoha, plugin runtime)
- Copyright (c) Microsoft Corporation (Monaco Editor, fetched by TrigScript)

> MIT License
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this
> software and associated documentation files (the "Software"), to deal in the Software
> without restriction, including without limitation the rights to use, copy, modify,
> merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
> permit persons to whom the Software is furnished to do so, subject to the following
> conditions:
>
> The above copyright notice and this permission notice shall be included in all copies
> or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
> INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
> PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
> HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
> CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
> THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## ISC notice for Lucide

Copyright (c) 2026 Lucide Icons and Contributors

> Permission to use, copy, modify, and/or distribute this software for any purpose with
> or without fee is hereby granted, provided that the above copyright notice and this
> permission notice appear in all copies.
>
> THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD
> TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN
> NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL
> DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER
> IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN
> CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## Apache-2.0 notice for TypeScript

TypeScript is copyright Microsoft Corporation and licensed under the Apache License,
Version 2.0. The full license is at
[apache.org/licenses/LICENSE-2.0](https://www.apache.org/licenses/LICENSE-2.0), in
`node_modules/typescript/LICENSE.txt`, and in the bundle's `THIRD-PARTY-NOTICES.txt`.

## MPL-2.0 notice for Pyodide

Pyodide is licensed under the Mozilla Public License, Version 2.0. Builds that carry it
(the desktop app and the container image) include its files unmodified, its license text in
`plugin-runtime/eudplib/<version>/licenses/pyodide-LICENSE` and in `THIRD-PARTY-NOTICES.txt`,
and its source is available at [github.com/pyodide/pyodide](https://github.com/pyodide/pyodide).
The full license is at [mozilla.org/MPL/2.0](https://www.mozilla.org/MPL/2.0/).
