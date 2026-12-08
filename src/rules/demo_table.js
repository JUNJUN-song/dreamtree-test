// Demo rule configuration (decisions 137, 138): builds the ledger configuration from data/demo/activity_demo_v1.json.
//   - the ten basic missions (fixed ids M01..M10, every day scheduled); M04 is the exercise mission, M10 the sleep one
//   - the exercise mission's stats follow the survey's R01 route (STR / END / BOTH, decision 133)
//   - growth A: complete 1, attempt 0.25 (brave-maker's general values); rest and miss give no growth
//   - special stats: band gains per event (brave-maker's rare bands), attempt x 0.5, at most 2 events per stat and day
//   - user quests: each linked general stat weight 1, the same A by status, no XP (decision 1)
// The values are demo test values (decision 138), labelled so in the data file.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var api = factory(NODE ? require("./xp.js") : root.DT_XP, NODE ? require("./num.js") : root.DT_NUM);
  if (NODE) module.exports = api; else root.DT_DEMO_TABLE = api;
})(this, function (XP, N) {
  "use strict";
  // Basic-mission tiers, candidate "tier/c1" (user 2026-12-09: 초급 · 중급 · 고급, the beginner has 2-3 missions, more step by step).
  // Which missions and which levels are the main session's proposal (메인 결정, awaiting the user's verdict):
  //   beginner  Lv 1-4   3 missions: 침구 정리, 아침 양치, 수면
  //   middle    Lv 5-9   6 missions: + 세수, 운동, 저녁 양치
  //   advanced  Lv 10+   all that are given (8: + 샤워, 하루 돌아보기)
  // Retired from the same start day on (user 2026-12-09): 식사 (M06) is out, 청소 (M05) is folded into 침구 정리 (M01; its stats are unchanged).
  // They stay in the mission list so that earlier days keep their records; they are simply never scheduled again.
  // The level is the one before the day (the ledger state the day starts from), so a day's list never changes during the day.
  // The XP rule is untouched: a day is 70 XP shared by the missions scheduled that day, so a beginner's full day is worth as much as an advanced one.
  // The rule applies from opts.tierFrom (a mission day) on; earlier days keep all ten missions, so confirmed records never change.
  var TIERS = [{ id: "beginner", level: 1, missions: ["M01", "M02", "M10"] },
               { id: "middle", level: 5, missions: ["M01", "M02", "M03", "M04", "M08", "M10"] },
               { id: "advanced", level: 10, missions: null }];
  var RETIRED = ["M05", "M06"];
  function tierOfLevel(lv) { var t = TIERS[0]; TIERS.forEach(function (x) { if (lv >= x.level) t = x; }); return t; }
  var ROUTES = { STR: true, END: true, BOTH: true };

  // demo: the parsed activity_demo_v1.json; route: R01's route ("STR" | "END" | "BOTH")
  function build(demo, route, opts) {
    var tierFrom = opts && opts.tierFrom ? String(opts.tierFrom) : null;
    function tierAt(day, state) { if (!tierFrom || !state || String(day) < tierFrom) return null; return tierOfLevel(XP.level(N.parse(state.xp))); }
    if (!ROUTES[route]) throw new Error("DEMO_ROUTE " + route);
    var table = {}, basic = [];
    demo.missions.forEach(function (m) {
      var general = m.byRoute ? m.byRoute[route] : (m.general || {});
      table["mission:" + m.id] = { weights: Object.assign({}, general), special: m.special ? Object.assign({}, m.special) : undefined,
                                   exercise: !!m.exercise, sleep: !!m.sleep };
      basic.push({ id: m.id, name: m.name, exercise: !!m.exercise, sleep: !!m.sleep });
    });
    function A(status) { var a = demo.A[status]; return a === undefined ? null : a; }
    return {
      table: table,
      basicMissions: basic,
      schedule: function (day, id, state) { var t = tierAt(day, state); return !t || (RETIRED.indexOf(id) < 0 && (!t.missions || t.missions.indexOf(id) >= 0)); },
      tierOf: tierFrom ? function (day, state) { var t = tierAt(day, state); return t ? t.id : null; } : undefined,
      tierFrom: tierFrom,
      missionGrowth: function (missionId, status) { var a = A(status); return a === null ? null : { activity: "mission:" + missionId, A: a }; },
      questGrowthA: A,
      special: demo.special,
      ruleVersion: "dreamtree-demo/" + demo.version + "/" + route,
    };
  }
  return { build: build, ROUTES: Object.keys(ROUTES), TIERS: TIERS, RETIRED: RETIRED, TIER_RULE: "tier/c1", tierOfLevel: tierOfLevel };
});
