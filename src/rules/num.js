// Exact numbers for the Dream Tree rules (U2). Values are exact rationals (GENESIS_EXACT.Frac, BigInt), so no
// rounding error accumulates and integer boundaries (12.00 + 0.30 x n, 8.00 + 0.20 x 5 = 9.00) are exact.
// The only conversion to binary64 is toDouble(): correctly rounded (nearest, ties to even), used for the Core input
// and for drawing a gauge. Never feed a double back into a stored value.
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var X = NODE ? require("../../vendor/detmath/exact.js") : root.GENESIS_EXACT;
  var api = factory(X);
  if (NODE) module.exports = api; else root.DT_NUM = api;
})(this, function (X) {
  "use strict";
  var Frac = X.Frac;

  // Exact value from a decimal string ("0.3", "-12.05"), an integer, a BigInt or a Frac. A non-integer JS number is
  // refused: it has already been rounded to binary and would bring that error in.
  function dec(v) {
    if (v instanceof Frac) return v;
    if (typeof v === "bigint") return new Frac(v, 1n);
    if (typeof v === "number") {
      if (!Number.isSafeInteger(v)) throw new Error("NUM_FLOAT_INPUT");
      return new Frac(BigInt(v), 1n);
    }
    var m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(String(v).trim());
    if (!m) throw new Error("NUM_BAD_DECIMAL");
    var frac = m[3] || "";
    var n = BigInt(m[2] + frac);
    if (m[1] === "-") n = -n;
    return new Frac(n, 10n ** BigInt(frac.length));
  }

  function ratio(n, d) { return new Frac(BigInt(n), BigInt(d)); }

  // Read back what str() wrote ("n" or "n/d"), or a decimal string. Used by the ledger's stored results (U3).
  function parse(s) {
    var m = /^([+-]?\d+)\/(\d+)$/.exec(String(s));
    return m ? new Frac(BigInt(m[1]), BigInt(m[2])) : dec(s);
  }

  function bitlen(x) { return x.toString(2).length; }          // x > 0n

  // Nearest binary64 to n/d (ties to even). Normal range only (|x| in [2^-1022, 2^1024)), which covers every stat.
  function toDouble(f) {
    f = Frac.of(f);
    if (f.n === 0n) return 0;
    var neg = f.n < 0n, a = neg ? -f.n : f.n, b = f.d;
    var e = bitlen(a) - bitlen(b) - 53;
    var q, num, den;
    for (;;) {
      num = e >= 0 ? a : a << BigInt(-e);
      den = e >= 0 ? b << BigInt(e) : b;
      q = num / den;
      if (q >= (1n << 53n)) { e += 1; continue; }
      if (q < (1n << 52n)) { e -= 1; continue; }
      break;
    }
    var r2 = (num - q * den) * 2n;
    if (r2 > den || (r2 === den && (q & 1n) === 1n)) q += 1n;
    if (q === (1n << 53n)) { q = 1n << 52n; e += 1; }
    if (e < -1074 || e > 971) throw new Error("NUM_OUT_OF_NORMAL_RANGE");
    var x = Number(q) * Math.pow(2, e);
    return neg ? -x : x;
  }

  function isInt(f) { return f.d === 1n; }
  function min(a, b) { return a.cmp(b) <= 0 ? a : b; }
  function max(a, b) { return a.cmp(b) >= 0 ? a : b; }
  function str(f) { return f.d === 1n ? f.n.toString() : f.n.toString() + "/" + f.d.toString(); }

  return { Frac: Frac, dec: dec, ratio: ratio, parse: parse, toDouble: toDouble, isInt: isInt, min: min, max: max, str: str,
           ZERO: new Frac(0n, 1n), ONE: new Frac(1n, 1n) };
});
