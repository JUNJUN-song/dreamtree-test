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
  /* 3) 오프닝 음악 (사용자 2026-12-20: "GAME START를 누르면 세계가 천천히 어두워지고 음악과 함께 대사가 한 문장씩 등장해"): 음악 파일 없이 Web Audio 로
     만든 잔잔한 반복 곡(16초 한 바퀴, 두 바퀴마다 같은 곡). 네 화음 Cmaj7 · Am7 · Fmaj7 · G 를 4초씩 부드러운 패드로 깔고(폰 스피커에서도 들리는
     196~330 Hz 자리), 그 위에 오르골 같은 종소리를 띄엄띄엄, 작은 메아리를 단다. 무작위 없음(늘 같은 곡). 3초 동안 커지며 시작하고, stop(초) 동안 줄며 끝난다.
     fx.js 의 소리 끄기 설정(dreamtree.v1.sound = "off")을 따른다. 소리는 다음 바퀴를 3초 앞서 미리 걸어 두므로 화면 일과 부딪히지 않는다. */
  var BAR = 4;
  var CHORD = [[196.00, 246.94, 261.63, 329.63], [196.00, 220.00, 261.63, 329.63], [174.61, 220.00, 261.63, 329.63], [196.00, 246.94, 293.66, 329.63]];
  var ROOT = [130.81, 110.00, 87.31, 98.00];
  var BELLS = [   // [박자 위치(초, 마디 안), 높이(Hz)] — 두 바퀴: 첫째는 오르내리는 줄, 둘째는 더 성긴 대답
    [[[0, 659.25], [0.75, 783.99], [1.5, 987.77], [2.5, 1046.50]], [[0, 880.00], [0.75, 783.99], [1.5, 659.25], [2.5, 523.25]],
     [[0, 1046.50], [0.75, 880.00], [1.5, 698.46], [2.5, 659.25]], [[0, 587.33], [0.75, 783.99], [1.5, 987.77], [2.75, 1174.66]]],
    [[[0, 783.99], [1, 659.25], [2, 1046.50]], [[0, 659.25], [1, 880.00], [2, 1046.50], [3, 987.77]],
     [[0, 880.00], [1, 698.46], [2.25, 1046.50]], [[0, 987.77], [1, 1174.66], [2, 783.99]]]
  ];
  var MAC = null, mOut = null, mTimer = 0, mNext = 0, mTurn = 0;
  function soundOn() { try { return localStorage.getItem("dreamtree.v1.sound") !== "off"; } catch (e) { return true; } }
  function voice(a, dest, f, type, t, peak, rise, end) {
    var o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + rise); g.gain.setValueAtTime(peak, Math.max(t + rise, end - 1.8)); g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g); g.connect(dest); o.start(t); o.stop(end + 0.05);
  }
  function bell(a, dest, f, t) {
    [[1, 0.026], [2, 0.006]].forEach(function (p) {
      var o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.setValueAtTime(f * p[0], t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p[1], t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + 1.95);
    });
  }
  function bar(a, bus, tb, n) {   // one 4-second bar (n counts bars from the start; 4 bars = one 16-second turn, two turns of bells alternate)
    var b = n % 4, k = Math.floor(n / 4);
    CHORD[b].forEach(function (f) { voice(a, bus.pad, f, "triangle", tb, 0.016, 1.5, tb + BAR + 1.8); voice(a, bus.pad, f * 2, "sine", tb, 0.004, 1.5, tb + BAR + 1.8); });
    voice(a, bus.pad, ROOT[b], "sine", tb, 0.02, 1.2, tb + BAR + 1.4);
    BELLS[k % 2][b].forEach(function (x) { bell(a, bus.bell, x[1], tb + x[0]); });
  }
  var music = {
    start: function () {
      if (mOut || !soundOn()) return false;
      try { if (!MAC) MAC = new (window.AudioContext || window.webkitAudioContext)(); if (MAC.state === "suspended") MAC.resume(); } catch (e) { return false; }
      var a = MAC, t = a.currentTime + 0.08, out = a.createGain(), lp = a.createBiquadFilter(), dl = a.createDelay(1), fb = a.createGain(), wet = a.createGain();
      out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1, t + 3); out.connect(a.destination);
      lp.type = "lowpass"; lp.frequency.value = 1500; lp.Q.value = 0.4; lp.connect(out);
      dl.delayTime.value = 0.36; fb.gain.value = 0.32; wet.gain.value = 0.3; dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out);
      var bellBus = a.createGain(); bellBus.connect(out); bellBus.connect(dl);
      var bus = { pad: lp, bell: bellBus };
      mOut = out; mNext = t + 0.25; mTurn = 0;
      /* 한 마디(4초)씩 1.5초 앞서 걸어 둔다(60 fps 점검 2026-12-20: 16초 한 바퀴의 소리 60여 개를 누르는 순간 한꺼번에 만들면 그 프레임이 늦었다).
         첫 마디도 누름 처리와 다른 차례(60 ms 뒤)에 만든다. */
      function ahead() {
        if (mOut !== out) return;
        bar(a, bus, mNext, mTurn); mNext += BAR; mTurn++;
        mTimer = setTimeout(ahead, Math.max(300, (mNext - a.currentTime - 1.5) * 1000));
      }
      mTimer = setTimeout(ahead, 60);
      return true;
    },
    stop: function (fade) {
      if (!mOut || !MAC) return; var out = mOut, t = MAC.currentTime, f = Math.max(0.05, +fade || 1.2);
      mOut = null; clearTimeout(mTimer);
      try { out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + f); } catch (e) { /* already gone */ }
      setTimeout(function () { try { out.disconnect(); } catch (e) { /* already gone */ } }, (f + 0.3) * 1000);
    },
    playing: function () { return !!mOut; }
  };
  window.DT_V3_SOUND = { descend: descend, music: music };
})();
