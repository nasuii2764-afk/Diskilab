import React, { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="stack" style={{ padding: 24 }}>
          <div className="card">
            <h2>예기치 않은 오류가 발생했습니다</h2>
            <p className="field-hint">{this.state.error.message}</p>
            <div className="btn-row" style={{ marginTop: 12 }}>
              <button className="btn btn-primary" onClick={() => window.location.reload()}>
                새로고침
              </button>
              <button className="btn btn-ghost" onClick={() => this.setState({ error: null })}>
                계속 시도
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}