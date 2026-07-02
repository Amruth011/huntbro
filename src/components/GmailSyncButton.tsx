import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Mail, RefreshCw, Check, X, Loader2, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { getGmailStatus, startGmailOAuth, syncGmail, resolveSuggestion, disconnectGmail } from "@/lib/gmail.functions";
import type { EmailSuggestion } from "@/lib/gmail-shared";
import { formatDistanceToNow } from "date-fns";

export function GmailSyncButton() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const statusFn = useServerFn(getGmailStatus);
  const startFn = useServerFn(startGmailOAuth);
  const syncFn = useServerFn(syncGmail);
  const disconnectFn = useServerFn(disconnectGmail);

  const status = useQuery({
    queryKey: ["gmail-status"],
    queryFn: () => statusFn(),
    staleTime: 30_000,
  });

  const pending = useQuery({
    queryKey: ["email-suggestions", "pending"],
    enabled: !!status.data?.connected,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("email_suggestions")
        .select("*")
        .eq("status", "pending")
        .order("received_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as EmailSuggestion[];
    },
  });

  // React to ?gmail=connected|error on mount
  useEffect(() => {
    const url = new URL(window.location.href);
    const g = url.searchParams.get("gmail");
    if (g === "connected") {
      toast.success("Gmail connected");
      qc.invalidateQueries({ queryKey: ["gmail-status"] });
    } else if (g === "error") {
      toast.error("Gmail connection failed: " + (url.searchParams.get("reason") || "unknown"));
    }
    if (g) {
      url.searchParams.delete("gmail");
      url.searchParams.delete("reason");
      window.history.replaceState({}, "", url.toString());
    }
  }, [qc]);

  const connect = useMutation({
    mutationFn: async () => {
      const r = await startFn({ data: { redirectTo: window.location.pathname + "?gmail=connected" } });
      if (!r.ok) {
        if (r.reason === "not_configured") throw new Error("Google OAuth not configured on this project.");
        throw new Error("Failed to start OAuth");
      }
      window.location.href = r.url;
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const sync = useMutation({
    mutationFn: async () => syncFn(),
    onSuccess: (r) => {
      if (!r.ok) {
        if (r.reason === "not_connected") toast.error("Connect Gmail first");
        else if (r.reason === "scope_missing")
          toast.error("Gmail read permission was not granted. Disconnect and reconnect, and keep the 'Read your email' box ticked.", { duration: 8000 });
        else toast.error("Sync failed");
        return;
      }
      toast.success(r.created ? `Found ${r.created} new suggestion${r.created === 1 ? "" : "s"}` : "Inbox up to date");
      qc.invalidateQueries({ queryKey: ["email-suggestions", "pending"] });
      qc.invalidateQueries({ queryKey: ["gmail-status"] });
      if (r.created) setOpen(true);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Auto-sync once per session on mount if connected.
  useEffect(() => {
    if (!status.data?.connected) return;
    if (sessionStorage.getItem("gmail-autosynced") === "1") return;
    sessionStorage.setItem("gmail-autosynced", "1");
    sync.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.data?.connected]);

  const resolve = useMutation({
    mutationFn: async (v: { id: string; action: "accept" | "dismiss" }) => resolveSuggestion({ data: v }),
    onSuccess: (_r, v) => {
      qc.invalidateQueries({ queryKey: ["email-suggestions", "pending"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
      qc.invalidateQueries({ queryKey: ["job_events"] });
      toast.success(v.action === "accept" ? "Applied" : "Dismissed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const disconnect = useMutation({
    mutationFn: async () => disconnectFn(),
    onSuccess: () => {
      toast.success("Gmail disconnected");
      qc.invalidateQueries({ queryKey: ["gmail-status"] });
      qc.invalidateQueries({ queryKey: ["email-suggestions", "pending"] });
    },
  });

  const badgeCount = pending.data?.length ?? 0;

  if (!status.data) {
    return (
      <Button variant="outline" size="sm" disabled>
        <Loader2 className="h-4 w-4 animate-spin" />
      </Button>
    );
  }

  if (!status.data.connected) {
    return (
      <Button variant="outline" size="sm" onClick={() => connect.mutate()} disabled={connect.isPending}>
        {connect.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
        Connect Gmail
      </Button>
    );
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="sm" onClick={() => sync.mutate()} disabled={sync.isPending}>
          {sync.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Sync inbox
        </Button>
        <SheetTrigger asChild>
          <Button variant="outline" size="sm" className="relative">
            <Inbox className="h-4 w-4" />
            Suggestions
            {badgeCount > 0 && (
              <Badge className="ml-1 h-5 min-w-[20px] rounded-full px-1.5 text-[10px]">
                {badgeCount > 99 ? "99+" : badgeCount}
              </Badge>
            )}
          </Button>
        </SheetTrigger>
      </div>

      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Inbox suggestions</SheetTitle>
          <p className="text-xs text-muted-foreground">
            Signed in as {status.data.email}
            {" · "}
            <button className="underline" onClick={() => disconnect.mutate()}>Disconnect</button>
          </p>
        </SheetHeader>

        <div className="mt-4 space-y-3">
          {pending.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!pending.isLoading && !pending.data?.length && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No pending suggestions. Click <b>Sync inbox</b> to check for new emails.
            </p>
          )}
          {pending.data?.map((s) => (
            <SuggestionCard
              key={s.id}
              s={s}
              onAccept={() => resolve.mutate({ id: s.id, action: "accept" })}
              onDismiss={() => resolve.mutate({ id: s.id, action: "dismiss" })}
              busy={resolve.isPending}
            />
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SuggestionCard({
  s, onAccept, onDismiss, busy,
}: { s: EmailSuggestion; onAccept: () => void; onDismiss: () => void; busy: boolean }) {
  const kindColors: Record<string, string> = {
    applied: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
    interview: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    rejection: "bg-red-500/10 text-red-700 dark:text-red-300",
    offer: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    followup_reply: "bg-muted text-muted-foreground",
  };
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${kindColors[s.detected_kind] ?? "bg-muted"}`}>
              {s.detected_kind}
            </span>
            {s.suggested_status && (
              <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] font-medium">
                → {s.suggested_status}
              </span>
            )}
            {!s.job_id && (
              <span className="rounded-full bg-yellow-500/10 px-2 py-0.5 text-[10px] font-medium text-yellow-700 dark:text-yellow-300">
                Unmatched
              </span>
            )}
          </div>
          <p className="mt-1.5 truncate text-sm font-medium">{s.subject || "(no subject)"}</p>
          <p className="truncate text-xs text-muted-foreground">{s.sender}</p>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{s.snippet}</p>
          <p className="mt-1 text-[11px] text-muted-foreground/70">
            {formatDistanceToNow(new Date(s.received_at), { addSuffix: true })}
          </p>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm" onClick={onAccept} disabled={busy || !s.job_id}>
          <Check className="h-3.5 w-3.5" /> Accept
        </Button>
        <Button size="sm" variant="ghost" onClick={onDismiss} disabled={busy}>
          <X className="h-3.5 w-3.5" /> Dismiss
        </Button>
      </div>
      {!s.job_id && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          No matching job found. Add the company as a job first, then re-sync.
        </p>
      )}
    </div>
  );
}
