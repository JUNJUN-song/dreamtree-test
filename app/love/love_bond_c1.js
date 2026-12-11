// love-bond/0.2.0-c2 (candidate, 2026-12-10; c1 of 2026-12-09 + refusals raise discomfort) - two things the reference (love-bond/0.1.0-candidate) does not have.
// The reference port (love_ref.js) is NOT changed: this file is a subclass next to it. Not equal to Python by design.
//
//  (A) Discomfort with someone who does not fit, and drifting apart (adults toward adults).
//      Per directed pair a -> b a number D in [0, Q] (social[a].discomfort[b]): the share of misfit in what a has felt
//      near b. No evidence = Q / 2 (neutral, like the reference's starting trust).
//      While a sees b (distance <= perception), every tick, with rho = attraction(a, b, d) (the existing pair resonance,
//      already scaled by the distance kernel) and eta = learning * comprehension(a) (the existing learning speed):
//          D <- advance(D, eta * max(0, -rho), eta * max(0, rho))
//      so D settles at misfit / (misfit + fit) of the recent weeks. While a does not see b, D stays (memory).
//      a's own limit (user decision 2026-12-09: "사람마다 다른 한계"):  limit(a) = S(a), a's own self-stability. No new number.
//      When D >= limit(a):  a starts no greeting / courting / company-approach toward b, answers b's greeting or
//      courting with "decline", and steps away when b is within near = d0 / 2 (the existing "withdraw" action, same value
//      as the fear rule: autonomy 120000). A partnership ends when either side is past its limit.
//      Refusals add up (user decision 2026-12-10: people do court again, but "거절이 쌓이면 불편도가 늘어남"): when a's
//      greeting or courting of b is not accepted, D <- advance(D, eta * (courting ? 250000 : 50000), 0) - the same two
//      amounts by which the reference lowers a's desire on a refusal. Switch: rejection.
//      Trial switch only (NOT a decided rule): misfit_weight (1 = as above; 2 = misfit counts double, the 2 : 1 of the
//      reference's fear rule) for the "by default people are uneasy with people" proposal.
//      Children are left out (nobody steps away from a child, a child from nobody): sharing food and teaching never
//      depended on this number anyway.
//
//  (B) Once a serious exchange has begun, keeping a distance from other people one could be drawn to.
//      serious(a, b) (user decision: "서로 관심이 생겼을 때"), from what a can know: they are partners, OR a's own desire
//      for b is at the court threshold and a courtship between them has been accepted in either direction.
//      Someone with a serious other (user decision: "다가가지 않음, 인사는 됨"), toward every other eligible person c:
//      no company-approach, no courting, desire for c does not grow (it can still fall), a courtship from c is declined.
//      Greeting when they meet, sharing food and teaching stay as they are.
//
// New numbers: none of its own. Borrowed: limit = S, near = d0 / 2, neutral start Q / 2, withdraw value of the fear rule.
(function (root) {
  'use strict';
  const L = (typeof module !== 'undefined' && module.exports) ? require('./love_ref.js') : root.DT_LOVE;
  const Q = L.Q, M = L.Arithmetic, World = L.World;
  const C1_VERSION = 'love-bond/0.2.0-c2';
  const C1 = Object.freeze({ discomfort: true, commitment: true, rejection: true, misfit_weight: 1 });
  const fail = m => { throw new Error(m); };
  const fdiv = (a, b) => Math.floor(a / b);
  const clone = x => JSON.parse(JSON.stringify(x));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function c1Config(o) {
    const c = Object.assign({}, C1, o || {});
    Object.keys(c).forEach(k => { if (!has(C1, k)) fail('BAD_C1_CONFIG'); });
    if (typeof c.discomfort !== 'boolean' || typeof c.commitment !== 'boolean' || typeof c.rejection !== 'boolean' || (c.misfit_weight !== 1 && c.misfit_weight !== 2)) fail('BAD_C1_CONFIG');
    return c;
  }

  class BondWorldC1 extends L.BondWorld {
    constructor(agents, source, people, cfg, bond, scenario, warehouse, c1) {
      super(agents, source, people, cfg, bond, scenario, warehouse);
      if (agents === World.RESTORE) return;
      this.c1 = c1Config(c1);
      for (const k in this.social) this.social[k].discomfort = {};
    }
    // ---- (A) discomfort
    comprehension(a) { return 250000 + M.mul(750000, fdiv(a.K + a.R + a.P, 3)); }          // the reference's own expression (learn)
    limit(a) { return a.S; }
    adults(a, b) { return this.people[a].stage === 'adult' && this.people[b].stage === 'adult'; }
    discomfort(social, b) { return has(social.discomfort, b) ? social.discomfort[b] : Q / 2; }
    over(actor, a, social, b) { return this.c1.discomfort && this.adults(actor, b) && this.discomfort(social, b) >= this.limit(a); }
    // ---- (B) a serious other
    serious(actor, b, social, allSocial) {
      if (!this.eligible(actor, b) || !this.eligible(b, actor)) return false;
      if (this.partner_of(actor) === b) return true;
      const des = has(social.desire, b) ? social.desire[b] : 0;
      return des >= this.bond.court_threshold && (has(social.court_ok, b) || has(allSocial[b].court_ok, actor));
    }
    committed_to(actor, social, allSocial) {
      if (!this.c1.commitment) return [];
      return this.ids().filter(b => b !== actor && this.serious(actor, b, social, allSocial));
    }
    // ---- choice: the reference's choice, then the two rules take options away / add "step away"
    policy(actor, snap) {
      const base = super.policy(actor, snap);
      if (!this.social_on) return base;
      const a = snap[actor], c = this.config, bc = this.bond, soc = this._snap_social[actor], visible = base.observed;
      const mine = this.committed_to(actor, soc, this._snap_social);
      let candidates = base.alternatives.filter(x => {
        if (!x.social || x.target === null) return true;
        if (this.over(actor, a, soc, x.target)) return false;                                                   // (A) no greeting / courting / approach
        if (mine.length && mine.indexOf(x.target) < 0 && this.eligible(actor, x.target) && (x.kind === 'approach' || x.kind === 'court')) return false;   // (B)
        return true;
      });
      Object.keys(visible).sort().forEach(b => {
        const v = visible[b];
        if (!v.consent || !a.mobile || !this.over(actor, a, soc, b)) return;
        const r = this.relation(a, b);
        if (r.fear >= bc.fear_reject) return;                                                                    // the fear rule already answers
        const dx = a.pos[0] - v.pos[0], dy = a.pos[1] - v.pos[1], d = Math.abs(dx) + Math.abs(dy);
        if (2 * d > bc.d0) return;
        const dest = Math.abs(dx) >= Math.abs(dy) ? [a.pos[0] + (dx >= 0 ? 1 : -1), a.pos[1]] : [a.pos[0], a.pos[1] + (dy >= 0 ? 1 : -1)];
        const ctx = this.context(a, v.need || 0);
        const terms = { self: 0, other: 0, information: 0, memory: M.mul(c.memory_weight, this.recall(a, 'withdraw', ctx)), autonomy: M.mul(a.J, 120000),
                        harm: 0, cost: 0 - c.action_cost, resonance: 0 };
        let u = 0; for (const k in terms) u += terms[k];
        candidates.push({ kind: 'withdraw', target: b, dest, terms, utility: u, expected: { self_gain: 0, other_gain: 0, harm: 0, autonomy: 120000 }, context: ctx,
                          resonance: { coherence: 0, interference_ratio: Q }, social: true, discomfort: true });
      });
      candidates = candidates.slice().sort(L.order);
      const chosen = Object.assign({}, candidates[0]); chosen.alternatives = candidates; chosen.observed = visible;
      return chosen;
    }
    respond(b, a, kind, snap, decisions) {
      const ans = super.respond(b, a, kind, snap, decisions);
      if (ans !== 'accept') return ans;
      const soc = this._snap_social[b];
      if (this.over(b, snap[b], soc, a)) return 'decline';
      if (kind === 'court') { const mine = this.committed_to(b, soc, this._snap_social); if (mine.length && mine.indexOf(a) < 0) return 'decline'; }
      return ans;
    }
    learn(who, actor, target, snap, decision, outcome, eid, visibility) {
      const other = who === actor ? target : actor, s = this.social[who];
      const social = L.SOCIAL.indexOf(outcome.kind) >= 0 && (who === actor || who === target) && other !== null && s;
      const des0 = social && has(s.desire, other) ? s.desire[other] : null, res0 = social && has(s.residual, 'd:' + other) ? s.residual['d:' + other] : null;
      const data = super.learn(who, actor, target, snap, decision, outcome, eid, visibility);
      if (social && this.c1.commitment) {
        const mine = this.committed_to(who, this._snap_social[who], this._snap_social), now = has(s.desire, other) ? s.desire[other] : 0;
        if (mine.length && mine.indexOf(other) < 0 && now > (des0 === null ? 0 : des0)) {                       // (B) desire for someone else does not grow
          if (des0 === null) delete s.desire[other]; else s.desire[other] = des0;
          if (res0 === null) delete s.residual['d:' + other]; else s.residual['d:' + other] = res0;
          if (data.bond) { data.bond.after.desire = des0 === null ? 0 : des0; data.bond.held = true; }
        }
      }
      if (social && this.c1.discomfort && this.c1.rejection && who === actor && this.adults(who, other) && has(outcome, 'response') && outcome.response !== 'accept') {
        const old = snap[who], eta = M.mul(this.config.learning, M.mul(visibility, this.comprehension(old)));     // the learning speed of the reference's own learn()
        const key = 'x:' + other, yr = M.advance(this.discomfort(s, other), has(s.residual, key) ? s.residual[key] : 0, M.mul(eta, outcome.kind === 'court' ? 250000 : 50000), 0);
        s.discomfort[other] = yr[0]; s.residual[key] = yr[1];
        if (data.bond) data.bond.discomfort = yr[0];
      }
      return data;
    }
    _afterEvents() {
      if (this.social_on && this.c1.discomfort) {
        const c = this.config, ids = this.ids();
        ids.forEach(x => {
          const a = this.agents[x], s = this.social[x], eta = M.mul(c.learning, this.comprehension(a));
          ids.forEach(y => {
            if (y === x || !this.adults(x, y)) return;
            const d = L.distance(a.pos, this.agents[y].pos);
            if (d > c.perception) return;
            const rho = this.attraction(x, y, d), p = this.c1.misfit_weight * M.mul(eta, Math.max(0, -rho)), n = M.mul(eta, Math.max(0, rho));
            if (p === 0 && n === 0) return;
            const D0 = this.discomfort(s, y), key = 'x:' + y, res = has(s.residual, key) ? s.residual[key] : 0;
            const yr = M.advance(D0, res, p, n); s.discomfort[y] = yr[0]; s.residual[key] = yr[1];
          });
        });
      }
      super._afterEvents();
      if (!this.social_on || !this.c1.discomfort) return;
      const keep = [];
      this.partners.forEach(pr => {
        const x = pr[0], y = pr[1];
        if (this.over(x, this.agents[x], this.social[x], y) || this.over(y, this.agents[y], this.social[y], x)) {
          this._note(x, y, 'parted'); this._note(x, y, 'parted:discomfort'); delete this.social[x].court_ok[y]; delete this.social[y].court_ok[x];
        } else keep.push([x, y]);
      });
      this.partners = keep;
    }
    validate_bond() {
      super.validate_bond();
      for (const k in this.social) { const dm = this.social[k].discomfort; if (!dm) fail('DISCOMFORT_MISSING'); for (const b in dm) if (!(dm[b] >= 0 && dm[b] <= Q)) fail('DISCOMFORT_RANGE'); }
      return true;
    }
    relations_report() {
      const out = super.relations_report();
      Object.keys(out).forEach(key => {
        const xy = key.split('|'), x = xy[0], y = xy[1], dx = this.discomfort(this.social[x], y), dy = this.discomfort(this.social[y], x);
        out[key].discomfort = [dx, dy]; out[key].limit = [this.limit(this.agents[x]), this.limit(this.agents[y])];
        if (this.over(x, this.agents[x], this.social[x], y)) out[key].tags.push('uncomfortable:' + x);
        if (this.over(y, this.agents[y], this.social[y], x)) out[key].tags.push('uncomfortable:' + y);
        if (this.serious(x, y, this.social[x], this.social) && this.serious(y, x, this.social[y], this.social) && out[key].tags.indexOf('partners') < 0) out[key].tags.push('serious');
      });
      return out;
    }
    state() { const s = super.state(); s.c1_version = C1_VERSION; s.c1 = clone(this.c1); return s; }
    static restore(s, source) {
      if (s.c1_version !== C1_VERSION) fail('C1_VERSION_MISMATCH');
      if (s.bond_version !== L.BOND_VERSION) fail('BOND_VERSION_MISMATCH');
      const base = clone(s); ['c1_version', 'c1', 'bond_version', 'bond', 'people', 'social', 'partners', 'pairlog', 'social_on'].forEach(k => { delete base[k]; });
      const w = L.ResonantWorld._restoreResonant(new BondWorldC1(World.RESTORE), base, source);
      w.bond = L.bondConfig(s.bond); w.people = clone(s.people); w.social = clone(s.social); w.partners = clone(s.partners); w.pairlog = clone(s.pairlog);
      w.social_on = s.social_on; w._snap_social = null; w.formed = []; w.c1 = c1Config(s.c1);
      w.validate_bond(); return w;
    }
  }

  // A reference world (any tick) continued under the candidate rules: same state, plus empty discomfort books.
  function upgrade(world, source, c1) {
    const s = world.state(); s.c1_version = C1_VERSION; s.c1 = c1Config(c1);
    for (const k in s.social) if (!has(s.social[k], 'discomfort')) s.social[k].discomfort = {};
    return BondWorldC1.restore(s, source);
  }
  const api = { C1_VERSION, C1, c1Config, BondWorldC1, upgrade };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DT_LOVE_C1 = api;
})(this);
