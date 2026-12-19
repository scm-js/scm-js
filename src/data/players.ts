/** Player / force / colour reference data. */

import { ColorMode, PlayerRace, PlayerType, type PlayerRgb } from "../formats/chk/sections/players";
import type { TeamColorSpec } from "../formats/units/teamColor";
import { msg } from "../i18n";

/** OWNR controller bytes as StarEdit's Player Settings lists them, with the rest for maps that use them. */
export const PLAYER_TYPES: { value: number; label: string; hint?: string }[] = [
  { value: PlayerType.Inactive, label: msg("Inactive"), hint: msg("The slot does not exist") },
  { value: PlayerType.Human, label: msg("Human"), hint: msg("Open slot in the lobby") },
  { value: PlayerType.Computer, label: msg("Computer"), hint: msg("AI-controlled") },
  { value: PlayerType.Rescuable, label: msg("Rescuable"), hint: msg("Units join whoever reaches them") },
  { value: PlayerType.Neutral, label: msg("Neutral"), hint: msg("Owned by no one; players 9–12 are usually this") },
  { value: PlayerType.ComputerGame, label: msg("Computer (game)"), hint: msg("Set by the game once it starts; rarely stored") },
  { value: PlayerType.Occupied, label: msg("Occupied"), hint: msg("Set by the game for a joined human; rarely stored") },
  { value: PlayerType.ComputerUnused, label: msg("Computer (unused)") },
  { value: PlayerType.Closed, label: msg("Closed"), hint: msg("Lobby slot closed") },
  { value: PlayerType.Observer, label: msg("Observer") },
];

/** SIDE race bytes, in StarEdit's order. */
export const PLAYER_RACES: { value: number; label: string }[] = [
  { value: PlayerRace.Zerg, label: msg("Zerg") },
  { value: PlayerRace.Terran, label: msg("Terran") },
  { value: PlayerRace.Protoss, label: msg("Protoss") },
  { value: PlayerRace.UserSelectable, label: msg("User Selectable") },
  { value: PlayerRace.Random, label: msg("Random") },
  { value: PlayerRace.Independent, label: msg("Independent") },
  { value: PlayerRace.Neutral, label: msg("Neutral") },
  { value: PlayerRace.Inactive, label: msg("Inactive") },
];

export const playerTypeLabel = (v: number) => PLAYER_TYPES.find((t) => t.value === v)?.label ?? `Type ${v}`;
export const playerRaceLabel = (v: number) => PLAYER_RACES.find((r) => r.value === v)?.label ?? `Race ${v}`;

export interface PlayerColor {
  id: number;
  name: string;
  hex: string;
}

/**
 * The player colours by id, as StarCraft: Remastered numbers and draws them (StarCraft.exe 1.23.10: the colour-name
 * switch 0x14024f190, the RGB switch 0x1401af9d0; the same values are in every replay's CCLR section). 0–11 are also
 * the COLR rows; the lobby and CRGB mode 3 use the whole list.
 */
export const PLAYER_COLORS: PlayerColor[] = [
  { id: 0, name: msg("Red"), hex: "#f40404" },
  { id: 1, name: msg("Blue"), hex: "#0c48cc" },
  { id: 2, name: msg("Teal"), hex: "#2cb494" },
  { id: 3, name: msg("Purple"), hex: "#88409c" },
  { id: 4, name: msg("Orange"), hex: "#f88c14" },
  { id: 5, name: msg("Brown"), hex: "#703014" },
  { id: 6, name: msg("White"), hex: "#cce0d0" },
  { id: 7, name: msg("Yellow"), hex: "#fcfc38" },
  { id: 8, name: msg("Green"), hex: "#088008" },
  { id: 9, name: msg("Pale Yellow"), hex: "#fcfc7c" },
  { id: 10, name: msg("Tan"), hex: "#ecc4b0" },
  { id: 11, name: msg("Dark Aqua"), hex: "#4068d4" },
  { id: 12, name: msg("Pale Green"), hex: "#74a47c" },
  { id: 13, name: msg("Bluish Grey"), hex: "#7290b8" },
  { id: 14, name: msg("Cyan"), hex: "#00e4fc" },
  { id: 15, name: msg("Pink"), hex: "#ffc4e4" },
  { id: 16, name: msg("Olive"), hex: "#808000" },
  { id: 17, name: msg("Lime"), hex: "#d2f53c" },
  { id: 18, name: msg("Navy"), hex: "#000080" },
  { id: 19, name: msg("Magenta"), hex: "#f032e6" },
  { id: 20, name: msg("Grey"), hex: "#808080" },
  { id: 21, name: msg("Black"), hex: "#3c3c3c" },
];

/**
 * The colour a player's units are drawn in: the map's COLR choice for the eight playable
 * slots, the fixed table entries for players 9–12. Out-of-range (Remastered custom)
 * indices fall back to the slot's default so nothing ever renders colourless.
 */
export function playerColorIndex(colors: readonly number[] | null | undefined, owner: number): number {
  const c = owner < 8 ? (colors?.[owner] ?? owner) : owner;
  return c >= 0 && c < PLAYER_COLORS.length ? c : owner & 15;
}

export function playerColorHex(colors: readonly number[] | null | undefined, owner: number): string {
  return PLAYER_COLORS[playerColorIndex(colors, owner)].hex;
}

const hex2 = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");

export function rgbToHex(rgb: readonly [number, number, number]): string {
  return `#${hex2(rgb[0])}${hex2(rgb[1])}${hex2(rgb[2])}`;
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** The slot's Remastered custom RGB, when CRGB says it is on one; null otherwise. */
function customRgb(rgb: PlayerRgb | null | undefined, owner: number): [number, number, number] | null {
  return rgb && owner < 8 && rgb.mode[owner] === ColorMode.Custom ? rgb.rgb[owner] : null;
}

/**
 * The colour a slot shows everywhere — swatches, markers and the sprites themselves: a
 * Remastered custom RGB when the slot is set to one, else its palette entry.
 */
export function displayColorHex(colors: readonly number[] | null | undefined, rgb: PlayerRgb | null | undefined, owner: number): string {
  const custom = customRgb(rgb, owner);
  return custom ? rgbToHex(custom) : playerColorHex(colors, owner);
}

/**
 * What the sprite renderer paints a player's units with. Ids 0–13 are `tunit.pcx` rows of the same number, Cyan (14)
 * is its row 15 (row 14 repeats Pale Yellow); the later entries (Pink … Black) and a custom RGB have no row, so they go
 * out as an RGB for the renderer to build a ramp from (`synthesizeRamp`).
 */
const CYAN = 14;
/** tunit.pcx's Cyan row (its row 14 is Pale Yellow again). */
const TUNIT_CYAN_ROW = 15;

export function playerTeamColor(colors: readonly number[] | null | undefined, rgb: PlayerRgb | null | undefined, owner: number): TeamColorSpec {
  const custom = customRgb(rgb, owner);
  if (custom) return { rgb: custom };
  const index = playerColorIndex(colors, owner);
  if (index < CYAN) return { row: index };
  if (index === CYAN) return { row: TUNIT_CYAN_ROW };
  return { rgb: hexToRgb(PLAYER_COLORS[index].hex) ?? [0, 0, 0] };
}

