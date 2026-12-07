// Offline A/B v3: baseline vs Decisions (title-only) vs Decisions (+real description) vs Decisions (+real transcript chunk).
// Run: bun scripts/eval-decisions.ts   (needs GEMINI_API_KEY; fetches real desc/transcript via youtubei.js, REST Decisions, no SDK bump)
// Real YouTube videos labeled by the owner. F5/F7 dropped (owner could not find them).
import { scoreCandidate, getInnertube, searchWithTimeout, fetchTimestampedTranscript } from "../lib/youtube";

type Fixture = {
  id: string; topic: string; title: string; channel: string; snippet: string;
  durationSec: number; viewCount: number; ageDays: number; hasChapters: boolean;
  clickbait: boolean; relevance: number;
};

const FIXTURES: Fixture[] = [
  { id: "A1", topic: "AI coding agents", channel: "freeCodeCamp.org", durationSec: 6644, viewCount: 224939, ageDays: 21, hasChapters: true, clickbait: false, relevance: 3, title: "Codex & AI Coding Agents - Learn Agentic Coding", snippet: "" },
  { id: "A2", topic: "AI coding agents", channel: "IBM Technology and IBM Developer", durationSec: 662, viewCount: 932, ageDays: 1, hasChapters: true, clickbait: false, relevance: 2, title: "DevSecOps for AI Coding Agents: Why Scanning Isn’t Enough", snippet: "" },
  { id: "A3", topic: "AI coding agents", channel: "IBM Technology and IBM Developer", durationSec: 603, viewCount: 201895, ageDays: 30, hasChapters: true, clickbait: false, relevance: 2, title: "5 Concepts to Know for Coding with AI Agents", snippet: "" },
  { id: "A4", topic: "AI coding agents", channel: "Stanford Online", durationSec: 4951, viewCount: 136373, ageDays: 3, hasChapters: true, clickbait: false, relevance: 3, title: "How Coding Agents Work: SWE-agent & Claude Code | Stanford CS329Z Lecture 15 with John Yang", snippet: "" },
  { id: "A5", topic: "AI coding agents", channel: "Mayank Aggarwal", durationSec: 43108, viewCount: 94235, ageDays: 4, hasChapters: true, clickbait: true, relevance: 1, title: "Agentic AI Full Course 2027 : Build AI Agents From Scratch | RAG, MCP, Monitoring & Guardrails", snippet: "" },
  { id: "A6", topic: "AI coding agents", channel: "IBM Technology and IBM Developer", durationSec: 371, viewCount: 47807, ageDays: 7, hasChapters: true, clickbait: false, relevance: 2, title: "AI Coding Agents: Can You Trust the Code Enough to Ship?", snippet: "" },
  { id: "A7", topic: "AI coding agents", channel: "Krish Naik", durationSec: 913, viewCount: 82493, ageDays: 3, hasChapters: false, clickbait: true, relevance: 1, title: "What is Harness Engineering? The 8 Components Behind Every Reliable AI Agent", snippet: "" },
  { id: "A8", topic: "AI coding agents", channel: "IBM Technology and IBM Developer", durationSec: 517, viewCount: 1365393, ageDays: 14, hasChapters: true, clickbait: false, relevance: 2, title: "Vibe Coding vs. Agentic Coding: Which Should You Use?", snippet: "" },
  { id: "F1", topic: "personal finance index funds", channel: "Martik Finance", durationSec: 711, viewCount: 2113377, ageDays: 365, hasChapters: false, clickbait: false, relevance: 2, title: "Index Funds vs Mutual Funds vs Hedge Funds vs ETFs Explained!", snippet: "" },
  { id: "F2", topic: "personal finance index funds", channel: "Finance With Anand", durationSec: 414, viewCount: 3, ageDays: 1, hasChapters: false, clickbait: true, relevance: 1, title: "Index Funds vs ETFs Explained: Don't Invest Until You Watch This", snippet: "" },
  { id: "F3", topic: "personal finance index funds", channel: "EconomicExplorer101", durationSec: 671, viewCount: 276, ageDays: 365, hasChapters: false, clickbait: false, relevance: 1, title: "ETFs vs Index Funds Explained: Practical Personal Finance Tips", snippet: "" },
  { id: "F4", topic: "personal finance index funds", channel: "Humphrey Yang", durationSec: 904, viewCount: 199492, ageDays: 1095, hasChapters: true, clickbait: true, relevance: 1, title: "How to Get Rich: Index Fund Investing for Beginners", snippet: "" },
  { id: "F6", topic: "personal finance index funds", channel: "freefincal - Prudent DIY Investing (freefincal)", durationSec: 909, viewCount: 44637, ageDays: 120, hasChapters: false, clickbait: false, relevance: 2, title: "How Index Funds Have Changed My Outlook on Investing", snippet: "" },
  { id: "F8", topic: "personal finance index funds", channel: "Ben Felix", durationSec: 1249, viewCount: 749530, ageDays: 120, hasChapters: true, clickbait: false, relevance: 1, title: "The Biggest Myths in Personal Finance", snippet: "" },
];

