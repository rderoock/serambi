# Language packs at archive scale (draft)

[PACK-FORMAT.md](PACK-FORMAT.md) describes a pack as a set of short scenes. A community's archive also holds long recordings, stories, transcripts aligned to time, documents, photographs, video and dictionary entries, and it holds them in the thousands. This draft says how a pack grows to hold that, and how a phone reaches it. Nothing here is built yet.

## Decision: the archive is an RO-Crate

[RO-Crate](https://www.researchobject.org/ro-crate/) 1.2 (stable since June 2025) packages files and their description in one folder, with a JSON-LD catalogue named `ro-crate-metadata.json` at its root. Language archives already use it: PARADISEC and the Language Data Commons of Australia describe their collections with a language profile of RO-Crate (the LDAC profile), and PARADISEC is migrating its metadata to it. A pack that is also a crate can go to those archives, and be read by their tools, without translation.

The pack keeps its own files. The crate describes them.

| In the folder | Job |
|---|---|
| `pack.json`, `scenes/`, `audio/` | v1, unchanged: the learning layer, the community's charter and the consent record. Old readers keep working. |
| `ro-crate-metadata.json` | New: the catalogue of everything in the folder, written in LDAC terms where they exist. |
| `manifest-sha256.txt` | New: checksums, in the BagIt convention that RO-Crate recommends for integrity. |

`pack.json` may name the catalogue with `"crate": "ro-crate-metadata.json"`. Readers that do not know the field ignore it.

The crate is the index and BagIt is the manifest, so there is no home-made index or manifest file to maintain.

## How pack terms map

| Pack | RO-Crate / LDAC |
|---|---|
| The pack | The root entity `./`, typed `Dataset` and `RepositoryCollection`, with `inLanguage` and `ldac:subjectLanguage` |
| A scene, a story, a session | A `RepositoryObject` whose files are its `hasPart` |
| A recording, a scene file, a photograph | A `File` entity. A large or access-controlled file may sit elsewhere and be named with `contentUrl` |
| A speaker | A `Person`. The id must be a URI, so a pseudonym becomes `#speaker-ruth`, never a real name unless the speaker chose it |
| Told by, written down by | `ldac:speaker`, `ldac:transcriber` (also `ldac:translator`, `ldac:annotator`) |
| An ELAN or other time-aligned transcript | A `File` linked to its recording with `ldac:annotationOf` |
| Where it came from | `ldac:CollectionEvent`, `ldac:CollectionProtocol` for how it was gathered, `license` and `usageInfo` for terms |
| Access level | An `ldac:DataReuseLicense` per level, with `ldac:access` (Open Access or Authorized Access) and `ldac:authorizationWorkflow`. A public level is Open Access; every other level is Authorized Access |
| Dictionary entries | No LDAC type was found for it. Use schema.org `DefinedTermSet` and `DefinedTerm` |

These need terms the LDAC profile does not have, as read for this draft. They go under our own `comun:` prefix, defined in a small context file that ships inside the crate.

- `comun:consent`: what the speaker agreed to (`improve`, `document`, `train`, `share`). LDAC licenses what a user may do with data. It has no place for what one speaker allowed for their own voice, and the tool must keep that per speaker.
- `comun:checkedBy` and `comun:checkedDate`: the speaker's confirmation after listening back.
- `comun:accessLevel` and `comun:season`: the community's own level name, and the months an item is shown.
- `comun:localContextsLabel`: a link to a Local Contexts label from the Hub. The LDAC profile text read for this draft does not mention Local Contexts, so this term is ours until the LDAC maintainers say otherwise. DataCite already carries Local Contexts labels, which is precedent for repositories.

A scene, as it would appear in the catalogue (a sketch, not yet run through the LDAC validator):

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

1. A converter from a v1 pack to a crate, and a check against the LDAC validator (`ldac-check`), so the mapping above is tested against someone else's rules.
2. A reader in the community server that builds the person's detached crate from the full one.
3. Range requests and a cache in Serambi, and a screen that lists archive items beside scenes.
4. Import from an existing archive, starting with Mukurtu's CSV and ELAN files, since a community arriving with an archive is the real case.

## Limits to know

- The LDAC profile calls itself a draft. A crate that conforms to it today may need changes later.
- RO-Crate sets no size limit, but one JSON-LD file with tens of thousands of entries is slow to open. The server must build slices, which is step 2.
- Consent per speaker, withdrawal and seasons are ours. No archive tool will enforce them for us, so a crate handed to an archive keeps the claim in its description but not the guarantee.
