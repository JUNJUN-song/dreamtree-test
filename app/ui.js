// Start flow screens (U5-3, rebuilt for decision 141 in the SYSTEM INTERFACE look of the v3 prototype, screens 0-3).
// Steps, saved data and validation are those of app/flow_logic.js, unchanged: intro -> origin -> survey -> missions ->
// worldgen -> ready -> staged_error -> main_quest -> accepted -> home. Texts of the story screens are v3 12.1 verbatim.
// Game layer only: the Core is reached through DT_ENGINE (src/engine/genesis_interface.js). Values typed by the player
// are set with textContent only; the screen is only ever cleared. Styles: app/css/start.css (every class "s-").
// Motion is presentation only: the lines of a sequence appear one after another (setTimeout; a click on the screen
// shows the rest at once), and with prefers-reduced-motion everything shows at once. The world generation sequence
// reports only values computed or saved on that step (origin mode, S0, start day, hero look, engine state).
// Languages (master spec 17): every player text goes through tr() (app/i18n.js); KO below is the Korean source of these
// keys (v3 12.1 sentences verbatim) and equals data/i18n/ko.json (tests/check_i18n.js). The first screen has the
// language picker; a change redraws the current start screen. The language never touches birth place or time zone.
(function () {
  "use strict";
  var F = window.DT_FLOW, E = window.DT_ENGINE, S = window.DT_STATS, MD = window.DT_MISSIONDAY;
  var BANK = window.DT_SURVEY_BANK, REG = new S.Registry(window.DT_STAT_PALETTE), AD = window.DT_SURVEY_ADAPTIVE, TENGOD_MAP = window.DT_TENGOD_MAP;
  // the designed block world behind the WORLD screens (#embed parameters: header comment of dream_block.html)
  var WORLD_URL = "../vendor/dream_block_scene/dream_block.html#embed&lock&world=pure&growth=0.75&time=real&genesis=0&slimes=0&fruit=0";
  // ten-god tendencies of the personal origin -> stat prior that steers the first adaptive questions (사주팔자 only;
  // 삼주육자 and 미입력 are chosen by the answers alone until a later Core version). Kept in memory, never shown.
  var priorCache;
  function originPrior() {
    if (priorCache !== undefined) return priorCache;
    var o = load(F.KEYS.origin);
    priorCache = o && o.mode === "eight" ? AD.statPrior(E.originTendency(o.birth).gods, TENGOD_MAP) : null;
    return priorCache;
  }
  var screen = document.getElementById("screen");

  // ---- player text
  var KO = /* i18n-ko */ {
    "start.lang": "언어",
    "start.track.label": "시작 단계",
    "start.track.origin": "근원 등록",
    "start.track.survey": "능력 분석",
    "start.track.missions": "목표 등록",
    "start.track.worldgen": "세계 생성",
    "start.worldFrame": "꿈의 나무 세계",
    "start.err.consent": "출생 정보를 이 기기 안에서 처리하는 데 동의해야 등록할 수 있습니다.",
    "start.err.date": "생년월일을 입력하십시오.",
    "start.err.time": "출생 시각을 입력하십시오. 시각을 모르면 '삼주육자'를 고르십시오.",
    "start.err.city": "출생 지역을 입력하십시오.",
    "start.err.leap": "음력이면 윤달 여부를 고르십시오.",
    "start.err.other": "등록할 수 없습니다: {code}",
    "start.modeName.eight": "사주팔자 · 8",
    "start.modeName.six": "삼주육자 · 6",
    "start.modeName.none": "미입력 · 5 (목화토금수 1:1:1:1:1)",
    "start.title": "꿈의 나무",
    "start.lead": "오늘 당신이 한 일이 이 나무를 키웁니다.",
    "start.try.ask": "오늘 한 일을 하나 눌러 보세요.",
    "start.try.a1": "이불을 갰다",
    "start.try.a2": "조금 걸었다",
    "start.try.a3": "푹 잤다",
    "start.try.done": "방금 나무가 자랐습니다. 여기서는 당신의 하루가 세계를 키웁니다.",
    "start.begin": "시작하기",
    "start.mode.eight": "사주팔자",
    "start.mode.eight.line": "생년월일과 출생 시각을 압니다.",
    "start.mode.eight.desc": "연·월·일·시 네 기둥, 여덟 글자로 개인 근원을 계산합니다.",
    "start.mode.six": "삼주육자",
    "start.mode.six.line": "출생 시각을 모릅니다.",
    "start.mode.six.desc": "연·월·일 세 기둥, 여섯 글자로 등록합니다.",
    "start.mode.none": "미입력",
    "start.mode.none.line": "출생 정보를 입력하지 않습니다.",
    "start.mode.none.desc": "목·화·토·금·수 1:1:1:1:1, 공통 기본 근원으로 시작합니다.",
    "start.cal": "달력",
    "start.cal.solar": "양력",
    "start.cal.lunar": "음력",
    "start.leap": "윤달 여부",
    "start.leap.no": "평달",
    "start.leap.yes": "윤달",
    "start.sex": "운의 방향을 정하는 성별 규칙",
    "start.sex.female": "여",
    "start.sex.male": "남",
    "start.date": "생년월일",
    "start.time": "출생 시각",
    "start.city": "출생 지역",
    "start.city.ph": "예: Seoul",
    "start.origin.submit": "근원 등록",
    "start.origin.h1": "개인 근원 등록",
    "start.origin.sub": "타고난 공명인 개인 근원을 등록합니다. 지금까지 형성된 능력은 다음 단계에서 따로 분석합니다.",
    "start.origin.modes": "입력 방식",
    "start.origin.core": "지금의 Core는 사주팔자 입력으로 근원을 계산합니다. 삼주육자와 미입력은 입력을 저장해 두고 다음 Core 판에서 계산합니다. 빠진 요소를 임의로 채우지 않습니다.",
    "start.origin.consent": "출생 정보를 이 기기 안에서 처리·저장하는 데 동의합니다.",
    "start.origin.privacy": "출생 정보는 게임 개인화 입력이며 실제 능력 측정 근거로 쓰지 않습니다. 모든 계산은 이 기기 안에서만 하고 서버로 보내지 않습니다.",
    "start.survey.begin1": "초기 능력치 분석을 시작합니다.",
    "start.survey.begin2": "정답은 없습니다. 지금의 생활에 가장 가까운 답을 고르십시오.",
    "start.survey.phase2": "기초 생활 데이터 수집 완료. 성향 분석을 시작합니다.",
    "start.survey.nextOrigin": "개인 근원과 지금까지의 답을 바탕으로 다음 문항을 고릅니다.",
    "start.survey.next": "지금까지의 답을 바탕으로 다음 문항을 고릅니다.",
    "start.survey.last": "마지막 문항입니다.",
    "start.survey.back": "이전",
    "start.survey.keys": "숫자 키로도 고를 수 있습니다.",
    "start.survey.p1": "PHASE 1 · 기초 생활 데이터",
    "start.survey.p2": "PHASE 2 · 성향 분석",
    "start.survey.note": "이 설문의 능력치는 게임 지표이며 실제 능력을 진단한 값이 아닙니다.",
    "start.free.ph": "자유 퀘스트 {n} (선택)",
    "start.free.aria": "자유 퀘스트 {n}",
    "start.hero.girl": "소녀 용사",
    "start.hero.boy": "소년 용사",
    "start.hero.label": "세계를 걸을 용사의 모습",
    "start.missions.done": "초기 능력치 분석 완료.",
    "start.missions.h1": "성장 목표 등록",
    "start.missions.sub": "세계에 입장하면 아래 기초 수련이 매일 일일 퀘스트로 주어집니다.",
    "start.missions.daily": "DAILY QUEST · 기초 수련 {n}",
    "start.missions.same": "기본 미션은 모든 플레이어에게 같습니다.",
    "start.missions.free": "FREE QUEST · 나만의 수련 (선택)",
    "start.missions.freeNote": "직접 정한 활동을 자유 퀘스트로 등록합니다. 비워 두어도 됩니다.",
    "start.missions.hero": "HERO · 세계를 걸을 용사의 모습",
    "start.missions.submit": "목표 등록",
    "start.world.h1": "세계 생성",
    "start.world.error": "세계를 생성할 수 없습니다: {code}",
    "start.world.retry": "다시 시도",
    "start.world.origin": "개인 근원",
    "start.world.top": "초기 능력치 상위",
    "start.world.day": "세계 시작일",
    "start.world.hero": "용사",
    "start.world.ready": "연결됨 (ready)",
    "start.world.next": "다음 Core 판에서 계산 (needs_next_core)",
    "start.world.done": "세계 생성 완료.",
    "start.world.continue": "계속",
    "start.ready.lead": "당신만의 세계가 준비되었습니다.",
    "start.ready.enter": "세계에 입장하기",
    "start.st.name": "어린 용사",
    "start.st.1": "…여기가 네 세계구나.",
    "start.st.2": "이 나무는 너와 같은 순간에 태어났어. 네가 숨 쉬는 만큼 얘도 숨을 쉬어.",
    "start.st.3": "아직 작지만 살아 있어. 나도 이 나무 곁에서 자라는 중이야.",
    "start.st.ev": "나무의 빛이 약해진다. 섬 끝에서 검은 얼룩이 번져 온다.",
    "start.st.4": "…봤어? 빛이 약해졌어. 저 검은 것은 가만히 두면 이 세계의 것들을 삼켜.",
    "start.st.5": "나 혼자서는 못 막아. 이 세계는 네가 살아가는 만큼만 힘을 얻거든.",
    "start.st.6": "대단한 일이 아니어도 돼. 이불을 개고, 몸을 움직이고, 잘 자는 것. 네가 한 걸음 자라면 나무가 자라고, 나무가 자라면 이 세계가 버텨.",
    "start.st.7": "같이 지켜 줄래?",
    "start.st.next": "다음",
    "start.mq.doom": "나무의 빛이 약해지고 있습니다.",
    "start.mq.weak": "지금의 힘으로는 번져 오는 어둠을 막을 수 없습니다.",
    "start.mq.title": "나무를 지키는 일",
    "start.mq.goal": "오늘의 나를 돌보면 나무가 자랍니다.",
    "start.mq.accept": "함께 지킨다",
    "start.mq.refused": "용사가 조용히 기다립니다. 나무의 빛이 조금 더 약해졌습니다.",
    "start.mq.reject": "조금 더 생각한다",
    "start.acc.title": "성장이 시작됩니다",
    "start.acc.l1": "초기 능력치 등록 완료.",
    "start.acc.l2": "개인 성장 경로 설정 완료.",
    "start.acc.l3": "일일 퀘스트 활성화.",
    "start.acc.l4": "성장을 시작하십시오.",
    "start.acc.ok": "확인",
    "start.home.unset": "미정",
    "start.home.ready": "개인 근원 엔진: 연결됨",
    "start.home.next": "개인 근원 엔진: 이 입력 방식은 다음 엔진 판에서 계산합니다."
  } /* /i18n-ko */;
  function I18() { return window.DT_I18N || null; }
  function fillKo(s, p) { return p ? s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] === undefined || p[k] === null ? m : String(p[k]); }) : s; }
  function tr(k, p) { var I = I18(); if (I && I.has(k)) return I.t(k, p); return KO[k] === undefined ? k : fillKo(KO[k], p); }
  function trd(k, ko, p) { var I = I18(); return I && I.has(k) ? I.t(k, p) : fillKo(ko, p); }   // shared key, Korean from data
  function nm(v) { var I = I18(); return I ? I.num(v) : String(v); }
  function dy(d) { var I = I18(); return I ? I.date(d) : d; }
  function statName(id) { return trd("stat." + id, REG.byId[id].name_ko); }
  function missionName(i, ko) { return trd("mission.M" + (i < 9 ? "0" : "") + (i + 1), ko); }
  // survey texts: translated when the locale files carry them, else the bank's own Korean
  function qText(q) { return trd("survey." + q.id, q.situation); }
  function cText(q, j) { return trd("survey." + q.id + "." + j, q.choices[j].text); }

  // ---- storage (local only; each key is written whole, so a crash leaves either the old or the new value)
  function load(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function saved() { var o = {}; Object.keys(F.KEYS).forEach(function (n) { o[n] = load(F.KEYS[n]); }); return o; }
  var state = F.resume(saved());

  // ---- screen helpers. Timers, the survey's number keys and the "show the rest" click belong to the screen on show.
  var timers = [], keyHandler = null, skipper = null, screenId = 0;
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function stopScreenWork() { timers.forEach(clearTimeout); timers = []; keyHandler = null; skipper = null; }
  function reduced() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  document.addEventListener("keydown", function (ev) { if (keyHandler) keyHandler(ev); });

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined) return;
      if (k === "text") e.textContent = v; else if (k === "class") e.className = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function go(event) { state = F.next(state, event || "continue"); save(F.KEYS.flow, state); render(); }

  // the language picker of the first screen (master spec 17: language only, never the birth place or time zone)
  function langPicker() {
    var I = I18();
    if (!I) return null;
    var sel = el("select", { class: "s-field", "aria-label": tr("start.lang"), style: "width:auto;margin:14px auto 0;padding:6px 10px;font-size:14px" },
      I.LANGS.map(function (l) { var o = el("option", { value: l.code, lang: l.code, text: l.name }); if (l.code === I.lang()) o.selected = true; return o; }));
    sel.addEventListener("click", function (ev) { ev.stopPropagation(); });   // never the "show the rest" click
    sel.addEventListener("change", function () { I.setLang(sel.value); });
    return sel;
  }

  var TRACK = ["origin", "survey", "missions", "worldgen"];
  function tracker(step) {
    var at = TRACK.indexOf(step);
    if (at < 0) return null;
    return el("ol", { class: "s-steps", "aria-label": tr("start.track.label") }, TRACK.map(function (t, i) {
      return el("li", { class: i < at ? "s-past" : i === at ? "s-now" : null, "aria-current": i === at ? "step" : null, text: (i + 1) + " " + tr("start.track." + t) });
    }));
  }
  // One screen: the header, the step tracker (registration steps), and either a SYSTEM window with its caption or, on
  // WORLD screens, the block world behind a panel. o = {cap, capClass, win, track, world, alarm}
  function show(o, kids) {
    stopScreenWork();
    var id = ++screenId, root;
    document.body.classList.add("s-on");
    document.body.classList.toggle("s-alarm", !!o.alarm);
    screen.innerHTML = "";
    var head = [el("header", { class: "s-top", text: "DREAM TREE / SYSTEM INTERFACE" }), tracker(o.track)];
    if (o.world) {
      var world = el("iframe", { class: "s-world", src: o.world, title: tr("start.worldFrame"), "aria-hidden": "true", tabindex: "-1" });
      world.addEventListener("load", function () { world.classList.add("s-loaded"); });
      root = el("div", { class: "s-root s-worldview" }, [world, el("div", { class: "s-veil", "aria-hidden": "true" })]
        .concat(head, [el("div", { class: "s-stage" }, [el("section", { class: "s-panel" }, kids)])]));
    } else {
      root = el("div", { class: "s-root" }, head.concat([el("section", { class: "s-win" + (o.win ? " " + o.win : "") },
        [el("p", { class: "s-cap" + (o.capClass ? " " + o.capClass : ""), text: "SYSTEM · " + o.cap }), el("hr", { class: "s-hr" })].concat(kids))]));
    }
    root.addEventListener("click", function () { if (id === screenId && skipper) skipper(); });
    screen.appendChild(root);
    if (window.scrollY) window.scrollTo(0, 0);
    return root;
  }
  // Shows the nodes one after another (each keeps its place while it waits). onStep(shown, total) follows every step.
  function reveal(nodes, gap, onStep) {
    var i = 0;
    function step() {
      var n = nodes[i++];
      n.classList.remove("s-wait"); n.classList.add("s-pop");
      if (onStep) onStep(i, nodes.length);
      if (i < nodes.length) later(step, gap); else skipper = null;
    }
    function all() {
      timers.forEach(clearTimeout); timers = [];
      while (i < nodes.length) nodes[i++].classList.remove("s-wait");
      if (onStep) onStep(nodes.length, nodes.length);
      skipper = null;
    }
    if (!nodes.length) return;
    if (reduced()) { all(); return; }
    nodes.forEach(function (n) { n.classList.add("s-wait"); });
    skipper = all;
    later(step, gap);
  }
  // progress bar from one fraction to another (the move is drawn when motion is allowed)
  function bar(from, to) {
    var fill = el("i", { class: "s-fill" }), b = el("div", { class: "s-bar", "aria-hidden": "true" }, [fill]);
    fill.style.width = Math.round(100 * (reduced() ? to : from)) + "%";
    if (!reduced() && from !== to) later(function () { fill.style.width = Math.round(100 * to) + "%"; }, 40);
    return b;
  }
  function sysBox(lines, cls) {
    return el("div", { class: "s-sys" + (cls ? " " + cls : "") }, lines.map(function (t) { return el("p", { text: t }); }));
  }
  // segmented choice (radio buttons in labels); get() returns the chosen value
  function seg(name, opts, value, onchange, label, cls) {
    var inputs = [];
    var node = el("div", { class: "s-seg" + (cls ? " " + cls : ""), role: "radiogroup", "aria-label": label || null }, opts.map(function (o) {
      var r = el("input", { type: "radio", name: name, value: o[0], class: "s-radio" });
      r.checked = o[0] === value;
      r.addEventListener("change", function () { paint(); if (onchange) onchange(); });
      inputs.push(r);
      return el("label", { class: "s-segopt" }, [r, el("span", { text: o[1] })]);
    }));
    function paint() { inputs.forEach(function (r) { r.parentNode.classList.toggle("s-sel", r.checked); }); }
    paint();
    return { node: node, get: function () { var v = value; inputs.forEach(function (r) { if (r.checked) v = r.value; }); return v; } };
  }
  // origin mode pictures: 8 = four pillars of two characters, 6 = three pillars, 5 = the five elements 1:1:1:1:1
  function glyph(kind) {
    if (kind === "none") return el("span", { class: "s-glyph s-g5", "aria-hidden": "true" }, [0, 1, 2, 3, 4].map(function (i) { return el("i", { class: "s-el s-el" + i }); }));
    var cols = kind === "eight" ? 4 : 3, cells = [];
    for (var i = 0; i < cols * 2; i++) cells.push(el("i", { class: "s-cell" }));
    return el("span", { class: "s-glyph s-g" + cols, "aria-hidden": "true" }, cells);
  }

  // Origin form messages for the player; anything else (e.g. an error raised by the Core) shows its code as it is.
  var ORIGIN_MSG = {
    "ORIGIN_CONSENT_REQUIRED": "start.err.consent",
    "ORIGIN_FIELD_REQUIRED date": "start.err.date",
    "ORIGIN_FIELD_REQUIRED time": "start.err.time",
    "ORIGIN_FIELD_REQUIRED city": "start.err.city",
    "ORIGIN_LEAP_REQUIRED": "start.err.leap"
  };
  function modeName(mode) { return KO["start.modeName." + mode] === undefined ? mode : tr("start.modeName." + mode); }

  // the world of the worldgen step, exactly as before: S0 from the survey points, the Core session for 사주팔자
  function makeWorld() {
    var sv = load(F.KEYS.survey), origin = load(F.KEYS.origin), now = Date.now();
    var first = {}; Object.keys(sv.points).forEach(function (k) { first[k] = String(sv.points[k]); });
    REG.checkInitial(first);                                       // general >= 1 (decision 128), specials 1..10 (129)
    var engine = "needs_next_core";
    if (origin.mode === "eight") {
      E.createSession({ birth: origin.birth, worldBirthUtcMs: now, firstGeneral: REG.coreInput(first), luckAnchor: "current" });
      engine = "ready";
    }
    var off = -new Date(now).getTimezoneOffset(), ms = load(F.KEYS.missions) || {};
    var world = { createdUtcMs: now, offsetMin: off, startDay: MD.dayKey(now, off), S0: first, LUK: null, originMode: origin.mode, engine: engine,
                  look: ms.look === "boy" ? "boy" : "girl" };
    save(F.KEYS.world, world);
    return { world: world, origin: origin };
  }
  function shown(v) { return nm(String(S.display(v).shown)); }

  function ownWorld() {
    var w = load(F.KEYS.world) || {}, o = load(F.KEYS.origin) || {}, el5 = null;
    try { if (o.mode === "eight" && o.birth && E && E.originElements) el5 = E.originElements(o.birth).assets.slice(); } catch (e) { el5 = null; }
    return "scene/dream_block_dt.html#embed&world=pure&growth=0.3000&level=1&time=real&genesis=0&slimes=0&fruit=0&action=auto&character=" + (w.look === "boy" ? "male" : "female") +
           (el5 ? "&el=" + el5.map(function (x) { return (+x).toFixed(4); }).join(",") : "");
  }
  // The opening story, spoken over the living world: the young hero greets the player, the tree's light weakens and a dark
  // stain spreads from the island's edge (the black slime of the world: taking and ruining, never named here), and the
  // hero asks for the one thing that helps - the player's own growth. Story only: no data is touched. Tap or the button
  // moves on; the philosophy stays inside the events, never as a lecture.
  function story(root, done, from) {
    var keys = ["start.st.1", "start.st.2", "start.st.3", "start.st.ev", "start.st.4", "start.st.5", "start.st.6", "start.st.7"], i = (from || 0) - 1, typing = null;
    var name = el("p", { class: "s-talk-name", text: tr("start.st.name") }), text = el("p", { class: "s-talk-text", "aria-live": "polite" });
    var next = el("button", { class: "s-btn s-talk-next", type: "button", text: tr("start.st.next") });
    var box = el("div", { class: "s-talk", role: "dialog", "aria-label": tr("start.st.name") }, [name, text, next]);
    var dark = el("div", { class: "s-darken", "aria-hidden": "true" });
    root.appendChild(dark); root.appendChild(box);
    if (from) root.classList.add("s-dim");
    function line() {
      if (typing) { clearInterval(typing); typing = null; text.textContent = tr(keys[i]); return; }   // first tap shows the whole line
      i++;
      if (i >= keys.length) { box.remove(); done(); return; }
      var ev = keys[i] === "start.st.ev", full = tr(keys[i]), n = 0;
      box.classList.toggle("s-talk-event", ev); name.style.visibility = ev ? "hidden" : "visible";
      if (ev) { root.classList.add("s-dim"); if (window.DT_FX && window.DT_FX.sound) { try { window.DT_FX.sound("alarm"); } catch (e) { /* silent */ } } }
      if (reduced()) { text.textContent = full; return; }
      text.textContent = "";
      typing = setInterval(function () { n++; text.textContent = full.slice(0, n); if (n >= full.length) { clearInterval(typing); typing = null; } }, 38);
    }
    next.addEventListener("click", function (ev) { ev.stopPropagation(); line(); });
    box.addEventListener("click", line);
    line();
  }

  var RENDER = {
    intro: function () {
      // The first ten seconds (2026-12-04, user: "실행하자마자 이걸 왜 해야 하는구나"): the player taps one thing done today and
      // the tree grows at once. Demo rule (메인 결정): a preview on the title scene only, no data is written, no XP is given.
      var grown = 0, done = el("p", { class: "s-try-done", "aria-live": "polite" });
      function grow(btn) {
        if (btn.disabled) return;
        btn.disabled = true; btn.classList.add("on"); grown++;
        var fr = document.querySelector("iframe.s-world"), from = 0.3 + 0.2 * (grown - 1), to = 0.3 + 0.2 * grown, n = 0;
        var t = setInterval(function () {
          n++;
          try { var D = fr.contentWindow.dreamScene; D.set({ growth: from + (to - from) * n / 20 }); if (n === 20 && D.levelUp) D.levelUp(); } catch (e) { /* the scene is still loading */ }
          if (n >= 20) clearInterval(t);
        }, 45);
        timers.push(t);
        if (window.DT_FX && window.DT_FX.sound) { try { window.DT_FX.sound("grow"); } catch (e) { /* silent */ } }
        done.textContent = tr("start.try.done");
      }
      var chips = el("div", { class: "s-try" }, ["start.try.a1", "start.try.a2", "start.try.a3"].map(function (k) {
        var b = el("button", { class: "s-btn s-try-chip", type: "button", text: tr(k) });
        b.addEventListener("click", function () { grow(b); });
        return b;
      }));
      var nodes = [el("h1", { class: "s-title", text: tr("start.title") }), el("p", { class: "s-lead", text: tr("start.lead") }),
                   el("p", { class: "s-try-ask", text: tr("start.try.ask") }), chips, done,
                   el("button", { class: "s-btn s-go", type: "button", text: tr("start.begin"), onclick: function () { go(); } })];
      var pick = langPicker();
      if (pick) nodes.push(pick);
      show({ world: "scene/dream_block_dt.html#embed&lock&world=pure&growth=0.3&level=1&time=real&genesis=0&slimes=0&fruit=0" }, nodes);
      reveal(nodes, 400);
    },
    origin: function () {
      var MODES = ["eight", "six", "none"], NUM = { eight: "8", six: "6", none: "5" };
      var radios = {};
      var tiles = MODES.map(function (m) {
        var r = el("input", { type: "radio", name: "s-mode", value: m, class: "s-radio" });
        r.checked = m === "eight";
        r.addEventListener("change", sync);
        radios[m] = r;
        return el("label", { class: "s-opt" }, [r, glyph(m), el("span", { class: "s-optbody" }, [
          el("span", { class: "s-optname" }, [el("b", { text: tr("start.mode." + m) }), el("span", { class: "s-optnum", text: " · " + NUM[m] })]),
          el("span", { class: "s-optline", text: tr("start.mode." + m + ".line") }), el("span", { class: "s-optdesc", text: tr("start.mode." + m + ".desc") })])]);
      });
      function modeOf() { var v = "eight"; MODES.forEach(function (m) { if (radios[m].checked) v = m; }); return v; }
      var cal = seg("s-cal", [["solar", tr("start.cal.solar")], ["korean_lunar", tr("start.cal.lunar")]], "solar", sync, tr("start.cal"));
      var leap = seg("s-leap", [["false", tr("start.leap.no")], ["true", tr("start.leap.yes")]], "false", null, tr("start.leap"));
      var sex = seg("s-sex", [["female", tr("start.sex.female")], ["male", tr("start.sex.male")]], "female", null, tr("start.sex"));
      var date = el("input", { id: "s-date", type: "date", class: "s-field" }), time = el("input", { id: "s-time", type: "time", class: "s-field" });
      var city = el("input", { id: "s-city", type: "text", class: "s-field", placeholder: tr("start.city.ph"), autocomplete: "off" });
      var consent = el("input", { type: "checkbox", class: "s-check-in" });
      var err = el("p", { class: "s-error", role: "alert" });
      var leapRow = el("div", {}, [el("p", { class: "s-label", text: tr("start.leap") }), leap.node]);
      var timeRow = el("div", {}, [el("label", { class: "s-label", for: "s-time", text: tr("start.time") }), time]);
      var fields = el("div", { class: "s-fields" }, [
        el("p", { class: "s-label", text: tr("start.cal") }), cal.node, leapRow,
        el("div", { class: "s-grid2" }, [el("div", {}, [el("label", { class: "s-label", for: "s-date", text: tr("start.date") }), date]), timeRow]),
        el("label", { class: "s-label", for: "s-city", text: tr("start.city") }), city,
        el("p", { class: "s-label", text: tr("start.sex") }), sex.node]);
      function sync() {
        var m = modeOf();
        tiles.forEach(function (t, i) { t.classList.toggle("s-sel", MODES[i] === m); });
        fields.hidden = m === "none";
        timeRow.hidden = m !== "eight";
        leapRow.hidden = cal.get() !== "korean_lunar";
      }
      var submit = el("button", { class: "s-btn s-go", type: "button", text: tr("start.origin.submit"), onclick: function () {
        try {
          var mode = modeOf();
          var form = { mode: mode, consent: consent.checked, calendar: cal.get(), leap: leap.get() === "true", date: date.value, city: city.value.trim(), sex_rule: sex.get() };
          if (mode === "eight") form.time = time.value;
          if (form.calendar !== "korean_lunar") delete form.leap;
          var origin = F.makeOrigin(form);
          if (origin.mode === "eight") {   // the 0.7.0 Core must accept the chart now (errors are shown, nothing is guessed)
            E.createSession({ birth: origin.birth, worldBirthUtcMs: Date.now(), firstGeneral: [1, 1, 1, 1, 1, 1, 1, 1], luckAnchor: "current" });
            origin.engine = "ready";
          } else origin.engine = "needs_next_core";
          save(F.KEYS.origin, origin);
          priorCache = undefined;
          go();
        } catch (e) { var c = e.code || e.message; err.textContent = ORIGIN_MSG[c] ? tr(ORIGIN_MSG[c]) : tr("start.err.other", { code: c }); }
      } });
      show({ cap: "INITIALIZATION", track: "origin" }, [
        el("h1", { class: "s-h1", text: tr("start.origin.h1") }),
        el("p", { class: "s-sub", text: tr("start.origin.sub") }),
        el("p", { class: "s-label", text: tr("start.origin.modes") }),
        el("div", { class: "s-opts", role: "radiogroup", "aria-label": tr("start.origin.modes") }, tiles),
        el("p", { class: "s-mute", text: tr("start.origin.core") }),
        fields,
        el("label", { class: "s-consent" }, [consent, el("span", { text: tr("start.origin.consent") })]),
        el("p", { class: "s-mute", text: tr("start.origin.privacy") }),
        err, submit]);
      sync();
    },
    survey: function () {
      // decision 134: 40 questions chosen one by one (src/survey/adaptive.js); the order is saved, so a restart shows
      // the same questions. A survey saved by the earlier 122-question screen keeps its answers as preselected choices.
      var sv = load(F.KEYS.survey) || { mode: "adaptive40", order: [], answers: {}, index: 0 };
      if (sv.points) { go(); return; }
      if (sv.mode !== "adaptive40") sv = { mode: "adaptive40", order: [], answers: sv.answers || {}, index: 0 };
      var prior = originPrior();
      sv.originUsed = !!prior;
      if (sv.index >= sv.order.length) AD.extend(BANK, sv.order, sv.answers, prior);
      if (!sv.startedAt) sv.startedAt = Date.now();                   // decision 137: completion and time are measured in user tests
      var shownAt = Date.now();
      var byId = {}; BANK.questions.forEach(function (x) { byId[x.id] = x; });
      var q = byId[sv.order[sv.index]], done = sv.index, anchors = AD.ANCHORS.length, busy = false;
      var buttons = q.choices.map(function (c, j) {
        return el("button", { class: "s-choice" + (sv.answers[q.id] === j ? " s-was" : ""), type: "button", onclick: function () { choose(j); } },
                  [el("span", { class: "s-key", "aria-hidden": "true", text: String(j + 1) }), el("span", { class: "s-ctext", text: cText(q, j) })]);
      });
      function choose(j) {
        if (busy) return;
        busy = true;
        sv.times = sv.times || {}; sv.times[q.id] = (sv.times[q.id] || 0) + (Date.now() - shownAt);
        sv.answers[q.id] = j; sv.index += 1;
        var last = sv.index >= AD.TOTAL;
        if (last) { sv.points = AD.compute(BANK, sv.order, sv.answers).points; sv.completedAt = Date.now(); }
        save(F.KEYS.survey, sv);
        buttons.forEach(function (b, k) { b.disabled = true; if (k === j) b.classList.add("s-picked"); });
        later(function () { if (last) go(); else render(); }, reduced() ? 0 : 180);
      }
      var sys = null;
      if (done === 0) sys = sysBox([tr("start.survey.begin1"), tr("start.survey.begin2")]);
      else if (done === anchors) sys = sysBox([tr("start.survey.phase2"),
        sv.originUsed ? tr("start.survey.nextOrigin") : tr("start.survey.next")], "s-good");
      else if (done === AD.TOTAL - 1) sys = sysBox([tr("start.survey.last")]);
      var back = sv.index > 0 ? el("button", { class: "s-btn s-small", type: "button", text: tr("start.survey.back"), onclick: function () {
        if (busy) return;
        sv.index -= 1; save(F.KEYS.survey, sv); render();
      } }) : el("span");
      var keysHint = window.matchMedia && window.matchMedia("(hover: hover)").matches ? el("span", { class: "s-hint", text: tr("start.survey.keys") }) : null;
      show({ cap: "ANALYZING", track: "survey", win: "s-scan" }, [
        el("div", { class: "s-row" }, [el("span", { class: "s-phase", text: done < anchors ? tr("start.survey.p1") : tr("start.survey.p2") }),
                                       el("span", { class: "s-count", text: (done + 1) + " / " + AD.TOTAL })]),
        bar(Math.max(0, done - 1) / AD.TOTAL, done / AD.TOTAL), sys,
        el("div", { class: "s-q s-pop" }, [el("h2", { class: "s-h2", text: qText(q) }), el("div", { class: "s-choices" }, buttons)]),
        el("div", { class: "s-foot" }, [back, keysHint]),
        el("p", { class: "s-mute", text: tr("start.survey.note") })]);
      keyHandler = function (ev) {
        if (busy || ev.altKey || ev.ctrlKey || ev.metaKey || !ev.key || ev.key.length !== 1) return;
        var n = "123456789".indexOf(ev.key);
        if (n >= 0 && n < buttons.length) { ev.preventDefault(); choose(n); }
      };
    },
    missions: function () {
      var free = [0, 1, 2].map(function (i) { return el("input", { type: "text", class: "s-field", placeholder: tr("start.free.ph", { n: i + 1 }), "aria-label": tr("start.free.aria", { n: i + 1 }) }); });
      var look = seg("s-look", [["girl", tr("start.hero.girl")], ["boy", tr("start.hero.boy")]], "girl", null, tr("start.hero.label"), "s-heroes");
      var quests = el("ol", { class: "s-quests" }, F.BASIC_MISSIONS.map(function (m, i) {
        var li = el("li", { class: "s-quest" }, [el("span", { class: "s-qno", text: (i < 9 ? "0" : "") + (i + 1) }), el("span", { class: "s-qname", text: missionName(i, m) }),
                                                 el("span", { class: "s-qtag", text: "DAILY" })]);
        li.style.setProperty("--s-i", String(i));
        return li;
      }));
      show({ cap: "INITIALIZATION", track: "missions" }, [
        sysBox([tr("start.missions.done")], "s-good"),
        el("h1", { class: "s-h1", text: tr("start.missions.h1") }),
        el("p", { class: "s-sub", text: tr("start.missions.sub") }),
        el("p", { class: "s-label", text: tr("start.missions.daily", { n: F.BASIC_MISSIONS.length }) }),
        quests,
        el("p", { class: "s-mute", text: tr("start.missions.same") }),
        el("p", { class: "s-label", text: tr("start.missions.free") }),
        el("p", { class: "s-mute s-tight", text: tr("start.missions.freeNote") }),
        el("div", { class: "s-frees" }, free),
        el("p", { class: "s-label", text: tr("start.missions.hero") }),
        look.node,
        el("button", { class: "s-btn s-go", type: "button", text: tr("start.missions.submit"), onclick: function () {
          save(F.KEYS.missions, { basic: F.BASIC_MISSIONS.slice(), free: free.map(function (i) { return i.value.trim(); }).filter(Boolean), look: look.get() });
          go();
        } })]);
    },
    worldgen: function () {
      var made;
      try { made = makeWorld(); } catch (e) {
        show({ cap: "WORLD GENERATION", track: "worldgen", capClass: "s-alert" }, [el("h1", { class: "s-h1", text: tr("start.world.h1") }),
          el("p", { class: "s-error", role: "alert", text: tr("start.world.error", { code: e.code || e.message }) }),
          el("button", { class: "s-btn", type: "button", text: tr("start.world.retry"), onclick: function () { render(); } })]);
        return;
      }
      state = F.next(state, "continue"); save(F.KEYS.flow, state);   // the world is saved: a restart resumes at "ready"
      var w = made.world, o = made.origin;
      worldLog(w, o, false);
    },
    ready: function () {
      var w = load(F.KEYS.world) || {}, o = load(F.KEYS.origin) || {}, root;
      // the player's own world: their start island by the origin's elements (the game's scene copy), free to look around
      var el5 = null;
      try { if (o.mode === "eight" && o.birth && E && E.originElements) el5 = E.originElements(o.birth).assets.slice(); } catch (e) { el5 = null; }
      var OWN = "scene/dream_block_dt.html#embed&world=pure&growth=0.3000&level=1&time=real&genesis=0&slimes=0&fruit=0&action=auto&character=" + (w.look === "boy" ? "male" : "female") +
                (el5 ? "&el=" + el5.map(function (x) { return (+x).toFixed(4); }).join(",") : "");
      var enter = el("button", { class: "s-btn s-go", type: "button", text: tr("start.ready.enter"), onclick: function () {
        enter.disabled = true;
        // entering: the window goes away and the world is the player's for about 30 seconds (user: "세계를 구경할 시간도
        // 없이 30초는 구경하다가"), then the young hero speaks and the tree's light weakens (story, 메인 결정 2026-12-04:
        // the sudden SYSTEM ERROR is gone - user: "너무 갑작스럽게 시스템 오류로 나옴, 내 세계관에 맞게")
        root.classList.add("s-explore");
        var frame = root.querySelector("iframe");
        if (frame) { frame.removeAttribute("aria-hidden"); frame.removeAttribute("tabindex"); frame.style.pointerEvents = "auto"; }
        later(function () { story(root, function () { state = F.next(state, "continue"); save(F.KEYS.flow, state); go(); }); }, 30000);
      } });
      var nodes = [el("p", { class: "s-cap", text: "DREAM TREE" }), el("p", { class: "s-lead", text: tr("start.ready.lead") }), enter];
      root = show({ world: OWN }, nodes);
      // the scene's own build button and test level buttons stay hidden here too (as in the world tab)
      var fw = root.querySelector("iframe");
      if (fw) fw.addEventListener("load", function () { [0, 1500, 4000].forEach(function (ms) { later(function () { try { fw.contentWindow.postMessage({ dream: { buildUI: false } }, "*"); } catch (e) { /* frame gone */ } }, ms); }); });
      reveal(nodes, 600);
    },
    staged_error: function () {
      // resumed here after a restart: the same story over the player's world (state name kept for saved games)
      var root = show({ world: ownWorld() }, []);
      root.classList.add("s-explore");
      story(root, function () { go(); }, 3);
    },
    main_quest: function () {
      var msg = [el("p", { class: "s-cap", text: tr("start.st.name") }), el("p", { class: "s-msg", text: tr("start.mq.doom") }),
                 el("p", { class: "s-msg", text: tr("start.mq.weak") }), el("hr", { class: "s-hr" })];
      var quest = el("div", { class: "s-questcard" }, [el("p", { class: "s-qid", text: "MAIN QUEST · 001" }), el("h1", { class: "s-h1", text: tr("start.mq.title") }),
                                                       el("p", { class: "s-sub", text: tr("start.mq.goal") })]);
      var tail = [el("button", { class: "s-btn s-go", type: "button", text: tr("start.mq.accept"), onclick: function () { go("accept"); } })];
      if (state.rejectShown) tail.unshift(el("p", { class: "s-refuse", role: "alert", text: tr("start.mq.refused") }));
      else tail.push(el("button", { class: "s-btn", type: "button", text: tr("start.mq.reject"), onclick: function () { go("reject"); } }));
      var nodes = msg.concat([quest], tail);
      show({ cap: "MAIN QUEST" }, nodes);
      if (!state.rejectShown) reveal(nodes, 600);                    // after the reject the same screen stays, without replay
    },
    accepted: function () {
      var w = load(F.KEYS.world) || {};
      var stats = w.S0 ? el("div", { class: "s-stats" }, REG.general.map(function (id) {
        var s = REG.byId[id], cell = el("div", { class: "s-stat" }, [el("span", { class: "s-statname", text: statName(id) }), el("b", { class: "s-statval", text: shown(w.S0[id]) })]);
        cell.style.setProperty("--s-c", s.hex);
        return cell;
      })) : null;
      var lines = [tr("start.acc.l1"), tr("start.acc.l2"), tr("start.acc.l3"), tr("start.acc.l4")].map(function (t, i) {
        return el("p", { class: "s-done-line" + (i === 3 ? " s-final" : ""), text: t });
      });
      var ok = el("button", { class: "s-btn s-go", type: "button", text: tr("start.acc.ok"), onclick: function () { go(); } });
      show({ cap: "MAIN QUEST" }, [el("p", { class: "s-big s-blue", text: "QUEST ACCEPTED" }), el("h2", { class: "s-h2 s-center", text: tr("start.acc.title") }),
        el("hr", { class: "s-hr" }), el("p", { class: "s-cap", text: "PLAYER STATUS · LEVEL 1" }), stats].concat(lines, [ok]));
      reveal(lines.concat([ok]), 550);
    },
    home: function () {
      stopScreenWork();
      document.body.classList.remove("s-on", "s-alarm");
      if (window.DT_GAME) { screen.innerHTML = ""; window.DT_GAME.mount(screen); return; }
      var w = load(F.KEYS.world) || {};
      var rows = REG.general.concat(REG.special).map(function (id) {
        var v = id === "LUK" ? tr("start.home.unset") : shown(w.S0 ? w.S0[id] : "1");
        return el("div", { class: "s-logline" }, [el("span", { class: "s-logk", text: statName(id) + " " + id }), el("span", { class: "s-logv", text: v })]);
      });
      show({ cap: "STATUS · LEVEL 1" }, rows.concat([el("p", { class: "s-mute", text: w.engine === "ready" ? tr("start.home.ready") : tr("start.home.next") })]));
    }
  };
  // The world generation log (values computed on the worldgen step). Shown once with its motion; a language change on
  // this screen draws it again from the saved world, without the motion and without making the world again.
  function worldLog(w, o, still) {
    var top = REG.general.slice().sort(function (a, b) {
      return S.display(w.S0[b]).exact.cmp(S.display(w.S0[a]).exact) || REG.general.indexOf(a) - REG.general.indexOf(b);
    }).slice(0, 3).map(function (id) { return statName(id) + " " + shown(w.S0[id]); }).join(" · ");
    var core = "Genesis Core" + (E.info && E.info.coreVersion ? " " + E.info.coreVersion : "");
    var rows = [[tr("start.world.origin"), modeName(o.mode)], [tr("start.world.top"), top], [tr("start.world.day"), dy(w.startDay)],
                [tr("start.world.hero"), w.look === "boy" ? tr("start.hero.boy") : tr("start.hero.girl")],
                [core, w.engine === "ready" ? tr("start.world.ready") : tr("start.world.next")]].map(function (r) {
      return el("li", { class: "s-logline" }, [el("span", { class: "s-logk", text: r[0] }), el("span", { class: "s-logv", text: r[1] })]);
    });
    rows.push(el("li", { class: "s-logline s-done" }, [el("span", { class: "s-logv", text: tr("start.world.done") })]));
    var b = bar(still ? 1 : 0, still ? 1 : 0), pct = el("span", { class: "s-count", text: still ? "100%" : "0%" });
    var status = el("span", { class: "s-phase", text: still ? "COMPLETE" : "GENERATING" });
    var next = el("button", { class: "s-btn s-go", type: "button", text: tr("start.world.continue"), onclick: function () { render(); } });
    show({ cap: "WORLD GENERATION", track: "worldgen" }, [el("h1", { class: "s-h1", text: tr("start.world.h1") }),
      el("div", { class: "s-row" }, [status, pct]), b, el("ol", { class: "s-log" }, rows), next]);
    if (still) return;
    worldShown = true;
    reveal(rows.concat([next]), 650, function (k) {
      var p = Math.round(100 * Math.min(1, k / rows.length));
      b.firstChild.style.width = p + "%"; pct.textContent = p + "%";
      if (k >= rows.length) status.textContent = "COMPLETE";
    });
  }
  var worldShown = false;
  function render() { worldShown = false; RENDER[state.step](); }
  // a language change redraws the current start screen (the game shell redraws itself once the flow is home)
  if (I18()) I18().onChange(function () {
    if (state.step === "home") return;
    if (state.step === "ready" && worldShown) {                      // still on the world generation log
      var w = load(F.KEYS.world), o = load(F.KEYS.origin);
      if (w && o) { worldLog(w, o, true); worldShown = true; return; }
    }
    render();
  });
  render();
})();
