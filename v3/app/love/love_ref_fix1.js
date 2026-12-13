// love-bond residual fix 1 (2026-12-10) - an ERROR fix only, no behaviour rule is added or changed.
// The reference port (love_ref.js, equal to the Python original) is NOT changed: this file wraps a world class next to it.
//
// What was wrong (reproduced, docs/love/residual/):
//   A relation value (trust / attachment / understanding / fear of a toward b) is ONE number on the visible grid, x / Q.
//   Arithmetic.advance carries its sub-grid remainder:  internal = (x * Q + residual) / Q^2.
//   The reference keeps TWO remainders for that one number:
//     base layer   World.learn      agents[a].precision['relation:<b>:<field>']
//     bond layer   BondWorld.learn  social[a].residual['t:<b>' | 'a:<b>' | 'u:<b>' | 'f:<b>']
//   Each layer adds the remainder of ITS last update to an x the OTHER layer has moved since. Near the edge this leaves
//   the range: understanding reaches x = Q through the bond layer (remainder <= 0 there), then the base layer adds its
//   own old positive remainder: internal > Q^2 -> BAD_RESIDUAL (bond8: tick 1852 reference, tick 1680 candidate c2).
//
// The fix: one number, one remainder. During learn() the bond layer's four relation keys are the SAME cell as the base
// layer's key (a redirect, no copy):  't:<b>' -> precision['relation:<b>:trust'], 'a:' attachment, 'u:' understanding,
// 'f:' fear. Desire ('d:<b>') and the candidate's discomfort ('x:<b>') had one book each already and stay where they are.
//
// The edges need no extra rule: from 0 <= internal <= Q^2, advance gives Q * (internal + p * Q) / (Q + p + n), which is
// again inside [0, Q^2] for p, n >= 0, and rounding to the grid keeps |residual| <= Q / 2. So with ONE remainder per
// value x = Q implies residual <= 0 and x = 0 implies residual >= 0 by themselves. Nothing is clamped, nothing is
// cleared, no error is swallowed; validate_books() checks exactly this after every tick and after every restore.
//
// States of the reference that already hold the second book are refused (the two books cannot be merged: which one
// belongs to the present x is not recorded). Start from a new world.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const L = node ? require('./love_ref.js') : root.DT_LOVE;
  const FIX_VERSION = 'love-residual-fix/1';
  const Q = L.Q, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const fail = code => { throw new Error(code); };
  const FIELD = { t: 'trust', a: 'attachment', u: 'understanding', f: 'fear' };
  const split = key => { if (typeof key !== 'string' || key.length < 3 || key[1] !== ':' || !has(FIELD, key[0])) return null; return 'relation:' + key.slice(2) + ':' + FIELD[key[0]]; };

  // social[a].residual as the bond layer sees it during learn(): relation keys live in the base book.
  function oneBook(residual, precision) {
    return new Proxy(residual, {
      get(t, k) { const m = split(k); return m ? precision[m] : t[k]; },
      set(t, k, v) { const m = split(k); if (m) precision[m] = v; else t[k] = v; return true; },
      has(t, k) { const m = split(k); return m ? has(precision, m) : k in t; },
      deleteProperty(t, k) { const m = split(k); if (m) delete precision[m]; else delete t[k]; return true; },
      getOwnPropertyDescriptor(t, k) { const m = split(k); if (!m) return Object.getOwnPropertyDescriptor(t, k); return has(precision, m) ? { value: precision[m], writable: true, enumerable: true, configurable: true } : undefined; },
    });
  }
  const inRange = (x, r) => Number.isInteger(r) && Math.abs(r) <= Q / 2 && x * Q + r >= 0 && x * Q + r <= Q * Q;

  const cache = new Map();
  // fixed(Base): Base is L.BondWorld or a subclass of it (the candidate). Same rules, one remainder per relation value.
  function fixed(Base) {
    if (cache.has(Base)) return cache.get(Base);
    class Fixed extends Base {
      learn(who, actor, target, snap, decision, outcome, eid, visibility) {
        const s = this.social && this.social[who], a = this.agents[who];
        if (!s) return super.learn(who, actor, target, snap, decision, outcome, eid, visibility);
        const plain = s.residual; s.residual = oneBook(plain, a.precision);
        try { return super.learn(who, actor, target, snap, decision, outcome, eid, visibility); } finally { s.residual = plain; }
      }
      // every value that has a remainder: the pair (x, residual) is a state inside [0, 1]
      validate_books() {
        for (const k in this.agents) {
          const a = this.agents[k], s = this.social[k];
          for (const key in a.precision) {
            const m = /^relation:(.+):(trust|attachment|understanding|fear)$/.exec(key);
            const x = m ? (has(a.relations, m[1]) ? a.relations[m[1]][m[2]] : null) : (has(a, key) ? a[key] : null);
            if (x !== null && !inRange(x, a.precision[key])) fail('BOOK_RANGE ' + k + ' ' + key);
          }
          for (const key in s.residual) {
            if (split(key)) fail('SECOND_BOOK ' + k + ' ' + key);
            const o = key.slice(2), x = key[0] === 'd' ? (has(s.desire, o) ? s.desire[o] : 0) : key[0] === 'x' && s.discomfort ? (has(s.discomfort, o) ? s.discomfort[o] : Q / 2) : null;
            if (x !== null && !inRange(x, s.residual[key])) fail('BOOK_RANGE ' + k + ' ' + key);
          }
        }
        return true;
      }
      validate_bond() { super.validate_bond(); if (this.social) this.validate_books(); return true; }
      state() { const s = super.state(); s.fix_version = FIX_VERSION; return s; }
      static restore(s, source) {
        if (s.fix_version !== FIX_VERSION) fail('FIX_VERSION_MISMATCH');
        const b = JSON.parse(JSON.stringify(s)); delete b.fix_version;
        const w = Base.restore(b, source); Object.setPrototypeOf(w, Fixed.prototype); w.validate_books(); return w;
      }
    }
    cache.set(Base, Fixed); return Fixed;
  }
  // A NEW world (no second book yet) continued under the fixed class. Same state, same hash chain so far.
  function adopt(world) {
    for (const k in world.social) for (const key in world.social[k].residual) if (split(key)) fail('FIX_NEEDS_NEW_WORLD');
    const F = fixed(Object.getPrototypeOf(world).constructor); Object.setPrototypeOf(world, F.prototype); world.validate_books(); return world;
  }
  const api = { FIX_VERSION, fixed, adopt, oneBook };
  if (node) module.exports = api; else root.DT_LOVE_FIX1 = api;
})(this);
