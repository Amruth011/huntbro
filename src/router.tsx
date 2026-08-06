import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

function PageLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-live="polite">
      <div className="h-7 w-48 rounded-md bg-foreground/10" />
      <div className="h-4 w-72 rounded bg-foreground/5" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-24 rounded-xl bg-foreground/5" />
        <div className="h-24 rounded-xl bg-foreground/5" />
        <div className="h-24 rounded-xl bg-foreground/5" />
      </div>
      <div className="h-64 rounded-xl bg-foreground/5" />
    </div>
  );
}

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Snappy re-navigations: reuse cached data for a minute,
        // keep it around for 5 minutes so back/forward is instant.
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Preload route code + data as soon as the user hovers/focuses a link.
    defaultPreload: "intent",
    defaultPreloadDelay: 0,
    defaultPreloadStaleTime: 30_000,
    // Show feedback almost immediately so taps never feel dead.
    defaultPendingMs: 120,
    defaultPendingMinMs: 200,
    defaultPendingComponent: PageLoading,
  });

  return router;
};
