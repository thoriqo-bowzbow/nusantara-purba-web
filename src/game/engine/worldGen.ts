// Procedural Sundaland map generator, archaeology site seeding, new-game factory, and phased flood waves.

import { ARCHAEOLOGY_SITES } from '../content';
import {
  CLAN_MAP,
  createInitialTribes,
  DEFAULT_IDENTITY,
} from '../data';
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
} from '../types';
import {
  GRID_SIZE,
  nextId,
  formatYear,
  getTile,
  getNeighbors,
} from './core';

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

export function generateWorld(seed = Math.floor(Math.random() * 9999)): WorldTile[] {
  const tiles: WorldTile[] = [];
  const center = Math.floor(GRID_SIZE / 2);

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const dx = x - center;
      const dy = y - center;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n = seededNoise(x, y, seed);
      const n2 = seededNoise(x + 21, y - 13, seed + 5);

      // River winding from north-east to south-west
      const riverCenter = 10 + Math.round(Math.sin(y * 0.45 + seed) * 1.4);
      const isRiver = x === riverCenter && y >= 1 && y <= GRID_SIZE - 2;

      const isOuterLowland = x <= 1 || y <= 1 || x >= GRID_SIZE - 2 || y >= GRID_SIZE - 2;
      const isNearCoast = x === 2 || y === 2 || x === GRID_SIZE - 3 || y === GRID_SIZE - 3;

      let biome: BiomeType = 'tundra_es';
      let elevation: WorldTile['elevation'] = 'dataran';
      let fertility = 45 + Math.round(n * 30);
      let resourceAmount = 20 + Math.round(n2 * 30);
      let floodRisk = false;

      if (isRiver) {
        biome = 'sungai';
        elevation = 'rendah';
        fertility = 85;
        resourceAmount = 40;
      } else if (dist <= 2.4) {
        // Central Sundaland plateau where tribe starts
        biome = 'tundra_es';
        elevation = 'dataran';
        fertility = 60;
        resourceAmount = 25;
      } else if (isOuterLowland && n < 0.78) {
        biome = n2 < 0.35 ? 'hutan_purba' : 'tundra_es';
        elevation = 'rendah';
        floodRisk = true;
      } else if (n > 0.8 && dist > 3) {
        biome = 'tambang_batu';
        elevation = 'tinggi';
        fertility = 20;
        resourceAmount = 60;
      } else if (n < 0.14 && dist > 3 && dist < 6.5) {
        biome = 'tanah_vulkanik';
        elevation = 'dataran';
        fertility = 95;
        resourceAmount = 30;
      } else if (n2 > 0.56) {
        biome = 'hutan_purba';
        elevation = 'dataran';
        fertility = 70;
        resourceAmount = 55;
      } else {
        biome = 'tundra_es';
        elevation = isNearCoast ? 'rendah' : 'dataran';
        floodRisk = isNearCoast && n < 0.28;
      }

      const startDist = Math.hypot(x - 7, y - 7);
      tiles.push({
        x,
        y,
        elevation,
        biome,
        fertility,
        resourceAmount,
        building: null,
        fauna: null,
        site: null,
        siteClaimed: false,
        explored: startDist <= 4.2,
        floodRisk,
      });
    }
  }

  // Ensure starting tiles around (7,7) are clear buildable land
  const startCenter = getTile(tiles, 7, 7);
  if (startCenter) {
    startCenter.biome = 'tundra_es';
    startCenter.elevation = 'dataran';
    startCenter.floodRisk = false;
    startCenter.building = { type: 'api_unggun', level: 1, condition: 100, builtTurn: 1 };
  }
  const startShelter = getTile(tiles, 6, 7);
  if (startShelter) {
    startShelter.biome = 'tundra_es';
    startShelter.elevation = 'dataran';
    startShelter.floodRisk = false;
    startShelter.building = { type: 'abris_kulit', level: 1, condition: 100, builtTurn: 1 };
  }

  // Guarantee at least 3 stone/ore ridges and volcanic/forest tiles near center
  const guaranteeSpots: Array<{ x: number; y: number; biome: BiomeType; elev: WorldTile['elevation'] }> = [
    { x: 4, y: 5, biome: 'tambang_batu', elev: 'tinggi' },
    { x: 11, y: 11, biome: 'tambang_batu', elev: 'tinggi' },
    { x: 5, y: 11, biome: 'tanah_vulkanik', elev: 'dataran' },
    { x: 8, y: 4, biome: 'hutan_purba', elev: 'dataran' },
    { x: 6, y: 9, biome: 'hutan_purba', elev: 'dataran' },
  ];
  for (const spot of guaranteeSpots) {
    const t = getTile(tiles, spot.x, spot.y);
    if (t && !t.building && t.biome !== 'sungai') {
      t.biome = spot.biome;
      t.elevation = spot.elev;
      t.floodRisk = false;
      t.resourceAmount = 60;
    }
  }

  // Spawn initial prehistoric fauna herds
  const faunaSpots: Array<{ x: number; y: number; type: FaunaType; count: number }> = [
    { x: 4, y: 8, type: 'rusa', count: 3 },
    { x: 9, y: 5, type: 'stegodon', count: 2 },
    { x: 5, y: 4, type: 'banteng', count: 3 },
    { x: 12, y: 8, type: 'babi_hutan', count: 3 },
    { x: 12, y: 4, type: 'harimau', count: 1 },
  ];
  for (const fs of faunaSpots) {
    const t = getTile(tiles, fs.x, fs.y);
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
        Math.hypot(t.x - 7, t.y - 7) > 4.4 &&
        t.x >= 2 &&
        t.y >= 2 &&
        t.x <= GRID_SIZE - 3 &&
        t.y <= GRID_SIZE - 3 &&
        !t.building &&
        !t.fauna &&
        !t.site &&
        t.biome !== 'sungai' &&
        t.biome !== 'laut' &&
        !usedCoords.has(`${t.x},${t.y}`)
    );
    const inQuad = baseCandidates.filter(
      (t) => (t.x - 7) * anchor.dx >= 0 && (t.y - 7) * anchor.dy >= 0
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
    tutorialStep: enableTutorial ? 0 : 6,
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
    description: `Gelombang pasang terakhir menenggelamkan dataran rendah Sundaland menjadi lautan Nusantara! Pesisir Kjokkenmoddinger yang kaya kerang dan garam kini membentang, sementara tundra dingin menghijau menjadi padang rumput subur. Setelah Dermaga Barter berdiri, ekspedisi Perahu Cadik siap dibuka.${totalFloodedBuildings > 0 ? ` (${totalFloodedBuildings} struktur di zona banjir terendam gelombang terakhir).` : ''}`,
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
 * Progressive 3-wave inundation of Sundaland lowlands:
 * - stage 1: outermost ring (x===0 || y===0 || x===GRID_SIZE-1 || y===GRID_SIZE-1)
 * - stage 2: low coastal band (x<=1 || y<=1 || x>=GRID_SIZE-2 || y>=GRID_SIZE-2) + partial tundra thaw
 * - stage 3: all remaining floodRisk tiles + full tundra thaw + Pesisir Kjokkenmoddinger conversion
 */
export function applySundalandFloodWave(
  tiles: WorldTile[],
  stage: 1 | 2 | 3
): { tiles: WorldTile[]; floodedTiles: number; floodedBuildings: number } {
  let floodedTiles = 0;
  let floodedBuildings = 0;

  const isInWaveRing = (t: WorldTile): boolean => {
    if (stage === 1) {
      return t.x === 0 || t.y === 0 || t.x === GRID_SIZE - 1 || t.y === GRID_SIZE - 1;
    }
    if (stage === 2) {
      return t.x <= 1 || t.y <= 1 || t.x >= GRID_SIZE - 2 || t.y >= GRID_SIZE - 2;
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
        building: null,
        fauna: null,
        floodRisk: false,
      };
    }
    if (t.biome === 'tundra_es') {
      const shouldMelt =
        stage === 3 || (stage === 2 && (t.x <= 3 || t.y <= 3 || t.x >= GRID_SIZE - 4 || t.y >= GRID_SIZE - 4));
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
    const neighbors = getNeighbors(updated, t.x, t.y, GRID_SIZE);
    if (
      neighbors.some((n) => n.biome === 'laut') &&
      (t.elevation === 'rendah' || t.x <= 2 || t.y <= 2 || t.x >= GRID_SIZE - 3 || t.y >= GRID_SIZE - 3)
    ) {
      return {
        ...t,
        biome: 'pesisir' as BiomeType,
        resourceAmount: 40,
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
