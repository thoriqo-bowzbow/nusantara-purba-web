import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  FastForward,
  Hammer,
  HeartHandshake,
  Pause,
  Play,
  ShieldAlert,
  Ship,
} from 'lucide-react';
import { getDayPhase, hasActiveDock } from '../game/engine';
import { GameState, TimeMode } from '../game/types';

export type ActivePanel = 'NONE' | 'BUILD' | 'HUNT' | 'TECH' | 'BARTER' | 'VOYAGE' | 'SURVIVAL';

interface ActionDockProps {
  state: GameState;
  dayProgress: number;
  timeSpeed: 0 | 1 | 2;
  autoPaused: boolean;
  activePanel: ActivePanel;
  availableTechCount: number;
  availableDoctrineCount: number;
  urgentCaravanCount: number;
  faunaCount: number;
  tutorialHighlight?: 'BUILD' | 'HUNT' | 'TECH' | 'BARTER' | 'END_TURN';
  onSelectPanel: (panel: ActivePanel) => void;
  onChangeTimeMode: (mode: TimeMode) => void;
  onChangeTimeSpeed: (speed: 0 | 1 | 2) => void;
  onEndTurn: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  state,
  dayProgress,
  timeSpeed,
  autoPaused,
  activePanel,
  availableTechCount,
  availableDoctrineCount,
  urgentCaravanCount,
  faunaCount,
  tutorialHighlight,
  onSelectPanel,
  onChangeTimeMode,
  onChangeTimeSpeed,
  onEndTurn,
}) => {
  const toggle = (panel: ActivePanel) => {
    onSelectPanel(activePanel === panel ? 'NONE' : panel);
  };

  const dayInfo = getDayPhase(dayProgress);
  const techBadgeCount = availableTechCount + availableDoctrineCount;
  const voyageReady = state.sundalandFlooded && hasActiveDock(state);

  const navItems: Array<{
    id: ActivePanel;
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
    meta?: string;
    highlight?: boolean;
  }> = [
    {
      id: 'BUILD',
      label: 'Bangun',
      mobileLabel: 'Bangun',
      icon: <Hammer className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
    },
    {
      id: 'HUNT',
      label: 'Perburuan',
      mobileLabel: 'Buruan',
      icon: <Compass className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
      meta: faunaCount > 0 ? `${faunaCount}` : undefined,
    },
    {
      id: 'TECH',
      label: 'Ilmu & Adat',
      mobileLabel: 'Ilmu',
      icon: <BookOpen className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
      meta: techBadgeCount > 0 ? `${techBadgeCount}` : undefined,
      highlight: techBadgeCount > 0,
    },
    {
      id: 'BARTER',
      label: 'Barter Suku',
      mobileLabel: 'Barter',
      icon: <HeartHandshake className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
      meta: urgentCaravanCount > 0 ? `${urgentCaravanCount}!` : undefined,
      highlight: urgentCaravanCount > 0,
    },
    {
      id: 'VOYAGE',
      label: 'Pelayaran',
      mobileLabel: 'Layar',
      icon: <Ship className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
      meta:
        state.activeExpeditions.length > 0
          ? `${state.activeExpeditions.length}`
          : state.unlockedArtifacts.length > 0
          ? `${state.unlockedArtifacts.length}`
          : undefined,
      highlight: voyageReady && state.activeExpeditions.length === 0,
    },
    {
      id: 'SURVIVAL',
      label: 'Desa & Kronik',
      mobileLabel: 'Desa',
      icon: <ShieldAlert className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
      meta: state.injuredCount > 0 ? `${state.injuredCount}` : undefined,
      highlight: state.injuredCount > 0,
    },
  ];

  return (
    <footer className="relative z-20 w-full bg-[#181D21]/96 border-t border-[#2E383F] px-2 sm:px-4 pt-2 pb-safe md:py-2.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-3 mobile-landscape-dock">
      {/* Real-Time Progress Hairline on Mobile */}
      {state.timeMode === 'REAL_TIME' && (
        <div className="md:hidden absolute top-0 left-0 right-0 h-0.5 bg-[#12171B] overflow-hidden">
          <div
            className="h-full bg-[#D98A2B] transition-all duration-150"
            style={{ width: `${Math.round(dayProgress * 100)}%` }}
          />
        </div>
      )}

      {/* Time Mode + Day Controls */}
      <div className="flex items-center justify-between md:justify-end gap-2 shrink-0 md:order-2">
        <div
          className="flex items-center p-0.5 bg-[#12171B] border border-[#2C363E] rounded-md shrink-0"
          role="group"
          aria-label="Mode aliran waktu"
        >
          <button
            onClick={() => onChangeTimeMode('TURN_BASED')}
            className={`px-2.5 min-h-[36px] md:min-h-0 md:py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              state.timeMode === 'TURN_BASED'
                ? 'bg-[#2B353D] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Per Musim
          </button>
          <button
            onClick={() => onChangeTimeMode('REAL_TIME')}
            className={`px-2.5 min-h-[36px] md:min-h-0 md:py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              state.timeMode === 'REAL_TIME'
                ? 'bg-[#2B353D] text-[#F5B553]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Real-Time
          </button>
        </div>

        {state.timeMode === 'TURN_BASED' ? (
          <button
            onClick={onEndTurn}
            className={`flex items-center justify-center gap-1.5 px-4 sm:px-5 min-h-[40px] md:py-2.5 text-xs sm:text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] active:bg-[#C27820] text-[#121619] rounded-md transition-colors shadow-sm whitespace-nowrap shrink-0 cursor-pointer ${
              tutorialHighlight === 'END_TURN'
                ? 'ring-2 ring-[#FDE68A] ring-offset-2 ring-offset-[#181D21]'
                : ''
            }`}
          >
            <span>Lanjut Musim</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="hidden xl:flex flex-col w-24 gap-1">
              <div className="flex items-center justify-between text-[10px] text-slate-300">
                <span>{dayInfo.label}</span>
                <span className="font-mono tabular-nums text-slate-400">
                  {timeSpeed === 0 || autoPaused ? 'Jeda' : `${timeSpeed}×`}
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#12171B] rounded-sm overflow-hidden border border-[#2A343B]">
                <div
                  className="h-full bg-[#D98A2B] transition-all duration-150"
                  style={{ width: `${Math.round(dayProgress * 100)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-0.5 bg-[#14191D] border border-[#2C363E] rounded-md p-0.5">
              <button
                onClick={() => onChangeTimeSpeed(timeSpeed === 0 ? 1 : 0)}
                title={timeSpeed === 0 ? 'Lanjutkan waktu' : 'Jeda waktu'}
                className={`min-w-[36px] min-h-[36px] md:min-w-0 md:min-h-0 md:p-1.5 flex items-center justify-center rounded transition-colors cursor-pointer ${
                  timeSpeed === 0
                    ? 'bg-[#D98A2B] text-[#121619]'
                    : 'text-slate-300 hover:bg-[#263038] hover:text-white'
                }`}
              >
                {timeSpeed === 0 ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => onChangeTimeSpeed(1)}
                title="Kecepatan normal (1×)"
                className={`min-w-[34px] min-h-[36px] md:min-w-0 md:min-h-0 md:px-2 md:py-1 text-xs font-mono font-semibold rounded transition-colors cursor-pointer ${
                  timeSpeed === 1
                    ? 'bg-[#2C3740] text-[#F5B553]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                1×
              </button>
              <button
                onClick={() => onChangeTimeSpeed(2)}
                title="Kecepatan cepat (2×)"
                className={`min-w-[34px] min-h-[36px] md:min-w-0 md:min-h-0 md:px-2 md:py-1 text-xs font-mono font-semibold rounded transition-colors cursor-pointer ${
                  timeSpeed === 2
                    ? 'bg-[#2C3740] text-[#F5B553]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                2×
              </button>
            </div>

            <button
              onClick={onEndTurn}
              title="Langsung lompat ke musim berikutnya"
              className={`flex items-center justify-center gap-1.5 px-3 min-h-[40px] md:py-2 text-xs font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tutorialHighlight === 'END_TURN'
                  ? 'ring-2 ring-[#FDE68A] ring-offset-2 ring-offset-[#181D21]'
                  : ''
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Lanjut</span>
            </button>
          </div>
        )}
      </div>

      {/* Navigation Tabs: 6-Column Thumb Bar on Mobile, Horizontal Row on Desktop */}
      <nav
        aria-label="Menu manajemen desa"
        className="grid grid-cols-6 md:flex items-center gap-1 sm:gap-1.5 md:overflow-x-auto no-scrollbar md:order-1 mobile-landscape-nav"
      >
        {navItems.map((item) => {
          const isActive = activePanel === item.id;
          const isTutorialTarget = tutorialHighlight === item.id;
          return (
            <button
              key={item.id}
              onClick={() => toggle(item.id)}
              className={`relative flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-1.5 min-h-[48px] md:min-h-0 px-1 md:px-2.5 py-1.5 md:py-2 text-[10px] sm:text-[11px] md:text-xs xl:text-sm font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#2C353C] border-[#D98A2B] text-[#FDE6C4]'
                  : isTutorialTarget
                  ? 'bg-[#2A2419] border-[#F5B553] text-[#FDE6C4] ring-2 ring-[#F5B553]/60'
                  : 'bg-[#20262B] border-[#2E383F] text-slate-200 hover:bg-[#283037] hover:text-white'
              }`}
            >
              <span
                className={
                  isActive || isTutorialTarget || item.highlight
                    ? 'text-[#F5B553]'
                    : 'text-slate-400'
                }
              >
                {item.icon}
              </span>
              <span className="md:hidden leading-none tracking-tight">{item.mobileLabel}</span>
              <span className="hidden md:inline">{item.label}</span>
              {item.meta && (
                <span
                  className={`md:static absolute top-1 right-1 font-mono tabular-nums text-[9px] md:text-[11px] leading-none ${
                    item.highlight || isTutorialTarget ? 'text-[#F5B553] font-bold' : 'text-slate-400'
                  }`}
                >
                  <span className="md:hidden">{item.meta}</span>
                  <span className="hidden md:inline">({item.meta})</span>
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </footer>
  );
};
