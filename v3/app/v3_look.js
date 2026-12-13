/* 꿈의 나무 v3 시험판 — 이 쪽(v3_world.html)에서 여는 모든 세계 장면을 "이전 섬 모습"(look=old)으로 연다.
   사용자 2026-12-13: 세계는 "이전에 섬으로 만든 버전"(평평한 새 모습 · 강 · 빛기둥은 아님). 시작 화면 뒤의 세계도 같아야 한다.
   기존 파일(ui.js · world_ui.js · 장면)은 고치지 않고, 장면 주소가 붙는 순간에만 표시를 덧붙인다. */
(function () {
  "use strict";
  var REV = "1213i", RE = /scene\/dream_block_dt\.html/, HAS = /[?&#]look=old(&|$)/;
  function fix(v) {
    v = String(v);
    if (!RE.test(v)) return v;
    v = v.replace(/(dream_block_dt\.html)(\?r=[^#&]*)?/, "$1?r=" + REV);   // 고친 장면이 예전 것으로 남아 보이지 않게 판 번호를 새로
    if (HAS.test(v)) return v;
    return v + (v.indexOf("#") < 0 ? "#" : "&") + "look=old";
  }
  var P = HTMLIFrameElement.prototype, set0 = P.setAttribute;
  P.setAttribute = function (k, v) { return set0.call(this, k, String(k).toLowerCase() === "src" ? fix(v) : v); };
  var d = Object.getOwnPropertyDescriptor(P, "src");
  if (d && d.set) Object.defineProperty(P, "src", { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { d.set.call(this, fix(v)); } });
  window.DT_V3_LOOK = { fix: fix };
})();
