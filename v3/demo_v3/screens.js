// Dream Tree 통합 데모 v3 — 메뉴 화면 8개 (성장 기록은 diary.js).
(function () {
  var G = window.DT_LOGIC, CFG = window.DT_CFG, ST = window.DT_STORE, UI = window.DT_UI, el = UI.el, WD = window.DT_WORLD, newMemo = null;
  var RES = { PERFECT: ["ok", "PERFECT"], ASTEP: ["step", "A STEP"], REST: ["rest", "REST"], NONE: ["", "미수행"] };
  function chip(res, running) { return running ? el("span", { class: "chip run", text: "측정 중" }) : el("span", { class: "chip " + RES[res][0], text: RES[res][1] }); }
  function tempChip(t) { return el("span", { class: "chip temp", text: t || "임시값" }); }
  function tryAct(fn) { try { return ST.act(fn); } catch (e) { UI.toast(MSG[e.code] || ("안 됐어요: " + (e.code || e.message))); return null; } }
  var MSG = { TIMER_BUSY: "다른 측정이 진행 중이에요. 먼저 정지해 주세요.", METHOD_LOCKED: "오늘은 처음 고른 방식만 쓸 수 있어요.", NO_SLOT: "아직 열린 칸이 없어요.", LOCKED_7D: "7일 동안은 바꿀 수 없어요.", BAD_TARGET: "목표량을 다시 확인해 주세요.", BAD_DAYS: "요일을 하나 이상 골라 주세요.", HAS_TIME: "이미 수행 기록이 있어요.", BAD_VALUE: "숫자를 확인해 주세요." };

  // ================= 퀘스트 목록 (STEP 13, 14) =================
  var foldOpen = false;
  UI.screen("quest", { title: "퀘스트", draw: function (body) {
    var S = ST.state, sum = G.daySummary(S, S.day), open = [], done = [];
    body.appendChild(el("div", { class: "h2 sh" }, el("span", { text: "오늘 · " + UI.dayLabel(S.day) }), el("span", { class: "sub", text: "오전 4시에 새로 시작" })));
    if (S.timer && S.timer.qid === "SLEEP" && S.timer.day !== S.day) body.appendChild(row({ id: "SLEEP", def: G.defOf(S, "SLEEP"), rec: S.days[S.timer.day].q.SLEEP, res: "NONE" }, S.timer.day));
    var acts = actsCard(S); if (acts) body.appendChild(acts);
    sum.rows.forEach(function (r) { (r.res === "PERFECT" || r.res === "REST" ? done : open).push(r); });
    open.forEach(function (r) { body.appendChild(row(r, S.day)); });
    if (!open.length) body.appendChild(el("div", { class: "card glass sh", style: "text-align:center;font-weight:800", text: "오늘 할 일을 모두 살폈어요. 세계에서 열매를 확인해 보세요." }));
    if (done.length) {
      body.appendChild(el("button", { class: "fold sh", text: "완료 · 휴식 " + done.length + "개 " + (foldOpen ? "▴" : "▾"), onclick: function () { foldOpen = !foldOpen; UI.rerender(true); } }));
      if (foldOpen) done.forEach(function (r) { body.appendChild(row(r, S.day)); });
    }
    // 추가 퀘스트 칸
    var lv = G.levelOf(S.exp), slots = G.slotsAt(lv, S);
    body.appendChild(el("div", { class: "h2 sh" }, el("span", { text: "추가 퀘스트 " + S.extras.length + " / " + slots }), tempChip("해금 레벨 테스트값")));
    S.extras.forEach(function (e) { if (G.questsFor(S, S.day).indexOf(e.id) < 0) body.appendChild(el("button", { class: "q glass sh", onclick: function () { UI.open("goal"); } }, UI.qicon(G.actOf(e.act).icon), el("div", { class: "mid" }, el("div", { class: "nm", text: e.name }), el("div", { class: "sub", text: "오늘은 쉬는 요일 · " + e.days.map(function (d) { return CFG.WEEK[d]; }).join(" ") })))); });
    if (S.extras.length < slots) body.appendChild(el("button", { class: "btn g sh", text: "+ 추가 퀘스트 만들기", onclick: function () { editExtra(null); } }));
    var next = null, open = 0; CFG.LOCKED.extraUnlock.forEach(function (v) { open++; if (next == null && v > lv && open > slots) next = v; });
    if (!slots && !S.mainQuest) body.appendChild(el("div", { class: "note sh", style: "text-align:center;margin-top:10px", text: "메인 퀘스트를 수락하면 일일 행동 " + CFG.LOCKED.mainQuestSlots + "칸이 바로 열려요." }));
    else if (next != null) body.appendChild(el("div", { class: "note sh", style: "text-align:center;margin-top:10px", text: "다음 칸은 Lv. " + next + "에 열려요. 추가 퀘스트는 꾸준함의 보상이에요." }));
  } });
  function row(r, day) {
    var S = ST.state, def = r.def, running = S.timer && S.timer.qid === r.id && S.timer.day === day, secs = UI.liveSecs(S, r.id, day);
    var mid = el("div", { class: "mid" }, el("div", { class: "sub", text: def.cat }), el("div", { class: "nm", text: def.name }), el("div", { class: "sub", text: def.desc }));
    if (def.kind !== "single") {
      var tm = el("div", { class: "tm", text: "누적 " + UI.mins(secs) + " / 목표 " + UI.mins(def.target * 60) }), b = el("b"), bar = el("div", { class: "bar" }, b);
      b.style.width = Math.min(100, secs / 60 / def.target * 100) + "%"; mid.appendChild(tm); mid.appendChild(bar);
      if (running) UI.everySecond(function () { var s = UI.liveSecs(ST.state, r.id, day); tm.textContent = "누적 " + UI.mins(s) + " / 목표 " + UI.mins(def.target * 60); b.style.width = Math.min(100, s / 60 / def.target * 100) + "%"; });
    }
    return el("button", { class: "q glass sh", onclick: function () { UI.open("qdetail", r.id); } }, UI.qicon(def.icon), mid, chip(r.res, running));
  }

  // ================= 퀘스트 기록 (STEP 04–10, 16–24, 29, 30, 34) =================
  UI.screen("qdetail", { title: function () { return "퀘스트 기록"; }, draw: function (body, qid) {
    var S = ST.state, def = G.defOf(S, qid), running = !!(S.timer && S.timer.qid === qid), day = running ? S.timer.day : S.day;
    var rec = (S.days[day].q[qid]) || { method: null, secs: 0, rest: false, done: false, photos: [], memos: [] }, res = G.result(def, rec), today = day === S.day;
    body.appendChild(el("div", { class: "card glass sh row" }, UI.qicon(def.icon, true), el("div", { style: "flex:1" }, el("div", { class: "sub", text: def.cat }), el("div", { style: "font-size:21px;font-weight:800", text: def.name }), el("div", { class: "sub", text: def.kind === "single" ? "한 번 하면 완료" : "목표 " + UI.mins(def.target * 60) + (def.kind === "sleep" ? " · 적정 6~9시간" : "") })), chip(res, running)));

    if (qid === "REFLECT" && today) reviewBlock(body, S, rec, qid, day);
    if (def.kind === "single") {
      var seg = el("div", { class: "seg" });
      seg.appendChild(el("button", { class: rec.done ? "on" : "", text: "✓ 완료", onclick: function () { var on = !rec.done; if (on && qid === "REFLECT") return UI.toast("위의 세 질문에 답하면 완료돼요."); if (tryAct(function (s, t) { return G.setDone(s, qid, on, t); }) != null && on) finish(qid, day); } }));
      seg.appendChild(el("button", { class: rec.rest ? "on rest" : "", text: "☾ 휴식", onclick: function () { var on = !rec.rest; if (tryAct(function (s, t) { return G.setRest(s, qid, on, t); }) != null && on) finish(qid, day); } }));
      body.appendChild(el("div", { class: "card glass sh" }, seg));
    } else {
      if (rec.method !== "manual") {     // 실시간: 시작/정지 두 동작만 (STEP 19)
        var other = S.timer && S.timer.qid !== qid, t = el("div", { class: "t", text: UI.hms(UI.liveSecs(S, qid, day)) }), arc = null;
        var C = 2 * Math.PI * 44, ring = UI.svg('<circle cx="50" cy="50" r="44" fill="none" stroke="rgba(110,120,160,.22)" stroke-width="7"/><circle id="arc" cx="50" cy="50" r="44" fill="none" stroke="url(#rg)" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + C + '"/><defs><linearGradient id="rg"><stop offset="0" stop-color="#c9b6ff"/><stop offset="1" stop-color="#8f6df2"/></linearGradient></defs>', "0 0 100 100");
        arc = ring.querySelector("#arc");
        var upd = function () { var s = UI.liveSecs(ST.state, qid, day); t.textContent = UI.hms(s); arc.setAttribute("stroke-dashoffset", C * (1 - Math.min(1, s / 60 / def.target))); }; upd();
        if (running) UI.everySecond(upd);
        var go = el("button", { class: "go glass sh" + (running ? " run" : ""), text: running ? "정지" : "시작", disabled: other, onclick: function () {
          if (running) { var r = tryAct(function (s, tt) { return G.stopTimer(s, tt); }); if (r != null) finish(qid, day); }
          else if (tryAct(function (s, tt) { G.startTimer(s, qid, tt); return 1; }) && def.kind === "sleep") askSleep(ST.state.timer.day); } });
        body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "ring" }, ring, el("div", { class: "in" }, el("div", { class: "gl" }, UI.icon(def.icon)), t, el("div", { class: "sub", text: "/ " + UI.hms(def.target * 60) }))), go,
          el("div", { class: "note", style: "text-align:center", text: other ? "다른 측정(" + G.defOf(S, S.timer.qid).name + ")이 진행 중이에요." : running ? "화면을 꺼도, 앱을 닫아도 계속 재요." + (def.kind === "sleep" ? " 일어나서 정지를 눌러 주세요." : "") : "정지하면 바로 저장돼요. 다시 시작하면 이어서 쌓여요." })));
      }
      if (rec.method !== "live" && !running && today) {     // 직접 입력
        var inp = el("input", { class: "field", type: "number", inputmode: "decimal", min: "0", placeholder: "분", value: rec.secs ? Math.round(rec.secs / 6) / 10 : "" });
        body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "직접 입력 (분)" }), el("span", { class: "sub", text: "보상은 목표의 100%까지" })),
          el("div", { class: "row" }, inp, el("button", { class: "btn sm", text: "저장", onclick: function () { var v = parseFloat(inp.value); if (!(v >= 0)) return UI.toast(MSG.BAD_VALUE); inp.blur(); if (tryAct(function (s, tt) { return G.manualSet(s, qid, v, tt); }) != null) finish(qid, day); } }))));
      }
      if (rec.method == null && !running && today) body.appendChild(el("div", { class: "note sh", style: "margin:-4px 6px 12px", text: "처음 저장한 방식(실시간 또는 직접 입력)만 오늘 하루 쓸 수 있어요. 기록을 지워도 오전 4시까지 그대로예요." }));
      if (def.kind === "sleep" && rec.method === "live" && !running && rec.secs > 0 && today) {    // STEP 29
        var fx = el("input", { class: "field", type: "number", inputmode: "decimal", value: Math.round(rec.secs / 6) / 10 });
        body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0", text: "잘못 잰 시간 고치기 (분)" }), el("div", { class: "row" }, fx, el("button", { class: "btn sm g", text: "고치기", onclick: function () { var v = parseFloat(fx.value); if (!(v >= 0)) return; fx.blur(); tryAct(function (s, tt) { return G.fixSecs(s, qid, v, tt); }); } }))));
      }
      if (!running && today && rec.secs === 0) body.appendChild(el("div", { class: "seg", style: "margin-bottom:12px" }, el("button", { class: rec.rest ? "on rest" : "", text: "☾ 오늘은 휴식", onclick: function () { var on = !rec.rest; if (tryAct(function (s, tt) { return G.setRest(s, qid, on, tt); }) != null && on) finish(qid, day); } })));
    }
    // 사진 · 메모 (STEP 30) — 선택, EXP 영향 없음
    var pols = el("div", { class: "pols" });
    rec.photos.forEach(function (p) { var img = el("img", { alt: "" }); ST.photoUrl(p.id).then(function (u) { if (u) img.src = u; });
      pols.appendChild(el("div", { class: "pol" }, img, today ? el("button", { class: "x", text: "×", "aria-label": "사진 빼기", onclick: function () { ST.act(function (s, t) { G.delPhoto(s, qid, p.id, t); }); } }) : null)); });
    if (today) { var file = el("input", { type: "file", accept: "image/*", style: "display:none", onchange: function () { var f = file.files[0]; if (!f) return; ST.putPhoto(f).then(function (id) { ST.act(function (s, t) { G.addPhoto(s, qid, id, t); }); }); } });
      pols.appendChild(el("button", { class: "pol add", text: "+", "aria-label": "사진 불러오기", onclick: function () { file.click(); } })); pols.appendChild(file); }
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "📷 사진 (선택)" }), el("span", { class: "sub", text: "원본 그대로 보관" })), pols));
    var posts = el("div", { class: "posts" });
    rec.memos.forEach(function (m) { var ta = el("textarea", { placeholder: "메모", maxlength: "200", oninput: function () { G.setMemo(ST.state, qid, m.id, ta.value, ST.now()); ST.save(); } }); ta.value = m.text; if (!today) ta.readOnly = true;
      var p = el("div", { class: "post" + (newMemo === m.id ? " stick" : "") }, ta, today ? el("button", { class: "x", text: "×", "aria-label": "메모 떼기", onclick: function () { ST.act(function (s, t) { G.delMemo(s, qid, m.id, t); }); } }) : null); posts.appendChild(p);
      if (newMemo === m.id) { newMemo = null; setTimeout(function () { ta.focus(); }, 640); } });
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "📝 메모 (선택)" }), el("span", { class: "sub", text: "다이어리에 원문 그대로" })), posts,
      today ? el("button", { class: "btn g sm", style: "width:100%;margin-top:10px", text: "+ 포스트잇 붙이기", onclick: function () { if (document.activeElement) document.activeElement.blur(); ST.act(function (s, t) { newMemo = G.addMemo(s, qid, "", t).id; }); } }) : null));
    if (today && !running && (rec.secs > 0 || rec.done || rec.rest || rec.photos.length || rec.memos.length))
      body.appendChild(el("button", { class: "btn g sm sh", style: "margin:4px auto 0", text: "오늘 기록 지우기", onclick: function () { UI.modal(function (box, close) { box.appendChild(el("h3", { text: "오늘 이 퀘스트의 기록을 지울까요?" })); box.appendChild(el("div", { class: "note", style: "margin-bottom:14px", text: "받은 경험치도 함께 되돌아가요. 측정 방식은 오전 4시까지 그대로 유지돼요." }));
        box.appendChild(el("div", { class: "row" }, el("button", { class: "btn g", text: "그만두기", onclick: close }), el("button", { class: "btn", text: "지우기", onclick: function () { close(); tryAct(function (s, t) { return G.clearRecord(s, qid, t); }); } }))); }); } }));
  } });
  function finish(qid, day) {     // 짧은 결과 연출 뒤 목록으로 (STEP 11, 12)
    var S = ST.state, def = G.defOf(S, qid), rec = S.days[day].q[qid], r = G.result(def, rec);
    UI.result(r, def.kind === "single" ? def.name : def.name + " · " + UI.mins(rec.secs));
    if (r === "PERFECT") WD.burstTree(UI.gemColor(def.dist, S));
    setTimeout(function () { UI.back(); }, 650);
  }
  function askSleep(day) {      // 수면 시작 때 짧은 일일 질문 (STEP 34). 건너뛰어도 불이익 없음.
    UI.modal(function (box, close) {
      var ta = el("textarea", { class: "field", rows: "3", placeholder: "적지 않아도 괜찮아요", maxlength: "300" });
      box.appendChild(el("div", { class: "row", style: "justify-content:space-between;margin-bottom:8px" }, el("span", { class: "sub", text: "수면 측정을 시작했어요" }), tempChip("질문 문장 임시")));
      box.appendChild(el("h3", { text: CFG.TEMP.sleepQuestion })); box.appendChild(ta);
      box.appendChild(el("div", { class: "row", style: "margin-top:12px" }, el("button", { class: "btn g", text: "건너뛰기", onclick: close }),
        el("button", { class: "btn", text: "남기기", onclick: function () { var a = ta.value.trim(); if (a) ST.act(function (s, t) { G.setAnswer(s, day, CFG.TEMP.sleepQuestion, a, t); }); close(); if (a) UI.toast("오늘의 다이어리에 담았어요"); } })));
    });
  }

  // ================= 추가 퀘스트 만들기 / 바꾸기 (STEP 36–42) =================
  /* 하루 마무리 (사용자 2026-12-20): 세 질문 — 1년 뒤 · 한 달 뒤 · 내일. 글은 사용자가 준 문장이다(맞춤법과 끝말만 다듬음). */
  var RQ = { lead: "먼저 1년 뒤의 나를 생각해 보자.",
    year: "무엇이 달라지면 옛 습관에서 벗어났다고 알 수 있을까요? 구체적으로 한 가지만.",
    month: "1년 목표에 닿으려면 한 달 뒤엔 뭐가 달라져야 할까요?",
    day: "이제 하루로 좁혀서, 내가 되고 싶은 사람이라면 내일 어떤 일 두세 가지에 시간을 내면 될까요?" };
  function actsCard(S) {
    var a = G.todayActs(S); if (!a) return null;
    var card = el("div", { class: "card glass sh", style: "margin-bottom:10px" }, el("div", { style: "font-weight:800;font-size:15px;margin-bottom:8px", text: "오늘 시간을 내기로 한 일" }));
    a.list.forEach(function (x, i) {
      card.appendChild(el("button", { class: "chip" + (x.did ? " ok" : ""), style: "display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px;font-size:14px;line-height:1.4;white-space:normal;word-break:break-word", text: (x.did ? "✓ " : "□ ") + x.text,
        onclick: function () { tryAct(function (s, t) { return G.setDid(s, i, !x.did, t); }); UI.rerender(true); } }));
    });
    return card;
  }
  function reviewBlock(body, S, rec, qid, day) {
    var acts = actsCard(S); if (acts) body.appendChild(acts);
    var plan = S.plan || {}, tm = (S.days[S.day] && S.days[S.day].tomorrow) || [];
    function area(v, n) { var t = el("textarea", { class: "field", rows: "2", maxlength: String(n), style: "resize:none;min-height:64px;margin-top:8px" }); t.value = v || ""; return t; }
    function q(n, text) { return el("div", { style: "font-size:14px;line-height:1.5;margin-top:14px", text: n + ". " + text }); }
    var ty = area(plan.year, 120), tmn = area(plan.month, 120), ins = [0, 1, 2].map(function (i) { var x = el("input", { class: "field", maxlength: "40", style: "margin-top:8px", placeholder: i < 2 ? "내일 할 일 " + (i + 1) : "내일 할 일 3 (없어도 돼요)" }); x.value = tm[i] || ""; return x; });
    var card = el("div", { class: "card glass sh" }, el("div", { style: "font-weight:800;font-size:16px", text: "하루 마무리" }), el("div", { class: "note", style: "margin-top:6px", text: RQ.lead }),
      q(1, RQ.year), ty, q(2, RQ.month), tmn, q(3, RQ.day), ins[0], ins[1], ins[2],
      el("button", { class: "btn g", style: "width:100%;margin-top:14px", text: rec.done ? "고쳐서 저장" : "기록하고 완료", onclick: function () {
        var y = ty.value.trim(), m = tmn.value.trim(), list = ins.map(function (x) { return x.value.trim(); }).filter(function (x) { return x; });
        if (!y || !m) return UI.toast("1번과 2번을 적어 주세요.");
        if (list.length < 2) return UI.toast("내일 할 일을 두 가지 이상 적어 주세요.");
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        var was = rec.done;
        var r = tryAct(function (s, t) { G.setPlan(s, { year: y, month: m }, t); G.setTomorrow(s, list, t); return was ? 1 : G.setDone(s, qid, true, t); });
        if (r != null) { if (was) { UI.toast("저장했어요."); UI.rerender(true); } else finish(qid, day); }
      } }));
    body.appendChild(card);
  }
  var EXK = "dreamtree.v3.explore";   // app/v3_antivision.js 의 EXPLORE_KEY 와 같은 자리
  function readExplore() { try { return JSON.parse(localStorage.getItem(EXK)) || {}; } catch (e) { return {}; } }
  function editPlan(key, title, hint) {
    UI.modal(function (box, close) {
      var t = el("textarea", { class: "field", rows: "4", maxlength: "120", style: "resize:none;min-height:96px" }); t.value = (ST.state.plan || {})[key] || "";
      box.appendChild(el("h3", { text: title })); box.appendChild(el("div", { class: "note", style: "margin-bottom:8px;line-height:1.5", text: hint })); box.appendChild(t);
      box.appendChild(el("div", { class: "row", style: "gap:8px;margin-top:12px" }, el("button", { class: "btn", style: "flex:1", text: "닫기", onclick: close }),
        el("button", { class: "btn g", style: "flex:1", text: "저장", onclick: function () { var o = {}; o[key] = t.value; if (tryAct(function (s, tt) { return G.setPlan(s, o, tt); }) != null) { close(); UI.rerender(true); } } })));
    });
  }
  function editExplore(key, title, hint) {
    UI.modal(function (box, close) {
      var ex = readExplore(), t = el("textarea", { class: "field", rows: "4", maxlength: "200", placeholder: hint, style: "resize:none;min-height:96px" }); t.value = ex[key] || "";
      box.appendChild(el("h3", { text: title })); box.appendChild(t);
      box.appendChild(el("div", { class: "note", style: "margin:8px 0 12px", text: "이 기기에만 저장돼요." }));
      box.appendChild(el("div", { class: "row", style: "gap:8px" }, el("button", { class: "btn", style: "flex:1", text: "닫기", onclick: close }),
        el("button", { class: "btn g", style: "flex:1", text: "저장", onclick: function () { ex[key] = String(t.value || "").replace(/\s+/g, " ").trim(); ex.at = Date.now(); try { localStorage.setItem(EXK, JSON.stringify(ex)); } catch (e) { /* 저장 실패 */ } close(); UI.rerender(true); } })));
    });
  }
  function editExtra(e) {
    var S = ST.state, locked = e && S.day < e.lockUntil, v = e ? { act: e.act, name: e.name, target: e.target, days: e.days.slice() } : { act: CFG.ACTS[0].id, name: "", target: 20, days: [1, 2, 3, 4, 5] };
    UI.modal(function (box, close) {
      function draw() {
        box.textContent = ""; var mx = Math.floor(G.maxTarget(S, v.act)), act = G.actOf(v.act); if (v.target > mx) v.target = mx;
        box.appendChild(el("h3", { text: e ? "추가 퀘스트 바꾸기" : "추가 퀘스트 만들기" }));
        if (locked) box.appendChild(el("div", { class: "chip step", style: "margin-bottom:10px", text: "활동·목표·요일은 " + G.dayDiff(S.day, e.lockUntil) + "일 뒤부터 바꿀 수 있어요" }));
        box.appendChild(el("div", { class: "sub", text: "활동" }));
        var acts = el("div", { style: "display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0 12px" });
        CFG.ACTS.forEach(function (a) { acts.appendChild(el("button", { class: "glass", disabled: locked, style: "padding:8px 2px;border-radius:12px;font-size:11.5px;font-weight:800;" + (a.id === v.act ? "background:#8f6df2;color:#fff" : ""), onclick: function () { v.act = a.id; draw(); } }, a.name)); });
        box.appendChild(acts);
        var dist = Object.keys(act.dist).map(function (k) { return CFG.STATS.filter(function (s) { return s.id === k; })[0].ko + " " + act.dist[k] + "%"; }).join(" · ");
        box.appendChild(el("div", { class: "row", style: "margin-bottom:12px;justify-content:space-between" }, el("span", { class: "note", text: "자동 분배: " + dist }), tempChip("검증 전")));
        var nm = el("input", { class: "field", placeholder: act.name + " (내가 부를 이름)", maxlength: "20", value: v.name, oninput: function () { v.name = nm.value; } }); box.appendChild(nm);
        var lab = el("div", { class: "sub", style: "margin:12px 0 4px", text: "하루 목표 " + v.target + "분 (지금 최대 " + mx + "분)" });
        var rg = el("input", { type: "range", min: "5", max: String(Math.max(5, mx)), step: "5", value: String(v.target), disabled: locked, style: "width:100%", oninput: function () { v.target = +rg.value; lab.textContent = "하루 목표 " + v.target + "분 (지금 최대 " + mx + "분)"; } });
        box.appendChild(lab); box.appendChild(rg);
        box.appendChild(el("div", { class: "note", text: "최대 목표는 능력치가 자라면 함께 늘어요. 목표가 저절로 올라가지는 않아요." }));
        box.appendChild(el("div", { class: "sub", style: "margin:12px 0 6px", text: "요일" }));
        var wk = el("div", { class: "wk" }); CFG.WEEK.forEach(function (w, i) { wk.appendChild(el("button", { class: v.days.indexOf(i) >= 0 ? "on" : "", disabled: locked, text: w, onclick: function () { var k = v.days.indexOf(i); if (k >= 0) v.days.splice(k, 1); else v.days.push(i); draw(); } })); }); box.appendChild(wk);
        box.appendChild(el("div", { class: "note", style: "margin:10px 0 14px", text: "정한 활동·목표·요일은 7일 동안 고정돼요. 바꾸면 다시 7일 고정이에요." }));
        box.appendChild(el("div", { class: "row" }, el("button", { class: "btn g", text: "닫기", onclick: close }), el("button", { class: "btn", text: e ? "저장" : "만들기", onclick: function () {
          var ok = tryAct(function (s, t) { return e ? G.editExtra(s, e.id, locked ? { name: v.name || act.name } : { act: v.act, name: v.name || act.name, target: v.target, days: v.days }, t) : G.addExtra(s, { act: v.act, name: v.name || act.name, target: v.target, days: v.days }, t); });
          if (ok) { close(); UI.toast(e ? "바꿨어요" : "추가 퀘스트가 생겼어요"); } } })));
      }
      draw();
    });
  }

  // ================= 스테이터스 =================
  function pendant(S, size) {
    var tot = 0, parts = [], i = 0; CFG.STATS.forEach(function (s) { if (s.id !== "DIV" && S.stats[s.id] > 0) { tot += S.stats[s.id]; parts.push(s); } });
    var div = Math.min(0.85, UI.divShare(S) * 3), blobs = "";
    parts.sort(function (a, b) { return S.stats[b.id] - S.stats[a.id]; });      // 가장 큰 능력치가 가운데, 나머지는 둘레에 비중만큼
    parts.forEach(function (s) { var sh = S.stats[s.id] / tot, k = i++, a = k / Math.max(1, parts.length - 1) * 6.283 + 0.6, d = k ? 1 : 0, r = Math.max(5, (k ? 44 : 60) * Math.sqrt(sh)); blobs += '<circle cx="' + (50 + Math.cos(a) * 21 * d) + '" cy="' + (54 + Math.sin(a) * 26 * d) + '" r="' + r + '" fill="' + s.hex + '" opacity=".92"/>'; });
    if (!parts.length) blobs = '<circle cx="50" cy="56" r="40" fill="#e9e6ff"/>';
    var s = UI.svg('<defs><clipPath id="gc"><path d="M50 14L84 44 50 100 16 44z"/></clipPath><filter id="gb"><feGaussianBlur stdDeviation="7"/></filter><radialGradient id="gw"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="M50 2v12" stroke="#f2d27a" stroke-width="3"/><circle cx="50" cy="12" r="5" fill="none" stroke="#f2d27a" stroke-width="3"/>' +
      '<g clip-path="url(#gc)"><rect width="100" height="110" fill="#f4f1ff"/><g filter="url(#gb)">' + blobs + '</g><circle cx="50" cy="52" r="' + (10 + 46 * div) + '" fill="url(#gw)"/>' +
      '<path d="M50 14L84 44H16zM16 44l34 56L34 44zM84 44L50 100 66 44z" fill="#fff" opacity=".16"/><path d="M50 14L34 44h32z" fill="#fff" opacity=".22"/></g>' +
      '<path d="M50 14L84 44 50 100 16 44z" fill="none" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/>', "0 0 100 106");
    s.style.cssText = "width:" + size + "px;height:auto;filter:drop-shadow(0 0 14px rgba(255,255,255,.7))"; return s;
  }
  UI.screen("status", { title: "스테이터스", draw: function (body) {
    var S = ST.state, lv = G.levelOf(S.exp), a = G.levelNeed(lv), b = G.levelNeed(lv + 1), mx = 1;
    CFG.STATS.forEach(function (s) { mx = Math.max(mx, S.stats[s.id]); });
    var pb = el("b"); pb.style.width = Math.min(100, (S.exp - a) / (b - a) * 100) + "%";
    body.appendChild(el("div", { class: "card glass sh row" }, pendant(S, 104), el("div", { style: "flex:1" }, el("div", { class: "sub", text: "용사의 펜던트" }), el("div", { style: "font-size:30px;font-weight:900", text: "Lv. " + lv }), el("div", { class: "pbar" }, pb),
      el("div", { class: "note", style: "margin-top:8px", text: "하나의 보석 안에 내가 기른 능력치의 색이 함께 담겨요. 신성력이 자랄수록 흰빛이 넓어져요." }))));
    var sf = S.sleepFactor;
    body.appendChild(el("div", { class: "card glass sh kv" }, el("div", null, "모은 P", el("b", { text: String(S.P) })), el("div", null, "성장 효율", el("b", { text: Math.round(sf * 100) + "%" })), el("div", null, "열매", el("b", { text: String(S.fruits.length) }))));
    body.appendChild(el("div", { class: "note sh", style: "margin:-4px 6px 10px", text: S.sleepKnown ? "성장 효율은 마지막 수면 기록으로 정해져요 (적정 6~9시간 = 100%, 최저 70%, 수면 기록이 없던 날 85%). 다음 수면을 마칠 때까지 유지돼요." : "아직 수면 기록이 없어요. 첫 수면 전 효율은 100%로 두었어요 (임시값)." }));
    var card = el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0", text: "일반 능력치" }));
    CFG.STATS.forEach(function (s, i) {
      if (s.rare && !CFG.STATS[i - 1].rare) card.appendChild(el("div", { class: "h2", text: "희귀 능력치" }));
      var bb = el("b"); bb.style.cssText = "width:" + Math.max(S.stats[s.id] > 0 ? 3 : 0, S.stats[s.id] / mx * 100) + "%;background:" + (s.id === "SEF" ? "linear-gradient(90deg,#55556a,#1d1d26)" : s.hex);
      card.appendChild(el("div", { class: "stat" }, el("span", null, s.ko, s.temp ? " *" : ""), el("div", { class: "tr" }, bb), el("span", { class: "v", text: S.stats[s.id].toFixed(2) })));
    });
    card.appendChild(el("div", { class: "note", style: "margin-top:8px", text: "* 집중력의 색은 아직 정해지지 않아 임시 색이에요. 신성력은 기본 퀘스트만으로는 자라지 않아요." }));
    body.appendChild(card);
    var gems = el("div", { class: "row", style: "flex-wrap:wrap;gap:14px;padding:6px" });
    S.fruits.slice(-12).forEach(function (f) { var c = UI.gemColor(f.dist, S); gems.appendChild(el("div", { class: "gem", style: "width:22px;height:22px;transform:rotate(45deg);border-radius:5px;background:" + c + ";box-shadow:0 0 12px " + c + ",inset 0 2px 0 rgba(255,255,255,.7);opacity:" + (f.state === "eaten" ? .55 : 1) })); });
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "보석 열매" }), el("span", { class: "sub", text: "색 = 그날 완료한 활동의 능력치" })), S.fruits.length ? gems : el("div", { class: "note", text: "오늘 퀘스트 하나를 완료하면 나무에 열매가 맺혀요." })));
  } });

  // ================= 오늘의 운세 (모의) =================
  UI.screen("fortune", { title: "오늘의 운세", draw: function (body) {
    var S = ST.state, f = UI.fortune(S), step = Math.min(4, Math.floor(f * 5)), names = ["고요한 날", "잔잔한 날", "고른 날", "맑은 날", "빛나는 날"];
    body.appendChild(el("div", { class: "card glass sh", style: "background:rgba(255,244,200,.8)" }, el("div", { class: "row" }, tempChip("모의 데이터"), el("span", { class: "note", text: "Genesis Engine 0.7.0이 연결되지 않은 화면이에요. 수치는 계산 결과가 아니라 표시 확인용이에요." }))));
    var dots = el("div", { class: "dots", style: "justify-content:center;margin:10px 0" }); for (var i = 0; i < 5; i++) dots.appendChild(el("i", { class: i <= step ? "P" : "", style: "width:26px;height:10px;border-radius:5px" }));
    body.appendChild(el("div", { class: "card glass sh", style: "text-align:center" }, el("div", { class: "sub", text: UI.dayLabel(S.day) }), el("div", { style: "font-size:28px;font-weight:900;margin-top:4px", text: names[step] }), dots,
      el("div", { class: "note", text: "운세는 결과를 정하지 않아요. 오늘의 환경을 알려 줄 뿐이고, 낮은 날에도 보상은 줄지 않아요." })));
    var rg = el("input", { type: "range", min: "0", max: "100", value: String(Math.round(f * 100)), style: "width:100%", oninput: function () { ST.state.settings.fortuneTest = +rg.value / 100; ST.save(); ST.emit(); } });
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "세계에 바로 보이기" }), el("button", { class: "chip", text: S.settings.aura !== false ? "오오라 켜짐" : "오오라 꺼짐", onclick: function () { ST.act(function (s) { s.settings.aura = s.settings.aura === false; }); } })),
      el("div", { class: "note", text: "나무를 감싼 물막 같은 오오라의 세기가 운세를 따라가요. 가장 낮을 때는 나무가 살짝 움츠러들어요." }),
      el("div", { class: "sub", style: "margin:12px 0 4px", text: "테스트: 값을 움직여 세계에서 확인" }), rg,
      el("button", { class: "btn g sm", style: "margin-top:8px", text: "오늘 값으로 되돌리기", onclick: function () { ST.act(function (s) { delete s.settings.fortuneTest; }); } }),
      el("button", { class: "btn sm", style: "margin-top:8px;width:100%", text: "세계 보기", onclick: function () { UI.back(); UI.menu(false); } })));
  } });

  // ================= 성장 목표 =================
  function lastDays(S, n) { var out = []; for (var i = n - 1; i >= 0; i--) out.push(G.addDays(S.day, -i)); return out; }
  function weekDots(S, qid) {
    var d = el("div", { class: "dots" }); lastDays(S, 7).forEach(function (day) { var D = S.days[day], def = G.defOf(S, qid), r = D && G.questsFor(S, day).indexOf(qid) >= 0 ? G.result(def, D.q[qid]) : "X";
      d.appendChild(el("i", { class: r === "PERFECT" ? "P" : r === "ASTEP" ? "A" : r === "REST" ? "R" : "", style: r === "X" ? "opacity:.3" : "", title: day })); }); return d;
  }
  UI.screen("goal", { title: "성장 목표", draw: function (body) {
    var S = ST.state, lv = G.levelOf(S.exp), slots = G.slotsAt(lv, S);
    // 새 컨셉 (사용자 2026-12-20) 4단계 "인생의 게임화"의 첫 두 칸: 비전(승리 조건) · 실패 조건(안티비전). 시작 화면의 자기 탐색에서 적은 글이고 여기서 고친다. 이 기기에만 저장.
    var ex = readExplore();
    [["vision", "비전", "내가 살고 싶은 삶"], ["anti", "실패 조건", "절대 되고 싶지 않은 모습 (안티비전)"]].forEach(function (r) {
      body.appendChild(el("div", { class: "card glass sh", style: "margin-bottom:10px" }, el("div", { class: "row", style: "justify-content:space-between" }, el("span", { style: "font-weight:800;font-size:15px", text: r[1] }),
        el("button", { class: "chip", text: ex[r[0]] ? "고치기" : "적기", onclick: function () { editExplore(r[0], r[1], r[2]); } })),
        el("div", { class: ex[r[0]] ? "" : "note", style: "margin-top:8px;font-size:14px;line-height:1.5;white-space:pre-wrap;word-break:break-word", text: ex[r[0]] || r[2] + "을 한두 문장으로 적어 주세요." })));
    });
    [["year", "1년 뒤", RQ.year], ["month", "한 달 뒤", RQ.month]].forEach(function (r) {
      var v = (S.plan || {})[r[0]];
      body.appendChild(el("div", { class: "card glass sh", style: "margin-bottom:10px" }, el("div", { class: "row", style: "justify-content:space-between" }, el("span", { style: "font-weight:800;font-size:15px", text: r[1] }),
        el("button", { class: "chip", text: v ? "고치기" : "적기", onclick: function () { editPlan(r[0], r[1], r[2]); } })),
        el("div", { class: v ? "" : "note", style: "margin-top:8px;font-size:14px;line-height:1.5;word-break:break-word", text: v || r[2] })));
    });
    var ta = actsCard(S); if (ta) body.appendChild(ta);
    body.appendChild(el("div", { class: "h2 sh" }, el("span", { text: "내가 정한 목표 " + S.extras.length + " / " + slots }), el("span", { class: "sub", text: "최대 8칸" })));
    S.extras.forEach(function (e) { var a = G.actOf(e.act), left = G.dayDiff(S.day, e.lockUntil);
      body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "row" }, UI.qicon(a.icon), el("div", { style: "flex:1" }, el("div", { style: "font-weight:800;font-size:16px", text: e.name }), el("div", { class: "sub", text: a.name + " · 하루 " + e.target + "분 · " + e.days.map(function (d) { return CFG.WEEK[d]; }).join(" ") })),
        el("button", { class: "chip", text: "바꾸기", onclick: function () { editExtra(e); } })), el("div", { class: "row", style: "margin-top:10px;justify-content:space-between" }, weekDots(S, e.id), el("span", { class: "chip " + (left > 0 ? "step" : "ok"), text: left > 0 ? "고정 " + left + "일 남음" : "바꿀 수 있어요" })))); });
    if (S.extras.length < slots) body.appendChild(el("button", { class: "btn g sh", text: "+ 추가 퀘스트 만들기", onclick: function () { editExtra(null); } }));
    else if (!slots) body.appendChild(el("div", { class: "card glass sh note", text: "메인 퀘스트를 수락하면 일일 행동 " + CFG.LOCKED.mainQuestSlots + "칸이 바로 열려요. 그 뒤로는 레벨이 오르면 칸이 늘어요." }));
    body.appendChild(el("div", { class: "h2 sh" }, el("span", { text: "기본 퀘스트 · 최근 7일" }), tempChip("목표량 임시")));
    var card = el("div", { class: "card glass sh" });
    CFG.BASIC.forEach(function (b) { card.appendChild(el("div", { class: "row", style: "margin:7px 0;justify-content:space-between" }, el("span", { style: "font-weight:800;font-size:13.5px", text: b.name + (b.kind === "single" ? "" : " · " + UI.mins(b.target * 60)) }), weekDots(S, b.id))); });
    card.appendChild(el("div", { class: "row", style: "gap:10px;margin-top:10px;font-size:11.5px;font-weight:700" }, el("span", { class: "dots" }, el("i", { class: "P" })), "PERFECT", el("span", { class: "dots" }, el("i", { class: "A" })), "A STEP", el("span", { class: "dots" }, el("i", { class: "R" })), "REST"));
    body.appendChild(card);
  } });

  // ================= 성장 분석 =================
  function bars(vals, labels, color, unit, band) {
    var w = 320, h = 120, mx = Math.max.apply(null, vals.concat([band ? band[1] * 1.1 : 1])), n = vals.length, bw = (w - 30) / n, s = "";
    if (band) s += '<rect x="26" y="' + (h - 18 - band[1] / mx * (h - 30)) + '" width="' + (w - 30) + '" height="' + ((band[1] - band[0]) / mx * (h - 30)) + '" fill="#8f6df2" opacity=".13"/>';
    vals.forEach(function (v, i) { var bh = v / mx * (h - 30); s += '<rect x="' + (28 + i * bw) + '" y="' + (h - 18 - bh) + '" width="' + (bw - 3) + '" height="' + Math.max(v > 0 ? 2 : 0, bh) + '" rx="3" fill="' + color + '"><title>' + labels[i] + ": " + (Math.round(v * 10) / 10) + unit + "</title></rect>";
      if (i % 2 === (n - 1) % 2) s += '<text x="' + (28 + i * bw + (bw - 3) / 2) + '" y="' + (h - 5) + '" text-anchor="middle">' + labels[i] + "</text>"; });
    s += '<text x="2" y="12">' + (Math.round(mx * 10) / 10) + unit + '</text><line x1="26" y1="' + (h - 18) + '" x2="' + w + '" y2="' + (h - 18) + '" stroke="#8a90a8" opacity=".6"/>';
    var e = UI.svg(s, "0 0 " + w + " " + h); e.setAttribute("class", "chart"); return e;
  }
  UI.screen("analysis", { title: "성장 분석", draw: function (body) {
    var S = ST.state, days = lastDays(S, 14), lab = days.map(function (d) { return String(+d.slice(8)); }), act = [], slp = [], perf = [], tot = { PERFECT: 0, ASTEP: 0, REST: 0, NONE: 0 };
    days.forEach(function (day) { var D = S.days[day], a = 0, s = 0, p = 0;
      if (D) { G.questsFor(S, day).forEach(function (id) { var def = G.defOf(S, id), rec = D.q[id]; if (!rec) { if (D.closed) tot.NONE++; return; } var r = G.result(def, rec); if (D.closed || r !== "NONE") tot[r]++; if (r === "PERFECT") p++;
        if (def.kind === "cum") a += rec.secs / 60; if (def.kind === "sleep") s = rec.secs / 3600; }); }
      act.push(a); slp.push(s); perf.push(p); });
    body.appendChild(el("div", { class: "card glass sh kv" }, el("div", null, "누적 경험치", el("b", { text: String(Math.round(S.exp)) })), el("div", null, "기록한 날", el("b", { text: String(Object.keys(S.days).filter(function (d) { return Object.keys(S.days[d].q).length; }).length) })), el("div", null, "레벨", el("b", { text: String(G.levelOf(S.exp)) }))));
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "활동 시간 · 최근 14일" }), el("span", { class: "sub", text: "분" })), bars(act, lab, "#ffd365", "분")));
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "수면 · 최근 14일" }), el("span", { class: "sub", text: "밝은 띠 = 적정 6~9시간" })), bars(slp, lab, "#b9a6ff", "시간", [6, 9])));
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "완료한 퀘스트 수 · 최근 14일" }), el("span", { class: "sub", text: "개" })), bars(perf, lab, "#8be07a", "개")));
    var t = el("table", { class: "tbl" }); [["PERFECT", tot.PERFECT], ["A STEP", tot.ASTEP], ["REST", tot.REST], ["미수행 (마감된 날)", tot.NONE]].forEach(function (r) { t.appendChild(el("tr", null, el("td", { text: r[0] }), el("td", { text: r[1] + "회" }))); });
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0", text: "결과 · 최근 14일" }), t));
    var st = el("table", { class: "tbl" }); CFG.STATS.forEach(function (s) { st.appendChild(el("tr", null, el("td", null, el("span", { style: "display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;background:" + s.hex + ";border:1px solid rgba(110,120,160,.5)" }), s.ko), el("td", { text: S.stats[s.id].toFixed(2) }))); });
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0", text: "능력치 표" }), st));
  } });

  // ================= 도감 · 업적 (기록에서만 만든다, 보상 없음) =================
  function has(S, type, f) { for (var i = 0; i < S.ledger.length; i++) if (S.ledger[i].type === type && (!f || f(S.ledger[i].d))) return S.ledger[i]; return null; }
  UI.screen("codex", { title: "도감", draw: function (body) {
    var S = ST.state, seen = {}; S.fruits.forEach(function (f) { var top = Object.keys(f.dist).sort(function (a, b) { return f.dist[b] - f.dist[a]; })[0]; seen[top] = 1; });
    body.appendChild(el("div", { class: "h2 sh" }, el("span", { text: "보석 열매" }), el("span", { class: "sub", text: Object.keys(seen).length + " / " + CFG.STATS.length })));
    var g = el("div", { class: "cod" }); CFG.STATS.forEach(function (s) { var ok = seen[s.id]; g.appendChild(el("div", { class: "glass sh" + (ok ? "" : " un") }, el("span", { class: "gem", style: "color:" + s.hex + ";background:" + (ok ? s.hex : "rgba(255,255,255,.25)") }), el("span", { text: ok ? s.ko + "의 열매" : "???" }))); }); body.appendChild(g);
    body.appendChild(el("div", { class: "h2 sh" }, el("span", { text: "세계에서 만난 것" })));
    var w = el("div", { class: "cod" }), lv = G.levelOf(S.exp);
    [["🌳", "꿈의 나무", true], ["✨", "빛의 요정", true], ["🌑", "어둠의 요정", true], ["⭐", "용사의 별", true], ["🌙", "낮에도 뜨는 달", true], ["💧", "호수", true], ["💎", "첫 열매", !!has(S, "fruit_born")], ["🍽", "용사의 식사", !!has(S, "fruit_eaten")], ["🌸", "Lv.10의 나무", lv >= 10]].forEach(function (x) { w.appendChild(el("div", { class: "glass sh" + (x[2] ? "" : " un") }, el("span", { style: "font-size:30px", text: x[2] ? x[0] : "?" }), el("span", { text: x[2] ? x[1] : "???" }))); }); body.appendChild(w);
    body.appendChild(el("div", { class: "h2 sh" }, el("span", { text: "희귀한 손님" }), tempChip("출현 규칙 미연결")));
    var v = el("div", { class: "cod" }); ["별빛 요정", "별빛 사슴", "몽환의 나비", "오팔 슬라임", "흑요석 까마귀", "황금빛 불사조", "별의 용", "달빛 유니콘"].forEach(function () { v.appendChild(el("div", { class: "glass sh un" }, el("span", { style: "font-size:30px", text: "?" }), el("span", { text: "???" }))); }); body.appendChild(v);
    body.appendChild(el("div", { class: "note sh", style: "margin-top:10px", text: "손님 이름은 기존 원본의 후보 8종 자리만 만들어 두었어요. 이 데모에는 출현 판정이 들어 있지 않아요." }));
  } });
  UI.screen("achieve", { title: "업적", draw: function (body) {
    var S = ST.state, lv = G.levelOf(S.exp), perfectDay = false, recDays = 0;
    Object.keys(S.days).forEach(function (d) { var s = G.daySummary(S, d); if (s.count.PERFECT === s.total) perfectDay = true; if (Object.keys(S.days[d].q).length) recDays++; });
    var list = [["첫 걸음", "퀘스트를 처음 완료했어요", has(S, "fruit_born")], ["첫 열매", "나무에 첫 보석 열매가 맺혔어요", has(S, "fruit_born")], ["첫 식사", "용사가 처음 열매를 먹었어요", has(S, "fruit_eaten")], ["첫 잠", "수면을 처음 기록했어요", has(S, "sleep_factor")],
      ["포근한 밤", "적정 시간(6~9시간)을 잤어요", has(S, "sleep_factor", function (d) { return d.hours >= 6 && d.hours <= 9; })], ["한 뼘 성장", "레벨이 올랐어요", has(S, "level")], ["Lv. 5", "첫 추가 퀘스트 칸이 열렸어요", lv >= 5], ["나만의 목표", "추가 퀘스트를 만들었어요", has(S, "extra_add")],
      ["온전한 하루", "하루의 퀘스트를 모두 완료했어요", perfectDay], ["일주일의 기록", "7일 동안 기록을 남겼어요", recDays >= 7]];
    body.appendChild(el("div", { class: "note sh", style: "margin:4px 6px 12px", text: "업적은 지나온 일을 적어 두는 기록이에요. 보상은 없어요." }));
    list.forEach(function (a) { var ok = !!a[2], when = ok && a[2].t ? new Date(a[2].t) : null;
      body.appendChild(el("div", { class: "ach glass sh" + (ok ? "" : " un") }, el("div", { class: "m", text: ok ? "★" : "·" }), el("div", { style: "flex:1" }, el("div", { style: "font-weight:800", text: a[0] }), el("div", { class: "sub", text: a[1] })), when ? el("span", { class: "sub", text: (when.getMonth() + 1) + "/" + when.getDate() }) : null)); });
  } });

  // ================= 설정 =================
  UI.screen("setting", { title: "설정", draw: function (body) {
    var S = ST.state, st = S.settings;
    function opt(label, cur, list, set) { var seg = el("div", { class: "seg" }); list.forEach(function (o) { seg.appendChild(el("button", { class: o[0] === cur ? "on" : "", text: o[1], onclick: function () { ST.act(function (s) { set(s.settings, o[0]); }); WD.setOptions(ST.state.settings); } })); }); return el("div", { style: "margin-bottom:12px" }, el("div", { class: "sub", style: "margin-bottom:6px", text: label }), seg); }
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0", text: "화면" }), el("div", { class: "note", text: "지금 " + (innerWidth > innerHeight ? "가로" : "세로") + " 화면이에요. 기기를 돌려도 보던 화면과 측정이 그대로 이어져요." })));
    var ws = WD.stats();
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "그래픽" }), el("span", { class: "sub", text: "지금 " + Math.round(ws.fps) + " fps · 그리기 " + ws.calls + "회" })),
      opt("초당 화면 수", st.fps, [[60, "60"], [30, "30"]], function (s, v) { s.fps = v; }), opt("그림자", st.shadow, [[true, "켜기"], [false, "끄기"]], function (s, v) { s.shadow = v; }), opt("해상도", st.res, [[1, "선명하게"], [0.7, "가볍게"], [0.5, "아주 가볍게"]], function (s, v) { s.res = v; })));
    var file = el("input", { type: "file", accept: ".json,application/json", style: "display:none", onchange: function () { var f = file.files[0]; if (!f) return; f.text().then(function (t) { try { ST.importJson(t); UI.toast("불러왔어요"); } catch (e) { UI.toast("이 데모의 저장 파일이 아니에요"); } }); } });
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0", text: "기록 보존" }), el("div", { class: "note", style: "margin-bottom:10px", text: "기록은 이 기기(브라우저) 안에 두 벌로 번갈아 저장돼요. 저장 " + (S._n || 0) + "회 · 사건 기록 " + S.ledger.length + "건. 사진 원본은 따로 보관돼요." }),
      el("div", { class: "row" }, el("button", { class: "btn g sm", style: "flex:1", text: "내보내기", onclick: function () { var a = el("a", { href: URL.createObjectURL(new Blob([ST.exportJson()], { type: "application/json" })), download: "dreamtree_demo_v3_" + S.day + ".json" }); document.body.appendChild(a); a.click(); a.remove(); } }),
        el("button", { class: "btn g sm", style: "flex:1", text: "가져오기", onclick: function () { file.click(); } }), file)));
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "언어" }), el("span", { class: "chip", text: "검토 단계" })), el("div", { class: "note", text: "이 데모는 한국어만 들어 있어요. 9~10개 언어는 아직 검토 중이에요." })));
    // 미확정 값 (설정으로 분리)
    var t = el("table", { class: "tbl" }), T = CFG.TEMP, names = { firstSleepFactor: "첫 수면 전 성장 효율", levelCoef: "레벨 식 계수 (기존 규칙)", levelPow: "레벨 식 지수 (기존 규칙)", extraExpPerMin: "추가 퀘스트 목표 1분당 EXP", extraTargetBase: "추가 퀘스트 최대 목표 기본(분)", extraTargetPerStat: "능력치 1당 최대 목표 증가(분)", statPerExp: "EXP 1당 능력치", fruitRipenSec: "열매가 익는 시간(초, 데모용)", fruitP: "열매 1개의 P", sleepQuestion: "일일 질문 문장", fortuneMock: "운세 모의 데이터" };
    Object.keys(T).forEach(function (k) { t.appendChild(el("tr", null, el("td", { text: names[k] || k }), el("td", { text: String(T[k]) }))); });
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "미확정 값" }), tempChip("데모 임시값")), el("div", { class: "note", style: "margin-bottom:8px", text: "아래는 원본을 확인하지 못했거나 아직 정해지지 않은 값이에요. config.js 한 곳에 모여 있고 제품 기준이 아니에요. 기본 퀘스트의 목표량·경험치·능력치 분배, 활동 배점도 임시예요." }), t));
    // 테스트 도구
    var off = ST.clockOffset(), now = new Date(ST.now());
    function to359() { var n = ST.now(), next = G.dayStart(G.addDays(G.questDay(n), 1)) - 60000; ST.shift(next - n); }
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "h2", style: "margin-top:0" }, el("span", { text: "테스트 도구" }), el("span", { class: "sub", text: off ? "시계 +" + UI.mins(off / 1000) : "실제 시계" })),
      el("div", { class: "note", style: "margin-bottom:10px", text: "테스트 시계: " + now.toLocaleString("ko-KR") }),
      el("div", { class: "seg", style: "margin-bottom:8px" }, el("button", { text: "+10분", onclick: function () { ST.shift(600000); } }), el("button", { text: "+1시간", onclick: function () { ST.shift(3600000); } }), el("button", { text: "+1일", onclick: function () { ST.shift(86400000); } })),
      el("div", { class: "seg", style: "margin-bottom:8px" }, el("button", { text: "오전 3:59로", onclick: to359 }), el("button", { text: "EXP +150", onclick: function () { ST.act(function (s, t) { var a = G.levelOf(s.exp); s.exp += 150; var b = G.levelOf(s.exp); if (b > a) s.pendingLevel = b; s.ledger.push({ seq: ++s.seq, t: t, type: "test_exp", d: { amt: 150 } }); if (b > a) s.ledger.push({ seq: ++s.seq, t: t, type: "level", d: { from: a, to: b } }); }); } }), el("button", { text: "신성력 +0.2", onclick: function () { ST.act(function (s) { s.stats.DIV += 0.2; }); } })),
      el("button", { class: "btn g sm", style: "width:100%", text: "데모 기록 모두 지우고 처음부터", onclick: function () { UI.modal(function (box, close) { box.appendChild(el("h3", { text: "이 데모의 기록을 모두 지울까요?" })); box.appendChild(el("div", { class: "note", style: "margin-bottom:14px", text: "이 테스트 버전의 기록만 지워요. 기존 앱에는 영향이 없어요. 되돌릴 수 없어요." })); box.appendChild(el("div", { class: "row" }, el("button", { class: "btn g", text: "그만두기", onclick: close }), el("button", { class: "btn", text: "지우기", onclick: function () { close(); ST.reset(); location.reload(); } }))); }); } })));
    body.appendChild(el("div", { class: "note sh", style: "text-align:center", text: "꿈의 나무 통합 데모 " + CFG.VERSION + " · 별도 테스트 버전" }));
  } });
  UI.editExtra = editExtra;
})();
