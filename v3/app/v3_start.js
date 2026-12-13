/* 꿈의 나무 v3 시험판 — 시작 화면 보정 (v3_world.html 에서만 읽힌다). 흐름 · 문구 · 규칙은 그대로다.
   1) 누르는 자리 (사용자 2026-12-13: "눌러서 시작이 안됨"): 첫 화면은 제목 글자("Dream Tree")만 눌리고, 그 아래 "눌러서 시작해요" 알약과
      판의 빈 곳은 눌러도 아무 일이 없었다(ui.js 가 제목에만 누름을 달아 둠). 접힌 판의 어디를 눌러도 제목을 누른 것과 같게 한다.
   2) 빛이 내려올 때의 소리 (사용자 2026-12-13: "효과음도 이상함"): 예전 소리는 떨리면서 위로 올라가는 긴 소리(2.6초)였다.
      빛이 내려오는 1.5초 동안 조용히 내려가는 맑은 소리 + 땅에 닿을 때 작은 종 두 음으로 바꾼다. fx.js 의 소리 끄기 설정을 그대로 따른다. */
(function () {
  "use strict";
  document.addEventListener("click", function (e) {
    var t = e.target, p = t && t.closest ? t.closest(".s-panel.s-collapsed") : null;
    if (!p) return;
    var title = p.querySelector(".s-title");
    if (!title || title.contains(t)) return;   // 제목을 직접 누른 것은 원래 길로
    title.click();
  }, true);

  var FALL = 1.5;   // 장면에서 빛이 땅에 닿기까지의 시간(초) — scene Intro 의 T1 과 같다
  function descend(a) {
    var t = a.currentTime, out = a.createGain();
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.045, t + 0.25);
    out.gain.exponentialRampToValueAtTime(0.018, t + FALL - 0.1); out.gain.exponentialRampToValueAtTime(0.0001, t + FALL + 0.15);
    out.connect(a.destination);
    [[1, 1], [2, 0.18]].forEach(function (v) {   // 바탕 음과 한 옥타브 위의 옅은 빛
      var o = a.createOscillator(), g = a.createGain(); o.type = "sine";
      o.frequency.setValueAtTime(1568 * v[0], t); o.frequency.exponentialRampToValueAtTime(784 * v[0], t + FALL);
      g.gain.value = v[1]; o.connect(g); g.connect(out); o.start(t); o.stop(t + FALL + 0.2);
    });
    [[784, FALL, 0.5, 0.05], [1175, FALL + 0.09, 0.7, 0.04]].forEach(function (n) {   // 땅에 닿을 때: 작은 종 두 음
      var o = a.createOscillator(), g = a.createGain(), t0 = t + n[1]; o.type = "sine"; o.frequency.setValueAtTime(n[0], t0);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(n[3], t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[2]);
      o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + n[2] + 0.05);
    });
  }
  window.DT_V3_SOUND = { descend: descend };
})();
