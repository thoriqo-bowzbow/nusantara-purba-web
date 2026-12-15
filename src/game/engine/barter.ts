// Tribal valuation, anti-arbitrage spread, barter deals, urgent caravans, and gifts.

import { RESOURCE_META, TRADEABLE_KEYS } from '../data';
import type {
  ChronicleEntry,
  GameState,
  TradeableResourceKey,
  TribeState,
  WeatherType,
} from '../types';
import { VICTORY_META } from '../content';
import {
  BARTER_LABOR_COST,
  formatYear,
  getMaxBartersPerTurn,
  MIN_BARTER_VALUE_FOR_BONUS,
  nextId,
} from './core';
import { evaluateVictory } from './victory';

export function getWeatherBarterMod(weather: WeatherType, key: TradeableResourceKey): number {
  if (weather === 'BADAI_ES' || weather === 'KABUT_BEKU') {
    if (key === 'kayu' || key === 'kulitKain') return 1.3;
  }
  if (weather === 'KEMARAU_PANJANG') {
    if (key === 'panganSegar' || key === 'panganAwet') return 1.35;
  }
  if (weather === 'ABU_VULKANIK' || weather === 'BADAI_PETIR') {
    if (key === 'herbal') return 1.35;
  }
  return 1.0;
}

export function getTribeItemValuation(
  state: GameState,
  tribe: TribeState,
  key: TradeableResourceKey
): number {
  const base = RESOURCE_META[key].baseValue;
  const scarcity = tribe.scarcityMultipliers[key] ?? 1;
  const weatherMod = getWeatherBarterMod(state.weather, key);
  return Math.round(base * scarcity * weatherMod * 10) / 10;
}

export function getTribeTradeSpread(state: GameState, tribe: TribeState): number {
  let spread = 1.4;
  if (tribe.reputation >= 60) spread -= 0.18;
  else if (tribe.reputation >= 25) spread -= 0.1;
  else if (tribe.reputation < -10) spread += 0.15;

  if (state.unlockedTechs.includes('rakit_bambu')) spread -= 0.07;
  if (state.tiles.some((t) => t.building?.type === 'dermaga_barter')) spread -= 0.1;
  if (state.tiles.some((t) => t.building?.type === 'pasar_barter')) spread -= 0.08;

  // Floor strictly above 1.0 so round-trip barter on the same tribe can never profit
  return Math.round(Math.max(1.05, spread) * 100) / 100;
}

export function evaluateBarterDeal(
  state: GameState,
  tribe: TribeState,
  playerOffer: Partial<Record<TradeableResourceKey, number>>,
  playerRequest: Partial<Record<TradeableResourceKey, number>>
): {
  offerValue: number;
  requestValue: number;
  spread: number;
  ratio: number;
  verdict: 'KOSONG' | 'DUPLIKAT' | 'DITOLAK' | 'KURANG' | 'ADIL' | 'MENGUNTUNGKAN';
  accepted: boolean;
  repGain: number;
  knowledgeGain: number;
  grantsCulturalBonus: boolean;
} {
  let offerVal = 0;
  let reqVal = 0;
  let hasDuplicate = false;

  for (const key of TRADEABLE_KEYS) {
    const oQty = Math.max(0, Math.floor(playerOffer[key] ?? 0));
    const rQty = Math.max(0, Math.floor(playerRequest[key] ?? 0));
    if (oQty > 0 && rQty > 0) hasDuplicate = true;
    const unitVal = getTribeItemValuation(state, tribe, key);
    offerVal += oQty * unitVal;
    reqVal += rQty * unitVal;
  }

  const spread = getTribeTradeSpread(state, tribe);
  const effectiveOffer = Math.round(offerVal * 10) / 10;
  const effectiveRequest = Math.round(reqVal * spread * 10) / 10;
  const alreadyBarteredTribe = state.barteredTribeIdsThisTurn.includes(tribe.id);
  const eligibleBonus = !alreadyBarteredTribe && effectiveOffer >= MIN_BARTER_VALUE_FOR_BONUS;
  const manikBonus = eligibleBonus && state.unlockedArtifacts?.includes('manik_buni') ? 1 : 0;
  const aksaraRepBonus =
    eligibleBonus && state.tiles.some((t) => t.building?.type === 'balai_aksara') ? 2 : 0;

  if (hasDuplicate) {
    return {
      offerValue: effectiveOffer,
      requestValue: effectiveRequest,
      spread,
      ratio: 0,
      verdict: 'DUPLIKAT',
      accepted: false,
      repGain: 0,
      knowledgeGain: 0,
      grantsCulturalBonus: false,
    };
  }

  if (effectiveOffer <= 0 || effectiveRequest <= 0) {
    return {
      offerValue: effectiveOffer,
      requestValue: effectiveRequest,
      spread,
      ratio: 0,
      verdict: 'KOSONG',
      accepted: false,
      repGain: 0,
      knowledgeGain: 0,
      grantsCulturalBonus: eligibleBonus,
    };
  }

  const ratio = effectiveOffer / effectiveRequest;

  if (ratio >= 1.25) {
    return {
      offerValue: effectiveOffer,
      requestValue: effectiveRequest,
      spread,
      ratio,
      verdict: 'MENGUNTUNGKAN',
      accepted: true,
      repGain: eligibleBonus ? 6 + manikBonus + aksaraRepBonus : 0,
      knowledgeGain: eligibleBonus ? 2 : 0,
      grantsCulturalBonus: eligibleBonus,
    };
  }
  if (ratio >= 1.0) {
    return {
      offerValue: effectiveOffer,
      requestValue: effectiveRequest,
      spread,
      ratio,
      verdict: 'ADIL',
      accepted: true,
      repGain: eligibleBonus ? 3 + manikBonus + aksaraRepBonus : 0,
      knowledgeGain: eligibleBonus ? 2 : 0,
      grantsCulturalBonus: eligibleBonus,
    };
  }
  if (ratio >= 0.85) {
    return {
      offerValue: effectiveOffer,
      requestValue: effectiveRequest,
      spread,
      ratio,
      verdict: 'KURANG',
      accepted: false,
      repGain: 0,
      knowledgeGain: 0,
      grantsCulturalBonus: eligibleBonus,
    };
  }
  return {
    offerValue: effectiveOffer,
    requestValue: effectiveRequest,
    spread,
    ratio,
    verdict: 'DITOLAK',
    accepted: false,
    repGain: 0,
    knowledgeGain: 0,
    grantsCulturalBonus: eligibleBonus,
  };
}

