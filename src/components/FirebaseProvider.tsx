import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, isQuotaExceededError } from '../firebase';
import {
  type CloudSaveRecord,
  type CloudSaveSlotId,
  computeCloudSaveSignature,
  deleteCloudSave,
  ensureUserProfile,
  listCloudSavesWithCleanup,
  saveGameToCloud,
  signInWithGoogleAccount,
  signOutAccount,
} from '../game/cloudSave';
import type { GameState } from '../game/types';

export type CloudSyncStatus = 'IDLE' | 'SAVING' | 'SAVED' | 'ERROR';

interface CloudSaveContextValue {
  authReady: boolean;
  user: User | null;
  authBusy: boolean;
  cloudLoading: boolean;
  cloudSaves: CloudSaveRecord[];
  activeSlotId: CloudSaveSlotId;
  syncStatus: CloudSyncStatus;
  cloudError: string | null;
  legacyClearedCount: number;
  setActiveSlotId: (slotId: CloudSaveSlotId) => void;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  refreshCloudSaves: () => Promise<void>;
  saveToCloudSlot: (
    slotId: CloudSaveSlotId,
    state: GameState,
    options?: { force?: boolean }
  ) => Promise<{ ok: boolean; skipped?: boolean; error?: string }>;
  deleteCloudSlot: (slotId: CloudSaveSlotId) => Promise<{ ok: boolean; error?: string }>;
  markSlotSynced: (slotId: CloudSaveSlotId, state: GameState) => void;
}

const CloudSaveContext = createContext<CloudSaveContextValue | null>(null);

