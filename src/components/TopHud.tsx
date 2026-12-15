import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudRain,
  CloudSnow,
  Flame,
  HeartPulse,
  Home,
  LogOut,
  Moon,
  Music,
  ScrollText,
  Shield,
  Sun,
  Sunrise,
  Sunset,
  Users,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { ERA_MAP, SEASON_LABELS, WEATHER_META } from '../game/data';
import { evaluateEraTrial, formatYear, getDayPhase, getEraChapters } from '../game/engine';
import { DayPhase, GameState, TurnProjection } from '../game/types';
import { ClanEmblem } from './ClanEmblem';

interface TopHudProps {
  state: GameState;
  dayProgress: number;
  projection: TurnProjection;
  muted: boolean;
  ambientMuted: boolean;
  saveFlash: boolean;
  cloudSaving?: boolean;
  activeSlotLabel?: string;
  onToggleMute: () => void;
  onToggleAmbient: () => void;
  onToggleTutorial: () => void;
  onOpenHikayat: (tab?: 'LEMBARAN' | 'UJIAN' | 'DEWAN') => void;
  onSave: () => void;
  onReturnTitle: () => void;
}

function DayPhaseIcon({ phase }: { phase: DayPhase }) {
  if (phase === 'PAGI') return <Sunrise className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
  if (phase === 'SIANG') return <Sun className="w-3.5 h-3.5 text-[#F5B553] shrink-0" />;
  if (phase === 'SORE') return <Sunset className="w-3.5 h-3.5 text-orange-400 shrink-0" />;
  return <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />;
}

function WeatherIcon({ weather, className = 'w-4 h-4' }: { weather: GameState['weather']; className?: string }) {
  if (weather === 'BADAI_ES' || weather === 'KABUT_BEKU') {
    return <CloudSnow className={`${className} text-sky-300 shrink-0`} />;
  }
  if (weather === 'HUJAN_MONSUN' || weather === 'BADAI_PETIR') {
    return <CloudRain className={`${className} text-blue-300 shrink-0`} />;
  }
  if (weather === 'ABU_VULKANIK') {
    return <Wind className={`${className} text-amber-300 shrink-0`} />;
  }
  return <Sun className={`${className} text-[#F5B553] shrink-0`} />;
}

