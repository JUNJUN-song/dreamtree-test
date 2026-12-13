// The player's origin chart on the status screen (사주 원국): the four pillars as the Core reads them (DT_ENGINE.originChart),
// each character in its element colour (decision 14: 목 초록, 화 붉은, 토 노랑, 금 하양, 수 하늘), the ten god of every stem and
// of every branch's main hidden stem (본기) against the day master, the Core's five-element shares, the ten-god tendency
// (decision 135: used for the survey only), and how the origin shows in the world (tree form and colours, master handoff 2.4).
// The player's own chart on their own device. Classes "sj-".
(function () {
  "use strict";
  var STEM = "甲乙丙丁戊己庚辛壬癸", STEM_KO = "갑을병정무기경신임계", BR = "子丑寅卯辰巳午未申酉戌亥", BR_KO = "자축인묘진사오미신유술해";
  var BR_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];               // 목0 화1 토2 금3 수4
  var BR_MAIN = "癸己甲乙戊丙丁己庚辛戊壬";                        // main hidden stem (본기)
  var EL_KO = ["목", "화", "토", "금", "수"], EL_HEX = ["#5fbf6a", "#ef6a4f", "#e8c25a", "#e9edf2", "#62b8ef"];
  var EL_FORM = ["가지·잔가지·수관이 풍성해짐", "꽃·발광·반짝이 가루가 늘어남", "뿌리와 섬 바닥이 깊어짐", "줄기와 가지가 곧고 정돈됨", "물길이 굵어지고 흐름"];
  var COLS = [[3, "시주"], [2, "일주"], [1, "월주"], [0, "년주"]];
  function stemEl(c) { return Math.floor(STEM.indexOf(c) / 2); }

  function view(ctx) {
    var el = ctx.el, E = window.DT_ENGINE, win = el("div", { class: "sys-win sj-win" });
    win.appendChild(el("p", { class: "sys-cap", text: "SYSTEM · ORIGIN" }));
    win.appendChild(el("h2", { class: "sys-sub", text: "개인 근원 · 사주 원국" }));
    var mode = ctx.originMode, chart = ctx.originChart ? ctx.originChart() : null;
    if (!chart) {
      win.appendChild(el("p", { class: "sys-muted sj-center", text: mode === "six" ? "삼주육자: 시주 없이 저장했습니다. 지금의 Core 0.7.0은 출생 시각이 있어야 원국을 계산하므로 다음 Core 판에서 계산합니다."
        : mode === "none" ? "미입력: 목·화·토·금·수 1:1:1:1:1 공통 근원으로 시작했습니다." : "원국을 읽을 수 없습니다." }));
    } else {
      var dm = chart.dayMaster, grid = el("div", { class: "sj-grid" });
      COLS.forEach(function (c) {
        var p = chart.pillars[c[0]], s = p[0], b = p[1], se = stemEl(s), bi = BR.indexOf(b), be = BR_EL[bi];
        var sGod = c[0] === 2 ? "일간" : E.tenGod(s, dm), bGod = E.tenGod(BR_MAIN[bi], dm);
        grid.appendChild(el("div", { class: "sj-col" + (c[0] === 2 ? " sj-day" : "") }, [
          el("span", { class: "sj-label", text: c[1] }),
          el("span", { class: "sj-god", text: sGod }),
          el("span", { class: "sj-ch", style: "color:" + EL_HEX[se] + ";border-color:" + EL_HEX[se] + "66", text: s }),
          el("span", { class: "sj-ko", text: STEM_KO[STEM.indexOf(s)] + " · " + EL_KO[se] }),
          el("span", { class: "sj-ch", style: "color:" + EL_HEX[be] + ";border-color:" + EL_HEX[be] + "66", text: b }),
          el("span", { class: "sj-ko", text: BR_KO[bi] + " · " + EL_KO[be] }),
          el("span", { class: "sj-god", text: bGod })]));
      });
      win.appendChild(grid);
      win.appendChild(el("p", { class: "sys-muted sj-center", text: chart.source === "saju-program" ? "원국: 사주 프로그램(Genesis Natal SDK " + ((chart.program && chart.program.label) || "0.6.2a3") + ")" : "원국: Core 임시 계산(사주 프로그램을 불러오지 못했습니다)" }));
      win.appendChild(el("p", { class: "sys-muted sj-center", text: "일간 " + dm + "(" + STEM_KO[STEM.indexOf(dm)] + ", " + EL_KO[stemEl(dm)] + ") 기준 십성 · 지지 아래는 본기의 십성" }));
    }
    // five-element shares (Core) and what they do in the world
    var sh = ctx.elements && ctx.elements.shares;
    if (sh) {
      win.appendChild(el("p", { class: "sys-cap sj-sec", text: "오행 비중 (" + ctx.elements.source + ")" }));
      var bar = el("div", { class: "sj-bar" });
      sh.forEach(function (v, i) { if (v > 0) bar.appendChild(el("i", { style: "flex:" + v + ";background:" + EL_HEX[i], title: EL_KO[i] + " " + (100 * v).toFixed(0) + "%" })); });
      win.appendChild(bar);
      var rows = el("div", { class: "sj-rows" });
      var order = [0, 1, 2, 3, 4].sort(function (a, b) { return sh[b] - sh[a] || a - b; });
      order.forEach(function (i) {
        rows.appendChild(el("div", { class: "sj-row" }, [el("span", { class: "sj-dot", style: "background:" + EL_HEX[i] }),
          el("b", { text: EL_KO[i] + " " + (100 * sh[i]).toFixed(1) + "%" }), el("span", { class: "sys-muted", text: EL_FORM[i] })]));
      });
      win.appendChild(rows);
    }
    var t = ctx.originTendency ? ctx.originTendency() : null;
    if (t && t.gods) {
      var gods = Object.keys(t.gods).sort(function (a, b) { return t.gods[b] - t.gods[a]; }).slice(0, 3);
      win.appendChild(el("p", { class: "sys-cap sj-sec", text: "타고난 성향 (십성)" }));
      win.appendChild(el("div", { class: "sj-gods" }, gods.map(function (g) { return el("span", { class: "sj-pill", text: g + " " + (100 * t.gods[g]).toFixed(0) + "%" }); })));
      win.appendChild(el("p", { class: "sys-muted", text: "십성은 첫 설문의 질문을 고르는 데만 씁니다. 실제 노력으로 오른 능력치는 사주로 바꾸지 않습니다(결정 135)." }));
    }
    var info = null; try { info = ctx.core(); } catch (e) { info = null; }
    win.appendChild(el("p", { class: "sys-cap sj-sec", text: "근원 공명 (Genesis Core " + (E && E.info ? E.info.coreVersion : "") + ")" }));
    win.appendChild(el("p", { class: "sys-muted", text: info && !info.error ? "자기 성장 진폭 k = " + info.k.toFixed(6) + " · 확정 발현 " + info.events.length + "건 — 나무 크기는 레벨 × (1 + 0.15·ln k), 발현마다 나무가 빛납니다."
      : info && info.error ? "Core 읽기 오류: " + info.error : "이 근원 입력 방식은 다음 Core 판에서 공명을 계산합니다." }));
    return win;
  }
  // the Korean reading of one pillar ("甲子" -> "갑자"); "" when it is not a pillar. Used by the time screen of app/shell2.js
  function readKo(p) { var a = STEM.indexOf(p && p[0]), b = BR.indexOf(p && p[1]); return a < 0 || b < 0 ? "" : STEM_KO[a] + BR_KO[b]; }
  window.DT_SAJU_UI = { view: view, readKo: readKo };
})();
