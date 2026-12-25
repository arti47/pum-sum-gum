// The Forge tab — GUM. Prep-time generation: the blanks PUM's plot sheets and
// SUM's scenes expect you to have already filled in.
//
// GUM's own method is combination: "the key strength of GUM is its ability to
// combine multiple tables for a single subject, or roll multiple times within one
// table" (GUM p.3). So the unit of this screen is a *set* of rolls read together,
// not a single answer.

import { el, add, announce, die } from "./core.js";
import { explain, actionBar, resultCard, toast, modal, closeModal, promptModal, emptyState, confirmModal,
  registerInspire, noGameNotice } from "./ui.js";
import * as store from "./store.js";
import { rollGum, rollGumSet, journalRoll, diceText } from "./roller.js";
import { gumTable, gumSection } from "./rules.js";
import { nodeSlots, categoryName } from "./derived.js";
import { render, go, keepCurrentInView } from "./router.js";
import { Settings } from "./settings.js";
import { bookTag } from "./coach.js";
import { openRule } from "./screens.js";
// Prep is where a plot seed belongs, so the Forge has to be able to start it.
// forge -> wizard -> forge is a cycle the module graph already contains (both
// reach each other only inside functions called after load), same as forge/screens.
import { carryIntoWizard, inWizard } from "./wizard.js";
import { registerClearer } from "./viewstate.js";
import { GUM_TABLES, GUM_PLOT_SEED, GUM_GRAND, GUM_FOR_FIELDS, INSPIRE_WORDS,
  GUM_SEED_EXAMPLE, GUM_READ_AS } from "../data-gum.js";
import { NODE_CATEGORIES } from "../data-pum-plot.js";

// The last result, held so a re-render never re-rolls it (§5.1).
let last = null;
// The Forge is a section of More rather than a tab of its own, so it carries its
// own second-level nav — the same shape the Journal uses for its filters.
let forgeSection = "seed";
const FORGE_SECTIONS = [
  ["seed", "Plot seed"], ["world", "World"], ["character", "Characters"], ["grand", "Grand oracle"],
];

function resetForge() { last = null; }
registerClearer(resetForge);

export function renderForge(host) {
  if (!Settings.gum()) {
    add(host, el("h1", { text: "Forge" }));
    add(host, emptyState(
      "GUM is switched off",
      "The Game Unfolding Machine's tables are hidden. Turn them back on if you own the book.",
      { label: "Open Settings", onClick: () => go("more", "settings") }
    ));
    return;
  }

  const nav = el("nav", { class: "section-nav forge-nav", "aria-label": "Forge sections" });
  for (const [id, label] of FORGE_SECTIONS) {
    add(nav, el("button", {
      "aria-current": forgeSection === id ? "true" : "false",
      onclick: () => { forgeSection = id; last = null; render(); },
    }, label));
  }
  add(host, nav);
  keepCurrentInView(nav);

  if (forgeSection === "seed") renderSeed(host);
  else if (forgeSection === "grand") renderGrand(host);
  else renderSectionTables(host, forgeSection);
  // The two generator screens sit side by side under More and named neither.
  add(host, seeAlso("Your own tables, typed in", "Go to My tables", () => go("more", "tables")));
}

// A cross-link between two screens that do the same kind of job.
function seeAlso(text, label, onClick) {
  return el("div", { class: "see-also" },
    el("span", { class: "muted", text }),
    el("button", { class: "btn small ghost", onclick: onClick }, label));
}

// With no game open every roll here still works and is still discarded, which
// the player has to be told — but AFTER the screen has said what it is for.
function maybeNotice(host) {
  if (store.activeGame()) return;
  add(host, noGameNotice({
    what: "any generator here",
    onPrepare: () => go("more", "home"),
    onWalkthrough: () => go("more", "tutorial"),
  }));
}

