// The session coach — the answer to "I don't know how to start playing, keep
// playing, or end well, and I am not going to read the manual."
//
// Every other teaching surface in this app is a document you have to go and
// read: the walkthrough, the glossary, the rules library, the per-screen notes.
// This one reads no differently from the game itself, because it reads the
// SAME STATE the game does and says one thing: what is true right now, and the
// single next thing to do about it, with the button attached.
//
// It is deliberately not a mode, a wizard or a tutorial you can be "in". There
// is nothing to enable and nothing to finish. It is one card that is always
// correct, because it is derived, never remembered.

import { el, add } from "./core.js";
import { promptModal, toast } from "./ui.js";
import * as store from "./store.js";
import { isResolved, isEnded, hasTrack, crossed, trackLength } from "./derived.js";
import { go, render } from "./router.js";
import { Settings } from "./settings.js";
import { openBeatSheet } from "./sheet.js";
import { writeEntryDialog } from "./journal.js";

// The beat controls are further down THIS screen, so "go to the beat" is a
// scroll, not a navigation. Three coach actions used go("play","track") from
// play/track — controls that changed nothing, which is exactly what the deep
// audit reported on all ten plot sheets.
// From any other tab — the coach strip on Oracles or Scene says "Go to the
// beat" too — there is nothing here to scroll to, so it navigates; the scroll
// alone made that button do nothing at all off the plot sheet (F-93).
function scrollToBeat() {
  const el = document.getElementById("beat-controls");
  if (el) { el.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
  // No beat on the table and no call in view: the Table's Beat sheet is where
  // a beat is called, so go there and open it.
  // Inside an open scene the beat is called and judged on the scene itself.
  const scope = store.currentScope();
  // From any other room while a scene is open (Ask, say), the scene is where the
  // beat goes: the second stranger run called it from Ask and landed on the Table.
  const sceneOpen = !!(scope && scope.openScene);
  const tab = document.body.dataset.tab;
  if (sceneOpen && tab !== "scene" && tab !== "play") go("scene", "arc");
  else if (tab !== "play" && !sceneOpen) go("play", "track");
  if (!document.getElementById("beat-controls")) openBeatSheet();
}
// The same defect as scrollToBeat, in the place coachStrip() created: the strip
// now renders ON scene/arc, and these three actions ran go("scene","arc") — a
// button that navigates to the screen you are already looking at does nothing at
// all. Found in play: "Open a scene" pressed on the Scene tab left openScene
// null and moved nothing.
function goToScene() {
  const anchor = document.getElementById("scene-controls");
  if (anchor) { anchor.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
  go("scene", "arc");
}
import { SESSION_STAGES, ENDING_PROMPTS, WHICH_MACHINE, BOOK_TAGS } from "../data-guidance.js";

// Journal kinds that mean play actually happened, as opposed to preparing to
// play. A plot node written in the wizard is prep; a beat, a scene or an oracle
// answer is not.
const PLAY_KINDS = new Set(["beat", "scene", "oracle", "yesno", "granular", "sum", "track", "timed"]);

// Has this storyline's ending been written down? The epilogue is one journal
// entry of a known kind, so "have you finished finishing" is a question the
// store can answer rather than a flag to keep in sync.
function endingWritten(game, scope) {
  if (!game || !scope) return false;
  return game.journal.some((e) => e.kind === "ending" && e.scopeId === scope.id);
}

// Where the player is, derived. The order of these tests IS the arc of a
// session: nothing here is a preference and nothing is remembered.
function stageOf(game, scope) {
  if (!game) return "no-game";
  if (!scope) return "no-game";
  if (isEnded(scope)) {
    if (endingWritten(game, scope)) return "closed";
    return isResolved(scope) ? "resolved" : "ended";
  }
  if (!scope.startingPoint || !scope.startingPoint.trim()) return "no-start";
  if (scope.lastBeat && scope.lastBeat.open) return "beat-open";
  if (scope.openScene) {
    // Has this scene had its beat yet? A beat rolled, played or confirmed
    // since the scene opened (PUM p.10: one beat per scene is the way in).
    const since = scope.openScene.openedAt || 0;
    const beaten = game.journal.some((e) => e.scopeId === scope.id && e.ts >= since
      && (e.kind === "beat" || e.kind === "track"));
    return beaten ? "scene-open" : "scene-beat";
  }
  // One box left is the endgame, and saying so changes how the next beat is
  // played — which is the whole point of telling the player.
  if (hasTrack(scope) && trackLength(scope) - crossed(scope) === 1) return "endgame";
  // "Open your FIRST scene" is right for someone who has done nothing here and
  // wrong for someone eight scenes in. Two wrong tests were tried first:
  // looking for a SUM scene entry missed players who never use the optional
  // scene arc, and looking for ANY journal entry counted prep bookkeeping —
  // writing a plot node during the wizard made a brand-new game report as
  // mid-session. The test is whether PLAY has happened.
  const played = crossed(scope) > 0
    || game.journal.some((e) => e.scopeId === scope.id && PLAY_KINDS.has(e.kind));
  return played ? "scene-over" : "first-scene";
}

// The one next move, for the pinned bar: the same action the coach card names,
// so the screen never offers two different "next" things. Its context line is
// the stage's own title — where you are, in the coach's words.
export function nextMove() {
  const game = store.activeGame();
  const scope = store.currentScope();
  const stage = stageOf(game, scope);
  const act = actionFor(stage, game, scope);
  const copy = SESSION_STAGES[stage];
  return act ? { ...act, stage, context: copy ? copy.title : "" } : null;
}

// The concrete action for a stage: a label and what it does. Kept beside the
// stage table rather than in it, because data files hold words and src/ holds
// behaviour (§10.2).
function actionFor(stage, game, scope) {
  switch (stage) {
    case "no-game":
      return { label: "Prepare a game", run: () => go("more", "home") };
    case "no-start":
      return { label: "Write the starting point", run: () => startingPointDialog(scope) };
    case "first-scene":
      return { label: "Open a scene", run: goToScene };
    case "scene-over":
      return { label: "Open the next scene", run: goToScene };
    case "scene-beat":
      return { label: "Call this scene's beat", run: scrollToBeat };
    case "scene-open":
      return { label: "Back to the scene", run: goToScene };
    case "beat-open":
      return { label: "Go to the beat", run: scrollToBeat };
    case "endgame":
      return { label: "Call the beat that ends it", run: scrollToBeat };
    case "resolved":
    case "ended":
      return { label: "Write how it ended", run: () => endingDialog(game, scope) };
    case "closed":
      return { label: "Start the next plot sheet", run: () => go("more", "home") };
    default:
      return null;
  }
}

// Two more things worth offering at some stages, never more — a coach that
// lists five options is a menu, and a menu is what the player already had.
function extrasFor(stage) {
  if (stage === "scene-beat") return [{ label: "Ask an oracle", run: () => go("oracles", "yesno") }];
  if (stage === "scene-open") {
    return [
      { label: "Ask an oracle", run: () => go("oracles", "yesno") },
      { label: "Call a plot beat", run: scrollToBeat },
    ];
  }
  if (stage === "scene-over" || stage === "first-scene") {
    return [{ label: "Write it down", run: () => { go("journal", "entries"); writeEntryDialog(); } }];
  }
  if (stage === "closed") {
    return [{ label: "Read the whole story", run: () => go("journal", "entries") }];
  }
  return [];
}

function startingPointDialog(scope) {
  promptModal({
    title: "Where does this open?",
    label: "Starting point",
    multiline: true,
    value: scope.startingPoint || "",
    inspire: "scope-start",
    placeholder: "The raid site, three days cold, with the lord's rider still waiting.",
    hint: "Two sentences: where the first scene happens and what is introduced there. The books suggest opening mid-action rather than with travel.",
    onSubmit: (v) => {
      if (!v) return;
      store.updateScope({ startingPoint: v });
      toast("Starting point written. Open a scene when you are ready.", { undo: true });
      render();
    },
  });
}

// Ending well. Neither book has an epilogue procedure — the app is not
// pretending otherwise — but a storyline that just stops is the commonest way a
// solo game feels unfinished, and the questions below are the app's own.
export function endingDialog(game, scope) {
  promptModal({
    title: "How did it end?",
    label: "The ending",
    multiline: true,
    className: "ceremony",   // framed like the last page of a book
    // no-inspire: this is your own story's ending. Rolling for it would be the
    // machine writing over the one part that was always yours.
    placeholder: ENDING_PROMPTS[0],
    hint: ENDING_PROMPTS.slice(1).join("  ·  "),
    onSubmit: (v) => {
      if (!v) return;
      store.transact("Write the ending", () => {
        store.addJournal({
          kind: "ending",
          title: `How “${scope.name}” ended`,
          detail: v,
          scopeId: scope.id,
        });
        if (!isEnded(scope)) store.setScopeClosed(true);
      });
      // A first storyline finished and written: simple view has done its job.
      if (Settings.simple()) Settings.setSimple(false);
      toast("Ending written. It is in the journal with the rest of the story.", { undo: true });
      render();
    },
  });
}

// A short form for screens that are not the plot sheet: the same stage and the
// same action, without the steps. Playing happens on the Scene and Oracles tabs
// as much as on Play, and a coach that only exists on one screen is a coach you
// have to remember to go and consult.
// On This scene the scene card sits directly under the strip, so an action
// that would only scroll to it is left off rather than repeated.
export function coachStrip({ onScene = false } = {}) {
  const game = store.activeGame();
  const scope = store.currentScope();
  if (!game || !scope) return null;
  const stage = stageOf(game, scope);
  const copy = SESSION_STAGES[stage];
  if (!copy) return null;
  const act = actionFor(stage, game, scope);
  const strip = el("div", { class: "card coach-card coach-strip" });
  add(strip, el("p", null,
    el("strong", { text: copy.title + ". " }),
    copy.next
  ));
  if (act && !(onScene && act.run === goToScene)) {
    add(strip, el("button", { class: "btn small", onclick: act.run }, act.label));
  }
  return strip;
}

// The card. One stage, where you are, the literal steps, one next action.
// `compact` is the plot sheet's form: the heading, what is true, and the
// button stay in view; the literal steps fold beneath them, open for a
// newcomer — the steps are the point for someone who has never played, and
// furniture above the track for someone who has.
// `brief` is the form shown while a beat is on the table: the beat card below
// carries its own steps, so the coach keeps only where you are.
// Coming back after a while, the card for now opens with where the story stood
// (stranger playtest: a week later the Table said only "it is in the journal").
// Read from the record, nothing stored: the newest three things in this scope,
// the player's own words first.
const AWAY_MS = 8 * 60 * 60 * 1000;
function lastTime(game, scope) {
  if (!game || !scope) return null;
  const mine = game.journal.filter((e) => e.scopeId === scope.id && e.kind !== "prep");
  if (!mine.length || Date.now() - mine[0].ts < AWAY_MS) return null;
  const line = (e) => [e.title, e.detail].filter(Boolean).join(" — ") + (e.note ? ` (${e.note})` : "");
  // A bare kind name ("Modified proposal") with nothing in it reminds no one.
  const recent = mine.slice(0, 12).filter((e) => e.detail || e.note || (e.title || "").length > 30);
  const own = recent.filter((e) => e.kind === "note" || e.kind === "ending");
  const picked = [...own, ...recent.filter((e) => !own.includes(e))].slice(0, 3)
    .sort((a, b) => a.ts - b.ts).map(line).filter(Boolean);
  if (!picked.length) return null;
  const ol = el("ul", { class: "last-time" });
  for (const t of picked) add(ol, el("li", { text: t.length > 160 ? t.slice(0, 157) + "…" : t }));
  return el("div", { class: "coach last-time-box", "data-bot": "recap" },
    el("strong", { text: "Last time:" }), ol,
    el("button", { class: "btn small", onclick: () => go("journal", "entries") }, "Read it all"));
}

export function coachCard({ compact = false, brief = false, newcomer = false, newcomerLine = null, bare = false } = {}) {
  const game = store.activeGame();
  const scope = store.currentScope();
  const stage = stageOf(game, scope);
  const copy = SESSION_STAGES[stage];
  if (!copy) return null;

  const card = el("div", { class: `card coach-card${compact ? " compact" : ""}`, "data-bot": "coach", "data-bot-stage": stage });
  add(card, el("div", { class: "card-head" },
    el("h2", { text: copy.title }),
    el("span", { class: "cite", text: "what now" })
  ));
  add(card, el("p", { text: copy.say }));
  const recap = lastTime(game, scope);
  if (recap) add(card, recap);

  // The steps are the point. An earlier version gave only the button and a line
  // of advice — "keep playing, ask an oracle when you do not know" — which
  // describes solo roleplaying rather than telling anyone how to do it. These
  // are literal: say this, then ask yourself this, then tap that.
  const steps = [];
  if (newcomerLine) steps.push(el("p", { class: "coach", text: newcomerLine }));
  if (copy.steps && copy.steps.length) {
    const ol = el("ol", { class: "coach-steps" });
    for (const step of copy.steps) add(ol, el("li", { text: step }));
    steps.push(ol);
  }
  // One worked line, in the player's own voice, for the stages where "say
  // something" is the instruction and a stranger has no idea what that sounds like.
  if (copy.example) {
    steps.push(el("p", { class: "coach-eg" },
      el("span", { class: "coach-eg-lead", text: "Like this: " }), copy.example));
  }
  if (brief) {
    // nothing more: no steps, no button — the beat card is the next move.
    return card;
  }
  if (compact && steps.length) {
    add(card, el("details", { class: "rows-fold coach-fold", open: (newcomer && !bare) || undefined },
      el("summary", null, "Show me the steps"), el("div", { class: "body" }, ...steps)));
  } else {
    add(card, ...steps);
  }
  // On the Table the floating button is this move and the three machines are
  // the oracle and the beat: the card keeps only the extras they do not cover.
  if (bare) {
    const rest = extrasFor(stage).filter((e) => e.run !== scrollToBeat && !/oracle/i.test(e.label));
    if (rest.length) {
      add(card, el("div", { class: "btn-row", style: "margin-top:.4rem" },
        ...rest.map((e) => el("button", { class: "btn small", onclick: e.run }, e.label))));
    }
    return card;
  }

  const act = actionFor(stage, game, scope);
  if (act) {
    add(card, el("button", {
      class: "btn primary wide", onclick: act.run,
    }, act.label));
  }
  // In its compact form the card sits right above the beat controls, so an
  // extra that would only scroll down to them is left off.
  const extras = extrasFor(stage).filter((e) => !(compact && e.run === scrollToBeat));
  if (extras.length) {
    const row = el("div", { class: "btn-row", style: "margin-top:.4rem" });
    for (const e of extras) {
      add(row, el("button", { class: "btn small", onclick: e.run }, e.label));
    }
    add(card, row);
  }
  return card;
}

// "Which do I need?" — on the Table it is the three big buttons themselves; the
// written rows stay on Setup's Home, where the books are introduced.

// The rows themselves; Home shows them open, above the three books.
export function whichBody(here = null) {
  const body = el("div", { class: "body which-body" });
  const gum = Settings.gum();
  add(body, el("p", { class: "which-line",
    text: gum ? `${WHICH_MACHINE.line} ${WHICH_MACHINE.gumLine}` : WHICH_MACHINE.line }));
  for (const row of WHICH_MACHINE.rows) {
    if (row.gum && !gum) continue;
    const isHere = row.go[0] === here;
    add(body, el("div", { class: `which-row${isHere ? " here" : ""}`, "data-book": row.use.split(" ")[0].toLowerCase() },
      el("div", { class: "which-text" },
        el("strong", { text: row.use }),
        el("span", { text: row.ask })
      ),
      isHere
        ? el("span", { class: "cite", text: "you are here" })
        : el("button", { class: "btn small", onclick: () => go(...row.go) }, row.button)
    ));
  }
  return body;
}

// Ask and Scene are rooms off the Table: a way back, and the book you are in.
// The grip at the top of the sheet: drag it down to go back.
export function tableBack(book) {
  const grip = el("span", { class: "room-grip", "aria-hidden": "true" });
  let y0 = null;
  grip.addEventListener("pointerdown", (e) => { y0 = e.clientY; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener("pointerup", (e) => { if (y0 !== null && e.clientY - y0 > 50) go("play", "track"); y0 = null; });
  return el("div", { class: "table-back" }, grip,
    el("button", { class: "btn small ghost", onclick: () => go("play", "track") }, "← Back to the Table"),
    el("span", { class: "book-tag", text: book }));
}

// The book a tab belongs to, as a kicker on its title line.
export function bookTag(tab) {
  return BOOK_TAGS[tab] ? el("p", { class: "book-tag", text: BOOK_TAGS[tab] }) : null;
}
