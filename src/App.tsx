/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, Waves } from 'lucide-react';
import { ActionDock, ActivePanel } from './components/ActionDock';
import { BarterModal } from './components/BarterModal';
import { BuildDrawer } from './components/BuildDrawer';
import { EndScreen } from './components/EndScreen';
import { EraCutsceneModal } from './components/EraCutsceneModal';
import { EventModal } from './components/EventModal';
import { useCloudSave } from './components/FirebaseProvider';
import { HikayatModal } from './components/HikayatModal';
import { HuntModal } from './components/HuntModal';
import { IsometricCanvas } from './components/IsometricCanvas';
import { LoginScreen } from './components/LoginScreen';
import { StoryChapterModal } from './components/StoryChapterModal';
import { SurvivalPanel } from './components/SurvivalPanel';
import { TechTreeModal } from './components/TechTreeModal';
import { TileInspector } from './components/TileInspector';
import { TitleScreen } from './components/TitleScreen';
import { TopHud } from './components/TopHud';
import { TutorialOverlay } from './components/TutorialOverlay';
import { VoyageModal } from './components/VoyageModal';
import { type CloudSaveRecord, type CloudSaveSlotId } from './game/cloudSave';
import { BUILDING_MAP, TECHNOLOGIES, TUTORIAL_STEPS } from './game/data';
import {
  adoptDoctrine,
  calculateTurnProjection,
  canExploreTile,
  canResearchTech,
  claimArchaeologySite,
  createNewGame,
  demolishBuilding,
  dismissStoryCutscene,
  executeBarterDeal,
  executeHunt,
  exploreTile,
  fulfillUrgentCaravan,
  gatherFromTile,
  getAvailableDoctrineEras,
  getNeighbors,
  healInjuredWithHerbal,
  launchExpedition,
  placeBuilding,
  repairBuilding,
  researchTech,
  resolveHistoricalEvent,
  resolveStoryChapter,
  resolveTurn,
  sendDiplomacyGift,
  START_CENTER,
  STORY_CHAPTER_MAP,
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
  TradeableResourceKey,
  TribeIdentity,
  WorkerTask,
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
    unauthorizedDomain,
    legacyClearedCount,
    setActiveSlotId,
    signInWithGoogle,
    signOutUser,
    refreshCloudSaves,
    saveToCloudSlot,
    deleteCloudSlot,
    markSlotSynced,
  } = useCloudSave();

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>('NONE');
  const [hikayatTab, setHikayatTab] = useState<'LEMBARAN' | 'UJIAN' | 'DEWAN' | null>(null);
  const [tutorialModalOpen, setTutorialModalOpen] = useState(false);
  const [selectedTile, setSelectedTile] = useState<{ x: number; y: number } | null>(null);
  const [placingBuilding, setPlacingBuilding] = useState<BuildingType | null>(null);
  const [huntInitialTarget, setHuntInitialTarget] = useState<{ x: number; y: number } | null>(null);
  const [feedbacks, setFeedbacks] = useState<FloatingFeedback[]>([]);
  const [toast, setToast] = useState<{ text: string; tone: 'INFO' | 'ERROR' | 'SUCCESS' } | null>(null);
  const [muted, setMuted] = useState(false);
  const [ambientMuted, setAmbientMuted] = useState(false);
  const [overlayMode, setOverlayMode] = useState<MapOverlayMode>('NONE');
  const [workerTask, setWorkerTask] = useState<WorkerTask | null>(null);
  const [saveFlash, setSaveFlash] = useState(false);
  const [dayProgress, setDayProgress] = useState(0.08);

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

  const dispatchWorker = useCallback((x: number, y: number, kind: WorkerTask['kind'] = 'GATHER') => {
    setWorkerTask({ x, y, kind, token: Date.now() + Math.random() });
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
    const duration = toast.tone === 'ERROR' ? 6000 : 3400;
    const t = setTimeout(() => setToast(null), duration);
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

  const newBuildingCount = useMemo(() => {
    if (!gameState) return 0;
    return (gameState.newlyUnlockedBuildings ?? []).filter((bType) => {
      const def = BUILDING_MAP[bType];
      if (!def) return false;
      const unlocked = !def.requiredTech || gameState.unlockedTechs.includes(def.requiredTech);
      const alreadyBuiltUnique = Boolean(
        def.unique && gameState.tiles.some((t) => t.building?.type === bType)
      );
      return unlocked && !alreadyBuiltUnique;
    }).length;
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
      // Suggest a nearby explored forest or resource tile near START_CENTER (11,10)
      const forest = gameState.tiles.find(
        (t) =>
          t.explored &&
          !t.building &&
          !t.fauna &&
          (t.biome === 'hutan_purba' || t.biome === 'tundra_es' || t.biome === 'padang_rumput') &&
          Math.abs(t.x - START_CENTER.x) <= 4 &&
          Math.abs(t.y - START_CENTER.y) <= 4
      );
      if (forest) return { x: forest.x, y: forest.y, label: 'Klik & Kumpulkan' };
    }
    if (gameState.tutorialStep === 1) {
      // Suggest an empty buildable tile adjacent to the central campfire START_CENTER (11,10)
      const adj = getNeighbors(
        gameState.tiles,
        START_CENTER.x,
        START_CENTER.y,
        gameState.gridSize
      ).find(
        (t) => t.explored && !t.building && !t.fauna && t.biome !== 'sungai' && t.biome !== 'laut'
      );
      if (adj) return { x: adj.x, y: adj.y, label: 'Bangun Hunian di Sini' };
    }
    if (gameState.tutorialStep === 2) {
      // Suggest a nearby explorable fog tile to teach 24x24 map exploration & zones
      const fogTile = gameState.tiles
        .filter((t) => !t.explored && canExploreTile(gameState, t.x, t.y).ok)
        .sort(
          (a, b) =>
            Math.hypot(a.x - START_CENTER.x, a.y - START_CENTER.y) -
            Math.hypot(b.x - START_CENTER.x, b.y - START_CENTER.y)
        )[0];
      if (fogTile) return { x: fogTile.x, y: fogTile.y, label: 'Jelajahi Kabut' };
    }
    if (gameState.tutorialStep === 3) {
      // Suggest a nearby Rusa herd (safest first hunt) or any explored fauna
      const rusa =
        gameState.tiles.find((t) => t.explored && t.fauna?.type === 'rusa') ??
        gameState.tiles.find((t) => t.explored && Boolean(t.fauna));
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

  // Ensure active gameplay session resets immediately when a user signs out
  useEffect(() => {
    if (authReady && !user && gameState) {
      setGameState(null);
      setActivePanel('NONE');
      setSelectedTile(null);
      setPlacingBuilding(null);
    }
  }, [authReady, gameState, user]);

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
    slotId: CloudSaveSlotId = activeSlotId
  ) => {
    soundFX.eraAdvance();
    const fresh = createNewGame(difficulty, identity, enableTutorial, 'TURN_BASED');
    setActiveSlotId(slotId);
    setGameState(fresh);
    if (user) {
      void saveToCloudSlot(slotId, fresh, { force: true });
    }
    setDayProgress(0.08);
    setActivePanel('NONE');
    setHikayatTab(null);
    setTutorialModalOpen(false);
    setSelectedTile(null);
    setPlacingBuilding(null);
    setLastHuntReport(null);
    setOverlayMode('NONE');
    setWorkerTask(null);
    setBarterBanner(null);
    setVoyageBanner(null);
    setHealMessage(null);
  };

  const handleLoadCloudSave = (record: CloudSaveRecord) => {
    soundFX.eraAdvance();
    const normalized: GameState =
      record.state.timeMode === 'TURN_BASED'
        ? record.state
        : { ...record.state, timeMode: 'TURN_BASED' };
    setActiveSlotId(record.slotId);
    markSlotSynced(record.slotId, normalized);
    setGameState(normalized);
    setDayProgress(0.08);
    setOverlayMode('NONE');
    setWorkerTask(null);
    setVoyageBanner(null);
    setActivePanel('NONE');
    setHikayatTab(null);
    setTutorialModalOpen(false);
    setSelectedTile(null);
    setPlacingBuilding(null);
  };

  const handleSave = () => {
    if (!gameState || !user) return;
    soundFX.click();
    void saveToCloudSlot(activeSlotId, gameState, { force: true }).then((res) => {
      if (res.ok) {
        setSaveFlash(true);
        setTimeout(() => setSaveFlash(false), 1400);
        showToast(
          `Kronik peradaban tersimpan permanen ke Cloud (${activeSlotLabel}).`,
          'SUCCESS'
        );
      } else {
        showToast(
          res.error ?? 'Sinkronisasi ke Cloud gagal. Periksa koneksi lalu coba lagi.',
          'ERROR'
        );
      }
    });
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

  const handleOpenTutorialModal = () => {
    if (!gameState) return;
    soundFX.click();
    if (gameState.tutorialDismissed) {
      setGameState({ ...gameState, tutorialDismissed: false });
    }
    setTutorialModalOpen((open) => !open);
  };

  const handleDismissTutorialBar = () => {
    if (!gameState) return;
    soundFX.click();
    setTutorialModalOpen(false);
    setGameState({ ...gameState, tutorialDismissed: true });
  };

  const handleReturnTitle = () => {
    if (gameState && user) {
      void saveToCloudSlot(activeSlotId, gameState);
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

  const handleSelectTile = useCallback((x: number, y: number) => {
    soundFX.click();
    setSelectedTile({ x, y });
    setActivePanel((prev) => (prev === 'BUILD' ? 'NONE' : prev));
  }, []);

  const handleCancelPlace = useCallback(() => {
    setPlacingBuilding(null);
  }, []);

  const handleSelectBuildingToPlace = (type: BuildingType) => {
    soundFX.click();
    if (gameState?.newlyUnlockedBuildings?.includes(type)) {
      setGameState({
        ...gameState,
        newlyUnlockedBuildings: gameState.newlyUnlockedBuildings.filter((b) => b !== type),
      });
    }
    setPlacingBuilding(type);
    setActivePanel('NONE');
    setSelectedTile(null);
  };

  const handleClearAllNewBuildings = () => {
    if (!gameState || !gameState.newlyUnlockedBuildings?.length) return;
    soundFX.click();
    setGameState({
      ...gameState,
      newlyUnlockedBuildings: [],
    });
  };

  const handlePlaceBuildingOnTile = useCallback(
    (x: number, y: number) => {
      if (!gameState || !placingBuilding) return;
      const res = placeBuilding(gameState, placingBuilding, x, y);
      if (res.error) {
        soundFX.error();
        showToast(res.error, 'ERROR');
        return;
      }
      soundFX.build();
      soundFX.repairHammer();
      dispatchWorker(x, y, 'BUILD');
      const updated = advanceTutorialIf(
        res.state,
        1,
        'Langkah 2 selesai! Hunian berdiri. Sekarang coba jelajahi wilayah berkabut di peta.'
      );
      setGameState(updated);
      if (res.feedback) pushFeedback(res.feedback);
      setPlacingBuilding(null);
      setSelectedTile({ x, y });
      if (updated.phase === 'VICTORY') {
        soundFX.eraAdvance();
      }
    },
    [advanceTutorialIf, dispatchWorker, gameState, placingBuilding, pushFeedback, showToast]
  );

  const handleGatherTile = (x: number, y: number) => {
    if (!gameState) return;
    const res = gatherFromTile(gameState, x, y);
    if (res.error) {
      soundFX.error();
      showToast(res.error, 'ERROR');
      return;
    }
    soundFX.gather();
    dispatchWorker(x, y, 'GATHER');
    const updated = advanceTutorialIf(
      res.state,
      0,
      'Langkah 1 selesai! Sumber daya terkumpul. Sekarang bangun hunian pertamamu.'
    );
    setGameState(updated);
    if (res.feedback) pushFeedback(res.feedback);
  };

  const handleDemolish = (x: number, y: number) => {
    if (!gameState) return;
    soundFX.click();
    const res = demolishBuilding(gameState, x, y);
    setGameState(res.state);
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
    dispatchWorker(x, y, 'EXPLORE');
    const updated = advanceTutorialIf(
      res.state,
      2,
      'Langkah 3 selesai! Wilayah baru terbuka. Sekarang coba berburu fauna purba.'
    );
    setGameState(updated);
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
    dispatchWorker(x, y, 'CLAIM');
    setGameState(res.state);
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
    soundFX.repairHammer();
    dispatchWorker(x, y, 'UPGRADE');
    setGameState(res.state);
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
    soundFX.repairHammer();
    dispatchWorker(x, y, 'REPAIR');
    setGameState(res.state);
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
      3,
      'Langkah 4 selesai! Perburuan dijalankan. Sekarang coba lanjut ke hari berikutnya.'
    );
    setGameState(updated);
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
      5,
      'Langkah 6 selesai! Teknologi baru dikuasai. Sekarang buka Kitab Hikayat di bilah atas.'
    );
    setGameState(updated);
    if (res.state.era === 'MESOLITIKUM' && gameState.era !== 'MESOLITIKUM') {
      showToast('Peringatan! Banjir Besar Sundaland dimulai — pantau zona rawan dalam 5 hari.', 'INFO');
    } else if (res.unlockedBuildings && res.unlockedBuildings.length > 0) {
      const names = res.unlockedBuildings
        .map((bType) => BUILDING_MAP[bType]?.name)
        .filter((name): name is string => Boolean(name));
      if (names.length > 0) {
        showToast(
          `Bangunan baru terbuka di menu Bangun: ${names.join(', ')}!`,
          'SUCCESS'
        );
      }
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
      7,
      'Semua 8 langkah panduan selesai! Peradabanmu siap menaklukkan sejarah Nusantara.'
    );
    setGameState(updated);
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
      7,
      'Semua 8 langkah panduan selesai! Peradabanmu siap menaklukkan sejarah Nusantara.'
    );
    setGameState(updated);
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
      7,
      'Semua 8 langkah panduan selesai! Peradabanmu siap menaklukkan sejarah Nusantara.'
    );
    setGameState(updated);
    setBarterBanner(res.message ?? 'Bingkisan diplomasi terkirim.');
    if (updated.phase === 'VICTORY') soundFX.eraAdvance();
  };

  const handleHealHerbal = () => {
    if (!gameState) return;
    const res = healInjuredWithHerbal(gameState);
    soundFX.click();
    setGameState(res.state);
    setHealMessage(res.message);
  };

  const handleEndTurn = useCallback(() => {
    if (!gameState) return;
    soundFX.endTurn();
    setPlacingBuilding(null);
    setActivePanel('NONE');
    const res = resolveTurn(gameState);
    const updated = advanceTutorialIf(
      res.state,
      4,
      'Langkah 5 selesai! Hari baru dimulai dan tenaga pulih. Sekarang buka Ilmu & Adat.'
    );
    setDayProgress(0.08);
    setGameState(updated);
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
    if (updated.story?.activeChapterId && updated.story.activeChapterId !== gameState.story?.activeChapterId) {
      soundFX.storyChime();
    }
    if (updated.phase === 'VICTORY' && gameState.phase !== 'VICTORY') {
      soundFX.eraAdvance();
    }
  }, [advanceTutorialIf, gameState, pushFeedback, showToast]);

  // Siklus Per Hari: petakan sisa tenaga harian ke Pagi (0.08) -> Siang -> Sore -> Malam (0.86)
  useEffect(() => {
    if (!gameState) return;
    const spentRatio = 1 - gameState.laborAvailable / Math.max(1, gameState.laborMax);
    const mapped = Math.min(0.86, Math.max(0.08, 0.08 + spentRatio * 0.78));
    setDayProgress(mapped);
  }, [gameState?.laborAvailable, gameState?.laborMax, gameState?.turn]);

  const handleResolveEvent = (optionId: string) => {
    if (!gameState) return;
    soundFX.click();
    const next = resolveHistoricalEvent(gameState, optionId);
    setGameState(next);
  };

  const handleDismissCutscene = () => {
    if (!gameState) return;
    soundFX.storyChime();
    const next = dismissStoryCutscene(gameState);
    setGameState(next);
  };

  const handleResolveStoryChapter = (choiceId: string) => {
    if (!gameState) return;
    const res = resolveStoryChapter(gameState, choiceId);
    if (res.state === gameState) {
      soundFX.error();
      showToast(res.message, 'ERROR');
      return;
    }
    soundFX.storyChime();
    setGameState(res.state);
    if (res.message) showToast(res.message, 'SUCCESS');
  };

  const handleOpenHikayat = (tab: 'LEMBARAN' | 'UJIAN' | 'DEWAN' = 'LEMBARAN') => {
    soundFX.click();
    setActivePanel('NONE');
    setPlacingBuilding(null);
    setTutorialModalOpen(false);
    if (gameState && !gameState.tutorialDismissed && gameState.tutorialStep === 6) {
      const updated = advanceTutorialIf(
        gameState,
        6,
        'Langkah 7 selesai! Kitab Hikayat dibuka. Terakhir, jalin barter dengan suku tetangga.'
      );
      setGameState(updated);
    }
    setHikayatTab(tab);
  };

  const handleContinueEndless = () => {
    if (!gameState) return;
    soundFX.click();
    const next: GameState = { ...gameState, phase: 'PLAYING', endlessMode: true };
    setGameState(next);
  };

  // Dedicated Google Login Screen before entering Lobby or Gameplay
  if (!user) {
    return (
      <LoginScreen
        authReady={authReady}
        authBusy={authBusy}
        error={cloudError}
        unauthorizedDomain={unauthorizedDomain}
        onSignInGoogle={signInWithGoogle}
      />
    );
  }

  // Signed-in Lobby & Cloud Save Slots Screen
  if (!gameState || !projection) {
    return (
      <TitleScreen
        user={user}
        authBusy={authBusy}
        cloudLoading={cloudLoading}
        cloudSaves={cloudSaves}
        activeSlotId={activeSlotId}
        cloudError={cloudError}
        legacyClearedCount={legacyClearedCount}
        onSelectCloudSlot={setActiveSlotId}
        onSignOut={signOutUser}
        onRefreshCloud={refreshCloudSaves}
        onLoadCloudSave={handleLoadCloudSave}
        onDeleteCloudSave={deleteCloudSlot}
        onStartNew={handleStartNew}
      />
    );
  }

  const pendingCutscene = gameState.story?.pendingCutscene ?? null;
  const activeStoryChapter =
    gameState.story?.activeChapterId ? STORY_CHAPTER_MAP[gameState.story.activeChapterId] ?? null : null;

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
        cloudSaving={syncStatus === 'SAVING'}
        activeSlotLabel={activeSlotLabel}
        onToggleMute={handleToggleMute}
        onToggleAmbient={handleToggleAmbient}
        onToggleTutorial={handleOpenTutorialModal}
        onOpenHikayat={handleOpenHikayat}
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
          onCancelPlace={handleCancelPlace}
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
                        {gameState.floodCountdown} hari tersisa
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

        {/* Live Progress-Tracking Interactive Tutorial (Slim Top-Center Bar + Centered Guide Modal) */}
        {activePanel === 'NONE' &&
          !gameState.activeEvent &&
          !pendingCutscene &&
          !activeStoryChapter &&
          !placingBuilding && (
            <TutorialOverlay
              state={gameState}
              modalOpen={tutorialModalOpen}
              floodBannerActive={Boolean(
                gameState.floodCountdown !== null &&
                  gameState.floodCountdown > 0 &&
                  !gameState.sundalandFlooded
              )}
              suggestedTile={tutorialTargetTile}
              onFocusTile={handleSelectTile}
              onOpenPanel={handleSelectPanel}
              onOpenHikayat={handleOpenHikayat}
              onOpenModal={() => setTutorialModalOpen(true)}
              onCloseModal={() => setTutorialModalOpen(false)}
              onDismiss={handleDismissTutorialBar}
            />
          )}

        {/* Toast Notification */}
        {toast && (
          <div
            className={`absolute ${
              gameState.floodCountdown !== null &&
              gameState.floodCountdown > 0 &&
              !gameState.sundalandFlooded &&
              !placingBuilding
                ? 'top-28 sm:top-24'
                : !gameState.tutorialDismissed && !tutorialModalOpen
                ? 'top-16'
                : 'top-4'
            } left-3 right-3 md:left-1/2 md:right-auto md:-translate-x-1/2 z-30 px-4 py-2 rounded-md border text-xs font-medium shadow-lg text-center md:text-left ${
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
            onClearAllNewBuildings={handleClearAllNewBuildings}
            onClose={() => setActivePanel('NONE')}
          />
        )}
      </main>

      {/* Bottom Action Dock */}
      <ActionDock
        state={gameState}
        dayProgress={dayProgress}
        activePanel={activePanel}
        newBuildingCount={newBuildingCount}
        availableTechCount={availableTechCount}
        availableDoctrineCount={availableDoctrineCount}
        urgentCaravanCount={urgentCaravanCount}
        faunaCount={faunaCount}
        tutorialHighlight={tutorialDockHighlight}
        onSelectPanel={handleSelectPanel}
        onEndTurn={handleEndTurn}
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
          onOpenHikayat={handleOpenHikayat}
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

      {/* Kitab Hikayat 3-Tab Archive Modal */}
      {hikayatTab && gameState.phase === 'PLAYING' && (
        <HikayatModal
          state={gameState}
          initialTab={hikayatTab}
          onClose={() => setHikayatTab(null)}
        />
      )}

      {/* Priority 1: Atmospheric Prolog / Epilog Era Cutscene */}
      {pendingCutscene && gameState.phase === 'PLAYING' && (
        <EraCutsceneModal
          cutscene={pendingCutscene}
          tribeName={gameState.identity.tribeName}
          onContinue={handleDismissCutscene}
        />
      )}

      {/* Priority 2: Serialized Long Story Chapter (Sidang Dewan) */}
      {!pendingCutscene && activeStoryChapter && gameState.phase === 'PLAYING' && (
        <StoryChapterModal
          state={gameState}
          chapter={activeStoryChapter}
          onChoose={handleResolveStoryChapter}
        />
      )}

      {/* Priority 3: Historical Event Decision Modal */}
      {!pendingCutscene && !activeStoryChapter && gameState.activeEvent && gameState.phase === 'PLAYING' && (
        <EventModal state={gameState} event={gameState.activeEvent} onChoose={handleResolveEvent} />
      )}

      {/* Victory / Game Over Modal */}
      {(gameState.phase === 'VICTORY' || gameState.phase === 'GAME_OVER') && (
        <EndScreen
          state={gameState}
          onContinueEndless={handleContinueEndless}
          onRestart={() => handleStartNew(gameState.difficulty, gameState.identity, false)}
        />
      )}
    </div>
  );
}
