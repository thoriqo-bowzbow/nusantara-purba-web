// Village turn simulation, projection, predator raids, weather rolls, and resolveTurn.

import {
  getBuildingDisplayName,
  VICTORY_META,
} from '../content';
import {
  BUILDING_MAP,
  ERA_MAP,
  FAUNA_DATA,
  RESOURCE_META,
  TRADEABLE_KEYS,
  WEATHER_META,
} from '../data';
import type {
  ArchaeologySiteId,
  ArtifactId,
  BuildingType,
  ChronicleEntry,
  EraId,
  ExpeditionReport,
  FaunaType,
  FloatingFeedback,
  GameState,
  Resources,
  SeasonType,
  TribeState,
  TurnProjection,
  WeatherType,
  WorldTile,
} from '../types';
import {
  getLevelMultiplier,
  getConditionMultiplier,
  getFertilityMultiplier,
  nextId,
  formatYear,
  getEffectiveLaborMax,
  getNeighbors,
  getWeaponPower,
} from './core';
import { hasDoctrine } from './doctrines';
import { getStorageCapacity } from './village';
import { ERA_EVENTS, maybeGenerateEvent } from './events';
import { resolveExpeditionsForTurn } from './expeditions';
import { maybeTriggerStoryChapter } from './story';
import { evaluateVictory, meetsLumbungConditionsNow } from './victory';
import { applySundalandFloodWave, buildFloodCompleteEvent } from './worldGen';

export interface BuildingTickEntry {
  tile: WorldTile;
  active: boolean;
  woodUsed: number;
  gains: Partial<Resources>;
}

const WOOD_UPKEEP_PRIORITY: Partial<Record<BuildingType, number>> = {
  api_unggun: 1,
  pengasapan: 2,
  bengkel_tembikar: 3,
  tungku_perundagian: 4,
};

export function computePredatorThreat(state: GameState): number {
  const buildingTiles = state.tiles.filter((t) => Boolean(t.building));
  let threat = 0;
  for (const tile of state.tiles) {
    if (!tile.fauna) continue;
    const def = FAUNA_DATA[tile.fauna.type];
    if (!def.predator) continue;
    const minDist = buildingTiles.reduce(
      (best, bt) => Math.min(best, Math.abs(bt.x - tile.x) + Math.abs(bt.y - tile.y)),
      99
    );
    threat += tile.fauna.count * 7 + (minDist <= 3 ? 6 : 0);
  }
  return threat;
}

