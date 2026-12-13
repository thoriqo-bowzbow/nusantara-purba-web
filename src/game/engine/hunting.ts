// Hunting probability model and expedition resolution.

import { FAUNA_DATA, WEATHER_META } from '../data';
import type {
  ChronicleEntry,
  FaunaType,
  FloatingFeedback,
  GameState,
  HuntTactic,
} from '../types';
import {
  nextId,
  formatYear,
  getEffectiveLaborMax,
  getTile,
  getWeaponPower,
} from './core';
import { hasDoctrine } from './doctrines';

export function calculateHuntOdds(
  state: GameState,
  faunaType: FaunaType,
  hunters: number,
  tactic: HuntTactic,
  alertness = 0
): {
  successChance: number;
  injuryRisk: number;
  meatExpected: number;
  hideExpected: number;
  ivoryExpected: number;
  knowledgeExpected: number;
  weaponPower: number;
  weatherMod: number;
  alertPenalty: number;
} {
  const fauna = FAUNA_DATA[faunaType];
  const weaponBonus =
    (state.discoveredSites?.includes('bangkai_stegodon') ? 1 : 0) +
    (state.unlockedArtifacts?.includes('belati_ngandong') ? 1 : 0);
  const weaponPower = getWeaponPower(state.unlockedTechs, weaponBonus);
  const hasHunterCamp = state.tiles.some((t) => t.building?.type === 'pos_pemburu');
  const weatherMod = WEATHER_META[state.weather].huntMod;

  let tacticSuccessMod = 0;
  let tacticRiskMod = 0;
  let yieldMult = 1;

  if (tactic === 'MENGENDAP') {
    tacticSuccessMod = 5;
    tacticRiskMod = -14;
    yieldMult = 0.85;
  } else if (tactic === 'KEPUNG') {
    tacticSuccessMod = hunters >= 3 ? 16 : 6;
    tacticRiskMod = -4;
    yieldMult = 1.1;
  } else {
    // SERANG_LANGSUNG
    tacticSuccessMod = 10;
    tacticRiskMod = 14;
    yieldMult = 1.25;
  }

  const groupTechMod = state.unlockedTechs.includes('perburuan_kelompok') ? 8 : 0;
  const bowRiskReduction = state.unlockedTechs.includes('busur_panah') ? 10 : 0;
  const campBonus = hasHunterCamp ? 8 : 0;

  const clanHuntBonus = state.identity?.clanId === 'sangiran' ? 10 : 0;
  const docSuccessMod = hasDoctrine(state, 'berburu_berkelanjutan') ? 10 : 0;
  const docRiskMod = hasDoctrine(state, 'perburuan_akbar') ? 5 : 0;
  if (hasDoctrine(state, 'perburuan_akbar')) {
    yieldMult *= 1.35;
  }
  const clampedAlert = Math.max(0, Math.min(100, alertness));
  const alertPenalty = Math.round(clampedAlert * 0.28);
  const alertRiskMod = Math.round(clampedAlert * 0.12);

  const rawSuccess =
    36 +
    hunters * 11 +
    weaponPower * 3.2 +
    campBonus +
    groupTechMod +
    clanHuntBonus +
    docSuccessMod +
    tacticSuccessMod +
    weatherMod -
    alertPenalty -
    fauna.difficulty * 6.5;

  const successChance = Math.max(12, Math.min(96, Math.round(rawSuccess)));

  const rawRisk =
    fauna.danger * 6.5 +
    tacticRiskMod +
    docRiskMod +
    alertRiskMod -
    weaponPower * 1.8 -
    hunters * 2.5 -
    bowRiskReduction -
    (groupTechMod > 0 ? 6 : 0) +
    (weatherMod < 0 ? Math.abs(weatherMod) * 0.4 : 0);

  const injuryRisk = Math.max(5, Math.min(82, Math.round(rawRisk)));

  return {
    successChance,
    injuryRisk,
    meatExpected: Math.round(fauna.meatYield * yieldMult),
    hideExpected: Math.round(fauna.hideYield * yieldMult),
    ivoryExpected: fauna.ivoryYield,
    knowledgeExpected: fauna.knowledgeYield,
    weaponPower,
    weatherMod,
    alertPenalty,
  };
}

