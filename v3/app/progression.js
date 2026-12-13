// Dream Tree progression windows (decision 141; v3 handoff sections 6, 12.3, 12.4, 12.7, 13; prototype screens 6-9):
//   LEVEL UP -> QUEST UPDATE (training expansion) -> ADVANCED TRAINING (detailed record) -> LIMIT BREAK.
// Unlock levels: the v3 12.4 EXAMPLE "1 기초, 5 확장, 10 시간 조절, 15 거리/횟수, 20 중량/세트" (v3: exact levels are decided
// after validation). They are labelled "데모 예시 레벨" on screen. Time options are the v3 12.3 draft lists (시안).
// No new formulas: plan total = base + chosen extras (v3 12.3 "총 수련 시간"); record volume = weight x reps x sets,
// summed over set groups whose values differ (v3 12.4); a personal record is a volume strictly above every earlier saved
// record of the same exercise (v3 6 / 12.4 "동일 종목/조건"). Only the player's own saved records are compared or drawn.
// Volume is computed in integer hundredths of a kilogram (no floating-point drift).
// Storage: one key "dreamtree.v1.progress" = {v, seenLevel, plans[], records[], queue[], handled[]}. Plan versions are
// appended and never overwritten (v3 12.3 "수락 시 계획 버전 확정, 이전 기록 보존"). On the very first run seenLevel is
// the current level, so nothing pops up.
// Player text is set through textContent only (ctx.el "text" / text nodes). No Math.random, no network.
// DT_PROGRESSION_LOGIC: pure functions, no DOM (Node: module.exports). DT_PROGRESSION: the windows (browser only).
// Languages (master spec 17): the windows show every text through tr() (app/i18n.js); the v3 texts are the Korean source.
(function (root) {
  "use strict";

  // ================================================================ pure logic
  var LOGIC = (function () {
    var KEY = "dreamtree.v1.progress";
    var BASE_START = 15;                                        // v3 5 / 12.2: 걷기 또는 달리기 15분
    var BASE_OPTIONS = [20, 25, 30, 40, 60];                    // v3 12.3 기본 시간 옵션 (시안)
    var EXTRA_OPTIONS = [5, 10, 15, 20, 25, 30, 40, 60, 90, 120];   // v3 12.3 추가 시간 옵션 (시안)
    var EXTRA_DEFAULT = 20;                                     // prototype screen 7 default selection
    var EXTRAS = [{ key: "strength", name: "근력 운동" }, { key: "swim", name: "수영" },
                  { key: "bike", name: "자전거" }, { key: "other", name: "기타" }];   // v3 6: exactly 3 + 기타, no running
    var STAGES = [{ level: 5, kind: "expand", label: "수련 확장" }, { level: 10, kind: "time", label: "시간 조절" },
                  { level: 15, kind: "distance", label: "거리/횟수" }, { level: 20, kind: "weight", label: "중량/세트" }];
    var OTHER_MAX = 20, NAME_MAX = 30, MAX_ROWS = 10, MAX_REPS = 999, MAX_SETS = 99;
    var W_RE = /^\d{1,4}(\.\d{1,2})?$/, N_RE = /^\d{1,3}$/;

    function clone(x) { return JSON.parse(JSON.stringify(x)); }
    function toLevel(x) { var n = Math.floor(Number(x)); return isFinite(n) && n >= 1 ? n : 1; }
    function cleanText(s) { return String(s === null || s === undefined ? "" : s).replace(/\s+/g, " ").trim(); }
    function textLen(s) { return Array.from(s).length; }
    function stageOf(level) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].level === level) return STAGES[i]; return null; }
    function isStage(level) { return stageOf(level) !== null; }
    function catalog(key) { for (var i = 0; i < EXTRAS.length; i++) if (EXTRAS[i].key === key) return EXTRAS[i]; return null; }
    function catIndex(key) { for (var i = 0; i < EXTRAS.length; i++) if (EXTRAS[i].key === key) return i; return EXTRAS.length; }
    function uniqSorted(a) { var o = []; a.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o.sort(function (p, q) { return p - q; }); }

    // ---------------------------------------------------------------- state
    function initial(level) {
      return { v: 1, seenLevel: toLevel(level),
               plans: [{ version: 1, base: BASE_START, extras: [], day: null, at: null, level: null, stage: null }],
               records: [], queue: [], handled: [] };
    }
    function planShapeOk(p) {
      return p && typeof p === "object" && typeof p.version === "number" && typeof p.base === "number" && Array.isArray(p.extras) &&
        p.extras.every(function (e) { return e && typeof e.name === "string" && typeof e.minutes === "number"; });
    }
    // raw saved value -> {state, fresh (nothing was saved), bad (something unreadable was saved)}
    function normalize(raw, level) {
      if (raw === null || raw === undefined) return { state: initial(level), fresh: true, bad: false };
      if (typeof raw !== "object" || raw.v !== 1 || !Array.isArray(raw.plans) || !raw.plans.length || !raw.plans.every(planShapeOk))
        return { state: initial(level), fresh: true, bad: true };
      var s = clone(raw);
      s.seenLevel = toLevel(s.seenLevel);
      s.records = (Array.isArray(s.records) ? s.records : []).filter(function (r) {
        return r && typeof r === "object" && Array.isArray(r.rows) && typeof r.key === "string" && typeof r.exercise === "string";
      });
      s.queue = uniqSorted((Array.isArray(s.queue) ? s.queue : []).filter(isStage));
      s.handled = (Array.isArray(s.handled) ? s.handled : []).filter(function (h) { return h && isStage(h.level); });
      return { state: s, fresh: false, bad: false };
    }

    // ---------------------------------------------------------------- level up and stages
    function blocked(s) { return s.queue.concat(s.handled.map(function (h) { return h.level; })); }
    // stage levels L with from < L <= to that are neither queued nor handled
    function dueStages(from, to, block) {
      block = block || [];
      return STAGES.filter(function (g) { return g.level > from && g.level <= to && block.indexOf(g.level) < 0; })
                   .map(function (g) { return g.level; });
    }
    function unlocked(level) { level = toLevel(level); return STAGES.filter(function (g) { return g.level <= level; }).map(function (g) { return g.level; }); }
    // a level below the seen level (developer reset): lower seenLevel so the next rise shows again; handled stages stay handled
    function syncLevel(s, level) {
      level = toLevel(level);
      if (level >= s.seenLevel) return s;
      var n = clone(s); n.seenLevel = level; return n;
    }
    // what to show before the quest window: {screen: "levelup", from, to, due} | {screen: "stage", stage} | null
    function decide(s, level) {
      level = toLevel(level);
      if (level > s.seenLevel) return { screen: "levelup", from: s.seenLevel, to: level, due: dueStages(s.seenLevel, level, blocked(s)) };
      if (s.queue.length) return { screen: "stage", stage: s.queue[0] };
      return null;
    }
    // the player confirmed the LEVEL UP window: seenLevel = level, newly due stages join the queue (ascending)
    function ackLevelUp(s, level) {
      level = toLevel(level);
      var n = clone(s);
      if (level <= n.seenLevel) return n;
      n.queue = uniqSorted(n.queue.concat(dueStages(n.seenLevel, level, blocked(n))));
      n.seenLevel = level;
      return n;
    }
    // a stage window was closed (accepted, kept, recorded, later, seen): leaves the queue, never comes back by itself
    function finishStage(s, level, outcome, meta) {
      var n = clone(s);
      n.queue = n.queue.filter(function (q) { return q !== level; });
      if (isStage(level) && !n.handled.some(function (h) { return h.level === level; }))
        n.handled.push({ level: level, outcome: String(outcome), day: (meta && meta.day) || null, at: (meta && meta.at) || null });
      return n;
    }

    // ---------------------------------------------------------------- training plan
    function currentPlan(s) { return s.plans[s.plans.length - 1]; }
    function planTotal(p) {
      var t = Number(p.base);
      (p.extras || []).forEach(function (e) { t += Number(e.minutes); });
      return t;
    }
    // first option above the current base (prototype: 15 -> 20); the largest option when none is above
    function defaultBase(cur) {
      for (var i = 0; i < BASE_OPTIONS.length; i++) if (BASE_OPTIONS[i] > cur) return BASE_OPTIONS[i];
      return BASE_OPTIONS[BASE_OPTIONS.length - 1];
    }
    // input {base, extras: [{key, minutes, name (기타 only)}]} -> {error: null, plan: {base, extras}} | {error: code}
    function checkPlan(s, input) {
      var cur = currentPlan(s);
      if (!input || typeof input !== "object") return { error: "PLAN_INPUT" };
      var base = Number(input.base);
      if (!(BASE_OPTIONS.indexOf(base) >= 0 || base === cur.base)) return { error: "PLAN_BASE" };
      var list = Array.isArray(input.extras) ? input.extras : [], seen = {}, out = [];
      for (var i = 0; i < list.length; i++) {
        var e = list[i] || {}, cat = catalog(e.key);
        if (!cat) return { error: "PLAN_EXTRA_KEY" };
        if (seen[e.key]) return { error: "PLAN_EXTRA_DUP" };
        seen[e.key] = true;
        var min = Number(e.minutes);
        if (EXTRA_OPTIONS.indexOf(min) < 0) return { error: "PLAN_EXTRA_MINUTES" };
        var name = cat.name;
        if (e.key === "other") {
          name = cleanText(e.name);
          if (!name) return { error: "PLAN_OTHER_NAME" };
          if (textLen(name) > OTHER_MAX) return { error: "PLAN_OTHER_LONG" };
        }
        out.push({ key: e.key, name: name, minutes: min });
      }
      out.sort(function (a, b) { return catIndex(a.key) - catIndex(b.key); });
      return { error: null, plan: { base: base, extras: out } };
    }
    // appends a NEW plan version; earlier versions and the input state are never changed
    function acceptPlan(s, input, meta) {
      var r = checkPlan(s, input);
      if (r.error) throw new Error(r.error);
      var n = clone(s), ver = 0;
      n.plans.forEach(function (p) { if (p.version > ver) ver = p.version; });
      n.plans.push({ version: ver + 1, base: r.plan.base, extras: r.plan.extras, day: (meta && meta.day) || null,
                     at: (meta && meta.at) || null, level: (meta && meta.level) || null, stage: (meta && meta.stage) || null });
      return n;
    }
    function planView(p) {
      return { version: p.version, exercise: { base: p.base, extras: p.extras.map(function (e) { return { name: e.name, minutes: e.minutes }; }), total: planTotal(p) } };
    }

    // ---------------------------------------------------------------- detailed records (weight x reps x sets)
    function parseWeightC(x) {             // kg string -> integer hundredths of a kg, or null (0 allowed, 2 decimals at most)
      var t = String(x === null || x === undefined ? "" : x).trim();
      if (!W_RE.test(t)) return null;
      var parts = t.split("."), frac = ((parts[1] || "") + "00").slice(0, 2);
      return parseInt(parts[0], 10) * 100 + parseInt(frac, 10);
    }
    function parseCount(x, max) {          // positive integer 1..max, or null
      var t = String(x === null || x === undefined ? "" : x).trim();
      if (!N_RE.test(t)) return null;
      var n = parseInt(t, 10);
      return n >= 1 && n <= max ? n : null;
    }
    function rowVolumeC(row) {
      if (!row) return null;
      var w = parseWeightC(row.w), r = parseCount(row.r, MAX_REPS), s = parseCount(row.s, MAX_SETS);
      return w === null || r === null || s === null ? null : w * r * s;
    }
    function recordVolumeC(rows) {         // sum over set groups (v3 12.4 "세트별 실제 값이 다르면 합산")
      if (!Array.isArray(rows) || !rows.length || rows.length > MAX_ROWS) return null;
      var t = 0;
      for (var i = 0; i < rows.length; i++) { var v = rowVolumeC(rows[i]); if (v === null) return null; t += v; }
      return t;
    }
    function exerciseKey(name) { return cleanText(name).replace(/ /g, "").toLowerCase(); }   // same 종목: spaces and case ignored
    function plainKg(c) { var w = Math.floor(c / 100), f = c % 100; return f ? w + "." + ((f < 10 ? "0" : "") + f).replace(/0$/, "") : String(w); }
    function fmtKg(c) {
      c = Math.round(Number(c));
      var neg = c < 0; if (neg) c = -c;
      var s = plainKg(c), dot = s.indexOf("."), whole = dot < 0 ? s : s.slice(0, dot), rest = dot < 0 ? "" : s.slice(dot);
      return (neg ? "-" : "") + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + rest;
    }
    function checkRecord(input) {
      if (!input || typeof input !== "object") return { error: "REC_INPUT" };
      var name = cleanText(input.name);
      if (!name) return { error: "REC_NAME" };
      if (textLen(name) > NAME_MAX) return { error: "REC_NAME_LONG" };
      var rows = input.rows;
      if (!Array.isArray(rows) || !rows.length || rows.length > MAX_ROWS) return { error: "REC_ROWS" };
      var clean = [], total = 0;
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i] || {}, w = parseWeightC(row.w), r = parseCount(row.r, MAX_REPS), st = parseCount(row.s, MAX_SETS);
        if (w === null || r === null || st === null) return { error: "REC_ROW", row: i };
        clean.push({ w: plainKg(w), r: r, s: st });
        total += w * r * st;
      }
      return { error: null, name: name, key: exerciseKey(name), rows: clean, volumeC: total };
    }
    function sameKey(records, key) { return records.filter(function (r) { return r.key === key; }); }
    function bestC(records, key) {         // the highest saved volume of this 종목 (recomputed from the rows), or null
      var best = null;
      sameKey(records, key).forEach(function (r) { var v = recordVolumeC(r.rows); if (v !== null && (best === null || v > best)) best = v; });
      return best;
    }
    function latestOf(records, key) { var a = sameKey(records, key); return a.length ? a[a.length - 1] : null; }
    function historyOf(records, key) {
      return sameKey(records, key).map(function (r) { return { id: r.id, day: r.day || null, volumeC: recordVolumeC(r.rows) }; })
                                  .filter(function (h) { return h.volumeC !== null; });
    }
    // saves an actual record; limitBreak only when an earlier record of the same 종목 exists and the new volume is higher
    function addRecord(s, input, meta) {
      var c = checkRecord(input);
      if (c.error) throw new Error(c.error);
      var prev = bestC(s.records, c.key), n = clone(s), k = n.records.length + 1;
      var ids = n.records.map(function (r) { return r.id; });
      while (ids.indexOf("r" + k) >= 0) k++;
      var rec = { id: "r" + k, exercise: c.name, key: c.key, rows: c.rows, volume_c: c.volumeC, day: (meta && meta.day) || null,
                  at: (meta && meta.at) || null, level: (meta && meta.level) || null, planVersion: currentPlan(s).version };
      n.records.push(rec);
      return { state: n, record: rec, prevBestC: prev, limitBreak: prev !== null && c.volumeC > prev };
    }
    // display only: "+25.0%" (one decimal), null when there is no earlier positive volume
    function percentText(newC, prevC) {
      if (!(prevC > 0) || newC === null || newC === undefined) return null;
      var tenths = Math.round((newC - prevC) * 1000 / prevC);
      var a = Math.abs(tenths), s = Math.floor(a / 10) + "." + (a % 10);
      return (tenths > 0 ? "+" : tenths < 0 ? "-" : "") + s + "%";
    }
    function bests(records) {              // [{name (latest spelling), key, bestC, count}] in first-recorded order
      var keys = [];
      records.forEach(function (r) { if (keys.indexOf(r.key) < 0) keys.push(r.key); });
      return keys.map(function (k) { var l = latestOf(records, k); return { name: l.exercise, key: k, bestC: bestC(records, k), count: sameKey(records, k).length }; });
    }

    return { KEY: KEY, BASE_START: BASE_START, BASE_OPTIONS: BASE_OPTIONS, EXTRA_OPTIONS: EXTRA_OPTIONS, EXTRA_DEFAULT: EXTRA_DEFAULT,
             EXTRAS: EXTRAS, STAGES: STAGES, OTHER_MAX: OTHER_MAX, NAME_MAX: NAME_MAX, MAX_ROWS: MAX_ROWS,
             clone: clone, cleanText: cleanText, stageOf: stageOf, initial: initial, normalize: normalize,
             dueStages: dueStages, unlocked: unlocked, syncLevel: syncLevel, decide: decide, ackLevelUp: ackLevelUp, finishStage: finishStage,
             currentPlan: currentPlan, planTotal: planTotal, defaultBase: defaultBase, checkPlan: checkPlan, acceptPlan: acceptPlan, planView: planView,
             parseWeightC: parseWeightC, parseCount: parseCount, rowVolumeC: rowVolumeC, recordVolumeC: recordVolumeC, exerciseKey: exerciseKey,
             fmtKg: fmtKg, checkRecord: checkRecord, bestC: bestC, latestOf: latestOf, historyOf: historyOf, addRecord: addRecord,
             percentText: percentText, bests: bests };
  })();

  if (typeof module !== "undefined" && module.exports) { module.exports = LOGIC; return; }
  root.DT_PROGRESSION_LOGIC = LOGIC;

  // ================================================================ windows (browser)
  root.DT_PROGRESSION = (function (L, doc) {
    var SVG_NS = "http://www.w3.org/2000/svg";
    // Player text (master spec 17) through tr() (app/i18n.js). KO: the Korean source (prog.t.* = v3 texts, verbatim) and
    // equal to data/i18n/ko.json (tests/check_i18n.js). Exercise and stage names are shared keys whose Korean is
    // L.EXTRAS / L.STAGES. Without DT_I18N (the Node check) Korean is shown.
    var KO = /* i18n-ko */ {
      "prog.t.levelUp": "당신의 존재가 한 단계 성장했습니다.",
      "prog.t.lu1": "기존 수련 방식으로는 더 높은 성장을 기대하기 어렵습니다.",
      "prog.t.lu2": "수련 강도를 높이거나 새로운 수련을 추가하십시오.",
      "prog.t.upTitle": "육체의 한계 돌파",
      "prog.t.up1": "기존 수련에 적응했습니다.",
      "prog.t.up2": "수련 시간을 늘리고 새로운 단련 방법을 추가하십시오.",
      "prog.t.en1": "기존 활동량에 적응했습니다.",
      "prog.t.en2": "수련 시간 또는 거리를 늘리십시오.",
      "prog.t.upd1": "새로운 수련 조건이 등록되었습니다.",
      "prog.t.upd2": "다음 한계를 돌파하십시오.",
      "prog.t.advTitle": "육체의 한계 돌파 II",
      "prog.t.adv1": "기존 수련 시간만으로는 신체 능력의 변화를 정확하게 파악하기 어렵습니다.",
      "prog.t.adv2": "수련 중량과 반복 횟수를 기록하십시오.",
      "prog.t.lb1": "기존 한계를 돌파했습니다.",
      "prog.t.lb2": "새로운 성장 기록이 등록되었습니다.",
      "prog.t.opened": "새로운 수련 조건이 개방되었습니다.",
      "prog.demoNote": "v3 12.4 예시, 정확한 레벨은 검증 후 결정",
      "prog.saveFail": "수련 기록을 저장할 수 없습니다.",
      "prog.cannot": "처리할 수 없습니다: {msg}",
      "prog.stageNote": "데모 예시 레벨 {lv} · {label} ({note})",
      "prog.newStages": "새로운 수련 조건: {list} — 데모 예시 레벨 ({note})",
      "prog.expand": "수련 확장",
      "prog.ok": "확인",
      "prog.baseCap": "기본 수련 강화",
      "prog.walkRun": "걷기 / 달리기",
      "prog.was": "기존 {n}분",
      "prog.baseAria": "기본 수련 시간 (분)",
      "prog.min": "분",
      "prog.minutes": "{n}분",
      "prog.extraCap": "추가 수련",
      "prog.extraKept": "추가 수련 (유지)",
      "prog.total": "총 수련 시간",
      "prog.planFixed": "수련 계획 v{v} 확정 · 이전 계획 {old} 보존",
      "prog.accept": "퀘스트 수락",
      "prog.keep": "기존 수련 유지",
      "prog.otherPh": "수련 종목 직접 입력",
      "prog.otherAria": "기타 수련 종목",
      "prog.time": "수련 시간",
      "prog.extraAria": "{name} 수련 시간 (분)",
      "prog.err.otherName": "기타 수련 종목을 입력하십시오.",
      "prog.err.otherLong": "기타 수련 종목은 {n}자 이내로 입력하십시오.",
      "prog.err.input": "입력값을 확인하십시오.",
      "prog.dist.title": "거리 · 횟수 기록",
      "prog.dist.run": "달리기 시간",
      "prog.dist.runTo": "→ 거리 / 페이스",
      "prog.dist.swim": "수영 시간",
      "prog.dist.swimTo": "→ 거리",
      "prog.dist.note": "{stage}. v3에서 거리·횟수의 세부 기록 항목은 후보이며, 이 데모에는 입력 칸이 없습니다.",
      "prog.rec.namePh": "예: 벤치프레스",
      "prog.rec.name": "수련 종목",
      "prog.rec.addRow": "+ 다른 중량·횟수 추가",
      "prog.rec.save": "기록 저장",
      "prog.rec.saved": "상세 기록 저장 · {name} 총 수련 중량 {kg} kg",
      "prog.rec.later": "나중에 기록",
      "prog.rec.close": "닫기",
      "prog.rec.weight": "중량 (kg)",
      "prog.rec.reps": "횟수",
      "prog.rec.sets": "세트",
      "prog.rec.delRow": "이 줄 삭제",
      "prog.rec.formula": "중량 × 횟수 × 세트",
      "prog.rec.formulaSum": " (줄마다 계산해 합산)",
      "prog.rec.prev": "이전 수련 기록: {kg} kg",
      "prog.rec.vsPrev": "이전 기록 대비 {pct}",
      "prog.rec.best": "개인 최고 기록: {kg} kg",
      "prog.rec.first": "이 종목의 이전 수련 기록이 없습니다. 첫 기록이 비교 기준이 됩니다.",
      "prog.rec.nameLong": "종목명은 {n}자 이내로 입력하십시오.",
      "prog.rec.rowBad": "중량은 0 이상(소수 둘째 자리까지), 횟수·세트는 1 이상의 정수로 입력하십시오.",
      "prog.rec.totalCap": "총 수련 중량",
      "prog.rec.note": "입력값은 실제로 수행한 기록으로 저장되며 목표와 분리됩니다. 총 수련 중량(중량×횟수×세트)은 운동량 지표이며 근력 자체가 아닙니다.",
      "prog.lb.total": "{name} · 총 수련 중량",
      "prog.lb.history": "{name} 성장 기록",
      "prog.lb.note": "저장된 실제 기록 {n}회 · 단위 kg (총 수련 중량 = 중량×횟수×세트, 운동량 지표이며 근력 자체가 아닙니다)",
      "prog.chart.nth": "{n}회",
      "prog.panel.plan": "수련 계획 v{v}",
      "prog.panel.fixed": "확정 {day}",
      "prog.panel.base": "기초 수련 (v3 기본 목표 15분)",
      "prog.panel.old": "이전 계획 {n}개 보존",
      "prog.panel.oldRow": "v{v} · 걷기/달리기 {base}분{extras} = {total}분",
      "prog.panel.oldExtra": " + {name} {m}분",
      "prog.panel.stages": "수련 조건 · 데모 예시 레벨",
      "prog.panel.open": "개방",
      "prog.panel.locked": "잠김",
      "prog.panel.levels": "레벨은 {note}.",
      "prog.panel.record": "상세 기록",
      "prog.panel.bests": "개인 최고 기록 · 실제 기록",
      "prog.panel.best": "{kg} kg · {n}회",
      "prog.viewErr": "수련 계획을 표시할 수 없습니다."
    } /* /i18n-ko */;
    function I18() { return root.DT_I18N || null; }
    function fillKo(s, p) { return p ? s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] === undefined || p[k] === null ? m : String(p[k]); }) : s; }
    function tr(k, p) { var I = I18(); if (I && I.has(k)) return I.t(k, p); return KO[k] === undefined ? k : fillKo(KO[k], p); }
    function trd(k, ko, p) { var I = I18(); return I && I.has(k) ? I.t(k, p) : fillKo(ko, p); }
    function nm(v) { var I = I18(); return I ? I.num(v) : String(v); }
    function dy(d, o) { var I = I18(); return I ? I.date(d, o) : d; }
    function kg(c) { var s = L.fmtKg(c); return I18() ? nm(s.replace(/,/g, "")) : s; }      // the same digits, the locale's separators
    function minutes(n) { return tr("prog.minutes", { n: nm(n) }); }
    function exName(x) { return x.key && x.key !== "other" ? trd("prog.extra." + x.key, x.name) : x.name; }   // 기타: the player's own name
    function stageLabel(g) { return g ? trd("prog.stage." + g.kind, g.label) : ""; }
    var DEMO_NOTE = function () { return tr("prog.demoNote"); };
    // module memory (survives a redraw of the app, not a reload; saved data never depends on it)
    var ui = { result: {}, open: {}, draft: {} };

    function lvOf(ctx) { var n = Math.floor(Number(ctx.level())); return isFinite(n) && n >= 1 ? n : 1; }
    function meta(ctx, extra) {
      var m = { day: null, at: null, level: lvOf(ctx) };
      try { m.day = ctx.today(); } catch (e) { /* no day key */ }
      try { m.at = new Date(ctx.clock()).toISOString(); } catch (e) { /* no clock */ }
      return Object.assign(m, extra || {});
    }
    function state(ctx) {
      var raw = ctx.load(L.KEY), lv = lvOf(ctx), r = L.normalize(raw, lv), s = r.state;
      if (r.bad) ctx.log("error", "수련 진행 기록을 읽을 수 없어 새로 시작합니다", raw);
      if (r.fresh) { ctx.save(L.KEY, s); ctx.log("progress", "수련 진행 기록 시작 · 기준 레벨 " + lv + " · 계획 v1 (걷기/달리기 15분)", null); }
      var s2 = L.syncLevel(s, lv);
      if (s2 !== s) { ctx.save(L.KEY, s2); ctx.log("progress", "레벨이 기준보다 낮아 기준 레벨을 " + lv + "로 맞춤", null); }
      return s2;
    }
    function put(ctx, n) {
      if (ctx.save(L.KEY, n) === false) { ctx.toast("warn", tr("prog.saveFail")); return false; }
      return true;
    }
    function guard(ctx, fn) {
      return function () {
        try { fn.apply(this, arguments); }
        catch (e) {
          ctx.log("error", "수련 창 오류: " + (e && e.message), null);
          ctx.toast("warn", tr("prog.cannot", { msg: e && e.message }));
          try { ctx.render(); } catch (e2) { /* nothing more to do */ }
        }
      };
    }
    function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
    function stageNote(level) { return tr("prog.stageNote", { lv: level, label: stageLabel(L.stageOf(level)), note: DEMO_NOTE() }); }
    function shortDay(day) { return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? (I18() ? dy(day, { month: "2-digit", day: "2-digit" }) : day.slice(5)) : ""; }

    // ---------------------------------------------------------------- host and navigation
    function fill(ctx, host, where) {
      var scr = screenFor(ctx, host, where);
      clear(host);
      if (scr) host.appendChild(scr);
      return !!scr;
    }
    function show(ctx, host, where) { if (!fill(ctx, host, where)) ctx.render(); }
    // pending: the next window or the app; view: the whole app redraws (plan-dependent screens refresh)
    function done(ctx, host, where) { if (where === "view") ctx.render(); else show(ctx, host, where); }

    function screenFor(ctx, host, where) {
      var st = state(ctx), lv = lvOf(ctx), o = { where: where, host: host };
      var res = ui.result[where];
      if (res) { var w = resultWin(ctx, st, res, o); if (w) return w; ui.result[where] = null; }
      if (where === "pending") {
        var d = L.decide(st, lv);
        if (!d) return null;
        if (d.screen === "levelup") return levelUpWin(ctx, st, d, o);
        return stageWin(ctx, st, d.stage, o);
      }
      var op = ui.open.view;
      if (op && op.kind === "record" && lv >= 20) return recordWin(ctx, st, o);
      if (op && op.kind === "expand" && lv >= 5) return planWin(ctx, st, Object.assign(o, { kind: "expand" }));
      ui.open.view = null;
      return panel(ctx, st, lv, o);
    }

    function win(ctx, cap, kids, cls) {
      return ctx.el("section", { class: "sys-win p-win" + (cls ? " " + cls : ""), "aria-label": "SYSTEM · " + cap },
        [ctx.el("div", { class: "sys-cap sys-center", text: "SYSTEM · " + cap }), ctx.el("hr", { class: "sys-hr" })].concat(kids));
    }
    function primary(ctx, text, fn) { return ctx.el("button", { type: "button", class: "sys-primary", text: text, onclick: guard(ctx, fn) }); }
    function secondary(ctx, text, fn) { return ctx.el("button", { type: "button", class: "sys-btn p-wide", text: text, onclick: guard(ctx, fn) }); }
    function row(ctx, left, right, cls) {
      return ctx.el("div", { class: "p-row" + (cls ? " " + cls : "") }, [typeof left === "string" ? ctx.el("span", { text: left }) : left,
        typeof right === "string" ? ctx.el("span", { text: right }) : right]);
    }
    function select(ctx, options, value, label, onPick, disabled) {
      var opts = options.indexOf(value) >= 0 ? options : [value].concat(options);
      var s = ctx.el("select", { class: "p-sel", "aria-label": label });
      opts.forEach(function (v) { var op = ctx.el("option", { value: String(v), text: String(v) }); if (v === value) op.selected = true; s.appendChild(op); });
      s.addEventListener("change", guard(ctx, function () { onPick(Number(s.value)); }));
      if (disabled) s.disabled = true;
      return s;
    }

    // ---------------------------------------------------------------- LEVEL UP (prototype 6, v3 12.3 / 12.7)
    function levelUpWin(ctx, st, d, o) {
      var E = ctx.el, kids = [E("h1", { class: "sys-title blue p-lv", text: "Lv. " + d.from + " → Lv. " + d.to }),
                              E("p", { class: "sys-center", text: tr("prog.t.levelUp") })];
      function ack(next) {
        return function () {
          var n = L.ackLevelUp(state(ctx), d.to);
          if (!put(ctx, n)) return;
          ctx.log("progress", "레벨업 확인 Lv." + d.from + " → Lv." + d.to + (d.due.length ? " · 수련 조건 Lv." + d.due.join(", Lv.") : ""), { from: d.from, to: d.to, due: d.due });
          next();
        };
      }
      if (d.due.length) {
        kids.push(E("p", { class: "gold", text: tr("prog.t.lu1") }), E("p", { text: tr("prog.t.lu2") }),
          E("p", { class: "sys-muted", text: tr("prog.newStages", { list: d.due.map(function (l) { return "Lv. " + l + " " + stageLabel(L.stageOf(l)); }).join(" · "), note: DEMO_NOTE() }) }),
          primary(ctx, tr("prog.expand"), ack(function () { show(ctx, o.host, o.where); })));
      } else {
        kids.push(primary(ctx, tr("prog.ok"), ack(function () { show(ctx, o.host, o.where); })));
      }
      return win(ctx, "LEVEL UP", kids, "p-up");
    }

    function stageWin(ctx, st, level, o) {
      var g = L.stageOf(level);
      o.stage = level;
      if (g.kind === "expand" || g.kind === "time") { o.kind = g.kind; return planWin(ctx, st, o); }
      if (g.kind === "distance") return distanceWin(ctx, st, o);
      return recordWin(ctx, st, o);
    }

    // ---------------------------------------------------------------- QUEST UPDATE (prototype 7, v3 12.3)
    // o: {where, host, kind "expand" | "time", stage (level or undefined), locked {plan, prev} for the accepted view}
    function draftOf(src, base) {
      var d = { base: base, x: {} };
      L.EXTRAS.forEach(function (x) {
        var e = null;
        src.extras.forEach(function (y) { if (y.key === x.key || (!y.key && y.name === x.name)) e = y; });
        d.x[x.key] = { on: !!e, min: e ? e.minutes : L.EXTRA_DEFAULT, name: e && x.key === "other" ? e.name : "" };
      });
      return d;
    }
    function inputOf(d, cur, kind) {
      if (kind === "time") return { base: d.base, extras: cur.extras.map(function (e) { return { key: e.key, minutes: e.minutes, name: e.name }; }) };
      return { base: d.base, extras: L.EXTRAS.filter(function (x) { return d.x[x.key].on; }).map(function (x) {
        return { key: x.key, minutes: d.x[x.key].min, name: d.x[x.key].name };
      }) };
    }
    function planWin(ctx, st, o) {
      var E = ctx.el, locked = o.locked || null, cur = locked ? locked.prev : L.currentPlan(st), dk = o.where + ":" + o.kind;
      var d = locked ? draftOf(locked.plan, locked.plan.base) : (ui.draft[dk] || (ui.draft[dk] = draftOf(cur, L.defaultBase(cur.base))));
      var kids = [E("h1", { class: "sys-title", text: tr("prog.t.upTitle") }),
                  E("p", { class: "sys-center" }, o.kind === "time" ? [tr("prog.t.en1"), E("br"), tr("prog.t.en2")] : [tr("prog.t.up1"), E("br"), tr("prog.t.up2")])];
      if (o.stage) kids.push(E("p", { class: "sys-muted sys-center", text: stageNote(o.stage) }));
      kids.push(E("hr", { class: "sys-hr" }), E("div", { class: "sys-cap", text: tr("prog.baseCap") }));
      kids.push(E("div", { class: "p-row" }, [
        E("span", {}, [tr("prog.walkRun"), E("br"), E("small", { class: "sys-muted", text: tr("prog.was", { n: nm(cur.base) }) })]),
        E("span", { class: "p-arrow", text: "→" }),
        E("span", { class: "p-pick" }, [select(ctx, L.BASE_OPTIONS, d.base, tr("prog.baseAria"), function (v) { d.base = v; refresh(); }, !!locked), " " + tr("prog.min")])]));
      if (o.kind === "expand") {
        kids.push(E("hr", { class: "sys-hr" }), E("div", { class: "sys-cap", text: tr("prog.extraCap") }));
        L.EXTRAS.forEach(function (x) { kids.push(tile(x)); });
      } else {
        var keep = (locked ? locked.plan : cur).extras;
        if (keep.length) {
          kids.push(E("hr", { class: "sys-hr" }), E("div", { class: "sys-cap", text: tr("prog.extraKept") }));
          keep.forEach(function (e) { kids.push(row(ctx, exName(e), minutes(e.minutes), "sys-muted")); });
        }
      }
      var total = E("b", { class: "sys-big blue" });
      kids.push(E("hr", { class: "sys-hr" }), row(ctx, tr("prog.total"), total));
      var warn = E("p", { class: "p-warn", role: "status" });
      var accept = null;
      if (locked) {
        kids.push(E("hr", { class: "sys-hr" }), E("h2", { class: "sys-sub blue p-glow", text: "QUEST UPDATED" }),
          E("p", { class: "sys-center", text: tr("prog.t.upd1") }), E("p", { class: "sys-center", text: tr("prog.t.upd2") }),
          E("p", { class: "sys-muted sys-center", text: tr("prog.planFixed", { v: locked.plan.version, old: "v1" + (locked.plan.version > 2 ? "~v" + (locked.plan.version - 1) : "") }) }),
          primary(ctx, tr("prog.ok"), function () { ui.result[o.where] = null; ui.open[o.where] = null; done(ctx, o.host, o.where); }));
      } else {
        accept = primary(ctx, tr("prog.accept"), function () {
          var now = state(ctx), m = meta(ctx, { stage: o.stage || null }), inp = inputOf(d, L.currentPlan(now), o.kind);
          if (L.checkPlan(now, inp).error) { refresh(); return; }
          var n = L.acceptPlan(now, inp, m);
          if (o.stage) n = L.finishStage(n, o.stage, "accepted", m);
          if (!put(ctx, n)) return;
          var p = L.currentPlan(n);
          ctx.log("progress", "수련 계획 v" + p.version + " 확정 · 총 " + L.planTotal(p) + "분", p);
          delete ui.draft[dk];
          ui.result[o.where] = { kind: "updated", planKind: o.kind, version: p.version, stage: o.stage || null };
          show(ctx, o.host, o.where);
        });
        kids.push(warn, accept, secondary(ctx, tr("prog.keep"), function () {
          if (o.stage) {
            if (!put(ctx, L.finishStage(state(ctx), o.stage, "kept", meta(ctx)))) return;
            ctx.log("progress", "수련 조건 Lv." + o.stage + ": 기존 수련 유지", null);
          }
          delete ui.draft[dk]; ui.open[o.where] = null;
          done(ctx, o.host, o.where);
        }));
      }
      function tile(x) {
        var xd = d.x[x.key], detail = E("div", { class: "p-detail" }), box = E("div", { class: "sys-tile p-tile" + (xd.on ? " on" : "") });
        var chk = E("input", { type: "checkbox", class: "p-chk" });
        chk.checked = xd.on;
        if (locked) chk.disabled = true;
        chk.addEventListener("change", guard(ctx, function () {
          xd.on = !!chk.checked; detail.hidden = !xd.on; box.className = "sys-tile p-tile" + (xd.on ? " on" : ""); refresh();
        }));
        if (x.key === "other") {
          var txt = E("input", { type: "text", class: "p-text", placeholder: tr("prog.otherPh"), maxlength: String(L.OTHER_MAX), "aria-label": tr("prog.otherAria") });
          txt.value = xd.name || "";
          if (locked) txt.disabled = true;
          txt.addEventListener("input", guard(ctx, function () { xd.name = txt.value; refresh(); }));
          detail.appendChild(txt);
        }
        detail.appendChild(row(ctx, tr("prog.time"), E("span", { class: "p-pick" }, [select(ctx, L.EXTRA_OPTIONS, xd.min, tr("prog.extraAria", { name: exName(x) }), function (v) { xd.min = v; refresh(); }, !!locked), " " + tr("prog.min")])));
        detail.hidden = !xd.on;                                  // time select only under a checked item (v3 12.3)
        box.appendChild(E("label", { class: "p-chklabel" }, [chk, E("span", { text: exName(x) })]));
        box.appendChild(detail);
        return box;
      }
      function refresh() {
        var inp = inputOf(d, cur, o.kind);
        total.textContent = minutes(L.planTotal(inp));
        if (!accept) return;
        var err = L.checkPlan(st, inp).error;
        accept.disabled = !!err;                                  // 기타 without a name -> disabled (prototype 7)
        warn.textContent = err === "PLAN_OTHER_NAME" ? tr("prog.err.otherName") : err === "PLAN_OTHER_LONG" ? tr("prog.err.otherLong", { n: L.OTHER_MAX }) : err ? tr("prog.err.input") : "";
      }
      refresh();
      return win(ctx, "QUEST UPDATE", kids);
    }

    // ---------------------------------------------------------------- distance / count (v3 12.4 example level 15; information only)
    function distanceWin(ctx, st, o) {
      var E = ctx.el;
      return win(ctx, "ADVANCED TRAINING", [
        E("h1", { class: "sys-title", text: tr("prog.dist.title") }),
        E("p", { class: "sys-center", text: tr("prog.t.opened") }),
        row(ctx, tr("prog.dist.run"), tr("prog.dist.runTo")), row(ctx, tr("prog.dist.swim"), tr("prog.dist.swimTo")),
        E("p", { class: "sys-muted", text: tr("prog.dist.note", { stage: stageNote(15) }) }),
        primary(ctx, tr("prog.ok"), function () {
          if (o.stage) {
            if (!put(ctx, L.finishStage(state(ctx), o.stage, "seen", meta(ctx)))) return;
            ctx.log("progress", "수련 조건 Lv." + o.stage + " 거리/횟수 안내 확인", null);
          }
          done(ctx, o.host, o.where);
        })]);
    }

    // ---------------------------------------------------------------- ADVANCED TRAINING (prototype 8, v3 12.4)
    function numField(ctx, label, value, step, min, mode, onValue) {
      var inp = ctx.el("input", { type: "number", class: "p-num", step: step, min: min, inputmode: mode, "aria-label": label });
      inp.value = value;
      inp.addEventListener("input", guard(ctx, function () { onValue(inp.value); }));
      return ctx.el("label", { class: "p-field" }, [ctx.el("span", { text: label }), inp]);
    }
    function recordWin(ctx, st, o) {
      var E = ctx.el, dk = o.where + ":record", stage = o.stage || null;
      var d = ui.draft[dk] || (ui.draft[dk] = { name: "", rows: [{ w: "", r: "", s: "" }] });
      var listId = "p-ex-list-" + o.where;
      var names = L.bests(st.records).map(function (b) { return b.name; });
      var nameIn = E("input", { type: "text", class: "p-text", maxlength: String(L.NAME_MAX), placeholder: tr("prog.rec.namePh"), list: listId, "aria-label": tr("prog.rec.name") });
      nameIn.value = d.name;
      nameIn.addEventListener("input", guard(ctx, function () { d.name = nameIn.value; refresh(); }));
      var rowsBox = E("div", { class: "p-sets" });
      var addBtn = E("button", { type: "button", class: "sys-btn p-mini", text: tr("prog.rec.addRow") });
      addBtn.addEventListener("click", guard(ctx, function () { if (d.rows.length < L.MAX_ROWS) d.rows.push({ w: "", r: "", s: "" }); drawRows(); refresh(); }));
      var vol = E("div", { class: "sys-big blue" }), formula = E("div", { class: "sys-muted" }), cmp = E("div", { class: "p-cmp" });
      var warn = E("p", { class: "p-warn", role: "status" });
      var save = primary(ctx, stage ? tr("prog.accept") : tr("prog.rec.save"), function () {
        var m = meta(ctx), r = L.addRecord(state(ctx), { name: d.name, rows: d.rows }, m), n = r.state;
        if (stage) n = L.finishStage(n, stage, "recorded", m);
        if (!put(ctx, n)) return;
        ctx.log("progress", "상세 기록 저장: " + r.record.exercise + " 총 수련 중량 " + L.fmtKg(r.record.volume_c) + " kg", r.record);
        delete ui.draft[dk];
        if (r.limitBreak) {
          ctx.log("progress", "한계 돌파: " + r.record.exercise + " " + L.fmtKg(r.prevBestC) + " kg → " + L.fmtKg(r.record.volume_c) + " kg", { id: r.record.id, prevC: r.prevBestC, newC: r.record.volume_c });
          ui.result[o.where] = { kind: "limit", id: r.record.id, prevC: r.prevBestC };
          show(ctx, o.host, o.where);
        } else {
          ctx.toast("confirm", tr("prog.rec.saved", { name: r.record.exercise, kg: kg(r.record.volume_c) }));
          ui.open[o.where] = null;
          done(ctx, o.host, o.where);
        }
      });
      var close = secondary(ctx, stage ? tr("prog.rec.later") : tr("prog.rec.close"), function () {
        if (stage) {
          if (!put(ctx, L.finishStage(state(ctx), stage, "later", meta(ctx)))) return;
          ctx.log("progress", "수련 조건 Lv." + stage + ": 상세 기록은 나중에", null);
        }
        delete ui.draft[dk]; ui.open[o.where] = null;
        done(ctx, o.host, o.where);
      });
      function drawRows() {
        clear(rowsBox);
        d.rows.forEach(function (r, i) {
          rowsBox.appendChild(E("div", { class: "p-fields" }, [
            numField(ctx, tr("prog.rec.weight"), r.w, "0.01", "0", "decimal", function (v) { r.w = v; refresh(); }),
            numField(ctx, tr("prog.rec.reps"), r.r, "1", "1", "numeric", function (v) { r.r = v; refresh(); }),
            numField(ctx, tr("prog.rec.sets"), r.s, "1", "1", "numeric", function (v) { r.s = v; refresh(); })]));
          if (d.rows.length > 1) {
            var del = E("button", { type: "button", class: "sys-btn p-mini", text: tr("prog.rec.delRow") });
            del.addEventListener("click", guard(ctx, function () { d.rows.splice(i, 1); drawRows(); refresh(); }));
            rowsBox.appendChild(del);
          }
        });
        addBtn.hidden = d.rows.length >= L.MAX_ROWS;
      }
      function refresh() {
        var chk = L.checkRecord({ name: d.name, rows: d.rows }), vc = L.recordVolumeC(d.rows), key = L.exerciseKey(d.name);
        vol.textContent = (vc === null ? "—" : kg(vc)) + " kg";
        formula.textContent = tr("prog.rec.formula") + (d.rows.length > 1 ? tr("prog.rec.formulaSum") : "");
        clear(cmp);
        if (key) {
          var prev = L.latestOf(st.records, key), best = L.bestC(st.records, key);
          if (prev) {
            var pc = L.recordVolumeC(prev.rows), pt = vc !== null ? L.percentText(vc, pc) : null;
            cmp.appendChild(E("div", { class: "sys-muted", text: tr("prog.rec.prev", { kg: kg(pc) }) + (prev.day ? " (" + dy(prev.day) + ")" : "") }));
            if (pt) cmp.appendChild(E("div", { class: vc > pc ? "green" : "sys-muted", text: tr("prog.rec.vsPrev", { pct: pt.replace(/\d+(\.\d+)?/, function (x) { return nm(x); }) }) }));
            if (best !== null && best !== pc) cmp.appendChild(E("div", { class: "sys-muted", text: tr("prog.rec.best", { kg: kg(best) }) }));
          } else cmp.appendChild(E("div", { class: "sys-muted", text: tr("prog.rec.first") }));
        }
        save.disabled = !!chk.error;
        var rowBad = d.rows.some(function (r) { return (String(r.w) !== "" || String(r.r) !== "" || String(r.s) !== "") && L.rowVolumeC(r) === null; });
        warn.textContent = chk.error === "REC_NAME_LONG" ? tr("prog.rec.nameLong", { n: L.NAME_MAX }) :
          rowBad ? tr("prog.rec.rowBad") : "";
      }
      drawRows();
      refresh();
      var kids = [E("h1", { class: "sys-title", text: tr("prog.t.advTitle") }), E("p", {}, [tr("prog.t.adv1"), E("br"), tr("prog.t.adv2")])];
      if (stage) kids.push(E("p", { class: "sys-muted sys-center", text: stageNote(stage) }));
      kids.push(E("label", { class: "p-field" }, [E("span", { text: tr("prog.rec.name") }), nameIn]),
        E("datalist", { id: listId }, names.map(function (n) { return E("option", { value: n }); })),
        rowsBox, addBtn, E("hr", { class: "sys-hr" }), E("div", { class: "sys-cap", text: tr("prog.rec.totalCap") }), vol, formula, cmp,
        E("p", { class: "sys-muted", text: tr("prog.rec.note") }),
        warn, save, close);
      return win(ctx, "ADVANCED TRAINING", kids);
    }

    // ---------------------------------------------------------------- LIMIT BREAK (prototype 9, v3 12.4)
    function svgEl(tag, attrs) {
      var e = doc.createElementNS(SVG_NS, tag);
      Object.keys(attrs).forEach(function (k) { e.setAttribute(k, String(attrs[k])); });
      return e;
    }
    // line chart of this 종목's real saved records only (v3 12.4: example data is never shown as measured)
    function chart(hist, title) {
      var X0 = 52, X1 = 286, Y0 = 105, Y1 = 14, vals = hist.map(function (h) { return h.volumeC; });
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), n = hist.length;
      var svg = svgEl("svg", { viewBox: "0 0 300 130", class: "p-chart", role: "img",
        "aria-label": title + ": " + hist.map(function (h) { return kg(h.volumeC) + " kg"; }).join(", ") });
      svg.appendChild(svgEl("path", { d: "M" + X0 + " " + (Y1 - 4) + " V" + Y0 + " H290", stroke: "#52657d", fill: "none" }));
      var pts = hist.map(function (h, i) {
        var x = n === 1 ? (X0 + X1) / 2 : X0 + (X1 - X0) * i / (n - 1);
        var y = hi === lo ? (Y0 + Y1) / 2 : Y0 - (Y0 - Y1) * (h.volumeC - lo) / (hi - lo);
        return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
      });
      svg.appendChild(svgEl("polyline", { points: pts.map(function (p) { return p[0] + "," + p[1]; }).join(" "), stroke: "#8acaff", "stroke-width": 3, fill: "none", "stroke-linejoin": "round", class: "p-line" }));
      if (n <= 40) pts.forEach(function (p, i) {
        var last = i === n - 1;
        svg.appendChild(svgEl("circle", { cx: p[0], cy: p[1], r: last ? 4.5 : 3, fill: last ? "#e5bc55" : "#8acaff" }));
      });
      function label(x, y, text, anchor) { var t = svgEl("text", { x: x, y: y, fill: "#91a7bd", "font-size": 10, "text-anchor": anchor }); t.textContent = text; svg.appendChild(t); }
      label(X0 - 4, Y1 + 3, kg(hi), "end");
      if (hi !== lo) label(X0 - 4, Y0, kg(lo), "end");
      label(X0, 124, shortDay(hist[0].day) || tr("prog.chart.nth", { n: 1 }), "start");
      label(290, 124, shortDay(hist[n - 1].day) || tr("prog.chart.nth", { n: n }), "end");
      return svg;
    }
    function resultWin(ctx, st, res, o) {
      var E = ctx.el;
      if (res.kind === "updated") {
        var plan = null, prev = null;
        st.plans.forEach(function (p) { if (p.version === res.version) plan = p; if (p.version === res.version - 1) prev = p; });
        if (!plan || !prev) return null;
        return planWin(ctx, st, { where: o.where, host: o.host, kind: res.planKind, stage: res.stage, locked: { plan: plan, prev: prev } });
      }
      if (res.kind === "limit") {
        var rec = null;
        st.records.forEach(function (r) { if (r.id === res.id) rec = r; });
        if (!rec) return null;
        var hist = L.historyOf(st.records, rec.key), newC = L.recordVolumeC(rec.rows);
        return win(ctx, "LIMIT BREAK", [
          E("h1", { class: "sys-title gold p-flash", text: tr("prog.t.lb1") }),
          E("p", { class: "sys-cap sys-center", text: "PERSONAL RECORD" }),
          E("h2", { class: "sys-sub" }, [kg(res.prevC) + " kg → ", E("span", { class: "gold sys-big", text: kg(newC) + " kg" })]),
          E("p", { class: "sys-muted sys-center", text: tr("prog.lb.total", { name: rec.exercise }) }),
          E("p", { class: "sys-center", text: tr("prog.t.lb2") }),
          E("hr", { class: "sys-hr" }),
          E("b", { text: tr("prog.lb.history", { name: rec.exercise }) }),
          chart(hist, tr("prog.lb.history", { name: rec.exercise })),
          E("p", { class: "sys-muted", text: tr("prog.lb.note", { n: hist.length }) }),
          primary(ctx, tr("prog.ok"), function () { ui.result[o.where] = null; ui.open[o.where] = null; done(ctx, o.host, o.where); })
        ], "p-limit");
      }
      return null;
    }

    // ---------------------------------------------------------------- training plan panel (status tab)
    function panel(ctx, st, lv, o) {
      var E = ctx.el, p = L.currentPlan(st), kids = [E("h2", { class: "sys-sub", text: tr("prog.panel.plan", { v: p.version }) })];
      kids.push(row(ctx, tr("prog.walkRun"), minutes(p.base)));
      p.extras.forEach(function (e) { kids.push(row(ctx, exName(e), minutes(e.minutes))); });
      kids.push(row(ctx, tr("prog.total"), E("b", { class: "blue p-strong", text: minutes(L.planTotal(p)) })));
      kids.push(E("p", { class: "sys-muted", text: p.day ? tr("prog.panel.fixed", { day: dy(p.day) }) + (p.level ? " · Lv. " + p.level : "") : tr("prog.panel.base") }));
      if (st.plans.length > 1) {
        var old = E("details", { class: "p-old" }, [E("summary", { text: tr("prog.panel.old", { n: st.plans.length - 1 }) })]);
        st.plans.slice(0, -1).reverse().forEach(function (q) {
          old.appendChild(E("div", { class: "sys-muted p-oldrow", text: tr("prog.panel.oldRow", { v: q.version, base: nm(q.base),
            extras: q.extras.map(function (e) { return tr("prog.panel.oldExtra", { name: exName(e), m: nm(e.minutes) }); }).join(""), total: nm(L.planTotal(q)) }) +
            (q.day ? " · " + dy(q.day) : "") }));
        });
        kids.push(old);
      }
      kids.push(E("hr", { class: "sys-hr" }), E("div", { class: "sys-cap", text: tr("prog.panel.stages") }));
      L.STAGES.forEach(function (g) {
        var on = lv >= g.level;
        kids.push(row(ctx, "Lv. " + g.level + " " + stageLabel(g), E("span", { class: on ? "green" : "sys-muted", text: on ? tr("prog.panel.open") : tr("prog.panel.locked") })));
      });
      kids.push(E("p", { class: "sys-muted", text: tr("prog.panel.levels", { note: DEMO_NOTE() }) }));
      if (lv >= 5) kids.push(primary(ctx, tr("prog.expand"), function () { ui.open.view = { kind: "expand" }; show(ctx, o.host, o.where); }));
      if (lv >= 20) kids.push(secondary(ctx, tr("prog.panel.record"), function () { ui.open.view = { kind: "record" }; show(ctx, o.host, o.where); }));
      var b = L.bests(st.records);
      if (b.length) {
        kids.push(E("hr", { class: "sys-hr" }), E("div", { class: "sys-cap", text: tr("prog.panel.bests") }));
        b.forEach(function (x) { kids.push(row(ctx, x.name, tr("prog.panel.best", { kg: kg(x.bestC), n: x.count }))); });
      }
      return win(ctx, "TRAINING PLAN", kids);
    }

    // ---------------------------------------------------------------- public
    return {
      // a window to show before the quest window, or null (never throws: an error is logged and null returned)
      pending: function (ctx) {
        try { var host = ctx.el("div", { class: "p-host" }); return fill(ctx, host, "pending") ? host : null; }
        catch (e) { try { ctx.log("error", "수련 창 오류(pending): " + (e && e.message), null); } catch (e2) { /* ignore */ } return null; }
      },
      // the training plan panel (status tab); opens the expansion / detailed record windows in place
      view: function (ctx) {
        try { var host = ctx.el("div", { class: "p-host" }); fill(ctx, host, "view"); return host; }
        catch (e) { try { ctx.log("error", "수련 창 오류(view): " + (e && e.message), null); } catch (e2) { /* ignore */ }
                    return ctx.el("p", { class: "p-warn", text: tr("prog.viewErr") }); }
      },
      // {version, exercise: {base, extras: [{name, minutes}], total}} of the current plan
      planOf: function (ctx) {
        try { return L.planView(L.currentPlan(state(ctx))); } catch (e) { return L.planView(L.initial(1).plans[0]); }
      },
      // saved detailed records (copies), oldest first
      records: function (ctx) { try { return L.clone(state(ctx).records); } catch (e) { return []; } }
    };
  })(LOGIC, root.document);
})(this);