export function computeVillageSimulation(state: GameState): {
  entries: BuildingTickEntry[];
  projection: TurnProjection;
  inactiveNames: string[];
} {
  const weatherInfo = WEATHER_META[state.weather];
  const hasIrigasi = state.unlockedTechs.includes('irigasi_subak');
  const hasAksara = state.unlockedTechs.includes('aksara_yupa');
  const hasPandeBesi = state.unlockedTechs.includes('pande_besi');
  const hasSastraLontar = state.unlockedTechs.includes('sastra_lontar');
  const diffMult = state.difficulty === 'PENGEMBARA' ? 0.85 : state.difficulty === 'REALISTIS' ? 1.2 : 1.0;

  const builtTiles = state.tiles
    .filter((t) => Boolean(t.building))
    .sort((a, b) => {
      const pa = WOOD_UPKEEP_PRIORITY[a.building!.type] ?? 0;
      const pb = WOOD_UPKEEP_PRIORITY[b.building!.type] ?? 0;
      return pa - pb;
    });

  const hasSite = (id: ArchaeologySiteId) => state.discoveredSites?.includes(id) ?? false;
  const hasArt = (id: ArtifactId) => state.unlockedArtifacts?.includes(id) ?? false;
  const docCoast = hasDoctrine(state, 'penjaga_pantai');
  const docForest = hasDoctrine(state, 'pemukim_rimba');
  const docHuma = hasDoctrine(state, 'huma_tebas_bakar');
  const docSubak = hasDoctrine(state, 'subak_gotong_royong');
  const docUndagi = hasDoctrine(state, 'perserikatan_undagi');
  const docAncestor = hasDoctrine(state, 'pemujaan_leluhur');
  const docAgraris = hasDoctrine(state, 'kedatuan_agraris');
  const weaponBonus = (hasSite('bangkai_stegodon') ? 1 : 0) + (hasArt('belati_ngandong') ? 1 : 0);
  const passiveWood = hasArt('kapak_rote') ? 2 : 0;

  let woodPool = state.resources.kayu + passiveWood;
  let foodFreshGain = 0;
  let foodPreservedGain = 0;
  let woodNet = passiveWood;
  let stoneNet = 0;
  let oreNet = 0;
  let tembikarNet = 0;
  let kulitNet = 0;
  let garamNet = 0;
  let herbalNet = 0;
  let knowledgeGain = 2 + (state.identity?.clanId === 'maros' ? 1 : 0) + (hasSite('ceruk_maros') ? 1 : 0) + (hasArt('lukisan_leang') ? 1 : 0);
  let housingCapacity = 3;
  let warmthProvided = 8;
  let cohesionFromBuildings = 0;
  let flatCohesionBonus = (hasArt('lukisan_leang') ? 1 : 0) + (hasArt('nekara_pejeng') ? 3 : 0) + (docSubak ? 3 : 0);
  let flatHealthBonus = hasSite('mata_air_belerang') ? 2 : 0;
  let totalDefense =
    Math.floor(getWeaponPower(state.unlockedTechs, weaponBonus) * 0.5) +
    (hasArt('arca_pasemah') ? 4 : 0) +
    (docAncestor ? 4 : 0) +
    (docAgraris ? 6 : 0) +
    (hasPandeBesi ? 4 : 0);
  let spoilageReduction = hasSite('bukit_kerang') ? 0.08 : 0;
  let inactiveWoodBuildings = 0;
  const inactiveNames: string[] = [];
  const activeCampfireCoords = new Set<string>();
  const entries: BuildingTickEntry[] = [];

  for (const tile of builtTiles) {
    const b = tile.building!;
    const def = BUILDING_MAP[b.type];
    const neighbors = getNeighbors(state.tiles, tile.x, tile.y, state.gridSize);
    const lvlMult = getLevelMultiplier(b.level);
    const condMult = getConditionMultiplier(b.condition);
    const outputMult = lvlMult * condMult;

    const woodUpkeep = def.upkeep?.kayu ?? 0;
    const stoneUpkeep = def.upkeep?.batu ?? 0;
    const hasFuel = woodUpkeep === 0 || woodPool >= woodUpkeep;

    housingCapacity += Math.round(def.housing * lvlMult);
    totalDefense += Math.round(def.defense * lvlMult * condMult);

    if (!hasFuel) {
      inactiveWoodBuildings += 1;
      inactiveNames.push(getBuildingDisplayName(b.type, b.level));
      entries.push({ tile, active: false, woodUsed: 0, gains: {} });
      continue;
    }

    if (woodUpkeep > 0) {
      woodPool -= woodUpkeep;
      woodNet -= woodUpkeep;
    }
    if (stoneUpkeep > 0) {
      stoneNet -= stoneUpkeep;
    }

    if (b.type === 'api_unggun') {
      activeCampfireCoords.add(`${tile.x},${tile.y}`);
    }

    warmthProvided += Math.round(def.warmth * outputMult);
    cohesionFromBuildings += Math.round(def.cohesion * lvlMult);
    if (def.spoilageReduction > 0) {
      spoilageReduction += def.spoilageReduction + (b.level - 1) * 0.05;
    }

    let pFresh = def.production.panganSegar ?? 0;
    let pAwet = def.production.panganAwet ?? 0;
    let pWood = def.production.kayu ?? 0;
    let pStone = def.production.batu ?? 0;
    let pOre = def.production.bijihLogam ?? 0;
    let pTembikar = def.production.tembikar ?? 0;
    let pKulit = def.production.kulitKain ?? 0;
    let pGaram = def.production.garam ?? 0;
    let pHerbal = def.production.herbal ?? 0;
    let pKnow = def.production.pengetahuan ?? 0;

    if (b.type === 'pos_pemburu') {
      if (neighbors.some((n) => n.biome === 'hutan_purba') || tile.biome === 'hutan_purba') {
        pFresh += 2;
      }
      if (neighbors.some((n) => n.building?.type === 'jembatan_bambu')) {
        pFresh += 2;
      }
    }
    if (b.type === 'balai_tabib') {
      flatHealthBonus += 3;
      if (neighbors.some((n) => n.biome === 'hutan_purba') || tile.biome === 'hutan_purba') {
        pHerbal += 1;
      }
    }
    if (b.type === 'kemah_penebang') {
      if (neighbors.some((n) => n.biome === 'sungai')) pWood += 2;
      if (neighbors.some((n) => n.building?.type === 'jembatan_bambu')) pWood += 2;
      if (docForest) pWood += 2;
    }
    if (b.type === 'tambak_garam') {
      if (neighbors.some((n) => n.building?.type === 'pengasapan')) {
        pAwet += 2;
      }
    }
    if (b.type === 'tambang_galian' && hasPandeBesi) {
      pStone = Math.round(pStone * 1.2);
      pOre = Math.round(pOre * 1.2);
    }
    if (b.type === 'pengasapan') {
      if (neighbors.some((n) => n.biome === 'sungai' || n.biome === 'pesisir' || n.biome === 'laut') || tile.biome === 'pesisir') {
        pAwet += 2;
      }
      if (docCoast) {
        pAwet += 2;
        pGaram += 2;
      }
    }
    if (b.type === 'ladang_padi') {
      const adjIrrigation = neighbors.some((n) => n.building?.type === 'saluran_irigasi');
      const adjLivestock = neighbors.some((n) => n.building?.type === 'kandang_ternak');
      const adjBridge = neighbors.some((n) => n.building?.type === 'jembatan_bambu');
      let farmWeatherMult = weatherInfo.farmMod;
      if (state.weather === 'KEMARAU_PANJANG' && (hasIrigasi || adjIrrigation)) {
        farmWeatherMult = 0.85;
      }
      if (state.weather === 'KEMARAU_PANJANG' && docSubak) {
        farmWeatherMult = Math.max(farmWeatherMult, 0.9);
      }
      pFresh = Math.round(pFresh * getFertilityMultiplier(tile.fertility));
      if (tile.biome === 'tanah_vulkanik') pFresh = Math.round(pFresh * 1.2);
      if (neighbors.some((n) => n.biome === 'sungai')) pFresh += 4;
      if (adjIrrigation) pFresh += 3;
      if (adjLivestock) pFresh += 2;
      if (adjBridge) pFresh += 2;
      if (hasIrigasi) pFresh = Math.round(pFresh * 1.35);
      if (docHuma) pFresh = Math.round(pFresh * 1.35);
      if (docAgraris) pFresh = Math.round(pFresh * 1.25);
      if (state.volcanicFertilityTurns > 0) pFresh = Math.round(pFresh * 1.25);
      pFresh = Math.round(pFresh * farmWeatherMult);
    }
    if (b.type === 'lumbung_pangan') {
      pAwet += neighbors.filter((n) => n.building?.type === 'ladang_padi').length * 3;
    }
    if (b.type === 'bengkel_tembikar' && neighbors.some((n) => n.biome === 'sungai')) {
      pTembikar += 2;
    }
    if (b.type === 'tungku_perundagian') {
      if (neighbors.some((n) => n.building?.type === 'tambang_galian' || n.biome === 'tambang_batu')) {
        pOre += 3;
      }
      if (docUndagi) pOre += 2;
      if (hasPandeBesi) pOre = Math.round(pOre * 1.2);
    }
    if (b.type === 'punden_berundak' && docAncestor) {
      pKnow += 3;
      flatCohesionBonus += 4;
    }

    const scale = (v: number) => (v > 0 ? Math.max(1, Math.round(v * outputMult)) : 0);
    pFresh = scale(pFresh);
    pAwet = scale(pAwet);
    pWood = scale(pWood);
    pStone = scale(pStone);
    pOre = scale(pOre);
    pTembikar = scale(pTembikar);
    pKulit = scale(pKulit);
    pGaram = scale(pGaram);
    pHerbal = scale(pHerbal);
    pKnow = scale(pKnow);

    woodPool += pWood;
    foodFreshGain += pFresh;
    foodPreservedGain += pAwet;
    woodNet += pWood;
    stoneNet += pStone;
    oreNet += pOre;
    tembikarNet += pTembikar;
    kulitNet += pKulit;
    garamNet += pGaram;
    herbalNet += pHerbal;
    knowledgeGain += pKnow;

    entries.push({
      tile,
      active: true,
      woodUsed: woodUpkeep,
      gains: {
        panganSegar: pFresh,
        panganAwet: pAwet,
        kayu: pWood,
        batu: pStone,
        bijihLogam: pOre,
        tembikar: pTembikar,
        kulitKain: pKulit,
        garam: pGaram,
        herbal: pHerbal,
        pengetahuan: pKnow,
      },
    });
  }

  // Adjacency warmth applies only beside LIT campfires (paid wood upkeep)
  for (const tile of builtTiles) {
    const type = tile.building!.type;
    if (type === 'abris_kulit' || type === 'rumah_panggung') {
      const neighbors = getNeighbors(state.tiles, tile.x, tile.y, state.gridSize);
      if (neighbors.some((n) => activeCampfireCoords.has(`${n.x},${n.y}`))) {
        warmthProvided += 6;
      }
    }
  }

  if (hasAksara) {
    knowledgeGain = Math.round(knowledgeGain * 1.25);
  }
  if (hasSastraLontar) {
    knowledgeGain = Math.round(knowledgeGain * 1.15);
  }

  if (docAgraris) {
    housingCapacity = Math.round(housingCapacity * 1.2);
  }
  warmthProvided += Math.min(20, Math.floor(state.resources.kulitKain * 1.2));

  const storageCapacity = getStorageCapacity(state.tiles, state);
  const predatorThreat = computePredatorThreat(state);
  const foodConsumption = Math.ceil(state.population * 1.6 * diffMult);
  const baseSpoilageRate = state.weather === 'KEMARAU_PANJANG' ? 0.35 : 0.22;
  const effectiveSpoilageRate = Math.max(0.05, baseSpoilageRate * (1 - Math.min(0.75, spoilageReduction)));
  const foodSpoilage = Math.floor(state.resources.panganSegar * effectiveSpoilageRate);

  const warmthTarget = weatherInfo.warmthDemand + Math.floor(state.population * 0.9);
  const warmthDeficit = warmthProvided < warmthTarget;

  let healthDelta = 3 + flatHealthBonus - weatherInfo.healthRisk;
  if (warmthDeficit) healthDelta -= 6;
  if (state.resources.panganSegar + state.resources.panganAwet + foodFreshGain + foodPreservedGain < foodConsumption) {
    healthDelta -= 12;
  }
  if (state.population > housingCapacity) {
    healthDelta -= 4;
  }

  let cohesionDelta = Math.min(6, Math.floor(cohesionFromBuildings / 6)) + flatCohesionBonus - (state.population > housingCapacity ? 5 : 0);
  if (warmthDeficit) cohesionDelta -= 4;
  if (inactiveWoodBuildings > 0) cohesionDelta -= Math.min(4, inactiveWoodBuildings * 2);

  return {
    entries,
    inactiveNames,
    projection: {
      foodGain: foodFreshGain + foodPreservedGain,
      foodConsumption,
      foodSpoilage,
      woodNet,
      stoneNet,
      oreNet,
      tembikarNet,
      kulitNet,
      garamNet,
      herbalNet,
      knowledgeGain,
      housingCapacity,
      storageCapacity,
      totalDefense,
      predatorThreat,
      inactiveWoodBuildings,
      warmthTarget,
      warmthProvided,
      cohesionDelta,
      healthDelta,
    },
  };
}

