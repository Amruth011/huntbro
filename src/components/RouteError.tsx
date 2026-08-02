import { useRouter } from "@tanstack/react-router";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RouteError({ error, title }: { error?: unknown; title?: string }) {
  const router = useRouter();
  const message = error instanceof Error ? error.message : undefined;
  return (
    <div role="alert" className="mx-auto max-w-2xl p-6">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center">
        <AlertTriangle className="h-6 w-6 text-destructive" />
        <div>
          <p className="font-medium text-destructive">{title ?? "Something went wrong"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {message || "This page failed to load. Try again in a moment."}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => router.invalidate()}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Try again
        </Button>
      </div>
    </div>
  );
}

export function RouteNotFound({ text }: { text?: string }) {
  return (
    <div className="mx-auto max-w-2xl p-6">
      <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
        {text ?? "We couldn’t find what you were looking for."}
      </div>
    </div>
  );
}
