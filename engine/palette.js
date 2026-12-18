// Letters phone keyboards lack (glottal stops, barred and nasal vowels, tone marks), as buttons above the
// text boxes that hold the language. The characters come from the pack's orthographies; none are assumed.
// Text is stored in Unicode NFC, so a letter typed with a combining mark matches the same letter typed whole.

let last = null;
document.addEventListener("focusin", (ev) => { if (ev.target.matches?.("[data-lang-text]")) last = ev.target; });
document.addEventListener("mousedown", (ev) => { if (ev.target.closest?.("[data-char]")) ev.preventDefault(); }); // keep focus in the box
document.addEventListener("click", (ev) => {
  const b = ev.target.closest?.("[data-char]"); if (!b) return;
  const box = last && document.contains(last) ? last : b.closest("form")?.querySelector("[data-lang-text]");
  if (!box) return;
  const { selectionStart: a = box.value.length, selectionEnd: z = box.value.length } = box;
  box.value = box.value.slice(0, a) + b.dataset.char + box.value.slice(z);
  box.focus(); box.selectionStart = box.selectionEnd = a + b.dataset.char.length;
  box.dispatchEvent(new Event("input", { bubbles: true }));
});

export function paletteChars(pack, orthographyId) {
  const list = pack.orthographies || [];
  const chosen = list.filter((o) => !orthographyId || o.id === orthographyId);
  return [...new Set((chosen.length ? chosen : list).flatMap((o) => o.chars || []))];
}
export function palette(chars, esc) {
  if (!chars.length) return "";
  return `<div class="palette" aria-label="Letters">${chars.map((c) => `<button type="button" data-char="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
}
export const nfc = (s) => (s || "").normalize("NFC");
