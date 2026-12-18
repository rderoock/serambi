# Language pack format, version 1

A language pack is one community's language material and the rules it set for it, in one folder. Serambi (Enseña Común) reads and writes it. Aprende Común reads it. A game, an archive importer or any other program can read it too, because it is plain JSON and audio files. The community keeps the folder.

```
<pack id>/
  pack.json            the language, the community's rules, and the list of scenes
  scenes/<id>.json     one scene each
  audio/               the recordings those scenes point to
  README.txt           optional, for whoever opens the folder
```

A pack travels as that folder or as a zip of it. Paths are relative, use `/`, and stay inside the folder. Text is UTF-8, normalized as NFC. Recordings can be `.webm`, `.ogg`, `.m4a` or `.wav`.

## pack.json

| Field | Meaning |
|---|---|
| `format`, `version` | Always `"comun-language-pack"` and `1`. A reader refuses a higher version. |
| `id`, `name` | Required. `id` is lowercase letters, digits, `-` and `_`. |
| `shortName`, `endonym`, `contrastWith`, `baseName` | How the community names itself, and what it is told apart from. |
| `glossLanguage` | The language translations are written in. |
| `voice`, `asr` | Phone voices that suit the language, and a speech recognition setting, if any. Both may be empty. |
| `learner`, `styleGuide`, `rootNotes`, `ladder`, `originLayers`, `askStarters` | What the optional writing model is told, and the situations learners move through. |
| `vitality` | `spoken` or `reawakening` (no first-language speakers; learners and archives carry it). |
| `varieties`, `orthographies` | Names a recording can be tagged with, and spelling systems with the letters their keyboards need. |
| `sources` | Where a recording can come from: `speaker`, `learner`, `archive`. |
| `access`, `defaultAccess`, `seasonal` | Who may hear a scene, as levels the community names (a level can carry `mukurtu`: the protocol name in Mukurtu), and whether scenes can be limited to months of the year. |
| `charter` | What a model may do (`modelWritesLanguage`, `modelAnalyses`, `ask`), the pack's `status`, and `authors`, `review`, `orthography`, `sharing`, `notes` in the community's words. |
| `scenes`, `samples` | Paths to scene files. `scenes` are recorded with speakers; `samples` are hand-written starter scenes. |

Every field except the four first ones is optional. Leave a field out rather than guess.

## A scene

A scene is a short conversation: a cast, lines, optional notes on words, and where it came from.

```json
{
  "id": "rs-abc", "title": "Greeting a neighbour", "setting": "...",
  "speakers": [{ "id": "A", "name": "Grandmother" }, { "id": "B", "name": "Grandson" }],
  "turns": [{ "speaker": "A", "text": "...", "translation": "...", "audio": "audio/rs-abc-1.webm" }],
  "words": { "word": { "root": "...", "gloss": "...", "origin": { "layer": "...", "detail": "...", "confidence": "..." }, "note_audio": "audio/..." } },
  "access": "community", "season": { "from": 6, "to": 8 }, "variety": "...", "orthography": "...",
  "source": { "type": "archive", "citation": "...", "permission": "..." },
  "credit": { "told": "Name as they want it shown", "written": "...", "checked": { "by": "...", "date": "2027-01-05" },
              "consent": { "improve": true, "document": true, "train": false, "share": false } }
}
```

A line may have no `text` (recorded, not yet written down) or no `audio` (written only). `credit.checked` is empty until the speaker has heard the whole scene and confirmed it.

## Consent travels with the scene

`credit.consent` is what the speaker agreed to, as recorded when they were added:

- `improve`: their recordings and corrections may be used to test and improve the tool.
- `document`: their recordings may be kept as language documentation.
- `train`: they may be used to train a language model, on the community's own computer.
- `share`: the material may leave the project.

A program that reads a pack follows these, and the `charter`. Aprende uses a recording only if the scene was confirmed and `improve` or `train` is true, and trains on it only if `train` is true. A scene with no `consent` is not used for models. `access` and `season` are enforced by whatever serves the pack to learners (the community server does this); a reader that cannot enforce them should not publish the scene.

## Making and checking packs

- In Serambi: **Teach**, then **Export language pack**, or **Import a language pack** to add the scenes from another phone. To open a pack folder as the app's language: Settings, **Open a language pack from a folder**, or `?pack=packs/<id>/`.
- A pack built into the app (`lang/<id>/`) can be written as a folder: `node local/export-pack.mjs <id> packs/<id>`.
- `node local/check-pack.mjs <folder>` reports errors (missing files, unknown speakers) and the warnings a community should decide on purpose.
- Aprende: `python scripts/serambi_drive.py <language> <drive folder> pack.zip` puts the consented recordings on a Sala drive.

## Who reads and writes it

| Tool | Today |
|---|---|
| Enseña Común (Serambi) | Writes and reads packs; opens a pack folder as its language. |
| Aprende Común | Reads packs, with each speaker's consent. |
| Archivo Común | In design. It would keep a pack over the long term, with crosswalks to the systems a community already uses (Mukurtu, Local Contexts, RO-Crate): see [PACK-ARCHIVE.md](PACK-ARCHIVE.md). |
| Sala Común, Morral Común | Do not read packs yet. Sala would caption in the pack's language using the model Aprende trained for it. |

A pack holds short scenes. A whole archive needs more than scenes, and [PACK-ARCHIVE.md](PACK-ARCHIVE.md) is the draft for it. A language program that already keeps its work in ELAN, FLEx or Mukurtu can bring it in, and write training data from what its speakers agreed to: [BRING-YOUR-DATA.md](BRING-YOUR-DATA.md).

A public repository publishes whatever is committed to it. Do not put a community's pack there unless the community decided to; `charter.sharing` is where it says what may leave.
