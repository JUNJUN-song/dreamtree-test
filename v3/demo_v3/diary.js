// Dream Tree 통합 데모 v3 — 성장 기록 (다이어리). STEP 30–33.
// 그날의 퀘스트 기록·메모 원문·사진이 자동으로 한 장에 모인다. 그 장을 직접 고쳐 꾸밀 수 있다.
// 꾸민 내용(D.page)과 원본 기록(D.q, D.answer)은 따로 저장한다. 꾸미기는 원본을 바꾸지 않는다. 오전 4시가 지난 장은 바꿀 수 없다.
(function () {
  var G = window.DT_LOGIC, CFG = window.DT_CFG, ST = window.DT_STORE, UI = window.DT_UI, el = UI.el, cur = null, edit = false, raw = false, sel = null;
  var RN = { PERFECT: "PERFECT", ASTEP: "A STEP", REST: "REST", NONE: "" };

  // 원본 기록 → 한 장의 기본 배치 (단위: 종이 너비 = 100)
  function autoItems(S, day) {
    var D = S.days[day] || { q: {} }, out = [], y = 22, memos = [], photos = [];
    out.push({ k: "head", type: "head", x: 7, y: 7, w: 86, text: UI.dayLabel(day) });
    G.questsFor(S, day).forEach(function (id) { var def = G.defOf(S, id), rec = D.q[id]; if (!rec) return; var r = G.result(def, rec);
      if (r !== "NONE") { out.push({ k: "q:" + id, type: "line", x: 8, y: y, w: 84, text: def.name, sub: RN[r] + (def.kind !== "single" && rec.secs > 0 ? " · " + UI.mins(rec.secs) : "") }); y += 7.4; }
      rec.memos.forEach(function (m) { if (m.text.trim()) memos.push({ k: "memo:" + m.id, type: "memo", text: m.text, sub: def.name }); });
      rec.photos.forEach(function (p) { photos.push({ k: "photo:" + p.id, type: "photo", pid: p.id, sub: def.name }); }); });
    (D.shots || []).forEach(function (p) { photos.push({ k: "shot:" + p.id, type: "photo", pid: p.id, sub: "세계 사진" }); });
    if (D.answer) { out.push({ k: "ans", type: "line", x: 8, y: y + 2, w: 84, text: "“" + D.answer.a + "”", sub: D.answer.q }); y += 17; }
    /* v4 (사용자 2026-12-20): 그날 답한 자기성찰 질문(시간별 대화 · 산책 질문 등)은 질문과 답이 함께 남는다. 내일 시간을 내기로 한 일도 그날 장에 남는다.
       높이는 글자 수로 어림한다(한 줄에 질문 22자 · 답 17자). 답하지 않은 질문은 여기에 없다. */
    var qa = (D.talk || []).filter(function (t) { return t.a; }).map(function (t) { return { k: "talk:" + t.id, q: t.q, a: t.a }; });
    (D.acts || []).forEach(function (a) { if (a.st === "done" || a.st === "prog" || a.note) qa.push({ k: "act:" + a.id, q: "오늘 시간을 내기로 한 일" + (a.st === "done" ? " · 마쳤어" : a.st === "prog" ? " · 조금 진행했어" : ""), a: a.text + (a.note ? " — " + a.note : "") }); });   // v5: 직접 체크한 일과 남긴 결과
    var tmn = D.tmNote || D.tomorrow; if (tmn && tmn.length) qa.push({ k: "tmn", q: "내일 시간을 내고 싶은 일", a: tmn.join(" · ") });
    qa.forEach(function (t) { var h = Math.ceil(t.q.length / 22) * 5.2 + Math.ceil(t.a.length / 17) * 6.5 + 4; out.push({ k: t.k, type: "qa", x: 8, y: y + 2, w: 84, q: t.q, text: t.a, h: h }); y += h; });
    y += 5;
    memos.concat(photos).forEach(function (it, i) { var col = i % 2, rowY = y + Math.floor(i / 2) * 47; it.x = col ? 53 : 8; it.y = rowY + (col ? 3 : 0); it.w = it.type === "memo" ? 40 : 38; it.rot = [-2.5, 2, 1.5, -1.8][i % 4]; it.c = i % 3; out.push(it); });
    return out;
  }
  function pageOf(S, day) { var D = G.dayOf(S, day); if (!D.page) D.page = { items: {}, texts: [] }; return D.page; }
  function merged(S, day) {     // 기본 배치 위에 꾸민 내용을 얹는다
    var D = S.days[day], pg = D && D.page, items = autoItems(S, day);
    if (!pg || raw) return items;
    items = items.filter(function (it) { var o = pg.items[it.k]; if (!o) return true; if (o.hidden) return false; ["x", "y", "rot", "tape", "fold"].forEach(function (f) { if (o[f] != null) it[f] = o[f]; }); return true; });
    pg.texts.forEach(function (t) { items.push({ k: "text:" + t.id, type: "txt", x: t.x, y: t.y, w: 60, text: t.text, free: t }); });
    return items;
  }
  function setItem(day, k, patch) { var S = ST.state; if (!G.editable(S, day)) return; var pg = pageOf(S, day);
    if (k.slice(0, 5) === "text:") pg.texts.forEach(function (t) { if ("text:" + t.id === k) for (var f in patch) t[f] = patch[f]; });
    else { var o = pg.items[k] || (pg.items[k] = {}); for (var f in patch) o[f] = patch[f]; }
    ST.save(); }

  UI.screen("record", { title: "성장 기록", draw: function (body) {
    var S = ST.state; if (!cur || cur > S.day) cur = S.day;
    var first = Object.keys(S.days).sort()[0] || S.day, can = G.editable(S, cur); if (!can) edit = false;
    body.appendChild(el("div", { class: "dnav sh" }, el("button", { text: "‹", "aria-label": "전날", disabled: cur <= first, onclick: function () { cur = G.addDays(cur, -1); sel = null; UI.rerender(true); } }),
      el("span", { text: UI.dayLabel(cur) + (cur === S.day ? " · 오늘" : "") }), el("button", { text: "›", "aria-label": "다음 날", disabled: cur >= S.day, onclick: function () { cur = G.addDays(cur, 1); sel = null; UI.rerender(true); } })));
    var tools = el("div", { class: "tools" });
    if (can) tools.appendChild(el("button", { class: "chip" + (edit ? " on" : ""), text: edit ? "꾸미기 끝" : "꾸미기", onclick: function () { edit = !edit; raw = false; sel = null; UI.rerender(true); } }));
    tools.appendChild(el("button", { class: "chip" + (raw ? " on" : ""), text: raw ? "꾸민 장 보기" : "원본 기록 보기", onclick: function () { raw = !raw; edit = false; sel = null; UI.rerender(true); } }));
    if (can && edit) { tools.appendChild(el("button", { class: "chip", text: "+ 글 쓰기", onclick: function () { var pg = pageOf(S, cur), id = "t" + (++S.seq); var ly = 16; merged(S, cur).forEach(function (it) { if (it.type === "line" || it.type === "txt") ly = Math.max(ly, it.y); }); pg.texts.push({ id: id, x: 8, y: ly + 9, text: "" }); ST.save(); sel = "text:" + id; UI.rerender(true); setTimeout(function () { var n = document.querySelector('[data-k="text:' + id + '"]'); if (n) n.focus(); }, 60); } }));
      tools.appendChild(el("button", { class: "chip", text: "처음 배치로", onclick: function () { S.days[cur].page = null; ST.save(); sel = null; UI.rerender(true); } })); }
    body.appendChild(tools);
    var items = merged(S, cur), H = 150; items.forEach(function (it) { H = Math.max(H, it.y + (it.h ? it.h + 4 : it.type === "memo" ? 46 : it.type === "photo" ? 52 : 12)); });
    var paper = el("div", { class: "paper" + (edit ? " edit" : "") }); paper.style.cssText = "width:100%;aspect-ratio:100/" + H;
    body.appendChild(paper);
    if (!can) paper.appendChild(el("div", { class: "stamp", text: "확정된 기록" }));
    var u = 1;
    function place() { u = paper.clientWidth / 100; paper.style.setProperty("--u", u + "px"); paper.style.fontSize = u + "px"; }
    items.forEach(function (it) {
      var n;
      if (it.type === "head") n = el("div", { class: "pi head", text: it.text });
      else if (it.type === "line") n = el("div", { class: "pi line" }, it.text, " ", el("small", { text: it.sub || "" }));
      else if (it.type === "qa") n = el("div", { class: "pi line qa" }, el("small", { text: it.q }), el("div", { text: it.text }));
      else if (it.type === "txt") { n = el("div", { class: "pi txt", text: it.text }); if (edit) { n.contentEditable = "true"; n.addEventListener("input", function () { it.free.text = n.innerText; ST.save(); }); } }
      else if (it.type === "memo") n = el("div", { class: "pi memo c" + it.c + (it.tape ? " tape" : "") + (it.fold ? " fold" : "") }, el("small", { text: it.sub }), it.text);
      else { var img = el("img", { alt: "" }); ST.photoUrl(it.pid).then(function (url) { if (url) img.src = url; }); n = el("div", { class: "pi photo" + (it.tape ? " tape" : "") }, img, el("small", { text: it.sub })); }
      n.dataset.k = it.k; n.style.left = it.x + "%"; n.style.top = (it.y / H * 100) + "%"; if (it.w) n.style.width = it.w + "%"; if (it.rot) n.style.transform = "rotate(" + it.rot + "deg)";
      if (sel === it.k) n.classList.add("sel");
      if (edit && it.type !== "head") drag(n, it, paper, H, function () { return u; });
      paper.appendChild(n);
    });
    requestAnimationFrame(place); setTimeout(place, 50);
    if (!items.some(function (it) { return it.type !== "head"; })) paper.appendChild(el("div", { class: "pi line", style: "left:8%;top:16%;opacity:.5", text: cur === S.day ? "오늘의 기록이 여기에 모여요." : "이날은 남긴 기록이 없어요." }));
    if (edit && sel) { var it = items.filter(function (x) { return x.k === sel; })[0]; if (it) {
      var bar = el("div", { class: "ibar" }), deco = it.type === "memo" || it.type === "photo";
      var b = function (t, f) { bar.appendChild(el("button", { class: "chip", text: t, onclick: function () { f(); UI.rerender(true); } })); };
      if (deco) b(it.tape ? "테이프 떼기" : "테이프 붙이기", function () { setItem(cur, sel, { tape: !it.tape }); });
      if (it.type === "memo") b(it.fold ? "모서리 펴기" : "모서리 접기", function () { setItem(cur, sel, { fold: !it.fold }); });
      if (deco) { b("↺", function () { setItem(cur, sel, { rot: (it.rot || 0) - 3 }); }); b("↻", function () { setItem(cur, sel, { rot: (it.rot || 0) + 3 }); }); }
      b(it.type === "txt" ? "글 지우기" : "이 장에서 빼기", function () { if (it.type === "txt") { var pg = pageOf(S, cur); pg.texts = pg.texts.filter(function (t) { return t !== it.free; }); ST.save(); } else setItem(cur, sel, { hidden: true }); sel = null; });
      body.appendChild(bar); } }
    body.appendChild(el("div", { class: "note sh", style: "margin:12px 4px 0", text: raw ? "원본 기록이에요. 꾸미기로 빼거나 옮겨도 원본은 그대로 남아요." : can ? (edit ? "끌어서 옮기고, 눌러서 고른 뒤 아래 단추로 꾸며요. 꾸미기는 선택이고 보상은 없어요." : "퀘스트에서 남긴 기록·메모·사진이 그대로 모였어요. ‘꾸미기’로 자유롭게 고칠 수 있어요.") : "오전 4시가 지나 확정된 장이에요. 바꿀 수 없어요." }));
  } });
  function drag(n, it, paper, H, unit) {
    var st = null;
    n.addEventListener("pointerdown", function (e) { if (it.type === "txt" && document.activeElement === n) return; st = { x: e.clientX, y: e.clientY, ox: it.x, oy: it.y, moved: false }; try { n.setPointerCapture(e.pointerId); } catch (x) {} });
    n.addEventListener("pointermove", function (e) { if (!st) return; var u = unit(), dx = (e.clientX - st.x) / u, dy = (e.clientY - st.y) / u; if (!st.moved && Math.abs(dx) + Math.abs(dy) < 1.2) return; st.moved = true; n.classList.add("drag");
      it.x = Math.max(-5, Math.min(95, st.ox + dx)); it.y = Math.max(0, Math.min(H - 6, st.oy + dy)); n.style.left = it.x + "%"; n.style.top = (it.y / H * 100) + "%"; });
    function end() { if (!st) return; var moved = st.moved; st = null; n.classList.remove("drag"); if (moved) setItem(cur, it.k, { x: it.x, y: it.y }); if (sel !== it.k || moved) { sel = it.k; if (!(it.type === "txt" && !moved)) UI.rerender(true); else { sel = it.k; } } }
    n.addEventListener("pointerup", end); n.addEventListener("pointercancel", end);
  }
})();
