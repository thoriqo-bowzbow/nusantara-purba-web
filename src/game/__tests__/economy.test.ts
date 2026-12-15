import { describe, expect, it } from 'vitest';
import { BUILDINGS, CLAN_PRESETS, ERAS, FAUNA_DATA, TECHNOLOGIES } from '../data';
import {
  BASE_STORAGE_CAPACITY,
  calculateTurnProjection,
  canExploreTile,
  canPlaceBuilding,
  canUpgradeBuilding,
  createNewGame,
  demolishBuilding,
  exploreTile,
  gatherFromTile,
  getBuildingRepairCost,
  getBuildingUpgradeCost,
  getStorageCapacity,
  getTile,
  placeBuilding,
  repairBuilding,
  resolveTurn,
  START_CENTER,
  upgradeBuilding,
} from '../engine';

describe('catalog & economy simulation', () => {
  it('exposes complete catalog entries including kemah_penebang and v2 expansions', () => {
    expect(BUILDINGS).toHaveLength(24);
    expect(TECHNOLOGIES).toHaveLength(28);
    expect(ERAS).toHaveLength(5);
    expect(Object.keys(FAUNA_DATA)).toHaveLength(5);
    expect(CLAN_PRESETS.map((c) => c.id)).toEqual(['sangiran', 'maros', 'bengawan', 'sampung']);

    const camp = BUILDINGS.find((b) => b.type === 'kemah_penebang');
    expect(camp).toBeDefined();
    expect(camp?.requiredTech).toBe('kapak_perimbas');
    expect(camp?.allowedBiomes).toEqual(['hutan_purba']);
    expect(camp?.production.kayu).toBe(5);
    expect(camp?.production.herbal).toBe(1);
    expect((camp?.storageBonus ?? 0) > 0).toBe(true);
  });

  it('stalls wood-fueled buildings at zero wood and applies kemah_penebang production', () => {
    const state = createNewGame('BERTAHAN');
    state.resources.kayu = 20;
    const fueled = calculateTurnProjection(state);

    state.resources.kayu = 0;
    const dry = calculateTurnProjection(state);
    expect(dry.inactiveWoodBuildings).toBeGreaterThanOrEqual(1);
    expect(dry.warmthProvided).toBeLessThan(fueled.warmthProvided);

    state.unlockedTechs.push('kapak_perimbas');
    state.resources.kayu = 20;
    state.resources.batu = 20;
    state.resources.herbal = 0;
    state.laborAvailable = 4;
    const forest = state.tiles.find(
      (t) => t.explored && !t.building && !t.fauna && t.biome === 'hutan_purba'
    );
    expect(forest).toBeDefined();

    const placed = placeBuilding(state, 'kemah_penebang', forest!.x, forest!.y);
    expect(placed.error).toBeUndefined();

    const kayuAfterPlace = placed.state.resources.kayu;
    const proj = calculateTurnProjection(placed.state);
    expect(proj.woodNet).toBeGreaterThan(0);
    expect(proj.herbalNet).toBeGreaterThanOrEqual(1);

    const next = resolveTurn(placed.state).state;
    expect(next.resources.kayu).toBe(kayuAfterPlace + proj.woodNet);
    expect(next.resources.herbal).toBeGreaterThanOrEqual(1);
  });

  it('scales building output from Lv.1 to Lv.3 and increases demolish refund', () => {
    const state = createNewGame('BERTAHAN');
    state.resources.kayu = 200;
    state.resources.batu = 200;
    state.resources.kulitKain = 200;
    state.laborAvailable = 10;

    const target =
      state.tiles.find((t) => t.building && t.building.type !== 'api_unggun') ??
      getTile(state.tiles, START_CENTER.x, START_CENTER.y)!;
    const baseProj = calculateTurnProjection(state);

    expect(getBuildingUpgradeCost(target.building!.type, 1)).not.toBeNull();
    expect(canUpgradeBuilding(state, target.x, target.y).ok).toBe(true);

    const lv2 = upgradeBuilding(state, target.x, target.y);
    expect(lv2.error).toBeUndefined();
    expect(getTile(lv2.state.tiles, target.x, target.y)?.building?.level).toBe(2);

    const lv3 = upgradeBuilding(lv2.state, target.x, target.y);
    expect(lv3.error).toBeUndefined();
    expect(getTile(lv3.state.tiles, target.x, target.y)?.building?.level).toBe(3);
    expect(getBuildingUpgradeCost(target.building!.type, 3)).toBeNull();
    expect(canUpgradeBuilding(lv3.state, target.x, target.y).ok).toBe(false);

    const upgradedProj = calculateTurnProjection(lv3.state);
    expect(
      upgradedProj.warmthProvided > baseProj.warmthProvided ||
        upgradedProj.housingCapacity > baseProj.housingCapacity
    ).toBe(true);

    const refundLv1 = demolishBuilding(state, target.x, target.y).state.resources.kayu - state.resources.kayu;
    const refundLv3 = demolishBuilding(lv3.state, target.x, target.y).state.resources.kayu - lv3.state.resources.kayu;
    expect(refundLv3).toBeGreaterThan(refundLv1);
  });

  it('degrades fragile buildings faster during BADAI_PETIR and allows repair', () => {
    const state = createNewGame('BERTAHAN');
    state.resources.kayu = 60;
    state.resources.batu = 60;
    state.weather = 'BADAI_PETIR';
    state.weatherForecast = 'BADAI_PETIR';

    const empties = state.tiles.filter(
      (t) => t.explored && !t.building && !t.fauna && t.biome !== 'laut' && t.biome !== 'sungai'
    );
    const tAbris = empties[0];
    const tStilt = empties[1];
    tAbris.building = { type: 'abris_kulit', level: 1, condition: 100, builtTurn: 1 };
    tStilt.building = { type: 'rumah_panggung', level: 1, condition: 100, builtTurn: 1 };

    const afterStorm = resolveTurn(state).state;
    const condAbris = getTile(afterStorm.tiles, tAbris.x, tAbris.y)!.building!.condition;
    const condStilt = getTile(afterStorm.tiles, tStilt.x, tStilt.y)!.building!.condition;
    expect(condAbris).toBeLessThan(100);
    expect(condStilt).toBeGreaterThan(condAbris);

    expect(getBuildingRepairCost('abris_kulit', condAbris)).not.toBeNull();
    afterStorm.laborAvailable = 5;
    const repaired = repairBuilding(afterStorm, tAbris.x, tAbris.y);
    expect(repaired.error).toBeUndefined();
    expect(getTile(repaired.state.tiles, tAbris.x, tAbris.y)?.building?.condition).toBe(100);
  });

  it('clamps new resource gains to storage capacity without erasing existing overflow', () => {
    const state = createNewGame('BERTAHAN');
    const baseCap = getStorageCapacity(state.tiles);
    expect(baseCap).toBeGreaterThanOrEqual(BASE_STORAGE_CAPACITY);

    const spot = state.tiles.find(
      (t) => t.explored && !t.building && !t.fauna && t.biome !== 'laut' && t.biome !== 'sungai'
    )!;
    spot.building = { type: 'lumbung_pangan', level: 1, condition: 100, builtTurn: 1 };
    const expandedCap = getStorageCapacity(state.tiles);
    expect(expandedCap).toBe(baseCap + 40);

    state.resources.batu = 500;
    state.resources.kayu = expandedCap - 1;
    const forest = state.tiles.find(
      (t) => t.explored && !t.building && !t.fauna && t.biome === 'hutan_purba'
    )!;
    const gathered = gatherFromTile(state, forest.x, forest.y);
    expect(gathered.error).toBeUndefined();
    expect(gathered.state.resources.kayu).toBe(expandedCap);
    expect(gathered.state.resources.batu).toBe(500);
  });

  it('scales ladang_padi output by fertility and depletes un-irrigated huma plots', () => {
    const low = createNewGame('BERTAHAN');
    const high = createNewGame('BERTAHAN');
    const idx = low.tiles.findIndex((t) => {
      if (!t.explored || t.building || t.fauna) return false;
      if (t.biome !== 'padang_rumput' && t.biome !== 'hutan_purba') return false;
      return !(
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const
      ).some(([dx, dy]) => getTile(low.tiles, t.x + dx, t.y + dy)?.biome === 'sungai');
    });
    expect(idx).toBeGreaterThanOrEqual(0);

    low.tiles[idx].biome = 'padang_rumput';
    low.tiles[idx].fertility = 30;
    low.tiles[idx].building = { type: 'ladang_padi', level: 1, condition: 100, builtTurn: 1 };

    high.tiles[idx].biome = 'padang_rumput';
    high.tiles[idx].fertility = 95;
    high.tiles[idx].building = { type: 'ladang_padi', level: 1, condition: 100, builtTurn: 1 };

    expect(calculateTurnProjection(high).foodGain).toBeGreaterThan(
      calculateTurnProjection(low).foodGain
    );

    high.weather = 'CERAH_TROPIS';
    high.resources.kayu = 30;
    const next = resolveTurn(high).state;
    expect(next.tiles[idx].fertility).toBe(90);
  });

  it('restricts kapak_perimbas gather bonus away from river fishing', () => {
    const base = createNewGame('BERTAHAN');
    base.unlockedTechs = [];
    const withAxe = structuredClone(base);
    withAxe.unlockedTechs = ['kapak_perimbas'];

    const river = base.tiles.find(
      (t) => t.explored && !t.building && !t.fauna && t.biome === 'sungai'
    );
    if (river) {
      const baseGain = gatherFromTile(base, river.x, river.y).state.resources.panganSegar - base.resources.panganSegar;
      const axeGain = gatherFromTile(withAxe, river.x, river.y).state.resources.panganSegar - withAxe.resources.panganSegar;
      expect(axeGain).toBe(baseGain);
    }
  });

  it('enforces adjacent frontier scouting rules and blocks building in fog', () => {
    const state = createNewGame('BERTAHAN');
    state.resources.kayu = 50;
    expect(canExploreTile(state, 0, 0).ok).toBe(false);
    expect(canPlaceBuilding(state, 'api_unggun', 0, 0).ok).toBe(false);

    const frontier = state.tiles.find((t) => !t.explored && canExploreTile(state, t.x, t.y).ok);
    expect(frontier).toBeDefined();

    const exploredBefore = state.tiles.filter((t) => t.explored).length;
    const ilmuBefore = state.resources.pengetahuan;
    const laborBefore = state.laborAvailable;

    const res = exploreTile(state, frontier!.x, frontier!.y);
    expect(res.error).toBeUndefined();
    expect(res.state.tiles.filter((t) => t.explored).length).toBeGreaterThan(exploredBefore);
    expect(res.state.resources.pengetahuan).toBeGreaterThanOrEqual(ilmuBefore + 2);
    expect(res.state.laborAvailable).toBe(laborBefore - 1);
  });
});
