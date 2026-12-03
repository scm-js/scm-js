import { useMemo, useState } from "react";
import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { ArrowDown, ArrowDownLeft, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Circle, FileText, Maximize, ScrollText } from "lucide-react";
import { mapDescriptionAtom, mapHeightAtom, mapModifiedAtom, mapNameAtom, mapTilesetAtom, mapWidthAtom } from "../../atoms/editorAtoms";
import { changeTilesetAtom, commitSettingsAtom, resizeDocumentAtom, scenarioAtom, settingsRevisionAtom, syncTapAtom, triggersRevisionAtom } from "../../atoms/documentAtoms";
import { ensureTileset, TILESET_FILENAMES } from "../../formats/tileset/load";
import { openDialogAtom, statusMessageAtom } from "../../atoms/uiAtoms";
import { resizePreview } from "../../editor/resize";
import { useTileset } from "../../hooks/useTileset";
import { isRemasteredRevision, MAP_VERSIONS, mapVersionOf, setScenarioDescription, setScenarioName, setTextEncoding, type MapVersion, type Scenario } from "../../formats/chk/scenario";
import { changeMapVersion } from "../../editor/settings";
import { isTextEncoding, TEXT_ENCODINGS, textEncodingInfo, type TextEncoding } from "../../formats/text/encoding";
import { unencodableStrings } from "../../formats/chk/sections/strings";
import { PLAYER_TYPES } from "../../data/players";
import { useScenarioForm } from "../../hooks/useScenarioForm";
import { msg, t, translate } from "../../i18n";
import { useT } from "../../i18n/react";
import { PlayerType } from "../../formats/chk/sections/players";
import { isLocationUsed } from "../../formats/chk/sections/objects";
import { MAP_SIZES, TILESET_BY_ID, TILESETS, type TilesetId } from "../../data/tilesets";
import { Button, Check, Field, Group, Select } from "../ui";
import { ColorTextField } from "../ui/ColorCodes";
import DialogFrame from "../ui/DialogFrame";
import type { DialogProps } from "./DialogHost";

/** "4 human, 2 computer, 4 neutral" — the OWNR table in a phrase. */
function playerSummary(scenario: Scenario): string {
  const counts = new Map<number, number>();
  for (const t of scenario.playerTypes) if (t !== PlayerType.Inactive) counts.set(t, (counts.get(t) ?? 0) + 1);
  if (counts.size === 0) return "none";
  return [...counts].map(([t, n]) => `${n} ${translate(PLAYER_TYPES.find((p) => p.value === t)?.label ?? `type ${t}`).toLowerCase()}`).join(", ");
}

/* ── Map Properties ─────────────────────────────────────── */

