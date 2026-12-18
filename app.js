import { loadPack, listPacks, packError } from "./lang/index.js";
import { PROVIDERS, complete, extractJSON } from "./engine/providers.js";
import { BROWSER_MODELS, webgpuStatus, ensureEngine, removeModel, modelSource } from "./engine/browser-model.js";
import { sceneSystem, sceneUser, joinSystem, wordSystem, lineGrammarSystem, lineGrammarUser } from "./engine/prompts.js";
import { createRecorder } from "./engine/recorder.js";
import { STT_MODELS, DEFAULT_STT_MODEL, sttRoute, sttSource, loadDeviceAsr, transcribe, compareSpeech } from "./engine/stt.js";
import { initTeach } from "./teach.js";
import { initAsk } from "./ask.js";
import { LEVELS, SCENES_PER_LEVEL, levelOf } from "./engine/levels.js";
import { setLang } from "./engine/i18n.js";
import { tip } from "./engine/tips.js";

const PACK = await loadPack();
const SAMPLES = PACK.samples || [PACK.sample].filter(Boolean); // built-in scenes, easiest first
const POLICY = PACK.charter;                       // what the model may do with this language
const AUTHORED = [...(PACK.scenes || []), ...SAMPLES]; // scenes written by people, read-only
let RECORDED = [];                                // scenes recorded with speakers on this device (Teach tab)
const PEOPLE = () => [...RECORDED, ...AUTHORED];  // speaker-made scenes, newest recordings first

// ---------- storage ----------
const NS = `serambi.${PACK.id}`;
const KEY = { settings: "serambi.settings", scenes: `${NS}.scenes`, atlas: `${NS}.atlas`, askwords: `${NS}.askwords`, next: `${NS}.next` };
const load = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn("save failed", e); toast("Storage is full. Export and clear old scenes."); } };

// v0 stored data under un-namespaced keys; carry it over once.
for (const k of ["scenes", "atlas"]) {
  const old = localStorage.getItem(`serambi.${k}`);
  if (old && !localStorage.getItem(KEY[k])) { localStorage.setItem(KEY[k], old); localStorage.removeItem(`serambi.${k}`); }
}

const DEFAULT_SETTINGS = { provider: "browser", ...PROVIDERS.browser.defaults, apiKey: "", rate: 0.9, autoplay: true, level: 1 };
const state = {
  settings: { ...DEFAULT_SETTINGS, ...load(KEY.settings, {}) },
  scenes: load(KEY.scenes, []),   // newest first
  atlas: load(KEY.atlas, {}),     // root -> entry
  askWords: load(KEY.askwords, {}), // words looked up from the Ask chat, surface -> analysis
  view: "scene",
  current: null,
  join: null,                     // active role-play
  showAllEnglish: false,
  busy: false,
  revealed: {},                   // listen-first: lines whose text the learner has opened, per scene
  myClips: {},                    // listen-first: the learner's own takes, in memory only
  sayRec: null,                   // which line is being recorded
  heard: {},                      // listen-first: what speech recognition heard for each take
  next: load(KEY.next, null),     // a scene written ahead of time, so "New scene" opens at once
  prefetching: null,              // the promise of the scene being written in the background
  writing: null,                  // what the scene writer is doing, shown on the Scene page while it works
  pending: new Set(),             // grammar notes and word lookups being fetched
};
// Pilot setup link for remote participants: ?relay=<relay url>&code=<pilot code>[&model=<model>]
{
  const q = new URLSearchParams(location.search);
  if (q.get("relay") && q.get("code")) {
    state.settings = { ...state.settings, provider: "anthropic", baseUrl: q.get("relay"), apiKey: q.get("code"), model: q.get("model") || state.settings.model };
    save(KEY.settings, state.settings);
    history.replaceState(null, "", location.pathname);
    state.view = q.get("view") || "teach";
  }
}
if (uiLang() === "es") setLang("es");
if (packError) setTimeout(() => toast(packError, 9000), 600);
const configured = () => { const p = PROVIDERS[state.settings.provider]; return p?.ready ? p.ready(state.settings) : (!p?.needsKey || !!state.settings.apiKey); };

const today = () => new Date().toLocaleDateString("en-CA");
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (w) => w.toLowerCase().replace(/’/g, "'");

