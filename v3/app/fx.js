// SYSTEM effects layer (decision 141 follow-up; user 2026-12-04: "그냥 뜨는게 아니고 효과도 넣어. 깜빡이는 효과
// 애니매이팅 ... 연출. 재미요소"). Presentation only: it never reads or writes game state, rules or storage of the game.
// Every system window (.sys-win) that any screen draws is opened with an effect chosen from its caption text (the v3
// captions: NEW QUEST, QUEST CLEAR, REWARD, LEVEL UP, QUEST UPDATE, LIMIT BREAK, WORLD MANIFESTATION, EMERGENCY, ERROR):
//   window open: scan line, border flash, scale-in; caption typed out with a blinking caret
//   clear / reward / level up / limit break: voxel particle burst, numbers count up (+gains from 0, "a → b" from a to b)
//   level up: full-screen flash and light rays; emergency: red alarm blink and shake; error: glitch
//   short synthesized sounds (Web Audio, no files), switchable with the speaker button; prefers-reduced-motion: no motion.
// A window that was already shown a moment ago (same caption and title, e.g. after a progress tap) is not re-animated.
(function () {
  "use strict";
  var reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { /* old browser */ }
  var SOUND_KEY = "dreamtree.v1.sound";
  var soundOn = true;
  try { soundOn = localStorage.getItem(SOUND_KEY) !== "off"; } catch (e) { /* no storage */ }
  var THEMES = [
    [/LEVEL\s*UP/i, "levelup"], [/LIMIT\s*BREAK|PERSONAL\s*RECORD/i, "limit"], [/REWARD/i, "reward"], [/CLEAR/i, "clear"],
    [/EMERGENCY/i, "emergency"], [/ERROR/i, "error"], [/MANIFEST/i, "manifest"], [/UPDATE/i, "update"],
    [/ACCEPTED/i, "accepted"], [/NEW QUEST|MAIN QUEST|DAILY QUEST|FREE QUEST/i, "newquest"],
  ];
  var COLORS = {
    clear: ["#6be6a0", "#b8ffd8", "#8acaff", "#ffffff"], reward: ["#e5bc55", "#ffe49a", "#fff3c4", "#6be6a0"],
    levelup: ["#e5bc55", "#ffe49a", "#8acaff", "#ffffff", "#b7dfff"], limit: ["#ed4656", "#e5bc55", "#ffffff", "#ff9f6b"],
    manifest: ["#8acaff", "#c9b8ff", "#ffe9a6", "#ffffff"], accepted: ["#8acaff", "#b7dfff", "#ffffff"],
    update: ["#8acaff", "#6be6a0", "#ffffff"], newquest: ["#8acaff", "#b7dfff"],
  };
  var seen = {};                                         // signature -> last time shown (ms)

  // ---------------------------------------------------------------- sound (synthesized)
  var AC = null;
  /* iPhone: Web Audio is silenced by the ringer switch unless the page opens a "playback" audio session. On the first touch the page sets the session type
     and plays a silent looping clip (user 2026-12-04: no sound on the phone). */
  var unlocked = false, keep = null;
  function unlock() {
    if (unlocked) return; unlocked = true;
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* not supported */ }
    try {
      var n = 1600, b = new Uint8Array(44 + n), w = function (o, v, len) { for (var i = 0; i < len; i++) b[o + i] = (v >>> (8 * i)) & 255; }, t = function (o, str) { for (var i = 0; i < str.length; i++) b[o + i] = str.charCodeAt(i); };
      t(0, "RIFF"); w(4, 36 + n, 4); t(8, "WAVE"); t(12, "fmt "); w(16, 16, 4); w(20, 1, 2); w(22, 1, 2); w(24, 8000, 4); w(28, 8000, 4); w(32, 1, 2); w(34, 8, 2); t(36, "data"); w(40, n, 4);
      for (var i = 0; i < n; i++) b[44 + i] = 128;
      keep = new Audio(URL.createObjectURL(new Blob([b], { type: "audio/wav" }))); keep.loop = true; keep.volume = 0.01;
      var pr = keep.play(); if (pr && pr.catch) pr.catch(function () { /* blocked: the sounds still try Web Audio */ });
    } catch (e) { /* optional */ }
    ac();
  }
  ["pointerdown", "touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, unlock, { capture: true, passive: true }); });
  function ac() {
    if (!soundOn) return null;
    try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; } catch (e) { return null; }
  }
  function tone(a, f, t0, dur, type, vol) {
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, a.currentTime + t0);
    g.gain.setValueAtTime(0.0001, a.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, a.currentTime + t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + dur);
    o.connect(g); g.connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + 0.05);
  }
  var SOUNDS = {
    open: [[660, 0, .07, "sine", .05], [990, .06, .09, "sine", .05]],
    newquest: [[523, 0, .09, "triangle", .06], [784, .08, .12, "triangle", .06], [1047, .17, .16, "sine", .05]],
    clear: [[523, 0, .1, "triangle", .07], [659, .08, .1, "triangle", .07], [784, .16, .1, "triangle", .07], [1047, .24, .3, "sine", .07]],
    reward: [[1319, 0, .08, "square", .035], [1760, .07, .22, "square", .035], [2093, .16, .3, "sine", .04]],
    /* start-screen taps (2026-12-04, user: "띠링 띠링 띠리링", the last one grander): two-note bells, then a rising run with a shimmering tail */
    /* pressing the title: a soft rising pluck in the middle register, unlike the high chimes of the three actions (user 2026-12-04) */
    open: [[330, 0, .07, "triangle", .08], [494, .05, .07, "triangle", .08], [659, .1, .22, "triangle", .08], [1319, .1, .12, "sine", .02]],
    ting1: [[2637, 0, .12, "sine", .07], [5274, 0, .07, "sine", .015], [3136, .08, .42, "sine", .07], [6272, .08, .2, "sine", .015]],
    ting2: [[2794, 0, .12, "sine", .07], [5588, 0, .07, "sine", .015], [3520, .08, .44, "sine", .07], [7040, .08, .2, "sine", .015]],
    /* ting-ri-ring: starts higher than the two bells and keeps rising, ends on a long very high ring with a shimmer above it */
    ting3: [[3136, 0, .09, "sine", .07], [3520, .06, .09, "sine", .07], [4186, .12, .1, "sine", .07], [5274, .2, 1.3, "sine", .08], [5288, .2, 1.1, "sine", .05],
            [6272, .36, .9, "sine", .045], [7040, .48, .9, "sine", .04], [8372, .6, 1.0, "sine", .03], [10548, .72, 1.0, "sine", .02]],
    levelup: [[392, 0, .14, "sawtooth", .045], [523, .12, .14, "sawtooth", .045], [659, .24, .14, "sawtooth", .045], [784, .36, .5, "triangle", .07], [1047, .36, .6, "sine", .05]],
    limit: [[330, 0, .12, "sawtooth", .05], [440, .1, .12, "sawtooth", .05], [880, .22, .5, "triangle", .07]],
    emergency: [[880, 0, .16, "square", .04], [660, .18, .16, "square", .04], [880, .36, .16, "square", .04], [660, .54, .16, "square", .04]],
    error: [[110, 0, .25, "sawtooth", .06], [104, .02, .25, "square", .03]],
    manifest: [[587, 0, .3, "sine", .04], [880, .1, .4, "sine", .04], [1175, .22, .5, "sine", .035]],
    accepted: [[523, 0, .1, "triangle", .06], [1047, .1, .25, "triangle", .06]],
    update: [[659, 0, .1, "triangle", .06], [988, .1, .2, "triangle", .06]],
    tap: [[1200, 0, .04, "sine", .03]],
  };
  /* the light coming down at the opening (user 2026-12-10 "위이이이이잉"): a long humming sweep rising in pitch, two voices a few hertz apart
     so it beats ("wing"), a slow vibrato, a soft breathy shimmer above; it swells for 1.5 s while the beam comes down and fades as it lands */
  function descend(a) {
    var t = a.currentTime, out = a.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.09, t + 0.6);
    out.gain.setValueAtTime(0.09, t + 1.4); out.gain.exponentialRampToValueAtTime(0.0001, t + 2.6); out.connect(a.destination);
    var lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 7; lfo.connect(lg); lfo.start(t); lfo.stop(t + 2.7);
    [[0, "sine", 1], [3.5, "sine", 0.8], [0, "triangle", 0.18, 2]].forEach(function (v) {
      var o = a.createOscillator(), g = a.createGain(), m = v[3] || 1; o.type = v[1];
      o.frequency.setValueAtTime((240 + v[0]) * m, t); o.frequency.exponentialRampToValueAtTime((620 + v[0]) * m, t + 1.5); o.frequency.exponentialRampToValueAtTime((560 + v[0]) * m, t + 2.6);
      lg.connect(o.frequency); g.gain.value = v[2]; o.connect(g); g.connect(out); o.start(t); o.stop(t + 2.7);
    });
  }
  function play(name) { var a = ac(), s = SOUNDS[name]; if (a && name === "descend") { try { var V3 = window.DT_V3_SOUND; if (V3 && V3.descend) V3.descend(a); else descend(a); } catch (e) { /* sound is optional */ } return; }   /* DT_V3_SOUND: the v3 test page (v3_start.js) swaps this one sound; without it nothing changes */ if (!a || !s) return; s.forEach(function (n) { tone(a, n[0], n[1], n[2], n[3], n[4]); }); }

  // ---------------------------------------------------------------- particles (voxel squares, one canvas over the page)
  var cv = null, ctx2 = null, parts = [], raf = 0;
  function canvas() {
    if (cv && cv.isConnected) return true;
    cv = document.createElement("canvas"); cv.className = "fx-canvas"; cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv); ctx2 = cv.getContext("2d"); size(); return !!ctx2;
  }
  function size() { if (!cv) return; var r = window.devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; ctx2.setTransform(r, 0, 0, r, 0, 0); }
  window.addEventListener("resize", size);
  // deterministic spread (no random numbers in the app): a golden-angle sequence
  var seq = 0;
  function frac(i) { return (i * 0.6180339887498949) % 1; }
  var SPARK = { min: 0.5, max: 3 };   // sparkle size in px (the tuning panel changes it live through DT_FX.spark)
  function burst(x, y, colors, n, power, up) {
    if (reduce || !canvas()) return;
    for (var i = 0; i < n; i++) {
      var k = ++seq, a = frac(k) * Math.PI * 2, sp = power * (0.35 + 0.65 * frac(k * 7 + 3));
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (up || 0) * (0.5 + frac(k * 3)), s: SPARK.min + frac(k * 5) * (SPARK.max - SPARK.min),
                   c: colors[k % colors.length], life: 0, max: 50 + Math.floor(frac(k * 11) * 40), spin: frac(k * 13) > .5 });
    }
    if (!raf) raf = requestAnimationFrame(step);
  }
  function rise(x0, x1, y, colors, n) {                  // sparkles rising from a band (level up, manifestation)
    if (reduce || !canvas()) return;
    for (var i = 0; i < n; i++) {
      var k = ++seq;
      parts.push({ x: x0 + (x1 - x0) * frac(k), y: y + 40 * frac(k * 5), vx: (frac(k * 3) - .5) * .6, vy: -1.2 - 2.2 * frac(k * 7), s: 2 + Math.floor(frac(k * 9) * 4),
                   c: colors[k % colors.length], life: -Math.floor(frac(k * 17) * 30), max: 70 + Math.floor(frac(k * 11) * 50), g: -0.004 });
    }
    if (!raf) raf = requestAnimationFrame(step);
  }
  function step() {
    raf = 0; if (!ctx2) return;
    ctx2.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(function (p) { return p.life < p.max; });
    parts.forEach(function (p) {
      p.life++; if (p.life < 0) return;
      p.x += p.vx; p.y += p.vy; p.vy += p.g === undefined ? 0.12 : p.g; p.vx *= 0.985;
      var t = p.life / p.max, al = t < .1 ? t * 10 : 1 - Math.pow(t, 2);
      ctx2.globalAlpha = Math.max(0, al);
      ctx2.fillStyle = p.c;
      var s = p.s * (p.spin ? (0.6 + 0.4 * Math.abs(Math.cos(p.life * 0.25))) : 1);
      ctx2.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.round(s), Math.round(s));
      if (p.s >= 6 && t < .6) { ctx2.globalAlpha = al * .35; ctx2.fillRect(Math.round(p.x - s), Math.round(p.y - s), Math.round(s * 2), Math.round(s * 2)); }
    });
    ctx2.globalAlpha = 1;
    if (parts.length) raf = requestAnimationFrame(step);
  }

  // ---------------------------------------------------------------- screen overlays
  function overlay(cls, ms) {
    if (reduce) return;
    var o = document.createElement("div"); o.className = "fx-overlay " + cls; o.setAttribute("aria-hidden", "true");
    document.body.appendChild(o); setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, ms);
  }
  function shake(el) { if (reduce) return; el.classList.remove("fx-shake"); void el.offsetWidth; el.classList.add("fx-shake"); }

  // ---------------------------------------------------------------- caption typing and number count-up
  function typeCaption(cap) {
    if (!cap || cap.getAttribute("data-fx-typed")) return;
    var full = cap.textContent; cap.setAttribute("data-fx-typed", "1"); cap.setAttribute("aria-label", full);
    cap.classList.add("fx-caret");
    if (reduce) return;
    var i = 0; cap.textContent = "";
    var timer = setInterval(function () {
      i += 2; cap.textContent = full.slice(0, i);
      if (i >= full.length) { clearInterval(timer); cap.textContent = full; }
    }, 18);
  }
  var NUM = /([+＋]?)(\d+(?:\.\d+)?)/g;
  function countUp(win) {
    if (reduce) return;
    var walker = document.createTreeWalker(win, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = walker.nextNode())) {
      var p = n.parentNode;
      if (!p || p.closest && p.closest(".sys-cap,button,select,option,input,textarea,.fx-nocount")) continue;
      if (/[+＋]\s*\d|→/.test(n.nodeValue)) nodes.push(n);
    }
    nodes.forEach(function (node) {
      var text = node.nodeValue, tokens = [], m, last = 0;
      NUM.lastIndex = 0;
      while ((m = NUM.exec(text))) {
        tokens.push({ pre: text.slice(last, m.index), sign: m[1], v: parseFloat(m[2]), d: (m[2].split(".")[1] || "").length, raw: m[0] });
        last = m.index + m[0].length;
      }
      if (!tokens.length) return;
      var tail = text.slice(last);
      // a "+x" counts from 0; the number right after "→" counts from the number before the arrow
      tokens.forEach(function (t, i) {
        t.from = t.v; t.anim = false;
        if (t.sign) { t.from = 0; t.anim = true; }
        else if (i > 0 && /→\s*(Lv\.?\s*)?$/.test(t.pre)) { t.from = tokens[i - 1].v; t.anim = t.from !== t.v; }
      });
      if (!tokens.some(function (t) { return t.anim; })) return;
      var t0 = performance.now(), dur = 900;
      function frame(now) {
        var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), s = "";
        tokens.forEach(function (t) { s += t.pre + (t.anim && k < 1 ? t.sign + (t.from + (t.v - t.from) * e).toFixed(t.d) : t.raw); });
        node.nodeValue = s + tail;
        if (k < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  // ---------------------------------------------------------------- opening a window
  function themeOf(win) {
    var cap = win.querySelector(".sys-cap"), text = (cap ? cap.textContent : "") + " " + (win.getAttribute("data-fx") || "");
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i][0].test(text)) return THEMES[i][1];
    return "plain";
  }
  function signature(win) {
    var cap = win.querySelector(".sys-cap"), h = win.querySelector("h1,h2,.sys-title,.sys-sub");
    return (cap ? cap.textContent : "") + "|" + (h ? h.textContent : "") + "|" + (win.getAttribute("data-fx-key") || "");
  }
  function open(win) {
    if (win.getAttribute("data-fx-done")) return;
    win.setAttribute("data-fx-done", "1");
    var sig = signature(win), now = Date.now(), again = seen[sig] && now - seen[sig] < 120000;
    seen[sig] = now;
    var theme = themeOf(win);
    win.classList.add("fx-" + theme);
    if (again) { win.classList.add("fx-still"); return; }   // the same window redrawn (e.g. a progress tap): no replay
    win.classList.add("fx-open");
    typeCaption(win.querySelector(".sys-cap"));
    setTimeout(function () { fire(win, theme); }, reduce ? 0 : 260);
  }
  function center(win) { var r = win.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 160), r: r }; }
  function fire(win, theme) {
    if (!win.isConnected) return;
    var c = center(win), col = COLORS[theme];
    switch (theme) {
      case "clear": play("clear"); burst(c.x, c.y, col, 70, 7, 2); countUp(win); break;
      case "reward": play("reward"); burst(c.x, c.y, col, 90, 8, 3); rise(c.r.left, c.r.right, c.r.bottom - 20, col, 40); countUp(win); break;
      case "levelup": play("levelup"); overlay("fx-flash", 900); overlay("fx-rays", 2600); burst(c.x, c.y, col, 140, 10, 3);
        rise(0, innerWidth, innerHeight - 30, col, 90); countUp(win); shake(win); break;
      case "limit": play("limit"); overlay("fx-flash red", 700); burst(c.x, c.y, col, 110, 9, 2); countUp(win); shake(win); break;
      case "emergency": play("emergency"); overlay("fx-alarm", 1600); shake(win); break;
      case "error": play("error"); win.classList.add("fx-glitch"); break;
      case "manifest": play("manifest"); rise(c.r.left, c.r.right, c.r.bottom - 10, col, 50); break;
      case "accepted": play("accepted"); burst(c.x, c.y, col, 50, 6, 1); break;
      case "update": play("update"); burst(c.x, c.y, col, 50, 6, 1); countUp(win); break;
      case "newquest": play("newquest"); break;
      default: play("open");
    }
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.classList && root.classList.contains("sys-win")) open(root);
    var list = root.querySelectorAll ? root.querySelectorAll(".sys-win") : [];
    for (var i = 0; i < list.length; i++) open(list[i]);
  }
  function start() {
    var mo = new MutationObserver(function (recs) {
      recs.forEach(function (r) { for (var i = 0; i < r.addedNodes.length; i++) scan(r.addedNodes[i]); });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    scan(document.body);
    // a soft tick on every button press (sound only)
    document.addEventListener("click", function (e) { var b = e.target && e.target.closest && e.target.closest("button"); if (b && !b.disabled) play("tap"); }, true);
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);

  // a level, XP or stat value that rose since the last look: float a label over an element (used by the shell's HUD)
  function floatText(el, text, cls) {
    if (!el || !el.isConnected) return;
    var r = el.getBoundingClientRect(), f = document.createElement("div");
    f.className = "fx-float " + (cls || ""); f.textContent = text; f.setAttribute("aria-hidden", "true");
    f.style.left = (r.left + r.width / 2) + "px"; f.style.top = (r.top + window.scrollY) + "px";
    document.body.appendChild(f); setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1600);
    if (!reduce) burst(r.left + r.width / 2, r.top + r.height / 2, COLORS.reward, 18, 4, 1);
  }
  function soundButton() {
    var b = document.createElement("button");
    b.type = "button"; b.className = "fx-sound";
    function paint() { b.textContent = soundOn ? "🔊" : "🔈"; b.setAttribute("aria-label", soundOn ? "효과음 끄기" : "효과음 켜기"); b.setAttribute("aria-pressed", String(soundOn)); }
    b.addEventListener("click", function (e) {
      e.stopPropagation(); soundOn = !soundOn; try { localStorage.setItem(SOUND_KEY, soundOn ? "on" : "off"); } catch (x) { /* no storage */ }
      paint(); if (soundOn) play("accepted");
    });
    paint(); return b;
  }
  window.DT_FX = { spark: SPARK, play: play, burst: burst, rise: rise, floatText: floatText, soundButton: soundButton, scan: scan, overlay: overlay };
})();
