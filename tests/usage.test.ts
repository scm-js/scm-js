import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { count, countDesktopOpen, countingHere, countingOpensOnly, DESKTOP_URL, openFlags, VISITS_KEY, countError, countPlacedUnits, countView, countingWanted, countPluginUse, countReplays, countDataSetChange, errorKind, extOf, flushCounts, gameDataOf, messageKind, modOf, noteModuleSource, OFF_KEY, pluginCountName, resetCountsForTests, setCounting, stackProps, waitingCounts } from "../src/services/usage";
import { APP_VERSION } from "../src/version";
import { logEntries, logError, logRenderError, logWindowError, resetLogForTests } from "../src/app/log";
import { createStore } from "jotai";
import { activatePlugin, runCommand } from "../src/plugins/host";
import type { LoaderDeps } from "../src/plugins/loader";
import type { PluginApi } from "../src/plugins/api";
import { changedPreferences, DEFAULT_PREFERENCES } from "../src/app/preferences";
import type { AssetSource } from "../src/gamedata/source";
import { DEFAULT_PROFILE, REMASTERED_PROFILE } from "../src/gamedata/profiles";
import type { UnitRecord } from "../src/formats/chk/sections/objects";
import { createScenario } from "../src/formats/chk/create";
import { commitEditAtom, loadDocumentAtom } from "../src/atoms/documentAtoms";
import { activeLayerAtom, terrainModeAtom, viewFlagsAtom } from "../src/atoms/editorAtoms";
import { toggleFlagAtom } from "../src/atoms/viewModeAtoms";

type Tracked = { name: string; props?: Record<string, unknown> };

