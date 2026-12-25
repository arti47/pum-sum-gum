// The journal: every roll, every boundary, and whatever you wrote about them.
// This is the roll log (§1) and the session record (§14.1.3) in one surface.

import { el, add, fmtTime, fmtDay } from "./core.js";
import { explain, promptModal, confirmModal, toast, emptyState, actionBar, diceRow } from "./ui.js";
import * as store from "./store.js";
import { sectionNav, render, go, keepCurrentInView, showEverything } from "./router.js";
import { Settings } from "./settings.js";
import { openRule } from "./screens.js";
import { registerClearer } from "./viewstate.js";
import { filePreview, chooseFile, renderFiles } from "./files.js";
import { yesNoAnswer } from "./rules.js";
import { renderNodes } from "./sheet.js";
import { renderCast } from "./cast.js";

// 40 entries was 97 controls and the tallest screen in the app under the stress
// fixture. A log is read from the top; the page is smaller and says how much
// more there is.
const PAGE = 20;
let shown = PAGE;
let filter = "all";

// One entry per kind the app actually writes — a kind with no filter is a kind
// you cannot find again in a 500-entry log.
const FILTERS = [
  ["all", "All"], ["beat", "Beats"], ["oracle", "Oracles"], ["yesno", "Yes/No"],
  ["sum", "SUM"], ["gum", "GUM"], ["scene", "Scenes"], ["node", "Nodes"],
  ["track", "Track"], ["timed", "Timed"], ["note", "Notes"], ["prep", "Prep"],
  ["session", "Sessions"], ["ending", "Endings"], ["table", "My tables"],
];

const SIMPLE_FILTERS = ["all", "beat", "yesno", "scene", "note"];

export function renderJournal(host, section) {
  add(host, sectionNav("journal", section));
  const game = store.activeGame();
  if (!game) {
    add(host, emptyState("No game yet",
      "The journal fills itself as you play — once there is a game for it to fill.",
      { label: "Prepare a game", onClick: () => go("more", "home") },
      { label: "Read the first-session walkthrough", onClick: () => go("more", "tutorial") }));
    return;
  }
  if (section === "dice") return renderDice(host, game);
  if (section === "nodes") return renderNodes(host, store.currentScope());
  if (section === "cast") return renderCast(host);
  if (section === "files") return renderFiles(host);
  return renderEntries(host, game);
}

