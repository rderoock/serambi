// Model providers. The engine only needs one thing: complete({ system, messages, maxTokens }) -> text.
// "anthropic" is for now. "openai" covers any OpenAI-compatible server (llama.cpp, Ollama, LM Studio, vLLM),
// which is the path to running on a Común machine with a community-held model.

import { DEFAULT_BROWSER_MODEL } from "./browser-model.js";

export const PROVIDERS = {
  browser: {
    label: "On this device",
    defaults: { baseUrl: "", model: DEFAULT_BROWSER_MODEL },
    needsKey: false,
    // Ready only once the learner has chosen to download the model; never downloads on its own.
    ready: (settings) => settings.browserReady === settings.model,
    async complete({ model }, req) {
      const { completeInBrowser } = await import("./browser-model.js");
      return completeInBrowser(model || DEFAULT_BROWSER_MODEL, req, req.onProgress);
    },
  },

  anthropic: {
    label: "Anthropic (Claude API)",
    defaults: { baseUrl: "https://api.anthropic.com", model: "claude-sonnet-5-5" },
    needsKey: true,
    async complete({ baseUrl, apiKey, model }, { system, messages, maxTokens }) {
      const res = await fetch(`${baseUrl.replace(/\/$/, "")}/v1/messages`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({ model, max_tokens: maxTokens, system, messages }),
      });
      if (!res.ok) throw new Error(`API ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const data = await res.json();
      return (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
    },
  },

  openai: {
    label: "Community or local server",
    defaults: { baseUrl: "http://localhost:11434/v1", model: "" },
    needsKey: false,
    async complete({ baseUrl, apiKey, model }, { system, messages, maxTokens, json = true }) {
      const headers = { "content-type": "application/json" };
      if (apiKey) headers.authorization = `Bearer ${apiKey}`;
      const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model, max_tokens: maxTokens,
          messages: [{ role: "system", content: system }, ...messages],
          ...(json ? { response_format: { type: "json_object" } } : {}),
        }),
      });
      if (!res.ok) throw new Error(`Server ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const data = await res.json();
      return data.choices?.[0]?.message?.content || "";
    },
  },
};

export function complete(settings, req) {
  const p = PROVIDERS[settings.provider] || PROVIDERS.anthropic;
  return p.complete(settings, req);
}

// Pulls the first JSON object out of a model reply, tolerating fences or stray prose.
export function extractJSON(text) {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The model didn't return JSON.");
  return JSON.parse(text.slice(start, end + 1));
}
