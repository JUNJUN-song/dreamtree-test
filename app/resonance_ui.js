// Today's resonance on the player's screens (development note 2026-12-09, sections 6 to 12).
//   - the reading comes from src/rules/resonance_day.js (the Core's own luck conditions through the engine interface), on the REAL
//     calendar since rule resonance-day/2 (user decision 2026-12-09)
//   - the scene gets display values only: resonance = posture in [-1, 1], need = "main,second" element numbers of the origin chart
//     (the aura's fixed colours), needNow = "main,second" of today's saju analysis (candidate needed-now/c1) and needK = its strength
//     in [0, 1] (flowers of that colour around the tree)
//   - the status box shows: today's score, the change against yesterday, the needed element (main / second, by name),
//     a short note, and the real growth state. It says plainly that this is no forecast of real life.
//   - the day's shown values are stored once per mission day (write-once) with the rule version and the date basis, so a later
//     change of the rule or of the texts never rewrites a past day (section 12). Stored apart from the diary's own data:
//     the diary's memos, photos and stickers are not touched.
// DT_RESONANCE_LOGIC is pure (no DOM; module.exports in Node). DT_RESONANCE = { today, sceneParams, statusBox, diaryLine }.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var R = NODE ? require("../src/rules/resonance_day.js") : root.DT_RESONANCE_DAY;
  var api = factory(root, R);
  if (NODE) module.exports = api.logic; else { root.DT_RESONANCE_LOGIC = api.logic; root.DT_RESONANCE = api.ui; }
})(typeof self !== "undefined" ? self : this, function (root, R) {
  "use strict";
  var KEY = "dreamtree.v1.resonance_days", STORE_VERSION = 1;
  var EL_KEYS = ["wood", "fire", "earth", "metal", "water"];
  var EL_HEX = ["#9bdc6a", "#ff8a70", "#d2a244", "#e4e7ee", "#4f8fe0"];       // the same fixed colours as the scene's aura (section 8)

  // ---------------------------------------------------------------- pure logic
  function isDay(d) { return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d); }
  function prevDay(d) { var t = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) - 1)); return t.toISOString().slice(0, 10); }
  function normalize(raw) {
    var out = { version: STORE_VERSION, days: {} };
    if (raw && typeof raw === "object" && raw.days && typeof raw.days === "object") {
      Object.keys(raw.days).forEach(function (d) { var e = raw.days[d]; if (isDay(d) && e && typeof e === "object" && typeof e.score === "number" && isFinite(e.score)) out.days[d] = e; });
    }
    return out;
  }
  // what is kept of a day: the values that were shown, the rule version and the date basis. Plain data only.
  function snapshotOf(reading, favor, extra) {
    return { rule: reading.version, day: reading.day, score: reading.score, shown: reading.shown, level: reading.level, posture: reading.posture,
             low: reading.low, high: reading.high, basis: reading.basis, pillars: reading.pillars,
             need: favor ? { main: favor.main, second: favor.second, rule: favor.version } : null,
             needNow: extra && extra.needNow ? { main: extra.needNow.main, second: extra.needNow.second, strength: extra.needNow.strength, rule: extra.needNow.version } : null,
             look: extra && extra.look ? extra.look : null, note: extra && extra.note ? extra.note : null, savedAt: extra && extra.savedAt ? extra.savedAt : null };
  }
  // write-once: a day that is already stored is never replaced. Returns {store, written}.
  function record(store, snap) {
    var st = normalize(store);
    if (!snap || !isDay(snap.day) || st.days[snap.day]) return { store: st, written: false };
    st.days[snap.day] = snap;
    return { store: st, written: true };
  }
  function deltaOf(today, yesterday) { return today && yesterday ? Math.round(today.score) - Math.round(yesterday.score) : null; }
  // the scene's two display values
  function pair(f) { return f && f.main !== null && f.main !== undefined ? f.main + "," + (f.second === null || f.second === undefined ? "" : f.second) : ""; }
  function sceneParams(reading, favor, needNow) {
    if (!reading) return null;
    var o = { resonance: (Math.round(reading.posture * 1000) / 1000).toFixed(3), need: pair(favor), resoScore: (Math.round(reading.score * 10) / 10).toFixed(1) };   // resoScore: the aura shows only from 80 (user 2026-12-09)
    if (needNow) { o.needNow = pair(needNow); o.needK = Math.max(0, Math.min(1, needNow.strength || 0)).toFixed(3); }
    return o;
  }
  var logic = { KEY: KEY, STORE_VERSION: STORE_VERSION, EL_KEYS: EL_KEYS, EL_HEX: EL_HEX, normalize: normalize, snapshotOf: snapshotOf, record: record, deltaOf: deltaOf, sceneParams: sceneParams, prevDay: prevDay };

  // ---------------------------------------------------------------- the screens' side (needs ctx from game.js)
  function tr(ctx, k, p) { return ctx.tr ? ctx.tr(k, p) : k; }
  function readStore(ctx) { var raw = null; try { raw = ctx.load(KEY); } catch (e) { raw = null; } return normalize(raw); }
  // ctx.resonanceSource() -> {luckAtReal, neededAt, worldBirthUtcMs, offsetMin, favorY} or null (no birth data: nothing is shown, nothing is made up)
  function read(ctx, day) {
    var src = ctx.resonanceSource ? ctx.resonanceSource() : null;
    if (!src || !R) return null;
    try {
      var r = R.dayScore(src.luckAtReal, day, src.offsetMin, src.worldBirthUtcMs);
      return r ? { reading: r, favor: src.favorY ? R.favor(src.favorY) : null, needNow: src.neededAt ? R.neededToday(src.neededAt, day, src.offsetMin, src.worldBirthUtcMs) : null } : null;
    } catch (e) { if (ctx.log) ctx.log("error", "오늘의 공명 읽기 실패: " + (e.code || e.message)); return null; }
  }
  // today's reading; the day's snapshot is stored the first time it is read (write-once)
  function today(ctx) {
    var day = ctx.today(), cache = ctx._reso;
    if (cache && cache.day === day) return cache.value;
    var now = read(ctx, day), value = null;
    if (now) {
      // yesterday: its stored snapshot when it was made under today's rule; otherwise (no snapshot, or one of the earlier game-clock rule) it is read again
      // under today's rule for the comparison only - the stored day itself is never rewritten
      var st = readStore(ctx), y = st.days[logic.prevDay(day)] || null, same = !!y && y.rule === now.reading.version, yr = same ? null : read(ctx, logic.prevDay(day));
      var yScore = same ? y : yr ? yr.reading : null;
      value = { reading: now.reading, favor: now.favor, needNow: now.needNow, delta: deltaOf(now.reading, yScore), stored: st.days[day] || null };
      if (!st.days[day]) {
        var lv = 0; try { lv = ctx.level(); } catch (e) { lv = 0; }
        var res = record(st, snapshotOf(now.reading, now.favor, { needNow: now.needNow, look: { level: lv, mood: ctx.world ? ctx.world.mood || "pure" : "pure" }, note: "reso.note." + now.reading.level, savedAt: ctx.clock() }));
        if (res.written) { try { ctx.save(KEY, res.store); } catch (e) { /* storage full: the day is simply not kept */ } value.stored = res.store.days[day]; if (ctx.log) ctx.log("world", "오늘의 공명 기록: " + day + " " + now.reading.shown + " (" + now.reading.level + ")"); }
      }
    }
    ctx._reso = { day: day, value: value };
    return value;
  }
  function elName(ctx, i) { return tr(ctx, "reso.el." + i); }
  function needText(ctx, need) {
    if (!need || need.main === null || need.main === undefined) return tr(ctx, "reso.need.none");
    return tr(ctx, "reso.need.main", { e: elName(ctx, need.main) }) + (need.second === null || need.second === undefined ? "" : " · " + tr(ctx, "reso.need.second", { e: elName(ctx, need.second) }));
  }
  function swatch(ctx, i) { return ctx.el("i", { class: "sw", style: "background:" + EL_HEX[i] }); }
  function statusBox(ctx) {
    var el = ctx.el, win = el("div", { class: "sys-win reso-win" }), t = today(ctx);
    win.appendChild(el("p", { class: "sys-cap", text: "SYSTEM · TODAY'S RESONANCE" }));
    if (!t) { win.appendChild(el("p", { class: "sys-muted", text: tr(ctx, "reso.none") })); return win; }
    var r = t.reading, d = t.delta;
    win.appendChild(el("div", { class: "st-lv" }, [el("span", { class: "sys-muted", text: tr(ctx, "reso.score") }), el("span", { class: "sys-big gold", text: String(r.shown) }),
      el("span", { class: "sys-muted", text: " / 100 · " + tr(ctx, "reso.level." + r.level) })]));
    win.appendChild(el("div", { class: "sys-bar" }, [el("i", { style: "width:" + Math.max(0, Math.min(100, r.score)).toFixed(1) + "%" })]));
    win.appendChild(el("p", { class: d !== null && d > 0 ? "green" : "sys-muted", text: d === null ? tr(ctx, "reso.delta.first") : d > 0 ? tr(ctx, "reso.delta.up", { d: d }) : d < 0 ? tr(ctx, "reso.delta.down", { d: -d }) : tr(ctx, "reso.delta.same") }));
    var need = el("p", { class: "reso-need" }, [el("span", { class: "sys-muted", text: tr(ctx, "reso.need") + "  " })]);
    if (t.favor && t.favor.main !== null) {
      need.appendChild(swatch(ctx, t.favor.main)); need.appendChild(el("span", { text: " " + tr(ctx, "reso.need.main", { e: elName(ctx, t.favor.main) }) }));
      if (t.favor.second !== null) { need.appendChild(el("span", { text: "   " })); need.appendChild(swatch(ctx, t.favor.second)); need.appendChild(el("span", { text: " " + tr(ctx, "reso.need.second", { e: elName(ctx, t.favor.second) }) })); }
    } else need.appendChild(el("span", { text: tr(ctx, "reso.need.none") }));
    win.appendChild(need);
    if (t.needNow) {
      var nn = el("p", { class: "reso-need" }, [el("span", { class: "sys-muted", text: tr(ctx, "reso.needNow") + "  " })]);
      if (t.needNow.main !== null) {
        nn.appendChild(swatch(ctx, t.needNow.main)); nn.appendChild(el("span", { text: " " + tr(ctx, "reso.need.main", { e: elName(ctx, t.needNow.main) }) }));
        if (t.needNow.second !== null) { nn.appendChild(el("span", { text: "   " })); nn.appendChild(swatch(ctx, t.needNow.second)); nn.appendChild(el("span", { text: " " + tr(ctx, "reso.need.second", { e: elName(ctx, t.needNow.second) }) })); }
      } else nn.appendChild(el("span", { text: tr(ctx, "reso.need.none") }));
      win.appendChild(nn);
    }
    win.appendChild(el("p", { text: tr(ctx, "reso.note." + r.level) }));
    var lv = 0, days = 0; try { lv = ctx.level(); days = ctx.confirmedDays ? ctx.confirmedDays() : 0; } catch (e) { /* shown as 0 */ }
    win.appendChild(el("p", { class: "sys-muted", text: tr(ctx, "reso.growth", { lv: lv, days: days }) }));
    win.appendChild(el("p", { class: "sys-muted", text: tr(ctx, "reso.range", { lo: Math.round(r.low), hi: Math.round(r.high) }) + " · " + tr(ctx, "reso.basis", { day: r.day, v: r.version }) }));
    win.appendChild(el("p", { class: "sys-muted", text: tr(ctx, "reso.disclaimer") }));
    return win;
  }
  // one line for a diary page: what was shown on that day (from the stored snapshot only; a day without one shows nothing)
  function diaryLine(ctx, date) {
    var e = readStore(ctx).days[date]; if (!e) return null;
    return ctx.el("p", { class: "d-reso sys-muted", text: tr(ctx, "reso.diary", { n: e.shown, level: tr(ctx, "reso.level." + e.level), need: needText(ctx, e.needNow || e.need) }) });
  }
  // Admin preview (user 2026-12-09: "그날의 사주 점수에 따라 변화하는 세계를 체크"): a score and needed elements chosen in the admin tab replace what the
  // world scene is given, for this browser tab only (sessionStorage). Nothing is recorded: the status box, the diary and the stored days keep the real values.
  var PREVIEW_KEY = "dreamtree.admin.reso_preview";
  function preview() { try { var p = JSON.parse(sessionStorage.getItem(PREVIEW_KEY) || "null"); return p && typeof p.score === "number" ? p : null; } catch (e) { return null; } }
  function setPreview(p) { try { if (p) sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(p)); else sessionStorage.removeItem(PREVIEW_KEY); } catch (e) { /* private mode */ } }
  function previewParams(p) {
    var s = Math.max(0, Math.min(100, +p.score)), post = Math.max(-1, Math.min(1, (s - 50) / 12.5)), pr = p.main === null || p.main === undefined || p.main < 0 ? "" : p.main + "," + (p.second === null || p.second === undefined || p.second < 0 ? "" : p.second);
    var o = { resonance: post.toFixed(3), need: pr, resoScore: s.toFixed(1) };
    if (pr) { o.needNow = pr; o.needK = Math.max(0, Math.min(1, p.k === undefined ? 0.5 : +p.k)).toFixed(3); }
    return o;
  }
  function scene(ctx) { var pv = preview(); if (pv) return previewParams(pv); var t = today(ctx); return t ? sceneParams(t.reading, t.favor, t.needNow) : null; }

  return { logic: logic, ui: { today: today, sceneParams: scene, statusBox: statusBox, diaryLine: diaryLine, read: read, preview: preview, setPreview: setPreview, previewParams: previewParams } };
});
