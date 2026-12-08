// Night sky in the block world: the star field, the hero's star (용사의 별) as the fixed pole the sky turns around, and the
// two satellites A and B. Applied from outside through the scene's own handle, like app/sky_link.js (the scene file is not
// edited). Presentation only: nothing here changes the world's state.
//
// Rules and where they come from (genesis_validation/sim100/USER_DECISIONS_20261130_KO.md unless named otherwise):
//   - decision 92 / DreamTree_Night_Sky_Handoff_KO.md / master spec 2026-12-02 line 89: the hero's star is fixed like the
//     pole star; the constellations and the Milky Way keep their layout and turn around the hero's star direction, one turn
//     per 24 real hours (15 deg per hour); one rotation only ("이중 회전 금지"); 13 constellations, different scales, found by
//     eye; real-sky reference = star magnitudes and the order in which stars appear at dusk (brightest first)
//   - decision 16: the sky turns with real time (not the x7 game clock); one sky for every country = Seoul's sky at the same
//     clock reading (local clock with DST); two satellites of different sizes, elliptical orbits (size changes), different
//     soft glow colours; the moon is visible by day
//   - here the hero's star sits at Seoul's celestial pole (altitude 37.57 deg, due north), so the turn about it is the real
//     turn of the sky (caller's instruction; the handoff gives no azimuth or altitude number)
//   - satellite motion: sky_two_moons_v2.py ported exactly (A = CA3: perigee locked on the node, e = 0.10 + 0.08
//     cos(2 pi t / 365.2425 d), inclination 45 deg, draconic period 40 d; B = B1_30: plane turning once a year against the
//     overlap place, period 40 d, inclination 30 deg, circular). Its 'star frame' is the turning sphere of this sky, anchored
//     so that the overlap place (the orbit node, X of that frame) is the hero's star: A covers the hero's star every 40 real
//     days at the v2 instants. Overlap clock 22:00 KST (decision 24.6, default candidate): first 2026-12-21 22:00 KST
//   - sizes (largest drawn diameters, candidates of v2 part D): A 1.0 deg, B 0.5 deg; glow colours: v2's pair P1 (A
//     sodium 589.0 nm, B nitrogen 427.8 nm, 35 % line colour); phases lit by the real sun
//   - stars appear by the eye's threshold (Hecht 1947 / Schaefer 1990) on the twilight sky table of
//     sim100/sky_scatter/star_visibility.py (decision 25 check); nothing shows while the sun is up (the table starts at sunset)
//   - no random numbers: stars come from an integer hash; no network
(function (root) {
  "use strict";
  var RAD = Math.PI / 180, TWO_PI = 2 * Math.PI, DAY_MS = 86400000;

  // ================================================================ pure logic (also loaded by tests/check_night_logic.js)
  var BIRTH_MS = Date.UTC(2026, 11, 1);                 // [TIME-WORLD-BIRTH | 결정] 2026-12-01T00:00Z
  var KST_H = 9;                                        // [결정 16] the reference sky is Seoul's (KST = UTC+9, no DST)
  var Y = 365.2425, P_A = 40.0;                         // [결정 3, 16] one year; [SKY-OVERLAP-40D] A every 40 real days
  var N_A = TWO_PI / P_A, N_Y = TWO_PI / Y;
  var T0C = 20.0 - KST_H / 24.0 + 22.0 / 24.0;          // v2 CLOCK_T0["22:00"] = 2026-12-21 22:00 KST (decision 24.6)
  var SEOUL = { lat: 37.5665, lon: 126.9780 };          // the same reference place as app/sky_link.js
  var LAT = SEOUL.lat * RAD, CL = Math.cos(LAT), SL = Math.sin(LAT);
  var SAT = {
    A: { law: "CA3", inc: 45.0, e0: 0.10, e1: 0.08, eYear: Y, eMax: 0.18, D: 1.0, nm: 589.0 },
    B: { law: "B1_30", inc: 30.0, eMax: 0.0, D: 0.5, nm: 427.8 }
  };
  SAT.A.ci = Math.cos(SAT.A.inc * RAD); SAT.A.si = Math.sin(SAT.A.inc * RAD);
  SAT.B.ci = Math.cos(SAT.B.inc * RAD); SAT.B.si = Math.sin(SAT.B.inc * RAD);
  SAT.A.rho = (1 - SAT.A.eMax) * Math.sin(0.5 * SAT.A.D * RAD);   // v2 Body.rho_for: r/a from the largest drawn diameter
  SAT.B.rho = (1 - SAT.B.eMax) * Math.sin(0.5 * SAT.B.D * RAD);

  // sky_regional.kepler (Danby's starter, Newton to 1e-15)
  function kepler(M, e) {
    if (e === 0) return M;
    var E = M + 0.85 * e * (Math.sin(M) >= 0 ? 1 : -1);
    for (var i = 0; i < 60; i++) { var dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-15) break; }
    return E;
  }
  function wrapPi(x) { return x - TWO_PI * Math.floor(x / TWO_PI + 0.5); }

  // v2 Body.state for A = CA3 and B = B1_30: { u, d (distance / a), Om, e } at tau (days since the first overlap)
  function stateA(tau) {
    var A = SAT.A, e = A.e0 + A.e1 * Math.cos(TWO_PI * tau / A.eYear), M = wrapPi(N_A * tau);
    var E = kepler(M, e), nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(0.5 * E), Math.sqrt(1 - e) * Math.cos(0.5 * E));
    return { u: nu, d: 1 - e * Math.cos(E), Om: 0, e: e };
  }
  function stateB(tau) {
    return { u: wrapPi(N_A * tau), d: 1, Om: -N_Y * tau, e: 0 };
  }
  function state(key, tau) { return key === "A" ? stateA(tau) : stateB(tau); }
  // v2 Body.vec_star: o = Rz(Om) (cos u, sin u cos i, sin u sin i) in the star frame (X = the overlap place)
  function vecStar(key, st) {
    var S = SAT[key], cu = Math.cos(st.u), su = Math.sin(st.u), x = cu, y = su * S.ci, z = su * S.si;
    if (st.Om) { var c = Math.cos(st.Om), s = Math.sin(st.Om); return [c * x - s * y, s * x + c * y, z]; }
    return [x, y, z];
  }
  // sky_two_moons.rot_h: rotation about the pole by -psi
  function rotH(psi, v) { var c = Math.cos(psi), s = Math.sin(psi); return [c * v[0] + s * v[1], c * v[1] - s * v[0], v[2]]; }
  function fracDay(tau) { return tau - Math.floor(tau); }
  // v2 Body.vec_site: Seoul's hour-angle frame of v2's own sky (its star on the equator at hour angle 0) - reference only
  function vecSiteV2(key, tau) { return rotH(TWO_PI * fracDay(tau), vecStar(key, state(key, tau))); }
  // v2 Body.theta (fast path): separation from v2's star - reference only
  function thetaV2(key, tau) {
    var S = SAT[key], st = state(key, tau), cu = Math.cos(st.u), su = Math.sin(st.u), my = su * S.ci, mz = su * S.si;
    var a = TWO_PI * fracDay(tau); if (key === "B") a -= st.Om;
    var c = Math.cos(a), s = Math.sin(a), e1 = c * cu + s * my - 1, e2 = c * my - s * cu, r = 0.5 * Math.sqrt(e1 * e1 + e2 * e2 + mz * mz);
    return 2 * Math.asin(r < 1 ? r : 1);
  }

  // ---- time: sky time = Seoul's sky at the instant with the same local clock reading (decision 16, DST included)
  function skyDays(ms, offMin) { return (ms - BIRTH_MS) / DAY_MS + ((offMin === undefined ? KST_H * 60 : offMin) / 60 - KST_H) / 24; }
  function tauOf(ms, offMin) { return skyDays(ms, offMin) - T0C; }
  function psiOf(tau) { return TWO_PI * fracDay(tau); }              // the sky's turn: one turn per 24 h, 0 at 22:00 sky time
  function overlapMs(k, offMin) { return BIRTH_MS + (T0C + P_A * k - ((offMin === undefined ? KST_H * 60 : offMin) / 60 - KST_H) / 24) * DAY_MS; }

  // ---- the hero's-star sky. h = hour-angle frame of Seoul (X = meridian point of the equator, Y = east, Z = celestial pole).
  // anchor: the v2 star frame placed in the turning sphere with its X (the overlap place) on the hero's star (Z): (x, y, z) -> (-z, y, x)
  function anchor(v) { return [-v[2], v[1], v[0]]; }
  // scene axes (as app/sky_link.js): north = -z, east = +x, up = +y
  function toScene(h) { return [h[1], h[0] * CL + h[2] * SL, h[0] * SL - h[2] * CL]; }
  // sphere-frame vector (h coordinates at 22:00) -> scene at the sky's turn psi (the same matrix the GPU gets)
  function skyMatrix(psi) {
    var c = Math.cos(psi), s = Math.sin(psi);
    return [-s, c, 0, CL * c, CL * s, SL, SL * c, SL * s, -CL];          // rows x, y, z
  }
  function mul3(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
  var HERO_H = [0, 0, 1];
  function heroScene() { return toScene(HERO_H); }
  function satScene(key, tau) { var st = state(key, tau); return { st: st, v: mul3(skyMatrix(psiOf(tau)), anchor(vecStar(key, st))) }; }
  function satRadius(key, d) { return Math.asin(Math.min(1, SAT[key].rho / d)); }        // apparent angular radius (rad)
  function angle(a, b) {                                              // angle between unit vectors from the chord (exact near 0)
    var dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2], r = 0.5 * Math.sqrt(dx * dx + dy * dy + dz * dz);
    return 2 * Math.asin(r < 1 ? r : 1);
  }
  function altAz(v) { return { alt: Math.asin(Math.max(-1, Math.min(1, v[1]))) / RAD, az: ((Math.atan2(v[0], -v[2]) / RAD) + 360) % 360 }; }

  // ---- the sun: app/sky_link.js sunPosition, the same lines (low-precision almanac formula)
  function sunPosition(ms, lat, lon) {
    var d = ms / 86400000 + 2440587.5 - 2451545.0;
    var g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
    var L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
    var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    var gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
    var H = (gmst * 15 + lon) * RAD - ra, la = lat * RAD;
    var el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
    var az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
    return { el: el, az: az };
  }
  function sunScene(p) { var ce = Math.cos(p.el); return [Math.sin(p.az) * ce, Math.sin(p.el), -Math.cos(p.az) * ce]; }

  // ---- when stars show: star_visibility.py (twilight table and Hecht's threshold), unchanged
  var TWILIGHT_LX = [[-0.8, 400.0], [-6.0, 3.4], [-12.0, 0.008], [-18.0, 0.0007]], NL = 3.183e-6;
  function skyNl(el) {
    var t = TWILIGHT_LX, e;
    if (el >= t[0][0]) e = t[0][1];
    else if (el <= t[t.length - 1][0]) e = t[t.length - 1][1];
    else for (var i = 0; i < t.length - 1; i++) {
      var a = t[i][0], b = t[i + 1][0];
      if (b <= el && el <= a) { var f = (a - el) / (a - b); e = Math.pow(10, Math.log10(t[i][1]) + f * (Math.log10(t[i + 1][1]) - Math.log10(t[i][1]))); break; }
    }
    return e / Math.PI / NL;
  }
  function hechtLimit(bnl) {
    var li = Math.log10(bnl) < 3.17 ? -9.80 + 2 * Math.log10(1 + Math.pow(10, -0.95) * Math.sqrt(bnl)) : -8.35 + 2 * Math.log10(1 + Math.pow(10, -2.95) * Math.sqrt(bnl));
    return -16.57 - 2.5 * li;
  }
  function magLimit(elDeg) { return hechtLimit(skyNl(elDeg)); }
  // nothing shows while the sun is up: the table starts at sunset (-0.8 deg); this side's choice, written as such
  function dayGate(elDeg) { var x = Math.max(0, Math.min(1, (1.0 - elDeg) / 1.8)); return x * x * (3 - 2 * x); }
  function starVis(m, elDeg) { var v = Math.max(0, Math.min(1, magLimit(elDeg) - m + 0.3)); return v * dayGate(elDeg); }
  function milkyWay(elDeg) { var x = Math.max(0, Math.min(1, (-9 - elDeg) / 7)); return x * x * (3 - 2 * x); }   // only in a dark sky

  // ---- the star field (sphere frame = h coordinates at 22:00 sky time). rho: angle from the hero's star; phi: position
  // angle seen facing the hero's star, 0 = up (toward the zenith), 90 = right (east)
  function dirFrom(rhoDeg, phiDeg) {
    var r = rhoDeg * RAD, p = phiDeg * RAD;
    return [Math.sin(r) * Math.cos(p), Math.sin(r) * Math.sin(p), Math.cos(r)];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var n = Math.sqrt(dot(a, a)) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }
  var ZEN_H = [CL, 0, SL];
  // constellations: points read off the atlas (꿈의 나무 별자리판 / 하트·꽃·슬라임 아틀라스, pixel x, y, magnitude);
  // placement from the handoff table and the composition (용사의 별 주변 / 은하수 왼쪽·오른쪽 / 동쪽 낮은 하늘 / 반대편 천구)
  var CONST = [
    { id: "sword", ko: "용사의 검", rho: 36, phi: -80, s: 0.11, p: [[243, 572, 3.6], [229, 588, 3.8], [200, 598, 3.0], [214, 607, 3.2], [232, 618, 3.0], [196, 630, 3.4], [180, 650, 3.1], [163, 673, 3.5], [146, 700, 1.8]] },
    { id: "bird", ko: "비상하는 새", rho: 38, phi: -35, s: 0.17, p: [[663, 629, 3.2], [685, 627, 3.4], [722, 636, 2.9], [747, 650, 3.3], [770, 668, 1.5], [770, 690, 3.9], [797, 653, 3.3], [823, 638, 2.9], [857, 631, 3.4], [882, 620, 3.1]] },
    { id: "tree", ko: "꿈의 나무", rho: 108, phi: -12, s: 0.10, p: [[475, 707, 2.4], [478, 682, 3.4], [470, 652, 2.2], [448, 642, 3.6], [418, 634, 3.3], [390, 632, 3.7], [408, 612, 3.8], [452, 598, 3.1], [476, 597, 3.3], [500, 575, 3.6], [524, 604, 1.9], [547, 618, 3.5], [566, 632, 3.8], [497, 626, 3.7]] },
    { id: "crown", ko: "기울어진 왕관", rho: 118, phi: 22, s: 0.10, p: [[100, 851, 1.9], [118, 871, 3.6], [136, 893, 2.9], [162, 887, 3.2], [189, 846, 2.6], [211, 862, 3.7], [230, 886, 3.0], [253, 893, 1.8], [279, 852, 3.1]] },
    { id: "rabbit", ko: "달토끼", rho: 20, phi: 100, s: 0.085, p: [[1353, 574, 1.9], [1340, 598, 3.6], [1316, 613, 3.4], [1337, 632, 3.2], [1312, 636, 2.4], [1330, 660, 3.5], [1357, 648, 3.3], [1388, 660, 3.4], [1356, 676, 3.6], [1396, 676, 3.7], [1414, 690, 2.9]] },
    { id: "sprout", ko: "새싹", rho: 14, phi: 185, s: 0.07, p: [[770, 854, 3.1], [797, 863, 3.4], [812, 851, 3.6], [833, 840, 3.0], [797, 878, 3.5], [794, 900, 2.0]] },
    { id: "fish", ko: "은빛 물고기", rho: 36, phi: 35, s: 0.10, p: [[999, 650, 1.8], [1025, 628, 3.4], [1052, 612, 3.3], [1058, 682, 3.5], [1083, 648, 3.0], [1111, 644, 2.7], [1140, 630, 3.5], [1166, 614, 3.1], [1160, 676, 3.2], [1112, 678, 3.6]] },
    { id: "dew", ko: "이슬방울", rho: 31, phi: 132, s: 0.075, p: [[1081, 831, 3.8], [1078, 846, 3.6], [1067, 866, 3.3], [1092, 866, 3.3], [1058, 886, 3.5], [1104, 885, 3.4], [1081, 907, 1.8]] },
    { id: "deer", ko: "어린 사슴", rho: 70, phi: 100, s: 0.09, p: [[448, 790, 3.7], [462, 797, 3.8], [450, 806, 3.9], [426, 821, 2.1], [447, 834, 3.3], [468, 857, 3.0], [491, 853, 3.4], [534, 851, 1.9], [513, 868, 3.6], [537, 893, 3.2], [455, 918, 3.5], [541, 917, 3.3]] },
    { id: "leaves", ko: "쌍잎", rho: 58, phi: 112, s: 0.08, p: [[1307, 856, 2.7], [1328, 866, 3.5], [1352, 880, 3.4], [1375, 867, 3.7], [1393, 870, 3.5], [1406, 857, 2.8], [1352, 902, 2.1]] },
    { id: "heart", ko: "하트", rho: 34, phi: -125, s: 0.085, p: [[295, 898, 2.6], [305, 880, 3.7], [322, 876, 3.5], [341, 890, 3.4], [360, 879, 3.5], [390, 875, 1.9], [404, 891, 3.3], [388, 914, 3.5], [368, 930, 3.4], [351, 945, 2.0], [331, 930, 3.6], [312, 915, 3.6]] },
    { id: "flower", ko: "꽃", rho: 27, phi: -158, s: 0.075, p: [[757, 890, 1.7], [736, 872, 3.3], [760, 859, 3.2], [783, 874, 3.3], [786, 898, 3.4], [765, 913, 3.3], [739, 906, 3.5], [722, 889, 3.6], [767, 932, 3.8], [779, 948, 3.7], [792, 962, 3.9], [806, 931, 3.6], [822, 924, 3.8]] },
    { id: "slime", ko: "슬라임", rho: 27, phi: 160, s: 0.075, p: [[1177, 873, 2.0], [1150, 885, 3.5], [1127, 905, 3.4], [1119, 931, 3.3], [1135, 946, 2.9], [1165, 949, 3.6], [1200, 949, 3.6], [1231, 945, 2.8], [1240, 925, 3.4], [1226, 901, 3.5], [1204, 885, 3.6], [1161, 921, 3.9], [1196, 921, 3.9]] }
  ];
  // the Milky Way: a great circle passing 8 deg from the hero's star on its upper right, running from upper left to lower
  // right (composition); its bright middle low on the lower right
  var MW_G = dirFrom(98, 70);
  var MW_C = (function () { var v = dirFrom(52, 150), k = dot(v, MW_G); return norm([v[0] - k * MW_G[0], v[1] - k * MW_G[1], v[2] - k * MW_G[2]]); })();
  var MW_S = cross(MW_G, MW_C);
  function constellationStars() {
    var out = [];
    CONST.forEach(function (c, ci) {
      var C = dirFrom(c.rho, c.phi), k = dot(ZEN_H, C);
      var up = norm([ZEN_H[0] - k * C[0], ZEN_H[1] - k * C[1], ZEN_H[2] - k * C[2]]), right = cross(C, up);
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      c.p.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rad = 0;
      c.p.forEach(function (q, j) {
        var x = (q[0] - cx) * c.s * RAD, y = -(q[1] - cy) * c.s * RAD;
        rad = Math.max(rad, Math.hypot(x, y));
        // the atlas dots are drawn half a magnitude brighter so the figures stand out of the field (presentation)
        out.push({ v: norm([C[0] + x * right[0] + y * up[0], C[1] + x * right[1] + y * up[1], C[2] + x * right[2] + y * up[2]]), m: q[2] - 0.5, c: ci, j: j });
      });
      c.center = C; c.radius = rad + 1.5 * RAD;
    });
    return out;
  }
  // integer hash (murmur3 finaliser): the deterministic source of the background stars
  function fmix(h) { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; }
  function u01(i, salt) { return (fmix(Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(salt + 7, 0x85EBCA77)) + 0.5) / 4294967296; }
  // background stars: counts per magnitude like the real sky (about x3 per magnitude: log10 N(<m) rises 0.48 per mag), the
  // faint ones crowd toward the Milky Way; no bright background star inside a constellation figure or near the hero's star
  function backgroundStars(n) {
    var cons = CONST, out = [], mMax = 5.0 + Math.log10(n / 1602) / 0.48;   // N(<5) = 1602 stars on the whole real sky
    for (var i = 0; i < n; i++) {
      var m = Math.max(0.2, mMax + Math.log10(u01(i, 1)) / 0.48), v = null;
      for (var t = 0; t < 4 && !v; t++) {
        var s = 10 * t;
        if (m > 3.0 && u01(i, 4 + s) < 0.38) {        // the band: latitude within about +-12 deg, triangular
          var b = ((u01(i, 5 + s) - 0.5) + (u01(i, 6 + s) - 0.5)) * 24 * RAD, l = u01(i, 7 + s) * TWO_PI, cb = Math.cos(b);
          v = [cb * (Math.cos(l) * MW_C[0] + Math.sin(l) * MW_S[0]) + Math.sin(b) * MW_G[0], cb * (Math.cos(l) * MW_C[1] + Math.sin(l) * MW_S[1]) + Math.sin(b) * MW_G[1], cb * (Math.cos(l) * MW_C[2] + Math.sin(l) * MW_S[2]) + Math.sin(b) * MW_G[2]];
        } else {
          var z = 2 * u01(i, 2 + s) - 1, ph = TWO_PI * u01(i, 3 + s), r = Math.sqrt(1 - z * z);
          v = [r * Math.cos(ph), r * Math.sin(ph), z];
        }
        if (v[2] > Math.cos(4 * RAD)) v = null;        // keep the hero's star alone
      }
      if (!v) continue;
      for (var c = 0; c < cons.length; c++) if (m < 4.0 && dot(v, cons[c].center) > Math.cos(cons[c].radius)) { m += 2.0; break; }
      var tk = u01(i, 9), col = tk < 0.14 ? [0.74, 0.84, 1.0] : tk < 0.70 ? [1.0, 0.98, 0.95] : tk < 0.90 ? [1.0, 0.91, 0.76] : [1.0, 0.79, 0.58];
      out.push({ v: v, m: m, col: col, tw: 400 + Math.floor(u01(i, 11) * 1200), ph: u01(i, 12) });
    }
    return out;
  }
  function catalog(n) {
    var cs = constellationStars(), bg = backgroundStars(n);
    cs.forEach(function (s, i) { var tk = u01(9000 + i, 9); s.col = tk < 0.3 ? [0.8, 0.88, 1.0] : tk < 0.8 ? [1.0, 0.98, 0.95] : [1.0, 0.88, 0.7]; s.tw = 400 + Math.floor(u01(9000 + i, 11) * 1200); s.ph = u01(9000 + i, 12); });
    return cs.concat(bg);
  }
  // glow colours: sky_two_moons.wavelength_rgb (Bruton) softened toward white, 35 % line colour (v2 E, pair P1)
  function wavelengthRgb(nm) {
    var r, g, b;
    if (nm < 440) { r = -(nm - 440) / 60; g = 0; b = 1; } else if (nm < 490) { r = 0; g = (nm - 440) / 50; b = 1; } else if (nm < 510) { r = 0; g = 1; b = -(nm - 510) / 20; }
    else if (nm < 580) { r = (nm - 510) / 70; g = 1; b = 0; } else if (nm < 645) { r = 1; g = -(nm - 645) / 65; b = 0; } else { r = 1; g = 0; b = 0; }
    var f = nm < 420 ? 0.3 + 0.7 * (nm - 380) / 40 : nm > 700 ? 0.3 + 0.7 * (780 - nm) / 80 : 1.0;
    return [r, g, b].map(function (c) { return c > 0 ? Math.pow(c * f, 0.8) : 0; });
  }
  function softGlow(nm) { return wavelengthRgb(nm).map(function (c) { return 1 - 0.35 + 0.35 * c; }); }

  // everything the picture needs at one instant
  function sky(ms, offMin) {
    var tau = tauOf(ms, offMin), psi = psiOf(tau), sp = sunPosition(ms, SEOUL.lat, SEOUL.lon), sun = sunScene(sp), hero = heroScene();
    var out = { ms: ms, tau: tau, psi: psi, sunEl: sp.el / RAD, sun: sun, hero: hero, mLim: magLimit(sp.el / RAD), gate: dayGate(sp.el / RAD), mw: milkyWay(sp.el / RAD) };
    ["A", "B"].forEach(function (k) {
      var s = satScene(k, tau), r = satRadius(k, s.st.d);
      out[k] = { v: s.v, st: s.st, r: r, diameterDeg: 2 * r / RAD, lit: 0.5 * (1 - dot(s.v, sun)), sepDeg: angle(s.v, hero) / RAD, covers: angle(s.v, hero) < r };
    });
    var kNext = Math.ceil(tau / P_A - 1e-12);
    out.nextOverlap = { k: kNext, ms: overlapMs(kNext, offMin) };
    return out;
  }

  var LOGIC = {
    BIRTH_MS: BIRTH_MS, T0C: T0C, Y: Y, P_A: P_A, N_A: N_A, N_Y: N_Y, SEOUL: SEOUL, SAT: SAT, CONST: CONST, MW_G: MW_G, MW_C: MW_C,
    kepler: kepler, stateA: stateA, stateB: stateB, state: state, vecStar: vecStar, rotH: rotH, vecSiteV2: vecSiteV2, thetaV2: thetaV2,
    skyDays: skyDays, tauOf: tauOf, psiOf: psiOf, overlapMs: overlapMs, anchor: anchor, toScene: toScene, skyMatrix: skyMatrix, mul3: mul3,
    heroScene: heroScene, satScene: satScene, satRadius: satRadius, angle: angle, altAz: altAz, sunPosition: sunPosition, sunScene: sunScene,
    skyNl: skyNl, hechtLimit: hechtLimit, magLimit: magLimit, dayGate: dayGate, starVis: starVis, milkyWay: milkyWay,
    dirFrom: dirFrom, constellationStars: constellationStars, backgroundStars: backgroundStars, catalog: catalog, u01: u01,
    softGlow: softGlow, sky: sky
  };
  if (typeof module !== "undefined" && module.exports) module.exports = LOGIC;
  if (!root || !root.document) return;

  // ================================================================ drawing (browser)
  var MOBILE = typeof navigator !== "undefined" && /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent || "");
  var N_BG = MOBILE ? 2800 : 4000, R_STAR = 700, R_MW = 720, R_SAT = 600, R_HERO = 690, HALO = 4.0;
  var HERO_MAG = -1.5;                                  // this side's choice: the brightest point of the sky
  // clouds in front: the scene dome's own night clouds (dream_block_dt.html Sky.build, the soft-cloud lines copied unchanged,
  // its uniforms shared), read where this view ray meets that dome (radius 900 around the origin). Returns the dome's mix
  // weight, i.e. how much of the sky behind is replaced by cloud there. By day the computed sky (sky_link) is in front and
  // this weight is not used.
  var CLOUD = [
    "uniform float uCloudT, uCloudCov, uCloudOn, uCloudAmt, uNightCl;",
    "float cH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
    "float cN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cH(i), cH(i + vec2(1.0, 0.0)), f.x), mix(cH(i + vec2(0.0, 1.0)), cH(i + vec2(1.0, 1.0)), f.x), f.y); }",
    "float cF5(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * cN(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }",
    "float cF2(vec2 p) { return 0.6 * cN(p) + 0.4 * cN(p * 2.1 + vec2(5.3, 1.7)); }",
    "float cB4(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { float v = 2.0 * cN(p) - 1.0; s += a * sqrt(v * v + 0.05); p = p * 2.07 + vec2(3.7, 11.3); a *= 0.5; } return s; }",
    "float domeCloud(vec3 wp) {",
    " if (uCloudOn < 0.5 || uNightCl < 0.001 || uCloudAmt < 0.001) return 0.0;",
    " vec3 c = cameraPosition, u = normalize(wp - c); float b = dot(c, u), t = -b + sqrt(max(b * b - dot(c, c) + 810000.0, 0.0)); vec3 d = normalize(c + t * u);",
    " float ay = abs(d.y), up = step(0.0, d.y); vec2 q = d.xz / (ay + 0.42);",
    " vec2 p = q * mix(1.5, 2.3, up) + vec2(uCloudT, uCloudT * 0.35) * mix(0.55, 1.0, up) + vec2(13.7, 4.1) * up;",
    " vec2 w = vec2(cF2(p * 0.6 + 3.1), cF2(p * 0.6 - 7.7)) - 0.5, pw = p + w * 0.8;",
    " float big = cF2(p * 0.22 + 21.3);",
    " float n = 0.66 * cF5(pw) + 0.22 * (1.0 - cB4(pw * 1.3)) + 0.34 * (big - 0.5), cov = mix(0.72, uCloudCov - 0.1, pow(uCloudAmt, 0.6)) + (1.0 - up) * 0.04, dn = smoothstep(cov, cov + 0.11, n) * smoothstep(0.0, 0.07, uCloudAmt);",
    " float fade = smoothstep(0.02, 0.16, ay) * mix(0.72, 1.0, up);",
    " return dn * fade * 0.94 * uNightCl; }"].join("\n");
  var STAR_V = [
    CLOUD,
    "attribute float aMag; attribute vec3 aCol; attribute vec2 aTw;",
    "uniform float uMlim, uGate, uPx, uT;",
    "varying vec3 vCol; varying float vI; varying float vS;",
    "void main(){",
    " float vis = clamp(uMlim - aMag + 0.3, 0.0, 1.0) * uGate;",                       // the eye's threshold on the twilight sky
    " float tw = 1.0 + 0.11 * sin(6.2831853 * (aTw.x * uT / 4096.0 + aTw.y));",          // whole turns per 4096 s: no jump at the wrap
    // peak brightness falls x0.75 per magnitude and the drawn size grows with brightness (glare), so the faint stars stay
    // visible dots and the bright ones read larger, as on a photograph of the night sky (presentation values)
    " vI = 1.3 * pow(0.75, aMag - 1.0) * vis * tw; vCol = aCol;",
    " if (vI > 0.004) vI *= 1.0 - domeCloud((modelMatrix * vec4(position, 1.0)).xyz);",
    " vS = clamp(1.9 + (5.2 - aMag) * 1.0, 1.7, 7.5) * uPx;",
    " gl_PointSize = vI > 0.004 ? vS : 0.0;",
    " gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
    "}"].join("\n");
  var STAR_F = [
    "varying vec3 vCol; varying float vI; varying float vS;",
    "void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q); if (r2 > 1.0) discard;",
    " float k = mix(0.8, 4.0, smoothstep(2.0, 6.0, vS));",                                  // round and soft; tiny points stay whole
    " float a = (exp(-r2 * k) - exp(-k)) / (1.0 - exp(-k)); gl_FragColor = vec4(vCol * vI * max(a, 0.0), 1.0); }"].join("\n");
  var HERO_V = [
    CLOUD, "uniform float uVis, uPx, uSize;", "varying float vV;",
    "void main(){ vV = uVis; if (vV > 0.003) vV *= 1.0 - domeCloud((modelMatrix * vec4(position, 1.0)).xyz);",
    " gl_PointSize = vV > 0.003 ? uSize * uPx : 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"].join("\n");
  var HERO_F = [
    "uniform float uT; varying float vV;",
    "void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q);",
    " float core = exp(-r2 * 70.0), halo = exp(-r2 * 9.0) * 0.30;",
    " float sp = exp(-abs(q.x) * 46.0) * exp(-abs(q.y) * 3.2) + exp(-abs(q.y) * 46.0) * exp(-abs(q.x) * 3.2);",  // four-point sparkle (the reference images)
    " float tw = 1.0 + 0.06 * sin(6.2831853 * 900.0 * uT / 4096.0);",
    " vec3 c = vec3(0.93, 0.96, 1.0) * (core * 2.2 + halo + sp * 0.55) * tw * vV;",
    " gl_FragColor = vec4(c, 1.0); }"].join("\n");
  var MW_V = "varying vec3 vD; varying vec3 vW; void main(){ vD = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  var MW_F = [
    MOBILE ? "" : CLOUD,                                  // phones: no cloud test for the faint band (one full-screen noise pass less)
    "uniform vec3 uG, uC, uS; uniform float uMW; varying vec3 vD; varying vec3 vW;",
    "float hs(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
    "float vn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);",
    " return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }",
    "void main(){ vec3 d = normalize(vD); float b = dot(d, uG); float L = atan(dot(d, uS), dot(d, uC));",
    " float w = 0.10 + 0.07 * exp(-L * L / 0.5); float band = exp(-b * b / (w * w)); if (band < 0.01) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }",
    " float n1 = vn(d * 7.0), n2 = vn(d * 17.0 + 3.1);",
    MOBILE ? " float f = n1 * 0.65 + n2 * 0.35;" : " float f = n1 * 0.55 + n2 * 0.30 + vn(d * 41.0 + 7.7) * 0.15;",
    " float bulge = exp(-L * L / 0.30) * exp(-b * b / 0.022);",
    " float lane = exp(-pow((b - 0.01 + (n2 - 0.5) * 0.05) / 0.022, 2.0)) * smoothstep(0.35, 0.7, n1) * (0.45 + 0.55 * exp(-L * L / 1.2));",
    " float I = (band * (0.30 + 0.95 * f * f) + bulge * (0.55 + 0.6 * f)) * (1.0 - 0.75 * lane);",
    " vec3 col = mix(vec3(0.60, 0.65, 0.88), vec3(0.96, 0.83, 0.68), clamp(bulge * 1.6, 0.0, 1.0));",
    MOBILE ? "" : " I *= 1.0 - domeCloud(vW);",
    " gl_FragColor = vec4(col * I * uMW, 1.0); }"].join("\n");
  var SAT_V = "uniform float uHalo; varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xy * uHalo; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  var SAT_F = [
    CLOUD,
    "uniform vec3 uSunB, uGlow; uniform float uLitK, uDayK, uSeed; varying vec2 vQ; varying vec3 vW;",
    "float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21) + uSeed); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
    "float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }",
    "void main(){ float r = length(vQ), aa = 0.07; float disc = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r); vec3 col = vec3(0.0);",
    " if (r < 1.0 + aa) { float z = sqrt(max(0.0, 1.0 - r * r)); vec3 n = vec3(vQ, z); float mu = dot(n, uSunB);",
    "  float lit = smoothstep(-0.05, 0.12, mu) * (0.40 + 0.60 * max(mu, 0.0));",                 // the real sun lights one side (phase)
    "  float m = n2(vQ * 2.3 + 3.0) * 0.6 + n2(vQ * 5.3 + 9.0) * 0.4; float alb = mix(0.70, 1.0, smoothstep(0.35, 0.65, m));",
    "  col = uGlow * (1.30 * alb * lit * (0.82 + 0.18 * z)) + uGlow * 0.06 * (1.0 - lit) * (1.0 - uDayK); }",   // faint own glow on the night side
    " float halo = exp(-max(r - 1.0, 0.0) * 2.4) * (1.0 - disc) * 0.20 * uLitK * (1.0 - 0.85 * uDayK);",
    " float cl = 1.0 - domeCloud(vW);",                                                          // night clouds pass in front of it
    " gl_FragColor = vec4((col * disc + uGlow * halo) * cl, disc * (1.0 - uDayK) * cl); }"].join("\n");   // premultiplied: at night the disc hides what lies behind

  function apply(ctx, fr) {
    var Wn, D, T;
    try { Wn = fr.contentWindow; D = Wn.dreamScene.debug; T = Wn.THREE; } catch (e) { return null; }
    if (!D || !D.Sky || !D.Sky.dome || !T || D.Sky.__dtNight) return null;
    var Sky = D.Sky, scene = Sky.dome.parent;
    var cat = catalog(N_BG), n = cat.length;
    // star field: one point cloud, positions in the sphere frame; the object's matrix is the sky's turn
    var pos = new Float32Array(n * 3), mag = new Float32Array(n), col = new Float32Array(n * 3), tw = new Float32Array(n * 2);
    for (var i = 0; i < n; i++) { var s = cat[i]; pos.set(s.v, i * 3); mag[i] = s.m; col.set(s.col, i * 3); tw[i * 2] = s.tw; tw[i * 2 + 1] = s.ph; }
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("aMag", new T.BufferAttribute(mag, 1));
    g.setAttribute("aCol", new T.BufferAttribute(col, 3)); g.setAttribute("aTw", new T.BufferAttribute(tw, 2));
    var SU = Sky.uniforms || {}, off0 = { value: 0 };
    var CU = { uCloudT: SU.uCloudT || off0, uCloudCov: SU.uCloudCov || off0, uCloudOn: SU.uCloudOn || off0, uCloudAmt: SU.uCloudAmt || off0, uNightCl: { value: 1 } };   // shared with the scene's dome
    var U = Object.assign({ uMlim: { value: 6 }, uGate: { value: 0 }, uPx: { value: 1 }, uT: { value: 0 } }, CU);
    var addMat = function (uni, v, f, extra) { return new T.ShaderMaterial(Object.assign({ uniforms: uni, vertexShader: v, fragmentShader: f, transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending }, extra || {})); };
    var stars = new T.Points(g, addMat(U, STAR_V, STAR_F));
    // the Milky Way: a sphere drawn from inside, its pattern fixed in the sphere frame
    var MU = Object.assign({ uG: { value: new T.Vector3().fromArray(MW_G) }, uC: { value: new T.Vector3().fromArray(MW_C) }, uS: { value: new T.Vector3().fromArray(MW_S) }, uMW: { value: 0 } }, CU);
    var mw = new T.Mesh(new T.SphereGeometry(1, 48, 24), addMat(MU, MW_V, MW_F, { side: T.BackSide }));
    // the hero's star
    var hg = new T.BufferGeometry(); hg.setAttribute("position", new T.BufferAttribute(new Float32Array([0, 0, 0]), 3));
    var HU = Object.assign({ uVis: { value: 0 }, uPx: { value: 1 }, uSize: { value: 58 }, uT: U.uT }, CU);
    var hero = new T.Points(hg, addMat(HU, HERO_V, HERO_F));
    // the satellites: a disc lit by the real sun on a camera-facing square, premultiplied blend so that at night it covers
    function satMesh(key, seed) {
      var u = Object.assign({ uSunB: { value: new T.Vector3(0, 0, 1) }, uGlow: { value: new T.Vector3().fromArray(softGlow(SAT[key].nm)) }, uLitK: { value: 1 }, uDayK: { value: 0 }, uSeed: { value: seed }, uHalo: { value: HALO } }, CU);
      return new T.Mesh(new T.PlaneGeometry(2, 2), addMat(u, SAT_V, SAT_F, { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }));
    }
    var satB = satMesh("B", 0.37), satA = satMesh("A", 0.71);
    var objs = [mw, stars, hero, satA, satB], order = [-8.96, -8.9, -8.85, -8.81, -8.8];   // B over A (B nearer): at the yearly triple B shows on A's face
    objs.forEach(function (o, j) { o.renderOrder = order[j]; o.frustumCulled = false; o.matrixAutoUpdate = false; scene.add(o); });
    // the scene's own square stars and its painted night moon give way to this sky (Sky.apply runs every frame)
    var lastEl = 0;
    var origApply = Sky.apply;
    Sky.apply = function (S) {
      var r = origApply.call(this, S);
      if (this.stars) this.stars.visible = false;
      if (lastEl < 0.02 && this.uniforms && this.uniforms.uSunGlow) this.uniforms.uSunGlow.value = 0;
      return r;
    };
    if (Sky.stars) Sky.stars.visible = false;
    Sky.__dtNight = true;

    // state: recomputed every 250 ms (the sky turns 0.001 deg in that time); the camera position every frame
    var cur = null, tLast = -1e9, fLast = -1, camLast = null, ups = new T.Vector3(0, 1, 0), vD = new T.Vector3(), vR = new T.Vector3(), vU = new T.Vector3();
    var canvas = Wn.document.getElementById("view");
    function px() { try { return canvas && canvas.clientWidth ? canvas.width / canvas.clientWidth : (Wn.devicePixelRatio || 1); } catch (e) { return 1; } }
    function refresh() {
      var ms = (ctx.skyClock || ctx.clock)(), c = sky(ms, -new Date(ms).getTimezoneOffset());     // the sun: sky_link's formula at Seoul (same lines)
      lastEl = c.sunEl * RAD; cur = c;
      U.uMlim.value = c.mLim; U.uGate.value = c.gate; U.uPx.value = HU.uPx.value = px(); MU.uMW.value = 0.22 * c.mw;
      mw.visible = c.mw > 0.01;
      // the hero's star: the eye's threshold; hidden while a satellite disc lies over it (a point source: all or nothing,
      // eased over 0.01 deg so the edge does not flicker)
      var cover = 1;
      ["A", "B"].forEach(function (k) { var x = (c[k].sepDeg - c[k].r / RAD) / 0.01; cover = Math.min(cover, Math.max(0, Math.min(1, x + 0.5))); });
      HU.uVis.value = starVis(HERO_MAG, c.sunEl) * cover;
      var dayK = Math.max(0, Math.min(1, (c.sunEl + 8) / 8));                       // as app/sky_link.js uDay
      CU.uNightCl.value = 1 - dayK;                                                  // the scene dome's clouds are what shows at night
      [[satA, c.A], [satB, c.B]].forEach(function (p) { var m = p[0].material.uniforms; m.uDayK.value = dayK; m.uLitK.value = p[1].lit; });
    }
    function place(o, m3, scale, cam) {
      var e = o.matrixWorld.elements, p = cam.position;
      // column-major: columns = images of the sphere-frame axes
      e[0] = m3[0] * scale; e[1] = m3[3] * scale; e[2] = m3[6] * scale; e[3] = 0;
      e[4] = m3[1] * scale; e[5] = m3[4] * scale; e[6] = m3[7] * scale; e[7] = 0;
      e[8] = m3[2] * scale; e[9] = m3[5] * scale; e[10] = m3[8] * scale; e[11] = 0;
      e[12] = p.x; e[13] = p.y; e[14] = p.z; e[15] = 1;
      o.matrix.copy(o.matrixWorld);
    }
    // a camera-facing square for a satellite at direction v with angular radius ang; returns nothing, sets uSunB (the sun in
    // the square's own axes: right, up, toward the viewer)
    function billboard(o, v, ang, cam, sun) {
      vD.fromArray(v); vR.crossVectors(vD, ups); if (vR.lengthSq() < 1e-8) vR.set(1, 0, 0); vR.normalize(); vU.crossVectors(vR, vD);
      var s = R_SAT * Math.tan(ang) * HALO, p = cam.position, e = o.matrixWorld.elements;
      e[0] = vR.x * s; e[1] = vR.y * s; e[2] = vR.z * s; e[3] = 0;
      e[4] = vU.x * s; e[5] = vU.y * s; e[6] = vU.z * s; e[7] = 0;
      e[8] = -vD.x * s; e[9] = -vD.y * s; e[10] = -vD.z * s; e[11] = 0;
      e[12] = p.x + vD.x * R_SAT; e[13] = p.y + vD.y * R_SAT; e[14] = p.z + vD.z * R_SAT; e[15] = 1;
      o.matrix.copy(o.matrixWorld);
      o.material.uniforms.uSunB.value.set(sun[0] * vR.x + sun[1] * vR.y + sun[2] * vR.z, sun[0] * vU.x + sun[1] * vU.y + sun[2] * vU.z, -(sun[0] * vD.x + sun[1] * vD.y + sun[2] * vD.z));
    }
    var t0 = performance.now();
    // every object asks for the frame's placement before it is drawn (whichever is drawn first does it; the matrices are used
    // right after onBeforeRender, so they follow the camera of this very frame)
    function frame(r, s, cam) {
      var now = performance.now();
      if (now - tLast > 250) { tLast = now; try { refresh(); } catch (e) { ctx.log("error", "밤하늘 계산 실패: " + (e && e.message || e)); } }
      var fid = r && r.info && r.info.render ? r.info.render.frame : now;
      if (!cur || (cam === camLast && fid === fLast)) return;
      fLast = fid; camLast = cam;
      U.uT.value = ((now - t0) / 1000) % 4096;
      var m3 = skyMatrix(cur.psi);
      place(stars, m3, R_STAR, cam); place(mw, m3, R_MW, cam);
      var hv = cur.hero, he = hero.matrixWorld.elements, p = cam.position;
      hero.matrixWorld.identity(); he[12] = p.x + hv[0] * R_HERO; he[13] = p.y + hv[1] * R_HERO; he[14] = p.z + hv[2] * R_HERO; hero.matrix.copy(hero.matrixWorld);
      billboard(satA, cur.A.v, cur.A.r, cam, cur.sun); billboard(satB, cur.B.v, cur.B.r, cam, cur.sun);
    }
    objs.forEach(function (o) { o.onBeforeRender = frame; });
    refresh();
    var A = cur.A, B = cur.B, aa = altAz(A.v), ba = altAz(B.v), nx = new Date(cur.nextOverlap.ms);
    ctx.log("world", "밤하늘 연결: 별 " + n + "개(별자리 " + CONST.length + "종), 용사의 별 = 하늘의 극(고도 " + SEOUL.lat.toFixed(2) + "°, 북), 하늘 24시간 1회전 · 위성 A(CA3, 최대 " + SAT.A.D + "°) 고도 " + aa.alt.toFixed(1) + "° 지름 " + A.diameterDeg.toFixed(3) + "° 밝은 몫 " + A.lit.toFixed(2) +
      " · 위성 B(B1_30, " + SAT.B.D + "°) 고도 " + ba.alt.toFixed(1) + "° · 다음 겹침 " + nx.toISOString() + " · 태양 " + cur.sunEl.toFixed(1) + "° 한계 등급 " + (cur.gate > 0 ? cur.mLim.toFixed(1) : "낮"));
    root.DT_NIGHT_LINK.current = function () { return cur; };
    root.DT_NIGHT_LINK.debug = { objects: { mw: mw, stars: stars, hero: hero, satA: satA, satB: satB }, camera: function () { return camLast; } };
    return { stars: n, hero: altAz(cur.hero), A: { altAz: aa, diameterDeg: A.diameterDeg, lit: A.lit, sepDeg: A.sepDeg }, B: { altAz: ba, diameterDeg: B.diameterDeg, lit: B.lit, sepDeg: B.sepDeg }, nextOverlapMs: cur.nextOverlap.ms, sunEl: cur.sunEl };
  }

  root.DT_NIGHT_LINK = { apply: apply, logic: LOGIC, current: function () { return null; } };
})(typeof window !== "undefined" ? window : null);
