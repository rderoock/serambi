#!/usr/bin/env node
// How well does a model handle Serambi's scene contract? Run it against any OpenAI-compatible server
// or the Claude API and compare. It measures structure, not language quality: a speaker has to judge
// whether the Malay is right. The script prints a few lines so someone can.
//
//   node local/check-model.mjs --base http://localhost:11434/v1 --model <name> --runs 5
//   node local/check-model.mjs --provider anthropic --key sk-ant-... --model claude-sonnet-5-5 --runs 3
import { compose } from "../lang/compose.js";
import BASE from "../lang/ms/base.js";
import SG from "../lang/ms/sg/index.js";
import { complete, extractJSON } from "../engine/providers.js";
import { sceneSystem, sceneUser, wordSystem } from "../engine/prompts.js";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const provider = arg("provider", "openai");
const settings = {
  provider,
  baseUrl: arg("base", provider === "anthropic" ? "https://api.anthropic.com" : "http://localhost:11434/v1"),
  apiKey: arg("key", ""),
  model: arg("model", ""),
};
const runs = Number(arg("runs", 3));
if (!settings.model) { console.error("Give --model <name>. For Ollama, `ollama list` shows names."); process.exit(1); }

const PACK = compose(BASE, SG);
const norm = (w) => w.toLowerCase().replace(/’/g, "'");
const tokens = (t) => (t.match(/[\p{L}\p{M}'’]+(?:-[\p{L}\p{M}'’]+)*/gu) || []).map(norm);
const LAYERS = PACK.originLayers.map((l) => l.toLowerCase());

const rows = [];
let sample = null;
for (let i = 0; i < runs; i++) {
  const tier = PACK.ladder[0], situation = tier.situations[i % tier.situations.length];
  const t0 = Date.now();
  const r = { run: i + 1, situation, ok: false };
  try {
    const text = await complete(settings, { system: sceneSystem(PACK), messages: [{ role: "user", content: sceneUser({ tier: tier.tier, situation, reuseRoots: [], recentTitles: [] }) }], maxTokens: 3000 });
    r.secs = (Date.now() - t0) / 1000;
    const j = extractJSON(text);
    r.ok = true;
    r.turns = (j.turns || []).length;
    const words = Object.fromEntries(Object.entries(j.words || {}).map(([k, v]) => [norm(k), v]));
    const used = [...new Set((j.turns || []).flatMap((t) => tokens(t.text || "")))];
    r.coverage = used.length ? used.filter((w) => words[w]).length / used.length : 0;
    const entries = Object.values(words);
    r.layerOk = entries.length ? entries.filter((e) => LAYERS.includes(String(e.origin?.layer || "").toLowerCase())).length / entries.length : 0;
    r.fieldsOk = entries.length ? entries.filter((e) => e.root && e.gloss && e.origin).length / entries.length : 0;
    r.curiosity = !!j.curiosity?.body;
    sample = sample || j;
  } catch (e) { r.err = String(e.message).slice(0, 120); r.secs = (Date.now() - t0) / 1000; }
  rows.push(r);
  console.log(`run ${r.run}: ${r.ok ? "valid JSON" : "FAILED " + r.err}  ${r.secs?.toFixed(1)}s` + (r.ok ? `  turns ${r.turns}  words covered ${(r.coverage * 100).toFixed(0)}%  origin layer valid ${(r.layerOk * 100).toFixed(0)}%` : ""));
}

// One word on demand, as the Ask chat does it.
try {
  const t0 = Date.now();
  const text = await complete(settings, { system: wordSystem(PACK), messages: [{ role: "user", content: "Input: menulis\nSeen in: Dia menulis surat." }], maxTokens: 800 });
  const j = extractJSON(text); const e = j.menulis || Object.values(j)[0];
  console.log(`\nword lookup: ${e?.root && e?.gloss ? "ok" : "incomplete"} in ${((Date.now() - t0) / 1000).toFixed(1)}s  root=${e?.root}  origin=${e?.origin?.layer}/${e?.origin?.confidence}`);
} catch (e) { console.log(`\nword lookup: FAILED ${String(e.message).slice(0, 120)}`); }

const ok = rows.filter((r) => r.ok);
const avg = (k) => ok.length ? ok.reduce((a, r) => a + (r[k] || 0), 0) / ok.length : 0;
console.log(`\n${ok.length}/${rows.length} scenes parsed. Average ${avg("secs").toFixed(1)}s, word coverage ${(avg("coverage") * 100).toFixed(0)}%, valid origin layers ${(avg("layerOk") * 100).toFixed(0)}%.`);
if (sample) {
  console.log(`\nFor a speaker to judge (is this Singapore Malay? is any origin invented?):\n"${sample.title}"`);
  for (const t of (sample.turns || []).slice(0, 5)) console.log(`  ${t.speaker}: ${t.text}  (${t.translation})`);
  const o = Object.entries(sample.words || {}).filter(([, v]) => v.origin?.detail).slice(0, 4);
  for (const [w, v] of o) console.log(`  ${w}: ${v.origin.layer}, ${v.origin.detail} [${v.origin.confidence}]`);
}
