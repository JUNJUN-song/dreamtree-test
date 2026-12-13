// Dream Tree languages (master spec 17): 9 languages, 10 locales - 한국어, English, 日本語, 简体中文, 繁體中文, Español,
// Français, Deutsch, Português, Русский. Local resources only (data/i18n/<code>.json, browser copy data/browser/i18n.js),
// no translation service, no network. The language is a display choice only: it is kept apart from the birth place,
// the time zone and the climate (none of them is read or changed here).
//   t(key, params)   the text of the current language; "{name}" is replaced by params.name. Missing in that language ->
//                    the Korean text; missing everywhere -> the key itself (tests/check_i18n.js keeps every key present).
//   has(key)         true when the key exists in the Korean source (every locale has the same keys)
//   num(v)           a number already formatted by the game ("-1234.50", "+0.3", 15) shown with the locale's digit
//                    grouping and decimal mark; the digits themselves are never rounded again (values unchanged)
//   date(dayKey, o)  a mission-day key "YYYY-MM-DD" through Intl.DateTimeFormat (UTC, so the day never shifts); o =
//                    Intl options, default year/month/day numeric
//   dateTime(ms)     a moment in the device's own time zone, in the locale's form
//   lang(), setLang(code), LANGS, onChange(fn) -> unsubscribe function, intl() (the Intl locale tag)
// Default language: the saved choice ("dreamtree.v1.lang"), else the first supported device language, else ko.
// In Node (tests) the language is always ko and the texts are read from data/i18n/*.json.
(function (root, factory) {
  var api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DT_I18N = api;
})(typeof window !== "undefined" ? window : this, function (root) {
  "use strict";
  var KEY = "dreamtree.v1.lang";
  var LANGS = [
    { code: "ko", name: "한국어", intl: "ko-KR" },
    { code: "en", name: "English", intl: "en-US" },
    { code: "ja", name: "日本語", intl: "ja-JP" },
    { code: "zh-Hans", name: "简体中文", intl: "zh-Hans-CN" },
    { code: "zh-Hant", name: "繁體中文", intl: "zh-Hant-TW" },
    { code: "es", name: "Español", intl: "es-ES" },
    { code: "fr", name: "Français", intl: "fr-FR" },
    { code: "de", name: "Deutsch", intl: "de-DE" },
    { code: "pt", name: "Português", intl: "pt-BR" },
    { code: "ru", name: "Русский", intl: "ru-RU" }
  ];
  var CODES = LANGS.map(function (l) { return l.code; });
  var BROWSER = typeof window !== "undefined" && typeof document !== "undefined";

  // ---- texts: the browser copy (window.DT_I18N_DATA) or, in Node, the JSON files themselves
  var DATA = {};
  if (BROWSER) DATA = root.DT_I18N_DATA || {};
  else if (typeof require === "function") {
    var fs = require("fs"), path = require("path");
    CODES.forEach(function (c) {
      try { DATA[c] = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "i18n", c + ".json"), "utf8")); } catch (e) { DATA[c] = {}; }
    });
  }

  // a device language tag -> a supported code (null when none fits). Chinese: Hant for TW / HK / MO or an explicit Hant
  // script, otherwise Hans. Other languages by their first subtag (pt-PT and pt-BR -> pt, en-GB -> en, ...).
  function match(tag) {
    var t = String(tag || "").toLowerCase().replace(/_/g, "-");
    if (!t) return null;
    if (t === "zh" || t.indexOf("zh-") === 0) return /(^|-)(hant|tw|hk|mo)(-|$)/.test(t) ? "zh-Hant" : "zh-Hans";
    var base = t.split("-")[0];
    for (var i = 0; i < CODES.length; i++) if (CODES[i] === base) return CODES[i];
    return null;
  }
  function detect(list) {
    for (var i = 0; i < (list || []).length; i++) { var m = match(list[i]); if (m) return m; }
    return "ko";
  }
  function stored() {
    try { var v = root.localStorage && root.localStorage.getItem(KEY); return CODES.indexOf(v) >= 0 ? v : null; } catch (e) { return null; }
  }
  function deviceLangs() {
    var n = root.navigator;
    if (!n) return [];
    return n.languages && n.languages.length ? Array.prototype.slice.call(n.languages) : [n.language];
  }
  var cur = BROWSER ? (stored() || detect(deviceLangs())) : "ko";
  var listeners = [];

  function info(code) { for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i]; return LANGS[0]; }
  function fill(s, p) {
    if (!p) return s;
    return s.replace(/\{(\w+)\}/g, function (m, k) { return Object.prototype.hasOwnProperty.call(p, k) && p[k] !== undefined && p[k] !== null ? String(p[k]) : m; });
  }
  function has(key) { return !!DATA.ko && Object.prototype.hasOwnProperty.call(DATA.ko, key); }
  function t(key, params) {
    var d = DATA[cur], s = d && Object.prototype.hasOwnProperty.call(d, key) ? d[key] : undefined;
    if (typeof s !== "string" && DATA.ko && Object.prototype.hasOwnProperty.call(DATA.ko, key)) s = DATA.ko[key];
    return typeof s === "string" ? fill(s, params) : key;
  }

  // ---- numbers: only the separators change. Symbols come from Intl for the current locale (cached per language).
  var numCache = {};
  function numParts() {
    if (numCache[cur]) return numCache[cur];
    var p = { group: null, dec: ".", nf: null };
    try {
      p.nf = new Intl.NumberFormat(info(cur).intl, { maximumFractionDigits: 0, useGrouping: true });
      new Intl.NumberFormat(info(cur).intl).formatToParts(1.5).forEach(function (x) { if (x.type === "decimal") p.dec = x.value; });
    } catch (e) { p.nf = null; }
    return (numCache[cur] = p);
  }
  function num(v) {
    var s = String(v), m = /^([+\-−]?)(\d+)(?:\.(\d+))?$/.exec(s);
    if (!m || m[2].length > 15) return s;
    var p = numParts(), whole = p.nf ? p.nf.format(Number(m[2])) : m[2];
    return m[1] + whole + (m[3] !== undefined ? p.dec + m[3] : "");
  }

  // ---- dates: mission-day keys are calendar days, shown in UTC so that no time zone moves them
  var dateCache = {};
  function date(dayKey, opts) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dayKey || ""));
    if (!m) return String(dayKey === undefined || dayKey === null ? "" : dayKey);
    var o = Object.assign({ timeZone: "UTC" }, opts || { year: "numeric", month: "numeric", day: "numeric" });
    var k = cur + "|" + JSON.stringify(o);
    try {
      var f = dateCache[k] || (dateCache[k] = new Intl.DateTimeFormat(info(cur).intl, o));
      return f.format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])));
    } catch (e) { return dayKey; }
  }
  function dateTime(ms) {
    try { return new Date(ms).toLocaleString(info(cur).intl); } catch (e) { return new Date(ms).toISOString(); }
  }

  function applyDocLang() {
    try { if (BROWSER && document.documentElement) document.documentElement.lang = cur; } catch (e) { /* no document */ }
  }
  function setLang(code) {
    if (CODES.indexOf(code) < 0) throw new Error("I18N_UNKNOWN_LANG " + code);
    if (code === cur) return false;
    cur = code;
    try { if (root.localStorage) root.localStorage.setItem(KEY, code); } catch (e) { /* not saved: kept for this visit */ }
    applyDocLang();
    listeners.slice().forEach(function (fn) { try { fn(code); } catch (e) { if (typeof console !== "undefined") console.warn("[dreamtree] i18n listener", e); } });
    return true;
  }
  function onChange(fn) {
    listeners.push(fn);
    return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
  }
  applyDocLang();

  return {
    KEY: KEY, LANGS: LANGS.map(function (l) { return { code: l.code, name: l.name, intl: l.intl }; }),
    t: t, has: has, num: num, date: date, dateTime: dateTime, fill: fill,
    lang: function () { return cur; }, intl: function () { return info(cur).intl; },
    setLang: setLang, onChange: onChange, match: match, detect: detect,
    _data: DATA
  };
});
