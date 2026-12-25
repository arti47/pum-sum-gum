# Audit log

Numbered findings, pass by pass, as **Rule / Target / Fix / Why it mattered**, plus a
verified-clean list so later passes do not re-litigate settled ground.

The stopping rule (template §11.4): the build is done when **one complete cycle of every pass
produces no finding**. A cycle producing only cosmetic findings is still a cycle that produced
findings.

---

## Cycle 1

### Pass 1 — Dead-data scan (mechanical)

**F-1 · The book's explanation of each modification kind was extracted and never shown.**
*Rule:* PUM p.6 explains what each *kind* of modified proposal means — a location change can
be a room or a galaxy; an emotion may hit the PCs, the NPCs, the scene, or the player; someone
arriving comes with a clear bias.
*Target:* `data-pum-plot.js` `PROPOSAL_NOTES` → nothing.
*Fix:* added `PROPOSAL_KINDS` mapping each d10 face to its kind, `rules.proposalNote(roll)`,
and the note now renders as the second line of every proposal beat card.
*Why it mattered:* the exact §0 defect — extracted faithfully, unit-checked, and never called.
The proposal card said "Bring someone quite inconvenient" and stopped, when the book has a
paragraph explaining how to read it.

**F-2 · Three Permissions had an engine and a test but no control.**
*Rule:* PUM p.9's custom sheet — "fill the Random Prompt column with a customized list" and
"pre-define the length and section of your track, or build it up as you go".
*Target:* `store.setCustomPrompts`, `store.addTrackBox`, `store.removeTrackSection` — all
reachable only from the harness.
*Fix:* a **Customize** dialog on the Customized sheet: add or remove sections, add a box to
any section, and a ten-row editor for the prompt column with a reset to the printed one.
*Why it mattered:* D-22. A permission the book grants that the app cannot perform has quietly
removed a rule, and this one is the whole point of the Customized sheet.

**F-3 · Game identity could be written once and never edited.**
*Target:* `store.updateGame` had no caller.
*Fix:* an **Edit** control on the Home game card for title, universe, tone and inspiration.

**F-4 · `SUM_SECTIONS` extracted; the character screen hardcoded its own section names.**
*Target:* `src/scene.js` carried a literal map of "First contact / Shallow interaction / …".
*Fix:* read `SUM_SECTIONS` instead.
*Why it mattered:* §10.2 — rules data belongs in `data-*.js` and is never restated in `src/`.
Two copies of one list is a disagreement with a delayed fuse.

**F-5 · Transient view state leaked across games and plot sheets.**
*Rule:* not a book rule — a seam (D-19). The open beat, the last oracle answer, the last SUM
roll and the journal's paging all live in module scope so a re-render cannot re-roll them
(§5.1). Nothing cleared them when the active game or scope changed.
*Target:* `sheet.js`, `oracles.js`, `scene.js`, `journal.js`.
*Fix:* new `src/viewstate.js` owning a clearer registry; each module registers its own; `main.js`
watches the `game/scope` key on every store change and fires them.
*Why it mattered:* a beat rolled on one plot sheet could be confirmed against another's track.
Every flag needs a setter, a reader **and a clearer** (§10.14) — these had no clearer.

**F-6 · Dead exports and unused imports.** `fmtRange`, `pairedRange`, `rerollLink`,
`isModalOpen`, `sectionCard`, `trackPercent`, `route`, `refresh`, `d20`, plus fourteen unused
named imports. Deleted, un-exported, or given the job they were written for (`fmtRange` now
renders the node-slot ranges; `defRow` now stacks the sentence-length values on Home).

**F-7 · The scan itself was wrong, and I acted on a false positive.**
*Target:* `tests/deadcode.mjs` used `\b${name}\b` to count uses. `\b` is not a word boundary
for `$`, so every `$` import read as unused — and I removed it from `router.js` and `main.js`
before checking, breaking both.
*Fix:* bound on the identifier charset with lookarounds instead; restored the imports.
*Why it mattered:* D-14 in reverse — a guard that lies in the other direction. Recorded because
the fix is the lesson: **verify a mechanical finding against the code before acting on it.**

### Pass 2 — Rules-file read-through

Read `docs/rules/*.md` sentence by sentence against the engine. No new findings: the two bias
mechanics are implemented separately (ruling A4), the node die follows list capacity and fill
(A7), the disruption die's 1-is-always-a-prompt rule holds when the range widens, and the
errata (A2, A3) are surfaced rather than silently corrected.

### Pass 3 — Permission sweep (re-aimed from the template's ability sweep)

This game has no abilities; it has eleven Permissions (§3.0), so the sweep asks of each one:
*where is its control?* All eleven now have one — see the traceability ledger in `CLAUDE.md`.
Three were missing at the start of this cycle and are F-2 and F-3 above.

### Pass 4 — Interaction audit

Every visible control on all nineteen routes, clicked in isolation with storage reset between
clicks. No JS errors, no unclickable controls, no no-ops.

### Pass 5 — Measured layout

**F-8 · Tap targets below the design target.** The measured table showed 32px track boxes and
36px section-nav pills and `.btn.small` controls. WCAG 2.2 SC 2.5.8 sets the floor at 24px
with spacing, so these passed the standard and missed the template's design-to-44 rule.
*Fix:* pills and small buttons to 40px, track boxes to 40px tall, `explain()` summaries to 44px.

**F-9 · Two primary actions below the fold.** Home's first primary action sat at 674px and
Settings' at 786px on a 780px viewport — off-screen on a smaller phone.
*Fix:* Home's primary action is now pinned in the action bar carrying the scope and track as
its context. Settings is reordered by frequency (§6.3.4) so **Your data** — the card a player
actually returns to — sits above Appearance; its first primary action is now at 582px.
*Why it mattered:* D-8. Four buried primary actions survived ten reading passes in the
reference build and fell out of one measured table. Same here: reading the screens found
nothing; the table found both.

### Pass 5b — Shipped-file sweep

**F-10 · A module was added without its service-worker app-shell entry.**
*Rule:* template §6.1 — adding a `src/` file updates the app-shell list and bumps
`CACHE_VERSION` in the same change.
*Target:* `src/viewstate.js` (added by the F-5 fix) was missing from `APP_SHELL`.
*Fix:* listed it, bumped the cache to `um-v2`, and added a harness check asserting the shell
lists every shipped file and no file that does not exist.
*Why it mattered:* the app would have booted fine online and failed completely offline — the
module 404s, the import chain breaks, nothing renders. A play aid that dies in a basement is
the specific failure the caching strategy exists to prevent, and only a mechanical check
finds it, because nothing looks wrong while you have a network.

### Pass 6 — Stress state

Re-probed against the `stress` fixture (3 plot sheets, 14 cast entries with rolled traits,
170 journal entries, two timed marks, a scene open with four interventions). No screen
exceeds 7.1 viewports; the journal pages at 40 entries; no horizontal overflow at 320, 360 or
390px.

### Pass 7 — Flow walk

Played a session end to end through the app. Terminal outcomes all offer an onward route: a
resolved scope offers a new plot sheet, a closed scene summarises and offers undo, an empty
journal links to the plot sheet, a nodeless sheet says so rather than showing an empty list.

---

## Cycle 2 — run after every cycle-1 fix

Two findings, both introduced by cycle-1 fixes. This is the reason for the stopping rule:
a clean pass proves nothing until the *whole cycle* is re-run against the fixed code.

**F-11 · The wizard hijacked every route on the More tab.**
*Target:* `renderMore` returned `renderWizard(host)` whenever a draft existed, ignoring the
requested section, so tapping Rules or Settings mid-preparation re-rendered the wizard and the
section nav read as broken.
*Fix:* the wizard renders on Home only; the other More sections render normally and carry a
"A game is half-prepared" card back to it. Found by the interaction audit, as four wizard
step-buttons that "changed nothing" on the *Rules* route.

**F-12 · The wizard's own step nav offered steps it would not go to.**
*Target:* `wizard.js` step buttons for not-yet-legal steps were rendered enabled and silently
did nothing when tapped.
*Fix:* they are `disabled` with a title naming the reason. §6.4 — a refusal explains the rule;
it does not fail silently.

**F-13 · Creating the game nulled the wizard's draft mid-`finish()`.**
*Rule:* not a book rule — the same seam again. `store.createGame` emits, `main.js` sees the
active game change and fires the clearers, the wizard's clearer nulls `draft`, and the next
line read `draft.universe` and threw.
*Fix:* `finish()` takes a local copy of the draft before creating anything.
*Why it mattered:* a **regression introduced by the F-5 fix**, and the reason the whole cycle
gets re-run rather than only the pass that found the original defect. The browser smoke walk
caught it on the first re-run: the wizard completed, threw, and never reached the plot sheet.

**F-14 · Track boxes measured 36px at 320px width.** Only visible at the narrowest supported
width, where eleven boxes flexed below the 40px target. `min-width` raised from 30px to 40px.

**F-15 · The action bar's context line wrapped.** Cosmetic, found by looking at a real render
rather than a number: "scene open · 1 check" broke to two lines on a 390px screen and grew the
bar. Truncated with an ellipsis, buttons no longer flexing.

### Cycle 2 result

After F-11 to F-14: unit harness 945 green, dead-data scan clean, browser smoke 304 green,
interaction audit 338 controls with no error, no unclickable control and no no-op, layout probe
clean at 320/360/390 under the stress fixture. **A full cycle with no new finding.**

---

## Cycle 3 — after adding GUM v2.2

**F-16 · A duplicate row — in the book, not the parser.** The harness's uniqueness check went
red on `evil-deeds`. Page 21 prints *Vandalism and destruction* at both 17 and 22.
*Fix:* recorded as `GUM_ERRATA` G1, surfaced in the rules library beside PUM's errata, and the
guard relaxed to "unique except for recorded errata" with an assertion pinning the duplicate to
exactly those two rows.
*Why it mattered:* the tempting fix is to dedupe. That would silently change a probability the
paper player does not get to change. A guard going red is not always a defect in the code —
here it was the code being right and the assertion being too strong.

**F-17 · Two Forge screens claimed a primary action they did not have.** The measured table put
`forge/world`'s first primary at 641px and `forge/character`'s at 770px on a 780px viewport. The
cause was the per-group "Roll all of X" buttons being styled primary — one per card, so none of
them is *the* screen's action.
*Fix:* demoted to ordinary full-width buttons. Those screens now honestly report no single
primary action, like the other browse surfaces.

**F-18 · The new toggle pushed Settings' primary action off the screen.** Adding the GUM row to
Optional rules moved Export JSON to 789px.
*Fix:* Your data moved to the top of Settings — it is the card that protects everything else,
and it now sits at 320px.
*Why it mattered:* the same defect as F-9, re-created by adding one row above it. Any screen
whose primary action is reached by scrolling is one edit away from being unreachable.

### Cycle 3 result

Unit harness 1,312 green · dead-data scan clean · browser smoke 362 green across 23 routes and
three fixtures · interaction audit 440 controls with no error, no unclickable control and no
no-op · layout probe clean at 320/360/390 under the stress fixture. **A full cycle with no new
finding.**

---

## Cycle 4 — sequence of play, completeness, and every button

Prompted by a report that the buttons did not follow the sequence of play. Eight findings.
Two are features the books have and the app did not; three are flow; three are hygiene.

**F-19 · The Forge sat inside the play loop.** Tab order was Play · Forge · Oracles · Scene.
GUM is prep-time by the book's own division of labour — "use GUM when setting a game up, and
SUM while playing it" — so the prep tool was sitting between the plot sheet and the oracles.
*Fix:* Play · Scene · Oracles · Forge · Journal · More. The three loop tabs are now adjacent
and in the order the loop runs.

**F-20 · The Play tab crossed a box above the control that calls the beat.** The track card
led, the beat controls followed. The procedure runs the other way: call a beat, play it, then
cross a box only if it mattered (§6.3.3).
*Fix:* the beat controls lead as **1 · Call a plot beat**, the track follows as **2 · Cross a
box**, the trigger reference is **3 ·** and folded — matching the Scene tab's existing 1/2/3.
The track's live position was never lost, because the persistent header carries it.

**F-21 · The loop of PUM p.5 crossed tabs with no onward route at any step.** The app had
every piece of the flowchart and no connective tissue: after confirming a beat nothing named
the scene, after closing a scene nothing named the next beat, and the oracles never led back.
Measured with the new flow probe: **every step of the loop needed the tab bar.**
*Fix:* a state-driven **What now** card on the plot sheet (open a scene / back to the scene /
ask an oracle / write it down, or "start another plot sheet" once resolved); a **While the
scene runs** card on the Scene screen (call a beat / ask an oracle / who is here); and the
scene-closed summary now offers the next scene and the plot sheet instead of a bare "Done".
The probe now reports every step offered in place.

**F-22 · The two player-named plot-node lists were missing.** PUM p.27's extension sheet
prints "My list: ____" twice, with the same ten slots and die rule as the printed categories.
*Fix:* two `custom` node categories that exist only once named, with rename and remove,
reachable by the Customized sheet's prompt column, offered GUM's grand oracle for filling, and
named by the player everywhere the app refers to them.
*Why it mattered:* D-22 again — a Permission the book grants and the app silenced. This one is
the difference between "the four categories PUM ships" and "the categories *this* game needs".

**F-23 · The Game notes area was missing.** Printed on both plot-node sheets.
*Fix:* `scope.notes`, folded under "This scope" on the plot sheet with the mission and the
starting point — which also moved that prep context out of the way of the beat controls.

**F-24 · A Yes/No answer did not offer the beat it triggers.** PUM p.28 turns two answers
straight into beats. The app had the trigger table on the Play tab as reference and never
applied it at the moment it fires.
*Fix:* after any Yes/No answer, both triggers are offered with the rule cited; choosing one
rolls the beat, journals it with the trigger that produced it, and opens it on the plot sheet.
Offered, never fired — the app cannot know which question was asked.
*Why it mattered:* §15 — a narrative game's app is judged on its prompts. This is the single
place the books' own procedure was legible to the app and it was not acting on it.

**F-25 · Journal filters covered eight of the thirteen kinds the app writes.** GUM rolls, prep
entries, node writes and timed beats could not be found again in a 500-entry log.
*Fix:* one filter per kind actually written, plus a **session break** marker — which the spec
claimed under ruling A6 and did not have. Nothing is reset or rolled at one; neither book
defines a session procedure, and the marker says so.

**F-26 · The Download button was silent when the browser blocked it.** Found by the new modal
audit: a page-initiated download in an embedded viewer neither downloads nor throws.
*Fix:* it now always reports, so the control is never one that appears to do nothing.

### Tooling added this cycle

**`tests/audit-modals.mjs`.** The interaction audit clicks top-level controls and discards
whatever dialog opens — so **284 in-dialog buttons had never been audited at all**. The new
pass opens each modal and clicks each of its buttons in isolation. Its first run produced 21
findings, 19 of which were its own false negatives: a dialog that closes itself and opens
another leaves the modal *count* at 1, so the swap read as "changed nothing". Fingerprinting
the dialog rather than counting dialogs left the two real ones (F-26).

**`tests/probe-flow.mjs`.** Walks the book's loop and reports, per step, whether the screen the
player was already on offered the next step — the measurement behind F-21.

### Cycle 4 result

Unit harness 1,323 · dead-data clean · browser smoke 362 · interaction audit 453 controls ·
modal audit 284 in-dialog buttons · flow probe: every loop step offered in place · layout clean
at 320/360/390 under stress. **A full cycle with no new finding.**

---

## Verified clean — do not re-litigate

- **Data values.** Every table's row count, range coverage and uniqueness is asserted in the
  unit harness (1,312 assertions). GUM's 43 tables each carry exactly `die` rows, every roll
  resolves, rows are unique but for the one recorded erratum, and no row carries an embedded
  list number — the signature a column-merge parse artifact would leave. The granular columns tile 1–100 in all 21 register/band
  combinations; all 24 SUM tables tile their die exactly; both d100 enrichment tables cover
  1–100 with 50 unique paired rows. Track box counts are measured from 300 dpi renders, not
  estimated, and pinned by `EXPECTED_TRACK`.
- **The two bias mechanics.** PUM's returns both answers and commits neither; SUM's keeps the
  minimum or maximum. Asserted over 300 rolls each.
- **The compulsion.** "Leave it to destiny" never returns an empty slot, and terminates
  against an all-empty list rather than hanging.
- **The threshold.** `isResolved` flips on exactly the final box, never before; crossing stops
  at the last box; a trackless sheet can never report a crossing.
- **Normalization.** An unknown sheet id falls back to Standard, non-string nodes are dropped,
  an over-long track is clamped, missing categories are back-filled, out-of-range settings
  return to their documented defaults.
- **Guards proven to bite.** Three data guards (SUM tiling, granular tiling, the node die) and
  one layout guard were each watched failing against deliberately broken code, then restored.