function formatUserFacingError(error: unknown, fallback: string): string {
  if (isQuotaExceededError(error)) {
    return 'Kuota harian gratis Firestore telah tercapai. Coba simpan kembali besok setelah kuota reset.';
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('auth/popup-closed-by-user') || msg.includes('auth/cancelled-popup-request')) {
    return 'Proses masuk Google dibatalkan.';
  }
  if (msg.includes('auth/popup-blocked')) {
    return 'Popup login Google diblokir browser. Izinkan popup lalu coba lagi.';
  }
  if (msg.includes('auth/network-request-failed') || msg.includes('client is offline')) {
    return 'Koneksi internet terputus. Periksa jaringan lalu coba simpan ulang.';
  }
  return fallback;
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSaves, setCloudSaves] = useState<CloudSaveRecord[]>([]);
  const [activeSlotId, setActiveSlotIdState] = useState<CloudSaveSlotId>('slot-1');
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('IDLE');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [legacyClearedCount, setLegacyClearedCount] = useState(0);

  const profileReadyUidRef = useRef<string | null>(null);
  const existingSlotsRef = useRef<Set<CloudSaveSlotId>>(new Set());
  const syncedSignatureRef = useRef<Partial<Record<CloudSaveSlotId, string>>>({});
  const inFlightSaveRef = useRef<Promise<void> | null>(null);

  const setActiveSlotId = useCallback((slotId: CloudSaveSlotId) => {
    setActiveSlotIdState(slotId);
  }, []);

  const hydrateFromCloud = useCallback(async (signedInUser: User) => {
    setCloudLoading(true);
    setCloudError(null);
    try {
      if (profileReadyUidRef.current !== signedInUser.uid) {
        await ensureUserProfile(signedInUser);
        profileReadyUidRef.current = signedInUser.uid;
      }
      const { records, legacyClearedCount: cleared } = await listCloudSavesWithCleanup(signedInUser.uid);
      if (cleared > 0) {
        setLegacyClearedCount(cleared);
      }
      setCloudSaves(records);
      existingSlotsRef.current = new Set(records.map((r) => r.slotId));
      const sigMap: Partial<Record<CloudSaveSlotId, string>> = {};
      for (const rec of records) {
        sigMap[rec.slotId] = computeCloudSaveSignature(rec.state);
      }
      syncedSignatureRef.current = sigMap;
      if (records.length > 0) {
        const latest = [...records].sort((a, b) => b.updatedAtMs - a.updatedAtMs)[0];
        setActiveSlotIdState(latest.slotId);
      } else {
        setActiveSlotIdState('slot-1');
      }
    } catch (error) {
      setCloudError(
        formatUserFacingError(error, 'Gagal memuat data simpanan cloud. Periksa koneksi lalu coba lagi.')
      );
    } finally {
      setCloudLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void hydrateFromCloud(nextUser);
      } else {
        profileReadyUidRef.current = null;
        existingSlotsRef.current = new Set();
        syncedSignatureRef.current = {};
        setCloudSaves([]);
        setSyncStatus('IDLE');
        setCloudError(null);
      }
    });
    return unsubscribe;
  }, [hydrateFromCloud]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    setCloudError(null);
    try {
      await signInWithGoogleAccount();
      return true;
    } catch (error) {
      setCloudError(formatUserFacingError(error, 'Gagal masuk dengan akun Google.'));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async (): Promise<void> => {
    setAuthBusy(true);
    setCloudError(null);
    try {
      await signOutAccount();
    } catch (error) {
      setCloudError(formatUserFacingError(error, 'Gagal keluar dari akun Google.'));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const refreshCloudSaves = useCallback(async (): Promise<void> => {
    if (!user) return;
    await hydrateFromCloud(user);
  }, [hydrateFromCloud, user]);

  const markSlotSynced = useCallback((slotId: CloudSaveSlotId, state: GameState) => {
    syncedSignatureRef.current[slotId] = computeCloudSaveSignature(state);
  }, []);

  const saveToCloudSlot = useCallback(
    async (
      slotId: CloudSaveSlotId,
      state: GameState,
      options?: { force?: boolean }
    ): Promise<{ ok: boolean; skipped?: boolean; error?: string }> => {
      if (!user) {
        return { ok: false, error: 'Belum masuk akun Google.' };
      }

      const nextSig = computeCloudSaveSignature(state);
      if (!options?.force && syncedSignatureRef.current[slotId] === nextSig) {
        return { ok: true, skipped: true };
      }

      // Serialize concurrent writes cleanly to prevent race conditions
      if (inFlightSaveRef.current) {
        try {
          await inFlightSaveRef.current;
        } catch {
          // continue with latest state
        }
      }

      setSyncStatus('SAVING');
      setCloudError(null);

      let result: { ok: boolean; skipped?: boolean; error?: string } = { ok: false };
      const runSave = async () => {
        try {
          if (profileReadyUidRef.current !== user.uid) {
            await ensureUserProfile(user);
            profileReadyUidRef.current = user.uid;
          }
          const savedRecord = await saveGameToCloud(user, slotId, state, existingSlotsRef.current);
          existingSlotsRef.current.add(slotId);
          syncedSignatureRef.current[slotId] = nextSig;
          setCloudSaves((prev) => {
            const others = prev.filter((item) => item.slotId !== slotId);
            return [...others, savedRecord].sort((a, b) => a.slotId.localeCompare(b.slotId));
          });
          setSyncStatus('SAVED');
          result = { ok: true };
        } catch (error) {
          const message = formatUserFacingError(
            error,
            'Gagal menyimpan progres ke Cloud. Periksa koneksi lalu coba lagi.'
          );
          setSyncStatus('ERROR');
          setCloudError(message);
          result = { ok: false, error: message };
        }
      };

      const promise = runSave();
      inFlightSaveRef.current = promise;
      await promise;
      if (inFlightSaveRef.current === promise) {
        inFlightSaveRef.current = null;
      }
      return result;
    },
    [user]
  );

  const deleteCloudSlot = useCallback(
    async (slotId: CloudSaveSlotId): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Belum masuk akun Google.' };
      setCloudError(null);
      try {
        await deleteCloudSave(user.uid, slotId);
        existingSlotsRef.current.delete(slotId);
        delete syncedSignatureRef.current[slotId];
        setCloudSaves((prev) => prev.filter((item) => item.slotId !== slotId));
        return { ok: true };
      } catch (error) {
        const message = formatUserFacingError(error, 'Gagal menghapus slot simpanan cloud.');
        setCloudError(message);
        return { ok: false, error: message };
      }
    },
    [user]
  );

  const value = useMemo<CloudSaveContextValue>(
    () => ({
      authReady,
      user,
      authBusy,
      cloudLoading,
      cloudSaves,
      activeSlotId,
      syncStatus,
      cloudError,
      legacyClearedCount,
      setActiveSlotId,
      signInWithGoogle,
      signOutUser,
      refreshCloudSaves,
      saveToCloudSlot,
      deleteCloudSlot,
      markSlotSynced,
    }),
    [
      activeSlotId,
      authBusy,
      authReady,
      cloudError,
      cloudLoading,
      cloudSaves,
      deleteCloudSlot,
      legacyClearedCount,
      markSlotSynced,
      refreshCloudSaves,
      saveToCloudSlot,
      setActiveSlotId,
      signInWithGoogle,
      signOutUser,
      syncStatus,
      user,
    ]
  );

  return <CloudSaveContext.Provider value={value}>{children}</CloudSaveContext.Provider>;
};

export function useCloudSave(): CloudSaveContextValue {
  const ctx = useContext(CloudSaveContext);
  if (!ctx) {
    throw new Error('useCloudSave harus digunakan di dalam FirebaseProvider.');
  }
  return ctx;
}