function renderEntries(host, game) {
  add(host, el("h1", { text: "Journal" }));
  add(host, explain([
    "Every roll the app makes lands here with its dice, so you can re-derive any result later.",
    "Write your own entries too — this is where the story you are telling actually lives.",
    "The filters are named after the kinds of roll: an oracle answers a question, a beat is a plot beat — a modified proposal you twisted, or a random prompt you rolled blind.",
  ], "beat-kinds", openRule));

  const row = el("div", { class: "section-nav" });
  // Simple view keeps the filters a first story needs.
  const simple = Settings.simple();
  for (const [id, label] of FILTERS) {
    if (simple && !SIMPLE_FILTERS.includes(id) && id !== filter) continue;
    add(row, el("button", {
      "data-k": id,
      "aria-current": filter === id ? "true" : "false",
      onclick: () => { filter = id; shown = PAGE; render(); },
    }, label));
  }
  if (simple) add(row, showEverything());
  add(host, row);
  keepCurrentInView(row);

  // How this storyline ended, first: a reader looking for the ending found it
  // inside a scene chapter (comprehension test, 2026-12-25). A view of the
  // record — the entry itself stays where it was written.
  const sc = store.currentScope();
  const ending = sc && filter === "all" && game.journal.find((e) => e.kind === "ending" && e.scopeId === sc.id);
  if (ending) {
    add(host, el("div", { class: "card ending-top" },
      el("div", { class: "card-head" }, el("h3", { text: "How it ended" })),
      el("p", { class: "ending-text", text: ending.detail || ending.note || ending.title })));
  }

  const all = game.journal.filter((e) => filter === "all"
    || e.kind === filter
    || (filter === "oracle" && ["oracle", "granular"].includes(e.kind)));

  if (!all.length) {
    add(host, emptyState(
      filter === "all" ? "Nothing written yet" : "Nothing of that kind yet",
      filter === "all"
        ? "Roll a beat or ask an oracle and it will appear here."
        : "Change the filter, or play some more.",
      filter === "all" ? { label: "Go to the plot sheet", onClick: () => go("play", "track") } : null
    ));
  }

  // Lists that grow without bound page (§6.5).
  const page = all.slice(0, shown);
  // The record read as a ledger in chapters: each scene opens a chapter, headed
  // with its number and how it opened, and the rolls and words of that scene
  // sit beneath it. Numbered in the order the scenes were played, the same
  // "Scene N" the readable export uses.
  const order = [];
  for (const e of [...game.journal].reverse()) {
    if (e.sceneId && !order.includes(e.sceneId)) order.push(e.sceneId);
  }
  const openers = new Map(game.journal
    .filter((e) => e.kind === "scene" && e.title === "Scene opened" && e.sceneId)
    .map((e) => [e.sceneId, e.detail]));
  const scope = store.currentScope();
  const waiting = scope && scope.lastBeat && scope.lastBeat.open ? scope.lastBeat.journalId : null;
  // Which scene each entry belongs to. An entry the engine did not stamp with a
  // scene — a crossed box, words written after the closure — belongs to the
  // scene played just before it, until the next one opens: a stranger read the
  // closure, the box and their closing words as standing outside the scene.
  const chapterOf = new Map();
  let cur = null;
  for (const e of [...game.journal].reverse()) {
    if (e.sceneId) cur = e.sceneId;
    if (cur && e.kind !== "prep") chapterOf.set(e.id, cur);
  }
  // Chapters stay newest first, so the latest scene is still at the top; inside
  // one, the entries read in the order they happened.
  const groups = [];
  for (const e of page) {
    const c = chapterOf.get(e.id) || null;
    const g = groups[groups.length - 1];
    if (g && g.scene === c) g.items.push(e);
    else groups.push({ scene: c, items: [e] });
  }
  for (const g of groups) if (g.scene) g.items.reverse();
  let lastDay = "";
  let liveShown = false;
  let lastTs = "";
  // A run of the same roll, back to back, reads as one line that opens: five
  // "Modified proposal" entries in a row are one fact about the session, and
  // each still opens to its own dice.
  let run = null;
  const plain = (e) => !e.note && !e.pick && !(e.attachments || []).length && e.id !== waiting;
  const runKey = (e) => `${e.kind}|${e.title}|${e.sceneId || ""}|${fmtDay(e.ts)}`;
  const flush = (into) => {
    if (!run) return;
    if (run.items.length < 3) { for (const x of run.items) add(into, x); }
    else {
      add(into, el("details", { class: "jrun" },
        el("summary", null,
          el("span", { class: "jrun-title", text: run.title }),
          el("span", { class: "jrun-n", text: `×${run.items.length}` })),
        ...run.items));
    }
    run = null;
  };
  for (const g of groups) {
    const day = fmtDay(g.items[0].ts);
    if (day !== lastDay) {
      lastDay = day;
      add(host, el("h3", { class: "jday", text: day }));
    }
    let into = host;
    if (g.scene) {
      const n = order.indexOf(g.scene) + 1;
      // The chapter of the scene still being played leads back to it.
      const live = !liveShown && scope && scope.openScene && scope.openScene.id === g.scene;
      if (live) liveShown = true;
      into = el("section", { class: "jchapter-box", "aria-label": `Scene ${n}` });
      add(into, el("div", { class: "jchapter" },
        el("span", { class: "jchapter-n", text: `Scene ${n}` }),
        openers.get(g.scene) ? el("span", { class: "jchapter-open", text: openers.get(g.scene) }) : null,
        live ? el("button", { class: "btn small", onclick: () => go("scene", "arc") }, "Back to the scene") : null));
      add(host, into);
    }
    lastTs = "";
    for (const e of g.items) {
      if (!run || !plain(e) || runKey(e) !== run.key) flush(into);
      // The same minute twice in a row is said once.
      const ts = fmtTime(e.ts);
      const entry = entryEl(e, ts !== lastTs);
      lastTs = ts;
      // A beat still waiting to be judged leads back to its card.
      if (waiting && e.id === waiting) {
        add(entry, el("button", { class: "btn small", onclick: () => go("play", "track") }, "Go to the beat"));
      }
      if (plain(e)) {
        if (!run) run = { key: runKey(e), title: e.title || e.kind, items: [] };
        run.items.push(entry);
      } else add(into, entry);
    }
    flush(into);
  }
  if (all.length > shown) {
    add(host, el("button", {
      class: "btn wide",
      onclick: () => { shown += PAGE; render(); },
    }, `Show ${Math.min(PAGE, all.length - shown)} more of ${all.length}`));
  }

  actionBar({
    label: "Write an entry",
    context: `${all.length} entr${all.length === 1 ? "y" : "ies"}`,
    secondary: {
      // Ruling A6: neither book defines a session boundary, so the app fires no
      // bundle at one. It only lets you mark where you stopped.
      label: "Session break",
      onClick: () => promptModal({
        // no-inspire: a bookmark for where you stopped.
        title: "Mark a session break",
        label: "A line about where you stopped (optional)",
        hint: "Neither book defines a session procedure, so nothing is reset or rolled. This is a bookmark for you.",
        multiline: true,
        onSubmit: (v) => {
          store.addJournal({ kind: "session", title: "— session break —", detail: v });
          toast("Marked.", { undo: true });
          render();
        },
      }),
    },
    onClick: () => writeEntryDialog(),
  });
}

