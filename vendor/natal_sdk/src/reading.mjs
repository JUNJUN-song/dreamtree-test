import { STEMS, BRANCHES, CYCLE, mod, korean } from './calendar.mjs';
import { TABLES } from './tables.mjs';
import { fail } from './geography.mjs';

const ELEMENTS=['목','화','토','금','수'];
const POLARITY=['양','음'];
export const HIDDEN_KR=Object.freeze(['壬癸','癸辛己','戊丙甲','甲乙','乙癸戊','戊庚丙','丙己丁','丁乙己','戊壬庚','庚辛','辛丁戊','戊甲壬']);
const godNames=[['비견','겁재'],['식신','상관'],['편재','정재'],['편관','정관'],['편인','정인']];
const BRANCH_ELEMENTS=[4,2,0,0,2,1,1,2,3,3,2,4];
const layerNames=['year','month','day','hour'];
function stemEntry(s,dm) {
  const i=STEMS.indexOf(s), d=STEMS.indexOf(dm);
  return {stem:s,element:ELEMENTS[Math.floor(i/2)],polarity:POLARITY[i%2],
    tenGod:godNames[mod(Math.floor(i/2)-Math.floor(d/2),5)][(i%2)===(d%2)?0:1]};
}
export function describePillar(p,dm) {
  const b=BRANCHES.indexOf(p[1]), hidden=Array.from(HIDDEN_KR[b]);
  return {ganji:p,ko:korean(p),stem:stemEntry(p[0],dm),
    branch:{symbol:p[1],element:ELEMENTS[BRANCH_ELEMENTS[b]],cyclePolarity:POLARITY[b%2],
      mainStemPolarity:stemEntry(hidden.at(-1),dm).polarity,tenGod:stemEntry(hidden.at(-1),dm).tenGod},
    hidden:hidden.map((s,i)=>({role:i===hidden.length-1?'정기':i===0?'여기':'중기',...stemEntry(s,dm)})),
    coreV061Hidden:Array.from(TABLES.hidden[b])};
}
function pairTags(a,b) {
  return Object.keys(TABLES.groups).filter(k=>TABLES.groups[k].some(g=>(g[0]===a&&g[1]===b)||(g[0]===b&&g[1]===a)));
}
export function linkedPillars(a,b) {
  return {stem:pairTags(a[0],b[0]),branch:pairTags(a[1],b[1])};
}
export function analyzePillars(pillars) {
  if (!Array.isArray(pillars)||pillars.length!==4||pillars.some(p=>!CYCLE.includes(p))) fail('INVALID_PILLARS');
  const dm=pillars[2][0], rows=pillars.map(p=>describePillar(p,dm)), relations=[],triads=[];
  for (let i=0;i<4;i++) for (let j=i+1;j<4;j++) {
    const pair=linkedPillars(pillars[i],pillars[j]);
    if (pair.stem.length||pair.branch.length) relations.push({between:[layerNames[i],layerNames[j]],...pair});
    for (let k=j+1;k<4;k++) {
      const three=[pillars[i][1],pillars[j][1],pillars[k][1]];
      const match=TABLES.triads.find(([trio])=>[...trio].every(c=>three.includes(c)));
      if (match) triads.push({between:[layerNames[i],layerNames[j],layerNames[k]],label:'삼합',group:match[0],element:ELEMENTS[match[1]]});
    }
  }
  return {dayMaster:dm,hiddenRule:'kr-monthly-residual-middle-main-1',pillars:rows,relations,triads,
    yongshin:{status:'deferred',value:null}};
}

