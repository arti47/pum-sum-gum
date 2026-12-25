// The Play tab: the plot track, the beat controls, and the plot nodes.
// This is the app's character sheet — the surface a player looks at most.

import { el, add, announce, fmtRange } from "./core.js";
import {
  explain, actionBar, modal, closeModal, toast, confirmModal, promptModal,
  resultCard, emptyState, noteFold,
} from "./ui.js";
import * as store from "./store.js";
import {
  sectionsOf, crossed, trackLength, hasTrack, isResolved, isEnded, currentSection,
  nodeList, nodeDie, nodeFill, nodeSlots, slotRange, categoryName, customListName,
} from "./derived.js";
import { plotSheet, nodeCategory, sectionOfBox, proposalNote, abcd } from "./rules.js";
import { rollProposal, rollPrompt, invokeNode, journalRoll, diceText } from "./roller.js";
import { sectionNav, go, render } from "./router.js";
import { openRule, editScope, editGame } from "./screens.js";
import { openCast, editProtagonist } from "./cast.js";
import { NODE_CATEGORIES, PROMPT_NOTES, TRACK_SECTION_NOTES } from "../data-pum-plot.js";
import { BEAT_TRIGGERS, FIRST_BEAT_COACH, BEAT_STEPS, TRACK_CAPTION, TRACK_KEY, TRACK_LOOP } from "../data-guidance.js";
import { coachCard, nextMove, endingDialog } from "./coach.js";
import { registerClearer } from "./viewstate.js";
import { cue } from "./feel.js";

// The beat currently on the table, if any. Held in module state so a re-render
// never re-rolls it (§5.1: roll once, store it, render from the stored value).
let openBeat = null;
function clearOpenBeat() { openBeat = null; }
registerClearer(clearOpenBeat);

// The disruption cascade hands a beat over from the Oracles tab (PUM p.9).
export function setOpenBeat(beat) { openBeat = beat; persistBeat(); }

// A beat that has been rolled and not yet judged is the one piece of "transient"
// view state that is not transient at all. The roll has already been announced,
// already written to the journal, and the store already records that a beat is
// on the table — the coach reads `lastBeat.open` and says so. Holding the card
// itself in module scope meant a reload left the app asserting a beat was open
// with no control anywhere that could confirm it: a beat journalled, a box never
// crossed, and the only way on was to roll a different one. Found in play, where
// four beats were lost that way in one session. So the whole beat is written
// beside the flag, and the card is rebuilt from it.
function persistBeat() {
  // Re-recording the beat is not a move in the game — the move was the roll, and
  // it is already on the undo stack — so it must not take a snapshot of its own.
  if (openBeat) store.markBeat({ ...openBeat, open: true });
}

function rehydrateBeat(scope) {
  if (openBeat || !scope || !scope.lastBeat || !scope.lastBeat.open) return;
  // State written before the beat itself was persisted keeps only key and text,
  // which is not enough to draw the card. Those scopes fall back to the chooser.
  if (!scope.lastBeat.beatType) return;
  openBeat = { ...scope.lastBeat };
}

export function renderPlay(host, section) {
  const game = store.activeGame();
  if (!game) {
    add(host, emptyState(
      "No game yet",
      "PUM starts with a little preparation: a universe, a plot scope, your protagonists, and a plot sheet.",
      { label: "Prepare a game", onClick: () => go("more", "home") },
      { label: "Read the first-session walkthrough", onClick: () => go("more", "tutorial") }
    ));
    return;
  }
  const scope = store.currentScope();
  rehydrateBeat(scope);
  add(host, sectionNav("play", section, {
    track: !!openBeat || isEnded(scope),
  }));

  return renderTrack(host, scope);
}

// ---------------------------------------------------------------------------
// Plot track + beat controls
// ---------------------------------------------------------------------------
function renderTrack(host, scope) {
  const sheet = plotSheet(scope.sheetId);
  // The Table: the track along the top, the one thing happening now in the
  // middle, and the three machines underneath — everything a turn of play
  // needs on one screen, and nothing a turn of play does not.
  // The header already carries the scope's name and track, so the page's own
  // title is for assistive tech only; the sheet's name rides on the track card.
  add(host, el("p", { class: "table-kicker", text: sheet ? sheet.name : "" }));
  add(host, el("h1", { class: "table-title sr-only", text: scope.name }));
  const game = store.activeGame();
  const newcomer = !!game && !game.journal.some((e) => e.kind === "track");
  const move = nextMove();
  const beatStage = !!move && (move.stage === "scene-beat" || move.stage === "endgame");

  add(host, trackCard(scope));

  // The middle of the table: a beat waiting to be judged, or where you are.
  const now = el("section", { class: "table-now", "aria-label": "Now" });
  if (openBeat) {
    add(now, beatArea(scope));
  } else {
    add(now, coachCard({ compact: true, bare: !!move, newcomer, newcomerLine: newcomer ? FIRST_BEAT_COACH : null }));
    // When the next move IS a beat, its two calls are right here.
    if (beatStage && !isEnded(scope)) add(now, beatArea(scope));
  }
  add(host, now);

  add(host, tableTiles(scope));
  add(host, dotKey(scope));
  add(host, handFan(game));
  add(host, drawerChips(scope));

  // On a wide screen the record sits beside the table: the last few entries,
  // read from the journal, with the way to the whole of it.
  if (game && game.journal.length) {
    const aside = el("aside", { class: "table-ledger", "aria-label": "Latest in the journal" });
    add(aside, el("h2", { text: "Journal" }));
    const ol = el("ol");
    for (const e of game.journal.slice(0, 8)) {
      add(ol, el("li", { "data-kind": e.kind },
        el("span", { class: "tl-kind", text: e.kind }),
        el("span", { class: "tl-title", text: e.title || e.detail || "" })));
    }
    add(aside, ol);
    add(aside, el("button", { class: "btn small", onclick: () => go("journal", "entries") }, "Open the journal"));
    add(host, aside);
  }

  // Context the player re-reads occasionally, not every beat — folded (§6.5).
  {
    // The scope's own words — content, not teaching — so it is not a note and
    // stays on the table rather than going to the help. Everything prep wrote
    // can be changed from here.
    const d = el("details", { class: "scope-fold" }, el("summary", null, "This storyline"));
    const body = el("div", { class: "body" });
    if (scope.mission) add(body, el("p", null, el("strong", { text: "Mission. " }), scope.mission));
    if (scope.startingPoint) add(body, el("p", null, el("strong", { text: "Starting point. " }), scope.startingPoint));
    if (scope.notes) add(body, el("p", { style: "white-space:pre-wrap" }, scope.notes));
    add(body, el("button", {
      class: "btn small",
      onclick: () => promptModal({
        title: "Game notes",
        label: "Notes for this plot sheet",
        multiline: true,
        inspire: "scope-notes",
        value: scope.notes || "",
        hint: "The printed plot-node sheets carry a Game notes area. This is it.",
        onSubmit: (v) => { store.setScopeNotes(v); render(); },
      }),
    }, scope.notes ? "Edit game notes" : "Add game notes"));
    add(body, el("div", { class: "btn-row" },
      el("button", { class: "btn small", onclick: () => editScope(scope) }, "Edit name, mission and starting point"),
      el("button", { class: "btn small", onclick: () => editGame(game) }, "Edit the game")));
    add(d, body);
    add(host, d);
  }

  // The teaching is gathered by the router into the screen's help.
  add(host, explain([
    "This is your plot sheet. Call a beat when a moment might matter: a modified proposal if you know roughly what happens next, a random prompt if you don't.",
    "Play the answer out first. Only cross a box once the outcome turned out to be relevant — the app never crosses one for you.",
  ], "confirm", openRule));
  if (!openBeat && hasTrack(scope)) add(host, trackLoopFold());

  // The floating button is the coach's next move — the same one the card names.
  if (!openBeat && move) {
    if (beatStage) {
      actionBar({
        label: "Random prompt", context: move.context,
        secondary: { label: "Proposal", onClick: () => doProposal(scope) },
        onClick: () => doPrompt(scope),
      });
    } else {
      actionBar({ label: move.label, context: move.context, onClick: move.run });
    }
  }
}

