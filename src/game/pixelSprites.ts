import { ArchaeologySiteId, BiomeType, BuildingType, EraId, FaunaType, WorldTile } from './types';

// Crisp pixel drawing helper snapped to integer coordinates
function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export const TILE_W = 64;
export const TILE_H = 32;

export function isoToScreen(x: number, y: number): { sx: number; sy: number } {
  return {
    sx: (x - y) * (TILE_W / 2),
    sy: (x + y) * (TILE_H / 2),
  };
}

export function screenToIso(sx: number, sy: number): { x: number; y: number } {
  const halfW = TILE_W / 2;
  const halfH = TILE_H / 2;
  const x = Math.floor((sx / halfW + sy / halfH) / 2);
  const y = Math.floor((sy / halfH - sx / halfW) / 2);
  return { x, y };
}

interface TilePalette {
  top: string;
  topAlt: string;
  left: string;
  right: string;
  accent: string;
  depth: number;
}

const BIOME_PALETTE: Record<BiomeType, TilePalette> = {
  tundra_es: {
    top: '#78928C',
    topAlt: '#8EA8A2',
    left: '#4A5B5A',
    right: '#374546',
    accent: '#C9DFDB',
    depth: 10,
  },
  padang_rumput: {
    top: '#4F8B46',
    topAlt: '#5C9B4E',
    left: '#3B5E36',
    right: '#2B4628',
    accent: '#78B65C',
    depth: 10,
  },
  hutan_purba: {
    top: '#326938',
    topAlt: '#3D7841',
    left: '#2A492E',
    right: '#1E3522',
    accent: '#51924E',
    depth: 11,
  },
  sungai: {
    top: '#247BA0',
    topAlt: '#2E8EB5',
    left: '#1A5975',
    right: '#14445B',
    accent: '#78C9E5',
    depth: 5,
  },
  pesisir: {
    top: '#C7AC76',
    topAlt: '#D4BA84',
    left: '#8E784F',
    right: '#6E5C3B',
    accent: '#EDE0C2',
    depth: 7,
  },
  tambang_batu: {
    top: '#6B7278',
    topAlt: '#7B838A',
    left: '#4B5056',
    right: '#383C41',
    accent: '#A9B2B8',
    depth: 15,
  },
  tanah_vulkanik: {
    top: '#4F423B',
    topAlt: '#5D4E46',
    left: '#382E29',
    right: '#29211E',
    accent: '#786357',
    depth: 11,
  },
  laut: {
    top: '#164E6B',
    topAlt: '#1B5E80',
    left: '#10394E',
    right: '#0C2B3B',
    accent: '#4FA3C7',
    depth: 3,
  },
};

