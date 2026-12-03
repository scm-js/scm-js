import { useAtomValue } from "jotai";
import { activeLayerAtom, cursorPixelAtom, cursorTileAtom, mapHeightAtom, mapTilesetAtom, mapVersionAtom, mapWidthAtom, symmetryAtom, viewOnlyAtom } from "../../atoms/editorAtoms";
import { shownZoomAtom } from "../../atoms/zoomAtoms";
import { chromeModeAtom, mapInFront } from "../../atoms/viewModeAtoms";
import { activeDocumentIdAtom, scenarioAtom, terrainRevisionAtom, tilesetFileNameAtom } from "../../atoms/documentAtoms";
import { peekTileset } from "../../formats/tileset/load";
import { folderReadsAtom, statusMessageAtom } from "../../atoms/uiAtoms";
import { linkedDocumentAtom } from "../../atoms/linkAtoms";
import { pluginStatusItemsAtom } from "../../atoms/pluginAtoms";
import { statusBarCellsAtom } from "../../atoms/preferencesAtoms";
import { PluginIconView } from "../ui/PluginIconView";
import { TILESET_BY_ID } from "../../data/tilesets";
import { hexTile } from "../../formats/tileset/palette";
import { tileGroup, tileSubIndex } from "../../formats/chk/sections/terrain";
import { symmetryAvailable, symmetryLabel } from "../../editor/symmetry";
import { LAYERS } from "./MenuBar";
import { locale, msg, pluginText, translate } from "../../i18n";
import { useT } from "../../i18n/react";

const VERSION_LABEL = { original: msg("StarCraft 1.00"), hybrid: msg("Hybrid 1.04"), broodwar: msg("Brood War"), remastered: msg("Remastered"), remasteredHybrid: msg("Remastered") } as const;