export const TopHud: React.FC<TopHudProps> = ({
  state,
  dayProgress,
  projection,
  muted,
  ambientMuted,
  saveFlash,
  cloudSaving = false,
  activeSlotLabel = 'Slot 1',
  onToggleMute,
  onToggleAmbient,
  onToggleTutorial,
  onOpenHikayat,
  onSave,
  onReturnTitle,
}) => {
  const [detailOpen, setDetailOpen] = useState(false);

  const eraInfo = ERA_MAP[state.era];
  const dayInfo = getDayPhase(dayProgress);
  const eraTrial = evaluateEraTrial(state, state.era);
  const eraChapters = getEraChapters(state.era);
  const eraChaptersDone = eraChapters.filter((c) =>
    state.story?.completedChapters?.includes(c.id)
  ).length;
  const totalFood = state.resources.panganSegar + state.resources.panganAwet;
  const netFood = projection.foodGain - projection.foodConsumption - projection.foodSpoilage;
  const warmthDeficit = projection.warmthProvided < projection.warmthTarget;
  const foodDanger = totalFood < projection.foodConsumption;
  const healthDanger = state.health < 50;
  const woodStall = projection.inactiveWoodBuildings > 0;
  const predatorDanger = projection.predatorThreat > projection.totalDefense;
  const floodWarning = state.floodCountdown !== null && state.floodCountdown > 0 && !state.sundalandFlooded;
  const hasWarning = warmthDeficit || foodDanger || healthDanger || woodStall || predatorDanger || floodWarning;

  return (
    <header className="relative z-30 w-full bg-[#181D21]/96 border-b border-[#2E383F] pt-safe">
      {/* ===== MOBILE & TABLET HUD (< lg): Compact 2-Row Bar (collapses to 1-Row on short landscape) ===== */}
      <div className="lg:hidden px-3 py-1.5 space-y-1.5 mobile-landscape-row">
        {/* Row 1: Identity · Day & Phase · Weather · Detail Drawer Toggle */}
        <div className="flex items-center justify-between gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setDetailOpen((v) => !v)}
            className="flex items-center gap-2.5 flex-1 min-w-0 text-left py-0.5 cursor-pointer"
            aria-expanded={detailOpen}
            aria-label="Buka ringkasan lengkap desa dan cuaca"
          >
            <ClanEmblem
              clanId={state.identity.clanId}
              color={state.identity.bannerColor}
              size={26}
            />
            <div className="flex-1 min-w-0 leading-tight">
              <div className="flex items-center gap-1.5 min-w-0 whitespace-nowrap">
                <span className="font-pixel text-xs sm:text-[13px] text-white truncate">
                  {state.identity.tribeName}
                </span>
                <span aria-hidden="true" className="text-slate-500 text-xs shrink-0">·</span>
                <span className="font-mono tabular-nums text-xs text-slate-200 shrink-0">
                  H-{state.turn}
                </span>
                <DayPhaseIcon phase={dayInfo.phase} />
              </div>
              <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-slate-400 whitespace-nowrap mobile-landscape-hide">
                <span className="text-[#F5B553] shrink-0">{eraInfo.name}</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="inline-flex items-center gap-1 text-slate-300 min-w-0 truncate">
                  <WeatherIcon weather={state.weather} className="w-3 h-3" />
                  <span className="truncate">{WEATHER_META[state.weather].name}</span>
                </span>
              </div>
            </div>
          </button>

          {/* Compact Right Triggers */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => onOpenHikayat('LEMBARAN')}
              title={`Kitab Hikayat · Babak ${eraChaptersDone}/3 · Ujian ${eraTrial.completedCount}/${eraTrial.criteria.length}`}
              className={`flex items-center gap-1 px-2 min-h-[36px] text-[11px] font-semibold rounded-md border whitespace-nowrap cursor-pointer ${
                eraTrial.passed
                  ? 'bg-[#172821] border-emerald-500/60 text-emerald-300'
                  : 'bg-[#231F18] border-[#D98A2B]/60 text-[#F5B553]'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">
                {eraChaptersDone}/3
              </span>
            </button>
            {hasWarning && (
              <button
                onClick={() => setDetailOpen(true)}
                title="Ada status bertahan hidup yang perlu perhatian"
                className="flex items-center gap-1 px-2 min-h-[36px] text-[11px] font-semibold text-rose-300 bg-[#2C181A] border border-rose-800/70 rounded-md whitespace-nowrap cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xs:inline">Waspada</span>
              </button>
            )}
            <button
              onClick={() => setDetailOpen((v) => !v)}
              className={`flex items-center gap-1 px-2.5 min-h-[36px] text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                detailOpen
                  ? 'bg-[#2C363E] border-[#D98A2B] text-[#F5B553]'
                  : 'bg-[#22292E] border-[#344048] text-slate-200'
              }`}
              aria-expanded={detailOpen}
            >
              <span>Detail</span>
              {detailOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Row 2: 5 Core Always-Legible Resource & Labor Numbers */}
        <div className="grid grid-cols-5 gap-1 pt-1 border-t border-[#273138] font-mono tabular-nums text-center">
          <div className="flex flex-col items-center justify-center leading-tight py-0.5">
            <span className="font-sans text-[10px] text-slate-400">Pangan</span>
            <div className="flex items-baseline gap-0.5 text-xs">
              <span className={foodDanger ? 'text-rose-400 font-bold' : 'text-white font-semibold'}>
                {totalFood}
              </span>
              <span className={`text-[10px] ${netFood >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {netFood >= 0 ? `+${netFood}` : netFood}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center leading-tight py-0.5">
            <span className="font-sans text-[10px] text-slate-400">Kayu</span>
            <span className={`text-xs font-semibold ${woodStall ? 'text-rose-400' : 'text-white'}`}>
              {state.resources.kayu}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center leading-tight py-0.5">
            <span className="font-sans text-[10px] text-slate-400">Batu</span>
            <span className="text-xs text-white font-semibold">{state.resources.batu}</span>
          </div>

          <div className="flex flex-col items-center justify-center leading-tight py-0.5">
            <span className="font-sans text-[10px] text-slate-400">Ilmu</span>
            <div className="flex items-baseline gap-0.5 text-xs">
              <span className="text-sky-300 font-semibold">{state.resources.pengetahuan}</span>
              <span className="text-[10px] text-sky-400/90">+{projection.knowledgeGain}</span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center leading-tight py-0.5">
            <span className="font-sans text-[10px] text-slate-400">Tenaga</span>
            <span className={`text-xs font-semibold ${state.laborAvailable === 0 ? 'text-amber-300' : 'text-[#F5B553]'}`}>
              {state.laborAvailable}/{state.laborMax}
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Mobile Detail Panel (Overlay beneath Header) */}
      {detailOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 top-[96px] z-20 bg-black/55"
            onClick={() => setDetailOpen(false)}
          />
          <div className="lg:hidden absolute left-0 right-0 top-full z-30 bg-[#181E22] border-b border-[#344048] shadow-2xl p-3.5 space-y-3 max-h-[75dvh] overflow-y-auto">
            {/* Era, Year & Climate Forecast */}
            <div className="flex items-start justify-between gap-3 bg-[#13181B] border border-[#283239] rounded-lg p-3">
              <div className="space-y-0.5 text-xs">
                <div className="font-semibold text-[#F5B553]">
                  {eraInfo.name} · {formatYear(state.yearNumeric)}
                </div>
                <div className="text-slate-300 flex items-center gap-1.5 flex-wrap">
                  <span>Hari ke-{state.turn}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <DayPhaseIcon phase={dayInfo.phase} />
                    {dayInfo.label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{SEASON_LABELS[state.season]}</span>
                </div>
              </div>
              <div className="text-right text-xs shrink-0">
                <div className="flex items-center justify-end gap-1.5 font-medium text-slate-100">
                  <WeatherIcon weather={state.weather} className="w-3.5 h-3.5" />
                  <span>{WEATHER_META[state.weather].name}</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Berikutnya: {WEATHER_META[state.weatherForecast].name}
                </div>
              </div>
            </div>

            {/* 4 Survival Telemetry Cards */}
            <div className="grid grid-cols-2 gap-2 font-mono tabular-nums text-xs">
              <div className="bg-[#13181B] border border-[#283239] rounded-lg p-2.5 flex items-center justify-between">
                <span className="font-sans text-slate-400 flex items-center gap-1.5">
                  <Home className="w-3.5 h-3.5 text-slate-400" /> Hunian
                </span>
                <span className={state.population > projection.housingCapacity ? 'text-rose-400 font-semibold' : 'text-slate-100 font-semibold'}>
                  {state.population}/{projection.housingCapacity}
                </span>
              </div>

              <div className="bg-[#13181B] border border-[#283239] rounded-lg p-2.5 flex items-center justify-between">
                <span className="font-sans text-slate-400 flex items-center gap-1.5">
                  <Flame className={`w-3.5 h-3.5 ${warmthDeficit ? 'text-rose-400' : 'text-amber-400'}`} /> Hangat
                </span>
                <span className={warmthDeficit ? 'text-rose-400 font-semibold' : 'text-slate-100 font-semibold'}>
                  {state.warmth}%
                </span>
              </div>

              <div className="bg-[#13181B] border border-[#283239] rounded-lg p-2.5 flex items-center justify-between">
                <span className="font-sans text-slate-400 flex items-center gap-1.5">
                  <HeartPulse className={`w-3.5 h-3.5 ${healthDanger ? 'text-rose-400' : 'text-emerald-400'}`} /> Sehat
                </span>
                <span className={healthDanger ? 'text-rose-400 font-semibold' : 'text-slate-100 font-semibold'}>
                  {state.health}%
                </span>
              </div>

              <div className="bg-[#13181B] border border-[#283239] rounded-lg p-2.5 flex items-center justify-between">
                <span className="font-sans text-slate-400 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-sky-400" /> Kohesi
                </span>
                <span className="text-slate-100 font-semibold">{state.cohesion}%</span>
              </div>
            </div>

            {/* Secondary Inventory Strip */}
            <div className="grid grid-cols-4 gap-2 text-center bg-[#13181B] border border-[#283239] rounded-lg p-2.5 font-mono tabular-nums text-xs">
              <div>
                <div className="font-sans text-[10px] text-slate-400">Awet</div>
                <div className="text-slate-100 font-semibold">{state.resources.panganAwet}</div>
              </div>
              <div>
                <div className="font-sans text-[10px] text-slate-400">Logam</div>
                <div className="text-slate-100 font-semibold">{state.resources.bijihLogam}</div>
              </div>
              <div>
                <div className="font-sans text-[10px] text-slate-400">Kulit</div>
                <div className="text-slate-100 font-semibold">{state.resources.kulitKain}</div>
              </div>
              <div>
                <div className="font-sans text-[10px] text-slate-400">Herbal</div>
                <div className="text-slate-100 font-semibold">{state.resources.herbal}</div>
              </div>
            </div>

            {/* Utility Controls (>= 44px touch height) */}
            <div className="grid grid-cols-5 gap-1.5">
              <button
                onClick={() => {
                  onToggleTutorial();
                  setDetailOpen(false);
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                  !state.tutorialDismissed
                    ? 'bg-[#2B333A] border-[#D98A2B] text-[#F5B553]'
                    : 'bg-[#22292E] border-[#344048] text-slate-200'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Panduan</span>
              </button>

              <button
                onClick={() => {
                  onSave();
                  setDetailOpen(false);
                }}
                className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer bg-[#172822] border-emerald-600/60 text-emerald-200"
              >
                <Cloud className={`w-4 h-4 ${cloudSaving ? 'animate-pulse text-amber-300' : 'text-emerald-400'}`} />
                <span>{cloudSaving ? 'Sinkron...' : saveFlash ? 'Tersimpan' : 'Cloud'}</span>
              </button>

              <button
                onClick={onToggleAmbient}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                  ambientMuted || muted
                    ? 'bg-[#1B2024] border-[#2C353C] text-slate-500'
                    : 'bg-[#22292E] border-[#344048] text-amber-200'
                }`}
              >
                <Music className="w-4 h-4" />
                <span>{ambientMuted || muted ? 'Senyap' : 'Musik'}</span>
              </button>

              <button
                onClick={onToggleMute}
                className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-md border bg-[#22292E] border-[#344048] text-slate-200 text-[11px] font-medium transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{muted ? 'Bisu' : 'Suara'}</span>
              </button>

              <button
                onClick={() => {
                  setDetailOpen(false);
                  onReturnTitle();
                }}
                className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-md border bg-[#22292E] border-[#344048] text-slate-200 text-[11px] font-medium transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Menu</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* ===== DESKTOP HUD (>= lg): Two-Tier Telemetry Bar on Laptop/Desktop, Single-Row on Ultrawide (>=1660px) ===== */}
      <div className="hidden lg:flex lg:flex-wrap min-[1660px]:flex-nowrap items-center justify-between">
        {/* Zone 1: Tribe Identity, Era, Day Cycle & Climate */}
        <div className="order-1 flex items-center gap-3 min-w-0 px-4 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClanEmblem
              clanId={state.identity.clanId}
              color={state.identity.bannerColor}
              size={30}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="font-pixel text-sm text-white truncate max-w-[240px]">
                  {state.identity.tribeName}
                </span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-xs font-medium text-[#F5B553] truncate">
                  {eraInfo.name}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 whitespace-nowrap">
                <span className="font-mono tabular-nums text-slate-200">{formatYear(state.yearNumeric)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-200">Hari ke-{state.turn}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-slate-200 font-medium">
                  <DayPhaseIcon phase={dayInfo.phase} />
                  {dayInfo.label}
                </span>
                <span aria-hidden="true" className="hidden xl:inline">·</span>
                <span className="hidden xl:inline">{SEASON_LABELS[state.season]}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pl-3 border-l border-[#2E383F] shrink-0">
            <WeatherIcon weather={state.weather} />
            <div className="text-xs leading-tight">
              <div className="font-medium text-slate-200 whitespace-nowrap">
                {WEATHER_META[state.weather].name}
              </div>
              <div className="text-[11px] text-slate-400 whitespace-nowrap">
                Prakiraan: {WEATHER_META[state.weatherForecast].name}
              </div>
            </div>
          </div>
        </div>

        {/* Zone 2: Core Resources & Survival Telemetry (Dedicated full-width bar < 1660px so nothing ever clips) */}
        <div className="order-3 min-[1660px]:order-2 w-full min-[1660px]:w-auto flex items-center justify-between min-[1660px]:justify-center gap-4 xl:gap-5 px-4 py-1.5 min-[1660px]:px-2 min-[1660px]:py-0 bg-[#13181C] min-[1660px]:bg-transparent border-t border-[#263037] min-[1660px]:border-t-0">
          {/* Primary Resources */}
          <div className="flex items-center gap-5 xl:gap-6">
            {/* Food */}
            <div
              className="flex flex-col shrink-0"
              title={`Pangan Segar: ${state.resources.panganSegar} · Pangan Awet: ${state.resources.panganAwet} · Basi: -${projection.foodSpoilage}`}
            >
              <span className="text-[11px] text-slate-400 whitespace-nowrap">Pangan</span>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums text-sm">
                <span className={foodDanger ? 'text-rose-400 font-bold' : 'text-slate-100 font-semibold'}>
                  {totalFood}
                </span>
                <span className={`text-[11px] ${netFood >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {netFood >= 0 ? `+${netFood}` : netFood}
                </span>
              </div>
            </div>

            {/* Wood */}
            <div className="flex flex-col shrink-0">
              <span className="text-[11px] text-slate-400 whitespace-nowrap">Kayu</span>
              <div className="flex items-baseline gap-1 font-mono tabular-nums text-sm">
                <span className={`font-semibold ${woodStall ? 'text-rose-400' : 'text-slate-100'}`}>
                  {state.resources.kayu}
                </span>
                {projection.woodNet !== 0 && (
                  <span
                    className={`text-[11px] ${
                      woodStall
                        ? 'text-rose-400'
                        : projection.woodNet >= 0
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {projection.woodNet > 0 ? `+${projection.woodNet}` : projection.woodNet}
                  </span>
                )}
              </div>
            </div>

            {/* Stone */}
            <div className="flex flex-col shrink-0">
              <span className="text-[11px] text-slate-400 whitespace-nowrap">Batu</span>
              <div className="flex items-baseline gap-1 font-mono tabular-nums text-sm">
                <span className="text-slate-100 font-semibold">{state.resources.batu}</span>
                {projection.stoneNet > 0 && (
                  <span className="text-[11px] text-emerald-400">+{projection.stoneNet}</span>
                )}
              </div>
            </div>

            {/* Metal/Ore */}
            <div className="flex flex-col shrink-0">
              <span className="text-[11px] text-slate-400 whitespace-nowrap">Logam</span>
              <div className="flex items-baseline gap-1 font-mono tabular-nums text-sm">
                <span className="text-slate-100 font-semibold">{state.resources.bijihLogam}</span>
                {projection.oreNet > 0 && (
                  <span className="text-[11px] text-emerald-400">+{projection.oreNet}</span>
                )}
              </div>
            </div>

            {/* Knowledge */}
            <div className="flex flex-col shrink-0">
              <span className="text-[11px] text-slate-400 whitespace-nowrap">Pengetahuan</span>
              <div className="flex items-baseline gap-1 font-mono tabular-nums text-sm">
                <span className="text-sky-300 font-semibold">{state.resources.pengetahuan}</span>
                <span className="text-[11px] text-sky-400/90">+{projection.knowledgeGain}</span>
              </div>
            </div>
          </div>

          <div className="hidden min-[1660px]:block w-px h-7 bg-[#2E383F] shrink-0" />

          {/* Workforce, Housing & Survival Telemetry */}
          <div className="flex items-center gap-4 xl:gap-5 shrink-0 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5" title="Tenaga warga tersedia / kapasitas harian">
              <Users className="w-3.5 h-3.5 text-[#F5B553] shrink-0" />
              <span className="text-slate-100 font-semibold">
                {state.laborAvailable}/{state.laborMax}
              </span>
              <span className="text-slate-400 font-sans text-[11px]">Tenaga</span>
            </div>

            <div className="flex items-center gap-1.5" title="Populasi / Kapasitas hunian">
              <Home className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className={state.population > projection.housingCapacity ? 'text-rose-400 font-semibold' : 'text-slate-200'}>
                {state.population}/{projection.housingCapacity}
              </span>
              <span className="text-slate-400 font-sans text-[11px] min-[1660px]:hidden">Hunian</span>
            </div>

            <div className="flex items-center gap-1.5" title={`Kehangatan: ${projection.warmthProvided} / kebutuhan ${projection.warmthTarget}`}>
              <Flame className={`w-3.5 h-3.5 shrink-0 ${warmthDeficit ? 'text-rose-400' : 'text-amber-400'}`} />
              <span className={warmthDeficit ? 'text-rose-400 font-semibold' : 'text-slate-200'}>
                {state.warmth}%
              </span>
              <span className="text-slate-400 font-sans text-[11px] min-[1660px]:hidden">Hangat</span>
            </div>

            <div className="flex items-center gap-1.5" title="Kesehatan warga desa">
              <HeartPulse className={`w-3.5 h-3.5 shrink-0 ${healthDanger ? 'text-rose-400' : 'text-emerald-400'}`} />
              <span className={healthDanger ? 'text-rose-400 font-semibold' : 'text-slate-200'}>
                {state.health}%
              </span>
              <span className="text-slate-400 font-sans text-[11px] min-[1660px]:hidden">Sehat</span>
            </div>

            <div className="hidden xl:flex min-[1660px]:hidden items-center gap-1.5" title="Kohesi sosial suku">
              <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="text-slate-200">{state.cohesion}%</span>
              <span className="text-slate-400 font-sans text-[11px]">Kohesi</span>
            </div>
          </div>
        </div>

        {/* Zone 3: Real Functional Controls */}
        <div className="order-2 min-[1660px]:order-3 flex items-center gap-1.5 xl:gap-2 px-4 py-2 shrink-0">
          <button
            onClick={() => onOpenHikayat('LEMBARAN')}
            title={`Buka Kitab Hikayat · Babak ${eraChaptersDone}/3 · Ujian Zaman ${eraTrial.completedCount}/${eraTrial.criteria.length}`}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              eraTrial.passed
                ? 'bg-[#172821] hover:bg-[#1E352B] border-emerald-500/60 text-emerald-200'
                : 'bg-[#252018] hover:bg-[#31291D] border-[#D98A2B]/65 text-[#FDE68A]'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5 text-[#F5B553]" />
            <span>Hikayat</span>
            <span className="font-mono tabular-nums text-[11px] opacity-85">
              {eraChaptersDone}/3 · {eraTrial.completedCount}/{eraTrial.criteria.length}
            </span>
          </button>

          <button
            onClick={onToggleTutorial}
            title="Tampilkan atau sembunyikan Panduan Bermain"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !state.tutorialDismissed
                ? 'bg-[#2B333A] border-[#D98A2B] text-[#F5B553]'
                : 'text-slate-200 bg-[#242B30] hover:bg-[#2F3940] border-[#36424A]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Panduan</span>
          </button>

          <button
            onClick={onSave}
            title={`Simpan progres ke Cloud (${activeSlotLabel})`}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer text-emerald-100 bg-[#172822] hover:bg-[#1E352D] border-emerald-600/60"
          >
            <Cloud className={`w-3.5 h-3.5 ${cloudSaving ? 'animate-pulse text-amber-300' : 'text-emerald-400'}`} />
            <span>
              {cloudSaving ? 'Menyimpan...' : saveFlash ? 'Tersimpan' : `Simpan · ${activeSlotLabel}`}
            </span>
          </button>

          <button
            onClick={onToggleAmbient}
            title={ambientMuted ? 'Aktifkan musik & ambien' : 'Matikan musik & ambien'}
            className={`p-2 border rounded-md transition-colors shrink-0 cursor-pointer ${
              ambientMuted || muted
                ? 'text-slate-500 bg-[#1B2125] border-[#2C363E] hover:text-slate-300'
                : 'text-amber-300 bg-[#242B30] hover:bg-[#2F3940] border-[#36424A]'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onToggleMute}
            title={muted ? 'Aktifkan suara' : 'Bisukan suara'}
            className="p-2 text-slate-300 hover:text-white bg-[#242B30] hover:bg-[#2F3940] border border-[#36424A] rounded-md transition-colors shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={onReturnTitle}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-[#242B30] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Menu
          </button>
        </div>
      </div>
    </header>
  );
};
