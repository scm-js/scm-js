import { useEffect, useMemo, useRef, useState } from "react";
import { ContextMenu } from "radix-ui";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Grid3x3, LayoutGrid, Maximize2, Puzzle, Rows3, Search, Shuffle, X } from "lucide-react";
import {
  activeTerrainAtom, activeTileAtom, blendAnchorAtom, blendFollowAtom, brushSizeAtom, mapTilesetAtom, placementOptionsAtom,
  rectVariationAtom, symmetryAtom, terrainModeAtom, type TerrainMode,
} from "../../atoms/editorAtoms";
import { activeLayerAtom, clipSelectionAtom, pinBrushUnpinsAtom, tileBrowserAtom, viewFlagsAtom } from "../../atoms/editorAtoms";
import { doodadsRevisionAtom, pinnedTilesAtom, scenarioAtom, terrainRevisionAtom } from "../../atoms/documentAtoms";
import { countPins } from "../../editor/pins";
import { countSeams, shownSeams } from "../../editor/heal";
import type { Rect } from "../../editor/terrain";
import { pluginContextItemsAtom } from "../../atoms/pluginAtoms";
import { openDialogAtom } from "../../atoms/uiAtoms";
import { pluginContextRows } from "../../plugins/contextMenu";
import { TILESET_BY_ID, TILESETS } from "../../data/tilesets";
import { addedGroupsFrom } from "../../data/remasteredTiles";
import { gameDataSourceAtom } from "../../atoms/gameDataAtoms";
import { tileBlockAtom } from "../../atoms/tileBlockAtoms";
import { blockLabel } from "../../hooks/useTerrainTools";
import type { TileBlock } from "../../editor/modTerrain/tileSheet";
import { statusMessageAtom } from "../../atoms/uiAtoms";
import { useTileset } from "../../hooks/useTileset";
import { useIsomStatus } from "../../hooks/useIsom";
import { useRectTerrains, useTerrainTools } from "../../hooks/useTerrainTools";
import { variationsOf } from "../../formats/tileset/terrain";
import {
  heightLabel, hexTile, isLoosePair, isPairTerrain, pairTerrainId, terrainLabel, terrainTypes, tileGroupLabel, tileGroups, tileInfo,
  type GroupKind, type TileGroupInfo,
} from "../../formats/tileset/palette";
import { tileGroupOf } from "../../formats/tileset/decode";
import { blendSides, DEFAULT_BLEND_OPTIONS, inMap, SIDES, type BlendCandidate, type Side } from "../../editor/blend";
import { symmetryAvailable, symmetryLabel } from "../../editor/symmetry";
import { Button, Check, NumberInput, Tabs, Tip } from "../ui";
import { TileBrowser, TileGrid, TileSheet, TileThumb } from "./TileBrowser";
import { TilePieces } from "./TilePieces";
import { BorrowedTerrains } from "./BorrowedTerrains";
import { CopiedTerrains } from "./CopiedTerrains";
import { sameTileKey, uniqueTiles } from "../../editor/modTerrain/tileCopies";
import { useLearnedPieces } from "../../hooks/usePieces";
import { msg, t, translate } from "../../i18n";
import { countView } from "../../services/usage";

const BRUSH_SIZES = [1, 2, 3, 4, 5, 6, 7];

/**
 * What a palette shows when the tileset files are not there: the graphics are installed from
 * Help ▸ Game Data… (files, a folder, the desktop app's search, or an address), so the message
 * offers that dialog rather than naming an extraction script.
 */
export function NoTileset({ what, loading }: { what: string; loading: boolean }) {
  const open = useSetAtom(openDialogAtom);
  if (loading) return <div className="hint" style={{ padding: 12 }}>{t("Loading tileset…")}</div>;
  return (
    <div className="hint" style={{ padding: 12, display: "grid", gap: 8, justifyItems: "start" }}>
      <span>{t("No tileset graphics installed — {what}", { what })}</span>
      <Button size="sm" onClick={() => open("gameData")}>{t("Set up game data…")}</Button>
    </div>
  );
}

/**
 * One line about the active symmetry mode (Tools ▸ Symmetry…): the Isometric, Rect and
 * Tile brushes paint mirrored under it, the Blend brush does not.
 */
function SymmetryNote({ applies }: { applies: boolean }) {
  const mode = useAtomValue(symmetryAtom);
  const scenario = useAtomValue(scenarioAtom);
  if (mode === "none") return null;
  const ok = scenario ? symmetryAvailable(mode, scenario.width, scenario.height) : true;
  const text = !ok
    ? t("Symmetry \"{mode}\" needs a square map — strokes paint normally.", { mode: symmetryLabel(mode) })
    : applies
      ? t("Symmetry: {mode} — every stroke is mirrored.", { mode: symmetryLabel(mode) })
      : t("Symmetry ({mode}) does not apply to the Blend brush — it places from the tile you picked.", { mode: symmetryLabel(mode) });
  return <div className={`palette-footer sub ${ok && applies ? "" : "warn"}`} title={t("Tools ▸ Symmetry…")}><span>{text}</span></div>;
}

