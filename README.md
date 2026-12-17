# Serambi

A phone web app for learning a spoken language by watching everyday conversations and then joining them. The first language pack is Singapore Malay.

*Serambi* is the veranda of a Malay house, where visitors are received and conversation happens. You learn on the serambi the way newcomers always have: you listen first, then you take part.

> **Planned: Enseña Común.** Serambi is the prototype for a learning tool in [Común](https://github.com/rderoock/comun), working directly with [Aprende](https://github.com/rderoock/aprende). In that version the scenes come from the community, not from a model. Speakers write and record them, and those recordings are also documentation for Aprende. Each community writes its own variety layer over a shared language base, and the app runs offline on community-held models. Singapore Malay is the pilot for the variety-layer design.
>
> The core idea: youth set up sessions in which the model talks with elders in their language and the elders correct it. The elders teach the model, the youth learn by running the sessions, and every correction becomes community-owned training data and documentation. See [docs/ENSENA.md](docs/ENSENA.md) for the design and the technical work it needs. A first version runs now as **Teach** mode, piloted with Singapore Malay speakers: see [docs/PILOT.md](docs/PILOT.md). Where it stands: Teach mode works on a phone with a hosted model or a local server. Local hosting, sync and training in Aprende are not built, so the community-held version does not exist yet. [docs/ENSENA.md](docs/ENSENA.md) lists what is built and what is not.

## Purpose

Serambi does three jobs, in this order of importance.

1. **A learning tool for one person.** It teaches Singapore Malay by what the language is made of (roots, affixes, borrowing, register) and by joining conversations, with no flashcards or drills.
2. **A test of the dialect-layer design.** Singapore Malay is a pilot for writing a community's own variety over a shared language base. If the layer works here, with a model that already knows the language, the same structure can hold a language it does not.
3. **The seed of Enseña Común.** The Teach mode is the correction loop that a community-held version would run with elders. It is built to be tried now and to move onto community machines later.

## How it works

Each day the app writes a short conversation scene set somewhere in Singapore. You listen and read as a bystander. Tap any word to see its root and affixes, how it's built, where it comes from (Austronesian, Sanskrit, Arabic, Tamil, Portuguese, Hokkien, English…), and what choosing it signals socially. Every word you tap goes into a Root Atlas that builds itself. **Ask** is a chat for follow-up questions, optionally anchored to the scene or word you're looking at; Every Malay word in its answers is tappable for the same word sheet, and it suggests follow-up questions. Voices: Settings lists every voice the device exposes and defaults to the best Malay or Indonesian one, re-checked each time it speaks.

Then you join the scene: you take one of the parts in a new version of the same situation with a small twist, and the model plays everyone else. You're never corrected. When your line is off, the other characters answer as people would, and the app shows how a speaker would naturally have said it. Roots you use well are logged, and roots you've met but not yet used come back in later scenes.

No flashcards, no drills, no streaks.

## Setup

1. Host it: Settings › Pages in this repo, deploy from the `main` branch, root folder.
2. Open the Pages URL on your phone and add it to the home screen (Safari: Share › Add to Home Screen).
3. In the app's Settings, choose a model provider. For the Claude API, paste a key from console.anthropic.com. A scene costs a few cents.
4. For audio, make sure the phone has a Malay voice. iPhone: Settings › Accessibility › Spoken Content › Voices › Malay. On Android, the browser must expose it: Chrome does, and Brave may not. Settings lists what the browser sees.

To run with no outside service, on one machine with a local model, see [docs/LOCAL.md](docs/LOCAL.md). `local/serve.py` serves the app and forwards model calls on the same origin, and `local/check-model.mjs` tests how well a given model follows the app's prompts.

## Architecture

The app is built so that both the language and the model can be swapped, with community-held, offline use as the long-term target.

- **Base language + dialect layer** (`lang/<base>/` and `lang/<base>/<variety>/`, joined by `lang/compose.js`). The base holds what is true of the language across communities: morphology, origin layers, root conventions, a default voice. The variety layer holds how one community actually speaks: style guide, situations and places, a sample scene, and what it contrasts with. Every analysed word gets an optional "In Singapore" note when its form or use is particular to the variety, and the model is told not to invent differences. Singapore Malay over a Malay base is the pilot for this pattern. For languages with many local varieties, each community would write its own layer over a shared base. The engine has no Malay in it. A pack with no TTS voice sets `voice.locales: []` and the app hides audio.
- **Providers** (`engine/providers.js`). The engine needs one function: `complete({ system, messages, maxTokens }) -> text`. There are two providers: the Claude API, and any OpenAI-compatible server (llama.cpp, Ollama, LM Studio, vLLM). The second is the path to running against a local or community-trained model with no outside service.
- **Prompts** (`engine/prompts.js`). Language-neutral scene and role-play prompts that ask for plain JSON, with no provider-specific features.
- **Data.** Everything is stored on the device, namespaced by language pack. Export and Import in Settings move scenes and the Root Atlas between devices as one JSON file.

### Adding a language

For a new variety of Malay, copy `lang/ms/sg/` and rewrite the style guide, contrast, ladder and sample. For a new language, add a base (`lang/<id>/base.js`) and at least one variety. Point the imports at the top of `app.js` to them. For languages that commercial models handle poorly, the scene prompt and word schema are the contract a community model would need to meet.

## Known limits

- Scenes are generated, so they're cleaner than real speech and can slip into Malaysian forms.
- Text-to-speech voices are standard Malaysian Malay, not Singaporean.
- Origins come from the model and carry a confidence rating. Treat low and medium as leads, not facts.
- A local model server reached from the hosted page must allow cross-origin requests from the app's URL (for Ollama, set `OLLAMA_ORIGINS`), and an HTTPS page cannot call a plain `http://` address on the network. Serving the app from the same machine with `local/serve.py` avoids both.
- Ask answers and word lookups come from the model. Etymology is the weakest part and carries a confidence label.
- Not yet tested: a real local model, phones on a local network, and sessions with other speakers.

## Plan

Done: scenes, join-a-scene, Root Atlas, Ask, per-variety layers, Teach mode with recording and export, a relay for remote pilots, and local serving with a model checker.

Next, in this order:

1. Run the pilot with Singapore Malay speakers, in person and remote ([docs/PILOT.md](docs/PILOT.md)), and use what it shows to fix the session design and the record format.
2. Run the app against a local model on a laptop and compare it with the Claude API using `local/check-model.mjs`. This shows how far a small model gets before a community adds anything.
3. Make adding a language a one-file job: a pack template and a short how-to, so a partner can fill in a variety layer without reading the code.
4. Let speakers author scenes and recordings, so that for a language models barely know, the scenes come from the community and the model is not the authority.
5. Ground etymologies in a source the community trusts (Wiktionary for Malay; a community dictionary or Aprende's documentation elsewhere) instead of the model's memory.
6. Local HTTPS for phones, sync to a community machine, and the training step in Aprende. These depend on Sala's networking and on decisions that belong to the communities involved.

Smaller items: a daily notification, and a pack switcher once there is a second pack.
