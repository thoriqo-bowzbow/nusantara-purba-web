// Procedural 24x24 proportional Sundaland map generator, geographic macro-zones,
// archaeology site seeding, new-game factory with Long Story Prolog, and phased flood waves.

import { ARCHAEOLOGY_SITES } from '../content';
import { CLAN_MAP, createInitialTribes, DEFAULT_IDENTITY, TUTORIAL_STEPS } from '../data';
import type {
  ActiveEvent,
  BiomeType,
  Difficulty,
  FaunaType,
  GameState,
  Resources,
  TimeMode,
  TribeIdentity,
  WorldTile,
  ZoneId,
} from '../types';
import {
  GRID_SIZE,
  START_CENTER,
  nextId,
  formatYear,
  getTile,
  getNeighbors,
} from './core';
import { createInitialStoryState } from './story';

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Generates a structured, realistic 24x24 Nusantara landscape:
 * - South & Southeast: Laut & Teluk Nusantara + sandy Pesisir Kjokkenmoddinger from Turn 1
 * - Center-East (x ~14..15): Winding Sungai Besar Purba from Northern Highlands into Southern Muara
 * - Center (START_CENTER 11,10): Elevated Inti Permukiman safe plateau
 * - Along river & Southwest-Central belt: Fertile Lembah Ladang (alluvial & tanah_vulkanik)
 * - North / Northwest & Far Northeast: Perbukitan Batu & Bijih (tambang_batu ridges)
 * - West & East flanks: Hutan Rimba & Sabana with habitat-accurate fauna herds
 */
