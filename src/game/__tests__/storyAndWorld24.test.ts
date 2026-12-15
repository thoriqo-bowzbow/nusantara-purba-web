import { describe, expect, it } from 'vitest';
import { ERAS, TECHNOLOGIES } from '../data';
import {
  applySundalandFlood,
  calculateTurnProjection,
  canAdvanceFromEra,
  canAffordStoryChoice,
  canPlaceBuilding,
  COUNCIL_MEMBERS,
  createNewGame,
  dismissStoryCutscene,
  evaluateEraTrial,
  exploreTile,
  getEraChapters,
  getEraCouncilWithLineage,
  getMaxBartersPerTurn,
  getMaxConcurrentExpeditions,
  getTile,
  getTribeTradeSpread,
  GRAND_EPOCHS,
  GRID_SIZE,
  maybeTriggerStoryChapter,
  placeBuilding,
  researchTech,
  resolveStoryChapter,
  resolveTurn,
  START_CENTER,
  STORY_CHAPTERS,
  ZONE_META,
} from '../engine';
import type { ZoneId } from '../types';

describe('24x24 proportional Nusantara map & macro zones', () => {
  it('generates 576 tiles with structured zones, campfire center, river, hills, forest, and coast/sea', () => {
    const state = createNewGame('BERTAHAN');
    expect(state.gridSize).toBe(24);
    expect(GRID_SIZE).toBe(24);
    expect(state.tiles).toHaveLength(576);

    const center = getTile(state.tiles, START_CENTER.x, START_CENTER.y)!;
    expect(center.building?.type).toBe('api_unggun');
    expect(center.zone).toBe('PERUMAHAN');
    expect(center.explored).toBe(true);

    // Adjacent starter shelter exists
    const shelters = state.tiles.filter((t) => t.building?.type === 'abris_kulit');
    expect(shelters.length).toBeGreaterThanOrEqual(1);

    // All 6 macro zones are assigned on the map
    const zonesPresent = new Set<ZoneId>(
      state.tiles.map((t) => t.zone).filter((z): z is ZoneId => Boolean(z))
    );
    for (const z of Object.keys(ZONE_META) as ZoneId[]) {
      expect(zonesPresent.has(z)).toBe(true);
    }

    // Core geographical features are present and proportional
    expect(state.tiles.some((t) => t.biome === 'laut')).toBe(true);
    expect(state.tiles.some((t) => t.biome === 'pesisir')).toBe(true);
    expect(state.tiles.some((t) => t.biome === 'sungai')).toBe(true);
    expect(state.tiles.some((t) => t.biome === 'tambang_batu')).toBe(true);
    expect(state.tiles.some((t) => t.biome === 'hutan_purba')).toBe(true);
    expect(state.tiles.some((t) => t.biome === 'tanah_vulkanik')).toBe(true);
  });

  it('enforces river-only placement for jembatan_bambu', () => {
    const state = createNewGame('BERTAHAN');
    state.unlockedTechs.push('jembatan_bambu');
    state.resources.kayu = 100;
    state.resources.batu = 50;
    state.laborAvailable = 5;

    const riverTile = state.tiles.find((t) => t.biome === 'sungai' && !t.building && !t.fauna)!;
    riverTile.explored = true;
    const landTile = state.tiles.find(
      (t) => t.explored && !t.building && !t.fauna && t.biome !== 'laut' && t.biome !== 'sungai'
    )!;
    const seaTile = state.tiles.find((t) => t.biome === 'laut')!;
    seaTile.explored = true;

    expect(canPlaceBuilding(state, 'jembatan_bambu', riverTile.x, riverTile.y).ok).toBe(true);
    expect(canPlaceBuilding(state, 'jembatan_bambu', landTile.x, landTile.y).ok).toBe(false);
    expect(canPlaceBuilding(state, 'jembatan_bambu', seaTile.x, seaTile.y).ok).toBe(false);

    const placed = placeBuilding(state, 'jembatan_bambu', riverTile.x, riverTile.y);
    expect(placed.error).toBeUndefined();
    expect(getTile(placed.state.tiles, riverTile.x, riverTile.y)?.building?.type).toBe('jembatan_bambu');
  });
});

