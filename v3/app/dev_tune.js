// Tuning panel (developer tool, 2026-12-04). Open the app with "?tune" in the address: sliders change the effect values live on
// the title screen, so the look is settled by eye instead of by asking for "a little more". Nothing is saved into the game:
// the values live in this browser only (localStorage "dt.tune") and "값 복사" gives the numbers to hand over.
(function () {
  "use strict";
  if (!/[?&#]tune\b/.test(location.search + location.hash)) return;
  var KEY = "dt.tune";
  // id, label, min, max, step, default, where: w = light wave CFG, f = scene TUNE, s = tap sparkle, c = CSS variable (px)
  var ITEMS = [
    ["all", "공명빛 전체 세기(작을수록 연함)", 0, 2, 0.01, 0.16, "f"],
    ["wall", "빛 고리 높이", 0.05, 1.5, 0.01, 0.19, "w"],
    ["trail", "빛 고리 꼬리 폭", 0.1, 2.5, 0.01, 2.11, "w"],
    ["ringT", "섬 끝까지 퍼지는 시간(초)", 0.5, 8, 0.1, 2.6, "w"],
    ["ease", "감속 세기(클수록 끝에서 느림)", 1, 6, 0.1, 2.8, "f"],
    ["ring2", "둘째 고리 지연(초)", 0, 3, 0.05, 0.2, "w"],
    ["T", "연출 전체 길이(초)", 2, 12, 0.1, 7, "w"],
    ["glow", "나무 밝아짐", 0, 1, 0.01, 0.43, "w"],
    ["ring", "바닥 빛 세기", 0, 5, 0.05, 1.1, "f"],
    ["fade", "바닥 빛이 옅어지기 시작하는 지점(0~1)", 0.1, 1.2, 0.01, 0.65, "f"],
    ["shell", "하늘로 퍼지는 큰 빛 세기", 0, 3, 0.05, 0.45, "f"],
    ["piece", "큰 나무의 빛 조각 크기(작은 블록 배수)", 0.25, 4, 0.05, 1.25, "f"],
    ["smallN", "작은 나무의 빛 조각 개수(큰 나무 대비)", 0.05, 1, 0.01, 0.35, "f"],
    ["smallSize", "작은 나무의 빛 조각 크기(큰 나무 대비)", 0.2, 1, 0.01, 0.85, "f"],
    ["petal", "떨어지는 꽃잎 크기", 0.1, 1.5, 0.05, 0.75, "f"],
    ["min", "누름 입자 최소(px)", 0.25, 4, 0.25, 0.5, "s"],
    ["max", "누름 입자 최대(px)", 0.5, 8, 0.25, 3, "s"],
    ["--t-title", "제목 글자 크기(px)", 20, 48, 0.5, 42, "c"],
    ["--t-lead", "안내 글자 크기(px)", 11, 24, 0.5, 16.5, "c"]
  ];
  var val = {};
  try { val = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { val = {}; }
  ITEMS.forEach(function (it) { if (typeof val[it[0]] !== "number") val[it[0]] = it[5]; });

  function scene() {
    var fr = document.querySelector("iframe.s-world") || document.querySelector("iframe");
    try { return fr && fr.contentWindow && fr.contentWindow.dreamScene ? fr.contentWindow.dreamScene : null; } catch (e) { return null; }
  }
  function apply() {
    var D = scene(), tune = D && D.tune;
    ITEMS.forEach(function (it) {
      var id = it[0], v = val[id], where = it[6];
      if (where === "w" && tune) tune.wave[id] = v;
      else if (where === "f" && tune) tune.fx[id] = v;
      else if (where === "s" && window.DT_FX && window.DT_FX.spark) window.DT_FX.spark[id] = v;
      else if (where === "c") document.documentElement.style.setProperty(id, v + "px");
    });
    try { localStorage.setItem(KEY, JSON.stringify(val)); } catch (e) { /* private mode */ }
  }

  var css = document.createElement("style");
  css.textContent =
    "#dt-tune{position:fixed;left:8px;right:8px;top:8px;z-index:99999;max-width:460px;margin:0 auto;padding:8px 10px;border:1px solid rgba(160,180,255,.6);" +
    "border-radius:12px;background:rgba(14,14,40,.82);color:#eef;font:13px/1.35 system-ui,sans-serif !important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}" +
    "#dt-tune *{font:13px/1.35 system-ui,sans-serif !important;letter-spacing:0 !important}" +
    "#dt-tune .hd{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#dt-tune .hd b{flex:1}" +
    "#dt-tune button{min-height:32px;padding:0 10px;border:1px solid rgba(160,180,255,.6);border-radius:8px;background:rgba(80,84,180,.5);color:#fff}" +
    "#dt-tune .rows{max-height:42vh;overflow:auto;margin-top:6px}#dt-tune.shut .rows,#dt-tune.shut .out{display:none}" +
    "#dt-tune label{display:grid;grid-template-columns:1fr 56px;gap:2px 8px;align-items:center;margin:4px 0}" +
    "#dt-tune input[type=range]{grid-column:1/3;width:100%;margin:0}#dt-tune .v{text-align:right;color:#ffdc95}" +
    "#dt-tune .out{width:100%;height:54px;margin-top:6px;background:rgba(0,0,0,.4) !important;color:#cfe !important;border:1px solid rgba(160,180,255,.4) !important;border-radius:8px}";
  document.head.appendChild(css);

  var box = document.createElement("div"); box.id = "dt-tune";
  var hd = document.createElement("div"); hd.className = "hd";
  var title = document.createElement("b"); title.textContent = "조절 화면";
  function btn(text, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = text; b.addEventListener("click", fn); return b; }
  var out = document.createElement("textarea"); out.className = "out"; out.readOnly = true;
  function text() { var o = {}; ITEMS.forEach(function (it) { o[it[0]] = val[it[0]]; }); return JSON.stringify(o); }
  var rows = document.createElement("div"); rows.className = "rows";
  var inputs = {};
  ITEMS.forEach(function (it) {
    var lab = document.createElement("label"), name = document.createElement("span"), v = document.createElement("span"), r = document.createElement("input");
    name.textContent = it[1]; v.className = "v"; v.textContent = String(val[it[0]]);
    r.type = "range"; r.min = it[2]; r.max = it[3]; r.step = it[4]; r.value = val[it[0]];
    r.addEventListener("input", function () { val[it[0]] = +r.value; v.textContent = r.value; apply(); out.value = text(); });
    inputs[it[0]] = [r, v];
    lab.appendChild(name); lab.appendChild(v); lab.appendChild(r); rows.appendChild(lab);
  });
  hd.appendChild(title);
  hd.appendChild(btn("공명빛 보기", function () { apply(); var D = scene(); if (D && D.levelUp) D.levelUp(1, 2); }));
  hd.appendChild(btn("입자 보기", function () { apply(); var X = window.DT_FX; if (X) X.burst(window.innerWidth / 2, window.innerHeight * 0.6, ["#ffdc95", "#c8a8ff", "#86f0c4", "#ffffff"], 40, 1.2, true); }));
  hd.appendChild(btn("버튼 초기화", function () { if (window.DT_INTRO_RESET) window.DT_INTRO_RESET(); }));
  hd.appendChild(btn("값 복사", function () { out.value = text(); out.select(); try { navigator.clipboard.writeText(out.value); } catch (e) { document.execCommand("copy"); } }));
  hd.appendChild(btn("처음 값", function () { ITEMS.forEach(function (it) { val[it[0]] = it[5]; inputs[it[0]][0].value = it[5]; inputs[it[0]][1].textContent = String(it[5]); }); apply(); out.value = text(); }));
  hd.appendChild(btn("접기", function () { box.classList.toggle("shut"); }));
  box.appendChild(hd); box.appendChild(rows); box.appendChild(out);
  out.value = text();
  function mount() { document.body.appendChild(box); apply(); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  setInterval(apply, 1500);   // the scene loads later and is rebuilt when the screen changes: keep the values applied
})();
