import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { SAVE_STORAGE_KEY } from '../store/useGameStore';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: ''
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected application error'
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary] Uncaught error:', error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleHardReset = () => {
    try {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // ignore storage failure
    }
    window.location.reload();
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-canvas p-6 text-ink">
        <div className="w-full max-w-md border border-border-strong bg-surface p-6">
          <div className="text-xs font-semibold text-crimson-ink">
            Case file interrupted
          </div>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            The interface ran into an unexpected error. You can retry the view
            or clear your local case save to start cleanly.
          </p>
          {this.state.errorMessage && (
            <p className="mt-3 border border-border bg-well p-2.5 font-mono text-xs text-ink-muted">
              {this.state.errorMessage}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="cursor-pointer rounded-none border border-ink bg-ink px-4 py-2 text-xs font-semibold text-canvas transition-colors hover:border-tungsten hover:bg-tungsten focus-visible:ring-2 focus-visible:ring-tungsten focus-visible:outline-hidden"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={this.handleHardReset}
              className="cursor-pointer rounded-none border border-crimson bg-crimson px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-ink hover:text-canvas focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-hidden"
            >
              Reset saved progress
            </button>
          </div>
        </div>
      </div>
    );
  }
}