// ---------- speech ----------
let voice = null;
const voiceList = () => ("speechSynthesis" in window ? speechSynthesis.getVoices() : []);
const normLang = (l) => String(l || "").replace("_", "-").toLowerCase();
// Re-picked on every utterance, so a voice installed while the app is open is found without a restart.
function pickVoice() {
  const voices = voiceList();
  const chosen = state.settings.voiceURI && voices.find((v) => v.voiceURI === state.settings.voiceURI);
  if (chosen) return (voice = chosen);
  for (const loc of PACK.voice.locales) {
    const v = voices.find((x) => normLang(x.lang).startsWith(loc.toLowerCase()));
    if (v) return (voice = v);
  }
  return (voice = voices.find((x) => /melayu|malay/i.test(x.name)) || null);
}
const canSpeak = () => "speechSynthesis" in window && PACK.voice.locales.length > 0;
function voiceRank(v) { const i = PACK.voice.locales.findIndex((loc) => normLang(v.lang).startsWith(loc.toLowerCase())); return i < 0 ? 99 : i; }
function voiceOptions() {
  const vs = voiceList().slice().sort((a, b) => voiceRank(a) - voiceRank(b) || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
  return `<option value="">Automatic (best match for ${esc(PACK.baseName)})</option>` +
    vs.map((v) => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === state.settings.voiceURI ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`).join("");
}
function voiceInfo() {
  pickVoice();
  const vs = voiceList(), langs = [...new Set(vs.map((v) => normLang(v.lang).split("-")[0]))].sort().join(", ");
  if (voice) return `Using: ${esc(voice.name)} (${esc(voice.lang)}). ${normLang(voice.lang).split("-")[0] !== PACK.base ? "That is a different language's voice, the closest your device offers." : ""}`;
  return `No ${esc(PACK.baseName)} voice found, so the app can only use your device's default. This browser sees ${vs.length} voice${vs.length === 1 ? "" : "s"}${langs ? ` (languages: ${esc(langs)})` : ""}. Android: set Google as the text-to-speech engine and download ${esc(PACK.baseName)} there, then close and reopen this app. The browser only sees the default engine's voices. iPhone: Settings › Accessibility › Spoken Content › Voices › ${esc(PACK.baseName)}.`;
}
function refreshVoiceUi() {
  const sel = $("#voicePick"), info = $("#voiceInfo");
  if (sel && document.activeElement !== sel) sel.innerHTML = voiceOptions();
  if (info) info.innerHTML = voiceInfo();
}
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = () => { pickVoice(); refreshVoiceUi(); }; }

function utter(text, gender) {
  const u = new SpeechSynthesisUtterance(text);
  pickVoice();
  // With no listed voice, ask the engine for a language code it knows. "ms-SG" is not one on Android.
  u.lang = voice?.lang || (state.settings.fallbackLang || PACK.voice.fallback || PACK.voice.locales[0] || "").trim();
  if (voice) u.voice = voice;
  u.rate = Number(state.settings.rate) || 0.9;
  u.pitch = gender === "female" ? 1.2 : 0.9;
  return u;
}
function speak(text, gender) {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(utter(text, gender));
}
// Recorded voices (a speaker's own audio, path relative to the site root) come before synthesis.
let clip = null;
function playAudio(src, onend) {
  try { clip?.pause(); } catch {}
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  clip = new Audio(src);
  clip.onended = () => onend?.();
  clip.onerror = () => { toast("That recording could not be played."); onend?.(); };
  clip.play().catch(() => onend?.());
}
function speakSeq(lines, onLine) {
  if (lines.some((l) => l.audio)) { // mixed or recorded: play one after another
    let i = 0;
    const next = () => {
      if (i >= lines.length) return onLine?.(-1);
      const l = lines[i], idx = i++; onLine?.(idx);
      if (l.audio) return playAudio(l.audio, next);
      if (!canSpeak()) return next();
      const u = utter(l.text, l.gender); u.onend = next; u.onerror = next; speechSynthesis.speak(u);
    };
    return next();
  }
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  lines.forEach((l, i) => {
    const u = utter(l.text, l.gender);
    u.onstart = () => onLine?.(i);
    u.onend = () => { if (i === lines.length - 1) onLine?.(-1); };
    speechSynthesis.speak(u);
  });
}
function highlightTurn(i) { document.querySelectorAll(".turn[data-i]").forEach((el) => el.classList.toggle("speaking", Number(el.dataset.i) === i)); }

// ---------- tokenising ----------
function tokenize(text) {
  const parts = [];
  const re = /[\p{L}\p{M}'’]+(?:-[\p{L}\p{M}'’]+)*/gu;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push({ t: text.slice(last, m.index) });
    parts.push({ w: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ t: text.slice(last) });
  return parts;
}
function wordButtons(text, words, ref, allTappable = false) {
  return tokenize(text).map((p) => p.w
    ? `<button class="w ${allTappable || words[norm(p.w)] ? "" : "na"}" data-ref="${ref}" data-w="${esc(p.w)}">${esc(p.w)}</button>`
    : esc(p.t)).join("");
}
const normWords = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [norm(k), v]));

// ---------- scene generation ----------
const level = () => levelOf(state.settings.level);
function pickSituation(lv) {
  const tiers = lv.tiers.map((i) => PACK.ladder[i]).filter(Boolean);
  const tier = tiers[Math.floor(Math.random() * tiers.length)] || PACK.ladder[0];
  return { tier: tier.tier, situation: tier.situations[Math.floor(Math.random() * tier.situations.length)] };
}
// Roots you've tapped but rarely used yourself come back first; then the ones you haven't seen in longest.
function rootsToReuse() {
  return Object.values(state.atlas)
    .sort((a, b) => (a.uses || 0) - (b.uses || 0) || (a.lastSeen || "").localeCompare(b.lastSeen || ""))
    .slice(0, 12).map((e) => e.root);
}

// Writes one scene at the given level and returns it. Stores nothing.
async function writeScene(lv, onProgress) {
  const recentTitles = state.scenes.slice(0, 8).map((s) => s.title);
  const { tier, situation } = pickSituation(lv);
  const lite = state.settings.provider === "browser";  // small on-device model: scene now, words on tap
  const text = await complete(state.settings, {
    system: sceneSystem(PACK, { lite }), maxTokens: lite ? 2000 : 12000, onProgress,
    messages: [{ role: "user", content: sceneUser({ tier, situation, level: lv, reuseRoots: rootsToReuse(), recentTitles }) }],
  });
  const scene = extractJSON(text);
  if (!Array.isArray(scene.turns) || !scene.turns.length) throw new Error("Scene has no turns.");
  scene.speakers ||= []; scene.words = normWords(scene.words);
  return Object.assign(scene, { id: `s-${Date.now()}`, situation, level: lv.n, lang: PACK.id, joins: [], ...(lite ? { lite: true } : {}) });
}

// Writes the next scene in the background, quietly. Errors wait until the learner asks for it.
function prefetch() {
  if (!POLICY.modelWritesLanguage || !configured() || state.prefetching) return state.prefetching;
  if (state.next && state.next.level === level().n) return null;
  const lv = level();
  state.prefetching = writeScene(lv)
    .then((sc) => { if (lv.n === level().n) { state.next = sc; save(KEY.next, sc); } return sc; })
    .catch((e) => { console.warn("prefetch failed", e); return null; })
    .finally(() => { state.prefetching = null; });
  return state.prefetching;
}

async function generateScene() {
  if (!POLICY.modelWritesLanguage) return toast("This pack's scenes are written by speakers, not by a model.");
  if (!configured()) { toast("Set up a model in Settings first."); return go("settings"); }
  if (state.writing) return;
  const lv = level(), shownBefore = sceneToShow();
  const work = (msg) => { state.writing = msg; if (state.view === "scene") render(); };
  try {
    let scene = state.next && state.next.level === lv.n ? state.next : null;
    if (!scene && state.prefetching) { work("Finishing the next scene…"); scene = await state.prefetching; if (scene?.level !== lv.n) scene = null; }
    if (!scene) { work(`Writing a level ${lv.n} scene…`); scene = await writeScene(lv, (r) => work(`Starting the model on this device… ${Math.round((r.progress || 0) * 100)}%`)); }
    state.next = null; localStorage.removeItem(KEY.next);
    // Open it only if the learner is still where they were; otherwise it waits under Scene.
    const stayed = state.view === "scene" && sceneToShow()?.id === shownBefore?.id && !$("#sheet").classList.contains("open");
    scene.date = today();
    state.scenes.unshift(scene);
    state.scenes = state.scenes.slice(0, 40);
    save(KEY.scenes, state.scenes);
    state.current = scene;
    if (!stayed) toast("The new scene is ready under Scene.");
  } catch (e) {
    console.error(e); toast(`Couldn't make a scene. ${e.message}`, 8000);
  } finally { state.writing = null; render(); prefetch(); }
}

function setLevel(n) {
  const lv = levelOf(n);
  if (lv.n === level().n) return;
  state.settings = { ...state.settings, level: lv.n };
  save(KEY.settings, state.settings);
  if (state.next && state.next.level !== lv.n) { state.next = null; localStorage.removeItem(KEY.next); }
  // Without a model, show the built-in scene for the new level.
  if (!configured()) state.current = sampleFor(lv.n);
  toast(`Level ${lv.n}: ${lv.name}`);
  render(); prefetch();
}
const sampleFor = (n) => [...SAMPLES].reverse().find((s) => (s.level || 1) <= n) || SAMPLES[0];
const scenesAtLevel = (n) => state.scenes.filter((s) => (s.level || 0) === n).length;

// ---------- joining a scene ----------
async function startJoin(scene, roleId) {
  if (!configured()) { toast("Joining needs a model. Set one up in Settings."); return go("settings"); }
  state.join = { sceneId: scene.id, roleId, system: joinSystem(PACK, scene, roleId), messages: [], turns: [], words: {}, hints: [], done: false, debrief: "", started: new Date().toISOString() };
  state.view = "join"; render();
  await joinStep("START");
}

async function joinStep(userText) {
  const j = state.join, scene = sceneById(j.sceneId);
  if (state.busy) return;
  j.messages.push({ role: "user", content: userText });
  if (userText !== "START") j.turns.push({ me: true, text: userText });
  state.busy = true; render();
  try {
    const text = await complete(state.settings, { system: j.system, messages: j.messages, maxTokens: 3000 });
    const r = extractJSON(text);
    j.messages.push({ role: "assistant", content: JSON.stringify(r) });
    Object.assign(j.words, normWords(r.words));
    const mine = j.turns[j.turns.length - 1];
    if (mine?.me && r.recast?.text) mine.recast = r.recast;
    const genderOf = Object.fromEntries(scene.speakers.map((s) => [s.id, s.gender]));
    const newLines = (r.lines || []).map((l) => ({ ...l, gender: genderOf[l.speaker] }));
    j.turns.push(...newLines);
    j.hints = r.hints || []; j.showHints = false;
    (r.used_roots || []).forEach(markUsed);
    if (r.done) { j.done = true; j.debrief = r.debrief || ""; saveJoin(scene, j); }
    if (state.settings.autoplay) speakSeq(newLines);
  } catch (e) {
    console.error(e);
    j.messages.pop(); if (userText !== "START") { j.turns.pop(); $("#say") && ($("#say").value = userText); }
    toast(`Couldn't reach the model. ${e.message}`, 8000);
  } finally { state.busy = false; render(); const box = $("#say"); if (box && !j.done) box.focus({ preventScroll: true }); scrollJoin(); }
}

function saveJoin(scene, j) {
  if (AUTHORED.includes(scene) || scene.recorded) return;
  scene.joins ||= [];
  scene.joins.unshift({ roleId: j.roleId, date: today(), turns: j.turns, debrief: j.debrief, words: j.words });
  scene.joins = scene.joins.slice(0, 5);
  save(KEY.scenes, state.scenes);
}

function markUsed(root) {
  const r = norm(root);
  const e = state.atlas[r] ||= { root: r, forms: {}, contexts: [], firstSeen: today() };
  e.uses = (e.uses || 0) + 1; e.lastUsed = new Date().toISOString();
  save(KEY.atlas, state.atlas);
}

// ---------- atlas ----------
function recordWord(ctx, surface, info) {
  const root = norm(info.root || surface);
  const e = state.atlas[root] ||= { root, forms: {}, contexts: [], firstSeen: today() };
  if (!e.origin || (e.origin.layer === "Unknown" && info.origin?.layer && info.origin.layer !== "Unknown")) e.origin = info.origin;
  e.forms[norm(surface)] = { gloss: info.gloss, affixes: info.affixes || [], formation: info.formation || "", variety: info.variety || "" };
  if (ctx.text && !e.contexts.some((c) => c.text === ctx.text)) {
    e.contexts.unshift({ text: ctx.text, translation: ctx.translation, scene: ctx.scene, date: today() });
    e.contexts = e.contexts.slice(0, 6);
  }
  e.lastSeen = new Date().toISOString();
  e.taps = (e.taps || 0) + 1;
  save(KEY.atlas, state.atlas);
}

// ---------- rendering ----------
const sceneById = (id) => PEOPLE().find((s) => s.id === id) || state.scenes.find((s) => s.id === id);
const sceneToShow = () => (state.current && sceneById(state.current.id)) || state.scenes[0] || RECORDED.find((s) => s.checked) || RECORDED[0] || (PACK.scenes || [])[0] || sampleFor(level().n);
function go(view) { state.view = view; render(); window.scrollTo(0, 0); }

function render() {
  document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("active", b.dataset.view === state.view || (state.view === "join" && b.dataset.view === "scene")));
  document.body.classList.toggle("joining", state.view === "join");
  const askNav = document.querySelector("nav button[data-view=ask]"); if (askNav) askNav.hidden = !POLICY.ask;
  if (state.view === "ask" && !POLICY.ask) state.view = "scene";
  const views = { scene: renderScene, join: renderJoin, atlas: renderAtlas, history: renderHistory, settings: renderSettings, teach: () => Teach.render(), ask: () => Ask.render() };
  $("#main").innerHTML = (views[state.view] || renderScene)();
  if (state.view === "settings") { refreshVoiceUi(); refreshGpuInfo(); sttSource().then((src) => { if (src === "community" && $("#sttSrc")) $("#sttSrc").textContent = "It downloads once, from the community server this page comes from."; }); }
}

