// Tests the Mukurtu importer on invented sheets (no community data). Column labels follow Mukurtu's roundtrip docs;
// a real export has not been tried, so this proves the logic, not the match to a live site.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importMukurtu, parseCsv, printReport } from "./import-mukurtu.mjs";
import { zip } from "../engine/zip.js";
import { unzip } from "../engine/unzip.js";

const tmp = mkdtempSync(join(tmpdir(), "mk-"));
const src = join(tmp, "export"), pack = join(tmp, "pack");
mkdirSync(join(src, "Media"), { recursive: true });
cpSync(new URL("../packs/ms-sg", import.meta.url).pathname, pack, { recursive: true });
const wav = (n) => Buffer.from(`RIFF-test-audio-${n}`);
writeFileSync(join(src, "Media", "makan.wav"), wav(1));
writeFileSync(join(src, "Media", "makan-sentence.wav"), wav(2));
writeFileSync(join(src, "Media", "story.wav"), wav(3));
writeFileSync(join(src, "Media", "unused.wav"), wav(4));

const csv = (...lines) => "\ufeff" + lines.join("\r\n") + "\r\n";
writeFileSync(join(src, "Node – Dictionary Word.csv"), csv(
  "Term;UUID;Language;Word Type;Translation;Definition;Pronunciation;Contributor;Recording;Sample Sentences;Word Entry;Cultural Protocols > Protocols;Cultural Protocols > Sharing Setting;Local Contexts Labels and Notices;Mystery Column",
  '"makan";w-1;Test Malay;verb;"eat; to eat";"<p>To <b>eat</b>.</p>";ma-kan;Ruth;makan.wav;p-1;p-2;Community members;Any;TK Outreach;x',
  '"minum";w-2;Test Malay;verb;drink;;;;;;;;;;',
  '"tidur";w-3;Test Malay;verb;sleep;;;;missing.wav;;;"Family; Elders";All;;',
));
writeFileSync(join(src, "Paragraphs item – Paragraphs bundle dictionary_word_bundle.csv"), csv(
  "UUID;Sample Sentence;Recording;Term;Translation",
  "p-1;Saya makan nasi.;makan-sentence.wav;;",
  "p-2;;;makan-makan;eating around",
));
writeFileSync(join(src, "Node – Digital Heritage.csv"), csv(
  "Title;UUID;Identifier;Description;Creator;Original date;Language;Category;Media assets;Transcription;Cultural Protocols > Protocols;Local Contexts Projects",
  '"A story, told";i-1;T-001;"<p>An invented story.</p>";Ana;2001-05;Test Malay;Stories;m-1;;Community members;Project A',
  '"No title row";;;;;;;;;;;',
  ';i-3;;;;;;;;;;',
));
writeFileSync(join(src, "Media asset – Audio.csv"), csv(
  "Audio file;Name;UUID;Transcription;Cultural Protocols > Protocols",
  "story.wav;The story recording;m-1;Once there was a house.;Community members",
));

