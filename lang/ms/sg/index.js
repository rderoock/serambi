// Variety layer: Singapore Malay as spoken.
// This is the pilot for dialect layers: a base language supplies morphology and history;
// the layer supplies how one community actually talks, what it contrasts with, and where its scenes happen.
import { SAMPLE_SCENE, FIRST_SCENE } from "./sample.js";

export default {
  id: "sg",
  name: "Singapore Malay",
  shortName: "Singapore",
  endonym: "Bahasa Melayu (Singapura)",
  // What this variety is distinguished from. Drives the "In Singapore" layer on each word.
  contrastWith: "standard Malaysian Malay and Indonesian",
  voice: { locales: ["ms-SG", "ms-MY", "ms", "id-ID", "id"] },
  // The model writes the scenes and the analyses here, because commercial models handle Malay well.
  charter: { status: "model-generated", authors: ["Roberto de Roock"], orthography: "Rumi (Latin script), common spelling", sharing: "Public. Contains no recordings of community speech.", notes: "Scenes and word analyses are written by a model. Origins carry a confidence label. Not reviewed by speakers." },
  askStarters: [
    "What does the prefix meN- actually do?",
    "How do I choose between kamu, awak and anda?",
    "Why do Singapore speakers say lah and meh?",
    "Which words here came from Arabic, Sanskrit or Chinese?",
  ],

  styleGuide: `VARIETY: SINGAPORE MALAY AS SPOKEN
- Natural, everyday spoken Malay as used by Malay Singaporeans. Not textbook formal, not social-media shorthand.
- Colloquial forms are normal in speech: tak (not tidak), nak (hendak), dah (sudah), je (sahaja), ke (question marker), camne/macam mana, kat (dekat), dengan/ngan.
- Pronouns: close peers aku/kau; polite or neutral saya/awak. Elders and strangers are addressed with kinship terms (pakcik, makcik, abang/bang, kakak/kak, adik/dik, nenek, atuk), and speakers often refer to themselves by kinship term ("nanti pakcik hantar").
- Particles carry tone: lah, kan, pun, eh, tu, ni.
- Light code-switching into English is natural (okay, actually, confirm, then, so). Sparingly and only where realistic.
- Setting details are Singaporean: dollars and cents (dolar, sen), HDB flats, void decks, MRT, hawker centres, kopitiam, Geylang Serai, Tampines, Woodlands, Jurong, Bedok, Pasir Ris.
- AVOID Indonesian forms (nggak, gue/lo, banget, kok, mobil, uang) and Malaysia-only details (ringgit, Malaysian place names as the setting).`,

  ladder: [
    { tier: "transactional", situations: [
      "ordering at a hawker centre stall", "taking a taxi or private-hire ride", "buying produce at a wet market",
      "asking for directions near an MRT station", "a clinic or pharmacy counter", "a provision shop (kedai runcit) in an HDB estate",
      "buying kuih from a stall at a bazaar", "the counter at a nasi padang shop" ] },
    { tier: "social", situations: [
      "neighbours chatting at the HDB void deck", "coworkers on a lunch break", "friends catching up at a kopitiam",
      "parents waiting outside a school", "two people meeting at a community centre class", "teammates after a futsal game" ] },
    { tier: "family and ceremony", situations: [
      "a Hari Raya house visit", "a phone call with an aunt (makcik)", "helping prepare food before a wedding (kenduri)",
      "a family dinner where an elder asks about work", "visiting grandparents on a weekend" ] },
    { tier: "extended talk", situations: [
      "telling a friend a story about something that went wrong", "debating where to go for a trip",
      "explaining a decision to an older relative", "friends arguing about the best nasi lemak", "giving advice to a younger cousin" ] },
  ],

  sample: FIRST_SCENE,
  samples: [FIRST_SCENE, SAMPLE_SCENE],
};
