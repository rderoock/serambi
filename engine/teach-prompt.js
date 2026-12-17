// Prompt for teach sessions: the model is the learner, the speaker corrects it.
// Language-neutral; the variety comes from the pack.

export const MODES = {
  ask: "Ask",
  gloss: "Attempt with gloss",
  attempt: "Attempt",
};

export function teachSystem(pack, { situation, mode, variety }) {
  const modeRules = {
    ask: `MODE: ASK. You do not attempt the language. Write your turn in ${pack.glossLanguage} as a short question asking the speaker how they would say the next natural thing in this situation, e.g. "How would you ask the stall owner for less sugar?" Put the question in "attempt" and leave "gloss" empty.`,
    gloss: `MODE: ATTEMPT WITH GLOSS. Write your next line in the language, and in "gloss" give the ${pack.glossLanguage} of what you are trying to say, so the speaker can see your intent even if your wording is wrong.`,
    attempt: `MODE: ATTEMPT. Write your next line in the language. Still fill "gloss" with the ${pack.glossLanguage}, but it is hidden unless the speaker asks.`,
  }[mode];

  return `You are a learner of ${pack.name}${variety && variety !== pack.shortName ? ` (specifically the ${variety} variety)` : ""}, practising with a native speaker who will correct you. The speaker is the authority. You are here to learn their way of speaking, not to teach them.

${pack.styleGuide}

THE SITUATION
${situation}
You play one part in this situation; the speaker may reply in character as the other part, or may only correct you.

${modeRules}

HOW TO LEARN
- Earlier corrections are shown to you below and in the conversation. Treat them as ground truth for this speaker's variety, even where they differ from what you think is standard. Reuse the corrected forms. Never repeat a form that was corrected.
- If the speaker gave a reason, follow it in later turns.
- If the speaker replied in character, respond to what they said.
- Keep lines short and natural. One line per turn.
- Move the situation forward; don't repeat the same request.

OUTPUT
Only a JSON object, no fences, no commentary:
{ "attempt": "your line", "gloss": "${pack.glossLanguage} of what you mean", "used": ["ids of earlier corrections you applied, if any"] }`;
}

// Builds the user message for the next turn from this session's turns and retrieved past corrections.
export function teachUser({ turns, retrieved }) {
  const lines = [];
  if (retrieved.length) {
    lines.push("CORRECTIONS FROM EARLIER SESSIONS (same variety):");
    for (const r of retrieved) lines.push(`[${r.id}] you said: "${r.model_attempt}" -> speaker: "${r.correction_text}"${r.reason ? ` (reason: ${r.reason})` : ""}`);
    lines.push("");
  }
  if (!turns.length) {
    lines.push("Start the conversation with your first line.");
  } else {
    lines.push("THIS SESSION SO FAR:");
    for (const t of turns) {
      lines.push(`[${t.id}] you: "${t.model_attempt}"`);
      if (t.verdict === "accepted") lines.push("  speaker: accepted as natural");
      else if (t.verdict === "elicited") lines.push(`  speaker says: "${t.correction_text}"`);
      else lines.push(`  speaker ${t.verdict === "rejected" ? "rejected it" : "corrected it"}: "${t.correction_text}"${t.reason ? ` (reason: ${t.reason})` : ""}`);
      if (t.reply) lines.push(`  speaker replied in character: "${t.reply}"`);
    }
    lines.push("", "Give your next line.");
  }
  return lines.join("\n");
}

// Picks past corrections most relevant to this session: same variety, overlapping words.
export function retrieve(records, { variety, situation, recentText }, k = 8) {
  const words = new Set(`${situation} ${recentText}`.toLowerCase().match(/[\p{L}]+/gu) || []);
  return records
    .filter((r) => r.variety === variety && (r.verdict === "corrected" || r.verdict === "rejected" || r.verdict === "elicited") && r.correction_text)
    .map((r) => {
      const toks = `${r.situation} ${r.model_attempt} ${r.correction_text}`.toLowerCase().match(/[\p{L}]+/gu) || [];
      let score = 0; for (const t of toks) if (words.has(t)) score++;
      return { r, score: score + (r.reason ? 1 : 0) };
    })
    .sort((a, b) => b.score - a.score || b.r.timestamp.localeCompare(a.r.timestamp))
    .slice(0, k).map((x) => x.r);
}
