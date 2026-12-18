#!/usr/bin/env node
// Checks a language pack before anyone uses it:
//   node local/check-pack.mjs <pack id>        a pack built into the app (ids are in lang/index.js)
//   node local/check-pack.mjs <folder>         a pack as plain data (docs/PACK-FORMAT.md), e.g. packs/ms-sg
// Errors must be fixed. Warnings are things the community should decide on purpose.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKS } from "../lang/index.js";
import { packFromData } from "../lang/pack-data.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const id = process.argv[2];
const isFolder = !!id && existsSync(join(id, "pack.json"));
if (!id || (!PACKS[id] && !isFolder)) { console.error(`Usage: node local/check-pack.mjs <pack id or folder>\nPacks: ${Object.keys(PACKS).join(", ")}`); process.exit(2); }
let P, label, files = root;   // files: where recording paths are relative to
if (isFolder) {
  files = id; label = id;
  const read = (p) => JSON.parse(readFileSync(join(id, p), "utf8"));
  try { const m = read("pack.json"); P = packFromData(m, { samples: (m.samples || []).map(read), scenes: (m.scenes || []).map(read) }); }
  catch (e) { console.error(`ERROR  ${e.message}`); process.exit(1); }
} else { P = await PACKS[id].load(); label = PACKS[id].label; }
const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);
const norm = (w) => w.toLowerCase().replace(/’/g, "'");
const tokens = (t) => (t.match(/[\p{L}\p{M}'’]+(?:-[\p{L}\p{M}'’]+)*/gu) || []).map(norm);

for (const k of ["name", "learner", "styleGuide"]) if (!String(P[k] || "").trim()) err(`${k} is empty`);
if (!P.originLayers?.includes("Unknown")) err(`originLayers must include "Unknown"`);
if (!P.ladder?.length || !P.ladder.every((t) => t.tier && t.situations?.length)) err("ladder needs at least one tier with at least one situation");
const scenes = [...(P.samples?.length ? P.samples : [P.sample]), ...(P.scenes || [])].filter(Boolean);
if (!scenes.length) err("the pack has no scenes (set `sample` or add to `scenes`)");

// Anything still marked FILL IN
const left = [];
(function walk(o, path) {
  if (typeof o === "string") { if (/FILL IN/.test(o)) left.push(path); }
  else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) if (k !== "load") walk(v, `${path}.${k}`);
})(P, "pack");
if (left.length) err(`${left.length} placeholder${left.length > 1 ? "s" : ""} still say FILL IN: ${left.slice(0, 6).join(", ")}${left.length > 6 ? ", ..." : ""}`);

for (const s of scenes) {
  const where = `scene "${s.id}"`;
  const ids = new Set((s.speakers || []).map((p) => p.id));
  if (!ids.size) err(`${where}: no speakers`);
  if (!(s.turns || []).length) err(`${where}: no turns`);
  let noAudio = 0;
  for (const [i, t] of (s.turns || []).entries()) {
    if (!ids.has(t.speaker)) err(`${where}, turn ${i + 1}: speaker "${t.speaker}" is not in the cast`);
    if (!t.text?.trim()) err(`${where}, turn ${i + 1}: no text`);
    if (!t.translation?.trim()) warn(`${where}, turn ${i + 1}: no translation`);
    if (t.audio) { if (!existsSync(join(files, t.audio))) err(`${where}, turn ${i + 1}: audio file not found: ${t.audio}`); } else noAudio++;
  }
  if (noAudio && !P.voice.locales.length) warn(`${where}: ${noAudio} line${noAudio > 1 ? "s have" : " has"} no recording and the pack has no synthetic voice, so they will be silent`);
  const words = Object.fromEntries(Object.entries(s.words || {}).map(([k, v]) => [norm(k), v]));
  for (const [w, v] of Object.entries(words)) {
    if (!v.gloss) err(`${where}: "${w}" has no gloss`);
    if (v.note_audio && !existsSync(join(files, v.note_audio))) err(`${where}: "${w}" explanation audio not found: ${v.note_audio}`);
    if (v.origin && !P.originLayers.includes(v.origin.layer)) err(`${where}: "${w}" has origin layer "${v.origin.layer}", not in originLayers`);
  }
  if (s.credit && !s.credit.checked) warn(`${where}: not yet confirmed by ${s.credit.told}`);
  const used = [...new Set((s.turns || []).flatMap((t) => tokens(t.text || "")))];
  const open = used.filter((w) => !words[w]);
  if (open.length) warn(`${where}: ${open.length} of ${used.length} words have no analysis (they can't be opened): ${open.slice(0, 8).join(", ")}${open.length > 8 ? ", ..." : ""}`);
}

