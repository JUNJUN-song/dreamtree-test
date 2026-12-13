/* Admin mode: the owner sets the size and position of any text on the screen (user 2026-12-11).
   - Saved values (localStorage "dt.admin.text.v1") are applied on every load as a style sheet.
   - The tool itself shows only when the address has ?admin (or after it was switched on once; "끄기" removes the switch).
   - Pick a text by tapping it, then move the sliders. "내보내기" copies the values so they can be made the default for everyone.
   - Texts inside the 3-D world frame and the fortune card frame are separate pages and cannot be picked here. */
(function () {
  "use strict";
  var KEY = "dt.admin.text.v1", ON = "dt.admin.on", data = {};
  try { data = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { data = {}; }
  var sheet = document.createElement("style"); sheet.id = "dt-admin-style"; document.head.appendChild(sheet);
  function render() {
    var css = "";
    Object.keys(data).forEach(function (sel) {
      var d = data[sel], r = "";
      if (d.fs) r += "font-size:" + d.fs + "px !important;";
      if (d.dx || d.dy) r += "translate:" + (d.dx || 0) + "px " + (d.dy || 0) + "px !important;";
      if (r) css += sel + "{" + r + "}\n";
    });
    sheet.textContent = css;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage may be full or blocked */ } render(); }
  render();

  var want = /[?&]admin(=1|&|$)/.test(location.search);
  try { if (want) localStorage.setItem(ON, "1"); else want = localStorage.getItem(ON) === "1"; } catch (e) { /* ignore */ }
  if (!want) return;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function part(n) {
    var s = n.tagName.toLowerCase(), c = [];
    for (var i = 0; i < n.classList.length && c.length < 2; i++) { var k = n.classList[i]; if (!/^(on|active|open|sel|is-|fx-|sh2-enter|dta-)/.test(k)) c.push(k); }
    return s + (c.length ? "." + c.join(".") : "");
  }
  function selectorOf(n) {
    var out = [];
    for (var k = 0; n && n !== document.body && k < 4; k++, n = n.parentElement) out.unshift(part(n));
    return "body " + out.join(" > ");
  }

  var st = document.createElement("style");
  st.textContent = ".dta{position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;font:13px/1.4 system-ui,sans-serif;color:#232a52;background:rgba(255,255,255,.92);border-radius:16px;padding:10px 12px;box-shadow:0 6px 24px rgba(0,0,0,.25)}" +
    ".dta button{font:inherit;border:0;border-radius:10px;padding:7px 10px;margin:0 6px 6px 0;background:#e6e2ff;color:#3b2ea0;font-weight:700}.dta button.on{background:#7654e6;color:#fff}" +
    ".dta label{display:flex;align-items:center;gap:8px;margin:4px 0}.dta label span{flex:0 0 74px}.dta input[type=range]{flex:1}.dta b{font-weight:700}.dta .dta-sel{font-size:11px;color:#667;word-break:break-all;margin:2px 0 6px}" +
    ".dta-pick{outline:2px dashed #ff3d8b !important;outline-offset:2px}.dta.min .dta-body{display:none}";
  document.head.appendChild(st);

  var box = el("div", "dta"), bar = el("div"), body = el("div", "dta-body"), cur = null, curSel = "", picking = false;
  var bPick = el("button", "", "글자 고르기"), bMin = el("button", "", "접기"), bExp = el("button", "", "내보내기"), bAll = el("button", "", "전체 초기화"), bOff = el("button", "", "끄기");
  bar.appendChild(el("b", "", "관리자 모드  ")); [bPick, bMin, bExp, bAll, bOff].forEach(function (b) { b.type = "button"; bar.appendChild(b); });
  var info = el("div", "dta-sel", "「글자 고르기」를 누른 뒤 화면의 글자를 누르세요.");
  function slider(name, min, max) {
    var l = el("label"), s = el("span", "", name), r = document.createElement("input"), v = el("b", "", "—");
    r.type = "range"; r.min = min; r.max = max; r.step = 1; l.appendChild(s); l.appendChild(r); l.appendChild(v); return { l: l, r: r, v: v };
  }
  var sFs = slider("크기", 8, 64), sDx = slider("가로 위치", -200, 200), sDy = slider("세로 위치", -200, 200), bOne = el("button", "", "이 글자 초기화"); bOne.type = "button";
  [info, sFs.l, sDx.l, sDy.l, bOne].forEach(function (n) { body.appendChild(n); });
  box.appendChild(bar); box.appendChild(body);
  function mount() { document.body.appendChild(box); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);

  function show() {
    if (!curSel) return;
    var d = data[curSel] || {}, base = cur ? Math.round(parseFloat(getComputedStyle(cur).fontSize)) : 16;
    sFs.r.value = d.fs || base; sFs.v.textContent = (d.fs || base) + "px"; sDx.r.value = d.dx || 0; sDx.v.textContent = String(d.dx || 0); sDy.r.value = d.dy || 0; sDy.v.textContent = String(d.dy || 0);
    info.textContent = curSel;
  }
  function put(k, v) { if (!curSel) return; var d = data[curSel] || (data[curSel] = {}); d[k] = v; save(); show(); }
  sFs.r.addEventListener("input", function () { put("fs", +sFs.r.value); });
  sDx.r.addEventListener("input", function () { put("dx", +sDx.r.value); });
  sDy.r.addEventListener("input", function () { put("dy", +sDy.r.value); });
  bOne.addEventListener("click", function () { if (curSel) { delete data[curSel]; save(); show(); } });
  bAll.addEventListener("click", function () { data = {}; save(); show(); });
  bMin.addEventListener("click", function () { box.classList.toggle("min"); bMin.textContent = box.classList.contains("min") ? "펴기" : "접기"; });
  bOff.addEventListener("click", function () { try { localStorage.removeItem(ON); } catch (e) { /* ignore */ } box.remove(); });
  bExp.addEventListener("click", function () {
    var txt = JSON.stringify(data, null, 1);
    var done = function () { info.textContent = "복사했어요. 대화창에 붙여 넣어 주시면 기본값으로 넣습니다."; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { info.textContent = txt; }); else info.textContent = txt;
  });
  bPick.addEventListener("click", function () { picking = !picking; bPick.classList.toggle("on", picking); });
  function onPick(e) {
    if (!picking || box.contains(e.target)) return;
    e.preventDefault(); e.stopPropagation(); if (e.type !== "click") return;
    var n = e.target; if (!n || n.nodeType !== 1 || n === document.body || n.tagName === "IFRAME") { info.textContent = "여기는 고를 수 없어요(3D 화면 안의 글자는 별도)."; return; }
    if (cur) cur.classList.remove("dta-pick");
    cur = n; curSel = selectorOf(n); cur.classList.add("dta-pick"); picking = false; bPick.classList.remove("on"); show();
  }
  ["click", "pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend"].forEach(function (t) { document.addEventListener(t, onPick, { capture: true, passive: false }); });
})();
