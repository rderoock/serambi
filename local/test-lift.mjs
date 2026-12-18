// Tests the LIFT importer and exporter on an invented dictionary (no community data). Element names follow the LIFT
// schema in github.com/sillsdev/lift-standard; a real FLEx export and a FLEx import of our output have not been tried.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importLift, printReport } from "./import-lift.mjs";
import { exportLift } from "./export-lift.mjs";
import { parseLift } from "./lift.mjs";
import { setConsent } from "./set-consent.mjs";
import { zip } from "../engine/zip.js";

const tmp = mkdtempSync(join(tmpdir(), "lift-"));
const src = join(tmp, "dict"), pack = join(tmp, "pack");
mkdirSync(join(src, "audio"), { recursive: true }); mkdirSync(join(src, "pictures"), { recursive: true });
cpSync(new URL("../packs/ms-sg", import.meta.url).pathname, pack, { recursive: true });
writeFileSync(join(src, "audio", "makan.wav"), Buffer.from("RIFF-test-makan")); writeFileSync(join(src, "pictures", "rice.jpg"), Buffer.from("jpeg-test"));

const LIFT = `<?xml version="1.0" encoding="UTF-8"?>
<lift producer="SIL.FLEx 9.1" version="0.13">
  <header><ranges><range id="grammatical-info" href="file://x.lift-ranges"/></ranges></header>
  <entry dateCreated="2026-01-01T00:00:00Z" dateModified="2026-02-02T00:00:00Z" id="makan_6b2d" guid="6b2d1f0a-0000-4000-8000-000000000001">
    <lexical-unit><form lang="zsm"><text>makan</text></form></lexical-unit>
    <citation><form lang="zsm"><text>makan-makan</text></form></citation>
    <pronunciation><form lang="zsm-fonipa"><text>ma.kan</text></form><media href="makan.wav"/><media href="missing.wav"/></pronunciation>
    <variant><form lang="zsm"><text>makann</text></form></variant>
    <sense id="s1_a" order="0">
      <grammatical-info value="Verb"/>
      <gloss lang="en"><text>eat</text></gloss>
      <gloss lang="id"><text>makan</text></gloss>
      <definition><form lang="en"><text>To take in food &amp; swallow it.</text></form></definition>
      <example source="field notes"><form lang="zsm"><text>Saya makan <span>nasi</span>.</text></form><translation type="Free translation"><form lang="en"><text>I eat rice.</text></form></translation></example>
      <note type="usage"><form lang="en"><text>Everyday word.</text></form></note>
      <relation type="Synonym" ref="santap_1"/>
      <illustration href="rice.jpg"/>
      <subsense id="s1_b"><gloss lang="en"><text>consume</text></gloss></subsense>
      <trait name="semantic-domain-ddp4" value="5.2 Eat"/>
    </sense>
    <etymology type="borrowing" source="Sanskrit"><form lang="x"><text>bhakṣ</text></form><gloss lang="en"><text>to eat</text></gloss></etymology>
    <trait name="morph-type" value="stem"/>
  </entry>
  <entry id="minum_1" guid="6b2d1f0a-0000-4000-8000-000000000002">
    <lexical-unit><form lang="zsm"><text>minum</text></form></lexical-unit>
    <sense id="s2"><gloss lang="en"><text>drink</text></gloss></sense>
  </entry>
  <entry id="gone" guid="6b2d1f0a-0000-4000-8000-000000000003" dateDeleted="2026-03-03T00:00:00Z"><lexical-unit><form lang="zsm"><text>hapus</text></form></lexical-unit></entry>
  <entry id="nohead"><sense id="s3"><gloss lang="en"><text>orphan</text></gloss></sense></entry>
</lift>
`;
writeFileSync(join(src, "dict.lift"), LIFT);

// ---- parsing
const doc = parseLift(LIFT);
assert.equal(doc.version, "0.13"); assert.equal(doc.entries.length, 3, "a deleted entry is left out");
const m = doc.entries[0];
assert.deepEqual(m.headword, { zsm: "makan" }); assert.deepEqual(m.senses[0].gloss, { en: "eat", id: "makan" });
assert.equal(m.senses[0].examples[0].forms.zsm, "Saya makan nasi."); assert.equal(m.senses[0].definition.en, "To take in food & swallow it.");
assert.equal(m.senses[0].subsenses[0].gloss.en, "consume"); assert.equal(m.etymologies[0].gloss.en, "to eat");
assert.deepEqual(m.pronunciations[0].media, ["makan.wav", "missing.wav"]);
assert.throws(() => parseLift("<entry/>"), /not a LIFT file/);

// ---- import
const dry = await importLift(src, pack, { dryRun: true });
assert.equal(dry.entries, 2); assert.equal(existsSync(join(pack, "items")), false);
const rep = await importLift(src, pack, { date: "2027-01-01" });
assert.equal(rep.entries, 2); assert.equal(rep.senses, 3); assert.equal(rep.files, 2); assert.deepEqual(rep.unresolved, ["dict.lift: audio/missing.wav"]); assert.equal(rep.skipped.length, 1);
const pj = JSON.parse(readFileSync(join(pack, "pack.json"), "utf8")); assert.equal(pj.items.length, 2);
const mk = pj.items.map((p) => JSON.parse(readFileSync(join(pack, p), "utf8"))).find((i) => i.term === "makan");
assert.equal(mk.kind, "entry"); assert.equal(mk.language, "zsm"); assert.equal(mk.wordType, "Verb"); assert.deepEqual(mk.translations, ["eat", "makan", "consume"]);
assert.deepEqual(mk.alternateSpelling, ["makan-makan", "makann"]); assert.equal(mk.pronunciation, "ma.kan");
assert.deepEqual(mk.samples, [{ text: "Saya makan nasi.", translation: "I eat rice.", audio: null }]);
assert.match(mk.audio, /^audio\/lf-[0-9a-f]{8}-makan\.wav$/); assert.ok(existsSync(join(pack, mk.audio)));
assert.equal(mk.media[0].kind, "image"); assert.ok(existsSync(join(pack, mk.media[0].path)));
assert.equal(mk.consent, null); assert.equal(mk.access, "restricted"); assert.equal(mk.from.system, "lift");
assert.match(printReport(rep), /consent: null/);
let chk = spawnSync("node", ["local/check-pack.mjs", pack], { encoding: "utf8", cwd: new URL("..", import.meta.url).pathname });
assert.equal(chk.status, 0, chk.stdout + chk.stderr); assert.match(chk.stdout, /2 items/);

