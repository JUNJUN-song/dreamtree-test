// The player's origin and the Core in the block world (decision 137 items 4 and 5; master spec 05 "오행과 실제 미션에
// 따른 형태"; decision 14 colours: 목 초록, 화 붉은, 토 노랑, 금 하양, 수 하늘). Applied from outside through the scene's
// own debug handle (vendor/dream_block_scene stays byte-identical):
//   - leaves: the three largest element shares of the origin (Core 0.7.0 originElements) colour the leaf bands
//     (the middle band, the largest area, takes the main element); the scene's own mood colour stays underneath (표현 규칙:
//     70 % element colour)
//   - ground: the main element tints the grass (decision 137 item 4 "주 오행에 따른 시작 맵"; 표현 규칙: 55 %)
//   - manifestations: every Core manifestation confirmed since the player's last look makes the tree flare once
//     (+ channel warm gold, − channel violet), with sparkles over the scene (표현 규칙). Values come only from the Core.
// Presentation only: nothing here changes a stat, an event or the ledger.
(function () {
  "use strict";
  var ELEMENT_KO = ["목", "화", "토", "금", "수"];
  var LEAF = ["#58C060", "#D8E85A", "#8FBF6A", "#DCF2E2", "#2FBF96"];   // green family only (user 2026-12-09): fresh green, yellowish lime, sage, white mint, emerald
  var GROUND = ["#6E9B5A", "#B8614A", "#C9A64A", "#D9DCE0", "#6FA9C9"];
  var SEEN_KEY = "dreamtree.v1.worldseen";
  var LEAF_W = 0, GROUND_W = 0.55;   // leaves keep the world's own colour (user 2026-12-09: the leaves are the fruit of growth; the chart shows in the stem, not in the leaves)   // pretty first, variation small (user 2026-12-09 "원래 예뻤던 방향을 기준으로 삼고 조금만 바꾸자"): the scene's own leaf colours stay, 20 % toward the main element (70 % toward three different elements before)

  function hex(h) { function c(i) { return Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2); } return [c(1), c(3), c(5)]; }   // the scene's colour uniforms are in linear light: the screen colour is converted before mixing (it was mixed unconverted, which paled the leaves)
  function ranked(shares) {
    return [0, 1, 2, 3, 4].sort(function (a, b) { return shares[b] - shares[a] || a - b; });
  }
  // keep a colour uniform tinted: the scene copies its own colour every frame; the copy is blended toward ours
  function tint(u, rgb, w) {
    if (!u || !u.value || typeof u.value.copy !== "function" || u.value.__dt) return;
    var v = u.value, orig = v.copy;
    v.__dt = true;
    v.copy = function (c) { orig.call(this, c); this.r += (rgb[0] - this.r) * w; this.g += (rgb[1] - this.g) * w; this.b += (rgb[2] - this.b) * w; return this; };
    v.copy(v.clone ? v.clone() : v);
  }
  // a number uniform with a flare added on top of the scene's own value
  function flareable(u) {
    if (!u || u.__dtFlare) return null;
    var base = typeof u.value === "number" ? u.value : 0, extra = { v: 0 };
    try {
      Object.defineProperty(u, "value", { configurable: true, enumerable: true, get: function () { return base + extra.v; }, set: function (x) { base = x; } });
      u.__dtFlare = extra; return extra;
    } catch (e) { return null; }
  }

  // ctx: the shell's ctx; fr: the scene iframe (already loaded and ready)
  function apply(ctx, fr) {
    var D;
    try { D = fr.contentWindow.dreamScene.debug; } catch (e) { return null; }
    if (!D) return null;
    var shares = ctx.elements && ctx.elements.shares, out = { applied: [], main: null };
    var equal = shares && Math.max.apply(null, shares) - Math.min.apply(null, shares) < 1e-12;
    if (equal) ctx.log("world", "근원 → 세계: 다섯 오행 같은 비중(" + ctx.elements.source + ") → 장면 기본 색");
    if (shares && !equal) {
      var r = ranked(shares), main = r[0];
      out.main = main;
      var F = D.Foliage && D.Foliage.uniforms;
      if (F) { tint(F.uLeafB, hex(LEAF[r[0]]), LEAF_W); tint(F.uLeafA, hex(LEAF[r[0]]), LEAF_W); tint(F.uLeafC, hex(LEAF[r[0]]), LEAF_W); out.applied.push("leaves"); }   // one colour family: all three bands lean to the main element
      // the ground of the start world is now the scene's own (StartWorld: five main-element islands); no second tint on
      // top of it (two writers on the same colour made the blocks flicker)
      ctx.log("world", "근원 → 세계: 잎 " + ELEMENT_KO[r[0]] + "·" + ELEMENT_KO[r[1]] + "·" + ELEMENT_KO[r[2]] + ", 땅 " + ELEMENT_KO[main] + " (" + ctx.elements.source + ")");
    }
    // the land grows ROUND (user, 2026-12-04: pieces stuck on one by one never made a round island): the main island's
    // radius grows with the level, the same area added each level ("같은 추가 면적", C1): R(L) = R0 sqrt(1 + 3 (L-1)/59),
    // twice the radius (4x the area) at Lv 60, then it stays (메인 결정). Separate pieces are no longer attached; pieces
    // attached earlier are taken off once. The scene rebuilds its island with the new radius (islandScale).
    try {
      var CFG = D.Build && D.Build.CFG;
      if (CFG && CFG.land) { CFG.land.auto = false; CFG.land.ask = false; CFG.land.max = 0; }
      var Lr = Math.max(1, Math.min(60, ctx.level())), scale = islandFor(ctx.level());
      var mods = D.Terrain && D.Terrain.modules ? D.Terrain.modules() : [], off = 0;
      mods.forEach(function (m) {
        try {
          var rev = fr.contentWindow.dreamScene.get().buildRevision || 0;
          var r = D.Build.exec({ id: "dt-round-" + m.id + "-" + rev, type: "detachIsland", expectedWorldRevision: rev, payload: { moduleId: m.id } });
          if (r && r.ok !== false) off++;
        } catch (e) { /* keep it */ }
      });
      fr.contentWindow.dreamScene.set({ levelMax: 999, islandScale: scale });
      ctx.log("world", "둥근 섬: 반지름 ×" + scale.toFixed(3) + " (Lv " + ctx.level() + ", 레벨마다 같은 넓이)" + (mods.length ? " · 붙어 있던 조각 " + mods.length + "개 중 " + off + "개 뗌" : ""));
      out.applied.push("round island x" + scale.toFixed(2));
    } catch (e) { ctx.log("error", "둥근 섬 설정 실패: " + (e.message || e)); }
    // snow day (decision 113: a snow day snows all day and night; which days, the Core decides - its weather generator is not
    // built yet). Demo rule until then: Seoul's measured snow days per month (2016-2020, >= 0.1 mm water, decision 114:
    // Jan 4.2, Feb 5.2, Mar 1.0, Nov 1.4, Dec 6.4; 18.2 a year) as the chance of each date, the date picked by a fixed hash
    try {
      var SNOW = [4.2, 5.2, 1.0, 0, 0, 0, 0, 0, 0, 0, 1.4, 6.4], dd = new Date(ctx.clock()), y = dd.getFullYear(), m = dd.getMonth();
      var key = y + "-" + (m + 1) + "-" + dd.getDate(), hh = 2166136261;
      for (var ci = 0; ci < key.length; ci++) { hh ^= key.charCodeAt(ci); hh = Math.imul(hh, 16777619) >>> 0; }
      var pSnow = SNOW[m] / new Date(y, m + 1, 0).getDate(), snowday = (hh / 4294967296) < pSnow ? 1 : 0;
      fr.contentWindow.dreamScene.set({ snowday: snowday });
      ctx.log("world", "눈 오는 날: " + (snowday ? "예" : "아니오") + " (" + key + ", 서울 " + (m + 1) + "월 눈 온 날 " + SNOW[m] + "일 → 확률 " + (100 * pSnow).toFixed(0) + "%, 데모 규칙)");
    } catch (e) { /* older scene */ }
    // the build panel: icon-only buttons become words (user: "삽모양 없애고 글씨로")
    try {
      var doc = fr.contentWindow.document, fix = function () {
        Array.prototype.forEach.call(doc.querySelectorAll("button.bld-ico"), function (b) {
          var label = b.getAttribute("aria-label") || b.title || ""; if (!label || b.__dtText) return;
          b.__dtText = true; while (b.firstChild) b.removeChild(b.firstChild); b.appendChild(doc.createTextNode(label));
        });
      };
      fix(); new fr.contentWindow.MutationObserver(fix).observe(doc.body, { childList: true, subtree: true });
    } catch (e) { /* no build panel */ }
    // the tree after Lv 60: G(L) = 1 + 0.2 ln(1 + (L - 60)/20), master spec 05 (approved; Lv 60 = 1, 120 = 1.277, 999 = 1.774),
    // one uniform scale of the whole tree (no double multiplication per axis). The scene's own growth stops at Lv 60 (= 1).
    keepScale(ctx, fr, D, ctx.level());
    wave(ctx, fr, out);
    // manifestations confirmed since the last look: one flare each (at most 6 in a row)
    var info = null;
    try { info = ctx.core(); } catch (e) { info = null; }
    if (info && !info.error && info.events) {
      var seen = ctx.load(SEEN_KEY) || { n: 0 }, fresh = info.events.slice(seen.n);
      if (info.events.length < seen.n) fresh = [];
      ctx.save(SEEN_KEY, { n: info.events.length });
      if (fresh.length) {
        var glow = flareable(D.Foliage && D.Foliage.uniforms && D.Foliage.uniforms.uSelfGlow);
        var list = fresh.slice(-6), i = 0;
        ctx.toast("confirm", "SYSTEM · 세계 발현 " + fresh.length + "건 — 당신의 성장이 Genesis 공명을 거쳐 꿈의 나무에 닿았습니다.");
        (function next() {
          if (i >= list.length || !fr.isConnected) return;
          var ev = list[i++], t0 = performance.now();
          if (window.DT_FX) {
            var rc = fr.getBoundingClientRect();
            window.DT_FX.rise(rc.left + rc.width * .3, rc.left + rc.width * .7, rc.top + rc.height * .55, ev.channel === "plus" ? ["#ffe9a6", "#e5bc55", "#ffffff"] : ["#c9b8ff", "#8acaff", "#ffffff"], 26);
            window.DT_FX.play("manifest");
          }
          if (glow) (function pulse(now) {
            var k = (now - t0) / 1400; glow.v = k < 1 ? 0.9 * Math.sin(Math.PI * k) : 0;
            if (k < 1 && fr.isConnected) requestAnimationFrame(pulse);
          })(t0);
          setTimeout(next, 1600);
        })();
        out.applied.push("flare " + fresh.length);
      }
    }
    return out;
  }
  // a level gained since the last look at the world: the level-up emission wave from the tree (master handoff 2.2: "빛이
  // 나무에서 퍼지고 빛 조각이 날아가는 것은 연출"), played by the game's scene copy (dreamScene.levelUp). Called when a scene becomes
  // ready (apply) and, without a new scene, when only the level and the tree size changed (shell_world.js, user 2026-12-20 "끊어짐 없이")
  function wave(ctx, fr, out) {
    try {
      var lvNow = ctx.level(), seenLv = ctx.load(SEEN_KEY + ".lv");
      if (seenLv === null || seenLv === undefined) ctx.save(SEEN_KEY + ".lv", lvNow);
      else if (lvNow > seenLv) {
        ctx.save(SEEN_KEY + ".lv", lvNow);
        setTimeout(function () {
          if (!fr.isConnected) return;
          try { if (fr.contentWindow.dreamScene.levelUp) fr.contentWindow.dreamScene.levelUp(seenLv, lvNow); else fr.contentWindow.postMessage({ dream: { levelup: { from: seenLv, to: lvNow } } }, "*"); } catch (x) { /* frame gone */ }
          if (window.DT_FX) { var rc = fr.getBoundingClientRect(); window.DT_FX.play("levelup"); window.DT_FX.rise(rc.left, rc.right, rc.bottom - 10, ["#e5bc55", "#ffe49a", "#ffffff", "#8acaff"], 60); }
          ctx.toast("confirm", "SYSTEM · LEVEL " + seenLv + " → " + lvNow + " — 꿈의 나무가 성장의 빛을 내보냅니다.");
        }, 900);
        if (out) out.applied.push("levelup " + seenLv + "→" + lvNow);
      }
    } catch (e) { /* level not readable */ }
  }
  function bigG(L) { return L <= 60 ? 1 : 1 + 0.2 * Math.log(1 + (L - 60) / 20); }
  // keeps the tree's scale at G(L) (the scene rebuilds its tree group from time to time); a preview level overrides it
  function keepScale(ctx, fr, D, L) {
    var W = fr.contentWindow; W.__dtLevel = L;
    if (W.__dtScaleLoop) return;
    W.__dtScaleLoop = true;
    (function loop() {
      if (!fr.isConnected) return;
      try {
        // scale about the root base on the ground (user: "고정을 뿌리 아래를 기준으로 해야 커져도 공중에 뜨지 않는다"), and the
        // water that runs down the trunk scales with the tree (it stays on the bark instead of ending inside the trunk)
        var G = bigG(W.__dtPreview || W.__dtLevel || 1), sk = D.DreamTree.skeleton || {}, by = isFinite(sk.baseY) ? sk.baseY : 0;
        // the water: only the part on the trunk and roots follows the tree (in the water's own shader); the streams on the ground
        // stay on the ground. Scaling the whole water mesh pushed the ground streams down into the land (user 2026-12-09 "물이 지면 안으로 기어 들어간다")
        if (D.Water && D.Water.U && D.Water.U.uTreeG) { var gOld = D.Water.U.uTreeG.value; D.Water.U.uTreeG.value = G; D.Water.U.uTreeY.value = by; }
        [D.Water && D.Water.mesh, D.Water && D.Water.drops].forEach(function (o) { if (o && o.userData.__dtBase) { o.scale.set(1, 1, 1); o.position.copy(o.userData.__dtBase); delete o.userData.__dtBase; } });
        [D.DreamTree.group].forEach(function (o) {
          if (!o) return;
          if (!o.userData.__dtBase) o.userData.__dtBase = o.position.clone();
          var b0 = o.userData.__dtBase;
          if (Math.abs(o.scale.x - G) > 1e-4 || Math.abs(o.position.y - (b0.y + by * (1 - G))) > 1e-4) {
            o.scale.set(G, G, G);
            o.position.set(b0.x * G, b0.y * G + by * (1 - G), b0.z * G);   // the point (0, baseY, 0) stays where it is
          }
        });
      } catch (e) { /* rebuilding */ }
      W.requestAnimationFrame(loop);
    })();
  }
  // island radius by level: same added area each level to Lv 60 (x2 there); after 60 the land grows WITH the tree, x G(L), so the
  // roots (which scale with the tree) always lie on ground (메인 결정 2026-12-04, replaces "then it stays"; the scene clamps at x4)
  // The land never grows by itself (user 2026-12-09: "땅의 크기는 레벨업으로 얻는 섬 키우기로 플레이어의 선택으로 되는 거지 자동으로 커지는 게 절대 아님").
  // The automatic rule of 2026-12-04 (x2 radius at Lv 60, then x G(L)) is removed; it is kept in backup/world_link_pre_noautoland_20261209.js.
  // Until the player's island-growing choice is built, the land keeps its starting size.
  function islandFor(L) { return 1; }
  // admin preview: show the tree as it would be at level L (growth by level, decision 6, and G(L) after 60); data unchanged
  function preview(fr, L, k) {
    try {
      /* the same law as the world (world_ui.js growthOf: square root of the level share, user 2026-12-20); the copy below only if that file is missing */
      var W = fr.contentWindow, GL = window.DT_WORLD_UI && window.DT_WORLD_UI._logic, r = Math.sqrt(Math.max(0, Math.min(1, (L - 1) / 59))) * (1 + 0.15 * Math.log(Math.max(1, k || 1)));
      var g = GL && GL.growthOf ? GL.growthOf(L, k) : 0.3 + 0.7 * Math.min(1, r);
      W.__dtPreview = L; W.dreamScene.set({ growth: g, islandScale: islandFor(L) });   // the land of that level too, or the roots hang past the edge
      return { growth: g, G: bigG(L) };
    } catch (e) { return null; }
  }
  window.DT_WORLD_LINK = { apply: apply, wave: wave, preview: preview, bigG: bigG, ELEMENT_KO: ELEMENT_KO, LEAF: LEAF, GROUND: GROUND };
})();
