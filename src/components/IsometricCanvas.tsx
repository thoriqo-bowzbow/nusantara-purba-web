import React, { useEffect, useRef, useState } from 'react';
import { Check, Compass, Layers, LocateFixed, X, ZoomIn, ZoomOut } from 'lucide-react';
import { BUILDING_MAP, FAUNA_DATA, WEATHER_META } from '../game/data';
import { canExploreTile, canPlaceBuilding, getDayPhase, getPlacementAdjacencyNotes, getTile } from '../game/engine';
import {
  drawBuildingSprite,
  drawFaunaSprite,
  drawIsoTile,
  drawOutriggerBoatSprite,
  drawSiteSprite,
  drawVillagerSprite,
  isoToScreen,
  screenToIso,
  TILE_H,
  TILE_W,
} from '../game/pixelSprites';
import { soundFX } from '../game/sound';
import { BuildingType, FloatingFeedback, GameState, MapOverlayMode, WorldTile } from '../game/types';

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
  workerTask?: { x: number; y: number; token: number } | null;
}

interface VillagerAgent {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  phase: number;
  path: Array<{ x: number; y: number }>;
  dispatched: boolean;
  workSparkUntil: number;
}

const OVERLAY_OPTIONS: Array<{ id: MapOverlayMode; label: string }> = [
  { id: 'NONE', label: 'Normal' },
  { id: 'FLOOD', label: 'Banjir' },
  { id: 'WARMTH', label: 'Hangat' },
  { id: 'FERTILITY', label: 'Kesuburan' },
];

function clampCamera(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(-560, Math.min(560, x)),
    y: Math.max(-540, Math.min(80, y)),
  };
}

