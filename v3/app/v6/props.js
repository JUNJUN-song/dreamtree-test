/* 꿈의 나무 v6 — 첫 만남의 소품: 새싹 옆의 풀 한 포기 · 함께 온 반려동물 · 물방울 · 다시 봄의 꽃 (2026-12-23)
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
    var bloomT = -1;
    /* 여름: 둘레에 키 큰 해바라기가 피었다가 계절과 함께 진다. 얼굴은 보는 쪽(yaw)을 향한다 */
    var sf = [], sunT = -1, sgeo = root.DT_HAWA.sculpt(T, [-7, 0, -3, 7, 32, 4], [
      [function (x, y, z) { return Math.abs(x) < 0.9 && Math.abs(z) < 0.9 && y < 25; }, function () { return 0x4f9a48; }],
      [function (x, y, z) { return Math.abs(z) < 0.9 && Math.abs(y - 9 - Math.abs(x) * 0.6) < 1.1 && Math.abs(x) < 5; }, function () { return 0x67b553; }],
      [function (x, y, z) { var a = Math.atan2(y - 25, x), d = Math.hypot(x, y - 25); return z > 0 && z < 2 && d < 5.1 + 0.9 * Math.cos(a * 8); }, function (x, y) { return Math.hypot(x, y - 25) > 4.2 ? 0xffd95a : 0xffc02e; }],
      [function (x, y, z) { return z > 0 && z < 3 && Math.hypot(x, y - 25) < 2.6; }, function (x, y) { return Math.hypot(x, y - 25) > 1.6 ? 0x9a5f2c : 0x7a4620; }]]);
    function sunflowers(list, yaw) { list.forEach(function (o, k) { var m = new T.Mesh(sgeo, fmat); m.position.set(o[0], env.height(o[0], o[1]), o[1]); m.rotation.y = yaw + 0.22 * Math.sin(k * 2.4); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); sf.push({ m: m, s: 0.03 + 0.004 * ((k * 5) % 3), d: k * 0.16 }); }); }
    function sun(on) { if (on) sunT = 0; else { sunT = -1; sf.forEach(function (f) { f.m.visible = false; }); } }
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
      if (bloomT >= 0) { bloomT += dt; fl.forEach(function (f) { var x = Math.max(0, Math.min(1, (bloomT - f.d) / 1.1)), e = 1 - Math.pow(1 - x, 3); f.m.visible = x > 0; f.m.scale.setScalar(f.s * Math.max(0.001, e)); f.m.rotation.z = 0.05 * Math.sin(t * 1.3 + f.d * 9); }); }
      if (sunT >= 0) { sunT += dt; sf.forEach(function (f) { var x = Math.max(0, Math.min(1, (sunT - f.d) / 1.2)), e = 1 - Math.pow(1 - x, 3); f.m.visible = x > 0; f.m.scale.setScalar(f.s * Math.max(0.001, e)); f.m.rotation.z = 0.035 * Math.sin(t * 1.1 + f.d * 8); }); }
      pets.forEach(function (o) {
        var b = o.b; o.sink += (o.sinkTo - o.sink) * Math.min(1, dt * 3.2);
        if (o.to) { var dx = o.to[0] - b.x, dz = o.to[1] - b.z, l = Math.hypot(dx, dz); if (l < 0.02) { o.to = null; b.state = o.rest; b.speed = 0; } else { var v = Math.min(l, 0.42 * dt); b.x += dx / l * v; b.z += dz / l * v; b.dist += v; b.speed = 0.42; b.state = "walk"; turn(b, Math.atan2(dx, dz), dt); } }
        else if (o.look) turn(b, Math.atan2(o.look.x - b.x, o.look.z - b.z), dt * 0.7);
        P.animate(o.pet, b, dt, t, env.height); o.pet.root.position.y -= o.sink * 0.42; o.pet.root.visible = o.sink < 0.97;
        if (o.perk > 0) { o.perk = Math.max(0, o.perk - dt * 0.8); var e = Math.sin(t * 22) * o.perk; o.pet.ears.forEach(function (x, k) { x.rotation.z += (k ? -1 : 1) * (0.3 * o.perk + 0.22 * e); }); o.pet.head.rotation.z = 0.2 * Math.sin(o.perk * Math.PI); o.pet.root.position.y += 0.05 * Math.abs(Math.sin(o.perk * Math.PI * 2)); } else o.pet.head.rotation.z *= 0.9;
      });
    }
    function turn(b, y, dt) { var d = Math.atan2(Math.sin(y - b.yaw), Math.cos(y - b.yaw)); b.yaw += d * Math.min(1, dt * 7); }
    return { placeTuft: placeTuft, rustle: function (k) { shakeTo = k; }, pour: pour, splash: splash, flowers: flowers, sunflowers: sunflowers, sun: sun, bloom: function (on) { if (on) bloomT = 0; else { bloomT = -1; fl.forEach(function (f) { f.m.visible = false; }); } }, addPet: addPet, clearPets: clearPets, perk: perk, pets: function () { return pets; }, update: update };
  }
  root.DT_PROPS = { build: build };
})(window);