export function MapPropertiesDialog({ entry }: DialogProps) {
  const [name, setName] = useAtom(mapNameAtom);
  const [desc, setDesc] = useAtom(mapDescriptionAtom);
  const [tileset] = useAtom(mapTilesetAtom);
  const [w] = useAtom(mapWidthAtom);
  const [h] = useAtom(mapHeightAtom);
  const open = useSetAtom(openDialogAtom);
  const scenario = useAtomValue(scenarioAtom);
  useAtomValue(settingsRevisionAtom); // the revision and player summary change under the other dialogs
  useAtomValue(triggersRevisionAtom);
  const setModified = useSetAtom(mapModifiedAtom);
  const commitSettings = useSetAtom(commitSettingsAtom);
  const changeTs = useSetAtom(changeTilesetAtom);
  const setStatus = useSetAtom(statusMessageAtom);
  const store = useStore();
  const shared = useAtomValue(syncTapAtom)?.owns(store.get) === true;
  const [localName, setLocalName] = useState(name);
  const [localDesc, setLocalDesc] = useState(desc);
  const [localTileset, setLocalTileset] = useState<TilesetId>(tileset);
  const [fill, setFill] = useState(TILESET_BY_ID[tileset].defaultIsom);
  const [keepTiles, setKeepTiles] = useState(false);
  // The name and description are ordinary strings in the table, so they carry the same
  // `<XX>` control bytes every other string does; `ColorTextField` shows them escaped
  // while a field is being typed in and drawn the game's way the rest of the time.
  const tilesetChanged = localTileset !== tileset;
  const pickTileset = (id: TilesetId) => { setLocalTileset(id); setFill(TILESET_BY_ID[id].defaultIsom); };

  // Writing back marks SPRP and the string table dirty; every other section is still
  // re-emitted from the bytes we read. A tileset change is the whole-document transaction
  // in editor/tileset.ts, run once the new graphics are in so the fill uses real tiles.
  const apply = () => {
    setName(localName);
    setDesc(localDesc);
    if (!scenario) return;
    if (localName !== name) setScenarioName(scenario, localName);
    if (localDesc !== desc) setScenarioDescription(scenario, localDesc);
    if (localName !== name || localDesc !== desc) { setModified(true); commitSettings(); }
    if (tilesetChanged) {
      const era = Math.max(0, TILESETS.findIndex((t) => t.id === localTileset));
      const run = () => {
        const r = changeTs({ tileset: localTileset, terrainId: fill, keepTiles });
        if (!r) return;
        const dropped = [r.doodadsDropped && t("{n, plural, one {# doodad} other {# doodads}}", { n: r.doodadsDropped }), r.spritesDropped && t("{n, plural, one {# overlay sprite} other {# overlay sprites}}", { n: r.spritesDropped })].filter(Boolean).join(t(" and "));
        setStatus(t("Tileset changed to {tileset}", { tileset: TILESET_BY_ID[localTileset].name }) + (r.refilled ? t(" — terrain refilled with {terrain}", { terrain: TILESET_BY_ID[localTileset].terrain.find((x) => x.id === fill)?.name ?? t("the default") }) : t(" — tile numbers kept")) + (dropped ? t(", dropped {what}", { what: dropped }) : ""));
      };
      setStatus(t("Loading the {name} graphics…", { name: TILESET_BY_ID[localTileset].name }));
      ensureTileset(TILESET_FILENAMES[era]).then(run, run);
    }
  };

  return (
    <DialogFrame
      dialogKey={entry.key}
      title={t("Map Properties")}
      icon={<FileText size={14} />}
      size="md"
      onOk={apply}
      showApply
      slot={{ dialog: "mapProperties", fields: { name: { get: () => localName, set: setLocalName }, description: { get: () => localDesc, set: setLocalDesc } } }}
    >
      <Group title={t("Scenario")}>
        <div className="form wide">
          <Field label={t("Name")} hint={t("Up to 128 characters. Control bytes show as <XX> while the field has focus, and may be typed that way.")}>
            <ColorTextField value={localName} onChange={setLocalName} placeholder={t("No name")} />
          </Field>
          <Field label={t("Description")}>
            <ColorTextField value={localDesc} onChange={setLocalDesc} multiline rows={5} preview="below" placeholder={t("No description")} />
          </Field>
        </div>
      </Group>
      <div className="split" style={{ ["--split" as string]: "1fr" }}>
        <Group title={t("Terrain")}>
          <div className="form">
            <Field label={t("Tileset")} hint={tilesetChanged ? t("Each tileset numbers its tiles differently, so the terrain is laid again and the doodads are removed. Units, sprites, locations, fog and triggers are kept.") + " " + (shared ? t("The map is shared, so this cannot be undone. Everyone's undo history starts again.") : t("Undo takes the change back.")) : undefined}>
              <div className="row">
                <span className="swatch" style={{ background: TILESET_BY_ID[localTileset].color }} />
                <Select value={localTileset} onChange={(e) => pickTileset(e.target.value as TilesetId)} options={TILESETS.map((t) => ({ value: t.id, label: t.name }))} />
              </div>
            </Field>
            {tilesetChanged && !keepTiles && (
              <Field label={t("Refill with")}>
                <Select value={String(fill)} onChange={(e) => setFill(Number(e.target.value))} options={TILESET_BY_ID[localTileset].terrain.map((t) => ({ value: String(t.id), label: t.name }))} />
              </Field>
            )}
            {tilesetChanged && (
              <Field label="">
                <Check label={t("Keep the tile numbers")} title={t("Change only the tileset id and keep every tile number, as SCMDraft's tileset switch does. The terrain then shows whatever those numbers draw in the new tileset")} checked={keepTiles} onChange={(e) => setKeepTiles(e.target.checked)} />
              </Field>
            )}
            <Field label={t("Size")}>
              <div className="row"><span className="mono">{w} × {h}</span><Button size="sm" onClick={() => open("resizeMap")}>{t("Resize…")}</Button></div>
            </Field>
            <Field label={t("Revision")}>
              <div className="row">
                <span>{scenario ? translate(MAP_VERSIONS[mapVersionOf(scenario.fileVersion)].label) : "—"}</span>
                {scenario && <span className="faint mono">VER {scenario.fileVersion} · {scenario.type}</span>}
                <Button size="sm" onClick={() => open("mapRevision")}>{t("Change…")}</Button>
              </div>
            </Field>
            <Field label={t("Players")}>
              <span>{scenario ? playerSummary(scenario) : "—"}</span>
            </Field>
          </div>
        </Group>
        <Group title={t("Statistics")}>
          <div className="form">
            <Field label={t("Units")}><span className="mono">{scenario ? scenario.units.length : 0}</span></Field>
            <Field label={t("Sprites")}><span className="mono">{scenario ? scenario.sprites.length : 0}</span></Field>
            <Field label={t("Doodads")}><span className="mono">{scenario ? scenario.doodads.length : 0}</span></Field>
            <Field label={t("Locations")}><span className="mono">{scenario ? scenario.locations.filter(isLocationUsed).length : 0}</span></Field>
            <Field label={t("Triggers")}><span className="mono">{scenario ? scenario.triggers.length : 0}</span></Field>
            <Field label={t("Strings")}><span className="mono">{scenario ? scenario.strings.strings.length - 1 : 0}</span></Field>
          </div>
        </Group>
      </div>
      <div className="row end">
        <Button size="sm" onClick={() => open("mapRevision")}>{t("Map Revision…")}</Button>
        <Button size="sm" onClick={() => open("playerSettings")}>{t("Players…")}</Button>
        <Button size="sm" onClick={() => open("forceSettings")}>{t("Forces…")}</Button>
      </div>
    </DialogFrame>
  );
}

