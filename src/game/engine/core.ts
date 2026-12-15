// Shared engine constants, scaling formulas, and stateless tile/tribe helpers.

import { TECH_MAP } from '../data';
import type { ActiveExpedition, DayPhase, GameState, WorldTile } from '../types';

export const GRID_SIZE = 24;
export const START_CENTER = { x: 11, y: 10 } as const;
export const BASE_STORAGE_CAPACITY = 45;
export const MAX_BUILDING_LEVEL = 3;
export const MAX_BARTERS_PER_TURN = 2;
export const BARTER_LABOR_COST = 1;
export const MIN_BARTER_VALUE_FOR_BONUS = 10;
export const FLOOD_COUNTDOWN_TURNS = 5;

export function getCrewAtSea(activeExpeditions?: ActiveExpedition[]): number {
  if (!activeExpeditions || activeExpeditions.length === 0) return 0;
  let total = 0;
  for (const exp of activeExpeditions) {
    total += Math.max(0, Math.round(exp.crew));
  }
  return total;
}

export function getEffectiveLaborMax(
  population: number,
  injuredCount: number,
  activeExpeditions?: ActiveExpedition[]
): number {
  const atSea = getCrewAtSea(activeExpeditions);
  return Math.max(1, population - injuredCount - atSea);
}

export function getMaxBartersPerTurn(
  state?: Pick<GameState, 'activeDoctrines'> & { tiles?: WorldTile[] }
): number {
  const doctrineBonus = state?.activeDoctrines?.KEDATUAN === 'konfederasi_maritim' ? 1 : 0;
  const hasPasarBarter = state?.tiles?.some((t) => t.building?.type === 'pasar_barter') ? 1 : 0;
  return MAX_BARTERS_PER_TURN + doctrineBonus + hasPasarBarter;
}

export function getLevelMultiplier(level: number): number {
  const safe = Math.max(1, Math.min(MAX_BUILDING_LEVEL, Math.round(level)));
  return 1 + (safe - 1) * 0.4;
}

export function getConditionMultiplier(condition: number): number {
  if (condition >= 60) return 1.0;
  if (condition >= 30) return 0.75;
  return 0.45;
}

export function getFertilityMultiplier(fertility: number): number {
  const clamped = Math.max(20, Math.min(100, fertility));
  return Math.round((0.65 + (clamped / 100) * 0.7) * 100) / 100;
}

let uidCounter = 1;
export function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function formatYear(yearNumeric: number): string {
  const abs = Math.abs(Math.round(yearNumeric));
  const formatted = abs.toLocaleString('id-ID');
  return yearNumeric < 0 ? `${formatted} SM` : `${formatted} M`;
}

export function getDayPhase(dayProgress: number): { phase: DayPhase; label: string } {
  const p = ((dayProgress % 1) + 1) % 1;
  if (p < 0.24) return { phase: 'PAGI', label: 'Pagi' };
  if (p < 0.58) return { phase: 'SIANG', label: 'Siang' };
  if (p < 0.78) return { phase: 'SORE', label: 'Sore' };
  return { phase: 'MALAM', label: 'Malam' };
}

export function getTile(tiles: WorldTile[], x: number, y: number, gridSize = GRID_SIZE): WorldTile | undefined {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return undefined;
  return tiles[y * gridSize + x];
}

export function getNeighbors(tiles: WorldTile[], x: number, y: number, gridSize = GRID_SIZE): WorldTile[] {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const result: WorldTile[] = [];
  for (const [dx, dy] of dirs) {
    const t = getTile(tiles, x + dx, y + dy, gridSize);
    if (t) result.push(t);
  }
  return result;
}

export function getWeaponPower(unlockedTechs: string[], bonusPower = 0): number {
  let maxPower = 1;
  for (const id of unlockedTechs) {
    const tech = TECH_MAP[id];
    if (tech?.weaponPower && tech.weaponPower > maxPower) {
      maxPower = tech.weaponPower;
    }
  }
  return maxPower + bonusPower;
}

export function getRepTier(reputation: number): { label: string; tradeMod: number; colorClass: string } {
  if (reputation >= 60) return { label: 'Sekutu Kedatuan', tradeMod: 1.2, colorClass: 'text-emerald-400' };
  if (reputation >= 25) return { label: 'Mitra Dagang', tradeMod: 1.1, colorClass: 'text-sky-400' };
  if (reputation >= -10) return { label: 'Netral', tradeMod: 1.0, colorClass: 'text-slate-300' };
  return { label: 'Waspada', tradeMod: 0.85, colorClass: 'text-rose-400' };
}
