// STEP 2 OF 3: one community's variety of the language, in its own words.
import { SAMPLE_SCENE } from "./sample.js";
import RECORDED from "./recorded.js"; // scenes recorded in the app and added with local/add-scene.mjs

export default {
  id: "template",
  name: "FILL IN: the community and variety",
  shortName: "FILL IN: short name",
  endonym: "", // what the community calls its own speech, if different
  contrastWith: "", // neighbouring varieties this one is told apart from. Leave empty if unsure.

  // THE CHARTER. What the model may do with this language, and who stands behind the pack.
  // These start OFF. Turn one on only if the community decides to, knowing what it means.
  charter: {
    status: "draft",            // draft | speaker-reviewed | community-approved. "draft" shows a banner on every scene.
    modelWritesLanguage: false, // true lets a model write scenes and play parts in the language. Models often get small languages wrong.
    modelAnalyses: false,       // true lets a model guess at roots and origins for words no speaker analysed.
    ask: false,                 // true shows the Ask chat, which answers from the model's memory.
    authors: [],                // the people who wrote this pack, as they want to be named
    review: "",                 // who reviewed it and when, e.g. "Elders' group, March 2027"
    orthography: "",            // the spelling system the text uses
    sharing: "",                // what may leave the community, in the community's words. Local Contexts labels fit here.
    notes: "",
  },

  // Varieties a recording can be tagged with, named as the community names them (towns, families, dialect areas).
  varieties: [],

  // Who may see a shared recording. The community server enforces these; the steward's people.json lists who
  // holds each level. Add family, clan, gender or ceremonial levels as the community's protocols need.
  // Local Contexts Traditional Knowledge labels can be named in the label. If the community also uses Mukurtu,
  // add mukurtu: "the cultural protocol's name there", and Export for Mukurtu fills it in.
  access: [
    { id: "public", label: "Anyone" },
    { id: "community", label: "Community members" },
    { id: "restricted", label: "Stewards only" },
  ],
  defaultAccess: "community",
  seasonal: false, // true offers "only shown in these months", for stories told in one season

  // Scenes in this variety: where they happen, what people do. Write it as a guide to the speech, not about it.
  styleGuide: `FILL IN: this variety as spoken
- FILL IN: what is ordinary in speech here, and what a learner should not be taught as ordinary.
- FILL IN: how elders, relatives and strangers are addressed.
- FILL IN: places and things scenes may mention.`,

  // Situations, from easy to hard. Teach mode uses these as the situations sessions can start from.
  ladder: [
    { tier: "FILL IN: first tier, e.g. greetings and small exchanges", situations: ["FILL IN: a situation in one line"] },
  ],

  // Scenes by speakers. The easiest way to make them is in the app: Teach, then Record a scene.
  // Export a finished scene and add it here with: node local/add-scene.mjs <file> lang/<your-pack>/variety
  // Remove `sample` once there is a real scene.
  sample: SAMPLE_SCENE,
  scenes: RECORDED,

  // Optional: starter questions for the Ask chat, if it is turned on.
  askStarters: [],
};
