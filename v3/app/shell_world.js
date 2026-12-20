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
    if (cur && ready && !pend && key && inPlace(key, k)) { key = k; return; }   // 레벨 · 나무 크기만 바뀜: 보던 장면에 값만 넣는다(아래 inPlace)
    key = k;
    if (pend) { box.removeChild(pend); pend = null; }
    try { n = W.scene(ctx); } catch (e) { H.log("error", "세계 장면 표시 실패: " + (e.code || e.message)); return; }
    // 사용자 2026-12-13: 세계는 "이전에 섬으로 만든 버전"(나무의 디테일에 Core를 적용하고 섬이 넓어지는 완성형)이다.
    // 장면이 원래 가진 예전 모습 스위치(look=old: 섬 · 나무 · 풀 · 주인공 모두 12월 11일의 평평한 새 모습 이전)를 켠다. 장면 파일은 그대로다.
    try { var f0 = frameOf(n), u0 = f0.getAttribute("src"); if (!/[#&]look=old(&|$)/.test(u0)) f0.setAttribute("src", u0 + "&look=old"); } catch (e) { /* 장면 주소를 읽지 못함 */ }
    /* 레벨업으로 나무가 커지면(사용자 2026-12-21 "나무가 자라는 애니메이팅이 어색해"): 새 장면을 지금 나무 크기와 함께 연다(growFrom).
       새 장면은 같은 크기의 나무로 나타났다가 성장의 빛과 함께 블록 단위로 새 크기까지 자란다(장면의 GrowUp). 나무가 작아지거나 그대로면 붙이지 않는다 */
    if (cur) try { var f1 = frameOf(n), u1 = f1.getAttribute("src"), m1 = /[#&]growth=([0-9.]+)/.exec(u1), g1 = m1 ? +m1[1] : NaN, s0 = scene(), g0 = s0 && s0.get ? +s0.get().growth : NaN;
      if (isFinite(g0) && isFinite(g1) && g1 > g0 + 0.001 && !/[#&]growFrom=/.test(u1)) f1.setAttribute("src", u1 + "&growFrom=" + g0.toFixed(4)); } catch (e) { /* 지금 장면을 읽지 못함: 바로 새 크기 */ }
    if (!cur) { cur = n; ready = false; box.appendChild(n); }
    else { pend = n; n.style.visibility = "hidden"; box.appendChild(n); }
  }
  /* 레벨업 (사용자 2026-12-20 "끊어짐 없이 최적화가 가장 중요해"): 장면 값 가운데 레벨 · 나무 크기 · Core k 만 바뀌었으면 장면을 새로 열지 않는다.
     예전에는 숨긴 창에서 장면 전체(섬 · 나무 · 풀 · 하늘 · 셰이더)를 새로 쌓았고, 같은 화면 실행 줄을 쓰므로 그동안 보던 장면이 멈칫거렸다.
     지금은 보던 장면에 새 값만 넣는다: 장면은 나무만 한 번 다시 쌓고(GrowUp: 예전 키에서 블록 단위로 자란다), 레벨업 빛은 world_link.wave 가 낸다.
     시점 · 용사 · 열매는 그대로 이어진다. 그 밖의 값(계절 · 분위기 · 잠 · 오행 …)이 바뀌면 예전처럼 새 장면을 연다 */
  var INPLACE = { growth: 1, level: 1, corek: 1 };
  function kv(k) { var o = {}; String(k).split("&").forEach(function (p) { if (!p) return; var i = p.indexOf("="); o[i < 0 ? p : p.slice(0, i)] = i < 0 ? "" : p.slice(i + 1); }); return o; }
  function inPlace(k0, k1) {
    if (window.__dtSwapAlways) return false;                             // 확인용: 예전처럼 늘 새 장면을 연다(시험에서 두 길을 견줄 때만)
    var a = kv(k0), b = kv(k1), x;
    for (x in a) if (!INPLACE[x] && a[x] !== b[x]) return false;
    for (x in b) if (!INPLACE[x] && !(x in a)) return false;
    var f = frameOf(cur), S = scene(); if (!f || !S || !S.set || !S.get) return false;
    var g1 = +b.growth, L1 = +b.level, c1 = b.corek !== undefined ? +b.corek : 1, g0 = +S.get().growth;
    if (!isFinite(g1) || !isFinite(L1) || !isFinite(c1)) return false;
    var o = { level: L1, growth: g1, corek: c1 };
    if (isFinite(g0) && g1 > g0 + 0.001) o.growFrom = g0;                  // 커질 때만: 예전 키에서 자란다
    try { S.set(o); } catch (e) { H.log("error", "장면 값 넣기 실패: " + (e.code || e.message)); return false; }
    try { f.contentWindow.__dtLevel = L1; } catch (e) { /* Lv60 뒤의 G(L) 는 world_link 가 다음 그리기에 맞춘다 */ }
    try { if (window.DT_WORLD_LINK && window.DT_WORLD_LINK.wave) window.DT_WORLD_LINK.wave(ctx, f, null); } catch (e) { H.log("error", "레벨업 빛 실패: " + (e.code || e.message)); }
    H.log("world", "장면을 새로 열지 않고 바꿈: Lv " + L1 + ", 성장 " + g1.toFixed(4) + (o.growFrom !== undefined ? " (" + g0.toFixed(4) + " 에서 자람)" : ""));
    return true;
  }
  /* 처음 시점: 섬 가까이 (shell2.js 와 같은 값) */
  var START = { tall: [0.42, 3.6], wide: [0.36, 3.0] };   // 사용자 2026-12-13 "이렇게 확대한 화면에서 시작하게 만들어": 오프닝처럼 나무 가까이에서 시작 (전: 0.78 / 0.62, 섬 전체가 보이는 거리)
  /* 레벨업 등으로 장면을 바꿔 열 때는 보던 시점(돌린 방향 · 거리 · 높이)을 그대로 이어 준다(사용자 2026-12-21: 나무가 자라는 순간에 화면이 처음 시점으로 튀지 않게) */
  function camOf(n) { try { var c = frameOf(n).contentWindow.dreamScene.debug.cam(); return isFinite(c.theta) && isFinite(c.phi) && c.zoom > 0 ? { th: c.theta, ph: c.phi, z: c.zoom, ty: c.target ? c.target[1] : NaN } : null; } catch (e) { return null; } }
  function startView(keep) {
    try {
      var w = frameOf(cur).contentWindow, S = w.dreamScene, c = S.debug.cam(), spin = !!S.get().spin, v = w.innerWidth / Math.max(1, w.innerHeight) < 0.8 ? START.tall : START.wide;
      if (keep) S.lookAt(keep.th, keep.ph, keep.z, isFinite(keep.ty) ? keep.ty : v[1]); else
      S.lookAt(c.theta, c.phi, v[0], v[1]); S.set({ spin: spin });
    } catch (e) { H.log("error", "처음 시점 맞추기 실패: " + (e.code || e.message)); }
  }
  /* v4 (사용자 2026-12-20: "세계 → 나무를 처음 터치"): 장면은 누른 곳이 무엇인지 알려 주지 않는다(장면 파일은 고치지 않는다).
     그래서 끌지 않고 짧게 톡 누른 자리가 화면 가운데(처음 시점에서 나무가 서 있는 자리)면 나무를 누른 것으로 보고 바깥 창에 알린다. 어림 판정이다. */
  /* 나무 터치 (v5.2 7장, 사용자 2026-12-20): 화면 가운데 근사 영역을 없애고, 지금 화면에 실제로 보이는 나무를 눌렀는지 본다.
     카메라에서 누른 점으로 광선을 쏜다(three.js Raycaster). 나무(줄기 · 가지 · 잎 덩어리)가 맞고, 그보다 앞에서 가린 물체가 없을 때만 반응한다.
     - 빈 가운데 · 가지 사이 빈틈: 나무가 맞지 않는다 → 반응 없음. 용사 · 바위 · 땅 · 다른 블록이 앞을 가리면 → 반응 없음. UI 가 덮은 곳은 장면까지 누름이 오지 않는다.
     - 셰이더가 자리를 정하는 인스턴스 기하(꽃 · 열매 · 효과)와 반투명 · 하늘 안쪽 면 · 점 · 선 · 스프라이트는 판정에 넣지 않는다(자리를 알 수 없거나 가리지 않는 것).
       슬라임은 예외: 장면이 그림에 넣은 자리 값을 읽어 몸을 세운 원기둥으로 보고 가림을 판정한다(slimeCover). 도트 모드는 렌즈 왜곡 식을 누른 점에도 똑같이 쓴다(lensNdc).
     - 끌기 · 두 손가락(핀치) · 길게 누르기 · 취소된 누름은 누름으로 세지 않는다. 확대 · 회전 · 화면 크기가 바뀌어도 그 순간의 카메라로 판정한다.
     장면 파일은 고치지 않는다: 첫 그리기에서 장면과 카메라를 받아 둔다(debug.Post.render 를 한 번 감쌌다가 되돌린다). */
  function grab(w) {
    try {
      var P = w.dreamScene && w.dreamScene.debug && w.dreamScene.debug.Post; if (!P || w.__v3pickWrap) return;
      w.__v3pickWrap = true; var orig = P.render;
      P.render = function (sc, cam) { w.__v3pick = { scene: sc, camera: cam }; P.render = orig; return orig.apply(this, arguments); };
    } catch (e) { /* 장면을 읽지 못함 */ }
  }
  function shown(o) { for (var p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  function under(o, g) { for (var p = o; p; p = p.parent) if (p === g) return true; return false; }
  function solid(w, o) {                          // 화면에서 실제로 앞을 가리는 물체인가
    if (!o.isMesh || !shown(o) || (o.geometry && o.geometry.isInstancedBufferGeometry)) return false;
    var ms = Array.isArray(o.material) ? o.material : [o.material];
    return ms.some(function (m) { return m && m.visible !== false && m.colorWrite !== false && !m.transparent && !(m.opacity < 0.99) && m.side !== w.THREE.BackSide; });
  }
  /* 도트 모드 (v5.2 추가 검증, 2026-12-20): 장면의 마지막 도트 단계(Post.pixel)는 화면의 한 점마다 렌즈 왜곡(distort: 어안 · 오목, wide: 좌우로 넓게)으로
     옮긴 자리의 그림을 읽고, 그 자리를 도트 칸의 가운데로 맞춘다. 누른 점도 장면의 셰이더 식 그대로 옮겨서 광선을 쏜다(역산이 아니라 같은 식을 그대로 쓴다).
     왜곡 밖의 어두운 가장자리는 아무것도 아니다(null). 도트 모드 · 렌즈가 꺼져 있으면 그대로 돌려준다. */
  function lensNdc(P, x, y) {
    var px = P && P.pixel; if (!px) return [x, y];
    var d = +px.distort || 0, wd = +px.wide || 0;
    if (!px.on && Math.abs(d) <= 0.001 && wd <= 0.001) return [x, y];
    var r2 = x * x + y * y, k = (1 + d * r2 * 0.45) * (d > 0 ? 1 / (1 + d * 0.9) : 1), u = x * k, v = y * k;
    u = u * (1 - wd * (1 - x * x));
    if (u < -1 || u > 1 || v < -1 || v > 1) return null;
    var o = P.pxOut;
    if (o && o.width > 0 && o.height > 0) {      // 셰이더: cell = floor(w * size), p = (cell + 0.5) / size (w = 0~1 의 화면 비율)
      u = ((Math.floor((u * 0.5 + 0.5) * o.width) + 0.5) / o.width) * 2 - 1;
      v = ((Math.floor((v * 0.5 + 0.5) * o.height) + 0.5) / o.height) * 2 - 1;
    }
    return [u, v];
  }
  /* 세운 원기둥과 광선 (축 y, 바닥 by, 높이 h, 반지름 r). 원점에서 앞쪽으로 처음 닿는 거리, 없으면 null */
  function cyl(o, d, cx, by, cz, r, h) {
    var best = null, ox = o.x - cx, oz = o.z - cz, a = d.x * d.x + d.z * d.z, b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r, i, t, y, X, Z;
    if (a > 1e-12) { var q = b * b - 4 * a * c; if (q >= 0) { q = Math.sqrt(q); var ts = [(-b - q) / (2 * a), (-b + q) / (2 * a)];
      for (i = 0; i < 2; i++) { t = ts[i]; y = o.y + t * d.y; if (t > 0 && y >= by && y <= by + h && (best === null || t < best)) best = t; } } }
    if (Math.abs(d.y) > 1e-12) { var ps = [by, by + h];
      for (i = 0; i < 2; i++) { t = (ps[i] - o.y) / d.y; X = o.x + t * d.x - cx; Z = o.z + t * d.z - cz; if (t > 0 && X * X + Z * Z <= r * r && (best === null || t < best)) best = t; } }
    return best;
  }
  /* 움직이는 슬라임 (v5.2 추가 검증): 셰이더가 몸 모양을 만드는 인스턴스라 광선이 몸에 닿지 않는다. 그래서 장면이 이번 그림에 넣은 값을 그대로 읽는다:
     iA = 발밑 자리 · 방향, iS = 눌림 · 쉼 자세의 키, iF = 윗부분이 밀린 거리. 몸을 세운 원기둥으로 본다
     (반지름 = 등급의 가로 칸 × 블록 / 2, 눌려 아래가 퍼지면 그만큼 넓게 + 밀린 거리 · 높이 = 쉼 키 × 눌림). 나무보다 앞에서 닿으면 가린 것이다.
     그림에 들어간 슬라임만 센다(instanceCount). 슬라임이 꺼진 세계(지금 게임은 slimes=0)에서는 아무것도 하지 않는다. */
  function slimeCover(w, ray, far) {
    var D = w.dreamScene.debug, SL = D && D.Slimes, VX = D && D.VOX, TH = w.THREE;
    if (!SL || !SL.buckets || !SL.GRADES || SL.shown === false || !VX || !(VX.u > 0)) return null;
    var u = VX.u, best = null, lr = w.__v3ray || (w.__v3ray = new TH.Ray()), inv = w.__v3inv || (w.__v3inv = new TH.Matrix4()), p = w.__v3pt || (w.__v3pt = new TH.Vector3());
    SL.buckets.forEach(function (b, gi) {
      var G = SL.GRADES[gi], n = b && b.g ? b.g.instanceCount || 0 : 0; if (!G || !n || !b.mesh || !shown(b.mesh) || !b.iA || !b.iS || !b.iF) return;
      inv.copy(b.mesh.matrixWorld).invert(); lr.copy(ray).applyMatrix4(inv);                 // 장면 좌표 → 이 묶음의 좌표 (보통은 같다)
      var len = lr.direction.length(); if (!(len > 0)) return; lr.direction.multiplyScalar(1 / len);
      var A = b.iA.array, S = b.iS.array, F = b.iF.array;
      for (var i = 0; i < n; i++) {
        var sq = S[i * 4] > 0 ? S[i * 4] : 1, hgt = (S[i * 4 + 3] > 0 ? S[i * 4 + 3] : G.H * u) * sq, wide = sq < 1 ? 1 + (1 / Math.sqrt(sq) - 1) * 1.32 : 1;
        var rad = (G.W * u / 2) * wide + Math.max(Math.abs(F[i * 4 + 2]), Math.abs(F[i * 4 + 3]));
        var t = cyl(lr.origin, lr.direction, A[i * 4], A[i * 4 + 1], A[i * 4 + 2], rad, hgt); if (t === null) continue;
        p.copy(lr.direction).multiplyScalar(t).add(lr.origin).applyMatrix4(b.mesh.matrixWorld);
        var dist = p.distanceTo(ray.origin); if (dist < far && (best === null || dist < best)) best = dist;
      }
    });
    return best;
  }
  function pickAt(w, cx, cy) {
    var c = w.__v3pick, ds = w.dreamScene, T = ds && ds.debug && ds.debug.DreamTree, TH = w.THREE;
    if (!c || !T || !T.group || !TH || !shown(T.group)) return { tree: false, why: "no-tree" };
    var cv = w.document.querySelector("canvas"), r = cv ? cv.getBoundingClientRect() : { left: 0, top: 0, width: w.innerWidth, height: w.innerHeight };
    var L = lensNdc(ds.debug.Post, ((cx - r.left) / Math.max(1, r.width)) * 2 - 1, -((cy - r.top) / Math.max(1, r.height)) * 2 + 1);
    if (!L) return { tree: false, why: "edge" };   // 도트 렌즈 밖의 어두운 가장자리
    var nd = new TH.Vector2(L[0], L[1]);
    var rc = w.__v3rc || (w.__v3rc = new TH.Raycaster()); rc.setFromCamera(nd, c.camera); rc.near = c.camera.near || 0; rc.far = c.camera.far || Infinity;
    var parts = [T.wood, T.foliage].filter(function (o) { return o; }), hit = null;
    rc.intersectObjects(parts, true).some(function (h) { var o = h.object; if (o.isMesh && shown(o) && !(o.geometry && o.geometry.isInstancedBufferGeometry)) { hit = h; return true; } return false; });
    if (!hit) return { tree: false, why: "miss" };
    rc.far = hit.distance - 0.01;                // 나무보다 앞에서 가린 것이 있는가 (나무 자신은 빼고)
    var by = null;
    rc.intersectObject(c.scene, true).some(function (h) { if (under(h.object, T.group) || !solid(w, h.object)) return false; by = h; return true; });
    rc.far = c.camera.far || Infinity;
    var sl = slimeCover(w, rc.ray, hit.distance - 0.01);
    if (sl !== null && (!by || sl < by.distance)) return { tree: false, why: "covered", by: "slime", dist: +sl.toFixed(2), treeDist: +hit.distance.toFixed(2) };
    if (by) return { tree: false, why: "covered", by: by.object.name || by.object.type, dist: +by.distance.toFixed(2), treeDist: +hit.distance.toFixed(2) };
    return { tree: true, part: under(hit.object, T.wood) ? "wood" : "leaves", dist: +hit.distance.toFixed(2) };
  }
  var taps = 0;
  function watchTaps(f) {
    try {
      var w = f.contentWindow, d = w.document; grab(w); if (d.__v3tap) return; d.__v3tap = true;
      var down = {}, n = 0, st = null, multi = false;
      d.addEventListener("pointerdown", function (e) {
        if (!down[e.pointerId]) { down[e.pointerId] = 1; n++; }
        if (n === 1 && !multi && (e.pointerType !== "mouse" || e.button === 0)) st = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false };
        else { multi = n > 1; st = null; }       // 두 번째 손가락: 이 몸짓은 누름이 아니다(모두 뗄 때까지)
      }, true);
      d.addEventListener("pointermove", function (e) { if (st && st.id === e.pointerId) { var dx = e.clientX - st.x, dy = e.clientY - st.y; if (dx * dx + dy * dy > 100) st.moved = true; } }, true);
      function end(e, cancel) {
        if (down[e.pointerId]) { delete down[e.pointerId]; n = Math.max(0, n - 1); }
        var s = st; if (n === 0) multi = false;
        if (!s || s.id !== e.pointerId) return;
        st = null; if (cancel || s.moved) return;
        var dx = e.clientX - s.x, dy = e.clientY - s.y; if (dx * dx + dy * dy > 100 || e.timeStamp - s.t > 450) return;
        grab(w); var h = pickAt(w, e.clientX, e.clientY); w.__v3lastPick = h;
        if (h.tree) { taps++; tell("treeTap"); }
      }
      d.addEventListener("pointerup", function (e) { end(e, false); }, true);
      d.addEventListener("pointercancel", function (e) { end(e, true); }, true);
    } catch (e) { /* 장면 창을 읽지 못함: 나무 대화는 성장 목표에서 열 수 있다 */ }
  }
  function onReady(e) {
    if (e.data && e.data.dream === "grown" && box) {                     // 새 나무(새 열매 자리)가 섰다 · 다 자랐다: 열매 수를 다시 맞춘다
      var gf = frameOf(cur), nf = lastFruit; if (nf === null) try { nf = ctx.fruit().onTree; } catch (x) { nf = null; }
      if (gf && e.source === gf.contentWindow && nf !== null && nf !== undefined) fruit(nf); return; }
    if (!e.data || e.data.dream !== "ready" || !box) return;
    var pf = frameOf(pend), cf = frameOf(cur);
    var keep = null;
    if (pf && e.source === pf.contentWindow) { keep = camOf(cur); box.removeChild(cur); cur = pend; pend = null; cur.style.visibility = ""; }
    else if (!cf || e.source !== cf.contentWindow) return;
    ready = true;
    watchTaps(frameOf(cur));
    setTimeout(function () { startView(keep); tell("sceneReady"); }, 0);
  }
  function post(m) { var f = frameOf(cur); if (!f || !ready) return false; try { f.contentWindow.postMessage({ dream: m }, "*"); return true; } catch (e) { return false; } }
  /* 나무에 달린 열매 수를 정확히 그 수만큼 보이게 한다 (world_ui.js 의 장면 준비 때와 같은 계산) */
  var lastFruit = null;
  function fruit(n) {
    var W = window.DT_WORLD_UI, f = frameOf(cur), places = 0, share = 0, exact = null;
    lastFruit = n;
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
  // 확인용: 장면 창 좌표 (x, y) 를 누르면 무엇이 맞는지 (나무를 눌렀는지 · 무엇이 가렸는지). 실제 누름과 같은 판정 함수다
  function pickTest(x, y) { var f = frameOf(cur); try { grab(f.contentWindow); return pickAt(f.contentWindow, x, y); } catch (e) { return { tree: false, why: "no-scene" }; } }
  function tapCount() { return taps; }
  window.DT_WORLD_ONLY = { sync: sync, post: post, fruit: fruit, snapshot: snapshot, fortune: fortune, scene: scene, pickTest: pickTest, tapCount: tapCount,
    ready: function () { return ready; }, swapping: function () { return !!pend; },
    info: function () { var s = scene(); try { return s ? s.info() : null; } catch (e) { return null; } },
    level: function () { return ctx ? ctx.level() : null; } };
})();
