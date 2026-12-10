import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2, FileText, Upload, Link as LinkIcon, ClipboardPaste, Download, ExternalLink } from "lucide-react";
import { undoableDelete } from "@/lib/undo";
import { EmptyState } from "@/components/EmptyState";
import { AtsMatcher } from "@/components/AtsMatcher";
import { canReadText, extractResumeText } from "@/lib/pdf-text";
import { applicationsForResume, type ResumeApplication } from "@/lib/job-workflow";

export const Route = createFileRoute("/_app/resumes")({
  errorComponent: ({ error }) => <RouteError error={error} title="Resumes failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({ meta: [
      { property: "og:title", content: "Resumes — Huntbro" },
      { property: "og:description", content: "Manage your resume and cover letter versions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },{ title: "Resumes — Huntbro" }, { name: "description", content: "Manage your resume and cover letter versions." }] }),
  component: Resumes,
});

type Doc = {
  id: string;
  name: string;
  notes: string | null;
  kind: string;
  source_type: string;
  file_path: string | null;
  file_name: string | null;
  content_text: string | null;
  link_url: string | null;
  created_at: string;
};

function Resumes() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [kind, setKind] = useState<"resume" | "cover_letter">("resume");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [tab, setTab] = useState<"file" | "paste" | "link">("file");
  const [file, setFile] = useState<File | null>(null);
  const [content, setContent] = useState("");
  const [link, setLink] = useState("");
  const [uploading, setUploading] = useState(false);

  const { data: docs = [] } = useQuery({
    queryKey: ["resumes-full", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("resumes").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Doc[];
    },
    enabled: !!user,
  });

  const reset = () => {
    setName(""); setNotes(""); setFile(null); setContent(""); setLink(""); setTab("file");
  };

  const { data: applications = [], isPending: applicationsPending, isError: applicationsError } = useQuery({
    queryKey: ["resume-applications", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("id,company,role,status,resume_id,resume_version,jd_text").order("applied_date", { ascending: false });
      if (error) throw error;
      return data as ResumeApplication[];
    },
    enabled: !!user,
  });

  const add = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");
      let file_path: string | null = null;
      let file_name: string | null = null;
      let content_text: string | null = null;
      let link_url: string | null = null;

      if (tab === "file") {
        if (!file) throw new Error("Choose a file");
        setUploading(true);
        const ext = file.name.split(".").pop() || "bin";
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("resumes").upload(path, file, {
          contentType: file.type || undefined,
        });
        if (upErr) throw upErr;
        file_path = path;
        file_name = file.name;
        // Read PDF/text resumes on this device so keyword matching works without copy-pasting.
        if (canReadText(file.name, file.type)) {
          try { content_text = await extractResumeText(file, file.name); }
          catch { toast.message("File saved. Its text couldn't be read — paste it in the keyword match box when needed."); }
        }
      } else if (tab === "paste") {
        if (!content.trim()) throw new Error("Paste some content");
        content_text = content;
      } else {
        if (!link.trim()) throw new Error("Enter a link");
        try { new URL(link); } catch { throw new Error("Invalid URL"); }
        link_url = link;
      }

      const { error } = await supabase.from("resumes").insert({
        user_id: user.id,
        name,
        notes: notes || null,
        kind,
        source_type: tab,
        file_path,
        file_name,
        content_text,
        link_url,
      });
      if (error) throw error;
    },
    onSettled: () => setUploading(false),
    onSuccess: () => {
      reset();
      qc.invalidateQueries({ queryKey: ["resumes-full"] });
      qc.invalidateQueries({ queryKey: ["resumes"] });
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeDoc = (doc: Doc) =>
    undoableDelete({
      qc,
      queryKeys: [["resumes-full", user?.id]],
      id: doc.id,
      label: doc.kind === "cover_letter" ? "Cover letter" : "Resume",
      description: doc.name ?? undefined,
      commit: async () => {
        if (doc.file_path) {
          await supabase.storage.from("resumes").remove([doc.file_path]);
        }
        const { error } = await supabase.from("resumes").delete().eq("id", doc.id);
        if (error) throw error;
        qc.invalidateQueries({ queryKey: ["resumes"] });
      },
    });

  const openFile = async (doc: Doc) => {
    if (!doc.file_path) return;
    const { data, error } = await supabase.storage.from("resumes").createSignedUrl(doc.file_path, 60);
    if (error) { toast.error(error.message); return; }
    window.open(data.signedUrl, "_blank");
  };

  const resumes = docs.filter((d) => d.kind === "resume");
  const covers = docs.filter((d) => d.kind === "cover_letter");

  const canSubmit = name.trim() && (
    (tab === "file" && file) ||
    (tab === "paste" && content.trim()) ||
    (tab === "link" && link.trim())
  );

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div>
        <h1 className="text-2xl font-semibold">Resumes & cover letters</h1>
        <p className="text-sm text-muted-foreground">Resumes & cover letters — upload files, paste text, or link to externally hosted versions.</p>
      </div>

      <AtsMatcher resumes={resumes} applications={applications} />

      <form
        className="space-y-4 rounded-xl border border-border bg-card p-5"
        onSubmit={(e) => { e.preventDefault(); if (canSubmit && !uploading) add.mutate(); }}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as "resume" | "cover_letter")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="resume">Resume</SelectItem>
                <SelectItem value="cover_letter">Cover letter</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Version name</Label>
            <Input
              placeholder={kind === "resume" ? "e.g. Frontend v3" : "e.g. Generic SaaS cover"}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
            />
          </div>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="file"><Upload className="mr-2 h-4 w-4" /> Upload file</TabsTrigger>
            <TabsTrigger value="paste"><ClipboardPaste className="mr-2 h-4 w-4" /> Paste text</TabsTrigger>
            <TabsTrigger value="link"><LinkIcon className="mr-2 h-4 w-4" /> Link</TabsTrigger>
          </TabsList>

          <TabsContent value="file" className="pt-3">
            <Input
              type="file"
              accept=".pdf,.doc,.docx,.txt,.md,.rtf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <p className="mt-1 text-xs text-muted-foreground">PDF, DOC, DOCX, TXT, MD, RTF — up to ~20MB. Text in PDF and TXT files is read on your device for keyword matching.</p>
          </TabsContent>

          <TabsContent value="paste" className="pt-3">
            <Textarea
              rows={8}
              placeholder="Paste your resume or cover letter text here…"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={50000}
            />
          </TabsContent>

          <TabsContent value="link" className="pt-3">
            <Input
              type="url"
              placeholder="https://drive.google.com/... or https://yoursite.com/resume.pdf"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              maxLength={2000}
            />
          </TabsContent>
        </Tabs>

        <Textarea placeholder="Notes (optional)" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />

        <div className="flex justify-end">
          <Button type="submit" disabled={!canSubmit || uploading}>
            {uploading ? "Uploading…" : "Save version"}
          </Button>
        </div>
      </form>

      <Section title="Resumes" docs={resumes} applications={applications} applicationsPending={applicationsPending} applicationsError={applicationsError} emptyText="No resume versions yet. Upload a file, paste the text, or drop a link above — you can then attach it to any application." onDelete={removeDoc} onOpen={openFile} />
      <Section title="Cover letters" docs={covers} emptyText="No cover letters yet. Save reusable versions here so you never rewrite one from scratch." onDelete={removeDoc} onOpen={openFile} />
    </div>
  );
}

