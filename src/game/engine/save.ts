// Save-state hydration, validation, localStorage persistence, and JSON import/export.

import {
  ARCHAEOLOGY_SITE_MAP,
  ARTIFACT_MAP,
  DOCTRINE_MAP,
  EXPEDITION_ROUTE_MAP,
} from '../content';
import {
  BIOME_META,
  BUILDING_MAP,
  CLAN_MAP,
  DEFAULT_IDENTITY,
  ERA_MAP,
  FAUNA_DATA,
  TECH_MAP,
  TRADEABLE_KEYS,
  WEATHER_META,
} from '../data';
import type {
  ActiveExpedition,
  ArchaeologySiteId,
  ArtifactId,
  Difficulty,
  DoctrineId,
  EraId,
  GameState,
  PendingEventChain,
  ResourceKey,
  Resources,
  TimeMode,
  TradeableResourceKey,
  TribeIdentity,
  TribeState,
  WorldTile,
} from '../types';
import {
  FLOOD_COUNTDOWN_TURNS,
  getEffectiveLaborMax,
  getMaxBartersPerTurn,
  GRID_SIZE,
  MAX_BUILDING_LEVEL,
  nextId,
  SAVE_KEY,
} from './core';

const ALL_RESOURCE_KEYS: ResourceKey[] = [...TRADEABLE_KEYS, 'pengetahuan'];

function toSafeInt(val: unknown, fallback: number, min = 0, max = 999999): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Strictly validates and hydrates a serialized GameState from localStorage or JSON backup.
 * Prevents corrupted, truncated, or malformed save data from crashing the game.
 */
