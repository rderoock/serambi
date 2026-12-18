#!/usr/bin/env node
// Brings ELAN annotation files (.eaf) into a language pack as items (docs/PACK-ARCHIVE.md):
//   node local/import-elan.mjs <file.eaf | folder | zip> <pack folder> [--default-access level] [--language "name"] [--dry-run]
//
// Each .eaf becomes one item, items/el-<name>-<hash>.json, of kind "recording". The item carries the whole
// transcript as it stands in ELAN: tiers with their participants, annotators and parent tier, linguistic types,
// controlled vocabularies, and every annotation with its start and end in milliseconds. A tier that refers to
// another (a translation or gloss tier) keeps its link to the annotation it describes. The media file the .eaf
// names is copied into the pack when it is in the source, next to the .eaf or anywhere inside it.
//
// ELAN says who spoke, not what they agreed to, so every item comes in with consent: null (no model may use it)
// and the closed access level "restricted" unless --default-access names another. Running it again on the same
// file updates the transcript and keeps the consent, access and credit the community already set on the item.
// node local/export-elan.mjs writes an item back out as an .eaf.
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseXml, kid, kids, textOf } from "../engine/xml.js";
import { addToPack, extOf, fileFinder, kindOfFile, list, loadPack, parseArgs, placeFile, readSource, sha, slug, writeItem } from "./pack-io.mjs";

const num = (s) => (s === undefined || s === "" ? null : Number(s));
const nfc = (s) => String(s ?? "").normalize("NFC");