function Section({ title, docs, emptyText, onDelete, onOpen, applications, applicationsPending, applicationsError }: { title: string; docs: Doc[]; emptyText: string; onDelete: (d: Doc) => void; onOpen: (d: Doc) => void; applications?: ResumeApplication[]; applicationsPending?: boolean; applicationsError?: boolean }) {
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      {docs.length === 0 ? (
        <EmptyState icon={FileText} title={`No ${title.toLowerCase()} yet`} description={emptyText} />
      ) : docs.map((r) => (
        <div key={r.id} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-4">
          <div className="flex min-w-0 gap-3">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{r.name}</span>
                <span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                  {r.source_type === "file" ? "File" : r.source_type === "paste" ? "Text" : "Link"}
                </span>
              </div>
              {r.file_name && <div className="truncate text-xs text-muted-foreground">{r.file_name}</div>}
              {r.link_url && (
                <a href={r.link_url} target="_blank" rel="noreferrer" className="block truncate text-xs text-primary hover:underline">
                  {r.link_url}
                </a>
              )}
              {r.content_text && <div className="line-clamp-2 text-xs text-muted-foreground">{r.content_text}</div>}
              {r.notes && <div className="mt-1 text-sm text-muted-foreground">{r.notes}</div>}
              {applications && <ResumeApplications resume={r} resumes={docs} jobs={applications} pending={!!applicationsPending} error={!!applicationsError} />}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {r.file_path && (
              <Button variant="ghost" size="icon" onClick={() => onOpen(r)} title="Open file">
                <Download className="h-4 w-4" />
              </Button>
            )}
            {r.link_url && (
              <Button variant="ghost" size="icon" asChild title="Open link">
                <a href={r.link_url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a>
              </Button>
            )}
            <Button variant="ghost" size="icon" aria-label={`Delete ${r.name}`} onClick={() => onDelete(r)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ResumeApplications({ resume, resumes, jobs, pending, error }: { resume: Doc; resumes: Doc[]; jobs: ResumeApplication[]; pending: boolean; error: boolean }) {
  if (error) return <p className="mt-2 text-xs text-destructive">Application links couldn't load. Reopen this page to retry.</p>;
  if (pending) return <p role="status" className="mt-2 text-xs text-muted-foreground">Loading application links…</p>;
  const linked = applicationsForResume(resume, resumes, jobs);
  if (!linked.length) return <p className="mt-2 text-xs text-muted-foreground">Not linked to any applications</p>;
  return <details className="mt-2 text-sm">
    <summary className="cursor-pointer text-primary">Used in {linked.length} {linked.length === 1 ? "application" : "applications"}</summary>
    <ul className="mt-2 space-y-2" aria-label={`Applications using ${resume.name}`}>
      {linked.map((job) => <li key={job.id} className="flex flex-wrap items-center gap-2">
        <Link to="/jobs/$id" params={{ id: job.id }} className="break-words text-primary hover:underline">{job.company} · {job.role}</Link>
        <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">{job.status}</span>
      </li>)}
    </ul>
  </details>;
}
