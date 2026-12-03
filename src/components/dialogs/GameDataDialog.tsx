import { useEffect, useRef, useState } from "react";
import { useAtomValue, useSetAtom, useStore } from "jotai";
import { AlertTriangle, Download, FolderOpen, HardDrive, Layers, Search, Trash2 } from "lucide-react";
import { gameDataRevisionAtom, gameDataSourceAtom } from "../../atoms/gameDataAtoms";
import { closeDialogAtom, pushToastAtom } from "../../atoms/uiAtoms";
import { desktopBridge, type DesktopLocateResult } from "../../app/desktop";
import { isGameArchive, madeWithoutPatch } from "../../gamedata/archives";
import { storedCopy } from "../../gamedata/store";
import { pickedDataSet } from "../../gamedata/modInput";
import { applyDataSetTerrain, keepDataSetTerrain } from "../../services/dataSetTerrain";
import { hostTerms } from "../../app/platform";
import {
  ARCHIVE_NAMES, BLIZZARD_ZIP_URL, installFromFiles, installFromRemastered, installFromZipUrl, isRemasteredFolder, PATCH_NAME, pickArchives,
  type InstallProgress, type RemasteredFolder,
} from "../../gamedata/install";
import { DEFAULT_PROFILE, isDefaultProfile, profileIdFrom, type GameDataProfile } from "../../gamedata/profiles";
import { isRemasteredOrigin, REMASTERED_PROFILE } from "../../gamedata/profiles";
import { adoptStoredCopy, resetAssetSource, resolveAssetSource, summaryText, type AssetSource } from "../../gamedata/source";
import { adoptSource, installDataSetInto, installRemasteredInto, listDataSets, removeDataSet, sameFiles, switchDataSet, turnOnRemasteredGraphics } from "../../services/gameData";
import { Button, Check, Group, TextInput } from "../ui";
import DialogFrame from "../ui/DialogFrame";
import type { DialogProps } from "./DialogHost";
import { t } from "../../i18n";

/**
 * Help ▸ Game Data…: where the graphics come from, and — only when there are none — the
 * two ways to get them.
 *
 * The dialog used to list every route the editor knows at all times: pick the archives,
 * pick a folder, search the disk, or type a web address, whether or not any of it was
 * needed. It shows one thing at a time now, and the two states are shaped differently.
 *
 * With data in place it is a status line ("Now") and a way to remove the copy. Without, it
 * is a *prompt*: the state line is replaced by a caution notice, because an editor that
 * draws flat colours and coloured markers looks broken rather than unconfigured, and the
 * one thing the user has to know is that something is missing and one click fixes it. The
 * routes are then weighted rather than listed side by side. The user's own StarCraft folder
 * (classic or Remastered; on the desktop, the search of the disk first) is the card with the
 * large button, since only an installation gives everything — the editor's graphics, and the
 * files the play page plays and shows replays from. Blizzard's free StarEdit download is the
 * quieter alternative under it, for someone without the game: it is enough to edit and to
 * watch replays, and the play page will not start a game from it (the user's rule,
 * 2026-10-15). Picking StarDat.mpq and BrooDat.mpq by hand is the last, smallest way. The footer
 * says "Continue without graphics" while there are none, so leaving is a choice made
 * rather than a dialog dismissed.
 *
 * It opens on its own after the splash when the preload found nothing (`payload.auto`), and
 * in that case closes itself once something has been installed — the whole of it is then a
 * prompt, a button, a progress bar, and the editor drawing real terrain behind it.
 *
 * Under that is *Data sets* (`gamedata/profiles.ts`): the game's own files and any mod's
 * installed beside them, one in use at a time. The list only appears once there is a
 * second set or the user asks to add one, so a user with the game's data alone never sees
 * it; adding one is a name and a folder — the mod's files with the game's two archives
 * among them — and the rest goes through `services/gameData.ts`, as a plugin's
 * `api.gameData.install` does.
 *
 * A StarCraft: Remastered installation is a folder with no archives in it
 * (`gamedata/remastered.ts`), and it comes in at both ends. With no data, the folder
 * button takes it as it takes a 1.16 folder and it becomes the game's own copy. With data
 * already in place it is offered under *Data sets* and installed beside the copy that is
 * there, because its tile tables are longer — the tiles Remastered added — and someone
 * with the 1.16 files has no other way to them short of removing what they have.
 */

interface Busy {
  fraction: number;
  label: string;
}

