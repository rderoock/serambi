// The built-in packs and their data form must be the same pack:  node local/test-pack-data.mjs
import { readFileSync } from "node:fs";
import { PACKS } from "../lang/index.js";
import { packFromData } from "../lang/pack-data.js";
import { deepStrictEqual } from "node:assert";
let bad = 0;
for (const id of ["ms-sg"]) {
  const dir = `packs/${id}`, m = JSON.parse(readFileSync(`${dir}/pack.json`, "utf8"));
  const read = (p) => JSON.parse(readFileSync(`${dir}/${p}`, "utf8"));
  const built = await PACKS[id].load(), data = packFromData(m, { samples: m.samples.map(read), scenes: m.scenes.map(read) });
  try { deepStrictEqual(JSON.parse(JSON.stringify(data)), JSON.parse(JSON.stringify(built))); console.log(`ok  ${id}: the data pack equals the built-in pack`); }
  catch (e) { bad++; console.log(`FAIL ${id}\n${e.message.slice(0, 800)}`); }
}
process.exit(bad ? 1 : 0);
