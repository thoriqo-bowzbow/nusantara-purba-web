import { describe, expect, it } from 'vitest';
import {
  buildCloudSaveWritePayload,
  buildUserProfileCreatePayload,
  buildUserProfileUpdatePayload,
  CLOUD_SAVE_SCHEMA_VERSION,
  computeCloudSaveSignature,
  parseCloudSaveDoc,
  stripUndefinedDeep,
} from '../cloudSavePayload';
import { createNewGame, resolveTurn } from '../engine';

describe('Cloud Save Payload & Blueprint Compliance', () => {
  it('builds a strict create payload with native Map/List state and no undefined fields', () => {
    const state = createNewGame('BERTAHAN');
    const token = { __serverTimestamp: true };
    const payload = buildCloudSaveWritePayload('user_abc123', 'slot-1', state, 'create', token);

    expect(Object.keys(payload).sort()).toEqual([
      'clanId',
      'createdAt',
      'difficulty',
      'era',
      'leaderName',
      'ownerId',
      'phase',
      'population',
      'schemaVersion',
      'slotId',
      'state',
      'tribeName',
      'turn',
      'updatedAt',
      'yearNumeric',
    ]);
    expect(payload.ownerId).toBe('user_abc123');
    expect(payload.slotId).toBe('slot-1');
    expect(payload.schemaVersion).toBe(CLOUD_SAVE_SCHEMA_VERSION);
    expect(payload.createdAt).toBe(token);
    expect(payload.updatedAt).toBe(token);
    expect(typeof payload.state).toBe('object');
    expect(Array.isArray((payload.state as { tiles: unknown[] }).tiles)).toBe(true);
    expect((payload.state as { tiles: unknown[] }).tiles).toHaveLength(256);

    // Ensure no undefined values remain anywhere in the nested map
    const checkNoUndefined = (val: unknown): void => {
      expect(val).not.toBeUndefined();
      if (Array.isArray(val)) {
        val.forEach(checkNoUndefined);
      } else if (val && typeof val === 'object') {
        Object.values(val as Record<string, unknown>).forEach(checkNoUndefined);
      }
    };
    checkNoUndefined(payload.state);
  });

  it('builds an update payload containing only the 12 mutable keys allowed by firestore.rules', () => {
    const state = createNewGame('REALISTIS');
    const token = { __serverTimestamp: true };
    const payload = buildCloudSaveWritePayload('user_xyz', 'slot-2', state, 'update', token);

    expect(Object.keys(payload).sort()).toEqual([
      'clanId',
      'difficulty',
      'era',
      'leaderName',
      'phase',
      'population',
      'schemaVersion',
      'state',
      'tribeName',
      'turn',
      'updatedAt',
      'yearNumeric',
    ]);
    expect('ownerId' in payload).toBe(false);
    expect('slotId' in payload).toBe(false);
    expect('createdAt' in payload).toBe(false);
  });

  it('rejects invalid owner IDs and enforces UserProfile blueprint bounds', () => {
    const token = { __serverTimestamp: true };
    expect(() =>
      buildUserProfileCreatePayload('bad uid/with/slash', 'Pemain', null, token)
    ).toThrow();

    const created = buildUserProfileCreatePayload(
      'valid_uid-01',
      'A'.repeat(120),
      'http://insecure.example.com/pic.png',
      token
    );
    expect((created.displayName as string).length).toBe(80);
    expect(created.photoUrl).toBeNull();

    const updated = buildUserProfileUpdatePayload('', 'https://example.com/avatar.png', token);
    expect(updated.displayName).toBe('Tetua Nusantara');
    expect(updated.photoUrl).toBe('https://example.com/avatar.png');
  });

  it('round-trips a GameState through Firestore payload and parseCloudSaveDoc cleanly', () => {
    const initial = createNewGame('PENGEMBARA');
    const afterTurn = resolveTurn(initial).state;
    const payload = buildCloudSaveWritePayload('uid_99', 'slot-3', afterTurn, 'create', 1700000000000);
    const parsed = parseCloudSaveDoc('slot-3', payload);

    expect(parsed).not.toBeNull();
    expect(parsed?.slotId).toBe('slot-3');
    expect(parsed?.turn).toBe(afterTurn.turn);
    expect(parsed?.state.tiles).toHaveLength(256);
    expect(parsed?.state.resources.panganSegar).toBe(afterTurn.resources.panganSegar);
    expect(computeCloudSaveSignature(parsed!.state)).toBe(computeCloudSaveSignature(afterTurn));
    expect(computeCloudSaveSignature(initial)).not.toBe(computeCloudSaveSignature(afterTurn));
  });

  it('strips undefined properties and non-finite numbers recursively', () => {
    const cleaned = stripUndefinedDeep({
      a: 1,
      b: undefined,
      c: Number.NaN,
      nested: { keep: 'ok', drop: undefined, arr: [1, undefined, Infinity] },
    }) as Record<string, unknown>;

    expect('b' in cleaned).toBe(false);
    expect(cleaned.c).toBe(0);
    expect(cleaned.nested).toEqual({ keep: 'ok', arr: [1, null, 0] });
  });
});
