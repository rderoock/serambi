#!/usr/bin/env node
// Writes an ELAN file (.eaf) from a pack, so a transcript can be opened, checked and corrected in ELAN:
//   node local/export-elan.mjs <pack folder> <item or scene id> <out folder> [--no-media]
//
// An item that came from ELAN goes back out with its tiers, parent tiers, linguistic types and controlled
// vocabularies as they were. A scene (a recorded conversation) goes out as one tier per speaker with a
// translation tier under each, and its recordings are joined into one WAV so ELAN has a single timeline.
// Recordings are decoded with ffmpeg for that. The file is written to EAF 2.7, which later ELAN versions open.
// Written from the format description; not yet opened in ELAN itself.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { esc } from "../engine/xml.js";
import { decodePcm, haveFfmpeg, pcmMs, silence, wav } from "./audio.mjs";
import { extOf, loadPack, parseArgs, readItem, safeName } from "./pack-io.mjs";

const MIME = { wav: "audio/x-wav", mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", oga: "audio/ogg", flac: "audio/flac", webm: "audio/webm", opus: "audio/ogg",
  mp4: "video/mp4", mov: "video/quicktime", m4v: "video/mp4", mkv: "video/x-matroska", mpg: "video/mpeg", mpeg: "video/mpeg", avi: "video/avi" };
const CONSTRAINTS = [
  ["Time_Subdivision", "Time subdivision of parent annotation's time interval, no time gaps allowed within this interval"],
  ["Symbolic_Subdivision", "Symbolic subdivision of a parent annotation. Annotations refering to the same parent are ordered"],
  ["Symbolic_Association", "1-1 association with a parent annotation"],
  ["Included_In", "Time alignable annotations within the parent annotation's time interval, gaps are allowed"],
];

