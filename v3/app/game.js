// Dream Tree demo shell (decisions 137, 141): the SYSTEM INTERFACE after the first main quest is accepted.
//   header "DREAM TREE / SYSTEM INTERFACE", a level HUD, the menu 세계 / 퀘스트 / 스테이터스 / 일기장 (+ 개발), toasts.
// The screens are separate modules that receive one ctx object (see makeCtx below):
//   app/quest_ui.js (DT_QUEST_UI: quest windows), app/progression.js (DT_PROGRESSION: level up, training expansion,
//   detailed records, limit break), app/world_ui.js (DT_WORLD_UI: block world, manifestation, emergency quest),
//   app/diary.js (DT_DIARY: memory diary and stickers).
// Rules come from the existing modules only: ledger (mission day, 04:00 confirmation, XP, streaks, growth, synergy),
// demo table v3 (decision 139), demo fruit (decision 140), engine interface (Core 0.7.0: growth amplitude k,
// manifestations). Player text is set with textContent only.
// Languages (master spec 17): player text goes through tr() (app/i18n.js; KO below = the Korean source, equal to
// data/i18n/ko.json, tests/check_i18n.js). The header has the language picker; a change redraws the shell. Developer log
// lines stay Korean. The language never changes the clock, the mission day or the birth data.
(function () {
  "use strict";
  var F = window.DT_FLOW, E = window.DT_ENGINE, N = window.DT_NUM, S = window.DT_STATS, XP = window.DT_XP, MD = window.DT_MISSIONDAY;
  var LG = window.DT_LEDGER, CA = window.DT_CORE_ADAPTER, DT = window.DT_DEMO_TABLE, X = window.GENESIS_EXACT, G = window.DT_GROWTH;
  var DEMO = window.DT_DEMO_ACTIVITY, BANK = window.DT_SURVEY_BANK, REG = new S.Registry(window.DT_STAT_PALETTE), FRU = window.DT_FRUIT;
  function fruitState() { return FRU.fruits(G_.L.events, G_.world.S0, REG.general, clock()); }   // decision 140 (demo)
  var K = { ledger: "dreamtree.v1.ledger", dev: "dreamtree.v1.dev", log: "dreamtree.v1.devlog", ui: "dreamtree.v1.ui" };
  // the screen modules' own keys (cleared with the demo data)
  var MODULE_KEYS = ["dreamtree.v1.qstate", "dreamtree.v1.progress", "dreamtree.v1.emergency", "dreamtree.v1.diary", "dreamtree.v1.qnotes"];
  var DAY_US = 86400000000;
  var TABS = ["world", "quests", "status", "diary"];

  // ---------------------------------------------------------------- player text
  var KO = /* i18n-ko */ {
    "shell.lang": "언어",
    "shell.tab.world": "세계",
    "shell.tab.quests": "퀘스트",
    "shell.tab.status": "스테이터스",
    "shell.tab.diary": "일기장",
    "shell.tab.dev": "개발",
    "shell.menu": "메뉴",
    "shell.openQuests": "{tab} (남은 퀘스트 {n})",
    "shell.newDiary": "{tab} (새 기록 {n})",
    "shell.toast.confirm": "SYSTEM · {n}일 확정 — {gains}",
    "shell.toast.noGain": "능력치 변화 없음",
    "shell.toast.fruit": "꿈의 나무에 열매가 {n}개 맺혔습니다. 7일 뒤 익습니다.",
    "shell.toast.eaten": "익은 열매 {n}개가 떨어져 오삼이가 먹었습니다. +{n} P (모두 {p} P)",
    "shell.field": "공명 생태 실험 · 6개체",
    "shell.part.reso": "오늘의 공명",
    "shell.toast.gift": "오늘 기록 {n}개의 빛이 나무로 갔습니다. 새벽 4시에 확정되면 성장에 더해집니다 (오늘 예정 +{x} EXP).",
    "shell.toast.giftDone": "기록 {n}개의 빛이 나무로 갔습니다.",
    "shell.compare.first": "처음 모습 보기",
    "shell.compare.now": "지금 모습으로",
    "shell.compare.note": "같은 자리에서 처음(Lv 1)과 지금(Lv {lv})의 나무를 견줍니다. 기록은 바뀌지 않습니다.",
    "reso.score": "오늘의 공명",
    "reso.level.low": "낮음",
    "reso.level.normal": "중립",
    "reso.level.high": "높음",
    "reso.delta.up": "어제보다 +{d}",
    "reso.delta.down": "어제보다 -{d}",
    "reso.delta.same": "어제와 같음",
    "reso.delta.first": "어제 값 없음(첫날)",
    "reso.need": "타고난 필요한 기운",
    "reso.needNow": "오늘 필요한 기운",
    "reso.need.main": "주 {e}",
    "reso.need.second": "보조 {e}",
    "reso.need.none": "정해진 판정 없음",
    "reso.el.0": "목(나무)",
    "reso.el.1": "화(불)",
    "reso.el.2": "토(흙)",
    "reso.el.3": "금(쇠)",
    "reso.el.4": "수(물)",
    "reso.note.low": "오늘은 나무가 잎을 조금 내리고 쉬어 갑니다. 나무의 크기와 기록은 그대로입니다.",
    "reso.note.normal": "오늘의 흐름은 고릅니다. 나무는 평소의 자세로 서 있습니다.",
    "reso.note.high": "오늘은 나무가 가지를 들고 활짝 펴 있습니다.",
    "reso.growth": "실제 성장: Lv {lv} · 확정된 날 {days}일 (오늘의 공명과 상관없이 유지됩니다)",
    "reso.range": "하루 안의 변동 {lo}~{hi}",
    "reso.basis": "기준 {day} 04:00부터 하루 · 실제 달력 · 해석 {v}",
    "reso.disclaimer": "사주 흐름의 계산 결과를 보여 줄 뿐입니다. 현실의 건강·사고·성패를 예측하는 값이 아닙니다.",
    "reso.none": "근원(생년월일시)이 없어 오늘의 공명을 계산하지 않습니다.",
    "reso.diary": "이날의 공명 {n} ({level}) · 필요한 기운: {need}",
    "shell.loadFail": "데이터를 불러올 수 없습니다",
    "shell.hud.next": "다음 레벨까지 {p}%",
    "shell.hud.today": " · 오늘 +{x}",
    "shell.foot": "꿈의 나무 데모 · Genesis Core {core} · 능력치 배점표 {table}(결정 139)",
    "shell.part.error": "{name} 화면을 그릴 수 없습니다.",
    "shell.part.missing": "{name} 화면 모듈을 불러오지 못했습니다.",
    "shell.part.levelup": "레벨업",
    "shell.part.emergency": "돌발 퀘스트",
    "shell.part.quests": "퀘스트",
    "shell.part.free": "자유 퀘스트 등록",
    "shell.part.status": "스테이터스",
    "shell.part.plan": "수련 계획",
    "shell.part.saju": "개인 근원",
    "shell.part.diary": "일기장",
    "shell.part.world": "세계",
    "shell.free.cap": "SYSTEM · FREE QUEST 등록",
    "shell.free.desc": "직접 정한 수련을 퀘스트로 등록합니다. 오를 능력치를 1~3개 고르세요. 완료하면 고른 능력치마다 +1, 시도는 +0.25 (데모 시험값). 자유 퀘스트는 경험치를 주지 않습니다(결정 1).",
    "shell.free.name": "퀘스트 이름 (예: 독서 30분)",
    "shell.free.nameAria": "퀘스트 이름",
    "shell.free.drafts": "시작할 때 적은 미션 (눌러서 이름 넣기):",
    "shell.free.stats": "오를 능력치",
    "shell.free.submit": "퀘스트 등록",
    "shell.free.needName": "이름을 적어 주세요.",
    "shell.free.needStat": "오를 능력치를 하나 이상 골라 주세요.",
    "shell.free.cannot": "등록할 수 없습니다: {code}",
    "shell.free.added": "SYSTEM · 새로운 퀘스트가 등록되었습니다: {name}",
    "shell.free.active": "등록한 자유 퀘스트",
    "shell.free.stop": "그만하기",
    "shell.free.stopConfirm": "'{name}' 퀘스트를 목록에서 뺄까요? 지난 기록은 남습니다.",
    "shell.free.stopFail": "끌 수 없습니다: {code}",
    "shell.st.today": "오늘 +{x} (04:00 확정)",
    "shell.st.lukRule": "초기값 규칙 미정",
    "shell.st.nextInt": "다음 정수까지 {p}%",
    "shell.st.general": "일반 능력치",
    "shell.st.special": "특수 능력치 (1~10)",
    "shell.st.note": "숫자는 정수 부분, 막대는 다음 정수까지의 진행(결정 122·124). 오른쪽 +값은 오늘 기록이 새벽 4시에 확정되면 더해질 몫입니다.",
    "shell.st.route.STR": "근력형",
    "shell.st.route.END": "지구력형",
    "shell.st.route.BOTH": "균형형",
    "shell.st.path": "성장 경로: {route} · 시작한 미션일 {day} · 레벨 n 누적 경험치 18.2·(n−1)^1.5 (결정 93)",
    "shell.gem.aria": "보석: {list}",
    "shell.gem.note": "성장의 보석: 가장 높은 일반 능력치 4개 {list} (50:35:15:5)",
    "shell.dev.cap": "개발자 · Core 계산과 오류 확인",
    "shell.dev.ledger": "원장",
    "shell.dev.ledgerV": "사건 {n} · head {head} · state {state}",
    "shell.dev.confirm": "확정",
    "shell.dev.confirmV": "마지막 확정 미션일 {day} · 규칙 {rule}",
    "shell.dev.none": "없음",
    "shell.dev.session": "Core 세션",
    "shell.dev.sessionV": "성장 행 {n} · 확정 구간 u ≤ {a} · 지금 u = {b}",
    "shell.dev.value": "Core 값",
    "shell.dev.valueErr": "오류 {e}",
    "shell.dev.valueV": "k = {k} · 발현 {n}건 · 계산 {ms} ms",
    "shell.dev.noSession": "없음 (근원 입력 방식: {mode})",
    "shell.dev.fruit": "열매(결정 140)",
    "shell.dev.fruitV": "나무 {tree} (자람 {g} · 익음 {r}) · 먹음 {e} = {p} P",
    "shell.dev.f.growing": "자람",
    "shell.dev.f.ripe": "익음",
    "shell.dev.f.eaten": "먹음",
    "shell.dev.survey": "설문",
    "shell.dev.surveyV": "응답 {n} · 소요 {time} · 사주 성향 사용 {used}",
    "shell.dev.minutes": "{m}분",
    "shell.dev.running": "진행 중",
    "shell.dev.yes": "예",
    "shell.dev.no": "아니오",
    "shell.dev.modules": "화면 모듈",
    "shell.dev.clock": "시계",
    "shell.dev.clockShift": "시험 이동 {h}시간 (지금 {now})",
    "shell.dev.clockReal": "실제 시각",
    "shell.dev.check": "결정론 점검",
    "shell.dev.plusHour": "시계 +1시간",
    "shell.dev.plusDay": "시계 +1일",
    "shell.dev.reset": "시계 되돌리기",
    "shell.dev.resetConfirm": "시계를 되돌리면 미래 시각에 남긴 기록과 섞일 수 있습니다(시험용). 계속할까요?",
    "shell.dev.export": "기록 내보내기",
    "shell.dev.wipe": "데모 데이터 초기화",
    "shell.dev.wipeConfirm": "이 기기의 데모 데이터(근원, 설문, 원장, 세계, 퀘스트 진행, 수련 기록, 일기와 사진, 로그)를 모두 지울까요? 되돌릴 수 없습니다.",
    "shell.dev.note": "시계 이동은 시험용입니다. 실제 사용 기록과 섞이지 않도록 시험이 끝나면 데이터를 초기화하세요.",
    "shell.dc.ledger": "원장 다시 읽기(재계산 검증): {r}",
    "shell.dc.core": " · Core 성장 행: {g} · 발현: {e}",
    "shell.dc.same": "같음",
    "shell.dc.diff": "다름",
    "shell.dc.error": "오류: {e}"
  } /* /i18n-ko */;
  function I18() { return window.DT_I18N || null; }
  function fillKo(s, p) { return p ? s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] === undefined || p[k] === null ? m : String(p[k]); }) : s; }
  function tr(k, p) { var I = I18(); if (I && I.has(k)) return I.t(k, p); return KO[k] === undefined ? k : fillKo(KO[k], p); }
  function trd(k, ko, p) { var I = I18(); return I && I.has(k) ? I.t(k, p) : fillKo(ko, p); }   // shared key, Korean from data
  function nm(v) { var I = I18(); return I ? I.num(v) : String(v); }
  function dy(d) { var I = I18(); return I ? I.date(d) : d; }
  // a quest name as shown: an emergency quest's stored Korean name in the current language (app/world_ui.js)
  function questLabel(name) { var W = window.DT_WORLD_UI; try { return W && W.questLabel ? W.questLabel(name) : name; } catch (e) { return name; } }

  // ---------------------------------------------------------------- storage, clock and developer log
  function load(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { log("error", "저장 실패 " + k + ": " + e.message); return false; } }
  var dev = load(K.dev) || { offsetMs: 0, open: false };
  var logs = load(K.log) || [];
  function clock() { return Date.now() + (dev.offsetMs || 0); }
  // admin sky preview (user 2026-12-09 "시각 바꾸기"): the sky alone shows today's date at the chosen hour; records keep clock()
  var SKY_KEY = "dreamtree.admin.sky_hour";
  function skyHour() { try { var v = sessionStorage.getItem(SKY_KEY); return v === null || v === "" ? null : +v; } catch (e) { return null; } }
  function setSkyHour(h) { try { sessionStorage.removeItem(SKY_AT_KEY); if (h === null) sessionStorage.removeItem(SKY_KEY); else sessionStorage.setItem(SKY_KEY, String(h)); } catch (e) { /* private mode */ } }
  // admin: the sky from a given instant, running on in real time from there ("ms|real ms when set"); for watching a sky event
  // such as both satellites covering the hero's star (user 2026-12-09). Records never use it.
  var SKY_AT_KEY = "dreamtree.admin.sky_at";
  function skyAt() { try { var v = (sessionStorage.getItem(SKY_AT_KEY) || "").split("|"); return v.length === 2 && isFinite(+v[0]) && isFinite(+v[1]) ? [+v[0], +v[1]] : null; } catch (e) { return null; } }
  function setSkyAt(ms) { try { sessionStorage.removeItem(SKY_KEY); if (ms === null) sessionStorage.removeItem(SKY_AT_KEY); else sessionStorage.setItem(SKY_AT_KEY, ms + "|" + clock()); } catch (e) { /* private mode */ } }
  function skyClock() { var at = skyAt(); if (at) return at[0] + (clock() - at[1]); var h = skyHour(), t = clock(); if (h === null || !isFinite(h)) return t; var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() + Math.round(h * 3600000); }
  function offNow() { return -new Date(clock()).getTimezoneOffset(); }
  function log(type, msg, data) {
    logs.push({ t: new Date().toISOString(), clock: new Date(clock()).toISOString(), type: type, msg: msg, data: data === undefined ? null : data });
    if (logs.length > 400) logs.splice(0, logs.length - 400);
    try { localStorage.setItem(K.log, JSON.stringify(logs)); } catch (e) { /* log stays in memory */ }
    if (type === "error" && typeof console !== "undefined") console.warn("[dreamtree]", msg);
    // the developer tab shows the log: redraw it once, later (never from inside a drawing - that would loop)
    if (G_.tab === "dev" && G_.root && !G_.logTimer) G_.logTimer = setTimeout(function () { G_.logTimer = null; if (G_.tab === "dev") renderTab(); }, 250);
  }
  window.addEventListener("error", function (e) { log("error", "화면 오류: " + (e.message || e)); });
  window.addEventListener("unhandledrejection", function (e) { log("error", "처리되지 않은 오류: " + (e.reason && e.reason.message || e.reason)); });

  // ---------------------------------------------------------------- state
  var G_ = { root: null, tab: "world", L: null, cfg: null, adapter: null, world: null, origin: null, survey: null, missions: null,   // first screen after the start flow = the world tab (user 2026-12-09); a returning player keeps the last tab
             toast: [], toastBox: null, coreCache: null, body: null, ctx: null };

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k]; else if (k === "class") e.className = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function fmt(fr, digits) { return N.toDouble(N.parse(N.str(fr))).toFixed(digits === undefined ? 2 : digits); }
  function today() { return MD.dayKey(clock(), offNow()); }
  function statName(id) { return trd("stat." + id, REG.byId[id].name_ko); }
  function statHex(id) { return REG.byId[id].hex; }
  function level() { return XP.level(N.parse(G_.L.state.xp)); }
  function fail(code, msg) { var e = new Error(code + (msg ? " " + msg : "")); e.code = code; return e; }

  function routeOf(sv) {
    var r = BANK.questions.filter(function (q) { return q.stage === "routing"; })[0];
    var c = r && sv && sv.answers && r.choices[sv.answers[r.id]];
    return c ? c.route : null;
  }

  function init() {
    G_.world = load(F.KEYS.world); G_.origin = load(F.KEYS.origin); G_.survey = load(F.KEYS.survey); G_.missions = load(F.KEYS.missions);
    if (!G_.world || !G_.survey) throw new Error("WORLD_MISSING");
    if (!G_.world.route) { G_.world.route = routeOf(G_.survey) || "BOTH"; save(F.KEYS.world, G_.world); }
    // basic-mission tiers (candidate tier/c1, user 2026-12-09): they apply from a start day kept on this device. A new world starts with them;
    // a world that already has records keeps its past days and starts them on the next mission day (no confirmed record changes).
    var tier = load("dreamtree.v1.tier");
    if (!tier || !tier.from) { tier = { rule: DT.TIER_RULE, from: load(K.ledger) ? MD.next(today()) : G_.world.startDay }; save("dreamtree.v1.tier", tier); }
    var cfg = DT.build(DEMO, G_.world.route, { tierFrom: tier.from });
    cfg.registry = REG; cfg.initialStats = G_.world.S0; cfg.startDay = G_.world.startDay;
    G_.cfg = cfg;
    var saved = load(K.ledger);
    if (saved) {
      G_.L = LG.Ledger.load(cfg, saved, { verify: true });
      log("ledger", "원장 복원(검증 포함): 사건 " + G_.L.events.length + "개", { head: G_.L.head.slice(0, 16), state: G_.L.stateHash().slice(0, 16) });
    } else {
      G_.L = new LG.Ledger(cfg);
      log("ledger", "새 원장 시작", { startDay: cfg.startDay, rule: cfg.ruleVersion });
      saveLedger();
    }
    if (G_.world.engine === "ready" && G_.origin && G_.origin.birth) {
      var general = {}; REG.general.forEach(function (k) { general[k] = G_.world.S0[k]; });
      G_.coreOpts = { registry: REG, birth: G_.origin.birth, worldBirthUtcMs: G_.world.createdUtcMs, firstStats: general };
      var t0 = performance.now();
      G_.adapter = CA.CoreAdapter.fromLedgerEvents(G_.coreOpts, G_.L.events);
      log("core", "Core 세션 재구성 (" + Math.round(performance.now() - t0) + " ms)", { law: E.info.lawId.slice(0, 16), rows: G_.adapter.growthState().points.length });
      // the origin's five-element shares as the Core computes them (decision 137 item 4: start map by the main element)
      try { G_.elements = { shares: E.originElements(G_.origin.birth).assets.slice(), source: "Core " + E.info.coreVersion + " 오행 비중" }; }
      catch (e) { log("error", "오행 비중 계산 실패: " + (e.code || e.message)); }
    } else log("core", "이 근원 입력 방식은 0.7.0 Core 계산 대상이 아님(다음 엔진 판): 세계는 공통 기본 맵");
    // 미입력: the common map 1:1:1:1:1 (decision 133); 육자: the Core needs the hour, so the common map until the next engine
    if (!G_.elements && G_.origin) G_.elements = { shares: [1, 1, 1, 1, 1], source: G_.origin.mode === "none" ? "미입력 공통 맵 1:1:1:1:1" : "공통 맵 (육자는 다음 엔진 판)" };
    confirmDays();
  }
  function saveLedger() { save(K.ledger, G_.L.toJSON()); }

  // 04:00 confirmation: every finished mission day, in order; new confirm events go to the Core
  function confirmDays() {
    var before = G_.L.state.stats, fruitsBefore = fruitState().list.length, done;
    try { done = G_.L.confirmUntil(clock(), offNow()); } catch (e) { log("error", "확정 실패: " + (e.code || e.message)); return 0; }
    if (!done.length) return 0;
    saveLedger();
    done.forEach(function (d) {
      var ev = G_.L.byId["confirm:" + d];
      log("ledger", "미션일 확정 " + d, { xpDay: fmt(N.parse(ev.data.xpDay), 1), synergyN: ev.data.synergyN });
      if (G_.adapter) {
        try { G_.adapter.onConfirmed(ev); log("core", "Core에 확정 능력치 전달 " + d, { gameUs: G_.adapter.applied[d] }); }
        catch (e) { log("error", "Core 전달 실패 " + d + ": " + (e.code || e.message)); }
      }
    });
    G_.coreCache = null;
    var gains = [];
    Object.keys(G_.L.state.stats).forEach(function (k) {
      var d = N.parse(G_.L.state.stats[k]).sub(N.parse(before[k]));
      if (d.cmp(N.ZERO) > 0) gains.push(statName(k) + " +" + nm(fmt(d, REG.category(k) === "special" ? 3 : 2)));
    });
    showToast({ kind: "confirm", text: tr("shell.toast.confirm", { n: done.length, gains: gains.length ? gains.join(", ") : tr("shell.toast.noGain") }) });
    var newFruit = fruitState().list.length - fruitsBefore;
    if (newFruit > 0) { showToast({ kind: "confirm", text: tr("shell.toast.fruit", { n: newFruit }) }); log("world", "열매 맺힘 " + newFruit + "개"); }
    return done.length;
  }

  function preview() {
    var d = today();
    if (G_.L.isConfirmed(d) || MD.compare(d, G_.cfg.startDay) < 0) return null;
    return G_.L._compute(d);
  }

  // one ledger record; returns today's previews before and after (the screens compute the growth from them)
  var seq = 0;
  function record(kind, id, status) {
    if (kind !== "mission" && kind !== "quest") throw fail("RECORD_KIND", kind);
    var d = today(), before = preview();
    if (!before) { log("error", "기록 실패: 오늘 미션일은 이미 확정됨"); throw fail("DAY_CONFIRMED", d); }
    var data = kind === "mission" ? { mission: id, status: status } : { quest: id, status: status };
    try {
      G_.L.append({ id: kind + ":" + d + ":" + id + ":" + clock() + ":" + (++seq), kind: kind, at: clock(), off: offNow(), data: data });
    } catch (e) { log("error", "기록 실패: " + (e.code || e.message)); throw e; }
    saveLedger();
    var after = preview();
    log("ledger", "기록 " + kind + " " + id + " = " + status, { day: d });
    return { before: before, after: after };
  }
  // a user quest (decision 137 item 1): name and 1-3 general stats; the ledger checks both
  function defineQuest(name, stats) {
    var n = String(name || "").trim();
    if (!n) throw fail("QUEST_NAME_REQUIRED");
    var qid = "Q" + clock().toString(36) + (++seq);
    try {
      G_.L.append({ id: "quest_def:" + qid, kind: "quest_def", at: clock(), off: offNow(), data: { quest: qid, name: n, stats: (stats || []).slice() } });
    } catch (e) { log("error", "퀘스트 등록 실패: " + (e.code || e.message)); throw e; }
    saveLedger(); log("ledger", "퀘스트 등록 " + qid, { stats: stats });
    return qid;
  }
  function retireQuest(qid) {
    try { G_.L.append({ id: "quest_def:" + qid + ":off:" + clock(), kind: "quest_def", at: clock(), off: offNow(), data: { quest: qid, active: false } }); }
    catch (e) { log("error", "퀘스트 끄기 실패: " + (e.code || e.message)); throw e; }
    saveLedger(); log("ledger", "퀘스트 끔 " + qid);
  }

  // ---------------------------------------------------------------- Core readings (cached per settled span)
  function coreInfo() {
    if (!G_.adapter) return null;
    var settled = G_.adapter.settledGameUs();
    if (G_.coreCache && G_.coreCache.settled === settled) return G_.coreCache;
    var info = { settled: settled, k: null, events: [], error: null };
    G_.coreCache = info;                                   // cached before anything is logged
    try {
      var nowG = G_.adapter.gameTimeOf(clock());
      info.at = Math.max(0, Math.min(nowG, settled));
      info.k = G_.adapter.engine.amplitude(info.at);
      var end = settled - 5 * DAY_US;
      if (end > 0) { var t0 = performance.now(); info.events = G_.adapter.events(0, end)[1]; info.ms = Math.round(performance.now() - t0); }
      info.end = end;
      log("core", "Core 읽기: k = " + info.k.toFixed(6) + ", 확정 발현 " + info.events.length + "건", { settledU: (settled / DAY_US).toFixed(3), ms: info.ms });
    } catch (e) { info.error = e.code || e.message; log("error", "Core 읽기 실패: " + info.error); }
    return info;
  }

  // ---------------------------------------------------------------- toasts (fixed layer; no redraw needed)
  function showToast(t) {
    if (!G_.toastBox || !G_.toastBox.isConnected) { G_.toast.push(t); return; }
    var n = el("div", { class: "toast " + (t.kind || ""), role: "status", text: t.text });
    function gone() { n.classList.add("gone"); setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 450); }
    n.addEventListener("click", gone);
    G_.toastBox.appendChild(n);
    setTimeout(gone, t.ms || 5500);
  }

  // ---------------------------------------------------------------- ctx: the one object every screen module receives
  function makeCtx() {
    var ctx = {
      el: el, today: today, clock: clock, skyClock: skyClock, skyHour: skyHour, setSkyHour: setSkyHour, skyAt: skyAt, setSkyAt: setSkyAt, preview: preview, record: record, defineQuest: defineQuest, retireQuest: retireQuest,
      REG: REG, N: N, S: S, XP: XP, G: G, DEMO: DEMO,
      load: load, save: save, log: log,
      toast: function (kind, text) { showToast({ kind: kind, text: text }); },
      render: function () { render(); },
      level: level, fruit: fruitState, core: coreInfo, tr: tr,
      // today's resonance (app/resonance_ui.js): the Core's own luck conditions, read-only. Without a full birth there is no source.
      // 사주 메뉴의 운세 분야(보이기 전용, 2026-12-11): 엔진 세션에서 바로 읽는다. 어댑터 · 원장 · 성장 규칙은 거치지 않는다(결정 135 그대로).
      // sex = 원국 등록 때의 성별 규칙(연애운의 주 대상: 남 재성 · 여 관성). 없으면 연애운은 "—"
      fieldsSource: function () {
        var E0 = G_.adapter && G_.adapter.engine; if (!E0 || !E0.luckSplit || !E0.elementReading || !G_.origin || !G_.origin.birth || G_.origin.mode !== "eight") return null;
        var sx = G_.origin.birth.sex_rule;
        return { split: function (ms) { return E0.luckSplit(ms); }, reading: function (ms) { return E0.elementReading(ms); }, sex: sx === "male" || sx === "female" ? sx : null };
      },
      resonanceSource: function () {
        if (!G_.adapter || !G_.adapter.realLuck || !G_.origin || !G_.origin.birth || G_.origin.mode !== "eight") return null;
        var at = ctx.originAtoms ? ctx.originAtoms() : null;
        return { luckAtReal: function (ms) { return G_.adapter.realLuck(ms); }, neededAt: G_.adapter.neededNow ? function (ms) { return G_.adapter.neededNow(ms); } : null,   // the real calendar (rule resonance-day/2)
                 worldBirthUtcMs: G_.world.createdUtcMs, offsetMin: offNow(), favorY: at && at.y ? at.y : null };
      },
      confirmedDays: function () { var n = 0; G_.L.events.forEach(function (e) { if (e.kind === "confirm") n++; }); return n; },
      takePetEat: function () { var n = G_.petEat || 0; G_.petEat = 0; return n; },
      // growth feedback (development note 2026-12-09, section 10): the mission / quest records made since the last look at the world.
      // The scene lets that many lights fly to the tree. Nothing grows here: growth is added when the day is confirmed (04:00).
      takeGift: function () {
        var total = 0, d = today(), todays = 0;
        G_.L.events.forEach(function (e) { if ((e.kind === "mission" || e.kind === "quest") && e.data && (e.data.status === "complete" || e.data.status === "attempt")) { total++; if (MD.dayKey(e.at, e.off) === d) todays++; } });
        var seen = G_.world.seenRecords === undefined ? total - todays : G_.world.seenRecords, fresh = Math.max(0, total - seen);
        if (G_.world.seenRecords !== total) { G_.world.seenRecords = total; save(F.KEYS.world, G_.world); }
        if (fresh > 0) { var pv = preview(), xp = pv ? fmt(N.parse(pv.xpDay), 1) : null; showToast({ kind: "confirm", text: xp !== null ? tr("shell.toast.gift", { n: fresh, x: nm(xp) }) : tr("shell.toast.giftDone", { n: fresh }) }); log("world", "기록의 빛 " + fresh + "개가 나무로"); }
        return fresh;
      },
      saveWorld: function () { save(F.KEYS.world, G_.world); },
      go: function (tab) { setTab(tab); },
    };
    Object.defineProperty(ctx, "L", { get: function () { return G_.L; }, enumerable: true });
    Object.defineProperty(ctx, "cfg", { get: function () { return G_.cfg; }, enumerable: true });
    Object.defineProperty(ctx, "world", { get: function () { return G_.world; }, enumerable: true });
    Object.defineProperty(ctx, "freeMissions", { get: function () { return (G_.missions && G_.missions.free) || []; }, enumerable: true });
    Object.defineProperty(ctx, "elements", { get: function () { return G_.elements || null; }, enumerable: true });
    // the origin chart for the player's own status screen (pillars and day master only; the birth itself is not handed out)
    ctx.originChart = function () {
      if (G_.chart !== undefined) return G_.chart;
      G_.chart = null;
      try { if (G_.origin && G_.origin.birth && G_.origin.mode === "eight" && E.originChart) G_.chart = E.originChart(G_.origin.birth); } catch (e) { log("error", "원국 읽기 실패: " + (e.code || e.message)); }
      return G_.chart;
    };
    ctx.originTendency = function () {
      if (G_.tend !== undefined) return G_.tend;
      G_.tend = null;
      try { if (G_.origin && G_.origin.birth && G_.origin.mode === "eight") G_.tend = E.originTendency(G_.origin.birth); } catch (e) { log("error", "십성 성향 계산 실패: " + (e.code || e.message)); }
      return G_.tend;
    };
    // the hero on the island again (user 2026-12-09 "여자 용사 남자 용사를 다시 살려줘"): a stored choice first (key
    // dreamtree.v1.hero = "female" | "male"), else the sex rule given at the origin registration, else female (the form's default)
    ctx.heroSex = function () {
      try { var h = localStorage.getItem("dreamtree.v1.hero"); if (h === "female" || h === "male") return h; } catch (e) { /* no storage */ }
      var s = G_.origin && G_.origin.birth && G_.origin.birth.sex_rule;
      return s === "male" || s === "female" ? s : "female";
    };
    ctx.originAtoms = function () {
      if (G_.atoms !== undefined) return G_.atoms;
      G_.atoms = null;
      try { if (G_.origin && G_.origin.birth && G_.origin.mode === "eight" && E.originAtoms) G_.atoms = E.originAtoms(G_.origin.birth); } catch (e) { log("error", "개인 공명 노드 읽기 실패: " + (e.code || e.message)); }
      return G_.atoms;
    };
    ctx.devAdvance = function (days, opts) { return devAdvance(days, opts); };
    // today's scheduled basic missions and the tier (candidate tier/c1); null tier = before the tier rule's start day
    ctx.scheduledMissions = function () { var d = today(), st = G_.L.state; return G_.cfg.basicMissions.filter(function (m) { return G_.cfg.schedule(d, m.id, st); }); };
    ctx.tier = function () { var id = G_.cfg.tierOf ? G_.cfg.tierOf(today(), G_.L.state) : null; if (!id) return null; var T = DT.TIERS, i = T.map(function (t) { return t.id; }).indexOf(id); return { id: id, next: T[i + 1] ? { id: T[i + 1].id, level: T[i + 1].level } : null }; };
    ctx.devOpen = function () { return !!dev.open; };
    ctx.devEnable = function () { if (!dev.open) { dev.open = true; save(K.dev, dev); } };
    // the Core's own readings over the latest settled game day (0.7.0 reads only up to the settled span): the personal
    // resonance P (from the saju), the world root W, their interaction Q+ Q-, the personal element coefficients C;
    // n samples, cached per settled span. Used by the tree's resonance emission (app/world_link.js)
    ctx.coreSeries = function (n) {
      if (!G_.adapter) return null;
      var settled = G_.adapter.settledGameUs();
      if (G_.series && G_.series.settled === settled && G_.series.list.length === n) return G_.series;
      var out = { settled: settled, list: [], error: null }, t1 = settled - 1, t0 = Math.max(0, t1 - DAY_US);
      try {
        for (var i = 0; i < n; i++) {
          var r = G_.adapter.sample(Math.floor(t0 + (t1 - t0) * i / (n - 1)));   // game time in whole microseconds (the Core uses BigInt)
          out.list.push({ t: r.game_us, W: r.W, P: r.P, Qp: r.Q_plus, Qm: r.Q_minus, C: r.C ? r.C.slice(0, 5) : null });
        }
      } catch (e) { out.error = e.code || e.message; log("error", "공명 기록 읽기 실패: " + out.error); }
      G_.series = out;
      return out;
    };
    Object.defineProperty(ctx, "originMode", { get: function () { return G_.origin ? G_.origin.mode : null; }, enumerable: true });
    return ctx;
  }

  // ---------------------------------------------------------------- shell
  function mount(root) {
    G_.root = root;
    if (!G_.toastBox) { G_.toastBox = el("div", { class: "shell-toasts", "aria-live": "polite" }); document.body.appendChild(G_.toastBox); }
    try { init(); } catch (e) {
      log("error", "데모 시작 실패: " + (e.code || e.message));
      root.innerHTML = "";
      root.appendChild(el("div", { class: "sys-win" }, [el("p", { class: "sys-cap red", text: "SYSTEM · ERROR" }),
        el("p", { text: tr("shell.loadFail") }), el("p", { class: "sys-muted", text: String(e.code || e.message) }), devPanel()]));
      return;
    }
    G_.ctx = makeCtx();
    var ui = load(K.ui); if (ui && ui.tab && (ui.tab !== "dev" || dev.open)) G_.tab = ui.tab;
    if (/[?&]dev=1/.test(location.search)) dev.open = true;
    render();
    function tick() { if (confirmDays()) render(); }
    setInterval(tick, 60000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
    // a language change redraws the whole shell (screens, HUD, menu); saved data and the clock are untouched
    if (I18()) I18().onChange(function () { if (G_.root && G_.root.isConnected && G_.L) render(); });
  }
  function setTab(t) {
    G_.tab = t; save(K.ui, { tab: t });
    if (shellOn() && G_.shell2) { window.DT_SHELL2.go(t); return; }
    render(); try { window.scrollTo(0, 0); } catch (e) { /* no window */ }
  }
  // ---- the new shell (app/shell2.js; user 2026-12-10 "떠있는 섬이 메인", UI guideline of the same day): the world is always
  // the background, a sheet pulled up from the bottom holds the menu and every screen. This file still owns the data, the
  // ledger and each screen's content; the shell only places them. "?oldui=1" shows the earlier tab shell.
  function shellOn() { return typeof window !== "undefined" && !!window.DT_SHELL2 && !/[?&]oldui=1/.test(location.search); }
  function hudInfo() {
    var lv = level(), cur = N.toDouble(N.parse(G_.L.state.xp)), lo = XP.needForDisplay(lv), hi = XP.needForDisplay(lv + 1), pv = preview();
    var day = pv && N.parse(pv.xpDay).cmp(N.ZERO) > 0 ? nm(fmt(N.parse(pv.xpDay), 1)) : null;
    return { lv: lv, pct: Math.max(0, Math.min(100, 100 * (cur - lo) / (hi - lo))), cur: nm(cur.toFixed(1)), hi: nm(hi.toFixed(1)), today: day };
  }
  function diaryUnseen() { var un = 0; try { un = window.DT_DIARY && window.DT_DIARY.unseen ? window.DT_DIARY.unseen(G_.ctx) || 0 : 0; } catch (e) { un = 0; } return un; }
  function shellHost() {
    return { ctx: G_.ctx, el: el, tr: tr, hud: hudInfo, openCount: openCount, diaryUnseen: diaryUnseen, nodes: tabNodes, langPicker: langPicker,
      devOpen: function () { return !!dev.open; }, devToggle: function () { dev.open = !dev.open; save(K.dev, dev); },
      foot: function () { return tr("shell.foot", { core: E.info.coreVersion, table: DEMO.version }); }, fruit: fruitState, log: log };
  }
  function fruitNotice() {
    var fsNow = fruitState(), seenP = G_.world.seenP || 0;               // fallen fruit eaten since the last look (decision 140)
    if (fsNow.P > seenP) {
      showToast({ kind: "confirm", text: tr("shell.toast.eaten", { n: fsNow.P - seenP, p: fsNow.P }) });
      G_.petEat = (G_.petEat || 0) + (fsNow.P - seenP);            // the world scene lets the poodle walk to the tree and eat (display only; P and its rule are unchanged)
      G_.world.seenP = fsNow.P; save(F.KEYS.world, G_.world); log("world", "열매를 먹음: P " + seenP + " → " + fsNow.P);
    }
  }
  function renderShell() {
    var root = G_.root, S2 = window.DT_SHELL2;
    if (!G_.shell2 || !S2.alive()) { root.innerHTML = ""; document.body.className = "sh2"; S2.mount(root, shellHost()); G_.shell2 = true; }
    fruitNotice();
    S2.refresh();
    G_.toast.splice(0).forEach(showToast);
  }

  // the header's language picker: a small globe with the current language; the native list holds the ten locales
  function langPicker() {
    var I = I18();
    if (!I) return null;
    var cur = I.lang(), sel = el("select", { "aria-label": tr("shell.lang"), title: tr("shell.lang"),
      style: "position:absolute;left:0;top:0;width:100%;height:100%;margin:0;padding:0;opacity:0;cursor:pointer" });
    I.LANGS.forEach(function (l) { var o = el("option", { value: l.code, lang: l.code, text: l.name }); if (l.code === cur) o.selected = true; sel.appendChild(o); });
    sel.addEventListener("change", function () { I.setLang(sel.value); });
    var short = cur === "zh-Hans" ? "简" : cur === "zh-Hant" ? "繁" : cur.toUpperCase();
    return el("label", { style: "position:absolute;left:0;top:-4px;display:inline-flex;align-items:center;padding:2px 6px;font-size:12px;letter-spacing:.04em;color:#8acaff;cursor:pointer" },
      [el("span", { "aria-hidden": "true", text: "🌐 " + short }), sel]);
  }

  function hud() {
    var lv = level(), cur = N.toDouble(N.parse(G_.L.state.xp)), lo = XP.needForDisplay(lv), hi = XP.needForDisplay(lv + 1), pv = preview();
    var pct = Math.max(0, Math.min(100, 100 * (cur - lo) / (hi - lo)));
    // today's XP rose since the last drawing: flash the bar and float "+EXP" (presentation, app/fx.js)
    var nowXp = cur + (pv ? N.toDouble(N.parse(pv.xpDay)) : 0), gain = G_.lastXp === undefined ? 0 : nowXp - G_.lastXp;
    G_.lastXp = nowXp;
    var box;
    if (gain > 1e-9 && window.DT_FX) setTimeout(function () { if (!box || !box.isConnected) return; box.classList.add("fx-bump"); window.DT_FX.floatText(box.querySelector(".xp"), "+" + nm(gain.toFixed(1)) + " EXP"); }, 350);
    return box = el("div", { class: "shell-hud" }, [
      el("span", { class: "lv", text: "LV " + lv }),
      el("div", { class: "sys-bar", title: tr("shell.hud.next", { p: pct.toFixed(0) }) }, [el("i", { style: "width:" + pct.toFixed(1) + "%" })]),
      el("span", { class: "xp", text: "EXP " + nm(cur.toFixed(1)) + " / " + nm(hi.toFixed(1)) + (pv && N.parse(pv.xpDay).cmp(N.ZERO) > 0 ? tr("shell.hud.today", { x: nm(fmt(N.parse(pv.xpDay), 1)) }) : "") }),
    ]);
  }
  // quests still open today (basic missions without a record): a dot on the menu
  function openCount() {
    var pv = preview(); if (!pv) return 0;
    var st = {}; pv.statuses.forEach(function (s) { st[s[0]] = s[1]; });
    return pv.statuses.filter(function (s) { return !s[1] || s[1] === "unrecorded"; }).length;   // only the missions scheduled today (tiers)
  }
  function render() {
    if (shellOn()) { renderShell(); return; }
    var root = G_.root; root.innerHTML = "";
    document.body.className = "";
    var head = el("div", { class: "sys-head-bar", style: "position:relative" }, [el("span", { text: "DREAM TREE / SYSTEM INTERFACE" })]);
    var pick = langPicker(); if (pick) head.appendChild(pick);
    if (window.DT_FX) head.appendChild(window.DT_FX.soundButton());
    root.appendChild(head);
    root.appendChild(hud());
    var tabs = TABS.slice(); if (dev.open) tabs.push("dev");
    var open = openCount();
    root.appendChild(el("nav", { class: "shell-nav" + (tabs.length > 4 ? " dev5" : ""), role: "tablist", "aria-label": tr("shell.menu") }, tabs.map(function (t) {
      var label = tr("shell.tab." + t);
      var b = el("button", { class: G_.tab === t ? "on" : "", role: "tab", "aria-selected": String(G_.tab === t), text: label, onclick: function () { setTab(t); } });
      if (t === "quests" && open > 0 && G_.tab !== "quests") { b.appendChild(el("span", { class: "dot", "aria-hidden": "true" })); b.setAttribute("aria-label", tr("shell.openQuests", { tab: label, n: open })); }
      if (t === "diary" && G_.tab !== "diary" && window.DT_DIARY && window.DT_DIARY.unseen) {
        var un = 0; try { un = window.DT_DIARY.unseen(G_.ctx) || 0; } catch (e) { un = 0; }
        if (un > 0) { b.appendChild(el("span", { class: "dot", "aria-hidden": "true" })); b.setAttribute("aria-label", tr("shell.newDiary", { tab: label, n: un })); }
      }
      return b;
    })));
    fruitNotice();
    var body = el("div", { id: "tabbody" }); root.appendChild(body);
    G_.body = body;
    renderTab();
    var foot = el("p", { class: "shell-foot", text: tr("shell.foot", { core: E.info.coreVersion, table: DEMO.version }) });
    var taps = 0; foot.addEventListener("click", function () { if (++taps >= 5) { taps = 0; dev.open = !dev.open; save(K.dev, dev); render(); } });
    root.appendChild(foot);
    G_.toast.splice(0).forEach(showToast);
  }
  // a screen module call: an error in one screen shows a SYSTEM ERROR window and the log, never a blank app
  function part(name, fn) {
    try { return fn() || null; } catch (e) {
      log("error", name + " 화면 오류: " + (e.code || e.message));
      return el("div", { class: "sys-win" }, [el("p", { class: "sys-cap red", text: "SYSTEM · ERROR" }),
        el("p", { text: tr("shell.part.error", { name: name }) }), el("p", { class: "sys-muted", text: String(e.code || e.message) })]);
    }
  }
  function missing(name) {
    return el("div", { class: "sys-win" }, [el("p", { class: "sys-cap", text: "SYSTEM" }), el("p", { class: "sys-muted", text: tr("shell.part.missing", { name: name }) })]);
  }
  // the content of one screen as a list of nodes (the tab shell and the new shell both place these)
  function tabNodes(tab) {
    var out = [], ctx = G_.ctx, W = window;
    function add(n) { if (n) out.push(n); }
    if (tab === "quests") {
      // a level-up (and the training expansion it opens) is shown alone first; then an emergency quest offer; then the quest window
      var pend = W.DT_PROGRESSION ? part(tr("shell.part.levelup"), function () { return W.DT_PROGRESSION.pending(ctx); }) : null;
      if (pend) { add(pend); return out; }
      if (W.DT_WORLD_UI && W.DT_WORLD_UI.emergencyOffer) add(part(tr("shell.part.emergency"), function () { return W.DT_WORLD_UI.emergencyOffer(ctx); }));
      add(W.DT_QUEST_UI ? part(tr("shell.part.quests"), function () { return W.DT_QUEST_UI.view(ctx); }) : missing(tr("shell.part.quests")));
      add(part(tr("shell.part.free"), freeQuestWin));
    } else if (tab === "status") {
      if (W.DT_RESONANCE && !shellOn()) add(part(tr("shell.part.reso"), function () { return W.DT_RESONANCE.statusBox(ctx); }));   // today's resonance (development note 2026-12-09); the new shell shows it under 시간/날씨
      add(part(tr("shell.part.status"), statusWin));
      if (W.DT_SAJU_UI && W.DT_SAJU_UI.view) add(part(tr("shell.part.saju"), function () { return W.DT_SAJU_UI.view(ctx); }));   // the origin chart (app/saju_ui.js)
      if (W.DT_PROGRESSION && W.DT_PROGRESSION.view) add(part(tr("shell.part.plan"), function () { return W.DT_PROGRESSION.view(ctx); }));
    } else if (tab === "diary") {
      add(W.DT_DIARY ? part(tr("shell.part.diary"), function () { return W.DT_DIARY.view(ctx); }) : missing(tr("shell.part.diary")));
    } else if (tab === "reso") {
      if (W.DT_RESONANCE) add(part(tr("shell.part.reso"), function () { return W.DT_RESONANCE.statusBox(ctx); }));
    } else if (tab === "dev" && dev.open) {
      add(devPanel());
    } else {
      add(W.DT_WORLD_UI ? part(tr("shell.part.world"), function () { return W.DT_WORLD_UI.view(ctx); }) : missing(tr("shell.part.world")));
    }
    return out;
  }
  function renderTab() {
    var b = G_.body; if (!b) return; b.innerHTML = "";
    tabNodes(G_.tab).forEach(function (n) { b.appendChild(n); });
  }

  // ---------------------------------------------------------------- free quest registration (decision 137 item 1)
  function freeQuestWin() {
    var win = el("details", { class: "sys-win" });
    win.appendChild(el("summary", { class: "sys-cap", text: tr("shell.free.cap") }));
    win.appendChild(el("p", { class: "sys-muted", text: tr("shell.free.desc") }));
    var drafts = (G_.missions && G_.missions.free || []).filter(function (n) {
      return !Object.keys(G_.L.quests).some(function (k) { return G_.L.quests[k].name === n; });
    });
    var name = el("input", { type: "text", placeholder: tr("shell.free.name"), maxlength: "30", "aria-label": tr("shell.free.nameAria") }), chosen = [];
    if (drafts.length) {
      win.appendChild(el("p", { class: "sys-muted", text: tr("shell.free.drafts") }));
      win.appendChild(el("div", { class: "sys-row", style: "flex-wrap:wrap;justify-content:flex-start;gap:6px" }, drafts.map(function (d) {
        return el("button", { class: "sys-btn", type: "button", text: d, onclick: function () { name.value = d; } });
      })));
    }
    win.appendChild(name);
    var chips = el("div", { class: "sys-row", style: "flex-wrap:wrap;justify-content:flex-start;gap:6px", role: "group", "aria-label": tr("shell.free.stats") }, REG.general.map(function (s) {
      return el("button", { class: "sys-btn", type: "button", style: "border-color:" + statHex(s), "aria-pressed": "false", text: statName(s), onclick: function () {
        var i = chosen.indexOf(s);
        if (i >= 0) chosen.splice(i, 1); else if (chosen.length < 3) chosen.push(s);
        Array.prototype.forEach.call(chips.children, function (b, j) { var on = chosen.indexOf(REG.general[j]) >= 0; b.style.background = on ? "#25486a" : ""; b.setAttribute("aria-pressed", String(on)); });
      } });
    }));
    win.appendChild(chips);
    var err = el("p", { class: "red", role: "alert" });
    win.appendChild(err);
    win.appendChild(el("button", { class: "sys-primary", type: "button", text: tr("shell.free.submit"), onclick: function () {
      if (!name.value.trim()) { err.textContent = tr("shell.free.needName"); return; }
      if (!chosen.length) { err.textContent = tr("shell.free.needStat"); return; }
      try { defineQuest(name.value, chosen); } catch (e) { err.textContent = tr("shell.free.cannot", { code: e.code || e.message }); return; }
      showToast({ kind: "confirm", text: tr("shell.free.added", { name: name.value.trim() }) });
      render();
    } }));
    var active = Object.keys(G_.L.quests).map(function (k) { return G_.L.quests[k]; }).filter(function (q) { return q.active; });
    if (active.length) {
      win.appendChild(el("hr", { class: "sys-hr" }));
      win.appendChild(el("p", { class: "sys-cap", text: tr("shell.free.active") }));
      active.forEach(function (q) {
        var label = questLabel(q.name);
        win.appendChild(el("div", { class: "sys-tile sys-row", style: "margin:6px 0" }, [
          el("span", { text: label + " · " + q.stats.map(statName).join(", ") }),
          el("button", { class: "sys-btn", type: "button", text: tr("shell.free.stop"), onclick: function () {
            if (!confirm(tr("shell.free.stopConfirm", { name: label }))) return;
            try { retireQuest(q.id); } catch (e) { showToast({ kind: "warn", text: tr("shell.free.stopFail", { code: e.code || e.message }) }); }
            render();
          } })]));
      });
    }
    return win;
  }

  // ---------------------------------------------------------------- status window
  function statusWin() {
    var conf = G_.L.state, pv = preview(), win = el("div", { class: "sys-win" });
    var xpTotal = N.parse(conf.xp), lv = XP.level(xpTotal), lo = XP.needForDisplay(lv), hi = XP.needForDisplay(lv + 1), cur = N.toDouble(xpTotal);
    win.appendChild(el("p", { class: "sys-cap", text: "SYSTEM · PLAYER STATUS" }));
    win.appendChild(el("div", { class: "st-lv" }, [el("span", { class: "sys-muted", text: "LEVEL" }), el("span", { class: "sys-big gold", text: String(lv) })]));
    win.appendChild(el("div", { class: "sys-bar" }, [el("i", { style: "width:" + Math.max(0, Math.min(100, 100 * (cur - lo) / (hi - lo))).toFixed(1) + "%" })]));
    win.appendChild(el("div", { class: "st-xp" }, [el("span", { text: "EXP " + nm(cur.toFixed(1)) + " / " + nm(hi.toFixed(1)) }),
      el("span", { class: "green", text: pv ? tr("shell.st.today", { x: nm(fmt(N.parse(pv.xpDay), 1)) }) : "" })]));
    win.appendChild(gem(conf.stats));
    function rows(ids) {
      var box = el("div", { class: "st-grid" });
      ids.forEach(function (id) {
        var row = el("div", { class: "st-row" });
        row.appendChild(el("span", { class: "sname" }, [el("i", { class: "sw", style: "background:" + statHex(id) }), statName(id)]));
        if (id === "LUK") {
          row.appendChild(el("span", { class: "sval", text: "–" }));
          row.appendChild(el("span", { class: "sys-muted", text: tr("shell.st.lukRule") }));
          row.appendChild(el("span", {}));
          box.appendChild(row); return;
        }
        var v = N.parse(conf.stats[id]), dsp = S.display(v), p = pv ? N.parse(pv.stats[id]).sub(v) : N.ZERO;
        row.appendChild(el("span", { class: "sval", text: nm(String(dsp.shown)) }));
        row.appendChild(el("span", { class: "gauge", title: tr("shell.st.nextInt", { p: dsp.percent }) }, [el("i", { style: "width:" + Number(dsp.percent) + "%;background:" + statHex(id) })]));
        row.appendChild(el("span", { class: "pending", text: p.cmp(N.ZERO) > 0 ? "+" + nm(fmt(p, REG.category(id) === "special" ? 3 : 2)) + (S.notice(v, v.add(p)) > 0 ? " ▲" : "") : "" }));
        box.appendChild(row);
      });
      return box;
    }
    win.appendChild(el("p", { class: "sys-cap st-sec", text: tr("shell.st.general") }));
    win.appendChild(rows(REG.general));
    win.appendChild(el("p", { class: "sys-cap st-sec", text: tr("shell.st.special") }));
    win.appendChild(rows(REG.special));
    win.appendChild(el("p", { class: "sys-muted", text: tr("shell.st.note") }));
    var route = KO["shell.st.route." + G_.world.route] !== undefined ? tr("shell.st.route." + G_.world.route) : G_.world.route;
    win.appendChild(el("p", { class: "sys-muted", text: tr("shell.st.path", { route: route, day: dy(G_.world.startDay) }) }));
    return win;
  }
  // static gem: the four largest general stats, brave-maker's fixed ratios 50:35:15:5 (config gem.ratios[4])
  function gem(stats) {
    var top = REG.general.slice().sort(function (a, b) { return N.parse(stats[b]).cmp(N.parse(stats[a])) || REG.general.indexOf(a) - REG.general.indexOf(b); }).slice(0, 4);
    var ratios = [50 / 105, 35 / 105, 15 / 105, 5 / 105], svgNS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNS, "svg"); svg.setAttribute("viewBox", "0 0 120 120"); svg.setAttribute("class", "gem"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", tr("shell.gem.aria", { list: top.map(statName).join(", ") }));
    // a cut gem seen from above (user 2026-12-09: the gem must be drawn as a gem, not a plain chart): a six-sided table and
    // twelve crown facets = 18 facets, shared out by the fixed ratios 50:35:15:5 (9, 6, 2, 1 facets: the largest stat holds the
    // table). Each facet is shaded by where it faces (light from the upper left).
    function shadeHex(h, k) { function c(i) { var v = Math.round(parseInt(h.slice(i, i + 2), 16) * k + (k > 1 ? 255 * (k - 1) * 0.6 : 0)); return ("0" + Math.max(0, Math.min(255, v)).toString(16)).slice(-2); } return "#" + c(1) + c(3) + c(5); }
    function mk(tag, at) { var n = document.createElementNS(svgNS, tag); Object.keys(at).forEach(function (k) { n.setAttribute(k, at[k]); }); svg.appendChild(n); return n; }
    function pt(r, a) { return (60 + r * Math.cos(a)).toFixed(2) + "," + (60 + r * Math.sin(a)).toFixed(2); }
    var cols = []; [9, 6, 2, 1].forEach(function (n, k) { for (var q = 0; q < n; q++) cols.push(statHex(top[k] || top[0])); });
    var RO = 52, RI = 25, A0 = -Math.PI / 2, ST = Math.PI / 3, LIGHT = -Math.PI * 3 / 4, f = 0, crown = [];
    function lit(a, base, amp) { return base + amp * Math.cos(a - LIGHT); }
    for (var t = 0; t < 6; t++) {                                              // the table: six triangles round the centre
      var ta = A0 + t * ST, tb = ta + ST;
      mk("polygon", { points: "60,60 " + pt(RI, ta) + " " + pt(RI, tb), fill: shadeHex(cols[f++], lit((ta + tb) / 2, 1.12, 0.14)) });
    }
    for (var c = 0; c < 6; c++) {                                              // the crown: two facets on each side
      var ca = A0 + c * ST, cb = ca + ST, cm = (ca + cb) / 2;
      crown.push({ pts: pt(RI, ca) + " " + pt(RO, ca) + " " + pt(RO * 0.93, cm), a: ca + ST * 0.25 }, { pts: pt(RI, ca) + " " + pt(RO * 0.93, cm) + " " + pt(RI, cb) + " " + pt(RI, cb), a: cm },
        { pts: pt(RI, cb) + " " + pt(RO * 0.93, cm) + " " + pt(RO, cb), a: cb - ST * 0.25 });
    }
    // 18 crown pieces drawn, 12 colour slots: the middle piece of a side shares the colour of the piece before it
    crown.forEach(function (p, k) { var slot = 6 + Math.floor(k / 3) * 2 + (k % 3 === 2 ? 1 : 0); mk("polygon", { points: p.pts, fill: shadeHex(cols[slot], lit(p.a, 0.92, 0.34)), stroke: "rgba(255,255,255,.22)", "stroke-width": "0.5" }); });
    var rim = []; for (var h = 0; h < 6; h++) rim.push(pt(RO, A0 + h * ST));
    mk("polygon", { points: rim.join(" "), fill: "none", stroke: "#F2D27A", "stroke-width": "2.2", "stroke-linejoin": "round" });
    var tab = []; for (var h2 = 0; h2 < 6; h2++) tab.push(pt(RI, A0 + h2 * ST));
    mk("polygon", { points: tab.join(" "), fill: "none", stroke: "rgba(255,255,255,.5)", "stroke-width": "0.8" });
    mk("path", { d: "M38 30 L58 24 L50 40 Z", fill: "rgba(255,255,255,.6)" });
    mk("path", { d: "M36 44 L44 41 L40 50 Z", fill: "rgba(255,255,255,.35)" });
    mk("path", { class: "gem-star", d: "M84 28 L86 35 L93 37 L86 39 L84 46 L82 39 L75 37 L82 35 Z", fill: "#FFFFFF" });
    return el("div", { class: "gembox" }, [svg, el("p", { class: "sys-muted", text: tr("shell.gem.note", { list: top.map(statName).join(" · ") }) })]);
  }

  // ---------------------------------------------------------------- developer panel (decision 137 item 8)
  function devPanel() {
    var wrap = el("div", { class: "sys-win dev" });
    wrap.appendChild(el("p", { class: "sys-cap", text: tr("shell.dev.cap") }));
    var rows = [["Core", E.info.coreVersion + " · law " + E.info.lawId.slice(0, 16) + "… · build " + E.info.buildId.slice(0, 12) + "…"]];
    if (G_.L) {
      rows.push([tr("shell.dev.ledger"), tr("shell.dev.ledgerV", { n: G_.L.events.length, head: G_.L.head.slice(0, 16), state: G_.L.stateHash().slice(0, 16) })]);
      rows.push([tr("shell.dev.confirm"), tr("shell.dev.confirmV", { day: G_.L.state.lastConfirmed ? dy(G_.L.state.lastConfirmed) : tr("shell.dev.none"), rule: G_.cfg.ruleVersion })]);
    }
    if (G_.adapter) {
      var info = coreInfo(), gs = G_.adapter.growthState();
      rows.push([tr("shell.dev.session"), tr("shell.dev.sessionV", { n: gs.points.length, a: nm((G_.adapter.settledGameUs() / DAY_US).toFixed(3)), b: nm((G_.adapter.gameTimeOf(clock()) / DAY_US).toFixed(3)) })]);
      if (info) rows.push([tr("shell.dev.value"), info.error ? tr("shell.dev.valueErr", { e: info.error }) : tr("shell.dev.valueV", { k: nm(info.k.toFixed(9)), n: info.events.length, ms: info.ms || 0 })]);
    } else rows.push([tr("shell.dev.session"), tr("shell.dev.noSession", { mode: G_.origin ? G_.origin.mode : "?" })]);
    if (G_.L) {
      var fst = fruitState();
      rows.push([tr("shell.dev.fruit"), tr("shell.dev.fruitV", { tree: fst.onTree, g: fst.growing, r: fst.ripe, e: fst.eaten, p: fst.P }) +
        (fst.list.length ? " · " + fst.list.slice(-6).map(function (f) { return f.day.slice(5) + ":" + tr("shell.dev.f." + f.state); }).join(" ") : "")]);
    }
    var sv = G_.survey || load(F.KEYS.survey);
    if (sv && sv.startedAt) rows.push([tr("shell.dev.survey"), tr("shell.dev.surveyV", { n: Object.keys(sv.answers || {}).length,
      time: sv.completedAt ? tr("shell.dev.minutes", { m: nm(((sv.completedAt - sv.startedAt) / 60000).toFixed(1)) }) : tr("shell.dev.running"),
      used: sv.originUsed ? tr("shell.dev.yes") : tr("shell.dev.no") })]);
    rows.push([tr("shell.dev.modules"), ["DT_QUEST_UI", "DT_PROGRESSION", "DT_WORLD_UI", "DT_DIARY"].map(function (m) { return m.slice(3) + (window[m] ? " ✓" : " ✕"); }).join(" · ")]);
    var I = I18();
    rows.push([tr("shell.dev.clock"), dev.offsetMs ? tr("shell.dev.clockShift", { h: nm((dev.offsetMs / 3600000).toFixed(1)), now: I ? I.dateTime(clock()) : new Date(clock()).toLocaleString() }) : tr("shell.dev.clockReal")]);
    wrap.appendChild(el("table", { class: "devt" }, rows.map(function (r) { return el("tr", {}, [el("td", { text: r[0] }), el("td", { text: r[1] })]); })));
    var out = el("p", { class: "sys-muted check", text: G_.lastCheck || "" });
    wrap.appendChild(el("div", { class: "devbtns" }, [
      el("button", { class: "sys-btn", text: tr("shell.dev.check"), onclick: function () { G_.lastCheck = determinismCheck(); out.textContent = G_.lastCheck; } }),
      el("button", { class: "sys-btn", text: tr("shell.dev.plusHour"), onclick: function () { shift(3600000); } }),
      el("button", { class: "sys-btn", text: tr("shell.dev.plusDay"), onclick: function () { shift(86400000); } }),
      el("button", { class: "sys-btn", text: tr("shell.dev.reset"), onclick: function () { if (dev.offsetMs && !confirm(tr("shell.dev.resetConfirm"))) return; dev.offsetMs = 0; save(K.dev, dev); log("dev", "시계를 실제 시각으로"); location.reload(); } }),
      el("button", { class: "sys-btn", text: tr("shell.dev.export"), onclick: exportAll }),
      el("button", { class: "sys-btn danger", text: tr("shell.dev.wipe"), onclick: function () {
        if (!confirm(tr("shell.dev.wipeConfirm"))) return;
        resetAll(); location.reload();
      } })]));
    wrap.appendChild(out);
    wrap.appendChild(el("p", { class: "sys-muted", text: tr("shell.dev.note") }));
    var list = el("div", { class: "devlog" });
    logs.slice(-120).reverse().forEach(function (l) {
      list.appendChild(el("div", { class: "lg " + l.type }, [el("span", { class: "lt", text: l.t.slice(11, 19) + " " + l.type }), " " + l.msg + (l.data ? " " + JSON.stringify(l.data) : "")]));
    });
    wrap.appendChild(list);
    // admin tools: level management with the real rules (app/dev_tools.js)
    if (window.DT_DEV_TOOLS && G_.ctx) { try { wrap.insertBefore(window.DT_DEV_TOOLS.view(G_.ctx), wrap.children[1] || null); } catch (e) { log("error", "관리자 도구 오류: " + (e.message || e)); } }
    return wrap;
  }
  // developer: advance the test clock day by day with the real rules (optionally completing every basic mission first),
  // until `days` days passed or the confirmed level reaches `toLevel`; one redraw at the end
  function devAdvance(days, opts) {
    opts = opts || {};
    var n = 0, lv0 = level();
    while (n < days) {
      if (opts.toLevel && level() >= opts.toLevel) break;
      if (opts.completeAll) {
        var pv = preview(), st = {};
        if (pv) { pv.statuses.forEach(function (s) { st[s[0]] = s[1]; }); G_.cfg.basicMissions.forEach(function (m) { if (st[m.id] !== "complete") { try { record("mission", m.id, "complete"); } catch (e) { /* closed day */ } } }); }
      }
      dev.offsetMs = (dev.offsetMs || 0) + 86400000; save(K.dev, dev); confirmDays(); n++;
    }
    G_.coreCache = null;
    log("dev", "관리자: " + n + "일 진행" + (opts.completeAll ? " (기본 미션 모두 완료)" : "") + ", 레벨 " + lv0 + " → " + level());
    render();
    return { days: n, from: lv0, to: level() };
  }
  function resetAll() {
    Object.keys(F.KEYS).forEach(function (k) { localStorage.removeItem(F.KEYS[k]); });
    [K.ledger, K.log, K.ui, "dreamtree.v1.tier", "dreamtree.v1.pets", "dreamtree.v1.habit0"].concat(MODULE_KEYS).forEach(function (k) { localStorage.removeItem(k); });   // habit0: 최초 습관 기록도 기록 전체를 처음부터 다시 할 때만 지운다
    // the block scene keeps its island and build state under dreamtree.build.v1 (and .level, .land, .held, .choice)
    Object.keys(localStorage).filter(function (k) { return k.indexOf("dreamtree.build.v1") === 0; }).forEach(function (k) { localStorage.removeItem(k); });
    try { indexedDB.deleteDatabase("dreamtree-photos"); } catch (e) { /* no IndexedDB */ }   // diary photos (this device only)
    dev.offsetMs = 0; save(K.dev, dev);
  }
  function shift(ms) { dev.offsetMs = (dev.offsetMs || 0) + ms; save(K.dev, dev); log("dev", "시험 시계 +" + (ms / 3600000) + "시간"); confirmDays(); G_.coreCache = null; render(); }
  function determinismCheck() {
    try {
      var saved = load(K.ledger), L2 = LG.Ledger.load(G_.cfg, saved, { verify: true });
      var okL = L2.stateHash() === G_.L.stateHash() && L2.head === G_.L.head, msg = tr("shell.dc.ledger", { r: okL ? tr("shell.dc.same") : tr("shell.dc.diff") });
      if (G_.adapter) {
        var a2 = CA.CoreAdapter.fromLedgerEvents(G_.coreOpts, L2.events), end = G_.adapter.settledGameUs() - 5 * DAY_US;
        var g1 = X.digest(G_.adapter.growthState()), g2 = X.digest(a2.growthState());
        var e1 = end > 0 ? X.digest(G_.adapter.events(0, end)) : "-", e2 = end > 0 ? X.digest(a2.events(0, end)) : "-";
        msg += tr("shell.dc.core", { g: g1 === g2 ? tr("shell.dc.same") : tr("shell.dc.diff"), e: e1 === e2 ? tr("shell.dc.same") + " (" + e1.slice(0, 12) + ")" : tr("shell.dc.diff") });
        okL = okL && g1 === g2 && e1 === e2;
      }
      log(okL ? "check" : "error", "결정론 점검 " + (okL ? "PASS" : "FAIL") + ": " + msg);
      return (okL ? "PASS · " : "FAIL · ") + msg;
    } catch (e) { log("error", "결정론 점검 오류: " + (e.code || e.message)); return tr("shell.dc.error", { e: e.code || e.message }); }
  }
  function exportAll() {
    var sv = load(F.KEYS.survey) || {};
    var mods = {}; MODULE_KEYS.forEach(function (k) { mods[k] = load(k); });
    var data = { exportedAt: new Date().toISOString(), core: E.info, ledger: load(K.ledger), world: Object.assign({}, G_.world), screens: mods,
                 survey: { startedAt: sv.startedAt || null, completedAt: sv.completedAt || null, answered: Object.keys(sv.answers || {}).length, originUsed: !!sv.originUsed, times: sv.times || null },
                 logs: logs, note: "출생 정보와 사진은 들어 있지 않습니다." };
    var blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "dreamtree_demo_" + today() + ".json"; document.body.appendChild(a); a.click(); a.remove();
    log("dev", "기록 내보내기");
  }

  window.DT_GAME = { mount: mount, _state: G_, _ctx: function () { return G_.ctx; }, _determinismCheck: function () { return determinismCheck(); } };
})();
