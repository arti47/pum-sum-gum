/* The rules inventory — one entry per number, table and procedure the three books define,
   written from the books (docs/rules/*.md distils them, page by page), never from the app's
   code. status: "checked" (a ctx.verify check exists) · "manual" (judgement or flavour) · "gap".
   Citations: PUM = Plot Unfolding Machine v9.0, SUM = Scene Unfolding Machine v8.0 Rev2,
   GUM = Game Unfolding Machine v2.2. */
module.exports = [
  // --- PUM oracles ---------------------------------------------------------
  { id: "yesno-d10", rule: "Yes or No: 1d10 on the chosen register's column (Deterministic · Subjective · Conversation)", cite: "PUM — Oracles, p. 12", status: "checked" },
  { id: "yesno-bias-pick", rule: "PUM bias: roll twice and the player picks the answer that fits", cite: "PUM — Oracles, p. 8", status: "checked" },
  { id: "granular-d100", rule: "Granular Yes or No: 1d100 against the declared likelihood column; each column tiles 1–100", cite: "PUM — Variants, p. 24", status: "checked" },
  { id: "descriptive-d10", rule: "Descriptive oracles: 1d10 on the oracle's column", cite: "PUM — Oracles, p. 12", status: "checked" },
  { id: "story-d10", rule: "Story oracles: 1d10 on the oracle's column", cite: "PUM — Oracles, p. 13", status: "checked" },
  { id: "enrich-d100", rule: "Descriptive answers are enriched with a Description word, story answers with a Focus word: 1d100, a word per two faces", cite: "PUM — Oracles, pp. 12–13", status: "checked" },
  { id: "quantifier-d10", rule: "Quantifiers: 1d10, read against a baseline; never enriched", cite: "PUM — Oracles, p. 13", status: "checked" },
  { id: "disruption-die", rule: "Disruption die (optional): a d10 beside an oracle roll (not quantifiers); 1 → a random prompt, 2 → a modified proposal (2–5 when volatile)", cite: "PUM — Optional rules, p. 9", status: "checked" },
  { id: "reroll-any", rule: "Any answer may be re-rolled, ignored or read against the grain", cite: "PUM — Advice, p. 10", status: "checked" },
  { id: "answer-triggers-beat", rule: "Asked if something happens and PUM says yes → random prompt; asked if things go as expected and it says no → modified proposal", cite: "PUM — Cheat sheet, p. 28", status: "checked" },
  // --- PUM plot beats ------------------------------------------------------
  { id: "proposal-d10", rule: "Modified proposal: 1d10 on the proposal table", cite: "PUM — Plot beats, p. 14", status: "checked" },
  { id: "prompt-d10", rule: "Random prompt: 1d10 on the plot sheet's own Random Prompt column", cite: "PUM — Plot sheets, pp. 14–23", status: "checked" },
  { id: "abcd-d10", rule: "A prompt naming A/B/C/D rolls a second 1d10 on that random-event table", cite: "PUM — Random events, p. 14", status: "checked" },
  { id: "node-roll", rule: "A prompt naming a node list rolls on that list; slot = the roll's pair of faces", cite: "PUM — Plot nodes, p. 6", status: "checked" },
  { id: "node-die", rule: "Node die: 1d10 while a list is less than half filled, otherwise 1d20", cite: "PUM — Plot Nodes sheet, p. 25", status: "checked" },
  { id: "node-empty", rule: "An empty slot: add something new, choose an entry, or reroll", cite: "PUM — Plot nodes, p. 6", status: "checked" },
  { id: "node-destiny", rule: "Still stuck: reroll until a written entry comes up", cite: "PUM — Plot nodes, p. 6", status: "checked" },
  { id: "node-deliberate", rule: "A node may be invoked deliberately, chosen or rolled, and counts as a beat", cite: "PUM — Plot beats, p. 9", status: "checked" },
  { id: "beat-gate", rule: "A beat crosses a box only once played out and judged to matter; it may be declined", cite: "PUM — Plot track, pp. 9, 11", status: "checked" },
  { id: "track-cross", rule: "A confirmed beat crosses the next empty box, left to right", cite: "PUM — Plot track, p. 7", status: "checked" },
  { id: "track-voluntary", rule: "The track may advance without a beat after an exceptionally impactful event", cite: "PUM — Plot track, p. 9", status: "checked" },
  { id: "track-threshold", rule: "A full track means the plot scope has resolved", cite: "PUM — Plot track, p. 7", status: "checked" },
  { id: "timed-beat", rule: "A marked box fires its event on arrival, once, and counts as a random prompt", cite: "PUM — Timed plot beats, p. 9", status: "checked" },
  { id: "scope-end-choice", rule: "A scope ends when you say it ends", cite: "PUM — Plot scope, p. 7", status: "checked" },
  { id: "repeat-beat", rule: "A beat that repeats the last one may be re-rolled", cite: "PUM — Plot beats, p. 9", status: "checked" },
  { id: "sheet-tracks", rule: "Track lengths per sheet: Standard 3/5/3 (p. 14) · Journey 3/7/4/3/3 (p. 15) · Sandbox none (p. 22) · Customized 0+ (p. 23)", cite: "PUM — Plot sheets, pp. 14–23", status: "checked" },
  { id: "custom-track", rule: "Customized sheet: sections and boxes added in play or pre-drawn", cite: "PUM — Customized sheet, p. 23", status: "checked" },
  { id: "custom-prompts", rule: "Customized sheet: write your own Random Prompt column", cite: "PUM — Customized sheet, p. 23", status: "checked" },
  { id: "custom-lists", rule: "The extension sheet's two blank node lists, named by the player", cite: "PUM — Plot Nodes sheet, p. 27", status: "checked" },
  { id: "game-prep", rule: "Prep: universe, plot scope and mission, protagonists, plot sheet and nodes, starting point", cite: "PUM — Game prep, p. 3", status: "checked" },
  // --- SUM -----------------------------------------------------------------
  { id: "sum-bias", rule: "Rule of Bias: neutral rolls once; favourable keeps the lowest of two; trouble keeps the highest", cite: "SUM — Rule of Bias, p. 3", status: "checked" },
  { id: "sum-table", rule: "Every SUM table is read by range at the kept die", cite: "SUM — Tables, pp. 4–11", status: "checked" },
  { id: "scene-arc", rule: "Scene opener (1d20) · intervention check (1d100) · scene closure (1d20), each fired by the player", cite: "SUM — Controller, p. 4", status: "checked" },
  { id: "scene-emulation", rule: "Exploration, Battle and Discovery tables", cite: "SUM — Scene emulation, pp. 5–7", status: "checked" },
  { id: "character-emulation", rule: "First contact · Shallow · Trust · Deep tables, the depth the scene reached", cite: "SUM — Character emulation, pp. 8–11", status: "checked" },
  // --- GUM -----------------------------------------------------------------
  { id: "gum-roll", rule: "A GUM table is a plain 1..N roll, no bias", cite: "GUM — Using the tables, p. 3", status: "checked" },
  { id: "gum-combine", rule: "GUM's method: roll several tables and read them together (plot seed six, grand oracle three)", cite: "GUM — Using the tables, p. 3; Grand oracle, p. 22", status: "checked" },
  // --- the app's own record -----------------------------------------------
  { id: "journal-dice", rule: "Every roll lands in the record with its dice", cite: "The app's own record (no book rule)", status: "checked" },
  { id: "narration", rule: "What the answers mean in the story", cite: "PUM — Advice, p. 10", status: "manual", why: "Interpretation is the player's; there is no number to check" },
  { id: "task-resolution", rule: "Task resolution belongs to your own RPG", cite: "PUM — Introduction", status: "manual", why: "PUM resolves nothing; the app never says whether an action succeeded" },
];
