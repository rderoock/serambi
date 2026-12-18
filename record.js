// Recording a scene with a speaker. A younger person writes and records; the speaker tells the scene,
// explains words in their own voice, and confirms it when it is read back. No model is involved.
import * as store from "./engine/store.js";
import { createRecorder } from "./engine/recorder.js";
import { palette, paletteChars, nfc } from "./engine/palette.js";
import * as sync from "./engine/sync.js";
import { parseCSV, toCSV } from "./engine/csv.js";
import { zip } from "./engine/zip.js";
import { unzip } from "./engine/unzip.js";
import { packToData, FORMAT, VERSION } from "./lang/pack-data.js";
import { tip } from "./engine/tips.js";

const WORD_RE = /[\p{L}\p{M}'’]+(?:-[\p{L}\p{M}'’]+)*/gu;
const norm = (w) => w.toLowerCase().replace(/’/g, "'");

export function initRecord(ctx) {
  const { PACK, esc, toast } = ctx;
  const R = { stage: null, scene: null, speakers: [], scenes: [], line: null, word: null, draft: {}, next: null, writing: false };
  const uid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const situations = PACK.ladder.flatMap((l) => l.situations);
  const rec = createRecorder(() => rerender(), (m) => toast(m, 6000));

  // Keep typed text when the view redraws (starting a recording redraws it).
  function capture() {
    for (const el of document.querySelectorAll("#r-setup [name], #r-line [name], #r-word [name], #r-notice [name]")) {
      if (el.type === "file" || (el.type === "radio" && !el.checked)) continue;
      R.draft[el.name] = el.value;
    }
  }
  const rerender = () => { capture(); ctx.rerender(); };
  const d = (k, fallback = "") => esc(R.draft[k] ?? fallback);

  async function refresh() {
    R.speakers = (await store.all("speakers")).sort((a, b) => a.id.localeCompare(b.id));
    R.scenes = (await store.all("scenes")).filter((s) => s.lang === PACK.id).sort((a, b) => b.updated.localeCompare(a.updated));
  }
  const speaker = (id) => R.speakers.find((p) => p.id === id);
  const creditOf = (id) => (String(id).startsWith("ext:") ? String(id).slice(4) : speaker(id)?.credit || id);

  async function saveScene(changed = true) {
    const s = R.scene;
    if (changed) { s.updated = new Date().toISOString(); if (s.checked) s.checked = null; } // any change needs a new read-back
    await store.put("scenes", s);
    await refresh(); ctx.onScenesChanged?.();
  }
  async function keepClip(prefix) {
    if (rec.recording) await rec.stop();
    if (!rec.clip) return null;
    const id = `a-${prefix}-${uid("x")}`;
    await store.put("audio", { id, scene_id: R.scene.id, blob: rec.clip.blob, mime: rec.clip.mime });
    rec.clear();
    return id;
  }
  async function play(audioId) {
    const a = audioId && await store.get("audio", audioId);
    if (!a) return;
    const url = URL.createObjectURL(a.blob), au = new Audio(url);
    return new Promise((res) => {
      const done = () => { URL.revokeObjectURL(url); res(); };
      au.onended = done; au.onerror = done; au.play().catch(done);
    });
  }
  async function playAll() {
    for (const t of R.scene.turns) { if (t.audio) await play(t.audio); }
  }

  const tokens = (text) => [...new Set((text.match(WORD_RE) || []).map(norm))];
  const sceneWords = () => [...new Set(R.scene.turns.flatMap((t) => tokens(t.text)))];

  function recRow(label) {
    return `<div class="recrow">
      ${rec.recording ? `<button type="button" class="recbtn on" data-r="stopRec">■ Stop</button><span class="sub">Recording…</span>`
        : `<button type="button" class="recbtn" data-r="startRec">● ${esc(label)}</button>`}
      ${rec.clip?.url ? `<audio controls src="${rec.clip.url}"></audio><button type="button" class="link" data-r="clearRec">Discard</button>` : ""}
    </div>`;
  }
  const head = (step) => {
    const s = R.scene;
    return `<header class="scene-head">
      <div class="tier">recording a scene · ${esc(step)}</div>
      <h1>${esc(s.title)}</h1>
      <p class="sub">Told by ${esc(creditOf(s.told_by))}${s.written_by ? ` · written down by ${esc(s.written_by)}` : ""}</p>
    </header>`;
  };
  const steps = () => `<div class="steps">${[["lines", "Lines"], ["words", "Words"], ["readback", "Listen back"]].map(([k, v]) =>
    `<button type="button" class="${R.stage === k ? "on" : ""}" data-r="stage" data-s="${k}">${v}</button>`).join("")}</div>`;

  // ---------- views ----------
  function renderSetup() {
    const ok = R.speakers.filter((p) => p.consent?.document);
    const opts = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`).join("");
    const SOURCE = { speaker: "A speaker tells it", learner: "A learner says it, from what they have learned", archive: "It comes from an archive recording or document" };
    const srcDefault = PACK.vitality === "reawakening" ? "learner" : "speaker";
    const src = R.draft.source || srcDefault;
    const sources = PACK.sources.filter((x) => SOURCE[x]);
    const months = [["", "any month"], ...["January","February","March","April","May","June","July","August","September","October","November","December"].map((m, i) => [String(i + 1), m])];
    if (!ok.length) return `<h1>Record a scene</h1>
      <p>Add the speaker first, and check that they agree to recordings being kept as language documentation. Scenes are kept so learners can hear them.</p>
      <div class="controls"><button data-r="cancel">Back</button></div>`;
    const sp = ok.map((p) => `<option value="${esc(p.id)}">${esc(p.credit || p.id)}</option>`).join("");
    const sit = situations.map((s) => `<option>${esc(s)}</option>`).join("");
    return `<h1>Record a scene</h1>
      <p class="setting">A speaker tells a short conversation from everyday life, and you record it one line at a time. Writing it down can come later. At the end, they listen to it all and confirm it.</p>
      <form id="r-setup">
        ${sources.length > 1 ? `<label>Where it comes from ${tip("Who the words come from: a speaker, a learner, or an archive. This decides how the scene is credited and who confirms it.")} <select name="source">${opts(sources.map((x) => [x, SOURCE[x]]), src)}</select></label>
        <div id="r-archive" ${src === "archive" ? "" : "hidden"}>
          <label>Archive source <input name="citation" autocomplete="off" placeholder="collection, item, who recorded it, year" value="${d("citation")}"></label>
          <label>Who gave permission to use it <input name="permission" autocomplete="off" value="${d("permission")}"></label>
        </div>` : `<input type="hidden" name="source" value="${esc(src)}">`}
        <label>${PACK.vitality === "reawakening" ? "Who is saying it" : "Who is telling it"} ${tip("Only speakers who agreed to recordings being kept are listed. Add speakers on the Teach page.")} <select name="speaker">${sp}</select></label>
        <label>What happens ${tip("Pick an everyday situation, or choose Something else and describe it in a few words. This becomes the scene's title.")} <select name="situation">${sit}<option value="__custom">Something else…</option></select></label>
        <label id="r-custom" hidden>Describe it <input name="custom" autocomplete="off"></label>
        <div class="two"><label>First person <input name="a" placeholder="e.g. Grandmother" autocomplete="off"></label>
        <label>Second person <input name="b" placeholder="e.g. Grandson" autocomplete="off"></label></div>
        <label>Who may hear it, if it is shared ${tip("This only matters if the scene is shared through your community's server. The community decides who belongs to each group. On this phone, anyone using it can hear it.")} <select name="access">${opts(PACK.access.map((a) => [a.id, a.label]), R.draft.access || PACK.defaultAccess)}</select></label>
        <details class="more"><summary>More details (optional)</summary>
          ${PACK.varieties.length ? `<label>Variety ${tip("Which way of speaking the language this is, such as a town's or a family's.")} <select name="variety">${opts(PACK.varieties.map((x) => [x, x]), R.draft.variety)}</select></label>` : ""}
          ${PACK.orthographies.length > 1 ? `<label>Spelling system ${tip("Which way of writing the language is used. The letter buttons above the writing boxes change to match.")} <select name="orthography">${opts(PACK.orthographies.map((o) => [o.id, o.name]), R.draft.orthography)}</select></label>` : ""}
          ${PACK.seasonal ? `<div class="two"><label>Only shown from ${tip("Some stories are only told at certain times of year. Outside these months, learners don't see the scene.")} <select name="sfrom">${opts(months, R.draft.sfrom || "")}</select></label><label>to <select name="sto">${opts(months, R.draft.sto || "")}</select></label></div>` : ""}
          <label>Where, and who is there (optional) <input name="setting" autocomplete="off"></label>
          <label>Who is recording it (optional) ${tip("Your name, if you want to be credited for recording and writing it down.")} <input name="writer" autocomplete="off" placeholder="your name, as you want it shown"></label>
        </details>
        <div class="controls"><button type="submit">Start</button><button type="button" data-r="cancel">Cancel</button></div>
      </form>`;
  }

  const partName = (id) => esc(R.scene.speakers.find((p) => p.id === id)?.name || id);
  const nextPart = () => { const t = R.scene.turns; return R.next || (t.length ? (t[t.length - 1].speaker === "A" ? "B" : "A") : "A"); };

  function lineForm(i) {
    const s = R.scene, editing = i !== null && i < s.turns.length ? s.turns[i] : null;
    const who = R.draft.part || editing?.speaker || nextPart();
    const parts = s.speakers.map((p) => `<label class="radio"><input type="radio" name="part" value="${p.id}" ${who === p.id ? "checked" : ""}> ${esc(p.name)}</label>`).join("");
    return `<form class="card" id="r-line">
        <h4>${editing ? `Line ${i + 1}` : `Line ${s.turns.length + 1}`}</h4>
        ${editing?.audio ? `<div class="controls"><button type="button" data-r="play" data-id="${esc(editing.audio)}">▶︎ Hear it</button></div>` : ""}
        <div class="parts">${parts}</div>
        ${palette(paletteChars(PACK, s.orthography), esc)}
        <label>As it is said ${tip("Write it the way the speaker says it, not how a textbook would. If you're not sure how to spell something, write your best guess. It can be fixed later.")} <textarea name="text" rows="2" autocapitalize="sentences" data-lang-text>${d("text", editing?.text)}</textarea></label>
        <label>What it means, in ${esc(PACK.glossLanguage)} <input name="translation" autocomplete="off" value="${d("translation", editing?.translation)}"></label>
        ${recRow(editing?.audio ? "Record it again" : "Record them saying it")}
        <div class="controls"><button type="submit">Save</button><button type="button" data-r="cancelLine">Cancel</button></div>
      </form>`;
  }

  function renderLines() {
    const s = R.scene, i = R.line, busy = rec.recording && R.line === null && !R.writing;
    const lines = s.turns.map((t, k) => `<li class="lrow ${k === i ? "editing" : ""}">
        ${t.audio ? `<button type="button" class="playbig" data-r="play" data-id="${esc(t.audio)}" aria-label="Play">▶︎</button>` : `<span class="playbig" aria-hidden="true"></span>`}
        <div class="body"><b>${partName(t.speaker)}</b>
          ${t.text ? `<div class="said">${esc(t.text)}</div><div class="sub said">${esc(t.translation)}</div>` : `<div class="unwritten">Not written down yet</div>`}
          <div class="controls tight"><button type="button" class="link" data-r="editLine" data-i="${k}">${t.text ? "Change" : "Write it down"}</button><button type="button" class="link danger" data-r="delLine" data-i="${k}">Remove</button></div>
          ${k === i ? lineForm(i) : ""}</div></li>`).join("");
    const who = nextPart();
    const parts = s.speakers.map((p) => `<label><input type="radio" name="nextpart" value="${p.id}" ${who === p.id ? "checked" : ""} ${busy ? "disabled" : ""}><span>${esc(p.name)}</span></label>`).join("");
    const recorder = i !== null || R.writing ? "" : `<div class="bigrec">
        <p class="ask">Who says the next line? ${tip("Choose who is speaking in the conversation. After each line it switches to the other person, so you usually don't need to touch it.")}</p>
        <div class="parts big">${parts}</div>
        <button type="button" class="recbig ${busy ? "on" : ""}" data-r="recLine"><span class="dot">${busy ? "■" : "●"}</span>${busy ? "Stop and keep it" : `Record line ${s.turns.length + 1}`}</button>
        ${busy ? `<p class="sub">Recording ${partName(who)}…</p>` : ""}
      </div>
      <p class="center"><button type="button" class="link" data-r="writeLine">Write a line without recording it</button></p>`;
    return `${head("lines")}${steps()}
      ${lines ? `<ol class="history plain">${lines}</ol>` : `<p>Ask ${esc(creditOf(s.told_by))} how the conversation starts. Press the red button, let them say the first line, then press it again. ${tip("Recordings are saved on this phone as soon as you stop. Writing each line down can wait until later, and someone else can do it. Tap Write it down under a line when you're ready.")}</p>`}
      ${R.writing ? lineForm(s.turns.length) : ""}
      ${recorder}
      <div class="controls bottom">${s.turns.length >= (s.source?.type === "archive" ? 1 : 2) ? `<button data-r="stage" data-s="words">Next: words</button><button data-r="stage" data-s="readback">Skip to listening back</button>` : ""}<button data-r="cancel">Finish later</button></div>`;
  }

  function renderWords() {
    const s = R.scene, words = sceneWords(), w = R.word;
    const chips = words.map((x) => `<button type="button" class="chip ${s.words[x] ? "on" : ""}" data-r="word" data-w="${esc(x)}">${esc(x)}</button>`).join("");
    const cur = w ? s.words[w] || {} : null;
    const layers = PACK.originLayers.map((l) => `<option ${((R.draft.layer ?? cur?.origin?.layer) || "Unknown") === l ? "selected" : ""}>${esc(l)}</option>`).join("");
    const form = w ? `<form class="card" id="r-word">
        <h4>${esc(w)}</h4>
        <label>What it means here <input name="gloss" autocomplete="off" value="${d("gloss", cur.gloss)}"></label>
        <label>How it is built, if they say (optional) <input name="formation" autocomplete="off" value="${d("formation", cur.formation)}"></label>
        ${palette(paletteChars(PACK, s.orthography), esc)}
        <label>Root, if there is one (optional) <input name="root" autocomplete="off" data-lang-text value="${d("root", cur.root)}"></label>
        <div class="two"><label>Where it comes from <select name="layer">${layers}</select></label>
        <label>Details (optional) <input name="detail" autocomplete="off" value="${d("detail", cur.origin?.detail)}"></label></div>
        <label>What saying it tells people (optional) <input name="social" autocomplete="off" value="${d("social", cur.social)}"></label>
        ${recRow(cur.note_audio ? "Record the explanation again" : "Record them explaining it")}
        ${cur.note_audio ? `<button type="button" class="link" data-r="play" data-id="${esc(cur.note_audio)}">▶︎ their explanation</button>` : ""}
        <div class="controls"><button type="submit">Save</button>${s.words[w] ? `<button type="button" class="link danger" data-r="delWord">Remove note</button>` : ""}<button type="button" data-r="closeWord">Close</button></div>
      </form>` : "";
    if (!words.length) return `${head("words")}${steps()}
      <p>Word notes need lines that are written down. Write some lines down first, or skip this step. ${tip("A word note is what the speaker says about a word: what it means, how it is built, where it comes from. You can record them explaining it instead of typing.")}</p>
      <div class="controls bottom"><button data-r="stage" data-s="lines">Back to lines</button><button data-r="stage" data-s="readback">Next: listen back</button></div>`;
    return `${head("words")}${steps()}
      <p class="sub">Tap a word to add what ${esc(creditOf(s.told_by))} says about it. Only note what they want to say. "Unknown" is a fine answer for where a word comes from. Words without a note still show in the scene. ${tip("You can record them explaining a word instead of typing. Learners hear their explanation when they tap the word.")}</p>
      <div class="chips">${chips}</div>${form}
      <form id="r-notice"><label>Anything they want learners to notice (optional) <textarea name="notice" rows="3">${d("notice", s.curiosity?.body)}</textarea></label></form>
      <div class="controls bottom"><button data-r="stage" data-s="readback">Next: listen back</button><button data-r="cancel">Finish later</button></div>`;
  }

  function renderReadback() {
    const s = R.scene;
    const byId = Object.fromEntries(s.speakers.map((p) => [p.id, p.name]));
    const lines = s.turns.map((t) => `<li class="lrow">${t.audio ? `<button type="button" class="playbig" data-r="play" data-id="${esc(t.audio)}" aria-label="Play">▶︎</button>` : `<span class="playbig" aria-hidden="true"></span>`}
      <div class="body"><b>${esc(byId[t.speaker])}</b>${t.text ? `<div class="said">${esc(t.text)}</div><div class="sub said">${esc(t.translation)}</div>` : `<div class="unwritten">Not written down yet</div>`}</div></li>`).join("");
    const missing = s.turns.filter((t) => !t.audio).length;
    return `${head("listen back")}${steps()}
      <p>Play the whole scene to ${esc(creditOf(s.told_by))}. If it is how they would say it, they confirm it. If not, go back and change it. ${tip("Confirming tells learners that the speaker heard the whole scene and agrees it is right. If anything changes later, it needs confirming again.")}</p>
      <ol class="history plain">${lines}</ol>
      ${missing ? `<p class="sub">${missing} line${missing > 1 ? "s have" : " has"} no recording.</p>` : ""}
      <div class="controls"><button class="big" data-r="playAll" ${s.turns.some((t) => t.audio) ? "" : "disabled"}>▶︎ Play it all</button></div>
      ${s.checked ? `<p class="banner">Confirmed by ${esc(creditOf(s.checked.by))} on ${esc(s.checked.date.slice(0, 10))}.</p>`
        : `<div class="verdicts"><button class="ok" data-r="confirm">${s.source?.type === "archive" ? "Checked against the source" : s.source?.type === "learner" ? "Checked with the language program" : `${esc(creditOf(s.told_by))} confirms it`}</button><button data-r="stage" data-s="lines">Needs changes</button></div>`}
      <div class="controls bottom"><button data-r="cancel">Done</button></div>`;
  }

  // Shown on the Teach home screen.
  function serverSection() {
    const j = sync.getJoin();
    if (!j) return `<h4>Community server ${tip("A computer your community runs that holds shared scenes. The steward, the person your community chose to look after it, decides who can hear what and gives each person a code. Without a server, everything stays on this phone.")}</h4>
      <p class="sub">If your community runs its own server, join it to share confirmed scenes with others, under your community's rules for who may hear what. The steward gives each person a code.</p>
      <form id="r-join" class="card"><label>Server <input name="url" autocomplete="off" value="${esc(R.draft.url || sync.defaultUrl())}"></label>
      <label>Your code <input name="code" autocomplete="off" autocapitalize="off"></label>
      <div class="controls"><button type="submit">Join</button></div></form>`;
    return `<h4>Community server ${tip("Sync sends confirmed scenes from this phone and brings back the ones you may hear. Withdraw removes a scene from the server and from everyone's phone at their next sync.")}</h4>
      <p class="sub">Joined ${esc(new URL(j.url).host)} as ${esc(j.name || "you")} (${esc((j.roles || []).join(", "))}). Sync shares confirmed scenes from this phone and brings back the ones you may hear. Anything withdrawn on the server is removed here too.</p>
      <div class="controls"><button data-r="sync">Sync now</button><button class="link" data-r="leave">Leave this server</button></div>`;
  }
  function homeSection() {
    const accessLabel = (id) => PACK.access.find((a) => a.id === id)?.label || id || "";
    const items = R.scenes.map((s) => `<li><b>${esc(s.title)}</b><div class="sub">${s.source?.type === "archive" ? "From an archive" : s.source?.type === "learner" ? `Said by ${esc(creditOf(s.told_by))}` : `Told by ${esc(creditOf(s.told_by))}`}${s.written_by ? `, written down by ${esc(s.written_by)}` : ""} · ${s.turns.length} lines · ${s.checked ? "confirmed" : "not yet confirmed"}${s.access ? ` · ${esc(accessLabel(s.access))}` : ""}${s.from_pack ? " · from a language pack" : s.from_server ? " · from the community server" : s.shared_at ? " · shared" : ""}</div>
      <div class="controls tight">${s.from_server || s.from_pack ? "" : `<button class="link" data-r="open" data-id="${esc(s.id)}">Open</button><button class="link" data-r="export" data-id="${esc(s.id)}">Export</button>`}${s.from_server || s.shared_at ? `<button class="link danger" data-r="withdraw" data-id="${esc(s.id)}">Withdraw from server</button>` : ""}${s.from_server ? "" : `<button class="link danger" data-r="delScene" data-id="${esc(s.id)}">Delete</button>`}</div></li>`).join("");
    return `${serverSection()}<h4>Scenes recorded with speakers ${tip("Scenes recorded on this phone, and scenes received from your community's server. Open one to keep recording, write lines down, or have the speaker confirm it.")}</h4>
      ${items ? `<ul class="history">${items}</ul>` : `<p class="empty">None yet.</p>`}
      <div class="controls"><button data-r="importPick">Import a scene</button><button data-r="bulk">Import recordings from a spreadsheet</button><button data-r="mukurtu">Export for Mukurtu</button><button data-r="packExport">Export language pack</button><button data-r="packPick">Import a language pack</button>${tip("Export language pack: one zip with this language's rules and every scene recorded here, with each speaker's consent attached to their scenes. Other tools read it, and so can another phone. Import a language pack: add the scenes from such a zip. Import a scene: open a scene file someone exported from another phone. Import recordings from a spreadsheet: bring in an archive's catalogue with its recordings. Export for Mukurtu: Mukurtu is a free platform many tribes and archives use to keep their own collections under their own rules. This makes a file of confirmed scenes that its importer accepts.")}</div>
      <input type="file" id="r-import" accept="application/json" hidden><input type="file" id="r-packfile" accept=".zip,application/zip" hidden>`;
  }

  // ---------- bulk import (archive spreadsheets, Mukurtu exports) ----------
  // A spreadsheet with one row per line, and the recordings it names. Rows sharing a scene column become one scene.
  const FIELDS = [
    ["scene", "Scene or item (rows with the same value become one scene)", /scene|title|item|story|digital heritage/i],
    ["text", "The line, as said", /transcri|text|line|utterance|original/i],
    ["translation", `Translation into ${PACK.glossLanguage}`, /transl|english|espa|gloss|meaning/i],
    ["audio", "Recording file name", /file|media|audio|recording|wav|mp3/i],
    ["speaker", "Who says the line", /speaker|creator|narrator|consultant|voice/i],
    ["citation", "Archive citation", /citation|source|identifier|call|collection|archive/i],
    ["order", "Line order", /order|seq|number|line ?no|index/i],
  ];
  function renderBulk() {
    const B = R.bulk || {};
    if (!B.rows) return `<h1>Import recordings</h1>
      <p class="setting">Bring in recordings described in a spreadsheet: an archive's catalogue, a linguist's notes, or a Mukurtu export. One row per line; rows that share a scene or item become one scene. Nothing is shared by importing, and each scene still has to be checked.</p>
      <form id="r-bulk1" class="card">
        <label>Spreadsheet (CSV) <input type="file" name="csv" accept=".csv,text/csv,text/plain" required></label>
        <label>Recordings it names (optional, choose several) <input type="file" name="audio" accept="audio/*,video/*" multiple></label>
        <div class="controls"><button type="submit">Next</button><button type="button" data-r="cancel">Cancel</button></div>
      </form>`;
    const col = (k) => `<select name="col_${k}"><option value="">(none)</option>${B.header.map((h) => `<option ${B.map[k] === h ? "selected" : ""}>${esc(h)}</option>`).join("")}</select>`;
    const opts = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`).join("");
    return `<h1>Import recordings</h1>
      <p class="sub">${B.rows.length} rows, ${B.files.length} recordings chosen. Say which column holds what.</p>
      <form id="r-bulk2" class="card">
        <p class="sub">The app guessed from the column names. Check each one. ${tip("Each box asks which column of your spreadsheet holds that information. Choose (none) if the spreadsheet doesn't have it. Rows need either the line written down or a recording.")}</p>
        ${FIELDS.map(([k, label]) => `<label>${esc(label)} ${col(k)}</label>`).join("")}
        <label>Where these come from <select name="source">${opts([["archive", "An archive"], ["speaker", "Speakers, recorded by us"], ["learner", "Learners"]], "archive")}</select></label>
        <label>Citation for all rows, if there is no column <input name="citation" autocomplete="off" placeholder="collection, who recorded it, year"></label>
        <label>Who gave permission to use them <input name="permission" autocomplete="off"></label>
        ${PACK.varieties.length ? `<label>Variety <select name="variety">${opts(PACK.varieties.map((x) => [x, x]))}</select></label>` : ""}
        <label>Who may hear them, if shared <select name="access">${opts(PACK.access.map((a) => [a.id, a.label]), PACK.defaultAccess)}</select></label>
        <div class="controls"><button type="submit">Import</button><button type="button" data-r="cancel">Cancel</button></div>
      </form>`;
  }
  async function bulkRead(fd) {
    const csv = fd.get("csv"); if (!csv?.size) throw new Error("Choose the spreadsheet.");
    const { header, rows } = parseCSV(await csv.text());
    if (!header.length || !rows.length) throw new Error("That spreadsheet has no rows.");
    const map = {};
    for (const [k, , re] of FIELDS) map[k] = header.find((h) => re.test(h) && !Object.values(map).includes(h)) || "";
    R.bulk = { header, rows, map, files: fd.getAll("audio").filter((f) => f.size) };
  }
  async function bulkImport(fd) {
    const B = R.bulk, col = (k) => String(fd.get(`col_${k}`) || ""), v = (k) => String(fd.get(k) || "").trim();
    if (!col("text") && !col("audio")) throw new Error("Say which column holds the line or its recording.");
    const type = v("source"), citeAll = v("citation");
    if (type === "archive" && !col("citation") && !citeAll) throw new Error("Give a citation, as a column or for all rows.");
    const byName = new Map(B.files.map((f) => [f.name.toLowerCase(), f]));
    const findFile = (name) => { if (!name) return null; const base = name.split(/[\\/]/).pop().toLowerCase(); return byName.get(base) || [...byName.entries()].find(([k]) => k.replace(/\.[^.]+$/, "") === base.replace(/\.[^.]+$/, ""))?.[1] || null; };
    const groups = new Map();
    B.rows.forEach((r, i) => { const key = (col("scene") && r[col("scene")]) || (col("scene") ? `Row ${i + 2}` : "Imported recordings"); (groups.get(key) || groups.set(key, []).get(key)).push(r); });
    let scenes = 0, lines = 0, matched = 0; const missing = [];
    for (const [title, rows] of groups) {
      if (col("order")) rows.sort((a, b) => Number(a[col("order")]) - Number(b[col("order")]));
      const names = [...new Set(rows.map((r) => (col("speaker") && r[col("speaker")]) || "").filter(Boolean))];
      const ids = Object.fromEntries(names.map((n, i) => [n, String.fromCharCode(65 + (i % 26)) + (i >= 26 ? i : "")]));
      const now = new Date().toISOString(), id = uid("rs"), turns = [];
      for (const r of rows) {
        const text = nfc((col("text") && r[col("text")]) || ""); const f = findFile(col("audio") && r[col("audio")]);
        if (!text && !f) { if (col("audio") && r[col("audio")]) missing.push(r[col("audio")]); continue; }
        let audio = null;
        if (f) { audio = `a-imp-${uid("x")}`; await store.put("audio", { id: audio, scene_id: id, blob: f, mime: f.type || "audio/mpeg" }); matched++; }
        else if (col("audio") && r[col("audio")]) missing.push(r[col("audio")]);
        turns.push({ speaker: ids[col("speaker") && r[col("speaker")]] || "A", text, translation: col("translation") ? r[col("translation")] || "" : "", audio });
      }
      if (!turns.length) continue;
      const citation = (col("citation") && rows[0][col("citation")]) || citeAll;
      await store.put("scenes", { id, lang: PACK.id, date: now.slice(0, 10), title, situation: title, setting: "", tier: "imported",
        speakers: names.length ? names.map((n) => ({ id: ids[n], name: n, role: "" })) : [{ id: "A", name: type === "archive" ? "Recording" : "Speaker", role: "" }],
        turns, words: {}, curiosity: { title: "", body: "" }, source: { type, citation, permission: v("permission") },
        orthography: PACK.orthographies[0]?.id || "", access: v("access") || PACK.defaultAccess, variety: v("variety") || PACK.shortName,
        told_by: `ext:${names[0] || citation || "an archive"}`, written_by: "", checked: null, imported: true, created: now, updated: now });
      scenes++; lines += turns.length;
    }
    R.bulk = null; R.stage = null; await refresh(); ctx.onScenesChanged?.();
    toast(`Imported ${scenes} scene${scenes === 1 ? "" : "s"}, ${lines} lines, ${matched} recordings.${missing.length ? ` ${missing.length} named recordings were not among the files chosen.` : ""} Each scene needs checking before learners see it.`, 9000);
    ctx.rerender();
  }

  // ---------- export for Mukurtu ----------
  // Confirmed scenes as Mukurtu import sheets plus the recordings, in one ZIP. Column names follow Mukurtu's
  // field labels; each site's exact template is at /admin/import/format, so the steward checks them there.
  async function exportMukurtu() {
    const scenes = R.scenes.filter((s) => s.checked && !s.from_server && !s.from_pack);
    if (!scenes.length) return toast("No confirmed scenes to export yet.");
    const protocol = (id) => PACK.access.find((a) => a.id === id)?.mukurtu || "";
    const files = [], media = [], items = [];
    for (const s of scenes) {
      const names = [];
      for (const [i, t] of s.turns.entries()) {
        if (!t.audio) continue;
        const a = await store.get("audio", t.audio); if (!a) continue;
        const ext = (a.mime.split("/")[1] || "webm").split(";")[0];
        const name = `${s.id}-${String(i + 1).padStart(2, "0")}.${ext}`;
        files.push({ name: `media/${name}`, data: a.blob }); names.push(name);
        media.push({ "Name": `${s.title}, line ${i + 1}`, "Media file": name, "Transcription": t.text, "Cultural Protocols > Protocols": protocol(s.access), "Cultural Protocols > Sharing Setting": "any" });
      }
      const transcript = s.turns.map((t) => `${s.speakers.find((p) => p.id === t.speaker)?.name || t.speaker}: ${t.text}${t.translation ? ` (${t.translation})` : ""}`).join("\n");
      items.push({ "Title": s.title, "Summary": s.setting || s.situation || "", "Description": transcript,
        "Creator": creditOf(s.told_by), "Contributor": s.written_by || "", "Language": PACK.name, "Source": s.source?.citation || "",
        "Media assets": names.join(";"), "Cultural Protocols > Protocols": protocol(s.access), "Cultural Protocols > Sharing Setting": "any", "Serambi access level": s.access || "" });
    }
    const mHead = ["Name", "Media file", "Transcription", "Cultural Protocols > Protocols", "Cultural Protocols > Sharing Setting"];
    const iHead = ["Title", "Summary", "Description", "Creator", "Contributor", "Language", "Source", "Media assets", "Cultural Protocols > Protocols", "Cultural Protocols > Sharing Setting", "Serambi access level"];
    files.push({ name: "audio-media.csv", data: toCSV(mHead, media) }, { name: "digital-heritage-items.csv", data: toCSV(iHead, items) },
      { name: "README.txt", data: `Scenes from Serambi (Enseña Común) for import into Mukurtu.\r\n\r\nImport audio-media.csv with the files in media/ first, then digital-heritage-items.csv.\r\nColumn names follow Mukurtu's field labels. Your site's exact template is under Dashboard > Import format information (/admin/import/format); rename columns there if they differ.\r\nCultural protocols come from the language pack (access levels with a "mukurtu" name). Rows with an empty protocol need one before import.\r\nOnly scenes confirmed by their speaker or checked against their source are included.\r\n` });
    const blob = await zip(files), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `mukurtu-${PACK.id}-${new Date().toISOString().slice(0, 10)}.zip`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast(`Exported ${scenes.length} scene${scenes.length === 1 ? "" : "s"} for Mukurtu.`);
  }

  function render() {
    return { setup: renderSetup, lines: renderLines, words: renderWords, readback: renderReadback, bulk: renderBulk }[R.stage]();
  }

  // ---------- learners' view ----------
  // Scenes for the Scene and Past views, with recordings as playable URLs.
  let urls = [];
  async function learnerScenes() {
    await refresh();
    urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
    const url = async (id) => { const a = id && await store.get("audio", id); if (!a) return undefined; const u = URL.createObjectURL(a.blob); urls.push(u); return u; };
    const out = [];
    for (const s of R.scenes) {
      if (s.turns.length < (s.source?.type === "archive" ? 1 : 2) || !sync.visibleHere(s)) continue;
      const turns = []; for (const t of s.turns) turns.push({ ...t, audio: await url(t.audio) });
      const words = {}; for (const [k, w] of Object.entries(s.words)) words[k] = { ...w, note_audio: await url(w.note_audio) };
      out.push({ ...s, turns, words, recorded: true, credit: { told: creditOf(s.told_by), written: s.written_by, source: s.source, shared_by: s.from_server ? s.shared_by_name : "",  checked: s.checked ? { by: creditOf(s.checked.by), date: s.checked.date } : null } });
    }
    return out;
  }

  // ---------- export / import ----------
  async function exportScene(id) {
    const s = await store.get("scenes", id), sp = speaker(s.told_by);
    const audio = {};
    for (const aid of store.sceneAudioIds(s)) { const a = await store.get("audio", aid); if (a) audio[aid] = { mime: a.mime, b64: await store.blobToB64(a.blob) }; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "serambi", kind: "scene-export", version: 1, lang: PACK.id, exported: new Date().toISOString(), scene: s, speaker: sp ? { id: sp.id, credit: sp.credit || "", variety: sp.variety, consent: sp.consent } : null, audio })], { type: "application/json" }));
    a.download = `scene-${PACK.id}-${s.id}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    if (!sp?.consent?.share) toast(`${creditOf(s.told_by)} has not agreed to sharing outside the project. Keep this file within it.`, 7000);
  }
  async function importScene(file) {
    const j = JSON.parse(await file.text());
    if (j.kind !== "scene-export" || !j.scene) throw new Error("That is not a scene export.");
    if (j.lang !== PACK.id) throw new Error(`That scene is for another language pack (${j.lang}).`);
    if (j.speaker && !(await store.get("speakers", j.speaker.id))) await store.put("speakers", j.speaker);
    for (const [id, a] of Object.entries(j.audio || {})) await store.put("audio", { id, scene_id: j.scene.id, blob: store.b64ToBlob(a.b64, a.mime), mime: a.mime });
    await store.put("scenes", j.scene);
    await refresh(); ctx.onScenesChanged?.(); toast(`Imported "${j.scene.title}".`); ctx.rerender();
  }

  // ---------- language pack (docs/PACK-FORMAT.md) ----------
  const extOf = (mime) => (/mp4|aac|m4a/.test(mime) ? "m4a" : /ogg/.test(mime) ? "ogg" : "webm");
  async function exportPack() {
    await refresh();
    const mine = R.scenes.filter((s) => !s.from_server && !s.from_pack && s.turns.length && (speaker(s.told_by)?.consent?.document || s.source?.type === "archive"));
    if (!mine.length) return toast("No scenes to put in a pack yet. Scenes need a speaker who agreed to documentation.");
    const files = [], paths = {}, scenePaths = [], noShare = new Set();
    const keep = async (id) => {
      if (!id) return undefined; if (paths[id]) return paths[id];
      const a = await store.get("audio", id); if (!a) return undefined;
      const path = `audio/${id}.${extOf(a.mime)}`; files.push({ name: path, data: a.blob }); return (paths[id] = path);
    };
    for (const s of mine) {
      const sp = speaker(s.told_by), c = sp?.consent || {};
      if (!c.share) noShare.add(creditOf(s.told_by));
      const turns = []; for (const t of s.turns) turns.push({ speaker: t.speaker, text: t.text, translation: t.translation, ...(t.audio && (await keep(t.audio)) ? { audio: paths[t.audio] } : {}) });
      const words = {}; for (const [k, w] of Object.entries(s.words || {})) { const { note_audio, by, ...rest } = w; words[k] = { ...rest, ...(note_audio && (await keep(note_audio)) ? { note_audio: paths[note_audio] } : {}) }; }
      const scene = { id: s.id, date: s.date, title: s.title, setting: s.setting, tier: s.tier, speakers: s.speakers, turns, words, curiosity: s.curiosity,
        access: s.access, ...(s.season ? { season: s.season } : {}), variety: s.variety, orthography: s.orthography, ...(s.source ? { source: s.source } : {}),
        credit: { told: creditOf(s.told_by), written: s.written_by || "", checked: s.checked ? { by: creditOf(s.checked.by), date: s.checked.date } : null,
          consent: { improve: !!c.improve, document: !!c.document, train: !!c.train, share: !!c.share } } };
      const file = `scenes/${s.id}.json`; files.push({ name: file, data: JSON.stringify(scene, null, 1) }); scenePaths.push(file);
    }
    const m = { ...packToData(PACK), scenes: scenePaths, samples: [], exported: new Date().toISOString().slice(0, 10), generator: "Serambi (Enseña Común)" };
    files.unshift({ name: "pack.json", data: JSON.stringify(m, null, 1) },
      { name: "README.txt", data: `Language pack: ${PACK.name}\r\nFormat: ${FORMAT} version ${VERSION}.\r\nscenes/ holds each scene; audio/ holds the recordings. Each scene says, under credit.consent, what its speaker agreed to: improve (testing the tool), document (keeping recordings), train (training a model), share (leaving the project). Tools that read this pack must follow it.\r\nThe community decides where this file goes. ${noShare.size ? `Not agreed to sharing outside the project: ${[...noShare].join(", ")}.` : ""}\r\n` });
    const a = document.createElement("a"); a.href = URL.createObjectURL(await zip(files)); a.download = `pack-${PACK.id}-${m.exported}.zip`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast(`Exported ${mine.length} scene${mine.length === 1 ? "" : "s"}.${noShare.size ? ` ${[...noShare].join(", ")} ${noShare.size > 1 ? "have" : "has"} not agreed to sharing outside the project. Keep this file within it.` : ""}`, noShare.size ? 9000 : 4000);
  }
  async function importPack(file) {
    const f = await unzip(file), pj = f["pack.json"];
    if (!pj) throw new Error("That zip has no pack.json. It is not a language pack.");
    const m = JSON.parse(await pj.text());
    if (m.format !== FORMAT) throw new Error("That zip is not a language pack.");
    if (m.version > VERSION) throw new Error(`That pack is version ${m.version}; this app reads version ${VERSION}.`);
    if (m.id !== PACK.id) throw new Error(`That pack is for another language (${m.name || m.id}). Open that pack first.`);
    let n = 0, lines = 0;
    for (const sp of m.scenes || []) {
      const s = JSON.parse(await f[sp].text()), c = s.credit || {}, now = new Date().toISOString();
      const ids = {}; const take = async (path) => { if (!path || !f[path]) return null; if (ids[path]) return ids[path]; const id = `a-${s.id}-${Object.keys(ids).length + 1}`; ids[path] = id; await store.put("audio", { id, scene_id: s.id, blob: f[path], mime: f[path].type || "audio/webm" }); return id; };
      const turns = []; for (const t of s.turns || []) turns.push({ speaker: t.speaker, text: t.text || "", translation: t.translation || "", audio: await take(t.audio) });
      const words = {}; for (const [k, w] of Object.entries(s.words || {})) words[k] = { ...w, note_audio: await take(w.note_audio) };
      await store.put("scenes", { id: s.id, lang: PACK.id, date: s.date || now.slice(0, 10), title: s.title, situation: s.title, setting: s.setting || "", tier: s.tier || "from a pack", speakers: s.speakers, turns, words, curiosity: s.curiosity || { title: "", body: "" },
        source: s.source, access: s.access || PACK.defaultAccess, season: s.season, orthography: s.orthography, variety: s.variety,
        told_by: `ext:${c.told || "a speaker"}`, written_by: c.written || "", checked: c.checked ? { by: `ext:${c.checked.by || c.told || ""}`, date: c.checked.date } : null,
        from_pack: true, consent: c.consent || null, created: now, updated: now });
      n++; lines += turns.length;
    }
    await refresh(); ctx.onScenesChanged?.(); ctx.rerender();
    toast(`Added ${n} scene${n === 1 ? "" : "s"} (${lines} lines) from the pack.`, 5000);
  }

  // ---------- events ----------
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-r]"); if (!b) return;
    const s = R.scene;
    try {
      switch (b.dataset.r) {
        case "new": await refresh(); R.stage = "setup"; R.draft = {}; return ctx.rerender();
        case "cancel": if (rec.recording) await rec.stop(); rec.clear(); R.bulk = null; R.stage = null; R.scene = null; R.line = null; R.word = null; R.draft = {}; R.next = null; R.writing = false; await refresh(); return ctx.rerender();
        case "open": R.next = null; R.writing = false; R.scene = await store.get("scenes", b.dataset.id); R.stage = R.scene.turns.length >= 2 || R.scene.imported ? "readback" : "lines"; R.line = null; R.draft = {}; return ctx.rerender();
        case "stage": {
          if (R.stage === "words") await saveNotice();
          if (rec.recording) await rec.stop(); rec.clear(); R.line = null; R.word = null; R.writing = false; R.draft = {}; R.stage = b.dataset.s; window.scrollTo(0, 0); return ctx.rerender();
        }
        case "startRec": return rec.start();
        case "stopRec": return rec.stop();
        case "clearRec": rec.clear(); return rerender();
        case "play": return play(b.dataset.id);
        case "playAll": return playAll();
        case "editLine": if (rec.recording) await rec.stop(); rec.clear(); R.writing = false; R.line = Number(b.dataset.i); R.draft = {}; return ctx.rerender();
        case "cancelLine": if (rec.recording) await rec.stop(); rec.clear(); R.line = null; R.writing = false; R.draft = {}; return ctx.rerender();
        case "writeLine": rec.clear(); R.line = null; R.writing = true; R.draft = {}; return ctx.rerender();
        case "recLine": {
          if (!rec.recording) { rec.clear(); R.next = nextPart(); return rec.start(); }
          const audio = await keepClip("line"); if (!audio) return ctx.rerender();
          const who = R.next || nextPart();
          s.turns.push({ speaker: who, text: "", translation: "", audio });
          R.next = s.speakers.find((p) => p.id !== who)?.id || who;
          await saveScene(); return ctx.rerender();
        }
        case "delLine": {
          if (!confirm("Remove this line and its recording?")) return;
          const [t] = s.turns.splice(Number(b.dataset.i), 1);
          if (t.audio) await store.del("audio", t.audio);
          R.line = null; await saveScene(); return ctx.rerender();
        }
        case "word": rec.clear(); R.word = b.dataset.w; R.draft = {}; return ctx.rerender();
        case "closeWord": rec.clear(); R.word = null; R.draft = {}; return ctx.rerender();
        case "delWord": {
          const w = s.words[R.word]; if (w?.note_audio) await store.del("audio", w.note_audio);
          delete s.words[R.word]; R.word = null; R.draft = {}; await saveScene(); return ctx.rerender();
        }
        case "confirm": {
          s.checked = { by: s.told_by, date: new Date().toISOString() };
          await saveScene(false); toast("Confirmed. Learners see it under Past scenes."); return ctx.rerender();
        }
        case "export": return exportScene(b.dataset.id);
        case "bulk": R.bulk = null; R.stage = "bulk"; return ctx.rerender();
        case "mukurtu": return exportMukurtu();
        case "sync": {
          b.disabled = true; toast("Syncing…");
          const r = await sync.sync(PACK.id, creditOf);
          await refresh(); ctx.onScenesChanged?.();
          toast(`Shared ${r.pushed}, received ${r.pulled}${r.removed ? `, removed ${r.removed} withdrawn` : ""}.`, 6000); return ctx.rerender();
        }
        case "leave": if (!confirm("Leave this server? Scenes you received stay on this phone until you delete them.")) return; sync.setJoin(null); return ctx.rerender();
        case "withdraw": {
          const sc = await store.get("scenes", b.dataset.id);
          if (!confirm(`Withdraw "${sc.title}" from the community server? It is deleted there, and from other phones when they next sync.`)) return;
          await sync.withdraw(PACK.id, sc); await refresh(); ctx.onScenesChanged?.(); toast("Withdrawn."); return ctx.rerender();
        }
        case "importPick": return document.getElementById("r-import")?.click();
        case "packExport": return exportPack();
        case "packPick": return document.getElementById("r-packfile")?.click();
        case "delScene": {
          const sc = await store.get("scenes", b.dataset.id);
          if (!confirm(`Delete "${sc.title}" and all its recordings from this device?`)) return;
          await store.deleteScene(sc); await refresh(); ctx.onScenesChanged?.(); return ctx.rerender();
        }
      }
    } catch (e) { console.error(e); toast(e.message, 6000); }
  });

  async function saveNotice() {
    const el = document.querySelector("#r-notice [name=notice]"); if (!el || !R.scene) return;
    const body = el.value.trim();
    if ((R.scene.curiosity?.body || "") !== body) { R.scene.curiosity = { title: "What to notice", body }; await saveScene(); }
  }

  document.addEventListener("submit", async (ev) => {
    const f = ev.target, id = f.getAttribute("id");
    if (!["r-setup", "r-line", "r-word", "r-notice", "r-join", "r-bulk1", "r-bulk2"].includes(id)) return;
    ev.preventDefault();
    const fd = new FormData(f), v = (k) => String(fd.get(k) || "").trim();
    try {
      if (id === "r-bulk1") { await bulkRead(new FormData(f)); return ctx.rerender(); }
      if (id === "r-bulk2") return bulkImport(new FormData(f));
      if (id === "r-join") {
        const me = await sync.join(v("url"), v("code"));
        toast(`Joined as ${me.name || "you"}.`); return ctx.rerender();
      }
      if (id === "r-setup") {
        const situation = fd.get("situation") === "__custom" ? v("custom") : v("situation");
        if (!situation) return toast("Say what happens in the scene.");
        const now = new Date().toISOString(), sp = speaker(v("speaker"));
        const source = { type: v("source") || "speaker", citation: v("citation"), permission: v("permission") };
        if (source.type === "archive" && !source.citation) return toast("Say which archive item this comes from.");
        const sfrom = Number(v("sfrom")), sto = Number(v("sto"));
        R.scene = { id: uid("rs"), lang: PACK.id, source, orthography: v("orthography") || PACK.orthographies[0]?.id || "", access: v("access") || PACK.defaultAccess,
          ...(sfrom && sto ? { season: { from: sfrom, to: sto } } : {}), date: now.slice(0, 10), title: situation.charAt(0).toUpperCase() + situation.slice(1), situation, setting: v("setting"), tier: "recorded with a speaker",
          speakers: [{ id: "A", name: v("a") || "Person 1", role: "" }, { id: "B", name: v("b") || "Person 2", role: "" }], turns: [], words: {}, curiosity: { title: "", body: "" },
          told_by: sp.id, variety: v("variety") || sp.variety, consent_id: sp.consent?.id || null, written_by: v("writer"), checked: null, created: now, updated: now };
        await saveScene(); R.stage = "lines"; R.line = null; R.draft = {}; return ctx.rerender();
      }
      if (id === "r-line") {
        const text = nfc(v("text"));
        const editing = R.line !== null && R.line < R.scene.turns.length;
        const old = editing ? R.scene.turns[R.line] : null;
        if (!text && !old?.audio && !rec.clip && !rec.recording) return toast("Write the line, or record it.");
        const audio = await keepClip("line");
        if (audio && old?.audio) await store.del("audio", old.audio);
        const turn = { speaker: v("part") || "A", text, translation: v("translation"), audio: audio || old?.audio || null };
        if (editing) R.scene.turns[R.line] = turn; else R.scene.turns.push(turn);
        R.next = R.scene.speakers.find((p) => p.id !== turn.speaker)?.id || null;
        R.line = null; R.writing = false; R.draft = {}; await saveScene(); return ctx.rerender();
      }
      if (id === "r-word") {
        const gloss = v("gloss"); if (!gloss) return toast("Write what the word means here.");
        const old = R.scene.words[R.word] || {};
        const note = await keepClip("word");
        if (note && old.note_audio) await store.del("audio", old.note_audio);
        R.scene.words[R.word] = { root: nfc(v("root")) || R.word, affixes: [], formation: v("formation"), gloss,
          origin: { layer: v("layer") || "Unknown", detail: v("detail"), confidence: "" }, social: v("social"), variety: "", note_audio: note || old.note_audio || null, by: R.scene.told_by };
        R.word = null; R.draft = {}; await saveScene(); return ctx.rerender();
      }
    } catch (e) { console.error(e); toast(e.message, 6000); }
  });
  document.addEventListener("change", (ev) => {
    if (ev.target.name === "nextpart") R.next = ev.target.value;
    if (ev.target.id === "r-packfile" && ev.target.files[0]) { importPack(ev.target.files[0]).catch((e) => toast(e.message, 7000)); ev.target.value = ""; return; }
    if (ev.target.id === "r-import" && ev.target.files[0]) importScene(ev.target.files[0]).catch((e) => toast(e.message, 6000));
    if (ev.target.name === "source" && ev.target.form?.getAttribute("id") === "r-setup") { R.draft.source = ev.target.value; const a = document.getElementById("r-archive"); if (a) a.hidden = ev.target.value !== "archive"; }
    if (ev.target.name === "situation" && ev.target.form?.getAttribute("id") === "r-setup") { const c = document.getElementById("r-custom"); if (c) c.hidden = ev.target.value !== "__custom"; }
  });

  refresh().catch((e) => console.error("record store", e));
  return { render, homeSection, learnerScenes, active: () => !!R.stage, refresh };
}
