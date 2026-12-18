// Tests the ELAN importer and exporter on an invented .eaf (no community data). The file follows the EAF format
// description (mpi.nl/tools/elan/EAF_Annotation_Format.pdf); it has not been opened in ELAN itself.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importElan, parseEaf, printReport } from "./import-elan.mjs";
import { exportElan, writeEaf } from "./export-elan.mjs";
import { haveFfmpeg, wav, RATE } from "./audio.mjs";
import { parseXml } from "../engine/xml.js";
import { setConsent } from "./set-consent.mjs";
import { zip } from "../engine/zip.js";

const tmp = mkdtempSync(join(tmpdir(), "elan-"));
const src = join(tmp, "fieldwork", "session1"), pack = join(tmp, "pack");
mkdirSync(src, { recursive: true });
cpSync(new URL("../packs/ms-sg", import.meta.url).pathname, pack, { recursive: true });
const tone = (ms, hz = 440) => { const n = Math.round((ms / 1000) * RATE), b = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin((2 * Math.PI * hz * i) / RATE)), i * 2); return b; };
writeFileSync(join(src, "story one.wav"), wav(tone(5000)));

const EAF = (extra = "") => `<?xml version="1.0" encoding="UTF-8"?>
<ANNOTATION_DOCUMENT AUTHOR="Test Linguist" DATE="2026-01-02T03:04:05+00:00" FORMAT="3.0" VERSION="3.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.mpi.nl/tools/elan/EAFv3.0.xsd">
    <HEADER MEDIA_FILE="" TIME_UNITS="milliseconds">
        <MEDIA_DESCRIPTOR MEDIA_URL="file:///C:/Users/x/Recordings/story%20one.wav" MIME_TYPE="audio/x-wav" RELATIVE_MEDIA_URL="./story one.wav"/>
        <PROPERTY NAME="lastUsedAnnotationId">8</PROPERTY>
    </HEADER>
    <TIME_ORDER>
        <TIME_SLOT TIME_SLOT_ID="ts1" TIME_VALUE="0"/>
        <TIME_SLOT TIME_SLOT_ID="ts2" TIME_VALUE="1500"/>
        <TIME_SLOT TIME_SLOT_ID="ts3" TIME_VALUE="3000"/>
        <TIME_SLOT TIME_SLOT_ID="ts4"/>
        <TIME_SLOT TIME_SLOT_ID="ts5"/>
        <TIME_SLOT TIME_SLOT_ID="ts6" TIME_VALUE="4500"/>
    </TIME_ORDER>
    <TIER ANNOTATOR="Ana" LINGUISTIC_TYPE_REF="utterance" PARTICIPANT="SP1" TIER_ID="SP1 words">
        <ANNOTATION><ALIGNABLE_ANNOTATION ANNOTATION_ID="a1" TIME_SLOT_REF1="ts1" TIME_SLOT_REF2="ts2"><ANNOTATION_VALUE>Saya makan &amp; minum &lt;nasi&gt; "ok"</ANNOTATION_VALUE></ALIGNABLE_ANNOTATION></ANNOTATION>
        <ANNOTATION><ALIGNABLE_ANNOTATION ANNOTATION_ID="a2" TIME_SLOT_REF1="ts2" TIME_SLOT_REF2="ts3"><ANNOTATION_VALUE>tidur</ANNOTATION_VALUE></ALIGNABLE_ANNOTATION></ANNOTATION>
        <ANNOTATION><ALIGNABLE_ANNOTATION ANNOTATION_ID="a5" TIME_SLOT_REF1="ts3" TIME_SLOT_REF2="ts6"><ANNOTATION_VALUE>kata panjang
baris dua</ANNOTATION_VALUE></ALIGNABLE_ANNOTATION></ANNOTATION>
    </TIER>
    <TIER LINGUISTIC_TYPE_REF="free" PARENT_REF="SP1 words" PARTICIPANT="SP1" TIER_ID="SP1 free translation">
        <ANNOTATION><REF_ANNOTATION ANNOTATION_ID="r1" ANNOTATION_REF="a1"><ANNOTATION_VALUE>I eat and drink</ANNOTATION_VALUE></REF_ANNOTATION></ANNOTATION>
        <ANNOTATION><REF_ANNOTATION ANNOTATION_ID="r2" ANNOTATION_REF="a2"><ANNOTATION_VALUE>sleep</ANNOTATION_VALUE></REF_ANNOTATION></ANNOTATION>
    </TIER>
    <TIER LINGUISTIC_TYPE_REF="morph" PARENT_REF="SP1 words" TIER_ID="SP1 morphs">
        <ANNOTATION><ALIGNABLE_ANNOTATION ANNOTATION_ID="a6" TIME_SLOT_REF1="ts3" TIME_SLOT_REF2="ts4"><ANNOTATION_VALUE>ka</ANNOTATION_VALUE></ALIGNABLE_ANNOTATION></ANNOTATION>
        <ANNOTATION><ALIGNABLE_ANNOTATION ANNOTATION_ID="a7" TIME_SLOT_REF1="ts4" TIME_SLOT_REF2="ts5"><ANNOTATION_VALUE>ta</ANNOTATION_VALUE></ALIGNABLE_ANNOTATION></ANNOTATION>
        <ANNOTATION><ALIGNABLE_ANNOTATION ANNOTATION_ID="a8" TIME_SLOT_REF1="ts5" TIME_SLOT_REF2="ts6"><ANNOTATION_VALUE>panjang</ANNOTATION_VALUE></ALIGNABLE_ANNOTATION></ANNOTATION>
    </TIER>${extra}
    <LINGUISTIC_TYPE GRAPHIC_REFERENCES="false" LINGUISTIC_TYPE_ID="utterance" TIME_ALIGNABLE="true"/>
    <LINGUISTIC_TYPE CONSTRAINTS="Symbolic_Association" GRAPHIC_REFERENCES="false" LINGUISTIC_TYPE_ID="free" TIME_ALIGNABLE="false"/>
    <LINGUISTIC_TYPE CONSTRAINTS="Time_Subdivision" CONTROLLED_VOCABULARY_REF="morphs" GRAPHIC_REFERENCES="false" LINGUISTIC_TYPE_ID="morph" TIME_ALIGNABLE="true"/>
    <LOCALE COUNTRY_CODE="US" LANGUAGE_CODE="en"/>
    <CONSTRAINT DESCRIPTION="1-1 association with a parent annotation" STEREOTYPE="Symbolic_Association"/>
    <CONTROLLED_VOCABULARY CV_ID="morphs">
        <DESCRIPTION LANG_REF="und">morph labels</DESCRIPTION>
        <CV_ENTRY_ML CVE_ID="cve1"><CVE_VALUE DESCRIPTION="a root" LANG_REF="und">ka</CVE_VALUE></CV_ENTRY_ML>
    </CONTROLLED_VOCABULARY>
</ANNOTATION_DOCUMENT>
`;
writeFileSync(join(src, "story one.eaf"), EAF());

