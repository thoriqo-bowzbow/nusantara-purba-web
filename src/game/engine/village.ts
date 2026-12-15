// Tile & settlement actions: build, gather, demolish, explore, upgrade, repair, heal.

import {
  ARCHAEOLOGY_SITE_MAP,
  ARTIFACT_MAP,
  getBuildingDisplayName,
  VICTORY_META,
} from '../content';
import {
  BIOME_META,
  BUILDING_MAP,
  RESOURCE_META,
  TECH_MAP,
} from '../data';
import type {
  BuildingType,
  ChronicleEntry,
  FloatingFeedback,
  GameState,
  ResourceKey,
  Resources,
  WorldTile,
} from '../types';
import {
  BASE_STORAGE_CAPACITY,
  MAX_BUILDING_LEVEL,
  getLevelMultiplier,
  getFertilityMultiplier,
  nextId,
  formatYear,
  getEffectiveLaborMax,
  getTile,
  getNeighbors,
} from './core';
import { hasDoctrine } from './doctrines';
import { evaluateVictory } from './victory';

export function getPlacementAdjacencyNotes(
  state: GameState,
  buildingType: BuildingType,
  x: number,
  y: number
): string[] {
  const tile = getTile(state.tiles, x, y, state.gridSize);
  if (!tile) return [];
  const neighbors = getNeighbors(state.tiles, x, y, state.gridSize);
  const notes: string[] = [];

  if (buildingType === 'abris_kulit' || buildingType === 'rumah_panggung') {
    if (neighbors.some((n) => n.building?.type === 'api_unggun')) {
      notes.push('+6 Kehangatan (dekat Api Unggun)');
    }
  }
  if (buildingType === 'api_unggun') {
    const adjacentHomes = neighbors.filter(
      (n) => n.building?.type === 'abris_kulit' || n.building?.type === 'rumah_panggung'
    ).length;
    if (adjacentHomes > 0) {
      notes.push(`+${adjacentHomes * 6} Kehangatan untuk hunian sekitar`);
    }
  }
  if (buildingType === 'pos_pemburu') {
    if (neighbors.some((n) => n.biome === 'hutan_purba') || tile.biome === 'hutan_purba') {
      notes.push('+2 Pangan Segar (berbatasan Hutan Purba)');
    }
  }
  if (buildingType === 'pengasapan') {
    if (neighbors.some((n) => n.biome === 'sungai' || n.biome === 'pesisir' || n.biome === 'laut') || tile.biome === 'pesisir') {
      notes.push('+2 Pangan Awet (dekat sumber ikan/pesisir)');
    }
  }
  if (buildingType === 'kemah_penebang') {
    if (neighbors.some((n) => n.biome === 'sungai')) {
      notes.push('+2 Kayu (jalur rakit sungai)');
    }
  }
  if (buildingType === 'ladang_padi') {
    const fertMult = getFertilityMultiplier(tile.fertility);
    notes.push(`Kesuburan ${tile.fertility}% (×${fertMult.toFixed(2)})`);
    if (tile.biome === 'tanah_vulkanik') {
      notes.push('+20% Mineral Vulkanik & tanah tahan lelah');
    }
    if (neighbors.some((n) => n.biome === 'sungai')) {
      notes.push('+4 Pangan Segar & menjaga kesuburan (Sungai)');
    }
  }
  if (buildingType === 'lumbung_pangan') {
    const farms = neighbors.filter((n) => n.building?.type === 'ladang_padi').length;
    if (farms > 0) {
      notes.push(`+${farms * 3} Pangan Awet (dekat Ladang Padi)`);
    }
  }
  if (buildingType === 'bengkel_tembikar') {
    if (neighbors.some((n) => n.biome === 'sungai')) {
      notes.push('+2 Tembikar (tanah liat tepi sungai)');
    }
  }
  if (buildingType === 'tungku_perundagian') {
    if (neighbors.some((n) => n.building?.type === 'tambang_galian' || n.biome === 'tambang_batu')) {
      notes.push('+3 Bijih & Perunggu (dekat Galian Batu)');
    }
  }
  if (buildingType === 'balai_tabib') {
    notes.push('+3 Kesehatan/musim & sembuhkan 1 luka otomatis');
    if (neighbors.some((n) => n.biome === 'hutan_purba') || tile.biome === 'hutan_purba') {
      notes.push('+1 Herbal (berbatasan Hutan Purba)');
    }
  }
  if (buildingType === 'menara_pantau') {
    notes.push('Buka kabut peta selebar 3,5 petak · +7 Pertahanan');
  }
  if (buildingType === 'jembatan_bambu') {
    notes.push('Warga bisa menyeberangi sungai · +2 hasil bangunan tepi sungai');
  }
  if (buildingType === 'tambak_garam') {
    if (neighbors.some((n) => n.building?.type === 'pengasapan')) {
      notes.push('+2 Pangan Awet (sinergi Para-Para Pengasapan)');
    }
  }
  if (buildingType === 'kandang_ternak') {
    const farms = neighbors.filter((n) => n.building?.type === 'ladang_padi').length;
    if (farms > 0) {
      notes.push(`Pupuk alami untuk ${farms} Ladang Padi sekitar (+2 Pangan/ladang)`);
    }
  }
  if (buildingType === 'saluran_irigasi') {
    const farms = neighbors.filter((n) => n.building?.type === 'ladang_padi').length;
    notes.push(
      farms > 0
        ? `Mengairi ${farms} Ladang Padi sekitar (+3 Pangan & jaga kesuburan)`
        : 'Dekatkan dengan Ladang Padi agar memberi +3 Pangan & tahan kemarau'
    );
  }
  if (buildingType === 'pasar_barter') {
    notes.push('+1 kuota barter/musim & -8% margin tukar suku');
  }
  if (buildingType === 'galangan_cadik') {
    notes.push('+1 slot ekspedisi, -12% risiko badai & -1 musim durasi');
  }
  if (buildingType === 'balai_aksara') {
    notes.push('+10 Pengetahuan/musim & +2 Reputasi tiap diplomasi');
  }
  return notes;
}

