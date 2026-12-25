// The More tab: home, the rules library, the tutorial, and settings.

import { el, add, fmtTime, APP_VERSION } from "./core.js";
import { explain, modal, confirmModal, toast, emptyState, inlineRow, defRow, actionBar,
  inspireBlock } from "./ui.js";
import * as store from "./store.js";
import { Settings, applyTheme, cycleTheme } from "./settings.js";
import { plotSheet } from "./rules.js";
import {
  scopeSummary, crossed, trackLength, hasTrack, isResolved, isEnded, nodeList, currentSection,
  categoryName,
} from "./derived.js";
import { sectionNav, go, render } from "./router.js";
import { startWizard, inWizard, renderWizard, addScopeDialog } from "./wizard.js";
import { renderTutorial } from "./tutorial.js";
import { renderForge, renderTables } from "./forge.js";
import * as media from "./media.js";
import { whichBody } from "./coach.js";
import { RULES_LIBRARY, GLOSSARY } from "../data-rules-library.js";
import { PLAY_STATES, FLOWCHART, ADVICE, ADVANCED, MACHINES, NEW_TO_SOLO } from "../data-guidance.js";
import { PUM_ERRATA, NODE_CATEGORIES } from "../data-pum-plot.js";
import { GUM_ERRATA, INSPIRE_ABSENT } from "../data-gum.js";

let ruleSearch = "";
let pendingRuleId = null;
let pendingTermId = null;

export function renderMore(host, section) {
  // The wizard lives on Home. It must not hijack the other More routes, or the
  // section nav reads as broken while a game is being prepared (§6.3.9).
  // Prep takes the whole screen: the tabs step aside while a game is made, and
  // Back, Next and Cancel are the way round.
  if (inWizard() && section === "home") { document.body.classList.add("in-prep"); return renderWizard(host); }
  add(host, sectionNav("more", section));
  if (inWizard()) {
    add(host, el("div", { class: "card" },
      el("h3", { text: "A game is half-prepared" }),
      el("p", { class: "muted", text: "Your draft is still here — nothing is lost." }),
      el("button", { class: "btn primary wide", onclick: () => go("more", "home") },
        "Back to preparing it")
    ));
  }
  if (section === "forge") return renderForge(host);
  if (section === "tables") return renderTables(host);
  if (section === "library") return renderLibrary(host);
  if (section === "tutorial") return renderTutorial(host);
  if (section === "settings") return renderSettings(host);
  return renderHome(host);
}

// Open a rules-library entry, expanded and scrolled to (§6.6 layer 2).
export function openRule(id) {
  pendingRuleId = id;
  go("more", "library");
}

