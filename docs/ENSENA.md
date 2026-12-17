# Enseña Común: elders teach the model

Status: early prototype. Teach mode in Serambi records scenes with speakers and runs the correction loop on a phone, with a hosted model or a local server. The community-held version described here, with local hosting, sync and training in Aprende, is not built. "Where this stands" below says what is and is not.

## The idea

Youth set up sessions in which the model talks with elders in the community's language, and the elders correct it. The model is the learner. The elders are the authority. The youth run the session: they choose the situation, read the model's lines aloud, record the elders' corrections, and keep the conversation moving.

Every session leaves three things behind:

1. **Corrections.** The model's attempt, the elder's version, and sometimes a reason ("you don't say that to an older woman"). This is close to the most efficient training signal there is, because it shows what was wrong as well as what is right.
2. **Recordings.** The elders' speech, tagged by speaker and variety. This is documentation for Aprende and audio for Enseña's scenes.
3. **Learning.** The youth hear the wrong version, the right version and the reason, and they do real work for their community instead of drills.

Elders will disagree with each other. That is information, not noise: tagged by speaker and community, the disagreements build the variety layers.

## Why it has to be community-held

Elders correcting a machine is communicative labour that trains a model. It is defensible only if the community owns the model and the data, elders are compensated or honoured on the community's terms, and nothing leaves without consent. Without that, this tool is the enclosure of a community's speech under a friendlier interface. The charter is the configuration: what may be recorded, who may train on it, and what may leave are settings the community writes, not defaults the software assumes.

## Session flow

1. **Set up.** The youth facilitator picks a community variety and a situation (greeting a visitor, buying at the market, asking about planting) and selects which elder is speaking.
2. **Attempt.** The model produces a line. The facilitator reads it aloud.
3. **Respond.** The elder accepts it, corrects it, or rejects it. The facilitator records the elder's audio and types the correction, with the reason if one is given.
4. **Adapt.** The model folds the correction into the rest of the session immediately, so elders see it improve.
5. **Close.** The session is saved locally and synced to the community machine. A short replayable scene can be cut from it for Enseña.

### Cold start

For languages that commercial models barely know, early attempts will be wrong in ways that can come across as mangling the language. Sessions therefore move through three modes as corrections accumulate:

- **Ask.** The model speaks the contact language (Spanish, English) and asks how something is said. Pure elicitation.
- **Attempt with gloss.** The model tries a short phrase and shows what it meant in the contact language, so elders can see the intent behind the error.
- **Attempt.** The model speaks the language and the elders correct it.

The community decides when a variety moves from one mode to the next.

## Where this stands

Built, in Teach mode:
- Recording scenes with a speaker, no model involved: line by line with audio, notes on words in the speaker's own voice, a read-back the speaker confirms, credits for who told it and who wrote it down, and export into a language pack (`local/add-scene.mjs`).
- Audio recorded in the browser (MediaRecorder) and kept in IndexedDB, one file per correction.
- The session interface: accept, correct or reject, a record button, the reason, a speaker selector, and the three modes (Ask, Attempt with gloss, Attempt).
- The correction record, exported as JSONL with the fields listed in section 4.
- A first form of consent and deletion: each speaker has a pseudonymous id and four scoped consent boxes (improve this tool, document, train a model, share), and "Delete speaker and their data" removes their recordings, corrections, sessions and scenes from the device.
- A first form of in-session adaptation: before each attempt the app finds earlier corrections in the same variety that share words with the situation (plain keyword matching) and gives them to the model.
- Model providers: the Claude API, a small relay so pilot participants do not hold a key, or any OpenAI-compatible server such as llama.cpp.
- A language-pack template ([PACKS.md](PACKS.md)) whose charter turns the model off, takes scenes and recordings from speakers, and a script that checks a pack before use. Tested with a stand-in pack, not yet with a community.
- Local serving on one machine (`local/serve.py`, [LOCAL.md](LOCAL.md)): the app and the model server behind one address, with a script (`local/check-model.mjs`) that tests how well a model follows the app's prompts. Tested against a stand-in server, not yet a real local model.

