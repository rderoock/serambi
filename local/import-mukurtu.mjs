#!/usr/bin/env node
// Brings a Mukurtu CMS roundtrip export (a zip, or a folder of CSV sheets and media files) into a language pack
// as items (docs/PACK-ARCHIVE.md):
//   node local/import-mukurtu.mjs <export.zip | folder> <pack folder> [--map "Protocol name=level"]... [--default-access level]
//                                 [--multi ";"] [--dry-run]
//
// What comes in: dictionary words (with their sample sentences and word forms), digital heritage items, and the
// audio, video, image and document files they point to. Each becomes items/<id>.json, and files are copied under
// audio/ or media/. pack.json lists the items. Running it again on the same export changes nothing.
//
// What does not: Mukurtu does not record what a speaker agreed to for tools and models, so every item comes in
// with consent: null, and a reader must treat that as not usable for any model. Cultural protocols are kept as
// written and mapped to one of the pack's access levels: an unmapped protocol becomes a level that nobody but the
// steward can see until the steward adds it to people.json, and anything with several protocols, or none, comes in
// "restricted" (or --default-access, for none). The importer never makes anything more open than Mukurtu had it.
//
// Mukurtu documents its fields by label, not by exact CSV header, so columns are matched by name ignoring case and
// punctuation, and the sheet type is found from its columns. Anything not recognised is listed in the report.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { unzip } from "../engine/unzip.js";

// ---------- reading the source ----------
async function readSource(src) {
  const files = new Map();   // relative path -> () => Buffer
  if (statSync(src).isDirectory()) {
    const walk = (dir, rel) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isSymbolicLink()) continue;
        const p = join(dir, e.name), r = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) walk(p, r); else if (e.isFile()) files.set(r, () => readFileSync(p));
      }
    };
    walk(src, "");
  } else {
    const entries = await unzip(new Blob([readFileSync(src)]));
    for (const [name, blob] of Object.entries(entries)) files.set(name, async () => Buffer.from(await blob.arrayBuffer()));
  }
  return files;
}

export function parseCsv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const first = text.split(/\r?\n/, 1)[0];
  const delim = [";", ",", "\t"].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x.trim())) rows.push(row);
  if (!rows.length) return { headers: [], rows: [] };
  const headers = rows[0].map((h) => h.trim());
  return { headers, rows: rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()]))) };
}

// ---------- matching columns ----------
const key = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIAS = {
  term: ["term"], title: ["title"], name: ["name"], id: ["id", "nid", "mid"], uuid: ["uuid"], importId: ["importid", "guid"],
  language: ["language"], wordType: ["wordtype"], keywords: ["keywords"], alternateSpelling: ["alternatespelling"],
  translation: ["translation", "translations"], definition: ["definition"], pronunciation: ["pronunciation"], source: ["source"],
  wordOrigin: ["wordorigin"], contributor: ["contributor", "contributors"], creator: ["creator", "creators"],
  samples: ["samplesentences"], forms: ["wordentry", "wordentries"], recording: ["recording"], sampleSentence: ["samplesentence"],
  mediaAssets: ["mediaassets", "media"], identifier: ["identifier"], description: ["description"], summary: ["summary"],
  date: ["originaldate"], dateDescription: ["datedescription"], transcription: ["transcription", "extractedtext"],
  category: ["category"], type: ["type"], subject: ["subject"], people: ["people"], rights: ["rightsandusage"], rightsStatements: ["rightsstatements"],
  license: ["creativecommonslicenses"], narrative: ["culturalnarratives"], knowledge: ["traditionalknowledge"],
  protocols: ["culturalprotocolsprotocols", "protocols"], sharing: ["culturalprotocolssharingsetting", "sharingsetting"],
  lcProjects: ["localcontextsprojects"], lcLabels: ["localcontextslabelsandnotices", "localcontextslabels"],
  file: ["audiofile", "videofile", "document", "imagefileid", "image", "file", "filename"],
};
const KNOWN = new Set(Object.values(ALIAS).flat());
const get = (row, name) => { for (const a of ALIAS[name]) for (const h of Object.keys(row)) if (key(h) === a) return row[h]; return ""; };

