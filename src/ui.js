// Themed UI primitives. No native alert/confirm/prompt anywhere in the app.

import { el, add, clear, $ } from "./core.js";

let openModal = null;

export function modal({ title, body, actions = [], onClose = null, dismissable = true, className = "" }) {
  closeModal();
  const prevFocus = document.activeElement;

  const actionRow = el("div", { class: "modal-actions" });
  const box = el("div", {
    class: `modal${className ? " " + className : ""}`, role: "dialog", "aria-modal": "true", "aria-label": title || "Dialog",
  });
  add(box, title ? el("h2", { text: title }) : null);
  add(box, body);
  // Actions are ordered primary-first, everywhere, without exception (§6.4).
  for (const a of actions) {
    add(actionRow, el("button", {
      class: `btn ${a.primary ? "primary" : ""} ${a.danger ? "danger" : ""}`.trim(),
      onclick: () => {
        const keep = a.onClick ? a.onClick() : undefined;
        // Close THIS dialog, not whatever is open now: a handler may have opened
        // a follow-up dialog (a timed beat firing, a resolved scope), and closing
        // that one instead makes the app look like it swallowed the news.
        if (keep !== true && openModal && openModal.back === back) closeModal();
      },
    }, a.label));
  }
  if (actions.length) add(box, actionRow);

  const back = el("div", {
    class: "modal-back",
    onclick: (e) => { if (dismissable && e.target === back) closeModal(); },
  }, box);

  function onKey(e) {
    if (e.key === "Escape" && dismissable) { e.preventDefault(); closeModal(); }
    if (e.key !== "Tab") return;
    const f = box.querySelectorAll(
      'button, [href], input, select, textarea, details > summary, [tabindex]:not([tabindex="-1"])'
    );
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  document.addEventListener("keydown", onKey);

  $("#modal-mount").append(back);
  openModal = { back, onKey, prevFocus, onClose };
  const focusTarget = box.querySelector("input, textarea, select") || box.querySelector("button");
  if (focusTarget) focusTarget.focus();
  return back;
}

export function closeModal() {
  if (!openModal) return;
  const { back, onKey, prevFocus, onClose } = openModal;
  document.removeEventListener("keydown", onKey);
  back.remove();
  openModal = null;
  if (onClose) onClose();
  if (prevFocus && prevFocus.focus) prevFocus.focus();
}

// Undo lives in one stack in the store, but ui.js is the primitive layer, so the
// boot registers the two functions it needs rather than ui.js importing them.
let undoProvider = null;

export function registerUndo(fn) { undoProvider = fn; }

// `undo: true` puts an Undo button in the toast. Before this, the only way back
// from a mis-tap was More → Settings → scroll → Undo, four moves away from the
// thing you were doing — which is not a safety net anyone reaches in play.
export function toast(text, { ms = 2600, undo = false } = {}) {
  const mount = $("#toast-mount");
  if (!mount) return;
  const t = el("div", { class: "toast" }, text);
  if (undo && undoProvider && undoProvider.can()) {
    // Only the button takes pointer events. Making the whole pill clickable
    // covered the action bar beneath it — the toast sits directly above it —
    // and the primary control became unclickable for as long as a toast showed.
    add(t, el("button", {
      class: "toast-undo",
      onclick: () => { undoProvider.undo(); t.remove(); },
    }, "Undo"));
    ms = Math.max(ms, 5200);   // long enough to notice, read and reach
  }
  mount.append(t);
  setTimeout(() => t.remove(), ms);
}

export function confirmModal({ title, message, confirmLabel = "Confirm", danger = false, onConfirm }) {
  // Destructive actions confirm AND name the loss (§6.4).
  return modal({
    title,
    body: el("p", { text: message }),
    actions: [
      { label: confirmLabel, primary: !danger, danger, onClick: onConfirm },
      { label: "Cancel" },
    ],
  });
}

// --- inspiration prompts ----------------------------------------------------
// Any text field can offer three rolled words. The words come from GUM, but
// ui.js is the primitive layer and must not know that (§6.1: core and ui import
// nothing above them), so the Forge registers a factory here at boot and this
// module only mounts whatever it returns.
let inspireFactory = null;

export function registerInspire(fn) { inspireFactory = fn; }

// Append rather than replace: the words are a nudge, not a verdict, and a stray
// tap must never cost the player a line they had already typed.
function appendToField(input, text) {
  const cur = input.value;
  const sep = cur.trim() ? (input.tagName === "TEXTAREA" ? "\n" : " · ") : "";
  input.value = cur + sep + text;
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

// The mountable block, or null when there is nothing to offer (no factory
// registered, or GUM switched off).
// `addItem` makes the block serve a LIST rather than one field: each result
// becomes its own entry (a plot node per result), never several joined in one.
export function inspireBlock(fieldId, input, { addItem = null } = {}) {
  if (!inspireFactory || !fieldId) return null;
  if (addItem) return inspireFactory(fieldId, addItem, false, { list: true });
  // A field that asks for a paragraph and one that asks for a handle want
  // different things from the same tables, so the block is told which it is.
  const multiline = !!(input && input.tagName === "TEXTAREA");
  return inspireFactory(fieldId, (text) => appendToField(input, text), multiline);
}

// `notes` adds a second field below the first. It exists because GUM builds a
// character as a concept and the concept does not belong in a Name box: the
// dialog asks for the name, and the rolled words land beside it.
export function promptModal({ title, label, value = "", multiline = false, placeholder = "", hint = "", inspire = null, notes = null, className = "", remove = null, onSubmit }) {
  const input = multiline
    ? el("textarea", { placeholder })
    : el("input", { type: "text", placeholder });
  input.value = value;
  const body = el("div", null,
    el("label", { class: "field" },
      el("span", { class: "lbl", text: label }),
      input,
      hint ? el("div", { class: "hint", text: hint }) : null
    )
  );
  add(body, inspireBlock(inspire, input));

  let notesInput = null;
  if (notes) {
    notesInput = el("textarea", { placeholder: notes.placeholder || "" });
    notesInput.value = notes.value || "";
    add(body, el("label", { class: "field" },
      el("span", { class: "lbl", text: notes.label }),
      notesInput
    ));
    add(body, inspireBlock(notes.inspire, notesInput));
  }
  const submit = () => onSubmit(input.value.trim(), notesInput ? notesInput.value.trim() : "");
  if (!multiline && !notes) {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); closeModal(); submit(); }
    });
  }
  return modal({
    title,
    body,
    className,
    actions: [
      { label: "Save", primary: true, onClick: submit },
      // Something already written can be taken out from the same dialog that edits it.
      remove ? { label: remove.label, onClick: remove.onClick } : null,
      { label: "Cancel" },
    ].filter(Boolean),
  });
}

