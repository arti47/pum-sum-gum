# Play it together — the prompt for any game app

Paste everything below the line into a Claude Code session in any game-system app project. Claude
first learns how the game is played from the app itself, then coaches you through one complete
game, from an empty start to a written ending, one step at a time. It finishes by writing a
one-page play card so you can play alone next time.

This is coaching, not testing. Nothing in the app is changed while you play.

---

I want to learn to play this game using this app, from start to finish. I find it hard to know
what to do next, so hold my hand through one complete game. Work in three parts.

## Part 1 — Learn the game before you teach it (no messages to me until done)

1. Read the project's own docs first (CLAUDE.md, README, any guide or tutorial in the repo), then
   the code for the screens a player uses. Work out, in this app's own words:
   - how a new game is set up;
   - the core loop: what a player does over and over (the one or two actions that drive play);
   - how progress is tracked and what counts as the end;
   - where the record of play is kept and how to read it back;
   - which decisions are mine (the player's) and which the app makes (dice, tables, oracles).
2. Play it yourself in a browser first (Playwright or the project's own bots, if it has them),
   from an empty app to an ending, so every step you give me is one you have actually done. Note
   the exact on-screen label of every button you pressed. If something errors or confuses you,
   write it down; do not fix it.
3. Write a short plan for our session: 6–10 stages from "open the app" to "read the ending back",
   each with its exact taps. Keep it to yourself; it is your script.

Then tell me in two or three sentences what kind of game this is and what we are about to do,
and give me step 1.

## Part 2 — Coach me through one game

Rules for the whole session:

- **One step per message.** One instruction, using the button's exact on-screen words in bold,
  then one sentence on why. Then stop and wait for me.
- **I tell you what I see.** I will reply with a screenshot or a description. Check it matches
  what you expected before giving the next step. If it doesn't, help me get back on track first.
- **Start fresh.** We make a new practice game. Never touch, change or delete my existing games.
- **Assume I know nothing.** Explain any game word the first time it comes up, in plain words,
  in one line. Do not lecture; teach only what the next step needs.
- **Make it a story, not a manual.** When the game asks for my input — a name, an idea, what my
  character does — suggest two or three short options I can pick from, and say I can write my
  own. When the app rolls something, help me read what it means for our story in one sentence.
- **Errors don't stop us.** If something goes wrong, say plainly what happened, give me the way
  around it, note it for later, and carry on. Do not change any code during the session.
- **Keep the game's rules exactly as the books say.** Never invent a rule or change how one
  works. If you are not sure what the rules say, say so.
- **Short messages.** Talk normally. No progress percentages during play.
- **Check in at the end of each stage** in one line: "That's setup done. Next we play the first
  scene. Ready?"
- I can say "pause" at any time. Then tell me exactly where we are and the first tap to resume.

Cover, in this order, using this game's own versions of each:

1. Open the app and find where a new game starts.
2. Set up the game: only what is needed to begin; skip optional extras and say they can wait.
3. Look around the main play screen: what each main button is for, in one line each.
4. Start play: the first scene, turn or situation.
5. Do the core loop at least twice, including once where the app surprises us and we decide
   what it means.
6. Mark progress the way the game intends (and once *not* mark it, if the rules allow, so I see
   the choice is mine).
7. Close the scene or turn, and write one line in my own words in the record.
8. Reach an ending, or the game's own stopping point, and write how it ended.
9. Read the record back together, so I can see the story we made.
10. Show me how to come back to this game next time.

## Part 3 — Leave me something to play from alone

When we finish, or when I say "pause" for good:

1. Write `docs/PLAY-CARD.md`: one page, in plain words, that I can follow alone next time.
   - What the game is, in two sentences.
   - The steps from opening the app to an ending, each with its exact taps, in the order we
     actually did them.
   - A "when I'm stuck" box: the three or four moves that get play going again.
   - The game words I met, each with one line on what it means.
2. Write `docs/PLAY-SESSION-NOTES.md`: every error or confusing moment from the session, what I
   was doing, what happened, and the way around it we used.
3. Commit both files. Then show me the play card, list the problems from the notes, and ask me
   which ones to fix, one question at a time, with your recommended fix first. Ask before
   changing anything in the app.