const playBtn = (attrs, label = "Play", hasAudio = false) => canSpeak() || hasAudio ? `<button class="icon" ${attrs} aria-label="${label}">▶︎</button>` : "";

function renderScene() {
  const s = sceneToShow();
  if (!s) return `<h1>${esc(PACK.name)}</h1><p class="sub">This pack has no scenes yet. See docs/PACKS.md for how speakers add them.</p>`;
  const isSample = SAMPLES.includes(s);
  const byId = Object.fromEntries(s.speakers.map((p) => [p.id, p]));
  const needsToday = POLICY.modelWritesLanguage && configured() && !state.scenes.some((x) => x.date === today());
  const draft = POLICY.status === "draft" ? `<div class="banner">Draft pack. Speakers have not reviewed this language yet.</div>` : "";
  const banner = draft + (state.writing ? `<div class="banner working">${HOUSE}<span>${esc(state.writing)}</span></div>` : !POLICY.modelWritesLanguage ? "" : !configured()
    ? `<div class="banner">This is a built-in sample. Set up a model in <a href="#" data-go="settings">Settings</a> and the app will write a new scene each day.</div>`
    : needsToday ? `<div class="banner">No scene yet today. <button class="link" data-action="new">Write today's scene</button></div>` : "");
  const lv = level();
  const ready = POLICY.modelWritesLanguage && configured() && lv.n < LEVELS.length && scenesAtLevel(lv.n) >= SCENES_PER_LEVEL;
  const levelBar = `<div class="levelbar">
      <button data-level="${lv.n - 1}" ${lv.n === 1 ? "disabled" : ""}>Easier</button>
      <span><b>Level ${lv.n}</b> of ${LEVELS.length} ${tip("Levels go from first words to longer conversations. Easier and Harder change the level of the next scene the app writes. After 5 scenes at one level, it offers the next one.")}<br>${esc(lv.name)}</span>
      <button data-level="${lv.n + 1}" ${lv.n === LEVELS.length ? "disabled" : ""}>Harder</button>
    </div>${ready ? `<div class="banner">You've done ${scenesAtLevel(lv.n)} scenes at this level. <button class="link" data-level="${lv.n + 1}">Try level ${lv.n + 1}: ${esc(levelOf(lv.n + 1).name)}</button></div>` : ""}`;

  const audible = canSpeak() || s.turns.every((t) => t.audio);
  const lf = state.settings.listenFirst && audible;
  const shown = (state.revealed[s.id] ||= new Set());
  const grammarOk = (t) => t.grammar || (POLICY.modelAnalyses && configured());
  const turns = s.turns.map((t, i) => {
    const hide = lf && !shown.has(i), key = `${s.id}:${i}`, mine = state.myClips[key], rec = state.sayRec === key;
    return `<div class="turn ${t.speaker === s.speakers[0]?.id ? "left" : "right"}" data-i="${i}">
      <div class="who">${esc(byId[t.speaker]?.name || t.speaker)} ${playBtn(`data-say="${i}"`, "Play", !!t.audio)}${grammarOk(t) ? ` <button class="link small" data-grammar="${i}" ${state.pending.has(`g:${s.id}:${i}`) ? "disabled" : ""}>${state.pending.has(`g:${s.id}:${i}`) ? `${HOUSE} ` : ""}Grammar</button>` : ""}</div>
      ${hide ? `<div class="line listen">
          <button data-sayit="${i}" class="${rec ? "rec" : ""}">${rec ? "■ Stop" : "● Say it"}</button>
          ${mine ? `<button data-mine="${i}">▶︎ You</button><button data-compare="${i}">Compare</button>` : ""}
          <button class="link" data-reveal="${i}">Show text</button>
        </div>${heardHtml(key, true)}`
      : `${t.text ? `<div class="line">${wordButtons(t.text, s.words, `s:${i}`, s.lite && POLICY.modelAnalyses)}</div>` : `<div class="unwritten">Not written down yet. Press ▶︎ to hear it.</div>`}
        ${lf && mine ? `<div class="controls small"><button data-mine="${i}">▶︎ You</button><button data-compare="${i}">Compare</button></div>${heardHtml(key, false)}` : ""}`}
      <div class="en ${state.showAllEnglish && !hide ? "shown" : ""}">${esc(t.translation)}</div>
    </div>`;
  }).join("");

  const cast = s.speakers.map((p) => `<span><b>${esc(p.name)}</b> ${esc(p.role || "")}</span>`).join(" · ");
  const cur = s.curiosity?.body ? `<details class="curiosity"><summary>${esc(s.curiosity.title || "Curiosity")}</summary><p>${esc(s.curiosity.body)}</p></details>` : "";
  const roles = s.speakers.map((p) => `<button data-join="${esc(p.id)}">as ${esc(p.name)}</button>`).join("");
  const pastJoins = (s.joins || []).length ? `<p class="sub center">You've joined this scene ${s.joins.length} time${s.joins.length > 1 ? "s" : ""}.</p>` : "";

  return `${banner}${levelBar}
    <header class="scene-head">
      <div class="tier">${esc(s.tier || "")}${isSample ? " · sample" : ""}</div>
      <h1>${esc(s.title)}</h1>
      <p class="setting">${esc(s.setting || "")}</p>
      ${s.credit ? `<p class="credit">${creditLine(s)}</p>` : ""}
      <p class="cast">${cast}</p>
      <div class="controls">
        ${canSpeak() || s.turns.some((t) => t.audio) ? `<button data-action="playall">▶︎ Play scene</button>` : ""}
        <button data-action="english">${state.showAllEnglish ? "Hide" : "Show"} ${esc(PACK.glossLanguage)}</button>
        ${audible ? `<button data-action="listenfirst">${lf ? "Show all text" : "Listen first"}</button>` : ""}
        ${POLICY.ask ? `<button data-action="askscene">Ask about this</button>` : ""}
        ${tip(audible ? "Play scene reads the whole conversation aloud. Listen first hides the writing so you hear each line, say it yourself, and compare your voice with the speaker's. Nothing you record is kept." : "Play scene reads the whole conversation aloud.")}
      </div>
    </header>
    <div class="turns">${turns}</div>
    <p class="hint">${lf ? `Listen, then say each line before you read it. Your recordings stay on this device and are gone when you leave the page. ${sttRoute(state.settings, PACK).kind ? "The app writes down what it heard and compares it with the line." : esc(sttRoute(state.settings, PACK).why)}` : "Tap a word to take it apart. Tap a line's empty space for its translation."}</p>
    ${cur}
    ${POLICY.modelWritesLanguage ? `<section class="joinbox">
      <h4>Join the scene ${tip("You play one person and the model plays the other, in a new version of the same situation. Type your lines; the model answers and gives feedback.")}</h4>
      <p class="sub">Play one of the parts in a new version of this situation.</p>
      <div class="controls">${roles}</div>
      ${pastJoins}
    </section>
    <div class="controls bottom">
      <button data-action="new" ${configured() && !state.writing ? "" : "disabled"}>${state.writing ? `${HOUSE} Writing…` : state.next && state.next.level === lv.n ? "Next scene (ready)" : "New scene"}</button>
    </div>` : ""}`;
}

