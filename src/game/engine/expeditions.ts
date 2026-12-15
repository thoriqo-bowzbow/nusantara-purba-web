// Outrigger boat maritime expeditions (Ekspedisi Perahu Cadik) and artifact discovery.

import { ARTIFACT_MAP, EXPEDITION_ROUTE_MAP } from '../content';
import { RESOURCE_META } from '../data';
import type {
  ActiveExpedition,
  ArtifactId,
  ChronicleEntry,
  ExpeditionReport,
  ExpeditionRouteId,
  GameState,
  ResourceKey,
  Resources,
} from '../types';
import { formatYear, getEffectiveLaborMax, nextId } from './core';
import { hasDoctrine } from './doctrines';
import { getStorageCapacity } from './village';

export const FLEETS_PER_DOCK = 2;
export const MAX_CONCURRENT_EXPEDITIONS = FLEETS_PER_DOCK;

export function getDockCount(state: GameState): number {
  let count = 0;
  for (const t of state.tiles) {
    if (t.building?.type === 'dermaga_barter' || t.building?.type === 'galangan_cadik') {
      count += 1;
    }
  }
  return count;
}

export function hasActiveDock(state: GameState): boolean {
  return getDockCount(state) > 0;
}

export function hasShipyard(state: GameState): boolean {
  return state.tiles.some((t) => t.building?.type === 'galangan_cadik');
}

export function getMaxConcurrentExpeditions(state: GameState): number {
  return getDockCount(state) * FLEETS_PER_DOCK;
}

export function getExpeditionEffectiveRisk(state: GameState, routeId: ExpeditionRouteId): number {
  const route = EXPEDITION_ROUTE_MAP[routeId];
  if (!route) return 50;
  let risk = route.baseRisk;
  if (hasDoctrine(state, 'konfederasi_maritim')) risk -= 18;
  if (hasShipyard(state)) risk -= 12;
  if (state.weather === 'BADAI_PETIR' || state.weather === 'BADAI_ES') risk += 15;
  else if (state.weather === 'HUJAN_MONSUN') risk += 6;
  else if (state.weather === 'CERAH_TROPIS') risk -= 6;
  const bestDockLevel = state.tiles.reduce((maxLv, t) => {
    if (t.building?.type === 'dermaga_barter') {
      return Math.max(maxLv, t.building.level);
    }
    return maxLv;
  }, 1);
  if (bestDockLevel > 1) risk -= (bestDockLevel - 1) * 6;
  return Math.max(5, Math.min(80, Math.round(risk)));
}

export function canLaunchExpedition(
  state: GameState,
  routeId: ExpeditionRouteId
): { ok: boolean; reason?: string } {
  const route = EXPEDITION_ROUTE_MAP[routeId];
  if (!route) return { ok: false, reason: 'Rute pelayaran tidak dikenal.' };
  if (!state.sundalandFlooded) {
    return { ok: false, reason: 'Laut Nusantara baru terbuka penuh setelah Banjir Besar Sundaland selesai.' };
  }
  const dockCount = getDockCount(state);
  if (dockCount === 0) {
    return { ok: false, reason: 'Dirikan Dermaga Perahu Cadik atau Galangan di tepi pantai terlebih dulu.' };
  }
  const maxSlots = getMaxConcurrentExpeditions(state);
  if (state.activeExpeditions.length >= maxSlots) {
    return {
      ok: false,
      reason: `Kapasitas penuh (${maxSlots} armada dari ${dockCount} dermaga). Bangun dermaga pantai baru untuk menambah +${FLEETS_PER_DOCK} armada.`,
    };
  }
  if (state.laborAvailable < route.crewRequired) {
    return {
      ok: false,
      reason: `Butuh ${route.crewRequired} tenaga warga sebagai awak cadik (tersedia ${state.laborAvailable}).`,
    };
  }
  // Keep at least 1 active citizen tending the settlement
  const projectedLabor = state.population - state.injuredCount - state.activeExpeditions.reduce((s, e) => s + e.crew, 0) - route.crewRequired;
  if (projectedLabor < 1) {
    return { ok: false, reason: 'Sisakan minimal 1 warga sehat untuk menjaga desa selama pelayaran.' };
  }
  for (const [k, v] of Object.entries(route.cost)) {
    const rk = k as ResourceKey;
    if ((state.resources[rk] ?? 0) < (v ?? 0)) {
      return { ok: false, reason: `Bekal ${RESOURCE_META[rk].label} kurang (butuh ${v}).` };
    }
  }
  return { ok: true };
}

export function launchExpedition(
  state: GameState,
  routeId: ExpeditionRouteId
): { state: GameState; error?: string; message?: string } {
  const check = canLaunchExpedition(state, routeId);
  if (!check.ok) return { state, error: check.reason };

  const route = EXPEDITION_ROUTE_MAP[routeId];
  const newResources = { ...state.resources };
  for (const [k, v] of Object.entries(route.cost)) {
    const rk = k as ResourceKey;
    newResources[rk] = Math.max(0, newResources[rk] - (v ?? 0));
  }

  const effectiveDuration = Math.max(1, route.durationTurns - (hasShipyard(state) ? 1 : 0));
  const expedition: ActiveExpedition = {
    id: nextId('exp'),
    routeId,
    crew: route.crewRequired,
    turnsRemaining: effectiveDuration,
    totalTurns: effectiveDuration,
    launchedTurn: state.turn,
  };

  const nextExpeditions = [...state.activeExpeditions, expedition];
  const nextLaborMax = getEffectiveLaborMax(state.population, state.injuredCount, nextExpeditions);
  const nextLaborAvailable = Math.min(nextLaborMax, Math.max(0, state.laborAvailable - route.crewRequired));
  const msg = `Perahu cadik bertolak menuju ${route.name} (${route.crewRequired} awak, tiba dalam ${effectiveDuration} hari).`;

  const log: ChronicleEntry = {
    id: nextId('log'),
    turn: state.turn,
    yearLabel: formatYear(state.yearNumeric),
    era: state.era,
    category: 'PELAYARAN',
    text: msg,
  };

  return {
    state: {
      ...state,
      resources: newResources,
      activeExpeditions: nextExpeditions,
      laborMax: nextLaborMax,
      laborAvailable: nextLaborAvailable,
      chronicle: [log, ...state.chronicle].slice(0, 60),
    },
    message: msg,
  };
}

