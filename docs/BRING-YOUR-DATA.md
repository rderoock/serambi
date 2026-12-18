# Bring a language program's data into a pack

For a language program that already has recordings, transcripts or a dictionary in the tools linguists use, and wants Común's tools to work with them without retyping and without giving up control. The pack stays the community's folder ([PACK-FORMAT.md](PACK-FORMAT.md)). Everything below runs on one computer with Node (tested on 22), and reads and writes plain files. Only the training export and the scene export need [ffmpeg](https://ffmpeg.org).

## What you have, and what to run

| You have | Run | What comes in |
|---|---|---|
| ELAN files (`.eaf`) and their recordings | `node local/import-elan.mjs <folder or zip> <pack folder>` | One item per file: every tier, its participant and annotator, parent tiers, linguistic types, controlled vocabularies, each annotation with its start and end, and the recording |
| A FLEx or WeSay dictionary, exported as LIFT, with its audio and pictures | `node local/import-lift.mjs <folder or zip> <pack folder>` | One item per entry: headword, glosses, definition, word class, pronunciation recordings, examples with translations, pictures, and the rest of the entry kept for export |
| A Mukurtu roundtrip export | `node local/import-mukurtu.mjs <folder or zip> <pack folder>` | Dictionary words, digital heritage items and their files. See [PACK-ARCHIVE.md](PACK-ARCHIVE.md) |

| You want | Run | What goes out |
|---|---|---|
| To correct a transcript in ELAN | `node local/export-elan.mjs <pack> <item or scene id> <out folder>` | An item goes back as it came in. A scene goes out with one tier per speaker, a translation tier under each, and its recordings joined into one WAV |
| To work on the dictionary in FLEx or WeSay | `node local/export-lift.mjs <pack> <out folder> --access community` | A `.lift` file with `audio/` and `pictures/`, only for the access levels you name |
| Speech and translation training data | `node local/export-training.mjs <pack> <out folder>` | See below |

Add `--dry-run` to any import to see what it would do. Running an import twice on the same files changes nothing, and an item already in the pack keeps its access, consent and credit when its source is read again.

## The order that keeps the speakers in charge

1. Make a pack, or export one from Serambi (**Teach**, then **Export language pack**).
2. Import your files. Every imported item arrives with `consent: null` and the access level `restricted`, because ELAN and LIFT record who spoke and what they said, not what the speakers agreed to for tools and models.
3. Run `node local/check-pack.mjs <pack>`. It reports missing files and items with no consent record.
4. Ask the speakers. When they have agreed, record it: `node local/set-consent.mjs <pack> <item id> --speakers "SP1,SP2" --by "who asked" --improve --document --train`. A recording with several participants needs every one of them named, and the check refuses a consent that leaves someone out. `--withdraw` records a withdrawal. `--access community` opens the item to the level you choose.
5. Write training data, and train with [Aprende Común](https://github.com/rderoock/aprende) or any other tool.

Nothing in these tools opens an item for you. An importer never raises access, and a training export leaves out whatever the speakers have not agreed to.

## ELAN

Read from the EAF format description. Time units must be milliseconds, which is all ELAN itself supports. Annotations on a referring tier (a translation or gloss) take the time of the annotation they describe. A time slot with no time in the file is estimated between its neighbours and the annotation is marked `approx`. Participant names are copied as written, so check what your tiers say before the pack goes anywhere. ELAN's own locale setting names an input method, not a language, so it is not read as the language of the recording; use `--language`.

A recording that ELAN's viewer cannot play, such as the `.webm` files a phone browser records, stays in the pack as it is. Convert it with ffmpeg before opening the exported `.eaf`.

## FLEx and WeSay

In FLEx, export the lexicon as LIFT with audio and pictures included, and give the importer the folder it writes. Entries marked deleted are skipped. Glosses in every language come in; `--gloss en` keeps one. The headword language is the first one in the file, or `--vernacular code`. Ranges and custom field definitions are not read.

Writing LIFT is deliberate: pass `--access` with the levels you mean to hand over, because a LIFT file is a copy that anyone holding it can read. The command also counts entries with no recorded agreement that the material may leave the project, and says so. Entries that came from LIFT go back as they came. Entries from Mukurtu or typed in are written with one sense.

## Training data

`export-training.mjs` writes:

- `data/clips/*.wav` and `data/metadata.csv`: 16 kHz mono clips, one row each, with the transcription, the translation if there is one, a speaker number, and the source. This is the layout Hugging Face's `audiofolder` loader reads (`file_name` plus columns).
- `pairs.tsv`: sentence and translation, tab separated.
- `DATACARD.md`: counts, and what was left out and why.

An item goes in only if its consent says `train`, is not withdrawn, and names everyone on the recording. A scene goes in only if the speaker confirmed it and agreed to training. Speakers are numbered `spk01`, `spk02` and never named. Without `--for-sharing` the data is for training on the community's own computer, and the card says so. With it, `share` must be agreed as well. ELAN recordings are cut at their annotations on the top-level tiers, with the tier under each named like `transl` as its translation; `--text-tier` and `--translation-tier` pick other tiers. Clips under 300 ms or over 30 s are skipped (`--min-ms`, `--max-ms`).

If a speaker withdraws, record it, delete the output folder and write it again. A model already trained on the data is a separate question for the community to decide.

## Limits

- Written from the ELAN and LIFT format descriptions and tested on invented files. A real ELAN or FLEx export has not been tried, and neither has opening our output in ELAN or importing it into FLEx. The first real files will show what is missing.
- ELAN files are written as EAF 2.7. LIFT is written as 0.13 unless `--lift-version` says otherwise.
- A recording is decoded whole in memory to cut it. A ten-hour file needs more than a gigabyte.
- Toolbox, Praat TextGrids, CSV sheets and Mukurtu export are not covered (Mukurtu has import and scene export only).
- These are command-line programs for a person who can run commands, usually the program's technical steward. A screen for them in Serambi is not built.