/** What the dialog says under the current source. */
function explain(source: AssetSource | null): string {
  if (!source) return t("Still looking.");
  switch (source.kind) {
    case "bundled": return source.desktop ? t("Extracted into the app's data folder from your StarCraft installation.") : t("The graphics ship with this build.");
    case "stored": return t("Terrain and units are drawn from this copy, and it is kept for next time.");
    case "reader": return t("These files are read from a folder, or supplied by a plugin, when they are needed. Nothing is kept for next time.");
    case "none": return t("The editor is running without Blizzard’s graphics, so terrain is drawn in flat colours and units as markers.");
  }
}

export function GameDataDialog({ entry }: DialogProps) {
  const close = useSetAtom(closeDialogAtom);
  const source = useAtomValue(gameDataSourceAtom);
  /** The handle of the "it opened itself, now it can go" timer, so unmounting cancels it. */
  const leaving = useRef<number | null>(null);
  const auto = entry.payload?.auto === true;
  const have = source !== null && source.kind !== "none";
  useEffect(() => () => { if (leaving.current) window.clearTimeout(leaving.current); }, []);

  // The dialog that opened itself because there was nothing has nothing left to say once
  // there is: it closes and leaves the editor, now drawing real terrain, in front. Long
  // enough that the finished bar and the message are seen rather than flashing past; the
  // toast repeats it for anyone who looked away. A dialog the user opened themselves is
  // theirs to close.
  const ready = (next: AssetSource) => {
    if (auto && next.kind !== "none") leaving.current = window.setTimeout(() => close(entry.key), 900);
  };

  return (
    <DialogFrame
      dialogKey={entry.key}
      title={t("Game Data")}
      icon={<HardDrive size={14} />}
      size={have ? "md" : "lg"}
      footer={<Button variant={have ? "primary" : "default"} onClick={() => close(entry.key)}>{have ? t("Close") : t("Continue without graphics")}</Button>}
    >
      <GameDataBody onReady={ready} />
    </DialogFrame>
  );
}

/** Said of a data set whose mod lies over StarDat.mpq and BrooDat.mpq without the patch, or over a copy made so. */
function unpatchedSetWords(): string {
  return t("This data set is laid over game archives that lack {patch}, so the tables its mod does not replace (unit costs, build times and more) come from the unpatched game. To fix this, add the patch to the game's own copy (Remove copy, then choose the StarCraft folder or all three archives), then add the data set again so that it is laid over that copy.", { patch: PATCH_NAME });
}

/**
 * Everything the dialog shows between its title and its footer, on its own so the Game
 * Data page (`pages/GameDataPage.tsx`, the site's "what this browser holds") is the same
 * controls and the same wording rather than a second copy of them. `onReady` is told when
 * a source has been put in place.
 */