function renderJoin() {
  const j = state.join;
  if (!j) return renderScene();
  const s = sceneById(j.sceneId);
  const byId = Object.fromEntries(s.speakers.map((p) => [p.id, p]));
  const words = { ...s.words, ...j.words };
  const me = byId[j.roleId];
  const turns = j.turns.map((t, i) => t.me
    ? `<div class="turn right me"><div class="who">You (${esc(me.name)})</div><div class="line">${esc(t.text)}</div>
        ${t.recast ? `<div class="recast"><span class="sub">Natural:</span> ${wordButtons(t.recast.text, words, `r:${i}`)} ${playBtn(`data-speak="${esc(t.recast.text)}"`)}<div class="sub">${esc(t.recast.translation || "")}</div></div>` : ""}
      </div>`
    : `<div class="turn left" data-i="${i}"><div class="who">${esc(byId[t.speaker]?.name || t.speaker)} ${playBtn(`data-speak="${esc(t.text)}" data-gender="${esc(t.gender || "")}"`)}</div>
        <div class="line">${wordButtons(t.text, words, `j:${i}`)}</div><div class="en ${state.showAllEnglish ? "shown" : ""}">${esc(t.translation)}</div></div>`
  ).join("");
  const typing = state.busy ? `<div class="turn left typing"><span></span><span></span><span></span></div>` : "";
  const end = j.done
    ? `<section class="debrief"><h4>How it went</h4><p>${esc(j.debrief)}</p>
        <div class="controls"><button data-action="rejoin">Again</button><button data-action="leave">Back to scene</button></div></section>`
    : "";
  const hints = j.showHints && j.hints.length
    ? `<div class="hints">${j.hints.map((h, i) => `<button type="button" class="hintchip" data-hint="${i}">${esc(h.text)}<span>${esc(h.translation)}</span></button>`).join("")}</div>` : "";
  const bar = j.done ? "" : `<form class="saybar" id="sayform">${hints}
      <div class="row">
        <button type="button" class="icon" data-action="hints" ${j.hints.length ? "" : "disabled"} aria-label="Ideas">?</button>
        <input id="say" autocomplete="off" autocapitalize="sentences" placeholder="Reply as ${esc(me.name)}…" ${state.busy ? "disabled" : ""}>
        <button type="submit" ${state.busy ? "disabled" : ""}>Send</button>
      </div></form>`;
  return `<header class="scene-head">
      <div class="tier">joining · ${esc(s.title)}</div>
      <h1>You are ${esc(me.name)}</h1>
      <p class="setting">${esc(me.role || "")}</p>
      <div class="controls"><button data-action="english">${state.showAllEnglish ? "Hide" : "Show"} English</button><button data-action="leave">Leave</button></div>
    </header>
    <div class="turns" id="jointurns">${turns}${typing}</div>
    ${end}${bar}`;
}
function scrollJoin() { if (state.view === "join") window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }); }

function renderAtlas() {
  const entries = Object.values(state.atlas).filter((e) => Object.keys(e.forms || {}).length);
  if (!entries.length) return `<h1>Root Atlas</h1><p class="empty">Empty so far. Every word you tap goes in here under its root, with the sentence you met it in.</p>`;
  const counts = {};
  entries.forEach((e) => { const l = e.origin?.layer || "Unknown"; counts[l] = (counts[l] || 0) + 1; });
  const filter = state.atlasFilter || "All";
  const chips = ["All", ...PACK.originLayers.filter((l) => counts[l]), ...Object.keys(counts).filter((l) => !PACK.originLayers.includes(l))]
    .map((l) => `<button class="chip ${filter === l ? "on" : ""}" data-filter="${esc(l)}">${esc(l)} ${l === "All" ? entries.length : counts[l]}</button>`).join("");
  const shown = entries.filter((e) => filter === "All" || (e.origin?.layer || "Unknown") === filter)
    .sort((a, b) => (b.lastSeen || "").localeCompare(a.lastSeen || ""));
  const list = shown.map((e) => {
    const forms = Object.entries(e.forms).map(([f, v]) =>
      `<li><b>${esc(f)}</b> ${v.affixes?.length ? v.affixes.map((a) => `<span class="aff">${esc(a)}</span>`).join(" ") : ""} ${esc(v.gloss)}${v.formation ? `<div class="sub">${esc(v.formation)}</div>` : ""}${v.variety ? `<div class="sub var">${esc(PACK.shortName)}: ${esc(v.variety)}</div>` : ""}</li>`).join("");
    const ctx = e.contexts.map((c) => `<li>${playBtn(`data-speak="${esc(c.text)}"`)} ${esc(c.text)}<div class="sub">${esc(c.translation)} · ${esc(c.scene)}</div></li>`).join("");
    const o = e.origin || {};
    const layer = esc(o.layer || "Unknown");
    return `<details class="root">
      <summary><span class="r">${esc(e.root)}</span><span class="meta">${e.uses ? `<span class="used">used ${e.uses}×</span>` : ""}<span class="layer l-${layer.toLowerCase()}">${layer}</span></span></summary>
      ${o.detail ? `<p class="origin">${esc(o.detail)} <span class="conf">${esc(o.confidence || "")} confidence</span></p>` : ""}
      <h4>Forms you've met</h4><ul>${forms}</ul>
      <h4>Where you met it</h4><ul class="ctx">${ctx}</ul>
    </details>`;
  }).join("");
  return `<h1>Root Atlas ${tip("Every word you tap is saved here under its root, the part of the word that carries the main meaning. Words that share a root are related. The buttons filter by where words come from.")}</h1><div class="chips">${chips}</div><div class="roots">${list}</div>`;
}

function renderHistory() {
  const items = [...state.scenes, ...PEOPLE()].map((s) =>
    `<li><button class="link" data-open="${esc(s.id)}">${esc(s.title)}</button><div class="sub">${esc(s.date)} · ${s.credit ? `told by ${esc(s.credit.told)}` : esc(s.tier || "")}${s.joins?.length ? ` · joined ${s.joins.length}×` : ""}</div></li>`).join("");
  return `<h1>Past scenes ${tip("Scenes you have read before, and scenes recorded with speakers. Tap one to open it again.")}</h1><ul class="history">${items}</ul>`;
}

