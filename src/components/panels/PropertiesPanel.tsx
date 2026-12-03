import { tileBlockAtom } from "../../atoms/tileBlockAtoms";
import { providedTypesAtom } from "../../atoms/pieceAtoms";
import { declaredTerrains } from "../../editor/modTerrain/pieceList";
import { useState } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Crosshair, MousePointer2, SquareDashed, Trash2 } from "lucide-react";
import {
  activeDoodadAtom, activeLayerAtom, activeSpriteAtom, activeSpriteKindAtom, activeTerrainAtom, activeTileAtom, activeUnitAtom, activeUnitSpriteAtom,
  brushSizeAtom, clipboardAtom, clipPartsAtom, clipPasteModeAtom, clipPastingAtom, clipSelectionAtom, cursorTileAtom, doodadPlacementAtom,
  doodadPlacingAtom, fogModeAtom, fogPlayersAtom,
  fogViewPlayerAtom, locationSnapAtom, mapTilesetAtom,
  rectVariationAtom, selectedDoodadsAtom, selectedLocationsAtom, selectedSpritesAtom, selectedUnitsAtom, spritePlaceOptionsAtom, spritePlacingAtom, terrainModeAtom,
  unitOwnerAtom, unitPlacingAtom,
} from "../../atoms/editorAtoms";
import { doodadsRevisionAtom, locationsRevisionAtom, scenarioAtom, terrainRevisionAtom, unitsRevisionAtom } from "../../atoms/documentAtoms";
import { CLIP_PARTS, clipSummary, type ClipPart } from "../../editor/clipboard";

/** The clip parts as the Properties panel names them in a sentence, lower case. */
const CLIP_PART_NAMES: Record<ClipPart, string> = { terrain: msg("terrain"), doodads: msg("doodads"), units: msg("units"), sprites: msg("sprites"), locations: msg("locations"), fog: msg("fog of war") };
import { tilesetIndex } from "../../formats/chk/scenario";
import { boundsOf, isAnywhereIntact, isInverted, locationName } from "../../editor/locations";
import { useLocationTools } from "../../hooks/useLocationTools";
import { ANYWHERE_INDEX, ELEVATIONS, isLocationUsed } from "../../formats/chk/sections/objects";
import { openDialogAtom } from "../../atoms/uiAtoms";
import { displayColorHex, PLAYER_COLORS, playerColorIndex } from "../../data/players";
import { FOG_PLAYERS, fogCount, fogPlayersAt, playerBit } from "../../editor/fog";
import { fogPlayersLabel } from "../../hooks/useFogTools";
import { terrainName, TILESET_BY_ID } from "../../data/tilesets";
import { isBorrowedTerrain } from "../../editor/modTerrain/borrow";
import { isCopiedTerrain } from "../../editor/modTerrain/terrainCopyLattice";
import { copyHostsAtom } from "../../atoms/copyAtoms";
import { copyHostKey } from "../../services/terrainCopies";
import { borrowedIdLabel } from "../../hooks/useTerrainTools";
import { unitLabel } from "../../data/units";
import { useTileset } from "../../hooks/useTileset";
import { useUnitTools } from "../../hooks/useUnitTools";
import { useDoodadTools } from "../../hooks/useDoodadTools";
import { doodadLabel } from "../../formats/tileset/doodads";
import { useSpriteTools } from "../../hooks/useSpriteTools";
import { spriteName } from "../../data/sprites";
import { spriteKind } from "../../editor/sprites";
import { SpriteFlag } from "../../formats/chk/sections/objects";
import { doodadOrigin } from "../../formats/tileset/doodads";
import { DoodadThumb } from "./DoodadThumb";
import { heightLabel, hexTile, isPairTerrain, pairTerrain, terrainLabel, terrainOf, tileGroupLabel, tileInfo } from "../../formats/tileset/palette";
import { UnitUsed } from "../../editor/units";
import type { UnitRecord } from "../../formats/chk/sections/objects";
import { Button, Check, NumberInput } from "../ui";
import { TileThumb } from "./TileBrowser";
import { SpritePreview, UnitPreview } from "./UnitPreview";
import { msg, t, translate } from "../../i18n";

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <>
      <span className="k">{k}</span>
      <span>{children}</span>
    </>
  );
}

const MODE_LABEL = { isom: msg("Isometric"), rect: msg("Rectangular"), tile: msg("Tile"), blend: msg("Blend"), heal: msg("Heal"), pin: msg("Pin") } as const;

