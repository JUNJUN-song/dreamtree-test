// Experience and level (U2). Decisions 1, 2, 85, 89, 90, 93:
//   only the basic missions give XP (decision 1)
//   day XP = [ sum over the day's scheduled basic missions of (70 / scheduled count) x (complete 1, attempt 0.4,
//              rest 0, miss 0) x that mission's streak multiplier ] x 1.10 if the exercise mission was completed
//   streak per mission over its scheduled occurrences: complete +1, attempt and rest keep, miss -> 0; days the mission
//   is not scheduled are skipped (decisions 89, 90). The multiplier of a completion uses the count it reaches.
//   multiplier: from the 3rd consecutive completion 1.05, 7th 1.10, 21st 1.20, 40th 1.35, 100th 1.50, 365th 1.75
//   level n needs cumulative 18.2 (n - 1)^1.5 XP (decision 93)
// Level test without rounding: XP >= 18.2 (n-1)^(3/2)  <=>  (5 XP / 91)^2 >= (n-1)^3   (both sides >= 0).
// Unrecorded at the 04:00 settlement (decision 131): XP 0 and the mission's streak resets to 0 like a miss; the status
// stays "unrecorded" (it is not stored as a miss). Attempt and planned rest keep the streak (unchanged).
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var N = NODE ? require("./num.js") : root.DT_NUM;
  var api = factory(N);
  if (NODE) module.exports = api; else root.DT_XP = api;
})(this, function (N) {
  "use strict";
  var Frac = N.Frac;
  var DAY_BASE = N.ratio(70, 1);
  var FACTOR = { complete: N.ONE, attempt: N.ratio(2, 5), rest: N.ZERO, miss: N.ZERO, unrecorded: N.ZERO };
  var STREAK = [[365, N.ratio(7, 4)], [100, N.ratio(3, 2)], [40, N.ratio(27, 20)], [21, N.ratio(6, 5)],
                [7, N.ratio(11, 10)], [3, N.ratio(21, 20)]];
  var EXERCISE_DAY = N.ratio(11, 10);

  function streakMultiplier(count) {
    for (var i = 0; i < STREAK.length; i++) if (count >= STREAK[i][0]) return STREAK[i][1];
    return N.ONE;
  }

  // entries: the day's scheduled basic missions [{mission, status, exercise}], streaks: {mission: count}.
  // Returns {xp, streaks (new object), rows}. Inputs are not modified.
  function day(entries, streaks) {
    if (!entries.length) return { xp: N.ZERO, streaks: Object.assign({}, streaks), rows: [] };
    var share = DAY_BASE.div(N.ratio(entries.length, 1));
    var next = Object.assign({}, streaks), rows = [], total = N.ZERO, exercised = false;
    entries.forEach(function (e) {
      if (!(e.status in FACTOR)) throw new Error("XP_UNKNOWN_STATUS " + e.status);
      var count = next[e.mission] || 0;
      if (e.status === "complete") count += 1;
      else if (e.status === "miss" || e.status === "unrecorded") count = 0;     // decisions 90, 131
      next[e.mission] = count;
      var mult = streakMultiplier(count);
      var xp = share.mul(FACTOR[e.status]).mul(mult);
      if (e.exercise && e.status === "complete") exercised = true;
      rows.push({ mission: e.mission, status: e.status, count: count, multiplier: mult, xp: xp });
      total = total.add(xp);
    });
    if (exercised) total = total.mul(EXERCISE_DAY);
    return { xp: total, streaks: next, rows: rows, exerciseDay: exercised };
  }

  function bigIntCubeLE(m, p, q) { return m * m * m * q * q <= p * p; }   // m^3 <= (p/q)^2
  // Level for a total XP: the largest n >= 1 with 18.2 (n - 1)^1.5 <= XP.
  function level(totalXp) {
    var r = N.dec(totalXp).mul(N.ratio(5, 91));
    if (r.cmp(N.ZERO) < 0) throw new Error("XP_NEGATIVE");
    var p = r.n, q = r.d, lo = 0n, hi = 1n;
    while (bigIntCubeLE(hi, p, q)) hi *= 2n;
    while (hi - lo > 1n) { var mid = (lo + hi) / 2n; if (bigIntCubeLE(mid, p, q)) lo = mid; else hi = mid; }
    return Number(lo) + 1;
  }
  // Cumulative XP needed for level n, as a double for drawing a gauge only (never for deciding a level).
  function needForDisplay(n) { return 18.2 * Math.pow(n - 1, 1.5); }

  return { day: day, level: level, streakMultiplier: streakMultiplier, needForDisplay: needForDisplay,
           DAY_BASE: DAY_BASE, EXERCISE_DAY: EXERCISE_DAY };
});
