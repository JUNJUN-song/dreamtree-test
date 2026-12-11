// Quest tab (decision 141): the day's quests as RPG "SYSTEM" quest windows, after the v3 spec (sections 4, 5, 7, 12.2,
// 12.5, 12.6, 12.7) and the 12-screen prototype (screens 3-5). One system window at a time, a compact quest list below.
//   NEW QUEST -> QUEST IN PROGRESS -> QUEST CLEAR -> REWARD ACQUIRED -> the next arriving quest; when every quest of
//   the day is finished: SYSTEM · DAILY QUEST with the day's summary.
// Every ledger write goes through ctx.record, once per status change: complete -> "complete", "목표에 못 미쳤지만
// 마치기" -> "attempt", rest -> "rest". Claiming a reward never writes (v3 4, 12.2: the growth is kept when the quest is
// done, the reward screen does not count it again). The growth shown is what the ledger preview changed (after - before)
// at the moment of recording; it is stored with the quest's state, so later screens show the same numbers.
// No rule or formula of its own: amounts come from the demo table (ctx.cfg.table, decision 139), the ledger preview and
// growth.js (exercise synergy). Player text is set through textContent only (ctx.el "text").
// DT_QUEST_LOGIC is the pure state machine (no DOM; module.exports in Node, tested by tests/check_quest_logic.js).
// Languages (master spec 17): the windows show every text through tr() / trd() (app/i18n.js). TEXTS stay the Korean
// source (v3 verbatim); the other locales carry them as qt.* keys in data/i18n/<code>.json (tests/check_i18n.js).
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api.logic;
    Object.defineProperty(module.exports, "_ui", { value: api.ui });      // for the Node screen check only
  } else { root.DT_QUEST_LOGIC = api.logic; root.DT_QUEST_UI = api.ui; }
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  // ---------------------------------------------------------------- texts (same content as data/demo/quest_texts_v1.json)
  var TEXTS = {
    "version": "quest_texts_v1",
    "status": "퀘스트 창 문구(결정 141). draft:false 항목의 문장은 v3 명세(DreamTree_Quest_Growth_UI_Handoff_KO_v3) 12.2·12.5·12.6·12.7 원문 그대로이고, draft:true 항목과 draftParts에 적힌 부분은 같은 문체의 초안(시험용)이다. 목표 수치는 v3 예시(운동 15분)이며, 운동 목표는 수련 계획(DT_PROGRESSION)이 있으면 그 값을 따른다. app/quest_ui.js에 같은 내용이 들어 있다(tests/check_quest_logic.js가 같은지 확인).",
    "quests": {
      "M01": { "title": "잠자리 정비", "lines": ["하루의 첫 행동이 하루 전체의 질서를 만듭니다.", "잠자리를 정돈하십시오."], "task": "침구 정리하기", "target": { "n": 1, "unit": "회" }, "draft": true },
      "M02": { "title": "아침 방어 준비", "lines": ["밤사이 입안에 쌓인 세균은 몸을 약하게 만듭니다.", "양치로 몸을 지키십시오."], "task": "아침 양치하기", "target": { "n": 1, "unit": "회" }, "draft": true },
      "M03": { "title": "정신 각성", "lines": ["흐린 정신으로는 다가오는 위협을 알아챌 수 없습니다.", "얼굴을 씻고 정신을 깨우십시오."], "task": "세수하기", "target": { "n": 1, "unit": "회" }, "draft": true },
      "M04": { "title": "기초 신체 단련", "lines": ["다가올 위협에 대비해야 합니다.", "지속적인 움직임은 강한 육체의 기본입니다."], "task": "걷기 또는 달리기", "target": { "n": 15, "unit": "분" }, "draft": false,
               "src": "v3 12.2 (제목·문장·과제·15분). reasons는 v3 12.5의 능력치별 이유(v3의 '의지'는 결정 123 명칭 정정 뒤 절제력 WIL)",
               "reasons": { "STR": "근육에 성장 자극을 주었습니다.", "END": "지속적인 움직임으로 활동 능력을 단련했습니다.", "WIL": "정해진 목표를 수행했습니다.", "CHA": "신체 관리가 체형과 자세 개선에 도움이 됩니다.", "SEF": "자신과의 약속을 지키며 성취 경험을 쌓았습니다." } },
      "M05": { "title": "생활 공간 정비", "lines": ["혼란스러운 환경은 판단과 행동을 방해합니다.", "생활 공간을 정비하십시오."], "task": "주변 정리·청소하기", "target": { "n": 1, "unit": "회" }, "draft": false,
               "src": "v3 12.6 청소 (문장)", "draftParts": ["title", "task"] },
      "M06": { "title": "에너지 보급", "lines": ["연료가 없는 육체는 움직일 수 없습니다.", "제때 식사하여 에너지를 보충하십시오."], "task": "식사하기", "target": { "n": 1, "unit": "회" }, "draft": true },
      "M07": { "title": "육체 정화", "lines": ["쌓인 땀과 먼지는 회복을 늦춥니다.", "몸을 씻고 회복을 준비하십시오."], "task": "샤워하기", "target": { "n": 1, "unit": "회" }, "draft": true },
      "M08": { "title": "야간 방어 준비", "lines": ["잠든 동안에도 몸은 스스로를 지켜야 합니다.", "잠들기 전 양치로 방어를 마치십시오."], "task": "저녁 양치하기", "target": { "n": 1, "unit": "회" }, "draft": true },
      "M09": { "title": "오늘의 기록 점검", "lines": ["돌아보지 않은 경험은 힘이 되지 않습니다.", "오늘 한 일을 돌아보십시오."], "task": "하루 돌아보기", "target": { "n": 1, "unit": "회" }, "draft": true },
      "M10": { "title": "회복 시간 확보", "lines": ["회복되지 않은 육체는 한계를 돌파할 수 없습니다.", "회복 시간을 확보하십시오."], "task": "충분히 자기", "target": { "n": 1, "unit": "회" }, "draft": false,
               "src": "v3 12.6 수면 (문장)", "draftParts": ["title", "task"] }
    },
    "free": {
      "lines": ["스스로 세운 목표는 가장 확실한 성장 경로입니다.", "정한 수련을 수행하십시오."], "draft": true,
      "byStat": {
        "INT": ["알지 못하는 위협에는 대응할 수 없습니다.", "지식을 확보하십시오."],
        "STR": ["다가올 위협에 대비해야 합니다.", "지속적인 움직임은 강한 육체의 기본입니다."],
        "END": ["다가올 위협에 대비해야 합니다.", "지속적인 움직임은 강한 육체의 기본입니다."],
        "EMP": ["당신의 힘은 다른 사람의 생존에도 영향을 미칩니다.", "도움이 필요한 사람을 지원하십시오."],
        "REC": ["회복되지 않은 육체는 한계를 돌파할 수 없습니다.", "회복 시간을 확보하십시오."]
      },
      "byStatSrc": "문장은 v3 12.2·12.6 원문(지식, 운동, 도움, 수면). 첫 번째 연결 능력치로 문장을 고르는 대응은 초안"
    },
    "emergency": { "prefix": "[돌발]", "lines": ["위기는 예고 없이 찾아옵니다.", "평소보다 어려운 수련으로 대응 능력을 증명하십시오."], "draft": true },
    "messages": {
      "new": "새로운 성장 조건이 확인되었습니다.",
      "emergency": "예상하지 못한 위협이 감지되었습니다.",
      "fail": "목표에 도달하지 못했습니다. 재도전하십시오.",
      "rest": "회복이 필요합니다. 회복을 우선하십시오.",
      "resume": "성장 활동이 재개되었습니다.",
      "allDone": "오늘의 수련 조건을 충족했습니다.",
      "clear": "모든 수련 조건을 충족했습니다.",
      "reward": "당신의 능력치가 상승했습니다.",
      "survive": "생존에 한 걸음 더 가까워졌습니다.",
      "synergy": "성장 효율 강화",
      "synergyLines": ["신체 활동으로 다른 수련의 효율이 강화됩니다.", "강화된 육체를 활용하여 다음 수련을 진행하십시오."]
    },
    "messagesSrc": "new·emergency·fail·rest·resume·allDone: v3 12.7 / clear·reward·survive: v3 12.2 / synergy·synergyLines: v3 12.5"
  };
  var MSG = TEXTS.messages;

  // ---------------------------------------------------------------- pure logic
  var STORE_KEY = "dreamtree.v1.qstate";
  var ORDER = ["M01", "M02", "M03", "M04", "M06", "M05", "M07", "M08", "M09", "M10"];   // morning -> night
  var KEEP_DAYS = 7;
  // quest states: new (신규), prog (진행), clear (완료 기록, 보상 대기), done (보상 수령), attempt (시도), rest (휴식),
  // miss (미수행: only read back from the ledger; this tab never records it)
  var STATES = ["new", "prog", "clear", "done", "attempt", "rest", "miss"];
  var CHIP = { "new": "신규", prog: "진행", clear: "보상", done: "완료", attempt: "시도", rest: "휴식", miss: "미수행" };
  var TERMINAL = { done: true, attempt: true, rest: true, miss: true };
  var LEDGER_TO_STATE = { complete: "done", attempt: "attempt", rest: "rest", miss: "miss" };
  var RECORD_OF = { complete: "complete", attempt: "attempt", rest: "rest", miss: "miss" };     // op -> ledger status (only these write)

  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function blank() { return { s: "new", p: 0 }; }
  function isDayKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(k); }
  function keyOf(kind, id) { return kind === "mission" ? id : "Q:" + id; }

  function freeLines(stats) {
    var by = TEXTS.free.byStat;
    for (var i = 0; i < (stats || []).length; i++) if (by[stats[i]]) return by[stats[i]].slice();
    return TEXTS.free.lines.slice();
  }

  // The day's quests in arrival order: the basic missions (ORDER, then any others), then the active user quests.
  function arrivals(basicMissions, quests) {
    var byId = {}, ms = basicMissions || [];
    ms.forEach(function (m) { byId[m.id] = m; });
    var ids = ORDER.filter(function (id) { return byId[id]; })
      .concat(ms.map(function (m) { return m.id; }).filter(function (id) { return ORDER.indexOf(id) < 0; }));
    var out = ids.map(function (id) {
      var m = byId[id], t = TEXTS.quests[id] || null;
      return { key: keyOf("mission", id), kind: "mission", id: id, name: m.name, sub: "DAILY QUEST", exercise: !!m.exercise, sleep: !!m.sleep,
               title: t ? t.title : m.name, lines: t ? t.lines.slice() : TEXTS.free.lines.slice(), task: t ? t.task : m.name,
               target: t ? { n: t.target.n, unit: t.target.unit } : { n: 1, unit: "회" }, draft: t ? t.draft : true,
               reasons: t && t.reasons ? clone(t.reasons) : null, stats: null };
    });
    var qs = Object.keys(quests || {}).map(function (k) { return quests[k]; }).filter(function (q) { return q && q.active; });
    qs.sort(function (a, b) { return (a.since || 0) - (b.since || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    qs.forEach(function (q) {
      var name = String(q.name || ""), pre = TEXTS.emergency.prefix, em = name.indexOf(pre) === 0;
      var title = em ? (name.slice(pre.length).trim() || name) : name;
      out.push({ key: keyOf("quest", q.id), kind: "quest", id: q.id, name: name, sub: em ? "EMERGENCY QUEST" : "FREE QUEST",
                 exercise: false, sleep: false, title: title, lines: em ? TEXTS.emergency.lines.slice() : freeLines(q.stats),
                 task: title, target: { n: 1, unit: "회" }, draft: true, reasons: null, stats: (q.stats || []).slice() });
    });
    return out;
  }

  // Target of a quest: the exercise quest's minutes follow the training plan when one is given.
  function targetOf(item, exerciseMin) {
    if (item.exercise && item.target.unit === "분" && Number.isInteger(exerciseMin) && exerciseMin > 0) return { n: exerciseMin, unit: "분" };
    return { n: item.target.n, unit: item.target.unit };
  }
  function stepOf(target) { return target.unit === "분" ? 5 : 1; }
  // How much was done (user 2026-12-10: one left-right picker, "못했어요" at its left end):
  //   a time target: the real minutes, 0 5 10 ... up to max(120, 4 x target); a once-a-day target: 0 25 50 75 100 (percent)
  //   judged: value >= full -> complete, 0 < value < full -> attempt, 0 -> miss (recorded as "못했어요": no XP, no growth,
  //   the same day result as leaving the quest unrecorded - src/rules/xp.js). The ledger rule itself is unchanged.
  function fullOf(target) { return target.unit === "분" ? target.n : 100; }
  function maxOf(target) { return target.unit === "분" ? Math.max(120, target.n * 4) : 100; }
  function choices(target) {
    var out = [0], v;
    if (target.unit === "분") { for (v = 5; v <= maxOf(target); v += 5) out.push(v); if (out.indexOf(target.n) < 0) { out.push(target.n); out.sort(function (a, b) { return a - b; }); } }
    else out.push(25, 50, 75, 100);
    return out;
  }
  function minutes(n) { return { n: n, unit: "분" }; }
  function judgeOf(value, target) { return value >= fullOf(target) ? "complete" : value > 0 ? "attempt" : "miss"; }
  // the amount the picker starts on: the stored choice, else an earlier +5 progress, else the target itself
  function valueOf(entry, target) {
    var e = entry || {}, list = choices(target);
    if (typeof e.v === "number" && list.indexOf(e.v) >= 0) return e.v;
    if (target.unit === "분" && (e.p || 0) > 0 && list.indexOf(e.p) >= 0) return e.p;
    return fullOf(target);
  }
  function targetText(t) { return t.n + (t.unit === "분" ? "분" : "회"); }

  function entryOf(store, day, key) {
    var d = store && typeof store === "object" && store[day];
    var e = d && typeof d === "object" && d[key];
    if (!e || typeof e !== "object" || STATES.indexOf(e.s) < 0) return blank();
    return clone(e);
  }
  // Store with one entry replaced; only the last KEEP_DAYS mission days are kept. The input is not changed.
  function putEntry(store, day, key, entry) {
    var s = {};
    if (store && typeof store === "object") Object.keys(store).forEach(function (d) { if (isDayKey(d)) s[d] = store[d]; });
    s[day] = Object.assign({}, s[day] || {});
    s[day][key] = clone(entry);
    var days = Object.keys(s).sort();
    while (days.length > KEEP_DAYS) delete s[days.shift()];
    return s;
  }

  function ledgerStatusOf(pv, item) {
    if (!pv) return null;
    var rows = item.kind === "mission" ? pv.statuses : pv.quests;
    var hit = (rows || []).filter(function (x) { return x[0] === item.id; })[0];
    return hit ? hit[1] : "unrecorded";
  }

  // The ledger is the truth for what was recorded today; the local state adds what the ledger does not hold (accepted,
  // progress, reward claimed, the stored growth). A local "prog" over a recorded attempt / rest is a retry or a resumed
  // quest (the ledger keeps the last status of the day). The result is never written back here.
  function reconcile(entry, ledgerStatus) {
    var e = entry && STATES.indexOf(entry.s) >= 0 ? clone(entry) : blank(), ls = ledgerStatus || "unrecorded";
    if (ls === "complete") { if (e.s !== "clear" && e.s !== "done") { e.s = "done"; e.sync = true; } return e; }
    if (ls === "unrecorded") return e.s === "new" || e.s === "prog" ? e : blank();
    if (e.s === "prog") return e;
    var want = LEDGER_TO_STATE[ls];
    if (want && e.s !== want) { e.s = want; e.sync = true; }
    return e;
  }

  function can(e, op, target) {
    var p = e.p || 0;
    switch (op) {
      case "accept": return e.s === "new";
      case "progress": return e.s === "prog" && p < target.n;
      case "complete": return e.s === "prog" && p >= target.n;
      case "attempt": return e.s === "prog";
      case "set": return e.s === "prog";
      case "miss": return e.s === "prog";
      case "rest": return e.s === "new" || e.s === "prog";
      case "claim": return e.s === "clear";
      case "resume": return e.s === "rest" || e.s === "attempt" || e.s === "miss";
      default: return false;
    }
  }

  // growth of one record: after - before for each changed stat, exact strings {stat: {d, a}} (a = value after)
  function growthDiff(N, before, after) {
    var out = {};
    if (!before || !after || !after.stats || !before.stats) return out;
    Object.keys(after.stats).forEach(function (k) {
      if (before.stats[k] === undefined) return;
      var a = N.parse(after.stats[k]), d = a.sub(N.parse(before.stats[k]));
      if (d.cmp(N.ZERO) !== 0) out[k] = { d: N.str(d), a: N.str(a) };
    });
    return out;
  }
  // a quest recorded again the same day (attempt -> retry -> complete): its growth is the sum of its changes
  function addGrowth(N, prev, diff) {
    var out = {}, keys = Object.keys(prev || {}).concat(Object.keys(diff || {}));
    keys.forEach(function (k) {
      if (out[k]) return;
      var d = (prev && prev[k] ? N.parse(prev[k].d) : N.ZERO).add(diff && diff[k] ? N.parse(diff[k].d) : N.ZERO);
      if (d.cmp(N.ZERO) === 0) return;
      out[k] = { d: N.str(d), a: diff && diff[k] ? diff[k].a : prev[k].a };
    });
    return out;
  }
  function xpDiff(N, before, after) {
    if (!before || !after || before.xpDay === undefined || after.xpDay === undefined) return N.ZERO;
    return N.parse(after.xpDay).sub(N.parse(before.xpDay));
  }

  // exercise synergy shown with a completed record (decision 86 / 139 rule, read from the previews):
  // "self" - the exercise quest switched it on; "applied" - exercise was completed earlier today (not for sleep)
  function synergyOf(env, status, before, after) {
    if (status === "complete" && env.exercise && after && after.exercise) {
      var p = env.synergyPct(after.synergyN);
      return p === null ? null : { k: "self", n: after.synergyN, pct: p };
    }
    if (!env.exercise && !env.sleep && before && before.exercise && (status === "complete" || status === "attempt")) {
      var q = env.synergyPct(before.synergyN);
      return q === null ? null : { k: "applied", n: before.synergyN, pct: q };
    }
    return null;
  }

  // One step of a quest. env: {target, N, now, exercise, sleep, synergyPct(n) -> "x.x" | null,
  //                            record(status) -> {before, after} (may throw: then nothing changes)}
  // Returns {ok, entry (new object), recorded: ledger status written or null}. The input entry is never changed.
  function act(entry, op, env) {
    var e = clone(entry || blank()), target = env.target;
    if (STATES.indexOf(e.s) < 0) e = blank();
    if (!can(e, op, target)) return { ok: false, entry: e, recorded: null };
    var status = RECORD_OF[op] || null;
    if (op === "set") {                                   // the picker's choice: nothing is recorded, the screen state stays
      if (choices(target).indexOf(env.value) < 0) return { ok: false, entry: e, recorded: null };
      e.v = env.value;
      e.p = target.unit === "분" ? Math.min(target.n, env.value) : (env.value >= 100 ? target.n : 0);
      return { ok: true, entry: e, recorded: null };
    }
    delete e.back; delete e.sync;
    if (status) {
      var res = env.record(status) || {};
      var before = res.before || null, after = res.after || null;
      e.g = addGrowth(env.N, e.g, growthDiff(env.N, before, after));
      var xp = (e.xp ? env.N.parse(e.xp) : env.N.ZERO).add(xpDiff(env.N, before, after));
      e.xp = env.N.str(xp);
      e.at = env.now;
      e.r = status;
      var sy = synergyOf(env, status, before, after);
      if (sy) e.sy = sy; else delete e.sy;
      e.s = op === "complete" ? "clear" : op;
    } else if (op === "accept") e.s = "prog";
    else if (op === "progress") e.p = Math.min(target.n, (e.p || 0) + stepOf(target));
    else if (op === "claim") e.s = "done";
    else if (op === "resume") { e.s = "prog"; e.back = true; }
    return { ok: true, entry: e, recorded: status };
  }

  // Which quest the window shows: the one the player opened, else the first (arrival order) with a reward waiting, then
  // one in progress, then a new one. null = every quest of the day is finished.
  function focusOf(list, states, focusKey) {
    if (focusKey && states[focusKey] && list.some(function (it) { return it.key === focusKey; })) return focusKey;
    var pick = ["clear", "prog", "new"];
    for (var i = 0; i < pick.length; i++) {
      for (var j = 0; j < list.length; j++) if (states[list[j].key] && states[list[j].key].s === pick[i]) return list[j].key;
    }
    return null;
  }

  function summary(list, states) {
    var c = { total: list.length };
    STATES.forEach(function (s) { c[s] = 0; });
    list.forEach(function (it) { var s = states[it.key] ? states[it.key].s : "new"; c[s] = (c[s] || 0) + 1; });
    c.completed = c.clear + c.done;
    c.finished = c.done + c.attempt + c.rest + c.miss;
    return c;
  }

  function fmtLeft(ms) {
    var m = Math.max(0, Math.floor(ms / 60000));
    return Math.floor(m / 60) + "시간 " + (m % 60) + "분";
  }

  var logic = {
    TEXTS: TEXTS, STORE_KEY: STORE_KEY, ORDER: ORDER.slice(), STATES: STATES.slice(), CHIP: CHIP, TERMINAL: TERMINAL, KEEP_DAYS: KEEP_DAYS,
    keyOf: keyOf, arrivals: arrivals, targetOf: targetOf, stepOf: stepOf, targetText: targetText, blank: blank,
    fullOf: fullOf, maxOf: maxOf, choices: choices, judgeOf: judgeOf, valueOf: valueOf,
    entryOf: entryOf, putEntry: putEntry, ledgerStatusOf: ledgerStatusOf, reconcile: reconcile, can: can, act: act,
    growthDiff: growthDiff, addGrowth: addGrowth, focusOf: focusOf, summary: summary, fmtLeft: fmtLeft
  };

  // ---------------------------------------------------------------- UI (DOM only through ctx.el)
  var ui = (function () {
    var focusKey = null, lastScreen = null, lastBar = {}, busy = false, planWarned = false;
    var HEX = /^#[0-9A-Fa-f]{6}$/;

    // ---- player text (master spec 17). KO: the Korean source of this window's own keys (= data/i18n/ko.json, checked by
    // tests/check_i18n.js). The quest texts (TEXTS), state chips, stat, mission and status names are shared keys whose
    // Korean comes from TEXTS / CHIP / the stat palette / the demo table. Without DT_I18N (Node tests) Korean is shown.
    var KO = /* i18n-ko */ {
      "quest.err": "퀘스트 창을 표시할 수 없습니다.",
      "quest.note.title": "오늘의 기록",
      "quest.note.auto": "여기에 남긴 메모와 사진은 오늘 일기장에 자동으로 기록됩니다.",
      "quest.note.toDiary": "일기장에서 보기",
      "quest.note.sub": "메모와 사진 · 이 미션, 오늘",
      "quest.note.ph": "오늘 이 미션을 어떻게 했는지 적어 두세요",
      "quest.note.saved": "저장했어요",
      "quest.note.fail": "저장하지 못했어요",
      "quest.note.saving": "사진을 저장하는 중…",
      "quest.note.photoAdd": "사진 추가",
      "quest.note.photoAlt": "미션 사진",
      "quest.note.photoDel": "사진 지우기",
      "quest.note.photoDelConfirm": "이 사진을 지울까요? 지운 사진은 되돌릴 수 없어요.",
      "quest.unit.min": "{n}분",
      "quest.unit.times": "{n}회",
      "quest.left": "{h}시간 {m}분",
      "quest.streak": "연속 수행 {n}일",
      "quest.lvHint": "04:00 확정 시 LEVEL {a} → {b}",
      "quest.notDay": "지금은 기록할 수 있는 미션일이 아닙니다.",
      "quest.cannot": "기록할 수 없습니다: {code}",
      "quest.head.exp": "오늘 EXP",
      "tier.beginner": "초급",
      "tier.middle": "중급",
      "tier.advanced": "고급",
      "quest.tier.line": "기초 수련 {tier} · {n}개",
      "quest.tier.next": "Lv {lv}부터 {tier}",
      "quest.tier.max": "모든 기초 수련이 열렸습니다",
      "quest.head.done": "완료",
      "quest.expect": "예상 성장",
      "quest.expectFree": "자유 퀘스트의 보상은 고른 능력치의 성장입니다(경험치 없음).",
      "quest.synApplied": "{s} +{p}% 적용",
      "quest.noChange": "능력치 변화 없음",
      "quest.synNote": "최근 28일 중 운동한 날 {n}일 · 운동 자신, 수면, 신성력에는 적용되지 않습니다.",
      "quest.expFree": "자유 퀘스트의 보상은 능력치 성장입니다(경험치 없음).",
      "quest.accept": "퀘스트 수락",
      "quest.restToday": "오늘은 휴식",
      "quest.recordMin": "수행 기록 +{n}분",
      "quest.record": "수행 기록",
      "quest.rest": "휴식",
      "quest.complete": "퀘스트 완료",
      "quest.recordAttempt": "시도 기록하기",
      "quest.recordMiss": "못했어요로 기록하기",
      "quest.pick.time": "수행 시간",
      "quest.pick.much": "얼마나 했나요?",
      "quest.pick.hint": "좌우로 밀어서 골라요",
      "quest.pick.goal": "목표",
      "quest.pick.none": "못했어요",
      "quest.pick.s25": "조금",
      "quest.pick.s50": "절반",
      "quest.pick.s75": "거의",
      "quest.pick.s100": "다 했어요",
      "quest.pick.w25": "조금 했어요",
      "quest.pick.w50": "절반 했어요",
      "quest.pick.w75": "거의 다 했어요",
      "quest.pick.w100": "다 했어요",
      "quest.missSaved": "못했어요로 기록했어요. 오늘 안에 하게 되면 다시 기록할 수 있어요.",
      "quest.doneHow": "{task} · {how}",
      "quest.attempt": "목표에 못 미쳤지만 마치기",
      "quest.doneMin": "{task} {n}분 완료",
      "quest.done": "{task} 완료",
      "quest.synced": "이 퀘스트의 기록은 이미 원장에 반영되어 있습니다.",
      "quest.claim": "보상 획득",
      "quest.next": "다음 퀘스트",
      "quest.retry": "재도전",
      "quest.restNote": "개별 수련의 휴식은 자유입니다. 오늘 안에 다시 시작할 수 있습니다.",
      "quest.resume": "수련 재개",
      "quest.tile.done": "완료",
      "quest.tile.attempt": "시도",
      "quest.tile.rest": "휴식",
      "quest.todayExp": "오늘 획득 경험치 · 04:00 확정 전",
      "quest.nextIn": "다음 퀘스트 도착까지 {t}",
      "quest.confirmNote": "새벽 4시에 오늘의 기록이 확정되어 능력치와 세계에 반영됩니다.",
      "quest.toWorld": "세계 관측",
      "quest.closed": "기록할 수 있는 미션일이 아닙니다.",
      "quest.closedNote": "오늘의 기록은 이미 확정되었거나 아직 시작되지 않았습니다.",
      "quest.kind.emergency": "돌발",
      "quest.kind.free": "자유",
      "quest.noFree": "등록된 자유 퀘스트가 없습니다.",
      "quest.foot": "퀘스트 문구: 운동·청소·수면은 v3 명세 문구, 나머지는 초안(시험용). 능력치 배점: 결정 139 데모 표. 기록은 새벽 4시에 확정됩니다."
    } /* /i18n-ko */;
    function I18() { return typeof window !== "undefined" && window.DT_I18N ? window.DT_I18N : null; }
    function fillKo(s, p) { return p ? s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] === undefined || p[k] === null ? m : String(p[k]); }) : s; }
    function tr(k, p) { var I = I18(); if (I && I.has(k)) return I.t(k, p); return KO[k] === undefined ? k : fillKo(KO[k], p); }
    function trd(k, ko, p) { var I = I18(); return I && I.has(k) ? I.t(k, p) : fillKo(ko, p); }
    function nm(v) { var I = I18(); return I ? I.num(v) : String(v); }
    function msg(k) { return trd("qt.msg." + k, MSG[k]); }
    function synLine(i) { return trd("qt.msg.synergyLine" + (i + 1), MSG.synergyLines[i]); }
    function linesFrom(prefix, list) { return list.map(function (l, i) { return trd(prefix + ".line" + (i + 1), l); }); }
    function targetLabel(t) { return tr(t.unit === "분" ? "quest.unit.min" : "quest.unit.times", { n: nm(t.n) }); }
    function leftLabel(ms) { var m = Math.max(0, Math.floor(ms / 60000)); return tr("quest.left", { h: Math.floor(m / 60), m: m % 60 }); }
    // an emergency quest's stored Korean name in the current language, without the "[돌발]" mark (app/world_ui.js)
    function emergencyTitle(item) {
      var W = typeof window !== "undefined" ? window.DT_WORLD_UI : null;
      try { return W && W.questLabel ? W.questLabel(item.name, true) : item.title; } catch (e) { return item.title; }
    }
    // the texts of one quest in the current language, from the same sources arrivals() used (TEXTS)
    function loc(item) {
      var o = { title: item.title, lines: item.lines.slice(), task: item.task, name: item.name, reasons: item.reasons };
      if (item.kind === "mission") {
        var t = TEXTS.quests[item.id];
        o.name = trd("mission." + item.id, item.name);
        if (t) {
          o.title = trd("qt." + item.id + ".title", t.title);
          o.task = trd("qt." + item.id + ".task", t.task);
          o.lines = linesFrom("qt." + item.id, t.lines);
          if (t.reasons) { o.reasons = {}; Object.keys(t.reasons).forEach(function (k) { o.reasons[k] = trd("qt." + item.id + ".reason." + k, t.reasons[k]); }); }
        } else { o.title = o.task = o.name; o.lines = linesFrom("qt.free", TEXTS.free.lines); }
      } else if (item.sub === "EMERGENCY QUEST") {
        o.title = o.task = emergencyTitle(item);
        o.lines = linesFrom("qt.em", TEXTS.emergency.lines);
      } else {
        var by = TEXTS.free.byStat, st = null;
        for (var i = 0; i < (item.stats || []).length; i++) if (by[item.stats[i]]) { st = item.stats[i]; break; }
        o.lines = st ? linesFrom("qt.free." + st, by[st]) : linesFrom("qt.free", TEXTS.free.lines);
      }
      return o;
    }

    function view(ctx) {
      try { return build(ctx); }
      catch (e) {
        try { ctx.log("error", "퀘스트 화면 오류: " + (e.code || e.message)); } catch (x) { /* no log */ }
        return ctx.el("div", { class: "q-tab" }, [ctx.el("section", { class: "sys-win q-win" }, [
          ctx.el("div", { class: "sys-cap q-cap", text: "SYSTEM · ERROR" }),
          ctx.el("p", { class: "q-center q-red", text: tr("quest.err") }),
          ctx.el("p", { class: "q-center q-muted q-small", text: String(e.code || e.message) })])]);
      }
    }

    function build(ctx) {
      var el = ctx.el, day = ctx.today(), pv = ctx.preview();
      var list = arrivals(ctx.scheduledMissions ? ctx.scheduledMissions() : ctx.cfg.basicMissions, ctx.L.quests);
      var S = { ctx: ctx, el: el, N: ctx.N, day: day, pv: pv, list: list, byKey: {}, states: {}, exMin: exerciseMinutes(ctx), loc: {} };
      list.forEach(function (it) { S.byKey[it.key] = it; S.loc[it.key] = loc(it); });
      if (!pv) return el("div", { class: "q-tab" }, [winClosed(S)]);
      var store = ctx.load(STORE_KEY);
      list.forEach(function (it) { S.states[it.key] = reconcile(entryOf(store, day, it.key), ledgerStatusOf(pv, it)); });
      if (focusKey && !S.byKey[focusKey]) focusKey = null;
      var key = focusOf(list, S.states, focusKey);
      return el("div", { class: "q-tab" }, [header(S), key ? windowFor(S, S.byKey[key], S.states[key]) : winAllDone(S), questList(S, key)]);
    }

    // ---- helpers
    function fx(S, v, digits) { return nm(S.N.toDouble(typeof v === "string" ? S.N.parse(v) : v).toFixed(digits)); }
    function signed(S, v, digits) {
      var f = typeof v === "string" ? S.N.parse(v) : v;
      return (f.cmp(S.N.ZERO) >= 0 ? "+" : "") + fx(S, f, digits);
    }
    function digitsOf(S, id) { try { return S.ctx.REG.category(id) === "special" ? 3 : 2; } catch (e) { return 2; } }
    function statName(S, id) { var s = S.ctx.REG.byId[id]; return s ? trd("stat." + id, s.name_ko) : id; }
    function dot(S, id) {
      var s = S.ctx.REG.byId[id], hex = s && HEX.test(s.hex) ? s.hex : "#8acaff";
      return S.el("i", { class: "q-dot", style: "background:" + hex, "aria-hidden": "true" });
    }
    function sortStats(S, ids) {
      var order = S.ctx.REG.general.concat(S.ctx.REG.special);
      return ids.slice().sort(function (a, b) {
        var x = order.indexOf(a), y = order.indexOf(b);
        return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || (a < b ? -1 : a > b ? 1 : 0);
      });
    }
    function pctOf(ctx, n) {
      if (!Number.isInteger(n) || n < 1 || n > 28) return null;
      try { return ctx.N.toDouble(ctx.G.exerciseSynergy(n).sub(ctx.N.ONE).mul(ctx.N.dec(100))).toFixed(1); }
      catch (e) { return null; }
    }
    function exerciseMinutes(ctx) {
      var P = typeof window !== "undefined" ? window.DT_PROGRESSION : null;
      if (!P || typeof P.planOf !== "function") return null;
      try {
        var plan = P.planOf(ctx), t = plan && plan.exercise ? Number(plan.exercise.total) : NaN;
        if (Number.isInteger(t) && t > 0 && t <= 1440) return t;
      } catch (e) {
        if (!planWarned) { planWarned = true; ctx.log("error", "수련 계획을 읽을 수 없습니다: " + (e.code || e.message)); }
      }
      return null;
    }
    function targetFor(S, item) { return targetOf(item, S.exMin); }
    function msToConfirm(ctx) {
      var now = ctx.clock(), MD = typeof window !== "undefined" ? window.DT_MISSIONDAY : null;
      if (MD && typeof MD.confirmAt === "function") {
        try { return Math.max(0, MD.confirmAt(ctx.today(), -new Date(now).getTimezoneOffset()) - now); } catch (e) { /* fall back below */ }
      }
      var d = new Date(now), t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 4, 0, 0, 0).getTime();
      if (t <= now) t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 4, 0, 0, 0).getTime();
      return t - now;
    }
    function levelHint(S) {
      try {
        var now = S.ctx.level(), next = S.ctx.XP.level(S.N.parse(S.pv.xpTotal));
        if (typeof now === "number" && next > now) return S.el("p", { class: "q-center q-gold q-lvl", text: tr("quest.lvHint", { a: now, b: next }) });
      } catch (e) { /* no hint */ }
      return null;
    }
    function button(S, cls, text, on, disabled) {
      var a = { class: cls, type: "button", text: text };
      if (disabled) a.disabled = "disabled"; else a.onclick = on;
      return S.el("button", a);
    }
    function cap(S, t) { return S.el("div", { class: "sys-cap q-cap", text: "SYSTEM · " + t }); }
    function hr(S) { return S.el("hr", { class: "sys-hr q-hr" }); }
    function title(S, item) { return S.el("h1", { class: "sys-title q-title", text: S.loc[item.key].title }); }
    function lines(S, item) { return S.el("div", { class: "q-lines" }, S.loc[item.key].lines.map(function (l) { return S.el("p", { text: l }); })); }
    function win(S, id, cls, kids) {
      var fresh = lastScreen !== id;
      lastScreen = id;
      return S.el("section", { class: "sys-win q-win" + (cls ? " " + cls : "") + (fresh ? " q-in" : ""), "aria-live": "polite" }, kids);
    }
    function streak(S, item) {
      if (item.kind !== "mission") return null;
      var n = ((S.ctx.L.state && S.ctx.L.state.streaks) || {})[item.id] || 0;
      return n > 0 ? S.el("p", { class: "q-center q-streak", text: tr("quest.streak", { n: n }) }) : null;
    }
    function statusDetail(S, item, status) {
      if (item.kind !== "mission") return null;
      var t = S.ctx.DEMO && S.ctx.DEMO.statusText && S.ctx.DEMO.statusText[status];
      return t ? S.el("p", { class: "q-muted q-small q-center", text: trd("status." + status + ".label", t.label) + " · " + trd("status." + status + ".detail", t.detail) }) : null;
    }

    // ---- actions (every write: ctx.record through the pure act(); the current entry is read again first, so a
    // button of an older screen cannot record twice)
    function currentEntry(ctx, item) {
      var pv = ctx.preview();
      return pv ? reconcile(entryOf(ctx.load(STORE_KEY), ctx.today(), item.key), ledgerStatusOf(pv, item)) : null;
    }
    function doAct(S, item, op, value) {
      var ctx = S.ctx;
      if (busy) return;
      busy = true;
      try {
        var cur = currentEntry(ctx, item), day = ctx.today();
        if (cur && value !== undefined) { var r0 = act(cur, "set", { target: targetFor(S, item), value: value }); if (r0.ok) cur = r0.entry; }   // the picker's amount goes into the same record
        if (!cur) ctx.toast("warn", tr("quest.notDay"));
        else {
          var r = act(cur, op, {
            target: targetFor(S, item), N: ctx.N, now: ctx.clock(), exercise: item.exercise, sleep: item.sleep,
            synergyPct: function (n) { return pctOf(ctx, n); },
            record: function (status) { return ctx.record(item.kind, item.id, status); }
          });
          if (r.ok) {                                   // not ok: a button of an older screen; the redraw below catches up
            ctx.save(STORE_KEY, putEntry(ctx.load(STORE_KEY), day, item.key, r.entry));
            ctx.log("quest", "퀘스트 " + item.key + " " + op + " → " + r.entry.s + (r.recorded ? " (원장 " + r.recorded + ")" : ""),
                    { day: day, p: r.entry.p || 0, xp: r.entry.xp || null });
            focusKey = item.key;
          }
        }
      } catch (e) {
        try { ctx.log("error", "퀘스트 기록 실패 " + item.key + " " + op + ": " + (e.code || e.message)); } catch (x) { /* no log */ }
        ctx.toast("warn", tr("quest.cannot", { code: e.code || e.message }));
      } finally {
        busy = false;
      }
      ctx.render();
    }
    function nextQuest(S) { focusKey = null; S.ctx.render(); }
    // the picker moved: the choice is kept (so it is still there after leaving the screen); nothing is recorded or redrawn
    function keepValue(S, item, value) {
      try {
        var ctx = S.ctx, cur = currentEntry(ctx, item); if (!cur) return;
        var r = act(cur, "set", { target: targetFor(S, item), value: value });
        if (r.ok) ctx.save(STORE_KEY, putEntry(ctx.load(STORE_KEY), ctx.today(), item.key, r.entry));
      } catch (e) { /* the choice is simply not kept */ }
    }
    // The left-right picker: the centre item is the choice. A finger flick glides and stops on an item (scroll snap);
    // a mouse drags it, the wheel and the arrow keys step it, a tap on an item brings it to the centre.
    function wheel(S, items, value, W, onPick, label) {
      var el = S.el, RM = false; try { RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { RM = false; }
      var els = [], cur = -1, raf = 0, drag = null, live = false;
      items.forEach(function (it, i) {
        els.push(el("button", { class: "q-wi" + (it.cls ? " " + it.cls : "") + (it.v === value ? " q-on" : ""), type: "button", role: "option", tabindex: "-1", "aria-selected": String(it.v === value), style: "width:" + W + "px",
          onclick: function () { if (!live) onPick(it.v); else if (!drag || !drag.moved) go(i, true); } }, [el("b", { text: it.t }), it.tag ? el("small", { text: it.tag }) : null]));
      });
      var track = el("div", { class: "q-wh-track", tabindex: "0", role: "listbox", "aria-label": label, style: "--w:" + W + "px" }, els);
      var box = el("div", { class: "q-wheel" }, [el("div", { class: "q-wh-lens", "aria-hidden": "true" }), track]);
      live = typeof track.addEventListener === "function" && typeof requestAnimationFrame === "function";
      if (!live) return box;
      els.forEach(function (b) { b.classList.remove("q-on"); });
      function near() { return Math.max(0, Math.min(items.length - 1, Math.round(track.scrollLeft / W))); }
      function paint() {
        var c = track.scrollLeft / W;
        els.forEach(function (b, i) { var d = Math.min(2.2, Math.abs(i - c)); b.style.transform = "scale(" + (1 - d * 0.13).toFixed(3) + ")"; b.style.opacity = (1 - d * 0.3).toFixed(3); });
        var i2 = near();
        if (i2 !== cur) {
          var first = cur < 0;
          if (!first) els[cur].classList.remove("q-on");
          cur = i2; els[cur].classList.add("q-on");
          els.forEach(function (b, k) { b.setAttribute("aria-selected", k === cur ? "true" : "false"); });
          if (!first) {
            try { if (navigator.userActivation && navigator.userActivation.hasBeenActive && navigator.vibrate) navigator.vibrate(4); } catch (x) { /* no vibration */ }
            onPick(items[cur].v);
          }
        }
      }
      function go(i, smooth) { i = Math.max(0, Math.min(items.length - 1, i)); track.scrollTo({ left: i * W, behavior: smooth && !RM ? "smooth" : "auto" }); if (!smooth || RM) paint(); }
      track.addEventListener("scroll", function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); paint(); }, { passive: true });
      track.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") { e.preventDefault(); go(near() + 1, true); } else if (e.key === "ArrowLeft") { e.preventDefault(); go(near() - 1, true); } });
      track.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse") return; drag = { x: e.clientX, s: track.scrollLeft, moved: false, t: performance.now(), v: 0 }; track.classList.add("q-grab"); try { track.setPointerCapture(e.pointerId); } catch (x) { /* capture is optional */ } });
      track.addEventListener("pointermove", function (e) { if (!drag) return; var dx = e.clientX - drag.x; if (Math.abs(dx) > 4) drag.moved = true; var now = performance.now(); drag.v = (drag.s - dx - track.scrollLeft) / Math.max(1, now - drag.t); drag.t = now; track.scrollLeft = drag.s - dx; });
      track.addEventListener("pointerup", function () { if (!drag) return; var d = drag; track.classList.remove("q-grab"); setTimeout(function () { drag = null; }, 0); if (d.moved) go(Math.round((track.scrollLeft + d.v * 180) / W), true); });
      track.addEventListener("pointercancel", function () { drag = null; track.classList.remove("q-grab"); });
      track.addEventListener("wheel", function (e) { if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; e.preventDefault(); go(near() + (e.deltaY > 0 ? 1 : -1), true); }, { passive: false });
      var idx = 0; items.forEach(function (it, i) { if (it.v === value) idx = i; });
      function place() { track.scrollLeft = idx * W; paint(); }
      // the track has no width until it is in the page: place it then (and once more after the first layout)
      var touched = false; track.addEventListener("pointerdown", function () { touched = true; }); track.addEventListener("touchstart", function () { touched = true; }, { passive: true });
      setTimeout(place, 0); setTimeout(function () { if (!touched && cur === idx) place(); }, 160);
      box.place = place;
      return box;
    }

    // ---- shared blocks
    function header(S) {
      var el = S.el, c = summary(S.list, S.states), lv = null;
      try { lv = S.ctx.level(); } catch (e) { lv = null; }
      var kids = [
        typeof lv === "number" ? el("span", {}, ["LEVEL ", el("b", { text: String(lv) })]) : null,
        el("span", {}, [tr("quest.head.exp") + " ", el("b", { text: "+" + fx(S, S.pv.xpDay, 1) })]),
        el("span", {}, [tr("quest.head.done") + " ", el("b", { text: c.completed + " / " + c.total })])
      ];
      if (S.pv.exercise) {
        var p = pctOf(S.ctx, S.pv.synergyN);
        if (p !== null) kids.push(el("span", { class: "q-syn-badge" }, ["SYNERGY ", el("b", { text: "+" + nm(p) + "%" })]));
      }
      var tier = null; try { tier = S.ctx.tier ? S.ctx.tier() : null; } catch (e) { tier = null; }
      if (!tier) return el("div", { class: "q-head" }, kids);
      var n = S.list.filter(function (it) { return it.kind === "mission"; }).length;
      return el("div", {}, [el("div", { class: "q-head" }, kids),
        el("p", { class: "q-center q-muted q-small", text: tr("quest.tier.line", { tier: tr("tier." + tier.id), n: n }) + " · " + (tier.next ? tr("quest.tier.next", { lv: tier.next.level, tier: tr("tier." + tier.next.id) }) : tr("quest.tier.max")) })]);
    }

    function expected(S, item) {
      var ctx = S.ctx, el = S.el, rows = [], vals = {};
      if (item.kind === "mission") {
        var row = (ctx.cfg.table || {})["mission:" + item.id] || {};
        Object.keys(row.weights || {}).forEach(function (k) { rows.push(k); vals[k] = row.weights[k]; });
        Object.keys(row.special || {}).forEach(function (k) { rows.push(k); vals[k] = row.special[k]; });
      } else {
        var A = null;
        try { A = typeof ctx.cfg.questGrowthA === "function" ? ctx.cfg.questGrowthA("complete") : null; } catch (e) { A = null; }
        (item.stats || []).forEach(function (k) { rows.push(k); vals[k] = A; });
      }
      var chips = sortStats(S, rows).map(function (k) {
        return el("span", { class: "q-chip" }, [dot(S, k), el("span", { text: statName(S, k) }),
          vals[k] !== null && vals[k] !== undefined ? el("b", { text: "+" + nm(vals[k]) }) : null]);
      });
      return el("div", { class: "q-expect" }, [el("div", { class: "q-label", text: tr("quest.expect") }), el("div", { class: "q-chips" }, chips),
        item.kind === "quest" ? el("p", { class: "q-muted q-small", text: tr("quest.expectFree") }) : null]);
    }

    function synergyNote(S, item) {
      if (item.exercise) return S.pv.exercise ? null : S.el("p", { class: "q-syn-hint", text: "SYNERGY · " + synLine(0) });
      if (item.sleep || !S.pv.exercise) return null;
      var p = pctOf(S.ctx, S.pv.synergyN);
      return p === null ? null : S.el("p", { class: "q-syn-on", text: "SYNERGY · " + tr("quest.synApplied", { s: msg("synergy"), p: nm(p) }) });
    }

    // mode "delta": +0.30 ; mode "ba": before -> after (today's provisional values)
    function growthRows(S, item, g, mode) {
      var el = S.el, keys = sortStats(S, Object.keys(g || {})), reasons = S.loc[item.key].reasons;
      if (!keys.length) return el("p", { class: "q-muted q-center", text: tr("quest.noChange") });
      return el("div", { class: "q-grows" }, keys.map(function (k, i) {
        var dg = digitsOf(S, k), x = g[k], val;
        if (mode === "delta") val = el("b", { class: "q-val", text: signed(S, x.d, dg) });
        else {
          var a = S.N.parse(x.a), b = a.sub(S.N.parse(x.d)), up = a.floor() > b.floor();
          val = el("span", { class: "q-ba" }, [el("span", { class: "q-muted", text: fx(S, b, dg) }), " → ",
            el("b", { class: up ? "q-gold" : "q-val", text: fx(S, a, dg) }), up ? el("span", { class: "q-gold q-up", text: " ▲" }) : null]);
        }
        var row = el("div", { class: "q-grow", style: "animation-delay:" + (0.08 * i).toFixed(2) + "s" },
          [el("span", { class: "q-nm" }, [dot(S, k), el("span", { text: statName(S, k) })]), val]);
        var why = reasons && reasons[k];
        return why ? el("details", { class: "q-why" }, [el("summary", {}, [row]), el("p", { text: why })]) : row;
      }));
    }

    function synergyBlock(S, sy) {
      var el = S.el;
      if (sy.k === "self") return el("div", { class: "q-syn" }, [
        el("div", { class: "q-label", text: "SYNERGY" }),
        el("div", { class: "q-row" }, [el("span", { text: msg("synergy") }), el("b", { class: "q-big q-green", text: "+" + nm(sy.pct) + "%" })]),
        el("p", { text: synLine(0) }),
        el("p", { text: synLine(1) }),
        el("p", { class: "q-muted q-small", text: tr("quest.synNote", { n: sy.n }) })]);
      return el("div", { class: "q-syn" }, [el("div", { class: "q-label", text: "SYNERGY" }),
        el("p", { class: "q-green q-center", text: tr("quest.synApplied", { s: msg("synergy"), p: nm(sy.pct) }) })]);
    }

    function expLine(S, item, e) {
      if (item.kind !== "mission") return S.el("p", { class: "q-muted q-small q-center", text: tr("quest.expFree") });
      if (!e.xp) return null;
      var x = S.N.parse(e.xp);
      return x.cmp(S.N.ZERO) === 0 ? null : S.el("div", { class: "q-exp", text: (x.cmp(S.N.ZERO) > 0 ? "+EXP " : "EXP ") + fx(S, x, 1) });
    }

    // ---- a note for each mission, each day (user 2026-12-09: "미션마다 메모, 하루에 얼마나 뭘 했는지 사진도 남길 수 있게"):
    // a memo (500 letters) and up to 4 photos. Stored apart from the ledger ("dreamtree.v1.qnotes" {day: {key: {memo, photos}}});
    // it changes no stat and no record. Photos live in the diary's photo store (this device only).
    var NOTES_KEY = "dreamtree.v1.qnotes", NOTE_MEMO = 500, NOTE_PHOTOS = 4;
    function notesAll(ctx) { var n = null; try { n = ctx.load(NOTES_KEY); } catch (e) { n = null; } return n && typeof n === "object" ? n : {}; }
    function noteOf(ctx, day, key) { var d = notesAll(ctx)[day], e = d && d[key]; return { memo: e && typeof e.memo === "string" ? e.memo : "", photos: e && Array.isArray(e.photos) ? e.photos.slice() : [] }; }
    function noteSave(ctx, day, key, note) {
      var all = notesAll(ctx), d = all[day] && typeof all[day] === "object" ? all[day] : {};
      if (note.memo || note.photos.length) d[key] = { memo: note.memo.slice(0, NOTE_MEMO), photos: note.photos.slice(0, NOTE_PHOTOS) }; else delete d[key];
      if (Object.keys(d).length) all[day] = d; else delete all[day];
      try { return ctx.save(NOTES_KEY, all) !== false; } catch (e) { return false; }
    }
    function noteBox(S, item) {
      var el = S.el, ctx = S.ctx, day = ctx.today(), key = item.key, note = noteOf(ctx, day, key), PH = typeof window !== "undefined" && window.DT_DIARY ? window.DT_DIARY.photos : null;
      var box = el("div", { class: "q-note" }), msgEl = el("p", { class: "q-note-msg sys-muted", "aria-live": "polite" });
      var ta = el("textarea", { class: "q-note-in", rows: "3", maxlength: String(NOTE_MEMO), placeholder: tr("quest.note.ph"), "aria-label": tr("quest.note.title") });
      ta.value = note.memo;
      function saveMemo() { note.memo = ta.value; msgEl.textContent = noteSave(ctx, day, key, note) ? tr("quest.note.saved") : tr("quest.note.fail"); }
      ta.addEventListener("change", saveMemo); ta.addEventListener("blur", saveMemo);
      var strip = el("div", { class: "q-note-photos" });
      function draw() {
        while (strip.firstChild) strip.removeChild(strip.firstChild);
        note.photos.forEach(function (id) {
          var im = el("img", { alt: tr("quest.note.photoAlt") }), fig = el("figure", { class: "q-note-fig" }, [im,
            el("button", { type: "button", class: "q-note-x", text: "×", "aria-label": tr("quest.note.photoDel"), onclick: function () {
              if (!window.confirm(tr("quest.note.photoDelConfirm"))) return;
              note.photos = note.photos.filter(function (p) { return p !== id; }); noteSave(ctx, day, key, note); if (PH) PH.del(id).catch(function () { /* already gone */ }); draw();
            } })]);
          if (PH) PH.url(id).then(function (u) { if (u) im.src = u; else fig.classList.add("q-note-missing"); });
          strip.appendChild(fig);
        });
        add.style.display = PH && note.photos.length < NOTE_PHOTOS ? "" : "none";
      }
      var file = el("input", { type: "file", accept: "image/*", class: "q-note-file", "aria-label": tr("quest.note.photoAdd") });
      file.addEventListener("change", function () {
        var f = file.files && file.files[0]; file.value = ""; if (!f || !PH || note.photos.length >= NOTE_PHOTOS) return;
        var id = "q-" + day + "-" + key.replace(/[^A-Za-z0-9]/g, "_") + "-" + Date.now().toString(36);
        msgEl.textContent = tr("quest.note.saving");
        PH.store(f, id).then(function () { note.photos.push(id); msgEl.textContent = noteSave(ctx, day, key, note) ? tr("quest.note.saved") : tr("quest.note.fail"); draw(); },
          function (e) { msgEl.textContent = (e && e.message) || tr("quest.note.fail"); });
      });
      var add = el("label", { class: "sys-btn q-btn q-note-add" }, [el("span", { text: "＋ " + tr("quest.note.photoAdd") }), file]);
      box.appendChild(el("div", { class: "q-note-head" }, [el("b", { text: tr("quest.note.title") }), el("span", { class: "sys-muted", text: tr("quest.note.sub") })]));
      box.appendChild(ta); box.appendChild(strip); box.appendChild(add); box.appendChild(msgEl);
      // the note goes into the day's diary page by itself; the button opens that page (user 2026-12-10)
      box.appendChild(el("p", { class: "q-note-auto sys-muted", text: tr("quest.note.auto") }));
      if (typeof ctx.go === "function") box.appendChild(button(S, "q-link q-note-go", tr("quest.note.toDiary"), function () { saveMemo(); ctx.go("diary"); }));
      draw();
      return box;
    }

    // ---- the windows
    function windowFor(S, item, e) {
      var w = windowFor0(S, item, e);
      if (e.s !== "new" && w && typeof w.appendChild === "function" && typeof document !== "undefined") { try { w.appendChild(noteBox(S, item)); } catch (err) { /* the note is an extra: the quest window stays */ } }
      return w;
    }
    function windowFor0(S, item, e) {
      switch (e.s) {
        case "new": return winNew(S, item, e);
        case "prog": return winProg(S, item, e);
        case "clear": return winClear(S, item, e);
        case "done": return winReward(S, item, e);
        case "rest": return winRest(S, item, e);
        default: return winFail(S, item, e);                   // attempt, miss
      }
    }

    function winNew(S, item) {
      var el = S.el, t = targetFor(S, item), em = item.sub === "EMERGENCY QUEST";
      return win(S, item.key + "/new", em ? "q-emergency" : "", [
        cap(S, "NEW QUEST"),
        el("div", { class: "sys-sub q-sub" + (em ? " q-red" : ""), text: item.sub }),
        hr(S),
        el("p", { class: "q-notice" + (em ? " q-red" : ""), text: em ? msg("emergency") : msg("new") }),
        title(S, item),
        streak(S, item),
        lines(S, item),
        el("div", { class: "q-task" }, [el("span", { text: S.loc[item.key].task }), el("b", { text: targetLabel(t) })]),
        expected(S, item),
        synergyNote(S, item),
        button(S, "sys-primary q-primary", tr("quest.accept"), function () { doAct(S, item, "accept"); })
      ]);
    }

    // the record screen: how much (left-right picker) and one button. Its memo and photo box follows (windowFor)
    function winProg(S, item, e) {
      var el = S.el, t = targetFor(S, item), min = t.unit === "분", v = valueOf(e, t);
      function word(x) { return x === 0 ? tr("quest.pick.none") : min ? targetLabel(minutes(x)) : tr("quest.pick.w" + x); }
      function btnText(j) { return j === "complete" ? tr("quest.complete") : j === "attempt" ? tr("quest.recordAttempt") : tr("quest.recordMiss"); }
      var j0 = judgeOf(v, t);
      var big = el("b", { class: "q-big q-big-" + j0, text: word(v) });
      var btn = el("button", { class: "sys-primary q-primary q-rec-" + j0, type: "button", text: btnText(j0), onclick: function () { doAct(S, item, judgeOf(v, t), v); } });
      var live = typeof document !== "undefined" && !!big.classList;
      function show(x) { var j = judgeOf(x, t); big.textContent = word(x); big.className = "q-big q-big-" + j; btn.textContent = btnText(j); btn.className = "sys-primary q-primary q-rec-" + j; }
      var items = choices(t).map(function (x) {
        return { v: x, t: x === 0 ? tr("quest.pick.none") : min ? targetLabel(minutes(x)) : tr("quest.pick.s" + x),
                 tag: min && x === t.n ? tr("quest.pick.goal") : null, cls: x === 0 ? "q-no" : x === fullOf(t) ? "q-tg" : "" };
      });
      var label = tr(min ? "quest.pick.time" : "quest.pick.much");
      var wh = wheel(S, items, v, min ? 76 : 96, function (x) { v = x; keepValue(S, item, x); if (live) show(x); else S.ctx.render(); }, label);
      return win(S, item.key + "/prog", "", [
        cap(S, "QUEST IN PROGRESS"),
        el("div", { class: "sys-sub q-sub", text: item.sub }),
        hr(S),
        e.back ? el("p", { class: "q-notice", text: msg("resume") }) : null,
        title(S, item),
        lines(S, item),
        el("div", { class: "q-task" }, [el("span", { text: S.loc[item.key].task }), el("b", { text: targetLabel(t) })]),
        el("div", { class: "q-row q-pick" }, [el("b", { text: label }), big]),
        wh,
        el("p", { class: "q-wh-hint", text: tr("quest.pick.hint") }),
        btn,
        synergyNote(S, item)
      ]);
    }

    function doneLine(S, item, t, e) {
      var task = S.loc[item.key].task;
      return t.unit === "분" ? tr("quest.doneMin", { task: task, n: nm(typeof e.v === "number" && e.v > 0 ? e.v : (e.p || t.n)) }) : tr("quest.done", { task: task });
    }

    function winClear(S, item, e) {
      var el = S.el, t = targetFor(S, item);
      return win(S, item.key + "/clear", "q-clear", [
        cap(S, "QUEST CLEAR"),
        hr(S),
        title(S, item),
        el("p", { class: "q-center", text: doneLine(S, item, t, e) }),
        el("p", { class: "q-center q-green", text: msg("clear") }),
        hr(S),
        el("div", { class: "q-label", text: "DIRECT GROWTH" }),
        e.sync ? el("p", { class: "q-muted q-center", text: tr("quest.synced") }) : growthRows(S, item, e.g, "delta"),
        e.sy ? synergyBlock(S, e.sy) : null,
        button(S, "sys-primary q-primary", tr("quest.claim"), function () { doAct(S, item, "claim"); })
      ]);
    }

    function winReward(S, item, e) {
      var el = S.el, g = e.g || {};
      var up = Object.keys(g).some(function (k) { return S.N.parse(g[k].d).cmp(S.N.ZERO) > 0; });
      return win(S, item.key + "/reward", "q-reward", [
        cap(S, "REWARD ACQUIRED"),
        hr(S),
        title(S, item),
        e.sync ? el("p", { class: "q-muted q-center", text: tr("quest.synced") })
               : (up ? el("p", { class: "q-center", text: msg("reward") }) : null),
        e.sync ? null : growthRows(S, item, g, "ba"),
        e.sync ? null : expLine(S, item, e),
        el("p", { class: "q-center q-blue", text: msg("survive") }),
        levelHint(S),
        button(S, "sys-primary q-primary", tr("quest.next"), function () { nextQuest(S); })
      ]);
    }

    function winFail(S, item, e) {
      var el = S.el, g = e.g || {}, part = e.s === "attempt" && !e.sync && Object.keys(g).length;
      return win(S, item.key + "/fail", "", [
        cap(S, "QUEST INCOMPLETE"),
        hr(S),
        title(S, item),
        e.s === "miss" ? el("p", { class: "q-center q-muted", text: tr("quest.missSaved") }) : el("p", { class: "q-center q-red", text: msg("fail") }),
        e.s === "attempt" && typeof e.v === "number" && e.v > 0 ? el("p", { class: "q-center q-small", text: tr("quest.doneHow", { task: S.loc[item.key].task, how: targetFor(S, item).unit === "분" ? targetLabel(minutes(e.v)) : tr("quest.pick.w" + e.v) }) }) : null,
        part ? el("div", { class: "q-label", text: "PARTIAL GROWTH" }) : null,
        part ? growthRows(S, item, g, "delta") : null,
        part ? expLine(S, item, e) : null,
        e.sy && e.sy.k === "applied" && part ? synergyBlock(S, e.sy) : null,
        statusDetail(S, item, e.s === "miss" ? "miss" : "attempt"),
        button(S, "sys-primary q-primary", tr("quest.retry"), function () { doAct(S, item, "resume"); }),
        button(S, "sys-btn q-btn q-wide", tr("quest.next"), function () { nextQuest(S); })
      ]);
    }

    function winRest(S, item) {
      var el = S.el;
      return win(S, item.key + "/rest", "q-rest", [
        cap(S, "RECOVERY"),
        hr(S),
        title(S, item),
        el("p", { class: "q-center q-blue", text: msg("rest") }),
        statusDetail(S, item, "rest"),
        el("p", { class: "q-muted q-small q-center", text: tr("quest.restNote") }),
        button(S, "sys-primary q-primary", tr("quest.next"), function () { nextQuest(S); }),
        button(S, "sys-btn q-btn q-wide", tr("quest.resume"), function () { doAct(S, item, "resume"); })
      ]);
    }

    function winAllDone(S) {
      var el = S.el, c = summary(S.list, S.states), ctx = S.ctx;
      var tiles = [[tr("quest.tile.done"), c.completed + " / " + c.total, "q-green"], [tr("quest.tile.attempt"), String(c.attempt + c.miss), "q-gold"], [tr("quest.tile.rest"), String(c.rest), "q-blue"]];
      return win(S, "all/done", "q-alldone", [
        cap(S, "DAILY QUEST"),
        hr(S),
        el("h1", { class: "sys-title q-title", text: c.completed ? msg("allDone") : msg("rest") }),
        el("div", { class: "q-tiles" }, tiles.map(function (t) {
          return el("div", { class: "sys-tile q-tile" }, [el("b", { class: t[2], text: t[1] }), el("span", { class: "q-muted q-small", text: t[0] })]);
        })),
        el("div", { class: "q-label q-center", text: tr("quest.todayExp") }),
        el("div", { class: "q-exp", text: "+EXP " + fx(S, S.pv.xpDay, 1) }),
        levelHint(S),
        hr(S),
        el("p", { class: "q-center", text: tr("quest.nextIn", { t: leftLabel(msToConfirm(ctx)) }) }),
        el("p", { class: "q-muted q-small q-center", text: tr("quest.confirmNote") }),
        button(S, "sys-primary q-primary", tr("quest.toWorld"), function () { ctx.go("world"); })
      ]);
    }

    function winClosed(S) {
      var el = S.el;
      return win(S, "closed", "", [
        cap(S, "DAILY QUEST"),
        hr(S),
        el("h1", { class: "sys-title q-title", text: tr("quest.closed") }),
        el("p", { class: "q-muted q-center", text: tr("quest.closedNote") }),
        el("p", { class: "q-center", text: tr("quest.nextIn", { t: leftLabel(msToConfirm(S.ctx)) }) })
      ]);
    }

    function questList(S, key) {
      var el = S.el;
      function row(it) {
        var e = S.states[it.key], cur = it.key === key, lc = S.loc[it.key];
        return el("button", { class: "q-item" + (cur ? " q-cur" : "") + (TERMINAL[e.s] ? " q-fin" : ""), type: "button", "aria-current": cur ? "true" : "false",
          onclick: function () { focusKey = it.key; S.ctx.render(); } }, [
          el("span", { class: "q-st q-st-" + e.s, text: trd("quest.chip." + e.s, CHIP[e.s]) }),
          el("span", { class: "q-it-title", text: lc.title }),
          el("span", { class: "q-it-name", text: it.kind === "mission" ? lc.name : (it.sub === "EMERGENCY QUEST" ? tr("quest.kind.emergency") : tr("quest.kind.free")) })]);
      }
      var daily = S.list.filter(function (it) { return it.kind === "mission"; }), own = S.list.filter(function (it) { return it.kind === "quest"; });
      return el("div", { class: "q-list" }, [
        el("div", { class: "q-label", text: "QUEST LOG · DAILY QUEST" }),
        el("div", { class: "q-items" }, daily.map(row)),
        el("div", { class: "q-label", text: "QUEST LOG · FREE QUEST" }),
        own.length ? el("div", { class: "q-items" }, own.map(row)) : el("p", { class: "q-muted q-small", text: tr("quest.noFree") }),
        el("p", { class: "q-foot", text: tr("quest.foot") })
      ]);
    }

    return { view: view };
  })();

  return { logic: logic, ui: ui };
});
