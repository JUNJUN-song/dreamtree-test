/* GSM-2 for JavaScript: the Genesis standard arithmetic, bit-identical in every engine (V8, JavaScriptCore, SpiderMonkey).

Why: the Math functions of browsers are not correctly rounded and differ in the last bits between engines (measured
2026-12-02: Chrome V8 and iPhone Safari disagree on sin, cos, tan, exp, expm1, log, pow and atan2; decisions file item 99).
The Python Core avoids this with genesis_core/detmath.py (GSM-2): every elementary function returns the binary64 nearest
to the exact real value. This file does the same in JavaScript with integer arithmetic only (BigInt), so that the result
does not depend on the engine: the value is computed in fixed point with a stated error bound and rounded to the nearest
double when both ends of the error interval round to the same double; otherwise the precision is raised and the step
repeated (Ziv's method). The nearest double is unique, so this must agree bit for bit with detmath.py.

Domains follow detmath.py: sin, cos refuse non-finite arguments; exp refuses x > 709.782712893384 and gives 0 below -745.2;
expm1 and tanh keep the sign of zero; powpos(x, y) needs x >= 0 finite, y finite (0**y = 0 for y > 0); atan2 refuses
non-finite arguments. tan and log follow the same rule (correctly rounded) for completeness.
*/
(function (root) {
  "use strict";
  var B0 = 0n, B1 = 1n, B2 = 2n;
  var dv = new DataView(new ArrayBuffer(8));
  var PI_DOUBLE = 3.141592653589793;

  function fail(code) { throw new RangeError(code); }

  // x = sign * man * 2^exp exactly (man < 2^53)
  function decompose(x) {
    dv.setFloat64(0, x);
    var hi = dv.getUint32(0), lo = dv.getUint32(4);
    var sign = hi >>> 31, e = (hi >>> 20) & 0x7ff;
    var man = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
    if (e === 0) return { sign: sign, man: man, exp: -1074 };
    return { sign: sign, man: man | (1n << 52n), exp: e - 1075 };
  }
  function bitlen(n) { if (n < B0) n = -n; return n === B0 ? 0 : n.toString(2).length; }
  function abs(n) { return n < B0 ? -n : n; }
  // floor(log2 |x|) for finite nonzero x
  function ilog2(x) { var d = decompose(x); return d.exp + bitlen(d.man) - 1; }
  // x as a fixed-point integer at scale S (value * 2^S), truncated toward zero; error < 1 unit
  function toFixed(x, S) {
    var d = decompose(x), k = d.exp + S, v = k >= 0 ? d.man << BigInt(k) : d.man >> BigInt(-k);
    return d.sign ? -v : v;
  }
  function pow2(k) {                          // exact 2^k for -1074 <= k <= 1023
    if (k > 1023) return Infinity;
    if (k < -1074) return 0;
    if (k >= -1022) { dv.setUint32(0, (k + 1023) << 20); dv.setUint32(4, 0); return dv.getFloat64(0); }
    var s = k + 1074;                          // subnormal: 2^-1074 * 2^s
    if (s >= 32) { dv.setUint32(0, 1 << (s - 32)); dv.setUint32(4, 0); } else { dv.setUint32(0, 0); dv.setUint32(4, (2 ** s) >>> 0); }
    return dv.getFloat64(0);
  }
  // the double nearest to N * 2^e (N a BigInt of any sign), ties to even
  function nearest(N, e) {
    if (N === B0) return 0;
    var neg = N < B0; if (neg) N = -N;
    var L = bitlen(N), top = e + L - 1;        // floor(log2 value)
    var keep = 53;
    if (top < -1022) keep = 53 - (-1022 - top);  // subnormal: fewer bits
    if (keep < 0) return neg ? -0 : 0;
    var drop = L - keep, q, last;
    if (drop <= 0) { q = N; last = e; }
    else {
      var db = BigInt(drop);
      q = N >> db; var rem = N - (q << db), half = B1 << (db - B1);
      if (rem > half || (rem === half && (q & B1) === B1)) q += B1;
      last = e + drop;
    }
    if (q === (B1 << 53n)) { q >>= B1; last += 1; }
    if (last + 52 > 1023 && bitlen(q) + last - 1 > 1023) return neg ? -Infinity : Infinity;
    // q < 2^53 exactly representable; q * 2^last is exact when representable; split the scaling to avoid
    // intermediate underflow or overflow
    var v = Number(q), a = last;
    while (a > 600) { v *= pow2(600); a -= 600; }
    while (a < -600) { v *= pow2(-600); a += 600; }
    v *= pow2(a);
    return neg ? -v : v;
  }
  // round N*2^e +- err*2^e; null when the two ends differ
  function decided(N, e, err) {
    var lo = nearest(N - err, e), hi = nearest(N + err, e);
    return Object.is(lo, hi) ? lo : null;
  }

  // ---------------------------------------------------------------- constants (fixed point, error < 1 unit)
  var cachePi = {}, cacheLn2 = {};
  function atanInv(n, S) {                     // atan(1/n) * 2^S, n a small integer, guard bits inside
    var G = 32n, s = BigInt(S) + G, one = B1 << s, N = BigInt(n), N2 = N * N;
    var term = one / N, sum = term, k = B1, sign = -1n;
    while (term !== B0) { term = term / N2; var t = term / (B2 * k + B1); sum += sign * t; sign = -sign; k += B1; }
    return sum >> G;
  }
  function atanhInv(n, S) {                    // atanh(1/n) * 2^S
    var G = 32n, s = BigInt(S) + G, one = B1 << s, N = BigInt(n), N2 = N * N;
    var term = one / N, sum = term, k = B1;
    while (term !== B0) { term = term / N2; sum += term / (B2 * k + B1); k += B1; }
    return sum >> G;
  }
  function piFixed(S) {                        // pi * 2^S (Machin), error < 2 units
    if (!cachePi[S]) cachePi[S] = 16n * atanInv(5, S + 8) - 4n * atanInv(239, S + 8) >> 8n;
    return cachePi[S];
  }
  function ln2Fixed(S) {                       // ln 2 = 2 atanh(1/3)
    if (!cacheLn2[S]) cacheLn2[S] = (B2 * atanhInv(3, S + 8)) >> 8n;
    return cacheLn2[S];
  }
  function isqrt(n) {                          // floor(sqrt(n)), n >= 0
    if (n < B2) return n;
    var x = B1 << BigInt((bitlen(n) >> 1) + 1);
    for (;;) { var y = (x + n / x) >> B1; if (y >= x) return x; x = y; }
  }
  function divRound(a, b) { var q = a / b, r = a - q * b; if (B2 * abs(r) >= abs(b)) q += ((a < B0) !== (b < B0)) ? -B1 : B1; return q; }

  // ---------------------------------------------------------------- exp
  // e^(Z * 2^-S) with Z carrying an absolute error of zErr units; returns {N, e, err}: value N * 2^e, error err * 2^e
  function expCore(Z, S, zErr) {
    var W = S + 48, Wb = BigInt(W), LN2 = ln2Fixed(W);
    var Zw = Z << 48n;
    var k = divRound(Zw, LN2);
    var R = Zw - k * LN2;                      // |R| <= ln2/2 (+ k units)
    var Rs = R >> 10n, one = B1 << Wb;         // r / 1024
    var sum = one, term = one, i = B1;
    while (term !== B0) { term = ((term * Rs) >> Wb) / i; sum += term; i += B1; }
    for (var j = 0; j < 10; j++) sum = (sum * sum) >> Wb;
    // relative error: from Z (zErr * 2^-S), from k * err(LN2) (|k| * 2^-W), from the series and squarings (< 2^-(W-20))
    var rel = BigInt(zErr) + 4n + (abs(k) >> 40n);   // in units of 2^-S
    var err = ((sum * rel) >> BigInt(S)) + 8n;
    return { N: sum, e: Number(k) - W, err: err };
  }
  function exp(x) {
    if (x !== x) fail("GSM_NAN");
    if (x === 0) return 1;
    if (x > 709.782712893384) fail("GSM_EXP_OVERFLOW");
    if (x < -745.2) return 0;
    for (var S = 96; S < 4000; S += 64) {
      var r = expCore(toFixed(x, S), S, 1), v = decided(r.N, r.e, r.err);
      if (v !== null) return v;
    }
    fail("GSM_ROUNDING_UNRESOLVED");
  }
  function expm1(x) {
    if (x !== x) fail("GSM_NAN");
    if (x === 0) return x;
    if (x > 709.782712893384) fail("GSM_EXP_OVERFLOW");
    if (x < -40) { /* e^x - 1 rounds to -1 + tiny: still use the general path */ }
    var extra = Math.max(0, -ilog2(x));
    for (var S = 96 + extra; S < 4000 + extra; S += 64) {
      var r = expCore(toFixed(x, S), S, 1);
      var oneN = r.e < 0 ? (B1 << BigInt(-r.e)) : null;
      var N, e;
      var err = r.err;
      if (oneN !== null) { N = r.N - oneN; e = r.e; } else { N = r.N; e = r.e; err = r.err + B1; }   // 1 is below one unit there
      var v = decided(N, e, err);
      if (v !== null) return v;
    }
    fail("GSM_ROUNDING_UNRESOLVED");
  }

  // ---------------------------------------------------------------- log
  function logFixed(x, W) {                    // ln x * 2^W for finite x > 0, error < 8 units
    var d = decompose(x), Wb = BigInt(W);
    var L = bitlen(d.man), E = d.exp + L - 1;  // x = M * 2^E, M in [1, 2)
    var mant = d.man, den = B1 << BigInt(L - 1);     // M = mant / den
    if (mant * mant > B2 * den * den) { den <<= B1; E += 1; }  // M in [sqrt(1/2), sqrt 2)
    var T = ((mant - den) << Wb) / (mant + den);
    var t2 = (T * T) >> Wb, term = T, sum = T, k = B1;
    var oneW = B1 << Wb;                          // truncating division: a negative term must also reach zero
    while (term !== B0) { term = (term * t2) / oneW; sum += term / (B2 * k + B1); k += B1; }
    return B2 * sum + BigInt(E) * ln2Fixed(W);
  }
  function log(x) {
    if (x !== x || x < 0) fail("GSM_LOG_DOMAIN");
    if (x === 0) return -Infinity;
    if (x === Infinity) return Infinity;
    if (x === 1) return 0;
    for (var W = 112; W < 4000; W += 64) {
      var E = Math.abs(ilog2(x)) + 1;
      var v = decided(logFixed(x, W), -W, BigInt(8 + E));
      if (v !== null) return v;
    }
    fail("GSM_ROUNDING_UNRESOLVED");
  }

  // ---------------------------------------------------------------- sine, cosine, tangent
  // returns {s, c} fixed at scale W for |x|, error < 6 units each
  function sincosFixed(ax, W) {
    var ex = Math.max(0, ilog2(ax)) + 8, Wx = W + ex, Wxb = BigInt(Wx), Wb = BigInt(W);
    var X = toFixed(ax, Wx), HP = piFixed(Wx + 2) >> 3n;   // pi/2 at scale Wx
    var k = divRound(X, HP), R = X - k * HP;
    var r = R >> BigInt(ex);                  // scale W
    var r2 = (r * r) >> Wb;
    var s = r, term = r, i = B1;
    while (term !== B0) { term = -((term * r2) >> Wb) / ((B2 * i) * (B2 * i + B1)); s += term; i += B1; }
    var one = B1 << Wb, c = one; term = one; i = B1;
    while (term !== B0) { term = -((term * r2) >> Wb) / ((B2 * i - B1) * (B2 * i)); c += term; i += B1; }
    var q = Number(((k % 4n) + 4n) % 4n);
    if (q === 0) return { s: s, c: c };
    if (q === 1) return { s: c, c: -s };
    if (q === 2) return { s: -s, c: -c };
    return { s: -c, c: s };
  }
  var TINY = Math.pow(2, -27);
  function sincos(x) {
    if (x !== x || x === Infinity || x === -Infinity) fail("GSM_TRIG_DOMAIN");
    if (-TINY < x && x < TINY) return [x, 1];
    var ax = Math.abs(x), neg = x < 0, sv = null, cv = null;
    for (var W = 112; W < 4000; W += 64) {
      var f = sincosFixed(ax, W);
      if (sv === null) sv = decided(f.s, -W, 8n);
      if (cv === null) cv = decided(f.c, -W, 8n);
      if (sv !== null && cv !== null) return [neg ? -sv : sv, cv];
    }
    fail("GSM_ROUNDING_UNRESOLVED");
  }
  function sin(x) { return sincos(x)[0]; }
  function cos(x) { return sincos(x)[1]; }
  function tan(x) {
    if (x !== x || x === Infinity || x === -Infinity) fail("GSM_TRIG_DOMAIN");
    if (x === 0) return x;
    var ax = Math.abs(x), neg = x < 0;
    for (var W = 112; W < 4000; W += 64) {
      var f = sincosFixed(ax, W), Wb = BigInt(W);
      if (abs(f.c) < 64n) continue;
      var T = (f.s << Wb) / f.c;
      var err = ((8n << Wb) + abs(T) * 8n) / abs(f.c) + 2n;
      var v = decided(T, -W, err);
      if (v !== null) return neg ? -v : v;
    }
    fail("GSM_ROUNDING_UNRESOLVED");
  }

  // ---------------------------------------------------------------- tanh
  function tanh(x) {
    if (x !== x) fail("GSM_NAN");
    if (x === 0) return x;
    var ax = Math.abs(x), neg = x < 0;
    if (ax > 22) return neg ? -1 : 1;          // 1 - tanh(22) < 2^-63: rounds to 1
    var extra = Math.max(0, -ilog2(ax));
    for (var W = 112 + extra; W < 4000 + extra; W += 64) {
      var Wb = BigInt(W);
      var r = expCore(toFixed(2 * ax, W), W, 1);   // e^(2|x|) = r.N * 2^r.e
      var E = r.N, sh = r.e + W;                    // bring to scale W: value * 2^W = E * 2^sh
      var Ew = sh >= 0 ? (E << BigInt(sh)) : (E >> BigInt(-sh));
      var errW = sh >= 0 ? (r.err << BigInt(sh)) + 1n : (r.err >> BigInt(-sh)) + 2n;
      var one = B1 << Wb, M = Ew - one;              // expm1(2|x|) at scale W
      var T = (M << Wb) / (M + B2 * one);            // tanh = M / (M + 2)
      var v = decided(T, -W, errW + 2n);             // dT/dM <= 1/2
      if (v !== null) return neg ? -v : v;
    }
    fail("GSM_ROUNDING_UNRESOLVED");
  }

  // ---------------------------------------------------------------- powpos
  function powpos(x, y) {
    if (x !== x || y !== y || x < 0 || x === Infinity || y === Infinity || y === -Infinity) fail("GSM_POW_DOMAIN");
    if (x === 0) { if (y > 0) return 0; fail("GSM_POW_DOMAIN"); }
    if (y === 0 || x === 1) return 1;
    var dy = decompose(y), ey = Math.max(0, ilog2(y)) + 12;
    for (var S = 112; S < 4000; S += 64) {
      var Wl = S + ey;
      var L = logFixed(x, Wl);                     // ln x at scale Wl, error < 8 + |E| units
      var Ylog = dy.man * L;                       // * 2^dy.exp
      var sh = dy.exp - ey;                        // to scale S: Ylog * 2^(dy.exp) / 2^Wl * 2^S
      var Z = sh >= 0 ? (Ylog << BigInt(sh)) : (Ylog >> BigInt(-sh));
      if (dy.sign) Z = -Z;
      var r = expCore(Z, S, 4);                    // |y| * err(L) < 2^(ilog2 y + 1) * 2^-(S + ey) * (8 + |E|) < 4 units of 2^-S
      var v = decided(r.N, r.e, r.err);
      if (v !== null) return v;
    }
    fail("GSM_ROUNDING_UNRESOLVED");
  }

  // ---------------------------------------------------------------- atan2
  function atanFixed(t, W) {                   // atan(t) * 2^W for fixed t >= 0 at scale W
    var Wb = BigInt(W), one = B1 << Wb, flip = false, halvings = 0;
    if (t > one) { t = (one << Wb) / t; flip = true; }
    while (t > (one >> 3n)) {                    // atan t = 2 atan(t / (1 + sqrt(1 + t^2)))
      var root = isqrt((one << Wb) + t * t);
      t = (t << Wb) / (one + root); halvings += 1;
    }
    var t2 = (t * t) >> Wb, term = t, sum = t, k = B1;
    while (term !== B0) { term = -(term * t2) / one; sum += term / (B2 * k + B1); k += B1; }
    sum <<= BigInt(halvings);
    if (flip) sum = (piFixed(W + 1) >> B2) - sum;   // pi/2 - atan(1/t)
    return sum;
  }
  function atan2(y, x) {
    if (x !== x || y !== y || x === Infinity || x === -Infinity || y === Infinity || y === -Infinity) fail("GSM_ATAN2_DOMAIN");
    if (y === 0) {
      if (x > 0 || (x === 0 && !Object.is(x, -0))) return y;
      return Object.is(y, -0) ? -PI_DOUBLE : PI_DOUBLE;
    }
    var ay = Math.abs(y), ax = Math.abs(x), negY = y < 0;
    var extra = x === 0 ? 0 : Math.max(0, ilog2(ax) - ilog2(ay));
    for (var W = 112 + extra; W < 4000 + extra; W += 64) {
      var Wb = BigInt(W), a;
      if (x === 0) a = piFixed(W + 1) >> B2;
      else {
        var dy2 = decompose(ay), dx2 = decompose(ax);
        var num = dy2.man, den = dx2.man, sh = dy2.exp - dx2.exp + W;     // t = num/den * 2^(sh - W)
        var t = sh >= 0 ? (num << BigInt(sh)) / den : num / (den << BigInt(-sh));
        a = atanFixed(t, W);
        if (x < 0) a = piFixed(W) - a;
      }
      var v = decided(a, -W, 1024n);              // series, divisions and up to a few halvings (each doubles the error)
      if (v !== null) return negY ? -v : v;
    }
    fail("GSM_ROUNDING_UNRESOLVED");
  }

  var GSM2 = { KERNEL_ID: "GSM-2/js-1", sin: sin, cos: cos, sincos: sincos, tan: tan, exp: exp, expm1: expm1, log: log,
               tanh: tanh, powpos: powpos, atan2: atan2, sqrt: Math.sqrt, PI: PI_DOUBLE, _nearest: nearest };
  if (typeof module !== "undefined" && module.exports) module.exports = GSM2; else root.GSM2 = GSM2;
})(typeof globalThis !== "undefined" ? globalThis : this);
