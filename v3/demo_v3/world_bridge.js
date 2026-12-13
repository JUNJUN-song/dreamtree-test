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
  function onTree() { var n = 0; view.fruits.forEach(function (f) { if (f.phase === "grow") n++; }); return n; }

  // 안쪽 창(기존 앱)이 읽어 가는 값
  window.DT_V3_HOST = {
    level: levelNow,
    onTree: function () { return up ? onTree() : null; },
    takeGift: function () { var g = gifts; gifts = 0; return g; },
    mounted: function () { document.body.classList.remove("boot"); },          // 시작 흐름이 끝나고 세계가 놓였다: 이제 위의 UI를 보인다
    sceneReady: function () { sentTree = -1; var I = live(); if (I && opt.fps === 30) I.post({ fps: 30 }); flush(); }   // 30을 고른 때만 넘긴다(그 밖에는 기존 세계의 기본값 그대로)
  };

  function flush() {
    var I = live(); if (!I) return;
    var n = onTree(); if (n !== sentTree) { sentTree = n; I.fruit(n); }
    if (gifts > 0 && !I.swapping()) { I.post({ gift: gifts }); gifts = 0; }
    view.fruits.forEach(function (f) {                                          // 다 익어 떨어진 열매: 기존 세계의 먹으러 가기 → 잠시 뒤 P
      if (f.phase !== "ground" || eating[f.id]) return;
      eating[f.id] = 1; I.post({ petEat: 1 });
      setTimeout(function () { delete eating[f.id]; if (onEat) onEat(f.id); }, EAT_MS);
    });
  }

  W.init = function (node, o) {
    onEat = o && o.onEat; fr = node; up = true;
    document.body.classList.add("boot");
    fr.src = "../app/v3_world.html?v=10" + (/[?&]dev=1/.test(location.search) ? "&dev=1" : "");   // 판 번호: 고친 뒤에 예전 파일이 남아 보이지 않게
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