// The whole track, from the header on any screen: the same card the Table
// draws, risen as a sheet over wherever you are.
export function openTrackSheet() {
  const scope = store.currentScope();
  if (!scope) return;
  modal({
    title: scope.name, className: "track-sheet-modal",
    body: el("div", null,
      el("p", { class: "muted", text: "The plot track of this storyline. Each crossed box is a beat that mattered." }),
      trackCard(scope)),
    actions: [{ label: "Close" }],
  });
}

// Keep a dealt card in the hand: the journal entry it already is, flagged.
export function keepCard(id) {
  if (!id) return null;
  return () => { store.setInHand(id, true); toast("Kept in your hand.", { undo: true }); render(); };
}

// The hand: the cards kept off the table, fanned along its foot. Tap one to
// read it again or put it back.
function handFan(game) {
  const held = game.journal.filter((e) => e.hand).slice(0, 7);
  if (!held.length) return null;
  const fan = el("div", { class: "hand", "aria-label": "Your hand" });
  add(fan, el("p", { class: "hand-label", text: `Your hand · ${held.length}` }));
  const row = el("div", { class: "hand-cards", style: `--n:${held.length}` });
  held.slice().reverse().forEach((e, i) => {
    add(row, el("button", {
      class: "hand-card", "data-kind": e.kind, style: `--i:${i}`, "data-bot": "hand-card", "data-bot-id": e.id,
      "aria-label": `Kept card: ${e.title || e.detail}`,
      onclick: () => modal({
        title: e.title || e.kind, className: "card-read",
        body: el("div", null,
          el("p", { class: "muted", text: "A card you kept in your hand. It stays in the journal either way." }),
          e.detail ? el("p", { text: e.detail }) : null,
          e.note ? el("p", { class: "entry-note", text: e.note }) : null,
          (e.dice || []).length ? el("p", { class: "cite", text: e.dice.map((d) => `${d.label} ${d.value}`).join(" · ") }) : null),
        actions: [
          { label: "Put it back", onClick: () => { store.setInHand(e.id, false); render(); } },
          { label: "Close", primary: true },
        ],
      }),
    }, el("span", { class: "hc-kind", text: e.kind }), el("span", { class: "hc-title", text: e.title || e.detail })));
  });
  add(fan, row);
  return fan;
}

// The three machines, as three big buttons: one question, the plot, the scene.
// Each says which book it is; together they are the "which do I need?" answer.
function tableTiles(scope) {
  const nav = el("nav", { class: "table-tiles", "aria-label": "The machines" });
  const RULE = { ask: "yes-no", beat: "beat-kinds", scene: "scene-arc" };
  // Press and hold a machine to read its rule.
  // A badge says what is waiting, to the eye on hover and to assistive tech as
  // the button's description — its name stays the one the button shows.
  const tile = (key, label, book, onclick, badge = "") => el("button", {
    class: `tile tile-${key}`, onclick, "aria-label": `${label} — ${book}`, "data-rule": RULE[key], "data-bot": `machine-${key}`,
    "aria-description": badge || null,
  },
    el("span", { class: "tile-art", "aria-hidden": "true" }),
    el("span", { class: "tile-label", text: label }),
    el("span", { class: "tile-book", "data-book": book.split(" · ")[0].toLowerCase() },
      el("b", { text: book.split(" · ")[0] }), el("span", { text: book.split(" · ")[1] || "" })),
    badge ? el("span", { class: "badge", "aria-hidden": "true", title: badge }) : null
  );
  add(nav, tile("ask", "Ask", "PUM · a question", () => go("oracles", "yesno")));
  add(nav, tile("beat", "Beat", "PUM · the plot", () => openBeatSheet(scope), openBeat ? "A beat is waiting to be judged" : ""));
  add(nav, tile("scene", "Scene", "SUM · this scene", () => go("scene", "arc"), scope.openScene ? "A scene is open" : ""));
  return nav;
}

// The app's own key to its marks: a stranger never learned what the dot meant.
function dotKey(scope) {
  if (!openBeat && !scope.openScene) return null;
  return el("p", { class: "dot-key" },
    el("span", { class: "badge-key", "aria-hidden": "true" }),
    openBeat && scope.openScene ? " An orange dot means something is waiting there: a scene is open, and a beat waits to be judged."
      : openBeat ? " An orange dot means something is waiting there: a beat waits to be judged."
      : " An orange dot means something is waiting there: a scene is open.");
}

// The beat's two calls, in a sheet of their own — or, with a beat already on the
// table, the way back to it.
export function openBeatSheet(scope = store.currentScope()) {
  if (!scope) return;
  if (openBeat || isEnded(scope)) {
    const anchor = document.getElementById("beat-controls");
    if (anchor) anchor.scrollIntoView({ block: "start", behavior: "smooth" });
    else go("play", "track");
    return;
  }
  modal({
    title: "Call a plot beat",
    className: "sheet-beat",
    body: beatChooser(scope, { inSheet: true }),
    actions: [{ label: "Not now" }],
  });
}

// What the plot reaches for, one tap away without leaving the table.
function drawerChips(scope) {
  const game = store.activeGame();
  const fill = NODE_CATEGORIES.reduce((n, c) => n + (nodeSlots(scope, c.id) ? nodeFill(scope, c.id) : 0), 0);
  const row = el("nav", { class: "drawer-chips", "aria-label": "Drawers" });
  add(row, el("button", { class: "chip drawer-chip", "data-d": "nodes", onclick: () => nodesDrawer(scope) },
    `Plot nodes (${fill})`));
  add(row, el("button", { class: "chip drawer-chip", "data-d": "cast", onclick: () => castDrawer() },
    `Cast (${game ? game.cast.length : 0})`));
  add(row, el("button", { class: "chip drawer-chip", "data-d": "files", onclick: () => go("journal", "files") },
    `Files (${game ? game.files.length : 0})`));
  return row;
}

// Every list on one page, every slot a box (reported from play: "edit all the
// slots at one time… instead of one at a time"). Nothing is written until
// Save, and Save is one undo however many boxes changed.
function nodesDrawer(scope) {
  const body = el("div", { class: "drawer nodes-edit" });
  add(body, el("p", { class: "muted", text: "Write, change or clear any slot, then Save. Empty a box to remove that node." }));
  const boxes = [];
  for (const cat of NODE_CATEGORIES) {
    const slots = nodeSlots(scope, cat.id);
    if (!slots) continue;
    const list = nodeList(scope, cat.id);
    const name = categoryName(scope, cat.id);
    const lastWritten = list.reduce((n, t, i) => (t && t.trim() ? i + 1 : n), 0);
    add(body, el("h3", { class: "drawer-h", text: `${name} · ${nodeFill(scope, cat.id)}/${slots}` }));
    add(body, el("p", { class: "cite", text: `${cat.definition} e.g. ${cat.examples}` }));
    const rows = el("div", { class: "slot-edit" });
    const addRow = (i) => {
      const [lo, hi] = slotRange(i);
      const input = el("input", { type: "text", "aria-label": `${name}, slot ${lo}-${hi}`, placeholder: "Empty" });
      input.value = list[i] || "";
      boxes.push({ cat, i, input, was: list[i] || "" });
      add(rows, el("label", { class: "slot-row" }, el("span", { class: "node-idx", text: fmtRange(lo, hi) }), input));
    };
    // What is written, and one empty box to write in; more on request.
    let shown = Math.min(slots, lastWritten + 1);
    for (let i = 0; i < shown; i++) addRow(i);
    add(body, rows);
    if (shown < slots) {
      const more = el("button", {
        class: "btn small ghost", type: "button",
        onclick: () => { addRow(shown); shown += 1; boxes[boxes.length - 1].input.focus(); if (shown >= slots) more.remove(); },
      }, `+ Another slot in ${name}`);
      add(body, more);
    }
  }
  const save = () => {
    const changed = boxes.filter((b) => b.input.value.trim() !== b.was.trim());
    if (!changed.length) return;
    store.transact("Edit plot nodes", () => {
      for (const b of changed) store.setNode(b.cat.id, b.i, b.input.value.trim());
    });
    toast(`${changed.length} slot${changed.length === 1 ? "" : "s"} saved.`, { undo: true });
  };
  modal({
    title: "Plot nodes", className: "drawer-sheet", body,
    actions: [
      { label: "Save", primary: true, onClick: () => { save(); render(); } },
      // Leaving for the page keeps what was typed rather than dropping it.
      { label: "Open the page", onClick: () => { save(); go("journal", "nodes"); } },
      { label: "Cancel" },
    ],
  });
}

