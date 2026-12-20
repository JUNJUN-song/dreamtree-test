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
    "start.err.pickcity": "도시를 목록에서 골라 주십시오.",
    "start.name.title": "용사",
    "start.name.ph": "이름",
    "start.err.name": "용사의 이름을 입력하십시오.",
    "start.err.boundary": "이 출생 시각은 절기 경계이거나 기록이 겹쳐서 사주를 확정할 수 없습니다. 시각을 다시 확인하거나, 시각을 모르면 '삼주육자'를 고르십시오.",
    "start.country": "출생 국가",
    "start.city.choose": "도시를 고르세요",
    "start.err.leap": "음력이면 윤달 여부를 고르십시오.",
    "start.err.other": "등록할 수 없습니다: {code}",
    "start.modeName.eight": "사주팔자 · 8",
    "start.modeName.six": "삼주육자 · 6",
    "start.modeName.none": "미입력 · 5 (목화토금수 1:1:1:1:1)",
    "start.title": "Dream Tree",
    "start.lead": "나의 작은 행동이 세계를 만듭니다.",
    "start.pet.title": "함께할 반려동물",
    "start.pet.dog": "강아지",
    "start.pet.cat": "고양이",
    "start.pet.yes": "함께",
    "start.pet.no": "없음",
    "start.pet.breed": "종류",
    "start.pet.color": "색",
    "start.pet.breed.poodle": "푸들",
    "start.pet.breed.shiba": "시바",
    "start.pet.breed.corgi": "코기",
    "start.pet.breed.beagle": "비글",
    "start.pet.breed.maltese": "말티즈",
    "start.pet.coat.natural": "원래 색",
    "start.pet.coat.brown": "갈색",
    "start.pet.coat.gold": "금색",
    "start.pet.coat.cream": "크림색",
    "start.pet.coat.white": "흰색",
    "start.pet.coat.grey": "회색",
    "start.pet.coat.black": "검정",
    "start.pet.coat.orange": "주황",
    "start.pet.note": "세계에 함께 사는 동물입니다. 보이는 모습만 정하며 기록과 능력치에는 영향이 없습니다.",
    "start.try.ask": "일어서기나 미션을 누르면 나무가 자랍니다.",
    "start.try.a1": "발 딛고 서기",
    "start.try.a2": "허리 펴기",
    "start.try.a3": "구름 보기",
    "start.try.done": "나무가 자랐습니다.",
    "start.tap": "눌러서 시작해요",
    "start.try.d1": "새싹이 돋았습니다.",
    "start.try.d2": "줄기가 자랐습니다.",
    "start.try.d3": "가지가 뻗고 잎이 펼쳐졌습니다.",
    "start.begin": "게임 시작",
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
    "start.home": "처음으로",
    "start.qc.seoul": "서울",
    "start.qc.busan": "부산",
    "start.qc.daegu": "대구",
    "start.qc.incheon": "인천",
    "start.qc.gwangju": "광주",
    "start.qc.daejeon": "대전",
    "start.qc.ulsan": "울산",
    "start.qc.jeju": "제주",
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
    "start.av.begin1": "성향 분석 완료. 안티비전 분석을 시작합니다.",
    "start.av.begin2": "지금의 반복이 그대로 이어지면 원하지 않는 삶이 됩니다. 최근 2주를 있는 그대로 답하십시오.",
    "start.av.phase": "PHASE 3 · 안티비전",
    "start.ex.cap": "SELF SEARCH",
    "start.ex.title": "자기 탐색",
    "start.ex.sys1": "능력 분석 완료. 마지막으로 방향을 기록합니다.",
    "start.ex.sys2": "이 답은 이 기기에만 저장됩니다.",
    "start.ex.q1": "지금 삶에서 참고 넘기고 있는 불만",
    "start.ex.q2": "아무에게도 말하지 않은, 진짜 원하는 것",
    "start.ex.q3": "안티비전 — 지금처럼 5년이 지난 평범한 하루. 절대 되고 싶지 않은 모습 (필수)",
    "start.ex.q4": "비전 — 내가 살고 싶은 삶 (필수)",
    "start.ex.ph": "한두 문장이면 됩니다",
    "start.ex.need": "안티비전과 비전은 꼭 적어야 합니다.",
    "start.ex.submit": "기록하고 계속",
    "start.survey.back": "이전",
    "start.survey.keys": "숫자 키로도 고를 수 있습니다.",
    "start.survey.p1": "PHASE 1 · 기초 생활 데이터",
    "start.survey.p2": "PHASE 2 · 성향 분석",
    "start.survey.note": "이 설문의 능력치는 게임 지표이며 실제 능력을 진단한 값이 아닙니다.",
    "start.free.ph": "자유 퀘스트 {n} (선택)",
    "start.free.aria": "자유 퀘스트 {n}",
    "start.free.sit": "앉아서 가볍게 · 눌러서 넣기",
    "start.missions.tier": "처음에는 초급 {a}개로 시작합니다. 레벨이 오르면 중급(Lv {l2}, {b}개) · 고급(Lv {l3}, {c}개)으로 넓어집니다.",
    "start.missions.t.beginner": "초급",
    "start.missions.t.middle": "중급",
    "start.missions.t.advanced": "고급",
    "start.free.s1": "일어서기 1회",
    "start.free.s2": "미소 1회",
    "start.free.s3": "기지개 1회",
    "start.missions.done": "초기 능력치 분석 완료.",
    "start.missions.h1": "성장 목표 등록",
    "start.missions.sub": "세계에 입장하면 아래 기초 수련이 매일 일일 퀘스트로 주어집니다.",
    "start.missions.daily": "DAILY QUEST · 기초 수련 {n}",
    "start.missions.same": "기본 미션은 모든 플레이어에게 같습니다.",
    "start.missions.free": "FREE QUEST · 나만의 수련 (선택)",
    "start.missions.freeNote": "직접 정한 활동을 자유 퀘스트로 등록합니다. 비워 두어도 됩니다.",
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
    "start.se.l1": "알 수 없는 오류 발생",
    "start.se.l2": "개인 근원 등록 완료.",
    "start.se.l4": "비정상적인 세계 변화 감지.",
    "start.se.l5": "기존 성장 시스템 재구성 중...",
    "start.se.confirm": "시스템 메시지 확인",
    "start.mq.doom": "세계의 역행이 예고되었습니다.",
    "start.mq.weak": "현재 당신의 능력으로는 다가올 혼돈을 막을 수 없습니다.",
    "start.mq.title": "세계의 구원",
    "start.mq.goal": "당신 자신을 성장시켜 세상을 구하십시오.",
    "start.mq.accept": "퀘스트 수락",
    "start.mq.refused": "거부할 수 없습니다.",
    "start.mq.reject": "거부",
    "start.acc.title": "성장 시스템 활성화",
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
  /* v4 (사용자 2026-12-20, 질문·화면 문구 통합본 v4): 친구의 목소리로 다듬은 문장(app/v3_text_ko.js · v3_text_start.js)이 있으면 그것을 먼저 쓴다.
     문장만 바뀐다. 문항 번호 · 선택지 순서 · 배점은 그대로다. 다른 언어에 그 문장이 없으면 그 언어의 기존 번역을 쓴다. */
  function v4text(k) { var I = I18(), T = window.DT_V3_TEXT, o = T && T[I && I.lang ? I.lang() : "ko"]; return o && o[k] !== undefined ? o[k] : undefined; }
  function tr(k, p) { var v = v4text(k); if (v !== undefined) return fillKo(v, p); var I = I18(); if (I && I.has(k)) return I.t(k, p); v = window.DT_V3_TEXT && window.DT_V3_TEXT.ko ? window.DT_V3_TEXT.ko[k] : undefined; if (v !== undefined) return fillKo(v, p); return KO[k] === undefined ? k : fillKo(KO[k], p); }
  function trd(k, ko, p) { var v = v4text(k); if (v !== undefined) return fillKo(v, p); var I = I18(); return I && I.has(k) ? I.t(k, p) : fillKo(ko, p); }   // shared key, Korean from data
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
  // opening preview link (index.html?opening): the first screen every time, nothing is written to storage
  var OPENING_DEMO = /[?&]opening(&|=|$)/.test(location.search);
  var state = OPENING_DEMO ? F.initial() : F.resume(saved());
  /* 최초 습관 기록 (app/v3_habit.js, 사용자 결정 2026-12-20 (가) 방식). 습관 수준 = 전체 원점수 / 80 × 100 · 영역별 원점수 · 최초 응답을 따로 한 번만 남긴다.
     내부 기록일 뿐 화면 · EXP · 보상 · 성장 · 난이도 · 시작 능력치 · 엔진에는 쓰지 않는다. 응답이 없는 기존 사용자는 미측정으로 둔다(만들지 않는다).
     시작할 때마다 한 번 확인: 스무 문항을 이미 마친 기록만 있고 습관 기록이 없으면 그 답으로 만든다(쓰기 실패 · 이번 업데이트 전에 마친 사람). */
  function habit0(sv) { var H = window.DT_V3_HABIT; if (!H || OPENING_DEMO) return; try { if (sv) H.record(localStorage, sv.answers, sv.completedAt, "start"); else H.ensure(localStorage, load(F.KEYS.survey)); } catch (e) { /* 저장을 못 쓰는 기기: 다음 시작 때 설문의 답으로 다시 */ } }
  habit0();

  // ---- screen helpers. Timers, the survey's number keys and the "show the rest" click belong to the screen on show.
  var timers = [], keyHandler = null, skipper = null, screenId = 0;
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function stopScreenWork() { timers.forEach(clearTimeout); timers = []; keyHandler = null; skipper = null; }
  function reduced() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  document.addEventListener("keydown", function (ev) { if (keyHandler) keyHandler(ev); });

  // the new look of the start flow (samples/voxel_e, user 2026-12-11 "내가 샘플 만들었잖아"); ?oldstart=1 keeps the earlier dark look
  var OLD_START = /[?&]oldstart=1/.test(location.search);
  if (OLD_START) document.body.classList.add("s-old");
  /* icons of the sample's opening card (samples/voxel_e/opening.js) */
  var S_IC = {
    feet: '<svg viewBox="0 0 32 32"><ellipse cx="11" cy="17" rx="4.6" ry="7" fill="#c98a5e"/><circle cx="9" cy="7.5" r="1.8" fill="#c98a5e"/><circle cx="12.6" cy="7" r="1.6" fill="#c98a5e"/><ellipse cx="21" cy="21" rx="4.6" ry="7" fill="#e0a476"/><circle cx="19" cy="11.5" r="1.8" fill="#e0a476"/><circle cx="22.6" cy="11" r="1.6" fill="#e0a476"/></svg>',
    back: '<svg viewBox="0 0 32 32"><circle cx="16" cy="6" r="3.6" fill="#7b6ad8"/><path d="M16 10.5v11M16 13l-7-4.5M16 13l7-4.5M16 21.5l-5 7M16 21.5l5 7" stroke="#7b6ad8" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg>',
    cloud: '<svg viewBox="0 0 32 32"><path d="M8 24h16a5.5 5.5 0 0 0 0-11 7.5 7.5 0 0 0-14.3-1.4A6.2 6.2 0 0 0 8 24Z" fill="#fff" stroke="#8ab8ee" stroke-width="2"/><circle cx="25" cy="7" r="3" fill="#ffd34d"/></svg>',
    leaf: '<svg viewBox="0 0 24 24"><path d="M12 21V11" stroke="#5c9a3c" stroke-width="2.4" stroke-linecap="round"/><path d="M12 12C6 12 4 8 4 4c5 0 8 2 8 8Zm0 0c0-6 3-8 8-8 0 4-2 8-8 8Z" fill="#7fc64a"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>',
    check: '<svg viewBox="0 0 20 20"><path d="M5 10.5l3.2 3.2L15 7" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  function svgNode(markup) { return new DOMParser().parseFromString(markup.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '), "image/svg+xml").documentElement; }   // our own fixed icon markup only (no innerHTML in this file)
  function svgSpan(cls, markup, tag) { var sp = document.createElement(tag || "span"); if (cls) sp.className = cls; sp.setAttribute("aria-hidden", "true"); sp.appendChild(document.importNode(svgNode(markup), true)); return sp; }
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
  /* v3 시험판 (사용자 2026-12-13): (1) 시작 흐름에 미션 선택 단계가 없다 — 기본 퀘스트는 자동 수락이고 기록은 퀘스트 화면의 측정/직접 입력이다(기준서 STEP 03-04).
     (2) 시스템 이상(SYSTEM ERROR → MAIN QUEST)은 시작 직후가 아니라 기본 수행을 일주일 한 뒤에 온다: 입장하면 바로 세계(home)이고,
         바깥 창(demo_v3/world_bridge.js)이 조건이 찼을 때 DT_V3_FLOW.error() 를 부른다. 봤는지는 흐름의 accepted 로 안다. */
  function v3fix() {
    if (state.step === "missions") { if (!load(F.KEYS.missions)) save(F.KEYS.missions, { basic: F.BASIC_MISSIONS.slice(), free: [] }); state = F.next(state, "continue"); }
    if (state.step === "staged_error" && !state.v3err) state = Object.assign({}, state, { step: "home" });
  }
  function go(event) { if (OPENING_DEMO) { location.reload(); return; } state = F.next(state, event || "continue"); v3fix(); save(F.KEYS.flow, state); render(); }
  window.DT_V3_FLOW = {
    step: function () { return state.step; },
    accepted: function () { return !!state.accepted; },
    error: function () {
      if (state.step !== "home" || state.accepted) return false;
      state = Object.assign({}, state, { step: "staged_error", v3err: true }); save(F.KEYS.flow, state);
      document.body.classList.add("s-on"); render(); return true;
    }
  };

  // the language picker of the first screen (master spec 17: language only, never the birth place or time zone)
  /* the scene's build and level buttons are for the admin only: the admin tab can turn them back on ("dreamtree.v1.showbuild") */
  function NOBUILD() { try { return localStorage.getItem("dreamtree.v1.showbuild") ? "" : "&nobuild"; } catch (e) { return "&nobuild"; } }
  function langPicker() {
    var I = I18();
    if (!I) return null;
    var sel = el("select", { class: "s-field", "aria-label": tr("start.lang"), style: "width:auto;margin:14px auto 0;padding:6px 10px;font-size:14px" },
      I.LANGS.map(function (l) { var o = el("option", { value: l.code, lang: l.code, text: l.name }); if (l.code === I.lang()) o.selected = true; return o; }));
    sel.addEventListener("click", function (ev) { ev.stopPropagation(); });   // never the "show the rest" click
    sel.addEventListener("change", function () { I.setLang(sel.value); });
    if (OLD_START) return sel;
    sel.removeAttribute("style"); sel.className = "s-lang-sel";
    var lab = el("label", { class: "s-lang" }, [svgSpan("g", S_IC.globe), sel]);   // the sample's language pill (samples/voxel_e .op-lang)
    lab.addEventListener("click", function (ev) { ev.stopPropagation(); });
    return lab;
  }

  var TRACK = ["origin", "survey", "worldgen"];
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
    var head = [OLD_START ? el("header", { class: "s-top", text: "DREAM TREE / SYSTEM INTERFACE" }) : el("header", { class: "s-top" }, [svgSpan("s-brand-i", S_IC.leaf), el("span", { text: tr("sh2.brand") })]), tracker(o.track)];
    /* a way back to the title from every later start screen (user 2026-12-04: nothing could be done on the saju input page): clears only the flow step */
    if (state.step !== "intro" && state.step !== "home") head.push(el("button", { class: "s-btn s-small s-home", type: "button", text: "⌂", title: tr("start.home"), "aria-label": tr("start.home"), style: "position:absolute;right:8px;top:8px;z-index:50;min-width:36px;min-height:36px;padding:0 8px;font-size:18px;opacity:.85",
      onclick: function (e) { e.stopPropagation(); try { localStorage.removeItem(F.KEYS.flow); } catch (er) { /* private mode */ } location.reload(); } }));
    if (o.world) {
      var world = el("iframe", { class: "s-world", src: o.world, title: tr("start.worldFrame"), "aria-hidden": "true", tabindex: "-1" });
      world.addEventListener("load", function () { world.classList.add("s-loaded"); });
      root = el("div", { class: "s-root s-worldview" }, [world, el("div", { class: "s-veil", "aria-hidden": "true" })]
        .concat(head, [el("div", { class: "s-stage" }, [el("section", { class: "s-panel" }, kids)])]));
    } else {
      root = el("div", { class: "s-root" }, head.concat([el("section", { class: "s-win" + (o.win ? " " + o.win : "") },
        [el("p", { class: "s-cap" + (o.capClass ? " " + o.capClass : ""), text: (OLD_START ? "SYSTEM · " : "") + o.cap }), el("hr", { class: "s-hr" })].concat(kids))]));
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
  /* 오프닝 연출 (사용자 2026-12-20: "GAME START를 누르면 세계가 천천히 어두워지고 음악과 함께 대사가 한 문장씩 등장해"): 첫 화면의 글과 버튼이 사라지고
     세계 위에 어두운 막이 2.6초 동안 천천히 내려앉는다(세계는 그 뒤에서 계속 움직인다). 음악(v3_start.js DT_V3_SOUND.music)이 함께 시작한다.
     대사(여섯 줄: 넷째 줄 뒤 이어 주는 줄, 2026-12-20)는 한 화면에 한 문장씩, 문장 뒤에 판 · 배경색이 없다. 화면 어디를 눌러도 다음 문장(막 나온 문장은 0.5초 동안 누름을 받지 않는다: 두 번 눌러
     넘어가는 일을 막는다). 마지막 문장 아래 [이야기를 시작한다]. 오른쪽 위 건너뛰기는 언제든. 처음 실행할 때만 나온다(OP_KEY = "seen" 을 적는다;
     미리보기 ?opening 은 늘 나오고 아무것도 적지 않는다). 그림은 투명도 · 위치 전환만 쓴다(폰에서 끊기지 않게, 흐림 필터 없음). */
  var OP_KEY = "dreamtree.v3.opening", TV_LIFT = 0.13;   // TV_LIFT: 새 첫 화면에서 세계를 올리는 몫(화면 높이에 곱한다)
  function opSeen() { try { return localStorage.getItem(OP_KEY) === "seen"; } catch (e) { return false; } }
  function playOpening(root, finish) {
    var N = 6, at = -1, t0 = 0, ended = false, M = window.DT_V3_SOUND && window.DT_V3_SOUND.music;
    var line = el("p", { class: "s-op-line", "aria-live": "polite" }), more = el("i", { class: "s-op-more", "aria-hidden": "true" });
    var goB = el("button", { class: "s-btn s-go s-op-go", type: "button", text: tr("start.op.go"), disabled: "" });
    var skip = el("button", { class: "s-op-skip", type: "button", text: tr("start.op.skip") + " \u00bb" });
    var box = el("div", { class: "s-op", tabindex: "-1" }, [el("div", { class: "s-op-veil", "aria-hidden": "true" }), el("div", { class: "s-op-mid" }, [line, more, goB]), skip]);
    function say(i) {
      at = i; t0 = Date.now(); line.textContent = tr("start.op.l" + (i + 1)); line.className = "s-op-line"; void line.offsetWidth; line.className = "s-op-line in"; more.className = "s-op-more";
      if (i < N - 1) later(function () { if (at === i && !ended) more.className = "s-op-more in"; }, reduced() ? 0 : 1100);
      else later(function () { if (!ended) { goB.disabled = false; goB.classList.add("in"); } }, reduced() ? 0 : 1000);
    }
    function next() {
      if (ended || at < 0 || at >= N - 1 || Date.now() - t0 < 500) return;   // the last line waits for its button
      var i = at; at = -1; line.className = "s-op-line out"; more.className = "s-op-more";
      later(function () { if (!ended) say(i + 1); }, reduced() ? 0 : 450);
    }
    function end() {
      if (ended) return; ended = true; keyHandler = null;
      if (!OPENING_DEMO) try { localStorage.setItem(OP_KEY, "seen"); } catch (e) { /* private mode: it shows again next time */ }
      try { if (M) M.stop(1.6); } catch (e) { /* sound is optional */ }
      box.classList.add("bye"); later(finish, reduced() ? 0 : 650);
    }
    box.addEventListener("click", function (e) { e.stopPropagation(); if (e.target === skip || e.target === goB) { if (e.target === skip || !goB.disabled) end(); return; } next(); });
    keyHandler = function (ev) {
      if (ev.key === "Escape") { ev.preventDefault(); end(); }
      else if (ev.key === "Enter" || ev.key === " " || ev.key === "ArrowRight") { ev.preventDefault(); if (at >= N - 1 && !goB.disabled) end(); else next(); }
    };
    skipper = null;
    root.classList.add("s-op-on"); root.appendChild(box); void box.offsetWidth; box.classList.add("on");
    try { box.focus({ preventScroll: true }); } catch (e) { /* old browsers */ }
    try { if (M) M.start(); } catch (e) { /* sound is optional */ }
    later(function () { if (!ended) say(0); }, reduced() ? 200 : 2000);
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
    "ORIGIN_LEAP_REQUIRED": "start.err.leap",
    "UNSUPPORTED_CITY": "start.err.pickcity",
    "AMBIGUOUS_CITY": "start.err.pickcity",
    "BOUNDARY": "start.err.boundary",
    "ORIGIN_NAME_REQUIRED": "start.err.name"
  };
  function modeName(mode) { return KO["start.modeName." + mode] === undefined ? mode : tr("start.modeName." + mode); }

  /* v4 첫 능력 분석 S01~S20 (문항 · 배점 · 능력치 계산은 app/v3_s20.js). 문항 위에 "지난 2주 동안"이 늘 보인다. 끝나면 마침 대사와 [세계로 들어가기]. */
  function s20Screen(sv, S20) {
    if (!sv) sv = { mode: "s20", answers: {}, index: 0, startedAt: Date.now() };
    var qs = S20.questions, ALL = qs.length;
    if (sv.points) {
      var d1 = el("p", { class: "s-opline s-op1", text: tr("start.s20.done1") }), d2 = el("p", { class: "s-opline", text: tr("start.s20.done2") });
      var enter = el("button", { class: "s-btn s-go", type: "button", text: tr("start.s20.enter"), onclick: function () { go(); } });
      show({ cap: "DREAM TREE", track: "survey" }, [d1, d2, enter]); reveal([d1, d2, enter], 700);
      return;
    }
    var i = Math.max(0, Math.min(sv.index, ALL - 1)), q = qs[i], busy = false, shownAt = Date.now();
    var buttons = q.choices.map(function (c, j) {
      return el("button", { class: "s-choice" + (sv.answers[q.id] === j ? " s-was" : ""), type: "button", onclick: function () { choose(j); } },
                [el("span", { class: "s-key", "aria-hidden": "true", text: String(j + 1) }), el("span", { class: "s-ctext", text: tr("survey.S." + j) })]);
    });
    function choose(j) {
      if (busy) return;
      busy = true;
      sv.times = sv.times || {}; sv.times[q.id] = (sv.times[q.id] || 0) + (Date.now() - shownAt);
      sv.answers[q.id] = j; sv.index = i + 1;
      if (sv.index >= ALL) { sv.points = S20.compute(sv.answers).points; sv.scored = "s20"; sv.completedAt = Date.now(); }
      save(F.KEYS.survey, sv);
      if (sv.points) habit0(sv);                 // 최초 습관 기록 (사용자 결정 2026-12-20 (가) 방식): 설문을 먼저 저장한 뒤 한 번만 쓴다
      buttons.forEach(function (b, k) { b.disabled = true; if (k === j) b.classList.add("s-picked"); });
      later(function () { render(); }, reduced() ? 0 : 180);
    }
    var sys = i === 0 ? sysBox([tr("start.s20.intro1"), tr("start.s20.intro2")], "s-good") : null;
    var back = i > 0 ? el("button", { class: "s-btn s-small", type: "button", text: tr("start.survey.back"), onclick: function () {
      if (busy) return;
      sv.index = i - 1; save(F.KEYS.survey, sv); render();
    } }) : el("span");
    show({ cap: "DREAM TREE", track: "survey", win: "s-scan" }, [
      el("div", { class: "s-row" }, [el("span", { class: "s-phase", text: tr("start.s20.window") }), el("span", { class: "s-count", text: (i + 1) + " / " + ALL })]),
      bar(Math.max(0, i - 1) / ALL, i / ALL), sys,
      el("div", { class: "s-q s-pop" }, [el("h2", { class: "s-h2", text: tr("survey." + q.id) }), el("div", { class: "s-choices" }, buttons)]),
      el("div", { class: "s-foot" }, [back]),
      el("p", { class: "s-mute", text: tr("start.survey.note") })]);
    keyHandler = function (ev) {
      if (busy || ev.altKey || ev.ctrlKey || ev.metaKey || !ev.key || ev.key.length !== 1) return;
      var n = "123456789".indexOf(ev.key);
      if (n >= 0 && n < buttons.length) { ev.preventDefault(); choose(n); }
    };
  }
  /* v3 (사용자 2026-12-20, 새 컨셉 1단계 "자기 탐색"): 능력 분석 40문항 뒤의 안티비전 문항. 문항과 채점은 app/v3_antivision.js. */
  function avScreen(sv, AV) {
    var qs = AV.questions, ALL = AD.TOTAL + qs.length;
    sv.av = sv.av || { index: 0 };
    var i = Math.min(sv.av.index, qs.length - 1), q = qs[i], done = AD.TOTAL + i, busy = false, shownAt = Date.now();
    var buttons = q.choices.map(function (c, j) {
      return el("button", { class: "s-choice" + (sv.answers[q.id] === j ? " s-was" : ""), type: "button", onclick: function () { choose(j); } },
                [el("span", { class: "s-key", "aria-hidden": "true", text: String(j + 1) }), el("span", { class: "s-ctext", text: cText(q, j) })]);
    });
    function choose(j) {
      if (busy) return;
      busy = true;
      sv.times = sv.times || {}; sv.times[q.id] = (sv.times[q.id] || 0) + (Date.now() - shownAt);
      sv.answers[q.id] = j; sv.av.index = i + 1;
      if (sv.av.index >= qs.length) { sv.points = AV.compute(BANK, sv.order, sv.answers).points; sv.scored = "antivision"; sv.completedAt = Date.now(); }
      save(F.KEYS.survey, sv);
      buttons.forEach(function (b, k) { b.disabled = true; if (k === j) b.classList.add("s-picked"); });
      later(function () { render(); }, reduced() ? 0 : 180);
    }
    var sys = i === 0 ? sysBox([tr("start.av.begin1"), tr("start.av.begin2")], "s-red") : i === qs.length - 1 ? sysBox([tr("start.survey.last")]) : null;
    var back = el("button", { class: "s-btn s-small", type: "button", text: tr("start.survey.back"), onclick: function () {
      if (busy) return;
      if (i > 0) sv.av.index = i - 1; else sv.index = AD.TOTAL - 1;
      save(F.KEYS.survey, sv); render();
    } });
    show({ cap: "ANALYZING", track: "survey", win: "s-scan" }, [
      el("div", { class: "s-row" }, [el("span", { class: "s-phase", text: tr("start.av.phase") }), el("span", { class: "s-count", text: (done + 1) + " / " + ALL })]),
      bar(Math.max(0, done - 1) / ALL, done / ALL), sys,
      el("div", { class: "s-q s-pop" }, [el("h2", { class: "s-h2", text: qText(q) }), el("div", { class: "s-choices" }, buttons)]),
      el("div", { class: "s-foot" }, [back]),
      el("p", { class: "s-mute", text: tr("start.survey.note") })]);
    keyHandler = function (ev) {
      if (busy || ev.altKey || ev.ctrlKey || ev.metaKey || !ev.key || ev.key.length !== 1) return;
      var n = "123456789".indexOf(ev.key);
      if (n >= 0 && n < buttons.length) { ev.preventDefault(); choose(n); }
    };
  }
  /* v3: 자기 탐색의 글 — 불만 · 숨겨진 욕망 · 안티비전 · 비전. 이 기기에만 저장된다(성장 목표 화면에서 다시 보고 고친다). */
  function exploreScreen() {
    var AV = window.DT_V3_AV, keys = ["dissat", "desire", "anti", "vision"], boxes = {};
    var warn = el("p", { class: "s-refuse", role: "alert", text: "" }); warn.style.display = "none";
    var rows = keys.map(function (k, n) {
      var t = el("textarea", { class: "s-field s-area", rows: "2", maxlength: "200", placeholder: tr("start.ex.ph") }); boxes[k] = t;
      return el("label", { class: "s-exrow" }, [el("span", { class: "s-exq", text: tr("start.ex.q" + (n + 1)) }), t]);
    });
    var submit = el("button", { class: "s-btn s-go", type: "button", text: tr("start.ex.submit"), onclick: function () {
      var v = {}; keys.forEach(function (k) { v[k] = String(boxes[k].value || "").replace(/\s+/g, " ").trim(); });
      if (!v.anti || !v.vision) { warn.textContent = tr("start.ex.need"); warn.style.display = ""; return; }
      v.at = Date.now(); save(AV.EXPLORE_KEY, v); go();
    } });
    show({ cap: tr("start.ex.cap"), track: "survey" }, [el("h2", { class: "s-h2 s-center", text: tr("start.ex.title") }),
      sysBox([tr("start.ex.sys1"), tr("start.ex.sys2")], "s-good")].concat(rows, [warn, submit]));
  }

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

  // the player's pets (user 2026-12-09: chosen at the origin registration; display only). No stored choice = the two default pets.
  var PETS_KEY = "dreamtree.v1.pets", DOG_BREEDS = ["poodle", "shiba", "corgi", "beagle", "maltese"], DOG_COATS = ["natural", "brown", "gold", "cream", "white", "grey", "black"], CAT_COATS = ["natural", "orange", "grey", "black", "white", "cream"];
  function petsParam() {
    var p = load(PETS_KEY); if (!p) return "";
    return "&dog=" + (p.dog && p.dog.on ? 1 : 0) + "&cat=" + (p.cat && p.cat.on ? 1 : 0) + (p.dog && p.dog.on ? "&dogBreed=" + p.dog.breed + "&dogCoat=" + p.dog.coat : "") + (p.cat && p.cat.on ? "&catCoat=" + p.cat.coat : "");
  }
  function ownWorld() {
    var w = load(F.KEYS.world) || {}, o = load(F.KEYS.origin) || {}, el5 = null;
    try { if (o.mode === "eight" && o.birth && E && E.originElements) el5 = E.originElements(o.birth).assets.slice(); } catch (e) { el5 = null; }
    return "scene/dream_block_dt.html?r=1211w#embed&world=pure&growth=0.3000&level=1&time=real&genesis=0&slimes=0&fruit=0&action=auto&character=none" +
           (el5 ? "&el=" + el5.map(function (x) { return (+x).toFixed(4); }).join(",") : "") + petsParam() + NOBUILD();
  }
  var RENDER = {
    intro: function () {
      // The first ten seconds (2026-12-04, user: "실행하자마자 이걸 왜 해야 하는구나"): the player taps one thing done today and
      // the tree grows at once. Demo rule (메인 결정): a preview on the title scene only, no data is written, no XP is given.
      var grown = 0, done = el("p", { class: "s-try-done", "aria-live": "polite" });
      function grow(btn) {
        if (btn.disabled) return;
        btn.disabled = true; btn.classList.add("on"); grown++;
        if (prog.children[grown - 1]) prog.children[grown - 1].classList.add("on");
        var fr = document.querySelector("iframe.s-world"), from = 0.3 + 0.2 * (grown - 1), to = 0.3 + 0.2 * grown, n = 0;
        // the tree grows at the same moment the resonance light starts (user 2026-12-04: "공명이 나오면서 바로 나무가 성장")
        var D = null; try { D = fr.contentWindow.dreamScene; } catch (e) { /* the scene is still loading */ }
        /* Opening (user spec 2026-12-10): the three first missions raise the tree step by step - sprout, stem, then branches and leaves
           (the basic tree; the full-grown tree is not shown here). The step follows how many missions are done. The earlier way
           (growth 0.3 -> 0.9 by scene switch) is kept below for a scene without the opening steps. */
        var staged = !!(D && typeof D.intro === "function");
        if (D) { try { if (D.levelUp) D.levelUp(grown, grown + 1, staged ? 0.3 : to); } catch (e) { /* the light is optional: a fault in it must never stop the growth */ }
          if (staged) { try { D.intro(grown); if (D.zoomTo) D.zoomTo(grown >= 3 ? 1 : grown === 2 ? 0.55 : 0.42, grown >= 3 ? 3.6 : grown === 2 ? 2.0 : 1.6); } catch (e) { /* scene not ready */ } }
          else { try { D.set({ growth: to }); if (D.snap) D.snap(); } catch (e) { /* scene not ready */ } } }
        var X = window.DT_FX;
        if (X) { try { var r = btn.getBoundingClientRect(), cx = r.left + r.width / 2;
          X.play("ting" + Math.min(grown, 3)); X.floatText(btn, "+EXP", "gold");
          if (grown >= 3) { X.overlay("fx-flash", 900); X.overlay("fx-rays", 2600);   /* the last tap is the grand one (user 2026-12-04) */
            X.burst(window.innerWidth / 2, window.innerHeight * 0.55, ["#ffdc95", "#fff3c4", "#c8a8ff", "#8acaff", "#ffffff"], 120, 2.2, true);
            setTimeout(function () { try { X.rise(0, window.innerWidth, window.innerHeight * 0.7, ["#ffdc95", "#fff3c4", "#c8a8ff", "#8acaff"], 70); X.burst(window.innerWidth / 2, window.innerHeight * 0.4, ["#ffdc95", "#ffffff"], 80, 2.6, true); } catch (e) { /* optional */ } }, 450); }
          X.burst(cx, r.top, ["#ffdc95", "#c8a8ff", "#86f0c4", "#ffffff"], 26, 1.2, true);
          X.rise(0, window.innerWidth, window.innerHeight * 0.55, ["#c8a8ff", "#a6c4ff", "#ffdc95"], 18 + 10 * grown); } catch (e) { /* effects are optional */ } }
        done.textContent = staged ? tr("start.try.d" + Math.min(grown, 3)) : tr("start.try.done");
        if (grown >= 3) {   // the start button comes after the last growth has finished (the scene's own clock; 9 s at most)
          if (!staged) setTimeout(function () { begin.style.display = ""; begin.classList.remove("s-tv-wait"); }, 700);
          else setTimeout(function () { begin.style.display = ""; begin.classList.remove("s-tv-wait"); }, 300);   // v3 (사용자 2026-12-13 "게임시작 버튼까지의 시간이 너무 오래걸림"): 나무가 다 자라기를 기다리지 않고 세 번째를 누르면 바로 버튼이 나온다(전에는 최대 9초 기다림)
        }   // the start button appears only after the three missions (user 2026-12-09)
      }
      var prog = el("div", { class: "s-try-prog", "aria-hidden": "true" }, [0, 1, 2].map(function () { return svgSpan("", S_IC.leaf, "i"); }));
      var chips = el("div", { class: "s-try" }, [["start.try.a1", "feet"], ["start.try.a2", "back"], ["start.try.a3", "cloud"]].map(function (kc, ci) {
        var k = kc[0];
        var b = OLD_START ? el("button", { class: "s-btn s-try-chip", type: "button", text: tr(k) })
          : el("button", { class: "s-btn s-try-chip c" + (ci + 1), type: "button", style: "--i:" + ci }, [svgSpan("ic", S_IC[kc[1]]), el("b", { text: tr(k) }), svgSpan("ok", S_IC.check)]);
        b.addEventListener("click", function () { grow(b); });
        return b;
      }));
      /* 첫 화면과 오프닝을 나눈다 (사용자 2026-12-20: "오프닝 대사를 인터페이스에 전부 넣어버렸어. 그래서 게임 시작 화면이 설명문처럼 보여.",
         "오프닝 대사는 연출로 분리하는 게 좋겠어"). 새 첫 화면(NEWT) = 살아 움직이는 세계 위에 뜬 제목 · 소개 한 줄 · 세 가지 미션(예전 방식: 누를 때마다
         나무가 자란다) · GAME START · 언어. 큰 반투명 판은 없다(판은 자리만 잡고 보이지 않는다, css/start_v3.css 의 .s-tv).
         GAME START → 처음 한 번만 오프닝 연출(playOpening: 대사 다섯 줄을 한 화면에 한 줄씩) → 근원 등록. 주소에 oldstart=1 을 붙인 예전 화면은 그대로다. */
      var NEWT = !OLD_START, starting = false;
      window.DT_INTRO_RESET = function () {   // tuning panel: the three buttons and the tree back to the first state
        grown = 0; done.textContent = ""; begin.style.display = "none"; Array.prototype.forEach.call(prog.children, function (i) { i.classList.remove("on"); });
        Array.prototype.forEach.call(chips.querySelectorAll("button"), function (b) { b.disabled = false; b.classList.remove("on"); });
        try { var RD = document.querySelector("iframe.s-world").contentWindow.dreamScene; RD.set({ growth: 0.3 }); if (RD.snap) RD.snap(); if (RD.intro) { RD.intro(0); if (RD.zoomTo) RD.zoomTo(1, 0.6); } } catch (e) { /* scene not ready */ }
        tOpened = false;
        if (NEWT) { begin.style.display = ""; begin.classList.add("s-tv-wait"); if (troot) troot.classList.add("s-tv-a"); return; }
        tTitle.classList.add("s-call"); if (tPanel) tPanel.classList.add("s-collapsed"); tRest.forEach(function (n) { n.classList.add("s-fold"); });
      };
      function startGame() {   // GAME START: the opening plays on the first run only (the preview link ?opening always shows it and writes nothing)
        if (starting) return; starting = true;
        if (!OPENING_DEMO && opSeen()) { go(); return; }
        playOpening(troot, function () { go(); });
      }
      var begin = el("button", { class: "s-btn s-go" + (NEWT ? " s-tv-go" : ""), type: "button", text: tr(NEWT ? "start.gamestart" : "start.begin"), onclick: function () { if (NEWT) startGame(); else go(); } });
      begin.style.display = "none";   // shown after all three missions are done (user 2026-12-09)
      if (NEWT) { begin.style.display = ""; begin.classList.add("s-tv-wait"); }   // 새 첫 화면: 버튼 자리를 미리 비워 둔다(안 보임) — 버튼이 나올 때 미션 줄이 위로 튀지 않고 그 자리에서 버튼만 서서히 나타난다
      var tTitle = el("h1", { class: "s-title", text: tr("start.title") }), lead = el("p", { class: "s-lead", text: tr("start.lead") }), pick = langPicker(), nodes, tRest;
      if (NEWT) {
        tRest = [chips];   // 잎 세 개 진행 표시는 새 첫 화면에서 뺀다(사용자 2026-12-20 "이부분 안어울림 없어도 되고"): 미션 칸의 체크가 진행을 보여 준다
        nodes = [el("div", { class: "s-tv-top" }, [tTitle, lead]),
                 el("div", { class: "s-tv-bot" }, [el("p", { class: "s-tv-hint", "aria-hidden": "true", text: tr("start.tap") }), chips, done, begin, pick])];
      } else {
        nodes = [tTitle, lead, chips, done, begin];   /* the prompt line above the chips was removed (user 2026-12-04: the panel was cut off at the bottom on a phone) */
        if (pick) nodes.push(pick);
        tRest = nodes.slice(1);
      }
      var troot = show({ world: "scene/dream_block_dt.html?r=1211w#embed&world=pure&growth=0.3&level=1&time=" + (OLD_START ? "evening" : "day") + "&genesis=0&slimes=0&fruit=0&pets=0&character=none&intro=0" + (NEWT ? "&sky=lilac" : "") + NOBUILD() }, nodes);   /* the title has the tree and the island only (user 2026-12-09); pets come after the registration */   // the app scene (it has the resonance light wave); no build buttons, the view can be turned and zoomed
      if (troot && troot.classList) { troot.classList.add("s-touch"); if (NEWT) { troot.classList.add("s-tv"); troot.classList.add("s-tv-a"); } }   // the title opens at dusk with clouds (user 2026-12-04: "황혼이 더 좋음", "구름이라도")
      var tries = 0, ti = setInterval(function () {
        tries++;
        try { document.querySelector("iframe.s-world").contentWindow.dreamScene.set({ cloud: 0 }); clearInterval(ti); } catch (e) { if (tries > 40) clearInterval(ti); }
      }, 300);
      timers.push(ti);
      /* Only the title shows at first; it glows and bobs like something to press, and pressing it raises the rest of the menu (user 2026-12-04: the
         player should move on tap by tap with nothing explained). */
      /* Phones: the island must keep its full size (the light effects are not visible when it is smaller, user 2026-12-04) and must never sit behind the
         panel. The world is as tall as the visible screen and lifted by exactly what keeps the island centre in the free area above the panel. */
      function tFit() {
        var fr = troot && troot.querySelector("iframe.s-world"), p = troot && troot.querySelector(".s-panel");
        if (!fr || !p) return;
        if (window.innerWidth > 600) { fr.style.height = ""; fr.style.transform = ""; return; }
        var H = window.innerHeight;
        if (NEWT) { fr.style.height = H + "px"; fr.style.transform = "translateY(-" + Math.round(TV_LIFT * H) + "px)"; return; }   // 새 첫 화면: 판이 없으므로 제목과 아래 버튼 사이에 섬이 오도록 늘 같은 만큼(화면 높이의 몫)만 올린다 — 버튼이 늘어도 세계가 움직이지 않는다
        var pt = p.getBoundingClientRect().top;
        fr.style.height = H + "px"; fr.style.transform = "translateY(-" + Math.max(0, Math.min(Math.round(0.56 * H + 0.2 * H - pt + 10 + 0.09 * H), Math.round(0.22 * H - 40))) + "px)";   /* never lift so far that a grown tree is cut at the top: the island underside may go behind the panel (user 2026-12-04) */   /* lift only as far as needed: the island bottom (about 0.2 of the height below its centre) stays above the panel */
      }
      window.addEventListener("resize", tFit); [100, 600, 1500].forEach(function (ms) { setTimeout(tFit, ms); });
      var tOpened = false, tPanel = troot && troot.querySelector(".s-panel");
      if (!NEWT) {
        tRest.forEach(function (n) { n.classList.add("s-fold"); });
        if (tPanel) { tPanel.classList.add("s-collapsed"); tPanel.setAttribute("data-tap", ""); }
        tTitle.classList.add("s-call");
      }
      tTitle.setAttribute("role", "button"); tTitle.setAttribute("tabindex", "0");
      function tOpen(e) {
        if (e) { e.stopPropagation(); if (e.preventDefault && e.type === "keydown") e.preventDefault(); }
        if (tOpened) return; tOpened = true;
        tTitle.classList.remove("s-call");
        try { if (window.DT_FX) { window.DT_FX.play("open"); window.DT_FX.play("descend"); } } catch (er) { /* sound is optional */ }
        /* Opening (user spec 2026-12-10): a light comes down from the sky into the ground and the seed is planted; the three missions appear after it. */
        var SD = null, wait = 140; try { SD = document.querySelector("iframe.s-world").contentWindow.dreamScene; } catch (er) { SD = null; }
        if (SD && typeof SD.intro === "function") { try { SD.intro("seed"); wait = 2300; } catch (er) { wait = 140; } }
        /* the missions come when the seed is in the ground: the scene's own clock is asked (a slow device draws the light more slowly), 6 s at most */
        var t0 = Date.now(), shown = false;
        var zoomed = false;
        function zoomIn() { if (zoomed || !tOpened) return; zoomed = true; try { if (SD && SD.zoomTo) SD.zoomTo(0.42, 0.9); } catch (er) { /* optional */ } }   // after the light is in the ground, so the light falls inside one still frame
        function openRest() {
          zoomIn(); if (shown || !tOpened) return; shown = true;
          if (NEWT) { troot.classList.remove("s-tv-a"); reveal(tRest, 140); return; }   // 새 첫 화면: "눌러서 시작해요" 가 빠지고 세 가지 미션이 아래에 나온다
          if (tPanel) tPanel.classList.remove("s-collapsed"); tRest.forEach(function (n) { n.classList.remove("s-fold"); });
          reveal(tRest, 50); tFit(); setTimeout(tFit, 200);
        }
        if (wait <= 140) openRest();
        else (function poll() {
          var st = null; try { st = SD.introState(); } catch (er) { st = null; }
          if (!st || st.seed < 0 || st.seed > 1.2 || Date.now() - t0 > 2500) {   /* v3: 빛이 거의 닿으면 바로(1.85 → 1.2), 늦어도 2.5초(전 6초) */ if (Date.now() - t0 < 600 && st && st.seed < 0) { setTimeout(poll, 120); return; } openRest(); return; }
          if (st && st.seed > 1.1) zoomIn();
          setTimeout(poll, 120);
        })();
      }
      tTitle.addEventListener("click", tOpen);
      tTitle.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") tOpen(e); });
      if (NEWT && troot) troot.addEventListener("click", function (e) { if (!tOpened && troot.classList.contains("s-tv-a")) tOpen(e); });   // 새 첫 화면: 화면 어디를 눌러도 시작(언어 고르기는 빼고)
      reveal(NEWT ? nodes : [tTitle], 300);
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
      /* Birthplace by choice (user 2026-12-04): a country list, then the cities of that country as a list (a search box when the country has very many).
         A choice stores the place's unique id and its zone and coordinates: no name is ambiguous, and the Core receives the coordinates (its own city list is shorter). */
      var cityId = null, cityPlace = null, NATAL = window.DT_NATAL, suggest = el("div", { class: "s-suggest", role: "listbox", hidden: "" });
      var UILANG = (I18() && I18().lang && I18().lang()) || "ko", koUi = UILANG === "ko";
      var DEFAULT_COUNTRY = { ko: "KR", ja: "JP", "zh-Hans": "CN", "zh-Hant": "TW", en: "US", es: "ES", fr: "FR", de: "DE", pt: "BR", ru: "RU" }[UILANG] || "KR";
      var QUICK = [["KR-Seoul", "seoul"], ["KR-Busan", "busan"], ["KR-Daegu", "daegu"], ["KR-Incheon", "incheon"],
                   ["KR-Gwangju-Metropolitan", "gwangju"], ["KR-Daejeon", "daejeon"], ["KR-Ulsan", "ulsan"], ["KR-Jeju", "jeju"]];
      function pickCity(id, label, place) {
        cityId = id; cityPlace = place || (NATAL && NATAL.placeById ? NATAL.placeById(id) : null); city.value = label; suggest.hidden = true; suggest.innerHTML = ""; city.classList.add("s-picked");
        quick.forEach(function (q) { q[2].classList.toggle("on", q[0] === id); });
      }
      function clearCity() { cityId = null; cityPlace = null; city.classList.remove("s-picked"); quick.forEach(function (q) { q[2].classList.remove("on"); }); }
      var quick = QUICK.map(function (q) { var b = el("button", { type: "button", class: "s-btn s-small s-chip", text: tr("start.qc." + q[1]) }); b.addEventListener("click", function (e) { e.stopPropagation(); pickCity(q[0], tr("start.qc." + q[1])); citySel.value = q[0]; }); return q.concat([b]); });
      var quickRow = el("div", { class: "s-quick" }, quick.map(function (q) { return q[2]; }));
      var countryNames = null; try { countryNames = window.Intl && Intl.DisplayNames ? new Intl.DisplayNames([UILANG], { type: "region" }) : null; } catch (e) { countryNames = null; }
      function countryLabel(c) { var n = ""; try { n = countryNames ? countryNames.of(c.code) : ""; } catch (e) { n = ""; } return n && n !== c.code ? n : c.name; }
      var countrySel = el("select", { id: "s-country", class: "s-field", "aria-label": tr("start.country") }), citySel = el("select", { id: "s-citysel", class: "s-field", "aria-label": tr("start.city") });
      var list = [];
      try { list = NATAL && NATAL.listCountries ? NATAL.listCountries(UILANG).map(function (c) { return { code: c.code, label: countryLabel(c) }; }) : []; } catch (e) { list = []; }
      list.sort(function (a, b) { return a.label.localeCompare(b.label, UILANG); });
      list.forEach(function (c) { var o = el("option", { value: c.code, text: c.label }); if (c.code === DEFAULT_COUNTRY) o.selected = true; countrySel.appendChild(o); });
      var LIST_MAX = 400;   // up to this many places a country is shown as a full list; above it a search box over that country's places
      function fillCities() {
        clearCity(); city.value = ""; suggest.hidden = true; suggest.innerHTML = "";
        var code = countrySel.value, rows = []; try { rows = NATAL && NATAL.placesOf ? NATAL.placesOf(code, UILANG) : []; } catch (e) { rows = []; }
        citySel.innerHTML = ""; citySel.appendChild(el("option", { value: "", text: tr("start.city.choose") }));
        var full = rows.length > 0 && rows.length <= LIST_MAX;
        if (full) rows.forEach(function (r) { var o = el("option", { value: r.id, text: r.label }); citySel.appendChild(o); });
        citySel.hidden = !full; city.hidden = full; quickRow.hidden = code !== "KR";
        citySel._rows = rows;
      }
      citySel.addEventListener("change", function () {
        clearCity(); var id = citySel.value; if (!id) return;
        var r = (citySel._rows || []).find(function (x) { return x.id === id; }); if (!r) return;
        pickCity(r.id, r.label, r); city.hidden = true;
      });
      countrySel.addEventListener("change", fillCities);
      city.addEventListener("input", function () {
        clearCity();
        var res = []; try { res = NATAL && NATAL.searchPlaces ? NATAL.searchPlaces(city.value, 8, countrySel.value, UILANG) : []; } catch (e) { res = []; }
        suggest.innerHTML = "";
        res.forEach(function (r) {
          var b = el("button", { type: "button", class: "s-sug", role: "option", text: r.label + " (" + Math.abs(r.lat).toFixed(1) + (r.lat < 0 ? "S " : "N ") + Math.abs(r.lon).toFixed(1) + (r.lon < 0 ? "W" : "E") + ")" });
          b.addEventListener("click", function (e) { e.stopPropagation(); pickCity(r.id, r.label, r); });
          suggest.appendChild(b);
        });
        suggest.hidden = !res.length;
      });
      fillCities();
      var consent = el("input", { type: "checkbox", class: "s-check-in" });
      var err = el("p", { class: "s-error", role: "alert" });
      /* the hero's name (user 2026-12-04: "Hero ( name )" under the title, it must feel like my own world); kept with the origin, never sent to the Core */
      var heroName = el("input", { id: "s-name", type: "text", class: "s-name-in", maxlength: "12", placeholder: tr("start.name.ph"), autocomplete: "off", "aria-label": tr("start.name.title") });
      var nameRow = el("div", { class: "s-name" }, [el("span", { class: "s-name-t", text: tr("start.name.title") }), el("span", { class: "s-name-p", text: "(" }), heroName, el("span", { class: "s-name-p", text: ")" })]);
      var leapRow = el("div", {}, [el("p", { class: "s-label", text: tr("start.leap") }), leap.node]);
      var timeRow = el("div", {}, [el("label", { class: "s-label", for: "s-time", text: tr("start.time") }), time]);
      var fields = el("div", { class: "s-fields" }, [
        el("p", { class: "s-label", text: tr("start.cal") }), cal.node, leapRow,
        el("div", { class: "s-grid2" }, [el("div", {}, [el("label", { class: "s-label", for: "s-date", text: tr("start.date") }), date]), timeRow]),
        el("label", { class: "s-label", for: "s-country", text: tr("start.country") }), countrySel,
        el("label", { class: "s-label", for: "s-city", text: tr("start.city") }), quickRow, citySel, city, suggest,
        el("p", { class: "s-label", text: tr("start.sex") }), sex.node]);
      function sync() {
        var m = modeOf();
        tiles.forEach(function (t, i) { t.classList.toggle("s-sel", MODES[i] === m); });
        fields.hidden = m === "none";
        timeRow.hidden = m !== "eight";
        leapRow.hidden = cal.get() !== "korean_lunar";
      }
      // pets (user 2026-12-09): a dog and / or a cat, with kind and colour. Display only.
      var pv = load(PETS_KEY) || { dog: { on: true, breed: "poodle", coat: "natural" }, cat: { on: true, coat: "natural" } };
      function pick(id, label, list, prefix, value) { var s = el("select", { id: id, class: "s-field", "aria-label": label }, list.map(function (k) { return el("option", { value: k, text: tr(prefix + k) }); })); s.value = value; return s; }
      var dogBreed = pick("s-dogbreed", tr("start.pet.dog") + " " + tr("start.pet.breed"), DOG_BREEDS, "start.pet.breed.", pv.dog.breed || "poodle"), dogCoat = pick("s-dogcoat", tr("start.pet.dog") + " " + tr("start.pet.color"), DOG_COATS, "start.pet.coat.", pv.dog.coat || "natural");
      var catCoat = pick("s-catcoat", tr("start.pet.cat") + " " + tr("start.pet.color"), CAT_COATS, "start.pet.coat.", pv.cat.coat || "natural");
      var dogRow = el("div", { class: "s-grid2" }, [el("div", {}, [el("label", { class: "s-label", for: "s-dogbreed", text: tr("start.pet.breed") }), dogBreed]), el("div", {}, [el("label", { class: "s-label", for: "s-dogcoat", text: tr("start.pet.color") }), dogCoat])]);
      var catRow = el("div", {}, [el("label", { class: "s-label", for: "s-catcoat", text: tr("start.pet.color") }), catCoat]);
      function petSync() { dogRow.hidden = dogOn.get() !== "1"; catRow.hidden = catOn.get() !== "1"; }
      var dogOn = seg("s-dogon", [["1", tr("start.pet.yes")], ["0", tr("start.pet.no")]], pv.dog.on ? "1" : "0", function () { petSync(); }, tr("start.pet.dog"));
      var catOn = seg("s-caton", [["1", tr("start.pet.yes")], ["0", tr("start.pet.no")]], pv.cat.on ? "1" : "0", function () { petSync(); }, tr("start.pet.cat"));
      var petBox = el("div", { class: "s-fields s-pets" }, [el("p", { class: "s-label", text: tr("start.pet.title") }), el("p", { class: "s-label", text: tr("start.pet.dog") }), dogOn.node, dogRow,
        el("p", { class: "s-label", text: tr("start.pet.cat") }), catOn.node, catRow, el("p", { class: "s-mute", text: tr("start.pet.note") })]);
      petSync();
      var submit = el("button", { class: "s-btn s-go", type: "button", text: tr("start.origin.submit"), onclick: function () {
        try {
          var mode = modeOf();
          var hname = heroName.value.replace(/\s+/g, " ").trim(); if (!hname) { heroName.focus(); throw new Error("ORIGIN_NAME_REQUIRED"); }
          var form = { mode: mode, consent: consent.checked, calendar: cal.get(), leap: leap.get() === "true", date: date.value, city: cityId || city.value.trim(), sex_rule: sex.get() };
          if (mode === "eight") form.time = time.value;
          if (form.calendar !== "korean_lunar") delete form.leap;
          var origin = F.makeOrigin(form); origin.name = hname;
          /* a place chosen from the list goes to the Core by its zone and coordinates: the Core keeps a shorter city list of its own, the chart takes both forms */
          if (origin.birth && cityPlace && cityPlace.zone) { delete origin.birth.city; origin.birth.zone = cityPlace.zone; origin.birth.latitude = cityPlace.lat; origin.birth.longitude = cityPlace.lon; origin.placeName = cityPlace.name; }
          if (origin.mode === "eight") {   // the 0.7.0 Core must accept the chart now (errors are shown, nothing is guessed)
            E.createSession({ birth: origin.birth, worldBirthUtcMs: Date.now(), firstGeneral: [1, 1, 1, 1, 1, 1, 1, 1], luckAnchor: "current" });
            origin.engine = "ready";
          } else origin.engine = "needs_next_core";
          save(F.KEYS.origin, origin);
          save(PETS_KEY, { dog: { on: dogOn.get() === "1", breed: dogBreed.value, coat: dogCoat.value }, cat: { on: catOn.get() === "1", coat: catCoat.value } });
          priorCache = undefined;
          go();
        } catch (e) { var c = e.code || e.message; if (c === "SAJU_PROGRAM_UNRESOLVED" && /^(TERM_BOUNDARY_UNCERTAIN|RECORDED_TIME_SPANS_PILLARS|PUBLISHED_TERM_DISAGREEMENT)/.test(String(e.reason || ""))) c = "BOUNDARY"; err.textContent = ORIGIN_MSG[c] ? tr(ORIGIN_MSG[c]) : tr("start.err.other", { code: c }); }
      } });
      show({ cap: "INITIALIZATION", track: "origin" }, [
        el("h1", { class: "s-h1", text: tr("start.origin.h1") }),
        nameRow,
        el("p", { class: "s-sub", text: tr("start.origin.sub") }),
        el("p", { class: "s-label", text: tr("start.origin.modes") }),
        el("div", { class: "s-opts", role: "radiogroup", "aria-label": tr("start.origin.modes") }, tiles),
        el("p", { class: "s-mute", text: tr("start.origin.core") }),
        fields,
        petBox,
        el("label", { class: "s-consent" }, [consent, el("span", { text: tr("start.origin.consent") })]),
        el("p", { class: "s-mute", text: tr("start.origin.privacy") }),
        err, submit]);
      sync();
    },
    survey: function () {
      // decision 134: 40 questions chosen one by one (src/survey/adaptive.js); the order is saved, so a restart shows
      // the same questions. A survey saved by the earlier 122-question screen keeps its answers as preselected choices.
      var sv0 = load(F.KEYS.survey), S20 = window.DT_V3_S20;
      /* v4: 새로 시작하는 사람은 20문항(S01~S20)만 답한다. 예전 방식으로 이미 답하던 사람(답이 하나라도 저장돼 있음)은 예전 문항과 답으로 마친다. */
      var oldRun = sv0 && sv0.mode !== "s20" && (sv0.points || (sv0.order && sv0.order.length) || Object.keys(sv0.answers || {}).length);
      if (S20 && !oldRun) { s20Screen(sv0 && sv0.mode === "s20" ? sv0 : null, S20); return; }
      var sv = sv0 || { mode: "adaptive40", order: [], answers: {}, index: 0 };
      var AV = window.DT_V3_AV;
      if (sv.points) { if (AV && !load(AV.EXPLORE_KEY)) { exploreScreen(); return; } go(); return; }   // v3 (2026-12-20): 능력 분석 뒤에 자기 탐색(불만 · 욕망 · 안티비전 · 비전)을 적는다
      if (sv.mode !== "adaptive40") sv = { mode: "adaptive40", order: [], answers: sv.answers || {}, index: 0 };
      if (AV && sv.mode === "adaptive40" && sv.order.length >= AD.TOTAL && sv.index >= AD.TOTAL) { avScreen(sv, AV); return; }   // v3: 40문항 뒤에 안티비전 문항이 이어진다
      var ALL = AD.TOTAL + (AV ? AV.questions.length : 0);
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
        if (last && !AV) { sv.points = AD.compute(BANK, sv.order, sv.answers).points; sv.completedAt = Date.now(); }   // v3: 안티비전 문항까지 답한 뒤에 능력치를 낸다
        save(F.KEYS.survey, sv);
        buttons.forEach(function (b, k) { b.disabled = true; if (k === j) b.classList.add("s-picked"); });
        later(function () { if (last && !AV) go(); else render(); }, reduced() ? 0 : 180);
      }
      var sys = null;
      if (done === 0) sys = sysBox([tr("start.survey.begin1"), tr("start.survey.begin2")]);
      else if (done === anchors) sys = sysBox([tr("start.survey.phase2"),
        sv.originUsed ? tr("start.survey.nextOrigin") : tr("start.survey.next")], "s-good");
      else if (done === AD.TOTAL - 1 && !AV) sys = sysBox([tr("start.survey.last")]);
      var back = sv.index > 0 ? el("button", { class: "s-btn s-small", type: "button", text: tr("start.survey.back"), onclick: function () {
        if (busy) return;
        sv.index -= 1; save(F.KEYS.survey, sv); render();
      } }) : el("span");
      var keysHint = window.matchMedia && window.matchMedia("(hover: hover)").matches ? el("span", { class: "s-hint", text: tr("start.survey.keys") }) : null;
      show({ cap: "ANALYZING", track: "survey", win: "s-scan" }, [
        el("div", { class: "s-row" }, [el("span", { class: "s-phase", text: done < anchors ? tr("start.survey.p1") : tr("start.survey.p2") }),
                                       el("span", { class: "s-count", text: (done + 1) + " / " + ALL })]),
        bar(Math.max(0, done - 1) / ALL, done / ALL), sys,
        el("div", { class: "s-q s-pop" }, [el("h2", { class: "s-h2", text: qText(q) }), (function () { var box = el("div", { class: "s-choices" }, buttons); function live(ev) { if (ev && ev.pointerType && ev.pointerType !== "mouse") return; box.classList.add("s-live"); box.removeEventListener("pointermove", live); } box.addEventListener("pointermove", live); return box; })()]),
        el("div", { class: "s-foot" }, [back, keysHint]),
        el("p", { class: "s-mute", text: tr("start.survey.note") })]);
      keyHandler = function (ev) {
        if (busy || ev.altKey || ev.ctrlKey || ev.metaKey || !ev.key || ev.key.length !== 1) return;
        var n = "123456789".indexOf(ev.key);
        if (n >= 0 && n < buttons.length) { ev.preventDefault(); choose(n); }
      };
    },
    missions: function () {
      var TT = window.DT_DEMO_TABLE ? window.DT_DEMO_TABLE.TIERS : null;
      function tierTag(i) { var id = "M" + (i < 9 ? "0" : "") + (i + 1), t = "advanced"; if (TT) { if (TT[0].missions.indexOf(id) >= 0) t = "beginner"; else if (TT[1].missions.indexOf(id) >= 0) t = "middle"; } return t; }
      var free = [0, 1, 2].map(function (i) { return el("input", { type: "text", class: "s-field", placeholder: tr("start.free.ph", { n: i + 1 }), "aria-label": tr("start.free.aria", { n: i + 1 }) }); });
      /* the on-screen hero character is gone (handoff v2, 2026-12-09): the tree and the pets are the protagonists, so no look is chosen */
      var RET = window.DT_DEMO_TABLE ? window.DT_DEMO_TABLE.RETIRED : [], shownNo = 0;
      var quests = el("ol", { class: "s-quests" }, F.BASIC_MISSIONS.map(function (m, i) {
        if (RET.indexOf("M" + (i < 9 ? "0" : "") + (i + 1)) >= 0) return null;   // no longer given (user 2026-12-09: 식사 out, 청소 folded into 침구 정리)
        shownNo++;
        var li = el("li", { class: "s-quest" }, [el("span", { class: "s-qno", text: (shownNo < 10 ? "0" : "") + shownNo }), el("span", { class: "s-qname", text: missionName(i, m) }),
                                                 el("span", { class: "s-qtag", text: TT ? tr("start.missions.t." + tierTag(i)) : "DAILY" })]);
        li.style.setProperty("--s-i", String(i));
        return li;
      }));
      show({ cap: "INITIALIZATION", track: "missions" }, [
        sysBox([tr("start.missions.done")], "s-good"),
        el("h1", { class: "s-h1", text: tr("start.missions.h1") }),
        el("p", { class: "s-sub", text: tr("start.missions.sub") }),
        el("p", { class: "s-label", text: tr("start.missions.daily", { n: F.BASIC_MISSIONS.length - RET.length }) }),
        quests,
        TT ? el("p", { class: "s-mute", text: tr("start.missions.tier", { a: TT[0].missions.length, l2: TT[1].level, b: TT[1].missions.length, l3: TT[2].level, c: F.BASIC_MISSIONS.length - RET.length }) }) : null,
        el("p", { class: "s-mute", text: tr("start.missions.same") }),
        el("p", { class: "s-label", text: tr("start.missions.free") }),
        el("p", { class: "s-mute s-tight", text: tr("start.missions.freeNote") }),
        el("div", { class: "s-frees" }, free)].concat([["sit", ["s1", "s2", "s3"]]].reduce(function (acc, grp) { return acc.concat([
        el("p", { class: "s-mute s-tight", text: tr("start.free." + grp[0]) }),
        el("div", { class: "s-quick s-sitq" }, grp[1].map(function (k) {
          /* seated, effortless, fixed-count suggestions (user 2026-12-04; demo rule: a tap fills the first empty free-quest field) */
          var txt = tr("start.free." + k), b = el("button", { type: "button", class: "s-btn s-small s-chip", text: txt });
          b.addEventListener("click", function (e) {
            e.stopPropagation();
            if (free.some(function (i) { return i.value.trim() === txt; })) return;
            var slot = free.find(function (i) { return !i.value.trim(); }); if (slot) { slot.value = txt; b.classList.add("on"); }
          });
          return b;
        }))]); }, []), [
        el("button", { class: "s-btn s-go", type: "button", text: tr("start.missions.submit"), onclick: function () {
          save(F.KEYS.missions, { basic: F.BASIC_MISSIONS.slice(), free: free.map(function (i) { return i.value.trim(); }).filter(Boolean) });
          go();
        } })]));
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
      var OWN = "scene/dream_block_dt.html?r=1211w#embed&world=pure&growth=0.3000&level=1&time=real&genesis=0&slimes=0&fruit=0&action=auto&character=none" +
                (el5 ? "&el=" + el5.map(function (x) { return (+x).toFixed(4); }).join(",") : "") + petsParam() + NOBUILD();
      var enter = el("button", { class: "s-btn s-go", type: "button", text: tr("start.ready.enter"), onclick: function () {
        enter.disabled = true;
        if (true) { go(); return; }   /* v3: 입장하면 바로 세계다(시스템 이상은 일주일 뒤) */
        // entering: the window goes away and the world is the player's for about 7 seconds (2026-12-04: "5~10 보고 바로") (user: "세계를 구경할 시간도
        // 없이 30초는 구경하다가"), then the staged SYSTEM ERROR breaks in (restored 2026-12-04, user: the error staging is more direct;
        // the hero-story version of 2026-12-04 morning was removed on the same day)
        root.classList.add("s-explore");
        var frame = root.querySelector("iframe");
        if (frame) { frame.removeAttribute("aria-hidden"); frame.removeAttribute("tabindex"); frame.style.pointerEvents = "auto"; }
        if (reduced()) { later(function () { go(); }, 5000); return; }
        later(function () { root.classList.add("s-break"); later(function () { go(); }, 650); }, 5000);   // 5 s look (user 2026-12-09: a little sooner; it was 7 s), then the error breaks in (user 2026-12-04: "5~10 보고 바로")
      } });
      var nodes = [el("p", { class: "s-cap", text: "DREAM TREE" }), el("p", { class: "s-lead", text: tr("start.ready.lead") }), enter];
      root = show({ world: OWN }, nodes);
      // the scene's own build button and test level buttons stay hidden here too (as in the world tab)
      var fw = root.querySelector("iframe");
      if (fw) fw.addEventListener("load", function () { [0, 1500, 4000].forEach(function (ms) { later(function () { try { fw.contentWindow.postMessage({ dream: { buildUI: false } }, "*"); } catch (e) { /* frame gone */ } }, ms); }); });
      reveal(nodes, 600);
    },
    staged_error: function () {
      // story only: no data is touched (v3 12.1 item 4)
      var lines = [[tr("start.se.l1"), "s-red"], [tr("start.se.l2"), ""], [tr("start.world.done"), ""], [tr("start.se.l4"), "s-gold"],
                   [tr("start.se.l5"), "s-blue"]].filter(function (l, i) { return !(state.v3err && (i === 1 || i === 2)); }).map(function (l) { return el("p", { class: "s-line " + l[1], text: l[0] }); });
      var b = el("div", { class: "s-bar s-indet", "aria-hidden": "true" }, [el("i", { class: "s-fill" })]);
      var nodes = lines.concat([b, el("button", { class: "s-btn s-go", type: "button", text: tr("start.se.confirm"), onclick: function () { go(); } })]);
      show({ cap: "ERROR", capClass: "s-alert", win: "s-glitch", alarm: true }, [el("h1", { class: "s-h1 s-errtitle", text: "SYSTEM ERROR" })].concat(nodes));
      reveal(nodes, 600);
    },
    main_quest: function () {
      var msg = [el("p", { class: "s-cap", text: "SYSTEM MESSAGE" }), el("p", { class: "s-msg", text: tr("start.mq.doom") }),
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
      var stats = w.S0 && !state.v3err ? el("div", { class: "s-stats" }, REG.general.map(function (id) {
        var s = REG.byId[id], cell = el("div", { class: "s-stat" }, [el("span", { class: "s-statname", text: statName(id) }), el("b", { class: "s-statval", text: shown(w.S0[id]) })]);
        cell.style.setProperty("--s-c", s.hex);
        return cell;
      })) : null;
      var lines = [tr("start.acc.l1"), tr("start.acc.l2"), tr("start.acc.l3"), tr("start.acc.l4")].map(function (t, i) {
        if (state.v3err && (i === 0 || i === 2)) return null;
        return el("p", { class: "s-done-line" + (i === 3 ? " s-final" : ""), text: t });
      });
      var ok = el("button", { class: "s-btn s-go", type: "button", text: tr("start.acc.ok"), onclick: function () { go(); } });
      show({ cap: "MAIN QUEST" }, [el("p", { class: "s-big s-blue", text: "QUEST ACCEPTED" }), el("h2", { class: "s-h2 s-center", text: tr("start.acc.title") }),
        el("hr", { class: "s-hr" }), state.v3err ? null : el("p", { class: "s-cap", text: "PLAYER STATUS · LEVEL 1" }), stats].concat(lines, [ok]));
      reveal(lines.filter(Boolean).concat([ok]), 550);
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
                [tr("start.world.hero"), o.name || "-"],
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
  v3fix(); render();
})();
