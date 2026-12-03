import { useMemo, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { FlaskConical, RotateCcw, Search, Swords, TrendingUp } from "lucide-react";
import { commitSettingsAtom, scenarioAtom, settingsRevisionAtom } from "../../atoms/documentAtoms";
import { displayColorHex } from "../../data/players";
import {
  RACE_LABEL, shownUnitGroups, TECH_RACE, techLabel, techTypeCount, unitLabel, UPGRADE_RACE, upgradeLabel, upgradeTypeCount, type RaceKey,
} from "../../data/units";
import { weaponName } from "../../data/weapons";
import { NO_UNIT, NO_WEAPON } from "../../formats/dat/dat";
import { gameDataSourceAtom } from "../../atoms/gameDataAtoms";
import {
  techRestrictionSections, techSettingsSections, unitSettingsSections, upgradeRestrictionSections, upgradeSettingsSections, type Scenario,
} from "../../formats/chk/scenario";
import {
  cloneTechRestrictions, cloneTechSettings, cloneUnitAvailability, cloneUnitSettings, cloneUpgradeRestrictions, cloneUpgradeSettings,
  defaultTechRestrictions, defaultTechSettings, defaultUnitAvailability, defaultUnitSettings, defaultUpgradeRestrictions, defaultUpgradeSettings,
  PLAYER_SLOTS, puniIndex, techIndex, techState, TECHS_BW, TECHS_ORIGINAL, UNIT_TYPES, upgradeIndex, upgradeLevels, UPGRADES_BW, UPGRADES_ORIGINAL,
} from "../../formats/chk/sections/settings";
import {
  applyTechSettings, applyUnitSettings, applyUpgradeSettings, readTechSettings, readUnitSettings, readUpgradeSettings, unitCustomName,
} from "../../editor/settings";
import { useScenarioForm } from "../../hooks/useScenarioForm";
import { useUnitAssets } from "../../hooks/useUnitAssets";
import { SpritePreview } from "../panels/UnitPreview";
import { Button, Check, Field, Group, ListBox, NumberInput, Select, TextInput } from "../ui";
import { ColorTextField, InlineString } from "../ui/ColorCodes";
import DialogFrame from "../ui/DialogFrame";
import type { DialogProps } from "./DialogHost";
import { msg, t, translate } from "../../i18n";

/* ── Shared pieces for the data dialogs ─────────────────── */

interface CatalogueItem { id: number; name: string; race: RaceKey | null; /** A heading of its own instead of the race's: a data set's entries past the map's settings. */ group?: string }
type CatalogueRow = { kind: "head"; label: string } | { kind: "item"; item: CatalogueItem };

/** Terran, Zerg, Protoss, then the ids nothing in the game refers to. */
const RACE_ORDER: readonly (RaceKey | null)[] = ["terran", "zerg", "protoss", null];

function catalogueRows(items: readonly CatalogueItem[], needle: string): CatalogueRow[] {
  const q = needle.trim().toLowerCase();
  const rows: CatalogueRow[] = [];
  const matches = (it: CatalogueItem) => !q || it.name.toLowerCase().includes(q) || String(it.id) === q;
  for (const race of RACE_ORDER) {
    const group = items.filter((it) => it.group === undefined && it.race === race && matches(it));
    if (group.length === 0) continue;
    rows.push({ kind: "head", label: race ? translate(RACE_LABEL[race]) : t("Unused") });
    for (const item of group) rows.push({ kind: "item", item });
  }
  for (const label of new Set(items.flatMap((it) => (it.group === undefined ? [] : [it.group])))) {
    const group = items.filter((it) => it.group === label && matches(it));
    if (group.length === 0) continue;
    rows.push({ kind: "head", label });
    for (const item of group) rows.push({ kind: "item", item });
  }
  return rows;
}

/** An id list grouped by race with a search box — the upgrade and technology catalogues. */
function CatalogueList({ items, selected, onSelect, placeholder }: { items: readonly CatalogueItem[]; selected: number; onSelect: (id: number) => void; placeholder: string }) {
  const [q, setQ] = useState("");
  const rows = useMemo(() => catalogueRows(items, q), [items, q]);
  return (
    <div className="col" style={{ minHeight: 0, height: "100%" }}>
      <div className="row">
        <Search size={12} className="faint" />
        <TextInput placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ListBox
        className="grow"
        items={rows}
        selected={rows.findIndex((r) => r.kind === "item" && r.item.id === selected)}
        onSelect={(_, r) => { if (r.kind === "item") onSelect(r.item.id); }}
        render={(r) => r.kind === "head"
          ? <span className="faint" style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: ".06em" }}>{translate(r.label)}</span>
          : <><span className="idx">{r.item.id}</span>{r.item.name}{r.item.race === null && r.item.group === undefined && <span className="badge" style={{ marginLeft: "auto" }}>{t("unused")}</span>}</>}
        style={{ flex: 1 }}
        empty={t("No match.")}
      />
    </div>
  );
}

