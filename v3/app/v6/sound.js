/* 꿈의 나무 v6 — 첫 만남의 소리 (2026-12-23). 음악 파일 없이 Web Audio 로 만든다. 무작위 없음(정해진 난수만).
   v6 3장: 길이가 고정된 음악 대신 입력에 따라 이어지는 짧은 악구. 하와의 부름(call)은 끝나지 않은 채 멈추고, 플레이어가 잎을 움직이는 순간 나머지 음(answer)이 이어진다.
   소리 끄기 설정(dreamtree.v1.sound = "off")을 읽기만 한다. */
(function (root) {
  "use strict";
  var A = null, out, wet, amb, ambG, idleT = 0, idleN = 0, on = false;
  var N = { F2: 87.31, C3: 130.81, F3: 174.61, G3: 196, A3: 220, Bb3: 233.08, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, Bb4: 466.16, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5, F6: 1396.91 };
  function allowed() { try { return localStorage.getItem("dreamtree.v1.sound") !== "off"; } catch (e) { return true; } }
  function noise(sec, f) { var n = Math.floor(A.sampleRate * sec), b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0), s = 20261223; for (var i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = (s / 2147483648 - 1) * (f ? f(i / n) : 1); } return b; }
  function start() {
    if (on || !allowed()) return; try { A = A || new (window.AudioContext || window.webkitAudioContext)(); if (A.state === "suspended") A.resume(); } catch (e) { return; }
    on = true; out = A.createGain(); out.gain.value = 0.9; var cp = A.createDynamicsCompressor(); out.connect(cp); cp.connect(A.destination);
    var cv = A.createConvolver(); cv.buffer = noise(2.6, function (x) { return Math.pow(1 - x, 3.2); }); wet = A.createGain(); wet.gain.value = 0.2; wet.connect(cv); cv.connect(out);
    /* 풀잎과 바람: 천천히 부풀었다 가라앉는 자연음 */
    amb = A.createBufferSource(); amb.buffer = noise(6); amb.loop = true; var lp = A.createBiquadFilter(), hp = A.createBiquadFilter(), lfo = A.createOscillator(), lg = A.createGain(); lp.type = "lowpass"; lp.frequency.value = 900; hp.type = "highpass"; hp.frequency.value = 260; ambG = A.createGain(); ambG.gain.value = 0; lfo.frequency.value = 0.13; lg.gain.value = 0.006; lfo.connect(lg); lg.connect(ambG.gain); amb.connect(lp); lp.connect(hp); hp.connect(ambG); ambG.connect(out); amb.start(); lfo.start(); ambG.gain.linearRampToValueAtTime(0.017, A.currentTime + 2.5);
  }
  function piano(f, at, vel, len) {
    if (!on) return; var t = A.currentTime + 0.02 + (at || 0), g = A.createGain(), lp = A.createBiquadFilter(); vel = vel || 0.5; len = len || 2.4; lp.type = "lowpass"; lp.frequency.setValueAtTime(900 + 3600 * vel, t); lp.frequency.exponentialRampToValueAtTime(700, t + len); g.connect(lp); lp.connect(out); lp.connect(wet);
    [[1, 1, 1], [2.001, 0.36, 0.7], [3.003, 0.14, 0.5], [4.007, 0.06, 0.35]].forEach(function (p) { var o = A.createOscillator(), e = A.createGain(); o.type = "sine"; o.frequency.value = f * p[0]; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.13 * vel * p[1], t + 0.008); e.gain.exponentialRampToValueAtTime(0.0001, t + len * p[2]); o.connect(e); e.connect(g); o.start(t); o.stop(t + len * p[2] + 0.05); });
  }
  function rustle(k) { if (!on) return; var t = A.currentTime, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = amb.buffer; b.type = "bandpass"; b.frequency.setValueAtTime(2400, t); b.frequency.linearRampToValueAtTime(3600, t + 0.25); b.Q.value = 0.8; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * k, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); s.connect(b); b.connect(g); g.connect(out); s.start(t, 0.7); s.stop(t + 0.55); }
  function breath() { if (!on) return; var t = A.currentTime, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = amb.buffer; b.type = "bandpass"; b.frequency.setValueAtTime(900, t); b.frequency.linearRampToValueAtTime(1900, t + 0.3); b.Q.value = 1.6; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36); s.connect(b); b.connect(g); g.connect(out); s.start(t, 2.1); s.stop(t + 0.4); }
  /* 혼자 있는 하와: 여백이 긴 피아노 */
  var ALONE = [["F3", 0.3], ["C5", 0.26], ["A4", 0.24], ["G4", 0.24], ["Bb3", 0.3], ["D5", 0.26], ["C5", 0.22], ["A4", 0.22]];
  function alone(dt, k) { if (!on || !k) return; if ((idleT -= dt) > 0) return; var a = ALONE[idleN % 8]; idleN++; idleT = idleN % 4 === 0 ? 3.4 : 1.7; piano(N[a[0]], 0, a[1], 3.6); }
  function wood(k, at, len) { if (!on) return; var t = A.currentTime + 0.02 + at, o = A.createOscillator(), g = A.createGain(), v = A.createOscillator(), vg = A.createGain(); o.type = "triangle"; o.frequency.value = N[k]; v.frequency.value = 5.5; vg.gain.value = 5; v.connect(vg); vg.connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.12); o.connect(g); g.connect(out); g.connect(wet); o.start(t); v.start(t); o.stop(t + len + 0.2); v.stop(t + len + 0.2); }
  root.DT_V6_SOUND = {
    note: function (k, at, vel, len) { piano(N[k], at, vel, len); }, wood: wood,
    start: start, alone: alone, rustle: rustle, breath: breath, on: function () { return on; },
    found: function () { piano(N.C6, 0, 0.42, 2.8); },
    call: function (s) { s = s || 1; piano(N.C5, 0, 0.46 * s); piano(N.A5, 0.3, 0.55 * s); piano(N.G5, 0.62, 0.46 * s, 3); },              // 하와의 짧은 부름: 끝나지 않은 채 멈춘다
    answer: function (s) { s = s || 1; piano(N.E5, 0.05, 0.42 * s); piano(N.F5, 0.32, 0.5 * s, 3.4); piano(N.F3, 0.32, 0.36 * s, 3.8); piano(N.C4, 0.36, 0.26 * s, 3.4); },   // 플레이어의 대답: 나머지 음
    warm: function () { [["F3", 0, 0.34], ["C4", 0.1, 0.28], ["A4", 0.22, 0.3], ["E5", 0.4, 0.3], ["G5", 0.66, 0.26], ["C6", 1.05, 0.2]].forEach(function (n) { piano(N[n[0]], n[1], n[2], 4.4); }); },
    small: function (i) { piano([N.A5, N.C6, N.G5, N.F5][i % 4], 0.02, 0.32, 1.8); }
  };
})(window);
/* 장면 04 · 05 · 08 의 소리 */
(function (S) {
  "use strict"; if (!S) return;
  var n = S.note, A = [["C5", "A5", "G5", "E5"], ["D5", "Bb4", "A4", "F4"], ["F4", "C5", "A4", "G4"], ["C5", "A5", "G5", null], ["C5", "A5", "G5", "F5"]], B = [["F3", "C4"], ["Bb3", "D4"], ["F3", "A3"], ["F3", "C4"], ["F3", "A3"]];
  /* 한 해: 부름 선율을 계절마다 가볍게 바꾼다. 다시 봄이 되면 끝음을 비워 둔다. 차례: 0 여름 · 1 가을 · 2 겨울 · 3 다시 봄 · 4 첫 봄 */
  S.season = function (i) { B[i].forEach(function (k, q) { n(k, q * 0.12, 0.26, 4.6); }); A[i].forEach(function (k, q) { if (k) n(k, 0.35 + q * 0.72, 0.36 - (i === 2 ? 0.08 : 0), 3.4); }); };
  /* 궁금해서 묻는 소리: 작게 올라가며 열린 채 멈춘다 */
  S.wonder = function () { n("C5", 0, 0.22, 2.6); n("D5", 0.26, 0.22, 2.6); n("G5", 0.54, 0.26, 3.6); };
  S.pet = function () { S.wood("A5", 0, 0.16); S.wood("C6", 0.17, 0.2); };
  S.drops = function () { ["C6", "A5", "F6", "C6"].forEach(function (k, q) { n(k, q * 0.13, 0.13, 0.7); }); };
})(window.DT_V6_SOUND);
