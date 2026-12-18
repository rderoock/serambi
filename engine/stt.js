// Speech recognition, following the same choice as everything else: on this device, a community server, or off.
// Claude has no speech recognition, so with Claude the app uses the on-device model if it has been downloaded.
//
// On this device: Whisper through Transformers.js, on WebGPU where the browser has it, otherwise on the processor.
// It downloads once and keeps working offline. Only languages Whisper knows (pack.asr.whisper) can use it; a
// community's own model trained with Aprende would come through the server route.
// Server: an OpenAI-shaped transcription endpoint, such as whisper.cpp's server behind local/serve.py (/stt/v1).

export const STT_MODELS = [
  { id: "onnx-community/whisper-base", label: "Whisper base", size: "about 150 MB", note: "Quick. Fine for short lines in common languages." },
  { id: "onnx-community/whisper-small", label: "Whisper small", size: "about 500 MB", note: "Slower and more accurate. Better for Malay." },
];
export const DEFAULT_STT_MODEL = STT_MODELS[1].id;

// Which route to use now. Returns { kind: "device" | "server" | null, why }.
export function sttRoute(st, pack) {
  const mode = st.stt || "auto";
  const deviceOk = !!pack.asr?.whisper, deviceReady = deviceOk && st.sttReady && st.sttReady === (st.sttModel || DEFAULT_STT_MODEL);
  if (mode === "off") return { kind: null, why: "Speech checking is off." };
  if (mode === "server") return st.sttUrl ? { kind: "server" } : { kind: null, why: "Add a transcription server URL in Settings." };
  if (mode === "device") return deviceReady ? { kind: "device" } : { kind: null, why: deviceOk ? "Download the speech model in Settings." : `There is no on-device speech model for ${pack.name}.` };
  if (st.provider === "openai" && st.sttUrl) return { kind: "server" };
  if (deviceReady) return { kind: "device" };
  return { kind: null, why: deviceOk ? "To check your speech, download a speech model in Settings." : "Speech checking needs a community server for this language." };
}

let tf = null, asr = null, asrModel = null, loadingAsr = null;
// Transformers.js is loaded only when on-device speech is used: from a community server that holds a copy
// (local/fetch-models.mjs --speech), otherwise from jsDelivr, pinned to one version.
export const TF_VERSION = "4.3.2";
const TF_CDN = `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${TF_VERSION}/dist/transformers.min.js`;
const getTf = async () => {
  if (tf) return tf;
  let local = false;
  try { local = (await fetch(new URL("../models/hf/manifest.json", import.meta.url), { cache: "no-store" })).ok; } catch {}
  tf = await import(local ? new URL("../models/tf/transformers.min.js", import.meta.url).href : TF_CDN);
  if (local) {
    tf.env.remoteHost = new URL("../models/hf/", import.meta.url).href;
    tf.env.backends.onnx.wasm.wasmPaths = new URL("../models/ort/", import.meta.url).href;
  }
  return tf;
};
export async function sttSource() {
  try { return (await fetch(new URL("../models/hf/manifest.json", import.meta.url), { cache: "no-store" })).ok ? "community" : "internet"; } catch { return "internet"; }
}

export async function loadDeviceAsr(model, onProgress = () => {}) {
  if (asr && asrModel === model) return asr;
  if (loadingAsr?.model === model) return loadingAsr.promise;
  const promise = (async () => {
    const { pipeline } = await getTf();
    const gpu = "gpu" in navigator && !!(await navigator.gpu.requestAdapter().catch(() => null));
    const p = await pipeline("automatic-speech-recognition", model, {
      device: gpu ? "webgpu" : "wasm",
      dtype: gpu ? { encoder_model: "fp32", decoder_model_merged: "q4" } : "q8",
      progress_callback: (r) => { if (r.status === "progress") onProgress({ progress: (r.progress || 0) / 100, text: `${r.file} ${Math.round(r.progress || 0)}%` }); },
    });
    asr = p; asrModel = model; return p;
  })();
  loadingAsr = { model, promise };
  try { return await promise; } finally { loadingAsr = null; }
}

// Browser recordings are WebM or MP4; Whisper wants 16 kHz mono samples.
async function toSamples(blob) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx({ sampleRate: 16000 });
  try { return (await ctx.decodeAudioData(await blob.arrayBuffer())).getChannelData(0); } finally { ctx.close?.(); }
}

export async function transcribe(blob, st, pack, onProgress) {
  const route = sttRoute(st, pack);
  if (route.kind === "device") {
    const p = await loadDeviceAsr(st.sttModel || DEFAULT_STT_MODEL, onProgress);
    const out = await p(await toSamples(blob), { language: pack.asr.whisper, task: "transcribe" });
    return (out.text || "").trim();
  }
  if (route.kind === "server") {
    const form = new FormData();
    form.append("file", blob, `speech.${(blob.type.split("/")[1] || "webm").split(";")[0]}`);
    form.append("model", st.sttServerModel || "whisper-1");
    if (pack.asr?.code) form.append("language", pack.asr.code);
    form.append("response_format", "json");
    const res = await fetch(st.sttUrl, { method: "POST", body: form, headers: st.apiKey && st.provider === "openai" ? { authorization: `Bearer ${st.apiKey}` } : {} });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
    const j = await res.json().catch(() => ({}));
    return (j.text || "").trim();
  }
  throw new Error(route.why);
}

// Word-by-word comparison of what was heard with the line. Returns { words: [{ w, hit }], hits, total }.
export function compareSpeech(target, heard, norm) {
  const t = target.split(/\s+/).filter(Boolean), tn = t.map(norm), h = heard.split(/\s+/).map(norm).filter(Boolean);
  const L = Array.from({ length: tn.length + 1 }, () => new Array(h.length + 1).fill(0));
  for (let i = tn.length - 1; i >= 0; i--) for (let j = h.length - 1; j >= 0; j--)
    L[i][j] = tn[i] && tn[i] === h[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hit = new Array(t.length).fill(false);
  for (let i = 0, j = 0; i < tn.length && j < h.length;) {
    if (tn[i] && tn[i] === h[j]) { hit[i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  const counted = tn.filter(Boolean).length;
  return { words: t.map((w, i) => ({ w, hit: hit[i] })), hits: hit.filter(Boolean).length, total: counted };
}
