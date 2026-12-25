# Browser tests

### Playwright (`e2e/`, `playwright.config.ts`)

Every suite under `tests/` is node-environment and store-level: nothing there renders a
component, loads a chunk or touches a browser API. The specs that catch the most for the least
are boot, every dialog, and one open → edit → save → read-back. Not yet written, in the order
they were proposed: the mirror atoms and dialog undo through the chrome,
several maps and a switch (`parkRegisters` from the outside), the close guard and recovery
(real `beforeunload` / IndexedDB), pointer tools on the canvas, hotkeys with real key events;
later still, a shared map in two contexts and the Electron build through `_electron`.

**Against the build, not the dev server.** `webServer` is `vite preview` on 4173 over `dist/`,
and `npm run test:e2e` does not build (the `prebuild` vendoring step talks to GitHub, and CI has
just built anyway). So a local run tests the *last* build — the trap is editing `src/`, running
the specs and reading a result about old code. `SCMJS_E2E_URL=http://localhost:5173/` runs them
against the dev server instead. CI runs them in the Web job straight after `Build`, and must stay
before `Build (Pages)`, which rewrites `dist/` for another base path.

**The fixture (`e2e/support/editor.ts`) makes every machine CI.** One `page.route("**/*")`:

- `/tileset|unit|arr|game|scripts/…` on the server under test is fulfilled with a 200 HTML
  page — what `vite preview`'s SPA fallback answers for a file that is not in `dist/`, and so
  exactly what CI gets. `probeManifest` fails its `JSON.parse`, the source resolves to `none`.
  A 404 would do the same but Chromium logs it as a console error, which the fixture fails on.
- Any other origin is aborted (update checks, plugin services). Measured: no console noise
  from the aborts, the callers all catch.
- `showOpenFilePicker` / `showSaveFilePicker` are deleted in an init script, because Playwright
  cannot drive them. Open is then the hidden `<input type=file>` (`filechooser` event) and Save
  is a download — the Firefox/Safari route. **The handle route (`writeThrough`, the `.bak` /
  previous versions callback) is not exercised**; `saving.md` mentions stubbing the picker to
  OPFS, which is how a spec for it would go.

After each test the fixture asserts no `pageerror` and no `console.error`
(`editor.allowErrors(/…/)` for a test that expects one).

**The Game Data offer is the thing that bites.** With source `none`, `offerGameDataWhenClear`
opens the dialog once the plugins have started (or 5 s) *and the dialog stack is empty* — so
on a plain `?nosplash` it lands within a second or two, on top of whatever a spec is clicking,
and after a `?dialog=x` deep link it lands the moment `x` closes. Hence
`editor.dismissGameDataOffer()` first in any spec that uses the chrome, and hence
`dialogs.spec.ts` tags the dialog it opened (`data-e2e`) and asserts *that element* is gone
rather than "no dialog is open".

**`dialogs.spec.ts` reads the ids from `DialogHost.tsx`'s source** (a regex over the `REGISTRY`
literal: `id: from(`), not by importing it — the module graph is React and the lazies. A
registry entry written another way is missed; the "registry was read" test only pins the count
above 40. `confirmPlugin` and `pluginDialog` render nothing without a payload and are skipped
by name in `NEEDS_PAYLOAD`; everything else opens over the blank startup map with no payload,
including the ones that are normally opened *for* something (`unitProperties`, `confirmClose`,
`recovery`, `update`). Korean is `test.use({ locale: "ko-KR" })` — the `language: "auto"`
preference follows `navigator.language` — and one test per language checks the first menu's
label against `ko.json`, so a run that silently fell back to English fails.

**`errors.spec.ts` fails a dialog without a test hook.** A second `page.route` for
`**/assets/StatisticsDialog-*.js` aborts the chunk (later routes win over the fixture's), the
lazy rejects, and the dialog's boundary closes it. Three console errors are expected and allowed
by pattern: Chromium's `Failed to load resource`, Vite's `dynamically imported module`, and the
log's own mirrored `Render failed`. It opens the dialog from the menu *after*
`dismissGameDataOffer()` rather than by deep link, because the offer lands the moment the stack
empties — which is exactly what closing the failed dialog does. The panel, map and crash-screen
fallbacks have no spec: nothing in the bundle throws on request, and a hook to make it do so was
not thought worth shipping.

**Reading a saved file in the spec (`e2e/support/formats.ts`).** Importing
`src/formats/chk/scenario` from a spec fails: the section registry imports `src/i18n`, which
imports `ko.json` bare, and Node's ESM loader (which Playwright's transform leaves in charge
of JSON) wants an import attribute. So the worker-scoped `formats` fixture starts a Vite server
in middleware mode and `ssrLoadModule`s the two modules — the same transform vitest gives
`tests/`. Only types are imported statically. `tsconfig.e2e.json` (a fourth `tsc -b` reference)
type-checks the specs with the app's options, since those type imports pull `src/` in.

**`startScreen.spec.ts`: the start screen, and the site's items in the bar.** The start screen is
reached by File ▸ Close Map (the editor starts on a blank map, so nothing on load changed for the other specs);
Open a file… and a handle-less recent row are answered through `filechooser`, and the drop is a `DataTransfer`
built in the page and dispatched on the zone (`dragover` then `drop`, which bubble to `.app`). **On the site
without a site**: `vite preview` answers any path with the page and the build's asset paths are absolute, so
`./editor/?nosplash` is the editor at a path `site.ts#onSite` takes for a stand-in (localhost + `/editor/`); the
fixture's game-data rule still matches, the paths being under the base. The spec reads the doors' hrefs and never
follows them. The "not on the site" test skips itself when the suite is pointed at `…/editor/`
(`SCMJS_E2E_URL`), where every spec runs with the site's items in the bar.

**`pluginUpdates.spec.ts` counts against what is vendored.** It expects two offers, for the two defaults its
registry makes newer than `defaults.ts`'s pins; a `plugins/` folder behind those pins (a build made without
`prebuild`, a folder shared with an older checkout) adds an offer for each plugin that is behind and the spec
fails with "4 updates available". `npm run vendor:plugins`, then build again.

`ColorTextField` (Map Properties' name) is a `role="textbox"` div until clicked and an
`<input>` after: assert the text on the div, click, then fill the input.

**Scrollbars are hidden by default.** Playwright launches headless Chromium with
`--hide-scrollbars`, so a scroller's `clientWidth` equals its box and anything that depends on
the scrollbar's width cannot fail. `rulers.spec.ts` (the rulers must stop at the map view, not run on
by the scrollbar's 10px) drops that argument with a file-level
`test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } })` — a worker option,
so it cannot go in a `describe`. Against rulers that run on, across/down come back 10.
macOS overlays its scrollbars (no width, so `scrollbars: true` fails there), and a
`::-webkit-scrollbar` width alone does not help: Chromium ignores the pseudo-element when
`scrollbar-width` / `scrollbar-color` are set, which `base.css` does on `*`. The spec sets
both back to `auto` on `.scroller` with `addStyleTag`, and the styled scrollbar takes space
everywhere. `--enable-features=OverlayScrollbar` emulates overlay scrollbars on Linux: the
spec passes under it, and still fails (10) on rulers that run on.

**`viewportSize.spec.ts` turns the fog on** because the terrain's layer, where the error it guards
against was counted, is only drawn with game data. The fog's layer is the view's size too, and
throws the same way.

Timings on an M-series laptop: ~18 s; the two payload dialogs are skipped in both
languages. `@playwright/test` is a devDependency; its `playwright` dependency is also what
`scripts/guide-screenshots.mjs` imports (`sharp` is still `--no-save`).