export function executeBarterDeal(
  state: GameState,
  tribeId: string,
  playerOffer: Partial<Record<TradeableResourceKey, number>>,
  playerRequest: Partial<Record<TradeableResourceKey, number>>
): { state: GameState; error?: string; message?: string } {
  const tribe = state.tribes.find((t) => t.id === tribeId);
  if (!tribe) return { state, error: 'Suku tidak ditemukan.' };

  const maxBarters = getMaxBartersPerTurn(state);
  if (state.bartersThisTurn >= maxBarters) {
    return { state, error: `Batas barter musim ini tercapai (maks ${maxBarters} transaksi/musim).` };
  }
  if (state.laborAvailable < BARTER_LABOR_COST) {
    return { state, error: `Butuh ${BARTER_LABOR_COST} tenaga warga untuk mengirim utusan barter.` };
  }

  const evalResult = evaluateBarterDeal(state, tribe, playerOffer, playerRequest);
  if (evalResult.verdict === 'DUPLIKAT') {
    return { state, error: 'Tidak dapat menukar jenis komoditas yang sama bolak-balik.' };
  }
  if (!evalResult.accepted) {
    return { state, error: 'Tawaran barter belum disepakati oleh tetua suku.' };
  }

  // Validate stock with sanitized non-negative integers
  for (const key of TRADEABLE_KEYS) {
    const oQty = Math.max(0, Math.floor(playerOffer[key] ?? 0));
    const rQty = Math.max(0, Math.floor(playerRequest[key] ?? 0));
    if (oQty > state.resources[key]) {
      return { state, error: `Stok ${RESOURCE_META[key].label} milik desa tidak mencukupi.` };
    }
    if (rQty > tribe.inventory[key]) {
      return { state, error: `Stok ${RESOURCE_META[key].label} milik ${tribe.name} tidak mencukupi.` };
    }
  }

  const newResources = { ...state.resources };
  const newTribes = state.tribes.map((t) => {
    if (t.id !== tribeId) return t;
    const newInv = { ...t.inventory };
    for (const key of TRADEABLE_KEYS) {
      const oQty = Math.max(0, Math.floor(playerOffer[key] ?? 0));
      const rQty = Math.max(0, Math.floor(playerRequest[key] ?? 0));
      newResources[key] = Math.max(0, newResources[key] - oQty + rQty);
      newInv[key] = Math.max(0, newInv[key] + oQty - rQty);
    }
    return {
      ...t,
      inventory: newInv,
      reputation: Math.min(100, t.reputation + evalResult.repGain),
    };
  });

  newResources.pengetahuan += evalResult.knowledgeGain;
  const updatedBarteredIds =
    evalResult.grantsCulturalBonus && !state.barteredTribeIdsThisTurn.includes(tribeId)
      ? [...state.barteredTribeIdsThisTurn, tribeId]
      : state.barteredTribeIdsThisTurn;

  const bonusText =
    evalResult.grantsCulturalBonus
      ? ` (+${evalResult.repGain} Reputasi, +${evalResult.knowledgeGain} Pengetahuan)`
      : ' (tanpa bonus ilmu/rep tambahan musim ini)';

  const newChronicle: ChronicleEntry[] = [
    {
      id: nextId('log'),
      turn: state.turn,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'BARTER' as const,
      text: `Kesepakatan barter tercapai dengan ${tribe.name}${bonusText}.`,
    },
    ...state.chronicle,
  ].slice(0, 60);

  const candidate: GameState = {
    ...state,
    resources: newResources,
    laborAvailable: Math.max(0, state.laborAvailable - BARTER_LABOR_COST),
    bartersThisTurn: state.bartersThisTurn + 1,
    barteredTribeIdsThisTurn: updatedBarteredIds,
    tribes: newTribes,
    chronicle: newChronicle,
    stats: {
      ...state.stats,
      bartersCompleted: state.stats.bartersCompleted + 1,
    },
  };
  const winType = evaluateVictory(candidate);
  if (winType) {
    candidate.phase = 'VICTORY';
    candidate.victoryType = winType;
    candidate.chronicle = [
      {
        id: nextId('log'),
        turn: state.turn,
        yearLabel: formatYear(state.yearNumeric),
        era: state.era,
        category: 'ERA' as const,
        text: `${VICTORY_META[winType].title} tercapai! ${VICTORY_META[winType].epilogue}`,
      },
      ...candidate.chronicle,
    ].slice(0, 60);
  }
  return {
    state: candidate,
    message: `Barter dengan ${tribe.name} berhasil${bonusText}.`,
  };
}

