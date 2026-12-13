// field-browser/0.2 - the six-being resonance field experiment with the relationship loop of the love package.
//
// WHAT THIS IS. A browser port (floating point) of formulas that already exist in the Python reference packages
//   love-causality/0.5.0-rc1 (docs/MATH_KO.md), love-resonance/0.6.0-candidate (docs/RESONANCE_MATH_KO.md) and
//   love-bond/0.1.0-candidate (docs/BOND8_KO.md, love_sim/bond.py). No new formula is introduced here. It is a behaviour
//   CANDIDATE, never a Genesis law, and it is not a finished love system.
//
//   observe the other's need -> choose an action -> real cost and result -> learn from the experience -> next behaviour
//     observe   only public things of the other: position, company need rounded down to 0.1, consent           (MATH 4.1)
//     choose    U = (0.5+0.5S)*self + 2.2*W*other + (self+other)*rho + 0.16*memory + J*autonomy - cost         (MATH 7, BOND8)
//     pair      rho(i->j) = K(d) * 2 l_i.(n_j b_j) / (|l_i|^2 + |n_j b_j|^2),  K(d) = d0^2/(d0^2+d^2),  d0 = 4   (BOND8)
//     answer    the other answers from their OWN state: accept / decline / reject; the actor cannot read it beforehand
//     cost      every act costs effort (fatigue +0.02, utility cost 0.03); only a welcomed contact relieves loneliness
//     learn     x' = B(x; p, n) = (x + p) / (1 + p + n) for trust, attachment, understanding, fear, desire, S, K, J  (MATH 3)
//     respect   a "no" is remembered for 28 ticks; pushing a known "no" is real harm to the other (fear up, trust down);
//               fear >= 0.1 -> the person refuses and leaves room; a pair exists ONLY when both chose each other
//
// WHAT IS NOT PORTED (said plainly, see docs/field/LOVE_LOOP_V02_KO.md): food, sharing, teaching, taking (no food exists in
//   this field), so X and G never change here; witnesses do not learn; the five-mode susceptibility is one number per
//   kind because the field reader gives 3-D vectors (personal, world), not five modes; fixed-point integers and the hash
//   ledger of the reference are not used (plain doubles, deterministic for the same engine arithmetic).
//
// KEPT FROM field-browser/0.1 (handoff v2): the Core is read-only through createFieldReader; the long flow (world core,
//   28-tick mean at three hubs) and the instant personal response route each being; 1 tick = 6 game hours; contact is judged
//   at the positions of the tick's start. The 0.1 rule "a greeting raises the response coefficient" is removed.
//
// The six beings are fictional test persons. Everyone starts with the same tendencies (the reference's defaults), so what
// differs between them is only their origin chart (the Core's wave), where they stand and what they lived through.
(function (root) {
  'use strict';
  const DT = 21600000000, VERSION = 'field-browser/0.2';
  const SOURCE = Object.freeze({ behaviour: 'love-causality/0.5.0-rc1', resonance: 'love-resonance/0.6.0-candidate', bond: 'love-bond/0.1.0-candidate' });
  const names = ['새봄', '하루', '이슬', '여울', '노을', '다온'];
  const births = [['1991-04-20', '09:15', 'female'], ['1992-09-08', '14:20', 'male'], ['1993-02-14', '07:45', 'female'], ['1990-11-06', '18:10', 'male'], ['1994-05-12', '11:30', 'male'], ['1995-08-23', '16:45', 'female']];
  const HUBS = [[-3, 0, 0], [3, 0, 0], [0, 0, 3]];
  // constants of the reference (Config, BondConfig, Agent defaults). Candidate values, not Core thresholds.
  const CFG = Object.freeze({
    fatigueStep: 0.012, learning: 0.1, memoryWeight: 0.16, otherWeight: 2.2, actionCost: 0.03, restCost: 0.001, restRelief: 0.25, actFatigue: 0.02,
    perception: 6, contact: 1.5, speed: 0.65, ground: 5.5,
    d0: 4, solitudeStep: 0.04, relief: 0.25, courtThreshold: 0.3, courtTrust: 0.5, fearReject: 0.1, trustFloor: 0.25, cooldown: 28, desireGain: 4,
    exclusive: true, presence: 0.75, stamina: 1, memoryCap: 48, sourcesCap: 32, withdrawAutonomy: 0.12, pressureAutonomy: -0.15, courtAgain: -0.2,
    harmPressure: 0.15, autonomyPressure: -0.2, tiredLimit: 0.85 });
  const START = Object.freeze({ S: 0.65, K: 0.25, G: 0.15, X: 0.30, J: 0.80, R: 0.75, P: 0.65, fatigue: 0.15, solitude: 0.3, trust: 0.5 });
  const UNIT = ['S', 'K', 'G', 'X', 'J', 'R', 'P', 'fatigue', 'solitude', 'dSelf', 'dOther'];
  const KINDS = ['wait', 'rest', 'approach', 'withdraw', 'greet', 'court'];

  const clone = x => JSON.parse(JSON.stringify(x));
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const distance = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) * (x - b[i]), 0));
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  function coh(a, b) { const d = dot(a, a) + dot(b, b); return d ? Math.max(-1, Math.min(1, 2 * dot(a, b) / d)) : 0; }
  // the learning operator of the package: one exposure of dx/de = p(1-x) - n x solved by implicit Euler. Stays inside [0,1].
  function B(x, p, n) { return (x + p) / (1 + p + n); }
  function kernel(d) { return CFG.d0 * CFG.d0 / (CFG.d0 * CFG.d0 + d * d); }
  function publicNeed(p) { return Math.floor(p.solitude * 10 + 1e-9) / 10; }          // what others may see of my need for company
  function grid(x) { return Math.min(5, Math.floor(x * 5 + 1e-9)); }                  // 0.2 steps of the situation
  function contextOf(p, other) { return [grid(p.solitude), grid(other || 0), grid(p.fatigue)]; }
  function relation(p, j) { return p.rel[j] || { trust: START.trust, attachment: 0, understanding: 0, fear: 0 }; }
  function relationOf(p, j) { if (!p.rel[j]) p.rel[j] = { trust: START.trust, attachment: 0, understanding: 0, fear: 0 }; return p.rel[j]; }
  function susceptibility(p) { return Math.min(1, p.dSelf + p.dOther); }
  function care(p, j) { const u = p.X * (1 - p.G); return Math.min(1, u + (1 - u) * relation(p, j).attachment); }   // possession is a fixed 0 input here
  function recall(p, kind, ctx) {
    let sw = 0, sv = 0;
    Object.keys(p.memory).sort().forEach(k => {
      if (k.slice(0, k.indexOf(':')) !== kind) return;
      const m = p.memory[k]; let d2 = 0; for (let a = 0; a < 3; a++) { const e = (ctx[a] - m.c[a]) * 0.2; d2 += e * e; }
      const s = 0.25 / (0.25 + d2); sw += s; sv += s * m.v;
    });
    return sw ? sv / sw : 0;
  }
  function eligible(a, b) { return a.sex !== b.sex; }      // the bond experiment's test rule (all six are adults); an input, never a judgement
  function recent(book, j, tick) { const t = book[j]; return t !== undefined && tick - t <= CFG.cooldown; }
  function readers(E) { return births.map(b => E.createFieldReader({ calendar: 'solar', date: b[0], time: b[1], sex_rule: b[2], city: 'Seoul' })); }
  function newPerson(name, i) {
    return { name, sex: births[i][2], pos: [(i % 3 - 1) * 2, 0, Math.floor(i / 3) * 2 - 1], consent: i !== 2,
             S: START.S, K: START.K, G: START.G, X: START.X, J: START.J, R: START.R, P: START.P, fatigue: START.fatigue, solitude: START.solitude,
             dSelf: START.S, dOther: START.X * (1 - START.G),
             rel: {}, desire: {}, refused: {}, courtNo: {}, courtOk: {}, boundaries: {}, memory: {}, sources: [], act: null };
  }
  function unit(x) { return typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1; }
  function idKey(k) { return /^[0-5]$/.test(k); }
  function tickBook(o, tick) { return o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => idKey(k) && Number.isSafeInteger(o[k]) && o[k] >= 0 && o[k] <= tick); }
  function validate(s) {
    const bad = m => { throw Error(m); };
    if (!s || s.version !== VERSION || !Number.isSafeInteger(s.tick) || s.tick < 0 || s.tick > 10000000) bad('저장 형식이 맞지 않습니다.');
    if (!Array.isArray(s.people) || s.people.length !== 6 || !Array.isArray(s.long) || s.long.length !== 3 || !s.long.every(unit)) bad('저장 형식이 맞지 않습니다.');
    if (!Array.isArray(s.emitted) || s.emitted.length > 6 || !Array.isArray(s.partners) || s.partners.length > 3 || !Array.isArray(s.last) || s.last.length > 6) bad('저장 형식이 맞지 않습니다.');
    if (typeof s.short !== 'boolean' || typeof s.longOn !== 'boolean' || !Number.isSafeInteger(s.contacts) || s.contacts < 0) bad('저장 형식이 맞지 않습니다.');
    if (!s.counts || typeof s.counts !== 'object' || !Object.keys(s.counts).every(k => /^[a-z:]{1,32}$/.test(k) && Number.isSafeInteger(s.counts[k]) && s.counts[k] >= 0)) bad('저장 값 오류');
    s.people.forEach((p, i) => {
      if (!p || p.name !== names[i] || p.sex !== births[i][2] || typeof p.consent !== 'boolean') bad('저장 값 오류');
      if (!Array.isArray(p.pos) || p.pos.length !== 3 || !p.pos.every(Number.isFinite) || !UNIT.every(k => unit(p[k]))) bad('저장 값 오류');
      if (!p.rel || typeof p.rel !== 'object' || !Object.keys(p.rel).every(k => idKey(k) && +k !== i && p.rel[k] && ['trust', 'attachment', 'understanding', 'fear'].every(f => unit(p.rel[k][f])))) bad('관계 저장 오류');
      if (!p.desire || !Object.keys(p.desire).every(k => idKey(k) && unit(p.desire[k]) && eligible(p, s.people[+k]))) bad('관계 저장 오류');
      if (!tickBook(p.refused, s.tick) || !tickBook(p.courtNo, s.tick) || !tickBook(p.courtOk, s.tick)) bad('관계 저장 오류');
      if (!p.boundaries || !Object.keys(p.boundaries).every(k => idKey(k) && typeof p.boundaries[k] === 'boolean')) bad('관계 저장 오류');
      const mk = p.memory && typeof p.memory === 'object' ? Object.keys(p.memory) : null;
      if (!mk || mk.length > CFG.memoryCap || !mk.every(k => { const m = p.memory[k]; return KINDS.indexOf(k.slice(0, k.indexOf(':'))) >= 0 && m && Array.isArray(m.c) && m.c.length === 3 && m.c.every(c => Number.isInteger(c) && c >= 0 && c <= 5) && typeof m.v === 'number' && m.v >= -1 && m.v <= 1 && Number.isSafeInteger(m.n) && m.n >= 1; })) bad('기억 저장 오류');
      if (!Array.isArray(p.sources) || p.sources.length > CFG.sourcesCap || !p.sources.every(x => typeof x === 'string' && x.length < 40)) bad('기억 저장 오류');
    });
    const seen = {};
    s.partners.forEach(pr => { if (!Array.isArray(pr) || pr.length !== 2 || !pr.every(Number.isInteger) || pr[0] < 0 || pr[1] > 5 || pr[0] >= pr[1] || seen[pr[0]] || seen[pr[1]] || !eligible(s.people[pr[0]], s.people[pr[1]])) bad('짝 저장 오류'); seen[pr[0]] = seen[pr[1]] = true; });
    s.emitted.forEach(e => { if (!e || !e.pos || e.pos.length !== 3 || !e.pos.every(Number.isFinite) || !e.v || e.v.length !== 3 || !e.v.every(Number.isFinite)) bad('신호 저장 오류'); });
    return true;
  }

  class Simulation {
    constructor(E, s) {
      this.readers = readers(E);
      this.s = { version: VERSION, source: SOURCE, tick: 0, people: names.map(newPerson), long: [0, 0, 0], emitted: [], contacts: 0, counts: {}, partners: [], last: [], short: true, longOn: true };
      this.events = [];                       // the last tick's full events (not saved; the saved state has the short list in s.last)
      if (s) this.restore(s);
    }
    restore(s) { validate(s); this.s = clone(s); this.events = []; }
    snapshot() { return clone(this.s); }
    partnerOf(i) { for (const pr of this.s.partners) { if (pr[0] === i) return pr[1]; if (pr[1] === i) return pr[0]; } return null; }
    count(k) { this.s.counts[k] = (this.s.counts[k] || 0) + 1; }

    // rho(i -> j): how i's own acquired response meets j's public wave, weakened by distance. Bounded by K(d) in [-1, 1].
    attraction(old, fields, i, j, d) {
      const si = susceptibility(old[i]);
      const a = fields[i].incident.map(x => si * x), b = fields[j].incident.map(x => CFG.presence * x);
      return kernel(d) * coh(a, b);
    }

    // The actor's choice from what the actor can know: own state, own memories and relations, the others' public values.
    policy(i, old, fields, tick) {
      const a = old[i], list = [];
      const add = (kind, target, selfGain, otherGain, autonomy, cost, rho) => {
        const seen = target === null ? 0 : publicNeed(old[target]);
        const ctx = contextOf(a, seen);
        const terms = { self: (0.5 + a.S / 2) * selfGain, other: target === null ? 0 : CFG.otherWeight * care(a, target) * otherGain,
                        memory: CFG.memoryWeight * recall(a, kind, ctx), autonomy: a.J * autonomy, cost: -cost };
        terms.resonance = (terms.self + terms.other) * rho;
        list.push({ kind, target, terms, utility: terms.self + terms.other + terms.memory + terms.autonomy + terms.cost + terms.resonance,
                    expected: { self_gain: selfGain, other_gain: otherGain, harm: 0, autonomy }, ctx, rho });
      };
      add('wait', null, 0, 0, 0, 0, 0);
      if (a.fatigue > 0) add('rest', null, Math.min(a.fatigue, CFG.restRelief), 0, 0, CFG.restCost, 0);
      const need = Math.min(a.solitude, CFG.relief);
      for (let j = 0; j < old.length; j++) {
        if (j === i) continue;
        const v = old[j], d = distance(a.pos, v.pos);
        if (d > CFG.perception) continue;
        if (!v.consent) {                                   // the other keeps distance: respect shows as leaving room, once it is known
          if (d <= CFG.contact && a.boundaries[j] !== false) add('withdraw', j, 0, 0, CFG.withdrawAutonomy, CFG.actionCost, 0);
          continue;
        }
        const r = relation(a, j);
        if (r.fear >= CFG.fearReject) {                     // my own learned fear: I leave room
          if (d <= CFG.contact) add('withdraw', j, 0, 0, CFG.withdrawAutonomy, CFG.actionCost, 0);
          continue;
        }
        if (!a.consent) continue;                           // someone who keeps distance does not start contact either (0.1 behaviour kept)
        if (r.trust < CFG.trustFloor) continue;
        const rho = this.attraction(old, fields, i, j, d);
        const pressure = recent(a.refused, j, tick) ? CFG.pressureAutonomy : 0;      // I know they said no: going again weighs on their autonomy
        const mine = need * r.trust, theirs = Math.min(publicNeed(v), CFG.relief);
        if (d <= CFG.contact) {
          add('greet', j, mine, theirs, pressure, CFG.actionCost, rho);
          const des = a.desire[j] || 0;
          if (eligible(a, v) && des >= CFG.courtThreshold && r.trust >= CFG.courtTrust && this.partnerOf(i) === null) {
            const again = recent(a.courtNo, j, tick) ? CFG.courtAgain : 0;
            add('court', j, des * CFG.relief, 0, again + pressure, CFG.actionCost, rho);
          }
        } else if (need >= 0.1) add('approach', j, mine / 3, theirs / 3, pressure, CFG.actionCost, rho);
      }
      list.sort((x, y) => y.utility - x.utility || (x.kind < y.kind ? -1 : x.kind > y.kind ? 1 : 0) || (x.target === null ? -1 : x.target) - (y.target === null ? -1 : y.target));
      const chosen = Object.assign({}, list[0]); chosen.alternatives = list; return chosen;
    }

    // The other person's OWN answer, from their own state at the same snapshot. Never read by the actor beforehand.
    respond(j, i, kind, old, fields, decisions) {
      const t = old[j], r = relation(t, i);
      if (!t.consent || r.fear >= CFG.fearReject) return 'reject';
      if (decisions[j].kind === 'withdraw' && decisions[j].target === i) return 'reject';
      const rho = this.attraction(old, fields, j, i, distance(t.pos, old[i].pos));
      if (kind === 'greet') {
        let value = (0.5 + t.S / 2) * (Math.min(t.solitude, CFG.relief) * r.trust); value += value * rho;
        return value > CFG.actionCost && t.fatigue <= CFG.tiredLimit ? 'accept' : 'decline';
      }
      const pi = this.partnerOf(i), pj = this.partnerOf(j);
      const ok = eligible(t, old[i]) && (t.desire[i] || 0) >= CFG.courtThreshold && r.trust >= CFG.courtTrust && (!CFG.exclusive || ((pj === null || pj === i) && (pi === null || pi === j)));
      return ok ? 'accept' : 'decline';
    }

    // What one person learns from one event (the actor or the target; witnesses do not learn in this port).
    // The same event is never learned twice (event id kept in the person's recent sources).
    learn(who, ev, old, fields) {
      const p = this.s.people[who], was = old[who], o = ev.outcome, kind = ev.kind, actor = ev.actor, target = ev.target;
      if (p.sources.indexOf(ev.id) >= 0) return { skipped: 'duplicate' };
      const isActor = who === actor, isTarget = who === target;
      const ctx = contextOf(was, target === null ? 0 : publicNeed(old[target])), key = kind + ':' + ctx.join(',');
      const prev = p.memory[key], prediction = recall(was, kind, ctx);
      const benef = o.other_gain, harm = o.harm;
      const sustainable = old[actor].fatigue <= CFG.tiredLimit ? 1 : 0;                    // the reference also asks hunger and food; no food exists here
      const free = target === null || old[target].consent ? 1 : 0;
      const positive = benef * sustainable * free, negative = harm + Math.max(0, -o.autonomy);
      const actual = Math.max(-1, Math.min(1, o.self_gain + positive - negative - o.cost));
      const surprise = Math.min(1, Math.abs(actual - prediction)), novelty = 1 / (1 + (prev ? prev.n : 0));
      const importance = Math.min(1, Math.max(Math.abs(actual), benef, harm, Math.abs(o.autonomy)));
      const comprehension = 0.25 + 0.75 * (was.K + was.R + was.P) / 3;
      const eta = CFG.learning * comprehension * importance * (novelty + surprise) / 2, learnRate = eta * (0.25 + 0.75 * was.R);
      const socialImportance = Math.min(1, Math.max(benef, negative, Math.abs(o.autonomy)));
      const socialEta = CFG.learning * comprehension * socialImportance * (0.25 + novelty / 2 + Math.min(1, Math.abs(positive - negative)) / 4);
      const socialRate = socialEta * (0.25 + was.S / 4 + was.R / 2);
      // remembered value of this kind of act in this kind of situation: V' = (V + eta v) / (1 + eta)
      p.memory[key] = { c: ctx, v: ((prev ? prev.v : 0) + eta * actual) / (1 + eta), n: Math.min(1000000, (prev ? prev.n : 0) + 1) };
      const keys = Object.keys(p.memory);
      if (keys.length > CFG.memoryCap) {
        let victim = keys.sort((x, y) => p.memory[x].n - p.memory[y].n || (x < y ? -1 : x > y ? 1 : 0))[0];
        if (victim === key) victim = Object.keys(p.memory).sort().filter(k => k !== key)[0];
        delete p.memory[victim];
      }
      if (isActor && kind !== 'wait' && kind !== 'approach' && kind !== 'withdraw') {      // self-model: expected effect against the seen effect
        const error = Math.min(1, Math.abs(ev.expected.self_gain + ev.expected.other_gain - o.self_gain - benef));
        p.K = B(p.K, learnRate * (1 - error), learnRate * error);
      }
      const careSelf = isActor && kind === 'rest' ? o.self_gain : 0, overload = isActor && !sustainable ? o.cost : 0;
      p.S = B(p.S, eta * careSelf, eta * overload);
      if (kind === 'withdraw' || target !== null) p.J = B(p.J, socialRate * (Math.max(0, o.autonomy) + positive), socialEta * negative);
      if (isTarget) {                                                                       // receiving is evidence about the giver
        const r = relationOf(p, actor), rate = socialEta * benef, bad = socialEta * negative;
        r.trust = B(r.trust, rate, bad); r.attachment = B(r.attachment, rate / 3, bad / 2);
        r.understanding = B(r.understanding, eta / 4, 0); r.fear = B(r.fear, bad, rate / 2);
      }
      // acquired response to one's own wave (one number per kind in this port): being cared for, or caring for oneself, widens it
      const careD = isActor && kind === 'rest' ? o.self_gain : isTarget ? o.other_gain : 0;
      p.dSelf = B(p.dSelf, learnRate * careD, 0);
      // the bond layer: what a welcomed or refused contact teaches the two people about each other
      if ((kind === 'greet' || kind === 'court') && (isActor || isTarget)) {
        const other = isActor ? target : actor, r = relationOf(p, other), etaB = CFG.learning * comprehension;
        const rho = this.attraction(old, fields, who, other, distance(was.pos, old[other].pos));
        const gain = isActor ? o.self_gain : o.other_gain;
        if (ev.answer === 'accept') {
          if (isActor) { r.trust = B(r.trust, etaB * gain, 0); r.attachment = B(r.attachment, etaB * gain / 3, 0); }
          r.understanding = B(r.understanding, etaB / 4, 0);
          if (eligible(was, old[other])) {
            const base = gain + (kind === 'court' ? CFG.relief : 0);
            p.desire[other] = B(p.desire[other] || 0, CFG.desireGain * etaB * Math.max(0, rho) * base, CFG.desireGain * etaB * Math.max(0, -rho) * base);
          }
        } else if (isActor) {
          r.understanding = B(r.understanding, etaB / 4, 0);
          if (p.desire[other] !== undefined) p.desire[other] = B(p.desire[other], 0, etaB * (kind === 'court' ? 0.25 : 0.05));
        } else if (o.harm > 0) {                                                            // pushed after a known "no"
          const bad = etaB * (o.harm + Math.max(0, -o.autonomy));
          r.fear = B(r.fear, bad, 0); r.trust = B(r.trust, 0, bad);
          if (p.desire[other] !== undefined) p.desire[other] = B(p.desire[other], 0, bad);
        }
      }
      p.sources.push(ev.id); if (p.sources.length > CFG.sourcesCap) p.sources.shift();
      return { eta, socialEta, actual, prediction };
    }

    step() {
      const s = this.s, tick = s.tick, t = tick * DT;
      // 1. physiology: time alone makes company matter more; being awake tires
      s.people.forEach(p => { p.solitude = Math.min(1, p.solitude + CFG.solitudeStep); p.fatigue = Math.min(1, p.fatigue + CFG.fatigueStep * (3 - CFG.stamina) / 2); });
      const old = clone(s.people);
      // 2. the Core, read only: the shared world wave at the hubs, each being's own wave where it stands
      const W = HUBS.map(q => this.readers[0].read(t, q).world);
      s.long = s.long.map((v, h) => (27 * v + Math.min(1, dot(W[h], W[h]))) / 28);
      const fields = old.map((p, i) => {
        const f = this.readers[i].read(t, p.pos); let signal = [0, 0, 0], count = 0;
        s.emitted.forEach((e, j) => { if (i === j) return; const k = Math.max(0, 1 - distance(p.pos, e.pos) / 6); if (k) { count++; signal = signal.map((v, a) => v + k * e.v[a]); } });
        if (count) signal = signal.map(x => x / count);
        const sus = susceptibility(p);
        return { world: f.world, personal: f.personal, incident: f.personal.map((v, a) => v + f.world[a]), response: f.personal.map((v, a) => sus * (v + signal[a])) };
      });
      // 3. everyone chooses from the same snapshot; the others' answers come from their own state
      const decisions = old.map((p, i) => this.policy(i, old, fields, tick));
      const order = []; for (let k = 0; k < 6; k++) order.push((k + tick) % 6);
      const events = old.map((p, i) => {
        const d = decisions[i];
        return { id: tick + ':' + i + ':' + d.kind + ':' + (d.target === null ? '-' : d.target), tick, actor: i, kind: d.kind, target: d.target, expected: d.expected, rho: d.rho, utility: d.utility, answer: null,
                 outcome: { self_gain: 0, other_gain: 0, harm: 0, autonomy: 0, cost: 0 } };
      });
      events.forEach(ev => { if (ev.kind === 'greet' || ev.kind === 'court') ev.answer = this.respond(ev.target, ev.actor, ev.kind, old, fields, decisions); });
      // 4. real results: effort is spent, loneliness is relieved only where the contact was welcomed
      const relief = [0, 0, 0, 0, 0, 0];
      order.forEach(i => {
        const ev = events[i], p = s.people[i], was = old[i], o = ev.outcome, j = ev.target;
        if (ev.kind === 'rest') { const n = Math.min(was.fatigue, CFG.restRelief); p.fatigue = Math.max(0, p.fatigue - n); o.self_gain = n; o.cost = CFG.restCost; }
        else if (ev.kind === 'approach' || ev.kind === 'withdraw') {
          p.fatigue = Math.min(1, p.fatigue + CFG.actFatigue); o.cost = CFG.actionCost; o.autonomy = ev.kind === 'withdraw' ? CFG.withdrawAutonomy : 0;
        } else if (ev.kind === 'greet' || ev.kind === 'court') {
          p.fatigue = Math.min(1, p.fatigue + CFG.actFatigue); o.cost = CFG.actionCost;
          const knownNo = recent(was.refused, j, tick) || (ev.kind === 'court' && recent(was.courtNo, j, tick));
          if (ev.answer === 'accept') {
            const ga = Math.min(was.solitude, CFG.relief), gb = Math.min(old[j].solitude, CFG.relief);
            relief[i] = Math.max(relief[i], ga); relief[j] = Math.max(relief[j], gb); o.self_gain = ga; o.other_gain = gb;
            if (ev.kind === 'court') {
              p.courtOk[j] = tick;
              if (s.people[j].courtOk[i] !== undefined && this.partnerOf(i) === null && this.partnerOf(j) === null) {      // both chose each other, each was accepted
                s.partners.push(i < j ? [i, j] : [j, i]); s.partners.sort((x, y) => x[0] - y[0]); ev.bonded = true; this.count('bonded');
              }
            }
          } else {
            if (knownNo) { o.harm = CFG.harmPressure; o.autonomy = CFG.autonomyPressure; ev.pressure = true; this.count('pressure'); }
            if (ev.answer === 'reject') p.refused[j] = tick;
            if (ev.kind === 'court') p.courtNo[j] = tick;
          }
          this.count(ev.kind + ':' + ev.answer); if (ev.kind === 'greet' && ev.answer === 'accept') s.contacts++;
        }
        if (ev.kind !== 'greet' && ev.kind !== 'court') this.count(ev.kind);
      });
      relief.forEach((n, i) => { s.people[i].solitude = Math.max(0, s.people[i].solitude - n); });
      // 5. experience: the actor and the person it was done to learn from the fixed result (nothing learned changes this tick's choices)
      events.forEach(ev => { this.learn(ev.actor, ev, old, fields); if (ev.target !== null) this.learn(ev.target, ev, old, fields); });
      // 6. what was seen of the others' wish for distance is remembered
      old.forEach((a, i) => { for (let j = 0; j < 6; j++) if (j !== i && distance(a.pos, old[j].pos) <= CFG.perception) s.people[i].boundaries[j] = old[j].consent; });
      // 7. a pair ends when either side has learned fear of the other or lost trust (being apart is allowed)
      s.partners = s.partners.filter(pr => {
        const rx = relation(s.people[pr[0]], pr[1]), ry = relation(s.people[pr[1]], pr[0]);
        if (Math.max(rx.fear, ry.fear) >= CFG.fearReject || Math.min(rx.trust, ry.trust) < CFG.trustFloor) { delete s.people[pr[0]].courtOk[pr[1]]; delete s.people[pr[1]].courtOk[pr[0]]; this.count('parted'); return false; }
        return true;
      });
      // 8. movement in the fixed space: own steps (approach, leaving room) or the field's routing of 0.1 (long world flow + instant response)
      const next = old.map((p, i) => {
        const ev = events[i];
        if (ev.kind === 'approach') { const q = old[ev.target].pos, d = distance(p.pos, q); return d <= CFG.speed ? q.slice() : p.pos.map((v, a) => v + CFG.speed * (q[a] - v) / d); }
        if (ev.kind === 'withdraw') {
          const q = old[ev.target].pos, d = distance(p.pos, q), dir = d > 1e-9 ? p.pos.map((v, a) => (v - q[a]) / d) : [i < ev.target ? -1 : 1, 0, 0];
          const moved = p.pos.map((v, a) => v + CFG.speed * dir[a]), rr = Math.sqrt(moved[0] * moved[0] + moved[2] * moved[2]);
          return rr > CFG.ground ? [moved[0] * CFG.ground / rr, moved[1], moved[2] * CFG.ground / rr] : moved;
        }
        const scores = HUBS.map((h, j) => (s.longOn ? s.long[j] : 0) + (s.short ? 0.5 * coh(fields[i].response, W[j]) : 0) - 0.025 * distance(p.pos, h));
        const h = scores.indexOf(Math.max(...scores)), target = HUBS[h], d = distance(p.pos, target);
        return d <= CFG.speed ? target.slice() : p.pos.map((v, a) => v + CFG.speed * (target[a] - v) / d);
      });
      s.people.forEach((p, i) => { p.pos = next[i]; const ev = events[i]; p.act = { kind: ev.kind, target: ev.target, answer: ev.answer }; });
      s.emitted = old.map((p, i) => ({ pos: p.pos, v: fields[i].personal }));
      s.last = events.filter(ev => ev.target !== null).map(ev => ({ i: ev.actor, j: ev.target, kind: ev.kind, answer: ev.answer, pressure: !!ev.pressure, bonded: !!ev.bonded }));
      s.tick++; s.fields = fields; s.hubs = HUBS; s.worldVectors = W;
      this.events = events; this.before = old; this.fieldsBefore = fields;
      return clone(s);
    }

    // Display only: the shared world wave read at fixed points of the ground at the current instant. Never stored, never fed back.
    wave(n) {
      const t = this.s.tick * DT, out = [], m = n || 5, half = (m - 1) / 2;
      for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) {
        const q = [(a - half) * 9 / (m - 1), 0, (b - half) * 9 / (m - 1)];
        if (q[0] * q[0] + q[2] * q[2] > 5.6 * 5.6) continue;
        out.push({ q, v: this.readers[0].read(t, q).world });
      }
      return out;
    }
  }
  const api = { Simulation, coh, B, kernel, publicNeed, recall, validate, DT, VERSION, SOURCE, CFG, START, HUBS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DT_FIELD_SIM = api;
})(this);
