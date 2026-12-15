import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Hammer,
  HeartHandshake,
  ShieldAlert,
  Ship,
} from 'lucide-react';
import { getDayPhase, hasActiveDock } from '../game/engine';
import { GameState } from '../game/types';

export type ActivePanel = 'NONE' | 'BUILD' | 'HUNT' | 'TECH' | 'BARTER' | 'VOYAGE' | 'SURVIVAL';

interface ActionDockProps {
  state: GameState;
  dayProgress: number;
  activePanel: ActivePanel;
  newBuildingCount: number;
  availableTechCount: number;
  availableDoctrineCount: number;
  urgentCaravanCount: number;
  faunaCount: number;
  tutorialHighlight?: 'BUILD' | 'HUNT' | 'TECH' | 'BARTER' | 'END_TURN';
  onSelectPanel: (panel: ActivePanel) => void;
  onEndTurn: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  state,
  dayProgress,
  activePanel,
  newBuildingCount,
  availableTechCount,
  availableDoctrineCount,
  urgentCaravanCount,
  faunaCount,
  tutorialHighlight,
  onSelectPanel,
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
    newBadge?: boolean;
    highlight?: boolean;
  }> = [
    {
      id: 'BUILD',
      label: 'Bangun',
      mobileLabel: 'Bangun',
      icon: <Hammer className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />,
      meta: newBuildingCount > 0 ? (newBuildingCount > 1 ? `NEW ${newBuildingCount}` : 'NEW') : undefined,
      newBadge: newBuildingCount > 0,
      highlight: newBuildingCount > 0,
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
    <footer className="relative z-20 w-full bg-[#181D21]/96 border-t border-[#2E383F] px-2 sm:px-4 pt-2 pb-safe md:py-2.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-3 mobile-landscape-dock overflow-hidden">
      {/* Daily Cycle Control (Per Hari) */}
      <div className="flex items-center justify-between md:justify-end gap-2.5 shrink-0 md:order-2">
        <div className="flex items-center gap-2 text-xs text-slate-300 md:hidden">
          <span className="font-mono tabular-nums font-semibold text-white">Hari ke-{state.turn}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">{dayInfo.label}</span>
        </div>

        <div className="hidden 2xl:flex flex-col w-28 gap-1">
          <div className="flex items-center justify-between text-[10px] text-slate-300">
            <span className="font-mono tabular-nums">Hari {state.turn}</span>
            <span className="text-slate-400">{dayInfo.label}</span>
          </div>
          <div className="h-1.5 w-full bg-[#12171B] rounded-sm overflow-hidden border border-[#2A343B]">
            <div
              className="h-full bg-[#D98A2B] transition-all duration-200"
              style={{ width: `${Math.round(dayProgress * 100)}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onEndTurn}
          className={`flex items-center justify-center gap-1.5 px-3.5 sm:px-4 lg:px-5 min-h-[42px] md:py-2 text-xs sm:text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] active:bg-[#C27820] text-[#121619] rounded-md transition-colors shadow-sm whitespace-nowrap shrink-0 cursor-pointer ${
            tutorialHighlight === 'END_TURN'
              ? 'ring-2 ring-[#FDE68A] ring-offset-2 ring-offset-[#181D21]'
              : ''
          }`}
        >
          <span>Lanjut Hari</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Tabs: 6-Column Thumb Bar on Mobile, Scroll-Safe Flex Row on Desktop */}
      <nav
        aria-label="Menu manajemen desa"
        className="grid grid-cols-6 md:flex md:flex-1 min-w-0 items-center gap-1 sm:gap-1.5 md:overflow-x-auto no-scrollbar md:order-1 mobile-landscape-nav"
      >
        {navItems.map((item) => {
          const isActive = activePanel === item.id;
          const isTutorialTarget = tutorialHighlight === item.id;
          return (
            <button
              type="button"
              key={item.id}
              onClick={() => toggle(item.id)}
              className={`relative flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-1.5 min-h-[48px] md:min-h-0 px-1 md:px-2.5 py-1.5 md:py-2 text-[10px] sm:text-[11px] md:text-xs xl:text-sm font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#2C353C] border-[#D98A2B] text-[#FDE6C4]'
                  : isTutorialTarget
                  ? 'bg-[#2A2419] border-[#F5B553] text-[#FDE6C4] ring-2 ring-[#F5B553]/60'
                  : item.newBadge
                  ? 'bg-[#26221B] border-[#D98A2B]/70 text-[#FDE6C4] hover:bg-[#2F291F]'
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
              {item.meta &&
                (item.newBadge ? (
                  <span className="md:static absolute top-0.5 right-0.5 px-1 py-0.5 text-[8px] md:text-[9px] font-bold tracking-wider uppercase leading-none bg-[#D98A2B] text-[#121619] rounded-sm">
                    <span className="md:hidden">NEW</span>
                    <span className="hidden md:inline">{item.meta}</span>
                  </span>
                ) : (
                  <span
                    className={`md:static absolute top-1 right-1 font-mono tabular-nums text-[9px] md:text-[11px] leading-none ${
                      item.highlight || isTutorialTarget ? 'text-[#F5B553] font-bold' : 'text-slate-400'
                    }`}
                  >
                    <span className="md:hidden">{item.meta}</span>
                    <span className="hidden md:inline">({item.meta})</span>
                  </span>
                ))}
            </button>
          );
        })}
      </nav>
    </footer>
  );
};
