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
      panel.appendChild(el("div", { class: "wf-admin" }, [el("span", { class: "sys-cap", text: "관리자" }), el("div", { class: "wf-nav wf-nav2" }, [buildBtn, devBtn]),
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
