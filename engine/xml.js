// A small XML reader and escaper for ELAN (.eaf) and LIFT (.lift) files. No dependencies; runs in Node and browsers.
// parseXml(text) -> { name, attrs, children: [element | string], text }. Handles the XML prolog, comments, CDATA,
// processing instructions, a DOCTYPE without an internal subset, the five named entities and numeric ones. It does
// not validate, read namespaces or fetch anything. An unknown named entity is kept as written.
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (m, e) => {
  if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return String.fromCodePoint(n); } catch { return m; } }
  return ENT[e] ?? m;
});

export function parseXml(src) {
  let i = 0; const n = src.length;
  if (src.charCodeAt(0) === 0xfeff) i = 1;
  const root = { name: "#root", attrs: {}, children: [] }; const stack = [root];
  const skipTo = (end) => { const j = src.indexOf(end, i); if (j < 0) throw new Error("Unclosed XML markup"); i = j + end.length; };
  while (i < n) {
    const lt = src.indexOf("<", i);
    if (lt < 0) { push(src.slice(i)); break; }
    if (lt > i) push(src.slice(i, lt));
    i = lt;
    if (src.startsWith("<!--", i)) { skipTo("-->"); continue; }
    if (src.startsWith("<![CDATA[", i)) { const j = src.indexOf("]]>", i); if (j < 0) throw new Error("Unclosed CDATA"); stack.at(-1).children.push({ cdata: src.slice(i + 9, j) }); i = j + 3; continue; }
    if (src.startsWith("<?", i)) { skipTo("?>"); continue; }
    if (src.startsWith("<!", i)) { skipTo(">"); continue; }
    if (src.startsWith("</", i)) {
      const j = src.indexOf(">", i); if (j < 0) throw new Error("Unclosed end tag");
      const name = src.slice(i + 2, j).trim(); const top = stack.pop();
      if (!top || top.name !== name) throw new Error(`Mismatched </${name}>`);
      i = j + 1; continue;
    }
    // start tag
    let j = i + 1; while (j < n && !/[\s/>]/.test(src[j])) j++;
    const el = { name: src.slice(i + 1, j), attrs: {}, children: [] };
    for (;;) {
      while (j < n && /\s/.test(src[j])) j++;
      if (j >= n) throw new Error("Unclosed start tag");
      if (src[j] === ">") { j++; stack.at(-1).children.push(el); stack.push(el); break; }
      if (src[j] === "/" && src[j + 1] === ">") { j += 2; stack.at(-1).children.push(el); break; }
      let k = j; while (k < n && !/[\s=/>]/.test(src[k])) k++;
      const an = src.slice(j, k); j = k; while (j < n && /\s/.test(src[j])) j++;
      if (src[j] !== "=") { el.attrs[an] = ""; continue; }
      j++; while (j < n && /\s/.test(src[j])) j++;
      const q = src[j]; if (q !== '"' && q !== "'") throw new Error(`Bad attribute ${an}`);
      const e = src.indexOf(q, j + 1); if (e < 0) throw new Error("Unclosed attribute");
      el.attrs[an] = decode(src.slice(j + 1, e)); j = e + 1;
    }
    i = j;
  }
  if (stack.length !== 1) throw new Error(`Unclosed <${stack.at(-1).name}>`);
  const top = root.children.find((c) => typeof c === "object" && c.name);
  if (!top) throw new Error("No XML element found");
  return finish(top);

  function push(t) { if (stack.length > 1) stack.at(-1).children.push(decode(t)); }
}
function finish(el) {
  el.children = el.children.map((c) => (typeof c === "object" && c.cdata !== undefined ? c.cdata : c));
  el.text = el.children.filter((c) => typeof c === "string").join("");
  for (const c of el.children) if (typeof c === "object") finish(c);
  return el;
}
export const kids = (el, name) => (el?.children || []).filter((c) => typeof c === "object" && (!name || c.name === name));
export const kid = (el, name) => kids(el, name)[0];
export const textOf = (el) => (el ? el.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("") : "");

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
  // characters XML 1.0 cannot carry are dropped
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