function renderSettings() {
  const st = state.settings, p = PROVIDERS[st.provider];
  const opts = Object.entries(PROVIDERS).map(([k, v]) => `<option value="${k}" ${k === st.provider ? "selected" : ""}>${esc(v.label)}</option>`).join("");
  const ui = uiLang();
  return `<h1>Settings</h1>
    <label>Language of the app ${tip("Changes the app's buttons and instructions. Scenes and word notes stay in the language they were written in.")} <select id="uiLang"><option value="en" ${ui === "en" ? "selected" : ""}>English</option><option value="es" ${ui === "es" ? "selected" : ""}>Español</option></select></label>
    <p class="sub">Language: ${esc(PACK.name)} (${esc(PACK.baseName)} base with a ${esc(PACK.shortName)} layer)</p>
    ${listPacks().length > 1 || PACK.fromData ? `<label>Language pack ${tip("A language pack is one community's language material and its rules. Built-in packs are listed here. A pack from a folder is shown as the current one.")} <select id="packPick">${PACK.fromData ? `<option value="" selected>${esc(PACK.name)} (from a folder)</option>` : ""}${listPacks().map((p) => `<option value="${esc(p.id)}" ${!PACK.fromData && p.id === `${PACK.base}-${PACK.variety}` ? "selected" : ""}>${esc(p.label)}</option>`).join("")}</select></label>` : ""}
    <label>Open a language pack from a folder ${tip("A pack can be a folder of files on your community's server or drive. Type its address, such as packs/ms-sg/ or https://example.org/packs/wsh/. The app reads it and nothing else changes on this device.")} <input id="packRef" autocomplete="off" placeholder="packs/ms-sg/" value="${PACK.fromData ? esc(PACK.fromData.replace(new URL("./", location.href.split("?")[0]).href, "")) : ""}"></label>
    <div class="controls"><button data-action="openpack">Open this pack</button>${PACK.fromData ? `<button data-action="builtin">Back to the built-in packs</button>` : ""}</div>
    <label>Model provider ${tip("The model is the program that writes new scenes and explains words. On this device: free and private, but needs a recent laptop or phone and a one-time download. Community or local server: a computer your community or you run. Claude: a paid service from Anthropic; what you type is sent to it.")} <select id="provider">${opts}</select></label>
    ${st.provider === "browser" ? browserBlock(st) : serverBlock(st, p)}
    <label>Speech rate <span id="rateVal">${st.rate}</span><input type="range" id="rate" min="0.5" max="1.2" step="0.05" value="${st.rate}"></label>
    <label class="check"><input type="checkbox" id="autoplay" ${st.autoplay ? "checked" : ""}> Speak replies aloud when joining a scene</label>
    ${canSpeak() ? `<label>Voice ${tip("The computer voice that reads lines aloud when there is no recording of a speaker. It comes from your phone or computer, so it may not sound local.")} <select id="voicePick">${voiceOptions()}</select></label>` : ""}
    <p class="sub" id="voiceInfo">${voiceInfo()}</p>
    <label>Language code if no voice is listed ${tip("Used when the browser lists no voice for this language. The phone's own text-to-speech then picks a voice for this code. Try the language's usual code, then a close relative's.")} <input id="fallbackLang" value="${esc(st.fallbackLang || PACK.voice.fallback || PACK.voice.locales[0] || "")}" autocapitalize="off"></label>
    <div class="controls"><button data-action="saveSettings">Save</button>${canSpeak() ? `<button data-action="testVoice">Test voice</button>` : ""}</div>
    <hr>
    ${sttBlock(st)}
    <hr>
    <h4>About this language pack ${tip("A language pack holds what the app knows about one language and one community's way of speaking it, and the community's rules for what the model may do with it.")}</h4>
    <p class="sub">${esc(PACK.name)}. Status: <b>${esc(POLICY.status)}</b>.${POLICY.authors?.length ? ` Written by ${esc(POLICY.authors.join(", "))}.` : ""}${POLICY.review ? ` Reviewed by: ${esc(POLICY.review)}.` : ""}${POLICY.orthography ? ` Orthography: ${esc(POLICY.orthography)}.` : ""}</p>
    ${POLICY.sharing ? `<p class="sub">Sharing: ${esc(POLICY.sharing)}</p>` : ""}${POLICY.notes ? `<p class="sub">${esc(POLICY.notes)}</p>` : ""}
    <p class="sub">The model ${POLICY.modelWritesLanguage ? "writes scenes and plays the other parts" : "does not write or speak this language"}; it ${POLICY.modelAnalyses ? "analyses words nobody has analysed" : "does not analyse words"}; the Ask chat is ${POLICY.ask ? "on" : "off"}.</p>
    <hr>
    <h4>Your data ${tip("Everything stays on this device unless you export it or share it through a community server. Export makes a file you can keep or move to another device. Clear all can't be undone.")}</h4>
    <p class="sub">${state.scenes.length} scenes, ${Object.keys(state.atlas).length} roots, all on this device.</p>
    <div class="controls">
      <button data-action="export">Export</button>
      <button data-action="import">Import</button>
      <button class="danger" data-action="reset">Clear all</button>
    </div>
    <input type="file" id="importFile" accept="application/json" hidden>
    <p class="sub">Serambi v2.0</p>`;
}

// ---------- word sheet ----------
function openSheetFromRef(ref, surface, sentence) {
  const [kind, idxStr] = ref.split(":"); const i = Number(idxStr);
  if (kind === "k") return openAskWord(surface, sentence || surface);
  let words, ctx;
  if (kind === "s") {
    const s = sceneToShow(), t = s.turns[i];
    words = s.words; ctx = { text: t.text, translation: t.translation, scene: s.title };
  } else {
    const j = state.join, s = sceneById(j.sceneId), t = j.turns[i];
    words = { ...s.words, ...j.words };
    const line = kind === "r" ? t.recast : t;
    ctx = { text: line.text, translation: line.translation, scene: `${s.title} (joined)` };
  }
  const info = words[norm(surface)] || state.askWords[norm(surface)];
  if (!info && POLICY.modelAnalyses && configured()) return openAskWord(surface, ctx.text);
  openSheet(info, surface, ctx);
}

// A word tapped inside an Ask answer: use any analysis we already hold, otherwise ask the model once and keep it.
async function openAskWord(surface, sentence) {
  const key = norm(surface);
  let info = sceneToShow()?.words?.[key] || [...state.scenes, ...PEOPLE()].map((s) => s.words?.[key]).find(Boolean) || state.askWords[key];
  if (!info && !POLICY.modelAnalyses) return openSheet(null, surface, { text: sentence });
  if (!info) {
    if (!configured()) { toast("Set up a model in Settings first."); return go("settings"); }
    if (state.pending.has(`w:${key}`)) return;
    state.pending.add(`w:${key}`); showWorking(`Looking up ${surface}…`);
    try {
      const text = await complete(state.settings, { system: wordSystem(PACK), messages: [{ role: "user", content: `Input: ${surface}\nSeen in: ${sentence}` }], maxTokens: 800 });
      const j = extractJSON(text);
      info = j[key] || Object.values(j)[0];
      if (info) { state.askWords[key] = info; save(KEY.askwords, state.askWords); }
    } catch (e) { toast(`Couldn't look that up. ${e.message}`, 6000); }
    finally { state.pending.delete(`w:${key}`); showWorking(); }
    if (!info) return;
  }
  openSheet(info, surface, { text: sentence, translation: "", scene: "Ask" });
}
let lastSheet = null;
function openSheet(info, surface, ctx) {
  const sheet = $("#sheet");
  if (!info) {
    sheet.innerHTML = `<div class="sheet-body"><h2>${esc(surface)}</h2><p class="sub">There is no analysis for this word yet.</p></div>`;
  } else {
    recordWord(ctx, surface, info);
    const o = info.origin || {};
    const aff = (info.affixes || []).filter(Boolean);
    const differs = norm(info.root || "") !== norm(surface);
    const layer = esc(o.layer || "Unknown");
    sheet.innerHTML = `<div class="sheet-body">
      <div class="sheet-top"><h2>${esc(surface)}</h2>${canSpeak() ? `<button class="icon big" data-speak="${esc(surface)}">▶︎</button>` : ""}</div>
      ${info.note_audio ? `<button class="link" data-audio="${esc(info.note_audio)}">▶︎ Hear the speaker explain it</button>` : ""}
      <p class="gloss">${esc(info.gloss)}</p>
      <section><h4>Form</h4>
        <p><span class="rootchip">${esc(info.root || surface)}</span> ${aff.map((a) => `<span class="aff">${esc(a)}</span>`).join(" ")} ${!differs && !aff.length ? `<span class="sub">bare root</span>` : ""}</p>
        ${info.formation ? `<p>${esc(info.formation)}</p>` : ""}
      </section>
      ${info.grammar ? `<section><h4>Grammar</h4><p>${esc(info.grammar)}</p></section>` : ""}
      <section><h4>Origin</h4>
        <p><span class="layer l-${layer.toLowerCase()}">${layer}</span> ${esc(o.detail || "")} ${o.confidence ? `<span class="conf">${esc(o.confidence)} confidence</span>` : ""}</p>
      </section>
      ${info.social ? `<section><h4>What it signals</h4><p>${esc(info.social)}</p></section>` : ""}
      ${info.variety ? `<section class="variety"><h4>In ${esc(PACK.shortName)}</h4><p>${esc(info.variety)}</p></section>` : ""}
      <p class="sub">In your Root Atlas under <b>${esc(info.root || surface)}</b>.</p>
      ${POLICY.ask ? `<div class="controls"><button type="button" data-action="askword">Ask about this word</button></div>` : ""}
    </div>`;
    lastSheet = { surface, info, ctx };
  }
  sheet.classList.add("open"); $("#scrim").classList.add("open");
}
function closeSheet() { $("#sheet").classList.remove("open"); $("#scrim").classList.remove("open"); }

