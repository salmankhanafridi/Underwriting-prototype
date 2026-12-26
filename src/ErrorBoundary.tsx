import React from 'react';

// Keeps one broken screen from blanking the whole app. "Reset my dashboard" clears only the
// dashboard's own saved settings in this browser, then reloads.
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode; resetKeys?: string[] }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  reset = () => {
    try {
      const prefixes = this.props.resetKeys || [];
      Object.keys(window.localStorage).filter((k) => prefixes.some((p) => k.startsWith(p))).forEach((k) => window.localStorage.removeItem(k));
    } catch { /* storage unavailable */ }
    window.location.reload();
  };
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="p-6 max-w-xl mx-auto text-xs">
        <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-2">
          <h1 className="text-sm font-bold text-[#1E1B18]">This page could not load</h1>
          <p className="text-stone-600">{this.state.error.message}</p>
          <div className="flex gap-2 pt-1">
            <button type="button" className="px-2.5 py-1.5 rounded-lg bg-[#9A3412] text-white font-semibold" onClick={this.reset}>Reset my dashboard and reload</button>
            <button type="button" className="px-2.5 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700" onClick={() => window.location.reload()}>Reload</button>
          </div>
        </div>
      </main>
    );
  }
}
