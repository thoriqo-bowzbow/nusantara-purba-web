// Pure payload builders, sanitizers, and blueprint boundary guards for Firestore Cloud Saves.

import { validateAndHydrateGameState } from './engine/save';
import type { ClanId, Difficulty, EraId, GameState } from './types';

export const CLOUD_SAVE_SLOTS = ['slot-1', 'slot-2', 'slot-3'] as const;
export type CloudSaveSlotId = (typeof CLOUD_SAVE_SLOTS)[number];

export const CLOUD_SAVE_SCHEMA_VERSION = 2;

// Blueprint-synchronized limits (mirroring firebase-blueprint.json & firestore.rules)
export const DISPLAY_NAME_MAX_LEN = 80;
export const TRIBE_NAME_MAX_LEN = 24;
export const LEADER_NAME_MAX_LEN = 24;
export const PHOTO_URL_MAX_LEN = 512;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const PHOTO_URL_PATTERN = /^https:\/\/.*$/;

export interface CloudSaveRecord {
  slotId: CloudSaveSlotId;
  tribeName: string;
  leaderName: string;
  clanId: ClanId;
  era: EraId;
  difficulty: Difficulty;
  phase: GameState['phase'];
  turn: number;
  yearNumeric: number;
  population: number;
  updatedAtMs: number;
  state: GameState;
}

export function isValidCloudSlotId(value: string): value is CloudSaveSlotId {
  return (CLOUD_SAVE_SLOTS as readonly string[]).includes(value);
}

export function sanitizeDisplayName(name: string | null | undefined): string {
  const cleaned = (name ?? '').trim().slice(0, DISPLAY_NAME_MAX_LEN);
  return cleaned.length > 0 ? cleaned : 'Tetua Nusantara';
}

export function sanitizePhotoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.length < 8 || trimmed.length > PHOTO_URL_MAX_LEN) return null;
  return PHOTO_URL_PATTERN.test(trimmed) ? trimmed : null;
}

/**
 * Recursively converts any GameState value into a Firestore-safe native Map/List structure
 * (no `undefined` properties, no non-finite numbers, no JSON.stringify).
 */
export function stripUndefinedDeep(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out;
  }
  return null;
}

export function buildUserProfileCreatePayload<TTimestamp>(
  uid: string,
  displayName: string | null | undefined,
  photoUrl: string | null | undefined,
  timestampToken: TTimestamp
): Record<string, unknown> {
  if (!ID_PATTERN.test(uid) || uid.length === 0 || uid.length > 128) {
    throw new Error('ID akun pengguna tidak valid.');
  }
  return {
    uid,
    displayName: sanitizeDisplayName(displayName),
    photoUrl: sanitizePhotoUrl(photoUrl),
    createdAt: timestampToken,
    updatedAt: timestampToken,
  };
}

export function buildUserProfileUpdatePayload<TTimestamp>(
  displayName: string | null | undefined,
  photoUrl: string | null | undefined,
  timestampToken: TTimestamp
): Record<string, unknown> {
  return {
    displayName: sanitizeDisplayName(displayName),
    photoUrl: sanitizePhotoUrl(photoUrl),
    updatedAt: timestampToken,
  };
}

export function buildCloudSaveWritePayload<TTimestamp>(
  ownerId: string,
  slotId: CloudSaveSlotId,
  rawState: GameState,
  mode: 'create' | 'update',
  timestampToken: TTimestamp
): Record<string, unknown> {
  if (!ID_PATTERN.test(ownerId) || ownerId.length === 0 || ownerId.length > 128) {
    throw new Error('ID pemilik save cloud tidak valid.');
  }
  if (!isValidCloudSlotId(slotId)) {
    throw new Error('Slot penyimpanan cloud tidak dikenali.');
  }

  const hydrated = validateAndHydrateGameState(rawState);
  if (!hydrated) {
    throw new Error('Data permainan tidak lolos validasi sebelum disimpan ke cloud.');
  }

  const safeState = stripUndefinedDeep(hydrated) as Record<string, unknown>;
  const tribeName = hydrated.identity.tribeName.trim().slice(0, TRIBE_NAME_MAX_LEN) || 'Suku Nusantara';
  const leaderName = hydrated.identity.leaderName.trim().slice(0, LEADER_NAME_MAX_LEN) || 'Tetua';

  const mutableFields: Record<string, unknown> = {
    tribeName,
    leaderName,
    clanId: hydrated.identity.clanId,
    era: hydrated.era,
    difficulty: hydrated.difficulty,
    phase: hydrated.phase,
    turn: Math.max(1, Math.min(99999, Math.round(hydrated.turn))),
    yearNumeric: Math.max(-50000, Math.min(50000, Math.round(hydrated.yearNumeric))),
    population: Math.max(0, Math.min(500, Math.round(hydrated.population))),
    schemaVersion: CLOUD_SAVE_SCHEMA_VERSION,
    state: safeState,
    updatedAt: timestampToken,
  };

  if (mode === 'update') {
    return mutableFields;
  }

  return {
    ownerId,
    slotId,
    ...mutableFields,
    createdAt: timestampToken,
  };
}