function TerrainProps() {
  const info = TILESET_BY_ID[useAtomValue(mapTilesetAtom)];
  const terrain = useAtomValue(activeTerrainAtom);
  const tile = useAtomValue(activeTileAtom);
  const variation = useAtomValue(rectVariationAtom);
  const mode = useAtomValue(terrainModeAtom);
  const brush = useAtomValue(brushSizeAtom);
  const block = useAtomValue(tileBlockAtom);
  const cursor = useAtomValue(cursorTileAtom);
  const scenario = useAtomValue(scenarioAtom);
  useAtomValue(terrainRevisionAtom); // the tile under the cursor changes as strokes land
  const { loaded } = useTileset();

  const underId = scenario && cursor.x < scenario.width && cursor.y < scenario.height ? scenario.tiles[cursor.y * scenario.width + cursor.x] : null;
  const under = loaded && underId !== null ? tileInfo(loaded.tileset, info.terrain, underId) : null;
  // A pair terrain (a mod's added ground) has no name in the tileset's table; the Rect brush's is asked of the files.
  const declared = useAtomValue(providedTypesAtom);
  // A pair a plugin named (`api.terrain.provideTypes`) by that name, else as the files say.
  const brushTerrain = isPairTerrain(terrain) && mode === "rect"
    ? (loaded ? declaredTerrains(loaded.tileset, info.terrain, declared.filter((d) => d.tileset === info.id).flatMap((d) => d.types)).find((d) => d.id === terrain) : undefined) ?? terrainOf(loaded?.tileset ?? null, info.terrain, terrain)
    : null;
  const dash = <span className="faint">—</span>;
  // A copied terrain (terrainCopyLattice.ts) by the Rect tab's name of its copy.
  const copyHosts = useAtomValue(copyHostsAtom);
  const copied = isCopiedTerrain(terrain) && loaded && scenario
    ? copyHosts.get(copyHostKey(tilesetIndex(scenario), loaded.tileset))?.terrains.find((c) => c.id === terrain)
    : undefined;
  const copiedType = copied && loaded ? pairTerrain(loaded.tileset, info.terrain, copied.flat) : null;

  return (
    <div className="props">
      <Row k={t("Brush")}>
        {mode === "isom" || mode === "rect"
          ? <>{brushTerrain ? terrainLabel(brushTerrain) : mode === "isom" && isBorrowedTerrain(terrain) ? borrowedIdLabel(terrain) : mode === "isom" && copiedType ? terrainLabel(copiedType) : translate(terrainName(info, terrain))}{mode === "rect" && variation >= 0 ? <span className="faint"> {t("· var {variation}", { variation })}</span> : null}</>
          : mode === "heal" ? t("seams")
          : mode === "pin" ? t("tiles to keep")
          : <span className="row" style={{ gap: 6 }}><TileThumb loaded={loaded} id={tile} size={16} /><span className="mono">{hexTile(tile)}</span></span>}
      </Row>
      <Row k={t("Mode")}>{MODE_LABEL[mode]}</Row>
      <Row k={t("Size")}>{mode === "blend" ? "1 × 1" : mode === "tile" && block ? t("{cols} × {rows} block", { cols: block.cols, rows: block.rows }) : `${brush} × ${brush}`}</Row>
      <div className="props-section">{t("Under cursor")}</div>
      <Row k={t("Tile")}>{underId !== null ? <span className="mono">{underId} · {hexTile(underId)}</span> : dash}</Row>
      <Row k={t("Group")}>{under && loaded ? <>{tileGroupLabel(loaded.tileset, info.terrain, under.group)} <span className="faint mono">g{under.group} s{under.slot}</span></> : dash}</Row>
      <Row k={t("MegaTile")}>{under ? <span className="mono">{under.megatile >= 0 ? under.megatile : t("none")}</span> : dash}</Row>
      <Row k={t("Elevation")}>{under ? heightLabel(under.height) : dash}</Row>
      <Row k={t("Walkable")}>{under ? t("{walkable} / 16 minitiles", { walkable: under.walkable }) : dash}</Row>
      <Row k={t("Buildable")}>{under ? (under.buildable ? t("Yes") : t("No")) : dash}</Row>
    </div>
  );
}

const OWNER_OPTIONS = (colors: readonly number[] | null | undefined) =>
  Array.from({ length: 12 }, (_, i) => <option key={i} value={i}>{t("Player {v} ({name})", { v: i + 1, name: translate(PLAYER_COLORS[playerColorIndex(colors, i)].name) })}</option>);

