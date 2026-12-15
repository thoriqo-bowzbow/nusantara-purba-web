export type EraId =
  | 'PLEISTOSEN'
  | 'MESOLITIKUM'
  | 'NEOLITIKUM'
  | 'MEGALITIKUM'
  | 'KEDATUAN';

export type Difficulty = 'PENGEMBARA' | 'BERTAHAN' | 'REALISTIS';

export type TimeMode = 'TURN_BASED' | 'REAL_TIME';

export type DayPhase = 'PAGI' | 'SIANG' | 'SORE' | 'MALAM';

export type MapOverlayMode = 'NONE' | 'ZONA' | 'FLOOD' | 'WARMTH' | 'FERTILITY';

export type ZoneId =
  | 'PERUMAHAN'
  | 'LADANG'
  | 'SUNGAI'
  | 'PERBUKITAN'
  | 'RIMBA'
  | 'PESISIR_LAUT';

export type GrandEpochId =
  | 'BERBURU_MERAMU'
  | 'BERCOCOK_TANAM_PERUNDAGIAN'
  | 'PROTO_SEJARAH_KEDATUAN';

export type CouncilRole = 'TETUA' | 'PEMBURU' | 'TABIB' | 'UNDAGI' | 'NAKHODA' | 'PUJANGGA';

export interface WorkerTask {
  x: number;
  y: number;
  kind: 'BUILD' | 'REPAIR' | 'UPGRADE' | 'GATHER' | 'EXPLORE' | 'CLAIM';
  token: number;
}

export type ClanId = 'sangiran' | 'maros' | 'bengawan' | 'sampung';

export type ArchaeologySiteId =
  | 'ceruk_maros'
  | 'bukit_kerang'
  | 'bangkai_stegodon'
  | 'mata_air_belerang';

export type ArtifactId =
  | 'nekara_pejeng'
  | 'kapak_rote'
  | 'arca_pasemah'
  | 'belati_ngandong'
  | 'manik_buni'
  | 'lukisan_leang';

export type DoctrineId =
  | 'berburu_berkelanjutan'
  | 'perburuan_akbar'
  | 'penjaga_pantai'
  | 'pemukim_rimba'
  | 'huma_tebas_bakar'
  | 'subak_gotong_royong'
  | 'perserikatan_undagi'
  | 'pemujaan_leluhur'
  | 'konfederasi_maritim'
  | 'kedatuan_agraris';

export type ExpeditionRouteId =
  | 'suwarnadwipa'
  | 'maluku_purba'
  | 'wallacea'
  | 'nusa_tenggara';

export type VictoryType = 'MONUMEN' | 'MARITIM' | 'LUMBUNG';

export interface TribeIdentity {
  tribeName: string;
  leaderName: string;
  clanId: ClanId;
  bannerColor: string;
}

export interface ClanPreset {
  id: ClanId;
  name: string;
  totemName: string;
  defaultTribeName: string;
  defaultLeaderName: string;
  bannerColor: string;
  traitTitle: string;
  traitSummary: string;
  lore: string;
}

export interface TutorialStepDef {
  step: number;
  category: string;
  title: string;
  summary: string;
  instruction: string;
  details: string[];
  tip: string;
  highlightDock?: 'BUILD' | 'HUNT' | 'TECH' | 'BARTER' | 'END_TURN';
}

export type ResourceKey =
  | 'panganSegar'
  | 'panganAwet'
  | 'kayu'
  | 'batu'
  | 'kulitKain'
  | 'bijihLogam'
  | 'tembikar'
  | 'garam'
  | 'herbal'
  | 'gading'
  | 'pengetahuan';

export type TradeableResourceKey = Exclude<ResourceKey, 'pengetahuan'>;

export type EventCostKey = ResourceKey | 'panganAny';

export type Resources = Record<ResourceKey, number>;

export type BiomeType =
  | 'tundra_es'
  | 'padang_rumput'
  | 'hutan_purba'
  | 'sungai'
  | 'pesisir'
  | 'tambang_batu'
  | 'tanah_vulkanik'
  | 'laut';

export type Elevation = 'laut' | 'rendah' | 'dataran' | 'tinggi';