// Your own words, in among the rolls. After saving, the page goes to the entry
// and marks it: left scrolled down, the new entry sat out of sight at the top
// and read as lost (stranger playtest).
export function writeEntryDialog() {
  promptModal({
    // no-inspire: the journal records play; rolling here invents over it.
    title: "Write in the journal",
    label: "What happened?",
    multiline: true,
    hint: "Your own words, in among the rolls: what your characters did, what you decided, where the scene went. Nothing here changes the game — it is the record you read back.",
    onSubmit: (v) => {
      if (!v) return;
      const rec = store.addJournal({ kind: "note", title: "", detail: v });
      render();
      const node = document.getElementById("je-" + rec.id);
      if (node) {
        node.scrollIntoView({ block: "center" });
        node.classList.add("just-written");
        setTimeout(() => node.classList.remove("just-written"), 2400);
      }
    },
  });
}

function entryEl(e, withTime = true) {
  const wrap = el("div", {
    id: "je-" + e.id,
    class: `entry jentry${(e.attachments || []).length ? " has-attach" : ""}`,
    "data-kind": e.kind,
    "data-bot": "journal-entry", "data-bot-kind": e.kind, "data-bot-id": e.id,
    "data-bot-dice": (e.dice || []).map((d) => `${d.label}:${d.value}${d.kept === false ? "x" : ""}`).join(","),
  });
  add(wrap, el("div", { class: "entry-head" },
    el("span", { class: "entry-kind", text: e.kind }),
    withTime ? el("span", { class: "entry-ts", text: fmtTime(e.ts) }) : null
  ));
  if (e.title) add(wrap, el("div", { class: "entry-title", text: e.title }));
  if (e.detail) add(wrap, el("div", { class: "entry-detail", text: e.detail }));
  if (e.dice && e.dice.length) {
    // Drawn as the dice themselves, the same solids the result card uses; the
    // written form stays in the document for assistive tech and search.
    const dice = el("div", { class: "entry-dice" }, diceRow(e.dice));
    add(dice, el("span", { class: "sr-only",
      text: e.dice.map((d) => `${d.label} ${d.value}${d.kept === false ? "✗" : ""}`).join(" · ") }));
    add(wrap, dice);
  }
  if (e.pick) add(wrap, pickRow(e));
  if (e.linkedTo) add(wrap, el("div", { class: "cite", text: "↳ follows an earlier roll" }));
  if (e.note) add(wrap, el("div", { class: "entry-note", text: e.note }));
  // Text, image and voice in any combination: an entry can carry all three, and
  // the pictures and the recordings sit with the words rather than in a folder
  // somewhere else.
  const game = store.activeGame();
  for (const id of e.attachments || []) {
    const meta = game && game.files.find((f) => f.id === id);
    if (!meta) continue;
    if (meta.form === "image" || meta.form === "audio") add(wrap, filePreview(meta, { max: "14rem" }));
    else add(wrap, el("div", { class: "cite", text: `Attached: ${meta.name}` }));
  }
  // Two permanent buttons per entry meant 40 controls of furniture around 20
  // entries — the second-densest screen in the app, most of it not content.
  // They live behind the entry's own disclosure now.
  const tools = el("div", { class: "btn-row" });
  add(tools, el("button", {
    class: "btn small ghost",
    onclick: () => promptModal({
      // no-inspire: a note interprets a roll already made.
      title: "Note", label: "Your note", value: e.note, multiline: true,
      hint: "What this roll turned out to mean in your story. The dice stay as they fell; this sits beside them.",
      onSubmit: (v) => { store.updateJournal(e.id, { note: v }); render(); },
    }),
  }, e.note ? "Edit note" : "Add note"));
  add(tools, el("button", {
    class: "btn small ghost",
    onclick: () => chooseFile({
      title: "Attach a file",
      onPick: (f) => { store.attachToJournal(e.id, f.id); toast("Attached."); },
    }),
  }, "Attach a file"));
  add(tools, el("button", {
    class: "btn small ghost",
    onclick: () => confirmModal({
      title: "Delete this entry?",
      message: "The roll and anything you wrote about it are removed from the record.",
      confirmLabel: "Delete", danger: true,
      onConfirm: () => { store.removeJournal(e.id); render(); },
    }),
  }, "Delete"));
  // Swipe an entry left to open its tools; the ⋯ stays for everyone else.
  let sx = null, sy = 0;
  wrap.addEventListener("touchstart", (ev) => {
    sx = ev.target.closest("button, a, input, textarea, summary") ? null : ev.touches[0].clientX;
    sy = ev.touches[0].clientY;
  }, { passive: true });
  wrap.addEventListener("touchend", (ev) => {
    if (sx === null) return;
    const dx = ev.changedTouches[0].clientX - sx, dy = ev.changedTouches[0].clientY - sy;
    sx = null;
    const tools = wrap.querySelector(":scope > details.entry-tools");
    if (tools && dx < -60 && Math.abs(dy) < Math.abs(dx) * 0.6) tools.open = true;
  }, { passive: true });
  add(wrap, el("details", { class: "entry-tools" },
    el("summary", { "aria-label": "Edit" }, el("span", { class: "sr-only", text: "Edit" }),
      el("span", { "aria-hidden": "true", class: "dots", text: "⋯" })),
    tools
  ));
  return wrap;
}

