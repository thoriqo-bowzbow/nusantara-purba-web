import React, { useMemo, useState } from 'react';
import { CheckCheck, Lock, X } from 'lucide-react';
import { BUILDINGS, ERA_MAP, RESOURCE_META, TECH_MAP } from '../game/data';
import { BuildingDefinition, BuildingType, EraId, GameState, ResourceKey } from '../game/types';

interface BuildDrawerProps {
  state: GameState;
  selectedBuilding: BuildingType | null;
  onSelectBuilding: (type: BuildingType) => void;
  onClearAllNewBuildings: () => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: 'SEMUA' | BuildingDefinition['category']; label: string }> = [
  { id: 'SEMUA', label: 'Semua' },
  { id: 'HUNIAN', label: 'Hunian & Api' },
  { id: 'PANGAN', label: 'Pangan & Ladang' },
  { id: 'PRODUKSI', label: 'Produksi & Barter' },
  { id: 'INFRASTRUKTUR', label: 'Infrastruktur' },
  { id: 'BUDAYA', label: 'Megalitik & Kedatuan' },
];

const ERA_TIER_LABEL: Record<EraId, string> = {
  PLEISTOSEN: 'Era I',
  MESOLITIKUM: 'Era II',
  NEOLITIKUM: 'Era III',
  MEGALITIKUM: 'Era IV',
  KEDATUAN: 'Era V',
};

const techDepthCache = new Map<string, number>();

function getTechDepth(techId?: string): number {
  if (!techId) return 0;
  const cached = techDepthCache.get(techId);
  if (cached !== undefined) return cached;
  const tech = TECH_MAP[techId];
  if (!tech || tech.prerequisites.length === 0) {
    techDepthCache.set(techId, 1);
    return 1;
  }
  const depth = 1 + Math.max(...tech.prerequisites.map((pre) => getTechDepth(pre)));
  techDepthCache.set(techId, depth);
  return depth;
}

function getBuildingProgressionRank(b: BuildingDefinition): [number, number, number] {
  const eraOrder = ERA_MAP[b.era]?.order ?? 0;
  const depth = getTechDepth(b.requiredTech);
  const techCost = b.requiredTech ? (TECH_MAP[b.requiredTech]?.cost ?? 0) : 0;
  return [eraOrder, depth, techCost];
}