/* ── Resize / Crop ──────────────────────────────────────── */

const ANCHORS = [ArrowUpLeft, ArrowUp, ArrowUpRight, ArrowLeft, Circle, ArrowRight, ArrowDownLeft, ArrowDown, ArrowDownRight];
const ANCHOR_NAMES = [msg("top-left"), msg("top"), msg("top-right"), msg("left"), msg("centre"), msg("right"), msg("bottom-left"), msg("bottom"), msg("bottom-right")];

/**
 * Scenario ▸ Resize / Crop Map: the whole document moves (editor/resize.ts), as one undo
 * step (a whole-map entry; on a shared map the history is dropped instead). The preview line
 * says what the chosen size and anchor would crop before anything happens.
 */
export function ResizeMapDialog({ entry }: DialogProps) {
  const scenario = useAtomValue(scenarioAtom);
  const w = useAtomValue(mapWidthAtom);
  const h = useAtomValue(mapHeightAtom);
  const [tileset] = useAtom(mapTilesetAtom);
  const resize = useSetAtom(resizeDocumentAtom);
  const setStatus = useSetAtom(statusMessageAtom);
  const store = useStore();
  // A shared map's resize replaces everyone's map, so there it still starts every history again.
  const shared = useAtomValue(syncTapAtom)?.owns(store.get) === true;
  const { loaded } = useTileset();
  const [nw, setNw] = useState(w);
  const [nh, setNh] = useState(h);
  const [anchor, setAnchor] = useState(4);
  const ts = TILESET_BY_ID[tileset];
  const [terrain, setTerrain] = useState(ts.defaultIsom);
  const [clamp, setClamp] = useState(true);
  const preview = useMemo(() => (scenario ? resizePreview(scenario, nw, nh, anchor) : null), [scenario, nw, nh, anchor]);
  const same = nw === w && nh === h;

  if (!scenario) {
    return <DialogFrame dialogKey={entry.key} title={t("Resize / Crop Map")} icon={<Maximize size={14} />} size="sm"><p className="hint">{t("Open or create a map first.")}</p></DialogFrame>;
  }

  const apply = () => {
    const r = resize({ width: nw, height: nh, anchor, terrainId: terrain, clampLocations: clamp });
    if (!r) return;
    const dropped = [r.unitsDropped && t("{n, plural, one {# unit} other {# units}}", { n: r.unitsDropped }), r.spritesDropped && t("{n, plural, one {# sprite} other {# sprites}}", { n: r.spritesDropped }), r.doodadsDropped && t("{n, plural, one {# doodad} other {# doodads}}", { n: r.doodadsDropped })].filter(Boolean).join(", ");
    setStatus(t("Resized to {w}×{h} ({anchor} anchor)", { w: nw, h: nh, anchor: translate(ANCHOR_NAMES[anchor]) }) + (dropped ? t(" — dropped {what}", { what: dropped }) : "") + (r.locationsClamped ? t(", clamped {n, plural, one {# location} other {# locations}}", { n: r.locationsClamped }) : "") + (r.isomRebuilt ? "" : t(" — ISOM is the fill's; Rebuild ISOM once the tileset is loaded")));
  };

  const crops = preview ? [
    preview.unitsDropped && t("{n, plural, one {# unit} other {# units}}", { n: preview.unitsDropped }),
    preview.spritesDropped && t("{n, plural, one {# sprite} other {# sprites}}", { n: preview.spritesDropped }),
    preview.doodadsDropped && t("{n, plural, one {# doodad} other {# doodads}}", { n: preview.doodadsDropped }),
  ].filter(Boolean) : [];

  return (
    <DialogFrame dialogKey={entry.key} title={t("Resize / Crop Map")} icon={<Maximize size={14} />} size="md" okLabel={t("Resize")} onOk={apply} footerLeft={<span className="mono hint">{w}×{h} → {nw}×{nh}{preview ? t(" · offset {dx}, {dy}", { dx: preview.dx, dy: preview.dy }) : ""}</span>}>
      <div className="split" style={{ ["--split" as string]: "1fr" }}>
        <div className="stack">
          <Group title={t("New size")}>
            <div className="form">
              <Field label={t("Width")}><Select value={String(nw)} onChange={(e) => setNw(Number(e.target.value))} options={MAP_SIZES.map(String)} /></Field>
              <Field label={t("Height")}><Select value={String(nh)} onChange={(e) => setNh(Number(e.target.value))} options={MAP_SIZES.map(String)} /></Field>
              <Field label={t("Fill new area")}><Select value={String(terrain)} onChange={(e) => setTerrain(Number(e.target.value))} options={ts.terrain.map((t) => ({ value: String(t.id), label: t.name }))} /></Field>
            </div>
          </Group>
          <Group title={t("Anchor existing terrain")}>
            <div className="row" style={{ alignItems: "flex-start", gap: 14 }}>
              <div className="anchor">
                {ANCHORS.map((Icon, i) => (
                  <button key={i} className={anchor === i ? "selected" : ""} onClick={() => setAnchor(i)} title={translate(ANCHOR_NAMES[i])}><Icon size={12} /></button>
                ))}
              </div>
              <p className="hint">{t("Existing tiles, units and locations keep their position relative to the chosen edge or corner (whole tile pairs, so the offset is even). Content outside the new bounds is cropped.")}</p>
            </div>
          </Group>
        </div>
        <div className="stack">
          <Group title={t("Options")}>
            <div className="col" style={{ gap: 2 }}>
              <Check label={t("Clamp locations to new bounds")} checked={clamp} onChange={(e) => setClamp(e.target.checked)} />
            </div>
            <p className="hint" style={{ marginTop: 6 }}>{t("Locations are never removed, because triggers refer to them by slot. Anywhere is resized to cover the new map.")}</p>
          </Group>
          <Group title={t("What will happen")}>
            <ul className="hint" style={{ margin: 0, paddingLeft: 16 }}>
              {same && <li>{t("The size is unchanged; nothing will move.")}</li>}
              {!same && <li>{crops.length > 0 ? t("Cropped: {join}.", { join: crops.join(", ") }) : t("No units, sprites or doodads fall outside.")}</li>}
              {!same && preview && preview.locationsClamped > 0 && <li>{clamp ? t("{n, plural, one {# location hangs} other {# locations hang}} past the edge and will be pulled inside.", { n: preview.locationsClamped }) : t("{n, plural, one {# location hangs} other {# locations hang}} past the edge and will stay there.", { n: preview.locationsClamped })}</li>}
              {!same && (scenario.isom ? <li>{loaded ? t("ISOM will be rebuilt from the tiles.") : t("The tileset is not loaded, so ISOM will be the fill's lattice — run Rebuild ISOM afterwards.")}</li> : <li>{t("The map has no isometric terrain data (ISOM), and none will be made.")}</li>)}
              <li>{shared ? t("The map is shared, so this cannot be undone. Everyone's undo history starts again.") : t("Undo takes the whole resize back.")}</li>
            </ul>
          </Group>
        </div>
      </div>
    </DialogFrame>
  );
}