export function drawIsoTile(
  ctx: CanvasRenderingContext2D,
  tile: WorldTile,
  cx: number,
  cy: number,
  time: number,
  era: EraId,
  isHovered: boolean,
  isSelected: boolean,
  canExplore = false,
  hasFootpath = false
) {
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

  if (!tile.explored) {
    const topY = cy;
    ctx.beginPath();
    ctx.moveTo(cx, topY - hh);
    ctx.lineTo(cx + hw, topY);
    ctx.lineTo(cx, topY + hh);
    ctx.lineTo(cx - hw, topY);
    ctx.closePath();
    ctx.fillStyle = (tile.x + tile.y) % 2 === 0 ? '#18232A' : '#1C2830';
    ctx.fill();

    // Extruded dark rim
    ctx.beginPath();
    ctx.moveTo(cx - hw, topY);
    ctx.lineTo(cx, topY + hh);
    ctx.lineTo(cx, topY + hh + 6);
    ctx.lineTo(cx - hw, topY + 6);
    ctx.closePath();
    ctx.fillStyle = '#11191E';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + hw, topY);
    ctx.lineTo(cx, topY + hh);
    ctx.lineTo(cx, topY + hh + 6);
    ctx.lineTo(cx + hw, topY + 6);
    ctx.closePath();
    ctx.fillStyle = '#0D1318';
    ctx.fill();

    // Subtle drifting mist pixel bars
    const drift = Math.round(Math.sin(time * 0.9 + tile.x * 0.7 + tile.y * 0.5) * 3);
    px(ctx, cx - 10 + drift, topY - 3, 12, 2, 'rgba(148, 163, 184, 0.16)');
    px(ctx, cx - 2 - drift, topY + 3, 10, 2, 'rgba(148, 163, 184, 0.12)');

    ctx.strokeStyle = canExplore && (isHovered || isSelected) ? '#F5B553' : 'rgba(10, 14, 18, 0.35)';
    ctx.lineWidth = isSelected ? 2 : isHovered && canExplore ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(cx, topY - hh);
    ctx.lineTo(cx + hw, topY);
    ctx.lineTo(cx, topY + hh);
    ctx.lineTo(cx - hw, topY);
    ctx.closePath();
    if (isSelected) {
      ctx.fillStyle = 'rgba(217, 138, 43, 0.22)';
      ctx.fill();
    } else if (isHovered && canExplore) {
      ctx.fillStyle = 'rgba(245, 181, 83, 0.12)';
      ctx.fill();
    }
    ctx.stroke();
    return;
  }

  const pal = BIOME_PALETTE[tile.biome];
  const elevOffset =
    tile.elevation === 'tinggi' ? -5 : tile.elevation === 'laut' ? 4 : tile.elevation === 'rendah' ? 2 : 0;
  const topY = cy + elevOffset;

  // Top diamond
  ctx.beginPath();
  ctx.moveTo(cx, topY - hh);
  ctx.lineTo(cx + hw, topY);
  ctx.lineTo(cx, topY + hh);
  ctx.lineTo(cx - hw, topY);
  ctx.closePath();
  ctx.fillStyle = (tile.x + tile.y) % 2 === 0 ? pal.top : pal.topAlt;
  ctx.fill();

  // Left extruded cliff face
  ctx.beginPath();
  ctx.moveTo(cx - hw, topY);
  ctx.lineTo(cx, topY + hh);
  ctx.lineTo(cx, topY + hh + pal.depth);
  ctx.lineTo(cx - hw, topY + pal.depth);
  ctx.closePath();
  ctx.fillStyle = pal.left;
  ctx.fill();

  // Right extruded cliff face
  ctx.beginPath();
  ctx.moveTo(cx + hw, topY);
  ctx.lineTo(cx, topY + hh);
  ctx.lineTo(cx, topY + hh + pal.depth);
  ctx.lineTo(cx + hw, topY + pal.depth);
  ctx.closePath();
  ctx.fillStyle = pal.right;
  ctx.fill();

  // Subtle pixel grid bevel
  ctx.strokeStyle = 'rgba(10, 14, 18, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, topY - hh);
  ctx.lineTo(cx + hw, topY);
  ctx.lineTo(cx, topY + hh);
  ctx.lineTo(cx - hw, topY);
  ctx.closePath();
  ctx.stroke();

  // Procedural pixel micro-details per biome
  const hash = (tile.x * 37 + tile.y * 17) % 11;
  if (tile.biome === 'sungai' || tile.biome === 'laut') {
    const waveShift = Math.sin(time * 2.5 + tile.x * 0.9 + tile.y * 0.7) * 3;
    px(ctx, cx - 10 + waveShift, topY - 3, 8, 2, pal.accent);
    px(ctx, cx + 2 - waveShift, topY + 4, 10, 2, pal.accent);
  } else if (tile.biome === 'tundra_es') {
    // Frost speckles
    px(ctx, cx - 12 + hash, topY - 3, 4, 2, pal.accent);
    px(ctx, cx + 4 - (hash % 5), topY + 3, 5, 2, '#DDECE9');
    if (hash > 6) px(ctx, cx - 2, topY + 6, 3, 2, '#5F7772');
  } else if (tile.biome === 'padang_rumput') {
    px(ctx, cx - 9 + (hash % 7), topY - 2, 2, 3, pal.accent);
    px(ctx, cx + 6 - (hash % 4), topY + 3, 2, 3, '#3E7138');
    if (hash % 3 === 0) px(ctx, cx + 1, topY - 5, 2, 2, '#D8C768');
  } else if (tile.biome === 'pesisir') {
    // Tiny Kjokkenmoddinger shells
    px(ctx, cx - 8 + hash, topY + 1, 3, 2, '#F5EFE0');
    px(ctx, cx + 6, topY - 3, 2, 2, '#EFE2C6');
    px(ctx, cx - 3, topY + 6, 4, 2, '#B09460');
  } else if (tile.biome === 'tanah_vulkanik') {
    px(ctx, cx - 10 + hash, topY, 4, 2, '#6A564B');
    px(ctx, cx + 3, topY - 4, 3, 2, '#8F7668');
    px(ctx, cx - 2, topY + 5, 3, 2, '#3D322D');
  } else if (tile.biome === 'tambang_batu' && !tile.building) {
    // Pixel rock outcrop + glinting ore flecks
    px(ctx, cx - 12, topY - 12, 16, 10, '#596066');
    px(ctx, cx - 8, topY - 16, 10, 6, '#7C858C');
    px(ctx, cx + 2, topY - 9, 10, 9, '#484D52');
    px(ctx, cx - 6, topY - 13, 3, 2, '#D98A2B'); // Copper/tin ore gleam
    px(ctx, cx + 5, topY - 6, 2, 2, '#38BDF8'); // Obsidian/mineral glint
  }

  // Subtle trodden village dirt trail dots connecting nearby structures
  if (
    hasFootpath &&
    !tile.building &&
    tile.biome !== 'laut' &&
    tile.biome !== 'sungai' &&
    tile.biome !== 'tambang_batu'
  ) {
    px(ctx, cx - 6, topY - 1, 5, 2, 'rgba(176, 144, 96, 0.55)');
    px(ctx, cx + 1, topY + 2, 5, 2, 'rgba(160, 128, 84, 0.50)');
    px(ctx, cx - 2, topY + 4, 3, 2, 'rgba(196, 164, 114, 0.45)');
  }

  // Draw lush pixel trees if Hutan Purba and no building
  if (tile.biome === 'hutan_purba' && !tile.building) {
    const isIce = era === 'PLEISTOSEN';
    const positions = [
      { ox: -10, oy: -4, s: 1 },
      { ox: 8, oy: -1, s: 0.9 },
      { ox: -1, oy: 4, s: 1.05 },
    ];
    for (const p of positions) {
      const tx = cx + p.ox;
      const ty = topY + p.oy;
      // Shadow
      px(ctx, tx - 5, ty + 1, 10, 3, 'rgba(0,0,0,0.28)');
      // Trunk
      px(ctx, tx - 2, ty - 9, 4, 11, '#5A3E2B');
      px(ctx, tx - 1, ty - 9, 2, 10, '#735139');
      // Layered pixel canopy
      const cDark = isIce ? '#234F43' : '#1E5631';
      const cMid = isIce ? '#326B5B' : '#2E7D32';
      const cLight = isIce ? '#8EB5AA' : '#58A54C';
      px(ctx, tx - 8, ty - 16, 16, 8, cDark);
      px(ctx, tx - 6, ty - 21, 12, 7, cMid);
      px(ctx, tx - 4, ty - 23, 8, 4, cLight);
      if (isIce) {
        // Light frost cap during Ice Age
        px(ctx, tx - 3, ty - 23, 5, 2, '#D7EBE7');
      }
    }
  }

  // Selection or hover diamond outline
  if (isSelected || isHovered) {
    ctx.beginPath();
    ctx.moveTo(cx, topY - hh);
    ctx.lineTo(cx + hw, topY);
    ctx.lineTo(cx, topY + hh);
    ctx.lineTo(cx - hw, topY);
    ctx.closePath();
    if (isSelected) {
      ctx.fillStyle = 'rgba(217, 138, 43, 0.24)';
      ctx.fill();
      ctx.strokeStyle = '#F5B553';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

export function drawBuildingSprite(
  ctx: CanvasRenderingContext2D,
  type: BuildingType,
  cx: number,
  cy: number,
  elevation: WorldTile['elevation'],
  time: number,
  ghost?: { valid: boolean },
  bannerColor = '#D14949',
  level = 1
) {
  const elevOffset = elevation === 'tinggi' ? -5 : elevation === 'rendah' ? 2 : 0;
  const by = cy + elevOffset;

  ctx.save();
  if (ghost) {
    ctx.globalAlpha = 0.72;
  }

  // Ground shadow
  px(ctx, cx - 16, by - 3, 32, 8, 'rgba(0, 0, 0, 0.28)');

  switch (type) {
    case 'api_unggun': {
      // Ring of river stones
      px(ctx, cx - 10, by - 3, 20, 6, '#5D656B');
      px(ctx, cx - 8, by - 5, 16, 8, '#7A838A');
      px(ctx, cx - 6, by - 3, 12, 4, '#2B211E');
      // Crossed logs
      px(ctx, cx - 6, by - 4, 12, 3, '#6B4423');
      px(ctx, cx - 4, by - 6, 8, 3, '#855730');
      // Animated flickering pixel fire
      const f = Math.floor(time * 9) % 3;
      px(ctx, cx - 5, by - 12 - f, 10, 8 + f, '#DC2626');
      px(ctx, cx - 4, by - 14 + (f === 1 ? -2 : 0), 8, 8, '#F59E0B');
      px(ctx, cx - 2, by - 11 - f, 4, 5, '#FEF08A');
      // Rising spark
      const sparkY = (time * 24) % 16;
      px(ctx, cx - 2 + Math.sin(time * 5) * 4, by - 16 - sparkY, 2, 2, '#FDE047');
      break;
    }

    case 'abris_kulit': {
      // Curved prehistoric hide tent with timber frame
      px(ctx, cx - 15, by - 14, 30, 15, '#8B6543');
      px(ctx, cx - 13, by - 20, 26, 8, '#A67C52');
      px(ctx, cx - 8, by - 24, 16, 5, '#C49A6C');
      // Timber poles sticking out top
      px(ctx, cx - 3, by - 27, 2, 6, '#5A3A22');
      px(ctx, cx + 2, by - 27, 2, 6, '#5A3A22');
      // Dark doorway + warm inner glow
      px(ctx, cx - 4, by - 10, 8, 11, '#261A14');
      px(ctx, cx - 2, by - 5, 4, 4, '#D97706');
      // Stitch details
      px(ctx, cx - 11, by - 12, 2, 10, '#6E4C30');
      px(ctx, cx + 9, by - 12, 2, 10, '#6E4C30');
      break;
    }

    case 'pos_pemburu': {
      // Leather drying rack + wooden hut + spears
      px(ctx, cx - 16, by - 16, 16, 16, '#7C5A3B');
      px(ctx, cx - 18, by - 20, 20, 6, '#9B754B');
      px(ctx, cx - 12, by - 9, 6, 9, '#2A1D15');
      // Drying rack on right
      px(ctx, cx + 3, by - 16, 2, 16, '#593B22');
      px(ctx, cx + 13, by - 16, 2, 16, '#593B22');
      px(ctx, cx + 3, by - 15, 12, 2, '#593B22');
      px(ctx, cx + 5, by - 13, 8, 9, '#C48B5C'); // stretched pelt
      // Spear rack
      px(ctx, cx - 2, by - 24, 2, 16, '#8B6947');
      px(ctx, cx - 2, by - 26, 2, 3, '#CBD5E1');
      break;
    }

    case 'kemah_penebang': {
      // Lean-to timber shelter + stacked hardwood logs & bamboo + chopping stump
      px(ctx, cx - 17, by - 14, 18, 14, '#5E4229');
      px(ctx, cx - 19, by - 19, 22, 6, '#7D5A38');
      px(ctx, cx - 15, by - 22, 14, 4, '#4E7A3C'); // woven palm thatch edge
      // Stacked timber logs on right
      px(ctx, cx + 3, by - 6, 14, 4, '#7A4F2B');
      px(ctx, cx + 3, by - 6, 3, 4, '#C89E6E');
      px(ctx, cx + 5, by - 10, 12, 4, '#8E5E35');
      px(ctx, cx + 5, by - 10, 3, 4, '#D6AE7E');
      px(ctx, cx + 7, by - 13, 8, 3, '#6C8F43'); // bamboo bundle
      // Chopping stump + embedded stone chopper axe
      px(ctx, cx - 4, by - 5, 6, 6, '#6E4726');
      px(ctx, cx - 4, by - 6, 6, 2, '#D2A876');
      px(ctx, cx - 1, by - 11, 2, 6, '#8F6842');
      px(ctx, cx - 3, by - 11, 3, 3, '#94A3B8');
      break;
    }

    case 'pengasapan': {
      // Bamboo smoking rack over slow fire with drifting pixel smoke
      px(ctx, cx - 12, by - 4, 24, 5, '#595E63');
      px(ctx, cx - 6, by - 4, 12, 3, '#B45309');
      // Bamboo legs
      px(ctx, cx - 10, by - 18, 2, 16, '#8F7748');
      px(ctx, cx + 8, by - 18, 2, 16, '#8F7748');
      px(ctx, cx - 12, by - 16, 24, 3, '#A68D59');
      // Hanging smoked fish/meat
      px(ctx, cx - 7, by - 13, 4, 6, '#B95E3E');
      px(ctx, cx - 1, by - 13, 4, 6, '#A3482E');
      px(ctx, cx + 4, by - 13, 3, 6, '#94A3B8');
      // Rising smoke puffs
      const s1 = (time * 14) % 18;
      const s2 = ((time * 14) + 9) % 18;
      px(ctx, cx - 4 + Math.sin(time * 2) * 3, by - 20 - s1, 5, 4, 'rgba(203, 213, 225, 0.55)');
      px(ctx, cx + 2 + Math.cos(time * 2) * 3, by - 20 - s2, 4, 4, 'rgba(203, 213, 225, 0.4)');
      break;
    }

    case 'tambang_galian': {
      // Quarry terraced stone cut + wooden crane/scaffold
      px(ctx, cx - 16, by - 10, 32, 11, '#586068');
      px(ctx, cx - 12, by - 17, 24, 8, '#737D87');
      px(ctx, cx - 6, by - 12, 12, 10, '#272C30'); // mine entrance
      // Wooden timber supports
      px(ctx, cx - 7, by - 14, 2, 12, '#78502D');
      px(ctx, cx + 5, by - 14, 2, 12, '#78502D');
      px(ctx, cx - 8, by - 15, 16, 2, '#91633B');
      // Ore pile
      px(ctx, cx + 8, by - 4, 7, 5, '#475569');
      px(ctx, cx + 10, by - 5, 3, 2, '#F59E0B');
      break;
    }

    case 'rumah_panggung': {
      // Classic Nusantara Austronesian stilt house
      // Wooden stilts
      px(ctx, cx - 13, by - 8, 3, 10, '#543822');
      px(ctx, cx - 2, by - 8, 3, 10, '#543822');
      px(ctx, cx + 10, by - 8, 3, 10, '#543822');
      // Bamboo floor deck
      px(ctx, cx - 15, by - 10, 30, 3, '#9C7A4C');
      // Woven timber walls
      px(ctx, cx - 13, by - 21, 26, 11, '#7A5636');
      px(ctx, cx - 13, by - 21, 13, 11, '#8F6642'); // lit left side
      // Door & warm window
      px(ctx, cx - 9, by - 18, 5, 8, '#2C1D13');
      px(ctx, cx + 3, by - 18, 5, 5, '#F59E0B');
      // Steep curved Nusantara saddle roof
      px(ctx, cx - 19, by - 25, 38, 5, '#59422C');
      px(ctx, cx - 16, by - 30, 32, 6, '#705438');
      px(ctx, cx - 12, by - 34, 24, 5, '#8A6A48');
      // Curved eaves horn tips
      px(ctx, cx - 20, by - 28, 3, 4, '#8A6A48');
      px(ctx, cx + 17, by - 28, 3, 4, '#8A6A48');
      // Ladder
      px(ctx, cx - 8, by - 9, 2, 10, '#A88254');
      px(ctx, cx - 5, by - 9, 2, 10, '#A88254');
      break;
    }

    case 'lumbung_pangan': {
      // Tall curved-roof Indonesian Lumbung Leuit granary
      px(ctx, cx - 10, by - 7, 3, 9, '#573B24');
      px(ctx, cx + 7, by - 7, 3, 9, '#573B24');
      // Granary body
      px(ctx, cx - 11, by - 17, 22, 11, '#8C6842');
      px(ctx, cx - 11, by - 17, 11, 11, '#A37B50');
      // Tall bulbous thatched roof
      px(ctx, cx - 15, by - 22, 30, 6, '#B88D44');
      px(ctx, cx - 13, by - 28, 26, 7, '#CCA052');
      px(ctx, cx - 9, by - 34, 18, 7, '#DEB364');
      px(ctx, cx - 5, by - 38, 10, 5, '#E8C57B');
      // Small high hatch
      px(ctx, cx - 3, by - 15, 6, 5, '#2E2014');
      break;
    }

    case 'ladang_padi': {
      // Terraced golden-green paddy plots with gently swaying stalks
      const sway = Math.round(Math.sin(time * 2.5 + cx * 0.05));
      // Irrigated soil beds
      px(ctx, cx - 18, by - 7, 36, 12, '#3D6133');
      px(ctx, cx - 14, by - 11, 28, 6, '#48733B');
      // Water channels
      px(ctx, cx - 16, by - 2, 32, 2, '#3A8CA8');
      // Rows of golden rice stalks
      for (let i = -14; i <= 12; i += 5) {
        px(ctx, cx + i + sway, by - 13, 3, 6, '#84B844');
        px(ctx, cx + i + sway, by - 15, 3, 3, '#E2B84A');
        px(ctx, cx + i - sway, by - 5, 3, 6, '#6FA336');
        px(ctx, cx + i - sway, by - 7, 3, 2, '#D9A73B');
      }
      break;
    }

    case 'bengkel_tembikar': {
      // Artisan pavilion + clay pots + kiln
      px(ctx, cx - 15, by - 15, 22, 14, '#7E5E42');
      px(ctx, cx - 17, by - 21, 26, 7, '#A07852');
      px(ctx, cx - 12, by - 25, 16, 5, '#B88E65');
      // Terracotta pots outside
      px(ctx, cx + 9, by - 6, 5, 6, '#C86D44');
      px(ctx, cx + 10, by - 8, 3, 2, '#E08256');
      px(ctx, cx + 15, by - 5, 4, 5, '#B35B35');
      // Kiln ember
      px(ctx, cx - 9, by - 7, 6, 6, '#EA580C');
      px(ctx, cx - 8, by - 5, 4, 3, '#FDE047');
      break;
    }

    case 'punden_berundak': {
      // Iconic stepped megalithic stone pyramid with Menhir obelisk
      // Tier 1 base
      px(ctx, cx - 20, by - 8, 40, 10, '#5A636A');
      px(ctx, cx - 20, by - 8, 20, 10, '#6E7880');
      // Tier 2
      px(ctx, cx - 15, by - 16, 30, 8, '#6B757D');
      px(ctx, cx - 15, by - 16, 15, 8, '#808B94');
      // Tier 3
      px(ctx, cx - 10, by - 23, 20, 7, '#7D8890');
      px(ctx, cx - 10, by - 23, 10, 7, '#939FA8');
      // Central staircase
      px(ctx, cx - 3, by - 22, 6, 23, '#434A50');
      px(ctx, cx - 2, by - 19, 4, 2, '#9BA6AF');
      px(ctx, cx - 2, by - 13, 4, 2, '#9BA6AF');
      px(ctx, cx - 2, by - 7, 4, 2, '#9BA6AF');
      // Standing Menhir at summit
      px(ctx, cx - 3, by - 36, 6, 14, '#8E9AA3');
      px(ctx, cx - 2, by - 38, 4, 3, '#B6C1C9');
      break;
    }

    case 'tungku_perundagian': {
      // Heavy bronze metallurgy furnace + glowing molten core + Nekara drum
      px(ctx, cx - 14, by - 18, 22, 18, '#4F565C');
      px(ctx, cx - 10, by - 26, 14, 9, '#626B73');
      px(ctx, cx - 7, by - 31, 8, 6, '#43494F');
      // Glowing molten opening
      const pulse = Math.floor(time * 6) % 2;
      px(ctx, cx - 7, by - 10, 8, 8, '#DC2626');
      px(ctx, cx - 5, by - 8 - pulse, 4, 5, '#FACC15');
      // Bronze Nekara drum beside furnace
      px(ctx, cx + 10, by - 10, 8, 10, '#B8893E');
      px(ctx, cx + 9, by - 11, 10, 3, '#DFB15B');
      px(ctx, cx + 11, by - 6, 6, 2, '#7C5A24');
      // Rising furnace smoke
      const sm = (time * 16) % 18;
      px(ctx, cx - 5, by - 34 - sm, 6, 4, 'rgba(148, 163, 184, 0.55)');
      break;
    }

    case 'dermaga_barter': {
      // Wooden coastal pier + Perahu Cadik outrigger boat
      px(ctx, cx - 18, by - 7, 36, 5, '#8A633C');
      px(ctx, cx - 16, by - 2, 3, 6, '#573B22');
      px(ctx, cx - 2, by - 2, 3, 6, '#573B22');
      px(ctx, cx + 13, by - 2, 3, 6, '#573B22');
      // Storage crates & spice jars
      px(ctx, cx - 14, by - 13, 8, 6, '#B88B4A');
      px(ctx, cx - 5, by - 11, 5, 4, '#C86D44');
      // Outrigger boat gently bobbing
      const bob = Math.round(Math.sin(time * 3) * 1.5);
      px(ctx, cx + 4, by - 10 + bob, 14, 4, '#6B4226');
      px(ctx, cx + 10, by - 26 + bob, 2, 17, '#9C7346'); // mast
      // Triangular Austronesian sail
      px(ctx, cx + 12, by - 24 + bob, 8, 12, '#EDE5D0');
      px(ctx, cx + 12, by - 20 + bob, 11, 6, '#DFD3B6');
      break;
    }

    case 'benteng_kayu': {
      // Wooden palisade + stone bastion + fluttering banner
      px(ctx, cx - 18, by - 14, 36, 15, '#5E666E');
      // Log palisade tips
      for (let i = -16; i <= 14; i += 4) {
        px(ctx, cx + i, by - 21, 3, 9, '#7A5432');
        px(ctx, cx + i, by - 23, 2, 2, '#9A6D44');
      }
      // Watchtower center
      px(ctx, cx - 7, by - 31, 14, 15, '#6F4C2E');
      px(ctx, cx - 9, by - 35, 18, 5, '#8C623B');
      // Animated banner
      const wave = Math.floor(time * 5) % 2;
      px(ctx, cx + 2, by - 44, 2, 10, '#CBD5E1');
      px(ctx, cx + 4, by - 44 + wave, 8, 5, bannerColor);
      px(ctx, cx + 6, by - 43 + wave, 4, 2, '#F5B553');
      break;
    }

    case 'pendopo_kedatuan': {
      // Grand Tiered Nusantara Royal Pendopo & Prasasti Yupa
      // Carved andesite stone foundation
      px(ctx, cx - 22, by - 7, 44, 9, '#6C757D');
      px(ctx, cx - 19, by - 11, 38, 5, '#87919A');
      // Carved pillars & warm royal interior
      px(ctx, cx - 16, by - 22, 32, 11, '#3B2518');
      for (let i = -15; i <= 13; i += 7) {
        px(ctx, cx + i, by - 22, 3, 12, '#B6803A');
      }
      // Tier 1 Grand Roof
      px(ctx, cx - 23, by - 27, 46, 6, '#7C3626');
      px(ctx, cx - 19, by - 32, 38, 6, '#9B4631');
      // Tier 2 Joglo Crown Roof
      px(ctx, cx - 13, by - 38, 26, 7, '#B25238');
      px(ctx, cx - 7, by - 43, 14, 6, '#C86443');
      // Golden bronze Mustaka finial
      px(ctx, cx - 2, by - 49, 4, 7, '#F5B553');
      px(ctx, cx - 1, by - 51, 2, 3, '#FEF08A');
      // Prasasti Yupa stone stele in front right
      px(ctx, cx + 15, by - 14, 5, 11, '#B4BEC6');
      px(ctx, cx + 16, by - 12, 3, 1, '#D98A2B');
      px(ctx, cx + 16, by - 9, 3, 1, '#D98A2B');
      break;
    }

    case 'balai_tabib': {
      // Bamboo herbalist pavilion with drying herb bundles & stone mortar
      px(ctx, cx - 15, by - 6, 30, 8, '#6B4C35');
      px(ctx, cx - 13, by - 16, 26, 11, '#3B2C20');
      // Bamboo posts
      px(ctx, cx - 13, by - 18, 2, 13, '#C2A86B');
      px(ctx, cx + 11, by - 18, 2, 13, '#C2A86B');
      // Leaf-thatched pitched roof
      px(ctx, cx - 17, by - 21, 34, 5, '#3E7A4B');
      px(ctx, cx - 13, by - 25, 26, 5, '#4E945D');
      px(ctx, cx - 8, by - 28, 16, 4, '#66B075');
      // Hanging dried medicinal herbs & warm lantern
      px(ctx, cx - 9, by - 15, 3, 5, '#84CC16');
      px(ctx, cx - 4, by - 15, 3, 4, '#22C55E');
      px(ctx, cx + 4, by - 15, 3, 5, '#D97706');
      const glow = Math.floor(time * 5) % 2;
      px(ctx, cx + 1, by - 13, 3, 3, glow ? '#FDE047' : '#F59E0B');
      // Stone lumpang mortar in front
      px(ctx, cx + 9, by - 4, 6, 5, '#788088');
      px(ctx, cx + 11, by - 7, 2, 4, '#9CA3AF');
      break;
    }

    case 'menara_pantau': {
      // Tall stilted timber watchtower with lookout deck & signal brazier
      px(ctx, cx - 9, by - 24, 3, 25, '#6B4423');
      px(ctx, cx + 6, by - 24, 3, 25, '#6B4423');
      px(ctx, cx - 7, by - 13, 14, 2, '#8B5A2B');
      px(ctx, cx - 7, by - 6, 14, 2, '#8B5A2B');
      // Lookout platform & railings
      px(ctx, cx - 12, by - 26, 24, 4, '#9A6D44');
      px(ctx, cx - 12, by - 31, 2, 6, '#7A5432');
      px(ctx, cx + 10, by - 31, 2, 6, '#7A5432');
      px(ctx, cx - 11, by - 31, 22, 2, '#B68553');
      // Small thatch canopy
      px(ctx, cx - 13, by - 39, 26, 4, '#8A673B');
      px(ctx, cx - 9, by - 42, 18, 4, '#A67E4A');
      // Signal torch flame
      const f = Math.floor(time * 7) % 2;
      px(ctx, cx - 2, by - 35, 4, 4, '#EA580C');
      px(ctx, cx - 1, by - 37 - f, 2, 3, '#FEF08A');
      break;
    }

    case 'jembatan_bambu': {
      // Lashed bamboo arch footbridge spanning across river tiles
      // Submerged support pilings
      px(ctx, cx - 14, by - 2, 3, 9, '#5C3D24');
      px(ctx, cx + 11, by - 2, 3, 9, '#5C3D24');
      px(ctx, cx - 2, by - 3, 4, 10, '#6E4B2E');
      // Arched bamboo plank deck
      px(ctx, cx - 20, by - 5, 40, 6, '#B99252');
      px(ctx, cx - 16, by - 8, 32, 5, '#D1AB66');
      for (let i = -16; i <= 14; i += 4) {
        px(ctx, cx + i, by - 8, 2, 6, '#8F6A34');
      }
      // Side bamboo rope handrails
      px(ctx, cx - 18, by - 13, 36, 2, '#E2C282');
      px(ctx, cx - 16, by - 13, 2, 7, '#A67C41');
      px(ctx, cx - 1, by - 14, 2, 8, '#A67C41');
      px(ctx, cx + 14, by - 13, 2, 7, '#A67C41');
      break;
    }

    case 'tambak_garam': {
      // Terraced coastal brine evaporation ponds + sparkling white salt mounds
      px(ctx, cx - 18, by - 7, 36, 13, '#7C684C');
      // Brine basins
      px(ctx, cx - 15, by - 5, 13, 8, '#38BDF8');
      px(ctx, cx + 2, by - 5, 13, 8, '#7DD3FC');
      // Sparkling white salt crystals & harvest mound
      const glint = Math.floor(time * 4) % 2;
      px(ctx, cx - 12, by - 3, 6, 4, '#F8FAFC');
      px(ctx, cx + 5, by - 6, 7, 5, '#F1F5F9');
      px(ctx, cx + 7, by - 8, 3, 3, glint ? '#FFFFFF' : '#E2E8F0');
      // Drying rack awning
      px(ctx, cx - 16, by - 14, 12, 3, '#A67E4A');
      px(ctx, cx - 15, by - 12, 2, 7, '#7A5432');
      px(ctx, cx - 6, by - 12, 2, 7, '#7A5432');
      break;
    }

    case 'kandang_ternak': {
      // Bamboo livestock corral with thatched shelter & domesticated banteng/pig silhouettes
      // Bamboo fence enclosure
      px(ctx, cx - 18, by - 4, 36, 2, '#B68A4C');
      px(ctx, cx - 18, by + 2, 36, 2, '#9A703A');
      for (let i = -18; i <= 16; i += 6) {
        px(ctx, cx + i, by - 7, 2, 11, '#855E2E');
      }
      // Corner thatched lean-to shelter
      px(ctx, cx - 16, by - 16, 15, 5, '#8A673B');
      px(ctx, cx - 14, by - 19, 11, 4, '#A67E4A');
      px(ctx, cx - 15, by - 11, 2, 9, '#6B4423');
      px(ctx, cx - 4, by - 11, 2, 9, '#6B4423');
      // Animated livestock inside corral
      const sway = Math.round(Math.sin(time * 2.2) * 1.5);
      px(ctx, cx + 1 + sway, by - 8, 9, 5, '#5C3A28');
      px(ctx, cx + 8 + sway, by - 9, 4, 4, '#3E2723');
      px(ctx, cx + 10 + sway, by - 11, 2, 2, '#EFEBE9');
      px(ctx, cx + 2 + sway, by - 3, 2, 3, '#D7CCC8');
      px(ctx, cx + 7 + sway, by - 3, 2, 3, '#D7CCC8');
      break;
    }

    case 'saluran_irigasi': {
      // Stone-lined Subak water sluice gate with animated flowing turquoise channel
      px(ctx, cx - 18, by - 6, 36, 11, '#6C757D');
      px(ctx, cx - 16, by - 4, 32, 7, '#1D7494');
      const flow = Math.round((time * 12) % 8);
      px(ctx, cx - 14 + flow, by - 2, 7, 2, '#7DD3FC');
      px(ctx, cx - 2 + (flow % 6), by + 1, 8, 2, '#BAE6FD');
      // Timber sluice gate arch
      px(ctx, cx - 5, by - 17, 3, 16, '#7A5432');
      px(ctx, cx + 3, by - 17, 3, 16, '#7A5432');
      px(ctx, cx - 7, by - 18, 15, 3, '#A6784B');
      px(ctx, cx - 2, by - 14, 5, 7, '#C2945B');
      break;
    }

    case 'pasar_barter': {
      // Vibrant Nusantara barter market with twin woven canopies & stacked trade wares
      px(ctx, cx - 20, by - 4, 40, 8, '#7A6855');
      // Left stall (terracotta awning)
      px(ctx, cx - 18, by - 18, 16, 5, '#B24B34');
      px(ctx, cx - 16, by - 21, 12, 4, '#D66549');
      px(ctx, cx - 17, by - 13, 2, 11, '#7A5432');
      px(ctx, cx - 4, by - 13, 2, 11, '#7A5432');
      // Right stall (amber/gold awning)
      px(ctx, cx + 2, by - 17, 16, 5, '#C88024');
      px(ctx, cx + 4, by - 20, 12, 4, '#E8A543');
      px(ctx, cx + 3, by - 12, 2, 10, '#7A5432');
      px(ctx, cx + 16, by - 12, 2, 10, '#7A5432');
      // Trade crates, ceramic jars & clan flag
      px(ctx, cx - 14, by - 8, 5, 5, '#D98A2B');
      px(ctx, cx - 8, by - 7, 4, 4, '#CBD5E1');
      px(ctx, cx + 6, by - 8, 5, 5, '#38BDF8');
      px(ctx, cx + 12, by - 7, 4, 4, '#F5B553');
      px(ctx, cx - 1, by - 27, 2, 18, '#B89F74');
      px(ctx, cx + 1, by - 27, 6, 4, bannerColor);
      break;
    }

    case 'galangan_cadik': {
      // Coastal Austronesian shipyard with timber slipway, outrigger hull cradle & gantry
      // Timber pier & slipway rails
      px(ctx, cx - 20, by - 5, 40, 8, '#734F31');
      px(ctx, cx - 18, by - 3, 36, 4, '#926742');
      // Half-built outrigger boat hull on drydock cradles
      px(ctx, cx - 12, by - 11, 24, 6, '#5C371E');
      px(ctx, cx - 9, by - 13, 18, 4, '#8A5632');
      px(ctx, cx + 11, by - 14, 4, 5, '#5C371E'); // prow
      px(ctx, cx - 10, by - 5, 20, 2, '#D1AB66'); // cadik beam
      // Timber hoist frame & sailcloth roll
      px(ctx, cx - 15, by - 28, 3, 23, '#6B4423');
      px(ctx, cx - 15, by - 28, 16, 3, '#8B5A2B');
      px(ctx, cx - 1, by - 25, 2, 11, '#E2D4B7');
      px(ctx, cx + 10, by - 24, 2, 18, '#C2A878');
      px(ctx, cx + 12, by - 24, 7, 5, bannerColor);
      break;
    }

    case 'balai_aksara': {
      // Carved stone-base scriptorium pavilion with lontar racks & glowing inscription stele
      px(ctx, cx - 18, by - 6, 36, 8, '#7A838B');
      px(ctx, cx - 15, by - 10, 30, 5, '#96A0A9');
      // Open carved library columns
      px(ctx, cx - 13, by - 21, 26, 11, '#2D211B');
      px(ctx, cx - 13, by - 21, 3, 12, '#B6803A');
      px(ctx, cx + 10, by - 21, 3, 12, '#B6803A');
      // Lontar manuscript shelves inside
      px(ctx, cx - 8, by - 17, 16, 2, '#E5D3A3');
      px(ctx, cx - 8, by - 13, 16, 2, '#D6C08A');
      // Tiered Nusantara pavilion roof
      px(ctx, cx - 19, by - 25, 38, 5, '#7A3528');
      px(ctx, cx - 14, by - 30, 28, 5, '#9E4735');
      px(ctx, cx - 8, by - 34, 16, 5, '#BF5B44');
      px(ctx, cx - 2, by - 38, 4, 5, '#F5B553');
      // Glowing inscribed Yupa stele beside entrance
      px(ctx, cx + 14, by - 15, 5, 11, '#CBD5E1');
      px(ctx, cx + 15, by - 13, 3, 1, '#38BDF8');
      px(ctx, cx + 15, by - 10, 3, 1, '#F5B553');
      break;
    }
  }

  // Architectural evolution overlays for Level 2 & Level 3 upgrades
  if (level >= 2) {
    // Reinforced dressed stone plinth under upgraded structure
    px(ctx, cx - 17, by + 2, 34, 3, '#6C757D');
    px(ctx, cx - 15, by + 1, 30, 2, '#9AA3AB');
    if (level >= 3) {
      // Terraced royal stone trim & warm bronze corner studs
      px(ctx, cx - 19, by + 4, 38, 2, '#4F575E');
      px(ctx, cx - 18, by + 1, 2, 3, '#F5B553');
      px(ctx, cx + 16, by + 1, 2, 3, '#F5B553');
    }

    switch (type) {
      case 'api_unggun': {
        // Carved stone altar rim + side ember torches
        px(ctx, cx - 12, by - 5, 24, 3, '#8D969E');
        px(ctx, cx - 12, by - 11, 2, 7, '#6B4423');
        px(ctx, cx + 10, by - 11, 2, 7, '#6B4423');
        px(ctx, cx - 12, by - 13, 2, 2, '#F59E0B');
        px(ctx, cx + 10, by - 13, 2, 2, '#F59E0B');
        if (level >= 3) {
          px(ctx, cx - 13, by - 15, 3, 2, '#FEF08A');
          px(ctx, cx + 10, by - 15, 3, 2, '#FEF08A');
          px(ctx, cx - 8, by - 2, 16, 2, '#D98A2B');
        }
        break;
      }
      case 'abris_kulit':
      case 'rumah_panggung': {
        // Extended Nusantara saddle roof ridge & carved horn finials
        px(ctx, cx - 15, by - 26, 30, 3, '#9B4631');
        px(ctx, cx - 17, by - 29, 4, 3, '#C86443');
        px(ctx, cx + 13, by - 29, 4, 3, '#C86443');
        px(ctx, cx - 1, by - 29, 2, 4, bannerColor);
        if (level >= 3) {
          // Tiered ridge crest, gilded finials & clan pennant
          px(ctx, cx - 18, by - 31, 3, 3, '#F5B553');
          px(ctx, cx + 15, by - 31, 3, 3, '#F5B553');
          px(ctx, cx - 11, by - 29, 22, 2, '#F5B553');
          px(ctx, cx + 1, by - 36, 1, 8, '#D6C7A9');
          px(ctx, cx + 2, by - 36, 6, 4, bannerColor);
        }
        break;
      }
      case 'ladang_padi': {
        // Subak bamboo irrigation channel + raised earthen bunds
        px(ctx, cx - 16, by - 2, 32, 2, '#2E8EB5');
        px(ctx, cx - 14, by - 6, 2, 8, '#78C9E5');
        px(ctx, cx + 12, by - 6, 2, 8, '#78C9E5');
        if (level >= 3) {
          // Golden harvest scarecrow & shrine lantern
          px(ctx, cx - 1, by - 15, 2, 11, '#855730');
          px(ctx, cx - 5, by - 12, 10, 2, '#855730');
          px(ctx, cx - 2, by - 17, 4, 3, '#F5B553');
          px(ctx, cx - 10, by - 4, 20, 2, '#EAB308');
        }
        break;
      }
      case 'lumbung_pangan': {
        // Woven timber eaves & elevated granary ladder trim
        px(ctx, cx - 13, by - 24, 26, 2, '#D98A2B');
        px(ctx, cx - 4, by - 8, 8, 9, '#735139');
        px(ctx, cx - 3, by - 6, 6, 1, '#D9C29C');
        px(ctx, cx - 3, by - 3, 6, 1, '#D9C29C');
        if (level >= 3) {
          px(ctx, cx - 2, by - 32, 4, 5, '#F5B553');
          px(ctx, cx - 1, by - 34, 2, 2, '#FEF08A');
          px(ctx, cx - 14, by - 26, 28, 2, '#F5B553');
        }
        break;
      }
      case 'benteng_kayu': {
        // Corner watch platform & raised banner pole
        px(ctx, cx - 16, by - 21, 32, 3, '#8C6239');
        px(ctx, cx - 17, by - 24, 5, 3, '#A6784B');
        px(ctx, cx + 12, by - 24, 5, 3, '#A6784B');
        px(ctx, cx - 16, by - 32, 2, 10, '#C2A878');
        px(ctx, cx - 14, by - 32, 7, 4, bannerColor);
        if (level >= 3) {
          px(ctx, cx - 16, by - 18, 32, 2, '#9AA3AB');
          px(ctx, cx + 14, by - 32, 2, 10, '#C2A878');
          px(ctx, cx + 7, by - 32, 7, 4, bannerColor);
          px(ctx, cx - 17, by - 34, 4, 2, '#F5B553');
          px(ctx, cx + 13, by - 34, 4, 2, '#F5B553');
        }
        break;
      }
      case 'kemah_penebang': {
        // Stacked seasoned timber racks & awning ridge
        px(ctx, cx - 16, by - 6, 9, 5, '#7C4D25');
        px(ctx, cx - 15, by - 8, 7, 3, '#A46A38');
        px(ctx, cx - 11, by - 20, 22, 2, '#C28B4E');
        if (level >= 3) {
          px(ctx, cx + 8, by - 7, 8, 6, '#7C4D25');
          px(ctx, cx + 9, by - 9, 6, 3, '#D9A066');
          px(ctx, cx - 2, by - 26, 4, 4, '#F5B553');
        }
        break;
      }
      default: {
        // Ornate roof collar & clan banner pennant for specialized structures
        px(ctx, cx - 12, by - 25, 24, 2, '#C88D3B');
        px(ctx, cx + 12, by - 31, 2, 18, '#B89F74');
        px(ctx, cx + 14, by - 31, 6, 4, bannerColor);
        if (level >= 3) {
          px(ctx, cx - 2, by - 36, 4, 5, '#F5B553');
          px(ctx, cx - 1, by - 38, 2, 2, '#FEF08A');
          px(ctx, cx - 14, by - 31, 2, 18, '#B89F74');
          px(ctx, cx - 20, by - 31, 6, 4, bannerColor);
        }
        break;
      }
    }
  }

  if (ghost) {
    // Overlay valid green or invalid red tint diamond
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    ctx.beginPath();
    ctx.moveTo(cx, by - hh);
    ctx.lineTo(cx + hw, by);
    ctx.lineTo(cx, by + hh);
    ctx.lineTo(cx - hw, by);
    ctx.closePath();
    ctx.fillStyle = ghost.valid ? 'rgba(46, 158, 107, 0.35)' : 'rgba(209, 73, 73, 0.45)';
    ctx.fill();
    ctx.strokeStyle = ghost.valid ? '#34D399' : '#F87171';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

export function drawFaunaSprite(
  ctx: CanvasRenderingContext2D,
  type: FaunaType,
  count: number,
  cx: number,
  cy: number,
  elevation: WorldTile['elevation'],
  time: number
) {
  const elevOffset = elevation === 'tinggi' ? -5 : elevation === 'rendah' ? 2 : 0;
  const roamX = Math.round(Math.sin(time * (type === 'harimau' ? 1.6 : 0.9) + cx * 0.23) * 3.5);
  const bob = Math.round(Math.sin(time * 3.5 + cx * 0.1) * 1.5);
  const bx = cx + roamX;
  const by = cy + elevOffset + bob;

  // Shadow
  px(ctx, bx - 10, cy + elevOffset - 1, 20, 5, 'rgba(0,0,0,0.3)');
  cx = bx;

  switch (type) {
    case 'stegodon': {
      // Prehistoric Indonesian elephant with long curved tusks
      px(ctx, cx - 10, by - 16, 18, 12, '#6E6A66');
      px(ctx, cx - 10, by - 16, 14, 5, '#85807B'); // back highlight
      // Legs
      px(ctx, cx - 9, by - 5, 4, 6, '#57534E');
      px(ctx, cx + 3, by - 5, 4, 6, '#57534E');
      // Head & trunk
      px(ctx, cx + 6, by - 17, 7, 9, '#7A7570');
      px(ctx, cx + 11, by - 12, 3, 9, '#6E6A66');
      // Iconic long curved ivory tusks!
      px(ctx, cx + 12, by - 11, 7, 2, '#F5F0E1');
      px(ctx, cx + 17, by - 13, 3, 3, '#FFFFFF');
      // Eye
      px(ctx, cx + 9, by - 15, 2, 2, '#1C1917');
      break;
    }

    case 'banteng': {
      px(ctx, cx - 9, by - 13, 16, 9, '#4E342E');
      px(ctx, cx - 8, by - 5, 3, 6, '#D7CCC8'); // pale stockings
      px(ctx, cx + 3, by - 5, 3, 6, '#D7CCC8');
      px(ctx, cx + 5, by - 14, 6, 6, '#3E2723');
      // Curved horns
      px(ctx, cx + 8, by - 17, 2, 4, '#EFEBE9');
      px(ctx, cx + 10, by - 18, 2, 2, '#EFEBE9');
      break;
    }

    case 'rusa': {
      px(ctx, cx - 7, by - 11, 12, 6, '#A97142');
      px(ctx, cx - 6, by - 5, 2, 6, '#7C4F2B');
      px(ctx, cx + 2, by - 5, 2, 6, '#7C4F2B');
      px(ctx, cx + 3, by - 15, 5, 6, '#BD8352');
      // Antlers
      px(ctx, cx + 5, by - 19, 2, 4, '#E5D3B3');
      px(ctx, cx + 7, by - 18, 2, 2, '#E5D3B3');
      break;
    }

    case 'babi_hutan': {
      px(ctx, cx - 7, by - 9, 13, 7, '#4B443E');
      px(ctx, cx - 6, by - 3, 2, 4, '#36302B');
      px(ctx, cx + 3, by - 3, 2, 4, '#36302B');
      px(ctx, cx + 5, by - 8, 4, 4, '#635A52');
      px(ctx, cx + 8, by - 6, 2, 2, '#F1F5F9'); // tusk
      break;
    }

    case 'harimau': {
      // Striped Javan/Ngandong prehistoric tiger
      px(ctx, cx - 9, by - 10, 16, 6, '#EA580C');
      // Stripes
      px(ctx, cx - 5, by - 10, 2, 5, '#1C1917');
      px(ctx, cx - 1, by - 10, 2, 5, '#1C1917');
      px(ctx, cx + 3, by - 10, 2, 5, '#1C1917');
      // Legs & tail
      px(ctx, cx - 8, by - 4, 3, 5, '#C2410C');
      px(ctx, cx + 3, by - 4, 3, 5, '#C2410C');
      px(ctx, cx - 13, by - 11, 4, 2, '#EA580C');
      // Head
      px(ctx, cx + 6, by - 12, 6, 6, '#F97316');
      px(ctx, cx + 9, by - 10, 2, 2, '#FEF08A'); // fierce eye
      break;
    }
  }

  // Subtle herd count badge in crisp pixel font
  if (count > 1) {
    px(ctx, cx - 14, by - 22, 12, 10, 'rgba(18, 22, 25, 0.85)');
    ctx.fillStyle = type === 'harimau' ? '#F87171' : '#FDE68A';
    ctx.font = 'bold 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`x${count}`, cx - 8, by - 14);
  }
}

export interface VillagerSpriteOptions {
  activity?: 'WALK' | 'WORK' | 'REPAIR' | 'CARRY' | 'ENTERING';
  facingLeft?: boolean;
  tool?: 'HAMMER' | 'AXE' | 'HOE' | 'SPEAR' | 'BUNDLE';
  alpha?: number;
}

export function drawVillagerSprite(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  era: EraId,
  phase: number,
  opts?: VillagerSpriteOptions
) {
  const activity = opts?.activity ?? 'WALK';
  const facingLeft = opts?.facingLeft ?? false;
  const tool = opts?.tool;
  const alpha = opts?.alpha ?? 1;

  if (alpha <= 0.02) return;

  const isWalking = activity === 'WALK' || activity === 'CARRY' || activity === 'ENTERING';
  const step = isWalking ? Math.round(Math.abs(Math.sin(phase * 6)) * 2) : 0;
  const swing = activity === 'REPAIR' || activity === 'WORK' ? Math.sin(phase * 11) : 0;
  const outfitColor =
    era === 'PLEISTOSEN'
      ? '#9A6B46'
      : era === 'MESOLITIKUM'
      ? '#B47B49'
      : era === 'NEOLITIKUM'
      ? '#C25E3C'
      : era === 'MEGALITIKUM'
      ? '#2E7D6B'
      : '#D98A2B';

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(Math.round(sx), Math.round(sy));
  if (facingLeft) ctx.scale(-1, 1);

  // Shadow
  px(ctx, -3, -1, 6, 2, 'rgba(0,0,0,0.35)');
  // Legs
  px(ctx, -2, -4 - step, 2, 4, '#5C3D28');
  px(ctx, 1, -4 + (step === 0 ? 0 : -1), 2, 4, '#5C3D28');
  // Tunic / pelts
  px(ctx, -3, -9 - step, 6, 5, outfitColor);
  // Head
  px(ctx, -2, -13 - step, 4, 4, '#D9A077');
  // Hair / headband
  px(ctx, -2, -14 - step, 4, 2, '#1C1917');

  // Carried resource bundle or active animated tool
  if (activity === 'CARRY' || tool === 'BUNDLE') {
    px(ctx, 2, -11 - step, 5, 4, '#B98548');
    px(ctx, 3, -12 - step, 3, 2, '#EAB308');
  } else if (activity === 'REPAIR' || tool === 'HAMMER') {
    const raise = swing > 0 ? -4 : 1;
    px(ctx, 3, -10 + raise, 4, 2, '#9A6D44');
    px(ctx, 6, -12 + raise, 3, 4, '#CBD5E1');
  } else if (activity === 'WORK') {
    const raise = swing > 0 ? -3 : 1;
    if (tool === 'AXE') {
      px(ctx, 3, -10 + raise, 4, 2, '#8B5A2B');
      px(ctx, 6, -12 + raise, 3, 4, '#94A3B8');
    } else if (tool === 'HOE') {
      px(ctx, 3, -9 + raise, 5, 1, '#8B5A2B');
      px(ctx, 7, -9 + raise, 2, 3, '#A8A29E');
    } else if (tool === 'SPEAR') {
      px(ctx, 3, -14 + raise, 2, 10, '#7A5432');
      px(ctx, 3, -16 + raise, 2, 2, '#E2E8F0');
    } else {
      px(ctx, 3, -9 + raise, 3, 2, '#D9A077');
    }
  }

  ctx.restore();
}

export function drawRepairScaffolding(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  elevation: WorldTile['elevation'],
  time: number,
  progress = 0.5
) {
  const elevOffset = elevation === 'tinggi' ? -5 : elevation === 'laut' ? 4 : elevation === 'rendah' ? 2 : 0;
  const by = cy + elevOffset;

  ctx.save();
  // Lightweight bamboo repair scaffold poles flanking structure
  px(ctx, cx - 18, by - 22, 2, 22, '#B68A4C');
  px(ctx, cx + 16, by - 22, 2, 22, '#B68A4C');
  px(ctx, cx - 18, by - 14, 36, 2, '#D1AB66');
  px(ctx, cx - 18, by - 20, 36, 1, 'rgba(209, 171, 102, 0.7)');

  // Animated hammer sparks / wood chips
  const sparkA = (time * 9) % 1;
  const sparkB = (time * 9 + 0.5) % 1;
  px(ctx, cx - 6 - sparkA * 8, by - 18 - sparkA * 6, 2, 2, '#FDE047');
  px(ctx, cx + 5 + sparkB * 8, by - 16 - sparkB * 7, 2, 2, '#F5B553');
  px(ctx, cx + 1, by - 22 - sparkA * 5, 2, 2, '#FEF08A');

  // Compact active repair/build progress bar above structure
  const barW = 28;
  const bx = Math.round(cx - barW / 2);
  const byBar = Math.round(by - 34);
  px(ctx, bx - 1, byBar - 1, barW + 2, 5, 'rgba(18, 22, 25, 0.92)');
  px(ctx, bx, byBar, Math.max(2, Math.round(barW * Math.max(0.08, Math.min(1, progress)))), 3, '#F5B553');
  ctx.restore();
}

export function drawSiteSprite(
  ctx: CanvasRenderingContext2D,
  site: ArchaeologySiteId,
  claimed: boolean,
  cx: number,
  cy: number,
  elevation: WorldTile['elevation'],
  time: number
) {
  const elevOffset = elevation === 'tinggi' ? -5 : elevation === 'rendah' ? 2 : 0;
  const by = cy + elevOffset;

  ctx.save();
  // Ground shadow
  px(ctx, cx - 15, by - 2, 30, 7, 'rgba(0, 0, 0, 0.30)');

  switch (site) {
    case 'ceruk_maros': {
      // Karst limestone rock shelter with glowing ochre hand-stencil recess
      px(ctx, cx - 14, by - 16, 28, 17, '#7B776F');
      px(ctx, cx - 11, by - 22, 22, 8, '#979288');
      px(ctx, cx - 7, by - 25, 14, 4, '#B0ABA0');
      // Dark interior shelter arch
      px(ctx, cx - 8, by - 13, 16, 13, '#2B211E');
      // Iconic red-ochre parietal rock art hand silhouettes
      px(ctx, cx - 5, by - 10, 3, 4, '#D95338');
      px(ctx, cx + 1, by - 11, 3, 4, '#E86A4A');
      px(ctx, cx - 1, by - 7, 4, 2, '#F59E0B');
      break;
    }
    case 'bukit_kerang': {
      // Towering Mesolithic Kjokkenmoddinger shell midden mound
      px(ctx, cx - 15, by - 6, 30, 8, '#C8BDAA');
      px(ctx, cx - 12, by - 12, 24, 7, '#DDD3C1');
      px(ctx, cx - 8, by - 17, 16, 6, '#EFE8DA');
      px(ctx, cx - 4, by - 20, 8, 4, '#FAF6EE');
      // Shell speckles & coral flecks
      px(ctx, cx - 9, by - 8, 3, 2, '#A79984');
      px(ctx, cx + 4, by - 10, 3, 2, '#F5B553');
      px(ctx, cx - 2, by - 14, 3, 2, '#94A3B8');
      px(ctx, cx + 7, by - 5, 3, 2, '#8B7E6A');
      break;
    }
    case 'bangkai_stegodon': {
      // Bleached Pleistocene Stegodon skull, ribcage & sweeping curved tusks
      px(ctx, cx - 10, by - 8, 16, 7, '#E2DDD2');
      px(ctx, cx - 12, by - 12, 10, 8, '#F1EDE4');
      // Rib arcs
      for (let i = -2; i <= 7; i += 3) {
        px(ctx, cx + i, by - 13, 2, 7, '#EFEBE1');
        px(ctx, cx + i + 1, by - 15, 2, 3, '#D5CEC0');
      }
      // Eye socket
      px(ctx, cx - 10, by - 10, 2, 2, '#332C25');
      // Twin long ivory tusks
      px(ctx, cx - 16, by - 7, 6, 2, '#FEF3C7');
      px(ctx, cx - 19, by - 10, 4, 3, '#FDE68A');
      px(ctx, cx - 13, by - 4, 5, 2, '#FEF3C7');
      break;
    }
    case 'mata_air_belerang': {
      // Volcanic sulfur hot spring terrace pool with rising mist
      px(ctx, cx - 15, by - 6, 30, 10, '#6B6257');
      px(ctx, cx - 12, by - 8, 24, 9, '#C7B44A');
      px(ctx, cx - 9, by - 6, 18, 6, '#2DD4BF');
      px(ctx, cx - 6, by - 5, 11, 3, '#99F6E4');
      // Rising sulfur steam wisps
      const lift1 = (time * 12) % 14;
      const lift2 = ((time * 12) + 7) % 14;
      px(ctx, cx - 5 + Math.sin(time * 2.4) * 2, by - 11 - lift1, 3, 3, 'rgba(226, 248, 244, 0.65)');
      px(ctx, cx + 3 + Math.cos(time * 2.1) * 2, by - 10 - lift2, 3, 3, 'rgba(254, 249, 195, 0.55)');
      break;
    }
  }

  if (!claimed) {
    // Gentle pulsing amber beacon shimmer inviting exploration claim
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
    const bob = Math.round(Math.sin(time * 3.6) * 2);
    px(ctx, cx - 2, by - 31 + bob, 4, 4, '#F5B553');
    px(ctx, cx - 1, by - 33 + bob, 2, 8, '#FEF08A');
    px(ctx, cx - 4, by - 30 + bob, 8, 2, '#FEF08A');
    ctx.strokeStyle = `rgba(245, 181, 83, ${(0.35 + pulse * 0.5).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, by - TILE_H / 2 + 2);
    ctx.lineTo(cx + TILE_W / 2 - 4, by);
    ctx.lineTo(cx, by + TILE_H / 2 - 2);
    ctx.lineTo(cx - TILE_W / 2 + 4, by);
    ctx.closePath();
    ctx.stroke();
  } else {
    // Small emerald marker banner showing the site is documented & claimed
    px(ctx, cx + 11, by - 22, 2, 16, '#CBD5E1');
    px(ctx, cx + 13, by - 22, 6, 4, '#2E9E6B');
    px(ctx, cx + 14, by - 21, 3, 2, '#A7F3D0');
  }

  ctx.restore();
}

export function drawOutriggerBoatSprite(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  time: number,
  facingLeft: boolean,
  bannerColor: string
) {
  const bob = Math.round(Math.sin(time * 2.8) * 1.5);
  const bx = Math.round(sx);
  const by = Math.round(sy + bob);

  ctx.save();
  ctx.translate(bx, by);
  if (facingLeft) {
    ctx.scale(-1, 1);
  }

  // Animated white water wake behind stern
  const wakeShift = Math.round((time * 8) % 4);
  px(ctx, -18 - wakeShift, 2, 7, 2, 'rgba(224, 242, 254, 0.55)');
  px(ctx, -14, 5, 10, 1, 'rgba(186, 230, 253, 0.42)');

  // Twin bamboo outrigger floats (cadik) & crossbeams
  px(ctx, -9, 6, 20, 2, '#C8A96E');
  px(ctx, -8, -4, 18, 2, '#A98B55');
  px(ctx, -4, -3, 2, 10, '#8C6D3F');
  px(ctx, 5, -3, 2, 10, '#8C6D3F');

  // Dugout timber hull
  px(ctx, -12, -1, 24, 5, '#6B4226');
  px(ctx, -10, 0, 20, 3, '#8B5A36');
  px(ctx, 11, -3, 4, 4, '#6B4226'); // upturned prow
  px(ctx, -14, -2, 3, 3, '#53321C'); // stern

  // Mast & angled Austronesian tanja sail
  px(ctx, 0, -18, 2, 18, '#D6C3A1');
  px(ctx, -2, -16, 11, 11, '#F5EFE2');
  px(ctx, 1, -18, 9, 3, '#E8DEC8');
  px(ctx, -1, -11, 10, 3, bannerColor);
  px(ctx, 0, -21, 5, 2, bannerColor); // masthead streamer

  ctx.restore();
}
