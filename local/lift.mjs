// LIFT (Lexicon Interchange FormaT), the XML dictionary format that FieldWorks (FLEx), WeSay and Toolbox-derived
// tools export and import. parseLift reads the parts of an entry a community dictionary uses; writeLift writes
// them back. Anything LIFT can hold that is not listed here is not read (ranges, custom field definitions).
// Element names follow the schema in github.com/sillsdev/lift-standard.
import { esc, kid, kids, parseXml, textOf } from "../engine/xml.js";

const nfc = (s) => String(s ?? "").normalize("NFC");
// <form lang="x"><text>..</text></form> children, as { x: "text" }
const multitext = (el) => {
  const out = {};
  for (const f of kids(el, "form")) { const t = nfc(textOf(kid(f, "text"))); if (f.attrs.lang && t !== "") out[f.attrs.lang] = out[f.attrs.lang] ? `${out[f.attrs.lang]} ${t}` : t; }
  return out;
};
const traitsOf = (el) => kids(el, "trait").map((t) => ({ name: t.attrs.name, value: t.attrs.value }));
const fieldsOf = (el) => kids(el, "field").map((f) => ({ type: f.attrs.type || f.attrs.name || "", forms: multitext(f) }));
const noteOf = (n) => ({ type: n.attrs.type || null, forms: multitext(n) });

function parseSense(s) {
  const gloss = {};
  for (const g of kids(s, "gloss")) { const t = nfc(textOf(kid(g, "text"))); if (g.attrs.lang && t) gloss[g.attrs.lang] = gloss[g.attrs.lang] ? `${gloss[g.attrs.lang]}; ${t}` : t; }
  return {
    id: s.attrs.id || null, grammatical: kid(s, "grammatical-info")?.attrs.value || null, gloss, definition: multitext(kid(s, "definition")),
    examples: kids(s, "example").map((e) => ({ source: e.attrs.source || null, forms: multitext(e), translations: kids(e, "translation").map((t) => ({ type: t.attrs.type || null, forms: multitext(t) })) })),
    notes: kids(s, "note").map(noteOf), relations: kids(s, "relation").map((r) => ({ type: r.attrs.type, ref: r.attrs.ref })),
    illustrations: kids(s, "illustration").map((i) => i.attrs.href).filter(Boolean), subsenses: kids(s, "subsense").map(parseSense),
    traits: traitsOf(s), fields: fieldsOf(s),
  };
}

export function parseLift(xml) {
  const root = parseXml(xml);
  if (root.name !== "lift") throw new Error(`not a LIFT file (root element is <${root.name}>)`);
  const entries = [];
  for (const e of kids(root, "entry")) {
    if (e.attrs.dateDeleted) continue;
    entries.push({
      id: e.attrs.id || null, guid: e.attrs.guid || null, dateCreated: e.attrs.dateCreated || null, dateModified: e.attrs.dateModified || null,
      headword: multitext(kid(e, "lexical-unit")), citation: multitext(kid(e, "citation")),
      pronunciations: kids(e, "pronunciation").map((p) => ({ forms: multitext(p), media: kids(p, "media").map((m) => m.attrs.href).filter(Boolean) })),
      variants: kids(e, "variant").map((v) => multitext(v)).filter((v) => Object.keys(v).length),
      senses: kids(e, "sense").map(parseSense), notes: kids(e, "note").map(noteOf), relations: kids(e, "relation").map((r) => ({ type: r.attrs.type, ref: r.attrs.ref })),
      etymologies: kids(e, "etymology").map((t) => ({ type: t.attrs.type || null, source: t.attrs.source || null, forms: multitext(t), gloss: multitext({ children: kids(t, "gloss").map((g) => ({ name: "form", attrs: { lang: g.attrs.lang }, children: g.children })) }) })),
      traits: traitsOf(e), fields: fieldsOf(e),
    });
  }
  return { version: root.attrs.version || null, producer: root.attrs.producer || null, entries };
}

// ---------- writing ----------
const mt = (m, tag = "form", ind) => Object.entries(m || {}).map(([lang, t]) => `${ind}<${tag} lang="${esc(lang)}"><text>${esc(t)}</text></${tag}>`).join("\n");
const block = (name, attrs, inner, ind) => (inner ? `${ind}<${name}${attrs}>\n${inner}\n${ind}</${name}>` : `${ind}<${name}${attrs}/>`);

