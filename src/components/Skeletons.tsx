import { Skeleton } from "@/components/ui/skeleton";
import { Logo } from "@/components/Logo";

/** Full-page shell skeleton used while auth resolves. */
export function AppShellSkeleton() {
  return (
    <div className="min-h-screen app-aurora">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-border/60 glass-strong md:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-border/60 px-5">
          <Logo className="h-[32px] w-[32px] rounded-lg opacity-70" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="flex-1 space-y-2 p-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      </aside>
      {/* Main */}
      <main className="md:pl-64">
        <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72" />
          <div className="grid gap-3 sm:grid-cols-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </main>
    </div>
  );
}

export function TodayStripSkeleton() {
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-2 h-3 w-64" />
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-lg border bg-background p-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-8 w-8 rounded-md" />
              <Skeleton className="h-6 w-8" />
            </div>
            <Skeleton className="mt-3 h-4 w-24" />
            <Skeleton className="mt-2 h-3 w-32" />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Skeleton rows for the opportunities table. */
export function TableRowsSkeleton({ rows = 5, cols = 9 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="border-t">
          {Array.from({ length: cols }).map((_, c) => (
            <td key={c} className="px-3 py-3">
              <Skeleton className="h-4 w-full max-w-[140px]" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/** Skeleton card list — for saved, outreach, templates, cold, etc. */
export function CardListSkeleton({ count = 4, columns = 1 }: { count?: number; columns?: 1 | 2 }) {
  const grid = columns === 2 ? "grid gap-3 md:grid-cols-2" : "space-y-3";
  return (
    <div className={grid}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-6 w-16" />
          </div>
          <Skeleton className="mt-3 h-3 w-64" />
          <Skeleton className="mt-2 h-3 w-52" />
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Skeleton for a job detail / form page. */
export function JobDetailSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-48" />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-40 w-full" />
    </div>
  );
}
