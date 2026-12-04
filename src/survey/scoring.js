// First diagnosis scoring (U5 draft). The old app's method (brave-maker js/scoring.js) on the decision 124 stats.
//   habit layer:    per stat, the mean over its baseline questions of (score / that question's best score); "not
//                   applicable" answers are left out; a baseline question may count for several stats (categories)
//   scenario layer: each choice's positive weights are scaled to the same budget per choice; per stat the gained
//                   amount over the question's minimum is summed and compared with what random answers would give,
//                   with a shrink toward the mean for stats seen in few questions:
//                     r = (got + K m u) / (span + K u),  t = r / m,  m = expect/span, u = span/n,  K = 3
//                   scenario = clamp(0.5 t, 0, 1)        (0.5 = an average chooser)
//   strength = 0.7 habit + 0.3 scenario (scenario alone when the stat has no habit answer)
//   weight   = (0.03 + strength)^1.6
//   points   = water-fill of 200 points: fill_i = clamp(a x weight_i, 0.1, 1) x cap_i, with a found so the fills sum
//              to 200; cap 60 for the 8 general stats, 10 for the specials; integer points by largest remainder.
// All constants above are the old app's values (unchanged). Stats: the 8 general + CHA, DIV, SEF. LUK is not scored
// here (its first value comes from the saju chart, decision 123). Results: general >= 6, specials 1..10, total 200,
// so S0 >= 1 always holds (decision 128). Powers use the Core's correctly rounded exp/log (GSM2), so every device
// gives the same integers.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var G = NODE ? require("../../vendor/detmath/gsm2.js") : root.GSM2;
  var api = factory(G);
  if (NODE) module.exports = api; else root.DT_SURVEY_SCORING = api;
})(this, function (G) {
  "use strict";
  var GENERAL = ["STR", "END", "INT", "CRE", "EMP", "FOC", "WIL", "REC"], SPECIAL = ["CHA", "DIV", "SEF"];
  var STATS = GENERAL.concat(SPECIAL), AXES = ["sr", "al"];
  var C = { totalPoints: 200, generalCap: 60, specialCap: 10, minFill: 0.1, shrinkK: 3, gamma: 1.6, floorW: 0.03, mixHabit: 0.7, mixScenario: 0.3 };

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function powDet(x, y) { return G.exp(y * G.log(x)); }        // x > 0
  function scenarioOf(bank) { return bank.questions.filter(function (q) { return q.stage === "scenario"; }); }

  // v1 (decision 133-1): choices whose exercise kind cannot be read carry the key EX, and two habit questions carry the
  // category EX. The routing question (stage "routing", no points) says which kind of exercise the player does;
  // EX is replaced by bank.routes[that route] (strength -> STR, endurance or light activity -> END, both -> half each).
  function resolve(bank, answers) {
    var routing = bank.questions.filter(function (q) { return q.stage === "routing"; })[0];
    if (!routing) return bank;
    var choice = routing.choices[answers[routing.id]];
    if (!choice) throw new Error("SURVEY_ROUTING_UNANSWERED");
    var map = bank.routes[choice.route];
    var out = JSON.parse(JSON.stringify(bank));
    out.questions.forEach(function (q) {
      if (q.stage === "baseline") {
        var cats = [];
        q.categories.forEach(function (k) { (k === "EX" ? Object.keys(map) : [k]).forEach(function (x) { if (cats.indexOf(x) < 0) cats.push(x); }); });
        q.categories = cats;
      } else if (q.stage === "scenario") {
        q.choices.forEach(function (c) {
          if (!c.w || !("EX" in c.w)) return;
          var v = c.w.EX; delete c.w.EX;
          Object.keys(map).forEach(function (k) { c.w[k] = (c.w[k] || 0) + v * map[k]; });
        });
      }
    });
    out.resolvedRoute = choice.route;
    return out;
  }
  function baselineOf(bank) { return bank.questions.filter(function (q) { return q.stage === "baseline" && q.status !== "pending"; }); }

  function choiceWeights(choice, budget) {
    var w = choice.w || {}, sum = 0, out = {};
    Object.keys(w).forEach(function (k) { sum += Math.max(0, w[k]); });
    STATS.forEach(function (id) { out[id] = sum > 0 ? Math.max(0, w[id] || 0) * budget / sum : 0; });
    out.sr = Math.max(0, choice.sr || 0);
    out.al = Math.max(0, choice.al || 0);
    return out;
  }

  function analyze(bank) {
    var keys = STATS.concat(AXES), span = {}, expect = {}, observed = {}, perQ = {};
    keys.forEach(function (k) { span[k] = 0; expect[k] = 0; observed[k] = 0; });
    scenarioOf(bank).forEach(function (q) {
      var ws = q.choices.map(function (c) { return choiceWeights(c, bank.choiceBudget); }), info = {};
      keys.forEach(function (k) {
        var vals = ws.map(function (w) { return w[k]; });
        var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
        var mean = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
        info[k] = { mn: mn, mx: mx, mean: mean };
        span[k] += mx - mn; expect[k] += mean - mn;
        if (mx - mn > 1e-9) observed[k]++;
      });
      perQ[q.id] = { ws: ws, info: info };
    });
    return { perQ: perQ, span: span, expect: expect, observed: observed };
  }

  function tendency(a, got, k) {
    var span = a.span[k], exp = a.expect[k], n = a.observed[k];
    if (span <= 1e-9 || n === 0 || exp <= 1e-9) return 1;
    var m = exp / span, unit = span / n, K = C.shrinkK;
    return ((got[k] + K * m * unit) / (span + K * unit)) / m;
  }

  function habitScores(bank, answers) {
    var sum = {}, n = {}, h = {};
    baselineOf(bank).forEach(function (q) {
      var c = q.choices[answers[q.id]];
      if (!c || c.na || c.score == null) return;
      var max = Math.max.apply(null, q.choices.filter(function (x) { return !x.na && x.score != null; }).map(function (x) { return x.score; }));
      if (max <= 0) return;
      q.categories.forEach(function (k) { sum[k] = (sum[k] || 0) + c.score / max; n[k] = (n[k] || 0) + 1; });
    });
    STATS.forEach(function (id) { h[id] = n[id] ? sum[id] / n[id] : null; });
    return h;
  }

  function waterFill(weight, cap, total, minFill) {
    var ids = Object.keys(weight);
    function sumAt(al) { return ids.reduce(function (s, id) { return s + cap[id] * clamp(al * weight[id], minFill, 1); }, 0); }
    var lo = 0, hi = 1;
    while (sumAt(hi) < total && hi < 1e9) hi *= 2;
    for (var i = 0; i < 100; i++) { var mid = (lo + hi) / 2; if (sumAt(mid) < total) lo = mid; else hi = mid; }
    var f = {};
    ids.forEach(function (id) { f[id] = clamp(hi * weight[id], minFill, 1); });
    return f;
  }

  function integerize(fills, cap, total) {
    var ids = Object.keys(fills), exact = {}, out = {};
    ids.forEach(function (id) { exact[id] = fills[id] * cap[id]; out[id] = Math.min(cap[id], Math.floor(exact[id] + 1e-9)); });
    var sum = ids.reduce(function (s, id) { return s + out[id]; }, 0);
    var order = ids.slice().sort(function (x, y) { return (exact[y] - Math.floor(exact[y])) - (exact[x] - Math.floor(exact[x])) || STATS.indexOf(x) - STATS.indexOf(y); });
    var guard = 0;
    while (sum < total && guard++ < 1000) order.forEach(function (id) { if (sum < total && out[id] < cap[id]) { out[id]++; sum++; } });
    while (sum > total && guard++ < 2000) order.slice().reverse().forEach(function (id) { if (sum > total && out[id] > 1) { out[id]--; sum--; } });
    return out;
  }

  function isComplete(bank, answers) {
    return bank.questions.filter(function (q) { return q.status !== "pending"; }).every(function (q) {
      return Number.isInteger(answers[q.id]) && answers[q.id] >= 0 && answers[q.id] < q.choices.length;
    });
  }

  function compute(rawBank, answers) {
    if (!isComplete(rawBank, answers)) throw new Error("SURVEY_INCOMPLETE");
    var bank = resolve(rawBank, answers);
    var a = analyze(bank), keys = STATS.concat(AXES), got = {}, tags = {};
    keys.forEach(function (k) { got[k] = 0; });
    scenarioOf(bank).forEach(function (q) {
      var pq = a.perQ[q.id], idx = answers[q.id], w = pq.ws[idx];
      keys.forEach(function (k) { got[k] += w[k] - pq.info[k].mn; });
      var tag = q.choices[idx].tag;
      if (tag) tags[tag] = (tags[tag] || 0) + 1;
    });
    var habit = habitScores(bank, answers), scenario = {}, strength = {}, weight = {}, cap = {};
    STATS.forEach(function (id) {
      scenario[id] = clamp(0.5 * tendency(a, got, id), 0, 1);
      strength[id] = habit[id] == null ? scenario[id] : C.mixHabit * habit[id] + C.mixScenario * scenario[id];
      weight[id] = powDet(C.floorW + strength[id], C.gamma);
      cap[id] = SPECIAL.indexOf(id) >= 0 ? C.specialCap : C.generalCap;
    });
    var points = integerize(waterFill(weight, cap, C.totalPoints, C.minFill), cap, C.totalPoints);
    var axes = {};
    AXES.forEach(function (k) { axes[k] = clamp(0.5 * tendency(a, got, k), 0, 1); });
    return { points: points, habit: habit, scenario: scenario, strength: strength, axes: axes, tags: tags, observed: a.observed, route: bank.resolvedRoute || null };
  }

  return { compute: compute, analyze: analyze, resolve: resolve, choiceWeights: choiceWeights, isComplete: isComplete, CONSTANTS: C, GENERAL: GENERAL, SPECIAL: SPECIAL };
});
