import React from 'react';
import { RotateCcw, AlertTriangle } from 'lucide-react';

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
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'حدث خطأ غير متوقع أثناء معالجة الفيديو.';
    return {
      hasError: true,
      errorMessage: message,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    try {
      console.error('[Edit.Adel ErrorBoundary]', error, info.componentStack);
    } catch {
      // Ignore logging errors.
    }
  }

  private handleRecover = (): void => {
    try {
      window.dispatchEvent(new CustomEvent('editadel:recover'));
    } catch {
      // Ignore event dispatch failures.
    }
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleReload = (): void => {
    try {
      window.location.reload();
    } catch {
      this.handleRecover();
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen w-full bg-[#090A0F] text-[#F5F5F7] flex items-center justify-center p-5"
      >
        <div className="w-full max-w-md rounded-2xl border border-[#E2C275]/30 bg-[#13151D] p-6 shadow-2xl shadow-black/60 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E2C275]/15 border border-[#E2C275]/35 flex items-center justify-center text-[#E2C275]">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[#F5F5F7]">
              تم إيقاف الجلسة مؤقتاً لحماية مشروعك
            </h1>
            <p className="text-xs leading-relaxed text-[#A1A5B5]">
              حدث ضغط في الذاكرة أو خطأ مفاجئ أثناء المعالجة. بياناتك محفوظة بأمان، ويمكنك استعادة الجلسة والمتابعة مباشرة دون فقدان خطواتك.
            </p>
          </div>

          {this.state.errorMessage ? (
            <div className="rounded-xl bg-[#090A0F]/80 border border-white/10 px-3 py-2 text-[11px] text-[#8E93A6] truncate" dir="ltr">
              {this.state.errorMessage}
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleRecover}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#E2C275] hover:bg-[#ebd08c] text-[#090A0F] font-bold text-sm px-4 py-2.5 transition-colors active:scale-[0.98] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              استعادة الجلسة والمتابعة
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center rounded-xl border border-[#E2C275]/35 bg-[#15171F] hover:bg-[#1E212B] text-[#E2C275] font-semibold text-xs px-4 py-2.5 transition-colors active:scale-[0.98] cursor-pointer"
            >
              إعادة التحميل
            </button>
          </div>
        </div>
      </div>
    );
  }
}
