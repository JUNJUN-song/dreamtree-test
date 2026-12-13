// Demo fruit (decision 140): one fruit a day. Read from the ledger's confirm events only (nothing stored apart):
//   a confirmed mission day whose general stats grew (sum of positive increases > 0) gives one fruit at its confirmation
//   instant; it ripens 7 real days later (spec 05 "현실 7일 성숙") and falls one day after that (spec "1~2일 내 자연 낙과",
//   the demo takes 1); a fallen fruit is eaten by the pet (the poodle; the on-screen hero is gone, handoff v2): +1 P (spec "먹으면 플레이어 1P 적립"; no crows or black
//   slimes in the demo). Real time in ms.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var N = NODE ? require("./num.js") : root.DT_NUM;
  var api = factory(N);
  if (NODE) module.exports = api; else root.DT_FRUIT = api;
})(this, function (N) {
  "use strict";
  var DAY_MS = 86400000, RIPE_DAYS = 7, FALL_DAYS = 1;

  // events: ledger events (in order); initial: the first stats {id: value}; general: the general stat ids; now: ms
  function fruits(events, initial, general, now) {
    var prev = initial, list = [];
    events.forEach(function (e) {
      if (e.kind !== "confirm") return;
      var st = e.data.stats, grow = N.ZERO;
      general.forEach(function (k) { var d = N.parse(st[k]).sub(N.parse(prev[k])); if (d.cmp(N.ZERO) > 0) grow = grow.add(d); });
      if (grow.cmp(N.ZERO) > 0) list.push({ day: e.data.day, bornAt: e.at, ripeAt: e.at + RIPE_DAYS * DAY_MS, fallAt: e.at + (RIPE_DAYS + FALL_DAYS) * DAY_MS });
      prev = st;
    });
    var out = { list: list, growing: 0, ripe: 0, eaten: 0 };
    list.forEach(function (f) {
      f.state = now < f.ripeAt ? "growing" : now < f.fallAt ? "ripe" : "eaten";
      out[f.state]++;
    });
    out.onTree = out.growing + out.ripe;
    out.P = out.eaten;
    return out;
  }
  return { fruits: fruits, DAY_MS: DAY_MS, RIPE_DAYS: RIPE_DAYS, FALL_DAYS: FALL_DAYS };
});
