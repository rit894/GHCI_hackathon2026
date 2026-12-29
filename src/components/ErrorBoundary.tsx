import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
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
    // Keep error details generic in the student UI to avoid leaking internal paths.
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const isTa =
      typeof document !== 'undefined' && document.documentElement.lang === 'ta';
    return (
      <main className="main-content">
        <section className="panel-card" role="alert">
          <h1 className="page-heading">
            {isTa ? 'எதிர்பாராத பிழை ஏற்பட்டது' : 'Something went wrong'}
          </h1>
          <p className="explanation-text">
            {isTa
              ? 'உங்கள் சேமித்த முன்னேற்றம் பாதுகாப்பாக உள்ளது. பக்கத்தை மீண்டும் ஏற்றித் தொடரவும்.'
              : 'Your saved progress is safe. Reload the page to continue learning.'}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            {isTa ? 'பக்கத்தை மீண்டும் ஏற்று' : 'Reload page'}
          </button>
        </section>
      </main>
    );
  }
}