export type BuildingType =
  | 'api_unggun'
  | 'abris_kulit'
  | 'balai_tabib'
  | 'menara_pantau'
  | 'pengasapan'
  | 'pos_pemburu'
  | 'kemah_penebang'
  | 'jembatan_bambu'
  | 'tambak_garam'
  | 'rumah_panggung'
  | 'lumbung_pangan'
  | 'ladang_padi'
  | 'kandang_ternak'
  | 'saluran_irigasi'
  | 'bengkel_tembikar'
  | 'tambang_galian'
  | 'punden_berundak'
  | 'tungku_perundagian'
  | 'pasar_barter'
  | 'dermaga_barter'
  | 'galangan_cadik'
  | 'benteng_kayu'
  | 'balai_aksara'
  | 'pendopo_kedatuan';

export type FaunaType =
  | 'stegodon'
  | 'banteng'
  | 'rusa'
  | 'babi_hutan'
  | 'harimau';

export type SeasonType =
  | 'DINGIN_SUNDALAND'
  | 'ANGIN_GLASIAL'
  | 'TRANSISI_CAIR'
  | 'MONSUN_BARAT'
  | 'MONSUN_TIMUR'
  | 'PANCAROBA';

export type WeatherType =
  | 'CERAH_DINGIN'
  | 'KABUT_BEKU'
  | 'BADAI_ES'
  | 'CERAH_TROPIS'
  | 'HUJAN_MONSUN'
  | 'BADAI_PETIR'
  | 'KEMARAU_PANJANG'
  | 'ABU_VULKANIK';

export type HuntTactic = 'MENGENDAP' | 'KEPUNG' | 'SERANG_LANGSUNG';

export interface FaunaGroup {
  id: string;
  type: FaunaType;
  count: number;
  alertness: number; // 0-100
}

export interface BuildingInstance {
  type: BuildingType;
  level: number; // 1-3
  condition: number; // 10-100
  builtTurn: number;
}

export interface WorldTile {
  x: number;
  y: number;
  elevation: Elevation;
  biome: BiomeType;
  zone?: ZoneId;
  fertility: number; // 0-100
  resourceAmount: number; // Remaining natural wood/stone/ore
  building: BuildingInstance | null;
  fauna: FaunaGroup | null;
  site: ArchaeologySiteId | null;
  siteClaimed?: boolean;
  explored: boolean;
  floodRisk: boolean; // Lowlands that flood during Banjir Sundaland
}

export interface ArchaeologySiteDef {
  id: ArchaeologySiteId;
  name: string;
  archaeologyTag: string;
  description: string;
  accentColor: string;
  immediateResources: Partial<Resources>;
  immediateHealth?: number;
  grantsArtifact?: ArtifactId;
  passiveSummary: string;
  preferredBiomes: BiomeType[];
}

export interface ArtifactDef {
  id: ArtifactId;
  name: string;
  eraLabel: string;
  region: string;
  sourceLabel: string;
  description: string;
  passiveSummary: string;
  accentColor: string;
}

export interface DoctrineDef {
  id: DoctrineId;
  era: EraId;
  name: string;
  subtitle: string;
  archaeologyRef: string;
  description: string;
  benefits: string[];
  tradeOff?: string;
  accentColor: string;
}

export interface ExpeditionRouteDef {
  id: ExpeditionRouteId;
  name: string;
  region: string;
  description: string;
  crewRequired: number;
  durationTurns: number;
  baseRisk: number; // 0-100 chance of storm hazard
  cost: Partial<Resources>;
  rewards: Partial<Resources>;
  artifactReward: ArtifactId;
  accentColor: string;
}

export interface ActiveExpedition {
  id: string;
  routeId: ExpeditionRouteId;
  crew: number;
  turnsRemaining: number;
  totalTurns: number;
  launchedTurn: number;
}

export interface ExpeditionReport {
  routeId: ExpeditionRouteId;
  routeName: string;
  outcome: 'GEMILANG' | 'SELAMAT' | 'BADAI';
  summary: string;
  artifactFound?: ArtifactId;
}

export interface VictoryCriterion {
  label: string;
  done: boolean;
  detail: string;
}

export interface VictoryPathProgress {
  type: VictoryType;
  title: string;
  subtitle: string;
  epilogue: string;
  accentColor: string;
  percent: number;
  completed: boolean;
  criteria: VictoryCriterion[];
}