export function fulfillUrgentCaravan(
  state: GameState,
  tribeId: string
): { state: GameState; error?: string; message?: string } {
  const tribe = state.tribes.find((t) => t.id === tribeId);
  if (!tribe || !tribe.urgentRequest) return { state, error: 'Tidak ada permintaan kafilah aktif.' };
  const req = tribe.urgentRequest;
  if (state.resources[req.want] < req.amount) {
    return { state, error: `Stok ${RESOURCE_META[req.want].label} kurang (butuh ${req.amount}).` };
  }

  const newResources = { ...state.resources };
  newResources[req.want] -= req.amount;
  newResources[req.offer] += req.offerAmount;
  newResources.pengetahuan += 4;

  const newTribes = state.tribes.map((t) =>
    t.id === tribeId
      ? { ...t, reputation: Math.min(100, t.reputation + 14), urgentRequest: null }
      : t
  );

  const msg = `Memenuhi permintaan darurat ${tribe.name}: menukar ${req.amount} ${RESOURCE_META[req.want].shortLabel} dengan ${req.offerAmount} ${RESOURCE_META[req.offer].shortLabel} (+14 Reputasi).`;

  const candidate: GameState = {
    ...state,
    resources: newResources,
    tribes: newTribes,
    chronicle: [
      {
        id: nextId('log'),
        turn: state.turn,
        yearLabel: formatYear(state.yearNumeric),
        era: state.era,
        category: 'BARTER' as const,
        text: msg,
      },
      ...state.chronicle,
    ].slice(0, 60),
    stats: { ...state.stats, bartersCompleted: state.stats.bartersCompleted + 1 },
  };
  const winType = evaluateVictory(candidate);
  if (winType) {
    candidate.phase = 'VICTORY';
    candidate.victoryType = winType;
  }
  return { state: candidate, message: msg };
}

export function getGiftAmount(resourceKey: TradeableResourceKey): number {
  return resourceKey === 'gading' || resourceKey === 'bijihLogam' ? 2 : 5;
}

export function estimateGiftRepBoost(
  state: GameState,
  tribe: TribeState,
  resourceKey: TradeableResourceKey
): number {
  const amount = getGiftAmount(resourceKey);
  const raw = Math.round(getTribeItemValuation(state, tribe, resourceKey) * amount * 0.45);
  const aksaraBonus = state.tiles.some((t) => t.building?.type === 'balai_aksara') ? 2 : 0;
  return Math.max(6, Math.min(22, raw + aksaraBonus));
}

export function sendDiplomacyGift(
  state: GameState,
  tribeId: string,
  resourceKey: TradeableResourceKey
): { state: GameState; error?: string; message?: string } {
  const tribe = state.tribes.find((t) => t.id === tribeId);
  if (!tribe) return { state, error: 'Suku tidak ditemukan.' };
  if (state.giftedTribeIdsThisTurn.includes(tribeId)) {
    return { state, error: `Kamu sudah mengirim bingkisan ke ${tribe.name} musim ini.` };
  }
  const amount = getGiftAmount(resourceKey);
  if (state.resources[resourceKey] < amount) {
    return { state, error: `Butuh ${amount} ${RESOURCE_META[resourceKey].label} sebagai bingkisan diplomasi.` };
  }

  const clampedBoost = estimateGiftRepBoost(state, tribe, resourceKey);
  const newResources = { ...state.resources, [resourceKey]: state.resources[resourceKey] - amount };
  const newTribes = state.tribes.map((t) =>
    t.id === tribeId ? { ...t, reputation: Math.min(100, t.reputation + clampedBoost) } : t
  );

  const candidate: GameState = {
    ...state,
    resources: newResources,
    giftedTribeIdsThisTurn: [...state.giftedTribeIdsThisTurn, tribeId],
    tribes: newTribes,
    cohesion: Math.min(100, state.cohesion + 2),
  };
  const winType = evaluateVictory(candidate);
  if (winType) {
    candidate.phase = 'VICTORY';
    candidate.victoryType = winType;
  }
  return {
    state: candidate,
    message: `${tribe.name} menyambut hangat bingkisan ${amount} ${RESOURCE_META[resourceKey].shortLabel} (+${clampedBoost} Reputasi).`,
  };
}
