// Snow that falls from the atmosphere (user, 2026-12-04: "눈이 대기에서 내려야지"). The scene's own snow was a cylinder of
// flakes over the island (radius 10.4, height 13) - snow appearing out of nothing around the tree. Here the flakes come out of
// the cloud band above the island (scene 6: the upper band starts at 0.16 R of the atmosphere sphere) and fall through the
// whole air around the camera, past the island, down to the sea of cloud below (0.10 R under the island), drifting with the
// wind. Snow is an atmospheric phenomenon, so it is drawn realistic (soft round flakes), like the sky (decision 23: 하늘·구름·
// 대기 현상은 실사). How much falls follows the scene's own snowfall value (winter); the snow-day rule (decision 113) comes later.
// Presentation only. Applied through the scene's handle (vendor stays byte-identical).
(function () {
  "use strict";
  var MOBILE = typeof navigator !== "undefined" && /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent || "");
  var N = MOBILE ? 2600 : 6000;

  // atmo: { R: atmosphere radius in scene-6 units, k: scene-6 units per scene unit }
  function apply(ctx, fr, atmo) {
    var Wn, D, T;
    try { Wn = fr.contentWindow; D = Wn.dreamScene.debug; T = Wn.THREE; } catch (e) { return null; }
    if (!D || !D.FX || !D.Sky || !D.Sky.dome || !T || D.FX.__dtSnow) return null;
    D.FX.__dtSnow = true;
    var FX = D.FX, scene = D.Sky.dome.parent;
    var top = 0.16 * atmo.R / atmo.k, bottom = -0.10 * atmo.R / atmo.k;   // cloud base above, cloud sea below (scene units)
    // the scene's cylinder of flakes stays hidden (every new one too)
    function hideOld() {
      var s = FX.snow;
      if (s && !s.__dtHidden) { s.__dtHidden = true; try { Object.defineProperty(s, "visible", { configurable: true, get: function () { return false; }, set: function () {} }); } catch (e) { s.visible = false; } }
    }
    hideOld();
    // flakes: a box around the camera that wraps as it falls, so snow is everywhere in the air, near and far
    var g = new T.BufferGeometry(), pos = new Float32Array(N * 3), seed = new Float32Array(N);
    var h = 2166136261 >>> 0;
    function rnd() { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return (h >>> 0) / 4294967296; }   // seeded, deterministic
    for (var i = 0; i < N; i++) { pos[i * 3] = rnd(); pos[i * 3 + 1] = rnd(); pos[i * 3 + 2] = rnd(); seed[i] = rnd(); }
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("aSeed", new T.BufferAttribute(seed, 1));
    var BOX = MOBILE ? 46 : 60;
    var U = { uTime: { value: 0 }, uCam: { value: new T.Vector3() }, uBox: { value: BOX }, uTop: { value: top }, uBottom: { value: bottom },
              uAmount: { value: 0 }, uWind: { value: new T.Vector2(0.6, 0.25) }, uPx: { value: 1 } };
    var mat = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: true,
      vertexShader: [
        "attribute float aSeed; uniform float uTime, uBox, uTop, uBottom, uAmount, uPx; uniform vec3 uCam; uniform vec2 uWind; varying float vA;",
        "void main(){",
        "  float speed = 1.1 + 0.9*aSeed;",                                             // terminal speed of snowflakes ~1-2 m/s (scene units ~ m)
        "  vec3 p = position*uBox;",
        "  p.y -= uTime*speed; p.xz += uWind*uTime*(0.7 + 0.6*aSeed) + vec2(sin(uTime*0.7 + aSeed*40.0), cos(uTime*0.5 + aSeed*31.0))*0.35;",
        "  vec3 base = uCam - vec3(uBox*0.5);",
        "  vec3 w = base + mod(p - base, vec3(uBox));",                                   // wrap around the camera: the air is full everywhere
        "  float on = step(aSeed, uAmount) * smoothstep(uTop, uTop - 6.0, w.y) * smoothstep(uBottom, uBottom + 6.0, w.y);",   // only between the clouds
        "  vec3 d = w - uCam; float edge = 1.0 - smoothstep(0.38, 0.5, max(abs(d.x), max(abs(d.y), abs(d.z)))/uBox);",
        "  vec4 mv = viewMatrix*vec4(w, 1.0); gl_Position = projectionMatrix*mv;",
        "  float dist = -mv.z; gl_PointSize = on*edge > 0.001 ? clamp(uPx*(0.09 + 0.06*aSeed)*300.0/max(dist, 0.5), 1.0, 9.0) : 0.0;",
        "  vA = on*edge*clamp(1.6 - dist/(uBox*0.6), 0.25, 1.0); }"].join("\n"),
      fragmentShader: "varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if(r > 0.25) discard; float a = smoothstep(0.25, 0.0, r)*vA; gl_FragColor = vec4(vec3(0.96, 0.97, 1.0), a*0.95); }" });
    var flakes = new T.Points(g, mat);
    flakes.frustumCulled = false; flakes.renderOrder = 5;
    var t0 = performance.now();
    flakes.onBeforeRender = function (r, s, cam) {
      U.uTime.value = (performance.now() - t0) / 1000;
      U.uCam.value.copy(cam.position);
      U.uPx.value = r.getPixelRatio() * (r.domElement.height / r.getPixelRatio()) / 900;
      var sf = FX.U && FX.U.uSnowfall ? FX.U.uSnowfall.value : 0;                     // the scene's own snowfall (winter)
      U.uAmount.value = Math.min(1, sf * 1.1);                                       // 0 = no snow (the flakes shrink to nothing)
      hideOld();
    };
    scene.add(flakes);
    ctx.log("world", "눈: 구름층(위 " + top.toFixed(0) + ")에서 구름 바다(아래 " + bottom.toFixed(0) + ")까지 대기 전체에서 내림, 눈송이 " + N + "개");
    return { top: top, bottom: bottom, n: N };
  }
  window.DT_WEATHER_LINK = { apply: apply };
})();
