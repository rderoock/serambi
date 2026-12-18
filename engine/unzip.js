// A small ZIP reader for language packs: stored and deflated entries. Returns { name: Blob }.
const MAX_TOTAL = 2 * 1024 ** 3;   // refuse anything that would unpack to more than 2 GB

export async function unzip(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(buf.buffer);
  let e = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("That is not a zip file.");
  const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true), total = 0;
  const dec = new TextDecoder(), out = {};
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("The zip file is damaged.");
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (name.endsWith("/")) continue;
    if (name.startsWith("/") || name.split("/").includes("..")) throw new Error(`Unsafe path in the zip file: ${name}`);
    total += usize; if (total > MAX_TOTAL) throw new Error("That zip file is too large.");
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = buf.subarray(start, start + csize);
    if (method === 0) out[name] = new Blob([data]);
    else if (method === 8) out[name] = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
    else throw new Error(`The zip file uses an unsupported compression (${method}).`);
  }
  return out;
}