// Open one glossary entry, the same way. This is what every chip under every
// "what this does" note taps into (§6.6 layer 0).
export function openTerm(id) {
  pendingTermId = id;
  go("more", "library");
}

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------
function renderHome(host) {
  const game = store.activeGame();
  add(host, el("h1", { text: "Unfolding Machines" }));
  add(host, el("p", { class: "lede", text: "A play aid for the Plot Unfolding Machine v9 and the Scene Unfolding Machine v8." }));

  if (!game) {
    add(host, explain([
      "Two machines in one app. PUM manages your plot: what happens next, and how close this thread is to resolving. SUM fills in the scene PUM opened, and the people in it.",
      "Neither book resolves tasks — bring your own RPG for that, or narrate the outcome yourself.",
    ]));
    // Above the fold, and not behind a fold: measured on the first run, a
    // stranger met five book terms before anything said they were the one who
    // had to talk. This is the app's shortest possible answer to "what is a
    // solo RPG", and it is only ever shown before the first game exists.
    add(host, newToSoloCard());
    // On the cold open the machines are three drawn plates, not a closed line.
    add(host, machinesCard({ open: true }));
    // Every other screen pins its primary action; the very first screen a new
    // player sees was the one that did not.
    actionBar({
      label: "Prepare a game",
      context: "four steps, then play",
      secondary: { label: "Walkthrough", onClick: () => go("more", "tutorial") },
      onClick: () => startWizard(),
    });
    return;
  }

  const scope = store.currentScope();
  add(host, explain([
    "Everything about this game in one place: which plot sheet is live, how far its track has run, and whether a scene is open.",
    "A longer game is several plot sheets, one per plot scope. Finished ones stay here as a record.",
  ]));

  // The named next step (§6.3.7): the book's own prep list, until it is done.
  const todo = [];
  if (!scope.startingPoint) todo.push({ text: "Decide the starting point and what is introduced there", to: () => go("play", "track") });
  if (!game.protagonists.length) todo.push({ text: "Create your protagonists", to: () => go("play", "cast") });
  const sheet = plotSheet(scope.sheetId);
  // Count only the lists this sheet actually prints: a legacy save can carry
  // entries in a list the current sheet hides, and those are not prep done.
  const writtenNodes = NODE_CATEGORIES.some((c) =>
    nodeList(scope, c.id).some((s) => s && s.trim()));
  if (sheet && sheet.nodeSlots && !writtenNodes) {
    todo.push({ text: "Write some plot nodes for this scope", to: () => go("play", "nodes") });
  }
  if (todo.length) {
    const card = el("div", { class: "card" });
    add(card, el("h2", { text: "Before you play" }));
    for (const t of todo) {
      add(card, el("button", { class: "btn wide", onclick: t.to }, t.text));
    }
    add(host, card);
  }

  // The game's card is its cover: a title page, with the track drawn as a dial.
  const cur = el("div", { class: "card cover" });
  if (hasTrack(scope)) {
    const pct = Math.round((crossed(scope) / trackLength(scope)) * 100);
    add(cur, el("div", { class: "gauge", "aria-hidden": "true", style: `--p:${pct}` }));
  }
  add(cur, el("div", { class: "card-head" },
    el("h2", { text: game.title }),
    el("span", { class: "cite", text: game.universe || "" })
  ));
  add(cur, inlineRow("Plot sheet", sheet ? sheet.name : "—"));
  add(cur, inlineRow("Storyline", scope.name));
  // Long values stack; short values sit inline (§6.5).
  if (scope.mission) add(cur, defRow("Mission", scope.mission));
  if (scope.startingPoint) add(cur, defRow("Starting point", scope.startingPoint));
  if (hasTrack(scope)) {
    add(cur, inlineRow("Track", `${crossed(scope)}/${trackLength(scope)}${currentSection(scope) ? " · " + currentSection(scope).name : ""}`));
  }
  add(cur, inlineRow("Scene", scope.openScene ? "open" : "none open"));
  add(cur, inlineRow("Journal", `${game.journal.length} entries`));
  // The bar pinned below already carries the plot sheet and the scene, so the
  // cover offers only what the bar does not — save when the bar has moved on to
  // the next storyline, and the plot sheet would otherwise be a tab away.
  const finished = isEnded(scope) && game.journal.some((e) => e.kind === "ending" && e.scopeId === scope.id);
  add(cur, el("div", { class: "btn-row cover-actions" },
    finished ? el("button", { class: "btn", onclick: () => go("play", "track") }, "Go to the plot sheet") : null,
    el("button", { class: "btn small ghost", onclick: () => editGame(game) }, "Edit")
  ));
  add(host, cur);

  // The scopes of this game
  const scopes = el("div", { class: "card scope-list" });
  add(scopes, el("div", { class: "card-head" },
    el("h3", { text: "Plot sheets in this game" }),
    el("span", { class: "cite", text: String(game.scopes.length) })
  ));
  for (const s of game.scopes) {
    const active = s.id === game.activeScopeId;
    add(scopes, el("div", { class: "entry" },
      el("div", { class: "entry-head" },
        el("span", { class: "entry-title", text: s.name }),
        active ? el("span", { class: "pill on", text: "active" }) : null,
        el("span", { class: "entry-ts", text: scopeSummary(s) })
      ),
      el("div", { class: "btn-row", style: "margin-top:.3rem" },
        active ? null : el("button", {
          class: "btn small",
          onclick: () => { store.setActiveScope(s.id); go("play", "track"); },
        }, "Switch to this"),
        el("button", {
          class: "btn small ghost",
          onclick: () => editScope(s),
        }, "Edit"),
        game.scopes.length > 1 ? el("button", {
          class: "btn small ghost",
          onclick: () => confirmModal({
            title: `Delete "${s.name}"?`,
            message: "Its track, plot nodes and open scene are deleted. Journal entries stay. This can be undone once from Settings.",
            confirmLabel: "Delete", danger: true,
            onConfirm: () => { store.deleteScope(s.id); render(); },
          }),
        }, "Delete") : null
      )
    ));
  }
  add(scopes, el("button", { class: "btn wide", onclick: () => addScopeDialog() }, "New plot sheet"));
  add(host, scopes);

  add(host, gamesCard(game));
  add(host, machinesCard());

  // A storyline that is finished and written down has one next move: the next
  // plot sheet. Pinning "Go to the plot sheet" there sent the coach's own
  // "Start the next plot sheet" round in a circle between Home and Play.
  if (isEnded(scope) && game.journal.some((e) => e.kind === "ending" && e.scopeId === scope.id)) {
    actionBar({
      label: "New plot sheet",
      context: `${scope.name} · finished`,
      secondary: { label: "Read it", onClick: () => go("journal", "entries") },
      onClick: () => addScopeDialog(),
    });
    return;
  }
  actionBar({
    label: "Go to the plot sheet",
    context: hasTrack(scope)
      ? `${scope.name} · ${crossed(scope)}/${trackLength(scope)}`
      : scope.name,
    secondary: {
      label: scope.openScene ? "Scene" : "Open scene",
      onClick: () => go("scene", "arc"),
    },
    onClick: () => go("play", "track"),
  });
}

export function editGame(game) {
  const title = el("input", { type: "text", value: game.title });
  const universe = el("input", { type: "text", value: game.universe });
  const tone = el("input", { type: "text", value: game.tone });
  const inspiration = el("textarea", null);
  inspiration.value = game.inspiration || "";
  modal({
    title: "This game",
    body: el("div", null,
      el("p", { class: "muted", text: "The world you are playing in, and what you are drawing on. None of it is locked — a game's tone can change once you have played a scene in it." }),
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Name this game" }), title),
      inspireBlock("game-title", title),
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Universe or RPG" }), universe),
      el("label", { class: "field" }, el("span", { class: "lbl", text: "World, tone and theme" }), tone),
      inspireBlock("game-tone", tone),
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Inspiration" }), inspiration),
      inspireBlock("game-inspiration", inspiration)
    ),
    actions: [
      {
        label: "Save", primary: true,
        onClick: () => {
          store.updateGame({
            title: title.value.trim() || game.title,
            universe: universe.value.trim(),
            tone: tone.value.trim(),
            inspiration: inspiration.value,
          });
          render();
        },
      },
      { label: "Cancel" },
    ],
  });
}

export function editScope(s) {
  const name = el("input", { type: "text", value: s.name });
  const mission = el("textarea", null);
  mission.value = s.mission || "";
  const start = el("textarea", null);
  start.value = s.startingPoint || "";
  modal({
    title: "Plot sheet",
    body: el("div", null,
      el("p", { class: "muted", text: "One thread of the story: the goal this sheet is about, how it began, and what you are trying to find out. A game can hold several, one after another." }),
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Plot scope name" }), name),
      // no-inspire: see INSPIRE_ABSENT — a scope name is a handle for the
      // player's own fiction, which GUM has no table for.
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Mission" }), mission),
      inspireBlock("scope-mission", mission),
      el("label", { class: "field" }, el("span", { class: "lbl", text: "Starting point" }), start),
      inspireBlock("scope-start", start)
    ),
    actions: [
      {
        label: "Save", primary: true,
        onClick: () => {
          const was = store.activeGame().activeScopeId;
          store.setActiveScope(s.id);
          store.updateScope({
            name: name.value.trim() || s.name,
            mission: mission.value,
            startingPoint: start.value,
          });
          if (was !== s.id) store.setActiveScope(was);
          render();
        },
      },
      { label: "Cancel" },
    ],
  });
}

