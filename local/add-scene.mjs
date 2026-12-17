#!/usr/bin/env node
// Adds a scene exported from the app (Teach, Record a scene, Export) to a language pack.
//   node local/add-scene.mjs <scene-export.json> lang/<pack>/variety
// Writes the recordings under <pack folder>/audio/, keeps the scene in <variety>/recorded/, and rewrites <variety>/recorded.js.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [file, dir] = process.argv.slice(2);
if (!file || !dir) { console.error("Usage: node local/add-scene.mjs <scene-export.json> lang/<pack>/variety"); process.exit(2); }
const j = JSON.parse(readFileSync(file, "utf8"));
if (j.kind !== "scene-export") { console.error("That file is not a scene export."); process.exit(1); }

const variety = resolve(dir), audioDir = join(variety, "..", "audio"), keep = join(variety, "recorded");
mkdirSync(audioDir, { recursive: true }); mkdirSync(keep, { recursive: true });
const ext = (mime) => (/mp4|aac|m4a/.test(mime) ? "m4a" : /ogg/.test(mime) ? "ogg" : "webm");
const s = j.scene, paths = {};
for (const [id, a] of Object.entries(j.audio || {})) {
  const name = `${s.id}-${Object.keys(paths).length + 1}.${ext(a.mime)}`;
  writeFileSync(join(audioDir, name), Buffer.from(a.b64, "base64"));
  paths[id] = relative(root, join(audioDir, name)).split("\\").join("/");
}
const sp = j.speaker || {};
const credit = sp.credit || sp.id || s.told_by;
const scene = {
  id: s.id, date: s.date, title: s.title, setting: s.setting, tier: s.tier, speakers: s.speakers,
  turns: s.turns.map((t) => ({ speaker: t.speaker, text: t.text, translation: t.translation, ...(t.audio && paths[t.audio] ? { audio: paths[t.audio] } : {}) })),
  words: Object.fromEntries(Object.entries(s.words || {}).map(([k, w]) => { const { note_audio, by, ...rest } = w; return [k, { ...rest, ...(note_audio && paths[note_audio] ? { note_audio: paths[note_audio] } : {}) }]; })),
  curiosity: s.curiosity,
  credit: { told: credit, written: s.written_by || "", checked: s.checked ? { by: credit, date: s.checked.date } : null },
};
writeFileSync(join(keep, `${s.id}.json`), JSON.stringify(scene, null, 1));
const all = readdirSync(keep).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(keep, f), "utf8")));
writeFileSync(join(variety, "recorded.js"), `// Scenes recorded in the app. Written by local/add-scene.mjs; do not edit by hand.\nexport default ${JSON.stringify(all, null, 1)};\n`);

console.log(`Added "${s.title}" (${s.turns.length} lines, ${Object.keys(paths).length} recordings). The pack now has ${all.length} recorded scene${all.length === 1 ? "" : "s"}.`);
if (!s.checked) console.log("Note: the speaker has not confirmed this scene. Learners will see that.");
if (!sp.consent?.share) console.log(`Note: ${credit} has not agreed to sharing outside the project. Do not commit this to a public repository.`);
