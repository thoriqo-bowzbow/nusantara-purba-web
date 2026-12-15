import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { BUILDINGS, RESOURCE_META, TECH_MAP } from '../game/data';
import { BuildingDefinition, BuildingType, GameState, ResourceKey } from '../game/types';

interface BuildDrawerProps {
  state: GameState;
  selectedBuilding: BuildingType | null;
  onSelectBuilding: (type: BuildingType) => void;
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

export const BuildDrawer: React.FC<BuildDrawerProps> = ({
  state,
  selectedBuilding,
  onSelectBuilding,
  onClose,
}) => {
  const [category, setCategory] = useState<'SEMUA' | BuildingDefinition['category']>('SEMUA');

  const filtered = BUILDINGS.filter((b) => category === 'SEMUA' || b.category === category);

  const canAfford = (b: BuildingDefinition) => {
    if (state.laborAvailable < b.laborCost) return false;
    for (const [k, v] of Object.entries(b.cost)) {
      if (state.resources[k as ResourceKey] < (v ?? 0)) return false;
    }
    return true;
  };

  return (
    <section className="absolute inset-x-0 bottom-0 md:left-4 md:right-4 md:bottom-4 z-20 max-w-5xl md:mx-auto bg-[#1C2226]/98 border-t md:border border-[#2E383F] rounded-t-2xl md:rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[68dvh] md:max-h-[56dvh]">
      {/* Mobile Bottom Sheet Handle */}
      <div className="md:hidden w-10 h-1 bg-[#3A464F] rounded-full mx-auto mt-2.5 shrink-0" />

      <div className="px-4 py-2.5 md:py-3 border-b border-[#2E383F] space-y-2 md:space-y-0 md:flex md:items-center md:justify-between md:gap-3 shrink-0">
        <div className="flex items-center justify-between gap-2 md:gap-4 min-w-0">
          <h2 className="font-pixel text-sm text-[#F5B553] whitespace-nowrap">Pembangunan Desa</h2>
          <button
            onClick={onClose}
            className="md:hidden min-w-[36px] min-h-[36px] -mr-1.5 flex items-center justify-center text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
            aria-label="Tutup panel bangun"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 bg-[#14191C] p-1 rounded-md overflow-x-auto no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`px-3 min-h-[34px] md:min-h-0 md:py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat.id
                  ? 'bg-[#2B343B] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <button
          onClick={onClose}
          className="hidden md:flex p-1.5 text-slate-400 hover:text-white rounded transition-colors cursor-pointer shrink-0"
          aria-label="Tutup panel bangun"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5 md:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 md:gap-3 overflow-y-auto flex-1">
        {filtered.map((b) => {
          const unlocked = !b.requiredTech || state.unlockedTechs.includes(b.requiredTech);
          const alreadyBuiltUnique = Boolean(b.unique && state.tiles.some((t) => t.building?.type === b.type));
          const affordable = unlocked && !alreadyBuiltUnique && canAfford(b);
          const isSelected = selectedBuilding === b.type;

          return (
            <button
              key={b.type}
              disabled={!unlocked || alreadyBuiltUnique}
              onClick={() => onSelectBuilding(b.type)}
              className={`text-left p-3.5 rounded-lg border transition-colors flex flex-col justify-between gap-2 ${
                isSelected
                  ? 'bg-[#283138] border-[#D98A2B]'
                  : unlocked && !alreadyBuiltUnique
                  ? 'bg-[#22292E] border-[#303B42] hover:border-[#4B5C67] cursor-pointer'
                  : 'bg-[#171C1F] border-[#242C31] opacity-65 cursor-not-allowed'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100">{b.name}</span>
                  {!unlocked && <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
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
