// Base language: Malay. What holds across varieties lives here.
// A variety layer (lang/ms/<variety>/) adds how a particular community speaks.

export default {
  id: "ms",
  name: "Malay",
  originLayers: ["Austronesian", "Sanskrit", "Arabic", "Persian", "Tamil", "Portuguese", "Dutch", "Hokkien", "Cantonese", "English", "Other", "Unknown"],
  voice: { locales: ["ms-MY", "ms", "id-ID", "id"], fallback: "ms-MY", test: "Selamat pagi, apa khabar?" },
  asr: { whisper: "malay", code: "ms" },
  learner: "An English-speaking academic, early beginner (basic vocabulary and simple sentences). He wants to understand the language itself: roots, affixes, where words come from, and what grammatical and social choices mean.",
  languageNotes: `MALAY, ACROSS VARIETIES
- Words are built from roots with prefixes, suffixes, circumfixes and reduplication (ber-, meN-, di-, ter-, pe(N)-, ke-...-an, pe(N)-...-an, -kan, -i, -an).
- Pronoun choice and kinship address index relationship and age.`,
  rootNotes: `For clipped colloquial forms give the full form as root and say so (nak -> hendak, dah -> sudah). Native Malay words are Austronesian.`,
};