function castDrawer() {
  const game = store.activeGame();
  const body = el("div", { class: "drawer" });
  const cast = game ? game.cast : [];
  const pcs = game ? game.protagonists : [];
  add(body, el("p", { class: "muted", text: cast.length || pcs.length
    ? "Everyone in this story. Tap anyone to change their name, notes or traits."
    : "No one yet. Characters and places you meet in play gather here." }));
  const list = (items, onPick) => {
    const ul = el("div", { class: "drawer-list editable" });
    for (const c of items) {
      add(ul, el("button", {
        class: "drawer-item", "aria-label": `Edit ${c.name}`,
        onclick: () => { closeModal(); onPick(c); },
      }, el("span", null, el("strong", { text: c.name }), c.notes ? ` — ${c.notes}` : ""),
        el("span", { class: "drawer-pen", "aria-hidden": "true", text: "✎" })));
    }
    return ul;
  };
  if (pcs.length) { add(body, el("h3", { class: "drawer-h", text: "Protagonists" })); add(body, list(pcs, editProtagonist)); }
  if (cast.length) { add(body, el("h3", { class: "drawer-h", text: "Cast" })); add(body, list(cast, openCast)); }
  modal({
    title: "Cast", className: "drawer-sheet", body,
    actions: [
      { label: "Open the page", onClick: () => go("journal", "cast") },
      { label: "Close" },
    ],
  });
}

// PUM p.5's flowchart is a loop, and the loop crosses tabs: a scene opens, you
// ask, you call a beat, you confirm, you close. Without an onward route at each
// step the player drives the whole loop from the tab bar (§6.3.6, §6.3.9).
// How many boxes each scope had crossed when the track was last drawn, so the
// box crossed since then can be inked as it is drawn — and only that once.
const crossedSeen = new Map();

function trackCard(scope) {
  const sections = sectionsOf(scope);
  const sheet = plotSheet(scope.sheetId);
  const done = crossed(scope);
  const total = trackLength(scope);
  const before = crossedSeen.has(scope.id) ? crossedSeen.get(scope.id) : done;
  crossedSeen.set(scope.id, done);
  // Marked only while the page is on screen: a hidden document pauses animations.
  const justCrossed = done > before && document.visibilityState === "visible" ? done - 1 : -1;
  // A resolved track carries a seal; the one that resolved just now presses it.
  const resolved = isResolved(scope);
  const card = el("div", {
    class: `card track-card${resolved ? " sealed" : ""}${resolved && justCrossed === total - 1 ? " seal-fresh" : ""}`,
    "data-bot": "track", "data-bot-crossed": String(done), "data-bot-total": String(total),
    "data-bot-resolved": resolved ? "1" : "0", "data-bot-ended": isEnded(scope) ? "1" : "0",
    "data-bot-sheet": scope.sheetId,
  });
  // Settled on a timer, so nothing stays mid-stamp (see router's page turn).
  if (justCrossed >= 0) {
    cue(resolved && justCrossed === total - 1 ? "seal" : "cross");
    setTimeout(() => {
      card.classList.remove("seal-fresh");
      card.querySelectorAll(".track-box.just").forEach((b) => b.classList.remove("just"));
    }, 1000);
  }

  const here = currentSection(scope);
  add(card, el("div", { class: "card-head" },
    el("h2", { text: total ? "Plot track" : "No plot track" }),
    el("span", { class: "cite", text: total ? `${done}/${total}` : "no track" })
  ));

  if (!total) {
    add(card, el("p", { class: "muted", text: sheet && sheet.customizable
      ? "This sheet starts with no track. Add sections as the story finds its shape, or pre-draw them now."
      : "This sheet has no plot track — play beats freely and let the story end when you say it ends." }));
    if (sheet && sheet.customizable) {
      add(card, el("button", { class: "btn wide", onclick: () => addSectionDialog() }, "Add a track section"));
    }
    // Without a track there is no Threshold, so the only thing that can finish
    // this scope is you saying so. That makes the control mandatory here.
    add(card, endScopeRow(scope));
    return card;
  }

  const track = el("div", { class: "track" });
  let index = 0;
  for (const sec of sections) {
    const isCurrent = done < total && sectionOfBox(sections, done).section === sec;
    // Each act counts its own boxes, so "where am I in this act" is read off the road.
    const inSec = Math.max(0, Math.min(sec.boxes, done - index));
    const secEl = el("div", { class: `track-sec ${isCurrent ? "current" : ""}`.trim(), "data-sec": sec.name },
      el("div", { class: "track-sec-name" }, sec.name,
        sec.boxes > 1 ? el("span", { class: "sec-count", text: `${inSec}/${sec.boxes}` }) : null)
    );
    const boxes = el("div", { class: "track-boxes" });
    for (let i = 0; i < sec.boxes; i++) {
      const at = index++;
      const isDone = at < done;
      const isNext = at === done;
      const mark = scope.track.marks[String(at)];
      add(boxes, el("button", {
        "data-bot": "track-box", "data-bot-index": String(at), "data-bot-crossed": isDone ? "1" : "0", "data-bot-mark": mark || "",
        class: ["track-box", isDone ? "crossed" : "", isNext ? "next" : "", mark ? "marked" : "",
          at === justCrossed ? "just" : ""]
          .filter(Boolean).join(" "),
        "aria-label": `Box ${at + 1}${isDone ? ", crossed" : ""}${mark ? ", timed beat: " + mark : ""}`,
        onclick: () => boxDialog(at, isDone, mark),
      }, isDone ? "✕" : String(at + 1)));
    }
    add(secEl, boxes);
    add(track, secEl);
  }
  add(card, track);

  // The section names teach themselves, the way the beat card explains the kind
  // of proposal that came up — rather than leaving "Exposition" to be inferred.
  if (here && TRACK_SECTION_NOTES[here.name] && !isEnded(scope)) {
    add(card, el("p", { class: "muted" },
      el("strong", { text: here.name + ". " }),
      TRACK_SECTION_NOTES[here.name]
    ));
  }

  // What the boxes are for, and how a beat reaches them — said under the track
  // itself, where "2/11" otherwise stood with nothing to say what it counts.
  // Said until the first box is crossed; after that the track has taught it.
  if (!isEnded(scope) && done === 0) {
    add(card, el("p", { class: "track-caption", text: TRACK_CAPTION.replace("{n}", String(total)) }));
  } else if (!isEnded(scope) && done > 0) {
    // A red ✕ read as an error or a delete button (comprehension test,
    // 2026-12-25); it is how a paper plot sheet crosses a box.
    add(card, el("p", { class: "track-caption", text: TRACK_KEY }));
  }

  if (isEnded(scope)) {
    add(card, el("p", { class: "muted" },
      el("strong", { text: isResolved(scope) ? "This storyline has resolved. " : "This storyline is finished. " }),
      isResolved(scope)
        ? "The track is full — bring the thread to its end, then start a new plot sheet for what comes next."
        : "You called it, with boxes still empty. That is yours to call — start a new plot sheet, or reopen this one."
    ));
  }

  // The track's own permissions are used now and then, not every beat, so they
  // fold under one line rather than standing level with the track. Still
  // controls, not sentences (PUM p.9).
  const opts = el("details", { class: "rows-fold track-opts" }, el("summary", null, "Track options"));
  const row = el("div", { class: "btn-row" });
  add(row, el("button", {
    class: "btn small", disabled: done >= total || undefined,
    onclick: () => voluntaryAdvance(),
  }, "Advance without a beat"));
  add(row, el("button", {
    class: "btn small", disabled: done === 0 || undefined,
    onclick: () => { store.uncrossBox(); toast("Stepped the track back.", { undo: true }); render(); },
  }, "Step back"));
  if (sheet && sheet.customizable) {
    add(row, el("button", { class: "btn small", onclick: () => customizeDialog(scope) }, "Customize"));
  }
  add(opts, row);
  // A finished storyline offers what finishing leaves (reopen, or end it by
  // hand); advancing and stepping back fold away under Track options.
  if (isEnded(scope)) { add(card, endScopeRow(scope)); add(card, opts); return card; }
  add(opts, endScopeRow(scope));
  add(card, opts);
  return card;
}

