import React, { useState } from 'react';
import {
  Anchor,
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Crown,
  Hammer,
  HeartPulse,
  ScrollText,
  Target,
  Users,
  X,
} from 'lucide-react';
import { ERA_MAP, ERAS } from '../game/data';
import {
  ERA_TO_GRAND_EPOCH,
  evaluateEraTrial,
  getEraChapters,
  getEraCouncilWithLineage,
  GRAND_EPOCHS,
  STORY_CHAPTERS,
} from '../game/engine';
import { CouncilRole, EraId, GameState } from '../game/types';

interface HikayatModalProps {
  state: GameState;
  initialTab?: 'LEMBARAN' | 'UJIAN' | 'DEWAN';
  onClose: () => void;
}

const ROLE_ICON: Record<CouncilRole, React.FC<{ className?: string }>> = {
  TETUA: Crown,
  PEMBURU: Target,
  TABIB: HeartPulse,
  UNDAGI: Hammer,
  NAKHODA: Anchor,
  PUJANGGA: BookOpen,
};

const ERA_ORDER: EraId[] = ERAS.map((e) => e.id);

export const HikayatModal: React.FC<HikayatModalProps> = ({
  state,
  initialTab = 'LEMBARAN',
  onClose,
}) => {
  const [tab, setTab] = useState<'LEMBARAN' | 'UJIAN' | 'DEWAN'>(initialTab);
  const currentEraIdx = ERA_ORDER.indexOf(state.era);
  const currentTrial = evaluateEraTrial(state, state.era);
  const completedCount = state.story.completedChapters.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hikayat-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[92dvh] bg-[#14191D] border border-[#2F3B44] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#181E22] border-b border-[#28323B] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#F5B553]">
              <ScrollText className="w-3.5 h-3.5" />
              <span>Kitab Hikayat {state.identity.tribeName}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300 font-mono tabular-nums">
                {completedCount}/{STORY_CHAPTERS.length} Babak
              </span>
            </div>
            <h2 id="hikayat-modal-title" className="text-lg sm:text-xl font-bold text-white truncate">
              Kronik Panjang Tiga Zaman Nusantara
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-[#232C33] hover:bg-[#2F3A44] text-slate-200 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup Kitab Hikayat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-6 pt-3 bg-[#14191D] border-b border-[#242E36] flex items-center gap-2 overflow-x-auto shrink-0">
          {(
            [
              { id: 'LEMBARAN', label: 'Lembaran Hikayat', icon: BookOpen },
              { id: 'UJIAN', label: 'Ujian Zaman', icon: Award },
              { id: 'DEWAN', label: 'Dewan & Silsilah', icon: Users },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[42px] px-3.5 py-2 flex items-center gap-2 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#F5B553] text-[#F5B553]'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {tab === 'LEMBARAN' && (
            <>
              {/* 3 Grand Epochs Timeline */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {GRAND_EPOCHS.map((ge) => {
                  const isCurrentGrand = ERA_TO_GRAND_EPOCH[state.era] === ge.id;
                  const maxEraInGe = Math.max(...ge.eras.map((e) => ERA_ORDER.indexOf(e)));
                  const minEraInGe = Math.min(...ge.eras.map((e) => ERA_ORDER.indexOf(e)));
                  const statusLabel =
                    currentEraIdx > maxEraInGe
                      ? 'Selesai'
                      : isCurrentGrand
                      ? 'Sedang Dijalani'
                      : currentEraIdx < minEraInGe
                      ? 'Belum Terbuka'
                      : 'Aktif';

                  return (
                    <div
                      key={ge.id}
                      className={`p-3.5 rounded-xl border ${
                        isCurrentGrand
                          ? 'bg-[#1D1B14] border-[#D98A2B]/65'
                          : 'bg-[#181E22] border-[#27313A]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider">
                        <span style={{ color: ge.accentColor }}>{ge.roman}</span>
                        <span
                          className={
                            isCurrentGrand
                              ? 'text-emerald-300'
                              : statusLabel === 'Selesai'
                              ? 'text-sky-300'
                              : 'text-slate-500'
                          }
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">{ge.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{ge.periodLabel}</div>
                      <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{ge.summary}</p>
                    </div>
                  );
                })}
              </div>

              {/* Earned Legacy Titles */}
              <div className="bg-[#181E22] border border-[#27313A] rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5B553]">
                  <Award className="w-4 h-4" />
                  <span>Gelar Warisan yang Diukir ({state.story.titles.length})</span>
                </div>
                {state.story.titles.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Belum ada gelar warisan. Selesaikan babak hikayat dan Ujian Zaman untuk mengukir gelar suku di prasasti sejarah.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {state.story.titles.map((title) => (
                      <span
                        key={title}
                        className="px-3 py-1 bg-[#241E15] border border-[#D98A2B]/50 rounded-md text-xs font-semibold text-[#FDE68A]"
                      >
                        {title}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Completed Chapter History */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Catatan Keputusan Babak Hikayat
                </div>
                {state.story.entries.length === 0 ? (
                  <div className="p-4 bg-[#181E22] border border-[#27313A] rounded-xl text-xs text-slate-400">
                    Dewan suku belum bersidang. Lanjutkan perjalanan musim demi musim untuk memicu Babak 1 dari hikayat zaman ini.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {state.story.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-4 bg-[#181E22] border border-[#27313A] rounded-xl space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
                          <span className="font-semibold text-[#F5B553]">
                            {ERA_MAP[entry.era].name}
                          </span>
                          <span>·</span>
                          <span>Babak {entry.actNumber}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            Musim {entry.turn} ({entry.yearLabel})
                          </span>
                        </div>
                        <div className="text-sm font-bold text-white">{entry.title}</div>
                        <div className="text-xs font-semibold text-emerald-300">
                          Keputusan: {entry.choiceLabel}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{entry.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'UJIAN' && (
            <div className="space-y-4">
              {/* Active Era Trial */}
              <div className="p-4 sm:p-5 bg-[#181E22] border border-[#D98A2B]/50 rounded-xl space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#F5B553]">
                      Ujian Zaman Aktif · {ERA_MAP[state.era].name}
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                      {currentTrial.title}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">{currentTrial.subtitle}</p>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-xs font-bold ${
                        currentTrial.passed ? 'text-emerald-300' : 'text-[#F5B553]'
                      }`}
                    >
                      {currentTrial.passed ? 'UJIAN LULUS' : 'BELUM SELESAI'}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {currentTrial.completedCount}/{currentTrial.totalCount} Syarat
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {currentTrial.criteria.map((c) => (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-lg border ${
                        c.done
                          ? 'bg-[#12241C] border-[#2E9E6B]/55'
                          : 'bg-[#12171B] border-[#263038]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {c.done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                        <span className="text-xs sm:text-sm text-slate-100">{c.label}</span>
                      </div>
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          c.done ? 'text-emerald-300 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {c.detail}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="text-xs text-slate-400">
                  Menuntaskan seluruh syarat ujian ini membuka riset peralihan zaman di Pohon Ilmu dan mengukir Epilog Zaman.
                </div>
              </div>

              {/* Overview of all 5 eras */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Peta Perjalanan 5 Era Nusantara
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ERA_ORDER.map((eraId, idx) => {
                    const trial = evaluateEraTrial(state, eraId);
                    const chapters = getEraChapters(eraId);
                    const doneChapters = chapters.filter((c) =>
                      state.story.completedChapters.includes(c.id)
                    ).length;
                    const isPast = idx < currentEraIdx;
                    const isCur = eraId === state.era;
                    return (
                      <div
                        key={eraId}
                        className={`p-3 rounded-xl border ${
                          isCur
                            ? 'bg-[#1D1A12] border-[#D98A2B]/60'
                            : isPast
                            ? 'bg-[#14201B] border-[#2E9E6B]/40'
                            : 'bg-[#161C20] border-[#252F37]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-white">{ERA_MAP[eraId].name}</span>
                          <span className="font-mono text-[11px] text-slate-400">
                            Babak {doneChapters}/3
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-300">{trial.title}</div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          {isPast || trial.passed
                            ? 'Ujian Lulus · Terukir dalam Hikayat'
                            : `Syarat: ${trial.completedCount}/${trial.totalCount}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'DEWAN' && (
            <div className="space-y-4">
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Setiap pergantian zaman melahirkan generasi baru Dewan Tokoh yang mewarisi nama, ingatan, dan cita-cita pendiri{' '}
                <strong className="text-white">{state.identity.leaderName}</strong> dari{' '}
                <strong className="text-white">{state.identity.tribeName}</strong>.
              </p>

              {ERA_ORDER.slice(0, currentEraIdx + 1)
                .reverse()
                .map((eraId) => {
                  const members = getEraCouncilWithLineage(state.identity, eraId);
                  return (
                    <div key={eraId} className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5B553]">
                        <span>{ERA_MAP[eraId].name}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400 font-mono">{ERA_MAP[eraId].periodRange}</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {members.map((m) => {
                          const Icon = ROLE_ICON[m.role];
                          return (
                            <div
                              key={m.id}
                              className="p-3.5 bg-[#181E22] border border-[#27313A] rounded-xl space-y-2"
                            >
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="w-9 h-9 rounded-lg flex items-center justify-center border shrink-0"
                                  style={{
                                    backgroundColor: `${m.accentColor}22`,
                                    borderColor: `${m.accentColor}66`,
                                    color: m.accentColor,
                                  }}
                                >
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-white truncate">{m.name}</div>
                                  <div className="text-[11px] font-medium" style={{ color: m.accentColor }}>
                                    {m.title}
                                  </div>
                                </div>
                              </div>
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                {m.generationLabel}
                              </div>
                              <div className="text-[11px] text-slate-200 leading-snug">
                                {m.lineageTemplate}
                              </div>
                              <div className="text-[11px] text-slate-400 leading-snug">{m.bio}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
