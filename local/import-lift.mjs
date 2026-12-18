#!/usr/bin/env node
// Brings a LIFT dictionary (what FLEx, WeSay and similar tools export) into a language pack as items:
//   node local/import-lift.mjs <file.lift | folder | zip> <pack folder> [--vernacular code] [--default-access level] [--dry-run]
// In FLEx: File > Export > "LIFT" with the audio and pictures included. Give this the folder it wrote.
//
// Each entry becomes items/lf-<headword>-<hash>.json of kind "entry", with the headword, glosses, definition, word
// class, pronunciation and example sentences as plain fields, and everything else in a `lift` block so that
// node local/export-lift.mjs can write the same dictionary back out. Pronunciation recordings and pictures are
// copied into the pack when they are in the source. Entries marked deleted are left out.
//
// LIFT records no access rule and no consent, so every entry arrives with consent: null (no model may use it) and
// the closed access level "restricted", unless --default-access names another. Running it again updates entries
// and keeps the access, consent and credit the community already set on them.
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseLift } from "./lift.mjs";
import { addToPack, fileFinder, list, loadPack, parseArgs, placeFile, readSource, sha, slug, writeItem } from "./pack-io.mjs";

const first = (m, lang) => (lang && m[lang]) || Object.values(m)[0] || "";

export async function importLift(src, packDir, opts = {}) {
  const date = opts.date || new Date().toISOString().slice(0, 10), pack = loadPack(packDir);
  const files = await readSource(src), find = fileFinder(files);
  const report = { entries: 0, senses: 0, files: 0, unresolved: [], skipped: [], versions: new Set(), languages: new Set(), kept: 0 };
  const written = [];
  const lifts = [...files.keys()].filter((p) => /\.lift$/i.test(p)).sort();
  if (!lifts.length) throw new Error("no .lift file found in " + src);
  for (const path of lifts) {
    let doc; try { doc = parseLift((await files.get(path)()).toString("utf8")); } catch (e) { report.skipped.push(`${path}: ${e.message}`); continue; }
    if (doc.version) report.versions.add(doc.version);
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    const vern = opts.vernacular || Object.keys(doc.entries.find((e) => Object.keys(e.headword).length)?.headword || {})[0];
    const place = async (href, kind, folder) => {
      const found = find(`${folder}/${href}`, dir) || find(href, dir);
      if (!found) { report.unresolved.push(`${path}: ${folder}/${href}`); return null; }
      report.files++; return placeFile(packDir, await files.get(found)(), found, kind, "lf", opts.dryRun);
    };
    for (const e of doc.entries) {
      const term = first(e.headword, vern); if (!term) { report.skipped.push(`${path}: an entry with no headword (${e.id || e.guid || "no id"})`); continue; }
      const lang = e.headword[vern] !== undefined ? vern : Object.keys(e.headword)[0];
      report.languages.add(lang);
      const pron = [];
      for (const p of e.pronunciations) { const audio = []; for (const h of p.media) { const x = await place(h, "audio", "audio"); if (x) audio.push(x); } pron.push({ forms: p.forms, media: audio }); }
      const fixSense = async (s) => ({ ...s, illustrations: (await Promise.all((s.illustrations || []).map((h) => place(h, "image", "pictures")))).filter(Boolean), subsenses: await Promise.all((s.subsenses || []).map(fixSense)) });
      const senses = await Promise.all(e.senses.map(fixSense));
      const flat = (s) => [s, ...s.subsenses.flatMap(flat)];
      const all = senses.flatMap(flat); report.senses += all.length;
      const glosses = [...new Set(all.flatMap((s) => Object.entries(s.gloss).filter(([l]) => !opts.gloss || l === opts.gloss).map(([, t]) => t)))];
      const samples = all.flatMap((s) => s.examples.map((x) => ({ text: first(x.forms, lang), translation: x.translations.map((t) => first(t.forms)).filter(Boolean).join(" / ") || null, audio: null }))).filter((x) => x.text);
      const defn = all.map((s) => first(s.definition)).find(Boolean) || "";
      const key = e.guid || e.id || term, id = `lf-${slug(term).slice(0, 24)}-${sha(key).slice(0, 8)}`;
      const prev = existsSync(join(packDir, "items", `${id}.json`)) ? JSON.parse(readFileSync(join(packDir, "items", `${id}.json`), "utf8")) : null;
      if (prev) report.kept++;
      written.push(writeItem(packDir, {
        id, kind: "entry", term, language: lang, wordType: all.find((s) => s.grammatical)?.grammatical || null,
        alternateSpelling: [...Object.values(e.citation), ...e.variants.flatMap((v) => Object.values(v))].filter((x) => x && x !== term),
        translations: glosses, definition: defn, pronunciation: first(pron[0]?.forms || {}) || null, audio: pron.find((p) => p.media[0])?.media[0] || null,
        samples, forms: [], media: all.flatMap((s) => s.illustrations).map((p) => ({ kind: "image", path: p, name: basename(p) })),
        lift: { id: e.id, guid: e.guid, dateCreated: e.dateCreated, dateModified: e.dateModified, headword: e.headword, citation: e.citation, pronunciations: pron, variants: e.variants, senses, notes: e.notes, relations: e.relations, etymologies: e.etymologies, traits: e.traits },
        credit: prev?.credit || { contributors: [] }, access: prev?.access || opts.defaultAccess || "restricted", protocols: prev?.protocols || [], sharing: prev?.sharing ?? null,
        localContexts: prev?.localContexts || { projects: [], labels: [] }, consent: prev?.consent ?? null,
        from: { system: "lift", file: path, id: e.id, guid: e.guid, version: doc.version, producer: doc.producer }, imported: prev?.imported || date,
      }, opts.dryRun));
      report.entries++;
    }
  }
  addToPack(packDir, pack, written, opts.dryRun);
  report.versions = [...report.versions]; report.languages = [...report.languages];
  return report;
}

export function printReport(r, dry) {
  const out = [`${dry ? "Would import" : "Imported"} ${r.entries} dictionary entr${r.entries === 1 ? "y" : "ies"} (${r.senses} senses, ${r.files} audio and picture files copied).`];
  if (r.languages.length) out.push(`Headword language${r.languages.length > 1 ? "s" : ""}: ${r.languages.join(", ")}${r.versions.length ? `. LIFT version ${r.versions.join(", ")}.` : ""}`);
  if (r.kept) out.push(`${r.kept} entr${r.kept === 1 ? "y was" : "ies were"} already in the pack. Their access, consent and credit were kept.`);
  if (r.unresolved.length) out.push(`Files not found in the source:\n${list(r.unresolved)}`);
  if (r.skipped.length) out.push(`Skipped:\n${list(r.skipped)}`);
  out.push("New entries have consent: null and access restricted. None may be used to train or test a model until its speaker agrees: node local/set-consent.mjs");
  return out.join("\n\n");
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    const { pos, opts } = parseArgs(process.argv.slice(2), { vernacular: "value", gloss: "value", defaultAccess: "value", dryRun: "flag" });
    if (pos.length !== 2) throw Object.assign(new Error("Usage: node local/import-lift.mjs <file.lift | folder | zip> <pack folder> [--vernacular code] [--gloss code] [--default-access level] [--dry-run]"), { usage: true });
    console.log(printReport(await importLift(pos[0], pos[1], opts), opts.dryRun));
  } catch (e) { console.error(e.usage ? e.message : `ERROR  ${e.message}`); process.exit(e.usage ? 2 : 1); }
}
