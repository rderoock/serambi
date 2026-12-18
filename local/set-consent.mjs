#!/usr/bin/env node
// Records what the speakers of imported items agreed to (docs/PACK-ARCHIVE.md). Imports always arrive with
// consent: null; this is how the community fills it in, after it has asked.
//   node local/set-consent.mjs <pack folder> <item id ... | --all> --speakers "SP1,SP2" --by "who asked" [--date YYYY-MM-DD]
//        [--improve] [--document] [--train] [--share] [--access level] [--dry-run]
//   node local/set-consent.mjs <pack folder> <item id ... | --all> --withdraw --by "who recorded it" [--date YYYY-MM-DD]
//
// An item with participants (an ELAN recording lists them) can only be given consent by naming every one of them
// in --speakers, because a recording is used whole or not at all. Each flag is one thing the speakers agreed to:
//   --improve   their recordings and corrections may be used to test and improve the tool
//   --document  the recordings may be kept as language documentation
//   --train     they may be used to train a language model on the community's own computer
//   --share     the material may leave the project
// A flag left out is recorded as not agreed. --withdraw records every one as withdrawn and keeps the date.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadPack, parseArgs, readItem } from "./pack-io.mjs";

export function setConsent(packDir, ids, opts = {}) {
  const pack = loadPack(packDir), paths = pack.items || [];
  const chosen = opts.all ? paths : ids.map((id) => { const p = `items/${id}.json`; if (!paths.includes(p)) throw new Error(`no item "${id}" in ${packDir}`); return p; });
  if (!chosen.length) throw new Error("no items chosen");
  if (!opts.by) throw new Error('say who asked, with --by "name"');
  const date = opts.date || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("--date must look like 2027-01-31");
  const named = (opts.speakers || "").split(",").map((s) => s.trim()).filter(Boolean);
  const changes = [];
  for (const path of chosen) {
    const it = readItem(packDir, path);
    if (opts.withdraw) {
      it.consent = { improve: false, document: false, train: false, share: false, withdrawn: date, by: opts.by };
    } else {
      const missing = (it.speakers || []).filter((s) => !named.includes(s));
      if (missing.length) throw new Error(`${it.id} has participants who are not named in --speakers: ${missing.join(", ")}. Consent has to come from everyone on the recording.`);
      if (!named.length && !(it.speakers || []).length) throw new Error(`${it.id} lists no participants, so say who agreed with --speakers`);
      it.consent = { improve: !!opts.improve, document: !!opts.document, train: !!opts.train, share: !!opts.share, speakers: named, by: opts.by, date };
      if (opts.train && !opts.improve) it.consent.improve = false;
    }
    if (opts.access) it.access = opts.access;
    changes.push({ path, it });
  }
  if (!opts.dryRun) for (const { path, it } of changes) writeFileSync(join(packDir, path), JSON.stringify(it, null, 1) + "\n");
  return changes.map((c) => c.it.id);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    const { pos, opts } = parseArgs(process.argv.slice(2), { all: "flag", speakers: "value", by: "value", date: "value", improve: "flag", document: "flag", train: "flag", share: "flag", withdraw: "flag", access: "value", dryRun: "flag" });
    if (pos.length < 1 || (!opts.all && pos.length < 2)) throw Object.assign(new Error('Usage: node local/set-consent.mjs <pack folder> <item id ... | --all> --speakers "A,B" --by "name" [--improve] [--document] [--train] [--share] [--withdraw] [--date YYYY-MM-DD] [--access level] [--dry-run]'), { usage: true });
    const done = setConsent(pos[0], pos.slice(1), opts);
    console.log(`${opts.dryRun ? "Would record" : "Recorded"} ${opts.withdraw ? "withdrawal" : "consent"} on ${done.length} item${done.length === 1 ? "" : "s"}.`);
  } catch (e) { console.error(e.usage ? e.message : `ERROR  ${e.message}`); process.exit(e.usage ? 2 : 1); }
}
