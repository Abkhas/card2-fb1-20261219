// Run the headless bot on all four rounds and recompute every printed count from the real data.
// Exit code 1 if any round fails, any count disagrees, or the worst peak is 100% (seen).
import { runAllLevels, formatBotReport } from '../game/src/bot.js';
import { LEVELS } from '../game/src/levels.js';
import { LOOT_KINDS } from '../game/src/loot.js';
import { computeScale } from '../game/src/scale.js';

const results = runAllLevels();
console.log(formatBotReport(results));

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ' · ' + detail : ''}`);
}

const scale = computeScale();
check('rounds', scale.rounds === LEVELS.length && scale.rounds === 4, `${scale.rounds}`);
check('medals', scale.totalMedals === scale.rounds * scale.medalsPerRound && scale.totalMedals === 12, `${scale.rounds}×${scale.medalsPerRound}=${scale.totalMedals}`);
check('wardens', scale.wardens === LEVELS.reduce((n, l) => n + l.wardens.length, 0) && scale.wardens === 8, `${scale.wardens} in ${scale.wardenKinds} kinds`);
check('cover kinds', scale.coverKinds === 5, `${scale.coverKinds} kinds / ${scale.coverObjects} objects`);
check('loot kinds', scale.lootKinds === 3, `${scale.lootKinds} kinds / ${scale.lootItems} items`);
check('par total', scale.parTotal === LEVELS.reduce((n, l) => n + l.par, 0), `${scale.parTotal}s`);

let worst = 0;
for (const r of results) {
  const s = r.state;
  const lootValue = s.level.loot.reduce((sum, l) => sum + LOOT_KINDS[l.kind].value, 0);
  const secured = s.loot.filter((l) => l.taken && !l.lost).length;
  const recomputedPayout = Math.max(0, s.player.banked + s.player.carryValue - s.player.spent);
  const recomputedPeak = Math.round(Math.max(s.stats.peakSuspicion, ...s.wardens.map((w) => w.peakSuspicion)));
  worst = Math.max(worst, recomputedPeak);
  check(`R${r.round} won unseen`, r.won && r.hunts === 0 && s.alarm.hunts === 0, `hunts ${s.alarm.hunts}`);
  check(`R${r.round} peak measured`, r.peakSuspicion === recomputedPeak && recomputedPeak < 100, `${recomputedPeak}%`);
  check(`R${r.round} loot secured`, secured === s.loot.length && s.loot.length === 3, `${secured}/${s.loot.length} = $${lootValue}`);
  check(`R${r.round} payout`, r.payout === recomputedPayout && recomputedPayout === lootValue, `$${recomputedPayout} = banked $${s.player.banked} + carry $${s.player.carryValue} − spent $${s.player.spent}`);
  check(`R${r.round} par + gold`, r.time <= r.par && r.medal === 'gold', `${r.time.toFixed(1)}s <= ${r.par}s · ${r.medal}`);
}
check('worst peak under hunt', worst < 100, `${worst}%`);
check('all orders tried', results.every((r) => r.triedOrders === 6), results.map((r) => r.triedOrders).join('/'));
console.log(`BOTCHECK ${failures === 0 ? 'PASS' : 'FAIL'} · failures ${failures}`);
process.exitCode = failures === 0 ? 0 : 1;