export function canPlaceBuilding(
  state: GameState,
  buildingType: BuildingType,
  x: number,
  y: number
): { ok: boolean; reason?: string } {
  const def = BUILDING_MAP[buildingType];
  const tile = getTile(state.tiles, x, y, state.gridSize);
  if (!tile) return { ok: false, reason: 'Di luar batas peta.' };
  if (!tile.explored) return { ok: false, reason: 'Wilayah masih tertutup kabut — kirim pramuka terlebih dulu.' };
  if (def.requiredTech && !state.unlockedTechs.includes(def.requiredTech)) {
    return { ok: false, reason: `Membutuhkan teknologi ${TECH_MAP[def.requiredTech]?.name ?? def.requiredTech}.` };
  }
  if (def.unique && state.tiles.some((t) => t.building?.type === buildingType)) {
    return { ok: false, reason: 'Bangunan unik ini sudah berdiri di desa.' };
  }
  if (tile.building) return { ok: false, reason: 'Petak ini sudah ditempati bangunan lain.' };
  if (tile.fauna) return { ok: false, reason: 'Ada kawanan fauna liar di petak ini.' };
  if (tile.site && !tile.siteClaimed) return { ok: false, reason: 'Klaim situs arkeologi di petak ini terlebih dulu sebelum membangun.' };
  if (!def.allowedBiomes.includes(tile.biome)) {
    return { ok: false, reason: `Tidak cocok di bioma ${BIOME_META[tile.biome].name}.` };
  }
  if (state.laborAvailable < def.laborCost) {
    return { ok: false, reason: `Butuh ${def.laborCost} tenaga warga (tersisa ${state.laborAvailable}).` };
  }
  for (const [key, val] of Object.entries(def.cost)) {
    const rk = key as ResourceKey;
    if ((state.resources[rk] ?? 0) < (val ?? 0)) {
      return { ok: false, reason: `${RESOURCE_META[rk].label} kurang (butuh ${val}).` };
    }
  }
  return { ok: true };
}

