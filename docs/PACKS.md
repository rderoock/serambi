# Adding a language

A language pack is what the app knows about one language and one community's way of speaking it. For a language that models handle poorly, the pack is written by speakers. A model does not write it, and the app is built so that it does not have to.

A pack can be written as code (`lang/<id>/`, below) or as a folder of plain data, which needs no code at all: see [PACK-FORMAT.md](PACK-FORMAT.md). The app opens a data pack with `?pack=packs/<id>/`, and `node local/export-pack.mjs` writes a pack from this form to that one.

## Steps

1. Copy `lang/_template/` to `lang/<your-id>/`. It holds `base.js` (the language), `variety/index.js` (one community's speech and the charter) and `variety/sample.js` (one scene, in the format scenes use).
2. Replace every line that says `FILL IN`. Leave a field empty rather than guess.
3. Add a line for it in `lang/index.js`. It then appears in Settings, or opens with `?pack=<your-id>`.
4. Run `node local/check-pack.mjs <your-id>`. Errors must be fixed. Warnings are choices the community should make on purpose.
5. Add scenes. The easy way is in the app: **Teach**, then **Record a scene**, with a speaker. Export the finished scene and add it with `node local/add-scene.mjs <file> lang/<your-id>/variety`. That copies the recordings into the pack and lists the scene in `variety/recorded.js`. Scenes can also be written by hand in the format of `sample.js`; any line can carry an `audio` path to a recording.

## The charter

`charter` in `variety/index.js` says what the model may do. The template starts with everything off.

| Field | Meaning |
|---|---|
| `status` | `draft`, `speaker-reviewed` or `community-approved`. A draft shows a banner on every scene. |
| `modelWritesLanguage` | A model may write scenes and play parts in the language (the daily scene and Join). |
| `modelAnalyses` | A model may guess roots and origins for words no speaker analysed. |
| `ask` | The Ask chat is shown. It answers from the model's memory, not from the community. |
| `authors`, `review`, `orthography`, `sharing`, `notes` | Who wrote it, who reviewed it, the spelling used, what may leave the community, anything else. Shown in Settings. |

With the model features off, the app only shows what speakers wrote. Words without an analysis say so and stay closed. A language with no phone voice plays recordings only: leave `voice.locales` empty.

Recording scenes and Teach mode do not depend on the charter. A recorded scene comes from a speaker, and the model takes no part in it. When correcting the model, the model attempts the language so that speakers can correct it, and nothing it says is presented as correct.

## Before you publish anything

This repository and its Pages site are public. Scenes, analyses and recordings committed here are published. A community's pack and recordings should live in a copy the community controls, or be committed only with its agreement, as `sharing` records. The check script warns when `sharing` is empty.

## Fields learners see

- `glossLanguage`: the language translations and glosses are written in (English by default; many partners will want Spanish).
- `originLayers`: the kinds of history a word can have. Keep `Unknown`.
- `ladder`: situations by difficulty. Teach mode starts sessions from these.