// ---------- local / OpenAI-compatible model list ----------
function serverBlock(st, p) {
  return `<label>Server URL ${tip("The address of the computer running the model. For a model on this same computer, the address already filled in usually works.")} <input id="baseUrl" value="${esc(st.baseUrl)}"></label>
    <label>API key ${p.needsKey ? "" : "(optional)"} ${tip("A private password that lets this app use the service. It stays on this device. Community servers usually don't need one.")}
      <input type="password" id="apiKey" value="${esc(st.apiKey)}" placeholder="${p.needsKey ? "sk-ant-…" : "leave blank for a local server"}" autocomplete="off"></label>
    <p class="sub">${st.provider === "anthropic" ? "Stored only on this device and sent only to the server above. A scene costs a few cents." : "Any OpenAI-compatible server: llama.cpp, Ollama, LM Studio. The server must allow requests from this page (CORS)."}</p>
    <label>Model ${tip("The name of the model on that server. List models on this server shows the ones it has.")} <input id="model" value="${esc(st.model)}"></label>
    <div class="controls">
      <button type="button" data-action="listModels">List models on this server</button>
      ${/\.github\.io$/.test(location.hostname) ? "" : `<button type="button" data-action="useLocal">Use the local model behind this page</button>`}
    </div>
    <div id="modelList"></div>
`;
}
function browserBlock(st) {
  const ready = st.browserReady && st.browserReady === st.model;
  const opts = BROWSER_MODELS.map((m) => `<option value="${m.id}" ${m.id === st.model ? "selected" : ""}>${esc(m.label)}, ${esc(m.size)}</option>`).join("");
  return `<input type="hidden" id="baseUrl" value=""><input type="hidden" id="apiKey" value="">
    <p class="sub" id="gpuInfo">Checking whether this browser can run a model…</p>
    <label>Model ${tip("The bigger model writes better but needs more memory and a longer download. Try the smaller one on phones.")} <select id="model">${opts}</select></label>
    <p class="sub">${esc(BROWSER_MODELS.find((m) => m.id === st.model)?.note || "")} <span id="srcInfo">It downloads once, from Hugging Face (the model) and GitHub (its runtime).</span> After that it works with no connection, and nothing you type or record leaves this device.</p>
    <div class="controls">
      ${ready ? `<span class="sub">Ready on this device.</span><button type="button" data-action="removeModel">Remove from this device</button>`
              : `<button type="button" data-action="downloadModel">Download and start</button>`}
    </div>
    <progress id="dlProg" max="1" value="0" hidden></progress><p class="sub" id="dlText"></p>`;
}
async function refreshGpuInfo() {
  const el = $("#gpuInfo"); if (!el) return;
  const g = await webgpuStatus();
  el.textContent = g.ok ? "This browser can run a model on this device." : g.why;
  const src = $("#srcInfo");
  if (src && (await modelSource(state.settings.model)) === "community") src.textContent = "It downloads once, from the community server this page comes from.";
}
async function downloadModel() {
  const model = $("#model").value, bar = $("#dlProg"), txt = $("#dlText");
  const g = await webgpuStatus(); if (!g.ok) return toast(g.why, 8000);
  bar.hidden = false; txt.textContent = "Starting…";
  try {
    await ensureEngine(model, (r) => { bar.value = r.progress || 0; txt.textContent = r.text || ""; });
    state.settings = { ...state.settings, provider: "browser", model, baseUrl: "", apiKey: "", browserReady: model };
    save(KEY.settings, state.settings); toast("The model is ready on this device.");
    render();
    if (!state.scenes.length) { state.current = null; generateScene(); } else prefetch();
  } catch (e) { console.error(e); bar.hidden = true; txt.textContent = `Couldn't load it: ${e.message}`; }
}

async function listModels() {
  const base = ($("#baseUrl").value.trim() || "").replace(/\/$/, ""), key = $("#apiKey").value.trim();
  const box = $("#modelList");
  box.innerHTML = `<p class="sub">Asking ${esc(base)}…</p>`;
  try {
    const res = await fetch(`${base}/models`, { headers: key ? { authorization: `Bearer ${key}` } : {} });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 160)}`);
    const data = await res.json();
    const ids = (data.data || data.models || []).map((m) => m.id || m.name || m.model).filter(Boolean);
    if (!ids.length) { box.innerHTML = `<p class="sub">The server answered but lists no models. Pull one first (for Ollama: ollama pull &lt;name&gt;).</p>`; return; }
    box.innerHTML = `<label>Models on this server <select id="modelPick">${ids.map((id) => `<option>${esc(id)}</option>`).join("")}</select></label><p class="sub">Choosing one fills the Model box above. Then Save.</p>`;
    $("#model").value = ids[0];
    $("#modelPick").addEventListener("change", (e) => { $("#model").value = e.target.value; });
  } catch (e) {
    box.innerHTML = `<p class="sub">Couldn't reach it (${esc(e.message)}). Is the model server running? ${location.hostname === "localhost" || location.hostname === "127.0.0.1" ? "" : "From this page the server must also allow requests from " + esc(location.origin) + " (for Ollama, start it with OLLAMA_ORIGINS set to that address). The simpler route is to run local/serve.py and open http://localhost:8080, which needs no such setting."}</p>`;
  }
}

