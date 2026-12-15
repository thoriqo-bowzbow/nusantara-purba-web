import { describe, expect, it } from 'vitest';
import { ERAS } from '../data';
import {
  adoptDoctrine,
  ARCHAEOLOGY_SITES,
  applySundalandFlood,
  calculateHuntOdds,
  canAffordEventOption,
  canLaunchExpedition,
  CHAIN_EVENTS,
  claimArchaeologySite,
  createNewGame,
  DOCTRINES,
  ERA_EVENTS,
  evaluateVictory,
  getBuildingDisplayName,
  getBuildingUpgradeCost,
  getCrewAtSea,
  getDockCount,
  getMaxBartersPerTurn,
  getMaxConcurrentExpeditions,
  getStorageCapacity,
  getTile,
  getTribeTradeSpread,
  launchExpedition,
  LUMBUNG_COHESION_TARGET,
  LUMBUNG_FOOD_TARGET,
  LUMBUNG_POP_TARGET,
  LUMBUNG_STREAK_TARGET,
  MARITIM_EXPEDITION_TARGET,
  MARITIM_REP_TARGET,
  maybeGenerateEvent,
  resolveHistoricalEvent,
  resolveTurn,
  START_CENTER,
  TOTAL_ERA_EVENT_COUNT,
  validateAndHydrateGameState,
} from '../engine';

