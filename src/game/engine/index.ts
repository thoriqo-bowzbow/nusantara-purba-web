// Public facade re-exporting all modular Nusantara Purba engine domains & v2 content helpers.

export {
  ARCHAEOLOGY_SITE_MAP,
  ARCHAEOLOGY_SITES,
  ARTIFACT_MAP,
  ARTIFACTS,
  BUILDING_LEVEL_NAMES,
  DOCTRINE_MAP,
  DOCTRINES,
  EXPEDITION_ROUTE_MAP,
  EXPEDITION_ROUTES,
  getBuildingDisplayName,
  VICTORY_META,
} from '../content';
export {
  BARTER_LABOR_COST,
  BASE_STORAGE_CAPACITY,
  FLOOD_COUNTDOWN_TURNS,
  formatYear,
  getConditionMultiplier,
  getCrewAtSea,
  getDayPhase,
  getEffectiveLaborMax,
  getFertilityMultiplier,
  getLevelMultiplier,
  getMaxBartersPerTurn,
  getNeighbors,
  getRepTier,
  getTile,
  getWeaponPower,
  GRID_SIZE,
  MAX_BARTERS_PER_TURN,
  MAX_BUILDING_LEVEL,
  MIN_BARTER_VALUE_FOR_BONUS,
  nextId,
  START_CENTER,
} from './core';
export {
  COUNCIL_MAP,
  COUNCIL_MEMBERS,
  ERA_PROLOG_SCRIPTS,
  ERA_TO_GRAND_EPOCH,
  GRAND_EPOCH_MAP,
  GRAND_EPOCHS,
  interpolateStoryText,
  STORY_CHAPTER_MAP,
  STORY_CHAPTERS,
  ZONE_META,
} from '../storyData';
export {
  buildEpilogCutscene,
  buildPrologCutscene,
  canAdvanceFromEra,
  canAffordStoryChoice,
  createInitialStoryState,
  dismissStoryCutscene,
  evaluateEraTrial,
  getEraChapters,
  getEraCouncilWithLineage,
  getNextPendingChapter,
  maybeTriggerStoryChapter,
  resolveStoryChapter,
} from './story';
export {
  applySundalandFlood,
  applySundalandFloodWave,
  buildFloodCompleteEvent,
  createNewGame,
  generateWorld,
} from './worldGen';
export {
  adoptDoctrine,
  canAdoptDoctrine,
  getAvailableDoctrineEras,
  getDoctrinesForEra,
  hasDoctrine,
} from './doctrines';
export {
  evaluateVictory,
  getVictoryProgress,
  LUMBUNG_COHESION_TARGET,
  LUMBUNG_FOOD_TARGET,
  LUMBUNG_POP_TARGET,
  LUMBUNG_STREAK_TARGET,
  MARITIM_EXPEDITION_TARGET,
  MARITIM_REP_TARGET,
  meetsLumbungConditionsNow,
  MONUMEN_HERITAGE_TARGET,
} from './victory';
export {
  canClaimArchaeologySite,
  canExploreTile,
  canPlaceBuilding,
  canUpgradeBuilding,
  claimArchaeologySite,
  demolishBuilding,
  exploreTile,
  gatherFromTile,
  getBuildingRepairCost,
  getBuildingUpgradeCost,
  getPlacementAdjacencyNotes,
  getStorageCapacity,
  healInjuredWithHerbal,
  placeBuilding,
  repairBuilding,
  upgradeBuilding,
} from './village';
export {
  canLaunchExpedition,
  FLEETS_PER_DOCK,
  getDockCount,
  getExpeditionEffectiveRisk,
  getMaxConcurrentExpeditions,
  hasActiveDock,
  hasShipyard,
  launchExpedition,
  MAX_CONCURRENT_EXPEDITIONS,
  resolveExpeditionsForTurn,
} from './expeditions';
export { calculateHuntOdds, executeHunt } from './hunting';
export {
  estimateGiftRepBoost,
  evaluateBarterDeal,
  executeBarterDeal,
  fulfillUrgentCaravan,
  getGiftAmount,
  getTribeItemValuation,
  getTribeTradeSpread,
  getWeatherBarterMod,
  sendDiplomacyGift,
} from './barter';
export { canResearchTech, researchTech } from './tech';
export {
  canAffordEventOption,
  CHAIN_EVENTS,
  ERA_EVENTS,
  maybeGenerateEvent,
  resolveHistoricalEvent,
  TOTAL_ERA_EVENT_COUNT,
} from './events';
export {
  calculateTurnProjection,
  computePredatorThreat,
  computeVillageSimulation,
  resolveTurn,
  rollWeatherAndSeason,
} from './economy';
export type { BuildingTickEntry } from './economy';
export { validateAndHydrateGameState } from './save';
