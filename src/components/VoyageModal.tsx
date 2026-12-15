import React, { useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Check,
  Clock,
  Compass,
  Landmark,
  Lock,
  MapPin,
  Ship,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  ARCHAEOLOGY_SITES,
  ARTIFACT_MAP,
  ARTIFACTS,
  canLaunchExpedition,
  EXPEDITION_ROUTE_MAP,
  EXPEDITION_ROUTES,
  FLEETS_PER_DOCK,
  getCrewAtSea,
  getDockCount,
  getExpeditionEffectiveRisk,
  getMaxConcurrentExpeditions,
  hasActiveDock,
} from '../game/engine';
import { RESOURCE_META } from '../game/data';
import type { ExpeditionRouteId, GameState, ResourceKey } from '../game/types';

interface VoyageModalProps {
  state: GameState;
  banner: string | null;
  onLaunchExpedition: (routeId: ExpeditionRouteId) => void;
  onClose: () => void;
}

export const VoyageModal: React.FC<VoyageModalProps> = ({
  state,
  banner,
  onLaunchExpedition,
  onClose,
}) => {
  const [tab, setTab] = useState<'EXPEDITION' | 'MUSEUM'>('EXPEDITION');
  const dockCount = getDockCount(state);
  const maxFleets = getMaxConcurrentExpeditions(state);
  const dockReady = hasActiveDock(state);
  const seaOpen = state.sundalandFlooded;
  const crewAtSea = getCrewAtSea(state.activeExpeditions);

  const formatResourceList = (map: Partial<Record<ResourceKey, number>>, prefix = '') =>
    Object.entries(map)
      .filter(([, v]) => (v ?? 0) > 0)
      .map(([k, v]) => `${prefix}${v} ${RESOURCE_META[k as ResourceKey].shortLabel}`)
      .join(' · ');

  return (
    <div className="fixed inset-0 z-30 bg-black/70 flex items-center justify-center p-0 sm:p-4">
      <div className="w-full h-[100dvh] sm:h-auto sm:max-h-[88dvh] sm:max-w-5xl bg-[#1C2226] sm:border border-[#2E383F] rounded-none sm:rounded-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#2E383F] pt-safe space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <h2 className="font-pixel text-sm sm:text-base text-[#F5B553] truncate">
                Pelayaran Cadik &amp; Museum
              </h2>
              <p className="text-xs text-slate-400">
                Armada:{' '}
                <span className="font-mono tabular-nums text-sky-300 font-semibold">
                  {state.activeExpeditions.length}/{maxFleets}
                </span>{' '}
                <span className="text-slate-500">
                  ({dockCount} dermaga · {FLEETS_PER_DOCK}/dermaga)
                </span>{' '}
                · Selesai:{' '}
                <span className="font-mono tabular-nums text-slate-200 font-semibold">
                  {state.expeditionsCompleted}
                </span>{' '}
                · Artefak:{' '}
                <span className="font-mono tabular-nums text-[#F5B553] font-semibold">
                  {state.unlockedArtifacts.length}/{ARTIFACTS.length}
                </span>
                {crewAtSea > 0 && (
                  <>
                    {' '}
                    ·{' '}
                    <span className="font-mono tabular-nums text-emerald-300">
                      {crewAtSea} awak di laut
                    </span>
                  </>
                )}
              </p>
            </div>
            <button
              onClick={onClose}
              className="sm:hidden min-w-[40px] min-h-[40px] -mr-1.5 flex items-center justify-center text-slate-400 hover:text-white rounded cursor-pointer"
              aria-label="Tutup panel pelayaran"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-1 bg-[#14191C] p-1 rounded-md shrink-0">
            <button
              onClick={() => setTab('EXPEDITION')}
              className={`flex items-center gap-1.5 px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'EXPEDITION' ? 'bg-[#2B343B] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Ship className="w-3.5 h-3.5" />
              <span>Ekspedisi Cadik</span>
              {state.activeExpeditions.length > 0 && (
                <span className="font-mono text-[10px] text-[#F5B553]">
                  ({state.activeExpeditions.length})
                </span>
              )}
            </button>
            <button
              onClick={() => setTab('MUSEUM')}
              className={`flex items-center gap-1.5 px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'MUSEUM' ? 'bg-[#2B343B] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>
                Museum ({state.unlockedArtifacts.length}/{ARTIFACTS.length})
              </span>
            </button>
          </div>

          <button
            onClick={onClose}
            className="hidden sm:flex p-1.5 text-slate-400 hover:text-white rounded cursor-pointer shrink-0"
            aria-label="Tutup panel pelayaran"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 pb-safe overflow-y-auto flex-1 min-h-0 space-y-5">
          {tab === 'EXPEDITION' && (
            <>
              {banner && (
                <div className="p-3 rounded-md bg-[#162820] border border-[#2E9E6B]/50 text-xs text-emerald-200">
                  {banner}
                </div>
              )}

              {(!seaOpen || !dockReady) && (
                <div className="p-4 rounded-lg bg-[#1A2128] border border-sky-700/40 flex items-start gap-3 text-xs text-slate-200">
                  <Anchor className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold text-sky-200">
                      Persiapan Membuka Armada Perahu Cadik
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {!seaOpen
                        ? 'Dataran Sundaland belum terpisah menjadi kepulauan. Masuk Era Mesolitikum dan lewati Banjir Besar Sundaland agar lautan terbuka.'
                        : `Laut Nusantara sudah terbuka! Dirikan Dermaga Perahu Cadik atau Galangan di petak pesisir — setiap 1 dermaga pantai menampung ${FLEETS_PER_DOCK} armada pelayaran bersamaan.`}
                    </p>
                  </div>
                </div>
              )}

              {/* Active Voyages */}
              {state.activeExpeditions.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Armada Sedang Berlayar ({state.activeExpeditions.length}/{maxFleets} · {dockCount} Dermaga)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {state.activeExpeditions.map((exp) => {
                      const route = EXPEDITION_ROUTE_MAP[exp.routeId];
                      const doneTurns = Math.max(0, exp.totalTurns - exp.turnsRemaining);
                      const pct = Math.min(100, Math.round((doneTurns / Math.max(1, exp.totalTurns)) * 100));
                      return (
                        <div
                          key={exp.id}
                          className="p-3.5 rounded-lg bg-[#152028] border border-sky-600/40 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-sky-100">{route.name}</span>
                            <span className="font-mono tabular-nums text-xs text-[#F5B553] font-semibold">
                              Tiba {exp.turnsRemaining} hari lagi
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-[#0E151B] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-sky-400 transition-all"
                              style={{ width: `${Math.max(12, pct)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                            <span>Awak: {exp.crew} warga</span>
                            <span>Berangkat Hari ke-{exp.launchedTurn}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Route Cards */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Pilih rute lintas selat. Awak yang berlayar mengurangi batas tenaga sementara hingga kembali.
                  </span>
                  <span className="font-mono tabular-nums text-slate-200 shrink-0 ml-2">
                    Stok: {state.resources.panganAwet} Awet · {state.resources.garam} Garam
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {EXPEDITION_ROUTES.map((route) => {
                    const check = canLaunchExpedition(state, route.id);
                    const risk = getExpeditionEffectiveRisk(state, route.id);
                    const artifact = ARTIFACT_MAP[route.artifactReward];
                    const hasArtifact = state.unlockedArtifacts.includes(route.artifactReward);
                    const routeFleetCount = state.activeExpeditions.filter((e) => e.routeId === route.id).length;

                    return (
                      <div
                        key={route.id}
                        className="p-4 rounded-lg bg-[#161B1F] border border-[#2B353D] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-semibold text-slate-100">{route.name}</h4>
                              <div className="text-[11px] text-slate-400">
                                {route.region}
                                {routeFleetCount > 0 && (
                                  <span className="text-sky-300 font-medium">
                                    {' '}· {routeFleetCount} armada di rute ini
                                  </span>
                                )}
                              </div>
                            </div>
                            <span
                              className={`font-mono tabular-nums text-[11px] px-2 py-0.5 rounded border ${
                                risk <= 20
                                  ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300'
                                  : risk <= 35
                                  ? 'bg-amber-950/60 border-amber-700/50 text-amber-300'
                                  : 'bg-rose-950/60 border-rose-700/50 text-rose-300'
                              }`}
                            >
                              Risiko Badai {risk}%
                            </span>
                          </div>

                          <p className="text-xs text-slate-300 leading-relaxed">{route.description}</p>

                          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums bg-[#12161A] p-2.5 rounded border border-[#252E35]">
                            <div className="flex items-center gap-1.5 text-slate-200">
                              <Users className="w-3.5 h-3.5 text-[#F5B553]" />
                              <span>{route.crewRequired} awak warga</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-200">
                              <Clock className="w-3.5 h-3.5 text-sky-400" />
                              <span>{route.durationTurns} hari pulang</span>
                            </div>
                            <div className="col-span-2 text-rose-300/90">
                              Bekal: {formatResourceList(route.cost)}
                            </div>
                            <div className="col-span-2 text-emerald-300">
                              Muatan: {formatResourceList(route.rewards, '+')}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] px-2.5 py-1.5 rounded bg-[#1B2228] border border-[#2D3841]">
                            {hasArtifact ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 text-[#F5B553] shrink-0" />
                            )}
                            <span className={hasArtifact ? 'text-emerald-300' : 'text-amber-200'}>
                              {hasArtifact
                                ? `Artefak ${artifact.name} sudah di museum`
                                : `Peluang artefak: ${artifact.name}`}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <button
                            type="button"
                            disabled={!check.ok}
                            onClick={() => onLaunchExpedition(route.id)}
                            className="w-full min-h-[42px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#242B30] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Compass className="w-4 h-4" />
                            <span>
                              {routeFleetCount > 0
                                ? `Kirim Armada Tambahan (${route.crewRequired} Awak)`
                                : `Berangkatkan Cadik (${route.crewRequired} Awak)`}
                            </span>
                          </button>
                          {!check.ok && check.reason && (
                            <div className="flex items-start gap-1 text-[11px] text-slate-400">
                              <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5 text-amber-400" />
                              <span>{check.reason}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'MUSEUM' && (
            <div className="space-y-6">
              {/* 6 Collectible Artifacts */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5B553]">
                  Koleksi Artefak Nusantara ({state.unlockedArtifacts.length}/{ARTIFACTS.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {ARTIFACTS.map((art) => {
                    const owned = state.unlockedArtifacts.includes(art.id);
                    return (
                      <div
                        key={art.id}
                        className={`p-3.5 rounded-lg border space-y-2 ${
                          owned
                            ? 'bg-[#1A2126] border-[#D98A2B]/60'
                            : 'bg-[#14181C] border-[#262F36] opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-100 truncate">
                              {owned ? art.name : 'Artefak Belum Ditemukan'}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {art.eraLabel} · {art.region}
                            </div>
                          </div>
                          {owned ? (
                            <span
                              className="w-3 h-3 rounded-full shrink-0 mt-1"
                              style={{ backgroundColor: art.accentColor }}
                            />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                          )}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {owned ? art.description : `Sumber: ${art.sourceLabel}.`}
                        </p>
                        <div
                          className={`text-[11px] font-medium px-2 py-1 rounded ${
                            owned
                              ? 'bg-[#13251D] text-emerald-300 border border-emerald-800/50'
                              : 'bg-[#191F24] text-slate-500'
                          }`}
                        >
                          Efek pasif: {art.passiveSummary}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4 Island Archaeological Sites */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Situs Arkeologi Daratan ({state.discoveredSites.length}/{ARCHAEOLOGY_SITES.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ARCHAEOLOGY_SITES.map((site) => {
                    const claimed = state.discoveredSites.includes(site.id);
                    const revealedTile = state.tiles.find((t) => t.site === site.id && t.explored);
                    return (
                      <div
                        key={site.id}
                        className={`p-3.5 rounded-lg border space-y-1.5 ${
                          claimed
                            ? 'bg-[#15241E] border-[#2E9E6B]/60'
                            : revealedTile
                            ? 'bg-[#211E17] border-[#D98A2B]/60'
                            : 'bg-[#14181C] border-[#262F36] opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                            <MapPin
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: claimed ? '#34D399' : site.accentColor }}
                            />
                            {claimed || revealedTile ? site.name : 'Situs Tersembunyi di Kabut'}
                          </span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#11161A] text-slate-300 shrink-0">
                            {claimed
                              ? 'Diklaim'
                              : revealedTile
                              ? `(${revealedTile.x}, ${revealedTile.y})`
                              : 'Belum Ditemukan'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {claimed || revealedTile
                            ? site.description
                            : 'Kirim pramuka menyingkap petak kabut di keempat penjuru pulau.'}
                        </p>
                        <div className="text-[11px] text-emerald-300/90">
                          Bonus: {site.passiveSummary}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
