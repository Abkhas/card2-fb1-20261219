# THE VELVET FREIGHT — A MIDNIGHT BAGGAGE HEIST

[![make.fun best stealth game](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/Abkhas/card2-fb1-20261219/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/Abkhas/card2-fb1-20261219/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)

A top-down stealth heist aboard a luxury night train. You are **Wren Quill**, a thief working four
carriages before dawn. Each carriage has three pieces of luggage loot, two named wardens with
raycast-clipped vision cones, five kinds of cover, a bank chute, and an exit gate that only pays
when you reach it unseen.

## The decision that prices every move

- **BANK** holds you in the chute's 100px ring for 2.0s and pays **80% safe**: a $420 jewel case
  becomes **$336** banked, and banked money is kept if you are caught.
- **CARRY** pays **100%** at the exit: the same case pays **$420**, but a catch drops everything in
  your hands. The headline plate always prints the live arithmetic:
  `CARRY $420: exit +$420 · CAUGHT −$420 | BANK NOW +$336 SAFE · 2.0s · RING 100px`.
- **LURE $60 ×3** throws a clockwork canary; wardens investigate with a visible belief percentage
  and timer, and a belief arrow shows where the sound pulls them.
- **SMOKE $90 ×2** drops a 62px sight-blocking cloud that clips warden cones.
- **ALARM 1–3**: level 1 gives +15% warden speed, level 2 gives +30% and seals the exit for 4s,
  level 3 locks the carriage down for 6s. Alarm decays 9s after the last hunt.
- **NEXT MOVE** is a numbered strip of four executable, priced options: BANK/GRAB, LURE, SMOKE,
  RUSH EXIT. Each prints its projected `SEEN %`, its cost, and what refusing it loses.
- **Recovery** costs $120 banked and returns you to the carriage entry; carried loot is gone.
- **Medals** per round: GOLD (unseen + all loot + under par), SILVER (no loot lost + at most one
  hunt), BRONZE (escape with any haul). Four rounds × three medals = 12.

## The four rounds

| # | Carriage | Par | Wardens | Loot | Cover objects |
|---|----------|-----|---------|------|---------------|
| 1 | BAGGAGE CAR | 01:30 | Conductor Hale, Inspector Moss | jewel $420, bonds $260, flask $180 | 7 |
| 2 | DINING CAR | 01:25 | Steward Vey, Brakeman Ollie | jewel $420, bonds $260, flask $180 | 7 |
| 3 | MAIL & VAULT | 01:35 | Inspector Crane, Conductor Pike | jewel $420, bonds $260, flask $180 | 7 |
| 4 | NIGHT ENGINE | 01:50 | Steward Lark, Brakeman Dunn | jewel $420, bonds $260, flask $180 | 9 |

Scale arithmetic, recomputed from the data files and printed on the title, footer and bot report:

`4 ROUNDS × 3 MEDALS = 12 · 8 WARDENS (4 KINDS × 2) · 5 COVER KINDS (30 OBJECTS) · 3 LOOT KINDS (12 ITEMS)`

## Controls

| Input | Action |
|-------|--------|
| WASD / arrows | Move |
| Shift (hold) | Crowd — fast, loud (98px noise) |
| Space (hold) | Sneak — quiet, small (24px noise, 18% smaller vision range) |
| F (hold) | Bank in the chute ring: 2.0s hold, 80% safe, 100px ring |
| Q | Throw lure $60 at the cursor (or facing point) |
| E | Throw smoke $90 at the cursor (or facing point) |
| 1–4 / click | Execute a priced NEXT MOVE card |
| R | Restart round |
| M | Mute synth audio |

Cover matters: trunks, hampers and cages block sight; curtains hide you completely; hampers damp
noise 25% and piles damp it 15%; steel clatter zones mask footsteps 40%. Wardens show a ghost cone
of their next facing, its ETA, and a forecast plate: how long they look away and your suspicion
after that window.

## Screenshots

All four are live renders of `game/` at 1024×640, captured by `tools/shoot.mjs`:

1. `screenshots/1-cover.jpg` — R2 Dining Car: near-miss plate (Ollie 78% cools to 33% in 2.8s),
   $60 lure pulling Vey, bank-vs-carry headline, masked noise, priced NEXT MOVE strip.
2. `screenshots/2-search.jpg` — R3 Mail & Vault: Crane searching (64%, 2.6s timer), guard-memory
   forecast plate (Pike next S in 1.3s, looks away 1.1s, seen after 21%), curtain noise damp.
3. `screenshots/3-alarm.jpg` — R4 Night Engine: ALARM 2/3, red HUNT cone, exit sealed 2.8s, lure
   belief arrow, and the $420 loss number in the headline.
4. `screenshots/4-title.jpg` — title/campaign screen with four rounds, par, medal labels, controls
   and prices, scale arithmetic, and 12/12 medals earned.

## Checks

```bash
node tools/botcheck.mjs   # headless bot: 4/4 rounds WON unseen, worst peak 70%, $860 gold each
node tools/playtest.mjs   # real Chrome keyboard/mouse: move, sneak, tools, clicks, bank, caught/recovery, full Round 2 win
node tools/shoot.mjs      # captures the four 1024x640 JPEGs in screenshots/
node tools/eyechk.mjs     # JPEG caps/hashes/luminance/cone colors + 768/384/192px contact sheets
node tools/audit.mjs      # modules, lines, maps, scale, layout, badges, owner, license, entrypoint
node serve.ts             # play at http://localhost:8080
MAKEFUN_OUTPUT_DIR=out node main.ts   # build out/dossier.json and copy game/ + screenshots/
```

Measured bot result (`tools/botcheck.mjs`):

- R1 Baggage Car: WON, hunts 0, peak 21%, 79.5s/90s, $860, gold
- R2 Dining Car: WON, hunts 0, peak 56%, 50.9s/85s, $860, gold
- R3 Mail & Vault: WON, hunts 0, peak 70%, 65.4s/95s, $860, gold
- R4 Night Engine: WON, hunts 0, peak 15%, 76.8s/110s, $860, gold
- `BOT PASS · levels 4/4 unseen · worst peak suspicion 70%`

## Source map

37 purpose-named ES modules, 6,000+ lines under `game/src/`, no build step and no network requests:

- Data and rules: `config.js`, `levels.js`, `wardens.js`, `cover.js`, `loot.js`, `medals.js`, `scale.js`
- Geometry and vision: `geometry.js`, `collision.js`, `vision.js`, `navigation.js`, `noise.js`
- Stealth systems: `patrol.js`, `suspicion.js`, `alarm.js`, `forecast.js`, `lure.js`, `smoke.js`
- Player and round flow: `interaction.js`, `nextmove.js`, `objectives.js`, `engine.js`, `botPath.js`, `bot.js`
- Rendering: `art.js`, `layout.js`, `render.js`, `renderBoard.js`, `renderWardens.js`, `renderPlayer.js`,
  `renderHud.js`, `renderPlates.js`, `renderTitle.js`, `shots.js`
- Browser shell: `main.js`, `input.js`, `audio.js`

All art is drawn with Canvas 2D calls; all sound is synthesized with WebAudio oscillators and
filtered noise. Names, carriages, wardens, loot and UI are original to this game.

## License

MIT — see `LICENSE`. Owner claim: `.makefun/owner.json`.
