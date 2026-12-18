// Registry of language packs. One entry per pack: a base language and a variety layer.
// A pack is chosen with ?pack=<id> (remembered on the device) or in Settings.
// Ids starting with "_" are not listed in Settings (the template); open them with ?pack=_template.
import { compose } from "./compose.js";
import { loadDataPack } from "./pack-data.js";

export const PACKS = {
  "ms-sg": { label: "Singapore Malay", load: async () => compose((await import("./ms/base.js")).default, (await import("./ms/sg/index.js")).default) },
  "_template": { label: "Template", load: async () => compose((await import("./_template/base.js")).default, (await import("./_template/variety/index.js")).default) },
};
export const DEFAULT_PACK = "ms-sg";
export const listPacks = () => Object.entries(PACKS).filter(([id]) => !id.startsWith("_")).map(([id, p]) => ({ id, label: p.label }));

// A pack can also be a folder of plain data (docs/PACK-FORMAT.md): ?pack=packs/ms-sg/ or a full address.
// Anything with a slash is read as a folder; anything else is one of the packs above.
const isFolder = (s) => !!s && s.includes("/") && !PACKS[s];
export let packError = "";

export async function loadPack() {
  let id = DEFAULT_PACK, ref = "";
  try {
    const q = new URLSearchParams(location.search).get("pack");
    if (q && PACKS[q]) { localStorage.setItem("serambi.pack", q); id = q; }
    else if (isFolder(q)) { localStorage.setItem("serambi.pack", q); ref = q; }
    else { const saved = localStorage.getItem("serambi.pack"); if (saved && PACKS[saved]) id = saved; else if (isFolder(saved)) ref = saved; }
  } catch {}
  if (ref) {
    try { return await loadDataPack(ref); }
    catch (e) { packError = `Couldn't open the language pack at ${ref}. ${e.message}`; console.error(e); try { localStorage.removeItem("serambi.pack"); } catch {} }
  }
  return PACKS[id].load();
}
