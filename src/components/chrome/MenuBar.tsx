import { Fragment, type ReactNode } from "react";
import { Menubar } from "radix-ui";
import { Check, ChevronRight, Dot } from "lucide-react";
import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import AppLogo from "../ui/AppLogo";
import SiteNav from "./SiteNav";
import { isDesktop, isOnSite } from "../../app/platform";
import { SITE_PAGES } from "../../site";
import {
  activeLayerAtom,
  brushSizeAtom,
  clipboardAtom,
  mapModifiedAtom,
  mapNameAtom,
  selectedDoodadsAtom,
  selectedLocationsAtom,
  selectedSpritesAtom,
  selectedUnitsAtom,
  symmetryAtom,
  toggleSymmetryAtom,
  viewFlagsAtom,
  ZOOM_STEPS,
  type EditorLayer,
  type ViewFlags,
} from "../../atoms/editorAtoms";
import { chromeModeAtom, flagOffered, flagShown, mapInFront, overlayOffered, toggleFlagAtom } from "../../atoms/viewModeAtoms";
import { shownZoomAtom, zoomToAtom } from "../../atoms/zoomAtoms";
import { desktopBridge } from "../../app/desktop";
import {
  activeDocumentIdAtom, compareBaseAtom, deleteSelectedDoodadsAtom, deleteSelectedLocationsAtom, deleteSelectedSpritesAtom, deleteSelectedUnitsAtom, documentTabsAtom, recentFilesAtom, redoAtom, scenarioAtom,
  selectAllAtom, undoAtom, viewOnlyAtom,
} from "../../atoms/documentAtoms";
import { openDialogAtom, panelsAtom, statusMessageAtom, type DialogId, type PanelVisibility } from "../../atoms/uiAtoms";
import { debugConsoleAtom, diagnosticsTextAtom } from "../../atoms/logAtoms";
import { BUG_REPORT_BUDGET, formatLog, issueUrl, logDropped, logEntries } from "../../app/log";
import { pluginMenuItemsAtom, pluginOverlaysAtom, pluginTestTargetsAtom, setOverlayVisibleAtom, type PluginMenuItem } from "../../atoms/pluginAtoms";
import { STARCRAFT, startTest } from "../../services/testTargets";
import { hotkeysAtom } from "../../atoms/preferencesAtoms";
import { shortcutOf } from "../../app/commands";
import type { PluginIcon } from "../../plugins/api";
import { PluginIconView } from "../ui/PluginIconView";
import { useMapFileActions } from "../../hooks/useMapFileActions";
import { activateDocumentIn, clearRecents, editCopyIn, quitGuard, stepDocumentIn } from "../../services/documentActions";
import { useTerrainTools } from "../../hooks/useTerrainTools";
import { useClipboardTools } from "../../hooks/useClipboardTools";
import { isOwnText, locale, msg, pluginText, t, translate } from "../../i18n";
import { count } from "../../services/usage";
import { useT } from "../../i18n/react";

const REPO_URL = "https://github.com/scm-js/scm-js";
const DOCS_URL = "https://docs.scmjs.dev";
// The command line's install page: the package managers, npm and the download.
const CLI_DOCS_URL = "https://docs.scmjs.dev/cli/getting-started/#installing";

/* ── Menu model ─────────────────────────────────────────── */

/**
 * A `label` is the item's English name and its identity: plugins place items by it
 * (`api.menu.add("File/Import", { after: "Open Recent" })`), whatever language the menu
 * is showing, and the renderer shows `translate(label)`. Built-in labels are marked with
 * `msg()` so the extractor lists them; a label built at run time (Undo *what*, a recent
 * file) is translated where it is built and passes through `translate` unchanged.
 */
type Item =
  | { kind: "item"; label: string; pluginId?: string; shortcut?: string; disabled?: boolean; icon?: PluginIcon; onSelect?: () => void; dialog?: DialogId; payload?: Record<string, unknown> }
  | { kind: "check"; label: string; pluginId?: string; shortcut?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }
  | { kind: "radio-group"; value: string; disabled?: boolean; onChange: (v: string) => void; items: { value: string; label: string; shortcut?: string }[] }
  | { kind: "sub"; label: string; pluginId?: string; items: Item[] }
  | { kind: "sep" }
  | { kind: "label"; label: string };

const sep: Item = { kind: "sep" };

export interface Menu {
  label: string;
  /** Set on a top-level menu a plugin's path created: its label is shown through that plugin's catalogues. */
  pluginId?: string;
  items: Item[];
}