// ---------- export / import ----------
function exportData() {
  const blob = new Blob([JSON.stringify({ app: "serambi", version: 1, lang: PACK.id, exported: new Date().toISOString(), scenes: state.scenes, atlas: state.atlas }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `serambi-${PACK.id}-${today()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importData(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== "serambi" || data.lang !== PACK.id) throw new Error("Not a Serambi export for this language.");
    const have = new Set(state.scenes.map((s) => s.id));
    state.scenes = [...state.scenes, ...data.scenes.filter((s) => !have.has(s.id))].sort((a, b) => b.id.localeCompare(a.id));
    for (const [k, v] of Object.entries(data.atlas || {})) {
      const e = state.atlas[k];
      state.atlas[k] = e ? { ...v, ...e, forms: { ...v.forms, ...e.forms }, contexts: [...e.contexts, ...v.contexts.filter((c) => !e.contexts.some((x) => x.text === c.text))].slice(0, 6), uses: Math.max(e.uses || 0, v.uses || 0), taps: (e.taps || 0) + (v.taps || 0) } : v;
    }
    save(KEY.scenes, state.scenes); save(KEY.atlas, state.atlas);
    toast("Imported."); render();
  } catch (e) { toast(`Import failed. ${e.message}`, 6000); }
}

// ---------- misc UI ----------
// A small house that turns while something loads. The app stays usable; nothing is covered.
const HOUSE = `<svg class="house" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 10.5 12 3l10 7.5z" fill="var(--accent-2)"/><path d="M5 10.5v10M10 10.5v6M14 10.5v6M19 10.5v10M4 16.5h16" stroke="var(--ink)" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
// The pill above the bottom bar, for work that isn't shown in place (word lookups, grammar on another screen).
function showWorking(msg) {
  const el = $("#working");
  const n = state.pending.size;
  if (!n) { el.classList.remove("open"); return; }
  el.innerHTML = `${HOUSE}<span>${esc(msg || (n > 1 ? "Working…" : [...state.pending][0].startsWith("g:") ? "Looking at the grammar…" : "Looking it up…"))}</span>`;
  el.classList.add("open");
}
function uiLang() { return state.settings.uiLang || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en"); }
let toastTimer;
function toast(msg, ms = 4000) {
  const el = $("#toast");
  el.textContent = msg; el.classList.add("open");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("open"), ms);
}

// ---------- events ----------
// ---------- speech recognition settings ----------
function sttBlock(st) {
  const mode = st.stt || "auto", m = st.sttModel || DEFAULT_STT_MODEL, ready = st.sttReady === m, route = sttRoute(st, PACK);
  const modes = [["auto", "Automatic"], ["device", "On this device"], ["server", "Server"], ["off", "Off"]]
    .map(([v, l]) => `<option value="${v}" ${v === mode ? "selected" : ""}>${l}</option>`).join("");
  const models = STT_MODELS.map((x) => `<option value="${x.id}" ${x.id === m ? "selected" : ""}>${esc(x.label)}, ${esc(x.size)}</option>`).join("");
  return `<h4>Checking your speech ${tip("In Listen first, you can say a line and the app writes down what it heard, then shows which words matched. On this device keeps your voice private. A server can use a community's own speech model for languages the on-device model doesn't know.")}</h4>
    <p class="sub">In Listen first, the app can write down what you said and compare it with the line. ${route.kind ? `Now using: <b>${route.kind === "device" ? "this device" : "the server"}</b>.` : esc(route.why)}</p>
    <label>Speech recognition <select id="sttMode">${modes}</select></label>
    ${PACK.asr?.whisper ? `<label>On-device model <select id="sttModel">${models}</select></label>
      <p class="sub">${esc(STT_MODELS.find((x) => x.id === m)?.note || "")} <span id="sttSrc">It downloads once, from Hugging Face and jsDelivr.</span> After that it works offline, and your voice never leaves this device. Automatic uses it whenever it is downloaded, including with Claude, which cannot hear.</p>
      <div class="controls">${ready ? `<span class="sub">Ready on this device.</span>` : `<button type="button" data-action="downloadStt">Download speech model</button>`}</div>
      <progress id="sttProg" max="1" value="0" hidden></progress><p class="sub" id="sttText"></p>`
    : `<p class="sub">Whisper does not know ${esc(PACK.name)}, so there is no on-device model. A community's own model, trained with Aprende, can be reached through a server.</p>`}
    <label>Transcription server URL <input id="sttUrl" value="${esc(st.sttUrl || "")}" placeholder="/stt/v1/audio/transcriptions" autocapitalize="off"></label>
    <p class="sub">Any OpenAI-shaped transcription endpoint. On a community server, local/serve.py --whisper forwards /stt/ to whisper.cpp.</p>
    <div class="controls"><button data-action="saveStt">Save speech settings</button></div>`;
}
async function downloadStt() {
  const m = $("#sttModel").value, bar = $("#sttProg"), txt = $("#sttText");
  bar.hidden = false; txt.textContent = "Starting…";
  try {
    await loadDeviceAsr(m, (r) => { bar.value = r.progress; txt.textContent = r.text; });
    state.settings = { ...state.settings, sttModel: m, sttReady: m }; save(KEY.settings, state.settings);
    toast("The speech model is ready on this device."); render();
  } catch (e) { console.error(e); bar.hidden = true; txt.textContent = `Couldn't load it: ${e.message}`; }
}

function creditLine(s) {
  const c = s.credit, src = c.source || s.source || {}, by = c.shared_by ? ` Shared by ${esc(c.shared_by)}.` : "";
  const who = src.type === "archive" ? `From an archive: ${esc(src.citation || "source not given")}${src.permission ? `, used with permission of ${esc(src.permission)}` : ""}`
    : src.type === "learner" ? `Said by ${esc(c.told)}, a learner`
    : `Told by ${esc(c.told)}`;
  const checked = c.checked ? (src.type === "archive" ? "Checked against the source." : src.type === "learner" ? "Checked with the language program." : `Confirmed by ${esc(c.checked.by)}.`)
    : `<b>${src.type === "speaker" || !src.type ? "Not yet confirmed by the speaker." : "Not yet checked."}</b>`;
  return `${who}${c.written ? `, written down by ${esc(c.written)}` : ""}. ${checked}${by}`;
}

// ---------- grammar of a line ----------
async function openGrammar(i) {
  const s = sceneToShow(), t = s.turns[i];
  const show = (g) => {
    $("#sheet").innerHTML = `<div class="sheet-body"><h2>${esc(t.text)}</h2><p class="gloss">${esc(t.translation || "")}</p>
      <section><h4>How it's built</h4><p><b>${esc(g.pattern || "")}</b></p>${(g.notes || []).map((n) => `<p>${esc(n)}</p>`).join("")}</section>
      ${s.credit ? "" : `<p class="sub">Written by a model. Check it with a speaker.</p>`}</div>`;
    $("#sheet").classList.add("open"); $("#scrim").classList.add("open");
  };
  if (t.grammar) return show(t.grammar);
  if (!POLICY.modelAnalyses || !configured()) return toast("Grammar notes for this line need a model. Set one up in Settings.");
  const key = `g:${s.id}:${i}`;
  if (state.pending.has(key)) return;
  state.pending.add(key); render(); showWorking();
  try {
    const ctx = s.turns.slice(Math.max(0, i - 2), i + 3).map((x) => x.text).join("\n");
    const text = await complete(state.settings, { system: lineGrammarSystem(PACK), maxTokens: 800, messages: [{ role: "user", content: lineGrammarUser(t.text, t.translation || "", ctx) }] });
    t.grammar = extractJSON(text);
    if (state.scenes.includes(s)) save(KEY.scenes, state.scenes);
    // Open it if the learner is still on this scene and nothing else is open.
    if (state.view === "scene" && sceneToShow()?.id === s.id && !$("#sheet").classList.contains("open")) show(t.grammar);
    else toast("Grammar notes are ready. Tap Grammar again to see them.");
  } catch (e) { toast(`Couldn't explain it. ${e.message}`, 6000); }
  finally { state.pending.delete(key); showWorking(); if (state.view === "scene") render(); }
}

// ---------- listen first ----------
const sayRecorder = createRecorder(() => {
  if (!sayRecorder.recording && state.sayRec && sayRecorder.clip) {
    const old = state.myClips[state.sayRec]; if (old) URL.revokeObjectURL(old);
    const key = state.sayRec, blob = sayRecorder.clip.blob;
    state.myClips[key] = sayRecorder.clip.url; sayRecorder.clip = null;   // keep the URL; the recorder forgets it
    state.sayRec = null;
    if (sttRoute(state.settings, PACK).kind) checkSpeech(key, blob);
  }
  render();
}, (msg) => { state.sayRec = null; toast(msg, 6000); render(); });
async function checkSpeech(key, blob) {
  state.heard[key] = { pending: true }; render();
  try {
    const text = await transcribe(blob, state.settings, PACK, (r) => { state.heard[key] = { pending: true, text: `Starting speech model… ${Math.round(r.progress * 100)}%` }; render(); });
    const i = Number(key.split(":").pop()), line = sceneToShow().turns[i]?.text || "";
    state.heard[key] = { text, ...compareSpeech(line, text, (w) => norm(w).replace(/[^\p{L}\p{N}'-]/gu, "")) };
  } catch (e) { state.heard[key] = { error: e.message }; }
  render();
}
function heardHtml(key, hidden) {
  const h = state.heard[key]; if (!h) return "";
  if (h.pending) return `<p class="heard sub">${esc(h.text || "Listening to your take…")}</p>`;
  if (h.error) return `<p class="heard sub">Couldn't check it: ${esc(h.error)}</p>`;
  if (!h.total) return `<p class="heard"><span class="sub">Heard:</span> ${esc(h.text || "(nothing)")}</p>`;
  const score = `${h.hits} of ${h.total} words matched`;
  return `<p class="heard"><span class="sub">Heard:</span> ${esc(h.text || "(nothing)")} <span class="sub">· ${score}</span></p>
    ${hidden ? "" : `<p class="heard">${h.words.map((x) => `<span class="${x.hit ? "hit" : "miss"}">${esc(x.w)}</span>`).join(" ")}</p>`}`;
}
function playTurn(i, onend) {
  const s = sceneToShow(), turn = s.turns[i];
  highlightTurn(i);
  if (turn.audio) return playAudio(turn.audio, onend);
  if (!canSpeak()) return onend?.();
  speechSynthesis.cancel();
  const u = utter(turn.text, s.speakers.find((p) => p.id === turn.speaker)?.gender);
  u.onend = () => onend?.(); u.onerror = () => onend?.();
  speechSynthesis.speak(u);
}

document.addEventListener("click", (ev) => {
  const t = ev.target.closest("button, a, .turn");
  if (!t) return;
  if (t.matches("nav button")) { if (t.dataset.view === "scene" && state.join && !state.join.done) return go("join"); return go(t.dataset.view); }
  if (t.dataset.go) { ev.preventDefault(); return go(t.dataset.go); }
  if (t.classList.contains("w")) return openSheetFromRef(t.dataset.ref, t.dataset.w, t.dataset.ctx);
  if (t.dataset.say !== undefined) {
    const s = sceneToShow(), i = Number(t.dataset.say), turn = s.turns[i];
    highlightTurn(i);
    if (turn.audio) return playAudio(turn.audio);
    return speak(turn.text, s.speakers.find((p) => p.id === turn.speaker)?.gender);
  }
  if (t.dataset.grammar !== undefined) return openGrammar(Number(t.dataset.grammar));
  if (t.dataset.reveal !== undefined) { (state.revealed[sceneToShow().id] ||= new Set()).add(Number(t.dataset.reveal)); return render(); }
  if (t.dataset.sayit !== undefined) {
    const key = `${sceneToShow().id}:${t.dataset.sayit}`;
    if (state.sayRec === key) return sayRecorder.stop();
    if (state.sayRec) return toast("Stop the other recording first.");
    state.sayRec = key; return sayRecorder.start();
  }
  if (t.dataset.mine !== undefined) return playAudio(state.myClips[`${sceneToShow().id}:${t.dataset.mine}`]);
  if (t.dataset.compare !== undefined) { const i = Number(t.dataset.compare); return playTurn(i, () => playAudio(state.myClips[`${sceneToShow().id}:${i}`])); }
  if (t.dataset.speak) return speak(t.dataset.speak, t.dataset.gender);
  if (t.dataset.audio) return playAudio(t.dataset.audio);
  if (t.dataset.filter) { state.atlasFilter = t.dataset.filter; return render(); }
  if (t.dataset.level) return setLevel(Number(t.dataset.level));
  if (t.dataset.open) { state.current = sceneById(t.dataset.open); return go("scene"); }
  if (t.dataset.join) return startJoin(sceneToShow(), t.dataset.join);
  if (t.dataset.hint !== undefined) { const box = $("#say"); box.value = state.join.hints[Number(t.dataset.hint)].text; box.focus(); return; }
  switch (t.dataset.action) {
    case "openpack": { const v = $("#packRef")?.value.trim(); if (!v || !v.includes("/")) return toast("Type the address of the pack's folder, ending in a slash."); try { localStorage.setItem("serambi.pack", v); } catch {} location.href = location.pathname; return; }
    case "builtin": try { localStorage.removeItem("serambi.pack"); } catch {} location.href = location.pathname; return;
    case "playall": { const s = sceneToShow(); const g = Object.fromEntries(s.speakers.map((p) => [p.id, p.gender])); return speakSeq(s.turns.map((x) => ({ text: x.text, gender: g[x.speaker], audio: x.audio })), highlightTurn); }
    case "askword": {
      if (!lastSheet) return;
      const { surface, info, ctx } = lastSheet, o = info.origin || {};
      closeSheet();
      return Ask.open({
        label: surface,
        line: ctx?.text || "",
        placeholder: `Ask about ${surface}…`,
        starters: [`How is ${surface} built?`, `Where does ${surface} come from?`, `How do people use ${surface} in ${PACK.shortName}?`, `What other words share its root?`],
        text: `The word "${surface}" from the line "${ctx?.text || ""}" (${ctx?.translation || ""}), scene "${ctx?.scene || ""}".\nThe app's own analysis, which may be wrong: root ${info.root}; affixes ${(info.affixes || []).join(" ") || "none"}; gloss ${info.gloss}; origin ${o.layer || "Unknown"}, ${o.detail || ""} (${o.confidence || "?"} confidence); ${info.social || ""}`,
      });
    }
    case "askscene": { const c = sceneContext(); return c && Ask.open(c); }
    case "english": state.showAllEnglish = !state.showAllEnglish; return render();
    case "listenfirst":
      state.settings = { ...state.settings, listenFirst: !state.settings.listenFirst }; save(KEY.settings, state.settings);
      state.revealed[sceneToShow().id] = new Set(); return render();
    case "new": return generateScene();
    case "hints": state.join.showHints = !state.join.showHints; return render();
    case "leave": state.join = null; return go("scene");
    case "rejoin": { const { sceneId, roleId } = state.join; return startJoin(sceneById(sceneId), roleId); }
    case "saveSettings": {
      const prov = $("#provider").value;
      state.settings = { ...state.settings, provider: prov, baseUrl: $("#baseUrl").value.trim() || PROVIDERS[prov].defaults.baseUrl,
        apiKey: $("#apiKey").value.trim(), model: $("#model").value.trim() || PROVIDERS[prov].defaults.model,
        rate: Number($("#rate").value), autoplay: $("#autoplay").checked, voiceURI: $("#voicePick")?.value || "", fallbackLang: $("#fallbackLang")?.value.trim() || "" };
      save(KEY.settings, state.settings); toast("Saved.");
      if (configured() && !state.scenes.length) { state.current = null; generateScene(); }
      return;
    }
    case "useLocal": {
      $("#provider").value = "openai"; $("#baseUrl").value = "/llm/v1"; $("#apiKey").value = ""; $("#model").value = "";
      return listModels();
    }
    case "listModels": return listModels();
    case "downloadModel": return downloadModel();
    case "downloadStt": return downloadStt();
    case "saveStt":
      state.settings = { ...state.settings, stt: $("#sttMode").value, sttUrl: $("#sttUrl").value.trim(), ...($("#sttModel") ? { sttModel: $("#sttModel").value } : {}) };
      save(KEY.settings, state.settings); toast("Saved."); return render();
    case "removeModel":
      return removeModel(state.settings.model).catch((e) => toast(e.message)).then(() => {
        state.settings = { ...state.settings, browserReady: "" }; save(KEY.settings, state.settings);
        toast("Removed from this device."); render();
      });
    case "testVoice": {
      state.settings.voiceURI = $("#voicePick")?.value || "";
      state.settings.fallbackLang = $("#fallbackLang")?.value.trim() || "";
      speak(PACK.voice.test); refreshVoiceUi();
      return toast(voice ? `Speaking with ${voice.name} (${voice.lang}).` : `No ${PACK.baseName} voice listed. Asking the phone for ${state.settings.fallbackLang || PACK.voice.fallback}.`, 5000);
    }
    case "export": return exportData();
    case "import": return $("#importFile").click();
    case "reset":
      if (confirm("Delete all scenes and your Root Atlas from this device? Export first if you want a copy.")) {
        state.scenes = []; state.atlas = {}; state.current = null; state.join = null;
        save(KEY.scenes, []); save(KEY.atlas, {}); render(); toast("Cleared.");
      }
      return;
  }
  if (t.classList.contains("turn")) t.querySelector(".en")?.classList.toggle("shown");
});
document.addEventListener("submit", (ev) => {
  if (ev.target.id !== "sayform") return;
  ev.preventDefault();
  const text = $("#say").value.trim();
  if (text && !state.busy) joinStep(text);
});
document.addEventListener("change", (ev) => {
  if (ev.target.id === "importFile" && ev.target.files[0]) importData(ev.target.files[0]);
  if (ev.target.id === "packPick") { if (!ev.target.value) return; try { localStorage.setItem("serambi.pack", ev.target.value); } catch {} location.href = location.pathname; return; }
  if (ev.target.id === "voicePick") {
    state.settings.voiceURI = ev.target.value; save(KEY.settings, state.settings);
    speak(PACK.voice.test); $("#voiceInfo").innerHTML = voiceInfo(); return;
  }
  if (ev.target.id === "provider") {
    const prov = ev.target.value, d = PROVIDERS[prov].defaults;
    state.settings = { ...state.settings, provider: prov, baseUrl: d.baseUrl, model: prov === "browser" ? (state.settings.browserReady || d.model) : d.model };
    save(KEY.settings, state.settings); return render();
  }
  if (ev.target.id === "uiLang") {
    state.settings = { ...state.settings, uiLang: ev.target.value }; save(KEY.settings, state.settings);
    if (ev.target.value === "en") return location.reload();
    setLang("es"); return render();
  }
  if (ev.target.id === "model" && state.settings.provider === "browser") { state.settings = { ...state.settings, model: ev.target.value }; return render(); }
});
document.addEventListener("input", (ev) => { if (ev.target.id === "rate") $("#rateVal").textContent = ev.target.value; });
$("#scrim").addEventListener("click", closeSheet);
$("#sheet").addEventListener("click", (ev) => { if (!ev.target.closest("button")) closeSheet(); });

// ---------- ask ----------
function sceneContext() {
  const s = state.view === "join" && state.join ? sceneById(state.join.sceneId) : sceneToShow();
  if (!s || !s.turns) return null;
  const byId = Object.fromEntries((s.speakers || []).map((p) => [p.id, p.name || p.id]));
  const lines = s.turns.map((t) => `${byId[t.speaker] || t.speaker}: ${t.text} (${t.translation || ""})`).join("\n");
  const words = Object.entries(s.words || {}).slice(0, 60).map(([w, i]) => `${w} = root ${i.root}, ${i.gloss}${i.origin?.layer && i.origin.layer !== "Unknown" ? `, ${i.origin.layer}` : ""}`).join("; ");
  return { label: s.title, placeholder: "Ask about this scene…",
    starters: ["What is the most interesting grammar in this scene?", "Which words here came from other languages?", "How would this sound in a more formal setting?"],
    text: `Scene "${s.title}": ${s.setting || ""}\n${lines}\nThe app's word analyses, which may be wrong: ${words}` };
}

// ---------- boot ----------
const Teach = initTeach({
  PACK, esc, toast, speak, canSpeak, configured, complete, extractJSON,
  getSettings: () => state.settings,
  rerender: () => { if (state.view === "teach") render(); },
  onScenesChanged: async () => { RECORDED = await Teach.learnerScenes().catch(() => []); },
});
RECORDED = await Teach.learnerScenes().catch(() => []);
const Ask = initAsk({ PACK, esc, toast, canSpeak, configured, complete, getSettings: () => state.settings, rerender: () => { if (state.view === "ask") render(); }, go });
Ask.setAttachable(() => (state.scenes.length || state.current || PEOPLE().length ? sceneContext() : null));
render();
if (POLICY.modelWritesLanguage && configured() && state.view === "scene" && !state.scenes.some((x) => x.date === today())) generateScene();
else prefetch();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