/** Selected units when there are any, otherwise the unit about to be placed. */
function UnitProps() {
  const scenario = useAtomValue(scenarioAtom);
  const selected = useAtomValue(selectedUnitsAtom);
  useAtomValue(unitsRevisionAtom); // records are replaced in place on move / re-own
  const activeUnit = useAtomValue(activeUnitAtom);
  const [owner, setOwner] = useAtom(unitOwnerAtom);
  const placing = useAtomValue(unitPlacingAtom);
  const open = useSetAtom(openDialogAtom);
  const tools = useUnitTools();
  const colors = scenario?.playerColors;
  const first = scenario && selected.length > 0 ? scenario.units[selected[0]] : null;
  const dash = <span className="faint">—</span>;

  if (first) {
    const g = tools.geometryOf(first.unitId);
    const used = first.validStates;
    const many = selected.length > 1;
    /** An inline editor for one of the "used" vitals; unused ones show a dash and are set in the dialog. */
    const vital = (flag: number, key: keyof UnitRecord, undoLabel: string, max: number, unit?: string) =>
      used & flag
        ? <NumberInput value={Number(first[key])} onChange={(v) => tools.updateSelected(undoLabel, () => ({ [key]: v }))} min={0} max={max} unit={unit} width={unit ? 96 : 110} />
        : dash;
    return (
      <div className="props">
        <div className="span unit-head">
          <UnitPreview unitId={first.unitId} owner={first.owner} colors={colors} rgb={scenario?.playerRgb} size={48} />
          <div style={{ minWidth: 0 }}>
            <div className="name" title={unitLabel(first.unitId)}>{unitLabel(first.unitId)}</div>
            <div className="sub">{t("#{unitId} · serial {serial}", { unitId: first.unitId, serial: first.serial })}{many ? t(" · +{v} more", { v: selected.length - 1 }) : ""}</div>
          </div>
        </div>
        <Row k={t("Owner")}>
          <select className="select" value={first.owner} onChange={(e) => tools.setOwner(Number(e.target.value))}>{OWNER_OPTIONS(colors)}</select>
        </Row>
        <Row k={t("Position")}><span className="mono">{first.x}, {first.y}</span> <span className="faint">{t("px · tile {floor}, {floor2}", { floor: Math.floor(first.x / 32), floor2: Math.floor(first.y / 32) })}</span></Row>
        <Row k={t("Type")}>{g.building ? t("Building") : g.flyer ? t("Flyer") : t("Ground unit")}</Row>
        <div className="props-section">{t("Properties")}{many ? <span className="faint"> {t("· edits apply to all {length}", { length: selected.length })}</span> : null}</div>
        <Row k={t("Hit points")}>{vital(UnitUsed.HitPoints, "hitPointsPercent", t("Set hit points"), 255, "%")}</Row>
        <Row k={t("Shields")}>{vital(UnitUsed.Shields, "shieldPercent", t("Set shields"), 255, "%")}</Row>
        <Row k={t("Energy")}>{vital(UnitUsed.Energy, "energyPercent", t("Set energy"), 255, "%")}</Row>
        <Row k={t("Resources")}>{vital(UnitUsed.Resources, "resourceAmount", t("Set resources"), 0xffffffff)}</Row>
        <Row k={t("Hangar")}>{vital(UnitUsed.Hangar, "hangarUnits", t("Set hangar count"), 0xffff)}</Row>
        <div className="span row" style={{ marginTop: 6, gap: 6 }}>
          <Button size="sm" onClick={() => open("unitProperties", { indices: selected })}>{t("Unit Properties…")}</Button>
          <Button size="sm" onClick={() => tools.deleteSelected()} title={t("Delete")}><Trash2 size={12} /></Button>
          <Button size="sm" onClick={() => tools.startPlacing(first.unitId)} title={t("Place more of this unit type")}>{t("Place more")}</Button>
        </div>
        <div className="span hint" style={{ marginTop: 4 }}>{t("Double-click a unit for every field the map format stores.")}</div>
      </div>
    );
  }

  const g = tools.geometryOf(activeUnit);
  return (
    <div className="props">
      <div className="span unit-head">
        <UnitPreview unitId={activeUnit} owner={owner} colors={colors} rgb={scenario?.playerRgb} size={48} />
        <div style={{ minWidth: 0 }}>
          <div className="name" title={unitLabel(activeUnit)}>{unitLabel(activeUnit)}</div>
          <div className="sub">#{activeUnit} · {placing ? t("placing") : t("select mode")}</div>
        </div>
      </div>
      <Row k={t("Owner")}>
        <select className="select" value={owner} onChange={(e) => setOwner(Number(e.target.value))}>{OWNER_OPTIONS(colors)}</select>
      </Row>
      <Row k={t("Type")}>{g.building ? t("Building") : g.flyer ? t("Flyer") : t("Ground unit")}</Row>
      <Row k={t("Footprint")}>{tools.tables ? <span className="mono">{g.building ? t("{w} × {h} tiles", { w: g.placeW / 32, h: g.placeH / 32 }) : `${g.left + g.right + 1} × ${g.up + g.down + 1} px`}</span> : dash}</Row>
      <Row k={t("Placed")}>{scenario ? scenario.units.filter((u) => u.unitId === activeUnit).length : dash}</Row>
      <div className="span row" style={{ marginTop: 6, gap: 6 }}>
        {placing
          ? <Button size="sm" onClick={() => tools.stopPlacing()}>{t("Stop placing")}</Button>
          : <Button size="sm" onClick={() => tools.startPlacing()}>{t("Place {unitName}", { unitName: unitLabel(activeUnit) })}</Button>}
      </div>
      <div className="span hint" style={{ marginTop: 6 }}>
        {placing ? t("Click the map to place; a red box means the placement checks refuse the spot. Esc or right-click stops placing.") : t("Click a unit to select it, drag to move, drag on empty ground to box-select; Delete removes the selection. Pick a unit in the palette to place it.")}
      </div>
    </div>
  );
}

