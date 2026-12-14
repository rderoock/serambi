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
    name: variety.name,
    shortName: variety.shortName || variety.name,
    endonym: variety.endonym,
    contrastWith: variety.contrastWith || "",
    originLayers: variety.originLayers || base.originLayers,
    voice: { ...base.voice, ...variety.voice },
    learner: variety.learner || base.learner,
    rootNotes: [base.rootNotes, variety.rootNotes].filter(Boolean).join(" "),
    styleGuide: [base.languageNotes, variety.styleGuide].filter(Boolean).join("\n\n"),
    ladder: variety.ladder || base.ladder,
    sample: variety.sample || base.sample,
  };
}
