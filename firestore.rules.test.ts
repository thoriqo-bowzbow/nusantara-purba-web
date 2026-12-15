import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesSource = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  entities: Record<string, { required?: string[]; properties: Record<string, { maxLength?: number; pattern?: string }> }>;
  firestore: Record<string, unknown>;
};

interface DirtyDozenCase {
  id: number;
  name: string;
  requiredRuleGate: RegExp;
}

const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read/Write denied by default-deny and isSignedIn()',
    requiredRuleGate: /match \/\{document=\*\*\}[\s\S]*allow read, write: if false;/,
  },
  {
    id: 2,
    name: 'Unverified email writes rejected via request.auth.token.email_verified == true',
    requiredRuleGate: /request\.auth\.token\.email_verified == true/,
  },
  {
    id: 3,
    name: 'Cross-user read blocked via isOwner(userId) and existing().ownerId == request.auth.uid',
    requiredRuleGate: /existing\(\)\.ownerId == request\.auth\.uid/,
  },
  {
    id: 4,
    name: 'Identity spoofing blocked via data.ownerId == request.auth.uid',
    requiredRuleGate: /data\.ownerId == request\.auth\.uid/,
  },
  {
    id: 5,
    name: 'Orphaned subcollection writes blocked via parentUserExists(userId) Master Gate',
    requiredRuleGate: /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/,
  },
  {
    id: 6,
    name: 'Shadow fields blocked via keys().hasOnly() and affectedKeys().hasOnly()',
    requiredRuleGate: /affectedKeys\(\)\.hasOnly\(/,
  },
  {
    id: 7,
    name: 'ID poisoning and invalid slot names blocked via regex and slot allowlist',
    requiredRuleGate: /id in \['slot-1', 'slot-2', 'slot-3'\]/,
  },
  {
    id: 8,
    name: 'Immutable fields (ownerId, slotId, createdAt) preserved on update',
    requiredRuleGate: /incoming\(\)\.createdAt == existing\(\)\.createdAt/,
  },
  {
    id: 9,
    name: 'Client timestamp forgery blocked via == request.time',
    requiredRuleGate: /incoming\(\)\.updatedAt == request\.time/,
  },
  {
    id: 10,
    name: 'Value/type/size poisoning blocked via blueprint maxLength and integer bounds',
    requiredRuleGate: /data\.tribeName\.size\(\) <= 24[\s\S]*data\.population <= 500/,
  },
  {
    id: 11,
    name: 'Array exhaustion blocked via strict tiles.size() == 576 and chronicle.size() <= 60',
    requiredRuleGate: /st\.tiles\.size\(\) == 576[\s\S]*st\.chronicle\.size\(\) <= 60/,
  },
  {
    id: 12,
    name: 'Blanket /users enumeration denied and /saves list evaluates resource.data.ownerId',
    requiredRuleGate: /allow list: if false;[\s\S]*resource\.data\.ownerId == request\.auth\.uid/,
  },
];

describe('Firestore Security Rules & Blueprint Synchronicity (Dirty Dozen Audit)', () => {
  it('enforces rules_version 2 and covers every collection in firebase-blueprint.json', () => {
    expect(rulesSource).toContain("rules_version = '2';");
    expect(Object.keys(blueprint.firestore)).toEqual([
      '/users/{userId}',
      '/users/{userId}/saves/{slotId}',
    ]);
    expect(rulesSource).toContain('match /users/{userId}');
    expect(rulesSource).toContain('match /saves/{slotId}');
  });

  it('synchronizes maxLength constraints from firebase-blueprint.json verbatim', () => {
    const userProps = blueprint.entities.UserProfile.properties;
    const saveProps = blueprint.entities.CloudSave.properties;
    expect(rulesSource).toContain(`data.displayName.size() <= ${userProps.displayName.maxLength}`);
    expect(rulesSource).toContain(`data.tribeName.size() <= ${saveProps.tribeName.maxLength}`);
    expect(rulesSource).toContain(`data.leaderName.size() <= ${saveProps.leaderName.maxLength}`);
  });

  for (const tc of DIRTY_DOZEN_CASES) {
    it(`Dirty Dozen #${tc.id}: ${tc.name}`, () => {
      expect(rulesSource).toMatch(tc.requiredRuleGate);
    });
  }
});
