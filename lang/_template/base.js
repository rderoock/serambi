// STEP 1 OF 3: the base language. What is true of the language across communities.
// Speakers, or a linguist working with them, write this. A model does not.
// Replace every line that says "FILL IN", then run:  node local/check-pack.mjs _template

export default {
  id: "template", // short, lowercase, no spaces. Becomes part of the storage key on the device.
  name: "FILL IN: the language's name, as its speakers say it",

  // The language the translations and glosses are written in. Use the language learners already read.
  glossLanguage: "English",

  // The kinds of history a word can have. Rename to fit. Keep "Unknown": it is the honest answer when nobody knows.
  originLayers: ["Inherited", "Borrowed", "Other", "Unknown"],

  // Leave locales empty unless phones have a real voice for this language. With none, the app plays
  // recordings only (see the "audio" field in variety/sample.js) and shows no synthetic voice.
  voice: { locales: [], test: "" },

  // Who learns with this app, and what they already know. One or two sentences.
  learner: "FILL IN: who the learners are and what they already know of the language.",

  // What holds across every community that speaks it: how words are built, how people are addressed.
  // Short statements a speaker would agree with. If it is not known, leave it out.
  languageNotes: `FILL IN: the language across communities
- FILL IN: how words are built (prefixes, suffixes, compounding, whatever the language does).
- FILL IN: how age and relationship change what people say.`,

  // How the root of a word is written down, and any conventions for it.
  rootNotes: "",

  // "spoken" if there are first-language speakers; "reawakening" if the language is carried by learners and
  // archives (many California languages). Reawakening packs ask for the source of every line and never call
  // a learner's line a speaker's.
  vitality: "spoken",

  // Spelling systems in use. More than one is normal (O'odham has two; Mixtec spelling differs by town).
  // chars become buttons above every text box, for letters phone keyboards lack. Leave chars empty if none.
  orthographies: [
    // { id: "practical", name: "FILL IN: the spelling system's name", chars: ["FILL IN"], note: "" },
  ],
};
