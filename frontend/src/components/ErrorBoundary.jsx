import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error(`[ErrorBoundary:${this.props.scope || "app"}]`, error, info?.componentStack);
    }
  }

  componentDidUpdate(prevProps) {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, error: null });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isPage = this.props.scope === "page";
    const message = this.state.error?.message || "An unexpected rendering error occurred.";

    return (
      <div
        role="alert"
        style={{
          minHeight: isPage ? "55vh" : "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: isPage ? "transparent" : "var(--bg-primary, #f8fafc)",
          color: "var(--text-primary, #0f172a)",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "520px",
            borderRadius: "16px",
            padding: "24px",
            border: "1px solid var(--glass-surface-border, #cbd5e1)",
            background: "var(--card-bg, #ffffff)",
            boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)",
          }}
        >
          <div style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#dc2626" }}>
            {isPage ? "Module Error" : "Application Error"}
          </div>
          <h2 style={{ fontSize: "20px", fontWeight: 700, margin: "8px 0 6px" }}>
            {isPage ? "This page ran into a problem" : "Something went wrong"}
          </h2>
          <p style={{ fontSize: "13px", color: "var(--text-secondary, #475569)", margin: "0 0 16px" }}>
            {isPage
              ? "The rest of the ERP is still working. You can retry this screen or pick another module from the sidebar."
              : "Please reload the application to continue."}
          </p>

          {import.meta.env.DEV && (
            <pre
              style={{
                fontSize: "11px",
                padding: "10px 12px",
                borderRadius: "8px",
                background: "rgba(239, 68, 68, 0.08)",
                color: "#991b1b",
                overflowX: "auto",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                margin: "0 0 16px",
              }}
            >
              {message}
            </pre>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button
              type="button"
              onClick={this.handleRetry}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                border: "none",
                background: "var(--brand-primary, #2563eb)",
                color: "#ffffff",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => { window.location.href = "/dashboard"; }}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                border: "1px solid var(--glass-surface-border, #cbd5e1)",
                background: "transparent",
                color: "var(--text-primary, #0f172a)",
                fontSize: "13px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                border: "1px solid var(--glass-surface-border, #cbd5e1)",
                background: "transparent",
                color: "var(--text-secondary, #475569)",
                fontSize: "13px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Reload Page
            </button>
          </div>
        </div>
      </div>
    );
  }
}