/** With a block on the Tile brush, symmetry has nothing to mirror: a block's pictures face one way. */
function BlockSymmetryNote() {
  const mode = useAtomValue(symmetryAtom);
  if (mode === "none") return null;
  return <div className="palette-footer sub warn" title={t("Tools ▸ Symmetry…")}><span>{t("Symmetry ({mode}) does not apply to a block — it is laid under the pointer only.", { mode: symmetryLabel(mode) })}</span></div>;
}

export function BrushSelect({ bare }: { bare?: boolean } = {}) {
  const [brush, setBrush] = useAtom(brushSizeAtom);
  return (
    <>
      {!bare && <span className="lbl">{t("Brush")}</span>}
      <select className="select" style={{ width: 64 }} value={brush} onChange={(e) => setBrush(Number(e.target.value))} aria-label={t("Brush size")}>
        {BRUSH_SIZES.map((n) => <option key={n} value={n}>{n}×{n}</option>)}
      </select>
    </>
  );
}

/** Parse "0x1A2B", "1a2b" (if prefixed) or plain decimal; anything else is null. */
function parseTileId(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  const n = /^0x[0-9a-f]+$/i.test(t) ? parseInt(t, 16) : /^\d+$/.test(t) ? parseInt(t, 10) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= 0xffff ? n : null;
}

/* ── Isometric: StarEdit's diamond brush ─────────────────── */

function IsomTab() {
  const info = TILESET_BY_ID[useAtomValue(mapTilesetAtom)];
  const { loaded } = useTileset();
  const [active, setActive] = useAtom(activeTerrainAtom);
  const status = useIsomStatus();
  const types = useMemo(() => terrainTypes(loaded?.tileset ?? null, info.terrain), [loaded, info]);
  const list = types.length > 0 ? types : info.terrain.map((t) => ({ ...t, group: -1, height: 0 as const, buildable: true }));
  const report = status.kind === "ready" ? status.report : null;
  const share = (n: number) => Math.round((100 * n) / Math.max(1, report?.rects ?? 1));
  // What a rebuild would recover, and what it would leave behind whatever anyone does.
  const stalePct = report ? share(report.mismatched - report.inherent) : 0;
  const inherentPct = report ? share(report.inherent) : 0;

  return (
    <>
      <div className="palette-toolbar">
        <BrushSelect />
        <span className="grow" />
        <span className="lbl">
          {status.kind === "missing" ? t("no ISOM") : report ? report.stale ? t("ISOM stale ({stalePct}%)", { stalePct }) : inherentPct > 0 ? t("ISOM ok ({inherentPct}% hand-laid)", { inherentPct }) : t("ISOM ok") : ""}
        </span>
      </div>
      <div className="palette-scroll">
        <div className="listbox terrain-list" style={{ border: "none", boxShadow: "none", borderRadius: 0, opacity: report ? 1 : 0.55 }}>
          {list.map((t) => (
            <div key={t.id} className={`item ${active === t.id ? "selected" : ""}`} onClick={() => setActive(t.id)}>
              <TileThumb loaded={loaded} id={t.group >= 0 ? t.group << 4 : 0} size={18} className="swatch" />
              <span>{translate(t.name)}</span>
              <span className="elev">{heightLabel(t.height)}</span>
            </div>
          ))}
        </div>
        <CopiedTerrains loaded={loaded} />
        <BorrowedTerrains loaded={loaded} />
        {status.kind === "loading" && <div className="hint" style={{ padding: "8px 10px" }}>{t("Loading tileset…")}</div>}
        {status.kind === "no-tileset" && (
          <NoTileset loading={false} what={t("the Isometric brush needs them to know which tiles make up each terrain.")} />
        )}
        {status.kind === "missing" && (
          <div className="hint" style={{ padding: "8px 10px", display: "grid", gap: 8 }}>
            <span>
              {t("This map has no")}{" "}<strong>ISOM</strong> {" "}{t("section, so the isometric brush is off. StarCraft never reads ISOM, which is the editor's own record of the diamond lattice, but the brush cannot work without one.")}
            </span>
            <span>
              {t("The Repair plugin can rebuild it from the tiles (Tools ▸ Repair Map…). The result is exact for terrain laid with the isometric brush, and a best guess under doodads and for hand-placed tiles.")}
            </span>
          </div>
        )}
        {report?.stale && (
          <div className="hint" style={{ padding: "8px 10px", display: "grid", gap: 8 }}>
            <span>
              {t("The isometric data (ISOM) does not match the tiles on about {stalePct}% of the map, where terrain was edited with the Rect or Tile brush or with another tool. Isometric strokes near those areas will not join up until it is rebuilt (Tools ▸ Repair Map…, from the Repair plugin).", { stalePct })}
            </span>
            {inherentPct > 0 && (
              <span>
                {t("Even after a rebuild, about {inherentPct}% of the map is terrain that no diamond lattice describes. No tool can bring that part back in step.", { inherentPct })}
              </span>
            )}
          </div>
        )}
        {report && !report.stale && inherentPct > 0 && (
          <div className="hint" style={{ padding: "8px 10px", display: "grid", gap: 8 }}>
            <span>
              {t("About {inherentPct}% of the map is terrain no diamond lattice describes — hand-placed tiles, blends, or ground another editor laid. Isometric strokes there will not join up, and rebuilding the lattice will not change that. The Rect, Tile and Blend brushes work as usual.", { inherentPct })}
            </span>
          </div>
        )}
      </div>
      <div className="palette-footer"><span>{t("{length} terrain types", { length: list.length })}</span><span>{info.name}</span></div>
      <SymmetryNote applies />
    </>
  );
}