## Known and accepted

- `derived.NODE_IDS`, `router.TABS` and `rules.granularColumn` are exported for the harnesses
  and read by no shipped surface. Kept deliberately: they are test-support API, and the scan
  reports them as notes rather than findings so the distinction stays visible.
- The PWA update path is implemented (an "Update available — tap to reload" toast on
  `updatefound`) but is **not** covered by an automated test. It is the one PWA behaviour that
  cannot be verified by looking at the running app; verifying it needs a deploy-and-reload
  cycle the harness does not perform.

---

## Cycle 5 — every tab, every button, every plot sheet

The stopping rule says a cycle counts only when it produces **no** finding. This cycle was
aimed at the question the previous four never asked: *the audits run one fixture — what about
the other nine plot sheets, and the wizard?*

### Pass 1 — coverage of the audits themselves

**F-14a · Two whole regions of the app had never been clicked.**
*Target:* `tests/interaction.mjs` and `tests/audit-modals.mjs` both boot the `mid-session`
fixture — a Standard sheet, mid-play — and the prep wizard only renders while a draft exists,
so it never appeared on any audited route.
*Fix:* new `tests/audit-deep.mjs`: a sheet matrix (all ten sheets × the three Play routes ×
every control, with the dialogs of the structurally distinct sheets swept button by button),
a wizard pass (every control on every step, re-entered in isolation), and a **write-back
invariant** asserting no click may put more into a plot-node list than the Nodes screen can
read back.
*Why it mattered:* every finding below except F-20 lives in the region those two audits could
not see.

### Pass 2 — the sheet matrix

**F-15 · Plot-node lists you could fill and never read again.**
*Rule:* the expanded categories — Notable characters, Interesting locations, and the two
player-named lists — are printed on the plot-node **extension** sheet (PUM pp.26-27), not on
the all-in-one sheets.
*Target:* `derived.nodeSlots` guarded them with
`if (cat.expanded && !sheet.expandedNodes) return sheet.nodeSlots > 0 ? sheet.nodeSlots : 0;`
— a branch that returns the same value as the line below it, so the guard did nothing. Both
the Nodes screen and the wizard *hid* those lists on such a sheet, so a Standard sheet's own
prompt column (face 5 reaches Notable characters, face 6 Interesting locations) rolled on a
list with five invisible slots. "Add new" on the beat card wrote into it; so did the Forge's
"Keep it →" and the cast's "Add to plot nodes". None of it could ever be seen or edited again.
*Fix:* the guard returns 0. `roller.invokeNode` reports **why** a list is unavailable, and the
beat card answers each reason properly — for a list the sheet does not print, the prompt
stands on its own and offers *Bring one in*, *Recall* from the cast, and *Roll from GUM*.
*Why it mattered:* this is worse than a missing feature. A missing feature is visible; a
write with no read looks like it worked.

**F-19 · A rules value hardcoded in `src/`.** `cast.addToNodes` computed the list length as
`Math.max((scope.nodes[catId] || []).length, 5)` — the sheet's slot count restated in a screen
module (§10.2), and wrong on a ten-slot sheet. Reads `derived.nodeSlots` now, and says so
plainly when the sheet prints no such list.

### Pass 3 — the wizard

**F-16 · The same black hole, one step earlier.** `wizard.stepNodes` skipped the expanded
categories on a sheet that does not print them but not the two *unnamed* player-named lists,
which `nodeSlots` correctly reports as having no slots until named (PUM p.27). Prep offered
ten slots in each of two lists called "My list"; everything typed there vanished on finish.
*Fix:* an unnamed list gets no slots in prep either, and naming one is now part of prep —
`draft.customNames` carried through `store.createGame` into the new scope.

**F-23 · Controls that silently did nothing with an empty field.** The wizard's
"Add protagonist", and the new "Add a plot node list" beside it, both read the name input and
returned when it was blank. Disabled until there is a name — a control that says why it cannot
act yet beats one that appears to work and doesn't (§6.4).

**F-24 · The plot-sheet picker had no selected-state semantics.** Ten visually distinct cards
and, to a screen reader, ten identical buttons with no indication of which was live. They
carry `aria-pressed` now; that also tells the audit that the chosen one is *meant* to do
nothing when tapped.

### Pass 4 — the permission sweep, re-run

**F-17 · The twelfth Permission was a sentence.**
*Rule:* a full track resolves a scope, but the scope is the player's to end — and Sandbox and
Improvised have no track at all, so on those sheets saying so is the *only* way a scope can
finish. The app said this in prose on the track card and offered no control (D-22).
*Fix:* `scope.closedAt`, `store.setScopeClosed`, `derived.isEnded`, End/Reopen on the track
card (mandatory on a trackless sheet), a rules-library entry, and normalization.

**F-18 · Half of a permission had a control.** PUM p.9 allows a specific plot node invocation
"rolled or chosen"; only *chosen* — the Invoke button on a written row — existed. Each node
card now also rolls its own list as a beat.

### Pass 5 — the audits' own detector

**F-20 · A dialog opened by a dialog action was closed again by that action.**
*Target:* `ui.modal`'s action wrapper ran `closeModal()` unconditionally after the handler.
When the handler had itself opened a follow-up dialog, `closeModal()` closed *that*. So a
**voluntary** track advance onto a marked box fired the timed beat, journalled it, and then
closed the modal announcing it before it could be read; the same for a scope resolving.
*Fix:* the wrapper closes its own dialog or nothing. Guarded in `audit-modals.mjs`, watched
failing before the fix.
*Why it mattered:* nothing mechanical could see it. The dialog *does* open, so every
"changed something" check passes. It was found by reading the wrapper's contract and then
proving it in a browser rather than trusting the reading (the F-7 lesson, applied).

**F-21 · The node die switched one entry late.**
*Rule:* PUM p.25 — "roll 1d10 in lists with less than half the entries filled; otherwise roll
1d20". Exactly half is already *otherwise*.
*Target:* `derived.nodeDie` used `fill > 5`, which implements "more than half". The app
therefore disagreed with the rule text quoted in its own ruling A7, and with its own
on-screen note ("1d10 while a list is less than half full"). At 5/10 filled — a common state
— it rolled a d10 and could not reach the second half of the list at all.
*Fix:* `fill >= slots / 2`. Ruling A7, the rules-library entry, `docs/rules/plot-beats.md` and
the on-screen note all reworded to agree.

**F-22 · The audits' change detector had a blind spot.** All three compared
`innerHTML.length`. Choosing a different plot sheet in the wizard swaps "Chosen" (6) for
"Choose this sheet" (17) on one card and back on another — a net length change of exactly
zero, reported as "changed nothing". They hash the markup now. Controls marked
`aria-current` / `aria-pressed` are excluded instead, because for those doing nothing *is*
the correct behaviour.

### Verified clean this cycle

- Every table in all three books is reachable from a screen — now asserted, not assumed:
  43 GUM tables, 24 SUM tables, 15 PUM oracles.
- Every journal kind the app writes has a filter that finds it — source-scanned.
- 3,339 write-back checks across ten sheets and the wizard: nothing written where nothing
  can read it.
- 1,480 controls and 1,857 in-dialog buttons clicked in isolation across the sheet matrix:
  no JS errors, no unclickable controls, no no-ops.
- The book's loop still walks without the tab bar; layout still clean at 320/360/390.

### The stopping rule

The first deep run produced thirty findings, twenty-seven of which were the detector's own
blind spot (F-22). The second produced three, all real (F-23, F-24). The third — with every
pass re-run after those fixes — produced none: 1,427 controls, 1,857 in-dialog buttons and
3,286 write-back checks across ten plot sheets and the wizard, plus unit, dead-data, smoke,
interaction, modal, flow and layout, all clean. **Cycle closed.**

---

## Phase 8 — inspiration prompts on every text field

Not an audit pass: a feature, recorded here because it retired a surface the audits had been
checking and changed what "every control" means.

**What was built.** Every text input in the app now carries a collapsed *Stuck? Roll three
words* line. Opening it rolls three GUM tables chosen by what the field is for; each word is a
chip that appends to the field. `GUM_FOR_FIELDS` maps 29 fields, with the grand oracle as the
fallback for anything unmapped — which is what the grand oracle is for.

**No new content.** The same 43 tables, pointed at a blank. Nothing was authored, so §1.0's
*never invent* rule needed no deviation and the extraction ledger is unchanged.

**Three decisions worth recording, because each closed off a worse version:**

1. *ui.js must not know GUM exists.* `ui.js` is the primitive layer and imports only `core.js`;
   having it import `forge.js` would have made a cycle (`forge` already imports `ui`) and put
   book content in a module that has none. Instead `ui` exposes `registerInspire`, the Forge
   registers a factory at boot, and `ui` only mounts whatever it returns.

2. *The block had to render inside the dialog, not open one.* The obvious build was to reuse
   `gumSuggest()` — but a dialog opened from inside a dialog replaces it, taking whatever the
   player had typed. That constraint is what retired `gumSuggest` and its seven standalone GUM
   buttons: the block does the same job in place, including the *All N tables* roll that was
   `gumSuggest`'s only unique capability.

3. *Append, never replace.* A stray tap must not cost a line already written. The wizard's
   node lists made this sharp — one block serves ten slots, so its getter and setter have to
   agree on which slot they mean, or appending to a full list would overwrite the last entry
   instead of extending it.

**A stated cost, not a hidden one.** Only words the player keeps are journalled, by decision.
That makes the Dice view a record of the dice *used* rather than every die thrown, so the Dice
screen now says exactly that rather than presenting a partial count as complete.

**Coverage the feature forced.** The modal audit collected `.modal button` before clicking
anything, so controls behind a `<summary>` were invisible to it — every inspiration block would
have shipped unaudited. It now expands each dialog's folds first: 300 in-dialog buttons became
492. The deep audit expands `details.inspire` on the Play routes for the same reason. A
source-scanning unit test asserts every `promptModal` in the app names a field, so a dialog
added later without one fails the harness; it was watched failing before it was trusted.

### Phase 8a — the map was wrong on shape

Reported from play, not caught by any pass: rolling on *Name this game* and *Universe or RPG*
returned answers with nothing to do with the field.

**The bad premise.** Phase 8 assumed every text field could be served by *some* table, with the
grand oracle as a catch-all. It cannot. Every GUM row is a descriptive phrase about fiction;
that is the right shape for a piece of story and the wrong shape for a **proper name** or a
**real-world answer**. *Universe or RPG* wants "D&D 5e" — GUM generates worlds, not the names
of published ones. Pointing a table at it produced "Captive: prison, police station", which
reads as noise.

**Why no harness caught it.** Every guard asked *is a table wired here and does it exist* —
questions about plumbing. None asked *does what this table emits fit what this field wants*,
because that is a judgement about meaning. The guard now enforces the weaker but checkable
form: a dialog must either name a field or carry a `// no-inspire:` line saying why it does
not, so an unconsidered field fails rather than silently defaulting.

**Fixes.** Eight fields lost the block and gained a recorded reason (`INSPIRE_ABSENT`).
Name fields no longer take the concept into the name box — `promptModal` gained an optional
second field so "Add a character" asks for the name and the rolled archetype lands in the
notes beside it, restoring what the retired `gumSuggest` flow did and undoing a regression
Phase 8 had introduced. `game-title` now rolls only the two word-shaped grand tables, and
`game-tone` an adjective plus the world's state.

**The absence is shown, not merely recorded.** Data with no shipped surface is the §0 defect,
and a player who sees one blank offer three words and the next offer none deserves the reason:
Rules gains a *Where the app does not roll* card, listing all eight with their explanations.

---

## Phase 9 — friendliness, measured first

Ten routes profiled for height, control count, above-fold controls and jargon density before
anything changed (D-8: four buried primary actions once survived ten reading passes and fell
out of one measured table).

**F-25 · Undo was four moves from the thing it undid.** Measured: offered on exactly one
screen — Settings — at 417px scroll depth, while every mutating action pushes a snapshot.
*Fix:* thirteen actions raise a toast carrying an Undo button, through a `registerUndo` seam
that keeps `ui.js` ignorant of the store, matching the `registerInspire` pattern.

**F-26 · One player action was not one undo.** Exposed by F-25's own smoke test: a voluntary
track advance writes two snapshots — the crossing, then its journal entry — so tapping Undo
took back the entry and left the box crossed. *Fix:* `store.transact(label, fn)` suppresses
intermediate snapshots. The scene-close flow's hand-counted `store.undo(); store.undo();`
collapses into it, which is the same bug it had been working around.

**F-27 · The undo toast covered the action bar.** Making the toast pill clickable so its
button would work gave the whole pill pointer events; the toast mount sits directly above the
action bar, so the screen's primary control was unclickable for as long as a toast showed.
Caught by the interaction audit as *"Proposal" cannot be clicked*. *Fix:* the pill stays
inert, only the button is live.

**Density.** Journal entry tools fold behind the entry (two permanent buttons per entry, 40
controls of furniture: 7vh → 6.3vh). Rules groups collapse: 4.7vh → 2.7vh. Prep shows three
node slots per list with *add another* rather than up to sixty empty boxes.

**Teaching.** The track names what its current section is for, the way the beat card already
explains a proposal's kind — app voice, uncited, keyed to the section names the printed sheets
use. A twelve-term glossary answers "what is a plot scope", which a library organised rule by
rule structurally could not.

**Consistency.** Scene exploration, battle and discovery pin their primary action; they were
the only screens leaving it inline.

**Six tabs became five.** The Forge is prep, not play, so it is now a section of More carrying
its own second-level nav — the shape the Journal already uses for its filters. At 320px each
tab went from 53px to 64px. The gating moved with it: `gatedSections` hides the section when
GUM is off, where `gated` used to hide the whole tab.

---

## Phase 9a — orientation and width

Every harness in this project runs portrait at 320–390px. That is the right default for a
phone-first play aid and it meant two whole classes of viewport had never been looked at.

**F-28 · Landscape spent half the screen on furniture.** Measured at 740×360 — a phone turned
sideways — header + action bar + tab bar took **48%** of the viewport on seven of ten routes,
leaving a 187px window to scroll up to 5.6 screens through. *Fix:* the app header stops being
sticky, because brand, home and theme are the one piece of chrome carrying nothing you need
mid-scroll; the tab bar drops to icons with labels kept for assistive tech; the plot header
compacts and drops its drawn track, whose information is the count printed beside it. The
plot header itself stays pinned — it is the Threshold, which is the reason it exists. Worst
case 40%, and 25% where no action bar is pinned.

**F-29 · Desktop was a phone in the middle of a window.** 720px of content in 1440px, under a
tab bar stretched the full 1440px. *Fix:* cards flow two-up in a 1000px grid with every other
child spanning both columns, and the tab bar's buttons are padded to the column while its
background still spans. `play/nodes` 6.1 → 1.1 screens; the journal 6.3 → 2.2.

Both are now permanent smoke passes — a landscape sweep and a wide sweep across every route,
asserting a chrome budget, two-column flow, no overflow and 40px tab targets.

**F-30 · An oracle answer never said what it answered.** The typed question went into the
journal's detail and nowhere else, so the card read `Yes or No · deterministic / 2 / No` with
nothing attached. Ask, roll, get interrupted, come back — and the answer is a bare word. The
result card carries the question now; the rollers already returned it.

**F-31 · The Forge claimed to keep what it could not.** With no game open, "Keep it →" offered
*Add to the cast*, `store.addCast` found no active game and did nothing, and the toast said
"Added to the cast." Found while pinning the first-run primary action. *Fix:* with no game the
dialog says there is nowhere to keep it yet and offers to prepare one.

**Density and first run.** The Nodes screen reveals what is written plus one empty slot, with
*Show all N* — 6.1 → 2.3 screens, 104 → 32 controls at 390px, the same disclosure prep got in
Phase 9. And the first screen a new player sees was the only one in the app not pinning its
primary action; it pins *Prepare a game*.

**A refactor the fixes required.** Three bar heights were restated as literals inside five
`calc()` expressions. They are `--hdr-h`, `--tabbar-h` and `--actionbar-h` now, so a media
query can shrink a bar and every dependent spacer follows.

---

## Phase 9b — the palette, looked at rather than measured around

