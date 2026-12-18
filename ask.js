// Ask: a chat for questions about the language, optionally anchored to a scene or word.
import { askSystem } from "./engine/ask-prompt.js";

export function initAsk({ PACK, esc, toast, canSpeak, configured, complete, getSettings, rerender, go }) {
  const KEY = `serambi.${PACK.id}.chat`;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const A = { msgs: load(), ctx: null, busy: false, draft: "" };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(A.msgs.slice(-60))); } catch {} };
  const $ = (s) => document.querySelector(s);

  const STARTERS = PACK.askStarters?.length ? PACK.askStarters
    : ["How are words built in this language?", "Which words here came from other languages?", "What does this variety do differently from its neighbours?"];

  // The model ends each reply with "FOLLOWUPS: a | b | c". Split it off.
  function splitFollowups(text) {
    const m = text.match(/\n?\s*FOLLOWUPS:\s*([^\n]*)\s*$/i);
    if (!m) return { body: text.trim(), followups: [] };
    return { body: text.slice(0, m.index).trim(), followups: m[1].split("|").map((q) => q.trim()).filter((q) => q.length > 3 && q.length < 100).slice(0, 3) };
  }

  // **bold**, *words of the language* (each tappable for its analysis), line breaks. Escape everything the model wrote.
  function fmt(text) {
    const sentences = text.replace(/([.!?])\s+/g, "$1\n").split(/\n+/).map((x) => x.replace(/\*+/g, ""));
    const slots = [], hold = (html) => `\u0001${slots.push(html) - 1}\u0001`;
    let raw = text.replace(/\*\*([^*\n]+)\*\*/g, (_, t) => hold(`<b>${esc(t)}</b>`));
    raw = raw.replace(/\*([^*\n]+)\*/g, (_, ph) => {
      const sent = (sentences.find((x) => x.includes(ph)) || ph).slice(0, 160);
      return hold(`<span class="mph">${ph.split(/(\s+)/).map((tok) => {
        const w = tok.replace(/^[^\p{L}-]+|[^\p{L}-]+$/gu, "");
        return w ? `<button type="button" class="w ms" data-ref="k:0" data-w="${esc(w)}" data-ctx="${esc(sent)}">${esc(tok)}</button>` : esc(tok);
      }).join("")}</span>`);
    });
    let h = esc(raw).replace(/\u0001(\d+)\u0001/g, (_, i) => slots[Number(i)]);
    h = h.replace(/^\s*[-•]\s+/gm, "• ");
    return h.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
  }

  function render() {
    const typed = $("#askbox")?.value; if (typed !== undefined && !A.fresh) A.draft = typed;
    const msgs = A.msgs.map((m) => m.role === "note" ? `<div class="msgnote">${esc(m.content)}</div>` : m.role === "user"
      ? `<div class="msg me">${m.anchor ? `<div class="anchor">${esc(m.anchor)}</div>` : ""}${esc(m.content).replace(/\n/g, "<br>")}</div>`
      : `<div class="msg ai">${fmt(m.content)}</div>`).join("");
    const ctx = A.ctx
      ? `<div class="askctx"><span>About: <b>${esc(A.ctx.label)}</b>${A.ctx.line ? `<span class="ctxline">${esc(A.ctx.line)}</span>` : ""}</span> <button type="button" data-ask="clearctx" aria-label="Remove">×</button></div>`
      : (A.attachable?.() ? `<div class="askctx none"><button type="button" class="link" data-ask="attach">Attach the scene you're on</button></div>` : "");
    const last = A.msgs[A.msgs.length - 1];
    const follow = !A.busy && last?.role === "assistant" && last.followups?.length
      ? `<div class="chips follow">${last.followups.map((q) => `<button type="button" class="chip" data-askq="${esc(q)}">${esc(q)}</button>`).join("")}</div>` : "";
    const fresh = !A.msgs.length || last?.role === "note";
    const starters = fresh ? `<div class="chips">${(A.ctx?.starters || STARTERS).map((q) => `<button type="button" class="chip" data-askq="${esc(q)}">${esc(q)}</button>`).join("")}</div>` : "";
    return `<h1>Ask</h1>
      <p class="sub">Questions about words, grammar, history or usage. Answers come from the model, so check etymology against a dictionary before you rely on it.</p>
      ${ctx}
      <div class="msgs">${msgs}${A.busy ? `<div class="msg ai thinking">Thinking…</div>` : ""}</div>
      ${follow}${starters}
      <form id="askform" class="askform">
        <textarea id="askbox" rows="2" placeholder="${esc(A.ctx?.placeholder || "Ask anything…")}" ${A.busy ? "disabled" : ""}>${esc(A.draft)}</textarea>
        <button type="submit" ${A.busy ? "disabled" : ""}>Send</button>
      </form>
      ${A.msgs.length ? `<div class="controls bottom"><button type="button" data-ask="new">New chat</button></div>` : ""}`;
  }

  function after() { // keep the newest message and the box in view
    requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
  }

  async function send(text) {
    if (!text || A.busy) return;
    if (!configured()) { toast("Set up a model in Settings first."); return go("settings"); }
    const anchor = A.anchorPending && A.ctx ? `About ${A.ctx.label}${A.ctx.line ? `: "${A.ctx.line}"` : ""}` : "";
    A.anchorPending = false;
    A.msgs.push({ role: "user", content: text, ...(anchor ? { anchor } : {}) }); A.draft = ""; A.busy = true; persist();
    A.fresh = true; rerender(); A.fresh = false; after();
    try {
      let hist = A.msgs.filter((m) => m.role !== "note").slice(-20).map(({ role, content, anchor }) => ({ role, content: anchor ? `[${anchor}]\n${content}` : content }));
      while (hist.length && hist[0].role !== "user") hist.shift();
      const reply = await complete(getSettings(), { system: askSystem(PACK, A.ctx), messages: hist, maxTokens: 1500, json: false });
      if (!reply.trim()) throw new Error("Empty reply.");
      { const { body, followups } = splitFollowups(reply.trim()); A.msgs.push({ role: "assistant", content: body, followups }); }
    } catch (e) {
      A.msgs.pop(); A.draft = text; toast(`Couldn't get an answer. ${e.message}`, 6000);
    }
    A.busy = false; persist();
    A.fresh = true; rerender(); A.fresh = false; after();
  }

  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.askq) { go("ask"); return send(b.dataset.askq); }
    switch (b.dataset.ask) {
      case "clearctx": A.ctx = null; return rerender();
      case "attach": A.ctx = A.attachable?.() || null; A.anchorPending = !!A.ctx; return rerender();
      case "new": if (confirm("Clear this conversation?")) { A.msgs = []; persist(); rerender(); } return;
    }
  });
  document.addEventListener("submit", (ev) => {
    if (ev.target.id !== "askform") return;
    ev.preventDefault(); send($("#askbox").value.trim());
  });
  // Enter sends on a keyboard; on a phone Enter stays a line break.
  document.addEventListener("keydown", (ev) => {
    if (ev.target.id === "askbox" && ev.key === "Enter" && !ev.shiftKey && matchMedia("(pointer: fine)").matches) {
      ev.preventDefault(); $("#askform").requestSubmit();
    }
  });

  return {
    render,
    // Open Ask anchored to something: { label, text }, optionally with a first question.
    open(ctx, question) {
      A.ctx = ctx; A.anchorPending = true;
      if (A.msgs.length && A.msgs[A.msgs.length - 1].role !== "note") A.msgs.push({ role: "note", content: `Now asking about: ${ctx.label}` });
      go("ask"); if (question) send(question); else after(); },
    setAttachable(fn) { A.attachable = fn; },
  };
}
