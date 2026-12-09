// Memory diary tab (추억 일기장). Decision 141 (quest-form demo, menu 세계 / 퀘스트 / 스테이터스 / 일기장), built from the
// diary final handoff 2026-12-03 (sections 1, 2 J1-J15 subset, 3, 5), not as a brave-maker feature. Reused assets: the
// 9x9 pixel stickers (brave-maker art) and the photo store of the earlier draft.
//   J1  one book per real year: a shelf of year books; the selected year's pages
//   J4  pages only for days with a record: quest results in the ledger, a memo, photos, stickers or a special event
//   J5  special events of the demo, recomputed from the ledger every time (nothing stored apart): each level reached
//       (confirm events' xpTotal; the event belongs to the confirmed day) and the first fruit (fruit list's first day)
//   §5  one special event = exactly one collectible sticker and one factual auto line (facts only, no invented feelings)
//   J7  quick navigation: year shelf, month chips, a date list; a light page turn when a book opens
//   J8  simplified: a sticker is stored at fractions (x, y) of its page
//   J10 basic decorations (heart, star, tape) unlimited; collectibles limited to what events gave; a placed one is used
//       and comes back when removed; at most 12 stickers a page
// Storage: localStorage "dreamtree.v1.diary" {days: {date: {memo, photos: [ids], stickers: [{s, x, y}]}}, seen}
//   (seen = how many special events the diary has already announced, for the "new sticker" notice). Photos: IndexedDB
//   "dreamtree-photos" on this device only (long side <= 1280 px, at most 6 a day).
// DT_DIARY_LOGIC is pure (no DOM; module.exports in Node). DT_DIARY = {view(ctx), events(ctx), unseen(ctx), clearAll()}.
// Player text is set with textContent / value only. No Math.random, no network.
// Languages (master spec 17): the tab's texts go through tr() (app/i18n.js); dates through Intl in the chosen locale.
(function (root) {
  "use strict";

  // =================================================================== pure logic (no DOM)
  var LOGIC = (function () {
    var KEY = "dreamtree.v1.diary", MAX_PER_PAGE = 12, MAX_PHOTOS = 6, MAX_SIDE = 1280, MAX_MEMO = 1000;
    // 9x9 dots; palette letters in PAL of the view. basic = unlimited decoration (J10). The order of the collectible
    // ones is the order in which special events give them (the k-th event gives COLLECT_IDS[k mod n]).
    var STICKERS = [
      { id: "heart", name: "하트", basic: true, px: ".rr...rr./rrrr.rrrr/rwrrrrrrr/rrrrrrrrr/.rrrrrrr./..rrrrr../...rrr.../....r..../........." },
      { id: "star", name: "별", basic: true, px: "....y..../....y..../...yyy.../yyyyyyyyy/.yyyyyyy./..yyyyy../..yy.yy../.yy...yy./.y.....y." },
      { id: "tape", name: "테이프", basic: true, px: "........./........./ttttttttt/twtttttwt/ttttttttt/ttwtttwtt/ttttttttt/........./........." },
      { id: "sprout", name: "새싹", px: "........./.gg...gg./gggg.gggg/.gggdggg./....d..../....d..../..nnnnn../.nnnnnnn./..nnnnn.." },
      { id: "flower", name: "꽃", px: "...p.p.../..ppppp../.ppyyypp./..pyyyp../.ppyyypp./..ppppp../...pgp.../....g..../...gg...." },
      { id: "apple", name: "열매", px: ".....n.../....ng.../..rr.rr../.rrrrrrr./.rwrrrrr./.rrrrrrr./.rrrrrrr./..rrrrr../...r.r..." },
      { id: "clover", name: "네잎클로버", px: "..gg.gg../.ggggggg./.ggggggg./..ggggg../.ggggggg./.ggggggg./..gg.gg../....d..../...dd...." },
      { id: "tree", name: "나무", px: "...ggg.../.ggggggg./gggdggggg/ggggggdgg/.gdggggg./..ggngg../....n..../....n..../...nnn..." },
      { id: "moon", name: "달", px: "...yyy.../..yyy..../.yyy...../.yyy...../.yyy...../.yyy...../.yyyy..y./..yyyyy../...yyy..." },
      { id: "sun", name: "해", px: "y...o...y/.y.....y./...ooo.../..oyyyo../o.oyyyo.o/..oyyyo../...ooo.../.y.....y./y...o...y" },
      { id: "gem", name: "보석", px: "........./..ccccc../.cwcccbc./ccccccbbb/.cccbbbb./..ccbbb../...cbb.../....b..../........." },
      { id: "note", name: "음표", px: "....vvvvv/....v...v/....v...v/....v...v/....v...v/.vvvv.vvv/vvvvvvvvv/vvvv.vvvv/.vv...vv." },
      { id: "cat", name: "고양이", px: "o.......o/oo.....oo/ooooooooo/okoooooko/ooooooooo/ooowpwooo/.ooooooo./..ooooo../........." },
      { id: "crown", name: "왕관", px: "........./y...y...y/yy.yyy.yy/yyyyyyyyy/yryybyyry/yyyyyyyyy/ooooooooo/........./........." },
      { id: "sword", name: "검", px: ".......ss/......sss/.....sss./....sss../.n.sss.../.nnss..../..nn...../.n.nn..../n...n...." }
    ];
    var BY_ID = {}, BASIC_IDS = [], COLLECT_IDS = [];
    STICKERS.forEach(function (s) { BY_ID[s.id] = s; (s.basic ? BASIC_IDS : COLLECT_IDS).push(s.id); });
    // recorded statuses only; "unrecorded" is hidden
    var MARK = { complete: { m: "✓", t: "완료" }, attempt: { m: "△", t: "시도" }, rest: { m: "☾", t: "휴식" }, miss: { m: "✕", t: "미수행" } };
    var STATUS_ORDER = ["complete", "attempt", "rest", "miss"];
    var WEEK = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
    var DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var FIRST_FRUIT_TEXT = "꿈의 나무에 첫 열매가 맺혔다";

    function isDay(s) { return typeof s === "string" && DAY_RE.test(s); }
    function isBasic(id) { return !!(BY_ID[id] && BY_ID[id].basic); }
    function isCollectible(id) { return !!(BY_ID[id] && !BY_ID[id].basic); }
    function byDay(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
    function num01(v) { return typeof v === "number" && isFinite(v) && v >= 0 && v <= 1; }
    function hasContent(e) {
      return !!(e && ((typeof e.memo === "string" && e.memo.trim()) || (e.photos && e.photos.length) || (e.stickers && e.stickers.length)));
    }
    function cleanEntry(e) {
      if (!e || typeof e !== "object") return null;
      var out = {
        memo: typeof e.memo === "string" ? e.memo.slice(0, MAX_MEMO) : "",
        photos: Array.isArray(e.photos) ? e.photos.filter(function (p) { return typeof p === "string" && p.length > 0; }) : [],
        stickers: Array.isArray(e.stickers) ? e.stickers.filter(function (p) { return p && typeof p.s === "string" && num01(p.x) && num01(p.y); })
          .map(function (p) { return { s: p.s, x: p.x, y: p.y }; }) : []
      };
      var ob = cleanObs(e.obs); if (ob) out.obs = ob;
      return hasContent(out) || ob ? out : null;
    }
    /* First-look template (diary final handoff 2026-12-03, section 4 "Genesis Observation"): the design of a day's page is not
       decided until the page is first shown; then one of four templates is fixed and stored, and never drawn again.
         01 neat diary · 03 crossing diary · 07 free collage · 09 quiet margins  (the last digit of a prime above 5)
       Candidate rule "diary-obs/c1" (the handoff's adapter is itself a proposal to be verified, and the app has no root-wave
       channel for the diary): the day's resonance score at the first look picks the place in a fixed prime table
       (4096 primes above 5), shifted by the page's own day number so that pages first seen together still differ.
         i = (min(N - 1, floor(score / 100 * N)) + dayNumber(date)) mod N,  template = P[i] mod 10
       No random number is used. Without a resonance score (no birth data) the score counts as 50. */
    var OBS_V = "diary-obs/c1", TEMPLATES = ["01", "03", "07", "09"];
    var PRIMES = (function () { var out = [], n = 7; while (out.length < 4096) { var p = true; for (var k = 3; k * k <= n; k += 2) if (n % k === 0) { p = false; break; } if (p) out.push(n); n += 2; } return out; })();
    function dayNumber(date) { var m = DAY_RE.exec(date); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : 0; }
    function cleanObs(o) {
      if (!o || typeof o !== "object" || TEMPLATES.indexOf(o.tpl) < 0) return null;
      return { v: typeof o.v === "string" ? o.v : OBS_V, tpl: o.tpl, prime: +o.prime || 0, index: +o.index || 0, score: typeof o.score === "number" && isFinite(o.score) ? o.score : null, at: typeof o.at === "number" && isFinite(o.at) ? o.at : 0 };
    }
    function observe(score, date, at) {
      var n = PRIMES.length, has = typeof score === "number" && isFinite(score), u = Math.min(1, Math.max(0, (has ? score : 50) / 100));
      var i = (Math.min(n - 1, Math.floor(u * n)) + dayNumber(date)) % n, p = PRIMES[i];
      return { v: OBS_V, tpl: ("0" + (p % 10)).slice(-2), prime: p, index: i, score: has ? score : null, at: typeof at === "number" && isFinite(at) ? at : 0 };
    }
    // The first look is kept; a later one returns what is stored (kept: true).
    function commitObs(store, date, obs) {
      var st = normalize(store);
      if (!isDay(date)) return fail("BAD_DATE");
      var e = entryOf(st, date);
      if (e.obs) return { ok: true, store: st, obs: e.obs, kept: true };
      var o = cleanObs(obs); if (!o) return fail("BAD_OBS");
      e.obs = o; st.days[date] = e;
      return { ok: true, store: st, obs: o, kept: false };
    }
    /* Mission notes of a day (quest_ui.js, "dreamtree.v1.qnotes" {day: {key: {memo, photos}}}) as the diary shows them:
       [{key, memo, photos}] in the stored order; an entry with neither a memo nor a photo is left out. */
    function missionNotes(notes, date) {
      var dd = notes && typeof notes === "object" ? notes[date] : null, out = [];
      if (!dd || typeof dd !== "object") return out;
      Object.keys(dd).forEach(function (k) {
        var e = dd[k]; if (!e || typeof e !== "object") return;
        var memo = typeof e.memo === "string" ? e.memo : "", ph = Array.isArray(e.photos) ? e.photos.filter(function (p) { return typeof p === "string" && p; }) : [];
        if (memo.trim() || ph.length) out.push({ key: k, memo: memo, photos: ph });
      });
      return out;
    }
    function noteDays(notes) {
      return Object.keys(notes && typeof notes === "object" ? notes : {}).filter(function (dt) { return isDay(dt) && missionNotes(notes, dt).length > 0; });
    }
    // Tilt of the k-th photo of a page in degrees (-7 .. +7), from the stored prime: fixed with the observation.
    function tiltOf(obs, k) { return obs ? ((obs.prime * (k + 3)) % 15) - 7 : 0; }
    // A fresh, valid copy of a stored diary (anything malformed is left out; empty days are dropped).
    function normalize(raw) {
      var out = { days: {}, seen: 0 };
      if (!raw || typeof raw !== "object") return out;
      if (raw.days && typeof raw.days === "object") {
        Object.keys(raw.days).sort(byDay).forEach(function (d) { if (!isDay(d)) return; var e = cleanEntry(raw.days[d]); if (e) out.days[d] = e; });
      }
      if (typeof raw.seen === "number" && isFinite(raw.seen) && raw.seen > 0) out.seen = Math.floor(raw.seen);
      return out;
    }
    function entryOf(st, date) { return st.days[date] || { memo: "", photos: [], stickers: [] }; }
    function put(st, date, e) { if (hasContent(e) || e.obs) st.days[date] = e; else delete st.days[date]; }
    function fail(reason) { return { ok: false, reason: reason }; }

    // ---- special events (J5 subset of the demo), from the ledger's confirm events and the fruit list.
    // levelOf(xpTotalString) -> level (an integer >= 1). Returns events in time order, each with its sticker:
    //   {id, type: "level" | "fruit", day, text, from?, to?, k, sticker, stickerName}
    // ids are idempotency keys: "level:<n>" (a level is reached once: XP never falls) and "fruit:first".
    // New confirmed days only add events at the end, so the sticker of an earlier event never changes.
    function specialEvents(ledgerEvents, fruitList, levelOf) {
      var confirms = [], seenDay = {};
      (ledgerEvents || []).forEach(function (e) {
        if (!e || e.kind !== "confirm" || !e.data || !isDay(e.data.day) || seenDay[e.data.day]) return;
        seenDay[e.data.day] = true;
        confirms.push(e.data);
      });
      confirms.sort(function (a, b) { return byDay(a.day, b.day); });
      var out = [], prev = 1;
      confirms.forEach(function (d) {
        var lv;
        try { lv = levelOf(d.xpTotal); } catch (e) { lv = null; }
        if (typeof lv !== "number" || !isFinite(lv) || lv !== Math.floor(lv)) return;
        for (var n = prev + 1; n <= lv; n++) out.push({ id: "level:" + n, type: "level", day: d.day, from: n - 1, to: n, text: "레벨 " + (n - 1) + " → " + n });
        if (lv > prev) prev = lv;
      });
      var fruitDays = (Array.isArray(fruitList) ? fruitList : []).filter(function (f) { return f && isDay(f.day); })
        .map(function (f) { return f.day; }).sort(byDay);
      if (fruitDays.length) out.push({ id: "fruit:first", type: "fruit", day: fruitDays[0], text: FIRST_FRUIT_TEXT });
      out.sort(function (a, b) {
        if (a.day !== b.day) return byDay(a.day, b.day);
        var ra = a.type === "level" ? 0 : 1, rb = b.type === "level" ? 0 : 1;
        return ra !== rb ? ra - rb : (a.to || 0) - (b.to || 0);
      });
      out.forEach(function (ev, k) { ev.k = k; ev.sticker = COLLECT_IDS[k % COLLECT_IDS.length]; ev.stickerName = BY_ID[ev.sticker].name; });
      return out;
    }
    function nextSticker(events) { return COLLECT_IDS[(events ? events.length : 0) % COLLECT_IDS.length]; }

    // ---- collectible sticker ledger: given by events, used by placements, left = max(0, given - used) (never < 0)
    function inventory(events, store) {
      var st = normalize(store), given = {}, used = {}, left = {}, over = {}, tg = 0, tu = 0, tl = 0;
      COLLECT_IDS.forEach(function (id) { given[id] = 0; used[id] = 0; });
      (events || []).forEach(function (ev) { if (ev && isCollectible(ev.sticker)) given[ev.sticker]++; });
      Object.keys(st.days).forEach(function (d) { st.days[d].stickers.forEach(function (p) { if (isCollectible(p.s)) used[p.s]++; }); });
      COLLECT_IDS.forEach(function (id) {
        left[id] = Math.max(0, given[id] - used[id]); over[id] = Math.max(0, used[id] - given[id]);
        tg += given[id]; tu += used[id]; tl += left[id];
      });
      return { given: given, used: used, left: left, over: over, total: { given: tg, used: tu, left: tl } };
    }
    function q4(v) { return Math.round(Math.min(0.97, Math.max(0.03, v)) * 10000) / 10000; }
    // Place sticker s at fractions (x, y) of the page of date. Returns {ok, store (a new object)} or {ok: false, reason}.
    function place(store, date, s, x, y, events) {
      var st = normalize(store);
      if (!isDay(date)) return fail("BAD_DATE");
      if (!BY_ID[s]) return fail("UNKNOWN_STICKER");
      if (typeof x !== "number" || typeof y !== "number" || !isFinite(x) || !isFinite(y)) return fail("BAD_POSITION");
      var e = entryOf(st, date);
      if (e.stickers.length >= MAX_PER_PAGE) return fail("PAGE_FULL");
      if (!isBasic(s) && !(inventory(events, st).left[s] > 0)) return fail("NONE_LEFT");
      e.stickers.push({ s: s, x: q4(x), y: q4(y) });
      put(st, date, e);
      return { ok: true, store: st };
    }
    // Remove the sticker at index (expect {s, x, y}: the one the player saw; if the index moved, the same sticker is
    // looked up). A collectible goes back to the inventory (it is counted from the placements).
    function remove(store, date, index, expect) {
      var st = normalize(store), e = st.days[date];
      if (!e) return fail("NO_STICKER");
      var i = index, p = e.stickers[i];
      function same(a) { return a && expect && a.s === expect.s && a.x === expect.x && a.y === expect.y; }
      if (expect && !same(p)) { i = -1; e.stickers.forEach(function (a, j) { if (i < 0 && same(a)) i = j; }); p = e.stickers[i]; }
      if (!p) return fail("NO_STICKER");
      e.stickers.splice(i, 1);
      put(st, date, e);
      return { ok: true, store: st, sticker: p.s };
    }
    function setMemo(store, date, text) {
      var st = normalize(store);
      if (!isDay(date)) return fail("BAD_DATE");
      var e = entryOf(st, date);
      e.memo = String(text === undefined || text === null ? "" : text).slice(0, MAX_MEMO);
      put(st, date, e);
      return { ok: true, store: st };
    }
    function addPhoto(store, date, id) {
      var st = normalize(store);
      if (!isDay(date)) return fail("BAD_DATE");
      if (typeof id !== "string" || !id) return fail("BAD_ID");
      var e = entryOf(st, date);
      if (e.photos.length >= MAX_PHOTOS) return fail("PHOTO_LIMIT");
      if (e.photos.indexOf(id) >= 0) return fail("DUPLICATE");
      e.photos.push(id);
      put(st, date, e);
      return { ok: true, store: st };
    }
    function removePhoto(store, date, id) {
      var st = normalize(store), e = st.days[date];
      if (!e || e.photos.indexOf(id) < 0) return fail("NO_PHOTO");
      e.photos.splice(e.photos.indexOf(id), 1);
      put(st, date, e);
      return { ok: true, store: st };
    }
    function photoIds(store) {
      var st = normalize(store), ids = {};
      Object.keys(st.days).forEach(function (d) { st.days[d].photos.forEach(function (p) { ids[p] = d; }); });
      return ids;
    }

    // ---- quest results of a day (a confirm event's data, or the live preview of today): recorded ones only
    function results(data) {
      if (!data || typeof data !== "object") return null;
      function rec(list) {
        return (Array.isArray(list) ? list : []).filter(function (x) { return Array.isArray(x) && typeof x[0] === "string" && MARK.hasOwnProperty(x[1]); })
          .map(function (x) { return [x[0], x[1]]; });
      }
      var s = rec(data.statuses), q = rec(data.quests);
      return s.length || q.length ? { statuses: s, quests: q } : null;
    }
    function dayResults(ledgerEvents) {
      var out = {}, seen = {};
      (ledgerEvents || []).forEach(function (e) {
        if (!e || e.kind !== "confirm" || !e.data || !isDay(e.data.day) || seen[e.data.day]) return;
        seen[e.data.day] = true;
        var r = results(e.data);
        if (r) out[e.data.day] = r;
      });
      return out;
    }
    function tally(r) {
      var t = { complete: 0, attempt: 0, rest: 0, miss: 0 };
      if (r) r.statuses.concat(r.quests).forEach(function (x) { t[x[1]]++; });
      return t;
    }
    function tallyText(t) {
      return STATUS_ORDER.filter(function (k) { return t[k] > 0; }).map(function (k) { return MARK[k].t + " " + t[k]; }).join(" · ");
    }
    // Days that get a page (J4), newest first: quest results, diary content, special events.
    function recordDays(res, store, events) {
      var set = {}, st = normalize(store);
      Object.keys(res || {}).forEach(function (d) { if (isDay(d)) set[d] = true; });
      Object.keys(st.days).forEach(function (d) { if (hasContent(st.days[d])) set[d] = true; });   // a stored template alone makes no page
      (events || []).forEach(function (ev) { if (ev && isDay(ev.day)) set[ev.day] = true; });
      return Object.keys(set).sort(byDay).reverse();
    }
    // Month groups of a newest-first date list: [{key "YYYY-MM", year, month, count}] in the same order.
    function months(dates) {
      var out = [], at = {};
      (dates || []).forEach(function (d) {
        if (!isDay(d)) return;
        var k = d.slice(0, 7);
        if (!at.hasOwnProperty(k)) { at[k] = out.length; out.push({ key: k, year: d.slice(0, 4), month: +d.slice(5, 7), count: 0 }); }
        out[at[k]].count++;
      });
      return out;
    }
    // Years with a book (J1), newest first; the current year always has one.
    function years(dates, todayKey) {
      var set = {};
      (dates || []).forEach(function (d) { if (isDay(d)) set[d.slice(0, 4)] = true; });
      if (isDay(todayKey)) set[todayKey.slice(0, 4)] = true;
      return Object.keys(set).sort().reverse();
    }
    function weekday(date) {
      var m = DAY_RE.exec(date);
      return m ? WEEK[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] : "";
    }

    return {
      KEY: KEY, MAX_PER_PAGE: MAX_PER_PAGE, MAX_PHOTOS: MAX_PHOTOS, MAX_SIDE: MAX_SIDE, MAX_MEMO: MAX_MEMO,
      STICKERS: STICKERS, BY_ID: BY_ID, BASIC_IDS: BASIC_IDS, COLLECT_IDS: COLLECT_IDS, MARK: MARK, STATUS_ORDER: STATUS_ORDER,
      FIRST_FRUIT_TEXT: FIRST_FRUIT_TEXT,
      isDay: isDay, isBasic: isBasic, isCollectible: isCollectible, hasContent: hasContent, normalize: normalize,
      specialEvents: specialEvents, nextSticker: nextSticker, inventory: inventory, place: place, remove: remove,
      setMemo: setMemo, addPhoto: addPhoto, removePhoto: removePhoto, photoIds: photoIds,
      results: results, dayResults: dayResults, tally: tally, tallyText: tallyText, recordDays: recordDays,
      months: months, years: years, weekday: weekday,
      OBS_V: OBS_V, TEMPLATES: TEMPLATES, PRIMES: PRIMES, dayNumber: dayNumber, observe: observe, commitObs: commitObs, missionNotes: missionNotes, noteDays: noteDays, tiltOf: tiltOf
    };
  })();

  if (typeof module !== "undefined" && module.exports) { module.exports = LOGIC; return; }
  root.DT_DIARY_LOGIC = LOGIC;
  if (typeof document === "undefined") return;

  // =================================================================== the tab (browser)
  var L = LOGIC, KEY = L.KEY, DB_NAME = "dreamtree-photos";
  var PAL = { k: "#2a1c2e", w: "#ffffff", y: "#ffd76a", o: "#f39a35", r: "#ed4656", p: "#f17eaf", g: "#58c67a", d: "#2f8a4f",
              b: "#398cf5", c: "#7fd6f0", v: "#a469f5", n: "#8a5a3a", s: "#c9d2e0", t: "#e8d9a8" };
  var TILT = [-3, 2.5, -1.5, 3, -2.5, 1.5];                                   // polaroid angles (deg), by position

  // ---- player text (master spec 17: UI and diary texts in ten locales). tr() through app/i18n.js; KO = the Korean source
  // of this tab's keys (= data/i18n/ko.json, tests/check_i18n.js). Sticker names, result marks and the first-fruit line
  // are shared keys whose Korean is L.STICKERS / L.MARK / L.FIRST_FRUIT_TEXT. Dates go through Intl (the day never moves).
  var KO = /* i18n-ko */ {
    "diary.reason.full": "한 페이지에는 스티커를 {n}장까지 붙일 수 있어요.",
    "diary.reason.none": "남은 스티커가 없어요. 붙인 스티커를 떼면 돌아와요.",
    "diary.missingPhoto": "이 기기에 없는 사진",
    "diary.ownQuest": "직접 등록한 퀘스트",
    "diary.title": "추억 일기장",
    "diary.lead": "기록이 있는 날만 페이지가 생깁니다. 레벨업과 첫 열매 같은 특별한 사건은 스티커 한 장과 한 줄 기록으로 남습니다.",
    "diary.blankToday": "지난 페이지가 아직 없어요. 오늘의 퀘스트 결과는 다음 날 04:00에 확정되면 이 책에 남아요.",
    "diary.blankYear": "이 해에는 기록이 없어요.",
    "diary.gain": "새 스티커 {n}장",
    "diary.shelf": "연도별 일기장",
    "diary.shelfBook": "{y}년 일기장, 기록한 날 {n}일",
    "diary.days": "{n}일",
    "diary.monthChip": "{m} · {n}",
    "diary.monthAria": "{m} 페이지로 이동",
    "diary.jump": "날짜로 이동",
    "diary.todayMark": " · 오늘",
    "diary.stickers": "스티커",
    "diary.stickerCount": "받은 스티커 {a}장 · 모은 종류 {b}/{c}",
    "diary.pickAria": "스티커 고르기",
    "diary.hintHolding": "페이지의 원하는 자리를 누르면 붙어요. 붙인 스티커를 누르면 떼어지고, 모은 스티커는 다시 돌아와요.",
    "diary.hint": "스티커를 고른 뒤 페이지를 누르세요. 하트·별·테이프는 무제한이고, 나머지는 특별한 사건마다 1장씩 받아요. 다음 사건에서 받을 스티커: {next}",
    "diary.locked": "아직 받지 않은 스티커",
    "diary.basic": "{name} · 기본 장식(무제한)",
    "diary.left": "{name} · 남은 {n}장",
    "diary.noneLeft": "남은 '{name}' 스티커가 없어요. 붙인 스티커를 떼면 돌아와요.",
    "diary.holding": " 붙이는 중 · 페이지를 누르세요",
    "diary.stop": "그만",
    "diary.coverStats": "기록한 날 {a}일 · 사진 {b}장 · 특별한 사건 {c}번",
    "diary.today": "오늘",
    "diary.questsToday": "오늘의 퀘스트 · 다음 04:00에 확정",
    "diary.questsPast": "퀘스트 기록",
    "diary.stickerAlt": "{name} 스티커",
    "diary.gotSticker": "'{name}' 스티커 1장",
    "diary.ev.level": "레벨 {from} → {to}",
    "diary.photoAlt": "{date} 사진 {n}",
    "diary.photoDel": "사진 지우기",
    "diary.mission.title": "오늘의 미션 기록",
    "diary.mission.photoAlt": "{name} 사진",
    "diary.own": "내가 덧붙이는 글과 사진",
    "diary.photoDelConfirm": "이 사진을 지울까요? 지운 사진은 되돌릴 수 없어요.",
    "diary.photoDelFail": "사진을 지우지 못했어요.",
    "diary.placeFail": "스티커를 붙이지 못했어요.",
    "diary.saveFailSpace": "저장하지 못했어요. 저장 공간을 확인해 주세요.",
    "diary.peel": "{name} 떼기",
    "diary.peelAria": "{name} 스티커 떼기",
    "diary.saveFail": "저장하지 못했어요.",
    "diary.back": "'{name}' 스티커가 돌아왔어요.",
    "diary.memoToday": "오늘 하루를 짧게 남겨 보세요.",
    "diary.memoPast": "이 날의 메모",
    "diary.memoAria": "{date} 메모",
    "diary.autosave": "자동 저장",
    "diary.saved": "저장됨",
    "diary.notSaved": "저장하지 못했어요",
    "diary.writing": "쓰는 중…",
    "diary.local": "이 기기에만 저장돼요",
    "diary.addPhoto": "사진 더하기",
    "diary.photoCount": "사진 {a}/{b}",
    "diary.photoMax": "사진은 하루 {n}장까지 남길 수 있어요.",
    "diary.photoSome": "사진은 하루 {n}장까지예요. 앞의 {r}장만 저장할게요.",
    "diary.photoRecFail": "사진을 기록하지 못했어요.",
    "diary.photoSaveFail": "사진을 저장하지 못했어요. 이미 저장된 메모와 사진은 그대로예요.",
    "diary.pageToday": "오늘, {date} 페이지",
    "diary.page": "{date} 페이지",
    "diary.memoDone": "다 썼어요",
    "diary.memoEdit": "메모 고치기",
    "diary.memoWrite": "메모 쓰기"
  } /* /i18n-ko */;
  function I18() { return root.DT_I18N || null; }
  function fillKo(s, p) { return p ? s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] === undefined || p[k] === null ? m : String(p[k]); }) : s; }
  function tr(k, p) { var I = I18(); if (I && I.has(k)) return I.t(k, p); return KO[k] === undefined ? k : fillKo(KO[k], p); }
  function trd(k, ko, p) { var I = I18(); return I && I.has(k) ? I.t(k, p) : fillKo(ko, p); }
  function stName(id) { var s = L.BY_ID[id]; return s ? trd("diary.sticker." + id, s.name) : id; }
  function markText(status) { return trd("diary.mark." + status, L.MARK[status].t); }
  function evText(ev) { return ev.type === "level" ? tr("diary.ev.level", { from: ev.from, to: ev.to }) : trd("diary.ev.fruit", ev.text); }
  function tallyText(t) {
    return L.STATUS_ORDER.filter(function (k) { return t[k] > 0; }).map(function (k) { return markText(k) + " " + t[k]; }).join(" · ");
  }
  function reasonText(r) { return r === "PAGE_FULL" ? tr("diary.reason.full", { n: L.MAX_PER_PAGE }) : r === "NONE_LEFT" ? tr("diary.reason.none") : null; }
  // UI state that survives ctx.render(): the sticker in hand, the open book (year), memo drafts, the focused memo
  var ui = { sel: null, year: null, turn: true, draft: {}, editing: {}, focus: null, seq: 0 };

  var urlCache = {};
  function stickerUrl(id) {
    if (urlCache[id]) return urlCache[id];
    var st = L.BY_ID[id]; if (!st) return "";
    var rows = st.px.split("/"), c = document.createElement("canvas"); c.width = 11; c.height = 11;
    var x = c.getContext("2d");
    if (!x) return "";
    rows.forEach(function (row, j) { row.split("").forEach(function (ch, i) { if (ch !== ".") { x.fillStyle = "#ffffff"; x.fillRect(i, j, 3, 3); } }); });
    rows.forEach(function (row, j) { row.split("").forEach(function (ch, i) { if (ch !== ".") { x.fillStyle = PAL[ch] || "#ffffff"; x.fillRect(i + 1, j + 1, 1, 1); } }); });
    return (urlCache[id] = c.toDataURL("image/png"));
  }

  // ---- ctx helpers
  function noop() { /* nothing */ }
  function logTo(ctx, type, msg, data) { try { if (ctx.log) ctx.log(type, msg, data); } catch (e) { /* the log is optional */ } }
  function readStore(ctx) {
    var raw = null;
    try { raw = ctx.load ? ctx.load(KEY) : JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { raw = null; }
    return L.normalize(raw);
  }
  function writeStore(ctx, st) {
    var ok = false;
    try { if (ctx.save) ok = ctx.save(KEY, st) !== false; else { localStorage.setItem(KEY, JSON.stringify(st)); ok = true; } } catch (e) { ok = false; }
    if (!ok) logTo(ctx, "error", "일기장 저장 실패");
    return ok;
  }
  function add(parent, child) { if (child) parent.appendChild(child); return child; }
  function only(list) { return list.filter(function (x) { return !!x; }); }
  function safePreview(ctx) { try { return ctx.preview ? ctx.preview() : null; } catch (e) { return null; } }
  function questName(ctx, id) {
    var q = ctx.L && ctx.L.quests && ctx.L.quests[id], W = root.DT_WORLD_UI;
    if (!(q && typeof q.name === "string" && q.name)) return tr("diary.ownQuest");
    try { return W && W.questLabel ? W.questLabel(q.name) : q.name; } catch (e) { return q.name; }
  }
  // dates (mission-day keys) in the current language; without DT_I18N the Korean forms of before
  function fmtDay(d, o, ko) { var I = I18(); return I ? I.date(d, o) : ko; }
  function shortDate(d) { return fmtDay(d, { month: "2-digit", day: "2-digit" }, d.slice(5, 7) + "." + d.slice(8, 10)); }
  function longDate(d) { return fmtDay(d, { year: "numeric", month: "long", day: "numeric" }, d.slice(0, 4) + "년 " + (+d.slice(5, 7)) + "월 " + (+d.slice(8, 10)) + "일"); }
  function yearMonth(d) { return fmtDay(d, { year: "numeric", month: "long" }, d.slice(0, 4) + "년 " + (+d.slice(5, 7)) + "월"); }
  function monthName(key) { return fmtDay(key + "-01", { month: "long" }, (+key.slice(5, 7)) + "월"); }
  function weekdayName(d) { return fmtDay(d, { weekday: "long" }, L.weekday(d)); }
  function navDate(d) { return fmtDay(d, { month: "long", day: "numeric", weekday: "short" }, (+d.slice(5, 7)) + "월 " + (+d.slice(8, 10)) + "일 " + L.weekday(d).slice(0, 1)); }

  // ---- special events from the ledger (recomputed; nothing stored apart)
  function events(ctx) {
    var fr = null, bad = 0;
    try { fr = ctx.fruit ? ctx.fruit() : null; } catch (e) { logTo(ctx, "error", "일기장: 열매 계산 실패 " + (e.code || e.message)); }
    var evs = L.specialEvents((ctx.L && ctx.L.events) || [], fr && fr.list, function (s) {
      try { return ctx.XP.level(ctx.N.parse(s)); } catch (e) { bad++; return null; }
    });
    if (bad) logTo(ctx, "error", "일기장: 레벨 계산 실패 " + bad + "건");
    return evs;
  }
  function unseen(ctx) { return Math.max(0, events(ctx).length - readStore(ctx).seen); }

  // ---- photos (IndexedDB, this device only)
  var dbP = null, objUrl = {};
  function db() {
    if (dbP) return dbP;
    dbP = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error("no indexedDB"));
      var rq = indexedDB.open(DB_NAME, 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore("p"); };
      rq.onsuccess = function () { res(rq.result); }; rq.onerror = function () { rej(rq.error); };
    });
    dbP.catch(function () { dbP = null; });
    return dbP;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction("p", mode), rq = fn(t.objectStore("p"));
        t.oncomplete = function () { res(rq && rq.result); }; t.onerror = t.onabort = function () { rej(t.error); };
      });
    });
  }
  function photoUrl(id) {
    if (objUrl[id]) return Promise.resolve(objUrl[id]);
    return tx("readonly", function (s) { return s.get(id); }).then(function (b) { return b ? (objUrl[id] = URL.createObjectURL(b)) : ""; })
      .catch(function () { return ""; });
  }
  function storePhoto(file, id) {        // long side <= MAX_SIDE, JPEG
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, L.MAX_SIDE / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) {
          if (!b) return rej(new Error("사진을 바꾸지 못했어요."));
          tx("readwrite", function (s) { return s.put(b, id); }).then(function () { objUrl[id] = URL.createObjectURL(b); res(id); }, rej);
        }, "image/jpeg", 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("사진을 읽지 못했어요.")); };
      img.src = url;
    });
  }
  function delPhoto(id) {
    if (objUrl[id]) { try { URL.revokeObjectURL(objUrl[id]); } catch (e) { /* gone */ } delete objUrl[id]; }
    return tx("readwrite", function (s) { return s.delete(id); });
  }
  function hydrate(box) {
    Array.prototype.forEach.call(box.querySelectorAll("img[data-pid]"), function (im) {
      if (im.getAttribute("data-done")) return;
      im.setAttribute("data-done", "1");
      photoUrl(im.getAttribute("data-pid")).then(function (u) {
        if (u) { im.src = u; return; }
        var fig = im.parentNode;                     // J6: a photo that cannot be restored - the record stays without it
        if (fig && fig.classList) fig.classList.add("d-missing");
        var cap = fig && fig.querySelector("figcaption");
        if (cap) cap.textContent = tr("diary.missingPhoto");
      });
    });
  }

  // ---- messages inside the diary (immediate; no full redraw)
  function say(P, text) {
    P.msgs.forEach(function (m) { m.textContent = text; });
    clearTimeout(P.msgTimer);
    P.msgTimer = setTimeout(function () { P.msgs.forEach(function (m) { m.textContent = ""; }); }, 5000);
  }

  // =================================================================== view
  function view(ctx) {
    var el = ctx.el, today = ctx.today(), ty = today.slice(0, 4);
    var st = readStore(ctx), evs = events(ctx);
    var res = L.dayResults(ctx.L && ctx.L.events);
    var tRes = res[today] || L.results(safePreview(ctx));
    var all = L.recordDays(res, st, evs), qnotes = readNotes(ctx);
    L.noteDays(qnotes).forEach(function (nd) { if (all.indexOf(nd) < 0) all.push(nd); }); all.sort(); all.reverse();   // a day with a mission note has a page
    if (tRes && all.indexOf(today) < 0) { all.push(today); all.sort(); all.reverse(); }
    var yrs = L.years(all, today);
    if (!ui.year || yrs.indexOf(ui.year) < 0) ui.year = ty;
    var inv = L.inventory(evs, st);
    if (ui.sel && (!L.BY_ID[ui.sel] || (!L.isBasic(ui.sel) && !(inv.left[ui.sel] > 0)))) ui.sel = null;
    var fresh = evs.slice(Math.min(st.seen, evs.length)), freshSet = {};
    fresh.forEach(function (ev) { freshSet[ev.sticker] = true; });
    var names = {};
    ((ctx.cfg && ctx.cfg.basicMissions) || []).forEach(function (m) { names[m.id] = trd("mission." + m.id, m.name || m.id); });
    var evByDay = {};
    evs.forEach(function (ev) { (evByDay[ev.day] = evByDay[ev.day] || []).push(ev); });

    var rootEl = el("section", { class: "sys-win d-root" + (ui.turn ? " d-turning" : ""), "aria-label": tr("diary.title") });
    ui.turn = false;
    var P = { ctx: ctx, root: rootEl, evs: evs, today: today, freshSet: freshSet, msgs: [], msgTimer: 0, focusables: {}, qnotes: qnotes, names: names };

    add(rootEl, el("p", { class: "sys-cap", text: "SYSTEM · MEMORY" }));
    add(rootEl, el("h2", { class: "sys-title", text: tr("diary.title") }));
    add(rootEl, el("p", { class: "sys-muted d-lead", text: tr("diary.lead") }));
    if (fresh.length) add(rootEl, gainBox(el, fresh));
    add(rootEl, shelf(P, yrs, all));

    var yearDates = all.filter(function (d) { return d.slice(0, 4) === ui.year; });
    var showToday = ui.year === ty;
    var pastDates = yearDates.filter(function (d) { return d !== today; });
    var navDates = showToday ? [today].concat(pastDates) : pastDates;
    if (navDates.length > 1) add(rootEl, nav(P, navDates));

    P.tray = add(rootEl, el("div", { class: "d-trayx" }));
    P.hold = el("div", { class: "d-hold d-off", role: "status" });

    var book = add(rootEl, el("div", { class: "d-book" }));
    add(book, cover(el, ui.year, yearDates, st, evs));
    if (showToday) add(book, todayPage(P, tRes, evByDay[today] || [], names));
    pastDates.forEach(function (d) { add(book, pastPage(P, d, res[d], evByDay[d] || [], names, st)); });
    if (!pastDates.length) {
      add(book, el("p", { class: "d-blank", text: showToday ? tr("diary.blankToday") : tr("diary.blankYear") }));
    }
    add(rootEl, P.hold);
    drawTray(P); drawHold(P);

    if (st.seen !== evs.length) { var s2 = readStore(ctx); s2.seen = evs.length; writeStore(ctx, s2); }
    setTimeout(function () {
      hydrate(rootEl);
      var ta = ui.focus && P.focusables[ui.focus];        // a redraw while writing keeps the cursor in the memo
      if (ta && document.contains(ta) && (!document.activeElement || document.activeElement === document.body)) {
        try { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) { /* not focusable */ }
      }
    }, 0);
    return rootEl;
  }

  function gainBox(el, fresh) {
    return el("div", { class: "d-gain", role: "status" }, [el("b", { class: "d-gain-h", text: tr("diary.gain", { n: fresh.length }) })]
      .concat(fresh.slice(-6).map(function (ev) {
        return el("span", { class: "d-gain-i" }, [el("img", { src: stickerUrl(ev.sticker), alt: "" }),
          el("span", { text: stName(ev.sticker) + " · " + evText(ev) })]);
      })));
  }

  // J1: one book per real year
  function shelf(P, yrs, all) {
    var el = P.ctx.el, row = el("div", { class: "d-shelf", role: "group", "aria-label": tr("diary.shelf") });
    yrs.forEach(function (y) {
      var n = all.filter(function (d) { return d.slice(0, 4) === y; }).length, on = y === ui.year;
      row.appendChild(el("button", { type: "button", class: "d-spine d-c" + (+y % 4) + (on ? " d-on" : ""), "aria-pressed": String(on),
        "aria-label": tr("diary.shelfBook", { y: y, n: n }),
        onclick: function () { if (ui.year === y) return; ui.year = y; ui.turn = true; P.ctx.render(); } },
        [el("span", { class: "d-spine-y", text: y }), el("span", { class: "d-spine-n", text: tr("diary.days", { n: n }) })]));
    });
    return row;
  }

  // J7: quick navigation (month chips and a date list)
  function nav(P, dates) {
    var el = P.ctx.el, box = el("div", { class: "d-nav" });
    L.months(dates).forEach(function (m) {
      var mn = monthName(m.key);
      box.appendChild(el("button", { type: "button", class: "d-chip", text: tr("diary.monthChip", { m: mn, n: m.count }), "aria-label": tr("diary.monthAria", { m: mn }),
        onclick: function () { jump(P, ".d-page[data-month=\"" + m.key + "\"]"); } }));
    });
    var sel = el("select", { class: "d-datesel", "aria-label": tr("diary.jump") }, [el("option", { value: "", text: tr("diary.jump") })]
      .concat(dates.map(function (d) {
        return el("option", { value: d, text: navDate(d) + (d === P.today ? tr("diary.todayMark") : "") });
      })));
    sel.addEventListener("change", function () { if (L.isDay(sel.value)) jump(P, ".d-page[data-date=\"" + sel.value + "\"]"); sel.value = ""; });
    box.appendChild(sel);
    return box;
  }
  function jump(P, query) {
    var t = P.root.querySelector(query); if (!t) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try { t.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); } catch (e) { t.scrollIntoView(); }
    t.classList.remove("d-flash"); void t.offsetWidth; t.classList.add("d-flash");
  }

  // ---- sticker tray (J10) and the "in hand" bar
  function drawTray(P) {
    var el = P.ctx.el, box = P.tray, inv = L.inventory(P.evs, readStore(P.ctx));
    box.textContent = "";
    var kinds = L.COLLECT_IDS.filter(function (id) { return inv.given[id] > 0; }).length;
    box.appendChild(el("div", { class: "d-trayhead" }, [el("b", { class: "d-trayname", text: tr("diary.stickers") }),
      el("span", { class: "sys-muted d-count", text: tr("diary.stickerCount", { a: inv.total.given, b: kinds, c: L.COLLECT_IDS.length }) })]));
    var tray = el("div", { class: "d-tray", role: "group", "aria-label": tr("diary.pickAria") });
    L.BASIC_IDS.forEach(function (id) { tray.appendChild(pick(P, id, Infinity, false)); });
    tray.appendChild(el("span", { class: "d-sep", "aria-hidden": "true" }));
    L.COLLECT_IDS.forEach(function (id) { tray.appendChild(pick(P, id, inv.left[id], !(inv.given[id] > 0))); });
    box.appendChild(tray);
    var next = stName(L.nextSticker(P.evs));
    box.appendChild(el("p", { class: "sys-muted d-hint", text: ui.sel ? tr("diary.hintHolding") : tr("diary.hint", { next: next }) }));
    var m = el("p", { class: "d-msg", "aria-live": "polite" });
    P.msgs[0] = box.appendChild(m);
  }
  function pick(P, id, left, locked) {
    var el = P.ctx.el, s = L.BY_ID[id], on = ui.sel === id, unlimited = left === Infinity, name = stName(id);
    var a = { type: "button", class: "d-pick" + (on ? " d-on" : "") + (locked ? " d-locked" : (!unlimited && left <= 0 ? " d-empty" : "")),
              "aria-pressed": String(on) };
    if (locked) { a.title = tr("diary.locked"); a["aria-label"] = tr("diary.locked"); a.disabled = ""; }
    else {
      a.title = unlimited ? tr("diary.basic", { name: name }) : tr("diary.left", { name: name, n: left });
      a["aria-label"] = a.title;
      a.onclick = function () {
        if (!unlimited && left <= 0) { say(P, tr("diary.noneLeft", { name: name })); return; }
        ui.sel = ui.sel === id ? null : id;
        drawTray(P); drawHold(P);
      };
    }
    var b = el("button", a, [el("img", { src: stickerUrl(id), alt: "" })]);
    if (!locked) b.appendChild(el("span", { class: "d-n", text: unlimited ? "∞" : String(left) }));
    if (!locked && P.freshSet[id]) b.appendChild(el("span", { class: "d-newtag", text: "NEW" }));
    return b;
  }
  function drawHold(P) {
    var el = P.ctx.el, h = P.hold;
    h.textContent = "";
    P.root.classList.toggle("d-placing", !!ui.sel);
    if (!ui.sel) { h.className = "d-hold d-off"; P.msgs.length = Math.min(P.msgs.length, 1); return; }
    h.className = "d-hold";
    h.appendChild(el("img", { src: stickerUrl(ui.sel), alt: "" }));
    h.appendChild(el("span", { class: "d-hold-t" }, [el("b", { text: stName(ui.sel) }), el("span", { text: tr("diary.holding") })]));
    P.msgs[1] = h.appendChild(el("span", { class: "d-msg", "aria-live": "polite" }));
    h.appendChild(el("button", { type: "button", class: "d-holdx", text: tr("diary.stop"), onclick: function () { ui.sel = null; drawTray(P); drawHold(P); } }));
  }

  // ---- book parts
  function cover(el, year, dates, st, evs) {
    var photos = 0;
    dates.forEach(function (d) { var e = st.days[d]; if (e) photos += e.photos.length; });
    var n = evs.filter(function (ev) { return ev.day.slice(0, 4) === year; }).length;
    return el("div", { class: "d-cover d-c" + (+year % 4) }, [
      el("span", { class: "d-cover-y", text: year }),
      el("span", { class: "d-cover-t", text: tr("diary.title") }),
      el("span", { class: "d-cover-s", text: tr("diary.coverStats", { a: dates.length, b: photos, c: n }) })
    ]);
  }
  function header(el, date, isToday) {
    return el("header", { class: "d-date" }, only([
      el("span", { class: "d-dnum", text: date.slice(8, 10) }),
      el("span", { class: "d-dmeta" }, [el("span", { class: "d-dym", text: yearMonth(date) }),
                                         el("span", { class: "d-dwk", text: weekdayName(date) })]),
      isToday ? el("span", { class: "d-badge", text: tr("diary.today") }) : null
    ]));
  }
  function questBlock(P, r, names, pending) {
    if (!r) return null;
    var el = P.ctx.el;
    function row(name, status) {
      var m = L.MARK[status];
      return el("li", { class: "d-q d-s-" + status }, [el("span", { class: "d-mk", "aria-hidden": "true", text: m.m }),
        el("span", { class: "d-qn", text: name }), el("span", { class: "d-st", text: markText(status) })]);
    }
    var rows = r.statuses.map(function (x) { return row(names[x[0]] || x[0], x[1]); })
      .concat(r.quests.map(function (x) { return row(questName(P.ctx, x[0]), x[1]); }));
    return el("section", { class: "d-quests" }, [
      el("p", { class: "d-sub", text: pending ? tr("diary.questsToday") : tr("diary.questsPast") }),
      el("p", { class: "d-tally", text: tallyText(L.tally(r)) }),
      el("ul", { class: "d-qlist" }, rows)
    ]);
  }
  // ---- mission notes of the day, laid out by the page's first-look template
  var NOTES_KEY = "dreamtree.v1.qnotes";
  var TPL_CLASS = { "01": "d-tpl-01", "03": "d-tpl-03", "07": "d-tpl-07", "09": "d-tpl-09" };
  function readNotes(ctx) { var n = null; try { n = ctx.load ? ctx.load(NOTES_KEY) : JSON.parse(localStorage.getItem(NOTES_KEY) || "null"); } catch (e) { n = null; } return n && typeof n === "object" ? n : {}; }
  function obsOf(P, date) {            // the page is observed when it is first drawn in the diary; afterwards the stored one is used
    var st = readStore(P.ctx), e = st.days[date];
    if (e && e.obs) return e.obs;
    var score = null;
    try { var rv = root.DT_RESONANCE ? root.DT_RESONANCE.today(P.ctx) : null; if (rv && rv.reading && typeof rv.reading.score === "number") score = rv.reading.score; } catch (er) { score = null; }
    var out = L.commitObs(st, date, L.observe(score, date, P.ctx.clock ? Math.floor(P.ctx.clock()) : 0));
    if (out.ok && !out.kept && writeStore(P.ctx, out.store)) logTo(P.ctx, "diary", "일기장 틀 확정: " + date + " 틀 " + out.obs.tpl + " (소수 " + out.obs.prime + ")");
    return out.ok ? out.obs : null;
  }
  function missionBlock(P, date, obs) {
    var el = P.ctx.el, list = L.missionNotes(P.qnotes, date), k = 0;
    if (!list.length) return null;
    var cards = list.map(function (n, i) {
      var name = n.key.slice(0, 2) === "Q:" ? questName(P.ctx, n.key.slice(2)) : (P.names[n.key] || n.key);
      var photos = n.photos.map(function (id) {
        var fig = el("figure", { class: "d-pola d-mpola", style: "--d-tilt:" + L.tiltOf(obs, k++) + "deg" }, [
          el("img", { "data-pid": id, alt: tr("diary.mission.photoAlt", { name: name }) }), el("figcaption", { text: name })]);
        return fig;
      });
      return el("div", { class: "d-mcard" + (i % 2 ? " d-alt" : "") }, only([
        el("p", { class: "d-mname", text: name }),
        photos.length ? el("div", { class: "d-mphotos" }, photos) : null,
        n.memo.trim() ? el("p", { class: "d-mmemo", text: n.memo }) : null]));
    });
    return el("section", { class: "d-missions" }, [el("p", { class: "d-sub", text: tr("diary.mission.title") })].concat(cards));
  }
  function eventLine(el, ev) {           // §5: one factual auto line and its one sticker
    var name = stName(ev.sticker);
    return el("div", { class: "d-event d-ev-" + ev.type }, [
      el("img", { src: stickerUrl(ev.sticker), alt: tr("diary.stickerAlt", { name: name }) }),
      el("span", { class: "d-ebody" }, [
        el("span", { class: "d-ekick", text: ev.type === "level" ? "LEVEL UP" : "WORLD" }),
        el("span", { class: "d-etext", text: evText(ev) }),
        el("span", { class: "d-egot", text: tr("diary.gotSticker", { name: name }) })
      ])
    ]);
  }
  function polaroid(P, date, id, i, removable) {
    var el = P.ctx.el;
    var fig = el("figure", { class: "d-pola", style: "--d-tilt:" + TILT[i % TILT.length] + "deg" }, [
      el("img", { "data-pid": id, alt: tr("diary.photoAlt", { date: longDate(date), n: i + 1 }) }),
      el("figcaption", { text: shortDate(date) })
    ]);
    if (removable) {
      fig.appendChild(el("button", { type: "button", class: "d-x", text: "×", "aria-label": tr("diary.photoDel"), onclick: function () {
        if (!window.confirm(tr("diary.photoDelConfirm"))) return;
        var out = L.removePhoto(readStore(P.ctx), date, id);
        if (!out.ok || !writeStore(P.ctx, out.store)) { say(P, tr("diary.photoDelFail")); return; }
        delPhoto(id).catch(noop);
        logTo(P.ctx, "diary", "사진 지움 (" + date + ")");
        drawTodayPhotos(P);
      } }));
    }
    return fig;
  }
  function stickerSurface(P, pg, date) {
    pg.addEventListener("click", function (ev) {
      if (!ui.sel) return;
      var t = ev.target;
      if (t && t.closest && t.closest("button, textarea, input, select, a, label")) return;
      var r = pg.getBoundingClientRect(); if (!r.width || !r.height) return;
      var s = ui.sel, out = L.place(readStore(P.ctx), date, s, (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height, P.evs);
      if (!out.ok) { say(P, reasonText(out.reason) || tr("diary.placeFail")); return; }
      if (!writeStore(P.ctx, out.store)) { say(P, tr("diary.saveFailSpace")); return; }
      logTo(P.ctx, "diary", "스티커 붙임 " + s + " (" + date + ")");
      if (!L.isBasic(s) && !(L.inventory(P.evs, out.store).left[s] > 0)) ui.sel = null;
      drawStickers(P, pg, date); drawTray(P); drawHold(P);
    });
    drawStickers(P, pg, date);
  }
  function drawStickers(P, pg, date) {
    var el = P.ctx.el;
    Array.prototype.slice.call(pg.querySelectorAll(".d-stk")).forEach(function (n) { n.parentNode.removeChild(n); });
    var e = readStore(P.ctx).days[date];
    if (!e) return;
    e.stickers.forEach(function (p, i) {
      var s = L.BY_ID[p.s]; if (!s) return;
      var name = stName(p.s);
      var rot = ((i * 37 + p.s.length * 11) % 17) - 8;                      // a slight hand-placed tilt, deterministic
      pg.appendChild(el("button", { type: "button", class: "d-stk" + (s.basic ? "" : " d-stk-c"),
        style: "left:" + (p.x * 100).toFixed(2) + "%;top:" + (p.y * 100).toFixed(2) + "%;--d-rot:" + rot + "deg",
        title: tr("diary.peel", { name: name }), "aria-label": tr("diary.peelAria", { name: name }), onclick: function (ev) {
          ev.stopPropagation();
          var out = L.remove(readStore(P.ctx), date, i, p);
          if (!out.ok) { drawStickers(P, pg, date); return; }
          if (!writeStore(P.ctx, out.store)) { say(P, tr("diary.saveFail")); return; }
          logTo(P.ctx, "diary", "스티커 뗌 " + p.s + " (" + date + ")");
          drawStickers(P, pg, date); drawTray(P); drawHold(P);
          if (!s.basic) say(P, tr("diary.back", { name: name }));
        } }, [el("img", { src: stickerUrl(p.s), alt: "" })]));
    });
  }
  function memoEditor(P, date, isToday) {
    var el = P.ctx.el, wrap = el("div", { class: "d-memo-wrap" });
    var stored = (readStore(P.ctx).days[date] || {}).memo || "";
    var hasDraft = ui.draft.hasOwnProperty(date);
    var ta = el("textarea", { class: "d-memo-in", rows: "4", maxlength: String(L.MAX_MEMO),
      placeholder: isToday ? tr("diary.memoToday") : tr("diary.memoPast"), "aria-label": tr("diary.memoAria", { date: longDate(date) }) });
    ta.value = hasDraft ? ui.draft[date] : stored;
    var stat = el("span", { class: "d-saved", text: tr("diary.autosave") }), tm = 0;
    function commit() {
      clearTimeout(tm); tm = 0;
      var out = L.setMemo(readStore(P.ctx), date, ta.value);
      if (out.ok && writeStore(P.ctx, out.store)) { if (ui.draft[date] === ta.value) delete ui.draft[date]; stat.textContent = tr("diary.saved"); }
      else stat.textContent = tr("diary.notSaved");
    }
    ta.addEventListener("input", function () { ui.draft[date] = ta.value; stat.textContent = tr("diary.writing"); clearTimeout(tm); tm = setTimeout(commit, 500); });
    ta.addEventListener("focus", function () { ui.focus = date; });
    ta.addEventListener("blur", function () { if (ui.focus === date) ui.focus = null; if (tm || ui.draft.hasOwnProperty(date)) commit(); });
    if (hasDraft) setTimeout(commit, 0);                    // text typed before a redraw is saved now
    wrap.appendChild(ta);
    wrap.appendChild(el("div", { class: "d-row" }, [stat, el("span", { class: "d-saved", text: tr("diary.local") })]));
    P.focusables[date] = ta;
    return { node: wrap, commit: commit };
  }
  function drawTodayPhotos(P) {
    var el = P.ctx.el, box = P.todayPhotos, e = readStore(P.ctx).days[P.today], ids = e ? e.photos : [];
    box.textContent = "";
    ids.forEach(function (id, i) { box.appendChild(polaroid(P, P.today, id, i, true)); });
    if (ids.length < L.MAX_PHOTOS) {
      box.appendChild(el("button", { type: "button", class: "d-addph", "aria-label": tr("diary.addPhoto"),
        onclick: function () { P.file.click(); } }, [el("span", { class: "d-addph-p", text: "+" }), el("span", { text: tr("diary.photoCount", { a: ids.length, b: L.MAX_PHOTOS }) })]));
    }
    hydrate(box);
  }
  function onFiles(P) {
    var files = Array.prototype.slice.call(P.file.files || []);
    P.file.value = "";
    if (!files.length) return;
    var e = readStore(P.ctx).days[P.today], room = L.MAX_PHOTOS - (e ? e.photos.length : 0);
    if (room <= 0) { say(P, tr("diary.photoMax", { n: L.MAX_PHOTOS })); return; }
    if (files.length > room) say(P, tr("diary.photoSome", { n: L.MAX_PHOTOS, r: room }));
    files = files.slice(0, room);
    var i = 0, saved = 0;
    (function next() {
      if (i >= files.length) { if (saved) logTo(P.ctx, "diary", "사진 " + saved + "장 저장 (" + P.today + ")"); drawTodayPhotos(P); return; }
      var f = files[i++], used = L.photoIds(readStore(P.ctx)), id;
      do { id = "p" + Math.floor(P.ctx.clock()).toString(36) + "_" + (++ui.seq); } while (used.hasOwnProperty(id));
      storePhoto(f, id).then(function () {
        var out = L.addPhoto(readStore(P.ctx), P.today, id);
        if (!out.ok || !writeStore(P.ctx, out.store)) { delPhoto(id).catch(noop); say(P, tr("diary.photoRecFail")); }
        else saved++;
        drawTodayPhotos(P); next();
      }, function (err) {
        say(P, tr("diary.photoSaveFail"));
        logTo(P.ctx, "error", "일기장 사진 저장 실패: " + (err && err.message || err));
        next();
      });
    })();
  }
  function todayPage(P, r, dayEvs, names) {
    var el = P.ctx.el, date = P.today;
    var pg = el("article", { class: "d-page d-today", "data-date": date, "data-month": date.slice(0, 7), "aria-label": tr("diary.pageToday", { date: longDate(date) }) });
    pg.appendChild(header(el, date, true));
    if (root.DT_RESONANCE) { try { root.DT_RESONANCE.today(P.ctx); } catch (e) { /* no source */ } add(pg, root.DT_RESONANCE.diaryLine(P.ctx, date)); }   // the day's resonance as it was shown (stored once per day)
    add(pg, questBlock(P, r, names, !(P.ctx.L && P.ctx.L.isConfirmed && P.ctx.L.isConfirmed(date))));
    { var ob = obsOf(P, date); if (ob) pg.classList.add(TPL_CLASS[ob.tpl]); add(pg, missionBlock(P, date, ob)); }
    add(pg, el("p", { class: "d-sub d-own", text: tr("diary.own") }));
    dayEvs.forEach(function (ev) { pg.appendChild(eventLine(el, ev)); });
    P.todayPhotos = add(pg, el("div", { class: "d-photos" }));
    P.file = add(pg, el("input", { type: "file", accept: "image/*", multiple: "", class: "d-hide", tabindex: "-1", "aria-hidden": "true",
      onchange: function () { onFiles(P); } }));
    drawTodayPhotos(P);
    pg.appendChild(memoEditor(P, date, true).node);
    stickerSurface(P, pg, date);
    return pg;
  }
  function pastMemo(P, date) {
    var el = P.ctx.el, box = el("div", { class: "d-memo-box" });
    function show() {
      box.textContent = "";
      if (ui.editing[date]) {
        var ed = memoEditor(P, date, false);
        box.appendChild(ed.node);
        box.appendChild(el("button", { type: "button", class: "d-link", text: tr("diary.memoDone"), onclick: function () { ed.commit(); delete ui.editing[date]; show(); } }));
        return;
      }
      var memo = (readStore(P.ctx).days[date] || {}).memo || "";
      if (memo.trim()) box.appendChild(el("p", { class: "d-memo", text: memo }));
      box.appendChild(el("button", { type: "button", class: "d-link", text: memo.trim() ? tr("diary.memoEdit") : tr("diary.memoWrite"),
        onclick: function () { ui.editing[date] = true; show(); } }));
    }
    show();
    return box;
  }
  function pastPage(P, date, r, dayEvs, names, st) {
    var el = P.ctx.el, e = st.days[date];
    var pg = el("article", { class: "d-page", "data-date": date, "data-month": date.slice(0, 7), "aria-label": tr("diary.page", { date: longDate(date) }) });
    pg.appendChild(header(el, date, false));
    if (root.DT_RESONANCE) add(pg, root.DT_RESONANCE.diaryLine(P.ctx, date));
    add(pg, questBlock(P, r, names, false));
    { var ob = obsOf(P, date); if (ob) pg.classList.add(TPL_CLASS[ob.tpl]); add(pg, missionBlock(P, date, ob)); }
    dayEvs.forEach(function (ev) { pg.appendChild(eventLine(el, ev)); });
    if (e && e.photos.length) pg.appendChild(el("div", { class: "d-photos" }, e.photos.map(function (id, i) { return polaroid(P, date, id, i, false); })));
    pg.appendChild(pastMemo(P, date));
    stickerSurface(P, pg, date);
    return pg;
  }

  // Developer reset: the diary record and this device's photos.
  function clearAll() {
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing */ }
    Object.keys(objUrl).forEach(function (id) { try { URL.revokeObjectURL(objUrl[id]); } catch (e) { /* gone */ } });
    objUrl = {};
    var p = dbP; dbP = null;
    return (p ? p.then(function (d) { d.close(); }, noop) : Promise.resolve()).then(function () {
      return new Promise(function (res) {
        if (!window.indexedDB) return res(false);
        var rq = indexedDB.deleteDatabase(DB_NAME);
        rq.onsuccess = function () { res(true); }; rq.onerror = rq.onblocked = function () { res(false); };
      });
    });
  }

  root.DT_DIARY = { view: view, events: events, unseen: unseen, clearAll: clearAll, KEY: KEY, stickerUrl: stickerUrl, photos: { url: photoUrl, store: storePhoto, del: delPhoto } };   // photos: the same photo store for the per-mission notes (quest_ui.js)
})(typeof window !== "undefined" ? window : this);
