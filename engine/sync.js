// Sharing with a community server (local/serve.py --data --people). Each person has a code from the steward.
// Push sends confirmed scenes recorded on this phone, and Teach sessions; pull brings back what this person
// may see under the community's access rules, and removes local copies of anything withdrawn.
// Nothing is shared until someone presses Sync, and only to the server this person joined.
import * as store from "./store.js";

const KEY = "serambi.community";
export const getJoin = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
export const setJoin = (j) => j ? localStorage.setItem(KEY, JSON.stringify(j)) : localStorage.removeItem(KEY);

async function call(j, path, opts = {}) {
  const res = await fetch(new URL(`sync/${path}`, j.url), { ...opts, headers: { authorization: `Bearer ${j.code}`, ...(opts.body ? { "content-type": "application/json" } : {}) } });
  const body = res.headers.get("content-type")?.includes("json") ? await res.json() : await res.blob();
  if (!res.ok) throw new Error(body.error || `${res.status}`);
  return body;
}

// Default server: the one this page came from, if it keeps shared scenes.
export const defaultUrl = () => new URL("./", location.href).href;

export async function join(url, code) {
  const j = { url: url.endsWith("/") ? url : url + "/", code: code.trim() };
  const me = await call(j, "whoami");
  setJoin({ ...j, name: me.name, roles: me.roles });
  return me;
}

const inSeason = (s, month = new Date().getMonth() + 1) => {
  if (!s?.from || !s?.to) return true;
  return s.from <= s.to ? month >= s.from && month <= s.to : month >= s.from || month <= s.to;
};
export function visibleHere(scene) {
  const j = getJoin();
  return j?.roles?.includes("steward") || inSeason(scene.season);
}

export async function sync(lang, creditOf) {
  const j = getJoin(); if (!j) throw new Error("Join a community server first.");
  // Push: confirmed scenes made on this phone, and Teach sessions (kept for stewards only).
  const items = [];
  for (const s of await store.all("scenes")) {
    if (s.lang !== lang || s.from_server || s.from_pack || !s.checked || !s.turns.length) continue;
    if (s.shared_at && s.shared_at >= s.updated) continue;
    const audio = {};
    for (const id of store.sceneAudioIds(s)) { const a = await store.get("audio", id); if (a) audio[id] = { mime: a.mime, b64: await store.blobToB64(a.blob) }; }
    items.push({ kind: "scene", lang, id: s.id, access: s.access || "community", season: s.season || null, updated: s.updated,
      data: { ...s, told_by_name: creditOf(s.told_by), checked_by_name: s.checked ? creditOf(s.checked.by) : "" }, audio });
  }
  const pushed = items.length ? (await call(j, "push", { method: "POST", body: JSON.stringify({ items }) })).saved : 0;
  const now = new Date().toISOString();
  for (const it of items) { const s = await store.get("scenes", it.id); if (s) await store.put("scenes", { ...s, shared_at: now }); }

  // Pull: what this person may see. Keep copies for offline use; drop copies of anything gone from the server.
  const { items: there } = await call(j, `pull?lang=${encodeURIComponent(lang)}`);
  const ids = new Set(there.map((x) => x.id));
  let pulled = 0, removed = 0;
  for (const it of there) {
    if (it.kind !== "scene" || it.mine) continue;
    const have = await store.get("scenes", it.id);
    if (have && have.updated >= it.updated) continue;
    for (const aid of it.audio_ids || []) {
      if (await store.get("audio", aid)) continue;
      const blob = await call(j, `audio/${encodeURIComponent(lang)}/${encodeURIComponent(aid)}`);
      await store.put("audio", { id: aid, scene_id: it.id, blob, mime: blob.type });
    }
    const d = it.data;
    await store.put("scenes", { ...d, told_by: `ext:${d.told_by_name || "a speaker"}`, checked: d.checked ? { ...d.checked, by: `ext:${d.checked_by_name || d.told_by_name || ""}` } : null, from_server: true, shared_by_name: it.shared_by_name, access: it.access, season: it.season });
    pulled++;
  }
  for (const s of await store.all("scenes")) {
    if (s.lang === lang && s.from_server && !ids.has(s.id)) { await store.deleteScene(s); removed++; }
  }
  return { pushed, pulled, removed };
}

export async function withdraw(lang, scene) {
  const j = getJoin(); if (!j) throw new Error("Join a community server first.");
  await call(j, `withdraw/${encodeURIComponent(lang)}/${encodeURIComponent(scene.id)}`, { method: "POST" });
  if (scene.from_server) await store.deleteScene(scene);
  else await store.put("scenes", { ...scene, shared_at: null });
}
