// Engine Interface (decision 132): the only door from the game layer to the Genesis Core.
// Only this file may load the Core (vendor/genesis_core070, the JS port of Master Core 0.7.0, used here as the interim
// game runtime until a Distribution Core exists). The game layer never sees Core objects: a session keeps them in a
// closure and returns plain data. A Distribution Core must offer exactly this contract (see docs/ENGINE_INTERFACE_KO.md).
//
// Contract (all times are integer microseconds; real times are UTC):
//   info                         {coreVersion, lawId, buildId, generalStats: 8, realToGame: [7, 1], delayGameDays: 7}
//   createSession(spec)          spec = {birth (natal input), worldBirthUtcMs (integer), firstGeneral (8 numbers >= 1),
//                                        luckAnchor: "current"}
//   session.gameTimeOf(realUtcMs)            -> game time (integer us) on the 1 : 7 clock
//   session.appendGeneral(gameUs, row)       row = 8 binary64 values >= 1, times only forward (errors from the Core)
//   session.settledUntil()                   -> game us up to which every reading is fixed by the rows given so far
//   session.manifestations(begin, end)       -> [composition changes, manifestations] of (begin, end] (plain copies)
//   session.reading(gameUs)                  -> the instant reading (plain copy)
//   session.growthState()                    -> serialisable state of the rows (for saving checks and digests)
//   session.amplitude(gameUs)                -> the Core's growth amplitude k at gameUs (settled span only)
//   originElements(birth)        -> {assets: [목 화 토 금 수], order} the Core's element shares of the personal origin
//   originTendency(birth)        -> {gods: {비견..정인: share}} the ten-god distribution of the personal origin
//                                   (decisions 134, 135). Weighted by the Core's own personal-wave amplitude: every
//                                   atom of the origin (Hierarchy: visible stems and hidden stems) counts
//                                   mass x exp(kappa y[element]), mass = hidden-stem ratio x month factor, y = the
//                                   Core's vector from the whole chart (day-master strength, climate, pattern, bridge,
//                                   excess) - per character this sums to the Core's amplitude amp. The day master
//                                   itself is not counted; shares sum to 1. 사주팔자 input only (the 0.7.0 Core needs
//                                   the birth time). Used only to choose survey questions.
//   originChart(birth)           -> {pillars, dayMaster, source, program, coreAgrees, pillarsKo, hidden, luck}
//   originAtoms(birth)           -> {atoms, y} the personal resonance the Core builds from the chart
// Errors keep the Core's codes (e.g. GROWTH_NOT_RECORDED_YET, GROWTH_RECORD_OUT_OF_ORDER, BIRTH_TIME_REQUIRED).
//
// Where the origin chart comes from (2026-12-04): the four pillars (사주 원국) are read from the user's SAJU PROGRAM -
// the offline almanac Genesis Natal SDK 0.6.2-almanac.3 (vendor/natal_sdk through app/natal_bridge.js: window.DT_NATAL
// in the browser, the same module in Node) - not from the calendar copy inside the Core. The Core is the root of the
// world; its personal-resonance functions (makeProfile, interpret, Hierarchy) receive the saju program's pillars.
//   - The Core's own natal is still computed, only to compare: a difference is logged (positions only, no characters)
//     and the saju program wins. Measured equal on public births (tests/check_natal_sdk.js).
//   - If the saju program says "unresolved" for a birth the Core accepts, the origin functions throw
//     SAJU_PROGRAM_UNRESOLVED (an unresolved chart is never replaced). Input the Core also refuses keeps the Core's code.
//   - If the saju program is not loaded (module blocked, e.g. a file:// page), the Core's natal is used and the result
//     says source "core".
//   - createSession: the Core's GameCore needs the Core's own natal object (birth instant, location, clock rule, the
//     first luck change); it cannot be built from pillars alone, so the session keeps C.natal and checks its pillars
//     against the saju program (a difference is logged and the saju program's pillars are used for the profile).
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var C = NODE ? require("../../vendor/genesis_core070/core070.js") : root.GenesisCore070;
  var nodeNatal = null;
  if (NODE) { try { nodeNatal = require("../../app/natal_bridge.js"); } catch (e) { nodeNatal = null; } }
  var api = factory(C, function () { var n = NODE ? nodeNatal : root.DT_NATAL; return n && typeof n.chart === "function" ? n : null; });
  if (NODE) module.exports = api; else root.DT_ENGINE = api;
})(this, function (C, sajuProgram) {
  "use strict";
  var DELAY_US = 7 * C.DAY;
  var info = Object.freeze({ coreVersion: C.VERSION, lawId: C.LAW_ID, buildId: C.BUILD_ID, generalStats: 8,
                             realToGame: Object.freeze([7, 1]), delayGameDays: 7 });
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function deepFreeze(v) { if (v && typeof v === "object") { Object.keys(v).forEach(function (k) { deepFreeze(v[k]); }); Object.freeze(v); } return v; }
  function warn(msg) { if (typeof console !== "undefined" && console.warn) console.warn("[DT_ENGINE] " + msg); }

  // ---- the origin chart: from the saju program (see the header). Returns plain data:
  //      {source: "saju-program" | "core", pillars, program, coreAgrees: true | false | null, saju (the program's chart)}
  var memo = null, warnedMissing = false;
  function diffPositions(a, b) { var d = []; for (var i = 0; i < 4; i++) if (a[i] !== b[i]) d.push(i); return d; }
  function originSource(birth) {
    var P = sajuProgram(), key = JSON.stringify(birth);
    if (memo && memo.key === key && (memo.source === "saju-program") === !!P) return memo;
    var out;
    if (!P) {
      if (!warnedMissing) { warnedMissing = true; warn("SAJU_PROGRAM_NOT_LOADED: the origin chart falls back to the Core's natal"); }
      out = { key: key, source: "core", pillars: C.natal(birth).pillars.slice(), program: null, coreAgrees: null, saju: null };
    } else {
      var s = P.chart(birth);
      if (!s || s.status !== "ready") {
        C.natal(birth);                                   // input the Core refuses too: the Core's own error code, as before
        var err = new Error("SAJU_PROGRAM_UNRESOLVED " + (s && s.reason)); err.code = "SAJU_PROGRAM_UNRESOLVED"; err.reason = s && s.reason;
        throw err;
      }
      if (!Array.isArray(s.pillars) || s.pillars.length !== 4 || s.pillars.some(function (p) { return typeof p !== "string" || p.length !== 2; })) throw new Error("SAJU_PROGRAM_BAD_CHART");
      var agrees = null, corePillars = null;
      try { corePillars = C.natal(birth).pillars; } catch (e) { corePillars = null; }      // comparison only
      if (corePillars) {
        var d = diffPositions(s.pillars, corePillars); agrees = d.length === 0;
        if (!agrees) warn("SAJU_CORE_PILLAR_MISMATCH at pillar positions [" + d.join(",") + "] (0 year .. 3 hour): the saju program's chart is used");
      }
      out = { key: key, source: "saju-program", pillars: s.pillars.slice(), coreAgrees: agrees, saju: s,
              program: { name: P.info && P.info.name, version: P.info && P.info.version, label: P.info && P.info.label } };
    }
    memo = out;
    return out;
  }

  function createSession(spec) {
    if (!spec || !Number.isSafeInteger(spec.worldBirthUtcMs)) throw new Error("ENGINE_BAD_WORLD_BIRTH");
    if (!Array.isArray(spec.firstGeneral) || spec.firstGeneral.length !== 8) throw new Error("ENGINE_NEEDS_EIGHT_GENERAL");
    if (spec.luckAnchor !== "current") throw new Error("ENGINE_LUCK_ANCHOR");          // DEC:1895
    var P = sajuProgram();
    var chart;                                          // the Core's own natal object (needed by GameCore: see the header)
    try { chart = C.natal(spec.birth); }
    catch (e) {
      // The Core carries the time-zone data of only a few zones (it is the weather/world core), the saju program carries all of them. A place whose zone the
      // Core lacks: the Core's natal object is built from the same birth INSTANT (UTC, given by the saju program) in zone UTC, with the luck direction taken from
      // the saju program. The pillars never come from this object (the saju program's pillars replace them below); only the instant and the luck timing do.
      if (!(e && /UNSUPPORTED_ZONE/.test(String(e.message || e))) || !P) throw e;
      var s0 = P.chart(spec.birth), m = s0 && s0.status === "ready" && typeof s0.birthUtc === "string" && /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(\.\d+)?Z$/.exec(s0.birthUtc);
      if (s0 && s0.status !== "ready") { var ue = new Error("SAJU_PROGRAM_UNRESOLVED " + s0.reason); ue.code = "SAJU_PROGRAM_UNRESOLVED"; ue.reason = s0.reason; throw ue; }   // the program refuses: its reason, not a guess
      if (!m || !s0.luck || !s0.luck[0]) throw e;
      chart = C.natal({ calendar: "solar", date: m[1], time: m[2] + (m[3] || ""), sex_rule: spec.birth.sex_rule, zone: "UTC", latitude: spec.birth.latitude, longitude: spec.birth.longitude, direction: s0.luck[0].direction, allow_boundary_estimate: true });
    }
    if (P) {
      var s = P.chart(spec.birth);
      if (s && s.status === "ready") {
        var d = diffPositions(s.pillars, chart.pillars);
        if (d.length) { warn("SAJU_CORE_PILLAR_MISMATCH (session) at pillar positions [" + d.join(",") + "]: the saju program's chart is used"); chart.pillars = s.pillars.slice(); }
      } else warn("SAJU_PROGRAM_UNRESOLVED (session) " + (s && s.reason) + ": the session keeps the Core's natal");
    }
    var profile = C.makeProfile(chart.pillars);
    var birthUs = spec.worldBirthUtcMs * 1000;
    var clock = new C.RateLedger(birthUs, 7, 1);
    var growth = new C.Growth(spec.firstGeneral.slice());
    var core = new C.GameCore(chart, profile, birthUs, "current", clock, { growth: growth });
    var last = 0;
    return Object.freeze({
      gameTimeOf: function (realUtcMs) { return clock.gameAt(realUtcMs * 1000); },
      appendGeneral: function (gameUs, row) {
        if (!Array.isArray(row) || row.length !== 8) throw new Error("ENGINE_NEEDS_EIGHT_GENERAL");
        growth.append(gameUs, row.slice());
        last = Math.max(last, gameUs);
      },
      settledUntil: function () { return last + DELAY_US; },
      manifestations: function (beginGameUs, endGameUs) { return copy(core.events(beginGameUs, endGameUs, [0, 0, 0])); },
      reading: function (gameUs) { return copy(core.sample(gameUs, [0, 0, 0])); },
      growthState: function () { return copy(growth.state()); },
      amplitude: function (gameUs) {                 // the Core's growth amplitude k = 1 + max(0, g) at gameUs (settled span only)
        var k = growth.kIfSettled(gameUs / C.DAY);
        if (k !== k) { var err = new Error("GROWTH_NOT_RECORDED_YET"); err.code = "GROWTH_NOT_RECORDED_YET"; throw err; }
        return k;
      },
    });
  }

  // Ten gods (십성): the standard relation of a stem to the day master - five element relations (same, produced by
  // the day master, controlled by it, controlling it, producing it) x same / different polarity. Stems in cycle order,
  // even index = yang. The element of every atom is checked against the Core's own element of that atom.
  var STEMS = "甲乙丙丁戊己庚辛壬癸";
  var GODS = [["비견", "겁재"], ["식신", "상관"], ["편재", "정재"], ["편관", "정관"], ["편인", "정인"]];
  var GOD_ORDER = ["비견", "겁재", "식신", "상관", "편재", "정재", "편관", "정관", "편인", "정인"];
  function tenGod(stem, dayStem) {
    var i = STEMS.indexOf(stem), d = STEMS.indexOf(dayStem);
    if (i < 0 || d < 0 || stem.length !== 1 || dayStem.length !== 1) throw new Error("ENGINE_BAD_STEM");
    return GODS[(((Math.floor(i / 2) - Math.floor(d / 2)) % 5) + 5) % 5][(i % 2) === (d % 2) ? 0 : 1];
  }
  function originTendency(birth) {
    var pillars = originSource(birth).pillars, profile = C.makeProfile(pillars), tree = new C.Hierarchy(profile);
    var day = pillars[2][0], w = {}, total = 0, gain = [];
    for (var e = 0; e < 5; e++) gain.push(C.gsm2.exp(C.CFG.profile_kappa * profile.y[e]));   // as in makeProfile
    GOD_ORDER.forEach(function (g) { w[g] = 0; });
    tree.nodes.total.atoms.forEach(function (a) {
      if (a.path === "stem/2") return;                                   // the day master itself
      if (Math.floor(STEMS.indexOf(a.stem) / 2) !== a.element) throw new Error("ENGINE_ATOM_ELEMENT");
      var v = a.mass * gain[a.element];
      w[tenGod(a.stem, day)] += v; total += v;
    });
    var gods = {};
    GOD_ORDER.forEach(function (g) { gods[g] = w[g] / total; });
    return Object.freeze({ gods: Object.freeze(gods) });
  }

  // the element shares of the personal origin as the Core weighs them (interpret: hidden-stem distribution x month
  // factor, normalised; order 목 화 토 금 수). Used for the start map and the tree palette (decision 137 item 4).
  function originElements(birth) {
    var it = C.interpret(originSource(birth).pillars);
    return Object.freeze({ assets: Object.freeze(it.assets.slice()), order: Object.freeze(["목", "화", "토", "금", "수"]) });
  }

  // the origin chart as the saju program reads it: the four pillars [year, month, day, hour] as two characters each and
  // the day master; for the player's own status screen (the player's own birth, shown on their own device only).
  // source "saju-program" (program = {name, version, label}; pillarsKo, hidden stems per pillar and the 대운 start come
  // from the program) or "core" (fallback when the program is not loaded). coreAgrees: the Core's natal gives the same
  // four pillars (null when the Core cannot read this birth or was the source).
  function originChart(birth) {
    var o = originSource(birth), s = o.saju;
    return deepFreeze({ pillars: o.pillars.slice(), dayMaster: o.pillars[2][0], source: o.source, program: o.program ? copy(o.program) : null,
                        coreAgrees: o.coreAgrees, pillarsKo: s ? copy(s.pillarsKo) : null, hidden: s ? copy(s.hidden) : null, luck: s ? copy(s.luck) : null });
  }

  // the personal resonance as the Core builds it from the saju (makeProfile + Hierarchy): the atoms of the node "total" -
  // every stem, branch and hidden stem with its element, mass, frequency and phase - and the profile's element balance y.
  // The chart is the saju program's. The tree's core shows these (the tree holds the origin's five elements like an atom; decision record 2026-11-30)
  function originAtoms(birth) {
    var profile = C.makeProfile(originSource(birth).pillars), tree = new C.Hierarchy(profile);
    var atoms = tree.nodes.total.atoms.map(function (a) {
      return Object.freeze({ path: a.path, stem: a.stem, element: a.element, mass: a.mass, frequency: a.frequency, phase: a.phase });
    });
    return Object.freeze({ atoms: Object.freeze(atoms), y: Object.freeze(profile.y.slice()) });
  }

  return Object.freeze({ info: info, createSession: createSession, originTendency: originTendency, originElements: originElements,
                         originChart: originChart, originAtoms: originAtoms, tenGod: tenGod, GOD_ORDER: Object.freeze(GOD_ORDER.slice()) });
});