// "What does this look like when it works?" — the question six abstract table
// names cannot answer. A real roll, and, more usefully, where each line ended up.
function seedExampleCard() {
  const card = el("div", { class: "card" });
  const fold = el("details", { class: "acc" },
    el("summary", null, "What a rolled seed looks like"));
  const body = el("div", { class: "acc-body" });
  add(body, el("p", { class: "muted", text: "One real roll of the six, at the faces shown." }));
  for (const r of GUM_SEED_EXAMPLE.rolls) {
    add(body, el("div", { class: "defrow" },
      el("span", { class: "k", text: `${r.table} ${r.roll}` }),
      el("span", { class: "v", text: r.text })
    ));
  }
  add(body, el("p", null, el("strong", { text: "Read as one situation: " }), GUM_SEED_EXAMPLE.reading));
  add(body, el("h4", { class: "term-group", text: "Where the six lines went" }));
  for (const [field, value] of GUM_SEED_EXAMPLE.became) {
    add(body, el("div", { class: "defrow" },
      el("span", { class: "k", text: field }),
      el("span", { class: "v", text: value })
    ));
  }
  add(body, el("p", { class: "cite", text: "Nothing is binding — this is a seed, not a verdict. Re-roll any line you do not like." }));
  add(fold, body);
  add(card, fold);
  return card;
}

// --- the plot seed: the book's own combination, in its own order -----------
function renderSeed(host) {
  add(host, el("h1", { text: "Plot seed" }));
  add(host, bookTag("forge"));
  // Purpose before mechanism. The old note listed what the six tables ARE — a
  // hook, a motivation, a mission — which describes the machine and never says
  // what you get out of it or when you would want it.
  add(host, explain([
    "This is where a game comes from when you do not have one yet. One roll invents the situation your protagonists start in: who pulled them into it, why they took it, what they are actually being asked to do, where to begin, what the catch is, and who stands in the way.",
    "Roll the set and read the six lines as one paragraph, not six answers. Between them they settle most of what game prep asks you for — and “Keep it →” puts each line where the game will reach for it, or carries the whole thing into prep if you have not made a game yet.",
  ], "gum-what", openRule));
  maybeNotice(host);

  if (last) add(host, renderLast());
  add(host, seedExampleCard());

  const card = el("div", { class: "card" });
  add(card, el("h2", { text: "The six questions" }));
  for (const id of GUM_PLOT_SEED) {
    const t = gumTable(id);
    if (!t) continue;
    add(card, el("div", { class: "node-row" },
      el("span", { class: "node-txt" }, el("strong", { text: t.name }), el("br"),
        el("span", { class: "muted", text: t.blurb })),
      el("button", {
        // "d20" is a die size, not a name. The row beside it says which table
        // this is; the button's own accessible name has to say it too.
        class: "btn small die-btn", "data-d": String(t.die), "aria-label": `Roll ${t.name} — d${t.die}`,
        onclick: () => fireOne(id),
      }, `d${t.die}`)
    ));
  }
  add(host, card);

  add(host, worldTruthsCard());

  actionBar({
    label: "Roll a whole plot seed",
    context: "six tables, read together",
    secondary: { label: "World truths", onClick: () => fireSet(["location-archetype", "background-problem"], "World truths") },
    onClick: () => fireSet(GUM_PLOT_SEED, "Plot seed"),
  });
}

function worldTruthsCard() {
  const card = el("div", { class: "card" });
  add(card, el("h2", { text: "World truths" }));
  add(card, el("p", { class: "muted", text: "Two tables that set the ground everything else stands on: where this happens, and what is already wrong there." }));
  const row = el("div", { class: "btn-row" });
  for (const id of ["location-archetype", "background-problem"]) {
    const t = gumTable(id);
    add(row, el("button", { class: "btn", onclick: () => fireOne(id) }, t.name));
  }
  add(card, row);
  return card;
}

// --- the grand oracle: three words -----------------------------------------
function renderGrand(host) {
  add(host, el("h1", { text: "Grand oracle" }));
  add(host, bookTag("forge"));
  add(host, explain([
    "Three d100 tables — an action, an adjective and a subject — for the moment no specific oracle fits.",
    "Read the three words together and let them mean something. That interpretation is the answer; the words are only the prompt.",
  ], "gum-what", openRule));
  maybeNotice(host);

  if (last) add(host, renderLast());

  const card = el("div", { class: "card" });
  add(card, el("p", { class: "muted", text: "Roll all three, or just the one you are missing." }));
  const row = el("div", { class: "btn-row" });
  for (const id of GUM_GRAND) {
    const t = gumTable(id);
    add(row, el("button", { class: "btn", onclick: () => fireOne(id) }, t.name));
  }
  add(card, row);
  add(host, card);

  actionBar({
    label: "Roll all three",
    context: "action · adjective · subject",
    onClick: () => fireSet(GUM_GRAND, "Grand oracle"),
  });
}

