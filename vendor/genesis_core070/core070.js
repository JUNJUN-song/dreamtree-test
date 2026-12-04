/* Genesis Engine 0.7.0 in JavaScript: the game Core, ported from the Python package (law 8e7f6c8e..., build d6e442ca...).

   Every law value is computed with the same operations in the same order as the Python Core, so the results agree bit
   for bit: elementary functions from GSM-2 (correctly rounded, gsm2.js), sums left to right or exactly rounded (fsum),
   identities by GCS-1 + SHA-256. Data files (world zeros, calendar, time zones) are the package's own, byte for byte.

   Ported:      calendar (four pillars, luck pillars, solar terms, lunar dates, the bundled time zones), the personal profile,
                the zeta-derived node hierarchy and its geometry, the world-zero table, the pair law (scan), the counting
                rule, the self's own energy (F-own) and the game Core (events, keys, the rate ledger).
                sample() (the instant reading used by the action bonus) with the correctly rounded world function W(u)
                from zeta070.js, and the action record of the game layer (Journal.action, without the storage).
   Not yet:     node zeros whose phase index is so large that the Core switches to multiprecision (it throws
                ROOT_NEEDS_MULTIPRECISION_PORT there instead of giving a different value). Inside the bundled zero
                table this first happens about 38.5 game years after the birth of the world (5.5 real years at 1 : 7).
*/
(function (root) {
  "use strict";
  var NODE = typeof module !== "undefined" && module.exports;
  var G = NODE ? require("./gsm2.js") : root.GSM2;
  var X = NODE ? require("./exact.js") : root.GENESIS_EXACT;
  var DATA = NODE ? require("./data/core070_data.js") : root.GENESIS_DATA;
  var ZETA = NODE ? require("./zeta070.js") : root.GenesisZeta070;
  var sin = G.sin, cos = G.cos, sincos = G.sincos, exp = G.exp, expm1 = G.expm1, tanh = G.tanh, atan2 = G.atan2,
      powpos = G.powpos, ln = G.log, sqrt = Math.sqrt, PI = Math.PI, TAU = PI + PI;
  var dsum = X.dsum, fsum = X.fsum, pymod = X.pymod, pyround = X.pyround, floorDiv = X.floorDiv, Frac = X.Frac, digest = X.digest;

  function fail(code) { var e = new Error(code); e.code = code; throw e; }
  function bytesOf(name) {
    var s = DATA.files[name]; if (s === undefined) fail("DATA_MISSING " + name);
    if (NODE) return new Uint8Array(Buffer.from(s, "base64"));
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function textOf(name) { return new TextDecoder().decode(bytesOf(name)); }

  // ================================================================ configuration (common.py, versioned_config.json)
  var CFG = JSON.parse(textOf("versioned_config.json"));
  var RUNTIME = JSON.parse(textOf("runtime_settings.json"));
  var SETTINGS = JSON.parse(textOf("dream_tree.json"));
  var LAW_ID = DATA.meta.law_id, BUILD_ID = DATA.meta.build_id;
  var DAY = 86400000000;
  var YEAR = pyround(RUNTIME.year_days * DAY);
  var SCALE = DAY * RUNTIME.game_days_per_u, METRES = RUNTIME.space_m;
  var STEMS = "甲乙丙丁戊己庚辛壬癸", BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
  var CYCLE = []; for (var ci = 0; ci < 60; ci++) CYCLE.push(STEMS[ci % 10] + BRANCHES[ci % 12]);
  function si(c) { var i = STEMS.indexOf(c); if (i < 0) fail("NOT_A_STEM"); return i; }
  function bi(c) { var i = BRANCHES.indexOf(c); if (i < 0) fail("NOT_A_BRANCH"); return i; }
  function imod(a, n) { return ((a % n) + n) % n; }                 // Python % on integers
  function bisectRight(arr, x, key) { var lo = 0, hi = arr.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (x < (key ? key(arr[mid]) : arr[mid])) hi = mid; else lo = mid + 1; } return lo; }
  function bisectLeft(arr, x) { var lo = 0, hi = arr.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (arr[mid] < x) lo = mid + 1; else hi = mid; } return lo; }

  // ulp(x) of Python's math.ulp for finite x
  function ulp(x) {
    x = Math.abs(x); if (x === 0) return 5e-324; if (!isFinite(x)) return x;
    var dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, x);
    var hi = dv.getUint32(0), lo = dv.getUint32(4);
    if (hi === 0x7fefffff && lo === 0xffffffff) { dv.setUint32(0, 0x7fefffff); dv.setUint32(4, 0xfffffffe); return x - dv.getFloat64(0); }
    if (lo === 0xffffffff) { hi += 1; lo = 0; } else lo += 1;
    dv.setUint32(0, hi); dv.setUint32(4, lo); return dv.getFloat64(0) - x;
  }
  function bitLength(m) { m = Math.abs(m); return m === 0 ? 0 : m.toString(2).length; }   // exact for safe integers

  // exact rational a*b/c (integers) rounded to the nearest double, as Python's int*int/int
  function ratioToDouble(num, den) {
    num = BigInt(num); den = BigInt(den);
    var neg = (num < 0n) !== (den < 0n); if (num < 0n) num = -num; if (den < 0n) den = -den;
    if (num === 0n) return 0;
    var s = 0, q = num / den;
    var bits = q.toString(2).length;
    s = Math.max(0, 80 - bits);
    var scaled = num << BigInt(s), Q = scaled / den, rem = scaled % den;
    var N = Q * 2n + (rem === 0n ? 0n : 1n);
    var v = G._nearest(N, -(s + 1));
    return neg ? -v : v;
  }

  // ================================================================ calendar: civil dates (proleptic Gregorian)
  function daysFromCivil(y, m, d) {
    y -= m <= 2 ? 1 : 0;
    var era = Math.floor(y / 400), yoe = y - era * 400;
    var doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
    var doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
    return era * 146097 + doe - 719468;
  }
  function civilFromDays(z) {
    z += 719468;
    var era = Math.floor(z / 146097), doe = z - era * 146097;
    var yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
    var y = yoe + era * 400, doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
    var mp = Math.floor((5 * doy + 2) / 153), d = doy - Math.floor((153 * mp + 2) / 5) + 1, m = mp + (mp < 10 ? 3 : -9);
    return [y + (m <= 2 ? 1 : 0), m, d];
  }
  // a naive date-time held as microseconds since 1970-01-01T00:00 of its own clock
  function parts(us) {
    var days = Math.floor(us / DAY), rem = us - days * DAY;
    var c = civilFromDays(days);
    var hour = Math.floor(rem / 3600000000), minute = Math.floor((rem % 3600000000) / 60000000);
    var second = Math.floor((rem % 60000000) / 1000000), micro = rem % 1000000;
    return { year: c[0], month: c[1], day: c[2], hour: hour, minute: minute, second: second, micro: micro, days: days };
  }
  function isoNaive(us) {
    var p = parts(us), f = function (n, w) { return String(n).padStart(w, "0"); };
    var s = f(p.year, 4) + "-" + f(p.month, 2) + "-" + f(p.day, 2) + "T" + f(p.hour, 2) + ":" + f(p.minute, 2) + ":" + f(p.second, 2);
    return p.micro ? s + "." + f(p.micro, 6) : s;
  }
  // timedelta(seconds=x) for a float x, as CPython builds it (whole seconds, then the fraction rounded to microseconds)
  function secondsToMicros(x) {
    var whole = x < 0 ? Math.ceil(x) : Math.floor(x), frac = x - whole;
    return whole * 1000000 + pyround(frac * 1e6);
  }

  // ---------------------------------------------------------------- time zones (bundled TZif files, as Python zoneinfo)
  function parseTZ(spec) {
    // POSIX TZ string, the forms the bundled zones use: STD offset [DST [offset] ,Mm.w.d[/time],Mm.w.d[/time]]
    var i = 0;
    function name() { if (spec[i] === "<") { var j = spec.indexOf(">", i); var n = spec.slice(i + 1, j); i = j + 1; return n; } var s = i; while (i < spec.length && /[A-Za-z]/.test(spec[i])) i++; return spec.slice(s, i); }
    function offset() {
      var sign = 1; if (spec[i] === "+" || spec[i] === "-") { if (spec[i] === "-") sign = -1; i++; }
      var m = /^(\d{1,3})(?::(\d{2}))?(?::(\d{2}))?/.exec(spec.slice(i)); if (!m) return null; i += m[0].length;
      return sign * ((+m[1]) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)));
    }
    function rule() {
      var m = /^M(\d{1,2})\.(\d)\.(\d)/.exec(spec.slice(i)); if (!m) fail("TZ_RULE_FORM"); i += m[0].length;
      var t = 7200; if (spec[i] === "/") { i++; t = offset(); }
      return { month: +m[1], week: +m[2], wday: +m[3], time: t };
    }
    var std = name(), stdOff = -offset(), out = { std: std, stdOff: stdOff };
    if (i < spec.length && spec[i] !== ",") {
      out.dst = name(); var o = (i < spec.length && spec[i] !== ",") ? offset() : null;
      out.dstOff = o === null ? stdOff + 3600 : -o;
      if (spec[i] === ",") { i++; out.start = rule(); if (spec[i] !== ",") fail("TZ_RULE_FORM"); i++; out.end = rule(); }
    }
    return out;
  }
  function ruleDay(year, r) {                                  // day number of Mm.w.d in year
    var first = daysFromCivil(year, r.month, 1), wd = imod(first + 4, 7);   // 1970-01-01 was a Thursday (4)
    var d = first + imod(r.wday - wd, 7) + (r.week - 1) * 7;
    var nextMonth = r.month === 12 ? daysFromCivil(year + 1, 1, 1) : daysFromCivil(year, r.month + 1, 1);
    while (d >= nextMonth) d -= 7;
    return d;
  }
  function Zone(name, bytes) {
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== "TZif") fail("TZIF_FORMAT");
    function header(at) { return { ver: bytes[at + 4], isut: dv.getUint32(at + 20), isstd: dv.getUint32(at + 24), leap: dv.getUint32(at + 28), time: dv.getUint32(at + 32), type: dv.getUint32(at + 36), chr: dv.getUint32(at + 40) }; }
    var h = header(0), at = 44, size8 = false;
    if (h.ver >= 0x32) {
      at += h.time * 4 + h.time + h.type * 6 + h.chr + h.leap * 8 + h.isstd + h.isut;
      h = header(at); at += 44; size8 = true;
    }
    var W = size8 ? 8 : 4, times = [], idx = [], types = [];
    for (var k = 0; k < h.time; k++) times.push(size8 ? Number(dv.getBigInt64(at + k * 8)) : dv.getInt32(at + k * 4));
    at += h.time * W;
    for (k = 0; k < h.time; k++) idx.push(bytes[at + k]);
    at += h.time;
    for (k = 0; k < h.type; k++) types.push({ off: dv.getInt32(at + k * 6), dst: bytes[at + k * 6 + 4] });
    at += h.type * 6 + h.chr + h.leap * (W + 4) + h.isstd + h.isut;
    var footer = null;
    if (size8 && at < bytes.length) {
      var rest = new TextDecoder().decode(bytes.subarray(at)).split("\n");
      if (rest.length >= 2 && rest[1]) footer = parseTZ(rest[1]);
    }
    var before = types[0]; for (k = 0; k < types.length; k++) if (!types[k].dst) { before = types[k]; break; }
    this.name = name; this.times = times; this.idx = idx; this.types = types; this.before = before; this.footer = footer;
    var offs = {}; types.forEach(function (t) { offs[t.off] = 1; });
    if (footer) { offs[footer.stdOff] = 1; if (footer.dstOff !== undefined) offs[footer.dstOff] = 1; }
    this.offsets = Object.keys(offs).map(Number);
  }
  Zone.prototype.offsetAt = function (t) {                    // UTC offset in seconds at the UTC instant t (seconds)
    var n = this.times.length;
    if (n === 0 || t < this.times[0]) return n === 0 && this.footer ? this.footerOffset(t) : this.before.off;
    if (t >= this.times[n - 1] && this.footer) return this.footerOffset(t);
    return this.types[this.idx[bisectRight(this.times, t) - 1]].off;
  };
  Zone.prototype.footerOffset = function (t) {
    var f = this.footer; if (!f.start) return f.stdOff;
    var y = civilFromDays(Math.floor(t / 86400))[0];
    for (var yy = y - 1; yy <= y + 1; yy++) { /* the year of t decides; neighbours only guard the edges */ }
    var s = ruleDay(y, f.start) * 86400 + f.start.time - f.stdOff, e = ruleDay(y, f.end) * 86400 + f.end.time - f.dstOff;
    var inDst = s < e ? (t >= s && t < e) : !(t >= e && t < s);
    return inDst ? f.dstOff : f.stdOff;
  };
  var ZONES = {};
  var CITIES = JSON.parse(textOf("cities.json"));
  function zone(name) {
    var names = { UTC: 1 }; CITIES.forEach(function (r) { names[r[1]] = 1; });
    if (!names[name]) fail("UNSUPPORTED_ZONE");
    if (!ZONES[name]) ZONES[name] = new Zone(name, bytesOf("zones/" + name));
    return ZONES[name];
  }
  // local wall time (naive microseconds) of a UTC instant
  function toLocal(us, z) {
    var t = Math.floor(us / 1000000);
    return us + z.offsetAt(t) * 1000000;
  }
  function resolveWall(wallUs, z, fold) {
    if (fold !== undefined && fold !== null && fold !== 0 && fold !== 1) fail("BAD_FOLD");
    var valid = [];
    z.offsets.forEach(function (off) {
      var u = wallUs - off * 1000000;
      if (toLocal(u, z) === wallUs && valid.indexOf(u) < 0) valid.push(u);
    });
    valid.sort(function (a, b) { return a - b; });
    if (!valid.length) fail("NONEXISTENT_WALL_TIME");
    if (valid.length > 1 && (fold === undefined || fold === null)) fail("AMBIGUOUS_WALL_TIME");
    if (valid.length === 1) return valid[0];
    return valid[fold === 1 ? valid.length - 1 : 0];
  }

  // ---------------------------------------------------------------- solar terms (offline_calendar/solar.py)
  var L_TERMS = [
[[175347046,0,0],[3341656,4.6692568,6283.07585],[34894,4.6261,12566.1517],[3497,2.7441,5753.3849],[3418,2.8289,3.5231],[3136,3.6277,77713.7715],[2676,4.4181,7860.4194],[2343,6.1352,3930.2097],[1324,.7425,11506.7698],[1273,2.0371,529.691],[1199,1.1096,1577.3435],[990,5.233,5884.927],[902,2.045,26.298],[857,3.508,398.149],[780,1.179,5223.694],[753,2.533,5507.553],[505,4.583,18849.228],[492,4.205,775.523],[357,2.92,.067],[317,5.849,11790.629],[284,1.899,796.298],[271,.315,10977.079],[243,.345,5486.778],[206,4.806,2544.314],[205,1.869,5573.143],[202,2.458,6069.777],[156,.833,213.299],[132,3.411,2942.463],[126,1.083,20.775],[115,.645,.98],[103,.636,4694.003],[102,.976,15720.839],[102,4.267,7.114],[99,6.21,2146.17],[98,.68,155.42],[86,5.98,161000.69],[85,1.30,6275.96],[85,3.67,71430.70],[80,1.81,17260.15],[79,3.04,12036.46],[75,1.76,5088.63],[74,3.50,3154.69],[74,4.68,801.82],[70,.83,9437.76],[62,3.98,8827.39],[61,1.82,7084.90],[57,2.78,6286.60],[56,4.39,14143.50],[56,3.47,6279.55],[52,.19,12139.55],[52,1.33,1748.02],[51,.28,5856.48],[49,.49,1194.45],[41,5.37,8429.24],[41,2.40,19651.05],[39,6.17,10447.39],[37,6.04,10213.29],[37,2.57,1059.38],[36,1.71,2352.87],[36,1.78,6812.77],[33,.59,17789.85],[30,.44,83996.85],[30,2.74,1349.87],[25,3.16,4690.48]],
[[628331966747,0,0],[206059,2.678235,6283.07585],[4303,2.6351,12566.1517],[425,1.590,3.523],[119,5.796,26.298],[109,2.966,1577.344],[93,2.59,18849.23],[72,1.14,529.69],[68,1.87,398.15],[67,4.41,5507.55],[59,2.89,5223.69],[56,2.17,155.42],[45,.40,796.30],[36,.47,775.52],[29,2.65,7.11],[21,5.34,.98],[19,1.85,5486.78],[19,4.97,213.30],[17,2.99,6275.96]],
[[52919,0,0],[8720,1.0721,6283.0758],[309,.867,12566.152],[27,.05,3.52],[16,5.19,26.30]],
[[289,5.844,6283.076],[35,0,0],[17,5.49,12566.15]],[[114,3.142,0],[8,4.13,6283.08]]];
  var LEAPS = [197207,197301,197401,197501,197601,197701,197801,197901,198001,198107,198207,198307,198507,198801,199001,199101,199207,199307,199407,199601,199707,199901,200601,200901,201207,201507,201701];
  var DEG2RAD = PI / 180, RAD2DEG = 180 / PI;
  function radians(x) { return x * DEG2RAD; }
  function degrees(x) { return x * RAD2DEG; }
  function ttOffset(us) {
    var d = parts(us);
    if (d.year >= 1972) return 42.184 + bisectRight(LEAPS, d.year * 100 + d.month);
    var y = d.year + (d.month - .5) / 12, t;
    if (y < 1920) { t = y - 1900; return -2.79 + 1.494119 * t - .0598939 * t * t + .0061966 * (t * t * t) - .000197 * (t * t * t * t); }
    if (y < 1941) { t = y - 1920; return 21.20 + .84493 * t - .076100 * t * t + .0020936 * (t * t * t); }
    if (y < 1961) { t = y - 1950; return 29.07 + .407 * t - t * t / 233 + (t * t * t) / 2547; }
    t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - (t * t * t) / 718;
  }
  function solarLongitude(us) {
    var T = ((2440587.5 + us / DAY + ttOffset(us) / 86400) - 2451545) / 36525, t = T / 10;
    var longitude = 0, power = 1;
    for (var r = 0; r < L_TERMS.length; r++) {
      var row = L_TERMS[r], series = 0;
      for (var k = 0; k < row.length; k++) series += row[k][0] * cos(row[k][1] + row[k][2] * t);
      longitude += power * series; power *= t;
    }
    longitude /= 1e8;
    var omega = radians(125.04452 - 1934.136261 * T), sun = radians(280.4665 + 36000.7698 * T), moon = radians(218.3165 + 481267.8813 * T);
    var nut = (-17.20 * sin(omega) - 1.32 * sin(2 * sun) - .23 * sin(2 * moon) + .21 * sin(2 * omega));
    var r1 = 1.00014 - .01671 * cos(radians(357.529 + 35999.05 * T)) - .00014 * cos(2 * radians(357.529 + 35999.05 * T));
    return pymod(degrees(longitude) + 180 + (nut - .09033 - 20.4898 / r1) / 3600, 360);
  }
  var TERMS = {};
  function terms(year) {
    if (TERMS[year]) return TERMS[year];
    var rows = [];
    for (var month = 1; month <= 12; month++) {
      var target = imod(285 + 30 * (month - 1), 360);
      var lo = daysFromCivil(year, month, 1) * DAY, hi = lo + 10 * DAY;
      var offset = function (t) { return pymod(solarLongitude(t) - target + 180, 360) - 180; };
      if (!(offset(lo) < 0 && 0 < offset(hi))) fail("TERM_BRACKET");
      while (hi - lo > 200000) { var mid = Math.floor((lo + hi) / 2); if (offset(mid) < 0) lo = mid; else hi = mid; }
      rows.push(Math.floor((lo + hi) / 2));
    }
    TERMS[year] = rows;
    return rows;
  }
  function equationMinutes(us) {
    var days = us / DAY + 2440587.5 - 2451545;
    var L0 = pymod(280.460 + .9856474 * days, 360);
    var M = radians(pymod(357.528 + .9856003 * days, 360));
    var lam = radians(L0 + 1.915 * sin(M) + .020 * sin(2 * M));
    var ra = degrees(atan2(cos(radians(23.439 - .0000004 * days)) * sin(lam), cos(lam)));
    return 4 * (pymod(L0 - ra + 180, 360) - 180);
  }

  // ---------------------------------------------------------------- Korean lunar dates and the four pillars
  var LUNAR = null;
  function lunarIndex() {
    if (LUNAR) return LUNAR;
    var lines = textOf("korean_years.csv").trim().split(/\r?\n/), starts = [], byMonth = {};
    for (var li = 1; li < lines.length; li++) {
      var v = lines[li].split(",").map(Number), y = v[0], leap = v[1], m = v[2], d = v[3], mask = v[4];
      var begin = daysFromCivil(y, m, d);
      if (starts.length && begin !== starts[starts.length - 1][0] + starts[starts.length - 1][2]) fail("LUNAR_DATA_GAP");
      var mons = []; for (var k = 1; k <= 12; k++) mons.push([k, false]);
      if (leap) mons.splice(leap, 0, [leap, true]);
      for (var pos = 0; pos < mons.length; pos++) {
        var length = 29 + ((mask & (0x8000 >> pos)) ? 1 : 0), key = y + "/" + mons[pos][0] + "/" + mons[pos][1];
        starts.push([begin, [y, mons[pos][0], mons[pos][1]], length]); byMonth[key] = [begin, length];
        begin += length;
      }
    }
    LUNAR = { dates: starts.map(function (s) { return s[0]; }), rows: starts, byMonth: byMonth };
    return LUNAR;
  }
  function fromLunar(y, m, d, leap) {
    if (typeof leap !== "boolean") fail("LUNAR_LEAP_FLAG_REQUIRED");
    var rec = lunarIndex().byMonth[y + "/" + m + "/" + leap];
    if (!rec || !(1 <= d && d <= rec[1])) fail("INVALID_LUNAR_DATE");
    return rec[0] + d - 1;
  }
  function toLunar(dayNumber) {
    var L = lunarIndex(), i = bisectRight(L.dates, dayNumber) - 1;
    if (i < 0) fail("LUNAR_RANGE");
    var row = L.rows[i], day = dayNumber - row[0] + 1;
    if (day > row[2]) fail("LUNAR_RANGE");
    return { year: row[1][0], month: row[1][1], day: day, leap: row[1][2] };
  }
  function location(b) {
    var city, z, lat, lon;
    if (b.city) {
      var key = String(b.city).toLowerCase();
      var rows = CITIES.filter(function (r) { return [r[0]].concat(r[4]).map(function (s) { return s.toLowerCase(); }).indexOf(key) >= 0; });
      if (rows.length !== 1) fail(rows.length ? "AMBIGUOUS_CITY" : "UNSUPPORTED_CITY");
      city = rows[0][0]; z = rows[0][1]; lat = rows[0][2]; lon = rows[0][3];
    } else {
      if (!("zone" in b && "latitude" in b && "longitude" in b)) fail("LOCATION_REQUIRED");
      city = "coordinate"; z = b.zone; lat = b.latitude; lon = b.longitude;
    }
    if ((b.zone !== undefined ? b.zone : z) !== z) fail("ZONE_CITY_CONFLICT");
    lat = Number(b.latitude !== undefined ? b.latitude : lat); lon = Number(b.longitude !== undefined ? b.longitude : lon);
    if (!(-90 <= lat && lat <= 90 && -180 <= lon && lon <= 180)) fail("BAD_COORDINATE");
    zone(z);
    return { city: city, zone: z, latitude: lat, longitude: lon };
  }
  function rules(b) {
    var clock = b.clock !== undefined ? b.clock : RUNTIME.solar_clock, day = b.day_boundary !== undefined ? b.day_boundary : RUNTIME.day_boundary;
    if (["civil", "standard", "mean", "apparent"].indexOf(clock) < 0 || ["midnight", "zi23"].indexOf(day) < 0) fail("BAD_CLOCK_RULE");
    return { clock: clock, day_boundary: day };
  }
  function correctedClock(us, loc, rule) {
    if (rule === "civil") return toLocal(us, zone(loc.zone));
    if (rule === "standard") fail("STANDARD_CLOCK_NOT_PORTED");
    var sec = 240 * loc.longitude;
    if (rule === "apparent") sec += 60 * equationMinutes(us);
    return us + secondsToMicros(sec);
  }
  function pillars(us, loc, rule) {
    var ly = parts(toLocal(us, zone(loc.zone))).year;
    if (!(1900 <= ly && ly <= 8000)) fail("LUCK_CALENDAR_RANGE");
    var y = parts(us).year, ts = terms(y);
    var ix = bisectRight(ts, us) - 1;
    var jy = us >= ts[1] ? y : y - 1;
    var solarMonth = ix >= 0 ? imod(ix - 1, 12) : 10;
    var yi = imod(jy - 4, 60), mb = imod(2 + solarMonth, 12), ms = imod(2 * (yi % 10) + 2 + solarMonth, 10);
    var local = correctedClock(us, loc, rule.clock), lp = parts(local);
    var day = lp.days + (rule.day_boundary === "zi23" && lp.hour >= 23 ? 1 : 0);
    var di = imod(day - daysFromCivil(2000, 1, 7), 60), hb = imod(Math.floor((lp.hour + 1) / 2), 12), hs = imod(2 * (di % 10) + hb, 10);
    var neighbors = [ts[Math.max(ix, 0)], ts[Math.min(ix + 1, 11)]];
    return [[CYCLE[yi], STEMS[ms] + BRANCHES[mb], CYCLE[di], STEMS[hs] + BRANCHES[hb]], local,
            Math.min(Math.abs(us - neighbors[0]), Math.abs(us - neighbors[1]))];
  }
  function natal(b) {
    var loc = location(b), rule = rules(b);
    if (!b.time) fail("BIRTH_TIME_REQUIRED");
    if (!b.date) fail("BIRTH_DATE_REQUIRED");
    var kind = b.calendar; if (kind !== "solar" && kind !== "korean_lunar") fail("CALENDAR_REQUIRED");
    var ymd = String(b.date).split("-").map(function (s) { return /^\s*[+-]?\d+\s*$/.test(s) ? parseInt(s, 10) : NaN; });
    if (ymd.length !== 3 || ymd.some(isNaN)) fail("INVALID_BIRTH_DATE");
    var dayNumber;
    if (kind === "korean_lunar") dayNumber = fromLunar(ymd[0], ymd[1], ymd[2], b.leap);
    else {
      dayNumber = daysFromCivil(ymd[0], ymd[1], ymd[2]);
      var back = civilFromDays(dayNumber); if (back[0] !== ymd[0] || back[1] !== ymd[1] || back[2] !== ymd[2] || ymd[0] < 1) fail("INVALID_BIRTH_DATE");
    }
    var yr = civilFromDays(dayNumber)[0];
    if (!(1900 <= yr && yr <= 2050)) fail("BIRTH_DATE_RANGE");
    if (kind === "solar" && b.leap) fail("UNEXPECTED_LEAP_FLAG");
    var tm = /^([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\.([0-9]{1,6}))?)?$/.exec(b.time);
    if (!tm) fail("BIRTH_TIME_FORMAT");
    var hh = +tm[1], mi = +tm[2], ss = +(tm[3] || 0), fr = tm[4] ? +(tm[4] + "000000").slice(0, 6) : 0;
    if (hh > 23 || mi > 59 || ss > 59) fail("BIRTH_TIME_FORMAT");
    var wall = dayNumber * DAY + hh * 3600000000 + mi * 60000000 + ss * 1000000 + fr;
    var us = resolveWall(wall, zone(loc.zone), b.fold);
    var pp = pillars(us, loc, rule), p = pp[0], local = pp[1], dist = pp[2], flags = [];
    if (dist <= RUNTIME.solar_guard_seconds * 1000000) { flags.push("TERM_WITHIN_120S"); if (!b.allow_boundary_estimate) fail(flags[0]); }
    if (rule.clock === "apparent") {
      var lp = parts(local), mins = lp.hour * 60 + lp.minute + lp.second / 60, near = Infinity;
      [0, 24].concat([1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23]).forEach(function (h) { near = Math.min(near, Math.abs(mins - h * 60)); });
      if (near < 2) { flags.push("APPARENT_CLOCK_NEAR_BOUNDARY"); if (!b.allow_boundary_estimate) fail(flags[flags.length - 1]); }
    }
    var direction = b.direction;
    if (direction === undefined || direction === null) {
      if (b.sex_rule !== "male" && b.sex_rule !== "female") fail("LUCK_DIRECTION_REQUIRED");
      var yang = si(p[0][0]) % 2 === 0;
      direction = yang === (b.sex_rule === "male") ? "forward" : "reverse";
    }
    if (direction !== "forward" && direction !== "reverse") fail("BAD_DIRECTION");
    var y0 = parts(us).year, tlist = [];
    for (var yy = y0 - 1; yy <= y0 + 1; yy++) tlist = tlist.concat(terms(yy));
    var target = direction === "forward" ? tlist[bisectLeft(tlist, us)] : tlist[bisectRight(tlist, us) - 1];
    var diff = Math.abs(target - us);
    var age = diff / (3 * DAY);
    var first = us + pyround(ratioToDouble(BigInt(diff) * BigInt(YEAR), BigInt(3 * DAY)));
    return { pillars: p, location: loc, rules: rule, birth_us: us, lunar: toLunar(dayNumber), effective_local: isoNaive(local),
             direction: direction, first_age_years: age, first_luck_us: first, reference_term_us: target, flags: flags };
  }
  function decade(chart, n) {
    if (n < 0) return null;
    var sign = chart.direction === "forward" ? 1 : -1;
    return CYCLE[imod(CYCLE.indexOf(chart.pillars[1]) + sign * (n + 1), 60)];
  }
  function luckPillars(chart, us) {
    if (us < chart.birth_us) fail("BEFORE_NATAL_BIRTH");
    var pp = pillars(us, chart.location, chart.rules), n = floorDiv(us - chart.first_luck_us, 10 * YEAR);
    return [[decade(chart, n)].concat(pp[0]), pp[2] <= RUNTIME.solar_guard_seconds * 1000000];
  }
  function luckEpoch(chart, worldBirthUs, mode) {
    if (mode !== "birth" && mode !== "current") fail("BAD_LUCK_ANCHOR");
    var us = mode === "birth" ? chart.birth_us : worldBirthUs;
    if (us < chart.birth_us) fail("BEFORE_NATAL_BIRTH");
    return us;
  }

  // ================================================================ personal profile (personal_profile/__init__.py)
  var ELEMENTS = ["목", "화", "토", "금", "수"];
  var HIDDEN = ["癸", "己癸辛", "甲丙戊", "乙", "戊乙癸", "丙戊庚", "丁己", "己丁乙", "庚壬戊", "辛", "戊辛丁", "壬甲"];
  var RATIOS = { 1: [1], 2: [.7, .3], 3: [.6, .3, .1] };
  var SEASON = [[1.5, 1.2, .7, .6, .9], [.9, 1.5, 1.2, .7, .6], [.7, .6, .9, 1.5, 1.2], [1.2, .7, .6, .9, 1.5]];
  var PRIMES = [2, 3, 5, 7, 11, 13, 17, 19];
  var GROUP_ORDER = ["간합", "육합", "충", "형", "파", "해"];
  var GROUPS = { "간합": ["甲己", "乙庚", "丙辛", "丁壬", "戊癸"], "육합": ["子丑", "寅亥", "卯戌", "辰酉", "巳申", "午未"],
    "충": ["子午", "丑未", "寅申", "卯酉", "辰戌", "巳亥", "甲庚", "乙辛", "丙壬", "丁癸"],
    "형": ["子卯", "寅巳", "巳申", "申寅", "丑戌", "戌未", "未丑", "辰辰", "午午", "酉酉", "亥亥"],
    "파": ["子酉", "卯午", "辰丑", "未戌", "寅亥", "巳申"], "해": ["子未", "丑午", "寅巳", "卯辰", "申亥", "酉戌"] };
  var TRIADS = [["亥卯未", 0], ["寅午戌", 1], ["巳酉丑", 3], ["申子辰", 4]];
  function elementOf(c) { return Math.floor(si(c) / 2); }
  function ipow(x, n) { var r = 1; for (var i = 0; i < n; i++) r *= x; return r; }
  function sortedPair(c, d) { return [c, d].sort().join(""); }
  function distribution(c) {
    var ps = STEMS.indexOf(c) >= 0 ? c : HIDDEN[bi(c)], vec = [0, 0, 0, 0, 0], r = RATIOS[ps.length];
    for (var i = 0; i < ps.length; i++) vec[elementOf(ps[i])] += r[i];
    return vec;
  }
  var PAIR_CACHE = {};
  function pair(c, d) {
    var key = sortedPair(c, d); if (PAIR_CACHE[key]) return PAIR_CACHE[key];
    var tags = GROUP_ORDER.filter(function (k) { return GROUPS[k].some(function (it) { return sortedPair(it[0], it[1]) === key; }); });
    var out;
    if (!tags.length) out = [0, []];
    else {
      var rs = CFG.relation_strength;
      out = [tags.indexOf("충") >= 0 ? rs[1] : (tags.indexOf("간합") >= 0 || tags.indexOf("육합") >= 0) ? rs[0] : rs[2], tags];
    }
    PAIR_CACHE[key] = out; return out;
  }
  function relationLabel(dm, e, sameYang) {
    return [["비견", "겁재"], ["식신", "상관"], ["편재", "정재"], ["편관", "정관"], ["편인", "정인"]][imod(e - dm, 5)][sameYang ? 0 : 1];
  }
  function interpret(ps) {
    var chars = ps.join(""), hs = [], i, e;
    for (i = 0; i < chars.length; i++) hs.push(distribution(chars[i]));
    var season = Math.floor(imod(bi(chars[3]) - 2, 12) / 3), factors = SEASON[season];
    var B = []; for (e = 0; e < 5; e++) B.push(factors[e] * dsum(hs.map(function (h) { return h[e]; })));
    var held = dsum(B), assets = B.map(function (x) { return x / held; });
    var dm = elementOf(chars[4]), resource = imod(dm - 1, 5), drain = imod(dm + 1, 5), wealth = imod(dm + 2, 5), control = imod(dm - 2, 5);
    var branches = [chars[1], chars[3], chars[5], chars[7]], stems = [chars[0], chars[2], chars[4], chars[6]];
    var rootv = dsum([1, 3, 5, 7].map(function (j) { return hs[j][dm]; })) / 4;
    var monthHidden = HIDDEN[bi(chars[3])];
    var patternStem = monthHidden[0];
    for (i = 0; i < monthHidden.length; i++) if (stems.indexOf(monthHidden[i]) >= 0) { patternStem = monthHidden[i]; break; }
    var pattern = relationLabel(dm, elementOf(patternStem), si(patternStem) % 2 === si(chars[4]) % 2);
    var support = assets[dm] + assets[resource];
    var strength = tanh(4 * (support - .43) + .60 * (rootv - .25));
    var balance = [0, 0, 0, 0, 0];
    [[dm, -.75], [resource, -.85], [drain, .65], [wealth, .55], [control, .95]].forEach(function (q) { balance[q[0]] = q[1] * strength; });
    var climate = [0, 0, 0, 0, 0];
    if (season === 3) { climate[1] = .42; climate[4] = -.12; }
    if (season === 1) { climate[4] = .42; climate[1] = -.12; }
    if (season === 2) climate[4] = .14;
    if (season === 0) climate[1] = .10;
    var patternBias = [0, 0, 0, 0, 0];
    if ((pattern === "편관" || pattern === "정관") && strength < 0) patternBias[resource] = .12;
    if ((pattern === "비견" || pattern === "겁재") && strength > 0) patternBias[control] = .12;
    var bridge = [0, 0, 0, 0, 0];
    for (e = 0; e < 5; e++) if (Math.min(assets[e], assets[(e + 2) % 5]) > .22) bridge[(e + 1) % 5] += .10;
    var pathology = [0, 0, 0, 0, 0], excess = 0;
    for (e = 1; e < 5; e++) if (assets[e] > assets[excess]) excess = e;
    if (assets[excess] > .40) pathology[(excess + 1) % 5] = .12;
    var y = []; for (e = 0; e < 5; e++) y.push(tanh(balance[e] + climate[e] + bridge[e] + patternBias[e] + pathology[e]));
    return { hs: hs, factors: factors, assets: assets, y: y, season: season };
  }
  function Profile(o) { for (var k in o) this[k] = o[k]; }
  Profile.prototype.evaluate = function (u, order) {
    order = order || 0; if (order < 0) fail("DERIVATIVE_ORDER");
    var terms_ = [];
    for (var i = 0; i < this.amp.length; i++) {
      var a = this.amp[i], w = this.omega[i], p = this.phase[i];
      terms_.push(a * ipow(w, order) * sin(w * u + p + order * PI / 2));
    }
    var val = fsum(terms_);
    for (var k = 0; k < this.edges.length; k++) {
      var ed = this.edges[k], wi = this.omega[ed[0]], wj = this.omega[ed[1]], pi_ = this.phase[ed[0]], pj = this.phase[ed[1]];
      val += .5 * ed[2] * this.amp[ed[0]] * this.amp[ed[1]] * (
        ipow(wi - wj, order) * cos((wi - wj) * u + pi_ - pj + order * PI / 2)
        - ipow(wi + wj, order) * cos((wi + wj) * u + pi_ + pj + order * PI / 2));
    }
    return val / this.norm;
  };
  Profile.prototype.derivativeBound = function (n) {
    var self = this, b = dsum(this.amp.map(function (a, i) { return a * ipow(self.omega[i], n); }));
    this.edges.forEach(function (ed) {
      b += .5 * Math.abs(ed[2]) * self.amp[ed[0]] * self.amp[ed[1]] * (ipow(Math.abs(self.omega[ed[0]] - self.omega[ed[1]]), n) + ipow(self.omega[ed[0]] + self.omega[ed[1]], n));
    });
    return b / this.norm;
  };
  function makeProfile(ps) {
    if (ps.length !== 4 || ps.some(function (s) { return s.length !== 2 || STEMS.indexOf(s[0]) < 0 || BRANCHES.indexOf(s[1]) < 0 || si(s[0]) % 2 !== bi(s[1]) % 2; })) fail("INVALID_PILLARS");
    var chars = ps.join(""), it = interpret(ps), hs = it.hs, m = it.factors, y = it.y;
    var a = hs.map(function (h) { var row = []; for (var e = 0; e < 5; e++) row.push(h[e] * m[e] * exp(CFG.profile_kappa * y[e])); return dsum(row); });
    var whole = dsum(a), amps = a.map(function (x) { return x / whole; });
    var codes = []; for (var j = 0; j < 8; j++) codes.push(j % 2 === 0 ? si(chars[j]) : 10 + bi(chars[j]));
    var w = codes.map(function (c, k) { return (1 + c / 22) * sqrt(PRIMES[k]) / 4; });
    var ph = codes.map(function (code, k) { return 2 * PI * k / 8 + PI * (code % 2); });
    var edges = [];
    for (var i1 = 0; i1 < 8; i1++) for (var i2 = i1 + 1; i2 < 8; i2++) {
      if (i1 % 2 !== i2 % 2) continue;
      var J = pair(chars[i1], chars[i2])[0];
      if (J) edges.push([i1, i2, J]);
    }
    var norm = 1 + dsum(edges.map(function (ed) { return Math.abs(ed[2]) * amps[ed[0]] * amps[ed[1]]; }));
    var key = digest(["genesis-profile/2", LAW_ID, ps.slice(), null, false]);
    return new Profile({ omega: w, amp: amps, phase: ph, edges: edges, norm: norm, y: y, pillars: ps.slice(), key: key });
  }
  function condition(profile, pillar) {
    if (pillar === null || pillar === undefined) return 0;
    var y = profile.y, ds = distribution(pillar[0]), db = distribution(pillar[1]);
    var value = dsum([0, 1, 2, 3, 4].map(function (e) { return y[e] * (ds[e] + db[e]) / 2; }));
    var mod = 0;
    profile.pillars.forEach(function (natalP) {
      for (var k = 0; k < 2; k++) {
        var J = pair(pillar[k], natalP[k])[0];
        if (J) {
          var dist = distribution(natalP[k]);
          var favor = dsum(dist.map(function (v, e) { return y[e] * v; }));
          mod += J * favor / 8;
        }
      }
    });
    return tanh(value + mod);
  }

  // ================================================================ vectors and the dimensionless field (vectors.py, mathfield.py)
  var W_FIRST = [14.134725141734695, 21.022039638771556, 25.01085758014569];
  function dot(a, b) { var t = 0; for (var i = 0; i < a.length; i++) t += a[i] * b[i]; return t; }
  function scale(k, v) { return v.map(function (x) { return k * x; }); }
  function sub(a, b) { return a.map(function (x, i) { return x - b[i]; }); }
  function add(a, b) { return a.map(function (x, i) { return x + b[i]; }); }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { return sqrt(dot(a, a)); }
  function unit(a) { return scale(1 / norm(a), a); }
  function frame(axis) {
    var a = unit(axis), idx = 0;
    for (var i = 1; i < 3; i++) if (Math.abs(a[i]) < Math.abs(a[idx])) idx = i;
    var basis = [0, 0, 0]; basis[idx] = 1;
    var b = unit(sub(basis, scale(dot(basis, a), a)));
    return [a, b, cross(a, b)];
  }
  var WORLD_ROT = null;
  function worldRotation() {
    if (!WORLD_ROT) WORLD_ROT = [frame(W_FIRST), [2 * PI / (W_FIRST[1] - W_FIRST[0]), 2 * PI / (W_FIRST[2] - W_FIRST[1])], [0, 0]];
    return WORLD_ROT;
  }
  function personalRotation(p) {
    if (p._rot) return p._rot;
    var fs = [cos, sin, function (v) { return cos(2 * v); }];
    var a = frame(fs.map(function (f) { return 1 + dsum(p.amp.map(function (x, i) { return x * f(p.phase[i]); })); }));
    var weights = [];
    for (var parity = 0; parity < 2; parity++) {
      var num = [], den = [];
      for (var i = parity; i < 8; i += 2) { num.push(p.amp[i] * p.omega[i]); den.push(p.amp[i]); }
      weights.push(dsum(num) / dsum(den));
    }
    var signs = [1 - 2 * (si(p.pillars[2][0]) % 2), 1 - 2 * (bi(p.pillars[1][1]) % 2)];
    p._rot = [a, [signs[0] * weights[0], signs[1] * weights[1]], [p.phase[4], p.phase[7]]];
    return p._rot;
  }
  function angles(desc, u, q) { return [desc[1][0] * u + desc[2][0] + dot(desc[0][0], q), desc[1][1] * u + desc[2][1] + dot(desc[0][1], q)]; }
  function direction(desc, u, q) {
    var a = desc[0][0], b = desc[0][1], e = desc[0][2], an = angles(desc, u, q);
    var sp = sincos(an[1]), sf = sincos(an[0]), s = sp[0], cp = sp[1], cb = -cp * sf[0], ce = cp * sf[1];
    return [0, 1, 2].map(function (i) { return s * a[i] + cb * b[i] + ce * e[i]; });
  }
  function passageDistance(amp, nw, np) { return Math.abs(amp) * norm(sub(nw, np)); }
  function position(q) {
    if (q.length !== 3 || !q.every(function (v) { return isFinite(Number(v)); })) fail("BAD_POSITION_M");
    return q.map(function (x) { x = Number(x); return x === 0 ? 0 : x; });
  }
  function offsets(p, qs) {
    var q = position(qs), x = q[0], y = q[1], z = q[2];
    var w = .62 * sin(x + .31 * y) + .29 * sin(.43 * y + .73 * z) + .19 * sin(z - .27 * x);
    var c = .7 + p.amp[0];
    var v = .47 * sin(c * y - .28 * z) + .32 * sin(.53 * z + c * x) - .16 * sin(.8 * x - .62 * y);
    return [w, v];
  }
  function shifts(p, q) { return offsets(p, position(q).map(function (v) { return v / RUNTIME.space_m; })); }
  function split(c) {
    var w = CFG.weights;
    function part(sign) { var t = 0; for (var i = 0; i < w.length; i++) t += w[i] * Math.max(sign * c[i], 0); return t; }
    return [part(1), part(-1)];
  }
  function coupling(s, T) {
    if (s < 0 || !(0 <= T && T <= 1)) fail("BAD_COUPLING_INPUT");
    var rawWidth = CFG.width0 * exp(CFG.alpha * T), rawPeak = CFG.V0 * exp(CFG.beta * T);
    var width = Math.min(CFG.width_max, rawWidth), peak = Math.min(CFG.Vmax, rawPeak), r = s / width;
    return [width, peak, peak * exp(-.5 * (r * r)), rawWidth > width, rawPeak > peak];
  }
  function transition(v, V) { if (v < CFG.slope_min) return null; return -expm1(-2 * PI * (V * V) / (CFG.h_eff * v)); }
  function windowOf(p, n, ageU) {
    var phase = p.evaluate(ageU), shape = 1 + .30 * p.evaluate(ageU + 1.7), low = CFG.window_days[0], high = CFG.window_days[1];
    var left = (low + (high - low) * (1 + phase) / 2) * DAY;
    return [left, .45 * left, shape];
  }
  function pulse(offset, left, right, shape) {
    var length = offset < 0 ? left : right, z = Math.abs(offset) / length;
    if (z >= 1) return 0;
    return powpos(.5 + .5 * cos(PI * z), shape);
  }
  function localCrossing(wr, pr, ws, ps) {
    var difference = ws - ps;
    if (Math.abs(difference) < CFG.slope_min) return null;
    return wr + ps * (wr - pr) / difference;
  }

  // ================================================================ node hierarchy (genesis_core/hierarchy.py)
  var GAMMA = W_FIRST.concat([30.424876125859512, 32.93506158773919]);
  var FREQ = GAMMA.map(function (x) { return x / GAMMA[0]; });
  function Node(o) { for (var k in o) this[k] = o[k]; }
  Node.prototype.aggregate = function () { return this.atoms.length > 1; };
  Node.prototype.phaseValue = function (y) {
    var angle = this.omega * y + this.phi;
    if (!this.aggregate()) return [angle, this.omega, 1];
    var ss = 0, cc = 0, dd = 0;
    for (var i = 0; i < this.atoms.length; i++) {
      var a = this.atoms[i], w = this.weights[i], sc = sincos(a.frequency * y + a.phase);
      ss += w * sc[0]; var v = w * sc[1]; cc += v; dd += v * a.frequency;
    }
    return [angle + .5 * ss, this.omega + .5 * dd, (1 + sqrt(cc * cc + ss * ss)) / 2];
  };
  Node.prototype.carrier = function (y) { var pv = this.phaseValue(y); return this.gain * pv[2] * sin(pv[0]); };
  Node.prototype.evaluate = function (y) { return this.carrier(y); };
  Node.prototype.root = function (m) {
    if (!Number.isSafeInteger(m)) fail("BAD_ROOT_INDEX");
    var tol = RUNTIME.root_x_tol;
    if (bitLength(m) > 48 || 4 * ulp(m * PI) > tol * this.omega) fail("ROOT_NEEDS_MULTIPRECISION_PORT");
    var target = m * PI, base = (target - this.phi) / this.omega, odd = imod(m, 2) === 1;
    if (!this.aggregate()) return [base, this.omega * this.gain * (odd ? -1 : 1)];
    var lo = base - .5 / this.omega - 1e-12, hi = base + .5 / this.omega + 1e-12, x = base, pv, done = false;
    for (var it = 0; it < 64; it++) {
      pv = this.phaseValue(x); var res = pv[0] - target;
      if (Math.abs(res) <= Math.max(2e-13, 2e-15 * Math.abs(target)) || hi - lo < 1e-11) { done = true; break; }
      if (res > 0) hi = x; else lo = x;
      var nw = x - res / pv[1]; x = (lo < nw && nw < hi) ? nw : (lo + hi) / 2;
    }
    if (!done) fail("HIERARCHY_ROOT_CONVERGENCE");
    return [x, (odd ? -1 : 1) * this.gain * pv[2] * pv[1]];
  };
  Node.prototype.indices = function (lo, hi) {
    if (Math.max(ulp(lo), ulp(hi)) > RUNTIME.root_x_tol) fail("INTERVAL_NEEDS_HIGH_PRECISION_USE_ROOT_INDEX");
    var a = this.phaseValue(lo)[0] / PI, b = this.phaseValue(hi)[0] / PI, out = [];
    for (var m = Math.ceil(a - 1e-12); m <= Math.floor(b + 1e-12); m++) out.push(m);
    return out;
  };
  function rotationFor(atoms, weights, omega, phi, idx, polarity) {
    var e = dsum(atoms.map(function (a, i) { return a.element * weights[i]; }));
    var phase = phi + TAU * (idx % 8) / 8, sc = sincos(phase);
    var axis = [sc[1], sc[0], .5 + e / 4];
    return [frame(axis), [polarity * omega, FREQ[imod(pyround(e) + 1, 5)] * (-polarity)], [phi, phase]];
  }
  function Hierarchy(profile) {
    var letters = profile.pillars.join(""), season = interpret(profile.pillars).factors, ys = profile.y.slice();
    var groups = {}, groupOrder = [], leaves = [], month = bi(letters[3]), dm = elementOf(letters[4]);
    for (var j = 0; j < 8; j++) {
      var c = letters[j], rootp = (j % 2 === 0 ? "stem/" : "branch/") + Math.floor(j / 2);
      var chars = STEMS.indexOf(c) >= 0 ? c : HIDDEN[bi(c)], row = [];
      for (var k = 0; k < chars.length; k++) {
        var s = chars[k], share = RATIOS[chars.length][k], e = elementOf(s), freq = FREQ[e];
        var js = []; for (var hh = j % 2; hh < 8; hh += 2) if (hh !== j) js.push(pair(c, letters[hh])[0]);
        var J = dsum(js) / 3;
        var phase = TAU * (j / 8 + (month - 2) / 12 + imod(e - dm, 5) / 5) + PI * (si(s) % 2) + PI * ys[e] / 2 + J;
        if (j % 2) phase += TAU * k / chars.length + bi(c) * PI / 12;
        var leaf = { path: j % 2 === 0 ? rootp : rootp + "/hidden/" + k, position: j, stem: s, element: e, mass: share * season[e], frequency: freq, phase: phase };
        leaves.push(leaf); row.push(leaf);
      }
      groups[rootp] = row; groupOrder.push(rootp);
    }
    var total = dsum(leaves.map(function (a) { return a.mass; })), self = this;
    this.nodes = {}; this.order = []; this.profile = profile; this.ymap = ys;
    function node(path, parent, role, atoms, idx, sign, alias) {
      var mass = dsum(atoms.map(function (a) { return a.mass; })), ww = atoms.map(function (a) { return a.mass / mass; });
      var w = dsum(atoms.map(function (a, i) { return a.frequency * ww[i]; }));
      var ss = dsum(atoms.map(function (a, i) { return ww[i] * sin(a.phase); })), cc = dsum(atoms.map(function (a, i) { return ww[i] * cos(a.phase); }));
      var phi = atoms.length === 1 ? atoms[0].phase : (sqrt(ss * ss + cc * cc) > 1e-12 ? atan2(ss, cc) : atoms[0].phase);
      var mix = [0, 1, 2, 3, 4].map(function (e) { return dsum(atoms.map(function (a, i) { return a.element === e ? ww[i] : null; }).filter(function (v) { return v !== null; })); });
      var rot = rotationFor(atoms, ww, w, phi, idx, sign);
      if (!(path in self.nodes)) self.order.push(path);
      self.nodes[path] = new Node({ path: path, parent: parent, role: role, atoms: atoms, mass: mass, weights: ww, omega: w, phi: phi, mix: mix, rotation: rot, gain: mass / total, alias: alias || "" });
    }
    node("total", "", "total", leaves, 0, 1 - 2 * (si(letters[4]) % 2));
    groupOrder.forEach(function (key, jj) {
      var sign = 1 - 2 * ((jj % 2 === 0 ? si(letters[jj]) : bi(letters[jj])) % 2);
      node(key, "total", jj % 2 === 0 ? "stem" : "branch", groups[key], jj, sign);
      if (jj % 2) groups[key].forEach(function (a, k) { node(a.path, key, "hidden", [a], jj + k + 1, 1 - 2 * (si(a.stem) % 2)); });
    });
    for (var e2 = 0; e2 < 5; e2++) {
      var group = leaves.filter(function (a) { return a.element === e2; });
      if (group.length) node("element/" + e2, "total", "element", group, e2, 1, group.length === 1 && (group[0].path in self.nodes) ? group[0].path : "");
    }
    this.children = {};
    this.order.forEach(function (path) {
      var n = self.nodes[path], ch = [];
      if (path === "total") ch = self.order.filter(function (k) { var r = self.nodes[k].role; return r === "stem" || r === "branch"; });
      else if (n.role === "branch") ch = self.order.filter(function (k) { return self.nodes[k].parent === path; });
      else if (n.role === "element" && !n.alias) {
        n.atoms.forEach(function (a) { var p = (a.path in self.nodes) ? a.path : a.path.split("/hidden/")[0]; if (ch.indexOf(p) < 0) ch.push(p); });
      }
      self.children[path] = ch;
    });
    this.key = digest(["genesis-tree/2", profile.key, true, true, [0, 1, 2, 3, 4], null]);
  }
  Hierarchy.prototype.physical = function (path) { var n = this.nodes[path]; return this.nodes[n.alias || path]; };
  function rotate(desc, y, qs, v) {
    var a = desc[0][0], b = desc[0][1], e = desc[0][2], an = angles(desc, y, qs);
    var x = dot(v, a), z0 = dot(v, e), b0 = dot(v, b);
    var sp = sincos(an[1]), sf = sincos(an[0]), s = sf[0], c = sf[1];
    var x1 = x * sp[1] + z0 * sp[0], z1 = -x * sp[0] + z0 * sp[1];
    return [0, 1, 2].map(function (i) { return a[i] * x1 + b[i] * (b0 * c - z1 * s) + e[i] * (b0 * s + z1 * c); });
  }
  function intrinsicDirection(tree, node, y, qs) {
    var base = direction(node.rotation, y, qs), children = tree.children[node.path];
    if (!children.length) return base;
    var moment = [0, 0, 0];
    for (var i = 0; i < children.length; i++) {
      var ch = tree.nodes[children[i]], v = intrinsicDirection(tree, ch, y, qs);
      var phase = ch.phaseValue(y)[0], w = (ch.mass / node.mass) * sin(phase);
      for (var j = 0; j < 3; j++) moment[j] += w * v[j];
    }
    var tangent = sub(moment, scale(dot(moment, base), base));
    return unit(add(base, tangent));
  }
  function geometryAt(tree, path, y, qs) {
    var node = tree.physical(path), rootN = tree.nodes.total;
    if (node.role === "total") return [[0, 0, 0], intrinsicDirection(tree, rootN, y, qs)];
    var parent = tree.nodes[node.parent], n = intrinsicDirection(tree, node, y, qs);
    if (node.role === "hidden") {
      var center = rotate(rootN.rotation, y, qs, intrinsicDirection(tree, parent, y, qs));
      n = rotate(rootN.rotation, y, qs, rotate(parent.rotation, y, qs, n));
      return [add(center, scale(node.mass / parent.mass, n)), n];
    }
    n = rotate(rootN.rotation, y, qs, n);
    return [n, n];
  }
  function localRead(tree, path, y, qs) {
    var node = tree.physical(path), g = geometryAt(tree, path, y, qs);
    return [g[0], scale(node.carrier(y), g[1])];
  }

  // ================================================================ world zeros (genesis_runtime/roots.py, world_tables.py)
  var BLOCK = 32, WORLD = null;
  function readGFZ(raw) {
    var dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    if (String.fromCharCode(raw[0], raw[1], raw[2], raw[3]) !== "GFZ1") fail("PACK_FORMAT");
    var block = dv.getUint16(4, true), start = dv.getUint16(6, true), stop = dv.getUint16(8, true);
    if (block !== BLOCK) fail("PACK_GEOMETRY");
    var data = {}, at = 10;
    for (var k = start; k < stop; k++) {
      var first = dv.getUint32(at, true), n = dv.getUint16(at + 4, true); at += 6;
      var rows = [];
      for (var i = 0; i < n; i++) rows.push([first + i, dv.getFloat64(at + 16 * i, true), dv.getFloat64(at + 16 * i + 8, true)]);
      data[k] = rows; at += 16 * n;
    }
    if (at !== raw.length) fail("PACK_LENGTH");
    return { data: data, start: start, stop: stop };
  }
  function worldTables() {
    if (WORLD) return WORLD;
    var blocks = {}, seed = JSON.parse(textOf("world_seed.json"));
    Object.keys(seed).forEach(function (k) { blocks[+k] = seed[k]; });
    var pack = bytesOf("world_prefix.bin");
    if (X.sha256(pack) !== textOf("world_prefix.sha256").trim()) fail("PACK_CHECKSUM");
    var pk = readGFZ(pack);
    for (var k = pk.start; k < pk.stop; k++) if (!(k in blocks)) blocks[k] = pk.data[k];
    var m = JSON.parse(textOf("world_tables/MANIFEST.json"));
    if (X.sha256(pack) !== m.base.sha256) fail("WORLD_TABLE_BASE_CHANGED");
    var nextBlock = m.base.last_block + 1, nextIndex = m.base.last_index + 1;
    m.segments.forEach(function (s) {
      var raw = bytesOf("world_tables/" + s.file);
      if (X.sha256(raw) !== s.sha256) fail("WORLD_TABLE_CHECKSUM");
      var seg = readGFZ(raw);
      if (seg.start !== nextBlock || seg.start !== s.first_block || seg.stop - 1 !== s.last_block || s.first_index !== nextIndex) fail("WORLD_TABLE_CHAIN");
      for (var kk = seg.start; kk < seg.stop; kk++) {
        var rows = seg.data[kk];
        if (rows.length) {
          if (rows[0][0] !== nextIndex || !rows.every(function (r) { return kk * BLOCK <= r[1] && r[1] < (kk + 1) * BLOCK; })) fail("WORLD_TABLE_ORDER");
          nextIndex = rows[rows.length - 1][0] + 1;
        }
        blocks[kk] = rows;
      }
      if (nextIndex - 1 !== s.last_index) fail("WORLD_TABLE_CHAIN");
      nextBlock = seg.stop;
    });
    WORLD = { blocks: blocks, lastBlock: nextBlock - 1, manifest: m };
    return WORLD;
  }
  function worldBlock(k) {
    if (k < 0) return [];
    var t = worldTables();
    if (!(k in t.blocks)) fail("WORLD_ZEROS_BEYOND_TABLE");
    return t.blocks[k];
  }
  function wNear(lo, hi) {
    var start = Math.max(0, Math.floor(lo / BLOCK) - 1), end = Math.max(start, Math.floor(hi / BLOCK) + 1), out = [];
    for (var k = start; k <= end; k++) out = out.concat(worldBlock(k));
    return out;
  }
  function tick(u) {
    var us = DAY * RUNTIME.game_days_per_u, quantum = RUNTIME.event_quantum_us;
    return pyround(u * us / quantum) * quantum;
  }

  // ================================================================ rate ledger (genesis_runtime/clock.py)
  function RateLedger(birthUs, n, d) {
    this.birth_us = birthUs;
    this.segments = [{ real: birthUs, game: Frac(0), slope: rate(n === undefined ? 1 : n, d === undefined ? 1 : d) }];
  }
  function rate(n, d) {
    if (typeof n !== "number" && typeof n !== "bigint") fail("USE_RATIONAL_RATE");
    if (typeof n === "number" && !Number.isInteger(n)) fail("USE_RATIONAL_RATE");
    if (typeof d === "number" && !Number.isInteger(d)) fail("USE_RATIONAL_RATE");
    var v = Frac(n).div(Frac(d)); if (v.n <= 0n) fail("POSITIVE_RATE_REQUIRED");
    return v;
  }
  RateLedger.prototype.realIndex = function (t) {
    if (t < this.birth_us) fail("BEFORE_WORLD_BIRTH");
    return bisectRight(this.segments, t, function (s) { return s.real; }) - 1;
  };
  RateLedger.prototype.ideal = function (t) { var s = this.segments[this.realIndex(t)]; return s.game.add(Frac(BigInt(t) - BigInt(s.real)).mul(s.slope)); };
  RateLedger.prototype.gameAt = function (realUs) { return Number(this.ideal(realUs).trunc()); };
  RateLedger.prototype.realAtUs = function (game) {
    if (game < 0) fail("BEFORE_WORLD_BIRTH");
    var i = -1; for (var k = 0; k < this.segments.length; k++) if (this.segments[k].game.cmp(game) <= 0) i = k;
    var s = this.segments[i], delta = Frac(game).sub(s.game).div(s.slope);
    var negFloor = (-delta.n) / delta.d; if ((-delta.n) % delta.d !== 0n && -delta.n < 0n) negFloor -= 1n;   // Python (-n)//d
    return Number(BigInt(s.real) - negFloor);
  };

  // ================================================================ the self's own energy (genesis_runtime/selfgrowth.py)
  var STATS = 8, DELAY_US = 7 * DAY, GROWTH_VERSION = "F-own/amplitude/1";
  function Growth(first, points) {
    this._t = [0]; this._s = [Growth.row(first, true)];
    var self = this; (points || []).forEach(function (p) { self.append(p[0], p[1]); });
  }
  Growth.row = function (stats, first) {
    var row = stats.map(Number);
    if (row.length !== STATS || !row.every(isFinite)) fail("GROWTH_NEEDS_EIGHT_STATS");
    if (row.some(function (v) { return v < 0; }) || (first && row.some(function (v) { return v <= 0; }))) fail("GROWTH_STAT_NOT_POSITIVE");
    return row;
  };
  Growth.prototype.append = function (gameUs, stats) {
    if (!Number.isSafeInteger(gameUs) || gameUs < 0) fail("GROWTH_BAD_TIME");
    var row = Growth.row(stats), last = this._t.length - 1;
    if (gameUs === this._t[last]) {
      if (row.some(function (v, i) { return v !== this._s[last][i]; }, this)) fail("GROWTH_RECORD_CONFLICT");
      return this;
    }
    if (gameUs < this._t[last]) fail("GROWTH_RECORD_OUT_OF_ORDER");
    this._t.push(gameUs); this._s.push(row);
    return this;
  };
  Object.defineProperty(Growth.prototype, "settled_us", { get: function () { return this._t[this._t.length - 1] + DELAY_US; } });
  Growth.prototype.stats = function (y) {
    var at = y * SCALE - DELAY_US, t = this._t, s = this._s;
    if (at <= 0) return s[0];
    if (at > t[t.length - 1]) fail("GROWTH_NOT_RECORDED_YET");
    var i = bisectRight(t, at);
    if (i === t.length) return s[s.length - 1];
    var before = s[i - 1], after = s[i], start = Math.max(t[i - 1], t[i] - DELAY_US);
    if (at <= start) return before;
    var f = (at - start) / (t[i] - start);
    return before.map(function (a, k) { return a + f * (after[k] - a); });
  };
  Growth.prototype.g = function (y) {
    var row = this.stats(y);
    if (row === this._s[0]) return 0;
    if (row.some(function (v) { return v === 0; })) return 0;
    var s0 = this._s[0];
    var value = dsum(row.map(function (v, i) { return ln(v / s0[i]); })) / STATS;
    return value > 0 ? value : 0;
  };
  Growth.prototype.k = function (y) { return 1 + this.g(y); };
  Growth.prototype.kIfSettled = function (y) { if (y * SCALE - DELAY_US > this._t[this._t.length - 1]) return NaN; return this.k(y); };
  Growth.prototype.wSelf = function (y) { var g = this.g(y); return g / (1 + g); };
  Growth.prototype.state = function () {
    var self = this;
    return { version: GROWTH_VERSION, first: this._s[0].slice(), points: this._t.slice(1).map(function (t, i) { return [t, self._s[i + 1].slice()]; }) };
  };
  Growth.restore = function (state) {
    if (state.version !== GROWTH_VERSION) fail("GROWTH_RECORD_FROM_ANOTHER_LAW");
    return new Growth(state.first, state.points.map(function (p) { return [Math.trunc(p[0]), p[1]]; }));
  };
  Object.defineProperty(Growth.prototype, "key", { get: function () { return digest(this.state()); } });
  function grown(node, growth) {
    var sn = new Node(node); sn.growth = growth; sn.innate = node;
    sn.carrier = function (y) { return growth.k(y) * node.carrier(y); };
    sn.evaluate = function (y) { return sn.carrier(y); };
    sn.root = function (m) { return node.root(m); };
    return sn;
  }

  // ================================================================ the engines (timefield.py, hierarchical.py, game_core.py)
  function elementMix(pillar) {
    if (pillar === null || pillar === undefined) return [0, 0, 0, 0, 0];
    var a = distribution(pillar[0]), b = distribution(pillar[1]);
    return a.map(function (x, i) { return (x + b[i]) / 2; });
  }
  function layerDrive(tc, node, ys, channel) {
    var env = [0, 1, 2, 3, 4].map(function (i) { return dsum(CFG.weights.map(function (w, k) { return w * elementMix(tc.pillars[k])[i]; })); });
    var sign = channel === "plus" ? 1 : -1;
    var local = dsum(node.mix.map(function (m, i) { return m * env[i] * (1 + sign * ys[i]) / 2; }));
    var T = tc["T_" + channel];
    return T + (1 - T) * local;
  }
  function GameCore(chart, profile, birthUs, mode, clock, options) {
    options = options || {};
    this.chart = chart; this.p = profile; this.birth_us = birthUs; this.geometry_mode = "vector";
    this.clock = clock || new RateLedger(birthUs, 1);
    if (this.clock.birth_us !== birthUs) fail("CLOCK_WORLD_MISMATCH");
    this.epoch = luckEpoch(chart, birthUs, mode || RUNTIME.luck_anchor);
    var key = digest([LAW_ID, profile.key, birthUs, this.epoch, this.geometry_mode, RUNTIME, chart.location, chart.rules,
                      chart.direction, chart.first_luck_us, chart.birth_us]);
    this._scores = {};
    this.tree = new Hierarchy(profile);
    this.entropy_profile = this.tree.nodes.total;
    key = digest([key, this.tree.key, "hierarchical-half-power/1"]);
    var self = this, roots = {};
    this._innateRoot = function (path, m) { var k = path + "#" + m; if (!(k in roots)) roots[k] = self.tree.nodes[path].root(m); return roots[k]; };
    this._root = this._innateRoot;
    this._trans = {};
    this.growth = options.growth || null;
    if (this.growth) {
      var innate = this.tree.nodes.total, tree = Object.create(this.tree);
      tree.nodes = Object.assign({}, this.tree.nodes); tree.nodes.total = grown(innate, this.growth);
      this.tree = tree; this.entropy_profile = innate;
      var g = this.growth;
      this._root = function (path, m) { var r = self._innateRoot(path, m); return path === "total" ? [r[0], r[1] * g.kIfSettled(r[0])] : r; };
    }
    this.key = digest([key, "game-core/1", "counting/1", GROWTH_VERSION]);
  }
  GameCore.AHEAD_US = 5 * DAY;
  GameCore.prototype.score = function (pillar) { var k = pillar === null ? "-" : pillar; if (!(k in this._scores)) this._scores[k] = condition(this.p, pillar); return this._scores[k]; };
  GameCore.prototype.conditions = function (gameUs) {
    if (gameUs < 0) fail("BEFORE_WORLD_BIRTH");
    var lp = luckPillars(this.chart, this.epoch + gameUs), self = this;
    var c = lp[0].map(function (k) { return self.score(k); }), pn = split(c);
    return { pillars: lp[0], C: c, T_plus: pn[0], T_minus: pn[1], near_solar_boundary: lp[1] };
  };
  GameCore.prototype.entropy = function (gameUs) {
    var now = this.epoch + gameUs, ch = this.chart, n = floorDiv(now - ch.first_luck_us, 10 * YEAR), parts_ = [];
    for (var i = n; i <= n + 1; i++) {
      if (i < 0) continue;
      var boundary = ch.first_luck_us + i * 10 * YEAR;
      if (Math.abs(now - boundary) > CFG.window_days[1] * DAY) continue;
      var old = this.score(decade(ch, i - 1)), nw = this.score(decade(ch, i)), diff = Math.max(0, nw - old);
      if (nw <= CFG.transition_new_min || diff <= CFG.transition_min) continue;
      var w = windowOf(this.entropy_profile, i, (boundary - ch.birth_us) / YEAR);
      var h = pulse(now - boundary, w[0], w[1], w[2]);
      if (h) parts_.push([i, diff, h, w[0] / DAY, w[1] / DAY, w[2]]);
    }
    var excess = CFG.entropy_k * dsum(parts_.map(function (p) { return p[1] * p[2]; })), raw = CFG.entropy_base + excess;
    return { S: Math.min(raw, CFG.entropy_max), excess: excess, clipped: raw > CFG.entropy_max, parts: parts_ };
  };
  GameCore.prototype.translation = function (path, u) {
    var k = path + "#" + u; if (k in this._trans) return this._trans[k];
    var orbit = path === "world" ? direction(worldRotation(), u, [0, 0, 0]) : geometryAt(this.tree, path, u, [0, 0, 0])[0];
    return (this._trans[k] = scale(METRES, orbit));
  };
  GameCore.prototype.pointAt = function (path, u, label) {
    var physical = path === "world" ? "world" : this.tree.physical(path).path;
    return add(position(label), this.translation(physical, u));
  };
  GameCore.prototype._settled = function (end) {
    if (this.growth && this.growth.settled_us < end + GameCore.AHEAD_US) fail("GROWTH_NOT_RECORDED_YET");
  };
  GameCore.prototype.events = function (begin, end, q) {
    q = q || [0, 0, 0];
    this.conditions(begin); this.conditions(end); this._settled(end);
    return confirmed(this, begin, end, q);
  };
  // the instant reading at game time game_us (hierarchical.GenesisEngine.sample); W is the law's correctly rounded value
  GameCore.prototype.sample = function (gameUs, q, path) {
    q = q || [0, 0, 0]; path = path || "total";
    var tc = this.conditions(gameUs), ent = this.entropy(gameUs), tree = this.tree, self = this;
    var u = gameUs / SCALE, sh = shifts(this.p, q), fw = sh[0], fp = sh[1], pos = position(q), qs = pos.map(function (v) { return v / METRES; });
    var x = u + fw, y = u + fp, node = tree.physical(path), lr = localRead(tree, node.path, y, qs), pv = lr[1];
    var nw = direction(worldRotation(), x, qs), W = ZETA.world(x), wv = scale(W, nw);
    var phase = node.phaseValue(y)[0] / PI, m0 = Math.floor(phase);
    var dp = Math.min(Math.abs(y - this._root(node.path, m0)[0]), Math.abs(y - this._root(node.path, m0 + 1)[0]));
    var dw = Infinity; wNear(x, x).forEach(function (r) { dw = Math.min(dw, Math.abs(x - r[1])); });
    var worldXyz = this.pointAt("world", u, q), personalXyz = this.pointAt(node.path, u, q);
    var spatial = norm(sub(worldXyz, personalXyz)) / METRES, separation = norm(sub(wv, pv)), sigma = CFG.instant_sigma_u;
    var ap = dp / sigma, aw = dw / sigma;
    var R = exp(-.5 * (ap * ap + aw * aw + spatial * spatial + separation * separation));
    var tp = layerDrive(tc, node, tree.ymap, "plus"), tm = layerDrive(tc, node, tree.ymap, "minus"), macro = ZETA.world(u);
    var out = { game_us: gameUs, u: u, x: x, y: y, W: W, P: node.carrier(y), world_vector: wv, personal_vector: pv,
                world_center_m: worldXyz, personal_center_m: personalXyz, material_label_m: pos, state_distance: separation,
                orbital_distance_m: METRES * spatial, R: R, dW: dw, dP: dp, Q_plus: R * (.25 + .75 * tp), Q_minus: R * (.25 + .75 * tm),
                entropy: ent, macro: macro, micro: W - macro, path: path };
    Object.keys(tc).forEach(function (k) { out[k] = tc[k]; });
    return out;
  };
  // the record of one action (game_layer/dream_tree.Journal.action without the storage): an existing record with the
  // same id must be passed back by the caller and is checked, not recomputed
  function actionRecord(engine, actionId, gameUs, q, status, stat, previous) {
    stat = stat || "practice";
    if (!actionId || ["complete", "attempt", "rest", "inactive"].indexOf(status) < 0) fail("BAD_ACTION");
    var key = digest([engine.key, "action", String(actionId)]), payload = [gameUs, position(q || [0, 0, 0]), status, stat];
    if (previous) { if (previous.input_hash !== digest(payload)) fail("ACTION_ID_CONFLICT"); return previous; }
    var s = engine.sample(gameUs, q || [0, 0, 0]), base = status === "complete" ? SETTINGS.base_growth : 0;
    return { id: key, kind: "action", at_us: gameUs, status: status, stat: stat, input_hash: digest(payload),
             fruit_delta: status === "complete" ? 1 : 0, base: base, growth: base * (1 + SETTINGS.bonus * s.Q_plus), Q_plus: s.Q_plus, Q_minus: s.Q_minus,
             vitality_step: { complete: 1, attempt: 0, rest: 1, inactive: -1 }[status] };
  }

  // the pair law: open ports in (begin, end] with the fields the counting rule reads
  function scan(e, begin, end, q) {
    if (end < begin || begin < 0) fail("BAD_REPLAY_INTERVAL");
    e.conditions(begin); e.conditions(end);
    var pos = position(q), qs = pos.map(function (v) { return v / METRES; }), sh = shifts(e.p, q), fw = sh[0], fp = sh[1];
    var a = begin / SCALE, b = end / SCALE, paths = [], tree = e.tree;
    tree.order.forEach(function (k) { var p = tree.physical(k).path; if (paths.indexOf(p) < 0) paths.push(p); });
    var ww = wNear(a + fw, b + fw), rows = [], events = [];
    paths.forEach(function (path) {
      var n = tree.nodes[path];
      for (var wi = 0; wi < ww.length - 1; wi++) {
        var idx = ww[wi][0], z = ww[wi][1], sw = ww[wi][2];
        var g = z - fw, right = ww[wi + 1][1] - z, left = wi ? z - ww[wi - 1][1] : right, L = (left + right) / 2;
        if (g + right / 2 < a - 2 || g - left / 2 > b + 2) continue;
        var modes = n.indices(g + fp - L, g + fp + L);
        for (var mi = 0; mi < modes.length; mi++) {
          var m = modes[mi], r = e._root(path, m), y0 = r[0], sp = r[1], h = y0 - fp, s = Math.abs(g - h) / L;
          if (s > CFG.s_cut) continue;
          var uc = localCrossing(g, h, sw, sp);
          var ok = (uc !== null && g - left / 2 <= uc && uc < g + right / 2 && Math.max(Math.abs(uc - g), Math.abs(uc - h)) <= CFG.local_radius * L);
          if (ok) { var hp = e._root(path, m - 1)[0] - fp, hn = e._root(path, m + 1)[0] - fp; ok = (hp + h) / 2 <= uc && uc < (hn + h) / 2; }
          if (!ok) continue;
          var t = tick(uc);
          if (!(begin < t && t <= end)) continue;
          var tc = e.conditions(t), ent = e.entropy(t);
          var nw = direction(worldRotation(), uc + fw, qs), nn = geometryAt(tree, path, uc + fp, qs)[1];
          var zeroM = norm(sub(e.pointAt("world", g, q), e.pointAt(path, h, q)));
          var dvec = passageDistance(sw * (uc - g), nw, nn);
          var threshold = sqrt(2) * CFG.V0 / (1 + ent.excess / CFG.entropy_max);
          var row = { path: path, world_n: idx, m: m, at_us: t, u: uc, world_zero_u: g, personal_zero_u: h, v: Math.abs(sw - sp) };
          ["plus", "minus"].forEach(function (label) {
            var T = layerDrive(tc, n, tree.ymap, label), cp = coupling(s, T), width = cp[0], peak = cp[1];
            var rs = s / width, rx = zeroM / (METRES * (1 + T)), D2 = rs * rs + rx * rx + dvec * dvec;
            var V = peak * exp(-.5 * D2), region = D2 <= 1, gap = 2 * V, emit = region && gap >= threshold + CFG.threshold_guard;
            row[label + "_V"] = V; row[label + "_emit"] = emit;
            if (emit) events.push({ kind: "natural", id: digest([e.key, pos, path, idx, m, label]), channel: label, path: path, role: n.role,
                                    world_n: idx, m: m, at_us: t, occurred_utc_us: e.clock.realAtUs(t), q: pos, score: gap, element_mix: n.mix });
          });
          rows.push(row);
        }
      }
    });
    rows.sort(function (x, y) { return x.at_us - y.at_us || (x.path < y.path ? -1 : x.path > y.path ? 1 : 0) || x.world_n - y.world_n || x.m - y.m; });
    events.sort(function (x, y) { return x.at_us - y.at_us || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0); });
    return [rows, events];
  }

  // ================================================================ the counting rule (genesis_runtime/counting.py)
  var CHUNK_US = 32 * DAY, SPAN_U = 64.0, QUANTUM = RUNTIME.event_quantum_us, CHANNELS = ["plus", "minus"];
  function leafSets(tree) {
    var order = {}; tree.nodes.total.atoms.forEach(function (a, i) { order[a.path] = i; });
    var out = {}; tree.order.forEach(function (p) { out[p] = tree.nodes[p].atoms.map(function (a) { return order[a.path]; }).sort(function (x, y) { return x - y; }); });
    return out;
  }
  function cmpKey(a, b) {                                      // (path, world_n, m, channel)
    if (a[0] !== b[0]) return a[0] < b[0] ? -1 : 1;
    if (a[1] !== b[1]) return a[1] - b[1];
    if (a[2] !== b[2]) return a[2] - b[2];
    return a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : 0;
  }
  function ports(engine, lo, hi, q) {
    q = position(q); var sh = shifts(engine.p, q), fw = sh[0], fp = sh[1], leaves = leafSets(engine.tree), out = [], begin = lo;
    while (begin < hi) {
      var cut = Math.min(hi, (floorDiv(begin, CHUNK_US) + 1) * CHUNK_US), sr = scan(engine, begin, cut, q), by = {};
      sr[1].forEach(function (ev) { by[ev.path + "|" + ev.world_n + "|" + ev.m + "|" + ev.channel] = ev; });
      sr[0].forEach(function (r) {
        if (!(r.plus_emit || r.minus_emit)) return;
        var g = r.world_zero_u, near = wNear(g + fw, g + fw), k = r.world_n - near[0][0];
        if (near[k][0] !== r.world_n) fail("COUNTING_WORLD_INDEX");
        var gNext = near[k + 1][1] - fw, h = r.personal_zero_u, hNext = engine._root(r.path, r.m + 1)[0] - fp;
        var cellEnd = Math.min((gNext + g) / 2, (hNext + h) / 2);
        CHANNELS.forEach(function (ch) {
          if (!r[ch + "_emit"]) return;
          var V = r[ch + "_V"], endU = Math.min(r.u + V / r.v, cellEnd);
          var ev = Object.assign({}, by[r.path + "|" + r.world_n + "|" + r.m + "|" + ch]);
          ev.port = { u: r.u, V: V, v: r.v, bond_end_u: endU };
          out.push([r.u, [r.path, r.world_n, r.m, ch], endU, [-r.world_n - 1].concat(leaves[r.path]), r.world_n + "|" + r.path, ev]);
        });
      });
      begin = cut;
    }
    out.sort(function (x, y) { return x[0] - y[0] || cmpKey(x[1], y[1]); });
    return out;
  }
  function Heap() { this.a = []; }
  function heapLess(x, y) { return x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]); }
  Heap.prototype.push = function (v) { var a = this.a; a.push(v); var i = a.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (!heapLess(a[i], a[p])) break; var t = a[i]; a[i] = a[p]; a[p] = t; i = p; } };
  Heap.prototype.pop = function () {
    var a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && heapLess(a[l], a[m])) m = l; if (r < a.length && heapLess(a[r], a[m])) m = r; if (m === i) break; var t = a[i]; a[i] = a[m]; a[m] = t; i = m; } }
    return top;
  };
  function Structures() { this.v2c = new Map(); this.comps = new Map(); this.edges = new Map(); this.heap = new Heap(); this.n = 0; }
  Structures.prototype.pieces = function (edgeIds) {
    var parent = new Map(), self = this;
    function find(x) { if (!parent.has(x)) parent.set(x, x); while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; }
    edgeIds.forEach(function (k) { var vs = self.edges.get(k)[1], r = find(vs[0]); for (var i = 1; i < vs.length; i++) parent.set(find(vs[i]), r); });
    var groups = new Map();
    Array.from(parent.keys()).forEach(function (v) { var r = find(v); if (!groups.has(r)) groups.set(r, new Set()); groups.get(r).add(v); });
    return Array.from(groups.values());
  };
  Structures.prototype.expire = function (before) {
    while (this.heap.a.length && this.heap.a[0][0] < before) {
      var k = this.heap.pop()[1], cid = this.edges.get(k)[2]; this.edges.delete(k);
      var c = this.comps.get(cid); this.comps.delete(cid);
      var self = this; c.verts.forEach(function (v) { self.v2c.delete(v); });
      var rest = new Set(c.edges); rest.delete(k);
      this.pieces(rest).forEach(function (piece) {
        self.n += 1; var es = new Set();
        rest.forEach(function (j) { if (piece.has(self.edges.get(j)[1][0])) es.add(j); });
        self.comps.set(self.n, { verts: piece, edges: es, depth: c.depth });
        piece.forEach(function (v) { self.v2c.set(v, self.n); });
        es.forEach(function (j) { var e = self.edges.get(j); self.edges.set(j, [e[0], e[1], self.n, e[3]]); });
      });
    }
  };
  Structures.prototype.port = function (u, end, verts, pairKey) {
    this.expire(u);
    var self = this, cids = new Set(), fresh = false;
    verts.forEach(function (v) { if (self.v2c.has(v)) cids.add(self.v2c.get(v)); else fresh = true; });
    this.n += 1; var k = this.n;
    this.heap.push([end, k]);
    if (cids.size === 1 && !fresh) {
      var cid = cids.values().next().value, c = this.comps.get(cid), again = false;
      c.edges.forEach(function (j) { if (self.edges.get(j)[3] === pairKey) again = true; });
      this.edges.set(k, [end, verts, cid, pairKey]); c.edges.add(k);
      return [null, again ? "repeat" : "inside"];
    }
    var newv = new Set(verts), newe = new Set([k]), depth = 1;
    cids.forEach(function (id) { var c2 = self.comps.get(id); self.comps.delete(id); c2.verts.forEach(function (v) { newv.add(v); }); c2.edges.forEach(function (j) { newe.add(j); }); depth = Math.max(depth, c2.depth + 1); });
    this.n += 1; var cid2 = this.n;
    this.edges.set(k, [end, verts, cid2, pairKey]);
    this.comps.set(cid2, { verts: newv, edges: newe, depth: depth });
    newv.forEach(function (v) { self.v2c.set(v, cid2); });
    newe.forEach(function (j) { var e = self.edges.get(j); self.edges.set(j, [e[0], e[1], cid2, e[3]]); });
    var leavesN = 0; newv.forEach(function (v) { if (v >= 0) leavesN++; });
    return [[cids.size ? "joined" : "single", leavesN, depth], null];
  };
  function quietStart(engine, begin, q) {
    if (begin === 0) return [0, []];
    var fw = shifts(engine.p, q)[0], b = begin / SCALE;
    var zs = wNear(Math.max(0, b + fw - SPAN_U), b + fw).map(function (r) { return r[1] - fw; });
    var edges = []; for (var i = 0; i + 1 < zs.length; i++) edges.push((zs[i] + zs[i + 1]) / 2);
    var j = bisectRight(edges, b) - 1, lead = [], lo = begin;
    for (;;) {
      var known, newLo;
      if (j < 1) { known = 0; newLo = 0; } else { known = edges[j]; newLo = Math.max(0, Math.floor(edges[j - 1] * SCALE) - QUANTUM); }
      if (newLo < lo) { lead = ports(engine, newLo, lo, q).concat(lead); lo = newLo; }
      var best = null, reach = -Infinity, list = lead.concat([[b, null, null, null, null, null]]);
      for (var k = 0; k < list.length; k++) {
        var u = list[k][0], endv = list[k][2];
        if (u >= known && reach < u) best = u;
        if (endv !== null && endv > reach) reach = endv;
      }
      if (best !== null) return [best, lead.filter(function (p) { return p[0] >= best; })];
      if (lo === 0) return [0, lead];
      j -= 1;
    }
  }
  function confirmed(engine, begin, end, q) {
    if (end < begin || begin < 0) fail("BAD_REPLAY_INTERVAL");
    q = position(q);
    var lead = quietStart(engine, begin, q)[1], state = { plus: new Structures(), minus: new Structures() };
    lead.forEach(function (p) { state[p[1][3]].port(p[0], p[2], p[3], p[4]); });
    var events = [], composition = [];
    ports(engine, begin, end, q).forEach(function (p) {
      var res = state[p[1][3]].port(p[0], p[2], p[3], p[4]), ev = p[5];
      if (res[0] === null) { ev.kind = "composition"; ev.inside = res[1]; composition.push(ev); }
      else { ev.manifest = { as: res[0][0], leaves: res[0][1], depth: res[0][2] }; events.push(ev); }
    });
    var order = function (x, y) { return x.at_us - y.at_us || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0); };
    return [composition.sort(order), events.sort(order)];
  }

  var CORE = {
    VERSION: "0.7.0", LAW_ID: LAW_ID, BUILD_ID: BUILD_ID, CFG: CFG, RUNTIME: RUNTIME, SETTINGS: SETTINGS, DAY: DAY, YEAR: YEAR,
    natal: natal, luckPillars: luckPillars, decade: decade, terms: terms, solarLongitude: solarLongitude, equationMinutes: equationMinutes,
    fromLunar: fromLunar, toLunar: toLunar, zone: zone, resolveWall: resolveWall, daysFromCivil: daysFromCivil,
    makeProfile: makeProfile, condition: condition, interpret: interpret, distribution: distribution, pair: pair,
    Hierarchy: Hierarchy, geometryAt: geometryAt, localRead: localRead, personalRotation: personalRotation, worldRotation: worldRotation,
    worldBlock: worldBlock, wNear: wNear, worldTables: worldTables, tick: tick,
    RateLedger: RateLedger, Growth: Growth, GameCore: GameCore, scan: scan, ports: ports, confirmed: confirmed,
    actionRecord: actionRecord, world: ZETA.world, hardy: ZETA.hardy,
    exact: X, gsm2: G
  };
  if (NODE) module.exports = CORE; else root.GenesisCore070 = CORE;
})(this);
