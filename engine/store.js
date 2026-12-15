// IndexedDB storage for teach sessions: sessions, correction records, and audio blobs.
// localStorage is too small for audio, so everything from teach mode lives here.

const DB_NAME = "serambi-teach";
const VERSION = 1;
let dbp;

function db() {
  dbp ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      d.createObjectStore("sessions", { keyPath: "id" });
      const r = d.createObjectStore("records", { keyPath: "id" });
      r.createIndex("session_id", "session_id");
      r.createIndex("speaker_id", "speaker_id");
      d.createObjectStore("audio", { keyPath: "id" });
      d.createObjectStore("speakers", { keyPath: "id" });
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
  await del("speakers", speakerId);
  return { records: recs.length, sessions: sessions.length };
}

export const blobToB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(blob); });
