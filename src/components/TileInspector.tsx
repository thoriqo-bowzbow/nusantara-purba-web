import React from 'react';
import { ArrowUpCircle, Compass, Crosshair, Landmark, Pickaxe, Sparkles, Trash2, Wrench, X } from 'lucide-react';
import { BIOME_META, BUILDING_MAP, FAUNA_DATA, RESOURCE_META } from '../game/data';
import {
  ARCHAEOLOGY_SITE_MAP,
  ARTIFACT_MAP,
  canClaimArchaeologySite,
  canExploreTile,
  canUpgradeBuilding,
  getBuildingDisplayName,
  getBuildingRepairCost,
  getBuildingUpgradeCost,
  getConditionMultiplier,
  getFertilityMultiplier,
  getLevelMultiplier,
  getTile,
  MAX_BUILDING_LEVEL,
  ZONE_META,
} from '../game/engine';
import { GameState, ResourceKey } from '../game/types';

interface TileInspectorProps {
  state: GameState;
  coords: { x: number; y: number };
  onClose: () => void;
  onGather: (x: number, y: number) => void;
  onOpenHunt: (x: number, y: number) => void;
  onDemolish: (x: number, y: number) => void;
  onExplore: (x: number, y: number) => void;
  onUpgrade: (x: number, y: number) => void;
  onRepair: (x: number, y: number) => void;
  onClaimSite: (x: number, y: number) => void;
}

