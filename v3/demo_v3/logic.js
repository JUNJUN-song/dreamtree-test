// Dream Tree 통합 데모 v3 — 규칙과 상태 변화 (순수 함수, 시계는 항상 인자로 받는다).
// 기준: DreamTree_Master_2026-12-13.md 의 퀘스트 v3 (STEP 03–43). 화면 코드는 여기 함수만 부른다.
(function (root, f) {
  if (typeof module === "object" && module.exports) module.exports = f(require("./config.js"));
  else root.DT_LOGIC = f(root.DT_CFG);
})(this, function (CFG) {
  var L = CFG.LOCKED, T = CFG.TEMP, H = 3600000;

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
      S.day = next; dayOf(S, next); log(S, edge, "day_open", { day: next }); changed = true;
    }
    dayOf(S, S.day);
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
  function setPlan(S, o, now) {
    tick(S, now);
    S.plan = S.plan || { year: "", month: "" };
    if (o.year !== undefined) S.plan.year = clip(o.year, 120);
    if (o.month !== undefined) S.plan.month = clip(o.month, 120);
    log(S, now, "plan", null);
    return S.plan;
  }
  function setTomorrow(S, list, now) {
    tick(S, now);
    var out = (list || []).map(function (x) { return clip(x, 40); }).filter(function (x) { return x; }).slice(0, 3);
    dayOf(S, S.day).tomorrow = out;
    log(S, now, "tomorrow", { n: out.length });
    return out;
  }
  // 오늘 시간을 내기로 한 일: 오늘보다 앞선 날 가운데 가장 최근에 적은 "내일 할 일"
  function todayActs(S) {
    var from = null;
    Object.keys(S.days).forEach(function (d) { var t = S.days[d].tomorrow; if (d < S.day && t && t.length && (from === null || d > from)) from = d; });
    if (from === null) return null;
    var did = (S.days[S.day] && S.days[S.day].did) || {};
    return { from: from, list: S.days[from].tomorrow.map(function (text, i) { return { text: text, did: !!did[i] }; }) };
  }
  function setDid(S, i, on, now) {
    tick(S, now);
    var a = todayActs(S); if (!a || !a.list[i]) throw err("NO_ACT");
    var D = dayOf(S, S.day); D.did = D.did || {}; D.did[i] = !!on;
    return D.did;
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
    setPlan: setPlan, setTomorrow: setTomorrow, todayActs: todayActs, setDid: setDid,
    maxTarget: maxTarget, addExtra: addExtra, editExtra: editExtra, fruitPhase: fruitPhase, eatFruit: eatFruit, settleOffline: settleOffline,
    daySummary: daySummary, hasOpen: hasOpen };
});
