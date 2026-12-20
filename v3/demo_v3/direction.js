// Dream Tree v3 시험판 — v5 "현실 목표와 방향 점검, 다시 시작하기" 화면 (docs/DreamTree_Gameplay_v5_KO.md, 사용자 2026-12-20).
// 글은 direction_data.js, 규칙은 logic.js(시험 있음), 조정값은 config.js 의 DIRECTION 한 곳.
// - 퀘스트 맨 위: 메인 퀘스트(E05) · 보스전(E06) · 오늘 시간을 내기로 한 일(E07). 그 아래 기초 수련 · 추가 퀘스트는 screens.js.
// - 방향 대화 네 단계: 퀘스트나 하루 돌아보기의 작은 제안으로 시작한다. 다른 화면을 막지 않고 언제든 닫는다. "방향 돌아보기"로 직접 열 수도 있다.
// - 며칠(awayDays) 쉬었다 돌아온 날: 환영 대화만 한 번. 그날은 방향 질문을 띄우지 않는다.
// 기록은 말을 걸 시점을 정하는 데만 쓴다. 판단은 플레이어가 한다. 보상 · 벌점 · 경험치 · 능력치 · 나무는 건드리지 않는다.
// v5.2 (사용자 2026-12-20): 단추 이름 · 방향 확인 짧은 문구 · 하루 3개 상한과 하나 바꾸기 · 다시 시작하기. v5.2 글은 언어 리소스 ui_text.js(TX).
(function () {
  var G = window.DT_LOGIC, CFG = window.DT_CFG, ST = window.DT_STORE, UI = window.DT_UI, el = UI.el, TD = window.DT_TALK_DATA, DD = window.DT_DIR_DATA, GL = DD.glue, TK = window.DT_TALK, TXT = window.DT_TEXT, TX = TXT.t, K = {};
  function S() { return ST.state; }
  function act(fn) { try { return ST.act(fn); } catch (e) { UI.toast("저장하지 못했어. 다시 한번 해 볼래?"); return null; } }
  function blur() { var a = document.activeElement; if (a && a.blur) a.blur(); }
  function fill(t, p) { return t.replace(/\{(\w+)\}/g, function (m, k) { return p[k]; }); }
  function speech(lines) { return (lines || []).map(function (t, i) { return el("p", { class: "tq-say" + (i ? "" : " first"), text: t }); }); }
  function btns(list, col) { var r = el("div", { class: "tq-btns" + (col ? " col" : "") }); list.forEach(function (b) { if (b) r.appendChild(el("button", { class: "btn" + (b[2] ? "" : " g"), text: b[0], onclick: b[1] })); }); return r; }
  function area(ph, rows) { var t = el("textarea", { class: "field tq-in", rows: String(rows || 3), maxlength: "600", placeholder: ph || "" }); t.style.minHeight = "72px"; return t; }
  function note(id, q, a) { if (String(a || "").trim()) act(function (s, now) { G.addNote(s, id, q, a, now); return 1; }); }
  function dayName(d) { var n = G.dayDiff(d, S().day); return n === 0 ? GL.today : n === 1 ? GL.yesterday : fill(GL.daysAgo, { n: n }); }
  var STATES = ["done", "prog", "miss", "later"];
  function stName(st) { return STATES.indexOf(st) >= 0 ? TX("st." + st) : ""; }
  function done() { UI.back(); if (!document.body.classList.contains("sheet")) UI.open("quest"); }       // 고른 일이 보이는 퀘스트 화면으로

  /* 오늘 목록에 넣기 — '오늘 해 볼래' · '다시 시작하기' 가 함께 쓴다 (v5.2 4장).
     같은 행동이면 새로 만들지 않고 그 항목을 연다(퀘스트 화면에서 그 줄을 잠깐 밝힌다). 하루 3개가 차 있으면 하나를 바꿀지 묻는다.
     [그대로 둘래] 는 목록을 그대로 두고 닫는다. 바꾼 항목은 지우지 않고 오늘 목록에서만 내린다(기록은 남는다, logic.js replaceAct). */
  var flashId = null;
  function addToday(text, id, after) {
    var before = (G.todayActs(S()) || { list: [] }).list.map(function (x) { return x.id; }), r;
    try { r = ST.act(function (s2, t) { return G.addAct(s2, text, t, id); }); }
    catch (e) { if (e.code === "ACT_FULL") return swapAsk(text, id, after); UI.toast("저장하지 못했어. 다시 한번 해 볼래?"); return; }
    if (!r) return;
    flashId = r.id;
    after(before.indexOf(r.id) < 0);
  }
  function swapAsk(text, id, after) {
    var list = G.todayActs(S()).list, m = el("div", { class: "modal" }), box = el("div", { class: "box glass sh dr-swap" });
    function close() { m.remove(); }
    function pickStep() {                          // 바꿀 일을 고른다. 고르지 않고 닫으면 그대로다
      box.textContent = "";
      box.appendChild(el("p", { class: "tq-say first", text: TX("swapPick") }));
      list.forEach(function (x) {
        box.appendChild(el("button", { class: "dr-pick", onclick: function () {
          var r = act(function (s2, t) { return G.replaceAct(s2, x.id, text, t, id); }); close(); if (r) { flashId = r.id; after(true); } } },
          el("b", { text: x.text }), x.st ? el("small", { text: stName(x.st) }) : null));
      });
      box.appendChild(btns([[TX("btn.keep"), close]]));
    }
    box.appendChild(el("p", { class: "tq-say first", text: TXT.full(list.length) }));
    box.appendChild(btns([[TX("btn.swap"), pickStep, true], [TX("btn.keep"), close]]));
    m.appendChild(box); document.body.appendChild(m);
  }
  function added(isNew) { if (isNew) UI.toast(TX("added")); done(); }

  // ================= 오늘 시간을 내기로 한 일 =================
  K.actsCard = function (s, lead) {
    var a = G.todayActs(s); if (!a) return null;
    var card = el("div", { class: "card glass sh", style: "margin-bottom:10px" }, el("div", { class: "tq-cap", text: DD.label.acts }));
    if (lead && !a.list.some(function (x) { return x.st; }) && a.list.some(function (x) { return x.from === "plan"; })) card.appendChild(el("div", { class: "tq-m", style: "margin:0 0 6px", text: DD.morning }));
    a.list.forEach(function (x, i) {
      card.appendChild(el("button", { class: "chip dr-act" + (x.did ? " ok" : "") + (flashId === x.id ? " flash" : ""), text: (x.did ? "✓ " : "□ ") + x.text + (x.st && !x.did ? " · " + stName(x.st) : ""),
        onclick: function () { act(function (s2, t) { return G.setDid(s2, i, !x.did, t); }); UI.rerender(true); if (!x.did && TK) TK.actChecked(); } }));
    });
    flashId = null;
    return card;
  };
  function pickOne(s) {            // 계획이 없는 날: 빈 목록을 실패로 보이지 않고, 오늘 바로 시작할 일 하나를 고르게 한다
    var inp = el("input", { class: "field", maxlength: "40", style: "margin-top:10px", "aria-label": DD.label.acts });
    function put() { var v = inp.value.trim(); if (!v) return; blur(); addToday(v, null, function (isNew) { if (isNew) UI.toast(TX("added")); UI.rerender(true); }); }
    return el("div", { class: "card glass sh", style: "margin-bottom:10px" }, el("div", { class: "tq-cap", text: DD.label.acts }), el("div", { class: "tq-m", style: "margin:0", text: DD.pickOne }), inp,
      btns([G.openActs(s).length ? [DD.label.resume, function () { UI.open("dir", "cont"); }] : null, [TX("btn.today"), put, true]]));
  }
  // 퀘스트 맨 위: 내가 어디로 가고 있고(메인 퀘스트 · 보스전), 오늘 뭘 하면 되는지
  K.questTop = function (body, s) {
    var plan = s.plan || {};
    function line(label, text, empty, id) {
      return el("button", { class: "dr-goal", onclick: function () { UI.open(text ? "goal" : "talkq", text ? undefined : id + ":one"); } },
        el("b", { text: label }), el("span", { class: text ? "" : "dim", text: text || empty }));
    }
    body.appendChild(el("div", { class: "card glass sh", style: "margin-bottom:10px" }, line(DD.label.main, plan.year, GL.mainEmpty, "E05"), line(DD.label.boss, plan.month, GL.bossEmpty, "E06"),
      el("div", { class: "dr-chips" }, el("button", { class: "chip", text: DD.label.resume, onclick: function () { UI.open("dir", "where"); } }), el("button", { class: "chip", text: DD.label.look, onclick: function () { UI.open("dir", "1"); } }))));
    var sug = K.suggest(s); if (sug) body.appendChild(sug);
    body.appendChild(K.actsCard(s, true) || pickOne(s));
  };

  // ================= 작은 제안 (하루 한 번 이내, 같은 근거로 다시 묻지 않는다) =================
  K.suggest = function (s) {
    if (document.querySelector(".modal")) return null;        // 다른 대화(D02 · 수면 · 나무 대화)가 떠 있으면 같이 띄우지 않는다. 다음에 화면에 들어올 때까지 미룬다
    var p = G.dirSuggest(s); if (!p) return null;
    if (!(s.dir && s.dir.offer && s.dir.offer.day === s.day)) { G.dirOffer(s, p, ST.now()); ST.save(); }     // 건넨 것으로 적는다(화면만 다시 그릴 뿐 다른 값은 그대로)
    var close = function (ans) { act(function (s2, t) { G.dirClose(s2, ans, t); return 1; }); },
      skip = [TX("btn.skip"), function () { close("skip"); UI.rerender(true); }], talk = [TX("btn.talk"), function () { UI.open("dir", "1"); }, true];
    function card(kids, list) { var c = el("div", { class: "card glass sh dr-sug" }); kids.forEach(function (k) { if (k) c.appendChild(k); }); c.appendChild(btns(list)); return c; }
    function say(t) { return el("p", { class: "tq-say first", text: t }); }
    // v5.2: 아래 세 장면은 짧은 문구 하나만(같은 뜻의 사실 안내를 덧붙이지 않는다). 감지 조건 · 중복 방지는 v5 그대로(logic.js)
    if (p.sig === "miss") return card([say(TX("dir.miss"))], [talk, skip]);
    if (p.sig === "post") { var id = p.key.split(":")[1], t = ""; Object.keys(s.days).forEach(function (d) { (s.days[d].acts || []).forEach(function (a) { if (a.id === id) t = a.text; }); });
      return card([t ? el("div", { class: "tq-cap dr-subj", text: t }) : null, say(TX("dir.post"))], [talk, skip]); }      // ‘이 일’이 무엇인지만 보인다
    if (p.sig === "basic") return card([say(TX("dir.basic"))], [[GL.had, function () { close("had"); UI.open("dir", "prog"); }, true], [GL.notYet, function () { UI.open("dir", "1"); }], skip]);
    return card([say(DD.s1.lines[0]), el("p", { class: "tq-m", style: "margin-top:0", text: fill(GL.fact.avoid, { n: p.key.split(":")[1].split(",").length }) })], [talk, skip]);   // 스스로 고른 '피하고 싶은 하루'(v5 안내 그대로)
  };

  // ================= 그때 쓴 이야기 =================
  function readCards(body, s) {
    var t = G.talkOf(s), plan = s.plan || {}, R = DD.read, any = false;
    function sec(title, rows, fold) {
      rows = rows.filter(function (r) { return r; }); if (!rows.length) return; any = true;
      var card = el("div", { class: "card glass sh" }, el("div", { class: "tq-cap", text: title })), box = el("div");
      rows.forEach(function (r) { box.appendChild(el("div", { class: "tq-rec" }, r[0] ? el("small", { text: r[0] }) : null, el("div", { text: r[1] }))); });
      if (fold) { box.hidden = true; var b = el("button", { class: "chip", text: GL.open, onclick: function () { box.hidden = false; b.remove(); } }); card.appendChild(b); }     // 원할 때만 펼친다
      card.appendChild(box); body.appendChild(card);
    }
    body.appendChild(el("div", { class: "h2 sh" }, el("span", { text: R.title })));
    sec(R.want, [t.line.E04 && ["", t.line.E04], t.a.M12 && ["", t.a.M12.text]]);
    sec(R.avoid, [t.line.E03 && ["", t.line.E03], t.a.M05 && ["", t.a.M05.text]], true);
    sec(R.goal, [plan.year && [DD.label.main, plan.year], plan.month && [DD.label.boss, plan.month]]);
    var w = G.lastWork(s); sec(R.last, [w && [UI.dayLabel(w.day) + (w.st ? " · " + stName(w.st) : ""), w.text + (w.note ? "\n" + w.note : "")]]);
    return any;
  }
  function hasStory(s) { var t = G.talkOf(s), p = s.plan || {}; return !!(t.line.E04 || t.a.M12 || t.line.E03 || t.a.M05 || p.year || p.month); }
  function progForm(card) {            // 미기록 진전을 뒤늦게 남긴다 (지난 날도 된다)
    var s = S(), ta = area(), pick = 1, row = el("div", { class: "dr-chips" });
    function draw() { row.textContent = ""; for (var i = 0; i < CFG.DIRECTION.gapDays; i++) (function (n) { row.appendChild(el("button", { class: "chip" + (n === pick ? " ok" : ""), text: dayName(G.addDays(s.day, -n)), onclick: function () { pick = n; draw(); } })); })(i); }
    draw();
    card.appendChild(el("p", { class: "tq-say first", text: GL.progAsk })); card.appendChild(ta); card.appendChild(el("div", { class: "note", style: "margin-top:10px", text: GL.progWhen })); card.appendChild(row);
    card.appendChild(btns([[DD.s4.stop, UI.back], [GL.keepProg, function () { var v = ta.value.trim(); if (!v) return; blur(); if (act(function (s2, t) { return G.addProgress(s2, G.addDays(s2.day, -pick), v, t); }) != null) UI.back(); }, true]]));
  }

  // ================= 방향 대화 (네 단계) · 다시 시작하기 =================
  UI.screen("dir", { title: function (arg) { return /^(where|cont|fresh|read:w)$/.test(arg || "") ? DD.label.resume : DD.label.look; }, draw: function (body, arg) {
    var s = S(), card = el("div", { class: "card glass sh" }), go = function (x) { return function () { UI.replace("dir", x); }; }, ta;
    function answer(ans, next) { return function () { act(function (s2, t) { G.dirClose(s2, ans, t); return 1; }); if (next) UI.replace("dir", next); else UI.back(); }; }
    if (arg === "1") {                          // 1단계 · 요즘 네 플레이는 어때?
      speech(DD.s1.lines).forEach(function (p) { card.appendChild(p); });
      card.appendChild(btns([[DD.s1.yes, answer("closer", "1yes"), true], [DD.s1.unsure, answer("unsure", "2")], [DD.s1.far, answer("far", "2")], [DD.s1.skip, answer("skip")]], true));
    } else if (arg === "1yes") {                // 답을 존중하고 끝낸다. 기록은 선택
      ta = area(); card.appendChild(el("p", { class: "tq-say first", text: DD.s1.yesLine })); card.appendChild(ta);
      card.appendChild(btns([[DD.s4.stop, UI.back], [GL.keepDiary, function () { blur(); note("DIR1", DD.s1.yesLine, ta.value); UI.back(); }, true]]));
    } else if (arg === "2") {                   // 2단계 · 처음 마음 다시 보기
      if (hasStory(s)) { speech(DD.s2.lines).forEach(function (p) { card.appendChild(p); }); card.appendChild(btns([[DD.s2.read, go("read:3"), true], [DD.s2.now, go("3")], [DD.s2.later, UI.back]], true)); }
      else { ta = area(); card.appendChild(el("p", { class: "tq-say first", text: DD.s2.none })); card.appendChild(ta);
        card.appendChild(btns([[DD.s2.later, UI.back], [GL.next, function () { blur(); note("DIRN", DD.s2.none, ta.value); UI.replace("dir", "3"); }, true]])); }
    } else if (arg === "read:3" || arg === "read:w") {
      readCards(body, s);
      body.appendChild(btns([arg === "read:3" ? [DD.s2.now, go("3"), true] : [GL.next, go("where"), true]]));
      return;
    } else if (arg === "3") {                   // 3단계 · 지금 마음 확인하기
      speech(DD.s3.lines).forEach(function (p) { card.appendChild(p); });
      var next = { changed: null, rest: "3rest", lost: "4:lost", distracted: "3dist", restart: "4", unsure: "3unsure" };
      card.appendChild(btns(DD.s3.answers.map(function (a) { return [a[1], function () { act(function (s2, t) { G.dirClose(s2, a[0], t); return 1; }); if (a[0] === "changed") UI.replace("goal"); else UI.replace("dir", next[a[0]]); }]; }), true));
    } else if (arg === "3rest") {               // 자동 REST 처리도 재개 강요도 없다
      card.appendChild(el("p", { class: "tq-say first", text: DD.s3.restLine })); card.appendChild(btns([[DD.s4.stop, UI.back, true]]));
    } else if (arg === "3dist") {
      card.appendChild(el("p", { class: "tq-say first", text: DD.s3.distractedLine })); card.appendChild(btns([[DD.s4.stop, UI.back], [GL.pick, go("4"), true]]));
    } else if (arg === "3unsure") {             // 정하지 않고 닫거나 일기장에 마음을 남긴다
      ta = area(); card.appendChild(el("p", { class: "tq-say first", text: DD.s3.answers[5][1] })); card.appendChild(ta);
      card.appendChild(btns([[DD.s4.stop, UI.back], [GL.keepDiary, function () { blur(); note("DIR3", DD.s3.lines.join(" "), ta.value); UI.back(); }, true]]));
    } else if (arg === "4" || arg === "4:lost") {   // 4단계 · 오늘의 작은 행동 하나
      if (arg === "4:lost") { var w = G.lastWork(s), o = G.openActs(s, 30, 1)[0], rows = el("div", { class: "card glass sh" }, el("div", { class: "tq-cap", text: GL.lostHead }));
        if (o || w) rows.appendChild(el("div", { class: "tq-rec" }, el("small", { text: DD.read.last }), el("div", { text: (o || w).text + ((o || w).note ? "\n" + (o || w).note : "") })));
        if ((s.plan || {}).month) rows.appendChild(el("div", { class: "tq-rec" }, el("small", { text: DD.label.boss }), el("div", { text: s.plan.month })));
        body.appendChild(rows); }
      speech(DD.s4.lines).forEach(function (p) { card.appendChild(p); });
      card.appendChild(btns([[DD.s4.cont, go("cont"), true], [DD.s4.fresh, go("fresh")], [DD.s4.stop, UI.back]], true));
    } else if (arg === "where") {               // 다시 시작할 지점
      card.appendChild(el("p", { class: "tq-say first", text: DD.back.where })); card.appendChild(btns([[DD.back.cont, go("cont"), true], [DD.back.fresh, go("fresh")]], true));
    } else if (arg === "cont") {                // 지난번 일 이어서 하기: 직접 고른 일만 오늘 목록에 넣는다. 지난 미완료 전체를 넘기지 않는다
      var list = G.openActs(s);
      card.appendChild(el("p", { class: "tq-say first", text: list.length ? DD.s4.cont : GL.noOpen }));
      list.forEach(function (x) {                // 멈춰 둔 일마다 [다시 시작하기]. 지난 기록(결과 · 메모)은 그대로 두고 오늘 목록에만 넣는다
        card.appendChild(el("div", { class: "dr-res" },
          el("div", { class: "dr-rest" }, el("b", { text: x.text }), el("small", { text: UI.dayLabel(x.day) + (x.st ? " · " + stName(x.st) : "") + (x.note ? " · " + x.note : "") })),
          el("button", { class: "btn g dr-resb", text: TX("btn.resume"), onclick: function () { addToday(x.text, x.id, added); } })));
      });
      card.appendChild(btns([[DD.s4.stop, UI.back], [DD.s4.fresh, go("fresh"), !list.length]]));
    } else if (arg === "fresh") {               // 새로 한 가지 정하기
      var inp = el("input", { class: "field", maxlength: "40", style: "margin-top:10px" });
      card.appendChild(el("p", { class: "tq-say first", text: DD.s4.lines[1] })); card.appendChild(inp);
      card.appendChild(btns([[DD.s4.stop, UI.back], [TX("btn.today"), function () { var v = inp.value.trim(); if (!v) return; blur(); addToday(v, null, added); }, true]]));
    } else if (arg === "prog") progForm(card);
    body.appendChild(card);
  } });
  K.open = function (step) { UI.open("dir", step || "1"); };

  // ================= 며칠 쉬었다 돌아왔을 때 =================
  var touched = 0;
  K.touch = function () {                       // 접속 표시 (화면이 보일 때만, 10분에 한 번)
    var now = ST.now(); if (!ST.state || document.hidden || now - touched < 600000) return;
    touched = now; ST.act(function (s) { G.touchOpen(s, now); });
  };
  K.backToday = function () { var b = ST.state && ST.state.dir && ST.state.dir.back; return !!(b && b.day === ST.state.day); };
  function tickBack() {
    K.touch();
    var s = S(), b = s && s.dir && s.dir.back; if (!b || b.seen || b.day !== s.day || !TK || !TK.worldFree()) return;   // 다른 대화가 열려 있으면 기다린다. 그날이 지나면 띄우지 않는다(쌓지 않는다)
    ST.act(function (s2, t) { G.backSeen(s2, t); });
    TK.say({ lines: [TX("dir.back"), DD.back.more], buttons: [[DD.back.rest, null], [DD.back.go, function () { UI.open("dir", "where"); }], [DD.back.read, function () { UI.open("dir", "read:w"); }, true]] });   // 쉬어 가기 = 닫기. 강제 REST 없음
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { touched = 0; } });
  setInterval(function () { try { tickBack(); } catch (e) { console.error(e); } }, 5000);

  // ================= 하루 돌아보기: 오늘 한 일 먼저 =================
  // 이미 적어 둔 결과나 메모는 다시 묻지 않는다. 모르는 일만 "어디까지 왔어?"를 선택형으로 묻는다. 필수 항목은 없다.
  var memoOpen = {};
  K.reviewActs = function (body, s, carry) {
    var a = G.todayActs(s); if (!a) return;
    var card = el("div", { class: "card glass sh" }, el("div", { class: "tq-cap", text: DD.label.acts })), D = s.days[s.day] || {}, wrote = (D.talk || []).some(function (x) { return x.id === "DONE"; });
    if (a.list.some(function (x) { return !x.st; })) card.appendChild(el("div", { class: "tq-m", style: "margin:0 0 4px", text: DD.where }));
    a.list.forEach(function (x) {
      var box = el("div", { class: "dr-row" }, el("div", { class: "dr-rowt", text: x.text })), chips = el("div", { class: "dr-chips" });
      function set(st) { act(function (s2, t) { return G.setAct(s2, x.id, st, t); }); UI.rerender(true); }
      if (!x.st) STATES.forEach(function (st) { chips.appendChild(el("button", { class: "chip", text: stName(st), onclick: function () { set(st); } })); });
      else chips.appendChild(el("button", { class: "chip ok", text: stName(x.st), onclick: function () { set(null); } }));
      if (x.st !== "done" && carry) { var on = carry.has(x.id); chips.appendChild(el("button", { class: "chip" + (on ? " ok" : ""), text: on ? TX("btn.tomorrowOn") : TX("btn.tomorrow"), onclick: function () { carry.toggle(x); UI.rerender(true); } })); }
      box.appendChild(chips);
      if (x.note) box.appendChild(el("div", { class: "tq-rec", style: "margin-top:6px" }, el("div", { text: x.note })));
      else if (x.st === "done" ? !wrote : (x.st === "prog" || x.st === "miss")) {      // 선택 메모: 누를 때만 펼친다(필수 항목을 늘리지 않는다)
        if (!memoOpen[x.id]) chips.appendChild(el("button", { class: "chip", text: TX("btn.memo"), onclick: function () { memoOpen[x.id] = 1; UI.rerender(true); } }));
        else {
          var inp = el("input", { class: "field dr-memo", maxlength: "200", "aria-label": TX("btn.memo") });
          inp.addEventListener("change", function () { var v = inp.value.trim(); if (v) act(function (s2, t) { return G.setActNote(s2, x.id, v, t); }); });
          box.appendChild(el("div", { class: "tq-m", style: "margin:8px 0 0", text: x.st === "done" ? TX("memoDone") : TX("memoPaused") })); box.appendChild(inp);
        }
      }
      card.appendChild(box);
    });
    body.appendChild(card);
  };
  // 결과 공백: 자동 질문은 없다. 회고에서 미기록 진전을 남길 선택지만 준다
  K.gapOption = function (s) { return G.signals(s).gap ? el("button", { class: "chip", style: "margin:0 0 12px 4px", text: GL.progBtn, onclick: function () { UI.open("dir", "prog"); } }) : null; };

  // ================= 성장 목표: 목표와 이어진 기초 수련 · 목표를 고칠 때 =================
  K.basicsCard = function (s) {
    if (!s.goal) return null;
    var row = el("div", { class: "dr-chips" }), cur = s.goal.basics || [];
    CFG.BASIC.forEach(function (b) { var on = cur.indexOf(b.id) >= 0; row.appendChild(el("button", { class: "chip" + (on ? " ok" : ""), text: b.name, onclick: function () {
      var nx = on ? cur.filter(function (x) { return x !== b.id; }) : cur.concat([b.id]); act(function (s2, t) { return G.setGoalBasics(s2, nx, t); }); UI.rerender(true); } })); });
    return el("div", { class: "card glass sh" }, el("div", { class: "tq-cap", text: GL.basics }), el("div", { class: "note", style: "margin-bottom:8px;font-size:12.5px;line-height:1.55", text: GL.basicsNote }), row);
  };
  K.askGoal = function (cb) {          // 문구만 다듬었는지 새 목표인지는 플레이어가 정한다
    var m = el("div", { class: "modal" }), box = el("div", { class: "box glass sh" });
    box.appendChild(el("p", { class: "tq-say first", text: GL.goalAsk }));
    box.appendChild(btns([[GL.goalSame, function () { m.remove(); cb(false); }, true], [GL.goalNew, function () { m.remove(); cb(true); }]], true));
    m.appendChild(box); document.body.appendChild(m);
  };

  K.qa = { swapAsk: swapAsk };          // 확인용(화면 점검 스크립트가 3개 초과 질문을 바로 띄운다)
  window.DT_DIR = K;
})();
