// Firebase Auth & Firestore persistent Cloud Save service for Nusantara Purba.

import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  buildCloudSaveWritePayload,
  buildUserProfileCreatePayload,
  buildUserProfileUpdatePayload,
  CLOUD_SAVE_SLOTS,
  type CloudSaveRecord,
  type CloudSaveSlotId,
  parseCloudSaveDoc,
  sanitizeDisplayName,
  sanitizePhotoUrl,
} from './cloudSavePayload';
import type { GameState } from './types';

export { CLOUD_SAVE_SLOTS, computeCloudSaveSignature, isValidCloudSlotId } from './cloudSavePayload';
export type { CloudSaveRecord, CloudSaveSlotId } from './cloudSavePayload';

const ACTIVE_SLOT_STORAGE_KEY = 'nusantara_purba_active_cloud_slot_v1';

export function loadActiveCloudSlot(): CloudSaveSlotId {
  try {
    const raw = localStorage.getItem(ACTIVE_SLOT_STORAGE_KEY);
    if (raw === 'slot-1' || raw === 'slot-2' || raw === 'slot-3') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'slot-1';
}

export function saveActiveCloudSlot(slotId: CloudSaveSlotId): void {
  try {
    localStorage.setItem(ACTIVE_SLOT_STORAGE_KEY, slotId);
  } catch {
    // ignore storage errors
  }
}

export async function signInWithGoogleAccount(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

/**
 * Ensures the Master Gate parent document `/users/{uid}` exists before any save subcollection operation.
 * Skips redundant updates to conserve Firestore write quota.
 */
export async function ensureUserProfile(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const nextName = sanitizeDisplayName(user.displayName);
  const nextPhoto = sanitizePhotoUrl(user.photoURL);

  if (!existingSnap.exists()) {
    const payload = buildUserProfileCreatePayload(
      user.uid,
      nextName,
      nextPhoto,
      serverTimestamp()
    );
    try {
      await setDoc(userRef, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
    return;
  }

  const currentData = existingSnap.data() as { displayName?: string; photoUrl?: string | null };
  if (currentData.displayName !== nextName || (currentData.photoUrl ?? null) !== nextPhoto) {
    const updatePayload = buildUserProfileUpdatePayload(nextName, nextPhoto, serverTimestamp());
    try {
      await updateDoc(userRef, updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }
}

/**
 * Fetches all valid cloud save slots for the signed-in user (one-time bounded query).
 */
export async function listCloudSaves(uid: string): Promise<CloudSaveRecord[]> {
  const savesPath = `users/${uid}/saves`;
  try {
    const q = query(
      collection(db, 'users', uid, 'saves'),
      where('ownerId', '==', uid),
      limit(10)
    );
    const snapshot = await getDocs(q);
    const records: CloudSaveRecord[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseCloudSaveDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (parsed) {
        records.push(parsed);
      }
    });
    records.sort((a, b) => CLOUD_SAVE_SLOTS.indexOf(a.slotId) - CLOUD_SAVE_SLOTS.indexOf(b.slotId));
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, savesPath);
  }
}

/**
 * Persists a validated GameState into `/users/{uid}/saves/{slotId}` as native Firestore Maps/Lists.
 * Automatically picks `create` vs `update` to satisfy strict security-rule immutability & affectedKeys.
 */
export async function saveGameToCloud(
  user: User,
  slotId: CloudSaveSlotId,
  state: GameState,
  knownExistingSlots?: ReadonlySet<CloudSaveSlotId>
): Promise<CloudSaveRecord> {
  const savePath = `users/${user.uid}/saves/${slotId}`;
  const saveRef = doc(db, 'users', user.uid, 'saves', slotId);

  let slotExists = knownExistingSlots?.has(slotId) ?? false;
  if (!knownExistingSlots) {
    try {
      const snap = await getDoc(saveRef);
      slotExists = snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, savePath);
    }
  }

  if (slotExists) {
    const updatePayload = buildCloudSaveWritePayload(
      user.uid,
      slotId,
      state,
      'update',
      serverTimestamp()
    );
    try {
      await updateDoc(saveRef, updatePayload);
    } catch (error) {
      // Fallback in case slot was deleted from another device after our local cache loaded
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('not-found') || msg.includes('No document to update')) {
        const createPayload = buildCloudSaveWritePayload(
          user.uid,
          slotId,
          state,
          'create',
          serverTimestamp()
        );
        try {
          await setDoc(saveRef, createPayload);
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, savePath);
        }
      } else {
        handleFirestoreError(error, OperationType.UPDATE, savePath);
      }
    }
  } else {
    const createPayload = buildCloudSaveWritePayload(
      user.uid,
      slotId,
      state,
      'create',
      serverTimestamp()
    );
    try {
      await setDoc(saveRef, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, savePath);
    }
  }

  const parsed = parseCloudSaveDoc(slotId, {
    state,
    updatedAt: Date.now(),
  });
  if (!parsed) {
    throw new Error('Gagal memverifikasi ringkasan simpanan cloud.');
  }
  return parsed;
}

/**
 * Deletes a cloud save slot document owned by the current user.
 */
export async function deleteCloudSave(uid: string, slotId: CloudSaveSlotId): Promise<void> {
  const savePath = `users/${uid}/saves/${slotId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'saves', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, savePath);
  }
}
