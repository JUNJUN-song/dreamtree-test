// Realistic sky in the block world = test scene 6 (genesis_validation/out/bench/index.html), the sky the user tested on the
// iPhone and approved (decisions 22, 23, 103, 112, 112-1, 114-1, 117; Monday spec 2026-11-30). Its shaders are copied verbatim
// into app/sky_scene6.js (tools/extract_sky6.py) and run here through the scene's own handle (vendor stays byte-identical):
//   - atmosphere: one sphere around the floating island, radius = 40 x the island radius (the value the user tested on the
//     iPhone, decision 112-1), density exp(-y/H), H = R/2 Rayleigh and R/4 Mie, coefficients giving Earth's zenith optical
//     depths; single scattering per direction, Rayleigh + Mie phase, Beer-Lambert
//   - clouds: scene 6's volumetric cloud bands below the island (sea of cloud) and above it, ray-marched with light marching,
//     plus the high streak layer; particle density x4 (decision 117); scene 6's cover thresholds
//   - optimised sky (decision 114-1): the atmosphere and clouds are computed into a panorama around the island (viewpoint the
//     island's middle) and refreshed 1/16 per frame; the screen only looks the panorama up
//   - light shafts (decision 112-1 fix): source = sunlight around the sun that passed the clouds (panorama alpha = cloud
//     transmittance x pow(mu,400)*4 + pow(mu,48)*0.6), blocked by what stands in front of the sky, radial blur toward the
//     sun's screen position (decay 0.965, x1.8), added with min(0.6, facing): they appear, move and fade with the sun, the
//     view and the clouds
//   - the sun: its real position from the device clock at the reference place Seoul (decision 16); the scene's sunlight and
//     shadows follow it while it is up; at night the scene's own night sky shows (night sky: app/night_link.js)
// Presentation only.
(function () {
  "use strict";
  var SEOUL = { lat: 37.5665, lon: 126.9780, name: "서울(기준)" };
  var RAD = Math.PI / 180, ISLAND_R_BENCH = 24, ATM_FACTOR = 29, CDENS = 4, PANO_SLICES = 16;   // 29 x the island: the lower end of the user's 29-40 (40 looked empty)
  var MOBILE = typeof navigator !== "undefined" && /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent || "");
  // scene 6 levels: phones = Standard (volumetric clouds; the user's iPhone ran it at 52-60 fps), others = High
  // the atmosphere is computed per screen direction (scene 6 atmMat, not the panorama: a panorama magnified by the narrow
  // camera looked blurred next to the crisp blocks); div = the atmosphere pass resolution divisor (scene 6 atmDiv)
  var LEVEL = MOBILE ? { VS: 12, LS: 4, CS: 24, LC: 2, OCT: 4, raysN: 32, div: 3 } : { VS: 16, LS: 6, CS: 40, LC: 4, OCT: 4, raysN: 48, div: 2 };

  // solar position (low-precision almanac formula, ~0.01 deg)
  function sunPosition(ms, lat, lon) {
    var d = ms / 86400000 + 2440587.5 - 2451545.0;
    var g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
    var L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
    var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    var gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
    var H = (gmst * 15 + lon) * RAD - ra, la = lat * RAD;
    var el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
    var az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));   // from north, clockwise
    return { el: el, az: az };
  }

  // scene 6's single scattering on the CPU for a few directions (the same formula as ATM_FRAG's sky(), 16 x 4 steps)
  function norm3(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function rsJ(ro, rd, r) { var b = dot3(ro, rd), c = dot3(ro, ro) - r * r, d = b * b - c; if (d < 0) return [1e9, -1e9]; d = Math.sqrt(d); return [-b - d, -b + d]; }
  function skyJS(ro, rd, sd, P) {
    var tmax = Math.max(rsJ(ro, rd, P.R)[1], 0), VSj = 16, LSj = 4, ds = tmax / VSj, sR = [0, 0, 0], sM = [0, 0, 0], oR = 0, oM = 0, mu = dot3(rd, sd), g = 0.8;
    var pR = 3 / (16 * Math.PI) * (1 + mu * mu), pM = 3 / (8 * Math.PI) * ((1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
    for (var i = 0; i < VSj; i++) {
      var p = [ro[0] + rd[0] * ds * (i + 0.5), ro[1] + rd[1] * ds * (i + 0.5), ro[2] + rd[2] * ds * (i + 0.5)], hr = Math.exp(-p[1] / P.HR) * ds, hm = Math.exp(-p[1] / P.HM) * ds; oR += hr; oM += hm;
      var dl = Math.max(rsJ(p, sd, P.R)[1], 0) / LSj, lR = 0, lM = 0;
      for (var j = 0; j < LSj; j++) { var qy = p[1] + sd[1] * dl * (j + 0.5); lR += Math.exp(-qy / P.HR) * dl; lM += Math.exp(-qy / P.HM) * dl; }
      for (var k = 0; k < 3; k++) { var att = Math.exp(-(P.BR[k] * (oR + lR) + P.BM * 1.1 * (oM + lM))); sR[k] += att * hr; sM[k] += att * hm; }
    }
    return [0, 1, 2].map(function (k) { return 12 * (sR[k] * P.BR[k] * pR + sM[k] * P.BM * pM); });
  }
  function transmit(ro, sd, P) {
    var dl = Math.max(rsJ(ro, sd, P.R)[1], 0) / 24, oR = 0, oM = 0;
    for (var j = 0; j < 24; j++) { var y = ro[1] + sd[1] * dl * (j + 0.5); oR += Math.exp(-y / P.HR) * dl; oM += Math.exp(-y / P.HM) * dl; }
    return [0, 1, 2].map(function (k) { return Math.exp(-(P.BR[k] * oR + P.BM * 1.1 * oM)); });
  }

  var VERT_Q = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  var VERT_DOME = "varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";

  function apply(ctx, fr) {
    var Wn, D, T, S6 = window.DT_SKY6;
    try { Wn = fr.contentWindow; D = Wn.dreamScene.debug; T = Wn.THREE; } catch (e) { return null; }
    if (!S6 || !D || !D.Sky || !D.Sky.dome || !D.Post || !T || D.Sky.__dtSky) return null;
    var Sky = D.Sky, P = D.Post, place = SEOUL;
    try { if (D.CLOCK) D.CLOCK.now = function () { return new Date((ctx.skyClock || ctx.clock)()); }; } catch (e) { /* older scene */ }
    var R = ATM_FACTOR * ISLAND_R_BENCH, HR = R / 2, HM = R / 4, kR = HR * (1 - Math.exp(-R / HR)), kM = HM * (1 - Math.exp(-R / HM));
    var sun = new T.Vector3(0, 1, 0);
    // ---- scene 6 atmosphere uniforms (setAtmosphere(40), CDENS 4, thresholds as scene 6) ----
    var AU = { uSun: { value: sun }, uTime: { value: 0 }, uCamPos: { value: new T.Vector3(0, 6, 0) }, uInvProj: { value: new T.Matrix4() }, uCamWorld: { value: new T.Matrix4() },
               uR: { value: R }, uBR: { value: new T.Vector3(0.046 / kR, 0.108 / kR, 0.265 / kR) }, uBM: { value: 0.012 / kM }, uHR: { value: HR }, uHM: { value: HM },
               uDens: { value: CDENS }, uThL: { value: 0.48 }, uThU: { value: 0.48 }, uThF: { value: 0.48 }, uThH: { value: 0.52 } };
    var r = P.r, halfOK = r && (r.capabilities.isWebGL2 || r.extensions.has("OES_texture_half_float"));
    var RTT = halfOK ? T.HalfFloatType : T.UnsignedByteType;
    var pano = new T.WebGLRenderTarget(4, 4, { type: RTT, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false });   // the screen-space atmosphere (resized to the frame / div)
    var panoMat = new T.ShaderMaterial({ vertexShader: VERT_Q, fragmentShader: S6.ATM_FRAG, uniforms: AU, depthWrite: false, depthTest: false,
      defines: { VS: LEVEL.VS, LS: LEVEL.LS, CS: LEVEL.CS, LC: LEVEL.LC, OCT: LEVEL.OCT, HIGHC: 1 } });   // per view direction (no PANO)
    var qScene = new T.Scene(), qCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2), panoMat);
    quad.frustumCulled = false; qScene.add(quad);
    var panoFull = true, slice = 0, rounds = 0;
    // ---- the dome: looks the panorama up (scene 6 bgPanoMat), the real-size sun disc, blended out at night ----
    var DU = { tPano: { value: pano.texture }, uSun: { value: sun }, uDay: { value: 1 }, uReady: { value: 0 }, uRes: { value: new T.Vector2(1, 1) } };
    var domeMat = new T.ShaderMaterial({ uniforms: DU, vertexShader: VERT_DOME, side: T.BackSide, transparent: false, depthWrite: false, depthTest: false,
      blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor,
      fragmentShader: ["varying vec3 vWorld; uniform sampler2D tPano; uniform vec3 uSun; uniform float uDay; uniform float uReady; uniform vec2 uRes;", S6.DIRUV,
        "void main(){ vec3 rd = normalize(vWorld - cameraPosition); vec4 p = texture2D(tPano, gl_FragCoord.xy / uRes); vec3 col = p.rgb*0.9;",   // scene 6 composite h *= 0.9
        " if(dot(rd, uSun) > 0.99998918) col += vec3(60.0,50.0,40.0)*p.a;",   // the real sun disc (0.53 deg), through the clouds
        " gl_FragColor = vec4(col, uDay*uReady);", " #include <tonemapping_fragment>", " #include <encodings_fragment>", "}"].join("\n") });
    var dome = new T.Mesh(new T.SphereGeometry(880, 48, 24), domeMat);
    dome.renderOrder = -9.5; dome.frustumCulled = false;                 // over the designed dome (-10), under the stars (-9)
    var t0 = performance.now();
    dome.onBeforeRender = function (rr, s, cam) { dome.position.copy(cam.position); };
    Sky.dome.parent.add(dome);
    // ---- each frame: one slice of the panorama (all of it on the first frame), as scene 6's optimised sky ----
    var origRender = P.render;
    P.render = function (scene, camera) {
      P.__dtCam = camera;
      try {
        AU.uTime.value = (performance.now() - t0) / 1000;
        var rr = P.r, prev = rr.getRenderTarget(), M = P.main;
        if (M) {
          var w = Math.max(2, Math.round(M.width / LEVEL.div)), h = Math.max(2, Math.round(M.height / LEVEL.div));
          if (pano.width !== w || pano.height !== h) pano.setSize(w, h);
          DU.uRes.value.set(M.width, M.height);
          camera.updateMatrixWorld();
          AU.uInvProj.value.copy(camera.projectionMatrixInverse); AU.uCamWorld.value.copy(camera.matrixWorld);   // view rays from this camera; viewpoint the island middle
          rr.setRenderTarget(pano); rr.render(qScene, qCam); rr.setRenderTarget(prev);
          DU.uReady.value = Math.min(1, DU.uReady.value + 0.06);
        }
      } catch (e) { /* keep drawing the scene */ }
      return origRender.apply(this, arguments);
    };
    // ---- light shafts (scene 6 maskPanoMat + blurMat + composite) ----
    installRays(T, P, sun, pano, S6, DU);
    // ---- the sun: real position, refreshed every 20 s ----
    var last = null;
    function update() {
      if (!fr.isConnected) return;
      var p = sunPosition((ctx.skyClock || ctx.clock)(), place.lat, place.lon), ce = Math.cos(p.el);
      sun.set(Math.sin(p.az) * ce, Math.sin(p.el), -Math.cos(p.az) * ce).normalize();   // scene axes: north = -z, east = +x
      DU.uDay.value = Math.max(0, Math.min(1, (p.el / RAD + 8) / 8));                  // from civil twilight up the computed sky covers the night sky
      if (last && Math.abs(last.el - p.el) > 0.0005) panoFull = true;
      last = p;
      try { lightColors(); } catch (e) { /* keep the scene colours */ }
      setTimeout(update, 20000);
    }
    update();
    // the island is lit by the same atmosphere (spec: "하늘·구름·빛줄기·물·나무와 지형의 조명은 한 번 계산한 대기 광학 결과를
    // 함께 쓴다"): the sunlight's colour = the sun after the atmosphere along its path (Beer-Lambert), the sky light from above
    // = the computed zenith colour, the light from below = the computed horizon mixed with the sea of cloud; recomputed with
    // the sun (every 20 s). Intensities stay the scene's own (its time of day), only the colours come from the sky.
    var LC = { sun: new T.Color(1, 1, 1), sky: new T.Color(1, 1, 1), gnd: new T.Color(1, 1, 1), fill: new T.Color(1, 1, 1), ok: false };
    function lightColors() {
      var P = { R: R, HR: HR, HM: HM, BR: [0.046 / kR, 0.108 / kR, 0.265 / kR], BM: 0.012 / kM }, ro = [0, 6, 0], sd = [sun.x, sun.y, sun.z];
      var Tr = transmit(ro, sd, P), zen = skyJS(ro, [0, 1, 0], sd, P), hor = [0, 0, 0];
      [[1, 0.09, 0], [-1, 0.09, 0], [0, 0.09, 1], [0, 0.09, -1]].forEach(function (d) { var c = skyJS(ro, norm3(d), sd, P); hor[0] += c[0] / 4; hor[1] += c[1] / 4; hor[2] += c[2] / 4; });
      function set(col, v, sat) { var m = Math.max(v[0], v[1], v[2], 1e-6), r = v[0] / m, g = v[1] / m, b = v[2] / m, l = (r + g + b) / 3; col.setRGB(l + (r - l) * sat, l + (g - l) * sat, l + (b - l) * sat); }
      set(LC.sun, Tr, 1); set(LC.sky, zen, 0.85); set(LC.fill, hor, 0.8);
      set(LC.gnd, [hor[0] * 0.6 + 0.4, hor[1] * 0.6 + 0.4, hor[2] * 0.6 + 0.4], 0.7);
      LC.ok = true;
    }
    var origApply = Sky.apply;
    Sky.apply = function (S) {
      if (last && last.el > 0.02) {
        var S2 = Object.create(S); S2.el = last.el; S2.az = Math.atan2(sun.x, sun.z);
        if (LC.ok) { S2.sun = LC.sun; S2.hemiSky = LC.sky; S2.hemiGnd = LC.gnd; S2.fill = LC.fill; }
        return origApply.call(this, S2);
      }
      return origApply.call(this, S);
    };
    Sky.__dtSky = true;
    // snow from the atmosphere (app/weather_link.js): the scene's island radius is about 10.4 scene units (its snow and
    // terrain radius) = scene 6's island radius 24
    try { if (window.DT_WEATHER_LINK) window.DT_WEATHER_LINK.apply(ctx, fr, { R: R, k: ISLAND_R_BENCH / 10.4 }); } catch (e) { ctx.log("error", "눈 연결 실패: " + (e.message || e)); }
    // the tree's heart: the personal resonance atom from the saju (app/resonance_core.js)
    try { if (window.DT_RESONANCE_CORE) window.DT_RESONANCE_CORE.apply(ctx, fr); } catch (e) { ctx.log("error", "개인 공명 원자 실패: " + (e.message || e)); }
    ctx.log("world", "실사 하늘(시험 장면 6 그대로): 대기 구 반지름 = 섬 × " + ATM_FACTOR + ", 입체 구름 두 띠 + 높은 구름, 밀도 ×" + CDENS + ", 파노라마 " + LEVEL.pano + ", 태양 " + place.name + " 고도 " + (last.el / RAD).toFixed(1) + "°");
    return { el: last.el / RAD, az: (last.az / RAD + 360) % 360 };
  }

  function installRays(T, P, sun, pano, S6, DU) {
    if (!P.final || P.__dtRays) return;
    P.__dtRays = true;
    // mask (scene 6 maskPanoMat): sunlight around the sun times the cloud transmittance of the panorama; where the frame shows
    // something in front of the sky (the island, the tree) it is blocked (no depth texture here: much darker than the
    // computed sky in that direction = something in front)
    var MU = { tPano: { value: pano.texture }, tex: { value: null }, uSun: { value: sun }, uInvProj: { value: new T.Matrix4() }, uCamWorld: { value: new T.Matrix4() } };
    var maskMat = new T.ShaderMaterial({ uniforms: MU, vertexShader: VERT_Q, depthTest: false, depthWrite: false,
      fragmentShader: ["varying vec2 vUv; uniform sampler2D tPano; uniform sampler2D tex; uniform vec3 uSun;", S6.RAY, S6.DIRUV,
        "void main(){ vec3 rd = viewDir(vUv); float mu = max(dot(rd,uSun),0.0); float glow = pow(mu, 400.0)*4.0 + pow(mu, 48.0)*0.6;",
        " if(glow < 1e-4){ gl_FragColor = vec4(0.0,0.0,0.0,1.0); return; }",
        " vec4 sky = texture2D(tPano, vUv); vec3 c = texture2D(tex, vUv).rgb;",
        " float skyL = max(dot(sky.rgb, vec3(0.2126,0.7152,0.0722)), 1e-3); float l = dot(c, vec3(0.2126,0.7152,0.0722));",
        " float occ = smoothstep(0.2, 0.45, l / (skyL/(1.0+skyL)));",
        " gl_FragColor = vec4(vec3(1.0,0.9,0.75)*glow*sky.a*occ, 1.0); }"].join("\n") });
    var blurMat = new T.ShaderMaterial({ uniforms: { tMask: { value: null }, uSunUV: { value: new T.Vector2() } }, defines: { NS: LEVEL.raysN },
      vertexShader: VERT_Q, fragmentShader: S6.BLUR_FRAG, depthTest: false, depthWrite: false });
    [P.final, P.finalTilt].forEach(function (m) {
      if (!m) return;
      m.uniforms.tRays = { value: null }; m.uniforms.uRay = { value: 0 };
      // the frame here is already tone-mapped (scene 6 added the HDR rays before its tone curve): the same rays, compressed
      m.fragmentShader = m.fragmentShader.replace("uniform float uStrength, uVig;", "uniform float uStrength, uVig; uniform sampler2D tRays; uniform float uRay;")
                                         .replace("c += b * uStrength;", "c += b * uStrength; vec3 ry = texture2D(tRays, vUv).rgb * uRay * 0.9; c += ry / (1.0 + ry);");
      m.needsUpdate = true;
    });
    var rtM = null, rtB = null, v = new T.Vector3(), fwd = new T.Vector3();
    function rts(w, h) {
      if (rtM && rtM.width === w && rtM.height === h) return;
      if (rtM) { rtM.dispose(); rtB.dispose(); }
      var o = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, depthBuffer: false };
      rtM = new T.WebGLRenderTarget(w, h, o); rtB = new T.WebGLRenderTarget(w, h, o);
    }
    var origPass = P.pass;
    P.pass = function (mat, target) {
      if ((mat === P.final || mat === P.finalTilt) && P.main && P.__dtCam) {
        var cam = P.__dtCam; cam.getWorldDirection(fwd);
        var facing = fwd.dot(sun), k = facing > 0 ? Math.min(0.6, facing) * DU.uDay.value : 0;   // scene 6: uRay = min(0.6, facing)
        mat.uniforms.uRay.value = k;
        if (k > 0.002) {
          rts(Math.max(2, P.main.width >> 1), Math.max(2, P.main.height >> 1));                  // scene 6 raysDiv 2
          MU.tex.value = P.main.texture; MU.uInvProj.value.copy(cam.projectionMatrixInverse); MU.uCamWorld.value.copy(cam.matrixWorld);
          origPass.call(P, maskMat, rtM);
          v.copy(sun).multiplyScalar(1000).add(cam.position).project(cam);
          blurMat.uniforms.tMask.value = rtM.texture; blurMat.uniforms.uSunUV.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
          origPass.call(P, blurMat, rtB);
          mat.uniforms.tRays.value = rtB.texture;
        }
      }
      return origPass.call(this, mat, target);
    };
  }
  window.DT_SKY_LINK = { apply: apply, sunPosition: sunPosition, ATM_FACTOR: ATM_FACTOR };
})();
