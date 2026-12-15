import React, { useMemo } from 'react';
import { Cloud, Flame, Layers, ShieldCheck } from 'lucide-react';
import { createNewGame } from '../game/engine';
import { IsometricCanvas } from './IsometricCanvas';

import { FloatingFeedback } from '../game/types';

const NOOP = () => {};
const EMPTY_FEEDBACKS: FloatingFeedback[] = [];

interface LoginScreenProps {
  authReady: boolean;
  authBusy: boolean;
  error: string | null;
  onSignInGoogle: () => Promise<boolean>;
}

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.05l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.03H12z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.97-3.45.97-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64C4.57 19.72 8.01 22 12 22z"
    />
    <path
      fill="#4A90E2"
      d="M6.3 13.75a5.98 5.98 0 0 1 0-3.5V7.61H2.89a10.01 10.01 0 0 0 0 8.78l3.41-2.64z"
    />
    <path
      fill="#FBBC05"
      d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.01 14.74 2 12 2 8.01 2 4.57 4.28 2.89 7.61l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2z"
    />
  </svg>
);

export const LoginScreen: React.FC<LoginScreenProps> = ({
  authReady,
  authBusy,
  error,
  onSignInGoogle,
}) => {
  const backdropWorld = useMemo(() => {
    const world = createNewGame('BERTAHAN');
    return { ...world, tiles: world.tiles.map((t) => ({ ...t, explored: true })) };
  }, []);

  return (
    <div className="relative w-full h-[100dvh] overflow-y-auto flex items-center justify-center p-4 sm:p-6 pb-safe">
      {/* Live Animated Isometric Sundaland Pixel Backdrop */}
      <div className="fixed inset-0 pointer-events-none">
        <IsometricCanvas
          state={backdropWorld}
          selectedTile={null}
          placingBuilding={null}
          feedbacks={EMPTY_FEEDBACKS}
          onSelectTile={NOOP}
          onPlaceBuilding={NOOP}
          onCancelPlace={NOOP}
          interactive={false}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F12]/95 via-[#121619]/80 to-[#0B0F12]/88" />
      </div>

      {/* Focused Login Card */}
      <main className="relative z-10 w-full max-w-md bg-[#181E22]/96 border border-[#2F3A42] rounded-xl p-6 sm:p-8 shadow-2xl space-y-6 my-auto">
        <div className="space-y-2.5 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 text-xs text-[#F5B553] font-medium">
            <Flame className="w-4 h-4 shrink-0" />
            <span>Simulator Peradaban Nusantara · 2D Pixel Isometrik</span>
          </div>
          <h1 className="font-pixel text-2xl sm:text-3xl text-white leading-tight [text-wrap:balance]">
            Nusantara Purba: Kronik Sundaland
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Pimpin suku manusia purba dari Zaman Es Sundaland hingga kejayaan Kedatuan Nusantara pertama.
          </p>
        </div>

        {/* Cloud Account Benefits */}
        <div className="space-y-2.5 border-y border-[#273138] py-4">
          <div className="flex items-start gap-3">
            <Layers className="w-4 h-4 text-[#F5B553] mt-0.5 shrink-0" />
            <div className="text-xs leading-snug">
              <div className="font-semibold text-slate-100">3 Slot Peradaban Permanen</div>
              <p className="text-slate-400 mt-0.5">
                Simpan dan lanjutkan hingga tiga perjalanan sejarah berbeda langsung di akunmu.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Cloud className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
            <div className="text-xs leading-snug">
              <div className="font-semibold text-slate-100">Sinkron Otomatis Lintas Perangkat</div>
              <p className="text-slate-400 mt-0.5">
                Progres tidak hilang saat refresh, pindah browser, atau berganti antara HP dan komputer.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
            <div className="text-xs leading-snug">
              <div className="font-semibold text-slate-100">Arsip Pribadi Tiap Pemain</div>
              <p className="text-slate-400 mt-0.5">
                Setiap akun Google memiliki data suku, kronik, dan penyimpanan cloud sendiri yang terpisah.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="text-xs px-3.5 py-2.5 rounded-lg border bg-[#2C1719]/90 border-rose-500/50 text-rose-200 leading-snug"
          >
            {error}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={!authReady || authBusy}
            onClick={() => void onSignInGoogle()}
            className="w-full min-h-[48px] flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] disabled:opacity-60 text-[#121619] rounded-md transition-colors cursor-pointer shadow-lg"
          >
            <GoogleMark />
            <span>
              {!authReady
                ? 'Menyiapkan Koneksi Akun...'
                : authBusy
                ? 'Membuka Login Google...'
                : 'Masuk dengan Google untuk Bermain'}
            </span>
          </button>

          <p className="text-[11px] text-center text-slate-400 leading-relaxed">
            Masuk dengan akun Google agar seluruh progres permainan tersimpan otomatis di database cloud.
          </p>
        </div>
      </main>
    </div>
  );
};
