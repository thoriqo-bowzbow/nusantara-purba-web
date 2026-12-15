import React from 'react';
import {
  Anchor,
  BookOpen,
  CheckCircle2,
  Crown,
  Hammer,
  HeartPulse,
  Lock,
  Shield,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  canAffordStoryChoice,
  COUNCIL_MAP,
  ERA_TO_GRAND_EPOCH,
  GRAND_EPOCH_MAP,
  interpolateStoryText,
} from '../game/engine';
import { CouncilRole, GameState, StoryChapterDef } from '../game/types';

interface StoryChapterModalProps {
  state: GameState;
  chapter: StoryChapterDef;
  onChoose: (choiceId: string) => void;
}

const ROLE_ICON: Record<CouncilRole, React.FC<{ className?: string }>> = {
  TETUA: Crown,
  PEMBURU: Target,
  TABIB: HeartPulse,
  UNDAGI: Hammer,
  NAKHODA: Anchor,
  PUJANGGA: BookOpen,
};

export const StoryChapterModal: React.FC<StoryChapterModalProps> = ({
  state,
  chapter,
  onChoose,
}) => {
  const grandEpoch = GRAND_EPOCH_MAP[ERA_TO_GRAND_EPOCH[chapter.era]];
  const flags = state.story.legacyFlags;
  const tribeName = state.identity.tribeName;
  const leaderName = state.identity.leaderName;

  const fmt = (text: string) => interpolateStoryText(text, tribeName, leaderName);

  const matchedMemory = chapter.memoryCallouts?.find((mc) => flags.includes(mc.flag));

  const visibleDialogues = chapter.dialogues.filter(
    (line) => !line.requiresFlag || flags.includes(line.requiresFlag)
  );

  const visibleChoices = chapter.choices.filter((choice) => {
    if (!choice.requiresFlag) return true;
    return flags.includes(choice.requiresFlag);
  });

  const lockedMemoryChoices = chapter.choices.filter(
    (choice) => choice.requiresFlag && !flags.includes(choice.requiresFlag)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-chapter-title"
    >
      <div className="w-full max-w-3xl bg-[#14191D] border border-[#34404A] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col">
        {/* Top bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#2E7D6B] via-[#F5B553] to-[#C25E3C] shrink-0" />

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b border-[#263038] bg-[#181E22] shrink-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-wider text-[#F5B553]">
            <span>Babak {chapter.actNumber} / 3</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">
              {grandEpoch.roman}: {grandEpoch.name}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-400">{chapter.archaeologyTag}</span>
          </div>
          <h2 id="story-chapter-title" className="mt-1.5 text-lg sm:text-2xl font-bold text-white leading-snug">
            {chapter.title}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
            {fmt(chapter.prologueLead)}
          </p>
        </div>

        {/* Scrollable body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Cross-Era Memory Callout if triggered by earlier era decision */}
          {matchedMemory && (
            <div className="flex items-start gap-3 p-3.5 bg-[#1D1B14] border border-[#D98A2B]/55 rounded-xl">
              <Sparkles className="w-4 h-4 text-[#F5B553] shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-amber-100 leading-relaxed">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#F5B553] mb-0.5">
                  Gema Keputusan Leluhur
                </div>
                {fmt(matchedMemory.text)}
              </div>
            </div>
          )}

          {/* Council Dialogue */}
          <div className="space-y-2.5">
            {visibleDialogues.map((line, idx) => {
              const member = COUNCIL_MAP[line.speakerId];
              if (!member) return null;
              const Icon = ROLE_ICON[member.role];
              return (
                <div
                  key={`${line.speakerId}-${idx}`}
                  className="flex items-start gap-3 p-3.5 bg-[#101518] border border-[#242E36] rounded-xl"
                >
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${member.accentColor}22`,
                      borderColor: `${member.accentColor}66`,
                      color: member.accentColor,
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-xs sm:text-sm font-bold text-white">{member.name}</span>
                      <span className="text-[11px] font-medium" style={{ color: member.accentColor }}>
                        {member.title}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {fmt(member.lineageTemplate)}
                    </div>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                      “{fmt(line.text)}”
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Branching Decisions */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Shield className="w-3.5 h-3.5 text-[#D98A2B]" />
              <span>Tetapkan Keputusan Dewan</span>
            </div>

            <div className="space-y-2.5">
              {visibleChoices.map((choice) => {
                const affordable = canAffordStoryChoice(state, choice);
                const isLegacyUnlock = Boolean(choice.requiresFlag);

                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={!affordable}
                    onClick={() => onChoose(choice.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                      isLegacyUnlock
                        ? 'bg-[#1D1A12] hover:bg-[#262116] border-[#F5B553]/65'
                        : 'bg-[#181F24] hover:bg-[#1F2930] border-[#2E3A44] hover:border-[#D98A2B]/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm sm:text-[15px] font-bold text-white">
                            {choice.label}
                          </span>
                          {isLegacyUnlock && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#F5B553]">
                              <Sparkles className="w-3 h-3" />
                              Jalur Warisan Terbuka
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {fmt(choice.description)}
                        </p>
                      </div>
                      <CheckCircle2
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          affordable ? 'text-[#D98A2B]' : 'text-slate-600'
                        }`}
                      />
                    </div>

                    {/* Clear cost, gains & legacy tags */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                      {choice.costText && (
                        <span className="text-rose-300 font-medium">Biaya: {choice.costText}</span>
                      )}
                      <span className="text-emerald-300 font-medium">{choice.effectHint}</span>
                      {choice.riskHint && (
                        <span className="text-amber-300 font-medium">Risiko: {choice.riskHint}</span>
                      )}
                      {choice.effect.addTitle && (
                        <span className="text-[#FDE68A] font-semibold">
                          Gelar: {choice.effect.addTitle}
                        </span>
                      )}
                      {!affordable && (
                        <span className="text-rose-400 font-semibold">(Sumber daya belum cukup)</span>
                      )}
                    </div>
                  </button>
                );
              })}

              {lockedMemoryChoices.map((locked) => (
                <div
                  key={locked.id}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 bg-[#121619] border border-[#232C33] rounded-xl text-xs text-slate-500"
                >
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    Cabang rahasia <strong className="text-slate-400">{locked.label}</strong> terkunci —{' '}
                    {locked.requiresFlagLabel ?? 'membutuhkan pilihan warisan tertentu dari babak zaman sebelumnya.'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
