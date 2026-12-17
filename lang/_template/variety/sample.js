// STEP 3 OF 3: a scene a speaker wrote. This is the format. Replace the content.
// A speaker writes the lines and the translations, and the analysis of each word they want learners to see.
// Words with no analysis still show, but cannot be opened. That is fine; write only what a speaker would stand behind.
// Recordings: put audio files under lang/<your-pack>/audio/ and give each line an "audio" path from the site root.
// Do not commit recordings of a community's speech to a public repository without that community's agreement.

const origin = (layer, detail, confidence) => ({ layer, detail, confidence });

export const SAMPLE_SCENE = {
  id: "template-1",
  date: "sample",
  title: "FILL IN: a short title",
  setting: "FILL IN: where this happens and who is there",
  tier: "FILL IN: matches a tier in the ladder",
  speakers: [
    { id: "A", name: "FILL IN", role: "FILL IN", gender: "female" },
    { id: "B", name: "FILL IN", role: "FILL IN", gender: "male" },
  ],
  turns: [
    { speaker: "A", text: "FILL IN: a line in the language", translation: "FILL IN: the translation" /* , audio: "lang/mylang/audio/1-01.webm" */ },
    { speaker: "B", text: "FILL IN: the reply", translation: "FILL IN: the translation" },
  ],
  words: {
    // "word as it appears in the text, lowercase": { root, affixes, formation, gloss, origin, social, variety }
    // "FILL IN": { root: "", affixes: [], formation: "", gloss: "", origin: origin("Unknown", "", "low"), social: "", variety: "" },
  },
  curiosity: { title: "", body: "" }, // optional: one thing a speaker wants learners to notice
};