/* ── Rect: flat terrain in left/right pairs ─────────────── */

function RectTab() {
  const { loaded, error } = useTileset();
  const [active, setActive] = useAtom(activeTerrainAtom);
  const [variation, setVariation] = useAtom(rectVariationAtom);
  const types = useRectTerrains(useTerrainTools());
  const current = types.find((t) => t.id === active) ?? types[0] ?? null;
  const pairs = types.filter((t) => isPairTerrain(t.id)).length;
  const variations = useMemo(() => (loaded && current ? variationsOf(loaded.tileset, current.group) : { common: [], rare: [] }), [loaded, current]);
  const slots = [...variations.common, ...variations.rare];
  const chosen = variation >= 0 && slots.includes(variation) ? variation : -1;

  return (
    <>
      <div className="palette-toolbar">
        <BrushSelect />
        <span className="grow" />
        <span className="lbl">{current ? `${current.buildable ? t("Buildable") : t("Unbuildable")} · ${heightLabel(current.height)}` : ""}</span>
      </div>
      {current && loaded && (
        <div className="variation-strip" role="radiogroup" aria-label={t("Variation")}>
          <Tip label={t("Random variation (StarEdit's mix)")}>
            <button className={`variation ${chosen < 0 ? "is-active" : ""}`} onClick={() => setVariation(-1)} aria-label={t("Random variation")}>
              <Shuffle size={13} />
            </button>
          </Tip>
          {slots.map((slot) => (
            <button key={slot} className={`variation ${chosen === slot ? "is-active" : ""} ${variations.rare.includes(slot) ? "rare" : ""}`} onClick={() => setVariation(slot)} title={variations.rare.includes(slot) ? t("Variation {slot} (rare)", { slot }) : t("Variation {slot}", { slot })}>
              <TileThumb loaded={loaded} id={(current.group << 4) | slot} size={22} />
            </button>
          ))}
        </div>
      )}
      <div className="palette-scroll">
        {types.length === 0 && (
          <NoTileset loading={!error} what={t("the Rect brush needs them to know which tiles make up each terrain.")} />
        )}
        <div className="listbox terrain-list" style={{ border: "none", boxShadow: "none", borderRadius: 0 }}>
          {types.map((t) => (
            <div key={t.id} className={`item ${current?.id === t.id ? "selected" : ""}`} onClick={() => { setActive(t.id); setVariation(-1); }}>
              <TileThumb loaded={loaded} id={t.group << 4} size={18} className="swatch" />
              <span>{terrainLabel(t)}</span>
              <span className="elev">{heightLabel(t.height)}{t.buildable ? "" : " · ✕"}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="palette-footer">
        <span>{current ? t("{name} · groups {group}/{v}", { name: terrainLabel(current), group: current.group, v: current.group + 1 }) : "—"}</span>
        <span>{chosen < 0 ? t("random variation") : t("variation {chosen}", { chosen })}</span>
      </div>
      {pairs > 0 && (
        <div className="palette-footer sub" title={t("Ground this tileset holds without an isometric entry: the game's own ground under other flags, and pairs this map lays as ground. The Rect brush, its fills and Replace Terrain lay it; the Isometric brush has no table for it.")}>
          <span>{t("{pairs, plural, one {# terrain} other {# terrains}} past the game's — Rect and Replace Terrain only", { pairs })}</span>
        </div>
      )}
      <SymmetryNote applies />
    </>
  );
}

/* ── Tile: any single megatile, browsed or typed ────────── */

const KIND_FILTERS: { value: GroupKind | "all"; label: string }[] = [
  { value: "all", label: msg("All groups") },
  { value: "terrain", label: msg("Flat terrain") },
  { value: "edge", label: msg("Cliffs & edges") },
  { value: "doodad", label: msg("Doodad tiles") },
  { value: "other", label: msg("Unlisted") },
];

/**
 * Search over the group list: `0x1234` homes in on that tile's group, a bare number
 * matches a group or CV5 index, anything else is a substring of the group label
 * ("dirt", "edge set 12", "doodad").
 */
/** A group as the panel shows it: `label` in the user's language, `english` the name the search also matches. */
type ShownGroup = TileGroupInfo & { english: string };

function searchGroups(groups: ShownGroup[], query: string): ShownGroup[] {
  const q = query.trim().toLowerCase();
  if (q === "") return groups;
  if (/^0x[0-9a-f]+$/.test(q)) {
    const id = parseTileId(q);
    return id === null ? [] : groups.filter((g) => g.group === id >> 4);
  }
  if (/^\d+$/.test(q)) {
    const n = Number(q);
    return groups.filter((g) => g.group === n || g.index === n || g.label.toLowerCase().includes(q) || g.english.toLowerCase().includes(q));
  }
  return groups.filter((g) => g.label.toLowerCase().includes(q) || g.english.toLowerCase().includes(q));
}

function SelectedTileFooter({ id, block }: { id: number; block: TileBlock | null }) {
  const info = TILESET_BY_ID[useAtomValue(mapTilesetAtom)];
  const { loaded } = useTileset();
  const ti = loaded ? tileInfo(loaded.tileset, info.terrain, id) : null;
  if (block) {
    return (
      <div className="palette-footer">
        <span>{t("Block of {cols}×{rows} tiles", { cols: block.cols, rows: block.rows })}</span>
        <span className="mono">{block.origin ? t("from g{group} s{slot}", { group: block.origin.group, slot: block.origin.slot }) : ""}</span>
      </div>
    );
  }
  return (
    <div className="palette-footer">
      <span className="mono">{id} · {hexTile(id)}</span>
      <span>{ti && loaded ? t("{label} · g{group} s{slot}", { label: tileGroupLabel(loaded.tileset, info.terrain, ti.group), group: ti.group, slot: ti.slot }) : t("group {group} · slot {slot}", { group: id >> 4, slot: id & 15 })}</span>
    </div>
  );
}

/** Grouped rows (label per CV5 group), one dense wall of tiles, or the sheet (a group a row, rows touching). */
type TileView = "groups" | "grid" | "sheet" | "pieces";
/** The Tile tab's group filter: a kind of group, or the groups the data set adds to the game's. */
type TileFilter = GroupKind | "all" | "added";

function TileTab() {
  const info = TILESET_BY_ID[useAtomValue(mapTilesetAtom)];
  const { loaded, error } = useTileset();
  const [active, setActive] = useAtom(activeTileAtom);
  const [block, setBlock] = useAtom(tileBlockAtom);
  // The learned pieces are read while the tab is open, so an Alt+click on the map can pick one.
  useLearnedPieces(loaded?.tileset ?? null);
  const setStatus = useSetAtom(statusMessageAtom);
  // Kept in an atom: the tab unmounts when another Terrain tab is shown, and comes back as it was left.
  const [browser, setBrowser] = useAtom(tileBrowserAtom);
  const filter = browser.filter as TileFilter, { query, view, large } = browser;
  const setFilter = (f: TileFilter) => setBrowser((b) => ({ ...b, filter: f }));
  const setQuery = (q: string) => setBrowser((b) => ({ ...b, query: q }));
  const setView = (v: TileView) => setBrowser((b) => ({ ...b, view: v }));
  const setLarge = (on: boolean) => setBrowser((b) => ({ ...b, large: on }));
  const [text, setText] = useState<string | null>(null);
  const setName = useAtomValue(gameDataSourceAtom)?.profile.name ?? "";

  const all = useMemo((): ShownGroup[] => (loaded ? tileGroups(loaded.tileset, info.terrain).map((g) => ({ ...g, english: g.label, label: tileGroupLabel(loaded.tileset, info.terrain, g.group, true) })) : []), [loaded, info]);
  // The groups past the game's table, when the data set's tileset has any: a mod's own ground and pictures.
  const addedFrom = loaded ? addedGroupsFrom(TILESETS.indexOf(info), loaded.tileset.groups.length) : null;
  const kind = filter === "added" && addedFrom === null ? "all" : filter;
  const groups = useMemo(
    () => searchGroups(kind === "all" ? all : kind === "added" ? all.filter((g) => g.group >= (addedFrom ?? Infinity)) : all.filter((g) => g.kind === kind), query),
    [all, kind, query, addedFrom],
  );
  const listed = useMemo(() => groups.map((g) => g.group), [groups]);
  // The Pieces view goes by each piece's first group: every piece while nothing narrows the list.
  const listedSet = useMemo(() => (kind === "all" && query.trim() === "" ? null : new Set(listed)), [kind, query, listed]);
  const [pieceCount, setPieceCount] = useState(0);
  /** One tile picked here: the block, if any, goes. */
  const pickTile = (id: number) => { setBlock(null); setActive(id); };
  const pickBlock = (b: TileBlock) => {
    setBlock(b);
    setStatus(t("{label} — click the map to lay the block, drag to repeat it", { label: blockLabel(b) }));
  };
  // The Grid view lists a picture with its flags once (a mod repeats the game's tiles and its own), the lowest id
  // kept; with "Added by", a tile the game's part already has is left out. Worked out only for that view.
  const tiles = useMemo(() => {
    if (view !== "grid" || !loaded) return [];
    const ids = groups.flatMap((g) => g.slots.map((s) => (g.group << 4) | s));
    const game = kind === "added" && addedFrom !== null
      ? new Set(all.filter((g) => g.group < addedFrom).flatMap((g) => g.slots.map((s) => sameTileKey(loaded.tileset, (g.group << 4) | s))))
      : undefined;
    return uniqueTiles(loaded.tileset, ids, game);
  }, [view, loaded, groups, kind, addedFrom, all]);
  const ti = loaded ? tileInfo(loaded.tileset, info.terrain, active) : null;

  const commitText = () => {
    if (text === null) return;
    const id = parseTileId(text);
    if (id !== null) pickTile(id);
    setText(null);
  };

  return (
    <>
      <div className="palette-toolbar">
        <span className="lbl">{t("Tile #")}</span>
        <input
          className="input mono"
          style={{ width: 72 }}
          value={text ?? String(active)}
          onChange={(e) => setText(e.target.value)}
          onBlur={commitText}
          onKeyDown={(e) => { if (e.key === "Enter") commitText(); if (e.key === "Escape") setText(null); }}
          aria-label={t("Tile id (decimal or 0x hex)")}
        />
        <span className="mono dim" style={{ fontSize: 11 }}>{hexTile(active)}</span>
      </div>
      <div className="tile-info">
        <TileThumb loaded={loaded} id={active} size={64} className="preview" />
        <div className="props" style={{ gridTemplateColumns: "56px minmax(0, 1fr)" }}>
          <span className="k">{t("Group")}</span><span><NumberInput value={active >> 4} onChange={(g) => pickTile((g << 4) | (active & 15))} min={0} max={4095} width={84} /></span>
          <span className="k">{t("Slot")}</span><span><NumberInput value={active & 15} onChange={(s) => pickTile((active & ~15) | s)} min={0} max={15} width={84} /></span>
          <span className="k">{t("Brush")}</span>
          <span>
            {block
              ? <span className="row" style={{ gap: "4px 6px", flexWrap: "wrap" }}><span className="mono">{block.cols}×{block.rows}</span><Button size="sm" onClick={() => setBlock(null)} title={t("Lay one tile again, at the brush size")}>{t("Single tile")}</Button></span>
              : <BrushSelect bare />}
          </span>
          <span className="k">{t("MegaTile")}</span><span className="mono">{ti ? (ti.megatile >= 0 ? ti.megatile : "none") : "—"}</span>
          <span className="k">{t("Ground")}</span><span>{ti ? `${heightLabel(ti.height)} · ${ti.buildable ? t("buildable") : t("unbuildable")}` : "—"}</span>
          <span className="k">{t("Walkable")}</span><span>{ti ? `${ti.walkable} / 16` : "—"}</span>
        </div>
      </div>
      <div className="palette-toolbar">
        <div className="search">
          <Search size={12} />
          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setQuery(""); }}
            placeholder={t("Search groups…")}
            aria-label={t("Search tile groups")}
          />
          {query !== "" && <button className="clear" onClick={() => setQuery("")} aria-label={t("Clear search")}><X size={11} /></button>}
        </div>
        <select className="select tile-filter" value={kind} onChange={(e) => setFilter(e.target.value as TileFilter)} aria-label={t("Group filter")}>
          {KIND_FILTERS.map((f) => <option key={f.value} value={f.value}>{translate(f.label)}</option>)}
          {addedFrom !== null && <option value="added">{setName ? t("Added by {name}", { name: setName }) : t("Added tiles")}</option>}
        </select>
        <span className="row tile-views">
        <Tip label={t("Grouped rows")}>
          <Button icon size="sm" active={view === "groups"} onClick={() => setView("groups")} aria-label={t("Grouped rows")}><Rows3 size={13} /></Button>
        </Tip>
        <Tip label={t("All tiles in one grid")}>
          <Button icon size="sm" active={view === "grid"} onClick={() => setView("grid")} aria-label={t("All tiles in one grid")}><LayoutGrid size={13} /></Button>
        </Tip>
        <Tip label={t("Sheet: a group a row, rows touching — drag to pick a block")}>
          <Button icon size="sm" active={view === "sheet"} onClick={() => setView("sheet")} aria-label={t("Sheet")}><Grid3x3 size={13} /></Button>
        </Tip>
        <Tip label={t("Pieces: the parts of the sheet maps lay whole")}>
          <Button icon size="sm" active={view === "pieces"} onClick={() => setView("pieces")} aria-label={t("Pieces")}><Puzzle size={13} /></Button>
        </Tip>
        {view === "sheet" && (
          <Tip label={large ? t("Fit the tiles to the panel") : t("Tiles at full size (scrolls sideways)")}>
            <Button icon size="sm" active={large} onClick={() => setLarge(!large)} aria-label={t("Tiles at full size")}><Maximize2 size={13} /></Button>
          </Tip>
        )}
        </span>
      </div>
      {loaded ? (
        view === "grid"
          ? <TileGrid loaded={loaded} tiles={tiles} selected={active} onSelect={pickTile} />
          : view === "pieces"
            ? <TilePieces loaded={loaded} listed={listedSet} query={query} addedFrom={kind === "added" ? addedFrom : null} block={block} onBlock={pickBlock} onCount={setPieceCount} />
          : view === "sheet"
            ? <TileSheet loaded={loaded} groups={listed} selected={active} block={block} large={large} onSelect={pickTile} onBlock={pickBlock} />
            : <TileBrowser loaded={loaded} groups={groups} selected={active} onSelect={pickTile} />
      ) : (
        <div className="palette-scroll">
          <NoTileset loading={!error} what={t("nothing to browse. Ids still paint; the map shows flat colour until they are installed.")} />
        </div>
      )}
      <SelectedTileFooter id={active} block={block} />
      {loaded && (
        <div className="palette-footer sub">
          <span>{view === "grid" ? t("{length} tiles", { length: tiles.length }) : view === "pieces" ? t("{n, plural, one {# piece} other {# pieces}}", { n: pieceCount }) : t("{length} / {length2} groups", { length: groups.length, length2: all.length })}</span>
          <span>{view === "sheet" ? t("Drag picks a block · Alt+click map picks") : view === "pieces" ? t("Click picks a piece · Alt+click map picks") : t("Alt+click map picks")}</span>
        </div>
      )}
      {block ? <BlockSymmetryNote /> : <SymmetryNote applies />}
    </>
  );
}

/* ── Blend: tiles whose edges continue the one you picked ── */

const SIDE_LABEL: Record<Side, string> = { left: msg("Left"), top: msg("Top"), right: msg("Right"), bottom: msg("Bottom") };

/** One side's matches as a wrapping strip of thumbnails, best seam first. */
function BlendSide({ side, list, loaded, onPick }: { side: Side; list: BlendCandidate[]; loaded: NonNullable<ReturnType<typeof useTileset>["loaded"]>; onPick: (side: Side, id: number) => void }) {
  return (
    <section className="blend-side">
      <header>
        <span>{SIDE_LABEL[side]}</span>
        <span className="dim">{list.length === 0 ? t("no match") : t("{length, plural, one {# match} other {# matches}}", { length: list.length })}</span>
      </header>
      {list.length > 0 && (
        <div className="blend-grid">
          {list.map((c) => (
            <button
              key={c.id}
              className={`blend-tile ${c.distance < 2 ? "exact" : ""}`}
              onClick={() => onPick(side, c.id)}
              title={t("{tile} · group {group} slot {slot} · Δ {distance} — place {side} of the anchor", { tile: hexTile(c.id), group: c.id >> 4, slot: c.id & 15, distance: c.distance.toFixed(1), side: translate(SIDE_LABEL[side]).toLowerCase() })}
            >
              <TileThumb loaded={loaded} id={c.id} size={28} />
              <span className="d mono">{c.distance < 9.95 ? c.distance.toFixed(1) : Math.round(c.distance)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * How many seams the overlay draws over the whole map or the marked area, counted again a
 * moment after the ground stops changing (a stroke bumps the revision on every step).
 */
function useSeamCount(area: Rect | null): number | null {
  const scenario = useAtomValue(scenarioAtom);
  const { loaded } = useTileset();
  const terrainRevision = useAtomValue(terrainRevisionAtom);
  const doodadsRevision = useAtomValue(doodadsRevisionAtom);
  const [count, setCount] = useState<number | null>(null);
  const counted = useRef(false);
  useEffect(() => {
    if (!scenario || !loaded) {
      setCount(null);
      counted.current = false;
      return;
    }
    const timer = setTimeout(() => {
      counted.current = true;
      if (!area) {
        setCount(countSeams(scenario, loaded.tileset));
        return;
      }
      const cells: number[] = [];
      for (let y = Math.max(0, area.y0); y < Math.min(scenario.height, area.y1); y++) for (let x = Math.max(0, area.x0); x < Math.min(scenario.width, area.x1); x++) cells.push(y * scenario.width + x);
      setCount(shownSeams(scenario, loaded.tileset, cells));
    }, counted.current ? 200 : 0);
    return () => clearTimeout(timer);
  }, [scenario, loaded, area, terrainRevision, doodadsRevision]);
  return count;
}

/**
 * The Heal brush's tab: nothing to pick, so it says what a seam is and what the brush
 * does, counts the seams, and offers the same over the marked area or the whole map. The
 * map shows the seams while the tab is open (MapViewport), as the Pin tab shows the pins.
 */
function HealTab() {
  const scenario = useAtomValue(scenarioAtom);
  const { loaded } = useTileset();
  const markedArea = useAtomValue(clipSelectionAtom);
  const [flags, setFlags] = useAtom(viewFlagsAtom);
  const tools = useTerrainTools();
  const seams = useSeamCount(markedArea);
  return (
    <div className="hint" style={{ padding: "10px 12px", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, justifyItems: "start" }}>
      <div>{t("A seam is a line where two tiles' pictures do not meet, often around hand-placed tiles, stretched ramps and pasted blocks. The pink lines on the map mark them.")}</div>
      <div>{t("Drag over a seam and Heal swaps in a look-alike tile that lines up better. It only uses tiles that play exactly the same (walking, building, height and sight), so the map plays as before. The Tile and Blend brushes are for the seams it leaves.")}</div>
      {seams !== null && (
        <div>
          {markedArea
            ? t("{n, plural, =0 {No seams} one {# seam} other {# seams}} in the area marked on the Cut / Copy / Paste layer.", { n: seams })
            : t("{n, plural, =0 {No seams} one {# seam} other {# seams}} on this map.", { n: seams })}
        </div>
      )}
      <Check label={t("Always show (View ▸ Seam Overlay)")} checked={flags.seams} onChange={(e) => { countView("seams", e.target.checked, "palette"); setFlags({ ...flags, seams: e.target.checked }); }} />
      <Button size="sm" disabled={!scenario || !loaded || seams === 0} onClick={() => tools.heal(markedArea ?? undefined)}>
        {markedArea ? t("Heal the Marked Area") : t("Heal the Whole Map")}
      </Button>
    </div>
  );
}

function PinTab() {
  const scenario = useAtomValue(scenarioAtom);
  const { loaded } = useTileset();
  const markedArea = useAtomValue(clipSelectionAtom);
  const [flags, setFlags] = useAtom(viewFlagsAtom);
  const [unpins, setUnpins] = useAtom(pinBrushUnpinsAtom);
  const pinned = useAtomValue(pinnedTilesAtom);
  const count = useMemo(() => countPins(pinned), [pinned]);
  const tools = useTerrainTools();
  const area = markedArea ?? undefined;
  return (
    <div className="hint" style={{ padding: "10px 12px", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, justifyItems: "start" }}>
      <div>{t("Drag over tiles to pin them. The Isometric, Rect and Heal brushes, the fills and Replace Terrain leave a pinned tile as it is, so a stroke beside a ramp you laid by hand does not undo it. The Tile brush, Blend, a paste and a doodad still write where you point them. Pins are saved with the map.")}</div>
      <div className="row" style={{ gap: 12 }}>
        <Check radio label={t("Pin")} checked={!unpins} onChange={() => setUnpins(false)} />
        <Check radio label={t("Unpin")} checked={unpins} onChange={() => setUnpins(true)} />
      </div>
      <div>{count === 0 ? t("No tile is pinned.") : t("{n, plural, one {# tile is} other {# tiles are}} pinned.", { n: count })}</div>
      <Check label={t("Always show (View ▸ Pinned Tiles)")} checked={flags.pins} onChange={(e) => { countView("pins", e.target.checked, "palette"); setFlags({ ...flags, pins: e.target.checked }); }} />
      <Button size="sm" disabled={!scenario || !loaded} title={t("Pin every tile the map's isometric data does not account for: doodads placed as terrain, stretched ramps, blends set tile by tile, ground from another editor.")} onClick={() => tools.pinArea("handLaid", true, area)}>
        {markedArea ? t("Pin Hand-Laid Tiles in the Marked Area") : t("Pin All Hand-Laid Tiles")}
      </Button>
      <Button size="sm" disabled={!scenario || !markedArea} onClick={() => tools.pinArea("all", true, area)}>{t("Pin the Marked Area")}</Button>
      <Button size="sm" disabled={!scenario || count === 0} onClick={() => tools.pinArea("all", false, area)}>{markedArea ? t("Unpin the Marked Area") : t("Unpin Everything")}</Button>
    </div>
  );
}

function BlendTab() {
  const info = TILESET_BY_ID[useAtomValue(mapTilesetAtom)];
  const { loaded, error } = useTileset();
  const scenario = useAtomValue(scenarioAtom);
  useAtomValue(terrainRevisionAtom); // the anchor's tile changes under undo and other brushes
  const [anchor, setAnchor] = useAtom(blendAnchorAtom);
  const [follow, setFollow] = useAtom(blendFollowAtom);
  const [tolerance, setTolerance] = useState(DEFAULT_BLEND_OPTIONS.maxDistance);
  const [kind, setKind] = useState<GroupKind | "all">("all");
  const tools = useTerrainTools();

  const at = scenario && anchor && inMap(scenario, anchor) ? anchor : null;
  const anchorId = scenario && at ? scenario.tiles[at.y * scenario.width + at.x] : null;
  const ti = loaded && anchorId !== null ? tileInfo(loaded.tileset, info.terrain, anchorId) : null;
  const kindOf = useMemo(() => (loaded ? new Map(tileGroups(loaded.tileset, info.terrain).map((g) => [g.group, g.kind])) : null), [loaded, info]);
  const sides = useMemo(() => {
    if (!loaded || anchorId === null) return null;
    const include = kind === "all" || !kindOf ? undefined : (id: number) => kindOf.get(id >> 4) === kind;
    return blendSides(loaded.tileset, anchorId, { ...DEFAULT_BLEND_OPTIONS, maxDistance: tolerance, include });
  }, [loaded, anchorId, tolerance, kind, kindOf]);
  const total = sides ? SIDES.reduce((n, s) => n + sides[s].length, 0) : 0;

  return (
    <>
      <div className="palette-toolbar">
        <span className="lbl">{t("Tolerance")}</span>
        <Tip label={t("Largest edge difference still listed (0 = pixel-identical seams only)")}>
          <span><NumberInput value={tolerance} onChange={setTolerance} min={0} max={128} width={64} /></span>
        </Tip>
        <Check label={t("Follow")} title={t("After placing a match, move the anchor onto it so the next pick continues the seam")} checked={follow} onChange={(e) => setFollow(e.target.checked)} />
        <select className="select grow" value={kind} onChange={(e) => setKind(e.target.value as GroupKind | "all")} aria-label={t("Match filter")}>
          {KIND_FILTERS.map((f) => <option key={f.value} value={f.value}>{translate(f.label)}</option>)}
        </select>
      </div>
      <div className="tile-info blend-anchor">
        <TileThumb loaded={loaded} id={anchorId ?? 0} size={64} className="preview" style={{ opacity: anchorId === null ? 0.3 : 1 }} />
        <div className="props" style={{ gridTemplateColumns: "56px 1fr" }}>
          <span className="k">{t("Anchor")}</span>
          <span>{at && anchorId !== null ? <span className="mono">{hexTile(anchorId)} <span className="dim">{t("at {x}, {y}", { x: at.x, y: at.y })}</span></span> : <span className="dim">{t("click a tile on the map")}</span>}</span>
          <span className="k">{t("Group")}</span><span>{ti && loaded ? t("{label} · g{group} s{slot}", { label: tileGroupLabel(loaded.tileset, info.terrain, ti.group), group: ti.group, slot: ti.slot }) : "—"}</span>
          <span className="k">{t("Ground")}</span><span>{ti ? `${heightLabel(ti.height)} · ${ti.buildable ? t("buildable") : t("unbuildable")}` : "—"}</span>
          <span className="k" />
          <span>{at && <Button size="sm" onClick={() => setAnchor(null)}>{t("Clear")}</Button>}</span>
        </div>
      </div>
      <div className="palette-scroll">
        {!loaded && (
          <NoTileset loading={!error} what={t("the Blend brush compares tile pixels, so it needs them.")} />
        )}
        {loaded && !sides && (
          <div className="hint" style={{ padding: 12, display: "grid", gap: 8 }}>
            <span>{t("Click a tile on the map to blend from it. Each side then lists the tiles whose facing edge continues that tile's pixels — the joins the cliff sets never had.")}</span>
            <span>{t("Clicking a match places it next to the anchor on that side; with")}{" "}<strong>{t("Follow")}</strong> {" "}{t("on, the anchor moves onto it so you can walk a seam one tile at a time.")}</span>
          </div>
        )}
        {loaded && sides && SIDES.map((s) => <BlendSide key={s} side={s} list={sides[s]} loaded={loaded} onPick={tools.blendAt} />)}
      </div>
      <div className="palette-footer">
        <span>{sides ? t("{total} matches ≤ Δ{tolerance}", { total, tolerance }) : "—"}</span>
        <span>{t("Δ = mean edge colour difference")}</span>
      </div>
      <SymmetryNote applies={false} />
    </>
  );
}

/* ── Panel ──────────────────────────────────────────────── */

export default function TerrainPalette() {
  const [mode, setMode] = useAtom(terrainModeAtom);
  const [placement, setPlacement] = useAtom(placementOptionsAtom);
  const scenario = useAtomValue(scenarioAtom);
  const activeTerrain = useAtomValue(activeTerrainAtom);
  const layer = useAtomValue(activeLayerAtom);
  const markedArea = useAtomValue(clipSelectionAtom);
  const pluginItems = useAtomValue(pluginContextItemsAtom);
  const tools = useTerrainTools();
  const activeTile = useAtomValue(activeTileAtom);
  const tileBlock = useAtomValue(tileBlockAtom);
  const setActiveTerrain = useSetAtom(activeTerrainAtom);
  // The Tile brush's tile as ground for the Rect brush: one of the listed terrains, or any untyped pair of the tileset.
  const tilePair = tools.loaded ? tileGroupOf(activeTile, tools.loaded.tileset.groups.length) & ~1 : -1;
  const tileTerrain = tools.loaded && tilePair >= 0
    ? tools.types.find((t) => t.group === tilePair)?.id ?? (isLoosePair(tools.loaded.tileset, tilePair) ? pairTerrainId(tilePair) : null)
    : null;

  // The palette's own menu, then whatever plugins registered for the "terrainPalette" surface.
  const rows: { label: string; disabled?: boolean; onSelect?: () => void; sep?: boolean }[] = [
    { label: mode === "tile" ? (tileBlock ? t("Fill Map with This Block") : t("Fill Map with This Tile")) : t("Fill Map with This Terrain"), disabled: !scenario || mode === "blend" || mode === "heal" || mode === "pin", onSelect: tools.fillMap },
  ];
  if (mode === "tile") {
    rows.push({
      label: t("Paint This Tile's Pair with the Rect Brush"),
      disabled: tileTerrain === null,
      onSelect: () => { if (tileTerrain !== null) { setActiveTerrain(tileTerrain); setMode("rect"); } },
    });
  }
  const pluginRows = pluginContextRows(pluginItems, "terrainPalette", { surface: "terrainPalette", tile: null, point: null, layer, terrainMode: mode, terrain: activeTerrain, markedArea });
  if (pluginRows.length > 0) rows.push({ label: "", sep: true }, ...pluginRows);

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <div className="terrain-palette" style={{ display: "contents" }}>
      <div className="placement-options" title={t("What a terrain edit does to the units on it")}>
        <Check
          label={t("Remove stranded units")}
          title={t("When the new terrain leaves a ground unit where it cannot walk, delete the unit as part of the same edit (the game would remove it at the start anyway). Buildings stay, because the game creates them on any ground.")}
          checked={placement.removeStranded}
          onChange={(e) => setPlacement({ ...placement, removeStranded: e.target.checked })}
        />
      </div>
      <Tabs
        compact
        value={mode}
        onValueChange={(v) => setMode(v as TerrainMode)}
        tabs={[
          { value: "isom", label: t("Isometric"), content: <IsomTab /> },
          { value: "rect", label: t("Rect"), content: <RectTab /> },
          { value: "tile", label: t("Tile"), content: <TileTab /> },
          { value: "blend", label: t("Blend"), content: <BlendTab /> },
          { value: "heal", label: t("Heal"), content: <HealTab /> },
          { value: "pin", label: t("Pin"), content: <PinTab /> },
        ]}
      />
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="menu-content">
          {rows.map((it, i) =>
            it.sep ? (
              <ContextMenu.Separator key={i} className="menu-separator" />
            ) : (
              <ContextMenu.Item key={i} className="menu-item" disabled={it.disabled} onSelect={it.onSelect}>
                {it.label}
              </ContextMenu.Item>
            ),
          )}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