// --- a section of generators ------------------------------------------------
function renderSectionTables(host, sectionId) {
  const sec = gumSection(sectionId);
  const tables = GUM_TABLES.filter((t) => t.section === sectionId);
  add(host, el("h1", { text: sec ? sec.name : "Forge" }));
  add(host, bookTag("forge"));
  add(host, explain([
    sec ? sec.blurb : "",
    "GUM's strength is combination: roll several tables for one subject, or the same table twice, and read the results together.",
    "Nothing here is binding. Interpret freely to fit your world, tone and theme.",
  ], "gum-what", openRule));
  maybeNotice(host);

  if (last) add(host, renderLast());

  // Grouped by the book's own subject headings, so a whole subject rolls at once.
  const groups = [];
  for (const t of tables) {
    const g = groups.find((x) => x.name === t.group);
    if (g) g.tables.push(t);
    else groups.push({ name: t.group, tables: [t] });
  }

  for (const g of groups) {
    const card = el("div", { class: "card" });
    add(card, el("div", { class: "card-head" },
      el("h3", { text: g.name }),
      el("span", { class: "cite", text: `GUM p.${g.tables[0].page}` })
    ));
    for (const t of g.tables) {
      add(card, el("div", { class: "node-row" },
        el("span", { class: "node-txt" },
          el("strong", { text: t.name }), el("br"),
          el("span", { class: "muted", text: t.blurb })),
        el("button", {
          class: "btn small die-btn", "data-d": String(t.die), "aria-label": `Roll ${t.name} — d${t.die}`,
          onclick: () => fireOne(t.id),
        }, `d${t.die}`)
      ));
    }
    if (g.tables.length > 1) {
      add(card, el("button", {
        class: "btn wide",
        onclick: () => fireSet(g.tables.map((t) => t.id), g.name),
      }, `Roll all of ${g.name}`));
    }
    add(card, tableDetails(g.tables));
    add(host, card);
  }
}

function tableDetails(tables) {
  const d = el("details", { class: "explain" },
    el("summary", null, `The whole ${tables.length === 1 ? "table" : "set"}`));
  const body = el("div", { class: "body table-scroll" });
  for (const t of tables) {
    add(body, el("h3", { text: `${t.name} — d${t.die}` }));
    const table = el("table", { class: "rows" });
    t.rows.forEach((r, i) => {
      add(table, el("tr", null,
        el("td", { class: "r", text: String(i + 1) }),
        el("td", { text: r })
      ));
    });
    add(body, table);
  }
  add(d, body);
  return d;
}

// --- rolling -----------------------------------------------------------------
function fireOne(tableId) {
  const r = rollGum({ tableId });
  last = { result: r, label: r.table.name };
  journalRoll(r, {
    kind: "gum", title: `${r.table.name} — ${r.answer}`, detail: diceText(r.dice),
  });
  announce(`${r.table.name}: ${r.answer}`);
  render();
}

function fireSet(ids, label) {
  const r = rollGumSet(ids);
  last = { result: r, label };
  journalRoll(r, {
    kind: "gum", title: label,
    detail: r.parts.map((p) => `${p.table.name}: ${p.answer}`).join(" · "),
  });
  announce(`${label}: ${r.parts.length} results`);
  render();
}

