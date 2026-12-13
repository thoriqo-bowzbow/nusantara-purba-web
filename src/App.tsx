/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Waves } from 'lucide-react';
import { ActionDock, ActivePanel } from './components/ActionDock';
import { BarterModal } from './components/BarterModal';
import { BuildDrawer } from './components/BuildDrawer';
import { EndScreen } from './components/EndScreen';
import { EventModal } from './components/EventModal';
import { useCloudSave } from './components/FirebaseProvider';
import { HuntModal } from './components/HuntModal';
import { IsometricCanvas } from './components/IsometricCanvas';
import { SurvivalPanel } from './components/SurvivalPanel';
import { TechTreeModal } from './components/TechTreeModal';
import { TileInspector } from './components/TileInspector';
import { TitleScreen } from './components/TitleScreen';
import { TopHud } from './components/TopHud';
import { TutorialOverlay } from './components/TutorialOverlay';
import { VoyageModal } from './components/VoyageModal';
import { type CloudSaveRecord, type CloudSaveSlotId } from './game/cloudSave';
import { TECHNOLOGIES, TUTORIAL_STEPS } from './game/data';
import {
  adoptDoctrine,
  calculateTurnProjection,
  canResearchTech,
  claimArchaeologySite,
  clearSavedGame,
  createNewGame,
  demolishBuilding,
  executeBarterDeal,
  executeHunt,
  exploreTile,
  exportSaveJson,
  fulfillUrgentCaravan,
  gatherFromTile,
  getAvailableDoctrineEras,
  getNeighbors,
  healInjuredWithHerbal,
  launchExpedition,
  loadGameFromStorage,
  parseImportedSaveJson,
  placeBuilding,
  repairBuilding,
  researchTech,
  resolveHistoricalEvent,
  resolveTurn,
  saveGameToStorage,
  sendDiplomacyGift,
  upgradeBuilding,
} from './game/engine';
import { soundFX } from './game/sound';
import {
  BuildingType,
  Difficulty,
  DoctrineId,
  ExpeditionRouteId,
  FloatingFeedback,
  GameState,
  HuntTactic,
  MapOverlayMode,
  TimeMode,
  TradeableResourceKey,
  TribeIdentity,
} from './game/types';

