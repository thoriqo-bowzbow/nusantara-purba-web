import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Navigation,
  X,
} from 'lucide-react';
import { TUTORIAL_STEPS } from '../game/data';
import { GameState } from '../game/types';
import { ActivePanel } from './ActionDock';

interface TutorialOverlayProps {
  state: GameState;
  onFocusTile: (x: number, y: number) => void;
  onOpenPanel: (panel: ActivePanel) => void;
  onDismiss: () => void;
  suggestedTile: { x: number; y: number } | null;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  state,
  onFocusTile,
  onOpenPanel,
  onDismiss,
  suggestedTile,
}) => {
  // Start collapsed on small screens so the map stays unobstructed by default
  const [minimized, setMinimized] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  if (state.tutorialDismissed) return null;

  const isCompleted = state.tutorialStep >= TUTORIAL_STEPS.length;
  const currentDef = TUTORIAL_STEPS[Math.min(state.tutorialStep, TUTORIAL_STEPS.length - 1)];

  const handleQuickAction = () => {
    if (state.tutorialStep === 0 && suggestedTile) {
      onFocusTile(suggestedTile.x, suggestedTile.y);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMinimized(true);
      }
    } else if (state.tutorialStep === 1) {
      onOpenPanel('BUILD');
    } else if (state.tutorialStep === 2) {
      onOpenPanel('HUNT');
    } else if (state.tutorialStep === 4) {
      onOpenPanel('TECH');
    } else if (state.tutorialStep === 5) {
      onOpenPanel('BARTER');
    }
  };

  const quickActionLabel =
    state.tutorialStep === 0
      ? 'Pilih Petak'
      : state.tutorialStep === 1
      ? 'Menu Bangun'
      : state.tutorialStep === 2
      ? 'Perburuan'
      : state.tutorialStep === 4
      ? 'Teknologi'
      : state.tutorialStep === 5
      ? 'Barter Suku'
      : null;

  return (
    <aside className="absolute top-2.5 left-2.5 right-2.5 md:top-3 md:left-4 md:right-auto md:w-84 z-20 bg-[#1A2025]/95 border border-[#D98A2B]/65 rounded-lg shadow-2xl overflow-hidden">
      {/* Compact Header Bar (tapping expands/collapses on mobile) */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#151A1E] border-b border-[#2C363E]">
        <button
          onClick={() => setMinimized((m) => !m)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
        >
          <BookOpen className="w-4 h-4 text-[#F5B553] shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="text-xs font-semibold text-[#F5B553] block truncate">
              {isCompleted
                ? 'Panduan Dasar Selesai'
                : minimized
                ? `Langkah ${state.tutorialStep + 1}/${TUTORIAL_STEPS.length}: ${currentDef.title}`
                : `Panduan Bermain · Langkah ${state.tutorialStep + 1}/${TUTORIAL_STEPS.length}`}
            </span>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {minimized && quickActionLabel && !isCompleted && (
            <button
              onClick={handleQuickAction}
              className="px-2.5 py-1 text-[11px] font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              {quickActionLabel}
            </button>
          )}
          <button
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? 'Perluas panduan' : 'Perkecil panduan'}
            className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-300 hover:text-white rounded transition-colors cursor-pointer"
          >
            {minimized ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
          <button
            onClick={onDismiss}
            title="Sembunyikan panduan (bisa dibuka lagi di bilah atas)"
            className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="p-3.5 space-y-3 max-h-[48dvh] overflow-y-auto">
          {/* Step Progress Strip */}
          <div className="grid grid-cols-6 gap-1">
            {TUTORIAL_STEPS.map((s) => {
              const done = state.tutorialStep > s.step;
              const active = state.tutorialStep === s.step;
              return (
                <div
                  key={s.step}
                  className={`h-1.5 rounded-sm transition-colors ${
                    done
                      ? 'bg-[#2E9E6B]'
                      : active
                      ? 'bg-[#F5B553]'
                      : 'bg-[#2A333A]'
                  }`}
                />
              );
            })}
          </div>

          {isCompleted ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <Check className="w-4 h-4 shrink-0" />
                <span>{state.identity.tribeName} Siap Menjelajah Sejarah!</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Kamu telah menguasai dasar meramu, membangun, berburu, teknologi, dan barter. Target besarmu berikutnya: kumpulkan Pengetahuan dan teliti{' '}
                <strong className="text-slate-100">Kapak Sumatra (Pebble)</strong> untuk memasuki Era Mesolitikum & menghadapi{' '}
                <strong className="text-[#F5B553]">Banjir Sundaland</strong>!
              </p>
              <button
                onClick={onDismiss}
                className="w-full min-h-[42px] py-2 px-3 text-xs font-semibold bg-[#2E9E6B] hover:bg-[#35B279] text-[#0B1712] rounded-md transition-colors cursor-pointer"
              >
                Tutup Panduan & Lanjutkan Bermain
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  {state.tutorialStep + 1}. {currentDef.title}
                </h3>
                <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                  {currentDef.instruction}
                </p>
              </div>

              <div className="text-[11px] text-slate-400 bg-[#14191D] px-2.5 py-2 rounded border border-[#273037] leading-snug">
                {currentDef.tip}
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                {quickActionLabel ? (
                  <button
                    onClick={handleQuickAction}
                    className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {state.tutorialStep === 0 ? (
                      <Navigation className="w-3.5 h-3.5" />
                    ) : (
                      <Compass className="w-3.5 h-3.5" />
                    )}
                    <span>{quickActionLabel}</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-[#F5B553] font-medium">
                    Ketuk tombol Lanjut Musim / Mode Waktu di bawah
                  </span>
                )}

                <button
                  onClick={onDismiss}
                  className="text-[11px] text-slate-400 hover:text-slate-200 underline underline-offset-2 whitespace-nowrap py-2 cursor-pointer"
                >
                  Lewati panduan
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