export function generateWorld(seed = Math.floor(Math.random() * 9999)): WorldTile[] {
  const tiles: WorldTile[] = [];
  const cx = START_CENTER.x;
  const cy = START_CENTER.y;

  const getSeaStartY = (x: number): number => {
    const curve = Math.round(Math.sin(x * 0.28 + seed * 0.5) * 1.1);
    const eastBay = x >= 16 ? Math.floor((x - 15) * 0.38) : 0;
    return Math.max(17, Math.min(22, 20 + curve - eastBay));
  };

  const getRiverX = (y: number): number => {
    const meander = Math.round(Math.sin(y * 0.32 + seed * 0.7) * 1.35);
    return Math.max(13, Math.min(16, 14 + meander));
  };

  for (let y = 0; y < GRID_SIZE; y++) {
    const riverX = getRiverX(y);
    for (let x = 0; x < GRID_SIZE; x++) {
      const n = seededNoise(x, y, seed);
      const n2 = seededNoise(x + 21, y - 13, seed + 5);
      const distStart = Math.hypot(x - cx, y - cy);
      const seaY = getSeaStartY(x);
      const distToRiver = Math.abs(x - riverX);

      let biome: BiomeType = 'tundra_es';
      let elevation: WorldTile['elevation'] = 'dataran';
      let zone: ZoneId = 'RIMBA';
      let fertility = 50 + Math.round(n * 24);
      let resourceAmount = 24 + Math.round(n2 * 28);
      let floodRisk = false;

      if (y >= seaY) {
        // Southern & Southeastern Sea Bay from Turn 1
        biome = 'laut';
        elevation = 'laut';
        zone = 'PESISIR_LAUT';
        fertility = 0;
        resourceAmount = 0;
      } else if (x === riverX && y >= 1) {
        // Winding River flowing from Northern foothills into Southern bay (Muara)
        biome = 'sungai';
        elevation = 'rendah';
        zone = 'SUNGAI';
        fertility = 88;
        resourceAmount = 45;
      } else if (y >= seaY - 2) {
        // Sandy Pesisir Kjokkenmoddinger along the bay
        biome = 'pesisir';
        elevation = 'rendah';
        zone = 'PESISIR_LAUT';
        fertility = 52;
        resourceAmount = 42;
        floodRisk = y === seaY - 1 || (x >= 18 && y >= seaY - 2);
      } else if (distStart <= 3.35) {
        // Safe Elevated Central Settlement Core (Inti Permukiman)
        biome = 'tundra_es';
        elevation = 'dataran';
        zone = 'PERUMAHAN';
        fertility = 64;
        resourceAmount = 26;
        floodRisk = false;
      } else if (
        // Northern & Northwestern rocky mountain ridge + secondary NE outcrop
        (y <= 5 && x >= 3 && x <= 12 && (y <= 3 || n > 0.34)) ||
        (y >= 3 && y <= 7 && x >= 19 && x <= 21 && n > 0.32)
      ) {
        biome = n > 0.25 ? 'tambang_batu' : 'tundra_es';
        elevation = biome === 'tambang_batu' ? 'tinggi' : 'dataran';
        zone = 'PERBUKITAN';
        fertility = biome === 'tambang_batu' ? 22 : 45;
        resourceAmount = biome === 'tambang_batu' ? 68 : 32;
        floodRisk = false;
      } else if (
        // Volcanic & Alluvial Fertile Belt (Lembah Ladang): SW volcanic slope + riverbanks
        (x >= 6 && x <= 10 && y >= 13 && y <= 16 && n < 0.78) ||
        (distToRiver <= 2 && y >= 7 && y <= 16 && n < 0.72)
      ) {
        const isVolcanic =
          (x >= 6 && x <= 10 && y >= 13 && y <= 16 && n < 0.56) ||
          (distToRiver <= 2 && y >= 10 && y <= 14 && n2 < 0.32);
        biome = isVolcanic ? 'tanah_vulkanik' : 'tundra_es';
        elevation = 'dataran';
        zone = 'LADANG';
        fertility = isVolcanic ? 94 : 80;
        resourceAmount = 34;
        floodRisk = y >= seaY - 3 && n < 0.45;
      } else if (
        // Outer coastal & edge lowlands vulnerable to Banjir Sundaland waves
        x <= 1 ||
        x >= GRID_SIZE - 2 ||
        y <= 1 ||
        (y === seaY - 3 && n < 0.72)
      ) {
        biome = n2 < 0.48 ? 'hutan_purba' : 'tundra_es';
        elevation = 'rendah';
        zone = y >= seaY - 3 ? 'PESISIR_LAUT' : 'RIMBA';
        fertility = 58;
        resourceAmount = 42;
        floodRisk = true;
      } else if (
        // Dense Western Forest & Eastern Wilderness (Hutan Rimba & Sabana)
        (x <= 7 && y >= 6 && y <= 16 && n2 > 0.28) ||
        (x >= 17 && y >= 6 && y <= 15 && n2 > 0.34) ||
        n2 > 0.6
      ) {
        biome = 'hutan_purba';
        elevation = 'dataran';
        zone = 'RIMBA';
        fertility = 72;
        resourceAmount = 58;
      } else {
        biome = 'tundra_es';
        elevation = 'dataran';
        zone = distStart <= 5.0 ? 'PERUMAHAN' : 'RIMBA';
        fertility = 60;
        resourceAmount = 30;
      }

      tiles.push({
        x,
        y,
        elevation,
        biome,
        zone,
        fertility,
        resourceAmount,
        building: null,
        fauna: null,
        site: null,
        siteClaimed: false,
        explored: distStart <= 5.2,
        floodRisk,
      });
    }
  }

  // Ensure starting settlement core at START_CENTER (11,10) & adjacent shelter (10,10)
  const startCenter = getTile(tiles, cx, cy, GRID_SIZE);
  if (startCenter) {
    startCenter.biome = 'tundra_es';
    startCenter.elevation = 'dataran';
    startCenter.zone = 'PERUMAHAN';
    startCenter.floodRisk = false;
    startCenter.building = { type: 'api_unggun', level: 1, condition: 100, builtTurn: 1 };
  }
  const startShelter = getTile(tiles, cx - 1, cy, GRID_SIZE);
  if (startShelter) {
    startShelter.biome = 'tundra_es';
    startShelter.elevation = 'dataran';
    startShelter.zone = 'PERUMAHAN';
    startShelter.floodRisk = false;
    startShelter.building = { type: 'abris_kulit', level: 1, condition: 100, builtTurn: 1 };
  }

  // Guarantee accessible key resources around the starting settlement for balanced early game
  const guaranteeSpots: Array<{
    x: number;
    y: number;
    biome: BiomeType;
    elev: WorldTile['elevation'];
    zone: ZoneId;
  }> = [
    { x: 8, y: 8, biome: 'hutan_purba', elev: 'dataran', zone: 'RIMBA' },
    { x: 7, y: 10, biome: 'hutan_purba', elev: 'dataran', zone: 'RIMBA' },
    { x: 9, y: 13, biome: 'tanah_vulkanik', elev: 'dataran', zone: 'LADANG' },
    { x: 10, y: 14, biome: 'tanah_vulkanik', elev: 'dataran', zone: 'LADANG' },
    { x: 8, y: 5, biome: 'tambang_batu', elev: 'tinggi', zone: 'PERBUKITAN' },
    { x: 11, y: 4, biome: 'tambang_batu', elev: 'tinggi', zone: 'PERBUKITAN' },
  ];
  for (const spot of guaranteeSpots) {
    const t = getTile(tiles, spot.x, spot.y, GRID_SIZE);
    if (t && !t.building && t.biome !== 'sungai' && t.biome !== 'laut') {
      t.biome = spot.biome;
      t.elevation = spot.elev;
      t.zone = spot.zone;
      t.floodRisk = false;
      t.resourceAmount = 64;
      if (spot.biome === 'tanah_vulkanik') t.fertility = 95;
    }
  }

  // Spawn 9 habitat-accurate initial prehistoric fauna herds across the 24x24 map
  const faunaSpots: Array<{ x: number; y: number; type: FaunaType; count: number }> = [
    { x: 8, y: 11, type: 'rusa', count: 3 },       // Visible Turn 1 (west meadow, great for tutorial)
    { x: 17, y: 11, type: 'rusa', count: 3 },      // East glade across river
    { x: 6, y: 9, type: 'babi_hutan', count: 3 },  // Western forest
    { x: 18, y: 8, type: 'babi_hutan', count: 3 }, // Eastern woods
    { x: 10, y: 5, type: 'banteng', count: 3 },    // Northern foothill meadow
    { x: 7, y: 15, type: 'banteng', count: 3 },    // Southwest fertile valley
    { x: 13, y: 4, type: 'stegodon', count: 2 },   // Northern highlands
    { x: 20, y: 10, type: 'stegodon', count: 2 },  // Far eastern savanna
    { x: 4, y: 12, type: 'harimau', count: 1 },    // Deep western rimba predator
  ];
  for (const fs of faunaSpots) {
    const t = getTile(tiles, fs.x, fs.y, GRID_SIZE);
    if (t && !t.building && t.biome !== 'sungai' && t.biome !== 'laut') {
      t.fauna = {
        id: nextId('fauna'),
        type: fs.type,
        count: fs.count,
        alertness: 20,
      };
    }
  }

  // Seed 4 unique archaeological sites hidden inside unexplored safe quadrants
  const quadrantAnchors: Array<{ dx: number; dy: number }> = [
    { dx: -1, dy: -1 },
    { dx: 1, dy: -1 },
    { dx: -1, dy: 1 },
    { dx: 1, dy: 1 },
  ];
  const usedCoords = new Set<string>();
  ARCHAEOLOGY_SITES.forEach((siteDef, idx) => {
    const anchor = quadrantAnchors[idx % quadrantAnchors.length];
    const baseCandidates = tiles.filter(
      (t) =>
        !t.explored &&
        Math.hypot(t.x - cx, t.y - cy) > 6.0 &&
        t.x >= 2 &&
        t.y >= 2 &&
        t.x <= GRID_SIZE - 3 &&
        t.y <= GRID_SIZE - 4 &&
        !t.building &&
        !t.fauna &&
        !t.site &&
        t.biome !== 'sungai' &&
        t.biome !== 'laut' &&
        !usedCoords.has(`${t.x},${t.y}`)
    );
    const inQuad = baseCandidates.filter(
      (t) => (t.x - cx) * anchor.dx >= 0 && (t.y - cy) * anchor.dy >= 0
    );
    const preferred = (inQuad.length > 0 ? inQuad : baseCandidates).filter((t) =>
      siteDef.preferredBiomes.includes(t.biome)
    );
    const pool = preferred.length > 0 ? preferred : inQuad.length > 0 ? inQuad : baseCandidates;
    const pick =
      pool.length > 0
        ? pool[Math.floor(seededNoise(idx + 3, seed, seed + 17) * pool.length)]
        : tiles.find(
            (t) =>
              !t.explored &&
              !t.building &&
              !t.fauna &&
              !t.site &&
              t.biome !== 'sungai' &&
              t.biome !== 'laut'
          );
    if (pick) {
      pick.site = siteDef.id;
      pick.siteClaimed = false;
      pick.floodRisk = false; // Keep unique relics elevated above Sundaland inundation
      usedCoords.add(`${pick.x},${pick.y}`);
    }
  });

  return tiles;
}

