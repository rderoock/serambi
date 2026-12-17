#!/usr/bin/env node
// Copies the in-browser models onto a community server, so phones on its Wi-Fi download them from the
// server instead of from Hugging Face and GitHub. Run once, with internet, on the server:
//
//   node local/fetch-models.mjs                       # both models listed in Settings
//   node local/fetch-models.mjs --model Qwen3-1.7B-q4f16_1-MLC
//
// Files go to ./models (served by local/serve.py at /models/) in the layout WebLLM expects:
//   models/<model_id>/resolve/main/<files>   models/libs/<runtime>.wasm   models/manifest.json
// The app looks for models/manifest.json and, if it is there, downloads from this server.
import { mkdir, writeFile, stat, readFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "models");
const { prebuiltAppConfig } = await import(join(ROOT, "vendor/web-llm/index.js"));
const { BROWSER_MODELS } = await import(join(ROOT, "engine/browser-model.js"));

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const wanted = arg("--model") ? [arg("--model")] : BROWSER_MODELS.map((m) => m.id);
const HF = process.env.HF_ENDPOINT || "https://huggingface.co";

async function download(url, path) {
  try { if ((await stat(path)).size > 0) return console.log(`  have ${basename(path)}`); } catch {}
  await mkdir(dirname(path), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(path));
  console.log(`  got  ${basename(path)}`);
}

let manifest = { models: [] };
try { manifest = JSON.parse(await readFile(join(OUT, "manifest.json"), "utf8")); } catch {}

for (const id of wanted) {
  const rec = prebuiltAppConfig.model_list.find((m) => m.model_id === id);
  if (!rec) { console.error(`Unknown model ${id}. Known: ${BROWSER_MODELS.map((m) => m.id).join(", ")}`); process.exit(1); }
  const repo = new URL(rec.model).pathname.replace(/^\/|\/$/g, "");          // e.g. mlc-ai/Qwen3-4B-q4f16_1-MLC
  console.log(`${id} from ${HF}/${repo}`);
  const info = await (await fetch(`${HF}/api/models/${repo}`)).json();
  const files = (info.siblings || []).map((s) => s.rfilename).filter((f) => !f.startsWith(".") && f !== "README.md");
  if (!files.length) throw new Error(`No files listed for ${repo}`);
  for (const f of files) await download(`${HF}/${repo}/resolve/main/${f}`, join(OUT, id, "resolve", "main", f));
  const lib = `libs/${basename(new URL(rec.model_lib).pathname)}`;
  await download(rec.model_lib, join(OUT, lib));
  manifest.models = [...manifest.models.filter((m) => m.model_id !== id), { model_id: id, lib }];
}
await writeFile(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 1));
console.log(`Done. ${manifest.models.length} model(s) in ${OUT}. Start local/serve.py and phones will download from this machine.`);
