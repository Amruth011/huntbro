import { toast } from "sonner";

const CELEBRATE_STATUSES = new Set(["Offer", "Joined"]);

export function shouldCelebrate(prev: string | null | undefined, next: string) {
  return CELEBRATE_STATUSES.has(next) && prev !== next;
}

/** Elegant confetti burst + congrats toast. Browser-only; lazy-loads the effect. */
export async function celebrateOffer(company: string | null | undefined, status: string) {
  if (typeof window === "undefined") return;
  const name = company?.trim() || "the company";
  toast.success(
    status === "Joined" ? `🎉 Welcome aboard! You joined ${name}!` : `🎉 Huge congrats! You bagged an offer from ${name}!`,
    { description: "All that hard work paid off. Take a moment to enjoy this.", duration: 7000 },
  );
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  const colors = ["#22c55e", "#facc15", "#3b82f6", "#f472b6", "#ffffff"];
  const base = { particleCount: 70, spread: 70, startVelocity: 45, ticks: 220, scalar: 0.9, colors, zIndex: 9999 };
  confetti({ ...base, angle: 60, origin: { x: 0, y: 0.75 } });
  confetti({ ...base, angle: 120, origin: { x: 1, y: 0.75 } });
  setTimeout(() => confetti({ ...base, particleCount: 50, spread: 100, origin: { x: 0.5, y: 0.4 } }), 250);
}
