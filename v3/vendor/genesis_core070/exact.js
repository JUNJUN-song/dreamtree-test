/* Genesis Engine 0.7.0, JavaScript port: exact helpers shared by every module.

   Each function reproduces the Python Core's arithmetic bit for bit:
   dsum      left-to-right sum, one rounded addition per term (detmath.dsum)
   fsum      the correctly rounded sum of all terms (Python math.fsum, Shewchuk's algorithm as CPython runs it)
   pymod     Python's float modulo (the result takes the sign of the divisor)
   pyround   Python's round(float) to an integer: nearest, ties to even
   Frac      exact rationals on BigInt (Python fractions.Fraction, only what the clock needs)
   canonical / digest   GCS-1 serialization and SHA-256 (common.canonical / common.digest)
*/
(function (root) {
  "use strict";

  function dsum(values) {
    var total = 0;
    for (var i = 0; i < values.length; i++) total += values[i];
    return total;
  }

  function fsum(values) {
    var partials = [], i, j, x, y, hi, lo, t;
    for (j = 0; j < values.length; j++) {
      x = values[j];
      if (!isFinite(x)) throw new Error("FSUM_NON_FINITE");
      i = 0;
      for (var k = 0; k < partials.length; k++) {
        y = partials[k];
        if (Math.abs(x) < Math.abs(y)) { t = x; x = y; y = t; }
        hi = x + y;
        lo = y - (hi - x);
        if (lo !== 0) partials[i++] = lo;
        x = hi;
      }
      partials.length = i;
      partials.push(x);
    }
    var n = partials.length;
    hi = 0;
    if (n > 0) {
      hi = partials[--n];
      lo = 0;
      while (n > 0) {
        x = hi; y = partials[--n];
        hi = x + y;
        var yr = hi - x;
        lo = y - yr;
        if (lo !== 0) break;
      }
      if (n > 0 && ((lo < 0 && partials[n - 1] < 0) || (lo > 0 && partials[n - 1] > 0))) {
        y = lo * 2;
        x = hi + y;
        var yr2 = x - hi;
        if (y === yr2) hi = x;
      }
    }
    return hi;
  }

  function pymod(x, y) {                      // CPython float_rem
    if (y === 0) throw new Error("ZERO_DIVISION");
    var mod = x % y;
    if (mod !== 0) {
      if ((y < 0) !== (mod < 0)) mod += y;
    } else {
      mod = y < 0 ? -0 : 0;
    }
    return mod;
  }

  function pyround(x) {                       // round(float) -> int, ties to even
    if (!isFinite(x)) throw new Error("ROUND_NON_FINITE");
    var f = Math.floor(x), d = x - f;
    if (d < 0.5) return f;
    if (d > 0.5) return f + 1;
    return (f % 2 === 0) ? f : f + 1;
  }

  function pyFloorInt(a, b) {
    var q = BigInt(a) / BigInt(b), r = BigInt(a) % BigInt(b);
    if (r !== 0n && ((r < 0n) !== (b < 0))) q -= 1n;
    return Number(q);
  }

  // ---------------------------------------------------------------- exact rationals
  function gcd(a, b) { if (a < 0n) a = -a; if (b < 0n) b = -b; while (b) { var t = a % b; a = b; b = t; } return a; }
  function Frac(n, d) {
    if (!(this instanceof Frac)) return new Frac(n, d);
    n = BigInt(n); d = d === undefined ? 1n : BigInt(d);
    if (d === 0n) throw new Error("ZERO_DENOMINATOR");
    if (d < 0n) { n = -n; d = -d; }
    var g = gcd(n, d) || 1n;
    this.n = n / g; this.d = d / g;
  }
  Frac.prototype.add = function (o) { o = Frac.of(o); return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); };
  Frac.prototype.sub = function (o) { o = Frac.of(o); return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); };
  Frac.prototype.mul = function (o) { o = Frac.of(o); return new Frac(this.n * o.n, this.d * o.d); };
  Frac.prototype.div = function (o) { o = Frac.of(o); return new Frac(this.n * o.d, this.d * o.n); };
  Frac.prototype.cmp = function (o) { o = Frac.of(o); var l = this.n * o.d, r = o.n * this.d; return l < r ? -1 : l > r ? 1 : 0; };
  Frac.prototype.floor = function () { var q = this.n / this.d; if (this.n % this.d !== 0n && this.n < 0n) q -= 1n; return q; };
  Frac.prototype.trunc = function () { return this.n / this.d; };   // int(Fraction) truncates toward zero
  Frac.of = function (v) { return v instanceof Frac ? v : new Frac(BigInt(v), 1n); };

  // ---------------------------------------------------------------- GCS-1
  var TWO53 = 9007199254740992;
  function utf8(s) { return new TextEncoder().encode(s); }
  function cat(chunks) {
    var len = 0, i; for (i = 0; i < chunks.length; i++) len += chunks[i].length;
    var out = new Uint8Array(len), at = 0;
    for (i = 0; i < chunks.length; i++) { out.set(chunks[i], at); at += chunks[i].length; }
    return out;
  }
  function hexBits(x) {
    var dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, x, false);
    var s = ""; for (var i = 0; i < 8; i++) s += ("0" + dv.getUint8(i).toString(16)).slice(-2);
    return s;
  }
  function cmpBytes(a, b) {
    var n = Math.min(a.length, b.length);
    for (var i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return a.length - b.length;
  }
  function canonicalParts(v, out) {
    if (v === null || v === undefined) { out.push(utf8("N")); return; }
    if (v === true) { out.push(utf8("T")); return; }
    if (v === false) { out.push(utf8("F")); return; }
    if (typeof v === "bigint") { out.push(utf8("I" + v.toString() + ";")); return; }
    if (typeof v === "number") {
      if (!isFinite(v)) throw new Error("NON_FINITE_IN_IDENTITY");
      if (Math.abs(v) <= TWO53 && Math.floor(v) === v) { out.push(utf8("I" + BigInt(v).toString() + ";")); return; }
      out.push(utf8("D" + hexBits(v))); return;
    }
    if (typeof v === "string") { var raw = utf8(v); out.push(utf8("S" + raw.length + ":")); out.push(raw); return; }
    if (Array.isArray(v)) { out.push(utf8("L" + v.length + ":")); for (var i = 0; i < v.length; i++) canonicalParts(v[i], out); return; }
    if (v instanceof PyFloat) { canonicalParts(v.v, out); return; }
    if (typeof v === "object") {
      var keys = Object.keys(v).map(function (k) { return [utf8(k), k]; });
      keys.sort(function (a, b) { return cmpBytes(a[0], b[0]); });
      out.push(utf8("M" + keys.length + ":"));
      keys.forEach(function (kk) { canonicalParts(kk[1], out); canonicalParts(v[kk[1]], out); });
      return;
    }
    throw new Error("IDENTITY_TYPE " + typeof v);
  }
  function PyFloat(v) { this.v = v; }             // a marker for clarity only; floats and ints encode the same way
  function canonical(v) { var out = []; canonicalParts(v, out); return cat(out); }

  // ---------------------------------------------------------------- SHA-256
  var K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,
    0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,
    0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,
    0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,
    0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
  function sha256(bytes) {
    var H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    var l = bytes.length, padded = new Uint8Array(((l + 9 + 63) >> 6) << 6);
    padded.set(bytes); padded[l] = 0x80;
    var bits = l * 8, dv = new DataView(padded.buffer);
    dv.setUint32(padded.length - 4, bits >>> 0, false);
    dv.setUint32(padded.length - 8, Math.floor(bits / 4294967296), false);
    var w = new Uint32Array(64);
    for (var off = 0; off < padded.length; off += 64) {
      for (var t = 0; t < 16; t++) w[t] = dv.getUint32(off + 4 * t, false);
      for (t = 16; t < 64; t++) {
        var x = w[t - 15], y = w[t - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var mj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + mj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var hex = ""; for (var i = 0; i < 8; i++) hex += ("00000000" + H[i].toString(16)).slice(-8);
    return hex;
  }
  function digest(v) { return sha256(canonical(v)); }

  var EXACT = { dsum: dsum, fsum: fsum, pymod: pymod, pyround: pyround, floorDiv: pyFloorInt, Frac: Frac,
                canonical: canonical, sha256: sha256, digest: digest, hexBits: hexBits, utf8: utf8 };
  if (typeof module !== "undefined" && module.exports) module.exports = EXACT; else root.GENESIS_EXACT = EXACT;
})(this);