export interface PendingEventChain {
  eventId: string;
  triggerTurn: number;
}

export interface EraDefinition {
  id: EraId;
  order: number;
  name: string;
  archaeologyLabel: string;
  periodRange: string;
  description: string;
  climateMode: 'ICE_AGE' | 'HOLOCENE_TRANSITION' | 'TROPICAL';
  unlockTechId?: string;
}

export interface BuildingDefinition {
  type: BuildingType;
  name: string;
  archaeologyNote: string;
  category: 'HUNIAN' | 'PANGAN' | 'PRODUKSI' | 'INFRASTRUKTUR' | 'BUDAYA';
  era: EraId;
  requiredTech?: string;
  cost: Partial<Resources>;
  laborCost: number;
  allowedBiomes: BiomeType[];
  housing: number;
  warmth: number;
  cohesion: number;
  defense: number;
  storageBonus: number;
  spoilageReduction: number; // 0..0.5
  upkeep?: Partial<Resources>;
  production: Partial<Resources>;
  adjacencyTip: string;
  unique?: boolean;
}

export interface TechDefinition {
  id: string;
  name: string;
  archaeologyTerm: string;
  era: EraId;
  cost: number;
  prerequisites: string[];
  summary: string;
  historicalNote: string;
  weaponPower?: number;
  advancesToEra?: EraId;
  unlocksBuildings?: BuildingType[];
}

export interface FaunaDefinition {
  type: FaunaType;
  name: string;
  scientificName: string;
  danger: number; // 1-10
  difficulty: number; // 1-10
  meatYield: number;
  hideYield: number;
  ivoryYield: number;
  knowledgeYield: number;
  minEra: number;
  maxEra: number;
  predator?: boolean;
  description: string;
}

export interface TribeState {
  id: string;
  name: string;
  region: string;
  specialty: string;
  description: string;
  reputation: number; // -100 to 100
  inventory: Record<TradeableResourceKey, number>;
  scarcityMultipliers: Record<TradeableResourceKey, number>;
  urgentRequest?: {
    want: TradeableResourceKey;
    amount: number;
    offer: TradeableResourceKey;
    offerAmount: number;
    turnsLeft: number;
  } | null;
}

export interface HistoricalEventOption {
  id: string;
  label: string;
  description: string;
  costText?: string;
  costs?: Partial<Record<EventCostKey, number>>;
  effectHint: string;
}

export interface ActiveEvent {
  id: string;
  title: string;
  archaeologyTag: string;
  description: string;
  severity: 'INFO' | 'WARNING' | 'MILESTONE';
  options: HistoricalEventOption[];
}

export interface ChronicleEntry {
  id: string;
  turn: number;
  yearLabel: string;
  era: EraId;
  category:
    | 'ERA'
    | 'PERBURUAN'
    | 'BARTER'
    | 'CUACA'
    | 'DESA'
    | 'PERISTIWA'
    | 'PELAYARAN'
    | 'ADAT'
    | 'HIKAYAT';
  text: string;
}

export interface GrandEpochDef {
  id: GrandEpochId;
  roman: string;
  name: string;
  periodLabel: string;
  eras: EraId[];
  summary: string;
  accentColor: string;
}

export interface CouncilMemberDef {
  id: string;
  era: EraId;
  name: string;
  title: string;
  role: CouncilRole;
  accentColor: string;
  generationLabel: string;
  lineageTemplate: string; // Supports {leader} & {tribe}
  bio: string;
}

export interface StoryDialogueLine {
  speakerId: string;
  text: string;
  requiresFlag?: string;
}

export interface StoryChoiceEffect {
  resources?: Partial<Resources>;
  healthDelta?: number;
  warmthDelta?: number;
  cohesionDelta?: number;
  populationDelta?: number;
  injuredDelta?: number;
  reputationAllDelta?: number;
  addFlag?: string;
  addTitle?: string;
  logSummary: string;
}

export interface StoryChoiceDef {
  id: string;
  label: string;
  description: string;
  costText?: string;
  costs?: Partial<Record<EventCostKey, number>>;
  effectHint: string;
  riskHint?: string;
  requiresFlag?: string;
  requiresFlagLabel?: string;
  effect: StoryChoiceEffect;
}

