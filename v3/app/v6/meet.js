/* 꿈의 나무 v6 — 첫 만남 시연: 01 돋아남과 첫 만남 → 02 이름 → 03 하와 이름 → 04 작은 친구 → 07 꽃 → 08 한 해 → 09 다시 오늘 (2026-12-23, 하와 = 시안 c "구름머리 아이", 사용자 선택)
   세계는 지금의 장면 파일(app/scene/dream_block_dt.html)을 그대로 iframe 으로 연다. 그 파일도 저장값도 고치지 않는다(이 화면은 아무것도 저장하지 않는다).
   시점: 나 = 새싹. 카메라는 새싹 바로 뒤에 있어 내 잎이 화면 앞에 있고, 하와는 그 너머에서 나를 본다. 돋아날 때와 사계절에는 하와가 화면에 없다(사용자 2026-12-23).
   누르기는 꼭 필요한 곳(첫 인사, 다시 오늘)만. 말하는 동안 화면을 누르면 다음 말로 빨리 넘어간다. 05 부르고 놀기는 끝난 뒤의 자유 놀이로, 06 질문은 첫 만남 밖으로 뺐다.
   규칙: 부르면 새싹을 직접 눌러 대답한다. 시간이 지나도 저절로 대답하지 않는다. 웃음은 언제나 잎이 움직인 뒤에 온다.
   08(1년 뒤)은 화면 연출뿐이다: 날짜 · 성장 · 기록을 바꾸지 않고, 지금의 하와는 그 장면을 모른다.
   주소: ?s=2..9 그 장면부터 · ?name=이름 · ?h=a|b|c 다른 시안 */
