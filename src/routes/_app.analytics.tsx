import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { STATUSES, statusVar, isNoResponse, isOfferStage, isInterviewStage, type Job, type JobEvent } from "@/lib/jobs-shared";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell, PieChart, Pie, Legend, FunnelChart, Funnel, LabelList } from "recharts";
import { useMemo } from "react";
import { InsightsPanel } from "@/components/InsightsPanel";
import { bestApplyWeekday } from "@/lib/weekly-goal";
import { resumePerformance } from "@/lib/resume-performance";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const Route = createFileRoute("/_app/analytics")({
  errorComponent: ({ error }) => <RouteError error={error} title="Analytics failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({ meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    { title: "Analytics & Salary Benchmarking — Huntbro" },
    { name: "description", content: "Application funnel, response rate, time-to-reply, best resume versions, top sources, and salary benchmarking across roles." },
    { property: "og:title", content: "Analytics & Salary Benchmarking — Huntbro" },
    { property: "og:description", content: "Application funnel, response rate, best-performing resumes, and CTC benchmarks for your job hunt." },
  ] }),
  component: Analytics,
});

const FUNNEL_ORDER = ["Applied", "Screening", "Interview", "Offer"] as const;

function Analytics() {
  const { user } = useAuth();
  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("*");
      if (error) throw error;
      return data as Job[];
    },
    enabled: !!user,
  });

  const { data: events = [] } = useQuery({
    queryKey: ["job_events_all", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("job_events").select("*");
      if (error) throw error;
      return data as JobEvent[];
    },
    enabled: !!user,
  });

  const resumesQuery = useQuery({
    queryKey: ["analytics-resumes", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("resumes").select("id,name,kind");
      if (error) throw error;
      return (data as { id: string; name: string; kind: string }[]).filter((r) => r.kind === "resume");
    },
    enabled: !!user,
  });

  const statusData = useMemo(() =>
    STATUSES.map((s) => ({ name: s, value: jobs.filter((j) => j.status === s).length, fill: statusVar[s] ?? "var(--status-applied)" })),
  [jobs]);

  const sourceData = useMemo(() => {
    const map = new Map<string, number>();
    jobs.forEach((j) => map.set(j.source ?? "Other", (map.get(j.source ?? "Other") ?? 0) + 1));
    return Array.from(map, ([name, value]) => ({ name, value }));
  }, [jobs]);

  // Funnel: count jobs that REACHED each stage (cumulative pipeline)
  const stageRank = (s: string) => {
    if (isOfferStage(s)) return 4;
    if (s === "Final Round" || isInterviewStage(s) || s === "Rejected — R1" || s === "Rejected — R2" || s === "Rejected — Final") return 3;
    if (s === "Screening" || s === "Rejected — Screening") return 2;
    return 1;
  };
  const funnelData = useMemo(() => FUNNEL_ORDER.map((stage, i) => {
    const required = i + 1;
    const value = stage === "Offer"
      ? jobs.filter((j) => isOfferStage(j.status)).length
      : jobs.filter((j) => stageRank(j.status) >= required).length;
    return { name: stage, value, fill: `var(--chart-${i + 1})` };
  }), [jobs]);

  // Conversion %
  const conv = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const total = jobs.length;
  const responses = jobs.filter((j) => !isNoResponse(j.status)).length;
  const responseRate = conv(responses, total);
  const offers = jobs.filter((j) => isOfferStage(j.status)).length;

  // Time-to-reply: use first event (any kind) per job after applied_date
  const avgReplyDays = useMemo(() => {
    const eventsByJob = new Map<string, JobEvent[]>();
    events.forEach((e) => {
      if (!eventsByJob.has(e.job_id)) eventsByJob.set(e.job_id, []);
      eventsByJob.get(e.job_id)!.push(e);
    });
    const diffs: number[] = [];
    jobs.forEach((j) => {
      const evs = eventsByJob.get(j.id);
      if (!evs || evs.length === 0) return;
      const first = evs.map((e) => new Date(e.occurred_at).getTime()).sort((a, b) => a - b)[0];
      const applied = new Date(j.applied_date).getTime();
      const days = (first - applied) / (1000 * 60 * 60 * 24);
      if (days >= 0) diffs.push(days);
    });
    if (diffs.length === 0) return null;
    return Math.round((diffs.reduce((a, b) => a + b, 0) / diffs.length) * 10) / 10;
  }, [jobs, events]);

  // Response rate per resume: saved resumes linked by ID first, typed version names as fallback.
  const resumePerf = useMemo(() => resumePerformance(jobs, resumesQuery.data ?? []), [jobs, resumesQuery.data]);

  // Source response rate
  const bestDay = useMemo(() => bestApplyWeekday(jobs, new Date()), [jobs]);
  const sourcePerf = useMemo(() => {
    const map = new Map<string, { total: number; responses: number }>();
    jobs.forEach((j) => {
      const s = j.source || "Other";
      const e = map.get(s) ?? { total: 0, responses: 0 };
      e.total += 1;
      if (!isNoResponse(j.status)) e.responses += 1;
      map.set(s, e);
    });
    return Array.from(map, ([name, v]) => ({ name, total: v.total, rate: conv(v.responses, v.total) }))
      .sort((a, b) => b.rate - a.rate);
  }, [jobs]);

  // Salary benchmarking
  const salaryRows = useMemo(() => {
    const map = new Map<string, { expected: number[]; offered: number[]; currency: string }>();
    jobs.forEach((j) => {
      const key = `${j.role}${j.level ? ` (${j.level})` : ""}`;
      const e = map.get(key) ?? { expected: [], offered: [], currency: j.ctc_currency ?? "USD" };
      if (j.expected_ctc != null) e.expected.push(Number(j.expected_ctc));
      if (j.offered_ctc != null) e.offered.push(Number(j.offered_ctc));
      map.set(key, e);
    });
    const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
    return Array.from(map, ([role, v]) => ({
      role,
      currency: v.currency,
      expected: avg(v.expected),
      offered: avg(v.offered),
      gap: avg(v.expected) != null && avg(v.offered) != null ? avg(v.offered)! - avg(v.expected)! : null,
      offerCount: v.offered.length,
    })).filter((r) => r.expected != null || r.offered != null);
  }, [jobs]);

  const companyBenchmark = useMemo(() => {
    const offered = jobs.filter((j) => j.offered_ctc != null);
    const overall = offered.length ? offered.reduce((s, j) => s + Number(j.offered_ctc), 0) / offered.length : 0;
    const byCompany = new Map<string, { sum: number; n: number; currency: string }>();
    offered.forEach((j) => {
      const e = byCompany.get(j.company) ?? { sum: 0, n: 0, currency: j.ctc_currency ?? "USD" };
      e.sum += Number(j.offered_ctc); e.n += 1;
      byCompany.set(j.company, e);
    });
    return { overall, rows: Array.from(byCompany, ([company, v]) => ({ company, avg: Math.round(v.sum / v.n), currency: v.currency, delta: Math.round((v.sum / v.n) - overall) })).sort((a, b) => b.avg - a.avg) };
  }, [jobs]);

  const fmt = (n: number | null, cur: string) => n == null ? "—" : `${cur} ${n.toLocaleString()}`;

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <header>
        <h1 className="text-2xl font-semibold">Job hunt analytics & salary benchmarks</h1>
        <p className="text-sm text-muted-foreground">Funnel, response insights and salary benchmarking from your application data.</p>
      </header>

      <InsightsPanel jobs={jobs} limit={6} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPI label="Total applications" value={total} />
        <KPI label="Response rate" value={`${responseRate}%`} />
        <KPI label="Avg time-to-reply" value={avgReplyDays != null ? `${avgReplyDays}d` : "—"} />
        <KPI label="Offers" value={offers} accent />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Application funnel">
          {funnelData[0].value === 0 ? (
            <Empty />
          ) : (
            <>
              <ResponsiveContainer width="100%" height={280}>
                <FunnelChart>
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }} />
                  <Funnel dataKey="value" data={funnelData} isAnimationActive>
                    <LabelList position="right" fill="var(--foreground)" stroke="none" dataKey="name" />
                    <LabelList position="center" fill="var(--background)" stroke="none" dataKey="value" />
                  </Funnel>
                </FunnelChart>
              </ResponsiveContainer>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs text-muted-foreground">
                <Conv label="Applied → Screen" v={conv(funnelData[1].value, funnelData[0].value)} />
                <Conv label="Screen → Interview" v={conv(funnelData[2].value, funnelData[1].value)} />
                <Conv label="Interview → Offer" v={conv(funnelData[3].value, funnelData[2].value)} />
              </div>
            </>
          )}
        </Card>

        <Card title="Pipeline by status">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={statusData}>
              <XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
              <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} allowDecimals={false} />
              <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {statusData.map((d, i) => <Cell key={i} fill={d.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Top sources">
          {sourceData.length === 0 ? <Empty /> : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={sourceData} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100}>
                  {sourceData.map((_, i) => <Cell key={i} fill={`var(--chart-${(i % 5) + 1})`} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card title="Source response rate">
          {sourcePerf.length === 0 ? <Empty /> : (
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr><th className="py-2 text-left">Source</th><th className="text-right">Apps</th><th className="text-right">Response %</th></tr>
              </thead>
              <tbody>
                {sourcePerf.map((r) => (
                  <tr key={r.name} className="border-t border-border">
                    <td className="py-2">{r.name}</td>
                    <td className="text-right">{r.total}</td>
                    <td className="text-right font-medium">{r.rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Card title="Best-performing resume versions">
        {resumesQuery.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading your saved resumes…</p> : resumePerf.length === 0 ? <Empty /> : (<>
          {resumesQuery.isError && <p role="alert" className="mb-3 text-sm text-muted-foreground">Couldn't load your saved resume names, so applications linked to a saved resume may show under "No resume recorded". <button type="button" className="text-primary underline" onClick={() => { void resumesQuery.refetch(); }}>Try again</button></p>}
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr><th className="py-2 text-left">Resume</th><th className="text-right">Apps</th><th className="text-right">Response %</th><th className="text-right">Offers</th></tr>
            </thead>
            <tbody>
              {resumePerf.map((r) => (
                <tr key={r.key} className="border-t border-border">
                  <td className="break-words py-2 pr-2">{r.name}</td>
                  <td className="text-right">{r.total}</td>
                  <td className="text-right font-medium">{r.rate}%</td>
                  <td className="text-right">{r.offers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>)}
      </Card>

      <Card title="Best day to apply">
        {bestDay == null ? (
          <p className="text-sm text-muted-foreground">
            Apply on different days for a couple of weeks and HuntBro will spot which weekday gets you the most traction.
          </p>
        ) : (
          <div className="flex items-center gap-4">
            <div className="text-3xl font-semibold text-primary">{WEEKDAYS[bestDay]}</div>
            <p className="text-sm text-muted-foreground">
              Most of your applications went out on {WEEKDAYS[bestDay]}s. Timing isn't magic, but a busy weekday early in the week tends to get seen first — schedule your heaviest push there.
            </p>
          </div>
        )}
      </Card>

      <Card title="Salary benchmarking by role">
        {salaryRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add expected/offered CTC to your jobs to see benchmarks.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="py-2 text-left">Role</th>
                <th className="text-right">Avg expected</th>
                <th className="text-right">Avg offered</th>
                <th className="text-right">Gap</th>
                <th className="text-right">Offers</th>
              </tr>
            </thead>
            <tbody>
              {salaryRows.map((r) => (
                <tr key={r.role} className="border-t border-border">
                  <td className="py-2">{r.role}</td>
                  <td className="text-right">{fmt(r.expected, r.currency)}</td>
                  <td className="text-right">{fmt(r.offered, r.currency)}</td>
                  <td className={`text-right font-medium ${r.gap == null ? "" : r.gap >= 0 ? "text-[color:var(--status-offer)]" : "text-destructive"}`}>
                    {r.gap == null ? "—" : `${r.gap >= 0 ? "+" : ""}${r.currency} ${r.gap.toLocaleString()}`}
                  </td>
                  <td className="text-right">{r.offerCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Companies above / below your market">
        {companyBenchmark.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No offers logged yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr><th className="py-2 text-left">Company</th><th className="text-right">Avg offer</th><th className="text-right">vs. your market</th></tr>
            </thead>
            <tbody>
              {companyBenchmark.rows.map((r) => (
                <tr key={r.company} className="border-t border-border">
                  <td className="py-2">{r.company}</td>
                  <td className="text-right">{r.currency} {r.avg.toLocaleString()}</td>
                  <td className={`text-right font-medium ${r.delta >= 0 ? "text-[color:var(--status-offer)]" : "text-destructive"}`}>
                    {r.delta >= 0 ? "+" : ""}{r.currency} {r.delta.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

function KPI({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className={`mt-2 text-3xl font-semibold ${accent ? "text-primary" : ""}`}>{value}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="mb-4 text-sm font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Empty() {
  return <div className="grid h-[280px] place-items-center text-sm text-muted-foreground">No data yet</div>;
}

function Conv({ label, v }: { label: string; v: number }) {
  return <div className="rounded-md border border-border p-2"><div className="text-base font-semibold text-foreground">{v}%</div><div>{label}</div></div>;
}
