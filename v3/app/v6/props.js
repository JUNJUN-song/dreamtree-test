/* 꿈의 나무 v6 — 첫 만남의 소품: 새싹 옆의 풀 한 포기 · 함께 온 반려동물 · 물방울 · 한 해 동안 자라는 이웃 식물과 풀숲 · 낙엽 · 눈더미 · 꽃 (2026-12-23)
   장면(iframe) 안에서 읽힌다. 반려동물의 몸은 지금 게임의 모형(DT_PETS)을 그대로 쓴다. 무작위 없음. */
(function (root) {
  "use strict";
  function lin(T, h, k) { return new T.Color(h).convertSRGBToLinear().multiplyScalar(k === undefined ? 0.72 : k); }
  function build(T, env) {                                    // env: { scene, height(x, z) }
    var scene = env.scene, box = new T.BoxGeometry(1, 1, 1), U = 0.036;
    function mat(h) { return new T.MeshStandardMaterial({ color: lin(T, h), roughness: 0.95 }); }
    /* 풀 한 포기: 처음부터 새싹 옆에 있고, 가끔 조용히 흔들린다 */
    var tuft = new T.Group(), GM = [0x4f9a55, 0x66b465, 0x86cc7c, 0xcfeec0].map(mat), blades = [], i, q;
    for (i = 0; i < 9; i++) { var b = new T.Group(), a = i * 2.39996, r = 0.05 + 0.13 * Math.sqrt(i / 9), n = 4 + (i * 5) % 3, p = b; b.position.set(Math.cos(a) * r * 1.3, 0, Math.sin(a) * r); tuft.add(b); for (q = 0; q < n; q++) { var s = new T.Group(); s.position.y = q ? 0.062 : 0; p.add(s); var m = new T.Mesh(box, GM[Math.min(3, Math.floor(q / n * 4))]); m.position.y = 0.031; m.scale.set(0.042, 0.062, 0.042); m.castShadow = m.receiveShadow = true; s.add(m); p = s; } blades.push(b); }
    scene.add(tuft); var shake = 0, shakeTo = 0;
    function placeTuft(x, z) { tuft.position.set(x, env.height(x, z), z); }
    /* 물방울: 한 덩어리로 그린다 */
    var ND = 26, dm = new T.InstancedMesh(box, new T.MeshStandardMaterial({ color: lin(T, 0x9ee2ff, 0.9), emissive: lin(T, 0x7fd0ff, 0.35), roughness: 0.2 }), ND), drops = [], M = new T.Matrix4(), QI = new T.Quaternion(), V = new T.Vector3(), SC = new T.Vector3(); dm.frustumCulled = false; scene.add(dm);
    for (i = 0; i < ND; i++) drops.push({ on: 0, p: new T.Vector3(), v: new T.Vector3(), w: 0 });
    var nd = 0; function drop(p, v, delay) { var d = drops[nd++ % ND]; d.p.copy(p); d.v.copy(v); d.on = 1.1; d.w = delay || 0; }
    function pour(from, to) { for (var k = 0; k < 12; k++) { var a = k * 2.39996; drop(V.copy(from).add(SC.set(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05)).clone(), new T.Vector3((to.x - from.x) * 1.6 + Math.cos(a) * 0.05, 0.1, (to.z - from.z) * 1.6 + Math.sin(a) * 0.05), k * 0.09); } }
    function splash(from, to) { for (var k = 0; k < 10; k++) { var a = k * 2.39996, t = 0.4 + 0.02 * (k % 4), j = 0.09; drop(from.clone(), new T.Vector3((to.x - from.x + Math.cos(a) * j) / t, (to.y - from.y + Math.sin(a) * j) / t + 0.5 * 4.2 * t, (to.z - from.z + Math.sin(a * 2) * j) / t), k * 0.012); } }
    /* 다시 봄: 주변에만 피는 꽃. 새싹에는 얹지 않는다 */
    var fl = [], PET = [[0xffb3cf, 0xffd0e2], [0xfff0f6, 0xffffff], [0xf7c1ff, 0xe3b4ff], [0xffe08a, 0xffedb3]], geo = PET.map(function (c) { return root.DT_HAWA.sculpt(T, [-4, 0, -4, 4, 11, 4], [[function (x, y, z) { return Math.abs(x) < 0.9 && Math.abs(z) < 0.9 && y < 7; }, function () { return 0x5fae55; }], [function (x, y, z) { return y > 6 && y < 8 && ((Math.abs(x) < 3.1 && Math.abs(z) < 1.1) || (Math.abs(z) < 3.1 && Math.abs(x) < 1.1) || (Math.abs(x) < 2.1 && Math.abs(z) < 2.1)); }, function (x, y, z) { return Math.hypot(x, z) > 2 ? c[1] : c[0]; }], [function (x, y, z) { return y > 7 && y < 9 && Math.abs(x) < 1.1 && Math.abs(z) < 1.1; }, function () { return 0xffc94a; }]]); }), fmat = new T.MeshStandardMaterial({ vertexColors: true, color: new T.Color(0.74, 0.74, 0.74), roughness: 0.95 });
    function flowers(list) { list.forEach(function (o, k) { var m = new T.Mesh(geo[k % 4], fmat); m.position.set(o[0], env.height(o[0], o[1]), o[1]); m.rotation.y = k * 1.1; m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); fl.push({ m: m, s: 0.017 + 0.004 * ((k * 7) % 3), d: k * 0.13 }); }); }
    var bloomT = -1, bloomK = 1;
    /* 이웃 식물: 처음에는 내 새싹만 하다. 철마다 자라 다음 봄에는 새 꽃을 피운다. 내 새싹은 그대로다(사용자 2026-12-23)
       모습 0 = 어린 싹 · 1 = 무성한 여름 · 2 = 물든 가을 · 3 = 눈을 얹은 겨울 · 4~6 = 꽃이 핀 다음 봄 */
    var S3 = root.DT_HAWA.sculpt, GL = [0x4f9f48, 0x66b553, 0x86cc68];
    function plant(h, pairs, cols, len, flower, snow) {
      var L = [[function (x, y, z) { return Math.abs(x) < 0.9 && Math.abs(z) < 0.9 && y < h; }, function () { return cols[0]; }]], k;
      function leaf(y0, ax, l) { L.push([function (x, y, z) { var u = ax ? z : x, v = ax ? x : z, q = Math.abs(u); return q < l && Math.abs(v) < 0.7 + 1.5 * Math.sin(Math.PI * q / l) && Math.abs(y - y0 - q * 0.45) < 0.62; }, function (x, y, z) { return cols[Math.abs(ax ? z : x) > l * 0.55 ? 2 : 1]; }]); if (snow) L.push([function (x, y, z) { var u = ax ? z : x, v = ax ? x : z, q = Math.abs(u); return q < l - 0.6 && Math.abs(v) < 1.6 && Math.abs(y - y0 - 1.1 - q * 0.45) < 0.62; }, function () { return 0xf4f7ff; }]); }
      for (k = 0; k < pairs; k++) leaf(h * (0.3 + 0.62 * k / Math.max(1, pairs - 1 || 1)) - (pairs === 1 ? -h * 0.55 : 0), k % 2, len * (1 - 0.35 * k / pairs));
      function bloom(cx, cy, cz, r) { L.push([function (x, y, z) { var a = Math.atan2(z - cz, x - cx), d = Math.hypot(x - cx, z - cz); return Math.abs(y - cy) < 1.1 && d < r * (0.86 + 0.2 * Math.cos(a * 5)); }, function (x, y, z) { return Math.hypot(x - cx, z - cz) > r * 0.62 ? flower[1] : flower[0]; }], [function (x, y, z) { return Math.hypot(x - cx, z - cz) < r * 0.36 && Math.abs(y - cy - 1) < 1.1; }, function () { return 0xffc94a; }]); }
      if (flower) { bloom(0, h + 0.5, 0, 4.4); bloom(4.6, h * 0.62 + 2.2, 0, 2.9); bloom(-4.6, h * 0.62 + 2.2, 0.5, 2.9); bloom(0, h * 0.8, 4.4, 2.6); }
      return S3(T, [-9, 0, -9, 9, Math.ceil(h) + 5, 9], L);
    }
    var SH = [plant(6, 1, GL, 4.6), plant(15, 4, GL, 7), plant(18, 4, [0xa9713a, 0xe08a3c, 0xf2b84e], 7), plant(18, 3, [0x8a7a6a, 0x9c9a86, 0xb3b49c], 6, null, true), plant(21, 4, GL, 7.4, [0xff9cc4, 0xffc4dc]), plant(21, 4, GL, 7.4, [0xd9a2ff, 0xeccbff]), plant(21, 4, GL, 7.4, [0xffd66e, 0xfff0b8])], nb = [], nbT = -1, nbFrom = 0;
    function neighbors(list) { list.forEach(function (o, k) { var m = new T.Mesh(SH[0], fmat); m.position.set(o[0], env.height(o[0], o[1]), o[1]); m.rotation.y = k * 1.3; m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); nb.push({ m: m, s: 0.026 + 0.003 * ((k * 5) % 3), d: k * 0.14, k: k }); }); }
    /* n = -1 치움 · 0 어린 싹 · 1 여름 · 2 가을 · 3 겨울 · 4 다시 봄. 앞 철의 키에서 지금 키로 자라 보인다 */
    function grow(n) { nbT = n < 0 ? -1 : 0; nbFrom = [0.02, 0.4, 0.8, 1, 0.7][n] || 0; nb.forEach(function (f) { f.m.visible = false; if (n >= 0) f.m.geometry = SH[n < 4 ? n : 4 + f.k % 3]; }); }
    /* 여름 풀숲: 한 덩어리로 그린다 */
    var gGeo = S3(T, [-6, 0, -6, 6, 19, 6], [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { var a = k * 2.39996, r = 0.6 + 3.2 * Math.sqrt(k / 9), h = 10 + (k * 5) % 8; return [function (x, y, z) { var b = 1 + y * 0.035; return y < h && Math.abs(x - Math.cos(a) * r * b) < 0.62 && Math.abs(z - Math.sin(a) * r * b) < 0.62; }, function (x, y) { return y > h * 0.72 ? 0xa8dc74 : y > h * 0.36 ? 0x74bf56 : 0x4c9a48; }]; })), gm = null, gl = [], lushT = -1;
    function meadow(list) { gm = new T.InstancedMesh(gGeo, fmat, list.length); gm.frustumCulled = false; gm.receiveShadow = true; gm.visible = false; scene.add(gm); gl = list.map(function (o, k) { return { x: o[0], z: o[1], y: env.height(o[0], o[1]) - 0.02, s: 0.03 + 0.005 * ((k * 7) % 4), r: k * 1.7, d: (k % 9) * 0.1 }; }); }
    function lush(on) { lushT = on ? 0 : -1; if (gm) gm.visible = !!on; }
    /* 가을 낙엽: 흔들리며 내려와 땅에 쌓인다 */
    var NL = 160, lm = new T.InstancedMesh(box, new T.MeshStandardMaterial({ color: 0xffffff, emissive: lin(T, 0xd9772c, 0.42), roughness: 0.95 }), NL), lv = [], leafT = -1, EU = new T.Euler(); lm.frustumCulled = false; lm.castShadow = true; lm.visible = false;
    for (i = 0; i < NL; i++) lm.setColorAt(i, lin(T, [0xe8893a, 0xf2b84e, 0xd9603a, 0xc98a3f][i % 4], 0.8)); scene.add(lm);
    function leaffall(on, bare) { leafT = on ? 0 : -1; lm.visible = !!on; if (on && !lv.length) for (var k = 0; k < NL; k++) { var a = k * 2.39996, r = bare + 2.3 * Math.pow((k + 0.5) / NL, 0.9), x = Math.cos(a) * r, z = Math.sin(a) * r; lv.push({ x: x, z: z, g: env.height(x, z) + 0.022 + 0.006 * (k % 3), d: k % 3 ? (k % 23) * 0.2 : -9, v: 0.42 + 0.05 * (k % 4), a: a }); } }
    /* 겨울 눈더미: 내리는 동안 천천히 부푼다 */
    var hGeo = S3(T, [-10, 0, -8, 10, 6, 8], [[ell(9, 5.2, 7), function (x, y) { return y > 3 ? 0xffffff : y > 1.4 ? 0xe6ecff : 0xc9d4f6; }]]), hp = [], pileT = -1; function ell(a, b, c) { return function (x, y, z) { return (x / a) * (x / a) + (y / b) * (y / b) + (z / c) * (z / c) < 1; }; }
    function drifts(list) { list.forEach(function (o, k) { var m = new T.Mesh(hGeo, fmat); m.position.set(o[0], env.height(o[0], o[1]) - 0.01, o[1]); m.rotation.y = k * 0.9; m.receiveShadow = true; m.visible = false; scene.add(m); hp.push({ m: m, s: 0.028 + 0.007 * (k % 3) }); }); }
    function pile(on) { pileT = on ? 0 : -1; if (!on) hp.forEach(function (f) { f.m.visible = false; }); }
    function clearYear() { grow(-1); lush(false); leaffall(false); pile(false); }
    function ease(x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); }
    function updateYear(dt, t) {
      if (nbT >= 0) { nbT += dt; nb.forEach(function (f) { var e = nbFrom + (1 - nbFrom) * ease((nbT - f.d) / 2.6); f.m.visible = nbT > f.d || nbFrom > 0.1; f.m.scale.set(f.s * (0.5 + 0.5 * e), f.s * e, f.s * (0.5 + 0.5 * e)); f.m.rotation.z = 0.04 * Math.sin(t * 1.2 + f.d * 11); }); }
      if (lushT >= 0 && gm) { lushT += dt; gl.forEach(function (f, k) { var e = 0.25 + 0.75 * ease((lushT - f.d) / 2.6); QI2.setFromEuler(EU.set(0.05 * Math.sin(t * 1.3 + f.x), f.r, 0.07 * Math.sin(t * 1.1 + f.z * 1.4 + f.x))); M.compose(V.set(f.x, f.y, f.z), QI2, SC.set(f.s, f.s * e, f.s)); gm.setMatrixAt(k, M); }); gm.instanceMatrix.needsUpdate = true; }
      if (leafT >= 0) { leafT += dt; lv.forEach(function (f, k) { var q = Math.max(0, leafT - f.d), h = Math.max(0, 2.6 - q * f.v), w = Math.min(1, h * 2), s = leafT > f.d ? 0.068 : 0; QI2.setFromEuler(EU.set(w * 0.9 * Math.sin(q * 2.3 + k) + (1 - w) * 0.45 * Math.sin(k * 2.1), f.a + w * q, w * 0.9 * Math.cos(q * 1.9 + k) + (1 - w) * 0.45 * Math.cos(k * 1.3))); M.compose(V.set(f.x + w * 0.2 * Math.sin(q * 1.9 + k), f.g + h, f.z + w * 0.16 * Math.cos(q * 1.6 + k)), QI2, SC.set(s * 1.25, s * 0.24, s)); lm.setMatrixAt(k, M); }); lm.instanceMatrix.needsUpdate = true; }
      if (pileT >= 0) { pileT += dt; hp.forEach(function (f) { var e = 0.08 + 0.92 * Math.min(1, pileT / 6); f.m.visible = true; f.m.scale.set(f.s * (0.6 + 0.4 * e), f.s * e, f.s * (0.6 + 0.4 * e)); }); }
    }
    var QI2 = new T.Quaternion();
    /* 반려동물 */
    var pets = [], P = root.DT_PETS, pmat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    function addPet(kind, breed, coat, from, seat) {
      var pet = P.build(T, kind, pmat, kind === "dog" ? P.dogSpec(breed, "male", coat) : P.catSpec("male", coat)), br = { state: "stand", mood: "high", dist: 0, speed: 0, x: from[0], z: from[1], yaw: Math.atan2(-from[0], -from[1]) }, meshes = []; pet.root.traverse(function (o) { if (o.isMesh) meshes.push(o); }); pet.root.visible = false; scene.add(pet.root);
      var o = { kind: kind, pet: pet, b: br, meshes: meshes, seat: seat, from: from, to: null, sink: 1, sinkTo: 1, perk: 0, look: null, rest: "sit" }; pets.push(o); return o;
    }
    function clearPets() { pets.forEach(function (o) { scene.remove(o.pet.root); o.meshes.forEach(function (m) { m.geometry.dispose(); }); }); pets = []; }
    function perk(o) { o.perk = 1; }
    function update(dt, t) {
      shake += (shakeTo - shake) * Math.min(1, dt * 5);
      blades.forEach(function (b, k) { var c = b, j = 0; while (c) { c.rotation.z = (0.035 + 0.02 * (k % 3)) * Math.sin(t * 1.4 + k * 0.8 + j * 0.4) + shake * 0.16 * Math.sin(t * 15 + k * 1.7) + 0.05 * Math.cos(k * 2.4); c.rotation.x = 0.05 * Math.sin(k * 2.4) + shake * 0.08 * Math.sin(t * 12 + k); c = c.children[c === b ? 0 : 1]; j++; if (j > 7) break; } });
      drops.forEach(function (d, k) { var s = 0; if (d.on > 0) { if (d.w > 0) d.w -= dt; else { d.on -= dt; d.v.y -= 4.2 * dt; d.p.addScaledVector(d.v, dt); s = 0.028 * Math.min(1, d.on * 5); if (d.p.y < env.height(d.p.x, d.p.z) + 0.02) d.on = 0; } } M.compose(d.p, QI, SC.set(s, s * 1.25, s)); dm.setMatrixAt(k, M); }); dm.instanceMatrix.needsUpdate = true;
      if (bloomT >= 0) { bloomT += dt; fl.forEach(function (f) { var x = Math.max(0, Math.min(1, (bloomT - f.d) / 1.1)), e = 1 - Math.pow(1 - x, 3); f.m.visible = x > 0; f.m.scale.setScalar(f.s * bloomK * Math.max(0.001, e)); f.m.rotation.z = 0.05 * Math.sin(t * 1.3 + f.d * 9); }); }
      updateYear(dt, t);
      pets.forEach(function (o) {
        var b = o.b; o.sink += (o.sinkTo - o.sink) * Math.min(1, dt * 3.2);
        if (o.to) { var dx = o.to[0] - b.x, dz = o.to[1] - b.z, l = Math.hypot(dx, dz); if (l < 0.02) { o.to = null; b.state = o.rest; b.speed = 0; } else { var v = Math.min(l, 0.42 * dt); b.x += dx / l * v; b.z += dz / l * v; b.dist += v; b.speed = 0.42; b.state = "walk"; turn(b, Math.atan2(dx, dz), dt); } }
        else if (o.look) turn(b, Math.atan2(o.look.x - b.x, o.look.z - b.z), dt * 0.7);
        P.animate(o.pet, b, dt, t, env.height); o.pet.root.position.y -= o.sink * 0.42; o.pet.root.visible = o.sink < 0.97;
        if (o.perk > 0) { o.perk = Math.max(0, o.perk - dt * 0.8); var e = Math.sin(t * 22) * o.perk; o.pet.ears.forEach(function (x, k) { x.rotation.z += (k ? -1 : 1) * (0.3 * o.perk + 0.22 * e); }); o.pet.head.rotation.z = 0.2 * Math.sin(o.perk * Math.PI); o.pet.root.position.y += 0.05 * Math.abs(Math.sin(o.perk * Math.PI * 2)); } else o.pet.head.rotation.z *= 0.9;
      });
    }
    function turn(b, y, dt) { var d = Math.atan2(Math.sin(y - b.yaw), Math.cos(y - b.yaw)); b.yaw += d * Math.min(1, dt * 7); }
    return { placeTuft: placeTuft, rustle: function (k) { shakeTo = k; }, pour: pour, splash: splash, flowers: flowers, neighbors: neighbors, grow: grow, meadow: meadow, lush: lush, leaffall: leaffall, drifts: drifts, pile: pile, clearYear: clearYear, bloom: function (on, k) { bloomK = k || 1; if (on) bloomT = 0; else { bloomT = -1; fl.forEach(function (f) { f.m.visible = false; }); } }, addPet: addPet, clearPets: clearPets, perk: perk, pets: function () { return pets; }, update: update };
  }
  root.DT_PROPS = { build: build };
})(window);
