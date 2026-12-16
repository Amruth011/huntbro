import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Linkedin, Mail, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { contactsForJob, contactStanding, type CompanyContact, type ContactRow } from "@/lib/company-contacts";

/** Saved outreach contacts for one application. Shares the outreach cache prefix so new contacts appear at once. */
export function useCompanyContacts(job: { id: string; company: string } | null | undefined) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["outreach_targets", user?.id, "contacts"],
    enabled: !!user && !!job,
    queryFn: async () => {
      const { data, error } = await supabase.from("outreach_targets").select("*").eq("user_id", user!.id);
      if (error) throw error;
      return (data ?? []) as ContactRow[];
    },
  });
  return { ...query, contacts: job && query.data ? contactsForJob(job, query.data) : [] };
}

export function ContactList({ contacts, actions = true }: { contacts: CompanyContact[]; actions?: boolean }) {
  return (
    <ul className="divide-y">
      {contacts.map((c) => (
        <li key={c.id} className="grid grid-cols-1 gap-2 py-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0">
            <p className="break-words text-sm font-medium">{c.name}{c.title && <span className="font-normal text-muted-foreground"> · {c.title}</span>}</p>
            <p className="break-words text-xs text-muted-foreground">{contactStanding(c)}{c.email && !actions ? ` · ${c.email}` : ""}</p>
          </div>
          {actions && (c.email || c.linkedin) && (
            <div className="flex flex-wrap gap-2">
              {c.email && <Button size="sm" variant="outline" asChild><a href={`mailto:${c.email}`} aria-label={`Email ${c.name}`}><Mail className="mr-1 h-3.5 w-3.5" />Email</a></Button>}
              {c.linkedin && <Button size="sm" variant="outline" asChild><a href={c.linkedin} target="_blank" rel="noreferrer" aria-label={`LinkedIn profile of ${c.name}`}><Linkedin className="mr-1 h-3.5 w-3.5" />LinkedIn</a></Button>}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Application page section: who you already know at this company. Hidden when there is nobody saved. */
export function CompanyContacts({ job }: { job: { id: string; company: string } }) {
  const { contacts, isPending, isError, refetch } = useCompanyContacts(job);
  if (isPending) return <p role="status" className="text-sm text-muted-foreground">Loading your saved contacts…</p>;
  if (isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-4 text-sm">
        <p className="min-w-0 flex-1">Couldn't load your saved contacts for {job.company}.</p>
        <Button size="sm" variant="outline" onClick={() => { void refetch(); }}>Try again</Button>
      </div>
    );
  }
  if (contacts.length === 0) return null;
  return (
    <section aria-labelledby="company-contacts-title" className="rounded-xl border border-border bg-card p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 id="company-contacts-title" className="flex min-w-0 items-center gap-2 text-lg font-semibold"><Users className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">People at {job.company}</span></h2>
        <Button size="sm" variant="ghost" asChild><Link to="/outreach" search={{}}>Manage in Outreach</Link></Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">From your saved outreach contacts. Status is what you recorded there.</p>
      <div className="mt-2"><ContactList contacts={contacts} /></div>
    </section>
  );
}