Every previous pass measured *structure* — heights, control counts, overflow, taps. None of
them rendered the app and looked at it. This one did: screenshots in both themes at 390×780,
740×360 and 1440×900, plus a contrast audit of every visible text node against whatever is
actually painted behind it (not the theme's nominal paper — most text sits on a card).

**F-32 · The palette had never met WCAG AA.** 145 failing text nodes in light, 41 in dark.

| | ratio | needs |
|---|---|---|
| label on the primary action | **3.52** | 4.5 |
| accent as text (`2/11`, section names) | **3.12** | 4.5 |
| `--ink-3` on paper (`.muted`, `.cite`, hints) | 4.07 | 4.5 |
| `--ink-3` on a card, dark theme | 4.48 | 4.5 |

*Fix:* split the accent rather than repaint the app. `--accent` stays the identity colour for
fills; a new `--accent-text` (#b64d30) carries anything read as words; `--accent-ink` becomes
ink instead of white, which fixes the primary button at 4.57 **without** darkening the orange
that §1 builds the whole theme around. `--ink-3` moves to #656d87 light, #8c8678 dark.

The alternative — darkening the fill to #c35334 — also reaches 4.56, and was rejected because
it repositions the app's one accent colour to fix a label.

**F-33 · Two equal-weight primaries, one of them a duplicate.** The plot sheet's "Call a plot
beat" card offered *Modified proposal* and *Random prompt* both in accent, while the pinned bar
carried *Random prompt* again — the same label twice on one screen, three accent buttons
competing. The card's pair are secondary now; the pinned bar is the call.

**F-34 · The `explain` fold had no open/closed state**, while `.acc` folds have carried `+`/`–`
since Phase 6. It has one now. And because the inspiration block reuses `.explain`, it wore the
`?` that means "explanation" — reading as *"? Stuck? Roll three words"*. Dropped.

**The gate.** A contrast sweep over both themes and every route joins the smoke harness, with
two decimal places of slack for sub-pixel colour rounding. Watched failing on the old tokens
before the new ones were trusted.

**Stopping here.** Three friendliness rounds have run: the structural pass, orientation and
width, and now colour. What remains is preference rather than defect, and the honest thing is
to say so rather than keep generating lists.

---

## Source re-read — the three books, read again against the shipped data

The books were supplied a second time and read cover to cover, then checked mechanically
rather than by eye: every table row in `data-*.js` was matched against the text of the page it
cites, and every row's *position* in its table against the printed numbering.

**What held.** All 1,580 GUM rows appear verbatim on the page they cite **and at the printed
number** — the coordinate reconstruction's numbering survived a second, independent check.
Every PUM oracle row, quantifier, granular answer, Description and Focus word, ABCD row,
modified proposal and per-sheet prompt column matched its page exactly. All 24 SUM tables tile
their die with no gap or overlap, and — the thing that would have inverted the Rule of Bias
across the whole supplement — **not one table is transposed**: for all 24, the app's low half
is the half the book prints as the favourable one. The granular d100 bands were re-checked
number by number against p.24 and are exact. G1 (the duplicate at 17 and 22, GUM p.21) is real
and is still kept as printed.

Fifty-six SUM rows differ from the printed string by a word — "Remind **us** what exactly
**brought** the characters here" for the book's "Remind what exactly bought", em dashes for
commas, a dropped filler word. All fifty-six were read against the page: every one is a
transcription of the same row, several of them fixing a typo in the book. Nothing changed.

**F-35 · The Exploration sheet was given plot node slots it does not print.** PUM p.19 prints
no plot node lists — checked by counting the `Add new, choose, or reroll` placeholders on every
sheet page: Standard 20, Story-focus 30, Scenes 20, Dungeon 20, Story-parts 20, and **zero** on
Journey, Exploration, Improvised, Sandbox and Customized. Journey, Sandbox and Customized were
already modelled as what they are — sheets that pair with a Plot Nodes sheet, which is ten
slots and carries the extension lists. Exploration was modelled as a five-slot, base-lists-only
sheet, which is neither of the two things the book prints: it invented a list length, and it
denied the sheet the two lists its own printed prompt column reaches for at 5 and 6, so a
*Meet or recall a notable character* prompt on an Exploration game could never reach a list.
Now 10 slots and `expandedNodes: true`, exactly like Journey, whose printed page is identical
in this respect.

**F-36 · "Enrich it" — a rule with an engine and no control.** PUM p.4 states the descriptive
and story oracles as *1d10, then 1d100 on the enrichment table*. Settings can switch the d100
off wholesale (it defaults on, as the book has it), and `roller.rollOracle` has always taken an
`enrich` flag — but no surface ever set it, so with the toggle off there was no way to reach
the book's own second half for the answer in front of you. The result card now offers **Enrich
it** whenever a descriptive or story answer has no d100 word yet; it rolls only the enrichment
die and folds it into the same journal entry rather than re-rolling the answer.

**F-37 · Three screens spelled out which sheets carry the extension lists.** `src/cast.js`,
`src/sheet.js` and the tutorial each named "Journey, Story-focus, Sandbox and Customized" by
hand — content restated in `src/` (§10.2), and a list that F-35 would have made wrong in two
places. Now read from the sheet table through `derived.expandedSheetSentence()`. The same line
in `sheet.js` cited the extension sheet as PUM p.26; p.26 is the *base* node sheet and p.27 is
the extension. Corrected.

**Recorded, not changed.** SUM's contents page (p.2) and its section headings disagree three
times — *Investigation* / **Discovery** (p.7), *Challenge circumstance* / **Challenge
conditions** (p.5), *Revealing discovery* / **Revealing finding** (p.7), *Lingering stories* /
**Lingering backstories** (p.11). The app already follows the page headings in all four cases,
which is the same ruling as A2: the surface you play from wins. GUM p.12 numbers itself "12 of
28" in a 26-page book. Neither affects a roll, so neither is surfaced as an erratum.

---

## Phase 11 — the never-played-solo pass

The friendliness rounds measured **reachability**: can the player find the next thing. This one
measured **comprehension**: at each step of the first run, the DOM was captured with the
contents of every closed `<details>` stripped out, because an unopened fold is not read.

| step | words a stranger sees | hidden in folds | book terms on screen |
|---|---|---|---|
| cold open | 54 | 15 (22%) | plot scope, PUM, SUM, GUM |
| prep 1–3 | 45–125 | 12–20% | universe, protagonist, mission |
| prep 4 · sheet picker | **444** | 121 (21%) | plot beat, random prompt, plot node, plot track, bias |
| the plot sheet | 149 | 54 (27%) | + modified proposal, oracle |
| an oracle answer | 114 | 29 (20%) | bias, PUM p.28 |
| a beat on the table | 166 | 63 (28%) | d10, confirm |

**What the numbers said.** The app teaches well *at the point of use* — the beat card names
the node category, explains what an empty slot means, and says in plain words "play it out in
the fiction, then confirm it above — or decide it did not matter". But the framing that makes
any of it make sense is folded shut on all twelve screens, and the single sentence a newcomer
most needs — *this app never tells you whether you succeeded; bring your own RPG or narrate
it* — was inside the cold-open fold. Nothing on any screen said the player is the one who has
to talk.

**F-38 · The teaching was collapsed by default.** `explain()` now starts **open** and collapses
everywhere, permanently, the first time the player closes one — re-opening one brings them all
back. The gesture is the setting: a reader who has taken the point never takes it twice, and
nobody has to discover that a fold exists. `ui.js` stays free of Settings through a third
registration seam, `registerExplainState`, alongside `registerInspire` and `registerUndo`. A
Settings toggle restores them, and the smoke harness's old assertion — *explain() starts
collapsed*, now false by design — is replaced by the round trip: close one, the next screen is
collapsed too, the choice is in `localStorage`, re-open one and they all return.

**F-39 · Nothing said what a solo RPG is.** `NEW_TO_SOLO` (`data-guidance.js`, the app's own
words, not the books') sits above the fold on the cold-open Home and only there: you are the
author and the actors; you ask the app instead of a gamemaster; it does not resolve actions.
Plus the loop in one line.

**F-40 · Nothing said the loop out loud.** `FIRST_BEAT_COACH` runs above the beat card until
the first beat of a game is confirmed — "roll a beat, say out loud what it means, and only then
confirm it — or decide it did not matter". It disappears for good when a box is crossed, so
there is nothing to dismiss and no state to store.

**F-41 · The sheet picker was the wall.** Ten pacing structures, 444 words, at step 4 of 5,
before the player has rolled anything. PUM p.3 answers this itself — *"if this is your first
time, the standard Plot Sheet is a good start"* — so Standard leads alone, carrying that
citation, with the other nine behind *Show all ten plot sheets* (and the chosen sheet always
stays on screen). The step goes from 17 controls to 9, and the first run loses a tap because
Standard is already selected.

**Verified after.** The first-run probe still walks cold open → prepared game → open scene →
oracle → beat → confirm → close → journal in 18 taps with every step offered in place.

---

## Phase 11b — the novice audit, applied to every function

Phase 11 fixed the first-run path. This pass asks the same question of **every** surface:
`tests/audit-novice.mjs` walks all 20 routes and opens all 71 dialogs, checking four things
that can be checked mechanically.

1. every route carries its *what this does* note, and it is open on a fresh install;
2. every route leads with a sentence, not a control (the section nav is chrome, not content);
3. every book term a screen displays is either written out in prose on that screen or the
   screen offers a route to the rule that defines it;
4. **every dialog says what it does before it asks** — one sentence of eight words or more, or
   a labelled field with a hint.

First run: **40 findings**. After: **0**.

**F-42 · Thirteen dialogs asked for typing and explained nothing.** The worst were the four
plot-node lists: a dialog titled *Pending questions* with an empty box and a Save button, to a
player who has never read PUM p.28. Each now carries the book's own definition and examples,
read from `NODE_CATEGORIES` rather than restated (§10.2). Also fixed: *Add a protagonist*
(p.3's "your eyes and ears… you control their thoughts, voice and actions"), *Add a character*
and *Add a location* (why keeping them matters — a prompt can bring them back), the protagonist
and cast entry dialogs, both journal-writing dialogs (a note sits beside the dice; it does not
change them), and Home's *This game* and *Plot sheet* editors.

**F-43 · Four screens used the books' vocabulary with no route to a definition.** Cast said
"plot node" while explaining nothing about them — it now links to the rule and says the thing
that actually matters: being in the cast does not put someone in the story's reach, only a plot
node does. Journal named its filters after roll kinds and now says what an oracle and a beat
are, linking to the rule.

**F-44 · The glossary was folded shut.** The rules library is where "what does that word mean"
is answered, and its glossary card — the only card on the screen that answers it — was
collapsed. It opens by default now; the rule groups below stay folded, which is what keeps the
screen navigable. The screen goes 2.9 → 4.7vh, which is accepted here: this is the reference
screen, and a glossary you must expand before it defines anything is the §0 defect in miniature.

**F-45 · The guide's parts were four closed rows of jargon.** Each part's blurb moved outside
its fold, so the screen says what each part covers without opening anything, and the first
quick-start step opens by default until the walkthrough is marked read. The screen's note also
names the vocabulary and points at the glossary.

**What the audit cannot check.** Whether the sentences are any good. It checks that a sentence
is there, in the right place, at the moment the app asks something of the player — which was
the failure mode in every one of the 40 findings.

### Phase 11c — the residuals

Three things the novice pass left standing, each measured.

**F-46 · A preference was a move in the game.** `setSetting`, `setTheme` and `setTextScale`
each took an undo snapshot. The stack is capped at twenty, so a player collapsing the *what
this does* notes across five screens — which is one setting write per screen — silently pushed
five real, undoable actions off the end of it. Preferences now go through `store.prefer()`,
which emits without snapshotting. They are their own inverse: the control that set one sets it
back, and Settings holds all of them. The guard was watched failing before the fix was trusted.

**F-47 · One rolling screen still had an inline primary.** `scene/people` left its first action
521px down the page once the notes opened, while Arc, Exploration, Battle and Discovery all pin
theirs. It pins *Roll Meet reaction* — first contact is the book's own first depth and the one
a scene that has just met someone starts from.

**F-48 · The journal was the tallest screen in the app.** Forty entries a page came to 97
controls and 6.6vh under the stress fixture. Twenty pages it to 57 and 3.8vh; the *Show N more
of M* control already told the reader how much was left, so nothing is hidden that was not
already one tap away.

### Phase 11d — the three that were named and left

**F-49 · The rules library buried its glossary.** 4.7vh, and measuring the screen said why: the
glossary is 1300px, but *Where the app does not roll* was 514px, *Errata* 251px and *From the
books* 231px, all permanently open — three chapters of prose wrapped around the one card a
player arrives at this screen to read. All three now group-fold with a count, like the eight
rule sections already beside them, and the glossary runs each term into its own definition
rather than stacking term above body. **4.7 → 3.4vh**, with nothing removed.

**F-50 · The node screen showed every written entry.** Each written entry carries its own
Invoke (PUM p.9's chosen half), so a full eight-list sheet was 89 controls across 5.3 screens —
the second-tallest screen in the app. It now shows four written entries plus one empty per
list, and *Show all N slots* reports how many written ones remain behind it. **5.3 → 4.7vh, 89
→ 77 controls.** No permission is lost: the rolled half (*Roll this list*) still reaches every
slot including hidden ones, the die size and fill count are still on the header, and one tap
brings the rest back. This revises the Phase 9 decision to show everything written — that was
measured on a five-slot Standard sheet, and does not survive a ten-slot sheet with eight lists.

**F-51 · Settings' primary was inline at 390px.** Export is the one action on that screen with
a consequence — the card says so itself ("a game you cannot take with you is a rental") — so it
is pinned with Import as its secondary, and the inline copy drops to a plain button so the
screen carries one accent rather than two.

---

## Cycle 6 — reachability, vocabulary, and the stopping rule as a command

Prompted by two questions. *How idiot-proof is it, for someone who never read the manuals and
does not know how to play a solo RPG — and is anything missing that a user cannot reach?* And:
*how do I make the test keep running until nothing is reported?*

Cycle 5 asked whether a stranger could tell what each surface is FOR. This one asks whether
they can **get to it**, whether the words mean anything, and whether each surface is honest
about what it is doing. It runs in three states — no game, a game in play, a resolved scope —
and the first of those is the one no audit had ever visited, because every browser pass boots
the `mid-session` fixture.

**F-27 · Nine rolling surfaces worked with no game and silently discarded the result.**
*Target:* the five oracles, the four SUM table screens, and the Forge all render and roll
perfectly with nothing prepared. `store.addJournal` → `mutate` → `activeGame()` returns null →
return. The entry is dropped without a word, while the Journal tab's own empty state promised
"the journal fills itself as you play".
*Fix:* `ui.noGameNotice()` on all of them, stating it **before** the roll with the way out
beside it.
*Guard:* `audit-reach.mjs` asserts both halves — the notice is present, **and** rolling with no
game really does leave the store empty. A notice that lied would be worse than none.

**F-28 · 44 controls whose entire accessible name was a die size.** Every Forge table row
renders `<button>d20</button>` beside its name: unambiguous to the eye, forty-four identical
buttons to a screen reader. The same defect in two more shapes — the descriptive and story
oracles' two-line `<strong>`+`<small>` label, which reads back as "Someonewho" and
"Objectwhat for"; and the action bar's one-word primary "Ask", whose qualifying context
("1d10 · deterministic") lives in a sibling span its name never reaches. All three named
properly; `actionBar` now folds its context into the name automatically when the label is short.

**F-29 · The glossary stopped where a beginner starts.** The twelve terms added in cycle 5
define PUM and SUM's machinery — and assume the reader knows what a solo RPG is, what a
gamemaster does, what a d20 is, and what a scene is. Extended to **38 terms in six groups**,
opening with a group that assumes nothing, and covering GUM and the app's own words. Every
entry now carries an `id`, a `group` and an `aka` list.

**F-30 · The glossary waited to be looked up.** It answered "what does that word mean" only
for a player who already knew to go to Rules and open the fold. New `src/glossary.js`
registers a decorator with `ui.explain()`, so **every** "what this does" note in the app grows
chips for the jargon its own text uses, each landing on that specific entry. Registered once
in `main.js`; not one call site changed, so no screen can forget to teach its own vocabulary
(D-22). `audit-novice.mjs` was widened to recognise a chip as the per-term route it already
counted a generic "read the rule" link as — which is what its own comment describes.

**F-31 · One destination, two labels.** Home said "Read the first-session walkthrough"; the
new first-run notices said "I've never played solo". Unified: one label for one destination.

**F-33 · The layout probe's verdict had to be inferred from its own table.** Tooling, not the
app — found the moment the new runner read the probe's output and matched the word "overflow"
in its **column header**. Same class as F-7. All three probes now end with one `VERDICT:` line
and the runner reads only that.

**F-34 · Two probes started measuring the chips instead of the loop.** Introduced by F-30 and
caught by the same cycle. The flow and first-run probes tap by visible-label substring, and
the glossary entry "Confirming a beat" renders a chip at the top of the Play screen — so
"Confirm" matched the chip, the walk landed on Rules, and the next four steps failed from the
wrong screen. A definition link is not a step of play: the probes now exclude `.chip.term`.
Verified by re-running — the walk lands on Play → Scene → Journal exactly as before the chips
existed, which is what distinguishes this fix from making a test pass.

### The stopping rule, executable

The template's rule is *done when one complete cycle of every pass produces no finding*, and
running twelve passes by hand makes it easy to fake: fix A, re-run A, ship, never notice the
fix broke B. F-34 is that failure mode caught by the new runner on its first outing. New
`tests/cycle.mjs`:

- `npm run cycle` runs all twelve passes in order, **never stopping at the first failure** — a
  runner that bails hides how much is broken — gathers every finding into one report, and
  exits 0 only if the whole cycle was clean;
- `npm run cycle:watch` re-runs the entire cycle on every shipped-file change and exits itself
  the first time one complete cycle reports nothing;
- `--repeat N` re-runs up to N cycles, which is how a flaky pass shows itself;
- `--only unit,reach` narrows it while iterating.

Two report-only passes were made able to fail so the rule can see them: `audit-novice.mjs` and
`audit-guide.mjs` now exit non-zero on findings, matching `audit-deep`'s stated convention and
their own comments ("findings are fixed, not tolerated"; a phrase in a shipped guide the app
never says is a lie to the reader).

### What this cycle does NOT prove

`audit-reach.mjs` checks that every word **in the glossary** which appears on screen is
defined, reachable and correctly anchored, and that no two entries claim the same word. It
cannot detect jargon nobody thought to add — there is no external dictionary of "words a
beginner would not know". That direction stays a human judgement, and the contract is written
at the top of the glossary: put a word on a screen, put it in the glossary.

---

## Cycle 7 — every function, reached by clicking

Two questions the twelve existing passes could not answer, both asked directly:
*is anything in this app unreachable?* and *is anything on screen a word a beginner would not
know?* Each needed a new instrument.

### The jargon harvest

`tests/tools/harvest-jargon.mjs` — a tool, not a pass, because the judgement at the end of it
is human. It renders every route, opens every fold and every dialog, harvests the strings the
app actually puts on screen, then subtracts four things: the commonest English words, UI
furniture, every alias already in the glossary, the books' own table rows (a rolled result is
fiction, not the app's voice), and the fixture's own plot nodes (those are the *player's*
words). What is left is the app speaking in its own voice, ranked by frequency.

Three real gaps, all now in the glossary — 38 terms to 41:

**F-35 · The act names.** Every plot track is divided into *Exposition · Confrontation ·
Resolution*, or the five-act *Rising · Climax · Falling*. "Exposition" alone is on screen 34
times, on the busiest surface in the app, and nothing anywhere said what it meant — or, more
usefully, that crossing from one into the next changes nothing mechanically. Story-structure
vocabulary a first-time player has no reason to have met.

**F-36 · ABCD tables.** Named on the beat card whenever a prompt lands on one; defined nowhere.

**F-37 · "No lines and veils, no X-card, no debrief."** Settings named three safety tools in
one breath in order to say the books ship none. To a reader who has never played, that sentence
carries no information at all: it lists three things they cannot picture. Now the sentence says
what safety tools *are* before saying these books do not have them, and the glossary defines
them — including the half that still applies to someone playing alone.

The harvest also caught a defect in itself: `x-card` tokenises to `x` and `card`, so a
hyphenated word already in the glossary read as undefined.

### The function-reachability audit

`tests/audit-functions.mjs` runs the app under Chromium's precise coverage counter, clicks
every control on every route across **nine states** — including one per structurally distinct
plot sheet — follows every dialog, drives twelve scripted journeys, and then asks the browser
which of the 281 functions in `src/` never executed. The dead-data scan proves a name is
*imported*; this proves a player can *reach* it.

**Result: 275/281 reachable by clicking. Six triaged with reasons** — three destructive
controls the sweep must not press, the import dialog that needs a pasted file, and
`rules.granularColumn`, which docs/AUDIT.md already records as a test-only export. **No
unreachable feature.**

### What this cycle actually cost, and the lesson in it

The pass reported 43, then 25, then 12, then 8, then 2, then 1 finding across six runs.
**Every single one was a defect in the instrument, not in the app.** They are worth listing,
because each is a distinct way a reachability audit can lie:

1. **Offset-keyed coverage.** Matching a source declaration to the *tightest* coverage range
   containing it picks the enclosing closure, not the function. Keyed by name instead.
2. **One click per dialog.** Clicking only a dialog's first button never reaches a commit
   action sitting behind a body button — which is why the whole prep wizard, `store.setNode`,
   `addCast` and `addProtagonist` all read as unreachable while the app plainly reaches them.
3. **One fixture, one sheet.** "Customize" renders only when `sheet.customizable`, so four
   fixtures on a Standard sheet reported the entire custom-track permission as dead. Same
   lesson `audit-deep` learned in cycle 5, arrived at again the hard way.
4. **Folds closed.** A player opens a disclosure and clicks what is inside it; a sweep that
   re-renders between clicks never gets there.
5. **Sequences are not clicks.** The wizard will not leave the protagonists step until a name
   is typed **and** Add is pressed. The Customized sheet ships with no track, so Customize
   appears only after a section exists. Nearly every remaining surface is a *result card*,
   which exists only after a roll.
6. **The glossary chip collision, again.** `tapText(/random prompt/)` matched the chip at the
   top of the Play screen rather than the beat control, so forty consecutive "rolls" rolled
   nothing and the audit concluded the node line was unreachable. This is F-34 exactly,
   reintroduced inside the new tool within a day of being fixed in the probes — which is the
   argument for the collision being excluded in one shared place rather than three.

The instrument is only trustworthy because it was watched failing: the "Choose" control was
deleted from `src/sheet.js`, `chooseNodeDialog` was reported unreachable, and the control was
restored.

### Cycle 7 result

`npm run cycle`, thirteen passes: unit 1,790 · dead-data clean · smoke · interaction · modals ·
deep · novice 0 findings · reach 20×3 routes, 41 terms · guide 0 drift · **functions 275/281
reachable, 0 findings** · firstrun, flow and layout VERDICT clean.

---

## Cycle 8 — LENS: hostile input

Run from the audit-prompts playbook: converge first (Prompt A), then widen with **one** named
lens (Prompt B). The lens chosen was **hostile input**, the highest-yield entry in the
catalogue that this project had no pass for at all.

Every other pass feeds the app data it wrote itself — fixtures shaped exactly the way the app
shapes them. This one asks what happens when the input is not like that. The app has two doors
that take input it did not write: every text field, and Import JSON, which is parsed and
installed as the entire application state with everything downstream of `normalize()` trusting
it.

`tests/audit-hostile.mjs`, 832 checks, all findings reported in one run. **21 findings, in two
clusters.**

### F-38 · `normalize()` was not total, and the app would not boot

`store.load()` is `JSON.parse(localStorage)` → `normalize(raw)`. If that throws, the app does
not render at all: a blank screen, and a player whose entire campaign appears to have been
deleted. It threw on six shapes, every one of which a corrupted write, a truncated save or a
hand-edited export can produce:

| Input | What happened |
|---|---|
| `null` | `Cannot read properties of null (reading 'theme')` — a default parameter covers `undefined`, never `null` |
| `{games:[null]}` | `reading 'id'` |
| a `null` scope | `reading 'id'` |
| a `null` protagonist | `reading 'id'` |
| a `null` cast entry | `reading 'id'` |
| a `null` journal entry | `reading 'id'` |

Plus a seventh, quieter one: a `title` that is an object put the literal text
**"[object Object]"** on Home. Not a null leaking through — D-1's cousin, a *type* nobody
checked. `str()` now coerces, and a finite number becomes its digits rather than vanishing.

Fixed with two helpers — `obj()` and `str()` — applied to every field read out of raw data, so
the property is impossible to get wrong one field at a time. `normalize()` is now total by
construction: it returns a usable state for any input at all.

### F-39 · One long word destroyed the layout

The app is phone-first and asserts zero horizontal overflow at 320/360/390 — but only against
fixtures containing ordinary prose. A player pastes a URL, or types a compound word, and:

| Payload | Overflow at 390px |
|---|---|
| a 4,000-character unbroken word | **83,214px** |
| a 50,000-character value | **942,358px** |
| `<img src=x onerror="…">` | 58px |
| `${constructor.constructor(…)()}` | 290px |

The last two matter most: those are not adversarial at all, they are just *long tokens with no
spaces*, and a pasted link is the same shape. Fixed with `overflow-wrap: anywhere` on the five
containers that hold player text, with tables and `<pre>` exempted to scroll instead — breaking
a die row mid-number would make the books' own tables unreadable.

### What the lens did NOT find

Worth recording, because a clean result is only meaningful if the check could have failed:

- **Injection: nothing.** Script tags, `onerror` handlers, tag-closers, HTML entities and
  template-literal syntax in every text field, on every route — none executed, none was parsed
  into an element. `el()` writes user values through `textContent` and `add()` through
  `createTextNode`; the `html:` escape hatch in `el()` exists but has **no call site anywhere in
  the app**. The discipline holds.
- **Unicode: nothing.** RTL, bidi overrides, zalgo, astral pairs, ZWJ sequences, combining
  marks and NUL all render and survive a store round trip byte for byte.
- **Round trip: nothing.** Export → import is lossless with every payload in place at once.
- **`importJSON` rejection: nothing.** Seven junk strings all rejected with a message, and none
  left the store half-written.

### The coverage boundary

A clean run now prints what it covered **and what it deliberately does not**, so "clean" is a
bounded claim. This lens does not cover: storage quota exhaustion, permission denial or two
tabs writing at once (lens: storage failure); records written by an older schema version (lens:
migration); or the input size at which the app becomes slow rather than wrong (lens:
performance envelope). Those are the next three lenses if they are ever worth their cost.

### Guards, watched failing

Both, before either fix was trusted. Reverting `normalize()` to the non-total form produced
`✗ normalize(null) does not throw`; removing the `overflow-wrap` rule produced 14 overflow
findings. The unit harness carries the cheap half — 19 hostile shapes through `normalize()` in
two seconds — so a regression does not wait for the ninety-second browser pass to be noticed.

### Cycle 8 result

`npm run cycle`, fourteen passes, one contiguous run over the committed tree: unit 1,861 ·
dead-data clean · smoke · interaction · modals · deep · novice 0 findings · reach 20x3 routes,
41 terms · guide 0 drift · **hostile 832 checks, 0 findings** · functions 275/281 · firstrun,
flow and layout VERDICT clean. **One complete cycle, no findings.**

---

## Reported from play — a Forge result could not reach the thing it was for

GUM is a prep tool by the books' own division of labour, and its six-table plot seed is *a
hook, a motivation, a **mission**, a first lead, a caveat, an opposition*. "Keep it →" offered
plot-node lists, the cast and the journal — and nothing else. Not one of those six lines could
reach the plot sheet's Mission, the game's universe, its tone, its inspiration, the starting
point, the game notes, or a protagonist.

**F-40 · The moment a plot seed is most useful, the result was discarded.** With no game open
the dialog said "there is no game open yet, so there is nowhere to keep this" and offered
"Prepare a game" — which threw the roll away and opened a blank wizard. Rolling six tables and
then retyping them by hand was the whole experience of using GUM for its stated purpose.
*Fix:* `startWizard(after, seed)` carries the result into prep, and a "Rolled in the Forge"
strip on each step offers it against every field that step owns, one button per field, with
Dismiss. It appends, never substitutes.

**F-41 · With a game open, six of the fields it was for were not destinations.** *Fix:* 14
destinations, the six setting/scope fields folded under "Into this game's setting or plot
sheet" because the node lists are the commoner answer mid-play. All of them append.

### Two tooling defects the change exposed

Both latent, both found by the passes doing their job on a change that touched real surfaces.

**F-42 · The guide audit could never verify a label containing an apostrophe.** `addClaim()`
strips quotes and apostrophes from the guide's claims, because the guide writes its labels
inside quotation marks. The on-screen set kept its apostrophes. So the two sides were
normalised differently and every label with an apostrophe read as a phrase the app never says —
"Add to the game's inspiration" was reported as drift while the app was rendering it. Nothing
in the app had an apostrophe in its label until now. Fixed by comparing like with like in both
`says()` and `inSource()`; the second matters because `inSource()` is what sorts a finding into
*drift* rather than *the sweep never reached this state*. Guard re-verified by replacing a real
label with "Summon the ancient one" and watching it report.

**F-43 · A closed fold hides its buttons from the function audit.** The six new destinations
sit inside a `<details>`, and a shut fold's buttons have no `offsetParent`, so `followDialog`
skipped every one and the append helper behind them read as unreachable. Same class as the
fold problem cycle 7 hit on the route sweep, in a place cycle 7 did not reach. That journey
opens the fold now.

### Result

`npm run cycle`, fourteen passes in one contiguous run: unit 1,861 · dead-data clean · smoke ·
interaction · modals · deep · novice 0 findings · reach clean · **guide 0 drift** · hostile 832
checks · **functions 275/281** · firstrun, flow and layout VERDICT clean. Both directions were
also walked by hand in a real browser: no game → carry → field, and game open → all 14
destinations listed with the mission write confirmed in the store.

---

## Reported from play — the wizard's roller offered content of the wrong shape

**F-44 · "Name this game" offered to paste a thesaurus entry into it.** The field asks for a
title — "The Neverwinter road". It was mapped to the grand oracle's adjective and subject
tables on a premise stated in `data-gum.js`'s own comment:

> A title is a name, so only the two **word-shaped** grand tables apply — an adjective and a
> subject can be read as a title ("Abundant" + "Frontier"); a plot hook cannot.

That premise is false, and measurably so: **not one of those 200 rows is a single word.** Every
row is a cluster of four to eight synonyms — `"Abundant, plentiful, loaded, rich, wealthy,
charged"`, `"An audience, conference, meeting, council, reunion"`. Median five segments, minimum
four, maximum eight. So the offer on the title field was to append a thesaurus entry.

This is the same defect the 2026-08-17 changelog row claims to have fixed. That pass correctly
diagnosed the *class* of problem — GUM emits fiction, not proper names — and then picked the
"two word-shaped grand tables" without checking whether any row was actually word-shaped.
A wrong premise, corrected by a fix built on the same wrong premise.

*Fix:* `game-title` moves to `INSPIRE_ABSENT`, beside `game-universe` and `protagonist-name`,
which already say the honest thing. The entry names the real reason and points somewhere
useful: roll the world and the tone, then name the game after what you find.

**F-45 · "Plot scope name" offered a reason and an event where a goal belongs.** The field's
own placeholder is "Find out who burned the caravan" — a goal, in a line. It rolled `plot-hook`
("Someone made a big sacrifice today" — an event), `motivation` ("A matter of money, debt,
wrong people" — a reason) and `mission`. Only the third answers "what is this story about?".
*Fix:* `scope-name: ["mission"]`. One table is not too few — rolling several times within one
table is GUM p.3's own stated method, and it yields three candidate goals rather than three
different kinds of answer to three different questions.

**F-46 · "World, tone and theme" led with a synonym cluster.** It asked for "grim frontier
fantasy, low magic" and offered `grand-adjective` first. GUM has two tables that answer this
question directly — what kind of place this is, and what is already wrong with it.
*Fix:* `game-tone: ["location-archetype", "background-problem", "faction-society"]`.

### Verified in the running app, per field

| Field | Now offers |
|---|---|
| Name this game | *nothing, with a stated reason* |
| Universe or RPG | *nothing, with a stated reason* (unchanged) |
| World, tone and theme | "Urban: Metropolis, city, lively place…" · "Voice: Uprising, rebellion…" · "Blend of multiple cultures into a unique identity" |
| Inspiration | the grand-oracle triple — what a free notes field is for (unchanged) |
| Plot scope name | "Retrieve an important or unique artifact" · "Spy on someone to confirm suspicion" · "Stop someone from doing wrong" |
| Mission | the six plot-seed tables (unchanged, and correct: GUM's seed IS the mission's context) |
| Starting point | hook · initial lead · location archetype (unchanged) |

### The lesson worth keeping

A mapping is a claim about the *shape* of the rows on the other end of it. This one was written
from the table's name and blurb rather than from its contents, and no pass could catch it: the
harness checks that every field either maps to real tables or states why it does not, which
this satisfied perfectly while being wrong. Checking the rows takes one command.

---

## Reported from play — "I still don't know what the rolls from the Forge are for"

The previous two rounds fixed where a Forge result *goes*. Neither told the player what it is
*for*. Three comprehension failures, none of which more plumbing would have fixed.

**F-47 · The wizard never mentioned the Forge.** A player creating a game saw five steps and
two "Stuck? Roll three words" folds. Nothing anywhere said that a machine exists which invents
a whole starting situation — and prep is the exact moment it is useful. *Fix:* a card on steps
1 and 2, "Do not know yet?", with the Forge one tap away and the draft preserved while you go
and look.

**F-48 · The Forge's note described the mechanism, never the purpose.** It read: *"GUM's own
six-table combination, in the book's order: a hook, a motivation, a mission, the first lead, a
caveat, and the opposition."* That is a list of what the machine contains. It never said what
you get out of it or when you would want it. *Fix:* purpose first — "This is where a game comes
from when you do not have one yet. One roll invents the situation your protagonists start in."

**F-49 · No worked example.** Six abstract table names — "Caveat", "The opposition" — and
nothing showing what a rolled seed looks like as an actual game. *Fix:* `GUM_SEED_EXAMPLE`, a
real roll at real faces, read as one situation, **and where each of the six lines ended up**.
That last part is the bit a player cannot guess.

Also: the no-game notice sat above everything, answering a question the player had not asked
yet. It now comes after the screen has said what it is for.

**F-50 · "Prepare a game with this" restarted prep that was already under way.** Reaching the
Forge mid-wizard and keeping a result called `startWizard()`, which resets the draft. The label
said "Prepare a game" to someone already preparing one, and the click would have discarded
everything they had typed. *Fix:* `carryIntoWizard()` attaches to an existing draft, and the
label becomes "Take it back to prep". Verified: type a title, go to the Forge, roll, carry it
back — the title survives.

### Three defects in the audit tooling, all found by the pass refusing to pass

**F-51 · Coverage read only the first record per script.** Chromium emits one record per script
*load*, so any navigation mid-run yields two entries for the same URL. Reading `find()` rather
than `filter()` meant everything executed after a reload was invisible — inserting one
`page.reload()` made two already-covered functions report as unreachable. Now merged across all
entries for a URL.

**F-52 · The sweep was wiping the state its own journey depended on.** `main.js` caches the
active game/scope key and refreshes it only inside the store subscriber. The audit's `seed()`
calls `store.load()` directly, which does not emit — so after seeding a different state the
cached key is stale, and the next mutation *anywhere* reads as a context switch and fires
`clearTransient()`. Mid-journey that destroyed the wizard draft and the Forge's held result,
which is why "Keep it →" was not on screen to be clicked. One no-op preference write in `seed()`
resynchronises it. **This is a test-harness artefact, not an app defect:** in the app `load()`
runs once, at boot, before the cache is taken.

**F-53 · A `replace(..., 1)` put debug instrumentation in the wrong journey.** Two journeys
contained the identical line `const kept = await tapText(/keep it/);`. The first one succeeds,
so the debug never fired and the run looked inexplicable. Worth recording because it cost two
full seven-minute runs: when instrumenting, anchor on something unique to the block.

### Result

`npm run cycle`, fourteen passes. The prep → Forge → prep journey now reports: *offer taken,
landed on "Plot seed", roll taken, keep taken, carried back to "Prepare a game"*.

---

## Reported from play — "Plot scope name" and "Mission" were impossible to tell apart

Sent with both fields circled on a screenshot. Three things on that one screen were pushing
them together, and the app was at fault for all three.

**F-54 · The card's own intro defined the scope AS a mission.** It opened *"A plot scope is one
defined **mission**, task or goal"* — and was immediately followed by two fields, one of them
called Mission. The screen told you they were the same thing and then asked for both. Rewritten
to "one storyline with an end in sight", followed by an explicit contrast line: the **name** is
a short label you will see at the top of every screen; the **mission** is the paragraph
underneath saying what is going on and what the protagonists want.

**F-55 · One field showed an example, the other gave an instruction.** "Plot scope name" was
placeheld with *"Find out who burned the caravan"* — a real answer. "Mission" was placeheld with
*"A pitch for the situation you start in, and what the PCs are trying to do."* — a description
of what to write. So one field demonstrated its shape and the other only asserted it, which is
half of why they read alike. On a dark screen the instruction also looked like content already
in the box. Mission now carries a real example of the right shape and length, and both fields
carry a hint naming the difference: *"a handle, not a description — two to six words"* against
*"a paragraph, not a title"*.

**F-56 · The roller under the name field is labelled "The mission".** `scope-name` maps to
GUM's mission table — correct by shape, since its rows are goal statements and a scope name is a
goal in a line (F-45). But the roll display reads "The mission 20 · The mission 11 · The mission
9", directly above a field called Mission. Left as it is: the mapping is right and the table's
name is the book's. The two fields being clearly distinct is what stops it mattering, which is
what F-54 and F-55 fix.

**F-57 · One stored field, two labels — again.** The wizard said "Plot scope name"; the
Add-a-scope dialog and Home's editor both said "Scope name". This is exactly the defect the
2026-08-21 row records and guards against, in a place the guard does not look. Unified on "Plot
scope name".

### Result

Verified by rendering step 2 and reading it back. `npm run cycle`, fourteen passes.

---

## Reported from play — the inspiration rolls did not fit the fields they sat under

Both rollers circled on screenshots. Four defects, and the first two are the substance of it.

**F-58 · A field that asks for a paragraph was given three disconnected fragments.** The
Mission field's hint says *"a paragraph, not a title"*. Its mapped set is exactly GUM's
six-table plot seed — but the block rolled **three of the six** and rotated, so the player saw a
hook, a motivation and a mission from three different questions, with no relationship to each
other. "Use all three" then joined them with a middot:

> `You are being watched, or followed · A relationship matter, someone you care · Reveal or divulge a truth or propaganda`

Three of six is neither the book's method (all six, read together, GUM p.3) nor a paragraph.
*Fix:* a multiline field rolls its **whole** mapped set. The Mission field now offers all six,
and "Use all 6" writes them as labelled lines:

```
Plot hook: Invited to a private meeting, it's important
Motivation: A matter of money, debt, wrong people
The mission: Capture an enemy, dead or alive
Initial lead: Enemy next move has been revealed
Caveat: Divided opinions. Enemy needed/justified
The opposition: You are very outnumbered by them
```

That is a skeleton to write a paragraph over, which is what the field asked for.

**F-59 · The offers did not say which table they came from.** Each was a bare sentence, with the
table names in one small line above in matching order — so three results from three *different*
tables read as three unrelated sentences, and the player had to map them back by counting.
Each offer now carries its table and roll above the text.

**F-60 · The block promised words and delivered sentences.** "Stuck? Roll three words" — every
row in every mapped table is a phrase or a clause; not one is a word. Renamed to "Stuck? Roll
some ideas", which is what it does.

**F-61 · The middot join put fragment soup into a textarea.** `appendToField` already knew that
a textarea joins with a newline and an input with a middot; `keepInspiration` did not, and
flattened its parts before the append ever saw them. Now it joins on the same rule.

### Not changed, and why

The Plot scope name field rolls the mission table three times and offers e.g. *"Transport
someone to safety" · "Convince them to change their mind" · "Prevent an imminent planned
attack"*. These are goals in four to six words, which is exactly what that field asks for
(F-45), and the dangling pronouns are the book's own text — GUM cannot know who *them* is in
your game. Adapting them is the intended use, and the block's own framing now says so.

### Result

Verified by rendering step 2, opening both blocks, and reading back what "Use all" writes.
`npm run cycle`, fourteen passes.

---

## Reported from play (third time) — the name field's roller does not help

**F-62 · The same result was offered twice.** Visible in the screenshot: *"The mission 10 — Spy
on someone to confirm suspicion"*, twice, above a third. `scope-name` mapped to one table, and
`pickTables` pushes that table three times; three independent d20 rolls on a 20-row table
collide about **14%** of the time. Rolling repeatedly within one table is GUM p.3's own method,
but showing the identical row twice as two separate offers is not an offer — it is a visible
bug. `rollDistinct()` now re-rolls a repeat, bounded at eight tries, and accepts a duplicate
rather than looping if the table is too small to avoid one.

**F-63 · A scope name cannot be rolled, and two rounds of narrowing the mapping missed why.**
The field wants *"Find out who burned the caravan"*. The caravan is the player's own noun. GUM
generates fiction, not the specific nouns of a game it has never seen — so the best any mapping
could do was hand over a generic goal to be rewritten from scratch, which is not help.

The mapping had already been narrowed twice: all six plot-seed tables → the mission table alone
(F-45). Both passes reasoned about the *shape* of the rows — goal-shaped, right length — and
both missed that shape was never the problem. The subject was.

*Fix:* `scope-name` joins `INSPIRE_ABSENT`, beside `game-title`, which is the same defect and
was fixed the same way one round earlier (F-44). The entry says why and gives the advice that
actually works: **write the mission first, then lift the name out of it.** The field's hint says
it too, and the Mission field immediately below now rolls a whole six-table seed (F-58), so the
route is one screen long.

Ten fields now state a reason for offering no roll.

### The pattern, recorded because it has now cost three rounds

Every one of F-44, F-45 and F-63 is the same reasoning error: judging a table mapping by whether
its rows *look* like the field's content, without asking whether they could be *about* the
player's game. A field wanting a proper noun, a title, or a handle for something only the player
knows cannot be served by a generic table, however well-shaped its rows. The test is not "is
this the right shape?" but "could this row mention the thing the player is naming?".



### The function audit's seventh false finding — a random walk that could stop on step one

The cycle reported `nodeUnavailableReason()` and `unprintedListBlock()` as reachable by no
sequence of clicks. The next run of the same audit, against the same tree, said every function
in `src/` is reachable. Both surfaces sit behind a die: on a Standard sheet only faces 5 and 6
reach a list the sheet does not print, which is why journey 6 rolls up to forty times rather
than rolling once and hoping.

The walk could end on its first step. `if (!(await tapText(/random prompt/))) break;` — and the
pinned bar carrying that control is absent whenever a beat from the previous try is still open,
so one missed tap ended the whole walk and reported both surfaces unreachable. A missed tap is
not evidence about reachability; it is evidence the screen was in a different state. The loop
now dismisses whatever is open, returns to the track and continues, and only a genuine forty
rolls without the surface is reported.

This is the seventh distinct way this audit has produced a false finding, and the second in the
same family as F-34: the tool was looking at a screen it did not expect and drew a conclusion
about the app from it.

---

## Reported from play — "I don't know how to start, sustain, or end a game"

With the constraint that matters: *"too lazy to read the manual — just directly play straight
from the app."*

That is a fair request, and nothing in the app answered it. Every teaching surface built so far
is a **document**: an eleven-step walkthrough, a 41-term glossary, a rules library, a
"what this does" note on every screen, a guide rendered four ways. All of them ask the player to
stop playing and go and read. None of them says *what do I do right now*.

**F-64 · The app knew where the player was and never said so.** It has the whole state — is
there a game, is a scene open, is a beat unconfirmed, how many boxes are left — and used it only
for badges. `src/coach.js` now derives one of ten stages from that state and renders a single
card at the top of the Play tab: what is true now, the one next thing, and the button that does
it. Nothing to enable, nothing to finish, nothing stored: it is derived on every render, so it
cannot go stale or be in the wrong place.

It replaces `whatNowCard`, which was the right idea in the wrong place — it said one true thing
about the middle of a session, nothing at all about starting or ending, and sat below the beat
controls, where a player asking "what do I do now" has already given up.

The ten stages, in the order a session actually goes: no game · starting point not written ·
ready for the first scene · scene running · beat on the table · between scenes · one box left ·
resolved · ended by declaration · finished and written down.

**F-65 · Ending had no surface at all.** A full track showed one line — "the track is full" —
and a button to start another plot sheet. A third of what was asked for, and the commonest way
a solo game feels unfinished is that the story simply stops. `endingDialog` asks four questions
(how did it end · who got what they wanted · what is different now · what is still unfinished),
writes an `ending` journal entry beside the rest of the story, marks the scope finished, and
moves the coach to a stage that offers the next storyline or leaving the game where it is.

Neither book has an epilogue procedure and the app does not pretend otherwise — the questions
are recorded as the app's own, the same way ruling A8 records the absent safety tools. `ending`
also joins the journal's filters: a kind with no filter is a kind you cannot find again in a
500-entry log.

**F-66 · "Open your FIRST scene" was shown to players eight scenes in.** The test was whether a
SUM scene entry existed for this scope. But opening a formal scene is optional — a player can
roll fourteen beats and cross two boxes without ever touching the scene arc, and the fixture
this project has used since day one does exactly that. The test is now whether anything has
happened in this scope at all.

**F-67 · Three coach actions navigated to the screen they were already on.** The coach renders
only on Play → track, and "Go to the beat", "Call the beat that ends it" and "Call a plot beat"
all did `go("play", "track")` — a control that changes nothing. The deep audit reported it on
all ten plot sheets at once, which is what that pass is for. They scroll to the beat controls
now, which are further down the same screen and carry an anchor for it.

**F-68 · Dropping the old card took two working routes with it.** `whatNowCard` offered "Write
it down" (the journal) and the flow probe walked it; the replacement offered "Read it back",
which is a second label for one destination — the defect the 2026-08-21 row guards against.
Unified on "Write it down", the name the rest of the app already uses. "Open your first scene"
went the same way, to "Open a scene".

**F-69 · "Have you played here yet?" was tested wrong twice.** The stage that says *open your
first scene* needs to know whether play has happened in this scope. Looking for a SUM scene
entry missed every player who never uses the optional scene arc. Looking for *any* journal
entry counted prep bookkeeping, so writing a plot node in the wizard made a brand-new game
report as mid-session — caught by the first-run probe, which walked out of prep and was told to
open its *next* scene. The test is now a set of kinds that mean play actually happened.

### Verified

All ten stages driven in a browser and read back; the ending flow walked end to end (dialog →
journal entry → stage advances to "finished, and written down"). The first-run probe walks the
whole arc again — **20 taps from a cold open to a played, journalled scene, every step offered
by the screen the player was already on** — and now includes the coach's starting-point step,
because a first-time player commonly leaves that optional field blank in prep and the app
guides the gap rather than leaving them on a screen whose next move they cannot see.

Three standing guards did their job unprompted: the app-shell check caught `src/coach.js`
missing from the service worker, the control-completeness check caught all nine new controls
before they could ship undocumented, and the deep audit caught the three no-op navigations.

---

## Reported again, in the same words — the coach named buttons, not moves

The identical message twice: *"I still don't know how to start playing, sustaining play and
ending the game well. Need lots of handholding for someone too lazy to read the manual."*

The coach shipped last round was the right shape and still failed, one level down. Its
sustaining-play stage read:

> A scene is running. This is most of the game: you play your protagonists and narrate what
> happens. **Next:** Keep playing. Ask an oracle when you genuinely do not know something.

That is a *description of solo roleplaying*, not an instruction anybody can follow. "Keep
playing" tells a person who does not know how to play exactly nothing, and "narrate what
happens" is the thing they are asking how to do.

**F-70 · Every stage gave advice where it needed to give moves.** Each stage now carries
`steps` — literal, numbered, mechanical — and, where "say something" is the instruction, an
`example` in the player's own voice, because a stranger has no idea what that sounds like. The
scene stage is now the loop itself:

> 1. Say what your protagonist does. Two sentences is plenty.
> 2. Ask yourself one question: do I know what happens next?
> 3. If you DO — say it, and go back to step 1. You do not need to roll anything.
> 4. If you DO NOT — tap Ask an oracle. If you are not uncertain but *stuck*, Call a plot beat.
>
> *Like this:* "Nell pushes the door open and steps into the smoke." Do I know what she finds in
> there? No — so ask the oracle.

Step 3 matters as much as the rest: a beginner's commonest failure is rolling when they already
know, and nothing had ever told them not to.

**F-71 · The coach existed on one screen out of twenty.** It rendered only on Play → track, and
playing happens on the Scene and Oracles tabs as much as there. A coach you have to remember to
go and consult is a document again. `coachStrip()` is the short form — same stage, same action,
no steps — and follows the player onto both.

**F-72 · The strip broke "guidance before action" on four routes.** Mounted above each Scene
screen's own heading, it made those screens lead with a control. The novice audit caught it on
`scene/arc`, `scene/explore`, `scene/battle` and `scene/discovery` in the same run it was
introduced. It now sits under each screen's note, where the rule wants it.



---

## Played a session — the beat did not survive closing the app

Mode PLAY, run through `tests/playtest.mjs`: one game ("The Long Thaw"), a Standard sheet, two
scenes, six beats, three oracle questions, the player's own prose after every beat, ended by
declaration at 5/11 with an epilogue written into the record. **The session played start to
finish.** One finding, and it cost four beats before it was diagnosed.

**F-73 · A beat rolled and not yet judged did not survive a reload.**
*Rule:* PUM's Gate — a beat may only be confirmed after it has been played out and judged
relevant. "Played out" is minutes of narration, and the app is a phone: the tab will be closed,
the screen will lock, the session will be resumed tomorrow.
*Target:* `sheet.js`'s `openBeat` was module state, while the *fact* of a beat being on the
table was stored (`scope.lastBeat.open`). The two disagreed the moment the page reloaded.
*Symptom, in the app's own words:* the session coach said

> **A beat is on the table** — what now
> The machine has offered something. It is a prompt, not an instruction.

with the action **"Go to the beat"**, which scrolls to `#beat-controls` — where the only
controls are *Modified proposal · Random prompt · Last beat: Bring someone quite inconvenient*.
The beat is already in the journal, the box is never crossed, and the only way on is to roll a
different beat. Class 3, a described capability with no control, and class 5 in the record: the
journal ends up holding beats that were narrated and never resolved. The played session shows
four of them.
*Fix:* the whole rolled beat is persisted beside the flag and the card is rebuilt from it on
boot (`persistBeat`/`rehydrateBeat`); node choices made inside a beat persist the same way.
`store.setLastBeat()` is replaced by `store.markBeat()`, which emits without snapshotting —
the move was the roll, and confirming already runs inside `transact`, so re-recording must not
consume the capped undo stack. That is F-46 in a new place. The function audit caught the
leftover on the first cycle after the fix: with the four roll sites moved off it, `setLastBeat`
was reachable by no sequence of clicks. State written before this keeps only `key`/`text` and falls
back to the chooser rather than drawing half a card.
*Guard:* `tests/smoke.mjs` §7 rolls a beat, boots a **second browser context from exactly what
the first left in `localStorage`**, and asserts the card is there, is the same beat, and can be
confirmed. Watched failing — and then rewritten, because the first version threw a locator
timeout instead of naming the missing control; a pass that crashes says less than one that
reports.

### Two things this pass looked at and did not find

- **The record does not lie.** Read back oldest-first, the journal matches the session beat for
  beat, dice and all, including the four beats that were rolled and never confirmed — it records
  what happened, which is exactly why the defect was visible in it.
- **Ending is complete.** "End this scope" → "End the scope" → the coach switches to
  **"Write how it ended"** → an `ending` journal entry → **"Read the whole story"**. Nothing is
  gated behind it, and nothing is missing from it.

### What the session did not cover

The empty *Choose from …* dialog (already reported by the seeded audit, still unfixed by
choice); the disruption die; timed beats; GUM; any sheet but Standard; and whether the fiction
the oracles produced was any *good* — only that play always had somewhere to go.


---

## Played a second story, exhaustively — "The Salt Between Us"

Mode PLAY. One game, four plot scopes on four structurally different sheets (Journey 20 boxes ·
Customized with a track drawn by hand · Dungeon 7 · Sandbox, trackless), 255 journal entries,
prose after essentially every beat, every scope ended with an epilogue written into the record.
**The session played, start to finish, four times over.** Six findings; two fixed here, four
reported. The full session, with the app's own words quoted, is `.playtest/session-2.md`.

**F-74 · A customised Random Prompt column was silently emptied by the first reload.**
*Rule:* the twelfth Permission — customise the Random Prompt column (PUM p.21). On the
Customized sheet it is the only prompt column there is.
*Target:* `derived.js` — `customPrompts: … raw.customPrompts.map((p) => str(p))`.
*Symptom:* verified stored immediately after **Customize → Edit the prompt column → Save the
column**:

    [{"label":"Useful findings","node":"findings"},{"label":"Notable characters","node":"characters"}, …]

Next sitting, the card in the app's own words:

    Random prompt
    5
    (empty prompt slot)
    Confirm — cross a box · Not this time · Re-roll · Add a note

Every face, not one. The Customize dialog still showed ten rows, all reading the first option,
so nothing on screen said the column was gone — and the track still offered to cross a box for
a beat that said nothing. This is a stall in the playbook's first sense: the app offered nothing
that moves play forward.
*Cause:* a column entry is an object (`{label, node}` / `{label, event}`); `str()` returns `""`
for anything that is not a string or number. The array stayed ten long, so `rules.promptAt`
preferred it over the sheet's own column and `column[roll-1] || null` was null for every face.
*How it got in:* the cycle-8 hostile-input pass (v27) made `normalize()` total by applying
`obj()`/`str()` "to every raw field". It was applied to a field whose elements are objects.
*Why nothing caught it for twelve days:* the unit test set a column with `store.setCustomPrompts`
and rolled it **in memory**; it never went through a save. The browser passes press Customize
but never reload and then roll. This is the mistake the playbook warns about in its own words —
"a test that constructs state by hand can assert a function works perfectly while the path to
that state is impossible" — with the twist that here the path was fine and the *round trip* was
not.
*Fix:* `derived.promptColumn()` normalizes each entry by shape and drops a column that is not
ten usable entries **whole**, so an already-damaged save falls back to the sheet's printed
column rather than half-working. Verified against this game's own broken state: the corrupted
column now rolls the Customized sheet's printed ABCD column, and a freshly saved column
survives three reloads and rolls its own faces.
*Guard:* the unit test now round-trips the column through `normalize()` and asserts a malformed
one is dropped whole. Watched failing — four assertions, including "and it still rolls
something".

**F-75 · On the Scene tab, the coach's own button did nothing.**
*Rule:* the coach names the one next move and attaches the button. F-67 already fixed three
actions that navigated to the screen they were already on.
*Target:* `coach.js` `actionFor` — `first-scene`, `scene-over` and `scene-open` all ran
`go("scene","arc")`, and F-71 then rendered `coachStrip()` **on** `scene/arc`.
*Symptom:* fresh Sandbox scope, nothing played, standing on Scene → Scene arc. The strip says
the next move is **"Open a scene"** and gives the button. Pressing it opens nothing, moves
nothing, and leaves `openScene` null. The controls that work — **"Roll a scene opener"** and
**"Open it myself"** — are further down the same screen.
*Fix:* a `#scene-controls` anchor and scroll-or-navigate, exactly as F-67 did for the beat.
*Guard:* a source assertion that `actionFor` never calls `go()` for a screen that carries the
strip, plus that both anchors exist. Watched failing.

### Reported, not fixed

- **F-76 · A biased Yes/No left unpicked is stranded in the record.** The PUM bias rule works —
  both answers offered, the player picks, and the entry becomes
  `Yes/No (subjective) — No, apparently not · Chose 2 of 2 and 10`. But the two chips live only
  on the transient result card, so navigating away leaves
  `Yes/No (conversation) — bias, awaiting your pick | 7: Yes, I think so | 6: It's complicated`
  in the journal with no control anywhere that can complete it. Four such entries in this game.
  Same shape as F-73, which was fixed for beats.
- **F-77 · The disruption die is rolled, fires, and is never journalled.** With the die on and
  volatile, roughly half the descriptive rolls fire one; the strip works and the beat it
  produces is recorded as `Disruption → modified proposal … d10 1`. The disruption d10 itself
  appears in no entry — the oracle it interrupted records `dice=[{"d10":8}]`. The ledger's claim
  is "Every roll is journalled with its dice".
- **F-78 · The empty "Choose from …" dialog is still a dead end.** Confirmed unchanged:
  "Nothing is written in this list yet. Add a new node instead." with only **Cancel**. It names
  a capability and gives no way to take it.
- **F-79 · A player-named list loses its name in one dialog.** The list is "The eleven weights"
  on the nodes screen, the beat card and the node header; the Choose dialog says **"Choose from
  My list"**. One stored field, two labels — the class the 2026-08-21 guard exists for, in a
  place that guard does not look.

Smaller, recorded and not acted on: the Add-to-plot-nodes dialog reads "… into Notable
characters ." with a space before the stop; every Forge roll button is visibly labelled just
"d20", with the table named in the row above it; the scene-closure summary does not show the die
it rolled; and in the character dialog SUM trait rolls persist immediately while the Notes field
beside them needs Save.

### Verified clean this pass

- **A rolled beat survives closing the app** (F-73's fix), across many sittings in all four
  scopes, including one rolled in one sitting and confirmed in the next.
- Editing a written plot node — the entry's own text is the button that opens it.
- The four empty-slot routes, deliberate node and list invocation, Recall on a sheet that does
  not print the list, the node die switching to 1d20 past half.
- Timed beats: marked on box 3 of the Dungeon scope, fired once on arrival.
- All fourteen "Keep it →" destinations, the Endings journal filter, both exports.


---

## Reported from play — the readable export was a log

**F-80 · The one file that outlives the app read like a debug dump.** "Export readable" is what
a player keeps, prints, or sends to someone who has never heard of PUM. It emitted 263 journal
entries as a flat bullet list:

    - [07:36] note: SCENE ONE — Feldpost, the morning after. The opener told me to point at who is here, so: …
        "Wren goes behind the weighing-table expecting a hiding place. …"
      custom1: 400 crowns to the Voss house · Bram's sister's passage south

Four defects in three lines. The internal kind key (`note:`, `yesno:`, `gum:`, `prep:`) led every
entry. A five-sentence paragraph of the player's own writing was crammed into a bullet's *title*.
The four-space continuation renders as an **indented code block** in most Markdown parsers, so
the prose came out monospaced in a grey box. And node lists printed under their storage keys —
`custom1:` for a list the player had named "The eleven weights", which every screen in the app
calls by its right name.

*Fix:* a document. Front matter, protagonists, the cast with their SUM traits, a list of the
storylines, then one section per scope with its sheet, track state, mission, starting point and
node lists under `derived.categoryName()` — and under that the play itself, cut into `### Scene N`
on the scene-opened/closed entries, with the epilogue always last in its storyline rather than
wherever the player happened to write it. Machine and author are tellable apart at a glance: a
roll is one block led by its bold name with its dice in code ticks (a die the Rule of Bias
dropped is marked), the player's own writing is a plain paragraph, and a note about a roll is
quoted beneath it. Track crossings and node invocations collapse to one italic line.

*Guard:* `tests/smoke.mjs` §8 drives the export through the app and asserts it names the
storylines, cuts into scenes, uses category names rather than storage keys, carries dice, indents
nothing into a code block, and writes no `- [hh:mm]` bullets. Watched failing on four assertions
at once.

*Not changed:* the dialog's own words ("Select all and copy, or use the download button.
Downloads are blocked in some embedded viewers — copying always works.") and the filename. The
guide's two descriptions of the export were rewritten to match, and the doc, page and PDF
regenerated.


---

## Measured against a rival, not against the books

A feature list for another PUM app was put beside this one. Most of it was already
here — multiple games, a guided setup, oracles, plot and character tracking, dice and event
tracking — and two things were not.

**F-81 · The app stored no bytes at all.** Three of the four gaps were one gap: no images, no
audio, no PDFs, no portraits, nowhere for a battle map. It followed from §1.1's `localStorage`
decision rather than from an oversight, but the consequence was a solo play aid that could not
hold the map you were playing on.
*Fix:* the decision is amended, not abandoned. The record stays one readable JSON paste in
`localStorage`; the bytes go to IndexedDB (`src/media.js`) and `umState` keeps metadata only.
The reason for the split is the record's own health — base64 inflates a blob by a third into a
~5MB string store, so one map would have filled it and a quota error on save is how a solo
player loses a year of play. `src/files.js` carries the Files screen and the three attach
points; `Export everything` carries the bundle that `Export JSON` cannot, and says how large
before it builds one.
*Not invented while doing it:* a character-sheet **model**. §1.0 omits the whole stat slot
because PUM has none, and that still holds — a "character sheet" here is the PDF from the
player's own RPG, filed and handed back, never read.

**F-82 · A table the player typed in had nowhere to live.** The app shipped 86 of the books'
tables and no way to add the d66 out of your own rulebook.
*Fix:* **My tables**, the app's own feature and recorded as such. A pasted numbered list has its
`1.`/`2)`/`3 -` numbering stripped, rolls with its own die (defaulting to one face per row, so a
d66 or a d100 with gaps is the player's business and a roll past the end says so), journals under
a new `table` kind — which needed a filter, and the harness said so before it shipped — and
reaches the same fourteen "Keep it →" destinations a GUM roll does. It sits outside the GUM
toggle on purpose: turning GUM off means "I do not own that book" and says nothing about a
table you wrote yourself.

### What the passes caught that the feature work did not

- **deadcode:** five exports nothing imported (`tagLabel`, `addFile`, `recordVoice`, `revoke`,
  `sweepFiles`). `tagLabel` was deleted outright; the rest became module-private. Writing an
  export "because a screen might want it later" is how a dead surface starts.
- **the function audit:** every new function unreachable, because its twelve journeys never
  visited the new screens. Three journeys added. **The first version of the files journey
  re-seeded mid-way to get back to the shelf, and `seed(null, …)` clears storage** — so it wiped
  the file it had just added and then reported that file's own controls as unreachable. A
  navigate-only `goTo()` fixes it, and it is the eighth distinct way this audit has been
  watched to lie.
- **the journal-kind guard:** the file metadata's type field was called `kind`, and the harness
  reads every `kind: "..."` in `src/` as a journal kind needing a filter. Renamed to `form`
  rather than weakening the guard — the guard is worth more than the nicer word.

### Guards, watched failing

`tests/smoke.mjs` §9 drives a real file in through the app's own picker (Playwright supplies the
file, which is the division of labour a real pick has), asserts it renders, reloads the context so
the blob has to come back out of IndexedDB, and asserts that removing it empties **both** stores.
§10 pastes a list numbered three different ways, asserts the numbering is stripped, the die
defaults to the row count, the roll journals with its die, and My tables is still there with GUM
switched off. Broken on purpose in two places — the blob write, and the numbering strip — and
three assertions failed before they were trusted.

---

## The printed sheet, refined — six rounds aimed at UX, UI and finish

No content and no rule changed: every string, table and data file is untouched, and every
Permission that was a control is still a control. Measured before anything moved — ~290px of
chrome on a 390×844 phone, and an open "What this does" note pushing each screen's controls a
further 250-400px down.

**F-76 · Two sticky bars where one would do.** *Target:* `index.html`, `router.renderPlotHeader`.
*Fix:* the plot header moves into the app header and takes the brand's slot in play
(`body.in-play`). *Why:* the brand carries nothing you need mid-scene; the track carries the stakes.

**F-77 · Section strips spent the primary colour on navigation, and hid their far end.**
*Fix:* index tabs with an accent rule; sticky; the current section scrolled into view; the ends
faded when more is off-screen (`router.keepCurrentInView`).

**F-78 · Notes open in full on every screen.** *Fix:* first paragraph clamped to three lines,
the rest one tap away (**More**); the Phase 11 open-until-closed rule is untouched, and the full
text stays in the document. *Guard:* novice, guide and reach audits read the same words as before.

**F-79 · Several orange fills per screen.** *Fix:* where the action bar pins the call, in-page
primaries are tinted; radio-like groups become a segmented control with an inked, ticked choice.
The granular likelihood bands gain the `aria-pressed` they lacked.

**F-80 · `scroll-behavior: smooth` on a strip made off-screen sections unclickable.**
*Found by:* the interaction audit, round 2 — five Settings-strip controls timed out while the
strip animated to reveal them. *Fix:* removed; the current-section scroll is instant.

**F-81 · Desktop was a phone layout stretched.** *Fix:* the tabs stand up into a left rail; the
coach card spans both columns. *Guard:* the smoke desktop pass now asserts the rail, replacing the
check that held a bottom tab bar to the column.

**Verified clean in this pass:** contrast in both themes (the gate measures painted backgrounds,
and the paper grain sits above the page without changing one); every tap target ≥40px including
the new **More**; landscape chrome under 45%; the playtest spine on seeds 7, 23 and 101 reaches an
ending with 0 stalls (its one note — the empty *Choose from…* dialog offering only Cancel — is
the already-recorded content finding, left as it was).

---

## Engravings, and the link graph

**F-82 · The sheet had no pictures of its own.** Every surface was type and rules. *Fix:* a
one-colour engraved set stored as mask custom properties: a vignette per screen title, the
machine on the cold open, a blank scroll in empty states, plot-node emblems after PUM p.28, a
compass on the coach, a laurel over the Threshold box, dice drawn as their solids. All of it
decoration — `aria-hidden` or pseudo-elements, no word added.

**F-83 · Dice were squares.** *Fix:* `data-d` on each face from the die's size; d10, d20 and
percentile are drawn as such. A new roll tumbles onto the face already chosen; the same answer
re-rendered does not tumble again. *Rule check:* the animation is applied after
`crypto.getRandomValues` has decided the face, so no outcome depends on it.

**Link graph — verified, nothing added.** Every tab reaches every other through in-page
controls (`go()` call sites), and `probe-flow` walks the p.5 loop without the tab bar. The one
candidate link — the coach strip on the Journal — was rejected: two coach stages route to the
Journal, and on the Journal those would navigate to the screen they are on (the F-67 class).

---

## Ceremony

**F-84 · The sheet's moments passed unmarked.** A box crossed, a track resolved and an ending
written all looked like any other re-render. *Fix:* ink on the box crossed since the last draw,
a seal on a resolved track, a framed ending dialog and epilogue. *Rule check:* every mark is
drawn from state the rules already produced (`crossed`, `isResolved`, the `ending` entry); none
fires, rolls or confirms anything.

**F-85 · The toast's Undo wrapped to two lines** at 390px beside a long message; the guide's
count pills wrapped; inline-row labels broke mid-word ("Sco/pe") beside a long value. Fixed with
`flex: none; white-space: nowrap` on each.

**F-86 · A one-shot animation could stall, and controls left mid-animation cannot be pressed.**
*Found by:* the interaction audit, rounds 1 and 2 — "Open the guide as a page" opens a popup, the
app's page stops being painted, its animations stop advancing (`document.getAnimations()` held at
8), and every Settings control re-rendered after that was never "stable": ten controls "cannot be
clicked". The first fix — start only while `document.visibilityState` is visible — was not enough:
the page still reported itself visible. *Fix:* the page turn, dice tumble, ink and seal are each
removed again on a timer rather than on `animationend`, so nothing can be left mid-motion, and they
still start only while the page is visible.

**Link graph — re-verified, nothing added.** No route changed in this pass.

---

## Senses and shapes

**F-87 · Three sound functions reachable by no click.** *Found by:* the function audit — sound is
off by default and no journey turned it on, so `feel.js`'s `audio`, `burst` and `knock` never ran.
*Fix:* journey 15 throws the Sound and vibration switch, rolls an oracle, and crosses the track to
its last box, which plays the roll, the pen stroke and the seal. *Rule check:* `feel.js` draws its
noise from a fixed sequence, never `crypto.getRandomValues`, so a seeded playtest's dice are
unchanged — the spine played identically on seeds 7, 23 and 101.

---

## Reported from play — game prep is a mess

**F-88 · A stranger gave up on the first screen of game prep.** *Rule:* PUM p.3's four steps plus
the starting point — unchanged. *Target:* `src/wizard.js` — about twelve things to read or tap
before the one required field; a step strip of five buttons, four disabled; a "Do not know yet?"
card above the form sending the player out to the Forge; a carried roll arriving as per-field
buttons that each pasted all six lines into one box. *Fix:* progress dots and one line; step 1 is
Name this game with the rest folded; Suggest a starting situation rolls the plot seed in place,
and `applyRoll` writes each line into its own field (also used for rolls carried in from the
Forge), marking what it filled and showing the dice. *Why it mattered:* the first screen is the
only one every player sees; a player who leaves there never reaches a single rule.

---

## Reported from play — the Pending questions rolls do not fit

**F-89 · Three of the four tables offered to Pending questions produce no questions.** *Rule:*
PUM p.28 — pending questions are open threads, unresolved leads, mysteries. *Target:*
`GUM_FOR_FIELDS.questions` rolled `plot-hook` (events: "Someone in power gives you an order"),
`mission` (goals: "Capture an enemy, dead or alive") and `motivation` (reasons: "A matter of
money, debt, wrong people") beside `initial-lead`, the one table whose rows are leads. Mapped by
the tables' names — "plot seed" sounds like threads — not by their rows: the F-44/F-45/F-63 defect
in a fourth place. *Fix:* `initial-lead`, `caveat` (what you do not know yet: "We don't know where
the target is") and `nemesis-deeds` (an unexplained act with a who or why behind it: "Found, or
stole something of importance"), chosen by reading all 43 tables' rows. `caveat` is shared with
Potential problems; a caveat is both. No rule, roll or table changed.

---

## Reported from play — the Scene tab is messy

**F-90 · Five Scene screens, each burying its own content under the same 600px.** *Rule:* SUM's
24 tables, the Rule of Bias (SUM p.3) and the player-fired arc — unchanged. *Target:* measured at
390×844 mid-scene: five sections, two cut off the strip; every screen opened with a note, the
coach strip and a Rule of Bias card of a paragraph and three stacked buttons, so the open scene
itself began ~850px down; the intervention offered three times on one screen; the coach strip
saying "Back to the scene" to a player on it; three identical cards per situation screen and twelve
loose buttons for characters. *Fix:* two sections — **This scene** (a stepper, then one card that
is the scene, with its next rolls) and **Roll a table** (situation picker: Exploring · Fighting ·
Discovering · Meeting someone; one row per table, its result under the row that rolled it; the four
character depths folded, the first open). The Rule of Bias is one row of three above the roll it
modifies, its paragraph moved into the note; the coach strip omits an action that would only
scroll to the card beneath it. arc 1,782 → 1,454px; four table screens (1,612-1,820px each) → one.

---

## Reported from play — the plot sheet is messy

**F-91 · The plot sheet began below the fold, under three teaching surfaces.** *Rule:* PUM's beats,
the confirm gate, the node die, invocation, voluntary advance, step back and ending a scope —
unchanged. *Target:* measured at 390×844 mid-session: the coach card (~450px, four steps and an
example), the screen's note and a separate "New here?" line all before the first button; a
starting-point card repeating the coach's own next step; "Proposal / Random prompt" in the bar and
again as two full-width buttons in card 1; three rarely-used permissions level with the track; a
whole card for two folds. Plot nodes: a full-width roll button, a fold and an emblem-sized empty
slot per list. *Fix:* the coach keeps its heading, sentence and button, its steps folding beneath
(open, with the newcomer line, until the first beat is confirmed; a "Call a plot beat" extra that
only scrolled down is left off); the beat is called inside the track card under the track it
would cross, with When to call which folded there; Advance without a beat · Step back · End this
scope fold under Track options (End this scope stays visible on a trackless sheet, where it is the
only ending); node lists put the die, What goes in here and Roll this list on one line, and the
empty slot loses the empty-state engraving it was inheriting by class name. Track 2,213 → ~2,030px
for a newcomer (steps open), nodes 2,318 → 1,945px. *Found by the cycle:* the function audit reported `scrollToBeat` unreachable — its last click route
was the coach's "Call a plot beat" extra, now left off above the beat controls; journey 6a presses
the coach's "Go to the beat" with a beat on the table, the button that still uses it.

---

## Reported from play — when PUM, when SUM?

**F-92 · Nothing in play said which book to reach for.** *Rule:* none changed — PUM's beats and
oracles, SUM's scene tables. *Target:* the distinction lived in two places a player in the middle
of a scene never reads — the guide's machines section and three closed folds on Home — and the tabs
did not say which book each belongs to; the Oracles tab is PUM, which nothing on screen said.
*Fix:* `WHICH_MACHINE` and `BOOK_TAGS` (data-guidance.js, the app's own words): each in-play tab
names its book under its title (PUM · the story · PUM · one question · SUM · this scene) and
carries a **Which do I need?** fold — one line ("PUM moves the story; SUM fills in the scene you
are in"), then three rows, each a question, its answer and a button to that place, the current tab
reading "you are here" rather than offering a button to itself (F-67). It shares the notes' open
state through a new `ui.noteFold()`, so closing it closes them all. Home's machines card opens on
the same rows above the three books' descriptions.

---

## Reported from play — "I still don't know how to use the plot beat and track"

**F-93 · The beat card did not say what to do with a beat, and the track did not say what it
counts.** *Rule:* PUM's gate (p.9, p.11) and the track — unchanged. *Target:* walked as a
newcomer at 390×844. The card put **Confirm — cross a box** directly under the roll, while
"play it out first" lived only in the coach card ~1,400px above; two orange buttons competed on
one card ("Bring one in" and Confirm); the track read "Plot track 2/11" with nothing saying what
a box is or what filling them does; the card carried extension-sheet reference text mid-beat;
"Bring one in" / "Recall (1)" did not say what they do; with a beat open the coach, note and
Which strip stood ~900px between the title and the track. *Plus a defect found on the way:* the
coach strip's **Go to the beat** on Oracles and Scene ran a scroll to `#beat-controls`, which only
exists on the plot sheet — off it the button did nothing at all. *Fix:* `BEAT_STEPS` printed on the
card — 1 Read it · 2 Play it out · 3 Did it change where the story is going? — with **It mattered
— cross a box** / **It didn't matter** under the third (Re-roll and Add a note stay in the foot);
one orange per card, so node choices are plain, renamed **Make up a new one** and **Pick from your
cast (N)**; the extension-sheet sentence goes (it stays in the rules library); `TRACK_CAPTION`
under the track and a **How the track and beats fit** fold of five stations (`TRACK_LOOP`), hidden
while a beat is open; while a beat is open the track card leads and the coach is brief; `WHICH_MACHINE`
gains "Where am I in the story? → See the track"; `scrollToBeat` navigates when there is nothing to
scroll to. *Found by the cycle:* the guide audit read the Part 4 bullet's quoted step headings ("Read it",
"Play it out") as labels the app never renders alone; the bullet now names the steps as steps and
lists only the controls.

---

## Reported from play — "not sure where to go after setting up… so many buttons"

**F-94 · The app's own next move led nowhere, three times over.** *Rule:* none changed — PUM p.5's
loop, PUM p.10's "matching one beat to one scene is the easiest way in", the gate and the track.
*Found by:* a new walk that presses only the one orange button on each screen from an empty app
(now `tests/probe-guided.mjs`, a cycle pass). (1) **Play pinned a beat on every visit** —
"Random prompt" — while the coach above it said "Open a scene": two next moves, and the pinned
one wrong straight after prep, since p.5 opens with roleplay. (2) **The protagonists step stalled**:
Next disabled, "Add protagonist" unmarked, the reason truncated in the bar. (3) **Inside a scene the
pinned call was Intervention check**, a button a newcomer could press forever while the scene went
nowhere. (4) **The resolved dialog's primary skipped the ending** ("Start another plot sheet"),
and (5) **Home pinned "Go to the plot sheet" after a finished storyline**, so the coach's "Start the
next plot sheet" went round in a circle. *Fix:* the pinned bar on Play is `coach.nextMove()` — the
coach's own action — and rolls a beat only when the stage is a beat; a new stage, **scene-beat**
(an open scene with no beat since it opened), makes "Call this scene's beat" the move until the
scene has had one, then "Close the scene"; the Scene tab's bar follows the same stages; the open
scene card lists six numbered moves (narrate, then oracle · beat · SUM table · intervention ·
closure, each beside the moment it is for); on the plot sheet the note and Which do I need? fold
below the sheet (`explain(..., { closed })`); Next on the protagonists step adds a typed name; the
resolved dialog leads with Write how it ended; Home pins New plot sheet once a storyline is finished
and written. *Guard:* the guided probe, watched failing on the old Intervention bar (0 boxes, no
ending) and passing after — 11 boxes over 10 scenes, ending written, next storyline started. *Found by the cycle:* the smoke walk pressed the pinned bar expecting a beat, where the bar now
asks for the starting point first; it presses the track card's Random prompt instead. The function
audit's random-roll journey missed the unprinted-list block once and reached it on the rerun.

---

## Audit round — UX, UI, aesthetics and links (requested)

**F-95 · Teaching, results and the record each lacked one shape.** *Rule:* none changed.
Measured at 390×844 across 14 routes in both themes: two step-lists on the plot sheet (the coach's
and the track loop); three identical ⓘ folds stacked at its foot while Scene put the same folds
**above** its content (the scene card at ~950px); "While you play" button labels wrapping to three
lines; the bar's context truncated mid-word; journal entries indistinguishable (kind, a bare
title, dice in tiny mono, "Edit" on every one) with no sign of which scene they belonged to; filter
chips running off the edge; the rules glossary with no way to jump to a word. *Fix:* the router
gathers every screen's teaching folds into one **Help on this screen** drawer at its foot
(`gatherHelp`; Cast and Settings keep their note in place via `explain(…, { stay })`, being their
only opening sentence — the novice audit caught both); the track loop moves into the drawer, so
the coach holds the only step-list; the scene's moves are numbered icon tiles; the bar's context is
two lines of small capitals; the journal is a ledger in chapters (Scene N and its opener, drawn
dice, Edit behind ⋯), the live scene's chapter offering Back to the scene and a waiting beat Go
to the beat; results arrive as objects (`resultCard({ variant })`: seal for oracles, ruled index
card for beats, torn slip for SUM); the track's acts carry engravings by name (compass, swords,
laurel, map, curtain); the glossary gains an A–Z rail; filter strips fade at the edge.
*Links:* every tab still reaches every other in-page; the journal gained the two routes back into
play it lacked; Cast ↔ Scene was already linked both ways. *Found by the cycle:* round one's smoke failed the contrast gate on the drawer's translucent
background and the chapter label, and its note checks read the plot sheet's This scope fold — game
content carrying the note class — as the first note; the drawer is solid paper, the chapter plain,
and This scope has its own `scope-fold` class and stays on the sheet. Two complete rounds clean
after; the rest stopped at the owner's request.

---

## Reported from play — "some way to clear this all"

**F-96 · Prep's suggested text could pile up and could only be deleted by hand.** *Rule:* none —
GUM's plot seed, the same six tables. *Target:* pressing Suggest a starting situation twice
appended a second hook, mission and notes beneath the first (the screenshot showed two Hooks in
Starting point), and the only way out was selecting and deleting on a phone keyboard. *Fix:* a second
press reads **Suggest another** and replaces the last suggestion, provided the fields still read
exactly as it left them — anything typed since is the player's and is kept, with the new lines
appended as before; **Undo the suggestion** restores every field it touched; any prep field with
text carries **Clear** beside its label, outside the label so the field keeps its accessible name.

---

## Reported from play — "how to use the roll results for filling up the node elements… not intuitive"

**F-97 · Roll results for plot nodes did not say what tapping them did, and "Use all" joined three
nodes into one.** *Rule:* none — the same GUM tables (`GUM_FOR_FIELDS`), rolled the same way.
*Target:* in prep's node step the roll block sat under the slots, each result a bare card; tapping
one dropped it into the first empty slot without saying so, and **Use all three** appended all
three to one slot, joined with middots — three nodes as one entry. *Fix:* `inspireBlock(…, {
addItem })` puts the block in list mode: it sits above the slots it fills, opens with "Tap a result
to add it as its own plot node, in the next empty slot", every result reads **+ Add as a node** and
turns **✓ Added** once in, **Add all three as nodes** puts each into its own slot (more slots open
if the visible ones are full), and the list's count updates as they land. Single text fields keep
the old behaviour.

---

## Reported from play — "nodes textbox also some way to clear… I still don't get how to use the rolls. Some don't make sense"

**F-98 · A rolled row was pasted as a node with nothing saying what it describes or that it is
meant to be rewritten; node slots could not be cleared.** *Rule:* none — the same rows, unedited.
*Target:* GUM rows describe a *type* of thing ("Transformation: Seeks deeply to transform the world
in their ways" is a faction's aim with no faction named), so dropped bare into Game or world
elements they read as nonsense; prep's node slots had no clear. *Fix:* new `GUM_READ_AS` (all 43
tables, the app's own words) puts what each row describes above it — *A kind of place*, *What a
faction is after*, *Something a villain has done*; tapping a result puts it in its slot, scrolls
to it and selects the text for rewriting, with the list's instruction giving a worked example;
**Add all three as nodes** fills without stealing focus; every filled slot has a ✕ and every list
**Clear list**.

---

## Loose ends from play, closed (2026-10-10)

The four *Reported, not fixed* findings from the second played story were numbered F-76–F-79,
and those numbers were later reused by the layout pass. They are renumbered here.

**F-99 (was F-76) · A biased Yes/No left unpicked was stranded.** *Rule:* PUM's bias — both
answers offered, the player picks (ruling A4). *Fix:* the entry stores `pick`; the journal draws
the two chips on the entry; `store.resolvePick` settles it. Old saves are recovered from the
entry's title and its two d10s in `normalize()`. A biased re-roll now carries its pick too, which
it did not — its chips silently wrote nothing. *Guard:* unit — legacy entry recovered, malformed
pick dropped, journal source offers the pick. Watched failing.

**F-100 (was F-77) · The disruption die was never journalled.** *Fix:* `roller.journalDice`
adds the disruption d10 to the entry's dice, recorded as kept whether or not it fired ("not kept"
means a die the Rule of Bias dropped); Enrich it uses the same helper so it does not drop it.

**F-101 (was F-78) · The empty "Choose from …" dialog was a dead end.** *Fix:* its primary is
**Add a new node**, the same dialog as the beat card's Add new (`addNewNodeDialog`).

**F-102 (was F-79) · A player-named list lost its name.** *Fix:* every surface that showed
`cat.name` for a node list reads `derived.categoryName()` — the Choose and Add new dialogs, the
journal line, the slot editor, a deliberate invocation, and the Forge's "Written into" toast.

**GUM named where PUM and SUM are.** Not a defect report — the question "what happened to GUM"
had no on-screen answer in play. *Which do I need?* gains a fifth row while GUM is on, and the
Forge carries a book tag. Off, both go with the Forge.

---

## Reported from play — "cluttered and messy, too wordy, not enough graphics, intimidating"

**F-103 · The play surface was a document.** *Rule:* none — no table, roll, odds or procedure
changed. *Target:* measured at 390×844 — Play 3,119px, 593 words, 40 buttons; the cold open
2,256px and 404 words; *Which do I need?* twice on one screen; five tabs of which three were the
same act of playing. *Fix:* the Table (three tabs, three drawn machine buttons, the track as a
road, one floating next move), teaching behind one Help line and a header ?, simple view for a
first game, prep as a conversation, large dice, a storybook journal, a candle theme, swipe and
hold. Table 127 words, cold open 50. *Found on the way:* the Yes or No bar read the bias box when
the screen was drawn, not when Ask was pressed — ticking it rolled once. Fixed; the function
audit's bias journey caught it.

---

## Reported from play — "no way to make edits to game nodes and stuff once committed"

**F-104 · The editors were two screens from what they edit.** *Rule:* none changed. *Target:* the
Table's node and cast drawers were read-only; a written slot looked like text and could only be
removed by emptying it; the mission, starting point and game details were editable only from
Setup → Home. *Fix:* editable drawer rows with ✎ and + Add; one slot editor with Remove this node;
the This scope fold always present with the scope and game editors.

**F-105 · The road's act names were overlapped by the row above.** Reported from play with a
screenshot. *Fix:* 18px of headroom above each row for the token and the laurel, the road
re-centred, the acts spaced apart. Checked by measuring that no act name intersects a box or
its headroom.

**F-106 · An empty node slot did not look editable.** Reported from play. The slot button carried
the class `empty`, so the empty-state card's padding and frame turned it into a blank box with
faint italic text. *Fix:* class `blank`, label **+ Write a node**, and no *Show all* on a list with
nothing written.


**F-107 · Plot nodes could only be edited one slot at a time.** Reported from play with a
screenshot of the Table's drawer. Every slot opened its own dialog. *Fix:* the drawer is a form,
every printed list with a box per slot (+ Another slot up to capacity); Save writes every changed
box in one transaction, so one Undo reverts it. Story → Plot nodes → **Edit all nodes** opens the
same form.

**F-108 · UX/UI audit, 390×844 in both themes.** Measured per screen: Table 1,392px / 29
buttons with the scope name three times; journal 72 buttons with identical runs and repeated
timestamps; plot nodes three controls per row; Ask's registers wrapping mid-word; Scene nesting
cards three deep; Home's primary printed twice; Settings one 2,500px column. *Fix:* rooms as risen
sheets, the next move docked, help as a sheet, one title per screen, run-folding in the journal,
one-tap node rows, flat scene moves, a shelf of games, a settings index, a display face and an ink
per book. Presentation only; every rule, roll and table unchanged.

**F-109 · Second UX/UI audit, on the Phase 26 build.** Six defects: the Help sheet rose under the
tab bar (stacking context); Ask's thread repeated the answer on its card; the Forge strip
overflowed; *Show everything* read as a tab; the cold open's machines card was an empty closed
line; the read-only Dice page ended on *Clear the journal*. All fixed, the last by moving the
control to Settings → Danger zone. Twenty-eight presentation changes alongside; no rule touched.

**F-110 · Deploys never reached an open or installed app.** Reported: "the interface still looks
the same" after two successful deploys. Cache-first fetches served the old files; the new worker
waited behind a toast whose reload ran before it took control. *Fix:* network-first with
`no-cache` revalidation and the cache as offline fallback; `skipWaiting` on install; reload only
after `controllerchange`. Offline boot verified in a browser.

**F-111 · Two restyles read as no change.** Reported: "I want a radical change in the interface."
Phases 26–27 kept the paper sheet's structure. *Fix:* the card table — felt page, wooden rim,
every reading surface a card via a scoped token set, decks for the three machines, dealt results,
and a hand of kept cards (`journal[].hand`). Presentation and one stored flag; no rule touched.

## Cycle 9 — the play bots (play-bots 1.7.0)

The first audit by an outside instrument: play-bots, ported to this app as
`bots/adapters/unfolding-machines`. A referee re-derives every roll from the data files and the
books' procedures; a rulebook pins 14 rolls to their printed pages; 25 screens are photographed in
two themes and two sizes plus four awkward ones; and 23 stranger personas try eight plain tasks.
Every picture was looked at before it was approved.

**F-112 · The resolve seal pushed a phone page sideways.** Found by the bot's sideways-scroll
invariant on two seeds of the full playthrough, once each: the seal lands from 2.2× its size, and
its first frame stuck 47px out of the track card. *Fix:* the sealed track card clips its own
overflow. Measured 47px → 0 at frame 0; the seal still renders whole.

**F-113 · Large text, a vanished track and two faint lines.** Found by the UI pass at twice the
normal text size and on reading every picture: the page ran 74px wider than a phone on the Table
and the Beat sheet and 154px on This scene; deck names broke mid-word ("Bea t"); the docked
buttons ran 23–200px off the edge; the Home plot-sheet row squeezed its title into a column of
letters; in the track sheet, light theme, the felt's cream ink sat on the dialog's cream and
nearly vanished; "Read the rule →" was cream on cream in the Help sheet; the beat card's event
line read 3.45:1 and its node line 4.39:1; and the docked bar sat outside every landmark, so a
screen reader found it last. *Fix:* CSS only (deck names, tile labels, buttons and strips wrap
between words, the tab bar grows with its labels, the arc wraps, the track sheet keeps its felt,
the card's own inks on the help sheet and the strip, a card-scoped warning ink) and
`role="region" aria-label="Next move"` on the docked bar. Then, from the stranger personas: the
ABCD event's line on the beat card (4.39:1), the wide-screen ledger's book inks on the felt (PUM's
read 1.85:1), and two names a voice user cannot say — the header's track button was named "Plot
track: 2 of 11…" while it shows the scope's name (now it is named by exactly what it shows, then
the count), and *Roll this list* was named "Roll 1d10 on …". 0 sideways scroll at large text
after; no word, rule or roll changed.

**F-114 · A double tap crossed a box on a beat nobody had read.** Found by the impatient-tapper
persona, which double-taps: on the Beat sheet, *Random prompt*'s second tap landed on *It
mattered — cross a box*, which the beat card puts in the same place, and the track advanced. The
book's gate (PUM p.9, p.11) is that a beat is crossed only once it has been played out and judged.
The same tap, on the docked button, skipped a prep step unseen — the plot sheet's choice — or
pressed the next screen's move. *Fix:* the browser counts the second tap of a double tap as click
2; the beat card's two judgements and the docked move ignore it. A single tap, a scripted click
and the keyboard are unaffected (click 1, or 0). Confirmed by the persona before and after.

**Accepted, with reasons** (in the adapter's `ui.accept` / `ux.accept`): sheets whose content
scrolls under their sticky action row; five type faces and fourteen sizes, each with a job; the
primary drawn brass on the rim and orange on a card; book words defined one tap away in Help and
Rules rather than painted on every screen; a skip link at the top. **Reported, not changed:** pinch
zoom is locked (axe `meta-viewport`) — the recorded design pays it back with Settings → Text size;
reopening it is the owner's call.

## Stranger playtest 1 (2026-12-22) — `/stranger-playtest`, persona: never played solo

The `ux-stranger` agent played five stages from the screen alone (start · play a scene · reload
part-way · finish and read back · return a week later): all reached, 39 steps, 8 surprises, 0
stuck. Every finding was put to the owner one at a time; all fixed as chosen. No rule, roll,
table or book text changed.

**F-115 · A note was kept out of sight.** *Note it* on an answer and *Add a note* on a beat said
"Noted." and left the card unchanged; the note surfaced only in the journal. Now shown on the card
(`resultCard({ note })`), the card redrawn on save. Check `note-shows-on-answer`,
`note-shows-on-beat`, watched failing first.

**F-116 · Calling a beat from inside a scene left the scene.** The scene's *Call a plot beat*, its
docked *Call this scene's beat* and *Go to the beat* all went to the Table. Now the Beat sheet rises
over the scene and the beat card is drawn in the scene card (`sheet.beatInScene`); the coach's
`scrollToBeat` stays put on an open scene. Same card, same gate. Check `beat-stays-in-scene`.

**F-117 · A grey Next with no reason.** Prep step 2 after *Suggest a starting situation* fills the
mission but not the name; the reason lived only in the docked bar's context line, which a phone can
drop. Now said on the page (`.wz-why`); the dice row folds under *Show the rolls* (every face kept).

**F-118 · "No scene open" over more choices.** The scene page before a scene now asks *How does this
scene begin?*, the two ways in first, the Rule of Bias under them.

**F-119 · The closure sheet frightened.** "Two journal entries were written: the opener and this
closure" read as everything else lost; now *Everything from this scene … is in the journal*, and a
line in the app's own words under SUM's closing line: *Decide what this means for your story*.

**F-120 · The journal after writing.** *Write it down* opened the journal and stopped; it now opens
the writing box over it (`journal.writeEntryDialog`). After saving, the page goes to the new entry
and marks it (`.just-written`).

**F-121 · Twenty words a first-timer could not read.** Six added to the glossary (47 terms): Strong
yes/no, PUM and SUM, Node slot, Caveat and opposition, MacGuffin, Session break. Twenty-one terms are
tappable where they stand (`glossary.tapTerms`, registered with `ui.registerScreenDecorator`): the
first time each appears in running text on a screen it carries a dotted underline and opens its
meaning — never inside a button, field, heading, the track or the player's own words, so no
control's name changes. In simple view the three Yes/No registers fold under *Who is answering?*
with Deterministic chosen. The word taps are inline targets in a sentence (WCAG 2.5.8 exception);
the UX bots still list them as small, as warnings.

**F-122 · Coming back, nothing said where the story stood.** After eight hours or more, the coach
card opens with *Last time:* — the newest three things in the scope, the player's own words first,
read from the journal — and *Read it all*.

Also: the UX quiz's answer key read `data-total`/`data-crossed` where the tags are
`data-bot-total`/`data-bot-crossed`, and marked a right answer wrong. Fixed in the adapter.

## Stranger playtest 2 (2026-12-22) — the same run, after F-115–F-122

All five stages reached; 34 steps, 7 surprises (was 8), 0 stuck, quiz 1/1 (was 0/1, a key bug).
Confirmed in play: the note on the card, the scene page's opening question, the closure sheet's
wording, *Write it down* opening the box, the saved entry in view.

**F-123 · A beat called from Ask still left for the Table.** F-116 kept the beat in the scene only
when called from the scene page; from the Ask room's coach strip it went to the Table. `scrollToBeat`
now goes to the scene whenever one is open. Walked: Ask → *Call this scene's beat* → the Beat sheet
over the scene → the card in the scene card.

**Not an app defect:** the stranger saw no *Last time* after `interrupt week`. play-bots 1.7.0's
`interrupt week` installs a clock, fast-forwards it and then reloads, and the reload restarts the
installed clock at its install time, so no time passes. With the clock installed a week ahead
before load, the recap shows. Reported against the tool, not fixed in the app.

**New, reported to the owner and not yet changed:** the plot scope name is not suggested and the
reason for a grey Next was out of view; *Undo the suggestion* shows on steps 3–5; *GMe* (SUM's word)
opens the GM entry, which says solo has no GM; the Rule of Bias has no plain advice; the journal's
scene heading sits mid-list with newest on top; a beat entry keeps "Node slot empty" after a
character is made up; the scene card lists only the opener; the cast notes box is headed *What GUM
says about them*; the orange book dots are never explained.

## Stranger playtest 2 — the owner's choices (2026-12-22)

The eight findings above, put to the owner one at a time; the recommended fix was chosen each time.
No rule, roll, table, odds or book text changed.

**F-124 · Prep step 2 left the one required box empty without saying so.** GUM has no table of
names (F-63), so the suggestion cannot fill the storyline name — and that is the box Next waits on.
After a suggestion the name box is marked and focused, with *Now give it a short name — a few words
lifted from the mission below* under it until something is typed. *Undo the suggestion* now shows
only on step 2, where it was rolled.

**F-125 · "GMe" opened the Gamemaster entry.** The book's word stays as printed; it has its own
glossary entry in the app's own words (*short for GM emulator: the machine standing in for the
gamemaster you do not have*), and the GM entry no longer claims it. 48 terms.

**F-126 · The Rule of Bias gave no advice.** One line above the three choices, the app's own: *Leave
it on Neutral unless you expect this to go well (Favourable) or badly (Trouble).* SUM p.3 unchanged.

**F-127 · The journal split a scene around its heading.** Two causes. Only rolls were stamped with
their scene (`roller.journalRoll`); *Scene opened* and the player's own words were not, so the
chapter heading never found its opener and words fell outside. `store.addJournal` now stamps an
entry written while a scene is open. And entries with no scene — the closure, a crossed box, closing
words — now belong to the scene played just before them. Each chapter is one box, its entries in the
order they happened; the chapters stay newest first.

**F-128 · A beat's line said "Node slot empty" after the node was filled.** When a node is made up,
picked or rerolled inside a beat, `store.markBeat` rewrites that one part of the beat's line to
*Node: …*. The roll and its dice are untouched; the snapshot of the node action precedes it, so one
Undo takes both back. Found on the way: `markBeat(null)` would have thrown — guarded.

**F-129 · The scene card showed only the opener.** *So far* lists what has happened in the open
scene — read from the journal, newest last, six lines — with *Open the journal* (or *Read it all*
when there is more).

**F-130 · The cast notes box was headed "What GUM says about them".** Now *Notes — who they are,
what they want* (*… what it is, what it holds* for a place). A rolled idea still carries its table's
name in the roll block.

**F-131 · The orange dots were never explained.** Each dot says what is waiting — to assistive tech
as the button's description (its name unchanged) and on hover — and while one shows, a line under
the decks says *An orange dot means something is waiting there: a scene is open.*

## Understand test 1 (2026-12-25) — four beginners who have never played; the owner chose "Fix everything"

Fifteen findings from `docs/understand-report.html`, worst first, each fixed as the report
suggested. No rule, roll, table, odds or book text changed; every added sentence is the app's own.

**F-132 · The orange "It mattered" was pressed before the beat was played.** *Fix:* both
judgements are plain buttons of equal weight (`.judge-btn`); the guided probe now treats the
judgement as the player's call, the one place the app deliberately offers no orange.

**F-133 · The Forge's Keep it → sat below six results, out of sight.** *Fix:* a line and
Keep it → at the top of every result card, the foot's copy kept.

**F-134 · After the storyline ended, closing a scene offered "Open the next scene".** *Fix:*
with the storyline finished the dialog offers Write how it ended (until written), Start the next
storyline, Read the story; the track card folds Advance and Step back under Track options and
drops its duplicate Start another plot sheet.

**F-135 · End this scope did not offer the ending.** *Fix:* "The storyline is finished" leads
with Write how it ended until one is written.

**F-136 · "Say two sentences" had no box.** *Fix:* the narrate step says "out loud or in your
head; nothing to type" and carries Write it down.

**F-137 · After an answer nobody knew which buttons were required.** *Fix:* "Take this as true
and play on — the buttons below are optional." under oracle and SUM answers; the beat chips'
heading says (optional).

**F-138 · SUM leads ("The GMe…", "An area that…") looked cut off.** *Fix:* labelled "Every
answer on this table follows: …" — display only; `data-sum.js` untouched.

**F-139 · The beat card's list line ("Rolled 10 → empty slot 5") read as an error.** *Fix:*
"Entry 5 of this list is empty. Write one, pick one you have, or roll again."; the dice named
(the first picked the prompt, the second the entry); Leave it to destiny explained in a line.

**F-140 · The Help sheet had no visible Close.** *Fix:* a Close button while it is raised.

**F-141 · Prep's pop-up said "Open a scene" while the card said write the starting point.**
*Fix:* with no starting point it says "Ready — one thing left: write where the story opens."

**F-142 · Two answers with no reason why.** *Fix:* "You ticked I have a bias, so it rolled
twice. Tap the answer that fits your story better…"

**F-143 · Prep screens.** *Fix:* step 1 reads "Name your game"; the chosen sheet says "✓ Chosen
— good for a first game" at its top; node boxes read "Type one, or leave it empty" under a line
saying they are optional and what the numbers are.

**F-144 · A crossed box's red ✕ read as an error.** *Fix:* a key under the road once a box is
crossed (`TRACK_KEY`); the ✕ kept.

**F-145 · Journal.** *Fix:* the ending shown first as "How it ended"; a beat judged with its
slot empty rewrites its line to "Node: none chosen" (`store.markBeat`).

**F-146 · Words.** *Fix:* "storyline" on the controls a player presses (This storyline, End
this storyline, Reopen this storyline, Home's Storyline row); Weak/Strong yes and no carry a
line of the app's own (`ANSWER_NOTES`); GMe was already tappable on the intervention card.

**Retried before release.** Two fresh beginners read the changed screens: 1 stuck (the hurried
reader would still press It mattered first), fixed by heading step 3 *After you have played it
out:*; two more fresh beginners then both played it out first — 0 stuck. Left for the owner,
from the marker: the Ask room's reminder pulls readers back to the scene; *Go to the plot
sheet* read as a different place from the Table; *So far* and folded runs show kinds, not what
the beats said; mixed small-caps labels read as typos; the ✕ key's "fill in on their own when
you judge" sits beside Help's "the app never crosses one for you"; the guide's "for someone who
owns the three books" felt excluding.