export interface StoryChapterDef {
  id: string;
  era: EraId;
  actNumber: 1 | 2 | 3;
  title: string;
  subtitle: string;
  archaeologyTag: string;
  minTurnsInEra: number;
  prologueLead: string;
  memoryCallouts?: Array<{ flag: string; text: string }>;
  dialogues: StoryDialogueLine[];
  choices: StoryChoiceDef[];
}

export interface StoryLogEntry {
  id: string;
  chapterId: string;
  era: EraId;
  actNumber: 1 | 2 | 3;
  turn: number;
  yearLabel: string;
  title: string;
  choiceLabel: string;
  summary: string;
  legacyFlag?: string;
}

export interface StoryCutscene {
  type: 'PROLOG' | 'EPILOG';
  era: EraId;
  nextEra?: EraId;
  epochId: GrandEpochId;
  headline: string;
  periodLabel: string;
  body: string[];
  highlights: string[];
  earnedTitle?: string;
}

export interface EraTrialCriterion {
  id: string;
  label: string;
  done: boolean;
  detail: string;
}

export interface EraTrialStatus {
  era: EraId;
  title: string;
  subtitle: string;
  passed: boolean;
  completedCount: number;
  totalCount: number;
  criteria: EraTrialCriterion[];
}

export interface StoryState {
  eraEnteredTurn: number;
  activeChapterId: string | null;
  completedChapters: string[];
  legacyFlags: string[];
  titles: string[];
  entries: StoryLogEntry[];
  pendingCutscene: StoryCutscene | null;
  queuedPrologEra: EraId | null;
}

export interface FloatingFeedback {
  id: string;
  tileX: number;
  tileY: number;
  text: string;
  color: string;
  createdAt: number;
}

export interface TurnProjection {
  foodGain: number;
  foodConsumption: number;
  foodSpoilage: number;
  woodNet: number;
  stoneNet: number;
  oreNet: number;
  tembikarNet: number;
  kulitNet: number;
  garamNet: number;
  herbalNet: number;
  knowledgeGain: number;
  housingCapacity: number;
  storageCapacity: number;
  totalDefense: number;
  predatorThreat: number;
  inactiveWoodBuildings: number;
  warmthTarget: number;
  warmthProvided: number;
  cohesionDelta: number;
  healthDelta: number;
}

export interface GameState {
  phase: 'TITLE_MENU' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';
  endlessMode: boolean;
  victoryType?: VictoryType;
  difficulty: Difficulty;
  timeMode: TimeMode;
  identity: TribeIdentity;
  tutorialStep: number; // 0..7 active steps, 8 = completed
  tutorialDismissed: boolean;
  turn: number;
  yearNumeric: number; // negative = SM, positive = M
  era: EraId;
  season: SeasonType;
  weather: WeatherType;
  weatherForecast: WeatherType;
  sundalandFlooded: boolean;
  floodCountdown: number | null; // 5 -> 0 seasonal countdown before full flood
  floodStage: 0 | 1 | 2 | 3; // 0 none, 1 outer rim, 2 inner lowland rim, 3 complete
  volcanicFertilityTurns: number;
  bartersThisTurn: number;
  barteredTribeIdsThisTurn: string[];
  giftedTribeIdsThisTurn: string[];
  resources: Resources;
  population: number;
  injuredCount: number;
  laborAvailable: number;
  laborMax: number;
  health: number; // 0-100
  warmth: number; // 0-100
  cohesion: number; // 0-100
  gridSize: number;
  tiles: WorldTile[];
  unlockedTechs: string[];
  newlyUnlockedBuildings: BuildingType[];
  tribes: TribeState[];
  chronicle: ChronicleEntry[];
  activeEvent: ActiveEvent | null;
  discoveredSites: ArchaeologySiteId[];
  unlockedArtifacts: ArtifactId[];
  activeDoctrines: Partial<Record<EraId, DoctrineId>>;
  activeExpeditions: ActiveExpedition[];
  expeditionsCompleted: number;
  prosperityStreak: number;
  seenEventIds: string[];
  eventFlags: string[];
  pendingEventChain: PendingEventChain | null;
  story: StoryState;
  stats: {
    huntsWon: number;
    bartersCompleted: number;
    buildingsBuilt: number;
    peakPopulation: number;
    floodSurvived: boolean;
  };
  gameOverReason?: string;
}