export function placeBuilding(
  state: GameState,
  buildingType: BuildingType,
  x: number,
  y: number
): { state: GameState; feedback?: FloatingFeedback; error?: string } {
  const check = canPlaceBuilding(state, buildingType, x, y);
  if (!check.ok) return { state, error: check.reason };

  const def = BUILDING_MAP[buildingType];
  const newResources = { ...state.resources };
  for (const [key, val] of Object.entries(def.cost)) {
    const rk = key as ResourceKey;
    newResources[rk] = Math.max(0, newResources[rk] - (val ?? 0));
  }

  const revealRadius = buildingType === 'menara_pantau' ? 3.5 : 1.8;
  const newTiles = state.tiles.map((t) => {
    const dist = Math.hypot(t.x - x, t.y - y);
    if (t.x === x && t.y === y) {
      return {
        ...t,
        explored: true,
        building: {
          type: buildingType,
          level: 1,
          condition: 100,
          builtTurn: state.turn,
        },
      };
    }
    if (!t.explored && dist <= revealRadius) {
      return { ...t, explored: true };
    }
    return t;
  });

  const displayName = getBuildingDisplayName(buildingType, 1);
  const targetTile = getTile(state.tiles, x, y, state.gridSize);
  const biomeName = targetTile ? BIOME_META[targetTile.biome].name : 'wilayah desa';

  const candidateState: GameState = {
    ...state,
    resources: newResources,
    laborAvailable: state.laborAvailable - def.laborCost,
    tiles: newTiles,
    stats: {
      ...state.stats,
      buildingsBuilt: state.stats.buildingsBuilt + 1,
    },
  };
  const winType = evaluateVictory(candidateState);
  const pendopoHint =
    buildingType === 'pendopo_kedatuan' && !winType && !state.endlessMode
      ? ' Lengkapi Punden Berundak & 3 Warisan (Artefak/Situs) untuk menuntaskan jalur Monumen Budaya!'
      : '';

  const newChronicle: ChronicleEntry[] = [
    {
      id: nextId('log'),
      turn: state.turn,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: winType ? ('ERA' as const) : ('DESA' as const),
      text: winType
        ? `${VICTORY_META[winType].title} tercapai! ${VICTORY_META[winType].epilogue}`
        : `Membangun ${displayName} di wilayah ${biomeName}.${pendopoHint}`,
    },
    ...state.chronicle,
  ].slice(0, 60);

  return {
    state: {
      ...candidateState,
      phase: winType ? 'VICTORY' : state.phase,
      victoryType: winType ?? state.victoryType,
      chronicle: newChronicle,
    },
    feedback: {
      id: nextId('fb'),
      tileX: x,
      tileY: y,
      text: `+${displayName}`,
      color: '#34D399',
      createdAt: Date.now(),
    },
  };
}

