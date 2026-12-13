// Customary law (Hukum Adat) doctrine checks and adoption.

import { DOCTRINES, DOCTRINE_MAP } from '../content';
import { ERAS, ERA_MAP } from '../data';
import type { ChronicleEntry, DoctrineDef, DoctrineId, EraId, GameState } from '../types';
import { formatYear, nextId } from './core';

export function hasDoctrine(state: GameState | undefined, doctrineId: DoctrineId): boolean {
  if (!state?.activeDoctrines) return false;
  const def = DOCTRINE_MAP[doctrineId];
  if (!def) return false;
  return state.activeDoctrines[def.era] === doctrineId;
}

export function getDoctrinesForEra(era: EraId): DoctrineDef[] {
  return DOCTRINES.filter((d) => d.era === era);
}

export function getAvailableDoctrineEras(state: GameState): EraId[] {
  const currentOrder = ERA_MAP[state.era].order;
  return ERAS.filter((e) => e.order <= currentOrder && !state.activeDoctrines?.[e.id]).map(
    (e) => e.id
  );
}

export function canAdoptDoctrine(
  state: GameState,
  doctrineId: DoctrineId
): { ok: boolean; reason?: string } {
  const def = DOCTRINE_MAP[doctrineId];
  if (!def) return { ok: false, reason: 'Hukum adat tidak ditemukan.' };
  const eraDef = ERA_MAP[def.era];
  if (eraDef.order > ERA_MAP[state.era].order) {
    return { ok: false, reason: `Terbuka setelah memasuki Era ${eraDef.name}.` };
  }
  const existing = state.activeDoctrines?.[def.era];
  if (existing) {
    const existingName = DOCTRINE_MAP[existing]?.name ?? existing;
    return { ok: false, reason: `Era ${eraDef.name} sudah menetapkan ${existingName}.` };
  }
  return { ok: true };
}

export function adoptDoctrine(
  state: GameState,
  doctrineId: DoctrineId
): { state: GameState; error?: string; message?: string } {
  const check = canAdoptDoctrine(state, doctrineId);
  if (!check.ok) return { state, error: check.reason };

  const def = DOCTRINE_MAP[doctrineId];
  const eraName = ERA_MAP[def.era].name;
  const msg = `Menetapkan Hukum Adat ${eraName}: ${def.name}.`;

  const entry: ChronicleEntry = {
    id: nextId('log'),
    turn: state.turn,
    yearLabel: formatYear(state.yearNumeric),
    era: state.era,
    category: 'ADAT',
    text: `${msg} ${def.benefits[0]}.`,
  };

  return {
    state: {
      ...state,
      activeDoctrines: {
        ...state.activeDoctrines,
        [def.era]: doctrineId,
      },
      cohesion: Math.min(100, state.cohesion + 4),
      chronicle: [entry, ...state.chronicle].slice(0, 60),
    },
    message: msg,
  };
}
