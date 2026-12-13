import React from 'react';
import { AlertTriangle, BookOpen, Sparkles } from 'lucide-react';
import { canAffordEventOption } from '../game/engine';
import { ActiveEvent, GameState } from '../game/types';

interface EventModalProps {
  state: GameState;
  event: ActiveEvent;
  onChoose: (optionId: string) => void;
}

export const EventModal: React.FC<EventModalProps> = ({ state, event, onChoose }) => {
  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-xl max-h-[92dvh] bg-[#1C2226] border border-[#39464F] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#151A1E] border-b border-[#2E383F] space-y-1 shrink-0">
          <div className="flex items-center gap-2 text-xs font-medium text-[#F5B553]">
            {event.severity === 'WARNING' ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : event.severity === 'MILESTONE' ? (
              <Sparkles className="w-4 h-4 text-[#F5B553] shrink-0" />
            ) : (
              <BookOpen className="w-4 h-4 text-sky-300 shrink-0" />
            )}
            <span>{event.archaeologyTag}</span>
          </div>
          <h2 className="font-pixel text-base sm:text-lg text-white leading-snug">{event.title}</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto">
          <p className="text-sm text-slate-200 leading-relaxed">{event.description}</p>

          <div className="space-y-2.5">
            {event.options.map((opt) => {
              const affordability = canAffordEventOption(state, opt);
              return (
                <button
                  key={opt.id}
                  disabled={!affordability.ok}
                  onClick={() => onChoose(opt.id)}
                  className={`w-full text-left p-4 rounded-lg border transition-colors space-y-1 ${
                    affordability.ok
                      ? 'bg-[#232B31] hover:bg-[#2C363E] border-[#344049] hover:border-[#D98A2B] cursor-pointer'
                      : 'bg-[#191F23] border-[#293238] opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{opt.label}</span>
                    {opt.costText && (
                      <span
                        className={`font-mono tabular-nums text-xs shrink-0 ${
                          affordability.ok ? 'text-amber-300' : 'text-rose-400'
                        }`}
                      >
                        {opt.costText}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">{opt.description}</p>
                  <div className="text-xs font-mono tabular-nums text-emerald-300 pt-1">
                    {opt.effectHint}
                  </div>
                  {!affordability.ok && affordability.reason && (
                    <div className="text-[11px] font-medium text-rose-400 pt-1">
                      Tidak mencukupi: {affordability.reason}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
