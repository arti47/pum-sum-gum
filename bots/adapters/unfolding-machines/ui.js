/* The ui block (npx play-bots ui): every main screen, opened as a player opens it, pictured in
   light and dark, on a phone and a desktop, and checked on odd screens. Dice are set before every
   roll so the same picture comes out each time. */
const { boot, click, tab, section, toAsk, toScene, rolled } = require("./u-helpers");

const setup = async (u, sec) => { await tab(u, "Setup"); await section(u, sec); };
const story = async (u, sec) => { await tab(u, "Story"); await section(u, sec); };

module.exports = {
  format: "jpeg",
  setup: (u) => boot(u),
  // Findings that are the design, each with its reason (checked by eye against the pictures).
  accept: [
    { kind: "bars", screen: "Help", why: "Help is a bottom sheet raised over the screen on purpose; it scrolls inside, and a tap above it or the grip puts it away" },
    { kind: "overlap", screen: "Help", why: "the help sheet sits over the tab bar and the docked button while it is up — that is what a sheet is; its own content scrolls clear of them" },
    { kind: "overlap", screen: "Whole track", why: "the track sheet's Close row is sticky; the boxes scroll under it in a short landscape window, as in every sheet" },
    { kind: "overlap", screen: "Edit all nodes", why: "the node form's Save row is sticky so one tap saves every slot; the slots scroll under it" },
    { kind: "overlap", screen: "Beat sheet", why: "at the largest text the two calls stack and the second scrolls under the sticky Not now row, like every sheet's actions" },
    { kind: "fonts", why: "five faces, each with a job: the reading serif, the control sans, mono for dice and counts, IM FELL for titles, a hand for the player's own journal words" },
    { kind: "sizes", why: "a type scale for a dense reference app: small capitals, dice faces and table rows each need their own size" },
    { kind: "main-varies", why: "the primary is brass on the wooden rim and orange on a card — one fill per surface, by design (Phase 28)" },
  ],
  // The journal's clock and the scene's "opened at" change with every run.
  mask: [".entry-ts", ".jday", ".scene-opened", "time"],
  screens: [
    { name: "First open", storage: false, async open() {} },
    { name: "Prepare a game", storage: false, async open(u) { await click(u, "#action-bar button", "Prepare a game"); } },
    { name: "Table", async open(u) { await tab(u, "Table"); } },
    { name: "Whole track", async open(u) { await tab(u, "Table"); await click(u, "#plot-header"); } },
    { name: "Help", async open(u) { await tab(u, "Table"); await click(u, "#btn-help"); } },
    { name: "Beat sheet", async open(u) { await tab(u, "Table"); await click(u, "[data-bot=machine-beat]"); } },
    { name: "Beat card", async open(u) { await tab(u, "Table"); await click(u, "[data-bot=machine-beat]"); await u.dice([[10, 7], [20, 3]]); await rolled(u, () => click(u, ".modal button, #screen button", "Random prompt")); } },
    { name: "Ask", async open(u) { await toAsk(u, "Yes or No"); } },
    { name: "Ask answer", async open(u) { await toAsk(u, "Yes or No"); await u.dice([[10, 8]]); await rolled(u, () => click(u, "[data-bot=next-move]")); } },
    { name: "Descriptive", async open(u) { await toAsk(u, "Descriptive"); await u.dice([[10, 4], [100, 37]]); await rolled(u, () => click(u, "#screen button", "Someone")); } },
    { name: "Granular", async open(u) { await toAsk(u, "Granular"); } },
    { name: "This scene", async open(u) { await toScene(u, "This scene"); } },
    { name: "Roll a table", async open(u) { await toScene(u, "Roll a table"); await click(u, "#screen button", "Trouble"); await u.dice([[20, 6], [20, 15]]); await rolled(u, () => click(u, "[data-bot=next-move]")); } },
    { name: "Journal", async open(u) { await story(u, "Journal"); } },
    { name: "Plot nodes", async open(u) { await story(u, "Plot nodes"); } },
    { name: "Edit all nodes", async open(u) { await story(u, "Plot nodes"); await click(u, "#screen button", "Edit all nodes"); } },
    { name: "Cast", async open(u) { await story(u, "Cast"); } },
    { name: "Files", async open(u) { await story(u, "Files"); } },
    { name: "Dice", async open(u) { await story(u, "Dice"); } },
    { name: "Home", async open(u) { await setup(u, "Home"); } },
    { name: "Forge", async open(u) { await setup(u, "Forge"); await u.dice([[20, 9], [20, 4], [20, 14], [20, 11], [20, 2], [20, 17]]); await rolled(u, () => click(u, "#action-bar button", "Roll a whole plot seed")); } },
    { name: "My tables", async open(u) { await setup(u, "My tables"); } },
    { name: "Rules", async open(u) { await setup(u, "Rules"); } },
    { name: "Tutorial", async open(u) { await setup(u, "Tutorial"); } },
    { name: "Settings", async open(u) { await setup(u, "Settings"); } },
  ],
};