function renderLast() {
  const { result, label } = last;
  const parts = result.kind === "gum-set" ? result.parts : [result];

  const extra = el("div");
  // Where a result goes, said before the results: Keep it → sat under all six
  // lines, below the screen's edge, and both beginners read the seed as having
  // nowhere to go (comprehension test, 2026-12-25).
  add(extra, el("div", { class: "keep-top" },
    el("p", { class: "muted", text: "Keep a line to send it into your game — a plot node, the cast, the mission, the journal." }),
    el("button", { class: "btn small", onclick: () => keepDialog(parts, label) }, "Keep it →")));
  if (parts.length > 1) {
    for (const p of parts) {
      add(extra, el("div", { class: "entry" },
        el("div", { class: "entry-head" },
          el("span", { class: "entry-kind", text: p.table.name }),
          el("span", { class: "entry-ts", text: `d${p.table.die} ${p.roll}` })
        ),
        el("div", { text: p.answer }),
        el("button", {
          class: "btn small ghost",
          onclick: () => { fireOne(p.tableId); },
        }, "Re-roll this one")
      ));
    }
  }

  return resultCard({
    bot: result,
    kind: `GUM · ${label}`,
    answer: parts.length === 1 ? parts[0].answer : `${parts.length} results — read them together`,
    second: parts.length === 1 ? parts[0].table.blurb : null,
    dice: result.dice,
    extra,
    actions: [
      {
        label: "Re-roll", primary: true,
        onClick: () => {
          if (result.kind === "gum-set") fireSet(parts.map((p) => p.tableId), label);
          else fireOne(result.tableId);
        },
      },
      { label: "Keep it →", onClick: () => keepDialog(parts, label) },
      { label: "Dismiss", onClick: () => { last = null; render(); } },
    ],
  });
}

// A generated result is only useful once it is written somewhere the game reads.
// A rolled idea does nothing until it is written where the game will reach for
// it. GUM is a PREP tool by the book's own division of labour, so the two moments
// that mattered most were the two this dialog served worst:
//
//   · before a game exists — the whole point of the plot seed — where it could
//     only say "there is nowhere to keep this" and drop the result on the floor;
//   · while setting a game up, where the only destinations were plot nodes, the
//     cast and the journal. GUM's own six-table seed is a hook, a motivation, a
//     MISSION, a first lead, a caveat and an opposition, and not one of those
//     could reach the scope's Mission, the game's universe, its tone, or a
//     protagonist.
//
// Both are destinations now, and a roll taken with no game open is carried into
// prep rather than discarded.
function appendInto(existing, text) {
  const was = (existing || "").trim();
  return was ? `${was}\n\n${text}` : text;
}

