// love_worker.js - runs the full reference port (app/love/love_ref.js) with live Core readings, off the main thread.
// The worker only drives the world and reports what is seen; every rule is in love_ref.js (= the Python reference).
importScripts('../vendor/genesis_core070/data/core070_data.js', '../vendor/genesis_core070/gsm2.js', '../vendor/genesis_core070/exact.js', '../vendor/genesis_core070/zeta070.js',
  '../vendor/genesis_core070/core070.js', '../src/engine/genesis_interface.js', 'love/love_ref.js', 'love/love_scenarios.js', 'love/love_ref_heads.js', 'love/love_bond_c1.js');
var SAVE_FORMAT = 'love-browser-save/1';
var world = null, source = null, scenario = null, last = [], counters = null, verified = null;
var rules = 'ref', stepped = 0;      // rules: 'ref' = the reference (default, compared with Python), 'c2' = candidate love_bond_c1.js (never compared)
function freshCounters() { return { share: 0, teach: 0, welcomed: 0, declined: 0, rejected: 0, courts: 0, pairs_formed: 0, known_no_offered: 0, known_no_chosen: 0, pressure: 0 }; }
function fail(m) { throw new Error(m); }
function okCounters(c) { var f = freshCounters(); return c && typeof c === 'object' && Object.keys(f).every(function (k) { return Number.isSafeInteger(c[k]) && c[k] >= 0; }); }
function init(name, save, want) {
  var S = DT_LOVE_SCENARIOS, L = DT_LOVE, C = DT_LOVE_C1;
  rules = save ? (save.rules === 'c2' ? 'c2' : 'ref') : (want === 'c2' ? 'c2' : 'ref'); stepped = save && Number.isSafeInteger(save.stepped) && save.stepped >= 0 ? save.stepped : 0;
  if (save) {
    if (save.format !== SAVE_FORMAT || save.port !== L.PORT || !S.SCENARIOS[save.scenario] || !save.state) fail('저장 형식이 맞지 않습니다.');
    name = save.scenario;
  }
  var sc = S.SCENARIOS[name]; if (!sc) fail('알 수 없는 실험입니다.');
  source = new L.CoreSource(DT_ENGINE, sc.births, sc.ref.actors);
  if (source.identity !== sc.ref.source_id) fail('Core 식별자가 기준판과 다릅니다.');
  if (save) {
    world = rules === 'c2' ? C.BondWorldC1.restore(save.state, source) : L.BondWorld.restore(save.state, source);                    // refuses another version, another source, out-of-range values
    if (world.scenario !== name) fail('저장된 실험이 다릅니다.');
    counters = okCounters(save.counters) ? save.counters : fail('저장 값 오류');
    verified = save.verified && Number.isSafeInteger(save.verified.tick) && save.verified.tick <= world.tick ? { tick: save.verified.tick, ok: !!save.verified.ok } : null;
    if (verified) { var h = DT_LOVE_REF_HEADS[name].heads[world.tick]; if (h !== undefined && h !== world.head) verified.ok = false; }   // a save that left the reference's run cannot claim it
    else if (world.tick > 0) verified = { tick: 0, ok: false };
  } else { world = sc.make(source, {}); if (rules === 'c2') world = C.upgrade(world, source); counters = freshCounters(); verified = { tick: 0, ok: true }; }
  if (rules === 'c2') verified = { tick: 0, ok: false };
  scenario = name; last = [];
}
function step() {
  var L = DT_LOVE, es = world.step(); last = [];
  es.forEach(function (e) {
    var a = e.actual, social = a.kind === 'greet' || a.kind === 'court';
    var pushed = e.intent.alternatives.filter(function (x) { return x.social && (x.kind === 'greet' || x.kind === 'court') && x.terms.autonomy < 0; });
    if (pushed.length) { counters.known_no_offered++; if (social && e.intent.terms.autonomy < 0) counters.known_no_chosen++; }
    var pressure = social && a.harm > 0;
    if (a.kind === 'share' && a.ok) counters.share++;
    if (a.kind === 'teach' && a.ok) counters.teach++;
    if (social) { if (a.response === 'accept') { if (a.kind === 'greet') counters.welcomed++; } else if (a.response === 'decline') counters.declined++; else counters.rejected++; }
    if (a.kind === 'court') counters.courts++;
    if (a.bonded) counters.pairs_formed++;
    if (pressure) counters.pressure++;
    if (a.kind === 'withdraw' && e.intent.discomfort) stepped++;
    last.push({ actor: e.actor, kind: a.kind, target: e.target, ok: a.ok, reason: a.reason, answer: a.response === undefined ? null : a.response, pressure: pressure, bonded: !!a.bonded,
                uneasy: !!e.intent.discomfort, again: social && e.intent.terms.autonomy < 0, witnesses: e.third_parties.length, rho: e.intent.resonance ? e.intent.resonance.coherence : 0 });
  });
  var h = DT_LOVE_REF_HEADS[scenario].heads[world.tick];
  if (rules === 'ref' && h !== undefined && verified && verified.ok) verified = { tick: world.tick, ok: h === world.head };
  void L;
}
function view(withSave) {
  var S = DT_LOVE_SCENARIOS, ids = world.ids(), acts = {};
  last.forEach(function (e) { acts[e.actor] = e; });
  var out = { ok: true, port: DT_LOVE.PORT, reference: [DT_LOVE.VERSION, DT_LOVE.RESONANCE_VERSION, DT_LOVE.BOND_VERSION], scenario: scenario, title: S.SCENARIOS[scenario].title,
    tick: world.tick, head: world.head, verified: verified, reference_ticks: DT_LOVE_REF_HEADS[scenario].ticks,
    patch: { pos: world.patch_pos.slice(), stock: world.patch }, warehouse: world.warehouse, consumed: world.consumed, partners: world.partners.map(function (p) { return p.slice(); }),
    counters: counters, last: last,
    people: ids.map(function (k) {
      var a = world.agents[k], p = world.people[k], s = world.social[k], rs = world.resonance_state[k];
      return { id: k, name: S.NAMES[k] || k, sex: p.sex, stage: p.stage, pos: a.pos.slice(), consent: a.consent, hunger: a.hunger, fatigue: a.fatigue, solitude: s.solitude, food: a.food, skill: a.skill,
               S: a.S, K: a.K, G: a.G, X: a.X, J: a.J, mate: world.partner_of(k), act: acts[k] || null, modes: rs.self.map(function (x, i) { return Math.min(DT_LOVE.Q, x + rs.other[i]); }) };
    }) };
  if (rules === 'c2') {                 // candidate only: what each adult feels toward each other one (shown for now; the user may hide it later)
    out.candidate = { version: DT_LOVE_C1.C1_VERSION, stepped_away: stepped, people: {} };
    ids.forEach(function (k) {
      var a = world.agents[k], s = world.social[k], row = { limit: world.limit(a), uneasy: [], serious: [], felt: {} };
      ids.forEach(function (b) { if (b === k || !world.adults(k, b)) return; row.felt[b] = world.discomfort(s, b);
        if (world.over(k, a, s, b)) row.uneasy.push(b); if (world.serious(k, b, s, world.social)) row.serious.push(b); });
      out.candidate.people[k] = row;
    });
  }
  if (withSave) { out.save = { format: SAVE_FORMAT, port: DT_LOVE.PORT, scenario: scenario, state: world.state(), counters: counters, verified: verified }; if (rules === 'c2') { out.save.rules = 'c2'; out.save.stepped = stepped; } }
  out.rules = rules;
  return out;
}
onmessage = function (e) {
  try {
    var m = e.data;
    if (m.type === 'init') init(m.scenario, m.save || null, m.rules);
    if (!world) fail('초기화가 필요합니다.');
    if (m.type === 'step') { var n = Math.max(1, Math.min(40, m.n | 0)); for (var i = 0; i < n; i++) step(); }
    postMessage(view(!!m.save_out || m.type === 'init' || m.type === 'save'));
  } catch (error) { postMessage({ ok: false, error: String(error.message || error) }); }
};
