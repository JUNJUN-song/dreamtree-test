// Admin tools in the developer tab: level management with the real rules (the test clock moves day by day, every basic
// mission can be completed first, each day is confirmed at 04:00 as usual), and replays of the level-up window, the
// world's level-up wave and the manifestation flares. Writes test records into this device's ledger - meant for a test.
(function () {
  "use strict";
  var LEVELS = [2, 5, 10, 15, 20, 30, 60];
  function view(ctx) {
    var el = ctx.el, box = el("div", { class: "sys-tile dt-admin" });
    box.appendChild(el("p", { class: "sys-cap", text: "관리자 · 레벨 관리 (실제 규칙으로 진행)" }));
    var out = el("p", { class: "sys-muted", text: "현재 LEVEL " + ctx.level() + " · 시험 기록이 이 기기의 원장에 섞입니다. 끝나면 '데모 데이터 초기화'." });
    function warnOk(msg) { return confirm(msg + "\n\n이 기기의 기록에 시험 기록이 들어갑니다. 계속할까요?"); }
    function row(kids) { return el("div", { class: "sys-row", style: "flex-wrap:wrap;justify-content:flex-start;gap:6px;margin:6px 0" }, kids); }
    function btn(text, fn) { return el("button", { type: "button", class: "sys-btn", text: text, onclick: fn }); }
    box.appendChild(row([
      btn("오늘 미션 모두 완료", function () {
        var pv = ctx.preview(); if (!pv) { out.textContent = "오늘 미션일은 이미 확정됐습니다."; return; }
        var st = {}; pv.statuses.forEach(function (s) { st[s[0]] = s[1]; });
        ctx.cfg.basicMissions.forEach(function (m) { if (st[m.id] !== "complete") { try { ctx.record("mission", m.id, "complete"); } catch (e) { /* skip */ } } });
        ctx.render();
      }),
      btn("+1일 (모두 완료 후 확정)", function () { if (warnOk("하루를 모두 완료로 기록하고 다음 날로 넘깁니다.")) ctx.devAdvance(1, { completeAll: true }); }),
      btn("+7일", function () { if (warnOk("7일 동안 매일 모두 완료로 기록합니다.")) ctx.devAdvance(7, { completeAll: true }); }),
    ]));
    box.appendChild(row(LEVELS.map(function (L) {
      return btn("Lv " + L + "까지", function () {
        if (ctx.level() >= L) { out.textContent = "이미 LEVEL " + ctx.level() + "입니다."; return; }
        if (!warnOk("매일 기본 미션 10개를 모두 완료한 것으로 하루씩 넘겨 LEVEL " + L + "에 닿을 때까지 진행합니다.")) return;
        ctx.devAdvance(500, { completeAll: true, toLevel: L });
      });
    })));
    box.appendChild(row([
      btn("레벨업 창 다시 보기", function () {
        var p = ctx.load("dreamtree.v1.progress"); if (!p) { out.textContent = "진행 기록이 없습니다."; return; }
        p.seenLevel = Math.max(1, ctx.level() - 1); ctx.save("dreamtree.v1.progress", p); ctx.go("quests");
      }),
      btn("세계 레벨업 방출파 보기", function () { ctx.save("dreamtree.v1.worldseen.lv", Math.max(1, ctx.level() - 1)); ctx.go("world"); }),
      btn("발현 빛 다시 보기", function () { ctx.save("dreamtree.v1.worldseen", { n: 0 }); ctx.go("world"); }),
      btn(localStorage.getItem("dreamtree.v1.showbuild") ? "건설·레벨 버튼 숨기기" : "건설·레벨 버튼 보이기", function () {   /* the scene's own build and level buttons: hidden for players, shown for the admin */
        try { if (localStorage.getItem("dreamtree.v1.showbuild")) localStorage.removeItem("dreamtree.v1.showbuild"); else localStorage.setItem("dreamtree.v1.showbuild", "1"); } catch (e) { /* private mode */ }
        location.reload();
      }),
      btn("시작 화면으로 돌아가기", function () {   /* only the start-flow step is cleared (same as removing "dreamtree.v1.flow"); origin, survey and records stay */
        try { localStorage.removeItem("dreamtree.v1.flow"); } catch (e) { /* private mode */ }
        location.reload();
      }),
    ]));
    box.appendChild(out);
    return box;
  }
  window.DT_DEV_TOOLS = { view: view };
})();
