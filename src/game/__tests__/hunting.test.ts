import { describe, expect, it } from 'vitest';
import {
  calculateHuntOdds,
  calculateTurnProjection,
  computePredatorThreat,
  createNewGame,
  getTile,
  resolveTurn,
  START_CENTER,
} from '../engine';

describe('hunting alertness & predator pressure', () => {
  it('penalizes hunt odds for alert herds and decays alertness each season', () => {
    const state = createNewGame('BERTAHAN');
    const calm = calculateHuntOdds(state, 'rusa', 2, 'KEPUNG', 10);
    const alert = calculateHuntOdds(state, 'rusa', 2, 'KEPUNG', 80);

    expect(alert.successChance).toBeLessThan(calm.successChance);
    expect(alert.injuryRisk).toBeGreaterThanOrEqual(calm.injuryRisk);
    expect(alert.alertPenalty).toBeGreaterThan(calm.alertPenalty);

    for (const tile of state.tiles) tile.fauna = null;
    getTile(state.tiles, 6, 6)!.fauna = { id: 'deer_1', type: 'rusa', count: 3, alertness: 40 };

    const next = resolveTurn(state).state;
    const afterDeer = next.tiles.find((t) => t.fauna?.id === 'deer_1');
    expect(afterDeer?.fauna?.alertness).toBe(28);
  });

  it('raids undefended settlements and repels harimau when defense meets threat', () => {
    const state = createNewGame('BERTAHAN');
    for (const tile of state.tiles) tile.fauna = null;

    const adj = state.tiles.find(
      (t) =>
        Math.abs(t.x - START_CENTER.x) + Math.abs(t.y - START_CENTER.y) === 1 &&
        t.biome !== 'laut' &&
        t.biome !== 'sungai'
    );
    expect(adj).toBeDefined();
    adj!.fauna = { id: 'test_tiger', type: 'harimau', count: 1, alertness: 10 };
    state.weather = 'CERAH_DINGIN';
    state.resources.panganSegar = 30;
    state.resources.kayu = 30;

    expect(computePredatorThreat(state)).toBeGreaterThan(0);

    const undefendedNext = resolveTurn(structuredClone(state)).state;
    expect(
      undefendedNext.chronicle.some((c) => /harimau|menyerbu|menerkam/i.test(c.text))
    ).toBe(true);

    const defended = structuredClone(state);
    const spot = defended.tiles.find(
      (t) => t.explored && !t.building && !t.fauna && t.biome !== 'laut' && t.biome !== 'sungai'
    )!;
    spot.building = { type: 'benteng_kayu', level: 3, condition: 100, builtTurn: 1 };

    const proj = calculateTurnProjection(defended);
    expect(proj.totalDefense).toBeGreaterThanOrEqual(proj.predatorThreat);

    const defendedNext = resolveTurn(defended).state;
    expect(
      defendedNext.chronicle.some((c) => /halau|usir|dipukul mundur|terhalau/i.test(c.text))
    ).toBe(true);
  });
});