function PlayerCell({ scenario, player }: { scenario: Scenario; player: number }) {
  return (
    <td style={{ width: 90 }}>
      <span className="row" style={{ gap: 6 }}>
        <span className="swatch" style={{ background: displayColorHex(scenario.playerColors, scenario.playerRgb, player), width: 10, height: 10 }} />
        {t("Player {v}", { v: player + 1 })}
      </span>
    </td>
  );
}

function raceOf(race: RaceKey | null): string {
  return race ? translate(RACE_LABEL[race]) : t("unused id");
}

const FRAMES_HINT = msg("Game frames: about 24 per second on Fastest, 15 on Normal.");

/* ── Unit Settings ──────────────────────────────────────── */

interface UnitItem { id: number; name: string; group: string; race: RaceKey }

/**
 * Every unit type in palette order, with its group for the list's section labels — the
 * data set's own types past 228 last. Built when asked rather than once at import, because
 * the names follow the loaded data set.
 */
const unitItems = (dataSet: string): UnitItem[] => shownUnitGroups(dataSet).flatMap((g) => g.units.map((id) => ({ id, name: unitLabel(id), group: g.key, race: g.race })));

function UnitList({ selected, onSelect, dataSet }: { selected: number; onSelect: (id: number) => void; dataSet: string }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return unitItems(dataSet).filter((u) => !needle || u.name.toLowerCase().includes(needle) || String(u.id) === needle);
  }, [q, dataSet]);
  return (
    <div className="col" style={{ minHeight: 0, height: "100%" }}>
      <div className="row">
        <Search size={12} className="faint" />
        <TextInput placeholder={t("Find unit… (name or id)")} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ListBox className="grow" items={filtered} selected={filtered.findIndex((u) => u.id === selected)} onSelect={(_, u) => onSelect(u.id)} render={(u) => <><span className="idx">{u.id}</span>{u.name}</>} style={{ flex: 1 }} />
    </div>
  );
}

type Availability = "default" | "enabled" | "disabled";
const AVAILABILITY_OPTS: { value: Availability; label: string }[] = [
  { value: "default", label: msg("Default") },
  { value: "enabled", label: msg("Enabled") },
  { value: "disabled", label: msg("Disabled") },
];

/**
 * UNIS / UNIx and PUNI, edited on working copies and installed as one transaction.
 * A type on "use default" shows its units.dat / weapons.dat numbers greyed; unticking it
 * seeds the row from those so the file gets real values rather than zeros (StarEdit's
 * behaviour). Weapon damage is per weapon, not per unit, so two types sharing a weapon
 * share the row.
 */