/**
 * Merge what plugins registered into the menu model: each item goes to the end of the
 * top-level menu or submenu its path names (`"File/Import"`), after one separator — or,
 * when `after` names an item or submenu in that menu, directly under it, whether that is
 * a built-in or another plugin's item registered earlier or later. A path whose
 * last segment names no submenu gets one made for it (`"Tools/AI"` — a submenu of the
 * plugin's own, at the end of Tools); a top-level menu that does not exist is made for
 * the plugin, before Help (`"Account"`), holding only what plugins put there. Pure, so it
 * is testable.
 */
export function withPluginItems(menus: Menu[], plugin: readonly PluginMenuItem[]): Menu[] {
  if (plugin.length === 0) return menus;
  const out = menus.map((m) => ({ ...m, items: [...m.items] }));
  const findSub = (items: Item[], label: string): Extract<Item, { kind: "sub" }> | null => {
    for (const it of items) {
      if (it.kind !== "sub") continue;
      if (it.label === label) return it;
      const deeper = findSub(it.items, label);
      if (deeper) return deeper;
    }
    return null;
  };
  const separated = new Set<Item[]>();
  const copied = new Set<Item>();
  const placed = new Set<Item>();
  /** Put `item` directly under the item or submenu labelled `after` (and under any plugin item already there); false when there is none. */
  const putAfter = (target: Item[], item: Item, after: string): boolean => {
    const anchor = target.findIndex((it) => (it.kind === "item" || it.kind === "sub") && it.label === after);
    if (anchor < 0) return false;
    let at = anchor + 1;
    while (at < target.length && placed.has(target[at])) at++;
    target.splice(at, 0, item);
    placed.add(item);
    return true;
  };
  /** Put `item` at the end, after the one separator the menu's plugin items share (or its own). */
  const atEnd = (target: Item[], item: Item, separator?: boolean) => {
    if (!separated.has(target) && target.length > 0) { target.push(sep); separated.add(target); }
    else if (separator && target.length > 0 && target[target.length - 1].kind !== "sep") target.push(sep);
    target.push(item);
  };
  let waiting: { target: Item[]; item: Item; after: string; separator?: boolean }[] = [];
  for (const p of plugin) {
    const [top, ...rest] = p.path.split("/");
    let target: Item[] | null = null;
    let menu = out.find((m) => m.label === top) ?? null;
    if (!menu && top.trim()) {
      // A top-level menu of the plugin's own, before Help so the built-in order stays readable.
      menu = { label: top, pluginId: p.pluginId, items: [] };
      separated.add(menu.items);
      const help = out.findIndex((m) => m.label === "Help");
      out.splice(help >= 0 ? help : out.length, 0, menu);
    }
    if (menu) {
      target = menu.items;
      for (const label of rest) {
        let sub = findSub(target, label);
        if (!sub) {
          // A submenu of the plugin's own: created at the end of the menu, after a separator, on first use.
          if (label !== rest[rest.length - 1]) { target = null; break; }
          sub = { kind: "sub", label, pluginId: p.pluginId, items: [] };
          copied.add(sub);
          // Its items are all the plugin's: no separator before the first, only the ones it asks for.
          separated.add(sub.items);
          if (!separated.has(target) && target.length > 0) { target.push(sep); separated.add(target); }
          target.push(sub);
          target = sub.items;
          continue;
        }
        if (copied.has(sub)) { target = sub.items; continue; }
        // Copy the submenu once so the caller's model is untouched.
        const copy = { ...sub, items: [...sub.items] };
        copied.add(copy);
        target.splice(target.indexOf(sub), 1, copy);
        target = copy.items;
      }
      if (!target) target = menu.items;
    }
    if (!target) continue;
    const item: Item = {
      kind: "item",
      label: p.label,
      pluginId: p.pluginId,
      shortcut: p.shortcut,
      icon: p.icon,
      disabled: p.enabled ? !safely(p.enabled, true) : false,
      onSelect: () => { safely(p.run, undefined); },
    };
    // `after`: under the named item, no separator. The anchor may be another plugin's item
    // that has not been placed yet — plugins start in whatever order they start — so one
    // not found now waits for the rest and is tried again below.
    if (p.after && !putAfter(target, item, p.after)) { waiting.push({ target, item, after: p.after, separator: p.separator }); continue; }
    if (!p.after) atEnd(target, item, p.separator);
  }
  // Retry the waiting ones until a pass places none (one anchored to another waiting item
  // lands on a later pass); what is left names nothing in its menu and goes to the end.
  for (let progress = true; progress && waiting.length > 0;) {
    const before = waiting.length;
    waiting = waiting.filter((w) => !putAfter(w.target, w.item, w.after));
    progress = waiting.length < before;
  }
  for (const w of waiting) atEnd(w.target, w.item, w.separator);
  return out;
}

