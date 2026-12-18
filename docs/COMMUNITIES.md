# Designing for many languages

Enseña Común (this app) is meant for communities whose languages differ in what they need from it. The differences below shaped the design. Each one is set by the community in its language pack and on its own server, never inferred by the software. Everything here about a particular language is a question to settle with that community, not a fact the app assumes.

## What differs, and where it is set

| What differs | Where it is set | Why it matters |
| --- | --- | --- |
| Whether there are first-language speakers | `vitality`: `spoken` or `reawakening` | A reawakening language is carried by learners and archives. The app then asks where every line comes from and never presents a learner's line as a speaker's. |
| Where a line comes from | `sources`: speaker, learner, archive | Archive lines need the collection and item, and who gave permission to use them. Checking means checking against the source, not a speaker's confirmation. |
| Spelling systems | `orthographies`, each with its own letters | Several systems can be in use at once. Letters phone keyboards lack appear as buttons above every text box. Text is stored in Unicode NFC so the same letter typed two ways matches. |
| Varieties | `varieties` | One name often covers speech that differs town to town. Recordings are tagged with the variety the community names. |
| Who may hear what | `access` levels in the pack; who holds each level in the server's `people.json` | Public, community, family or clan, gender, ceremonial, stewards only: whatever the community's protocols are. Unknown levels are closed. |
| When something may be heard | `seasonal`, then a month range per scene | Some stories are told only in one season. Outside it, phones do not show them, and the server does not send them. |
| What a model may do | `charter`: `modelWritesLanguage`, `modelAnalyses`, `ask` | Off by default for every new pack. A model never writes a language the community has not decided it may. |
| Who decides | The steward, under the community's own review | Joining, sharing and withdrawing all go through codes the steward gives out. Withdrawing deletes from the server and from every phone at its next sync. |

## The communities this was designed with in mind

These are the cases the design was tested against in thought. None of them is configured in the app; each would write its own pack, with its own people.

- **Washo.** Few first-language speakers, all elders, and decades of archival recordings. Speaker time is the scarcest thing, so recording sessions must be short and every recording reusable. Archive and speaker sources sit side by side. A speech model is a later step, if ever.
- **Ohlone (Costanoan) languages, such as Chochenyo, Mutsun and Rumsen.** Reawakening languages, carried by learners and by archives such as J. P. Harrington's field notes. Several tribes and bands have their own relationships to the same archives, so packs and servers are per community, never one "Ohlone" pack. Reconstructed forms are labelled as learners' lines, with their source.
- **O'odham.** A spoken language with more than one spelling system in use, so `orthographies` lists each and recordings say which they use. Research needs approval from the Nation's own review process before any recording is kept. Speakers live on both sides of the US–Mexico border, so glosses may be in English or Spanish.
- **Mixtec (Tu'un Savi).** Many varieties that are not always mutually intelligible, with tone that spelling conventions mark differently. Varieties are first-class tags, and a pack is per community, not per "Mixtec". Many speakers live in California farmworker communities as well as Oaxaca.
- **Rarámuri (Tarahumara).** Several dialect areas across the Sierra Tarahumara, with little connectivity. Everything has to work offline on the community server, including the in-browser model and speech recognition copied onto it. Glosses in Spanish.
- **Ngäbere and Buglere.** Two distinct languages spoken in the Ngäbe-Buglé comarca in Panama and beyond. Two packs, possibly one server with separate access levels. Glosses in Spanish.

## Not built yet

- **The app's own interface is in English.** Spanish is needed for most of the communities above, and an interface in the language itself where the community wants one.
- **Import of archive recordings in bulk.** Today an archive item is entered as a scene, a line at a time.
- **Audio-first screens for elders**, with large controls and almost no reading.

## How this differs from Mukurtu

[Mukurtu](https://mukurtu.org) is a free, open-source platform for Indigenous communities to manage and share their digital heritage under their own cultural protocols. It is an archive: it holds collections, describes them and controls who sees them. Many tribes already use it.

Enseña does something else. It is for learning and recording, in sessions with speakers, on the community's own hardware with no internet, and it can train a speech model on what is recorded (Aprende) without anything leaving the community. Its access rules exist so that sharing between phones follows the same protocols an archive would.

So they should work together, not compete. A community that uses Mukurtu would keep its archive there; Enseña would draw archive items into lessons, with their citation and permission, and could send confirmed recordings back to the archive. Both can name protocols with [Local Contexts](https://localcontexts.org) labels. Confirmed scenes already export for Mukurtu, and an export from Mukurtu can be imported into a pack (`local/import-mukurtu.mjs`, see [PACK-ARCHIVE.md](PACK-ARCHIVE.md)), though only on invented sheets so far. Sending recordings back to an archive, and testing against a real Mukurtu site, wait for a community that uses one.
