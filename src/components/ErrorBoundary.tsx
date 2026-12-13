import React from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import { clearSavedGame } from '../game/engine';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi kesalahan tak terduga saat memuat tampilan game.',
    };
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = () => {
    clearSavedGame();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full bg-[#121619] text-[#E6ECEF] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#181E22] border border-[#2F3A42] rounded-xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="font-pixel text-base text-white">Pemulihan Permainan</h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Permainan mengalami gangguan sementara. Kamu dapat memuat ulang halaman atau mereset data simpan lokal jika file tersimpan sebelumnya rusak.
            </p>
            {this.state.errorMessage && (
              <div className="text-[11px] font-mono text-slate-400 bg-[#12171A] border border-[#263038] rounded-md p-2.5 break-words">
                {this.state.errorMessage}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                onClick={this.handleReload}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded-md transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Muat Ulang Game</span>
              </button>
              <button
                onClick={this.handleResetAndReload}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#2B1B1D] hover:bg-[#3A2225] border border-rose-900/60 text-rose-200 rounded-md transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Reset Save Lokal</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
