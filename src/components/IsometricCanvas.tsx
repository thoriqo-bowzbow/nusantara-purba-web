import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Layers, LocateFixed, Map as MapIcon, X, ZoomIn, ZoomOut } from 'lucide-react';
import { BUILDING_MAP, FAUNA_DATA } from '../game/data';
import {
  canExploreTile,
  canPlaceBuilding,
  getPlacementAdjacencyNotes,
  getTile,
  START_CENTER,
  ZONE_META,
} from '../game/engine';
import {
  drawBuildingSprite,
  drawFaunaSprite,
  drawIsoTile,
  drawOutriggerBoatSprite,
  drawRepairScaffolding,
  drawSiteSprite,
  drawVillagerSprite,
  isoToScreen,
  screenToIso,
  TILE_H,
  TILE_W,
  VillagerSpriteOptions,
} from '../game/pixelSprites';
import { soundFX } from '../game/sound';
import {
  BuildingType,
  FloatingFeedback,
  GameState,
  MapOverlayMode,
  WorkerTask,
  WorldTile,
  ZoneId,
} from '../game/types';

interface IsometricCanvasProps {
  state: GameState;
  dayProgress?: number; // 0..1 (Pagi -> Siang -> Sore -> Malam)
  selectedTile: { x: number; y: number } | null;
  placingBuilding: BuildingType | null;
  tutorialTargetTile?: { x: number; y: number; label: string } | null;
  feedbacks: FloatingFeedback[];
  hideMobileControls?: boolean;
  onSelectTile: (x: number, y: number) => void;
  onPlaceBuilding: (x: number, y: number) => void;
  onCancelPlace: () => void;
  interactive?: boolean;
  overlayMode?: MapOverlayMode;
  onChangeOverlay?: (mode: MapOverlayMode) => void;
  workerTask?: WorkerTask | null;
}

type VillagerLifeState =
  | 'INSIDE_HOME'
  | 'LEAVING_HOME'
  | 'WALKING'
  | 'WORKING'
  | 'REPAIRING'
  | 'CARRYING'
  | 'GOING_HOME';

interface VillagerAgent {
  id: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  phase: number;
  path: Array<{ x: number; y: number }>;
  lifeState: VillagerLifeState;
  stateUntil: number;
  homeTile: { x: number; y: number } | null;
  workTile: { x: number; y: number } | null;
  activeTool: VillagerSpriteOptions['tool'];
  facingLeft: boolean;
  alpha: number;
  dispatched: boolean;
  repairTarget: { x: number; y: number; startedAt: number; until: number } | null;
  workSparkUntil: number;
  isNightGuard: boolean;
}

const OVERLAY_OPTIONS: Array<{ id: MapOverlayMode; label: string }> = [
  { id: 'NONE', label: 'Normal' },
  { id: 'ZONA', label: 'Zona' },
  { id: 'FLOOD', label: 'Banjir' },
  { id: 'WARMTH', label: 'Hangat' },
  { id: 'FERTILITY', label: 'Kesuburan' },
];

const HOME_BUILDINGS = new Set<BuildingType>(['abris_kulit', 'rumah_panggung']);
const GUARD_BUILDINGS = new Set<BuildingType>(['api_unggun', 'menara_pantau', 'benteng_kayu']);
const DROP_BUILDINGS = new Set<BuildingType>(['lumbung_pangan', 'api_unggun', 'pasar_barter']);

const START_SCREEN = isoToScreen(START_CENTER.x, START_CENTER.y);
const DEFAULT_CAM_X = -START_SCREEN.sx;
const DEFAULT_CAM_Y = -START_SCREEN.sy;

const MINIMAP_BIOME_COLOR: Record<WorldTile['biome'], string> = {
  laut: '#144B68',
  sungai: '#2D8CB2',
  pesisir: '#C7AC76',
  padang_rumput: '#4F8B46',
  hutan_purba: '#2C5E32',
  tundra_es: '#78928C',
  tanah_vulkanik: '#5D4E46',
  tambang_batu: '#7B838A',
};

function toolForBuilding(bType?: BuildingType): VillagerSpriteOptions['tool'] {
  if (!bType) return undefined;
  if (bType === 'kemah_penebang' || bType === 'galangan_cadik') return 'AXE';
  if (bType === 'ladang_padi' || bType === 'kandang_ternak' || bType === 'saluran_irigasi') return 'HOE';
  if (bType === 'pos_pemburu' || bType === 'menara_pantau' || bType === 'benteng_kayu') return 'SPEAR';
  if (
    bType === 'tambang_galian' ||
    bType === 'tungku_perundagian' ||
    bType === 'bengkel_tembikar' ||
    bType === 'jembatan_bambu'
  ) {
    return 'HAMMER';
  }
  return undefined;
}

function clampCamera(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(-860, Math.min(860, x)),
    y: Math.max(-820, Math.min(120, y)),
  };
}

function isWalkableLand(tile: WorldTile | undefined): tile is WorldTile {
  if (!tile || !tile.explored || tile.biome === 'laut') return false;
  if (tile.biome === 'sungai') {
    return tile.building?.type === 'jembatan_bambu';
  }
  return true;
}

function findLandPath(
  tiles: WorldTile[],
  gridSize: number,
  startX: number,
  startY: number,
  rawGoalX: number,
  rawGoalY: number
): Array<{ x: number; y: number }> {
  const sx = Math.max(0, Math.min(gridSize - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(gridSize - 1, Math.round(startY)));
  let gx = Math.max(0, Math.min(gridSize - 1, Math.round(rawGoalX)));
  let gy = Math.max(0, Math.min(gridSize - 1, Math.round(rawGoalY)));

  if (!isWalkableLand(getTile(tiles, gx, gy, gridSize))) {
    let best: { x: number; y: number; dist: number } | null = null;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const cand = getTile(tiles, gx + dx, gy + dy, gridSize);
        if (!isWalkableLand(cand)) continue;
        const d = Math.hypot(dx, dy) + Math.hypot(cand.x - sx, cand.y - sy) * 0.05;
        if (!best || d < best.dist) best = { x: cand.x, y: cand.y, dist: d };
      }
    }
    if (!best) return [];
    gx = best.x;
    gy = best.y;
  }

  if (sx === gx && sy === gy) return [{ x: gx, y: gy }];

  const key = (x: number, y: number) => y * gridSize + x;
  const startKey = key(sx, sy);
  const goalKey = key(gx, gy);
  const visited = new Set<number>([startKey]);
  const parent = new Map<number, number>();
  const queue: Array<{ x: number; y: number }> = [{ x: sx, y: sy }];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const ck = key(cur.x, cur.y);
    if (ck === goalKey) {
      found = true;
      break;
    }
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
      const nk = key(nx, ny);
      if (visited.has(nk)) continue;
      if (!isWalkableLand(getTile(tiles, nx, ny, gridSize))) continue;
      visited.add(nk);
      parent.set(nk, ck);
      queue.push({ x: nx, y: ny });
    }
  }

  if (!found) return [];
  const out: Array<{ x: number; y: number }> = [];
  let trace: number | undefined = goalKey;
  while (trace !== undefined && trace !== startKey) {
    out.push({ x: trace % gridSize, y: Math.floor(trace / gridSize) });
    trace = parent.get(trace);
  }
  out.reverse();
  return out;
}

function drawTileDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  fillStyle?: string,
  strokeStyle?: string,
  lineWidth = 1.2
) {
  const hw = TILE_W / 2 - 1;
  const hh = TILE_H / 2 - 0.5;
  ctx.beginPath();
  ctx.moveTo(cx, topY - hh);
  ctx.lineTo(cx + hw, topY);
  ctx.lineTo(cx, topY + hh);
  ctx.lineTo(cx - hw, topY);
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function buildSeaRoute(
  tiles: WorldTile[],
  gridSize: number,
  start: WorldTile,
  maxSteps = 5
): Array<{ x: number; y: number }> {
  const route: Array<{ x: number; y: number }> = [{ x: start.x, y: start.y }];
  const used = new Set<string>([`${start.x},${start.y}`]);
  const dirs = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  let cur = start;
  for (let step = 0; step < maxSteps; step++) {
    const offset = (start.x + start.y + step) % 4;
    let nextTile: WorldTile | undefined;
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = dirs[(offset + i) % 4];
      const cand = getTile(tiles, cur.x + dx, cur.y + dy, gridSize);
      if (cand && cand.explored && cand.biome === 'laut' && !used.has(`${cand.x},${cand.y}`)) {
        nextTile = cand;
        break;
      }
    }
    if (!nextTile) break;
    used.add(`${nextTile.x},${nextTile.y}`);
    route.push({ x: nextTile.x, y: nextTile.y });
    cur = nextTile;
  }
  return route;
}

interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface LightEmitter {
  x: number;
  y: number;
  sx: number;
  sy: number;
  radius: number;
  strength: number;
}

interface DerivedWorldCache {
  buildingTiles: WorldTile[];
  walkableTiles: WorldTile[];
  damagedBuildings: WorldTile[];
  dropBuildings: WorldTile[];
  guardBuildings: WorldTile[];
  lightTiles: LightEmitter[];
  footpathMask: Uint8Array;
  explorableMask: Uint8Array;
  warmMask: Uint8Array;
  placementMask: Uint8Array;
  boatRoutes: Array<Array<{ x: number; y: number }>>;
  zoneCentroids: Array<{ zone: ZoneId; sx: number; sy: number }>;
  minimapCache: HTMLCanvasElement | null;
}

const HALF_TILE_W = TILE_W / 2;
const HALF_TILE_H = TILE_H / 2;

const EMPTY_DERIVED: DerivedWorldCache = {
  buildingTiles: [],
  walkableTiles: [],
  damagedBuildings: [],
  dropBuildings: [],
  guardBuildings: [],
  lightTiles: [],
  footpathMask: new Uint8Array(0),
  explorableMask: new Uint8Array(0),
  warmMask: new Uint8Array(0),
  placementMask: new Uint8Array(0),
  boatRoutes: [],
  zoneCentroids: [],
  minimapCache: null,
};