export function calculateTurnProjection(state: GameState): TurnProjection {
  return computeVillageSimulation(state).projection;
}

export function rollWeatherAndSeason(era: EraId, currentTurn: number): { season: SeasonType; weather: WeatherType } {
  const climate = ERA_MAP[era].climateMode;
  const r = Math.random();

  if (climate === 'ICE_AGE') {
    const season: SeasonType = currentTurn % 2 === 0 ? 'DINGIN_SUNDALAND' : 'ANGIN_GLASIAL';
    if (r < 0.42) return { season, weather: 'CERAH_DINGIN' };
    if (r < 0.78) return { season, weather: 'KABUT_BEKU' };
    return { season, weather: 'BADAI_ES' };
  }

  if (climate === 'HOLOCENE_TRANSITION') {
    const season: SeasonType = currentTurn % 3 === 0 ? 'TRANSISI_CAIR' : currentTurn % 3 === 1 ? 'MONSUN_BARAT' : 'PANCAROBA';
    if (r < 0.35) return { season, weather: 'CERAH_TROPIS' };
    if (r < 0.72) return { season, weather: 'HUJAN_MONSUN' };
    if (r < 0.9) return { season, weather: 'BADAI_PETIR' };
    return { season, weather: 'ABU_VULKANIK' };
  }

  // TROPICAL
  const seasonCycle: SeasonType[] = ['MONSUN_BARAT', 'PANCAROBA', 'MONSUN_TIMUR', 'PANCAROBA'];
  const season = seasonCycle[currentTurn % seasonCycle.length];
  if (season === 'MONSUN_BARAT') {
    if (r < 0.58) return { season, weather: 'HUJAN_MONSUN' };
    if (r < 0.85) return { season, weather: 'BADAI_PETIR' };
    return { season, weather: 'CERAH_TROPIS' };
  }
  if (season === 'MONSUN_TIMUR') {
    if (r < 0.5) return { season, weather: 'KEMARAU_PANJANG' };
    if (r < 0.88) return { season, weather: 'CERAH_TROPIS' };
    return { season, weather: 'ABU_VULKANIK' };
  }
  if (r < 0.6) return { season, weather: 'CERAH_TROPIS' };
  if (r < 0.85) return { season, weather: 'HUJAN_MONSUN' };
  return { season, weather: 'ABU_VULKANIK' };
}

