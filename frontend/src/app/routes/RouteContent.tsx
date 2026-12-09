import { Component, Suspense, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useSharedLabels } from "@/i18n/sharedLabels";

function RouteLoading() {
  const { labels: l } = useSharedLabels();
  return (
    <output className="block p-4 text-sm text-text-secondary">
      {l.loadingRoute}
    </output>
  );
}

function RouteLoadError() {
  const { labels: l } = useSharedLabels();
  return (
    <div role="alert" className="space-y-3 p-4">
      <p>{l.pageLoadError}</p>
      <button
        type="button"
        className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white"
        onClick={() => window.location.reload()}
      >
        {l.reloadPage}
      </button>
    </div>
  );
}

class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <RouteLoadError /> : this.props.children;
  }
}

// Keep the surrounding navigation and authentication guards mounted.
// A new pathname resets an error, but query and hash changes do not.
export function RouteContent({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <RouteErrorBoundary key={pathname}>
      <Suspense fallback={<RouteLoading />}>{children}</Suspense>
    </RouteErrorBoundary>
  );
}