export function gatherFromTile(
  state: GameState,
  x: number,
  y: number
): { state: GameState; feedback?: FloatingFeedback; error?: string } {
  const tile = getTile(state.tiles, x, y, state.gridSize);
  if (!tile) return { state, error: 'Petak tidak ditemukan.' };
  if (!tile.explored) return { state, error: 'Petak masih tertutup kabut — jelajahi dulu dengan pramuka.' };
  if (tile.building) return { state, error: 'Petak sudah digunakan untuk bangunan.' };
  if (state.laborAvailable < 1) return { state, error: 'Tenaga warga habis untuk musim ini.' };

  const meta = BIOME_META[tile.biome];
  if (!meta.gatherAction) return { state, error: 'Tidak ada sumber daya yang dapat dikumpulkan di sini.' };
  if (tile.resourceAmount <= 0 && tile.biome !== 'sungai' && tile.biome !== 'pesisir') {
    return { state, error: 'Sumber daya alam di petak ini telah habis.' };
  }

  const primaryKey = meta.gatherAction.resource;
  const isChopperEligible = primaryKey === 'kayu' || primaryKey === 'batu';
  const chopperBonus = isChopperEligible && state.unlockedTechs.includes('kapak_perimbas') ? 1.25 : 1;
  const riverBonus = tile.biome === 'sungai' && state.unlockedTechs.includes('rakit_bambu') ? 1.3 : 1;
  const clanGatherBonus = state.identity?.clanId === 'bengawan' ? 2 : 0;
  const rawAmount = Math.max(1, Math.round(meta.gatherAction.amount * chopperBonus * riverBonus) + clanGatherBonus);
  const storageCap = getStorageCapacity(state.tiles, state);
  const newResources = { ...state.resources };

  const addCapped = (rk: ResourceKey, qty: number): { added: number; capped: boolean } => {
    if (rk === 'pengetahuan') {
      newResources[rk] += qty;
      return { added: qty, capped: false };
    }
    const ceiling = Math.max(storageCap, newResources[rk]);
    const added = Math.max(0, Math.min(qty, ceiling - newResources[rk]));
    newResources[rk] += added;
    return { added, capped: added < qty };
  };

  const primRes = addCapped(primaryKey, rawAmount);
  let anyCapped = primRes.capped;
  let fbText = `+${primRes.added} ${RESOURCE_META[primaryKey].shortLabel}`;

  if (meta.gatherAction.secondary) {
    const secKey = meta.gatherAction.secondary.resource;
    const secRes = addCapped(secKey, meta.gatherAction.secondary.amount);
    if (secRes.capped) anyCapped = true;
    fbText += ` · +${secRes.added} ${RESOURCE_META[secKey].shortLabel}`;
  }
  if (anyCapped) {
    fbText += ' (Gudang penuh)';
  }
  // Small discovery knowledge bonus
  newResources.pengetahuan += 1;

  const newTiles = state.tiles.map((t) => {
    if (t.x === x && t.y === y) {
      const depletion = t.biome === 'sungai' || t.biome === 'pesisir' ? 0 : 8;
      return { ...t, resourceAmount: Math.max(0, t.resourceAmount - depletion) };
    }
    return t;
  });

  return {
    state: {
      ...state,
      resources: newResources,
      laborAvailable: state.laborAvailable - 1,
      tiles: newTiles,
    },
    feedback: {
      id: nextId('fb'),
      tileX: x,
      tileY: y,
      text: fbText,
      color: '#FBBF24',
      createdAt: Date.now(),
    },
  };
}

export function demolishBuilding(
  state: GameState,
  x: number,
  y: number
): { state: GameState; feedback?: FloatingFeedback } {
  const tile = getTile(state.tiles, x, y, state.gridSize);
  if (!tile || !tile.building) return { state };
  if (tile.building.type === 'pendopo_kedatuan') return { state };

  const def = BUILDING_MAP[tile.building.type];
  const levelFactor = 1 + (Math.max(1, tile.building.level) - 1) * 0.5;
  const newResources = { ...state.resources };
  // Refund 40% of invested construction materials (scaled for upgrades)
  for (const [k, v] of Object.entries(def.cost)) {
    const rk = k as ResourceKey;
    if (v && v > 0) {
      newResources[rk] = (newResources[rk] ?? 0) + Math.floor(v * levelFactor * 0.4);
    }
  }

  const newTiles = state.tiles.map((t) =>
    t.x === x && t.y === y ? { ...t, building: null } : t
  );
  return {
    state: { ...state, resources: newResources, tiles: newTiles },
    feedback: {
      id: nextId('fb'),
      tileX: x,
      tileY: y,
      text: `Bongkar ${getBuildingDisplayName(tile.building.type, tile.building.level)}`,
      color: '#94A3B8',
      createdAt: Date.now(),
    },
  };
}