function keepDialog(parts, label, source = "GUM") {
  const text = parts.map((p) => p.answer).join(" · ");
  const scope = store.currentScope();
  const game = store.activeGame();
  const body = el("div");
  add(body, el("p", { class: "muted", text: "A rolled idea does nothing until it is written down. Put it where the game will reach for it." }));
  add(body, el("div", { class: "card" }, el("p", { text })));

  if (!game) {
    // No game yet is the NORMAL case for a plot seed, not an error state. Carry
    // the result into prep and let the wizard offer it against each field.
    // Mid-prep is the commonest way to arrive here, and saying "Prepare a game"
    // to someone who is already preparing one reads as "start again" — which is
    // what the old call actually did, since startWizard resets the draft.
    const resuming = inWizard();
    add(body, el("p", { class: "muted", text: resuming
      ? "Each line goes into the field it belongs to — the mission, the starting point, the tone — added after anything you have already typed."
      : "No game open yet — which is exactly when a plot seed is most useful. Take it into game prep and each line is written into the field it belongs to, ready to edit." }));
    modal({
      title: "Keep this",
      body,
      actions: [
        {
          label: resuming ? "Take it back to prep" : "Prepare a game with this", primary: true,
          onClick: () => { closeModal(); carryIntoWizard(parts); return true; },
        },
        { label: "Cancel" },
      ],
    });
    return;
  }

  const dest = (labelText, run) => add(body, el("button", {
    class: "btn wide", onclick: () => { closeModal(); run(); },
  }, labelText));

  // 1. The plot-node lists this sheet actually prints.
  if (scope) {
    for (const cat of NODE_CATEGORIES) {
      const slots = nodeSlots(scope, cat.id);
      if (!slots) continue;
      dest(`Write into ${categoryName(scope, cat.id)}`, () => {
        const at = store.writeNodeToFirstEmpty(cat.id, text, slots);
        if (at < 0) toast(`${categoryName(scope, cat.id)} is full — clear a slot first.`);
        else { toast(`Written into ${categoryName(scope, cat.id)}.`, { undo: true }); go("play", "nodes"); }
      });
    }
  }

  // 2. The game's own setting fields, and the scope's. These are what a plot
  // seed, a world truth or a faction is actually FOR. Folded, because they are
  // six destinations and the node lists above are the commoner answer in play.
  const fold = el("details", { class: "acc" },
    el("summary", null, "Into this game's setting or plot sheet"));
  const foldBody = el("div", { class: "acc-body" });
  const into = (labelText, run) => add(foldBody, el("button", {
    class: "btn wide", onclick: () => { closeModal(); run(); },
  }, labelText));

  into("Add to the universe", () => {
    store.updateGame({ universe: appendInto(game.universe, text) });
    toast("Added to the universe.", { undo: true });
    go("more", "home");
  });
  into("Add to the world, tone and theme", () => {
    store.updateGame({ tone: appendInto(game.tone, text) });
    toast("Added to the tone.", { undo: true });
    go("more", "home");
  });
  into("Add to the game's inspiration", () => {
    store.updateGame({ inspiration: appendInto(game.inspiration, text) });
    toast("Added to the inspiration.", { undo: true });
    go("more", "home");
  });
  if (scope) {
    into("Add to this plot sheet's mission", () => {
      store.updateScope({ mission: appendInto(scope.mission, text) });
      toast("Added to the mission.", { undo: true });
      go("more", "home");
    });
    into("Add to the starting point", () => {
      store.updateScope({ startingPoint: appendInto(scope.startingPoint, text) });
      toast("Added to the starting point.", { undo: true });
      go("more", "home");
    });
    into("Add to the game notes", () => {
      store.setScopeNotes(appendInto(scope.notes, text));
      toast("Added to the game notes.", { undo: true });
      go("play", "track");
    });
  }
  add(fold, foldBody);
  add(body, fold);

  // 3. People and places.
  dest("Add as a protagonist", () => {
    promptModal({
      // no-inspire: you have just rolled; this only names the result.
      title: "Name your protagonist", label: "Name",
      hint: text,
      onSubmit: (v) => {
        if (!v) return;
        store.addProtagonist(v, text);
        toast("Added as a protagonist.", { undo: true });
        go("play", "cast");
      },
    });
  });
  dest("Add to the cast as a character", () => {
    promptModal({
      // no-inspire: you have just rolled; this only names the result.
      title: "Name them", label: "Name",
      hint: text,
      onSubmit: (v) => {
        if (!v) return;
        store.addCast("character", v, text);
        toast("Added to the cast.", { undo: true });
        go("play", "cast");
      },
    });
  });
  dest("Add to the cast as a location", () => {
    promptModal({
      // no-inspire: as above.
      title: "Name the place", label: "Name",
      hint: text,
      onSubmit: (v) => {
        if (!v) return;
        store.addCast("location", v, text);
        toast("Added to the cast.", { undo: true });
        go("play", "cast");
      },
    });
  });
  dest("Just keep it in the journal", () => {
    store.addJournal({ kind: "note", title: `Kept from ${source} — ${label}`, detail: text });
    toast("Kept in the journal.", { undo: true });
  });

  modal({ title: "Keep this", body, actions: [{ label: "Cancel" }] });
}

// --- inspiration: three rolled words beside any text field -----------------
// Every text input in the app can ask GUM for three words. This is the one
// mechanism for it (§10.11), mounted *inside* the dialog rather than opening a
// second one — a nested dialog would replace the first and take whatever the
// player had already typed with it.

// Which tables a field reaches for, falling back to the grand oracle.
export function inspireTables(fieldId) {
  const mapped = (GUM_FOR_FIELDS[fieldId] || []).filter((id) => gumTable(id));
  return mapped.length ? mapped : GUM_GRAND.filter((id) => gumTable(id));
}

