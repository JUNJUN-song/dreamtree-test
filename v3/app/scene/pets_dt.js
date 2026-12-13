// Pets of the Dream Tree block world (handoff v2 + development note 2026-12-09): a small dog (breed table; the pet is the brown poodle) and an orange tabby cat.
// The on-screen hero is gone; the tree and the pets are the protagonists.
//   - block (voxel) bodies built from boxes; exactly two front legs and two hind legs, each with a hip and a knee joint;
//     head, ears, tail and (cat) tail segments are joints too
//   - walk: lateral-sequence four-beat gait driven by the distance walked (a planted foot stays where it is), two-bone IK
//   - behaviour is presentation only: it reads the world (ground height, walkable) and a mood handed in from outside;
//     it never writes to the game, the ledger or the Core. Its wandering uses a fixed-seed generator (no Math.random).
// Pure parts (SPEC, footAt, legIK, makeRng, Brain) run in node for tests/check_pets.js; build() needs THREE.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DT_PETS = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var GAIT = { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 };          // when each foot lands in the cycle (phase = cycle - this). Footfall order of a walking dog or cat: left hind, left front, right hind, right front
  var DUTY = 0.62;                                             // share of the cycle a foot is on the ground (walk: three feet down most of the time)

  // ---- models. Lengths in model pixels (px); scale = world units per px. x right, y up, z forward; origin on the ground under the body.
  // box = [w, h, d, x, y, z, colour key]. Each part is one rigid piece (one mesh).
  // Look (user's sample picture and their notes of 2026-12-09): plain block bodies - no cotton-ball blocks (no curl cubes, no pompom
  // tail). The dog is built from a BREED table (coat colours, ear, tail, muzzle, leg and body length), so other breeds are the same
  // model with other numbers; the pet '오삼이' is the brown poodle. The cat is an orange tabby with a cream muzzle that stands out
  // from the face like the dog's, a slim face and body, and lashes at the outer corner of the eyes.
  //   ear: "drop" (hangs beside the head) | "prick" (stands up, pink inside);  tail: "up" | "curl" (over the back) | "stub"
  //   leg = length of one leg segment (thigh = shin);  len = body length;  muzzle = how far the muzzle stands out of the face
  // Eyes and the mark of the sex (user note 2026-12-09: "the cat's eyes the same as the dog's; tell male and female dogs apart by that [the lashes];
  // cats too - every animal where it can be applied"). Every animal of this module gets its eyes from eyes(): the same eye block and glint for all;
  // a female has two small lash blocks flicking outward and up from the outer corner of each eye, a male has none. Nothing else differs by sex.
  //   ex, ey = the eye's centre on the face (x to the side, y up, head frame);  fz = the z of the face's front surface
  var EYE = { w: 1.1, h: 1.3, d: 0.5, glint: 0.4 };
  function eyes(ex, ey, fz, sex) {
    var z = fz + 0.05, out = [];
    [1, -1].forEach(function (s) {
      out.push([EYE.w, EYE.h, EYE.d, s * ex, ey, z, "eye"], [EYE.glint, EYE.glint, 0.2, s * ex + 0.25, ey + 0.4, z + 0.25, "glint"]);
      if (sex === "female") out.push([0.4, 0.3, 0.3, s * (ex + 0.75), ey + 0.3, z - 0.1, "lash"], [0.3, 0.3, 0.3, s * (ex + 1.1), ey + 0.6, z - 0.1, "lash"]);
    });
    return out;
  }
  function sexOf(v, dflt) { return v === "female" || v === "male" ? v : dflt; }
  var BREEDS = {
    poodle: { scale: 0.034, leg: 3.2, len: 10, wide: 6, muzzle: 3, ear: "drop", earLen: 5, tail: "up", tongue: true,
              col: { fur: 0x8f5a3a, ear: 0x74472b, muzzle: 0xa06a48, chest: 0x8f5a3a, paw: 0x9a6442, tip: 0x8f5a3a } },
    shiba:  { scale: 0.034, leg: 3.0, len: 10, wide: 6.2, muzzle: 2.6, ear: "prick", tail: "curl", tongue: false,
              col: { fur: 0xd9954e, ear: 0xc98440, muzzle: 0xfbeed8, chest: 0xfbeed8, paw: 0xfbeed8, tip: 0xfbeed8 }, cheeks: true },
    corgi:  { scale: 0.034, leg: 2.1, len: 12, wide: 6.2, muzzle: 3, ear: "prick", tail: "stub", tongue: true,
              col: { fur: 0xdc9a4c, ear: 0xc8843a, muzzle: 0xfdf3e3, chest: 0xfdf3e3, paw: 0xfdf3e3, tip: 0xdc9a4c }, blaze: true },
    beagle: { scale: 0.034, leg: 3.0, len: 10, wide: 6, muzzle: 3.2, ear: "drop", earLen: 5.6, tail: "up", tongue: false,
              col: { fur: 0xc98a4a, ear: 0x8a5a34, muzzle: 0xfdf3e3, chest: 0xfdf3e3, paw: 0xfdf3e3, tip: 0xfdf3e3, saddle: 0x4a3426 }, saddle: true, blaze: true },
    // the white Maltese (user 2026-12-11): a small dog, short legs and muzzle, long hanging ear hair, the tail carried over the back; white all over,
    // the ear hair and the tail tip a shade warmer so that they read against the head and the back
    maltese: { scale: 0.031, leg: 2.4, len: 10.5, wide: 5.8, muzzle: 2.2, ear: "drop", earLen: 5.8, tail: "curl", tongue: true,
              col: { fur: 0xf7f3ea, ear: 0xe9e0cf, muzzle: 0xfbf8f1, chest: 0xf7f3ea, paw: 0xf2ecdf, tip: 0xece4d4 } }
  };
  var DOG_COMMON = { mouth: 0x4a2a1e, nose: 0x241815, eye: 0x1c1310, glint: 0xffffff, tongue: 0xe8788a, earIn: 0xe9a7a0, lash: 0x1c1310 };
  // Coat colours (user 2026-12-09: a dog or a cat is chosen at the origin registration, with its kind and colour). "natural" keeps the breed's own colours.
  // A chosen coat re-tints the coat-coloured parts and keeps each part's own lightness against the coat (ears stay darker, a saddle stays dark);
  // pale markings (cream muzzle, chest, paws) stay as they are.
  var DOG_COATS = { natural: null, brown: 0x8f5a3a, gold: 0xd9a55a, cream: 0xf0dcb8, white: 0xf7f3ea, grey: 0x9a9a9e, black: 0x3a3230 };
  var CAT_COATS = { natural: null, orange: 0xf2a352, grey: 0x9c9ea6, black: 0x3b3636, white: 0xf6f1e8, cream: 0xf0d2a4 };
  function lum(c) { return (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255; }
  function shade(c, k) { function ch(v) { v = Math.round(v * k); return v < 0 ? 0 : v > 255 ? 255 : v; } return (ch((c >> 16) & 255) << 16) | (ch((c >> 8) & 255) << 8) | ch(c & 255); }
  function recolor(col, keys, base, coat) {             // col[key] -> coat colour at the same relative lightness; pale markings (lightness > 0.85) are kept
    var lb = Math.max(0.05, lum(base)), pale = lum(base) > 0.85;                    // a breed whose own coat is pale (the Maltese) has no pale markings to keep: every part takes the coat
    keys.forEach(function (k) { if (col[k] === undefined || (!pale && lum(col[k]) > 0.85)) return; col[k] = shade(coat, Math.max(0.35, Math.min(1.25, lum(col[k]) / lb))); });
  }
  function dogSpec(breed, sex, coat) {
    sex = sexOf(sex, "male");
    var B = BREEDS[breed] || BREEDS.poodle, L = B.leg, hipY = 2 * L - 0.5, half = B.len / 2, w = B.wide, by = hipY + 2.1, mz = B.muzzle, col = {}, k;
    for (k in DOG_COMMON) col[k] = DOG_COMMON[k];
    for (k in B.col) col[k] = B.col[k];
    var dc = DOG_COATS[coat]; if (dc) recolor(col, ["fur", "ear", "muzzle", "chest", "paw", "tip", "saddle"], B.col.fur, dc);
    var body = [[w, 5, B.len, 0, by, 0, "fur"], [w + 0.6, 5.6, 4.6, 0, by + 0.2, half - 2.1, "fur"], [w + 0.2, 5.2, 4, 0, by, -(half - 1.8), "fur"],
                [w - 2.2, 3.2, 0.7, 0, by - 0.6, half + 0.25, "chest"], [w - 2, 0.8, B.len - 3, 0, by - 2.6, 0.4, "chest"]];        // chest and belly patch (same colour as the coat on a one-colour dog)
    if (B.saddle) body.push([w + 0.3, 2.6, B.len - 3.4, 0, by + 1.5, -0.8, "saddle"]);
    var head = [[7, 6, 6, 0, 3.2, 1.5, "fur"],
                [3.6, 2.8, mz, 0, 1.9, 4 + mz / 2, "muzzle"], [1.6, 1.2, 0.9, 0, 2.9, 4.2 + mz, "nose"],
                [2.2, 0.7, mz * 0.55, 0, 0.75, 4.2 + mz * 0.55, "mouth"]].concat(eyes(1.9, 3.9, 4.5, sex));
    if (B.tongue) head.push([1.4, 0.5, mz * 0.6, 0, 0.4, 4.4 + mz * 0.6, "tongue"], [1.4, 1.1, 0.5, 0, -0.05, 4.1 + mz, "tongue"]);
    if (B.cheeks) head.push([1.6, 2, 0.4, 2.5, 1.6, 4.55, "muzzle"], [1.6, 2, 0.4, -2.5, 1.6, 4.55, "muzzle"]);
    if (B.blaze) head.push([1.2, 3.4, 0.4, 0, 4.4, 4.55, "muzzle"]);
    var ears = B.ear === "drop"
      ? [1, -1].map(function (s) { return { at: [3.6 * s, 5.6, 1.2], boxes: [[1.5, B.earLen, 3.2, 0.5 * s, -B.earLen / 2 + 0.3, 0, "ear"]] }; })
      : [1, -1].map(function (s) { return { at: [2.3 * s, 6.1, 1.0], boxes: [[2.2, 2, 1.3, 0, 1, 0, "ear"], [1.3, 1.3, 1.1, 0, 2.6, 0, "ear"], [1.2, 1.5, 0.3, 0, 1.2, 0.7, "earIn"]] }; });
    var tail = B.tail === "curl" ? [{ len: 2.6, boxes: [[1.5, 2.8, 1.5, 0, 1.4, 0, "fur"]] }, { len: 2, boxes: [[1.5, 1.5, 2.6, 0, 0.6, 1.1, "fur"], [1.5, 1.5, 0.9, 0, 0.6, 2.6, "tip"]] }]
             : B.tail === "stub" ? [{ len: 1.4, boxes: [[1.7, 1.5, 1.5, 0, 0.7, 0, "fur"]] }]
             : [{ len: 3.8, boxes: [[1.2, 2.8, 1.2, 0, 1.4, 0, "fur"], [1.2, 1.1, 1.2, 0, 3.3, 0, "tip"]] }];
    var lx = w / 2 - 0.9, lz = half - 1.6;
    return { name: breed === "poodle" || !BREEDS[breed] ? "osam" : breed, breed: BREEDS[breed] ? breed : "poodle", coat: dc ? coat : "natural", sex: sex, scale: B.scale, speed: 0.55 * Math.sqrt(L / 3.2), stride: 9.0 * L / 3.2, lift: 1.5 * L / 3.2,
             hipY: hipY, a: L, b: L, col: col, curl: null, body: body, headAt: [0, hipY + 5.1, half], head: head, ears: ears,
             tailAt: [0, by + 2.2, -half], tail: tail, tailUp: true,
             legs: [{ id: "LF", front: true, at: [lx, hipY, lz] }, { id: "RF", front: true, at: [-lx, hipY, lz] },
                    { id: "LH", front: false, at: [lx, hipY, -lz] }, { id: "RH", front: false, at: [-lx, hipY, -lz] }],
             thigh: [2.1, 2.1, "fur"], shin: [1.7, 1.7, "fur"], paw: [2.5, 1.5, 2.7, "paw"] };
  }
  function catSpec(sex, coat) {
    sex = sexOf(sex, "female");
    var cc = CAT_COATS[coat];
    var S = {
      name: "cat", coat: cc ? coat : "natural", sex: sex, scale: 0.03, speed: 0.4, stride: 8.0, lift: 1.1, hipY: 5.4, a: 2.9, b: 2.9,
      col: { fur: 0xf2a352, furL: 0xf7b972, furD: 0xd97b30, white: 0xfdebd0, earIn: 0xf4a9a0, nose: 0xee8f96, mouth: 0x9a5a3a, eye: 0x1c1310, glint: 0xffffff, lash: 0x1c1310 },
      curl: null,
      body: [[4.6, 4.3, 10, 0, 7.4, 0, "fur"], [4.8, 1.2, 1.1, 0, 9.2, 2.6, "furD"], [4.8, 1.2, 1.1, 0, 9.2, 0, "furD"], [4.8, 1.2, 1.1, 0, 9.2, -2.6, "furD"],   // slim body, three back stripes
             [3.6, 1, 6, 0, 5.5, 0.5, "white"], [3.2, 2.6, 0.8, 0, 6.6, 4.9, "white"]],                                                                    // cream belly and chest
      headAt: [0, 9.6, 5],
      head: [[6, 5, 6.4, 0, 2.5, 0.7, "fur"], [4.6, 1.2, 5.2, 0, 0.1, 1.1, "fur"],                                                                         // skull and a narrower chin: the face tapers downward
             [2, 1.5, 1.2, 1.9, 5.6, 1.3, "fur"], [1.1, 1.3, 1, 1.9, 6.9, 1.3, "fur"], [1.1, 1.2, 0.3, 1.9, 5.8, 2, "earIn"],                              // ears, pink inside
             [2, 1.5, 1.2, -1.9, 5.6, 1.3, "fur"], [1.1, 1.3, 1, -1.9, 6.9, 1.3, "fur"], [1.1, 1.2, 0.3, -1.9, 5.8, 2, "earIn"],
             [2.6, 1.9, 1.2, 0, 1.1, 4.4, "white"], [0.9, 0.6, 0.5, 0, 1.85, 5.1, "nose"], [1.1, 0.25, 0.25, 0, 0.75, 5, "mouth"],                         // cream muzzle standing out of the face by one block (user 2026-12-09: one block shorter), pink nose
             [0.4, 0.6, 0.3, 0, 4.7, 3.95, "furD"], [0.4, 0.4, 0.3, 0.8, 4.8, 3.95, "furD"], [0.4, 0.4, 0.3, -0.8, 4.8, 3.95, "furD"],                    // three short forehead stripes at the top (clear of the eyes)
             [1, 0.4, 0.3, 2.5, 2, 3.95, "furD"], [1, 0.4, 0.3, -2.5, 2, 3.95, "furD"]]                                                                    // cheek stripes
             .concat(eyes(1.6, 3.2, 3.9, sex)),                                                                                                          // the same eyes as the dog's; lashes only on a female
      ears: [],
      tailAt: [0, 8.6, -5], tail: [{ len: 3.2, boxes: [[1.2, 1.2, 3.4, 0, 0, -1.6, "fur"], [1.3, 1.3, 0.9, 0, 0, -2.6, "furD"]] }, { len: 3.2, boxes: [[1.1, 1.1, 3.4, 0, 0, -1.6, "fur"], [1.2, 1.2, 0.9, 0, 0, -1.6, "furD"]] },
                                  { len: 3.2, boxes: [[1, 1, 3.4, 0, 0, -1.6, "fur"], [1.1, 1.1, 0.9, 0, 0, -1.2, "furD"]] }, { len: 2.4, boxes: [[0.9, 0.9, 2.6, 0, 0, -1.2, "fur"], [1, 1, 0.8, 0, 0, -2.1, "furD"]] }], tailUp: false,   // long striped tail
      legs: [{ id: "LF", front: true, at: [1.5, 5.4, 3.6] }, { id: "RF", front: true, at: [-1.5, 5.4, 3.6] },
             { id: "LH", front: false, at: [1.5, 5.4, -3.6] }, { id: "RH", front: false, at: [-1.5, 5.4, -3.6] }],
      thigh: [1.5, 1.5, "fur"], shin: [1.2, 1.2, "fur"], paw: [1.7, 1, 2.1, "white"]
    };
    if (cc) recolor(S.col, ["fur", "furL", "furD"], 0xf2a352, cc);
    return S;
  }
  // the two pets: the dog 오삼이 is shown as a male, the cat as a female (main session's reading: the user asked for the cat to feel feminine; the dog's sex was not given)
  var SPEC = { dog: dogSpec("poodle", "male"), cat: catSpec("female") };

  // ---- pure logic ------------------------------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  // The two pets never overlap (user 2026-12-09): when their centres are closer than R they push each other apart a little each frame (at most maxMove),
  // half each; a pet that is lying down is not moved (the other one takes the whole step); a step onto ground that is not walkable is not taken.
  // Pure: a, b = {x, z, state}; returns the distance moved in total. Display only.
  function separate(a, b, R, maxMove, walkable) {
    var dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= R) return 0;
    if (d < 1e-6) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }                         // exactly on each other: apart along x
    var need = Math.min(R - d, maxMove), fa = a.state === "lie" ? 0 : 1, fb = b.state === "lie" ? 0 : 1, sum = fa + fb, moved = 0; if (!sum) return 0;
    var ma = need * fa / sum, mb = need * fb / sum, ax = a.x - dx * ma, az = a.z - dz * ma, bx = b.x + dx * mb, bz = b.z + dz * mb;
    if (ma > 0 && (!walkable || walkable(ax, az))) { a.x = ax; a.z = az; moved += ma; }
    if (mb > 0 && (!walkable || walkable(bx, bz))) { b.x = bx; b.z = bz; moved += mb; }
    return moved;
  }
  var APART = 0.34;   // world units: about one body length of the pets at their scene scale
  function frac(x) { return x - Math.floor(x); }
  // deterministic generator (mulberry32). The pets' wandering is display only; the same seed gives the same walk.
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // where a foot is in its cycle: on the ground it moves back under the body exactly as far as the body moved forward
  // (stride * DUTY over the stance), in the air it swings forward along a cosine and lifts along a sine.
  function footAt(phase, stride, lift) {
    var p = frac(phase), S = stride * DUTY;
    if (p < DUTY) return { z: S / 2 - S * (p / DUTY), lift: 0, down: true };
    var u = (p - DUTY) / (1 - DUTY);
    return { z: -S / 2 + S * (0.5 - 0.5 * Math.cos(Math.PI * u)), lift: lift * Math.sin(Math.PI * u), down: false };
  }
  // two-bone leg in the hip's own y-z plane. Target = foot position relative to the hip (dy < 0 below the hip, dz forward).
  // Returns the hip angle and the knee angle for Object3D.rotation.x (a positive rotation.x swings a hanging leg backward),
  // and where the foot really ends (the target is pulled inside the reach when it is too far or too near).
  function legIK(dz, dy, a, b, front) {
    var d = Math.hypot(dz, dy), lo = Math.abs(a - b) + 1e-4, hi = a + b - 1e-4, dd = clamp(d, lo, hi);
    var phi = Math.atan2(dz, -dy);                              // direction hip -> foot, 0 = straight down, + forward
    var g = Math.acos(clamp((a * a + dd * dd - b * b) / (2 * a * dd), -1, 1));
    var bend = Math.PI - Math.acos(clamp((a * a + b * b - dd * dd) / (2 * a * b), -1, 1));
    var alpha = front ? phi - g : phi + g;                      // front leg: the elbow points back; hind leg: the knee points forward
    var knee = front ? -bend : bend;
    // forward kinematics with these angles (down-pointing leg rotated by -alpha about x, then the shin by knee on top)
    var th = alpha, fz = a * Math.sin(th) + b * Math.sin(th - knee), fy = -a * Math.cos(th) - b * Math.cos(th - knee);
    return { hip: -alpha, knee: knee, footZ: fz, footY: fy, reach: dd, clamped: dd !== d };
  }
  // check of a model: exactly two front and two hind legs, each with two segments (hip + knee)
  function legsOf(kind, spec) {
    var S = spec || SPEC[kind];
    return { front: S.legs.filter(function (l) { return l.front; }).length, hind: S.legs.filter(function (l) { return !l.front; }).length,
             ids: S.legs.map(function (l) { return l.id; }), segments: 2, total: S.legs.length };
  }
  function sizeOf(kind, spec) {
    var S = spec || SPEC[kind], top = 0, zmin = 0, zmax = 0;
    S.body.forEach(function (b) { top = Math.max(top, b[4] + b[1] / 2); zmin = Math.min(zmin, b[5] - b[2] / 2); zmax = Math.max(zmax, b[5] + b[2] / 2); });
    S.head.forEach(function (b) { top = Math.max(top, S.headAt[1] + b[4] + b[1] / 2); zmax = Math.max(zmax, S.headAt[2] + b[5] + b[2] / 2); });
    return { height: top * S.scale, length: (zmax - zmin) * S.scale };
  }

  // ---- behaviour (pure): where to go and what to do. env = { walkable(x, z), keepOut, R, home: [x, z] | null }
  //  states: walk -> stand -> (sit | lie) -> walk ...; night or a low mood sends the pet to its rest place to lie down.
  function Brain(kind, seed, start) {
    this.kind = kind; this.S = SPEC[kind]; this.rng = makeRng(seed);
    this.x = start[0]; this.z = start[1]; this.yaw = start[2] || 0; this.state = "stand"; this.t = 1 + this.rng() * 2; this.goal = null;
    this.dist = 0; this.speed = 0; this.mood = "normal"; this.sleepy = false; this.eat = 0; this.blocked = 0;
  }
  Brain.prototype.pathOk = function (env, x0, z0, x1, z1) {
    var L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(L / 0.2));
    for (var i = 1; i <= n; i++) { var k = i / n; if (!env.walkable(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k)) return false; }
    return true;
  };
  Brain.prototype.pick = function (env, near) {
    var r0 = env.keepOut + 0.5, r1 = Math.min(env.R - 1.4, env.keepOut + (near ? 1.4 : 4.6));
    for (var i = 0; i < 10; i++) {
      var here = Math.atan2(this.z, this.x), a = here + (this.rng() - 0.5) * (near ? 1.2 : 2.6), r = r0 + this.rng() * Math.max(0.2, r1 - r0);
      var x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.hypot(x - this.x, z - this.z) < 0.5 || !env.walkable(x, z) || !this.pathOk(env, this.x, this.z, x, z)) continue;
      return [x, z];
    }
    return null;
  };
  Brain.prototype.restPlace = function (env) { return env.home || null; };
  // a place beside the hero (user 2026-12-09: the pets go WITH the hero): a free spot 0.55 - 1.05 from the hero with a clear
  // straight way; if the tree is between, a step around the tree toward the hero's side
  var FOLLOW_FAR = 1.6;
  Brain.prototype.beside = function (env, Ld) {
    for (var i = 0; i < 8; i++) {
      var a = this.rng() * 6.283185307, r = 0.55 + this.rng() * 0.5, x = Ld.x + Math.cos(a) * r, z = Ld.z + Math.sin(a) * r;
      if (env.walkable(x, z) && this.pathOk(env, this.x, this.z, x, z)) return [x, z];
    }
    var me = Math.atan2(this.z, this.x), to = Math.atan2(Ld.z, Ld.x), d = Math.atan2(Math.sin(to - me), Math.cos(to - me)), rs = [Math.hypot(this.x, this.z), env.keepOut + 0.8, env.keepOut + 1.6];
    for (var j = 0; j < rs.length; j++) {
      var rr = clamp(rs[j], env.keepOut + 0.5, env.R - 1.4), aa = me + clamp(d, -0.7, 0.7), px = Math.cos(aa) * rr, pz = Math.sin(aa) * rr;
      if (env.walkable(px, pz) && this.pathOk(env, this.x, this.z, px, pz)) return [px, pz];
    }
    return null;
  };
  Brain.prototype.step = function (dt, env) {
    var S = this.S, wantRest = this.sleepy || this.mood === "low";
    this.speed = 0;
    // the ground changed under the pet (the tree grew, something was built): step outward until it stands on walkable ground
    if (!env.walkable(this.x, this.z)) { var rr = Math.hypot(this.x, this.z) || 1; if (rr < env.R) { this.x += this.x / rr * 0.04; this.z += this.z / rr * 0.04; } else { this.x -= this.x / rr * 0.04; this.z -= this.z / rr * 0.04; } this.state = "stand"; this.goal = null; this.t = 0.5; return; }
    if (this.eat > 0 && this.state !== "walk") { this.eat = Math.max(0, this.eat - dt); this.state = "eat"; if (this.eat === 0) { this.state = "stand"; this.t = 1.5; } return; }
    // user 2026-12-09: the dog stays close to its owner and sometimes runs AHEAD (half of the hero's walks, a spot 1.5 ahead on
    // the hero's heading); the cat is freer: it roams by itself and only comes back when the hero is far (4.5)
    var L0 = env.leader && !wantRest && !(this.eat > 0) ? env.leader : null, cat = this.kind === "cat", FAR = cat ? 4.5 : FOLLOW_FAR;
    if (L0 && L0.moving && !this.wasMoving) this.lead = !cat && this.rng() < 0.5;
    this.wasMoving = !!(L0 && L0.moving);
    var ahead = L0 && L0.moving && this.lead && env.walkable(L0.x + L0.hx * 1.5, L0.z + L0.hz * 1.5);
    var Ld = !L0 ? null : ahead ? { x: L0.x + L0.hx * 1.5, z: L0.z + L0.hz * 1.5, moving: true } : L0, dl = Ld ? Math.hypot(Ld.x - this.x, Ld.z - this.z) : 0;
    if (ahead) FAR = 0.7;
    this.ft = Math.max(0, (this.ft || 0) - dt);
    if (Ld && dl > FAR && this.ft === 0 && (this.state !== "walk" || !this.follow || Math.hypot(this.goal[0] - Ld.x, this.goal[1] - Ld.z) > FAR)) {
      this.ft = 0.4; var fp = this.beside(env, Ld);
      if (fp) { this.goal = [fp[0], fp[1], "stand"]; this.state = "walk"; this.follow = true; }
    }
    if (!Ld) this.follow = false;
    if (this.state === "walk") {
      var g = this.goal, dx = g[0] - this.x, dz = g[1] - this.z, L = Math.hypot(dx, dz);
      if (L < 0.06) { this.state = g[2] || "stand"; this.t = this.state === "lie" ? 8 + this.rng() * 10 : this.state === "sit" ? 4 + this.rng() * 6 : 1 + this.rng() * 2.5; this.goal = null; return; }
      var want = Math.atan2(dx, dz), dy = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)), turn = 3.2 * dt;
      this.yaw += clamp(dy, -turn, turn);
      var facing = Math.abs(dy) < 0.5 ? 1 : Math.abs(dy) < 1.2 ? 0.35 : 0;      // turn first, then go (no sliding sideways)
      var v = S.speed * (this.mood === "high" ? 1.15 : 1) * (this.follow ? clamp(dl / FOLLOW_FAR, 1, 1.8) : 1);
      if (this.follow && L0) v = Math.min(2.4, Math.max(v, L0.speed * (ahead ? 1.2 : dl > 2.5 ? 1.15 : cat ? 0.9 : 1.0)));   // the hero walks about twice as fast as a pet strolls: beside the hero the pet keeps the hero's pace (measured 2026-12-09: 1.17 against 0.55)
      v *= facing; var step = Math.min(L, v * dt);
      var nx = this.x + Math.sin(this.yaw) * step, nz = this.z + Math.cos(this.yaw) * step;
      if (step > 0 && !env.walkable(nx, nz)) { this.blocked++; this.state = "stand"; this.t = 0.6; this.goal = null; return; }
      this.x = nx; this.z = nz; this.dist += step; this.speed = dt > 0 ? step / dt : 0;
      return;
    }
    this.t -= dt;
    if (this.t > 0) return;
    // time to choose again
    if (wantRest) {
      var h = this.restPlace(env);
      if (h && Math.hypot(h[0] - this.x, h[1] - this.z) > 0.25) {
        if (env.walkable(h[0], h[1]) && this.pathOk(env, this.x, this.z, h[0], h[1])) { this.goal = [h[0], h[1], "lie"]; this.state = "walk"; return; }
        var mid = this.pick(env, false); if (mid) { this.goal = [mid[0], mid[1], "stand"]; this.state = "walk"; return; }
      }
      this.state = "lie"; this.t = 6 + this.rng() * 6; return;
    }
    if (Ld && !cat) {                                                      // beside the hero: no wandering. The hero walks -> stand ready; the hero stays -> sit, then lie, on the ground
      this.follow = false;
      if (Ld.moving) { this.state = "stand"; this.t = 0.6; return; }
      var rf = this.rng();
      if (this.state === "stand") { this.state = "sit"; this.t = 6 + rf * 6; }
      else if (this.state === "sit") { this.state = rf < 0.6 ? "lie" : "sit"; this.t = 10 + rf * 8; }
      else { this.state = "sit"; this.t = 5 + rf * 5; }
      return;
    }
    var r = this.rng(), lively = this.mood === "high";
    if (this.state === "lie" || this.state === "sit" || r < (lively ? 0.8 : 0.6)) {
      var p = this.pick(env, false);
      if (p) { var after = this.rng(); this.goal = [p[0], p[1], after < (lively ? 0.15 : 0.3) ? "lie" : after < 0.6 ? "sit" : "stand"]; this.state = "walk"; return; }
      this.state = "stand"; this.t = 1.5; return;
    }
    this.state = r < 0.85 ? "sit" : "stand"; this.t = 2 + this.rng() * 4;
  };

  // ---- three.js part -----------------------------------------------------------------------------------------------
  function lin(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }   // the scene renders in linear light (sRGB output): colours are given as sRGB and converted
  function hex(c) { return [lin(((c >> 16) & 255) / 255), lin(((c >> 8) & 255) / 255), lin((c & 255) / 255)]; }
  // one geometry from a list of boxes, coloured per box (vertex colours); curl adds small raised cubes on fur boxes
  function partGeometry(THREE, S, boxes) {
    var pos = [], nor = [], col = [], idx = [], n = 0, s = S.scale;
    function add(w, h, d, x, y, z, c) {
      var hx = w / 2, hy = h / 2, hz = d / 2, rgb = hex(c);
      var F = [[1, 0, 0, [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]]], [-1, 0, 0, [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]]],
               [0, 1, 0, [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]]], [0, -1, 0, [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]]],
               [0, 0, 1, [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]], [0, 0, -1, [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]]]];
      F.forEach(function (f) {
        f[3].forEach(function (v) { pos.push((x + v[0]) * s, (y + v[1]) * s, (z + v[2]) * s); nor.push(f[0], f[1], f[2]); col.push(rgb[0], rgb[1], rgb[2]); });
        idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
      });
    }
    boxes.forEach(function (b) {
      add(b[0], b[1], b[2], b[3], b[4], b[5], S.col[b[6]]);
      if (S.curl && (S.curlOn || ["fur", "furL", "furD"]).indexOf(b[6]) >= 0 && b[0] >= 2 && b[1] >= 2 && b[2] >= 2) {
        // curls: cubes of 1.1 px on a 2 px lattice over the top and the two sides, every other one, alternating the two browns
        var k = 0, c0 = S.col[S.curl[0]], c1 = S.col[S.curl[1]], q = S.curlSize || 1.1, up = S.curlLift || 0.2, th = 0.7 + (up - 0.2) * 2;
        for (var iz = -b[2] / 2 + 1; iz <= b[2] / 2 - 1 + 1e-6; iz += 2) {
          for (var ix = -b[0] / 2 + 1; ix <= b[0] / 2 - 1 + 1e-6; ix += 2) { if ((k++ & 1) === 0) add(q, th, q, b[3] + ix, b[4] + b[1] / 2 + up, b[5] + iz, (k & 2) ? c0 : c1); }
          for (var iy = -b[1] / 2 + 1; iy <= b[1] / 2 - 1 + 1e-6; iy += 2) {
            if ((k++ & 1) === 0) { add(th, q, q, b[3] + b[0] / 2 + up, b[4] + iy, b[5] + iz, (k & 2) ? c0 : c1); add(th, q, q, b[3] - b[0] / 2 - up, b[4] + iy, b[5] + iz, (k & 2) ? c1 : c0); }
          }
        }
      }
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    return g;
  }
  function build(THREE, kind, material, spec) {
    var S = spec || SPEC[kind], s = S.scale, rootG = new THREE.Group(), body = new THREE.Group();
    rootG.add(body);
    function mesh(boxes) { var m = new THREE.Mesh(partGeometry(THREE, S, boxes), material); m.castShadow = true; m.receiveShadow = true; return m; }
    function group(at, boxes, parent) { var g = new THREE.Group(); g.position.set(at[0] * s, at[1] * s, at[2] * s); if (boxes) g.add(mesh(boxes)); parent.add(g); return g; }
    // the body group's origin is the middle between the hips, at hip height: the body pitches about it
    var pivotY = S.hipY;
    function rel(b) { return [b[0], b[1], b[2], b[3], b[4] - pivotY, b[5], b[6]]; }
    body.add(mesh(S.body.map(rel)));
    var head = group([S.headAt[0], S.headAt[1] - pivotY, S.headAt[2]], S.head, body);
    var ears = S.ears.map(function (e) { return group(e.at, e.boxes, head); });
    var tail = [], tp = body, at = [S.tailAt[0], S.tailAt[1] - pivotY, S.tailAt[2]];
    S.tail.forEach(function (seg, i) { var g = group(at, seg.boxes, tp); tail.push(g); tp = g; at = S.tailUp ? [0, seg.len, 0] : [0, 0, -seg.len]; });
    var legs = S.legs.map(function (l) {
      var hip = group([l.at[0], l.at[1] - pivotY, l.at[2]], [[S.thigh[0], S.a, S.thigh[1], 0, -S.a / 2, 0, S.thigh[2]]], body);
      var knee = group([0, -S.a, 0], [[S.shin[0], S.b, S.shin[1], 0, -S.b / 2, 0, S.shin[2]], [S.paw[0], S.paw[1], S.paw[2], 0, -S.b + S.paw[1] / 2, 0.35, S.paw[3]]], hip);
      return { id: l.id, front: l.front, at: l.at, hip: hip, knee: knee, phase: GAIT[l.id], plantY: 0 };
    });
    return { kind: kind, S: S, root: rootG, body: body, head: head, ears: ears, tail: tail, legs: legs, pose: { pitch: 0, drop: 0, headX: 0, headY: 0 }, footErr: 0 };
  }
  // pose targets per state: body pitch (negative = front up), how far the hips drop (px), head pitch, foot spread
  var POSE = {
    stand: { pitch: 0, drop: 0, head: 0 }, walk: { pitch: 0, drop: 0, head: 0.05 },
    sit: { pitch: -0.42, drop: 2.3, head: 0.3 }, lie: { pitch: 0, drop: 3.9, head: 0.35 }, eat: { pitch: 0.16, drop: 0.3, head: 0.95 }
  };
  // one frame of a pet: brain state -> joints. ground(x, z) = terrain height. t = seconds.
  function animate(pet, brain, dt, t, ground) {
    var S = pet.S, s = S.scale, P = POSE[brain.state] || POSE.stand, k = 1 - Math.exp(-dt / 0.22), ps = pet.pose;
    var lively = brain.mood === "high" ? 1 : brain.mood === "low" ? 0.35 : 0.65;
    ps.pitch += (P.pitch - ps.pitch) * k; ps.drop += (P.drop - ps.drop) * k; ps.headX += (P.head - ps.headX) * k;
    var walking = brain.state === "walk" && brain.speed > 1e-4, cyc = brain.dist / (S.stride * s);
    var bob = walking ? 0.25 * Math.cos(4 * Math.PI * cyc) : 0.12 * Math.sin(t * 1.6 + (pet.kind === "cat" ? 1 : 0));   // px: a walking body rises twice a cycle; standing still it breathes
    var gy = ground(brain.x, brain.z);
    pet.groundY = pet.groundY === undefined ? gy : pet.groundY + (gy - pet.groundY) * (1 - Math.exp(-dt / 0.12));          // steps of the block ground are taken smoothly
    var sy = Math.sin(brain.yaw), cy = Math.cos(brain.yaw);
    pet.root.position.set(brain.x, pet.groundY, brain.z); pet.root.rotation.y = brain.yaw;
    var by = S.hipY - ps.drop + bob;                             // body pivot height above the ground (px)
    pet.body.position.set(0, by * s, 0); pet.body.rotation.x = ps.pitch;
    var cp = Math.cos(ps.pitch), sp = Math.sin(ps.pitch), worst = 0;
    pet.legs.forEach(function (L) {
      var f = walking ? footAt(cyc - L.phase, S.stride, S.lift) : { z: 0, lift: 0 }, hz = L.at[2], sit = brain.state === "sit", lie = brain.state === "lie";
      // foot target in the pet's own un-pitched frame (px): under the hip while walking; folded forward when sitting or lying
      var fz = hz + f.z + (lie ? (L.front ? 2.6 : 1.8) : sit && !L.front ? 2.2 : 0) * Math.min(1, ps.drop / 2);
      var wx = brain.x + (L.at[0] * cy + fz * sy) * s, wz = brain.z + (-L.at[0] * sy + fz * cy) * s;
      var fy = clamp((ground(wx, wz) - pet.groundY) / s, -1.6, 1.6) + f.lift;                                // the foot stands on its own block
      // hip position in the same frame: pivot + R(pitch) * (0, 0, hz)   (three.js rotation about x: y' = -z sin, z' = z cos)
      var hy = by - hz * sp, hzz = hz * cp;
      var vy = fy - hy, vz = fz - hzz;                                                      // hip -> foot, un-pitched frame
      var ly = vy * cp + vz * sp, lz = -vy * sp + vz * cp;                                  // the same vector in the pitched body's frame
      var r = legIK(lz, ly, S.a, S.b, L.front);
      L.hip.rotation.x = r.hip; L.knee.rotation.x = r.knee;
      worst = Math.max(worst, Math.hypot(r.footZ - lz, r.footY - ly));
    });
    pet.footErr = worst * s;
    // head: nods with the walk, looks around when idle; the dog's ears and tail swing, the cat's tail sways slowly
    pet.head.rotation.x = ps.headX + (walking ? 0.05 * Math.sin(4 * Math.PI * cyc) : 0.04 * Math.sin(t * 0.9)) - ps.pitch * 0.8;
    pet.head.rotation.y = walking || brain.state === "eat" ? 0 : 0.35 * Math.sin(t * 0.37 + (pet.kind === "cat" ? 2 : 0)) * (brain.state === "lie" ? 0.3 : 1);
    if (brain.state === "eat") pet.head.rotation.x += 0.12 * Math.sin(t * 9);
    pet.ears.forEach(function (e, i) { var sgn = i ? -1 : 1; e.rotation.z = sgn * (0.06 + (walking ? 0.12 * Math.abs(Math.sin(2 * Math.PI * cyc)) : 0.03 * Math.sin(t * 1.3))); e.rotation.x = walking ? 0.1 * Math.sin(4 * Math.PI * cyc + 0.6) : 0; });
    if (pet.kind === "dog") {
      var wag = brain.state === "lie" ? 0.15 : lively;
      pet.tail[0].rotation.z = 0.5 * wag * Math.sin(t * (6 + 6 * lively)); pet.tail[0].rotation.x = -0.25 - ps.pitch;
      if (pet.tail[1]) pet.tail[1].rotation.x = 0.5;                                                  // a curled tail bends forward over the back
    } else {
      var up = brain.mood === "high" && brain.state !== "lie" ? 0.9 : brain.state === "lie" ? -0.1 : 0.35;
      pet.tail.forEach(function (g, i) { g.rotation.x = (i === 0 ? up - ps.pitch : up * 0.5) + 0.06 * Math.sin(t * 1.1 + i); g.rotation.y = (0.25 + 0.1 * i) * Math.sin(t * 0.8 - i * 0.7) * (brain.state === "lie" ? 2.2 : 1); });
    }
  }

  // ---- the scene side: create both pets and their rest place, and update them every frame ---------------------------
  // api = window.dreamScene of the block scene. env(): { walkable, height, keepOut, R, night, home: [x, z] | null }
  function mount(THREE, api, envFn) {
    var mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    var shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false });
    var out = { pets: [], on: true, bed: null, env: envFn, mood: "normal", look: null, breed: "poodle", sex: { dog: SPEC.dog.sex, cat: SPEC.cat.sex }, coat: { dog: "natural", cat: "natural" }, has: { dog: true, cat: true } };
    function swap(i, S2) {                                                 // another body for the same pet (same brain, same place)
      var o = out.pets[i], old = o.pet.root, np = build(THREE, o.pet.kind, mat, S2);
      np.root.add(shadowOf(S2)); np.root.position.copy(old.position); np.root.rotation.copy(old.rotation); np.root.visible = old.visible;
      if (old.parent) { old.parent.add(np.root); old.parent.remove(old); }
      old.traverse(function (m) { if (m.geometry) m.geometry.dispose(); });
      o.pet = np; o.brain.S = S2;
    }
    function shadowOf(S) { var sh = new THREE.Mesh(new THREE.CircleGeometry(S.scale * 6.2, 12), shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; sh.scale.set(0.8, 1.25, 1); sh.castShadow = false; sh.receiveShadow = false; return sh; }
    function place(a, r) { var e = envFn(); for (var i = 0; i < 40; i++) { var aa = a + i * 0.21, rr = e.keepOut + r + (i % 4) * 0.25, x = Math.cos(aa) * rr, z = Math.sin(aa) * rr; if (e.walkable(x, z)) return [x, z, aa + Math.PI]; } return [Math.cos(a) * (e.keepOut + r), Math.sin(a) * (e.keepOut + r), a + Math.PI]; }
    [["dog", 5301, 0.75, 0.9], ["cat", 7702, 1.65, 1.3]].forEach(function (d) {
      var p = build(THREE, d[0], mat), st = place(d[2], d[3]), b = new Brain(d[0], d[1], st);
      p.root.add(shadowOf(SPEC[d[0]]));
      api.addCharacter(p.root, st[0], st[1]);
      out.pets.push({ pet: p, brain: b });
    });
    // rest place: a small basket with a cushion (blocks), beside the tree. The pets lie down here at night or when the day's resonance is low.
    (function () {
      var st = place(1.2, 0.75), S = { scale: 0.04, col: { rim: 0x8a6a48, rimD: 0x6e5236, cush: 0xe8dcc4, cushD: 0xd4c4a4 }, curl: null };
      var g = new THREE.Group(), boxes = [[14, 1.2, 12, 0, 0.6, 0, "rimD"], [12, 1.6, 10, 0, 1.6, 0, "cush"], [8, 0.5, 6, 0, 2.5, 0, "cushD"],
        [14, 3, 1.2, 0, 2.1, 6, "rim"], [14, 3, 1.2, 0, 2.1, -6, "rim"], [1.2, 3, 12, 7, 2.1, 0, "rim"], [1.2, 3, 12, -7, 2.1, 0, "rim"]];
      var m = new THREE.Mesh(partGeometry(THREE, S, boxes), mat); g.add(m); api.addCharacter(g, st[0], st[1]); g.rotation.y = st[2];
      var side = null, e0 = envFn();
      for (var i = 0; i < 12 && !side; i++) { var a = st[2] + Math.PI / 2 + i * Math.PI / 6, x = st[0] + Math.cos(a) * 0.62, z = st[1] + Math.sin(a) * 0.62; if (e0.walkable(x, z)) side = [x, z]; }
      out.bed = { group: g, at: [st[0], st[1]], side: side || [st[0], st[1]] };
    })();
    out.update = function (dt, t) {
      if (!out.on) return;
      var e = envFn(), ground = e.height;
      var env = { walkable: e.walkable, keepOut: e.keepOut, R: e.R, home: null, leader: null };
      if (e.leader) {                                                      // the hero on the island: where, and whether walking (held 1 s so a short pause is not "stays")
        var lp = out._lp; if (lp && dt > 0 && Math.hypot(e.leader.x - lp.x, e.leader.z - lp.z) / dt > 0.05) out._lm = 1; else out._lm = Math.max(0, (out._lm || 0) - dt);
        out._lp = { x: e.leader.x, z: e.leader.z }; if (lp) { var hx = e.leader.x - lp.x, hz = e.leader.z - lp.z, hl = Math.hypot(hx, hz); if (hl > 1e-5) out._lh = [hx / hl, hz / hl]; }
        var lh = out._lh || [0, 0]; env.leader = { x: e.leader.x, z: e.leader.z, moving: out._lm > 0, hx: lh[0], hz: lh[1], speed: lp && dt > 0 ? Math.min(3.4, Math.hypot(e.leader.x - lp.x, e.leader.z - lp.z) / dt) : 0 };
      } else out._lp = null;
      // the bed is not a wall for the pets: they may step onto it
      var wb = e.walkable; env.walkable = function (x, z) { return wb(x, z) || (out.bed && Math.hypot(x - out.bed.at[0], z - out.bed.at[1]) < 0.3); };
      out.pets.forEach(function (o, i) {
        o.brain.mood = out.mood; o.brain.sleepy = e.night > 0.6;
        env.home = out.bed ? (i === 1 ? out.bed.at : out.bed.side) : null;          // the cat lies on the cushion, the dog beside the basket
        // the two never stand in the same place: a pet whose goal is taken by the other waits a moment
        var other = out.pets[1 - i].brain; if (out.has.dog && out.has.cat && o.brain.state === "walk" && Math.hypot(other.x - o.brain.x, other.z - o.brain.z) < 0.28 && other.state !== "walk") { o.brain.state = "stand"; o.brain.t = 0.8; o.brain.goal = null; }
        o.brain.step(dt, env);
      });
      // a pet never stands inside the hero (user 2026-12-09): within 0.45 of the hero the pet alone steps out (the hero does not move for it)
      if (env.leader) out.pets.forEach(function (o) {
        var b = o.brain, dx = b.x - env.leader.x, dz = b.z - env.leader.z, d = Math.hypot(dx, dz); if (d >= 0.45) return;
        if (d < 1e-4) { dx = Math.sin(b.yaw + 1.57); dz = Math.cos(b.yaw + 1.57); d = 1; }
        var m = Math.min(0.45 - d, dt * 1.2), nx = b.x + dx / d * m, nz = b.z + dz / d * m;
        if (env.walkable(nx, nz)) { b.x = nx; b.z = nz; }
      });
      if (out.has.dog && out.has.cat) separate(out.pets[0].brain, out.pets[1].brain, APART, dt * 0.35, env.walkable);   // they push each other apart, a little each frame
      out.pets.forEach(function (o, i) {
        env.home = out.bed ? (i === 1 ? out.bed.at : out.bed.side) : null;
        animate(o.pet, o.brain, dt, t, ground);
        if (i === 1 && o.brain.state === "lie" && env.home && Math.hypot(o.brain.x - env.home[0], o.brain.z - env.home[1]) < 0.3) o.pet.root.position.y += 2.4 * 0.04;   // the cat lies on the cushion, not in it
      });
    };
    out.set = function (o) {
      if (!o) return;
      if (o.pets !== undefined) { out.on = !(o.pets === false || o.pets === 0 || o.pets === "0"); out.pets.forEach(function (p) { p.pet.root.visible = out.on; }); if (out.bed) out.bed.group.visible = out.on; }
      var nb = o.dogBreed && BREEDS[o.dogBreed] ? o.dogBreed : out.breed, ds = sexOf(o.dogSex, out.sex.dog), cs = sexOf(o.catSex, out.sex.cat);
      var dct = o.dogCoat && o.dogCoat in DOG_COATS ? o.dogCoat : out.coat.dog, cct = o.catCoat && o.catCoat in CAT_COATS ? o.catCoat : out.coat.cat;
      if (nb !== out.breed || ds !== out.sex.dog || dct !== out.coat.dog) { swap(0, dogSpec(nb, ds, dct)); out.breed = nb; out.sex.dog = ds; out.coat.dog = dct; }   // another breed, sex or coat: display only
      if (cs !== out.sex.cat || cct !== out.coat.cat) { swap(1, catSpec(cs, cct)); out.sex.cat = cs; out.coat.cat = cct; }
      // each pet can be absent (user 2026-12-09: the player adds a dog or a cat at the origin registration)
      function onOff(v) { return !(v === false || v === 0 || v === "0"); }
      if (o.dog !== undefined && o.dog !== null) out.has.dog = onOff(o.dog);
      if (o.cat !== undefined && o.cat !== null) out.has.cat = onOff(o.cat);
      out.pets[0].pet.root.visible = out.on && out.has.dog; out.pets[1].pet.root.visible = out.on && out.has.cat; if (out.bed) out.bed.group.visible = out.on && (out.has.dog || out.has.cat);
      if (o.petMood === "low" || o.petMood === "normal" || o.petMood === "high") out.mood = o.petMood;
      if (o.petEat) { var d = out.pets[0].brain, e = envFn(), a = Math.atan2(d.z, d.x), r = e.keepOut + 0.45; d.goal = [Math.cos(a) * r, Math.sin(a) * r, "stand"]; d.state = "walk"; d.eat = 2.5 + 0.5 * Math.min(4, +o.petEat || 1); }
    };
    out.info = function () { return { on: out.on, has: { dog: out.has.dog, cat: out.has.cat }, coat: { dog: out.coat.dog, cat: out.coat.cat }, mood: out.mood, breed: out.breed, sex: { dog: out.sex.dog, cat: out.sex.cat }, pets: out.pets.map(function (o) { return { kind: o.pet.kind, state: o.brain.state, x: +o.brain.x.toFixed(3), z: +o.brain.z.toFixed(3), dist: +o.brain.dist.toFixed(3), footErr: +o.pet.footErr.toFixed(4), blocked: o.brain.blocked, legs: o.pet.legs.length }; }) }; };
    return out;
  }

  return { SPEC: SPEC, BREEDS: BREEDS, dogSpec: dogSpec, catSpec: catSpec, eyes: eyes, EYE: EYE, separate: separate, APART: APART, DOG_COATS: DOG_COATS, CAT_COATS: CAT_COATS, GAIT: GAIT, DUTY: DUTY, footAt: footAt, legIK: legIK, legsOf: legsOf, sizeOf: sizeOf, makeRng: makeRng, Brain: Brain, build: build, animate: animate, mount: mount, POSE: POSE };
});