// --- the per-screen "what this does" note (§6.6 layer 1) --------------------
// Two to four sentences, in the app's own voice. Open until the player closes
// one. ui.js is the primitive layer and must not read the store, so the boot
// registers the reader and the setter, exactly as it does for undo and inspire.
let explainState = null;

export function registerExplainState(fns) { explainState = fns; }

// The glossary chips under each note are injected the same way, and for the same
// reason the open state is: a teaching surface each screen has to opt into is one
// some screen will forget (D-22). glossary.js registers a decorator at boot, and
// every explain() in the app gets chips for the jargon its own text uses, with no
// call site changed.
let explainDecorator = null;

export function registerExplainDecorator(fn) { explainDecorator = fn; }

// A screen decorator runs over a screen once it is drawn (the glossary's word
// taps). Registered, so ui.js and the router know nothing of the glossary.
let screenDecorator = null;
export function registerScreenDecorator(fn) { screenDecorator = fn; }
export function decorateScreen(node) { if (screenDecorator && node) screenDecorator(node); }

export function explain(text, ruleId = null, onRuleLink = null, { closed = false, stay = false } = {}) {
  const body = el("div", { class: "body" });
  const paras = Array.isArray(text) ? text : [text];
  // Open, the note leads with its first lines and holds the rest one tap away:
  // a note that is fully open on every screen pushed every screen's controls
  // 250-400px down. The words are all still here, in the document and for
  // assistive tech; only the painted height is clamped.
  const words = el("div", { class: "ex-text" });
  for (const p of paras) add(words, el("p", { text: p }));
  add(body, words);
  const foot = el("div", { class: "ex-foot" });
  if (paras.join(" ").length > 170) {
    add(foot, el("button", {
      class: "ex-more", type: "button",
      "aria-label": "Show the whole note",
      onclick: (e) => { words.classList.add("full"); e.currentTarget.remove(); },
    }, "More"));
  } else {
    words.classList.add("full");
  }
  if (ruleId && onRuleLink) {
    add(foot, el("button", {
      class: "btn small ghost",
      onclick: () => onRuleLink(ruleId),
    }, "Read the rule →"));
  }
  if (explainDecorator) add(foot, explainDecorator(paras.join(" ")));
  if (foot.childNodes.length) add(body, foot);
  // `stay` keeps a note where it is written, out of the help drawer: on a
  // screen whose note is its only opening sentence.
  return noteFold("What this does", body, stay ? "stay" : "", { closed });
}