export default function StatusBar() {
  const t = useT();
  const cursor = useAtomValue(cursorTileAtom);
  const pixel = useAtomValue(cursorPixelAtom);
  const w = useAtomValue(mapWidthAtom);
  const h = useAtomValue(mapHeightAtom);
  const tileset = TILESET_BY_ID[useAtomValue(mapTilesetAtom)];
  const layer = useAtomValue(activeLayerAtom);
  const zoom = useAtomValue(shownZoomAtom);
  const status = useAtomValue(statusMessageAtom);
  const version = useAtomValue(mapVersionAtom);
  const viewOnly = useAtomValue(viewOnlyAtom);
  const linked = useAtomValue(linkedDocumentAtom);
  const frontId = useAtomValue(activeDocumentIdAtom);
  const scenario = useAtomValue(scenarioAtom);
  const symmetry = useAtomValue(symmetryAtom);
  const pluginItems = useAtomValue(pluginStatusItemsAtom);
  const folderReads = useAtomValue(folderReadsAtom);
  const show = useAtomValue(statusBarCellsAtom);
  useAtomValue(terrainRevisionAtom);
  // A plugin's view in the map's place says where the pointer is over it (`setPointer`); until it does,
  // or once the pointer leaves it, there is no tile under the pointer to show. The layer and the
  // symmetry are the hidden map's brushes', and a map open to look at only has none.
  const mode = useAtomValue(chromeModeAtom);
  const onMap = mapInFront(mode);
  const pointed = onMap || mode.viewPointer;
  const tilesetFile = useAtomValue(tilesetFileNameAtom);
  // An extended tileset's groups take twelve bits of the id, the game's eleven.
  const groupCount = tilesetFile ? peekTileset(tilesetFile)?.tileset.groups.length ?? 0 : 0;
  const tileId = pointed && scenario && cursor.x < scenario.width && cursor.y < scenario.height ? scenario.tiles[cursor.y * scenario.width + cursor.x] : null;

  return (
    <footer className="statusbar">
      {show.tile && (
        <span className="status-cell" title={t("Cursor tile")}>
          <span className="k">{t("Tile")}</span>
          <span className="v">{pointed ? `${cursor.x}, ${cursor.y}` : "—"}</span>
        </span>
      )}
      {show.pixel && (
        <span className="status-cell" title={t("Cursor position in map pixels")}>
          <span className="k">{t("Px")}</span>
          <span className="v">{pointed ? `${pixel.x}, ${pixel.y}` : "—"}</span>
        </span>
      )}
      {show.tileId && (
        <span className="status-cell" title={t("MTXM tile id under the cursor (group · slot)")}>
          <span className="k">{t("Id")}</span>
          <span className="v">{tileId === null ? "—" : `${hexTile(tileId)} · ${tileGroup(tileId, groupCount)}:${tileSubIndex(tileId)}`}</span>
        </span>
      )}
      {show.size && (
        <span className="status-cell" title={t("Map dimensions")}>
          <span className="k">{t("Map")}</span>
          <span className="v">{w} × {h}</span>
        </span>
      )}
      {show.tileset && (
        <span className="status-cell" title={t("Tileset")}>
          <span className="swatch" style={{ background: tileset.color }} />
          <span>{translate(tileset.name)}</span>
        </span>
      )}
      {show.layer && onMap && (
        <span className="status-cell" title={t("Active layer")}>
          <span className="k">{t("Layer")}</span>
          <span>{translate(LAYERS.find((l) => l.id === layer)?.label ?? "")}</span>
        </span>
      )}
      {show.zoom && (
        <span className="status-cell" title={t("Zoom")}>
          <span className="v">{Math.round(zoom * 100)}%</span>
        </span>
      )}
      {symmetry !== "none" && onMap && !mode.viewOnly && (
        <span className="status-cell" title={symmetryAvailable(symmetry, w, h) ? t("Symmetry is on: brushes, placing, moving and deleting are mirrored (Tools ▸ Symmetry…)") : t("This symmetry mode needs a square map, so nothing is mirrored")}>
          <span className="k">{t("Sym")}</span>
          <span className={`badge ${symmetryAvailable(symmetry, w, h) ? "teal" : "warn"}`}>{symmetryLabel(symmetry)}</span>
        </span>
      )}
      <span className="status-cell grow msg">{translate(status)}</span>
      {folderReads.map((r) => (
        <span key={`folder-${r.id}`} className="status-cell plugin-status" role="status">
          <span className="status-spinner" aria-hidden="true" />
          <span>
            {r.read === null
              ? t("Reading the folder {name} · {n, plural, one {# file} other {# files}} found", { name: r.name, n: r.found })
              : t("Reading the folder {name} · {done} of {n, plural, one {# file} other {# files}}", { name: r.name, done: r.read.toLocaleString(locale()), n: r.found })}
          </span>
        </span>
      ))}
      {pluginItems.map((item) => (
        <span
          key={item.key}
          className={`status-cell plugin-status${item.spec.warn ? " warn" : ""}${item.spec.onClick ? " clickable" : ""}`}
          title={item.spec.title ?? pluginText(item.plugin.id, item.plugin.name)}
          role={item.spec.onClick ? "button" : undefined}
          tabIndex={item.spec.onClick ? 0 : undefined}
          onClick={item.spec.onClick}
          onKeyDown={item.spec.onClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); item.spec.onClick?.(); } } : undefined}
        >
          {item.spec.busy ? <span className="status-spinner" aria-label={t("working")} /> : <PluginIconView icon={item.plugin.icon} size={11} />}
          <span>{item.spec.text}</span>
        </span>
      ))}
      {linked !== null && linked.id === frontId && (
        <span className="status-cell" title={t("This map is linked to scmjs on this computer. Its commands and AI tools change the map here, each as one undo step, and Save writes the file. Closing the map ends the link.")}>
          <span className="badge teal">{t("Linked")}</span>
        </span>
      )}
      {viewOnly && (
        <span className="status-cell" title={t("This map is open to view only. File ▸ Edit a Copy opens a copy you can change.")}>
          <span className="badge">{viewOnly.label ? t("{label} · view only", { label: viewOnly.label }) : t("View only")}</span>
        </span>
      )}
      {show.revision && (
        <span className="status-cell" title={t("Map revision")}>
          <span className="badge gold">{translate(VERSION_LABEL[version])}</span>
        </span>
      )}
    </footer>
  );
}