describe("feature counts", () => {
  let sent: Tracked[];
  let stored: Map<string, string>;
  beforeEach(() => {
    vi.useFakeTimers();
    sent = [];
    stored = new Map();
    vi.stubGlobal("window", { scmjsHits: { track: (name: string, props?: Record<string, unknown>) => sent.push({ name, props }) }, addEventListener: () => {} });
    vi.stubGlobal("document", { visibilityState: "visible", addEventListener: () => {} });
    vi.stubGlobal("localStorage", { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v), removeItem: (k: string) => stored.delete(k) });
    resetCountsForTests(true);
  });
  afterEach(() => {
    resetCountsForTests(false);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("does nothing where the editor is not the hosted one", () => {
    resetCountsForTests(false);
    count("dialog", { id: "find" });
    expect(waitingCounts()).toEqual([]);
  });

  it("gathers the same feature with the same words into one line with a count", () => {
    count("edit", { layer: "terrain", part: "terrain" });
    count("edit", { part: "terrain", layer: "terrain" });
    count("edit", { layer: "units", part: "units" });
    count("undo");
    expect(waitingCounts()).toEqual([
      { name: "edit", props: { layer: "terrain", part: "terrain" }, n: 2 },
      { name: "edit", props: { layer: "units", part: "units" }, n: 1 },
      { name: "undo", props: undefined, n: 1 },
    ]);
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(120_000);
    expect(sent).toEqual([
      { name: "edit", props: { layer: "terrain", part: "terrain", n: 2 } },
      { name: "edit", props: { layer: "units", part: "units" } },
      { name: "undo", props: undefined },
    ]);
    expect(waitingCounts()).toEqual([]);
  });

  it("adds an edit's many uses of one thing to the same line", () => {
    count("unit.place", { unit: 37 }, 12);
    count("unit.place", { unit: 37 });
    count("unit.place", { unit: 37 }, 0);
    count("unit.place", { unit: 37 }, Number.NaN);
    expect(waitingCounts()).toEqual([{ name: "unit.place", props: { unit: 37 }, n: 13 }]);
  });

  it("counts the units an edit placed by type, never a move, and never a name", () => {
    const unit = (unitId: number) => ({ unitId }) as UnitRecord;
    countPlacedUnits([
      { index: 0, before: null, after: unit(37) },
      { index: 1, before: null, after: unit(37) },
      { index: 2, before: null, after: unit(176) },
      { index: 3, before: unit(0), after: unit(0) },
      { index: 4, before: unit(7), after: null },
      { index: 5, before: null, after: unit(900) },
    ]);
    countPlacedUnits(undefined);
    expect(waitingCounts()).toEqual([
      { name: "unit.place", props: { unit: 37 }, n: 2 },
      { name: "unit.place", props: { unit: 176 }, n: 1 },
      { name: "unit.place", props: { unit: "other" }, n: 1 },
    ]);
  });

  it("says which tool made an edit, where the layer and the terrain tab do not", () => {
    const store = createStore();
    const scn = createScenario({ width: 16, height: 16, era: 0, name: "p" });
    store.set(loadDocumentAtom, { scenario: scn, extras: new Map(), fileName: "p.scx" });
    resetCountsForTests(true);
    const tile = (at: number) => ({ at, before: scn.tiles[at], after: scn.tiles[at] });
    store.set(terrainModeAtom, "heal");
    store.set(commitEditAtom, { label: "Heal seams", tool: "healArea", changes: [tile(0)] });
    store.set(commitEditAtom, { label: "Heal seams", changes: [tile(1)] });
    store.set(terrainModeAtom, "pin");
    store.set(commitEditAtom, { label: "Unpin tiles", tool: "unpin", changes: [], pins: { before: new Uint8Array(1), after: null } });
    store.set(activeLayerAtom, "clipboard");
    store.set(commitEditAtom, { label: "Paste a map's name, stretched", tool: "pasteStretch", changes: [tile(2)] });
    expect(waitingCounts().filter((l) => l.name === "edit").map((l) => l.props)).toEqual([
      { layer: "terrain", part: "terrain", mode: "heal", tool: "healArea" },
      { layer: "terrain", part: "terrain", mode: "heal" },
      { layer: "terrain", part: "pins", mode: "pin", tool: "unpin" },
      { layer: "clipboard", part: "terrain", tool: "pasteStretch" },
    ]);
    // The label is the person's words (a doodad's name, a clip's summary) and is never sent.
    expect(JSON.stringify(waitingCounts())).not.toContain("stretched");
  });

  it("counts a View tick the person switched, and where they switched it", () => {
    const store = createStore();
    store.set(toggleFlagAtom, "seams");
    store.set(toggleFlagAtom, "seams");
    store.set(toggleFlagAtom, "pins", true);
    countView("asymmetry", true, "dialog");
    // The editor's own switches write the flags and are not the person's.
    store.set(viewFlagsAtom, { ...store.get(viewFlagsAtom), elevation: true });
    expect(waitingCounts()).toEqual([
      { name: "view", props: { flag: "seams", on: true, via: "view" }, n: 1 },
      { name: "view", props: { flag: "seams", on: false, via: "view" }, n: 1 },
      { name: "view", props: { flag: "pins", on: true, via: "view" }, n: 1 },
      { name: "view", props: { flag: "asymmetry", on: true, via: "dialog" }, n: 1 },
    ]);
  });

  it("keeps the counts until the site's script is there", () => {
    const hits = (window as unknown as { scmjsHits?: unknown }).scmjsHits;
    delete (window as unknown as { scmjsHits?: unknown }).scmjsHits;
    count("map.new", { tileset: "jungle" });
    flushCounts();
    expect(waitingCounts()).toHaveLength(1);
    (window as unknown as { scmjsHits?: unknown }).scmjsHits = hits;
    vi.advanceTimersByTime(120_000);
    expect(sent).toEqual([{ name: "map.new", props: { tileset: "jungle" } }]);
  });

  it("turned off, drops what was waiting, counts nothing and tells the site's script", () => {
    count("dialog", { id: "find" });
    setCounting(false);
    expect(stored.get(OFF_KEY)).toBe("off");
    count("dialog", { id: "find" });
    flushCounts();
    expect(sent).toEqual([]);
    expect(countingWanted()).toBe(false);
    setCounting(true);
    expect(stored.has(OFF_KEY)).toBe(false);
    expect(countingWanted()).toBe(true);
  });

  it("names only the project's own plugins", () => {
    expect(pluginCountName("github:scm-js/plugin-trigscript@v3.12.0")).toBe("trigscript");
    // Bundled or fetched, one plugin is one name: the repository's without its `plugin-`.
    expect(pluginCountName("builtin:aftermath")).toBe(pluginCountName("github:scm-js/plugin-aftermath@v0.27.0"));
    expect(pluginCountName("github:scm-js/plugin-scm-sim@v0.21.0")).toBe("scm-sim");
    expect(pluginCountName("builtin:repair")).toBe("repair");
    expect(pluginCountName("github:someone/private-tool@main")).toBe("other");
    expect(pluginCountName("https://example.com/my/plugin.json")).toBe("other");
    expect(pluginCountName("github:friend/listed@v1", (s) => s.startsWith("github:friend/"))).toBe("friend/listed");
    countPluginUse({ source: "github:someone/private-tool" }, "menu", "Secret Thing");
    countPluginUse({ source: "github:scm-js/plugin-paint@v1.1.0" }, "menu", "Paint");
    expect(waitingCounts().map((c) => c.props)).toEqual([{ plugin: "other", via: "menu" }, { plugin: "paint", via: "menu", item: "Paint" }]);
  });

  it("counts each replay once, however many ways it reached a plugin", () => {
    const rep = new File([new Uint8Array(10)], "My Game.rep", { lastModified: 1 });
    const other = new File([new Uint8Array(10)], "map.scx", { lastModified: 1 });
    countReplays([rep, other], "drop", 1_000);
    countReplays([rep], "open", 2_000);
    expect(waitingCounts()).toEqual([{ name: "replay.open", props: { where: "editor", via: "drop" }, n: 1 }]);
    // Opened again later: a second replay opened.
    countReplays([rep], "pick", 20_000);
    expect(waitingCounts().map((c) => [c.props, c.n])).toEqual([[{ where: "editor", via: "drop" }, 1], [{ where: "editor", via: "pick" }, 1]]);
  });

  it("says a file's kind, never its name", () => {
    expect(extOf("My Secret Map.SCX")).toBe("scx");
    expect(extOf("notes.docx")).toBe("other");
    expect(extOf(null)).toBe("none");
  });

  it("says which game data, in a word", () => {
    const base = { profile: DEFAULT_PROFILE, label: "", tried: [] };
    expect(gameDataOf(null)).toBe("unknown");
    expect(gameDataOf({ ...base, kind: "none" } as AssetSource)).toBe("none");
    expect(gameDataOf({ ...base, kind: "stored", stored: { from: "https://example.com/StarEdit.zip", at: "", files: 1, bytes: 1, summary: "", where: "opfs" } } as AssetSource)).toBe("download");
    expect(gameDataOf({ ...base, kind: "stored", stored: { from: "StarDat.mpq, BrooDat.mpq", at: "", files: 1, bytes: 1, summary: "", where: "opfs" } } as AssetSource)).toBe("classic");
  });

  it("names a mod by its name, and the game's own data as none", () => {
    const stored = { at: "", files: 1, bytes: 1, summary: "", where: "opfs" };
    const game = { kind: "stored", profile: DEFAULT_PROFILE, label: "", tried: [], stored: { ...stored, from: "StarDat.mpq, BrooDat.mpq" } } as unknown as AssetSource;
    const remastered = { kind: "stored", profile: REMASTERED_PROFILE, label: "", tried: [], stored: { ...stored, from: "Remastered", profile: REMASTERED_PROFILE } } as unknown as AssetSource;
    const profile = { id: "cosmonarchy", name: "  Cosmonarchy\n  Bridge of a very long name past forty characters " };
    const mod = { kind: "stored", profile, label: "", tried: [], stored: { ...stored, from: "Cosmonarchy.zip", profile } } as unknown as AssetSource;
    expect(modOf(null)).toBeNull();
    expect(modOf(game)).toBeNull();
    expect(modOf(remastered)).toBeNull();
    expect(modOf(mod)).toBe("Cosmonarchy Bridge of a very long name p");
    countDataSetChange(game, mod);
    countDataSetChange(mod, mod);
    countDataSetChange(mod, game);
    countDataSetChange(game, remastered);
    expect(waitingCounts().map((c) => c.props)).toEqual([{ mod: "Cosmonarchy Bridge of a very long name p" }, { mod: "none" }]);
    expect(waitingCounts().every((c) => c.name === "map.dataset")).toBe(true);
  });

  it("names the preferences Apply changes, with the value only when it is on or off", () => {
    const after = {
      ...DEFAULT_PREFERENCES,
      multipleMaps: false,
      language: "ko" as const,
      save: { ...DEFAULT_PREFERENCES.save, backup: false },
      testMap: { ...DEFAULT_PREFERENCES.testMap, dir: "C:\\Users\\someone\\StarCraft" },
      hotkeys: { "file.save": ["Ctrl+Alt+S"] },
    };
    expect(changedPreferences(DEFAULT_PREFERENCES, after)).toEqual([
      { changed: "language" },
      { changed: "multipleMaps", to: false },
      { changed: "save.backup", to: false },
      { changed: "testMap.dir" },
      { changed: "hotkeys" },
    ]);
  });
});

describe("error counts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("location", { origin: "https://scmjs.dev", hostname: "scmjs.dev" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    resetCountsForTests(true);
    resetLogForTests();
  });
  afterEach(() => {
    resetCountsForTests(false);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const chrome = [
    "TypeError: Cannot read properties of undefined (reading 'x') in My Secret Map.scx",
    "    at Ab (https://scmjs.dev/editor/assets/index-B1x2.js:1:48211)",
    "    at async run (blob:https://scmjs.dev/0f1e-22)",
    "    at lower (blob:https://scmjs.dev/0f1e-22:120:5)",
    "    at blob:https://scmjs.dev/aaaa-11:3:9",
    "    at chrome-extension://abc/inject.js:10:2",
    "    at chrome-extension://abc/inject.js:11:2",
    "    at Object.Cd [as run] (https://scmjs.dev/editor/assets/index-B1x2.js:1:9000)",
  ].join("\n");

  it("turns a stack into frames: the project's files with line and column, anything else in a word", () => {
    noteModuleSource("blob:https://scmjs.dev/0f1e-22", "https://raw.githubusercontent.com/scm-js/plugin-trigscript/v4.1.0/src/lower.ts");
    noteModuleSource("blob:https://scmjs.dev/aaaa-11", "https://raw.githubusercontent.com/someone/private-tool/main/plugin.js");
    expect(stackProps(chrome)).toEqual({
      frame0: "Ab editor/assets/index-B1x2.js:1:48211",
      frame1: "lower plugin-trigscript@v4.1.0/src/lower.ts:120:5",
      frame2: "plugin",
      frame3: "other",
      frame4: "editor/assets/index-B1x2.js:1:9000",
    });
  });

  it("reads Firefox and Safari stacks, and never the message", () => {
    const firefox = "draw@https://scmjs.dev/editor/assets/index-B1x2.js:1:300\n@https://scmjs.dev/editor/assets/index-B1x2.js:1:20\n";
    expect(stackProps(firefox)).toEqual({ frame0: "draw editor/assets/index-B1x2.js:1:300", frame1: "editor/assets/index-B1x2.js:1:20" });
    expect(stackProps("Error: at https://scmjs.dev/x.js:1:2 secret")).toBeNull();
  });

  it("keeps at most six frames, each short", () => {
    const long = Array.from({ length: 10 }, (_, i) => `    at f${i} (https://scmjs.dev/editor/assets/${"a".repeat(120)}.js:1:${i})`).join("\n");
    const props = stackProps(`Error\n${long}`)!;
    expect(Object.keys(props)).toEqual(["frame0", "frame1", "frame2", "frame3", "frame4", "frame5"]);
    for (const v of Object.values(props)) expect(String(v).length).toBeLessThanOrEqual(90);
  });

  it("names an error's kind only when it is an identifier", () => {
    expect(errorKind(new TypeError("x"))).toBe("TypeError");
    const odd = new Error("x");
    odd.name = "my map.scx";
    expect(errorKind(odd)).toBe("other");
    expect(errorKind("thrown text")).toBe("string");
  });

  it("says what an AggregateError's first error was, through aggregates inside it", () => {
    expect(errorKind(new AggregateError([new TypeError("x"), new RangeError("y")]))).toBe("AggregateError: TypeError");
    expect(errorKind(new AggregateError([new AggregateError([new RangeError("y")])]))).toBe("AggregateError: RangeError");
    expect(errorKind(new AggregateError(["thrown text"]))).toBe("AggregateError: string");
    expect(errorKind(new AggregateError([]))).toBe("AggregateError");
    const loop = new AggregateError([]);
    loop.errors.push(loop);
    expect(errorKind(loop)).toBe("AggregateError");
  });

  it("adds mopaq's kind of error, from its fixed list, and never the detail naming the archive's files", async () => {
    const { MpqError } = await import("mopaq");
    expect(errorKind(new MpqError("HashTableFull", "no free slot in a hash table of 4 for staredit\\scenario.chk"))).toBe("MpqError: HashTableFull");
    expect(errorKind(new Error("Not a readable MPQ archive", { cause: new MpqError("Corrupted", "Hash table extends beyond archive") }))).toBe("Error: MpqError Corrupted");
    const opened = new Error("x", { cause: new MpqError("NoHeader") });
    opened.name = "MapLoadError";
    expect(errorKind(opened)).toBe("MapLoadError: MpqError NoHeader");
    // A kind not on the list, or an error that only calls itself MpqError, is the name alone.
    const forged = Object.assign(new Error("x"), { name: "MpqError", kind: "my map.scx" });
    expect(errorKind(forged)).toBe("MpqError");
    expect(errorKind(new Error("x", { cause: "text" }))).toBe("Error");
  });

  it("names one of the editor's chunks that did not download for what it is, not the browser's TypeError", () => {
    expect(errorKind(new TypeError("Failed to fetch dynamically imported module: https://scmjs.dev/editor/assets/MapDialogs-Ab12Cd34.js"))).toBe("ChunkLoadError");
    expect(errorKind(new TypeError("Importing a module script failed."))).toBe("ChunkLoadError");
    expect(errorKind(new TypeError("Failed to fetch dynamically imported module: blob:https://scmjs.dev/0b1c"))).toBe("TypeError");
  });

  it("names what an error event without an error object was, in a word and never its message", () => {
    expect(messageKind("ResizeObserver loop completed with undelivered notifications.")).toBe("ResizeObserver");
    expect(messageKind("ResizeObserver loop limit exceeded")).toBe("ResizeObserver");
    expect(messageKind("Script error.")).toBe("cross-origin");
    expect(messageKind("Uncaught My Secret Map.scx")).toBe("message-only");
    expect(messageKind(undefined)).toBe("message-only");
  });

  it("says which plugin an error came from, and whether it was loading, activating or a command", async () => {
    const store = createStore();
    const deps: LoaderDeps = {
      fetchText: async () => { throw new Error("offline"); }, transpile: async (s) => s, createModuleUrl: () => "mem:0", importModule: async () => ({}),
      builtins: {
        broken: { manifest: { name: "Broken" }, load: async () => ({ default: () => { throw new TypeError("no such thing"); } }) },
        future: { manifest: { name: "Future", api: 99 }, load: async () => ({ default: () => {} }) },
        cmd: { manifest: { name: "Cmd" }, load: async () => ({ default: (api: PluginApi) => { api.commands.register({ id: "go", title: "Go", run: () => { throw new TypeError("x"); } }); } }) },
      },
    };
    await activatePlugin(store, "builtin:broken", deps);
    await activatePlugin(store, "builtin:future", deps);
    await activatePlugin(store, "builtin:cmd", deps);
    runCommand(store, "cmd.go");
    const errors = waitingCounts().filter((l) => l.name === "error").map((l) => l.props);
    expect(errors).toContainEqual(expect.objectContaining({ area: "plugins", step: "activate", plugin: "broken", type: "TypeError" }));
    expect(errors).toContainEqual(expect.objectContaining({ area: "plugins", step: "load", plugin: "future", type: "Error" }));
    expect(errors).toContainEqual(expect.objectContaining({ area: "plugins", step: "command", plugin: "cmd", type: "TypeError" }));
  });

  it("counts a logged error with its area, the caller's words, its kind and its frames", () => {
    const err = new TypeError("in My Secret Map.scx");
    err.stack = chrome;
    logError("document", "Could not save the map", err, { file: "My Secret Map.scx" }, { step: "save" });
    const [line] = waitingCounts();
    expect(line.name).toBe("error");
    expect(line.props).toMatchObject({ area: "document", step: "save", type: "TypeError", frame0: "Ab editor/assets/index-B1x2.js:1:48211" });
    expect(JSON.stringify(line.props)).not.toContain("Secret");
  });

  describe("an error event at the window", () => {
    const event = (message: string, error: unknown = null) => ({ message, error, filename: "", lineno: 0, colno: 0 });
    beforeEach(() => {
      resetLogForTests();
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => { vi.restoreAllMocks(); });

    it("logs the browser's ResizeObserver notice as a warning and does not count it", () => {
      logWindowError(event("ResizeObserver loop completed with undelivered notifications."));
      expect(logEntries().map((e) => e.level)).toEqual(["warn"]);
      expect(waitingCounts().filter((l) => l.name === "error")).toEqual([]);
    });

    it("still logs and counts a cross-origin script error and a real throw", () => {
      logWindowError(event("Script error."));
      logWindowError(event("boom", new TypeError("boom")));
      expect(logEntries().map((e) => e.level)).toEqual(["error", "error"]);
      expect(waitingCounts().filter((l) => l.name === "error").map((l) => l.props?.type).sort()).toEqual(["TypeError", "cross-origin"]);
    });

    it("logs and counts an AggregateError as the first error it holds, with that error's stack", () => {
      const inner = new TypeError("in My Secret Map.scx");
      inner.stack = chrome;
      const thrown = new AggregateError([inner, new Error("another")]);
      thrown.stack = "AggregateError\n    at y (https://scmjs.dev/editor/assets/source-cvr-EkyH.js:2:1497)";
      logWindowError(event("Uncaught AggregateError", thrown));
      const [line] = waitingCounts().filter((l) => l.name === "error");
      expect(line.props).toMatchObject({ step: "uncaught", type: "AggregateError: TypeError", frame0: "Ab editor/assets/index-B1x2.js:1:48211" });
      expect(JSON.stringify(line.props)).not.toContain("Secret");
      expect(logEntries()[0].message).toBe("Uncaught error: in My Secret Map.scx (and 1 more)");
      expect(logEntries()[0].stack).toBe(chrome);

      // Nothing to read in the first: the wrapper's own stack still says where.
      const bare = new AggregateError(["oops"]);
      bare.stack = thrown.stack;
      logWindowError(event("Uncaught AggregateError", bare));
      expect(waitingCounts().find((l) => l.props?.type === "AggregateError: string")?.props).toMatchObject({ frame0: "y editor/assets/source-cvr-EkyH.js:2:1497" });
    });

    describe("from a worker", () => {
      const TS_WORKER = "https://cdn.jsdelivr.net/gh/scm-js/plugin-trigscript@monaco-0.56.0-2/dist/ts.worker.js";
      class FakeWorker extends EventTarget {}
      class FakeErrorEvent extends Event {
        message = "Uncaught Error: My Secret Map.scx";
        filename = TS_WORKER;
        lineno = 7;
        colno = 42;
      }
      const errors = () => waitingCounts().filter((l) => l.name === "error").map((l) => l.props);
      beforeEach(() => { vi.stubGlobal("Worker", FakeWorker); vi.stubGlobal("ErrorEvent", FakeErrorEvent); });

      it("counts the worker's own event, thrown again, as the worker's error and in the worker's file", () => {
        const thrown = new FakeErrorEvent("error");
        new FakeWorker().dispatchEvent(thrown);
        new EventTarget().dispatchEvent(thrown); // Chromium sends the same object on to the window
        logWindowError({ message: "Uncaught [object ErrorEvent]", error: thrown, filename: "https://scmjs.dev/editor/assets/monaco.js", lineno: 1, colno: 2 });
        expect(errors()).toEqual([{ area: "app", step: "uncaught", type: "WorkerError", frame0: "plugin-trigscript@monaco-0.56.0-2/dist/ts.worker.js:7:42" }]);
        expect(logEntries()[0].message).toContain("My Secret Map.scx");
      });

      it("tells a worker that did not load, and an event of anything else, apart", () => {
        const failed = new Event("error");
        new FakeWorker().dispatchEvent(failed);
        expect(errorKind(failed)).toBe("WorkerLoadError");
        expect(errorKind(new Event("error"))).toBe("Event");
        expect(errorKind({})).toBe("object");
      });

      it("counts the window's copy of a worker's error with its place, and thrown text as text", () => {
        logWindowError({ message: "Uncaught Error: My Secret Map.scx", error: null, filename: TS_WORKER, lineno: 7, colno: 42 });
        logWindowError({ message: "Uncaught oops", error: "oops", filename: "chrome-extension://abc/Secret.js", lineno: 3, colno: 1 });
        expect(errors()).toEqual([
          { area: "app", step: "uncaught", type: "message-only", frame0: "plugin-trigscript@monaco-0.56.0-2/dist/ts.worker.js:7:42" },
          { area: "app", step: "uncaught", type: "string", frame0: "other" },
        ]);
        expect(JSON.stringify(errors())).not.toContain("Secret");
      });
    });

    it("treats a thrown error whose text mentions ResizeObserver as a real error", () => {
      logWindowError(event("ResizeObserver loop", new Error("ResizeObserver loop")));
      expect(logEntries().map((e) => e.level)).toEqual(["error"]);
    });
  });

  // React's commit removing a node it no longer holds, from inside two of the editor's components.
  const commit = [
    "NotFoundError: Failed to execute 'removeChild' on 'Node'",
    ...["fl:98049", "_l:99568", "yl:101993", "_l:99693", "yl:99815"].map((f) => `    at ${f.split(":")[0]} (https://scmjs.dev/editor/assets/src-DM4OGw6D.js:8:${f.split(":")[1]})`),
  ].join("\n");
  const components = ["    at Pn (https://scmjs.dev/editor/assets/Panels-Ab12.js:1:500)", "    at Suspense", "    at Qx (https://scmjs.dev/editor/assets/src-DM4OGw6D.js:9:10)", "    at Rz (https://scmjs.dev/editor/assets/src-DM4OGw6D.js:9:20)", "    at St (https://scmjs.dev/editor/assets/src-DM4OGw6D.js:9:30)"].join("\n");

  it("gives a render error's components half the frames, marked `in`", () => {
    expect(stackProps(commit, components)).toEqual({
      frame0: "fl editor/assets/src-DM4OGw6D.js:8:98049",
      frame1: "_l editor/assets/src-DM4OGw6D.js:8:99568",
      frame2: "yl editor/assets/src-DM4OGw6D.js:8:101993",
      frame3: "in Pn editor/assets/Panels-Ab12.js:1:500",
      frame4: "in Qx editor/assets/src-DM4OGw6D.js:9:10",
      frame5: "in Rz editor/assets/src-DM4OGw6D.js:9:20",
    });
    // Firefox's component stack, and a long frame still fits.
    const long = `Xy@https://scmjs.dev/editor/assets/${"a".repeat(120)}.js:1:2`;
    const props = stackProps("", long)!;
    expect(String(props.frame0)).toMatch(/^in .*\.js:1:2$/);
    expect(String(props.frame0).length).toBeLessThanOrEqual(90);
  });

  it("counts a render error with the components it threw inside", () => {
    const err = new Error("Failed to execute 'removeChild' on 'Node'");
    err.name = "NotFoundError";
    err.stack = commit;
    logRenderError("Render failed", err, `\n${components}`, { surface: "editor" });
    const [line] = waitingCounts();
    expect(line.props).toMatchObject({ area: "app", type: "NotFoundError", surface: "editor", frame0: "fl editor/assets/src-DM4OGw6D.js:8:98049", frame3: "in Pn editor/assets/Panels-Ab12.js:1:500" });
    expect(line.props).not.toHaveProperty("translated");
  });

  it("says when the browser was translating the page", () => {
    const page = (classes: string[], found: boolean) => vi.stubGlobal("document", {
      documentElement: { classList: { contains: (c: string) => classes.includes(c) } },
      querySelector: () => (found ? {} : null),
    });
    page(["translated-ltr"], false);
    countError({ area: "app" });
    page([], true);
    countError({ area: "document" });
    page([], false);
    countError({ area: "edit" });
    expect(waitingCounts().map((l) => l.props)).toEqual([{ area: "app", translated: true }, { area: "document", translated: true }, { area: "edit" }]);
  });

  it("stops sending frames past six waiting stacks, but still counts the error", () => {
    for (let i = 0; i < 8; i++) countError({ area: "app" }, `Error\n    at f (https://scmjs.dev/editor/assets/index.js:1:${i})`);
    countError({ area: "app" }, "Error\n    at f (https://scmjs.dev/editor/assets/index.js:1:0)");
    const lines = waitingCounts();
    expect(lines.filter((l) => l.props && "frame0" in l.props)).toHaveLength(6);
    expect(lines[0].n).toBe(2);
    expect(lines.find((l) => l.props && !("frame0" in l.props))).toEqual({ name: "error", props: { area: "app" }, n: 2 });
  });
});

describe("the desktop app's open", () => {
  let beacons: { url: string; body: Record<string, unknown> }[];
  let stored: Map<string, string>;
  const storage = () => ({ getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v), removeItem: (k: string) => stored.delete(k) });
  beforeEach(() => {
    beacons = [];
    stored = new Map();
    vi.stubGlobal("navigator", { language: "ko-KR", webdriver: false, sendBeacon: (url: string, body: string) => { beacons.push({ url, body: JSON.parse(body) }); return true; } });
    vi.stubGlobal("screen", { width: 1920 });
    vi.stubGlobal("localStorage", storage());
    resetCountsForTests(false, true);
  });
  afterEach(() => {
    resetCountsForTests(false);
    vi.unstubAllGlobals();
  });

  it("flags the first open ever, then the first of a new day, week and month", () => {
    const s = storage();
    // Wednesday 2026-12-02.
    expect(openFlags(s, Date.UTC(2026, 11, 2, 9))).toEqual({ flags: 15, firstWeek: "2026-11-30" });
    expect(openFlags(s, Date.UTC(2026, 11, 2, 20))).toEqual({ flags: 0, firstWeek: "2026-11-30" });
    expect(openFlags(s, Date.UTC(2026, 11, 3, 8))).toEqual({ flags: 1, firstWeek: "2026-11-30" });
    // Monday 2026-12-07: a new week, the same month.
    expect(openFlags(s, Date.UTC(2026, 11, 7, 8))).toEqual({ flags: 3, firstWeek: "2026-11-30" });
    expect(openFlags(s, Date.UTC(2027, 0, 1, 8))).toEqual({ flags: 7, firstWeek: "2026-11-30" });
    expect(JSON.parse(stored.get(VISITS_KEY)!)).toEqual({ day: "2027-01-01", week: "2026-12-28", month: "2027-01", first: "2026-11-30" });
  });

  it("says nothing about weeks where nothing can be kept", () => {
    expect(openFlags({ getItem: () => { throw new Error("no"); }, setItem: () => {} }, Date.UTC(2026, 11, 2))).toEqual({});
  });

  it("sends one page view of the desktop address a session, with its version and flags", () => {
    countDesktopOpen(Date.UTC(2026, 11, 2, 9));
    countDesktopOpen(Date.UTC(2026, 11, 2, 10));
    expect(beacons).toHaveLength(1);
    expect(beacons[0]!.url).toBe("https://scmjs.dev/_e");
    const { page, ...rest } = beacons[0]!.body;
    expect(page).toMatch(/^[0-9a-f]{16}$/);
    expect(rest).toEqual({ kind: "view", url: DESKTOP_URL, flags: 15, firstWeek: "2026-11-30", version: APP_VERSION, language: "ko-KR", screen: 1920 });
  });

  it("sends nothing with counting off, under automation, or outside the packaged app", () => {
    setCounting(false);
    countDesktopOpen();
    expect(beacons).toEqual([]);
    expect(stored.get(OFF_KEY)).toBe("off");
    expect(stored.has(VISITS_KEY)).toBe(false);

    resetCountsForTests(false, true);
    vi.stubGlobal("navigator", { webdriver: true, sendBeacon: () => { beacons.push({ url: "", body: {} }); return true; } });
    countDesktopOpen();
    expect(beacons).toEqual([]);

    resetCountsForTests(true, false);
    countDesktopOpen();
    resetCountsForTests(false, false);
    countDesktopOpen();
    expect(beacons).toEqual([]);
  });

  it("shows the switch in the app, for its opens only", () => {
    expect(countingHere()).toBe(true);
    expect(countingOpensOnly()).toBe(true);
    resetCountsForTests(true, false);
    expect(countingOpensOnly()).toBe(false);
    resetCountsForTests(false, false);
    expect(countingHere()).toBe(false);
  });
});