// How the track and the beats fit, as five stations. It folds with the notes.
function trackLoopFold() {
  const ol = el("ol", { class: "track-loop" });
  for (const st of TRACK_LOOP) {
    add(ol, el("li", null, el("strong", { text: st.k }), el("span", { text: st.text })));
  }
  return noteFold("How the track and beats fit", el("div", { class: "body" }, ol), "loop-fold");
}

// The beat, called on the track it would cross: the two calls, or the beat
// already on the table. Anchored so the coach's "go to the beat" can scroll
// here rather than navigating to the screen it is already on.
function beatArea(scope) {
  const beats = openBeat ? beatCard(scope) : beatChooser(scope);
  beats.id = "beat-controls";
  return beats;
}

// The beat waiting on the table, drawn inside the open scene, so a beat called
// from the scene is read and judged there (the stranger playtest: leaving the
// scene for the Table read as the scene having closed). Same card, same gate.
export function beatInScene(scope) {
  return openBeat ? beatArea(scope) : null;
}

// Permission: a scope ends when you say it ends. The track is one way to get
// there; it is not the only one, and on a trackless sheet it is not available
// at all. Reversible, because calling it early is a judgement, not a mistake.
function endScopeRow(scope) {
  const row = el("div", { class: "btn-row" });
  if (scope.closedAt) {
    add(row, el("button", {
      class: "btn small",
      onclick: () => store.transact("Reopen the plot scope", () => {
        store.setScopeClosed(false);
        store.addJournal({ kind: "track", title: "Plot scope reopened", detail: scope.name });
        toast("Reopened — play on.", { undo: true });
        render();
      }),
    }, "Reopen this storyline"));
    return row;
  }
  add(row, el("button", {
    class: "btn small",
    onclick: () => confirmModal({
      title: `End "${scope.name}"?`,
      message: hasTrack(scope)
        ? `The track stands at ${crossed(scope)}/${trackLength(scope)}. PUM lets you end a storyline (a plot scope) whenever you judge the thread told — the empty boxes are not a debt. Nothing is deleted, and you can reopen it.`
        : "This sheet has no track, so this is how it finishes: when you say the story is told. Nothing is deleted, and you can reopen it.",
      confirmLabel: "End the storyline",
      onConfirm: () => store.transact("End the plot scope", () => {
        store.setScopeClosed(true);
        store.addJournal({
          kind: "track", title: "Plot scope ended",
          detail: hasTrack(scope)
            ? `${scope.name} — called finished at ${crossed(scope)}/${trackLength(scope)}`
            : `${scope.name} — called finished`,
        });
        announce("Plot scope ended.");
        // Ending by hand offers the ending first, as a full track does: the
        // careful beginner had to press Stay here and hunt for it
        // (comprehension test, 2026-12-25).
        const written = ((store.activeGame() || {}).journal || []).some((e) => e.kind === "ending" && e.scopeId === scope.id);
        modal({
          title: "The storyline is finished",
          body: el("p", { text: written
            ? "That thread is told. Start a new plot sheet for whatever comes next — this one stays in the library as a record."
            : "That thread is told. Write how it ended in a few lines; then start a new plot sheet for whatever comes next — this one stays in the library as a record." }),
          actions: [
            ...(written ? [] : [{ label: "Write how it ended", primary: true, onClick: () => endingDialog(store.activeGame(), store.currentScope()) }]),
            { label: "Start another plot sheet", primary: written, onClick: () => go("more", "home") },
            { label: "Stay here", onClick: () => render() },
          ],
        });
      }),
    }),
  }, "End this storyline"));
  return row;
}

// The Customized sheet's own permissions (PUM p.9): grow the track as you play,
// and fill the Random Prompt column with a list of your own.
function customizeDialog(scope) {
  const sections = sectionsOf(scope);
  const body = el("div");
  add(body, el("p", { class: "muted", text: "Pre-design the track to match an expected structure, or build it up as you go from what actually happens." }));

  if (sections.length) {
    const list = el("div", { class: "card" });
    add(list, el("h3", { text: "Sections" }));
    sections.forEach((sec, i) => {
      add(list, el("div", { class: "node-row" },
        el("span", { class: "node-txt", text: `${sec.name} — ${sec.boxes} box${sec.boxes === 1 ? "" : "es"}` }),
        el("button", {
          class: "btn small", "aria-label": `Add a box to ${sec.name}`,
          onclick: () => { store.addTrackBox(i); closeModal(); customizeDialog(store.currentScope()); render(); },
        }, "+ box"),
        el("button", {
          class: "btn small ghost", "aria-label": `Remove ${sec.name}`,
          onclick: () => {
            closeModal();
            confirmModal({
              title: `Remove "${sec.name}"?`,
              message: `Its ${sec.boxes} box${sec.boxes === 1 ? "" : "es"} go with it, and the track steps back if you had crossed past them.`,
              confirmLabel: "Remove", danger: true,
              onConfirm: () => { store.removeTrackSection(i); render(); },
            });
          },
        }, "Remove")
      ));
    });
    add(body, list);
  }

  modal({
    title: "Customize this sheet",
    body,
    actions: [
      { label: "Add a section", primary: true, onClick: () => { closeModal(); addSectionDialog(); return true; } },
      { label: "Edit the prompt column", onClick: () => { closeModal(); promptColumnDialog(scope); return true; } },
      { label: "Done" },
    ],
  });
}

function promptColumnDialog(scope) {
  const sheet = plotSheet(scope.sheetId);
  const current = scope.customPrompts || sheet.prompts;
  const rows = [];
  const body = el("div");
  add(body, el("p", { class: "muted", text: "Ten entries, one per d10 face. A social game wants more characters; an action game wants more challenges. Pick what each face reaches." }));

  const OPTIONS = [
    ["A", "Complication (A)"], ["B", "Catalyst (B)"], ["C", "Challenge (C)"], ["D", "Situation (D)"],
  ];
  for (let i = 0; i < 10; i++) {
    const sel = el("select", { "aria-label": `Face ${i + 1}` });
    for (const [letter, label] of OPTIONS) {
      add(sel, el("option", { value: "event:" + letter }, label));
    }
    for (const cat of NODE_CATEGORIES) {
      if (cat.custom && !customListName(scope, cat.id)) continue;
      add(sel, el("option", { value: "node:" + cat.id }, categoryName(scope, cat.id)));
    }
    const cur = current[i];
    sel.value = cur ? (cur.event ? "event:" + cur.event : "node:" + cur.node) : "event:A";
    rows.push(sel);
    add(body, el("div", { class: "node-row" },
      el("span", { class: "node-idx", text: String(i + 1) }),
      sel
    ));
  }

  modal({
    title: "Your prompt column",
    body,
    actions: [
      {
        label: "Save the column", primary: true,
        onClick: () => {
          const column = rows.map((sel) => {
            const [kind, id] = sel.value.split(":");
            if (kind === "event") {
              const t = abcdLabel(id);
              return { label: t, event: id };
            }
            return { label: categoryName(scope, id), node: id };
          });
          store.setCustomPrompts(column);
          toast("Column saved — that is what the app will roll.", { undo: true });
          render();
        },
      },
      {
        label: "Reset to the standard column",
        onClick: () => { store.setCustomPrompts(null); toast("Back to the printed column.", { undo: true }); render(); },
      },
      { label: "Cancel" },
    ],
  });
}