// Three tables from the field's set, starting at an offset that advances on each
// re-roll so a field with more than three does not waste the extras. A field with
// fewer than three rolls repeatedly within the ones it has, which GUM p.3 names
// as its own method.
function pickTables(ids, offset) {
  const out = [];
  for (let i = 0; i < INSPIRE_WORDS; i++) out.push(ids[(offset + i) % ids.length]);
  return out;
}

// Only what the player actually uses is journalled (a recorded decision): the
// dice that produced a kept word are counted, the discarded ones are not.
function keepInspiration(parts, fieldId, multiline = false) {
  // Several parts come from several DIFFERENT tables — a hook, a motivation, a
  // mission — and joining them with a middot produced fragment soup in a field
  // whose own hint asks for a paragraph. Labelled lines instead: the three read
  // as a seed to write from, and each line says what it is.
  const text = parts.length === 1
    ? parts[0].answer
    : parts.map((p) => `${p.table.name}: ${p.answer}`).join(multiline ? "\n" : " · ");
  store.addJournal({
    kind: "gum",
    title: parts.length === 1
      ? `${parts[0].table.name} — ${parts[0].answer}`
      : `Inspiration — ${parts.length} words`,
    detail: `${parts.map((p) => `${p.table.name}: ${p.answer}`).join(" · ")} · kept for ${fieldId}`,
    dice: parts.flatMap((p) => p.dice.map((d) => ({ label: d.label, value: d.value, kept: d.kept }))),
  });
  return text;
}

function inspireFor(fieldId, append, multiline = false, { list = false } = {}) {
  if (!Settings.gum()) return null;
  const ids = inspireTables(fieldId);
  let offset = 0;

  const out = el("div");
  const body = el("div", { class: "body" }, out);
  const block = el("details", { class: "explain inspire" },
    el("summary", null, "Stuck? Roll some ideas"),
    body
  );

  const use = (parts, opts) => append(keepInspiration(parts, fieldId, multiline), opts);

  const show = (parts, all) => {
    out.replaceChildren();
    // Each offer used to be a bare sentence, with the table names in one cite
    // line above in matching order. Three lines from three DIFFERENT tables — a
    // hook, a motivation, a mission — then read as three unrelated sentences,
    // and the player had to map them back by counting. Each line now says what
    // it is, so the set reads as a seed.
    const words = el("div", { class: "btn-col" });
    // A list (plot nodes in prep) takes each result as its own entry, and says
    // so on every offer: a result tapped there used to vanish into whichever
    // slot was empty, with nothing on the card saying that is what it would do.
    if (list) add(out, el("p", { class: "cite ip-how", text: "Tap a result to add it as its own plot node, in the next empty slot — then make it yours: name the who, where or what. “A kind of place: Forgotten ruins…” becomes “The burned-out outpost at Red Ford”." }));
    const picks = [];
    const added = (btn) => {
      btn.disabled = true;
      btn.classList.add("used");
      const tag = btn.querySelector(".ip-add");
      if (tag) tag.textContent = "✓ Added";
    };
    for (const p of parts) {
      const btn = el("button", {
        class: "btn small inspire-pick",
        "aria-label": list ? `Add as a plot node: ${p.answer}` : `Use the ${p.table.name} result: ${p.answer}`,
        onclick: () => { use([p]); if (list) added(btn); },
      },
        GUM_READ_AS[p.tableId] ? el("span", { class: "ip-reads", text: GUM_READ_AS[p.tableId] }) : null,
        el("span", { class: "ip-table", text: `${p.table.name} ${p.roll}` }),
        el("span", { class: "ip-text", text: p.answer }),
        list ? el("span", { class: "ip-add", text: "+ Add as a node" }) : null
      );
      picks.push([p, btn]);
      add(words, btn);
    }
    add(out, words);
    const tools = el("div", { class: "btn-row" });
    add(tools, el("button", {
      class: "btn small primary",
      onclick: () => {
        if (!list) return use(parts);
        // One node per result, each in its own slot.
        for (const [p, btn] of picks) if (!btn.disabled) { use([p], { bulk: true }); added(btn); }
      },
    }, list
      ? (parts.length === INSPIRE_WORDS ? "Add all three as nodes" : `Add all ${parts.length} as nodes`)
      : (parts.length === INSPIRE_WORDS ? "Use all three" : `Use all ${parts.length}`)));
    add(tools, el("button", { class: "btn small", onclick: () => roll() }, "Roll again"));
    // GUM p.3's own method is combination, so the whole mapped set stays one tap
    // away — rendered here rather than in a dialog of its own.
    if (!all && ids.length > INSPIRE_WORDS) {
      add(tools, el("button", {
        class: "btn small ghost", onclick: () => rollAll(),
      }, `All ${ids.length} tables`));
    }
    add(out, tools);
  };

  // Rolling the same table more than once is GUM p.3's own method, but showing
  // the identical row twice as two separate offers is not an offer — it is a
  // bug the player can see. Re-roll a repeat, bounded, and accept a duplicate
  // rather than loop if the table is too small to avoid one.
  function rollDistinct(tableIds) {
    const out = [];
    for (const id of tableIds) {
      let pick = rollGum({ tableId: id });
      for (let tries = 0; tries < 8 && out.some((p) => p.answer === pick.answer); tries++) {
        pick = rollGum({ tableId: id });
      }
      out.push(pick);
    }
    return out;
  }

  const roll = () => {
    // A field asking for a PARAGRAPH gets the whole mapped set, not three of it.
    // The mission field maps to exactly GUM's six-table plot seed, and three of
    // six is neither the book's method (all six, read together) nor a paragraph
    // — it is three disconnected fragments, which is what this looked like in
    // play.
    if (multiline && ids.length > INSPIRE_WORDS) return rollAll();
    const picks = pickTables(ids, offset);
    offset = (offset + INSPIRE_WORDS) % ids.length;
    show(rollDistinct(picks), false);
  };

  const rollAll = () => show(rollDistinct(ids), true);

  // Nothing is rolled until the block is opened: PUM p.10 asks you not to roll
  // when you already know, and an unopened field is a field you may well know.
  block.addEventListener("toggle", () => {
    if (block.open && !out.firstChild) roll();
  });
  return block;
}

