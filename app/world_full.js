// The world screen is the world only (user, 2026-12-04: "세계 화면에는 메뉴도 숨김으로 처리되고 세계 화면만"): the block world
// fills the whole screen; the header, level bar, menu and info windows are hidden. One small button in the corner opens a
// panel (menu: 퀘스트 / 스테이터스 / 일기장, the world mood, the growth window, an emergency quest if one waits); the panel
// closes back to the world. Wraps DT_WORLD_UI.view without changing it (app/world_ui.js keeps the content).
(function () {
  "use strict";
  function wrap() {
    var W = window.DT_WORLD_UI;
    if (!W || W.__full) return;
    var orig = W.view;
    W.__full = true;
    W.view = function (ctx) {
      var inner = orig(ctx), el = ctx.el;
      var scene = inner.querySelector(".w-scene");
      var layer = el("div", { class: "wf-layer" });
      if (scene) { scene.parentNode.removeChild(scene); layer.appendChild(scene); }
      // the rest of the world tab (emergency quest, moods, growth window) goes into the panel
      var emergency = !!inner.querySelector(".w-emergency");
      var panel = el("div", { class: "wf-panel", role: "dialog", "aria-modal": "true", "aria-label": "메뉴" });
      var close = el("button", { type: "button", class: "wf-close", "aria-label": "닫기", text: "✕" });
      var I = window.DT_I18N, tt = function (k, ko) { try { return I && I.has && I.has(k) ? I.t(k) : ko; } catch (e) { return ko; } };
      var nav = el("div", { class: "wf-nav" }, [["quests", "shell.tab.quests", "퀘스트"], ["status", "shell.tab.status", "스테이터스"], ["diary", "shell.tab.diary", "일기장"]].map(function (t) {
        return el("button", { type: "button", class: "sys-btn wf-go", text: tt(t[1], t[2]), onclick: function () { ctx.go(t[0]); } });
      }));
      // the language picker lives here too (the world screen hides the header where it normally is)
      var langSel = null;
      if (I && I.LANGS) {
        langSel = el("select", { class: "wf-lang", "aria-label": tt("shell.lang", "언어") }, I.LANGS.map(function (l) { var o = el("option", { value: l.code, text: l.name }); if (l.code === I.lang()) o.selected = true; return o; }));
        langSel.addEventListener("change", function () { try { I.setLang(langSel.value); } catch (e) { /* keep */ } ctx.render(); });
      }
      panel.appendChild(el("div", { class: "wf-head" }, [el("span", { class: "sys-cap", text: "DREAM TREE / SYSTEM" }), langSel, close]));
      panel.appendChild(nav);
      // the resonance field experiment (six fictional test persons; handoff v2) - a separate page, it writes nothing to the game
      panel.appendChild(el("a", { class: "sys-btn wf-go wf-field", href: "love.html", text: tt("shell.field", "공명 생태 실험 · 6개체") }));
      // first look vs now (development note 2026-12-09, section 10): the same framing, the tree at Lv 1 and at the player's level. Data unchanged.
      var cmpOn = false, cmpLv = ctx.level(), cmpBtn = el("button", { type: "button", class: "sys-btn wf-go", text: tt("shell.compare.first", "처음 모습 보기") });
      cmpBtn.addEventListener("click", function () {
        var f2 = scene ? scene.querySelector("iframe") : null, kk = 1; try { var ci = ctx.core(); if (ci && !ci.error) kk = ci.k; } catch (e) { /* none */ }
        if (!f2 || !window.DT_WORLD_LINK) return;
        cmpOn = !cmpOn; window.DT_WORLD_LINK.preview(f2, cmpOn ? 1 : cmpLv, kk); if (!cmpOn) { try { f2.contentWindow.__dtPreview = 0; } catch (e) { /* frame gone */ } }
        cmpBtn.textContent = cmpOn ? tt("shell.compare.now", "지금 모습으로") : tt("shell.compare.first", "처음 모습 보기");
        if (cmpOn) open(false);
      });
      if (cmpLv > 1) panel.appendChild(el("div", { class: "wf-nav wf-nav2" }, [cmpBtn, el("span", { class: "sys-muted", text: I && I.has && I.has("shell.compare.note") ? I.t("shell.compare.note", { lv: cmpLv }) : "" })]));
      // auto-rotation of the view on / off (user 2026-12-09); kept in this browser
      var spinOff = false; try { spinOff = localStorage.getItem("dreamtree.v1.spin") === "0"; } catch (e) { /* no storage */ }
      var spinBtn = el("button", { type: "button", class: "sys-btn wf-go", text: spinOff ? "자동 회전 켜기" : "자동 회전 끄기" });
      spinBtn.addEventListener("click", function () {
        spinOff = !spinOff; try { localStorage.setItem("dreamtree.v1.spin", spinOff ? "0" : "1"); } catch (e) { /* no storage */ }
        var f3 = scene ? scene.querySelector("iframe") : null; try { if (f3 && f3.contentWindow.dreamScene) f3.contentWindow.dreamScene.set({ spin: !spinOff }); } catch (e) { /* frame gone */ }
        spinBtn.textContent = spinOff ? "자동 회전 켜기" : "자동 회전 끄기";
      });
      panel.appendChild(el("div", { class: "wf-nav wf-nav2" }, [spinBtn]));
      // admin: the block scene's own build mode (its build tab and tools) and the developer tab
      var fr = scene ? scene.querySelector("iframe") : null, building = false;
      var buildBtn = el("button", { type: "button", class: "sys-btn wf-go", text: "건설 모드 켜기" });
      buildBtn.addEventListener("click", function () {
        building = !building;
        try { if (fr && fr.contentWindow) fr.contentWindow.postMessage({ dream: { buildUI: building, build: building } }, "*"); } catch (e) { /* frame gone */ }
        buildBtn.textContent = building ? "건설 모드 끄기" : "건설 모드 켜기";
        ctx.log("world", "관리자: 건설 모드 " + (building ? "켬" : "끔"));
        if (building) open(false);                                  // back to the world to build
      });
      var devBtn = el("button", { type: "button", class: "sys-btn wf-go", text: "관리자 탭", onclick: function () { if (ctx.devEnable) ctx.devEnable(); ctx.go("dev"); } });
      // admin: preview the tree at any level 1..999 (growth by level, G(L) after 60); the player's data do not change
      var lvNow = ctx.level(), lvOut = el("b", { text: "Lv " + lvNow });
      var range = el("input", { type: "range", min: "1", max: "999", step: "1", value: String(lvNow), "aria-label": "나무 크기 미리보기 레벨", class: "wf-range" });
      range.addEventListener("input", function () { lvOut.textContent = "Lv " + range.value; });
      range.addEventListener("change", function () {
        var L = +range.value, kk = 1; try { var ci = ctx.core(); if (ci && !ci.error) kk = ci.k; } catch (e) { /* none */ }
        var r = window.DT_WORLD_LINK && fr ? window.DT_WORLD_LINK.preview(fr, L, kk) : null;
        lvOut.textContent = "Lv " + L + (r ? " · 성장 " + Math.round(100 * (r.growth - 0.3) / 0.7) + "% · 크기 ×" + r.G.toFixed(3) : "");
      });
      var back = el("button", { type: "button", class: "sys-btn wf-go", text: "내 레벨로", onclick: function () { range.value = String(lvNow); range.dispatchEvent(new Event("change")); try { fr.contentWindow.__dtPreview = 0; } catch (e) { /* frame gone */ } } });
      // admin: look at the world under any day's saju score (user 2026-12-09). Display only: the scene gets the chosen score live; nothing is recorded
      var RS = window.DT_RESONANCE, rsRow = null;
      if (RS && RS.setPreview) {
        var pv0 = RS.preview(), rsOut = el("b", { text: "" }), ELN = ["목", "화", "토", "금", "수"];
        var rsRange = el("input", { type: "range", min: "0", max: "100", step: "1", value: String(pv0 ? pv0.score : 50), "aria-label": "공명 점수 미리보기", class: "wf-range" });
        var rsMain = el("select", { class: "sys-btn", "aria-label": "필요한 기운(주)" }, ELN.map(function (n, i) { return el("option", { value: String(i), text: "주 " + n }); })), rsSec = el("select", { class: "sys-btn", "aria-label": "필요한 기운(보조)" }, ELN.map(function (n, i) { return el("option", { value: String(i), text: "보조 " + n }); }));
        rsMain.value = String(pv0 && pv0.main >= 0 ? pv0.main : 0); rsSec.value = String(pv0 && pv0.second >= 0 ? pv0.second : 1);
        var rsShow = function () { var v = +rsRange.value; rsOut.textContent = (RS.preview() ? "점수 " : "실제 값 · 고르면 ") + v + (v < 45 ? " 낮음" : v > 55 ? " 높음" : " 중립"); };
        var rsSend = function () {
          var p = { score: +rsRange.value, main: +rsMain.value, second: +rsSec.value, k: 0.5 }; RS.setPreview(p);
          try { if (fr && fr.contentWindow) fr.contentWindow.postMessage({ dream: RS.previewParams(p) }, "*"); } catch (e) { /* frame gone */ }
          rsShow();
        };
        rsRange.addEventListener("input", rsSend); rsMain.addEventListener("change", rsSend); rsSec.addEventListener("change", rsSend);
        var rsOff = el("button", { type: "button", class: "sys-btn wf-go", text: "실제 점수로", onclick: function () { RS.setPreview(null); ctx.log("world", "관리자: 공명 미리보기 끔"); ctx.render(); } });
        rsRow = el("div", { class: "wf-prev" }, [el("span", { class: "sys-muted", text: "사주 점수에 따른 세계 미리보기 (기록은 바뀌지 않음)" }), rsOut, rsRange, el("div", { class: "wf-nav wf-nav2" }, [rsMain, rsSec]), rsOff]);
        rsShow();
      }
      // admin: the sky at any hour of today (user 2026-12-09 "시각 바꾸기"). Display only: dot sky, sun, stars and satellites read ctx.skyClock; records keep the real clock
      var skRow = null;
      if (ctx.setSkyHour) {
        var hh = function (h) { var m = Math.round(h * 60); return ("0" + Math.floor(m / 60) % 24).slice(-2) + ":" + ("0" + m % 60).slice(-2); };
        var sk0 = ctx.skyHour(), skOut = el("b", { text: "" }), nowD = new Date(ctx.clock());
        var skRange = el("input", { type: "range", min: "0", max: "23.75", step: "0.25", value: String(sk0 !== null ? sk0 : nowD.getHours() + nowD.getMinutes() / 60), "aria-label": "하늘 시각 미리보기", class: "wf-range" });
        var skShow = function () { skOut.textContent = ctx.skyHour() === null ? "실제 시각 · 움직이면 " + hh(+skRange.value) : "오늘 " + hh(+skRange.value); };
        skRange.addEventListener("input", function () { ctx.setSkyHour(+skRange.value); skShow(); });
        skRange.addEventListener("change", function () { ctx.log("world", "관리자: 하늘 시각 미리보기 " + hh(+skRange.value)); });
        var skQuick = [["저녁 18:00", 18], ["밤 21:00", 21], ["새벽 4:00", 4]].map(function (q) { return el("button", { type: "button", class: "sys-btn", text: q[0], onclick: function () { skRange.value = String(q[1]); ctx.setSkyHour(q[1]); skShow(); open(false); } }); });
        var skOff = el("button", { type: "button", class: "sys-btn wf-go", text: "실제 시각으로", onclick: function () { ctx.setSkyHour(null); var d = new Date(ctx.clock()); skRange.value = String(d.getHours() + d.getMinutes() / 60); skShow(); ctx.log("world", "관리자: 하늘 시각 미리보기 끔"); } });
        // the next moment both satellites cover the hero's star (user 2026-12-09 "두 개가 용사의 별을 가리는 순간의 연출을 볼 수 있어?"):
        // searched on the night sky's own law (A's overlap instants, both discs over the star), shown from 10 minutes before
        var skTwo = null, NLg = window.DT_NIGHT_LINK && window.DT_NIGHT_LINK.logic;
        if (ctx.setSkyAt && NLg && NLg.sky && NLg.overlapMs) {
          var twoAt = function () {
            var h = NLg.heroScene(), k0 = Math.max(0, NLg.sky(ctx.clock()).nextOverlap.k - 1);
            for (var k = k0; k < k0 + 60; k++) { var ms = NLg.overlapMs(k); for (var dm = -120; dm <= 120; dm += 5) { var c = NLg.sky(ms + dm * 60000); if (NLg.angle(c.A.v, h) < c.A.r && NLg.angle(c.B.v, h) < c.B.r && ms + dm * 60000 > ctx.clock() - 86400000) return ms + dm * 60000; } }
            return null;
          };
          skTwo = el("button", { type: "button", class: "sys-btn", text: "두 위성이 용사의 별을 가리는 순간", onclick: function () {
            var t = twoAt(); if (t === null) { skOut.textContent = "앞으로 60번의 겹침 안에 없음"; return; }
            ctx.setSkyAt(t - 600000); var d = new Date(t); skOut.textContent = (d.getMonth() + 1) + "월 " + d.getDate() + "일 " + hh(d.getHours() + d.getMinutes() / 60) + " 10분 전부터";
            ctx.log("world", "관리자: 하늘 미리보기 = 두 위성이 용사의 별을 가리는 순간 " + d.toString()); open(false); } });
        }
        skRow = el("div", { class: "wf-prev" }, [el("span", { class: "sys-muted", text: "하늘 시각 미리보기 (기록은 바뀌지 않음)" }), skOut, skRange, el("div", { class: "wf-nav wf-nav2" }, skQuick), skTwo, skOff].filter(Boolean));
        skShow();
      }
      panel.appendChild(el("div", { class: "wf-admin" }, [el("span", { class: "sys-cap", text: "관리자" }), el("div", { class: "wf-nav wf-nav2" }, [buildBtn, devBtn]), rsRow, skRow,
        el("div", { class: "wf-prev" }, [el("span", { class: "sys-muted", text: "나무 크기 미리보기 (기록은 바뀌지 않음)" }), lvOut, range, back])]));
      panel.appendChild(inner);
      var btn = el("button", { type: "button", class: "wf-menu" + (emergency ? " wf-alert" : ""), "aria-label": "메뉴 열기", "aria-expanded": "false" }, [el("span", { class: "wf-bars", "aria-hidden": "true" })]);
      function open(on) {
        panel.classList.toggle("on", on); btn.setAttribute("aria-expanded", String(on));
        if (on && window.DT_FX) window.DT_FX.play("open");
      }
      btn.addEventListener("click", function () { open(!panel.classList.contains("on")); });
      close.addEventListener("click", function () { open(false); });
      panel.addEventListener("click", function (e) { if (e.target === panel) open(false); });
      layer.appendChild(btn);
      layer.appendChild(panel);
      if (emergency) open(true);                                  // a waiting emergency quest is shown at once
      document.body.classList.add("world-full");                  // the shell's header, level bar and menu hide (game.js resets the class on every redraw)
      return layer;
    };
  }
  if (window.DT_WORLD_UI) wrap(); else document.addEventListener("DOMContentLoaded", wrap);
  window.DT_WORLD_FULL = { wrap: wrap };
})();
