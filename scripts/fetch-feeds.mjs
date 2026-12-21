// scripts/fetch-feeds.mjs
// Ramasse les flux (avec filtre de pertinence IA pour les sources generalistes)
// + genere une synthese strategique par theme si une cle IA est presente. Ecrit data/feeds.json.

import Parser from "rss-parser";
import { synthese } from "./radar-synthesis.mjs";
import { writeFile, mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

/* ===== Sources : ajoute / retire librement.  aiOnly:true = source 100% IA (pas de filtre) ===== */
const CATEGORIES = [
  { id: "radar", label: "Radar & postures", sources: [
    { name: "Techmeme", url: "https://www.techmeme.com/feed.xml" },
    { name: "Stratechery", url: "https://stratechery.com/feed/" },
    { name: "Import AI", url: "https://jack-clark.net/feed/", aiOnly: true } ] },
  { id: "capital", label: "Capital & marché", sources: [
    { name: "TechCrunch", url: "https://techcrunch.com/feed/" },
    { name: "Crunchbase News", url: "https://news.crunchbase.com/feed/" },
    { name: "Sifted", url: "https://sifted.eu/feed/" },
    { name: "The Information", url: "https://www.theinformation.com/feed" } ] },
  { id: "capab", label: "Capabilities & compute", sources: [
    { name: "The Verge", url: "https://www.theverge.com/rss/index.xml" },
    { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index" },
    { name: "Hugging Face", url: "https://huggingface.co/blog/feed.xml", aiOnly: true },
    { name: "SemiAnalysis", url: "https://semianalysis.com/feed/" } ] },
  { id: "usages", label: "Usages & analyse critique", sources: [
    { name: "AI Snake Oil", url: "https://www.aisnakeoil.com/feed", aiOnly: true },
    { name: "Hacker News", url: "https://hnrss.org/frontpage?points=100" },
    { name: "The New York Times", url: "https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml" } ] },
  { id: "monde", label: "Monde & géopolitique", sources: [
    { name: "ChinaTalk", url: "https://chinatalk.substack.com/feed" },
    { name: "MIT Technology Review", url: "https://www.technologyreview.com/feed/" },
    { name: "Rest of World", url: "https://restofworld.org/feed/latest" } ] },
  { id: "france", label: "France & Europe", sources: [
    { name: "Numerama", url: "https://www.numerama.com/feed/" },
    { name: "Siècle Digital", url: "https://siecledigital.fr/feed/" },
    { name: "ActuIA", url: "https://www.actuia.com/feed/", aiOnly: true } ] }
];

const MAX_ITEMS = 300, MAX_AGE_DAYS = 45;
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY;

// Filtre de pertinence IA (pour les sources generalistes uniquement)
const AI_RE = /\b(ia|intelligence artificielle|artificial intelligence|machine learning|deep learning|neural|r[ée]seaux? de neurones|llm|gpt|chatgpt|openai|anthropic|claude|gemini|mistral|llama|qwen|kimi|deepmind|hugging\s?face|copilot|midjourney|stable diffusion|nvidia|gpu|tpu|cuda|h100|h200|b200|gb200|blackwell|hopper|hbm|data ?center|tsmc|exaflop|g[ée]n[ée]ratives?|generative|genai|agentique|agentic|inf[ée]rence|inference|transformer|frontier model|foundation model|reasoning model|mod[èe]le de raisonnement|superintelligence|rlhf|fine[\s-]?tun|rag|chatbot|deepfake|deepseek|grok|perplexity|sora|dall-?e)\b/i;
function isAI(title, snippet) {
  const raw = title + " " + snippet;
  if (/\bAI\b/.test(raw)) return true;        // "AI" en capitales (anglais), sans matcher "j'ai"
  return AI_RE.test(raw.toLowerCase());
}

const parser = new Parser({
  timeout: 20000,
  headers: { "User-Agent": "Mozilla/5.0 (compatible; StratospheriqueObservatoire/1.0)" }
});

function stripHtml(s = "") {
  return s.replace(/<[^>]*>/g, " ").replace(/&[a-z]+;/gi, " ").replace(/\s+/g, " ").trim();
}
function pickDate(item) {
  const d = item.isoDate || item.pubDate || item.date;
  const t = d ? new Date(d).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
}

async function collect() {
  const items = [];
  for (const cat of CATEGORIES) {
    for (const src of cat.sources) {
      try {
        const feed = await parser.parseURL(src.url);
        let n = 0;
        for (const it of feed.items || []) {
          const link = (it.link || it.guid || "").trim();
          const title = (it.title || "").trim();
          if (!title || !link) continue;
          const snippet = stripHtml(it.contentSnippet || it.content || it.summary || "").slice(0, 280);
          if (!src.aiOnly && !isAI(title, snippet)) continue; // filtre IA pour sources generalistes
          items.push({ id: link, title, link, source: src.name, category: cat.id, ts: pickDate(it), snippet });
          n++;
        }
        console.log(`OK  ${src.name} — ${n} (IA)`);
      } catch (err) { console.warn(`ERR ${src.name} — ${err.message || err}`); }
    }
  }
  const seen = new Set();
  let cleaned = items.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
  const cutoff = Date.now() - MAX_AGE_DAYS * 86400000;
  cleaned = cleaned.filter((i) => i.ts === null || i.ts >= cutoff);
  cleaned.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  cleaned = cleaned.slice(0, MAX_ITEMS);

  return cleaned;
}

const feedFile = join(ROOT, "data", "feeds.json");
const parisDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });

async function run() {
  const cachedMode = process.argv.includes("--syntheses-only");
  let out;
  if (cachedMode) {
    if (!ANTHROPIC_KEY) throw new Error("Clé Anthropic absente.");
    const current = JSON.parse(await readFile(feedFile, "utf8"));
    const date = new Date(current.generatedAt);
    if (!Array.isArray(current.items) || !current.items.length || !Number.isFinite(date.getTime()) ||
        parisDay.format(date) !== parisDay.format(new Date())) throw new Error("Pas de collecte valide du jour à réutiliser.");
    out = current;
  } else {
    const cleaned = await collect();
    if (!cleaned.length) throw new Error("Collecte vide : le Radar existant est conservé.");
    out = {
      generatedAt: new Date().toISOString(),
      categories: CATEGORIES.map(c => ({ id: c.id, label: c.label })),
      count: cleaned.length, items: cleaned, syntheses: {}
    };
  }
  const opts = { key: ANTHROPIC_KEY };
  const previous = cachedMode && out.syntheses && typeof out.syntheses === "object" ? out.syntheses : {};
  const syntheses = { ...previous };
  let fresh = 0;
  if (ANTHROPIC_KEY) {
    const g = await synthese("Tout le terrain", out.items, opts);
    if (g) { syntheses.global = g; fresh++; }
    for (const cat of CATEGORIES) {
      const its = out.items.filter(i => i.category === cat.id);
      const note = await synthese(cat.label, its, opts);
      if (note) { syntheses[cat.id] = note; fresh++; }
    }
  } else {
    console.log("Pas de cle ANTHROPIC_API_KEY — synthese ignoree.");
  }
  if (cachedMode && !fresh) throw new Error("Aucune nouvelle synthèse valide : le fichier du Radar n’a pas été modifié.");
  await mkdir(join(ROOT, "data"), { recursive: true });
  await writeFile(feedFile, JSON.stringify({ ...out, syntheses }, null, 2), "utf8");
  console.log("Radar : " + out.items.length + " signaux, " + fresh + " nouvelles synthèses valides.");
}
run().catch((e) => { console.error(e); process.exit(1); });