const CLICKBAIT_RE = /\b(SHOCKING|DESTROYED|IT'S OVER|YOU WON'T BELIEVE|INSANE|EXPOSED|RIP|DEAD\?!|EMERGENCY)\b/i;
function baselineIsClickbait(title: string): boolean {
  const letters = title.replace(/[^a-zA-Z]/g, "");
  const upper = letters.length > 10 ? title.replace(/[^A-Z]/g, "").length / letters.length : 0;
  return CLICKBAIT_RE.test(title) || upper > 0.6;
}

// --- Fetch real description + transcript chunk per fixture (by exact-title search) ---
const yt = await getInnertube();
const fetched = new Map<string, { videoId: string; desc: string; transcript: string; fetchMs: number }>();
for (const f of FIXTURES) {
  const t0 = Date.now();
  let videoId = "";
  try {
    const s: any = await searchWithTimeout(yt, f.title, { type: "video", sort_by: "relevance" });
    for (const item of s.videos ?? []) {
      if ((item.title?.toString?.() || "").trim() === f.title.trim()) { videoId = item.id || item.video_id || ""; break; }
    }
  } catch { /* fall through */ }
  let desc = "", transcript = "";
  if (videoId) {
    try {
      const t = await fetchTimestampedTranscript(videoId);
      desc = (t.fullDescription || "").slice(0, 1000);
      transcript = t.blocks.map((b) => b.text).join(" ").replace(/\s+/g, " ").slice(0, 1500);
    } catch { /* empty */ }
  }
  fetched.set(f.id, { videoId, desc, transcript, fetchMs: Date.now() - t0 });
  console.log(`fetch ${f.id} id=${videoId || "NOT_FOUND"} descLen=${desc.length} transcriptLen=${transcript.length} ${Date.now() - t0}ms`);
}
const fetchMs = [...fetched.values()].reduce((s, v) => s + v.fetchMs, 0);
console.log(`total fetch time (sequential): ${fetchMs}ms  descEmpty=${[...fetched.values()].filter((v) => !v.desc).length}  transcriptEmpty=${[...fetched.values()].filter((v) => !v.transcript).length}\n`);

