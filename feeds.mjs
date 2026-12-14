// Read only public, aggregated hospital observations. Never derive waits from volume.
import fs from 'node:fs/promises';
const qc='https://www.quebec.ca/sante/systeme-et-services-de-sante/organisation-des-services/donnees-systeme-sante-quebecois-services/situation-urgences';
const beds='https://www.msss.gouv.qc.ca/professionnels/statistiques/documents/urgences/Releve_horaire_urgences_7jours.csv';
const bc='https://edwaittimes.ca/legacy';
const minute=60000;
export const hospitals=JSON.parse(await fs.readFile(new URL('./site/hospitals.json',import.meta.url)));
export function eastern(y,m,d,h,min) {
  const base=Date.UTC(y,m-1,d,h,min);
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',hourCycle:'h23',hour:'2-digit',minute:'2-digit',month:'2-digit',day:'2-digit',year:'numeric'});
  const matches=[4,5].map(offset=>base+offset*3600000).filter(t=>{
    const x=Object.fromEntries(parts.formatToParts(t).map(({type,value})=>[type,+value]));
    return x.year===y&&x.month===m&&x.day===d&&x.hour===h&&x.minute===min;
  });
  return matches.length===1?matches[0]:null;
}
function stamp(s,now){
  const m=s.match(/Dernière mise à jour[^<]*<\/span>[^<]*<span>[^0-9<]*(\d+) ([a-zéûô]+) à (\d+)\s*h\s*(\d+)/i);
  if(!m)return null;
  const month='janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(' ').indexOf(m[2])+1;
  const year=new Date(now).getUTCFullYear();
  return [year,year-1].map(y=>eastern(y,month,+m[1],+m[3],+m[4])).find(t=>t&&t<=now+minute*2)||null;
}
const fresh=(t,now,limit)=>Number.isFinite(t)&&now-t<limit*minute&&now-t>=-2*minute;
export function readQc(s,now=Date.now()){
  const time=stamp(s,now), rows={};
  for(const block of s.split('class="hospital_element ').slice(1)){
    const id=block.match(/nofiche=(\d+)/)?.[1];
    if(!hospitals.some(a=>a.id===id&&a.region==='QC'))continue;
    const value=block.match(/Temps d.attente estimé pour un cas non prioritaire avant de voir un médecin[^<]*<span[^>]*>([\s\S]*?)<\/span>/i)?.[1]?.replace(/&nbsp;/g,' ').trim();
    const m=value?.match(/^(\d{1,2})\s*h\s*([0-5]\d)$/);
    const minutes=m?+m[1]*60+ +m[2]:null;
    rows[id]={time,minutes:fresh(time,now,120)&&minutes>0?minutes:null};
  }
  return rows;
}
export function readBC(s,now=Date.now()){
  const body=s.match(/<script[^>]+id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  const rows={};
  for(const x of JSON.parse(body[1]).props.pageProps.locationsWithWaitTimes){
    if(!hospitals.some(a=>a.id===x.slug&&a.region==='BC')||x.type!=='ed')continue;
    const w=x.waitTime,t=Date.parse(w?.createdAt),v=w?.waitTimeMinutes;
    const usable=x.status==='published'&&x.open247&&x.showWaitTimes&&!x.alertShow&&w?.locationId===x.id&&w?.status==='normal'&&Number.isInteger(v)&&v>0&&fresh(t,now,30);
    rows[x.slug]={minutes:usable?v:null,time:Number.isFinite(t)?t:null};
  }
  return rows;
}
export function readBeds(csv,now=Date.now()){
  const all={};
  if(!csv.startsWith('Nom_etablissement,Nom_installation,No_permis_installation,Nombre_de_civieres_fonctionnelles,Nombre_de_civieres_occupees,'))return all;
  for(const line of csv.trim().split(/\r?\n/)){
    const a=line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(v=>v.replace(/^"|"$/g,''));
    const x=hospitals.find(h=>h.permit&&h.permit===a[2]);
    if(!x||a.length!==9||!/^\d+$/.test(a[3])||!/^\d+$/.test(a[4])||+a[3]<1)continue;
    const m=a[8].match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/);
    const time=m&&eastern(...m.slice(1).map(Number));
    if(fresh(time,now,120))all[x.id]={used:+a[4],total:+a[3],bedTime:time};
  }
  return all;
}
async function get(url){
  for(let attempt=1;attempt<=2;attempt++)try{
  const res=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{'user-agent':'ArnaudJoakim-ER/1.0 (+https://arnaudjoakim.com/)'}});
  if(!res.ok)throw Error('HTTP '+res.status);
  return await res.text();
  }catch(e){if(attempt===2)throw e;await new Promise(resolve=>setTimeout(resolve,1250))}
}
const cache={};
async function cached(key,age,work){
  const item=cache[key]??={};
  if(item.pending)return item.pending;
  if(item.at&&Date.now()-item.at<age*minute)return item.data;
  item.pending=(async()=>{
    try{
      const result=await work();
      if(!Object.keys(result).length)throw Error('No compatible reports');
      item.data=result;item.at=Date.now();
    }catch(e){console.warn(key,e.message);item.at=Date.now()-(age-1)*minute}
    finally{item.pending=null}
    return item.data||{};
  })();
  return item.pending;
}
// The ministry also publishes the hourly counts in Données Québec's CKAN datastore.
export function readOpenBeds(payload,now=Date.now()){
  const counts={};
  if(!payload?.success||!Array.isArray(payload.result?.records))return counts;
  for(const r of payload.result.records){
    const h=hospitals.find(x=>x.permit===String(r.No_permis_installation));
    const used=r.Nombre_de_civieres_occupees,total=r.Nombre_de_civieres_fonctionnelles;
    const m=String(r.Mise_a_jour).match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::\d\d)?$/);
    if(!h||!m||!/^\d+$/.test(used)||!/^\d+$/.test(total)||+total<=0)continue;
    const bedTime=eastern(...m.slice(1).map(Number));
    if(fresh(bedTime,now,120)&&(!counts[h.id]||counts[h.id].bedTime<bedTime)){
      counts[h.id]={bedTime,used:+used,total:+total};
    }
  }
  return counts;
}
async function hourlyCounts(){
  try{
    const url='https://www.donneesquebec.ca/recherche/api/3/action/datastore_search?resource_id=a9272cc9-8234-40d1-9806-9f6b4c75c20d&limit=500';
    const rows=readOpenBeds(JSON.parse(await get(url)));
    if(Object.keys(rows).length)return rows;
  }catch(err){console.warn('Données Québec',err.message)}
  return readBeds(await get(beds));
}
async function province(){
  const rows={};
  // Surface every source timestamp separately. Discard pages incompatible with our parser.
  for(let n=1;n<=12;n+=3){
    const group=await Promise.allSettled([n,n+1,n+2].map(async page=>readQc(await get(qc+'?tx_solr%5Bpage%5D='+page))));
    for(const result of group)if(result.status==='fulfilled')Object.assign(rows,result.value);
    if(n===1&&group.every(x=>x.status==='rejected')){console.warn('Québec reports', group[0].reason.message);break}
  }
  return rows;
}
export function readHamilton(x,h,now=Date.now()){
  const w=x.currentSixHourAverageWaitTime;
  if(x.organization!==h.org||x.site!==h.site||w?.site!==h.site||w?.organization!==h.org)return {};
  const m=w.asOf?.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):\d\d(?:\.\d+)?$/);
  const time=m&&eastern(...m.slice(1).map(Number));
  const v=w.averageMinutes;
  const usable=x.currentlyOpen===true&&Number.isInteger(v)&&v>0&&fresh(time,now,45);
  return {time,minutes:usable?v:null,open:x.currentlyOpen===true};
}
async function hamilton(){
  const rows={};
  await Promise.allSettled(hospitals.filter(h=>h.region==='ON').map(async h=>{
    const url='https://waittimes.stjoes.ca/api/ExternalEmergencyWaitTimes/GetWaitTime?organization='+h.org+'&site='+h.site;
    const row=readHamilton(JSON.parse(await get(url)),h);
    if(row.time)rows[h.id]=row;
  }));
  return rows;
}
export async function getData(region){
  if(region==='ON')return cached('hamilton',5,hamilton);
  if(region==='BC')return cached('vancouver',5,async()=>readBC(await get(bc)));
  const [waits,counts]=await Promise.all([cached('quebec',15,province),cached('stretchers',15,hourlyCounts)]);
  return Object.fromEntries(hospitals.filter(h=>h.region==='QC').map(h=>[h.id,{...waits[h.id],...counts[h.id]}]));
}