// ---- parsing
const doc = parseEaf(EAF());
assert.equal(doc.tiers.length, 3);
assert.equal(doc.annotations, 8);
const T = Object.fromEntries(doc.tiers.map((t) => [t.id, t]));
assert.equal(T["SP1 words"].annotations[0].value, 'Saya makan & minum <nasi> "ok"');
assert.equal(T["SP1 words"].annotations[2].value, "kata panjang\nbaris dua");
assert.deepEqual(T["SP1 morphs"].annotations.map((a) => [a.start, a.end]), [[3000, 3500], [3500, 4000], [4000, 4500]], "unaligned slots are interpolated");
assert.equal(doc.approx, 3);
assert.equal(T["SP1 free translation"].annotations[0].start, 0, "a referring annotation takes its parent's time");
assert.equal(T["SP1 free translation"].annotations[1].end, 3000);
assert.deepEqual(doc.vocabularies[0].entries[0], { id: "cve1", value: "ka", description: "a root" });
assert.throws(() => parseEaf("<html/>"), /not an ELAN file/);
assert.throws(() => parseEaf(EAF().replace("PARENT_REF=\"SP1 words\" PARTICIPANT", "PARENT_REF=\"nope\" PARTICIPANT")), /parent tier/);
assert.throws(() => parseXml("<a><b></a>"), /Mismatched/);
assert.equal(parseXml("<a>&#x41;&#66;&amp;<![CDATA[<x>]]></a>").text, "AB&<x>");

