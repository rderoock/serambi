// Language-neutral prompts. Everything specific to a language comes from the pack.

const WORD_SCHEMA = (pack) => `WORD ANALYSIS
Keys are lowercased surface forms exactly as they appear in the text, punctuation stripped, hyphens kept for reduplication.
- root: the base word. ${pack.rootNotes || ""}
- affixes: list like ["ber-"], ["meN-", "-kan"], ["se-"]; empty if none. Reduplication is "REDUP".
- formation: one short line on how the word is built and what the affix does to the meaning, or "".
- grammar: part of speech and its job in this sentence, in a few words (for example "verb, active meN- form, takes an object" or "particle softening a request").
- gloss: short ${pack.glossLanguage} meaning in this context.
- origin: { "layer": one of ${pack.originLayers.join(" | ")}, "detail": source word and a few words of history, "confidence": high | medium | low }. If unsure, say Unknown or low. Never invent a source form.
- social: one short line on what choosing this word signals (register, relationship, tone), or "".
- variety: one short line ONLY if this form, meaning, or usage is particular to ${pack.name} or differs from ${pack.contrastWith || "other varieties"}; otherwise "". Do not invent differences.
Keep every field terse.`;

// lite: for small on-device models. The scene only; words are analysed one at a time when the learner taps them.
export function sceneSystem(pack, { lite = false } = {}) {
  if (lite) return sceneSystemLite(pack);
  return `You write short spoken conversation scenes in ${pack.name} for one adult learner and analyse every word in them.

THE LEARNER
${pack.learner} Never write drills or quizzes.

${pack.styleGuide}

SCENE RULES
- 8 to 10 turns, two or three speakers. Short sentences suited to the learner, but real speech, not textbook dialogue.
- One small situation with a natural arc (a request, a small complication, a resolution).
- Weave in the target roots naturally if given.

${WORD_SCHEMA(pack)}
Give an entry for EVERY distinct word in the scene.

CURIOSITY
One short deep dive (80 to 140 words) on the most interesting grammatical, morphological, or sociolinguistic feature in this scene. Mechanism first, no fluff.

OUTPUT
Return ONLY a JSON object, no markdown fences, no commentary:
{
  "title": "short ${pack.glossLanguage} title",
  "setting": "one line: where and who",
  "tier": "the tier given",
  "speakers": [{ "id": "A", "name": "name or kinship label", "role": "who they are", "gender": "male | female" }],
  "turns": [{ "speaker": "A", "text": "line", "translation": "natural ${pack.glossLanguage}" }],
  "words": { "surface": { "root": "", "affixes": [], "formation": "", "gloss": "", "origin": { "layer": "", "detail": "", "confidence": "" }, "social": "", "variety": "" } },
  "curiosity": { "title": "", "body": "" },
  "target_roots": ["roots you featured"]
}`;
}

function sceneSystemLite(pack) {
  return `You write short spoken conversation scenes in ${pack.name} for one adult learner.

THE LEARNER
${pack.learner} Never write drills or quizzes.

${pack.styleGuide}

SCENE RULES
- Two or three speakers. Real speech, not textbook dialogue.
- One small situation with a natural arc.

OUTPUT
Return ONLY a JSON object, no markdown fences, no commentary:
{
  "title": "short ${pack.glossLanguage} title",
  "setting": "one line: where and who",
  "tier": "the tier given",
  "speakers": [{ "id": "A", "name": "name or kinship label", "role": "who they are", "gender": "male | female" }],
  "turns": [{ "speaker": "A", "text": "line", "translation": "natural ${pack.glossLanguage}" }]
}`;
}

export function sceneUser({ tier, situation, reuseRoots, recentTitles, level }) {
  const lines = [`Tier: ${tier}`, `Situation: ${situation}`];
  if (level) lines.push(`Level ${level.n} of 5, "${level.name}". This overrides the general length rule: ${level.turns} turns. ${level.lines}`);
  if (reuseRoots.length) lines.push(`Roots the learner has met before. Reuse 2 or 3 naturally, ideally in a different form or affix combination: ${reuseRoots.join(", ")}`);
  if (!level) lines.push(`Also introduce 3 or 4 common, useful roots the learner probably hasn't met.`);
  if (recentTitles.length) lines.push(`Avoid repeating these recent scenes: ${recentTitles.join("; ")}`);
  lines.push(`Write the scene now.`);
  return lines.join("\n");
}

