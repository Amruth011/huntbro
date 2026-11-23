const STOP = new Set("a an and the or of to in on for with at by from as is are be will you your we our this that it its they their who what which have has had can may must should would could not but if then than into about over more most such any all each other also using use work working team teams role job years year experience strong ability skills skill knowledge including include etc new well good great plus preferred required responsibilities requirements qualifications candidate company help across within based like".split(" "));

// Multi-word skills recruiters scan for; matched as whole phrases before single words.
export const PHRASES = ["machine learning","deep learning","system design","data structures","computer vision","natural language processing","project management","product management","ci/cd","rest api","rest apis","unit testing","test automation","cloud computing","data analysis","data engineering","data science","power bi","google analytics","react native","spring boot","node.js","next.js","vue.js","tailwind css","aws lambda","google cloud","microsoft azure","stakeholder management","agile methodology","problem solving","version control","object oriented","distributed systems","full stack","front end","back end"];

const norm = (t: string) => " " + t.toLowerCase().replace(/[-_]/g, " ").replace(/\s+/g, " ") + " ";
function phrasesIn(text: string): string[] {
  const n = norm(text);
  return PHRASES.filter((p) => n.includes(" " + p.replace(/-/g, " ") + " ") || n.includes(" " + p + ","));
}

export function keywords(text: string): string[] {
  const found = phrasesIn(text);
  const covered = new Set(found.flatMap((p) => p.split(/[\s/]/)));
  const words = text.toLowerCase().match(/[a-z][a-z0-9+#.\-]*[a-z0-9+#]|[a-z]/g) ?? [];
  const counts = new Map<string, number>();
  for (const w of words) {
    if (w.length < 2 || STOP.has(w) || covered.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const single = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w);
  return [...found, ...single].slice(0, 40);
}

export function atsMatch(jd: string, resume: string) {
  const want = keywords(jd);
  const have = new Set([...(resume.toLowerCase().match(/[a-z][a-z0-9+#.\-]*[a-z0-9+#]|[a-z]/g) ?? []), ...phrasesIn(resume)]);
  const matched = want.filter((w) => have.has(w));
  const missing = want.filter((w) => !have.has(w));
  const score = want.length ? Math.round((matched.length / want.length) * 100) : 0;
  return { score, matched, missing };
}
