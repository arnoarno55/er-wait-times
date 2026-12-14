import assert from 'node:assert/strict';
import {readHamilton,readQc,readBC,readBeds,hospitals,eastern} from './feeds.mjs';
import test from 'node:test';
const now=Date.parse('2026-12-14T12:10:00Z');
const qc=(value,id='801')=>`Dernière mise à jour&nbsp;:</span>&nbsp;<span>lundi 14 décembre à 07 h 00</span>
<div class="hospital_element "><a href="?nofiche=${id}"></a>
Temps d'attente estimé pour un cas non prioritaire avant de voir un médecin&nbsp;:  <span class="font-weight-bold">${value}</span>
Durée moyenne <span>07 h 00</span>`;
const bc=(mins,time=now,extra={})=>'<script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{pageProps:{locationsWithWaitTimes:[{id:'a',slug:'VGH',type:'ed',status:'published',open247:true,showWaitTimes:true,waitTime:{locationId:'a',status:'normal',createdAt:new Date(time).toISOString(),waitTimeMinutes:mins,elosMinutes:999},...extra}]}}})+'</script>';
test('Québec reads only non-priority waits by facility and rejects old or ambiguous values',()=>{
 assert.equal(readQc(qc('02 h 15'),now)['801'].minutes,135);
 for(const s of ['<i>non disponible actuellement</i>','00 h 00','00 h 65','3-4 h',''])assert.equal(readQc(qc(s),now)['801'].minutes,null);
 assert.equal(readQc(qc('02 h 15'),now+7200000)['801'].minutes,null);
 assert.equal(readQc(qc('02 h 15'),now-1800000)['801'].minutes,null);
 assert.deepEqual(readQc(qc('02 h 15','9999999'),now),{});
 assert.equal(eastern(2026,11,1,1,30),null);
 assert.equal(eastern(2026,7,15,8,0),Date.parse('2026-07-15T12:00:00Z'));
});
test('BC ignores total visit time and suppresses old and disabled reports',()=>{
 assert.equal(readBC(bc(165),now).VGH.minutes,165);
 for(const raw of [bc(25,now-1800000),bc(40,now+600000),bc(55,now,{showWaitTimes:false}),bc(55,now,{alertShow:true}),bc(null),bc(-1)])assert.equal(readBC(raw,now).VGH.minutes,null);
});
test('No conversion from stretcher use to waiting times',()=>{
 const str='Nom_etablissement,Nom_installation,No_permis_installation,Nombre_de_civieres_fonctionnelles,Nombre_de_civieres_occupees,a,b,c,d\nA,B,51222800,10,15,0,0,07:00:00,2026-12-14T07:00';
 assert.equal(readBeds(str,now)['801'].used,15);
 assert.equal(readBeds(str,now)['801'].minutes,undefined);
 assert.deepEqual(readBeds(str,now+7200000),{});
});
test('Directory has unique, valid facilities',()=>{
 assert.equal(hospitals.length,46);assert.equal(new Set(hospitals.map(h=>h.id)).size,hospitals.length);
 for(const h of hospitals)assert.ok(h.lat>43&&h.lat<50&&h.lng< -70&&h.lng> -124&&h.url.startsWith('https://'));
});
test('Hamilton rejects closed, old and mismatched entries',()=>{
 const h={org:'HHS',site:'General'},row={organization:h.org,site:h.site,currentlyOpen:true,currentSixHourAverageWaitTime:{organization:h.org,site:h.site,asOf:'2026-12-14T07:00:03.147',averageMinutes:210}};
 assert.equal(readHamilton(row,h,now).minutes,210);
 assert.equal(readHamilton(row,h,now+3600000).minutes,null);
 assert.equal(readHamilton({...row,currentlyOpen:false},h,now).minutes,null);
 assert.deepEqual(readHamilton(row,{org:'HHS',site:'MUMC'},now),{});
});
