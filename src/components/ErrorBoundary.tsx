import { Component, type ReactNode, type ErrorInfo } from "react";
import { reportClientError } from "../lib/report";

type Props = { children: ReactNode };
type State = { hasError: boolean };

/**
 * Never let a render error leave a blank screen: catch it, report it to the
 * API (error-tracking layer), and paint an on-brand fallback with a reload.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportClientError("react", error.message, {
      componentStack: (info.componentStack ?? "").slice(0, 500),
    });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[70vh] flex-col items-center justify-center gap-6 bg-paper px-6 text-center">
          <p className="eyebrow text-ink/50">Something interrupted the page</p>
          <h1 className="display text-5xl md:text-7xl">Not today, glitch.</h1>
          <p className="serif-i max-w-md text-xl text-ink/70">
            The page hit an unexpected error. Reload to pick up right where you
            left off.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="border border-ink px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.13em] transition-colors hover:bg-ink hover:text-paper"
          >
            Reload the page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