export function joinSystem(pack, scene, roleId) {
  const role = scene.speakers.find((s) => s.id === roleId);
  const others = scene.speakers.filter((s) => s.id !== roleId);
  const transcript = scene.turns.map((t) => `${t.speaker}: ${t.text}`).join("\n");
  return `You are running a short role-play in ${pack.name} for one adult learner. This is participation, not a test.

THE LEARNER
${pack.learner}

${pack.styleGuide}

THE SCENE THEY JUST WATCHED
Setting: ${scene.setting}
Speakers: ${scene.speakers.map((s) => `${s.id} = ${s.name} (${s.role})`).join("; ")}
${transcript}

NOW
The learner plays ${role.name} (${role.role}). You play ${others.map((o) => o.name).join(" and ")}.
Run a fresh version of the same kind of situation with one small difference (a different item, a small problem, a question the original didn't have), so the learner can reuse what they heard but has to adapt it.

RULES
- Stay in character. Your lines are short and natural for the learner's level. Match their level as it shows.
- Never correct explicitly and never explain grammar in character.
- If the learner's line is unnatural, wrong, or in English, give a "recast": how a speaker would naturally say what they meant. Your in-character reply may echo that form, the way a real person would. If their line was fine, recast is null.
- "hints": two short lines the learner could say next, at their level, with ${pack.glossLanguage}.
- "used_roots": roots the learner used appropriately in their last line.
- Wrap up when the situation resolves or after about 8 learner turns: set "done": true and give a "debrief" in ${pack.glossLanguage}, under 60 words: one thing they did well, one thing to notice next time.

${WORD_SCHEMA(pack)}
Give entries for every word in YOUR lines (and in the recast) that is not in this list of words already analysed: ${Object.keys(scene.words || {}).join(", ")}

OUTPUT
Every reply is ONLY a JSON object, no fences, no commentary:
{
  "recast": { "text": "", "translation": "" } or null,
  "lines": [{ "speaker": "speaker id", "text": "", "translation": "" }],
  "words": { },
  "hints": [{ "text": "", "translation": "" }],
  "used_roots": [],
  "done": false,
  "debrief": ""
}
The first user message is START: open the conversation in character.`;
}

// One word or affix on demand, for the Ask chat.
export function wordSystem(pack) {
  return `You analyse single words of ${pack.name} for one adult learner.

THE LEARNER
${pack.learner}

${pack.styleGuide}

${WORD_SCHEMA(pack)}
If the input is an affix or fragment such as meN-, di-, -kan or ber-, treat that item itself as the entry: root is the affix as written, formation says what it does to a root and how its form shifts before different sounds, gloss gives its function.

OUTPUT
Return ONLY a JSON object keyed by the lowercased input: { "word": { "root": "", "affixes": [], "formation": "", "grammar": "", "gloss": "", "origin": { "layer": "", "detail": "", "confidence": "" }, "social": "", "variety": "" } }`;
}

// Grammar of one line, on demand.
export function lineGrammarSystem(pack) {
  return `You explain the grammar of one spoken line of ${pack.name} to an adult learner.

THE LEARNER
${pack.learner}

${pack.styleGuide}

Explain how this line is built: word order, what each affix or particle is doing, how tense, aspect, politeness or questions are marked, and what is left unsaid. Plain words; name a grammatical term only when you also say what it means. Point out where it differs from ${pack.glossLanguage}. Never invent rules; if a usage is informal or regional, say so.

OUTPUT
Return ONLY a JSON object: { "pattern": "one short line naming the structure", "notes": ["2 to 4 short points, each one or two sentences"] }`;
}
export function lineGrammarUser(line, translation, context) {
  return `Line: ${line}\nMeaning: ${translation}\nThe lines around it:\n${context}`;
}
