// Serambi pilot relay: lets remote participants use the app without ever seeing the real API key.
// Participants get a pilot code; the relay checks it, caps the request, and forwards to Anthropic.
//
// Secrets / vars (set with wrangler, see docs/PILOT.md):
//   ANTHROPIC_API_KEY  secret, the real key
//   PILOT_CODES        secret, comma-separated codes, one per participant (revoke by removing)
//   ALLOWED_ORIGIN     var, default https://rderoock.github.io
//   ALLOWED_MODELS     var, comma-separated, default claude-sonnet-5-5
//   MAX_TOKENS         var, default 12000

const UPSTREAM = "https://api.anthropic.com/v1/messages";

function cors(env, extra = {}) {
  return {
    "access-control-allow-origin": env.ALLOWED_ORIGIN || "https://rderoock.github.io",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access",
    "access-control-max-age": "86400",
    vary: "origin",
    ...extra,
  };
}
const json = (env, status, obj) => new Response(JSON.stringify(obj), { status, headers: cors(env, { "content-type": "application/json" }) });

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(env) });
    const url = new URL(request.url);
    if (request.method !== "POST" || url.pathname !== "/v1/messages") return json(env, 404, { error: { message: "Not found" } });

    const codes = String(env.PILOT_CODES || "").split(",").map((c) => c.trim()).filter(Boolean);
    const code = request.headers.get("x-api-key") || "";
    if (!codes.includes(code)) return json(env, 401, { error: { message: "Unknown pilot code" } });

    let body;
    try { body = await request.json(); } catch { return json(env, 400, { error: { message: "Bad JSON" } }); }

    const models = String(env.ALLOWED_MODELS || "claude-sonnet-5-5").split(",").map((m) => m.trim());
    if (!models.includes(body.model)) return json(env, 400, { error: { message: `Model not allowed. Use one of: ${models.join(", ")}` } });
    const cap = Number(env.MAX_TOKENS || 12000);
    body.max_tokens = Math.min(Number(body.max_tokens) || cap, cap);
    delete body.stream; // keep responses simple and bounded

    const upstream = await fetch(UPSTREAM, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": request.headers.get("anthropic-version") || "2023-06-01",
      },
      body: JSON.stringify(body),
    });
    return new Response(upstream.body, { status: upstream.status, headers: cors(env, { "content-type": upstream.headers.get("content-type") || "application/json" }) });
  },
};
