# Running Serambi on one machine with a local model

Purpose: take the outside service out of the loop. The app, the model and everything recorded stay on one computer. This is the first step toward a community-held version (see [ENSENA.md](ENSENA.md)), and it is also the quickest way to find out how a small local model copes with the scene and correction contracts before any community language is involved.

## What you need

- Python 3 and this repository.
- A model server with an OpenAI-compatible API on the same machine: Ollama, llama.cpp's server, LM Studio or vLLM.
- A model pulled into it. Model names change often, so look at what your server offers (`ollama list`, or the library on the server's site) and test more than one size.

## Steps

1. Start the model server and pull a model. For Ollama: `ollama pull <name>`. It listens on `127.0.0.1:11434`.
2. From the repository folder run `python3 local/serve.py`. For llama.cpp or another port: `python3 local/serve.py --upstream http://127.0.0.1:8081`.
3. Open `http://localhost:8080`. `localhost` counts as a secure context, so the microphone works in Teach mode.
4. Settings, then **Use the local model behind this page**. The app fills in the provider and the server address (`/llm/v1`) and lists the models the server has. Pick one and Save.

`serve.py` serves the app and forwards anything under `/llm/` to the model server. Page and model share one origin, so there is no CORS setup and no mixed-content blocking. If the model server is not running, the app shows the error instead of failing silently.

## Test the model before you trust it

```
node local/check-model.mjs --base http://localhost:11434/v1 --model <name> --runs 5
```

For each run it generates a scene with the real prompt and reports whether the reply parsed, how many turns it has, what share of the words used in the scene got an analysis, and how many origin layers are valid. It also times a single word lookup, the call the Ask chat makes. To compare with the Claude API: `--provider anthropic --key sk-ant-... --model claude-sonnet-5-5`.

The script measures structure, not language. Whether the Malay is natural, whether it slips into Malaysian or Indonesian forms, and whether an etymology is invented all need a speaker. The script prints a few lines at the end for that purpose. Small models tend to fail first on the JSON contract and on the analysis of every word, then on the origins, which is the field most likely to be invented. Treat any origin from a local model as a lead until a person has checked it.

## Phones and other devices on the same network (documented, not yet tested)

Start the server with `--lan` and a certificate:

```
python3 local/serve.py --lan --cert cert.pem --key key.pem
```

Phones cannot use the microphone over plain `http://192.168.x.x`, because that is not a secure context. A certificate the phones trust fixes it. One way is mkcert: `mkcert -install`, then `mkcert <the machine's address>` to make the two files, then install mkcert's root certificate (`mkcert -CAROOT` shows where it is) on each phone as a CA certificate. On GrapheneOS this is under Settings, Security, Encryption and credentials, Install a certificate. This belongs with Sala's networking setup (travel router, bootable USB), and the decision about it is the same one.

Caution: with `--lan`, anyone on that network can reach the model through `/llm/`, because the proxy adds no login. Use it only on a router you control.

## What stays where

- Scenes, the Root Atlas and the Ask history live in that browser's storage on that machine. Recordings and corrections from Teach mode live in its IndexedDB. Nothing is synced.
- The only network traffic is between the browser and `serve.py`, and between `serve.py` and the model server you named. Point `--upstream` at a remote address and that is no longer true.
- Clearing the browser's site data deletes all of it. Export from Settings and from Teach mode first if you want a copy.

## Not done

- Sync between devices and a community machine, and the training step in Aprende.
- A model any community has trained. The local model here is a general one, which is why recordings of a community's language should still not be used with it until the community has decided how they may be used.

## Serving the in-browser model from a community server

The default model in Settings, **On this device**, runs inside each phone's browser. Normally each phone downloads it from Hugging Face and GitHub. On a community server, copy the models once so phones download them over the room's Wi-Fi instead:

```
node local/fetch-models.mjs          # with internet, once; about 3.5 GB for both models
python3 local/serve.py --lan --cert cert.pem --key key.pem
```

The files land in `models/` (not committed). When the page comes from this server, Settings says the model downloads from the community server, and no phone contacts an outside host. Phones still need WebGPU (recent Chrome, Edge or Safari); for those without it, choose **Community or local server** and the `/llm/` proxy above.

## Speech recognition

In **Listen first**, the app can write down what the learner said and compare it with the line. Settings › Checking your speech chooses where that happens; **Automatic** follows the model choice.

- **On this device**: Whisper runs in the browser (Whisper base, about 150 MB, or small, about 500 MB), downloaded once on request. Only languages Whisper knows have this option. Claude cannot hear, so with Claude the app uses this one if it is downloaded.
- **Server**: any OpenAI-shaped transcription endpoint. On a community server, run whisper.cpp's server and forward to it:

```
whisper-server -m ggml-small.bin --port 8081 --inference-path /v1/audio/transcriptions
python3 local/serve.py --lan --cert cert.pem --key key.pem --whisper http://127.0.0.1:8081
```

Then set the server URL in the app to `/stt/v1/audio/transcriptions`. This is also the route for a community's own speech model trained with Aprende.

To let phones download the on-device speech models from the community server instead of Hugging Face and jsDelivr, add `--speech` when copying models: `node local/fetch-models.mjs --speech`.

## Sharing scenes on a community server

To let phones share confirmed scenes under the community's rules, give the server a data folder (on an encrypted disk) and a `people.json` written by the steward:

```
python3 local/serve.py --lan --cert cert.pem --key key.pem --data /srv/enseña --people /srv/people.json
```

`local/community.py` explains `people.json`: a code per person, their roles, which roles may hear each access level, and who may share or withdraw. In the app, each person joins under Teach › Community server with their code. Tests: `cd local && python3 -m pytest test_community.py -q`.