function gamesCard(current) {
  const card = el("div", { class: "card" });
  // Archiving is a shelving action, so an archived game sinks below the live
  // ones rather than sitting among them wearing a label.
  const all = [...store.games()].sort((a, b) => (a.archivedAt ? 1 : 0) - (b.archivedAt ? 1 : 0));
  add(card, el("div", { class: "card-head" },
    el("h3", { text: "Your games" }),
    el("span", { class: "cite", text: String(all.length) })
  ));
  // A shelf: each game a cover, side by side, the open one standing forward.
  const shelf = el("div", { class: "shelf" });
  for (const g of all) {
    const active = current && g.id === current.id;
    add(shelf, el("div", { class: `entry book${active ? " open" : ""}${g.archivedAt ? " archived" : ""}` },
      el("div", { class: "entry-head" },
        el("span", { class: "entry-title", text: g.title }),
        g.archivedAt ? el("span", { class: "pill", text: "archived" }) : null,
        active ? el("span", { class: "pill on", text: "open" }) : null
      ),
      el("div", { class: "entry-detail", text: [g.universe, `${g.scopes.length} plot sheet${g.scopes.length === 1 ? "" : "s"}`].filter(Boolean).join(" · ") }),
      el("div", { class: "btn-row", style: "margin-top:.3rem" },
        active ? null : el("button", {
          class: "btn small", onclick: () => { store.setActiveGame(g.id); go("play", "track"); },
        }, "Open"),
        el("button", {
          class: "btn small ghost",
          onclick: () => { store.archiveGame(g.id, !g.archivedAt); render(); },
        }, g.archivedAt ? "Restore" : "Archive")
      )
    ));
  }
  add(card, shelf);
  add(card, el("button", { class: "btn wide primary", onclick: () => startWizard() }, "Prepare another game"));
  return card;
}

function newToSoloCard() {
  const card = el("div", { class: "card solo-card" });
  // The unfolding machine itself — decoration, so it says nothing to a reader.
  add(card, el("div", { class: "hero", "aria-hidden": "true" }));
  add(card, el("h2", { text: NEW_TO_SOLO.title }));
  const row = el("ol", { class: "solo-steps" });
  for (const st of NEW_TO_SOLO.steps) {
    add(row, el("li", { "data-art": st.art },
      el("span", { class: "solo-art", "aria-hidden": "true" }),
      el("span", { text: st.k })));
  }
  add(card, row);
  const more = el("details", { class: "rows-fold" }, el("summary", null, "Tell me more"));
  const ul = el("ul", { class: "plain" });
  for (const p of NEW_TO_SOLO.points) add(ul, el("li", { text: p }));
  add(more, el("div", { class: "body" }, ul, el("p", { class: "cite", text: "The app's own words, not the books'." })));
  add(card, more);
  return card;
}

// The three books, folded: reference for the curious, not a step of play. On
// the Table the same answer is the three big buttons.
function machinesCard({ open = false } = {}) {
  const card = el("details", { class: "card machines rows-fold", open: open || undefined },
    el("summary", null, "The machines — which do I need?"));
  const body = el("div", { class: "body" });
  add(body, whichBody());
  add(body, el("p", { class: "cite", text: "What each book is for:" }));
  for (const m of MACHINES) {
    const d = el("details", { class: "acc" }, el("summary", null, m.name));
    add(d, el("div", { class: "acc-body" },
      el("p", { text: m.text }),
      el("p", { class: "cite", text: m.version })
    ));
    add(body, d);
  }
  add(card, body);
  return card;
}

// ---------------------------------------------------------------------------
// Rules library
// ---------------------------------------------------------------------------
function renderLibrary(host) {
  add(host, el("h1", { text: "Rules" }));
  add(host, explain([
    "One entry per rule the app automates, in the app's own words, with the page cited.",
    "Entries marked 'guidance only' are things the books say that the app deliberately does not enforce.",
  ]));

  const search = el("input", { type: "text", placeholder: "Search the rules…", value: ruleSearch });
  search.addEventListener("input", () => { ruleSearch = search.value; render(); search.focus(); });
  add(host, el("label", { class: "field" },
    el("span", { class: "lbl", text: "Search" }), search
  ));

  const q = ruleSearch.trim().toLowerCase();
  let hits = 0;
  add(host, glossaryCard(q));
  for (const group of RULES_LIBRARY) {
    const entries = group.entries.filter((e) =>
      !q || e.title.toLowerCase().includes(q) || e.body.toLowerCase().includes(q));
    if (!entries.length) continue;
    // Forty collapsed entries still made a 4.7-screen wall. The groups fold too,
    // and a search opens whatever it matched.
    const card = el("div", { class: "card" });
    const groupBody = el("div");
    const groupFold = el("details", { class: "acc group" , open: (!!q) || undefined },
      el("summary", null,
        group.group,
        el("span", { class: "pill", text: String(entries.length) })
      ),
      groupBody
    );
    add(card, groupFold);
    for (const e of entries) {
      hits += 1;
      const open = (!!q) || pendingRuleId === e.id;
      const d = el("details", { class: "acc", id: "rule-" + e.id, open: open || undefined },
        el("summary", null,
          e.title,
          e.automated === false ? el("span", { class: "pill", text: "guidance" }) : null
        ),
        el("div", { class: "acc-body" },
          el("p", { text: e.body }),
          el("p", { class: "cite", text: e.page })
        )
      );
      if (pendingRuleId === e.id) { d.classList.add("flash"); groupFold.open = true; }
      add(groupBody, d);
    }
    add(host, card);
  }

  if (!hits) {
    add(host, emptyState("Nothing matches", `No rule mentions “${ruleSearch}”.`,
      { label: "Clear the search", onClick: () => { ruleSearch = ""; render(); } }));
  }

  add(host, guidanceCard());
  add(host, errataCard());
  if (Settings.gum()) add(host, noRollCard());

  if (pendingTermId) {
    const target = pendingTermId;
    pendingTermId = null;
    requestAnimationFrame(() => {
      const node = document.getElementById("term-" + target);
      if (node) node.scrollIntoView({ block: "center" });
    });
  }

  if (pendingRuleId) {
    const target = pendingRuleId;
    pendingRuleId = null;
    requestAnimationFrame(() => {
      const node = document.getElementById("rule-" + target);
      if (node) node.scrollIntoView({ block: "center" });
    });
  }
}

