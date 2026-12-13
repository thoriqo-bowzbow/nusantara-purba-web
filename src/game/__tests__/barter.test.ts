import { describe, expect, it } from 'vitest';
import {
  BARTER_LABOR_COST,
  createNewGame,
  estimateGiftRepBoost,
  evaluateBarterDeal,
  executeBarterDeal,
  getGiftAmount,
  getTribeTradeSpread,
  MAX_BARTERS_PER_TURN,
  MIN_BARTER_VALUE_FOR_BONUS,
  sendDiplomacyGift,
} from '../engine';

describe('barter balance & diplomacy gifts', () => {
  it('enforces >= 1.05 spread, blocks duplicates & round-trips, consumes labor, and caps bonuses', () => {
    const state = createNewGame('BERTAHAN');
    state.unlockedTechs.push('rakit_bambu');
    state.tribes[0].reputation = 100;

    const coast = state.tiles.find(
      (t) => t.explored && !t.building && (t.biome === 'pesisir' || t.biome === 'sungai')
    );
    if (coast) {
      coast.building = { type: 'dermaga_barter', level: 1, condition: 100, builtTurn: 1 };
    }

    expect(getTribeTradeSpread(state, state.tribes[0])).toBeGreaterThanOrEqual(1.05);

    state.resources.kayu = 50;
    state.resources.batu = 50;
    state.tribes[0].inventory.kayu = 50;
    state.tribes[0].inventory.batu = 50;

    const duplicate = evaluateBarterDeal(state, state.tribes[0], { kayu: 5 }, { kayu: 2 });
    expect(duplicate.verdict).toBe('DUPLIKAT');
    expect(duplicate.accepted).toBe(false);

    const small = evaluateBarterDeal(state, state.tribes[0], { kayu: 3 }, { batu: 1 });
    if (small.offerValue < MIN_BARTER_VALUE_FOR_BONUS && small.accepted) {
      expect(small.knowledgeGain).toBe(0);
    }

    state.laborAvailable = 5;
    const startIlmu = state.resources.pengetahuan;
    const first = executeBarterDeal(state, state.tribes[0].id, { kayu: 15 }, { batu: 5 });
    expect(first.error).toBeUndefined();
    expect(first.state.laborAvailable).toBe(5 - BARTER_LABOR_COST);
    expect(first.state.bartersThisTurn).toBe(1);
    expect(first.state.resources.pengetahuan).toBe(startIlmu + 2);

    const second = executeBarterDeal(first.state, state.tribes[0].id, { kayu: 15 }, { batu: 5 });
    expect(second.error).toBeUndefined();
    expect(second.state.bartersThisTurn).toBe(MAX_BARTERS_PER_TURN);
    expect(second.state.resources.pengetahuan).toBe(startIlmu + 2);

    const third = executeBarterDeal(second.state, state.tribes[1].id, { kayu: 15 }, { batu: 1 });
    expect(third.error).toBeDefined();

    const tribe = state.tribes[0];
    tribe.scarcityMultipliers.kayu = 1.0;
    tribe.scarcityMultipliers.batu = 1.0;
    expect(evaluateBarterDeal(state, tribe, { kayu: 10 }, { batu: 10 }).accepted).toBe(false);
  });

  it('uses selected gift quantity and limits gifts to once per tribe per season', () => {
    const state = createNewGame('BERTAHAN');
    expect(getGiftAmount('gading')).toBe(2);
    expect(getGiftAmount('bijihLogam')).toBe(2);
    expect(getGiftAmount('herbal')).toBe(5);

    state.resources.gading = 6;
    const boost = estimateGiftRepBoost(state, state.tribes[0], 'gading');
    expect(boost).toBeGreaterThanOrEqual(6);
    expect(boost).toBeLessThanOrEqual(20);

    const startRep = state.tribes[0].reputation;
    const sent = sendDiplomacyGift(state, state.tribes[0].id, 'gading');
    expect(sent.error).toBeUndefined();
    expect(sent.state.resources.gading).toBe(4);
    expect(sent.state.tribes[0].reputation).toBe(Math.min(100, startRep + boost));

    const repeat = sendDiplomacyGift(sent.state, state.tribes[0].id, 'gading');
    expect(repeat.error).toBeDefined();
  });
});
