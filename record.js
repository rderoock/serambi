// Recording a scene with a speaker. A younger person writes and records; the speaker tells the scene,
// explains words in their own voice, and confirms it when it is read back. No model is involved.
import * as store from "./engine/store.js";
import { createRecorder } from "./engine/recorder.js";
import { palette, paletteChars, nfc } from "./engine/palette.js";
import * as sync from "./engine/sync.js";

const WORD_RE = /[\p{L}\p{M}'’]+(?:-[\p{L}\p{M}'’]+)*/gu;
const norm = (w) => w.toLowerCase().replace(/’/g, "'");

export function initRecord(ctx) {
  const { PACK, esc, toast } = ctx;
  const R = { stage: null, scene: null, speakers: [], scenes: [], line: null, word: null, draft: {} };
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
  const steps = () => `<div class="steps">${[["lines", "Lines"], ["words", "Words"], ["readback", "Read back"]].map(([k, v]) =>
    `<button type="button" class="${R.stage === k ? "on" : ""}" data-r="stage" data-s="${k}">${v}</button>`).join("")}</div>`;

  // ---------- views ----------
  function renderSetup() {
    const ok = R.speakers.filter((p) => p.consent?.document);
    const opts = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`).join("");
    const SOURCE = { speaker: "A speaker tells it", learner: "A learner says it, from what they have learned", archive: "It comes from an archive recording or document" };
    const srcDefault = PACK.vitality === "reawakening" ? "learner" : "speaker";
    const src = R.draft.source || srcDefault;
    const months = [["", "any month"], ...["January","February","March","April","May","June","July","August","September","October","November","December"].map((m, i) => [String(i + 1), m])];
    const profile = `
        <label>Where it comes from <select name="source">${opts(PACK.sources.filter((x) => SOURCE[x]).map((x) => [x, SOURCE[x]]), src)}</select></label>
        <div id="r-archive" ${src === "archive" ? "" : "hidden"}>
          <label>Archive source <input name="citation" autocomplete="off" placeholder="collection, item, who recorded it, year" value="${d("citation")}"></label>
          <label>Who gave permission to use it <input name="permission" autocomplete="off" value="${d("permission")}"></label>
        </div>
        ${PACK.varieties.length ? `<label>Variety <select name="variety">${opts(PACK.varieties.map((x) => [x, x]), R.draft.variety)}</select></label>` : ""}
        ${PACK.orthographies.length > 1 ? `<label>Spelling system <select name="orthography">${opts(PACK.orthographies.map((o) => [o.id, o.name]), R.draft.orthography)}</select></label>` : ""}
        <label>Who may hear it, if it is shared <select name="access">${opts(PACK.access.map((a) => [a.id, a.label]), R.draft.access || PACK.defaultAccess)}</select></label>
        ${PACK.seasonal ? `<div class="two"><label>Only shown from <select name="sfrom">${opts(months, R.draft.sfrom || "")}</select></label><label>to <select name="sto">${opts(months, R.draft.sto || "")}</select></label></div>` : ""}`;
    if (!ok.length) return `<h1>Record a scene</h1>
      <p>Add the speaker first, and check that they agree to recordings being kept as language documentation. Scenes are kept so learners can hear them.</p>
      <div class="controls"><button data-r="cancel">Back</button></div>`;
    const sp = ok.map((p) => `<option value="${esc(p.id)}">${esc(p.credit || p.id)}</option>`).join("");
    const sit = situations.map((s) => `<option>${esc(s)}</option>`).join("");
    return `<h1>Record a scene</h1>
      <p class="setting">A speaker tells a short conversation from everyday life. You write it down and record them saying it, a line at a time. When it's done, you read it back to them and they confirm it.</p>
      <form id="r-setup">
        ${profile}
        <label>${PACK.vitality === "reawakening" ? "Who is saying it" : "Who is telling it"} <select name="speaker">${sp}</select></label>
        <label>Who is writing it down (optional) <input name="writer" autocomplete="off" placeholder="your name, as you want it shown"></label>
        <label>What happens <select name="situation">${sit}<option value="__custom">Something else…</option></select></label>
        <label id="r-custom" hidden>Describe it <input name="custom" autocomplete="off"></label>
        <label>Where, and who is there (optional) <input name="setting" autocomplete="off"></label>
        <div class="two"><label>First person <input name="a" placeholder="e.g. Grandmother" autocomplete="off" required></label>
        <label>Second person <input name="b" placeholder="e.g. Grandson" autocomplete="off" required></label></div>
        <p class="sub">Only speakers who agreed to recordings being kept are listed.</p>
        <div class="controls"><button type="submit">Start</button><button type="button" data-r="cancel">Cancel</button></div>
      </form>`;
  }

  function renderLines() {
    const s = R.scene, i = R.line;
    const editing = i !== null && i < s.turns.length ? s.turns[i] : null;
    const lines = s.turns.map((t, k) => `<li class="${k === i ? "editing" : ""}"><b>${esc(s.speakers.find((p) => p.id === t.speaker)?.name || t.speaker)}</b> ${esc(t.text)}
        <div class="sub">${esc(t.translation)}</div>
        <div class="controls tight">${t.audio ? `<button type="button" class="link" data-r="play" data-id="${esc(t.audio)}">▶︎ hear</button>` : `<span class="sub">no recording</span>`}
        <button type="button" class="link" data-r="editLine" data-i="${k}">Change</button><button type="button" class="link danger" data-r="delLine" data-i="${k}">Remove</button></div></li>`).join("");
    const next = s.turns.length ? (s.turns[s.turns.length - 1].speaker === "A" ? "B" : "A") : "A";
    const who = R.draft.part || editing?.speaker || next;
    const parts = s.speakers.map((p) => `<label class="radio"><input type="radio" name="part" value="${p.id}" ${who === p.id ? "checked" : ""}> ${esc(p.name)}</label>`).join("");
    return `${head("lines")}${steps()}
      ${lines ? `<ol class="history plain">${lines}</ol>` : `<p class="sub">Ask how the conversation starts. Write each line as it is said, then what it means, then record ${esc(creditOf(s.told_by))} saying it.</p>`}
      <form class="card" id="r-line">
        <h4>${editing ? `Change line ${i + 1}` : `Line ${s.turns.length + 1}`}</h4>
        <div class="parts">${parts}</div>
        ${palette(paletteChars(PACK, s.orthography), esc)}
        <label>As it is said <textarea name="text" rows="2" autocapitalize="sentences" data-lang-text>${d("text", editing?.text)}</textarea></label>
        <label>What it means, in ${esc(PACK.glossLanguage)} <input name="translation" autocomplete="off" value="${d("translation", editing?.translation)}"></label>
        ${recRow(editing?.audio ? "Record it again" : "Record them saying it")}
        <div class="controls"><button type="submit">${editing ? "Save change" : "Add line"}</button>${editing ? `<button type="button" data-r="cancelLine">Cancel</button>` : ""}</div>
      </form>
      <div class="controls bottom">${s.turns.length >= 2 ? `<button data-r="stage" data-s="words">Next: words</button>` : ""}<button data-r="cancel">Finish later</button></div>`;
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
    return `${head("words")}${steps()}
      <p class="sub">Tap a word to add what ${esc(creditOf(s.told_by))} says about it. Only note what they want to say. "Unknown" is a fine answer for where a word comes from. Words without a note still show in the scene.</p>
      <div class="chips">${chips}</div>${form}
      <form id="r-notice"><label>Anything they want learners to notice (optional) <textarea name="notice" rows="3">${d("notice", s.curiosity?.body)}</textarea></label></form>
      <div class="controls bottom"><button data-r="stage" data-s="readback">Next: read back</button><button data-r="cancel">Finish later</button></div>`;
  }

  function renderReadback() {
    const s = R.scene;
    const byId = Object.fromEntries(s.speakers.map((p) => [p.id, p.name]));
    const lines = s.turns.map((t) => `<li><b>${esc(byId[t.speaker])}</b> ${esc(t.text)}<div class="sub">${esc(t.translation)}</div></li>`).join("");
    const missing = s.turns.filter((t) => !t.audio).length;
    return `${head("read back")}${steps()}
      <p>Play or read the whole scene to ${esc(creditOf(s.told_by))}. If it is how they would say it, they confirm it. If not, go back and change it.</p>
      <ol class="history plain">${lines}</ol>
      ${missing ? `<p class="sub">${missing} line${missing > 1 ? "s have" : " has"} no recording.</p>` : ""}
      <div class="controls"><button data-r="playAll" ${s.turns.some((t) => t.audio) ? "" : "disabled"}>▶︎ Play it all</button></div>
      ${s.checked ? `<p class="banner">Confirmed by ${esc(creditOf(s.checked.by))} on ${esc(s.checked.date.slice(0, 10))}.</p>`
        : `<div class="verdicts"><button class="ok" data-r="confirm">${s.source?.type === "archive" ? "Checked against the source" : s.source?.type === "learner" ? "Checked with the language program" : `${esc(creditOf(s.told_by))} confirms it`}</button><button data-r="stage" data-s="lines">Needs changes</button></div>`}
      <div class="controls bottom"><button data-r="cancel">Done</button></div>`;
  }

  // Shown on the Teach home screen.
  function serverSection() {
    const j = sync.getJoin();
    if (!j) return `<h4>Community server</h4>
      <p class="sub">If your community runs its own server, join it to share confirmed scenes with others, under your community's rules for who may hear what. The steward gives each person a code.</p>
      <form id="r-join" class="card"><label>Server <input name="url" autocomplete="off" value="${esc(R.draft.url || sync.defaultUrl())}"></label>
      <label>Your code <input name="code" autocomplete="off" autocapitalize="off"></label>
      <div class="controls"><button type="submit">Join</button></div></form>`;
    return `<h4>Community server</h4>
      <p class="sub">Joined ${esc(new URL(j.url).host)} as ${esc(j.name || "you")} (${esc((j.roles || []).join(", "))}). Sync shares confirmed scenes from this phone and brings back the ones you may hear. Anything withdrawn on the server is removed here too.</p>
      <div class="controls"><button data-r="sync">Sync now</button><button class="link" data-r="leave">Leave this server</button></div>`;
  }
  function homeSection() {
    const accessLabel = (id) => PACK.access.find((a) => a.id === id)?.label || id || "";
    const items = R.scenes.map((s) => `<li><b>${esc(s.title)}</b><div class="sub">${s.source?.type === "archive" ? "From an archive" : s.source?.type === "learner" ? `Said by ${esc(creditOf(s.told_by))}` : `Told by ${esc(creditOf(s.told_by))}`}${s.written_by ? `, written down by ${esc(s.written_by)}` : ""} · ${s.turns.length} lines · ${s.checked ? "confirmed" : "not yet confirmed"}${s.access ? ` · ${esc(accessLabel(s.access))}` : ""}${s.from_server ? " · from the community server" : s.shared_at ? " · shared" : ""}</div>
      <div class="controls tight">${s.from_server ? "" : `<button class="link" data-r="open" data-id="${esc(s.id)}">Open</button><button class="link" data-r="export" data-id="${esc(s.id)}">Export</button>`}${s.from_server || s.shared_at ? `<button class="link danger" data-r="withdraw" data-id="${esc(s.id)}">Withdraw from server</button>` : ""}${s.from_server ? "" : `<button class="link danger" data-r="delScene" data-id="${esc(s.id)}">Delete</button>`}</div></li>`).join("");
    return `${serverSection()}<h4>Scenes recorded with speakers</h4>
      ${items ? `<ul class="history">${items}</ul>` : `<p class="empty">None yet.</p>`}
      <div class="controls"><button data-r="importPick">Import a scene</button></div>
      <input type="file" id="r-import" accept="application/json" hidden>`;
  }

  function render() {
    return { setup: renderSetup, lines: renderLines, words: renderWords, readback: renderReadback }[R.stage]();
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
      if (s.turns.length < 2 || !sync.visibleHere(s)) continue;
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

  // ---------- events ----------
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-r]"); if (!b) return;
    const s = R.scene;
    try {
      switch (b.dataset.r) {
        case "new": await refresh(); R.stage = "setup"; R.draft = {}; return ctx.rerender();
        case "cancel": if (rec.recording) await rec.stop(); rec.clear(); R.stage = null; R.scene = null; R.line = null; R.word = null; R.draft = {}; await refresh(); return ctx.rerender();
        case "open": R.scene = await store.get("scenes", b.dataset.id); R.stage = R.scene.turns.length >= 2 ? "readback" : "lines"; R.line = null; R.draft = {}; return ctx.rerender();
        case "stage": {
          if (R.stage === "words") await saveNotice();
          if (rec.recording) await rec.stop(); rec.clear(); R.line = null; R.word = null; R.draft = {}; R.stage = b.dataset.s; window.scrollTo(0, 0); return ctx.rerender();
        }
        case "startRec": return rec.start();
        case "stopRec": return rec.stop();
        case "clearRec": rec.clear(); return rerender();
        case "play": return play(b.dataset.id);
        case "playAll": return playAll();
        case "editLine": rec.clear(); R.line = Number(b.dataset.i); R.draft = {}; return ctx.rerender();
        case "cancelLine": rec.clear(); R.line = null; R.draft = {}; return ctx.rerender();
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
    if (!["r-setup", "r-line", "r-word", "r-notice", "r-join"].includes(id)) return;
    ev.preventDefault();
    const fd = new FormData(f), v = (k) => String(fd.get(k) || "").trim();
    try {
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
          speakers: [{ id: "A", name: v("a"), role: "" }, { id: "B", name: v("b"), role: "" }], turns: [], words: {}, curiosity: { title: "", body: "" },
          told_by: sp.id, variety: v("variety") || sp.variety, consent_id: sp.consent?.id || null, written_by: v("writer"), checked: null, created: now, updated: now };
        await saveScene(); R.stage = "lines"; R.line = null; R.draft = {}; return ctx.rerender();
      }
      if (id === "r-line") {
        const text = nfc(v("text")); if (!text) return toast("Write the line as it is said.");
        const editing = R.line !== null && R.line < R.scene.turns.length;
        const old = editing ? R.scene.turns[R.line] : null;
        const audio = await keepClip("line");
        if (audio && old?.audio) await store.del("audio", old.audio);
        const turn = { speaker: v("part") || "A", text, translation: v("translation"), audio: audio || old?.audio || null };
        if (editing) R.scene.turns[R.line] = turn; else R.scene.turns.push(turn);
        R.line = null; R.draft = {}; await saveScene(); return ctx.rerender();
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
    if (ev.target.id === "r-import" && ev.target.files[0]) importScene(ev.target.files[0]).catch((e) => toast(e.message, 6000));
    if (ev.target.name === "source" && ev.target.form?.getAttribute("id") === "r-setup") { R.draft.source = ev.target.value; const a = document.getElementById("r-archive"); if (a) a.hidden = ev.target.value !== "archive"; }
    if (ev.target.name === "situation" && ev.target.form?.getAttribute("id") === "r-setup") { const c = document.getElementById("r-custom"); if (c) c.hidden = ev.target.value !== "__custom"; }
  });

  refresh().catch((e) => console.error("record store", e));
  return { render, homeSection, learnerScenes, active: () => !!R.stage, refresh };
}
