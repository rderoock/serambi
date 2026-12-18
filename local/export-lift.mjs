#!/usr/bin/env node
// Writes a pack's dictionary entries as a LIFT file that FLEx, WeSay and other tools can import:
//   node local/export-lift.mjs <pack folder> <out folder> --access level [--access level ...] [--lift-version 0.13]
//                              [--lang code] [--gloss-lang code]
// Only entries at the access levels you name are written. There is no default, because a LIFT file is a copy of the
// dictionary and anyone who holds it can read every entry in it. Entries that came from LIFT go back out as they
// came in; entries from Mukurtu or typed in by hand are written with one sense. --lang and --gloss-lang say which
// language codes to give the headword and the translations of those entries (default "und" and "en").
// Audio and pictures go into <out>/audio and <out>/pictures. Written from the format description; not yet imported
// into FLEx itself.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { writeLift } from "./lift.mjs";
import { loadPack, parseArgs, readItem, safeName } from "./pack-io.mjs";

export function exportLift(packDir, outDir, opts = {}) {
  const pack = loadPack(packDir), levels = opts.access || [];
  if (!levels.length) throw new Error("name the access levels to write with --access (for example --access community). A LIFT file is a copy of the dictionary, so nothing is written by default.");
  const lang = opts.lang || "und", glossLang = opts.glossLang || "en";
  const report = { written: 0, closed: 0, noShare: 0, files: 0, missing: [] };
  const entries = [], copies = [];
  const out = (path, folder) => { const name = `${folder}/${safeName(path)}`; copies.push([path, name]); return name; };
  for (const p of pack.items || []) {
    const it = readItem(packDir, p); if (it.kind !== "entry") continue;
    if (!levels.includes(it.access)) { report.closed++; continue; }
    if (!it.consent?.share) report.noShare++;
    let e;
    if (it.lift) {
      const L = it.lift, fixS = (s) => ({ ...s, illustrations: (s.illustrations || []).map((x) => out(x, "pictures")), subsenses: (s.subsenses || []).map(fixS) });
      e = { ...L, pronunciations: L.pronunciations.map((x) => ({ forms: x.forms, media: x.media.map((m) => out(m, "audio")) })), senses: L.senses.map(fixS) };
    } else {
      const hl = it.language && /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(it.language) ? it.language : lang;
      const ex = (it.samples || []).filter((s) => s.text).map((s) => ({ forms: { [hl]: s.text }, translations: s.translation ? [{ type: "Free translation", forms: { [glossLang]: s.translation } }] : [] }));
      e = {
        id: it.id, guid: null, headword: { [hl]: it.term }, citation: {}, variants: (it.alternateSpelling || []).map((v) => ({ [hl]: v })),
        pronunciations: it.pronunciation || it.audio ? [{ forms: it.pronunciation ? { [hl]: it.pronunciation } : {}, media: it.audio ? [out(it.audio, "audio")] : [] }] : [],
        senses: [{ grammatical: it.wordType || null, gloss: it.translations?.length ? { [glossLang]: it.translations.join("; ") } : {}, definition: it.definition ? { [glossLang]: it.definition } : {}, examples: ex, notes: [], relations: [], illustrations: [], subsenses: [], traits: [] }],
        notes: [], relations: [], etymologies: it.wordOrigin ? [{ type: null, source: null, forms: { [hl]: it.wordOrigin }, gloss: {} }] : [], traits: [],
      };
    }
    entries.push(e); report.written++;
  }
  mkdirSync(outDir, { recursive: true });
  for (const [from, to] of new Map(copies)) {
    if (!existsSync(join(packDir, from))) { report.missing.push(from); continue; }
    mkdirSync(join(outDir, to.slice(0, to.indexOf("/"))), { recursive: true }); copyFileSync(join(packDir, from), join(outDir, to)); report.files++;
  }
  const file = join(outDir, `${safeName(pack.id || "dictionary")}.lift`);
  writeFileSync(file, writeLift(entries, { version: opts.liftVersion || "0.13" }));
  return { file, ...report };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    const { pos, opts } = parseArgs(process.argv.slice(2), { access: "list", liftVersion: "value", lang: "value", glossLang: "value" });
    if (pos.length !== 2) throw Object.assign(new Error("Usage: node local/export-lift.mjs <pack folder> <out folder> --access level [--access level ...] [--lift-version 0.13] [--lang code] [--gloss-lang code]"), { usage: true });
    const r = exportLift(pos[0], pos[1], opts);
    console.log(`Wrote ${r.written} entries and ${r.files} files to ${r.file}. ${r.closed} entries at other access levels were left out.`);
    if (r.noShare) console.log(`${r.noShare} of the entries written have no recorded agreement that the material may leave the project. A LIFT file is a copy that can travel; send it only where the community has decided it may go.`);
    if (r.missing.length) console.log(`Files named by entries but missing from the pack: ${r.missing.slice(0, 5).join(", ")}${r.missing.length > 5 ? ", ..." : ""}`);
  } catch (e) { console.error(e.usage ? e.message : `ERROR  ${e.message}`); process.exit(e.usage ? 2 : 1); }
}
