/* The world function of Genesis Engine 0.7.0 in JavaScript: W(u) = Z(u) / sqrt(1 + Z(u)^2), Z the Hardy Z function,
   returned as the binary64 number nearest to the exact value (the law's rule; the Python Core gets it from mpmath).

   Method (integers only, BigInt fixed point, so the result does not depend on the JavaScript engine):
     zeta(1/2 + it)  Euler-Maclaurin summation with an explicit bound on the remainder
                     (|R_K| <= |s + 2K + 1| / (sigma + 2K + 1) * |T_(K+1)|);
                     n^(-s) is completely multiplicative, so it is computed for primes and multiplied for the rest
     theta(t)        Im log Gamma(1/4 + it/2) - (t/2) log pi, Stirling's series after shifting the argument, with the
                     remainder bound |B_(2K+2)| / ((2K+1)(2K+2)|w|^(2K+1)) * sec(arg w / 2)^(2K+2)
     Z               Re(e^(i theta) zeta)
   Every rounding inside is bounded by one unit of the working precision; the working precision carries 40 guard
   bits over the target, more than the number of operations can use up. The value is accepted when both ends of its
   error interval round to the same double; otherwise the precision grows (Ziv's method). The zeta function itself is
   only evaluated, never changed.
*/
(function (root) {
  "use strict";
  var NODE = typeof module !== "undefined" && module.exports;
  var G = NODE ? require("./gsm2.js") : root.GSM2;
  var B0 = 0n, B1 = 1n, B2 = 2n;

  function abs(a) { return a < B0 ? -a : a; }
  function bitlen(a) { a = abs(a); return a === B0 ? 0 : a.toString(2).length; }
  function isqrt(n) {                                   // floor(sqrt(n)) for n >= 0
    if (n < B0) throw new Error("ISQRT_NEGATIVE");
    if (n < 2n) return n;
    var x = B1 << BigInt((bitlen(n) >> 1) + 1);
    for (;;) { var y = (x + n / x) >> B1; if (y >= x) return x; x = y; }
  }
  function toFixed(x, S) {                              // exact x * 2^S when representable, else rounded toward zero
    if (x === 0) return B0;
    var dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, x);
    var hi = dv.getUint32(0), lo = dv.getUint32(4), neg = hi >>> 31, e = (hi >>> 20) & 0x7ff;
    var man = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo), exp2;
    if (e === 0) exp2 = -1074; else { man |= (B1 << 52n); exp2 = e - 1075; }
    var k = exp2 + S, v = k >= 0 ? man << BigInt(k) : man >> BigInt(-k);
    return neg ? -v : v;
  }

  // ---------------------------------------------------------------- constants at S bits
  var CONST = {};
  function atanInvSeries(n, S) {                        // atan(1/n) * 2^S
    var N = BigInt(n), N2 = N * N, one = B1 << BigInt(S), term = one / N, sum = B0, k = B0;
    while (term !== B0) { var t = term / (B2 * k + B1); sum += (k % B2 === B0) ? t : -t; term = term / N2; k += B1; }
    return sum;
  }
  function piF(S) {
    var key = "pi" + S; if (CONST[key]) return CONST[key];
    var W = S + 16, v = (16n * atanInvSeries(5, W) - 4n * atanInvSeries(239, W)) >> 16n;
    return (CONST[key] = v);
  }
  var LAST_TERMS = 0;
  function atanhInvOdd(m, S) {                          // atanh(1/m) * 2^S for an integer m > 1 (series in 1/m^2)
    var M = BigInt(m), M2 = M * M, term = (B1 << BigInt(S)) / M, sum = B0, k = B0, n = 0;
    while (term !== B0) { sum += term / (B2 * k + B1); term = term / M2; k += B1; n++; }
    LAST_TERMS = n;                                     // each term truncates by less than one unit
    return sum;
  }
  function ln2F(S) { var key = "ln2" + S; if (CONST[key]) return CONST[key]; return (CONST[key] = (B2 * atanhInvOdd(3, S + 8)) >> 8n); }
  function lnF(x, S) {                                  // ln(x) * 2^S for a positive fixed-point x at scale S
    if (x <= B0) throw new Error("LN_DOMAIN");
    var W = S + 16, one = B1 << BigInt(W);
    var e = bitlen(x) - 1 - S;                          // x = m * 2^e with m in [1, 2)
    var m = e >= 0 ? (x << BigInt(W - S)) >> BigInt(e) : (x << BigInt(W - S - e));
    var num = m - one, den = m + one, y = (num << BigInt(W)) / den, y2 = (y * y) >> BigInt(W), term = y, sum = B0, k = B0;
    while (term !== B0) { sum += term / (B2 * k + B1); term = (term * y2) >> BigInt(W); k += B1; }
    return ((B2 * sum + BigInt(e) * ln2F(W)) >> 16n);
  }
  function atanF(x, S) {                                // atan(x) * 2^S for fixed-point x at scale S, x >= 0
    var W = S + 16, one = B1 << BigInt(W), X = x << 16n, flip = false;
    if (X > one) { X = (one << BigInt(W)) / X; flip = true; }
    var halvings = 0;
    while (X > (one >> 3n)) { X = (X << BigInt(W)) / (one + isqrt(one * one + X * X)); halvings++; }   // atan x = 2 atan(x / (1 + sqrt(1 + x^2)))
    var X2 = (X * X) >> BigInt(W), term = X, sum = B0, k = B0;
    while (term !== B0) { var t = term / (B2 * k + B1); sum += (k % B2 === B0) ? t : -t; term = (term * X2) >> BigInt(W); k += B1; }
    sum <<= BigInt(halvings);
    if (flip) sum = (piF(W) >> B1) - sum;
    return sum >> 16n;
  }
  function sincosF(x, S) {                              // [sin x, cos x] * 2^S for fixed-point x at scale S (any sign)
    var W = S + 24, Wb = BigInt(W), X = x << 24n, P = piF(W + 24) >> 24n, HP = P >> B1;
    var k = X >= B0 ? (X + (HP >> B1)) / HP : -((-X + (HP >> B1)) / HP);       // nearest multiple of pi/2
    var r = X - k * HP, r2 = (r * r) >> Wb, s = r, c = B1 << Wb, term = r, i = B1;
    while (term !== B0) { term = -((term * r2) >> Wb) / ((B2 * i) * (B2 * i + B1)); s += term; i += B1; }
    term = c; i = B1;
    while (term !== B0) { term = -((term * r2) >> Wb) / ((B2 * i - B1) * (B2 * i)); c += term; i += B1; }
    var q = Number(((k % 4n) + 4n) % 4n), out;
    if (q === 0) out = [s, c]; else if (q === 1) out = [c, -s]; else if (q === 2) out = [-s, -c]; else out = [-c, s];
    return [out[0] >> 24n, out[1] >> 24n];
  }

  // ---------------------------------------------------------------- Bernoulli numbers (exact fractions)
  var BERN = [[B1, B1]];                                // B_m as [numerator, denominator]
  function gcd(a, b) { a = abs(a); b = abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function bern(m) {
    while (BERN.length <= m) {
      var n = BERN.length, num = B0, den = B1, binom = B1;           // B_n = -1/(n+1) * sum_{j<n} C(n+1, j) B_j
      for (var j = 0; j < n; j++) {
        var b = BERN[j];
        num = num * b[1] + binom * b[0] * den; den = den * b[1];
        var g = gcd(num, den); if (g > B1) { num /= g; den /= g; }
        binom = binom * BigInt(n + 1 - j) / BigInt(j + 1);
      }
      num = -num; den = den * BigInt(n + 1);
      var g2 = gcd(num, den); if (g2 > B1) { num /= g2; den /= g2; }
      if (den < B0) { num = -num; den = -den; }
      BERN.push([num, den]);
    }
    return BERN[m];
  }
  function log2Frac(f) { return bitlen(f[0]) - bitlen(f[1]) + 1; }       // an upper bound on log2 |f|

  // ---------------------------------------------------------------- complex fixed point
  function cmul(a, b, Sb) { return [(a[0] * b[0] - a[1] * b[1]) >> Sb, (a[0] * b[1] + a[1] * b[0]) >> Sb]; }

  // zeta(1/2 + it) * 2^W for t >= 0, with an upper bound (log2 of the error in units of 2^-W) on the remainder
  function zetaHalf(tF, t, W) {
    var Wb = BigInt(W), one = B1 << Wb, half = one >> B1;
    var K = Math.ceil(W / 2) + 12, N = Math.ceil((t + 2 * K + 2) / Math.PI) + 2;
    // n^(-it) and n^(-1/2) for all n <= N: primes directly, the rest by multiplication
    var spf = new Int32Array(N + 1);
    for (var i = 2; i <= N; i++) if (!spf[i]) for (var j = i; j <= N; j += i) if (!spf[j]) spf[j] = i;
    var lnTab = new Array(N + 1), lnErr = 0; lnTab[1] = B0;
    for (var n = 1; n < N; n++) { lnTab[n + 1] = lnTab[n] + B2 * atanhInvOdd(2 * n + 1, W); lnErr += 2 * (LAST_TERMS + 1); }   // ln(n+1) = ln n + 2 atanh(1/(2n+1))
    var f = new Array(N + 1); f[1] = [one, B0];
    for (n = 2; n <= N; n++) {
      var p = spf[n];
      if (p === n) {
        var arg = -((tF * lnTab[n]) >> Wb), sc = sincosF(arg, W), r = isqrt((one * one) / BigInt(n));
        f[n] = [(r * sc[1]) >> Wb, (r * sc[0]) >> Wb];
      } else f[n] = cmul(f[p], f[n / p], Wb);
    }
    var re = B0, im = B0;
    for (n = 1; n < N; n++) { re += f[n][0]; im += f[n][1]; }
    var NS = f[N], NB = BigInt(N);
    // N^(1-s)/(s-1) = N * N^(-s) / (-1/2 + it):  1/(s-1) = (-1/2 - it) / (1/4 + t^2)
    var denom = (one >> 2n) + ((tF * tF) >> Wb);
    var inv = [(-half << Wb) / denom, (-tF << Wb) / denom];
    var tail = cmul([NS[0] * NB, NS[1] * NB], inv, Wb);
    re += tail[0] + (NS[0] >> B1); im += tail[1] + (NS[1] >> B1);
    // correction terms T_k = B_2k/(2k)! * s(s+1)...(s+2k-2) * N^(-s-2k+1)
    var s = [half, tF], A = [(s[0]) / NB, (s[1]) / NB], fact = B2;   // A_1 = s / N, (2k)! for k = 1
    var N2 = NB * NB, rem = null;
    for (var k = 1; k <= K + 1; k++) {
      var b = bern(2 * k), num = b[0], den = b[1] * fact;
      var AN = cmul(A, NS, Wb);
      if (k === K + 1) {
        // |R_K| <= |s + 2K + 1| / (1/2 + 2K + 1) * |T_(K+1)|, bounded in log2 with margin
        var mag = Math.max(bitlen(AN[0]), bitlen(AN[1])) + 1 + log2Frac([num, den]) - W;
        var sfac = Math.log2(Math.sqrt(Math.pow(0.5 + 2 * K + 1, 2) + t * t) / (2 * K + 1.5)) + 1;
        rem = mag + sfac;                                // log2 of the remainder in absolute terms
        break;
      }
      re += (AN[0] * num) / den; im += (AN[1] * num) / den;
      var u1 = [s[0] + BigInt(2 * k - 1) * one, s[1]], u2 = [s[0] + BigInt(2 * k) * one, s[1]];
      var prod = cmul(u1, u2, Wb);
      A = cmul(A, prod, Wb); A = [A[0] / N2, A[1] / N2];
      fact = fact * BigInt(2 * k + 1) * BigInt(2 * k + 2);
    }
    // rounding error in units of 2^-W: the phase of p^(-it) is off by at most (t + 1) * lnErr + 4 units, which moves
    // n^(-s) by at most n^(-1/2) times that per prime factor (at most log2 N of them), plus a few units per product;
    // summed with weights n^(-1/2) (sum < 2 sqrt N) and N truncations; the correction terms add far less than N units
    var argErr = (t + 1) * lnErr + 4, factors = Math.ceil(Math.log2(N)) + 1;
    var errUnits = 2 * Math.sqrt(N) * factors * (argErr + 16) + 40 * N + 64 * (K + 2);
    return { re: re, im: im, N: N, K: K, remLog2: rem, errUnits: errUnits };
  }

  // theta(t) * 2^W, with log2 of the Stirling remainder
  function theta(tF, t, W) {
    var Wb = BigInt(W), one = B1 << Wb, quarter = one >> 2n, b = tF >> B1;
    var R = Math.max(40, 0.15 * W), M = Math.max(0, Math.ceil(Math.sqrt(Math.max(0, R * R - t * t / 4)) - 0.25)), a = quarter + BigInt(M) * one;
    var Kp = 2, w2 = Math.pow(0.25 + M, 2) + t * t / 4, wabs = Math.sqrt(w2), sec2 = 2;   // sec(arg w / 2)^2 <= 2 for Re w > 0
    var remLog2 = Infinity;
    for (Kp = 2; Kp < 400; Kp++) {
      var bb = bern(2 * Kp + 2);
      remLog2 = log2Frac(bb) - Math.log2((2 * Kp + 1) * (2 * Kp + 2)) - (2 * Kp + 1) * Math.log2(wabs) + (Kp + 1) * Math.log2(sec2) + 1;
      if (remLog2 < -(W - 30)) break;
    }
    // Im log Gamma(w) = b ln|w| + (a - 1/2) arg w - b + sum_k B_2k / (2k(2k-1)) Im(w^-(2k-1))
    var mod2 = ((a * a) >> Wb) + ((b * b) >> Wb), lnAbs = lnF(mod2, W) >> B1, argw = atanF((b << Wb) / a, W);
    var im = ((b * lnAbs) >> Wb) + (((a - (one >> B1)) * argw) >> Wb) - b;
    // the terms B_2k / (2k(2k-1)) * w^-(2k-1), each from the one before by an exact rational factor and 1/w^2, so that
    // no small power of 1/w is ever multiplied by a large Bernoulli number (every term carries the same absolute units)
    var invW = [(a << Wb) / mod2, (-b << Wb) / mod2], inv2 = cmul(invW, invW, Wb);   // 1/w = conj(w)/|w|^2
    var T = [invW[0] / 12n, invW[1] / 12n];                                          // B_2 / 2 = 1/12
    im += T[1];
    for (var k = 2; k <= Kp; k++) {
      var bn = bern(2 * k), bp = bern(2 * k - 2);
      var num = bn[0] * bp[1] * BigInt((2 * k - 2) * (2 * k - 3)), den = bn[1] * BigInt(2 * k * (2 * k - 1)) * bp[0];
      T = cmul(T, inv2, Wb); T = [(T[0] * num) / den, (T[1] * num) / den];
      im += T[1];
    }
    for (var j = 0; j < M; j++) im -= atanF((b << Wb) / (quarter + BigInt(j) * one), W);   // arg(z + j), z = 1/4 + it/2
    var lnPi = lnF(piF(W), W);
    im -= (tF * lnPi) >> (Wb + B1);
    // rounding: a few units for each of the M arguments, the Kp Stirling terms and the logarithms, and (t + 1) for ln pi
    return { value: im, remLog2: remLog2, errUnits: 64 * (M + Kp + 8) + 8 * (t + 1) };
  }

  function nearest(N, e) { return G._nearest(N, e); }
  function decide(v, radius, W) {                        // the double nearest to v * 2^-W if v +- radius agree, else null
    var lo = nearest(v - radius, -W), hi = nearest(v + radius, -W);
    return lo === hi ? lo : null;
  }

  // Z(t) * 2^W with a radius in units of 2^-W
  function hardyF(x, W) {
    var t = Math.abs(x), WW = W + 64, tF = toFixed(t, WW);
    var z = zetaHalf(tF, t, WW), th = theta(tF, t, WW), sc = sincosF(th.value, WW), Wb = BigInt(WW);
    var Z = ((sc[1] * z.re) >> Wb) - ((sc[0] * z.im) >> Wb);
    // error in units of 2^-WW: zeta's rounding and remainder, theta's rounding and remainder times |zeta| <= 2 sqrt(N) + 2,
    // the final products; then expressed in units of 2^-W (64 guard bits) and rounded up
    var zetaMag = 2 * Math.sqrt(z.N) + 2;
    var units = z.errUnits + Math.pow(2, z.remLog2 + WW + 1) + zetaMag * (th.errUnits + Math.pow(2, th.remLog2 + WW + 1) + 16) + 64;
    var Zw = Z >> 64n, radius = BigInt(Math.ceil(units / Math.pow(2, 64))) + 4n;
    return { Z: Zw, radius: radius };
  }

  function hardy(x) {
    if (!isFinite(x)) throw new Error("WORLD_DOMAIN");
    for (var W = 96; W <= 1600; W += 96) {
      var h = hardyF(x, W), v = decide(h.Z, h.radius, W);
      if (v !== null) return v;
    }
    throw new Error("WORLD_ROUNDING_UNRESOLVED");
  }
  function world(x) {
    if (!isFinite(x)) throw new Error("WORLD_DOMAIN");
    for (var W = 96; W <= 1600; W += 96) {
      var h = hardyF(x, W + 8), Wb = BigInt(W + 8), one = B1 << Wb;
      var Z = h.Z, den = isqrt((one * one) + Z * Z), w = (Z << Wb) / den;      // Z / sqrt(1 + Z^2); |dW/dZ| <= 1
      var v = decide(w, h.radius + 4n, W + 8);
      if (v !== null) return v;
    }
    throw new Error("WORLD_ROUNDING_UNRESOLVED");
  }

  var ZETA = { hardy: hardy, world: world, _internals: { zetaHalf: zetaHalf, theta: theta, sincosF: sincosF, lnF: lnF, atanF: atanF, piF: piF, toFixed: toFixed } };
  if (NODE) module.exports = ZETA; else root.GenesisZeta070 = ZETA;
})(this);