function writeSense(s, ind) {
  const i2 = ind + "  ", parts = [];
  if (s.grammatical) parts.push(`${i2}<grammatical-info value="${esc(s.grammatical)}"/>`);
  for (const [lang, t] of Object.entries(s.gloss || {})) parts.push(`${i2}<gloss lang="${esc(lang)}"><text>${esc(t)}</text></gloss>`);
  if (Object.keys(s.definition || {}).length) parts.push(block("definition", "", mt(s.definition, "form", i2 + "  "), i2));
  for (const e of s.examples || []) {
    const inner = [mt(e.forms, "form", i2 + "  "), ...(e.translations || []).map((t) => block("translation", t.type ? ` type="${esc(t.type)}"` : "", mt(t.forms, "form", i2 + "    "), i2 + "  "))].filter(Boolean).join("\n");
    parts.push(block("example", e.source ? ` source="${esc(e.source)}"` : "", inner, i2));
  }
  for (const n of s.notes || []) parts.push(block("note", n.type ? ` type="${esc(n.type)}"` : "", mt(n.forms, "form", i2 + "  "), i2));
  for (const r of s.relations || []) if (r.ref) parts.push(`${i2}<relation type="${esc(r.type || "")}" ref="${esc(r.ref)}"/>`);
  for (const h of s.illustrations || []) parts.push(`${i2}<illustration href="${esc(h)}"/>`);
  for (const t of s.traits || []) parts.push(`${i2}<trait name="${esc(t.name)}" value="${esc(t.value)}"/>`);
  for (const f of s.subsenses || []) parts.push(writeSense(f, i2).replace(`<sense`, `<subsense`).replace(/<\/sense>$/, "</subsense>"));
  return block("sense", s.id ? ` id="${esc(s.id)}"` : "", parts.join("\n"), ind);
}

// entries: [{ id, guid, dateCreated, dateModified, headword, citation, pronunciations:[{forms, media:[href]}], variants, senses, notes, relations, etymologies, traits }]
export function writeLift(entries, { version = "0.13", producer = "Comun language pack" } = {}) {
  const o = [`<?xml version="1.0" encoding="UTF-8"?>`, `<lift version="${esc(version)}" producer="${esc(producer)}">`];
  const ind = "  ", i2 = ind + "  ";
  for (const e of entries) {
    const a = [e.id ? ` id="${esc(e.id)}"` : "", e.guid ? ` guid="${esc(e.guid)}"` : "", e.dateCreated ? ` dateCreated="${esc(e.dateCreated)}"` : "", e.dateModified ? ` dateModified="${esc(e.dateModified)}"` : ""].join("");
    const parts = [];
    if (Object.keys(e.headword || {}).length) parts.push(block("lexical-unit", "", mt(e.headword, "form", i2 + "  "), i2));
    if (Object.keys(e.citation || {}).length) parts.push(block("citation", "", mt(e.citation, "form", i2 + "  "), i2));
    for (const p of e.pronunciations || []) parts.push(block("pronunciation", "", [mt(p.forms, "form", i2 + "  "), ...(p.media || []).map((h) => `${i2}  <media href="${esc(h)}"/>`)].filter(Boolean).join("\n"), i2));
    for (const v of e.variants || []) parts.push(block("variant", "", mt(v, "form", i2 + "  "), i2));
    for (const s of e.senses || []) parts.push(writeSense(s, i2));
    for (const n of e.notes || []) parts.push(block("note", n.type ? ` type="${esc(n.type)}"` : "", mt(n.forms, "form", i2 + "  "), i2));
    for (const r of e.relations || []) if (r.ref) parts.push(`${i2}<relation type="${esc(r.type || "")}" ref="${esc(r.ref)}"/>`);
    for (const t of e.etymologies || []) {
      const inner = [mt(t.forms, "form", i2 + "  "), ...Object.entries(t.gloss || {}).map(([l, x]) => `${i2}  <gloss lang="${esc(l)}"><text>${esc(x)}</text></gloss>`)].filter(Boolean).join("\n");
      parts.push(block("etymology", `${t.type ? ` type="${esc(t.type)}"` : ""}${t.source ? ` source="${esc(t.source)}"` : ""}`, inner, i2));
    }
    for (const t of e.traits || []) parts.push(`${i2}<trait name="${esc(t.name)}" value="${esc(t.value)}"/>`);
    o.push(block("entry", a, parts.join("\n"), ind));
  }
  o.push("</lift>");
  return o.join("\n") + "\n";
}