function abcdLabel(letter) {
  const t = abcd(letter);
  return t ? `${t.name} (${letter})` : letter;
}

// The journal already records what crossed each box ("Track 3/11"), so a
// crossed box can say which beat it was — a view of the record, not a new one.
function crossedBy(scope, index) {
  const game = store.activeGame();
  if (!game) return null;
  const tag = `Track ${index + 1}/`;
  for (let i = game.journal.length - 1; i >= 0; i--) {
    const e = game.journal[i];
    if (e.kind === "track" && e.scopeId === scope.id && String(e.detail || "").startsWith(tag)) return e;
  }
  return null;
}

function boxDialog(index, isDone, mark) {
  const scope = store.currentScope();
  const by = isDone && scope ? crossedBy(scope, index) : null;
  modal({
    title: `Box ${index + 1}`,
    body: el("div", null,
      el("p", { class: "muted", text: isDone ? "This box is crossed." : "This box is still empty." }),
      by ? el("p", { class: "box-by" }, el("strong", { text: by.title })) : null,
      mark ? el("p", null, el("strong", { text: "Timed beat: " }), mark) : null,
      el("p", { class: "muted", text: "Mark a box with an event you know is coming. When play reaches it, the event unfolds and counts as a random prompt." })
    ),
    actions: [
      {
        label: mark ? "Edit the timed beat" : "Mark a timed beat", primary: true,
        onClick: () => {
          closeModal();
          promptModal({
            title: "Timed plot beat",
            label: "What is waiting at this box?",
            inspire: "timed-beat",
            value: mark || "",
            hint: "A zombie horde, a siege, a power awakening. You still won't know the circumstances.",
            onSubmit: (v) => { store.setMark(index, v); render(); },
          });
          return true;
        },
      },
      mark ? {
        label: "Clear the mark",
        onClick: () => { store.setMark(index, ""); render(); },
      } : null,
      { label: "Close" },
    ].filter(Boolean),
  });
}

function addSectionDialog() {
  const name = el("input", { type: "text", placeholder: "Part 1" });
  const boxes = el("input", { type: "number", value: "3", min: "1", max: "20" });
  modal({
    title: "Add a track section",
    body: el("div", null,
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Section name" }), name),
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Boxes" }), boxes),
      el("p", { class: "muted", text: "More boxes means more beats — and more of the universe pushing back before this thread resolves." })
    ),
    actions: [
      {
        label: "Add", primary: true,
        onClick: () => {
          store.addTrackSection(name.value.trim(), parseInt(boxes.value, 10) || 1);
          render();
        },
      },
      { label: "Cancel" },
    ],
  });
}

function voluntaryAdvance() {
  confirmModal({
    title: "Advance without a beat",
    message: "PUM allows this when an event is exceptionally impactful. It is recommended that such moments be combined with a beat's randomness — but from time to time this is fine.",
    confirmLabel: "Cross the next box",
    onConfirm: () => store.transact("Advance track (no beat)", () => {
      const out = store.confirmBeat({ voluntary: true });
      reportAdvance(out, "Advanced without a beat");
    }),
  });
}

function reportAdvance(out, title) {
  if (!out) return;
  store.addJournal({
    kind: "track", title,
    detail: `Track ${out.crossed}/${out.total}${out.resolved ? " — the scope resolved" : ""}`,
  });
  announce(`Track ${out.crossed} of ${out.total}`);
  if (out.mark) {
    // A timed beat fires on arrival, once (PUM p.9).
    modal({
      title: "A timed plot beat fires",
      body: el("div", null,
        el("p", null, el("strong", { text: out.mark })),
        el("p", { class: "muted", text: "You marked this box for an event you knew was coming. It counts as a random prompt. You still don't know the circumstances, so it may yet surprise you." })
      ),
      actions: [{ label: "Play it", primary: true, onClick: () => render() }],
    });
    store.addJournal({ kind: "timed", title: "Timed plot beat", detail: out.mark });
  } else if (out.resolved) {
    modal({
      title: "The storyline has resolved",
      body: el("p", { text: "The track is full. Bring this thread to its end — then start a new plot sheet for whatever comes next." }),
      // Ending first, next sheet after: the primary used to skip the ending
      // and go straight to a new plot sheet, so the storyline just stopped.
      actions: [
        { label: "Write how it ended", primary: true, onClick: () => endingDialog(store.activeGame(), store.currentScope()) },
        { label: "Start another plot sheet", onClick: () => go("more", "home") },
        { label: "Stay here" },
      ],
    });
  } else {
    toast(`Track ${out.crossed}/${out.total}`, { undo: true });
  }
  render();
}

// --- beats -----------------------------------------------------------------
function beatChooser(scope, { inSheet = false } = {}) {
  const wrap = el("div", { class: "beat-call" });
  // From the sheet, a call closes it before the beat card is drawn.
  const call = (fn) => () => { if (inSheet) closeModal(); fn(scope); };
  add(wrap, el("div", { class: "beat-call-head" },
    el("span", { class: "label", text: "Call a plot beat" }),
    el("span", { class: "muted", text: "A proposal twists an idea you already have. A prompt tells you what happens when you don't." })
  ));
  // The pinned bar already carries the primary, and carried the same label:
  // "Random prompt" appeared twice on one screen, both in accent. These are the
  // same two actions spelled out, so they read as the explanation, not the call.
  add(wrap, el("div", { class: "beat-calls" },
    el("button", { class: "btn beat-pick pick-proposal", "aria-label": "Modified proposal", "data-rule": "beat-triggers", onclick: call(doProposal) },
      el("strong", { text: "Modified proposal" }), el("small", { text: "I know roughly what happens next" })),
    // In the sheet the dialog is its own screen and needs its one orange call;
    // on the Table the docked bar carries it, so the card's pair stay plain.
    el("button", { class: `btn beat-pick pick-prompt${inSheet ? " primary" : ""}`, "aria-label": "Random prompt", "data-rule": "beat-triggers", onclick: call(doPrompt) },
      el("strong", { text: "Random prompt" }), el("small", { text: "I don't know what happens next" }))
  ));
  add(wrap, triggersFold());
  if (scope.lastBeat) {
    add(wrap, el("p", { class: "cite", text: `Last beat: ${scope.lastBeat.text}` }));
  }
  return wrap;
}

function doProposal(scope) {
  const r = rollProposal();
  openBeat = { ...r, journalId: null };
  const entry = journalRoll(r, {
    kind: "beat", title: `Modified proposal — ${r.text}`, detail: diceText(r.dice),
  });
  openBeat.journalId = entry.id;
  persistBeat();
  announce(`Modified proposal: ${r.text}`);
  render();
}

function doPrompt(scope, opts = {}) {
  const r = rollPrompt(scope, opts);
  openBeat = { ...r, journalId: null };
  const detailBits = [r.text];
  if (r.event) detailBits.push(`${r.event.name} ${r.event.roll}: ${r.event.text}`);
  if (r.node && r.node.text) detailBits.push(`Node: ${r.node.text}`);
  if (r.node && r.node.empty) detailBits.push("Node slot empty — add, choose, or reroll");
  const entry = journalRoll(r, {
    kind: "beat", title: `Random prompt — ${r.text}`, detail: detailBits.join(" · "),
  });
  openBeat.journalId = entry.id;
  persistBeat();
  announce(`Random prompt: ${r.text}`);
  render();
}

