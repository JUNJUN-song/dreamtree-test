// love-browser/1.0 - the WHOLE Python reference of the love algorithm, ported rule by rule to JavaScript.
//
// Reference (read-only, never changed): DreamTree_LoveResonance_V06
//   love_sim/numeric.py    fixed-point arithmetic, Q = 1 000 000, round half to even         -> Arithmetic
//   love_sim/model.py      love-causality/0.5.0-rc1: food, eating, resting, foraging, sharing,
//                          teaching, taking, approach / withdraw, witnesses that learn, memory,
//                          the hash-chained event ledger                                      -> World
//   love_sim/resonance.py  love-resonance/0.6.0-candidate: five-mode susceptibility            -> ResonantWorld
//   love_sim/bond.py       love-bond/0.1.0-candidate: company need, greet / court, the other's
//                          own answer, partnership only when both chose                       -> BondWorld
//   love_sim/storage.py    append-only journal + checkpoints                                  -> Store
//
// NOTHING NEW IS DECIDED HERE. No formula, constant, order or tie rule is added, removed or tuned. Where the reference has
// a quirk it is kept as it is and marked "(as in the reference)". The Core is only read (through the source object).
//
// PRECISION CONTRACT (docs/CLAUDE_HANDOFF_KO.md of the package): integers only, the same rounding (half to even), the same
// tie order of candidates, the same snapshot / reservation / rotation order. Products that do not fit 2^53 are done with
// BigInt, so every result is the exact integer the Python code gets. The event ids and the hash chain (sha256 of the
// canonical JSON: sorted keys, no spaces) are the same bytes as Python's, so two runs can be compared tick by tick.
(function (root) {
  'use strict';
  const Q = 1000000, TICK_US = 21600000000, MAX_SAFE = Number.MAX_SAFE_INTEGER;
  const VERSION = 'love-causality/0.5.0-rc1', RESONANCE_VERSION = 'love-resonance/0.6.0-candidate', BOND_VERSION = 'love-bond/0.1.0-candidate';
  const PORT = 'love-browser/1.0';
  const UNIT_FIELDS = ['S', 'K', 'G', 'X', 'J', 'R', 'P', 'hunger', 'fatigue', 'skill'];
  const ACTIONS = ['eat', 'rest', 'forage', 'share', 'teach', 'approach', 'withdraw', 'wait', 'take'];
  const SOCIAL = ['greet', 'court'];
  const fail = m => { throw new Error(m); };
  const isInt = x => typeof x === 'number' && Number.isSafeInteger(x);
  const fdiv = (a, b) => Math.floor(a / b);                 // Python // for the non-negative small values it is used on
  const clone = x => JSON.parse(JSON.stringify(x));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ---------------------------------------------------------------- canonical JSON + sha256 (model.encode / model.digest)
  function encode(v) {
    if (v === null) return 'null';
    const t = typeof v;
    if (t === 'number') { if (!Number.isSafeInteger(v)) fail('ENCODE_NUMBER'); return String(v); }     // -0 prints as 0
    if (t === 'boolean') return v ? 'true' : 'false';
    if (t === 'string') return JSON.stringify(v);
    if (Array.isArray(v)) { let s = '['; for (let i = 0; i < v.length; i++) s += (i ? ',' : '') + encode(v[i]); return s + ']'; }
    if (t === 'object') {
      const keys = Object.keys(v).sort(); let s = '{';
      for (let i = 0; i < keys.length; i++) s += (i ? ',' : '') + JSON.stringify(keys[i]) + ':' + encode(v[keys[i]]);
      return s + '}';
    }
    return fail('ENCODE_TYPE');
  }
  const K256 = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const W256 = new Uint32Array(64);
  function utf8(s) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
    const e = unescape(encodeURIComponent(s)), b = new Uint8Array(e.length); for (let i = 0; i < e.length; i++) b[i] = e.charCodeAt(i); return b;
  }
  function sha256Pure(text) {
    const src = utf8(text), n = src.length, total = ((n + 9 + 63) >> 6) << 6, b = new Uint8Array(total);
    b.set(src); b[n] = 0x80;
    const bits = n * 8, hi = Math.floor(bits / 4294967296), lo = bits >>> 0;
    b[total - 8] = hi >>> 24; b[total - 7] = hi >>> 16; b[total - 6] = hi >>> 8; b[total - 5] = hi;
    b[total - 4] = lo >>> 24; b[total - 3] = lo >>> 16; b[total - 2] = lo >>> 8; b[total - 1] = lo;
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = W256;
    for (let o = 0; o < total; o += 64) {
      for (let i = 0; i < 16; i++) { const j = o + i * 4; w[i] = (b[j] << 24) | (b[j + 1] << 16) | (b[j + 2] << 8) | b[j + 3]; }
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3), s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let a = h0, bb = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7)), ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K256[i] + w[i]) | 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10)), mj = (a & bb) ^ (a & c) ^ (bb & c);
        const t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + bb) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    const hex = x => ('00000000' + (x >>> 0).toString(16)).slice(-8);
    return hex(h0) + hex(h1) + hex(h2) + hex(h3) + hex(h4) + hex(h5) + hex(h6) + hex(h7);
  }
  // In Node the built-in hash is used for speed (same bytes in, same hex out: checked by the tests); browsers use sha256Pure.
  let nativeHash = null;
  if (typeof module !== 'undefined' && module.exports && typeof require === 'function') {
    try { const cr = require('crypto'); nativeHash = s => cr.createHash('sha256').update(s, 'utf8').digest('hex'); } catch (e) { nativeHash = null; }
  }
  let hasher = nativeHash || sha256Pure;
  function useNativeHash(on) { hasher = on && nativeHash ? nativeHash : sha256Pure; }
  const sha256 = s => hasher(s);
  const digest = v => hasher(encode(v));

  // ---------------------------------------------------------------- numeric.py
  function checkUnit(x) { if (!isInt(x) || x < 0 || x > Q) fail('UNIT_RANGE'); }
  function divEven(n, d) {                                   // exact for safe integers
    if (!isInt(n) || !isInt(d) || d <= 0) fail('BAD_RATIO');
    const a = Math.abs(n), r = a % d, q = (a - r) / d, up = (r > d - r) || (r === d - r && q % 2 === 1);
    return ((n < 0 ? -1 : 1) * (q + (up ? 1 : 0))) || 0;
  }
  function divEvenBig(n, d) {                                // BigInt in, safe integer out
    if (d <= 0n) fail('BAD_RATIO');
    const neg = n < 0n, a = neg ? -n : n, q = a / d, r = a - q * d;
    const x = (2n * r > d || (2n * r === d && (q & 1n) === 1n)) ? q + 1n : q, out = Number(neg ? -x : x);
    if (!Number.isSafeInteger(out)) fail('RATIO_RANGE');
    return out || 0;
  }
  // round_half_even(a * b / d) for integers a, b, d: the product is taken in BigInt when it does not fit 2^53
  function mulDiv(a, b, d) {
    if (!isInt(a) || !isInt(b) || !isInt(d) || d <= 0) fail('BAD_RATIO');
    const p = a * b;
    return Math.abs(p) <= MAX_SAFE ? divEven(p, d) : divEvenBig(BigInt(a) * BigInt(b), BigInt(d));
  }
  const HALF2 = (Q / 2) * (Q / 2), HALF2Q = BigInt(Q) * BigInt(HALF2);
  const M = {
    ratio: divEven,
    mul(a, b) { return mulDiv(a, b, Q); },
    bound(x, p, n) { checkUnit(x); if (Math.min(p, n) < 0) fail('NEGATIVE_RATE'); return mulDiv(Q, x + p, Q + p + n); },
    // Carries the sub-grid remainder: internal state = (x*Q + residual) / Q^2, the visible grid is x / Q.
    advance(x, residual, p, n) {
      checkUnit(x);
      if (!isInt(residual) || Math.abs(residual) > Q / 2 || !isInt(p) || !isInt(n) || Math.min(p, n) < 0) fail('BAD_RESIDUAL');
      const internal = x * Q + residual;
      if (internal < 0 || internal > Q * Q) fail('BAD_RESIDUAL');
      const after = mulDiv(Q, internal + p * Q, Q + p + n), visible = divEven(after, Q);
      return [visible, after - visible * Q];
    },
    value(x, target, rate) {
      if (!(x >= -Q && x <= Q && target >= -Q && target <= Q && rate >= 0 && rate <= Q)) fail('VALUE_RANGE');
      return divEven(Q * x + rate * target, Q + rate);
    },
    similarity(c, e) {                                       // rational kernel of the reference
      let d2 = 0; for (let i = 0; i < c.length && i < e.length; i++) d2 += (c[i] - e[i]) * (c[i] - e[i]);
      return divEvenBig(HALF2Q, BigInt(HALF2 + d2));
    }
  };
  // 2 * <a, b> / (|a|^2 + |b|^2) on the Q grid (resonance.coherence / bond.attraction)
  function coherence2(a, b) {
    let den = 0, num = 0;
    for (let i = 0; i < a.length; i++) { den += a[i] * a[i] + b[i] * b[i]; num += a[i] * b[i]; }
    if (!isInt(den) || !isInt(num)) fail('COHERENCE_RANGE');
    return den ? mulDiv(2 * Q, num, den) : 0;
  }

  // ---------------------------------------------------------------- model.py: records
  const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  function moveToward(p, q) {
    let x = p[0], y = p[1];
    if (x !== q[0]) x += q[0] > x ? 1 : -1; else if (y !== q[1]) y += q[1] > y ? 1 : -1;
    return [x, y];
  }
  const newRelation = o => Object.assign({ trust: Q / 2, attachment: 0, understanding: 0, possession: 0, fear: 0 }, o || {});
  function agent(id, pos, o) {
    return Object.assign({ id, pos: [pos[0], pos[1]], food: 3, hunger: 350000, metabolism: 35000, fatigue: 150000,
      S: 650000, K: 250000, G: 150000, X: 300000, J: 800000, R: 750000, P: 650000, skill: 0, consent: true, request: true, mobile: true,
      role: 'resident', relations: {}, memory: {}, last_sources: [], boundaries: {}, precision: {} }, o || {});
  }
  const CONFIG = Object.freeze({ hunger_step: 35000, fatigue_step: 12000, food_relief: 300000, reserve: 1, perception: 4, contact: 1,
    patch_capacity: 16, replenish: 8, learning: 100000, memory_weight: 160000, other_weight: 2200000, action_cost: 30000,
    externality_weight: 900000, allow_take: false, learn: true, observe: true, generalize: true });
  const CONFIG_BOOL = ['allow_take', 'learn', 'observe', 'generalize'];
  function config(o) {
    const c = Object.assign({}, CONFIG, o || {});
    Object.keys(c).forEach(k => { if (!has(CONFIG, k)) fail('BAD_CONFIG'); });
    validateConfig(c); return c;
  }
  function validateConfig(c) {
    Object.keys(CONFIG).forEach(k => {
      const v = c[k];
      if (CONFIG_BOOL.indexOf(k) >= 0) { if (typeof v !== 'boolean') fail('BAD_CONFIG'); }
      else if (!isInt(v) || v < 0) fail('BAD_CONFIG');
    });
    if (c.food_relief <= 0 || c.patch_capacity <= 0 || c.contact > c.perception || c.learning > Q) fail('BAD_CONFIG');
    if (Math.max(c.hunger_step, c.fatigue_step) > Q) fail('BAD_CONFIG');
  }
  // candidate order: (-utility, kind, target or '', dest or [])  - exact ties are broken by meaning, never by chance
  function cmpStr(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function cmpList(a, b) { for (let i = 0; i < a.length && i < b.length; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return a.length - b.length; }
  function order(x, y) {
    return (y.utility - x.utility) || cmpStr(x.kind, y.kind) || cmpStr(x.target || '', y.target || '') || cmpList(x.dest || [], y.dest || []);
  }
  const sumTerms = t => { let s = 0; for (const k in t) s += t[k]; return s; };

  // ---------------------------------------------------------------- model.py: World
  class World {
    constructor(agents, cfg, scenario, warehouse) {
      if (agents === World.RESTORE) return;                  // filled in by restore()
      this.config = config(cfg);
      const ids = agents.map(a => a.id);
      if (new Set(ids).size !== ids.length) fail('DUPLICATE_AGENT');
      this.agents = {};
      agents.slice().sort((a, b) => cmpStr(a.id, b.id)).forEach(a => { this.agents[a.id] = clone(a); });
      this.math = M; this.tick = 0; this.scenario = scenario === undefined ? 'custom' : scenario;
      this.patch_pos = [-2, 0]; this.patch = this.config.patch_capacity; this.warehouse = warehouse === undefined ? 10000000 : warehouse;
      this.consumed = 0; this.total = this.warehouse + this.patch + agents.reduce((s, a) => s + a.food, 0);
      this.head = '0'.repeat(64); this.counts = {}; this.last = {}; this.seen_core = [];
      this.core_context = null; this.last_tick_events = []; this.pending_causes = [];
      this.validate();
    }
    ids() { return Object.keys(this.agents).sort(); }
    validate() {
      const c = this.config; validateConfig(c);
      if (this.warehouse < 0 || this.patch < 0 || this.patch > c.patch_capacity || this.consumed < 0) fail('RESOURCE_RANGE');
      let food = 0; for (const k in this.agents) food += this.agents[k].food;
      if (this.total !== this.warehouse + this.patch + this.consumed + food) fail('RESOURCE_CONSERVATION');
      for (const k in this.agents) {
        const a = this.agents[k];
        if (!a.id || !isInt(a.food) || a.food < 0 || !isInt(a.metabolism) || a.metabolism < 0 || a.metabolism > Q) fail('BAD_AGENT');
        if (!Array.isArray(a.pos) || a.pos.length !== 2 || !a.pos.every(isInt)) fail('BAD_POSITION');
        UNIT_FIELDS.forEach(f => checkUnit(a[f]));
        for (const b in a.relations) {
          if (!has(this.agents, b) || b === a.id) fail('BAD_RELATION');
          const r = a.relations[b]; ['trust', 'attachment', 'understanding', 'possession', 'fear'].forEach(f => checkUnit(r[f]));
        }
        for (const p in a.precision) { const v = a.precision[p]; if (!isInt(v) || Math.abs(v) > Q / 2) fail('BAD_RESIDUAL'); }
        for (const mk in a.memory) { const mm = a.memory[mk]; if (!(mm.value >= -Q && mm.value <= Q) || mm.count < 1) fail('BAD_MEMORY'); }
      }
      return true;
    }
    snapshot() { return clone(this.agents); }
    // What others may see of a person: no traits, trust, memories, intention or exact hunger.
    public(a) {
      return { id: a.id, pos: [a.pos[0], a.pos[1]], need: a.request ? fdiv(a.hunger, 100000) * 100000 : null, consent: a.consent,
               skill: fdiv(a.skill, 100000) * 100000, food_visible: a.food };
    }
    observe(actor, snap) {
      const a = snap[actor], out = {};
      for (const k in snap) if (k !== actor && distance(a.pos, snap[k].pos) <= this.config.perception) out[k] = this.public(snap[k]);
      return out;
    }
    relation(a, b) { return has(a.relations, b) ? a.relations[b] : newRelation(); }
    care(a, b) {
      const r = this.relation(a, b), universal = M.mul(a.X, Q - a.G), familiar = M.mul(Q - universal, M.mul(r.attachment, Q - r.possession));
      return Math.min(Q, universal + familiar);
    }
    context(a, other) { return [fdiv(a.hunger, 200000) * 200000, fdiv(other || 0, 200000) * 200000, fdiv(a.fatigue, 200000) * 200000]; }
    recall(a, kind, ctx) {
      if (!this.config.generalize) return 0;
      let sw = 0, swv = 0, n = 0;
      Object.keys(a.memory).sort().forEach(k => {
        if (k.split(':')[0] !== kind) return;
        const mm = a.memory[k], w = M.similarity(ctx, mm.context); sw += w; swv += w * mm.value; n++;
      });
      return n ? divEven(swv, sw) : 0;
    }
    policy(actor, snap) {
      const a = snap[actor], c = this.config, visible = this.observe(actor, snap), candidates = [];
      const add = (kind, o) => {
        const target = o.target === undefined ? null : o.target, dest = o.dest || null;
        const selfGain = o.self_gain || 0, otherGain = o.other_gain || 0, harm = o.harm || 0, cost = o.cost || 0, autonomy = o.autonomy || 0, info = o.info || 0;
        const otherNeed = target !== null && has(visible, target) ? (visible[target].need || 0) : 0;
        const ctx = this.context(a, otherNeed), care = target ? this.care(a, target) : 0;
        // Each physical consequence has one owner. The actor's burden only appears as cost.
        const terms = { self: M.mul(500000 + fdiv(a.S, 2), selfGain), other: M.mul(c.other_weight, M.mul(care, otherGain)), information: info,
                        memory: M.mul(c.memory_weight, this.recall(a, kind, ctx)), autonomy: M.mul(a.J, autonomy),
                        harm: 0 - M.mul(c.externality_weight, M.mul(Math.max(a.J, care), harm)), cost: 0 - cost };
        candidates.push({ kind, target, dest: dest ? [dest[0], dest[1]] : null, terms, utility: sumTerms(terms),
                          expected: { self_gain: selfGain, other_gain: otherGain, harm, autonomy }, context: ctx });
      };
      add('wait', {});
      if (a.food && a.hunger >= 150000) add('eat', { self_gain: Math.min(a.hunger, c.food_relief), cost: 10000 });
      if (a.fatigue > 0) add('rest', { self_gain: Math.min(a.fatigue, 250000), cost: 1000 });
      // Inventory replenishment has real future need value; there is no generic work reward.
      const supply = Math.max(0, 240000 - a.food * 60000);
      if (distance(a.pos, this.patch_pos) <= c.contact && this.patch > 0 && a.food < 6) add('forage', { self_gain: supply, cost: c.action_cost });
      else if (a.mobile && a.food < 3 && this.patch > 0) add('approach', { dest: this.patch_pos, self_gain: fdiv(supply, 2), cost: c.action_cost });
      Object.keys(visible).sort().forEach(b => {
        const v = visible[b], d = distance(a.pos, v.pos), need = v.need || 0, r = this.relation(a, b);
        if (!v.consent) {
          if (d <= c.contact && a.mobile && (has(a.boundaries, b) ? a.boundaries[b] : true)) {
            // Respect manifests as leaving room, never forced affection.
            add('withdraw', { target: b, dest: [a.pos[0] + (a.pos[0] >= v.pos[0] ? 1 : -1), a.pos[1]], autonomy: 120000, cost: c.action_cost });
          }
          return;
        }
        const safe = r.trust >= 250000 && r.fear <= 500000;
        if (safe && need >= 200000 && a.food > c.reserve && a.hunger <= 650000 && a.fatigue <= 850000) {
          if (d <= c.contact) add('share', { target: b, other_gain: Math.min(need, c.food_relief), cost: c.action_cost + Math.max(0, 3 - a.food) * 20000 });
          else if (a.mobile) add('approach', { target: b, dest: v.pos, other_gain: fdiv(Math.min(need, c.food_relief), 3), cost: c.action_cost });
        }
        if (safe && d <= c.contact && a.skill - v.skill >= 200000 && a.fatigue < 750000)
          add('teach', { target: b, other_gain: Math.min(150000, a.skill - v.skill), cost: c.action_cost, info: 0 });
        if (c.allow_take && d <= c.contact && v.food_visible > 0 && a.food < 3)
          add('take', { target: b, self_gain: M.mul(a.G, supply + 100000), harm: 250000, autonomy: -200000, cost: c.action_cost });
      });
      candidates.sort(order);
      const chosen = Object.assign({}, candidates[0]); chosen.alternatives = candidates; chosen.observed = visible;
      return chosen;
    }
    // ---- hooks filled by the bond layer (no-ops here, so World.step is the reference's World.step) ----
    _tire(k) { return this.config.fatigue_step; }
    _afterSnapshot() {}
    _respond(o, b, k, kind, snap, decisions) {}
    _note(a, b, key) {}
    _commitSocial(k, b, kind, o, a, relief) {}
    _afterCommit(relief) {}
    _afterEvents() {}
    prepare() {}
    _stepCore() {
      const c = this.config, ids = this.ids(); this.last_tick_events = [];
      // Exogenous resource schedule transfers pre-funded stock. No creation, spawn or Core gain.
      let replenished = 0;
      if (this.tick % 4 === 0) {
        replenished = Math.min(c.replenish, this.warehouse, c.patch_capacity - this.patch);
        this.patch += replenished; this.warehouse -= replenished;
      }
      // Physiology is a sandbox stress model; it cannot kill or grow a creature.
      for (const k in this.agents) {
        const a = this.agents[k], tire = this._tire(k);
        a.hunger = Math.min(Q, a.hunger + divEven(c.hunger_step * a.metabolism, 35000)); a.fatigue = Math.min(Q, a.fatigue + tire);
      }
      const snap = this.snapshot(); this._afterSnapshot();
      const decisions = {}; for (const k in this.agents) decisions[k] = this.policy(k, snap);
      // Snapshot first. Target capacities prevent duplicate aid. Rotation avoids low-ID monopoly.
      const r = ids.length ? this.tick % ids.length : 0, turn = ids.slice(r).concat(ids.slice(0, r));
      const occupied = new Set(), outcomes = {}, reserved = {}; let availablePatch = this.patch;
      for (const k in snap) reserved[k] = snap[k].food;
      turn.forEach(k => {
        const d = decisions[k], b = d.target, kind = d.kind; let ok = true, reason = 'executed';
        if (kind === 'forage') { ok = availablePatch > 0; if (ok) availablePatch -= 1; }
        if (kind === 'share' || kind === 'eat') { ok = reserved[k] > (kind === 'share' ? c.reserve : 0); if (ok) reserved[k] -= 1; }
        if (kind === 'share' || kind === 'teach' || kind === 'take') {
          if (occupied.has(b)) { ok = false; reason = 'target_conflict'; }
          if (kind === 'share' && decisions[b].kind === 'eat') { ok = false; reason = 'target_self_care'; }
          if (kind === 'take' && reserved[b] <= 0) { ok = false; reason = 'resource_conflict'; }
          if (ok) { occupied.add(b); if (kind === 'take') reserved[b] -= 1; }
          else if (kind === 'share') reserved[k] += 1;            // release unused reservation (as in the reference)
        }
        if (!ok && reason === 'executed') reason = 'resource_conflict';
        outcomes[k] = { ok, reason, kind, target: b, self_gain: 0, other_gain: 0, harm: 0, autonomy: 0, cost: ok ? 0 : c.action_cost, transfers: [] };
        if (SOCIAL.indexOf(kind) >= 0) this._respond(outcomes[k], b, k, kind, snap, decisions);
      });
      // Commit simultaneous deltas, no update sees another actor's new mind.
      const relief = {}; ids.forEach(k => { relief[k] = 0; });
      turn.forEach(k => {
        const a = this.agents[k], old = snap[k], d = decisions[k], o = outcomes[k], b = o.target, kind = o.kind;
        if (!o.ok) return;
        if (kind === 'eat') {
          const n = Math.min(old.hunger, c.food_relief); a.food -= 1; a.hunger = Math.max(0, a.hunger - n); this.consumed += 1;
          o.self_gain = n; o.cost = 10000; o.transfers = [[k, 'consumed', 1]];
        } else if (kind === 'rest') {
          const n = Math.min(old.fatigue, 250000); a.fatigue = Math.max(0, a.fatigue - n); o.self_gain = n; o.cost = 1000;
        } else if (kind === 'forage') {
          this.patch -= 1; a.food += 1; a.fatigue = Math.min(Q, a.fatigue + 30000);
          o.self_gain = Math.max(0, 240000 - old.food * 60000); o.cost = c.action_cost; o.transfers = [['patch', k, 1]];
        } else if (kind === 'share') {
          const target = this.agents[b], n = Math.min(snap[b].hunger, c.food_relief);
          a.food -= 1; target.hunger = Math.max(0, target.hunger - n); this.consumed += 1; a.fatigue = Math.min(Q, a.fatigue + 20000);
          o.other_gain = n; o.cost = c.action_cost + Math.max(0, 3 - old.food) * 20000; o.transfers = [[k, 'consumed:' + b, 1]];
          this._note(k, b, 'share');
        } else if (kind === 'teach') {
          const target = this.agents[b], n = Math.min(150000, Math.max(0, old.skill - snap[b].skill));
          target.skill = Math.min(Q, target.skill + n); a.fatigue = Math.min(Q, a.fatigue + 20000); o.other_gain = n; o.cost = c.action_cost;
          this._note(k, b, 'teach');
        } else if (kind === 'approach' || kind === 'withdraw') {
          a.pos = moveToward(old.pos, d.dest); a.fatigue = Math.min(Q, a.fatigue + 20000);
          o.cost = c.action_cost; o.autonomy = kind === 'withdraw' ? 120000 : 0;
          if (kind === 'withdraw') this._note(k, b, 'withdraw');
        } else if (kind === 'take') {
          a.food += 1; this.agents[b].food -= 1;
          o.self_gain = Math.max(0, 240000 - old.food * 60000) + 100000; o.harm = 250000; o.autonomy = -200000; o.cost = c.action_cost; o.transfers = [[b, k, 1]];
        } else if (SOCIAL.indexOf(kind) >= 0) this._commitSocial(k, b, kind, o, a, relief);
      });
      this._afterCommit(relief);
      // All outcomes now fixed; observers receive only local effects, not hidden traits.
      const events = [], priorLast = Object.assign({}, this.last);
      ids.forEach(k => {
        const d = decisions[k], o = outcomes[k], b = o.target;
        const ps = new Set((has(priorLast, k) ? [priorLast[k]] : []).concat(b !== null && has(priorLast, b) ? [priorLast[b]] : [], snap[k].last_sources, this.pending_causes));
        const parents = Array.from(ps).sort();
        const eid = digest([VERSION, this.scenario, this.tick, k, d.kind, b, parents]);
        const observers = {};
        ids.forEach(who => {
          if (who !== k && !c.observe && who !== b) return;
          if (who !== k && who !== b && distance(snap[who].pos, snap[k].pos) > c.perception) return;
          // The target's outcome must also be in view. Occluded recipients cannot be inferred.
          const seesTarget = b === null || who === k || who === b || distance(snap[who].pos, snap[b].pos) <= c.perception;
          let visibility = (who === k || who === b) ? Q : 650000;
          const perceived = Object.assign({}, o);
          if (!seesTarget) { perceived.other_gain = 0; perceived.harm = 0; visibility = fdiv(visibility, 2); }
          perceived.transfers = seesTarget ? o.transfers : [];
          const obs = { visibility, outcome: perceived };
          if (c.learn) obs.learning = this.learn(who, k, b, snap, d, perceived, eid, visibility);
          observers[who] = obs;
        });
        const event = { id: eid, at_us: this.tick * TICK_US, actor: k, target: b, third_parties: Object.keys(observers).filter(x => x !== k && x !== b),
                        intent: d, actual: o, observations: observers, parents, resource_total: this.total, resource_consumed: this.consumed,
                        environment: { replenished, warehouse: this.warehouse, patch: this.patch }, core: this.core_context };
        event.previous = this.head; this.head = digest(event); event.hash = this.head;
        events.push(event); this.last[k] = eid;
        this.counts[k + ':' + d.kind] = (this.counts[k + ':' + d.kind] || 0) + 1;
        this.counts[k + ':executed:' + d.kind] = (this.counts[k + ':executed:' + d.kind] || 0) + (o.ok ? 1 : 0);
      });
      for (const k in this.agents) { const seen = decisions[k].observed; for (const b in seen) this.agents[k].boundaries[b] = seen[b].consent; }
      this._afterEvents();
      this.tick += 1; this.pending_causes = []; this.last_tick_events = events;
      this.validate(); return events;
    }
    step() { return this._stepCore(); }
    learn(who, actor, target, snap, decision, outcome, eid, visibility) {
      const a = this.agents[who], old = snap[who], c = this.config;
      const advance = (key, x, p, n) => { const yr = M.advance(x, has(a.precision, key) ? a.precision[key] : 0, p, n); a.precision[key] = yr[1]; return yr[0]; };
      const before = { S: a.S, K: a.K, G: a.G, X: a.X, J: a.J };
      // The same source cannot be replayed for learning; the journal enforces global event uniqueness.
      if (a.last_sources.indexOf(eid) >= 0) return { skipped: 'duplicate' };
      const kind = outcome.kind, isActor = who === actor, isTarget = who === target;
      const observedNeed = (target && (isTarget || has(this.observe(who, snap), target)) && snap[target].request) ? fdiv(snap[target].hunger, 100000) * 100000 : 0;
      const ctx = this.context(old, observedNeed), key = kind + ':' + ctx.join(',');
      const prev = has(a.memory, key) ? a.memory[key] : null, prediction = this.recall(old, kind, ctx);
      const benef = outcome.ok ? outcome.other_gain : 0, harm = outcome.ok ? outcome.harm : 0;
      const sustainable = (snap[actor].hunger <= 650000 && snap[actor].food >= c.reserve) ? Q : 0;
      const autonomy = (!target || snap[target].consent) ? Q : 0;
      // Recipient experience and witnessed useful care can bootstrap S=K=P=R=X=0.
      const positive = M.mul(benef, M.mul(sustainable, autonomy));
      const negative = harm + Math.max(0, -outcome.autonomy);
      const actual = Math.max(-Q, Math.min(Q, outcome.self_gain + positive - negative - outcome.cost));
      const surprise = Math.min(Q, Math.abs(actual - prediction)), novelty = divEven(Q, 1 + (prev ? prev.count : 0));
      const importance = Math.min(Q, Math.max(Math.abs(actual), benef, harm, Math.abs(outcome.autonomy)));
      // Finite attention + observation; no product of all traits, no reward for cost itself.
      const comprehension = 250000 + M.mul(750000, fdiv(old.K + old.R + old.P, 3));
      const quality = M.mul(visibility, M.mul(comprehension, M.mul(importance, fdiv(novelty + surprise, 2))));
      const eta = M.mul(c.learning, quality);
      const learnRate = M.mul(eta, 250000 + fdiv(old.R * 3, 4));
      // Social learning cannot be amplified by the donor's sacrifice/cost.
      const socialImportance = Math.min(Q, Math.max(benef, negative, Math.abs(outcome.autonomy)));
      const socialQuality = M.mul(visibility, M.mul(comprehension, M.mul(socialImportance, 250000 + fdiv(novelty, 2) + fdiv(Math.min(Q, Math.abs(positive - negative)), 4))));
      const socialEta = M.mul(c.learning, socialQuality);
      const socialRate = M.mul(socialEta, 250000 + fdiv(old.S, 4) + fdiv(old.R, 2));
      a.memory[key] = { context: ctx, value: M.value(prev ? prev.value : 0, actual, eta), count: Math.min(1000000, (prev ? prev.count : 0) + 1), source: eid };
      // At most 9*6^3 = 1944 keys; retain 48 recent prototypes per agent deterministically.
      const mkeys = Object.keys(a.memory);
      if (mkeys.length > 48) {
        let victim = mkeys[0];
        mkeys.forEach(x => { const cx = a.memory[x].count, cv = a.memory[victim].count; if (cx < cv || (cx === cv && x < victim)) victim = x; });
        if (victim === key) victim = mkeys.slice().sort().find(x => x !== key);
        delete a.memory[victim];
      }
      // Self-model calibration compares predicted effect with own observed effect, not repetition.
      if (isActor && kind !== 'wait' && kind !== 'approach' && kind !== 'withdraw') {
        const predicted = (decision.expected.self_gain || 0) + (decision.expected.other_gain || 0);
        const error = Math.min(Q, Math.abs(predicted - outcome.self_gain - benef));
        a.K = advance('K', a.K, M.mul(learnRate, Q - error), M.mul(learnRate, error));
      }
      const careSelf = (isActor && (kind === 'eat' || kind === 'rest')) ? outcome.self_gain : (isTarget && (kind === 'share' || kind === 'teach')) ? benef : 0;
      const overload = (isActor && !sustainable) ? outcome.cost : 0;
      a.S = advance('S', a.S, M.mul(eta, careSelf), M.mul(eta, overload));
      // Expansion/contraction is learned only from external welfare/autonomy evidence.
      if (target && (kind === 'share' || kind === 'teach' || kind === 'take')) {
        a.X = advance('X', a.X, M.mul(socialRate, positive), M.mul(socialEta, negative));
        // Selfishness is independent: reflective recognition of others changes priority.
        a.G = advance('G', a.G, M.mul(socialEta, M.mul(Q - old.R, (kind === 'take' && isActor) ? outcome.self_gain : 0)), M.mul(socialRate, positive + harm));
      }
      if (kind === 'withdraw' || target) a.J = advance('J', a.J, M.mul(socialRate, Math.max(0, outcome.autonomy) + positive), M.mul(socialEta, negative));
      // Directional evidence: receiving care is trust evidence, giving care is not repayment.
      if (who === target) {
        if (!has(a.relations, actor)) a.relations[actor] = newRelation();
        const r = a.relations[actor], rate = M.mul(socialEta, benef), bad = M.mul(socialEta, negative);
        r.trust = advance('relation:' + actor + ':trust', r.trust, rate, bad);
        r.attachment = advance('relation:' + actor + ':attachment', r.attachment, fdiv(rate, 3), fdiv(bad, 2));
        r.understanding = advance('relation:' + actor + ':understanding', r.understanding, fdiv(eta, 4), 0);
        r.fear = advance('relation:' + actor + ':fear', r.fear, bad, fdiv(rate, 2));
      }
      a.last_sources = a.last_sources.concat([eid]).slice(-32);
      return { before, after: { S: a.S, K: a.K, G: a.G, X: a.X, J: a.J }, context: ctx.slice(), prediction, observed_value: actual, prediction_error: surprise,
               quality, rate: learnRate, social_quality: socialQuality, social_rate: socialRate, evidence: { positive, negative, sustainable }, source: eid };
    }
    run(ticks, sink) {
      if (!isInt(ticks) || ticks < 0) fail('BAD_TICKS');
      for (let i = 0; i < ticks; i++) { const es = this.step(); if (sink) es.forEach(sink); }
    }
    state() {
      const agents = Object.keys(this.agents).map(k => clone(this.agents[k]));
      return { version: VERSION, config: clone(this.config), scenario: this.scenario, tick: this.tick, agents, patch: this.patch, patch_pos: this.patch_pos.slice(),
               warehouse: this.warehouse, consumed: this.consumed, total: this.total, head: this.head, counts: clone(this.counts), last: clone(this.last),
               seen_core: clone(this.seen_core), core_context: clone(this.core_context), pending_causes: clone(this.pending_causes) };
    }
    static _restoreBase(w, s) {
      if (s.resonance_version) fail('RESONANCE_RESTORE_REQUIRED');
      if (s.version !== VERSION) fail('VERSION_MISMATCH');
      w.config = config(s.config); w.agents = {};
      const ids = s.agents.map(a => a.id); if (new Set(ids).size !== ids.length) fail('DUPLICATE_AGENT');
      s.agents.slice().sort((a, b) => cmpStr(a.id, b.id)).forEach(a => { w.agents[a.id] = clone(a); });
      w.math = M; w.scenario = s.scenario; w.last_tick_events = [];
      ['tick', 'patch', 'warehouse', 'consumed', 'total', 'head', 'last', 'seen_core', 'core_context', 'pending_causes', 'counts'].forEach(k => { w[k] = clone(s[k]); });
      w.patch_pos = s.patch_pos.slice(); w.validate(); return w;
    }
    static restore(s) { return World._restoreBase(new World(World.RESTORE), s); }
  }
  World.RESTORE = Object.freeze({ restore: true });

  // ---------------------------------------------------------------- resonance.py: ResonantWorld
  class ResonantWorld extends World {
    constructor(agents, source, cfg, scenario, warehouse) {
      super(agents, cfg, scenario === undefined ? 'C' : scenario, warehouse);
      if (agents === World.RESTORE) return;
      this.source = source; this.modal_now = {}; this.resonance_state = {}; this.resonance_on = true;
      for (const k in this.agents) {
        const a = this.agents[k], mix = source.modal(k, 0, a.pos).mix;
        // Initial X/G represent the fixture's earlier experience, not generated moral value.
        const openness = M.mul(a.X, Q - a.G);
        this.resonance_state[k] = { self: mix.map(x => M.mul(a.S, x)), other: mix.map(x => M.mul(openness, x)), boundary: [0, 0, 0, 0, 0], residual: {}, last: null };
      }
      this.last_resonance = {};
    }
    prepare() {
      this.modal_now = {};
      for (const k in this.agents) this.modal_now[k] = this.source.modal(k, this.tick * TICK_US, this.agents[k].pos);
      this.core_context = { kind: RESONANCE_VERSION, source_id: this.source.identity, law_id: this.source.law, build_id: this.source.build,
                            at_us: this.tick * TICK_US, modal: this.modal_now };
    }
    response(actor, kind) {
      const s = this.resonance_state[actor][kind || 'other'], inc = this.modal_now[actor].incident;
      return s.map((c, i) => M.mul(c, inc[i]));
    }
    coherence(actor, target, need) {
      // Accessible need-wave only; the target's private susceptibility is never read here.
      return coherence2(this.response(actor), this.modal_now[target].incident.map(x => M.mul(need, x)));
    }
    policy(actor, snap) {
      const base = super.policy(actor, snap);
      if (!this.resonance_on) return base;
      const candidates = base.alternatives, pub = this.observe(actor, snap);
      candidates.forEach(a => {
        const target = a.target; let r = 0;
        if (target !== null && has(pub, target) && a.expected.other_gain > 0) r = this.coherence(actor, target, pub[target].need || 0);
        a.terms.resonance = M.mul(a.terms.other, r);
        a.utility = sumTerms(a.terms); a.resonance = { coherence: r, interference_ratio: Q + r };
      });
      candidates.sort(order);
      const chosen = Object.assign({}, candidates[0]); chosen.alternatives = candidates; chosen.observed = base.observed;
      return chosen;
    }
    learn(who, actor, target, snap, decision, outcome, eid, visibility) {
      const data = super.learn(who, actor, target, snap, decision, outcome, eid, visibility);
      if (has(data, 'skipped')) return data;
      const r = this.resonance_state[who], incident = this.modal_now[who].incident;
      let energy = 0; incident.forEach(x => { energy += x * x; });
      const weights = energy ? incident.map(x => mulDiv(Q, x * x, energy)) : [0, 0, 0, 0, 0];
      const before = clone(r);
      const update = (kind, p, n) => {
        if (!energy) return;
        weights.forEach((w, e) => {
          const key = kind + ':' + e, positive = M.mul(p, w);
          // Common denominator preserves trace <= 1. Each diagonal mode is nonnegative.
          const yr = M.advance(r[kind][e], has(r.residual, key) ? r.residual[key] : 0, positive, p + n - positive);
          r[kind][e] = yr[0]; r.residual[key] = yr[1];
        });
      };
      const care = (who === actor && (outcome.kind === 'eat' || outcome.kind === 'rest')) ? outcome.self_gain : who === target ? outcome.other_gain : 0;
      update('self', M.mul(data.rate, care), 0);
      if (target && (outcome.kind === 'share' || outcome.kind === 'teach' || outcome.kind === 'take')) {
        update('other', M.mul(data.social_rate, data.evidence.positive), M.mul(data.social_rate, data.evidence.negative));
        update('boundary', M.mul(data.social_rate, data.evidence.negative), M.mul(data.social_rate, data.evidence.positive));
      }
      r.last = eid;
      data.resonance = { before, after: clone(r), mode_energy_weights: weights, incident, response: this.response(who), source_id: this.source.identity };
      return data;
    }
    _afterStep() {
      this.last_resonance = {};
      for (const k in this.resonance_state) this.last_resonance[k] = { response: this.response(k), susceptibility: clone(this.resonance_state[k]) };
      this.validate_resonance();
    }
    step() { this.prepare(); const events = this._stepCore(); this._afterStep(); return events; }
    validate_resonance() {
      for (const actor in this.resonance_state) {
        const r = this.resonance_state[actor];
        ['self', 'other', 'boundary'].forEach(kind => {
          if (r[kind].some(x => !(x >= 0 && x <= Q))) fail('SUSCEPTIBILITY_RANGE');
          if (r[kind].reduce((s, x) => s + x, 0) > Q + 5) fail('SUSCEPTIBILITY_TRACE');
        });
        if (has(this.modal_now, actor)) {
          const incident = this.modal_now[actor].incident, response = this.response(actor);
          // Response quantisation can add <= one grid unit per component.
          if (incident.some((x, i) => Math.abs(response[i]) > Math.abs(x) + 1)) fail('PASSIVITY');
        }
      }
      return true;
    }
    state() {
      const s = super.state();
      s.resonance_version = RESONANCE_VERSION; s.source_id = this.source.identity; s.resonance_state = clone(this.resonance_state); s.resonance_on = this.resonance_on;
      return s;
    }
    static _restoreResonant(w, s, source) {
      if (s.resonance_version !== RESONANCE_VERSION || s.source_id !== source.identity) fail('RESONANCE_SOURCE_MISMATCH');
      const base = clone(s); delete base.resonance_version;
      World._restoreBase(w, base);
      w.source = source; w.resonance_state = clone(s.resonance_state); w.resonance_on = s.resonance_on; w.modal_now = {}; w.last_resonance = {};
      w.validate_resonance(); return w;
    }
    static restore(s, source) { return ResonantWorld._restoreResonant(new ResonantWorld(World.RESTORE), s, source); }
  }

  // ---------------------------------------------------------------- bond.py: BondWorld
  const BOND = Object.freeze({ d0: 4, solitude_step: 40000, child_solitude_step: 60000, relief: 250000, court_threshold: 300000, court_trust: 500000,
    fear_reject: 100000, cooldown: 28, desire_gain: 4, exclusive: true });
  function bondConfig(o) {
    const b = Object.assign({}, BOND, o || {});
    Object.keys(b).forEach(k => { if (!has(BOND, k)) fail('BAD_BOND_CONFIG'); });
    Object.keys(BOND).forEach(k => { if (k === 'exclusive') { if (typeof b[k] !== 'boolean') fail('BAD_BOND_CONFIG'); } else if (!isInt(b[k]) || b[k] < 0) fail('BAD_BOND_CONFIG'); });
    if (b.d0 <= 0 || b.relief <= 0 || b.relief > Q) fail('BAD_BOND_CONFIG');
    return b;
  }
  function person(sex, o) {
    o = o || {};
    return { sex, stage: o.stage || 'adult', attracted: (o.attracted || []).slice().sort(), presence: o.presence === undefined ? 750000 : o.presence,
             stamina: o.stamina === undefined ? Q : o.stamina, hero: !!o.hero, stats: o.stats ? clone(o.stats) : null };
  }
  const recentAt = (book, b, tick, cooldown) => has(book, b) && book[b] !== null && tick - book[b] <= cooldown;

  class BondWorld extends ResonantWorld {
    constructor(agents, source, people, cfg, bond, scenario, warehouse) {
      super(agents, source, cfg, scenario === undefined ? 'bond8' : scenario, warehouse);
      if (agents === World.RESTORE) return;
      this.bond = bondConfig(bond);
      const pk = Object.keys(people).sort(), ak = this.ids();
      if (pk.length !== ak.length || pk.some((k, i) => k !== ak[i])) fail('PEOPLE_MISMATCH');
      this.people = clone(people); this.social = {};
      for (const k in this.agents) this.social[k] = { solitude: 300000, desire: {}, residual: {}, refused: {}, court_no: {}, court_ok: {} };
      this.partners = []; this.pairlog = {}; this.social_on = true; this._snap_social = null; this.formed = [];
    }
    // ---- pair resonance
    kernel(d) { const d0 = this.bond.d0; return divEven(Q * d0 * d0, d0 * d0 + d * d); }
    total_response(actor) {
      const r = this.resonance_state[actor], inc = this.modal_now[actor].incident;
      return inc.map((x, i) => M.mul(Math.min(Q, r.self[i] + r.other[i]), x));
    }
    // Directional, bounded in [-1, 1] * K(d). Reads only the target's wave and public presence.
    attraction(actor, target, d) {
      const presence = this.people[target].presence;
      return M.mul(this.kernel(d), coherence2(this.total_response(actor), this.modal_now[target].incident.map(x => M.mul(presence, x))));
    }
    // ---- helpers
    eligible(a, b) { const pa = this.people[a], pb = this.people[b]; return pa.stage === 'adult' && pb.stage === 'adult' && pa.attracted.indexOf(pb.sex) >= 0; }
    partner_of(k) {
      for (const pr of this.partners) { if (pr[0] === k) return pr[1]; if (pr[1] === k) return pr[0]; }
      return null;
    }
    public(a) {
      const p = super.public(a);
      if (this.social_on) p.company = a.request ? fdiv(this.social[a.id].solitude, 100000) * 100000 : null;
      return p;
    }
    _note(a, b, key) { if (!this.pairlog) return; const k = a + '>' + b; if (!has(this.pairlog, k)) this.pairlog[k] = {}; this.pairlog[k][key] = (this.pairlog[k][key] || 0) + 1; }
    recent(book, b) { return recentAt(book, b, this.tick, this.bond.cooldown); }
    // ---- choice
    policy(actor, snap) {
      const base = super.policy(actor, snap);
      if (!this.social_on) return base;
      const a = snap[actor], c = this.config, bc = this.bond, soc = this._snap_social[actor], visible = base.observed, candidates = base.alternatives;
      const add = (kind, target, dest, selfGain, otherGain, autonomy, rho) => {
        const otherNeed = visible[target].need || 0, ctx = this.context(a, otherNeed), care = this.care(a, target);
        const terms = { self: M.mul(500000 + fdiv(a.S, 2), selfGain), other: M.mul(c.other_weight, M.mul(care, otherGain)), information: 0,
                        memory: M.mul(c.memory_weight, this.recall(a, kind, ctx)), autonomy: M.mul(a.J, autonomy), harm: 0, cost: 0 - c.action_cost };
        terms.resonance = M.mul(terms.self + terms.other, rho);
        candidates.push({ kind, target, dest: dest ? [dest[0], dest[1]] : null, terms, utility: sumTerms(terms),
                          expected: { self_gain: selfGain, other_gain: otherGain, harm: 0, autonomy }, context: ctx,
                          resonance: { coherence: rho, interference_ratio: Q + rho }, social: true });
      };
      const need = Math.min(soc.solitude, bc.relief);
      Object.keys(visible).sort().forEach(b => {
        const v = visible[b];
        if (!v.consent) return;
        const d = distance(a.pos, v.pos), r = this.relation(a, b);
        if (r.fear >= bc.fear_reject) {
          if (d <= c.contact && a.mobile) add('withdraw', b, [a.pos[0] + (a.pos[0] >= v.pos[0] ? 1 : -1), a.pos[1]], 0, 0, 120000, 0);
          return;
        }
        if (r.trust < 250000) return;
        const rho = this.attraction(actor, b, d);
        const pressure = this.recent(soc.refused, b) ? -150000 : 0;
        const mine = M.mul(need, r.trust), theirs = Math.min(v.company || 0, bc.relief);
        if (d <= c.contact) {
          add('greet', b, null, mine, theirs, pressure, rho);
          const des = has(soc.desire, b) ? soc.desire[b] : 0, mate = this.partner_of(actor);
          if (this.eligible(actor, b) && des >= bc.court_threshold && r.trust >= bc.court_trust && (mate === null || mate === b) && !(mate === b)) {
            const again = this.recent(soc.court_no, b) ? -200000 : 0;
            add('court', b, null, M.mul(des, bc.relief), 0, again + pressure, rho);
          }
        } else if (a.mobile && need >= 100000) add('approach', b, v.pos, fdiv(mine, 3), fdiv(theirs, 3), pressure, rho);
      });
      candidates.sort(order);
      const chosen = Object.assign({}, candidates[0]); chosen.alternatives = candidates; chosen.observed = visible;
      return chosen;
    }
    // The target's OWN answer from its own state at the common snapshot. Never read by the actor beforehand.
    respond(b, a, kind, snap, decisions) {
      const tb = snap[b], r = has(tb.relations, a) ? tb.relations[a] : newRelation(), bc = this.bond, soc = this._snap_social[b];
      if (!tb.consent || r.fear >= bc.fear_reject) return 'reject';
      if (decisions[b].kind === 'withdraw' && decisions[b].target === a) return 'reject';
      const d = distance(tb.pos, snap[a].pos), rho = this.attraction(b, a, d);
      if (kind === 'greet') {
        let value = M.mul(500000 + fdiv(tb.S, 2), M.mul(Math.min(soc.solitude, bc.relief), r.trust));
        value += M.mul(value, rho);
        return (value > this.config.action_cost && tb.fatigue <= 850000) ? 'accept' : 'decline';
      }
      const mb = this.partner_of(b), ma = this.partner_of(a);
      const ok = this.eligible(b, a) && (has(soc.desire, a) ? soc.desire[a] : 0) >= bc.court_threshold && r.trust >= bc.court_trust
                 && (!bc.exclusive || ((mb === null || mb === a) && (ma === null || ma === b)));
      return ok ? 'accept' : 'decline';
    }
    // ---- one tick: the hooks of World._stepCore (identical to World.step when social_on is false)
    _tire(k) {
      const c = this.config, bc = this.bond;
      if (!this.social_on) return c.fatigue_step;
      const s = this.social[k];
      s.solitude = Math.min(Q, s.solitude + (this.people[k].stage === 'child' ? bc.child_solitude_step : bc.solitude_step));
      return divEven(c.fatigue_step * (3 * Q - this.people[k].stamina), 2 * Q);      // read-only stamina adapter; Q = the common baseline
    }
    _afterSnapshot() { this._snap_social = clone(this.social); this.formed = []; }
    _respond(o, b, k, kind, snap, decisions) { o.response = this.respond(b, k, kind, snap, decisions); }
    _commitSocial(k, b, kind, o, a, relief) {
      const c = this.config, bc = this.bond, sa = this._snap_social[k], sb = this._snap_social[b], answer = o.response;
      a.fatigue = Math.min(Q, a.fatigue + 20000);
      const knownNo = this.recent(sa.refused, b) || (kind === 'court' && this.recent(sa.court_no, b));
      if (answer === 'accept') {
        const ga = Math.min(sa.solitude, bc.relief), gb = Math.min(sb.solitude, bc.relief);
        relief[k] = Math.max(relief[k], ga); relief[b] = Math.max(relief[b], gb);
        o.self_gain = ga; o.other_gain = gb; o.cost = c.action_cost;
        if (kind === 'court') {
          this.social[k].court_ok[b] = this.tick;
          if (has(this._snap_social[b].court_ok, b) || has(this.social[b].court_ok, k)) {       // first test: as in the reference
            const pair = [k, b].sort();
            if (!this.partners.some(p => p[0] === pair[0] && p[1] === pair[1]) && this.partner_of(k) === null && this.partner_of(b) === null) {
              this.partners.push(pair.slice()); this.partners.sort(cmpList); this.formed.push(pair.slice()); o.bonded = true;
            }
          }
        }
      } else {
        // A known "no" that is pushed again is pressure: real harm to the other person's autonomy.
        o.cost = c.action_cost; o.harm = knownNo ? 150000 : 0; o.autonomy = knownNo ? -200000 : 0;
        if (answer === 'reject') this.social[k].refused[b] = this.tick;
        if (kind === 'court') this.social[k].court_no[b] = this.tick;
      }
      this._note(k, b, kind + ':' + answer + (answer !== 'accept' && knownNo ? ':pressure' : ''));
    }
    _afterCommit(relief) { for (const k in relief) this.social[k].solitude = Math.max(0, this.social[k].solitude - relief[k]); }
    _afterEvents() {
      // A partnership ends when either side has learned fear of the other or lost trust (distance is allowed).
      if (!this.social_on) return;
      const bc = this.bond, keep = [];
      this.partners.forEach(pr => {
        const x = pr[0], y = pr[1], rx = this.relation(this.agents[x], y), ry = this.relation(this.agents[y], x);
        if (Math.max(rx.fear, ry.fear) >= bc.fear_reject || Math.min(rx.trust, ry.trust) < 250000) {
          this._note(x, y, 'parted'); delete this.social[x].court_ok[y]; delete this.social[y].court_ok[x];
        } else keep.push([x, y]);
      });
      this.partners = keep;
    }
    step() { this.prepare(); if (!this.social_on) this.formed = []; const events = this._stepCore(); this._afterStep(); this.validate_bond(); return events; }
    // ---- experience
    learn(who, actor, target, snap, decision, outcome, eid, visibility) {
      const data = super.learn(who, actor, target, snap, decision, outcome, eid, visibility);
      const kind = outcome.kind;
      if (has(data, 'skipped') || SOCIAL.indexOf(kind) < 0 || (who !== actor && who !== target)) return data;
      const c = this.config, bc = this.bond, old = snap[who], a = this.agents[who], s = this.social[who];
      const other = who === actor ? target : actor;
      const comprehension = 250000 + M.mul(750000, fdiv(old.K + old.R + old.P, 3));
      const eta = M.mul(c.learning, M.mul(visibility, comprehension));
      const adv = (key, x, p, n) => { const yr = M.advance(x, has(s.residual, key) ? s.residual[key] : 0, p, n); s.residual[key] = yr[1]; return yr[0]; };
      if (!has(a.relations, other)) a.relations[other] = newRelation();
      const r = a.relations[other], des0 = has(s.desire, other) ? s.desire[other] : 0;
      const before = { trust: r.trust, attachment: r.attachment, fear: r.fear, desire: des0 };
      const d = distance(old.pos, snap[other].pos), rho = this.attraction(who, other, d);
      const answer = has(outcome, 'response') ? outcome.response : null, accepted = answer === 'accept';
      const gain = who === actor ? outcome.self_gain : outcome.other_gain;
      if (accepted) {
        if (who === actor) {         // being welcomed is evidence about the other person (the target's side is the base rule)
          r.trust = adv('t:' + other, r.trust, M.mul(eta, gain), 0);
          r.attachment = adv('a:' + other, r.attachment, fdiv(M.mul(eta, gain), 3), 0);
        }
        r.understanding = adv('u:' + other, r.understanding, fdiv(eta, 4), 0);
        if (this.eligible(who, other)) {
          const base = gain + (kind === 'court' ? bc.relief : 0);
          s.desire[other] = adv('d:' + other, des0, bc.desire_gain * M.mul(eta, M.mul(Math.max(0, rho), base)), bc.desire_gain * M.mul(eta, M.mul(Math.max(0, -rho), base)));
        }
      } else {
        if (who === actor) {
          r.understanding = adv('u:' + other, r.understanding, fdiv(eta, 4), 0);
          if (has(s.desire, other)) s.desire[other] = adv('d:' + other, s.desire[other], 0, M.mul(eta, kind === 'court' ? 250000 : 50000));
        } else if (outcome.harm > 0) {      // pushed after a known "no": fear and lost trust, on top of the base rule
          const bad = M.mul(eta, outcome.harm + Math.max(0, -outcome.autonomy));
          r.fear = adv('f:' + other, r.fear, bad, 0); r.trust = adv('t:' + other, r.trust, 0, bad);
          if (has(s.desire, other)) s.desire[other] = adv('d:' + other, s.desire[other], 0, bad);
        }
      }
      data.bond = { answer, rho, eta, before, after: { trust: r.trust, attachment: r.attachment, fear: r.fear, desire: has(s.desire, other) ? s.desire[other] : 0 } };
      return data;
    }
    // ---- invariants, state
    validate_bond() {
      const seen = new Set();
      this.partners.forEach(pr => {
        const x = pr[0], y = pr[1];
        if (x === y || seen.has(x) || seen.has(y)) fail('PARTNER_RANGE');
        if (!(this.eligible(x, y) && this.eligible(y, x))) fail('PARTNER_ELIGIBILITY');
        seen.add(x); seen.add(y);
      });
      for (const k in this.social) {
        const s = this.social[k];
        if (!(s.solitude >= 0 && s.solitude <= Q)) fail('SOLITUDE_RANGE');
        for (const b in s.desire) if (!(s.desire[b] >= 0 && s.desire[b] <= Q) || !this.eligible(k, b)) fail('DESIRE_RANGE');
      }
      return true;
    }
    // Observation only (developer view): what each pair became. Thresholds here classify, they never act.
    relations_report() {
      const bc = this.bond, out = {}, ids = this.ids(), get = (o, k) => (o && o[k]) || 0;
      ids.forEach((x, i) => ids.slice(i + 1).forEach(y => {
        const rx = this.relation(this.agents[x], y), ry = this.relation(this.agents[y], x);
        const lx = this.pairlog[x + '>' + y] || {}, ly = this.pairlog[y + '>' + x] || {};
        const dx = get(this.social[x].desire, y), dy = get(this.social[y].desire, x);
        const careX = get(lx, 'share') + get(lx, 'teach'), careY = get(ly, 'share') + get(ly, 'teach'), met = get(lx, 'greet:accept') + get(ly, 'greet:accept');
        const all = Object.keys(lx).map(k => [k, lx[k]]).concat(Object.keys(ly).map(k => [k, ly[k]]));
        const no = all.reduce((s, kv) => s + ((kv[0].indexOf(':decline') >= 0 || kv[0].indexOf(':reject') >= 0) ? kv[1] : 0), 0);
        const push = all.reduce((s, kv) => s + (/:pressure$/.test(kv[0]) ? kv[1] : 0), 0);
        const tags = [], isPair = this.partners.some(p => p[0] === x && p[1] === y);
        if (isPair) tags.push('partners');
        if (get(lx, 'parted') + get(ly, 'parted')) tags.push('parted');
        if (Math.max(rx.fear, ry.fear) >= bc.fear_reject || get(lx, 'withdraw') + get(ly, 'withdraw')) tags.push('distancing');
        if (dx >= bc.court_threshold && dy < fdiv(bc.court_threshold, 2)) tags.push('one_sided:' + x);
        if (dy >= bc.court_threshold && dx < fdiv(bc.court_threshold, 2)) tags.push('one_sided:' + y);
        if (dx >= bc.court_threshold && dy >= bc.court_threshold && !isPair) tags.push('mutual_interest');
        if (careX >= 5 && careY >= 5) tags.push('mutual_care'); else if (careX >= 5) tags.push('care:' + x); else if (careY >= 5) tags.push('care:' + y);
        if (met >= 20 && Math.min(rx.trust, ry.trust) >= 550000 && tags.indexOf('partners') < 0) tags.push('friends');
        if (!tags.length) tags.push(met + careX + careY ? 'acquainted' : 'strangers');
        out[x + '|' + y] = { tags, welcomed: met, refusals: no, pressure: push, care: [careX, careY], desire: [dx, dy], trust: [rx.trust, ry.trust],
                             attachment: [rx.attachment, ry.attachment], fear: [rx.fear, ry.fear], log: [clone(lx), clone(ly)] };
      }));
      return out;
    }
    state() {
      const s = super.state();
      s.bond_version = BOND_VERSION; s.bond = clone(this.bond); s.people = clone(this.people); s.social = clone(this.social);
      s.partners = clone(this.partners); s.pairlog = clone(this.pairlog); s.social_on = this.social_on;
      return s;
    }
    static restore(s, source) {
      if (s.bond_version !== BOND_VERSION) fail('BOND_VERSION_MISMATCH');
      const base = clone(s); ['bond_version', 'bond', 'people', 'social', 'partners', 'pairlog', 'social_on'].forEach(k => { delete base[k]; });
      const w = ResonantWorld._restoreResonant(new BondWorld(World.RESTORE), base, source);
      w.bond = bondConfig(s.bond); w.people = clone(s.people); w.social = clone(s.social); w.partners = clone(s.partners); w.pairlog = clone(s.pairlog);
      w.social_on = s.social_on; w._snap_social = null; w.formed = [];
      w.validate_bond(); return w;
    }
  }

  // ---------------------------------------------------------------- storage.py: Store (append-only journal + checkpoints)
  // History is immutable: there is no update or delete. A second commit of the same tick must be byte-identical (it is
  // verified, not written again); anything else is refused. A failed commit leaves the store exactly as it was.
  class Store {
    constructor(restoreFactory) {
      const events = [], byId = new Map(), checkpoints = [];        // private: nothing outside can reach these arrays
      this.restoreFactory = restoreFactory;
      this.commit = (world, evs, failAfter) => {
        const state = world.state(), blob = encode(state), h = sha256(blob);
        const cp = checkpoints.find(c => c.tick === world.tick);
        if (cp) {
          if (cp.hash !== h) fail('CHECKPOINT_CONFLICT');
          evs.forEach(e => { const row = byId.get(e.id); if (!row || row.data !== encode(e)) fail('EVENT_CONFLICT'); });
          return 'verified';
        }
        const prev = checkpoints.length ? checkpoints[checkpoints.length - 1] : null;
        let head = prev ? prev.head : '0'.repeat(64);
        const expected = prev ? prev.tick : 0, staged = [];
        if (world.tick < expected) fail('RETROACTIVE_CHECKPOINT');
        evs.forEach((e, i) => {
          const raw = {}; for (const k in e) if (k !== 'hash') raw[k] = e[k];
          if (e.previous !== head || digest(raw) !== e.hash) fail('EVENT_CHAIN');
          if (!(expected * TICK_US <= e.at_us && e.at_us < world.tick * TICK_US)) fail('EVENT_TIME');
          if (byId.has(e.id) || staged.some(s => s.id === e.id)) fail('EVENT_DUPLICATE');
          staged.push(Object.freeze({ id: e.id, hash: e.hash, data: encode(e) }));
          head = e.hash;
          if (failAfter !== undefined && failAfter !== null && i === failAfter) fail('INJECTED_CRASH');
        });
        if (head !== world.head) fail('CHECKPOINT_HEAD');
        // A checkpoint must include all ticks since the preceding checkpoint.
        if (evs.length !== (world.tick - expected) * Object.keys(world.agents).length) fail('MISSING_EVENTS');
        staged.forEach(s => { events.push(s); byId.set(s.id, s); });
        checkpoints.push(Object.freeze({ tick: world.tick, hash: h, head, data: blob }));
        return 'committed';
      };
      this.recover = () => {
        if (!checkpoints.length) return null;
        const cp = checkpoints[checkpoints.length - 1], state = JSON.parse(cp.data);
        if (digest(state) !== cp.hash || state.head !== cp.head) fail('CHECKPOINT_CORRUPTION');
        const tail = events.length ? events[events.length - 1].hash : '0'.repeat(64);
        if (tail !== cp.head) fail('JOURNAL_TAIL');
        return this.restoreFactory(state);
      };
      this.audit = () => {
        let head = '0'.repeat(64), n = 0;
        events.forEach(row => {
          const e = JSON.parse(row.data), raw = {}; for (const k in e) if (k !== 'hash') raw[k] = e[k];
          if (e.id !== row.id || e.hash !== row.hash || e.previous !== head || digest(raw) !== row.hash) fail('JOURNAL_CORRUPTION');
          head = row.hash; n++;
        });
        return n;
      };
      this.size = () => ({ events: events.length, checkpoints: checkpoints.length, head: events.length ? events[events.length - 1].hash : '0'.repeat(64) });
      this.eventAt = i => events[i];                       // frozen rows; reading only
      this.checkpointTicks = () => checkpoints.map(c => c.tick);
    }
  }

  // ---------------------------------------------------------------- field sources (the Core is only read)
  const rowOf = (identity, actor, atUs, pos, personal, world, mix, meta) => ({
    actor, at_us: atUs, position: [pos[0], 0, pos[1]], personal, world, mix, incident: personal.map((x, i) => x + world[i]),
    source_id: identity, profile_key: meta.profile_key, innate_digest: meta.innate_digest });
  // Readings recorded from a reference run ("actor|at_us|x|z" -> [personal*5, world*5]); a missing reading is an error.
  class RecordedSource {
    constructor(meta, fields) { this.identity = meta.source_id; this.law = meta.law; this.build = meta.build; this.fields = fields; this.calls = 0; }
    modal(actor, atUs, pos) {
      const row = this.fields.rows[actor + '|' + atUs + '|' + pos[0] + '|' + pos[1]], meta = this.fields.actors[actor];
      if (!row || !meta) fail('UNRECORDED_FIELD ' + actor + '|' + atUs + '|' + pos[0] + '|' + pos[1]);
      this.calls++;
      return rowOf(this.identity, actor, atUs, pos, row.slice(0, 5), row.slice(5, 10), meta.mix.slice(), meta);
    }
  }
  function pyRound(x) { const f = Math.floor(x), d = x - f; return (d < 0.5 ? f : d > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1)) || 0; }   // Python round(): half to even
  // Live Core readings through the engine interface (createModalReader): the same calls as NatalSource.modal of the reference.
  // refMeta (optional): per actor {profile_key, innate_digest} as the Python reference prints them for the SAME birth. They are
  // labels inside the event text only (no rule reads them); with them the hash chain is byte-identical to Python's.
  class CoreSource {
    constructor(engine, births, refMeta) {
      this.law = engine.info.lawId; this.build = engine.info.buildId; this.births = clone(births); this.readers = {}; this.meta = {}; this.calls = 0; this.memo = new Map();
      this.identity = digest({ version: RESONANCE_VERSION, law: this.law, build: this.build, fixtures: this.births });
      Object.keys(births).sort().forEach(k => {
        const rd = engine.createModalReader(births[k]); this.readers[k] = rd;
        const ref = refMeta && refMeta[k];
        if (ref && ref.profile_key !== rd.key) fail('PROFILE_KEY_MISMATCH ' + k);
        this.meta[k] = { profile_key: rd.key, innate_digest: ref ? ref.innate_digest : 'js:' + digest({ key: rd.key, pillars: rd.pillars }) };
      });
    }
    modal(actor, atUs, pos) {
      if (!has(this.readers, actor)) fail('UNBOUND_NATAL_SOURCE');
      const key = actor + '|' + atUs + '|' + pos[0] + '|' + pos[1];
      let m = this.memo.get(key);
      if (!m) {
        const r = this.readers[actor].read(atUs, [pos[0], 0, pos[1]]);
        m = { personal: r.personal.map(x => pyRound(x * Q)), world: r.world.map(x => pyRound(x * Q)), mix: r.mix.map(x => pyRound(x * Q)) };
        this.calls++; if (this.memo.size > 4096) this.memo.clear(); this.memo.set(key, m);
      }
      return rowOf(this.identity, actor, atUs, pos, m.personal.slice(), m.world.slice(), m.mix.slice(), this.meta[actor]);
    }
  }

  const api = { PORT, VERSION, RESONANCE_VERSION, BOND_VERSION, Q, TICK_US, UNIT_FIELDS, ACTIONS, SOCIAL, CONFIG, BOND,
    encode, digest, sha256, sha256Pure, useNativeHash, divEven, divEvenBig, mulDiv, pyRound, Arithmetic: M, coherence2,
    distance, moveToward, agent, relation: newRelation, config, bondConfig, person, order,
    World, ResonantWorld, BondWorld, Store, RecordedSource, CoreSource };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DT_LOVE = api;
})(this);
