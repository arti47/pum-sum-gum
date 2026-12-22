// The vocabulary layer — under `explain()` (what this screen does) and under the
// rules library (what this rule does). Both of those are written for a reader who
// already knows what a plot node, a register or a beat IS. This is the layer that
// does not assume that.
//
// The glossary itself lives in data-rules-library.js beside the rules, and is
// rendered on More → Rules. This module does the two things that make it reach
// the player rather than waiting to be looked up:
//
//   · `openTerm(id)` — a deep link that expands and scrolls to one entry;
//   · `installGlossary()` — registers a decorator so that EVERY `explain()` in
//     the app grows chips for the jargon its own text uses. Registered once at
//     boot, so no screen has to opt in and none can forget.

import { el, add } from "./core.js";
import { registerExplainDecorator, registerScreenDecorator, modal } from "./ui.js";
import { GLOSSARY, GLOSSARY_INDEX } from "../data-rules-library.js";

// Longest alias first, so "plot node" wins over "node" and one phrase is never
// counted twice. Matching is on word boundaries, so "scope" cannot fire inside
// "telescope".
const ALIASES = [...GLOSSARY_INDEX.keys()].sort((a, b) => b.length - a.length);

// A chip row is a teaching aid, not an index: past four or five it stops reading
// as help and starts reading as clutter.
const MAX_CHIPS = 5;

function termsIn(text, limit = MAX_CHIPS) {
  let masked = " " + String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ";
  const found = new Map();               // id -> first position in the text
  for (const alias of ALIASES) {
    const needle = " " + alias.replace(/[^a-z0-9]+/g, " ").trim() + " ";
    const at = masked.indexOf(needle);
    if (at < 0) continue;
    const id = GLOSSARY_INDEX.get(alias);
    if (!found.has(id)) found.set(id, at);
    // Blank the match so a shorter alias inside it cannot match again.
    masked = masked.slice(0, at) + " ".repeat(needle.length) + masked.slice(at + needle.length);
  }
  // Reading order, not alias-length order: the chips should track the sentence.
  return [...found.entries()].sort((a, b) => a[1] - b[1]).slice(0, limit).map((e) => e[0]);
}

function glossaryEntry(id) {
  return GLOSSARY.find((e) => e.id === id) || null;
}

function chipRow(text) {
  const ids = termsIn(text);
  if (!ids.length) return null;
  const row = el("div", { class: "term-row" });
  add(row, el("span", { class: "term-lead", text: "Words used here:" }));
  for (const id of ids) {
    const e = glossaryEntry(id);
    if (!e) continue;
    add(row, el("button", {
      class: "chip term",
      "aria-label": `What does “${e.term}” mean?`,
      onclick: () => openTermFn(id),
    }, e.term));
  }
  return row;
}

// screens.js owns the Rules screen and the pending-term state, so it supplies the
// navigation. Registered rather than imported: glossary.js is below screens.js in
// the module order and must not reach back up (§10 D-19).
let openTermFn = () => {};

export function installGlossary({ openTerm }) {
  openTermFn = openTerm;
  registerExplainDecorator(chipRow);
  registerScreenDecorator(tapTerms);
}

// The words a first-timer met and could not read (stranger playtest,
// 2026-12-22), made tappable where they stand: the first time each appears on a
// screen, it carries a dotted underline and opens its plain meaning. Only these
// terms, and only in running text — never inside a button, a field, a heading
// or the player's own writing — so no control's name changes.
const TAP_IDS = new Set(["register", "sum-bias", "acts", "dice-notation", "strong-answer", "gm", "gme",
  "plot-scope", "plot-node", "protagonist", "in-medias-res", "universe", "intervention",
  "plot-beat", "random-prompt", "modified-proposal", "session-break", "caveat", "macguffin",
  "node-slot", "pum-sum", "abcd"]);
const TAP_RES = ALIASES.filter((a) => TAP_IDS.has(GLOSSARY_INDEX.get(a))).map((alias) => ({
  id: GLOSSARY_INDEX.get(alias),
  re: new RegExp("(^|[^a-z0-9])(" + alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[-\s]+/g, "[-\\s]+") + ")(?![a-z0-9])", "i"),
}));
const SKIP = "button, a, input, textarea, select, option, summary, h1, h2, h3, .help-drawer, " +
  ".entry-detail, .entry-title, .result-note, .result-q, .node-entry, .scene-opener, [contenteditable], " +
  "[aria-hidden=true], .term-row, .gl-term, .ph-mini, [data-bot=track], .seg-grid, script, style, " +
  // A note's clamped text already carries its own chip row, and a closed fold
  // is out of sight: a word to tap there would be one nobody can see.
  ".ex-text, details:not([open]), " +
  // The journal is the record, not teaching: its lines and pick chips stay as written.
  ".entry, .jentry, .entry-pick, .so-far";
const MAX_TAPS = 8;

function tapTerms(root) {
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue.trim().length > 2 && !(n.parentElement && n.parentElement.closest(SKIP))
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    if (seen.size >= MAX_TAPS) break;
    const text = node.nodeValue;
    const lower = text.toLowerCase();
    let hit = null;
    for (const { id, re } of TAP_RES) {
      if (seen.has(id)) continue;
      const m = re.exec(lower);
      if (m && (!hit || m.index < hit.at)) hit = { id, at: m.index + m[1].length, len: m[2].length };
    }
    if (!hit) continue;
    seen.add(hit.id);
    const e = glossaryEntry(hit.id);
    const word = text.slice(hit.at, hit.at + hit.len);
    const tap = el("button", {
      type: "button", class: "gl-term", "aria-label": `${word} — what does it mean?`,
      onclick: (ev) => { ev.stopPropagation(); termSheet(e); },
    }, word);
    const after = node.splitText(hit.at);
    after.nodeValue = after.nodeValue.slice(hit.len);
    node.parentNode.insertBefore(tap, after);
  }
}

function termSheet(e) {
  modal({
    title: e.term,
    className: "term-sheet",
    body: el("div", null,
      el("p", { text: e.body }),
      e.page ? el("p", { class: "cite", text: e.page }) : null),
    actions: [
      { label: "Close", primary: true },
      { label: "Open the glossary", onClick: () => openTermFn(e.id) },
    ],
  });
}
