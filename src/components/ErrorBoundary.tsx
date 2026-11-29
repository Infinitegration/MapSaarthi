import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Something went wrong.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) {
        readable = `${parsed.error} (${parsed.operationType || 'read'} on ${parsed.path || 'database'})`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('MapSaarthi ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-[#F6F1E7] text-[#1C2541] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 space-y-4">
            <h1 className="font-display text-2xl font-semibold">
              Something interrupted your session
            </h1>
            <p className="text-sm text-[#46506B] leading-relaxed break-words">
              {this.state.message}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                aria-label="Try again"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#A84906] text-white font-semibold text-sm hover:bg-[#873A04] transition-colors cursor-pointer"
              >
                Try again
              </button>
              <button
                type="button"
                aria-label="Reload MapSaarthi"
                onClick={() => window.location.reload()}
                className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-[#1C2541] font-semibold text-sm hover:bg-[#EFE8DA] transition-colors cursor-pointer"
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