// ---- import
const dry = await importElan(join(tmp, "fieldwork"), pack, { dryRun: true, date: "2027-01-01" });
assert.equal(dry.items, 1); assert.equal(existsSync(join(pack, "items")), false, "dry run writes nothing");
const rep = await importElan(join(tmp, "fieldwork"), pack, { date: "2027-01-01" });
assert.equal(rep.items, 1); assert.equal(rep.annotations, 8); assert.equal(rep.files, 1); assert.deepEqual(rep.unresolved, []);
const pj = JSON.parse(readFileSync(join(pack, "pack.json"), "utf8"));
assert.equal(pj.items.length, 1);
const it = JSON.parse(readFileSync(join(pack, pj.items[0]), "utf8"));
assert.equal(it.kind, "recording"); assert.equal(it.consent, null); assert.equal(it.access, "restricted"); assert.deepEqual(it.speakers, ["SP1"]);
assert.match(it.media[0].path, /^audio\/el-[0-9a-f]{8}-story one\.wav$/); assert.ok(existsSync(join(pack, it.media[0].path)));
assert.deepEqual(it.credit.annotators, ["Ana"]);
assert.match(printReport(rep), /consent: null/);
let chk = spawnSync("node", ["local/check-pack.mjs", pack], { encoding: "utf8", cwd: new URL("..", import.meta.url).pathname });
assert.equal(chk.status, 0, chk.stdout + chk.stderr); assert.match(chk.stdout, /1 items/);

// ---- rerun changes nothing; consent set by the community survives; an edited transcript is flagged
const before = readFileSync(join(pack, pj.items[0]), "utf8");
await importElan(join(tmp, "fieldwork"), pack, { date: "2027-02-02" });
assert.equal(readFileSync(join(pack, pj.items[0]), "utf8"), before, "second import is identical");
const set = JSON.parse(before); set.consent = { improve: true, document: true, train: false, share: false }; set.access = "community";
writeFileSync(join(pack, pj.items[0]), JSON.stringify(set));
writeFileSync(join(src, "story one.eaf"), EAF().replace(">tidur<", ">tidur lagi<"));
const rep2 = await importElan(join(tmp, "fieldwork"), pack, { defaultAccess: "open" });
const kept = JSON.parse(readFileSync(join(pack, pj.items[0]), "utf8"));
assert.equal(kept.access, "community"); assert.equal(kept.consent.improve, true);
assert.equal(kept.transcript.tiers[0].annotations[1].value, "tidur lagi");
assert.equal(rep2.changed.length, 1); assert.match(printReport(rep2), /hear it again/);

// ---- consent has to name everyone on the recording
assert.throws(() => setConsent(pack, [kept.id], { improve: true, by: "Steward", speakers: "" }), /not named in --speakers: SP1/);
assert.throws(() => setConsent(pack, [kept.id], { improve: true, speakers: "SP1" }), /who asked/);
assert.throws(() => setConsent(pack, ["nope"], { improve: true, speakers: "SP1", by: "S" }), /no item/);
setConsent(pack, [kept.id], { improve: true, document: true, train: true, speakers: "SP1", by: "Steward", date: "2027-03-04" });
let withC = JSON.parse(readFileSync(join(pack, pj.items[0]), "utf8"));
assert.deepEqual(withC.consent, { improve: true, document: true, train: true, share: false, speakers: ["SP1"], by: "Steward", date: "2027-03-04" });
chk = spawnSync("node", ["local/check-pack.mjs", pack], { encoding: "utf8", cwd: new URL("..", import.meta.url).pathname });
assert.equal(chk.status, 0, chk.stdout); assert.doesNotMatch(chk.stdout, /no consent record/);
writeFileSync(join(pack, pj.items[0]), JSON.stringify({ ...withC, consent: { ...withC.consent, speakers: [] } }));
chk = spawnSync("node", ["local/check-pack.mjs", pack], { encoding: "utf8", cwd: new URL("..", import.meta.url).pathname });
assert.equal(chk.status, 1); assert.match(chk.stdout, /does not cover everyone/);
writeFileSync(join(pack, pj.items[0]), JSON.stringify(withC));
setConsent(pack, [kept.id], { withdraw: true, by: "Steward", date: "2027-04-01" });
withC = JSON.parse(readFileSync(join(pack, pj.items[0]), "utf8"));
assert.equal(withC.consent.train, false); assert.equal(withC.consent.withdrawn, "2027-04-01");

