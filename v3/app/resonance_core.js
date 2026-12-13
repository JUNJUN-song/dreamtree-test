// The tree's heart = the player's personal resonance, built by the Core from the saju (the user's model, 2026-11-30 records:
// "나무의 중심(핵)이 사주의 각 오행을 붙잡고 있는 방식이고 그 오행의 핵에서는 공명파가 발생", "여러 오행은 원자처럼 각자의 궤도를
// 돌고, 지장간은 전자 쪽의 또 다른 궤도"). Drawn from the Core's own values (DT_ENGINE.originAtoms: the atoms of the personal
// node - every stem, branch and hidden stem with element, mass, frequency, phase):
//   - nucleus = the self; its light grows with the Core's own-growth amplitude k
//   - one orbit per atom: stems inner, branches middle, hidden stems outer (the electron-side orbits); orbiting body size by
//     mass, colour by element (decision 14), angular speed by the atom's frequency, starting at its phase
//   - every atom sends out resonance waves at its own frequency, in its element colour, strength by mass; all waves swell and
//     ease with the Core's personal resonance P over the latest settled day (ctx.coreSeries)
// A chart heavy in 목 has many large green orbits and mostly green waves. No saju (unentered / six characters on 0.7.0): no
// personal atom - the tree has no resonance of its own yet. Display speeds and sizes are 표현 규칙; values are the Core's.
(function () {
  "use strict";
  var EL_HEX = [0x5fbf6a, 0xef6a4f, 0xe8c25a, 0xe9edf2, 0x62b8ef], EL_KO = ["목", "화", "토", "금", "수"];
  var SPIN = 9, WAVE = 0.9, PREC = 1.1, TRAIL = 7;        // 표현 규칙: rad/s per unit of the Core frequency, wave launches per second per unit

  function glowTexture(doc, T) {
    var c = doc.createElement("canvas"); c.width = c.height = 64;
    var g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.65)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    var t = new T.CanvasTexture(c); t.needsUpdate = true; return t;
  }

  function apply(ctx, fr) {
    var Wn, D, T;
    try { Wn = fr.contentWindow; D = Wn.dreamScene.debug; T = Wn.THREE; } catch (e) { return null; }
    if (!D || !D.DreamTree || !D.Sky || !T || D.__dtAtom) return null;
    D.__dtAtom = true;
    var A = ctx.originAtoms ? ctx.originAtoms() : null;
    if (!A || !A.atoms || !A.atoms.length) { ctx.log("world", "개인 공명 없음: 사주팔자가 없어 나무의 핵에 개인 공명 원자를 만들 수 없음(" + (ctx.originMode || "?") + ")"); return null; }
    var scene = D.Sky.dome.parent, tex = glowTexture(Wn.document, T);
    // the tree's heart: the crown's middle, from the tree's own bounding box
    var box = new T.Box3(), center = new T.Vector3(0, 4, 0), crownR = 2;
    try { if (D.DreamTree.group) { box.setFromObject(D.DreamTree.group); var sz = new T.Vector3(); box.getSize(sz); center.set(0, box.max.y - sz.y * 0.30, 0); crownR = Math.max(sz.x, sz.z) / 2; } } catch (e) { /* defaults */ }   // on the trunk axis (the tree stands at the island centre)
    // the centre of the personal resonance is the trunk: on the trunk axis at 45 % of the tree's height; the atom's size
    // follows the crown (표현 규칙), re-read every half second so it grows with the tree (levels, growth animation, rebuilds)
    function treeFrame() {
      var I = D.DreamTree.info || {}, sk = D.DreamTree.skeleton || {}, h = +I.height || 6, cd = +I.crownDiameter || 4;
      var baseY = isFinite(sk.baseY) ? sk.baseY : 0, g = D.DreamTree.group, sx = g ? g.scale.x : 1;
      var gy = g ? g.position.y : 0, br = +I.baseRadius || 0.6;   // centre: the middle of the bare trunk (below the crown), size: by the trunk, not by the crown
      return { y: (baseY + h * 0.2) * sx + gy, x: g ? g.position.x : 0, z: g ? g.position.z : 0, R: Math.max(0.9, Math.min(h * 0.17, br * 3.4) * sx) };
    }
    var f0 = treeFrame(), R = f0.R;
    var root = new T.Group(); root.position.set(f0.x, f0.y, f0.z); root.renderOrder = 6; scene.add(root);
    // the atom is a diagram of the calculation: shown in the admin mode only (user: "저것도 보이면 안되는데"); the player sees the
    // resonance in the world (the tree's flares at manifestations, the level-up wave), not the diagram
    var ADMIN = !!(ctx.devOpen && ctx.devOpen());
    root.visible = ADMIN;
    function sprite(color, size, op, add) {
      var m = new T.SpriteMaterial({ map: tex, color: color, transparent: true, opacity: op, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending });
      var s = new T.Sprite(m); s.scale.set(size, size, size); return s;
    }
    var info = null; try { info = ctx.core(); } catch (e) { info = null; }
    var k = info && !info.error && isFinite(info.k) ? info.k : 1;
    var nucleus = sprite(0xffd76a, R * 0.32 * (1 + 0.25 * Math.log(k)), 0.9, true); root.add(nucleus);
    var core2 = sprite(0xfff8e0, R * 0.12, 1, true); root.add(core2);
    var GOLD = 2.399963229728653;
    var bodies = A.atoms.map(function (a, i) {
      var kind = /hidden/.test(a.path) ? 2 : /^branch/.test(a.path) ? 1 : 0, r = R * [0.42, 0.68, 0.95][kind] * (1 + 0.04 * (i % 3));
      var pivot = new T.Group(); pivot.rotation.set(0.25 + ((i * GOLD) % 1) * 0.85, i * GOLD, ((i * 0.618) % 1 - 0.5) * 0.6); root.add(pivot);   // orbital planes tilted around the nucleus like an atom
      var pts = []; for (var j = 0; j <= 64; j++) { var th = j / 64 * Math.PI * 2; pts.push(new T.Vector3(Math.cos(th) * r, 0, Math.sin(th) * r)); }
      var ring = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: EL_HEX[a.element], transparent: true, opacity: 0.85, depthWrite: false }));
      pivot.add(ring);
      var b = sprite(EL_HEX[a.element], R * 0.2 * Math.sqrt(a.mass), 1, false); pivot.add(b);   // the element colour stays visible on a bright sky
      b.add(sprite(EL_HEX[a.element], 1.8, 0.5, true));                                         // its glow
      var tr = []; for (var g = 1; g <= TRAIL; g++) { var gs = sprite(EL_HEX[a.element], R * 0.2 * Math.sqrt(a.mass) * (1 - g / (TRAIL + 2)), 0.75 * (1 - g / (TRAIL + 1)), true); pivot.add(gs); tr.push(gs); }   // streak behind the fast body
      return { a: a, pivot: pivot, body: b, r: r, angle: a.phase, next: 0, trail: tr };
    });
    // resonance waves: a pool of expanding shells (billboard rings of light)
    var POOL = 64, waves = [];
    for (var w = 0; w < POOL; w++) { var s = sprite(0xffffff, 1, 0, false); s.visible = false; scene.add(s); waves.push({ s: s, t: 99, life: 2.6, from: new T.Vector3(), color: 0xffffff, max: 8 }); }
    var wi = 0;
    function launch(pos, color, strength) {
      if (!ADMIN) return;
      var o = waves[wi++ % POOL]; o.t = 0; o.from.copy(pos); o.s.position.copy(pos); o.s.material.color.setHex(color); o.strength = strength; o.max = R * root.scale.x * (5 + 4 * strength); o.s.visible = true;
    }
    // the Core's personal resonance P over the latest settled day, looped as the waves' swell
    var series = null; try { series = ctx.coreSeries ? ctx.coreSeries(96) : null; } catch (e) { series = null; }
    var Ps = series && series.list && series.list.length ? series.list.map(function (x) { return Math.abs(x.P); }) : null, Pmax = Ps ? Math.max.apply(null, Ps) || 1 : 1;
    var t0 = performance.now(), last = t0, tmp = new T.Vector3();
    function swell0() { var t = (performance.now() - t0) / 1000; return Ps ? 0.55 + 0.45 * Ps[Math.floor(t * 4) % Ps.length] / Pmax : 1; }
    var counts = [0, 0, 0, 0, 0]; A.atoms.forEach(function (a) { counts[a.element] += a.mass; });
    // the motion runs on the scene window's own frame loop (an invisible helper object is never drawn, so its render
    // callback never runs - that was why nothing moved)
    function tick() {
      if (!fr.isConnected) return;
      Wn.requestAnimationFrame(tick);
      step();
    }
    var follow = 0;
    function step() {
      var now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), t = (now - t0) / 1000; last = now;
      if ((follow -= dt) <= 0) { follow = 0.5; var f = treeFrame(); root.userData.to = f; }
      var to = root.userData.to; if (to) { root.position.x += (to.x - root.position.x) * 0.15; root.position.y += (to.y - root.position.y) * 0.15; root.position.z += (to.z - root.position.z) * 0.15; var sc = root.scale.x + (to.R / R - root.scale.x) * 0.15; root.scale.set(sc, sc, sc); }
      if (Math.floor(t * WAVE * 1.6) !== Math.floor((t - dt) * WAVE * 1.6)) { root.getWorldPosition(tmp); launch(tmp, 0xffd76a, 0.8 * swell0()); }   // the trunk's own resonance (the nucleus)
      var swell = swell0();
      nucleus.material.opacity = 0.75 + 0.2 * Math.sin(t * 2.1) * swell; core2.material.opacity = 0.9;
      bodies.forEach(function (o) {
        o.angle += dt * SPIN * o.a.frequency;
        o.pivot.rotation.y += dt * PREC * o.a.frequency;                 // the orbital plane precesses (the atom turns in 3-D)
        o.body.position.set(Math.cos(o.angle) * o.r, 0, Math.sin(o.angle) * o.r);
        var lag = Math.min(0.16, SPIN * o.a.frequency * 0.022); o.trail.forEach(function (gs, gi) { var ag = o.angle - lag * (gi + 1); gs.position.set(Math.cos(ag) * o.r, 0, Math.sin(ag) * o.r); });
        o.next -= dt * WAVE * o.a.frequency;
        if (o.next <= 0) { o.next += 1; o.body.getWorldPosition(tmp); launch(tmp, EL_HEX[o.a.element], Math.min(1, o.a.mass / 1.5) * swell); }
      });
      waves.forEach(function (o) {
        if (o.t > o.life) { if (o.s.visible) o.s.visible = false; return; }
        o.t += dt; var f = o.t / o.life, size = 0.5 + o.max * f;
        o.s.scale.set(size, size, size); o.s.material.opacity = (1 - f) * (1 - f) * 0.4 * o.strength;
      });
    }
    Wn.requestAnimationFrame(tick);
    ctx.log("world", "개인 공명 원자(사주 → Core): 노드 " + A.atoms.length + "개 · 오행 질량 " + EL_KO.map(function (n, i) { return n + " " + counts[i].toFixed(1); }).join(" ") + " · k = " + k.toFixed(4) + (Ps ? " · 공명 P 기록 " + Ps.length + "점" : ""));
    return { atoms: A.atoms.length, counts: counts };
  }
  window.DT_RESONANCE_CORE = { apply: apply };
})();