Not built:
- Local hosting with HTTPS for phones on a community network (section 1). One machine can serve itself over `localhost` today. Phones need a certificate they trust, which is written up in LOCAL.md but untested.
- Consent recorded as audio in the speaker's language, marking revoked material for removal from training sets already exported, Local Contexts labels, and a key that maps pseudonyms to names and stays on the community machine (section 5).
- The running lexicon and embedding-based retrieval (section 6).
- Sync to a community machine (section 7).
- Turning corrections into training data and training in Aprende (section 8). Aprende trains translation add-ons from sentence pairs today; it does not yet read these records.
- Speech recognition and text-to-speech for any of these languages (section 9).

So the model that answers in a session is not yet community-held, and nothing leaves a phone except the model call. Until local hosting and a local model are in place, use the app only with languages commercial models already handle, and do not send recordings of a community's language to a hosted model.

## Technical work

### 1. Local hosting with HTTPS
Phones can only use the microphone from a secure context (HTTPS or localhost). Served from a community machine over a local network, plain `http://192.168.x.x` will not get mic access. Options: a local certificate authority (e.g. mkcert) installed once on each device, a `.local` hostname with a certificate the devices trust, or a thin native wrapper. This decision belongs with Sala's networking setup (travel router, bootable USB).

### 2. Audio capture and storage
- Recording with MediaRecorder (works in current mobile Safari and Chrome).
- Storage in IndexedDB rather than localStorage, which is far too small for audio.
- One audio file per correction, linked by id.

### 3. Session interface
A facilitator view built for two people at one phone: large text for the model's line, one-tap accept/correct/reject, record button, correction and reason fields, a speaker selector, and a visible mode (Ask, Attempt with gloss, Attempt). The orthography in use is recorded on each entry.

### 4. Correction record
One record per turn, exported as JSONL:

```
id, session_id, community, variety, speaker_id (pseudonymous), facilitator_id,
situation, mode, context (prior turns), model_attempt, model_gloss,
verdict (accepted | corrected | rejected), correction_text, correction_audio,
reason, orthography, consent_id, model_version, timestamp
```

This maps directly onto the two common fine-tuning formats: supervised pairs (context leading to the elder's version) and preference pairs (elder's version preferred over the model's attempt).

### 5. Consent and governance
- A consent record per speaker, scoped: learning use, documentation, training, sharing outside the community. Recorded in the speaker's language, as audio.
- Revocable. Revoking deletes that speaker's audio and corrections from local stores and marks them for removal from any later training set.
- Pseudonymous speaker ids on devices; the key that maps ids to names stays on the community machine.
- Optional Local Contexts TK and BC Labels on exported material.

### 6. In-session adaptation
Before each attempt, retrieve the most relevant earlier corrections (same situation, same words, same speaker) and put them in the model's context. Start with plain keyword matching; add a small local embedding model later. A running lexicon built from corrections doubles as the seed of a community dictionary for Aprende.

### 7. Sync to the community machine
Phones work offline and sync over the local network to a small endpoint on the Común machine when they're in range. No cloud. Conflicts are rare because records are append-only.

### 8. Training pipeline (in Aprende)
- Overnight LoRA fine-tunes on a machine with a GPU, using supervised pairs first and preference pairs once there are enough.
- A held-out set of corrections for evaluation, plus elder spot-checks before a new model version is used in sessions.
- Versioned models with rollback. Every correction records which model version produced the attempt.

### 9. Speech, later
There is no speech recognition or text-to-speech for these languages, which is why the facilitator reads and types. The recordings collected here are exactly what would eventually train both, if the community chooses that.

## Order of work

1. **Pilot the correction loop with Singapore Malay speakers.** Commercial models are decent at Malay, so this tests the session design, record format and in-session adaptation without the cold-start problem. Everything except the language carries over. *The tool is built (Teach mode, `docs/PILOT.md`, the relay). The pilot is the current step.*
2. Local hosting with HTTPS, so the whole loop runs on a community machine. Audio, IndexedDB, the session interface and JSONL export are done. *One-machine serving is built; phones on a network need the certificate step in LOCAL.md, which is untested. The local model comparison is next.*
3. Consent as audio, revocation that reaches exported data, and keys kept on the community machine. *First form done, rest not.*
4. A running lexicon and better retrieval of past corrections. *Keyword retrieval done.*
5. Sync to a Común machine, then the training pipeline in Aprende. *Not started.*
6. First Indigenous-language pilot with a partner community, starting in Ask mode. *Not before steps 2 and 3 are done and the community, and any review board involved, have approved it. This is the community's decision, not a stage this note schedules.*