// "What is a plot scope?" has no answer in a library organised rule by rule.
// The glossary answers it, in two layers: a first group that assumes the reader
// has never played a solo RPG at all, then the machinery.
// A search's words, marked where they fall in a term or its definition.
function marked(text, q) {
  if (!q || !text) return text;
  const at = text.toLowerCase().indexOf(q);
  if (at < 0) return text;
  return el("span", null, text.slice(0, at), el("mark", { text: text.slice(at, at + q.length) }), marked(text.slice(at + q.length), q));
}

function glossaryCard(q) {
  const terms = GLOSSARY.filter((g) => !q
    || g.term.toLowerCase().includes(q)
    || g.body.toLowerCase().includes(q)
    || (g.more || "").toLowerCase().includes(q)
    || (g.aka || []).some((a) => a.includes(q)));
  if (!terms.length) return null;
  const card = el("div", { class: "card glossary" });
  const body = el("div");
  // The one card in the library whose whole job is to answer "what does that
  // word mean". Folded shut it answered nothing, so it opens by default; the
  // rule groups below it stay folded, which is what keeps the screen short.
  const fold = el("details", { class: "acc group", open: true },
    el("summary", null, "Glossary", el("span", { class: "pill", text: String(terms.length) })),
    body
  );
  // An A–Z index rail over the terms: the glossary is grouped by topic, which
  // is right for reading and slow for looking one word up.
  const firsts = new Map();
  for (const g of terms) {
    const l = g.term.trim()[0].toUpperCase();
    if (!firsts.has(l)) firsts.set(l, g.id);
  }
  const rail = el("nav", { class: "az-rail", "aria-label": "Glossary index" });
  for (const l of [...firsts.keys()].sort()) {
    add(rail, el("button", {
      type: "button", "aria-label": `Terms starting with ${l}`,
      onclick: () => {
        const first = terms.filter((g) => g.term.trim()[0].toUpperCase() === l)
          .map((g) => document.getElementById("term-" + g.id)).filter(Boolean)
          .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
        if (first) { first.scrollIntoView({ block: "center" }); first.classList.add("flash"); }
      },
    }, l));
  }
  if (!q && firsts.size > 3) add(body, rail);
  for (const group of [...new Set(terms.map((g) => g.group || "Terms"))]) {
    add(body, el("h4", { class: "term-group", text: group }));
    for (const g of terms.filter((x) => (x.group || "Terms") === group)) {
      const row = el("div", { class: "defrow", id: "term-" + g.id },
        el("span", { class: "k" }, marked(g.term, q)),
        el("span", { class: "v" },
          marked(g.body, q),
          g.more ? el("span", { class: "muted", text: " " + g.more }) : null,
          el("span", { class: "cite", text: " " + g.page })
        )
      );
      if (pendingTermId === g.id) row.classList.add("flash");
      add(body, row);
    }
  }
  add(card, fold);
  return card;
}

function guidanceCard() {
  const card = el("div", { class: "card" });
  // Grouped like the rule sections below it: the library is a place you look
  // something up in, and four chapters of prose left permanently open pushed
  // the glossary — the card people actually arrive for — off the screen.
  const group = el("details", { class: "acc group" },
    el("summary", null, "From the books", el("span", { class: "pill", text: "4" })));
  const inner = el("div");
  add(group, inner);
  add(card, group);
  const shelf = { append: (n) => add(inner, n) };

  const states = el("details", { class: "acc" }, el("summary", null, "The three play states"));
  const sBody = el("div", { class: "acc-body" });
  for (const s of PLAY_STATES) {
    add(sBody, el("p", null, el("strong", { text: `${s.n}. ${s.name} — ` }), s.text));
  }
  add(sBody, el("p", { class: "cite", text: "PUM p.4" }));
  add(states, sBody);
  shelf.append(states);

  const flow = el("details", { class: "acc" }, el("summary", null, "The playing flowchart"));
  const fBody = el("div", { class: "acc-body" });
  for (const f of FLOWCHART) {
    add(fBody, el("p", null,
      el("strong", { text: f.q }), el("br"),
      el("span", { class: "muted", text: `Yes → ${f.yes}` }), el("br"),
      el("span", { class: "muted", text: `No → ${f.no}` })
    ));
  }
  add(fBody, el("p", { class: "cite", text: "PUM p.5" }));
  add(flow, fBody);
  shelf.append(flow);

  const adv = el("details", { class: "acc" }, el("summary", null, "Advice"));
  const aBody = el("div", { class: "acc-body" });
  for (const a of ADVICE) {
    add(aBody, el("p", null, el("strong", { text: a.q + " " }), a.a));
  }
  add(aBody, el("p", { class: "cite", text: "PUM p.10" }));
  add(adv, aBody);
  shelf.append(adv);

  const mech = el("details", { class: "acc" }, el("summary", null, "Advanced mechanics"));
  const mBody = el("div", { class: "acc-body" });
  for (const m of ADVANCED) {
    add(mBody, el("p", null, el("strong", { text: m.name + " — " }), m.text));
  }
  add(mBody, el("p", { class: "cite", text: "PUM p.9" }));
  add(mech, mBody);
  shelf.append(mech);

  return card;
}