export function executeHunt(
  state: GameState,
  x: number,
  y: number,
  hunters: number,
  tactic: HuntTactic
): {
  state: GameState;
  result: {
    success: boolean;
    injured: number;
    meat: number;
    hide: number;
    ivory: number;
    knowledge: number;
    summary: string;
  };
  feedback: FloatingFeedback;
} {
  const tile = getTile(state.tiles, x, y, state.gridSize);
  if (!tile || !tile.explored || !tile.fauna) {
    return {
      state,
      result: { success: false, injured: 0, meat: 0, hide: 0, ivory: 0, knowledge: 0, summary: 'Kawanan belum terpantau atau sudah berpindah.' },
      feedback: { id: nextId('fb'), tileX: x, tileY: y, text: 'Buruan hilang', color: '#94A3B8', createdAt: Date.now() },
    };
  }
  if (state.laborAvailable < 1) {
    return {
      state,
      result: { success: false, injured: 0, meat: 0, hide: 0, ivory: 0, knowledge: 0, summary: 'Tenaga warga habis untuk musim ini.' },
      feedback: { id: nextId('fb'), tileX: x, tileY: y, text: 'Tenaga habis', color: '#F87171', createdAt: Date.now() },
    };
  }

  const clampedHunters = Math.max(1, Math.min(Math.floor(hunters), state.laborAvailable));
  const fauna = FAUNA_DATA[tile.fauna.type];
  const odds = calculateHuntOdds(state, tile.fauna.type, clampedHunters, tactic, tile.fauna.alertness);

  const roll = Math.random() * 100;
  const success = roll <= odds.successChance;
  const riskRoll = Math.random() * 100;
  const injured = riskRoll <= odds.injuryRisk ? (fauna.danger >= 8 && Math.random() < 0.35 ? 2 : 1) : 0;
  const actualInjured = Math.min(injured, clampedHunters);

  const newResources = { ...state.resources };
  let meat = 0;
  let hide = 0;
  let ivory = 0;
  let knowledge = 0;

  if (success) {
    meat = odds.meatExpected;
    hide = odds.hideExpected;
    ivory = odds.ivoryExpected;
    knowledge = odds.knowledgeExpected;
    newResources.panganSegar += meat;
    newResources.kulitKain += hide;
    newResources.gading += ivory;
    newResources.pengetahuan += knowledge;
  } else {
    // Partial salvage & experience
    knowledge = Math.max(1, Math.floor(odds.knowledgeExpected / 2));
    newResources.pengetahuan += knowledge;
  }

  const newTiles = state.tiles.map((t) => {
    if (t.x === x && t.y === y && t.fauna) {
      const remaining = success ? t.fauna.count - 1 : t.fauna.count;
      return {
        ...t,
        fauna:
          remaining > 0
            ? {
                ...t.fauna,
                count: remaining,
                alertness: Math.min(
                  100,
                  t.fauna.alertness +
                    (hasDoctrine(state, 'berburu_berkelanjutan') ? 15 : hasDoctrine(state, 'perburuan_akbar') ? 33 : 25)
                ),
              }
            : null,
      };
    }
    return t;
  });

  const summary = success
    ? `Berhasil memburu ${fauna.name}! Memperoleh +${meat} Pangan Segar, +${hide} Kulit${ivory > 0 ? `, +${ivory} Gading` : ''}${actualInjured > 0 ? `. Namun ${actualInjured} pemburu terluka.` : '.'}`
    : `Perburuan ${fauna.name} gagal — satwa melarikan diri${actualInjured > 0 ? ` dan melukai ${actualInjured} pemburu.` : '.'}`;

  const newChronicle: ChronicleEntry[] = [
    {
      id: nextId('log'),
      turn: state.turn,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'PERBURUAN' as const,
      text: summary,
    },
    ...state.chronicle,
  ].slice(0, 60);

  const nextInjured = Math.min(Math.max(0, state.population - 1), state.injuredCount + actualInjured);
  const nextLaborMax = getEffectiveLaborMax(state.population, nextInjured, state.activeExpeditions);
  const nextLaborAvailable = Math.min(nextLaborMax, Math.max(0, state.laborAvailable - clampedHunters));

  return {
    state: {
      ...state,
      resources: newResources,
      laborMax: nextLaborMax,
      laborAvailable: nextLaborAvailable,
      injuredCount: nextInjured,
      health: Math.max(10, state.health - actualInjured * 5),
      cohesion: Math.min(100, Math.max(0, state.cohesion + (success ? 3 : -2))),
      tiles: newTiles,
      chronicle: newChronicle,
      stats: {
        ...state.stats,
        huntsWon: state.stats.huntsWon + (success ? 1 : 0),
      },
    },
    result: { success, injured: actualInjured, meat, hide, ivory, knowledge, summary },
    feedback: {
      id: nextId('fb'),
      tileX: x,
      tileY: y,
      text: success ? `+${meat} Pangan · +${hide} Kulit` : 'Perburuan Gagal',
      color: success ? '#34D399' : '#F87171',
      createdAt: Date.now(),
    },
  };
}