function beatCard(scope) {
  const b = openBeat;
  const isProposal = b.beatType === "proposal";
  const extra = el("div");

  if (b.event) {
    add(extra, el("div", { class: "strip" },
      el("div", { class: "strip-k", text: `${b.event.letter} · ${b.event.name} — rolled ${b.event.roll}` }),
      el("div", { text: b.event.text }),
      el("div", { class: "muted", text: b.event.blurb })
    ));
  }

  if (b.node) add(extra, nodeBlock(scope, b));

  if (b.repeat) {
    // Permission: re-roll a repeat. Flagged, never forced (PUM p.9).
    add(extra, el("div", { class: "strip" },
      el("div", { class: "strip-k", text: "Same as last time" }),
      el("div", { text: "You may re-roll a repeated beat to promote variety — or keep it, if a repeat is exactly right." }),
      el("button", {
        class: "btn small", onclick: () => isProposal ? doProposal(scope) : doPrompt(scope),
      }, "Re-roll the beat")
    ));
  }

  // The gate (PUM p.9, p.11), printed where the beat is: read it, play it out,
  // then judge it. The two answers sit under the third step, so the order on
  // the card is the order of play — a Confirm directly under the roll invited
  // crossing a box before anything had happened.
  const steps = el("ol", { class: "beat-steps" });
  BEAT_STEPS.forEach((t, i) => add(steps, el("li", { text: t, class: i === 2 ? "judge" : null })));
  add(extra, steps);
  const answer = el("div", { class: "btn-row beat-answer" });
  // The judgement lands under the finger that called the beat, so a double tap
  // on the Beat sheet's call would cross a box on a beat nobody had read (F-114,
  // found by the play bots' impatient tapper). The browser counts that second
  // tap as click 2; a judgement is never a double tap, so it is ignored.
  const tooSoon = (e) => !!(e && e.detail > 1);
  // The two answers carry equal weight: an orange "It mattered" was pressed
  // before the beat was played out — the colour skipped the judgement the
  // book leaves to the player (comprehension test, 2026-12-25).
  if (hasTrack(scope) && !isEnded(scope)) {
    add(answer, el("button", {
      class: "btn judge-btn",
      onclick: (e) => !tooSoon(e) && store.transact("Confirm beat", () => {
        const out = store.confirmBeat({ label: b.text });
        openBeat = null;
        store.markBeat({ key: b.key, text: b.text, open: false, journalId: b.journalId, node: b.node });
        reportAdvance(out, `Beat confirmed — ${b.text}`);
      }),
    }, "It mattered — cross a box"));
  }
  add(answer, el("button", {
    class: "btn judge-btn",
    onclick: (e) => !tooSoon(e) && store.transact("Beat played, track unchanged", () => {
      openBeat = null;
      store.markBeat({ key: b.key, text: b.text, open: false, journalId: b.journalId, node: b.node });
      store.addJournal({
        kind: "beat", title: "Beat played, track unchanged", detail: b.text, linkedTo: b.journalId,
      });
      toast(hasTrack(scope) ? "The track stays where it is." : "Noted in the journal.", { undo: true });
      render();
    }),
  }, hasTrack(scope) ? "It didn't matter" : "Played it"));
  add(extra, answer);

  const actions = [];
  actions.push({
    label: "Re-roll",
    onClick: () => isProposal ? doProposal(scope) : doPrompt(scope),
  });
  actions.push({
    label: "Add a note",
    onClick: () => promptModal({
      // no-inspire: a note records the beat you just played.
      title: "Note this beat",
      label: "What happened?",
      multiline: true,
      onSubmit: (v) => { if (v) store.updateJournal(b.journalId, { note: v }); toast("Noted."); render(); },
    }),
  });

  return resultCard({
    variant: "card",
    bot: b,
    onKeep: keepCard(b.journalId),
    note: ((store.activeGame() || {}).journal || []).find((e) => e.id === b.journalId)?.note || "",
    kind: isProposal ? "Modified proposal" : "Random prompt",
    answer: b.text,
    second: isProposal
      ? proposalNote(b.roll)
      : (b.prompt && b.prompt.node ? PROMPT_NOTES[b.prompt.node] : null),
    dice: b.dice,
    extra,
    actions,
  });
}

// The node line on a beat card: the three Permissions, as three buttons.
function nodeBlock(scope, beat) {
  const n = beat.node;
  const cat = nodeCategory(n.categoryId);
  const wrap = el("div", { class: "strip" });
  add(wrap, el("div", { class: "strip-k", text: `${categoryName(scope, n.categoryId)}${n.die ? ` — 1d${n.die}` : ""}` }));

  if (n.unavailable) {
    if (n.reason === "not-on-this-sheet") return unprintedListBlock(scope, wrap, n, cat, beat);
    if (n.reason === "unnamed-list") {
      add(wrap, el("div", { text: "A face of your prompt column points at a list of your own that has no name yet — so it has no slots." }));
      add(wrap, el("button", {
        class: "btn small",
        onclick: () => promptModal({
          // no-inspire: a list's name is a category you choose, not fiction.
          title: "Name your list", label: "What is this list of?",
          hint: "Factions, rumours, omens, debts owed — whatever this game keeps reaching for.",
          onSubmit: (v) => {
            if (!v) return;
            store.setCustomListName(n.categoryId, v);
            openBeat.node = invokeNode(store.currentScope(), n.categoryId);
            persistBeat();
            render();
          },
        }),
      }, "Name it and roll"));
      return wrap;
    }
    add(wrap, el("div", { text: "This sheet carries no plot nodes. Read the prompt as a free invitation, or switch to a sheet that does." }));
    return wrap;
  }

  if (!n.empty) {
    add(wrap, el("div", null, el("strong", { text: n.text })));
    if (n.chosen) add(wrap, el("div", { class: "cite", text: "Chosen deliberately — no die rolled" }));
    else add(wrap, el("div", { class: "cite", text: `The second die (${n.rolls[n.rolls.length - 1]}) picked entry ${n.slot + 1} in this list${n.forced ? " — left to destiny" : ""}` }));
    return wrap;
  }

  // Which die did what, and what an empty entry means, in words (comprehension
  // test, 2026-12-25): "Rolled 10 → empty slot 5" read as an error.
  add(wrap, el("div", { text: `Entry ${n.slot + 1} of this list is empty. Write one, pick one you have, or roll again.` }));
  add(wrap, el("div", { class: "cite", text: `The first die picked the prompt; the second (${n.rolls[n.rolls.length - 1]}) picked entry ${n.slot + 1} in this list` }));
  const row = el("div", { class: "btn-row" });
  add(row, el("button", {
    class: "btn small",
    onclick: () => addNewNodeDialog(scope, n, beat),
  }, "Add new"));
  add(row, el("button", {
    class: "btn small", onclick: () => chooseNodeDialog(scope, n, beat),
  }, "Choose"));
  add(row, el("button", {
    class: "btn small",
    onclick: () => {
      openBeat.node = invokeNode(scope, n.categoryId);
      persistBeat();
      render();
    },
  }, "Reroll"));
  // The Compulsion: reroll until an entry comes up (PUM p.6).
  add(row, el("button", {
    class: "btn small",
    onclick: () => {
      const forced = invokeNode(scope, n.categoryId, { force: true });
      if (forced.empty) { toast("This list is still empty — write a node first."); return; }
      openBeat.node = forced;
      persistBeat();
      render();
    },
  }, "Leave it to destiny"));
  add(wrap, row);
  add(wrap, el("div", { class: "cite", text: "Leave it to destiny rolls again and again until an entry you have written comes up." }));
  return wrap;
}