export function UnitSettingsDialog({ entry }: DialogProps) {
  const scenario = useAtomValue(scenarioAtom);
  useAtomValue(settingsRevisionAtom);
  const commit = useSetAtom(commitSettingsAtom);
  const { loaded: assets } = useUnitAssets();
  const dataSet = useAtomValue(gameDataSourceAtom)?.profile.name ?? "";
  const [sel, setSel] = useState(0);
  const [state, setState, guard] = useScenarioForm(scenario, (scn) => ({ ...readUnitSettings(scn), names: new Map<number, string>() }));
  const [, bump] = useState(0); // the copies are typed arrays edited in place

  if (!scenario || !state) {
    return <DialogFrame dialogKey={entry.key} title={t("Unit Settings")} icon={<Swords size={14} />} size="sm"><p className="hint">{t("Open or create a map first.")}</p></DialogFrame>;
  }

  const { settings, availability, names } = state;
  const setNames = (next: Map<number, string>) => setState({ ...state, names: next });
  const dat = assets?.units ?? null;
  const weapons = assets?.weapons ?? null;
  const useDefault = settings.useDefault[sel] !== 0;
  const edit = (fn: () => void) => { fn(); bump((n) => n + 1); guard.touch(); };

  const defaults = {
    hp: dat ? Math.floor(dat.hitPoints[sel] / 256) : 0,
    shields: dat && dat.shieldEnable[sel] ? dat.shieldAmount[sel] : 0,
    armor: dat ? dat.armor[sel] : 0,
    build: dat ? dat.buildTime[sel] : 0,
    minerals: dat ? dat.mineralCost[sel] : 0,
    gas: dat ? dat.vespeneCost[sel] : 0,
  };
  // A turreted vehicle's weapons are on the turret subunit (Siege Tank → Siege Tank Turret); show them here as StarEdit does.
  const turret = dat && dat.groundWeapon[sel] === NO_WEAPON && dat.airWeapon[sel] === NO_WEAPON && dat.subunit[sel] < NO_UNIT ? dat.subunit[sel] : -1;
  const armed = turret >= 0 ? turret : sel;
  const ground = dat ? dat.groundWeapon[armed] : NO_WEAPON;
  const air = dat ? dat.airWeapon[armed] : NO_WEAPON;
  const weaponRows = [{ label: t("Ground"), id: ground }, { label: t("Air"), id: air }].filter((w, i, all) => w.id < NO_WEAPON && all.findIndex((o) => o.id === w.id) === i);

  const setDefault = (on: boolean) => edit(() => {
    settings.useDefault[sel] = on ? 1 : 0;
    if (on || !dat) return;
    // A row that was never edited is all zeros: seed it from the dat so the file says what the game would have used.
    if (settings.hitPoints[sel] === 0 && settings.buildTime[sel] === 0 && settings.mineralCost[sel] === 0) {
      settings.hitPoints[sel] = dat.hitPoints[sel];
      settings.shields[sel] = dat.shieldEnable[sel] ? dat.shieldAmount[sel] : 0;
      settings.armor[sel] = dat.armor[sel];
      settings.buildTime[sel] = dat.buildTime[sel];
      settings.mineralCost[sel] = dat.mineralCost[sel];
      settings.gasCost[sel] = dat.vespeneCost[sel];
    }
    if (weapons) {
      for (const w of weaponRows) {
        if (settings.weaponDamage[w.id] === 0 && settings.weaponBonus[w.id] === 0) {
          settings.weaponDamage[w.id] = weapons.damage[w.id];
          settings.weaponBonus[w.id] = weapons.bonus[w.id];
        }
      }
    }
  });

  const shown = (key: "hitPoints" | "shields" | "armor" | "buildTime" | "mineralCost" | "gasCost", def: number) => {
    if (useDefault) return def;
    return key === "hitPoints" ? Math.floor(settings.hitPoints[sel] / 256) : settings[key][sel];
  };
  const number = (label: string, key: "hitPoints" | "shields" | "armor" | "buildTime" | "mineralCost" | "gasCost", def: number, max: number, unit?: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <NumberInput value={shown(key, def)} onChange={(v) => edit(() => { if (key === "hitPoints") settings.hitPoints[sel] = v * 256; else settings[key][sel] = v; })} min={0} max={max} unit={unit} disabled={useDefault} />
    </Field>
  );

  const availabilityOf = (player: number): Availability => {
    const i = puniIndex(player, sel);
    return availability.playerUsesDefault[i] ? "default" : availability.playerAvailable[i] ? "enabled" : "disabled";
  };
  const setAvailability = (player: number, v: Availability) => edit(() => {
    const i = puniIndex(player, sel);
    availability.playerUsesDefault[i] = v === "default" ? 1 : 0;
    if (v !== "default") availability.playerAvailable[i] = v === "enabled" ? 1 : 0;
  });

  const customName = names.get(sel) ?? unitCustomName(scenario, sel);
  const resetAll = () => setState({ settings: defaultUnitSettings(), availability: defaultUnitAvailability(), names: new Map(Array.from({ length: settings.nameIndex.length }, (_, id) => [id, ""])) });
  const apply = () => {
    applyUnitSettings(scenario, cloneUnitSettings(settings), cloneUnitAvailability(availability), names);
    setState({ ...state, names: new Map() });
    commit();
  };

  const race = unitItems(dataSet).find((u) => u.id === sel)?.race;
  // A type past the game's 228 is placed like any other, but the CHK's settings sections hold 228 rows.
  const unsettable = sel >= UNIT_TYPES;
  const sections = [...unitSettingsSections(scenario), "PUNI"].map((n) => n.trim()).join(" + ");

  return (
    <DialogFrame
      dialogKey={entry.key}
      title={t("Unit Settings")}
      icon={<Swords size={14} />}
      size="xl"
      tall
      showApply
      onOk={apply}
      guard={guard}
      footerLeft={<div className="row"><Button size="sm" onClick={resetAll} title={t("Reset every unit type to its units.dat defaults, and every player to the global availability")}><RotateCcw size={11} /> {" "}{t("Reset all to defaults")}</Button><span className="mono hint">{t("writes {sections}", { sections })}</span></div>}
    >
      <div className="split" style={{ ["--split" as string]: "260px" }}>
        <UnitList selected={sel} onSelect={setSel} dataSet={dataSet} />
        <div className="col" style={{ gap: 12, overflow: "auto" }}>
          <div className="unit-header">
            <div className="unit-frame" title={t("Drawn in Player 1's colour")}>
              <SpritePreview kind="unit" id={sel} owner={0} colors={scenario.playerColors} rgb={scenario.playerRgb} size={64} />
            </div>
            <div className="col" style={{ gap: 2, flex: 1 }}>
              {/* A custom name is an ordinary string, so it may carry colour codes. */}
              <span className="title"><InlineString text={customName || unitLabel(sel)} /></span>
              <span className="hint">{t("{unitName} · id {sel}", { unitName: unitLabel(sel), sel })}{race ? ` · ${translate(RACE_LABEL[race])}` : ""}{customName ? t(" · custom name") : ""}</span>
            </div>
            {!unsettable && <Check label={t("Use default unit settings")} checked={useDefault} onChange={(e) => setDefault(e.target.checked)} />}
          </div>
          {unsettable ? <p className="hint">{t("No per-map settings for this unit: a map's settings cover the game's 228 unit types.")}</p> : <>
          <div className="split" style={{ ["--split" as string]: "1fr", flex: "none" }}>
            <Group title={t("Vitals")}>
              <div className="form">
                {number(t("Hit points"), "hitPoints", defaults.hp, 0xffffff, undefined, t("Stored ×256; whole points are shown."))}
                {number(t("Shield points"), "shields", defaults.shields, 0xffff)}
                {number(t("Armor"), "armor", defaults.armor, 255)}
                {number(t("Build time"), "buildTime", defaults.build, 0xffff, "frames", t("About 24 frames per second on Fastest, 15 on Normal."))}
              </div>
            </Group>
            <Group title={t("Cost")}>
              <div className="form">
                {number(t("Minerals"), "mineralCost", defaults.minerals, 0xffff)}
                {number(t("Vespene gas"), "gasCost", defaults.gas, 0xffff)}
                <Field label={t("Custom name")} hint={t("Empty for the game's own name. The game reads it only when the type does not use the default settings.")}>
                  <ColorTextField placeholder={unitLabel(sel)} value={customName} onChange={(v) => setNames(new Map(names).set(sel, v))} />
                </Field>
              </div>
            </Group>
          </div>
          <Group title={t("Weapons")}>
            {weaponRows.length === 0 ? (
              <p className="hint">{dat ? t("This type has no weapon.") : t("Unit data is not installed, so the type's weapons are unknown.")}</p>
            ) : (
              <table className="table dense">
                <thead><tr><th>{t("Weapon")}</th><th style={{ width: 130 }}>{t("Damage")}</th><th style={{ width: 130 }}>{t("Upgrade bonus")}</th></tr></thead>
                <tbody>
                  {weaponRows.map((w) => (
                    <tr key={w.id}>
                      <td>{w.label}: {weaponName(w.id)} <span className="faint">#{w.id}{turret >= 0 ? t(" · on {unitName}", { unitName: unitLabel(turret) }) : ""}</span></td>
                      <td><NumberInput value={useDefault ? (weapons?.damage[w.id] ?? 0) : settings.weaponDamage[w.id]} onChange={(v) => edit(() => { settings.weaponDamage[w.id] = v; })} min={0} max={0xffff} disabled={useDefault} /></td>
                      <td><NumberInput value={useDefault ? (weapons?.bonus[w.id] ?? 0) : settings.weaponBonus[w.id]} onChange={(v) => edit(() => { settings.weaponBonus[w.id] = v; })} min={0} max={0xffff} disabled={useDefault} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {weaponRows.length > 0 && <p className="hint" style={{ marginTop: 6 }}>{t("Damage is stored per weapon: every type that fires this weapon shares the row.")}{weapons ? "" : t(" weapons.dat is not installed, so defaults show as 0 — install the game data again (Help ▸ Game Data…).")}</p>}
          </Group>
          <Group title={t("Availability")} flush>
            <div className="row" style={{ padding: "6px 8px 2px" }}>
              <Check label={t("Available by default")} title={t("PUNI global default for this type — what every player on 'Default' gets")} checked={availability.defaultAvailable[sel] !== 0} onChange={(e) => edit(() => { availability.defaultAvailable[sel] = e.target.checked ? 1 : 0; })} />
            </div>
            <div className="listbox" style={{ border: "none", boxShadow: "none", maxHeight: 190 }}>
              <table className="table dense">
                <tbody>
                  {Array.from({ length: PLAYER_SLOTS }, (_, i) => (
                    <tr key={i}>
                      <td style={{ width: 90 }}><span className="row" style={{ gap: 6 }}><span className="swatch" style={{ background: displayColorHex(scenario.playerColors, scenario.playerRgb, i), width: 10, height: 10 }} />{t("Player {v}", { v: i + 1 })}</span></td>
                      <td><Select value={availabilityOf(i)} onChange={(e) => setAvailability(i, e.target.value as Availability)} options={AVAILABILITY_OPTS} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Group>
          </>}
        </div>
      </div>
    </DialogFrame>
  );
}

/* ── Upgrade Settings ───────────────────────────────────── */

/** Built per render: the names follow the loaded data set. */
const upgradeItems = (dataSet: string): CatalogueItem[] => Array.from({ length: upgradeTypeCount() }, (_, id) => ({
  id, name: upgradeLabel(id), race: UPGRADE_RACE[id] ?? null, ...(id >= UPGRADES_BW ? { group: dataSet } : {}),
}));
const UPGRADE_COST_ROWS = [
  { label: msg("Minerals"), base: "mineralCost", factor: "mineralFactor", datBase: "mineralCost", datFactor: "mineralFactor" },
  { label: msg("Vespene gas"), base: "gasCost", factor: "gasFactor", datBase: "vespeneCost", datFactor: "vespeneFactor" },
  { label: msg("Research time"), base: "timeCost", factor: "timeFactor", datBase: "timeCost", datFactor: "timeFactor" },
] as const;

/** A start / max pair kept ordered: raising start lifts max, lowering max drops start. */
function clampLevels(start: number, max: number, key: "start" | "max", v: number): { start: number; max: number } {
  return key === "start" ? { start: v, max: Math.max(max, v) } : { start: Math.min(start, v), max: v };
}

/**
 * UPGS / UPGx and UPGR / PUPx, edited on working copies and installed as one transaction.
 * An upgrade on "use default" shows its upgrades.dat costs greyed; unticking it seeds the row
 * from them. Levels are per player over a default pair, like Unit Settings' availability.
 */
export function UpgradeSettingsDialog({ entry }: DialogProps) {
  const scenario = useAtomValue(scenarioAtom);
  useAtomValue(settingsRevisionAtom);
  const commit = useSetAtom(commitSettingsAtom);
  const { loaded: assets } = useUnitAssets();
  const dataSet = useAtomValue(gameDataSourceAtom)?.profile.name ?? "";
  const [sel, setSel] = useState(0);
  const [state, setState, guard] = useScenarioForm(scenario, readUpgradeSettings);
  const [, bump] = useState(0); // the copies are typed arrays edited in place

  if (!scenario || !state) {
    return <DialogFrame dialogKey={entry.key} title={t("Upgrade Settings")} icon={<TrendingUp size={14} />} size="sm"><p className="hint">{t("Open or create a map first.")}</p></DialogFrame>;
  }

  const { settings, restrictions } = state;
  const dat = assets?.upgrades ?? null;
  const useDefault = settings.useDefault[sel] !== 0;
  const edit = (fn: () => void) => { fn(); bump((n) => n + 1); guard.touch(); };
  // A file of an original revision with no Brood War tables has nowhere to keep these.
  const beyondOriginal = !upgradeSettingsSections(scenario).includes("UPGx") && sel >= UPGRADES_ORIGINAL;
  // A data set's upgrades past the game's 61 are listed by name, but the CHK's settings sections hold 61 rows.
  const unsettable = sel >= UPGRADES_BW;

  const setDefault = (on: boolean) => edit(() => {
    settings.useDefault[sel] = on ? 1 : 0;
    if (on || !dat) return;
    // A row nobody edited is all zeros: seed it from the dat so the file says what the game would have used.
    if (UPGRADE_COST_ROWS.every((r) => settings[r.base][sel] === 0 && settings[r.factor][sel] === 0)) {
      for (const r of UPGRADE_COST_ROWS) {
        settings[r.base][sel] = dat[r.datBase][sel];
        settings[r.factor][sel] = dat[r.datFactor][sel];
      }
    }
  });

  const setLevel = (player: number | "default", key: "start" | "max", v: number) => edit(() => {
    if (player === "default") {
      const next = clampLevels(restrictions.defaultStart[sel], restrictions.defaultMax[sel], key, v);
      restrictions.defaultStart[sel] = next.start;
      restrictions.defaultMax[sel] = next.max;
    } else {
      const i = upgradeIndex(player, sel);
      const next = clampLevels(restrictions.playerStart[i], restrictions.playerMax[i], key, v);
      restrictions.playerStart[i] = next.start;
      restrictions.playerMax[i] = next.max;
    }
  });
  const setUsesDefault = (player: number, on: boolean) => edit(() => {
    const i = upgradeIndex(player, sel);
    restrictions.playerUsesDefault[i] = on ? 1 : 0;
    // Coming off the default, start from what the default said rather than a stale row.
    if (!on) { restrictions.playerStart[i] = restrictions.defaultStart[sel]; restrictions.playerMax[i] = restrictions.defaultMax[sel]; }
  });

  const resetAll = () => setState({ settings: defaultUpgradeSettings(), restrictions: defaultUpgradeRestrictions() });
  const apply = () => {
    applyUpgradeSettings(scenario, cloneUpgradeSettings(settings), cloneUpgradeRestrictions(restrictions));
    commit();
  };

  const sections = [...upgradeSettingsSections(scenario), ...upgradeRestrictionSections(scenario)].map((n) => n.trim()).join(" + ");
  const levelInput = (value: number, onChange: (v: number) => void, disabled: boolean) => (
    <NumberInput value={value} onChange={onChange} min={0} max={255} disabled={disabled} />
  );

  return (
    <DialogFrame
      dialogKey={entry.key}
      title={t("Upgrade Settings")}
      icon={<TrendingUp size={14} />}
      size="xl"
      tall
      showApply
      onOk={apply}
      guard={guard}
      footerLeft={<div className="row"><Button size="sm" onClick={resetAll} title={t("Reset every upgrade to its upgrades.dat costs, and every player to the default levels")}><RotateCcw size={11} /> {" "}{t("Reset all to defaults")}</Button><span className="mono hint">{t("writes {sections}", { sections })}</span></div>}
    >
      <div className="split" style={{ ["--split" as string]: "260px" }}>
        <CatalogueList items={upgradeItems(dataSet)} selected={sel} onSelect={setSel} placeholder={t("Find upgrade… (name or id)")} />
        <div className="col" style={{ gap: 12, overflow: "auto" }}>
          <div className="unit-header">
            <div className="col" style={{ gap: 2, flex: 1 }}>
              <span className="title">{upgradeLabel(sel)}</span>
              <span className="hint">id {sel}{unsettable ? "" : ` · ${raceOf(UPGRADE_RACE[sel])}`}{dat && dat.broodWar[sel] ? t(" · Brood War") : ""}{dat ? t(" · {v, plural, one {# level} other {# levels}} in the game", { v: dat.maxRepeats[sel] }) : ""}</span>
            </div>
            {!unsettable && <Check label={t("Use default upgrade settings")} checked={useDefault} onChange={(e) => setDefault(e.target.checked)} />}
          </div>
          {unsettable ? <p className="hint">{t("No per-map settings for this upgrade: a map's settings cover the game's {v} upgrades.", { v: UPGRADES_BW })}</p> : <>
          {beyondOriginal && <p className="hint">{t("Only the Brood War tables (UPGx / PUPx) hold upgrades past #{v}, and this map has none, so these settings are not saved. A hybrid or Brood War revision keeps them.", { v: UPGRADES_ORIGINAL - 1 })}</p>}
          <Group title={t("Cost")}>
            <table className="table dense">
              <thead><tr><th></th><th style={{ width: 150 }}>{t("Base")}</th><th style={{ width: 150 }}>{t("Factor (per level)")}</th></tr></thead>
              <tbody>
                {UPGRADE_COST_ROWS.map((r) => (
                  <tr key={r.base}>
                    <td>{translate(r.label)}{r.base === "timeCost" && <span className="faint"> {t("(frames)")}</span>}</td>
                    <td><NumberInput value={useDefault ? (dat?.[r.datBase][sel] ?? 0) : settings[r.base][sel]} onChange={(v) => edit(() => { settings[r.base][sel] = v; })} min={0} max={0xffff} disabled={useDefault} /></td>
                    <td><NumberInput value={useDefault ? (dat?.[r.datFactor][sel] ?? 0) : settings[r.factor][sel]} onChange={(v) => edit(() => { settings[r.factor][sel] = v; })} min={0} max={0xffff} disabled={useDefault} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hint" style={{ marginTop: 6 }}>{t("Each level costs the base plus the factor for every level already researched. {FRAMES_HINT}", { FRAMES_HINT: translate(FRAMES_HINT) })}{dat ? "" : t(" upgrades.dat is not installed, so defaults show as 0 — install the game data again (Help ▸ Game Data…).")}</p>
          </Group>
          <Group title={t("Levels per player")} flush>
            <div className="listbox" style={{ border: "none", boxShadow: "none", maxHeight: 300 }}>
              <table className="table dense">
                <thead><tr><th>{t("Player")}</th><th style={{ width: 80 }}>{t("Default")}</th><th style={{ width: 120 }}>{t("Start level")}</th><th style={{ width: 120 }}>{t("Max level")}</th></tr></thead>
                <tbody>
                  <tr>
                    <td><strong>{t("Default")}</strong> <span className="faint">{t("for every player on Default")}</span></td>
                    <td className="faint">—</td>
                    <td>{levelInput(restrictions.defaultStart[sel], (v) => setLevel("default", "start", v), false)}</td>
                    <td>{levelInput(restrictions.defaultMax[sel], (v) => setLevel("default", "max", v), false)}</td>
                  </tr>
                  {Array.from({ length: PLAYER_SLOTS }, (_, p) => {
                    const i = upgradeIndex(p, sel);
                    const onDefault = restrictions.playerUsesDefault[i] !== 0;
                    const shown = upgradeLevels(restrictions, p, sel);
                    return (
                      <tr key={p}>
                        <PlayerCell scenario={scenario} player={p} />
                        <td><Check label="" checked={onDefault} onChange={(e) => setUsesDefault(p, e.target.checked)} /></td>
                        <td>{levelInput(shown.start, (v) => setLevel(p, "start", v), onDefault)}</td>
                        <td>{levelInput(shown.max, (v) => setLevel(p, "max", v), onDefault)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Group>
          </>}
        </div>
      </div>
    </DialogFrame>
  );
}

/* ── Technology Settings ────────────────────────────────── */

const techItems = (dataSet: string): CatalogueItem[] => Array.from({ length: techTypeCount() }, (_, id) => ({
  id, name: techLabel(id), race: TECH_RACE[id] ?? null, ...(id >= TECHS_BW ? { group: dataSet } : {}),
}));
const TECH_COST_ROWS = [
  { label: msg("Minerals"), key: "mineralCost", dat: "mineralCost" },
  { label: msg("Vespene gas"), key: "gasCost", dat: "vespeneCost" },
  { label: msg("Research time"), key: "researchTime", dat: "researchTime", unit: "frames" },
  { label: msg("Energy cost"), key: "energyCost", dat: "energyCost" },
] as const;

type TechAvailability = "default" | "available" | "researched" | "disabled";
const TECH_AVAILABILITY_OPTS: { value: TechAvailability; label: string }[] = [
  { value: "default", label: msg("Default") },
  { value: "available", label: msg("Available") },
  { value: "researched", label: msg("Researched") },
  { value: "disabled", label: msg("Disabled") },
];

/** TECS / TECx and PTEC / PTEx, the same transaction shape as Upgrade Settings. */
export function TechSettingsDialog({ entry }: DialogProps) {
  const scenario = useAtomValue(scenarioAtom);
  useAtomValue(settingsRevisionAtom);
  const commit = useSetAtom(commitSettingsAtom);
  const { loaded: assets } = useUnitAssets();
  const dataSet = useAtomValue(gameDataSourceAtom)?.profile.name ?? "";
  const [sel, setSel] = useState(0);
  const [state, setState, guard] = useScenarioForm(scenario, readTechSettings);
  const [, bump] = useState(0);

  if (!scenario || !state) {
    return <DialogFrame dialogKey={entry.key} title={t("Technology Settings")} icon={<FlaskConical size={14} />} size="sm"><p className="hint">{t("Open or create a map first.")}</p></DialogFrame>;
  }

  const { settings, restrictions } = state;
  const dat = assets?.techs ?? null;
  const useDefault = settings.useDefault[sel] !== 0;
  const edit = (fn: () => void) => { fn(); bump((n) => n + 1); guard.touch(); };
  const beyondOriginal = !techSettingsSections(scenario).includes("TECx") && sel >= TECHS_ORIGINAL;
  const unsettable = sel >= TECHS_BW;

  const setDefault = (on: boolean) => edit(() => {
    settings.useDefault[sel] = on ? 1 : 0;
    if (on || !dat) return;
    if (TECH_COST_ROWS.every((r) => settings[r.key][sel] === 0)) {
      for (const r of TECH_COST_ROWS) settings[r.key][sel] = dat[r.dat][sel];
    }
  });

  const availabilityOf = (player: number): TechAvailability => {
    const i = techIndex(player, sel);
    if (restrictions.playerUsesDefault[i]) return "default";
    const { available, researched } = techState(restrictions, player, sel);
    return researched ? "researched" : available ? "available" : "disabled";
  };
  const setAvailability = (player: number, v: TechAvailability) => edit(() => {
    const i = techIndex(player, sel);
    restrictions.playerUsesDefault[i] = v === "default" ? 1 : 0;
    if (v === "default") return;
    restrictions.playerAvailable[i] = v === "disabled" ? 0 : 1;
    restrictions.playerResearched[i] = v === "researched" ? 1 : 0;
  });

  const resetAll = () => setState({ settings: defaultTechSettings(), restrictions: defaultTechRestrictions() });
  const apply = () => {
    applyTechSettings(scenario, cloneTechSettings(settings), cloneTechRestrictions(restrictions));
    commit();
  };

  const sections = [...techSettingsSections(scenario), ...techRestrictionSections(scenario)].map((n) => n.trim()).join(" + ");

  return (
    <DialogFrame
      dialogKey={entry.key}
      title={t("Technology Settings")}
      icon={<FlaskConical size={14} />}
      size="xl"
      tall
      showApply
      onOk={apply}
      guard={guard}
      footerLeft={<div className="row"><Button size="sm" onClick={resetAll} title={t("Reset every ability to its techdata.dat costs, and every player to the default availability")}><RotateCcw size={11} /> {" "}{t("Reset all to defaults")}</Button><span className="mono hint">{t("writes {sections}", { sections })}</span></div>}
    >
      <div className="split" style={{ ["--split" as string]: "260px" }}>
        <CatalogueList items={techItems(dataSet)} selected={sel} onSelect={setSel} placeholder={t("Find technology… (name or id)")} />
        <div className="col" style={{ gap: 12, overflow: "auto" }}>
          <div className="unit-header">
            <div className="col" style={{ gap: 2, flex: 1 }}>
              <span className="title">{techLabel(sel)}</span>
              <span className="hint">id {sel}{unsettable ? "" : ` · ${raceOf(TECH_RACE[sel])}`}{dat && dat.broodWar[sel] ? t(" · Brood War") : ""}</span>
            </div>
            {!unsettable && <Check label={t("Use default technology settings")} checked={useDefault} onChange={(e) => setDefault(e.target.checked)} />}
          </div>
          {unsettable ? <p className="hint">{t("No per-map settings for this technology: a map's settings cover the game's {v} technologies.", { v: TECHS_BW })}</p> : <>
          {beyondOriginal && <p className="hint">{t("Only the Brood War tables (TECx / PTEx) hold abilities past #{v}, and this map has none, so these settings are not saved. A hybrid or Brood War revision keeps them.", { v: TECHS_ORIGINAL - 1 })}</p>}
          <Group title={t("Cost")}>
            <div className="form" style={{ gridTemplateColumns: "max-content 160px max-content 160px" }}>
              {TECH_COST_ROWS.map((r) => (
                <Field key={r.key} label={translate(r.label)}>
                  <NumberInput value={useDefault ? (dat?.[r.dat][sel] ?? 0) : settings[r.key][sel]} onChange={(v) => edit(() => { settings[r.key][sel] = v; })} min={0} max={0xffff} disabled={useDefault} unit={"unit" in r ? r.unit : undefined} />
                </Field>
              ))}
            </div>
            <p className="hint" style={{ marginTop: 6 }}>{t("Energy is what a cast costs once researched. {FRAMES_HINT}", { FRAMES_HINT: translate(FRAMES_HINT) })}{dat ? "" : t(" techdata.dat is not installed, so defaults show as 0 — install the game data again (Help ▸ Game Data…).")}</p>
          </Group>
          <Group title={t("Availability")} flush>
            <div className="row" style={{ padding: "6px 8px 2px", gap: 14 }}>
              <Check label={t("Available by default")} title={t("PTEC / PTEx global default — what every player on 'Default' may research")} checked={restrictions.defaultAvailable[sel] !== 0} onChange={(e) => edit(() => { restrictions.defaultAvailable[sel] = e.target.checked ? 1 : 0; })} />
              <Check label={t("Researched by default")} title={t("Every player on 'Default' starts the game with it")} checked={restrictions.defaultResearched[sel] !== 0} onChange={(e) => edit(() => { restrictions.defaultResearched[sel] = e.target.checked ? 1 : 0; })} />
            </div>
            <div className="listbox" style={{ border: "none", boxShadow: "none", maxHeight: 300 }}>
              <table className="table dense">
                <tbody>
                  {Array.from({ length: PLAYER_SLOTS }, (_, p) => (
                    <tr key={p}>
                      <PlayerCell scenario={scenario} player={p} />
                      <td><Select value={availabilityOf(p)} onChange={(e) => setAvailability(p, e.target.value as TechAvailability)} options={TECH_AVAILABILITY_OPTS} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Group>
          </>}
        </div>
      </div>
    </DialogFrame>
  );
}
