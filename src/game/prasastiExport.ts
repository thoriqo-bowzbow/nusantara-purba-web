// Generates a downloadable 1200x630 carved andesite & gold "Kartu Prasasti" PNG card
// summarizing the player's chronicle alongside an isometric miniature of their 16x16 map.

import { ARTIFACTS, DOCTRINE_MAP, VICTORY_META } from './content';
import { CLAN_MAP, ERA_MAP, TECHNOLOGIES } from './data';
import { formatYear } from './engine/core';
import type { BiomeType, GameState } from './types';

const MINIMAP_BIOME_COLOR: Record<BiomeType, string> = {
  tundra_es: '#7fa1ad',
  padang_rumput: '#6b9444',
  hutan_purba: '#2d5c37',
  sungai: '#2a7da6',
  pesisir: '#c8b074',
  tambang_batu: '#6c6f75',
  tanah_vulkanik: '#4f3c30',
  laut: '#174868',
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderPrasastiDataUrl(state: GameState): string {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const isVictory = state.phase === 'VICTORY';
  const victoryInfo = state.victoryType ? VICTORY_META[state.victoryType] : VICTORY_META.MONUMEN;
  const accent = isVictory ? victoryInfo.accentColor : '#E07A5F';
  const clan = CLAN_MAP[state.identity.clanId] ?? CLAN_MAP.sangiran;
  const era = ERA_MAP[state.era];

  // Carved dark andesite stone background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#14171c');
  bg.addColorStop(0.5, '#1d1916');
  bg.addColorStop(1, '#101318');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Deterministic subtle stone speckles
  for (let i = 0; i < 650; i++) {
    const sx = ((i * 197 + 41) % width);
    const sy = ((i * 353 + 89) % height);
    const sz = (i % 3) + 1;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,224,0.03)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(sx, sy, sz, sz);
  }

  // Soft warm glow behind header & minimap
  const glow = ctx.createRadialGradient(340, 170, 20, 340, 170, 420);
  glow.addColorStop(0, `${accent}24`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Double carved gold border
  ctx.strokeStyle = `${accent}AA`;
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 24, 24, width - 48, height - 48, 18);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 224, 182, 0.22)';
  ctx.lineWidth = 1.2;
  drawRoundRect(ctx, 36, 36, width - 72, height - 72, 12);
  ctx.stroke();

  // Corner diamonds
  const corners = [
    [48, 48],
    [width - 48, 48],
    [48, height - 48],
    [width - 48, height - 48],
  ];
  ctx.fillStyle = accent;
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx, cy + 6);
    ctx.lineTo(cx - 6, cy);
    ctx.closePath();
    ctx.fill();
  }

  // Left column header
  const leftX = 72;
  // Emblem badge
  ctx.fillStyle = `${clan.bannerColor}30`;
  ctx.strokeStyle = clan.bannerColor;
  ctx.lineWidth = 2.5;
  drawRoundRect(ctx, leftX, 68, 56, 56, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = clan.bannerColor;
  ctx.beginPath();
  ctx.moveTo(leftX + 28, 79);
  ctx.lineTo(leftX + 43, 96);
  ctx.lineTo(leftX + 28, 113);
  ctx.lineTo(leftX + 13, 96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff5dc';
  ctx.beginPath();
  ctx.arc(leftX + 28, 96, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.font = '700 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    isVictory ? 'PRASASTI KEJAYAAN · NUSANTARA PURBA' : 'PRASASTI PERINGATAN · NUSANTARA PURBA',
    leftX + 74,
    88
  );

  ctx.fillStyle = '#F7F1E3';
  ctx.font = '800 32px Georgia, serif';
  const mainTitle = isVictory ? victoryInfo.title : 'Kronik Suku Terhenti';
  ctx.fillText(mainTitle, leftX + 74, 122);

  // Tribe & Leader details
  ctx.fillStyle = '#EAD8B1';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(state.identity.tribeName, leftX, 174);

  ctx.fillStyle = '#B8AD99';
  ctx.font = '500 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Pemimpin: ${state.identity.leaderName}  ·  ${clan.name} (${clan.totemName})`,
    leftX,
    202
  );
  ctx.fillText(
    `Era Akhir: ${era.name}  ·  ${formatYear(state.yearNumeric)}  ·  Mode ${state.difficulty}`,
    leftX,
    228
  );

  // Separator accent bar
  ctx.fillStyle = `${accent}66`;
  ctx.fillRect(leftX, 248, 560, 2);

  // 6 KPI tiles (3x2 grid)
  const kpis = [
    { label: 'DURASI KRONIK', value: `${state.turn} Musim` },
    { label: 'PUNCAK POPULASI', value: `${state.stats.peakPopulation} Jiwa` },
    { label: 'TEKNOLOGI', value: `${state.unlockedTechs.length}/${TECHNOLOGIES.length}` },
    { label: 'ARTEFAK MUSEUM', value: `${state.unlockedArtifacts.length}/${ARTIFACTS.length}` },
    { label: 'EKSPEDISI CADIK', value: `${state.expeditionsCompleted} Pelayaran` },
    { label: 'SITUS ARKEOLOGI', value: `${state.discoveredSites.length}/4 Situs` },
  ];

  const cardW = 176;
  const cardH = 74;
  const gap = 16;
  kpis.forEach((kpi, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const kx = leftX + col * (cardW + gap);
    const ky = 272 + row * (cardH + gap);
    ctx.fillStyle = 'rgba(255, 248, 232, 0.045)';
    ctx.strokeStyle = 'rgba(245, 224, 182, 0.16)';
    ctx.lineWidth = 1;
    drawRoundRect(ctx, kx, ky, cardW, cardH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9D9382';
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(kpi.label, kx + 14, ky + 26);

    ctx.fillStyle = '#F7F1E3';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(kpi.value, kx + 14, ky + 55);
  });

  // Active doctrines section
  ctx.fillStyle = '#9D9382';
  ctx.font = '700 11px system-ui, -apple-system, sans-serif';
  ctx.fillText('HUKUM ADAT YANG DITETAPKAN', leftX, 466);

  const chosenDoctrines = Object.values(state.activeDoctrines ?? [])
    .map((id) => (id ? DOCTRINE_MAP[id]?.name : ''))
    .filter(Boolean);

  ctx.font = '600 14px system-ui, -apple-system, sans-serif';
  if (chosenDoctrines.length === 0) {
    ctx.fillStyle = '#7E7668';
    ctx.fillText('Belum menetapkan hukum adat khusus.', leftX, 492);
  } else {
    let pillX = leftX;
    let pillY = 478;
    for (const name of chosenDoctrines) {
      const textW = ctx.measureText(name).width;
      const pw = textW + 22;
      if (pillX + pw > leftX + 565) {
        pillX = leftX;
        pillY += 34;
      }
      ctx.fillStyle = `${accent}1E`;
      ctx.strokeStyle = `${accent}66`;
      drawRoundRect(ctx, pillX, pillY, pw, 26, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F3E6C8';
      ctx.fillText(name, pillX + 11, pillY + 18);
      pillX += pw + 8;
    }
  }

  // Right column: isometric village minimap panel
  const mapBoxX = 684;
  const mapBoxY = 82;
  const mapBoxW = 446;
  const mapBoxH = 448;
  ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
  ctx.strokeStyle = 'rgba(245, 224, 182, 0.2)';
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#B8AD99';
  ctx.font = '700 11px system-ui, -apple-system, sans-serif';
  ctx.fillText('PETA AKHIR PERMUKIMAN (16×16)', mapBoxX + 20, mapBoxY + 28);

  const originX = mapBoxX + mapBoxW / 2;
  const originY = mapBoxY + 98;
  const tw = 24;
  const th = 12;

  for (let y = 0; y < state.gridSize; y++) {
    for (let x = 0; x < state.gridSize; x++) {
      const tile = state.tiles[y * state.gridSize + x];
      if (!tile) continue;
      const sx = originX + (x - y) * (tw / 2);
      const sy = originY + (x + y) * (th / 2);
      const elevOff = tile.elevation === 'tinggi' ? -4 : tile.elevation === 'laut' ? 3 : 0;

      ctx.beginPath();
      ctx.moveTo(sx, sy - th / 2 + elevOff);
      ctx.lineTo(sx + tw / 2, sy + elevOff);
      ctx.lineTo(sx, sy + th / 2 + elevOff);
      ctx.lineTo(sx - tw / 2, sy + elevOff);
      ctx.closePath();

      ctx.fillStyle = tile.explored ? MINIMAP_BIOME_COLOR[tile.biome] : '#1f2530';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      if (tile.explored && tile.building) {
        const isMonument =
          tile.building.type === 'pendopo_kedatuan' || tile.building.type === 'punden_berundak';
        const bh = isMonument ? 11 : 4 + tile.building.level * 2;
        ctx.fillStyle = isMonument ? '#F5B553' : tile.building.type === 'api_unggun' ? '#FB923C' : '#EFE3C8';
        ctx.fillRect(sx - 4, sy - bh + elevOff, 8, bh);
        ctx.fillStyle = isMonument ? '#92400E' : '#7C4D2B';
        ctx.fillRect(sx - 5, sy - bh - 2 + elevOff, 10, 3);
      } else if (tile.explored && tile.site) {
        ctx.fillStyle = tile.siteClaimed ? '#34D399' : '#FBBF24';
        ctx.beginPath();
        ctx.arc(sx, sy - 2 + elevOff, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Minimap legend
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#9D9382';
  const floodLabel = state.sundalandFlooded
    ? 'Pasca Banjir Sundaland'
    : state.floodCountdown !== null
    ? `Siaga Banjir (${state.floodCountdown} musim)`
    : 'Daratan Sundaland Utuh';
  ctx.fillText(
    `${floodLabel}  ·  ${state.stats.buildingsBuilt} bangunan didirikan  ·  ${state.stats.bartersCompleted} barter`,
    mapBoxX + 20,
    mapBoxY + mapBoxH - 18
  );

  // Footer
  ctx.fillStyle = '#7E7668';
  ctx.font = 'italic 13px Georgia, serif';
  ctx.fillText(
    'Nusantara Purba: Kronik Sundaland — Diabadikan dari batu hingga kedatuan.',
    leftX,
    height - 50
  );

  return canvas.toDataURL('image/png');
}

export function downloadPrasastiPng(state: GameState): void {
  const dataUrl = renderPrasastiDataUrl(state);
  if (!dataUrl) return;
  const slug = state.identity.tribeName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'suku-nusantara';
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `prasasti-${slug}-musim-${state.turn}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
