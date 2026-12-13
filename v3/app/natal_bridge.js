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
    birthUtc: n.birthUtc,
    luck: out.routes.map(r => ({ direction: r.direction, firstAgeYears: r.firstAgeYears, firstStartUtc: r.firstStartUtc })),
  };
}

// Birthplace choices (user 2026-12-04: typing a name gave errors, e.g. a name shared by two places). Search the SDK's own place list by name or alias:
// exact matches first, then names that start with the text, then names that contain it. Each result carries the place's unique id, which the chart
// accepts as "city" without any ambiguity. Plain data only.
// The name of a place in the player's language, taken from the place's own alias list by script (Hangul, kana or Han, Cyrillic); other languages show the
// Latin name. Falls back to the Latin name when the place has no alias in that script.
const HAN = /[一-鿿]/, KANA = /[぀-ヿ]/, HANGUL = /[가-힣]/;
const SIMPL = /[东国门马车长风际阳阴广济宁兰龙关云苏湾岛桥铁体学话读书义乐习兴闻电网业东丰为乌产亚京]/.source.replace("京", "");   // characters only the simplified script uses
const TRAD = /[東國門馬車長風際陽陰廣濟寧蘭龍關雲蘇灣島橋鐵體學話讀書義樂習興聞電網業豐為烏產亞]/.source;                  // characters only the traditional script uses
const RU_OK = /^[А-Яа-яЁё][А-Яа-яЁё \-.']*$/;
const TL = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "z", з: "z", и: "i", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "k", ц: "c", ч: "c", ш: "s", щ: "s", э: "e", ю: "y", я: "y" };
const tl3 = (x) => [...x.toLowerCase()].slice(0, 3).map((c) => TL[c] || (/[a-z]/.test(c) ? c : "")).join("");
// The name of a place in the player's language, taken from the place's own alias list by script (Hangul, Han, Cyrillic); other languages show the Latin name.
// The alias list has no language tags, so the script variants are picked by simple rules (simplified or traditional characters; a Russian spelling whose
// first letters match the Latin name). Falls back to the Latin name when nothing fits.
export function localName(p, lang) {
  const base = p.displayName || p.aliases[0];
  const al = p.aliases.filter((a) => typeof a === "string" && a.length >= 1 && a.length <= 24 && !a.startsWith("GN:"));
  const bySize = (a, b) => (a.length < 2) - (b.length < 2) || a.length - b.length;
  if (lang === "ko") return al.find((a) => HANGUL.test(a)) || base;
  if (lang === "ru") {
    const ru = al.filter((a) => RU_OK.test(a)).sort(), pre = tl3(base);
    return ru.find((a) => pre && tl3(a) === pre) || ru[0] || base;
  }
  if (lang === "zh-Hans" || lang === "zh-Hant" || lang === "ja") {
    const han = al.filter((a) => HAN.test(a) && !KANA.test(a) && !HANGUL.test(a)).sort(bySize);
    const bad = new RegExp(lang === "zh-Hans" ? TRAD : SIMPL);
    const good = han.filter((a) => !bad.test(a));
    return (good.length ? good : han)[0] || base;
  }
  return base;
}
const LOCAL = { ko: HANGUL, ja: /[぀-ヿ一-鿿]/, "zh-Hans": HAN, "zh-Hant": HAN, ru: /[Ѐ-ӿ]/ };
// In a language with its own script, a place that has no name in that script is left out (the player could not read the Latin one).
const shown = (p, lang) => !LOCAL[lang] || LOCAL[lang].test(localName(p, lang));
const FOLD = (x) => String(x).normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
export function searchPlaces(query, limit = 8, country = null, lang = "en") {
  const q = FOLD(query || ""); if (q.length < 1) return [];
  const rows = [];
  for (const p of places) {
    if (country && p.country !== country) continue;
    if (!shown(p, lang)) continue;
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
  return rows.slice(0, limit).map(({ p }) => ({ id: p.id, name: p.displayName || p.aliases[0], label: localName(p, lang), country: p.country, admin: p.admin || "", zone: p.zone, lat: p.lat, lon: p.lon }));
}

// Countries and the places of one country (the country and city pickers). A Hangul alias, when the place has one, is returned as "ko".
export function listCountries(lang = "en") {
  const n = {}; for (const p of places) if (shown(p, lang)) n[p.country] = (n[p.country] || 0) + 1;
  return Object.keys(countries).filter((code) => n[code]).map((code) => ({ code, name: countries[code], n: n[code] }));   // uninhabited territories without any place are left out
}
export function placesOf(code, lang = "en") {
  return places.filter((p) => p.country === code && shown(p, lang)).map((p) => ({
    id: p.id, name: p.displayName || p.aliases[0], label: localName(p, lang), zone: p.zone, lat: p.lat, lon: p.lon,
  })).sort((a, b) => a.label.localeCompare(b.label, lang));
}

// One place by its unique id (for the quick buttons): the zone and reference coordinates the chart and the Core both accept.
export function placeById(id) {
  const p = places.find((x) => x.id === id);
  return p ? { id: p.id, name: p.displayName || p.aliases[0], zone: p.zone, lat: p.lat, lon: p.lon } : null;
}

if (typeof window !== "undefined") window.DT_NATAL = Object.freeze({ info, chart, searchPlaces, placeById, listCountries, placesOf });