registerInspire(inspireFor);

// --- the player's own tables -------------------------------------------------
// A table typed in from a book this app has never read. Deliberately NOT behind
// the GUM toggle: switching GUM off means "I do not own that book", and it must
// not take away a table the player wrote themselves. They live at app level
// (§4.3) rather than inside a game, because a table copied out of your own
// rulebook is worth having in the next campaign too.

let lastTable = null;

function resetTables() { lastTable = null; }
registerClearer(resetTables);

export function renderTables(host) {
  add(host, el("h1", { text: "My tables" }));
  add(host, explain([
    "Your own random tables, typed or pasted in — the d66 from your rulebook, a list of tavern names, whatever this game keeps reaching for.",
    "They are not PUM, SUM or GUM: the app rolls them and files the answer, and makes no claim about what is in them.",
    "They belong to you rather than to one game, so a table written for one campaign is there for the next.",
  ], "my-tables", openRule));

  const list = store.tables();
  if (lastTable) add(host, tableResult());
  if (Settings.gum()) add(host, seeAlso("GUM's forty-three tables", "Go to the Forge", () => go("more", "forge")));

  if (!list.length) {
    add(host, emptyState(
      "No tables of your own yet",
      "Paste in a numbered list — one row per line — and the app will roll on it, journal the answer, and let you keep it where the game reaches for it.",
      { label: "New table", onClick: () => tableDialog(null) }
    ));
  }

  for (const t of list) {
    const card = el("div", { class: "card" });
    add(card, el("div", { class: "card-head" },
      el("h2", { text: t.name }),
      el("span", { class: "cite", text: `d${t.die} · ${t.rows.length} rows` })
    ));
    add(card, el("p", { class: "muted", text: t.rows.slice(0, 3).join(" · ") + (t.rows.length > 3 ? " …" : "") }));
    add(card, el("div", { class: "btn-row" },
      el("button", { class: "btn primary", onclick: () => rollTable(t) }, `Roll 1d${t.die}`),
      el("button", { class: "btn small ghost", onclick: () => tableDialog(t) }, "Edit"),
      el("button", {
        class: "btn small ghost",
        onclick: () => confirmModal({
          title: `Delete ${t.name}?`,
          message: "The table is removed. Anything you already rolled from it stays in the journal.",
          confirmLabel: "Delete", danger: true,
          onConfirm: () => { store.removeTable(t.id); toast("Deleted.", { undo: true }); render(); },
        }),
      }, "Delete")
    ));
    add(host, card);
  }

  actionBar({
    label: "New table",
    context: list.length ? `${list.length} of your own` : "paste a numbered list",
    onClick: () => tableDialog(null),
  });
}

