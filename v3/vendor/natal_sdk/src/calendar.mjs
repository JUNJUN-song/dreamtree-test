import { EPHEMERIS } from './ephemeris.mjs';
import { TABLES } from './tables.mjs';
import { upper, offsetAt, fail, resolvePlace, civilUtc } from './geography.mjs';

export const STEMS='甲乙丙丁戊己庚辛壬癸', BRANCHES='子丑寅卯辰巳午未申酉戌亥';
export const SK='갑을병정무기경신임계', BK='자축인묘진사오미신유술해';
export const DAY=86400000000, YEAR=31556952000000, TERM_GUARD=120000000;
// Last local year of luck and term queries (0.6.2-almanac.3; almanac.2: 2099). The term table runs 1898-2149.
export const LAST_LOCAL_YEAR=2147;
export const mod=(a,n)=>((a%n)+n)%n;
export const cycle=n=>STEMS[mod(n,10)]+BRANCHES[mod(n,12)];
export const CYCLE=Array.from({length:60},(_,i)=>cycle(i));
export const korean=p=>SK[STEMS.indexOf(p[0])]+BK[BRANCHES.indexOf(p[1])];
export const TERM_NAMES=['소한','입춘','경칩','청명','입하','망종','소서','입추','백로','한로','입동','대설'];
export const PROFILE='genesis-korean-mean-midnight-2026f-r1';
const EPOCH_DAY=Date.UTC(2000,0,7)*1000;
const pad=(x,n)=>String(x).padStart(n,'0');
export function dayString(ms) { return new Date(ms).toISOString().slice(0,10); }
export function isoUs(us) {
  const ms=Math.floor(us/1000);
  return new Date(ms).toISOString().slice(0,-1)+pad(mod(us,1000),3)+'Z';
}
export function solarDate(s) {
  const m=typeof s==='string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) fail('INVALID_DATE');
  const n=Date.UTC(+m[1],+m[2]-1,+m[3]);
  if (!Number.isFinite(n)||dayString(n)!==s) fail('INVALID_DATE');
  return n;
}
function timeParts(s) {
  const m=typeof s==='string' && /^(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?$/.exec(s);
  if (!m||+m[1]>23||+m[2]>59||+(m[3]??0)>59) fail('INVALID_TIME');
  return {us:(+m[1]*3600 + +m[2]*60 + +(m[3]??0))*1e6 + +((m[4]??'').padEnd(6,'0')),
    width:m[3]===undefined?60e6:m[4]===undefined?1e6:10**(6-m[4].length)};
}
export function parseUtc(s) {
  const m=typeof s==='string' && /^(\d{4}-\d\d-\d\d)T(\d\d:\d\d:\d\d(?:\.\d{1,6})?)(Z|([+-])(\d\d):(\d\d))$/.exec(s);
  if (!m || (m[4] && (+m[5]>23||+m[6]>59))) fail('UTC_OFFSET_REQUIRED');
  const offset=m[4]?(m[4]==='+'?1:-1)*(+m[5]*3600 + +m[6]*60):0;
  return solarDate(m[1])*1000+timeParts(m[2]).us-offset*1e6;
}
const lunarMonths=[], lunarByKey=new Map();
for (const [year,leap,m,d,mask] of TABLES.lunar) {
  let t=Date.UTC(year,m-1,d), i=0;
  for (let month=1;month<=12;month++) for (const intercalary of (month===leap?[false,true]:[false])) {
    const len=29+Number(!!(mask & (0x8000>>i++)));
    const row={t,year,month,leap:intercalary,len};
    lunarMonths.push(row); lunarByKey.set([year,month,intercalary].join('/'),row); t+=len*86400000;
  }
}
export function toLunar(ms) {
  const r=lunarMonths[upper(lunarMonths,ms,x=>x.t)-1];
  if (!r) fail('LUNAR_RANGE');
  const day=1+Math.floor((ms-r.t)/86400000);
  if (day>r.len) fail('LUNAR_RANGE');
  return {year:r.year,month:r.month,day,leap:r.leap};
}
export function fromLunar(s,leap) {
  if (typeof leap!=='boolean') fail('LUNAR_LEAP_FLAG_REQUIRED');
  const parts=typeof s==='string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!parts) fail('INVALID_LUNAR_DATE');
  const [,y,m,d]=parts;
  const r=lunarByKey.get([+y,+m,leap].join('/'));
  if (!r || +d<1 || +d>r.len) fail('INVALID_LUNAR_DATE');
  return r.t+(+d-1)*86400000;
}
const monthlyTerms=EPHEMERIS.terms.map(year=>year.filter((_,i)=>i%2===0));
const allTerms=monthlyTerms.flat();
export function terms24(year) {
  if (!Number.isInteger(year)||year<1900||year>LAST_LOCAL_YEAR) fail('CALENDAR_RANGE');
  return EPHEMERIS.terms[year-EPHEMERIS.firstYear].map(isoUs);
}
export function nearby(us) {
  const i=upper(allTerms,us), prev=allTerms[i-1], next=allTerms[i];
  if (prev===undefined||next===undefined) fail('TERM_RANGE');
  return {prev,next};
}
// Name of a month-opening solar term. Only exact instants from the bundled table are accepted.
export function jieInfo(us) {
  const i=upper(allTerms,us)-1;
  if (i<0||allTerms[i]!==us) fail('TERM_RANGE');
  return {year:EPHEMERIS.firstYear+Math.floor(i/12),index:i%12,name:TERM_NAMES[i%12]};
}
// Start of spring (입춘) opening the sexagenary year with the given number.
export function springStart(year) {
  const terms=monthlyTerms[year-EPHEMERIS.firstYear];
  if (!Number.isInteger(year)||!terms) fail('CALENDAR_RANGE');
  return terms[1];
}
// Sexagenary year number of an instant, counted from start of spring as in at().
export function sajuYear(us) {
  const y=new Date(Math.floor(us/1000)).getUTCFullYear(), terms=monthlyTerms[y-EPHEMERIS.firstYear];
  if (!terms) fail('CALENDAR_RANGE');
  return us>=terms[1]?y:y-1;
}
export function corrected(us,loc) {
  const [,total,dst]=offsetAt(loc.zone,us);
  const standard=total-dst;
  const solar=Math.round(240*loc.longitude*1e6);
  // Choose the solar date nearest local standard time, including across the date line.
  const days=Math.floor((standard*1e6-solar+DAY/2)/DAY);
  return us+solar+days*DAY;
}
export function at(us,loc) {
  const civil=us+offsetAt(loc.zone,us)[1]*1e6, civilYear=new Date(Math.floor(civil/1000)).getUTCFullYear();
  if (civilYear<1900||civilYear>LAST_LOCAL_YEAR) fail('CALENDAR_RANGE');
  const y=new Date(Math.floor(us/1000)).getUTCFullYear(), terms=monthlyTerms[y-EPHEMERIS.firstYear];
  const ix=upper(terms,us)-1, sy=us>=terms[1]?y:y-1;
  const yi=mod(sy-4,60), sm=mod(ix-1,12);
  const local=corrected(us,loc), di=mod(Math.floor((local-EPOCH_DAY)/DAY),60);
  const hb=mod(Math.floor((mod(local,DAY)/3600000000+1)/2),12);
  return {pillars:[cycle(yi),STEMS[(2*(yi%10)+2+sm)%10]+BRANCHES[(2+sm)%12],
    cycle(di),STEMS[(2*(di%10)+hb)%10]+BRANCHES[hb]], solarClock:isoUs(local).slice(0,-1)};
}
// Site minute readings describe reported values. They never relocate an astronomical crossing.
const published=new Map([
  [monthlyTerms[2000-EPHEMERIS.firstYear][0],['2000-01-06T09:48:00+09:00','2000-01-06T10:00:00+09:00']],
  [monthlyTerms[2026-EPHEMERIS.firstYear][10],['2026-11-07T18:48:00+09:00','2026-11-07T18:52:00+09:00']]
]);
export function termWindow(t) {
  const records=(published.get(t)??[]).map(parseUtc);
  return {low:Math.min(t-TERM_GUARD,...records.map(x=>x-60e6)),
    high:Math.max(t+TERM_GUARD,...records.map(x=>x+60e6)),sources:records.length};
}
export function guard(us,end,loc) {
  const {prev,next}=nearby(us);
  for (const t of [prev,next]) {
    const w=termWindow(t);
    if (us<=w.high && end>=w.low) fail(w.sources?'PUBLISHED_TERM_DISAGREEMENT':'TERM_BOUNDARY_UNCERTAIN',{astronomicalUtc:isoUs(t)});
  }
  const p=at(us,loc);
  if (end!==us && p.pillars.join('')!==at(end,loc).pillars.join('')) fail('RECORDED_TIME_SPANS_PILLARS');
  return p;
}
export function natal(b) {
  if (!b || typeof b!=='object') fail('BIRTH_REQUIRED');
  if ((b.clock!==undefined && b.clock!=='mean')||(b.day_boundary!==undefined && b.day_boundary!=='midnight')) fail('PROFILE_MISMATCH');
  const kind=b.calendar??'solar';
  if (!['solar','korean_lunar'].includes(kind)) fail('UNSUPPORTED_CALENDAR');
  if (kind==='solar' && b.leap!==undefined && b.leap!==false) fail('UNEXPECTED_LEAP_FLAG');
  const date=kind==='solar'?solarDate(b.date):fromLunar(b.date,b.leap), solar=dayString(date);
  if (solar<'1900-01-01'||solar>'2050-12-31') fail('BIRTH_DATE_RANGE');
  const loc=resolvePlace(b), time=timeParts(b.time), wall=date*1000+time.us;
  const start=civilUtc(wall,loc,b);
  // A clock reading denotes the recorded minute/second. Check both ends of the input interval.
  const end=start+time.width-1;
  if (offsetAt(loc.zone,start)[1]!==offsetAt(loc.zone,end)[1]) fail('RECORDED_TIME_SPANS_OFFSET_CHANGE');
  const measured=guard(start,end,loc);
  const offset=offsetAt(loc.zone,start);
  return {profile:PROFILE,location:loc,birthUtc:isoUs(start),birthUs:start,
    birthEndUs:end,solarDate:solar,koreanLunarDate:toLunar(date),utcOffsetSeconds:offset[1],
    dstSeconds:offset[2],timePrecisionUs:time.width, ...measured,
    calendarBasis:'proleptic-gregorian',historicalTime:solar<'1970-01-01'?'tzdb-pre1970':'tzdb'};
}

