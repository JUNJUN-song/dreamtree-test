/* 꿈의 나무 v6 — 도입 장면의 새싹(= 플레이어). 2026-12-23
   출생 정보가 들어오기 전의 임시 표현이다(v6 장면 02 기술 제안). 근원 · 스탯 · 성장 기록을 만들지 않는다. 진짜 나무가 설 자리(0, 0)에 선다.
   줄기 마디 넷과 잎 둘(잎마다 일곱 줄). 잎은 줄기에 붙은 쪽을 축으로 줄마다 조금씩 휘고, 스프링으로 제자리에 돌아온다. */
(function (root) {
  "use strict";
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function h2(x, y) { var n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  function build(T) {
    var C = 0.036, g = new T.Group(), box = new T.BoxGeometry(1, 1, 1), mats = {}, meshes = [];
    function mat(h) { if (mats[h]) return mats[h]; var c = new T.Color(h).convertSRGBToLinear().multiplyScalar(0.72); return (mats[h] = new T.MeshStandardMaterial({ color: c, roughness: 0.9, emissive: c, emissiveIntensity: 0.12 })); }   // 0.72: 낮 햇빛에서 하얗게 뜨지 않게
    function cube(par, x, y, z, sx, sy, sz, h) { var m = new T.Mesh(box, mat(h)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; par.add(m); meshes.push(m); return m; }
    var STEM = [0x5faa42, 0x68b449, 0x74bf50, 0x82ca58], LEAF = [0x5cb646, 0x6fc651, 0x86d65f, 0xa3e574], VEIN = 0xc4f08e;
    var GREEN = STEM.concat(LEAF, [VEIN, 0xb9ec84]), seg = [], par = g, i, k;
    for (i = 0; i < 4; i++) { var s = new T.Group(); s.position.y = i ? C * 2 : 0; par.add(s); cube(s, 0, C, 0, C * (i < 2 ? 1.35 : 1.1), C * 2, C * (i < 2 ? 1.35 : 1.1), STEM[i]); seg.push(s); par = s; }
    var tip = new T.Group(); tip.position.y = C * 2; par.add(tip); cube(tip, 0, C * 0.35, 0, C * 0.9, C * 0.8, C * 0.9, 0xb9ec84);
    var W = [1, 3, 5, 5, 5, 3, 1];
    var leaf = [1, -1].map(function (sd, li) {
      var rowP = tip, rows = []; for (k = 0; k < 7; k++) { var r = new T.Group(); r.position.x = k ? sd * C : sd * C * 0.35; rowP.add(r); for (var z = 0; z < W[k]; z++) { var zz = z - (W[k] - 1) / 2; cube(r, sd * C * 0.5, 0, zz * C, C, C * 0.62, C, zz === 0 && k < 6 ? VEIN : LEAF[clamp(Math.floor(h2(k + li * 9, z) * 2.2 + k * 0.25), 0, 3)]); } rows.push(r); rowP = r; }
      return { sd: sd, rows: rows, end: rowP, b: [0, 0], open: 0 };
    });
    /* 흙: 새싹이 나올 자리의 덩이들. 먼저 들썩이고, 새싹에 밀려 옆으로 구른다 */
    var soil = []; for (i = 0; i < 9; i++) { var a = i * 2.39996, r0 = 0.03 + 0.075 * Math.sqrt(i / 9), sz = 0.034 + 0.026 * h2(i, 5), m = new T.Mesh(box, mat([0xc79f6c, 0xb88c5a, 0xd6b17f][i % 3])); m.castShadow = m.receiveShadow = true; m.scale.setScalar(sz); g.add(m); soil.push({ m: m, a: a, r0: r0, sz: sz }); }
    var st = { rise: 0, nudge: 0, up: 0, soilOn: 0, glow: 0 }, gl = 0, bend = [0, 0], bendV = [0, 0], tgt = [0, 0], hold = 0, shake = 0, lx = 0, lz = 1, V = new T.Vector3(), acc = 0;
    /* 대답: 하와 쪽(dx, dz)으로 기울었다가 돌아온다. which = 누른 잎(1 | -1 | 0) */
    function respond(dx, dz, power, which) { var l = Math.hypot(dx, dz) || 1; lx = dx / l; lz = dz / l; power = power || 1; tgt[0] = lx * 0.2 * power; tgt[1] = lz * 0.2 * power; hold = 0.34; shake = Math.max(shake, 0.7 * power); leaf.forEach(function (L) { L.b[1] += (which === 0 || which === L.sd ? 7.5 : 3.2) * power; }); }
    function step(dt) { for (var q = 0; q < 2; q++) { bendV[q] += ((tgt[q] - bend[q]) * 90 - bendV[q] * 8.5) * dt; bend[q] += bendV[q] * dt; } leaf.forEach(function (L) { L.b[1] += (-L.b[0] * 120 - L.b[1] * 6.2) * dt; L.b[0] += L.b[1] * dt; }); }
    function update(dt, t, wind) {
      if (hold > 0 && (hold -= dt) <= 0) tgt[0] = tgt[1] = 0; acc = Math.min(acc + dt, 0.1); while (acc >= 1 / 240) { step(1 / 240); acc -= 1 / 240; } shake *= Math.exp(-dt * 2.4);
      gl += (st.glow - gl) * Math.min(1, dt * 4); var lit = 0.12 + gl * (0.42 + 0.34 * Math.sin(t * 4.2)); GREEN.forEach(function (h) { if (mats[h]) mats[h].emissiveIntensity = lit; });   // 눌러 달라는 표시: 새싹이 숨 쉬듯 밝아진다
      var R = st.rise, w = (wind || 0) * 0.03, up = smooth(0, 0.62, R), op = smooth(0.5, 1, R);
      seg.forEach(function (s, n) { s.visible = up > 0.02; s.scale.y = Math.max(0.02, up); s.rotation.set(bend[1] * 0.9 + Math.sin(t * 1.25 + n * 0.5) * 0.012 + 0.25 * (1 - op) * (n === 3 ? 1 : 0.2), 0, -bend[0] * 0.9 + Math.sin(t * 0.95 + n * 0.6) * (0.014 + w)); });
      tip.scale.setScalar(Math.max(0.02, smooth(0.25, 0.8, R))); tip.rotation.set(bend[1] * 0.6, 0, -bend[0] * 0.6);
      leaf.forEach(function (L) { var fold = (1 - op) * 0.2, br = Math.sin(t * 1.6 + L.sd) * 0.012; L.rows.forEach(function (r, n) { r.rotation.z = L.sd * ((n === 0 ? 0.62 + (1 - op) * 0.75 : -0.115 + fold * 0.6) + br + L.b[0] * (0.16 + n * 0.035) + Math.sin(t * 21 + n * 0.7) * 0.02 * shake + Math.sin(t * 1.9 + n * 0.45 + L.sd) * w * 0.5); }); });
      soil.forEach(function (s, n) { var push = smooth(0.02, 0.5, R), r = s.r0 + push * (0.055 + 0.03 * h2(n, 9)), jig = st.nudge * Math.abs(Math.sin(t * 13 + n * 1.7)) * 0.02; s.m.visible = st.soilOn > 0.01; s.m.position.set(Math.cos(s.a) * r, s.sz * 0.32 * st.soilOn + jig + 0.035 * Math.sin(push * Math.PI) * (n % 2 ? 1 : 0.5), Math.sin(s.a) * r); s.m.rotation.set(push * 1.1 * (n % 2 ? 1 : -1) + jig * 6, s.a, 0); });
    }
    function tipPos(v, which) { var L = leaf[which === -1 ? 1 : 0]; L.end.updateWorldMatrix(true, false); return L.end.localToWorld((v || new T.Vector3()).set(L.sd * C * 0.5, 0, 0)); }
    function center(v) { tip.updateWorldMatrix(true, false); return tip.localToWorld((v || new T.Vector3()).set(0, C, 0)); }
    function points() { var a = [center(new T.Vector3())]; leaf.forEach(function (L) { [2, 4, 6].forEach(function (n) { L.rows[n].updateWorldMatrix(true, false); a.push(L.rows[n].localToWorld(new T.Vector3())); }); }); seg[1].updateWorldMatrix(true, false); a.push(seg[1].localToWorld(new T.Vector3())); return a; }
    function sideOf(mesh) { for (var o = mesh; o; o = o.parent) for (var q = 0; q < 2; q++) if (leaf[q].rows.indexOf(o) >= 0) return leaf[q].sd; return 0; }
    return { root: g, st: st, meshes: meshes, respond: respond, update: update, tipPos: tipPos, center: center, points: points, sideOf: sideOf, height: C * 8 };
  }
  root.DT_SPROUT = { build: build };
})(window);
