import React, { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends (React.Component as any) {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error.message, errorInfo.componentStack);
  }

  public render() {
    const { hasError, error } = this.state;
    if (hasError) {
      const errorMessage = error?.message || 'Something unexpected happened. Please refresh the page.';

      return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-white p-4 text-center">
          <h1 className="text-4xl font-bold mb-4">Oops!</h1>
          <p className="text-gray-600 mb-8 max-w-md">{errorMessage}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-black text-white font-bold hover:bg-gray-800 transition-colors"
          >
            Refresh Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