const sheetKind = (name, headers) => {
  const ks = new Set(headers.map(key));
  if (/paragraph/i.test(name)) return "paragraphs";
  if (ks.has("term")) return "words";
  if (ks.has("title")) return "items";
  if (ALIAS.file.some((a) => ks.has(a))) return "media";
  return null;
};
const mediaKind = (path, header) => {
  const h = key(header || ""), ext = (path.match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
  if (h.startsWith("audio") || ["mp3", "wav", "ogg", "oga", "m4a", "flac", "aac", "opus", "webm"].includes(ext) && h !== "videofile") return "audio";
  if (h.startsWith("video") || ["mp4", "mov", "m4v", "mkv"].includes(ext)) return "video";
  if (h.startsWith("image") || ["jpg", "jpeg", "png", "gif", "webp", "tif", "tiff"].includes(ext)) return "image";
  return "document";
};

const text = (html) => html.replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/p\s*>/gi, "\n\n").replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, "&")
  .replace(/\n{3,}/g, "\n\n").trim();
const slug = (s) => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "x";
const sha = (x) => createHash("sha256").update(x).digest("hex");

// ---------- the import ----------
export async function importMukurtu(src, packDir, opts = {}) {
  const multi = opts.multi || ";", map = opts.map || {}, date = opts.date || new Date().toISOString().slice(0, 10);
  const split = (s) => (s ? s.split(multi).map((x) => x.trim()).filter(Boolean) : []);
  const packPath = join(packDir, "pack.json");
  if (!existsSync(packPath)) throw new Error(`${packDir} has no pack.json. Make or export a pack first.`);
  const pack = JSON.parse(readFileSync(packPath, "utf8"));
  const files = await readSource(src);
  const report = { words: 0, items: 0, files: 0, skipped: [], unresolved: [], unknownColumns: [], protocols: {}, notes: [] };

  // sheets
  const sheets = { words: [], items: [], media: [], paragraphs: [] };
  for (const [path, read] of files) {
    if (!/\.csv$/i.test(path)) continue;
    const { headers, rows } = parseCsv((await read()).toString("utf8"));
    const kind = sheetKind(basename(path), headers);
    if (!kind) { report.skipped.push(`${path}: not a sheet of words, items, media or paragraphs`); continue; }
    for (const h of headers) if (h && !KNOWN.has(key(h)) && !report.unknownColumns.includes(h)) report.unknownColumns.push(h);
    for (const r of rows) sheets[kind].push({ r, headers, path });
  }

  // files, found by base name or by path
  const byName = new Map(), byPath = new Map();
  for (const [path] of files) if (!/\.csv$/i.test(path)) { byPath.set(path.toLowerCase(), path); byName.set(basename(path).toLowerCase(), path); }
  const findFile = (ref) => { const p = ref.replace(/^\.?\//, "").toLowerCase(); return byPath.get(p) || byName.get(basename(p)) || null; };

  const outAudioDir = join(packDir, "audio"), outMediaDir = join(packDir, "media"), itemsDir = join(packDir, "items");
  const copied = new Map();
  const place = async (srcPath, kind) => {
    if (copied.has(srcPath)) return copied.get(srcPath);
    const buf = await files.get(srcPath)();
    const safe = basename(srcPath).replace(/[^\p{L}\p{N} ._-]/gu, "_");
    const dest = `${kind === "audio" ? "audio" : "media"}/mk-${sha(buf).slice(0, 8)}-${safe}`;
    if (!opts.dryRun) { mkdirSync(kind === "audio" ? outAudioDir : outMediaDir, { recursive: true }); writeFileSync(join(packDir, dest), buf); }
    report.files++; copied.set(srcPath, dest); return dest;
  };

  // media rows, findable by uuid, id, import id or name
  const mediaIndex = new Map();
  for (const { r, headers } of sheets.media) {
    const fileHeader = headers.find((h) => ALIAS.file.includes(key(h)) && r[h]);
    const ref = fileHeader ? r[fileHeader] : "";
    const row = { ref, fileHeader, name: get(r, "name") || ref, transcription: text(get(r, "transcription")), protocols: split(get(r, "protocols")), row: r };
    for (const k of [get(r, "uuid"), get(r, "id"), get(r, "importId"), row.name, ref]) if (k) mediaIndex.set(k, row);
  }
  const resolveMedia = async (cell, what) => {
    const out = [];
    for (const ref of split(cell)) {
      const row = mediaIndex.get(ref);
      const path = findFile(row?.ref || ref);
      if (!path) { report.unresolved.push(`${what}: ${ref}`); continue; }
      const kind = mediaKind(path, row?.fileHeader);
      out.push({ kind, path: await place(path, kind), name: row?.name || basename(path), transcription: row?.transcription || "", protocols: row?.protocols || [] });
    }
    return out;
  };

  // paragraphs (sample sentences and word forms)
  const paraIndex = new Map();
  for (const { r } of sheets.paragraphs) for (const k of [get(r, "uuid"), get(r, "id"), get(r, "importId")]) if (k) paraIndex.set(k, r);

  // access: never more open than Mukurtu had it
  const accessFor = (row, extraProtocols = []) => {
    const own = split(get(row, "protocols")); const ps = own;
    for (const p of ps) report.protocols[p] = (report.protocols[p] || 0) + 1;
    const mediaDiffer = extraProtocols.some((m) => m.length && m.join("|") !== ps.join("|"));
    let level, why = null;
    if (!ps.length) { level = opts.defaultAccess || "restricted"; why = "no cultural protocol"; }
    else if (ps.length > 1) { level = "restricted"; why = "several cultural protocols"; }
    else level = map[ps[0]] || slug(ps[0]);
    if (mediaDiffer && level !== "restricted") { level = "restricted"; why = "a recording has its own cultural protocol"; }
    if (why) report.notes.push(`${get(row, "term") || get(row, "title") || get(row, "id")}: ${why}, so access is "${level}"`);
    return { level, protocols: ps, sharing: get(row, "sharing").toLowerCase() || null };
  };
  const labels = (row) => ({ projects: split(get(row, "lcProjects")), labels: split(get(row, "lcLabels")) });
  const from = (row, sheet) => ({ system: "mukurtu", sheet, uuid: get(row, "uuid") || null, id: get(row, "id") || null, importId: get(row, "importId") || null });
  const refId = (row, fallback) => slug(get(row, "uuid") || get(row, "id") || get(row, "importId") || "") + (get(row, "uuid") || get(row, "id") || get(row, "importId") ? "" : sha(fallback).slice(0, 10));
  const written = [];
  const write = (item) => { written.push(`items/${item.id}.json`); if (!opts.dryRun) { mkdirSync(itemsDir, { recursive: true }); writeFileSync(join(itemsDir, `${item.id}.json`), JSON.stringify(item, null, 1) + "\n"); } };

  // dictionary words
  for (const { r } of sheets.words) {
    const term = get(r, "term"); if (!term) { report.skipped.push("a dictionary row with no term"); continue; }
    const rec = await resolveMedia(get(r, "recording"), `word "${term}" recording`);
    const media = await resolveMedia(get(r, "mediaAssets"), `word "${term}" media`);
    const samples = []; const forms = [];
    for (const ref of split(get(r, "samples"))) {
      const p = paraIndex.get(ref); if (!p) { report.unresolved.push(`word "${term}" sample sentence: ${ref}`); continue; }
      const pr = await resolveMedia(get(p, "recording"), `word "${term}" sample sentence recording`);
      samples.push({ text: get(p, "sampleSentence"), audio: pr[0]?.path || null });
    }
    for (const ref of split(get(r, "forms"))) {
      const p = paraIndex.get(ref); if (!p) { report.unresolved.push(`word "${term}" word form: ${ref}`); continue; }
      const pr = await resolveMedia(get(p, "recording"), `word "${term}" word form recording`);
      forms.push({ term: get(p, "term"), translation: split(get(p, "translation")), definition: text(get(p, "definition")), pronunciation: text(get(p, "pronunciation")), audio: pr[0]?.path || null });
    }
    const acc = accessFor(r, [...rec, ...media].map((m) => m.protocols));
    write({
      id: `mk-w-${refId(r, term + get(r, "language"))}`, kind: "entry", term, language: get(r, "language") || null, wordType: get(r, "wordType") || null,
      alternateSpelling: split(get(r, "alternateSpelling")), translations: split(get(r, "translation")), definition: text(get(r, "definition")),
      pronunciation: text(get(r, "pronunciation")), wordOrigin: get(r, "wordOrigin") || null, source: get(r, "source") || null, keywords: split(get(r, "keywords")),
      audio: rec[0]?.path || null, samples, forms, media: media.map(({ kind, path, name }) => ({ kind, path, name })),
      credit: { contributors: split(get(r, "contributor")) }, access: acc.level, protocols: acc.protocols, sharing: acc.sharing, localContexts: labels(r),
      consent: null, from: from(r, "dictionary word"), imported: date,
    });
    report.words++;
  }

  // digital heritage items
  for (const { r } of sheets.items) {
    const title = get(r, "title"); if (!title) { report.skipped.push("a digital heritage row with no title"); continue; }
    const media = await resolveMedia(get(r, "mediaAssets"), `item "${title}" media`);
    const transcription = text(get(r, "transcription")) || media.map((m) => m.transcription).find(Boolean) || "";
    const acc = accessFor(r, media.map((m) => m.protocols));
    write({
      id: `mk-i-${refId(r, title + get(r, "identifier"))}`, kind: media.some((m) => m.kind === "audio" || m.kind === "video") ? "recording" : transcription ? "text" : "item",
      title, identifier: get(r, "identifier") || null, description: text(get(r, "description")), summary: get(r, "summary") || null,
      date: get(r, "date") || null, dateDescription: get(r, "dateDescription") || null, language: get(r, "language") || null,
      keywords: split(get(r, "keywords")), category: split(get(r, "category")), subject: split(get(r, "subject")), people: split(get(r, "people")),
      transcription, culturalNarrative: text(get(r, "narrative")), traditionalKnowledge: text(get(r, "knowledge")),
      media: media.map(({ kind, path, name }) => ({ kind, path, name })), source: get(r, "source") || null,
      rights: { usage: get(r, "rights") || null, statements: split(get(r, "rightsStatements")), license: get(r, "license") || null },
      credit: { creators: split(get(r, "creator")), contributors: split(get(r, "contributor")) }, access: acc.level, protocols: acc.protocols, sharing: acc.sharing,
      localContexts: labels(r), consent: null, from: from(r, "digital heritage"), imported: date,
    });
    report.items++;
  }

  const list = [...new Set([...(pack.items || []), ...written])].sort();
  if (!opts.dryRun && written.length) writeFileSync(packPath, JSON.stringify({ ...pack, items: list }, null, 1) + "\n");
  report.written = written.length;
  return report;
}

export function printReport(rep, dry) {
  const out = [];
  out.push(`${dry ? "Would import" : "Imported"} ${rep.words} dictionary words and ${rep.items} digital heritage items (${rep.files} files copied).`);
  const ps = Object.entries(rep.protocols);
  if (ps.length) out.push(`Cultural protocols found (map them with --map "name=level"; unmapped ones stay closed to everyone but the steward):\n${ps.map(([p, n]) => `  ${p}: ${n}`).join("\n")}`);
  if (rep.notes.length) out.push(`Set to a closed level:\n${rep.notes.slice(0, 15).map((n) => `  ${n}`).join("\n")}${rep.notes.length > 15 ? `\n  ... and ${rep.notes.length - 15} more` : ""}`);
  if (rep.unresolved.length) out.push(`Could not find:\n${rep.unresolved.slice(0, 15).map((n) => `  ${n}`).join("\n")}${rep.unresolved.length > 15 ? `\n  ... and ${rep.unresolved.length - 15} more` : ""}`);
  if (rep.unknownColumns.length) out.push(`Columns not read: ${rep.unknownColumns.join(", ")}`);
  if (rep.skipped.length) out.push(`Skipped:\n${rep.skipped.slice(0, 10).map((n) => `  ${n}`).join("\n")}`);
  out.push("Every item has consent: null. None may be used to train or test a model until its speaker agrees.");
  return out.join("\n\n");
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const args = process.argv.slice(2), pos = [], opts = { map: {} };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--map") { const [k, ...v] = (args[++i] || "").split("="); opts.map[k.trim()] = v.join("=").trim(); }
    else if (a === "--default-access") opts.defaultAccess = args[++i];
    else if (a === "--multi") opts.multi = args[++i];
    else if (a === "--dry-run") opts.dryRun = true;
    else pos.push(a);
  }
  if (pos.length !== 2) { console.error('Usage: node local/import-mukurtu.mjs <export.zip | folder> <pack folder> [--map "Protocol=level"] [--default-access level] [--multi ";"] [--dry-run]'); process.exit(2); }
  try { console.log(printReport(await importMukurtu(pos[0], pos[1], opts), opts.dryRun)); }
  catch (e) { console.error(`ERROR  ${e.message}`); process.exit(1); }
}