// transcript: { author, tiers, linguisticTypes, vocabularies }, media: [{ name, mime }]
export function writeEaf(tr, media = [], now = new Date()) {
  const lts = [...(tr.linguisticTypes || [])];
  for (const t of tr.tiers) if (t.type && !lts.some((l) => l.id === t.type)) lts.push({ id: t.type, constraints: t.parent ? "Symbolic_Association" : null, timeAlignable: !t.parent });
  if (tr.tiers.some((t) => !t.type) && !lts.some((l) => l.id === "default-lt")) lts.push({ id: "default-lt", constraints: null, timeAlignable: true });
  const times = [...new Set(tr.tiers.flatMap((t) => t.annotations).filter((a) => !a.ref && a.start !== null && a.start !== undefined).flatMap((a) => [a.start, a.end]).filter((v) => v !== null && v !== undefined))].sort((a, b) => a - b);
  const slotOf = new Map(times.map((v, i) => [v, `ts${i + 1}`]));
  const used = new Set(tr.tiers.flatMap((t) => t.annotations.map((a) => a.id).filter(Boolean)));
  let seq = 0; const fresh = () => { let id; do id = `a${++seq}`; while (used.has(id)); used.add(id); return id; };
  let loose = times.length; const looseSlots = [];
  const slotFor = (v) => { if (v !== null && v !== undefined) return slotOf.get(v); const id = `ts${++loose}`; looseSlots.push(id); return id; };
  const locales = [...new Set(tr.tiers.map((t) => t.locale).filter(Boolean))];

  const o = [];
  o.push('<?xml version="1.0" encoding="UTF-8"?>');
  o.push(`<ANNOTATION_DOCUMENT AUTHOR="${esc(tr.author || "")}" DATE="${now.toISOString().replace(/\.\d+Z$/, "+00:00")}" FORMAT="2.7" VERSION="2.7" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.mpi.nl/tools/elan/EAFv2.7.xsd">`);
  o.push('  <HEADER MEDIA_FILE="" TIME_UNITS="milliseconds">');
  for (const m of media) o.push(`    <MEDIA_DESCRIPTOR MEDIA_URL="${esc(encodeURI(`file:///${m.name}`))}" MIME_TYPE="${esc(m.mime)}" RELATIVE_MEDIA_URL="${esc(`./${m.name}`)}"/>`);
  const headerAt = o.length;
  o.push("  </HEADER>");
  const body = [];
  for (const t of tr.tiers) {
    const a = [`TIER_ID="${esc(t.id)}"`, `LINGUISTIC_TYPE_REF="${esc(t.type || "default-lt")}"`];
    if (t.participant) a.push(`PARTICIPANT="${esc(t.participant)}"`);
    if (t.annotator) a.push(`ANNOTATOR="${esc(t.annotator)}"`);
    if (t.parent) a.push(`PARENT_REF="${esc(t.parent)}"`);
    if (t.locale) a.push(`DEFAULT_LOCALE="${esc(t.locale)}"`);
    body.push(`  <TIER ${a.join(" ")}>`);
    for (const x of t.annotations) {
      const id = x.id || fresh();
      if (x.ref) body.push(`    <ANNOTATION>\n      <REF_ANNOTATION ANNOTATION_ID="${esc(id)}" ANNOTATION_REF="${esc(x.ref)}"${x.previous ? ` PREVIOUS_ANNOTATION="${esc(x.previous)}"` : ""}>\n        <ANNOTATION_VALUE>${esc(x.value)}</ANNOTATION_VALUE>\n      </REF_ANNOTATION>\n    </ANNOTATION>`);
      else body.push(`    <ANNOTATION>\n      <ALIGNABLE_ANNOTATION ANNOTATION_ID="${esc(id)}" TIME_SLOT_REF1="${slotFor(x.start)}" TIME_SLOT_REF2="${slotFor(x.end)}">\n        <ANNOTATION_VALUE>${esc(x.value)}</ANNOTATION_VALUE>\n      </ALIGNABLE_ANNOTATION>\n    </ANNOTATION>`);
    }
    body.push("  </TIER>");
  }
  // ELAN numbers new annotations from this property, so it must be at least the highest a<number> already used
  const lastUsed = Math.max(0, ...[...used].map((i) => (/^a(\d+)$/.exec(i) || [0, 0])[1] | 0));
  o.splice(headerAt, 0, `    <PROPERTY NAME="lastUsedAnnotationId">${lastUsed}</PROPERTY>`);
  o.push("  <TIME_ORDER>");
  for (const [v, id] of slotOf) o.push(`    <TIME_SLOT TIME_SLOT_ID="${id}" TIME_VALUE="${v}"/>`);
  for (const id of looseSlots) o.push(`    <TIME_SLOT TIME_SLOT_ID="${id}"/>`);
  o.push("  </TIME_ORDER>", ...body);
  for (const l of lts) {
    const a = [`LINGUISTIC_TYPE_ID="${esc(l.id)}"`, `GRAPHIC_REFERENCES="false"`];
    if (l.timeAlignable !== null && l.timeAlignable !== undefined) a.push(`TIME_ALIGNABLE="${l.timeAlignable}"`);
    if (l.constraints) a.push(`CONSTRAINTS="${esc(l.constraints)}"`);
    if (l.vocabulary) a.push(`CONTROLLED_VOCABULARY_REF="${esc(l.vocabulary)}"`);
    o.push(`  <LINGUISTIC_TYPE ${a.join(" ")}/>`);
  }
  for (const c of locales) o.push(`  <LOCALE LANGUAGE_CODE="${esc(c)}"/>`);
  for (const [s, d] of CONSTRAINTS) o.push(`  <CONSTRAINT DESCRIPTION="${esc(d)}" STEREOTYPE="${s}"/>`);
  for (const v of tr.vocabularies || []) {
    o.push(`  <CONTROLLED_VOCABULARY CV_ID="${esc(v.id)}">`);
    if (v.description) o.push(`    <DESCRIPTION LANG_REF="und">${esc(v.description)}</DESCRIPTION>`);
    for (const e of v.entries) o.push(`    <CV_ENTRY_ML CVE_ID="${esc(e.id)}">\n      <CVE_VALUE LANG_REF="und"${e.description ? ` DESCRIPTION="${esc(e.description)}"` : ""}>${esc(e.value)}</CVE_VALUE>\n    </CV_ENTRY_ML>`);
    o.push("  </CONTROLLED_VOCABULARY>");
  }
  o.push("</ANNOTATION_DOCUMENT>");
  return o.join("\n") + "\n";
}

// A scene as a transcript on one timeline. Lines with no recording get a second of silence.
export function sceneTranscript(scene, packDir, { decode = decodePcm } = {}) {
  const parts = [], tiers = new Map(); let t = 0, n = 0;
  const cast = new Map((scene.speakers || []).map((s) => [s.id, s.name || s.id]));
  const tierId = (sp) => `${cast.get(sp) || sp}`;
  for (const sp of cast.keys()) { tiers.set(sp, { id: tierId(sp), type: "transcription", participant: cast.get(sp), annotator: null, parent: null, locale: null, annotations: [] }); }
  const trans = new Map();
  for (const sp of cast.keys()) trans.set(sp, { id: `${tierId(sp)} translation`, type: "translation", participant: cast.get(sp), annotator: null, parent: tierId(sp), locale: null, annotations: [] });
  for (const turn of scene.turns || []) {
    const pcm = turn.audio && existsSync(join(packDir, turn.audio)) ? decode(join(packDir, turn.audio)) : silence(1000);
    const ms = pcmMs(pcm), id = `a${++n}`;
    if (!tiers.has(turn.speaker)) { cast.set(turn.speaker, turn.speaker); tiers.set(turn.speaker, { id: turn.speaker, type: "transcription", participant: turn.speaker, annotator: null, parent: null, locale: null, annotations: [] }); trans.set(turn.speaker, { id: `${turn.speaker} translation`, type: "translation", participant: turn.speaker, annotator: null, parent: turn.speaker, locale: null, annotations: [] }); }
    tiers.get(turn.speaker).annotations.push({ id, start: t, end: t + ms, value: turn.text || "" });
    if (turn.translation) trans.get(turn.speaker).annotations.push({ id: `${id}t`, ref: id, value: turn.translation });
    parts.push(pcm); t += ms;
  }
  const out = [];
  for (const [sp, tier] of tiers) { if (tier.annotations.length) { out.push(tier); const tt = trans.get(sp); if (tt.annotations.length) out.push(tt); } }
  return {
    transcript: { author: scene.credit?.written || scene.credit?.told || "", tiers: out, vocabularies: [], linguisticTypes: [
      { id: "transcription", constraints: null, timeAlignable: true }, { id: "translation", constraints: "Symbolic_Association", timeAlignable: false }] },
    pcm: Buffer.concat(parts),
  };
}

export function exportElan(packDir, id, outDir, opts = {}) {
  const pack = loadPack(packDir); mkdirSync(outDir, { recursive: true });
  const itemPath = (pack.items || []).find((p) => p === `items/${id}.json`);
  if (itemPath) {
    const it = readItem(packDir, itemPath);
    if (!it.transcript?.tiers) throw new Error(`item ${id} has no transcript to write`);
    const media = [];
    if (!opts.noMedia) for (const m of it.media || []) if (m.kind === "audio" || m.kind === "video") {
      const name = safeName(m.name || m.path); copyFileSync(join(packDir, m.path), join(outDir, name)); media.push({ name, mime: MIME[extOf(name)] || "application/octet-stream" });
    }
    const out = join(outDir, `${safeName(it.title || id)}.eaf`); writeFileSync(out, writeEaf(it.transcript, media)); return { file: out, kind: "item", media: media.length };
  }
  const scenePath = [...(pack.scenes || []), ...(pack.samples || [])].find((p) => basename(p, ".json") === id);
  if (!scenePath) throw new Error(`no item or scene "${id}" in ${packDir}`);
  const scene = JSON.parse(readFileSync(join(packDir, scenePath), "utf8"));
  if (!haveFfmpeg()) throw new Error("ffmpeg is needed to join a scene's recordings; install it, or export an item instead");
  const { transcript, pcm } = sceneTranscript(scene, packDir);
  const base = safeName(scene.title || id), media = [];
  if (!opts.noMedia) { writeFileSync(join(outDir, `${base}.wav`), wav(pcm)); media.push({ name: `${base}.wav`, mime: "audio/x-wav" }); }
  const out = join(outDir, `${base}.eaf`); writeFileSync(out, writeEaf(transcript, media)); return { file: out, kind: "scene", media: media.length, ms: pcmMs(pcm) };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    const { pos, opts } = parseArgs(process.argv.slice(2), { noMedia: "flag" });
    if (pos.length !== 3) throw Object.assign(new Error("Usage: node local/export-elan.mjs <pack folder> <item or scene id> <out folder> [--no-media]"), { usage: true });
    const r = exportElan(pos[0], pos[1], pos[2], opts);
    console.log(`Wrote ${r.file} (${r.kind}${r.media ? `, with ${r.media} media file` : ""}). Open it in ELAN; keep the media file beside it.`);
  } catch (e) { console.error(e.usage ? e.message : `ERROR  ${e.message}`); process.exit(e.usage ? 2 : 1); }
}