export function validateAndHydrateGameState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<GameState>;

  if (parsed.gridSize !== GRID_SIZE) return null;
  if (!Array.isArray(parsed.tiles) || parsed.tiles.length !== GRID_SIZE * GRID_SIZE) return null;
  if (!parsed.resources || typeof parsed.resources !== 'object') return null;
  if (!parsed.era || !(parsed.era in ERA_MAP)) return null;
  if (!parsed.weather || !(parsed.weather in WEATHER_META)) return null;
  if (!parsed.weatherForecast || !(parsed.weatherForecast in WEATHER_META)) return null;
  if (!Array.isArray(parsed.tribes) || parsed.tribes.length === 0) return null;

  // Validate tiles integrity
  const validTiles: WorldTile[] = [];
  for (let i = 0; i < parsed.tiles.length; i++) {
    const t = parsed.tiles[i];
    if (!t || typeof t !== 'object') return null;
    if (!(t.biome in BIOME_META)) return null;
    if (t.building && !(t.building.type in BUILDING_MAP)) return null;
    if (t.fauna && !(t.fauna.type in FAUNA_DATA)) return null;
    validTiles.push({
      ...t,
      x: toSafeInt(t.x, i % GRID_SIZE, 0, GRID_SIZE - 1),
      y: toSafeInt(t.y, Math.floor(i / GRID_SIZE), 0, GRID_SIZE - 1),
      fertility: toSafeInt(t.fertility, 50, 0, 100),
      resourceAmount: toSafeInt(t.resourceAmount, 0, 0, 500),
      explored: typeof t.explored === 'boolean' ? t.explored : true,
      floodRisk: Boolean(t.floodRisk),
      site: typeof t.site === 'string' && t.site in ARCHAEOLOGY_SITE_MAP ? (t.site as ArchaeologySiteId) : null,
      siteClaimed: Boolean(t.siteClaimed),
      building: t.building
        ? {
            type: t.building.type,
            level: toSafeInt(t.building.level, 1, 1, MAX_BUILDING_LEVEL),
            condition: toSafeInt(t.building.condition, 100, 10, 100),
            builtTurn: toSafeInt(t.building.builtTurn, 1, 1, 99999),
          }
        : null,
      fauna: t.fauna
        ? {
            id: typeof t.fauna.id === 'string' && t.fauna.id ? t.fauna.id : nextId('fauna'),
            type: t.fauna.type,
            count: toSafeInt(t.fauna.count, 1, 1, 20),
            alertness: toSafeInt(t.fauna.alertness, 15, 0, 100),
          }
        : null,
    });
  }

  // Sanitize resources
  const cleanResources = {} as Resources;
  for (const key of ALL_RESOURCE_KEYS) {
    cleanResources[key] = toSafeInt((parsed.resources as Record<string, unknown>)[key], 0, 0, 99999);
  }

  // Sanitize identity
  const rawId = parsed.identity;
  const clanKey = rawId && rawId.clanId in CLAN_MAP ? rawId.clanId : DEFAULT_IDENTITY.clanId;
  const clan = CLAN_MAP[clanKey];
  const cleanIdentity: TribeIdentity = {
    clanId: clan.id,
    bannerColor: clan.bannerColor,
    tribeName:
      typeof rawId?.tribeName === 'string' && rawId.tribeName.trim().length > 0
        ? rawId.tribeName.trim().slice(0, 24)
        : clan.defaultTribeName,
    leaderName:
      typeof rawId?.leaderName === 'string' && rawId.leaderName.trim().length > 0
        ? rawId.leaderName.trim().slice(0, 24)
        : clan.defaultLeaderName,
  };

  // Sanitize tribes
  const cleanTribes: TribeState[] = [];
  for (const tr of parsed.tribes) {
    if (!tr || typeof tr !== 'object' || typeof tr.id !== 'string' || typeof tr.name !== 'string') {
      return null;
    }
    const cleanInv = {} as Record<TradeableResourceKey, number>;
    const cleanScarcity = {} as Record<TradeableResourceKey, number>;
    for (const k of TRADEABLE_KEYS) {
      cleanInv[k] = toSafeInt(tr.inventory?.[k], 5, 0, 999);
      const sm = tr.scarcityMultipliers?.[k];
      cleanScarcity[k] = typeof sm === 'number' && Number.isFinite(sm) && sm > 0 ? sm : 1;
    }
    cleanTribes.push({
      ...tr,
      reputation: toSafeInt(tr.reputation, 10, -100, 100),
      inventory: cleanInv,
      scarcityMultipliers: cleanScarcity,
      urgentRequest:
        tr.urgentRequest &&
        typeof tr.urgentRequest === 'object' &&
        TRADEABLE_KEYS.includes(tr.urgentRequest.want) &&
        TRADEABLE_KEYS.includes(tr.urgentRequest.offer)
          ? {
              want: tr.urgentRequest.want,
              amount: toSafeInt(tr.urgentRequest.amount, 2, 1, 999),
              offer: tr.urgentRequest.offer,
              offerAmount: toSafeInt(tr.urgentRequest.offerAmount, 2, 1, 999),
              turnsLeft: toSafeInt(tr.urgentRequest.turnsLeft, 1, 1, 20),
            }
          : null,
    });
  }

  const cleanSites: ArchaeologySiteId[] = Array.isArray(parsed.discoveredSites)
    ? Array.from(new Set(parsed.discoveredSites.filter((id): id is ArchaeologySiteId => typeof id === 'string' && id in ARCHAEOLOGY_SITE_MAP)))
    : [];
  const cleanArtifacts: ArtifactId[] = Array.isArray(parsed.unlockedArtifacts)
    ? Array.from(new Set(parsed.unlockedArtifacts.filter((id): id is ArtifactId => typeof id === 'string' && id in ARTIFACT_MAP)))
    : [];
  const cleanDoctrines: Partial<Record<EraId, DoctrineId>> = {};
  if (parsed.activeDoctrines && typeof parsed.activeDoctrines === 'object') {
    for (const [ek, dv] of Object.entries(parsed.activeDoctrines)) {
      if (ek in ERA_MAP && typeof dv === 'string' && dv in DOCTRINE_MAP && DOCTRINE_MAP[dv as DoctrineId].era === ek) {
        cleanDoctrines[ek as EraId] = dv as DoctrineId;
      }
    }
  }
  const cleanExpeditions: ActiveExpedition[] = Array.isArray(parsed.activeExpeditions)
    ? parsed.activeExpeditions
        .filter((e): e is ActiveExpedition => Boolean(e && typeof e === 'object' && typeof e.routeId === 'string' && e.routeId in EXPEDITION_ROUTE_MAP))
        .slice(0, 4)
        .map((e) => {
          const def = EXPEDITION_ROUTE_MAP[e.routeId];
          return {
            id: typeof e.id === 'string' && e.id ? e.id : nextId('exp'),
            routeId: e.routeId,
            crew: toSafeInt(e.crew, def.crewRequired, 1, 6),
            turnsRemaining: toSafeInt(e.turnsRemaining, 1, 1, 10),
            totalTurns: toSafeInt(e.totalTurns, def.durationTurns, 1, 10),
            launchedTurn: toSafeInt(e.launchedTurn, 1, 1, 99999),
          };
        })
    : [];
  const cleanPendingChain: PendingEventChain | null =
    parsed.pendingEventChain &&
    typeof parsed.pendingEventChain === 'object' &&
    typeof parsed.pendingEventChain.eventId === 'string'
      ? {
          eventId: parsed.pendingEventChain.eventId,
          triggerTurn: toSafeInt(parsed.pendingEventChain.triggerTurn, 1, 1, 99999),
        }
      : null;
  const sundalandFlooded = Boolean(parsed.sundalandFlooded);
  const floodCountdown =
    typeof parsed.floodCountdown === 'number' && Number.isFinite(parsed.floodCountdown)
      ? toSafeInt(parsed.floodCountdown, 0, 0, FLOOD_COUNTDOWN_TURNS)
      : null;
  const rawStage = parsed.floodStage;
  const floodStage: 0 | 1 | 2 | 3 =
    rawStage === 0 || rawStage === 1 || rawStage === 2 || rawStage === 3
      ? rawStage
      : sundalandFlooded
      ? 3
      : 0;
  const validVictoryType =
    parsed.victoryType === 'MONUMEN' || parsed.victoryType === 'MARITIM' || parsed.victoryType === 'LUMBUNG'
      ? parsed.victoryType
      : undefined;

  const pop = toSafeInt(parsed.population, 6, 0, 500);
  const injured = toSafeInt(parsed.injuredCount, 0, 0, Math.max(0, pop - 1));
  const laborMax = getEffectiveLaborMax(pop, injured, cleanExpeditions);
  const laborAvailable = toSafeInt(parsed.laborAvailable, laborMax, 0, laborMax);

  const unlockedTechs = Array.isArray(parsed.unlockedTechs)
    ? parsed.unlockedTechs.filter((id): id is string => typeof id === 'string' && id in TECH_MAP)
    : ['api_purba'];
  if (!unlockedTechs.includes('api_purba')) unlockedTechs.unshift('api_purba');

  const validPhase =
    parsed.phase === 'PLAYING' ||
    parsed.phase === 'VICTORY' ||
    parsed.phase === 'GAME_OVER' ||
    parsed.phase === 'TITLE_MENU'
      ? parsed.phase
      : 'PLAYING';

  const validDifficulty: Difficulty =
    parsed.difficulty === 'PENGEMBARA' ||
    parsed.difficulty === 'BERTAHAN' ||
    parsed.difficulty === 'REALISTIS'
      ? parsed.difficulty
      : 'BERTAHAN';

  const validTimeMode: TimeMode =
    parsed.timeMode === 'REAL_TIME' ? 'REAL_TIME' : 'TURN_BASED';

  return {
    ...(parsed as GameState),
    phase: validPhase,
    endlessMode: Boolean(parsed.endlessMode),
    victoryType: validVictoryType,
    difficulty: validDifficulty,
    timeMode: validTimeMode,
    identity: cleanIdentity,
    tutorialStep: toSafeInt(parsed.tutorialStep, 6, 0, 6),
    tutorialDismissed: typeof parsed.tutorialDismissed === 'boolean' ? parsed.tutorialDismissed : true,
    turn: toSafeInt(parsed.turn, 1, 1, 99999),
    yearNumeric:
      typeof parsed.yearNumeric === 'number' && Number.isFinite(parsed.yearNumeric)
        ? Math.round(parsed.yearNumeric)
        : -18500,
    sundalandFlooded,
    floodCountdown,
    floodStage,
    volcanicFertilityTurns: toSafeInt(parsed.volcanicFertilityTurns, 0, 0, 20),
    bartersThisTurn: toSafeInt(parsed.bartersThisTurn, 0, 0, getMaxBartersPerTurn({ activeDoctrines: cleanDoctrines })),
    barteredTribeIdsThisTurn: Array.isArray(parsed.barteredTribeIdsThisTurn)
      ? parsed.barteredTribeIdsThisTurn.filter((id): id is string => typeof id === 'string')
      : [],
    giftedTribeIdsThisTurn: Array.isArray(parsed.giftedTribeIdsThisTurn)
      ? parsed.giftedTribeIdsThisTurn.filter((id): id is string => typeof id === 'string')
      : [],
    resources: cleanResources,
    population: pop,
    injuredCount: injured,
    laborMax,
    laborAvailable,
    health: toSafeInt(parsed.health, 80, 0, 100),
    warmth: toSafeInt(parsed.warmth, 75, 0, 100),
    cohesion: toSafeInt(parsed.cohesion, 80, 0, 100),
    gridSize: GRID_SIZE,
    tiles: validTiles,
    unlockedTechs,
    tribes: cleanTribes,
    discoveredSites: cleanSites,
    unlockedArtifacts: cleanArtifacts,
    activeDoctrines: cleanDoctrines,
    activeExpeditions: cleanExpeditions,
    expeditionsCompleted: toSafeInt(parsed.expeditionsCompleted, 0, 0, 9999),
    prosperityStreak: toSafeInt(parsed.prosperityStreak, 0, 0, 999),
    seenEventIds: Array.isArray(parsed.seenEventIds)
      ? parsed.seenEventIds.filter((id): id is string => typeof id === 'string').slice(0, 40)
      : [],
    eventFlags: Array.isArray(parsed.eventFlags)
      ? parsed.eventFlags.filter((id): id is string => typeof id === 'string').slice(0, 40)
      : [],
    pendingEventChain: cleanPendingChain,
    chronicle: Array.isArray(parsed.chronicle) ? parsed.chronicle.slice(0, 60) : [],
    activeEvent:
      parsed.activeEvent &&
      typeof parsed.activeEvent === 'object' &&
      typeof parsed.activeEvent.id === 'string' &&
      typeof parsed.activeEvent.title === 'string' &&
      typeof parsed.activeEvent.description === 'string' &&
      Array.isArray(parsed.activeEvent.options) &&
      parsed.activeEvent.options.length > 0 &&
      parsed.activeEvent.options.every(
        (o) => o && typeof o === 'object' && typeof o.id === 'string' && typeof o.label === 'string'
      )
        ? parsed.activeEvent
        : null,
    stats: {
      huntsWon: toSafeInt(parsed.stats?.huntsWon, 0),
      bartersCompleted: toSafeInt(parsed.stats?.bartersCompleted, 0),
      buildingsBuilt: toSafeInt(parsed.stats?.buildingsBuilt, 2),
      peakPopulation: toSafeInt(parsed.stats?.peakPopulation, pop),
      floodSurvived: Boolean(parsed.stats?.floodSurvived),
    },
  };
}

export function saveGameToStorage(state: GameState): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGameFromStorage(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return validateAndHydrateGameState(parsed);
  } catch {
    return null;
  }
}

export function exportSaveJson(state: GameState): string {
  return JSON.stringify(
    {
      format: 'nusantara-purba-save',
      version: 1,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2
  );
}

const MAX_IMPORT_BYTES = 512 * 1024; // 512 KB cap for safety

export function parseImportedSaveJson(jsonText: string): { state: GameState | null; error?: string } {
  if (!jsonText || jsonText.length > MAX_IMPORT_BYTES) {
    return { state: null, error: 'Ukuran file save tidak valid atau terlalu besar (maks 512 KB).' };
  }
  try {
    const parsed: unknown = JSON.parse(jsonText);
    const candidate =
      parsed && typeof parsed === 'object' && 'state' in parsed
        ? (parsed as { state: unknown }).state
        : parsed;
    const validated = validateAndHydrateGameState(candidate);
    if (!validated) {
      return { state: null, error: 'Format file save tidak sesuai atau data korup.' };
    }
    return { state: validated };
  } catch {
    return { state: null, error: 'File JSON tidak dapat dibaca. Pastikan memilih file cadangan yang benar.' };
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