export function resolveTurn(state: GameState): {
  state: GameState;
  feedbacks: FloatingFeedback[];
  expeditionReports: ExpeditionReport[];
} {
  if (state.phase !== 'PLAYING') {
    return { state, feedbacks: [], expeditionReports: [] };
  }
  const sim = computeVillageSimulation(state);
  const proj = sim.projection;
  const newResources = { ...state.resources };
  const feedbacks: FloatingFeedback[] = [];
  const logs: ChronicleEntry[] = [];

  // 1. Apply unified building production, passive artifacts & real wood upkeep penalty
  if (state.unlockedArtifacts?.includes('kapak_rote')) {
    newResources.kayu += 2;
  }
  const hasIrigasi = state.unlockedTechs.includes('irigasi_subak');
  const docForest = hasDoctrine(state, 'pemukim_rimba');
  const docHuma = hasDoctrine(state, 'huma_tebas_bakar');
  const docSubak = hasDoctrine(state, 'subak_gotong_royong');
  const storageCap = proj.storageCapacity;

  for (const entry of sim.entries) {
    const { tile, active, woodUsed, gains } = entry;
    if (!active) {
      feedbacks.push({
        id: nextId('fb'),
        tileX: tile.x,
        tileY: tile.y,
        text: 'Padam (Kayu habis)',
        color: '#F87171',
        createdAt: Date.now(),
      });
      continue;
    }

    if (woodUsed > 0) {
      newResources.kayu = Math.max(0, newResources.kayu - woodUsed);
    }

    const def = BUILDING_MAP[tile.building!.type];
    if (def.upkeep?.batu) {
      newResources.batu = Math.max(0, newResources.batu - def.upkeep.batu);
    }

    const pFresh = gains.panganSegar ?? 0;
    const pAwet = gains.panganAwet ?? 0;
    const pWood = gains.kayu ?? 0;
    const pStone = gains.batu ?? 0;
    const pOre = gains.bijihLogam ?? 0;
    const pTembikar = gains.tembikar ?? 0;
    const pKulit = gains.kulitKain ?? 0;
    const pGaram = gains.garam ?? 0;
    const pHerbal = gains.herbal ?? 0;

    newResources.panganSegar += pFresh;
    newResources.panganAwet += pAwet;
    newResources.kayu += pWood;
    newResources.batu += pStone;
    newResources.bijihLogam += pOre;
    newResources.tembikar += pTembikar;
    newResources.kulitKain += pKulit;
    newResources.garam += pGaram;
    newResources.herbal += pHerbal;

    if (pFresh + pAwet > 0) {
      feedbacks.push({
        id: nextId('fb'),
        tileX: tile.x,
        tileY: tile.y,
        text: `+${pFresh + pAwet} Pangan`,
        color: '#34D399',
        createdAt: Date.now(),
      });
    } else if (pWood > 0) {
      feedbacks.push({
        id: nextId('fb'),
        tileX: tile.x,
        tileY: tile.y,
        text: `+${pWood} Kayu`,
        color: '#86EFAC',
        createdAt: Date.now(),
      });
    } else if (pOre > 0 || pStone > 0) {
      feedbacks.push({
        id: nextId('fb'),
        tileX: tile.x,
        tileY: tile.y,
        text: pOre > 0 ? `+${pOre} Logam` : `+${pStone} Batu`,
        color: '#FBBF24',
        createdAt: Date.now(),
      });
    } else if (pTembikar > 0 || pGaram > 0) {
      feedbacks.push({
        id: nextId('fb'),
        tileX: tile.x,
        tileY: tile.y,
        text: pTembikar > 0 ? `+${pTembikar} Gerabah` : `+${pGaram} Garam`,
        color: '#60A5FA',
        createdAt: Date.now(),
      });
    }
  }

  if (sim.inactiveNames.length > 0) {
    logs.push({
      id: nextId('log'),
      turn: state.turn + 1,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'DESA',
      text: `Kehabisan kayu bakar! ${sim.inactiveNames.join(', ')} terhenti sementara musim ini.`,
    });
  }

  newResources.pengetahuan += proj.knowledgeGain;

  // 2. Spoilage of fresh food
  newResources.panganSegar = Math.max(0, newResources.panganSegar - proj.foodSpoilage);

  // 3. Food consumption (eat fresh first, then preserved)
  let starved = false;
  let neededFood = proj.foodConsumption;
  const freshEaten = Math.min(newResources.panganSegar, neededFood);
  newResources.panganSegar -= freshEaten;
  neededFood -= freshEaten;
  if (neededFood > 0) {
    const preservedEaten = Math.min(newResources.panganAwet, neededFood);
    newResources.panganAwet -= preservedEaten;
    neededFood -= preservedEaten;
  }
  if (neededFood > 0) {
    starved = true;
    logs.push({
      id: nextId('log'),
      turn: state.turn + 1,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'DESA',
      text: `Paceklik melanda! Desa kekurangan ${neededFood} unit pangan; kesehatan dan kohesi warga merosot.`,
    });
  }

  // 4. Survival metrics update
  const warmthRatio = Math.min(100, Math.round((proj.warmthProvided / Math.max(1, proj.warmthTarget)) * 100));
  const newWarmth = Math.round(state.warmth * 0.45 + warmthRatio * 0.55);
  let newHealth = Math.max(0, Math.min(100, state.health + proj.healthDelta - (starved ? 10 : 0)));
  let newCohesion = Math.max(0, Math.min(100, state.cohesion + proj.cohesionDelta - (starved ? 8 : 0)));

  // Natural & Balai Tabib injury recovery
  let newInjured = state.injuredCount;
  const activeTabibCount = sim.entries.filter(
    (e) => e.active && e.tile.building?.type === 'balai_tabib'
  ).length;
  if (newInjured > 0 && activeTabibCount > 0) {
    newInjured = Math.max(0, newInjured - activeTabibCount);
  }
  if (newInjured > 0 && newHealth >= 55 && !starved) {
    newInjured = Math.max(0, newInjured - 1);
  }

  // Population growth or loss
  let newPop = state.population;
  const totalFoodLeft = newResources.panganSegar + newResources.panganAwet;
  if (!starved && totalFoodLeft >= state.population * 2 && newPop < proj.housingCapacity && newHealth >= 65 && newWarmth >= 55) {
    newPop += 1;
    logs.push({
      id: nextId('log'),
      turn: state.turn + 1,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'DESA',
      text: `Surplus pangan dan hunian hangat melahirkan generasi baru (+1 Populasi, kini ${newPop} jiwa).`,
    });
  } else if ((starved && newHealth < 35) || newHealth <= 10) {
    newPop = Math.max(0, newPop - 1);
    newInjured = Math.min(newInjured, Math.max(0, newPop - 1));
    logs.push({
      id: nextId('log'),
      turn: state.turn + 1,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'DESA',
      text: `Tragedi di desa: 1 warga gugur akibat kondisi bertahan hidup yang ekstrem.`,
    });
  }

  // Enforce per-commodity storage ceiling without erasing pre-existing overflow
  const cappedLabels: string[] = [];
  for (const key of TRADEABLE_KEYS) {
    const ceiling = Math.max(storageCap, state.resources[key]);
    if (newResources[key] > ceiling) {
      newResources[key] = ceiling;
      cappedLabels.push(RESOURCE_META[key].shortLabel);
    }
  }
  if (cappedLabels.length > 0) {
    logs.push({
      id: nextId('log'),
      turn: state.turn + 1,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'DESA',
      text: `Kapasitas gudang (${storageCap}) penuh untuk ${cappedLabels.join(', ')}. Bangun atau tingkatkan Lumbung Leuit.`,
    });
  }

  // 5. Building weather wear, dynamic fertility, wildlife alertness, migration & predator raids
  const eraOrder = ERA_MAP[state.era].order;
  const newTiles = state.tiles.map((t) => ({
    ...t,
    building: t.building ? { ...t.building } : null,
    fauna: t.fauna ? { ...t.fauna } : null,
  }));

  for (const t of newTiles) {
    // Weather damage to building condition (min 10 so players can repair rather than lose silently)
    if (t.building) {
      const bt = t.building.type;
      let wear = 0;
      if (state.weather === 'BADAI_ES') {
        wear = bt === 'abris_kulit' ? 14 : bt === 'rumah_panggung' || bt === 'benteng_kayu' || bt === 'punden_berundak' || bt === 'pendopo_kedatuan' ? 5 : 10;
      } else if (state.weather === 'BADAI_PETIR') {
        wear = bt === 'abris_kulit' ? 14 : bt === 'rumah_panggung' ? 3 : bt === 'benteng_kayu' || bt === 'punden_berundak' || bt === 'pendopo_kedatuan' ? 4 : 8;
      } else if (state.weather === 'ABU_VULKANIK') {
        wear = bt === 'ladang_padi' ? 8 : bt === 'punden_berundak' || bt === 'tambang_galian' ? 3 : 6;
      }
      if (wear > 0) {
        const finalWear = docForest ? Math.max(1, Math.round(wear * 0.7)) : wear;
        t.building.condition = Math.max(10, t.building.condition - finalWear);
      }
    }

    // Dynamic soil fertility (shifting huma depletion vs irrigation/river/livestock/volcanic ash/fallow recovery)
    if (t.building?.type === 'ladang_padi') {
      const nbs = getNeighbors(newTiles, t.x, t.y, state.gridSize);
      const adjProtected = nbs.some(
        (n) =>
          n.biome === 'sungai' ||
          n.building?.type === 'saluran_irigasi' ||
          n.building?.type === 'kandang_ternak'
      );
      if (state.weather === 'ABU_VULKANIK' || state.volcanicFertilityTurns > 0) {
        t.fertility = Math.min(100, t.fertility + 8);
      } else if (!hasIrigasi && !docSubak && !adjProtected && t.biome !== 'tanah_vulkanik') {
        const drop = 5 + (docHuma ? 4 : 0);
        t.fertility = Math.max(30, t.fertility - drop);
      }
    } else if (t.biome === 'tanah_vulkanik' || t.biome === 'padang_rumput' || t.biome === 'hutan_purba') {
      const targetFert = t.biome === 'tanah_vulkanik' ? 95 : 75;
      if (t.fertility < targetFert) {
        t.fertility = Math.min(targetFert, t.fertility + (state.weather === 'ABU_VULKANIK' ? 8 : 4));
      }
    }

    // Slight natural wood/herb regeneration in ancient forests
    if (t.biome === 'hutan_purba' && t.resourceAmount < 55) {
      t.resourceAmount = Math.min(55, t.resourceAmount + 2);
    }

    // Wildlife alertness naturally calms each season
    if (t.fauna) {
      t.fauna.alertness = Math.max(10, t.fauna.alertness - 12);
    }
  }

  // Move prowling predators toward the settlement and skittish herds outward
  const buildingTargets = newTiles.filter((t) => Boolean(t.building));
  const movedFaunaIds = new Set<string>();
  for (const t of newTiles) {
    if (!t.fauna || movedFaunaIds.has(t.fauna.id)) continue;
    const fDef = FAUNA_DATA[t.fauna.type];
    const nearestBuilding = buildingTargets.reduce<WorldTile | null>((best, bt) => {
      if (!best) return bt;
      const dCur = Math.abs(bt.x - t.x) + Math.abs(bt.y - t.y);
      const dBest = Math.abs(best.x - t.x) + Math.abs(best.y - t.y);
      return dCur < dBest ? bt : best;
    }, null);

    if (fDef.predator && nearestBuilding) {
      const curDist = Math.abs(nearestBuilding.x - t.x) + Math.abs(nearestBuilding.y - t.y);
      if (curDist <= 2) {
        if (proj.totalDefense >= proj.predatorThreat) {
          newCohesion = Math.min(100, newCohesion + 1);
          logs.push({
            id: nextId('log'),
            turn: state.turn + 1,
            yearLabel: formatYear(state.yearNumeric),
            era: state.era,
            category: 'PERBURUAN',
            text: `Pertahanan desa (${proj.totalDefense}) menghalau ${fDef.name} yang mendekati permukiman!`,
          });
          feedbacks.push({
            id: nextId('fb'),
            tileX: t.x,
            tileY: t.y,
            text: 'Predator Dihalau',
            color: '#38BDF8',
            createdAt: Date.now(),
          });
          // Push predator away if adjacent empty land exists
          const retreat = getNeighbors(newTiles, t.x, t.y, state.gridSize)
            .filter((n) => !n.building && !n.fauna && n.biome !== 'laut' && n.biome !== 'sungai')
            .sort(
              (a, b) =>
                Math.abs(b.x - nearestBuilding.x) +
                Math.abs(b.y - nearestBuilding.y) -
                (Math.abs(a.x - nearestBuilding.x) + Math.abs(a.y - nearestBuilding.y))
            )[0];
          if (retreat) {
            movedFaunaIds.add(t.fauna.id);
            retreat.fauna = t.fauna;
            t.fauna = null;
          }
        } else {
          const stolen = Math.min(newResources.panganSegar, 6);
          newResources.panganSegar -= stolen;
          if (stolen === 0 && nearestBuilding.building) {
            nearestBuilding.building.condition = Math.max(10, nearestBuilding.building.condition - 12);
          }
          newCohesion = Math.max(0, newCohesion - 5);
          let hurtMsg = '';
          if (Math.random() < 0.5 && newInjured < Math.max(0, newPop - 1)) {
            newInjured += 1;
            hurtMsg = ' dan melukai 1 warga';
          }
          logs.push({
            id: nextId('log'),
            turn: state.turn + 1,
            yearLabel: formatYear(state.yearNumeric),
            era: state.era,
            category: 'PERBURUAN',
            text: `${fDef.name} menyerbu tepi desa (Pertahanan ${proj.totalDefense} < Ancaman ${proj.predatorThreat}): ${stolen > 0 ? `-${stolen} Pangan Segar` : 'merusak bangunan'}${hurtMsg}!`,
          });
          feedbacks.push({
            id: nextId('fb'),
            tileX: nearestBuilding.x,
            tileY: nearestBuilding.y,
            text: stolen > 0 ? `Serbuan -${stolen} Pangan` : 'Bangunan Diserang!',
            color: '#F87171',
            createdAt: Date.now(),
          });
        }
      } else {
        const stepCloser = getNeighbors(newTiles, t.x, t.y, state.gridSize)
          .filter((n) => !n.building && !n.fauna && n.biome !== 'laut' && n.biome !== 'sungai')
          .sort(
            (a, b) =>
              Math.abs(a.x - nearestBuilding.x) +
              Math.abs(a.y - nearestBuilding.y) -
              (Math.abs(b.x - nearestBuilding.x) + Math.abs(b.y - nearestBuilding.y))
          )[0];
        if (stepCloser && Math.abs(stepCloser.x - nearestBuilding.x) + Math.abs(stepCloser.y - nearestBuilding.y) < curDist) {
          movedFaunaIds.add(t.fauna.id);
          stepCloser.fauna = t.fauna;
          t.fauna = null;
        }
      }
    } else if (!fDef.predator && t.fauna.alertness >= 55 && nearestBuilding) {
      const flee = getNeighbors(newTiles, t.x, t.y, state.gridSize)
        .filter((n) => !n.building && !n.fauna && n.biome !== 'laut' && n.biome !== 'sungai')
        .sort(
          (a, b) =>
            Math.abs(b.x - nearestBuilding.x) +
            Math.abs(b.y - nearestBuilding.y) -
            (Math.abs(a.x - nearestBuilding.x) + Math.abs(a.y - nearestBuilding.y))
        )[0];
      if (flee) {
        movedFaunaIds.add(t.fauna.id);
        flee.fauna = t.fauna;
        t.fauna = null;
      }
    }
  }

  let faunaCount = 0;
  for (const t of newTiles) {
    if (t.fauna) faunaCount += 1;
  }

  if (faunaCount < 9) {
    const eligibleFauna = (Object.keys(FAUNA_DATA) as FaunaType[]).filter(
      (ft) => eraOrder >= FAUNA_DATA[ft].minEra && eraOrder <= FAUNA_DATA[ft].maxEra
    );
    const candidateTiles = newTiles.filter(
      (t) =>
        !t.building &&
        !t.fauna &&
        !t.site &&
        (t.biome === 'padang_rumput' || t.biome === 'hutan_purba' || t.biome === 'tundra_es')
    );
    if (candidateTiles.length > 0 && eligibleFauna.length > 0) {
      const spot = candidateTiles[Math.floor(Math.random() * candidateTiles.length)];
      const chosenType = eligibleFauna[Math.floor(Math.random() * eligibleFauna.length)];
      spot.fauna = {
        id: nextId('fauna'),
        type: chosenType,
        count: chosenType === 'stegodon' || chosenType === 'harimau' ? 1 + (Math.random() < 0.4 ? 1 : 0) : 2 + Math.floor(Math.random() * 2),
        alertness: 15,
      };
    }
  }

  // 6. Refresh tribal markets & urgent caravan requests
  const nextTurn = state.turn + 1;
  const newTribes: TribeState[] = state.tribes.map((tribe) => {
    const inv = { ...tribe.inventory };
    // Slowly replenish tribe's specialty items
    for (const key of TRADEABLE_KEYS) {
      const scarcity = tribe.scarcityMultipliers[key];
      if (scarcity < 0.85 && inv[key] < 28) {
        inv[key] += 2 + Math.floor(Math.random() * 3);
      } else if (inv[key] < 10 && Math.random() < 0.45) {
        inv[key] += 1;
      }
    }

    let urgent = tribe.urgentRequest ? { ...tribe.urgentRequest, turnsLeft: tribe.urgentRequest.turnsLeft - 1 } : null;
    if (urgent && urgent.turnsLeft <= 0) urgent = null;

    if (!urgent && Math.random() < 0.22) {
      // Pick high-scarcity item as want, low-scarcity item as generous offer
      const sorted = [...TRADEABLE_KEYS].sort((a, b) => tribe.scarcityMultipliers[b] - tribe.scarcityMultipliers[a]);
      const want = sorted[Math.floor(Math.random() * 3)];
      const offer = sorted[sorted.length - 1 - Math.floor(Math.random() * 2)];
      if (want !== offer) {
        const wantAmt = want === 'gading' || want === 'bijihLogam' ? 2 : 6;
        const offerValTarget = RESOURCE_META[want].baseValue * wantAmt * 1.45;
        const offerAmt = Math.max(2, Math.round(offerValTarget / RESOURCE_META[offer].baseValue));
        urgent = { want, amount: wantAmt, offer, offerAmount: offerAmt, turnsLeft: 3 };
      }
    }

    return { ...tribe, inventory: inv, urgentRequest: urgent };
  });

  // 7. Advance timeline, weather & forecast
  const yearStepByEra: Record<EraId, number> = {
    PLEISTOSEN: 320,
    MESOLITIKUM: 240,
    NEOLITIKUM: 120,
    MEGALITIKUM: 65,
    KEDATUAN: 18,
  };
  const nextYear = state.yearNumeric + yearStepByEra[state.era];
  const nextWeather = state.weatherForecast;
  const rolledNext = rollWeatherAndSeason(state.era, nextTurn + 1);
  const nextSeason = rollWeatherAndSeason(state.era, nextTurn).season;

  let nextVolcTurns = Math.max(0, state.volcanicFertilityTurns - 1);
  if (state.weather === 'ABU_VULKANIK') {
    nextVolcTurns = Math.max(nextVolcTurns, 3);
  }

  if (nextWeather === 'BADAI_ES' || nextWeather === 'BADAI_PETIR' || nextWeather === 'ABU_VULKANIK' || nextWeather === 'KEMARAU_PANJANG') {
    logs.push({
      id: nextId('log'),
      turn: nextTurn,
      yearLabel: formatYear(nextYear),
      era: state.era,
      category: 'CUACA',
      text: `${WEATHER_META[nextWeather].name} melanda wilayah desa. ${WEATHER_META[nextWeather].shortDesc}`,
    });
  }

  // 7b. Progressive Sundaland flood countdown & 3-wave inundation
  let finalTiles = newTiles;
  let nextSundalandFlooded = state.sundalandFlooded;
  let nextFloodCountdown = state.floodCountdown ?? null;
  let nextFloodStage: 0 | 1 | 2 | 3 = state.floodStage ?? (state.sundalandFlooded ? 3 : 0);
  let nextFloodSurvived = state.stats.floodSurvived;
  let pendingFloodEvent = null;

  if (!nextSundalandFlooded && nextFloodCountdown !== null && nextFloodCountdown > 0) {
    nextFloodCountdown -= 1;
    if (nextFloodCountdown === 3 && nextFloodStage < 1) {
      const wave = applySundalandFloodWave(finalTiles, 1);
      finalTiles = wave.tiles;
      nextFloodStage = 1;
      logs.unshift({
        id: nextId('log'),
        turn: nextTurn,
        yearLabel: formatYear(nextYear),
        era: state.era,
        category: 'CUACA',
        text: `Gelombang Pasang I Sundaland menerjang tepian luar (${wave.floodedTiles} petak tenggelam${wave.floodedBuildings > 0 ? `, ${wave.floodedBuildings} struktur hanyut` : ''}). Sisa 3 musim sebelum puncak banjir!`,
      });
    } else if (nextFloodCountdown === 1 && nextFloodStage < 2) {
      const wave = applySundalandFloodWave(finalTiles, 2);
      finalTiles = wave.tiles;
      nextFloodStage = 2;
      logs.unshift({
        id: nextId('log'),
        turn: nextTurn,
        yearLabel: formatYear(nextYear),
        era: state.era,
        category: 'CUACA',
        text: `Gelombang Pasang II merendam dataran rendah lingkar dalam (${wave.floodedTiles} petak tenggelam${wave.floodedBuildings > 0 ? `, ${wave.floodedBuildings} struktur hanyut` : ''}). Tundra tepi mulai mencair — sisa 1 musim!`,
      });
    } else if (nextFloodCountdown === 0) {
      const wave = applySundalandFloodWave(finalTiles, 3);
      finalTiles = wave.tiles;
      nextFloodStage = 3;
      nextSundalandFlooded = true;
      nextFloodSurvived = true;
      pendingFloodEvent = buildFloodCompleteEvent(wave.floodedBuildings);
      logs.unshift({
        id: nextId('log'),
        turn: nextTurn,
        yearLabel: formatYear(nextYear),
        era: state.era,
        category: 'ERA',
        text: `Banjir Besar Sundaland mencapai puncak! Pesisir Kjokkenmoddinger baru terbentuk dan padang rumput hijau menggantikan tundra es.`,
      });
    }
  }

  // 7c. Resolve returning maritime outrigger expeditions
  const expRes = resolveExpeditionsForTurn(
    { ...state, tiles: finalTiles },
    newResources,
    newInjured,
    newPop,
    nextTurn,
    nextYear
  );
  newInjured = expRes.injuredCount;
  if (expRes.cohesionBonus > 0) {
    newCohesion = Math.min(100, newCohesion + expRes.cohesionBonus);
  }
  logs.unshift(...expRes.logs);

  // 8. Check Game Over
  let nextPhase: GameState['phase'] = state.phase;
  let gameOverReason: string | undefined;
  if (newPop <= 0) {
    nextPhase = 'GAME_OVER';
    gameOverReason = 'Seluruh warga suku tidak mampu bertahan menghadapi kerasnya alam Nusantara purba.';
  } else if (newCohesion <= 0) {
    nextPhase = 'GAME_OVER';
    gameOverReason = 'Kohesi sosial hancur; kelompok manusia purba terpecah belah dan meninggalkan pemukiman.';
  }

  const nextMaxLabor = getEffectiveLaborMax(newPop, newInjured, expRes.activeExpeditions);

  let nextState: GameState = {
    ...state,
    phase: nextPhase,
    gameOverReason,
    turn: nextTurn,
    yearNumeric: nextYear,
    season: nextSeason,
    weather: nextWeather,
    weatherForecast: rolledNext.weather,
    sundalandFlooded: nextSundalandFlooded,
    floodCountdown: nextFloodCountdown,
    floodStage: nextFloodStage,
    volcanicFertilityTurns: nextVolcTurns,
    bartersThisTurn: 0,
    barteredTribeIdsThisTurn: [],
    giftedTribeIdsThisTurn: [],
    resources: newResources,
    population: newPop,
    injuredCount: newInjured,
    laborMax: nextMaxLabor,
    laborAvailable: nextMaxLabor,
    health: newHealth,
    warmth: newWarmth,
    cohesion: newCohesion,
    tiles: finalTiles,
    tribes: newTribes,
    activeExpeditions: expRes.activeExpeditions,
    unlockedArtifacts: expRes.unlockedArtifacts,
    expeditionsCompleted: expRes.expeditionsCompleted,
    chronicle: [...logs, ...state.chronicle].slice(0, 60),
    stats: {
      ...state.stats,
      peakPopulation: Math.max(state.stats.peakPopulation, newPop),
      floodSurvived: nextFloodSurvived,
    },
  };

  // 8b. Update Lumbung Nusantara prosperity streak & evaluate all 3 victory paths
  const nextStreak = meetsLumbungConditionsNow(nextState) ? (state.prosperityStreak ?? 0) + 1 : 0;
  nextState = { ...nextState, prosperityStreak: nextStreak };
  const winType = evaluateVictory(nextState);
  if (winType) {
    nextState = {
      ...nextState,
      phase: 'VICTORY',
      victoryType: winType,
      chronicle: [
        {
          id: nextId('log'),
          turn: nextTurn,
          yearLabel: formatYear(nextYear),
          era: state.era,
          category: 'ERA' as const,
          text: `${VICTORY_META[winType].title} tercapai! ${VICTORY_META[winType].epilogue}`,
        },
        ...nextState.chronicle,
      ].slice(0, 60),
    };
  }

  if (nextState.phase === 'PLAYING' && !nextState.activeEvent && !nextState.story.pendingCutscene) {
    if (pendingFloodEvent) {
      nextState = { ...nextState, activeEvent: pendingFloodEvent };
    } else {
      const storyChapter = maybeTriggerStoryChapter(nextState);
      if (storyChapter) {
        nextState = {
          ...nextState,
          story: {
            ...nextState.story,
            activeChapterId: storyChapter.id,
          },
        };
      } else {
        const evt = maybeGenerateEvent(nextState);
        if (evt) {
          const eraIds = new Set((ERA_EVENTS[nextState.era] ?? []).map((e) => e.id));
          let seen = [...(nextState.seenEventIds ?? [])];
          if (eraIds.has(evt.id)) {
            if (!seen.includes(evt.id)) seen.push(evt.id);
            const seenInEra = seen.filter((id) => eraIds.has(id)).length;
            if (seenInEra >= eraIds.size) {
              seen = seen.filter((id) => !eraIds.has(id));
              seen.push(evt.id);
            }
          }
          nextState = { ...nextState, activeEvent: evt, seenEventIds: seen };
        }
      }
    }
  }

  return { state: nextState, feedbacks, expeditionReports: expRes.reports };
}