type Dec = { clickbaitNoul: number; relevanceScore: number; depthScore: number; ms: number; tokens: number };
async function decisions(f: Fixture, key: string, variant: "title" | "desc" | "transcript"): Promise<Dec> {
  const fx = fetched.get(f.id)!;
  const base: Record<string, unknown> = { topic: f.topic, title: f.title, channel: f.channel, durationSec: f.durationSec, hasChapters: f.hasChapters };
  if (variant === "desc") base.descriptionSnippet = fx.desc;
  if (variant === "transcript") base.transcriptChunk = fx.transcript;
  const t0 = Date.now();
  const r = await fetch("https://generativelanguage.googleapis.com/v1beta/decisions", {
    method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gemini-decision-1", input: JSON.stringify(base), questions: {
      is_clickbait: { type: "noul", instructions: "Does the title overpromise or use curiosity-gap/exaggeration relative to what the video actually contains?" },
      topical_relevance: { type: "score", instructions: "How on-topic is this video for the stated topic?", criteria: ["Off-topic", "Tangential or only loosely related", "On-topic", "Core, directly addresses the topic in depth"] },
      depth_quality: { type: "score", instructions: "How substantive and structured is this video?", criteria: ["Filler, rant, or ad with no substance", "Surface-level opinion or listicle", "Substantive with concrete content", "Structured deep-dive with data, chapters, or method"] },
    } }),
  });
  if (!r.ok) throw new Error(`Decisions ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j: any = await r.json();
  return { clickbaitNoul: j.answers.is_clickbait.noul, relevanceScore: j.answers.topical_relevance.score, depthScore: j.answers.depth_quality.score, ms: Date.now() - t0, tokens: j.usage?.total_input_tokens ?? 0 };
}
const decToScore = (d: Dec) => Math.round(40 * (d.depthScore / 3) + 35 * (d.relevanceScore / 3) + 25 * (1 - d.clickbaitNoul));

const gain = (f: Fixture) => f.relevance;
const isGood = (f: Fixture) => f.relevance >= 2 && !f.clickbait;
function ndcgAtK(ranked: Fixture[], k = 4): number {
  const dcg = ranked.slice(0, k).reduce((s, f, i) => s + (2 ** gain(f) - 1) / Math.log2(i + 2), 0);
  const ideal = [...ranked].sort((a, b) => gain(b) - gain(a)).slice(0, k).reduce((s, f, i) => s + (2 ** gain(f) - 1) / Math.log2(i + 2), 0);
  return ideal ? dcg / ideal : 0;
}
function precisionAtK(ranked: Fixture[], k = 4) { return ranked.slice(0, k).filter(isGood).length / Math.min(k, ranked.length); }
function spearman(xs: number[], ys: number[]): number {
  const rank = (v: number[]) => { const s = [...v].map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]); const r = new Array(v.length); s.forEach(([ , i], j) => (r[i] = j)); return r; };
  const rx = rank(xs), ry = rank(ys), n = xs.length;
  const mx = rx.reduce((a, b) => a + b, 0) / n, my = ry.reduce((a, b) => a + b, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { num += (rx[i] - mx) * (ry[i] - my); dx += (rx[i] - mx) ** 2; dy += (ry[i] - my) ** 2; }
  return dx && dy ? num / Math.sqrt(dx * dy) : 0;
}
function f1(pred: boolean[], truth: boolean[]) {
  let tp = 0, fp = 0, fn = 0;
  pred.forEach((p, i) => { if (p && truth[i]) tp++; else if (p) fp++; else if (truth[i]) fn++; });
  const prec = tp + fp ? tp / (tp + fp) : 0, rec = tp + fn ? tp / (tp + fn) : 0;
  return { prec, rec, f1: prec + rec ? (2 * prec * rec) / (prec + rec) : 0 };
}

const key = process.env.GEMINI_API_KEY;
if (!key) { console.error("GEMINI_API_KEY missing."); process.exit(1); }

const rows = [];
for (const f of FIXTURES) {
  const base = scoreCandidate({ videoId: f.id, title: f.title, channelName: f.channel, channelId: "", durationSec: f.durationSec, durationText: "", viewCount: f.viewCount, publishedText: "", ageDays: f.ageDays, hasChapters: f.hasChapters, chapters: [], descriptionSnippet: f.snippet, thumbnailUrl: "", url: "" });
  const dTitle = await decisions(f, key, "title");
  const dDesc = await decisions(f, key, "desc");
  const dTrans = await decisions(f, key, "transcript");
  rows.push({ f, base, baseBait: baselineIsClickbait(f.title),
    variants: { title: { d: dTitle, score: decToScore(dTitle) }, desc: { d: dDesc, score: decToScore(dDesc) }, transcript: { d: dTrans, score: decToScore(dTrans) } } });
}

const topics = [...new Set(rows.map((r) => r.f.topic))];
const arms: [string, (r: (typeof rows)[0]) => number][] = [
  ["baseline", (r) => r.base],
  ["dec-title", (r) => r.variants.title.score],
  ["dec-desc", (r) => r.variants.desc.score],
  ["dec-transcript", (r) => r.variants.transcript.score],
];
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
console.log(`n=${rows.length}  good=${rows.filter((r) => isGood(r.f)).length}  bait=${rows.filter((r) => r.f.clickbait).length}\n`);
for (const [name, score] of arms) {
  const per = topics.map((t) => {
    const rs = rows.filter((r) => r.f.topic === t);
    const ranked = [...rs].sort((a, b) => score(b) - score(a)).map((r) => r.f);
    return { t, ndcg: ndcgAtK(ranked), prec: precisionAtK(ranked), spear: spearman(rs.map(score), rs.map((r) => r.f.relevance)), top4: ranked.slice(0, 4).map((f) => f.id).join(",") };
  });
  for (const p of per) console.log(`${name.padEnd(14)} [${p.t.slice(0, 12)}..] NDCG@4=${p.ndcg.toFixed(3)} P@4=${p.prec.toFixed(2)} Spearman=${p.spear.toFixed(3)} top4=[${p.top4}]`);
  console.log(`${name.padEnd(14)} MEAN            NDCG@4=${avg(per.map((p) => p.ndcg)).toFixed(3)} P@4=${avg(per.map((p) => p.prec)).toFixed(2)} Spearman=${avg(per.map((p) => p.spear)).toFixed(3)}\n`);
}
for (const v of ["title", "desc", "transcript"] as const) {
  const ds = rows.map((r) => r.variants[v].d);
  const ff = f1(rows.map((r) => r.variants[v].d.clickbaitNoul >= 0.5), rows.map((r) => r.f.clickbait));
  console.log(`dec-${v}: clickbait P=${ff.prec.toFixed(2)} R=${ff.rec.toFixed(2)} F1=${ff.f1.toFixed(3)} | latency median=${ds.map((d) => d.ms).sort((a, b) => a - b)[Math.floor(ds.length / 2)]}ms tokens/call=${Math.round(avg(ds.map((d) => d.tokens)))} est.cost/call=$${(avg(ds.map((d) => d.tokens)) * 0.10 / 1e6).toFixed(5)}`);
}
const bF = f1(rows.map((r) => r.baseBait), rows.map((r) => r.f.clickbait));
console.log(`baseline: clickbait P=${bF.prec.toFixed(2)} R=${bF.rec.toFixed(2)} F1=${bF.f1.toFixed(3)}`);
console.log("\nper-item (score: base / title / desc / transcript):");
for (const r of rows) console.log(`  ${r.f.id} rel=${r.f.relevance} bait=${r.f.clickbait ? 1 : 0} ${r.base}/${r.variants.title.score}/${r.variants.desc.score}/${r.variants.transcript.score} (noul t/d/tr=${r.variants.title.d.clickbaitNoul.toFixed(2)}/${r.variants.desc.d.clickbaitNoul.toFixed(2)}/${r.variants.transcript.d.clickbaitNoul.toFixed(2)} relS=${r.variants.title.d.relevanceScore.toFixed(2)}/${r.variants.desc.d.relevanceScore.toFixed(2)}/${r.variants.transcript.d.relevanceScore.toFixed(2)} depth=${r.variants.title.d.depthScore.toFixed(2)}/${r.variants.desc.d.depthScore.toFixed(2)}/${r.variants.transcript.d.depthScore.toFixed(2)})`);
