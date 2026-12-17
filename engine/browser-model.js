// A small open model that runs inside the browser tab, on the device's own GPU (WebGPU), through WebLLM.
// It downloads once, is kept in the browser's storage, and after that works with no connection.
// Nothing the learner types or records leaves the device. Loaded only when chosen in Settings.

export const BROWSER_MODELS = [
  { id: "Qwen3-4B-q4f16_1-MLC", label: "Qwen3 4B", size: "about 2.5 GB", note: "Better Malay and better structured answers. For laptops and recent phones." },
  { id: "Qwen3-1.7B-q4f16_1-MLC", label: "Qwen3 1.7B", size: "about 1 GB", note: "Faster and smaller. Expect more mistakes." },
];
export const DEFAULT_BROWSER_MODEL = BROWSER_MODELS[0].id;
const CONTEXT = 8192;          // scene prompt plus a full scene with word analyses needs more than the default 4096
const MAX_OUT = 4096;

let lib = null, engine = null, engineModel = null, loading = null, appConfig;
const getLib = async () => (lib ||= await import("../vendor/web-llm/index.js"));

// If the page is served by a community server that holds copies of the models (local/fetch-models.mjs),
// download from it instead of from Hugging Face and GitHub. Returns undefined when there are no copies.
async function getAppConfig() {
  if (appConfig !== undefined) return appConfig || undefined;
  appConfig = null;
  try {
    const res = await fetch(new URL("../models/manifest.json", import.meta.url), { cache: "no-store" });
    if (res.ok) {
      const manifest = await res.json(), { prebuiltAppConfig } = await getLib();
      const base = new URL("../models/", import.meta.url);
      const list = (manifest.models || []).map((m) => {
        const pre = prebuiltAppConfig.model_list.find((x) => x.model_id === m.model_id);
        return pre && { ...pre, model: new URL(`${m.model_id}/resolve/main/`, base).href, model_lib: new URL(m.lib, base).href };
      }).filter(Boolean);
      if (list.length) appConfig = { ...prebuiltAppConfig, model_list: list };
    }
  } catch {}
  return appConfig || undefined;
}
// Where the model files would come from, for the Settings text.
export async function modelSource(modelId) {
  const cfg = await getAppConfig();
  return cfg?.model_list.some((m) => m.model_id === modelId) ? "community" : "internet";
}

// Whether this browser can run it at all. WebGPU is in recent Chrome and Edge (desktop and Android) and Safari;
// Firefox has it on Windows but not yet on Linux.
export async function webgpuStatus() {
  if (!("gpu" in navigator)) return { ok: false, why: "This browser has no WebGPU. Try Chrome or Edge, or use a community server below." };
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return { ok: false, why: "WebGPU is present but found no usable graphics adapter. Choose \"Community or local server\" above instead." };
    return { ok: true, why: "" };
  } catch (e) { return { ok: false, why: `WebGPU failed: ${e.message}` }; }
}

export async function isDownloaded(modelId) {
  try { const { hasModelInCache } = await getLib(); return await hasModelInCache(modelId, await getAppConfig()); } catch { return false; }
}

// Loads (downloading first if needed) and keeps one model in memory. onProgress gets { progress: 0..1, text }.
export async function ensureEngine(modelId, onProgress = () => {}) {
  if (engine && engineModel === modelId) return engine;
  if (loading && loading.modelId === modelId) return loading.promise;
  const promise = (async () => {
    const { CreateWebWorkerMLCEngine } = await getLib();
    if (engine) { try { await engine.unload(); } catch {} engine = null; }
    const worker = new Worker(new URL("./llm-worker.js", import.meta.url), { type: "module" });
    const e = await CreateWebWorkerMLCEngine(worker, modelId, { initProgressCallback: onProgress, appConfig: await getAppConfig() }, { context_window_size: CONTEXT });
    engine = e; engineModel = modelId; return e;
  })();
  loading = { modelId, promise };
  try { return await promise; } finally { loading = null; }
}

export async function removeModel(modelId) {
  const { deleteModelAllInfoInCache } = await getLib();
  if (engineModel === modelId && engine) { try { await engine.unload(); } catch {} engine = null; engineModel = null; }
  await deleteModelAllInfoInCache(modelId, await getAppConfig());
}

export async function completeInBrowser(modelId, { system, messages, maxTokens, json = true }, onProgress) {
  const e = await ensureEngine(modelId, onProgress);
  const reply = await e.chat.completions.create({
    messages: [{ role: "system", content: system }, ...messages],
    max_tokens: Math.min(maxTokens || MAX_OUT, MAX_OUT),
    temperature: 0.7,
    ...(json ? { response_format: { type: "json_object" } } : {}),
    extra_body: { enable_thinking: false },
  });
  return reply.choices?.[0]?.message?.content || "";
}