// A teaching fold that shares the notes' open state. Closing one closes them
// everywhere, and for good: a reader who has taken the point should not have
// to take it again on every screen. Re-opening one brings them all back, so
// the gesture is symmetrical.
// `closed` starts this one shut without touching the shared state — for a screen
// whose own next move should lead, with the teaching one tap below it.
export function noteFold(summary, body, extraClass = "", { closed = false } = {}) {
  const open = !closed && (explainState ? explainState.isOpen() : false);
  const d = el("details", { class: `explain${extraClass ? " " + extraClass : ""}` },
    el("summary", null, summary),
    body
  );
  if (open) d.open = true;
  d.addEventListener("toggle", () => {
    if (!explainState) return;
    if (d.open !== explainState.isOpen()) explainState.set(d.open);
  });
  return d;
}

// --- the pinned action bar (§6.2) -------------------------------------------
// Returns the bar; the mount owns the body class that reserves its space, so a
// caller cannot forget the spacer.
export function actionBar({
  label, context = "", onClick, disabled = false, secondary = null, ariaLabel = null,
}) {
  const mount = $("#action-bar");
  clear(mount);
  const bar = el("div", { class: "action-bar" });
  add(bar, context ? el("span", { class: "ab-ctx", text: context }) : null);
  add(bar, secondary
    ? el("button", { class: "btn small", onclick: secondary.onClick }, secondary.label)
    : null);
  // The context line beside the button is visual only. A one-word primary
  // ("Ask") needs that context inside its own accessible name, or the button
  // says nothing at all to anyone who cannot see the two together.
  // The docked button is always under the finger that pressed the last one, so the
  // second tap of a double tap would press the next screen's move unseen (F-114).
  // The browser counts that tap as click 2; the docked move ignores it.
  add(bar, el("button", {
    class: "btn primary", onclick: (e) => { if (e && e.detail > 1) return; onClick(e); }, disabled: disabled || undefined, "data-bot": "next-move",
    "aria-label": ariaLabel || (context && label.length < 8 ? `${label} — ${context}` : null),
  }, label));
  mount.append(bar);
  document.body.classList.add("has-actionbar");
  return bar;
}

export function clearActionBar() {
  clear($("#action-bar"));
  document.body.classList.remove("has-actionbar");
}

// --- rows (§6.5: long values stack, short values sit inline) ----------------
export function defRow(k, v) {
  return el("div", { class: "defrow" },
    el("span", { class: "k", text: k }),
    el("span", { class: "v" }, v)
  );
}

export function inlineRow(k, v) {
  return el("div", { class: "inlinerow" },
    el("span", { class: "k", text: k }),
    el("span", { class: "v" }, v)
  );
}

export function emptyState(title, message, action = null, secondary = null) {
  // Empty states name the thing to do and link to it (§6.4).
  return el("div", { class: "empty" },
    el("h3", { text: title }),
    el("p", { class: "muted", text: message }),
    action ? el("button", { class: "btn primary", onclick: action.onClick }, action.label) : null,
    secondary ? el("button", { class: "btn", onclick: secondary.onClick }, secondary.label) : null
  );
}