function safely<T>(fn: () => T, fallback: T): T {
  try { return fn(); } catch (err) { console.error("[plugins] menu item failed", err); return fallback; }
}

/** The layers by id, `label` English (show it through `translate`). */
export const LAYERS: { id: EditorLayer; label: string }[] = [
  { id: "terrain", label: msg("Terrain") },
  { id: "doodads", label: msg("Doodads") },
  { id: "units", label: msg("Units") },
  { id: "sprites", label: msg("Sprites") },
  { id: "locations", label: msg("Locations") },
  { id: "fog", label: msg("Fog of War") },
  { id: "clipboard", label: msg("Cut / Copy / Paste") },
];

export const ZOOM_LEVELS = ZOOM_STEPS;

function useMenus(): Menu[] {
  const t = useT();
  const open = useSetAtom(openDialogAtom);
  const pluginItems = useAtomValue(pluginMenuItemsAtom);
  const testTargets = useAtomValue(pluginTestTargetsAtom);
  const hotkeys = useAtomValue(hotkeysAtom);
  const key = (command: string) => shortcutOf(hotkeys, command);
  const overlays = useAtomValue(pluginOverlaysAtom);
  const setOverlayVisible = useSetAtom(setOverlayVisibleAtom);
  const setStatus = useSetAtom(statusMessageAtom);
  // Beside Report an Issue, and the only copy most map makers will find — so it carries the
  // log as well as the header, capped at what a GitHub issue body will take (`log.ts`).
  const copyBugReport = () => {
    void navigator.clipboard.writeText(formatLog(logEntries(), diagnostics, logDropped(), BUG_REPORT_BUDGET)).then(
      () => setStatus(t("Bug report copied. It includes the build, the game data source, the plugins and the log.")),
      () => setStatus(t("The browser did not allow copying. Open View ▸ Debug Console and save the log to a file instead.")),
    );
  };
  // The same report, inside the issue form: the build, the plugins and as much of the log
  // as a link will carry, under the three questions a report has to answer.
  const reportIssue = () => {
    const intro = [
      t("**What did you do?**"), "", "",
      t("**What did you expect to happen?**"), "", "",
      t("**What happened instead?**"), "", "",
      t("**The bug report** (Help ▸ Copy Bug Report copies a longer log if this one was cut)"),
    ].join("\n");
    window.open(issueUrl(`${REPO_URL}/issues/new`, intro, logEntries(), diagnostics, logDropped()), "_blank", "noopener,noreferrer");
  };
  const store = useStore();
  const desktop = desktopBridge();
  const hasMap = useAtomValue(scenarioAtom) !== null;
  // A map open to look at only: everything that would change it is off, and Edit a Copy is the way to.
  const viewOnly = useAtomValue(viewOnlyAtom) !== null;
  const canEdit = hasMap && !viewOnly;
  // A plugin's view in the map's place (a replay's game): the map's own layers, selection, clipboard
  // and find are greyed, and the View toggles are the ones the view shows (`viewModeAtoms`).
  const mode = useAtomValue(chromeModeAtom);
  const onMap = hasMap && mapInFront(mode);
  const toggleFlag = useSetAtom(toggleFlagAtom);
  const { fillMap } = useTerrainTools();
  const recent = useAtomValue(recentFilesAtom);
  const deleteUnits = useSetAtom(deleteSelectedUnitsAtom);
  const deleteDoodads = useSetAtom(deleteSelectedDoodadsAtom);
  const deleteSprites = useSetAtom(deleteSelectedSpritesAtom);
  const deleteLocations = useSetAtom(deleteSelectedLocationsAtom);
  const flags = useAtomValue(viewFlagsAtom);
  const [panels, setPanels] = useAtom(panelsAtom);
  const [consoleOpen, setConsoleOpen] = useAtom(debugConsoleAtom);
  const diagnostics = useAtomValue(diagnosticsTextAtom);
  const [layer, setLayer] = useAtom(activeLayerAtom);
  const zoom = useAtomValue(shownZoomAtom);
  const zoomTo = useSetAtom(zoomToAtom);
  const [brush, setBrush] = useAtom(brushSizeAtom);
  const symmetryOn = useAtomValue(symmetryAtom) !== "none";
  const toggleSymmetry = useSetAtom(toggleSymmetryAtom);
  const { save, openRecent } = useMapFileActions();
  const tabs = useAtomValue(documentTabsAtom);
  const activeId = useAtomValue(activeDocumentIdAtom);
  const [undoLabel, undo] = useAtom(undoAtom);
  const [redoLabel, redo] = useAtom(redoAtom);
  const clipTools = useClipboardTools();
  const hasClip = useAtomValue(clipboardAtom) !== null;
  const hasCompareBase = useAtomValue(compareBaseAtom) !== null;

  // `unavailable`: nothing for this tick to show yet, so it is neither on nor offered.
  const flag = (k: keyof ViewFlags, label: string, shortcut?: string, unavailable = false): Item => ({
    kind: "check",
    label,
    shortcut,
    checked: !unavailable && flagShown(mode, flags, k),
    disabled: unavailable || !flagOffered(mode, k),
    onChange: (v) => toggleFlag(k, v),
  });
  const panel = (k: keyof PanelVisibility, label: string): Item => ({
    kind: "check",
    label,
    checked: panels[k],
    onChange: (v) => setPanels({ ...panels, [k]: v }),
  });
  const dlg = (label: string, dialog: DialogId, shortcut?: string, disabled?: boolean): Item => ({ kind: "item", label, dialog, shortcut, disabled });
  const dlgWith = (label: string, dialog: DialogId, payload: Record<string, unknown>, shortcut?: string, disabled?: boolean): Item => ({ kind: "item", label, dialog, payload, shortcut, disabled });
  /** A dialog that changes the map: off while the map in front is view-only. */
  const edits = (label: string, dialog: DialogId, shortcut?: string): Item => dlg(label, dialog, shortcut, viewOnly);
  const link = (label: string, url: string): Item => ({ kind: "item", label, onSelect: () => { window.open(url, "_blank", "noopener,noreferrer"); } });

  // Edit ▸ Delete / Select All / Deselect act on the active layer's selection, as the Del / Esc keys do.
  const deleteSelection = () => {
    if (layer === "clipboard") { clipTools.deleteRegion(); return; }
    const n = layer === "doodads" ? deleteDoodads() : layer === "sprites" ? deleteSprites() : layer === "locations" ? deleteLocations() : deleteUnits();
    if (n === 0) { setStatus(t("Nothing selected")); return; }
    setStatus(layer === "doodads" ? t("Deleted {n, plural, one {# doodad} other {# doodads}}", { n })
      : layer === "sprites" ? t("Deleted {n, plural, one {# sprite} other {# sprites}}", { n })
        : layer === "locations" ? t("Deleted {n, plural, one {# location} other {# locations}}", { n })
          : t("Deleted {n, plural, one {# unit} other {# units}}", { n }));
  };
  const selectAll = () => {
    if (!store.get(scenarioAtom)) return;
    if (layer === "clipboard") { clipTools.selectAll(); return; }
    const n = store.set(selectAllAtom, layer);
    if (!["doodads", "sprites", "locations", "units"].includes(layer)) setLayer("units");
    setStatus(layer === "doodads" ? t("Selected {n, plural, one {# doodad} other {# doodads}}", { n })
      : layer === "sprites" ? t("Selected {n, plural, one {# sprite} other {# sprites}}", { n })
        : layer === "locations" ? t("Selected {n, plural, one {# location} other {# locations}}", { n })
          : t("Selected {n, plural, one {# unit} other {# units}}", { n }));
  };
  const deselect = () => {
    clipTools.stopPasting();
    clipTools.clearSelection();
    store.set(selectedUnitsAtom, []);
    store.set(selectedDoodadsAtom, []);
    store.set(selectedSpritesAtom, []);
    store.set(selectedLocationsAtom, []);
  };

  const menus: Menu[] = [
    {
      label: msg("File"),
      items: [
        dlg(msg("New…"), "newMap", key("file.new")),
        dlg(msg("Open…"), "openMap", key("file.open")),
        {
          kind: "sub",
          label: msg("Open Recent"),
          items: [
            // An entry reopens from the handle kept for it (Chromium, the desktop app); without one the name is a reminder and Open… is the way.
            ...(recent.length > 0
              ? recent.map<Item>((r) => ({ kind: "item", label: r.handleKey ? r.name : t("{name} (open with File ▸ Open…)", { name: r.name }), disabled: !r.handleKey, onSelect: () => { void openRecent(r); } }))
              : [{ kind: "item", label: msg("Nothing opened yet"), disabled: true } as Item]),
            sep,
            { kind: "item", label: msg("Clear Recent"), disabled: recent.length === 0, onSelect: () => clearRecents(store) },
          ],
        },
        dlg(msg("Recover Maps…"), "recovery"),
        dlg(msg("Previous Versions…"), "previousVersions"),
        sep,
        { kind: "item", label: msg("Save"), shortcut: key("file.save"), disabled: viewOnly, onSelect: () => { void save(); } },
        dlg(msg("Save As…"), "saveAs", key("file.saveAs"), viewOnly),
        dlgWith(msg("Save Copy As…"), "saveAs", { copy: true }),
        ...(viewOnly ? [{ kind: "item", label: msg("Edit a Copy"), onSelect: () => { editCopyIn(store); } } as Item] : []),
        sep,
        {
          kind: "sub",
          label: msg("Import"),
          items: [
            dlgWith(msg("Triggers (.trg)…"), "importTriggers", { format: "trg" }, undefined, viewOnly),
            dlgWith(msg("Text Triggers (.txt)…"), "importTriggers", { format: "txt" }, undefined, viewOnly),
            edits(msg("Strings (.txt)…"), "importStrings"),
          ],
        },
        {
          kind: "sub",
          label: msg("Export"),
          items: [
            { kind: "item", label: msg("Image (.png)…"), onSelect: () => open("exportImage") },
            sep,
            dlgWith(msg("Triggers (.trg)…"), "exportTriggers", { format: "trg" }),
            dlgWith(msg("Text Triggers (.txt)…"), "exportTriggers", { format: "txt" }),
            dlg(msg("Strings (.txt)…"), "exportStrings"),
          ],
        },
        sep,
        edits(msg("Map Properties…"), "mapProperties", key("file.properties")),
        sep,
        // Ctrl+W is the browser's own (it closes the tab); only the desktop build can take it.
        dlg(msg("Close Map"), "confirmClose", key("file.close")),
        // A browser tab cannot close itself; the desktop build quits through the same unsaved-changes gate as its close button, one open map at a time.
        ...(desktop ? [sep, { kind: "item", label: msg("Exit"), shortcut: desktop.platform === "darwin" ? "Cmd+Q" : "Alt+F4", onSelect: () => { void quitGuard(store, true).then((quit) => { if (quit) desktop.window.respondClose(true); }); } } as Item] : []),
      ],
    },
    {
      label: msg("Edit"),
      items: [
        { kind: "item", label: undoLabel ? t("Undo {what}", { what: undoLabel }) : msg("Undo"), shortcut: key("edit.undo"), disabled: !undoLabel, onSelect: () => { const l = undo(); if (l) setStatus(t("Undid: {what}", { what: l })); } },
        { kind: "item", label: redoLabel ? t("Redo {what}", { what: redoLabel }) : msg("Redo"), shortcut: key("edit.redo"), disabled: !redoLabel, onSelect: () => { const l = redo(); if (l) setStatus(t("Redid: {what}", { what: l })); } },
        sep,
        { kind: "item", label: msg("Cut"), shortcut: key("edit.cut"), disabled: !canEdit || !onMap, onSelect: () => { clipTools.cut(); } },
        { kind: "item", label: msg("Copy"), shortcut: key("edit.copy"), disabled: !onMap, onSelect: () => { clipTools.copy(); } },
        { kind: "item", label: msg("Paste"), shortcut: key("edit.paste"), disabled: !canEdit || !onMap || !hasClip, onSelect: () => { clipTools.paste(); } },
        { kind: "item", label: msg("Delete"), shortcut: "Del", disabled: !canEdit || !onMap, onSelect: deleteSelection },
        sep,
        { kind: "item", label: msg("Select All"), shortcut: key("edit.selectAll"), disabled: !onMap, onSelect: selectAll },
        { kind: "item", label: msg("Deselect"), shortcut: "Esc", disabled: !onMap, onSelect: deselect },
        sep,
        dlg(msg("Find…"), "find", key("edit.find"), hasMap && !onMap),
        sep,
        dlg(msg("Preferences…"), "preferences", key("tools.preferences")),
      ],
    },
    {
      label: msg("View"),
      items: [
        { kind: "item", label: msg("Zoom In"), shortcut: key("view.zoomIn"), onSelect: () => zoomTo("in") },
        { kind: "item", label: msg("Zoom Out"), shortcut: key("view.zoomOut"), onSelect: () => zoomTo("out") },
        {
          kind: "sub",
          label: msg("Zoom"),
          items: [{ kind: "radio-group", value: String(zoom), onChange: (v) => zoomTo(Number(v)), items: ZOOM_LEVELS.map((z) => ({ value: String(z), label: `${Math.round(z * 100)}%`, shortcut: z === 1 ? key("view.zoomActual") : undefined })) }],
        },
        { kind: "item", label: msg("Zoom to Fit"), shortcut: key("view.zoomFit"), onSelect: () => zoomTo("fit") },
        sep,
        flag("grid", msg("Grid"), key("view.grid")),
        dlgWith(msg("Grid Settings…"), "preferences", { page: "editing" }),
        sep,
        flag("units", msg("Units")),
        flag("doodads", msg("Doodads")),
        flag("sprites", msg("Sprites")),
        flag("locations", msg("Locations")),
        flag("locationNames", msg("Location Names")),
        flag("startLocations", msg("Start Locations")),
        flag("fog", msg("Fog of War")),
        flag("animateWater", msg("Animate Water")),
        flag("animateUnits", msg("Animate Units")),
        flag("hdGraphics", msg("Remastered Graphics")),
        sep,
        flag("elevation", msg("Elevation Overlay")),
        flag("buildability", msg("Buildability Overlay")),
        flag("seams", msg("Seam Overlay")),
        flag("pins", msg("Pinned Tiles")),
        flag("asymmetry", msg("Symmetry Differences")),
        flag("changes", msg("Differences"), undefined, !hasCompareBase),
        // Plugin overlays (`api.ui.overlay`), each a tick like the built-in ones.
        ...overlays.map((o): Item => ({ kind: "check", label: o.spec.name, pluginId: o.plugin.id, checked: o.visible, disabled: !overlayOffered(mode, o), onChange: (v) => { setOverlayVisible(o.key, v); } })),
        sep,
        { kind: "sub", label: msg("Panels"), items: [panel("palette", msg("Palette")), panel("minimap", msg("Minimap")), panel("layers", msg("Layers")), panel("properties", msg("Properties")), sep, panel("toolbar", msg("Toolbar")), panel("statusbar", msg("Status Bar"))] },
        // Not in Panels: it is not one of the map's panels, and it is off unless something is wrong.
        { kind: "check", label: msg("Debug Console"), checked: consoleOpen, onChange: setConsoleOpen },
        sep,
        { kind: "item", label: msg("Full Screen"), shortcut: "F11", onSelect: () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); } },
      ],
    },
    {
      label: msg("Layer"),
      items: [
        { kind: "radio-group", value: layer, disabled: hasMap && !onMap, onChange: (v) => setLayer(v as EditorLayer), items: LAYERS.map((l) => ({ value: l.id, label: l.label, shortcut: key(`layer.${l.id}`) })) },
      ],
    },
    {
      label: msg("Scenario"),
      items: [
        edits(msg("Map Properties…"), "mapProperties"),
        edits(msg("Resize / Crop Map…"), "resizeMap"),
        edits(msg("Map Revision…"), "mapRevision"),
        sep,
        edits(msg("Player Settings…"), "playerSettings"),
        edits(msg("Force Settings…"), "forceSettings"),
        edits(msg("Player Colors…"), "playerColors"),
        sep,
        edits(msg("Unit Settings…"), "unitSettings"),
        edits(msg("Upgrade Settings…"), "upgradeSettings"),
        edits(msg("Technology Settings…"), "techSettings"),
        sep,
        edits(msg("String Editor…"), "stringEditor"),
        edits(msg("Sound Editor…"), "soundEditor"),
        edits(msg("Switches…"), "switches"),
        edits(msg("Locations…"), "locationList"),
        sep,
        edits(msg("Mission Briefing…"), "missionBriefing"),
      ],
    },
    {
      label: msg("Triggers"),
      items: [
        edits(msg("Trigger Editor…"), "triggerEditor", key("tools.triggers")),
        edits(msg("Mission Briefing Editor…"), "missionBriefing"),
        edits(msg("Unit Properties Slots…"), "cuwpEditor"),
        sep,
        edits(msg("Import Triggers…"), "importTriggers"),
        dlg(msg("Export Triggers…"), "exportTriggers"),
        sep,
        dlgWith(msg("Validate Triggers"), "validateMap", { only: "triggers" }),
      ],
    },
    {
      label: msg("Tools"),
      items: [
        { kind: "check", label: msg("Symmetry On"), shortcut: key("tools.symmetry"), checked: symmetryOn, disabled: viewOnly || !hasMap || !onMap, onChange: () => { toggleSymmetry(); } },
        dlg(msg("Symmetry…"), "symmetry", undefined, viewOnly || (hasMap && !onMap)),
        { kind: "sub", label: msg("Brush Size"), items: [{ kind: "radio-group", value: String(brush), disabled: viewOnly || (hasMap && !onMap), onChange: (v) => setBrush(Number(v)), items: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: `${n} × ${n}` })) }] },
        sep,
        { kind: "item", label: msg("Fill Terrain"), disabled: !canEdit, onSelect: fillMap },
        edits(msg("Replace Terrain…"), "replaceTerrain"),
        edits(msg("Auto-place Start Locations…"), "autoStarts"),
        sep,
        dlg(msg("Check Map…"), "validateMap"),
        dlg(msg("Statistics…"), "statistics"),
        dlg(msg("Compare Maps…"), "compareMaps", undefined, hasMap && !onMap),
        sep,
        // Test Map goes where Preferences ▸ Testing says; each place also has an item of its own once there is more than one.
        { kind: "item", label: msg("Test Map"), shortcut: key("tools.testMap"), onSelect: () => { startTest(store); } },
        ...(testTargets.length > 0 ? [
          { kind: "item", label: msg("Test in StarCraft"), onSelect: () => { startTest(store, STARCRAFT); } } as Item,
          ...testTargets.map((e): Item => ({ kind: "item", label: e.spec.menuLabel, pluginId: e.plugin.id, onSelect: () => { startTest(store, e.plugin.id); } })),
        ] : []),
        dlgWith(msg("Test Map Settings…"), "preferences", { page: "testing" }),
      ],
    },
    {
      label: msg("Plugins"),
      items: [
        dlgWith(msg("Browse Plugins…"), "plugins", { tab: "browse" }),
        dlg(msg("Manage Plugins…"), "plugins"),
      ],
    },
    {
      label: msg("Window"),
      items: [
        // Ctrl+Tab belongs to the browser's own tabs; only the desktop build can take it.
        { kind: "item", label: msg("Next Map"), shortcut: key("window.next"), disabled: tabs.length < 2, onSelect: () => { stepDocumentIn(store, 1); } },
        { kind: "item", label: msg("Previous Map"), shortcut: key("window.previous"), disabled: tabs.length < 2, onSelect: () => { stepDocumentIn(store, -1); } },
        sep,
        ...(tabs.length > 0
          ? [{
            kind: "radio-group", value: String(activeId ?? ""), onChange: (v) => { activateDocumentIn(store, Number(v)); },
            items: tabs.map((t) => ({ value: String(t.id), label: `${t.modified ? "*" : ""}${t.fileName ?? t.name}` })),
          } as Item]
          : [{ kind: "item", label: msg("No map open"), disabled: true } as Item]),
      ],
    },
    {
      label: msg("Help"),
      items: [
        dlg(msg("Keyboard Shortcuts…"), "shortcuts", key("help.shortcuts")),
        dlg(msg("Game Data…"), "gameData"),
        // Desktop only: the web build has nothing to update.
        ...(isDesktop() ? [dlg(msg("Check for Updates…"), "update")] : []),
        dlg(msg("What's New…"), "whatsNew"),
        link(msg("Documentation"), DOCS_URL),
        link(msg("Command Line…"), CLI_DOCS_URL),
        sep,
        // The whole of a bug report: the build, the game data source, the plugins and the
        // log. Report an Issue fills the form with it; this is for a log too long for a link.
        { kind: "item", label: msg("Copy Bug Report"), onSelect: copyBugReport },
        { kind: "item", label: msg("Report an Issue…"), onSelect: reportIssue },
        sep,
        dlg(msg("About scmJS…"), "about"),
      ],
    },
  ];
  return withPluginItems(menus, pluginItems);
}