export const BuildDrawer: React.FC<BuildDrawerProps> = ({
  state,
  selectedBuilding,
  onSelectBuilding,
  onClearAllNewBuildings,
  onClose,
}) => {
  const [category, setCategory] = useState<'SEMUA' | BuildingDefinition['category']>('SEMUA');

  const newBuildingSet = useMemo(
    () => new Set<BuildingType>(state.newlyUnlockedBuildings ?? []),
    [state.newlyUnlockedBuildings]
  );

  const newCountByCategory = useMemo(() => {
    const counts: Record<string, number> = { SEMUA: 0 };
    for (const b of BUILDINGS) {
      const unlocked = !b.requiredTech || state.unlockedTechs.includes(b.requiredTech);
      if (unlocked && newBuildingSet.has(b.type)) {
        counts.SEMUA += 1;
        counts[b.category] = (counts[b.category] ?? 0) + 1;
      }
    }
    return counts;
  }, [newBuildingSet, state.unlockedTechs]);

  const filtered = useMemo(() => {
    const list = BUILDINGS.filter((b) => category === 'SEMUA' || b.category === category);
    // Ordered deterministically: NEW unlocks first, then unlocked by Era/Tech level, then locked by Era/Tech level
    return [...list].sort((a, b) => {
      const aUnlocked = !a.requiredTech || state.unlockedTechs.includes(a.requiredTech);
      const bUnlocked = !b.requiredTech || state.unlockedTechs.includes(b.requiredTech);
      const aGroup = aUnlocked && newBuildingSet.has(a.type) ? 0 : aUnlocked ? 1 : 2;
      const bGroup = bUnlocked && newBuildingSet.has(b.type) ? 0 : bUnlocked ? 1 : 2;
      if (aGroup !== bGroup) return aGroup - bGroup;

      const [aEra, aDepth, aCost] = getBuildingProgressionRank(a);
      const [bEra, bDepth, bCost] = getBuildingProgressionRank(b);
      if (aEra !== bEra) return aEra - bEra;
      if (aDepth !== bDepth) return aDepth - bDepth;
      if (aCost !== bCost) return aCost - bCost;
      return a.name.localeCompare(b.name);
    });
  }, [category, newBuildingSet, state.unlockedTechs]);

  const canAfford = (b: BuildingDefinition) => {
    if (state.laborAvailable < b.laborCost) return false;
    for (const [k, v] of Object.entries(b.cost)) {
      if (state.resources[k as ResourceKey] < (v ?? 0)) return false;
    }
    return true;
  };

  const totalNewCount = newCountByCategory.SEMUA ?? 0;

  return (
    <section className="absolute inset-x-0 bottom-0 md:left-4 md:right-4 md:bottom-4 z-20 max-w-5xl md:mx-auto bg-[#1C2226]/98 border-t md:border border-[#2E383F] rounded-t-2xl md:rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[68dvh] md:max-h-[56dvh]">
      {/* Mobile Bottom Sheet Handle */}
      <div className="md:hidden w-10 h-1 bg-[#3A464F] rounded-full mx-auto mt-2.5 shrink-0" />

      <div className="px-4 py-2.5 md:py-3 border-b border-[#2E383F] space-y-2 md:space-y-0 md:flex md:items-center md:justify-between md:gap-3 shrink-0">
        <div className="flex items-center justify-between gap-2 md:gap-3 min-w-0 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-pixel text-sm text-[#F5B553] whitespace-nowrap">Pembangunan Desa</h2>
            {totalNewCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase bg-[#D98A2B] text-[#121619] rounded-sm whitespace-nowrap">
                {totalNewCount} Baru
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 md:hidden">
            {totalNewCount > 0 && (
              <button
                type="button"
                onClick={onClearAllNewBuildings}
                className="px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-[#232B31] rounded transition-colors whitespace-nowrap cursor-pointer"
              >
                Tandai dilihat
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] -mr-1.5 flex items-center justify-center text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
              aria-label="Tutup panel bangun"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-[#14191C] p-1 rounded-md overflow-x-auto no-scrollbar min-w-0">
          {CATEGORIES.map((cat) => {
            const catNew = newCountByCategory[cat.id] ?? 0;
            return (
              <button
                type="button"
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`flex items-center gap-1.5 px-3 min-h-[34px] md:min-h-0 md:py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat.id
                    ? 'bg-[#2B343B] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{cat.label}</span>
                {catNew > 0 && (
                  <span className="px-1 py-0.5 text-[9px] font-bold font-mono leading-none bg-[#D98A2B] text-[#121619] rounded-sm">
                    {catNew}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          {totalNewCount > 0 && (
            <button
              type="button"
              onClick={onClearAllNewBuildings}
              title="Tandai semua bangunan baru sudah dilihat"
              className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-[#232B31] hover:bg-[#2E3840] border border-[#344048] rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 text-[#F5B553]" />
              <span>Tandai dilihat</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded transition-colors cursor-pointer shrink-0"
            aria-label="Tutup panel bangun"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3.5 md:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 md:gap-3 overflow-y-auto flex-1">
        {filtered.map((b) => {
          const unlocked = !b.requiredTech || state.unlockedTechs.includes(b.requiredTech);
          const alreadyBuiltUnique = Boolean(b.unique && state.tiles.some((t) => t.building?.type === b.type));
          const isNew = unlocked && !alreadyBuiltUnique && newBuildingSet.has(b.type);
          const affordable = unlocked && !alreadyBuiltUnique && canAfford(b);
          const isSelected = selectedBuilding === b.type;

          return (
            <button
              type="button"
              key={b.type}
              disabled={!unlocked || alreadyBuiltUnique}
              onClick={() => onSelectBuilding(b.type)}
              className={`text-left p-3.5 rounded-lg border transition-colors flex flex-col justify-between gap-2 ${
                isSelected
                  ? 'bg-[#283138] border-[#D98A2B]'
                  : isNew
                  ? 'bg-[#27231C] border-[#D98A2B]/80 hover:border-[#F5B553] cursor-pointer'
                  : unlocked && !alreadyBuiltUnique
                  ? 'bg-[#22292E] border-[#303B42] hover:border-[#4B5C67] cursor-pointer'
                  : 'bg-[#171C1F] border-[#242C31] opacity-65 cursor-not-allowed'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm font-semibold text-slate-100 truncate">{b.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-mono text-slate-400">
                      {ERA_TIER_LABEL[b.era]}
                    </span>
                    {isNew ? (
                      <span className="px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase bg-[#D98A2B] text-[#121619] rounded-sm">
                        NEW
                      </span>
                    ) : !unlocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                    ) : null}
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  {b.adjacencyTip}
                </p>
              </div>

              <div className="pt-2 border-t border-[#2C353C] space-y-1.5">
                {!unlocked && b.requiredTech ? (
                  <div className="text-[11px] text-amber-400/90">
                    Buka di Teknologi: {TECH_MAP[b.requiredTech]?.name}
                  </div>
                ) : alreadyBuiltUnique ? (
                  <div className="text-[11px] text-emerald-400">Sudah berdiri megah di desa</div>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono tabular-nums">
                    {Object.entries(b.cost).map(([k, v]) => {
                      const rk = k as ResourceKey;
                      const enough = state.resources[rk] >= (v ?? 0);
                      return (
                        <span key={k} className={enough ? 'text-slate-200' : 'text-rose-400'}>
                          {RESOURCE_META[rk].shortLabel} {v}
                        </span>
                      );
                    })}
                    <span className={state.laborAvailable >= b.laborCost ? 'text-[#F5B553]' : 'text-rose-400'}>
                      Tenaga {b.laborCost}
                    </span>
                  </div>
                )}

                {unlocked && !alreadyBuiltUnique && !affordable && (
                  <div className="text-[11px] text-rose-400">Sumber daya atau tenaga belum cukup</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
