// Adaptive survey of 40 questions (decision 134). The method of brave-maker js/adaptive.js (anchors, then one question
// at a time chosen by a score) on survey bank v1, with the personal origin's tendencies (ten gods) steering the start.
//   anchors (13, same for everyone, fixed order): R01 (kind of exercise) + 12 habit questions, one per stat:
//     B01 exercise days (EX, routed by R01), B04 STR, B03 END, B07 INT, B09 CRE, B17 EMP, B21 FOC, B05 WIL, B20 REC,
//     B12 CHA, B18 DIV, B15 SEF   (brave-maker's anchors where the stat still exists; B04, B03, B21 for the stats that
//     are new since decision 124)
//   adaptive (27, scenario questions only): after every answer, each scenario question not yet asked gets
//     score = 0.15 coverage + 0.10 info + 0.10 context + 0.65 fit - 0.30 dup        (brave-maker's weights, unchanged)
//     coverage: sum_s o_s / (1 + times s was observed so far)      o = how much the question observes each stat (sum 1)
//     info:     how different the choices' weight patterns are
//     context:  1 - how much the question repeats stats already observed
//     fit:      sum_s o_s x boost_s,  boost = (1 - a) x boost(origin) + a x boost(answers so far)
//               boost(x) gives the top four stats of x the values 1, 0.7, 0.45, 0.2 (brave-maker's BOOST)
//               origin = the stat prior from the ten gods (data/survey/tengod_stat_map_v1.json)
//               a = adaptive questions answered / 27: the first pick follows the origin alone, the answers take over
//               step by step. Without an origin (삼주육자, 미입력) a = 1 (answers only, as in brave-maker).
//     dup:      1 if an asked scenario question observes the same stats almost the same way (cosine > 0.98)
//     each term is rescaled to 0..1 among the candidates; ties go to the smaller id. No random term (brave-maker's
//     seed-based "vary" is dropped).
//   safeguard: every stat is observed by at least 3 adaptive questions (o_s > 0.05); when the open places are no more
//     than what is still missing, only questions that observe a missing stat are candidates.
//   result: the old scoring (scoring.js) run on a bank of exactly the 40 asked questions. The origin never enters the
//     score: it changes which questions are asked, not how an answer counts (decision 133: origin and survey apart).
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var SC = NODE ? require("./scoring.js") : root.DT_SURVEY_SCORING;
  var api = factory(SC);
  if (NODE) module.exports = api; else root.DT_SURVEY_ADAPTIVE = api;
})(this, function (SC) {
  "use strict";
  var STATS = SC.GENERAL.concat(SC.SPECIAL);
  var TOTAL = 40;
  var ANCHORS = ["R01", "B01", "B04", "B03", "B07", "B09", "B17", "B21", "B05", "B20", "B12", "B18", "B15"];
  var ADAPTIVE = TOTAL - ANCHORS.length;
  var WT = { coverage: 0.15, info: 0.10, context: 0.10, fit: 0.65, dup: 0.30 };
  var BOOST = [1, 0.7, 0.45, 0.2];
  var OBS_MIN = 0.05, MIN_SCEN = 3;

  function index(bank) { var m = {}; bank.questions.forEach(function (q) { m[q.id] = q; }); return m; }
  function subBank(raw, ids) {
    var m = index(raw);
    return { version: raw.version + "/adaptive" + TOTAL, source: raw.source, choiceBudget: raw.choiceBudget, mix: raw.mix, routes: raw.routes,
             questions: ids.map(function (id) { if (!m[id]) throw new Error("SURVEY_UNKNOWN_QUESTION " + id); return m[id]; }) };
  }

  // how much a question observes each stat (sum 1); on the bank resolved by R01
  function obs(bank, q) {
    var o = {}, sum = 0;
    if (q.stage === "baseline") { q.categories.forEach(function (k) { o[k] = 1 / q.categories.length; }); return o; }
    if (q.stage !== "scenario") return o;
    var ws = q.choices.map(function (c) { return SC.choiceWeights(c, bank.choiceBudget); });
    STATS.forEach(function (s) {
      var v = ws.map(function (w) { return w[s]; }), d = Math.max.apply(null, v) - Math.min.apply(null, v);
      if (d > 1e-9) { o[s] = d; sum += d; }
    });
    Object.keys(o).forEach(function (s) { o[s] /= sum; });
    return o;
  }
  function info(bank, q) {
    var ws = q.choices.map(function (c) { return SC.choiceWeights(c, bank.choiceBudget); }), B = bank.choiceBudget, tot = 0, n = 0;
    for (var i = 0; i < ws.length; i++) for (var j = i + 1; j < ws.length; j++) {
      var d = 0; STATS.forEach(function (s) { d += Math.abs(ws[i][s] - ws[j][s]) / B; });
      tot += d / 2; n++;
    }
    return n ? Math.min(1, tot / n) : 0;
  }
  function cos(a, b) {
    var d = 0, na = 0, nb = 0;
    STATS.forEach(function (s) { var x = a[s] || 0, y = b[s] || 0; d += x * y; na += x * x; nb += y * y; });
    return na && nb ? d / Math.sqrt(na * nb) : 0;
  }
  function rankBoost(vec) {
    var order = STATS.slice().sort(function (a, b) { return (vec[b] - vec[a]) || STATS.indexOf(a) - STATS.indexOf(b); });
    var out = {}; order.forEach(function (s, i) { out[s] = BOOST[i] || 0; });
    return out;
  }

  // stat prior from the ten-god shares and the map (decision 135); null without an origin. Each god's entries share its
  // weight equally; an entry without a latest stat (stat null) carries nothing.
  function statPrior(gods, map) {
    if (!gods) return null;
    var p = {}; STATS.forEach(function (s) { p[s] = 0; });
    var names = Object.keys(map.gods);
    if (names.length !== 10) throw new Error("SURVEY_TENGOD_MAP_SIZE");
    names.forEach(function (g) {
      var entries = map.gods[g];
      if (!(g in gods)) throw new Error("SURVEY_TENGOD_MISSING " + g);
      entries.forEach(function (en) {
        if (en.stat === null) return;
        if (!(en.stat in p)) throw new Error("SURVEY_TENGOD_BAD_STAT " + en.stat);
        p[en.stat] += gods[g] / entries.length;
      });
    });
    return p;
  }

  function estimate(raw, order, answers) {
    var done = order.filter(function (id) { return Number.isInteger(answers[id]); });
    var r = SC.compute(subBank(raw, done), answers);
    return r.strength;
  }

  // the next question {id, why, score?}; null when all 40 are chosen
  function next(raw, order, answers, prior) {
    if (order.length >= TOTAL) return null;
    for (var a = 0; a < ANCHORS.length; a++) if (order.indexOf(ANCHORS[a]) < 0) return { id: ANCHORS[a], why: "anchor" };
    var bank = SC.resolve(raw, answers), m = index(bank);
    var asked = order.map(function (id) { return m[id]; });
    var seen = {}, scen = {}, share = {};
    STATS.forEach(function (s) { seen[s] = 0; scen[s] = 0; share[s] = 0; });
    var askedScen = asked.filter(function (q) { return q.stage === "scenario"; });
    asked.forEach(function (q) {
      var o = obs(bank, q);
      Object.keys(o).forEach(function (s) {
        if (!(s in seen)) return;
        if (o[s] > OBS_MIN) { seen[s]++; if (q.stage === "scenario") scen[s]++; }
        share[s] += o[s];
      });
    });
    var al = prior ? askedScen.length / ADAPTIVE : 1;
    var bo = prior ? rankBoost(prior) : null, ba = rankBoost(estimate(raw, order, answers)), boost = {};
    STATS.forEach(function (s) { boost[s] = (bo ? (1 - al) * bo[s] : 0) + al * ba[s]; });
    var cands = bank.questions.filter(function (q) { return q.stage === "scenario" && order.indexOf(q.id) < 0; });
    var lacking = STATS.filter(function (s) { return scen[s] < MIN_SCEN; });
    var need = lacking.reduce(function (t, s) { return t + MIN_SCEN - scen[s]; }, 0);
    if (lacking.length && need >= TOTAL - order.length) {
      var only = cands.filter(function (q) { var o = obs(bank, q); return lacking.some(function (s) { return (o[s] || 0) > OBS_MIN; }); });
      if (only.length) cands = only;
    }
    var raws = cands.map(function (q) {
      var o = obs(bank, q), coverage = 0, fit = 0, crowd = 0;
      Object.keys(o).forEach(function (s) { coverage += o[s] / (1 + seen[s]); fit += o[s] * boost[s]; crowd += o[s] * share[s] / asked.length; });
      var dup = askedScen.some(function (x) { return cos(obs(bank, x), o) > 0.98; }) ? 1 : 0;
      return { q: q, coverage: coverage, info: info(bank, q), context: 1 - crowd, fit: fit, dup: dup };
    });
    ["coverage", "info", "context", "fit"].forEach(function (k) {
      var vs = raws.map(function (r) { return r[k]; }), mx = Math.max.apply(null, vs), mn = Math.min.apply(null, vs);
      raws.forEach(function (r) { r[k + "N"] = mx - mn > 1e-9 ? (r[k] - mn) / (mx - mn) : 0; });
    });
    raws.forEach(function (r) { r.score = WT.coverage * r.coverageN + WT.info * r.infoN + WT.context * r.contextN + WT.fit * r.fitN - WT.dup * r.dup; });
    raws.sort(function (x, y) { return (y.score - x.score) || (x.q.id < y.q.id ? -1 : x.q.id > y.q.id ? 1 : 0); });
    return { id: raws[0].q.id, why: "adaptive", score: raws[0].score };
  }

  // append the next question when the order is empty or its last question is answered (answers to earlier questions
  // may change; questions already in the order stay, only later picks use the changed answers)
  function extend(raw, order, answers, prior) {
    if (order.length >= TOTAL) return order;
    if (order.length && !Number.isInteger(answers[order[order.length - 1]])) return order;
    var n = next(raw, order, answers, prior);
    if (n) order.push(n.id);
    return order;
  }
  function isComplete(order, answers) {
    return order.length === TOTAL && new Set(order).size === TOTAL && order.every(function (id) { return Number.isInteger(answers[id]); });
  }
  function compute(raw, order, answers) {
    if (!isComplete(order, answers)) throw new Error("SURVEY_INCOMPLETE");
    var r = SC.compute(subBank(raw, order), answers);
    r.mode = "adaptive" + TOTAL; r.asked = order.slice();
    return r;
  }
  // whole run for tests and measurement: answerFor(question on the resolved bank once R01 is known) -> choice index
  function run(raw, answerFor, prior) {
    var order = [], answers = {};
    while (order.length < TOTAL) {
      var n = next(raw, order, answers, prior);
      order.push(n.id);
      var bank = order.length > 1 ? SC.resolve(raw, answers) : raw;
      answers[n.id] = answerFor(index(bank)[n.id], order.length - 1);
    }
    return { order: order, answers: answers, result: compute(raw, order, answers) };
  }

  return { TOTAL: TOTAL, ANCHORS: ANCHORS, ADAPTIVE: ADAPTIVE, WT: WT, BOOST: BOOST, MIN_SCEN: MIN_SCEN, OBS_MIN: OBS_MIN,
           next: next, extend: extend, isComplete: isComplete, compute: compute, run: run, statPrior: statPrior, obs: obs, subBank: subBank };
});
