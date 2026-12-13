// Mission day (U3). Decisions 88, 91, 124 Q12: a mission day runs from 04:00 to 03:59 local time and is confirmed at
// the next 04:00. Times are integer UTC milliseconds plus the local offset in minutes, both stored with every record.
// Open (DIARY:5): which offset governs a day when the offset changes inside it. Here each record uses its own offset
// for its day key, and a day's confirmation instant uses the offset the caller passes (normally the device's offset).
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DT_MISSIONDAY = api;
})(this, function () {
  "use strict";
  var HOUR = 3600000, DAY_MS = 24 * HOUR, START = 4 * HOUR;

  function checkTime(utcMs, offsetMin) {
    if (!Number.isSafeInteger(utcMs) || !Number.isSafeInteger(offsetMin) || Math.abs(offsetMin) > 18 * 60) throw new Error("MISSIONDAY_BAD_TIME");
  }
  function pad(n, w) { return String(n).padStart(w, "0"); }
  function keyOfLocal(localMs) {
    var d = new Date(localMs - START);
    return pad(d.getUTCFullYear(), 4) + "-" + pad(d.getUTCMonth() + 1, 2) + "-" + pad(d.getUTCDate(), 2);
  }
  // The mission day a moment belongs to.
  function dayKey(utcMs, offsetMin) {
    checkTime(utcMs, offsetMin);
    return keyOfLocal(utcMs + offsetMin * 60000);
  }
  // The UTC instant at which a mission day is confirmed: the next day's 04:00 in the given offset.
  function confirmAt(key, offsetMin) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    if (!m) throw new Error("MISSIONDAY_BAD_KEY");
    return Date.UTC(+m[1], +m[2] - 1, +m[3] + 1, 4, 0, 0, 0) - offsetMin * 60000;
  }
  function next(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + 1));
    return pad(d.getUTCFullYear(), 4) + "-" + pad(d.getUTCMonth() + 1, 2) + "-" + pad(d.getUTCDate(), 2);
  }
  function compare(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  return { dayKey: dayKey, confirmAt: confirmAt, next: next, compare: compare, DAY_MS: DAY_MS };
});
