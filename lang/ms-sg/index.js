// Language pack: Singapore Malay (spoken).
// Everything language-specific lives in a pack so the engine can serve other languages later,
// including ones with no TTS voice and only community-trained models.
import { SAMPLE_SCENE } from "./sample.js";

export default {
  id: "ms-sg",
  name: "Singapore Malay",
  endonym: "Bahasa Melayu (Singapura)",

  // TTS: tried in order. A pack with no voice sets locales: [] and the app hides play buttons.
  voice: { locales: ["ms-SG", "ms-MY", "ms", "id-ID", "id"], test: "Selamat pagi, apa khabar?" },

  // Origin layers shown in the atlas, in display order.
  originLayers: ["Austronesian", "Sanskrit", "Arabic", "Persian", "Tamil", "Portuguese", "Dutch", "Hokkien", "Cantonese", "English", "Other", "Unknown"],

  // Who the learner is. Packs can override; the app may later make this a setting.
  learner: "An English-speaking academic, early beginner (basic vocabulary and simple sentences). He wants to understand the language itself: roots, affixes, where words come from, and what grammatical and social choices mean.",

  styleGuide: `VARIETY: SINGAPORE MALAY AS SPOKEN
- Natural, everyday spoken Malay as used by Malay Singaporeans. Not textbook formal, not social-media shorthand.
- Colloquial forms are normal in speech: tak (not tidak), nak (hendak), dah (sudah), je (sahaja), ke (question marker), camne/macam mana, kat (dekat), dengan/ngan.
- Pronouns index relationships. Close peers: aku/kau. Polite or neutral: saya/awak. Elders and strangers are addressed with kinship terms (pakcik, makcik, abang/bang, kakak/kak, adik/dik, nenek, atuk), and speakers often refer to themselves by kinship term ("nanti pakcik hantar").
- Particles carry tone: lah, kan, pun, eh, tu, ni. Use them where a real speaker would.
- Light code-switching into English is natural in Singapore Malay speech (okay, actually, confirm, then, so). Sparingly and only where realistic.
- Setting details are Singaporean: dollars and cents (dolar, sen), HDB flats, void decks, MRT, hawker centres, kopitiam, Geylang Serai, Tampines, Woodlands, Jurong, Bedok, Pasir Ris.
- AVOID Indonesian forms (nggak, gue/lo, banget, kok, mobil, uang) and Malaysia-only details (ringgit, Malaysian place names as the setting).`,

  rootNotes: `For clipped colloquial forms give the full form as root and say so (nak -> hendak, dah -> sudah). Native Malay words are Austronesian.`,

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

  sample: SAMPLE_SCENE,
};