export function createNewGame(
  difficulty: Difficulty = 'BERTAHAN',
  identity: TribeIdentity = DEFAULT_IDENTITY,
  enableTutorial = true,
  timeMode: TimeMode = 'TURN_BASED'
): GameState {
  const diffBonus = difficulty === 'PENGEMBARA' ? 1.35 : difficulty === 'REALISTIS' ? 0.8 : 1.0;
  const tiles = generateWorld();
  const clan = CLAN_MAP[identity.clanId] ?? CLAN_MAP.sangiran;
  const cleanIdentity: TribeIdentity = {
    tribeName: identity.tribeName.trim() || clan.defaultTribeName,
    leaderName: identity.leaderName.trim() || clan.defaultLeaderName,
    clanId: clan.id,
    bannerColor: clan.bannerColor,
  };

  const initialPop = difficulty === 'PENGEMBARA' ? 7 : 6;
  const initialResources: Resources = {
    panganSegar: Math.round(24 * diffBonus),
    panganAwet: Math.round(10 * diffBonus) + (clan.id === 'bengawan' ? 10 : 0),
    kayu: Math.round(24 * diffBonus),
    batu: Math.round(16 * diffBonus) + (clan.id === 'sampung' ? 8 : 0),
    kulitKain: Math.round(8 * diffBonus) + (clan.id === 'sangiran' ? 4 : 0),
    bijihLogam: 0,
    tembikar: 0,
    garam: Math.round(4 * diffBonus),
    herbal: Math.round(5 * diffBonus),
    gading: 0,
    pengetahuan: (difficulty === 'PENGEMBARA' ? 12 : 8) + (clan.id === 'maros' ? 8 : 0),
  };

  const tribes = createInitialTribes().map((t) =>
    clan.id === 'sampung' ? { ...t, reputation: Math.min(100, t.reputation + 12) } : t
  );

  return {
    phase: 'PLAYING',
    endlessMode: false,
    difficulty,
    timeMode,
    identity: cleanIdentity,
    tutorialStep: enableTutorial ? 0 : TUTORIAL_STEPS.length,
    tutorialDismissed: !enableTutorial,
    turn: 1,
    yearNumeric: -18500,
    era: 'PLEISTOSEN',
    season: 'DINGIN_SUNDALAND',
    weather: 'CERAH_DINGIN',
    weatherForecast: 'KABUT_BEKU',
    sundalandFlooded: false,
    floodCountdown: null,
    floodStage: 0,
    volcanicFertilityTurns: 0,
    bartersThisTurn: 0,
    barteredTribeIdsThisTurn: [],
    giftedTribeIdsThisTurn: [],
    resources: initialResources,
    population: initialPop,
    injuredCount: 0,
    laborAvailable: initialPop,
    laborMax: initialPop,
    health: 88,
    warmth: 78,
    cohesion: 80,
    gridSize: GRID_SIZE,
    tiles,
    unlockedTechs: ['api_purba'],
    newlyUnlockedBuildings: [],
    tribes,
    chronicle: [
      {
        id: nextId('log'),
        turn: 1,
        yearLabel: formatYear(-18500),
        era: 'PLEISTOSEN',
        category: 'ERA',
        text: `Di bawah pimpinan ${cleanIdentity.leaderName}, api unggun pertama ${cleanIdentity.tribeName} (${clan.name}) menyala di dataran tinggi Sundaland.`,
      },
    ],
    activeEvent: null,
    discoveredSites: [],
    unlockedArtifacts: [],
    activeDoctrines: {},
    activeExpeditions: [],
    expeditionsCompleted: 0,
    prosperityStreak: 0,
    seenEventIds: [],
    eventFlags: [],
    pendingEventChain: null,
    story: createInitialStoryState(cleanIdentity),
    stats: {
      huntsWon: 0,
      bartersCompleted: 0,
      buildingsBuilt: 2,
      peakPopulation: initialPop,
      floodSurvived: false,
    },
  };
}

