#!/usr/bin/env node
// Writes the recordings and text a community has agreed may train a model, in the layouts speech and translation
// tools expect (docs/PACK-ARCHIVE.md):
//   node local/export-training.mjs <pack folder> <out folder> [--for-sharing] [--text-tier name] [--translation-tier name]
//                                  [--min-ms 300] [--max-ms 30000] [--language code] [--dry-run]
//
//   <out>/data/clips/*.wav + <out>/data/metadata.csv   speech: 16 kHz mono clips, one row each (the Hugging Face
//                                                       "audiofolder" layout: file_name, transcription, ...)
//   <out>/pairs.tsv                                     text: source and translation, tab separated
//   <out>/DATACARD.md                                   what is in it, what was left out and why
//
// What goes in is decided by the speakers, item by item:
//   * a scene needs `credit.checked` (the speaker heard it and confirmed it) and `credit.consent.train` true;
//   * an imported item (ELAN recording, dictionary entry) needs `consent.train` true, not withdrawn, naming every
//     participant on the recording (node local/set-consent.mjs);
//   * with --for-sharing, `share` must be true as well. Without it the data is for training on the community's own
//     computer and must not leave it.
// Anything with consent null, or consent that does not reach this far, is left out and counted in the data card.
// Speakers appear as spk01, spk02... and never by name. ELAN recordings are cut at their annotations: the text
// tiers are the top-level tiers (or those whose id contains --text-tier) and each one's translation is the
// tier under it whose id contains --translation-tier (default: "transl"). Needs ffmpeg to read recordings.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { decodePcm, haveFfmpeg, pcmMs, slice, wav } from "./audio.mjs";
import { loadPack, parseArgs, readItem, sha, slug } from "./pack-io.mjs";

