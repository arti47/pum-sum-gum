---
name: stranger-playtest
description: Step B of a test run, done by a bot — an AI stranger who has never played a solo RPG plays the app from the screen alone (start a game, play the core loop once, survive a reload, finish and read the record, come back a week later), thinking aloud and noting every hesitation, surprise and stuck moment. Produces a step-by-step report page with screenshots, turns each finding into a scripted play-bots check, then asks the owner which to fix. Portable to any web game app. Use when asked for a stranger playtest, a step-B test run, "/stranger-playtest", or "would a first-timer get stuck?".
---

# Stranger playtest (step B, done by a bot)

The owner's own step-B test is: a private window, nothing saved, press only what the app offers,
and write a line every time you **hesitate**, are **surprised** or get **stuck**. This skill has
an AI stranger do exactly that, then turns what it found into checks that re-run on their own.
It works in any web game project. Nothing here is specific to one game.

## 0. Make sure play-bots is there (install if missing)

- `ls node_modules/play-bots bots/adapters 2>/dev/null`. If play-bots is missing:
  `npx --yes github:arti47/play-bots init`, `npm install`, then port it as
  `node_modules/play-bots/README.md` ("Porting to another game") says, at least far enough that
  `npx play-bots ux drive new` opens the app and `npx play-bots ux` runs. A port is bot files
  only; ask the owner before changing the app itself.
- Check the driver: `npx play-bots ux drive new --persona newbie --goal check`, `… look`,
  `… end gave-up`, then delete that test session from `bots/reports/ux-ai/`.

## 1. Write the five goals in the game's own words

Read the app's README or spec (you may; the stranger may not) and phrase the five stages below in
this game's words — what the game calls a game, a session, a scene, a turn. **Never name a button,
a tab or a screen**: the stranger must find those itself, or the test is spoiled.

| Stage | Goal, in general form |
|---|---|
| 1 · Start | From an empty app, get to the point where you are actually playing |
| 2 · Play | Do the thing the game is about, once, end to end — and act on what the app tells you |
| 3 · Interrupt | Part-way through, the page reloads. Pick up where you were |
| 4 · Finish | Bring that play to an end, then find the record of what happened and read it back |
| 5 · Return | A week later, come back and carry on |

## 2. Run the stranger

Spawn the `ux-stranger` agent (installed by play-bots) with persona **newbie** and this added to
its brief: *"You have also never played a solo RPG — one where you are the player and the
storyteller at once."* Give it the five goals in order, and these extra instructions:

- Use `interrupt reload` during stage 3 and `interrupt week` for stage 5.
- **Keep a log** as you go: after every tap, append one JSON line to
  `bots/reports/stranger/log.jsonl` with
  `{"stage":1-5,"shot":"<the SCREENSHOT path from the last look>","did":"what you tapped or typed",
  "thought":"your think","predicted":"your predict","outcome":"ok|surprise|stuck",
  "note":"what happened instead, or why stuck"}`. Write it with `echo '…' >> file` only;
  read no other file.
- At the end, after quiz, explain and critic: `end done` (or `end gave-up`), then report back as
  the agent's own instructions say.

Clear `bots/reports/stranger/` before the run. Run it in the foreground: the next steps need it.

## 3. Build the report page

`node .claude/skills/stranger-playtest/report.mjs` reads the log and the newest session in
`bots/reports/ux-ai/`, copies the screenshots beside it and writes
`bots/reports/stranger/index.html`: the five stages as chapters, every step with its picture,
the stranger's thought, what it expected and what happened. Surprises and stuck moments are
flagged and listed at the top, then come the quiz, the teach-back and the critique. Look at the
page yourself before showing it. Then make it a shareable page: an Artifact, with `files` mapping
each `shots/…` path to its file.

## 4. Turn the findings into scripted checks

For each stuck moment and real surprise, add a task to the adapter's `ux.tasks` that replays that
goal by visible label and `expect`s what the stranger needed to see. A task that fails before any
fix is fine: it is the regression check that proves the fix later. Run `npx play-bots ux
--personas newbie` and note which new tasks fail. Do not loosen a check to make it pass, and do
not add `ux.accept` unless the owner accepts the finding.

## 5. Report, then ask

Tell the owner, plainly: whether the stranger reached each stage, then every finding in order
(the screen, what it expected, what happened, the smallest change that would help), the quiz
score and the teach-back. Then **ask which to fix**, one question at a time, recommended answer
first. Change nothing in the app until they answer, and never change how a rule behaves unless
the rulebook says the app is wrong.

Commit the new tasks, `bots/history/` and the log; `bots/reports/` stays ignored.

## Using it in another game

Paste `docs/stranger-playtest-prompt.md` into a session in that project. It installs play-bots if
it is missing, saves this skill there and runs it. After that, typing `/stranger-playtest` is
enough.