/** Selected doodads when there are any, otherwise the doodad about to be placed. */
function DoodadProps() {
  const scenario = useAtomValue(scenarioAtom);
  const selected = useAtomValue(selectedDoodadsAtom);
  useAtomValue(doodadsRevisionAtom); // records are replaced in place on re-own / enable
  useAtomValue(terrainRevisionAtom); // the doodad under the cursor changes as edits land
  const active = useAtomValue(activeDoodadAtom);
  const [owner, setOwner] = useAtom(unitOwnerAtom);
  const placing = useAtomValue(doodadPlacingAtom);
  const options = useAtomValue(doodadPlacementAtom);
  const cursor = useAtomValue(cursorTileAtom);
  const tools = useDoodadTools();
  const { loaded, catalogue } = tools;
  const colors = scenario?.playerColors;
  const dash = <span className="faint">—</span>;
  const first = scenario && selected.length > 0 ? scenario.doodads[selected[0]] : null;
  const firstDef = first ? catalogue.byId.get(first.doodadId) ?? null : null;
  const underIndex = scenario ? tools.pickAt(cursor.x, cursor.y) : -1;
  const under = underIndex >= 0 ? scenario!.doodads[underIndex] : null;
  const underDef = under ? catalogue.byId.get(under.doodadId) ?? null : null;
  const overlayLabel = (kind: "sprite" | "unit", id: number) => (kind === "unit" ? t("{name} (unit #{id})", { name: unitLabel(id), id }) : t("sprite #{id}", { id }));

  if (first) {
    const many = selected.length > 1;
    const o = firstDef ? doodadOrigin(firstDef, first.x, first.y) : null;
    return (
      <div className="props">
        <div className="span unit-head">
          {firstDef ? <DoodadThumb loaded={loaded} def={firstDef} width={56} height={40} /> : <span className="swatch" style={{ width: 48, height: 48 }} />}
          <div style={{ minWidth: 0 }}>
            <div className="name">{firstDef ? doodadLabel(firstDef) : t("Doodad #{doodadId}", { doodadId: first.doodadId })}</div>
            <div className="sub">{firstDef ? t("{width} × {height} tiles", { width: firstDef.width, height: firstDef.height }) : t("unknown to this tileset")}{many ? t(" · +{v} more", { v: selected.length - 1 }) : ""}</div>
          </div>
        </div>
        <Row k={t("Position")}>{o ? <><span className="mono">{t("tile {x}, {y}", { x: o.x, y: o.y })}</span> <span className="faint">{t("· centre {x}, {y} px", { x: first.x, y: first.y })}</span></> : <span className="mono">{first.x}, {first.y} px</span>}</Row>
        <Row k={t("Overlay")}>{firstDef?.overlay ? <>{overlayLabel(firstDef.overlay.kind, firstDef.overlay.id)}{firstDef.overlay.flipped ? t(" · flipped") : ""}</> : <span className="faint">{t("none")}</span>}</Row>
        <Row k={t("Owner")}>
          <select className="select" value={first.owner} onChange={(e) => tools.setOwner(Number(e.target.value))}>{OWNER_OPTIONS(colors)}</select>
        </Row>
        <div className="span">
          <Check label={t("Enabled")} title={t("DD2 enabled byte; for Installation doors and traps this also sets the overlay unit's disabled flag")} checked={first.disabled === 0} onChange={(e) => tools.setDisabled(!e.target.checked)} />
        </div>
        <div className="span row" style={{ marginTop: 6, gap: 6 }}>
          <Button size="sm" onClick={() => tools.deleteSelected()} title={t("Delete (restores the ground beneath)")}><Trash2 size={12} /></Button>
          <Button size="sm" onClick={() => tools.convertSelected()} title={t("Keep the tiles as plain terrain and drop the doodad record; an overlay stays as a sprite")}>{t("To terrain")}</Button>
          {firstDef && <Button size="sm" onClick={() => tools.startPlacing(firstDef.id)} title={t("Place more of this doodad")}>{t("Place more")}</Button>}
        </div>
        <div className="span hint" style={{ marginTop: 4 }}>{t("Drag to move; a red ghost means the ground there does not fit. Delete restores the terrain under the doodad. To terrain keeps the tiles but removes the doodad, so they can be painted over piece by piece.")}</div>
      </div>
    );
  }

  const def = catalogue.byId.get(active) ?? catalogue.doodads[0] ?? null;
  return (
    <div className="props">
      <div className="span unit-head">
        {def ? <DoodadThumb loaded={loaded} def={def} width={56} height={40} /> : <span className="swatch" style={{ width: 48, height: 48 }} />}
        <div style={{ minWidth: 0 }}>
          <div className="name">{def ? doodadLabel(def) : t("No doodads")}</div>
          <div className="sub">{def ? `${def.width} × ${def.height} ${t("tiles")} · ${placing ? t("placing") : t("select mode")}` : loaded ? t("this tileset lists none") : t("tileset graphics not loaded")}</div>
        </div>
      </div>
      <Row k={t("Owner")}>
        <select className="select" value={owner} onChange={(e) => setOwner(Number(e.target.value))}>{OWNER_OPTIONS(colors)}</select>
      </Row>
      <Row k={t("Overlay")}>{def?.overlay ? <>{overlayLabel(def.overlay.kind, def.overlay.id)}{def.overlay.flipped ? t(" · flipped") : ""}</> : <span className="faint">{t("none")}</span>}</Row>
      <Row k={t("Ground")}>{def ? def.required.some((r) => r !== 0) ? t("{length} of {v} cells checked", { length: def.required.filter((r) => r !== 0).length, v: def.width * def.height }) : "any" : dash}</Row>
      <Row k={t("Options")}>{options.placeAnywhere ? t("place anywhere") : t("checked")} · {options.snapToGrid ? t("snapped") : t("free")}</Row>
      <Row k={t("Placed")}>{scenario && def ? scenario.doodads.filter((d) => d.doodadId === def.id).length : dash}</Row>
      <div className="span row" style={{ marginTop: 6, gap: 6 }}>
        {def && (placing
          ? <Button size="sm" onClick={() => tools.stopPlacing()}>{t("Stop placing")}</Button>
          : <Button size="sm" onClick={() => tools.startPlacing()}>{t("Place {doodadLabel}", { doodadLabel: doodadLabel(def) })}</Button>)}
      </div>
      <div className="props-section">{t("Under cursor · {x}, {y}", { x: cursor.x, y: cursor.y })}</div>
      <Row k={t("Doodad")}>{under ? <>{underDef ? doodadLabel(underDef) : `#${under.doodadId}`} <span className="faint mono">DD2 {underIndex}</span></> : <span className="faint">{t("none")}</span>}</Row>
      <div className="span hint" style={{ marginTop: 6 }}>
        {placing ? t("Click the map to place; red cells show where the ground does not match what this doodad was drawn for. Esc or right-click stops placing.") : t("Click a doodad to select it, drag to move, drag on empty ground to box-select; Delete removes the selection. Pick a doodad in the palette to place it.")}
      </div>
    </div>
  );
}

