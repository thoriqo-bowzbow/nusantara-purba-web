import React, { useState } from 'react';
import { AlertTriangle, Check, Flame, HeartPulse, Landmark, Scale, ScrollText, Shield, Ship, Trophy, Users, Waves, X } from 'lucide-react';
import { RESOURCE_META, TRADEABLE_KEYS, WEATHER_META } from '../game/data';
import { ARCHAEOLOGY_SITES, ARTIFACTS, getCrewAtSea, getVictoryProgress } from '../game/engine';
import { GameState, TurnProjection } from '../game/types';

interface SurvivalPanelProps {
  state: GameState;
  projection: TurnProjection;
  healMessage: string | null;
  onHealHerbal: () => void;
  onClose: () => void;
}

export const SurvivalPanel: React.FC<SurvivalPanelProps> = ({
  state,
  projection,
  healMessage,
  onHealHerbal,
  onClose,
}) => {
  const [tab, setTab] = useState<'BERTAHAN' | 'GUDANG' | 'KRONIK' | 'KEJAYAAN'>('BERTAHAN');
  const crewAtSea = getCrewAtSea(state.activeExpeditions);
  const victoryPaths = getVictoryProgress(state);
  const adoptedDoctrines = Object.keys(state.activeDoctrines ?? {}).length;

  return (
    <div className="fixed inset-0 z-30 bg-black/70 flex items-center justify-center p-0 sm:p-4">
      <div className="w-full h-[100dvh] sm:h-auto sm:max-h-[88dvh] sm:max-w-4xl bg-[#1C2226] sm:border border-[#2E383F] rounded-none sm:rounded-lg shadow-2xl overflow-hidden flex flex-col">
        <div className="px-4 sm:px-5 py-3 border-b border-[#2E383F] pt-safe space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4 min-w-0">
            <h2 className="font-pixel text-sm sm:text-base text-[#F5B553] truncate">
              Kondisi Desa & Kronik
            </h2>
            <button
              onClick={onClose}
              className="sm:hidden min-w-[40px] min-h-[40px] -mr-1.5 flex items-center justify-center text-slate-400 hover:text-white rounded cursor-pointer"
              aria-label="Tutup panel desa"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-1 bg-[#14191C] p-1 rounded-md overflow-x-auto no-scrollbar">
            <button
              onClick={() => setTab('BERTAHAN')}
              className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'BERTAHAN' ? 'bg-[#2B343B] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Bertahan Hidup
            </button>
            <button
              onClick={() => setTab('GUDANG')}
              className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'GUDANG' ? 'bg-[#2B343B] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Gudang Komoditas
            </button>
            <button
              onClick={() => setTab('KRONIK')}
              className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'KRONIK' ? 'bg-[#2B343B] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Kronik ({state.chronicle.length})
            </button>
            <button
              onClick={() => setTab('KEJAYAAN')}
              className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                tab === 'KEJAYAAN' ? 'bg-[#2B343B] text-[#F5B553]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Kejayaan</span>
            </button>
          </div>

          <button
            onClick={onClose}
            className="hidden sm:flex p-1.5 text-slate-400 hover:text-white rounded cursor-pointer shrink-0"
            aria-label="Tutup panel desa"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 pb-safe overflow-y-auto flex-1 min-h-0">
          {tab === 'BERTAHAN' && (
            <div className="space-y-5">
              {healMessage && (
                <div className="p-3 rounded-md bg-[#162820] border border-[#2E9E6B]/40 text-xs text-emerald-200">
                  {healMessage}
                </div>
              )}

              {state.floodCountdown !== null && state.floodCountdown > 0 && !state.sundalandFlooded && (
                <div className="p-3 rounded-md bg-[#122634] border border-sky-500/60 text-xs text-sky-100 flex items-start gap-2">
                  <Waves className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-sky-200">Banjir Besar Sundaland aktif:</strong> tersisa{' '}
                    <span className="font-mono font-bold">{state.floodCountdown} musim</span> (Gelombang{' '}
                    {state.floodStage}/3). Aktifkan overlay <strong>Banjir</strong> di peta untuk memeriksa
                    bangunan yang berdiri di dataran rawan tenggelam.
                  </span>
                </div>
              )}

              {projection.inactiveWoodBuildings > 0 && (
                <div className="p-3 rounded-md bg-[#2C1719] border border-[#D14949]/60 text-xs text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    {projection.inactiveWoodBuildings} bangunan berbahan bakar kayu akan berhenti
                    beroperasi musim depan karena kayu tidak mencukupi. Tebang hutan atau dirikan
                    Kemah Penebang &amp; Bambu.
                  </span>
                </div>
              )}

              {/* 4 Survival Pillars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-[#161B1F] border border-[#2A333A] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#F5B553]" /> Ketahanan Pangan & Pembusukan
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-300">
                      Total {state.resources.panganSegar + state.resources.panganAwet}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 space-y-1 font-mono tabular-nums">
                    <div>Pangan Segar: {state.resources.panganSegar} (basi -{projection.foodSpoilage}/musim)</div>
                    <div>Pangan Awet: {state.resources.panganAwet} (tahan lama)</div>
                    <div>Konsumsi: -{projection.foodConsumption}/musim · Produksi: +{projection.foodGain}/musim</div>
                    <div>Kapasitas Gudang: {projection.storageCapacity} / komoditas</div>
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1">
                    Bangun Para-Para Pengasapan atau Lumbung Leuit untuk menekan pembusukan pangan segar.
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-[#161B1F] border border-[#2A333A] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                      <Flame className="w-4 h-4 text-amber-400" /> Kehangatan & Perlindungan Iklim
                    </span>
                    <span className="font-mono tabular-nums text-xs text-amber-300">{state.warmth}%</span>
                  </div>
                  <div className="text-xs text-slate-300 space-y-1 font-mono tabular-nums">
                    <div>Daya Hangat Desa: {projection.warmthProvided}</div>
                    <div>Kebutuhan Cuaca ({WEATHER_META[state.weather].name}): {projection.warmthTarget}</div>
                    <div>Kapasitas Hunian: {state.population} / {projection.housingCapacity} jiwa</div>
                    <div>
                      Neraca Kayu:{' '}
                      <span className={projection.woodNet >= 0 ? 'text-emerald-300' : 'text-amber-300'}>
                        {projection.woodNet > 0 ? `+${projection.woodNet}` : projection.woodNet}/musim
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1">
                    Menempatkan hunian tepat di samping Api Unggun memberi bonus kehangatan ekstra.
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-[#161B1F] border border-[#2A333A] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                      <HeartPulse className="w-4 h-4 text-emerald-400" /> Kesehatan & Perawatan Luka
                    </span>
                    <span className="font-mono tabular-nums text-xs text-emerald-300">{state.health}%</span>
                  </div>
                  <div className="text-xs text-slate-300 space-y-1 font-mono tabular-nums">
                    <div>Warga Terluka: {state.injuredCount} jiwa (tidak dapat bekerja sementara)</div>
                    {crewAtSea > 0 && (
                      <div className="text-sky-300 flex items-center gap-1.5">
                        <Ship className="w-3.5 h-3.5 shrink-0" />
                        <span>Awak Berlayar: {crewAtSea} jiwa ({state.activeExpeditions.length} ekspedisi)</span>
                      </div>
                    )}
                    <div>Stok Herbal &amp; Damar: {state.resources.herbal}</div>
                  </div>
                  <button
                    disabled={state.resources.herbal < 2}
                    onClick={onHealHerbal}
                    className="mt-2 w-full sm:w-auto min-h-[44px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold bg-[#2E9E6B] hover:bg-[#35B279] disabled:bg-[#262E34] disabled:text-slate-500 text-[#0B1712] rounded transition-colors cursor-pointer"
                  >
                    Obati Warga dengan 2 Herbal (+14 Kesehatan)
                  </button>
                </div>

                <div className="p-4 rounded-lg bg-[#161B1F] border border-[#2A333A] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-sky-400" /> Kohesi Sosial & Pencapaian
                    </span>
                    <span className="font-mono tabular-nums text-xs text-sky-300">{state.cohesion}%</span>
                  </div>
                  <div className="text-xs text-slate-300 space-y-1 font-mono tabular-nums">
                    <div>
                      Pertahanan:{' '}
                      <span
                        className={
                          projection.predatorThreat > projection.totalDefense
                            ? 'text-rose-400 font-semibold'
                            : 'text-emerald-300'
                        }
                      >
                        {projection.totalDefense}
                      </span>{' '}
                      vs Ancaman Predator: {projection.predatorThreat}
                    </div>
                    <div>Perburuan Sukses: {state.stats.huntsWon} · Barter Selesai: {state.stats.bartersCompleted}</div>
                    <div>Struktur Didirikan: {state.stats.buildingsBuilt} · Puncak Populasi: {state.stats.peakPopulation}</div>
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1">
                    Jika Kohesi jatuh ke 0%, komunitas akan tercerai-berai. Dirikan Punden Berundak untuk menjaga persatuan.
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'GUDANG' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs bg-[#161B1F] border border-[#2A333A] rounded-md px-3.5 py-2 text-slate-300">
                <span>Kapasitas simpan per komoditas (Pengetahuan tidak dibatasi)</span>
                <span className="font-mono tabular-nums font-semibold text-[#F5B553]">
                  {projection.storageCapacity} unit
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TRADEABLE_KEYS.map((key) => {
                  const meta = RESOURCE_META[key];
                  const amount = state.resources[key];
                  const pct = Math.min(100, Math.round((amount / Math.max(1, projection.storageCapacity)) * 100));
                  const netMap: Partial<Record<typeof key, number>> = {
                    kayu: projection.woodNet,
                    batu: projection.stoneNet,
                    bijihLogam: projection.oreNet,
                    tembikar: projection.tembikarNet,
                    kulitKain: projection.kulitNet,
                    garam: projection.garamNet,
                    herbal: projection.herbalNet,
                  };
                  const net = netMap[key] ?? 0;
                  return (
                    <div
                      key={key}
                      className="p-3.5 rounded-lg bg-[#161B1F] border border-[#2A333A] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-slate-100">{meta.label}</div>
                          <p className="text-xs text-slate-400 mt-0.5 leading-snug">{meta.description}</p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-base font-bold text-[#F5B553]">
                            {amount}
                            <span className="text-xs font-normal text-slate-500">
                              /{projection.storageCapacity}
                            </span>
                          </div>
                          {net !== 0 && (
                            <div className={`text-[11px] ${net > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {net > 0 ? `+${net}` : net}/musim
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="h-1 w-full bg-[#0F1316] rounded-full overflow-hidden">
                        <div
                          className={`h-full ${pct >= 95 ? 'bg-amber-400' : 'bg-[#D98A2B]/80'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'KEJAYAAN' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-[#161B1F] border border-[#2A333A] rounded-lg p-3">
                <div className="flex items-center gap-2 text-slate-200">
                  <Scale className="w-4 h-4 text-[#F5B553] shrink-0" />
                  <span>
                    Hukum Adat Aktif: <strong className="font-mono text-[#F5B553]">{adoptedDoctrines}/5</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-200">
                  <Landmark className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Situs Arkeologi:{' '}
                    <strong className="font-mono text-emerald-300">
                      {state.discoveredSites.length}/{ARCHAEOLOGY_SITES.length}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-200">
                  <Trophy className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>
                    Koleksi Artefak:{' '}
                    <strong className="font-mono text-sky-300">
                      {state.unlockedArtifacts.length}/{ARTIFACTS.length}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {victoryPaths.map((vp) => (
                  <div
                    key={vp.type}
                    className={`p-4 rounded-lg border flex flex-col justify-between gap-3 ${
                      vp.completed
                        ? 'bg-[#15261F] border-[#2E9E6B]'
                        : 'bg-[#161B1F] border-[#2A333A]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-medium" style={{ color: vp.accentColor }}>
                            {vp.subtitle}
                          </div>
                          <h3 className="text-sm font-semibold text-slate-100 mt-0.5">{vp.title}</h3>
                        </div>
                        <span
                          className="font-mono tabular-nums text-xs font-bold shrink-0"
                          style={{ color: vp.accentColor }}
                        >
                          {vp.percent}%
                        </span>
                      </div>

                      <div className="h-1.5 w-full bg-[#0F1316] rounded-full overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{ width: `${vp.percent}%`, backgroundColor: vp.accentColor }}
                        />
                      </div>

                      <ul className="space-y-2 pt-1 text-xs">
                        {vp.criteria.map((c) => (
                          <li key={c.label} className="flex items-start justify-between gap-2">
                            <span className="flex items-start gap-1.5 text-slate-200 leading-snug">
                              <span
                                className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                                  c.done
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                    : 'border-slate-600 text-slate-500'
                                }`}
                              >
                                {c.done ? <Check className="w-2.5 h-2.5" /> : '·'}
                              </span>
                              <span className={c.done ? 'text-emerald-200' : 'text-slate-300'}>
                                {c.label}
                              </span>
                            </span>
                            <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                              {c.detail}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="text-[11px] text-slate-400 border-t border-[#263038] pt-2 leading-snug">
                      {vp.completed ? 'Tercapai! Jalur kejayaan telah dituntaskan.' : 'Tuntaskan salah satu jalur untuk meraih kemenangan.'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'KRONIK' && (
            <div className="space-y-2">
              {state.chronicle.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-md bg-[#161B1F] border border-[#283138] flex items-start gap-3 text-xs"
                >
                  <ScrollText className="w-4 h-4 text-[#D98A2B] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      Musim ke-{entry.turn} · {entry.yearLabel} · {entry.category}
                    </div>
                    <p className="text-slate-200 leading-relaxed">{entry.text}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