function isWalkableLand(tile: WorldTile | undefined): tile is WorldTile {
  return Boolean(tile && tile.explored && tile.biome !== 'laut' && tile.biome !== 'sungai');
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

export const IsometricCanvas: React.FC<IsometricCanvasProps> = ({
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
  const containerRef = useRef<HTMLDivElement | null>(null);

  const getIdealZoom = () => {
    const w = containerRef.current?.clientWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
    if (w < 480) return 0.85;
    if (w < 860) return 1.0;
    return 1.25;
  };

  // Camera centered roughly on tile (7,7)
  const cameraRef = useRef({ x: 0, y: -230, zoom: 1.1 });
  const [zoomDisplay, setZoomDisplay] = useState(110);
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
    cameraRef.current = { x: 0, y: -230, zoom: z };
    setZoomDisplay(Math.round(z * 100));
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

  // Maintain animated villager agents scaled to population on explored dry land
  useEffect(() => {
    const desired = Math.min(14, Math.max(3, state.population));
    const current = villagersRef.current;
    const landBuildings = state.tiles.filter((t) => t.building && isWalkableLand(t));
    const landTiles = state.tiles.filter((t) => isWalkableLand(t));
    const pickLandCell = () => {
      if (landBuildings.length > 0 && Math.random() < 0.75) {
        const b = landBuildings[Math.floor(Math.random() * landBuildings.length)];
        return { x: b.x, y: b.y };
      }
      if (landTiles.length > 0) {
        const wt = landTiles[Math.floor(Math.random() * landTiles.length)];
        return { x: wt.x, y: wt.y };
      }
      return { x: 7, y: 7 };
    };

    while (current.length < desired) {
      const start = pickLandCell();
      const goal = pickLandCell();
      const path = findLandPath(state.tiles, state.gridSize, start.x, start.y, goal.x, goal.y);
      const first = path.shift() ?? start;
      current.push({
        x: start.x,
        y: start.y,
        targetX: first.x + (Math.random() - 0.5) * 0.36,
        targetY: first.y + (Math.random() - 0.5) * 0.36,
        speed: 0.45 + Math.random() * 0.35,
        phase: Math.random() * 10,
        path,
        dispatched: false,
        workSparkUntil: 0,
      });
    }
    if (current.length > desired) {
      current.length = desired;
    }
  }, [state.population, state.tiles, state.gridSize]);

  // Dispatch nearest villager along a dry-land BFS route when the player acts on a tile
  useEffect(() => {
    if (!workerTask || villagersRef.current.length === 0) return;
    const st = stateRef.current;
    let chosen: VillagerAgent | null = null;
    let bestDist = Infinity;
    for (const v of villagersRef.current) {
      const d = Math.hypot(v.x - workerTask.x, v.y - workerTask.y) + (v.dispatched ? 3 : 0);
      if (d < bestDist) {
        bestDist = d;
        chosen = v;
      }
    }
    if (!chosen) return;
    const path = findLandPath(st.tiles, st.gridSize, chosen.x, chosen.y, workerTask.x, workerTask.y);
    if (path.length === 0) return;
    const nextStep = path.shift()!;
    chosen.path = path;
    chosen.targetX = nextStep.x;
    chosen.targetY = nextStep.y;
    chosen.speed = 1.55;
    chosen.dispatched = true;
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

  // Main 60 FPS Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    // Seed weather particles
    if (particlesRef.current.length === 0) {
      for (let i = 0; i < 90; i++) {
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
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const tSec = now / 1000;

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(rect.width * dpr);
      const targetH = Math.floor(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      const st = stateRef.current;
      const w = rect.width;
      const h = rect.height;

      // Smoothly track dayProgress (0..1) for fluid Pagi -> Siang -> Sore -> Malam visual cycle
      const targetP = interactive ? dayProgressRef.current : (tSec * 0.03) % 1;
      const diffP = targetP - smoothDayRef.current;
      if (Math.abs(diffP) > 0.45) {
        // Wrap-around dawn transition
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

      // Sky/void backdrop tuned to day phase + weather
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (nightWeight > 0.35) {
        bgGrad.addColorStop(0, '#070B14');
        bgGrad.addColorStop(1, '#101929');
      } else if (duskWeight > 0.35) {
        bgGrad.addColorStop(0, '#1D1520');
        bgGrad.addColorStop(1, '#2F201D');
      } else if (dawnWeight > 0.35) {
        bgGrad.addColorStop(0, '#151E2A');
        bgGrad.addColorStop(1, '#262C34');
      } else if (st.weather === 'BADAI_ES' || st.weather === 'KABUT_BEKU') {
        bgGrad.addColorStop(0, '#121D26');
        bgGrad.addColorStop(1, '#1C2B35');
      } else if (st.weather === 'ABU_VULKANIK') {
        bgGrad.addColorStop(0, '#1D1716');
        bgGrad.addColorStop(1, '#2D231F');
      } else if (st.weather === 'KEMARAU_PANJANG') {
        bgGrad.addColorStop(0, '#1E1D15');
        bgGrad.addColorStop(1, '#2B251A');
      } else if (st.era === 'PLEISTOSEN') {
        bgGrad.addColorStop(0, '#121D24');
        bgGrad.addColorStop(1, '#1B2A33');
      } else {
        bgGrad.addColorStop(0, '#111F24');
        bgGrad.addColorStop(1, '#1A2D33');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle twinkling pixel stars during Malam on clear/cold nights
      if (nightWeight > 0.2 && st.weather !== 'BADAI_PETIR' && st.weather !== 'HUJAN_MONSUN') {
        ctx.save();
        for (let i = 0; i < 38; i++) {
          const sxStar = ((i * 197 + 53) % 1000) * 0.001 * w;
          const syStar = ((i * 113 + 29) % 1000) * 0.00055 * h;
          const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(tSec * 1.4 + i * 1.7));
          ctx.fillStyle = `rgba(226, 238, 255, ${(nightWeight * twinkle * 0.65).toFixed(2)})`;
          ctx.fillRect(Math.round(sxStar), Math.round(syStar), 2, 2);
        }
        ctx.restore();
      }

      // Gentle auto-pan if non-interactive (Title Screen backdrop)
      if (!interactive) {
        cameraRef.current.x = Math.sin(tSec * 0.18) * 55;
        cameraRef.current.y = -215 + Math.cos(tSec * 0.14) * 28;
        cameraRef.current.zoom = 1.3;
      }

      const cam = cameraRef.current;

      ctx.save();
      ctx.translate(Math.round(w / 2 + cam.x * cam.zoom), Math.round(h / 2 + cam.y * cam.zoom));
      ctx.scale(cam.zoom, cam.zoom);

      // Update villager dry-land BFS walking (never crossing water or fog)
      const buildingTiles = st.tiles.filter((t) => t.building && isWalkableLand(t));
      const walkableTiles = st.tiles.filter((t) => isWalkableLand(t));
      for (const v of villagersRef.current) {
        v.phase += dt * (v.dispatched ? 1.65 : 1);
        const curTile = getTile(st.tiles, Math.round(v.x), Math.round(v.y), st.gridSize);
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
          v.speed = 0.45 + Math.random() * 0.35;
          continue;
        }

        const dx = v.targetX - v.x;
        const dy = v.targetY - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.08) {
          if (v.path.length > 0) {
            const nextCell = v.path.shift()!;
            const isLast = v.path.length === 0;
            const jitter = v.dispatched || !isLast ? 0 : 0.38;
            v.targetX = nextCell.x + (Math.random() - 0.5) * jitter;
            v.targetY = nextCell.y + (Math.random() - 0.5) * jitter;
          } else {
            if (v.dispatched) {
              v.dispatched = false;
              v.speed = 0.45 + Math.random() * 0.35;
              v.workSparkUntil = now + 1100;
            }
            const goal =
              buildingTiles.length > 0 && Math.random() < 0.78
                ? buildingTiles[Math.floor(Math.random() * buildingTiles.length)]
                : walkableTiles.length > 0
                ? walkableTiles[Math.floor(Math.random() * walkableTiles.length)]
                : null;
            if (goal) {
              const nextPath = findLandPath(st.tiles, st.gridSize, v.x, v.y, goal.x, goal.y);
              const first = nextPath.shift();
              v.path = nextPath;
              if (first) {
                v.targetX = first.x + (nextPath.length === 0 ? (Math.random() - 0.5) * 0.38 : 0);
                v.targetY = first.y + (nextPath.length === 0 ? (Math.random() - 0.5) * 0.38 : 0);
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
          } else {
            v.path = [];
            v.targetX = Math.round(v.x);
            v.targetY = Math.round(v.y);
            v.dispatched = false;
            v.speed = 0.45 + Math.random() * 0.35;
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

      const warmTileSet = new Set<string>();
      if (activeOverlay === 'WARMTH') {
        for (const t of st.tiles) {
          if (!t.explored || !t.building) continue;
          const def = BUILDING_MAP[t.building.type];
          const woodUpkeep = def.upkeep?.kayu ?? 0;
          if (def.warmth > 0 && (woodUpkeep === 0 || st.resources.kayu > 0)) {
            for (let dy = -2; dy <= 2; dy++) {
              for (let dx = -2; dx <= 2; dx++) {
                if (Math.abs(dx) + Math.abs(dy) > 2) continue;
                const nx = t.x + dx;
                const ny = t.y + dy;
                if (nx >= 0 && ny >= 0 && nx < st.gridSize && ny < st.gridSize) {
                  warmTileSet.add(`${nx},${ny}`);
                }
              }
            }
          }
        }
      }

      // Painter's algorithm order: sum of (x + y) back-to-front
      for (let sum = 0; sum <= (st.gridSize - 1) * 2; sum++) {
        for (let x = 0; x < st.gridSize; x++) {
          const y = sum - x;
          if (y < 0 || y >= st.gridSize) continue;
          const tile = getTile(st.tiles, x, y, st.gridSize);
          if (!tile) continue;

          const { sx, sy } = isoToScreen(x, y);
          const isHov =
            interactive &&
            ((hovered?.x === x && hovered?.y === y) ||
              (activePreview?.x === x && activePreview?.y === y));
          const isSel = interactive && selected?.x === x && selected?.y === y;

          const canExplore = interactive && !tile.explored && canExploreTile(st, x, y).ok;
          drawIsoTile(ctx, tile, sx, sy, tSec, st.era, isHov, isSel, canExplore);

          if (tile.explored) {
            const elevOffset =
              tile.elevation === 'tinggi' ? -5 : tile.elevation === 'laut' ? 4 : tile.elevation === 'rendah' ? 2 : 0;
            const topY = sy + elevOffset;

            // Tactical map overlays & subtle automatic flood-zone warning pulse
            if (activeOverlay === 'FLOOD') {
              if (tile.floodRisk && !st.sundalandFlooded) {
                drawTileDiamond(
                  ctx,
                  sx,
                  topY,
                  `rgba(56, 189, 248, ${(0.22 + floodPulse * 0.24).toFixed(2)})`,
                  `rgba(125, 211, 252, ${(0.6 + floodPulse * 0.35).toFixed(2)})`,
                  1.6
                );
              } else if (tile.biome !== 'laut' && tile.biome !== 'sungai') {
                drawTileDiamond(ctx, sx, topY, 'rgba(46, 158, 107, 0.14)');
              }
            } else if (floodAlertActive && tile.floodRisk) {
              drawTileDiamond(
                ctx,
                sx,
                topY,
                `rgba(56, 189, 248, ${(0.06 + floodPulse * 0.1).toFixed(2)})`,
                `rgba(96, 165, 250, ${(0.3 + floodPulse * 0.4).toFixed(2)})`,
                1.3
              );
            } else if (activeOverlay === 'WARMTH') {
              if (warmTileSet.has(`${x},${y}`)) {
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

            // Build-mode valid tile (emerald) and adjacency-bonus tile (gold) highlights
            if (interactive && placing && !tile.building) {
              const placeCheck = canPlaceBuilding(st, placing, x, y);
              if (placeCheck.ok) {
                const hasBonus = getPlacementAdjacencyNotes(st, placing, x, y).length > 0;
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
                const hw = TILE_W / 2 - 4;
                const hh = TILE_H / 2 - 2;
                const topY = sy + elevOffset;
                const predAlpha = 0.35 + Math.sin(tSec * 4.5) * 0.25;
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(sx, topY - hh);
                ctx.lineTo(sx + hw, topY);
                ctx.lineTo(sx, topY + hh);
                ctx.lineTo(sx - hw, topY);
                ctx.closePath();
                ctx.strokeStyle = `rgba(248, 113, 113, ${predAlpha.toFixed(2)})`;
                ctx.lineWidth = 1.5;
                ctx.stroke();
                ctx.restore();
              }
              drawFaunaSprite(ctx, tile.fauna.type, tile.fauna.count, sx, sy, tile.elevation, tSec);
            } else if (tile.site) {
              drawSiteSprite(ctx, tile.site, Boolean(tile.siteClaimed), sx, sy, tile.elevation, tSec);
            }

            // Placement ghost preview on hovered or touch-previewed explored tile
            if (placing && activePreview?.x === x && activePreview?.y === y && !tile.building) {
              const check = canPlaceBuilding(st, placing, x, y);
              drawBuildingSprite(
                ctx,
                placing,
                sx,
                sy,
                tile.elevation,
                tSec,
                { valid: check.ok },
                st.identity?.bannerColor
              );
            }
          }

          // Draw villagers currently standing in this grid cell + arrival work spark
          for (const v of villagersRef.current) {
            if (Math.round(v.x) === x && Math.round(v.y) === y) {
              const vs = isoToScreen(v.x, v.y);
              drawVillagerSprite(ctx, vs.sx, vs.sy, st.era, v.phase);
              if (v.workSparkUntil > now) {
                const progress = 1 - (v.workSparkUntil - now) / 1100;
                const spread = 4 + progress * 9;
                ctx.save();
                ctx.globalAlpha = Math.max(0, 1 - progress);
                ctx.fillStyle = '#FDE047';
                ctx.fillRect(Math.round(vs.sx - spread), Math.round(vs.sy - 14 - spread * 0.5), 2, 2);
                ctx.fillRect(Math.round(vs.sx + spread), Math.round(vs.sy - 13 - spread * 0.4), 2, 2);
                ctx.fillStyle = '#F5B553';
                ctx.fillRect(Math.round(vs.sx - spread * 0.4), Math.round(vs.sy - 18 - spread * 0.7), 2, 2);
                ctx.fillRect(Math.round(vs.sx + spread * 0.5), Math.round(vs.sy - 17 - spread * 0.6), 2, 2);
                ctx.restore();
              }
            }
          }
        }
      }

      // Animated Austronesian outrigger boats gliding along explored sea tiles once a dock exists
      const hasDock = st.tiles.some((t) => t.explored && t.building?.type === 'dermaga_barter');
      if (hasDock) {
        const seaTiles = st.tiles.filter((t) => t.explored && t.biome === 'laut');
        if (seaTiles.length > 0) {
          const boatCount = Math.min(4, 1 + (st.activeExpeditions?.length ?? 0));
          const bannerCol = st.identity?.bannerColor ?? '#D98A2B';
          for (let i = 0; i < boatCount; i++) {
            const seed = seaTiles[Math.floor(((i + 0.5) / boatCount) * seaTiles.length)];
            const route = buildSeaRoute(st.tiles, st.gridSize, seed, 5);
            if (route.length === 1) {
              const p0 = isoToScreen(route[0].x, route[0].y);
              drawOutriggerBoatSprite(
                ctx,
                p0.sx + Math.sin(tSec * 0.6 + i * 2) * 8,
                p0.sy + 3,
                tSec + i * 1.4,
                Math.cos(tSec * 0.6 + i * 2) < 0,
                bannerCol
              );
            } else {
              const segs = route.length - 1;
              const cycle = (tSec * (0.22 + i * 0.03) + i * 1.37) % (segs * 2);
              const goingBack = cycle > segs;
              const posVal = goingBack ? segs * 2 - cycle : cycle;
              const idx = Math.min(segs - 1, Math.floor(posVal));
              const frac = posVal - idx;
              const a = route[idx];
              const b = route[idx + 1];
              const wx = a.x + (b.x - a.x) * frac;
              const wy = a.y + (b.y - a.y) * frac;
              const pCur = isoToScreen(wx, wy);
              const pDirA = isoToScreen(goingBack ? b.x : a.x, goingBack ? b.y : a.y);
              const pDirB = isoToScreen(goingBack ? a.x : b.x, goingBack ? a.y : b.y);
              drawOutriggerBoatSprite(ctx, pCur.sx, pCur.sy + 3, tSec + i * 1.4, pDirB.sx < pDirA.sx, bannerCol);
            }
          }
        }
      }

      // Draw Tribe Settlement Banner Nameplate over central hearth (7,7)
      if (interactive && st.identity) {
        const centerPos = isoToScreen(7, 7);
        const label = st.identity.tribeName;
        ctx.save();
        ctx.font = 'bold 10px "Silkscreen", monospace';
        const textW = Math.ceil(ctx.measureText(label).width);
        const boxW = textW + 18;
        const boxH = 16;
        const bx = Math.round(centerPos.sx - boxW / 2);
        const by = Math.round(centerPos.sy - 46);
        ctx.fillStyle = 'rgba(18, 22, 25, 0.88)';
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle = st.identity.bannerColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, boxW, boxH);
        // Small clan color square
        ctx.fillStyle = st.identity.bannerColor;
        ctx.fillRect(bx + 4, by + 4, 6, 8);
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 13, by + 8.5);
        ctx.restore();
      }

      // Draw Animated Pixel Tutorial Beacon above suggested tile
      const tutTarget = tutorialTargetRef.current;
      if (interactive && tutTarget) {
        const tTile = getTile(st.tiles, tutTarget.x, tutTarget.y, st.gridSize);
        if (tTile && tTile.explored) {
          const { sx, sy } = isoToScreen(tutTarget.x, tutTarget.y);
          const elevOffset = tTile.elevation === 'tinggi' ? -5 : tTile.elevation === 'rendah' ? 2 : 0;
          const topY = sy + elevOffset;
          const hw = TILE_W / 2;
          const hh = TILE_H / 2;
          const pulseAlpha = 0.4 + Math.sin(tSec * 5) * 0.25;

          // Pulsing diamond ring
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(sx, topY - hh);
          ctx.lineTo(sx + hw, topY);
          ctx.lineTo(sx, topY + hh);
          ctx.lineTo(sx - hw, topY);
          ctx.closePath();
          ctx.strokeStyle = `rgba(245, 181, 83, ${pulseAlpha + 0.35})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Bouncing golden pixel arrow + short label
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

      // Floating harvest / build / hunt text feedback
      const activeFbs = feedbacksRef.current;
      const nowMs = Date.now();
      for (const fb of activeFbs) {
        const age = (nowMs - fb.createdAt) / 1000;
        if (age > 2.2) continue;
        const { sx, sy } = isoToScreen(fb.tileX, fb.tileY);
        const alpha = Math.max(0, 1 - age / 2.2);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0D1114';
        ctx.fillText(fb.text, sx + 1, sy - 28 - age * 22 + 1);
        ctx.fillStyle = fb.color;
        ctx.fillText(fb.text, sx, sy - 28 - age * 22);
        ctx.restore();
      }

      // Warm Village Firelight Glows during Sore & Malam (world space)
      const firelightStrength = Math.max(nightWeight, duskWeight * 0.55);
      if (firelightStrength > 0.08) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const tile of st.tiles) {
          if (!tile.explored || !tile.building) continue;
          const bType = tile.building.type;
          const lightRadius =
            bType === 'api_unggun'
              ? 68
              : bType === 'tungku_perundagian'
              ? 62
              : bType === 'pendopo_kedatuan'
              ? 72
              : bType === 'rumah_panggung' ||
                bType === 'abris_kulit' ||
                bType === 'pengasapan' ||
                bType === 'bengkel_tembikar'
              ? 44
              : 0;
          if (lightRadius <= 0) continue;

          const { sx, sy } = isoToScreen(tile.x, tile.y);
          const flicker = 0.92 + Math.sin(tSec * 9 + tile.x * 3 + tile.y) * 0.08;
          const r = lightRadius * flicker;
          const grad = ctx.createRadialGradient(sx, sy - 10, 3, sx, sy - 10, r);
          const alpha =
            firelightStrength *
            (bType === 'api_unggun' || bType === 'tungku_perundagian' ? 0.42 : 0.28);
          grad.addColorStop(0, `rgba(255, 210, 110, ${alpha.toFixed(2)})`);
          grad.addColorStop(0.5, `rgba(235, 130, 42, ${(alpha * 0.5).toFixed(2)})`);
          grad.addColorStop(1, 'rgba(235, 130, 42, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, sy - 10, r, 0, Math.PI * 2);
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
          // Subtle intermittent lightning flash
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
        for (const p of particlesRef.current) {
          if (isRain) {
            p.x += p.vx * 3.2 * speedMult * frameScale;
            p.y += p.vy * 3.4 * speedMult * frameScale;
            ctx.fillStyle = `rgba(147, 197, 253, ${p.alpha * 0.7})`;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 10);
          } else if (isSnow) {
            p.x += (p.vx + Math.sin(tSec + p.y * 0.02) * 0.6) * speedMult * frameScale;
            p.y += p.vy * 0.55 * speedMult * frameScale;
            ctx.fillStyle = `rgba(226, 244, 248, ${p.alpha * 0.75})`;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
          } else if (isAsh) {
            p.x += (p.vx * 0.5 + Math.cos(tSec + p.y * 0.015) * 0.7) * frameScale;
            p.y += p.vy * 0.4 * frameScale;
            ctx.fillStyle = `rgba(214, 195, 180, ${p.alpha * 0.65})`;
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

    const pos = getTileFromClientPos(e.clientX, e.clientY);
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
    setZoomDisplay(Math.round(nextZoom * 100));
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
      setZoomDisplay(Math.round(nextZoom * 100));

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
    const nextZoom = Math.max(0.6, Math.min(2.2, cameraRef.current.zoom + delta));
    const clamped = clampCamera(cameraRef.current.x, cameraRef.current.y);
    cameraRef.current = { x: clamped.x, y: clamped.y, zoom: nextZoom };
    setZoomDisplay(Math.round(nextZoom * 100));
  };

  const recenterCamera = () => {
    const z = getIdealZoom();
    cameraRef.current = { x: 0, y: -230, zoom: z };
    setZoomDisplay(Math.round(z * 100));
  };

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

      {/* Compact Camera Controls & Weather Atmosphere Note */}
      {interactive && (
        <div
          className={`absolute right-3 bottom-3 sm:right-4 sm:bottom-4 z-10 flex flex-col items-end gap-2 ${
            hideMobileControls || (placingBuilding && previewTile) ? 'hidden md:flex' : 'flex'
          }`}
        >
          {onChangeOverlay && (
            <div
              className="flex items-center gap-0.5 bg-[#1C2226]/92 border border-[#2E383F] rounded-lg p-1 shadow-md"
              role="group"
              aria-label="Lapisan overlay peta"
            >
              <Layers className="w-3.5 h-3.5 text-slate-400 mx-1.5 hidden sm:block shrink-0" />
              {OVERLAY_OPTIONS.map((opt) => {
                const active = overlayMode === opt.id;
                const floodHint =
                  opt.id === 'FLOOD' &&
                  state.floodCountdown !== null &&
                  state.floodCountdown > 0 &&
                  !state.sundalandFlooded;
                return (
                  <button
                    key={opt.id}
                    onClick={() => onChangeOverlay(opt.id)}
                    className={`px-2 sm:px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? opt.id === 'FLOOD'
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
            <button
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
              onClick={() => adjustZoom(-0.18)}
              title="Perkecil peta"
              className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:p-2 flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#2A333A] rounded transition-colors cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <div className="w-px h-4 bg-[#2E383F] mx-0.5" />
            <button
              onClick={recenterCamera}
              title="Pusatkan ke desa"
              className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:p-2 flex items-center justify-center text-slate-300 hover:text-[#F5B553] hover:bg-[#2A333A] rounded transition-colors cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-[#1C2226]/85 border border-[#2E383F] rounded-lg text-[11px] text-slate-300">
            <Compass className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" />
            <span className="text-[#F5B553] font-medium">{getDayPhase(dayProgress).label}</span>
            <span className="text-slate-500">·</span>
            <span>{WEATHER_META[state.weather].name}</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-400">Geser peta: tarik / cubit zoom / WASD</span>
          </div>
        </div>
      )}
    </div>
  );
};