// --- the first-run notice on a rolling surface ------------------------------
// Every oracle, SUM table and generator rolls perfectly well with no game
// prepared — and silently drops the journal entry, because addJournal has
// nowhere to put it. A control that appears to work and quietly does half its
// job is worse than one that refuses, so the surface says so before you roll
// rather than leaving you to notice an empty journal an hour later.
export function noGameNotice({ what, onPrepare, onWalkthrough }) {
  return el("div", { class: "card notice" },
    el("h3", { text: "Nothing here is being saved yet" }),
    el("p", { text: `You can roll ${what} right now and read the answers — but with no game prepared there is no journal to write them into, so nothing is kept.` }),
    el("p", { class: "muted", text: "Preparing a game takes about a minute, and you can change every answer later." }),
    el("div", { class: "btn-row" },
      el("button", { class: "btn primary", onclick: onPrepare }, "Prepare a game"),
      onWalkthrough
        ? el("button", { class: "btn", onclick: onWalkthrough }, "Read the first-session walkthrough")
        : null
    )
  );
}

// --- the result card --------------------------------------------------------
// Shows the dice, the working and the consequence (§6.4). Takes plain data so it
// stays free of engine imports; every roller surface renders through this one.
export function diceRow(dice) {
  const row = el("div", { class: "dice" });
  for (const d of dice) {
    // Which die it is, so it can be drawn as that die rather than a square.
    const size = d.size || Number(String(d.label || "").match(/d(\d+)/i)?.[1]) || null;
    add(row, el("span", {
      "data-d": size ? String(size) : null,
      class: `die ${d.kept === false ? "dropped" : "kept"}`,
      title: `${d.label}: ${d.value}`,
    }, String(d.value)));
  }
  return row;
}

// A sound or a buzz for a new roll, registered at boot so ui.js need not know
// Settings (the same seam as undo and inspire).
let cueFn = null;

export function registerCue(fn) { cueFn = fn; }

// The last card drawn, so a re-render of the same answer (a note added, a fold
// opened) does not tumble its dice again: only a new roll arrives.
let lastCardSig = "";

// `variant` gives the result its object: a seal pressed into an oracle answer,
// an index card for a beat, a torn slip for a SUM roll. Only the frame changes.
export function resultCard({ kind, answer, second, question = "", dice = [], strip = null, actions = [], extra = null, variant = null, onKeep = null, bot = null, note = "", playOn = "" }) {
  // A card on the table can be kept in the hand: its first action, and the
  // upward swipe.
  if (onKeep) actions = [{ label: "Keep in hand", onClick: onKeep }, ...actions];
  const sig = [kind, answer, ...dice.map((d) => `${d.label}:${d.value}`)].join("|");
  // A hidden document pauses animations, so a card drawn while hidden arrives still.
  const fresh = sig !== lastCardSig && document.visibilityState === "visible";
  lastCardSig = sig;
  const card = el("div", { class: `result${fresh ? " fresh" : ""}`, role: "group", "aria-label": kind, "data-variant": variant });
  // An invisible reading for the play bots (data-bot, never shown): the roll as
  // the engine produced it, so a referee can check it against the books' tables.
  if (bot) {
    card.dataset.bot = "result";
    card.setAttribute("data-bot-json", JSON.stringify(bot, (k, v) => (k === "table" ? undefined : v)));
  }
  // Settled on a timer, so a card never stays mid-tumble (see router's page turn).
  if (fresh) setTimeout(() => card.classList.remove("fresh"), 800);
  if (fresh && dice.length && cueFn) cueFn(variant === "slip" ? "roll-sum" : "roll");
  const head = el("div", { class: "result-head" },
    el("span", { class: "result-kind", text: kind })
  );
  if (dice.length) add(head, diceRow(dice));
  add(card, head);

  const body = el("div", { class: "result-body" });
  // An answer with no question on it is a word floating free: you ask, roll,
  // get interrupted, and nothing on screen says what "No" was answering.
  if (question) add(body, el("div", { class: "result-q", text: "\u201c" + question + "\u201d" }));
  add(body, el("div", { class: "result-answer", text: answer }));
  if (second) add(body, el("div", { class: "result-second" }, second));
  // What to do with the answer, said once under it (the caller's words).
  if (playOn) add(body, el("p", { class: "result-playon", text: playOn }));
  if (extra) add(body, extra);
  // Your own note, shown where you wrote it: a note saved out of sight reads as lost.
  if (note) add(body, el("p", { class: "result-note" }, el("span", { class: "result-note-k", text: "Your note" }), " " + note));
  if (strip) {
    add(body, el("div", { class: "strip" },
      el("div", { class: "strip-k", text: strip.label }),
      el("div", null, strip.text)
    ));
  }
  add(card, body);

  if (actions.length) {
    const foot = el("div", { class: "result-foot" });
    for (const a of actions) {
      // Each action carries its mark — ↻ re-roll, ✎ note, ✕ put away — drawn
      // beside its words, so the foot reads at a glance.
      const act = /^re-?roll/i.test(a.label) ? "reroll" : /^keep in hand$/i.test(a.label) ? "keep" : /note/i.test(a.label) ? "note"
        : /^dismiss$/i.test(a.label) ? "dismiss" : /enrich/i.test(a.label) ? "enrich" : null;
      add(foot, el("button", {
        class: `btn small ${a.primary ? "primary" : ""}`.trim(),
        "data-act": act,
        onclick: a.onClick,
      }, a.label));
    }
    add(card, foot);
    swipeable(card, actions);
  }
  return card;
}