// The all-in-one sheets print four node lists but their prompt column still
// reaches for a notable character and an interesting location (PUM p.14). With
// no list to roll on, the prompt is exactly what it says: bring one in, or
// recall one you have already met. The cast is where those live.
function unprintedListBlock(scope, wrap, n, cat, beat) {
  const kind = n.categoryId === "locations" ? "location" : "character";
  const game = store.activeGame();
  const known = game ? game.cast.filter((c) => c.kind === kind) : [];
  const sheet = plotSheet(scope.sheetId);
  // The extension-sheet detail (which sheets print this list) is reference,
  // not play; it lives in the rules library, not on the card mid-beat.
  add(wrap, el("div", { text: `${sheet ? sheet.name : "This sheet"} has no list for this, so the prompt stands on its own: make up a new one, or pick one you have already met.` }));

  const row = el("div", { class: "btn-row" });
  const keep = (name, notes = "") => {
    store.addCast(kind, name, notes);
    openBeat.node = { ...n, unavailable: false, empty: false, text: name, chosen: true, slot: -1 };
    persistBeat();
    store.addJournal({
      kind: "node", title: kind === "location" ? "Location brought in" : "Character brought in",
      detail: name, linkedTo: beat.journalId,
    });
    render();
  };

  add(row, el("button", {
    class: "btn small",
    onclick: () => promptModal({
      // no-inspire: the name is yours; the rolled concept lands in the notes.
      title: kind === "location" ? "An interesting location" : "A notable character",
      label: "Name",
      hint: "Whoever the moment asks for. They are kept in the cast so you can reach for them again.",
      notes: {
        label: kind === "location" ? "Notes — what it is, what it holds" : "Notes — who they are, what they want",
        inspire: n.categoryId,
      },
      onSubmit: (v, notes) => { if (v) keep(v, notes); },
    }),
  }, "Make up a new one"));

  if (known.length) {
    add(row, el("button", {
      class: "btn small",
      onclick: () => {
        const body = el("div");
        for (const c of known) {
          add(body, el("button", {
            class: "btn wide",
            onclick: () => {
              closeModal();
              openBeat.node = { ...n, unavailable: false, empty: false, text: c.name, chosen: true, slot: -1 };
              persistBeat();
              store.addJournal({ kind: "node", title: "Recalled from the cast", detail: c.name, linkedTo: beat.journalId });
              render();
            },
          }, c.name));
        }
        modal({ title: kind === "location" ? "Recall a location" : "Recall a character", body, actions: [{ label: "Cancel" }] });
      },
    }, `Pick from your cast (${known.length})`));
  }

  // The roll lives inside the naming dialog now — one dialog, not two.
  add(wrap, row);
  return wrap;
}

// "Add new" on an empty slot: the Conversion — what you invent here becomes a
// permanent entry in the list (PUM p.6).
function addNewNodeDialog(scope, n, beat) {
  const name = categoryName(scope, n.categoryId);
  promptModal({
    title: "Add a new plot node",
    label: name || "New node",
    inspire: n.categoryId,
    hint: "Something new or unexpected at this point. It becomes a permanent entry in this list.",
    onSubmit: (v) => {
      if (!v) return;
      const slots = nodeSlots(scope, n.categoryId);
      const at = store.writeNodeToFirstEmpty(n.categoryId, v, slots);
      openBeat.node = { ...n, text: v, empty: false, slot: at >= 0 ? at : n.slot };
      persistBeat();
      store.addJournal({ kind: "node", title: "Plot node invented", detail: `${name}: ${v}`, linkedTo: beat.journalId });
      render();
    },
  });
}

function chooseNodeDialog(scope, n, beat) {
  const name = categoryName(scope, n.categoryId);
  const list = nodeList(scope, n.categoryId);
  const body = el("div");
  const written = list.map((t, i) => ({ t, i })).filter((x) => x.t && x.t.trim());
  if (!written.length) {
    // It used to say "Add a new node instead" and offer only Cancel — a
    // capability named with no way to take it. The way is now the dialog's
    // own primary action.
    add(body, el("p", { class: "muted", text: "Nothing is written in this list yet, so there is nothing to choose. Add a new node instead." }));
    modal({ title: `Choose from ${name}`, body, actions: [
      { label: "Add a new node", primary: true, onClick: () => addNewNodeDialog(scope, n, beat) },
      { label: "Cancel" },
    ] });
    return;
  }
  for (const { t, i } of written) {
    add(body, el("button", {
      class: "btn wide", onclick: () => {
        closeModal();
        openBeat.node = invokeNode(scope, n.categoryId, { chosen: i });
        persistBeat();
        store.addJournal({ kind: "node", title: "Plot node chosen", detail: t, linkedTo: beat.journalId });
        render();
      },
    }, t));
  }
  modal({ title: `Choose from ${name}`, body, actions: [{ label: "Cancel" }] });
}

// PUM p.28's cheat sheet, folded under the two calls it chooses between.
function triggersFold() {
  const fold = el("details", { class: "rows-fold" }, el("summary", null, "When to call which"));
  const body = el("div", { class: "body" });
  for (const key of ["proposal", "prompt"]) {
    const t = BEAT_TRIGGERS[key];
    add(body, el("p", null, el("strong", { text: t.name })));
    const ul = el("ul");
    for (const item of t.items) add(ul, el("li", { text: item }));
    add(body, ul);
  }
  add(body, el("p", { class: "cite", text: "PUM p.28" }));
  add(fold, body);
  return fold;
}

// ---------------------------------------------------------------------------
// Plot nodes
// ---------------------------------------------------------------------------
export function renderNodes(host, scope) {
  const sheet = plotSheet(scope.sheetId);
  add(host, el("h1", { text: "Plot nodes" }));
  add(host, el("p", { class: "lede", text: "What a random prompt can reach into." }));
  add(host, explain([
    "Plot nodes are your game's own content — the things a random prompt can reach into. Write them at the start and keep them alive as you play.",
    "The die above each list is the one the app will roll: 1d10 while a list is less than half full, 1d20 from the halfway entry on.",
  ], "nodes", openRule));

  if (!sheet || sheet.nodeSlots === 0) {
    add(host, emptyState(
      "This sheet has no plot nodes",
      `${sheet ? sheet.name : "This sheet"} plays lightweight: its prompt column reaches only the random events. Switch to another sheet if you want nodes.`,
      { label: "Back to the track", onClick: () => go("play", "track") }
    ));
    return;
  }

  add(host, el("button", { class: "btn wide", onclick: () => nodesDrawer(scope) }, "Edit all nodes"));
  for (const cat of NODE_CATEGORIES) {
    const slots = nodeSlots(scope, cat.id);
    if (slots === 0) continue;
    if (cat.expanded && !sheet.expandedNodes) continue;
    add(host, nodeCard(scope, cat, slots));
  }

  // The extension sheet prints two blank, player-named lists (PUM p.27).
  if (sheet.expandedNodes) {
    const unused = NODE_CATEGORIES.filter((c) => c.custom && !customListName(scope, c.id));
    if (unused.length) {
      const card = el("div", { class: "card" });
      add(card, el("h3", { text: "A list of your own" }));
      add(card, el("p", { class: "muted", text: `The plot-node extension sheet carries two blank lists for whatever this game needs that the four base categories do not cover. ${unused.length} still unused.` }));
      add(card, el("button", {
        class: "btn wide",
        onclick: () => promptModal({
          // no-inspire: as above.
          title: "Name your list",
          label: "What is this list of?",
          hint: "Factions, rumours, omens, debts owed, ship systems — whatever your game keeps reaching for.",
          onSubmit: (v) => {
            if (!v) return;
            store.setCustomListName(unused[0].id, v);
            store.addJournal({ kind: "prep", title: "New plot node list", detail: v });
            render();
          },
        }),
      }, "Add a plot node list"));
      add(card, el("p", { class: "cite", text: "PUM p.27 — point a face of the Random Prompt column at it on a Customized sheet." }));
      add(host, card);
    }
  }
}

