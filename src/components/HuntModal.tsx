import React, { useMemo, useState } from 'react';
import { Crosshair, ShieldAlert, Swords, X } from 'lucide-react';
import { BIOME_META, FAUNA_DATA, WEATHER_META } from '../game/data';
import { calculateHuntOdds } from '../game/engine';
import { GameState, HuntTactic } from '../game/types';

interface HuntModalProps {
  state: GameState;
  initialTarget?: { x: number; y: number } | null;
  lastHuntReport: {
    success: boolean;
    injured: number;
    meat: number;
    hide: number;
    ivory: number;
    knowledge: number;
    summary: string;
  } | null;
  onExecuteHunt: (x: number, y: number, hunters: number, tactic: HuntTactic) => void;
  onClose: () => void;
}

const TACTICS: Array<{ id: HuntTactic; label: string; desc: string }> = [
  {
    id: 'MENGENDAP',
    label: 'Jebakan Mengendap',
    desc: 'Risiko luka paling rendah, hasil daging sedikit lebih hemat.',
  },
  {
    id: 'KEPUNG',
    label: 'Kepung Berkelompok',
    desc: 'Peluang sukses tertinggi jika mengirim 3 pemburu atau lebih.',
  },
  {
    id: 'SERANG_LANGSUNG',
    label: 'Serang Langsung',
    desc: 'Hasil buruan maksimal (+25%), namun berisiko cedera lebih tinggi.',
  },
];

