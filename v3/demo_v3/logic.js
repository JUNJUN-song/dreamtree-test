// Dream Tree 통합 데모 v3 — 규칙과 상태 변화 (순수 함수, 시계는 항상 인자로 받는다).
// 기준: DreamTree_Master_2026-12-13.md 의 퀘스트 v3 (STEP 03–43). 화면 코드는 여기 함수만 부른다.
(function (root, f) {
  if (typeof module === "object" && module.exports) module.exports = f(require("./config.js"));
  else root.DT_LOGIC = f(root.DT_CFG);
})(this, function (CFG) {
  var L = CFG.LOCKED, T = CFG.TEMP, DR = CFG.DIRECTION, H = 3600000;

  // ---------- 날짜 (현지 오전 4시 경계, STEP 03) ----------
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dstr(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function questDay(ms) { return dstr(new Date(ms - L.resetHour * H)); }
  function parts(day) { var p = day.split("-"); return [+p[0], +p[1] - 1, +p[2]]; }
  function dayStart(day) { var p = parts(day); return new Date(p[0], p[1], p[2], L.resetHour).getTime(); }
  function addDays(day, n) { var p = parts(day); return dstr(new Date(p[0], p[1], p[2] + n)); }
  function weekday(day) { var p = parts(day); return new Date(p[0], p[1], p[2]).getDay(); }
  function dayDiff(a, b) { var x = parts(a), y = parts(b); return Math.round((new Date(y[0], y[1], y[2]) - new Date(x[0], x[1], x[2])) / (24 * H)); }

  // ---------- 수식 ----------
  // 누적형: 실시간 E×(min(a/T,1)+0.5×max(a/T−1,0)), 직접 입력 E×min(a/T,1). 수면 자체는 최대 100% (STEP 25).
  function expCum(E, a, Tg, live) {
    if (!(Tg > 0) || !(a > 0)) return 0;
    var r = a / Tg;
    return E * (Math.min(r, 1) + (live ? L.overRate * Math.max(r - 1, 0) : 0));
  }
  // 수면 보정 S (STEP 26): d=min(6,max(0,6−t,t−9)), S=2−1.3^(d/6)
  function sleepS(hours) {
    var d = Math.min(L.sleepSpan, Math.max(0, L.sleepLo - hours, hours - L.sleepHi));
    return 2 - Math.pow(L.sleepBase, d / L.sleepSpan);
  }
  function levelOf(exp) {
    var n = Math.floor(Math.pow(Math.max(0, exp) / T.levelCoef, 1 / T.levelPow) + 1e-9) + 1;
    return n;
  }
  function levelNeed(n) { return T.levelCoef * Math.pow(n - 1, T.levelPow); }
  // 칸 수: 레벨로 열리는 칸. 메인 퀘스트를 수락했으면(S.mainQuest) 적어도 mainQuestSlots 칸 (사용자 2026-12-20)
  function slotsAt(level, S) { var c = 0; L.extraUnlock.forEach(function (v) { if (level >= v) c++; }); if (S && S.mainQuest) c = Math.max(c, L.mainQuestSlots || 0); return Math.min(c, L.extraMax); }

  // ---------- 상태 ----------
  function fresh(now) {
    var st = {}; CFG.STATS.forEach(function (s) { st[s.id] = 0; });
    return { v: 1, seq: 0, createdAt: now, day: questDay(now), exp: 0, P: 0, stats: st,
      sleepFactor: T.firstSleepFactor, sleepKnown: false, timer: null, days: {}, extras: [], fruits: [],
      ledger: [], seen: {}, settings: { fps: 60, shadow: true, res: 1, sky: "pastel" } };
  }
  function log(S, now, type, d) { S.seq++; S.ledger.push({ seq: S.seq, t: now, type: type, d: d || null }); if (S.ledger.length > 4000) S.ledger.splice(0, S.ledger.length - 4000); }
  function dayOf(S, day) {
    if (!S.days[day]) S.days[day] = { q: {}, closed: false, answer: null, fruit: null, page: null };
    return S.days[day];
  }
  function recOf(S, day, qid) {
    var D = dayOf(S, day);
    if (!D.q[qid]) D.q[qid] = { method: null, secs: 0, rest: false, done: false, base: 0, paid: 0, photos: [], memos: [] };
    return D.q[qid];
  }
  function defOf(S, qid) {
    for (var i = 0; i < CFG.BASIC.length; i++) if (CFG.BASIC[i].id === qid) return CFG.BASIC[i];
    for (var j = 0; j < S.extras.length; j++) if (S.extras[j].id === qid) {
      var e = S.extras[j], a = actOf(e.act);
      return { id: e.id, name: e.name, cat: a.name, desc: a.name + " · 내가 정한 목표", icon: a.icon, kind: "cum", target: e.target,
        exp: e.target * T.extraExpPerMin, dist: a.dist, extra: e };
    }
    return null;
  }
  function actOf(id) { for (var i = 0; i < CFG.ACTS.length; i++) if (CFG.ACTS[i].id === id) return CFG.ACTS[i]; return null; }
  // 그날 생성되는 퀘스트: 기본 10개는 매일 (STEP 42), 추가 퀘스트는 지정 요일만.
  function questsFor(S, day) {
    var out = CFG.BASIC.map(function (b) { return b.id; }), wd = weekday(day);
    S.extras.forEach(function (e) { if (e.since <= day && e.days.indexOf(wd) >= 0) out.push(e.id); });
    return out;
  }
  // 결과: PERFECT / ASTEP / REST / NONE (STEP 05, 09)
  function result(def, rec) {
    if (!rec) return "NONE";
    if (def.kind === "single") return rec.done ? "PERFECT" : rec.rest ? "REST" : "NONE";
    var mins = rec.secs / 60;
    if (mins >= def.target && mins > 0) return "PERFECT";
    if (rec.secs > 0) return "ASTEP";
    return rec.rest ? "REST" : "NONE";
  }
  function baseFor(def, rec) {
    if (def.kind === "single") return rec.done ? def.exp : 0;
    if (def.kind === "sleep") return expCum(def.exp, rec.secs / 60, def.target, false);
    return expCum(def.exp, rec.secs / 60, def.target, rec.method === "live");
  }
  // 저장 즉시 차액 지급 (STEP 10, 16). 늘어난 몫에만 지금의 수면 보정을 곱한다. 이미 준 것은 다시 계산하지 않는다 (STEP 27).
  function credit(S, day, qid, now) {
    var def = defOf(S, qid), rec = recOf(S, day, qid), nb = baseFor(def, rec), d = nb - rec.base, amt;
    if (Math.abs(d) < 1e-12) return 0;
    if (d > 0) amt = d * (def.kind === "sleep" ? 1 : S.sleepFactor);
    else amt = rec.base > 0 ? rec.paid * (nb / rec.base) - rec.paid : 0;
    var lv0 = levelOf(S.exp);
    rec.base = nb; rec.paid = Math.max(0, rec.paid + amt); S.exp = Math.max(0, S.exp + amt);
    for (var k in def.dist) S.stats[k] = Math.max(0, S.stats[k] + amt * T.statPerExp * def.dist[k] / 100);
    if (def.rare) {   // 희귀: 완료 시 고정량 (기존 규칙 방식, 값은 임시)
      var on = result(def, rec) === "PERFECT", had = !!rec.rareGiven;
      if (on !== had) { for (var r in def.rare) S.stats[r] = Math.max(0, S.stats[r] + (on ? 1 : -1) * def.rare[r]); rec.rareGiven = on; }
    }
    log(S, now, "exp", { day: day, q: qid, amt: amt, f: def.kind === "sleep" ? 1 : S.sleepFactor });
    var lv1 = levelOf(S.exp);
    if (lv1 > lv0) { log(S, now, "level", { from: lv0, to: lv1 }); S.pendingLevel = lv1; }
    // 열매: 퀘스트를 완료(PERFECT)할 때마다 하나, 하루 L.fruitPerDay 개까지 (사용자 2026-12-13: "일단 하루 3개로"). 같은 퀘스트는 하루에 한 번만 센다.
    var D = dayOf(S, day), FQ = D.fruitQ || (D.fruitQ = {}), made = Object.keys(FQ).length;
    if (!made && D.fruit) made = 1;                                   // 예전 저장(하루 1개 때)
    if (made < L.fruitPerDay && !FQ[qid] && result(def, rec) === "PERFECT") {
      var f = { id: "f" + S.seq, day: day, born: now, dist: def.dist, state: "grow" };
      FQ[qid] = f.id; if (!D.fruit) D.fruit = f.id; S.fruits.push(f); log(S, now, "fruit_born", { id: f.id, day: day, q: qid });
    }
    return amt;
  }
  function editable(S, day) { return day === S.day && !dayOf(S, day).closed; }

  // ---------- 하루 넘김 (오전 4시) ----------
  function closeDay(S, day, now) {
    var D = dayOf(S, day); if (D.closed) return;
    D.closed = true;
    var sr = D.q.SLEEP, pending = S.timer && S.timer.qid === "SLEEP" && S.timer.day === day;
    if (!pending && !(sr && sr.secs > 0)) { S.sleepFactor = L.sleepMiss; S.sleepKnown = true; log(S, now, "sleep_miss", { day: day }); }
    log(S, now, "day_closed", { day: day });
  }
  function tick(S, now) {
    var today = questDay(now), changed = false;
    while (S.day < today) {
      var next = addDays(S.day, 1), edge = dayStart(next);
      if (S.timer && S.timer.qid !== "SLEEP" && S.timer.day === S.day) {   // STEP 23: 4시 자동 분할
        var rec = recOf(S, S.day, S.timer.qid);
        rec.secs += Math.max(0, (edge - S.timer.start) / 1000);
        credit(S, S.day, S.timer.qid, edge);
        S.timer.start = edge; S.timer.day = next;
        if (questsFor(S, next).indexOf(S.timer.qid) < 0) S.timer = null;
        else recOf(S, next, S.timer.qid).method = "live";
      }
      closeDay(S, S.day, edge);
      S.day = next; dayOf(S, next); ensureActs(S); log(S, edge, "day_open", { day: next }); changed = true;
    }
    dayOf(S, S.day); ensureActs(S);
    if (!S.goal && S.plan && (S.plan.year || S.plan.month)) S.goal = { id: "g" + (++S.seq), since: S.day, basics: [] };   // v5 이전에 적어 둔 목표: 오늘부터 센다(지난 기간으로 신호를 만들지 않는다)
    if (S.goal && !S.goal.links) S.goal.links = (S.goal.basics || []).map(function (id) { return { id: id, from: S.day, base: rankOf(S, S.day, id) }; });   // v5.2: 연결 날짜가 없던 연결은 오늘부터(지난 수행을 소급하지 않는다). 한 번만
    return changed;
  }

  // ---------- 기록 ----------
  function err(c) { var e = new Error(c); e.code = c; return e; }
  function startTimer(S, qid, now) {
    tick(S, now);
    if (S.timer) throw err("TIMER_BUSY");                       // STEP 21
    var def = defOf(S, qid); if (!def || def.kind === "single") throw err("NOT_TIMED");
    var rec = recOf(S, S.day, qid);
    if (rec.method === "manual") throw err("METHOD_LOCKED");    // STEP 17
    rec.method = "live"; rec.rest = false;
    S.timer = { qid: qid, start: now, day: S.day };              // STEP 22: 시작 시각을 저장
    log(S, now, "timer_start", { q: qid, day: S.day });
  }
  function stopTimer(S, now) {
    if (!S.timer) throw err("NO_TIMER");
    var t = S.timer, isSleep = t.qid === "SLEEP";
    if (!isSleep) tick(S, now);                                  // 수면은 4시 분할 예외 (STEP 24)
    t = S.timer; if (!t) return 0;
    var rec = recOf(S, t.day, t.qid);
    rec.secs += Math.max(0, (now - t.start) / 1000);
    S.timer = null;
    var amt = credit(S, t.day, t.qid, now);
    if (isSleep) applySleep(S, rec, now);
    log(S, now, "timer_stop", { q: t.qid, day: t.day, secs: rec.secs });
    tick(S, now);
    return amt;
  }
  function applySleep(S, rec, now) {                             // STEP 27: 수면 완료 순간 새 보정
    S.sleepFactor = rec.secs > 0 ? sleepS(rec.secs / 3600) : L.sleepMiss; S.sleepKnown = true;
    log(S, now, "sleep_factor", { hours: rec.secs / 3600, S: S.sleepFactor });
  }
  function manualSet(S, qid, minutes, now) {
    tick(S, now);
    var def = defOf(S, qid); if (!def || def.kind === "single") throw err("NOT_TIMED");
    if (S.timer && S.timer.qid === qid) throw err("TIMER_BUSY");
    var rec = recOf(S, S.day, qid);
    if (rec.method === "live") throw err("METHOD_LOCKED");
    if (!(minutes >= 0)) throw err("BAD_VALUE");
    rec.method = "manual"; rec.secs = minutes * 60; if (minutes > 0) rec.rest = false;
    var amt = credit(S, S.day, qid, now);
    if (def.kind === "sleep") applySleep(S, rec, now);
    log(S, now, "manual", { q: qid, min: minutes });
    return amt;
  }
  // 실시간으로 잰 시간을 고치는 것 (STEP 29: 잘못 측정한 시간 수정 가능) — 당일만, 방식은 그대로.
  function fixSecs(S, qid, minutes, now) {
    tick(S, now);
    var def = defOf(S, qid), rec = recOf(S, S.day, qid);
    if (!editable(S, S.day)) throw err("CLOSED");
    if (S.timer && S.timer.qid === qid) throw err("TIMER_BUSY");
    rec.secs = Math.max(0, minutes) * 60;
    var amt = credit(S, S.day, qid, now);
    if (def.kind === "sleep") applySleep(S, rec, now);
    log(S, now, "fix", { q: qid, min: minutes });
    return amt;
  }
  function setDone(S, qid, on, now) {
    tick(S, now);
    var def = defOf(S, qid); if (!def || def.kind !== "single") throw err("NOT_SINGLE");
    var rec = recOf(S, S.day, qid); rec.done = !!on; if (on) rec.rest = false;
    log(S, now, "done", { q: qid, on: !!on });
    return credit(S, S.day, qid, now);
  }
  /* 하루 마무리의 세 질문 (사용자 2026-12-20: "이게 하루의 마무리에서 리마인드 해야하는 가장 핵심 플레이 방식").
     1년 뒤 · 한 달 뒤의 답은 S.plan 에 남아 매일 저녁 다시 보인다. 내일 시간을 낼 일 두세 가지는 그날(S.day)에 적고, 다음 날의 "오늘 시간을 내기로 한 일"이 된다.
     보상 규칙은 없다(정해지지 않음): 하루 돌아보기 퀘스트의 기존 보상만 있다. */
  function clip(v, n) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n); }
  /* v5: 현실 목표(E05 메인 퀘스트 · E06 보스전)에는 번호가 있다(S.goal). 문구만 다듬으면 같은 목표다. fresh = "새 목표로 바꿨어" → 이전 목표를 goalLog 에 남기고
     새 번호를 준다. 새 목표는 이전 목표의 방향 점검 신호(미루기 횟수 · 건넨 질문의 근거)를 이어받지 않는다. 지난 기록은 그대로 남는다.
     메인 스토리 '세계의 구원'(S.mainQuest, 안쪽 흐름의 accepted)과는 다른 자리다. */
  function setPlan(S, o, now, fresh) {
    tick(S, now);
    var old = S.plan ? { year: S.plan.year, month: S.plan.month } : { year: "", month: "" };
    S.plan = S.plan || { year: "", month: "" };
    if (o.year !== undefined) S.plan.year = clip(o.year, 120);
    if (o.month !== undefined) S.plan.month = clip(o.month, 120);
    if (S.goal && fresh) {
      (S.goalLog || (S.goalLog = [])).push({ id: S.goal.id, since: S.goal.since, until: S.day, year: old.year, month: old.month, links: S.goal.links || [] });
      S.goal = null; Object.keys(S.actInfo || {}).forEach(function (k) { S.actInfo[k].post = []; });
      if (S.dir) { S.dir.keys = {}; S.dir.offer = null; }
    }
    if (!S.goal && (S.plan.year || S.plan.month)) S.goal = { id: "g" + (++S.seq), since: S.day, basics: [] };
    log(S, now, "plan", null);
    return S.plan;
  }
  /* v5.2 2장 (사용자 2026-12-20): 목표와 이어진 기초 수련은 플레이어가 성장 목표에서 직접 고른다. 이은 뒤의 실제 수행만 그 목표의 진전이다(연결만으로 진전이 생기지 않는다).
     links = [{ id, from, base, to }]: from 날부터 센다. from 날에는 이을 때 이미 해 둔 수행(base)보다 더 해야 센다. to(끊은 날)부터는 세지 않는다. 지난 연결 기록은 남는다.
     보상은 기존 수련 보상 그대로다(진전에는 보상이 없어 두 번 주는 일이 없다). */
  function rankOf(S, day, id) { var r = result(defOf(S, id), ((S.days[day] || {}).q || {})[id] || null); return r === "PERFECT" ? 2 : r === "ASTEP" ? 1 : 0; }
  function setGoalBasics(S, ids, now) {
    tick(S, now); var g = S.goal; if (!g) throw err("NO_GOAL");
    var nx = (ids || []).filter(function (id, k, arr) { return arr.indexOf(id) === k && CFG.BASIC.some(function (b) { return b.id === id; }); }), L = g.links || (g.links = []);
    L.forEach(function (l) { if (!l.to && nx.indexOf(l.id) < 0) l.to = S.day; });
    nx.forEach(function (id) { if (!L.some(function (l) { return l.id === id && !l.to; })) L.push({ id: id, from: S.day, base: rankOf(S, S.day, id) }); });
    g.basics = nx; log(S, now, "goal_basics", { n: nx.length });
    return g.basics;
  }
  /* v4 (E07): 적은 일은 그날의 장(tmNote)에 남는다. "내일 할 일에 담기"를 고른 때만(diaryOnly 아님) 다음 게임 일자의 "오늘 시간을 내기로 한 일"에 들어간다.
     같은 날 다시 저장하면 그날 계획을 바꿔 쓴다(쌓이지 않는다). 같은 글은 한 번만 둔다.
     v5: 항목마다 번호(id)가 있다. list 의 항목은 글이거나 { text, id } (오늘의 일을 이어받은 것). 번호는 계획을 적을 때 정해져 다음 날 그대로 쓰인다.
     미루기: 오늘 마치지도 진전하지도 못한 일을 내일로 넘기면 그 행동의 미룬 날짜에 오늘을 적는다(날짜당 한 번). 조금 진행한 일을 이어 가는 것, 문구 수정, 일기장 전용은 세지 않는다. */
  function actInfo(S, id) { var m = S.actInfo || (S.actInfo = {}); return m[id] || (m[id] = { post: [] }); }
  function setTomorrow(S, list, now, diaryOnly) {
    tick(S, now);
    var D = dayOf(S, S.day), texts = [], ids = [], prev = D.tmIds || [], prevT = D.tomorrow && D.tomorrow.length ? D.tomorrow : (D.tmNote || []);
    (list || []).forEach(function (x) {
      var text = clip(x && typeof x === "object" ? x.text : x, 40), id = x && typeof x === "object" ? x.id : null;
      if (!text || texts.indexOf(text) >= 0 || texts.length >= DR.actsMax || (id && ids.indexOf(id) >= 0)) return;     // v5.2: 하루 상한 3 (오늘 직접 · 내일 예약 · 이어 하기 모두 같은 상한)
      if (!id) { var k = prevT.indexOf(text); id = k >= 0 && prev[k] && ids.indexOf(prev[k]) < 0 ? prev[k] : "a" + (++S.seq); }   // 같은 날 다시 저장: 같은 글은 같은 번호
      texts.push(text); ids.push(id);
    });
    D.tmNote = texts; D.tmIds = ids; D.tomorrow = diaryOnly ? [] : texts;
    Object.keys(S.actInfo || {}).forEach(function (k) { var p = S.actInfo[k].post, at = p.indexOf(S.day); if (at >= 0) p.splice(at, 1); });
    if (!diaryOnly) (D.acts || []).forEach(function (a) { if (ids.indexOf(a.id) >= 0 && a.st !== "done" && a.st !== "prog") actInfo(S, a.id).post.push(S.day); });
    log(S, now, "tomorrow", { n: D.tomorrow.length });
    return texts;
  }
  /* 오늘 시간을 내기로 한 일 (v5): 그날의 목록은 D.acts = [{ id, text, st, note, from }].
     st: null(아직 모름) · "done"(마쳤어) · "prog"(조금 진행했어) · "miss"(오늘은 못 했어 — 직접 고른 때만) · "later"(나중에 적을래).
     새 하루가 열릴 때 바로 전날 "내일 할 일에 담기"로 정한 것만 들어온다. 더 오래된 계획이나 지난 미완료 목록은 넘어오지 않는다(이어 하려면 직접 고른다). */
  function ensureActs(S) {
    var D = dayOf(S, S.day); if (D.acts) return D.acts;
    var P = S.days[addDays(S.day, -1)], did = D.did || {};
    D.acts = P && P.tomorrow ? P.tomorrow.map(function (text, i) { var x = { id: (P.tmIds && P.tmIds[i]) || "a" + (++S.seq), text: text, st: did[i] ? "done" : null, note: "", from: "plan" }, pv = prevOf(S, x.id, S.day); if (pv) x.prev = pv; return x; }) : [];
    return D.acts;
  }
  /* 그 행동의 가장 최근 기록(이어 갈 때 멈춘 곳을 보여 준다. v5.2 '다시 시작하기'는 진행 기록을 보존한다: 지난 날의 기록은 그대로 두고, 오늘 항목에 멈춘 곳만 함께 보인다) */
  function prevOf(S, id, before) {
    for (var i = 1; i <= 60; i++) { var d = addDays(before, -i), a = (S.days[d] && S.days[d].acts) || [];
      for (var j = a.length - 1; j >= 0; j--) if (a[j].id === id && (a[j].st || a[j].note)) return { day: d, st: a[j].st || null, note: a[j].note || "" }; }
    return null;
  }
  function visActs(a) { return (a || []).filter(function (x) { return !x.off; }); }      // off: 목록이 찼을 때 바꿔서 오늘 목록에서만 내린 항목(기록은 남는다)
  function todayActs(S) {
    var D = S.days[S.day], a = D && D.acts && visActs(D.acts);
    if (!a) { var P = S.days[addDays(S.day, -1)], did = (D && D.did) || {}; a = P && P.tomorrow ? P.tomorrow.map(function (text, i) { return { id: null, text: text, st: did[i] ? "done" : null, note: "" }; }) : []; }
    if (!a.length) return null;
    return { from: addDays(S.day, -1), list: a.map(function (x) { return { id: x.id, text: x.text, did: x.st === "done", st: x.st || null, note: x.note || "", from: x.from, prev: x.prev || null }; }) };
  }
  function findAct(S, id, day) { var D = S.days[day || S.day], a = (D && D.acts) || []; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  // 어디까지 왔는지 직접 고른다. 지난 날의 일도 뒤늦게 고칠 수 있다(신호는 저장된 기록에서 그때그때 다시 센다). 마쳤거나 진전했으면 그 행동의 미루기 횟수는 0으로 돌아간다.
  function setAct(S, id, st, now, day) {
    tick(S, now);
    if ([null, "done", "prog", "miss", "later"].indexOf(st) < 0) throw err("BAD_STATE");
    var a = findAct(S, id, day); if (!a) throw err("NO_ACT");
    a.st = st; if (st === "done" || st === "prog") actInfo(S, id).post = [];
    log(S, now, "act", { id: id, st: st });
    return a;
  }
  function setActNote(S, id, note, now, day) { tick(S, now); var a = findAct(S, id, day); if (!a) throw err("NO_ACT"); a.note = clip(note, 200); return a; }
  function setDid(S, i, on, now) {
    tick(S, now);
    var a = visActs(dayOf(S, S.day).acts); if (!a[i]) throw err("NO_ACT");
    setAct(S, a[i].id, on ? "done" : null, now);
    var D = dayOf(S, S.day); D.did = D.did || {}; D.did[i] = !!on;
    return D.did;
  }
  /* 오늘 목록에 한 가지를 넣는다(직접 고른 일만). 같은 행동(같은 번호나 같은 글)이면 새로 만들지 않고 그 항목을 돌려준다(화면은 그 항목을 연다).
     v5.2 4장: 하루 상한 actsMax(3). 찼으면 ACT_FULL — 화면이 하나를 바꿀지 묻는다(replaceAct). 업데이트 전에 4~5개를 담아 둔 날은 지우지 않고, 3개 아래로 내려가기 전에는 늘리지 않는다.
     기존 계획은 지우지도 완료하지도 않는다. */
  function sameAct(x, id, v) { return (!!id && x.id === id) || (!!v && x.text === v); }
  function newAct(S, v, id) { var x = { id: id || "a" + (++S.seq), text: v, st: null, note: "", from: id ? "carry" : "today" }, pv = id ? prevOf(S, id, S.day) : null; if (pv) x.prev = pv; return x; }
  function addAct(S, text, now, id) {
    tick(S, now);
    var a = ensureActs(S), v = clip(text, 40), i;
    for (i = 0; i < a.length; i++) if (sameAct(a[i], id, v)) {
      if (a[i].off) { if (visActs(a).length >= DR.actsMax) throw err("ACT_FULL"); a[i].off = false; log(S, now, "act_back", { id: a[i].id }); }
      return a[i];
    }
    if (!v) throw err("NO_TEXT");
    if (visActs(a).length >= DR.actsMax) throw err("ACT_FULL");
    var x = newAct(S, v, id); a.push(x); log(S, now, "act_add", { id: x.id });
    return x;
  }
  // 목록이 찼을 때 하나를 바꾼다. 바뀐 항목은 지우지 않고 오늘 목록에서만 내린다(off). 그날 남긴 결과 · 메모 · 진전은 그대로 남고 '이어서 하기'에서 다시 고를 수 있다.
  function replaceAct(S, outId, text, now, id) {
    tick(S, now);
    var a = ensureActs(S), v = clip(text, 40), out = null, ex = null, i;
    for (i = 0; i < a.length; i++) { if (a[i].id === outId && !a[i].off) out = a[i]; if (!ex && sameAct(a[i], id, v)) ex = a[i]; }
    if (ex && !ex.off) return ex;
    if (!out) throw err("NO_ACT");
    if (!ex && !v) throw err("NO_TEXT");
    out.off = true; log(S, now, "act_swap", { out: out.id });
    if (ex) { ex.off = false; return ex; }
    var x = newAct(S, v, id); a.push(x); log(S, now, "act_add", { id: x.id });
    return x;
  }
  // 지난번에 마치지 못한 일 (최근 days 일, 행동마다 가장 최근 것 하나, 오늘 목록에 있는 것은 빼고, 최근 순)
  function openActs(S, days, max) {
    var out = [], seen = {}, i, D, today = (S.days[S.day] && S.days[S.day].acts) || [];
    today.forEach(function (a) { if (!a.off) seen[a.id] = 1; });          // 오늘 목록에서 내린 항목(off)은 다시 고를 수 있게 보인다
    for (i = 0; i <= (days || 30) && out.length < (max || 5); i++) {
      D = S.days[addDays(S.day, -i)];
      ((D && D.acts) || []).forEach(function (a) { if (seen[a.id]) return; seen[a.id] = 1; if (a.st !== "done" && out.length < (max || 5)) out.push({ id: a.id, text: a.text, st: a.st || null, note: a.note || "", day: addDays(S.day, -i) }); });
    }
    return out;
  }
  // 마지막으로 진행한 일 (마쳤거나 진행했거나 메모를 남긴 가장 최근의 일)
  function lastWork(S, days) {
    for (var i = 0; i <= (days || 60); i++) {
      var d = addDays(S.day, -i), a = ((S.days[d] && S.days[d].acts) || []).filter(function (x) { return x.st === "done" || x.st === "prog" || x.note; });
      if (a.length) return { day: d, text: a[a.length - 1].text, st: a[a.length - 1].st || null, note: a[a.length - 1].note || "", id: a[a.length - 1].id };
    }
    return null;
  }

  /* ---------- 방향 점검 (v5 3~5장) ----------
     기록은 말을 걸 시점을 정하는 데만 쓴다. 판단은 플레이어가 한다. 점수나 등급은 만들지 않는다. 경험치 · 능력치 · 나무 · 열매에는 손대지 않는다.
     날짜별 집계는 이미 끝난 날만 쓴다(오늘은 세지 않는다). 확인할 수 없는 것은 '모름'이고 못 한 것으로 치지 않는다. */
  // 그날 현재 목표 쪽으로 진전이 있었나: 마쳤거나 조금 진행한 행동, 직접 남긴 진전, 목표와 이어 둔 기초 수련의 수행
  function progressOn(S, day) {
    var D = S.days[day], g = S.goal; if (!D || (g && day < g.since)) return false;
    if ((D.acts || []).some(function (a) { return a.st === "done" || a.st === "prog"; })) return true;
    if (!D.acts && D.did && Object.keys(D.did).some(function (k) { return D.did[k]; })) return true;                 // v5 이전의 체크
    if (g && (D.prog || []).some(function (p) { return p.goal === g.id; })) return true;
    return !!g && (g.links || []).some(function (l) {                // 이어 둔 기간의 실제 수행만(연결한 날은 이을 때보다 더 했을 때만)
      if (day < l.from || (l.to && day >= l.to)) return false;
      var r = rankOf(S, day, l.id); return day === l.from ? r > (l.base || 0) : r > 0;
    });
  }
  // 미기록 진전을 뒤늦게 남긴다(지난 날도 된다). 그 기간의 신호는 다시 세어진다.
  function addProgress(S, day, text, now) {
    tick(S, now);
    if (!S.goal) throw err("NO_GOAL"); if (day > S.day) throw err("FUTURE");
    var D = dayOf(S, day); (D.prog || (D.prog = [])).push({ goal: S.goal.id, text: clip(text, 200), t: now });
    log(S, now, "progress", { day: day });
    return D.prog;
  }
  function setDirPick(S, idx, now) { tick(S, now); dayOf(S, S.day).d03 = idx; }     // D03 의 답: 0 살고 싶은 하루 · 1 피하고 싶은 하루 · 2 아직 잘 모르겠어
  function signals(S) {
    var out = {}, g = S.goal, i, d, D, a, dates = [], ok = true;
    // 1) 핵심 행동을 못 한 날: 마감된 N일 연속, 계획이 있었고 모두 "오늘은 못 했어"라고 직접 고름. 빈 체크 · 나중에 적을래 · 계획 없는 날 · 쉬어 간 날은 연속을 끊는다
    for (i = 1; i <= DR.missDays; i++) {
      d = addDays(S.day, -i); D = S.days[d]; a = D && D.acts && visActs(D.acts);
      if (!a || !a.length || (g && d < g.since) || !a.every(function (x) { return x.st === "miss"; })) { ok = false; break; }
      dates.push(d);
    }
    if (ok) out.miss = { key: "miss:" + dates[0] };
    // 2) 같은 일 미루기: 같은 번호의 행동을 서로 다른(끝난) 날짜에 N회 직접 미룸
    Object.keys(S.actInfo || {}).forEach(function (id) {
      var p = S.actInfo[id].post.filter(function (x) { return x < S.day && (!g || x >= g.since); });      // 끝난 날만, 지금 목표를 정한 뒤만(소급하지 않는다)
      if (p.length >= DR.postponeTimes && !out.post) out.post = { key: "post:" + id + ":" + p[p.length - 1], id: id };
    });
    // 3) 기초 수련에 집중한 기간: 최근 N일(모두 현재 목표를 정한 뒤) 기록한 활동이 기초 수련뿐이고 목표 쪽 진전 기록이 없음
    // 4) 스스로 느낀 방향: 최근 7일 중 서로 다른 2일 이상 D03 에서 '피하고 싶은 하루'
    var basic = null, other = false, prog = false, avoid = [];
    for (i = 1; i <= Math.max(DR.basicOnlyDays, DR.avoidWindowDays, DR.gapDays); i++) {
      d = addDays(S.day, -i); D = S.days[d]; if (!D) continue;
      if (i <= DR.avoidWindowDays && D.d03 === 1) avoid.push(d);
      if (i <= DR.basicOnlyDays) {
        if (progressOn(S, d)) prog = true;
        CFG.BASIC.forEach(function (b) { var r = result(b, (D.q || {})[b.id] || null); if ((r === "PERFECT" || r === "ASTEP") && !basic) basic = d; });
        S.extras.forEach(function (e) { var r = result(defOf(S, e.id), (D.q || {})[e.id] || null); if (r === "PERFECT" || r === "ASTEP") other = true; });
      }
    }
    var whole = !!g && g.since <= addDays(S.day, -DR.basicOnlyDays);
    if (whole && basic && !other && !prog) out.basic = { key: "basic:" + basic };
    if (avoid.length >= DR.avoidDays) out.avoid = { key: "avoid:" + avoid.join(",") };
    // 5) 결과나 진행 기록의 공백: 목표를 정한 지 N일 이상이고 최근 N일 진전 기록이 없음. 자동 질문은 없고 회고에서 미기록 진전을 남길 선택지만 준다
    if (g && g.since <= addDays(S.day, -DR.gapDays)) { var any = false; for (i = 1; i <= DR.gapDays; i++) if (progressOn(S, addDays(S.day, -i))) any = true; if (!any && !progressOn(S, S.day)) out.gap = true; }
    return out;
  }
  function dirOf(S) { var st = S.dir || (S.dir = {}); if (!st.keys) st.keys = {}; if (!st.log) st.log = []; return st; }
  /* 오늘 건넬 방향 질문 하나(없으면 null). 겹치면 자기 관찰 → 반복 미루기 → 핵심 행동 미수행 → 기초 수련만 순서로 하나만.
     하루 한 번 이내, 제안 사이 간격 suggestEveryDays 일. 같은 근거(key)로는 다시 묻지 않는다. 돌아온 날(환영 대화)에는 묻지 않는다. 직접 열기는 언제나 된다. */
  function dirSuggest(S) {
    var st = S.dir || {}, sig = signals(S), order = ["avoid", "post", "miss", "basic"], pick = null;
    if (st.back && st.back.day === S.day) return null;
    if (st.offer && st.offer.day === S.day) return st.offer.closed ? null : st.offer;
    if (st.offer && dayDiff(st.offer.day, S.day) < DR.suggestEveryDays) return null;
    order.forEach(function (k) { if (!pick && sig[k] && !(st.keys && st.keys[sig[k].key])) pick = { day: S.day, sig: k, key: sig[k].key }; });
    return pick;
  }
  function dirOffer(S, pick, now) { tick(S, now); var st = dirOf(S); st.offer = { day: S.day, sig: pick.sig, key: pick.key, closed: false }; st.keys[pick.key] = S.day; var ks = Object.keys(st.keys); if (ks.length > 40) ks.slice(0, ks.length - 40).forEach(function (k) { delete st.keys[k]; }); return st.offer; }
  // 답했거나 닫았다. 답은 기록으로만 남고 어디에도 점수로 쓰이지 않는다(넘어가기 · 무응답을 부정적인 신호로 쓰지 않는다)
  function dirClose(S, ans, now) { tick(S, now); var st = dirOf(S); if (st.offer && st.offer.day === S.day) st.offer.closed = true; st.log.push({ day: S.day, ans: ans || "close", t: now }); if (st.log.length > 200) st.log.splice(0, st.log.length - 200); }
  /* 접속 표시. 마지막 접속 뒤 현실 시간 awayDays 일 이상 지나 다시 열었으면 돌아온 날로 적는다(환영 대화를 한 번 건넬 근거). 미접속을 미수행 일수로 바꾸지 않는다. */
  function touchOpen(S, now) {
    var last = S.lastOpen || (S.ledger && S.ledger.length ? S.ledger[S.ledger.length - 1].t : S.createdAt) || now, gap = Math.floor((now - last) / (24 * H));
    S.lastOpen = now;
    if (gap >= DR.awayDays) dirOf(S).back = { day: questDay(now), days: gap, seen: false };
    else if (gap >= DR.shortAwayDays) dirOf(S).short = { day: questDay(now), days: gap };       // 며칠(짧게) 쉬었다 온 날: v4 의 한마디만. 긴 미접속의 환영과 겹치지 않는다
    return gap;
  }
  function backSeen(S, now) { tick(S, now); var st = dirOf(S); if (st.back) st.back.seen = true; }

  /* ---------- 자기성찰 대화 (질문·화면 문구 통합본 v4, 사용자 2026-12-20) ----------
     M(아침) · D(낮) · W(산책) · E(저녁) · RULE(원칙)의 답을 둔다. 능력 분석 문항(R · B · Q · A · S)과 섞이지 않는다.
     답의 내용과 미응답은 경험치 · 능력치 · 퀘스트 결과에 쓰지 않는다. 사건 기록(ledger)에는 번호만 남기고 글은 남기지 않는다. */
  function clipLong(v, n) { return String(v == null ? "" : v).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n); }
  function talkOf(S) {
    var t = S.talk || (S.talk = {});
    ["a", "line", "seen"].forEach(function (k) { if (!t[k]) t[k] = {}; });
    return t;
  }
  // 예전 시작 화면의 직접 쓰기 네 칸 → M01 · '진짜 원하는 것'(desire, 따로 보존) · M05 · M12. 한 번만 옮기고, 이미 답이 있으면 덮지 않는다. 원래 저장은 그대로 둔다.
  function importExplore(S, ex, now) {
    var t = talkOf(S); if (t.imported || !ex) return false;
    var map = { dissat: "M01", anti: "M05", vision: "M12" }, any = false;
    Object.keys(map).forEach(function (k) { var v = clipLong(ex[k], 2000); if (v && !t.a[map[k]]) { t.a[map[k]] = { text: v, t: ex.at || now, old: true }; any = true; } });
    var d = clipLong(ex.desire, 2000); if (d) { t.desire = d; any = true; }
    t.imported = true; return any;
  }
  // stay = "저장하고 나가기": 글은 남기되 그 문항에 머문다(다음에 그 자리에서 이어 간다)
  function setTalk(S, id, text, now, stay) {
    tick(S, now);
    var t = talkOf(S), v = clipLong(text, 2000);
    if (v) t.a[id] = { text: v, t: now, day: S.day }; else delete t.a[id];
    if (!stay) t.seen[id] = 1;
    log(S, now, "talk", { id: id });
    return t.a[id] || null;
  }
  function setTalkLine(S, id, text, now, stay) { tick(S, now); var t = talkOf(S), v = clip(text, 120); if (v) t.line[id] = v; else delete t.line[id]; if (!stay) t.seen[id] = 1; return v; }
  function talkNext(S, ids) { var t = talkOf(S); for (var i = 0; i < ids.length; i++) if (!t.seen[ids[i]]) return ids[i]; return null; }
  function talkCount(S, ids) { var t = talkOf(S), n = 0; ids.forEach(function (id) { if (t.seen[id]) n++; }); return n; }
  // M14: "이번 주에 해 볼래" → 성장 목표의 이번 주 행동으로 보관. "생각만 남길래" → 그날 일기장에만. 추가 퀘스트는 만들지 않는다.
  function setWeek(S, q, text, keep, now) {
    tick(S, now);
    var t = talkOf(S), v = clip(text, 120); t.seen.M14 = 1;
    if (v) t.a.M14 = { text: v, t: now, day: S.day }; else delete t.a.M14;
    if (keep && v) { t.week = { text: v, t: now, day: S.day }; addNote(S, "M14", q, "", now); }
    else { t.week = null; addNote(S, "M14", q, v, now); }
    return t.week;
  }
  // 그날 일기장에 질문과 답을 함께 남긴다. 같은 번호는 그날 한 번만(다시 쓰면 바꿔 쓴다). 답이 비면 남기지 않는다(빈 일기를 만들지 않는다).
  function addNote(S, id, q, a, now) {
    tick(S, now);
    var D = dayOf(S, S.day), v = clipLong(a, 600), list = (D.talk || []).filter(function (x) { return x.id !== id; });
    if (v) list.push({ id: id, q: clip(q, 200), a: v, t: now });
    if (list.length || D.talk) D.talk = list;
    return v ? list[list.length - 1] : null;
  }
  // 시간별 짧은 대화: list = [{ id, at: "13:30" }] (켜 둔 것만). 지금이 그 시각부터 obsWindowMin 분 안이고 오늘 아직 건네지 않은 것 하나. 지난 것은 건너뛴다.
  function obsDue(S, now, list) {
    var d = new Date(now), m = d.getHours() * 60 + d.getMinutes(), seen = (S.days[S.day] && S.days[S.day].obsSeen) || {}, hit = null;
    if (questDay(now) !== S.day) return null;
    (list || []).forEach(function (o) { var p = o.at.split(":"), s = +p[0] * 60 + +p[1]; if (m >= s && m < s + T.obsWindowMin && !seen[o.id]) hit = o.id; });
    return hit;
  }
  function obsMark(S, id, now) { tick(S, now); var D = dayOf(S, S.day); (D.obsSeen || (D.obsSeen = {}))[id] = 1; }
  // 마지막으로 퀘스트 기록을 남긴 날에서 오늘까지 며칠인가 (기록이 없으면 0)
  function awayDays(S) {
    var last = null;
    Object.keys(S.days).forEach(function (d) { if (d < S.day && Object.keys(S.days[d].q || {}).length && (last === null || d > last)) last = d; });
    return last === null ? 0 : dayDiff(last, S.day);
  }
  function setRest(S, qid, on, now) {
    tick(S, now);
    var def = defOf(S, qid), rec = recOf(S, S.day, qid);
    if (S.timer && S.timer.qid === qid) throw err("TIMER_BUSY");
    if (on && def.kind !== "single" && rec.secs > 0) throw err("HAS_TIME");
    rec.rest = !!on; if (on) rec.done = false;
    log(S, now, "rest", { q: qid, on: !!on });
    return credit(S, S.day, qid, now);
  }
  // 당일 기록 전체 삭제. 방식 고정은 4시까지 유지 (STEP 18).
  function clearRecord(S, qid, now) {
    tick(S, now);
    if (S.timer && S.timer.qid === qid) throw err("TIMER_BUSY");
    var rec = recOf(S, S.day, qid);
    rec.secs = 0; rec.done = false; rec.rest = false; rec.photos = []; rec.memos = [];
    log(S, now, "clear", { q: qid });
    return credit(S, S.day, qid, now);
  }
  function addMemo(S, qid, text, now) { tick(S, now); var r = recOf(S, S.day, qid), m = { id: "m" + (++S.seq), text: text || "", t: now }; r.memos.push(m); return m; }
  function setMemo(S, qid, id, text, now) { tick(S, now); recOf(S, S.day, qid).memos.forEach(function (m) { if (m.id === id) m.text = text; }); }
  function delMemo(S, qid, id, now) { tick(S, now); var r = recOf(S, S.day, qid); r.memos = r.memos.filter(function (m) { return m.id !== id; }); }
  function addPhoto(S, qid, pid, now) { tick(S, now); var p = { id: pid, t: now }; recOf(S, S.day, qid).photos.push(p); return p; }
  function delPhoto(S, qid, pid, now) { tick(S, now); var r = recOf(S, S.day, qid); r.photos = r.photos.filter(function (p) { return p.id !== pid; }); }
  function addShot(S, pid, now) { tick(S, now); var D = dayOf(S, S.day); (D.shots || (D.shots = [])).push({ id: pid, t: now }); log(S, now, "shot", { id: pid }); }
  function setAnswer(S, day, q, a, now) { var D = dayOf(S, day); if (D.closed && !(S.timer && S.timer.day === day)) throw err("CLOSED"); D.answer = { q: q, a: a, t: now }; }

  // ---------- 추가 퀘스트 (STEP 36–43) ----------
  function maxTarget(S, actId) {
    var a = actOf(actId), top = null, best = -1;
    for (var k in a.dist) if (a.dist[k] > best) { best = a.dist[k]; top = k; }
    return T.extraTargetBase + T.extraTargetPerStat * S.stats[top];
  }
  function addExtra(S, o, now) {
    tick(S, now);
    if (S.extras.length >= slotsAt(levelOf(S.exp), S)) throw err("NO_SLOT");
    if (!actOf(o.act)) throw err("BAD_ACT");
    if (!(o.target >= 1) || o.target > maxTarget(S, o.act) + 1e-9) throw err("BAD_TARGET");
    if (!o.days || !o.days.length) throw err("BAD_DAYS");
    var e = { id: "X" + (++S.seq), act: o.act, name: o.name || actOf(o.act).name, target: o.target, days: o.days.slice().sort(), since: S.day, lockUntil: addDays(S.day, L.lockDays) };
    S.extras.push(e); log(S, now, "extra_add", e); return e;
  }
  function editExtra(S, id, o, now) {
    tick(S, now);
    var e = null; S.extras.forEach(function (x) { if (x.id === id) e = x; }); if (!e) throw err("NO_EXTRA");
    var core = (o.act && o.act !== e.act) || (o.target != null && o.target !== e.target) || (o.days && o.days.join() !== e.days.join());
    if (core && S.day < e.lockUntil) throw err("LOCKED_7D");
    if (o.name) e.name = o.name;                                // 이름은 고정 대상이 아님
    if (core) {
      var act = o.act || e.act, tg = o.target != null ? o.target : e.target;
      if (!(tg >= 1) || tg > maxTarget(S, act) + 1e-9) throw err("BAD_TARGET");
      e.act = act; e.target = tg; if (o.days) e.days = o.days.slice().sort();
      e.lockUntil = addDays(S.day, L.lockDays); log(S, now, "extra_edit", e);
    }
    return e;
  }

  // ---------- 열매 ----------
  function fruitPhase(f, now) {
    if (f.state === "eaten") return "eaten";
    return (now - f.born) / 1000 >= T.fruitRipenSec ? "ground" : "grow";
  }
  function eatFruit(S, id, now) {
    for (var i = 0; i < S.fruits.length; i++) { var f = S.fruits[i];
      if (f.id === id && f.state !== "eaten" && fruitPhase(f, now) === "ground") { f.state = "eaten"; f.eatenAt = now; S.P += T.fruitP; log(S, now, "fruit_eaten", { id: id, P: T.fruitP }); return true; } }
    return false;
  }
  // 앱을 닫은 동안 떨어진 열매는 용사가 순서대로 먹은 것으로 한 번에 정산한다.
  function settleOffline(S, now, graceSec) {
    var n = 0;
    S.fruits.slice().sort(function (a, b) { return a.born - b.born; }).forEach(function (f) {
      if (f.state !== "eaten" && (now - f.born) / 1000 >= T.fruitRipenSec + graceSec) { if (eatFruit(S, f.id, f.born + (T.fruitRipenSec + graceSec) * 1000)) n++; }
    });
    return n;
  }

  // ---------- 요약 ----------
  function daySummary(S, day) {
    var ids = questsFor(S, day), D = dayOf(S, day), c = { PERFECT: 0, ASTEP: 0, REST: 0, NONE: 0 }, rows = [];
    ids.forEach(function (id) { var def = defOf(S, id), rec = D.q[id] || null, r = result(def, rec); c[r]++; rows.push({ id: id, def: def, rec: rec, res: r }); });
    return { rows: rows, count: c, total: ids.length };
  }
  function hasOpen(S) { var s = daySummary(S, S.day); return s.count.NONE + s.count.ASTEP > 0; }

  return { questDay: questDay, dayStart: dayStart, addDays: addDays, weekday: weekday, dayDiff: dayDiff,
    expCum: expCum, sleepS: sleepS, levelOf: levelOf, levelNeed: levelNeed, slotsAt: slotsAt,
    fresh: fresh, dayOf: dayOf, recOf: recOf, defOf: defOf, actOf: actOf, questsFor: questsFor, result: result, editable: editable,
    tick: tick, startTimer: startTimer, stopTimer: stopTimer, manualSet: manualSet, fixSecs: fixSecs, setDone: setDone, setRest: setRest,
    clearRecord: clearRecord, addMemo: addMemo, setMemo: setMemo, delMemo: delMemo, addPhoto: addPhoto, addShot: addShot, delPhoto: delPhoto, setAnswer: setAnswer,
    setPlan: setPlan, setTomorrow: setTomorrow, todayActs: todayActs, setDid: setDid, setGoalBasics: setGoalBasics,
    setAct: setAct, setActNote: setActNote, addAct: addAct, replaceAct: replaceAct, openActs: openActs, lastWork: lastWork,
    progressOn: progressOn, addProgress: addProgress, setDirPick: setDirPick, signals: signals, dirSuggest: dirSuggest, dirOffer: dirOffer, dirClose: dirClose, touchOpen: touchOpen, backSeen: backSeen,
    talkOf: talkOf, importExplore: importExplore, setTalk: setTalk, setTalkLine: setTalkLine, talkNext: talkNext, talkCount: talkCount, setWeek: setWeek, addNote: addNote,
    obsDue: obsDue, obsMark: obsMark, awayDays: awayDays,
    maxTarget: maxTarget, addExtra: addExtra, editExtra: editExtra, fruitPhase: fruitPhase, eatFruit: eatFruit, settleOffline: settleOffline,
    daySummary: daySummary, hasOpen: hasOpen };
});