// ---- gloss language filter; a rerun keeps what the community set
const pathOf = (term) => pj.items.find((p) => JSON.parse(readFileSync(join(pack, p), "utf8")).term === term);
const g = await importLift(src, pack, { gloss: "en", date: "2027-01-01" });
assert.deepEqual(JSON.parse(readFileSync(join(pack, pathOf("makan")), "utf8")).translations, ["eat", "consume"]);
setConsent(pack, [mk.id], { improve: true, document: true, share: true, speakers: "Ruth", by: "Steward", date: "2027-03-04" });
const set = JSON.parse(readFileSync(join(pack, pathOf("makan")), "utf8")); set.access = "community"; writeFileSync(join(pack, pathOf("makan")), JSON.stringify(set));
const again = await importLift(src, pack, { defaultAccess: "open" });
assert.equal(again.kept, 2);
const kept = JSON.parse(readFileSync(join(pack, pathOf("makan")), "utf8"));
assert.equal(kept.access, "community"); assert.equal(kept.consent.share, true);
assert.equal(JSON.parse(readFileSync(join(pack, pathOf("minum")), "utf8")).access, "restricted", "an entry that was already there is not opened by --default-access");

// ---- export: nothing without --access; only the levels named
assert.throws(() => exportLift(pack, join(tmp, "o0"), {}), /name the access levels/);
const o1 = exportLift(pack, join(tmp, "out"), { access: ["community"] });
assert.equal(o1.written, 1); assert.equal(o1.closed, 1); assert.equal(o1.noShare, 0); assert.equal(o1.files, 2);
const out = parseLift(readFileSync(o1.file, "utf8"));
assert.equal(out.entries.length, 1); assert.equal(out.entries[0].headword.zsm, "makan");
// everything LIFT held for the entry comes back, apart from where the files sit
const norm = (e) => JSON.parse(JSON.stringify(e).replace(/(?:audio|pictures)\/(?:lf-[0-9a-f]{8}-)?/g, ""));
const expected = norm({ ...doc.entries[0], pronunciations: [{ forms: m.pronunciations[0].forms, media: ["makan.wav"] }] });   // the missing recording is not carried
assert.deepEqual(norm(out.entries[0]), expected, "a LIFT entry roundtrips");
assert.ok(existsSync(join(tmp, "out", "audio")) && existsSync(join(tmp, "out", "pictures")));
const o2 = exportLift(pack, join(tmp, "out2"), { access: ["community", "restricted"], liftVersion: "0.15" });
assert.equal(o2.written, 2); assert.equal(o2.noShare, 1); assert.match(readFileSync(o2.file, "utf8"), /<lift version="0\.15"/);

// ---- an entry typed in or imported from Mukurtu (no `lift` block) is written with one sense
const flat = { id: "mk-w-w-9", kind: "entry", term: "tidur", language: "zsm", wordType: "verb", alternateSpelling: ["tido"], translations: ["sleep", "rest"], definition: "To sleep.", pronunciation: "ti.dur", audio: null,
  samples: [{ text: "Dia tidur.", translation: "He sleeps.", audio: null }], forms: [], media: [], wordOrigin: "Old Malay", credit: {}, access: "community", consent: null, from: { system: "mukurtu" } };
mkdirSync(join(pack, "items"), { recursive: true }); writeFileSync(join(pack, "items", "mk-w-w-9.json"), JSON.stringify(flat));
writeFileSync(join(pack, "pack.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(pack, "pack.json"), "utf8")), items: [...pj.items, "items/mk-w-w-9.json"] }));
const o3 = exportLift(pack, join(tmp, "out3"), { access: ["community"], glossLang: "en" });
const t = parseLift(readFileSync(o3.file, "utf8")).entries.find((e) => e.headword.zsm === "tidur");
assert.deepEqual(t.senses[0].gloss, { en: "sleep; rest" }); assert.equal(t.senses[0].grammatical, "verb");
assert.equal(t.senses[0].examples[0].translations[0].forms.en, "He sleeps."); assert.deepEqual(t.variants, [{ zsm: "tido" }]); assert.equal(t.etymologies[0].forms.zsm, "Old Malay");

// ---- a zip, and a file that is not LIFT
const z = await zip([{ name: "d/x.lift", data: LIFT }, { name: "d/bad.lift", data: "<eaf/>" }]);
writeFileSync(join(tmp, "d.zip"), Buffer.from(await z.arrayBuffer()));
const rz = await importLift(join(tmp, "d.zip"), pack, {});
assert.equal(rz.entries, 2); assert.equal(rz.skipped.filter((x) => /not a LIFT file/.test(x)).length, 1);
console.log("ok");
