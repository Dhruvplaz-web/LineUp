import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';

interface Props {
  fallbackTitle?: string;
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Fault isolated to this widget so the rest of the page stays usable
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-lg border border-border bg-surface-elevated flex items-center gap-3 text-text-muted">
          <AlertCircle className="w-5 h-5 shrink-0 text-accent" aria-hidden="true" />
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-semibold text-text-primary">
              {this.props.fallbackTitle ?? 'This section failed to load'}
            </p>
            <p className="text-xs">The ranked list still works. Refresh the page to try again.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
