// Game Adapter (U4; decision 132 boundary): confirmed general stats -> Genesis Core, through the Engine Interface only.
// Decisions 121 U10, 124, 128, 129, DEC:1895:
//   - the first row is the first diagnosis (S0) of the eight general stats, at the world's birth (game time 0)
//   - every confirmed mission day appends the eight general stats (exact -> nearest binary64, floor 1 checked) at the
//     game time of its confirmation instant (game time = real time since the world's birth, 1 : 1 since 2026-12-09). Specials are not Core inputs in 0.7.0 (decision 70).
//   - the adapter only reads confirm events; it never writes stats, XP or the ledger, so Core results cannot flow back
//   - the Core state is a pure function of the ledger's confirm events: rebuilding it from a saved ledger gives the
//     same Core (offline = realtime); nothing of the Core needs saving on its own
//   - luck anchor "current" (DEC:1895). The 0.7.0 law (DELAY of 7 days - real days on the 1 : 1 clock -, amplitude k) is used unchanged.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var E = NODE ? require("../engine/genesis_interface.js") : root.DT_ENGINE;
  var api = factory(E);
  if (NODE) module.exports = api; else root.DT_CORE_ADAPTER = api;
})(this, function (E) {
  "use strict";

  // opts: {registry, birth (natal input), worldBirthUtcMs (integer ms), firstStats {id: decimal} (general 8)}
  function CoreAdapter(opts) {
    this.registry = opts.registry;
    this.engine = E.createSession({ birth: opts.birth, worldBirthUtcMs: opts.worldBirthUtcMs,
                                    firstGeneral: this.registry.coreInput(opts.firstStats), luckAnchor: "current" });
    this.applied = {};
  }

  // Feed one confirm event (as stored by the ledger). Repeats of an applied day are ignored; days must come in order.
  CoreAdapter.prototype.onConfirmed = function (confirmEvent) {
    var day = confirmEvent.data.day;
    if (this.applied[day]) return false;
    var gameUs = this.engine.gameTimeOf(confirmEvent.at);
    this.engine.appendGeneral(gameUs, this.registry.coreInput(confirmEvent.data.stats));
    this.applied[day] = gameUs;
    return true;
  };

  // Rebuild from a ledger's events (saved or live): the Core is derived, never stored separately.
  CoreAdapter.fromLedgerEvents = function (opts, events) {
    var a = new CoreAdapter(opts);
    events.forEach(function (e) { if (e.kind === "confirm") a.onConfirmed(e); });
    return a;
  };

  CoreAdapter.prototype.gameTimeOf = function (realUtcMs) { return this.engine.gameTimeOf(realUtcMs); };
  CoreAdapter.prototype.settledGameUs = function () { return this.engine.settledUntil(); };
  CoreAdapter.prototype.events = function (beginGameUs, endGameUs) { return this.engine.manifestations(beginGameUs, endGameUs); };
  CoreAdapter.prototype.sample = function (gameUs) { return this.engine.reading(gameUs); };
  CoreAdapter.prototype.growthState = function () { return this.engine.growthState(); };
  CoreAdapter.prototype.luck = function (gameUs) { return this.engine.luck(gameUs); };
  CoreAdapter.prototype.realLuck = function (realUtcMs) { return this.engine.realLuck(realUtcMs); };     // read-only: the luck conditions at a real instant (real calendar)
  CoreAdapter.prototype.neededNow = function (realUtcMs) { return this.engine.neededNow(realUtcMs); };   // read-only: candidate needed-now/c1 (see the engine interface)   // read-only: the Core's luck conditions (display of today's resonance)

  return { CoreAdapter: CoreAdapter };
});