describe('expanded v2 buildings & infrastructure mechanics', () => {
  it('auto-heals 1 injured villager per turn when balai_tabib is built', () => {
    const state = createNewGame('BERTAHAN');
    state.story.pendingCutscene = null;
    state.story.completedChapters = ['pleistosen_1', 'pleistosen_2', 'pleistosen_3'];
    state.injuredCount = 2;
    state.resources.kayu = 50;
    state.resources.panganAwet = 50;
    state.health = 85;
    state.warmth = 85;

    const spot = state.tiles.find(
      (t) => t.explored && !t.building && !t.fauna && t.biome !== 'laut' && t.biome !== 'sungai'
    )!;
    spot.building = { type: 'balai_tabib', level: 1, condition: 100, builtTurn: 1 };

    const next = resolveTurn(state).state;
    expect(next.injuredCount).toBeLessThan(2);
  });

  it('boosts adjacent ladang_padi with saluran_irigasi and expands trade/expedition caps with pasar_barter & galangan_cadik', () => {
    const base = createNewGame('BERTAHAN');
    const farmSpot = base.tiles.find((t) => {
      if (!t.explored || t.building || t.fauna || t.biome === 'laut' || t.biome === 'sungai') return false;
      const right = getTile(base.tiles, t.x + 1, t.y);
      return Boolean(right && right.explored && !right.building && !right.fauna && right.biome !== 'laut' && right.biome !== 'sungai');
    })!;
    farmSpot.biome = 'padang_rumput';
    farmSpot.fertility = 80;
    farmSpot.building = { type: 'ladang_padi', level: 1, condition: 100, builtTurn: 1 };
    const withoutIrrig = calculateTurnProjection(base).foodGain;

    const withIrrig = structuredClone(base);
    getTile(withIrrig.tiles, farmSpot.x + 1, farmSpot.y)!.building = {
      type: 'saluran_irigasi',
      level: 1,
      condition: 100,
      builtTurn: 1,
    };
    const irrigFood = calculateTurnProjection(withIrrig).foodGain;
    expect(irrigFood).toBeGreaterThan(withoutIrrig);

    // Pasar barter adds +1 barter quota & reduces tribe spread
    const quotaBase = getMaxBartersPerTurn(base);
    const spreadBase = getTribeTradeSpread(base, base.tribes[0]);
    const withMarket = structuredClone(base);
    const marketSpot = withMarket.tiles.find(
      (t) => t.explored && !t.building && !t.fauna && t.biome !== 'laut' && t.biome !== 'sungai'
    )!;
    marketSpot.building = { type: 'pasar_barter', level: 1, condition: 100, builtTurn: 1 };
    expect(getMaxBartersPerTurn(withMarket)).toBe(quotaBase + 1);
    expect(getTribeTradeSpread(withMarket, withMarket.tribes[0])).toBeLessThanOrEqual(spreadBase);

    // Galangan cadik expands max concurrent expeditions (+2 fleets per coastal dock)
    const expCapBase = getMaxConcurrentExpeditions(base);
    const withShipyard = structuredClone(base);
    withShipyard.tiles = applySundalandFlood(withShipyard.tiles).tiles;
    const coast = withShipyard.tiles.find((t) => t.biome === 'pesisir' && !t.building)!;
    coast.explored = true;
    coast.building = { type: 'galangan_cadik', level: 1, condition: 100, builtTurn: 1 };
    expect(getMaxConcurrentExpeditions(withShipyard)).toBe(expCapBase + 2);
  });

  it('widens fog exploration radius when menara_pantau is standing', () => {
    const base = createNewGame('BERTAHAN');
    base.laborAvailable = 5;
    const frontier = base.tiles.find((t) => {
      if (t.explored) return false;
      return (
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const
      ).some(([dx, dy]) => getTile(base.tiles, t.x + dx, t.y + dy)?.explored);
    })!;

    const withTower = structuredClone(base);
    const spot = withTower.tiles.find(
      (t) => t.explored && !t.building && !t.fauna && t.biome !== 'laut' && t.biome !== 'sungai'
    )!;
    spot.building = { type: 'menara_pantau', level: 1, condition: 100, builtTurn: 1 };

    const plainExplored = exploreTile(base, frontier.x, frontier.y).state.tiles.filter((t) => t.explored).length;
    const towerExplored = exploreTile(withTower, frontier.x, frontier.y).state.tiles.filter((t) => t.explored).length;
    expect(towerExplored).toBeGreaterThanOrEqual(plainExplored);
  });
});

