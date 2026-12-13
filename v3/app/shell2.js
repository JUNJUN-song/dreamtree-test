// Dream Tree · the new shell (user 2026-12-10: the daily-quest play and UI guideline; the floating island is the main world;
// the menus' roles set again; the bag opens building; the tree picture of the level card leads to the world; the real time
// and the day's saju reading are shown on the world itself).
// - The world (the block scene) is always the background and is loaded once; it reloads only when its own parameters change.
// - Pulling the bottom of the screen up opens a sheet: the level card (its picture leads back to the world) and nine tiles:
//     quests · bag (building) · status / diary · world map (coming) · photos (coming) / relations (coming) · settings · time
// - On the world itself: the real time and date with today's resonance (top left, opens the time screen) and the level (top right).
// - This file only places things. Every number, record and screen content comes from app/game.js and the screen modules
//   through the host object; nothing is calculated or stored here except display preferences those screens already keep.
// - Motion: the sheet follows the finger 1:1 and settles with a spring that takes over the finger's speed (samples/voxel_e/shell.js).
// - Player text: the KO table below (= data/i18n/ko.json, tests/check_i18n.js). User text is never put in as HTML.
(function () {
  "use strict";
  var KO = /* i18n-ko */ {
    "sh2.brand": "꿈의 나무",
    "sh2.grab": "위로 올려 메뉴",
    "sh2.grab.aria": "메뉴 열기",
    "sh2.toMenu": "메뉴로",
    "sh2.toWorld": "세계로 나가기",
    "sh2.hero.grow": "더 크게 자랄 수 있어요!",
    "sh2.hero.today": "오늘 +{x} EXP · 새벽 4시에 더해져요",
    "sh2.tile.bag": "가방",
    "sh2.tile.photos": "사진",
    "sh2.tile.rel": "관계",
    "sh2.tile.set": "설정",
    "sh2.tile.time": "시간/날씨",
    "sh2.tile.saju": "사주",
    "sh2.saju.fortune": "오늘의 운세",
    "sh2.saju.note": "세기와 방향은 따로 봐요. 세기가 크다고 좋은 날이라는 뜻은 아니에요. 계산식은 아직 검증 중인 후보예요.",
    "sh2.saju.none": "태어난 날의 정보가 있어야 볼 수 있어요.",
    "sh2.saju.chart": "나의 사주",
    "sh2.saju.f.love": "연애운",
    "sh2.saju.f.money": "재물운",
    "sh2.saju.f.work": "직업운",
    "sh2.saju.f.people": "인간관계",
    "sh2.saju.f.create": "창작운",
    "sh2.saju.f.study": "학습운",
    "sh2.saju.f.vital": "활력운",
    "sh2.saju.f.grow": "성장운",
    "sh2.saju.f.total": "종합운",
    "sh2.saju.up": "순풍",
    "sh2.saju.down": "역풍",
    "sh2.saju.calm": "잔잔",
    "sh2.saju.luck": "운에서",
    "sh2.soon": "준비 중이에요",
    "sh2.soon.photos": "퀘스트에 남긴 사진을 날짜순으로 모아 보는 앨범이 들어올 자리예요. 지금은 일기장에서 볼 수 있어요.",
    "sh2.soon.map": "레벨이 오를 때 얻는 지도 조각과 먼 섬들을 보는 지도가 들어올 자리예요.",
    "sh2.soon.rel": "반려동물과 요정, 마을 사람처럼 함께하는 존재들이 들어올 자리예요.",
    "sh2.soon.bag": "열매와 지도 조각 같은 물건 보관함은 준비 중이에요.",
    "sh2.soon.weather": "날씨 예보는 준비 중이에요. 지금의 하늘은 세계에서 바로 볼 수 있어요.",
    "sh2.bag.build": "건설",
    "sh2.bag.buildNote": "섬에 블록을 놓아 나만의 세계를 꾸며요. 건설은 성장 기록과 능력치를 바꾸지 않아요.",
    "sh2.bag.start": "건설 시작하기",
    "sh2.bag.stop": "건설 끝내기",
    "sh2.bag.fruit": "나무에 달린 열매 {n}개 · 먹은 열매 {p} P",
    "sh2.bag.have": "가진 것",
    "sh2.time.cap": "지금",
    "sh2.time.season": "계절",
    "sh2.time.season.spring": "봄",
    "sh2.time.season.summer": "여름",
    "sh2.time.season.autumn": "가을",
    "sh2.time.season.winter": "겨울",
    "sh2.time.next": "하루는 새벽 4시에 바뀌어요 · 다음 확정까지 {h}시간 {m}분",
    "sh2.time.pillars": "지금의 간지",
    "sh2.time.py": "연",
    "sh2.time.pm": "월",
    "sh2.time.pd": "일",
    "sh2.time.ph": "시",
    "sh2.time.pillarNote": "태어난 곳의 시계와 절기 기준이에요.",
    "sh2.time.fortune": "오늘의 운세",
    "sh2.chip.day": "{g}일",
    "sh2.chip.reso": "오늘의 공명 {n}",
    "sh2.chip.aria": "시간과 오늘의 운세 보기",
    "sh2.set.sound": "소리",
    "sh2.set.spin": "화면 자동 회전",
    "sh2.set.spinOn": "자동 회전 켜기",
    "sh2.set.spinOff": "자동 회전 끄기",
    "sh2.set.mood": "세계 분위기",
    "sh2.set.look": "나무 모습",
    "sh2.set.dev": "개발 도구",
    "sh2.set.old": "예전 화면 틀로 열기"
  } /* /i18n-ko */;

  var H = null, ctx = null, root = null;
  function I18() { return window.DT_I18N || null; }
  function fill(s, p) { return p ? s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] === undefined || p[k] === null ? m : String(p[k]); }) : s; }
  function tr(k, p) { var I = I18(); if (I && I.has(k)) return I.t(k, p); if (KO[k] !== undefined) return fill(KO[k], p); return H ? H.tr(k, p) : k; }
  function el(tag, attrs, kids) { return H.el(tag, attrs, kids); }
  function svg(html, cls) { var s = document.createElement("span"); if (cls) s.className = cls; s.innerHTML = html; return s; }   // fixed icon markup only (never player text)

  /* ---------- icons (the sample's own drawings) ---------- */
  var LINE = {
    clip: '<path d="M9 3.5h6v3H9z"/><path d="M7.5 5H5v16h14V5h-2.5M8.5 11h7M8.5 15h4.5"/>', book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3ZM5 17a3 3 0 0 1 3-3h11"/>',
    bag: '<path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"/><rect x="4.5" y="8" width="15" height="12.5" rx="4"/><path d="M4.5 13h15"/>', leaf: '<path d="M12 21V11"/><path d="M12 13C11.500 7.500 8 5.500 3 5.500c0 5 3.500 8 9 7.500Z"/><path d="M12 12c.5-5.500 4-7.500 9-7.500 0 5-3.500 8-9 7.500Z"/>',
    map: '<path d="M3 6.500l6-2 6 2 6-2v13l-6 2-6-2-6 2Z"/><path d="M9 4.500v13M15 6.500v13"/>', pics: '<rect x="3" y="6" width="14" height="13" rx="2"/><path d="M7 3h14v13"/>',
    heart: '<path d="M12 20s-7-4.500-7-9.500a4 4 0 0 1 7-2.500 4 4 0 0 1 7 2.500c0 5-7 9.500-7 9.500Z"/>', gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>',
    clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', tool: '<path d="M14 6l4 4-9.500 9.500H4.500v-4Z"/><path d="M12.500 7.500l4 4"/>' };
  function icon(n) { return svg('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (LINE[n] || "") + "</svg>", "sh2-ic"); }
  var TI = {
    quest: '<rect x="12" y="10" width="40" height="48" rx="8" fill="#8a5a3a"/><rect x="17" y="17" width="30" height="36" rx="4" fill="#fff8ea"/><rect x="24" y="5" width="16" height="10" rx="4" fill="#c79a6a"/><path d="M21 25h9M21 30h5" stroke="#e7a14a" stroke-width="2.6" stroke-linecap="round"/><path d="M23 37l6 6 13-14" fill="none" stroke="#45b04f" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>',
    bag: '<path d="M23 17v-5a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v5" fill="none" stroke="#9a6334" stroke-width="4"/><rect x="12" y="15" width="40" height="43" rx="13" fill="#e6a85a"/><rect x="6" y="31" width="9" height="18" rx="4.5" fill="#cf8f45"/><rect x="49" y="31" width="9" height="18" rx="4.5" fill="#cf8f45"/><path d="M13 31h38" stroke="#9a6334" stroke-width="3"/><rect x="27" y="27" width="10" height="8" rx="2.5" fill="#9a6334"/><rect x="19" y="39" width="26" height="14" rx="6" fill="#f2bf74"/>',
    stat: '<ellipse cx="32" cy="53" rx="15" ry="6" fill="#8b5a36"/><path d="M32 52V31" stroke="#3f9a3a" stroke-width="5" stroke-linecap="round"/><path d="M32 34C30 21 20 15 7 16c1 13 12 19 25 18Z" fill="#5cc048"/><path d="M32 31c2-14 13-19 25-18-1 13-12 19-25 18Z" fill="#74d35a"/>',
    diary: '<rect x="12" y="7" width="40" height="46" rx="6" fill="#8a5434"/><rect x="15" y="47" width="37" height="9" rx="2.5" fill="#fbf3e2"/><rect x="11" y="7" width="8" height="49" rx="3.5" fill="#6d3f24"/><path d="M35 37V27" stroke="#52b548" stroke-width="3.6" stroke-linecap="round"/><path d="M35 29c-1-6-6-8-11-7 0 5 5 8 11 7Z" fill="#6ccc55"/><path d="M35 27c1-6 6-8 11-7 0 5-5 8-11 7Z" fill="#82d860"/>',
    world: '<path d="M5 22l17-6 18 6 18-6v32l-18 6-18-6-17 6Z" fill="#7cc95a"/><path d="M5 40l10-8 7 5 9-9 9 8 8-6 10 6v8l-18 6-18-6-17 6Z" fill="#9ad86b"/><path d="M22 16v32M40 22v32" stroke="#5aa642" stroke-width="2"/><path d="M40 4a9.5 9.5 0 0 0-9.5 9.5c0 7.5 9.5 17 9.5 17s9.5-9.5 9.5-17A9.5 9.5 0 0 0 40 4Z" fill="#5a5560"/><circle cx="40" cy="13.5" r="3.8" fill="#d9d4dc"/>',
    photo: '<g transform="rotate(9 40 27)"><rect x="25" y="11" width="31" height="28" rx="3" fill="#fff"/><rect x="28" y="14" width="25" height="19" fill="#a8d8f5"/></g><g transform="rotate(-8 26 33)"><rect x="7" y="16" width="38" height="33" rx="3" fill="#fff"/><rect x="10" y="19" width="32" height="24" fill="#7fc4f2"/><path d="M10 43l10-11 7 6 6-6 9 11Z" fill="#62b84d"/><circle cx="34" cy="25" r="3.2" fill="#fff"/></g>',
    saju: '<circle cx="32" cy="32" r="21" fill="#7a5ad0"/><path d="M32 15v34M15 32h34" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="7" fill="#ffd35c"/>',
    rel: '<path d="M32 15c-3-6-12-5-12 2 0 5 12 11 12 11s12-6 12-11c0-7-9-8-12-2Z" fill="#ff7ab6"/><circle cx="21" cy="42" r="12" fill="#f8d6b5"/><path d="M8.5 41c0-9 6-14 12.5-14s12.5 4 12.5 12c-4-2-8-5-10-8-2 4-8 8-15 10Z" fill="#7a4a2a"/><circle cx="43" cy="42" r="12" fill="#f8d6b5"/><path d="M30.5 41c0-9 6-14 12.5-14s12.5 5 12.5 13c-6-1-12-5-14-9-2 3-6 7-11 10Z" fill="#8a5632"/><g fill="#3a2a20"><circle cx="17" cy="44" r="1.7"/><circle cx="25" cy="44" r="1.7"/><circle cx="39" cy="44" r="1.7"/><circle cx="47" cy="44" r="1.7"/></g>',
    set: '<g fill="#6b5a4c"><circle cx="32" cy="32" r="16"/><rect x="28" y="7" width="8" height="12" rx="2"/><rect x="28" y="45" width="8" height="12" rx="2"/><rect x="7" y="28" width="12" height="8" rx="2"/><rect x="45" y="28" width="12" height="8" rx="2"/><rect x="28" y="7" width="8" height="12" rx="2" transform="rotate(45 32 32)"/><rect x="28" y="45" width="8" height="12" rx="2" transform="rotate(45 32 32)"/><rect x="7" y="28" width="12" height="8" rx="2" transform="rotate(45 32 32)"/><rect x="45" y="28" width="12" height="8" rx="2" transform="rotate(45 32 32)"/></g><circle cx="32" cy="32" r="7" fill="#efe9e2"/>',
    time: '<path d="M45 8a13 13 0 1 0 11 19A11 11 0 0 1 45 8Z" fill="#ffd34d"/><path d="M17 52h31a9.5 9.5 0 0 0 0-19 12.5 12.5 0 0 0-24-1.5A9.8 9.8 0 0 0 17 52Z" fill="#fff"/><path d="M14 15l2 4.5 4.5 2-4.5 2L14 28l-2-4.5-4.5-2 4.5-2Z" fill="#ffe27a"/><path d="M57 36l1.5 3 3 1.5-3 1.5L57 45l-1.5-3-3-1.5 3-1.5Z" fill="#fff6c0"/>' };
  var SPROUT = '<svg viewBox="0 0 32 32"><path d="M16 29V16" stroke="#3f9a3a" stroke-width="3" stroke-linecap="round"/><path d="M16 18C15 10 10 7 3 7c0 7 5 11 13 11Z" fill="#6ccc55"/><path d="M16 17c1-8 6-11 13-11 0 7-5 11-13 11Z" fill="#82d860"/></svg>';

  /* ---------- the sheet: follows the finger, settles with a spring ---------- */
  var sheet, wrap, veil, grab, worldBox, top, open = false, view = "menu", building = false;
  var Y = 0, V = 0, raf = 0, RM = false, enterCls = "";
  function Hh() { return window.innerHeight; }
  function applyY(y) {
    Y = y; var h = Hh(), p = Math.max(0, Math.min(1.05, 1 - y / h)), shown = y < 0 ? y * 0.3 : y;
    sheet.style.transform = "translate3d(0," + shown.toFixed(1) + "px,0)";
    sheet.style.setProperty("--p", Math.min(1, p).toFixed(3));
    veil.style.opacity = String(Math.min(1, p));
    worldBox.style.transform = "scale(" + (1 + 0.05 * Math.min(1, p)).toFixed(4) + ")";
    top.style.opacity = String(Math.max(0, 1 - p * 1.6));
  }
  function settle(t) {
    var was = open; open = t === 0;
    sheet.classList.toggle("on", open); veil.classList.toggle("on", open); grab.style.visibility = open || building ? "hidden" : "";
    sheet.setAttribute("aria-hidden", open ? "false" : "true"); top.style.pointerEvents = open ? "none" : "";
    if (!open) { if (view !== "menu") { view = "menu"; draw(); } if (was) backToWorld(); }
  }
  function springTo(t, v0) {
    cancelAnimationFrame(raf); V = v0 || 0;
    if (t === 0) { sheet.classList.add("on"); veil.classList.add("on"); grab.style.visibility = "hidden"; }
    if (RM) { applyY(t); settle(t); return; }
    var last = performance.now(), k = 300, c = 2 * Math.sqrt(k) * 0.82;
    (function step(now) {
      var dt = (now - last) / 1000; if (!(dt > 0.001)) dt = 0.008; if (dt > 0.025) dt = 0.025; last = Math.max(last, now);
      for (var i = 0; i < 2; i++) { var a = -k * (Y - t) - c * V; V += a * dt / 2; Y += V * dt / 2; }
      if (!isFinite(Y) || (Math.abs(Y - t) < 0.6 && Math.abs(V) < 30)) { V = 0; applyY(t); settle(t); return; }
      applyY(Y); raf = requestAnimationFrame(step);
    })(last);
  }
  function setOpen(v, vel) { if (v && view === "menu") snapHero(); springTo(v ? 0 : Hh(), vel); }
  function tracker() { var pts = []; return { add: function (y) { var t = performance.now(); pts.push([y, t]); if (pts.length > 5) pts.shift(); },
    v: function () { var now = performance.now(), q = pts.filter(function (p) { return now - p[1] < 120; }); if (q.length < 2) return 0; var a = q[0], b = q[q.length - 1], dt = (b[1] - a[1]) / 1000; return dt > 0.008 ? (b[0] - a[0]) / dt : 0; }, reset: function () { pts = []; } }; }
  function bind() {
    var y0 = null, moved = 0, tk = tracker();
    grab.addEventListener("pointerdown", function (e) { cancelAnimationFrame(raf); y0 = e.clientY; moved = 0; tk.reset(); tk.add(e.clientY); try { grab.setPointerCapture(e.pointerId); } catch (x) { /* optional */ } if (view !== "menu") { view = "menu"; draw(); } snapHero(); });
    grab.addEventListener("pointermove", function (e) { if (y0 === null) return; moved = e.clientY - y0; tk.add(e.clientY); if (moved < -3) { veil.classList.add("on"); applyY(Hh() + moved); } });
    function end() {
      if (y0 === null) return; var m = moved, v = tk.v(); y0 = null;
      var openIt = Math.abs(m) < 6 || v < -350 || (v < 350 && Y < Hh() * 0.62);
      springTo(openIt ? 0 : Hh(), Math.abs(m) < 6 ? -900 : v);
    }
    grab.addEventListener("pointerup", end); grab.addEventListener("pointercancel", function () { y0 = null; springTo(Hh(), 0); });
    grab.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); view = "menu"; draw(); setOpen(true, -900); } });
    /* pull the sheet down to close (at its top, not on a control or a sideways picker) */
    var s0 = null, sd = 0, dragging = false, tk2 = tracker();
    sheet.addEventListener("pointerdown", function (e) {
      if (sheet.scrollTop > 2 || e.target.closest("button,input,textarea,label,a,select,iframe,.q-wheel,[data-nodrag]")) { s0 = null; return; }
      s0 = e.clientY; sd = 0; dragging = false; tk2.reset(); tk2.add(e.clientY);
    });
    sheet.addEventListener("pointermove", function (e) {
      if (s0 === null) return; sd = e.clientY - s0; tk2.add(e.clientY);
      if (!dragging && sd > 8) { dragging = true; cancelAnimationFrame(raf); try { sheet.setPointerCapture(e.pointerId); } catch (x) { /* optional */ } }
      if (dragging) applyY(sd > 0 ? sd : sd * 0.5);
    });
    sheet.addEventListener("pointerup", function (e) {
      if (s0 === null) return; var was = dragging, v = tk2.v(); s0 = null; dragging = false;
      if (was) { springTo(v > 450 || (v > -300 && Y > Hh() * 0.22) ? Hh() : 0, v); return; }
      if ((e.target === sheet || e.target === wrap) && view === "menu") setOpen(false);
    });
    sheet.addEventListener("pointercancel", function () { if (dragging) springTo(0, 0); s0 = null; dragging = false; });
    window.addEventListener("keydown", function (e) { if (e.key === "Escape" && open) { if (view === "menu") setOpen(false); else go("menu"); } });
    window.addEventListener("resize", function () { if (!open) applyY(Hh()); });
  }
  var DEPTH = { menu: 0 };
  function go(v) {
    if (v === "world") { setOpen(false); return; }
    if (v === "dev" && !H.devOpen()) v = "set";
    var d0 = DEPTH[view] === 0 ? 0 : 1, d1 = DEPTH[v] === 0 ? 0 : 1;
    enterCls = d1 < d0 ? "sh2-enter-b" : "sh2-enter-f";
    view = v; draw();
    if (sheet.scrollTop > 0) sheet.scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" });
    if (v === "menu") snapHero();
    if (!open) setOpen(true, -900);
  }

  /* ---------- the world: one lasting scene ---------- */
  var worldKey = null;
  function frame() { return worldBox ? worldBox.querySelector("iframe") : null; }
  function worldSync() {
    var W = window.DT_WORLD_UI; if (!W || !W.scene) return;
    var key = ""; try { key = W.sceneKey(ctx); } catch (e) { H.log("error", "세계 장면 값 읽기 실패: " + (e.code || e.message)); return; }
    if (key === worldKey && frame()) return;
    worldKey = key; building = false; worldBox.textContent = "";
    try { worldBox.appendChild(W.scene(ctx)); } catch (e) { H.log("error", "세계 장면 표시 실패: " + (e.code || e.message)); }
    drawTop();
  }
  /* the first look at the world: close to the island (the angle of the sample), set once each time the scene becomes ready */
  var START = { tall: [0.78, 4.6], wide: [0.62, 3.2] }, readyOn = false;
  function startView() {
    try {
      var w = frame().contentWindow, S = w.dreamScene, c = S.debug.cam(), spin = !!S.get().spin, v = w.innerWidth / Math.max(1, w.innerHeight) < 0.8 ? START.tall : START.wide;
      S.lookAt(c.theta, c.phi, v[0], v[1]); S.set({ spin: spin });      // lookAt stops the turning: put the player's choice back
    } catch (e) { H.log("error", "처음 시점 맞추기 실패: " + (e.code || e.message)); }
  }
  function onReady(e) { var fr = frame(); if (!fr || e.source !== fr.contentWindow || !e.data || e.data.dream !== "ready") return; setTimeout(startView, 0); }
  function backToWorld() { var W = window.DT_WORLD_UI, fr = frame(); try { if (W && W.sceneGift && fr) W.sceneGift(ctx, fr); } catch (e) { /* display only */ } }
  /* the picture of the level card: the scene as it is now (one frame drawn and copied at once; without it a plain sky) */
  var heroImg = null;
  function snapHero() {
    try {
      var fr = frame(), w = fr && fr.contentWindow, ds = w && w.dreamScene, cv = w && w.document.querySelector("canvas");
      if (ds && cv && cv.width > 8) {
        if (ds.debug && ds.debug.step) ds.debug.step(0);
        var out = document.createElement("canvas"), ar = 900 / 430, sw = cv.width, sh = Math.min(cv.height, sw / ar), sy = Math.max(0, (cv.height - sh) * 0.42);
        out.width = 900; out.height = 430; out.getContext("2d").drawImage(cv, 0, sy, sw, sh, 0, 0, 900, 430);
        heroImg = out.toDataURL("image/jpeg", 0.82);
      }
    } catch (e) { heroImg = null; }
    var hero = wrap ? wrap.querySelector(".sh2-hero") : null; if (hero && heroImg) hero.style.backgroundImage = "url(" + heroImg + ")";
  }
  /* building (가방 → 건설): the scene's own build mode with its tools; closing it hides them again. No growth data is touched. */
  var buildT = 0;
  function setBuild(on) {
    var fr = frame(); building = !!on; clearInterval(buildT);
    try {
      var w = fr.contentWindow, d = w.document, root2 = d.documentElement;
      if (!d.getElementById("dt-play-style")) {            // the player's build mode: the scene's own switch and its test level buttons stay hidden
        var st = d.createElement("style"); st.id = "dt-play-style";
        st.textContent = "html.dt-play .bld-fab,html.dt-play .bld-lv,html.dt-play .bld-lvchip{display:none!important}";
        d.head.appendChild(st);
      }
      root2.classList.toggle("dt-play", !!on);
      if (on) root2.classList.remove("nobuild"); else { var keep = false; try { keep = !!localStorage.getItem("dreamtree.v1.showbuild"); } catch (e) { keep = false; } if (!keep) root2.classList.add("nobuild"); }
      w.postMessage({ dream: { buildUI: !!on, build: !!on } }, "*");
      // the scene's own panel has a finish button: follow it
      if (on) buildT = setInterval(function () {
        var still = false; try { still = !!frame().contentWindow.dreamScene.get().build; } catch (e) { still = false; }
        if (!still && building) setBuild(false);
      }, 800);
    } catch (e) { building = false; H.log("error", "건설 모드 전환 실패: " + (e.code || e.message)); }
    H.log("world", "건설 모드 " + (building ? "켬" : "끔"));
    drawTop(); grab.style.visibility = open || building ? "hidden" : "";
  }

  /* ---------- on the world: time and today's resonance (left), level (right) ---------- */
  function intl() { var I = I18(); try { return I && I.intl ? I.intl() : undefined; } catch (e) { return undefined; } }
  function fmtDate(ms, o) { try { return new Intl.DateTimeFormat(intl(), o).format(new Date(ms)); } catch (e) { return new Date(ms).toLocaleString(); } }
  function clockText(ms) { return fmtDate(ms, { hour: "2-digit", minute: "2-digit", hour12: false }); }
  function dateText(ms) { return fmtDate(ms, { month: "long", day: "numeric", weekday: "short" }); }
  function pillarsNow() {                                   // [대운, 세운, 월운, 일운, 시운] of the real instant (the Core's own calendar); null without a full birth
    try { var src = ctx.resonanceSource ? ctx.resonanceSource() : null; if (!src) return null; var p = src.luckAtReal(ctx.clock()).pillars; return p && p.length >= 5 ? p : null; } catch (e) { return null; }
  }
  function readKo(p) { var lang = I18() ? I18().lang() : "ko", S = window.DT_SAJU_UI; try { return lang === "ko" && S && S.readKo ? S.readKo(p) : ""; } catch (e) { return ""; } }   // the Korean reading, shown in Korean only
  function resoNow() { try { var R = window.DT_RESONANCE; return R && R.today ? R.today(ctx) : null; } catch (e) { return null; } }
  function drawTop() {
    if (!top) return; top.textContent = "";
    var now = ctx.clock(), r = resoNow(), p = pillarsNow(), hud = H.hud();
    var line2 = []; if (p) line2.push(tr("sh2.chip.day", { g: p[3] + (readKo(p[3]) ? " " + readKo(p[3]) : "") })); if (r) line2.push(tr("sh2.chip.reso", { n: r.reading.shown }));
    var chip = el("button", { type: "button", class: "sh2-chip", "aria-label": tr("sh2.chip.aria"), onclick: function () { go("time"); } }, [
      el("b", { class: "sh2-clock", text: clockText(now) }), building ? null : el("span", { class: "sh2-date", text: dateText(now) }), line2.length && !building ? el("small", { text: line2.join(" · ") }) : null]);
    top.appendChild(chip);
    if (building) { top.appendChild(el("button", { type: "button", class: "sh2-pill sh2-stop", text: tr("sh2.bag.stop"), onclick: function () { setBuild(false); } })); return; }

    top.appendChild(el("button", { type: "button", class: "sh2-pill sh2-lv", "aria-label": tr("shell.tab.status"), onclick: function () { go("status"); } }, [svg(SPROUT, "sh2-sp"), el("b", { text: "Lv " + hud.lv })]));
  }

  /* ---------- views ---------- */
  function draw() {
    if (!wrap) return;
    var cls = enterCls; enterCls = "";
    wrap.textContent = "";
    var v; try { v = view === "menu" ? vMenu() : vPage(view); } catch (e) { H.log("error", "화면 표시 실패 " + view + ": " + (e.code || e.message)); v = el("div", { class: "sh2-card" }, [el("p", { text: String(e.code || e.message) })]); }
    if (cls && !RM) v.classList.add(cls);
    wrap.appendChild(el("div", { class: "sh2-pull", "aria-hidden": "true" })); wrap.appendChild(v);
  }
  function vMenu() {
    var hud = H.hud(), left = 0, un = 0; try { left = H.openCount(); } catch (e) { left = 0; } try { un = H.diaryUnseen(); } catch (e) { un = 0; }
    var hero = el("button", { type: "button", class: "sh2-hero", "aria-label": tr("sh2.toWorld"), style: heroImg ? "background-image:url(" + heroImg + ")" : "", onclick: function () { setOpen(false); } }, [
      el("span", { class: "sh2-hero-in" }, [
        el("span", { class: "sh2-nm" }, [svg(SPROUT, "sh2-sp"), el("span", { text: tr("sh2.brand") })]),
        el("span", { class: "sh2-lvbig" }, [el("small", { text: "Lv." }), String(hud.lv)]),
        el("span", { class: "sh2-xb" }, [el("i", { style: "width:" + hud.pct.toFixed(1) + "%" })]),
        el("span", { class: "sh2-xt", text: "EXP " + hud.cur + " / " + hud.hi }),
        el("span", { class: "sh2-hp", text: hud.today ? tr("sh2.hero.today", { x: hud.today }) : tr("sh2.hero.grow") })]),
      el("span", { class: "sh2-go", "aria-hidden": "true", text: "›" })]);
    var tiles = [["quest", "quests", tr("shell.tab.quests"), left], ["bag", "bag", tr("sh2.tile.bag"), 0], ["stat", "status", tr("shell.tab.status"), 0],
      ["diary", "diary", tr("shell.tab.diary"), un], ["world", "map", tr("shell.tab.world"), 0], ["photo", "photos", tr("sh2.tile.photos"), 0],
      ["rel", "rel", tr("sh2.tile.rel"), 0], ["set", "set", tr("sh2.tile.set"), 0], ["time", "time", tr("sh2.tile.time"), 0], ["saju", "saju", tr("sh2.tile.saju"), 0]];
    /* the confirmed menu (user 2026-12-11, docs/ref_ui_20261211/1_menu.png): nine tiles on the first page, no "준비 중" tag on a tile, two page dots;
       the tenth tile (사주) is on the second page (sideways swipe) */
    var mk = function (t, i) {
      var soon = t[1] === "map" || t[1] === "photos" || t[1] === "rel";
      var b = el("button", { type: "button", class: "sh2-tile sh2-t-" + t[0], style: "--k:" + (40 + Math.floor(i / 3) * 46 + (i % 3) * 10),
        "aria-label": t[1] === "quests" && t[3] > 0 ? tr("shell.openQuests", { tab: t[2], n: t[3] }) : t[1] === "diary" && t[3] > 0 ? tr("shell.newDiary", { tab: t[2], n: t[3] }) : t[2],
        onclick: function () { if (window.DT_FX) { try { window.DT_FX.play("open"); } catch (e) { /* sound is optional */ } } go(t[1]); } }, [svg('<svg viewBox="0 0 64 64">' + TI[t[0]] + "</svg>", "sh2-ti"), el("b", { text: t[2] })]);
      if (t[3] > 0) b.appendChild(el("span", { class: "sh2-badge", "aria-hidden": "true", text: "!" }));
      return b;
    };
    var p1 = el("div", { class: "sh2-tiles" }, tiles.slice(0, 9).map(mk)), p2 = el("div", { class: "sh2-tiles" }, tiles.slice(9).map(function (t, i) { return mk(t, i); }));
    var pages = el("div", { class: "sh2-pages" }, [p1, p2]), dots = el("div", { class: "sh2-dots", "aria-hidden": "true" }, [el("i", { class: "on" }), el("i", {})]);
    pages.addEventListener("scroll", function () { var k = pages.scrollLeft > pages.clientWidth / 2 ? 1 : 0; dots.children[0].className = k ? "" : "on"; dots.children[1].className = k ? "on" : ""; }, { passive: true });
    return el("div", { class: "sh2-menu" }, [hero, pages, dots]);
  }
  function head(ic, title, right) {
    return el("div", { class: "sh2-head" }, [icon(ic), el("b", { text: title }), el("span", { class: "sh2-r", text: right || "" }),
      el("button", { type: "button", class: "sh2-x", "aria-label": tr("sh2.toMenu"), text: "✕", onclick: function () { go("menu"); } })]);
  }
  function card(kids) { return el("div", { class: "sh2-card" }, kids); }
  // 사주 (user 2026-12-11): today's fortune by field (the Core's values through src/interpret/resonance_fields.js, table resonance-field-table/1) and the
  // origin chart. Display only: strength (0..100 = 100 x R) and direction (the Core's drives) are shown apart; a field with no body shows the luck's sign
  // only; nothing readable shows "—" (no 0, no 50, no filler). 종합 = the day score's own quantity, 성장 = favourable drive, 활력 = vital/c1.
  function vSaju() {
    var out = [], F = window.DT_RESONANCE_FIELDS, src = null, res = null;
    try { src = ctx.fieldsSource ? ctx.fieldsSource() : null; if (src && F) { var ms = +new Date(ctx.clock()); res = F.fieldsAt(src.split(ms), src.reading(ms), src.sex).fields; } } catch (e) { res = null; if (ctx.log) ctx.log("error", "운세 분야 읽기 실패: " + (e.code || e.message)); }
    out.push(el("p", { class: "sh2-sec sh2-out", text: tr("sh2.saju.fortune") }));
    if (!res) out.push(card([el("p", { class: "sh2-note", text: tr("sh2.saju.none") })]));
    else {
      // the user's card design (samples/fortune_card -> app/fortune.html) with the Core's values. dn = the local calendar day number; another day is read
      // at the same clock time on that day; a day before the world's birth has no value.
      var now0 = +new Date(ctx.clock()), d0 = new Date(now0), today = Math.floor(Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate()) / 864e5), rs = null, g0 = 0.5;
      try { rs = ctx.resonanceSource ? ctx.resonanceSource() : null; } catch (e) { rs = null; }
      try { var wf = document.querySelector("iframe.w-frame"), ds = wf && wf.contentWindow && wf.contentWindow.dreamScene; if (ds && ds.get) g0 = +ds.get().growth || 0.5; } catch (e) { g0 = 0.5; }
      var dirKey = function (d) { return d > F.CALM ? "up" : d < -F.CALM ? "down" : "calm"; }, memo = {};
      window.DT_FORTUNE = { today: today, growth: g0, at: function (dn) {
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
      out.push(el("iframe", { class: "sh2-fortune", title: tr("sh2.saju.fortune"), src: "fortune.html?v=1211r", scrolling: "no" }));
    }
    var S = window.DT_SAJU_UI; out.push(el("p", { class: "sh2-sec sh2-out", text: tr("sh2.saju.chart") }));
    try { if (S && S.view) out.push(S.view(ctx)); } catch (e) { /* the chart is optional here */ }
    return out;
  }
  function soonCard(key) { return card([el("p", { class: "sh2-soon-big", text: tr("sh2.soon") }), el("p", { class: "sh2-note", text: tr(key) })]); }
  function vPage(name) {
    var box = el("div", { class: "sh2-page sh2-v-" + name }), body = el("div", { class: "sh2-body" }), hud = H.hud(), first = true;
    var add = function (n) { if (!n) return; if (first) { first = false; box.appendChild(n); box.appendChild(body); } else body.appendChild(n); };   // the head, then everything on one sheet of paper
    if (name === "quests") { add(head("clip", tr("shell.tab.quests"), "Lv " + hud.lv)); H.nodes("quests").forEach(add); }
    else if (name === "status") { add(head("leaf", tr("shell.tab.status"), "")); H.nodes("status").forEach(add); var W = window.DT_WORLD_UI; try { if (W && W.manifestWindow) add(W.manifestWindow(ctx)); } catch (e) { /* an extra window */ } }
    else if (name === "diary") { add(head("book", tr("shell.tab.diary"), "")); H.nodes("diary").forEach(add); }
    else if (name === "bag") { add(head("bag", tr("sh2.tile.bag"), "")); add(vBag()); }
    else if (name === "time") { add(head("clock", tr("sh2.tile.time"), "")); vTime().forEach(add); }
    else if (name === "saju") { add(head("leaf", tr("sh2.tile.saju"), "")); vSaju().forEach(add); }
    else if (name === "set") { add(head("gear", tr("sh2.tile.set"), "")); vSet().forEach(add); }
    else if (name === "dev") { add(head("tool", tr("sh2.set.dev"), "")); H.nodes("dev").forEach(add); add(card([el("a", { class: "sys-btn", href: "?oldui=1", text: tr("sh2.set.old") })])); }
    else if (name === "photos") { add(head("pics", tr("sh2.tile.photos"), "")); add(soonCard("sh2.soon.photos")); add(el("button", { type: "button", class: "sys-btn sh2-wide", text: tr("shell.tab.diary"), onclick: function () { go("diary"); } })); }
    else if (name === "rel") { add(head("heart", tr("sh2.tile.rel"), "")); add(soonCard("sh2.soon.rel")); }
    else { add(head("map", tr("shell.tab.world"), "")); add(soonCard("sh2.soon.map")); add(el("button", { type: "button", class: "sys-primary sh2-wide", text: tr("sh2.toWorld"), onclick: function () { setOpen(false); } })); }
    return box;
  }
  function vBag() {
    var f = null; try { f = H.fruit(); } catch (e) { f = null; }
    return card([
      el("p", { class: "sh2-sec", text: tr("sh2.bag.build") }),
      el("p", { class: "sh2-note", text: tr("sh2.bag.buildNote") }),
      el("button", { type: "button", class: "sys-primary sh2-wide", text: building ? tr("sh2.bag.stop") : tr("sh2.bag.start"), onclick: function () { if (building) { setBuild(false); draw(); } else { setBuild(true); setOpen(false); } } }),
      el("hr", { class: "sys-hr" }),
      el("p", { class: "sh2-sec", text: tr("sh2.bag.have") }),
      f ? el("p", { text: tr("sh2.bag.fruit", { n: f.onTree, p: f.P }) }) : null,
      el("p", { class: "sh2-note", text: tr("sh2.soon.bag") })]);
  }
  var tick2 = 0;
  function vTime() {
    var now = ctx.clock(), p = pillarsNow(), out = [];
    var big = el("b", { class: "sh2-bigclock", text: fmtDate(now, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) });
    clearInterval(tick2); tick2 = setInterval(function () { if (!big.isConnected) { clearInterval(tick2); return; } big.textContent = fmtDate(ctx.clock(), { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }); }, 1000);
    var d = new Date(now), nx = new Date(now); nx.setHours(4, 0, 0, 0); if (nx.getTime() <= now) nx.setDate(nx.getDate() + 1);
    var mins = Math.floor((nx.getTime() - now) / 60000), m = d.getMonth(), season = m >= 2 && m <= 4 ? "spring" : m >= 5 && m <= 7 ? "summer" : m >= 8 && m <= 10 ? "autumn" : "winter";
    out.push(card([el("p", { class: "sh2-sec", text: tr("sh2.time.cap") }), big,
      el("p", { class: "sh2-bigdate", text: fmtDate(now, { year: "numeric", month: "long", day: "numeric", weekday: "long" }) }),
      el("p", { class: "sh2-note", text: tr("sh2.time.season") + " · " + tr("sh2.time.season." + season) }),
      el("p", { class: "sh2-note", text: tr("sh2.time.next", { h: Math.floor(mins / 60), m: mins % 60 }) })]));
    if (p) out.push(card([el("p", { class: "sh2-sec", text: tr("sh2.time.pillars") }),
      el("div", { class: "sh2-pillars" }, [[1, "py"], [2, "pm"], [3, "pd"], [4, "ph"]].map(function (x) { return el("div", { class: "sh2-pillar" }, [el("small", { text: tr("sh2.time." + x[1]) }), el("b", { text: p[x[0]] }), el("span", { text: readKo(p[x[0]]) })]); })),
      el("p", { class: "sh2-note", text: tr("sh2.time.pillarNote") })]));
    out.push(el("p", { class: "sh2-sec sh2-out", text: tr("sh2.time.fortune") }));
    H.nodes("reso").forEach(function (n) { out.push(n); });
    out.push(card([el("p", { class: "sh2-note", text: tr("sh2.soon.weather") })]));
    return out;
  }
  function vSet() {
    var out = [], I = I18(), W = window.DT_WORLD_UI, kids = [];
    if (I && I.LANGS) {
      var sel = el("select", { class: "sh2-select", "aria-label": tr("shell.lang") }, I.LANGS.map(function (l) { var o = el("option", { value: l.code, lang: l.code, text: l.name }); if (l.code === I.lang()) o.selected = true; return o; }));
      sel.addEventListener("change", function () { I.setLang(sel.value); });
      kids.push(el("label", { class: "sh2-row" }, [el("span", { text: tr("shell.lang") }), sel]));
    }
    if (window.DT_FX && window.DT_FX.soundButton) { var sb = null; try { sb = window.DT_FX.soundButton(); } catch (e) { sb = null; } if (sb) kids.push(el("div", { class: "sh2-row" }, [el("span", { text: tr("sh2.set.sound") }), sb])); }
    var spinOff = false; try { spinOff = localStorage.getItem("dreamtree.v1.spin") === "0"; } catch (e) { spinOff = false; }
    var spinBtn = el("button", { type: "button", class: "sys-btn", text: spinOff ? tr("sh2.set.spinOn") : tr("sh2.set.spinOff") });
    spinBtn.addEventListener("click", function () {
      spinOff = !spinOff; try { localStorage.setItem("dreamtree.v1.spin", spinOff ? "0" : "1"); } catch (e) { /* no storage */ }
      try { var fr = frame(); if (fr && fr.contentWindow.dreamScene) fr.contentWindow.dreamScene.set({ spin: !spinOff }); } catch (e) { /* frame gone */ }
      spinBtn.textContent = spinOff ? tr("sh2.set.spinOn") : tr("sh2.set.spinOff");
    });
    kids.push(el("div", { class: "sh2-row" }, [el("span", { text: tr("sh2.set.spin") }), spinBtn]));
    out.push(card(kids));
    try { if (W && W.moodButtons) out.push(card([el("p", { class: "sh2-sec", text: tr("sh2.set.mood") }), W.moodButtons(ctx)])); } catch (e) { /* an extra */ }
    var lv = H.hud().lv, cmpOn = false;
    if (lv > 1 && window.DT_WORLD_LINK && window.DT_WORLD_LINK.preview) {
      var cb = el("button", { type: "button", class: "sys-btn sh2-wide", text: tr("shell.compare.first") });
      cb.addEventListener("click", function () {
        var fr = frame(), kk = 1; try { var ci = ctx.core(); if (ci && !ci.error) kk = ci.k; } catch (e) { kk = 1; }
        if (!fr) return; cmpOn = !cmpOn;
        try { window.DT_WORLD_LINK.preview(fr, cmpOn ? 1 : lv, kk); if (!cmpOn) fr.contentWindow.__dtPreview = 0; } catch (e) { /* frame gone */ }
        cb.textContent = cmpOn ? tr("shell.compare.now") : tr("shell.compare.first"); if (cmpOn) setOpen(false);
      });
      out.push(card([el("p", { class: "sh2-sec", text: tr("sh2.set.look") }), cb, el("p", { class: "sh2-note", text: tr("shell.compare.note", { lv: lv }) })]));
    }
    var foot = el("p", { class: "sh2-foot", text: H.foot() }), taps = 0;
    foot.addEventListener("click", function () { if (++taps >= 5) { taps = 0; H.devToggle(); draw(); } });
    out.push(foot);
    if (H.devOpen()) out.push(el("button", { type: "button", class: "sys-btn sh2-wide", text: tr("sh2.set.dev"), onclick: function () { go("dev"); } }));
    return out;
  }

  /* ---------- mount / refresh ---------- */
  var clockT = 0;
  function mount(rootEl, host) {
    H = host; ctx = host.ctx; root = rootEl; worldKey = null; heroImg = null; open = false; view = "menu"; building = false;
    try { RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { RM = false; }
    worldBox = el("div", { class: "sh2-world" });
    top = el("div", { class: "sh2-top" });
    grab = el("div", { class: "sh2-grab", role: "button", tabindex: "0", "aria-label": tr("sh2.grab.aria") });
    grab.appendChild(svg('<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14l6-6 6 6"/></svg>', "sh2-up"));
    grab.appendChild(el("div", { class: "sh2-bar" })); grab.appendChild(el("small", { class: "sh2-grabtx", text: tr("sh2.grab") }));
    veil = el("div", { class: "sh2-veil" });
    wrap = el("div", { class: "sh2-wrap" });
    sheet = el("div", { class: "sh2-sheet", "aria-hidden": "true" }, [wrap]);
    if (!readyOn) { readyOn = true; window.addEventListener("message", onReady); }
    [worldBox, top, grab, veil, sheet].forEach(function (n) { root.appendChild(n); });
    bind(); applyY(Hh());
    clearInterval(clockT); clockT = setInterval(function () { if (!top.isConnected) { clearInterval(clockT); return; } if (!open) drawTop(); }, 15000);
  }
  function alive() { return !!(sheet && sheet.isConnected && worldBox && worldBox.isConnected); }
  function refresh() {
    if (!alive()) return;
    var g = grab.querySelector(".sh2-grabtx"); if (g) g.textContent = tr("sh2.grab");
    worldSync(); drawTop(); draw();
  }
  window.DT_SHELL2 = { mount: mount, refresh: refresh, alive: alive, go: go, KO: KO,
    state: function () { return { open: open, Y: Y, view: view, building: building }; }, close: function () { setOpen(false); }, open: function (v) { go(v || "menu"); } };
})();
