// Shared helpers for the importers and exporters that read and write a pack folder (docs/PACK-ARCHIVE.md).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { unzip } from "../engine/unzip.js";

export const sha = (x) => createHash("sha256").update(x).digest("hex");
export const slug = (s) => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "x";
export const safeName = (p) => basename(p).replace(/[^\p{L}\p{N} ._-]/gu, "_");
export const AUDIO = ["mp3", "wav", "ogg", "oga", "m4a", "flac", "aac", "opus", "webm"];
export const VIDEO = ["mp4", "mov", "m4v", "mkv", "mpg", "mpeg", "avi"];
export const IMAGE = ["jpg", "jpeg", "png", "gif", "webp", "tif", "tiff"];
export const extOf = (p) => (String(p).match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
export const kindOfFile = (p) => (AUDIO.includes(extOf(p)) ? "audio" : VIDEO.includes(extOf(p)) ? "video" : IMAGE.includes(extOf(p)) ? "image" : "document");

// A source is a zip or a folder. Returns Map<relative path, () => Buffer | Promise<Buffer>>. Symlinks are skipped.
export async function readSource(src) {
  const files = new Map();
  if (statSync(src).isDirectory()) {
    const walk = (dir, rel) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isSymbolicLink()) continue;
        const p = join(dir, e.name), r = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) walk(p, r); else if (e.isFile()) files.set(r, () => readFileSync(p));
      }
    };
    walk(src, "");
  } else {
    const entries = await unzip(new Blob([readFileSync(src)]));
    for (const [name, blob] of Object.entries(entries)) files.set(name, async () => Buffer.from(await blob.arrayBuffer()));
  }
  return files;
}

// Finds a file a document refers to: by relative path from the document, by path in the source, or by base name.
export function fileFinder(files) {
  const byName = new Map(), byPath = new Map();
  for (const [path] of files) { byPath.set(path.toLowerCase(), path); const b = basename(path).toLowerCase(); if (!byName.has(b)) byName.set(b, path); }
  return (ref, fromDir = "") => {
    let r = decodeURIComponent(String(ref).replace(/^file:\/\/\/?/i, "").replace(/\\/g, "/")).replace(/^\.\//, "");
    const joined = fromDir ? `${fromDir}/${r}`.replace(/\/\.\//g, "/") : r;
    return byPath.get(joined.toLowerCase()) || byPath.get(r.toLowerCase()) || byName.get(basename(r).toLowerCase()) || null;
  };
}

export function loadPack(packDir) {
  const p = join(packDir, "pack.json");
  if (!existsSync(p)) throw new Error(`${packDir} has no pack.json. Make or export a pack first.`);
  return JSON.parse(readFileSync(p, "utf8"));
}
export const readItem = (packDir, path) => JSON.parse(readFileSync(join(packDir, path), "utf8"));

// Copies a file into the pack under audio/ or media/ with a content-addressed name, so reruns change nothing.
export function placeFile(packDir, buf, name, kind, prefix, dryRun) {
  const dest = `${kind === "audio" ? "audio" : "media"}/${prefix}-${sha(buf).slice(0, 8)}-${safeName(name)}`;
  if (!dryRun) { mkdirSync(join(packDir, dirOf(dest)), { recursive: true }); writeFileSync(join(packDir, dest), buf); }
  return dest;
}
const dirOf = (p) => p.slice(0, p.lastIndexOf("/"));

export function writeItem(packDir, item, dryRun) {
  if (!dryRun) { mkdirSync(join(packDir, "items"), { recursive: true }); writeFileSync(join(packDir, "items", `${item.id}.json`), JSON.stringify(item, null, 1) + "\n"); }
  return `items/${item.id}.json`;
}
export function addToPack(packDir, pack, written, dryRun) {
  const list = [...new Set([...(pack.items || []), ...written])].sort();
  if (!dryRun && written.length) writeFileSync(join(packDir, "pack.json"), JSON.stringify({ ...pack, items: list }, null, 1) + "\n");
}
export const list = (rows, max = 15) => rows.slice(0, max).map((n) => `  ${n}`).join("\n") + (rows.length > max ? `\n  ... and ${rows.length - max} more` : "");

// Splits `--map "A=b"`, flags and positionals.
export function parseArgs(argv, spec) {
  const pos = [], opts = { map: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--map") { const [k, ...v] = (argv[++i] || "").split("="); opts.map[k.trim()] = v.join("=").trim(); }
    else if (a.startsWith("--")) {
      const name = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      if (spec[name] === "flag") opts[name] = true; else if (spec[name] === "value") opts[name] = argv[++i]; else if (spec[name] === "list") (opts[name] ||= []).push(argv[++i]); else throw new Error(`Unknown option ${a}`);
    } else pos.push(a);
  }
  return { pos, opts };
}
