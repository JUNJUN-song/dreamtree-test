import { WORLD } from './world.mjs';
import { GAZETTEER } from './gazetteer.mjs';
import { TABLES } from './tables.mjs';

export class InputError extends Error {
  constructor(code, details = {}) { super(code); this.code=code; this.details=details; }
}
export function fail(code, details) { throw new InputError(code, details); }
export function upper(values, x, key = v => v) {
  let lo=0, hi=values.length;
  while (lo<hi) {
    const mid = Math.floor((lo+hi)/2);
    if (key(values[mid]) <= x) lo=mid+1; else hi=mid;
  }
  return lo;
}
const koCities=[
  ['Incheon','인천',37.48,126.62],['Daejeon','대전',36.37,127.37],
  ['Daegu','대구',35.89,128.62],['Gwangju-Metropolitan','광주광역시',35.17,126.89],
  ['Ulsan','울산',35.56,129.32],['Gangneung','강릉',37.75,128.89],['Chuncheon','춘천',37.90,127.74],
  ['Wonju','원주',37.34,127.95],['Seosan','서산',36.78,126.49],['Cheongju','청주',36.64,127.44],
  ['Andong','안동',36.57,128.71],['Pohang','포항',36.03,129.38],['Jeonju','전주',35.82,127.15],
  ['Mokpo','목포',34.82,126.38],['Jinju','진주',35.21,128.12]
];
export const places = TABLES.cities.map(([id,zone,lat,lon,aliases]) => ({
  id, zone, lat, lon, country:id.slice(0,2), aliases
}));
for (const [name,ko,lat,lon] of koCities) places.push({id:'KR-'+name, country:'KR',zone:'Asia/Seoul',lat,lon,aliases:[name,ko]});
const legacyGeoIds=[1835553,1835848,1838524,1846266,1856057,1850147,1819729,5128581,4887398,5746545,4975802,2643743,
  1843564,1835235,1835329,1841811,1833747,1843137,1845136,1833105,1835895,1845604,1846986,1839071,1845457,1841066,1846052];
