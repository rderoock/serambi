// Registry of language packs. One entry per pack: a base language and a variety layer.
// A pack is chosen with ?pack=<id> (remembered on the device) or in Settings.
// Ids starting with "_" are not listed in Settings (the template); open them with ?pack=_template.
import { compose } from "./compose.js";

export const PACKS = {
  "ms-sg": { label: "Singapore Malay", load: async () => compose((await import("./ms/base.js")).default, (await import("./ms/sg/index.js")).default) },
  "_template": { label: "Template", load: async () => compose((await import("./_template/base.js")).default, (await import("./_template/variety/index.js")).default) },
};
export const DEFAULT_PACK = "ms-sg";
export const listPacks = () => Object.entries(PACKS).filter(([id]) => !id.startsWith("_")).map(([id, p]) => ({ id, label: p.label }));

export async function loadPack() {
  let id = DEFAULT_PACK;
  try {
    const q = new URLSearchParams(location.search).get("pack");
    if (q && PACKS[q]) { localStorage.setItem("serambi.pack", q); id = q; }
    else { const saved = localStorage.getItem("serambi.pack"); if (saved && PACKS[saved]) id = saved; }
  } catch {}
  return PACKS[id].load();
}
