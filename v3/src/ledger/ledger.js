// Ledger (U3): append-only events, mission-day confirmation, idempotency, hash chain and checkpoints.
// Decisions 116 A2, 124 Q3 Q8 Q12, 12-02 spec section 16:
//   - events are only appended; an id is used once (same id and same content = no-op, different content = refused)
//   - a mission day (04:00-03:59) is confirmed at the next 04:00; after that nothing of that day is added or changed,
//     and nothing earlier is recomputed (confirmed results are stored in the confirm event and read back as stored)
//   - unrecorded scheduled basic missions are confirmed as "unrecorded" (not as missed)
//   - a rejected quest is "not accepted": it changes neither XP nor stats (Q3)
//   - offline: confirming many days at once gives the same results as confirming each day when it ended
// Results are exact (rules/num.js); the hash chain uses the Core's GCS-1 digest.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var deps = NODE ? [require("../../vendor/detmath/exact.js"), require("../rules/num.js"), require("../rules/xp.js"),
                     require("../rules/growth.js"), require("./missionday.js")]
                  : [root.GENESIS_EXACT, root.DT_NUM, root.DT_XP, root.DT_GROWTH, root.DT_MISSIONDAY];
  var api = factory.apply(null, deps);
  if (NODE) module.exports = api; else root.DT_LEDGER = api;
})(this, function (X, N, XP, G, MD) {
  "use strict";
  var USER_KINDS = { mission: true, activity: true, quest_offer: true, quest_reject: true, quest_def: true, quest: true };
  var MISSION_STATUS = { complete: true, attempt: true, rest: true, miss: true };
  var VERSION = "dreamtree-ledger/1";

  // cfg: {registry, table, basicMissions: [{id, exercise}], schedule(dayKey, missionId, stateBeforeTheDay) -> bool, tierOf(dayKey, state) -> id | null (optional), initialStats {id: decimal},
  //       startDay (dayKey of the first mission day),
  //       ruleVersion (string),
  //       optional (demo, decisions 137, 138):
  //       missionGrowth(missionId, status) -> {activity, A} | null   growth record from a basic mission's final status
  //       questGrowthA(status) -> A | null                             growth amount of a user quest's final status
  //       special {bands: [[below, gain], ...], attemptFactor, maxEventsPerDay}   special-stat gain per event by band
  //      }
  // User quests (decision 137 item 1): "quest_def" {quest, name, stats: [general ids], active} defines a quest (a quest id
  // is defined once; turning it off is {quest, active: false}); "quest" {quest, status} records it. Quests give no XP
  // (decision 1). The final status of a mission or quest in a day counts once (status changes before 04:00 replace it).
  function Ledger(cfg) {
    this.cfg = cfg;
    cfg.registry.checkInitial(cfg.initialStats);
    this.events = [];
    this.byId = {};
    this.quests = {};
    this.head = "genesis";
    var stats = {};
    Object.keys(cfg.initialStats).forEach(function (k) { stats[k] = N.str(N.dec(cfg.initialStats[k])); });
    this.state = { stats: stats, xp: "0", streaks: {}, lastConfirmed: null, exerciseDays: [] };
  }

  function eventCore(e) { return { id: e.id, kind: e.kind, at: e.at, off: e.off, data: e.data }; }

  Ledger.prototype._push = function (e) {
    var core = eventCore(e), seq = this.events.length;
    var hash = X.digest([VERSION, this.head, seq, core]);
    var stored = Object.assign({}, core, { seq: seq, prev: this.head, hash: hash });
    this.events.push(stored);
    this.byId[e.id] = stored;
    this.head = hash;
    if (e.kind === "quest_def") {
      var q = this.quests[e.data.quest];
      if (!q) this.quests[e.data.quest] = { id: e.data.quest, name: e.data.name, stats: e.data.stats.slice(), active: e.data.active !== false, since: e.at };
      else q.active = e.data.active !== false;
    }
    return stored;
  };

  Ledger.prototype.isConfirmed = function (day) {
    return this.state.lastConfirmed !== null && MD.compare(day, this.state.lastConfirmed) <= 0;
  };

  // Append a user event. Returns the stored event (the existing one for an identical repeat).
  Ledger.prototype.append = function (e) {
    if (!e || typeof e.id !== "string" || !USER_KINDS[e.kind] || typeof e.data !== "object") throw new Error("LEDGER_BAD_EVENT");
    var day = MD.dayKey(e.at, e.off);
    var old = this.byId[e.id];
    if (old) {
      if (X.digest(eventCore(old)) === X.digest(eventCore(e))) return old;      // idempotent repeat
      throw new Error("LEDGER_ID_CONFLICT " + e.id);
    }
    if (MD.compare(day, this.cfg.startDay) < 0) throw new Error("LEDGER_BEFORE_START");
    if (this.isConfirmed(day)) throw new Error("LEDGER_DAY_CONFIRMED " + day);
    if (e.kind === "mission") {
      var m = this.cfg.basicMissions.filter(function (b) { return b.id === e.data.mission; })[0];
      if (!m) throw new Error("LEDGER_UNKNOWN_MISSION");
      if (!MISSION_STATUS[e.data.status]) throw new Error("LEDGER_BAD_STATUS");
      if (!this.cfg.schedule(day, m.id, this.state)) throw new Error("LEDGER_MISSION_NOT_SCHEDULED");
    }
    if (e.kind === "activity") {
      if (!this.cfg.table[e.data.activity]) throw new Error("LEDGER_UNKNOWN_ACTIVITY");
      N.dec(e.data.A);                                                            // exact decimal only
    }
    if (e.kind === "quest_def") {
      var reg = this.cfg.registry, known = this.quests[e.data.quest];
      if (typeof e.data.quest !== "string" || !e.data.quest) throw new Error("LEDGER_BAD_QUEST");
      if (!known) {
        if (typeof e.data.name !== "string" || !e.data.name.trim() || !Array.isArray(e.data.stats) || e.data.stats.length < 1 || e.data.stats.length > 3 ||
            e.data.stats.some(function (s) { return reg.general.indexOf(s) < 0; }) || new Set(e.data.stats).size !== e.data.stats.length) throw new Error("LEDGER_BAD_QUEST");
      } else if (e.data.active !== false) throw new Error("LEDGER_QUEST_EXISTS");
    }
    if (e.kind === "quest") {
      var qd = this.quests[e.data.quest];
      if (!qd) throw new Error("LEDGER_UNKNOWN_QUEST");
      if (!qd.active) throw new Error("LEDGER_QUEST_OFF");
      if (!MISSION_STATUS[e.data.status]) throw new Error("LEDGER_BAD_STATUS");
    }
    return this._push(e);
  };

  // Everything a day's confirmation needs, from the stored events of that day (arrival order kept for corrections).
  Ledger.prototype._dayInput = function (day) {
    var missions = {}, missionAt = {}, activities = [], offers = 0, rejects = 0, quests = {}, questAt = {};
    this.events.forEach(function (e) {
      if (e.kind === "confirm" || MD.dayKey(e.at, e.off) !== day) return;
      if (e.kind === "mission") { missions[e.data.mission] = e.data.status; missionAt[e.data.mission] = e.at; }
      else if (e.kind === "quest") { quests[e.data.quest] = e.data.status; questAt[e.data.quest] = e.at; }
      else if (e.kind === "activity") activities.push(e);
      else if (e.kind === "quest_offer") offers++;
      else if (e.kind === "quest_reject") rejects++;
    });
    activities.sort(function (a, b) { return a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    return { missions: missions, missionAt: missionAt, activities: activities, offers: offers, rejects: rejects, quests: quests, questAt: questAt };
  };

  // growth records of the day: activity events + (demo) the final status of each basic mission and user quest
  Ledger.prototype._records = function (day, inp) {
    var cfg = this.cfg, self = this, table = Object.assign({}, cfg.table), out = [];
    inp.activities.forEach(function (e) { out.push({ id: e.id, activity: e.data.activity, A: e.data.A, at: e.at, status: "complete" }); });
    if (cfg.missionGrowth) Object.keys(inp.missions).forEach(function (m) {
      var g = cfg.missionGrowth(m, inp.missions[m]);
      if (g) out.push({ id: "mg:" + day + ":" + m, activity: g.activity, A: g.A, at: inp.missionAt[m], status: inp.missions[m] });
    });
    if (cfg.questGrowthA) Object.keys(inp.quests).forEach(function (q) {
      var A = cfg.questGrowthA(inp.quests[q]), def = self.quests[q];
      if (A === null || !def) return;
      var w = {}; def.stats.forEach(function (s) { w[s] = "1"; });
      table["quest:" + q] = { weights: w };
      out.push({ id: "qg:" + day + ":" + q, activity: "quest:" + q, A: A, at: inp.questAt[q], status: inp.quests[q] });
    });
    out.sort(function (a, b) { return a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    return { records: out, table: table };
  };

  // (demo, decision 138) special stats: each record gives row.special[stat] events (x attemptFactor for an attempt), at
  // most maxEventsPerDay events per stat and day; one event adds the band gain of the value before it; the exercise
  // synergy applies as for general stats (not to the exercise or sleep record itself, not to DIV).
  // (decision 139) mode "fixed": row.special[stat] is the amount itself (x attemptFactor for an attempt, x synergy as
  // above); no bands and no daily event limit; the 1..10 range of the registry still applies.
  function specialGrowth(cfg, stats, records, table, synergy) {
    var sp = cfg.special, used = {}, next = Object.assign({}, stats);
    records.forEach(function (r) {
      var row = table[r.activity];
      if (!row || !row.special) return;
      var applicable = synergy && r.at > synergy.since && !row.exercise && !row.sleep;
      Object.keys(row.special).forEach(function (stat) {
        var ev = N.dec(row.special[stat]);
        if (r.status === "attempt") ev = ev.mul(N.dec(sp.attemptFactor));
        if (sp.mode === "fixed") {
          if (applicable && !G.SYNERGY_EXCLUDED_STATS[stat]) ev = ev.mul(G.exerciseSynergy(synergy.n));
          next[stat] = cfg.registry.apply(stat, N.dec(next[stat]), ev);
          return;
        }
        var room = N.dec(sp.maxEventsPerDay).sub(used[stat] || N.ZERO);
        if (room.cmp(N.ZERO) <= 0) return;
        if (ev.cmp(room) > 0) ev = room;
        used[stat] = (used[stat] || N.ZERO).add(ev);
        var cur = N.dec(next[stat]), gain = N.ZERO;
        for (var i = 0; i < sp.bands.length; i++) if (cur.cmp(N.dec(sp.bands[i][0])) < 0) { gain = N.dec(sp.bands[i][1]); break; }
        var d = ev.mul(gain);
        if (applicable && !G.SYNERGY_EXCLUDED_STATS[stat]) d = d.mul(G.exerciseSynergy(synergy.n));
        next[stat] = cfg.registry.apply(stat, cur, d);
      });
    });
    return next;
  }

  // The results of confirming one day from the current state (pure: does not change the ledger).
  Ledger.prototype._compute = function (day) {
    var cfg = this.cfg, st = this.state, inp = this._dayInput(day);
    var entries = cfg.basicMissions.filter(function (b) { return cfg.schedule(day, b.id, st); }).map(function (b) {
      return { mission: b.id, status: inp.missions[b.id] || "unrecorded", exercise: !!b.exercise };
    });
    var r = XP.day(entries, st.streaks);
    var exMission = cfg.basicMissions.filter(function (b) { return b.exercise; })[0];
    var exercised = !!(exMission && inp.missions[exMission.id] === "complete");
    var synergy = null, n = 0;
    if (exercised) {
      var window = {}, d = day;
      for (var i = 0; i < 27; i++) { d = prevDay(d); window[d] = true; }
      n = 1 + st.exerciseDays.filter(function (x) { return window[x]; }).length;
      synergy = { since: inp.missionAt[exMission.id], n: n };
    }
    var stats = {};
    Object.keys(st.stats).forEach(function (k) { stats[k] = N.parse(st.stats[k]); });
    var rec = this._records(day, inp), records = rec.records;
    var after = G.applyRecords(cfg.registry, stats, records, rec.table, synergy);
    if (cfg.special) after = specialGrowth(cfg, after, records, rec.table, synergy);
    var outStats = {};
    Object.keys(after).forEach(function (k) { outStats[k] = N.str(N.dec(after[k])); });
    var res = { day: day, ruleVersion: cfg.ruleVersion, xpDay: N.str(r.xp), xpTotal: N.str(N.parse(st.xp).add(r.xp)),
                streaks: r.streaks, stats: outStats, exercise: exercised, synergyN: n,
                statuses: entries.map(function (e) { return [e.mission, e.status]; }),
                records: records.map(function (x) { return x.id; }), offers: inp.offers, rejects: inp.rejects };
    if (cfg.tierOf) { var tier = cfg.tierOf(day, st); if (tier) res.tier = tier; }   // basic-mission tier of the day (only from the tier rule's start day on)
    if (Object.keys(inp.quests).length) res.quests = Object.keys(inp.quests).sort().map(function (q) { return [q, inp.quests[q]]; });
    return res;
  };

  function prevDay(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] - 1));
    return d.toISOString().slice(0, 10);
  }

  Ledger.prototype._applyResult = function (res) {
    var st = this.state;
    st.stats = res.stats;
    st.xp = res.xpTotal;
    st.streaks = res.streaks;
    st.lastConfirmed = res.day;
    if (res.exercise) st.exerciseDays.push(res.day);
  };

  // Confirm every mission day whose confirmation instant (in offset offNow) is not after nowUtc, in order.
  Ledger.prototype.confirmUntil = function (nowUtc, offNow) {
    var day = this.state.lastConfirmed === null ? this.cfg.startDay : MD.next(this.state.lastConfirmed), done = [];
    while (MD.confirmAt(day, offNow) <= nowUtc) {
      var res = this._compute(day);
      this._push({ id: "confirm:" + day, kind: "confirm", at: MD.confirmAt(day, offNow), off: offNow, data: res });
      this._applyResult(res);
      done.push(day);
      day = MD.next(day);
    }
    return done;
  };

  Ledger.prototype.stateHash = function () { return X.digest([VERSION, this.state]); };
  Ledger.prototype.checkpoint = function () { return { seq: this.events.length, head: this.head, state: this.stateHash() }; };
  Ledger.prototype.toJSON = function () { return { version: VERSION, events: this.events, checkpoint: this.checkpoint() }; };

  // Rebuild from saved events. The hash chain must hold. Confirmed results are taken as stored (the past is not
  // recomputed); with verify=true and the same ruleVersion they are also recomputed and must be identical.
  Ledger.load = function (cfg, saved, opts) {
    if (!saved || saved.version !== VERSION) throw new Error("LEDGER_VERSION");
    var L = new Ledger(cfg), verify = opts && opts.verify;
    saved.events.forEach(function (e, i) {
      if (e.seq !== i || e.prev !== L.head) throw new Error("LEDGER_CHAIN_BROKEN at " + i);
      if (X.digest([VERSION, L.head, i, eventCore(e)]) !== e.hash) throw new Error("LEDGER_HASH_MISMATCH at " + i);
      if (e.kind === "confirm") {
        if (verify && e.data.ruleVersion === cfg.ruleVersion && X.digest(L._compute(e.data.day)) !== X.digest(e.data)) throw new Error("LEDGER_RECOMPUTE_DIFFERS " + e.data.day);
        L._push(e);
        L._applyResult(e.data);
      } else {
        L._push(e);
      }
    });
    if (saved.checkpoint && (saved.checkpoint.head !== L.head || saved.checkpoint.state !== L.stateHash())) throw new Error("LEDGER_CHECKPOINT_MISMATCH");
    return L;
  };

  return { Ledger: Ledger, VERSION: VERSION };
});