// The fields the app deliberately does not roll on, and why. Recorded the way
// ruling A8 records the absent safety tools: a player who notices that one blank
// offers three words and the next does not deserves the reason, not a shrug.
function noRollCard() {
  const card = el("div", { class: "card" });
  const fields = Object.entries(INSPIRE_ABSENT);
  const group = el("details", { class: "acc group" },
    el("summary", null, "Where the app does not roll",
      el("span", { class: "pill", text: String(fields.length) })));
  const inner = el("div");
  add(inner, el("p", { class: "muted", text: "Most text fields offer three GUM words. These do not, because every GUM row is a phrase about fiction — the right shape for a piece of story, the wrong shape for a proper name or a real-world answer. A table pointed at the wrong question reads as noise, so the app says nothing instead." }));
  add(inner, el("p", { class: "cite", text: "GUM p.3" }));
  for (const [field, why] of fields) {
    const d = el("details", { class: "acc" }, el("summary", null, field.replace(/-/g, " ")));
    add(d, el("div", { class: "acc-body" }, el("p", { text: why })));
    add(inner, d);
  }
  add(group, inner);
  add(card, group);
  return card;
}

function errataCard() {
  const card = el("div", { class: "card" });
  const errata = [
    ...PUM_ERRATA.map((e) => ({ ...e, book: "PUM" })),
    ...(Settings.gum() ? GUM_ERRATA.map((e) => ({ ...e, book: "GUM" })) : []),
  ];
  const group = el("details", { class: "acc group" },
    el("summary", null, "Errata", el("span", { class: "pill", text: String(errata.length) })));
  const inner = el("div");
  add(inner, el("p", { class: "muted", text: "Where the books disagree with themselves, or print something twice. The app records the discrepancy rather than quietly correcting it — the printed table is what you would roll on paper." }));
  for (const e of errata) {
    const d = el("details", { class: "acc" }, el("summary", null, `${e.id} · ${e.book} p.${e.page}`));
    add(d, el("div", { class: "acc-body" },
      el("p", { text: e.text }),
      el("p", null, el("strong", { text: "Ruling: " }), e.ruling)
    ));
    add(inner, d);
  }
  add(group, inner);
  add(card, group);
  return card;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
function renderSettings(host) {
  add(host, el("h1", { text: "Settings" }));
  add(host, explain([
    "Optional rules are off unless the books present them as the default. Everything here is stored on this device only.",
  ], null, null, { stay: true }));

  // An index of the page's own sections: nothing folds away, the long column
  // just gets a way to jump.
  const jump = el("nav", { class: "set-jump", "aria-label": "Settings sections" });
  for (const [id, name] of [["set-data", "Your data"], ["set-rules", "Optional rules"], ["set-look", "Appearance"], ["set-about", "About the books"], ["set-danger", "Danger zone"]]) {
    add(jump, el("button", { class: "chip", "data-ico": id.slice(4),
      onclick: () => { const t = document.getElementById(id); if (t) t.scrollIntoView({ block: "start" }); } }, name));
  }
  add(host, jump);

  // Data
  const data = el("div", { class: "card set-card", id: "set-data", "data-ico": "data" });
  add(data, el("h2", { text: "Your data" }));
  add(data, el("p", { class: "muted", text: "Everything lives in this browser's local storage. Nothing is sent anywhere. Export regularly — a game you cannot take with you is a rental." }));
  // Files are the one thing a plain export leaves behind, so the size of what
  // would be left behind is stated here rather than discovered on another device.
  const storage = el("p", { class: "cite", text: "Checking file storage…" });
  add(data, storage);
  media.usage().then((u) => {
    if (!u.ok) { storage.textContent = media.unavailableReason(); return; }
    storage.textContent = u.count
      ? `${u.count} file${u.count === 1 ? "" : "s"} · ${media.fmtBytes(u.bytes)}`
        + (u.quota ? ` of roughly ${media.fmtBytes(u.quota)} this browser allows` : "")
        + ". Export everything carries them; Export JSON does not."
      : "No files stored. Export JSON carries the whole record.";
  });
  add(data, el("div", { class: "btn-row" },
    el("button", { class: "btn", onclick: exportData }, "Export JSON"),
    el("button", { class: "btn", onclick: importData }, "Import JSON")
  ));
  add(data, el("div", { class: "btn-row", style: "margin-top:.4rem" },
    el("button", { class: "btn small", onclick: exportEverything }, "Export everything"),
    el("button", { class: "btn small", onclick: exportReadable }, "Export readable"),
    el("button", {
      class: "btn small",
      onclick: () => {
        const r = store.checkData();
        modal({
          title: "Data check",
          body: el("div", null,
            el("p", { text: r.changed
              ? "Some records needed repair and have been normalized."
              : "Everything checked out — nothing needed repair." }),
            el("p", { class: "muted", text: `${r.games} game(s) · ${r.scopes} plot sheet(s) · ${r.entries} journal entries.` })
          ),
          actions: [{ label: "Close", primary: true }],
        });
      },
    }, "Check my data")
  ));
  add(data, el("div", { class: "btn-row", style: "margin-top:.4rem" },
    el("button", {
      class: "btn small", disabled: !store.canUndo() || undefined,
      onclick: () => {
        const label = store.undoLabel();
        store.undo();
        toast(`Undone: ${label}`);
        render();
      },
    }, store.canUndo() ? `Undo: ${store.undoLabel()}` : "Nothing to undo")
  ));
  add(host, data);

  // Optional rules
  const rules = el("div", { class: "card set-card", id: "set-rules", "data-ico": "rules" });
  add(rules, el("h2", { text: "Optional rules" }));
  add(rules, toggle(
    "Disruption die",
    "Roll a d10 alongside every oracle answer. On a 1 a random prompt interrupts; on a 2 a modified proposal alters the scene. PUM presents this as an optional variant, so it starts off.",
    Settings.disruptionDie(), (v) => { Settings.setDisruptionDie(v); render(); }
  ));
  if (Settings.disruptionDie()) {
    add(rules, toggle(
      "Volatile situation",
      "Widen the modified-proposal range from 2 to 2–5. A 1 is always the only face for a random prompt.",
      Settings.disruptionVolatile(), (v) => { Settings.setDisruptionVolatile(v); render(); }
    ));
  }
  add(rules, toggle(
    "Game Unfolding Machine (GUM v2.2)",
    "The third book's 43 prep tables — plot seeds, factions, locations, objects, a nemesis, creatures, characters, and the grand oracle. Adds a Forge tab. On by default because you supplied the book; turn it off to hide it entirely.",
    Settings.gum(), (v) => { Settings.setGum(v); render(); }
  ));
  add(rules, toggle(
    "Show the \u201cWhat this does\u201d notes expanded",
    "Every screen carries a short note explaining what it is for. They start open and close for good the first time you collapse one — this brings them back.",
    Settings.explainOpen(), (v) => { Settings.setExplainOpen(v); render(); }
  ));
  add(rules, toggle(
    "Enrich descriptive and story oracles",
    "Roll the d100 Description or Focus word with every 1d10 oracle answer. This is the books' default, so it starts on.",
    Settings.autoEnrich(), (v) => { Settings.setAutoEnrich(v); render(); }
  ));
  add(host, rules);

  // Appearance
  const look = el("div", { class: "card set-card", id: "set-look", "data-ico": "look" });
  add(look, el("h2", { text: "Appearance" }));
  add(look, inlineRow("Theme", el("button", {
    class: "btn small", onclick: () => { cycleTheme(); render(); },
  }, Settings.theme())));
  const scale = el("input", {
    type: "range", min: "0.85", max: "1.4", step: "0.05", value: String(Settings.textScale()),
    style: "width:100%",
  });
  scale.addEventListener("change", () => {
    Settings.setTextScale(Number(scale.value));
    applyTheme();
    render();
  });
  add(look, el("label", { class: "field" },
    el("span", { class: "lbl", text: `Text size — ${Math.round(Settings.textScale() * 100)}%` }),
    scale,
    el("div", { class: "hint", text: "Pinch-zoom is locked so a stray gesture cannot disturb a roll. This is the control that pays that back." })
  ));
  add(look, toggle(
    "Sound and vibration",
    "A rattle of dice on a roll, a pen stroke when a box is crossed, a press when a track is sealed, a soft page between screens — and a buzz where the phone allows it. Off by default.",
    Settings.feel(), (v) => { Settings.setFeel(v); render(); }
  ));
  add(look, toggle(
    "Simple view",
    "Shows the tools a first game needs and keeps the rest one tap away. It switches itself off once your first storyline's ending is written.",
    Settings.simple(), (v) => { Settings.setSimple(v); render(); }
  ));
  add(host, look);

  // About the books — including what they do not contain (ruling A8)
  const about = el("div", { class: "card set-card", id: "set-about", "data-ico": "about" });
  add(about, el("h2", { text: "About the books" }));
  add(about, el("p", { class: "muted", text: "Plot Unfolding Machine v9.0, Scene Unfolding Machine v8.0 Rev2 and Game Unfolding Machine v2.2 by JeansenVaars, CC BY-NC-SA 4.0. This app is a personal play aid built from those books; it reproduces no rules prose and carries no setting content." }));
  add(about, el("h3", { text: "Safety tools" }));
  add(about, el("p", { class: "muted", text: "Safety tools are agreements made in advance about what a story will not include, and how to step away from it if it does. None of the three books ships any — no lines and veils, no X-card, no debrief — so the app does not invent one and present it as theirs. Playing alone, the useful half is still the first: decide before you start what you would rather not write about tonight." }));
  add(about, el("h3", { text: "Task resolution" }));
  add(about, el("p", { class: "muted", text: "PUM resolves nothing. It never says whether an action succeeded — it says what the world offers. Bring your own RPG's rules, or narrate it yourself." }));
  add(about, el("p", { class: "cite", text: `App version ${APP_VERSION}` }));
  add(host, about);

  // Danger zone at the end of the scroll, out of the thumb's resting arc (§6.3.11)
  const danger = el("div", { class: "card set-card", id: "set-danger", "data-ico": "danger" });
  add(danger, el("h2", { text: "Danger zone" }));
  const game = store.activeGame();
  if (game) {
    add(danger, el("button", {
      class: "btn danger wide",
      onclick: () => confirmModal({
        title: `Delete "${game.title}"?`,
        message: `Its ${game.scopes.length} plot sheet(s), ${game.cast.length} cast entries and ${game.journal.length} journal entries are deleted. Export first if you want to keep them.`,
        confirmLabel: "Delete this game", danger: true,
        onConfirm: () => { store.deleteGame(game.id); toast("Game deleted.", { undo: true }); go("more", "home"); },
      }),
    }, "Delete the current game"));
    // Moved here from the Dice page, which only reads the record: a page you
    // read should not end on a red button that erases what it shows.
    if (game.journal.length) {
      add(danger, el("p", { class: "muted", style: "margin:.6rem 0 .2rem", text: "The journal is this game's record — every roll, note and scene, in order." }));
      add(danger, el("button", {
        class: "btn danger wide", style: "margin-top:.4rem",
        onclick: () => confirmModal({
          title: "Clear the journal?",
          message: `All ${game.journal.length} entries in this game are deleted — every roll, note and scene record. Export first if you want to keep them. This can be undone once from Settings.`,
          confirmLabel: "Clear the journal", danger: true,
          onConfirm: () => { store.clearJournal(); toast("Journal cleared.", { undo: true }); render(); },
        }),
      }, "Clear the journal"));
    }
  }
  add(danger, el("button", {
    class: "btn danger wide", style: "margin-top:.4rem",
    onclick: () => confirmModal({
      title: "Erase everything?",
      message: `All ${store.games().length} game(s), every plot sheet, every journal entry and every setting on this device are erased. Export first if you want to keep them.`,
      confirmLabel: "Erase everything", danger: true,
      onConfirm: () => { store.resetAll(); applyTheme(); toast("Erased.", { undo: true }); go("more", "home"); },
    }),
  }, "Erase everything"));
  add(host, danger);

  // Settings was the last screen with a primary that only sat inline — 390px
  // down, below the toggles. Export is the one action here with a consequence
  // ("a game you cannot take with you is a rental"), so it is the one pinned;
  // the copy in the Data card is a plain button now, not a second accent.
  actionBar({
    label: "Export JSON",
    context: `${store.games().length} game(s) on this device`,
    onClick: exportData,
    secondary: { label: "Import", onClick: importData },
  });
}

function toggle(label, description, checked, onChange) {
  return el("label", { class: "check" },
    el("input", { type: "checkbox", checked: checked || undefined, onchange: (e) => onChange(e.target.checked) }),
    el("span", { class: "ct" }, el("strong", { text: label }), el("small", { text: description }))
  );
}

// The viewer sandbox blocks downloads a page starts itself, so the export is
// offered as selectable text as well as a download attempt.
function exportData() {
  const json = store.exportJSON();
  showTextDump("Export", json, "unfolding-machines.json");
  // What this export leaves behind, said at the moment it is taken rather than
  // discovered on the other device.
  store.fileReport().then((r) => {
    if (!r.wanted) return;
    toast(`${r.wanted} file${r.wanted === 1 ? " is" : "s are"} not in this export — use Export everything for those.`);
  });
}

// The record with its files inside it. Much larger, so it is a second control
// rather than a replacement, and it says how large before it builds one.
function exportEverything() {
  store.fileReport().then((r) => {
    if (!r.wanted) { exportData(); return; }
    const missing = r.wanted - r.present;
    confirmModal({
      title: "Export everything",
      message: `This carries the record and ${r.present} file${r.present === 1 ? "" : "s"} inside it, as text. Files roughly a third larger than they are on disk, so it can be many megabytes — slow to copy, and some viewers will not paste it.`
        + (missing ? ` ${missing} file${missing === 1 ? " is" : "s are"} not in this browser and cannot be carried.` : ""),
      confirmLabel: "Build it",
      onConfirm: async () => {
        toast("Building the bundle…");
        const json = await store.exportBundle();
        showTextDump("Export everything", json, "unfolding-machines-with-files.json");
      },
    });
  });
}

// The readable export is the artefact that outlives the app: the one file a
// player keeps, prints, or sends to someone who has never heard of PUM. It used
// to be a flat bullet list of 263 log lines with the internal kind keys on the
// front ("yesno:", "custom1:") and a whole paragraph of the player's own prose
// crammed into a bullet's title, four-space-indented so most Markdown renderers
// drew it as a code block. Reported from play. It is now a document: grouped by
// storyline and then by scene, the player's words as prose and the machine's as
// compact roll lines beside them, with every die face shown, because that is the
// app's own discipline everywhere else.

const DASH = "—";

function mdDice(dice) {
  if (!dice || !dice.length) return "";
  // A die the Rule of Bias discarded is shown struck, exactly as the entry does.
  return dice.map((d) => `\`${d.label} ${d.value}${d.kept === false ? " (dropped)" : ""}\``).join(" ");
}

// One journal entry, rendered as what it actually is. The player's own writing
// is a paragraph; a roll is one line with its dice; a note attached to a roll is
// the quotation under it.
function mdEntry(e, out) {
  const note = e.note ? e.note.trim() : "";
  if (e.kind === "note") {
    if (e.detail) out.push(...para(e.detail), "");
    if (note) out.push(`> ${note.replace(/\n+/g, " ")}`, "");
    return;
  }
  if (e.kind === "session") {
    out.push("---", "", `**${e.title || "Session break"}**`, "");
    if (e.detail) out.push(`*${e.detail.trim()}*`, "");
    return;
  }
  const dice = mdDice(e.dice);
  // A crossed box is a one-line event, not a heading with a paragraph under it.
  if (e.kind === "track" || e.kind === "node") {
    out.push(`*${[e.title, e.detail].filter(Boolean).join(` ${DASH} `)}*${dice ? "  " + dice : ""}`, "");
    return;
  }
  // The detail often restates the title, or is only the dice again, which are
  // already shown beside it.
  const detail = (e.detail || "").trim();
  const diceText = (e.dice || []).map((d) => `${d.label} ${d.value}`).join(" ");
  const adds = detail && detail !== (e.title || "").trim() && detail !== diceText
    && !(e.title || "").includes(detail);
  // What the machine said and what the player wrote must be tellable apart at a
  // glance, or the document is a transcript rather than a story: a roll is one
  // block led by its bold name, the player's own writing is a plain paragraph,
  // and a note written about a roll is quoted beneath it.
  if (e.title || dice) {
    out.push(`**${e.title || ""}**${dice ? "  " + dice : ""}${adds ? "  " : ""}`
      + (adds ? "\n" + para(detail).join("\n\n") : ""), "");
  } else if (adds) {
    out.push(...para(detail), "");
  }
  if (note) out.push(...note.split(/\n+/).map((l) => `> ${l.trim()}`), "");
}

// A stored field can hold several paragraphs; keeping them is the difference
// between a record and a wall.
function para(text) {
  return String(text).trim().split(/\n{2,}/).map((b) => b.replace(/\n/g, "  \n").trim());
}

// A labelled field: inline when it is one line, its own paragraph when it is not.
function field(label, value, out) {
  const v = String(value || "").trim();
  if (!v) return;
  if (v.includes("\n")) out.push(`**${label}**`, "", ...para(v), "");
  else out.push(`**${label}.** ${v}`, "");
}

// Scenes are the reader's chapters. The opener and closer carry no sceneId of
// their own, so the cut is made on them rather than on the field.
function mdScope(game, scope, index, out) {
  const sheet = plotSheet(scope.sheetId);
  out.push(`## ${index}. ${scope.name}`, "");
  const state = hasTrack(scope)
    ? `${crossed(scope)}/${trackLength(scope)}${isResolved(scope) ? " — resolved" : (scope.closedAt ? " — ended here" : "")}`
    : (scope.closedAt ? "no track — ended here" : "no track");
  out.push(`*${sheet ? sheet.name : scope.sheetId} sheet ${DASH} ${state}*`, "");
  field("Mission", scope.mission, out);
  field("Starting point", scope.startingPoint, out);

  const nodes = [];
  for (const cat of NODE_CATEGORIES) {
    const filled = (nodeList(scope, cat.id) || []).filter((x) => x && x.trim());
    if (filled.length) nodes.push(`- **${categoryName(scope, cat.id)}** ${DASH} ${filled.join(" · ")}`);
  }
  if (nodes.length) out.push("**Plot nodes**", "", ...nodes, "");
  field("Game notes", scope.notes, out);

  const entries = game.journal.filter((e) => e.scopeId === scope.id).slice().reverse();
  // The epilogue is written when the player is ready, which is not always last
  // in the log — a stray roll after it would otherwise bury it mid-storyline.
  const endings = entries.filter((e) => e.kind === "ending");
  let sceneNo = 0;
  let heading = false;
  for (const e of entries) {
    if (e.kind === "ending") continue;
    if (e.kind === "scene" && /opened/i.test(e.title || "")) {
      sceneNo += 1;
      heading = true;
      out.push(`### Scene ${sceneNo}`, "");
      out.push(`*Opened: ${e.detail || "written by hand"}*  ${mdDice(e.dice)}`.trim(), "");
      continue;
    }
    if (e.kind === "scene" && /closed/i.test(e.title || "")) {
      out.push(`*Closed: ${e.detail || ""}*  ${mdDice(e.dice)}`.trim(), "");
      continue;
    }
    if (!heading) { out.push("### Before the first scene", ""); heading = true; }
    mdEntry(e, out);
  }
  for (const e of endings) {
    out.push("### How it ended", "");
    if (e.detail) out.push(...para(e.detail), "");
  }
  out.push("");
}

function exportReadable() {
  const game = store.activeGame();
  if (!game) { toast("No game to export."); return; }
  const out = [];
  out.push(`# ${game.title}`, "");
  if (game.universe) out.push(`**Universe.** ${game.universe.trim()}`, "");
  if (game.tone) out.push(`**Tone.** ${game.tone.trim()}`, "");
  if (game.inspiration) out.push(`**Inspiration.** ${game.inspiration.trim()}`, "");
  const sheets = game.scopes.length;
  out.push(`*${sheets} plot sheet${sheets === 1 ? "" : "s"} · ${game.journal.length} journal entries · exported ${fmtTime(Date.now())}*`, "");

  if (game.protagonists.length) {
    out.push("## Protagonists", "");
    for (const p of game.protagonists) {
      out.push(`- **${p.name}**${p.notes ? ` ${DASH} ${p.notes.trim()}` : ""}`);
    }
    out.push("");
  }
  if (game.cast.length) {
    out.push("## Cast", "");
    for (const c of game.cast) {
      const traits = (c.traits || []).map((t) => `${t.label}: ${t.text}`).join(" · ");
      out.push(`- **${c.name}** *(${c.kind})*${c.notes ? ` ${DASH} ${c.notes.trim()}` : ""}`);
      if (traits) out.push(`  - SUM: ${traits}`);
    }
    out.push("");
  }

  out.push("## The storylines", "");
  for (const [i, scope] of game.scopes.entries()) {
    out.push(`${i + 1}. **${scope.name}** ${DASH} ${plotSheet(scope.sheetId)?.name || scope.sheetId}`);
  }
  out.push("");
  for (const [i, scope] of game.scopes.entries()) mdScope(game, scope, i + 1, out);

  // Collapse the blank lines the builders leave behind, so the file reads the
  // way it will render.
  const text = out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  showTextDump("Readable export", text, `${game.title}.md`);
}

function showTextDump(title, text, filename) {
  const area = el("textarea", { readonly: true, style: "min-height:12rem;font-family:ui-monospace,monospace;font-size:.75rem" });
  area.value = text;
  modal({
    title,
    body: el("div", null,
      el("p", { class: "muted", text: "Select all and copy, or use the download button. Downloads are blocked in some embedded viewers — copying always works." }),
      area
    ),
    actions: [
      {
        label: "Copy", primary: true,
        onClick: () => {
          area.select();
          navigator.clipboard ? navigator.clipboard.writeText(text).then(() => toast("Copied.")) : document.execCommand("copy");
          return true;
        },
      },
      {
        label: "Download",
        onClick: () => {
          // Some embedded viewers block a page-initiated download silently: the
          // click neither downloads nor throws. Always report, so the button is
          // never a control that appears to do nothing.
          try {
            const blob = new Blob([text], { type: "application/json" });
            const href = URL.createObjectURL(blob);
            const a = el("a", { href, download: filename });
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(href), 1000);
            toast(`Saving ${filename} — if nothing arrives, copy the text instead.`);
          } catch (err) {
            toast("Download blocked here — copy the text instead.");
          }
          return true;
        },
      },
      { label: "Close" },
    ],
  });
}

function importData() {
  const area = el("textarea", { placeholder: "Paste an exported JSON file here", style: "min-height:10rem" });
  const file = el("input", { type: "file", accept: "application/json,.json" });
  file.addEventListener("change", () => {
    const f = file.files && file.files[0];
    if (!f) return;
    f.text().then((t) => { area.value = t; }).catch(() => toast("Could not read that file."));
  });
  modal({
    title: "Import",
    body: el("div", null,
      el("p", { class: "muted", text: "Importing replaces everything currently on this device. Export first if you want to keep it." }),
      file, area
    ),
    actions: [
      {
        label: "Import", primary: true,
        onClick: () => {
          try {
            const n = store.importJSON(area.value);
            applyTheme();
            toast(`Imported ${n.games} game${n.games === 1 ? "" : "s"}`
              + (n.files ? ` and ${n.files} file${n.files === 1 ? "" : "s"}.` : "."));
            go("more", "home");
          } catch (err) {
            toast("That doesn't look like an export file.");
            return true;
          }
        },
      },
      { label: "Cancel" },
    ],
  });
}