/* ── Rendering ──────────────────────────────────────────── */

/**
 * The feature count of a built-in menu item, by its English words. A plugin's item is
 * counted where the plugin host runs it, and an item whose words are made at run time — a
 * recent file's name, Undo with the edit in it — is not one of the editor's own strings
 * and is not counted here.
 */
function countItem(it: { label: string; pluginId?: string }, on?: boolean) {
  if (it.pluginId || !isOwnText(it.label)) return;
  count("menu", on === undefined ? { item: it.label } : { item: it.label, on });
}

/** A built-in label through the editor's catalogue; a plugin's through its own. */
function labelOf(it: { label: string; pluginId?: string }): string {
  return it.pluginId ? pluginText(it.pluginId, it.label) : translate(it.label);
}

function Items({ items }: { items: Item[] }): ReactNode {
  const open = useSetAtom(openDialogAtom);
  return items.map((it, i) => {
    switch (it.kind) {
      case "sep":
        return <Menubar.Separator key={i} className="menu-separator" />;
      case "label":
        return <Menubar.Label key={i} className="menu-label">{labelOf(it)}</Menubar.Label>;
      case "item":
        return (
          <Menubar.Item key={i} className="menu-item" disabled={it.disabled} onSelect={() => { countItem(it); if (it.dialog) open(it.dialog, it.payload); else it.onSelect?.(); }}>
            {it.icon && <span className="indicator menu-icon"><PluginIconView icon={it.icon} size={14} /></span>}
            {labelOf(it)}
            {it.shortcut && <span className="shortcut">{it.shortcut}</span>}
          </Menubar.Item>
        );
      case "check":
        return (
          <Menubar.CheckboxItem key={i} className="menu-item" checked={it.checked} disabled={it.disabled} onCheckedChange={(on) => { countItem(it, on); it.onChange(on); }}>
            <Menubar.ItemIndicator className="indicator"><Check size={12} /></Menubar.ItemIndicator>
            {labelOf(it)}
            {it.shortcut && <span className="shortcut">{it.shortcut}</span>}
          </Menubar.CheckboxItem>
        );
      case "radio-group":
        return (
          <Menubar.RadioGroup key={i} value={it.value} onValueChange={it.onChange}>
            {it.items.map((r) => (
              <Menubar.RadioItem key={r.value} value={r.value} className="menu-item" disabled={it.disabled}>
                <Menubar.ItemIndicator className="indicator"><Dot size={18} strokeWidth={4} /></Menubar.ItemIndicator>
                {translate(r.label)}
                {r.shortcut && <span className="shortcut">{r.shortcut}</span>}
              </Menubar.RadioItem>
            ))}
          </Menubar.RadioGroup>
        );
      case "sub":
        return (
          <Menubar.Sub key={i}>
            <Menubar.SubTrigger className="menu-item">
              {labelOf(it)}
              <ChevronRight className="chev" size={13} />
            </Menubar.SubTrigger>
            <Menubar.Portal>
              <Menubar.SubContent className="menu-content" sideOffset={4} alignOffset={-5}>
                <Items items={it.items} />
              </Menubar.SubContent>
            </Menubar.Portal>
          </Menubar.Sub>
        );
    }
  });
}

