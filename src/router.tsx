import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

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