/* ── Map Revision ───────────────────────────────────────── */

/** Revision-specific section pairs: which of each the file carries says what other editors wrote. */
const REVISION_PAIRS: [string, string, string][] = [
  [msg("Strings"), "STR ", "STRx"],
  [msg("Unit settings"), "UNIS", "UNIx"],
  [msg("Upgrade settings"), "UPGS", "UPGx"],
  [msg("Technology settings"), "TECS", "TECx"],
  [msg("Upgrade restrictions"), "UPGR", "PUPx"],
  [msg("Technology restrictions"), "PTEC", "PTEx"],
  [msg("Player colours"), "COLR", "CRGB"],
];

/**
 * VER / TYPE, the string table's width and its text encoding. Changing the revision does
 * not convert the settings sections — a hybrid map legitimately carries both UNIS and
 * UNIx, and the settings dialogs write whichever the new revision reads the next time
 * they apply.
 */
export function MapRevisionDialog({ entry }: DialogProps) {
  const t = useT();
  const scenario = useAtomValue(scenarioAtom);
  useAtomValue(settingsRevisionAtom);
  const commit = useSetAtom(commitSettingsAtom);
  const [form, setForm] = useScenarioForm(scenario, (scn) => ({ v: mapVersionOf(scn.fileVersion), strx: scn.strings.extended, enc: scn.strings.encoding }));
  const v: MapVersion = form?.v ?? "broodwar";
  const strx = form?.strx ?? false;
  const enc: TextEncoding = form?.enc ?? "utf-8";
  // STRx is read by Remastered alone, and Remastered reads it as UTF-8.
  const setStrx = (on: boolean) => { if (form) setForm({ ...form, strx: on, enc: on ? "utf-8" : form.enc }); };
  const setEnc = (id: string) => { if (form && isTextEncoding(id)) setForm({ ...form, enc: id }); };
  const encodingOptions = TEXT_ENCODINGS.map((e) => ({ value: e.id, label: translate(e.label) }));
  // What the chosen encoding would write as '?', counted against the live table.
  const lost = useMemo(() => (scenario ? unencodableStrings({ ...scenario.strings, encoding: enc }) : []), [scenario, enc]);
  const opts: { id: MapVersion; hint: string }[] = [
    { id: "original", hint: t("original unit set only, no Brood War units") },
    { id: "hybrid", hint: t("loads in both StarCraft and Brood War, on a StarCraft tileset") },
    { id: "broodwar", hint: t("full Brood War unit set (recommended)") },
    { id: "remastered", hint: t("extended unit / string limits (STRx)") },
    // Offered only to keep a file that already is one: the editor does not make VER 64 maps.
    ...(scenario && mapVersionOf(scenario.fileVersion) === "remasteredHybrid" ? [{ id: "remasteredHybrid" as const, hint: t("Remastered only, read like a hybrid file, without Brood War") }] : []),
  ];
  // The two revisions whose STRx the game reads.
  const remastered = isRemasteredRevision(MAP_VERSIONS[v].ver);
  // A new map's CHK is empty until its first save; what it will write is in the dirty set.
  const has = (name: string) => (scenario?.chk.sections.some((s) => s.name === name) || scenario?.dirty.has(name)) ?? false;
  const pick = (id: MapVersion) => {
    if (!form) return;
    const on = isRemasteredRevision(MAP_VERSIONS[id].ver) && (strx || scenario?.strings.extended === false);
    setForm({ v: id, strx: on, enc: on && !strx ? "utf-8" : form.enc });
  };
  const apply = () => { if (scenario) { changeMapVersion(scenario, v, strx); setTextEncoding(scenario, remastered && strx ? "utf-8" : enc); commit(); } };

  if (!scenario) {
    return <DialogFrame dialogKey={entry.key} title={t("Map Revision")} icon={<ScrollText size={14} />} size="sm"><p className="hint">{t("Open or create a map first.")}</p></DialogFrame>;
  }

  return (
    <DialogFrame dialogKey={entry.key} title={t("Map Revision")} icon={<ScrollText size={14} />} size="sm" onOk={apply} showApply footerLeft={<span className="mono hint">VER {scenario.fileVersion} · {scenario.type} · {scenario.strings.extended ? "STRx" : "STR"} · {scenario.strings.encoding}</span>}>
      <Group title={t("Scenario version")}>
        <div className="col" style={{ gap: 6 }}>
          {opts.map((o) => {
            const m = MAP_VERSIONS[o.id];
            return (
              <label key={o.id} className="check" style={{ height: "auto", alignItems: "flex-start" }}>
                <input type="radio" name="rev" checked={v === o.id} onChange={() => pick(o.id)} style={{ marginTop: 3 }} />
                <span><div>{translate(m.label)} (.{m.extension})</div><div className="hint">VER {m.ver} · {m.type} · {o.hint}</div></span>
              </label>
            );
          })}
        </div>
      </Group>
      <Group title={t("String table")}>
        <Check label={t("Write the extended string table (STRx, 32-bit offsets)")} disabled={!remastered} checked={remastered && strx} onChange={(e) => setStrx(e.target.checked)} />
        <p className="hint" style={{ marginTop: 4 }}>
          {scenario.strings.extended && !remastered
            ? t("This file has an extended string table (STRx). Choosing a revision other than Remastered converts it back to STR, which cannot hold strings past 65535 or offsets past 64 KB.")
            : t("Only Remastered reads STRx. String numbers are the same in both tables, so triggers and locations keep pointing to the same text.")}
        </p>
        <div className="row" style={{ marginTop: 8 }}>
          <span>{t("Text encoding")}</span>
          <Select value={enc} options={encodingOptions} onChange={(e) => setEnc(e.target.value)} disabled={remastered && strx} style={{ flex: 1 }} />
        </div>
        <p className="hint" style={{ marginTop: 4 }}>
          {lost.length > 0
            ? t("{n, plural, one {# string uses} other {# strings use}} characters {encoding} cannot hold; they would be saved as '?'.", { n: lost.length, encoding: translate(textEncodingInfo(enc).label) })
            : t("The file does not say how its text is encoded, so this was guessed from its bytes. {hint}. Remastered reads each string as UTF-8 when it is valid UTF-8, otherwise as Korean, otherwise as Windows-1252. StarCraft 1.16.1 uses the code page of the computer it runs on.", { hint: translate(textEncodingInfo(enc).hint) })}
        </p>
      </Group>
      <Group title={t("In this file")}>
        <table className="table dense">
          <thead><tr><th></th><th>{t("Original")}</th><th>{t("Brood War")}</th></tr></thead>
          <tbody>
            {REVISION_PAIRS.map(([label, a, b]) => (
              <tr key={label}><td>{translate(label)}</td><td className={has(a) ? "" : "faint"}>{a.trim()}{has(a) ? "" : " —"}</td><td className={has(b) ? "" : "faint"}>{b}{has(b) ? "" : " —"}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="hint" style={{ marginTop: 6 }}>{t("Sections the editor does not model are written back unchanged, whatever the revision.")}</p>
      </Group>
    </DialogFrame>
  );
}

/* ── Symmetry ───────────────────────────────────────────── */

/** Tools ▸ Symmetry… lives in its own file (editor/symmetry.ts is the model); re-exported here so the registry's import stays put. */
export { SymmetryDialog } from "./SymmetryDialog";
export { CompareDialog } from "./CompareDialog";
