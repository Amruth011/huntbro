import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, exportBackup, importBackup } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { toCsv, downloadCsv, dateStamp } from "@/lib/export-csv";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type ExportKind = "applications" | "saved" | "outreach";

async function fetchRows(kind: ExportKind, userId: string): Promise<{ headers: string[]; rows: unknown[][] }> {
  if (kind === "applications") {
    const { data, error } = await supabase
      .from("jobs")
      .select("role,company,location,job_type,work_mode,status,applied_date,source,expected_ctc,expected_ctc_max,offered_ctc,offered_ctc_max,ctc_currency,ctc_period,level,url,notes,created_at")
      .eq("user_id", userId)
      .order("applied_date", { ascending: false });
    if (error) throw error;
    return {
      headers: ["Role", "Company", "Location", "Job type", "Work mode", "Status", "Applied date", "Source", "Expected CTC min", "Expected CTC max", "Offered CTC min", "Offered CTC max", "Currency", "CTC period", "Level", "URL", "Notes", "Created at"],
      rows: (data ?? []).map((j) => [j.role, j.company, j.location, j.job_type, j.work_mode, j.status, j.applied_date, j.source, j.expected_ctc, j.expected_ctc_max, j.offered_ctc, j.offered_ctc_max, j.ctc_currency, j.ctc_period, j.level, j.url, j.notes, j.created_at]),
    };
  }
  if (kind === "saved") {
    const { data, error } = await supabase
      .from("saved_jobs")
      .select("title,company,status,priority,deadline_at,reminder_at,url,notes,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return {
      headers: ["Title", "Company", "Status", "Priority", "Deadline", "Reminder", "URL", "Notes", "Saved at"],
      rows: (data ?? []).map((j) => [j.title, j.company, j.status, j.priority, j.deadline_at, j.reminder_at, j.url, j.notes, j.created_at]),
    };
  }
  const { data, error } = await supabase
    .from("outreach_targets")
    .select("company,contact_name,contact_title,contact_role,email,linkedin_url,website,status,priority,target_role,location,company_type,contacted_at,notes,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return {
    headers: ["Company", "Contact name", "Contact title", "Contact role", "Email", "LinkedIn", "Website", "Status", "Priority", "Target role", "Location", "Company type", "Contacted at", "Notes", "Added at"],
    rows: (data ?? []).map((t) => [t.company, t.contact_name, t.contact_title, t.contact_role, t.email, t.linkedin_url, t.website, t.status, t.priority, t.target_role, t.location, t.company_type, t.contacted_at, t.notes, t.created_at]),
  };
}

const LABELS: Record<ExportKind, string> = {
  applications: "Applications",
  saved: "Saved jobs",
  outreach: "Outreach contacts",
};

function downloadBackup() {
  const blob = new Blob([exportBackup()], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `huntbro-backup-${dateStamp()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast.success("Backup saved — keep it safe to restore on any browser");
}

function restoreBackup() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    if (!window.confirm("Restoring replaces the data on this device with the backup. Continue?")) return;
    try {
      importBackup(await file.text());
      toast.success("Backup restored");
      setTimeout(() => window.location.reload(), 600);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not read that backup");
    }
  };
  input.click();
}

export function ExportMenu() {
  const { user } = useAuth();
  const [busy, setBusy] = useState<ExportKind | null>(null);

  async function run(kind: ExportKind) {
    if (!user) return;
    setBusy(kind);
    try {
      const { headers, rows } = await fetchRows(kind, user.id);
      if (rows.length === 0) {
        toast.info(`No ${LABELS[kind].toLowerCase()} to export yet`);
        return;
      }
      downloadCsv(`huntbro-${kind}-${dateStamp()}.csv`, toCsv(headers, rows));
      toast.success(`Exported ${rows.length} ${LABELS[kind].toLowerCase()} — opens in Excel or Google Sheets`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={busy !== null}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Download as CSV</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {(Object.keys(LABELS) as ExportKind[]).map((kind) => (
          <DropdownMenuItem key={kind} onSelect={() => run(kind)} disabled={busy !== null}>
            {LABELS[kind]}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Full backup</DropdownMenuLabel>
        <DropdownMenuItem onSelect={downloadBackup}>Download backup file</DropdownMenuItem>
        <DropdownMenuItem onSelect={restoreBackup}>Restore from backup…</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
