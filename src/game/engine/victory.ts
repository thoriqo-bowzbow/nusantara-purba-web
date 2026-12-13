// Multi-path victory progress computation and evaluation.

import { VICTORY_META } from '../content';
import type { GameState, VictoryPathProgress, VictoryType } from '../types';

export const MONUMEN_HERITAGE_TARGET = 3;
export const MARITIM_REP_TARGET = 60;
export const MARITIM_EXPEDITION_TARGET = 3;
export const LUMBUNG_POP_TARGET = 18;
export const LUMBUNG_FOOD_TARGET = 40;
export const LUMBUNG_COHESION_TARGET = 80;
export const LUMBUNG_STREAK_TARGET = 5;

export function meetsLumbungConditionsNow(state: GameState): boolean {
  return (
    state.population >= LUMBUNG_POP_TARGET &&
    state.resources.panganAwet >= LUMBUNG_FOOD_TARGET &&
    state.cohesion >= LUMBUNG_COHESION_TARGET
  );
}

export function getVictoryProgress(state: GameState): VictoryPathProgress[] {
  const hasPendopo = state.tiles.some((t) => t.building?.type === 'pendopo_kedatuan');
  const hasPunden = state.tiles.some((t) => t.building?.type === 'punden_berundak');
  const heritageCount = (state.unlockedArtifacts?.length ?? 0) + (state.discoveredSites?.length ?? 0);
  const monumenDone = hasPendopo && hasPunden && heritageCount >= MONUMEN_HERITAGE_TARGET;
  const monumenPct = Math.round(
    ((hasPendopo ? 1 : 0) + (hasPunden ? 1 : 0) + Math.min(1, heritageCount / MONUMEN_HERITAGE_TARGET)) / 3 * 100
  );

  const hasDock = state.tiles.some((t) => t.building?.type === 'dermaga_barter');
  const totalTribes = Math.max(1, state.tribes.length);
  const alliedTribes = state.tribes.filter((t) => t.reputation >= MARITIM_REP_TARGET).length;
  const completedExp = state.expeditionsCompleted ?? 0;
  const maritimDone = hasDock && alliedTribes >= totalTribes && completedExp >= MARITIM_EXPEDITION_TARGET;
  const maritimPct = Math.round(
    ((hasDock ? 1 : 0) + alliedTribes / totalTribes + Math.min(1, completedExp / MARITIM_EXPEDITION_TARGET)) / 3 * 100
  );

  const streak = state.prosperityStreak ?? 0;
  const popOk = state.population >= LUMBUNG_POP_TARGET;
  const foodOk = state.resources.panganAwet >= LUMBUNG_FOOD_TARGET;
  const cohOk = state.cohesion >= LUMBUNG_COHESION_TARGET;
  const lumbungDone = streak >= LUMBUNG_STREAK_TARGET;
  const lumbungPct = Math.round(
    (Math.min(1, state.population / LUMBUNG_POP_TARGET) * 0.2 +
      Math.min(1, state.resources.panganAwet / LUMBUNG_FOOD_TARGET) * 0.2 +
      Math.min(1, state.cohesion / LUMBUNG_COHESION_TARGET) * 0.15 +
      Math.min(1, streak / LUMBUNG_STREAK_TARGET) * 0.45) *
      100
  );

  return [
    {
      type: 'MONUMEN',
      ...VICTORY_META.MONUMEN,
      percent: monumenDone ? 100 : Math.min(99, monumenPct),
      completed: monumenDone,
      criteria: [
        {
          label: 'Dirikan Pendopo Kedatuan',
          done: hasPendopo,
          detail: hasPendopo ? 'Berdiri' : 'Belum',
        },
        {
          label: 'Dirikan Punden Berundak',
          done: hasPunden,
          detail: hasPunden ? 'Berdiri' : 'Belum',
        },
        {
          label: `Kumpulkan ${MONUMEN_HERITAGE_TARGET} Warisan (Artefak + Situs)`,
          done: heritageCount >= MONUMEN_HERITAGE_TARGET,
          detail: `${heritageCount}/${MONUMEN_HERITAGE_TARGET}`,
        },
      ],
    },
    {
      type: 'MARITIM',
      ...VICTORY_META.MARITIM,
      percent: maritimDone ? 100 : Math.min(99, maritimPct),
      completed: maritimDone,
      criteria: [
        {
          label: 'Dirikan Dermaga Barter',
          done: hasDock,
          detail: hasDock ? 'Berdiri' : 'Belum',
        },
        {
          label: `Sekutu semua suku (Rep ≥ ${MARITIM_REP_TARGET})`,
          done: alliedTribes >= totalTribes,
          detail: `${alliedTribes}/${totalTribes}`,
        },
        {
          label: `Tuntaskan ${MARITIM_EXPEDITION_TARGET} ekspedisi Perahu Cadik`,
          done: completedExp >= MARITIM_EXPEDITION_TARGET,
          detail: `${completedExp}/${MARITIM_EXPEDITION_TARGET}`,
        },
      ],
    },
    {
      type: 'LUMBUNG',
      ...VICTORY_META.LUMBUNG,
      percent: lumbungDone ? 100 : Math.min(99, lumbungPct),
      completed: lumbungDone,
      criteria: [
        {
          label: `Populasi ≥ ${LUMBUNG_POP_TARGET} jiwa`,
          done: popOk,
          detail: `${state.population}/${LUMBUNG_POP_TARGET}`,
        },
        {
          label: `Pangan Awet ≥ ${LUMBUNG_FOOD_TARGET}`,
          done: foodOk,
          detail: `${state.resources.panganAwet}/${LUMBUNG_FOOD_TARGET}`,
        },
        {
          label: `Kohesi ≥ ${LUMBUNG_COHESION_TARGET}%`,
          done: cohOk,
          detail: `${state.cohesion}%`,
        },
        {
          label: `Pertahankan ${LUMBUNG_STREAK_TARGET} musim beruntun`,
          done: lumbungDone,
          detail: `${streak}/${LUMBUNG_STREAK_TARGET}`,
        },
      ],
    },
  ];
}

export function evaluateVictory(state: GameState): VictoryType | null {
  if (state.endlessMode || state.phase !== 'PLAYING') return null;
  const paths = getVictoryProgress(state);
  const won = paths.find((p) => p.completed);
  return won ? won.type : null;
}
