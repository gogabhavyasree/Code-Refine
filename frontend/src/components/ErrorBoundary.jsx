import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('CodeRefine runtime error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#EAF5EF] p-6 text-[#173C30]">
          <div className="w-full max-w-md rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] p-6 shadow-sm space-y-3">
            <h1 className="text-base font-semibold text-[#173C30]">
              Unable to Render Application
            </h1>
            <p className="text-xs leading-relaxed text-[#668276]">
              {this.state.error?.message || 'An unexpected runtime error occurred.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="cursor-pointer rounded-lg bg-[#087A55] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#065E43]"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
