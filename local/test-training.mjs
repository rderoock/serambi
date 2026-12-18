// Tests that training data is written only for what speakers agreed to, on invented material.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importElan } from "./import-elan.mjs";
import { exportTraining, mayTrain } from "./export-training.mjs";
import { setConsent } from "./set-consent.mjs";
import { wav, RATE, haveFfmpeg } from "./audio.mjs";

if (!haveFfmpeg()) { console.log("(ffmpeg not found: training export not tested)"); process.exit(0); }
const tmp = mkdtempSync(join(tmpdir(), "train-"));
const src = join(tmp, "src"), pack = join(tmp, "pack");
mkdirSync(src, { recursive: true }); cpSync(new URL("../packs/ms-sg", import.meta.url).pathname, pack, { recursive: true });
const tone = (ms, hz) => { const n = Math.round((ms / 1000) * RATE), b = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin((2 * Math.PI * hz * i) / RATE)), i * 2); return b; };
const eaf = (media, sp) => `<?xml version="1.0"?><ANNOTATION_DOCUMENT AUTHOR="x" DATE="2026-01-01T00:00:00+00:00" VERSION="3.0">
<HEADER TIME_UNITS="milliseconds"><MEDIA_DESCRIPTOR MEDIA_URL="file:///${media}" RELATIVE_MEDIA_URL="./${media}" MIME_TYPE="audio/x-wav"/></HEADER>
<TIME_ORDER><TIME_SLOT TIME_SLOT_ID="t1" TIME_VALUE="0"/><TIME_SLOT TIME_SLOT_ID="t2" TIME_VALUE="1500"/><TIME_SLOT TIME_SLOT_ID="t3" TIME_VALUE="1600"/><TIME_SLOT TIME_SLOT_ID="t4" TIME_VALUE="1700"/><TIME_SLOT TIME_SLOT_ID="t5" TIME_VALUE="4000"/></TIME_ORDER>
<TIER TIER_ID="${sp} words" LINGUISTIC_TYPE_REF="u" PARTICIPANT="${sp}">
<ANNOTATION><ALIGNABLE_ANNOTATION ANNOTATION_ID="a1" TIME_SLOT_REF1="t1" TIME_SLOT_REF2="t2"><ANNOTATION_VALUE>Selamat pagi</ANNOTATION_VALUE></ALIGNABLE_ANNOTATION></ANNOTATION>
<ANNOTATION><ALIGNABLE_ANNOTATION ANNOTATION_ID="a2" TIME_SLOT_REF1="t2" TIME_SLOT_REF2="t3"><ANNOTATION_VALUE>ah</ANNOTATION_VALUE></ALIGNABLE_ANNOTATION></ANNOTATION>
<ANNOTATION><ALIGNABLE_ANNOTATION ANNOTATION_ID="a3" TIME_SLOT_REF1="t4" TIME_SLOT_REF2="t5"><ANNOTATION_VALUE>Sudah makan?</ANNOTATION_VALUE></ALIGNABLE_ANNOTATION></ANNOTATION></TIER>
<TIER TIER_ID="${sp} free translation" LINGUISTIC_TYPE_REF="f" PARENT_REF="${sp} words" PARTICIPANT="${sp}">
<ANNOTATION><REF_ANNOTATION ANNOTATION_ID="r1" ANNOTATION_REF="a1"><ANNOTATION_VALUE>Good morning</ANNOTATION_VALUE></REF_ANNOTATION></ANNOTATION>
<ANNOTATION><REF_ANNOTATION ANNOTATION_ID="r3" ANNOTATION_REF="a3"><ANNOTATION_VALUE>Have you eaten?</ANNOTATION_VALUE></REF_ANNOTATION></ANNOTATION></TIER>
<LINGUISTIC_TYPE LINGUISTIC_TYPE_ID="u" TIME_ALIGNABLE="true"/><LINGUISTIC_TYPE LINGUISTIC_TYPE_ID="f" CONSTRAINTS="Symbolic_Association" TIME_ALIGNABLE="false"/></ANNOTATION_DOCUMENT>`;
writeFileSync(join(src, "one.wav"), wav(tone(4000, 440))); writeFileSync(join(src, "one.eaf"), eaf("one.wav", "Ruth"));
writeFileSync(join(src, "two.wav"), wav(tone(4000, 880))); writeFileSync(join(src, "two.eaf"), eaf("two.wav", "Ana"));
await importElan(src, pack, {});
const items = JSON.parse(readFileSync(join(pack, "pack.json"), "utf8")).items;
const idOf = (n) => items.find((p) => p.includes(`el-${n}-`)).replace(/^items\/|\.json$/g, "");

// nothing agreed: nothing written, and the card says why
let r = exportTraining(pack, join(tmp, "o0"), {});
assert.equal(r.clips, 0); assert.equal(r.pairs, 0); assert.equal(Object.values(r.left).reduce((a, b) => a + b, 0), 2);
assert.ok(Object.keys(r.left)[0].includes("no consent recorded"));

// Ruth agreed to improve and document, not to train: still nothing
setConsent(pack, [idOf("one")], { improve: true, document: true, speakers: "Ruth", by: "Steward", date: "2027-01-01" });
r = exportTraining(pack, join(tmp, "o1"), {}); assert.equal(r.clips, 0);
assert.ok(Object.keys(r.left).some((k) => k.includes("did not agree to training")));