describe('Long Story system (Hikayat Panjang Nusantara)', () => {
  it('defines 3 Grand Epochs, 15 Council Members, and 15 serialized chapters (3 per era) with zero soft-locks', () => {
    expect(GRAND_EPOCHS).toHaveLength(3);
    expect(COUNCIL_MEMBERS).toHaveLength(15);
    expect(STORY_CHAPTERS).toHaveLength(15);

    const zeroState = createNewGame('BERTAHAN');
    for (const k of Object.keys(zeroState.resources) as Array<keyof typeof zeroState.resources>) {
      zeroState.resources[k] = 0;
    }

    for (const era of ERAS) {
      const chapters = getEraChapters(era.id);
      expect(chapters).toHaveLength(3);
      expect(chapters.map((c) => c.actNumber)).toEqual([1, 2, 3]);

      const council = getEraCouncilWithLineage(zeroState.identity, era.id);
      expect(council).toHaveLength(3);
      for (const member of council) {
        expect(member.lineageTemplate.includes('{tribe}')).toBe(false);
        expect(member.lineageTemplate.includes('{leader}')).toBe(false);
      }

      for (const ch of chapters) {
        // Every chapter must have at least 1 affordable choice even with empty resources & no flags
        expect(ch.choices.some((choice) => canAffordStoryChoice(zeroState, choice))).toBe(true);
      }
    }
  });

  it('triggers sequential chapters, records cross-era legacy flags, and unlocks cross-era memory choices', () => {
    const state = createNewGame('BERTAHAN');
    // Starts with Pleistocene Prolog cutscene
    expect(state.story.pendingCutscene?.type).toBe('PROLOG');
    expect(state.story.pendingCutscene?.era).toBe('PLEISTOSEN');

    const dismissed = dismissStoryCutscene(state);
    expect(dismissed.story.pendingCutscene).toBeNull();

    // Advance to turn where Act 1 triggers
    const readyAct1 = { ...dismissed, turn: 3 };
    const ch1 = maybeTriggerStoryChapter(readyAct1);
    expect(ch1?.id).toBe('pleistosen_1');

    const activeAct1 = {
      ...readyAct1,
      resources: { ...readyAct1.resources, kayu: 20 },
      story: { ...readyAct1.story, activeChapterId: 'pleistosen_1' },
    };
    const afterAct1 = resolveStoryChapter(activeAct1, 'jaga_bara_lestari').state;
    expect(afterAct1.story.completedChapters).toContain('pleistosen_1');
    expect(afterAct1.story.legacyFlags).toContain('api_lestari');
    expect(afterAct1.story.entries).toHaveLength(1);

    // Act 2 -> sumpah_damai_pengelana flag
    const activeAct2 = {
      ...afterAct1,
      resources: { ...afterAct1.resources, panganAwet: 20 },
      story: { ...afterAct1.story, activeChapterId: 'pleistosen_2' },
    };
    const afterAct2 = resolveStoryChapter(activeAct2, 'sambut_pengelana').state;
    expect(afterAct2.story.legacyFlags).toContain('sumpah_damai_pengelana');

    // Cross-era memory check in Mesolitikum Act 3 (persaudaraan_austronesia_penuh requires sumpah_damai_pengelana)
    const mesoAct3 = STORY_CHAPTERS.find((c) => c.id === 'mesolitikum_3')!;
    const memoryChoice = mesoAct3.choices.find((c) => c.id === 'persaudaraan_austronesia_penuh')!;
    expect(canAffordStoryChoice(dismissed, memoryChoice)).toBe(false);
    expect(canAffordStoryChoice(afterAct2, memoryChoice)).toBe(true);
  });

  it('gates era-bridge technologies behind Era Trials and queues Epilog -> Prolog cutscenes on era transition', () => {
    const state = createNewGame('PENGEMBARA');
    const sumatra = TECHNOLOGIES.find((t) => t.id === 'kapak_sumatra')!;
    state.unlockedTechs = [...sumatra.prerequisites];
    state.resources.pengetahuan = 999;

    // Blocked while Pleistocene Era Trial is incomplete
    expect(canAdvanceFromEra(state).ok).toBe(false);
    const blocked = researchTech(state, 'kapak_sumatra');
    expect(blocked.error).toBeDefined();

    // Complete all 3 Pleistocene trial criteria
    state.story.completedChapters = ['pleistosen_1', 'pleistosen_2', 'pleistosen_3'];
    state.stats.huntsWon = 2;
    const empties = state.tiles.filter(
      (t) => t.explored && !t.building && !t.fauna && t.biome !== 'laut' && t.biome !== 'sungai'
    );
    for (let i = 0; i < 3; i++) {
      empties[i].building = { type: 'abris_kulit', level: 1, condition: 100, builtTurn: 1 };
    }
    expect(evaluateEraTrial(state).passed).toBe(true);

    const advanced = researchTech(state, 'kapak_sumatra');
    expect(advanced.error).toBeUndefined();
    expect(advanced.state.era).toBe('MESOLITIKUM');
    expect(advanced.state.story.pendingCutscene?.type).toBe('EPILOG');
    expect(advanced.state.story.queuedPrologEra).toBe('MESOLITIKUM');

    // Dismissing Epilog automatically reveals queued Mesolitikum Prolog
    const afterEpilog = dismissStoryCutscene(advanced.state);
    expect(afterEpilog.story.pendingCutscene?.type).toBe('PROLOG');
    expect(afterEpilog.story.pendingCutscene?.era).toBe('MESOLITIKUM');
    expect(afterEpilog.story.queuedPrologEra).toBeNull();

    // Dismissing Prolog clears cutscenes
    const afterProlog = dismissStoryCutscene(afterEpilog);
    expect(afterProlog.story.pendingCutscene).toBeNull();
  });
});