export function parseEaf(xml) {
  const root = parseXml(xml);
  if (root.name !== "ANNOTATION_DOCUMENT") throw new Error(`not an ELAN file (root element is <${root.name}>)`);
  const header = kid(root, "HEADER");
  const mediaRefs = kids(header, "MEDIA_DESCRIPTOR").map((m) => ({ url: m.attrs.MEDIA_URL || "", relative: m.attrs.RELATIVE_MEDIA_URL || "", mime: m.attrs.MIME_TYPE || "" }));
  if (header?.attrs.MEDIA_FILE) mediaRefs.push({ url: header.attrs.MEDIA_FILE, relative: "", mime: "" });
  const unit = header?.attrs.TIME_UNITS || "milliseconds";
  if (unit !== "milliseconds") throw new Error(`time units are ${unit}; ELAN itself supports only milliseconds`);

  // Time slots, in order. A slot without a value is interpolated between the slots around it.
  const slots = kids(kid(root, "TIME_ORDER"), "TIME_SLOT").map((s) => ({ id: s.attrs.TIME_SLOT_ID, value: num(s.attrs.TIME_VALUE) }));
  const at = Object.create(null), unaligned = new Set();
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].value !== null) { at[slots[i].id] = slots[i].value; continue; }
    let a = i - 1; while (a >= 0 && slots[a].value === null) a--;
    let b = i + 1; while (b < slots.length && slots[b].value === null) b++;
    const lo = a >= 0 ? slots[a].value : null, hi = b < slots.length ? slots[b].value : null;
    const v = lo === null ? hi : hi === null ? lo : lo + ((hi - lo) * (i - a)) / (b - a);
    at[slots[i].id] = v === null ? null : Math.round(v); unaligned.add(slots[i].id);
  }

  const linguisticTypes = kids(root, "LINGUISTIC_TYPE").map((t) => ({
    id: t.attrs.LINGUISTIC_TYPE_ID, constraints: t.attrs.CONSTRAINTS || null, timeAlignable: t.attrs.TIME_ALIGNABLE ? t.attrs.TIME_ALIGNABLE === "true" : null,
    vocabulary: t.attrs.CONTROLLED_VOCABULARY_REF || null,
  }));
  const vocabularies = kids(root, "CONTROLLED_VOCABULARY").map((v) => ({
    id: v.attrs.CV_ID, description: kids(v, "DESCRIPTION").map(textOf).join(" ") || null,
    entries: kids(v, "CV_ENTRY_ML").map((e) => ({ id: e.attrs.CVE_ID, value: textOf(kid(e, "CVE_VALUE")), description: e.attrs.DESCRIPTION || kid(e, "CVE_VALUE")?.attrs.DESCRIPTION || null })),
  }));

  const byId = Object.create(null), tiers = []; let approx = 0, annotations = 0;
  for (const t of kids(root, "TIER")) {
    const tier = {
      id: nfc(t.attrs.TIER_ID), type: t.attrs.LINGUISTIC_TYPE_REF || null, participant: nfc(t.attrs.PARTICIPANT) || null, annotator: nfc(t.attrs.ANNOTATOR) || null,
      parent: t.attrs.PARENT_REF ? nfc(t.attrs.PARENT_REF) : null, locale: t.attrs.DEFAULT_LOCALE || null, annotations: [],
    };
    for (const a of kids(t, "ANNOTATION")) {
      const al = kid(a, "ALIGNABLE_ANNOTATION"), rf = kid(a, "REF_ANNOTATION");
      if (al) {
        const r1 = al.attrs.TIME_SLOT_REF1, r2 = al.attrs.TIME_SLOT_REF2;
        const x = { id: al.attrs.ANNOTATION_ID, start: at[r1] ?? null, end: at[r2] ?? null, value: nfc(textOf(kid(al, "ANNOTATION_VALUE"))) };
        if (unaligned.has(r1) || unaligned.has(r2)) { x.approx = true; approx++; }
        tier.annotations.push(x); byId[x.id] = x;
      } else if (rf) {
        const x = { id: rf.attrs.ANNOTATION_ID, ref: rf.attrs.ANNOTATION_REF, value: nfc(textOf(kid(rf, "ANNOTATION_VALUE"))) };
        if (rf.attrs.PREVIOUS_ANNOTATION) x.previous = rf.attrs.PREVIOUS_ANNOTATION;
        tier.annotations.push(x); byId[x.id] = x;
      } else continue;
      annotations++;
    }
    tiers.push(tier);
  }
  // A referring annotation takes the time of the annotation it describes.
  for (const x of Object.values(byId)) if (x.ref) {
    let p = x, hops = 0; while (p && p.ref && hops++ < 50) p = byId[p.ref];
    if (p && p.start !== undefined) { x.start = p.start; x.end = p.end; }
  }
  const ids = new Set(tiers.map((t) => t.id));
  for (const t of tiers) if (t.parent && !ids.has(t.parent)) throw new Error(`tier "${t.id}" names a parent tier that is not in the file: ${t.parent}`);
  return { author: root.attrs.AUTHOR || null, date: root.attrs.DATE || null, version: root.attrs.VERSION || root.attrs.FORMAT || null, mediaRefs, tiers, linguisticTypes, vocabularies, approx, annotations };
}