export const TileInspector: React.FC<TileInspectorProps> = ({
  state,
  coords,
  onClose,
  onGather,
  onOpenHunt,
  onDemolish,
  onExplore,
  onUpgrade,
  onRepair,
  onClaimSite,
}) => {
  const tile = getTile(state.tiles, coords.x, coords.y, state.gridSize);
  if (!tile) return null;

  // Unexplored fog-of-war card
  if (!tile.explored) {
    const exploreCheck = canExploreTile(state, tile.x, tile.y);
    return (
      <aside className="absolute inset-x-0 bottom-0 md:inset-x-auto md:left-4 md:bottom-4 z-20 md:w-80 bg-[#1C2226]/98 border-t md:border border-[#2E383F] rounded-t-2xl md:rounded-lg p-4 shadow-2xl max-h-[54dvh] overflow-y-auto">
        <div className="md:hidden w-10 h-1 bg-[#3A464F] rounded-full mx-auto mb-2.5" />

        <div className="flex items-start justify-between gap-3 mb-2.5">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-100 truncate">Wilayah Belum Dijelajahi</h3>
            <p className="text-xs text-slate-400">
              Petak ({tile.x}, {tile.y}) · Tertutup Kabut
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] -mr-1.5 -mt-1 flex items-center justify-center text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
            aria-label="Tutup inspektor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">
            Kirim pramuka dari wilayah yang sudah terbuka untuk memetakan bentang alam, kawanan fauna,
            dan peluang sumber daya purba sekaligus meraih Pengetahuan baru.
          </p>
          <button
            onClick={() => onExplore(tile.x, tile.y)}
            disabled={!exploreCheck.ok}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#242B30] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Compass className="w-4 h-4" />
            <span>Kirim Pramuka (1 Tenaga)</span>
          </button>
          {!exploreCheck.ok && exploreCheck.reason && (
            <p className="text-[11px] text-rose-400">{exploreCheck.reason}</p>
          )}
        </div>
      </aside>
    );
  }

  const biomeInfo = BIOME_META[tile.biome];
  const building = tile.building ?? null;
  const buildingDef = building ? BUILDING_MAP[building.type] : null;
  const buildingTitle = building ? getBuildingDisplayName(building.type, building.level) : null;
  const nextLevelTitle =
    building && building.level < MAX_BUILDING_LEVEL
      ? getBuildingDisplayName(building.type, building.level + 1)
      : null;
  const faunaDef = tile.fauna ? FAUNA_DATA[tile.fauna.type] : null;
  const siteDef = tile.site ? ARCHAEOLOGY_SITE_MAP[tile.site] : null;
  const siteClaimCheck = siteDef ? canClaimArchaeologySite(state, tile.x, tile.y) : { ok: false };
  const siteRewardText = siteDef
    ? [
        ...Object.entries(siteDef.immediateResources)
          .filter(([, v]) => (v ?? 0) > 0)
          .map(([k, v]) => `+${v} ${RESOURCE_META[k as ResourceKey].shortLabel}`),
        ...(siteDef.immediateHealth ? [`+${siteDef.immediateHealth} Kesehatan`] : []),
        ...(siteDef.grantsArtifact ? [`Artefak: ${ARTIFACT_MAP[siteDef.grantsArtifact].name}`] : []),
      ].join(' · ')
    : '';

  const canGather =
    !building &&
    Boolean(biomeInfo.gatherAction) &&
    (tile.resourceAmount > 0 || tile.biome === 'sungai' || tile.biome === 'pesisir') &&
    state.laborAvailable >= 1;

  const lvlMult = building ? getLevelMultiplier(building.level) : 1;
  const condMult = building ? getConditionMultiplier(building.condition) : 1;
  const upgradeInfo = building ? getBuildingUpgradeCost(building.type, building.level, state) : null;
  const upgradeCheck = building ? canUpgradeBuilding(state, tile.x, tile.y) : { ok: false };
  const repairCost = building ? getBuildingRepairCost(building.type, building.condition) : null;
  const canRepair = repairCost
    ? state.resources[repairCost.resource] >= repairCost.amount &&
      state.laborAvailable >= repairCost.laborCost
    : false;
  const fertilityMult = getFertilityMultiplier(tile.fertility);

  const upgradeCostText = upgradeInfo
    ? Object.entries(upgradeInfo.cost)
        .filter(([, v]) => (v ?? 0) > 0)
        .map(([k, v]) => `${v} ${RESOURCE_META[k as ResourceKey].shortLabel}`)
        .join(', ')
    : '';

  return (
    <aside className="absolute inset-x-0 bottom-0 md:inset-x-auto md:left-4 md:bottom-4 z-20 md:w-80 bg-[#1C2226]/98 border-t md:border border-[#2E383F] rounded-t-2xl md:rounded-lg p-4 shadow-2xl max-h-[60dvh] overflow-y-auto">
      {/* Mobile Bottom-Sheet Drag Cue */}
      <div className="md:hidden w-10 h-1 bg-[#3A464F] rounded-full mx-auto mb-2.5" />

      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <h3 className="text-sm font-semibold text-slate-100 truncate">
              {buildingTitle ?? (faunaDef ? faunaDef.name : siteDef ? siteDef.name : biomeInfo.name)}
            </h3>
            {building && (
              <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#2A343C] text-[#F5B553] shrink-0">
                Lv.{building.level}/{MAX_BUILDING_LEVEL}
              </span>
            )}
            {!building && !faunaDef && siteDef && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                  tile.siteClaimed
                    ? 'bg-emerald-950/90 border border-emerald-700/60 text-emerald-300'
                    : 'bg-amber-950/90 border border-amber-600/60 text-[#F5B553]'
                }`}
              >
                {tile.siteClaimed ? 'Diklaim' : 'Situs Purba'}
              </span>
            )}
            {!building && faunaDef?.predator && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-950/90 border border-rose-700/60 text-rose-300 shrink-0">
                Predator
              </span>
            )}
          </div>
          {building && buildingDef && building.level >= 2 && buildingTitle !== buildingDef.name && (
            <p className="text-[11px] text-amber-300/85 truncate">Dasar: {buildingDef.name}</p>
          )}
          <p className="text-xs text-slate-400">
            Petak ({tile.x}, {tile.y}) · {biomeInfo.name}
            {tile.zone ? ` · ${ZONE_META[tile.zone].label}` : ''}
            {tile.floodRisk && !state.sundalandFlooded ? ' · Rawan Banjir Es' : ''}
          </p>
        </div>
        <button
          onClick={onClose}
          className="min-w-[36px] min-h-[36px] -mr-1.5 -mt-1 flex items-center justify-center text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
          aria-label="Tutup inspektor"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Building Details */}
      {building && buildingDef && (
        <div className="space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">{buildingDef.archaeologyNote}</p>

          {/* Condition & Age */}
          <div className="bg-[#161B1F] p-2.5 rounded border border-[#283138] space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Kondisi Struktur</span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  building.condition >= 60
                    ? 'text-emerald-300'
                    : building.condition >= 30
                    ? 'text-amber-300'
                    : 'text-rose-400'
                }`}
              >
                {building.condition}%{condMult < 1 ? ` (${Math.round(condMult * 100)}% hasil)` : ''}
              </span>
            </div>
            <div className="h-1.5 w-full bg-[#0F1316] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  building.condition >= 60
                    ? 'bg-emerald-500'
                    : building.condition >= 30
                    ? 'bg-amber-400'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, building.condition))}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400 font-mono tabular-nums">
              Berdiri sejak Musim ke-{building.builtTurn} ({Math.max(0, state.turn - building.builtTurn)} musim)
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs bg-[#161B1F] p-2.5 rounded border border-[#283138]">
            {buildingDef.housing > 0 && (
              <div>
                <span className="text-slate-400">Hunian: </span>
                <span className="font-mono tabular-nums text-slate-100">
                  +{Math.round(buildingDef.housing * lvlMult)}
                </span>
              </div>
            )}
            {buildingDef.warmth > 0 && (
              <div>
                <span className="text-slate-400">Hangat: </span>
                <span className="font-mono tabular-nums text-amber-300">
                  +{Math.round(buildingDef.warmth * lvlMult)}
                </span>
              </div>
            )}
            {buildingDef.cohesion > 0 && (
              <div>
                <span className="text-slate-400">Kohesi: </span>
                <span className="font-mono tabular-nums text-emerald-300">+{buildingDef.cohesion}</span>
              </div>
            )}
            {buildingDef.defense > 0 && (
              <div>
                <span className="text-slate-400">Pertahanan: </span>
                <span className="font-mono tabular-nums text-sky-300">
                  +{Math.round(buildingDef.defense * lvlMult)}
                </span>
              </div>
            )}
            {buildingDef.storageBonus > 0 && (
              <div>
                <span className="text-slate-400">Gudang: </span>
                <span className="font-mono tabular-nums text-[#F5B553]">
                  +{Math.round(buildingDef.storageBonus * lvlMult)}
                </span>
              </div>
            )}
            {buildingDef.spoilageReduction > 0 && (
              <div>
                <span className="text-slate-400">Cegah Basi: </span>
                <span className="font-mono tabular-nums text-emerald-300">
                  -{Math.round((buildingDef.spoilageReduction + (building.level - 1) * 0.05) * 100)}%
                </span>
              </div>
            )}
            {Object.entries(buildingDef.production).map(([k, v]) => (
              <div key={k}>
                <span className="text-slate-400">{RESOURCE_META[k as ResourceKey].shortLabel}: </span>
                <span className="font-mono tabular-nums text-emerald-300">
                  +{Math.round((v ?? 0) * lvlMult)}/musim
                </span>
              </div>
            ))}
            {Object.entries(buildingDef.upkeep ?? {}).map(([k, v]) => (
              <div key={`up-${k}`}>
                <span className="text-slate-400">Bahan Bakar: </span>
                <span className="font-mono tabular-nums text-rose-300">
                  -{v} {RESOURCE_META[k as ResourceKey].shortLabel}/musim
                </span>
              </div>
            ))}
          </div>

          {building.type === 'ladang_padi' && (
            <div className="text-[11px] text-emerald-300/90 bg-[#14231C] border border-emerald-900/60 rounded px-2.5 py-1.5 font-mono tabular-nums">
              Kesuburan petak: {tile.fertility}% (×{fertilityMult.toFixed(2)} panen)
            </div>
          )}

          <p className="text-[11px] text-slate-400">{buildingDef.adjacencyTip}</p>

          <div className="space-y-2">
            {repairCost && (
              <button
                onClick={() => onRepair(tile.x, tile.y)}
                disabled={!canRepair}
                className="w-full min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#2E9E6B] hover:bg-[#35B279] disabled:bg-[#242B30] disabled:text-slate-500 text-[#0B1712] rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Perbaiki ({repairCost.amount} {RESOURCE_META[repairCost.resource].shortLabel},{' '}
                  {repairCost.laborCost} Tenaga)
                </span>
              </button>
            )}

            {upgradeInfo && (
              <div className="space-y-1">
                <button
                  onClick={() => onUpgrade(tile.x, tile.y)}
                  disabled={!upgradeCheck.ok}
                  className="w-full min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#242B30] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Tingkatkan Lv.{building.level + 1} ({upgradeCostText}, {upgradeInfo.laborCost} Tenaga)
                  </span>
                </button>
                {nextLevelTitle && nextLevelTitle !== buildingTitle && (
                  <p className="text-[11px] text-amber-300/80">Evolusi: {nextLevelTitle}</p>
                )}
                {!upgradeCheck.ok && upgradeCheck.reason && (
                  <p className="text-[11px] text-slate-400">{upgradeCheck.reason}</p>
                )}
              </div>
            )}

            {building.type !== 'pendopo_kedatuan' && (
              <button
                onClick={() => onDemolish(tile.x, tile.y)}
                className="w-full min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-300 bg-[#2B1B1D] hover:bg-[#3A2225] border border-rose-900/60 rounded-md transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bongkar Bangunan (Pulihkan 40% Bahan)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Fauna Details */}
      {!buildingDef && faunaDef && tile.fauna && (
        <div className="space-y-3">
          <div className="text-[11px] italic text-slate-400">
            {faunaDef.scientificName} · Kawanan: {tile.fauna.count} ekor · Bahaya {faunaDef.danger}/10
          </div>
          <div className="flex items-center justify-between text-xs bg-[#161B1F] px-2.5 py-1.5 rounded border border-[#283138]">
            <span className="text-slate-400">Kewaspadaan</span>
            <span
              className={`font-mono tabular-nums font-semibold ${
                tile.fauna.alertness >= 55
                  ? 'text-rose-400'
                  : tile.fauna.alertness >= 30
                  ? 'text-amber-300'
                  : 'text-emerald-300'
              }`}
            >
              {tile.fauna.alertness}%
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{faunaDef.description}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-200 bg-[#161B1F] px-2.5 py-2 rounded border border-[#283138]">
            <span>Daging ~{faunaDef.meatYield}</span>
            <span className="text-slate-600">·</span>
            <span>Kulit ~{faunaDef.hideYield}</span>
            {faunaDef.ivoryYield > 0 && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-[#F5B553]">Gading +{faunaDef.ivoryYield}</span>
              </>
            )}
          </div>
          <button
            onClick={() => onOpenHunt(tile.x, tile.y)}
            disabled={state.laborAvailable < 1}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:opacity-50 text-[#121619] rounded-md transition-colors cursor-pointer"
          >
            <Crosshair className="w-4 h-4" />
            <span>Rencanakan Ekspedisi Perburuan</span>
          </button>
        </div>
      )}

      {/* Archaeological Site Card */}
      {!buildingDef && !faunaDef && siteDef && (
        <div className="mb-3 p-3 rounded-lg bg-[#161E22] border border-[#D98A2B]/55 space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: siteDef.accentColor }}>
            <Landmark className="w-3.5 h-3.5 shrink-0" />
            <span>{siteDef.archaeologyTag}</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{siteDef.description}</p>
          <div className="bg-[#11171A] border border-[#273138] rounded p-2 space-y-1 text-[11px]">
            <div className="text-amber-200">
              <span className="text-slate-400">Temuan: </span>
              {siteRewardText}
            </div>
            <div className="text-emerald-300">
              <span className="text-slate-400">Bonus Pasif: </span>
              {siteDef.passiveSummary}
            </div>
          </div>
          {!tile.siteClaimed ? (
            <div className="space-y-1">
              <button
                onClick={() => onClaimSite(tile.x, tile.y)}
                disabled={!siteClaimCheck.ok}
                className="w-full min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#242B30] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Klaim Situs Arkeologi (1 Tenaga)</span>
              </button>
              {!siteClaimCheck.ok && siteClaimCheck.reason && (
                <p className="text-[11px] text-rose-400">{siteClaimCheck.reason}</p>
              )}
            </div>
          ) : (
            <div className="text-[11px] font-medium text-emerald-300 bg-[#13261E] border border-[#2E9E6B]/40 rounded px-2.5 py-1.5 text-center">
              Situs telah dicatat di Museum Arkeologi — bonus pasif aktif.
            </div>
          )}
        </div>
      )}

      {/* Natural Biome Details & Gather Action */}
      {!buildingDef && !faunaDef && (
        <div className="space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">{biomeInfo.description}</p>
          <div className="flex items-center justify-between text-xs text-slate-400 bg-[#161B1F] px-2.5 py-2 rounded border border-[#283138]">
            <span>
              Kesuburan:{' '}
              <strong className="font-mono tabular-nums text-slate-200">
                {tile.fertility}% (×{fertilityMult.toFixed(2)})
              </strong>
            </span>
            <span>
              Cadangan:{' '}
              <strong className="font-mono tabular-nums text-slate-200">
                {tile.biome === 'sungai' || tile.biome === 'pesisir' ? 'Melimpah' : tile.resourceAmount}
              </strong>
            </span>
          </div>

          {biomeInfo.gatherAction && (
            <button
              onClick={() => onGather(tile.x, tile.y)}
              disabled={!canGather}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-[#2E9E6B] hover:bg-[#35B279] disabled:bg-[#242B30] disabled:text-slate-500 text-[#0B1712] rounded-md transition-colors cursor-pointer"
            >
              <Pickaxe className="w-4 h-4" />
              <span>{biomeInfo.gatherAction.label} (1 Tenaga)</span>
            </button>
          )}
        </div>
      )}
    </aside>
  );
};