/** Selected sprites when there are any, otherwise the sprite about to be placed. */
function SpriteProps() {
  const scenario = useAtomValue(scenarioAtom);
  const selected = useAtomValue(selectedSpritesAtom);
  useAtomValue(doodadsRevisionAtom); // records are replaced in place on move / re-own / re-flag
  const kind = useAtomValue(activeSpriteKindAtom);
  const activePure = useAtomValue(activeSpriteAtom);
  const activeUnit = useAtomValue(activeUnitSpriteAtom);
  const [owner, setOwner] = useAtom(unitOwnerAtom);
  const placing = useAtomValue(spritePlacingAtom);
  const options = useAtomValue(spritePlaceOptionsAtom);
  const open = useSetAtom(openDialogAtom);
  const tools = useSpriteTools();
  const { catalogue } = useDoodadTools();
  const colors = scenario?.playerColors;
  const dash = <span className="faint">—</span>;
  const first = scenario && selected.length > 0 ? scenario.sprites[selected[0]] : null;

  if (first && scenario) {
    const many = selected.length > 1;
    const k = spriteKind(first);
    const flipped = (first.flags & SpriteFlag.Flipped) !== 0;
    const disabled = (first.flags & SpriteFlag.Disabled) !== 0;
    // A doodad's overlay: the DD2 record at the same centre whose definition names this sprite.
    const ownerDoodad = scenario.doodads.findIndex((d) => {
      const def = catalogue.byId.get(d.doodadId);
      return def?.overlay && def.overlay.id === first.spriteId && d.x === first.x && d.y === first.y && (def.overlay.kind === "sprite") === (k === "pure");
    });
    const size = tools.sizeOf(first);
    return (
      <div className="props">
        <div className="span unit-head">
          <SpritePreview kind={k} id={first.spriteId} owner={first.owner} colors={colors} rgb={scenario?.playerRgb} size={48} flipped={flipped} />
          <div style={{ minWidth: 0 }}>
            <div className="name" title={spriteName(tools.assets, k, first.spriteId)}>{spriteName(tools.assets, k, first.spriteId)}</div>
            <div className="sub">{k === "pure" ? t("pure sprite") : t("unit sprite")} {" "}{t("#{spriteId} · THG2 {v}", { spriteId: first.spriteId, v: selected[0] })}{many ? t(" · +{v} more", { v: selected.length - 1 }) : ""}</div>
          </div>
        </div>
        <Row k={t("Owner")}>
          <select className="select" value={first.owner} onChange={(e) => tools.setOwner(Number(e.target.value))}>{OWNER_OPTIONS(colors)}</select>
        </Row>
        <Row k={t("Position")}><span className="mono">{first.x}, {first.y}</span> <span className="faint">{t("px · tile {floor}, {floor2}", { floor: Math.floor(first.x / 32), floor2: Math.floor(first.y / 32) })}</span></Row>
        <Row k={t("Graphic")}><span className="mono">{size.width} × {size.height} px</span></Row>
        {ownerDoodad >= 0 && <Row k={t("Overlay of")}>{doodadLabel(catalogue.byId.get(scenario.doodads[ownerDoodad].doodadId)!)} <span className="faint mono">DD2 {ownerDoodad}</span></Row>}
        <div className="props-section">{t("Flags")}{many ? <span className="faint"> {t("· edits apply to all {length}", { length: selected.length })}</span> : null} <span className="faint mono">{`0x${first.flags.toString(16).toUpperCase().padStart(4, "0")}`}</span></div>
        <div className="span col" style={{ gap: 0 }}>
          <Check label={t("Pure sprite")} title={t("Drawn as a graphic only; unticked, the game creates a unit of this id on load (0x1000)")} checked={k === "pure"} onChange={(e) => tools.setFlag(SpriteFlag.PureSprite, e.target.checked, e.target.checked ? t("Make pure sprite") : t("Make unit sprite"))} />
          <Check label={t("Flipped (0x4000)")} title={t("StarEdit writes this bit for some doodad overlays. The game does not read it: a sprite faces the way its own animation sets.")} checked={flipped} onChange={(e) => tools.setFlag(SpriteFlag.Flipped, e.target.checked, e.target.checked ? t("Flip sprite") : t("Unflip sprite"))} />
          <Check label={t("Disabled")} title={t("Unit sprites only: the unit starts inactive — a closed door, an unarmed trap (0x8000)")} checked={disabled} disabled={k === "pure"} onChange={(e) => tools.setFlag(SpriteFlag.Disabled, e.target.checked, e.target.checked ? t("Disable sprite") : t("Enable sprite"))} />
        </div>
        <div className="span row" style={{ marginTop: 6, gap: 6 }}>
          <Button size="sm" onClick={() => open("spriteProperties", { indices: selected })}>{t("Sprite Properties…")}</Button>
          <Button size="sm" onClick={() => tools.deleteSelected()} title={t("Delete")}><Trash2 size={12} /></Button>
          <Button size="sm" onClick={() => tools.startPlacing(k, first.spriteId)} title={t("Place more of this sprite")}>{t("Place more")}</Button>
        </div>
        <div className="span hint" style={{ marginTop: 4 }}>
          {ownerDoodad >= 0 ? t("This is a doodad's overlay: moving or deleting it leaves the doodad's tiles behind; edit it on the Doodads layer to keep them together.") : t("Double-click a sprite for every field the THG2 record stores.")}
        </div>
      </div>
    );
  }

  const id = kind === "pure" ? activePure : activeUnit;
  const label = spriteName(tools.assets, kind, id);
  const size = tools.sizeOf({ spriteId: id, x: 0, y: 0, owner: 0, unused: 0, flags: kind === "pure" ? SpriteFlag.PureSprite : 0 });
  return (
    <div className="props">
      <div className="span unit-head">
        <SpritePreview kind={kind} id={id} owner={owner} colors={colors} rgb={scenario?.playerRgb} size={48} flipped={options.flipped} />
        <div style={{ minWidth: 0 }}>
          <div className="name" title={label}>{label}</div>
          <div className="sub">{kind === "pure" ? t("pure sprite") : t("unit sprite")} #{id} · {placing ? t("placing") : t("select mode")}</div>
        </div>
      </div>
      <Row k={t("Owner")}>
        <select className="select" value={owner} onChange={(e) => setOwner(Number(e.target.value))}>{OWNER_OPTIONS(colors)}</select>
      </Row>
      <Row k={t("Kind")}>{kind === "pure" ? t("Pure sprite — a graphic, no unit behind it") : t("Unit sprite — becomes a unit when the map loads")}</Row>
      <Row k={t("Flags")}>{[options.flipped && "flipped", kind === "unit" && options.disabled && "disabled"].filter(Boolean).join(" · ") || <span className="faint">{t("none")}</span>}</Row>
      <Row k={t("Graphic")}>{tools.assets ? <span className="mono">{size.width} × {size.height} px</span> : dash}</Row>
      <Row k={t("Placed")}>{scenario ? scenario.sprites.filter((r) => r.spriteId === id && spriteKind(r) === kind).length : dash}</Row>
      <div className="span row" style={{ marginTop: 6, gap: 6 }}>
        {placing
          ? <Button size="sm" onClick={() => tools.stopPlacing()}>{t("Stop placing")}</Button>
          : <Button size="sm" onClick={() => tools.startPlacing()}>{t("Place {label}", { label })}</Button>}
      </div>
      <div className="span hint" style={{ marginTop: 6 }}>
        {placing ? t("Click the map to place; sprites go anywhere, at any pixel. Esc or right-click stops placing.") : t("Click a sprite to select it, drag to move, drag on empty ground to box-select; Delete removes the selection. Pick a sprite in the palette to place it.")}
      </div>
    </div>
  );
}

