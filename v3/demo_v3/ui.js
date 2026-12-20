// Dream Tree 통합 데모 v3 — 화면 틀: 메인(날짜·요일·시간·레벨·느낌표), 위로 밀어 여는 3×3 메뉴, 메뉴 화면 틀.
(function () {
  var G = window.DT_LOGIC, CFG = window.DT_CFG, ST = window.DT_STORE, WD = window.DT_WORLD, UI = {}, screens = {}, stack = [], menuOpen = false, secHooks = [];
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, p) {
    var e = document.createElement(tag), i, k;
    if (p) for (k in p) {
      if (k === "class") e.className = p[k]; else if (k === "text") e.textContent = p[k]; else if (k === "style") e.style.cssText = p[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), p[k]); else if (p[k] === true) e.setAttribute(k, ""); else if (p[k] !== false && p[k] != null) e.setAttribute(k, p[k]);
    }
    for (i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(e, c) { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(function (x) { add(e, x); }); else e.appendChild(typeof c === "object" ? c : document.createTextNode(String(c))); }
  function svg(inner, vb) { var t = document.createElement("template"); t.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (vb || "0 0 64 64") + '">' + inner + "</svg>"; return t.content.firstChild; }

  // ---------- 아이콘 (직접 그린 컬러 SVG) ----------
  var IC = {
    quest: '<rect x="11" y="10" width="42" height="49" rx="5" fill="#b9793f" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><rect x="16" y="16" width="32" height="38" rx="2" fill="#fff8ea" stroke="#5a3a26" stroke-width="1.6"/><path d="M40 54l8-8v8z" fill="#e6d6b8" stroke="#5a3a26" stroke-width="1.6" stroke-linejoin="round"/><rect x="23" y="4" width="18" height="12" rx="3" fill="#aeb6c8" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><rect x="28" y="7" width="8" height="4" rx="1.5" fill="#5a3a26"/><g stroke="#5a3a26" stroke-width="2.6" stroke-linecap="round"><path d="M28 25h15M28 34h15M28 43h10"/></g><g fill="none" stroke="#3aa64a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M19.500 25l2 2 3.500-4M19.500 34l2 2 3.500-4M19.500 43l2 2 3.500-4"/></g>',
    status: '<path d="M30 30L52 6l6 0 0 6L36 36z" fill="#d9e2ee" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><path d="M52 6L33 33" stroke="#fff" stroke-width="2"/><path d="M24 30l10 10-4 4-10-10z" fill="#e9c25a" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 40L12 52" stroke="#5a3a26" stroke-width="8" stroke-linecap="round"/><path d="M24 40L12 52" stroke="#9a6a3c" stroke-width="4" stroke-linecap="round"/><circle cx="10" cy="54" r="4" fill="#e9c25a" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><path d="M34 26c5 2 11 2 16-1 0 0 4 2 8 2 0 14-4 26-16 32C32 55 28 45 28 34c2-2 4-5 6-8z" fill="#8a5a36" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><path d="M36 31c4 1 9 1 13-1 1 1 3 1 5 2-1 10-4 17-12 22-6-3-9-10-9-18z" fill="#7f9bc0" stroke="#5a3a26" stroke-width="1.6"/><path d="M43 31v22M34 40h19" stroke="#c9d8ec" stroke-width="2.4"/>',
    record: '<path d="M32 24v32" stroke="#5a3a26" stroke-width="2.4"/><path d="M4 22c9-4 19-3 28 2v32c-9-5-19-6-28-2z" fill="#fff6e0" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><path d="M60 22c-9-4-19-3-28 2v32c9-5 19-6 28-2z" fill="#fff0d0" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><path d="M4 54c9-4 19-3 28 2 9-5 19-6 28-2v5c-9-3-19-2-28 2-9-4-19-5-28-2z" fill="#a8733e" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><g stroke="#c9a877" stroke-width="2" stroke-linecap="round"><path d="M10 30c5-1 10-1 15 1M10 37c5-1 10-1 15 1M10 44c5-1 10-1 15 1"/></g><path d="M46 46V36" stroke="#3f9a35" stroke-width="2.4" stroke-linecap="round"/><path d="M46 39c-5 0-8-3-8-7 5 0 8 3 8 7zM46 37c0-5 3-8 8-8 0 5-3 8-8 8z" fill="#7fd24b" stroke="#3f8a2e" stroke-width="1.4"/><path d="M32 22V10" stroke="#3f9a35" stroke-width="3" stroke-linecap="round"/><path d="M32 14C25 14 20 10 19 3c8-1 13 3 13 11zM32 12c0-7 5-11 13-11 0 8-5 12-13 11z" fill="#6fd64d" stroke="#3f8a2e" stroke-width="2" stroke-linejoin="round"/>',
    fortune: '<defs><radialGradient id="cb" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#f3ecff"/><stop offset=".45" stop-color="#b79cf5"/><stop offset="1" stop-color="#7e5fd6"/></radialGradient></defs><path d="M16 52h32l4 7H12z" fill="#8a5a36" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><rect x="20" y="46" width="24" height="7" rx="2" fill="#a8733e" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><circle cx="32" cy="28" r="20" fill="url(#cb)" stroke="#5a3f8f" stroke-width="2.4"/><path d="M20 22c2-6 7-10 13-10" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round" opacity=".9"/><path d="M26 36c5 5 13 4 16-2" stroke="#d9c9ff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M8 12l1.800 4.200L14 18l-4.200 1.800L8 24l-1.800-4.200L2 18l4.200-1.800zM56 8l1.500 3.500L61 13l-3.500 1.500L56 18l-1.500-3.500L51 13l3.500-1.500zM58 36l1.200 2.800L62 40l-2.800 1.200L58 44l-1.200-2.800L54 40l2.800-1.200z" fill="#ffe27a" stroke="#d9a520" stroke-width="1"/>',
    goal: '<path d="M32 16V8" stroke="#3f9a35" stroke-width="3" stroke-linecap="round"/><path d="M32 11c-6 0-10-3-11-9 7 0 11 3 11 9zM32 10c0-6 4-9 11-9 0 6-4 9-11 9z" fill="#6fd64d" stroke="#3f8a2e" stroke-width="2" stroke-linejoin="round"/><path d="M19 17H8c0 10 4 15 12 16M45 17h11c0 10-4 15-12 16" fill="none" stroke="#5a3a26" stroke-width="7"/><path d="M19 17H8c0 10 4 15 12 16M45 17h11c0 10-4 15-12 16" fill="none" stroke="#f2b632" stroke-width="3.200"/><path d="M17 14h30v14a15 15 0 0 1-30 0z" fill="#ffd24a" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><path d="M22 17v11a10 10 0 0 0 4 8" stroke="#fff3b8" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="33" cy="26" r="5" fill="#5cc24a" stroke="#3f8a2e" stroke-width="1.600"/><rect x="28" y="42" width="8" height="8" fill="#e0a52a" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><rect x="19" y="50" width="26" height="9" rx="2" fill="#ffd24a" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/>',
    analysis: '<rect x="34" y="34" width="7" height="14" fill="#f29a4a" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><rect x="43" y="26" width="7" height="22" fill="#5cc24a" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><rect x="52" y="16" width="7" height="32" fill="#4fb6c9" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><path d="M36 22l8-6 6 3 9-10" fill="none" stroke="#5a3a26" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 22l8-6 6 3 9-10" fill="none" stroke="#2f8f86" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><path d="M59 9l-7 0M59 9l0 7" stroke="#2f8f86" stroke-width="2.600" stroke-linecap="round"/><path d="M34 40l18 18" stroke="#5a3a26" stroke-width="9" stroke-linecap="round"/><path d="M36 42l15 15" stroke="#c0496a" stroke-width="5" stroke-linecap="round"/><circle cx="23" cy="27" r="17" fill="#eef4fb" stroke="#5a3a26" stroke-width="2.400"/><circle cx="23" cy="27" r="13.500" fill="#fff" stroke="#9aa6bd" stroke-width="2"/><rect x="14" y="27" width="4.500" height="8" fill="#f29a4a"/><rect x="20.700" y="22" width="4.500" height="13" fill="#5cc24a"/><rect x="27.400" y="18" width="4.500" height="17" fill="#4fb6c9"/>',
    codex: '<path d="M12 8h34a6 6 0 0 1 6 6v40H16a5 5 0 0 1-5-5V9z" fill="#9a6238" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><path d="M15 50h37v8H17a4 4 0 0 1 0-8z" fill="#fff6e0" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><rect x="11" y="8" width="7" height="42" fill="#7a4a28" stroke="#5a3a26" stroke-width="1.600"/><rect x="24" y="16" width="20" height="18" rx="2" fill="#fff0d0" stroke="#5a3a26" stroke-width="1.800"/><path d="M34 20v10M28 22c2-1 4-1 6 1 2-2 4-2 6-1v8c-2-1-4-1-6 1-2-2-4-2-6-1z" fill="#fff" stroke="#b08a5a" stroke-width="1.400" stroke-linejoin="round"/><rect x="52" y="14" width="5" height="7" rx="1" fill="#5cc24a" stroke="#5a3a26" stroke-width="1.400"/><rect x="52" y="24" width="5" height="7" rx="1" fill="#f29a4a" stroke="#5a3a26" stroke-width="1.400"/><rect x="52" y="34" width="5" height="7" rx="1" fill="#e05a6a" stroke="#5a3a26" stroke-width="1.400"/><path d="M24 50v11l3.500-3 3.500 3V50z" fill="#e05a4a" stroke="#5a3a26" stroke-width="1.600" stroke-linejoin="round"/>',
    achieve: '<path d="M20 38l-7 20 9-3 5 7 6-19zM44 38l7 20-9-3-5 7-6-19z" fill="#e0483f" stroke="#5a3a26" stroke-width="2.4" stroke-linejoin="round"/><circle cx="32" cy="25" r="20" fill="#ffd24a" stroke="#5a3a26" stroke-width="2.400"/><circle cx="32" cy="25" r="14.500" fill="#f7b92e" stroke="#c98a14" stroke-width="1.800"/><path d="M32 13l3.600 7.400 8.100 1.100-5.900 5.700 1.400 8.100-7.200-3.900-7.200 3.900 1.400-8.100-5.900-5.700 8.100-1.100z" fill="#fff3b8" stroke="#c98a14" stroke-width="1.600" stroke-linejoin="round"/><path d="M17 16c3-5 8-8 13-9" stroke="#fff8d8" stroke-width="2.600" fill="none" stroke-linecap="round"/>',
    setting: '<path d="M27 4h10l1.500 7.200 5.200 2.200 6.200-4 7 7-4 6.200 2.200 5.200L62 29v10l-7.200 1.500-2.200 5.200 4 6.200-7 7-6.200-4-5.200 2.200L37 64H27l-1.500-7.200-5.200-2.200-6.200 4-7-7 4-6.200-2.200-5.200L2 39V29l7.200-1.500 2.200-5.200-4-6.200 7-7 6.200 4 5.200-2.200z" fill="#8f9bb5" stroke="#4a5670" stroke-width="2.400" stroke-linejoin="round" transform="translate(3.2 2.200) scale(.9)"/><path d="M14 22c3-5 7-8 12-10" stroke="#c9d3e6" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="32" cy="32.800" r="9.500" fill="#f4eef6" stroke="#4a5670" stroke-width="2.400"/>',
    camera: '<rect x="6" y="18" width="52" height="36" rx="7" fill="#fff" stroke="#55607a" stroke-width="4"/><path d="M22 18l4-7h12l4 7" fill="#fff" stroke="#55607a" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="36" r="10" fill="none" stroke="#55607a" stroke-width="4"/><circle cx="32" cy="36" r="3.500" fill="#55607a"/>',
    avatar: '<rect width="64" height="64" fill="#6fa8e8"/><path d="M12 64c0-12 8-18 20-18s20 6 20 18z" fill="#3f6fb5" stroke="#2c3f6e" stroke-width="2"/><path d="M22 50l10 8 10-8v-4H22z" fill="#9cc0ee" stroke="#2c3f6e" stroke-width="1.600"/><rect x="16" y="20" width="32" height="28" rx="9" fill="#f6cfa6" stroke="#5a3a26" stroke-width="2"/><path d="M13 30c-3-12 4-22 19-22s23 9 19 22c-2-4-4-7-7-8-1 3-3 4-6 4 1-2 1-3 0-5-3 4-8 6-14 6 1-1 2-3 2-4-5 1-9 5-13 13z" fill="#7a4a2a" stroke="#4a2a16" stroke-width="2" stroke-linejoin="round"/><path d="M30 8l3-5 2 5 5-3-1 6" fill="#7a4a2a" stroke="#4a2a16" stroke-width="2" stroke-linejoin="round"/><rect x="23" y="33" width="4" height="6" rx="1.500" fill="#2a1c14"/><rect x="37" y="33" width="4" height="6" rx="1.500" fill="#2a1c14"/><path d="M29 43h6" stroke="#a8644a" stroke-width="2" stroke-linecap="round"/><circle cx="20.500" cy="41" r="2.500" fill="#f7a9a0" opacity=".8"/><circle cx="43.500" cy="41" r="2.500" fill="#f7a9a0" opacity=".8"/>',
    bed: '<rect x="8" y="30" width="48" height="14" rx="4" fill="#fff"/><rect x="8" y="22" width="18" height="12" rx="5" fill="#ffe1ef"/><path d="M8 18v32M56 34v16" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
    tooth: '<path d="M20 10c5-3 8 1 12 1s7-4 12-1c7 4 5 14 3 20-2 7-2 22-7 22-4 0-3-13-8-13s-4 13-8 13c-5 0-5-15-7-22-2-6-4-16 3-20z" fill="#fff"/>',
    drop: '<path d="M32 6c9 13 17 22 17 33a17 17 0 0 1-34 0C15 28 23 19 32 6z" fill="#fff"/><path d="M24 40a8 8 0 0 0 8 8" stroke="#bfe3ff" stroke-width="4" fill="none" stroke-linecap="round"/>',
    dumbbell: '<rect x="20" y="28" width="24" height="8" rx="2" fill="#fff"/><rect x="10" y="18" width="10" height="28" rx="4" fill="#fff"/><rect x="44" y="18" width="10" height="28" rx="4" fill="#fff"/><rect x="4" y="24" width="6" height="16" rx="3" fill="#fff"/><rect x="54" y="24" width="6" height="16" rx="3" fill="#fff"/>',
    broom: '<path d="M44 6L28 34" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M18 32l16 9-8 17-22-9z" fill="#fff"/><path d="M12 46l4-8M19 50l4-8M26 53l3-7" stroke="#c9b6ff" stroke-width="2.500"/>',
    bowl: '<path d="M8 30h48a24 24 0 0 1-48 0z" fill="#fff"/><path d="M22 22c-3-4 3-6 0-10M32 22c-3-4 3-6 0-10M42 22c-3-4 3-6 0-10" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round"/>',
    shower: '<path d="M14 54V20a12 12 0 0 1 24 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M28 22h20a10 10 0 0 0-20 0z" fill="#fff"/><path d="M32 30v6M38 30v9M44 30v6M35 42v6M41 44v6" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>',
    book: '<path d="M8 14c8-3 16-3 24 2v36c-8-5-16-5-24-2zM56 14c-8-3-16-3-24 2v36c8-5 16-5 24-2z" fill="#fff"/><path d="M32 16v36" stroke="#c9b6ff" stroke-width="2.500"/>',
    moon: '<path d="M40 8a24 24 0 1 0 16 34A20 20 0 0 1 40 8z" fill="#fff"/><path d="M48 12l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" fill="#fff3a6"/>',
    globe: '<circle cx="32" cy="32" r="23" fill="none" stroke="#fff" stroke-width="5"/><path d="M9 32h46M32 9c-12 12-12 34 0 46M32 9c12 12 12 34 0 46" fill="none" stroke="#fff" stroke-width="3.500"/>',
    note: '<path d="M24 46V14l26-6v32" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><ellipse cx="17" cy="47" rx="9" ry="7" fill="#fff"/><ellipse cx="43" cy="41" rx="9" ry="7" fill="#fff"/>',
    code: '<path d="M22 18L8 32l14 14M42 18l14 14-14 14M37 12L27 52" fill="none" stroke="#fff" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>',
    target: '<circle cx="32" cy="32" r="23" fill="none" stroke="#fff" stroke-width="5"/><circle cx="32" cy="32" r="12" fill="none" stroke="#fff" stroke-width="5"/><circle cx="32" cy="32" r="4" fill="#fff"/>',
    lotus: '<path d="M32 12c8 9 8 22 0 34-8-12-8-25 0-34z" fill="#fff"/><path d="M12 26c11 0 18 8 20 20-12-1-20-8-20-20zM52 26c-11 0-18 8-20 20 12-1 20-8 20-20z" fill="#fff" opacity=".85"/><path d="M8 50h48" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'
  };
  /* 도트 아이콘 (사용자 2026-12-13: "지금 UI디자인을 도트로 변경. 세계관에 어울리게"). 기준 = docs/design_v1/DESIGN_RULES.md.
     사용자가 준 그림: quest status diary time world photo settings qs_*. 그림이 없는 것(gen_*)은 qs_* 와 같은 32칸 방식으로 tools/make_dot_icons.py 가 만든 임시 그림 */
  var PIX = { quest: "quest", status: "status", record: "diary", fortune: "time", goal: "world", analysis: "gen_analysis", codex: "photo", achieve: "gen_achieve", setting: "settings",
    camera: "gen_camera", avatar: "gen_avatar", bed: "qs_bed", tooth: "qs_tooth", drop: "qs_drop", dumbbell: "qs_gym", moon: "qs_rest",
    broom: "gen_broom", bowl: "gen_bowl", shower: "gen_shower", book: "gen_book", note: "gen_note", code: "gen_code", lotus: "gen_lotus", target: "gen_target", globe: "gen_globe" };
  function icon(name) { var f = PIX[name] || PIX.target; return el("img", { class: "pix", src: "dot/" + f + ".png?v=1", alt: "", draggable: "false" }); }
  function qicon(name, big) { return el("div", { class: "ico" + (big ? " big" : "") }, icon(name)); }

  // ---------- 표시용 계산 ----------
  function hexMix(pairs) { var r = 0, g = 0, b = 0, w = 0; pairs.forEach(function (p) { var n = parseInt(p[0].slice(1), 16); r += (n >> 16 & 255) * p[1]; g += (n >> 8 & 255) * p[1]; b += (n & 255) * p[1]; w += p[1]; }); w = w || 1;
    return "#" + [r, g, b].map(function (v) { return ("0" + Math.round(v / w).toString(16)).slice(-2); }).join(""); }
  function statHex(id) { for (var i = 0; i < CFG.STATS.length; i++) if (CFG.STATS[i].id === id) return CFG.STATS[i].hex; return "#ffffff"; }
  function divShare(S) { var t = 0; for (var k in S.stats) t += S.stats[k]; return t > 0 ? S.stats.DIV / t : 0; }
  // 보석 열매 색: 그 퀘스트의 능력치 분배 색 + 신성력 비중만큼 흰색
  function gemColor(dist, S) { var p = []; for (var k in dist) p.push([statHex(k), dist[k]]); var c = hexMix(p), w = Math.min(0.85, divShare(S) * 3); return hexMix([[c, 1 - w], ["#ffffff", w]]); }
  function pendantColor(S) { var p = []; CFG.STATS.forEach(function (s) { if (S.stats[s.id] > 0) p.push([s.hex, S.stats[s.id]]); }); return p.length ? hexMix(p) : "#ffffff"; }
  function hms(sec) { sec = Math.max(0, Math.floor(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, p = function (n) { return (n < 10 ? "0" : "") + n; }; return p(h) + ":" + p(m) + ":" + p(s); }
  function mins(sec) { var m = sec / 60; if (m >= 60) return Math.floor(m / 60) + "시간 " + Math.round(m % 60) + "분"; return (m < 10 && m % 1 ? m.toFixed(1) : Math.round(m)) + "분"; }
  function dayLabel(day) { var p = day.split("-"); return +p[1] + "월 " + +p[2] + "일 (" + CFG.WEEK[G.weekday(day)] + ")"; }
  // 오늘의 운세 — 모의 값 (Genesis Engine 미연결). 날짜 글자에서 정해지는 고정값이라 같은 날은 항상 같다.
  function fortune(S) {
    if (S.settings.fortuneTest != null) return S.settings.fortuneTest;
    var h = 2166136261, d = S.day; for (var i = 0; i < d.length; i++) { h ^= d.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 0.15 + 0.8 * ((h >>> 0) % 1000) / 999;
  }
  function liveSecs(S, qid, day) { var r = (S.days[day] || { q: {} }).q[qid], s = r ? r.secs : 0; if (S.timer && S.timer.qid === qid && S.timer.day === day) s += Math.max(0, (ST.now() - S.timer.start) / 1000); return s; }

  // ---------- 세계와 연결 ----------
  function pushWorld() {
    var S = ST.state, now = ST.now(), n = 0;
    var fr = S.fruits.filter(function (f) { return f.state !== "eaten"; }).map(function (f) {
      return { id: f.id, n: +f.id.slice(1) || ++n, phase: G.fruitPhase(f, now), ripe: Math.min(1, (now - f.born) / 1000 / CFG.TEMP.fruitRipenSec), color: gemColor(f.dist, S) }; });
    WD.set({ level: G.levelOf(S.exp), fruits: fr, fortune: fortune(S), aura: S.settings.aura !== false, menu: menuOpen || stack.length > 0, gem: pendantColor(S), now: ST.now });
  }

  // ---------- 메인 ----------
  function drawHud() {
    var S = ST.state, d = new Date(ST.now()), hud = $("hud"); hud.textContent = "";
    var p = function (n) { return (n < 10 ? "0" : "") + n; }, open = G.hasOpen(S);
    hud.appendChild(el("div", { class: "bar" },   // 용사 얼굴 그림은 뺐다 (사용자 2026-12-13: "드림트리 옆에 이상한 도트모양 얼굴 없애")
      el("div", { class: "mid" }, el("div", { class: "ttl", text: "Dream Tree" }), el("div", { class: "sub2", text: p(d.getMonth() + 1) + "." + p(d.getDate()) + " (" + CFG.WEEK[d.getDay()] + ") " + p(d.getHours()) + ":" + p(d.getMinutes()) + " / Lv." + G.levelOf(S.exp) + " 용사" })),
      el("button", { class: "qb", "aria-label": "퀘스트", onclick: function () { UI.open("quest"); } }, icon("quest"), open ? el("span", { class: "bang", text: "!" }) : null)));
  }
  var MENU = [["quest", "퀘스트"], ["status", "스테이터스"], ["record", "성장 기록"], ["fortune", "오늘의 운세"], ["goal", "성장 목표"], ["analysis", "성장 분석"], ["codex", "도감"], ["achieve", "업적"], ["setting", "설정"]];
  function drawMenu() {
    var m = $("menu"), S = ST.state; m.textContent = "";
    var g = el("div", { class: "grid" });
    MENU.forEach(function (it) { g.appendChild(el("button", { class: "tile", onclick: function () { UI.open(it[0]); } }, el("i", { class: "fx" }), icon(it[0]), el("span", { text: it[1] }), it[0] === "quest" && G.hasOpen(S) ? el("span", { class: "bang", text: "!" }) : null)); });
    m.appendChild(el("div", { class: "panel" }, g, el("button", { class: "close", onclick: function () { UI.menu(false); } }, el("span", { text: "〈" }), el("span", { text: "닫기" }))));
  }
  function drawGrab() {
    var g = $("grab"); g.textContent = "";
    g.appendChild(el("button", { class: "cam glass", "aria-label": "세계 사진 찍기", onclick: function (e) { e.stopPropagation(); shoot(); } }, icon("camera")));
    g.appendChild(el("div", { class: "hbar", role: "button", "aria-label": "메뉴 열기 (위로 쓸어 올리기)" }));   // 아이폰의 홈 막대처럼: 아래에서 위로 쓸어 올리면 메뉴가 손가락을 따라 올라온다 (사용자 2026-12-13)
  }
  // 카메라: 글자 없는 세계 장면을 찍어 오늘 성장 기록에 붙일 수 있다 (개인 사진과 구별해 '세계 사진'으로 둔다)
  function shoot() {
    WD.snapshot(function (blob) { if (!blob) return; var url = URL.createObjectURL(blob);
      UI.modal(function (box, close) { box.appendChild(el("h3", { text: "세계 사진" })); box.appendChild(el("img", { class: "shot", src: url, alt: "지금의 세계" }));
        box.appendChild(el("div", { class: "row" }, el("button", { class: "btn g", text: "닫기", onclick: close }), el("button", { class: "btn", text: "오늘 기록에 붙이기", onclick: function () { close(); ST.putPhoto(blob).then(function (id) { ST.act(function (s, t) { G.addShot(s, id, t); }); UI.toast("오늘의 성장 기록에 붙였어요"); }); } }))); }); });
  }
  UI.menu = function (on) { menuOpen = !!on; document.body.classList.toggle("menu", menuOpen); pushWorld(); };
  function swipe(node, up, down) { var y0 = null; node.addEventListener("pointerdown", function (e) { y0 = e.clientY; }); node.addEventListener("pointerup", function (e) { if (y0 == null) return; var d = e.clientY - y0; y0 = null; if (d < -24 || Math.abs(d) < 8) { if (up) up(); } else if (d > 24 && down) down(); }); }

  // ---------- 메뉴 화면 ----------
  UI.screen = function (name, def) { screens[name] = def; };
  // 메뉴를 손가락으로 끌어 올리고 내린다(아이폰의 쓸어 올리기처럼). 세로 화면에서는 판이 손가락을 따라 움직이고, 놓을 때 넘긴 거리나 빠르기로 열림/닫힘을 정한다.
  function pull(node, opening) {
    var m = $("menu"), y0 = null, t0 = 0, dy = 0, moved = false, H = 0, tall = true;
    function end(e, cancel) {
      if (y0 == null) return; var v = dy / Math.max(1, e.timeStamp - t0); y0 = null;
      m.style.transition = ""; m.style.transform = ""; m.style.pointerEvents = "";
      if (moved) setTimeout(function () { moved = false; }, 80);
      if (cancel) return;
      if (opening) { if (dy < -Math.min(70, H * 0.25) || (dy < -24 && v < -0.45) || (!moved && e.target.classList.contains("hbar"))) UI.menu(true); }
      else if (dy > Math.min(70, H * 0.25) || (dy > 24 && v > 0.45)) UI.menu(false);
    }
    node.addEventListener("pointerdown", function (e) {
      if (opening && e.target.closest("button")) return;
      y0 = e.clientY; t0 = e.timeStamp; dy = 0; moved = false; H = m.offsetHeight; tall = window.innerHeight >= window.innerWidth;
    });
    node.addEventListener("pointermove", function (e) {
      if (y0 == null) return; dy = e.clientY - y0;
      if (!moved && Math.abs(dy) > 8) { moved = true; try { node.setPointerCapture(e.pointerId); } catch (x) { /* 없어도 된다 */ } }   // 끌기 시작한 뒤에만 잡는다(누르기만 한 버튼은 그대로 눌린다)
      if (!moved || !tall) return;
      var y = opening ? Math.max(0, H * 1.08 + dy) : Math.max(0, dy);
      m.style.transition = "none"; m.style.transform = "translateY(" + y + "px)";
    });
    node.addEventListener("pointerup", function (e) { end(e, false); });
    node.addEventListener("pointercancel", function (e) { end(e, true); });
    node.addEventListener("click", function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);   // 끌다 놓은 자리의 버튼은 눌리지 않는다
  }
  UI.open = function (name, arg) { stack.push({ name: name, arg: arg }); render(); };
  UI.back = function () { stack.pop(); render(); };
  UI.replace = function (name, arg) { stack[stack.length - 1] = { name: name, arg: arg }; render(); };
  UI.rerender = function (force) { var a = document.activeElement; if (!force && a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT" || a.isContentEditable)) return; render(true); };
  function render(keep) {
    var sh = $("sheet"), top = stack[stack.length - 1], scroll = keep && sh.querySelector(".body") ? sh.querySelector(".body").scrollTop : 0;
    secHooks = [];
    document.body.classList.toggle("sheet", !!top);
    if (!top) { sh.hidden = true; sh.textContent = ""; pushWorld(); drawHud(); drawMenu(); return; }
    var def = screens[top.name], body = el("div", { class: "body" }), head = el("header", { class: "sh" }, el("button", { class: "back", text: "‹", "aria-label": "뒤로", onclick: UI.back }), el("span", { text: typeof def.title === "function" ? def.title(top.arg) : def.title }), el("span", { class: "sp" }));
    def.draw(body, top.arg, head);
    if (keep) sh.style.animation = "none"; else sh.style.animation = "";
    sh.textContent = ""; sh.appendChild(head); sh.appendChild(body); sh.hidden = false; body.scrollTop = scroll;
    pushWorld();
  }
  UI.everySecond = function (f) { secHooks.push(f); };

  // ---------- 알림 ----------
  UI.toast = function (text) { var t = el("div", { class: "toast glass sh", text: text }); $("over").appendChild(t); setTimeout(function () { t.remove(); }, 2700); };
  UI.result = function (kind, sub) {   // 일반 결과 연출은 짧게 (STEP 11)
    var name = { PERFECT: "PERFECT", ASTEP: "A STEP", REST: "REST", NONE: "기록 없음" }[kind] || kind;
    var r = el("div", { class: "res glass sh" }, el("b", { text: name }), sub ? el("span", { class: "sub", text: sub }) : null); $("over").appendChild(r); setTimeout(function () { r.remove(); }, 950);
  };
  UI.modal = function (build) { var m = el("div", { class: "modal" }), box = el("div", { class: "box glass sh" }); m.appendChild(box); var close = function () { m.remove(); }; build(box, close); document.body.appendChild(m); return close; };
  function special() {     // 레벨업 같은 특별 연출은 따로 (STEP 11)
    var S = ST.state; if (!S.pendingLevel) return; var lv = S.pendingLevel; delete S.pendingLevel; ST.save();
    setTimeout(function () { WD.burstTree("#fff3b0"); var r = el("div", { class: "res glass sh lvup", style: "animation-duration:2.2s" }, el("span", { class: "sub", text: "LEVEL UP" }), el("b", { text: "Lv. " + lv }), el("span", { class: "sub", text: "나무가 자랐어요" })); $("over").appendChild(r); setTimeout(function () { r.remove(); }, 2250); }, 1000);
  }

  UI.boot = function () {
    var info = ST.load();
    WD.init($("c"), { onEat: function (id) { var ok = ST.act(function (S, now) { return G.eatFruit(S, id, now); }); if (ok) UI.toast("용사가 열매를 먹었어요 · P +" + CFG.TEMP.fruitP); } });
    WD.setOptions(ST.state.settings);
    ST.on(function () { pushWorld(); drawHud(); drawMenu(); special(); UI.rerender(); });
    drawGrab();
    pull($("grab"), true); pull($("menu"), false);
    $("c").addEventListener("click", function () { if (menuOpen) UI.menu(false); });
    window.addEventListener("keydown", function (e) { if (e.key === "ArrowUp" && !stack.length) UI.menu(true); if (e.key === "Escape") { if (stack.length) UI.back(); else UI.menu(false); } });
    render();
    setInterval(function () {
      var S = ST.state, before = S.day;
      if (G.questDay(ST.now()) !== S.day) { ST.act(function (s, now) { G.tick(s, now); }); if (S.day !== before) UI.toast("오전 4시 — 새 하루의 퀘스트가 시작됐어요"); }
      pushWorld(); drawHud(); secHooks.forEach(function (f) { f(); });
    }, 500);
    if (info.offlineFruits) UI.toast("자리를 비운 동안 용사가 열매 " + info.offlineFruits + "개를 먹었어요");
    var q = new URLSearchParams(location.search); if (q.get("menu")) UI.menu(true); if (q.get("open")) UI.open(q.get("open"), q.get("arg") || undefined);
  };

  UI.el = el; UI.svg = svg; UI.icon = icon; UI.qicon = qicon; UI.hms = hms; UI.mins = mins; UI.dayLabel = dayLabel; UI.gemColor = gemColor; UI.pendantColor = pendantColor;
  UI.statHex = statHex; UI.divShare = divShare; UI.fortune = fortune; UI.liveSecs = liveSecs; UI.hexMix = hexMix;
  window.DT_UI = UI;
})();
