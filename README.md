# THE TURNING TIDE — a harbour duel of two-ended cards

[![make.fun best card game](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/competitions/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Abkhas/card2-fb1-20261219/rank.svg)](https://make.fun/competitions/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Abkhas/card2-fb1-20261219/reward.svg)](https://make.fun/competitions/best-card-game-20261218-0000)

Every card has two ends, FLOW and EBB, each with its own suit and value. **Flip** a card and the
live end swaps. Three harbour lanes — **PIER**, **HARBOUR**, **DEEP** — each print their own
counter rule (GALE counters SALT, LANTERN counters GALE, SALT counters LANTERN). Each lane has a
**breaker**: pass it and take the difference from the other side's life.

Mara Venn, Harbour Reeve, puts her NEXT card on the table face-up at the start of your turn, and
shows the THEN card she plays after it. Her **bait**: she may flip her NEXT card when you commit,
halving the blow you planned.

- 144 cards (125 suit pairs + 19 named keystones), 12 named captains, 36 harbour orders, 24 relics
- Chain: a card whose live suit matches your last one adds +3 a link, printed as arithmetic on the table
- The lighthouse beam lights one suit each turn: +2 to every card of that suit
- Draft a relic after each victory and face the next captain

Play it in a desktop browser with no build step: open `game/index.html`, or `node serve.ts`.

## Checks

- `node tools/botcheck.mjs` — the player brain beats all 12 captains on seeds 1-5 (60/60)
- `node tools/playtest.mjs` — a full win by mouse and keyboard
- `node tools/shoot.mjs` — the four screenshots in `screenshots/`

MIT licensed. All art, sound and names are the game's own, drawn with canvas calls and oscillators.
