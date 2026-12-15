import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
              Permainan mengalami gangguan sementara. Progres peradabanmu tetap aman di Cloud — silakan muat ulang halaman untuk melanjutkan.
            </p>
            {this.state.errorMessage && (
              <div className="select-text text-[11px] font-mono text-slate-400 bg-[#12171A] border border-[#263038] rounded-md p-2.5 break-words">
                {this.state.errorMessage}
              </div>
            )}
            <div className="pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded-md transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Muat Ulang Game</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
