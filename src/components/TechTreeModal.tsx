import React, { useState } from 'react';
import { AlertTriangle, Award, BookOpen, Check, CheckCircle2, Circle, Lock, Scale, Sparkles, X } from 'lucide-react';
import { ERAS, TECH_MAP, TECHNOLOGIES } from '../game/data';
import {
  canAdoptDoctrine,
  canResearchTech,
  evaluateEraTrial,
  getAvailableDoctrineEras,
  getDoctrinesForEra,
} from '../game/engine';
import { DoctrineId, EraId, GameState } from '../game/types';

interface TechTreeModalProps {
  state: GameState;
  onResearch: (techId: string) => void;
  onAdoptDoctrine: (doctrineId: DoctrineId) => void;
  onOpenHikayat?: (tab?: 'LEMBARAN' | 'UJIAN' | 'DEWAN') => void;
  onClose: () => void;
}

export const TechTreeModal: React.FC<TechTreeModalProps> = ({
  state,
  onResearch,
  onAdoptDoctrine,
  onOpenHikayat,
  onClose,
}) => {
  const [mode, setMode] = useState<'TECH' | 'DOCTRINE'>('TECH');
  const [selectedEra, setSelectedEra] = useState<EraId>(state.era);
  const [focusedTechId, setFocusedTechId] = useState<string>(() => {
    const firstAvail = TECHNOLOGIES.find(
      (t) => t.era === state.era && !state.unlockedTechs.includes(t.id)
    );
    return firstAvail?.id ?? TECHNOLOGIES.find((t) => t.era === state.era)?.id ?? 'api_purba';
  });

  const focusedTech = TECH_MAP[focusedTechId] ?? TECHNOLOGIES[0];
  const focusedCheck = canResearchTech(state, focusedTech.id);
  const isFocusedUnlocked = state.unlockedTechs.includes(focusedTech.id);

  const eraTechs = TECHNOLOGIES.filter((t) => t.era === selectedEra);
  const eraDoctrines = getDoctrinesForEra(selectedEra);
  const availableDoctrineEras = getAvailableDoctrineEras(state);
  const adoptedDoctrineCount = Object.keys(state.activeDoctrines ?? {}).length;
  const focusedTrial = focusedTech.advancesToEra ? evaluateEraTrial(state, focusedTech.era) : null;

  return (
    <div className="fixed inset-0 z-30 bg-black/70 flex items-center justify-center p-0 sm:p-4">
      <div className="w-full h-[100dvh] sm:h-auto sm:max-h-[88dvh] sm:max-w-5xl bg-[#1C2226] sm:border border-[#2E383F] rounded-none sm:rounded-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-[#2E383F] pt-safe shrink-0">
          <div className="min-w-0">
            <h2 className="font-pixel text-sm sm:text-base text-[#F5B553] truncate">
              {mode === 'TECH' ? 'Pohon Teknologi Nusantara' : 'Cabang Hukum Adat'}
            </h2>
            <p className="text-xs text-slate-400">
              Ilmu:{' '}
              <span className="font-mono tabular-nums text-sky-300 font-semibold">
                {state.resources.pengetahuan}
              </span>{' '}
              · Teknologi:{' '}
              <span className="font-mono tabular-nums text-slate-200">
                {state.unlockedTechs.length}/{TECHNOLOGIES.length}
              </span>{' '}
              · Adat:{' '}
              <span className="font-mono tabular-nums text-amber-300">
                {adoptedDoctrineCount}/{ERAS.length}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1 bg-[#14191C] p-1 rounded-md shrink-0">
            <button
              onClick={() => setMode('TECH')}
              className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === 'TECH' ? 'bg-[#2B343B] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Teknologi
            </button>
            <button
              onClick={() => setMode('DOCTRINE')}
              className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === 'DOCTRINE' ? 'bg-[#2B343B] text-[#F5B553]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Hukum Adat</span>
              {availableDoctrineEras.length > 0 && (
                <span className="px-1.5 rounded-full text-[10px] font-mono font-bold bg-[#D98A2B] text-[#121619]">
                  {availableDoctrineEras.length}
                </span>
              )}
            </button>
          </div>

          <button
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white rounded cursor-pointer shrink-0"
            aria-label="Tutup pohon teknologi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Era Selector Tabs */}
        <div className="flex items-center gap-1.5 px-3.5 sm:px-5 py-2 bg-[#151A1D] border-b border-[#2E383F] overflow-x-auto no-scrollbar shrink-0">
          {ERAS.map((era, idx) => {
            const active = selectedEra === era.id;
            const current = state.era === era.id;
            const eraTotal = TECHNOLOGIES.filter((t) => t.era === era.id).length;
            const eraDone = TECHNOLOGIES.filter(
              (t) => t.era === era.id && state.unlockedTechs.includes(t.id)
            ).length;
            return (
              <button
                key={era.id}
                onClick={() => {
                  setSelectedEra(era.id);
                  const first = TECHNOLOGIES.find((t) => t.era === era.id);
                  if (first) setFocusedTechId(first.id);
                }}
                className={`px-3 py-2 rounded-md border text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#273037] border-[#D98A2B] text-white'
                    : 'bg-[#1B2125] border-[#2B343B] text-slate-300 hover:bg-[#232B30]'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <span className="font-mono text-slate-400">0{idx + 1}.</span>
                  <span>{era.name}</span>
                  {current && <span className="text-[10px] text-[#F5B553]">(Saat Ini)</span>}
                </div>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5 flex items-center gap-1.5">
                  <span>{era.periodRange} · {eraDone}/{eraTotal}</span>
                  {availableDoctrineEras.includes(era.id) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F5B553]" title="Hukum Adat siap dipilih" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Body Split */}
        {mode === 'DOCTRINE' ? (
          <div className="p-4 sm:p-5 pb-safe flex-1 min-h-0 overflow-y-auto space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#161B1F] border border-[#2B343B] rounded-lg px-4 py-3 text-xs">
              <div className="text-slate-300 leading-relaxed">
                Setiap era membuka <strong className="text-slate-100">dua cabang Hukum Adat</strong> yang
                saling eksklusif. Pilihanmu membentuk karakter permanen peradaban (+4 Kohesi saat ditetapkan).
              </div>
              <span className="font-mono text-[11px] text-[#F5B553] whitespace-nowrap shrink-0">
                {state.activeDoctrines?.[selectedEra] ? 'Sudah Ditetapkan' : availableDoctrineEras.includes(selectedEra) ? 'Siap Dipilih' : 'Terkunci Era'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {eraDoctrines.map((doc) => {
                const adoptedId = state.activeDoctrines?.[selectedEra];
                const isAdopted = adoptedId === doc.id;
                const isOtherAdopted = Boolean(adoptedId && adoptedId !== doc.id);
                const check = canAdoptDoctrine(state, doc.id);

                return (
                  <div
                    key={doc.id}
                    className={`rounded-lg border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isAdopted
                        ? 'bg-[#15251E] border-[#2E9E6B]'
                        : isOtherAdopted
                        ? 'bg-[#15191C] border-[#262E34] opacity-65'
                        : check.ok
                        ? 'bg-[#1D252B] border-[#D98A2B]/65 hover:border-[#F5B553]'
                        : 'bg-[#171C20] border-[#2A333A]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-medium" style={{ color: doc.accentColor }}>
                            {doc.subtitle}
                          </div>
                          <h3 className="text-base font-semibold text-slate-100 mt-0.5">{doc.name}</h3>
                          <div className="text-[11px] text-slate-400 mt-0.5">{doc.archaeologyRef}</div>
                        </div>
                        {isAdopted ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-600/50 text-[11px] font-semibold text-emerald-300 shrink-0">
                            <Check className="w-3 h-3" /> Aktif
                          </span>
                        ) : !check.ok && !isOtherAdopted ? (
                          <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-1" />
                        ) : null}
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">{doc.description}</p>

                      <div className="space-y-1.5 bg-[#13181B] border border-[#283138] rounded-md p-3">
                        <div className="text-[11px] font-semibold text-emerald-300">Ketetapan &amp; Manfaat</div>
                        <ul className="space-y-1 text-xs text-slate-200">
                          {doc.benefits.map((b) => (
                            <li key={b} className="flex items-start gap-1.5">
                              <span className="text-emerald-400 mt-0.5">•</span>
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {doc.tradeOff && (
                        <div className="flex items-start gap-2 text-xs text-amber-200 bg-[#271F14] border border-amber-700/50 rounded-md px-3 py-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span>Konsekuensi: {doc.tradeOff}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#2A333A]">
                      {isAdopted ? (
                        <div className="w-full py-2 text-center text-xs font-semibold text-emerald-300 bg-[#132920] border border-[#2E9E6B]/40 rounded-md">
                          Hukum Adat Sedang Berlaku
                        </div>
                      ) : isOtherAdopted ? (
                        <div className="w-full py-2 text-center text-xs text-slate-400 bg-[#1B2024] rounded-md">
                          Cabang Alternatif Tidak Dipilih
                        </div>
                      ) : (
                        <button
                          disabled={!check.ok}
                          onClick={() => onAdoptDoctrine(doc.id)}
                          className="w-full min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#262E34] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Scale className="w-3.5 h-3.5" />
                          <span>{check.ok ? `Tetapkan ${doc.name}` : check.reason ?? 'Terkunci'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 overflow-y-auto">
          {/* Tech Cards for Selected Era */}
          <div className="md:col-span-7 p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 md:border-r border-[#2E383F]">
            <div className="text-xs text-slate-400 leading-relaxed">
              {ERAS.find((e) => e.id === selectedEra)?.description}
            </div>

            {eraTechs.map((tech) => {
              const unlocked = state.unlockedTechs.includes(tech.id);
              const check = canResearchTech(state, tech.id);
              const prereqsMet = tech.prerequisites.every((p) => state.unlockedTechs.includes(p));
              const isFocused = focusedTech.id === tech.id;

              return (
                <div
                  key={tech.id}
                  onClick={() => setFocusedTechId(tech.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setFocusedTechId(tech.id);
                  }}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                    isFocused
                      ? 'bg-[#283138] border-[#D98A2B]'
                      : unlocked
                      ? 'bg-[#16241E] border-[#2E9E6B]/50 hover:border-[#2E9E6B]'
                      : check.ok
                      ? 'bg-[#1D252B] border-sky-500/50 hover:border-sky-400'
                      : 'bg-[#171C20] border-[#2A333A] hover:border-[#3D4B55]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-slate-100">{tech.name}</span>
                        {tech.advancesToEra && (
                          <span className="text-[11px] font-medium text-[#F5B553]">
                            · Pemicu Era Baru
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{tech.archaeologyTerm}</div>
                    </div>

                    <div className="shrink-0 font-mono tabular-nums text-xs">
                      {unlocked ? (
                        <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                          <Check className="w-3.5 h-3.5" /> Dikuasai
                        </span>
                      ) : prereqsMet ? (
                        <span className={state.resources.pengetahuan >= tech.cost ? 'text-sky-300 font-semibold' : 'text-amber-400'}>
                          {tech.cost} Ilmu
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-slate-500">
                          <Lock className="w-3.5 h-3.5" /> {tech.cost} Ilmu
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-snug">{tech.summary}</p>

                  {/* Mobile Inline Archaeology Note when focused */}
                  {isFocused && (
                    <div className="md:hidden mt-3 pt-2.5 border-t border-[#36434D] space-y-2">
                      {tech.weaponPower && (
                        <div className="text-xs text-sky-300 font-mono tabular-nums">
                          Daya Senjata Perburuan: +{tech.weaponPower}
                        </div>
                      )}
                      <div className="flex items-start gap-1.5 text-xs text-slate-300 leading-relaxed">
                        <BookOpen className="w-3.5 h-3.5 text-[#D98A2B] shrink-0 mt-0.5" />
                        <span>{tech.historicalNote}</span>
                      </div>
                      {tech.prerequisites.length > 0 && (
                        <div className="flex flex-wrap gap-2 text-[11px]">
                          <span className="text-slate-400">Prasyarat:</span>
                          {tech.prerequisites.map((preId) => {
                            const met = state.unlockedTechs.includes(preId);
                            return (
                              <span key={preId} className={met ? 'text-emerald-400' : 'text-rose-400'}>
                                {met ? '✓' : '×'} {TECH_MAP[preId]?.name ?? preId}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      {tech.advancesToEra && focusedTrial && !unlocked && (
                        <div className="p-2.5 rounded-lg bg-[#1A1A14] border border-[#D98A2B]/45 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-[#F5B553]">
                            <span>Ujian Zaman ({focusedTrial.completedCount}/{focusedTrial.criteria.length})</span>
                            <span>{focusedTrial.passed ? 'Lulus' : 'Wajib Lulus'}</span>
                          </div>
                          {focusedTrial.criteria.map((c) => (
                            <div key={c.id} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className={c.done ? 'text-emerald-300' : 'text-slate-300'}>
                                {c.done ? '✓' : '○'} {c.label}
                              </span>
                              <span className="font-mono text-slate-400 shrink-0">{c.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Right Archaeology Detail & Research Action */}
          <div className="hidden md:flex md:col-span-5 p-5 flex-col justify-between gap-5 bg-[#171C20]">
            <div className="space-y-4">
              <div>
                <div className="text-xs text-[#F5B553] font-medium">{focusedTech.archaeologyTerm}</div>
                <h3 className="text-lg font-semibold text-slate-100 mt-0.5">{focusedTech.name}</h3>
              </div>

              <div className="p-3.5 rounded-lg bg-[#1E252A] border border-[#2D373E] space-y-2">
                <div className="text-xs font-semibold text-slate-200">Manfaat Permainan</div>
                <p className="text-xs text-slate-300 leading-relaxed">{focusedTech.summary}</p>
                {focusedTech.weaponPower && (
                  <div className="text-xs text-sky-300 font-mono tabular-nums pt-1">
                    Daya Senjata Perburuan: +{focusedTech.weaponPower}
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-lg bg-[#1B2024] border border-[#2A333A] space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <BookOpen className="w-3.5 h-3.5 text-[#D98A2B]" />
                  <span>Catatan Arkeologi Nusantara</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{focusedTech.historicalNote}</p>
              </div>

              {focusedTech.prerequisites.length > 0 && (
                <div className="text-xs space-y-1">
                  <div className="text-slate-400">Prasyarat Teknologi:</div>
                  <div className="flex flex-wrap gap-2">
                    {focusedTech.prerequisites.map((preId) => {
                      const met = state.unlockedTechs.includes(preId);
                      return (
                        <span
                          key={preId}
                          className={`text-xs ${met ? 'text-emerald-400' : 'text-rose-400'}`}
                        >
                          {met ? '✓' : '×'} {TECH_MAP[preId]?.name ?? preId}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {focusedTrial && !isFocusedUnlocked && (
                <div className="p-3.5 rounded-lg bg-[#1A1A14] border border-[#D98A2B]/50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5B553]">
                      <Award className="w-3.5 h-3.5" />
                      <span>Syarat Ujian Zaman</span>
                    </div>
                    <span
                      className={`text-[11px] font-mono ${
                        focusedTrial.passed ? 'text-emerald-300 font-semibold' : 'text-amber-300'
                      }`}
                    >
                      {focusedTrial.completedCount}/{focusedTrial.criteria.length}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {focusedTrial.criteria.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="flex items-center gap-1.5 text-slate-200 min-w-0">
                          {c.done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className="truncate">{c.label}</span>
                        </span>
                        <span className="font-mono text-slate-400 shrink-0">{c.detail}</span>
                      </div>
                    ))}
                  </div>
                  {onOpenHikayat && (
                    <button
                      type="button"
                      onClick={() => onOpenHikayat('UJIAN')}
                      className="text-[11px] font-semibold text-[#F5B553] hover:text-[#FDE68A] underline underline-offset-2 cursor-pointer"
                    >
                      Buka Kitab Hikayat →
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#2B343B]">
              {isFocusedUnlocked ? (
                <div className="w-full py-2.5 text-center text-xs font-semibold text-emerald-400 bg-[#15261F] border border-[#2E9E6B]/40 rounded-md">
                  Teknologi Ini Telah Dikuasai
                </div>
              ) : (
                <div className="space-y-2">
                  {!focusedCheck.ok && focusedCheck.reason && (
                    <div className="text-xs text-rose-400">{focusedCheck.reason}</div>
                  )}
                  <button
                    disabled={!focusedCheck.ok}
                    onClick={() => onResearch(focusedTech.id)}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#262E34] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Teliti Teknologi ({focusedTech.cost} Pengetahuan)</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        )}

        {/* Mobile Sticky Bottom Research Bar (Thumb Zone) */}
        {mode === 'TECH' && (
        <div className="md:hidden px-3.5 pt-2.5 pb-safe bg-[#151A1E] border-t border-[#2E383F] shrink-0 space-y-1.5">
          {isFocusedUnlocked ? (
            <div className="w-full min-h-[44px] flex items-center justify-center text-xs font-semibold text-emerald-400 bg-[#15261F] border border-[#2E9E6B]/40 rounded-md">
              {focusedTech.name} — Telah Dikuasai
            </div>
          ) : (
            <>
              {!focusedCheck.ok && focusedCheck.reason && (
                <div className="text-[11px] text-rose-400 text-center">{focusedCheck.reason}</div>
              )}
              <button
                disabled={!focusedCheck.ok}
                onClick={() => onResearch(focusedTech.id)}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 px-4 text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:bg-[#262E34] disabled:text-slate-500 text-[#121619] rounded-md transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  Teliti {focusedTech.name} ({focusedTech.cost} Ilmu)
                </span>
              </button>
            </>
          )}
        </div>
        )}
      </div>
    </div>
  );
};
