// Dream Tree v3 시험판 — 기존 세계 위에서 달라지는 화면 두 곳 (screens.js 는 고치지 않고 뒤에서 덮는다).
// 1) 오늘의 운세: 모의값 대신 기존 드림트리의 운세 카드(app/fortune.html) + Core 값 (기존 사주 메뉴와 같은 읽기).
// 2) 설정의 그래픽: 기존 세계가 받지 않는 항목(그림자 · 해상도)은 보이지 않는다.
(function () {
  var UI = window.DT_UI, WD = window.DT_WORLD, el = UI.el;
  /* 하루 마무리 알림 (사용자 2026-12-20: 세 질문은 "하루의 마무리에서 리마인드 해야하는 가장 핵심 플레이 방식").
     저녁(reviewHour 시부터 오전 4시 전까지)에 세계 화면을 보고 있고 하루 돌아보기를 아직 안 했으면 하루에 한 번 알린다. 앱이 꺼져 있을 때는 알리지 못한다. */
  (function () {
    var ST = window.DT_STORE, G = window.DT_LOGIC, CFG = window.DT_CFG;
    function remind() {
      var S = ST.state, B = document.body.classList; if (!S || B.contains("boot") || B.contains("menu") || B.contains("sheet") || document.querySelector(".modal") || document.hidden) return;
      var h = new Date(ST.now()).getHours(), key = "rv" + S.day;
      if (!(h >= CFG.TEMP.reviewHour || h < CFG.LOCKED.resetHour) || (S.seen && S.seen[key])) return;
      var def = G.defOf(S, "REFLECT"), rec = S.days[S.day] && S.days[S.day].q.REFLECT; if (!def || (rec && (rec.done || rec.rest))) return;
      ST.act(function (s) { s.seen = s.seen || {}; s.seen[key] = 1; });
      UI.modal(function (box, close) {
        box.appendChild(el("h3", { text: "하루 마무리" }));
        box.appendChild(el("div", { style: "font-size:14px;line-height:1.6;margin-bottom:14px", text: "오늘을 돌아보고, 내일 시간을 낼 일 두세 가지를 정할 시간이에요." }));
        box.appendChild(el("div", { class: "row", style: "gap:8px" }, el("button", { class: "btn", style: "flex:1", text: "나중에", onclick: close }),
          el("button", { class: "btn g", style: "flex:1", text: "지금 하기", onclick: function () { close(); UI.open("qdetail", "REFLECT"); } })));
      });
    }
    setInterval(remind, 5000);
  })();
  UI.screen("fortune", { title: "오늘의 운세", draw: function (body) {
    var f = WD.fortune();
    if (!f) { body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "note", text: "태어난 날의 정보가 있어야 볼 수 있어요." }))); return; }
    window.DT_FORTUNE = f;                                    // 카드가 읽어 가는 자리 (app/fortune.html: window.parent.DT_FORTUNE)
    body.appendChild(el("iframe", { class: "fcard", title: "오늘의 운세", src: "../app/fortune.html?v=1211r", scrolling: "no" }));
    body.appendChild(el("div", { class: "card glass sh" }, el("div", { class: "note", text: "세기와 방향은 따로 봐요. 세기가 크다고 좋은 날이라는 뜻은 아니에요. 계산식은 아직 검증 중인 후보예요." }),
      el("div", { class: "note", style: "margin-top:6px", text: "운세는 결과를 정하지 않아요. 오늘의 환경을 알려 줄 뿐이고, 낮은 날에도 보상은 줄지 않아요." })));
  } });
  var set0 = UI.defs && UI.defs.setting;
  if (set0) UI.screen("setting", { title: set0.title, draw: function (body, arg, head) {
    set0.draw(body, arg, head);
    Array.prototype.forEach.call(body.querySelectorAll(".seg"), function (seg) {
      var row = seg.parentNode, lab = row && row.querySelector(".sub");
      if (lab && (lab.textContent === "그림자" || lab.textContent === "해상도")) row.remove();
    });
  } });
})();
