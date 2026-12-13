// Arithmetic stat growth (U2). Decisions 120 (v3 section 11), 122, 124 Q1 and Q7, 86:
//   delta S_i = sum over activity records a of A_a x W_ai x M_ai
//     A  growth value from the actual amount of the record (how A follows from minutes, sets, ... is not decided:
//        the caller gives A)
//     W  the activity's direct / linked weight for stat i (the activity table is not decided: tables are test values)
//     M  condition multiplier. Exercise synergy (decision 86, 124 Q1): after the exercise mission is completed, the
//        later applicable records of the same mission day get m(n) = 1 + 0.10 + 0.10 (n - 1) / 27, n = days with
//        exercise among the last 28 mission days including today (1..28). Earlier records are never recomputed.
//        Not applied to: the exercise itself, sleep, divinity (DIV) - the known exclusions of 124 Q1 ("등": the full
//        list is still to be verified).
//   S_new = clamp(S_old + delta S)    (ranges in stats.js)
// No resonance, zeta, PRR or WRR term (decisions 121 U10, 122, 124). One record is counted once (by its id).
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var N = NODE ? require("./num.js") : root.DT_NUM;
  var api = factory(N);
  if (NODE) module.exports = api; else root.DT_GROWTH = api;
})(this, function (N) {
  "use strict";
  var SYNERGY_EXCLUDED_STATS = { DIV: true };

  function exerciseSynergy(n) {
    if (!Number.isInteger(n) || n < 1 || n > 28) throw new Error("SYNERGY_N_OUT_OF_RANGE");
    return N.ratio(296 + n, 270);                 // 1.1 + (n - 1)/270, exactly
  }

  // record: {id, activity, A, at}; table: {activity: {weights: {stat: decimal}, exercise?: bool, sleep?: bool}};
  // synergy: null or {since: time of the exercise completion, n: 1..28}. Returns {stat: Frac delta}.
  function recordGrowth(record, table, synergy) {
    var row = table[record.activity];
    if (!row) throw new Error("UNKNOWN_ACTIVITY " + record.activity);
    var A = N.dec(record.A), out = {};
    var applicable = synergy && record.at > synergy.since && !row.exercise && !row.sleep;
    var m = applicable ? exerciseSynergy(synergy.n) : N.ONE;
    Object.keys(row.weights).forEach(function (stat) {
      var mult = applicable && !SYNERGY_EXCLUDED_STATS[stat] ? m : N.ONE;
      out[stat] = A.mul(N.dec(row.weights[stat])).mul(mult);
    });
    return out;
  }

  // Apply records in their canonical order to the stats. A record id seen before is refused (counted once).
  function applyRecords(registry, stats, records, table, synergy, seen) {
    var next = Object.assign({}, stats), used = seen || {};
    records.forEach(function (r) {
      if (used[r.id]) throw new Error("RECORD_ALREADY_COUNTED " + r.id);
      used[r.id] = true;
      var d = recordGrowth(r, table, synergy);
      Object.keys(d).forEach(function (stat) { next[stat] = registry.apply(stat, next[stat], d[stat]); });
    });
    return next;
  }

  return { exerciseSynergy: exerciseSynergy, recordGrowth: recordGrowth, applyRecords: applyRecords,
           SYNERGY_EXCLUDED_STATS: SYNERGY_EXCLUDED_STATS };
});
