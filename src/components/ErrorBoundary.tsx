import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Erro inesperado ao carregar o painel.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b0e13] text-[#eef2f6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#131820] border border-[#252f3d] rounded-xl p-6">
            <div className="flex items-center gap-3 text-[#ef4444] mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="font-display text-lg font-semibold text-[#eef2f6]">
                Algo deu errado
              </h1>
            </div>
            <p className="text-sm text-[#9aa7b8] leading-relaxed mb-5 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e58f24] text-[#0b0e13] text-sm font-semibold hover:bg-[#f09e38] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Recarregar oficina
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