const special=new Map(places.map((p,i)=>[legacyGeoIds[i],p]));
const byCountryZone=new Map();
for (const [num,name,country,admin,zone,lat,lon,aliases] of GAZETTEER) {
  if (!Object.hasOwn(WORLD.zones,zone)) throw Error('GAZETTEER_ZONE '+zone);
  let p=special.get(num);
  if (p) {
    p.aliases=[...new Set([...p.aliases,name,...aliases,'GN:'+num])]; p.admin=admin;
  } else {
    p={id:'GN:'+num,country,admin,zone,lat,lon,aliases:[name,...aliases]}; places.push(p);
  }
  p.displayName=name;
  if (num===1841810) p.aliases.push('경기 광주','경기도 광주시','광주');
  if (num===1841811) p.aliases.push('광주');
  const k=country+'/'+zone;
  if (!byCountryZone.has(k)) byCountryZone.set(k,[]);
  byCountryZone.get(k).push(p);
}
for (const [country,zone,lat,lon] of WORLD.places) {
  const name=zone.split('/').at(-1).replaceAll('_',' '), id=country+'@'+zone;
  const nearby=(byCountryZone.get(country+'/'+zone)||[]).filter(p=>
    Math.abs(p.lat-lat)<0.3&&Math.abs(p.lon-lon)<0.3&&p.aliases.some(a=>a.toLowerCase()===name.toLowerCase()));
  if (nearby.length===1) { nearby[0].aliases.push(id,zone); continue; }
  const preferred={'Asia/Seoul':'KR-Seoul','Asia/Tokyo':'JP-Tokyo','Asia/Hong_Kong':'HK-HongKong',
    'America/New_York':'US-NewYork','America/Chicago':'US-Chicago','Europe/London':'GB-London'}[zone];
  const p=preferred&&places.find(c=>c.id===preferred);
  if (p) { p.aliases.push(id,zone); continue; }
  places.push({id,country,zone,lat,lon,aliases:[name,zone],displayName:name});
}
export const zones = Object.keys(WORLD.zones).sort();
export const countries = WORLD.countries;
export const tzVersion=WORLD.version;
const normalize=s=>s.trim().normalize('NFKC').toLowerCase();
const byId=new Map(places.map(p=>[normalize(p.id),p]));
const aliases=new Map();
let indexed=false;
function aliasRows(key) {
  if (!indexed) {
    for (const p of places) for (const s of new Set(p.aliases.map(normalize))) {
      const old=aliases.get(s);
      if (!old) aliases.set(s,p);
      else if (Array.isArray(old)) old.push(p);
      else aliases.set(s,[old,p]);
    }
    indexed=true;
  }
  const rows=aliases.get(key);
  return !rows?[]:Array.isArray(rows)?rows:[rows];
}
export function resolvePlace(b) {
  let row;
  if (b.city !== undefined) {
    if (typeof b.city!=='string') fail('BAD_CITY');
    const key=normalize(b.city);
    const rows=(byId.has(key)?[byId.get(key)]:aliasRows(key)).filter(r=>!b.country||r.country===b.country);
    if (rows.length!==1) fail(rows.length?'AMBIGUOUS_CITY':'UNKNOWN_CITY',{matches:rows.map(r=>r.id)});
    row=rows[0];
  }
  const zone=b.zone??row?.zone;
  if (typeof zone!=='string'||!Object.hasOwn(WORLD.zones,zone)) fail('UNKNOWN_ZONE');
  if (row&&row.zone!==zone) fail('CITY_ZONE_CONFLICT');
  const lat=b.latitude??row?.lat, lon=b.longitude??row?.lon;
  if (!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180) fail('INVALID_COORDINATES');
  return {city:row?.id??null, country:row?.country??b.country??null, zone, latitude:lat, longitude:lon,
    coordinateSource:b.longitude===undefined?'place-reference-point':'supplied'};
}
function zoneRows(zone) { return WORLD.rules[WORLD.zones[zone]]; }
export function offsetAt(zone,us) {
  const rows=zoneRows(zone);
  const i=upper(rows,Math.floor(us/1e6),r=>r[0])-1;
  if (i<0) fail('ZONE_RANGE');
  return rows[i];
}
const uniqueOffsets=new Map();
export function wallCandidates(wall,zone) {
  if (!uniqueOffsets.has(zone)) uniqueOffsets.set(zone,[...new Set(zoneRows(zone).map(r=>r[1]))]);
  const out=[];
  for (const offset of uniqueOffsets.get(zone)) {
    const t=wall-offset*1e6;
    if (offsetAt(zone,t)[1]===offset) out.push(t);
  }
  return out.sort((a,b)=>a-b);
}
export function civilUtc(wall,loc,{fold,recordedOffsetSeconds}={}) {
  if (fold!==undefined && fold!==0 && fold!==1) fail('INVALID_FOLD');
  if (recordedOffsetSeconds!==undefined && !Number.isInteger(recordedOffsetSeconds)) fail('INVALID_RECORDED_OFFSET');
  const all=wallCandidates(wall,loc.zone);
  if (!all.length) fail('NONEXISTENT_WALL_TIME');
  const choices=recordedOffsetSeconds===undefined?all:all.filter(t=>offsetAt(loc.zone,t)[1]===recordedOffsetSeconds);
  if (!choices.length) fail('RECORDED_OFFSET_CONFLICT');
  if (fold!==undefined) {
    if (fold>=all.length || !choices.includes(all[fold])) fail('FOLD_CONFLICT');
    return all[fold];
  }
  if (choices.length!==1) fail('AMBIGUOUS_WALL_TIME',{utcCandidates:choices.map(t=>new Date(t/1000).toISOString())});
  return choices[0];
}

