// Dream Tree 통합 데모 v3 — 저장.
// 상태 체크포인트를 두 칸(A/B)에 번갈아 쓴다. 쓰는 도중 끊겨도 다른 칸이 남는다. 읽을 때 검사값이 맞는 최신 칸을 고른다.
// 사진 원본은 IndexedDB에 그대로 둔다(줄이거나 고치지 않는다).
(function () {
  var G = window.DT_LOGIC, KEY = "dt_demo_v3_", S = null, slot = 0, listeners = [], offKey = KEY + "clock";
  function sum(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
  function now() { return Date.now() + (+localStorage.getItem(offKey) || 0); }
  function readSlot(k) {
    try { var o = JSON.parse(localStorage.getItem(KEY + k)); return o && sum(o.body) === o.sum ? { seq: o.n || 0, S: JSON.parse(o.body) } : null; }
    catch (e) { return null; }
  }
  function load() {
    var a = readSlot("A"), b = readSlot("B"), pick = a && b ? (a.seq >= b.seq ? a : b) : (a || b);
    var info = { restored: !!pick, recovered: !!pick && !(a && b) && !!localStorage.getItem(KEY + "A") && !!localStorage.getItem(KEY + "B") };
    S = pick ? pick.S : G.fresh(now());
    slot = pick === b ? 1 : 0;
    info.offlineFruits = G.settleOffline(S, now(), 30);
    G.tick(S, now());
    save();
    return info;
  }
  function save() {
    slot = 1 - slot;
    S._n = (S._n || 0) + 1;
    var body = JSON.stringify(S);
    try { localStorage.setItem(KEY + (slot ? "B" : "A"), JSON.stringify({ n: S._n, at: Date.now(), sum: sum(body), body: body })); }
    catch (e) { console.warn("save failed", e); }
  }
  function act(fn) {           // 상태를 바꾸는 모든 동작은 여기로. 바로 저장하고 화면에 알린다.
    var r = fn(S, now()); save(); emit(); return r;
  }
  function emit() { listeners.forEach(function (f) { try { f(S); } catch (e) { console.error(e); } }); }
  function on(f) { listeners.push(f); }

  // ---- 사진 원본 (IndexedDB) ----
  var dbp = null, urls = {};
  function db() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open("dt_demo_v3", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("photos"); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function putPhoto(file) {
    var id = "p" + now().toString(36) + (S.seq++).toString(36);
    return db().then(function (d) { return new Promise(function (res, rej) {
      var tx = d.transaction("photos", "readwrite"); tx.objectStore("photos").put(file, id);
      tx.oncomplete = function () { urls[id] = URL.createObjectURL(file); res(id); }; tx.onerror = function () { rej(tx.error); };
    }); });
  }
  function photoUrl(id) {
    if (urls[id]) return Promise.resolve(urls[id]);
    return db().then(function (d) { return new Promise(function (res) {
      var rq = d.transaction("photos").objectStore("photos").get(id);
      rq.onsuccess = function () { if (rq.result) { urls[id] = URL.createObjectURL(rq.result); res(urls[id]); } else res(null); };
      rq.onerror = function () { res(null); };
    }); });
  }
  function exportJson() { return JSON.stringify({ app: "dreamtree-demo-v3", at: new Date(now()).toISOString(), state: S }, null, 1); }
  function importJson(text) { var o = JSON.parse(text); if (!o || o.app !== "dreamtree-demo-v3" || !o.state || !o.state.days) throw new Error("BAD_FILE"); S = o.state; G.tick(S, now()); save(); emit(); }
  function reset() { localStorage.removeItem(KEY + "A"); localStorage.removeItem(KEY + "B"); localStorage.removeItem(offKey); S = G.fresh(now()); save(); emit(); }
  function shift(ms) { localStorage.setItem(offKey, String((+localStorage.getItem(offKey) || 0) + ms)); act(function (s, t) { G.tick(s, t); }); }
  function clockOffset() { return +localStorage.getItem(offKey) || 0; }

  window.DT_STORE = { load: load, save: save, act: act, on: on, emit: emit, now: now, get state() { return S; },
    putPhoto: putPhoto, photoUrl: photoUrl, exportJson: exportJson, importJson: importJson, reset: reset, shift: shift, clockOffset: clockOffset };
})();