export function getStorageCapacity(tiles: WorldTile[], state?: GameState): number {
  const coastBonus = hasDoctrine(state, 'penjaga_pantai') ? 1.25 : 1.0;
  let cap = BASE_STORAGE_CAPACITY;
  for (const tile of tiles) {
    if (!tile.building) continue;
    const def = BUILDING_MAP[tile.building.type];
    if (def.storageBonus > 0) {
      const mult = tile.building.type === 'lumbung_pangan' ? coastBonus : 1.0;
      cap += Math.round(def.storageBonus * getLevelMultiplier(tile.building.level) * mult);
    }
  }
  return cap;
}

export function canExploreTile(state: GameState, x: number, y: number): { ok: boolean; reason?: string } {
  const tile = getTile(state.tiles, x, y, state.gridSize);
  if (!tile) return { ok: false, reason: 'Di luar batas peta.' };
  if (tile.explored) return { ok: false, reason: 'Wilayah ini sudah dijelajahi.' };
  const nearExplored = state.tiles.some(
    (t) => t.explored && Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) <= 2
  );
  if (!nearExplored) {
    return { ok: false, reason: 'Terlalu jauh — jelajahi petak kabut yang lebih dekat dulu.' };
  }
  if (state.laborAvailable < 1) {
    return { ok: false, reason: 'Butuh 1 tenaga warga untuk mengirim pramuka.' };
  }
  return { ok: true };
}

export function exploreTile(
  state: GameState,
  x: number,
  y: number
): { state: GameState; feedback?: FloatingFeedback; error?: string } {
  const check = canExploreTile(state, x, y);
  if (!check.ok) return { state, error: check.reason };

  let revealedCount = 0;
  let foundText = '';
  const storageCap = getStorageCapacity(state.tiles, state);
  const newResources = { ...state.resources };
  const spottedSites: string[] = [];

  const newTiles = state.tiles.map((t) => {
    if (!t.explored && Math.hypot(t.x - x, t.y - y) <= 2.2) {
      revealedCount += 1;
      if (t.site && !t.siteClaimed) {
        spottedSites.push(ARCHAEOLOGY_SITE_MAP[t.site].name);
      }
      return { ...t, explored: true };
    }
    return t;
  });

  const target = getTile(newTiles, x, y, state.gridSize);
  const knowBonus = 2 + (revealedCount >= 8 ? 1 : 0);
  newResources.pengetahuan += knowBonus;

  if (target?.biome === 'tambang_batu') {
    const gain = Math.max(0, Math.min(4, Math.max(storageCap, newResources.batu) - newResources.batu));
    newResources.batu += gain;
    if (gain > 0) foundText = ` · +${gain} Batu`;
  } else if (target?.biome === 'hutan_purba') {
    const gain = Math.max(0, Math.min(3, Math.max(storageCap, newResources.herbal) - newResources.herbal));
    newResources.herbal += gain;
    if (gain > 0) foundText = ` · +${gain} Herbal`;
  } else if (target?.biome === 'pesisir') {
    const gain = Math.max(0, Math.min(3, Math.max(storageCap, newResources.garam) - newResources.garam));
    newResources.garam += gain;
    if (gain > 0) foundText = ` · +${gain} Garam`;
  }

  const label = target ? BIOME_META[target.biome].name : 'wilayah baru';
  const chronicle: ChronicleEntry[] = [
    {
      id: nextId('log'),
      turn: state.turn,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'DESA' as const,
      text: `Pramuka membuka ${revealedCount} petak baru di sekitar ${label} (+${knowBonus} Pengetahuan${foundText}).${spottedSites.length > 0 ? ` Situs arkeologi terungkap: ${spottedSites.join(', ')}!` : ''}`,
    },
    ...state.chronicle,
  ].slice(0, 60);

  return {
    state: {
      ...state,
      resources: newResources,
      laborAvailable: state.laborAvailable - 1,
      tiles: newTiles,
      chronicle,
    },
    feedback: {
      id: nextId('fb'),
      tileX: x,
      tileY: y,
      text: spottedSites.length > 0 ? `Situs Terungkap! +${knowBonus} Ilmu` : `+${knowBonus} Ilmu${foundText}`,
      color: spottedSites.length > 0 ? '#F5B553' : '#38BDF8',
      createdAt: Date.now(),
    },
  };
}

