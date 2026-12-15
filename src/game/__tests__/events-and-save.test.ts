import { describe, expect, it } from 'vitest';
import {
  canAffordEventOption,
  createNewGame,
  getTile,
  resolveHistoricalEvent,
  resolveTurn,
  validateAndHydrateGameState,
} from '../engine';

describe('events affordability & save validation', () => {
  it('blocks unaffordable options, supports legacy cost fallback, and avoids soft-locks', () => {
    const state = createNewGame('BERTAHAN');
    state.resources.panganSegar = 0;
    state.resources.panganAwet = 0;
    state.resources.kayu = 0;
    state.resources.herbal = 0;
    state.activeEvent = {
      id: 'pengembara_datang',
      title: 'Uji Pengembara',
      archaeologyTag: 'Uji',
      description: 'Uji biaya event.',
      severity: 'INFO',
      options: [
        { id: 'terima_warga', label: 'Terima', description: '', effectHint: '', costText: '-8 Pangan', costs: { panganAny: 8 } },
        { id: 'tukar_bekal', label: 'Tukar', description: '', effectHint: '', costText: '-4 Pangan', costs: { panganAny: 4 } },
        { id: 'tolak_halus', label: 'Tolak', description: '', effectHint: '' },
      ],
    };

    expect(canAffordEventOption(state, state.activeEvent.options[0]).ok).toBe(false);
    expect(canAffordEventOption(state, state.activeEvent.options[1]).ok).toBe(false);
    expect(canAffordEventOption(state, state.activeEvent.options[2]).ok).toBe(true);

    const popBefore = state.population;
    const blocked = resolveHistoricalEvent(state, 'terima_warga');
    expect(blocked.activeEvent).not.toBeNull();
    expect(blocked.population).toBe(popBefore);

    const legacyOpt = { id: 'terima_warga', label: 'Terima', description: '', effectHint: '' };
    expect(canAffordEventOption(state, legacyOpt).ok).toBe(false);

    const resolved = resolveHistoricalEvent(state, 'tolak_halus');
    expect(resolved.activeEvent).toBeNull();

    let seen = 0;
    for (let i = 0; i < 200; i++) {
      let probe = createNewGame('BERTAHAN');
      probe.story.pendingCutscene = null;
      probe.story.completedChapters = ['pleistosen_1', 'pleistosen_2', 'pleistosen_3'];
      probe.resources.panganSegar = 0;
      probe.resources.panganAwet = 0;
      probe.resources.kayu = 0;
      probe.resources.batu = 0;
      probe.resources.herbal = 0;
      probe.turn = 4 + (i % 40);
      probe = resolveTurn(probe).state;
      if (probe.activeEvent) {
        seen++;
        expect(probe.activeEvent.options.some((o) => canAffordEventOption(probe, o).ok)).toBe(true);
      }
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('hydrates legacy v1 saves and strips malformed activeEvent and urgentRequest entries', () => {
    const fresh = createNewGame('BERTAHAN');
    const legacy = JSON.parse(JSON.stringify(fresh)) as Record<string, unknown>;
    delete legacy.bartersThisTurn;
    delete legacy.barteredTribeIdsThisTurn;
    delete legacy.giftedTribeIdsThisTurn;

    const tiles = legacy.tiles as Array<Record<string, unknown>>;
    delete tiles[0].explored;
    tiles[0].fertility = 999;

    const camp = tiles.find((t) => Boolean(t.building))!;
    const campBuilding = camp.building as Record<string, unknown>;
    delete campBuilding.level;
    delete campBuilding.condition;
    delete campBuilding.builtTurn;

    legacy.activeEvent = { broken: true };
    const tribes = legacy.tribes as Array<Record<string, unknown>>;
    tribes[0].urgentRequest = { want: 'invalid_key', amount: -5 };

    const hydrated = validateAndHydrateGameState(legacy);
    expect(hydrated).not.toBeNull();
    expect(hydrated?.bartersThisTurn).toBe(0);
    expect(hydrated?.barteredTribeIdsThisTurn).toEqual([]);
    expect(hydrated?.giftedTribeIdsThisTurn).toEqual([]);
    expect(hydrated?.tiles[0].explored).toBe(true);
    expect(hydrated?.activeEvent).toBeNull();
    expect(hydrated?.tribes[0].urgentRequest).toBeNull();

    const hCamp = getTile(hydrated!.tiles, Number(camp.x), Number(camp.y));
    expect(hCamp?.building?.level).toBe(1);
    expect(hCamp?.building?.condition).toBe(100);
  });

  it('round-trips serialized saves through validateAndHydrateGameState and rejects corrupt payloads', () => {
    const state = createNewGame('REALISTIS');
    const cloned = JSON.parse(JSON.stringify(state)) as unknown;
    const hydrated = validateAndHydrateGameState(cloned);
    expect(hydrated).not.toBeNull();
    expect(hydrated?.difficulty).toBe('REALISTIS');
    expect(hydrated?.turn).toBe(state.turn);

    expect(validateAndHydrateGameState(null)).toBeNull();
    expect(validateAndHydrateGameState('not-an-object')).toBeNull();
    expect(validateAndHydrateGameState({ gridSize: 24, tiles: [] })).toBeNull();
    expect(validateAndHydrateGameState({ gridSize: 16, tiles: [] })).toBeNull();
  });
});