export const IsometricCanvas: React.FC<IsometricCanvasProps> = React.memo(({
  state,
  dayProgress = 0.28,
  selectedTile,
  placingBuilding,
  tutorialTargetTile = null,
  feedbacks,
  hideMobileControls = false,
  onSelectTile,
  onPlaceBuilding,
  onCancelPlace,
  interactive = true,
  overlayMode = 'NONE',
  onChangeOverlay,
  workerTask = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapDraggingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [minimapOpenMobile, setMinimapOpenMobile] = useState(false);

  const getIdealZoom = () => {
    const w = containerRef.current?.clientWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
    if (w < 480) return 0.78;
    if (w < 860) return 0.94;
    return 1.12;
  };

  // Camera centered on START_CENTER (11,10)
  const cameraRef = useRef({ x: DEFAULT_CAM_X, y: DEFAULT_CAM_Y, zoom: 1.05 });
  const [zoomDisplay, setZoomDisplay] = useState(105);
  const lastZoomDisplayRef = useRef(105);
  const updateZoomDisplay = useCallback((zoom: number) => {
    const rounded = Math.round(zoom * 100);
    if (rounded !== lastZoomDisplayRef.current) {
      lastZoomDisplayRef.current = rounded;
      setZoomDisplay(rounded);
    }
  }, []);
  const canvasSizeRef = useRef({ width: 0, height: 0 });
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, camX: 0, camY: 0 });
  const pinchRef = useRef<{
    active: boolean;
    initialDist: number;
    initialZoom: number;
    midX: number;
    midY: number;
    camX: number;
    camY: number;
  }>({ active: false, initialDist: 0, initialZoom: 1, midX: 0, midY: 0, camX: 0, camY: 0 });
  const hoverTileRef = useRef<{ x: number; y: number } | null>(null);
  const [overlayMenuOpen, setOverlayMenuOpen] = useState(false);
  const [previewTile, setPreviewTile] = useState<{ x: number; y: number } | null>(null);
  const previewTileRef = useRef<{ x: number; y: number } | null>(null);
  previewTileRef.current = previewTile;
  const [hoverPlacementInfo, setHoverPlacementInfo] = useState<{
    valid: boolean;
    reason?: string;
    notes: string[];
  } | null>(null);

  // Set device-appropriate default zoom on initial mount
  useEffect(() => {
    const z = getIdealZoom();
    cameraRef.current = { x: DEFAULT_CAM_X, y: DEFAULT_CAM_Y, zoom: z };
    updateZoomDisplay(z);
  }, [updateZoomDisplay]);

  // Observe container dimensions without per-frame layout reflows
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const syncSize = () => {
      canvasSizeRef.current = { width: el.clientWidth, height: el.clientHeight };
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          canvasSizeRef.current = {
            width: Math.round(entry.contentRect.width),
            height: Math.round(entry.contentRect.height),
          };
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, []);

  // Reset tap preview whenever placement mode changes
  useEffect(() => {
    setPreviewTile(null);
    setHoverPlacementInfo(null);
  }, [placingBuilding]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const dayProgressRef = useRef(dayProgress);
  dayProgressRef.current = dayProgress;
  const smoothDayRef = useRef(dayProgress);
  const selectedRef = useRef(selectedTile);
  selectedRef.current = selectedTile;
  const placingRef = useRef(placingBuilding);
  placingRef.current = placingBuilding;
  const tutorialTargetRef = useRef(tutorialTargetTile);
  tutorialTargetRef.current = tutorialTargetTile;
  const feedbacksRef = useRef(feedbacks);
  feedbacksRef.current = feedbacks;
  const overlayRef = useRef<MapOverlayMode>(overlayMode);
  overlayRef.current = overlayMode;
  const lastThunderRef = useRef(0);

  const villagersRef = useRef<VillagerAgent[]>([]);
  const particlesRef = useRef<WeatherParticle[]>([]);
  const derivedRef = useRef<DerivedWorldCache>(EMPTY_DERIVED);
  const minimapCacheRef = useRef<HTMLCanvasElement | null>(null);

  // Precompute static per-turn world masks, building buckets, boat routes, zone labels & minimap bitmap
  useEffect(() => {
    const gs = state.gridSize;
    const total = gs * gs;
    const buildingTiles: WorldTile[] = [];
    const walkableTiles: WorldTile[] = [];
    const damagedBuildings: WorldTile[] = [];
    const dropBuildings: WorldTile[] = [];
    const guardBuildings: WorldTile[] = [];
    const lightTiles: LightEmitter[] = [];
    const footpathMask = new Uint8Array(total);
    const explorableMask = new Uint8Array(total);
    const warmMask = new Uint8Array(total);
    const placementMask = new Uint8Array(total);
    const seaTiles: WorldTile[] = [];
    const zoneAccum = new Map<ZoneId, { sx: number; sy: number; count: number }>();
    let hasDock = false;

    for (let i = 0; i < state.tiles.length; i++) {
      const t = state.tiles[i];
      const idx = t.y * gs + t.x;

      if (isWalkableLand(t)) {
        walkableTiles.push(t);
        if (t.building) {
          buildingTiles.push(t);
          if (t.building.condition < 80) damagedBuildings.push(t);
          if (DROP_BUILDINGS.has(t.building.type)) dropBuildings.push(t);
          if (GUARD_BUILDINGS.has(t.building.type)) guardBuildings.push(t);

          // Mark cardinal footpaths adjacent to buildings
          if (t.x + 1 < gs) footpathMask[t.y * gs + (t.x + 1)] = 1;
          if (t.x - 1 >= 0) footpathMask[t.y * gs + (t.x - 1)] = 1;
          if (t.y + 1 < gs) footpathMask[(t.y + 1) * gs + t.x] = 1;
          if (t.y - 1 >= 0) footpathMask[(t.y - 1) * gs + t.x] = 1;
        }
      }

      if (!t.explored) {
        if (interactive && canExploreTile(state, t.x, t.y).ok) {
          explorableMask[idx] = 1;
        }
        continue;
      }

      if (t.biome === 'laut') {
        seaTiles.push(t);
      }

      if (t.zone) {
        const elevOffset =
          t.elevation === 'tinggi' ? -5 : t.elevation === 'laut' ? 4 : t.elevation === 'rendah' ? 2 : 0;
        const sx = (t.x - t.y) * HALF_TILE_W;
        const sy = (t.x + t.y) * HALF_TILE_H + elevOffset;
        const acc = zoneAccum.get(t.zone);
        if (acc) {
          acc.sx += sx;
          acc.sy += sy;
          acc.count += 1;
        } else {
          zoneAccum.set(t.zone, { sx, sy, count: 1 });
        }
      }

      if (t.building) {
        const bType = t.building.type;
        if (bType === 'dermaga_barter' || bType === 'galangan_cadik') {
          hasDock = true;
        }
        const lightRadius =
          bType === 'api_unggun'
            ? 70
            : bType === 'tungku_perundagian'
            ? 62
            : bType === 'pendopo_kedatuan' || bType === 'balai_aksara'
            ? 72
            : bType === 'rumah_panggung' ||
              bType === 'abris_kulit' ||
              bType === 'pengasapan' ||
              bType === 'bengkel_tembikar' ||
              bType === 'balai_tabib' ||
              bType === 'menara_pantau' ||
              bType === 'pasar_barter'
            ? 48
            : 0;
        if (lightRadius > 0) {
          lightTiles.push({
            x: t.x,
            y: t.y,
            sx: (t.x - t.y) * HALF_TILE_W,
            sy: (t.x + t.y) * HALF_TILE_H,
            radius: lightRadius,
            strength: bType === 'api_unggun' || bType === 'tungku_perundagian' ? 0.44 : 0.30,
          });
        }

        if (overlayMode === 'WARMTH') {
          const def = BUILDING_MAP[bType];
          const woodUpkeep = def.upkeep?.kayu ?? 0;
          if (def.warmth > 0 && (woodUpkeep === 0 || state.resources.kayu > 0)) {
            for (let dy = -2; dy <= 2; dy++) {
              for (let dx = -2; dx <= 2; dx++) {
                if (Math.abs(dx) + Math.abs(dy) > 2) continue;
                const nx = t.x + dx;
                const ny = t.y + dy;
                if (nx >= 0 && ny >= 0 && nx < gs && ny < gs) {
                  warmMask[ny * gs + nx] = 1;
                }
              }
            }
          }
        }
      } else if (interactive && placingBuilding) {
        if (canPlaceBuilding(state, placingBuilding, t.x, t.y).ok) {
          const hasBonus = getPlacementAdjacencyNotes(state, placingBuilding, t.x, t.y).length > 0;
          placementMask[idx] = hasBonus ? 2 : 1;
        }
      }
    }

    const boatRoutes: Array<Array<{ x: number; y: number }>> = [];
    if (hasDock && seaTiles.length > 0) {
      const boatCount = Math.min(10, Math.max(1, 1 + (state.activeExpeditions?.length ?? 0)));
      for (let i = 0; i < boatCount; i++) {
        const seed = seaTiles[Math.floor(((i + 0.5) / boatCount) * seaTiles.length)];
        boatRoutes.push(buildSeaRoute(state.tiles, gs, seed, 6));
      }
    }

    const zoneCentroids: Array<{ zone: ZoneId; sx: number; sy: number }> = [];
    for (const [zone, acc] of zoneAccum.entries()) {
      if (acc.count >= 3) {
        zoneCentroids.push({
          zone,
          sx: Math.round(acc.sx / acc.count),
          sy: Math.round(acc.sy / acc.count - 14),
        });
      }
    }

    // Pre-render static 120x120 minimap layer offscreen whenever tiles change
    let miniCache = minimapCacheRef.current;
    if (interactive && typeof document !== 'undefined') {
      if (!miniCache) {
        miniCache = document.createElement('canvas');
        miniCache.width = 120;
        miniCache.height = 120;
        minimapCacheRef.current = miniCache;
      }
      const mCtx = miniCache.getContext('2d');
      if (mCtx) {
        const mw = miniCache.width;
        const mh = miniCache.height;
        const cell = mw / gs;
        mCtx.fillStyle = '#0D1318';
        mCtx.fillRect(0, 0, mw, mh);
        for (let i = 0; i < state.tiles.length; i++) {
          const t = state.tiles[i];
          const pxX = Math.floor(t.x * cell);
          const pxY = Math.floor(t.y * cell);
          const pxS = Math.ceil(cell);
          if (!t.explored) {
            mCtx.fillStyle = '#18232A';
            mCtx.fillRect(pxX, pxY, pxS, pxS);
            continue;
          }
          mCtx.fillStyle = MINIMAP_BIOME_COLOR[t.biome];
          mCtx.fillRect(pxX, pxY, pxS, pxS);
          if (t.building) {
            mCtx.fillStyle =
              t.building.type === 'api_unggun'
                ? '#FEF08A'
                : t.building.type === 'jembatan_bambu'
                ? '#D1AB66'
                : '#F5B553';
            mCtx.fillRect(pxX + 1, pxY + 1, Math.max(2, pxS - 1), Math.max(2, pxS - 1));
          } else if (t.site && !t.siteClaimed) {
            mCtx.fillStyle = '#38BDF8';
            mCtx.fillRect(pxX + 1, pxY + 1, Math.max(2, pxS - 1), Math.max(2, pxS - 1));
          } else if (t.fauna) {
            mCtx.fillStyle = FAUNA_DATA[t.fauna.type].predator ? '#F87171' : '#E2E8F0';
            mCtx.fillRect(pxX + 1, pxY + 1, 2, 2);
          }
        }
      }
    }

    derivedRef.current = {
      buildingTiles,
      walkableTiles,
      damagedBuildings,
      dropBuildings,
      guardBuildings,
      lightTiles,
      footpathMask,
      explorableMask,
      warmMask,
      placementMask,
      boatRoutes,
      zoneCentroids,
      minimapCache: miniCache,
    };
  }, [
    state.tiles,
    state.gridSize,
    state.resources.kayu,
    state.activeExpeditions,
    placingBuilding,
    overlayMode,
    interactive,
  ]);

  // Maintain animated villager agents scaled to population with assigned homes & workplaces
  useEffect(() => {
    const desired = Math.min(18, Math.max(4, Math.round(state.population * 0.85)));
    const current = villagersRef.current;
    const homes = state.tiles.filter((t) => t.building && HOME_BUILDINGS.has(t.building.type) && isWalkableLand(t));
    const workplaces = state.tiles.filter(
      (t) =>
        t.building &&
        !HOME_BUILDINGS.has(t.building.type) &&
        t.building.type !== 'jembatan_bambu' &&
        isWalkableLand(t)
    );
    const landTiles = state.tiles.filter((t) => isWalkableLand(t));

    const pickSpawn = (idx: number) => {
      if (homes.length > 0) {
        const h = homes[idx % homes.length];
        return { x: h.x, y: h.y };
      }
      if (workplaces.length > 0) {
        const w = workplaces[idx % workplaces.length];
        return { x: w.x, y: w.y };
      }
      if (landTiles.length > 0) {
        const wt = landTiles[idx % landTiles.length];
        return { x: wt.x, y: wt.y };
      }
      return { x: START_CENTER.x, y: START_CENTER.y };
    };

    while (current.length < desired) {
      const idx = current.length;
      const home = homes.length > 0 ? { x: homes[idx % homes.length].x, y: homes[idx % homes.length].y } : null;
      const work =
        workplaces.length > 0
          ? { x: workplaces[idx % workplaces.length].x, y: workplaces[idx % workplaces.length].y }
          : { x: START_CENTER.x, y: START_CENTER.y };
      const start = pickSpawn(idx);
      const path = findLandPath(state.tiles, state.gridSize, start.x, start.y, work.x, work.y);
      const first = path.shift() ?? start;
      current.push({
        id: idx,
        x: start.x,
        y: start.y,
        targetX: first.x + (Math.random() - 0.5) * 0.28,
        targetY: first.y + (Math.random() - 0.5) * 0.28,
        speed: 0.52 + Math.random() * 0.34,
        phase: Math.random() * 10,
        path,
        lifeState: 'WALKING',
        stateUntil: 0,
        homeTile: home,
        workTile: work,
        activeTool: undefined,
        facingLeft: false,
        alpha: 1,
        dispatched: false,
        repairTarget: null,
        workSparkUntil: 0,
        isNightGuard: idx < 2,
      });
    }
    if (current.length > desired) {
      current.length = desired;
    }

    // Rebind homes and workplaces if buildings were added or destroyed
    for (let i = 0; i < current.length; i++) {
      const v = current[i];
      if (homes.length > 0) {
        const currentHomeValid =
          v.homeTile &&
          homes.some((h) => h.x === v.homeTile!.x && h.y === v.homeTile!.y);
        if (!currentHomeValid) {
          const h = homes[i % homes.length];
          v.homeTile = { x: h.x, y: h.y };
        }
      } else {
        v.homeTile = null;
      }
      if (workplaces.length > 0) {
        const currentWorkValid =
          v.workTile &&
          workplaces.some((w) => w.x === v.workTile!.x && w.y === v.workTile!.y);
        if (!currentWorkValid) {
          const w = workplaces[i % workplaces.length];
          v.workTile = { x: w.x, y: w.y };
        }
      }
    }
  }, [state.population, state.tiles, state.gridSize]);

  // Dispatch 1-2 nearest villagers when the player builds, repairs, upgrades, gathers, or explores
  useEffect(() => {
    if (!workerTask || villagersRef.current.length === 0) return;
    const st = stateRef.current;
    const isConstruction =
      workerTask.kind === 'BUILD' || workerTask.kind === 'REPAIR' || workerTask.kind === 'UPGRADE';
    const workerCount = isConstruction ? Math.min(2, villagersRef.current.length) : 1;

    const candidates = [...villagersRef.current].sort((a, b) => {
      const da = Math.hypot(a.x - workerTask.x, a.y - workerTask.y) + (a.dispatched ? 4 : 0);
      const db = Math.hypot(b.x - workerTask.x, b.y - workerTask.y) + (b.dispatched ? 4 : 0);
      return da - db;
    });

    for (let i = 0; i < workerCount; i++) {
      const chosen = candidates[i];
      if (!chosen) break;
      const path = findLandPath(st.tiles, st.gridSize, chosen.x, chosen.y, workerTask.x, workerTask.y);
      if (path.length === 0) continue;
      const nextStep = path.shift()!;
      chosen.path = path;
      chosen.targetX = nextStep.x + (i === 1 ? 0.22 : -0.18);
      chosen.targetY = nextStep.y + (i === 1 ? -0.18 : 0.16);
      chosen.speed = isConstruction ? 1.75 : 1.55;
      chosen.dispatched = true;
      chosen.lifeState = 'WALKING';
      chosen.alpha = 1;
      chosen.activeTool = isConstruction
        ? 'HAMMER'
        : workerTask.kind === 'GATHER'
        ? 'AXE'
        : 'SPEAR';
      chosen.repairTarget = isConstruction
        ? { x: workerTask.x, y: workerTask.y, startedAt: 0, until: 0 }
        : null;
    }
  }, [workerTask?.token]);

  // Keyboard panning (WASD / Arrow keys) + Escape to cancel build
  useEffect(() => {
    if (!interactive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const step = 36 / cameraRef.current.zoom;
      let nx = cameraRef.current.x;
      let ny = cameraRef.current.y;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') ny += step;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') ny -= step;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') nx += step;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') nx -= step;
      const clamped = clampCamera(nx, ny);
      cameraRef.current.x = clamped.x;
      cameraRef.current.y = clamped.y;
      if (e.key === 'Escape' && placingRef.current) onCancelPlace();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [interactive, onCancelPlace]);

  // Main High-FPS Render Loop (with Frustum Culling, Cached Layers & Backdrop Throttling)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastBackdropDraw = 0;
    let cachedCtx: CanvasRenderingContext2D | null = null;
    let cachedCanvasEl: HTMLCanvasElement | null = null;
    let cachedSkyKey = '';
    let cachedSkyH = 0;
    let cachedSkyGrad: CanvasGradient | null = null;
    const activeScaffolds = new Map<number, number>();
    const villagersByCell = new Map<number, VillagerAgent[]>();

    // Seed weather particles
    if (particlesRef.current.length === 0) {
      for (let i = 0; i < 80; i++) {
        particlesRef.current.push({
          x: Math.random() * 1600,
          y: Math.random() * 1000,
          vx: -0.6 - Math.random() * 1.2,
          vy: 1.5 + Math.random() * 3.5,
          size: 2 + Math.floor(Math.random() * 2),
          alpha: 0.35 + Math.random() * 0.5,
        });
      }
    }

    const render = (now: number) => {
      // Pause rendering when browser tab is hidden to save CPU/battery
      if (typeof document !== 'undefined' && document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(render);
        return;
      }

      // Throttle decorative non-interactive backdrop (Login / Title screen) to ~24 FPS
      if (!interactive && now - lastBackdropDraw < 40) {
        rafId = requestAnimationFrame(render);
        return;
      }
      lastBackdropDraw = now;

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const tSec = now / 1000;

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      let w = canvasSizeRef.current.width;
      let h = canvasSizeRef.current.height;
      if (w <= 0 || h <= 0) {
        w = container.clientWidth;
        h = container.clientHeight;
        canvasSizeRef.current = { width: w, height: h };
        if (w <= 0 || h <= 0) {
          rafId = requestAnimationFrame(render);
          return;
        }
      }

      const dpr = interactive ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
      const targetW = Math.floor(w * dpr);
      const targetH = Math.floor(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      if (cachedCanvasEl !== canvas || !cachedCtx) {
        cachedCanvasEl = canvas;
        cachedCtx = canvas.getContext('2d', { alpha: false });
      }
      const ctx = cachedCtx;
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      const st = stateRef.current;
      const derived = derivedRef.current;
      const gs = st.gridSize;

      // Smoothly track dayProgress (0..1) for fluid Pagi -> Siang -> Sore -> Malam visual cycle
      const targetP = interactive ? dayProgressRef.current : (tSec * 0.03) % 1;
      const diffP = targetP - smoothDayRef.current;
      if (Math.abs(diffP) > 0.45) {
        smoothDayRef.current = targetP;
      } else {
        smoothDayRef.current += diffP * Math.min(1, dt * 6);
      }
      const dp = ((smoothDayRef.current % 1) + 1) % 1;

      // Compute atmospheric weights across Pagi / Siang / Sore / Malam
      const dawnWeight = dp < 0.24 ? Math.sin((dp / 0.24) * Math.PI) : 0;
      const duskWeight = dp >= 0.56 && dp < 0.84 ? Math.sin(((dp - 0.56) / 0.28) * Math.PI) : 0;
      const nightWeight =
        dp >= 0.74
          ? Math.min(1, (dp - 0.74) / 0.14)
          : dp < 0.08
          ? Math.max(0, 1 - dp / 0.08)
          : 0;

      // Sky/void backdrop tuned to day phase + weather (cached gradient)
      const skyKey =
        nightWeight > 0.35
          ? 'NIGHT'
          : duskWeight > 0.35
          ? 'DUSK'
          : dawnWeight > 0.35
          ? 'DAWN'
          : st.weather === 'BADAI_ES' || st.weather === 'KABUT_BEKU'
          ? 'COLD'
          : st.weather === 'ABU_VULKANIK'
          ? 'ASH'
          : st.weather === 'KEMARAU_PANJANG'
          ? 'DRY'
          : st.era === 'PLEISTOSEN'
          ? 'ICE'
          : 'TROP';

      if (!cachedSkyGrad || cachedSkyKey !== skyKey || cachedSkyH !== h) {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        if (skyKey === 'NIGHT') {
          bgGrad.addColorStop(0, '#070B14');
          bgGrad.addColorStop(1, '#101929');
        } else if (skyKey === 'DUSK') {
          bgGrad.addColorStop(0, '#1D1520');
          bgGrad.addColorStop(1, '#2F201D');
        } else if (skyKey === 'DAWN') {
          bgGrad.addColorStop(0, '#151E2A');
          bgGrad.addColorStop(1, '#262C34');
        } else if (skyKey === 'COLD') {
          bgGrad.addColorStop(0, '#121D26');
          bgGrad.addColorStop(1, '#1C2B35');
        } else if (skyKey === 'ASH') {
          bgGrad.addColorStop(0, '#1D1716');
          bgGrad.addColorStop(1, '#2D231F');
        } else if (skyKey === 'DRY') {
          bgGrad.addColorStop(0, '#1E1D15');
          bgGrad.addColorStop(1, '#2B251A');
        } else if (skyKey === 'ICE') {
          bgGrad.addColorStop(0, '#121D24');
          bgGrad.addColorStop(1, '#1B2A33');
        } else {
          bgGrad.addColorStop(0, '#111F24');
          bgGrad.addColorStop(1, '#1A2D33');
        }
        cachedSkyGrad = bgGrad;
        cachedSkyKey = skyKey;
        cachedSkyH = h;
      }
      ctx.fillStyle = cachedSkyGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle twinkling pixel stars during Malam on clear/cold nights
      if (nightWeight > 0.2 && st.weather !== 'BADAI_PETIR' && st.weather !== 'HUJAN_MONSUN') {
        for (let i = 0; i < 32; i++) {
          const sxStar = ((i * 197 + 53) % 1000) * 0.001 * w;
          const syStar = ((i * 113 + 29) % 1000) * 0.00055 * h;
          const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(tSec * 1.4 + i * 1.7));
          ctx.fillStyle = `rgba(226, 238, 255, ${(nightWeight * twinkle * 0.65).toFixed(2)})`;
          ctx.fillRect(Math.round(sxStar), Math.round(syStar), 2, 2);
        }
      }

      // Gentle auto-pan if non-interactive (Title Screen backdrop)
      if (!interactive) {
        cameraRef.current.x = DEFAULT_CAM_X + Math.sin(tSec * 0.16) * 70;
        cameraRef.current.y = DEFAULT_CAM_Y + Math.cos(tSec * 0.13) * 35;
        cameraRef.current.zoom = 1.18;
      }

      const cam = cameraRef.current;

      ctx.save();
      ctx.translate(Math.round(w / 2 + cam.x * cam.zoom), Math.round(h / 2 + cam.y * cam.zoom));
      ctx.scale(cam.zoom, cam.zoom);

      // Living Villager Daily Routine & Repair State Machine (using cached tile arrays)
      const { buildingTiles, walkableTiles, damagedBuildings, dropBuildings, guardBuildings } = derived;
      const isNightOrStorm =
        dp >= 0.78 || dp < 0.06 || st.weather === 'BADAI_ES' || st.weather === 'BADAI_PETIR';

      // Track active repair scaffolding targets by integer tile key
      activeScaffolds.clear();

      for (const v of villagersRef.current) {
        v.phase += dt * (v.dispatched ? 1.7 : v.lifeState === 'REPAIRING' ? 1.35 : 1.0);
        const curTile = getTile(st.tiles, Math.round(v.x), Math.round(v.y), st.gridSize);

        // Rescue villager if standing on flooded/unwalkable tile
        if (!isWalkableLand(curTile) && walkableTiles.length > 0) {
          let rescue = walkableTiles[0];
          let minD = Infinity;
          for (const wt of walkableTiles) {
            const d = Math.hypot(wt.x - v.x, wt.y - v.y);
            if (d < minD) {
              minD = d;
              rescue = wt;
            }
          }
          v.x = rescue.x;
          v.y = rescue.y;
          v.targetX = rescue.x;
          v.targetY = rescue.y;
          v.path = [];
          v.dispatched = false;
          v.lifeState = 'WALKING';
          v.alpha = 1;
          v.speed = 0.55 + Math.random() * 0.3;
          continue;
        }

        // State: INSIDE_HOME (resting inside warm dwelling at night or storm)
        if (v.lifeState === 'INSIDE_HOME') {
          v.alpha = 0;
          if (!isNightOrStorm || v.dispatched) {
            v.lifeState = 'LEAVING_HOME';
            v.stateUntil = now + 750;
          }
          continue;
        }

        // State: LEAVING_HOME (emerging smoothly out of doorway at dawn)
        if (v.lifeState === 'LEAVING_HOME') {
          const frac = 1 - Math.max(0, (v.stateUntil - now) / 750);
          v.alpha = Math.min(1, frac);
          if (now >= v.stateUntil) {
            v.alpha = 1;
            v.lifeState = 'WALKING';
            const dest =
              v.workTile ??
              (buildingTiles.length > 0
                ? buildingTiles[v.id % buildingTiles.length]
                : { x: START_CENTER.x, y: START_CENTER.y });
            const nextPath = findLandPath(st.tiles, st.gridSize, v.x, v.y, dest.x, dest.y);
            const first = nextPath.shift();
            v.path = nextPath;
            if (first) {
              v.targetX = first.x;
              v.targetY = first.y;
            }
          }
          continue;
        }

        // State: WORKING or REPAIRING in place
        if (v.lifeState === 'WORKING' || v.lifeState === 'REPAIRING') {
          v.alpha = 1;
          if (v.lifeState === 'REPAIRING' && v.repairTarget) {
            const total = Math.max(1, v.repairTarget.until - v.repairTarget.startedAt);
            const prog = Math.max(0.08, Math.min(1, (now - v.repairTarget.startedAt) / total));
            activeScaffolds.set(v.repairTarget.y * gs + v.repairTarget.x, prog);
          }

          if (now >= v.stateUntil) {
            const finishedRepair = v.lifeState === 'REPAIRING';
            v.repairTarget = null;
            v.dispatched = false;
            v.speed = 0.52 + Math.random() * 0.32;

            // If night or storm fell while working, head home
            if (isNightOrStorm && !v.isNightGuard && v.homeTile) {
              const homePath = findLandPath(st.tiles, st.gridSize, v.x, v.y, v.homeTile.x, v.homeTile.y);
              const first = homePath.shift();
              v.path = homePath;
              v.lifeState = 'GOING_HOME';
              v.activeTool = undefined;
              if (first) {
                v.targetX = first.x;
                v.targetY = first.y;
              }
            } else if (!finishedRepair && dropBuildings.length > 0 && Math.random() < 0.65) {
              // Carry harvested goods back to granary / campfire / market
              const drop = dropBuildings[v.id % dropBuildings.length];
              const carryPath = findLandPath(st.tiles, st.gridSize, v.x, v.y, drop.x, drop.y);
              const first = carryPath.shift();
              v.path = carryPath;
              v.lifeState = 'CARRYING';
              v.activeTool = 'BUNDLE';
              if (first) {
                v.targetX = first.x;
                v.targetY = first.y;
              }
            } else {
              // Pick next meaningful task (repair damaged building or walk to workplace)
              v.lifeState = 'WALKING';
              v.activeTool = undefined;
              const goal =
                damagedBuildings.length > 0 && Math.random() < 0.45
                  ? damagedBuildings[v.id % damagedBuildings.length]
                  : v.workTile ??
                    (buildingTiles.length > 0
                      ? buildingTiles[Math.floor(Math.random() * buildingTiles.length)]
                      : null);
              if (goal) {
                const nextPath = findLandPath(st.tiles, st.gridSize, v.x, v.y, goal.x, goal.y);
                const first = nextPath.shift();
                v.path = nextPath;
                if (first) {
                  v.targetX = first.x + (nextPath.length === 0 ? (Math.random() - 0.5) * 0.32 : 0);
                  v.targetY = first.y + (nextPath.length === 0 ? (Math.random() - 0.5) * 0.32 : 0);
                }
              }
            }
          }
          continue;
        }

        // Movement step for WALKING / CARRYING / GOING_HOME
        const dx = v.targetX - v.x;
        const dy = v.targetY - v.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx - dy) > 0.01) {
          v.facingLeft = dx - dy < 0;
        }

        if (dist < 0.09) {
          if (v.path.length > 0) {
            const nextCell = v.path.shift()!;
            const isLast = v.path.length === 0;
            const jitter = v.dispatched || !isLast || v.lifeState === 'GOING_HOME' ? 0 : 0.3;
            v.targetX = nextCell.x + (Math.random() - 0.5) * jitter;
            v.targetY = nextCell.y + (Math.random() - 0.5) * jitter;
          } else {
            // Arrived at destination!
            if (v.lifeState === 'GOING_HOME' && v.homeTile) {
              v.lifeState = 'INSIDE_HOME';
              v.alpha = 0;
              v.activeTool = undefined;
              continue;
            }

            if (v.dispatched && v.repairTarget) {
              v.lifeState = 'REPAIRING';
              v.repairTarget.startedAt = now;
              v.repairTarget.until = now + 2600;
              v.stateUntil = now + 2600;
              v.activeTool = 'HAMMER';
              v.workSparkUntil = now + 2600;
              continue;
            }

            if (v.dispatched) {
              v.dispatched = false;
              v.speed = 0.52 + Math.random() * 0.32;
              v.lifeState = 'WORKING';
              v.stateUntil = now + 1500;
              v.workSparkUntil = now + 1400;
              continue;
            }

            // Should villager head home now (night/storm)?
            if (isNightOrStorm && !v.isNightGuard && v.homeTile) {
              const homePath = findLandPath(st.tiles, st.gridSize, v.x, v.y, v.homeTile.x, v.homeTile.y);
              if (homePath.length === 0) {
                v.lifeState = 'INSIDE_HOME';
                v.alpha = 0;
              } else {
                const first = homePath.shift()!;
                v.path = homePath;
                v.lifeState = 'GOING_HOME';
                v.activeTool = undefined;
                v.targetX = first.x;
                v.targetY = first.y;
              }
              continue;
            }

            // Standing at a damaged building -> automatically repair with visible hammer & scaffold
            const arrivedTile = getTile(st.tiles, Math.round(v.x), Math.round(v.y), st.gridSize);
            if (arrivedTile?.building && arrivedTile.building.condition < 80) {
              v.lifeState = 'REPAIRING';
              v.activeTool = 'HAMMER';
              v.repairTarget = {
                x: arrivedTile.x,
                y: arrivedTile.y,
                startedAt: now,
                until: now + 2800,
              };
              v.stateUntil = now + 2800;
              v.workSparkUntil = now + 2800;
              continue;
            }

            // Standing at workplace during day -> perform animated work with matching tool
            if (
              v.lifeState === 'WALKING' &&
              arrivedTile?.building &&
              !HOME_BUILDINGS.has(arrivedTile.building.type)
            ) {
              v.lifeState = 'WORKING';
              v.activeTool = toolForBuilding(arrivedTile.building.type);
              v.stateUntil = now + 2200 + Math.random() * 1400;
              continue;
            }

            // Choose next routine destination
            v.lifeState = 'WALKING';
            v.activeTool = undefined;
            const goal =
              isNightOrStorm && v.isNightGuard && guardBuildings.length > 0
                ? guardBuildings[v.id % guardBuildings.length]
                : damagedBuildings.length > 0 && Math.random() < 0.42
                ? damagedBuildings[v.id % damagedBuildings.length]
                : v.workTile && Math.random() < 0.72
                ? v.workTile
                : buildingTiles.length > 0 && Math.random() < 0.8
                ? buildingTiles[Math.floor(Math.random() * buildingTiles.length)]
                : walkableTiles.length > 0
                ? walkableTiles[Math.floor(Math.random() * walkableTiles.length)]
                : null;
            if (goal) {
              const nextPath = findLandPath(st.tiles, st.gridSize, v.x, v.y, goal.x, goal.y);
              const first = nextPath.shift();
              v.path = nextPath;
              if (first) {
                v.targetX = first.x + (nextPath.length === 0 ? (Math.random() - 0.5) * 0.3 : 0);
                v.targetY = first.y + (nextPath.length === 0 ? (Math.random() - 0.5) * 0.3 : 0);
              }
            }
          }
        } else {
          const stepX = v.x + (dx / dist) * v.speed * dt;
          const stepY = v.y + (dy / dist) * v.speed * dt;
          const nextTile = getTile(st.tiles, Math.round(stepX), Math.round(stepY), st.gridSize);
          if (isWalkableLand(nextTile)) {
            v.x = stepX;
            v.y = stepY;
            // Smoothly fade as villager steps right into their home doorway
            if (v.lifeState === 'GOING_HOME' && v.path.length === 0 && dist < 0.45) {
              v.alpha = Math.max(0.15, dist / 0.45);
            } else {
              v.alpha = 1;
            }
          } else {
            v.path = [];
            v.targetX = Math.round(v.x);
            v.targetY = Math.round(v.y);
            v.dispatched = false;
            v.lifeState = 'WALKING';
            v.alpha = 1;
            v.speed = 0.52 + Math.random() * 0.32;
          }
        }
      }

      const hovered = hoverTileRef.current;
      const selected = selectedRef.current;
      const placing = placingRef.current;
      const activePreview = placing ? previewTileRef.current ?? hovered : null;
      const activeOverlay = interactive ? overlayRef.current : 'NONE';
      const floodAlertActive =
        st.floodCountdown !== null && st.floodCountdown > 0 && !st.sundalandFlooded;
      const floodPulse = 0.5 + 0.5 * Math.sin(tSec * 4.4);
      const floodFillStyle =
        activeOverlay === 'FLOOD'
          ? `rgba(56, 189, 248, ${(0.22 + floodPulse * 0.24).toFixed(2)})`
          : `rgba(56, 189, 248, ${(0.06 + floodPulse * 0.1).toFixed(2)})`;
      const floodStrokeStyle =
        activeOverlay === 'FLOOD'
          ? `rgba(125, 211, 252, ${(0.6 + floodPulse * 0.35).toFixed(2)})`
          : `rgba(96, 165, 250, ${(0.3 + floodPulse * 0.4).toFixed(2)})`;

      // Bucket visible villagers once per frame by cell index -> O(18) instead of O(576 * 18)
      villagersByCell.clear();
      for (let i = 0; i < villagersRef.current.length; i++) {
        const v = villagersRef.current[i];
        if (v.lifeState === 'INSIDE_HOME') continue;
        const vx = Math.round(v.x);
        const vy = Math.round(v.y);
        if (vx < 0 || vy < 0 || vx >= gs || vy >= gs) continue;
        const key = vy * gs + vx;
        const bucket = villagersByCell.get(key);
        if (bucket) {
          bucket.push(v);
        } else {
          villagersByCell.set(key, [v]);
        }
      }

      // World-space Viewport Frustum Bounds (skips ~75-85% of offscreen tiles on 24x24 map)
      const invZoom = 1 / cam.zoom;
      const halfWorldW = w * 0.5 * invZoom;
      const halfWorldH = h * 0.5 * invZoom;
      const minWX = -cam.x - halfWorldW - TILE_W;
      const maxWX = -cam.x + halfWorldW + TILE_W;
      const minWY = -cam.y - halfWorldH - 84;
      const maxWY = -cam.y + halfWorldH + 112;

      const { footpathMask, explorableMask, warmMask, placementMask } = derived;
      const maxSum = (gs - 1) * 2;

      // Painter's algorithm order: sum of (x + y) back-to-front with frustum culling
      for (let sum = 0; sum <= maxSum; sum++) {
        const sy = sum * HALF_TILE_H;
        if (sy < minWY || sy > maxWY) continue;

        const xStart = sum >= gs ? sum - (gs - 1) : 0;
        const xEnd = sum < gs ? sum : gs - 1;
        for (let x = xStart; x <= xEnd; x++) {
          const y = sum - x;
          const sx = (x - y) * HALF_TILE_W;
          if (sx < minWX || sx > maxWX) continue;

          const idx = y * gs + x;
          const tile = st.tiles[idx];
          if (!tile) continue;

          const isHov =
            interactive &&
            ((hovered !== null && hovered.x === x && hovered.y === y) ||
              (activePreview !== null && activePreview.x === x && activePreview.y === y));
          const isSel = interactive && selected !== null && selected.x === x && selected.y === y;

          const canExplore = !tile.explored && explorableMask[idx] === 1;
          const hasFootpath = tile.explored && footpathMask[idx] === 1;
          drawIsoTile(ctx, tile, sx, sy, tSec, st.era, isHov, isSel, canExplore, hasFootpath);

          if (tile.explored) {
            const elevOffset =
              tile.elevation === 'tinggi' ? -5 : tile.elevation === 'laut' ? 4 : tile.elevation === 'rendah' ? 2 : 0;
            const topY = sy + elevOffset;

            if (activeOverlay === 'ZONA' && tile.zone) {
              const zMeta = ZONE_META[tile.zone];
              drawTileDiamond(ctx, sx, topY, `${zMeta.color}38`, `${zMeta.color}AA`, 1.1);
            }

            // Tactical map overlays & subtle automatic flood-zone warning pulse
            if (activeOverlay === 'FLOOD') {
              if (tile.floodRisk && !st.sundalandFlooded) {
                drawTileDiamond(ctx, sx, topY, floodFillStyle, floodStrokeStyle, 1.6);
              } else if (tile.biome !== 'laut' && tile.biome !== 'sungai') {
                drawTileDiamond(ctx, sx, topY, 'rgba(46, 158, 107, 0.14)');
              }
            } else if (floodAlertActive && tile.floodRisk) {
              drawTileDiamond(ctx, sx, topY, floodFillStyle, floodStrokeStyle, 1.3);
            } else if (activeOverlay === 'WARMTH') {
              if (warmMask[idx] === 1) {
                drawTileDiamond(ctx, sx, topY, 'rgba(245, 158, 11, 0.30)', 'rgba(251, 191, 36, 0.7)', 1.2);
              } else if (tile.biome !== 'laut' && tile.biome !== 'sungai') {
                drawTileDiamond(ctx, sx, topY, 'rgba(56, 189, 248, 0.14)');
              }
            } else if (activeOverlay === 'FERTILITY') {
              if (tile.biome !== 'laut' && tile.biome !== 'sungai') {
                const fertFill =
                  tile.fertility >= 70
                    ? 'rgba(46, 158, 107, 0.34)'
                    : tile.fertility >= 45
                    ? 'rgba(245, 181, 83, 0.30)'
                    : 'rgba(224, 82, 82, 0.32)';
                const fertStroke =
                  tile.fertility >= 70
                    ? 'rgba(52, 211, 153, 0.65)'
                    : tile.fertility >= 45
                    ? 'rgba(251, 191, 36, 0.6)'
                    : 'rgba(248, 113, 113, 0.6)';
                drawTileDiamond(ctx, sx, topY, fertFill, fertStroke, 1.1);
              }
            }

            // Build-mode valid tile (emerald) and adjacency-bonus tile (gold) highlights (O(1) mask lookup)
            if (placing && !tile.building) {
              const pCode = placementMask[idx];
              if (pCode > 0) {
                const hasBonus = pCode === 2;
                drawTileDiamond(
                  ctx,
                  sx,
                  topY,
                  hasBonus ? 'rgba(245, 181, 83, 0.34)' : 'rgba(46, 158, 107, 0.24)',
                  hasBonus ? '#FDE047' : 'rgba(52, 211, 153, 0.72)',
                  hasBonus ? 1.8 : 1.2
                );
              }
            }

            if (tile.building) {
              drawBuildingSprite(
                ctx,
                tile.building.type,
                sx,
                sy,
                tile.elevation,
                tSec,
                undefined,
                st.identity?.bannerColor,
                tile.building.level
              );

              // Level badge (II / III)
              if (tile.building.level >= 2) {
                const badge = tile.building.level >= 3 ? 'III' : 'II';
                ctx.save();
                const bw = badge.length * 5 + 6;
                const bx = Math.round(sx + 10);
                const by = Math.round(sy + elevOffset - 26);
                ctx.fillStyle = 'rgba(18, 22, 25, 0.9)';
                ctx.fillRect(bx, by, bw, 11);
                ctx.strokeStyle = '#F5B553';
                ctx.lineWidth = 1;
                ctx.strokeRect(bx, by, bw, 11);
                ctx.fillStyle = '#FDE68A';
                ctx.font = 'bold 8px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(badge, bx + bw / 2, by + 5.8);
                ctx.restore();
              }

              // Active repair / construction bamboo scaffold & hammer sparks
              const scaffoldProgress = activeScaffolds.get(idx);
              if (scaffoldProgress !== undefined) {
                drawRepairScaffolding(ctx, sx, sy, tile.elevation, tSec, scaffoldProgress);
              }

              // Compact durability bar when damaged (< 80%)
              if (tile.building.condition < 80) {
                const barW = 24;
                const barH = 3;
                const bx = Math.round(sx - barW / 2);
                const by = Math.round(sy + elevOffset + 7);
                const ratio = Math.max(0, Math.min(1, tile.building.condition / 100));
                ctx.fillStyle = 'rgba(13, 17, 20, 0.9)';
                ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
                ctx.fillStyle =
                  tile.building.condition >= 60
                    ? '#2E9E6B'
                    : tile.building.condition >= 30
                    ? '#F5B553'
                    : '#E05252';
                ctx.fillRect(bx, by, Math.round(barW * ratio), barH);
              }
            } else if (tile.fauna) {
              if (FAUNA_DATA[tile.fauna.type].predator) {
                const hw = HALF_TILE_W - 4;
                const hh = HALF_TILE_H - 2;
                const predAlpha = 0.35 + Math.sin(tSec * 4.5) * 0.25;
                ctx.beginPath();
                ctx.moveTo(sx, topY - hh);
                ctx.lineTo(sx + hw, topY);
                ctx.lineTo(sx, topY + hh);
                ctx.lineTo(sx - hw, topY);
                ctx.closePath();
                ctx.strokeStyle = `rgba(248, 113, 113, ${predAlpha.toFixed(2)})`;
                ctx.lineWidth = 1.5;
                ctx.stroke();
              }
              drawFaunaSprite(ctx, tile.fauna.type, tile.fauna.count, sx, sy, tile.elevation, tSec);
            } else if (tile.site) {
              drawSiteSprite(ctx, tile.site, Boolean(tile.siteClaimed), sx, sy, tile.elevation, tSec);
            }

            // Placement ghost preview on hovered or touch-previewed explored tile
            if (placing && activePreview !== null && activePreview.x === x && activePreview.y === y && !tile.building) {
              drawBuildingSprite(
                ctx,
                placing,
                sx,
                sy,
                tile.elevation,
                tSec,
                { valid: placementMask[idx] > 0 },
                st.identity?.bannerColor
              );
            }
          }

          // O(1) bucket lookup for villagers standing in this visible grid cell
          const cellVillagers = villagersByCell.get(idx);
          if (cellVillagers) {
            for (let vi = 0; vi < cellVillagers.length; vi++) {
              const v = cellVillagers[vi];
              const vsx = (v.x - v.y) * HALF_TILE_W;
              const vsy = (v.x + v.y) * HALF_TILE_H;
              const activity: VillagerSpriteOptions['activity'] =
                v.lifeState === 'REPAIRING'
                  ? 'REPAIR'
                  : v.lifeState === 'WORKING'
                  ? 'WORK'
                  : v.lifeState === 'CARRYING'
                  ? 'CARRY'
                  : v.lifeState === 'LEAVING_HOME' || v.lifeState === 'GOING_HOME'
                  ? 'ENTERING'
                  : 'WALK';
              drawVillagerSprite(ctx, vsx, vsy, st.era, v.phase, {
                activity,
                facingLeft: v.facingLeft,
                tool: v.activeTool,
                alpha: v.alpha,
              });
              if (v.workSparkUntil > now) {
                const cycle = (now / 380) % 1;
                const spread = 4 + cycle * 8;
                ctx.save();
                ctx.globalAlpha = Math.max(0.15, 1 - cycle);
                ctx.fillStyle = '#FDE047';
                ctx.fillRect(Math.round(vsx - spread), Math.round(vsy - 14 - spread * 0.5), 2, 2);
                ctx.fillRect(Math.round(vsx + spread), Math.round(vsy - 13 - spread * 0.4), 2, 2);
                ctx.fillStyle = '#F5B553';
                ctx.fillRect(Math.round(vsx - spread * 0.4), Math.round(vsy - 18 - spread * 0.7), 2, 2);
                ctx.fillRect(Math.round(vsx + spread * 0.5), Math.round(vsy - 17 - spread * 0.6), 2, 2);
                ctx.restore();
              }
            }
          }
        }
      }

      // Draw crisp Zone Callout labels at precomputed cluster centroids when ZONA overlay is active
      if (activeOverlay === 'ZONA' && derived.zoneCentroids.length > 0) {
        ctx.save();
        ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < derived.zoneCentroids.length; i++) {
          const zc = derived.zoneCentroids[i];
          if (zc.sx < minWX - 80 || zc.sx > maxWX + 80 || zc.sy < minWY - 40 || zc.sy > maxWY + 40) continue;
          const zMeta = ZONE_META[zc.zone];
          const tw = Math.ceil(ctx.measureText(zMeta.label).width);
          const bw = tw + 16;
          ctx.fillStyle = 'rgba(18, 22, 25, 0.90)';
          ctx.fillRect(zc.sx - bw / 2, zc.sy - 9, bw, 18);
          ctx.strokeStyle = zMeta.color;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(zc.sx - bw / 2, zc.sy - 9, bw, 18);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(zMeta.label, zc.sx, zc.sy + 0.5);
        }
        ctx.restore();
      }

      // Animated Austronesian outrigger boats gliding along precomputed sea routes
      if (derived.boatRoutes.length > 0) {
        const bannerCol = st.identity?.bannerColor ?? '#D98A2B';
        for (let i = 0; i < derived.boatRoutes.length; i++) {
          const route = derived.boatRoutes[i];
          if (route.length === 1) {
            const bx = (route[0].x - route[0].y) * HALF_TILE_W + Math.sin(tSec * 0.6 + i * 2) * 8;
            const by = (route[0].x + route[0].y) * HALF_TILE_H + 3;
            if (bx >= minWX && bx <= maxWX && by >= minWY && by <= maxWY) {
              drawOutriggerBoatSprite(ctx, bx, by, tSec + i * 1.4, Math.cos(tSec * 0.6 + i * 2) < 0, bannerCol);
            }
          } else {
            const segs = route.length - 1;
            const cycle = (tSec * (0.22 + i * 0.03) + i * 1.37) % (segs * 2);
            const goingBack = cycle > segs;
            const posVal = goingBack ? segs * 2 - cycle : cycle;
            const rIdx = Math.min(segs - 1, Math.floor(posVal));
            const frac = posVal - rIdx;
            const a = route[rIdx];
            const b = route[rIdx + 1];
            const wx = a.x + (b.x - a.x) * frac;
            const wy = a.y + (b.y - a.y) * frac;
            const bsx = (wx - wy) * HALF_TILE_W;
            const bsy = (wx + wy) * HALF_TILE_H + 3;
            if (bsx >= minWX && bsx <= maxWX && bsy >= minWY && bsy <= maxWY) {
              const dirAX = ((goingBack ? b.x : a.x) - (goingBack ? b.y : a.y)) * HALF_TILE_W;
              const dirBX = ((goingBack ? a.x : b.x) - (goingBack ? a.y : b.y)) * HALF_TILE_W;
              drawOutriggerBoatSprite(ctx, bsx, bsy, tSec + i * 1.4, dirBX < dirAX, bannerCol);
            }
          }
        }
      }

      // Draw Animated Pixel Tutorial Beacon above suggested tile
      const tutTarget = tutorialTargetRef.current;
      if (interactive && tutTarget) {
        const tTile = getTile(st.tiles, tutTarget.x, tutTarget.y, gs);
        if (tTile) {
          const sx = (tutTarget.x - tutTarget.y) * HALF_TILE_W;
          const sy = (tutTarget.x + tutTarget.y) * HALF_TILE_H;
          if (sx >= minWX - 60 && sx <= maxWX + 60 && sy >= minWY && sy <= maxWY + 70) {
            const elevOffset = !tTile.explored
              ? 0
              : tTile.elevation === 'tinggi'
                ? -5
                : tTile.elevation === 'rendah'
                  ? 2
                  : 0;
            const topY = sy + elevOffset;
            const pulseAlpha = 0.4 + Math.sin(tSec * 5) * 0.25;

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(sx, topY - HALF_TILE_H);
            ctx.lineTo(sx + HALF_TILE_W, topY);
            ctx.lineTo(sx, topY + HALF_TILE_H);
            ctx.lineTo(sx - HALF_TILE_W, topY);
            ctx.closePath();
            ctx.strokeStyle = `rgba(245, 181, 83, ${pulseAlpha + 0.35})`;
            ctx.lineWidth = 2.5;
            ctx.stroke();

            const bounce = Math.round(Math.sin(tSec * 6) * 4);
            const arrowY = Math.round(topY - 34 + bounce);
            ctx.fillStyle = '#F5B553';
            ctx.fillRect(sx - 2, arrowY - 10, 4, 8);
            ctx.fillRect(sx - 5, arrowY - 4, 10, 3);
            ctx.fillRect(sx - 3, arrowY - 1, 6, 2);
            ctx.fillRect(sx - 1, arrowY + 1, 2, 2);

            ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
            const tw = Math.ceil(ctx.measureText(tutTarget.label).width);
            ctx.fillStyle = 'rgba(18, 22, 25, 0.92)';
            ctx.fillRect(Math.round(sx - tw / 2 - 5), arrowY - 25, tw + 10, 14);
            ctx.strokeStyle = '#F5B553';
            ctx.lineWidth = 1;
            ctx.strokeRect(Math.round(sx - tw / 2 - 5), arrowY - 25, tw + 10, 14);
            ctx.fillStyle = '#FDE68A';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tutTarget.label, sx, arrowY - 18);
            ctx.restore();
          }
        }
      }

      // Floating harvest / build / hunt text feedback
      const activeFbs = feedbacksRef.current;
      if (activeFbs.length > 0) {
        const nowMs = Date.now();
        ctx.save();
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        for (let i = 0; i < activeFbs.length; i++) {
          const fb = activeFbs[i];
          const age = (nowMs - fb.createdAt) / 1000;
          if (age > 2.2) continue;
          const sx = (fb.tileX - fb.tileY) * HALF_TILE_W;
          const sy = (fb.tileX + fb.tileY) * HALF_TILE_H;
          if (sx < minWX - 80 || sx > maxWX + 80 || sy < minWY || sy > maxWY + 80) continue;
          ctx.globalAlpha = Math.max(0, 1 - age / 2.2);
          ctx.fillStyle = '#0D1114';
          ctx.fillText(fb.text, sx + 1, sy - 28 - age * 22 + 1);
          ctx.fillStyle = fb.color;
          ctx.fillText(fb.text, sx, sy - 28 - age * 22);
        }
        ctx.restore();
      }

      // Warm Village Firelight Glows during Sore & Malam (pre-filtered & frustum-culled)
      const firelightStrength = Math.max(nightWeight, duskWeight * 0.55);
      if (firelightStrength > 0.08 && derived.lightTiles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < derived.lightTiles.length; i++) {
          const lt = derived.lightTiles[i];
          if (
            lt.sx < minWX - lt.radius ||
            lt.sx > maxWX + lt.radius ||
            lt.sy < minWY - lt.radius ||
            lt.sy > maxWY + lt.radius
          ) {
            continue;
          }
          const flicker = 0.92 + Math.sin(tSec * 9 + lt.x * 3 + lt.y) * 0.08;
          const r = lt.radius * flicker;
          const grad = ctx.createRadialGradient(lt.sx, lt.sy - 10, 3, lt.sx, lt.sy - 10, r);
          const alpha = firelightStrength * lt.strength;
          grad.addColorStop(0, `rgba(255, 210, 110, ${alpha.toFixed(2)})`);
          grad.addColorStop(0.5, `rgba(235, 130, 42, ${(alpha * 0.5).toFixed(2)})`);
          grad.addColorStop(1, 'rgba(235, 130, 42, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(lt.sx, lt.sy - 10, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();

      // Measured Day/Dusk/Night Atmospheric Lighting Wash (Screen Space)
      if (dawnWeight > 0.05) {
        ctx.fillStyle = `rgba(248, 180, 96, ${(dawnWeight * 0.11).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
      if (duskWeight > 0.05) {
        ctx.fillStyle = `rgba(220, 108, 46, ${(duskWeight * 0.19).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
      if (nightWeight > 0.05) {
        ctx.fillStyle = `rgba(8, 16, 36, ${(nightWeight * 0.38).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      // Dynamic Atmospheric Weather Particles Overlay (Screen Space)
      const weather = st.weather;
      if (
        weather === 'BADAI_ES' ||
        weather === 'KABUT_BEKU' ||
        weather === 'HUJAN_MONSUN' ||
        weather === 'BADAI_PETIR' ||
        weather === 'ABU_VULKANIK'
      ) {
        const isRain = weather === 'HUJAN_MONSUN' || weather === 'BADAI_PETIR';
        const isSnow = weather === 'BADAI_ES' || weather === 'KABUT_BEKU';
        const isAsh = weather === 'ABU_VULKANIK';

        if (weather === 'KABUT_BEKU') {
          ctx.fillStyle = 'rgba(186, 214, 224, 0.09)';
          ctx.fillRect(0, 0, w, h);
        } else if (weather === 'ABU_VULKANIK') {
          ctx.fillStyle = 'rgba(120, 82, 64, 0.12)';
          ctx.fillRect(0, 0, w, h);
        } else if (weather === 'BADAI_PETIR') {
          if (Math.sin(tSec * 4.7) > 0.985) {
            ctx.fillStyle = 'rgba(226, 240, 255, 0.18)';
            ctx.fillRect(0, 0, w, h);
            if (interactive && now - lastThunderRef.current > 2800) {
              lastThunderRef.current = now;
              soundFX.thunder();
            }
          }
        }

        const speedMult = weather === 'BADAI_PETIR' || weather === 'BADAI_ES' ? 1.8 : 1.0;
        const frameScale = dt * 60;
        const pCount = w < 640 ? Math.min(46, particlesRef.current.length) : particlesRef.current.length;
        for (let i = 0; i < pCount; i++) {
          const p = particlesRef.current[i];
          if (isRain) {
            p.x += p.vx * 3.2 * speedMult * frameScale;
            p.y += p.vy * 3.4 * speedMult * frameScale;
            ctx.fillStyle = `rgba(147, 197, 253, ${(p.alpha * 0.7).toFixed(2)})`;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 10);
          } else if (isSnow) {
            p.x += (p.vx + Math.sin(tSec + p.y * 0.02) * 0.6) * speedMult * frameScale;
            p.y += p.vy * 0.55 * speedMult * frameScale;
            ctx.fillStyle = `rgba(226, 244, 248, ${(p.alpha * 0.75).toFixed(2)})`;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
          } else if (isAsh) {
            p.x += (p.vx * 0.5 + Math.cos(tSec + p.y * 0.015) * 0.7) * frameScale;
            p.y += p.vy * 0.4 * frameScale;
            ctx.fillStyle = `rgba(214, 195, 180, ${(p.alpha * 0.65).toFixed(2)})`;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
          }

          if (p.y > h + 10) {
            p.y = -10;
            p.x = Math.random() * (w + 150);
          }
          if (p.x < -20) {
            p.x = w + 10;
          }
        }
      } else if (weather === 'KEMARAU_PANJANG') {
        ctx.fillStyle = 'rgba(217, 138, 43, 0.06)';
        ctx.fillRect(0, 0, w, h);
      }

      // Blit pre-rendered 24x24 Minimap bitmap + live yellow camera viewport rect (O(1) per frame!)
      const mini = minimapCanvasRef.current;
      if (interactive && mini && derived.minimapCache) {
        const mCtx = mini.getContext('2d');
        if (mCtx) {
          const mw = mini.width;
          const mh = mini.height;
          if (mw > 0 && mh > 0 && derived.minimapCache.width > 0 && derived.minimapCache.height > 0) {
            const cell = mw / gs;
            mCtx.drawImage(derived.minimapCache, 0, 0, mw, mh);

            const centerIso = screenToIso(-cam.x, -cam.y);
            const halfSpan = Math.max(2.2, Math.min(8, 5.5 / cam.zoom));
            const vx = (centerIso.x - halfSpan) * cell;
            const vy = (centerIso.y - halfSpan) * cell;
            const vs = halfSpan * 2 * cell;
            mCtx.strokeStyle = '#F5B553';
            mCtx.lineWidth = 1.5;
            mCtx.strokeRect(vx, vy, vs, vs);
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [interactive]);

  const getTileFromClientPos = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cam = cameraRef.current;
    const worldX = (clientX - rect.left - rect.width / 2) / cam.zoom - cam.x;
    const worldY = (clientY - rect.top - rect.height / 2) / cam.zoom - cam.y;
    const { x, y } = screenToIso(worldX, worldY + TILE_H * 0.15);
    if (x < 0 || y < 0 || x >= state.gridSize || y >= state.gridSize) return null;
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!interactive) return;
    if (e.button === 2 && placingBuilding) {
      onCancelPlace();
      return;
    }
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camX: cameraRef.current.x,
      camY: cameraRef.current.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!interactive) return;
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 5) {
        dragRef.current.moved = true;
      }
      const clamped = clampCamera(
        dragRef.current.camX + dx / cameraRef.current.zoom,
        dragRef.current.camY + dy / cameraRef.current.zoom
      );
      cameraRef.current.x = clamped.x;
      cameraRef.current.y = clamped.y;
      return;
    }

    const prevHover = hoverTileRef.current;
    const pos = getTileFromClientPos(e.clientX, e.clientY);
    if (prevHover?.x === pos?.x && prevHover?.y === pos?.y) return;
    hoverTileRef.current = pos;

    if (placingBuilding && pos) {
      const check = canPlaceBuilding(state, placingBuilding, pos.x, pos.y);
      const notes = check.ok ? getPlacementAdjacencyNotes(state, placingBuilding, pos.x, pos.y) : [];
      setHoverPlacementInfo({ valid: check.ok, reason: check.reason, notes });
    } else if (hoverPlacementInfo) {
      setHoverPlacementInfo(null);
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (!interactive) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) return;

    const pos = getTileFromClientPos(e.clientX, e.clientY);
    if (!pos) return;
    if (placingBuilding) {
      onPlaceBuilding(pos.x, pos.y);
    } else {
      onSelectTile(pos.x, pos.y);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!interactive) return;
    const delta = e.deltaY > 0 ? -0.12 : 0.12;
    const nextZoom = Math.max(0.6, Math.min(2.2, cameraRef.current.zoom + delta));
    const clamped = clampCamera(cameraRef.current.x, cameraRef.current.y);
    cameraRef.current = { x: clamped.x, y: clamped.y, zoom: nextZoom };
    updateZoomDisplay(nextZoom);
  };

  // Full Touch Gestures: 1-finger pan/tap + 2-finger pinch-to-zoom + Tap-to-Preview building
  const handleTouchStart = (e: React.TouchEvent) => {
    if (!interactive) return;
    if (e.touches.length === 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      pinchRef.current = {
        active: true,
        initialDist: Math.max(10, dist),
        initialZoom: cameraRef.current.zoom,
        midX: (t0.clientX + t1.clientX) / 2,
        midY: (t0.clientY + t1.clientY) / 2,
        camX: cameraRef.current.x,
        camY: cameraRef.current.y,
      };
      dragRef.current.active = false;
      dragRef.current.moved = true;
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      pinchRef.current.active = false;
      dragRef.current = {
        active: true,
        moved: false,
        startX: t.clientX,
        startY: t.clientY,
        camX: cameraRef.current.x,
        camY: cameraRef.current.y,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!interactive) return;
    if (e.touches.length === 2 && pinchRef.current.active) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const scale = dist / pinchRef.current.initialDist;
      const nextZoom = Math.max(0.6, Math.min(2.2, pinchRef.current.initialZoom * scale));
      cameraRef.current.zoom = nextZoom;
      updateZoomDisplay(nextZoom);

      const midX = (t0.clientX + t1.clientX) / 2;
      const midY = (t0.clientY + t1.clientY) / 2;
      const clamped = clampCamera(
        pinchRef.current.camX + (midX - pinchRef.current.midX) / nextZoom,
        pinchRef.current.camY + (midY - pinchRef.current.midY) / nextZoom
      );
      cameraRef.current.x = clamped.x;
      cameraRef.current.y = clamped.y;
      return;
    }

    if (e.touches.length === 1 && dragRef.current.active) {
      const t = e.touches[0];
      const dx = t.clientX - dragRef.current.startX;
      const dy = t.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 8) {
        dragRef.current.moved = true;
      }
      if (dragRef.current.moved) {
        const clamped = clampCamera(
          dragRef.current.camX + dx / cameraRef.current.zoom,
          dragRef.current.camY + dy / cameraRef.current.zoom
        );
        cameraRef.current.x = clamped.x;
        cameraRef.current.y = clamped.y;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!interactive) return;
    if (pinchRef.current.active) {
      if (e.touches.length < 2) {
        pinchRef.current.active = false;
      }
      return;
    }

    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved || e.changedTouches.length === 0) return;

    const t = e.changedTouches[0];
    const pos = getTileFromClientPos(t.clientX, t.clientY);
    if (!pos) return;

    if (placingBuilding) {
      // Touch placement flow: tap tile to preview + check validity & bonuses, then confirm
      setPreviewTile(pos);
      const check = canPlaceBuilding(state, placingBuilding, pos.x, pos.y);
      const notes = check.ok ? getPlacementAdjacencyNotes(state, placingBuilding, pos.x, pos.y) : [];
      setHoverPlacementInfo({ valid: check.ok, reason: check.reason, notes });
    } else {
      onSelectTile(pos.x, pos.y);
    }
  };

  const handleConfirmPreviewPlace = () => {
    if (!placingBuilding || !previewTile) return;
    onPlaceBuilding(previewTile.x, previewTile.y);
    setPreviewTile(null);
    setHoverPlacementInfo(null);
  };

  const adjustZoom = (delta: number) => {
    const nextZoom = Math.max(0.55, Math.min(2.2, cameraRef.current.zoom + delta));
    const clamped = clampCamera(cameraRef.current.x, cameraRef.current.y);
    cameraRef.current = { x: clamped.x, y: clamped.y, zoom: nextZoom };
    updateZoomDisplay(nextZoom);
  };

  const recenterCamera = () => {
    const z = getIdealZoom();
    cameraRef.current = { x: DEFAULT_CAM_X, y: DEFAULT_CAM_Y, zoom: z };
    updateZoomDisplay(z);
  };

  const panFromMinimapClient = useCallback(
    (clientX: number, clientY: number) => {
      const mini = minimapCanvasRef.current;
      if (!mini) return;
      const rect = mini.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const gx = Math.max(
        0,
        Math.min(state.gridSize - 1, ((clientX - rect.left) / rect.width) * state.gridSize)
      );
      const gy = Math.max(
        0,
        Math.min(state.gridSize - 1, ((clientY - rect.top) / rect.height) * state.gridSize)
      );
      const targetScreen = isoToScreen(gx, gy);
      const clamped = clampCamera(-targetScreen.sx, -targetScreen.sy);
      cameraRef.current.x = clamped.x;
      cameraRef.current.y = clamped.y;
    },
    [state.gridSize]
  );

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none"
      onContextMenu={(e) => {
        if (placingBuilding) {
          e.preventDefault();
          onCancelPlace();
        }
      }}
    >
      <canvas
        ref={canvasRef}
        className={`block w-full h-full pixel-canvas ${placingBuilding ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          dragRef.current.active = false;
          hoverTileRef.current = null;
          if (!previewTile) setHoverPlacementInfo(null);
        }}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          dragRef.current.active = false;
          pinchRef.current.active = false;
        }}
      />

      {/* Placement Mode Floating Header Banner */}
      {interactive && placingBuilding && (
        <div className="pointer-events-none absolute top-3 inset-x-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-20 flex flex-col items-center gap-1.5">
          <div className="pointer-events-auto w-full sm:w-auto flex items-center justify-between gap-3 px-3.5 py-2 bg-[#1C2226]/96 border border-[#D98A2B]/70 rounded-lg shadow-lg">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F5B553] truncate">
                Mode Bangun: {BUILDING_MAP[placingBuilding].name}
              </div>
              <div className="text-[11px] text-slate-300">
                <span className="sm:hidden">
                  {previewTile
                    ? 'Pratinjau dipilih — ketuk Konfirmasi di bawah'
                    : 'Ketuk petak peta untuk melihat pratinjau'}
                </span>
                <span className="hidden sm:inline">
                  Klik petak hijau untuk menempatkan · Klik kanan / Esc untuk batal
                </span>
              </div>
            </div>
            <button
              onClick={onCancelPlace}
              className="flex items-center gap-1 px-3 min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-medium bg-[#2C353C] hover:bg-[#38444D] text-slate-100 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5 sm:hidden" />
              <span>Batal</span>
            </button>
          </div>

          {/* Desktop Hover Placement Info */}
          {hoverPlacementInfo && !previewTile && (
            <div
              className={`px-3 py-1.5 rounded text-xs font-medium border ${
                hoverPlacementInfo.valid
                  ? 'bg-[#12261F]/95 border-[#2E9E6B]/60 text-emerald-200'
                  : 'bg-[#2A1517]/95 border-[#D14949]/60 text-rose-200'
              }`}
            >
              {hoverPlacementInfo.valid
                ? hoverPlacementInfo.notes.length > 0
                  ? `Bonus Lokasi: ${hoverPlacementInfo.notes.join(' · ')}`
                  : 'Lokasi valid — klik untuk membangun'
                : hoverPlacementInfo.reason}
            </div>
          )}
        </div>
      )}

      {/* Touch Tap-to-Preview Confirmation Bar */}
      {interactive && placingBuilding && previewTile && hoverPlacementInfo && (
        <div className="absolute bottom-3 inset-x-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:min-w-[340px] z-20 bg-[#1A2025]/98 border border-[#3A4750] rounded-xl p-3 shadow-2xl space-y-2.5">
          <div className="flex items-start justify-between gap-2 text-xs">
            <div>
              <div className="font-semibold text-white">
                Petak ({previewTile.x}, {previewTile.y})
              </div>
              <div
                className={`mt-0.5 leading-snug ${
                  hoverPlacementInfo.valid ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {hoverPlacementInfo.valid
                  ? hoverPlacementInfo.notes.length > 0
                    ? `Bonus Lokasi: ${hoverPlacementInfo.notes.join(' · ')}`
                    : 'Lokasi valid — siap didirikan'
                  : hoverPlacementInfo.reason}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={!hoverPlacementInfo.valid}
              onClick={handleConfirmPreviewPlace}
              className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 px-4 text-xs sm:text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#273037] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Konfirmasi Bangun</span>
            </button>
            <button
              onClick={() => {
                setPreviewTile(null);
                setHoverPlacementInfo(null);
              }}
              className="min-h-[44px] px-3.5 text-xs font-medium bg-[#252E35] hover:bg-[#313D46] text-slate-200 rounded-md transition-colors cursor-pointer"
            >
              Ganti Petak
            </button>
          </div>
        </div>
      )}

      {/* Interactive Corner Minimap (always visible on md+, toggleable on mobile) */}
      {interactive && !placingBuilding && (
        <div
          className={`absolute right-3 top-3 sm:right-4 sm:top-4 z-10 flex flex-col items-end gap-1.5 ${
            hideMobileControls ? 'hidden md:flex' : 'flex'
          }`}
        >
          <button
            type="button"
            onClick={() => setMinimapOpenMobile((v) => !v)}
            className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center bg-[#1C2226]/92 border border-[#2E383F] rounded-lg text-slate-200 hover:text-[#F5B553] shadow-md cursor-pointer"
            title="Buka/Tutup Peta Mini"
            aria-label="Buka atau tutup peta mini"
          >
            <MapIcon className="w-4 h-4" />
          </button>

          <div
            className={`${
              minimapOpenMobile ? 'flex' : 'hidden md:flex'
            } flex-col bg-[#141A1E]/94 border border-[#2E383F] rounded-lg p-1.5 shadow-xl`}
          >
            <div className="flex items-center justify-between px-1 pb-1 text-[10px] font-medium text-slate-300">
              <span>Peta 24×24</span>
              <span className="text-slate-500">Klik geser</span>
            </div>
            <canvas
              ref={minimapCanvasRef}
              width={120}
              height={120}
              className="w-[120px] h-[120px] rounded border border-[#273138] cursor-crosshair pixel-canvas"
              onMouseDown={(e) => {
                minimapDraggingRef.current = true;
                panFromMinimapClient(e.clientX, e.clientY);
              }}
              onMouseMove={(e) => {
                if (minimapDraggingRef.current) {
                  panFromMinimapClient(e.clientX, e.clientY);
                }
              }}
              onMouseUp={() => {
                minimapDraggingRef.current = false;
              }}
              onMouseLeave={() => {
                minimapDraggingRef.current = false;
              }}
              onTouchStart={(e) => {
                if (e.touches[0]) {
                  panFromMinimapClient(e.touches[0].clientX, e.touches[0].clientY);
                }
              }}
              onTouchMove={(e) => {
                if (e.touches[0]) {
                  panFromMinimapClient(e.touches[0].clientX, e.touches[0].clientY);
                }
              }}
            />
            <div className="flex items-center justify-between gap-2 pt-1 px-0.5 text-[9px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 bg-[#F5B553] inline-block" />
                Desa
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 bg-[#2D8CB2] inline-block" />
                Air
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 bg-[#38BDF8] inline-block" />
                Situs
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Compact Camera & Collapsible Map Layer Controls */}
      {interactive && (
        <div
          className={`absolute right-3 bottom-3 sm:right-4 sm:bottom-4 z-10 flex flex-col items-end gap-2 ${
            hideMobileControls || (placingBuilding && previewTile) ? 'hidden md:flex' : 'flex'
          }`}
        >
          {onChangeOverlay && overlayMenuOpen && (
            <div
              className="flex items-center gap-0.5 bg-[#1C2226]/95 border border-[#2E383F] rounded-lg p-1 shadow-xl overflow-x-auto max-w-[calc(100vw-24px)]"
              role="group"
              aria-label="Lapisan overlay peta"
            >
              {OVERLAY_OPTIONS.map((opt) => {
                const active = overlayMode === opt.id;
                const floodHint =
                  opt.id === 'FLOOD' &&
                  state.floodCountdown !== null &&
                  state.floodCountdown > 0 &&
                  !state.sundalandFlooded;
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => {
                      onChangeOverlay(opt.id);
                      setOverlayMenuOpen(false);
                    }}
                    className={`px-2 sm:px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? opt.id === 'ZONA'
                          ? 'bg-amber-500/25 text-amber-200 border border-amber-400/60'
                          : opt.id === 'FLOOD'
                          ? 'bg-sky-500/25 text-sky-200 border border-sky-400/60'
                          : opt.id === 'WARMTH'
                          ? 'bg-amber-500/25 text-amber-200 border border-amber-400/60'
                          : opt.id === 'FERTILITY'
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/60'
                          : 'bg-[#2E3840] text-white border border-[#495763]'
                        : floodHint
                        ? 'text-sky-300 hover:bg-[#2A333A] border border-sky-500/40'
                        : 'text-slate-300 hover:text-white hover:bg-[#2A333A] border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-0.5 sm:gap-1 bg-[#1C2226]/92 border border-[#2E383F] rounded-lg p-1 shadow-md">
            {onChangeOverlay && (
              <>
                <button
                  type="button"
                  onClick={() => setOverlayMenuOpen((v) => !v)}
                  aria-expanded={overlayMenuOpen}
                  aria-label="Pilih lapisan tampilan peta"
                  title={`Lapisan peta: ${OVERLAY_OPTIONS.find((o) => o.id === overlayMode)?.label ?? 'Normal'}`}
                  className={`relative min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:p-2 flex items-center justify-center rounded transition-colors cursor-pointer ${
                    overlayMenuOpen || overlayMode !== 'NONE'
                      ? 'bg-[#2A333A] text-[#F5B553]'
                      : state.floodCountdown !== null &&
                        state.floodCountdown > 0 &&
                        !state.sundalandFlooded
                      ? 'text-sky-300 hover:bg-[#2A333A]'
                      : 'text-slate-300 hover:text-white hover:bg-[#2A333A]'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  {overlayMode !== 'NONE' && (
                    <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#F5B553]" />
                  )}
                </button>
                <div className="w-px h-4 bg-[#2E383F] mx-0.5" />
              </>
            )}
            <button
              type="button"
              onClick={() => adjustZoom(0.18)}
              title="Perbesar peta"
              className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:p-2 flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#2A333A] rounded transition-colors cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <span className="hidden sm:inline px-1.5 text-[11px] font-mono tabular-nums text-slate-400">
              {zoomDisplay}%
            </span>
            <button
              type="button"
              onClick={() => adjustZoom(-0.18)}
              title="Perkecil peta"
              className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:p-2 flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#2A333A] rounded transition-colors cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <div className="w-px h-4 bg-[#2E383F] mx-0.5" />
            <button
              type="button"
              onClick={recenterCamera}
              title="Pusatkan ke desa"
              className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:p-2 flex items-center justify-center text-slate-300 hover:text-[#F5B553] hover:bg-[#2A333A] rounded transition-colors cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

IsometricCanvas.displayName = 'IsometricCanvas';