// Ruth agrees to training: two clips (the 100 ms "ah" is too short), one pair with a translation
setConsent(pack, [idOf("one")], { improve: true, document: true, train: true, speakers: "Ruth", by: "Steward", date: "2027-01-02" });
r = exportTraining(pack, join(tmp, "o2"), {});
assert.equal(r.clips, 2); assert.equal(r.tooShort, 1); assert.equal(r.pairs, 2);
const meta = readFileSync(join(tmp, "o2/data/metadata.csv"), "utf8").trim().split("\n");
assert.equal(meta[0], "file_name,transcription,translation,speaker,language,source,seconds");
assert.equal(meta.length, 3); assert.match(meta[1], /^clips\/el-one-[0-9a-f]{6}-a1\.wav,Selamat pagi,Good morning,spk01,ms-sg,recording el-one-/);
assert.match(meta[1], /,1\.50$/); assert.match(meta[2], /,Sudah makan\?,Have you eaten\?,spk01,/); assert.match(meta[2], /,2\.30$/);
assert.equal(readdirSync(join(tmp, "o2/data/clips")).length, 2);
assert.equal(readFileSync(join(tmp, "o2/pairs.tsv"), "utf8"), "source\ttarget\nSelamat pagi\tGood morning\nSudah makan?\tHave you eaten?\n");
const all = [meta.join("\n"), readFileSync(join(tmp, "o2/DATACARD.md"), "utf8"), readFileSync(join(tmp, "o2/pairs.tsv"), "utf8")].join("\n");
assert.doesNotMatch(all, /Ruth|Ana/, "speakers are never named"); assert.match(all, /1 transcribed recordings/); assert.match(all, /1 recording: no consent recorded/);
// the clip is the right slice: 1.5 s of the 440 Hz tone
const clip = readFileSync(join(tmp, "o2/data", meta[1].split(",")[0])); assert.equal(clip.length, 44 + 1.5 * RATE * 2);

// for sharing needs `share`
r = exportTraining(pack, join(tmp, "o3"), { forSharing: true }); assert.equal(r.clips, 0);
assert.ok(Object.keys(r.left).some((k) => k.includes("did not agree to share")));
setConsent(pack, [idOf("one")], { improve: true, train: true, share: true, speakers: "Ruth", by: "Steward", date: "2027-01-03" });
assert.equal(exportTraining(pack, join(tmp, "o4"), { forSharing: true }).clips, 2);

// a recording with two speakers needs both; text tier and length filters; dry run writes nothing
assert.equal(mayTrain({ train: true, speakers: ["A"] }, ["A", "B"]), "consent does not cover everyone on the recording");
assert.equal(mayTrain({ train: true, withdrawn: "2027-01-01" }, []), "consent withdrawn"); assert.equal(mayTrain({ train: true, speakers: ["A"] }, ["A"]), null);
r = exportTraining(pack, join(tmp, "o5"), { dryRun: true }); assert.equal(r.clips, 2); assert.equal(existsSync(join(tmp, "o5")), false);
r = exportTraining(pack, join(tmp, "o6"), { minMs: 0, maxMs: 2000 }); assert.equal(r.clips, 2); assert.equal(r.tooLong, 1); assert.equal(r.tooShort, 0);
r = exportTraining(pack, join(tmp, "o7"), { textTier: "nothing-matches" }); assert.equal(r.clips, 0);

// withdrawal removes it on the next write
setConsent(pack, [idOf("one")], { withdraw: true, by: "Steward", date: "2027-02-01" });
assert.equal(exportTraining(pack, join(tmp, "o8"), {}).clips, 0);

// scenes: confirmed and agreed only
mkdirSync(join(pack, "audio"), { recursive: true }); writeFileSync(join(pack, "audio/s1.wav"), wav(tone(1000, 300)));
const scene = (id, checked, train) => ({ id, speakers: [{ id: "A", name: "Ruth" }], turns: [{ speaker: "A", text: `Teks ${id}`, translation: `Text ${id}`, audio: "audio/s1.wav" }], credit: { told: "Ruth", ...(checked ? { checked: { by: "Ruth", date: "2027-01-05" } } : {}), consent: { improve: true, document: true, train, share: false } } });
mkdirSync(join(pack, "scenes"), { recursive: true });
for (const [id, c, t] of [["ok", true, true], ["unchecked", false, true], ["notrain", true, false]]) writeFileSync(join(pack, `scenes/${id}.json`), JSON.stringify(scene(id, c, t)));
writeFileSync(join(pack, "pack.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(pack, "pack.json"), "utf8")), scenes: ["scenes/ok.json", "scenes/unchecked.json", "scenes/notrain.json"] }));
r = exportTraining(pack, join(tmp, "o9"), {});
assert.equal(r.used.scenes, 1); assert.equal(r.clips, 1); assert.equal(r.pairs, 1); assert.match(JSON.stringify(r.left), /not yet confirmed/); assert.match(JSON.stringify(r.left), /did not agree to training/);
console.log("ok");