/** A text field that commits on Enter / blur rather than every keystroke, so a rename is one undo step. */
function CommitText({ value, disabled, onCommit, ...rest }: { value: string; disabled?: boolean; onCommit: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "onBlur" | "onKeyDown">) {
  const [draft, setDraft] = useState(value);
  return (
    <input
      {...rest}
      className="input"
      value={draft}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => { if (draft !== value) onCommit(draft); }}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { setDraft(value); e.currentTarget.blur(); } }}
    />
  );
}

/** The same for a number: the arrow keys / spinner step by `step`, and a value lands on blur or Enter. */
function CommitNumber({ value, step, max, disabled, onCommit, label }: { value: number; step: number; max: number; disabled?: boolean; onCommit: (v: number) => void; label: string }) {
  const [draft, setDraft] = useState(String(value));
  const commit = () => {
    const v = Math.round(Number(draft));
    if (Number.isFinite(v) && v !== value) onCommit(Math.min(max, Math.max(0, v)));
    else setDraft(String(value));
  };
  return (
    <input
      className="input mono"
      type="number"
      aria-label={label}
      value={draft}
      min={0}
      max={max}
      step={step}
      disabled={disabled}
      style={{ width: 68 }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { setDraft(String(value)); e.currentTarget.blur(); } }}
    />
  );
}