export function canClaimArchaeologySite(
  state: GameState,
  x: number,
  y: number
): { ok: boolean; reason?: string } {
  const tile = getTile(state.tiles, x, y, state.gridSize);
  if (!tile) return { ok: false, reason: 'Petak tidak ditemukan.' };
  if (!tile.explored) return { ok: false, reason: 'Jelajahi kabut terlebih dulu.' };
  if (!tile.site) return { ok: false, reason: 'Tidak ada situs arkeologi di petak ini.' };
  if (tile.siteClaimed) return { ok: false, reason: 'Situs arkeologi ini sudah diteliti dan diklaim.' };
  if (state.laborAvailable < 1) return { ok: false, reason: 'Butuh 1 tenaga warga untuk meneliti situs.' };
  return { ok: true };
}

export function claimArchaeologySite(
  state: GameState,
  x: number,
  y: number
): { state: GameState; feedback?: FloatingFeedback; message?: string; error?: string } {
  const check = canClaimArchaeologySite(state, x, y);
  if (!check.ok) return { state, error: check.reason };
  const tile = getTile(state.tiles, x, y, state.gridSize)!;
  const siteId = tile.site!;
  const siteDef = ARCHAEOLOGY_SITE_MAP[siteId];
  const storageCap = getStorageCapacity(state.tiles, state);
  const newResources = { ...state.resources };
  const rewardParts: string[] = [];

  for (const [k, rawVal] of Object.entries(siteDef.immediateResources)) {
    const rk = k as ResourceKey;
    const qty = rawVal ?? 0;
    if (qty <= 0) continue;
    if (rk === 'pengetahuan') {
      newResources.pengetahuan += qty;
      rewardParts.push(`+${qty} Ilmu`);
    } else {
      const ceiling = Math.max(storageCap + 12, newResources[rk]);
      const added = Math.max(0, Math.min(qty, ceiling - newResources[rk]));
      newResources[rk] += added;
      if (added > 0) rewardParts.push(`+${added} ${RESOURCE_META[rk].shortLabel}`);
    }
  }

  const newHealth = siteDef.immediateHealth
    ? Math.min(100, state.health + siteDef.immediateHealth)
    : state.health;
  if (siteDef.immediateHealth) rewardParts.push(`+${siteDef.immediateHealth} Kesehatan`);

  const discoveredSites = state.discoveredSites.includes(siteId)
    ? state.discoveredSites
    : [...state.discoveredSites, siteId];
  const unlockedArtifacts = [...state.unlockedArtifacts];
  let artifactNote = '';
  if (siteDef.grantsArtifact && !unlockedArtifacts.includes(siteDef.grantsArtifact)) {
    unlockedArtifacts.push(siteDef.grantsArtifact);
    artifactNote = ` · Artefak: ${ARTIFACT_MAP[siteDef.grantsArtifact].name}!`;
  }

  const newTiles = state.tiles.map((t) =>
    t.x === x && t.y === y ? { ...t, siteClaimed: true } : t
  );
  const message = `Mengklaim ${siteDef.name}: ${rewardParts.join(', ')}${artifactNote}`;

  const candidateState: GameState = {
    ...state,
    resources: newResources,
    health: newHealth,
    laborAvailable: Math.max(0, state.laborAvailable - 1),
    tiles: newTiles,
    discoveredSites,
    unlockedArtifacts,
  };
  const winType = evaluateVictory(candidateState);
  const logs: ChronicleEntry[] = [
    {
      id: nextId('log'),
      turn: state.turn,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'ERA',
      text: message,
    },
    ...state.chronicle,
  ];
  if (winType) {
    logs.unshift({
      id: nextId('log'),
      turn: state.turn,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'ERA',
      text: `${VICTORY_META[winType].title} tercapai! ${VICTORY_META[winType].epilogue}`,
    });
  }

  return {
    state: {
      ...candidateState,
      phase: winType ? 'VICTORY' : state.phase,
      victoryType: winType ?? state.victoryType,
      chronicle: logs.slice(0, 60),
    },
    message,
    feedback: {
      id: nextId('fb'),
      tileX: x,
      tileY: y,
      text: `${siteDef.name}!`,
      color: '#F5B553',
      createdAt: Date.now(),
    },
  };
}

