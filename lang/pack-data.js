// A language pack as plain data: the same pack the apps use, written as JSON and recordings in a folder
// (docs/PACK-FORMAT.md). Any tool can read it: Serambi, Aprende, a game, an archive importer.
import { compose } from "./compose.js";

export const FORMAT = "comun-language-pack";
export const VERSION = 1;

// The fields of a pack that describe the language and the community's rules (everything except its scenes).
const PROFILE = ["name", "shortName", "endonym", "contrastWith", "glossLanguage", "voice", "asr", "learner", "rootNotes", "styleGuide",
  "originLayers", "ladder", "askStarters", "vitality", "varieties", "orthographies", "sources", "access", "defaultAccess", "seasonal", "charter"];

export function packToData(P) {
  const out = { format: FORMAT, version: VERSION, id: P.id, base: P.base, variety: P.variety, baseName: P.baseName };
  for (const k of PROFILE) if (P[k] !== undefined && P[k] !== null) out[k] = P[k];
  return out;
}

export function validate(m) {
  if (!m || m.format !== FORMAT) throw new Error("That folder is not a language pack (pack.json is missing or has the wrong format).");
  if (m.version > VERSION) throw new Error(`This pack is version ${m.version}; this app reads version ${VERSION}. Update the app.`);
  for (const k of ["id", "name"]) if (!String(m[k] || "").trim()) throw new Error(`pack.json has no ${k}.`);
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(m.id)) throw new Error("The pack id may use lowercase letters, digits, - and _ only.");
}

// Pack data (+ scenes already read) -> the composed pack the app works with.
export function packFromData(m, { samples = [], scenes = [] } = {}) {
  validate(m);
  const named = m.base && m.variety;
  const P = compose({ id: named ? m.base : m.id, name: m.baseName || m.name }, { ...m, id: named ? m.variety : "pack", samples, sample: samples[0], scenes });
  P.id = m.id; P.base = named ? m.base : m.id; P.variety = named ? m.variety : "pack";
  return P;
}

// Read a pack folder over HTTP. Recording paths are turned into addresses inside that folder, and nothing outside it.
export async function loadDataPack(ref) {
  const base = new URL(/\/$/.test(ref) ? ref : `${ref}/`, location.href);
  const get = async (p) => { const r = await fetch(new URL(p, base)); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
  const inside = (p) => { if (!p) return p; const u = new URL(p, base); if (!u.href.startsWith(base.href)) throw new Error(`A recording points outside the pack: ${p}`); return u.href; };
  const scene = async (p) => {
    const s = await get(p);
    return { ...s, turns: (s.turns || []).map((t) => ({ ...t, audio: inside(t.audio) })),
      words: Object.fromEntries(Object.entries(s.words || {}).map(([k, w]) => [k, w.note_audio ? { ...w, note_audio: inside(w.note_audio) } : w])) };
  };
  const m = await get("pack.json");
  validate(m);
  const samples = await Promise.all((m.samples || []).map(scene)), scenes = await Promise.all((m.scenes || []).map(scene));
  const P = packFromData(m, { samples, scenes });
  P.fromData = base.href;
  return P;
}
