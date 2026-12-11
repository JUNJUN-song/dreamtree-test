// Dot rendering panel (developer tool, 2026-12-10). Open the app with "?pixel" in the address. It switches the world scene between the original 3D
// and the dot rendering mode (an independent mode of the scene: app/scene/dream_block_dt.html, Post.pixel + LENS) and sets its values live.
// Nothing is saved into the game: the values live in this browser only (localStorage "dt.pixel"); "값 복사" gives the numbers to hand over.
// The default rendering is unchanged: without "?pixel" this file does nothing and the scene draws as before.
(function () {
  "use strict";
  if (!/[?&#]pixel\b/.test(location.search + location.hash)) return;
  var KEY = "dt.pixel";
  var MODES = [["off", "원본 3D"], ["pixel", "도트 + 팔레트"], ["plain", "픽셀만"]];
  var LENSES = [["off", "기본 시점"], ["illust", "도트 일러스트(멀리서 반듯하게)"], ["low", "지면 로우앵글"], ["wide", "초광각 로우앵글"], ["fish", "어안 판타지"]];
  // id (scene key), label, min, max, step, default
  var ITEMS = [
    ["pxRes", "도트 해상도(가로 픽셀)", 160, 720, 16, 400],
    ["pxLevels", "명암 단계", 3, 12, 1, 6],
    ["pxDither", "디더링", 0, 1, 0.01, 0.22],
    ["pxEdge", "윤곽선", 0, 1, 0.01, 0.18],
    ["pxColors", "색 단계(팔레트, 0 = 끔)", 0, 12, 1, 0],
    ["lensFov", "시야각(°)", 8, 140, 1, 30],
    ["lensAim", "올려다보는 높이(-1 = 끔, 0 밑동 ~ 1 꼭대기)", -1, 1.2, 0.01, -1],
    ["lensDistort", "렌즈 왜곡(− 오목 / + 어안)", -0.4, 0.85, 0.01, 0],
    ["lensRoll", "카메라 기울기(°)", -45, 45, 1, 0]
  ];
  var val = {};
  try { val = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { val = {}; }
  if (["off", "pixel", "plain"].indexOf(val.mode) < 0) val.mode = "pixel";
  ITEMS.forEach(function (it) { if (typeof val[it[0]] !== "number") val[it[0]] = it[5]; });
  function scene() {
    var fr = document.querySelector("iframe.s-world") || document.querySelector("iframe");
    try { return fr && fr.contentWindow && fr.contentWindow.dreamScene && fr.contentWindow.dreamScene.pixel ? fr.contentWindow.dreamScene : null; } catch (e) { return null; }
  }
  var sent = "";
  function payload() { var o = { pixel: val.mode === "off" ? false : val.mode === "plain" ? "plain" : true }; ITEMS.forEach(function (it) { o[it[0]] = val[it[0]]; }); return o; }
  function apply(force) {
    var D = scene(); if (!D) return;
    var o = payload(), key = JSON.stringify(o) + (D.__dtPixelMark || "");
    if (!force && key === sent && D.__dtPixelMark) return;                 // the scene is rebuilt when the screen changes: a new scene has no mark and gets the values again
    D.pixel(o); D.__dtPixelMark = "1"; sent = JSON.stringify(o) + "1";
    try { localStorage.setItem(KEY, JSON.stringify(val)); } catch (e) { /* private mode */ }
  }
  var css = document.createElement("style");
  css.textContent =
    "#dt-pixel{position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;max-width:460px;margin:0 auto;padding:8px 10px;border:1px solid rgba(160,180,255,.6);" +
    "border-radius:12px;background:rgba(14,14,40,.86);color:#eef;font:13px/1.35 system-ui,sans-serif !important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}" +
    "#dt-pixel *{font:13px/1.35 system-ui,sans-serif !important;letter-spacing:0 !important}" +
    "#dt-pixel .hd{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#dt-pixel .hd b{flex:1}" +
    "#dt-pixel button,#dt-pixel select{min-height:32px;padding:0 10px;border:1px solid rgba(160,180,255,.6);border-radius:8px;background:rgba(80,84,180,.5);color:#fff}" +
    "#dt-pixel select{width:100%;margin:4px 0}#dt-pixel option{color:#111}" +
    "#dt-pixel .rows{max-height:38vh;overflow:auto;margin-top:6px}#dt-pixel.shut .rows,#dt-pixel.shut .out,#dt-pixel.shut .info{display:none}" +
    "#dt-pixel label{display:grid;grid-template-columns:1fr 56px;gap:2px 8px;align-items:center;margin:4px 0}" +
    "#dt-pixel input[type=range]{grid-column:1/3;width:100%;margin:0}#dt-pixel .v{text-align:right;color:#ffdc95}#dt-pixel .info{color:#b9c4ff;margin-top:4px}" +
    "#dt-pixel .out{width:100%;height:44px;margin-top:6px;background:rgba(0,0,0,.4) !important;color:#cfe !important;border:1px solid rgba(160,180,255,.4) !important;border-radius:8px}";
  document.head.appendChild(css);
  var box = document.createElement("div"); box.id = "dt-pixel";
  var hd = document.createElement("div"); hd.className = "hd";
  var title = document.createElement("b"); title.textContent = "도트 렌더링";
  function btn(text, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = text; b.addEventListener("click", fn); return b; }
  function select(list, cur, fn) { var s = document.createElement("select"); list.forEach(function (it) { var o = document.createElement("option"); o.value = it[0]; o.textContent = it[1]; s.appendChild(o); }); s.value = cur; s.addEventListener("change", function () { fn(s.value); }); return s; }
  var out = document.createElement("textarea"); out.className = "out"; out.readOnly = true;
  var info = document.createElement("div"); info.className = "info";
  var rows = document.createElement("div"); rows.className = "rows"; var inputs = {};
  function text() { return JSON.stringify(payload()); }
  function sync() { ITEMS.forEach(function (it) { inputs[it[0]][0].value = val[it[0]]; inputs[it[0]][1].textContent = String(val[it[0]]); }); out.value = text(); }
  var modeSel = select(MODES, val.mode, function (v) { val.mode = v; apply(true); out.value = text(); });
  var lensSel = select(LENSES, "off", function (v) {                       // a preset moves the camera once and fills the lens sliders with its values
    var D = scene(); if (!D) return;
    var g = D.pixel({ lens: v }); val.lensFov = g.fov; val.lensAim = g.aim; val.lensRoll = g.roll; val.lensDistort = g.distort; sent = ""; sync(); apply(true);
  });
  rows.appendChild(modeSel); rows.appendChild(lensSel);
  ITEMS.forEach(function (it) {
    var lab = document.createElement("label"), name = document.createElement("span"), v = document.createElement("span"), r = document.createElement("input");
    name.textContent = it[1]; v.className = "v"; v.textContent = String(val[it[0]]);
    r.type = "range"; r.min = it[2]; r.max = it[3]; r.step = it[4]; r.value = val[it[0]];
    r.addEventListener("input", function () { val[it[0]] = +r.value; v.textContent = r.value; apply(true); out.value = text(); });
    inputs[it[0]] = [r, v];
    lab.appendChild(name); lab.appendChild(v); lab.appendChild(r); rows.appendChild(lab);
  });
  hd.appendChild(title);
  hd.appendChild(btn("값 복사", function () { out.value = text(); out.select(); try { navigator.clipboard.writeText(out.value); } catch (e) { document.execCommand("copy"); } }));
  hd.appendChild(btn("처음 값", function () { ITEMS.forEach(function (it) { val[it[0]] = it[5]; }); val.mode = "pixel"; modeSel.value = "pixel"; lensSel.value = "off"; var D = scene(); if (D) D.pixel({ lens: "off" }); sync(); apply(true); }));
  hd.appendChild(btn("접기", function () { box.classList.toggle("shut"); }));
  box.appendChild(hd); box.appendChild(rows); box.appendChild(info); box.appendChild(out);
  out.value = text();
  function tick() {
    apply(false);
    var D = scene(); if (!D) { info.textContent = "세계 화면을 기다리는 중"; return; }
    var g = D.pixel(), i = D.info();
    info.textContent = (g.on ? "도트 " + g.width + "×" + g.height + (g.depthEdge ? " · 깊이 윤곽선" : " · 밝기 윤곽선만") : "원본 3D " + g.width + "×" + g.height) + " · " + i.fps + " fps · 프레임 " + i.frameMs + "ms · 느린 1% " + i.frameP99 + "ms";
  }
  function mount() { document.body.appendChild(box); tick(); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  setInterval(tick, 1000);
})();
