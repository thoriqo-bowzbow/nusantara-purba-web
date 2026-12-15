import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Navigation,
  ScrollText,
  X,
} from 'lucide-react';
import { TUTORIAL_STEPS } from '../game/data';
import { GameState } from '../game/types';
import { ActivePanel } from './ActionDock';

interface TutorialOverlayProps {
  state: GameState;
  modalOpen: boolean;
  floodBannerActive?: boolean;
  suggestedTile: { x: number; y: number } | null;
  onFocusTile: (x: number, y: number) => void;
  onOpenPanel: (panel: ActivePanel) => void;
  onOpenHikayat: (tab?: 'LEMBARAN' | 'UJIAN' | 'DEWAN') => void;
  onOpenModal: () => void;
  onCloseModal: () => void;
  onDismiss: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  state,
  modalOpen,
  floodBannerActive = false,
  suggestedTile,
  onFocusTile,
  onOpenPanel,
  onOpenHikayat,
  onOpenModal,
  onCloseModal,
  onDismiss,
}) => {
  const totalSteps = TUTORIAL_STEPS.length;
  const activeStepIndex = Math.min(state.tutorialStep, totalSteps - 1);
  const isCompleted = state.tutorialStep >= totalSteps;

  // Track which step the player is browsing inside the centered guide modal
  const [viewingStep, setViewingStep] = useState<number>(activeStepIndex);

  useEffect(() => {
    setViewingStep(Math.min(state.tutorialStep, totalSteps - 1));
  }, [state.tutorialStep, totalSteps, modalOpen]);

  if (state.tutorialDismissed && !modalOpen) return null;

  const activeDef = TUTORIAL_STEPS[activeStepIndex];
  const viewedDef = TUTORIAL_STEPS[Math.min(viewingStep, totalSteps - 1)];

  const runStepAction = (stepNum: number) => {
    onCloseModal();
    if ((stepNum === 0 || stepNum === 2) && suggestedTile) {
      onFocusTile(suggestedTile.x, suggestedTile.y);
    } else if (stepNum === 1) {
      onOpenPanel('BUILD');
    } else if (stepNum === 3) {
      onOpenPanel('HUNT');
    } else if (stepNum === 5) {
      onOpenPanel('TECH');
    } else if (stepNum === 6) {
      onOpenHikayat('UJIAN');
    } else if (stepNum === 7) {
      onOpenPanel('BARTER');
    }
  };

  const getActionLabel = (stepNum: number): string | null => {
    if (stepNum === 0) return 'Pilih Petak';
    if (stepNum === 1) return 'Buka Bangun';
    if (stepNum === 2) return 'Pilih Kabut';
    if (stepNum === 3) return 'Buka Perburuan';
    if (stepNum === 5) return 'Buka Ilmu & Adat';
    if (stepNum === 6) return 'Buka Hikayat';
    if (stepNum === 7) return 'Buka Barter';
    return null;
  };

  const activeActionLabel = getActionLabel(state.tutorialStep);
  const viewedActionLabel = getActionLabel(viewedDef.step);

  return (
    <>
      {/* Slim Non-Blocking Top-Center Objective Bar (never overlaps bottom-left TileInspector or top-right Minimap) */}
      {!state.tutorialDismissed && !modalOpen && (
        <aside
          aria-label="Ringkasan panduan bermain"
          className={`pointer-events-none absolute ${
            floodBannerActive ? 'top-[76px] sm:top-[68px]' : 'top-2.5'
          } inset-x-2.5 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-20 flex justify-center`}
        >
          <div className="pointer-events-auto w-full sm:w-auto sm:max-w-[460px] flex items-center justify-between gap-2 px-3 py-1.5 bg-[#181E23]/95 border border-[#D98A2B]/65 rounded-lg shadow-xl">
            <button
              type="button"
              onClick={onOpenModal}
              className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
              title="Buka panduan lengkap di tengah layar"
            >
              <BookOpen className="w-4 h-4 text-[#F5B553] shrink-0" />
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5 text-[11px] text-[#F5B553] font-semibold">
                  <span>
                    {isCompleted
                      ? 'Panduan Selesai'
                      : `Panduan ${state.tutorialStep + 1}/${totalSteps}`}
                  </span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-slate-100 truncate group-hover:text-[#FDE68A] transition-colors">
                    {isCompleted ? 'Semua Dasar Dikuasai' : activeDef.title}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                  {isCompleted
                    ? 'Buka panduan kapan saja untuk meninjau ulang mekanik permainan.'
                    : activeDef.summary}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {!isCompleted && activeActionLabel && (
                <button
                  type="button"
                  onClick={() => runStepAction(state.tutorialStep)}
                  className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  {activeActionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={onOpenModal}
                className="px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:text-white bg-[#232B31] hover:bg-[#2E3840] border border-[#344048] rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Detail
              </button>
              <button
                type="button"
                onClick={onDismiss}
                title="Sembunyikan panduan (bisa dibuka lagi di tombol Panduan atas)"
                aria-label="Sembunyikan panduan"
                className="min-w-[30px] min-h-[30px] flex items-center justify-center text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Centered Full Interactive Guide Modal (Zero Overlap with Map Inspector) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/65"
          onClick={onCloseModal}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Panduan Bermain Nusantara Purba"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[#181E23] border border-[#34414B] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[86dvh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[#13181C] border-b border-[#2A343C]">
              <div className="flex items-center gap-2.5 min-w-0">
                <BookOpen className="w-4 h-4 text-[#F5B553] shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-white truncate">
                    Panduan Bermain · Edisi Hikayat Panjang
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {isCompleted
                      ? `Seluruh ${totalSteps} langkah panduan dasar telah diselesaikan`
                      : `Progres saat ini: Langkah ${state.tutorialStep + 1} dari ${totalSteps}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="Tutup panduan"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#232B31] rounded-md transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Interactive 8-Step Selector Strip */}
            <div className="px-4 sm:px-5 pt-3 pb-2.5 bg-[#151B1F] border-b border-[#252E35]">
              <div className="grid grid-cols-8 gap-1.5">
                {TUTORIAL_STEPS.map((s) => {
                  const done = state.tutorialStep > s.step;
                  const isCurrent = state.tutorialStep === s.step;
                  const isViewing = viewingStep === s.step;
                  return (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => setViewingStep(s.step)}
                      title={`${s.step + 1}. ${s.title}`}
                      className={`min-h-[34px] rounded-md text-xs font-mono font-semibold border transition-colors flex items-center justify-center cursor-pointer ${
                        isViewing
                          ? 'bg-[#D98A2B] text-[#121619] border-[#F5B553]'
                          : done
                          ? 'bg-[#172A22] text-emerald-300 border-emerald-700/60 hover:bg-[#1E372C]'
                          : isCurrent
                          ? 'bg-[#2A2318] text-[#FDE68A] border-[#D98A2B]/70'
                          : 'bg-[#1C2328] text-slate-400 border-[#2D3740] hover:text-slate-200'
                      }`}
                    >
                      {done && !isViewing ? <Check className="w-3.5 h-3.5" /> : s.step + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step Body Content */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
              {/* Step Category & Status */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    Langkah {viewedDef.step + 1}/{totalSteps} · {viewedDef.category}
                  </span>
                  <span
                    className={`font-medium ${
                      state.tutorialStep > viewedDef.step
                        ? 'text-emerald-400'
                        : state.tutorialStep === viewedDef.step
                        ? 'text-[#F5B553]'
                        : 'text-slate-400'
                    }`}
                  >
                    {state.tutorialStep > viewedDef.step
                      ? 'Selesai'
                      : state.tutorialStep === viewedDef.step
                      ? 'Target Aktif'
                      : 'Tahap Berikutnya'}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-white leading-snug">
                  {viewedDef.step + 1}. {viewedDef.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {viewedDef.instruction}
                </p>
              </div>

              {/* Current-Version Mechanics Breakdown */}
              <div className="space-y-2 pt-2 border-t border-[#273138]">
                <div className="text-xs font-semibold text-slate-300">
                  Mekanik Penting di Permainan Ini
                </div>
                <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  {viewedDef.details.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#F5B553] font-mono mt-0.5 shrink-0">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Strategic Tip */}
              <div className="text-xs text-slate-300 bg-[#13181C] px-3.5 py-2.5 rounded-lg border border-[#28323A] leading-relaxed">
                <span className="font-semibold text-[#F5B553]">Tips: </span>
                {viewedDef.tip}
              </div>

              {isCompleted && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#14261E] border border-emerald-700/50 text-xs text-emerald-200 leading-relaxed">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Seluruh panduan dasar sudah selesai! Pantau <strong className="text-white">Kitab Hikayat → Ujian Zaman</strong> untuk menuntaskan 3 Babak cerita dan membawa {state.identity.tribeName} menuju Era Mesolitikum hingga Kedatuan Nusantara.
                  </span>
                </div>
              )}
            </div>

            {/* Footer Navigation & Action */}
            <div className="px-4 sm:px-5 py-3 bg-[#13181C] border-t border-[#2A343C] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={viewingStep <= 0}
                  onClick={() => setViewingStep((s) => Math.max(0, s - 1))}
                  className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#22292E] hover:bg-[#2D363D] disabled:opacity-40 border border-[#344048] rounded-md flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={viewingStep >= totalSteps - 1}
                  onClick={() => setViewingStep((s) => Math.min(totalSteps - 1, s + 1))}
                  className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#22292E] hover:bg-[#2D363D] disabled:opacity-40 border border-[#344048] rounded-md flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                {!state.tutorialDismissed && (
                  <button
                    type="button"
                    onClick={() => {
                      onCloseModal();
                      onDismiss();
                    }}
                    className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1.5 cursor-pointer"
                  >
                    Sembunyikan Bilah
                  </button>
                )}

                {viewedActionLabel ? (
                  <button
                    type="button"
                    onClick={() => runStepAction(viewedDef.step)}
                    className="min-h-[38px] flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {viewedDef.step === 0 || viewedDef.step === 2 ? (
                      <Navigation className="w-3.5 h-3.5" />
                    ) : viewedDef.step === 6 ? (
                      <ScrollText className="w-3.5 h-3.5" />
                    ) : (
                      <Compass className="w-3.5 h-3.5" />
                    )}
                    <span>{viewedActionLabel}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCloseModal}
                    className="min-h-[38px] px-4 py-1.5 text-xs font-semibold bg-[#2E9E6B] hover:bg-[#35B279] text-[#0B1712] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Mengerti, Lanjut Main
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
};
