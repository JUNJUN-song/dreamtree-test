// Test scene 6's sky shaders, copied VERBATIM by tools/extract_sky6 from genesis_validation/out/bench/index.html (the scene
// the user tested on the iPhone: atmosphere sphere around the island, scattering, two cloud bands + high clouds, light
// shafts). Do not edit by hand. Source sha256 5de790f66f6f1f1e609c22431449b7ff765560c808b59df63f090d1105e76b39
(function () {
  "use strict";
  var RAY = "uniform mat4 uInvProj; uniform mat4 uCamWorld; vec3 viewDir(vec2 uv){ vec4 v = uInvProj * vec4(uv*2.0-1.0, 1.0, 1.0); v /= v.w; return normalize((uCamWorld * vec4(v.xyz, 0.0)).xyz); }\n";
  var ATM_FRAG = [
"varying vec2 vUv; uniform vec3 uSun; uniform float uTime; uniform vec3 uCamPos; uniform float uR; uniform vec3 uBR; uniform float uBM; uniform float uHR; uniform float uHM; uniform float uDens; uniform float uThL; uniform float uThU; uniform float uThF; uniform float uThH;", RAY,
"const float PI = 3.14159265; const vec3 SUNC = vec3(1.0,0.86,0.7)*9.0; const vec3 AMB = vec3(0.35,0.45,0.62)*1.6;",
"vec2 rs(vec3 ro, vec3 rd, float r){ float b = dot(ro,rd); float c = dot(ro,ro)-r*r; float d = b*b-c; if(d<0.0) return vec2(1e9,-1e9); d = sqrt(d); return vec2(-b-d, -b+d); }",
"// The atmosphere is a sphere of radius uR around the floating island (centre = world origin, island at y = 0).",
"// Density falls with height inside it: exp(-y/H). Looking down goes through the denser lower part.",
"vec3 sky(vec3 ro, vec3 rd){ float tmax = max(rs(ro,rd,uR).y, 0.0); float ds = tmax/float(VS); vec3 sR = vec3(0.0), sM = vec3(0.0); float oR = 0.0, oM = 0.0; float mu = dot(rd,uSun);",
" float pR = 3.0/(16.0*PI)*(1.0+mu*mu); float g = 0.8; float pM = 3.0/(8.0*PI)*((1.0-g*g)*(1.0+mu*mu))/((2.0+g*g)*pow(1.0+g*g-2.0*g*mu,1.5));",
" for(int i=0;i<VS;i++){ vec3 p = ro + rd*(ds*(float(i)+0.5)); float hr = exp(-p.y/uHR)*ds, hm = exp(-p.y/uHM)*ds; oR += hr; oM += hm;",
"  float dl = max(rs(p,uSun,uR).y, 0.0)/float(LS); float lR = 0.0, lM = 0.0;",
"  for(int j=0;j<LS;j++){ vec3 q = p + uSun*(dl*(float(j)+0.5)); lR += exp(-q.y/uHR)*dl; lM += exp(-q.y/uHM)*dl; }",
"  vec3 att = exp(-(uBR*(oR+lR) + uBM*1.1*(oM+lM))); sR += att*hr; sM += att*hm; }",
" return 12.0*(sR*uBR*pR + sM*uBM*pM); }",
"float hsh(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }",
"float vn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);",
" return mix(mix(mix(hsh(i),hsh(i+vec3(1,0,0)),f.x), mix(hsh(i+vec3(0,1,0)),hsh(i+vec3(1,1,0)),f.x), f.y), mix(mix(hsh(i+vec3(0,0,1)),hsh(i+vec3(1,0,1)),f.x), mix(hsh(i+vec3(0,1,1)),hsh(i+vec3(1,1,1)),f.x), f.y), f.z); }",
"float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<OCT;i++){ s += a*vn(p); p = p*2.02 + vec3(1.7,9.2,3.1); a *= 0.5; } return s; }",
"// Clouds live inside the sphere in two bands, one below the island (a sea of cloud) and one above; they fade at the sphere's edge.",
"float dens(vec3 p){ float r = length(p)/uR; float y = p.y/uR; vec3 q = p*(6.0/uR) + vec3(uTime*0.02, 0.0, uTime*0.008);",
" float band = smoothstep(-0.42,-0.36,y)*smoothstep(-0.10,-0.16,y) + 0.7*smoothstep(0.16,0.22,y)*smoothstep(0.40,0.34,y);",
" return clamp((fbm(q)-(y < 0.0 ? uThL : uThU))*3.0, 0.0, 1.0)*band*smoothstep(0.98,0.85,r); }",   // thresholds 0.48 = scene 6
"float hg(float mu, float g){ return (1.0-g*g)/(4.0*PI*pow(1.0+g*g-2.0*g*mu,1.5)); }",
"vec3 panoDir(vec2 uv){ float lon = (uv.x*2.0-1.0)*PI; float lat = (uv.y-0.5)*PI; return vec3(cos(lat)*cos(lon), sin(lat), cos(lat)*sin(lon)); }",
"void main(){",
"#ifdef PANO",
" vec3 rd = panoDir(vUv);",
"#else",
" vec3 rd = viewDir(vUv);",
"#endif",
" vec3 ro = uCamPos; float tmax = max(rs(ro,rd,uR).y, 0.0); vec3 col = sky(ro, rd); float mu = dot(rd,uSun); float Tc = 1.0;",
" if(mu > 0.99985) col += vec3(60.0,50.0,40.0);",
"#ifdef HIGHC",
" // High clouds (design, 2026-12-03): one thin layer at 0.62 R above the lower clouds, streaks stretched along the wind (x).",
" // Same treatment as scene 6's flat cloud layer (its colour and its density rule); drawn behind the lower clouds.",
" if(rd.y > 1e-4){ float thh = (0.62*uR - ro.y)/rd.y; if(thh > 0.0 && thh < tmax){ vec3 ph = ro + rd*thh;",
"  float nh = fbm(vec3(ph.x*(1.5/uR) + uTime*0.03, 11.02, ph.z*(8.0/uR)));",
"  float aH = 1.0 - pow(1.0 - 0.15*clamp((nh - uThH)*3.0, 0.0, 1.0)*smoothstep(0.98,0.8,length(ph)/uR), uDens);",
"  col = mix(col, SUNC*hg(mu,0.85)*0.05 + AMB*0.6, aH); Tc *= 1.0 - aH; } }",
"#endif",
"#if CS == 0",
" for(int b=0;b<2;b++){ float yp = (b==0 ? -0.26 : 0.28)*uR; if(abs(rd.y) < 1e-4) continue; float t = (yp-ro.y)/rd.y; if(t <= 0.0 || t > tmax) continue; vec3 p = ro + rd*t;",
"  float a = clamp((fbm(vec3(p.xz*(6.0/uR) + uTime*0.02, float(b)*3.1))-uThF)*3.0, 0.0, 1.0)*smoothstep(0.98,0.8,length(p)/uR)*(b==0 ? 1.0 : 0.7);",
"  float ad = 1.0 - pow(1.0 - a*0.85, uDens);",   // particle density xD: the layer's transmittance to the power D (Beer-Lambert)
"  col = mix(col, SUNC*hg(mu,0.85)*0.05 + AMB*0.6, ad); Tc *= 1.0 - ad; }",
"#else",
" float T = 1.0; vec3 L = vec3(0.0); float ph = hg(mu,0.85)*0.7 + hg(mu,-0.2)*0.3; float sig = 40.0*uDens/uR; float lstep = 0.04*uR;",   // uDens: particle density (design)
" for(int b=0;b<2;b++){ float y0 = (b==0 ? -0.42 : 0.16)*uR, y1 = (b==0 ? -0.10 : 0.40)*uR; float ta = 0.0, tb = tmax;",
"  if(abs(rd.y) < 1e-4){ if(ro.y < y0 || ro.y > y1) continue; } else { float a1 = (y0-ro.y)/rd.y, a2 = (y1-ro.y)/rd.y; ta = max(0.0, min(a1,a2)); tb = min(tmax, max(a1,a2)); }",
"  if(tb <= ta) continue; float dt = (tb-ta)/float(CS/2);",
"  for(int i=0;i<CS/2;i++){ vec3 p = ro + rd*(ta + dt*(float(i)+0.5)); float d = dens(p); if(d > 0.001){ float ld = 0.0;",
"   for(int j=0;j<LC;j++){ ld += dens(p + uSun*(lstep*float(j+1))); } float sunT = exp(-sig*ld*lstep); float ext = 1.0 - exp(-sig*d*dt);",
"   L += T*ext*(SUNC*sunT*ph*0.35 + AMB*0.35); T *= 1.0-ext; if(T < 0.02) break; } }",
" }",
" col = col*T + L; Tc *= T;",
"#endif",
" gl_FragColor = vec4(col, Tc); }"].join("\n");
  var DIRUV = "const float PI2 = 6.2831853; vec2 dirUV(vec3 d){ return vec2(atan(d.z, d.x)/PI2 + 0.5, asin(clamp(d.y,-1.0,1.0))/3.14159265 + 0.5); }\n";
  var BLUR_FRAG = "varying vec2 vUv; uniform sampler2D tMask; uniform vec2 uSunUV; void main(){ vec2 d = (vUv-uSunUV)*(0.95/float(NS)); vec2 uv = vUv; vec3 c = vec3(0.0); float w = 1.0; for(int i=0;i<NS;i++){ uv -= d; if(uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break; c += texture2D(tMask, uv).rgb*w; w *= 0.965; } gl_FragColor = vec4(c/float(NS)*1.8, 1.0); }";
  window.DT_SKY6 = { RAY: RAY, ATM_FRAG: ATM_FRAG, DIRUV: DIRUV, BLUR_FRAG: BLUR_FRAG, SOURCE_SHA256: "5de790f66f6f1f1e609c22431449b7ff765560c808b59df63f090d1105e76b39" };
})();