(function () {
  "use strict";
  var Q = new URLSearchParams(location.search), $ = function (id) { return document.getElementById(id); }, SND = window.DT_V6_SOUND, B = document.body;
  var fr = $("world"), line = $("line"), hint = $("hint"), tipEl = $("tip"), FM = window.DT_V6_FORM, W, T, D, cam, scene, gy = 0, H = null, sp, PR, id = Q.get("h") || "c", clock = 0, tasks = [], hurry = false, lineAt = 0, stage = "title", HNAME = "하와", waiting = null;
  /* 부르는 말: 작은 친구와 하와는 이름만. 나를 부를 때는 사용자 대본(2026-12-23)대로 "여우야!"(받침이 있으면 "아", 한글이 아니면 이름만) */
  function calling(n) { return String(n || "").trim(); }
  function vocal(n) { n = calling(n); var c = n.charCodeAt(n.length - 1); return c >= 0xac00 && c <= 0xd7a3 ? n + ((c - 0xac00) % 28 ? "아" : "야") : n; }
  function who() { var n = calling(NAME), c = n.charCodeAt(n.length - 1); return c >= 0xac00 && c <= 0xd7a3 ? n + ((c - 0xac00) % 28 ? "이" : "가") : "네가"; }      // "여우가 꿈꾸던". 한글이 아니면 "네가"
  var NAME = (Q.get("name") || "나무").slice(0, 16);
  /* 자리: 새싹 = 나무가 설 곳(0, 0). 하와는 새싹 너머에 앉아 카메라 쪽으로 얼굴이 비스듬히 보인다 */
  var TH = 0.95, BETA = TH + Math.PI - 0.16, NEAR = 1.02, STOP = 2.5, FROM = 5.6;
  function at(r, b) { return [Math.sin(b === undefined ? BETA : b) * r, Math.cos(b === undefined ? BETA : b) * r]; }
  var P0 = at(FROM, BETA - 0.3), P1 = at(STOP, BETA - 0.1), P2 = at(NEAR);
  /* 카메라: 자리는 모두 새싹 기준 [방향, 거리, 높이, 볼 곳(가로 · 높이), 가까운 면] */
  var SHOT = {
    title: { th: TH - 0.1, d: 25, h: 6.2, s: 0, y: 2.7, n: 4 },
    wake: { th: TH + 0.12, d: 2.7, h: 0.32, s: 0, y: 0.14, n: 0.6 }, walk: { th: TH, d: 3.3, h: 0.62, s: 0, y: 0.54, n: 0.8 }, near: { th: TH, d: 2.9, h: 0.7, s: 0, y: 0.66, n: 0.8 }, free: { th: TH - 0.04, d: 3.3, h: 0.74, s: 0, y: 0.66, n: 0.8 },
    ask: { th: TH, d: 4.2, h: 0.95, s: 0, y: 0.1, n: 1 }, pets: { th: TH - 0.03, d: 5, h: 0.85, s: -0.36, y: 0.55, n: 1 },
    year: { th: TH, d: 3.9, h: 0.62, s: 0, y: 0.5, n: 1 }
  }, shot = SHOT.title, cs = {}, camT = 1.5;
  function setShot(k, sec) { shot = SHOT[k]; camT = sec || 1.6; W.dreamScene.lookAt(shot.th, 1.4, Math.max(0.062, Math.min(0.3, shot.d / 85))); D.HOME.set(0, gy + 0.5, 0); }
  function jump() { cs = {}; }
  function after(sec, fn) { tasks.push([clock + sec, fn]); }
  function clear() { tasks = []; hurry = false; }
  function say(txt, cls) { if (!txt) { line.classList.remove("in"); return; } hintOff(); hurry = false; lineAt = clock; line.textContent = txt; line.className = cls || ""; void line.offsetWidth; line.classList.add("in"); if (H) H.ctl.talk = Math.min(2.4, 0.25 + 0.125 * txt.replace(/[\s…?!.,]/g, "").length); }
  function pt(p, y) { return new T.Vector3(p[0], gy + (y || 0), p[1]); }

  /* ---------- 하와의 걸음 ---------- */
  var walkTo = null, ysp = null;
  function go(p, speed, done) { walkTo = { p: p, v: speed, done: done }; }
  function moveHawa(dt) {
    var c = H.ctl; c.walk = 0;
    if (walkTo) { var dx = walkTo.p[0] - c.x, dz = walkTo.p[1] - c.z, l = Math.hypot(dx, dz), v = walkTo.v; if (l < 0.03) { var f = walkTo.done; walkTo = null; if (f) f(); } else { var st = Math.min(l, v * dt * Math.min(1, 0.35 + l * 1.6)); c.x += dx / l * st; c.z += dz / l * st; if (l > 0.12) c.yaw = Math.atan2(dx, dz); c.walk = Math.min(1, v / 0.62) * Math.min(1, 0.3 + l * 1.8); } }
    var g = D.Terrain.height(c.x, c.z); if (!ysp) ysp = [g, 0]; c.y = W.DT_HAWA.spring(ysp, g, 11, dt);
  }
  function faceSprout() { H.ctl.yaw = Math.atan2(-H.ctl.x, -H.ctl.z); }

  /* ---------- 진행 ---------- */
  var eyes = null, head = null;            // "sprout" | "tip" | Vector3 | null: 눈이 볼 곳과 고개가 볼 곳(고개는 늘 조금 늦게)
  function gaze(w, delay) { eyes = w; var d = delay === undefined ? 0.2 : delay; if (d <= 0) head = w; else after(d, function () { head = w; }); }
  function spot(w) { return w === "bud" ? sp.center(new T.Vector3()).setY(gy + 0.42) : w === "tip" ? sp.tipPos(new T.Vector3(), 1) : w === "sprout" ? sp.center(new T.Vector3()) : w; }
  /* 01 나는 새싹이다: 아무도 없는 흙 속에서 내가 먼저 돋아난다. 하와는 그다음에 저 멀리서 걸어온다 */
  function begin() {
    if (stage !== "title" || !H) return; SND.start(); stage = "walk"; B.classList.add("play"); clear(); say(""); walkTo = null; B.classList.add("dip"); $("again").hidden = false;
    after(0.75, function () { H.root.visible = false; eyes = head = null; setShot("wake", 1.4); jump(); });
    after(1.6, function () { B.classList.remove("dip"); });
    after(2.5, function () { soilTo = 1; sp.st.soilOn = 0.001; nudgeTo = 1; SND.found(); });
    after(3.7, function () { riseV = 0.42; nudgeTo = 0.4; setShot("walk", 3.2); });
    after(6.6, function () { sp.respond(-P0[0], -P0[1], 0.5, 0); SND.small(0); });                                    // 기지개: 내 잎이 한 번 흔들린다
    after(7.4, function () { var c = H.ctl; c.x = P0[0]; c.z = P0[1]; ysp = null; H.snap(); c.crouch = 0; c.lean = 0; c.smile = 0.12; H.root.visible = true; SND.rustle(0.5); go(P1, 1.15, notice); });
  }
  var soilTo = 0, nudgeTo = 0, riseV = 0;
  function notice() {                        // 나를 보고 걸음을 멈춘다 → 눈 → 고개 → 다가와 내 높이로 앉는다
    walkTo = null; var c = H.ctl; eyes = "sprout"; c.wide = 1; c.mo = 0.45; c.brow = 0.9; SND.found();
    after(0.25, function () { head = "sprout"; }); after(0.4, faceSprout); after(0.9, function () { setShot("near", 2); });
    after(1.3, function () { c.mo = 0; c.brow = 0.45; c.wide = 0.35; go(P2, 0.75, function () { faceSprout(); c.crouch = 1; c.lean = 0.35; c.brow = 0.25; c.wide = 0.1; c.smile = 0.2;
      after(0.9, function () { stage = "hello"; c.roll = 0.1; SND.call(0.8); tell(["어?"], function () { c.roll = -0.07; say("안녕…?"); after(0.7, function () { H.ctl.reachK = 1; gaze("tip", 0.25); await_("sprout", TIP, answer1); }); }); });
    }); });
  }
  var TIP = "잎을 흔들어 대답하기";
  var waitT = 0;
  function react(first) {                    // 잎이 움직인 뒤에만: 눈이 잎끝을 따라간다 → 짧게 숨을 들이쉰다 → 미소가 번진다
    var c = H.ctl; gaze("tip", 0.12); c.wide = 0.8; c.brow = 0.6;
    after(0.62, function () { c.inhale = 1; c.mo = 0.3; SND.breath(); }); after(1.0, function () { c.inhale = 0; c.mo = 0; c.wide = 0; c.smile = 1; c.blush = 1; c.brow = 0.3; c.reachK = first ? 0.35 : 0; SND.warm(); });
    after(1.75, function () { c.laugh = 0.55; c.clasp = first ? 0 : 0; }); after(3.4, function () { c.laugh = 0; });
  }
  /* ---------- 이야기 ---------- */
  function readT(t) { return 1.05 + 0.08 * t.length; }
  function tell(list, done) { var k = 0; (function next() { if (k >= list.length) { if (done) done(); return; } var o = list[k++]; if (typeof o === "string") o = [o]; if (o[2]) o[2](); say(o[0], o[1] || ""); after(readT(o[0]), function () { say(""); after(0.25, next); }); })(); }
  /* 묻고 입력창을 연다 */
  function question(txt, open) { say(txt); after(0.7, function () { look(true); }); after(1.4, function () { stage = "ask"; open(); }); }
  /* 누르기를 기다린다. who = "sprout" | "hawa". 저절로 넘어가지 않는다 */
  function await_(who, tip, fn) { waiting = { who: who, tip: tip, fn: fn }; stage = "wait"; waitT = 0; hurry = false; if (who === "sprout") sp.st.glow = 1; }
  function took() { var w = waiting; waiting = null; sp.st.glow = 0; hintOff(); stage = "scene"; w.fn(); }
  function callMe(tip, fn) { var c = H.ctl; gaze("sprout", 0.15); c.lean = 0.3; c.smile = 0.7; c.brow = 0.5; c.roll = 0.09; say(vocal(NAME) + "!", "call"); SND.call(1); after(0.8, function () { await_("sprout", tip, function () { say(""); fn(); }); }); }
  function calm() { var c = H.ctl; c.joy = false; c.laugh = 0; c.clasp = 0; c.bounce = 0; c.wave = 0; c.mo = 0; c.wide = 0; c.brow = 0.15; c.reachK = 0; c.lean = 0.25; c.roll = 0; c.smile = 0.55; c.blush = 0.4; gaze("sprout", 0.15); }
  function joy(sec, txt) { var c = H.ctl; c.joy = true; c.clasp = 1; c.bounce = 1; c.laugh = 1; c.smile = 1; if (txt) say(txt); after(sec * 0.6, function () { c.bounce = 0; }); after(sec, function () { c.joy = false; c.laugh = 0; c.clasp = 0; if (txt) say(""); }); }
  function look(on) { setShot(on ? "ask" : "near", 1.3); B.classList.toggle("up", !!on); }

  function answer1() { say(""); react(true); after(2.0, function () { var c = H.ctl; c.reachK = 0; c.roll = 0.08; c.brow = 0.6; tell(["만나서 반가워!\n너는 누구야?!"], scene2); }); }

  /* 02 서로를 부르는 말 */
  function scene2() {
    clear(); calm(); FM.preload(); H.ctl.roll = 0.1; H.ctl.brow = 0.5;
    tell([["나 여기서 혼자 지내고 있었는데…", "", function () { H.ctl.smile = 0.35; gaze(pt(at(5, BETA + 0.5), 1.2), 0.3); }], ["매일 꽃들한테 말을 걸었거든.", "", function () { H.ctl.smile = 0.6; gaze(pt(at(1.5, TH + 1.9), 0.2), 0.3); }], ["대답해 준 건 네가 처음이야!", "", function () { gaze("sprout", 0.1); joy(1.6); }]], function () { H.ctl.joy = false; calm(); H.ctl.brow = 0.6; H.ctl.roll = 0.1; askName(); });
  }
  function askName() {
    question("아! 그런데 널 뭐라고 부르면 돼?", function () { FM.name({ ph: "이름", label: "나의 이름", go: "이렇게 불러 줘" }, function (v) {
      NAME = v; stage = "scene"; look(false); say(""); var c = H.ctl; c.roll = 0; c.brow = 0.4;
      after(0.6, function () { c.wide = 0.4; tell([calling(NAME) + "…?"], function () { c.wide = 0; callMe(TIP, function () { react(false); after(1.3, function () { joy(1.7); }); after(3.4, birth); }); }); });
    }); });
  }
  function birth() {
    calm(); H.ctl.roll = -0.08; H.ctl.brow = 0.6; H.ctl.smile = 0.85; question("그럼 넌 언제 태어났어?", function () { FM.birth(function (o) {
      ORIGIN = o; stage = "scene"; look(false); say(""); var c = H.ctl; c.roll = 0; c.smile = 0.9;
      after(0.5, function () { tell([o.mode === "none" ? "괜찮아. 오늘 만났으니까!" : "그날이구나. 기억해 둘게."], scene3); });
    }); });
  }
  var ORIGIN = null, PETSEL = [];

  /* 03 이번엔 네가 나를 불러 줘 */
  function scene3() {
    clear(); calm(); H.ctl.roll = 0.1; question("그럼 넌 나를 뭐라고 부를래?", function () { FM.name({ ph: "예: 하와", label: "하와를 부를 이름", go: "이렇게 부를래" }, function (v) {
      HNAME = v; stage = "scene"; look(false); say(""); var c = H.ctl; c.roll = 0; c.wide = 0.6; c.brow = 0.7; c.smile = 0.3;
      after(0.6, function () { c.mo = 0.35; tell([[HNAME + "…?"], ["헤헤, 이제 나도 네가 불러 줄 수 있겠네!", "", function () { c.mo = 0; c.wide = 0; joy(1.6); }]], callBack); });
    }); });
  }
  /* 이번엔 네가 나를 불러 볼 차례. 누르면 돌아보며 기뻐하고, 누르지 않아도 조금 뒤에 이야기가 이어진다 */
  function callBack() {
    calm(); gaze(pt(at(3, TH + 1.9), 0.9), 0.2); var w; after(0.5, function () { await_("hawa", "“" + calling(HNAME) + "!” 하고 톡 불러 봐", function () { turnToMe(); after(2.8, scene4); }); w = waiting; });
    after(7, function () { if (waiting && waiting === w) { waiting = null; hintOff(); stage = "scene"; scene4(); } });
  }
  function turnToMe() { var c = H.ctl; SND.call(0.7); after(0.5, function () { SND.answer(0.7); }); eyes = "sprout"; c.wide = 0.7; c.brow = 0.6; c.smile = 0.6; after(0.2, function () { head = "sprout"; }); after(0.7, function () { c.wide = 0; c.blush = 0.9; joy(1.7); }); }
  /* 04 함께 온 작은 친구. 고르기 전에는 풀만 흔들린다. 없으면 동물 이야기를 하지 않는다 */
  var TUFT = at(1.15, TH + Math.PI + 0.5), SEAT;
  function scene4() {
    clear(); calm(); var g = pt(TUFT, 0.25), c = H.ctl; setShot("pets", 1.8); after(0.4, function () { PR.rustle(1); SND.rustle(0.7); }); after(0.7, function () { gaze(g, 0.25); c.wide = 0.6; c.brow = 0.7; c.mo = 0.25; }); after(1.3, function () { PR.rustle(0.25); c.mo = 0; c.wide = 0.2; look(true); }); after(2.0, function () { stage = "ask"; FM.pets(function (list) {
      stage = "scene"; PETSEL = list; PR.rustle(0); B.classList.remove("up"); if (!list.length) { setShot("near", 1.7); calm(); after(0.6, scene7); return; } setShot("pets", 1.6); bring(list, true); after(1.2, function () { namePet(0); });
    }); });
  }
  function fit(n) { SHOT.near.d = [2.9, 3.3, 4][n]; SHOT.near.s = [0, -0.08, 0.05][n]; SHOT.pets.d = n > 1 ? 5.8 : 5; SHOT.pets.s = n > 1 ? -0.22 : -0.36; SHOT.year.d = [3.9, 4.3, 4.9][n]; SHOT.year.s = [0, -0.1, 0.05][n]; }      // 작은 친구가 화면에 다 들어오게
  function bring(list, show) { PR.clearPets(); var two = list.length > 1; fit(list.length);      // 둘이면 자리를 벌리고 조금 물러나 모두 보이게
    SEAT = two ? [at(0.68, TH + Math.PI + 0.92), at(0.72, TH + Math.PI - 1.12)] : [at(0.55, TH + Math.PI + 0.95)]; list.forEach(function (p, i) { var o = PR.addPet(p.kind, p.breed, p.coat, at(1.42 + i * 0.12, TH + Math.PI + 0.5 - i * 0.3), SEAT[i]); o.look = sp.center(new T.Vector3()); if (!show) { o.b.x = o.seat[0]; o.b.z = o.seat[1]; o.sink = o.sinkTo = 0; o.b.state = "sit"; } }); }
  function namePet(i) {
    var o = PR.pets()[i], c = H.ctl; if (!o) { calm(); scene7(); return; }
    PR.rustle(1); SND.rustle(0.8); after(0.5, function () { o.sinkTo = 0; o.look = H.headPos(); SND.pet(); PR.perk(o); gaze(pt([o.b.x, o.b.z], 0.3), 0.15); c.wide = 0.9; c.brow = 0.8; c.mo = 0.4; }); after(1.2, function () { PR.rustle(0); c.mo = 0; c.wide = 0.2; c.smile = 0.9; });
    after(1.5, function () { question(i ? "그럼 이 친구는?" : "아! 우리 이 친구는 뭐라고 부를까?", function () { FM.name({ ph: "친구 이름", label: "반려동물 이름", go: "이 이름이 좋아" }, function (v) {
      PETSEL[i].name = v; stage = "scene"; B.classList.remove("up"); setShot("pets", 1.5); say(""); after(0.8, function () { say(calling(v) + "!", "call"); SND.call(0.7); c.smile = 1; }); after(1.5, function () { SND.pet(); PR.perk(o); }); after(2.1, function () { o.to = o.seat; followPet = o; }); after(3.2, function () { say(""); }); after(4.8, function () { o.look = sp.center(new T.Vector3()); followPet = null; joy(1.2); }); after(6.2, function () { namePet(i + 1); });
    }); }); });
  }
  var followPet = null;

  function base() { return PR.pets().length ? "pets" : "free"; }
  /* 자유 놀이: 어느 쪽이든 먼저 부를 수 있다. 물장난은 선택. 독촉도 카운트다운도 없다. 끝난 뒤에 계속된다 */
  var called = 0, idleAt = 0, idleN = 0, wet = 0;
  function free() { stage = "free"; wet = 0; idleAt = clock + 1.6; idleN = 0; calm(); }
  function idle() {
    var c = H.ctl; idleN++;
    if (idleN === 1) { gaze("sprout", 0.1); c.smile = 0.8; c.lean = 0.5; c.reachK = 1; pouring = true; after(0.8, function () { var f = sp.center(new T.Vector3()); f.y += 0.3; PR.pour(f, sp.center(new T.Vector3())); SND.drops(); }); after(2.4, function () { pouring = false; c.reachK = 0; c.lean = 0.25; wet = 1; }); idleAt = clock + 6; return; }
    var a = [[TH + 1.3, 3, 1.1], [TH + 2.2, 4, 0.2], [TH - 1.1, 3, 1.5], [BETA + 0.5, 4, 2.6]][idleN % 4]; if (idleN % 2) { gaze(pt(at(a[1], a[0]), a[2]), 0.22); c.smile = 0.4; } else { gaze(idleN % 4 ? "sprout" : "tip", 0.2); c.smile = 0.6; } idleAt = clock + 3.4 + (idleN % 3) * 0.9;
  }
  var pouring = false;
  function callHawa() {
    if (waiting && waiting.who === "hawa") { took(); return; } if (stage !== "free") return; stage = "met"; called++; pouring = false; var c = H.ctl; c.reachK = 0; SND.call(0.7); after(0.5, function () { SND.answer(0.7); });
    eyes = "me"; c.wide = 0.7; c.brow = 0.6; c.smile = 0.5; after(0.22, function () { head = "me"; }); after(0.75, function () { c.wide = 0; c.smile = 1; c.blush = 0.9; });
    if (called % 3 === 2) { after(0.8, function () { c.lean = 0.95; c.roll = 0.12; gaze("tip", 0.15); }); after(2.7, function () { c.lean = 0.3; c.roll = 0; }); }
    else if (called % 3 === 0) { after(0.8, function () { c.joy = true; c.clasp = 1; c.bounce = 0.8; }); after(2.5, function () { c.joy = false; c.clasp = 0; c.bounce = 0; }); }
    else { after(0.75, function () { c.wave = 1; c.laugh = 0.6; }); after(2.6, function () { c.wave = 0; c.laugh = 0; }); }
    after(3.2, function () { stage = "free"; idleAt = clock + 1.2; });
  }
  var taps = 0;
  function touchSprout(side) {
    sp.respond(H.ctl.x, H.ctl.z, 1, side); SND.rustle(1);
    if (waiting && waiting.who === "sprout") { SND.answer(1); took(); }
    else if (stage === "free") { SND.small(taps++); eyes = head = "tip"; var c = H.ctl; c.smile = 0.9; idleAt = clock + 2.6;
      if (wet) { wet = 0; SND.drops(); PR.splash(sp.tipPos(new T.Vector3(), 1), H.headPos()); after(0.38, function () { c.joy = true; c.brow = 0.8; }); after(0.75, function () { c.joy = false; c.wide = 0.5; }); after(1.05, function () { c.wide = 0; joy(1.6, "앗, 헤헤!"); PR.pets().forEach(PR.perk); }); } }
  }
  function touchPet(o) { if (stage !== "free") return; PR.perk(o); SND.pet(); gaze(pt([o.b.x, o.b.z], 0.25), 0.15); H.ctl.smile = 0.9; idleAt = clock + 2.4; }

  /* 적는 시간: 급하지 않으면 접어 두고 더 생각해도 된다. 시간제한과 자동 진행이 없다 */
  function think(ph, done) {
    var kept = ""; pen();
    function muse() { stage = "think"; say(""); look(false); setShot(base(), 2.4); var c = H.ctl; c.smile = 0.45; c.lean = 0.05; gaze(pt(at(6, BETA + 0.5), 4.2), 0.4); after(1.6, function () { FM.choose(["적어 볼래", "다 생각했어"], function (k) { if (k) { calm(); after(0.5, function () { done(null); }); } else pen(); }); }); }
    function pen() { clear(); stage = "ask"; calm(); look(true); FM.write({ ph: ph, text: kept, no: "더 생각해 볼래" }, function (v, rest) { say(""); look(false); setShot(base(), 1.8); if (v === null) { kept = rest || ""; muse(); } else after(0.6, function () { done(v); }); }); }
  }

  /* 07 함께 보고 싶은 꽃: 하와가 가지 끝을 들여다보며 꽃을 기다린다 */
  function scene7() {
    clear(); calm(); stage = "scene"; setShot("near", 1.8); var c = H.ctl;
    after(0.6, function () { tell([["우리 이제 혼자가 아니네!", "", function () { c.smile = 1; c.blush = 0.9; }], ["여기 꽃들도 처음엔 다 너처럼 작았어.", "", function () { c.smile = 0.7; gaze(pt(at(1.5, TH + 1.9), 0.2), 0.3); }], ["넌 자라서 어떤 꽃을 피울까?", "", function () { c.lean = 0.5; gaze("bud", 0.2); }],
      ["지금처럼 하루하루 지내다 보면\n금방 또 봄이 오겠지?", "", function () { c.lean = 0.3; c.roll = 0; gaze(pt(at(6, BETA + 0.4), 3.6), 0.35); }], ["그때 넌 어떤 모습일까?", "", function () { gaze("sprout", 0.25); c.roll = 0.09; }], ["헤헤, 궁금하다.", "", function () { joy(1.4); }]], function () { after(0.3, scene8); }); });
  }

  /* 08 플레이어에게만 보이는 1년: 꽃을 바랐는데 사계절이 흘러도 새싹은 그대로다(사용자 2026-12-23).
     하와는 화면에 없다: 나(새싹)와 작은 친구만 같은 자리에서 한 해를 보낸다. 둘레의 작은 식물은 자라 새 꽃을 피우고, 다시 봄에 하와가 처음처럼 걸어와 웃는다. 말은 마지막의 한 마디뿐, 점수 · 실패 표시 없음 */
  function light(k) { H.root.traverse(function (m) { var a = m.material; if (!a || !a.color) return; if (!a.userData.c0) a.userData.c0 = a.color.clone(); a.color.copy(a.userData.c0).multiplyScalar(k); }); }   // 노을빛에서도 웃는 얼굴이 보이게
  function season(o) { light(o[1] === "evening" ? 1.9 : 1); W.dreamScene.set({ season: o[0], time: o[1], snowday: o[2] ? 1 : 0 }); }
  function dip(mid) { B.classList.add("dip"); after(0.75, function () { mid(); }); after(1.75, function () { B.classList.remove("dip"); }); }
  function away() { H.root.visible = false; H.ctl.crouch = 0; H.ctl.lean = 0; }
  function sit(o) { var c = H.ctl; calm(); H.root.visible = true; c.x = P2[0]; c.z = P2[1]; ysp = null; walkTo = null; faceSprout(); c.crouch = 1; c.smile = 0.85; c.blush = 0.5; H.snap(); Object.keys(o || {}).forEach(function (k) { c[k] = o[k]; }); }
  function petPose(k) { PR.pets().forEach(function (p, i) { p.b.state = p.rest = k[i % k.length]; }); }
  function visit() { var c = H.ctl; H.root.visible = true; c.x = P0[0]; c.z = P0[1]; ysp = null; H.snap(); c.crouch = 0; c.lean = 0; c.smile = 0.8; eyes = head = "sprout"; go(P1, 1.2, function () { go(P2, 0.9, function () { faceSprout(); c.crouch = 1; c.lean = 0.35; after(0.5, function () { c.smile = 1; c.blush = 0.8; }); after(2.2, wonder); }); }); }
  function scene8() {
    clear(); stage = "year"; say(""); B.classList.add("year"); skip = null;
    dip(function () { away(); walkTo = null; setShot("year", 1.6); jump(); petPose(["sit", "sit"]); });
    /* 봄: 둘레에 꽃이 피고, 나만 한 어린 싹들이 돋는다 */
    after(1.9, function () { SND.season(4); PR.bloom(true); PR.grow(0); });
    /* 여름: 풀이 무성해진다 */
    after(5.6, function () { dip(function () { season(["summer", "day"]); PR.bloom(false); PR.lush(true); PR.grow(1); petPose(["lie", "sit"]); }); }); after(7.0, function () { SND.season(0); });
    /* 가을: 낙엽이 떨어져 쌓인다 */
    after(10.4, function () { dip(function () { season(["autumn", "evening"]); PR.lush(false); PR.leaffall(true, 0.42); PR.grow(2); petPose(["sit", "lie"]); }); }); after(11.8, function () { SND.season(1); });
    /* 겨울: 눈이 쌓인다 */
    after(15.2, function () { dip(function () { season(["winter", "day", true]); PR.leaffall(false); PR.pile(true); PR.grow(3); petPose(["lie", "lie"]); }); }); after(16.6, function () { SND.season(2); });
    /* 다시 봄: 처음 만났던 자리 · 처음 만났던 구도(near). 이웃은 자라 새 꽃을 피웠고, 나만 처음과 똑같다 */
    after(20.0, function () { dip(function () { season(["spring", "day"]); PR.pile(false); PR.grow(4); PR.bloom(true, 1.45); petPose(["sit", "sit"]); setShot("near", 1.6); jump(); }); }); after(21.6, function () { SND.season(3); });
    after(23.4, visit);                                                                       // 처음처럼 걸어와 내 높이로 앉는다. 꽃이 없어도 나를 보고 웃는다
  }
  /* 안티비전: 묻지도 나무라지도 않는다. 지금 그대로여도 좋다고 웃어 준다. 그 모습이 꿈꾸던 모습인지는 플레이어가 스스로 생각한다(사용자 2026-12-23). 그 뒤에는 말없이 오래 기다린다. 생각이 끝난 사람은 화면을 눌러 먼저 넘어갈 수 있다 */
  var skip = null;
  function wonder() {
    var c = H.ctl; c.laugh = 0; c.wide = 0.1; c.brow = 0.45; c.smile = 0.8; c.blush = 0.6; c.lean = 0.35; c.roll = 0.08; gaze("tip", 0.2);
    after(0.9, function () { gaze("sprout", 0.2); say(who() + " 꿈꾸던 모습이 지금이라면,\n나도 좋아!"); SND.warm(); c.smile = 1; c.blush = 0.8; }); after(4.4, function () { skip = bright; });
    after(6.4, function () { say(""); c.wide = 0; c.brow = 0.3; });
    after(8.6, function () { c.roll = -0.08; c.lean = 0.45; c.smile = 0.85; });
    after(12.4, function () { c.roll = 0.04; });
    after(15.4, bright);
  }
  function bright() { skip = null; clear(); say(""); B.classList.add("fade"); after(1.5, scene9); }

  /* 09 다시 오늘: 이름을 부르고, 새싹을 눌러 대답하면 묻는다. 그대로 적는 시간이 시작된다. 급하지 않으면 더 생각해도 된다 */
  function scene9() {
    clear(); season(["spring", "day"]); PR.bloom(false); PR.clearYear(); petPose(["sit", "sit"]); sit({ smile: 0.6 }); stage = "scene"; setShot("near", 0.5); jump(); eyes = head = "sprout";
    after(0.6, function () { B.classList.remove("year", "fade", "dip"); }); after(1.8, function () { callMe(TIP, function () { react(false); after(2.4, function () { calm(); H.ctl.roll = 0.09; H.ctl.brow = 0.5; H.ctl.smile = 0.75; tell(["나 계속 궁금했는데…"], function () { say("넌 어떤 모습으로 자라고 싶어?"); after(2.0, function () { think("되고 싶은 모습을 적어 봐", function (v) { say(""); H.ctl.smile = 1; H.ctl.blush = 0.8; after(1.0, function () { $("end").hidden = false; free(); }); }); }); }); }); }); });
  }

  /* 장면 골라 보기(시연용): 앞 장면을 끝낸 상태로 놓고 시작한다 */
  function startAt(k) {
    if (!H) return; if (k <= 1) { begin(); return; } SND.start(); clear(); say(""); waiting = null; sp.st.glow = 0; hintOff(); B.classList.add("play"); B.classList.remove("up", "year", "dip", "fade"); walkTo = null; soilTo = 1; sp.st.soilOn = 1; sp.st.rise = 1; riseV = 0; sit(); stage = "scene"; setShot("near", 0.6); jump(); eyes = head = "sprout"; $("again").hidden = false; $("end").hidden = true; if (k > 4 && PETSEL.length) bring(PETSEL, false);
    after(0.9, { 2: scene2, 3: scene3, 4: scene4, 7: scene7, 8: scene8, 9: scene9 }[k] || scene7);
  }

  /* ---------- 누르기: 새싹과 하와를 직접 누른 것만. 끌기 · 두 손가락 · 길게 누르기 · 빈 땅은 아니다 ---------- */
  var ptr = {}, nP = 0, multi = false;
  function proj(v) { v = v.clone().project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; }
  function pick(x, y) {
    if (!sp || !H || sp.st.rise < 0.9) return null; var rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
    var pp = null; PR.pets().forEach(function (o) { var q = rc.intersectObjects(o.meshes, false)[0]; if (q && o.sink < 0.3 && (!pp || q.distance < pp.d)) pp = { who: "pet", pet: o, d: q.distance }; });
    var a = rc.intersectObjects(sp.meshes, false).filter(function (h) { return h.object.visible; })[0], b = rc.intersectObjects(H.meshes, false)[0];
    if (pp && (!a || pp.d < a.distance) && (!b || pp.d < b.distance)) return pp;
    if (a && (!b || a.distance < b.distance)) return { who: "sprout", side: sp.sideOf(a.object) };
    var best = 1e9, side = 0; sp.points().forEach(function (p, i) { var q = proj(p), d = Math.hypot(q[0] - x, q[1] - y); if (d < best) { best = d; side = i >= 1 && i <= 3 ? 1 : i >= 4 && i <= 6 ? -1 : 0; } });
    if (b) return best < 12 ? { who: "sprout", side: side } : { who: "hawa" };        // 하와 몸 위에서는 새싹에 아주 가까울 때만 새싹
    return best < 26 ? { who: "sprout", side: side } : null;                          // 손가락 굵기만큼은 봐준다
  }
  var tp = $("touch");
  tp.addEventListener("pointerdown", function (e) { ptr[e.pointerId] = [e.clientX, e.clientY, performance.now()]; nP++; if (nP > 1) multi = true; });
  function up(e, cancel) { var p = ptr[e.pointerId]; if (!p) return; delete ptr[e.pointerId]; nP--; var ok = !cancel && !multi && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 10 && performance.now() - p[2] < 600; if (nP <= 0) { nP = 0; multi = false; } if (!ok || !B.classList.contains("play") || B.classList.contains("ask") && stage !== "think" ) return;
    if (stage === "year") { if (skip) skip(); return; } if ((stage === "scene" || stage === "hello") && line.classList.contains("in") && clock - lineAt > 0.35) hurry = true;      // 말하는 동안 누르면 다음 말로
    var h = pick(e.clientX, e.clientY); if (!h) return; if (h.who === "pet") touchPet(h.pet); else if (h.who === "sprout") touchSprout(h.side); else callHawa(); }
  tp.addEventListener("pointerup", function (e) { up(e, false); }); tp.addEventListener("pointercancel", function (e) { up(e, true); });
  addEventListener("contextmenu", function (e) { e.preventDefault(); });

  /* ---------- 눌러 달라는 표시: 새싹이 밝아지고(바로) → 고리와 톡톡 두드리는 손 → 짧은 말 ---------- */
  function hintOff() { hint.classList.remove("in"); tipEl.classList.remove("in"); }
  function showHint() {
    if (!waiting) return; var t0 = 0.6; if (waitT < t0) return;
    var v = waiting.who === "hawa" ? H.headPos() : sp.center(new T.Vector3()); if (waiting.who === "hawa") v.y += 0.27; var p = proj(v); hint.style.translate = p[0].toFixed(1) + "px " + p[1].toFixed(1) + "px"; hint.classList.add("in");
    if (waitT > t0 + 0.5) { if (tipEl.textContent !== waiting.tip) tipEl.textContent = waiting.tip; tipEl.classList.add("in"); }
  }

  /* ---------- 매 프레임(장면의 한 걸음 안에서 불린다) ---------- */
  function frame(dt, t) {
    clock += dt * (hurry ? 3.5 : 1); for (var i = 0; i < tasks.length; i++) if (tasks[i] && tasks[i][0] <= clock) { var f = tasks[i][1]; tasks.splice(i, 1); i = -1; f(); }
    var S = sp.st; S.soilOn += (soilTo - S.soilOn) * Math.min(1, dt * 4); S.nudge += (nudgeTo - S.nudge) * Math.min(1, dt * 5); if (riseV) { S.rise = Math.min(1, S.rise + riseV * dt); if (S.rise >= 1) { riseV = 0; nudgeTo = 0; } }
    sp.update(dt, t, D.Wind.str);
    PR.update(dt, t); if (followPet) { eyes = head = pt([followPet.b.x, followPet.b.z], 0.28); }
    if (H) {
      if (stage === "title" && !walkTo) { idleAt -= dt; if (idleAt <= 0) { idleAt = 4 + (idleN % 3); var q = at(3.1 + (idleN % 3) * 0.5, BETA + [0.5, -0.35, 1.0, 0.1][idleN++ % 4]); go(q, 0.55, null); } }
      if (stage === "title" || stage === "walk") SND.alone(dt, stage === "walk" && soilTo === 0);
      moveHawa(dt); var c = H.ctl, me = cam.position.clone().lerp(sp.center(new T.Vector3()), 0.35);
      c.look = eyes === "me" ? me : spot(eyes); c.headLook = head === "me" ? me : spot(head); c.reach = null; if (c.reachK > 0 || stage === "scene") { var tpv = sp.tipPos(new T.Vector3(), 1), o = pt([H.ctl.x, H.ctl.z], 0).sub(pt([0, 0], 0)).setY(0).normalize(); c.reach = tpv.addScaledVector(o, 0.17).setY(tpv.y - 0.06); if (pouring) { c.reach.copy(sp.center(new T.Vector3())); c.reach.y += 0.34; c.reach.addScaledVector(o, 0.1); } }
      if (stage === "free") { if (clock > idleAt) idle(); }
      H.update(dt, t); waitT += dt; showHint();
    }
    var s = shot, w = 2 / camT, X = W.DT_HAWA.spring; ["th", "d", "h", "s", "y", "n"].forEach(function (k) { X(cs[k] || (cs[k] = [s[k], 0]), s[k], w * 1.15, dt); });
  }
  function aim() {
    var th = cs.th[0] + 0.018 * Math.sin(clock * 0.21) * (stage === "title" ? 3 : 1), d = cs.d[0] * Math.min(1.5, Math.max(1, 0.462 / (innerWidth / innerHeight))), sx = Math.cos(th) * cs.s[0], sz = -Math.sin(th) * cs.s[0]; if (Math.abs(cam.near - cs.n[0]) > 0.02) { cam.near = cs.n[0]; cam.updateProjectionMatrix(); }
    this.position.set(sx + Math.sin(th) * d, gy + cs.h[0] + 0.02 * Math.sin(clock * 0.5), sz + Math.cos(th) * d); T.PerspectiveCamera.prototype.lookAt.call(this, new T.Vector3(sx, gy + cs.y[0], sz));
    if (D.Flora.actorU && H) D.Flora.actorU.value.set(H.ctl.x, H.ctl.z, H.root.visible ? 0.34 : 0); if (D.Flora.actor2U) D.Flora.actor2U.value.set(Math.sin(th) * d * 0.62, Math.cos(th) * d * 0.62, stage === "title" ? 0 : 1.1);   // 카메라 바로 앞의 풀은 눕혀 둔다(화면에 잘려 보이지 않게)
  }
  /* 한 해의 둘레: 새싹의 바로 뒤와 앞, 하와가 걸어오는 길은 비워 둔다(내 새싹이 핀 것처럼 보이지 않게). [거리, 방향(카메라 쪽 = 0)] */
  function yearProps() {
    function put(list) { return list.map(function (o) { return at(o[0], TH + o[1]); }); }
    PR.neighbors(put([[1.58, 3.46], [0.92, 1.05], [0.66, 4.95], [2.5, 2.62], [2.7, 3.62], [1.5, 1.9]]));
    var g = []; for (var i = 0; i < 60; i++) { var a = 1.25 + (i * 0.61803 % 1) * 3.85, r = 1.05 + 2.3 * Math.sqrt((i + 0.5) / 60); if (r < 1.95 && Math.abs(a - Math.PI + 0.56) < 0.36 || Math.abs(a - Math.PI) < 0.2) continue; g.push([r, a]); } PR.meadow(put(g));
    PR.drifts(put([[0.62, 4.45], [1.05, 1.35], [1.0, 3.85], [0.5, 5.75], [1.5, 2.75], [0.62, 0.75], [1.7, 3.45]]));
  }
  function setHawa(k) { if (H) { scene.remove(H.root); H.dispose(); } H = W.DT_HAWA.build(T, k); var p = at(3.1, BETA + 0.3); H.ctl.x = p[0]; H.ctl.z = p[1]; H.ctl.yaw = TH; ysp = null; walkTo = null; idleAt = 2; scene.add(H.root); }
  $("go").addEventListener("click", function () { startAt(+Q.get("s") || 1); }); $("jump").addEventListener("change", function () { var k = +this.value; this.selectedIndex = 0; if (k) startAt(k); });
  $("again").addEventListener("click", function () { if (stage === "year" || stage === "scene") season(["spring", "day"]); clear(); say(""); FM.close(); waiting = null; hintOff(); followPet = null; pouring = false; skip = null; PR.bloom(false); PR.clearYear(); PR.clearPets(); fit(0); PR.rustle(0); PETSEL = []; stage = "title"; called = taps = 0; soilTo = nudgeTo = riseV = 0; sp.st.rise = sp.st.soilOn = sp.st.nudge = sp.st.glow = 0; eyes = head = null; this.hidden = true; $("end").hidden = true; B.classList.remove("play", "up", "year", "dip", "fade"); setHawa(id); setShot("title", 1.6); });

  /* ---------- 저장값 지키기: 장면 파일은 열릴 때 dreamtree.build.v1(.level)을 적는다. 이 시연은 기존 기록을 그대로 돌려놓고, 그 뒤의 쓰기를 막는다 ---------- */
  var kept = (function () { try { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; } catch (e) { return null; } })();
  function putBack() { if (!kept) return; try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf("dreamtree.build.") === 0 && !(k in kept)) localStorage.removeItem(k); }); Object.keys(kept).forEach(function (k) { if (k.indexOf("dreamtree.build.") === 0 && localStorage.getItem(k) !== kept[k]) localStorage.setItem(k, kept[k]); }); } catch (e) {} }
  function lockStore(w) { try { var P = w.Storage.prototype; P.setItem = P.removeItem = P.clear = function () {}; } catch (e) {} putBack(); }
  addEventListener("pagehide", putBack);

  /* ---------- 세계 열기 ---------- */
  function script(doc, src) { return new Promise(function (ok, no) { var s = doc.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; doc.head.appendChild(s); }); }
  function ready() {
    W = fr.contentWindow; lockStore(W); T = W.THREE; D = W.dreamScene.debug; cam = D.Build.ctx.camera; scene = D.Build.ctx.scene; var doc = fr.contentDocument, st = doc.createElement("style"); st.textContent = "button,#hint,#hud,select,input,.stage>*:not(canvas){visibility:hidden!important}"; doc.head.appendChild(st);
    var base = new URL(".", location.href).href; return script(doc, base + "hawa.js?v=3").then(function () { return script(doc, base + "sprout.js?v=2"); }).then(function () { return script(doc, base + "props.js?v=3"); }).then(function () {
      gy = D.Terrain.height(0, 0); sp = W.DT_SPROUT.build(T); sp.root.position.set(0, gy, 0); scene.add(sp.root); PR = W.DT_PROPS.build(T, { scene: scene, height: function (x, z) { return D.Terrain.height(x, z); } }); PR.placeTuft(TUFT[0], TUFT[1]); yearProps();
      PR.flowers([[0.5, 0.62], [0.72, -0.35], [1.0, 0.7], [0.95, 0.12], [0.82, -0.9], [1.08, 2.75], [0.88, 3.55], [1.2, 2.2], [1.25, 3.95], [1.3, 1.5]].map(function (o) { return at(o[0], TH + o[1]); })); setHawa(id); setShot("title", 1.4); jump();
      frame(0, 0); var w0 = D.Wind.update; D.Wind.update = function (dt, t) { var r = w0.apply(this, arguments); frame(dt, t); return r; }; cam.lookAt = aim;
      W.setTimeout(function () { B.classList.add("ready"); $("go").disabled = false; }, 350);
    });
  }
  window.DT_V6_TEST = { state: function () { return { stage: stage, id: id, clock: +clock.toFixed(2), rise: sp && sp.st.rise, smile: H && H.ctl.smile, name: NAME, hname: HNAME, shot: Object.keys(SHOT).filter(function (k) { return SHOT[k] === shot; })[0], wait: waiting && waiting.who, line: line.classList.contains("in") ? line.textContent : "", hint: hint.classList.contains("in") }; }, step: function (n, dt) { for (var i = 0; i < n; i++) D.sim(dt || 1 / 30, 1); D.step(1 / 60); return this.state(); }, where: function (w) { return proj(w === "hawa" ? H.headPos() : w === "leaf" ? sp.tipPos(new T.Vector3(), 1) : sp.center(new T.Vector3())).map(Math.round); }, pick: pick, calling: calling, at: startAt, origin: function () { return ORIGIN; }, ctl: function () { return H.ctl; }, scene: function () { return W.dreamScene; } };
  addEventListener("message", function (e) { if (e.source === fr.contentWindow && e.data && e.data.dream === "ready" && !W) ready().catch(function (x) { console.error("v6 준비 실패", x); }); });
  fr.src = "../scene/dream_block_dt.html?r=1220w#embed&world=pure&growth=0.3&level=1&time=day&genesis=0&slimes=0&fruit=0&pets=0&character=none&intro=0&look=old&homeZoom=0.42&sky=lilac&nobuild";
})();
