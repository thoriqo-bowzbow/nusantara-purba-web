import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Gift, Minus, Plus, Sparkles, X } from 'lucide-react';
import { RESOURCE_META, TRADEABLE_KEYS, WEATHER_META } from '../game/data';
import {
  BARTER_LABOR_COST,
  estimateGiftRepBoost,
  evaluateBarterDeal,
  getGiftAmount,
  getRepTier,
  getTribeItemValuation,
  getMaxBartersPerTurn,
  MIN_BARTER_VALUE_FOR_BONUS,
} from '../game/engine';
import { GameState, TradeableResourceKey } from '../game/types';

interface BarterModalProps {
  state: GameState;
  feedbackBanner: string | null;
  onExecuteBarter: (
    tribeId: string,
    offer: Partial<Record<TradeableResourceKey, number>>,
    request: Partial<Record<TradeableResourceKey, number>>
  ) => void;
  onFulfillCaravan: (tribeId: string) => void;
  onSendGift: (tribeId: string, resourceKey: TradeableResourceKey) => void;
  onClose: () => void;
}

export const BarterModal: React.FC<BarterModalProps> = ({
  state,
  feedbackBanner,
  onExecuteBarter,
  onFulfillCaravan,
  onSendGift,
  onClose,
}) => {
  const [selectedTribeId, setSelectedTribeId] = useState(state.tribes[0].id);
  const [playerOffer, setPlayerOffer] = useState<Partial<Record<TradeableResourceKey, number>>>({});
  const [playerRequest, setPlayerRequest] = useState<Partial<Record<TradeableResourceKey, number>>>({});
  const [giftKey, setGiftKey] = useState<TradeableResourceKey>('panganAwet');

  const tribe = state.tribes.find((t) => t.id === selectedTribeId) ?? state.tribes[0];
  const repInfo = getRepTier(tribe.reputation);

  const evaluation = useMemo(
    () => evaluateBarterDeal(state, tribe, playerOffer, playerRequest),
    [state, tribe, playerOffer, playerRequest]
  );

  const adjustOffer = (key: TradeableResourceKey, delta: number) => {
    setPlayerOffer((prev) => {
      const next = Math.max(0, Math.min(state.resources[key], (prev[key] ?? 0) + delta));
      if (next > 0) {
        setPlayerRequest((reqPrev) => (reqPrev[key] ? { ...reqPrev, [key]: 0 } : reqPrev));
      }
      return { ...prev, [key]: next };
    });
  };

  const adjustRequest = (key: TradeableResourceKey, delta: number) => {
    setPlayerRequest((prev) => {
      const next = Math.max(0, Math.min(tribe.inventory[key], (prev[key] ?? 0) + delta));
      if (next > 0) {
        setPlayerOffer((offPrev) => (offPrev[key] ? { ...offPrev, [key]: 0 } : offPrev));
      }
      return { ...prev, [key]: next };
    });
  };

  const resetBundle = () => {
    setPlayerOffer({});
    setPlayerRequest({});
  };

  const handleSelectTribe = (id: string) => {
    setSelectedTribeId(id);
    resetBundle();
  };

  const handleConfirmBarter = () => {
    onExecuteBarter(tribe.id, playerOffer, playerRequest);
    resetBundle();
  };

  const maxBarters = getMaxBartersPerTurn(state);
  const bartersRemaining = Math.max(0, maxBarters - state.bartersThisTurn);
  const hasBarteredTribe = state.barteredTribeIdsThisTurn.includes(tribe.id);
  const hasGiftedTribe = state.giftedTribeIdsThisTurn.includes(tribe.id);
  const giftAmount = getGiftAmount(giftKey);
  const giftRepBoost = estimateGiftRepBoost(state, tribe, giftKey);
  const spreadPct = Math.round((evaluation.spread - 1) * 100);
  const canConfirmBarter =
    evaluation.accepted && bartersRemaining > 0 && state.laborAvailable >= BARTER_LABOR_COST;

  return (
    <div className="fixed inset-0 z-30 bg-black/70 flex items-center justify-center p-0 sm:p-4">
      <div className="w-full h-[100dvh] sm:h-auto sm:max-h-[88dvh] sm:max-w-5xl bg-[#1C2226] sm:border border-[#2E383F] rounded-none sm:rounded-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-[#2E383F] pt-safe shrink-0">
          <div className="min-w-0">
            <h2 className="font-pixel text-sm sm:text-base text-[#F5B553] truncate">
              Barter Antar Suku Nusantara
            </h2>
            <p className="text-xs text-slate-400 truncate">
              Kuota {bartersRemaining}/{maxBarters} musim ini · {BARTER_LABOR_COST} Tenaga/transaksi · Cuaca {WEATHER_META[state.weather].name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white rounded cursor-pointer shrink-0"
            aria-label="Tutup panel barter"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedbackBanner && (
          <div className="px-4 sm:px-5 py-2 bg-[#152820] border-b border-[#2E9E6B]/40 text-xs text-emerald-200 font-medium shrink-0">
            {feedbackBanner}
          </div>
        )}

        {/* Tribe Selector: Horizontal Scroll Strip on Mobile, 4-Col Grid on Desktop */}
        <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-2 px-3.5 sm:px-5 py-2.5 bg-[#151A1D] border-b border-[#2E383F] overflow-x-auto no-scrollbar shrink-0">
          {state.tribes.map((t) => {
            const active = t.id === tribe.id;
            const tier = getRepTier(t.reputation);
            return (
              <button
                key={t.id}
                onClick={() => handleSelectTribe(t.id)}
                className={`text-left p-2.5 rounded-md border transition-colors shrink-0 min-w-[148px] sm:min-w-0 cursor-pointer ${
                  active
                    ? 'bg-[#273037] border-[#D98A2B]'
                    : 'bg-[#1B2125] border-[#2A333A] hover:bg-[#22292E]'
                }`}
              >
                <div className="text-xs font-semibold text-slate-100 truncate">{t.name}</div>
                <div className="flex items-center justify-between text-[11px] mt-1 gap-2">
                  <span className={tier.colorClass}>{tier.label}</span>
                  <span className="font-mono tabular-nums text-slate-400">Rep {t.reputation}</span>
                </div>
                {t.urgentRequest && (
                  <div className="text-[11px] text-[#F5B553] font-medium mt-1 truncate">
                    Kafilah Darurat!
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Main Scrollable Content */}
        <div className="p-3.5 sm:p-5 overflow-y-auto space-y-3.5 flex-1 min-h-0">
          {/* Tribe Overview & Gift Action */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#161B1F] p-3.5 rounded-lg border border-[#2B343B]">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                <span className="text-sm font-semibold text-slate-100">{tribe.name}</span>
                <span>·</span>
                <span>{tribe.region}</span>
                <span>·</span>
                <span className={repInfo.colorClass}>
                  {repInfo.label} (Margin {spreadPct}%)
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">{tribe.description}</p>
              <p className="text-[11px] text-slate-400">
                {hasBarteredTribe
                  ? 'Bonus pertukaran budaya (+Ilmu & Rep) suku ini sudah diambil musim ini.'
                  : `Bonus budaya tersedia (1×/musim, min. nilai tawaran ${MIN_BARTER_VALUE_FOR_BONUS}).`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <select
                aria-label="Pilih komoditas bingkisan"
                value={giftKey}
                onChange={(e) => setGiftKey(e.target.value as TradeableResourceKey)}
                className="min-h-[42px] px-2.5 py-2 text-xs bg-[#12171A] border border-[#344049] focus:border-[#D98A2B] focus:outline-none rounded-md text-slate-100"
              >
                {TRADEABLE_KEYS.map((k) => {
                  const reqAmt = getGiftAmount(k);
                  return (
                    <option key={k} value={k}>
                      {RESOURCE_META[k].shortLabel} ({reqAmt} / stok {state.resources[k]})
                    </option>
                  );
                })}
              </select>
              <button
                disabled={hasGiftedTribe || state.resources[giftKey] < giftAmount}
                onClick={() => onSendGift(tribe.id, giftKey)}
                className="min-h-[42px] flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#242C32] hover:bg-[#303B43] disabled:opacity-45 border border-[#3B4852] text-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <Gift className="w-3.5 h-3.5 text-[#F5B553]" />
                <span>
                  {hasGiftedTribe
                    ? 'Bingkisan Terkirim'
                    : `Beri ${giftAmount} (+${giftRepBoost} Rep)`}
                </span>
              </button>
            </div>
          </div>

          {/* Urgent Caravan Offer if Active */}
          {tribe.urgentRequest && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-[#241E15] border border-[#D98A2B]/60">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F5B553]">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Permintaan Kafilah Darurat ({tribe.urgentRequest.turnsLeft} musim tersisa)</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Butuh{' '}
                  <strong className="font-mono text-white">
                    {tribe.urgentRequest.amount} {RESOURCE_META[tribe.urgentRequest.want].label}
                  </strong>{' '}
                  → balas{' '}
                  <strong className="font-mono text-emerald-300">
                    {tribe.urgentRequest.offerAmount} {RESOURCE_META[tribe.urgentRequest.offer].label}
                  </strong>{' '}
                  + 14 Rep + 4 Ilmu.
                </p>
              </div>
              <button
                disabled={state.resources[tribe.urgentRequest.want] < tribe.urgentRequest.amount}
                onClick={() => onFulfillCaravan(tribe.id)}
                className="min-h-[42px] px-4 py-2 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#2B3238] disabled:text-slate-500 text-[#121619] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Penuhi Kafilah
              </button>
            </div>
          )}

          {/* MOBILE Commodity Card List (< md) */}
          <div className="md:hidden space-y-2.5">
            {TRADEABLE_KEYS.map((key) => {
              const meta = RESOURCE_META[key];
              const unitVal = getTribeItemValuation(state, tribe, key);
              const scarcity = tribe.scarcityMultipliers[key];
              const demandLabel =
                scarcity >= 1.3 ? 'Sangat Dicari' : scarcity <= 0.75 ? 'Melimpah' : 'Standar';
              const demandColor =
                scarcity >= 1.3 ? 'text-emerald-400' : scarcity <= 0.75 ? 'text-amber-400' : 'text-slate-400';

              const offerQty = playerOffer[key] ?? 0;
              const reqQty = playerRequest[key] ?? 0;
              const myStock = state.resources[key];
              const tribeStock = tribe.inventory[key];

              return (
                <div
                  key={key}
                  className="bg-[#161B1F] border border-[#2B343B] rounded-lg p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-100">{meta.label}</span>
                      <span className={`ml-2 text-[11px] ${demandColor}`}>{demandLabel}</span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-300 shrink-0">
                      Nilai {unitVal.toFixed(1)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {/* Offer Stepper */}
                    <div className="bg-[#12171A] border border-[#252E35] rounded-md p-2 space-y-1">
                      <div className="text-[10px] text-slate-400 flex items-center justify-between">
                        <span>Tawarkan</span>
                        <span className="font-mono">Stok {myStock}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          disabled={offerQty <= 0}
                          onClick={() => adjustOffer(key, -1)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-[#232B31] hover:bg-[#313C44] disabled:opacity-35 rounded cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className={`font-mono tabular-nums text-sm font-bold ${offerQty > 0 ? 'text-[#F5B553]' : 'text-slate-400'}`}>
                          {offerQty}
                        </span>
                        <button
                          disabled={offerQty >= myStock}
                          onClick={() => adjustOffer(key, 1)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-[#232B31] hover:bg-[#313C44] disabled:opacity-35 rounded cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Request Stepper */}
                    <div className="bg-[#12171A] border border-[#252E35] rounded-md p-2 space-y-1">
                      <div className="text-[10px] text-slate-400 flex items-center justify-between">
                        <span>Minta</span>
                        <span className="font-mono">Ada {tribeStock}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          disabled={reqQty <= 0}
                          onClick={() => adjustRequest(key, -1)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-[#232B31] hover:bg-[#313C44] disabled:opacity-35 rounded cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className={`font-mono tabular-nums text-sm font-bold ${reqQty > 0 ? 'text-emerald-400' : 'text-slate-400'}`}>
                          {reqQty}
                        </span>
                        <button
                          disabled={reqQty >= tribeStock}
                          onClick={() => adjustRequest(key, 1)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-[#232B31] hover:bg-[#313C44] disabled:opacity-35 rounded cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* DESKTOP Commodity Barter Table (>= md) */}
          <div className="hidden md:block border border-[#2B343B] rounded-lg overflow-hidden">
            <div className="grid grid-cols-12 gap-2 px-4 py-2.5 bg-[#151A1E] border-b border-[#2B343B] text-[11px] font-semibold text-slate-400">
              <div className="col-span-4">Komoditas & Kelangkaan</div>
              <div className="col-span-2 text-right">Nilai Suku</div>
              <div className="col-span-3 text-center">Desamu Menawarkan</div>
              <div className="col-span-3 text-center">Minta dari {tribe.name.split(' ')[1] ?? 'Suku'}</div>
            </div>

            <div className="divide-y divide-[#252E35]">
              {TRADEABLE_KEYS.map((key) => {
                const meta = RESOURCE_META[key];
                const unitVal = getTribeItemValuation(state, tribe, key);
                const scarcity = tribe.scarcityMultipliers[key];
                const demandLabel =
                  scarcity >= 1.3 ? 'Sangat Dicari' : scarcity <= 0.75 ? 'Melimpah' : 'Standar';
                const demandColor =
                  scarcity >= 1.3 ? 'text-emerald-400' : scarcity <= 0.75 ? 'text-amber-400' : 'text-slate-400';

                const offerQty = playerOffer[key] ?? 0;
                const reqQty = playerRequest[key] ?? 0;
                const myStock = state.resources[key];
                const tribeStock = tribe.inventory[key];

                return (
                  <div
                    key={key}
                    className="grid grid-cols-12 gap-2 px-4 py-2 items-center text-xs hover:bg-[#20272C]/70"
                  >
                    <div className="col-span-4 min-w-0">
                      <div className="font-medium text-slate-100 truncate">{meta.label}</div>
                      <div className={`text-[11px] ${demandColor}`}>{demandLabel}</div>
                    </div>

                    <div className="col-span-2 text-right font-mono tabular-nums text-slate-200">
                      {unitVal.toFixed(1)}
                    </div>

                    {/* Player Offer Stepper */}
                    <div className="col-span-3 flex items-center justify-center gap-1.5">
                      <button
                        disabled={offerQty <= 0}
                        onClick={() => adjustOffer(key, -1)}
                        className="p-1.5 bg-[#232B31] hover:bg-[#313C44] disabled:opacity-35 rounded cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-12 text-center font-mono tabular-nums">
                        <strong className={offerQty > 0 ? 'text-[#F5B553]' : 'text-slate-400'}>
                          {offerQty}
                        </strong>
                        <span className="text-slate-500">/{myStock}</span>
                      </span>
                      <button
                        disabled={offerQty >= myStock}
                        onClick={() => adjustOffer(key, 1)}
                        className="p-1.5 bg-[#232B31] hover:bg-[#313C44] disabled:opacity-35 rounded cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Player Request Stepper */}
                    <div className="col-span-3 flex items-center justify-center gap-1.5">
                      <button
                        disabled={reqQty <= 0}
                        onClick={() => adjustRequest(key, -1)}
                        className="p-1.5 bg-[#232B31] hover:bg-[#313C44] disabled:opacity-35 rounded cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-12 text-center font-mono tabular-nums">
                        <strong className={reqQty > 0 ? 'text-emerald-400' : 'text-slate-400'}>
                          {reqQty}
                        </strong>
                        <span className="text-slate-500">/{tribeStock}</span>
                      </span>
                      <button
                        disabled={reqQty >= tribeStock}
                        onClick={() => adjustRequest(key, 1)}
                        className="p-1.5 bg-[#232B31] hover:bg-[#313C44] disabled:opacity-35 rounded cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Deal Balance Bar */}
        <div className="px-4 sm:px-5 pt-3 pb-safe sm:py-3.5 bg-[#151A1E] border-t border-[#2E383F] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <div>
              <span className="text-slate-400">Tawaran: </span>
              <span className="font-mono tabular-nums font-semibold text-[#F5B553]">
                {evaluation.offerValue.toFixed(1)}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Permintaan: </span>
              <span className="font-mono tabular-nums font-semibold text-emerald-400">
                {evaluation.requestValue.toFixed(1)}
              </span>
            </div>
            <div className="font-semibold">
              {evaluation.verdict === 'KOSONG' && <span className="text-slate-400">Pilih komoditas tukar</span>}
              {evaluation.verdict === 'DUPLIKAT' && (
                <span className="text-rose-400">Komoditas yang ditawarkan & diminta tidak boleh sama</span>
              )}
              {evaluation.verdict === 'DITOLAK' && <span className="text-rose-400">Ditolak — tawaran terlalu rendah</span>}
              {evaluation.verdict === 'KURANG' && (
                <span className="text-amber-400">Kurang sedikit agar menutup margin ({spreadPct}%)</span>
              )}
              {evaluation.verdict === 'ADIL' && (
                <span className="text-emerald-400">
                  Sepakat Adil
                  {evaluation.grantsCulturalBonus
                    ? ` (+${evaluation.repGain} Rep${evaluation.knowledgeGain > 0 ? `, +${evaluation.knowledgeGain} Ilmu` : ''})`
                    : ' (tanpa bonus budaya)'}
                </span>
              )}
              {evaluation.verdict === 'MENGUNTUNGKAN' && (
                <span className="text-emerald-300">
                  Sangat Dermawan
                  {evaluation.repGain > 0 || evaluation.knowledgeGain > 0
                    ? ` (+${evaluation.repGain} Rep${evaluation.knowledgeGain > 0 ? `, +${evaluation.knowledgeGain} Ilmu` : ''})`
                    : ' (tanpa bonus budaya)'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={resetBundle}
              className="min-h-[44px] sm:min-h-0 px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#232B31] rounded-md transition-colors cursor-pointer"
            >
              Ulangi
            </button>
            <button
              disabled={!canConfirmBarter}
              onClick={handleConfirmBarter}
              className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 flex items-center justify-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold bg-[#2E9E6B] hover:bg-[#35B279] disabled:bg-[#262E34] disabled:text-slate-500 text-[#0B1712] rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>
                {bartersRemaining <= 0
                  ? 'Kuota Musim Habis'
                  : state.laborAvailable < BARTER_LABOR_COST
                  ? 'Tenaga Tidak Cukup'
                  : `Lakukan Barter (${BARTER_LABOR_COST} Tenaga)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
