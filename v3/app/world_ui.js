// Dream Tree world tab (decision 141): the designed block world, the WORLD MANIFESTATION system window and the emergency
// quest offer, in the SYSTEM INTERFACE look of the v3 prototype (screens 10 and 11).
// No rule is made here. Every number on screen comes from ctx: level and fruit from the ledger (decision 6, decision 140),
// growth amplitude k and confirmed manifestations from Genesis Core 0.7.0. The emergency trigger is a demo rule (v3 5절:
// "발생 조건은 Genesis Core와 연동하며 구체 수식은 미확정") and is named "데모 규칙" on screen.
// Player text is set with textContent only (ctx.el attrs.text). No network, no randomness.
(function (root) {
  "use strict";
  var DAY_US = 86400000000;
  var KEY = "dreamtree.v1.emergency";                  // { world, seenEvents, n, pending, history }
  var HISTORY_MAX = 50;
  var SCENE = "scene/dream_block_dt.html?r=1211w";   // the game's copy of the designed block scene (vendor original unchanged): element forms, level-up wave
  var MOODS = [["pure", "순수한 처음"], ["bright", "밝은 세계"], ["dark", "고딕 세계"]];
  // v3 12.6 examples, offered in this order (demo rule). LUK is not linked: it keeps its own independent rule (decision 139)
  var EMERGENCIES = [
    { title: "생활 공간을 정비하십시오.", text: "혼란스러운 환경은 판단과 행동을 방해합니다. 주변의 장애물을 제거하십시오.", task: "주변 쓰레기 3개 정리하기", stats: ["WIL"] },
    { title: "새로운 인연을 확보하십시오.", text: "혼자서는 모든 위협에 대응할 수 없습니다.", task: "먼저 인사하기 3회", stats: ["EMP"] },
    { title: "지식을 확보하십시오.", text: "알지 못하는 위협에는 대응할 수 없습니다.", task: "새로운 지식 습득 20분", stats: ["INT"] }
  ];

  // ---------------------------------------------------------------- pure parts (tests/check_world_logic.js)
  // tree size by level (decision 6, changed by the user 2026-12-20: "레벨 하나에 나무가 더 눈에 띄게 자라도록 … 성장량을 변경해 줘"):
  // the share grows as the square root of the level share - fast while the tree is young, slower as it matures.
  // Lv 1 = 0 and Lv 60 = 1 stay (the scene's own range is 0.3..1; the tree scale G(L) after Lv 60, master spec 05, is unchanged).
  // Earlier: in proportion, (L - 1)/59 (about one block of height per level; backup/world_ui_pre_sqrtgrowth_20261220.js).
  function ratioOf(L) { return Math.sqrt(Math.max(0, Math.min(1, (L - 1) / 59))); }
  // tree size (decision 6 by level) with the Core's own-growth amplitude k (F-own, k = 1 + g >= 1, decision 70):
  // size share = min(1, sqrt((L - 1)/59) x (1 + 0.15 ln k)) - the main agent's demo rule (decision 141 follow-up: "니가 정해서")
  function growthOf(L, k) { var r = ratioOf(L) * (1 + 0.15 * Math.log(Math.max(1, k || 1))); return 0.3 + 0.7 * Math.min(1, r); }
  function growthPct(L) { return Math.round(100 * ratioOf(L)); }
  // local month, northern hemisphere
  function seasonOf(ms) { var m = new Date(ms).getMonth(); return m >= 2 && m <= 4 ? "spring" : m >= 5 && m <= 7 ? "summer" : m >= 8 && m <= 10 ? "autumn" : "winter"; }
  function moodOf(m) { for (var i = 0; i < MOODS.length; i++) if (MOODS[i][0] === m) return m; return "pure"; }
  // the scene's #embed parameters, the same list as the earlier dreamFrame: fruit=0 first (the exact count follows through
  // the scene), slimes=0 (ecosystem after the demo), genesis=0 (the scene's own old root-wave effect is off: Core 0.7.0)
  function sceneHash(o) {
    var q = ["embed", "world=" + moodOf(o.mood), "growth=" + growthOf(o.level, o.k).toFixed(4), "level=" + o.level, "season=" + seasonOf(o.ms), "time=real",
             "character=" + (o.hero === "male" ? "male" : o.hero === "female" ? "female" : "none"), "action=auto", "fruit=0", "slimes=0", "genesis=0"];
    try { if (localStorage.getItem("dreamtree.v1.spin") === "0") q.push("spin=0"); } catch (e) { /* no storage */ }   // auto-rotation switched off by the player (user 2026-12-09)
    /* the scene's build and level buttons are for the admin only (user 2026-12-04): hidden unless the admin tab turned them on */
    try { if (!localStorage.getItem("dreamtree.v1.showbuild")) q.push("nobuild"); } catch (e) { q.push("nobuild"); }
    // the player's pets (chosen at the origin registration, user 2026-12-09): display only. No stored choice = the two default pets
    try { var pp = JSON.parse(localStorage.getItem("dreamtree.v1.pets") || "null"); if (pp) { q.push("dog=" + (pp.dog && pp.dog.on ? 1 : 0)); q.push("cat=" + (pp.cat && pp.cat.on ? 1 : 0)); if (pp.dog && pp.dog.on) { q.push("dogBreed=" + pp.dog.breed); q.push("dogCoat=" + pp.dog.coat); } if (pp.cat && pp.cat.on) q.push("catCoat=" + pp.cat.coat); } } catch (e) { /* no storage: default pets */ }
    if (o.sleep) q.push("sleep=1");
    // the origin's five-element shares (Core 0.7.0 originElements: 목 화 토 금 수) shape the tree (master handoff 2.4) and the Core's k
    if (o.elements) q.push("el=" + o.elements.map(function (x) { return (+x).toFixed(4); }).join(","));
    if (o.k && o.k !== 1) q.push("corek=" + (+o.k).toFixed(6));
    var at = atomsParam(o.atoms); if (at) q.push("atoms=" + at);
    // today's resonance (development note 2026-12-09): the tree's posture and aura, and the needed element's colours. Display values only.
    if (o.reso) { q.push("resonance=" + o.reso.resonance); if (o.reso.need) q.push("need=" + o.reso.need); /* the needed-colour flowers on the leaves are off (user 2026-12-09 "나뭇잎 색도 알록달록하니까 역겨움"): needNow / needK are no longer sent to the scene; the reading itself and the panel text are unchanged */ if (o.reso.resoScore) q.push("resoScore=" + o.reso.resoScore); }
    return q.join("&");
  }
  // the origin's personal resonance nodes (Core originAtoms) -> the scene's atoms= (each node: branch letter, pillar, element,
  // mass, frequency, phase): the tree's limbs grow from the player's own chart (decision 141 supplement 2)
  function atomsParam(A) {
    var list = A && A.atoms ? A.atoms : A; if (!list || !list.length) return "";
    return list.map(function (a) {
      var m = /^(stem|branch)\/(\d)(\/hidden\/\d+)?$/.exec(a.path); if (!m) return "";
      return (m[1] === "stem" ? "s" : m[3] ? "h" : "b") + m[2] + a.element + "," + (+(+a.mass).toFixed(4)) + "," + (+(+a.frequency).toFixed(4)) + "," + (+(+a.phase).toFixed(4));
    }).filter(Boolean).join(";");
  }
  // the scene shows the fruit places whose own threshold is below the value: a value between the N-th and the (N+1)-th
  // threshold shows exactly N fruits. null when no threshold could be read
  function fruitShare(onTree, thresholds) {
    var rs = (thresholds || []).slice().sort(function (x, y) { return x - y; }), places = rs.length;
    if (!places) return null;
    var n = Math.max(0, Math.min(onTree, places));
    return { places: places, shown: n, share: n === 0 ? 0 : n >= places ? 1 : (rs[n - 1] + rs[n]) / 2 };
  }
  function gameDay(atUs) { return (atUs / DAY_US).toFixed(1); }
  function channelText(c) { return c === "plus" ? "+ 채널" : c === "minus" ? "− 채널" : String(c); }

  function fresh(worldId) { return { world: worldId, seenEvents: 0, n: 0, pending: null, history: [] }; }
  function valid(st) { return !!st && typeof st === "object" && typeof st.seenEvents === "number" && typeof st.n === "number" && Array.isArray(st.history); }
  // demo rule: when the count of confirmed Core manifestations is larger than the count at the last offer, offer one
  // emergency quest (one at a time, rotating through EMERGENCIES). A new world (other createdUtcMs) starts over.
  function offerStep(st, count, worldId, now, day) {
    var changed = false, created = false;
    st = valid(st) ? JSON.parse(JSON.stringify(st)) : null;
    if (!st || st.world !== worldId) { st = fresh(worldId); changed = true; }
    if (!st.pending && count > st.seenEvents) {
      st.pending = { key: "E" + st.n, i: st.n % EMERGENCIES.length, from: st.seenEvents, events: count, at: now, day: day };
      st.seenEvents = count; changed = created = true;
    }
    return { state: st, changed: changed, created: created };
  }
  // answer the pending offer (key must match, else null: a stale button). Decline has no effect besides the record
  function answer(st, key, accepted, questId, now) {
    if (!valid(st) || !st.pending || st.pending.key !== key) return null;
    st = JSON.parse(JSON.stringify(st));
    var p = st.pending;
    st.history.push({ key: p.key, i: p.i, from: p.from, events: p.events, offeredAt: p.at, day: p.day, answeredAt: now,
                      result: accepted ? "accepted" : "declined", quest: accepted ? questId : null });
    if (st.history.length > HISTORY_MAX) st.history.splice(0, st.history.length - HISTORY_MAX);
    st.pending = null; st.n += 1;
    return st;
  }

  // ---------------------------------------------------------------- player text (master spec 17)
  // tr() through app/i18n.js; KO = the Korean source of this tab's keys (= data/i18n/ko.json, tests/check_i18n.js). Mood
  // names and the emergency examples are shared keys whose Korean is MOODS / EMERGENCIES above. Without DT_I18N (the
  // Node check) Korean is shown. Stored quest names stay Korean (ledger data); questLabel() shows them translated.
  var KO = /* i18n-ko */ {
    "world.frame": "꿈의 나무 (블록 세계)",
    "world.moods": "세계 분위기",
    "world.chan.plus": "+ 채널",
    "world.chan.minus": "− 채널",
    "world.manifest": "세계 발현",
    "world.fruitTitle": "성장의 결실",
    "world.step1": "확정된 개인 성장값",
    "world.step2": "성장 방출파",
    "world.step3": "Genesis 공명",
    "world.step4": "세계 발현",
    "world.growth": "나무 성장",
    "world.growthAria": "나무 성장 {p}%",
    "world.lv60": "Lv60에 다 자랍니다(결정 6: Lv60까지 레벨에 비례)",
    "world.lv60after": " · Lv60 뒤의 더딘 성장은 아직 그리지 않음",
    "world.nextCore": "이 근원 입력 방식은 다음 엔진 판에서 계산합니다.",
    "world.coreErr": "Core 읽기 오류: {e}",
    "world.k": "Core 성장 진폭 k",
    "world.unread": "읽지 못함",
    "world.count": "확정된 세계 발현",
    "world.unit": "건",
    "world.recent": "최근 발현",
    "world.gameDay": "게임 시간 {d}일",
    "world.recentN": "최근 {n}건 (새것부터)",
    "world.none": "아직 확정된 발현이 없습니다.",
    "world.fruit": "열매",
    "world.onTree": "나무에 {n}개",
    "world.growRipe": "자라는 중 · 익음",
    "world.eaten": "먹은 열매",
    "world.eatenV": "{n}개 = {p} P",
    "world.fruitNote": "열매는 능력치가 오른 날마다 하나 맺히고, 7일 뒤 익고, 하루 뒤 떨어집니다(데모 규칙, 결정 140)",
    "world.source": "레벨·열매는 성장 원장의 확정 기록, k·발현은 Genesis Core{v}에서 읽은 값입니다. Core는 개인 능력치를 바꾸지 않습니다.",
    "world.em.aria": "돌발 퀘스트",
    "world.em.alert": "예상하지 못한 위협이 감지되었습니다.",
    "world.em.linked": "연계 능력치: {list} · 수행을 기록하면 퀘스트 규칙으로 계산합니다",
    "world.em.demo": "데모 규칙",
    "world.em.why": " Genesis Core의 확정 발현이 지난 제안 때 {a}건에서 지금 {b}건으로 늘어 돌발 퀘스트 하나를 제안합니다. 발생 수식은 명세에서 아직 정하지 않았습니다(v3 5절).",
    "world.em.accept": "수락",
    "world.em.decline": "이번에는 거절",
    "world.em.fail": "돌발 퀘스트를 등록할 수 없습니다. 제안은 그대로 남아 있습니다.",
    "world.em.tag": "돌발",
    "world.moodNote": "분위기는 미적 방향이며 판결이 아닙니다(명세)"
  } /* /i18n-ko */;
  function I18() { return root && root.DT_I18N ? root.DT_I18N : null; }
  function fillKo(s, p) { return p ? s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] === undefined || p[k] === null ? m : String(p[k]); }) : s; }
  function tr(k, p) { var I = I18(); if (I && I.has(k)) return I.t(k, p); return KO[k] === undefined ? k : fillKo(KO[k], p); }
  function trd(k, ko, p) { var I = I18(); return I && I.has(k) ? I.t(k, p) : fillKo(ko, p); }
  function nm(v) { var I = I18(); return I ? I.num(v) : String(v); }
  function moodName(m) { return trd("world.mood." + m[0], m[1]); }
  function chanLabel(c) { return c === "plus" || c === "minus" ? tr("world.chan." + c) : String(c); }
  function emText(i, part) { return trd("world.em." + i + "." + part, EMERGENCIES[i][part]); }
  // a quest name as shown: the stored name of an emergency quest ("[돌발] title — task", Korean ledger data) in the
  // current language; bare = without the mark (the quest window's title). Other names are the player's own words.
  var EM_MARK = "[돌발]";
  function questLabel(name, bare) {
    var s = String(name === undefined || name === null ? "" : name);
    for (var i = 0; i < EMERGENCIES.length; i++) {
      if (s === EM_MARK + " " + EMERGENCIES[i].title + " — " + EMERGENCIES[i].task) {
        var t = emText(i, "title") + " — " + emText(i, "task");
        return bare ? t : "[" + tr("world.em.tag") + "] " + t;
      }
    }
    if (s.indexOf(EM_MARK) !== 0) return s;
    return bare ? (s.slice(EM_MARK.length).trim() || s) : "[" + tr("world.em.tag") + "]" + s.slice(EM_MARK.length);
  }

  // ---------------------------------------------------------------- helpers
  function win() { return typeof window !== "undefined" ? window : null; }
  function errText(e) { return e && (e.code || e.message) || String(e); }
  function toast(ctx, kind, text) { if (typeof ctx.toast === "function") { try { ctx.toast(kind, text); } catch (e) { /* toast is optional */ } } }
  function statLabel(id) {
    var P = root && root.DT_STAT_PALETTE, s = P && P.stats ? P.stats.filter(function (x) { return x.id === id; })[0] : null;
    return s ? trd("stat." + id, s.name_ko) + " " + id : id;
  }
  function coreVersion() { var E = root && root.DT_ENGINE; return E && E.info && E.info.coreVersion ? String(E.info.coreVersion) : ""; }
  function sleepDone(ctx) {
    var pv = ctx.preview();
    var s = pv && pv.statuses ? (pv.statuses.filter(function (x) { return x[0] === "M10"; })[0] || [])[1] : null;
    return s === "complete";
  }

  // ---------------------------------------------------------------- block world (vendor/dream_block_scene)
  function coreK(ctx) { try { var i = ctx.core && ctx.core(); return i && !i.error && isFinite(i.k) ? i.k : 1; } catch (e) { return 1; } }
  function sceneKey(ctx) {
    var W = win();
    return sceneHash({ hero: ctx.heroSex ? ctx.heroSex() : "none", mood: moodOf(ctx.world.mood), level: ctx.level(), ms: ctx.clock(), look: ctx.world.look, sleep: sleepDone(ctx), elements: ctx.elements ? ctx.elements.shares : null, k: coreK(ctx), atoms: ctx.originAtoms ? ctx.originAtoms() : null, reso: W.DT_RESONANCE && ctx.resonanceSource ? W.DT_RESONANCE.sceneParams(ctx) : null });
  }
  // the records made since the last look: lights fly to the tree, the poodle eats (display only). Called when the scene
  // becomes ready and, in the new shell (one lasting scene), each time the player comes back to the world
  function sceneGift(ctx, fr) {
    try { var gift = ctx.takeGift ? ctx.takeGift() : 0; if (gift) fr.contentWindow.postMessage({ dream: { gift: gift } }, "*"); } catch (x) { /* frame gone */ }
    try { var eat = ctx.takePetEat ? ctx.takePetEat() : 0; if (eat) fr.contentWindow.postMessage({ dream: { petEat: eat } }, "*"); } catch (x) { /* frame gone */ }
  }
  function sceneFrame(ctx) {
    var L = ctx.level(), mood = moodOf(ctx.world.mood), now = ctx.clock(), fs = ctx.fruit(), W = win();
    var growth = growthOf(L, coreK(ctx)), season = seasonOf(now);
    var fr = ctx.el("iframe", { class: "w-frame", title: tr("world.frame"), src: SCENE + "#" + sceneKey(ctx) });
    // fruit (decision 140): exactly the number on the tree, through the scene's fruit thresholds (aS.y)
    function onMsg(e) {
      if (!fr.isConnected) { W.removeEventListener("message", onMsg); return; }
      if (e.source !== fr.contentWindow || !e.data || e.data.dream !== "ready") return;
      var places = 0, share = 0, exact = null;
      try {
        var T = fr.contentWindow.dreamScene.debug.DreamTree, a = T && T.fruit && T.fruit.geometry.attributes.aS, rs = [];
        if (a) { for (var i = 1; i < a.array.length; i += 3) rs.push(a.array[i]); }
        exact = fruitShare(fs.onTree, rs);
        if (exact) { places = exact.places; share = exact.share; }
      } catch (x) { exact = null; }
      if (!exact) {                                       // thresholds not readable: the plain share N / places
        try { places = fr.contentWindow.dreamScene.info().fruits || 0; } catch (x) { places = 0; }
        share = places ? Math.min(1, fs.onTree / places) : 0;
      }
      try { fr.contentWindow.postMessage({ dream: { fruit: share } }, "*"); } catch (x) { /* frame gone */ }
      sceneGift(ctx, fr);                                  // today's records: lights fly to the tree; fallen fruit: the poodle goes to the tree and eats
      // the scene copies its fruit value into the drawing uniform only when time or season move: set the uniform now
      try { fr.contentWindow.dreamScene.debug.Foliage.uniforms.uFruit.value = share; } catch (x) { /* not readable */ }
      ctx.log("world", "나무 열매 표시: " + fs.onTree + "개 / 열매 자리 " + places + " → 값 " + share.toFixed(4) + (exact ? " (정확히 " + exact.shown + "개)" : " (비율)"));
      // the origin's elements and the Core's manifestations in the scene (app/world_link.js)
      try { if (W.DT_WORLD_LINK) W.DT_WORLD_LINK.apply(ctx, fr); } catch (x) { ctx.log("error", "근원 → 세계 연결 실패: " + errText(x)); }
      // the dot sky driven by the real sun's position (app/dot_sky.js; the photo-like sky of sky_link.js is no longer applied)
      try { if (W.DT_DOT_SKY) W.DT_DOT_SKY.apply(ctx, fr); } catch (x) { ctx.log("error", "하늘 연결 실패: " + errText(x)); }
      // the night sky: stars, the hero's star, the two satellites (app/night_link.js)
      try { if (W.DT_NIGHT_LINK) W.DT_NIGHT_LINK.apply(ctx, fr); } catch (x) { ctx.log("error", "밤하늘 연결 실패: " + errText(x)); }
    }
    if (W) W.addEventListener("message", onMsg);
    fr.addEventListener("load", function () {
      ctx.log("world", "꿈의 나무 장면: " + mood + ", 성장 " + growth.toFixed(3) + ", Lv " + L + ", " + season);
      // the scene's own build button and test level buttons stay hidden: the level comes from the ledger (decision 137)
      [0, 1500, 4000].forEach(function (ms) {
        setTimeout(function () { try { fr.contentWindow.postMessage({ dream: { buildUI: false } }, "*"); } catch (x) { /* frame gone */ } }, ms);
      });
    });
    return ctx.el("div", { class: "w-scene" }, [fr]);
  }

  function moodButtons(ctx) {
    var mood = moodOf(ctx.world.mood);
    return ctx.el("div", { class: "w-moods", role: "group", "aria-label": tr("world.moods") }, MOODS.map(function (m) {
      var on = mood === m[0];
      return ctx.el("button", { type: "button", class: "sys-btn w-mood" + (on ? " w-on" : ""), "aria-pressed": String(on), text: moodName(m), onclick: function () {
        if (moodOf(ctx.world.mood) === m[0]) return;     // already shown: no reload of the scene
        ctx.world.mood = m[0]; ctx.saveWorld(); ctx.log("world", "세계 분위기: " + m[1]); ctx.render();
      } });
    }));
  }

  // ---------------------------------------------------------------- WORLD MANIFESTATION (prototype screen 10, real values)
  function row(ctx, label, value, cls) {
    return ctx.el("div", { class: "sys-row w-row" }, [ctx.el("span", { class: "w-label", text: label }), ctx.el("span", { class: "w-val" + (cls ? " " + cls : ""), text: value })]);
  }
  function manifestWindow(ctx) {
    var el = ctx.el, L = ctx.level(), info = ctx.core(), fs = ctx.fruit();
    var w = el("section", { class: "sys-win w-win", "aria-label": tr("world.manifest") });
    w.appendChild(el("div", { class: "sys-cap w-center", text: "SYSTEM · WORLD MANIFESTATION" }));
    w.appendChild(el("hr", { class: "sys-hr" }));
    w.appendChild(el("h2", { class: "sys-title w-center", text: tr("world.fruitTitle") }));
    var steps = [tr("world.step1"), tr("world.step2"), tr("world.step3"), tr("world.step4")], chain = el("p", { class: "w-chain", "aria-label": steps.join(" → ") });
    steps.forEach(function (s, i) {
      if (i) chain.appendChild(el("span", { class: "w-arrow", "aria-hidden": "true", text: "→" }));
      chain.appendChild(el("span", { class: "w-step", "aria-hidden": "true", text: s }));
    });
    w.appendChild(chain);

    // personal growth (ledger): level and the tree size it gives (decision 6)
    var t1 = el("div", { class: "sys-tile w-tile" });
    t1.appendChild(row(ctx, tr("world.step1"), "LEVEL " + L, "blue"));
    t1.appendChild(row(ctx, tr("world.growth"), growthPct(L) + "%", "green"));
    t1.appendChild(el("div", { class: "w-meter", role: "img", "aria-label": tr("world.growthAria", { p: growthPct(L) }) }, [el("i", { style: "width:" + growthPct(L) + "%" })]));
    t1.appendChild(el("p", { class: "sys-muted w-small", text: tr("world.lv60") + (L > 60 ? tr("world.lv60after") : "") }));
    w.appendChild(t1);

    // Genesis Core: amplitude and confirmed manifestations
    var t2 = el("div", { class: "sys-tile w-tile" });
    if (info === null || info === undefined) {
      t2.appendChild(el("p", { class: "sys-muted", text: tr("world.nextCore") }));
    } else if (info.error) {
      t2.appendChild(el("p", { class: "red", text: tr("world.coreErr", { e: info.error }) }));
    } else {
      var evs = Array.isArray(info.events) ? info.events : [];
      t2.appendChild(row(ctx, tr("world.k"), typeof info.k === "number" && isFinite(info.k) ? nm(info.k.toFixed(6)) : tr("world.unread"), "blue"));
      t2.appendChild(el("div", { class: "w-count" }, [el("span", { class: "w-label", text: tr("world.count") }),
        el("span", { class: "sys-big gold w-big", text: nm(evs.length) }), el("span", { class: "w-unit", text: tr("world.unit") })]));
      if (evs.length) {
        var list = el("ul", { class: "w-events", "aria-label": tr("world.recent") });
        evs.slice(-3).reverse().forEach(function (ev) {
          var plus = ev.channel === "plus";
          list.appendChild(el("li", { class: "w-ev" }, [el("span", { text: tr("world.gameDay", { d: nm(gameDay(ev.at_us)) }) }),
            el("span", { class: "w-chan " + (plus ? "w-plus" : "w-minus"), text: chanLabel(ev.channel) })]));
        });
        t2.appendChild(el("p", { class: "sys-muted w-small", text: tr("world.recentN", { n: Math.min(3, evs.length) }) }));
        t2.appendChild(list);
      } else t2.appendChild(el("p", { class: "sys-muted w-small", text: tr("world.none") }));
    }
    w.appendChild(t2);

    // fruit (decision 140, demo rule)
    var t3 = el("div", { class: "sys-tile w-tile" });
    t3.appendChild(row(ctx, tr("world.fruit"), tr("world.onTree", { n: fs.onTree }), "gold"));
    var pips = el("div", { class: "w-pips", "aria-hidden": "true" }), shown = (fs.list || []).filter(function (f) { return f.state === "growing" || f.state === "ripe"; });
    shown.slice(-40).forEach(function (f) { pips.appendChild(el("span", { class: "w-pip " + (f.state === "ripe" ? "w-ripe" : "w-growing") })); });
    if (shown.length) t3.appendChild(pips);
    t3.appendChild(row(ctx, tr("world.growRipe"), fs.growing + " · " + fs.ripe));
    t3.appendChild(row(ctx, tr("world.eaten"), tr("world.eatenV", { n: fs.eaten, p: fs.P }), "gold"));
    t3.appendChild(el("p", { class: "sys-muted w-small", text: tr("world.fruitNote") }));
    w.appendChild(t3);

    var cv = coreVersion();
    w.appendChild(el("p", { class: "sys-muted w-small w-center", text: tr("world.source", { v: cv ? " " + cv : "" }) }));
    return w;
  }

  // ---------------------------------------------------------------- EMERGENCY QUEST (prototype screen 11)
  function emergencyOffer(ctx) {
    var info = ctx.core();
    if (!info || info.error || !Array.isArray(info.events)) return null;
    var worldId = ctx.world && ctx.world.createdUtcMs !== undefined ? ctx.world.createdUtcMs : null;
    var r = offerStep(ctx.load(KEY), info.events.length, worldId, ctx.clock(), ctx.today());
    if (r.changed) ctx.save(KEY, r.state);
    var p = r.state.pending;
    if (r.created) ctx.log("quest", "돌발 퀘스트 제안(데모 규칙): " + EMERGENCIES[p.i].title + " · 확정 발현 " + p.from + " → " + p.events + "건", { key: p.key });
    return p ? emergencyWindow(ctx, p) : null;
  }
  function emergencyWindow(ctx, p) {
    var el = ctx.el, qi = p.i % EMERGENCIES.length, q = EMERGENCIES[qi];
    var w = el("section", { class: "sys-win w-win w-emergency", "aria-label": tr("world.em.aria") });
    w.appendChild(el("div", { class: "sys-cap w-center", text: "SYSTEM · EMERGENCY QUEST" }));
    w.appendChild(el("hr", { class: "sys-hr" }));
    w.appendChild(el("p", { class: "red w-alert w-center", text: tr("world.em.alert") }));
    w.appendChild(el("h2", { class: "sys-title w-center", text: emText(qi, "title") }));
    w.appendChild(el("p", { class: "w-text", text: emText(qi, "text") }));
    w.appendChild(el("div", { class: "sys-tile w-tile w-task" }, [el("div", { class: "w-taskname", text: emText(qi, "task") }),
      el("small", { class: "sys-muted", text: tr("world.em.linked", { list: q.stats.map(statLabel).join(", ") }) })]));
    w.appendChild(el("p", { class: "sys-muted w-small" }, [el("span", { class: "w-demo", text: tr("world.em.demo") }),
      el("span", { text: tr("world.em.why", { a: p.from, b: p.events }) })]));
    var yes = el("button", { type: "button", class: "sys-primary w-accept", text: tr("world.em.accept") });
    var no = el("button", { type: "button", class: "sys-btn w-decline", text: tr("world.em.decline") });
    function current() { var st = ctx.load(KEY); return valid(st) && st.pending && st.pending.key === p.key ? st : null; }
    yes.addEventListener("click", function () {
      var st = current();
      if (!st) { ctx.render(); return; }                  // already answered (another tab or a double click)
      yes.disabled = no.disabled = true;
      var name = "[돌발] " + q.title + " — " + q.task, id = null;
      try { id = ctx.defineQuest(name, q.stats.slice()); } catch (e) { id = null; ctx.log("error", "돌발 퀘스트 등록 실패: " + errText(e)); }
      if (id === null || id === undefined || id === false || id === "") {
        yes.disabled = no.disabled = false;
        toast(ctx, "warn", tr("world.em.fail"));
        return;
      }
      ctx.save(KEY, answer(st, p.key, true, id, ctx.clock()));
      ctx.log("quest", "돌발 퀘스트 수락: " + name, { id: id, stats: q.stats, events: p.events });
      toast(ctx, "confirm", "QUEST ACCEPTED · " + questLabel(name));
      ctx.go("quests");
    });
    no.addEventListener("click", function () {
      var st = current();
      if (st) {
        ctx.save(KEY, answer(st, p.key, false, null, ctx.clock()));
        ctx.log("quest", "돌발 퀘스트 거절(효과 없음): " + q.title, { events: p.events });
      }
      // on the world tab only the window goes away, so the block world keeps running; elsewhere draw again
      var host = w.parentNode, inWorld = host && host.className && String(host.className).indexOf("w-world") >= 0;
      if (inWorld) host.removeChild(w); else ctx.render();
    });
    w.appendChild(el("div", { class: "w-actions" }, [yes, no]));
    return w;
  }

  // ---------------------------------------------------------------- the world tab
  function view(ctx) {
    var wrap = ctx.el("div", { class: "w-world" }), em = null;
    try { em = emergencyOffer(ctx); } catch (e) { ctx.log("error", "돌발 퀘스트 확인 실패: " + errText(e)); }
    if (em) wrap.appendChild(em);
    wrap.appendChild(sceneFrame(ctx));
    wrap.appendChild(moodButtons(ctx));
    wrap.appendChild(ctx.el("p", { class: "sys-muted w-small w-center", text: tr("world.moodNote") }));
    wrap.appendChild(manifestWindow(ctx));
    return wrap;
  }

  var api = { view: view, emergencyOffer: emergencyOffer, questLabel: questLabel, KEY: KEY,
              scene: sceneFrame, sceneKey: sceneKey, sceneGift: sceneGift, moodButtons: moodButtons, manifestWindow: manifestWindow,
              _logic: { growthOf: growthOf, growthPct: growthPct, seasonOf: seasonOf, moodOf: moodOf, sceneHash: sceneHash, fruitShare: fruitShare,
                        gameDay: gameDay, channelText: channelText, offerStep: offerStep, answer: answer, EMERGENCIES: EMERGENCIES, MOODS: MOODS } };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DT_WORLD_UI = api;
})(this);