// A PUM bias Yes/No still waiting for its pick (ruling A4). The two chips used
// to live only on the oracle's result card, so leaving that screen stranded the
// roll in the record with nothing that could finish it.
function pickRow(e) {
  const box = el("div", { class: "entry-pick" });
  add(box, el("p", { class: "muted", text: "Your pick — PUM's bias rule hands the choice to you. Tap the answer that fits." }));
  const chips = el("div", { class: "chip-row" });
  for (const roll of e.pick.rolls) {
    const answer = yesNoAnswer(e.pick.register, roll);
    if (!answer) continue;
    add(chips, el("button", {
      class: "chip",
      onclick: () => { store.resolvePick(e.id, roll, answer); toast(`Picked: ${answer}`, { undo: true }); render(); },
    },
      el("span", { class: "cd", text: `d10 ${roll}` }),
      el("span", { class: "cv", text: answer })
    ));
  }
  add(box, chips);
  return box;
}

// The fairness record (§5.1): counts per face across the campaign.
function renderDice(host, game) {
  add(host, el("h1", { text: "Dice" }));
  add(host, explain([
    "Every die the app has rolled in this game, counted by face. Digital dice are only trusted if you can check them.",
    "The counts are read straight out of the journal beside this screen, so anything you can see there you can add up yourself.",
    "The app uses the browser's cryptographic random source, never Math.random.",
    "One exception, stated rather than hidden: an inspiration roll beside a text field is only recorded when you keep a word from it. Words you rolled and discarded are not counted here, so this chart is a record of the dice you used, not of every die thrown.",
  ], "dice"));

  const buckets = new Map();
  let total = 0;
  for (const e of game.journal) {
    for (const d of e.dice || []) {
      const m = /d(\d+)/.exec(d.label);
      if (!m) continue;
      const size = Number(m[1]);
      if (!buckets.has(size)) buckets.set(size, new Array(size).fill(0));
      const arr = buckets.get(size);
      if (d.value >= 1 && d.value <= size) { arr[d.value - 1] += 1; total += 1; }
    }
  }

  if (!total) {
    add(host, emptyState("No dice yet", "Roll something and the distribution builds itself.",
      { label: "Go to the oracles", onClick: () => go("oracles", "yesno") }));
    return;
  }

  for (const [size, counts] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
    const n = counts.reduce((a, b) => a + b, 0);
    const card = el("div", { class: "card" });
    add(card, el("div", { class: "card-head" },
      el("h3", { text: `d${size}` }),
      el("span", { class: "cite", text: `${n} roll${n === 1 ? "" : "s"} · expected ${(n / size).toFixed(1)} per face` })
    ));
    const max = Math.max(...counts, 1);
    // A ruled line where every face would stand if the dice were perfectly even.
    const groupsFor = size > 20 ? 10 : size;
    const expH = Math.min(100, Math.round(((n / groupsFor) / (size > 20 ? max * (size / groupsFor) || 1 : max)) * 100));
    const bars = el("div", { class: "dist", style: `--exp:${expH}%` });
    const labels = el("div", { class: "dist-labels" });
    // d100 is grouped into tens so the chart stays legible on a phone.
    const groups = size > 20 ? 10 : size;
    const per = size / groups;
    for (let g = 0; g < groups; g++) {
      let sum = 0;
      for (let i = 0; i < per; i++) sum += counts[g * per + i] || 0;
      const h = Math.round((sum / (size > 20 ? max * per || 1 : max)) * 100);
      add(bars, el("i", { style: `height:${Math.max(2, Math.min(100, h))}%`, title: `${sum}` }));
      add(labels, el("span", { text: size > 20 ? String((g + 1) * per) : String(g + 1) }));
    }
    add(card, bars);
    add(card, labels);
    add(host, card);
  }

  add(host, el("p", { class: "muted", text: `${total} dice rolled in this game.` }));
}

function resetJournalView() { shown = PAGE; filter = "all"; }
registerClearer(resetJournalView);
