import { statusVar, type Status } from "@/lib/jobs-shared";

export function StatusBadge({ status }: { status: string }) {
  const color = statusVar[status as Status] ?? "var(--status-applied)";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ backgroundColor: `color-mix(in oklab, ${color} 18%, transparent)`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {status}
    </span>
  );
}
