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
  var T0C = 23.0 - KST_H / 24.0 + 22.0 / 24.0;          // 2026-12-24 22:00 KST (user 2026-12-09 "2026-12-24 22:00 이때로 셋팅해줘"); python v2 CLOCK_T0["22:00"] had 2026-12-21 (decision 24.6), +3 days
  var SEOUL = { lat: 37.5665, lon: 126.9780 };          // the same reference place as app/sky_link.js
  // the hero's star (the sky's fixed pole) stands 12 deg above the north horizon (user 2026-12-09: first 15 deg, then "12도 정도로 낮춰줘"),
  // no longer at Seoul's real pole height (37.57 deg); the sun still uses Seoul's latitude
  var POLE_ALT = 7.0,   // 7 deg (12 until the user said "5도 더 아래로", 2026-12-09)
      LAT = POLE_ALT * RAD, CL = Math.cos(LAT), SL = Math.sin(LAT);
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
        // (no empty patch round the hero's star any more: it is very far, nearer stars lie in front of it — user 2026-12-09 "용사의 별 근처에는 별이 왜 없어")
      }
      if (!v) continue;
      for (var c = 0; c < cons.length; c++) if (m < 4.0 && dot(v, cons[c].center) > Math.cos(cons[c].radius)) { m += 2.0; break; }
      var tk = u01(i, 9), col = tk < 0.14 ? [0.74, 0.84, 1.0] : tk < 0.70 ? [1.0, 0.98, 0.95] : tk < 0.90 ? [1.0, 0.91, 0.76] : [1.0, 0.79, 0.58];
      out.push({ v: v, m: m, col: col, tw: 400 + Math.floor(u01(i, 11) * 1200), ph: u01(i, 12) });
    }
    return out;
  }
  // extra small stars to fill the empty sky (user 2026-12-09 "빈 공간이 많으니까 작은 크기의 별 2배 더"): magnitudes 5.2-6.2, always
  // above the dark-sky threshold, so every one of them is seen; they are drawn at the smallest dot size
  function smallStars(n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var k = 200000 + i, z = 2 * u01(k, 2) - 1, ph = TWO_PI * u01(k, 3), r = Math.sqrt(1 - z * z), v = [r * Math.cos(ph), r * Math.sin(ph), z];
      // stars may lie near the hero's star too (user 2026-12-09)
      var tk = u01(k, 9), col = tk < 0.18 ? [0.78, 0.86, 1.0] : tk < 0.80 ? [1.0, 0.98, 0.95] : [1.0, 0.9, 0.78];
      out.push({ v: v, m: 5.2 + 1.0 * u01(k, 1), col: col, tw: 400 + Math.floor(u01(k, 11) * 1200), ph: u01(k, 12) });
    }
    return out;
  }
  function catalog(n) {
    var cs = constellationStars(), bg = backgroundStars(n).concat(smallStars(N_SMALL));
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

  // ---- shooting stars (user 2026-12-10 "밤하늘에 별똥별이 떨어지는거"). No random numbers: the real clock is cut into 5 s slots
  // and each slot's integer hash decides whether one meteor falls in it, when, where on the screen and how. The rate follows
  // the real sky's yearly calendar: a sporadic base plus the three strong annual showers (peaks by solar longitude, as days
  // of the year: Quadrantids 3 Jan, Perseids 12-13 Aug, Geminids 14 Dec; widths from their activity profiles). 메인 결정: the
  // base rate (about one a minute) is a game rate, the real sporadic rate (a few an hour) would almost never be seen.
  var MET_SLOT = 10000, MET_BASE = 0.45;   // brave-maker village: one every 14-30 s (about 22 s): here a 10 s slot holds one with 0.45   // a long slow meteor about once a minute (user 2026-12-10: long and slow, from many directions, "소원을 빌 수 있게")
  var SHOWERS = [{ name: "Quadrantids", doy: 3.5, w: 0.6, k: 4.0 }, { name: "Perseids", doy: 224.5, w: 2.5, k: 3.0 }, { name: "Geminids", doy: 347.5, w: 2.0, k: 4.0 }];
  function dayOfYear(ms) { var d = new Date(ms + KST_H * 3600000), y0 = Date.UTC(d.getUTCFullYear(), 0, 1); return (ms + KST_H * 3600000 - y0) / DAY_MS; }
  function meteorRate(ms) {
    var doy = dayOfYear(ms), r = 1;
    SHOWERS.forEach(function (sh) { var x = Math.abs(doy - sh.doy); x = Math.min(x, Y - x); r += sh.k * Math.exp(-0.5 * (x / sh.w) * (x / sh.w)); });
    return Math.min(0.9, MET_BASE * r);
  }
  // the meteor of one slot, or null. Screen coordinates: x -1..1 (left..right), y 0..1 (middle..top of the frame)
  function meteorOf(slot) {
    var t0 = slot * MET_SLOT, h = function (k) { return u01(slot >>> 0, 300 + k); };
    if (h(0) >= meteorRate(t0)) return null;
    // the brave-maker village meteor (user 2026-12-10 "용사키우기 버전에 별똥별은 그냥 잘 만들었으면서"; .site/village.html drawSky), its random
    // numbers replaced by this slot's hash: 3.6 s, across the upper part of the sky being looked at, to the left or right (sgn),
    // sloping gently down (-0.3), a long tail
    var dur = 3600, sgn = h(3) < 0.5 ? 1 : -1;
    return { slot: slot, start: t0 + Math.floor((MET_SLOT - dur) * h(5)), dur: dur, sgn: sgn, side: (h(6) - 0.5) * 1600 - sgn * 2700, up: 1300 + h(7) * 900 };
  }
  function meteorsAt(ms) { var k = Math.floor(ms / MET_SLOT), m = meteorOf(k); return m && ms >= m.start && ms < m.start + m.dur ? [m] : []; }

  var LOGIC = {
    MET_SLOT: MET_SLOT, SHOWERS: SHOWERS, dayOfYear: dayOfYear, meteorRate: meteorRate, meteorOf: meteorOf, meteorsAt: meteorsAt,
    BIRTH_MS: BIRTH_MS, T0C: T0C, Y: Y, P_A: P_A, N_A: N_A, N_Y: N_Y, SEOUL: SEOUL, POLE_ALT: POLE_ALT, SAT: SAT, CONST: CONST, MW_G: MW_G, MW_C: MW_C,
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
  var N_SMALL = MOBILE ? 8000 : 16000;   // small stars filling the sky; 24000 was a bit too many (user 2026-12-09 "별 갯수 조금만 줄여줘")
  var N_BG = MOBILE ? 13500 : 21000,   // three times the stars (user 2026-12-09 "별의 갯수를 3배로")
      R_STAR = 700, R_MW = 720, R_SAT = 600, R_HERO = 690, HALO = 4.0;
  // display colours (user 2026-12-09 "위성 색을 핑크색 보라색으로"): A pink, B purple; the line wavelengths nm stay in SAT as data
  var SAT_COL = { A: [0.94, 0.97, 1.0], B: [0.05, 0.80, 0.50] }   /* the one behind white, the front one a fluorescent emerald (user 2026-12-09 "노란 계열이 아니고 형광 푸른 계열", "뒤에는 그냥 하얗게 유지, 에메랄드 빛 눈동자"); cream [0.95, 0.93, 0.72] / blue [0.42, 0.70, 1.0] just before */   /* the glowing leaves' two tones: pale cream top, blue underside (user 2026-12-09 "나무 잎의 빛나는 색이랑 비슷하게"); pink [1.0, 0.70, 0.86] / purple [0.76, 0.66, 1.0] before */;
  var SAT_LOOK_A = 0.85;   // the one behind a little smaller still (user 2026-12-09 "뒤에 위성 크기를 조금만 더 줄여주고"): 1.2 x 0.85 = 1.02 of its orbit size
  var SAT_LOOK_B = 1.0;   // the front one a little bigger (user 2026-12-09 "앞에 있는 위성의 크기를 조금 더 키우고")
  var SAT_LOOK = 1.2;   // both smaller again (user 2026-12-09 "위성의 크기를 둘 다 더 줄여줘"); 1.75 before   // drawn 1.75x their orbit size (5x, then 3.5x; user 2026-12-09 "크기 조금 줄여줘", then "2배 줄여줘")                                   // satellites drawn 5x their orbit size (user 2026-12-09: "위성 크기가 너무 작음, 동화 같은 느낌"); orbits, sizes and overlaps of the law unchanged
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
  // the shooting star: bright head, a tail that thins and fades; warm white like a real meteor's sodium/iron glow; night clouds hide it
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
    " vI = 2.2 * pow(0.8, aMag - 1.0) * vis * tw; vCol = aCol;   // brighter than before against the darker night (user 2026-12-09)",
    " if (vI > 0.004) vI *= 1.0 - domeCloud((modelMatrix * vec4(position, 1.0)).xyz);",
    " vS = floor(clamp(2.0 + (4.6 - aMag) * 0.9, 2.0, 6.0)) * uPx;   // whole pixels: dot stars",
    " gl_PointSize = vI > 0.004 ? vS : 0.0;",
    " gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
    "}"].join("\n");
  var STAR_F = [
    "varying vec3 vCol; varying float vI; varying float vS;",
    // dot stars (user 2026-12-09 "하늘 전체를 도트로"): a solid square; from 4 px up a plus-shaped pixel cross (corners cut)
    "void main(){ vec2 q = abs(gl_PointCoord * 2.0 - 1.0); float a = 1.0;",
    " if (vS >= 3.5 && q.x > 0.34 && q.y > 0.34) discard;",
    " gl_FragColor = vec4(vCol * min(vI, 1.6) * a, 1.0); }"].join("\n");
  var HERO_V = [
    CLOUD, "uniform float uVis, uPx, uSize;", "varying float vV;",
    "void main(){ vV = uVis; if (vV > 0.003) vV *= 1.0 - domeCloud((modelMatrix * vec4(position, 1.0)).xyz);",
    " gl_PointSize = vV > 0.003 ? uSize * uPx : 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"].join("\n");
  // the hero's star as a sparkle built of blocks (user 2026-12-09 "반짝이는 형태의 블록으로"): 21 x 21 square blocks, each with a
  // lit top-left edge and a darker bottom-right edge; a 3 x 3 core, long vertical and horizontal arms, short diagonals; the
  // arms grow and shrink by one block now and then (the sparkle). The smooth photo-like star is kept in backup/night_link.pre_heroblock_20261209.js
  var HERO_F = [
    "uniform float uT; varying float vV;",
    "void main(){ vec2 P = (gl_PointCoord * 2.0 - 1.0) * 30.5; vec2 g = floor(P + 0.5), fq = P + 0.5 - g; float ax = abs(g.x), ay = abs(g.y), v = 0.0;",
    " float ph = 0.5 + 0.5 * sin(6.2831853 * 600.0 * uT / 4096.0), L = 10.0 + floor(ph * 3.99);",          // arm length 10..13 dots: rays half as long (user 2026-12-09 "빛의 길이를 2배로 줄여줘"); 21..27 before
    " if (ax + ay <= 2.0 && ax <= 1.0 && ay <= 1.0) v = (ax + ay < 0.5) ? 2.4 : (ax + ay < 1.5) ? 1.6 : 0.9;",   // high-resolution pixels (user 2026-12-09 "고화질 픽셀로"): 61 x 61 dots in the same size (41 before; user 2026-12-09 "조금 더 줄여줘")   // a smaller core: one bright block and its four neighbours (user 2026-12-09 "중심점 조금만 더 줄여줘")                                        // the core
    " else if (ax == 0.0 && ay <= L) v = 1.7 - 1.4 * (ay - 2.0) / max(L - 2.0, 1.0);",                     // vertical arm
    " else if (ay == 0.0 && ax <= L - 2.0) v = 1.6 - 1.3 * (ax - 2.0) / max(L - 4.0, 1.0);",               // horizontal arm
    " else if (ax == 1.0 && ay <= 3.0 || ay == 1.0 && ax <= 3.0) v = 0.45 - 0.1 * (max(ax, ay) - 2.0);",                               // the arms are wider at the root
    " else if (ax == ay && ax <= 6.0) v = 0.6 - 0.09 * (ax - 1.0);",                                       // short diagonals
    " if (v <= 0.0) discard;",
    " float bev = 1.0;",          // block edges (y of gl_PointCoord runs downward)
    " float tw = 0.92 + 0.08 * ph;",
    " vec3 c = mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.97, 0.9), clamp(v - 1.0, 0.0, 1.0)) * v * bev * tw * vV;",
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
    "uniform vec3 uSunB, uGlow; uniform float uLitK, uDayK, uSeed, uPx, uT, uDark, uCloud; varying vec2 vQ; varying vec3 vW;",
    "float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21) + uSeed); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
    "float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }",
    // drawn in dots of the hero star's size (user 2026-12-09 "위성은 용사의 별 픽셀 크기로 줄여서 도트로"): the screen is cut into
    // squares of 120 / 61 px (the hero star's dot) and each square takes the ball's value at its centre; shading in 4 steps
    // dots of 1.5 px: a little finer than the hero star's 2 px dot (user 2026-12-09, after the earth-like try: "모양이 이상하다, 여기서 픽셀을 조금만 더 작게")
    "void main(){ float D = 1.5 * uPx; vec2 dq = (floor(gl_FragCoord.xy / D) + 0.5) * D - gl_FragCoord.xy;",
    " vec2 Q = vQ + dFdx(vQ) * dq.x + dFdy(vQ) * dq.y; float r = length(Q), aa = 0.0; float disc = step(r, 1.0); vec3 col = vec3(0.0);",
    " if (r < 1.0) { float z = sqrt(max(0.0, 1.0 - r * r)); vec3 n = vec3(Q, z);",
    "  float lam = max(dot(normalize(mix(vec3(-0.5, 0.55, 0.67), vec3(0.0, 0.0, 1.0), uDark)), n), 0.0), L = 0.62 + 0.38 * floor(lam * 4.0 + 0.5) / 4.0;",
    "  vec2 gc = floor(Q * 16.0); float fl = floor(gc.x * 0.5 + uT * 0.75);",
    "  float gA = h2(vec2(gc.y, fl) * 0.37), gB = h2(vec2(gc.y + 7.0, fl + 3.0) * 0.53);",
    "  float glint = step(0.90, gA) * (0.6 + 0.4 * sin(6.2831853 * (uT * 0.34 + gB)));",
    "  col = uGlow * 0.80 * L * (1.0 + 0.9 * max(glint, 0.0));",
    "  float cd = length((Q - vec2(-0.40, 0.42)) * vec2(1.0, 1.7)) + 0.10 * (n2(Q * 7.0) - 0.5), cm = (1.0 - step(0.32, cd)) * uCloud;",
    "  float fl2 = pow(max(0.0, sin(uT * 0.70)), 14.0) + pow(max(0.0, sin(uT * 0.31 + 1.7)), 22.0);",
    "  col = mix(col, vec3(1.0) * (0.8 + 1.2 * fl2), cm);",   // a white cloud on the green planet's upper left that catches the light and flashes now and then, the eye's highlight (user 2026-12-09 "흰색 빛이 상단 왼쪽에 가끔 반짝", "행성으로 봤을 때는 저 부분에 구름")
    "  }",   // the eye: no pupil, no rings, no catchlight (user 2026-12-09 "동공은 없어도 괜찮아", "눈동자 색상만 바꾸는데"): the front satellite keeps its own look and only its colour is the emerald   // the eclipse (user 2026-12-09 "보라색을 어둡게 해서 눈알 모양"): near the triple overlap the purple satellite turns dark, the pupil on the pink one, with a catchlight   // glints that run sideways across the face (user 2026-12-09 "위아래 말고 가로로 흐르게"; 5x slower, "흐르는 속도는 5배 느리게"; twinkle 5x slower too, "반짝임의 박자도 5배 느리게"; flow then 1.5x faster, "흐르는 속도만 1.5배 빠르게") and twinkle, like the flowing water (user 2026-12-09 "흐르는 물 표현한 것처럼 빛나는 효과")
    " float halo = 0.0;",   // no glow round it at all (user 2026-12-09 "위성은 빛은 영향이 없이")   // a thin glow round the disc only: the old 2.4 fall-off over the 5x drawn size lit the whole night sky (user 2026-12-09 "밤인데 왜 이렇게 밝아")
    " float cl = 1.0 - domeCloud(vW);",                                                          // night clouds pass in front of it
    " gl_FragColor = vec4((col * disc + uGlow * halo) * cl, disc * (1.0 - uDayK) * cl); }"].join("\n");   // premultiplied: at night the disc hides what lies behind

  // the hero's star's halo at the eclipse (user 2026-12-09 "개기일식 같은 느낌인데 ... 이때만 새롭게 이펙팅", "용사의 별의 후광 효과"):
  // the star is a point and the discs are large, so covering alone shows nothing; near the triple overlap a corona of the star
  // grows round the pink disc. q is in units of the pink disc's drawn radius, centred on the hero's star; drawn under the
  // satellites, so the disc hides its middle and an off-centre disc leaves a brighter side (the diamond ring). Colours: the
  // spec's overlap palette (07_CELESTIAL: magenta / pink / purple / cyan). Same 1.5 px dots as the satellites.
  var COR_K = 5.0;
  var COR_V = "uniform float uK; varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xy * uK; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  var COR_F = [
    CLOUD,
    "uniform float uE, uPx, uT; varying vec2 vQ; varying vec3 vW;",
    "float hc(float x){ return fract(sin(x * 127.1) * 43758.5453); }",
    "float nc(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hc(i), hc(i + 1.0), f); }",
    "void main(){ if (uE < 0.002) discard; float D = 1.5 * uPx; vec2 dq = (floor(gl_FragCoord.xy / D) + 0.5) * D - gl_FragCoord.xy;",
    " vec2 q = vQ + dFdx(vQ) * dq.x + dFdy(vQ) * dq.y; float p = length(q), th = atan(q.y, q.x) / 6.2831853 + 0.5;",
    " if (p > 5.0) discard; float o = max(p - 0.92, 0.0);",
    " float s = 0.55 * nc(th * 14.0 + uT * 0.02) + 0.45 * nc(th * 37.0 - uT * 0.035);",
    " float rim = exp(-o / 0.10), inner = exp(-o / 0.45), ray = exp(-o / (0.6 + 1.4 * s)) * (0.35 + 0.65 * s);",
    " float breath = 0.88 + 0.12 * sin(uT * 0.9);",
    " vec3 c = vec3(0.80, 0.88, 1.0) * (0.55 * rim + 0.18 * inner + 0.22 * ray);",   // the star's own pale blue-white, faint (user 2026-12-09 "너무 밝음, 색상도 말이 안 됨"); pink / magenta / purple and about 4x brighter before
    " c *= smoothstep(5.0, 3.5, p) * uE * breath * (1.0 - domeCloud(vW));",
    " gl_FragColor = vec4(c, 1.0); }"].join("\n");
  // eclipse strength: both satellites within 3 of their radii of the hero's star, full when both lie on it
  function eclipseK(c) { var e = 1; ["A", "B"].forEach(function (k) { var x = c[k].sepDeg / (c[k].r / RAD), t = Math.max(0, Math.min(1, (3 - x) / 2)); e *= t * t * (3 - 2 * t); }); return e; }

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
    var HU = Object.assign({ uVis: { value: 0 }, uPx: { value: 1 }, uSize: { value: 120 }, uT: U.uT }, CU);   // smaller blocks for the block star (user 2026-12-09 "픽셀의 크기를 줄여"); 120 before
    var hero = new T.Points(hg, addMat(HU, HERO_V, HERO_F));
    // the satellites: a disc lit by the real sun on a camera-facing square, premultiplied blend so that at night it covers
    function satMesh(key, seed) {
      var u = Object.assign({ uSunB: { value: new T.Vector3(0, 0, 1) }, uGlow: { value: new T.Vector3().fromArray(SAT_COL[key]) }, uLitK: { value: 1 }, uDayK: { value: 0 }, uSeed: { value: seed }, uHalo: { value: HALO }, uT: U.uT, uPx: U.uPx, uDark: { value: 0 }, uCloud: { value: key === "B" ? 1 : 0 } }, CU);
      return new T.Mesh(new T.PlaneGeometry(2, 2), addMat(u, SAT_V, SAT_F, { extensions: { derivatives: true }, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }));
    }
    var satB = satMesh("B", 0.37), satA = satMesh("A", 0.71);
    var CRU = Object.assign({ uK: { value: COR_K }, uE: { value: 0 }, uPx: U.uPx, uT: U.uT }, CU);
    var corona = new T.Mesh(new T.PlaneGeometry(2, 2), addMat(CRU, COR_V, COR_F, { extensions: { derivatives: true } }));
    // the shooting star: one camera-facing ribbon (tail -> head), its four corners set every frame
    var meteor = new T.Line(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(6), 3)), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
    var mhg = new T.BufferGeometry(); mhg.setAttribute("position", new T.BufferAttribute(new Float32Array(3), 3));
    var meteorHead = new T.Points(mhg, new T.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false })); meteor.visible = meteorHead.visible = false;
    meteorHead.renderOrder = -8.839; meteorHead.frustumCulled = false; meteorHead.matrixAutoUpdate = false; scene.add(meteorHead);
    var objs = [mw, stars, hero, meteor, corona, satA, satB], order = [-8.96, -8.9, -8.85, -8.84, -8.83, -8.81, -8.8];   // B over A (B nearer): at the yearly triple B shows on A's face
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
    // night clouds almost none (user 2026-12-09): the weather's cloud amount is kept and scaled down by the night's depth
    var cloudBase = Sky.uniforms && Sky.uniforms.uCloudAmt ? Sky.uniforms.uCloudAmt.value : 0, nightK = 0, origSetCloud = Sky.setCloud;
    function cloudNow() { if (Sky.uniforms && Sky.uniforms.uCloudAmt) Sky.uniforms.uCloudAmt.value = cloudBase * (1 - 0.95 * nightK); }
    if (origSetCloud) Sky.setCloud = function (a) { origSetCloud.call(this, a); cloudBase = this.uniforms.uCloudAmt.value; cloudNow(); };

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
      CU.uNightCl.value = 1 - dayK; nightK = 1 - dayK; cloudNow();                                                  // the scene dome's clouds are what shows at night
      [[satA, c.A], [satB, c.B]].forEach(function (p) { var m = p[0].material.uniforms; m.uDayK.value = dayK; m.uLitK.value = p[1].lit; });
      var ek = eclipseK(c); c.eclipse = ek; CRU.uE.value = ek * (1 - dayK); corona.visible = CRU.uE.value > 0.002; satB.material.uniforms.uDark.value = ek; satA.material.uniforms.uDark.value = ek;   // at the eclipse the light comes from straight behind the viewer: no skewed side (user 2026-12-09 "광원이 틀어져 있음")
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
      // shown lower in the sky where the usual view sees them (user 2026-12-09 "천장에 하니까 파악이 안 돼"): above the horizon the
      // altitude above the hero's star height is squeezed linearly (zenith -> 40 deg), azimuth kept; the orbit law itself is unchanged
      var hz = Math.sqrt(v[0] * v[0] + v[2] * v[2]) || 1e-9, alt = Math.atan2(v[1], hz);
      // below the hero's star height the altitude is kept as it is, so the satellites still cover the star exactly at the overlaps
      if (alt > POLE_ALT * RAD) { var a2 = (POLE_ALT + (alt / RAD - POLE_ALT) * (40 - POLE_ALT) / (90 - POLE_ALT)) * RAD, ch = Math.cos(a2) / hz; vD.set(v[0] * ch, Math.sin(a2), v[2] * ch); } else vD.fromArray(v);
      vR.crossVectors(vD, ups); if (vR.lengthSq() < 1e-8) vR.set(1, 0, 0); vR.normalize(); vU.crossVectors(vR, vD);
      var s = R_SAT * Math.tan(Math.min(ang * SAT_LOOK, 0.6)) * HALO, p = cam.position, e = o.matrixWorld.elements;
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
      billboard(satA, cur.A.v, cur.A.r * SAT_LOOK_A, cam, cur.sun); billboard(satB, cur.B.v, cur.B.r * SAT_LOOK_B, cam, cur.sun);
      if (corona.visible) { var hz2 = cur.hero, cs = R_SAT * Math.tan(Math.min(cur.A.r * SAT_LOOK_A * SAT_LOOK, 0.6)) * COR_K, ce = corona.matrixWorld.elements;
        vD.fromArray(hz2); vR.crossVectors(vD, ups).normalize(); vU.crossVectors(vR, vD);
        ce[0] = vR.x * cs; ce[1] = vR.y * cs; ce[2] = vR.z * cs; ce[3] = 0; ce[4] = vU.x * cs; ce[5] = vU.y * cs; ce[6] = vU.z * cs; ce[7] = 0;
        ce[8] = -vD.x * cs; ce[9] = -vD.y * cs; ce[10] = -vD.z * cs; ce[11] = 0; ce[12] = p.x + vD.x * R_SAT * 1.001; ce[13] = p.y + vD.y * R_SAT * 1.001; ce[14] = p.z + vD.z * R_SAT * 1.001; ce[15] = 1; corona.matrix.copy(corona.matrixWorld); }
    }
    // the shooting star of this moment (meteorsAt: the real clock, also while the admin holds the sky at a fixed hour), placed on the screen where the camera looked when it began
    var mShift = 0, mCache = { slot: -1 }, mS = new T.Vector3(), mE = new T.Vector3(), mH = new T.Vector3(), mT = new T.Vector3(), mW = new T.Vector3(), mF = new T.Vector3();
    function meteorFrame(cam) {
      var ms = ctx.clock() + mShift, list = meteorsAt(ms), vis = cur ? cur.gate * (1 - Math.max(0, Math.min(1, (cur.sunEl + 8) / 8))) : 0;
      vis *= 1 - 0.9 * Math.max(0, Math.min(1, CU.uCloudAmt.value || 0));
      if (!list.length || vis < 0.02) { meteor.visible = meteorHead.visible = false; return; }
      var m = list[0];
      if (mCache.slot !== m.slot) {   // brave-maker: from = camera + forward 9000 + right (side) + up (up); dir = right * sgn + up * -0.3
        cam.getWorldDirection(mF); vR.crossVectors(mF, ups).normalize(); vU.crossVectors(vR, mF);
        mCache.slot = m.slot; mCache.F = mF.clone().multiplyScalar(9000).addScaledVector(vR, m.side).addScaledVector(vU, m.up).toArray();
        mCache.D = vR.clone().multiplyScalar(m.sgn).addScaledVector(vU, -0.3).normalize().toArray();
      }
      mS.fromArray(mCache.F); mE.fromArray(mCache.D);
      var q = (ms - m.start) / m.dur, R = 650 / 9000, p = cam.position, arr = meteor.geometry.attributes.position.array;
      mH.copy(mS).addScaledVector(mE, q * 5600).multiplyScalar(R); mT.copy(mS).addScaledVector(mE, Math.max(0, q * 5600 - 2600 * Math.min(1, q * 2.5))).multiplyScalar(R);   // a long tail, slowly across the sky
      arr[0] = mH.x + p.x; arr[1] = mH.y + p.y; arr[2] = mH.z + p.z; arr[3] = mT.x + p.x; arr[4] = mT.y + p.y; arr[5] = mT.z + p.z; meteor.geometry.attributes.position.needsUpdate = true;
      var op = vis * Math.min(1, Math.sin(Math.PI * q) * 2.2); meteor.material.opacity = op;
      var ha = mhg.attributes.position.array; ha[0] = arr[0]; ha[1] = arr[1]; ha[2] = arr[2]; mhg.attributes.position.needsUpdate = true; meteorHead.material.opacity = op; meteorHead.material.size = 2 * px();
      meteor.visible = meteorHead.visible = true;
    }
    objs.forEach(function (o) { o.onBeforeRender = frame; });
    stars.onBeforeRender = function (r, s, cam) { frame(r, s, cam); try { meteorFrame(cam); } catch (er) { meteor.visible = meteorHead.visible = false; meteor.userData.err = String(er && er.message || er); } };
    refresh();
    var A = cur.A, B = cur.B, aa = altAz(A.v), ba = altAz(B.v), nx = new Date(cur.nextOverlap.ms);
    ctx.log("world", "밤하늘 연결: 별 " + n + "개(별자리 " + CONST.length + "종), 용사의 별 = 하늘의 극(고도 " + POLE_ALT.toFixed(1) + "°, 북), 하늘 24시간 1회전 · 위성 A(CA3, 최대 " + SAT.A.D + "°) 고도 " + aa.alt.toFixed(1) + "° 지름 " + A.diameterDeg.toFixed(3) + "° 밝은 몫 " + A.lit.toFixed(2) +
      " · 위성 B(B1_30, " + SAT.B.D + "°) 고도 " + ba.alt.toFixed(1) + "° · 다음 겹침 " + nx.toISOString() + " · 태양 " + cur.sunEl.toFixed(1) + "° 한계 등급 " + (cur.gate > 0 ? cur.mLim.toFixed(1) : "낮"));
    root.DT_NIGHT_LINK.current = function () { return cur; };
    root.DT_NIGHT_LINK.debug = { meteorShift: function (v) { mShift = +v || 0; }, objects: { meteor: meteor, mw: mw, stars: stars, hero: hero, corona: corona, satA: satA, satB: satB }, camera: function () { return camLast; } };
    return { stars: n, hero: altAz(cur.hero), A: { altAz: aa, diameterDeg: A.diameterDeg, lit: A.lit, sepDeg: A.sepDeg }, B: { altAz: ba, diameterDeg: B.diameterDeg, lit: B.lit, sepDeg: B.sepDeg }, nextOverlapMs: cur.nextOverlap.ms, sunEl: cur.sunEl };
  }

  root.DT_NIGHT_LINK = { apply: apply, logic: LOGIC, current: function () { return null; } };
})(typeof window !== "undefined" ? window : null);
