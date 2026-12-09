// The dot sky, driven by the system of the real sky (user, 2026-12-04: "현실의 하늘을 보여주는 게 아님. 현실의 하늘의 시스템을
// 구현하는 거지", "하늘이 잘 안 붙으면 다시 도트 하늘로 가고 수식만 반영"). The scene's own block sky is kept - colour bands,
// a square sun and moon, clouds above and a cloud sea below, block stars - so the sky and the island are one material.
// What comes from the formula: the sun's real position (date, time, place: sunPosition), so sunrise, noon height, sunset
// and the length of the day follow the season; the light's direction; and WHICH colours show, chosen by the sun's
// height, continuously (no four fixed clock hours). The colours themselves are a fantasy palette (표현 규칙, 메인 결정):
// they are meant to be beautiful, not photographic.
(function () {
  "use strict";
  var RAD = Math.PI / 180, SEOUL = { lat: 37.5665, lon: 126.9780 };
  // palette by the sun's height in degrees. am = the sun is rising, pm = setting. base: which of the scene's time sets
  // gives the other values (light strength, bloom, fireflies...), mixed by weight.
  var KEYS = [
    { e: -16, base: { night: 1 },             am: [0x03041a, 0x0e1238, 0x060820], pm: [0x03041a, 0x0e1238, 0x060820] },   // darker night so the stars stand out (user 2026-12-09)
    { e: -9,  base: { night: 0.75, twi: 0.25 }, am: [0x0c0e44, 0x5a3e9a, 0x1a1650], pm: [0x0f0d3e, 0x74347a, 0x1e1448] },
    { e: -4,  base: { night: 0.35, twi: 0.65 }, am: [0x2c3a9a, 0xe08ac8, 0x4a3f96], pm: [0x2a2a86, 0xe8607a, 0x4a2f7a] },
    { e: 0,   base: { twi: 1 },               am: [0x5a78dc, 0xffb9a6, 0x9a90d6], pm: [0x3f3fa4, 0xff8f5e, 0x7c4f9c] },
    { e: 6,   base: { twi: 0.6, day: 0.4 },   am: [0x55a0ea, 0xffdcc0, 0x94c0ec], pm: [0x4f74d2, 0xffc08a, 0x8f80c8] },
    { e: 14,  base: { twi: 0.15, day: 0.85 }, am: [0x3d9bea, 0xd9f2f4, 0x7cc0ea], pm: [0x4690e2, 0xf6e6c8, 0x84b4e6] },
    { e: 24,  base: { day: 1 },               am: [0x2f8fe6, 0xbfeef2, 0x6cb8ea], pm: [0x2f8fe6, 0xbfeef2, 0x6cb8ea] }
  ];
  var COL = { sun: 1, hemiSky: 1, hemiGnd: 1, fill: 1, top: 1, hor: 1, bot: 1, cloudA: 1, cloudB: 1 };
  function rgb(h) { return [(h >> 16) & 255, (h >> 8) & 255, h & 255]; }
  function mixHex(a, b, w) { var x = rgb(a), y = rgb(b); return (Math.round(x[0] + (y[0] - x[0]) * w) << 16) | (Math.round(x[1] + (y[1] - x[1]) * w) << 8) | Math.round(x[2] + (y[2] - x[2]) * w); }
  function sunPosition(ms, lat, lon) {
    var d = ms / 86400000 + 2440587.5 - 2451545.0, g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
    var L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
    var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    var gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24, H = (gmst * 15 + lon) * RAD - ra, la = lat * RAD;
    return { el: Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)),
             az: Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H)), rising: Math.sin(H) < 0 };   // az from north, clockwise
  }
  // one time set of the scene (all its fields) for the sun at height eDeg
  function timeSet(TIMES, eDeg, rising, azScene, elRad) {
    var i = 0; while (i < KEYS.length - 2 && eDeg >= KEYS[i + 1].e) i++;
    var A = KEYS[i], B = KEYS[i + 1], w = Math.max(0, Math.min(1, (eDeg - A.e) / (B.e - A.e))); w = w * w * (3 - 2 * w);
    var twi = rising ? TIMES.dawn : TIMES.evening, src = { night: TIMES.night, twi: twi, day: TIMES.day }, o = {}, k, n;
    function base(K) {            // the scene's values mixed by the key's weights
      var r = {};
      for (k in TIMES.day) {
        if (k === "label") continue;
        if (COL[k] || typeof TIMES.day[k] !== "number" || /^(cloud|leaf|grass|tip|moss|fall|tLeaf|blossom|bark|soil|flower|stone|dust|fly)/.test(k)) {
          var acc = null, tot = 0;
          for (n in K.base) { acc = acc === null ? src[n][k] : mixHex(acc, src[n][k], K.base[n] / (tot + K.base[n])); tot += K.base[n]; }
          r[k] = acc;
        } else { var v = 0; for (n in K.base) v += src[n][k] * K.base[n]; r[k] = v; }
      }
      return r;
    }
    var a = base(A), b = base(B), side = rising ? "am" : "pm";
    for (k in a) o[k] = (COL[k] || typeof a[k] !== "number" || a[k] > 255 && Math.floor(a[k]) === a[k] && !/I$|^(az|el|bloom|stars|glow|flies)$/.test(k)) ? mixHex(a[k], b[k], w) : a[k] + (b[k] - a[k]) * w;
    o.top = mixHex(A[side][0], B[side][0], w); o.hor = mixHex(A[side][1], B[side][1], w); o.bot = mixHex(A[side][2], B[side][2], w);
    // the light: the real sun while it is up; the scene's moon position at night; a smooth hand-over through twilight
    var up = Math.max(0, Math.min(1, (eDeg + 4) / 6));
    o.az = TIMES.night.az + (azScene - TIMES.night.az) * up; o.el = TIMES.night.el + (Math.max(0.12, elRad) - TIMES.night.el) * up;
    o.label = eDeg > 10 ? TIMES.day.label : eDeg > -6 ? twi.label : TIMES.night.label;
    return { T: o, name: eDeg > 10 ? "day" : eDeg > -6 ? (rising ? "dawn" : "evening") : "night", night: 1 - Math.max(0, Math.min(1, (eDeg + 12) / 10)) };
  }
  function apply(ctx, fr) {
    var W = fr.contentWindow, D = W.dreamScene && W.dreamScene.debug;
    if (!D || !D.CLOCK || D.CLOCK.__dtDot) return null;
    D.CLOCK.__dtDot = true; D.CLOCK.every = 10;
    D.CLOCK.now = function () { return new Date((ctx.skyClock || ctx.clock)()); };
    D.CLOCK.ext = function (date, TIMES) {
      var p = sunPosition(date.getTime(), SEOUL.lat, SEOUL.lon), e = Math.round(p.el / RAD * 4) / 4;   // quarter-degree steps: the scene eases between them
      var x = timeSet(TIMES, e, p.rising, Math.PI - p.az, p.el);
      x.key = "sun:" + e + (p.rising ? "a" : "p") + ":" + Math.round(p.az / RAD);
      api.last = { el: p.el / RAD, az: p.az / RAD, rising: p.rising, name: x.name };
      return x;
    };
    try { W.dreamScene.set({ time: "real" }); } catch (e) { /* older scene */ }
    try { if (window.DT_WEATHER_LINK) window.DT_WEATHER_LINK.apply(ctx, fr, { R: 29 * 24, k: 24 / 10.4 }); } catch (e) { ctx.log("error", "눈 연결 실패: " + (e.message || e)); }
    ctx.log("world", "도트 하늘: 해의 실제 위치(서울 기준)로 색과 빛 방향을 고름");
    return api;
  }
  var api = { apply: apply, sunPosition: sunPosition, timeSet: timeSet, KEYS: KEYS, last: null };
  window.DT_DOT_SKY = api;
})();
