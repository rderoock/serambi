// Circled question marks that explain a control in plain words. Tap to open, tap again or anywhere else to close.
import { t } from "./i18n.js";

const escAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
export const tip = (text) => `<button type="button" class="tip" data-tip="${escAttr(text)}" aria-label="What is this?" aria-expanded="false">?</button>`;

function close() {
  const box = document.getElementById("tipbox");
  if (box) { document.querySelector(".tip[aria-expanded=true]")?.setAttribute("aria-expanded", "false"); box.remove(); }
}
document.addEventListener("click", (ev) => {
  const b = ev.target.closest(".tip");
  if (!b) { if (!ev.target.closest("#tipbox")) close(); return; }
  ev.preventDefault(); ev.stopPropagation();
  const open = b.getAttribute("aria-expanded") === "true";
  close(); if (open) return;
  const box = document.createElement("div");
  box.id = "tipbox"; box.setAttribute("role", "note"); box.textContent = t(b.dataset.tip);
  (b.closest("label, h1, h2, h4, .controls, p, .levelbar, .who") || b).after(box);
  b.setAttribute("aria-expanded", "true");
}, true);
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") close(); });
