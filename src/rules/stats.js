// Stats (U2): the single-source registry (data/stats/stat_palette.json, decision 124), value ranges and display.
//   general 8: minimum 1, no maximum          (decision 128; decisions 7 and S1 keep "no stat cap")
//   special 4: minimum 1, maximum 10          (decision 129)
// The range is applied where a change enters a stat (the Game Adapter's input stage, decision 128). A decline below
// the first diagnosis is allowed; nothing is restored automatically; the record of the decline is kept by the ledger.
// Display (decisions 122, 124): the status window shows floor(S); the thin gauge is S - floor(S); "+1" notices show
// floor(new) - floor(old). The world (Core) receives the exact value, never the displayed integer.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var N = NODE ? require("./num.js") : root.DT_NUM;
  var api = factory(N);
  if (NODE) module.exports = api; else root.DT_STATS = api;
})(this, function (N) {
  "use strict";
  var Frac = N.Frac;
  var GENERAL_MIN = N.ONE, SPECIAL_MIN = N.ONE, SPECIAL_MAX = N.ratio(10, 1);
  var GENERAL_IDS = ["STR", "END", "INT", "CRE", "EMP", "FOC", "WIL", "REC"];
  var SPECIAL_IDS = ["CHA", "DIV", "SEF", "LUK"];

  function Registry(palette) {
    var gen = palette.stats.filter(function (s) { return s.category === "general"; }).map(function (s) { return s.id; });
    var spe = palette.stats.filter(function (s) { return s.category === "special"; }).map(function (s) { return s.id; });
    if (gen.join() !== GENERAL_IDS.join() || spe.join() !== SPECIAL_IDS.join()) throw new Error("STAT_REGISTRY_MISMATCH");
    this.palette = palette;
    this.general = gen.slice();
    this.special = spe.slice();
    this.byId = {};
    var self = this;
    palette.stats.forEach(function (s) { self.byId[s.id] = s; });
  }
  Registry.prototype.category = function (id) {
    var s = this.byId[id];
    if (!s) throw new Error("UNKNOWN_STAT " + id);
    return s.category;
  };

  // The value a stat takes after a change: the range of its category, nothing else.
  function clamp(category, v) {
    if (category === "general") return v.cmp(GENERAL_MIN) < 0 ? GENERAL_MIN : v;
    if (category === "special") return v.cmp(SPECIAL_MIN) < 0 ? SPECIAL_MIN : v.cmp(SPECIAL_MAX) > 0 ? SPECIAL_MAX : v;
    throw new Error("UNKNOWN_CATEGORY");
  }
  Registry.prototype.apply = function (id, value, delta) {
    return clamp(this.category(id), N.dec(value).add(N.dec(delta)));
  };
  // A first diagnosis must already lie in range (S0 >= 1; special within 1..10). It is not clamped silently.
  Registry.prototype.checkInitial = function (values) {
    var self = this;
    Object.keys(values).forEach(function (id) {
      var v = N.dec(values[id]);
      if (clamp(self.category(id), v).cmp(v) !== 0) throw new Error("STAT_INITIAL_OUT_OF_RANGE " + id);
    });
    return true;
  };

  // Status window values.
  function display(value) {
    var v = N.dec(value);
    var whole = v.floor();
    var fraction = v.sub(new Frac(whole, 1n));
    return { shown: whole, gauge: N.toDouble(fraction), percent: fraction.mul(100).floor(), exact: v };
  }
  function notice(before, after) { return N.dec(after).floor() - N.dec(before).floor(); }

  // The eight general stats as the Core reads them (binary64, nearest), in registry order. Specials are not Core
  // inputs in 0.7.0 (decision 70). Every value must already be >= 1.
  Registry.prototype.coreInput = function (values) {
    return this.general.map(function (id) {
      var v = N.parse(values[id]);                 // U4: also reads the ledger's stored "n/d" form
      if (v.cmp(GENERAL_MIN) < 0) throw new Error("CORE_INPUT_BELOW_FLOOR " + id);
      return N.toDouble(v);
    });
  };

  return { Registry: Registry, clamp: clamp, display: display, notice: notice, GENERAL_IDS: GENERAL_IDS,
           SPECIAL_IDS: SPECIAL_IDS, GENERAL_MIN: GENERAL_MIN, SPECIAL_MIN: SPECIAL_MIN, SPECIAL_MAX: SPECIAL_MAX };
});
