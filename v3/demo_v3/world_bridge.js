// Dream Tree v3 시험판 — 기존 드림트리의 세계에 새 UI를 얹는 연결부.
// 사용자 2026-12-13: "기존 드림트리의 세계관에 지금 새롭게 만들고 있는 UI나 미션의 적용방식, 다이어리 적용방식을 넣으라".
// - 세계는 기존 앱 그대로다: app/v3_world.html (기존 앱 + 세계만 보여 주는 틀 app/shell_world.js)을 화면 가득 품는다.
//   시작 흐름(오프닝 · 태어난 날 등록 · 설문), 사주 → 나무 · 섬 · 하늘, Core 값은 모두 그 안에서 기존대로 돈다.
// - 이 파일은 데모 v3의 세계(world.js)가 내던 것과 같은 창구(DT_WORLD)를 낸다. ui.js · screens.js · diary.js 는 고치지 않고 그대로 쓴다.
// - 세계로 넘기는 값은 셋: 레벨(나무 · 섬의 크기), 나무에 달린 열매 수, 나무로 날아가는 빛의 수. 떨어진 열매는 기존 세계의 "먹으러 가기" 연출을 부른다.
// - 넘기지 않는 값: 운세 모의값과 오오라(기존 세계가 Core의 오늘의 공명으로 직접 그린다), 펜던트 · 열매 색(기존 장면에 받는 자리가 없다), 시험용 시계.
(function () {
  var W = {}, fr = null, view = { level: 0, fruits: [] }, opt = { fps: 0 }, onEat = null, gifts = 0, sentLevel = 0, sentTree = -1, eating = {}, up = false;
  var EAT_MS = 7000;                              // 먹으러 가는 연출을 부르고 P를 더하기까지 (화면 연출 시간에 맞춘 값, 규칙 아님)

  function inner() { try { return fr && fr.contentWindow && fr.contentWindow.DT_WORLD_ONLY || null; } catch (e) { return null; } }
  function live() { var I = inner(); return I && I.ready() ? I : null; }
  function levelNow() { var ST = window.DT_STORE, G = window.DT_LOGIC; if (view.level) return view.level; try { return ST && ST.state ? G.levelOf(ST.state.exp) : 0; } catch (e) { return 0; } }
  // 열매는 퀘스트를 끝낸 그 자리에서 바로 나무에 달리고, 세계 화면에서 적어도 SHOW_MS 동안 달린 모습을 보인 뒤에 떨어진다
  // (사용자 2026-12-13: "나무에 열매가 열려야 함. 즉각적으로"). 기록 화면을 오래 보다 돌아와도 열매가 이미 사라져 있지 않다. 화면 연출 값이고 규칙(완숙 시간 · P)은 그대로다.
  var SHOW_MS = 12000, seenMs = {}, seenAt = 0;
  function held(f) { return f.phase === "ground" && (seenMs[f.id] || 0) < SHOW_MS; }
  function onTree() { var n = 0; view.fruits.forEach(function (f) { if (f.phase === "grow" || held(f)) n++; }); return n; }
  function watch() {
    var t = Date.now(), dt = Math.min(1500, t - (seenAt || t)), B = document.body.classList; seenAt = t;
    if (!live() || B.contains("boot") || B.contains("menu") || B.contains("sheet") || document.hidden) return;
    view.fruits.forEach(function (f) { if (f.phase === "grow" || f.phase === "ground") seenMs[f.id] = (seenMs[f.id] || 0) + dt; });
  }

  // 안쪽 창(기존 앱)이 읽어 가는 값
  window.DT_V3_HOST = {
    level: levelNow,
    onTree: function () { return up ? onTree() : null; },
    takeGift: function () { var g = gifts; gifts = 0; return g; },
    mounted: function () { document.body.classList.remove("boot"); if (window.DT_TALK) window.DT_TALK.mounted(); },   // 시작 흐름이 끝나고 세계가 놓였다: 이제 위의 UI를 보인다 (이상 연출에서 돌아온 길이면 talk.js 가 5장을 연다)
    treeTap: function () { if (window.DT_TALK) window.DT_TALK.treeTap(); },   // 세계에서 화면에 보이는 나무를 톡 눌렀다 (app/shell_world.js)
    sceneReady: function () { sentTree = -1; var I = live(); if (I && opt.fps === 30) I.post({ fps: 30 }); flush(); }   // 30을 고른 때만 넘긴다(그 밖에는 기존 세계의 기본값 그대로)
  };

  // 시스템 이상은 시작 직후가 아니라 기본 수행을 일주일 한 뒤에 온다 (사용자 2026-12-13: "기본수행을 충분히 하면 그것만으로는 안된다는 플레이의 맥락").
  // 세는 것: 기본 퀘스트를 하나라도 수행(PERFECT · A STEP)한 날. 메뉴나 기록 화면을 닫고 세계를 보고 있을 때 안쪽 창의 흐름을 부른다. 한 번 수락하면 다시 오지 않는다.
  function basicDays() {
    var ST = window.DT_STORE, G = window.DT_LOGIC, CFG = window.DT_CFG, S = ST && ST.state, n = 0;
    if (!S || !S.days) return 0;
    Object.keys(S.days).forEach(function (day) {
      if (day === S.day) return;                                                // 끝난 날만 센다: 오늘 수행해도 이상은 다음 날에 온다 (사용자 2026-12-20: "오늘 탐색, 내일 통합")
      var q = S.days[day].q || {};
      if (CFG.BASIC.some(function (b) { var r = G.result(b, q[b.id] || null); return r === "PERFECT" || r === "ASTEP"; })) n++;
    });
    return n;
  }
  function story() {
    var F = null, B = document.body.classList; try { F = fr.contentWindow.DT_V3_FLOW; } catch (e) { F = null; }
    if (!F || B.contains("boot") || B.contains("menu") || B.contains("sheet") || document.querySelector(".modal")) return;
    if (F.accepted() && window.DT_STORE.state && !window.DT_STORE.state.mainQuest) window.DT_STORE.act(function (S) { S.mainQuest = true; });   // 수락하면 일일 행동 칸이 열린다 (logic.slotsAt)
    /* v4 (사용자 2026-12-20, 질문·화면 문구 통합본 v4 "첫 회고를 여는 저녁 | 하루 돌아보기 → SYSTEM ERROR → 성장 목표"):
       이상 연출은 날짜를 세어 저절로 오지 않는다. 처음 하루 돌아보기를 열 때 talk.js 가 W.systemError() 를 부른다. (이전: 기본 수행 mainQuestAfterDays 일 뒤) */
  }
  W.systemError = function () {
    var F = null; try { F = fr.contentWindow.DT_V3_FLOW; } catch (e) { F = null; }
    if (!F || F.accepted() || F.step() !== "home" || !F.error()) return false;
    document.body.classList.add("boot");                                        // 위의 UI를 거두고 안쪽 창의 이상 화면을 보인다. 수락 뒤 세계가 다시 놓이면 mounted() 가 되돌린다
    return true;
  };
  W.basicDays = basicDays;

  function flush() {
    var I = live(); if (!I) return;
    story(); watch();
    var n = onTree(); if (n !== sentTree) { sentTree = n; I.fruit(n); }
    if (gifts > 0 && !I.swapping()) { I.post({ gift: gifts }); gifts = 0; }
    view.fruits.forEach(function (f) {                                          // 다 익어 떨어진 열매: 기존 세계의 먹으러 가기 → 잠시 뒤 P
      if (f.phase !== "ground" || held(f) || eating[f.id]) return;
      eating[f.id] = 1; I.post({ petEat: 1 });
      setTimeout(function () { delete eating[f.id]; if (onEat) onEat(f.id); }, EAT_MS);
    });
  }

  W.init = function (node, o) {
    onEat = o && o.onEat; fr = node; up = true;
    document.body.classList.add("boot");
    if (/[?&]restart=1/.test(location.search)) {                                // 시험용: 주소 끝에 ?restart=1 → 이 기기의 시험판 저장을 지우고 오프닝부터 다시 본다
      try { var ks = []; for (var i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i));
        ks.forEach(function (k) { if (/^dreamtree\.v[13]\./.test(k) && k !== "dreamtree.v1.lang") localStorage.removeItem(k); });
        window.DT_STORE.reset(); history.replaceState(null, "", location.pathname); } catch (e) { /* 저장을 못 쓰는 기기: 그대로 연다 */ }
    }
    fr.src = "../app/v3_world.html?v=34" + (/[?&]dev=1/.test(location.search) ? "&dev=1" : "");   // 판 번호: 고친 뒤에 예전 파일이 남아 보이지 않게
    setInterval(flush, 1000);
  };
  W.setOptions = function (o) { var f = +o.fps === 30 ? 30 : 60, first = !opt.fps; opt.fps = f; var I = live(); if (I && !first) I.post({ fps: f }); };
  W.set = function (v) {
    for (var k in v) view[k] = v[k];
    var I = inner();
    if (I && view.level !== sentLevel) { sentLevel = view.level; I.sync(); }    // 레벨이 바뀌면 기존 앱과 같이 장면을 새로 연다(레벨업 방출파는 기존 연결이 낸다)
    flush();
  };
  W.resetView = function () { };
  W.burstTree = function () { gifts++; flush(); };                              // 퀘스트 PERFECT · 레벨업: 기존 세계의 "기록의 빛이 나무로"
  W.stats = function () { var I = live(), s = I ? I.info() : null; return { fps: s && s.fps || 0, calls: s && s.calls || 0, tris: s && s.triangles || 0 }; };
  W.snapshot = function (cb) { var I = live(); if (I) I.snapshot(cb); else cb(null); };
  W.fortune = function () { var I = inner(); try { return I ? I.fortune() : null; } catch (e) { return null; } };   // 오늘의 운세 카드 값 (기존 앱의 Core 읽기)
  W.frame = function () { return fr; };
  window.DT_WORLD = W;
})();
