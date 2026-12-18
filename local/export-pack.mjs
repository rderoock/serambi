#!/usr/bin/env node
// Writes a pack that is built into the app as a folder of plain data (docs/PACK-FORMAT.md):
//   node local/export-pack.mjs <pack id> <folder>      e.g.  node local/export-pack.mjs ms-sg packs/ms-sg
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKS } from "../lang/index.js";
import { packToData } from "../lang/pack-data.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [id, out] = process.argv.slice(2);
if (!id || !out || !PACKS[id]) { console.error(`Usage: node local/export-pack.mjs <pack id> <folder>\nPacks: ${Object.keys(PACKS).join(", ")}`); process.exit(2); }
const P = await PACKS[id].load();
mkdirSync(join(out, "scenes"), { recursive: true });
let copied = 0;
const keep = (path) => {   // copy a recording into the pack and return its path inside it
  if (!path) return path;
  const from = join(root, path); if (!existsSync(from)) throw new Error(`Recording not found: ${path}`);
  mkdirSync(join(out, "audio"), { recursive: true });
  const name = basename(path); copyFileSync(from, join(out, "audio", name)); copied++;
  return `audio/${name}`;
};
const write = (list, folder) => list.map((s) => {
  const scene = { ...s, turns: s.turns.map((t) => (t.audio ? { ...t, audio: keep(t.audio) } : t)),
    words: Object.fromEntries(Object.entries(s.words || {}).map(([k, w]) => [k, w.note_audio ? { ...w, note_audio: keep(w.note_audio) } : w])) };
  const file = `${folder}/${s.id}.json`;
  writeFileSync(join(out, file), JSON.stringify(scene, null, 1));
  return file;
});
const samples = write(P.samples || [], "scenes"), scenes = write(P.scenes || [], "scenes");
const m = { ...packToData(P), samples, scenes, exported: new Date().toISOString().slice(0, 10) };
writeFileSync(join(out, "pack.json"), JSON.stringify(m, null, 1));
writeFileSync(join(out, "README.txt"), `Language pack: ${P.name}\nFormat: ${m.format} version ${m.version} (see docs/PACK-FORMAT.md in the Serambi repository).\nOpen it in Serambi with ?pack=<this folder>/ or read pack.json and scenes/ from any program.\n`);
console.log(`${out}: ${P.name}, ${samples.length} built-in and ${scenes.length} recorded scenes, ${copied} recordings.`);