function nodeCard(scope, cat, slots) {
  const list = nodeList(scope, cat.id);
  const fill = nodeFill(scope, cat.id);
  const dieSize = nodeDie(scope, cat.id);
  const card = el("div", { class: "card node-card", "data-cat": cat.custom ? "custom" : cat.id,
    "data-bot": "node-list", "data-bot-cat": cat.id, "data-bot-die": String(dieSize),
    "data-bot-fill": String(fill), "data-bot-slots": String(slots) });
  // The first four written entries, plus one empty slot to write in. The rest
  // are one tap away; the die still rolls across all of them, which the pill
  // already says, and "Roll this list" reaches the hidden ones too.
  //
  // Measured: a full eight-list sheet showed every written entry, and every
  // written entry carries its own Invoke — 89 controls over five screens, the
  // second-tallest screen in the app. Four is what fits in a glance and what
  // prep already shows while a list is being written.
  // Everything written, and one empty slot to write in. The card grows as the
  // list does, so nothing sits behind a "show all".
  const lastWritten = list.reduce((n, t, i) => (t && t.trim() ? i + 1 : n), 0);
  const shown = Math.min(slots, lastWritten + 1);

  add(card, el("div", { class: "card-head" },
    el("h3", { text: categoryName(scope, cat.id) }),
    el("span", { class: "pill on", text: `1d${dieSize}` }),
    el("span", { class: "cite", text: `${fill}/${slots}` })
  ));
  // PUM p.9 lets you reach for a whole list on purpose — world elements while
  // travelling, a pending question when the PCs have earned an answer — and the
  // book allows it "rolled or chosen". Choosing is the Invoke button on a row;
  // this is the rolled half. It shares one line with the die it rolls and the
  // fold saying what the list is for.
  add(card, el("div", { class: "node-tools" },
    el("details", { class: "rows-fold" },
      el("summary", null, "What goes in here"),
      el("div", { class: "body" },
        el("p", { text: cat.definition }),
        el("p", { class: "muted", text: "e.g. " + cat.examples })
      )
    ),
    el("button", {
      class: "btn small",
      "aria-label": `Roll this list — 1d${dieSize} on ${categoryName(scope, cat.id)}`,
      onclick: () => invokeListDeliberately(scope, cat),
    }, "Roll this list")
  ));

  if (cat.custom) {
    add(card, el("div", { class: "btn-row" },
      el("button", {
        class: "btn small ghost",
        onclick: () => promptModal({
          // no-inspire: as above.
          title: "Rename this list", label: "Name", value: customListName(scope, cat.id),
          onSubmit: (v) => { if (v) { store.setCustomListName(cat.id, v); render(); } },
        }),
      }, "Rename"),
      el("button", {
        class: "btn small ghost",
        onclick: () => confirmModal({
          title: `Remove "${categoryName(scope, cat.id)}"?`,
          message: `The list and its ${fill} entr${fill === 1 ? "y" : "ies"} are deleted, and any prompt face pointing at it falls back to the printed column. This can be undone once from Settings.`,
          confirmLabel: "Remove the list", danger: true,
          onConfirm: () => { store.setCustomListName(cat.id, ""); render(); },
        }),
      }, "Remove")
    ));
  }

  const listEl = el("div", { class: "node-list" });
  for (let i = 0; i < shown; i++) {
    const [lo, hi] = slotRange(i);
    const text = list[i] || "";
    add(listEl, el("div", { class: "node-row" },
      el("span", { class: "node-idx", text: fmtRange(lo, hi) }),
      // An empty slot is a button that says what it does. It used to carry the
      // beat card's "Add new, choose, or reroll" in faint italics and the
      // empty-state class, which padded it into a blank box that read as
      // nothing to press (reported from play: "can't change these").
      // A written one opens its two moves — invoke it, or change it — rather
      // than standing beside two buttons of its own on every row.
      el("button", {
        class: `node-txt ${text ? "" : "blank"} btn ghost`.trim(),
        "data-bot": "node-slot", "data-bot-cat": cat.id, "data-bot-slot": String(i),
        "aria-label": text ? `${text} — invoke or edit` : `Write a node in slot ${lo}-${hi}`,
        onclick: () => text ? nodeMenu(scope, cat, i, text) : editSlotDialog(scope, cat, i, text),
      }, text || "+ Write a node")
    ));
  }
  add(card, listEl);
  return card;
}

// A written node's two moves: invoke it on purpose (PUM p.9), or change it.
function nodeMenu(scope, cat, i, text) {
  modal({
    title: text,
    className: "node-menu",
    body: el("div", null,
      el("p", { text: "Invoke brings this node in deliberately as a beat, with no die rolled (PUM p.9). Edit changes or removes it." }),
      el("p", { class: "cite", text: `${categoryName(scope, cat.id)} · slot ${fmtRange(...slotRange(i))}` })),
    actions: [
      { label: "Invoke", primary: true, onClick: () => { closeModal(); invokeDeliberately(scope, cat, i, text); return true; } },
      { label: "Edit", onClick: () => { closeModal(); editSlotDialog(scope, cat, i, text); return true; } },
      { label: "Cancel" },
    ],
  });
}

// One slot of a plot-node list, written, rewritten or taken out. The same
// dialog serves the Plot nodes page and the Table's drawer, so a node can be
// changed wherever it is seen — written in prep is not written in stone.
function editSlotDialog(scope, cat, i, text) {
  const [lo, hi] = slotRange(i);
  promptModal({
    title: categoryName(scope, cat.id),
    label: `Slot ${lo}-${hi}`,
    value: text,
    inspire: cat.id,
    // A dialog titled "Pending questions" with an empty box tells a
    // newcomer nothing. The book defines every category and gives
    // examples; both live in the data, so both are shown here.
    hint: `${cat.definition} e.g. ${cat.examples}`,
    remove: text ? {
      label: "Remove this node",
      onClick: () => { store.setNode(cat.id, i, ""); toast("Node removed.", { undo: true }); render(); },
    } : null,
    onSubmit: (v) => { store.setNode(cat.id, i, v); render(); },
  });
}

// Permission: invoke a node deliberately, counting as a beat (PUM p.9).
function invokeDeliberately(scope, cat, index, text) {
  modal({
    title: "Invoke this node",
    body: el("div", null,
      el("p", null, el("strong", { text })),
      el("p", { class: "muted", text: "You may reference a plot node deliberately instead of rolling a random prompt, and count it as a beat for the purpose of advancing the track." })
    ),
    actions: [
      {
        label: "Invoke as a beat", primary: true,
        onClick: () => {
          const node = invokeNode(scope, cat.id, { chosen: index });
          openBeat = {
            kind: "beat", beatType: "prompt", roll: 0,
            text: `${categoryName(scope, cat.id)} (chosen)`, prompt: { label: categoryName(scope, cat.id), node: cat.id },
            dice: [], repeat: false, key: "chosen:" + cat.id + ":" + index,
            node, event: null, journalId: null,
          };
          const entry = store.addJournal({
            kind: "beat", title: "Plot node invoked deliberately", detail: `${categoryName(scope, cat.id)}: ${text}`,
          });
          openBeat.journalId = entry.id;
          persistBeat();
          go("play", "track");
        },
      },
      { label: "Cancel" },
    ],
  });
}

// The rolled half of the same permission: you pick the list, the die picks the
// entry. It still counts as a beat, so it lands on the plot sheet like one.
function invokeListDeliberately(scope, cat) {
  const name = categoryName(scope, cat.id);
  modal({
    title: `Roll on ${name}`,
    body: el("div", null,
      el("p", { class: "muted", text: "Reach for this list on purpose — a world element while travelling, a problem when it is time for a confrontation, an answer when the PCs have earned one." }),
      el("p", { class: "muted", text: "You chose the list; the die chooses the entry. It counts as a beat, so you can confirm it and cross a box." }),
      el("p", { class: "cite", text: "PUM p.9 — specific plot node invocations" })
    ),
    actions: [
      {
        label: `Roll 1d${nodeDie(scope, cat.id)}`, primary: true,
        onClick: () => {
          const node = invokeNode(scope, cat.id);
          openBeat = {
            kind: "beat", beatType: "prompt", roll: 0,
            text: `${name} (chosen list)`, prompt: { label: name, node: cat.id },
            dice: node.dice, repeat: false, key: "list:" + cat.id,
            node, event: null, journalId: null,
          };
          const entry = store.addJournal({
            kind: "beat", title: "Plot node list invoked deliberately",
            detail: `${name}: ${node.text || "empty slot — add, choose, or reroll"}`,
            dice: node.dice.map((d) => ({ label: d.label, value: d.value, kept: d.kept })),
          });
          openBeat.journalId = entry.id;
          persistBeat();
          announce(`${name}: ${node.text || "empty slot"}`);
          go("play", "track");
        },
      },
      { label: "Cancel" },
    ],
  });
}