export function buildFloodCompleteEvent(totalFloodedBuildings: number): ActiveEvent {
  return {
    id: 'banjir_sundaland',
    title: 'Banjir Besar Sundaland & Mencairnya Zaman Es',
    archaeologyTag: 'Transisi Pleistosen → Holosen (~11.000 SM)',
    description: `Gelombang pasang terakhir memperluas Teluk Nusantara dan menenggelamkan dataran rendah Sundaland! Pesisir Kjokkenmoddinger yang kaya kerang dan garam kini membentang luas, sementara steppe dingin menghijau menjadi sabana subur. Setelah Dermaga Barter berdiri, ekspedisi Perahu Cadik siap dibuka.${totalFloodedBuildings > 0 ? ` (${totalFloodedBuildings} struktur di zona banjir terendam gelombang terakhir).` : ''}`,
    severity: 'MILESTONE',
    options: [
      {
        id: 'adaptasi_pesisir',
        label: 'Dirikan tradisi Kjokkenmoddinger di pesisir baru',
        description: 'Kirim warga mengumpulkan kerang, garam laut, dan mempelajari garis pantai baru.',
        effectHint: '+10 Pangan Segar · +6 Garam · +6 Pengetahuan',
      },
      {
        id: 'hijrah_dataran_tinggi',
        label: 'Perkuat permukiman di dataran tinggi',
        description: 'Fokus menebang kayu baru dan memperkuat solidaritas warga menghadapi perubahan zaman.',
        effectHint: '+12 Kayu · +10 Kohesi Sosial',
      },
    ],
  };
}

