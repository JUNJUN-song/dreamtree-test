// Dream Tree v3 시험판 — 자기성찰 대화 화면 (질문·화면 문구 통합본 v4, 사용자 2026-12-20).
// 대사는 talk_data.js(문서 그대로), 저장 규칙은 logic.js(시험 있음). 여기는 화면만 그린다.
// - 나무를 처음 눌렀을 때의 말 · 다시 왔을 때의 말
// - 성장 목표 → "내가 살고 싶은 하루" (M01~M14, 세 장). 굵은 문장 먼저, "조금 더 생각해 볼래"를 누르면 한 줄씩. 언제든 저장하고 나간다.
// - 현실 시각의 짧은 대화 (D01~D06): 세계 화면 위에 질문 하나. 세계는 계속 움직인다. 답하면 그날 일기장에, "잠깐 생각했어"는 아무것도 남기지 않는다.
// - 일기장 → 산책 질문 (W01~W03)
// - 첫 하루 돌아보기 → SYSTEM ERROR(세계의 연출 제목) → E01~E04 → 하루 돌아보기 E05~E07
// - 다음 날 세계로 돌아왔을 때의 말
// 답의 내용과 미응답은 점수 · 경험치 · 능력치에 쓰지 않는다. 답은 이 기기의 저장에만 있다.
(function () {
  var G = window.DT_LOGIC, CFG = window.DT_CFG, ST = window.DT_STORE, UI = window.DT_UI, WD = window.DT_WORLD, el = UI.el, TD = window.DT_TALK_DATA, Q = TD.Q, C = TD.COMMON, K = {};
  var EXK = "dreamtree.v3.explore";                       // 예전 시작 화면의 직접 쓰기 네 칸 (app/v3_antivision.js). 읽기만 하고 그대로 둔다
  function S() { return ST.state; }
  function T() { return G.talkOf(ST.state); }
  function act(fn) { try { return ST.act(fn); } catch (e) { UI.toast("저장하지 못했어. 다시 한번 해 볼래?"); return null; } }
  function ensure() {
    if (!ST.state || T().imported) return;
    var ex = null; try { ex = JSON.parse(localStorage.getItem(EXK)); } catch (e) { ex = null; }
    if (ex) ST.act(function (s, now) { G.importExplore(s, ex, now); });
  }
  function worldFree() { var B = document.body.classList; return !!ST.state && !B.contains("boot") && !B.contains("menu") && !B.contains("sheet") && !document.querySelector(".modal") && !document.hidden; }
  function blur() { var a = document.activeElement; if (a && a.blur) a.blur(); }
  function speech(lines) { return (lines || []).map(function (t, i) { return el("p", { class: "tq-say" + (i ? "" : " first"), text: t }); }); }
  function btns(list) {      // [[글, 함수, 주 버튼인가]]
    var r = el("div", { class: "tq-btns" });
    list.forEach(function (b) { if (b) r.appendChild(el("button", { class: "btn" + (b[2] ? "" : " g"), text: b[0], onclick: b[1] })); });
    return r;
  }

  // 질문 하나: 굵은 문장 → (더 생각해 볼래) 한 줄씩 → 입력칸 하나
  function qview(o) {
    var wrap = el("div", { class: "tq" }), more = o.more || [], shown = 0, box = el("div"), more_b = null, ta = null;
    if (o.top) wrap.appendChild(o.top);
    wrap.appendChild(el("div", { class: "tq-b", text: o.b }));
    wrap.appendChild(box);
    function reveal() { if (shown < more.length) box.appendChild(el("div", { class: "tq-m", text: more[shown++] })); if (shown >= more.length && more_b) { more_b.remove(); more_b = null; } }
    if (more.length) { more_b = el("button", { class: "chip tq-more", text: C.more, onclick: reveal }); wrap.appendChild(more_b); }
    if (o.input) { ta = el("textarea", { class: "field tq-in", rows: String(o.rows || 4), maxlength: String(o.max || 2000) }); ta.value = o.value || ""; if (o.rows && o.rows < 4) ta.style.minHeight = "64px"; wrap.appendChild(ta); }
    return { node: wrap, value: function () { return ta ? ta.value : ""; }, input: ta };
  }

  // 세계 위에 뜨는 친구의 말 (세계는 가리지 않고 계속 움직인다)
  function say(o) {
    var m = el("div", { class: "modal talk" }), box = el("div", { class: "box glass sh" }), v = null;
    function close() { m.remove(); }
    if (o.lines) speech(o.lines).forEach(function (p) { box.appendChild(p); });
    if (o.list) o.list.forEach(function (t) { box.appendChild(el("div", { class: "tq-item", text: "· " + t })); });
    if (o.b) { v = qview({ b: o.b, more: o.more, input: o.input, rows: 3 }); box.appendChild(v.node); }
    if (o.choices) { var c = el("div", { class: "tq-choices" }); o.choices.forEach(function (t) { c.appendChild(el("button", { class: "btn g", text: t, onclick: function () { close(); o.pick(t); } })); }); box.appendChild(c); }
    box.appendChild(btns((o.buttons || []).map(function (b) { return [b[0], function () { blur(); close(); if (b[1]) b[1](v ? v.value() : ""); }, b[2]]; })));
    m.appendChild(box); document.body.appendChild(m);
    return close;
  }

  // ================= 나무 =================
  function start(id) { act(function (s) { var t = G.talkOf(s); t.tree = "started"; t.treeDay = s.day; }); UI.open("talkq", id); }
  function later() { act(function (s) { var t = G.talkOf(s); if (!t.tree) t.tree = "later"; t.treeDay = s.day; }); }
  K.treeTap = function () {
    if (!worldFree()) return; ensure();
    var s = S(), t = T(), next = G.talkNext(s, TD.M), R = TD.TREE; if (!next) return;
    if (!t.tree) say({ lines: R.first, buttons: [[R.firstNo, later], [R.firstYes, function () { start(next); }, true]] });
    else if (t.treeDay !== s.day) say({ lines: R.back, buttons: [[R.backNo, later], [R.backYes, function () { start(next); }, true]] });   // 다시 찾아왔을 때: 하루에 한 번만 묻는다
  };

  // ================= 내가 살고 싶은 하루 (M01~M14) =================
  UI.screen("talk", { title: C.dayTitle, draw: function (body) {
    ensure();
    var s = S(), t = T(), next = G.talkNext(s, TD.M), n = G.talkCount(s, TD.M), R = TD.TREE;
    if (next) body.appendChild(el("div", { class: "card glass sh" }, speech(n || t.tree ? R.back : R.first),
      btns([[n || t.tree ? R.backYes : R.firstYes, function () { start(next); }, true]])));
    TD.CH.forEach(function (c) {
      body.appendChild(el("div", { class: "h2 sh" }, el("span", { text: c.id + "장 · " + c.title }), el("span", { class: "sub", text: G.talkCount(s, c.ids) + " / " + c.ids.length })));
      var card = el("div", { class: "card glass sh" });
      c.ids.forEach(function (id) {
        var seen = !!t.seen[id], can = seen || id === next, a = t.a[id];
        card.appendChild(el("button", { class: "tq-row" + (can ? "" : " off"), disabled: !can, onclick: function () { UI.open("talkq", id); } },
          el("span", { class: "tq-mark", text: seen ? (a ? "✓" : "–") : id === next ? "▸" : "" }), el("span", { class: "tq-rowt", text: Q[id].b })));
      });
      body.appendChild(card);
    });
  } });

  function chapterOf(id) { var q = Q[id]; return q && q.ch ? TD.CH[q.ch - 1] : null; }
  UI.screen("talkq", { title: function (arg) { var id = String(arg || "").split(":")[0], c = chapterOf(id); return c ? c.title : TD.EVENING.ids.indexOf(id) >= 0 ? TD.EVENING.title : (Q[id] && Q[id].short) || C.dayTitle; },
    draw: function (body, arg) {
      ensure();
      var p = String(arg).split(":"), id = p[0], one = p[1] === "one", q = Q[id], s = S(), t = T(), a = t.a[id], c = chapterOf(id);
      var ev = TD.EVENING.ids.indexOf(id) >= 0, plan = id === "E05" ? "year" : id === "E06" ? "month" : null;
      var card = el("div", { class: "card glass sh" }), top = null, val = plan ? (s.plan || {})[plan] || "" : a ? a.text : "";
      if (c && c.ids[0] === id && !one) card.appendChild(el("div", { class: "tq-intro", text: c.intro }));
      if (a && a.old) top = el("div", { class: "tq-ref", text: "예전에 네가 적어 둔 글이 있어. 그대로 둬도 되고, 지금 마음에 맞게 고쳐도 돼." });   // 기존 답은 다시 묻기 전에 먼저 보여 준다
      if (id === "M12" && t.desire) top = el("div", { class: "tq-ref" }, top ? top.textContent + "\n\n" : "", "예전에 적어 둔 ‘진짜 원하는 것’: “" + t.desire + "”");
      var v = qview({ b: q.b, more: q.more, input: true, rows: plan ? 3 : 5, max: plan ? 120 : 2000, value: val, top: top }), line = null;
      card.appendChild(v.node);
      if (q.line) {             // E03 · E04: 긴 글은 그대로 두고 한 문장은 따로 둔다
        line = el("input", { class: "field", maxlength: "120", style: "margin-top:8px" }); line.value = t.line[id] || "";
        card.appendChild(el("div", { class: "note", style: "margin-top:12px", text: "한 문장으로 (성장 목표의 ‘" + q.short + "’에 보여)" })); card.appendChild(line);
      }
      function save(stay) {
        blur();
        return act(function (s2, now) {
          if (plan) { var o = {}; o[plan] = v.value(); G.setPlan(s2, o, now); G.talkOf(s2).seen[id] = 1; }
          else G.setTalk(s2, id, v.value(), now, stay);
          if (line) G.setTalkLine(s2, id, line.value, now, stay);
          return 1;
        }) != null;
      }
      function next() {
        if (!save(false)) return;
        if (ev) { var e = TD.EVENING.ids, nx = e[e.indexOf(id) + 1];
          if (nx) return UI.replace("talkq", nx);
          act(function (s2) { G.talkOf(s2).ev = "done"; }); return UI.replace("qdetail", "REFLECT"); }       // 5장을 마치면 6장(하루 돌아보기)으로
        var m = TD.M[TD.M.indexOf(id) + 1]; if (m) UI.replace("talkq", m); else UI.back();
      }
      if (one) card.appendChild(btns([["닫기", UI.back], ["남겨 둘래", function () {
        var prev = plan ? (s.plan || {})[plan] || "" : "", nv = v.value().replace(/\s+/g, " ").trim();
        if (plan && prev && nv && nv !== prev && s.goal) return window.DT_DIR.askGoal(function (fresh) {      // v5: 문구만 다듬었는지 새 목표인지 직접 고른다. 새 목표는 이전 방향 점검 신호를 이어받지 않는다
          blur(); var o = {}; o[plan] = nv; if (act(function (s2, now) { G.setPlan(s2, o, now, fresh); G.talkOf(s2).seen[id] = 1; return 1; }) != null) UI.back(); });
        if (save(false)) UI.back(); }, true]]));
      else if (id === "M14") {
        var wk = function (keep) { blur(); if (act(function (s2, now) { G.setWeek(s2, q.b, v.value(), keep, now); return 1; }) != null) UI.back(); };
        card.appendChild(btns([[q.no, function () { wk(false); }], [q.yes, function () { wk(true); }, true]]));
      } else card.appendChild(btns([["저장하고 나가기", function () { if (save(true)) UI.back(); }], ["다음으로", next, true]]));
      body.appendChild(card);
    } });

  // ================= 현실 시각의 짧은 대화 (D01~D06) =================
  function obsList() { var st = S().settings.obs || {}, out = []; TD.D.forEach(function (id) { var on = st[id] != null ? !!st[id] : !!TD.D_DEFAULT[id]; if (on) out.push({ id: id, at: Q[id].at }); }); return out; }
  function note(id, q, a) { if (String(a || "").trim()) act(function (s, now) { G.addNote(s, id, q, a, now); return 1; }); }   // 답이 없으면 아무것도 남기지 않는다
  function twoFutures() { var t = T(); return !!((t.line.E03 || t.a.E03 || t.a.M05) && (t.line.E04 || t.a.E04 || t.a.M12)); }
  function showObs(id) {
    var q = Q[id];
    if (q.choices && twoFutures()) return say({ b: q.b, choices: q.choices, pick: function (c) { note(id, q.b, c); act(function (s, now) { G.setDirPick(s, q.choices.indexOf(c), now); return 1; }); }, buttons: [[C.think, null]] });   // v5: 고른 답(살고 싶은 · 피하고 싶은 · 모르겠어)을 그날에 적어 둔다
    var b = q.choices ? q.alt : q.b;
    say({ b: b, more: q.more, input: true, buttons: [[C.think, null], ["일기장에 남기기", function (v) { note(id, b, v); }, true]] });
  }
  K.showObs = showObs;
  function tickObs() {
    if (!worldFree()) return;
    var id = G.obsDue(S(), ST.now(), obsList()); if (!id) return;
    ST.act(function (s, now) { G.obsMark(s, id, now); });                       // 건넨 것으로 표시한다: 같은 날 다시 뜨지 않는다
    showObs(id);
  }

  // ================= 다음 날 · 세계로 돌아왔을 때 =================
  /* v5 와 겹치지 않게: "어제 네가 그려 둔 오늘이야"는 퀘스트 화면의 오늘 할 일 위에 보인다(direction.js). 여기서는 며칠(shortAwayDays 이상, 7일 미만) 쉬었다 온 날의 한마디만 건넨다.
     7일 이상이면 v5 의 환영 대화가 그 자리를 맡는다(같은 날 둘을 띄우지 않는다). */
  function tickNext() {
    var s = S(), DR = window.DT_DIR; if (DR) DR.touch();
    if (!worldFree() || (s.seen && s.seen["nx" + s.day]) || (DR && DR.backToday())) return;
    var sb = s.dir && s.dir.short; if (!sb || sb.day !== s.day) return;      // 접속 간격으로 본다(기록이 없던 날을 세지 않는다). 환영 대화 다음 날에 같은 말을 되풀이하지 않는다
    ST.act(function (s2) { s2.seen = s2.seen || {}; s2.seen["nx" + s2.day] = 1; });
    say({ lines: [TD.NEXT.away], buttons: [["조금 이따가", null], [TD.TREE.backYes, function () { UI.open("dir", "where"); }, true]] });
  }
  K.actChecked = function () {            // 오늘 시간을 내기로 한 일을 모두 마쳤을 때
    var s = S(), a = G.todayActs(s); if (!a || a.list.some(function (x) { return !x.did; }) || (s.seen && s.seen["nd" + s.day])) return;
    ST.act(function (s2) { s2.seen = s2.seen || {}; s2.seen["nd" + s2.day] = 1; });
    var m = el("div", { class: "modal" }), box = el("div", { class: "box glass sh" }), v = qview({ b: TD.NEXT.done, input: true, rows: 3 });
    box.appendChild(v.node);
    box.appendChild(btns([[C.think, function () { m.remove(); }], ["일기장에 남기기", function () { blur(); m.remove(); note("DONE", TD.NEXT.done, v.value()); }, true]]));
    m.appendChild(box); document.body.appendChild(m);
  };

  // ================= 산책 질문 (W01~W03) =================
  UI.screen("walk", { title: C.walkTitle, draw: function (body) {
    ensure();
    var s = S(), t = T(), today = (s.days[s.day] && s.days[s.day].talk) || [];
    TD.W.forEach(function (id) {
      var q = Q[id], text = q.b, top = null, had = today.filter(function (x) { return x.id === id; })[0];
      if (id === "W01") { if (t.a.M09) top = el("div", { class: "tq-ref", text: "“" + t.a.M09.text + "”" }); else text = q.alt; }   // M09에 적은 말이 있으면 질문 위에, 없으면 바꾼 문장
      var card = el("div", { class: "card glass sh" }), v = qview({ b: text, top: top }), slot = el("div");
      function openInput() {
        slot.textContent = "";
        var w = qview({ b: "", input: true, rows: 3, max: 600, value: had ? had.a : "" }); w.node.firstChild.remove();
        slot.appendChild(w.node);
        slot.appendChild(btns([["일기장에 남기기", function () { blur(); note(id, text, w.value()); if (w.value().trim()) UI.toast("오늘 일기장에 남겼어."); UI.rerender(true); }, true]]));
      }
      card.appendChild(v.node); card.appendChild(slot);
      if (had) openInput(); else slot.appendChild(el("button", { class: "chip tq-more", text: "적어 둘래", onclick: openInput }));   // 읽기만 해도 된다(입력을 요구하지 않는다)
      body.appendChild(card);
    });
  } });

  // ================= 5장 · 저녁 (SYSTEM ERROR → E01~E04) =================
  function todayRecords(s) {
    var D = s.days[s.day] || { q: {} }, out = [];
    (D.talk || []).forEach(function (x) { if (x.a) out.push({ q: x.q, a: x.a }); });
    G.questsFor(s, s.day).forEach(function (qid) { var r = D.q[qid], def = G.defOf(s, qid); if (r) r.memos.forEach(function (m) { if (m.text.trim()) out.push({ q: def.name, a: m.text }); }); });
    return out;
  }
  function goals(s) {
    var t = T(), plan = s.plan || {}, out = [];
    [[Q.M13.short, t.a.M13 && t.a.M13.text], [Q.E03.short, t.line.E03], [Q.E04.short, t.line.E04], [Q.E05.short, plan.year], [Q.E06.short, plan.month], [Q.RULE.short, t.a.RULE && t.a.RULE.text]]
      .forEach(function (r) { if (r[1]) out.push({ q: r[0], a: r[1] }); });
    return out;
  }
  function listCard(title, rows, empty) {
    var card = el("div", { class: "card glass sh" }, el("div", { class: "tq-cap", text: title }));
    if (!rows.length) card.appendChild(el("div", { class: "note", text: empty }));
    rows.forEach(function (r) { card.appendChild(el("div", { class: "tq-rec" }, el("small", { text: r.q }), el("div", { text: r.a }))); });
    return card;
  }
  UI.screen("evening", { title: TD.EVENING.title, draw: function (body, arg) {
    ensure();
    var s = S(), E = TD.EVENING, recs = todayRecords(s), nx = G.talkNext(s, E.ids) || E.ids[0];
    var talk = [E.talk, function () { UI.replace("talkq", nx); }, true];
    if (arg === "open") {       // 오늘의 답 원문과 고른 성장 목표를 나란히. 해석은 플레이어에게 맡긴다
      body.appendChild(el("div", { class: "tq-two" }, listCard("오늘 남긴 장면", recs, ""), listCard("네가 고른 방향", goals(s), "아직 적어 둔 방향이 없어. 이야기하면서 하나씩 남겨 보자.")));
      body.appendChild(btns([talk]));
      return;
    }
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "tq-err", text: E.title }), el("div", { class: "tq-cap", text: "5장 · " + E.chapter }),
      speech(recs.length ? E.intro : E.introEmpty), btns([recs.length ? [E.open, function () { UI.replace("evening", "open"); }] : null, talk])));
  } });
  function sheetsOff() { var i = 0; while (document.body.classList.contains("sheet") && i++ < 12) UI.back(); }
  function needEvening() { var t = T(); return t.ev !== "done" && t.evRest !== S().day; }
  var open0 = UI.open;
  /* v5.2 6장: 첫 하루 돌아보기에서 한 번. SYSTEM ERROR 연출(또는 이미 본 사람은 연출 없이) 뒤에 묻는다. 경과 일수 조건은 없다.
     [얘기해 볼래] → v4 저녁 회고(5장) · [건너뛰기] → 기존 하루 돌아보기. 다시 실행해도 같은 질문을 또 띄우지 않는다(ev 가 이미 열린 뒤에는 v4 의 다시 찾아왔을 때 대화). */
  function seAsk() {
    var X = window.DT_TEXT.t;
    say({ lines: [X("se")], buttons: [[X("btn.talk"), function () { open0("evening"); }, true], [X("btn.skip"), function () { act(function (s) { G.talkOf(s).evRest = s.day; }); open0("qdetail", "REFLECT"); }]] });
  }
  function startEvening() {
    var t = T(), R = TD.TREE;
    if (!t.ev) {                                                       // 첫 회고: 세계의 연출(SYSTEM ERROR → MAIN QUEST)을 먼저 본다. 이미 수락한 사람은 바로 5장
      act(function (s) { var x = G.talkOf(s); x.ev = "open"; x.pend = "ev"; });
      sheetsOff();
      if (WD.systemError && WD.systemError()) return;                 // 이어지는 곳: K.mounted (수락 뒤 세계가 다시 놓일 때)
      act(function (s) { G.talkOf(s).pend = null; });
      return seAsk();
    }
    var m = el("div", { class: "modal" }), box = el("div", { class: "box glass sh" });   // 다시 찾아왔을 때
    speech(R.back).forEach(function (p) { box.appendChild(p); });
    box.appendChild(btns([[R.backNo, function () { m.remove(); act(function (s) { G.talkOf(s).evRest = s.day; }); open0("qdetail", "REFLECT"); }], [R.backYes, function () { m.remove(); open0("evening"); }, true]]));
    m.appendChild(box); document.body.appendChild(m);
  }
  UI.open = function (name, arg) {
    if (name === "qdetail" && arg === "REFLECT" && ST.state && needEvening()) return startEvening();
    open0(name, arg);
  };
  K.mounted = function () {                 // 세계가 놓였다 (world_bridge.js). 이상 연출을 보고 돌아온 길이면 5장을 연다
    if (!ST.state || T().pend !== "ev") return;
    act(function (s) { G.talkOf(s).pend = null; });
    setTimeout(function () { if (!document.body.classList.contains("sheet")) seAsk(); }, 900);
  };

  // ================= 6장 · 하루 돌아보기 (E05~E07) — screens.js 의 퀘스트 기록 화면이 부른다 =================
  /* v5: 오늘 한 일을 먼저 보여 준다(이미 적은 결과 · 메모는 다시 묻지 않는다). E05 · E06 은 저장된 답을 보여 주고 원할 때만 고친다.
     E07 에서 내일 할 일을 정한다(하나만 정해도 된다). 쓰던 글은 화면이 다시 그려져도 남도록 draft 에 둔다. */
  var draft = null;
  K.review = function (body, s, rec, qid, day, h) {
    var DR = window.DT_DIR, DD = window.DT_DIR_DATA, plan = s.plan || {}, D = s.days[s.day] || {}, saved = D.tmNote || D.tomorrow || [], ids = D.tmIds || [];
    if (!draft || draft.day !== s.day) draft = { day: s.day, year: plan.year || "", month: plan.month || "", tm: [0, 1, 2].map(function (i) { return { text: saved[i] || "", id: saved[i] ? ids[i] || null : null }; }) };
    var carry = {
      has: function (id) { return draft.tm.some(function (x) { return x.id === id; }); },
      toggle: function (a) { var at = -1, free = -1; draft.tm.forEach(function (x, i) { if (x.id === a.id) at = i; if (free < 0 && !x.text) free = i; });
        if (at >= 0) draft.tm[at] = { text: "", id: null }; else if (free >= 0) draft.tm[free] = { text: a.text, id: a.id }; else UI.toast("내일 칸이 가득 찼어. 하나를 비우고 넣어 볼래?"); }
    };
    DR.reviewActs(body, s, carry);
    var sug = DR.suggest(s); if (sug) body.appendChild(sug);
    var gap = DR.gapOption(s); if (gap) body.appendChild(gap);
    var card = el("div", { class: "card glass sh" }, el("div", { class: "tq-intro", text: TD.REVIEW.intro }));
    function kept(id, key, label) {            // 저장된 답은 보여 주기만 한다. 비어 있으면 그 자리에서 적는다
      if (plan[key]) return { node: el("div", { class: "dr-kept" }, el("div", { class: "row", style: "justify-content:space-between" }, el("b", { text: label }), el("button", { class: "chip", text: DD.glue.edit, onclick: function () { UI.open("talkq", id + ":one"); } })), el("div", { class: "tq-val", text: plan[key] })), value: function () { return undefined; } };
      var v = qview({ b: Q[id].b, more: Q[id].more, input: true, rows: 3, max: 120, value: draft[key] });
      v.input.addEventListener("input", function () { draft[key] = v.input.value; });
      return v;
    }
    var v5 = kept("E05", "year", DD.label.main), v6 = kept("E06", "month", DD.label.boss), v7 = qview({ b: Q.E07.b, more: Q.E07.more });
    var ins = draft.tm.map(function (x, i) { var n = el("input", { class: "field", maxlength: "40", style: "margin-top:8px", "aria-label": "내일 시간을 낼 일 " + (i + 1) }); n.value = x.text;
      n.addEventListener("input", function () { draft.tm[i].text = n.value; }); return n; });
    v6.node.style.marginTop = v7.node.style.marginTop = "20px";
    card.appendChild(v5.node); card.appendChild(v6.node); card.appendChild(v7.node); ins.forEach(function (x) { card.appendChild(x); });
    function go(keep) {
      var list = draft.tm.map(function (x) { return { text: x.text.trim(), id: x.id }; }).filter(function (x) { return x.text; });
      if (!list.length) return UI.toast("내일 시간을 내고 싶은 일을 하나만 적어 볼래?");
      blur();
      var was = rec.done, r = h.tryAct(function (s2, t) {
        var o = {}; if (v5.value() !== undefined) o.year = v5.value(); if (v6.value() !== undefined) o.month = v6.value();
        if (o.year !== undefined || o.month !== undefined) G.setPlan(s2, o, t);
        G.setTomorrow(s2, list, t, !keep);
        return was ? 1 : G.setDone(s2, qid, true, t);
      });
      if (r == null) return;
      draft = null;
      if (was) { UI.toast(keep ? "내일 할 일에 담았어." : "일기장에 남겼어."); UI.rerender(true); } else h.finish(qid, day);
    }
    card.appendChild(btns([[Q.E07.no, function () { go(false); }], [Q.E07.yes, function () { go(true); }, true]]));
    body.appendChild(card);
  };

  // ================= 성장 목표 윗부분 — screens.js 의 성장 목표 화면이 부른다 =================
  // 순서(문서 병합 메모 3): "나는…"(M13) → 피하고 싶은 미래(E03) → 비전(E04) → 1년 미션(E05) → 한 달 프로젝트(E06) → 일일 행동(E07) → 원칙
  K.goalTop = function (body, s, h) {
    ensure();
    var t = T(), n = G.talkCount(s, TD.M), plan = s.plan || {};
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "row", style: "justify-content:space-between" }, el("span", { class: "tq-cap", style: "margin:0", text: C.dayTitle }),
      el("button", { class: "chip", text: n >= TD.M.length ? "다시 보기" : n ? "이어서 " + n + " / " + TD.M.length : "얘기하기", onclick: function () { UI.open("talk"); } })),
      el("div", { class: "note", style: "margin-top:8px;font-size:13px;line-height:1.6;word-break:keep-all", text: TD.TREE.first[0] })));
    function item(id, title, text, long, arg) {
      var card = el("div", { class: "card glass sh" }, el("div", { class: "row", style: "justify-content:space-between" }, el("span", { class: "tq-cap", style: "margin:0", text: title }),
        el("button", { class: "chip", text: text ? "고치기" : "적기", onclick: function () { UI.open("talkq", arg || id + ":one"); } })),
        el("div", { class: text ? "tq-val" : "note", style: text ? "" : "margin-top:8px;font-size:13px;line-height:1.6;word-break:keep-all", text: text || Q[id].b }));
      if (long) card.appendChild(el("div", { class: "tq-long" }, el("small", { text: "길게 적어 둔 글" }), long));
      body.appendChild(card);
    }
    item("M13", Q.M13.short, t.a.M13 && t.a.M13.text);
    item("E03", Q.E03.short, t.line.E03, (t.a.E03 || t.a.M05 || {}).text);
    item("E04", Q.E04.short, t.line.E04, (t.a.E04 || t.a.M12 || {}).text);
    var DR = window.DT_DIR, DL = window.DT_DIR_DATA.label;
    item("E05", DL.main + " · " + Q.E05.short, plan.year);                  // v5 표시 이름: 메인 퀘스트(1년) · 보스전(한 달). 별도 전투나 보상은 없다
    item("E06", DL.boss + " · " + Q.E06.short, plan.month);
    var bc = DR.basicsCard(s); if (bc) body.appendChild(bc);
    var acts = h.actsCard(s);
    if (acts) body.appendChild(acts);
    else body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "row", style: "justify-content:space-between" }, el("span", { class: "tq-cap", style: "margin:0", text: "일일 행동" }),
      el("button", { class: "chip", text: "하루 돌아보기", onclick: function () { UI.open("qdetail", "REFLECT"); } })), el("div", { class: "note", style: "margin-top:8px;font-size:13px;line-height:1.6;word-break:keep-all", text: Q.E07.b })));
    item("RULE", Q.RULE.short, t.a.RULE && t.a.RULE.text);
    if (t.week) body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "tq-cap", style: "margin:0", text: Q.M14.short }), el("div", { class: "tq-val", text: t.week.text })));
    if (t.ev) body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "row", style: "justify-content:space-between" }, el("span", { class: "tq-cap", style: "margin:0", text: TD.EVENING.chapter }),
      el("button", { class: "chip", text: "다시 열기", onclick: function () { open0("evening"); } }))));
  };

  // ================= 일기장의 산책 질문 단추 · 설정의 시간별 대화 =================
  function wrap(name, after) { var d = UI.defs && UI.defs[name]; if (d) UI.screen(name, { title: d.title, draw: function (body, arg, head) { d.draw(body, arg, head); after(body); } }); }
  wrap("record", function (body) { var tools = body.querySelector(".tools"); if (tools) tools.appendChild(el("button", { class: "chip", text: C.walkTitle, onclick: function () { UI.open("walk"); } })); });
  wrap("setting", function (body) {
    var st = S().settings.obs || {}, card = el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "하루 중 짧은 대화" }), el("span", { class: "chip temp", text: "시간 임시" })),
      el("div", { class: "note", style: "margin-bottom:10px", text: "켜 둔 시각에 세계 화면을 보고 있으면 질문 하나를 건네요. 답하지 않으면 아무것도 남지 않고, 지나간 질문은 다시 뜨지 않아요. 앱을 닫아 둔 동안에는 알리지 못해요." }));
    TD.D.forEach(function (id) {
      var on = st[id] != null ? !!st[id] : !!TD.D_DEFAULT[id];
      card.appendChild(el("div", { class: "row", style: "justify-content:space-between;margin:8px 0" }, el("span", { style: "font-weight:800;font-size:14px", text: Q[id].at }),
        el("button", { class: "chip" + (on ? " ok" : ""), text: on ? "켜짐" : "꺼짐", onclick: function () { ST.act(function (s) { var o = s.settings.obs || (s.settings.obs = {}); o[id] = !on; }); UI.rerender(true); } })));
    });
    var first = body.querySelector(".card"); if (first && first.nextSibling) body.insertBefore(card, first.nextSibling); else body.appendChild(card);
  });

  setInterval(function () { try { tickObs(); tickNext(); } catch (e) { console.error(e); } }, 5000);
  K.say = say; K.worldFree = worldFree; K.qa = { seAsk: seAsk };      // qa: 확인용(화면 점검 스크립트가 SYSTEM ERROR 질문을 바로 띄운다)
  window.DT_TALK = K;
})();
