// Today's resonance (display rule "resonance-day/2"; development note 2026-12-09, sections 6 to 8 and 12; user decision 2026-12-09:
// "linked to the real calendar, the player's real-world saju shows in the world").
// It shows what the Core already computes; it adds no score formula of its own:
//   net(t)  = T_plus(t) - T_minus(t)   the Core's luck conditions at the REAL instant t (five pillars 대운 세운 월운 일운 시운 of the real
//                                      calendar, scored against the personal favor vector and summed with the Core's own layer weights;
//                                      each layer once). Rule /1 read the same conditions on the 1 : 7 game clock (kept below as dayScoreV1).
//   a mission day runs 04:00 -> next 04:00 local time (missionday.js)
//   day net = the mean of net over SAMPLES instants evenly spread over the mission day (from the world's birth on)
//   score   = 50 + 50 * day net          (net is in [-1, 1], so the score is in [0, 100]; what range really occurs is measured
//                                         by tools/probe_resonance_score.js, not assumed)
// DEMO RULES of the display (main session's decisions, not Core law): SAMPLES = 24; the bands low < 45 <= normal <= 55 < high;
// posture = clamp((score - 50) / 12.5, -1, 1) for the tree's pose and aura. They change nothing in the Core, the ledger or growth.
// The mission day (04:00) and the saju day (the day pillar changes at local mean-solar midnight of the birth place) are not the same
// span: a mission day holds about 20 hours of one day pillar and 4 of the next, and all twelve hour pillars. The mean covers them.
// Two "needed element" readings, both by saju analysis and never a count of characters:
//   favor(y)        the origin's own: the Core's personal favor vector y (interpret: balance by the day master's strength, climate,
//                   bridge, pattern, pathology). main = the element with the largest positive y, second = the next positive one.
//                   Fixed by the origin chart (the unchanged root value).
//   neededToday()   candidate "needed-now/c1": the same judgement made again with the real instant's luck pillars beside the origin
//                   chart (engine interface neededNow), averaged over the mission day's SAMPLES instants; main / second by the same rule,
//                   strength = y of the main element. See the engine interface for what is and is not judged again.
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DT_RESONANCE_DAY = api;
})(this, function () {
  "use strict";
  var VERSION = "resonance-day/2", VERSION_1 = "resonance-day/1", NEED_VERSION = "needed-now/c1", SAMPLES = 24, HOUR = 3600000, DAY_MS = 24 * HOUR, LOW = 45, HIGH = 55, GAIN = 12.5;
  var ELEMENTS = ["wood", "fire", "earth", "metal", "water"];

  function dayRange(key, offsetMin) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    if (!m || !Number.isSafeInteger(offsetMin)) throw new Error("RESONANCE_BAD_DAY");
    var start = Date.UTC(+m[1], +m[2] - 1, +m[3], 4, 0, 0, 0) - offsetMin * 60000;
    return { startUtcMs: start, endUtcMs: start + DAY_MS };
  }
  function levelOf(score) { return score < LOW ? "low" : score > HIGH ? "high" : "normal"; }
  function postureOf(score) { var p = (score - 50) / GAIN; return p < -1 ? -1 : p > 1 ? 1 : p; }
  // the SAMPLES real instants of a mission day (nothing before the world's birth); null for a day that ends before it
  function instants(key, offsetMin, worldBirthUtcMs) {
    var r = dayRange(key, offsetMin), a = Math.max(r.startUtcMs, worldBirthUtcMs), b = r.endUtcMs, t = [];
    if (!(b > a)) return null;
    for (var i = 0; i < SAMPLES; i++) t.push(a + Math.floor((b - a) * (i + 0.5) / SAMPLES));
    return { a: a, b: b, t: t };
  }
  function score(readAt, key, offsetMin, worldBirthUtcMs, version, clock) {
    var I = instants(key, offsetMin, worldBirthUtcMs);
    if (!I) return null;
    var sum = 0, plus = 0, minus = 0, lo = Infinity, hi = -Infinity, hourly = [], first = null, last = null;
    for (var i = 0; i < SAMPLES; i++) {
      var L = readAt(I.t[i]), net = L.T_plus - L.T_minus, sc = 50 + 50 * net;
      sum += net; plus += L.T_plus; minus += L.T_minus; lo = Math.min(lo, sc); hi = Math.max(hi, sc); hourly.push(Math.round(sc * 10) / 10);
      if (i === 0) first = L.pillars.slice(); last = L.pillars.slice();
    }
    var net0 = sum / SAMPLES, s = 50 + 50 * net0, basis = { boundary: "04:00 local", offsetMin: offsetMin, startUtcMs: I.a, endUtcMs: I.b, samples: SAMPLES };
    if (clock === "real") basis.clock = "real calendar"; else basis.ratio = "real 1 : game 7";
    return { version: version, day: key, basis: basis,
             net: net0, score: s, shown: Math.round(s), plus: plus / SAMPLES, minus: minus / SAMPLES, low: lo, high: hi, hourly: hourly,
             level: levelOf(s), posture: postureOf(s), pillars: { first: first, last: last } };
  }
  // rule /2: luckAtReal(realUtcMs) -> {T_plus, T_minus, pillars} (engine interface realLuck). worldBirthUtcMs: nothing is read before it.
  function dayScore(luckAtReal, key, offsetMin, worldBirthUtcMs) { return score(luckAtReal, key, offsetMin, worldBirthUtcMs, VERSION, "real"); }
  // rule /1 (the earlier reading on the 1 : 7 game clock), kept so that what a past day showed can be derived again and compared
  function dayScoreV1(luckAt, gameTimeOf, key, offsetMin, worldBirthUtcMs) {
    return score(function (ms) { return luckAt(gameTimeOf(ms)); }, key, offsetMin, worldBirthUtcMs, VERSION_1, "game");
  }

  function pick(y) {
    var idx = [0, 1, 2, 3, 4].filter(function (i) { return y[i] > 1e-9; }).sort(function (p, q) { return y[q] - y[p] || p - q; });
    return { main: idx.length ? idx[0] : null, second: idx.length > 1 ? idx[1] : null, y: Array.prototype.slice.call(y),
             mainKey: idx.length ? ELEMENTS[idx[0]] : null, secondKey: idx.length > 1 ? ELEMENTS[idx[1]] : null };
  }
  // y: the Core's favor vector (목 화 토 금 수). main / second = indices or null.
  function favor(y) {
    if (!Array.isArray(y) && !(y && y.length === 5)) throw new Error("RESONANCE_BAD_FAVOR");
    var f = pick(y); f.version = VERSION; return f;
  }
  // neededAt(realUtcMs) -> {rule, y[5], natalY[5]} (engine interface neededNow). The day's value = the mean of y over the mission day's instants.
  function neededToday(neededAt, key, offsetMin, worldBirthUtcMs) {
    var I = instants(key, offsetMin, worldBirthUtcMs);
    if (!I) return null;
    var y = [0, 0, 0, 0, 0], natal = null, rule = null;
    for (var i = 0; i < SAMPLES; i++) {
      var n = neededAt(I.t[i]);
      if (!n || !n.y || n.y.length !== 5) throw new Error("RESONANCE_BAD_NEED");
      for (var e = 0; e < 5; e++) y[e] += n.y[e] / SAMPLES;
      natal = n.natalY; rule = n.rule;
    }
    if (rule !== NEED_VERSION) throw new Error("RESONANCE_NEED_RULE");
    var f = pick(y), o = natal ? pick(natal) : null;
    f.version = NEED_VERSION; f.day = key; f.samples = SAMPLES;
    f.strength = f.main === null ? 0 : y[f.main];                                    // how strongly the main element is called for today (0 .. 1)
    f.sameAsOrigin = o ? o.main === f.main && o.second === f.second : null;
    return f;
  }

  return { VERSION: VERSION, VERSION_1: VERSION_1, NEED_VERSION: NEED_VERSION, SAMPLES: SAMPLES, LOW: LOW, HIGH: HIGH, GAIN: GAIN, ELEMENTS: ELEMENTS,
           dayRange: dayRange, dayScore: dayScore, dayScoreV1: dayScoreV1, favor: favor, neededToday: neededToday, levelOf: levelOf, postureOf: postureOf };
});
