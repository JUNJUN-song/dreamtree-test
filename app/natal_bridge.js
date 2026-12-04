// Saju program bridge: the player's origin chart (사주 원국) comes from the user's saju program - the offline almanac
// "Genesis Natal SDK" 0.6.2-almanac.3 (vendor/natal_sdk, byte copy; JPL DE440s solar terms 1898-2149, zones to 2152) -
// not from the calendar copy inside the Genesis Core. The Core is the root of the world; the tree builds the personal
// resonance from this chart (src/engine/genesis_interface.js passes these pillars to the Core's profile functions).
// Browser: <script type="module" src="natal_bridge.js"> sets window.DT_NATAL (app/index.html maps the SDK's .mjs imports to
// the byte-identical vendor/natal_sdk/browser/*.js copies, because the app servers do not send .mjs with a script type).
// Node: require()/import of this file gives the same functions from vendor/natal_sdk/src/*.mjs.
//   chart(birth) -> { status: "ready", pillars: [year, month, day, hour] (two characters each), pillarsKo, dayMaster,
//                     hidden: per pillar [{role, stem, element, tenGod}] (Korean hidden-stem table of the program),
//                     location: {city, zone}, luck: [{direction, firstAgeYears, firstStartUtc}] (대운 start, one route
//                     when the direction is known) }
//                 or { status: "unresolved", reason } - an unresolved chart is never replaced by a guess.
// Plain data only; the birth input has the same form as the engine interface's (calendar, date, time, city, sex_rule, leap).
import { birthChart, VERSION, DATA_ID, PROFILE, places, countries } from "../vendor/natal_sdk/src/index.mjs";

export const info = Object.freeze({ name: "Genesis Natal SDK", version: VERSION, label: "0.6.2a3", dataId: DATA_ID, profile: PROFILE });

export function chart(birth) {
  const out = birthChart(birth);
  if (!out || out.status !== "ready") return { status: "unresolved", reason: String((out && out.reason) || "UNKNOWN") };
  const n = out.natal;
  return {
    status: "ready",
    pillars: n.pillars.slice(),
    pillarsKo: n.pillarsKo.slice(),
    dayMaster: n.reading.dayMaster,
    hidden: n.reading.pillars.map(p => p.hidden.map(h => ({ role: h.role, stem: h.stem, element: h.element, tenGod: h.tenGod }))),
    location: { city: n.location.city, zone: n.location.zone },
    luck: out.routes.map(r => ({ direction: r.direction, firstAgeYears: r.firstAgeYears, firstStartUtc: r.firstStartUtc })),
  };
}

// Birthplace choices (user 2026-12-04: typing a name gave errors, e.g. a name shared by two places). Search the SDK's own place list by name or alias:
// exact matches first, then names that start with the text, then names that contain it. Each result carries the place's unique id, which the chart
// accepts as "city" without any ambiguity. Plain data only.
const FOLD = (x) => String(x).normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
export function searchPlaces(query, limit = 8, country = null) {
  const q = FOLD(query || ""); if (q.length < 1) return [];
  const rows = [];
  for (const p of places) {
    if (country && p.country !== country) continue;
    let best = 9;
    const names = [p.displayName, ...p.aliases];
    for (const n of names) {
      if (typeof n !== "string" || n.length > 40 || /^(GN:|[A-Z]{2}[-@])/.test(n)) continue;
      const f = FOLD(n);
      const r = f === q ? 0 : f.startsWith(q) ? 1 : f.includes(q) ? 2 : 9;
      if (r < best) best = r; if (best === 0) break;
    }
    if (best < 9) rows.push({ r: best, kr: p.country === "KR" ? 0 : 1, len: (p.displayName || "").length, p });
  }
  rows.sort((a, b) => a.r - b.r || a.kr - b.kr || a.len - b.len);
  return rows.slice(0, limit).map(({ p }) => ({ id: p.id, name: p.displayName || p.aliases[0], country: p.country, admin: p.admin || "", zone: p.zone, lat: p.lat, lon: p.lon }));
}

// Countries and the places of one country (the country and city pickers). A Hangul alias, when the place has one, is returned as "ko".
export function listCountries() { return Object.keys(countries).map((code) => ({ code, name: countries[code] })); }
export function placesOf(code) {
  return places.filter((p) => p.country === code).map((p) => ({
    id: p.id, name: p.displayName || p.aliases[0], ko: (p.aliases.find((a) => typeof a === "string" && a.length <= 20 && /[가-힣]/.test(a)) || ""),
    zone: p.zone, lat: p.lat, lon: p.lon,
  })).sort((a, b) => a.name.localeCompare(b.name));
}

// One place by its unique id (for the quick buttons): the zone and reference coordinates the chart and the Core both accept.
export function placeById(id) {
  const p = places.find((x) => x.id === id);
  return p ? { id: p.id, name: p.displayName || p.aliases[0], zone: p.zone, lat: p.lat, lon: p.lon } : null;
}

if (typeof window !== "undefined") window.DT_NATAL = Object.freeze({ info, chart, searchPlaces, placeById, listCountries, placesOf });
