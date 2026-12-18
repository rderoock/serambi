// Teach mode: the model is the learner, a speaker corrects it, a facilitator runs the session.
// Pilot implementation of docs/ENSENA.md. All data stays on this device until exported.
import { tip } from "./engine/tips.js";
import * as store from "./engine/store.js";
import { MODES, teachSystem, teachUser, retrieve } from "./engine/teach-prompt.js";
import { initRecord } from "./record.js";
import { palette, paletteChars, nfc } from "./engine/palette.js";

export function initTeach(ctx) {
  const { PACK, esc, toast } = ctx;
  const T = { stage: "home", speakers: [], sessions: [], session: null, turns: [], current: null, verdict: null, rec: null, recording: false, busy: false, showGloss: false, editingSpeaker: false, draft: {} };
  const uid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const situations = PACK.ladder.flatMap((l) => l.situations);
  // Keep whatever the facilitator has typed when the view re-renders (e.g. starting a recording).
  function captureDraft() {
    const f = document.getElementById("t-turn");
    if (!f) return;
    for (const el of f.querySelectorAll("textarea, input[name]")) T.draft[el.name] = el.value;
  }
  const rerender = () => { captureDraft(); ctx.rerender(); };
  const Rec = initRecord({ ...ctx, rerender: ctx.rerender });

  async function refresh() {
    T.speakers = (await store.all("speakers")).sort((a, b) => a.id.localeCompare(b.id));
    T.sessions = (await store.all("sessions")).sort((a, b) => b.started.localeCompare(a.started));
  }
  refresh().then(rerender).catch((e) => console.error("teach store", e));

  // ---------- model ----------
  async function nextAttempt() {
    const s = T.session;
    T.busy = true; T.current = null; T.verdict = null; T.showGloss = s.mode === "gloss"; rerender();
    try {
      const past = (await store.all("records")).filter((r) => r.session_id !== s.id);
      const recentText = T.turns.slice(-3).map((t) => `${t.model_attempt} ${t.correction_text || ""}`).join(" ");
      const retrieved = retrieve(past, { variety: s.variety, situation: s.situation, recentText });
      const text = await ctx.complete(ctx.getSettings(), {
        system: teachSystem(PACK, s), maxTokens: 800,
        messages: [{ role: "user", content: teachUser({ turns: T.turns, retrieved }) }],
      });
      const r = ctx.extractJSON(text);
      if (!r.attempt) throw new Error("No attempt in reply.");
      T.current = { attempt: String(r.attempt), gloss: String(r.gloss || ""), used: r.used || [], retrieved: retrieved.map((x) => x.id) };
    } catch (e) {
      console.error(e); toast(`Couldn't reach the model. ${e.message}`, 8000);
    } finally { T.busy = false; rerender(); }
  }

  // ---------- recording ----------
  async function startRec() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast("Recording isn't supported in this browser.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported?.(m)) || "";
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || mime || "audio/webm" });
        if (T.rec?.url) URL.revokeObjectURL(T.rec.url);
        T.rec = { blob, url: URL.createObjectURL(blob), mime: blob.type };
        T.recording = false; rerender();
      };
      mr.start(); T.recorder = mr; T.recording = true; rerender();
    } catch (e) { toast(`Microphone blocked. ${e.message}`, 6000); }
  }
  // Resolves once the recording is stored in T.rec, so a save right after Stop keeps it.
  const stopRec = () => new Promise((res) => {
    const mr = T.recorder; if (mr?.state !== "recording") return res();
    const done = mr.onstop; mr.onstop = (e) => { done(e); res(); }; mr.stop();
  });
  function clearRec() { if (T.rec?.url) URL.revokeObjectURL(T.rec.url); T.rec = null; }

  // ---------- saving a turn ----------
  async function saveTurn(form) {
    const s = T.session, c = T.current;
    const fd = new FormData(form);
    const correction = String(fd.get("correction") || "").trim();
    const reason = String(fd.get("reason") || "").trim();
    const reply = String(fd.get("reply") || "").trim();
    const verdict = T.verdict;
    if ((verdict === "corrected" || verdict === "elicited") && !correction && !T.rec?.blob && !T.recording) return toast(verdict === "elicited" ? "Record or write what the speaker said." : "Record or write the speaker's version.");
    if (T.recording) await stopRec();

    const id = uid("r");
    let audioId = null;
    if (T.rec?.blob) {
      audioId = `a-${id}`;
      await store.put("audio", { id: audioId, record_id: id, blob: T.rec.blob, mime: T.rec.mime });
    }
    const speaker = T.speakers.find((p) => p.id === s.speaker_id);
    const rec = {
      id, session_id: s.id, community: s.community, variety: s.variety, speaker_id: s.speaker_id, facilitator_id: s.facilitator_id,
      situation: s.situation, mode: s.mode, context: T.turns.map((t) => t.id),
      model_attempt: c.attempt, model_gloss: c.gloss, verdict,
      correction_text: verdict === "accepted" ? "" : nfc(correction), correction_audio: audioId, reason, reply,
      orthography: PACK.orthography || "standard", consent_id: speaker?.consent?.id || null,
      model_version: `${ctx.getSettings().provider}:${ctx.getSettings().model}`, used: c.used, retrieved: c.retrieved,
      timestamp: new Date().toISOString(),
    };
    await store.put("records", rec);
    T.turns.push(rec);
    s.turns = T.turns.length;
    s.accepted = T.turns.filter((t) => t.verdict === "accepted").length;
    await store.put("sessions", s);
    clearRec(); T.draft = {};
    await nextAttempt();
  }

  // ---------- stats ----------
  function stats(turns) {
    const scored = turns.filter((t) => t.verdict !== "elicited");
    const rate = (arr) => arr.length ? Math.round(100 * arr.filter((t) => t.verdict === "accepted").length / arr.length) : null;
    const half = Math.floor(scored.length / 2);
    return { n: turns.length, scored: scored.length, overall: rate(scored), first: rate(scored.slice(0, half)), second: rate(scored.slice(half)), withAudio: turns.filter((t) => t.correction_audio).length, withReason: turns.filter((t) => t.reason).length };
  }

  // ---------- export ----------
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  async function exportAll(sessionId) {
    const records = (await store.all("records")).filter((r) => !sessionId || r.session_id === sessionId);
    const sessions = (await store.all("sessions")).filter((s) => !sessionId || s.id === sessionId);
    const speakerIds = new Set(records.map((r) => r.speaker_id).concat(sessions.map((s) => s.speaker_id)));
    const speakers = (await store.all("speakers")).filter((p) => speakerIds.has(p.id));
    const audio = {};
    for (const r of records) if (r.correction_audio) {
      const a = await store.get("audio", r.correction_audio);
      if (a) audio[a.id] = { mime: a.mime, b64: await store.blobToB64(a.blob) };
    }
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    download(`serambi-teach-${PACK.id}-${stamp}.json`, JSON.stringify({ app: "serambi", kind: "teach-export", version: 1, lang: PACK.id, exported: new Date().toISOString(), speakers, sessions, records, audio }), "application/json");
    toast(`Exported ${records.length} turns, ${Object.keys(audio).length} recordings.`);
  }
  async function exportJSONL() {
    const records = await store.all("records");
    download(`serambi-teach-${PACK.id}-records.jsonl`, records.map((r) => JSON.stringify(r)).join("\n") + "\n", "application/jsonl");
  }

  // ---------- rendering ----------
  function render() {
    if (Rec.active()) return Rec.render();
    if (T.stage === "turn") return renderTurn();
    if (T.stage === "summary") return renderSummary();
    if (T.stage === "setup") return renderSetup();
    return renderHome();
  }

  function consentLine(c) {
    if (!c) return "no consent recorded";
    return ["improve", "document", "train", "share"].filter((k) => c[k]).map((k) => ({ improve: "tool testing", document: "documentation", train: "training", share: "sharing" }[k])).join(", ") || "none";
  }

  function speakerForm() {
    return `<form class="card" id="t-speaker">
      <h4>Add a speaker</h4>
      <label>Pseudonym ${tip("A made-up name like SG-01, so recordings and files don't carry the speaker's real name. Keep the list of who is who on paper or another device, not on this phone.")} <input name="pseudonym" required placeholder="e.g. SG-01" autocomplete="off"></label>
      <p class="sub">Don't use real names. Keep the key to who is who off this phone.</p>
      <label>Name to credit them by (optional) <input name="credit" autocomplete="off"></label>
      <p class="sub">Only if they want to be named on scenes they tell. Otherwise the pseudonym is shown.</p>
      <label>Variety ${tip("How this person speaks the language: their town, region or family way of speaking.")} <input name="variety" value="${esc(PACK.shortName)}"></label>
      <h4>What they agree to ${tip("Read each one to the speaker in the language they prefer, and tick only what they agree to. They can change their mind at any time.")}</h4>
      <label class="check"><input type="checkbox" name="improve"> Recordings and corrections are used to test and improve this tool ${tip("The team looks at their recordings and corrections to find and fix problems in this app. Needed for sessions where the speaker corrects the model.")}</label>
      <label class="check"><input type="checkbox" name="document"> Recordings can be kept as language documentation ${tip("Their recordings are kept so learners and the community can hear them later. Needed for recording scenes.")}</label>
      <label class="check"><input type="checkbox" name="train"> Corrections can be used to train a language model ${tip("Their recordings and corrections can be used to teach a computer model the language, on the community's own computer and under the community's terms.")}</label>
      <label class="check"><input type="checkbox" name="share"> Material can be shared outside this project ${tip("Files with their recordings can leave this project, for example to an archive or another community.")}</label>
      <p class="sub">They can withdraw at any time. Deleting a speaker removes everything recorded from them on this device.</p>
      <div class="controls"><button type="submit">Save speaker</button><button type="button" data-t="cancelSpeaker">Cancel</button></div>
    </form>`;
  }

  function renderHome() {
    const speakers = T.speakers.map((p) => `<li><b>${esc(p.credit || p.id)}</b>${p.credit ? ` (${esc(p.id)})` : ""} · ${esc(p.variety)}<div class="sub">Consent: ${esc(consentLine(p.consent))}</div>
      <button class="link danger" data-t="delSpeaker" data-id="${esc(p.id)}">Delete speaker and their data</button></li>`).join("");
    const sessions = T.sessions.map((s) => `<li><b>${esc(s.speaker_id)}</b> · ${esc(s.situation)}<div class="sub">${esc(s.started.slice(0, 10))} · ${esc(MODES[s.mode])} · ${s.turns || 0} turns${s.turns ? ` · ${s.accepted || 0} accepted` : ""}</div>
      <button class="link" data-t="openSession" data-id="${esc(s.id)}">Review</button></li>`).join("");
    return `<h1>Teach</h1>
      <p class="setting">Speakers teach here, usually with a younger person running the phone. They tell scenes for learners to hear, or they correct the model.</p>
      <h4>Speakers ${tip("The people who teach. Each one needs their agreement recorded before anything they say is kept.")}</h4>${speakers ? `<ul class="history">${speakers}</ul>` : `<p class="empty">Add a speaker first.</p>`}
      <div class="controls"><button data-t="addSpeaker">Add speaker</button></div>
      ${T.editingSpeaker ? speakerForm() : ""}
      <hr><h2 class="sec">Record a scene</h2>
      <p class="sub">A speaker tells a short everyday conversation and you record it, one line at a time. Writing it down can come later. At the end they listen to it all and confirm it. No model is involved.</p>
      <div class="controls"><button class="big" data-r="new" ${T.speakers.length ? "" : "disabled"}>● Record a scene</button></div>
      ${Rec.homeSection()}
      <hr><h2 class="sec">Correct the model ${tip("Only for languages the model already writes. It tries to say something, and the speaker says whether it sounds natural. Their corrections help the team see what the model gets wrong.")}</h2>
      <p class="sub">The model is the learner. The speaker accepts or corrects each line, and the model uses the corrections for the rest of the session.</p>
      ${ctx.configured() ? "" : `<div class="banner">This needs a model. Set one up in <a href="#" data-go="settings">Settings</a>.</div>`}
      <div class="controls"><button data-t="setup" ${T.speakers.length && ctx.configured() ? "" : "disabled"}>New session</button></div>
      <h4>Sessions</h4>${sessions ? `<ul class="history">${sessions}</ul>` : `<p class="empty">None yet.</p>`}
      <div class="controls"><button data-t="exportAll">Export everything</button><button data-t="exportJSONL">Export text only (JSONL)</button>${tip("Export everything makes one file with all sessions and their recordings. Remote participants send this file back. Export text only leaves out the audio. Aprende, the tool that trains a community's speech model, reads Export everything files.")}</div>`;
  }

  function renderSetup() {
    const sp = T.speakers.filter((p) => p.consent?.improve).map((p) => `<option value="${esc(p.id)}">${esc(p.id)} (${esc(p.variety)})</option>`).join("");
    if (!sp) return `<h1>New session</h1><p>Sessions are used to test and improve the tool. No speaker has agreed to that yet; they can still record scenes as documentation.</p><div class="controls"><button data-t="home">Back</button></div>`;
    const sit = situations.map((s) => `<option>${esc(s)}</option>`).join("");
    const modes = Object.entries(MODES).map(([k, v]) => `<option value="${k}" ${k === "gloss" ? "selected" : ""}>${esc(v)}</option>`).join("");
    return `<h1>New session</h1>
      <form id="t-setup">
        <label>Speaker <select name="speaker">${sp}</select></label>
        <label>Situation <select name="situation">${sit}<option value="__custom">Something else…</option></select></label>
        <label id="t-custom" hidden>Describe the situation <input name="custom" autocomplete="off"></label>
        <label>Mode ${tip("Ask: the model only asks how things are said, and the speaker answers. Attempt with gloss: the model tries to say it and shows what it means. Attempt: the model tries, and its translation is hidden unless you tap.")} <select name="mode">${modes}</select></label>
        <label>Facilitator (optional) ${tip("The person running the phone, if it isn't the speaker.")} <input name="facilitator" autocomplete="off"></label>
        <div class="controls"><button type="submit">Start</button><button type="button" data-t="home">Cancel</button></div>
      </form>`;
  }

  function verdictForm() {
    const v = T.verdict, s = T.session;
    const ask = s.mode === "ask";
    const label = { corrected: "How would they say it?", rejected: "What should it have been? (optional)", elicited: "What did they say?", accepted: "" }[v];
    const recBtn = `<div class="recrow">
        ${T.recording ? `<button type="button" class="recbtn big on" data-t="stopRec">■ Stop</button><span class="sub">Recording…</span>`
          : `<button type="button" class="recbtn big" data-t="startRec">● Record ${v === "accepted" ? "them saying it" : "their version"}</button>`}
        ${T.rec?.url ? `<audio controls src="${T.rec.url}"></audio><button type="button" class="link" data-t="clearRec">Discard</button>` : ""}
      </div>`;
    return `<form class="card" id="t-turn">
      ${recBtn}
      ${v !== "accepted" ? `${palette(paletteChars(PACK), esc)}<label>${label} ${tip("Record them first. Writing it down is optional when there is a recording; someone can write it down later by listening to it.")}<textarea name="correction" rows="2" autocapitalize="sentences" data-lang-text>${esc(T.draft.correction || "")}</textarea></label>
      <label>Why, if they said (optional)<input name="reason" autocomplete="off" value="${esc(T.draft.reason || "")}"></label>` : ""}
      ${ask ? "" : `<label>Their reply in character (optional)<input name="reply" autocomplete="off" value="${esc(T.draft.reply || "")}"></label>`}
      <div class="controls"><button type="submit">Save and continue</button><button type="button" data-t="unverdict">Back</button></div>
    </form>`;
  }

  function renderTurn() {
    const s = T.session, c = T.current;
    const st = stats(T.turns);
    const history = T.turns.slice(-4).map((t) => `<li><span class="sub">${esc(t.verdict)}</span> <span class="said">${esc(t.model_attempt)}</span>${t.correction_text ? `<div class="corr">→ ${esc(t.correction_text)}</div>` : ""}</li>`).join("");
    const attempt = T.busy ? `<div class="attempt"><div class="spinner"></div></div>`
      : c ? `<div class="attempt"><div class="big">${esc(c.attempt)}</div>
          ${s.mode !== "ask" && c.gloss ? (T.showGloss ? `<div class="sub">${esc(c.gloss)}</div>` : `<button class="link" data-t="showGloss">Show ${esc(PACK.glossLanguage)}</button>`) : ""}
          ${s.mode !== "ask" && ctx.canSpeak() ? `<button class="icon" data-speak="${esc(c.attempt)}">▶︎ Hear it</button>` : ""}
          ${c.used?.length ? `<div class="sub">Applied ${c.used.length} earlier correction${c.used.length > 1 ? "s" : ""}</div>` : ""}
        </div>`
      : `<div class="attempt"><button data-t="retry">Try again</button></div>`;
    const buttons = !c || T.busy || T.verdict ? "" : s.mode === "ask"
      ? `<div class="verdicts"><button data-t="verdict" data-v="elicited">Record their answer</button></div>`
      : `<div class="verdicts"><button class="ok" data-t="verdict" data-v="accepted">Natural</button><button data-t="verdict" data-v="corrected">Correct it</button><button class="bad" data-t="verdict" data-v="rejected">Wrong</button></div>`;
    return `<header class="scene-head">
        <div class="tier">teaching · ${esc(s.speaker_id)} · ${esc(MODES[s.mode])}</div>
        <h1>${esc(s.situation)}</h1>
        <p class="sub">${st.n} turns${st.overall !== null ? ` · ${st.overall}% accepted` : ""}</p>
      </header>
      ${history ? `<ul class="recent">${history}</ul>` : ""}
      ${attempt}${buttons}${T.verdict ? verdictForm() : ""}
      <div class="controls bottom"><button data-t="end">End session</button></div>`;
  }

  function renderSummary() {
    const s = T.session, st = stats(T.turns);
    const rows = T.turns.map((t, i) => `<li><span class="sub">${i + 1}. ${esc(t.verdict)}</span> <span class="said">${esc(t.model_attempt)}</span>
      ${t.correction_text ? `<div class="corr">→ ${esc(t.correction_text)}</div>` : ""}${t.reason ? `<div class="sub said">${esc(t.reason)}</div>` : ""}${t.reply ? `<div class="sub">Reply: <span class="said">${esc(t.reply)}</span></div>` : ""}
      ${t.correction_audio ? `<button class="link" data-t="play" data-id="${esc(t.correction_audio)}">▶︎ recording</button>` : ""}</li>`).join("");
    const trend = st.scored < 6 ? `<p class="sub">Too few turns to judge whether the model improved within the session (needs at least 6 scored turns).</p>` : st.first !== null && st.second !== null ? `<p>Accepted: ${st.first}% in the first half, ${st.second}% in the second.${st.second > st.first ? " The model improved within the session." : st.second === st.first ? " No change within the session." : " It got worse as the session went on; check whether corrections were being applied."}</p>` : "";
    return `<h1>Session summary</h1>
      <p class="setting">${esc(s.speaker_id)} · ${esc(s.situation)} · ${esc(MODES[s.mode])}</p>
      <p>${st.n} turns, ${st.withAudio} with audio, ${st.withReason} with a reason.</p>${trend}
      <ol class="history plain">${rows}</ol>
      <div class="controls"><button data-t="exportSession">Export this session</button><button data-t="home">Done</button></div>`;
  }

  // ---------- events ----------
  async function onClick(ev) {
    const b = ev.target.closest("[data-t]");
    if (!b) return;
    const a = b.dataset.t;
    try {
      switch (a) {
        case "addSpeaker": T.editingSpeaker = true; return rerender();
        case "cancelSpeaker": T.editingSpeaker = false; return rerender();
        case "delSpeaker": {
          if (!confirm(`Delete ${b.dataset.id} and every recording, correction and scene from them on this device? This can't be undone.`)) return;
          const n = await store.deleteSpeaker(b.dataset.id);
          await refresh(); await Rec.refresh(); ctx.onScenesChanged?.();
          toast(`Deleted ${n.scenes} scenes and ${n.records} turns from ${n.sessions} sessions.`); return rerender();
        }
        case "setup": T.stage = "setup"; return rerender();
        case "home": T.stage = "home"; T.session = null; T.turns = []; T.current = null; T.verdict = null; clearRec(); await refresh(); return rerender();
        case "verdict": T.verdict = b.dataset.v; T.draft = {}; return ctx.rerender();
        case "unverdict": T.verdict = null; T.draft = {}; if (T.recording) stopRec(); clearRec(); return rerender();
        case "showGloss": T.showGloss = true; return rerender();
        case "startRec": return startRec();
        case "stopRec": return stopRec();
        case "clearRec": clearRec(); return rerender();
        case "retry": return nextAttempt();
        case "end": if (T.recording) stopRec(); T.session.ended = new Date().toISOString(); await store.put("sessions", T.session); T.stage = "summary"; return rerender();
        case "openSession": {
          T.session = await store.get("sessions", b.dataset.id);
          T.turns = (await store.byIndex("records", "session_id", b.dataset.id)).sort((x, y) => x.timestamp.localeCompare(y.timestamp));
          T.stage = "summary"; return rerender();
        }
        case "play": {
          const rec = await store.get("audio", b.dataset.id);
          if (rec) { const url = URL.createObjectURL(rec.blob); const au = new Audio(url); au.onended = () => URL.revokeObjectURL(url); au.play(); }
          return;
        }
        case "exportAll": return exportAll();
        case "exportSession": return exportAll(T.session.id);
        case "exportJSONL": return exportJSONL();
      }
    } catch (e) { console.error(e); toast(e.message, 6000); }
  }

  async function onSubmit(ev) {
    const f = ev.target;
    const fid = f.getAttribute("id");
    if (!["t-speaker", "t-setup", "t-turn"].includes(fid)) return;
    ev.preventDefault();
    const fd = new FormData(f);
    try {
      if (fid === "t-speaker") {
        const id = String(fd.get("pseudonym")).trim();
        if (T.speakers.some((p) => p.id === id)) return toast("That pseudonym is taken.");
        if (!fd.get("improve") && !fd.get("document")) return toast("They need to agree to at least testing or documentation for anything to be kept.");
        const consent = { id: uid("c"), date: new Date().toISOString(), improve: !!fd.get("improve"), document: !!fd.get("document"), train: !!fd.get("train"), share: !!fd.get("share") };
        await store.put("speakers", { id, credit: String(fd.get("credit") || "").trim(), variety: String(fd.get("variety") || PACK.shortName).trim(), consent });
        await Rec.refresh();
        T.editingSpeaker = false; await refresh(); return rerender();
      }
      if (fid === "t-setup") {
        const situation = fd.get("situation") === "__custom" ? String(fd.get("custom") || "").trim() : String(fd.get("situation"));
        if (!situation) return toast("Describe the situation.");
        const speaker = T.speakers.find((p) => p.id === fd.get("speaker"));
        T.session = { id: uid("t"), lang: PACK.id, community: "pilot", variety: speaker.variety, speaker_id: speaker.id,
          facilitator_id: String(fd.get("facilitator") || "").trim() || null, situation, mode: String(fd.get("mode")), started: new Date().toISOString(), turns: 0, accepted: 0 };
        await store.put("sessions", T.session);
        T.turns = []; T.stage = "turn";
        return nextAttempt();
      }
      if (fid === "t-turn") return saveTurn(f);
    } catch (e) { console.error(e); toast(e.message, 6000); }
  }

  function onChange(ev) {
    if (ev.target.name === "situation" && ev.target.form?.getAttribute("id") === "t-setup") {
      const custom = document.getElementById("t-custom");
      if (custom) custom.hidden = ev.target.value !== "__custom";
    }
  }

  document.addEventListener("click", onClick);
  document.addEventListener("submit", onSubmit);
  document.addEventListener("change", onChange);

  return { render, refresh, learnerScenes: () => Rec.learnerScenes() };
}
