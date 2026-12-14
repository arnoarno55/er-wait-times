import {getData,hospitals} from './feeds.mjs';
import {writeFile} from 'node:fs/promises';
const previous = await fetch('https://arnaudjoakim.com/er-wait-times/reports.json?previous='+Date.now(),{signal:AbortSignal.timeout(10000)})
  .then(r=>r.ok?r.json():{}).catch(()=>({}));
const reports={};
const now=Date.now();
const current=(time,life)=>Number.isSafeInteger(time)&&time<=now+120000&&time>now-life*60000;
const count=n=>Number.isInteger(n)&&n>=0&&n<=10000;
await Promise.all(['QC','ON','BC'].map(async region=>{
 const rows=await getData(region);
 const ttl={QC:120,ON:45,BC:30}[region];
 const out=reports[region]={};
 let seen=0;
 for(const h of hospitals.filter(h=>h.region===region)){
   const row=rows[h.id]||{};
   const last=previous[region]?.[h.id]||{};
   const d=out[h.id]={};
   // A negative or disabled report overrides any earlier estimate. Only bridge missing records.
   const wait=Number.isSafeInteger(row.time)?row:last;
   if(current(wait.time,7*24*60)){
     d.time=wait.time;
     d.minutes=current(d.time,ttl)&&count(wait.minutes)&&wait.minutes>0?wait.minutes:null;
     if(region==='ON'&&typeof wait.open==='boolean')d.open=wait.open;
   }
   const beds=row.bedTime?row:last;
   if(region==='QC'&&current(beds.bedTime,120)&&count(beds.used)&&count(beds.total)&&beds.total>0){
     d.bedTime=beds.bedTime;
     d.used=beds.used;
     d.total=beds.total;
   }
   if(row.time||row.bedTime)seen++;
 }
 console.log(region,seen,'source rows,',Object.values(out).filter(x=>x.minutes>0).length,'valid wait times');
 if(!seen)console.warn('::warning::No new rows for '+region);
}));
if(!Object.values(reports).some(rows=>Object.values(rows).some(x=>x.time||x.bedTime)))throw Error('No source data');
await writeFile('site/reports.json',JSON.stringify(reports)+'\n');
