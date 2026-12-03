import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected display error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Vikas Valley UI ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F5F0] text-[#14221E] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4DFD4] rounded-lg p-7 space-y-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B8862D]">
              Vikas Valley Public School
            </p>
            <h1 className="font-serif text-2xl font-semibold text-[#14332B]">
              We encountered a temporary page error.
            </h1>
            <p className="text-sm text-[#4A5A54] leading-relaxed">
              Please reload the page or return to the school homepage.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 bg-[#14332B] text-white text-xs font-semibold rounded-md"
              >
                Reload Page
              </button>
              <a
                href="/"
                className="px-4 py-2.5 border border-[#E4DFD4] bg-[#F7F5F0] text-[#14332B] text-xs font-semibold rounded-md"
              >
                Return Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
