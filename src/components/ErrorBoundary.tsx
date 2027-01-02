import { logger } from '@/utils/logger';
import { captureError } from '@/services/errorMonitoring';
import React, { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { linkSemTextoDigitado, pilhaSemMensagem } from '@/lib/saidaSegura';
import { 
  AlertTriangle, 
  RefreshCw, 
  Home, 
  Bug,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  ArrowLeft
} from "lucide-react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  /** Etapa 175: identificador da rota que o boundary protege (vai no relatorio). */
  scope?: string;
  /** Item 483: destino do botao "Voltar para <rotulo>" no cartao de rota. */
  rotuloVoltar?: string;
  aoVoltar?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorId: string;
  copied: boolean;
  showDetails: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: "",
      copied: false,
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    const errorId = `ERR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    
    return {
      hasError: true,
      error,
      errorId,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logger.error("Uncaught error in React component", {
      errorId: this.state.errorId,
      errorName: error.name,
      errorMessage: error.message,
      componentStack: errorInfo.componentStack,
      stack: error.stack,
    });

    this.setState({ errorInfo });
    this.props.onError?.(error, errorInfo);

    // Send to error monitoring service
    captureError(error, {
      source: 'react-boundary',
      severity: 'critical',
      componentStack: errorInfo.componentStack ?? undefined,
      metadata: {
        scope: this.props.scope ?? 'app',
        path: typeof window !== 'undefined' ? window.location.pathname : undefined,
      },
    });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = "/";
  };

  handleCopyError = async () => {
    const { error, errorInfo, errorId } = this.state;
    
    const errorReport = `
=== Error Report ===
ID: ${errorId}
Time: ${new Date().toISOString()}
URL: ${linkSemTextoDigitado(window.location.href)}
User Agent: ${navigator.userAgent}

Error: ${/^\w{1,40}$/.test(error?.name ?? '') ? error?.name : 'Error'}

Stack Trace:
${pilhaSemMensagem(error?.stack) || "N/A"}

Component Stack:
${pilhaSemMensagem(errorInfo?.componentStack) || "N/A"}
`.trim();

    try {
      await navigator.clipboard.writeText(errorReport);
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2000);
    } catch (err) {
      logger.error("Failed to copy error:", err);
    }
  };

  toggleDetails = () => {
    this.setState(prev => ({ showDetails: !prev.showDetails }));
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const { error, errorInfo, errorId, copied, showDetails } = this.state;

      // Etapa 175: boundary de rota mostra um cartao no lugar do conteudo, sem
      // derrubar o layout (sidebar/menu continuam utilizaveis).
      if (this.props.scope) {
        return (
          <div className="flex min-h-[60vh] items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl border border-border/50 bg-card/95 p-6 shadow-lg">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-destructive/20 bg-destructive/10">
                  <AlertTriangle aria-hidden="true" className="h-6 w-6 text-destructive" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    Esta tela falhou
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    O restante do sistema continua funcionando
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <span className="rounded-full bg-muted px-3 py-1.5 font-mono text-xs text-muted-foreground">
                  {errorId}
                </span>
                <Button variant="ghost" size="sm" className="h-7 gap-1 px-2" onClick={this.handleCopyError}>
                  {copied ? (
                    <>
                      <Check aria-hidden="true" className="h-3.5 w-3.5 text-green-500" />
                      <span className="text-xs">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                      <span className="text-xs">Copiar erro</span>
                    </>
                  )}
                </Button>
              </div>

              <div className="mt-3 rounded-xl border border-destructive/10 bg-destructive/5 p-3">
                <p className="text-sm font-medium text-destructive">{error?.name || 'Erro'}</p>
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  {error?.message || 'Um erro desconhecido ocorreu'}
                </p>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <Button onClick={this.handleReload} className="flex-1 gap-2">
                  <RefreshCw aria-hidden="true" className="h-4 w-4" />
                  Tentar de novo
                </Button>
                <Button
                  variant="outline"
                  onClick={this.props.aoVoltar ?? this.handleGoHome}
                  className="flex-1 gap-2"
                >
                  {this.props.aoVoltar ? <ArrowLeft aria-hidden="true" className="h-4 w-4" /> : <Home aria-hidden="true" className="h-4 w-4" />}
                  {this.props.rotuloVoltar ?? 'Ir para início'}
                </Button>
              </div>
            </div>
          </div>
        );
      }

      // Use pure CSS animations instead of framer-motion to avoid hook issues at root level
      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
          {/* Background effects */}
          <div className="fixed inset-0 pointer-events-none overflow-hidden">
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-destructive/5 rounded-full blur-3xl" />
            <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
          </div>

          <div 
            className="relative z-10 w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-500"
          >
            <div className="bg-card/95 backdrop-blur-xl border border-border/50 rounded-3xl shadow-2xl overflow-hidden">
              {/* Header with gradient */}
              <div className="bg-gradient-to-r from-destructive/10 via-destructive/5 to-transparent p-6 border-b border-border/50">
                <div className="flex items-center gap-4">
                  <div 
                    className="w-16 h-16 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center animate-in zoom-in duration-300"
                  >
                    <AlertTriangle aria-hidden="true" className="w-8 h-8 text-destructive" />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold text-foreground">
                      Ops! Algo deu errado
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      Ocorreu um erro inesperado na aplicação
                    </p>
                  </div>
                </div>
              </div>

              {/* Content */}
              <div className="p-6 space-y-6">
                {/* Error ID badge */}
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1.5 bg-muted rounded-full text-xs font-mono text-muted-foreground">
                    {errorId}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 gap-1"
                    onClick={this.handleCopyError}
                  >
                    {copied ? (
                      <>
                        <Check aria-hidden="true" className="w-3.5 h-3.5 text-green-500" />
                        <span className="text-xs">Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy aria-hidden="true" className="w-3.5 h-3.5" />
                        <span className="text-xs">Copiar erro</span>
                      </>
                    )}
                  </Button>
                </div>

                {/* Error message */}
                <div className="p-4 bg-destructive/5 border border-destructive/10 rounded-xl">
                  <div className="flex items-start gap-3">
                    <Bug aria-hidden="true" className="w-5 h-5 text-destructive mt-0.5 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-destructive">
                        {error?.name || "Erro"}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1 break-words">
                        {error?.message || "Um erro desconhecido ocorreu"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Expandable details */}
                <div className="border border-border/50 rounded-xl overflow-hidden">
                  <button
                    onClick={this.toggleDetails}
                    className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors"
                  >
                    <span className="text-sm text-muted-foreground">
                      Detalhes técnicos
                    </span>
                    {showDetails ? (
                      <ChevronUp aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
                    )}
                  </button>
                  
                  {showDetails && (
                    <div className="border-t border-border/50 animate-in slide-in-from-top-2 duration-200">
                      <div className="p-3 space-y-3">
                        {error?.stack && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-1">
                              Stack Trace:
                            </p>
                            <pre className="text-xs font-mono bg-muted/50 p-2 rounded-lg overflow-x-auto max-h-32 text-muted-foreground">
                              {error.stack}
                            </pre>
                          </div>
                        )}

                        {errorInfo?.componentStack && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-1">
                              Component Stack:
                            </p>
                            <pre className="text-xs font-mono bg-muted/50 p-2 rounded-lg overflow-x-auto max-h-32 text-muted-foreground">
                              {errorInfo.componentStack}
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    onClick={this.handleReload}
                    className="flex-1 gap-2"
                  >
                    <RefreshCw aria-hidden="true" className="w-4 h-4" />
                    Recarregar página
                  </Button>
                  <Button
                    variant="outline"
                    onClick={this.handleGoHome}
                    className="flex-1 gap-2"
                  >
                    <Home aria-hidden="true" className="w-4 h-4" />
                    Ir para início
                  </Button>
                </div>

                {/* Help text */}
                <div className="flex items-start gap-2 p-3 bg-muted/30 rounded-xl">
                  <MessageSquare aria-hidden="true" className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-muted-foreground">
                    Se o problema persistir, copie o erro acima e entre em contato 
                    com o suporte técnico incluindo o código <strong>{errorId}</strong>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Hook para usar com componentes funcionais
export function useErrorHandler() {
  const [error, setError] = React.useState<Error | null>(null);

  React.useEffect(() => {
    if (error) {
      throw error;
    }
  }, [error]);

  const handleError = React.useCallback((err: Error) => {
    setError(err);
  }, []);

  const resetError = React.useCallback(() => {
    setError(null);
  }, []);

  return { handleError, resetError };
}

// HOC para adicionar error boundary a componentes
export function withErrorBoundary<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  fallback?: ReactNode
) {
  return function WithErrorBoundaryWrapper(props: P) {
    return (
      <ErrorBoundary fallback={fallback}>
        <WrappedComponent {...props} />
      </ErrorBoundary>
    );
  };
}

export default ErrorBoundary;
