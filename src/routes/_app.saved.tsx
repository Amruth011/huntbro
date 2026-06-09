import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Bookmark, ExternalLink, Trash2, Bell, Plus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/saved")({
  head: () => ({
    meta: [
      { title: "Saved jobs — Huntbro" },
      { name: "description", content: "Save job links and titles to apply to later, with optional reminders." },
    ],
  }),
  component: SavedJobs,
});

type SavedJob = {
  id: string;
  user_id: string;
  title: string;
  company: string | null;
  url: string | null;
  notes: string | null;
  reminder_at: string | null;
  created_at: string;
};

function normalizeUrl(u: string): string {
  const t = u.trim();
  if (!t) return "";
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

function SavedJobs() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [reminderAt, setReminderAt] = useState("");

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["saved_jobs", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("saved_jobs")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as SavedJob[];
    },
    enabled: !!user,
  });

  const addItem = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      if (!title.trim()) throw new Error("Title or job name is required");
      const { error } = await supabase.from("saved_jobs").insert({
        user_id: user.id,
        title: title.trim(),
        company: company.trim() || null,
        url: url.trim() ? normalizeUrl(url) : null,
        notes: notes.trim() || null,
        reminder_at: reminderAt ? new Date(reminderAt).toISOString() : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saved");
      setTitle(""); setCompany(""); setUrl(""); setNotes(""); setReminderAt("");
      qc.invalidateQueries({ queryKey: ["saved_jobs", user?.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const delItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("saved_jobs").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Removed");
      qc.invalidateQueries({ queryKey: ["saved_jobs", user?.id] });
    },
  });

  const now = Date.now();
  const dueReminders = items.filter(
    (i) => i.reminder_at && new Date(i.reminder_at).getTime() <= now
  );

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div>
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <Bookmark className="h-6 w-6 text-primary" /> Saved jobs
        </h1>
        <p className="text-sm text-muted-foreground">
          Stash job links to apply later, or just a title/company so you remember to look it up.
        </p>
      </div>

      {dueReminders.length > 0 && (
        <div className="rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
          <div className="mb-2 flex items-center gap-2 font-medium">
            <Bell className="h-4 w-4 text-primary" /> Reminders due
          </div>
          <ul className="space-y-1 text-muted-foreground">
            {dueReminders.map((r) => (
              <li key={r.id}>• {r.title}{r.company ? ` @ ${r.company}` : ""}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-4 text-lg font-medium">Add a saved job</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label>Job title / name *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Senior Frontend Engineer" />
          </div>
          <div>
            <Label>Company</Label>
            <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Inc." />
          </div>
          <div className="md:col-span-2">
            <Label>Job URL (optional)</Label>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://company.com/careers/123" />
          </div>
          <div className="md:col-span-2">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Why you want this role…" />
          </div>
          <div>
            <Label>Remind me on</Label>
            <Input type="datetime-local" value={reminderAt} onChange={(e) => setReminderAt(e.target.value)} />
          </div>
        </div>
        <div className="mt-4">
          <Button onClick={() => addItem.mutate()} disabled={addItem.isPending}>
            <Plus className="h-4 w-4" /> Save job
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {!isLoading && items.length === 0 && (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No saved jobs yet. Add one above to keep track.
          </div>
        )}
        {items.map((it) => {
          const due = it.reminder_at && new Date(it.reminder_at).getTime() <= now;
          return (
            <div key={it.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{it.title}</div>
                  {it.company && <div className="text-sm text-muted-foreground">{it.company}</div>}
                  {it.notes && <div className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap">{it.notes}</div>}
                  {it.reminder_at && (
                    <div className={`mt-2 inline-flex items-center gap-1 text-xs ${due ? "text-primary" : "text-muted-foreground"}`}>
                      <Bell className="h-3 w-3" />
                      Reminder: {new Date(it.reminder_at).toLocaleString()}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  {it.url && (
                    <Button asChild variant="outline" size="sm">
                      <a href={it.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" /> Open link
                      </a>
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => delItem.mutate(it.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