export function getBuildingUpgradeCost(
  type: BuildingType,
  currentLevel: number,
  state?: GameState
): { cost: Partial<Resources>; laborCost: number } | null {
  const def = BUILDING_MAP[type];
  if (!def || def.unique || currentLevel >= MAX_BUILDING_LEVEL) return null;
  const mult = (currentLevel === 1 ? 0.75 : 1.25) * (hasDoctrine(state, 'perserikatan_undagi') ? 0.8 : 1.0);
  const cost: Partial<Resources> = {};
  for (const [k, v] of Object.entries(def.cost)) {
    if (v && v > 0) {
      cost[k as ResourceKey] = Math.max(1, Math.ceil(v * mult));
    }
  }
  return { cost, laborCost: 1 };
}

export function canUpgradeBuilding(state: GameState, x: number, y: number): { ok: boolean; reason?: string } {
  const tile = getTile(state.tiles, x, y, state.gridSize);
  if (!tile || !tile.building) return { ok: false, reason: 'Tidak ada bangunan di petak ini.' };
  const plan = getBuildingUpgradeCost(tile.building.type, tile.building.level, state);
  if (!plan) return { ok: false, reason: 'Bangunan sudah berada di level maksimal.' };
  if (state.laborAvailable < plan.laborCost) {
    return { ok: false, reason: `Butuh ${plan.laborCost} tenaga warga.` };
  }
  for (const [k, v] of Object.entries(plan.cost)) {
    const rk = k as ResourceKey;
    if ((state.resources[rk] ?? 0) < (v ?? 0)) {
      return { ok: false, reason: `${RESOURCE_META[rk].label} kurang (butuh ${v}).` };
    }
  }
  return { ok: true };
}

export function upgradeBuilding(
  state: GameState,
  x: number,
  y: number
): { state: GameState; feedback?: FloatingFeedback; error?: string } {
  const check = canUpgradeBuilding(state, x, y);
  if (!check.ok) return { state, error: check.reason };
  const tile = getTile(state.tiles, x, y, state.gridSize)!;
  const b = tile.building!;
  const plan = getBuildingUpgradeCost(b.type, b.level, state)!;
  const nextLevel = b.level + 1;
  const evolvedName = getBuildingDisplayName(b.type, nextLevel);

  const newResources = { ...state.resources };
  for (const [k, v] of Object.entries(plan.cost)) {
    const rk = k as ResourceKey;
    newResources[rk] = Math.max(0, newResources[rk] - (v ?? 0));
  }

  const newTiles = state.tiles.map((t) =>
    t.x === x && t.y === y && t.building
      ? { ...t, building: { ...t.building, level: nextLevel, condition: 100 } }
      : t
  );

  return {
    state: {
      ...state,
      resources: newResources,
      laborAvailable: state.laborAvailable - plan.laborCost,
      tiles: newTiles,
      chronicle: [
        {
          id: nextId('log'),
          turn: state.turn,
          yearLabel: formatYear(state.yearNumeric),
          era: state.era,
          category: 'DESA' as const,
          text: `Meningkatkan bangunan menjadi ${evolvedName} (Lv.${nextLevel} — kapasitas & hasil naik, kondisi 100%).`,
        },
        ...state.chronicle,
      ].slice(0, 60),
    },
    feedback: {
      id: nextId('fb'),
      tileX: x,
      tileY: y,
      text: `${evolvedName} Lv.${nextLevel}!`,
      color: '#F5B553',
      createdAt: Date.now(),
    },
  };
}

