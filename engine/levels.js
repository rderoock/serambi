// Difficulty levels, shared by every language pack. A pack's ladder supplies the situations;
// the level sets how long and how hard the scene is. Levels override the general length rule in the scene prompt.
export const LEVELS = [
  { n: 1, name: "First words", tiers: [0], turns: "4 to 6", lines: "Lines of 2 to 5 words. Greetings, thanks, yes and no, numbers, fixed phrases. No subordinate clauses. Introduce only 2 new roots." },
  { n: 2, name: "Everyday errands", tiers: [0], turns: "6 to 8", lines: "Short, simple sentences of up to 8 words. Common verbs and question words. Introduce 3 new roots." },
  { n: 3, name: "Small talk", tiers: [0, 1], turns: "8 to 10", lines: "Ordinary conversational sentences, some joined with and, but, because. Introduce 3 or 4 new roots." },
  { n: 4, name: "Family and occasions", tiers: [1, 2], turns: "8 to 10", lines: "Natural speech with particles, kinship terms and some longer sentences. Introduce 4 new roots." },
  { n: 5, name: "Longer talk", tiers: [2, 3], turns: "10 to 12", lines: "Natural pace and length, including stories, opinions and disagreement. Introduce 4 or 5 new roots." },
];
// After this many scenes at a level, the app offers the next one. The learner can always move either way.
export const SCENES_PER_LEVEL = 5;
export const levelOf = (n) => LEVELS[Math.min(Math.max(Number(n) || 1, 1), LEVELS.length) - 1];