function rollTable(t) {
  const roll = die(t.die);
  // A die bigger than the list — a d66 written as 36 rows, a d100 with gaps —
  // is the player's business. Rolling past the end says so rather than pretending.
  const answer = t.rows[roll - 1] || "(no row at that number — roll again, or say what it means)";
  const entry = store.addJournal({
    kind: "table", title: `${t.name} — ${answer}`, detail: `d${t.die} ${roll}`,
    dice: [{ label: `d${t.die}`, value: roll, kept: true }],
  });
  lastTable = { table: t, roll, answer, journalId: entry ? entry.id : null };
  render();
}

function tableResult() {
  const { table, roll, answer } = lastTable;
  return resultCard({
    bot: { kind: "table", tableId: table.id, die: table.die, rows: table.rows.length, roll, answer },
    kind: `My tables · ${table.name}`,
    answer,
    dice: [{ label: `d${table.die}`, value: roll, kept: true }],
    actions: [
      { label: "Re-roll", primary: true, onClick: () => rollTable(table) },
      {
        label: "Keep it →",
        onClick: () => keepDialog(
          [{ answer, table: { die: table.die, name: table.name }, roll, tableId: table.id }],
          table.name, "my tables"
        ),
      },
      { label: "Dismiss", onClick: () => { lastTable = null; render(); } },
    ],
  });
}

// One dialog for new and for edit: a name, and the rows as text. Pasting is how
// a table actually arrives — out of a PDF, a web page, a friend's message — so
// the box takes what a paste looks like and strips the numbering rather than
// asking for one row at a time.
function tableDialog(existing) {
  const name = el("input", { type: "text", placeholder: "What goes wrong in the market" });
  name.value = existing ? existing.name : "";
  const rows = el("textarea", { placeholder: "1. A pickpocket, already gone\n2. The watch, asking for papers\n3. Someone calls you by a name you used to have" });
  rows.value = existing ? existing.rows.join("\n") : "";
  const dieBox = el("input", { type: "number", min: "1", max: "1000" });
  dieBox.value = existing ? String(existing.die) : "";

  const parse = () => rows.value.split(/\r?\n/)
    // "1. foo", "1) foo", "1 - foo", "01 foo" — every way a table is printed.
    .map((l) => l.replace(/^\s*\d+\s*[.)\-:—]?\s*/, "").trim())
    .filter(Boolean);

  return modal({
    title: existing ? "Edit table" : "New table",
    body: el("div", null,
      el("p", { class: "muted", text: "Paste a numbered list and the numbers are stripped for you. One row per line." }),
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Table name" }), name),
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Rows" }), rows),
      el("label", { class: "field" },
        el("span", { class: "lbl", text: "Die" }),
        dieBox,
        el("div", { class: "hint", text: "Leave it blank to roll one die per row. Set it higher if your table is a d66 or a d100 with gaps." })
      )
    ),
    actions: [
      {
        label: "Save", primary: true,
        onClick: () => {
          const parsed = parse();
          if (!parsed.length) { toast("Type or paste at least one row."); return true; }
          const patch = {
            name: name.value.trim() || "Untitled table",
            rows: parsed,
            die: Math.max(1, Number(dieBox.value) || parsed.length),
          };
          if (existing) store.updateTable(existing.id, patch);
          else store.addTable(patch);
          toast(existing ? "Table saved." : "Table added.", { undo: true });
          render();
        },
      },
      { label: "Cancel" },
    ],
  });
}