/**
 * The selected location: name and bounds edited in place, the elevation ticks, and the
 * Anywhere slot's lock. Bounds are pixels, like the dialog; the size reads in tiles.
 */
function LocationProps() {
  const scenario = useAtomValue(scenarioAtom);
  const selected = useAtomValue(selectedLocationsAtom);
  useAtomValue(locationsRevisionAtom); // slots are replaced in place on move / resize / edit
  const snap = useAtomValue(locationSnapAtom);
  const open = useSetAtom(openDialogAtom);
  const tools = useLocationTools();
  const index = selected[0];
  const rec = scenario && index !== undefined ? scenario.locations[index] : undefined;

  if (!scenario || !rec || !isLocationUsed(rec)) {
    return (
      <div className="props-empty">
        <SquareDashed size={20} />
        {t("Drag on empty ground to create a location. Click one to select it (Shift adds), drag it to move, drag its handles to resize; double-click for every field.")}
      </div>
    );
  }

  const anywhere = index === ANYWHERE_INDEX;
  const many = selected.length > 1;
  const name = locationName(scenario, index);
  const b = boundsOf(rec);
  const intact = isAnywhereIntact(scenario);
  const step = snap || 1;
  const maxX = scenario.width * 32, maxY = scenario.height * 32;
  const edge = (key: "left" | "top" | "right" | "bottom", max: number) => (
    <CommitNumber key={`${index}:${key}:${rec[key]}`} label={t("{key} edge", { key })} value={rec[key]} step={step} max={max} disabled={anywhere} onCommit={(v) => tools.edit(index, { [key]: v })} />
  );

  return (
    <div className="props">
      <div className="span unit-head">
        <div style={{ minWidth: 0, flex: 1 }}>
          <CommitText key={`${index}:${name}`} value={name} disabled={anywhere} onCommit={(v) => tools.rename(index, v)} aria-label={t("Location name")} style={{ width: "100%", fontWeight: 600 }} />
          <div className="sub">{t("slot {index}", { index })}{anywhere ? t(" · Anywhere") : ""}{many ? t(" · +{v} more", { v: selected.length - 1 }) : ""} {" "}{t("· string #{nameIndex}", { nameIndex: rec.nameIndex })}</div>
        </div>
      </div>
      <Row k={t("Left · Top")}><div className="row" style={{ gap: 4 }}>{edge("left", maxX)}{edge("top", maxY)}</div></Row>
      <Row k={t("Right · Btm")}><div className="row" style={{ gap: 4 }}>{edge("right", maxX)}{edge("bottom", maxY)}</div></Row>
      <Row k={t("Size")}><span className="mono">{fmtTiles(b.right - b.left)} × {fmtTiles(b.bottom - b.top)}</span> {" "}{t("tiles")}{" "}<span className="faint mono">{b.right - b.left}×{b.bottom - b.top}px</span></Row>
      {isInverted(rec) && <div className="span hint">{t("Stored inverted (right < left or bottom < top): the game finds no units inside it, though units created there appear at its centre. Dragging a handle makes it an ordinary location.")}</div>}
      <div className="props-section">{t("Elevations")}{many ? <span className="faint"> {t("· edits apply to all {length}", { length: selected.length })}</span> : null} <span className="faint mono">0x{rec.elevationFlags.toString(16).toUpperCase().padStart(2, "0")}</span></div>
      <div className="span" style={{ display: "grid", gridAutoFlow: "column", gridTemplateRows: "repeat(3, auto)", gap: "0 8px" }}>
        {ELEVATIONS.map((e) => (
          <Check key={e.bit} label={translate(e.label)} title={t("Ticked: the location applies on this elevation (its bit is clear in the file)")} checked={(rec.elevationFlags & e.bit) === 0} disabled={anywhere} onChange={(ev) => tools.setElevation(e.bit, ev.target.checked)} />
        ))}
      </div>
      {anywhere && (
        <div className="span hint" style={{ marginTop: 6 }}>
          {intact ? t("The 64th location — every trigger's “Anywhere”. It stays the whole map and cannot be moved, resized, renamed or deleted.") : <>{t("Anywhere should cover the whole map but does not.")} <Button size="sm" onClick={() => tools.fixAnywhere()}>{t("Reset to map bounds")}</Button></>}
        </div>
      )}
      <div className="span row" style={{ marginTop: 6, gap: 6 }}>
        <Button size="sm" onClick={() => open("locationProperties", { index })}>{t("Location Properties…")}</Button>
        <Button size="sm" onClick={() => tools.centerOn(index)} title={t("Scroll the map to this location")}><Crosshair size={12} /></Button>
        <Button size="sm" onClick={() => tools.deleteSelected()} title={t("Delete")} disabled={!selected.some((i) => i !== ANYWHERE_INDEX)}><Trash2 size={12} /></Button>
      </div>
    </div>
  );
}

const fmtTiles = (px: number) => (Number.isInteger(px / 32) ? String(px / 32) : (px / 32).toFixed(2));

