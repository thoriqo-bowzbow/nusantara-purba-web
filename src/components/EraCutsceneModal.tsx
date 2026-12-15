import React from 'react';
import { ArrowRight, Award, BookOpen, Compass } from 'lucide-react';
import { ERA_MAP } from '../game/data';
import { ERA_TO_GRAND_EPOCH, GRAND_EPOCH_MAP } from '../game/engine';
import { StoryCutscene } from '../game/types';

interface EraCutsceneModalProps {
  cutscene: StoryCutscene;
  tribeName: string;
  onContinue: () => void;
}

export const EraCutsceneModal: React.FC<EraCutsceneModalProps> = ({
  cutscene,
  tribeName,
  onContinue,
}) => {
  const eraMeta = ERA_MAP[cutscene.era];
  const grandEpoch = GRAND_EPOCH_MAP[ERA_TO_GRAND_EPOCH[cutscene.era]];
  const isEpilog = cutscene.type === 'EPILOG';
  const nextEraName = cutscene.nextEra ? ERA_MAP[cutscene.nextEra].name : null;

  const ctaLabel = isEpilog
    ? nextEraName
      ? `Lanjut ke Prolog ${nextEraName}`
      : 'Lanjutkan Perjalanan'
    : `Mulai Memimpin di ${eraMeta.name}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="era-cutscene-title"
    >
      <div className="relative w-full max-w-2xl bg-[#14191D] border border-[#34404A] rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Top ornamental amber accent bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#8A4D14] via-[#F5B553] to-[#8A4D14]" />

        <div className="p-5 sm:p-8 space-y-5">
          {/* Kicker metadata (zero-pill dot separator) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-widest text-[#F5B553]">
            <span className="inline-flex items-center gap-1.5">
              {isEpilog ? <Award className="w-3.5 h-3.5" /> : <Compass className="w-3.5 h-3.5" />}
              <span>{isEpilog ? 'Epilog Zaman' : 'Prolog Zaman'}</span>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">
              {grandEpoch.roman}: {grandEpoch.name}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-400 font-mono">{eraMeta.periodRange}</span>
          </div>

          {/* Main title & period label */}
          <div className="space-y-1.5">
            <h2
              id="era-cutscene-title"
              className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug"
            >
              {cutscene.headline}
            </h2>
            <p className="text-sm text-slate-300">{cutscene.periodLabel}</p>
          </div>

          {/* Earned legacy title banner on Epilog */}
          {cutscene.earnedTitle && (
            <div className="flex items-center gap-3 px-4 py-3 bg-[#1E1A14] border border-[#D98A2B]/55 rounded-xl">
              <div className="w-9 h-9 rounded-lg bg-[#D98A2B]/20 border border-[#F5B553]/40 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5 text-[#F5B553]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Gelar Warisan Diukir untuk {tribeName}
                </div>
                <div className="text-sm sm:text-base font-bold text-[#FDE68A]">
                  {cutscene.earnedTitle}
                </div>
              </div>
            </div>
          )}

          {/* Narrative prose */}
          <div className="space-y-3 text-sm sm:text-[15px] text-slate-200 leading-relaxed bg-[#101417] border border-[#242D34] rounded-xl p-4 sm:p-5">
            {cutscene.body.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          {/* Highlights / Historical notes */}
          {cutscene.highlights.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <BookOpen className="w-3.5 h-3.5 text-[#D98A2B]" />
                <span>{isEpilog ? 'Ringkasan Lembaran Zaman' : 'Arah Perjuangan Zaman Ini'}</span>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {cutscene.highlights.map((item, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-slate-300 bg-[#181E22] border border-[#28323A] rounded-lg px-3 py-2 leading-snug"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Primary CTA */}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onContinue}
              className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#D98A2B] hover:bg-[#E59B3E] active:bg-[#C27820] text-[#121619] font-bold text-sm rounded-xl transition-colors cursor-pointer"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