/**
 * Lightweight fingerprint to detect no-op cloud writes and conserve Firestore quota.
 */
export function computeCloudSaveSignature(state: GameState): string {
  const r = state.resources;
  const builtCount = state.tiles.reduce((acc, t) => acc + (t.building ? t.building.level : 0), 0);
  const exploredCount = state.tiles.reduce((acc, t) => acc + (t.explored ? 1 : 0), 0);
  return [
    state.phase,
    state.endlessMode ? 1 : 0,
    state.turn,
    state.era,
    state.timeMode,
    state.identity.clanId,
    state.identity.tribeName,
    state.identity.leaderName,
    state.laborAvailable,
    state.population,
    state.injuredCount,
    state.health,
    state.warmth,
    state.cohesion,
    r.panganSegar,
    r.panganAwet,
    r.kayu,
    r.batu,
    r.kulitKain,
    r.bijihLogam,
    r.tembikar,
    r.garam,
    r.herbal,
    r.gading,
    r.pengetahuan,
    builtCount,
    exploredCount,
    state.unlockedTechs.length,
    state.newlyUnlockedBuildings?.length ?? 0,
    state.discoveredSites.length,
    state.unlockedArtifacts.length,
    Object.keys(state.activeDoctrines).length,
    state.activeExpeditions.length,
    state.stats.huntsWon,
    state.stats.bartersCompleted,
    state.stats.buildingsBuilt,
    state.tutorialStep,
    state.tutorialDismissed ? 1 : 0,
    state.activeEvent?.id ?? '',
    state.chronicle[0]?.id ?? '',
    state.story?.activeChapterId ?? '',
    state.story?.completedChapters?.length ?? 0,
    state.story?.legacyFlags?.length ?? 0,
    state.story?.entries?.length ?? 0,
    state.story?.pendingCutscene?.type ?? '',
  ].join('|');
}

function extractTimestampMs(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const maybeTs = raw as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === 'function') {
      const ms = maybeTs.toMillis();
      return Number.isFinite(ms) ? ms : 0;
    }
    if (typeof maybeTs.seconds === 'number' && Number.isFinite(maybeTs.seconds)) {
      return maybeTs.seconds * 1000;
    }
  }
  return 0;
}

export function parseCloudSaveDoc(
  slotId: string,
  raw: Record<string, unknown> | undefined
): CloudSaveRecord | null {
  if (!raw || !isValidCloudSlotId(slotId)) return null;
  if (typeof raw.schemaVersion === 'number' && raw.schemaVersion < CLOUD_SAVE_SCHEMA_VERSION) {
    return null;
  }
  const hydrated = validateAndHydrateGameState(raw.state);
  if (!hydrated) return null;

  return {
    slotId,
    tribeName: hydrated.identity.tribeName,
    leaderName: hydrated.identity.leaderName,
    clanId: hydrated.identity.clanId,
    era: hydrated.era,
    difficulty: hydrated.difficulty,
    phase: hydrated.phase,
    turn: hydrated.turn,
    yearNumeric: hydrated.yearNumeric,
    population: hydrated.population,
    updatedAtMs: extractTimestampMs(raw.updatedAt),
    state: hydrated,
  };
}
