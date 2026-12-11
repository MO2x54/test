import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Undo2 } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string | number | null;
  onReturnToLobby?: () => Promise<void> | void;
  returnLabel?: string;
  title?: string;
  description?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isRecovering: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    isRecovering: false,
  };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { hasError: true, isRecovering: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught render error:', error, info);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, isRecovering: false });
    }
  }

  private handleReturnToLobby = async () => {
    if (this.state.isRecovering) return;
    if (this.props.onReturnToLobby) {
      this.setState({ isRecovering: true });
      try {
        await Promise.resolve(this.props.onReturnToLobby());
      } catch (err) {
        console.error('Failed during ErrorBoundary recovery action:', err);
      } finally {
        this.setState({ hasError: false, isRecovering: false });
      }
      return;
    }
    this.setState({ hasError: false, isRecovering: false });
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.title ?? 'حدث خطأ غير متوقع أثناء العرض';
    const description =
      this.props.description ??
      'تم إيقاف هذا الجزء مؤقتاً لحماية الصفحة من التوقف. يمكنك العودة للوبي أو إعادة تحميل الصفحة.';
    const returnLabel = this.props.returnLabel ?? 'العودة للوبي';

    return (
      <div
        dir="rtl"
        role="alert"
        className="w-full max-w-lg mx-auto my-8 sm:my-14 px-4"
      >
        <div className="rounded-3xl bg-[#15171E] border border-rose-500/35 p-6 sm:p-8 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {description}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={this.state.isRecovering}
              onClick={() => void this.handleReturnToLobby()}
              className="min-h-[44px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-60 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Undo2 className="w-4 h-4 shrink-0" />
              <span>
                {this.state.isRecovering ? 'جاري العودة للوبي...' : returnLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-4 rounded-2xl bg-[#0F1117] hover:bg-white/[0.08] border border-white/12 text-slate-200 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>تحديث الصفحة</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
