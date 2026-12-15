import React from 'react';
import { Award, Download, RotateCcw, Skull } from 'lucide-react';
import { CLAN_MAP, ERA_MAP, TECHNOLOGIES } from '../game/data';
import {
  ARCHAEOLOGY_SITES,
  ARTIFACTS,
  DOCTRINE_MAP,
  formatYear,
  STORY_CHAPTERS,
  VICTORY_META,
} from '../game/engine';
import { downloadPrasastiPng } from '../game/prasastiExport';
import { GameState } from '../game/types';
import { ClanEmblem } from './ClanEmblem';

interface EndScreenProps {
  state: GameState;
  onContinueEndless: () => void;
  onRestart: () => void;
}

export const EndScreen: React.FC<EndScreenProps> = ({
  state,
  onContinueEndless,
  onRestart,
}) => {
  const isVictory = state.phase === 'VICTORY';
  const clan = CLAN_MAP[state.identity.clanId];
  const victoryInfo = state.victoryType ? VICTORY_META[state.victoryType] : VICTORY_META.MONUMEN;
  const adoptedDoctrines = Object.values(state.activeDoctrines ?? [])
    .map((id) => (id ? DOCTRINE_MAP[id]?.name : ''))
    .filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-xl max-h-[92dvh] overflow-y-auto bg-[#1C2226] border border-[#39464F] rounded-xl shadow-2xl p-5 sm:p-7 space-y-5">
        <div className="space-y-2.5">
          <div className="flex items-center gap-3">
            <ClanEmblem clanId={state.identity.clanId} color={state.identity.bannerColor} size={38} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5B553]">
                {isVictory ? (
                  <Award className="w-4 h-4 shrink-0" style={{ color: victoryInfo.accentColor }} />
                ) : (
                  <Skull className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span className="truncate">
                  {state.identity.tribeName} · {clan.name} · Dipimpin {state.identity.leaderName}
                </span>
              </div>
              <h2 className="font-pixel text-lg sm:text-xl text-white mt-0.5">
                {isVictory ? victoryInfo.title : 'Api Unggun Telah Padam'}
              </h2>
              {isVictory && (
                <div className="text-xs font-medium" style={{ color: victoryInfo.accentColor }}>
                  {victoryInfo.subtitle} · {formatYear(state.yearNumeric)}
                </div>
              )}
            </div>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            {isVictory
              ? victoryInfo.epilogue
              : state.gameOverReason ?? 'Kelompok manusia purba tidak mampu bertahan melewati krisis.'}
          </p>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#151A1E] p-4 rounded-lg border border-[#2B343B] font-mono tabular-nums text-xs">
          <div>
            <div className="text-slate-400 font-sans">Era Tercapai</div>
            <div className="text-slate-100 font-semibold mt-0.5">{ERA_MAP[state.era].name}</div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Total Musim</div>
            <div className="text-slate-100 font-semibold mt-0.5">{state.turn} musim</div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Puncak Populasi</div>
            <div className="text-slate-100 font-semibold mt-0.5">{state.stats.peakPopulation} jiwa</div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Teknologi</div>
            <div className="text-sky-300 font-semibold mt-0.5">
              {state.unlockedTechs.length}/{TECHNOLOGIES.length}
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Artefak Museum</div>
            <div className="text-[#F5B553] font-semibold mt-0.5">
              {state.unlockedArtifacts.length}/{ARTIFACTS.length}
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Ekspedisi Cadik</div>
            <div className="text-emerald-400 font-semibold mt-0.5">
              {state.expeditionsCompleted} pelayaran
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Situs Arkeologi</div>
            <div className="text-slate-100 font-semibold mt-0.5">
              {state.discoveredSites.length}/{ARCHAEOLOGY_SITES.length}
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Babak Hikayat</div>
            <div className="text-[#FDE68A] font-semibold mt-0.5">
              {state.story?.completedChapters?.length ?? 0}/{STORY_CHAPTERS.length}
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Barter Selesai</div>
            <div className="text-slate-100 font-semibold mt-0.5">{state.stats.bartersCompleted}</div>
          </div>
        </div>

        {(state.story?.titles?.length ?? 0) > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Gelar Warisan Hikayat
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.story.titles.map((title) => (
                <span
                  key={title}
                  className="text-xs px-2.5 py-1 rounded-md bg-[#231D14] border border-[#F5B553]/50 text-[#FDE68A] font-medium"
                >
                  {title}
                </span>
              ))}
            </div>
          </div>
        )}

        {adoptedDoctrines.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Hukum Adat yang Ditetapkan
            </div>
            <div className="flex flex-wrap gap-1.5">
              {adoptedDoctrines.map((name) => (
                <span
                  key={name}
                  className="text-xs px-2.5 py-1 rounded-md bg-[#242B30] border border-[#D98A2B]/45 text-amber-200"
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={() => downloadPrasastiPng(state)}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#242E36] hover:bg-[#2E3A44] border border-[#D98A2B]/65 text-[#FDE68A] rounded-md transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Unduh Kartu Prasasti (PNG)</span>
        </button>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {isVictory && (
            <button
              onClick={onContinueEndless}
              className="flex-1 px-4 py-2.5 text-sm font-semibold bg-[#2E9E6B] hover:bg-[#35B279] text-[#0B1712] rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              Lanjut Mode Bebas
            </button>
          )}
          <button
            onClick={onRestart}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Main Lagi</span>
          </button>
        </div>
      </div>
    </div>
  );
};