export const HuntModal: React.FC<HuntModalProps> = ({
  state,
  initialTarget,
  lastHuntReport,
  onExecuteHunt,
  onClose,
}) => {
  const faunaTiles = useMemo(
    () => state.tiles.filter((t) => t.explored && t.fauna && t.fauna.count > 0),
    [state.tiles]
  );

  const [selectedCoords, setSelectedCoords] = useState<{ x: number; y: number } | null>(() => {
    if (initialTarget && faunaTiles.some((t) => t.x === initialTarget.x && t.y === initialTarget.y)) {
      return initialTarget;
    }
    return faunaTiles[0] ? { x: faunaTiles[0].x, y: faunaTiles[0].y } : null;
  });

  const activeTile = faunaTiles.find(
    (t) => selectedCoords && t.x === selectedCoords.x && t.y === selectedCoords.y
  ) ?? faunaTiles[0] ?? null;

  const maxHunters = Math.min(6, state.laborAvailable);
  const [hunters, setHunters] = useState(() => Math.min(Math.max(1, maxHunters), 2));
  const [tactic, setTactic] = useState<HuntTactic>('KEPUNG');

  const effectiveHunters = Math.max(1, Math.min(hunters, Math.max(1, maxHunters)));
  const odds = activeTile?.fauna
    ? calculateHuntOdds(state, activeTile.fauna.type, effectiveHunters, tactic, activeTile.fauna.alertness)
    : null;

  return (
    <div className="fixed inset-0 z-30 bg-black/70 flex items-center justify-center p-0 sm:p-4">
      <div className="w-full h-[100dvh] sm:h-auto sm:max-h-[88dvh] sm:max-w-4xl bg-[#1C2226] sm:border border-[#2E383F] rounded-none sm:rounded-lg shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-[#2E383F] pt-safe shrink-0">
          <div className="min-w-0">
            <h2 className="font-pixel text-sm sm:text-base text-[#F5B553] truncate">
              Ekspedisi Perburuan Purba
            </h2>
            <p className="text-xs text-slate-400 truncate">
              {WEATHER_META[state.weather].name} ({WEATHER_META[state.weather].huntMod >= 0 ? `+${WEATHER_META[state.weather].huntMod}%` : `${WEATHER_META[state.weather].huntMod}%`}) · Tenaga:{' '}
              <span className="font-mono tabular-nums text-slate-200">{state.laborAvailable}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white rounded cursor-pointer shrink-0"
            aria-label="Tutup panel perburuan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {lastHuntReport && (
          <div
            className={`px-4 sm:px-5 py-2.5 border-b text-xs font-medium shrink-0 ${
              lastHuntReport.success
                ? 'bg-[#142920] border-[#2E9E6B]/40 text-emerald-200'
                : 'bg-[#2C1719] border-[#D14949]/40 text-rose-200'
            }`}
          >
            {lastHuntReport.summary}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 overflow-y-auto">
          {/* Spotted Fauna List: Horizontal Strip on Mobile, Sidebar on Desktop */}
          <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-[#2E383F] p-3.5 sm:p-4 space-y-2">
            <div className="text-xs font-semibold text-slate-300">
              Kawanan Terpantau ({faunaTiles.length})
            </div>

            {faunaTiles.length === 0 ? (
              <div className="p-3.5 text-xs text-slate-400 bg-[#151A1D] rounded border border-[#283138]">
                Belum ada kawanan buruan di wilayah yang sudah dijelajahi. Kirim pramuka ke petak berkabut atau klik Lanjut Musim untuk migrasi fauna baru.
              </div>
            ) : (
              <div className="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible no-scrollbar pb-1 md:pb-0">
                {faunaTiles.map((tile) => {
                  const fauna = FAUNA_DATA[tile.fauna!.type];
                  const isSelected = activeTile?.x === tile.x && activeTile?.y === tile.y;
                  return (
                    <button
                      key={tile.fauna!.id}
                      onClick={() => setSelectedCoords({ x: tile.x, y: tile.y })}
                      className={`text-left p-2.5 sm:p-3 rounded-lg border transition-colors shrink-0 min-w-[165px] md:min-w-0 md:w-full cursor-pointer ${
                        isSelected
                          ? 'bg-[#273037] border-[#D98A2B]'
                          : 'bg-[#171C20] border-[#29333A] hover:border-[#3F4E59]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                          {fauna.name}
                        </span>
                        <span className="font-mono tabular-nums text-xs text-[#F5B553] shrink-0">
                          {tile.fauna!.count} ekor
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {BIOME_META[tile.biome].name} · Bahaya {fauna.danger}/10 · Waspada {tile.fauna!.alertness}%
                        {fauna.predator ? ' · Predator' : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Tactical Planner */}
          <div className="md:col-span-7 p-4 sm:p-5 space-y-4">
            {activeTile && activeTile.fauna && odds ? (
              <>
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-100">
                      {FAUNA_DATA[activeTile.fauna.type].name}
                    </h3>
                    <span className="text-xs italic text-slate-400">
                      {FAUNA_DATA[activeTile.fauna.type].scientificName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {FAUNA_DATA[activeTile.fauna.type].description}
                  </p>
                </div>

                {/* Hunter Count Stepper */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Jumlah Pemburu Dikerahkan</span>
                    <span className="font-mono tabular-nums text-[#F5B553]">
                      {effectiveHunters} dari {state.laborAvailable} tenaga
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        disabled={n > state.laborAvailable}
                        onClick={() => setHunters(n)}
                        className={`min-h-[42px] text-xs font-mono font-semibold rounded border transition-colors cursor-pointer ${
                          effectiveHunters === n && n <= state.laborAvailable
                            ? 'bg-[#D98A2B] border-[#D98A2B] text-[#121619]'
                            : n <= state.laborAvailable
                            ? 'bg-[#161B1F] border-[#2E383F] text-slate-200 hover:bg-[#232B31]'
                            : 'bg-[#14181B] border-[#22292E] text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tactic Selector */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-200">Pilih Taktik Perburuan</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {TACTICS.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setTactic(t.id)}
                        className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          tactic === t.id
                            ? 'bg-[#283138] border-[#D98A2B]'
                            : 'bg-[#161B1F] border-[#2B343B] hover:border-[#42505B]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-100">{t.label}</div>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{t.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Transparent Odds & Yields */}
                <div className="grid grid-cols-3 gap-2.5 bg-[#151A1E] p-3 rounded-lg border border-[#2B343B]">
                  <div>
                    <div className="text-[11px] text-slate-400">Sukses</div>
                    <div
                      className={`font-mono tabular-nums text-lg font-bold ${
                        odds.successChance >= 65
                          ? 'text-emerald-400'
                          : odds.successChance >= 45
                          ? 'text-[#F5B553]'
                          : 'text-rose-400'
                      }`}
                    >
                      {odds.successChance}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Cedera</div>
                    <div
                      className={`font-mono tabular-nums text-lg font-bold ${
                        odds.injuryRisk <= 20
                          ? 'text-emerald-400'
                          : odds.injuryRisk <= 45
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {odds.injuryRisk}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Senjata</div>
                    <div className="font-mono tabular-nums text-lg font-bold text-sky-300">
                      +{odds.weaponPower}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#151A1E] px-3 py-2 rounded border border-[#2B343B]">
                  <span className="text-slate-400">Kewaspadaan Kawanan</span>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      activeTile.fauna.alertness >= 55
                        ? 'text-rose-400'
                        : activeTile.fauna.alertness >= 30
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {activeTile.fauna.alertness}%
                    {odds.alertPenalty > 0 ? ` (-${odds.alertPenalty}% sukses)` : ''}
                  </span>
                </div>

                <div className="text-xs text-slate-300 font-mono tabular-nums">
                  Estimasi: <span className="text-emerald-400">+{odds.meatExpected} Pangan</span> ·{' '}
                  <span className="text-amber-300">+{odds.hideExpected} Kulit</span>
                  {odds.ivoryExpected > 0 && (
                    <>
                      {' '}· <span className="text-[#F5B553]">+{odds.ivoryExpected} Gading</span>
                    </>
                  )}{' '}
                  · <span className="text-sky-300">+{odds.knowledgeExpected} Ilmu</span>
                </div>

                {/* Desktop Inline CTA */}
                <div className="hidden md:flex justify-end pt-1">
                  <button
                    disabled={state.laborAvailable < 1}
                    onClick={() => onExecuteHunt(activeTile.x, activeTile.y, effectiveHunters, tactic)}
                    className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#2A3238] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer"
                  >
                    <Swords className="w-4 h-4" />
                    <span>Berangkat Berburu ({effectiveHunters} Tenaga)</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-8 text-slate-400 gap-2">
                <Crosshair className="w-8 h-8 text-slate-600" />
                <p className="text-sm">Pilih kawanan fauna untuk merencanakan perburuan.</p>
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Tingkatkan teknologi senjata untuk menghadapi Stegodon dan Harimau Purba.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Sticky Hunt CTA Bar */}
        {activeTile && activeTile.fauna && (
          <div className="md:hidden px-3.5 pt-2.5 pb-safe bg-[#151A1E] border-t border-[#2E383F] shrink-0">
            <button
              disabled={state.laborAvailable < 1}
              onClick={() => onExecuteHunt(activeTile.x, activeTile.y, effectiveHunters, tactic)}
              className="w-full min-h-[46px] flex items-center justify-center gap-2 px-4 text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#2A3238] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer"
            >
              <Swords className="w-4 h-4" />
              <span>Berangkat Berburu ({effectiveHunters} Tenaga)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