export function resolveExpeditionsForTurn(
  state: GameState,
  resources: Resources,
  injuredCount: number,
  population: number,
  nextTurn: number,
  nextYear: number
): {
  activeExpeditions: ActiveExpedition[];
  unlockedArtifacts: ArtifactId[];
  expeditionsCompleted: number;
  injuredCount: number;
  cohesionBonus: number;
  logs: ChronicleEntry[];
  reports: ExpeditionReport[];
} {
  if (!state.activeExpeditions || state.activeExpeditions.length === 0) {
    return {
      activeExpeditions: [],
      unlockedArtifacts: state.unlockedArtifacts ?? [],
      expeditionsCompleted: state.expeditionsCompleted ?? 0,
      injuredCount,
      cohesionBonus: 0,
      logs: [],
      reports: [],
    };
  }

  const remaining: ActiveExpedition[] = [];
  const unlocked = [...(state.unlockedArtifacts ?? [])];
  let completed = state.expeditionsCompleted ?? 0;
  let nextInjured = injuredCount;
  let cohesionBonus = 0;
  const logs: ChronicleEntry[] = [];
  const reports: ExpeditionReport[] = [];
  const storageCap = getStorageCapacity(state.tiles, state);
  const rewardMult = hasDoctrine(state, 'konfederasi_maritim') ? 1.25 : 1.0;

  for (const exp of state.activeExpeditions) {
    const left = exp.turnsRemaining - 1;
    if (left > 0) {
      remaining.push({ ...exp, turnsRemaining: left });
      continue;
    }

    const route = EXPEDITION_ROUTE_MAP[exp.routeId];
    if (!route) continue;
    completed += 1;
    const risk = getExpeditionEffectiveRisk(state, exp.routeId);
    const hitStorm = Math.random() * 100 < risk;
    const lootScale = hitStorm ? 0.55 * rewardMult : rewardMult;
    const gainedParts: string[] = [];

    for (const [k, rawVal] of Object.entries(route.rewards)) {
      const rk = k as ResourceKey;
      const qty = Math.max(1, Math.round((rawVal ?? 0) * lootScale));
      if (rk === 'pengetahuan') {
        resources.pengetahuan += qty;
        gainedParts.push(`+${qty} Ilmu`);
      } else {
        const ceiling = Math.max(storageCap + 10, resources[rk]);
        const added = Math.max(0, Math.min(qty, ceiling - resources[rk]));
        resources[rk] += added;
        if (added > 0) gainedParts.push(`+${added} ${RESOURCE_META[rk].shortLabel}`);
      }
    }

    let artifactFound: ArtifactId | undefined;
    const hasArtifactAlready = unlocked.includes(route.artifactReward);
    const artifactChance = hitStorm ? 0.35 : 0.85;
    if (!hasArtifactAlready && Math.random() < artifactChance) {
      unlocked.push(route.artifactReward);
      artifactFound = route.artifactReward;
    }

    let outcome: ExpeditionReport['outcome'] = 'SELAMAT';
    let summary = '';
    if (hitStorm) {
      outcome = 'BADAI';
      let hurtNote = '';
      if (nextInjured < Math.max(0, population - 1)) {
        nextInjured += 1;
        hurtNote = ' dan 1 awak terluka';
      }
      summary = `Armada dari ${route.name} menerjang ombak badai${hurtNote}, namun pulang membawa ${gainedParts.join(', ') || 'catatan laut'}${artifactFound ? ` serta artefak ${ARTIFACT_MAP[artifactFound].name}!` : '.'}`;
    } else if (artifactFound) {
      outcome = 'GEMILANG';
      cohesionBonus += 5;
      summary = `Pelayaran ${route.name} pulang gemilang! Membawa ${gainedParts.join(', ')} dan menemukan artefak langka: ${ARTIFACT_MAP[artifactFound].name}!`;
    } else {
      cohesionBonus += 3;
      summary = `Perahu cadik dari ${route.name} bersandar selamat membawa ${gainedParts.join(', ')}.`;
    }

    reports.push({
      routeId: route.id,
      routeName: route.name,
      outcome,
      summary,
      artifactFound,
    });
    logs.push({
      id: nextId('log'),
      turn: nextTurn,
      yearLabel: formatYear(nextYear),
      era: state.era,
      category: 'PELAYARAN',
      text: summary,
    });
  }

  return {
    activeExpeditions: remaining,
    unlockedArtifacts: unlocked,
    expeditionsCompleted: completed,
    injuredCount: nextInjured,
    cohesionBonus,
    logs,
    reports,
  };
}
