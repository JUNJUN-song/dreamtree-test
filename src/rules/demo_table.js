// Demo rule configuration (decisions 137, 138): builds the ledger configuration from data/demo/activity_demo_v1.json.
//   - the ten basic missions (fixed ids M01..M10, every day scheduled); M04 is the exercise mission, M10 the sleep one
//   - the exercise mission's stats follow the survey's R01 route (STR / END / BOTH, decision 133)
//   - growth A: complete 1, attempt 0.25 (brave-maker's general values); rest and miss give no growth
//   - special stats: band gains per event (brave-maker's rare bands), attempt x 0.5, at most 2 events per stat and day
//   - user quests: each linked general stat weight 1, the same A by status, no XP (decision 1)
// The values are demo test values (decision 138), labelled so in the data file.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var api = factory();
  if (NODE) module.exports = api; else root.DT_DEMO_TABLE = api;
})(this, function () {
  "use strict";
  var ROUTES = { STR: true, END: true, BOTH: true };

  // demo: the parsed activity_demo_v1.json; route: R01's route ("STR" | "END" | "BOTH")
  function build(demo, route) {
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
      schedule: function () { return true; },
      missionGrowth: function (missionId, status) { var a = A(status); return a === null ? null : { activity: "mission:" + missionId, A: a }; },
      questGrowthA: A,
      special: demo.special,
      ruleVersion: "dreamtree-demo/" + demo.version + "/" + route,
    };
  }
  return { build: build, ROUTES: Object.keys(ROUTES) };
});
