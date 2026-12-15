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
  unauthorizedDomain: string | null;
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

function extractFirebaseErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(msg) as { code?: unknown; error?: unknown };
      if (typeof parsed.code === 'string' && parsed.code.trim()) {
        return parsed.code.trim();
      }
      if (typeof parsed.error === 'string') {
        const nestedAuth = parsed.error.match(/\((auth\/[a-z0-9-]+)\)/i);
        if (nestedAuth) return nestedAuth[1];
        if (/Missing or insufficient permissions|permission-denied/i.test(parsed.error)) {
          return 'permission-denied';
        }
        if (/invalid-argument|exceeds the maximum allowed size/i.test(parsed.error)) {
          return 'invalid-argument';
        }
        if (/unauthenticated/i.test(parsed.error)) {
          return 'unauthenticated';
        }
        if (/unavailable|deadline-exceeded|client is offline|network/i.test(parsed.error)) {
          return 'unavailable';
        }
      }
    } catch {
      // ignore malformed JSON
    }
  }
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  if (match) return match[1];
  if (/Missing or insufficient permissions|permission-denied/i.test(msg)) {
    return 'permission-denied';
  }
  if (/invalid-argument|exceeds the maximum allowed size/i.test(msg)) {
    return 'invalid-argument';
  }
  if (/unavailable|deadline-exceeded|client is offline/i.test(msg)) {
    return 'unavailable';
  }
  return '';
}

function formatUserFacingError(error: unknown, fallback: string): string {
  if (isQuotaExceededError(error)) {
    return 'Kuota harian gratis Firestore telah tercapai. Coba simpan kembali besok setelah kuota reset.';
  }
  const code = extractFirebaseErrorCode(error);
  const msg = error instanceof Error ? error.message : String(error);
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    msg.includes('auth/popup-closed-by-user') ||
    msg.includes('auth/cancelled-popup-request')
  ) {
    return 'Proses masuk Google dibatalkan.';
  }
  if (code === 'auth/popup-blocked' || msg.includes('auth/popup-blocked')) {
    return 'Popup login Google diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.';
  }
  if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
    return 'Domain preview ini belum terdaftar di Authorized domains Firebase Authentication.';
  }
  if (
    code === 'auth/operation-not-supported-in-this-environment' ||
    msg.includes('auth/operation-not-supported-in-this-environment')
  ) {
    return 'Browser membatasi penyimpanan sesi di dalam iframe preview. Izinkan cookie pihak ketiga atau buka preview di tab baru.';
  }
  if (code === 'permission-denied' || /Missing or insufficient permissions/i.test(msg)) {
    return 'Izin simpan Firestore ditolak (permission-denied). Perbarui & Publish firestore.rules terbaru (peta 24×24) di Firebase Console.';
  }
  if (code === 'invalid-argument') {
    return 'Format atau ukuran data simpanan ditolak Firestore (invalid-argument).';
  }
  if (code === 'unauthenticated') {
    return 'Sesi akun Google berakhir. Silakan keluar lalu masuk kembali.';
  }
  if (
    code === 'auth/network-request-failed' ||
    code === 'unavailable' ||
    msg.includes('auth/network-request-failed') ||
    msg.includes('client is offline')
  ) {
    return 'Koneksi ke server Firestore terganggu. Periksa jaringan lalu coba lagi.';
  }
  return code ? `${fallback} (${code})` : fallback;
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
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [legacyClearedCount, setLegacyClearedCount] = useState(0);

  const profileReadyUidRef = useRef<string | null>(null);
  const existingSlotsRef = useRef<Set<CloudSaveSlotId>>(new Set());
  const syncedSignatureRef = useRef<Partial<Record<CloudSaveSlotId, string>>>({});
  const hydratePromiseRef = useRef<Promise<void> | null>(null);
  const inFlightSaveRef = useRef<Promise<void> | null>(null);
  const autoSavePausedRef = useRef(false);

  const setActiveSlotId = useCallback((slotId: CloudSaveSlotId) => {
    setActiveSlotIdState(slotId);
  }, []);

  const hydrateFromCloud = useCallback(async (signedInUser: User) => {
    setCloudLoading(true);
    setCloudError(null);
    autoSavePausedRef.current = false;
    const task = (async () => {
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
    })();
    hydratePromiseRef.current = task;
    await task;
    if (hydratePromiseRef.current === task) {
      hydratePromiseRef.current = null;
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
    setUnauthorizedDomain(null);
    try {
      await signInWithGoogleAccount();
      return true;
    } catch (error) {
      const code = extractFirebaseErrorCode(error);
      const msg = error instanceof Error ? error.message : String(error);
      if (
        (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) &&
        typeof window !== 'undefined' &&
        window.location.hostname
      ) {
        setUnauthorizedDomain(window.location.hostname);
      }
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
      if (!options?.force) {
        if (autoSavePausedRef.current || syncedSignatureRef.current[slotId] === nextSig) {
          return { ok: true, skipped: true };
        }
      } else {
        autoSavePausedRef.current = false;
      }

      // Wait for initial cloud hydration and any in-flight write to avoid create/update races
      if (hydratePromiseRef.current) {
        try {
          await hydratePromiseRef.current;
        } catch {
          // proceed and let ensureUserProfile below retry cleanly
        }
      }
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
          autoSavePausedRef.current = false;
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
          autoSavePausedRef.current = true;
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
      unauthorizedDomain,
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
      unauthorizedDomain,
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
