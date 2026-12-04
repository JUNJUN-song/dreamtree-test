import { TABLES } from './tables.mjs';
import { InputError, fail, tzVersion, offsetAt } from './geography.mjs';
import { DAY, YEAR, TERM_GUARD, LAST_LOCAL_YEAR, PROFILE, CYCLE, STEMS, cycle, isoUs, parseUtc, nearby, guard, natal, korean, termWindow, jieInfo, springStart, sajuYear } from './calendar.mjs';
import { analyzePillars, describePillar, linkedPillars } from './reading.mjs';
export { places, zones, countries, tzVersion } from './geography.mjs';
export { analyzePillars } from './reading.mjs';
export { yongshinCandidates } from './yongshin.mjs';
export { korean, PROFILE, terms24 } from './calendar.mjs';

export const VERSION='0.6.2-almanac.3';
export const DATA_ID='9ded74f14c0d8fc68f62b8e4aad235454b78715e26bef098541da5769d0a2320';
// Saves open when their version is listed with the data id they were made with. almanac.2 added the luck table
// only (same data as almanac.1). almanac.3 extends the solar-term table to 1898-2149 and the zone tables to
// 2152-01-01; the almanac.1/.2 rows (terms 1898-2101, zone rows before 2102-01-01) are unchanged, so their saves
// read the same numbers wherever their own data existed, and now continue to local year 2147.
const ALMANAC2_DATA_ID='c56ad360e2cafe9f447eca8b80dad818a937aa594374414e8e10f9c2fd9570e8';
const SAVE_VERSIONS=new Map([['0.6.2-almanac.1',ALMANAC2_DATA_ID],['0.6.2-almanac.2',ALMANAC2_DATA_ID],[VERSION,DATA_ID]]);
const ROUTE_PROFILE='jie-3-days-365.2425-exact-v061';
// Zone tables end at 2152-01-01; local times are given before LOCAL_LIMIT (one year margin, as in almanac.2).
const TABLE_DECADES=10, LOCAL_LIMIT=Date.UTC(2151,0,1)*1000, SESSION_LIMIT=Date.UTC(LAST_LOCAL_YEAR+1,0,3)*1000;
function outward(fn) {
  try { return fn(); } catch(e) {
    if (!(e instanceof InputError)) throw e;
    return {status:'unresolved',reason:e.code,details:e.details};
  }
}
function directions(p,b) {
  const direction=b.direction, sex=b.sex_rule;
  if (direction!==undefined&&!['forward','reverse'].includes(direction)) fail('INVALID_DIRECTION');
  if (sex!==undefined&&!['male','female'].includes(sex)) fail('INVALID_SEX_RULE');
  const derived=sex===undefined?null:((STEMS.indexOf(p[0][0])%2===0)===(sex==='male')?'forward':'reverse');
  if (derived&&direction&&derived!==direction) fail('DIRECTION_CONFLICT');
  return derived||direction?[derived||direction]:['forward','reverse'];
}
function startFor(b,t) {
  // 365.2425 / 3 = 48699 / 400, rounded to the nearest even microsecond.
  const n=BigInt(Math.abs(t-b))*48699n, q=n/400n, rem=n%400n;
  const rounded=q+BigInt(rem>200n || (rem===200n && q%2n===1n));
  return b+Number(rounded);
}
function route(chart,dir) {
  const b=chart.birthUs, e=chart.birthEndUs, {prev,next}=nearby(b);
  const t=dir==='forward'?next:prev;
  const starts=[];
  const window=termWindow(t);
  for (const birth of [b,e]) for (const jie of [window.low,window.high]) starts.push(startFor(birth,jie));
  return {direction:dir,referenceTermUtc:isoUs(t),firstStartUs:startFor(b,t),
    firstStartUtc:isoUs(startFor(b,t)),firstStartRangeUtc:[isoUs(Math.min(...starts)),isoUs(Math.max(...starts))],
    lower:Math.min(...starts),upper:Math.max(...starts),firstAgeYears:Math.abs(t-b)/(3*DAY)};
}
// Completed decades at t (-1 before the first) for the latest, earliest and nominal first transition.
function decadeIndex(r,t) {
  const decade=(start)=>Math.max(-1,Math.floor((t-start)/(10*YEAR)));
  return {late:decade(r.upper),early:decade(r.lower),nominal:decade(r.firstStartUs)};
}
function decadeAt(r,chart,t) {
  const label=n=>n<0?null:cycle(CYCLE.indexOf(chart.pillars[1])+(r.direction==='forward'?1:-1)*(n+1));
  const {late:a,early:b,nominal:n}=decadeIndex(r,t);
  const common={direction:r.direction,firstAgeYears:r.firstAgeYears, firstStartUtc:r.firstStartUtc,
    firstStartRangeUtc:r.firstStartRangeUtc,referenceTermUtc:r.referenceTermUtc,rule:ROUTE_PROFILE};
  if (a!==b) return {...common,status:'boundary_uncertain',candidates:[label(a),label(b)],ganji:null};
  return {...common,status:n<0?'before_first':'active',ganji:label(n),
    decadeNumber:n<0?null:n+1,activeSinceUtc:n<0?null:isoUs(r.firstStartUs+n*10*YEAR),
    nextChangeUtc:isoUs(r.firstStartUs+(n+1)*10*YEAR)};
}
function ageAt(chart,t) {
  const local=new Date(Math.floor((t+offsetAt(chart.location.zone,t)[1]*1e6)/1000)).toISOString().slice(0,10);
  return +local.slice(0,4) - +chart.solarDate.slice(0,4) - Number(local.slice(5)<chart.solarDate.slice(5));
}
function chartFor(b) {
  const chart=natal(b);
  const reading=analyzePillars(chart.pillars);
  return {chart:{...chart,pillarsKo:chart.pillars.map(korean),reading},
    routes:directions(chart.pillars,b).map(d=>route(chart,d))};
}
export function birthChart(b) {
  return outward(()=>{const {chart,routes}=chartFor(b);
    if (b.referencePillars !== undefined) {
      const check=compareReference(chart,b.referencePillars);
      if (check.status!=='match') fail(check.status==='mismatch'?'REFERENCE_PILLAR_MISMATCH':'REFERENCE_FORMAT',check);
    }
    return {status:'ready',version:VERSION,tzdb:tzVersion,natal:chart,
      decadePolicy:routes.length===1?'selected':'both_directions',routes};});
}
function luckFor(chart,routes,t) {
  if (t<chart.birthUs) fail('BEFORE_BIRTH');
  const localYear=new Date(Math.floor((t+offsetAt(chart.location.zone,t)[1]*1e6)/1000)).getUTCFullYear();
  if (!Number.isSafeInteger(t)||localYear>LAST_LOCAL_YEAR) fail('CALENDAR_RANGE');
  const common=outward(()=>({status:'ready',...guard(t,t,chart.location)}));
  const decades=routes.map(r=>decadeAt(r,chart,t));
  const dm=chart.pillars[2][0];
  function describe(ganji) {
    return { ...describePillar(ganji,dm), natalLinks:chart.pillars.map(p=>linkedPillars(ganji,p)) };
  }
  const selected=decades.length===1?decades[0]:null;
  const definite=common.status==='ready'&&selected&&selected.status!=='boundary_uncertain';
  return {status:definite?'ready':'partial',asOfUtc:isoUs(t),ageYears:ageAt(chart,t),
    timePillars:common.status==='ready'?Object.fromEntries(['year','month','day','hour'].map((key,i)=>[key,describe(common.pillars[i])])):null,
    timeStatus:common.status==='ready'?'ready':common.reason,
    decadeStatus:selected?selected.status:'direction_unspecified',activeDecade:selected?.ganji?describe(selected.ganji):null,
    decades};
}
export function calculate(b,asOfUtc) {
  return outward(()=>{const source=birthChart(b);
    if (source.status!=='ready') return source;
    const t=parseUtc(asOfUtc);
    const luck=outward(()=>luckFor(source.natal,source.routes,t));
    return {status:luck.status==='ready'?'ready':'partial',version:VERSION,tzdb:tzVersion,
      natal:source.natal,luck};});
}
export function calculateMany(records,asOfUtc) {
  if (!Array.isArray(records)) return {status:'unresolved',reason:'ARRAY_REQUIRED'};
  return records.map(b=>calculate(b,asOfUtc));
}
function localWall(zone,us) { return isoUs(us+offsetAt(zone,us)[1]*1e6).slice(0,-1); }
// n is 0 for the interval before the first decade, then 1, 2, ...
function decadeState(n,at) {
  if (!at) return null;
  if (at.late!==at.early) return n===at.late+1||n===at.early+1?'boundary':n<at.late+1?'past':'future';
  const now=at.nominal+1;
  return n===now?'active':n<now?'past':'future';
}
function yearState(y,t) {
  if (t===null) return null;
  const ys=sajuYear(t);
  for (const edge of [ys,ys+1]) {
    const w=termWindow(springStart(edge));
    if (t>=w.low&&t<=w.high) return y===edge-1||y===edge?'boundary':y<edge-1?'past':'future';
  }
  return y===ys?'active':y<ys?'past':'future';
}
// Decade (대운) and annual (세운) schedule with the start age. Same rules as calculate(); asOfUtc only marks states.
export function luckTable(b,asOfUtc) {
  return outward(()=>{
    const source=birthChart(b);
    if (source.status!=='ready') return source;
    const chart=source.natal, zone=chart.location.zone, local=us=>localWall(zone,us);
    let t=null;
    if (asOfUtc!==undefined&&asOfUtc!==null) {
      t=parseUtc(asOfUtc);
      if (t<chart.birthUs) fail('BEFORE_BIRTH');
      if (!Number.isSafeInteger(t)||+local(t).slice(0,4)>LAST_LOCAL_YEAR) fail('CALENDAR_RANGE');
    }
    const dm=chart.pillars[2][0];
    const describe=g=>({...describePillar(g,dm),natalLinks:chart.pillars.map(p=>linkedPillars(g,p))});
    const birthYear=+chart.solarDate.slice(0,4), firstYear=sajuYear(chart.birthUs);
    const {prev,next}=nearby(chart.birthUs), month=CYCLE.indexOf(chart.pillars[1]);
    const routes=source.routes.map(r=>{
      const sign=r.direction==='forward'?1:-1, term=sign>0?next:prev, gap=Math.abs(term-chart.birthUs);
      const at=t===null?null:decadeIndex(r,t), startYear=+local(r.firstStartUs).slice(0,4);
      // At least ten decades. With asOfUtc, the decade(s) then and the next one are listed, so the year
      // ranges below always contain that sexagenary year.
      const decades=Array.from({length:Math.max(TABLE_DECADES,at?at.early+2:0)},(_,i)=>{
        const shift=i*10*YEAR, start=r.firstStartUs+shift, range=[r.lower+shift,r.upper+shift], from=startYear+10*i;
        // Civil-time tables end with 2151 transitions; later local times and ages are null, not extrapolated.
        const civil=range[1]<LOCAL_LIMIT;
        return {number:i+1,...describe(cycle(month+sign*(i+1))),
          startUs:start,startUtc:isoUs(start),startLocal:civil?local(start):null,startRangeUtc:range.map(isoUs),
          startRangeLocal:civil?range.map(local):null,startLocalDates:civil?[...new Set(range.map(x=>local(x).slice(0,10)))]:null,
          endUs:start+10*YEAR,endUtc:isoUs(start+10*YEAR),
          startAgeYears:r.firstAgeYears+10*i,startCompletedAge:civil?ageAt(chart,start):null,
          fromYear:from,toYear:from+9,inQueryRange:civil&&+local(start).slice(0,4)<=LAST_LOCAL_YEAR,
          state:decadeState(i+1,at)};
      });
      return {direction:r.direction,rule:ROUTE_PROFILE,
        referenceTerm:{...jieInfo(term),utc:isoUs(term),local:local(term)},
        intervalUs:gap,intervalDays:gap/DAY,
        startAge:{modelYears:r.firstAgeYears,completedYears:ageAt(chart,r.firstStartUs),
          daewoonNumber:Math.round(r.firstAgeYears)},
        firstStartUs:r.firstStartUs,firstStartUtc:r.firstStartUtc,firstStartLocal:local(r.firstStartUs),
        firstStartRangeUtc:r.firstStartRangeUtc,firstStartRangeLocal:decades[0].startRangeLocal,
        firstStartLocalDates:decades[0].startLocalDates,
        status:at===null?null:at.late!==at.early?'boundary_uncertain':at.nominal<0?'before_first':'active',
        nominalNumber:at===null?null:at.nominal+1,
        preDecade:{fromYear:firstYear,toYear:startYear-1,startUs:chart.birthUs,endUs:r.firstStartUs,
          state:decadeState(0,at)},
        decades};
    });
    const years=[], lastYear=Math.min(LAST_LOCAL_YEAR,Math.max(...routes.map(r=>r.decades.at(-1).toYear)));
    for (let y=firstYear;y<=lastYear;y++) {
      const start=springStart(y), end=springStart(y+1);
      years.push({year:y,...describe(cycle(y-4)),startUs:start,startUtc:isoUs(start),startLocal:local(start),
        endUs:end,endUtc:isoUs(end),age:y<birthYear?null:y-birthYear,birth:chart.birthUs>=start&&chart.birthUs<end,
        transitions:routes.flatMap(r=>r.decades.filter(d=>d.startUs>=start&&d.startUs<end)
          .map(d=>({direction:r.direction,number:d.number,startUtc:d.startUtc,startLocal:d.startLocal}))),
        state:yearState(y,t)});
    }
    return {status:'ready',version:VERSION,tzdb:tzVersion,rule:ROUTE_PROFILE,
      asOfUtc:t===null?null:isoUs(t),asOfLocal:t===null?null:local(t),ageYears:t===null?null:ageAt(chart,t),
      birth:{birthUs:chart.birthUs,birthUtc:chart.birthUtc,birthLocal:local(chart.birthUs),solarDate:chart.solarDate,
        zone,pillars:chart.pillars,pillarsKo:chart.pillarsKo,dayMaster:dm},
      decadePolicy:source.decadePolicy,routes,years};
  });
}
export function makeStart(b,worldStartUtc) {
  return outward(()=>{
    const t=parseUtc(worldStartUtc??new Date().toISOString());
    const source=birthChart(b);
    if (source.status!=='ready') return source;
    if (t<source.natal.birthUs) fail('BEFORE_BIRTH');
    const luck=luckFor(source.natal,source.routes,t);
    return {status:'ready',save:{version:VERSION,dataId:DATA_ID,profile:PROFILE,tzdb:tzVersion,
      coreLaw:TABLES.coreLaw,birth:JSON.parse(JSON.stringify(b)),worldStartUtc:isoUs(t)},initialLuck:luck};
  });
}
export function openSession(save) {
  return outward(()=>{
    if (!save||!SAVE_VERSIONS.has(save.version)||SAVE_VERSIONS.get(save.version)!==save.dataId||save.profile!==PROFILE||save.tzdb!==tzVersion||save.coreLaw!==TABLES.coreLaw) fail('SAVE_VERSION');
    const start=parseUtc(save.worldStartUtc),source=birthChart(save.birth);
    if (source.status!=='ready') return source;
    if (start<source.natal.birthUs) fail('BEFORE_BIRTH');
    // Keep the original immutable-by-convention chart private from consumers of a saved session.
    const birth=JSON.parse(JSON.stringify(save.birth));
    const gameTime=elapsedUs=>{
      if (!Number.isSafeInteger(elapsedUs)||elapsedUs<0) fail('INVALID_GAME_ELAPSED');
      const t=start+elapsedUs;
      if (!Number.isSafeInteger(t)||t>=SESSION_LIMIT) fail('CALENDAR_RANGE');
      return t;
    };
    return {status:'ready',sample:elapsedUs=>outward(()=>luckFor(source.natal,source.routes,gameTime(elapsedUs))),
      // Decade and annual table marked at the game calendar instant. Not meant for every frame.
      table:elapsedUs=>outward(()=>luckTable(birth,isoUs(gameTime(elapsedUs))))};
  });
}
export function atGameElapsed(save,elapsedUs) {
  const session=openSession(save);
  if (session.status!=='ready') return session;
  const luck=session.sample(elapsedUs);
  if (luck.status==='unresolved') return luck;
  const natalChart=birthChart(save.birth).natal;
  return {status:luck.status,version:VERSION,tzdb:tzVersion,natal:natalChart,luck};
}
export function compareReference(chart,named) {
  const names=['year','month','day','hour'];
  if (!chart?.pillars||!named||names.some(k=>!CYCLE.includes(named[k]))) return {status:'unresolved',reason:'REFERENCE_FORMAT'};
  const differences=names.flatMap((k,i)=>chart.pillars[i]===named[k]?[]:[{pillar:k,actual:chart.pillars[i],expected:named[k]}]);
  return {status:differences.length?'mismatch':'match',differences};
}

