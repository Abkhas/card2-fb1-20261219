// Headless proof: the player brain beats every one of the 12 captains on seeds 1-5.
import { RIVALS } from '../game/src/rivals.js';
import { playMatch } from '../game/src/bot.js';

const seeds = [1, 2, 3, 4, 5];
let wins = 0, games = 0, turns = 0, fastest = 99, slowest = 0;
const rows = [];
for (const rival of RIVALS) {
  let w = 0, n = 0, t = 0;
  for (const seed of seeds) {
    const state = playMatch({ seed, rival });
    n += 1; games += 1; turns += state.stats.turns;
    t += state.stats.turns;
    fastest = Math.min(fastest, state.stats.turns);
    slowest = Math.max(slowest, state.stats.turns);
    if (state.winner === 'you') { w += 1; wins += 1; }
  }
  rows.push(`${rival.name.padEnd(18)} ${w}/${n}  avg ${(t / n).toFixed(1)} turns`);
}
console.log(rows.join('\n'));
console.log(`TOTAL ${wins}/${games} wins, avg ${(turns / games).toFixed(1)} turns, ${fastest}-${slowest}`);
console.log(wins === games ? 'BOT PASS' : 'BOT FAIL');
