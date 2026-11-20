const STOP = new Set("a an and the or of to in on for with at by from as is are be will you your we our this that it its they their who what which have has had can may must should would could not but if then than into about over more most such any all each other also using use work working team teams role job years year experience strong ability skills skill knowledge including include etc new well good great plus preferred required responsibilities requirements qualifications candidate company help across within based like".split(" "));

export function keywords(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z][a-z0-9+#.\-]*[a-z0-9+#]|[a-z]/g) ?? [];
  const counts = new Map<string, number>();
  for (const w of words) {
    if (w.length < 2 || STOP.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([w]) => w);
}

export function atsMatch(jd: string, resume: string) {
  const want = keywords(jd);
  const have = new Set(resume.toLowerCase().match(/[a-z][a-z0-9+#.\-]*[a-z0-9+#]|[a-z]/g) ?? []);
  const matched = want.filter((w) => have.has(w));
  const missing = want.filter((w) => !have.has(w));
  const score = want.length ? Math.round((matched.length / want.length) * 100) : 0;
  return { score, matched, missing };
}
