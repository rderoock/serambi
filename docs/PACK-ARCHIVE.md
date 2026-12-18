# Language packs at archive scale (draft)

[PACK-FORMAT.md](PACK-FORMAT.md) describes a pack as a set of short scenes. A community's archive also holds long recordings, stories, transcripts aligned to time, documents, photographs, video and dictionary entries, and it holds them in the thousands. This draft says how a pack grows to hold that, and how a phone reaches it. Nothing here is built yet.

## Decision: the pack is the native form, and archives get crosswalks

No single archive standard fits every community. RO-Crate and its language profile (LDAC), for example, come out of Australian and European research-data work. A community in North America or Latin America more likely already uses something else, and a community should not have to convert to a standard to hold its own archive. So the pack stays plain files that no outside standard governs, and each system a community might already use gets a crosswalk: an export that writes the pack's contents in that system's terms, and, where the system allows it, an import.

| System | Who uses it | What the crosswalk carries | Status |
|---|---|---|---|
| [Mukurtu](https://mukurtu.org) CSV | Tribal and community archives, mainly in North America | Scenes and recordings as digital heritage items, words as dictionary words and word lists, Local Contexts labels on records | Scenes export. Dictionary words, items and files import (`local/import-mukurtu.mjs`), tested on invented sheets only |
| [Local Contexts](https://localcontexts.org) labels | Mukurtu, Omeka S, Dataverse and DataCite all show them | The community's access levels carry a label or project link, so any of those systems shows the same protocol | In the pack format as an optional field (below) |
| [RO-Crate](https://www.researchobject.org/ro-crate/) 1.2 with the LDAC language profile | PARADISEC and the Language Data Commons of Australia, and repositories that take crates | The catalogue of a pack, for handing a collection to an institutional repository | Designed here, not built |
| [AILLA](https://ailla.utexas.edu) | Archive of the Indigenous Languages of Latin America, with Spanish and English access | Graded access levels 1 to 4 map onto a pack's access levels. Its deposit format has not been checked | Not designed |
| [ELAN](https://archive.mpi.nl/tla/elan) `.eaf` | Fieldwork transcripts, in many language programs | Tiers, participants and every annotation come in as an item with its recording, and go back out as an `.eaf`. A scene exports as one timeline | Import and export built (`local/import-elan.mjs`, `local/export-elan.mjs`), tested on invented files only |
| [LIFT](https://github.com/sillsdev/lift-standard) | Dictionaries kept in FLEx and WeSay | Entries come in with their audio, pictures, examples and glosses, and go out for the access levels named | Import and export built (`local/import-lift.mjs`, `local/export-lift.mjs`), tested on invented files only |
| Speech and sentence-pair training sets | AmericasNLP shared tasks, ASR and translation projects for Indigenous languages | Clips and pairs only from what each speaker agreed to train on: `audiofolder` layout and `pairs.tsv` | `local/export-training.mjs`. Aprende also reads pairs from packs |

Local Contexts is the one shared protocol layer. Its labels are made by communities, it works across all of the systems above, and Creative Commons and Local Contexts publish guidance for Indigenous collections in Spanish as well as English. The pack should point to labels, not invent its own.

The consent record (`improve`, `document`, `train`, `share`) stays ours. None of the systems above holds what one speaker allowed for their own voice.

## RO-Crate crosswalk

[RO-Crate](https://www.researchobject.org/ro-crate/) packages files and their description in one folder, with a JSON-LD catalogue named `ro-crate-metadata.json`. 1.2 has been stable since June 2025. A crate can go to the repositories that read it without translation. `pack.json` may name one with `"crate": "ro-crate-metadata.json"`, and readers that do not know the field ignore it. Checksums use BagIt, as RO-Crate recommends.

| Pack | RO-Crate / LDAC |
|---|---|
| The pack | The root entity `./`, typed `Dataset` and `RepositoryCollection`, with `inLanguage` and `ldac:subjectLanguage` |
| A scene, a story, a session | A `RepositoryObject` whose files are its `hasPart` |
| A recording, a scene file, a photograph | A `File` entity. A large or access-controlled file may sit elsewhere and be named with `contentUrl` |
| A speaker | A `Person`. The id must be a URI, so a pseudonym becomes `#speaker-ruth`, never a real name unless the speaker chose it |
| Told by, written down by | `ldac:speaker`, `ldac:transcriber` (also `ldac:translator`, `ldac:annotator`) |
| An ELAN or other time-aligned transcript | A `File` linked to its recording with `ldac:annotationOf` |
| Where it came from | `ldac:CollectionEvent`, `ldac:CollectionProtocol`, `license`, `usageInfo` |
| Access level | An `ldac:DataReuseLicense` per level, with `ldac:access` (Open Access or Authorized Access) and `ldac:authorizationWorkflow` |
| Dictionary entries | No LDAC type was found for it. Use schema.org `DefinedTermSet` and `DefinedTerm` |

Terms the LDAC profile lacks, as read for this draft, go under our own `comun:` prefix, defined in a small context file inside the crate: `comun:consent`, `comun:checkedBy`, `comun:checkedDate`, `comun:accessLevel`, `comun:season`, and `comun:localContextsLabel`, a link to a label or project on the Local Contexts Hub. A sketch of a scene (not yet run through the LDAC validator):

```json
{
  "@id": "#rs-abc",
  "@type": ["Dataset", "RepositoryObject"],
  "name": "Greeting a neighbour",
  "ldac:speaker": { "@id": "#speaker-ruth" },
  "ldac:transcriber": { "@id": "#speaker-ana" },
  "hasPart": [{ "@id": "scenes/rs-abc.json" }, { "@id": "audio/rs-abc-1.webm" }],
  "license": { "@id": "#level-community" },
  "comun:consent": { "improve": true, "document": true, "train": false, "share": false },
  "comun:checkedBy": { "@id": "#speaker-ruth" },
  "comun:checkedDate": "2027-01-05"
}
```

Consent keeps its v1 meaning and its rule: a reader that cannot read `comun:consent` must treat the item as not usable for any model.

## Items

Beyond scenes, a pack lists `items` in `pack.json`: paths to `items/<id>.json`, one per dictionary word, recording, text or other file. An item names its files under `audio/` or `media/`, and carries what the source system knew:

```json
{ "id": "mk-w-w-1", "kind": "entry", "term": "makan", "language": "Test Malay", "translations": ["eat"],
  "definition": "To eat.", "audio": "audio/mk-3f2a9c01-makan.wav",
  "samples": [{ "text": "Saya makan nasi.", "audio": "audio/mk-..." }],
  "credit": { "contributors": ["Ruth"] }, "access": "community", "protocols": ["Community members"],
  "localContexts": { "projects": [], "labels": ["TK Outreach"] },
  "consent": null, "from": { "system": "mukurtu", "uuid": "w-1" } }
```

`kind` is `entry`, `recording`, `text`, `item`, `image` or `document`. Two rules matter:

- **`consent: null` means no model may use the item.** Mukurtu and the other systems record who may see an item, not what a speaker agreed to for tools and models. An importer never invents consent. A speaker's agreement is added later, by the community, item by item.
- **Imports never open anything.** An item arrives at the access level of its protocol, and an unmapped protocol is a level only the steward can see. Several protocols, or none, arrive as `restricted`.

An item that came from ELAN is a `recording` with a `transcript` (`format: "elan"`: tiers, linguistic types, vocabularies, and each annotation with `start` and `end` in milliseconds, or a `ref` to the annotation it describes) and a list of `speakers`. An item that came from LIFT is an `entry` with its full structure under `lift`. Once a community has asked, the item's `consent` becomes `{ improve, document, train, share, speakers, by, date }`, written by `node local/set-consent.mjs`, or `{ ..., withdrawn, by }` all false after a withdrawal. A consent that does not name every `speakers` entry is an error in the check, and a training export skips it.

Serambi and Aprende do not read items yet and ignore them. `node local/check-pack.mjs <folder>` checks them. [BRING-YOUR-DATA.md](BRING-YOUR-DATA.md) says how to bring in a program's own files.

### Importing from Mukurtu

```
node local/import-mukurtu.mjs <roundtrip export.zip or folder> <pack folder> --map "Community members=community" [--default-access level] [--dry-run]
```

It reads dictionary words with their sample sentences and word forms, digital heritage items and their media, finds each sheet by its columns, and prints what it could not place. Running it twice on one export changes nothing. Mukurtu documents its fields by label and not by exact CSV header, so the matching ignores case and punctuation, and an export from a live Mukurtu site has not been tried. The first real export will show what it misses.

## In the pack itself

Two optional fields in `pack.json`, ignored by readers that do not know them:

- A level in `access` may carry `localContexts`: the URL of a Local Contexts label or project that states the same rule. It informs people and other systems. The server's `people.json` still decides who sees what.
- `crate`, as above.

## The rules stay on the community's side

The crate describes who may see what. It does not hold the list of people. The server's `people.json` holds that, as it does now, and the crate never carries codes or access lists. Any crate that leaves the community's computer is a decision, as with a pack: a crate publishes every name and title in it.

An item whose access level is unknown is closed. An item with a `comun:season` is shown only in its months. Withdrawing an item deletes the file and its catalogue entry, and the log keeps that it happened, not what it was.

## The phone and the server

A phone cannot hold an archive. Today it can run alone from a pack folder, or join a community server and sync scenes. The full experience puts the archive on the server and lets the phone ask for a slice.

1. **The server holds the whole crate** on the community's drive, with the checksums.
2. **The phone is shown a detached crate.** RO-Crate has a form for this: a catalogue with no files attached, served over an API. The server builds one per person, with only the items their role allows in the current month. The phone never receives the rest, so nothing hidden can leak from its cache.
3. **Files come on demand.** The phone fetches an audio file when someone opens it, with HTTP range requests so a long recording can start before it finishes downloading, and keeps what was opened, up to a size the person chooses.
4. **Withdrawal reaches the phone.** On the next sync, anything withdrawn or no longer in season is removed from the phone's cache, as it is now for scenes.
5. **Pushing is unchanged.** A phone shares confirmed scenes, and the server files them in the crate with the speaker's consent. New kinds of items come in through the server's steward, since a phone is the wrong place to catalogue a hundred hours.

Working offline is a choice made ahead of time: the person asks the server for a pack slice (a folder or zip, within the 2 GB cap the reader has now), takes it to a place with no network, and opens it as a pack.

## What would be built, in order

1. Real ELAN, FLEx and Mukurtu exports to test the importers against. The importers and the ELAN, LIFT and training-set exports exist, on invented files.
2. The server builds a person's catalogue (a detached crate, or the pack's own listing) from the full archive.
3. Range requests and a cache in Serambi, and a screen that lists archive items beside scenes.
4. A converter from a v1 pack to a crate, checked against the LDAC validator (`ldac-check`), for communities whose repository takes crates.
5. The AILLA crosswalk, once its deposit requirements are confirmed with its staff.

## Limits to know

- The LDAC profile calls itself a draft. A crate that conforms to it today may need changes later.
- RO-Crate sets no size limit, but one JSON-LD file with tens of thousands of entries is slow to open. The server must build slices, which is step 2.
- Consent per speaker, withdrawal and seasons are ours. No archive tool will enforce them for us, so a crate handed to an archive keeps the claim in its description but not the guarantee.

## Related work

None of the groups below uses this format or has agreed to. They are named because the work overlaps.

- **First Languages AI Reality (FLAIR)**, led by Caroline and Michael Running Wolf, builds learning modules and small models for Gwich'in, Kwakwaka'wakw, Makah and Yawanawá communities, and describes a recording app, RAIV, built around data sovereignty. Its public pages do not name a data format. A pack that exports audio paired with text, with consent, is the interchange it would need.
- **Abundant Intelligences** and the Indigenous Protocol and AI workshops, led by Jason Edward Lewis at Concordia, work at the level of protocol and method, not file formats. The charter in a pack is one way a community's protocol becomes something software follows.
- **AmericasNLP** runs shared tasks on Spanish and Indigenous-language pairs, with organizers in Mexico, Peru and Paraguay.
- **AILLA** has run graded access levels for Latin American languages since 2000, and is the closest precedent for a pack's access levels.
- **CARE and OCAP.** GIDA's 2025 communique says the CARE Principles point to a community's own protocols, which is the job of the charter. In Canada, FirstVoices builds on OCAP.
