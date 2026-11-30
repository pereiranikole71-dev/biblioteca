import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'Ocorreu um erro inesperado na aplicação.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.includes('Missing or insufficient permissions')) {
          readable = 'Você não possui permissão para realizar esta operação no banco de dados.';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      if (error?.message) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-teal-50/40 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-teal-200 p-8 space-y-4">
            <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
              Acervo digital: Rejane de Souza
            </p>
            <h1 className="font-serif text-2xl font-semibold text-slate-950">
              Algo interrompeu esta tela
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '#/';
              }}
              className="px-5 py-2.5 bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 transition-colors"
            >
              Voltar ao início
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
