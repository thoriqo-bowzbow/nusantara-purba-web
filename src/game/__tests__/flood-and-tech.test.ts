import { describe, expect, it } from 'vitest';
import { TECHNOLOGIES } from '../data';
import {
  applySundalandFlood,
  applySundalandFloodWave,
  createNewGame,
  FLOOD_COUNTDOWN_TURNS,
  getTile,
  researchTech,
  resolveTurn,
} from '../engine';

describe('world fog, Sundaland flood & tech progression', () => {
  it('reveals center and starter fauna while keeping distant corners unexplored', () => {
    const state = createNewGame('BERTAHAN');
    expect(getTile(state.tiles, 7, 7)?.explored).toBe(true);
    expect(getTile(state.tiles, 0, 0)?.explored).toBe(false);

    const visibleFauna = state.tiles.filter((t) => t.explored && t.fauna);
    expect(visibleFauna.length).toBeGreaterThanOrEqual(2);
    expect(visibleFauna.some((t) => t.fauna?.type === 'rusa')).toBe(true);
  });

  it('submerges floodRisk tiles into laut and counts destroyed buildings', () => {
    const state = createNewGame('BERTAHAN');
    const risky = state.tiles.find((t) => t.floodRisk && t.biome !== 'laut');
    const safe = getTile(state.tiles, 7, 7)!;
    safe.floodRisk = false;
    if (risky) {
      risky.building = { type: 'abris_kulit', level: 1, condition: 100, builtTurn: 1 };
    }

    const result = applySundalandFlood(state.tiles);
    if (risky) {
      expect(getTile(result.tiles, risky.x, risky.y)?.biome).toBe('laut');
      expect(getTile(result.tiles, risky.x, risky.y)?.building).toBeNull();
      expect(result.floodedBuildings).toBeGreaterThanOrEqual(1);
    }
    expect(getTile(result.tiles, 7, 7)?.biome).not.toBe('laut');
  });

  it('starts a 5-season phased flood countdown when advancing era with kapak_sumatra and completes across 3 waves', () => {
    const state = createNewGame('PENGEMBARA');
    state.resources.panganAwet = 200;
    state.resources.kayu = 200;
    const sumatra = TECHNOLOGIES.find((t) => t.id === 'kapak_sumatra')!;
    state.unlockedTechs = [...sumatra.prerequisites];
    state.resources.pengetahuan = 999;

    const res = researchTech(state, 'kapak_sumatra');
    expect(res.error).toBeUndefined();
    expect(res.state.era).toBe('MESOLITIKUM');
    expect(res.state.floodCountdown).toBe(FLOOD_COUNTDOWN_TURNS);
    expect(res.state.floodStage).toBe(0);
    expect(res.state.sundalandFlooded).toBe(false);
    expect(res.state.activeEvent?.id).toBe('peringatan_banjir_sundaland');

    // Step through 5 turns and observe waves 1 -> 2 -> 3
    let cur = { ...res.state, activeEvent: null };
    const stagesSeen: number[] = [];
    for (let i = 0; i < FLOOD_COUNTDOWN_TURNS; i++) {
      cur = { ...resolveTurn(cur).state, activeEvent: null, health: 90, cohesion: 90 };
      stagesSeen.push(cur.floodStage);
    }
    expect(stagesSeen[1]).toBe(1); // remaining 3
    expect(stagesSeen[3]).toBe(2); // remaining 1
    expect(stagesSeen[4]).toBe(3); // remaining 0
    expect(cur.floodCountdown).toBe(0);
    expect(cur.sundalandFlooded).toBe(true);
    expect(cur.tiles.some((t) => t.floodRisk && t.biome !== 'laut')).toBe(false);
  });

  it('applies progressive waves deterministically via applySundalandFloodWave', () => {
    const state = createNewGame('BERTAHAN');
    const w1 = applySundalandFloodWave(state.tiles, 1);
    const w2 = applySundalandFloodWave(w1.tiles, 2);
    const w3 = applySundalandFloodWave(w2.tiles, 3);
    const sea1 = w1.tiles.filter((t) => t.biome === 'laut').length;
    const sea2 = w2.tiles.filter((t) => t.biome === 'laut').length;
    const sea3 = w3.tiles.filter((t) => t.biome === 'laut').length;
    expect(sea2).toBeGreaterThanOrEqual(sea1);
    expect(sea3).toBeGreaterThanOrEqual(sea2);
    expect(w3.tiles.some((t) => t.floodRisk && t.biome !== 'laut')).toBe(false);
  });

  it('does not immediately double-award reputation when unlocking aksara_yupa', () => {
    const state = createNewGame('BERTAHAN');
    const yupa = TECHNOLOGIES.find((t) => t.id === 'aksara_yupa')!;
    state.unlockedTechs = [...yupa.prerequisites];
    state.resources.pengetahuan = 999;

    const repsBefore = state.tribes.map((t) => t.reputation);
    const res = researchTech(state, 'aksara_yupa');
    expect(res.error).toBeUndefined();
    expect(res.state.tribes.map((t) => t.reputation)).toEqual(repsBefore);
  });
});