/** The map in front and whether it has unsaved changes, at the right of the bar. */
function DocName() {
  const name = useAtomValue(mapNameAtom);
  const modified = useAtomValue(mapModifiedAtom);
  // With no map open (the start screen) there is no name to show: the name atom keeps the last map's.
  const open = useAtomValue(scenarioAtom) !== null;
  if (!open) return null;
  return (
    <div className="menubar-doc" title={modified ? t("Unsaved changes") : t("No unsaved changes")}>
      <span className={`dot ${modified ? "" : "clean"}`} />
      <span className="doc-name">{name}{modified ? " *" : ""}</span>
    </div>
  );
}

export default function MenuBar() {
  const menus = useMenus();
  // On the site the bar is the site's header too: the mark leads home and the site's other doors sit at the right end (`SiteNav`).
  const site = isOnSite();

  return (
    <Menubar.Root className={`menubar${site ? " on-site" : ""}`}>
      {site ? (
        <a className="brand" href={locale() === "ko" ? SITE_PAGES.homeKo : SITE_PAGES.home} title={t("scmjs.dev home")}>
          <AppLogo size={16} />
          <span>scm<i>JS</i></span>
        </a>
      ) : (
        <div className="brand" title={t("scmJS")}>
          <AppLogo size={16} />
          {t("scmJS")}
        </div>
      )}
      {menus.map((m) => (
        <Fragment key={m.label}>
          <Menubar.Menu>
            <Menubar.Trigger className="menu-trigger">{labelOf(m)}</Menubar.Trigger>
            <Menubar.Portal>
              <Menubar.Content className="menu-content" align="start" sideOffset={1}>
                <Items items={m.items} />
              </Menubar.Content>
            </Menubar.Portal>
          </Menubar.Menu>
        </Fragment>
      ))}
      {site ? (
        // What is left of the bar after the menus: the map's name gives way first, then the site's items (chrome.css).
        <div className="menubar-rest">
          <DocName />
          <SiteNav />
        </div>
      ) : <DocName />}
    </Menubar.Root>
  );
}
