// love-bond/0.3.0-c3 (candidate, 2026-12-10) - refusal and avoidance as real behaviour. A subclass next to candidate c2
// (love_bond_c1.js); neither c2 nor the reference port is changed. The residual error fix is a SEPARATE change
// (love_ref_fix1.js) and is put on top of this class by the caller.
//
// Three causes are kept apart (user decision 2026-12-10):
//
//  1. Explicit refusal and a contact ban  ->  a constraint on what the other person may START. Attraction, resonance and
//     loneliness never outweigh it: the options are removed, not made less attractive.
//     1a. hard_refusal. The reference already records a "no": refused[b] (b answered "reject") and court_no[b]
//         (b did not accept a courtship), and treats trying again within `cooldown` ticks as pressure - but only as a
//         minus term (-150000 / -200000) that a high resonance can outweigh. Here: while refused[b] is recent, a starts
//         no greeting, courting or company-approach toward b; while court_no[b] is recent, no courting. Same cooldown.
//     1b. bar. b's "reject" carries its cause (reject_cause: 'ban' | 'consent' | 'fear' | 'discomfort'). When the cause
//         is a ban, no consent or fear, a is barred from b: social[a].barred[b] = tick. A barred person starts NOTHING
//         aimed at b (greet, court, approach, share, teach, take). It does not run out with time. It ends only when b
//         itself reaches out to a (b starts a greeting or courting toward a): the one who refused is the one who lifts it.
//         A "reject" whose cause is discomfort (b stepping away, c2) does NOT bar: that is 1a's time-limited stop only.
//     1c. ban. An explicit decision of b about a, set from outside the simulation (the game layer / the player):
//         set_ban(b, a), lift_ban(b, a) -> social[b].ban[a]. While it stands b answers a with "reject" (cause 'ban') and
//         starts nothing toward a. Nothing inside the simulation lifts it: not b's loneliness, not anything a does.
//         Lifting the ban does not by itself unbar a; b reaching out does.
//
//  2. Fear (memory of harm)  ->  a safety distance, as movement. The reference: someone with fear >= fear_reject of b
//     steps away only when b is within contact (1). Here (fear_distance): also within d0 (the pair distance of the
//     resonance kernel), one step directly away, the same "withdraw" action and the same value (autonomy 120000); and
//     no company-approach to a third person whose place lies nearer to the feared person than one is now, within d0.
//     It competes with the other needs by the ordinary utility (hunger can come first) - not decided otherwise.
//
//  3. Low closeness or strangeness  ->  nothing here. No rule of this file reads trust, attachment or understanding,
//     so a stranger is never barred; c2's discomfort keeps its own time-limited effects.
//
// Nothing is teleported and no relation value is deleted or reset: every effect is an option removed or a step taken.
// New numbers: none. Borrowed: cooldown, fear_reject, d0, contact, the withdraw value of the fear rule.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const L = node ? require('./love_ref.js') : root.DT_LOVE, C = node ? require('./love_bond_c1.js') : root.DT_LOVE_C1;
  const Q = L.Q, M = L.Arithmetic;
  const C3_VERSION = 'love-bond/0.3.0-c3';
  const C3 = Object.freeze({ hard_refusal: true, bar: true, fear_distance: true });
  const fail = m => { throw new Error(m); };
  const clone = x => JSON.parse(JSON.stringify(x));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const START = ['greet', 'court', 'approach'];
  function c3Config(o) {
    const c = Object.assign({}, C3, o || {});
    Object.keys(c).forEach(k => { if (!has(C3, k) || typeof c[k] !== 'boolean') fail('BAD_C3_CONFIG'); });
    return c;
  }

  class BondWorldC3 extends C.BondWorldC1 {
    // ---- 1c. ban: an outside decision, kept as state
    set_ban(b, a) { if (!has(this.agents, a) || !has(this.agents, b) || a === b) fail('BAN_RANGE'); this.social[b].ban[a] = this.tick; }
    lift_ban(b, a) { if (!has(this.social, b)) fail('BAN_RANGE'); delete this.social[b].ban[a]; }
    banned(social, a) { return has(social.ban, a); }
    feared(a, b) { return this.relation(a, b).fear >= this.bond.fear_reject; }
    // ---- choice: c2's choice, then options are taken away / a step away is added
    policy(actor, snap) {
      const base = super.policy(actor, snap);
      if (!this.social_on) return base;
      const a = snap[actor], c = this.config, bc = this.bond, soc = this._snap_social[actor], visible = base.observed, k3 = this.c3;
      const afraidOf = k3.fear_distance ? Object.keys(visible).sort().filter(b => this.feared(a, b)) : [];
      let removed = 0;
      let candidates = base.alternatives.filter(x => {
        const b = x.target;
        if (b === null || b === undefined || x.kind === 'withdraw') return true;
        let drop = false;
        if (this.banned(soc, b)) drop = true;                                                             // 1c: own ban - starts nothing toward that person
        else if (k3.bar && has(soc.barred, b)) drop = true;                                                // 1b
        else if (k3.hard_refusal && START.indexOf(x.kind) >= 0 && x.social && this.recent(soc.refused, b)) drop = true;   // 1a
        else if (k3.hard_refusal && x.kind === 'court' && this.recent(soc.court_no, b)) drop = true;       // 1a
        else if (x.kind === 'approach' && x.dest && afraidOf.some(f => f !== b && L.distance(x.dest, visible[f].pos) <= bc.d0
                 && L.distance(x.dest, visible[f].pos) < L.distance(a.pos, visible[f].pos))) drop = true;   // 2: no destination nearer to someone feared
        if (drop) removed++;
        return !drop;
      });
      let added = 0;
      afraidOf.forEach(b => {                                                                               // 2: safety distance d0
        const v = visible[b], d = L.distance(a.pos, v.pos);
        if (!a.mobile || d <= c.contact || d > bc.d0) return;                                               // within contact the reference's own rule answers
        const dx = a.pos[0] - v.pos[0], dy = a.pos[1] - v.pos[1];
        const dest = Math.abs(dx) >= Math.abs(dy) ? [a.pos[0] + (dx >= 0 ? 1 : -1), a.pos[1]] : [a.pos[0], a.pos[1] + (dy >= 0 ? 1 : -1)];
        const ctx = this.context(a, v.need || 0);
        const terms = { self: 0, other: 0, information: 0, memory: M.mul(c.memory_weight, this.recall(a, 'withdraw', ctx)), autonomy: M.mul(a.J, 120000),
                        harm: 0, cost: 0 - c.action_cost, resonance: 0 };
        let u = 0; for (const k in terms) u += terms[k];
        candidates.push({ kind: 'withdraw', target: b, dest, terms, utility: u, expected: { self_gain: 0, other_gain: 0, harm: 0, autonomy: 120000 }, context: ctx,
                          resonance: { coherence: 0, interference_ratio: Q }, social: true, fear: true });
        added++;
      });
      if (!removed && !added) return base;
      candidates = candidates.slice().sort(L.order);
      const chosen = Object.assign({}, candidates[0]); chosen.alternatives = candidates; chosen.observed = visible;
      return chosen;
    }
    // ---- the answer and its cause
    reject_cause(b, a, snap, decisions) {
      const tb = snap[b], r = has(tb.relations, a) ? tb.relations[a] : null;
      if (this.banned(this._snap_social[b], a)) return 'ban';
      if (!tb.consent) return 'consent';
      if (r && r.fear >= this.bond.fear_reject) return 'fear';
      if (decisions[b].kind === 'withdraw' && decisions[b].target === a) return decisions[b].discomfort ? 'discomfort' : 'fear';
      return null;
    }
    respond(b, a, kind, snap, decisions) {
      if (this.banned(this._snap_social[b], a)) return 'reject';                                            // 1c: nothing outweighs it
      return super.respond(b, a, kind, snap, decisions);
    }
    _respond(o, b, k, kind, snap, decisions) {
      super._respond(o, b, k, kind, snap, decisions);
      if (o.response === 'reject') o.reject_cause = this.reject_cause(b, k, snap, decisions);
    }
    _commitSocial(k, b, kind, o, a, relief) {
      super._commitSocial(k, b, kind, o, a, relief);
      if (this.c3.bar && o.response === 'reject' && (o.reject_cause === 'ban' || o.reject_cause === 'consent' || o.reject_cause === 'fear')) {
        this.social[k].barred[b] = this.tick; this._note(k, b, 'barred');
      }
      // k itself reached out to b (greeting or courting): if b was barred from k, k has lifted it
      if (has(this.social[b].barred, k)) { delete this.social[b].barred[k]; delete this.social[b].refused[k]; this._note(k, b, 'unbarred'); }
    }
    validate_bond() {
      super.validate_bond();
      for (const k in this.social) for (const book of ['ban', 'barred']) {
        if (!this.social[k][book]) fail('C3_BOOK_MISSING');
        for (const b in this.social[k][book]) if (!has(this.agents, b) || b === k) fail('C3_BOOK_RANGE');
      }
      return true;
    }
    relations_report() {
      const out = super.relations_report();
      Object.keys(out).forEach(key => { const [x, y] = key.split('|');
        if (has(this.social[x].barred, y)) out[key].tags.push('barred:' + x); if (has(this.social[y].barred, x)) out[key].tags.push('barred:' + y);
        if (has(this.social[x].ban, y)) out[key].tags.push('ban:' + x); if (has(this.social[y].ban, x)) out[key].tags.push('ban:' + y); });
      return out;
    }
    state() { const s = super.state(); s.c3_version = C3_VERSION; s.c3 = clone(this.c3); return s; }
    static restore(s, source) {
      if (s.c3_version !== C3_VERSION) fail('C3_VERSION_MISMATCH');
      const b = clone(s), c3 = c3Config(s.c3); delete b.c3_version; delete b.c3;
      for (const k in b.social) if (!b.social[k].ban || !b.social[k].barred) fail('C3_BOOK_MISSING');
      const books = {}; for (const k in b.social) { books[k] = { ban: b.social[k].ban, barred: b.social[k].barred }; }
      const w = C.BondWorldC1.restore(b, source); Object.setPrototypeOf(w, BondWorldC3.prototype); w.c3 = c3;
      for (const k in w.social) { w.social[k].ban = clone(books[k].ban); w.social[k].barred = clone(books[k].barred); }
      w.validate_bond(); return w;
    }
  }
  // A reference world continued under c2 + c3: same state, plus empty books.
  function upgrade(world, source, c1, c3) {
    const w = C.upgrade(world, source, c1); Object.setPrototypeOf(w, BondWorldC3.prototype); w.c3 = c3Config(c3);
    for (const k in w.social) { if (!w.social[k].ban) w.social[k].ban = {}; if (!w.social[k].barred) w.social[k].barred = {}; }
    w.validate_bond(); return w;
  }
  const api = { C3_VERSION, C3, c3Config, BondWorldC3, upgrade };
  if (node) module.exports = api; else root.DT_LOVE_C3 = api;
})(this);