export function GameDataBody({ onReady }: { onReady?: (next: AssetSource) => void }) {
  const store = useStore();
  const toast = useSetAtom(pushToastAtom);
  const source = useAtomValue(gameDataSourceAtom);
  const revision = useAtomValue(gameDataRevisionAtom);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [searchDirs, setSearchDirs] = useState<string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const desktop = desktopBridge();
  const have = source !== null && source.kind !== "none";

  const [desktopCopy, setDesktopCopy] = useState<DesktopLocateResult | null>(null);
  useEffect(() => {
    if (!desktop) return;
    desktop.gameData.searchDirs().then(setSearchDirs, () => {});
    // What the app already holds, read off its stamp — no search, no extraction.
    desktop.gameData.status().then(setDesktopCopy, () => {});
  }, [desktop, source]);

  // The data sets with a copy here, the game's own first; refreshed whenever the source moves.
  const [sets, setSets] = useState<GameDataProfile[]>([DEFAULT_PROFILE]);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const setFolderInput = useRef<HTMLInputElement>(null);
  const remasteredInput = useRef<HTMLInputElement>(null);
  // Asked for at install and not kept: what the play page's real-time lighting reads of Remastered's sprites.
  const [lighting, setLighting] = useState(false);
  useEffect(() => {
    let cancelled = false;
    listDataSets().then((list) => { if (!cancelled) setSets(list); }, () => {});
    return () => { cancelled = true; };
  }, [source, revision]);

  const progress: InstallProgress = (fraction, label) => setBusy({ fraction, label });

  /** A new source is in place: repaint everything that gave up on the old one (or, after a switch, everything). */
  const adopted = (next: AssetSource, text: string, switched = !sameFiles(source, next)) => {
    adoptSource(store, next, switched);
    setMessage({ text });
    toast({ kind: "ok", title: t("Game data ready"), detail: text });
    onReady?.(next);
  };

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setMessage(null);
    setBusy({ fraction: 0, label: t("Starting") });
    try {
      await work();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : String(err), error: true });
    } finally {
      setBusy(null);
    }
  };

  const kept = (where: "opfs" | "memory") => (where === "memory" ? " " + t("{Here} keeps no site data, so the copy is lost when the tab closes.", { Here: hostTerms().Here }) : "");
  // A copy replacing a copy is different files under the same ids, so that one is a switch.
  const installed = (copy: Awaited<ReturnType<typeof installFromFiles>>, from: string) =>
    adopted(adoptStoredCopy(copy), t("Installed {summary} from {from}.", { summary: summaryText(copy.summary), from }) + kept(copy.where), source?.kind === "stored" || !sameFiles(source, adoptStoredCopy(copy)));

  const fromBlizzard = () => run(async () => {
    installed(await installFromZipUrl(BLIZZARD_ZIP_URL, progress), t("Blizzard's StarEdit download"));
  });

  const fromFiles = (files: File[]) => run(async () => {
    pickArchives(files); // throws early, before the bytes are read
    installed(await installFromFiles(files, progress), files.length === 1 ? files[0].name : t("the archives you picked"));
  });

  /** What the result says after a copy from Remastered: the option was turned on, and where it is. */
  const remasteredOn = () => " " + t("Remastered graphics are on. Turn off View ▸ Remastered Graphics to go back to the classic ones.");

  const fromRemastered = (folder: RemasteredFolder) => run(async () => {
    const copy = await installFromRemastered(folder, progress, undefined, { lighting });
    turnOnRemasteredGraphics(store);
    adopted(adoptStoredCopy(copy), t("Installed {summary} from your StarCraft: Remastered installation.", { summary: summaryText(copy.summary) }) + remasteredOn() + kept(copy.where), true);
  });

  /** A folder picked through the plain file input: an installation, or a folder to look for the archives in. */
  const fromPickedFolder = async (files: File[]) => {
    if (await isRemasteredFolder(files)) void fromRemastered(files);
    else void fromFiles(files);
  };

  /*
   * Both folder buttons go through the plain folder input, not `showDirectoryPicker`.
   * Chromium's picker refuses any folder under Program Files ("…can't open this folder
   * because it contains system files"), which is where the installer puts StarCraft, so
   * the nicer API cannot reach the one folder this is for. The input has no such list: the
   * browser asks whether to "upload" the folder's files, nothing leaves the machine, and a
   * `File` is a handle that is only read where the extraction asks.
   */
  const chooseFolder = () => folderInput.current?.click();

  const desktopResult = (found: DesktopLocateResult | null) => {
    if (!found) return;
    if (found.status === "ready") {
      resetAssetSource();
      const problems = found.problems?.length ? " " + t("{n, plural, one {# archive} other {# archives}} could not be opened: {list}", { n: found.problems.length, list: found.problems.join("; ") }) : "";
      const remastered = isRemasteredOrigin(found.from);
      if (remastered) turnOnRemasteredGraphics(store);
      return resolveAssetSource().then((next) => adopted(next, t("Extracted from {from}.", { from: found.from }) + (remastered ? remasteredOn() : "") + problems));
    }
    throw new Error(found.status === "missing" ? t("No StarCraft archives in the {n} places searched.", { n: found.searched.length }) : found.message);
  };
  const desktopSearch = () => run(async () => desktopResult(await desktop!.gameData.locate()));
  const desktopFolder = () => run(async () => desktopResult(await desktop!.gameData.pickFolder()));

  const remove = () => run(async () => {
    const id = source?.profile.id ?? DEFAULT_PROFILE.id;
    if (desktop && isDefaultProfile(id)) await desktop.gameData.clear();
    await removeDataSet(store, id);
    setMessage({ text: t("Removed.") + " " + explain(store.get(gameDataSourceAtom)) });
  });

  /** Data sets: switch to one, remove one, add one from a folder. */
  const choose = (id: string) => run(async () => {
    const next = await switchDataSet(store, id);
    const name = sets.find((p) => p.id === id)?.name ?? id;
    setMessage({ text: next.profile.id === id ? t("Now drawing from {name}.", { name }) : t("{name} is no longer stored here, so the editor now draws from the game's own data.", { name }) });
  });
  const removeSet = (p: GameDataProfile) => run(async () => {
    await removeDataSet(store, p.id);
    setMessage({ text: t("Removed {name}.", { name: p.name }) });
  });
  const addFromFolder = (files: File[]) => run(async () => {
    const name = newName.trim();
    const id = profileIdFrom(name);
    if (!id) throw new Error(t("Give the data set a name first."));
    if (sets.some((p) => p.id === id)) throw new Error(t("There is already a data set called {name}.", { name }));
    // (The races the folder's mod.json names come with it, kept for the set's id.)
    const { input, races, terrain } = await pickedDataSet(files);
    // A mod's folder without the game's archives is laid over the copy in use (or the one that copy was laid over).
    const games = input.archives.filter((a) => isGameArchive(a.name)).length;
    const base = games >= ARCHIVE_NAMES.length ? undefined : source?.stored?.base ?? (source?.kind === "stored" || source?.kind === "bundled" ? source.profile.id : undefined);
    // (and its terrain file, kept for the set's id before the set is in use; a set added again without one forgets the old)
    await keepDataSetTerrain(id, terrain);
    const next = await installDataSetInto(store, { id, name, ...(races.length ? { races } : {}) }, { ...input, ...(base ? { base } : {}) }, progress);
    void applyDataSetTerrain(store);
    setAdding(false);
    setNewName("");
    // Laid over the two archives without the patch (no patched copy to lay it over), or over a copy made that way.
    const under = base ? await storedCopy(base).catch(() => null) : null;
    const unpatched = madeWithoutPatch(next.stored?.from ?? "") || (!!under && madeWithoutPatch(under.from));
    setMessage({ text: t("Installed {name}: {summary}.", { name, summary: next.stored ? summaryText(next.stored.summary) : next.label }) + kept(next.stored?.where ?? "opfs") + (unpatched ? ` ${unpatchedSetWords()}` : "") });
    toast(unpatched
      ? { kind: "warn", title: t("Data set ready, without the patch"), detail: unpatchedSetWords() }
      : { kind: "ok", title: t("Data set ready"), detail: t("Now drawing from {name}.", { name }) });
  });

  /** Data sets: StarCraft: Remastered beside the copy already here. */
  const addRemastered = (folder: RemasteredFolder) => run(async () => {
    if (!(await isRemasteredFolder(folder))) throw new Error(t("That folder is not a StarCraft: Remastered installation. Choose the folder the game is installed in."));
    const next = await installRemasteredInto(store, folder, progress, { lighting });
    setMessage({ text: t("Installed {summary} from your StarCraft: Remastered installation.", { summary: next.stored ? summaryText(next.stored.summary) : next.label }) + remasteredOn() + kept(next.stored?.where ?? "opfs") });
    toast({ kind: "ok", title: t("Data set ready"), detail: t("Now drawing from {name}.", { name: REMASTERED_PROFILE.name }) + remasteredOn() });
  });
  const chooseRemastered = () => remasteredInput.current?.click();

  useEffect(() => {
    if (!desktop) return;
    return desktop.gameData.onProgress((fraction, label) => setBusy((b) => (b ? { fraction, label } : b)));
  }, [desktop]);

  const removable = source?.kind === "stored" || source?.desktop === true;
  const active = source?.profile.id ?? DEFAULT_PROFILE.id;
  const showSets = have && (sets.length > 1 || adding || !isDefaultProfile(active));
  const haveRemastered = sets.some((p) => p.id === REMASTERED_PROFILE.id);

  return (
      <div className="stack">
        {have ? (
          <Group title={t("Now")}>
            <div className="row" style={{ alignItems: "baseline" }}>
              <span className="grow">{source?.label ?? t("Locating…")}</span>
              {removable && <Button size="sm" variant="danger" disabled={!!busy} onClick={remove}><Trash2 size={11} /> {" "}{t("Remove copy")}</Button>}
            </div>
            <p className="hint" style={{ marginTop: 4 }}>{explain(source)}</p>
            {source?.stored && madeWithoutPatch(source.stored.from) && (
              <p className="hint" style={{ marginTop: 4, color: "var(--danger, #e66)" }}>
                {isDefaultProfile(source.profile.id)
                  ? t("This copy was made without {patch}, so its unit costs, build times and other tables come from the unpatched game. The editor's defaults then differ from the game's, and replays do not play back as they were played. To fix this, choose Remove copy, then choose the StarCraft folder or all three archives.", { patch: PATCH_NAME })
                  : unpatchedSetWords()}
              </p>
            )}
            {source && !isDefaultProfile(source.profile.id) && <p className="hint" style={{ marginTop: 4 }}>{t("Data set:")}{" "}<strong>{source.profile.name}</strong>{t(". Units, weapons, upgrades and technologies it renamed show its names.")}</p>}
            {revision > 0 && <p className="hint" style={{ marginTop: 4 }}>{t("Open maps show the graphics as soon as they are installed.")}</p>}
          </Group>
        ) : (
          <div className="gd-alert">
            <AlertTriangle size={20} />
            <div>
              <strong>{source === null ? t("Looking for StarCraft’s graphics…") : t("The editor has no StarCraft graphics")}</strong>
              <p>
                {t("Terrain is drawn as flat colours and units as coloured markers, so a map cannot really be seen or edited by eye. The graphics come from StarCraft’s own files, which cannot ship with the editor. Install them once below, and everything is drawn properly.")}
              </p>
            </div>
          </div>
        )}

        {busy && (
          <div className="col" style={{ gap: 4 }}>
            <div className="row between"><span>{busy.label}</span><span className="dim mono">{Math.round(busy.fraction * 100)}%</span></div>
            <div style={{ position: "relative", height: 10, borderRadius: 5, overflow: "hidden", background: "var(--bg-0)", border: "1px solid var(--border)" }}>
              <div style={{ height: "100%", width: `${(busy.fraction * 100).toFixed(1)}%`, background: "var(--gold)", transition: "width 90ms linear" }} />
            </div>
          </div>
        )}
        {message && <p className={message.error ? "hint error" : "hint"} style={{ color: message.error ? "var(--danger, #e66)" : undefined }}>{message.text}</p>}

        {have && (
          <Group title={t("Data sets")}>
            {showSets ? (
              <div className="col" style={{ gap: 4 }}>
                {sets.map((p) => (
                  <div key={p.id} className="row" style={{ alignItems: "center", gap: 8 }}>
                    <Check radio name="gd-set" label={p.name} checked={p.id === active} disabled={!!busy} onChange={() => { if (p.id !== active) void choose(p.id); }} />
                    <span className="grow" />
                    {!isDefaultProfile(p.id) && <Button size="sm" variant="danger" disabled={!!busy} onClick={() => removeSet(p)}><Trash2 size={11} /> {" "}{t("Remove")}</Button>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="hint">{t("The game's own files. A mod that replaces them with files in the same formats can be installed beside them, and you can switch between them here.")}</p>
            )}
            {adding ? (
              <div className="col" style={{ gap: 6, marginTop: 6 }}>
                <div className="row" style={{ gap: 6, alignItems: "center" }}>
                  <TextInput placeholder={t("Name of the data set (the mod's name)")} value={newName} onChange={(e) => setNewName(e.target.value)} disabled={!!busy} style={{ flex: 1 }} />
                  <Button size="sm" disabled={!!busy || !profileIdFrom(newName)} onClick={() => setFolderInput.current?.click()}><FolderOpen size={11} /> {" "}{t("Choose the folder…")}</Button>
                  <Button size="sm" disabled={!!busy} onClick={() => { setAdding(false); setNewName(""); }}>{t("Cancel")}</Button>
                </div>
                <input ref={setFolderInput} type="file" hidden {...({ webkitdirectory: "" } as object)} onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void addFromFolder(f); }} />
                <p className="hint">
                  {t("A folder holding the mod's files —")}{" "}<span className="mono">arr</span>, <span className="mono">{t("unit")}</span>, <span className="mono">{t("tileset")}</span> {" "}{t("and the rest as loose files or as")}{" "}<span className="mono">{t(".mpq")}</span> {" "}{t("archives — together with")}{" "}<span className="mono">{ARCHIVE_NAMES[0]}</span> {t("and")} <span className="mono">{ARCHIVE_NAMES[1]}</span>{t(", which the mod's files are laid over; without them the files are laid over the copy in use. Anything else in the folder is left alone.")}
                </p>
              </div>
            ) : (
              <div className="row" style={{ marginTop: 6, gap: 6, flexWrap: "wrap" }}>
                <Button size="sm" disabled={!!busy} onClick={() => setAdding(true)}><Layers size={11} /> {" "}{t("Add a data set…")}</Button>
                {!haveRemastered && <Button size="sm" disabled={!!busy} onClick={chooseRemastered}><FolderOpen size={11} /> {" "}{t("Add StarCraft: Remastered…")}</Button>}
              </div>
            )}
            <input ref={remasteredInput} type="file" hidden {...({ webkitdirectory: "" } as object)} onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void addRemastered(f); }} />
            {!haveRemastered && !adding && (
              <p className="hint" style={{ marginTop: 4 }}>
                {t("StarCraft: Remastered added tiles to most tilesets, which a 1.16 copy cannot draw. Choose the folder the game is installed in. Its files are read from there and kept beside your current copy.")}
              </p>
            )}
            {!haveRemastered && !adding && !desktop && (
              <Check label={t("Keep the files for real-time lighting on the play page (about 200 MB more)")} checked={lighting} disabled={!!busy} onChange={(e) => setLighting(e.target.checked)} />
            )}
          </Group>
        )}

        {!have && (
          <>
            <section className="gd-card">
              <div className="gd-card-head">
                <FolderOpen size={16} />
                <span className="gd-card-title grow">{t("Use your StarCraft installation")}</span>
                <span className="badge gold">{t("Recommended")}</span>
              </div>
              <p>
                {t("The classic game (1.16) or StarCraft: Remastered. The graphics and the game's own files are read from its folder and kept in {here}, so you only do this once.", { here: hostTerms().here })}
              </p>
              <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                {desktop && <Button className="gd-cta" variant="primary" disabled={!!busy} onClick={desktopSearch}><Search size={14} /> {" "}{t("Search this computer")}</Button>}
                {desktop && <Button className="gd-cta" disabled={!!busy} onClick={desktopFolder}><FolderOpen size={14} /> {" "}{t("Choose the StarCraft folder…")}</Button>}
                {!desktop && <Button className="gd-cta" variant="primary" disabled={!!busy} onClick={chooseFolder}><FolderOpen size={14} /> {" "}{t("Choose the StarCraft folder…")}</Button>}
              </div>
              <input ref={folderInput} type="file" hidden {...({ webkitdirectory: "" } as object)} onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void fromPickedFolder(f); }} />
              {!desktop && (
                <p>
                  {t("Usually")}{" "}<span className="mono">C:\Program Files (x86)\StarCraft</span>{t(". The browser asks whether to upload the folder: nothing leaves your computer, the files are only read.")}
                </p>
              )}
              {!desktop && <Check label={t("Keep the files for real-time lighting on the play page (about 200 MB more)")} checked={lighting} disabled={!!busy} onChange={(e) => setLighting(e.target.checked)} />}
              {desktop && desktopCopy?.status === "ready" && (
                <p>{t("App copy: {files} files from {from}, {toLocaleDateString}", { files: desktopCopy.files, from: desktopCopy.from, toLocaleDateString: new Date(desktopCopy.at).toLocaleDateString() })}</p>
              )}
              {desktop && searchDirs.length > 0 && (
                <details className="hint">
                  <summary>{t("Where the search looks")}</summary>
                  <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{searchDirs.map((d) => <li key={d} className="mono">{d}</li>)}</ul>
                </details>
              )}
            </section>

            <section className="gd-alt">
              <div className="gd-alt-head"><Download size={13} /> {" "}{t("No StarCraft installed?")}</div>
              <p className="hint">
                {t("Blizzard's free StarCraft map editor download includes the graphics. That is enough to edit maps and watch replays. To test a map or play, you need StarCraft installed.")}
              </p>
              <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                <Button size="sm" disabled={!!busy} onClick={fromBlizzard}><Download size={11} /> {" "}{t("Download from Blizzard — 83 MB")}</Button>
                {!desktop && <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => fileInput.current?.click()}>{t("Choose StarDat.mpq, BrooDat.mpq and patch_rt.mpq…")}</Button>}
              </div>
              <input ref={fileInput} type="file" accept=".mpq" multiple hidden onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void fromFiles(f); }} />
            </section>

            {source?.kind === "none" && source.tried.length > 0 && (
              <details className="hint">
                <summary>{t("What was tried")}</summary>
                <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{source.tried.map((t) => <li key={t}>{t}</li>)}</ul>
              </details>
            )}
          </>
        )}
      </div>
  );
}