const c = P.charter;
if (c.status === "draft") warn(`status is "draft": every scene shows a banner until speakers review it`);
if (["speaker-reviewed", "community-approved"].includes(c.status) && !c.review) warn("status says speakers reviewed it but `review` does not say who");
if (!c.authors.length) warn("no authors named");
if (!c.sharing) warn("`sharing` is empty: nothing says what may leave the community");
if (!c.orthography) warn("`orthography` is empty");
if (c.modelWritesLanguage) warn("a model will write scenes and play parts in this language. Have a speaker read what it produces before anyone learns from it");
if (c.modelAnalyses) warn("a model will guess at roots and origins for words no one analysed. Treat them as unverified");
if (c.ask) warn("the Ask chat answers from the model's memory, not from the community");

// Items from an archive import (docs/PACK-ARCHIVE.md)
let itemCount = 0;
if (isFolder) {
  const m = JSON.parse(readFileSync(join(id, "pack.json"), "utf8"));
  const levels = new Set([...(P.access?.levels || []).map((l) => l.id), ...(Array.isArray(P.access) ? P.access.map((l) => l.id) : [])]);
  let noConsent = 0, unmapped = new Set();
  for (const path of m.items || []) {
    itemCount++;
    const full = join(id, path);
    if (!existsSync(full)) { err(`item file not found: ${path}`); continue; }
    let it; try { it = JSON.parse(readFileSync(full, "utf8")); } catch { err(`${path}: not valid JSON`); continue; }
    if (`items/${it.id}.json` !== path) err(`${path}: id "${it.id}" does not match the file name`);
    if (!["entry", "recording", "text", "item", "image", "document"].includes(it.kind)) err(`${path}: unknown kind "${it.kind}"`);
    for (const f of [it.audio, ...(it.media || []).map((x) => x.path), ...(it.samples || []).map((x) => x.audio), ...(it.forms || []).map((x) => x.audio)].filter(Boolean)) {
      if (f.startsWith("/") || f.split("/").includes("..")) err(`${path}: file path leaves the pack: ${f}`);
      else if (!existsSync(join(id, f))) err(`${path}: file not found: ${f}`);
    }
    if (!it.access) err(`${path}: no access level`);
    else if (levels.size && !levels.has(it.access) && it.access !== "restricted") unmapped.add(it.access);
    if (!it.consent) noConsent++;
    else {
      const c = it.consent, who = c.speakers || [];
      if (c.withdrawn && (c.improve || c.document || c.train || c.share)) err(`${path}: consent is marked withdrawn but still allows something`);
      if (!c.withdrawn && (c.improve || c.document || c.train || c.share)) {
        const missing = (it.speakers || []).filter((s) => !who.includes(s));
        if (missing.length) err(`${path}: consent does not cover everyone on the recording: ${missing.join(", ")}`);
        if (!c.by || !c.date) warn(`${path}: consent does not say who asked or when`);
      }
    }
    for (const t of it.transcript?.tiers || []) for (const a of t.annotations || []) if (a.start != null && a.end != null && a.end < a.start) { err(`${path}: tier "${t.id}" annotation ${a.id} ends before it starts`); break; }
  }
  if (noConsent) warn(`${noConsent} item${noConsent > 1 ? "s have" : " has"} no consent record, so none of ${noConsent > 1 ? "them" : "it"} may be used for any model`);
  if (unmapped.size) warn(`access levels not defined in this pack, so closed to everyone but the steward until added: ${[...unmapped].slice(0, 8).join(", ")}`);
}

console.log(`${label} (${id}): ${scenes.length} scene${scenes.length === 1 ? "" : "s"}${itemCount ? `, ${itemCount} items` : ""}, status ${c.status}`);
for (const e of errors) console.log(`  ERROR  ${e}`);
for (const w of warns) console.log(`  warn   ${w}`);
if (!errors.length && !warns.length) console.log("  ok");
process.exit(errors.length ? 1 : 0);