describe('v2 upgrades: sites, doctrines, expeditions, events, victories & save migration', () => {
  it('spawns 4 unique archaeological sites hidden in safe elevated fog and prevents double-claim', () => {
    const state = createNewGame('BERTAHAN');
    const siteTiles = state.tiles.filter((t) => t.site !== null);
    expect(siteTiles).toHaveLength(ARCHAEOLOGY_SITES.length);
    const ids = new Set(siteTiles.map((t) => t.site));
    expect(ids.size).toBe(4);

    for (const t of siteTiles) {
      expect(t.explored).toBe(false);
      expect(t.floodRisk).toBe(false);
      expect(Math.hypot(t.x - START_CENTER.x, t.y - START_CENTER.y)).toBeGreaterThan(4.5);
    }

    const target = siteTiles[0];
    // Cannot claim while still hidden in fog
    expect(claimArchaeologySite(state, target.x, target.y).error).toBeDefined();

    // Reveal and claim
    target.explored = true;
    state.laborAvailable = 2;
    const claimed = claimArchaeologySite(state, target.x, target.y);
    expect(claimed.error).toBeUndefined();
    expect(getTile(claimed.state.tiles, target.x, target.y)?.siteClaimed).toBe(true);
    expect(claimed.state.discoveredSites).toContain(target.site);

    // Prevent claiming a second time
    const again = claimArchaeologySite(claimed.state, target.x, target.y);
    expect(again.error).toBeDefined();
  });

  it('enforces 10 mutually exclusive doctrines and applies gameplay bonuses safely', () => {
    expect(DOCTRINES).toHaveLength(10);
    const base = createNewGame('BERTAHAN');

    // Adopt Pleistocene doctrine
    const r1 = adoptDoctrine(base, 'berburu_berkelanjutan');
    expect(r1.error).toBeUndefined();
    expect(r1.state.activeDoctrines.PLEISTOSEN).toBe('berburu_berkelanjutan');

    // Mutually exclusive second doctrine in same era blocked
    const rDup = adoptDoctrine(r1.state, 'perburuan_akbar');
    expect(rDup.error).toBeDefined();

    // Future era doctrine locked
    const rLocked = adoptDoctrine(r1.state, 'penjaga_pantai');
    expect(rLocked.error).toBeDefined();

    // Hunting odds boost for berburu_berkelanjutan
    const rusaTile = base.tiles.find((t) => t.fauna?.type === 'rusa')!;
    const oddsBase = calculateHuntOdds(base, rusaTile.fauna!.type, 2, 'MENGENDAP');
    const oddsDoc = calculateHuntOdds(r1.state, rusaTile.fauna!.type, 2, 'MENGENDAP');
    expect(oddsDoc.successChance).toBeGreaterThan(oddsBase.successChance);

    // Storage bonus with penjaga_pantai on lumbung_pangan
    const stStorage = createNewGame('BERTAHAN');
    const centerNeighbor = getTile(stStorage.tiles, START_CENTER.x, START_CENTER.y + 1)!;
    centerNeighbor.building = { type: 'lumbung_pangan', level: 1, condition: 100, builtTurn: 1 };
    const capBefore = getStorageCapacity(stStorage.tiles, stStorage);
    stStorage.era = 'MESOLITIKUM';
    const stCoastal = adoptDoctrine(stStorage, 'penjaga_pantai').state;
    const capAfter = getStorageCapacity(stCoastal.tiles, stCoastal);
    expect(capAfter).toBeGreaterThan(capBefore);

    // Upgrade discount with perserikatan_undagi
    const stArch = createNewGame('BERTAHAN');
    const costBefore = getBuildingUpgradeCost('rumah_panggung', 1, stArch)!;
    stArch.era = 'MEGALITIKUM';
    const stGuild = adoptDoctrine(stArch, 'perserikatan_undagi').state;
    const costAfter = getBuildingUpgradeCost('rumah_panggung', 1, stGuild)!;
    const totalBefore = Object.values(costBefore.cost).reduce((s, v) => s + (v ?? 0), 0);
    const totalAfter = Object.values(costAfter.cost).reduce((s, v) => s + (v ?? 0), 0);
    expect(totalAfter).toBeLessThan(totalBefore);

    // Konfederasi maritim grants +1 barter quota while preserving spread floor >= 1.05
    const stMar = createNewGame('BERTAHAN');
    const quotaBefore = getMaxBartersPerTurn(stMar);
    stMar.era = 'KEDATUAN';
    stMar.unlockedTechs.push('aksara_yupa');
    stMar.tribes[0].reputation = 100;
    const stConfed = adoptDoctrine(stMar, 'konfederasi_maritim').state;
    expect(getMaxBartersPerTurn(stConfed)).toBe(quotaBefore + 1);
    expect(getTribeTradeSpread(stConfed, stConfed.tribes[0])).toBeGreaterThanOrEqual(1.05);
  });

  it('gates outrigger expeditions on flood + dock, reserves crew from laborMax, and resolves return', () => {
    const state = createNewGame('PENGEMBARA');
    state.population = 10;
    state.laborMax = 10;
    state.laborAvailable = 10;
    state.resources.panganAwet = 100;
    state.resources.kayu = 100;
    state.resources.garam = 50;

    // Locked before Sundaland flood completes
    expect(canLaunchExpedition(state, 'suwarnadwipa').ok).toBe(false);

    // Flooded but still no dock
    state.tiles = applySundalandFlood(state.tiles).tiles;
    state.sundalandFlooded = true;
    expect(canLaunchExpedition(state, 'suwarnadwipa').ok).toBe(false);

    // Place a dock and launch
    const dockTile = getTile(state.tiles, START_CENTER.x, START_CENTER.y + 1)!;
    dockTile.biome = 'pesisir';
    dockTile.explored = true;
    dockTile.building = { type: 'dermaga_barter', level: 1, condition: 100, builtTurn: 1 };
    expect(canLaunchExpedition(state, 'suwarnadwipa').ok).toBe(true);

    const launched = launchExpedition(state, 'suwarnadwipa');
    expect(launched.error).toBeUndefined();
    const crewOut = getCrewAtSea(launched.state.activeExpeditions);
    expect(crewOut).toBeGreaterThan(0);
    expect(launched.state.laborMax).toBe(state.population - crewOut);

    // Fast-forward turns until armada returns
    let cur = launched.state;
    const duration = cur.activeExpeditions[0].turnsRemaining;
    let totalReports = 0;
    for (let i = 0; i < duration; i++) {
      const turnRes = resolveTurn({ ...cur, activeEvent: null, health: 95, cohesion: 95 });
      totalReports += turnRes.expeditionReports.length;
      cur = turnRes.state;
    }
    expect(totalReports).toBeGreaterThanOrEqual(1);
    expect(cur.activeExpeditions).toHaveLength(0);
    expect(cur.expeditionsCompleted).toBeGreaterThanOrEqual(1);
  });

  it('scales concurrent voyage fleets by coastal dock count (2 fleets per dock)', () => {
    const state = createNewGame('PENGEMBARA');
    state.population = 20;
    state.laborMax = 20;
    state.laborAvailable = 20;
    state.resources.panganAwet = 200;
    state.resources.garam = 100;
    state.tiles = applySundalandFlood(state.tiles).tiles;
    state.sundalandFlooded = true;

    expect(getDockCount(state)).toBe(0);
    expect(getMaxConcurrentExpeditions(state)).toBe(0);

    // 1 coastal dock -> 2 concurrent fleets
    const dock1 = getTile(state.tiles, START_CENTER.x, START_CENTER.y + 1)!;
    dock1.biome = 'pesisir';
    dock1.explored = true;
    dock1.building = { type: 'dermaga_barter', level: 1, condition: 100, builtTurn: 1 };
    expect(getDockCount(state)).toBe(1);
    expect(getMaxConcurrentExpeditions(state)).toBe(2);

    let cur = launchExpedition(state, 'suwarnadwipa').state;
    cur = launchExpedition(cur, 'wallacea').state;
    expect(cur.activeExpeditions).toHaveLength(2);
    expect(canLaunchExpedition(cur, 'maluku_purba').ok).toBe(false);

    // 2nd coastal dock -> 4 concurrent fleets (can launch 3rd & 4th, including same route)
    const dock2 = getTile(cur.tiles, START_CENTER.x + 1, START_CENTER.y + 1)!;
    dock2.biome = 'pesisir';
    dock2.explored = true;
    dock2.building = { type: 'dermaga_barter', level: 1, condition: 100, builtTurn: 2 };
    expect(getDockCount(cur)).toBe(2);
    expect(getMaxConcurrentExpeditions(cur)).toBe(4);
    expect(canLaunchExpedition(cur, 'suwarnadwipa').ok).toBe(true);

    cur = launchExpedition(cur, 'suwarnadwipa').state;
    cur = launchExpedition(cur, 'maluku_purba').state;
    expect(cur.activeExpeditions).toHaveLength(4);
    expect(canLaunchExpedition(cur, 'nusa_tenggara').ok).toBe(false);
  });

  it('provides 25 era-filtered events (5 per era), 5 two-stage chains, and zero soft-locks with empty stock', () => {
    expect(TOTAL_ERA_EVENT_COUNT).toBe(25);
    expect(Object.keys(CHAIN_EVENTS)).toHaveLength(5);

    const zeroState = createNewGame('BERTAHAN');
    for (const k of Object.keys(zeroState.resources) as Array<keyof typeof zeroState.resources>) {
      zeroState.resources[k] = 0;
    }

    for (const era of ERAS) {
      const list = ERA_EVENTS[era.id];
      expect(list).toHaveLength(5);
      for (const ev of list) {
        const hasFree = ev.options.some((opt) => canAffordEventOption(zeroState, opt).ok);
        expect(hasFree).toBe(true);
      }

      // Era filtering check on maybeGenerateEvent
      const eraIds = new Set(list.map((e) => e.id));
      const rollState = {
        ...zeroState,
        era: era.id,
        turn: 4,
        weather: 'CERAH_DINGIN' as const,
        pendingEventChain: null,
        seenEventIds: [],
      };
      for (let i = 0; i < 8; i++) {
        const picked = maybeGenerateEvent(rollState);
        expect(picked).not.toBeNull();
        expect(eraIds.has(picked!.id)).toBe(true);
      }
    }

    // Two-stage chained follow-up check
    const chainState = createNewGame('BERTAHAN');
    chainState.turn = 4;
    chainState.resources.panganAwet = 30;
    chainState.activeEvent = ERA_EVENTS.PLEISTOSEN[0]; // pl_pengembara_es
    const afterChoice = resolveHistoricalEvent(chainState, 'terima_warga');
    expect(afterChoice.pendingEventChain).not.toBeNull();
    const triggerTurn = afterChoice.pendingEventChain!.triggerTurn;
    const queuedId = afterChoice.pendingEventChain!.eventId;
    const fired = maybeGenerateEvent({ ...afterChoice, turn: triggerTurn });
    expect(fired?.id).toBe(queuedId);
  });

  it('evaluates all 3 victory paths (MONUMEN, MARITIM, LUMBUNG)', () => {
    // MONUMEN
    const sMon = createNewGame('BERTAHAN');
    getTile(sMon.tiles, START_CENTER.x, START_CENTER.y + 1)!.building = { type: 'pendopo_kedatuan', level: 1, condition: 100, builtTurn: 1 };
    getTile(sMon.tiles, START_CENTER.x + 1, START_CENTER.y)!.building = { type: 'punden_berundak', level: 1, condition: 100, builtTurn: 1 };
    sMon.discoveredSites = ['ceruk_maros', 'bukit_kerang'];
    sMon.unlockedArtifacts = ['nekara_pejeng'];
    expect(evaluateVictory(sMon)).toBe('MONUMEN');

    // MARITIM
    const sMar = createNewGame('BERTAHAN');
    getTile(sMar.tiles, START_CENTER.x, START_CENTER.y + 1)!.building = { type: 'dermaga_barter', level: 1, condition: 100, builtTurn: 1 };
    sMar.tribes = sMar.tribes.map((t) => ({ ...t, reputation: MARITIM_REP_TARGET }));
    sMar.expeditionsCompleted = MARITIM_EXPEDITION_TARGET;
    expect(evaluateVictory(sMar)).toBe('MARITIM');

    // LUMBUNG
    const sLum = createNewGame('BERTAHAN');
    sLum.population = LUMBUNG_POP_TARGET;
    sLum.resources.panganAwet = LUMBUNG_FOOD_TARGET;
    sLum.cohesion = LUMBUNG_COHESION_TARGET;
    sLum.prosperityStreak = LUMBUNG_STREAK_TARGET;
    expect(evaluateVictory(sLum)).toBe('LUMBUNG');
  });

  it('evolves building display names across levels 1-3 and hydrates legacy v1 saves cleanly', () => {
    const lv1 = getBuildingDisplayName('rumah_panggung', 1);
    const lv2 = getBuildingDisplayName('rumah_panggung', 2);
    const lv3 = getBuildingDisplayName('rumah_panggung', 3);
    expect(lv1).not.toBe(lv2);
    expect(lv2).not.toBe(lv3);

    const fresh = createNewGame('BERTAHAN');
    const legacyRaw = JSON.parse(JSON.stringify(fresh)) as Record<string, unknown>;
    delete legacyRaw.victoryType;
    delete legacyRaw.floodCountdown;
    delete legacyRaw.floodStage;
    delete legacyRaw.discoveredSites;
    delete legacyRaw.unlockedArtifacts;
    delete legacyRaw.activeDoctrines;
    delete legacyRaw.activeExpeditions;
    delete legacyRaw.expeditionsCompleted;
    delete legacyRaw.prosperityStreak;
    delete legacyRaw.seenEventIds;
    delete legacyRaw.eventFlags;
    delete legacyRaw.pendingEventChain;
    (legacyRaw.tiles as Array<Record<string, unknown>>).forEach((t) => {
      delete t.site;
      delete t.siteClaimed;
    });

    const hydrated = validateAndHydrateGameState(legacyRaw);
    expect(hydrated).not.toBeNull();
    expect(hydrated!.victoryType).toBeUndefined();
    expect(hydrated!.floodCountdown).toBeNull();
    expect(hydrated!.floodStage).toBe(0);
    expect(hydrated!.discoveredSites).toEqual([]);
    expect(hydrated!.unlockedArtifacts).toEqual([]);
    expect(hydrated!.activeDoctrines).toEqual({});
    expect(hydrated!.activeExpeditions).toEqual([]);
    expect(hydrated!.expeditionsCompleted).toBe(0);
    expect(hydrated!.prosperityStreak).toBe(0);
    expect(hydrated!.seenEventIds).toEqual([]);
    expect(hydrated!.eventFlags).toEqual([]);
    expect(hydrated!.pendingEventChain).toBeNull();
    expect(hydrated!.tiles.every((t) => t.site === null)).toBe(true);
  });
});