/**
 * Progressive 3-wave inundation of Sundaland lowlands on the 24x24 map:
 * - stage 1: outermost ring & lowest bay shoreline
 * - stage 2: inner lowland band + partial tundra thaw
 * - stage 3: all remaining floodRisk tiles + full tundra thaw + Pesisir Kjokkenmoddinger expansion
 */
export function applySundalandFloodWave(
  tiles: WorldTile[],
  stage: 1 | 2 | 3
): { tiles: WorldTile[]; floodedTiles: number; floodedBuildings: number } {
  let floodedTiles = 0;
  let floodedBuildings = 0;
  const gridSize = Math.round(Math.sqrt(tiles.length)) || GRID_SIZE;

  const isInWaveRing = (t: WorldTile): boolean => {
    if (stage === 1) {
      return t.x === 0 || t.y === 0 || t.x === gridSize - 1 || t.y >= gridSize - 5;
    }
    if (stage === 2) {
      return t.x <= 1 || t.y <= 1 || t.x >= gridSize - 2 || t.y >= gridSize - 6;
    }
    return true;
  };

  const updated = tiles.map((t) => {
    if (t.floodRisk && !t.site && t.biome !== 'laut' && isInWaveRing(t)) {
      floodedTiles += 1;
      if (t.building) floodedBuildings += 1;
      return {
        ...t,
        biome: 'laut' as BiomeType,
        elevation: 'laut' as WorldTile['elevation'],
        zone: 'PESISIR_LAUT' as ZoneId,
        building: null,
        fauna: null,
        floodRisk: false,
      };
    }
    if (t.biome === 'tundra_es') {
      const shouldMelt =
        stage === 3 ||
        (stage === 2 &&
          (t.x <= 4 || t.y <= 4 || t.x >= gridSize - 5 || t.y >= gridSize - 7));
      if (shouldMelt) {
        return {
          ...t,
          biome: 'padang_rumput' as BiomeType,
          fertility: Math.min(95, t.fertility + 20),
        };
      }
    }
    return t;
  });

  if (stage < 3) {
    return { tiles: updated, floodedTiles, floodedBuildings };
  }

  // Convert land adjacent to sea into Pesisir Kjokkenmoddinger on full completion
  const finalTiles = updated.map((t) => {
    if (t.biome === 'laut' || t.biome === 'sungai' || t.biome === 'tambang_batu' || t.building) return t;
    const neighbors = getNeighbors(updated, t.x, t.y, gridSize);
    if (
      neighbors.some((n) => n.biome === 'laut') &&
      (t.elevation === 'rendah' || t.x <= 2 || t.y <= 2 || t.x >= gridSize - 3 || t.y >= gridSize - 7)
    ) {
      return {
        ...t,
        biome: 'pesisir' as BiomeType,
        zone: 'PESISIR_LAUT' as ZoneId,
        resourceAmount: 42,
      };
    }
    return t;
  });

  return { tiles: finalTiles, floodedTiles, floodedBuildings };
}

export function applySundalandFlood(tiles: WorldTile[]): { tiles: WorldTile[]; floodedBuildings: number } {
  const res = applySundalandFloodWave(tiles, 3);
  return { tiles: res.tiles, floodedBuildings: res.floodedBuildings };
}
