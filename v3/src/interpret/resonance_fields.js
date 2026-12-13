// Field resonance (candidate display rule "resonance-fields/c1"; user request 2026-12-10).
// INTERPRETATION LAYER (src/interpret): it sits outside the Core and outside the growth side. Decision 135 stays as it is: the growth rules, the ledger
// and the adapter (src/rules, src/ledger, src/adapter) never read ten gods; this file is display only and nothing in those folders may load it.
// User decisions it follows: the saju chart only defines the person's own resonance system; the reading of a day or an instant is the Genesis Core's
// resonance; ten gods (십성) are the language that names the result; no new Core, existing Core values are expressed; strength and direction are
// shown apart (a strong resonance is not automatically a good one); nothing here can lower a reward or block an action.
// It adds no score formula. It only groups two facts the engine interface reads from the Core (src/engine/genesis_interface.js):
//
//  A. luckSplit(realUtcMs)      the Core's luck net T_plus - T_minus split by the ten stems it is made of: N[10] with sum N = T_plus - T_minus (exact).
//     Grouped here by the ten-god family of each stem against the day master:  family j = (element(stem) - element(day master)) mod 5
//       0 비겁 (same element)   1 식상 (the day master produces it)   2 재성 (the day master controls it)   3 관성 (it controls the day master)   4 인성 (it produces the day master)
//     and by the ten gods themselves (same / other polarity than the day master). The five family nets add up to the day's net, so
//       resonance-day score - 50 = 50 * (sum of the five family nets)       ("which family today's net comes from").
//     Step function of time: it changes when a luck pillar changes (the hour pillar every two hours).
//
//  B. elementReading(realUtcMs) the Core's instant reading at the five element bodies of the personal resonance (the hierarchy nodes "element/e"):
//     R (continuous), Q_plus, Q_minus. The body of family j is the element (element(day master) + j) mod 5. An element the origin chart does not
//     hold has no body: that family's reading is null (what a field without a body shows is NOT decided - see OPEN below).
//       strength  = R                                         0 .. 1, continuous in time
//       direction = (Q_plus - Q_minus) / (Q_plus + Q_minus)   coefficient-free ratio of the Core's two channels; |direction| <= 0.6 because the Core
//                                                             keeps a floor of 0.25 in each channel (Q = R * (0.25 + 0.75 * drive)). It moves in steps
//                                                             with the luck pillars; R moves continuously.
//     This is how the Core itself joins the continuous resonance and the luck conditions: Q = R * (0.25 + 0.75 * drive). Nothing is joined here.
//
// Measured, not assumed (tools/probe_resonance_fields.js -> docs/resonance/probe_fields_c1.json):
//   - a family's day net keeps one sign for one person on about 99 % of days (the favor vector y is fixed by the origin chart): in view A a family is
//     this person's favourable or unfavourable one, and what changes from day to day is how much of it arrives.
//   - the world's root function has its first zero at u = 14.13 days: on world days 0 .. 10 every body's R is below 0.001 (1e-53 on day 0), the first
//     reading above 0.1 comes on world day 12; in the first weeks there are still near-silent days between the zeros.
//   - after that (world days 60 .. 89): body R median 0.14, upper quarter above 0.27, largest 0.99; |direction| median 0.09, range about -0.25 .. +0.30;
//     inside one day R changes by a factor of about 4 (smallest / largest median 0.24), smoothly: the day's peak lies inside the day on about half
//     of the days, on the others R is still rising or already falling. One reading of the five bodies costs about 5 ms (Node, this PC).
//   - 31 of 120 made-up charts lack one or two elements, so one or two families have no body.
//   - R of "total" never exceeds exp(-1/2) = 0.607 (its centre is one orbit radius from the world's); the element bodies reach about 0.98.
//
// DEMO RULES of the display (this session's proposals, not Core law, not decided by the user): SAMPLES = 24 instants per mission day (as resonance-day);
// the five states of state(): |direction| < CALM -> "calm"; otherwise strong when strength >= STRONG. CALM and STRONG sit near the measured medians (they give calm 42 %, harmony 37 %, tension / clash 21 % of readings).
// DECIDED by the user on 2026-12-10 (application guideline): the main target of each field (FIELDS below); a missing body is looked for in the luck
// pillars and shown as "—" when nothing can be read (no 0, no 50, no random filler); current resonance is given from the world's first day; no data is
// made up for a span without records. OPEN: how main and auxiliary are weighed (the auxiliary targets are a design proposal); which Core value the three
// whole-system fields show (proposal in FIELDS); the number shown on a tile; the wording.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var api = factory(NODE ? require("../rules/resonance_day.js") : root.DT_RESONANCE_DAY);
  if (NODE) module.exports = api; else root.DT_RESONANCE_FIELDS = api;
})(this, function (DAYRULE) {
  "use strict";
  var VERSION = "resonance-fields/c1", SAMPLES = 24, CALM = 0.08, STRONG = 0.15;
  var STEMS = "甲乙丙丁戊己庚辛壬癸", FAMILIES = ["비겁", "식상", "재성", "관성", "인성"];
  var GODS = [["비견", "겁재"], ["식신", "상관"], ["편재", "정재"], ["편관", "정관"], ["편인", "정인"]];
  // FIELD TABLE "resonance-field-table/1" (user's application guideline 2026-12-10).
  // Main target per field: decided by the user. Auxiliary target: the user's DESIGN PROPOSAL, not a verified weight and not a formula for predicting real
  // fortune (user, same day) - so main and auxiliary are read and reported side by side and are never mixed into one number here.
  // Ten gods classify the kind of resonance; whether a ten god exists in the chart never decides good or bad.
  // The three whole-system fields are not given to any ten god (user: "활력운과 성장운을 억지로 특정 십성에 배정하지 않음") and must stay apart from each other
  // (user: "활력운과 성장운을 분리하는 것이 중요"). They read the Core's own reading of the whole personal system (node "total": the nucleus with every body):
  //   vital  (개인 중심핵과 전체 공명계의 활성도)              activity = R of the nucleus (the day master's node) and R of "total", side by side: how strongly
  //                                                         each resonates at that instant. Holds no luck condition at all.
  //   grow   (개인에게 필요한 기운과 전체 발현 공명의 조화)    fit      = the Core's positive drive of "total", 0 .. 1: the luck's favourable part T_plus plus the
  //                                                         luck's elements weighted by how much the person needs each ((1 + y) / 2) and by the system's own
  //                                                         element mix. Holds no phase, root or distance: it cannot move with the activity.
  //                                                         (The Core's growth bonus of an action uses Q_plus = R * (0.25 + 0.75 * fit): given beside it as
  //                                                         manifest, null where "total" cannot be sampled.)
  //   total  (전체 공명계의 조화 정도)                         harmony  = (Q_plus - Q_minus) / (Q_plus + Q_minus) of "total" = 0.75 (d+ - d-) / (0.5 + 0.75 (d+ + d-));
  //                                                         luckNet = T_plus - T_minus is given beside it
  // These three assignments are this session's PROPOSAL from what the Core can hand out; how independent they really are is measured (probe), not assumed.
  var TABLE_VERSION = "resonance-field-table/1";
  var FIELDS = { love:   { main: { male: "재성", female: "관성" }, aux: { family: "식상" } },
                 money:  { main: { family: "재성" }, aux: { family: "식상" } },
                 work:   { main: { family: "관성" }, aux: { family: "인성" } },
                 people: { main: { family: "비겁" }, aux: { family: "식상" } },
                 create: { main: { family: "식상" }, aux: { god: "편인" } },
                 study:  { main: { family: "인성" }, aux: { god: "식신" } },
                 vital:  { whole: "activity" }, grow: { whole: "fit" }, total: { whole: "luck-net" } };

  function dmIndex(dayMaster) { var d = STEMS.indexOf(dayMaster); if (d < 0 || dayMaster.length !== 1) throw new Error("FIELDS_BAD_DAY_MASTER"); return d; }
  function familyOfStem(s, d) { return (((s >> 1) - (d >> 1)) % 5 + 5) % 5; }
  function elementOfFamily(j, dayMaster) { return ((dmIndex(dayMaster) >> 1) + j) % 5; }
  function instants(key, offsetMin, worldBirthUtcMs, n) {
    var r = DAYRULE.dayRange(key, offsetMin), a = Math.max(r.startUtcMs, worldBirthUtcMs), b = r.endUtcMs, t = [];
    if (!(b > a)) return null;
    for (var i = 0; i < n; i++) t.push(a + Math.floor((b - a) * (i + 0.5) / n));
    return t;
  }
  // one luckSplit -> the five families and the ten gods (nets add up to T_plus - T_minus)
  function families(split) {
    if (!split || split.rule !== VERSION || !split.N || split.N.length !== 10) throw new Error("FIELDS_BAD_SPLIT");
    var d = dmIndex(split.dayMaster), fam = [], s, j;
    for (j = 0; j < 5; j++) fam.push({ family: FAMILIES[j], element: ((d >> 1) + j) % 5, net: 0, plus: 0, minus: 0, gods: [] });
    for (s = 0; s < 10; s++) {
      j = familyOfStem(s, d);
      fam[j].net += split.N[s]; fam[j].plus += split.P[s]; fam[j].minus += split.M[s];
      fam[j].gods.push({ god: GODS[j][(s % 2) === (d % 2) ? 0 : 1], stem: STEMS[s], net: split.N[s], plus: split.P[s], minus: split.M[s] });
    }
    return fam;
  }
  // view A over a mission day: the mean of the family nets over the day's instants (the same instants as resonance-day, so the five nets add up to
  // that rule's day net). luckSplitAt(realUtcMs) = the engine interface's luckSplit.
  function dayFamilies(luckSplitAt, key, offsetMin, worldBirthUtcMs) {
    var T = instants(key, offsetMin, worldBirthUtcMs, SAMPLES);
    if (!T) return null;
    var acc = null, net = 0, dayMaster = null;
    for (var i = 0; i < SAMPLES; i++) {
      var sp = luckSplitAt(T[i]), f = families(sp);
      net += (sp.T_plus - sp.T_minus) / SAMPLES; dayMaster = sp.dayMaster;
      if (!acc) acc = f.map(function (x) { return { family: x.family, element: x.element, net: 0, plus: 0, minus: 0, gods: x.gods.map(function (g) { return { god: g.god, stem: g.stem, net: 0 }; }) }; });
      f.forEach(function (x, j) {
        acc[j].net += x.net / SAMPLES; acc[j].plus += x.plus / SAMPLES; acc[j].minus += x.minus / SAMPLES;
        x.gods.forEach(function (g, q) { acc[j].gods[q].net += g.net / SAMPLES; });
      });
    }
    return { version: VERSION, day: key, samples: SAMPLES, dayMaster: dayMaster, net: net, families: acc };
  }
  function direction(r) { var s = r.Q_plus + r.Q_minus; return s > 0 ? (r.Q_plus - r.Q_minus) / s : 0; }
  // view B over a mission day: n instants; per family (or null without a body) strength R[], direction[], and the instant of the largest R.
  // elementReadingAt(realUtcMs) = the engine interface's elementReading. Computed only for the instants asked for (nothing in between).
  function flow(elementReadingAt, key, offsetMin, worldBirthUtcMs, n) {
    n = n || SAMPLES;
    if (!Number.isSafeInteger(n) || n < 1 || n > 288) throw new Error("FIELDS_BAD_COUNT");
    var T = instants(key, offsetMin, worldBirthUtcMs, n);
    if (!T) return null;
    var fam = null, total = { strength: [], direction: [] }, dayMaster = null;
    for (var i = 0; i < n; i++) {
      var r = elementReadingAt(T[i]);
      if (!r || r.rule !== VERSION || !r.elements || r.elements.length !== 5) throw new Error("FIELDS_BAD_READING");
      dayMaster = r.dayMaster;
      if (!fam) fam = [0, 1, 2, 3, 4].map(function (j) { var e = elementOfFamily(j, dayMaster); return r.elements[e] ? { family: FAMILIES[j], element: e, strength: [], direction: [], peak: null } : null; });
      total.strength.push(r.total ? r.total.R : null); total.direction.push(r.total ? direction(r.total) : null);      // null: growth not settled at that instant
      fam.forEach(function (f) {
        if (!f) return;
        var b = r.elements[f.element]; f.strength.push(b.R); f.direction.push(direction(b));
        if (!f.peak || b.R > f.peak.strength) f.peak = { index: i, utcMs: T[i], strength: b.R, direction: direction(b) };
      });
    }
    return { version: VERSION, day: key, samples: n, utcMs: T, dayMaster: dayMaster, total: total, families: fam };
  }
  // the five states of the user's table (2026-12-10): strong + positive, weak + positive, weak + negative, strong + negative, neutral
  function state(strength, dir) {
    if (!(strength >= 0) || !(Math.abs(dir) <= 1)) throw new Error("FIELDS_BAD_STATE");
    if (Math.abs(dir) < CALM) return "calm";
    return dir > 0 ? (strength >= STRONG ? "strong-harmony" : "calm-harmony") : (strength >= STRONG ? "strong-clash" : "light-tension");
  }
  // The nine fields at one instant. split = luckSplit(t), reading = elementReading(t) of the same instant; sex "male" | "female" (the love field needs it:
  // without it love.main is null with reason SEX_REQUIRED - no default is invented).
  // A ten-god target is read two ways, kept apart:
  //   body  the Core's reading of that family's element body {strength R, direction}; null when the origin chart holds no such element. One single ten god
  //         (편인, 식신) has no body of its own in the Core (bodies are per element, both polarities together): body is null for a god target.
  //   luck  what the five luck pillars (대운 세운 월운 일운 시운) carry of it at that instant {plus, minus, net} from the exact split; null when they carry
  //         nothing of it (plus + minus = 0).
  // shown = "body" when there is a body, else "luck" when the luck carries it, else null = not manifested (the screen shows "—"). No 0, no 50, no filler.
  // Direction comes from the Core's drives (it needs no division by R, so it is there even where R is next to nothing).
  // vital.system and grow.manifest are null where the Core cannot sample "total" (later than 7 days after the last growth record).
  function driveDirection(d) { return .75 * (d.plus - d.minus) / (.5 + .75 * (d.plus + d.minus)); }
  function fieldsAt(split, reading, sex) {
    var fam = families(split), byName = {}, byGod = {};
    if (!reading || reading.rule !== VERSION || reading.dayMaster !== split.dayMaster) throw new Error("FIELDS_BAD_READING");
    fam.forEach(function (f) { byName[f.family] = f; f.gods.forEach(function (g) { byGod[g.god] = g; }); });
    if (!reading.drive || !reading.nucleus || !reading.members) throw new Error("FIELDS_BAD_READING");
    function luckOf(x) { return x.plus + x.minus > 0 ? { plus: x.plus, minus: x.minus, net: x.net } : null; }
    function target(t) {
      if (!t) return null;
      var out;
      if (t.god) { var g = byGod[t.god]; out = { kind: "god", name: t.god, stem: g.stem, body: null, luck: luckOf(g) }; }
      else { var f = byName[t.family], b = reading.elements[f.element]; out = { kind: "family", name: t.family, element: f.element, body: b ? { strength: b.R, direction: driveDirection(reading.drive.elements[f.element]) } : null, luck: luckOf(f) }; }
      out.shown = out.body ? "body" : out.luck ? "luck" : null;
      return out;
    }
    var T = reading.total, fields = {};
    Object.keys(FIELDS).forEach(function (k) {
      var F0 = FIELDS[k];
      if (F0.whole === "activity") {
        // vital/c1 (user 2026-12-11: "하나로 합치는 식이 없으면 만들어"): the share of the personal system's mass that resonates at this instant,
        //   V = sum over the eight members (four stems, four branches; the nucleus = the day master is one of them) of  gain_j * R_j,   sum gain_j = 1.
        // The weights are the Core's own mass shares (the saju's season-weighted strengths), so no coefficient is added: a member in season counts for
        // more, and the nucleus counts by its own mass. 0 <= V <= 1; V = R when every member resonates alike. It holds no luck condition and no growth
        // amplitude, so it can be read at any instant from the world's birth on. nucleus = R of the day master alone, nucleusPart = its part of V.
        var V = 0, G = 0, part = 0; reading.members.forEach(function (m) { V += m.gain * m.R; G += m.gain; if (m.path === "stem/2") part = m.gain * m.R; });
        if (Math.abs(G - 1) > 1e-9) throw new Error("FIELDS_MEMBER_SHARES");
        fields[k] = { whole: "activity", rule: "vital/c1", value: V, nucleus: reading.nucleus.R, nucleusPart: part, system: T ? T.R : null }; return;
      }
      if (F0.whole === "fit") { fields[k] = { whole: "fit", value: reading.drive.total.plus, manifest: T ? T.Q_plus : null }; return; }
      // 종합 (user 2026-12-11: "그렇게 해"): the day resonance score's own quantity at this instant - the Core's luck net T_plus - T_minus, score = 50 + 50 * net
      // (rules/resonance_day gives the mission day's value of the same thing). bodyDirection = the direction of the whole from the drives, kept beside it.
      if (F0.whole === "luck-net") { var net = split.T_plus - split.T_minus; fields[k] = { whole: "luck-net", value: net, score: 50 + 50 * net, bodyDirection: driveDirection(reading.drive.total) }; return; }
      var m = F0.main, main = m.family ? target(m) : (sex === "male" || sex === "female") ? target({ family: m[sex] }) : null;
      fields[k] = { main: main, aux: target(F0.aux) }; if (!main) fields[k].reason = "SEX_REQUIRED";
    });
    return { version: TABLE_VERSION, dayMaster: split.dayMaster, fields: fields };
  }
  return { VERSION: VERSION, TABLE_VERSION: TABLE_VERSION, SAMPLES: SAMPLES, CALM: CALM, STRONG: STRONG, FAMILIES: FAMILIES, GODS: GODS, FIELDS: FIELDS,
           families: families, dayFamilies: dayFamilies, flow: flow, fieldsAt: fieldsAt, driveDirection: driveDirection, direction: direction, state: state, elementOfFamily: elementOfFamily };
});