export function getBuildingRepairCost(
  type: BuildingType,
  condition: number
): { resource: ResourceKey; amount: number; laborCost: number } | null {
  if (condition >= 100) return null;
  const isStone =
    type === 'punden_berundak' ||
    type === 'tambang_galian' ||
    type === 'tungku_perundagian' ||
    type === 'saluran_irigasi' ||
    type === 'balai_aksara' ||
    type === 'benteng_kayu';
  const amount = Math.max(2, Math.ceil((100 - condition) / 18));
  return { resource: isStone ? 'batu' : 'kayu', amount, laborCost: 1 };
}

export function repairBuilding(
  state: GameState,
  x: number,
  y: number
): { state: GameState; feedback?: FloatingFeedback; error?: string } {
  const tile = getTile(state.tiles, x, y, state.gridSize);
  if (!tile || !tile.building) return { state, error: 'Tidak ada bangunan untuk diperbaiki.' };
  const repair = getBuildingRepairCost(tile.building.type, tile.building.condition);
  if (!repair) return { state, error: 'Kondisi bangunan sudah 100%.' };
  if (state.laborAvailable < repair.laborCost) {
    return { state, error: 'Butuh 1 tenaga warga untuk perbaikan.' };
  }
  if (state.resources[repair.resource] < repair.amount) {
    return { state, error: `${RESOURCE_META[repair.resource].label} kurang (butuh ${repair.amount}).` };
  }

  const repairedName = getBuildingDisplayName(tile.building.type, tile.building.level);
  const newResources = {
    ...state.resources,
    [repair.resource]: state.resources[repair.resource] - repair.amount,
  };
  const newTiles = state.tiles.map((t) =>
    t.x === x && t.y === y && t.building
      ? { ...t, building: { ...t.building, condition: 100 } }
      : t
  );

  return {
    state: {
      ...state,
      resources: newResources,
      laborAvailable: state.laborAvailable - repair.laborCost,
      tiles: newTiles,
    },
    feedback: {
      id: nextId('fb'),
      tileX: x,
      tileY: y,
      text: `${repairedName} Diperbaiki (100%)`,
      color: '#34D399',
      createdAt: Date.now(),
    },
  };
}

export function healInjuredWithHerbal(state: GameState): { state: GameState; message: string } {
  if (state.resources.herbal < 2) {
    return { state, message: 'Butuh minimal 2 Herbal & Damar untuk pengobatan.' };
  }
  if (state.injuredCount === 0 && state.health >= 95) {
    return { state, message: 'Kondisi kesehatan warga sudah sangat prima.' };
  }
  const healed = Math.min(state.injuredCount, 2);
  const newResources = { ...state.resources, herbal: state.resources.herbal - 2 };
  const newInjured = Math.max(0, state.injuredCount - healed);
  const newHealth = Math.min(100, state.health + 14);
  const nextMaxLabor = getEffectiveLaborMax(state.population, newInjured, state.activeExpeditions);

  return {
    state: {
      ...state,
      resources: newResources,
      injuredCount: newInjured,
      health: newHealth,
      laborMax: nextMaxLabor,
      laborAvailable: Math.min(nextMaxLabor, state.laborAvailable + healed),
    },
    message: healed > 0
      ? `Ramuan herbal menyembuhkan ${healed} warga terluka (+14 Kesehatan).`
      : 'Ramuan herbal meningkatkan daya tahan desa (+14 Kesehatan).',
  };
}
