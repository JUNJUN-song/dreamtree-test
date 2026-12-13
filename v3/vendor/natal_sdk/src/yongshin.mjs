// Optional, versioned candidate assessment from the existing V0.6.1 interpretation.
// This is intentionally separate from the input and output contract for calendrical facts.
import { TABLES } from './tables.mjs';
import { STEMS, BRANCHES, CYCLE, mod } from './calendar.mjs';
import { fail } from './geography.mjs';
const elements=['목','화','토','금','수'];
const element=c=>Math.floor(STEMS.indexOf(c)/2);
const zeros=()=>[0,0,0,0,0];
function distribution(c) {
  const stems=STEMS.includes(c)?c:TABLES.hidden[BRANCHES.indexOf(c)];
  const result=zeros();
  Array.from(stems).forEach((s,i)=>result[element(s)]+=TABLES.ratios[stems.length][i]);
  return result;
}
// CPython 3.12 sums floating-point inputs with a compensated running total.
function compensated(values) {
  let total=0, correction=0;
  for (const x of values) {
    const next=total+x;
    correction+=Math.abs(total)>=Math.abs(x)?(total-next)+x:(x-next)+total;
    total=next;
  }
  return total+correction;
}
export function yongshinCandidates(p) {
  if (!Array.isArray(p)||p.length!==4||p.some(c=>!CYCLE.includes(c))) fail('INVALID_PILLARS');
  const chars=p.join(''), h=Array.from(chars,distribution), season=Math.floor(mod(BRANCHES.indexOf(chars[3])-2,12)/3);
  const masses=elements.map((_,i)=>TABLES.season[season][i]*compensated(h.map(row=>row[i])));
  const mass=compensated(masses), asset=masses.map(x=>x/mass);
  const dm=element(chars[4]), resource=mod(dm-1,5), drain=(dm+1)%5, wealth=(dm+2)%5, control=(dm+3)%5;
  const root=compensated([1,3,5,7].map(i=>h[i][dm]))/4;
  const surface=p.map(x=>x[0]), month=TABLES.hidden[BRANCHES.indexOf(chars[3])];
  const stem=Array.from(month).find(s=>surface.includes(s))??month[0];
  const group=mod(element(stem)-dm,5), support=asset[dm]+asset[resource];
  const strength=Math.tanh(4*(support-.43)+.60*(root-.25));
  const balance=zeros(), climate=zeros(), bridge=zeros(), pattern=zeros(), pathology=zeros();
  for (const [i,k] of [[dm,-.75],[resource,-.85],[drain,.65],[wealth,.55],[control,.95]]) balance[i]=k*strength;
  if (season===3) {climate[1]=.42;climate[4]=-.12;}
  if (season===1) {climate[4]=.42;climate[1]=-.12;}
  if (season===2) climate[4]=.14;
  if (season===0) climate[1]=.10;
  if (group===3&&strength<0) pattern[resource]=.12;
  if (group===0&&strength>0) pattern[control]=.12;
  for (let e=0;e<5;e++) if (Math.min(asset[e],asset[(e+2)%5])>.22) bridge[(e+1)%5]+=.10;
  const excess=asset.indexOf(Math.max(...asset));
  if (asset[excess]>.40) pathology[(excess+1)%5]=.12;
  const scores=elements.map((_,i)=>Math.tanh(balance[i]+climate[i]+bridge[i]+pattern[i]+pathology[i]));
  const sorted=[0,1,2,3,4].sort((a,b)=>scores[b]-scores[a]||a-b);
  const candidates=sorted.filter(i=>scores[sorted[0]]-scores[i]<=TABLES.yMargin).map(i=>elements[i]);
  const specialReview=support>.79||(support<.16&&root<.08);
  return {rule:'genesis-v061-experimental',status:'candidates',elements,candidates,
    uncertain:specialReview||candidates.length>1,specialReview,asset,scores,monthPatternStem:stem,
    trace:{balance,climate,bridge,pattern,pathology,root,support,strength,season}};
}