const stat = () => readdirSync(pack, { recursive: true }).filter((f) => /^(items|audio|media)\//.test(f.replaceAll("\\", "/"))).sort();
const opts = { date: "2027-01-01", map: { "Community members": "community" } };

// parse details
assert.deepEqual(parseCsv('\ufeffa,b\n"x, y","say ""hi"""\n').rows, [{ a: "x, y", b: 'say "hi"' }]);

// dry run writes nothing
const before = stat();
const dry = await importMukurtu(src, pack, { ...opts, dryRun: true });
assert.equal(dry.words, 3); assert.deepEqual(stat(), before);

// folder import
const rep = await importMukurtu(src, pack, opts);
assert.equal(rep.words, 3); assert.equal(rep.items, 2);
assert.ok(rep.skipped.some((s) => /no title/.test(s)));
assert.ok(rep.unknownColumns.includes("Mystery Column"));
assert.ok(rep.unresolved.some((u) => /missing\.wav/.test(u)));
const item = (id) => JSON.parse(readFileSync(join(pack, "items", `${id}.json`), "utf8"));
const makan = item("mk-w-w-1");
assert.equal(makan.kind, "entry"); assert.equal(makan.term, "makan");
assert.deepEqual(makan.translations, ["eat", "to eat"]);
assert.equal(makan.definition, "To eat.");
assert.equal(makan.consent, null);
assert.equal(makan.access, "community"); assert.deepEqual(makan.localContexts.labels, ["TK Outreach"]);
assert.equal(makan.samples[0].text, "Saya makan nasi."); assert.ok(makan.samples[0].audio.startsWith("audio/mk-"));
assert.equal(makan.forms[0].term, "makan-makan");
assert.ok(existsSync(join(pack, makan.audio)));
assert.equal(item("mk-w-w-2").access, "restricted");           // no protocol
assert.equal(item("mk-w-w-3").access, "restricted");           // two protocols
const story = item("mk-i-i-1");
assert.equal(story.kind, "recording"); assert.equal(story.transcription, "Once there was a house."); assert.equal(story.media[0].kind, "audio");
assert.equal(story.access, "community"); assert.equal(story.consent, null);
assert.ok(!stat().some((f) => /unused/.test(f)));              // only referenced files come in
const packJson = JSON.parse(readFileSync(join(pack, "pack.json"), "utf8"));
assert.equal(packJson.items.length, 5); assert.equal(packJson.format, "comun-language-pack");
assert.ok(/consent: null/.test(printReport(rep)));

// check-pack reads the items: no errors, and it says they have no consent
const chk = spawnSync("node", [new URL("./check-pack.mjs", import.meta.url).pathname, pack], { encoding: "utf8" });
assert.equal(chk.status, 0, chk.stdout + chk.stderr);
assert.match(chk.stdout, /5 items/); assert.match(chk.stdout, /no consent record/);
writeFileSync(join(pack, "items/mk-w-w-2.json"), readFileSync(join(pack, "items/mk-w-w-2.json"), "utf8").replace('"audio": null', '"audio": "audio/gone.wav"'));
assert.equal(spawnSync("node", [new URL("./check-pack.mjs", import.meta.url).pathname, pack], { encoding: "utf8" }).status, 1);
await importMukurtu(src, pack, opts);   // restores it

// a second run changes nothing
const snapshot = stat().map((f) => f + readFileSync(join(pack, f)).length).join();
await importMukurtu(src, pack, opts);
assert.equal(stat().map((f) => f + readFileSync(join(pack, f)).length).join(), snapshot);
assert.equal(JSON.parse(readFileSync(join(pack, "pack.json"), "utf8")).items.length, 5);

// default access for items with no protocol, and a recording with its own protocol closes the item
const pack2 = join(tmp, "pack2"); cpSync(pack, pack2, { recursive: true });
writeFileSync(join(src, "Media asset – Audio.csv"), csv("Audio file;Name;UUID;Cultural Protocols > Protocols", "story.wav;The story recording;m-1;Elders only"));
const r2 = await importMukurtu(src, pack2, { ...opts, defaultAccess: "community" });
assert.equal(JSON.parse(readFileSync(join(pack2, "items/mk-w-w-2.json"), "utf8")).access, "community");
assert.equal(JSON.parse(readFileSync(join(pack2, "items/mk-i-i-1.json"), "utf8")).access, "restricted");
assert.ok(r2.notes.some((n) => /recording has its own/.test(n)));

// the same export as a zip
const entries = [];
for (const f of readdirSync(src, { recursive: true })) { const p = join(src, f); try { entries.push({ name: f.replaceAll("\\", "/"), data: new Blob([readFileSync(p)]) }); } catch {} }
const zipPath = join(tmp, "export.zip"); writeFileSync(zipPath, Buffer.from(await (await zip(entries)).arrayBuffer()));
const pack3 = join(tmp, "pack3"); cpSync(new URL("../packs/ms-sg", import.meta.url).pathname, pack3, { recursive: true });
const r3 = await importMukurtu(zipPath, pack3, opts);
assert.equal(r3.words, 3); assert.ok(existsSync(join(pack3, "items/mk-w-w-1.json")));

// a zip that leaves its folder is refused
const evil = Buffer.from(await (await zip([{ name: "../evil.csv", data: "Term\nx\n" }])).arrayBuffer());
writeFileSync(join(tmp, "evil.zip"), evil);
await assert.rejects(() => importMukurtu(join(tmp, "evil.zip"), pack3, opts), /Unsafe path/);

// not a pack
await assert.rejects(() => importMukurtu(src, join(tmp, "nope"), opts), /no pack\.json/);

rmSync(tmp, { recursive: true });
console.log("ok  Mukurtu import: words, items, files, access closed by default, consent null, repeatable, zip, unsafe paths refused");
