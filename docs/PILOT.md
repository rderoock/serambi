# Pilot: Singapore Malay speakers correct the model

Purpose: test the Enseña correction loop (see [ENSENA.md](ENSENA.md)) with a language commercial models already handle reasonably, before asking any community to sit through an unfinished tool. This is design testing, not research: recordings and corrections are used to improve the tool. Don't collect names, and tell participants that plainly.

## In person, on your phone

1. Open the app, go to **Teach**, tap **Add speaker**. Use a pseudonym (SG-01, SG-02…), set the variety, and tick only what they agree to.
2. **New session**: pick the speaker, a situation, and a mode. Start with **Attempt with gloss**.
3. Each turn: read the model's line aloud (or tap Hear it). The speaker says whether it's natural.
   - **Natural**: optionally record them saying it, and their reply in character.
   - **Correct it**: type their version, the reason if they give one, and record them saying it.
   - **Wrong**: same, when the line is unusable rather than fixable.
4. **End session** shows a summary. **Export this session** saves a file with text and audio.

Aim for 10 to 15 turns per session. Short sessions with reasons and recordings are worth more than long ones without.

## Remote, on their own devices

Participants can't use your API key directly, so they go through a small relay (`relay/worker.js`, a Cloudflare Worker) that holds the key and accepts a pilot code per person.

### Deploy the relay once (about 10 minutes)

1. Make a free Cloudflare account.
2. On your laptop: `npm install -g wrangler`, then `wrangler login`.
3. In this repo: `cd relay`
4. `wrangler secret put ANTHROPIC_API_KEY` and paste your key.
5. `wrangler secret put PILOT_CODES` and paste comma-separated codes, one per participant, e.g. `sg01-k7q2,sg02-m4x9`. Make them hard to guess.
6. `wrangler deploy`. It prints the relay URL, e.g. `https://serambi-relay.<you>.workers.dev`.
7. In the Anthropic console, set a monthly spend limit on the key.

The relay only accepts requests from the app's address, only allows the models listed in `wrangler.toml`, and caps response length.

### Invite a participant

Send each person their own link:

```
https://rderoock.github.io/serambi/?relay=https://serambi-relay.<you>.workers.dev&code=sg01-k7q2
```

Opening it configures the app and lands on Teach. They add themselves as a speaker, run sessions as both speaker and facilitator, then tap **Export everything** and send you the file.

To cut someone off, remove their code and run `wrangler secret put PILOT_CODES` again.

## What to look for

- **Does it learn within a session?** The summary compares acceptance in the first and second halves once there are at least 6 scored turns. The key check: does it repeat a form that was already corrected?
- **Does it carry over between sessions?** New sessions pull in relevant earlier corrections for the same variety. Run the same situation twice with one speaker and compare.
- **Is the flow bearable?** Note where you or the speaker had to wait, retype, or explain the interface. That friction is what elders would face.
- **Do speakers disagree?** Two speakers correcting the same situation differently is exactly what variety layers are for. Note it.
- **Which mode works?** Ask, Attempt with gloss, Attempt. The cold-start plan for Indigenous languages depends on this.

## Data

Everything stays on the device until exported. The full export has speakers (pseudonym, variety, consent), sessions, correction records, and audio as base64. **Export records (JSONL)** gives text-only records ready for fine-tuning scripts. Deleting a speaker removes all of their recordings and corrections from the device.
