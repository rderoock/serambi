// IndexedDB storage for teach sessions: sessions, correction records, and audio blobs.
// localStorage is too small for audio, so everything from teach mode lives here.

const DB_NAME = "serambi-teach";
const VERSION = 2;
let dbp;

function db() {
  dbp ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result, has = (n) => d.objectStoreNames.contains(n);
      if (!has("sessions")) d.createObjectStore("sessions", { keyPath: "id" });
      if (!has("records")) {
        const r = d.createObjectStore("records", { keyPath: "id" });
        r.createIndex("session_id", "session_id");
        r.createIndex("speaker_id", "speaker_id");
      }
      if (!has("audio")) d.createObjectStore("audio", { keyPath: "id" });
      if (!has("speakers")) d.createObjectStore("speakers", { keyPath: "id" });
      if (!has("scenes")) d.createObjectStore("scenes", { keyPath: "id" }); // scenes recorded with speakers
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

async function tx(store, mode, fn) {
  const d = await db();
  const t = d.transaction(store, mode);
  const out = fn(t.objectStore(store));
  await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  return out instanceof IDBRequest ? out.result : out;
}

export const put = (store, value) => tx(store, "readwrite", (s) => s.put(value));
export const get = async (store, key) => wrap((await db()).transaction(store).objectStore(store).get(key));
export const all = async (store) => wrap((await db()).transaction(store).objectStore(store).getAll());
export const byIndex = async (store, index, value) => wrap((await db()).transaction(store).objectStore(store).index(index).getAll(value));
export const del = (store, key) => tx(store, "readwrite", (s) => s.delete(key));

// Removes a speaker and everything recorded from them. Revocation must be total.
export async function deleteSpeaker(speakerId) {
  const recs = await byIndex("records", "speaker_id", speakerId);
  for (const r of recs) {
    if (r.correction_audio) await del("audio", r.correction_audio);
    await del("records", r.id);
  }
  const sessions = (await all("sessions")).filter((s) => s.speaker_id === speakerId);
  for (const s of sessions) await del("sessions", s.id);
  const scenes = (await all("scenes")).filter((s) => s.told_by === speakerId);
  for (const s of scenes) await deleteScene(s);
  await del("speakers", speakerId);
  return { records: recs.length, sessions: sessions.length, scenes: scenes.length };
}

export const blobToB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(blob); });

// A recorded scene and every recording in it.
export async function deleteScene(scene) {
  for (const id of sceneAudioIds(scene)) await del("audio", id);
  await del("scenes", scene.id);
}
export const sceneAudioIds = (scene) => [
  ...(scene.turns || []).map((t) => t.audio),
  ...Object.values(scene.words || {}).map((w) => w.note_audio),
].filter(Boolean);
export const b64ToBlob = (b64, type) => new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type });
