/* 꿈의 나무 v6 — 하와(제작 호칭) 시안 · 복셀 조형 + 뼈대 + 표정 (2026-12-23)
   사용자: "캐릭터 디자인은 다시해야해" → "네가 시안을 만들어 봐" · 인상 = "어린아이". 사용자가 c(구름머리 아이)를 골랐다(2026-12-23). 세부는 나중에 다듬는다.
   세 시안(a · b · c)은 머리 · 옷 · 색만 다르고 뼈대 · 표정 · 움직임은 같다. 고른 뒤에 다듬는다(지금은 확정 디자인이 아니다).
   세계 장면(iframe) 안에서 읽힌다: 그 창의 THREE 를 쓴다. 무작위 없음(정해진 난수만).
     var h = DT_HAWA.build(THREE, "a"); scene.add(h.root); h.ctl.… = …; h.update(dt, t);
   좌표: 1 = 복셀 한 칸, root.scale = U(0.03125). 앞 = +z, 하와의 왼쪽 = +x, 발바닥 = y 0. 키 약 34칸(1.08). */
(function (root) {
  "use strict";
  var U = 0.03125, TAU = Math.PI * 2, LIT = 0.66;   // LIT: 이 세계의 낮 햇빛(1.56)에서 살결 · 흰옷이 하얗게 날아가지 않게 낮춘 몫(화면으로 맞춘 값)
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function h3(x, y, z) { var n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  function rngOf(s) { s = s >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ---------- 조형 ---------- */
  function ell(cx, cy, cz, rx, ry, rz, p) { p = p || 2; return function (x, y, z) { return Math.pow(Math.abs(x - cx) / rx, p) + Math.pow(Math.abs(y - cy) / ry, p) + Math.pow(Math.abs(z - cz) / rz, p) <= 1; }; }
  function cone(y0, y1, r0, r1, kz, cz) { kz = kz || 1; cz = cz || 0; return function (x, y, z) { if (y < y0 || y > y1) return false; var r = lerp(r0, r1, (y - y0) / (y1 - y0)); return Math.hypot(x, (z - cz) / kz) <= r; }; }
  function cap(ax, ay, az, bx, by, bz, r0, r1) { var dx = bx - ax, dy = by - ay, dz = bz - az, L = dx * dx + dy * dy + dz * dz || 1; return function (x, y, z) { var t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / L, 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) <= lerp(r0, r1, t); }; }
  /* list: [모양, 색함수|null(깎기)] 차례대로 덮는다. 색함수(x, y, z, i, j, k) → 0xRRGGBB */
  function sculpt(T, B, list) {
    var x0 = B[0], y0 = B[1], z0 = B[2], nx = B[3] - x0, ny = B[4] - y0, nz = B[5] - z0, N = nx * ny * nz, G = new Int32Array(N).fill(-1), i, j, k, s;
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      var x = x0 + i + 0.5, y = y0 + j + 0.5, z = z0 + k + 0.5, c = -1;
      for (s = 0; s < list.length; s++) if (list[s][0](x, y, z)) c = list[s][1] ? list[s][1](x, y, z, i, j, k) : -1;
      G[i + nx * (j + ny * k)] = c;
    }
    function occ(a, b, c) { return a >= 0 && b >= 0 && c >= 0 && a < nx && b < ny && c < nz && G[a + nx * (b + ny * c)] >= 0; }
    var P = [], NN = [], C = [], I = [], col = new T.Color(), D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      var g = G[i + nx * (j + ny * k)]; if (g < 0) continue;
      var open = false; for (s = 0; s < 6; s++) if (!occ(i + D[s][0], j + D[s][1], k + D[s][2])) open = true; if (!open) continue;
      /* 둥근 명암: 칸마다 둘레의 빈칸 쪽을 향하는 법선 하나(기존 인형과 같은 방식). 면의 법선과 섞는다 */
      var gx = 0, gy = 0, gz = 0;
      for (var dk = -2; dk <= 2; dk++) for (var dj = -2; dj <= 2; dj++) for (var di = -2; di <= 2; di++) { if ((!di && !dj && !dk) || occ(i + di, j + dj, k + dk)) continue; var w = 1 / (di * di + dj * dj + dk * dk); gx += di * w; gy += dj * w; gz += dk * w; }
      if (gy < 0) gy *= 0.35; var gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
      col.setHex(g).convertSRGBToLinear();
      for (s = 0; s < 6; s++) {
        var d = D[s]; if (occ(i + d[0], j + d[1], k + d[2])) continue;
        var ax = s >> 1, u = (ax + 1) % 3, v = (ax + 2) % 3, sg = d[ax], base = P.length / 3, ao = [], mx = d[0] * 0.3 + gx * 0.7, my = d[1] * 0.3 + gy * 0.7, mz = d[2] * 0.3 + gz * 0.7, ml = Math.hypot(mx, my, mz) || 1;
        for (var q = 0; q < 4; q++) {
          var su = q === 1 || q === 2 ? 1 : -1, sv = q >= 2 ? 1 : -1, pt = [x0 + i + 0.5, y0 + j + 0.5, z0 + k + 0.5], a = [i, j, k], b, e; a[ax] += sg; b = a.slice(); e = a.slice(); var f = a.slice();
          pt[ax] += 0.5 * sg; pt[u] += 0.5 * su; pt[v] += 0.5 * sv; b[u] += su; e[v] += sv; f[u] += su; f[v] += sv;
          var o1 = occ(b[0], b[1], b[2]), o2 = occ(e[0], e[1], e[2]), o3 = occ(f[0], f[1], f[2]), n = o1 && o2 ? 0 : 3 - (o1 ? 1 : 0) - (o2 ? 1 : 0) - (o3 ? 1 : 0), m = 1 - 0.085 * (3 - n); ao.push(n);
          P.push(pt[0], pt[1], pt[2]); NN.push(mx / ml, my / ml, mz / ml); C.push(col.r * m, col.g * m, col.b * m);
        }
        var flip = ao[0] + ao[2] < ao[1] + ao[3], t = sg > 0 ? (flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]) : (flip ? [1, 3, 2, 1, 0, 3] : [0, 2, 1, 0, 3, 2]);
        for (q = 0; q < 6; q++) I.push(base + t[q]);
      }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute("normal", new T.BufferAttribute(new Float32Array(NN), 3)); geo.setAttribute("color", new T.BufferAttribute(new Float32Array(C), 3)); geo.setIndex(I); geo.computeBoundingSphere();
    return geo;
  }
  /* 색: 어두운 → 밝은 단계에서 고른다(자리마다 정해진 작은 흔들림) */
  function ramp(R, f, jit) { return function (x, y, z, i, j, k) { var v = f(x, y, z) + (h3(i + 7, j + 3, k + 11) - 0.5) * (jit === undefined ? 0.5 : jit); return R[clamp(Math.round(v * (R.length - 1)), 0, R.length - 1)]; }; }
  function flat(R) { return ramp(R, function () { return 0.55; }, 0.9); }

  /* ---------- 시안 ---------- */
  var SKIN = [0xf0ae8c, 0xf6bc9a, 0xfac7a8, 0xfcd0b4];
  var DESIGNS = {
    a: { name: "들풀 아이", note: "밤색 단발 · 크림빛 홑옷 · 맨발", eye: [0x3a1d16, 0x6b3a24, 0xb8743f],
         hair: [0x56301f, 0x6a3d27, 0x7d4a30, 0x935b3c, 0xad7350], cloth: [0xe9dcc0, 0xf3e8d0, 0xfbf3e0, 0xfffaee], trim: [0x7fae62, 0x93c074, 0xa6cf87] },
    b: { name: "초록 망토 아이", note: "짙은 갈래머리 · 쑥색 망토 · 귀리빛 치마", eye: [0x24201f, 0x4a3a30, 0x8f7350],
         hair: [0x33201d, 0x442b25, 0x56372d, 0x6b4638, 0x835947], cloth: [0xd9c3a0, 0xe5d2b2, 0xefdfc4, 0xf6ead3], trim: [0x5d8a63, 0x6f9d72, 0x83b083, 0x9ac299] },
    c: { name: "구름머리 아이", note: "꿀빛 곱슬머리 · 살구색 큰 스웨터", eye: [0x33241f, 0x5a4636, 0x7fa06b],
         hair: [0xc98f4f, 0xd9a262, 0xe8b678, 0xf3c98f, 0xfbdba9], cloth: [0xe79a7e, 0xf0ab8e, 0xf7bb9f, 0xfccab1], trim: [0x8a7a5e, 0x9d8c6d, 0xb09e7d] }
  };
  /* 머리(좌표: 목이 0, 턱 0 ~ 정수리 14). 얼굴 앞면은 z = 6 에서 평평하게 자른다(표정을 얹는 자리) */
  function headGeo(T, id, D) {
    var H = D.hair, L = [], skull = ell(0, 7, 0, 7.4, 7.1, 6.8, 2.6), skin = ramp(SKIN, function (x, y) { return 0.62 + (y - 6) * 0.02; }, 0.35);
    var strand = function (n, gloss) { return ramp(H, function (x, y, z) { var a = Math.atan2(x, z), v = 0.42 + 0.17 * Math.sin(a * n + y * 0.18) + 0.1 * Math.sin(a * n * 2.3 + 1.7); v += gloss * Math.exp(-Math.pow((y - 11.6 - 0.5 * Math.cos(a * 3)) / 1.3, 2)); return v + (y - 6) * 0.012; }, 0.22); };
    L.push([function (x, y, z) { return skull(x, y, z) && z < 6; }, skin]);
    L.push([ell(-7.2, 5.2, -0.3, 1.1, 1.6, 1.3), skin], [ell(7.2, 5.2, -0.3, 1.1, 1.6, 1.3), skin]);      // 귀
    var front = function (x, y, z, edge) { return z > 1.6 && Math.abs(x) < 6.9 - Math.max(0, 1.6 - (z - 1.6)) * 0.25 && y < edge(x); };
    if (id === "a") {
      var sh = ell(0, 7.7, -0.5, 8.7, 8.3, 8.2, 2.25), low = function (x, y, z) { var r = Math.hypot(x / 8.9, (z + 0.6) / 8.2); return y > 0.2 + 1.1 * smooth(-2, 5, z) + 0.7 * Math.abs(Math.sin(Math.atan2(x, z) * 5.5)) && y < 8 && r < 1 + (y < 2.6 ? 0.045 : 0) && r > 0.66; };
      var bang = function (x) { return 8.5 + 1.1 * Math.abs(Math.sin((x + 1.6) * 0.62)) - 0.05 * Math.abs(x); }, col = strand(9, 0.42);
      L.push([function (x, y, z) { return (sh(x, y, z) || low(x, y, z)) && !front(x, y, z, bang) && !(y < 7.7 && skull(x, y, z) && z > 1.2); }, col]);
      L.push([cap(0.6, 15.4, -0.6, 1.6, 17.6, -0.2, 0.95, 0.6), col], [cap(1.6, 17.5, -0.2, 3.2, 18.1, 0.2, 0.75, 0.45), col]);                          // 정수리의 까치머리
    } else if (id === "b") {
      var sb = ell(0, 7.6, -0.4, 8.3, 8.1, 7.8, 2.35), bb = function (x) { return 8.3 + 2.6 * Math.exp(-Math.pow((x - 0.8) / 2.1, 2)) - 0.035 * x * x; }, cb = strand(7, 0.34);
      L.push([function (x, y, z) { return sb(x, y, z) && y > 0.4 && !front(x, y, z, bb) && !(Math.abs(x - 0.6) < 0.55 && y > 13.6 && z > -4.5); }, cb]);
      L.push([function (x, y, z) { return Math.abs(Math.abs(x) - 7) < 1.05 && z > 0.6 && z < 3.4 && y > 1.8 && y < 8.5; }, cb]);                          // 귀 앞 옆머리
    } else {
      var balls = [], r = rngOf(77), n = 46; for (var q = 0; q < n; q++) { var yy = 1 - (q + 0.5) / n * 1.45, a = q * 2.39996, rr = Math.sqrt(Math.max(0, 1 - yy * yy)), X = Math.cos(a) * rr * 7.1, Z = Math.sin(a) * rr * 6.6 - 0.8, Y = 7.9 + yy * 7.2; if (Z > 2.6 && Y < 11.2 && Math.abs(X) < 6.4) continue; balls.push([X, Y, Z, 2.3 + r() * 0.8]); }
      var curl = function (x, y, z) { for (var b = 0; b < balls.length; b++) if (Math.hypot(x - balls[b][0], y - balls[b][1], z - balls[b][2]) < balls[b][3]) return true; return false; }, core = ell(0, 7.9, -0.8, 7.7, 7.6, 7.3, 2.2);
      var bc = function (x) { return 8.7 + 0.9 * Math.abs(Math.cos(x * 0.85)); }, cc = ramp(H, function (x, y, z) { var best = 9, m = 0; for (var b = 0; b < balls.length; b++) { var d = Math.hypot(x - balls[b][0], y - balls[b][1], z - balls[b][2]) / balls[b][3]; if (d < best) { best = d; m = (y - balls[b][1]) / balls[b][3]; } } return 0.5 + m * 0.42; }, 0.2);
      L.push([function (x, y, z) { return (curl(x, y, z) || core(x, y, z)) && y > 1.2 && !front(x, y, z, bc) && !(y < 7 && skull(x, y, z) && z > 1.2); }, cc]);
      [[-4.6, 10.6], [-1.7, 11.3], [1.5, 10.9], [4.4, 10.7]].forEach(function (p, m) { L.push([ell(p[0], p[1], 5.3, 1.9, 1.7, 2.1), cc]); });
    }
    return sculpt(T, [-12, -2, -12, 12, 20, 11], L);
  }
  function braidGeo(T, D) {
    var H = D.hair, L = [], c = ramp(H, function (x, y, z) { return 0.45 + 0.3 * Math.sin(y * 2.1 + x * 1.2); }, 0.25);
    for (var i = 0; i < 4; i++) L.push([ell(0, -1.4 - i * 2.2, 0, 1.95 - i * 0.12, 1.45, 1.75 - i * 0.1), c]);
    L.push([ell(0, -9.7, 0, 1.35, 0.75, 1.3), flat([0xe7a15f, 0xf0b476, 0xf6c68e])], [ell(0, -11.4, 0, 1.55, 1.6, 1.4), c]);
    return sculpt(T, [-3, -14, -3, 3, 1, 3], L);
  }
  function bodyGeos(T, id, D) {
    var C = D.cloth, K = D.trim, skin = flat(SKIN), fold = function (n) { return ramp(C, function (x, y, z) { return 0.6 + 0.24 * Math.sin(Math.atan2(x, z) * n) + y * 0.015; }, 0.3); }, o = {}, tr = flat(K);
    var neck = [cone(6.4, 9, 1.7, 1.7), skin];
    if (id === "a") {
      o.chest = sculpt(T, [-7, -3, -7, 7, 10, 7], [neck, [cone(-2.4, 7.2, 4.5, 3.1, 0.84), fold(6)], [cone(6.6, 7.6, 2.7, 2.4, 0.9), tr]]);
      o.hips = sculpt(T, [-9, -8, -9, 9, 5, 9], [[function (x, y, z) { return cone(-5.4, 3, 6.5, 4.2, 0.88)(x, y, z) && y > -5.2 + 0.5 * Math.sin(Math.atan2(x, z) * 7); }, fold(7)], [function (x, y, z) { return y < -4 && cone(-5.4, 3, 6.5, 4.2, 0.88)(x, y, z) && y > -5.2 + 0.5 * Math.sin(Math.atan2(x, z) * 7); }, tr]]);
      o.upper = sculpt(T, [-3, -5, -3, 3, 3, 3], [[cap(0, 0, 0, 0, -3.6, 0, 1.25, 1.15), skin], [cap(0, 0.3, 0, 0, -1.7, 0, 1.75, 2.0), fold(4)]]);
      o.fore = sculpt(T, [-3, -7, -3, 3, 2, 3], [[cap(0, 0, 0, 0, -3.4, 0, 1.15, 1.0), skin], [ell(0, -4.3, 0.1, 1.25, 1.35, 1.3), skin]]);
    } else if (id === "b") {
      var hem = function (x, z) { return -2.6 + 0.8 * Math.abs(Math.sin(Math.atan2(x, z) * 5)); }, pon = cone(-3.4, 7.6, 6.4, 2.6, 0.86);
      o.chest = sculpt(T, [-8, -5, -8, 8, 10, 8], [neck, [cone(-2.4, 7, 4.2, 3, 0.84), fold(5)],
        [function (x, y, z) { return pon(x, y, z) && y > hem(x, z); }, ramp(K, function (x, y, z) { return 0.62 + 0.2 * Math.sin(Math.atan2(x, z) * 8) + y * 0.02; }, 0.25)], [function (x, y, z) { return pon(x, y, z) && y > hem(x, z) && y < hem(x, z) + 1; }, flat([K[0], K[1]])],
        [cone(6.6, 8.3, 3.5, 3.0, 0.9), flat([K[1], K[2]])], [ell(0, 6, 3.2, 0.9, 0.9, 1.1), flat([0xa9733f, 0xbd8650])]]);
      o.hips = sculpt(T, [-9, -8, -9, 9, 5, 9], [[cone(-5.6, 3, 6.1, 4.1, 0.88), fold(8)], [function (x, y, z) { return y < -4.6 && cone(-5.6, 3, 6.1, 4.1, 0.88)(x, y, z); }, flat([0xc4a377, 0xcfb188])]]);
      o.upper = sculpt(T, [-3, -5, -3, 3, 3, 3], [[cap(0, 0, 0, 0, -3.6, 0, 1.5, 1.45), fold(4)]]);
      o.fore = sculpt(T, [-3, -7, -3, 3, 2, 3], [[ell(0, -4.2, 0.1, 1.25, 1.4, 1.3), skin], [cap(0, 0, 0, 0, -2.6, 0, 1.45, 1.6), fold(4)]]);
    } else {
      var knit = ramp(C, function (x, y, z) { return 0.55 + 0.18 * Math.sin(Math.atan2(x, z) * 14) + 0.1 * Math.sin(y * 3.1); }, 0.2), rib = flat([C[0], C[1]]);
      o.chest = sculpt(T, [-8, -5, -8, 8, 10, 8], [neck, [ell(0, 1.9, 0, 5.4, 6.4, 4.8, 2.7), knit], [cone(6.5, 8.2, 3.3, 3.0, 0.92), rib]]);
      o.hips = sculpt(T, [-9, -8, -9, 9, 5, 9], [[function (x, y, z) { return Math.hypot(Math.abs(x) - 1.9, z / 0.95) < 2.55 && y > -3.3 && y < 1; }, tr], [cone(-1.9, 3, 5.3, 5.2, 0.88), knit], [cone(-2.1, -0.9, 5.2, 5.4, 0.88), rib]]);
      o.upper = sculpt(T, [-3, -5, -3, 3, 3, 3], [[cap(0, 0.2, 0, 0, -3.6, 0, 1.9, 1.95), knit]]);
      o.fore = sculpt(T, [-3, -7, -3, 3, 2, 3], [[cap(0, 0, 0, 0, -2.7, 0, 1.95, 2.15), knit], [cone(-4.4, -3.4, 1.8, 1.8), flat([0xd8937a, 0xe2a288])]]);
      o.hand = [1, -1].map(function (s) { return handGeo(T, s); });
    }
    o.thigh = sculpt(T, [-3, -6, -3, 3, 2, 3], [[cap(0, 0, 0, 0, -3.6, 0, 1.65, 1.45), skin]]);
    o.shin = sculpt(T, [-3, -6, -3, 3, 2, 3], [[cap(0, 0, 0, 0, -3.6, 0, 1.45, 1.25), skin]]);
    o.foot = sculpt(T, [-3, -3, -3, 3, 1, 4], [[function (x, y, z) { return y > -1.7 && ell(0, -0.8, 0.7, 1.55, 1.5, 2.5, 2.4)(x, y, z); }, skin]]);   // 맨발
    return o;
  }

  /* 손: 몸의 1/3 칸짜리 복셀. 통통한 손등 + 길이가 다른 네 손가락 + 손가락 사이의 어두운 홈 + 몸 안쪽으로 난 엄지. 손끝은 -y, 손등은 +z. X = -3~3(손가락은 홀수 칸) */
  function handGeo(T, s) {
    var LEN = { 3: 2, 1: 3, "-1": 3, "-3": 2 }, BASE = 0xf2b392, LITE = 0xf8c4a6, TIP = 0xffcdb4, GAP = 0xcc8568, L = [];      // 검지 · 중지 · 약지 · 새끼(엄지 쪽부터)
    function at(f) { return function (x, y, z) { return f(Math.round(-s * (x - 0.5)), Math.round(-y - 0.5), Math.round(z - 0.5)); }; }      // u: 엄지 쪽이 +, v: 손목 0 → 손끝, w: 손바닥 -1 → 손등 1
    L.push([at(function (u, v, w) { return Math.abs(u) <= 3 && v >= -1 && v <= 3 && Math.abs(w) <= 1 && !(Math.abs(u) === 3 && (w === 1 || v < 1)); }), at(function (u, v, w) { return v === 3 && w === 1 && u % 2 ? LITE : BASE; })]);
    L.push([at(function (u, v, w) { if (v < 4 || w > 0 || Math.abs(u) > 3) return false; if (u % 2 === 0) return w === -1 && v < 4 + Math.min(LEN[u - 1], LEN[u + 1]) - 1; var n = v - 3; return n <= LEN[u] && w >= -1; }), at(function (u, v) { return u % 2 === 0 ? GAP : v - 3 >= LEN[u] ? TIP : v === 4 ? LITE : BASE; })]);
    L.push([at(function (u, v, w) { return w >= -1 && w <= 0 && (u === 4 && v >= 1 && v <= 4 || u === 5 && v >= 2 && v <= 5 && w === -1 || u === 5 && v >= 2 && v <= 4); }), at(function (u, v) { return v >= 5 ? TIP : u === 5 ? LITE : BASE; })]);
    return sculpt(T, [-6, -9, -2, 7, 2, 3], L);
  }

  /* ---------- 표정: 얼굴에만 얹는 촘촘한 도트(한 칸 = 5점). 60 × 45 ---------- */
  var FW = 60, FH = 45, FN = 1, CW = FW * FN;
  function Face(T, D) {
    var cv = document.createElement("canvas"); cv.width = CW; cv.height = FH * FN; var g = cv.getContext("2d"), im = g.createImageData(CW, FH * FN), px = im.data;
    var tex = new T.CanvasTexture(cv); tex.magFilter = T.NearestFilter; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; tex.encoding = T.sRGBEncoding;
    var geo = new T.PlaneGeometry(12, 9), mat = new T.MeshStandardMaterial({ map: tex, color: new T.Color(LIT, LIT, LIT), transparent: true, roughness: 1, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    var mesh = new T.Mesh(geo, mat); mesh.position.set(0, 5.5, 6.03); mesh.renderOrder = 2; mesh.castShadow = false; mesh.receiveShadow = true;
    function put(x, y, c, A) { if (A <= 0 || x < 0 || y < 0 || x >= CW || y >= FH * FN) return; var o = (x + CW * y) * 4, p = px[o + 3] / 255, q = A + p * (1 - A); px[o] = ((c >> 16) * A + px[o] * p * (1 - A)) / q; px[o + 1] = (((c >> 8) & 255) * A + px[o + 1] * p * (1 - A)) / q; px[o + 2] = ((c & 255) * A + px[o + 2] * p * (1 - A)) / q; px[o + 3] = q * 255; }
    function dot(x, y, c, a) { x = Math.round(x) * FN; y = Math.round(y) * FN; if (x < 0 || y < 0 || x >= CW || y >= FH * FN) return; for (var i = 0; i < FN; i++) for (var j = 0; j < FN; j++) put(x + i, y + j, c, a === undefined ? 1 : a); }
    /* 입: 눈과 같은 크기의 점으로 한 칸씩 찍은 그림. 다문 입 · 미소 · 말 · 놀람 · 웃음이 작은 단계로 이어진다. D 입술 선 · d 옅은 선 · I 입안 · T 혀 */
    var MC = { D: [0xa4584b, 1], d: [0xc98672, 0.75], I: [0x8c3d3e, 1], T: [0xf0958d, 1] }, MP = {
      s0: ["dDDDDd"], s1: ["d....d", ".DDDD."], s2: ["D......D", ".DDDDDD."], s3: ["D........D", ".DD....DD.", "...DDDD..."],
      t1: ["DDDDDD", ".DIID."], t2: ["DDDDDDDD", ".DITTID.", "..DDDD.."],
      o1: [".DD.", "DIID", ".DD."], o2: [".DDDD.", "DIIIID", "DIIIID", ".DDDD."],
      l1: ["D......D", "DDDDDDDD", ".DIIIID.", "..DDDD.."], l2: ["D........D", "DDDDDDDDDD", ".DIIIIIID.", ".DIITTIID.", "..DDDDDD.."], l3: ["D..........D", "DDDDDDDDDDDD", ".DIIIIIIIID.", ".DIIIIIIIID.", "..DITTTTID..", "...DDDDDD..."] };
    function mouthOf(sm, mo, la, tk) { return la > 0.7 ? "l3" : la > 0.4 ? "l2" : la > 0.12 ? "l1" : mo > 0.36 ? "o2" : mo > 0.12 ? "o1" : tk > 0.6 ? "t2" : tk > 0.24 ? "t1" : sm > 0.86 ? "s3" : sm > 0.6 ? "s2" : sm > 0.26 ? "s1" : "s0"; }
    function mouth(k) { var m = MP[k], y0 = k.charAt(0) === "o" ? 33 : k === "s0" || k.charAt(0) === "t" ? 35 : 34; m.forEach(function (r, y) { for (var x = 0; x < r.length; x++) { var c = MC[r.charAt(x)]; if (c) dot(30 - r.length / 2 + x, y0 + y, c[0], c[1]); } }); }
    var LASH = D.eye[0], IR = D.eye[1], IL = D.eye[2], sig = "";
    /* s: open(눈 뜬 정도 0~1.15) · joy(감은 웃는 눈 0/1) · gx, gy(시선 -3~3 점) · smile 0~1 · mo(놀라 벌린 입 0~1) · laugh(벌린 웃음 0~1) · brow(-1~1) · blush 0~1 */
    function draw(s) {
      var gx = Math.round(clamp(s.gx, -3, 3)), gy = Math.round(clamp(s.gy, -3, 3)), op = Math.round(clamp(s.open, 0, 1.15) * 17), sm = Math.round(clamp(s.smile, 0, 1) * 12), mk = mouthOf(clamp(s.smile, 0, 1), s.mo, s.laugh, s.talk), br = Math.round(clamp(s.brow, -1, 1) * 2), bl = Math.round(clamp(s.blush, 0, 1) * 5), jy = s.joy ? 1 : 0;
      var k = [gx, gy, op, sm, mk, br, bl, jy].join(); if (k === sig) return false; sig = k; px.fill(0);
      var e, x, y;
      for (e = 0; e < 2; e++) {
        var cx = e ? 44.5 : 14.5, cy = 21, sd = e ? 1 : -1;                                             // 화면 왼쪽 = 하와의 오른눈
        /* 볼 */
        for (y = -4; y <= 4; y++) for (x = -5; x <= 5; x++) if ((x * x) / 26 + (y * y) / 11 <= 1) dot(cx + sd * 4 + x, 33 + y, 0xff8d7e, (0.13 + 0.075 * bl) * (1 - 0.5 * ((x * x) / 26 + (y * y) / 11)));
        /* 눈썹 */
        for (x = -4; x <= 4; x++) dot(cx + x + sd * 0.5, 8 - br + Math.round(x * x * 0.09), D.hair[1], 0.8), Math.abs(x) < 4 && dot(cx + x + sd * 0.5, 9 - br + Math.round(x * x * 0.09), D.hair[1], 0.45);
        if (jy) { for (x = -6; x <= 6; x++) { y = 22 + Math.round(x * x * 0.13) - 3; dot(cx + x, y, LASH); dot(cx + x, y + 1, LASH); if (Math.abs(x) < 5) dot(cx + x, y + 2, LASH, 0.55); } continue; }
        if (op <= 2) { for (x = -6; x <= 6; x++) { y = 25 - Math.round(x * x * 0.06); dot(cx + x, y, LASH); dot(cx + x, y + 1, LASH, 0.75); } continue; }
        /* 눈: 흰자(살짝 크림) → 눈동자 → 반짝임 → 윗속눈썹. 웃으면 아래 눈꺼풀이 살짝 올라온다 */
        var top = cy + 8.5 - op, bot = cy + 8.5 - sm * 0.2, my = cy + 0.5, ry = 8.6, rx = 6.8;
        for (y = Math.ceil(top); y <= bot; y++) for (x = -7; x <= 7; x++) {
          var ey = (y - my) / (ry + Math.max(0, op - 17)), ex = x / rx; if (Math.pow(Math.abs(ex), 2.6) + Math.pow(Math.abs(ey), 2.6) > 1) continue;
          var ix = x - gx, iy = y - my - gy, iris = Math.pow(Math.abs(ix) / 5.4, 2.4) + Math.pow(Math.abs(iy) / 8.2, 2.4) <= 1, c = iy < -3.4 ? 0xe9d9d6 : 0xfffaf4;
          if (iris) { c = iy > 4.4 ? IL : iy > 0.8 ? IR : LASH; if (Math.abs(ix) < 2.3 && iy > -3 && iy < 3.2) c = LASH; }
          dot(cx + x, y, c);
        }
        var hx = cx + gx * 0.7 - 2, hy = Math.max(top + 1.5, my - 4.6 + gy * 0.7);
        for (y = 0; y < 4; y++) for (x = -1; x < 2; x++) if (!(y === 3 && x === 1) && hy + y < bot) dot(hx + x, hy + y, 0xffffff); if (my + 4 + gy < bot) { dot(cx + gx + 3, my + 3 + gy, 0xffffff, 0.9); dot(cx + gx + 2, my + 4 + gy, 0xffffff, 0.7); }
        for (x = -7; x <= 7; x++) { y = Math.max(top - 0.5, my - (ry + Math.max(0, op - 17)) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / 7.4, 2.6)), 1 / 2.6)); dot(cx + x, y, LASH); if (Math.abs(x) < 7) dot(cx + x, y - 1, LASH, 0.9); }
        dot(cx + sd * 8, my - 4 + (17 - op) * 0.6, LASH, 0.9);
      }
      /* 입 */
      mouth(mk);
      g.putImageData(im, 0, 0); tex.needsUpdate = true; return true;
    }
    return { mesh: mesh, draw: draw, canvas: cv };
  }

  /* ---------- 뼈대와 움직임 ---------- */
  function spring(s, to, w, dt) { var e = Math.exp(-w * dt), x = s[0] - to, c = s[1] + w * x; s[0] = to + (x + c * dt) * e; s[1] = (s[1] - c * w * dt) * e; return s[0]; }
  function build(T, id) {
    id = DESIGNS[id] ? id : "a"; var D = DESIGNS[id], B = bodyGeos(T, id, D), mat = new T.MeshStandardMaterial({ color: new T.Color(LIT, LIT, LIT), vertexColors: true, roughness: 0.95, metalness: 0 }), meshes = [];
    function node(par, x, y, z, geo, mir) { var n = new T.Group(); n.position.set(x, y, z); par.add(n); if (geo) { var m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; if (mir) m.scale.x = 1; n.add(m); meshes.push(m); } n.rotation.order = "YXZ"; return n; }
    var top = new T.Group(); top.scale.setScalar(U);
    var hips = node(top, 0, 8.6, 0, B.hips), chest = node(hips, 0, 2, 0, B.chest), head = node(chest, 0, 7.7, 0, headGeo(T, id, D)), face = Face(T, D); head.add(face.mesh);
    var leg = [1, -1].map(function (s) { var a = node(hips, 1.95 * s, -0.2, 0, B.thigh), b = node(a, 0, -3.6, 0, B.shin), c = node(b, 0, -3.3, 0, B.foot); return { a: a, b: b, c: c, s: s }; });
    var arm = [1, -1].map(function (s) { var a = node(chest, (id === "c" ? 4.7 : 3.9) * s, 5.6, 0, B.upper), b = node(a, 0, -3.6, 0, B.fore); if (B.hand) node(b, -0.17, -4, 0, B.hand[s > 0 ? 0 : 1]).scale.setScalar(0.34); return { a: a, b: b, s: s }; });
    var braid = id === "b" ? [1, -1].map(function (s) { var n = node(head, 7.1 * s, 2.6, -1.2, braidGeo(T, D)); n.userData.v = [[0, 0], [0, 0]]; return n; }) : [];
    var shTex = (function () { var c = document.createElement("canvas"); c.width = c.height = 64; var g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, "rgba(0,0,0,.55)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
    var blob = new T.Mesh(new T.PlaneGeometry(17, 15), new T.MeshBasicMaterial({ map: shTex, color: 0x24301c, transparent: true, opacity: 0.55, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.35; blob.renderOrder = 1; top.add(blob);
    /* 바깥에서 주는 값(ctl). look = 볼 곳(세계 좌표) · headLook = 고개가 볼 곳(눈보다 늦게 준다) · reach = 손을 뻗을 곳 */
    var ctl = { x: 0, y: 0, z: 0, yaw: 0, walk: 0, speed: 0.62, crouch: 0, lean: 0, look: null, headLook: null, roll: 0, reach: null, reachK: 0, wave: 0, clasp: 0, inhale: 0, bounce: 0, smile: 0.12, laugh: 0, mo: 0, brow: 0, blush: 0.2, joy: false, wide: 0, talk: 0, blink: true };      // talk: 말하는 남은 시간(초)
    var S = {}, R = rngOf(4021), ph = 0, bl = 1.6, blT = -1, wv = 0, headYaw = 0, headPitch = 0, face0 = { open: 1, joy: false, gx: 0, gy: 0, smile: 0, mo: 0, laugh: 0, talk: 0, brow: 0, blush: 0 }, tkT = 0;
    function sp(k, to, w, dt) { return spring(S[k] || (S[k] = [to, 0]), to, w, dt); }
    var V = new T.Vector3(), V2 = new T.Vector3(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), QI = new T.Quaternion(), DOWN = new T.Vector3(0, -1, 0), E = new T.Euler();
    function angles(p) { V.copy(p); chest.updateWorldMatrix(true, false); chest.worldToLocal(V); V.y -= 7.7 + 5.6; return [Math.atan2(V.x, V.z), -Math.atan2(V.y, Math.hypot(V.x, V.z))]; }
    function update(dt, t) {
      var c = ctl, w = sp("walk", c.walk, 7, dt), cr = sp("crouch", c.crouch, 4.6, dt), ln = sp("lean", c.lean, 4.5, dt), yaw, d = c.yaw - (S.yaw ? S.yaw[0] : c.yaw);
      if (S.yaw) { d = Math.atan2(Math.sin(d), Math.cos(d)); S.yaw[0] = c.yaw - d; } yaw = sp("yaw", c.yaw, 4.2, dt);
      ph = (ph + dt * (0.5 + 1.05 * w) * (w > 0.01 ? 1.35 : 0)) % 1; var a = ph * TAU, br = Math.sin(t * 1.9) * 0.5 + 0.5, inh = sp("inh", c.inhale, 6, dt), bo = sp("bo", c.bounce, 9, dt), hop = Math.abs(Math.sin(t * 8.4)) * bo;
      top.position.set(c.x, c.y, c.z); top.rotation.y = yaw;
      /* 앉기: 무릎을 꿇고 앉는다. 치마는 땅에 퍼진다(땅 아래로 내려간 칸은 가려진다) */
      hips.position.set(0, lerp(8.6, 3.7, cr) + Math.abs(Math.sin(a)) * 0.42 * w + hop * 1.1 - 0.25 * Math.sin(cr * Math.PI), -0.5 * cr); hips.rotation.set(0.1 * cr, Math.sin(a) * 0.07 * w, Math.cos(a) * 0.035 * w); hips.children[0].scale.set(1 + 0.1 * cr, 1, 1 + 0.12 * cr);
      chest.rotation.set(0.05 * w + 0.12 * cr + ln * 0.5 - inh * 0.09, -Math.sin(a) * 0.09 * w, 0); chest.children[0].scale.set(1 + 0.012 * br + 0.035 * inh, 1 + 0.008 * br + 0.03 * inh, 1 + 0.02 * br + 0.05 * inh);
      leg.forEach(function (L) { var sw = Math.sin(a + (L.s > 0 ? 0 : Math.PI)), kn = Math.max(0, Math.cos(a + (L.s > 0 ? 0 : Math.PI))); L.a.rotation.set(lerp(-sw * 0.55 * w, -1.22, cr), 0.12 * cr * L.s, 0); L.b.rotation.set(lerp(kn * 0.85 * w, 2.55, cr), 0, 0); L.c.rotation.set(lerp((sw * 0.35 - kn * 0.3) * w, 0.75, cr), 0, 0); });
      /* 시선: 눈 → 고개 → 몸 차례. 눈은 고개가 아직 못 간 몫을 채운다 */
      var hl = c.headLook || c.look, ty = 0, tp = 0.02, an; if (hl) { an = angles(hl); ty = clamp(an[0], -1.05, 1.05); tp = clamp(an[1], -0.55, 0.62); }
      headYaw = sp("hy", ty * 0.86, 5.2, dt); headPitch = sp("hp", tp * 0.8, 5.2, dt); var ro = sp("ro", c.roll, 4.5, dt);
      head.rotation.set(headPitch - inh * 0.06 + 0.012 * Math.sin(t * 1.9 + 0.6), headYaw, ro + 0.012 * Math.sin(t * 0.9)); head.position.y = 7.7 + 0.12 * br;
      var ex = 0, ey = 0; if (c.look) { an = angles(c.look); ex = clamp((an[0] - headYaw) * 6.5, -3, 3); ey = clamp((an[1] - headPitch) * 6.5, -3, 3); } ex = sp("ex", ex, 20, dt); ey = sp("ey", ey, 20, dt);
      /* 팔 */
      var rk = sp("reach", c.reach ? c.reachK : 0, 4.6, dt), wk = sp("wave", c.wave, 7, dt), ck = sp("clasp", c.clasp, 5, dt); wv += dt;
      arm.forEach(function (A) {
        var s = A.s, sw = Math.sin(a + (s > 0 ? Math.PI : 0)); E.set(lerp(-sw * 0.45 * w, -0.62, cr) - 0.75 * ck, 0, s * (0.16 + 0.03 * br + 0.07 * w) - s * 0.32 * ck); Q.setFromEuler(E); E.set(lerp(-0.18 - 0.2 * w, -0.72, cr) - 1.15 * ck, 0, -s * (0.2 * cr + 0.7 * ck)); Q2.setFromEuler(E);
        if (s < 0 && rk > 0.002 && c.reach) {                                                          // 오른손을 뻗는다: 어깨에서 두 마디로 닿기
          V.copy(c.reach); chest.updateWorldMatrix(true, false); chest.worldToLocal(V); V.sub(A.a.position); var L1 = 3.6, L2 = 4.5, dd = clamp(V.length(), 1.2, (L1 + L2) * 0.985), dir = V.normalize(), ca = (L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd), sa = Math.sqrt(Math.max(0, 1 - ca * ca)); V2.set(-0.5, -1, -0.25); V2.addScaledVector(dir, -V2.dot(dir)).normalize();
          var el = new T.Vector3().copy(dir).multiplyScalar(ca).addScaledVector(V2, sa), wr = new T.Vector3().copy(dir).multiplyScalar(dd).addScaledVector(el, -L1).normalize(), qa = new T.Quaternion().setFromUnitVectors(DOWN, el), qb = new T.Quaternion().setFromUnitVectors(DOWN, wr); QI.copy(qa).invert(); Q.slerp(qa, rk); Q2.slerp(QI.multiply(qb), rk);
        }
        if (s > 0 && wk > 0.002) { E.set(-0.6, 0, 2.0); Q.slerp(new T.Quaternion().setFromEuler(E), wk); E.set(0, 0, 0.5 + 0.42 * Math.sin(wv * 9.5)); Q2.slerp(new T.Quaternion().setFromEuler(E), wk); }   // 왼손(새싹 반대쪽)을 옆으로 들어 흔든다: 머리에 가리지 않게
        A.a.quaternion.copy(Q); A.b.quaternion.copy(Q2);
      });
      braid.forEach(function (n, i) { var s = i ? -1 : 1, v = n.userData.v, lag = clamp(-(S.hy[1]) * 0.12, -0.5, 0.5); n.rotation.set(spring(v[0], -headPitch * 0.85 - 0.05 - chest.rotation.x * 0.6 + 0.05 * Math.sin(t * 1.3 + i) + hop * 0.12, 6, dt), 0, spring(v[1], s * 0.1 + lag - ro, 6, dt)); });
      /* 표정 */
      if (blT < 0) { if ((bl -= dt) < 0 && c.blink) { blT = 0; bl = 2.2 + R() * 3.2; if (R() < 0.18) bl = 0.22; } } else if ((blT += dt) > 0.17) blT = -1;
      var lid = blT < 0 ? 1 : 1 - Math.sin(clamp(blT / 0.17, 0, 1) * Math.PI) * 1.05;
      face0.open = Math.min(lid, 1) * (1 + 0.12 * sp("wide", c.wide, 12, dt)) - 0.1 * (S.smile ? S.smile[0] : 0); var jo = sp("joy", c.joy ? 1 : 0, 16, dt); face0.joy = jo > 0.6; face0.open *= clamp(1.15 - jo * 1.7, 0, 1);      /* 웃는 눈은 감기면서 바뀐다 */
      if (c.talk > 0) { c.talk -= dt; tkT += dt; } var ta = c.talk > 0 ? Math.max(0, 0.42 + 0.4 * Math.sin(tkT * 19) + 0.3 * Math.sin(tkT * 7.3 + 1)) : 0; face0.talk = sp("talk", ta, 22, dt); face0.gx = ex; face0.gy = ey; face0.smile = sp("smile", c.smile, 4.6, dt); face0.laugh = sp("laugh", c.laugh, 7, dt); face0.mo = sp("mo", c.mo, 11, dt); face0.brow = sp("brow", c.brow, 9, dt); face0.blush = sp("blush", c.blush, 2.6, dt); face.draw(face0);
    }
    function snap() { S = {}; }
    function headPos(v) { head.updateWorldMatrix(true, false); return head.localToWorld((v || new T.Vector3()).set(0, 6, 6)); }
    function topPos(v) { head.updateWorldMatrix(true, false); return head.localToWorld((v || new T.Vector3()).set(0, 17, 0)); }
    var tris = 0; meshes.forEach(function (m) { tris += m.geometry.index.count / 3; });
    return { id: id, design: D, root: top, ctl: ctl, update: update, snap: snap, meshes: meshes, face: face, headPos: headPos, topPos: topPos, triangles: tris, dispose: function () { top.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); mat.dispose(); } };
  }
  root.DT_HAWA = { build: build, DESIGNS: DESIGNS, U: U, spring: spring, sculpt: sculpt };
})(window);
