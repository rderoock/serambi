// A pack = base language + variety layer.
// The base carries what is true of the language (morphology, origin layers, root conventions).
// The variety carries one community's speech (style guide, situations, contrasts, sample, voice).
// For languages with many local varieties (Mixtec, Zapotec, Tohono O'odham dialects), each community
// writes its own layer over a shared base.

export function compose(base, variety) {
  return {
    id: `${base.id}-${variety.id}`,
    base: base.id,
    variety: variety.id,
    baseName: base.name,
    name: variety.name,
    shortName: variety.shortName || variety.name,
    endonym: variety.endonym,
    contrastWith: variety.contrastWith || "",
    originLayers: variety.originLayers || base.originLayers,
    voice: { ...base.voice, ...variety.voice },
    asr: variety.asr || base.asr || null,   // speech recognition: { whisper: Whisper language name, code: ISO code }; none for languages Whisper does not know
    learner: variety.learner || base.learner,
    rootNotes: [base.rootNotes, variety.rootNotes].filter(Boolean).join(" "),
    styleGuide: [base.languageNotes, variety.styleGuide].filter(Boolean).join("\n\n"),
    ladder: variety.ladder || base.ladder,
    sample: variety.sample || base.sample,
    samples: variety.samples || base.samples || [variety.sample || base.sample].filter(Boolean), // built-in scenes by level, easiest first
    scenes: variety.scenes || base.scenes || [],          // scenes written by speakers
    glossLanguage: variety.glossLanguage || base.glossLanguage || "English",  // the language glosses and translations are written in
    askStarters: variety.askStarters || base.askStarters || [],
    // The charter: what the model may do with this language, and who stands behind the pack.
    // Defaults are the permissive ones for a language models already handle. A pack for a language they
    // do not (see lang/_template) turns these off.
    charter: { status: "unreviewed", modelWritesLanguage: true, modelAnalyses: true, ask: true, authors: [], review: "", orthography: "", sharing: "", notes: "", ...(base.charter || {}), ...(variety.charter || {}) },
  };
}