const csv = (v) => { const s = String(v ?? ""); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const tsv = (v) => String(v ?? "").replace(/[\t\r\n]+/g, " ").trim();

// Does this consent let the item train a model, and why not if it does not?
export function mayTrain(consent, speakers, forSharing) {
  if (!consent) return "no consent recorded";
  if (consent.withdrawn) return "consent withdrawn";
  if (!consent.train) return "speakers did not agree to training";
  if (forSharing && !consent.share) return "speakers did not agree to share";
  const who = consent.speakers || [], missing = (speakers || []).filter((s) => !who.includes(s));
  if (missing.length) return "consent does not cover everyone on the recording";
  return null;
}

export function exportTraining(packDir, outDir, opts = {}) {
  const pack = loadPack(packDir), min = +(opts.minMs ?? 300), max = +(opts.maxMs ?? 30000);
  const rep = { clips: 0, ms: 0, pairs: 0, used: { scenes: 0, recordings: 0, entries: 0 }, left: {}, tooShort: 0, tooLong: 0, notes: [] };
  const left = (kind, why) => { const k = `${kind}: ${why}`; rep.left[k] = (rep.left[k] || 0) + 1; };
  const rows = [], pairs = [], seen = new Set(), spk = new Map();
  const speaker = (name) => { const k = `${name ?? ""}`; if (!spk.has(k)) spk.set(k, `spk${String(spk.size + 1).padStart(2, "0")}`); return spk.get(k); };
  const lang = opts.language || pack.id;
  const clipDir = join(outDir, "data", "clips");
  const addClip = (id, pcm, text, translation, who, source) => {
    const ms = pcmMs(pcm); if (ms < min) { rep.tooShort++; return; } if (ms > max) { rep.tooLong++; return; }
    if (!text) return;
    const file = `clips/${id}.wav`;
    if (!opts.dryRun) { mkdirSync(clipDir, { recursive: true }); writeFileSync(join(outDir, "data", file), wav(pcm)); }
    rows.push([file, text, translation || "", speaker(who), lang, source, (ms / 1000).toFixed(2)]); rep.clips++; rep.ms += ms;
  };
  const addPair = (a, b) => { const x = tsv(a), y = tsv(b), k = x + "\t" + y; if (x && y && !seen.has(k)) { seen.add(k); pairs.push([x, y]); } };
  const needAudio = () => { if (!haveFfmpeg()) throw new Error("ffmpeg is needed to read recordings; install it and run this again"); };

  // scenes the speaker has heard and agreed to
  for (const p of [...(pack.scenes || [])]) {
    const sc = JSON.parse(readFileSync(join(packDir, p), "utf8")), c = sc.credit?.consent;
    if (!sc.credit?.checked) { left("scene", "not yet confirmed by the speaker"); continue; }
    const why = mayTrain(c, [], opts.forSharing); if (why) { left("scene", why); continue; }
    rep.used.scenes++;
    const who = Object.fromEntries((sc.speakers || []).map((s) => [s.id, sc.credit?.told || s.name || s.id]));
    for (const [i, t] of (sc.turns || []).entries()) {
      addPair(t.text, t.translation);
      if (t.audio && existsSync(join(packDir, t.audio))) { needAudio(); addClip(`${slug(sc.id)}-${i + 1}`, decodePcm(join(packDir, t.audio)), tsv(t.text), tsv(t.translation), who[t.speaker] || t.speaker, `scene ${sc.id}`); }
    }
  }

  for (const p of pack.items || []) {
    const it = readItem(packDir, p);
    const why = mayTrain(it.consent, it.speakers, opts.forSharing);
    if (why) { left(it.kind === "entry" ? "dictionary entry" : "recording", why); continue; }
    if (it.kind === "entry") {
      rep.used.entries++;
      for (const s of it.samples || []) addPair(s.text, s.translation);
      if (it.audio && existsSync(join(packDir, it.audio)) && it.term) { needAudio(); addClip(`${slug(it.id)}`, decodePcm(join(packDir, it.audio)), it.term, (it.translations || []).join("; "), (it.credit?.contributors || [])[0] ?? it.id, `entry ${it.id}`); }
      if (it.translations?.length && it.term) addPair(it.term, it.translations.join("; "));
      continue;
    }
    if (!it.transcript?.tiers) { left("recording", "has no transcript"); continue; }
    rep.used.recordings++;
    const tiers = it.transcript.tiers, byId = Object.fromEntries(tiers.map((t) => [t.id, t]));
    const isText = (t) => (opts.textTier ? t.id.toLowerCase().includes(opts.textTier.toLowerCase()) : !t.parent) && t.annotations.some((a) => a.value && !a.ref);
    const transKey = (opts.translationTier || "transl").toLowerCase();
    const media = (it.media || []).find((m) => m.kind === "audio" || m.kind === "video");
    let pcm = null;
    for (const t of tiers.filter(isText)) {
      const trans = tiers.find((x) => x.parent === t.id && x.id.toLowerCase().includes(transKey));
      const tmap = trans ? Object.fromEntries(trans.annotations.filter((a) => a.ref).map((a) => [a.ref, a.value])) : {};
      for (const a of t.annotations) {
        if (!a.value?.trim() || a.start == null || a.end == null) continue;
        addPair(a.value, tmap[a.id]);
        if (!media) continue;
        if (!pcm) { needAudio(); pcm = decodePcm(join(packDir, media.path)); }
        addClip(`${slug(it.id)}-${slug(a.id)}`, slice(pcm, a.start, a.end), tsv(a.value), tsv(tmap[a.id]), t.participant || t.id, `recording ${it.id}`);
      }
    }
    if (!media) rep.notes.push(`${it.id}: no audio or video file, so only its text was used`);
  }

  rep.pairs = pairs.length;
  if (!opts.dryRun) {
    mkdirSync(join(outDir, "data"), { recursive: true });
    writeFileSync(join(outDir, "data", "metadata.csv"), ["file_name,transcription,translation,speaker,language,source,seconds", ...rows.map((r) => r.map(csv).join(","))].join("\n") + "\n");
    writeFileSync(join(outDir, "pairs.tsv"), ["source\ttarget", ...pairs.map((r) => r.join("\t"))].join("\n") + "\n");
    writeFileSync(join(outDir, "DATACARD.md"), dataCard(pack, rep, opts, spk.size));
  }
  return rep;
}

function dataCard(pack, r, opts, speakers) {
  const hrs = (r.ms / 3600000).toFixed(2), left = Object.entries(r.left);
  return `# Training data from the ${pack.name || pack.id} language pack

Written ${new Date().toISOString().slice(0, 10)} by local/export-training.mjs.

${opts.forSharing ? "Every item here has speaker agreement to share as well as to train." : "For training on the community's own computer. Speakers agreed to training, not to this data leaving it."}

- Speech clips: ${r.clips} (${hrs} hours) from ${speakers} speaker${speakers === 1 ? "" : "s"}, listed in data/metadata.csv. Speakers are numbered spk01, spk02, and never named.
- Sentence pairs: ${r.pairs} in pairs.tsv.
- Taken from: ${r.used.scenes} confirmed scenes, ${r.used.recordings} transcribed recordings, ${r.used.entries} dictionary entries.
- Clips left out for length: ${r.tooShort} under ${opts.minMs ?? 300} ms, ${r.tooLong} over ${opts.maxMs ?? 30000} ms.

Left out because the speakers have not agreed, or the agreement does not cover it:

${left.length ? left.map(([k, n]) => `- ${n} ${k}`).join("\n") : "- nothing"}

Consent is recorded per item in the pack (consent, and credit.consent on scenes). If a speaker withdraws, delete this folder and write it again.
`;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    const { pos, opts } = parseArgs(process.argv.slice(2), { forSharing: "flag", textTier: "value", translationTier: "value", minMs: "value", maxMs: "value", language: "value", dryRun: "flag" });
    if (pos.length !== 2) throw Object.assign(new Error('Usage: node local/export-training.mjs <pack folder> <out folder> [--for-sharing] [--text-tier name] [--translation-tier name] [--min-ms 300] [--max-ms 30000] [--language code] [--dry-run]'), { usage: true });
    const r = exportTraining(pos[0], pos[1], opts);
    console.log(`${opts.dryRun ? "Would write" : "Wrote"} ${r.clips} clips (${(r.ms / 3600000).toFixed(2)} h) and ${r.pairs} sentence pairs to ${pos[1]}.`);
    for (const [k, n] of Object.entries(r.left)) console.log(`  left out: ${n} ${k}`);
    for (const n of r.notes) console.log(`  note: ${n}`);
    if (!r.clips && !r.pairs) console.log("Nothing has speaker agreement for training yet. Record it with node local/set-consent.mjs.");
  } catch (e) { console.error(e.usage ? e.message : `ERROR  ${e.message}`); process.exit(e.usage ? 2 : 1); }
}