/** The fog layer: what the brush does, whose fog is shown, and the tile under the pointer. */
function FogProps() {
  const brush = useAtomValue(brushSizeAtom);
  const cursor = useAtomValue(cursorTileAtom);
  const scenario = useAtomValue(scenarioAtom);
  useAtomValue(terrainRevisionAtom); // fog strokes mutate the mask in place
  const fogPlayers = useAtomValue(fogPlayersAtom);
  const fogMode = useAtomValue(fogModeAtom);
  const fogViewPlayer = useAtomValue(fogViewPlayerAtom);
    const under = scenario ? fogPlayersAt(scenario, cursor.x, cursor.y) : 0;
    const swatches = (players: number) => (
      <span className="row" style={{ gap: 3 }}>
        {Array.from({ length: FOG_PLAYERS }, (_, i) => (players & playerBit(i)) !== 0 && (
          <span key={i} className="swatch" title={t("Player {v}", { v: i + 1 })} style={{ background: displayColorHex(scenario?.playerColors, scenario?.playerRgb, i), width: 10, height: 10 }} />
        ))}
      </span>
    );
    return (
      <div className="props">
        <Row k={t("Brush")}>{brush} × {brush} · {fogMode === "fog" ? t("lay fog") : t("clear fog")}</Row>
        <Row k={t("Players")}>{fogPlayers === 0 ? <span className="faint">{t("none selected")}</span> : <>{swatches(fogPlayers)}<span className="mono" style={{ marginLeft: 6 }}>{fogPlayersLabel(fogPlayers)}</span></>}</Row>
        <Row k={t("Viewing")}>{t("Player {v} ·", { v: fogViewPlayer + 1 })}{" "}{scenario ? t("{toLocaleString} fogged", { toLocaleString: fogCount(scenario, fogViewPlayer).toLocaleString() }) : "—"}</Row>
        <div className="props-section">{t("Under cursor · {x}, {y}", { x: cursor.x, y: cursor.y })}</div>
        <Row k={t("Fogged for")}>{!scenario ? <span className="faint">—</span> : under === 0 ? <span className="faint">{t("nobody (explored for all)")}</span> : <>{swatches(under)}<span className="mono" style={{ marginLeft: 6 }}>{fogPlayersLabel(under)}</span></>}</Row>
        {scenario && !scenario.mask && <div className="span hint">{t("The map has no fog data (MASK), so the game treats every tile as fogged for every player.")}</div>}
      </div>
    );
}

/* ── Cut / Copy / Paste ─────────────────────────────────── */

/** The marked area, what the clipboard holds, and how a paste lands. */
function ClipProps() {
  const scenario = useAtomValue(scenarioAtom);
  const marked = useAtomValue(clipSelectionAtom);
  const clip = useAtomValue(clipboardAtom);
  const parts = useAtomValue(clipPartsAtom);
  const mode = useAtomValue(clipPasteModeAtom);
  const pasting = useAtomValue(clipPastingAtom);
  useAtomValue(terrainRevisionAtom);
  if (!scenario) return <div className="props-empty"><SquareDashed size={20} />{t("Open or create a map first.")}</div>;
  const parted = CLIP_PARTS.filter((p) => parts[p]).map((p) => translate(CLIP_PART_NAMES[p]));
  return (
    <div className="props">
      <div className="props-section">{t("Marked area")}</div>
      {marked
        ? <Row k={t("Tiles")}>{marked.x0}, {marked.y0} → {marked.x1 - 1}, {marked.y1 - 1} · {marked.x1 - marked.x0} × {marked.y1 - marked.y0}</Row>
        : <div className="span hint">{t("Drag on the map to mark an area; Ctrl+C copies it, Ctrl+X cuts it, Del clears it.")}</div>}
      <div className="props-section">{t("Clipboard")}</div>
      <Row k={t("Holds")}>{clip ? <span className="mono">{clipSummary(clip)}</span> : <span className="faint">{t("empty")}</span>}</Row>
      <Row k={t("Copies")}>{parted.length > 0 ? parted.join(", ") : <span className="faint">{t("nothing ticked")}</span>}</Row>
      <Row k={t("Paste")}>{mode === "replace" ? t("replace — clears units, sprites and doodads under the paste") : t("merge — over what is there")}{pasting ? t(" · click the map to paste") : ""}</Row>
      {clip && clip.era !== tilesetIndex(scenario) && <div className="span hint">{t("The clip is from another tileset, so its terrain and doodads will not paste. Everything else will.")}</div>}
    </div>
  );
}

export default function PropertiesPanel() {
  const layer = useAtomValue(activeLayerAtom);

  if (layer === "terrain") return <TerrainProps />;
  if (layer === "units") return <UnitProps />;
  if (layer === "doodads") return <DoodadProps />;
  if (layer === "sprites") return <SpriteProps />;
  if (layer === "fog") return <FogProps />;
  if (layer === "locations") return <LocationProps />;
  if (layer === "clipboard") return <ClipProps />;

  return (
    <div className="props-empty">
      <MousePointer2 size={20} />
      {t("Drag a rectangle on the map to select.")}
    </div>
  );
}
