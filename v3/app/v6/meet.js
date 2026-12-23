/* 꿈의 나무 v6 — 첫 만남 시연: 장면 01(발견 · 인사 · 첫 대답)과 05(부르면 대답하는 친구). 2026-12-23
   세계는 지금의 장면 파일(app/scene/dream_block_dt.html)을 그대로 iframe 으로 연다. 그 파일도 저장값도 고치지 않는다(이 화면은 아무것도 저장하지 않는다).
   장면이 바깥에 내주는 손잡이(dreamScene.debug)로 카메라와 땅 높이만 빌려 쓰고, 하와와 새싹을 그 안에 세운다.
   규칙: 새싹을 직접 눌러야만 다음으로 간다. 시간이 지나도 저절로 대답하지 않는다. 웃음은 언제나 잎이 움직인 뒤에 온다.
   주소: ?h=a|b|c 시안 · ?name=이름 (없으면 임시 이름 "나무") */
(function () {
  "use strict";
  var Q = new URLSearchParams(location.search), $ = function (id) { return document.getElementById(id); }, SND = window.DT_V6_SOUND, B = document.body;
  var fr = $("world"), line = $("line"), ring = $("ring"), W, T, D, cam, scene, gy = 0, H = null, trio = null, sp, id = Q.get("h") || "a", clock = 0, tasks = [], stage = "title", answered = false;
  /* 부르는 말: 받침이 있으면 "아", 없으면 "야". 한글이 아니면 이름만 (v6 장면 02) */
  function calling(n) { n = String(n || "").trim(); var c = n.charCodeAt(n.length - 1); return c >= 0xac00 && c <= 0xd7a3 ? n + ((c - 0xac00) % 28 ? "아" : "야") : n; }
  var NAME = (Q.get("name") || "나무").slice(0, 16);
  /* 자리: 새싹 = 나무가 설 곳(0, 0). 하와는 새싹 너머에 앉아 카메라 쪽으로 얼굴이 비스듬히 보인다 */
  var TH = 0.95, BETA = TH + Math.PI - 0.62, NEAR = 0.74, STOP = 1.75, FROM = 4.6;
  function at(r, b) { return [Math.sin(b === undefined ? BETA : b) * r, Math.cos(b === undefined ? BETA : b) * r]; }
  var P0 = at(FROM, BETA + 0.34), P1 = at(STOP, BETA + 0.12), P2 = at(NEAR);
  /* 카메라: 자리는 모두 새싹 기준 [방향, 거리, 높이, 볼 곳(가로 · 높이), 가까운 면] */
  var SHOT = {
    title: { th: TH - 0.1, d: 25, h: 6.2, s: 0, y: 2.7, n: 4 }, all: { th: 0.6, d: 7.4, h: 0.75, s: 0, y: 0.42, n: 3 },
    walk: { th: TH + 0.05, d: 9.2, h: 1.5, s: 0.35, y: 1.0, n: 3.4 }, near: { th: TH, d: 4.7, h: 0.52, s: 0.13, y: 0.6, n: 1.6 }, free: { th: TH - 0.05, d: 5.3, h: 0.62, s: 0.13, y: 0.62, n: 1.6 }
  }, shot = SHOT.title, cs = {}, camT = 1.5;
  function setShot(k, sec) { shot = SHOT[k]; camT = sec || 1.6; W.dreamScene.lookAt(shot.th, 1.4, Math.max(0.062, Math.min(0.3, shot.d / 85))); D.HOME.set(0, gy + 0.5, 0); }
  function jump() { cs = {}; }
  function after(sec, fn) { tasks.push([clock + sec, fn]); }
  function clear() { tasks = []; }
  function say(txt, cls) { if (!txt) { line.classList.remove("in"); return; } line.textContent = txt; line.className = cls || ""; void line.offsetWidth; line.classList.add("in"); }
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
  function spot(w) { return w === "tip" ? sp.tipPos(new T.Vector3(), 1) : w === "sprout" ? sp.center(new T.Vector3()) : w; }
  function begin() {
    if (stage !== "title" || !H) return; SND.start(); stage = "walk"; B.classList.add("play"); clear(); setShot("walk", 2.4);
    var c = H.ctl; c.x = P0[0]; c.z = P0[1]; ysp = null; c.crouch = 0; c.smile = 0.12; eyes = head = null;
    after(0.5, function () { go(P1, 0.95, null); });
    after(2.9, function () { sp.st.soilOn = 0.001; soilTo = 1; nudgeTo = 1; SND.found(); after(0.25, notice); });
  }
  var soilTo = 0, nudgeTo = 0, riseV = 0;
  function notice() {                        // 걸음을 멈춘다 → 눈 → 고개 → 몸
    walkTo = null; var c = H.ctl, g = pt([0, 0], 0.06); eyes = g; c.wide = 1; c.mo = 0.45; c.brow = 0.9;
    after(0.28, function () { head = g; }); after(0.7, faceSprout);
    after(0.9, function () { riseV = 0.5; nudgeTo = 0.4; gaze("sprout", 0.1); });       // 새싹이 고개를 든다
    after(3.0, function () { c.mo = 0; c.brow = 0.45; c.wide = 0.35; setShot("near", 2.3); });
    after(3.3, function () { go(P2, 0.5, function () { faceSprout(); c.crouch = 1; c.lean = 0.35; c.brow = 0.25; c.wide = 0.1; c.smile = 0.2;
      after(1.5, function () { stage = "hello"; say("안녕…?"); SND.call(0.8); c.roll = 0.1; });
      after(4.1, function () { say(""); }); after(4.6, function () { c.roll = -0.07; say("너도 여기서 살 거야?"); });
      after(5.6, function () { wait("wait1"); });
    }); });
  }
  var waitT = 0;
  function wait(k) { stage = k; waitT = 0; if (k === "wait1") { H.ctl.reachK = 1; gaze("tip", 0.25); } }
  function react(first) {                    // 잎이 움직인 뒤에만: 눈이 잎끝을 따라간다 → 짧게 숨을 들이쉰다 → 미소가 번진다
    var c = H.ctl; gaze("tip", 0.12); c.wide = 0.8; c.brow = 0.6;
    after(0.62, function () { c.inhale = 1; c.mo = 0.3; SND.breath(); }); after(1.0, function () { c.inhale = 0; c.mo = 0; c.wide = 0; c.smile = 1; c.blush = 1; c.brow = 0.3; c.reachK = first ? 0.35 : 0; SND.warm(); });
    after(1.75, function () { c.laugh = 0.55; c.clasp = first ? 0 : 0; }); after(3.4, function () { c.laugh = 0; });
  }
  function answer1() { stage = "smile"; say(""); react(true); after(3.0, function () { H.ctl.reachK = 0; H.ctl.roll = 0; }); after(4.8, aside); }
  /* 05: 잠깐 다른 곳을 보다가 이름을 부른다 */
  function aside() { var c = H.ctl; c.smile = 0.45; c.blush = 0.5; c.lean = 0.1; setShot("free", 2.6); gaze(pt(at(3.2, TH + 1.25), 0.9), 0.25);
    after(2.6, function () { gaze("sprout", 0.18); c.lean = 0.3; }); after(3.4, function () { c.smile = 0.7; c.brow = 0.5; c.roll = 0.09; say(calling(NAME) + "!", "call"); SND.call(1); after(0.9, function () { wait("wait2"); }); }); }
  function answer2() { stage = "joy"; say(""); react(false); var c = H.ctl;
    after(1.7, function () { c.joy = true; c.bounce = 1; c.clasp = 1; c.laugh = 1; say("헤헤."); }); after(3.3, function () { c.bounce = 0; }); after(3.9, function () { c.joy = false; c.laugh = 0; c.clasp = 0; say(""); }); after(4.6, free); }
  /* 이후에는 어느 쪽이든 먼저 부를 수 있다. 독촉도 카운트다운도 없다 */
  var called = 0, idleAt = 0, idleN = 0;
  function free() { stage = "free"; waitT = 0; idleAt = clock + 2.2; $("again").hidden = false; H.ctl.smile = 0.55; H.ctl.roll = 0; }
  function idle() { var c = H.ctl, a = [[TH + 1.3, 3, 1.1], [TH + 2.2, 4, 0.2], [TH - 1.1, 3, 1.5], [BETA + 0.5, 4, 2.6]][idleN % 4]; idleN++; if (idleN % 2) { gaze(pt(at(a[1], a[0]), a[2]), 0.22); c.smile = 0.4; } else { gaze(idleN % 4 ? "sprout" : "tip", 0.2); c.smile = 0.6; } idleAt = clock + 3.4 + (idleN % 3) * 0.9; }
  function callHawa() { if (stage !== "free") return; stage = "met"; called++; var c = H.ctl; SND.call(0.7); after(0.5, function () { SND.answer(0.7); });
    /* 하던 일을 멈추고 나(새싹 = 화면 앞)를 본다 */
    eyes = "me"; c.wide = 0.7; c.brow = 0.6; c.smile = 0.5; after(0.22, function () { head = "me"; }); after(0.75, function () { c.wide = 0; c.smile = 1; c.blush = 0.9; });
    if (called % 3 === 2) { after(0.8, function () { c.lean = 0.95; c.roll = 0.12; gaze("tip", 0.15); }); after(2.7, function () { c.lean = 0.3; c.roll = 0; }); }
    else if (called % 3 === 0) { after(0.8, function () { c.joy = true; c.clasp = 1; c.bounce = 0.8; }); after(2.5, function () { c.joy = false; c.clasp = 0; c.bounce = 0; }); }
    else { after(0.75, function () { c.wave = 1; c.laugh = 0.6; }); after(2.6, function () { c.wave = 0; c.laugh = 0; }); }
    after(3.2, function () { stage = "free"; waitT = -99; idleAt = clock + 1.2; }); }
  var taps = 0;
  function touchSprout(side) {
    sp.respond(H.ctl.x, H.ctl.z, 1, side); SND.rustle(1); ring.classList.remove("in");
    if (stage === "wait1") { SND.answer(1); answer1(); } else if (stage === "wait2") { SND.answer(1.05); answer2(); }
    else if (stage === "free") { SND.small(taps++); eyes = head = "tip"; H.ctl.smile = 0.9; idleAt = clock + 2.6; }
  }

  /* ---------- 누르기: 새싹과 하와를 직접 누른 것만. 끌기 · 두 손가락 · 길게 누르기 · 빈 땅은 아니다 ---------- */
  var ptr = {}, nP = 0, multi = false;
  function proj(v) { v = v.clone().project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; }
  function pick(x, y) {
    if (!sp || !H || sp.st.rise < 0.9) return null; var rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
    var a = rc.intersectObjects(sp.meshes, false).filter(function (h) { return h.object.visible; })[0], b = rc.intersectObjects(H.meshes, false)[0];
    if (a && (!b || a.distance < b.distance)) return { who: "sprout", side: sp.sideOf(a.object) };
    var best = 1e9, side = 0; sp.points().forEach(function (p, i) { var q = proj(p), d = Math.hypot(q[0] - x, q[1] - y); if (d < best) { best = d; side = i >= 1 && i <= 3 ? 1 : i >= 4 && i <= 6 ? -1 : 0; } });
    if (b) return best < 12 ? { who: "sprout", side: side } : { who: "hawa" };        // 하와 몸 위에서는 새싹에 아주 가까울 때만 새싹
    return best < 26 ? { who: "sprout", side: side } : null;                          // 손가락 굵기만큼은 봐준다
  }
  var tp = $("touch");
  tp.addEventListener("pointerdown", function (e) { ptr[e.pointerId] = [e.clientX, e.clientY, performance.now()]; nP++; if (nP > 1) multi = true; });
  function up(e, cancel) { var p = ptr[e.pointerId]; if (!p) return; delete ptr[e.pointerId]; nP--; var ok = !cancel && !multi && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 10 && performance.now() - p[2] < 600; if (nP <= 0) { nP = 0; multi = false; } if (!ok || !B.classList.contains("play")) return; var h = pick(e.clientX, e.clientY); if (!h) return; if (h.who === "sprout") touchSprout(h.side); else callHawa(); }
  tp.addEventListener("pointerup", function (e) { up(e, false); }); tp.addEventListener("pointercancel", function (e) { up(e, true); });
  addEventListener("contextmenu", function (e) { e.preventDefault(); });

  /* ---------- 매 프레임(장면의 한 걸음 안에서 불린다) ---------- */
  function frame(dt, t) {
    clock += dt; for (var i = 0; i < tasks.length; i++) if (tasks[i] && tasks[i][0] <= clock) { var f = tasks[i][1]; tasks.splice(i, 1); i = -1; f(); }
    var S = sp.st; S.soilOn += (soilTo - S.soilOn) * Math.min(1, dt * 4); S.nudge += (nudgeTo - S.nudge) * Math.min(1, dt * 5); if (riseV) { S.rise = Math.min(1, S.rise + riseV * dt); if (S.rise >= 1) { riseV = 0; nudgeTo = 0; } }
    sp.update(dt, t, D.Wind.str);
    if (trio) trio.forEach(function (h) { h.update(dt, t); });
    else if (H) {
      if (stage === "title" && !walkTo) { idleAt -= dt; if (idleAt <= 0) { idleAt = 4 + (idleN % 3); var q = at(3.1 + (idleN % 3) * 0.5, BETA + [0.5, -0.35, 1.0, 0.1][idleN++ % 4]); go(q, 0.55, null); } }
      if (stage === "title" || stage === "walk") SND.alone(dt, stage === "walk" && soilTo === 0);
      moveHawa(dt); var c = H.ctl, me = cam.position.clone().lerp(sp.center(new T.Vector3()), 0.35);
      c.look = eyes === "me" ? me : spot(eyes); c.headLook = head === "me" ? me : spot(head); c.reach = null; if (c.reachK > 0 || stage === "wait1" || stage === "smile") { var tpv = sp.tipPos(new T.Vector3(), 1), o = pt([H.ctl.x, H.ctl.z], 0).sub(pt([0, 0], 0)).setY(0).normalize(); c.reach = tpv.addScaledVector(o, 0.17).setY(tpv.y - 0.06); }
      if (stage === "free" && clock > idleAt) idle(); H.update(dt, t);
      waitT += dt; var hint = (stage === "wait1" || stage === "wait2") && waitT > 5 ? sp.center(new T.Vector3()) : stage === "free" && !called && waitT > 6 ? H.headPos() : null;
      if (hint) { var r = proj(hint); ring.style.translate = r[0].toFixed(1) + "px " + r[1].toFixed(1) + "px"; } ring.classList.toggle("in", !!hint);
    }
    var s = shot, w = 2 / camT, X = W.DT_HAWA.spring; ["th", "d", "h", "s", "y", "n"].forEach(function (k) { X(cs[k] || (cs[k] = [s[k], 0]), s[k], w * 1.15, dt); });
  }
  function aim() {
    var th = cs.th[0] + 0.018 * Math.sin(clock * 0.21) * (stage === "title" ? 3 : 1), d = cs.d[0] * Math.min(1.5, Math.max(1, 0.462 / (innerWidth / innerHeight))), sx = Math.cos(th) * cs.s[0], sz = -Math.sin(th) * cs.s[0]; if (Math.abs(cam.near - cs.n[0]) > 0.02) { cam.near = cs.n[0]; cam.updateProjectionMatrix(); }
    this.position.set(sx + Math.sin(th) * d, gy + cs.h[0] + 0.02 * Math.sin(clock * 0.5), sz + Math.cos(th) * d); T.PerspectiveCamera.prototype.lookAt.call(this, new T.Vector3(sx, gy + cs.y[0], sz));
    if (D.Flora.actorU && H) D.Flora.actorU.value.set(H.ctl.x, H.ctl.z, 0.34); if (D.Flora.actor2U) D.Flora.actor2U.value.set(Math.sin(th) * d * 0.62, Math.cos(th) * d * 0.62, stage === "title" ? 0 : 1.1);   // 카메라 바로 앞의 풀은 눕혀 둔다(화면에 잘려 보이지 않게)
  }
  function setHawa(k) {
    id = k; Q.set("h", k); if (trio) { trio.forEach(function (h) { scene.remove(h.root); h.dispose(); }); trio = null; } if (H) { scene.remove(H.root); H.dispose(); }
    H = W.DT_HAWA.build(T, k); id = H.id; var p = at(3.1, BETA + 0.3); H.ctl.x = p[0]; H.ctl.z = p[1]; H.ctl.yaw = TH; ysp = null; walkTo = null; idleAt = 2; scene.add(H.root); marks();
  }
  function marks() { [].forEach.call(document.querySelectorAll("#pick [data-h]"), function (b) { b.setAttribute("aria-pressed", !trio && b.dataset.h === id); }); $("all").setAttribute("aria-pressed", !!trio); B.classList.toggle("all", !!trio); }
  function showAll() { if (trio) { setHawa(id); setShot("title", 1.4); return; } if (H) { scene.remove(H.root); H.dispose(); H = null; }
    trio = ["a", "b", "c"].map(function (k, i) { var h = W.DT_HAWA.build(T, k), o = (i - 1) * 0.6; h.ctl.x = Math.cos(0.6) * o; h.ctl.z = -Math.sin(0.6) * o; h.ctl.y = gy; h.ctl.yaw = 0.6; h.ctl.smile = 0.45; scene.add(h.root); return h; }); setShot("all", 1.4); marks(); }
  [].forEach.call(document.querySelectorAll("#pick [data-h]"), function (b) { b.addEventListener("click", function () { setHawa(b.dataset.h); setShot("title", 1.4); }); });
  $("all").addEventListener("click", showAll); $("go").addEventListener("click", begin);
  $("again").addEventListener("click", function () { clear(); say(""); stage = "title"; called = taps = 0; soilTo = nudgeTo = riseV = 0; sp.st.rise = sp.st.soilOn = sp.st.nudge = 0; eyes = head = null; ring.classList.remove("in"); this.hidden = true; B.classList.remove("play"); setHawa(id); setShot("title", 1.6); });

  /* ---------- 저장값 지키기: 장면 파일은 열릴 때 dreamtree.build.v1(.level)을 적는다. 이 시연은 기존 기록을 그대로 돌려놓고, 그 뒤의 쓰기를 막는다 ---------- */
  var kept = (function () { try { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; } catch (e) { return null; } })();
  function putBack() { if (!kept) return; try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf("dreamtree.build.") === 0 && !(k in kept)) localStorage.removeItem(k); }); Object.keys(kept).forEach(function (k) { if (k.indexOf("dreamtree.build.") === 0 && localStorage.getItem(k) !== kept[k]) localStorage.setItem(k, kept[k]); }); } catch (e) {} }
  function lockStore(w) { try { var P = w.Storage.prototype; P.setItem = P.removeItem = P.clear = function () {}; } catch (e) {} putBack(); }
  addEventListener("pagehide", putBack);

  /* ---------- 세계 열기 ---------- */
  function script(doc, src) { return new Promise(function (ok, no) { var s = doc.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; doc.head.appendChild(s); }); }
  function ready() {
    W = fr.contentWindow; lockStore(W); T = W.THREE; D = W.dreamScene.debug; cam = D.Build.ctx.camera; scene = D.Build.ctx.scene; var doc = fr.contentDocument, st = doc.createElement("style"); st.textContent = "button,#hint,#hud,select,input,.stage>*:not(canvas){visibility:hidden!important}"; doc.head.appendChild(st);
    var base = new URL(".", location.href).href; return script(doc, base + "hawa.js?v=1").then(function () { return script(doc, base + "sprout.js?v=1"); }).then(function () {
      gy = D.Terrain.height(0, 0); sp = W.DT_SPROUT.build(T); sp.root.position.set(0, gy, 0); scene.add(sp.root); setHawa(id); setShot("title", 1.4); jump();
      frame(0, 0); var w0 = D.Wind.update; D.Wind.update = function (dt, t) { var r = w0.apply(this, arguments); frame(dt, t); return r; }; cam.lookAt = aim;
      W.setTimeout(function () { B.classList.add("ready"); $("go").disabled = false; }, 350);
    });
  }
  window.DT_V6_TEST = { state: function () { return { stage: stage, id: id, clock: +clock.toFixed(2), rise: sp && sp.st.rise, smile: H && H.ctl.smile, line: line.classList.contains("in") ? line.textContent : "", hint: ring.classList.contains("in") }; }, step: function (n, dt) { for (var i = 0; i < n; i++) D.sim(dt || 1 / 30, 1); D.step(1 / 60); return this.state(); }, where: function (w) { return proj(w === "hawa" ? H.headPos() : w === "leaf" ? sp.tipPos(new T.Vector3(), 1) : sp.center(new T.Vector3())).map(Math.round); }, pick: pick, calling: calling, scene: function () { return W.dreamScene; } };
  addEventListener("message", function (e) { if (e.source === fr.contentWindow && e.data && e.data.dream === "ready" && !W) ready().catch(function (x) { console.error("v6 준비 실패", x); }); });
  fr.src = "../scene/dream_block_dt.html?r=1220w#embed&world=pure&growth=0.3&level=1&time=day&genesis=0&slimes=0&fruit=0&pets=0&character=none&intro=0&look=old&homeZoom=0.42&sky=lilac&nobuild";
})();