export async function importElan(src, packDir, opts = {}) {
  const date = opts.date || new Date().toISOString().slice(0, 10), pack = loadPack(packDir);
  const files = await readSource(src), find = fileFinder(files);
  const report = { items: 0, annotations: 0, tiers: 0, files: 0, approx: 0, unresolved: [], skipped: [], kept: [], changed: [], speakers: new Set(), notes: [] };
  const written = [];
  const eafs = [...files.keys()].filter((p) => /\.eaf$/i.test(p)).sort();
  if (!eafs.length) throw new Error("no .eaf files found in " + src);
  for (const path of eafs) {
    let doc; try { doc = parseEaf((await files.get(path)()).toString("utf8")); } catch (e) { report.skipped.push(`${path}: ${e.message}`); continue; }
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    const name = basename(path).replace(/\.eaf$/i, "");
    const id = `el-${slug(name)}-${sha(path).slice(0, 6)}`;
    // media: the first descriptor that can be found, relative path first
    const media = [], seen = new Set();
    for (const m of doc.mediaRefs) {
      const found = (m.relative && find(m.relative, dir)) || (m.url && find(m.url, dir));
      if (!found) { report.unresolved.push(`${path}: media ${m.relative || m.url}`); continue; }
      if (seen.has(found)) continue; seen.add(found);
      const kind = kindOfFile(found);
      media.push({ kind, path: placeFile(packDir, await files.get(found)(), found, kind, "el", opts.dryRun), name: basename(found) });
      report.files++;
    }
    const speakers = [...new Set(doc.tiers.map((t) => t.participant).filter(Boolean))];
    speakers.forEach((s) => report.speakers.add(s));
    const prev = existsSync(join(packDir, "items", `${id}.json`)) ? JSON.parse(readFileSync(join(packDir, "items", `${id}.json`), "utf8")) : null;
    const item = {
      id, kind: "recording", title: name, language: opts.language || prev?.language || null, media, speakers,
      transcript: { format: "elan", version: doc.version, author: doc.author, date: doc.date, mediaRefs: doc.mediaRefs, tiers: doc.tiers, linguisticTypes: doc.linguisticTypes, vocabularies: doc.vocabularies },
      credit: prev?.credit || { annotators: [...new Set(doc.tiers.map((t) => t.annotator).filter(Boolean))] },
      access: prev?.access || opts.defaultAccess || "restricted", protocols: prev?.protocols || [], sharing: prev?.sharing ?? null,
      localContexts: prev?.localContexts || { projects: [], labels: [] }, consent: prev?.consent ?? null,
      from: { system: "elan", file: path, author: doc.author, date: doc.date }, imported: prev?.imported || date,
    };
    if (prev) {
      report.kept.push(path);
      if (JSON.stringify(prev.transcript?.tiers) !== JSON.stringify(item.transcript.tiers) && (prev.consent || prev.credit?.checked)) report.changed.push(`${name}: the transcript changed after consent or a check was recorded. Ask the speaker to hear it again.`);
    }
    written.push(writeItem(packDir, item, opts.dryRun));
    report.items++; report.annotations += doc.annotations; report.tiers += doc.tiers.length; report.approx += doc.approx;
  }
  addToPack(packDir, pack, written, opts.dryRun);
  report.speakers = [...report.speakers];
  return report;
}

export function printReport(r, dry) {
  const out = [`${dry ? "Would import" : "Imported"} ${r.items} ELAN file${r.items === 1 ? "" : "s"}: ${r.tiers} tiers, ${r.annotations} annotations, ${r.files} media file${r.files === 1 ? "" : "s"} copied.`];
  if (r.speakers.length) out.push(`Participants named in the tiers (their names are copied as written): ${r.speakers.join(", ")}`);
  if (r.approx) out.push(`${r.approx} annotation${r.approx > 1 ? "s sit" : " sits"} on time slots with no time in the file. Their times are estimated between neighbouring slots and marked "approx".`);
  if (r.unresolved.length) out.push(`Media not found in the source (the transcript came in without it):\n${list(r.unresolved)}`);
  if (r.changed.length) out.push(`Needs a second look:\n${list(r.changed)}`);
  if (r.skipped.length) out.push(`Skipped:\n${list(r.skipped)}`);
  out.push("New items have consent: null and access restricted. None may be used to train or test a model until its speaker agrees: node local/set-consent.mjs");
  return out.join("\n\n");
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    const { pos, opts } = parseArgs(process.argv.slice(2), { defaultAccess: "value", language: "value", dryRun: "flag" });
    if (pos.length !== 2) throw Object.assign(new Error('Usage: node local/import-elan.mjs <file.eaf | folder | zip> <pack folder> [--default-access level] [--language "name"] [--dry-run]'), { usage: true });
    console.log(printReport(await importElan(pos[0], pos[1], opts), opts.dryRun));
  } catch (e) { console.error(e.usage ? e.message : `ERROR  ${e.message}`); process.exit(e.usage ? 2 : 1); }
}