// ---- a zip, and media missing from the source
const z = await zip([{ name: "x/other.eaf", data: EAF() }]);
writeFileSync(join(tmp, "other.zip"), Buffer.from(await z.arrayBuffer()));
const rz = await importElan(join(tmp, "other.zip"), pack, {});
assert.equal(rz.items, 1); assert.equal(rz.unresolved.length, 1); assert.match(printReport(rz), /Media not found/);

// ---- export an item back to .eaf and read it again
const outDir = join(tmp, "out");
const ex = exportElan(pack, kept.id, outDir, {});
assert.equal(ex.kind, "item"); assert.ok(existsSync(join(outDir, "story one.wav")));
const back = parseEaf(readFileSync(ex.file, "utf8"));
const flat = (d) => d.tiers.map((t) => ({ id: t.id, type: t.type, parent: t.parent, participant: t.participant, annotator: t.annotator, a: t.annotations.map(({ approx, ...a }) => a) }));
assert.deepEqual(flat(back), flat({ tiers: kept.transcript.tiers }), "tiers survive a roundtrip");
assert.deepEqual(back.linguisticTypes.map((l) => [l.id, l.constraints, l.timeAlignable, l.vocabulary]).sort(), [["free", "Symbolic_Association", false, null], ["morph", "Time_Subdivision", true, "morphs"], ["utterance", null, true, null]]);
assert.deepEqual(back.vocabularies, kept.transcript.vocabularies);
assert.match(readFileSync(ex.file, "utf8"), /RELATIVE_MEDIA_URL="\.\/story one\.wav"/);
const xmlText = readFileSync(ex.file, "utf8"); parseXml(xmlText);   // well-formed
// slots shared by time: ts values are unique and sorted
const slots = [...xmlText.matchAll(/TIME_VALUE="(\d+)"/g)].map((m) => +m[1]); assert.deepEqual(slots, [...new Set(slots)].sort((a, b) => a - b));

// ---- a scene as a transcript on one timeline
if (haveFfmpeg()) {
  mkdirSync(join(pack, "audio"), { recursive: true });
  writeFileSync(join(pack, "audio/t1.wav"), wav(tone(1200))); writeFileSync(join(pack, "audio/t2.wav"), wav(tone(800, 660)));
  const sc = { id: "test-scene", title: "A test scene", speakers: [{ id: "A", name: "Ruth" }, { id: "B", name: "Ana" }],
    turns: [{ speaker: "A", text: "Selamat pagi", translation: "Good morning", audio: "audio/t1.wav" }, { speaker: "B", text: "Pagi", translation: "Morning", audio: "audio/t2.wav" }, { speaker: "A", text: "Sudah makan?" }] };
  mkdirSync(join(pack, "scenes"), { recursive: true });
  writeFileSync(join(pack, "scenes/test-scene.json"), JSON.stringify(sc));
  writeFileSync(join(pack, "pack.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(pack, "pack.json"), "utf8")), scenes: ["scenes/test-scene.json"] }));
  const es = exportElan(pack, "test-scene", join(tmp, "out2"), {});
  assert.equal(es.kind, "scene"); assert.ok(Math.abs(es.ms - 3000) <= 10, `joined length ${es.ms}`);
  const sd = parseEaf(readFileSync(es.file, "utf8"));
  const S = Object.fromEntries(sd.tiers.map((t) => [t.id, t]));
  assert.deepEqual(Object.keys(S), ["Ruth", "Ruth translation", "Ana", "Ana translation"]);
  assert.equal(S["Ruth"].annotations[0].start, 0); assert.ok(Math.abs(S["Ruth"].annotations[0].end - 1200) <= 10);
  assert.ok(Math.abs(S["Ana"].annotations[0].start - S["Ruth"].annotations[0].end) <= 1);
  assert.equal(S["Ruth translation"].annotations[0].value, "Good morning"); assert.equal(S["Ruth translation"].parent, "Ruth");
  assert.ok(existsSync(join(tmp, "out2", "A test scene.wav")));
} else console.log("(ffmpeg not found: scene export not tested)");
assert.throws(() => exportElan(pack, "nope", join(tmp, "out3")), /no item or scene/);

// ---- writing text that needs escaping, and loose slots
const odd = writeEaf({ author: 'A "B" <C>', tiers: [{ id: "t", type: null, annotations: [{ id: "x1", start: null, end: null, value: "a & b" }] }] });
parseXml(odd); assert.match(odd, /TIME_SLOT TIME_SLOT_ID="ts1"\/>/);
console.log("ok");
