import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <img
      src="/icon-512.png"
      alt="Huntbro"
      className={cn("shrink-0 object-contain", className)}
    />
  );
}