// Swipe a result: left re-rolls, right dismisses, up adds a note — each the
// same action as the card's own button, which stays for anyone who cannot or
// will not swipe. Only actions the card already offers are reachable this way.
function swipeable(card, actions) {
  const find = (re) => actions.find((a) => re.test(a.label));
  const moves = { left: find(/^re-?roll/i), right: find(/^dismiss$/i), up: find(/^keep in hand$/i) || find(/note/i) };
  if (!moves.left && !moves.right && !moves.up) return;
  card.classList.add("swipeable");
  add(card, el("p", { class: "swipe-hint", "aria-hidden": "true", text: [
    moves.left ? "← re-roll" : null, moves.up ? (/keep/i.test(moves.up.label) ? "↑ keep" : "↑ note") : null, moves.right ? "dismiss →" : null,
  ].filter(Boolean).join("  ·  ") }));
  let x0 = 0, y0 = 0, id = null;
  card.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || e.target.closest("button, a, input, textarea, select, summary")) return;
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY;
    card.classList.add("swiping"); card.classList.remove("swipe-back");
  });
  card.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0, dy = Math.min(0, e.clientY - y0);
    if (Math.abs(dx) > Math.abs(dy)) card.style.transform = `translateX(${dx * 0.6}px) rotate(${dx / 60}deg)`;
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    card.classList.remove("swiping"); card.classList.add("swipe-back");
    card.style.transform = "";
    let move = null;
    if (Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(dy)) move = dx < 0 ? moves.left : moves.right;
    else if (dy < -90 && Math.abs(dy) > Math.abs(dx)) move = moves.up;
    if (move) move.onClick();
  };
  card.addEventListener("pointerup", end);
  card.addEventListener("pointercancel", (e) => { if (e.pointerId === id) { id = null; card.style.transform = ""; } });
}

// Press and hold anything that carries a rule id to read that rule. Registered
// once at boot with the library's opener, so ui.js need not know the library.
export function registerLongPress(openRule) {
  let timer = 0, fired = false;
  document.addEventListener("pointerdown", (e) => {
    const t = e.target.closest("[data-rule]");
    if (!t) return;
    fired = false;
    clearTimeout(timer);
    timer = setTimeout(() => { fired = true; openRule(t.dataset.rule); }, 550);
  });
  const cancel = () => clearTimeout(timer);
  document.addEventListener("pointerup", cancel);
  document.addEventListener("pointercancel", cancel);
  document.addEventListener("pointermove", (e) => { if (e.movementX * e.movementX + e.movementY * e.movementY > 36) cancel(); });
  // A hold that opened a rule is not also a tap.
  document.addEventListener("click", (e) => {
    if (fired && e.target.closest("[data-rule]")) { e.preventDefault(); e.stopPropagation(); fired = false; }
  }, true);
  document.addEventListener("contextmenu", (e) => { if (e.target.closest("[data-rule]")) e.preventDefault(); });
}