export default function App() {
  const {
    authReady,
    user,
    authBusy,
    cloudLoading,
    cloudSaves,
    activeSlotId,
    syncStatus,
    cloudError,
    setActiveSlotId,
    signInWithGoogle,
    signOutUser,
    refreshCloudSaves,
    saveToCloudSlot,
    deleteCloudSlot,
    markSlotSynced,
  } = useCloudSave();

  const [savedGame, setSavedGame] = useState<GameState | null>(() => loadGameFromStorage());
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>('NONE');
  const [selectedTile, setSelectedTile] = useState<{ x: number; y: number } | null>(null);
  const [placingBuilding, setPlacingBuilding] = useState<BuildingType | null>(null);
  const [huntInitialTarget, setHuntInitialTarget] = useState<{ x: number; y: number } | null>(null);
  const [feedbacks, setFeedbacks] = useState<FloatingFeedback[]>([]);
  const [toast, setToast] = useState<{ text: string; tone: 'INFO' | 'ERROR' | 'SUCCESS' } | null>(null);
  const [muted, setMuted] = useState(false);
  const [ambientMuted, setAmbientMuted] = useState(false);
  const [overlayMode, setOverlayMode] = useState<MapOverlayMode>('NONE');
  const [workerTask, setWorkerTask] = useState<{ x: number; y: number; token: number } | null>(null);
  const [saveFlash, setSaveFlash] = useState(false);
  const [dayProgress, setDayProgress] = useState(0.08);
  const [timeSpeed, setTimeSpeed] = useState<0 | 1 | 2>(1);
  const dayProgressRef = useRef(0.08);
  const endTurnRef = useRef<(isAutoTick?: boolean) => void>(() => {});

  const [lastHuntReport, setLastHuntReport] = useState<{
    success: boolean;
    injured: number;
    meat: number;
    hide: number;
    ivory: number;
    knowledge: number;
    summary: string;
  } | null>(null);
  const [barterBanner, setBarterBanner] = useState<string | null>(null);
  const [voyageBanner, setVoyageBanner] = useState<string | null>(null);
  const [healMessage, setHealMessage] = useState<string | null>(null);

  const dispatchWorker = useCallback((x: number, y: number) => {
    setWorkerTask({ x, y, token: Date.now() + Math.random() });
  }, []);

  // Sync adaptive weather noise & Nusantara Slendro ambient music with live play state
  useEffect(() => {
    soundFX.syncAtmosphere(
      gameState?.era ?? 'PLEISTOSEN',
      gameState?.weather ?? 'CERAH_DINGIN',
      gameState?.phase === 'PLAYING'
    );
  }, [gameState?.era, gameState?.weather, gameState?.phase]);

  const showToast = useCallback((text: string, tone: 'INFO' | 'ERROR' | 'SUCCESS' = 'INFO') => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  // Prune old floating canvas feedbacks
  useEffect(() => {
    if (feedbacks.length === 0) return;
    const timer = setTimeout(() => {
      const cutoff = Date.now() - 2300;
      setFeedbacks((prev) => prev.filter((f) => f.createdAt > cutoff));
    }, 2400);
    return () => clearTimeout(timer);
  }, [feedbacks]);

  const pushFeedback = useCallback((fb: FloatingFeedback | FloatingFeedback[]) => {
    const items = Array.isArray(fb) ? fb : [fb];
    setFeedbacks((prev) => [...prev, ...items].slice(-24));
  }, []);

  // Advance tutorial step cleanly when the player completes the active objective
  const advanceTutorialIf = useCallback(
    (state: GameState, completedStep: number, successNote: string): GameState => {
      if (state.tutorialDismissed || state.tutorialStep !== completedStep) return state;
      const nextStep = completedStep + 1;
      showToast(successNote, 'SUCCESS');
      return { ...state, tutorialStep: nextStep };
    },
    [showToast]
  );

  const projection = useMemo(() => {
    if (!gameState) return null;
    return calculateTurnProjection(gameState);
  }, [gameState]);

  const availableTechCount = useMemo(() => {
    if (!gameState) return 0;
    return TECHNOLOGIES.filter((t) => canResearchTech(gameState, t.id).ok).length;
  }, [gameState]);

  const availableDoctrineCount = useMemo(() => {
    if (!gameState) return 0;
    return getAvailableDoctrineEras(gameState).length;
  }, [gameState]);

  const floodAtRiskCount = useMemo(() => {
    if (!gameState || gameState.sundalandFlooded) return 0;
    return gameState.tiles.filter((t) => t.floodRisk && Boolean(t.building)).length;
  }, [gameState]);

  const urgentCaravanCount = useMemo(() => {
    if (!gameState) return 0;
    return gameState.tribes.filter((t) => Boolean(t.urgentRequest)).length;
  }, [gameState]);

  const faunaCount = useMemo(() => {
    if (!gameState) return 0;
    return gameState.tiles.filter((t) => t.explored && t.fauna && t.fauna.count > 0).length;
  }, [gameState]);

  // Compute live map beacon tile for the current interactive tutorial step
  const tutorialTargetTile = useMemo(() => {
    if (!gameState || gameState.tutorialDismissed || gameState.tutorialStep >= TUTORIAL_STEPS.length) {
      return null;
    }
    if (gameState.tutorialStep === 0) {
      // Suggest a nearby forest or resource tile near center (7,7)
      const forest = gameState.tiles.find(
        (t) =>
          !t.building &&
          !t.fauna &&
          (t.biome === 'hutan_purba' || t.biome === 'tundra_es') &&
          Math.abs(t.x - 7) <= 2 &&
          Math.abs(t.y - 7) <= 2
      );
      if (forest) return { x: forest.x, y: forest.y, label: 'Klik & Kumpulkan' };
    }
    if (gameState.tutorialStep === 1) {
      // Suggest an empty buildable tile adjacent to the campfire (7,7)
      const adj = getNeighbors(gameState.tiles, 7, 7, gameState.gridSize).find(
        (t) => !t.building && !t.fauna && t.biome !== 'sungai' && t.biome !== 'laut'
      );
      if (adj) return { x: adj.x, y: adj.y, label: 'Bangun Hunian di Sini' };
    }
    if (gameState.tutorialStep === 2) {
      // Suggest a nearby Rusa herd (safest first hunt) or any fauna
      const rusa = gameState.tiles.find((t) => t.explored && t.fauna?.type === 'rusa') ?? gameState.tiles.find((t) => t.explored && Boolean(t.fauna));
      if (rusa) return { x: rusa.x, y: rusa.y, label: 'Target Berburu' };
    }
    return null;
  }, [gameState]);

  const tutorialDockHighlight = useMemo(() => {
    if (!gameState || gameState.tutorialDismissed || gameState.tutorialStep >= TUTORIAL_STEPS.length) {
      return undefined;
    }
    return TUTORIAL_STEPS[gameState.tutorialStep]?.highlightDock;
  }, [gameState]);

  const activeSlotLabel =
    activeSlotId === 'slot-1' ? 'Slot 1' : activeSlotId === 'slot-2' ? 'Slot 2' : 'Slot 3';

  // Quota-safe debounced auto-save to Firestore whenever gameplay state meaningfully changes
  useEffect(() => {
    if (!authReady || !user || !gameState) return;
    const timer = window.setTimeout(() => {
      void saveToCloudSlot(activeSlotId, gameState);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [activeSlotId, authReady, gameState, saveToCloudSlot, user]);

  const handleStartNew = (
    difficulty: Difficulty,
    identity: TribeIdentity,
    enableTutorial: boolean,
    timeMode: TimeMode,
    slotId: CloudSaveSlotId = activeSlotId
  ) => {
    soundFX.eraAdvance();
    const fresh = createNewGame(difficulty, identity, enableTutorial, timeMode);
    setActiveSlotId(slotId);
    setGameState(fresh);
    setSavedGame(fresh);
    saveGameToStorage(fresh);
    if (user) {
      void saveToCloudSlot(slotId, fresh, { force: true });
    }
    dayProgressRef.current = 0.08;
    setDayProgress(0.08);
    setTimeSpeed(1);
    setActivePanel('NONE');
    setSelectedTile(null);
    setPlacingBuilding(null);
    setLastHuntReport(null);
    setOverlayMode('NONE');
    setWorkerTask(null);
    setBarterBanner(null);
    setVoyageBanner(null);
    setHealMessage(null);
  };

  const handleContinue = () => {
    if (!savedGame) return;
    soundFX.click();
    setGameState(savedGame);
    dayProgressRef.current = 0.08;
    setDayProgress(0.08);
    setTimeSpeed(1);
    setOverlayMode('NONE');
    setWorkerTask(null);
    setVoyageBanner(null);
    setActivePanel('NONE');
    setSelectedTile(null);
    setPlacingBuilding(null);
  };

  const handleLoadCloudSave = (record: CloudSaveRecord) => {
    soundFX.eraAdvance();
    setActiveSlotId(record.slotId);
    markSlotSynced(record.slotId, record.state);
    saveGameToStorage(record.state);
    setSavedGame(record.state);
    setGameState(record.state);
    dayProgressRef.current = 0.08;
    setDayProgress(0.08);
    setTimeSpeed(1);
    setOverlayMode('NONE');
    setWorkerTask(null);
    setVoyageBanner(null);
    setActivePanel('NONE');
    setSelectedTile(null);
    setPlacingBuilding(null);
  };

  const handleUploadLocalToCloud = async (
    slotId: CloudSaveSlotId
  ): Promise<{ ok: boolean; message: string }> => {
    if (!savedGame) {
      return { ok: false, message: 'Tidak ada data save lokal untuk diunggah.' };
    }
    if (!user) {
      return { ok: false, message: 'Masuk dengan akun Google terlebih dahulu.' };
    }
    setActiveSlotId(slotId);
    const res = await saveToCloudSlot(slotId, savedGame, { force: true });
    if (!res.ok) {
      soundFX.error();
      return { ok: false, message: res.error ?? 'Gagal mengunggah save lokal ke Cloud.' };
    }
    soundFX.techUnlock();
    const label = slotId === 'slot-1' ? 'Slot 1' : slotId === 'slot-2' ? 'Slot 2' : 'Slot 3';
    return {
      ok: true,
      message: `Save "${savedGame.identity.tribeName}" berhasil disimpan permanen ke Cloud (${label}).`,
    };
  };

  const handleExportSave = () => {
    if (!savedGame) return;
    soundFX.click();
    const json = exportSaveJson(savedGame);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = (savedGame.identity?.tribeName || 'kronik')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const link = document.createElement('a');
    link.href = url;
    link.download = `nusantara-purba-${slug || 'save'}-musim-${savedGame.turn}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportSave = (jsonText: string): { ok: boolean; message: string } => {
    const parsed = parseImportedSaveJson(jsonText);
    if (!parsed.state) {
      soundFX.error();
      return { ok: false, message: parsed.error ?? 'File save tidak valid.' };
    }
    soundFX.techUnlock();
    saveGameToStorage(parsed.state);
    setSavedGame(parsed.state);
    return {
      ok: true,
      message: `Save "${parsed.state.identity.tribeName}" (Musim ${parsed.state.turn}) berhasil diimpor. Klik Lanjutkan untuk bermain.`,
    };
  };

  const handleDeleteSave = () => {
    soundFX.click();
    clearSavedGame();
    setSavedGame(null);
  };

  const handleChangeTimeMode = (mode: TimeMode) => {
    if (!gameState || gameState.timeMode === mode) return;
    soundFX.click();
    const next: GameState = { ...gameState, timeMode: mode };
    setGameState(next);
    saveGameToStorage(next);
    if (mode === 'REAL_TIME') {
      setTimeSpeed(1);
      showToast('Mode Real-Time aktif: waktu Pagi–Malam berjalan otomatis.', 'INFO');
    } else {
      const spentRatio = 1 - next.laborAvailable / Math.max(1, next.laborMax);
      const mapped = Math.min(0.86, Math.max(0.08, 0.08 + spentRatio * 0.78));
      dayProgressRef.current = mapped;
      setDayProgress(mapped);
      showToast('Mode Per Musim aktif: klik Lanjut Musim kapan saja siap.', 'INFO');
    }
  };

  const handleChangeTimeSpeed = (speed: 0 | 1 | 2) => {
    soundFX.click();
    setTimeSpeed(speed);
  };

  const handleSave = () => {
    if (!gameState) return;
    soundFX.click();
    const localOk = saveGameToStorage(gameState);
    if (localOk) {
      setSavedGame(gameState);
      setSaveFlash(true);
      setTimeout(() => setSaveFlash(false), 1400);
    }
    if (user) {
      void saveToCloudSlot(activeSlotId, gameState, { force: true }).then((res) => {
        if (res.ok) {
          showToast(
            `Kronik peradaban tersimpan permanen ke Cloud (${activeSlotLabel}) & perangkat.`,
            'SUCCESS'
          );
        } else {
          showToast(
            res.error ?? 'Tersimpan di perangkat lokal, namun sinkronisasi Cloud gagal.',
            'ERROR'
          );
        }
      });
    } else if (localOk) {
      showToast('Kronik tersimpan di perangkat lokal. Masuk Google di Menu untuk Cloud Save.', 'SUCCESS');
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundFX.setMuted(next);
    if (!next) {
      soundFX.click();
      soundFX.syncAtmosphere(
        gameState?.era ?? 'PLEISTOSEN',
        gameState?.weather ?? 'CERAH_DINGIN',
        gameState?.phase === 'PLAYING'
      );
    }
  };

  const handleToggleAmbient = () => {
    const next = !ambientMuted;
    setAmbientMuted(next);
    soundFX.setAmbientMuted(next);
    if (!next) {
      soundFX.click();
      soundFX.syncAtmosphere(
        gameState?.era ?? 'PLEISTOSEN',
        gameState?.weather ?? 'CERAH_DINGIN',
        gameState?.phase === 'PLAYING'
      );
    }
  };

  const handleToggleTutorial = () => {
    if (!gameState) return;
    soundFX.click();
    const next: GameState = {
      ...gameState,
      tutorialDismissed: !gameState.tutorialDismissed,
    };
    setGameState(next);
    saveGameToStorage(next);
  };

  const handleReturnTitle = () => {
    if (gameState) {
      saveGameToStorage(gameState);
      setSavedGame(gameState);
      if (user) {
        void saveToCloudSlot(activeSlotId, gameState);
      }
    }
    soundFX.click();
    setGameState(null);
  };

  const handleSelectPanel = (panel: ActivePanel) => {
    soundFX.click();
    setActivePanel(panel);
    if (panel !== 'BUILD') setPlacingBuilding(null);
    if (panel !== 'HUNT') {
      setHuntInitialTarget(null);
      setLastHuntReport(null);
    }
    if (panel !== 'BARTER') setBarterBanner(null);
    if (panel !== 'VOYAGE') setVoyageBanner(null);
    if (panel !== 'SURVIVAL') setHealMessage(null);
  };

  const handleSelectTile = (x: number, y: number) => {
    soundFX.click();
    setSelectedTile({ x, y });
    if (activePanel === 'BUILD') setActivePanel('NONE');
  };

  const handleSelectBuildingToPlace = (type: BuildingType) => {
    soundFX.click();
    setPlacingBuilding(type);
    setActivePanel('NONE');
    setSelectedTile(null);
  };

  const handlePlaceBuildingOnTile = (x: number, y: number) => {
    if (!gameState || !placingBuilding) return;
    const res = placeBuilding(gameState, placingBuilding, x, y);
    if (res.error) {
      soundFX.error();
      showToast(res.error, 'ERROR');
      return;
    }
    soundFX.build();
    dispatchWorker(x, y);
    const updated = advanceTutorialIf(
      res.state,
      1,
      'Langkah 2 selesai! Hunian berdiri. Lanjut berburu fauna purba.'
    );
    setGameState(updated);
    saveGameToStorage(updated);
    if (res.feedback) pushFeedback(res.feedback);
    setPlacingBuilding(null);
    setSelectedTile({ x, y });
    if (updated.phase === 'VICTORY') {
      soundFX.eraAdvance();
    }
  };

  const handleGatherTile = (x: number, y: number) => {
    if (!gameState) return;
    const res = gatherFromTile(gameState, x, y);
    if (res.error) {
      soundFX.error();
      showToast(res.error, 'ERROR');
      return;
    }
    soundFX.gather();
    dispatchWorker(x, y);
    const updated = advanceTutorialIf(
      res.state,
      0,
      'Langkah 1 selesai! Sumber daya terkumpul. Sekarang bangun hunian pertamamu.'
    );
    setGameState(updated);
    saveGameToStorage(updated);
    if (res.feedback) pushFeedback(res.feedback);
  };

  const handleDemolish = (x: number, y: number) => {
    if (!gameState) return;
    soundFX.click();
    const res = demolishBuilding(gameState, x, y);
    setGameState(res.state);
    saveGameToStorage(res.state);
    setSavedGame(res.state);
    if (res.feedback) pushFeedback(res.feedback);
  };

  const handleExploreTile = (x: number, y: number) => {
    if (!gameState) return;
    const res = exploreTile(gameState, x, y);
    if (res.error) {
      soundFX.error();
      showToast(res.error, 'ERROR');
      return;
    }
    soundFX.gather();
    dispatchWorker(x, y);
    setGameState(res.state);
    saveGameToStorage(res.state);
    setSavedGame(res.state);
    if (res.feedback) pushFeedback(res.feedback);
  };

  const handleClaimSite = (x: number, y: number) => {
    if (!gameState) return;
    const res = claimArchaeologySite(gameState, x, y);
    if (res.error) {
      soundFX.error();
      showToast(res.error, 'ERROR');
      return;
    }
    soundFX.siteDiscover();
    dispatchWorker(x, y);
    setGameState(res.state);
    saveGameToStorage(res.state);
    setSavedGame(res.state);
    if (res.feedback) pushFeedback(res.feedback);
    if (res.message) showToast(res.message, 'SUCCESS');
    if (res.state.phase === 'VICTORY') {
      soundFX.eraAdvance();
    }
  };

  const handleUpgradeBuilding = (x: number, y: number) => {
    if (!gameState) return;
    const res = upgradeBuilding(gameState, x, y);
    if (res.error) {
      soundFX.error();
      showToast(res.error, 'ERROR');
      return;
    }
    soundFX.build();
    dispatchWorker(x, y);
    setGameState(res.state);
    saveGameToStorage(res.state);
    setSavedGame(res.state);
    if (res.feedback) pushFeedback(res.feedback);
  };

  const handleRepairBuilding = (x: number, y: number) => {
    if (!gameState) return;
    const res = repairBuilding(gameState, x, y);
    if (res.error) {
      soundFX.error();
      showToast(res.error, 'ERROR');
      return;
    }
    soundFX.build();
    dispatchWorker(x, y);
    setGameState(res.state);
    saveGameToStorage(res.state);
    setSavedGame(res.state);
    if (res.feedback) pushFeedback(res.feedback);
  };

  const handleOpenHuntFromTile = (x: number, y: number) => {
    soundFX.click();
    setHuntInitialTarget({ x, y });
    setLastHuntReport(null);
    setActivePanel('HUNT');
  };

  const handleExecuteHunt = (x: number, y: number, hunters: number, tactic: HuntTactic) => {
    if (!gameState) return;
    const res = executeHunt(gameState, x, y, hunters, tactic);
    soundFX.hunt(res.result.success);
    const updated = advanceTutorialIf(
      res.state,
      2,
      'Langkah 3 selesai! Ekspedisi perburuan dijalankan. Sekarang coba lanjut ke musim berikutnya.'
    );
    setGameState(updated);
    saveGameToStorage(updated);
    setLastHuntReport(res.result);
    pushFeedback(res.feedback);
  };

  const handleResearchTech = (techId: string) => {
    if (!gameState) return;
    const res = researchTech(gameState, techId);
    if (res.error) {
      soundFX.error();
      showToast(res.error, 'ERROR');
      return;
    }
    if (res.eraAdvanced) {
      soundFX.eraAdvance();
      setActivePanel('NONE');
    } else {
      soundFX.techUnlock();
    }
    const updated = advanceTutorialIf(
      res.state,
      4,
      'Langkah 5 selesai! Teknologi baru dikuasai. Terakhir, coba barter dengan suku tetangga.'
    );
    setGameState(updated);
    saveGameToStorage(updated);
    setSavedGame(updated);
    if (res.state.era === 'MESOLITIKUM' && gameState.era !== 'MESOLITIKUM') {
      showToast('Peringatan! Banjir Besar Sundaland dimulai — pantau zona rawan dalam 5 musim.', 'INFO');
    }
  };

  const handleAdoptDoctrine = (doctrineId: DoctrineId) => {
    if (!gameState) return;
    const res = adoptDoctrine(gameState, doctrineId);
    if (res.error) {
      soundFX.error();
      showToast(res.error, 'ERROR');
      return;
    }
    soundFX.doctrineAdopt();
    setGameState(res.state);
    saveGameToStorage(res.state);
    setSavedGame(res.state);
    if (res.message) showToast(res.message, 'SUCCESS');
  };

  const handleLaunchExpedition = (routeId: ExpeditionRouteId) => {
    if (!gameState) return;
    const res = launchExpedition(gameState, routeId);
    if (res.error) {
      soundFX.error();
      setVoyageBanner(res.error);
      return;
    }
    soundFX.voyageLaunch();
    setGameState(res.state);
    saveGameToStorage(res.state);
    setSavedGame(res.state);
    setVoyageBanner(res.message ?? 'Perahu cadik telah bertolak!');
  };

  const handleExecuteBarter = (
    tribeId: string,
    offer: Partial<Record<TradeableResourceKey, number>>,
    request: Partial<Record<TradeableResourceKey, number>>
  ) => {
    if (!gameState) return;
    const res = executeBarterDeal(gameState, tribeId, offer, request);
    if (res.error) {
      soundFX.error();
      setBarterBanner(res.error);
      return;
    }
    soundFX.barter();
    const updated = advanceTutorialIf(
      res.state,
      5,
      'Semua 6 langkah panduan selesai! Peradabanmu siap menaklukkan sejarah Nusantara.'
    );
    setGameState(updated);
    saveGameToStorage(updated);
    setSavedGame(updated);
    setBarterBanner(res.message ?? 'Barter berhasil!');
    if (updated.phase === 'VICTORY') soundFX.eraAdvance();
  };

  const handleFulfillCaravan = (tribeId: string) => {
    if (!gameState) return;
    const res = fulfillUrgentCaravan(gameState, tribeId);
    if (res.error) {
      soundFX.error();
      setBarterBanner(res.error);
      return;
    }
    soundFX.barter();
    const updated = advanceTutorialIf(
      res.state,
      5,
      'Semua 6 langkah panduan selesai! Peradabanmu siap menaklukkan sejarah Nusantara.'
    );
    setGameState(updated);
    saveGameToStorage(updated);
    setSavedGame(updated);
    setBarterBanner(res.message ?? 'Kafilah darurat terpenuhi!');
    if (updated.phase === 'VICTORY') soundFX.eraAdvance();
  };

  const handleSendGift = (tribeId: string, resourceKey: TradeableResourceKey) => {
    if (!gameState) return;
    const res = sendDiplomacyGift(gameState, tribeId, resourceKey);
    if (res.error) {
      soundFX.error();
      setBarterBanner(res.error);
      return;
    }
    soundFX.barter();
    const updated = advanceTutorialIf(
      res.state,
      5,
      'Semua 6 langkah panduan selesai! Peradabanmu siap menaklukkan sejarah Nusantara.'
    );
    setGameState(updated);
    saveGameToStorage(updated);
    setSavedGame(updated);
    setBarterBanner(res.message ?? 'Bingkisan diplomasi terkirim.');
    if (updated.phase === 'VICTORY') soundFX.eraAdvance();
  };

  const handleHealHerbal = () => {
    if (!gameState) return;
    const res = healInjuredWithHerbal(gameState);
    soundFX.click();
    setGameState(res.state);
    saveGameToStorage(res.state);
    setSavedGame(res.state);
    setHealMessage(res.message);
  };

  const handleEndTurn = useCallback(
    (isAutoTick = false) => {
      if (!gameState) return;
      soundFX.endTurn();
      if (!isAutoTick) {
        setPlacingBuilding(null);
        setActivePanel('NONE');
      }
      const res = resolveTurn(gameState);
      const updated = advanceTutorialIf(
        res.state,
        3,
        'Langkah 4 selesai! Musim baru dimulai dan tenaga pulih. Sekarang teliti teknologi pertama.'
      );
      dayProgressRef.current = isAutoTick ? 0.04 : 0.08;
      setDayProgress(dayProgressRef.current);
      setGameState(updated);
      saveGameToStorage(updated);
      setSavedGame(updated);
      if (res.feedbacks.length > 0) {
        pushFeedback(res.feedbacks);
      }
      if (
        updated.floodCountdown !== null &&
        updated.floodCountdown > 0 &&
        updated.floodCountdown <= 3 &&
        !updated.sundalandFlooded
      ) {
        soundFX.floodWarning();
      }
      if (res.expeditionReports.length > 0) {
        const first = res.expeditionReports[0];
        const suffix =
          res.expeditionReports.length > 1
            ? ` (+${res.expeditionReports.length - 1} armada lainnya)`
            : '';
        showToast(
          `${first.summary}${suffix}`,
          first.outcome === 'BADAI' ? 'ERROR' : 'SUCCESS'
        );
      }
      if (updated.phase === 'VICTORY' && gameState.phase !== 'VICTORY') {
        soundFX.eraAdvance();
      }
    },
    [advanceTutorialIf, gameState, pushFeedback, showToast]
  );

  useEffect(() => {
    endTurnRef.current = handleEndTurn;
  }, [handleEndTurn]);

  const autoPaused = Boolean(
    activePanel !== 'NONE' || gameState?.activeEvent || gameState?.phase !== 'PLAYING'
  );

  // Mode Per Hari: map remaining daily labor to Pagi (0.08) -> Siang -> Sore -> Malam (0.86)
  useEffect(() => {
    if (!gameState || gameState.timeMode !== 'TURN_BASED') return;
    const spentRatio = 1 - gameState.laborAvailable / Math.max(1, gameState.laborMax);
    const mapped = Math.min(0.86, Math.max(0.08, 0.08 + spentRatio * 0.78));
    dayProgressRef.current = mapped;
    setDayProgress(mapped);
  }, [gameState?.timeMode, gameState?.laborAvailable, gameState?.laborMax, gameState?.turn]);

  // Mode Real-Time: continuously advance Pagi -> Siang -> Sore -> Malam and resolve day at midnight
  useEffect(() => {
    if (
      !gameState ||
      gameState.phase !== 'PLAYING' ||
      gameState.timeMode !== 'REAL_TIME' ||
      autoPaused ||
      timeSpeed === 0
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      // ~18s per full day at 1x, ~9s at 2x
      const next = dayProgressRef.current + (0.1 / 18) * timeSpeed;
      if (next >= 1) {
        dayProgressRef.current = 0.04;
        setDayProgress(0.04);
        endTurnRef.current(true);
      } else {
        dayProgressRef.current = next;
        setDayProgress(next);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [gameState?.phase, gameState?.timeMode, autoPaused, timeSpeed]);

  const handleResolveEvent = (optionId: string) => {
    if (!gameState) return;
    soundFX.click();
    const next = resolveHistoricalEvent(gameState, optionId);
    setGameState(next);
    saveGameToStorage(next);
    setSavedGame(next);
  };

  const handleContinueEndless = () => {
    if (!gameState) return;
    soundFX.click();
    const next: GameState = { ...gameState, phase: 'PLAYING', endlessMode: true };
    setGameState(next);
    saveGameToStorage(next);
  };

  // Title Screen
  if (!gameState || !projection) {
    return (
      <TitleScreen
        savedGame={savedGame}
        authReady={authReady}
        user={user}
        authBusy={authBusy}
        cloudLoading={cloudLoading}
        cloudSaves={cloudSaves}
        activeSlotId={activeSlotId}
        cloudError={cloudError}
        onSelectCloudSlot={setActiveSlotId}
        onSignInGoogle={signInWithGoogle}
        onSignOut={signOutUser}
        onRefreshCloud={refreshCloudSaves}
        onLoadCloudSave={handleLoadCloudSave}
        onDeleteCloudSave={deleteCloudSlot}
        onUploadLocalToCloud={handleUploadLocalToCloud}
        onStartNew={handleStartNew}
        onContinue={handleContinue}
        onExportSave={handleExportSave}
        onImportSave={handleImportSave}
        onDeleteSave={handleDeleteSave}
      />
    );
  }

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#121619] text-[#E6ECEF] overflow-hidden">
      {/* Top Bar HUD */}
      <TopHud
        state={gameState}
        projection={projection}
        dayProgress={dayProgress}
        muted={muted}
        ambientMuted={ambientMuted}
        saveFlash={saveFlash}
        cloudConnected={Boolean(user)}
        cloudSaving={syncStatus === 'SAVING'}
        activeSlotLabel={activeSlotLabel}
        onToggleMute={handleToggleMute}
        onToggleAmbient={handleToggleAmbient}
        onToggleTutorial={handleToggleTutorial}
        onSave={handleSave}
        onReturnTitle={handleReturnTitle}
      />

      {/* Main Isometric Pixel World Canvas */}
      <main className="relative flex-1 min-h-0">
        <IsometricCanvas
          state={gameState}
          dayProgress={dayProgress}
          selectedTile={selectedTile}
          placingBuilding={placingBuilding}
          tutorialTargetTile={tutorialTargetTile}
          feedbacks={feedbacks}
          hideMobileControls={Boolean(selectedTile || activePanel === 'BUILD' || placingBuilding)}
          onSelectTile={handleSelectTile}
          onPlaceBuilding={handlePlaceBuildingOnTile}
          onCancelPlace={() => setPlacingBuilding(null)}
          overlayMode={overlayMode}
          onChangeOverlay={setOverlayMode}
          workerTask={workerTask}
        />

        {/* Urgent Phased Sundaland Flood Countdown Banner */}
        {gameState.floodCountdown !== null &&
          gameState.floodCountdown > 0 &&
          !gameState.sundalandFlooded &&
          !placingBuilding && (
            <div className="pointer-events-none absolute top-3 inset-x-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-20 flex justify-center">
              <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 px-3.5 py-2 bg-[#0F2433]/95 border border-sky-400/70 rounded-lg shadow-xl text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Waves className="w-4 h-4 text-sky-300 shrink-0 animate-pulse" />
                  <div className="leading-tight">
                    <div className="font-semibold text-sky-100">
                      Banjir Besar Sundaland ·{' '}
                      <span className="font-mono text-[#F5B553]">
                        {gameState.floodCountdown} musim tersisa
                      </span>
                    </div>
                    <div className="text-[11px] text-sky-200/85">
                      {gameState.floodCountdown > 3
                        ? 'Gelombang I segera merendam tepian luar'
                        : gameState.floodCountdown > 1
                        ? 'Gelombang II mengancam dataran rendah dalam'
                        : 'Gelombang III — puncak kenaikan muka laut!'}
                      {' · '}
                      <span className={floodAtRiskCount > 0 ? 'text-rose-300 font-semibold' : 'text-emerald-300'}>
                        {floodAtRiskCount > 0
                          ? `${floodAtRiskCount} bangunan terancam`
                          : 'Semua bangunan aman'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setOverlayMode((m) => (m === 'FLOOD' ? 'NONE' : 'FLOOD'))}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    overlayMode === 'FLOOD'
                      ? 'bg-sky-400 text-[#0A1822] border-sky-300'
                      : 'bg-sky-500/20 hover:bg-sky-500/35 text-sky-100 border-sky-400/60'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{overlayMode === 'FLOOD' ? 'Tutup Zona Banjir' : 'Lihat Zona Banjir'}</span>
                </button>
              </div>
            </div>
          )}

        {/* Live Progress-Tracking Interactive Tutorial */}
        {activePanel === 'NONE' && !gameState.activeEvent && !placingBuilding && (
          <TutorialOverlay
            state={gameState}
            suggestedTile={tutorialTargetTile}
            onFocusTile={(x, y) => handleSelectTile(x, y)}
            onOpenPanel={handleSelectPanel}
            onDismiss={handleToggleTutorial}
          />
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            className={`absolute ${gameState.floodCountdown !== null && gameState.floodCountdown > 0 && !gameState.sundalandFlooded && !placingBuilding ? 'top-20 md:top-16' : 'top-14 md:top-4'} left-3 right-3 md:left-1/2 md:right-auto md:-translate-x-1/2 z-30 px-4 py-2 rounded-md border text-xs font-medium shadow-lg text-center md:text-left ${
              toast.tone === 'ERROR'
                ? 'bg-[#2C1719]/95 border-[#D14949]/70 text-rose-200'
                : toast.tone === 'SUCCESS'
                ? 'bg-[#14281F]/95 border-[#2E9E6B]/70 text-emerald-200'
                : 'bg-[#1C2226]/95 border-[#3A4750] text-slate-100'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Tile Inspector */}
        {selectedTile && activePanel === 'NONE' && !placingBuilding && (
          <TileInspector
            state={gameState}
            coords={selectedTile}
            onClose={() => setSelectedTile(null)}
            onGather={handleGatherTile}
            onOpenHunt={handleOpenHuntFromTile}
            onDemolish={handleDemolish}
            onExplore={handleExploreTile}
            onUpgrade={handleUpgradeBuilding}
            onRepair={handleRepairBuilding}
            onClaimSite={handleClaimSite}
          />
        )}

        {/* Build Drawer */}
        {activePanel === 'BUILD' && (
          <BuildDrawer
            state={gameState}
            selectedBuilding={placingBuilding}
            onSelectBuilding={handleSelectBuildingToPlace}
            onClose={() => setActivePanel('NONE')}
          />
        )}
      </main>

      {/* Bottom Action Dock */}
      <ActionDock
        state={gameState}
        dayProgress={dayProgress}
        timeSpeed={timeSpeed}
        autoPaused={autoPaused}
        activePanel={activePanel}
        availableTechCount={availableTechCount}
        availableDoctrineCount={availableDoctrineCount}
        urgentCaravanCount={urgentCaravanCount}
        faunaCount={faunaCount}
        tutorialHighlight={tutorialDockHighlight}
        onSelectPanel={handleSelectPanel}
        onEndTurn={() => handleEndTurn(false)}
        onChangeTimeMode={handleChangeTimeMode}
        onChangeTimeSpeed={handleChangeTimeSpeed}
      />

      {/* Focused Management Modals */}
      {activePanel === 'HUNT' && (
        <HuntModal
          state={gameState}
          initialTarget={huntInitialTarget}
          lastHuntReport={lastHuntReport}
          onExecuteHunt={handleExecuteHunt}
          onClose={() => handleSelectPanel('NONE')}
        />
      )}

      {activePanel === 'TECH' && (
        <TechTreeModal
          state={gameState}
          onResearch={handleResearchTech}
          onAdoptDoctrine={handleAdoptDoctrine}
          onClose={() => handleSelectPanel('NONE')}
        />
      )}

      {activePanel === 'VOYAGE' && (
        <VoyageModal
          state={gameState}
          banner={voyageBanner}
          onLaunchExpedition={handleLaunchExpedition}
          onClose={() => handleSelectPanel('NONE')}
        />
      )}

      {activePanel === 'BARTER' && (
        <BarterModal
          state={gameState}
          feedbackBanner={barterBanner}
          onExecuteBarter={handleExecuteBarter}
          onFulfillCaravan={handleFulfillCaravan}
          onSendGift={handleSendGift}
          onClose={() => handleSelectPanel('NONE')}
        />
      )}

      {activePanel === 'SURVIVAL' && (
        <SurvivalPanel
          state={gameState}
          projection={projection}
          healMessage={healMessage}
          onHealHerbal={handleHealHerbal}
          onClose={() => handleSelectPanel('NONE')}
        />
      )}

      {/* Historical Event Decision Modal */}
      {gameState.activeEvent && gameState.phase === 'PLAYING' && (
        <EventModal state={gameState} event={gameState.activeEvent} onChoose={handleResolveEvent} />
      )}

      {/* Victory / Game Over Modal */}
      {(gameState.phase === 'VICTORY' || gameState.phase === 'GAME_OVER') && (
        <EndScreen
          state={gameState}
          onContinueEndless={handleContinueEndless}
          onRestart={() => handleStartNew(gameState.difficulty, gameState.identity, false, gameState.timeMode)}
        />
      )}
    </div>
  );
}
