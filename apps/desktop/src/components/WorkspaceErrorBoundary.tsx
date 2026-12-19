import React from "react";

interface ErrorBoundaryProps {
  resetKey: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class WorkspaceErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || "Unexpected rendering error" };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: "" });
    }
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center p-8">
          <div
            className="max-w-md rounded-xl border p-6"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
            }}
          >
            <h2 className="text-[15px] font-medium" style={{ color: "var(--text-primary)" }}>
              This workspace encountered an error
            </h2>
            <p className="mt-2 text-[12px]" style={{ color: "var(--text-secondary)" }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: "" })}
              className="mt-4 h-8 rounded-md px-3 text-[12px] font-medium"
              style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
            >
              Retry view
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
