// Dream Tree · v3 시험판의 틀: 기존 드림트리의 세계만 화면 가득 보여 준다 (사용자 2026-12-13
// "기존 드림트리의 세계관에 지금 새롭게 만들고 있는 UI나 미션의 적용방식, 다이어리 적용방식을 넣으라").
// - app/v3_world.html 에서만 쓴다. app/index.html 과 shell2.js 는 그대로다.
// - 세계 장면은 기존 그대로다: DT_WORLD_UI.scene(ctx) 가 만드는 장면과 그 연결(근원 오행 · 공명 · 하늘 · 밤하늘 · 둥근 섬 · 레벨업 방출파).
// - 화면 위의 UI(상단 바 · 메뉴 · 퀘스트 · 성장 기록)는 이 창을 품은 바깥 창(demo_v3/dreamtree.html)이 그린다.
// - 바깥 창이 주는 값(window.parent.DT_V3_HOST)으로 바뀌는 것은 세계에 "보이는" 값 셋뿐이다: 레벨, 나무에 달린 열매 수, 나무로 날아가는 빛의 수.
//   기존 원장 · 성장 규칙 · Core 는 건드리지 않는다. 바깥 창이 없으면(이 파일을 혼자 열면) 기존 값 그대로 보인다.
(function () {
  "use strict";
  var H = null, ctx = null, box = null, key = null, cur = null, pend = null, ready = false, heard = false;
  var SEEN = "dreamtree.v1.worldseen", SEEN3 = "dreamtree.v3.worldseen";      // "지난번에 본 레벨" 기록은 기존 앱의 것과 섞지 않는다

  function host() { try { return window.parent !== window ? window.parent.DT_V3_HOST || null : null; } catch (e) { return null; } }
  function tell(name, a) { var B = host(); try { if (B && typeof B[name] === "function") B[name](a); } catch (e) { /* 바깥 창은 선택 */ } }
  function remap(k) { return typeof k === "string" && k.indexOf(SEEN) === 0 ? SEEN3 + k.slice(SEEN.length) : k; }
  function patch() {
    var B = host(); if (!B || ctx.__v3) return;
    ctx.__v3 = true;
    var lv = ctx.level, fr = ctx.fruit, ld = ctx.load, sv = ctx.save;
    ctx.level = function () { var v = +B.level(); return v >= 1 ? Math.floor(v) : lv(); };
    ctx.fruit = function () { var f = fr(), n = B.onTree(), o = {}, k; if (n === null || n === undefined) return f; for (k in f) o[k] = f[k]; o.onTree = n; return o; };
    ctx.takeGift = function () { return +B.takeGift() || 0; };
    ctx.takePetEat = function () { return 0; };                                // 먹으러 가는 모습은 바깥 창이 열매가 떨어진 때에 맞춰 보낸다
    ctx.load = function (k) { return ld(remap(k)); };
    ctx.save = function (k, v) { return sv(remap(k), v); };
  }

  function frameOf(n) { return n ? n.querySelector("iframe") : null; }
  function scene() { var f = frameOf(cur); try { return f && f.contentWindow.dreamScene || null; } catch (e) { return null; } }
  /* 장면에 넣는 값(레벨 · 성장 · 계절 · 근원 …)이 바뀌면 기존 앱과 같이 장면을 새로 연다. 새 장면이 준비될 때까지 보던 장면을 그대로 둔다 */
  function sync() {
    var W = window.DT_WORLD_UI, k, n;
    if (!W || !W.scene || !box) return;
    try { k = W.sceneKey(ctx); } catch (e) { H.log("error", "세계 장면 값 읽기 실패: " + (e.code || e.message)); return; }
    if (k === key && (cur || pend)) return;
    key = k;
    if (pend) { box.removeChild(pend); pend = null; }
    try { n = W.scene(ctx); } catch (e) { H.log("error", "세계 장면 표시 실패: " + (e.code || e.message)); return; }
    // 사용자 2026-12-13: 세계는 "이전에 섬으로 만든 버전"(나무의 디테일에 Core를 적용하고 섬이 넓어지는 완성형)이다.
    // 장면이 원래 가진 예전 모습 스위치(look=old: 섬 · 나무 · 풀 · 주인공 모두 12월 11일의 평평한 새 모습 이전)를 켠다. 장면 파일은 그대로다.
    try { var f0 = frameOf(n), u0 = f0.getAttribute("src"); if (!/[#&]look=old(&|$)/.test(u0)) f0.setAttribute("src", u0 + "&look=old"); } catch (e) { /* 장면 주소를 읽지 못함 */ }
    if (!cur) { cur = n; ready = false; box.appendChild(n); }
    else { pend = n; n.style.visibility = "hidden"; box.appendChild(n); }
  }
  /* 처음 시점: 섬 가까이 (shell2.js 와 같은 값) */
  var START = { tall: [0.42, 3.6], wide: [0.36, 3.0] };   // 사용자 2026-12-13 "이렇게 확대한 화면에서 시작하게 만들어": 오프닝처럼 나무 가까이에서 시작 (전: 0.78 / 0.62, 섬 전체가 보이는 거리)
  function startView() {
    try {
      var w = frameOf(cur).contentWindow, S = w.dreamScene, c = S.debug.cam(), spin = !!S.get().spin, v = w.innerWidth / Math.max(1, w.innerHeight) < 0.8 ? START.tall : START.wide;
      S.lookAt(c.theta, c.phi, v[0], v[1]); S.set({ spin: spin });
    } catch (e) { H.log("error", "처음 시점 맞추기 실패: " + (e.code || e.message)); }
  }
  /* v4 (사용자 2026-12-20: "세계 → 나무를 처음 터치"): 장면은 누른 곳이 무엇인지 알려 주지 않는다(장면 파일은 고치지 않는다).
     그래서 끌지 않고 짧게 톡 누른 자리가 화면 가운데(처음 시점에서 나무가 서 있는 자리)면 나무를 누른 것으로 보고 바깥 창에 알린다. 어림 판정이다. */
  function watchTaps(f) {
    try {
      var w = f.contentWindow, d = w.document, st = null; if (d.__v3tap) return; d.__v3tap = true;
      d.addEventListener("pointerdown", function (e) { st = { x: e.clientX, y: e.clientY, t: e.timeStamp }; }, true);
      d.addEventListener("pointerup", function (e) {
        if (!st) return; var dx = e.clientX - st.x, dy = e.clientY - st.y, dt = e.timeStamp - st.t; st = null;
        if (dx * dx + dy * dy > 100 || dt > 450) return;
        var x = e.clientX / Math.max(1, w.innerWidth), y = e.clientY / Math.max(1, w.innerHeight);
        if (Math.abs(x - 0.5) < 0.3 && y > 0.2 && y < 0.72) tell("treeTap");
      }, true);
    } catch (e) { /* 장면 창을 읽지 못함: 나무 대화는 성장 목표에서 열 수 있다 */ }
  }
  function onReady(e) {
    if (!e.data || e.data.dream !== "ready" || !box) return;
    var pf = frameOf(pend), cf = frameOf(cur);
    if (pf && e.source === pf.contentWindow) { box.removeChild(cur); cur = pend; pend = null; cur.style.visibility = ""; }
    else if (!cf || e.source !== cf.contentWindow) return;
    ready = true;
    watchTaps(frameOf(cur));
    setTimeout(function () { startView(); tell("sceneReady"); }, 0);
  }
  function post(m) { var f = frameOf(cur); if (!f || !ready) return false; try { f.contentWindow.postMessage({ dream: m }, "*"); return true; } catch (e) { return false; } }
  /* 나무에 달린 열매 수를 정확히 그 수만큼 보이게 한다 (world_ui.js 의 장면 준비 때와 같은 계산) */
  function fruit(n) {
    var W = window.DT_WORLD_UI, f = frameOf(cur), places = 0, share = 0, exact = null;
    if (!f || !ready || !W) return false;
    try {
      var T = f.contentWindow.dreamScene.debug.DreamTree, a = T && T.fruit && T.fruit.geometry.attributes.aS, rs = [], i;
      if (a) for (i = 1; i < a.array.length; i += 3) rs.push(a.array[i]);
      exact = W._logic.fruitShare(n, rs);
      if (exact) { places = exact.places; share = exact.share; }
    } catch (x) { exact = null; }
    if (!exact) { try { places = f.contentWindow.dreamScene.info().fruits || 0; } catch (x) { places = 0; } share = places ? Math.min(1, n / places) : 0; }
    post({ fruit: share });
    try { f.contentWindow.dreamScene.debug.Foliage.uniforms.uFruit.value = share; } catch (x) { /* 읽을 수 없음 */ }
    return { shown: exact ? exact.shown : null, places: places, share: share };
  }
  /* 글자 없는 세계 사진: 지금 장면을 한 장 그리고 바로 복사한다 */
  function snapshot(cb) {
    try {
      var w = frameOf(cur).contentWindow, ds = w.dreamScene, cv = w.document.querySelector("canvas");
      if (ds.debug && ds.debug.step) ds.debug.step(0);
      var out = document.createElement("canvas"); out.width = cv.width; out.height = cv.height; out.getContext("2d").drawImage(cv, 0, 0);
      out.toBlob(function (b) { cb(b); }, "image/jpeg", 0.92);
    } catch (e) { cb(null); }
  }
  /* 오늘의 운세 카드(app/fortune.html)에 넣는 값: shell2.js 사주 메뉴와 같은 읽기 (Core 값 그대로, 보이기 전용). 태어난 날의 정보가 없으면 null */
  function fortune() {
    var F = window.DT_RESONANCE_FIELDS, src = null, rs = null, g0 = 0.5;
    try { src = ctx.fieldsSource ? ctx.fieldsSource() : null; } catch (e) { src = null; }
    if (!src || !F) return null;
    var now0 = +new Date(ctx.clock()), d0 = new Date(now0), today = Math.floor(Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate()) / 864e5);
    try { F.fieldsAt(src.split(now0), src.reading(now0), src.sex); } catch (e) { H.log("error", "운세 분야 읽기 실패: " + (e.code || e.message)); return null; }
    try { rs = ctx.resonanceSource ? ctx.resonanceSource() : null; } catch (e) { rs = null; }
    try { var ds = scene(); if (ds && ds.get) g0 = +ds.get().growth || 0.5; } catch (e) { g0 = 0.5; }
    var dirKey = function (d) { return d > F.CALM ? "up" : d < -F.CALM ? "down" : "calm"; }, memo = {};
    return { today: today, growth: g0, at: function (dn) {
      if (memo[dn] !== undefined) return memo[dn];
      var ms = now0 + (dn - today) * 864e5, o = { v: {}, d: {}, luck: {} }, R0;
      if (rs && ms < rs.worldBirthUtcMs) return (memo[dn] = null);
      try { R0 = F.fieldsAt(src.split(ms), src.reading(ms), src.sex).fields; } catch (e) { return (memo[dn] = null); }
      Object.keys(R0).forEach(function (k) { var f = R0[k]; o.v[k] = null; o.d[k] = null;
        if (k === "total") { o.v[k] = Math.round(f.score); o.d[k] = dirKey(f.bodyDirection); }
        else if (k === "grow" || k === "vital") o.v[k] = Math.round(100 * f.value);
        else if (f.main && f.main.shown === "body") { o.v[k] = Math.round(100 * f.main.body.strength); o.d[k] = dirKey(f.main.body.direction); }
        else if (f.main && f.main.shown === "luck") { o.d[k] = dirKey(f.main.luck.net); o.luck[k] = true; } });
      return (memo[dn] = o); } };
  }

  function mount(rootEl, hostObj) {
    H = hostObj; ctx = hostObj.ctx; key = null; cur = null; pend = null; ready = false;
    patch();
    box = H.el("div", { class: "sh2-world" });
    rootEl.appendChild(box);
    if (!heard) { heard = true; window.addEventListener("message", onReady); }
    tell("mounted");
  }
  function alive() { return !!(box && box.isConnected); }
  function refresh() { if (alive()) sync(); }

  window.DT_SHELL2 = { mount: mount, refresh: refresh, alive: alive, go: function () { /* 화면 이동은 바깥 창의 몫 */ }, KO: {},
    state: function () { return { open: false, view: "world", building: false }; }, close: function () { }, open: function () { } };
  window.DT_WORLD_ONLY = { sync: sync, post: post, fruit: fruit, snapshot: snapshot, fortune: fortune, scene: scene,
    ready: function () { return ready; }, swapping: function () { return !!pend; },
    info: function () { var s = scene(); try { return s ? s.info() : null; } catch (e) { return null; } },
    level: function () { return ctx ? ctx.level() : null; } };
})();
