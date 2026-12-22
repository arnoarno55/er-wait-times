'use strict';
const $=s=>document.querySelector(s);
const city=$('#city'),query=$('#search'),list=$('#list'),refresh=$('#refresh');
let fr=false,mode='all',hospitals=[],data={},busy=true,failed=false,selected='',seq=0,visible=[],markers={},checked=0;
try{fr=localStorage.getItem('aj.language.v1')==='fr'}catch{}
const t=(en,f)=>fr?f:en;
const paths={
 phone:'M6 3H3C2 13 11 22 21 21V16L16 14L14 16Q9 14 8 10L10 8L8 3Z',
 pin:'M20 10C20 15 12 22 12 22S4 15 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',
 down:'M6 9L12 15L18 9',hospital:'M4 21V4H20V21H4M9 21V16H15V21M12 7V12M9.5 9.5H14.5',
 child:'M20 10Q21 5 15 4Q11 1 9 4Q3 5 4 10Q0 12 4 15C6 23 18 23 20 15Q24 12 20 10M9 11V12M15 11V12M10 16Q12 18 14 16M9 4Q9 8 13 7',
 aid:'M2 14L14 2Q16 0 21 6Q23 8 21 10L10 21Q8 23 6 21L2 17Z M6 10L14 18M10 6L18 14M11 12h.2M13 12h.2',
 pulse:'M2 12H7L10 3L14 21L17 12H22',
 refresh:'M20 4V10H14M20 10A8 8 0 1 0 19 16',
 search:'M18 10.5A7.5 7.5 0 1 1 3 10.5A7.5 7.5 0 1 1 18 10.5M16 16L21 21',
 fit:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
 info:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 11V17M12 7V7.5',
 clock:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L15 14'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const strings={
 title:['ER wait times','Attente aux urgences'],subtitle:['Find an emergency department and check its latest report.','Trouvez une urgence et consultez les dernières données.'],
 danger:['Life-threatening emergency?','Vie en danger?'],call:['Call 911 now','Appelez le 911'],
 guide:['About the data','À propos des données'],refresh:['Refresh','Actualiser'],kids:['Pediatrics','Pédiatrie'],all:['All ERs','Toutes'],minor:['Minor emergency','Urgence mineure'],major:['Major emergency','Urgence majeure'],map:['Map','Carte'],list:['List','Liste'],er:['Hospital','Hôpital'],advice:['Health advice · 811','Conseils santé · 811'],privacy:['Privacy policy','Confidentialité'],locations:['Hospital locations','Installations'],beds:['Stretchers','Civières'],triage:['Triage teams see the most serious cases first. Your wait can change.','Les cas les plus graves passent en premier. Votre attente peut varier.']
};
function localize(){
 document.documentElement.lang=fr?'fr-CA':'en-CA';
 document.title=t('ER wait times in Québec, Hamilton and Metro Vancouver | Arnaud Joakim','Attente aux urgences au Québec, à Hamilton et dans le Grand Vancouver | Arnaud Joakim');
 const summary=document.querySelector('meta[name="description"]');
 summary.dataset.en ||= summary.content;
 summary.content=t(summary.dataset.en,'Trouvez une urgence au Québec, à Hamilton ou dans le Grand Vancouver. Consultez les délais publiés, les services pédiatriques et l’heure du dernier rapport.');
 document.querySelectorAll('[data-i]').forEach(el=>el.textContent=t(...strings[el.dataset.i]));
 const lang=$('#lang');lang.textContent=t('FR','EN');lang.lang=t('fr','en');lang.setAttribute('aria-label',t('Afficher en français','View in English'));
 $('#privacy').hash=t('privacy','confidentialite');
 city.setAttribute('aria-label',t('City','Ville'));query.placeholder=t('Search hospitals','Rechercher un hôpital');query.setAttribute('aria-label',query.placeholder);
 $('.modes').setAttribute('aria-label',t('Care type','Type de soins'));$('#map').setAttribute('aria-label',t('Hospital map','Carte des hôpitaux'));
 $('.leaflet-control-zoom-in').setAttribute('aria-label',t('Zoom in','Zoom avant'));
 $('.leaflet-control-zoom-out').setAttribute('aria-label',t('Zoom out','Zoom arrière'));
 $('#fit').title=t('Show all results','Afficher tous les résultats');refresh.title=t(...strings.refresh);
 $('#fit').setAttribute('aria-label',$('#fit').title);refresh.setAttribute('aria-label',refresh.title);
 $('#tileError').textContent=t('Map unavailable. Use the hospital list.','Carte indisponible. Consultez la liste des hôpitaux.');
 $('#method').innerHTML=t(
 '<p>Selected hospitals only. Québec reports an estimated wait to see a doctor for a non-priority case. Metro Vancouver shows the time within which 9 out of 10 patients see a doctor. Hamilton shows six-hour averages, with urgent care centres under Minor emergency. Its readings expire after 45 minutes. Hamilton locations use © OpenStreetMap contributors. These measures differ. Your own wait can vary. For a major emergency, do not delay care to compare times.</p><p>Only dedicated children’s hospitals are tagged. Other ERs may also see children. Check the hospital’s own page for ages, entrances and opening hours. Locations mark facilities, not ambulance entrances.</p><p>While open, the app checks for reports every five minutes. It hides Québec waits after two hours and Vancouver waits after 30 minutes. Stretcher figures show patients on stretchers and the number of staffed stretchers. Counts can exceed capacity and do not predict waiting time.</p><p>Sources include Québec’s health ministry via Données Québec, with selected sites and simplified names. Dates use local hospital time. OpenStreetMap supplies map tiles and receives the map area and network address. This map does not request your location.</p>',
 '<p>Seuls certains hôpitaux figurent sur la carte. Au Québec, le délai estimé concerne les cas non prioritaires avant de voir un médecin. Dans le Grand Vancouver, le délai correspond au temps nécessaire pour que 9 patients sur 10 voient un médecin. Hamilton affiche des moyennes sur six heures. Ses centres de soins urgents figurent sous Urgence mineure. Les données expirent après 45 minutes. Localisation à Hamilton © les contributeurs d’OpenStreetMap. Ces mesures diffèrent. Votre attente peut varier. En cas d’urgence majeure, ne retardez pas les soins pour comparer les délais.</p><p>Le filtre pédiatrique recense uniquement les hôpitaux pour enfants. D’autres urgences accueillent aussi les enfants. Vérifiez les âges, les entrées et les heures sur le site de l’hôpital. Les repères indiquent les établissements, pas les entrées des ambulances.</p><p>La page vérifie les données toutes les cinq minutes. Les délais disparaissent après deux heures au Québec et 30 minutes à Vancouver. Les chiffres indiquent le nombre de patients sur civière et le nombre de civières fonctionnelles. La capacité peut être dépassée. Ces données ne permettent pas de prédire le délai.</p><p>Sources du ministère de la Santé du Québec via Données Québec. Sélection d’établissements et noms abrégés. Les heures sont locales. OpenStreetMap reçoit la zone affichée et votre adresse réseau. Cette carte ne demande pas votre position.</p>');
}
const map=L.map('map',{zoomControl:false,scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,attributionControl:true,maxZoom:18}).setView([45.51,-73.61],11);
map.attributionControl.setPrefix(false);
L.control.zoom().addTo(map);
let failures=0;
const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:18}).addTo(map);
tiles.on('tileerror',()=>{if(++failures>=4)$('#tileError').hidden=false});
tiles.on('tileload',()=>{failures=0;$('#tileError').hidden=true});
const group=L.layerGroup().addTo(map);
const bc=()=>city.value==='Vancouver';
const on=()=>city.value==='Hamilton';
const ttl=()=>bc()?30:on()?45:120;
const includes=h=>h.city===city.value&&(on()&&mode==='minor'?h.urgent:!h.urgent&&(mode!=='kids'||h.kids));
function date(time){return new Date(time).toLocaleString(fr?'fr-CA':'en-CA',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:bc()?'America/Vancouver':'America/Toronto'})}
const fresh=(time,age)=>Number.isFinite(time)&&Date.now()-time<age*60000&&time<Date.now()+120001;
function amount(h){
 const d=data[h.id];
 if(!d||mode==='major'||(bc()&&mode==='minor')||!fresh(d.time,ttl())||!Number.isInteger(d.minutes)||d.minutes<=0)return '';
 return [Math.floor(d.minutes/60)?Math.floor(d.minutes/60)+' h':'',d.minutes%60?d.minutes%60+' min':''].filter(Boolean).join(' ');
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
function metrics(h,full=false){
 if(mode==='major')return '';
 const d=data[h.id]||{},v=amount(h);
 const stamp=v?date(d.time):'';
 const beds=fresh(d.bedTime,120)&&d.total>0;
 const label=v?esc(v):h.urgent&&d.open===false&&fresh(d.time,45)?t('Closed','Fermé'):busy&&!checked?t('Checking…','Vérification…'):t('No estimate','Délai inconnu');
 return '<div class="row"><b class="tag '+(v?'wait':'')+'"><span data-icon="clock">'+icon('clock')+'</span>'+label+'</b>'+
 (v?'<span>'+stamp+'</span>':beds?'<span>'+t('Stretchers','Civières')+' '+d.used+' / '+d.total+'</span>':'')+'</div>'+
 (full&&beds?'<small>'+t('Stretcher count','Relevé des civières')+' · '+date(d.bedTime)+'</small>':'');
}
function showNote(){
 const c=$('#context'),danger=mode==='major';
 c.hidden=mode==='all';
 c.innerHTML=danger?t('<strong>Call <a href="tel:911">911</a> for a life-threatening emergency.</strong> Seek immediate care. Do not wait or compare hospitals.','<strong>En cas de danger de mort, appelez le <a href="tel:911">911</a>.</strong> Consultez immédiatement. N’attendez pas pour comparer les hôpitaux.'):mode==='kids'?t('Dedicated children’s hospitals only. Other ERs may also care for children.','Hôpitaux pour enfants seulement. D’autres urgences peuvent aussi recevoir les enfants.'):t('For a minor concern, call <a href="tel:811">811</a> for advice. Only published non-priority waits are shown.','Pour un problème mineur, appelez le <a href="tel:811">811</a>. Seuls les délais publiés pour les cas non prioritaires sont affichés.');
 if(on()&&mode==='minor')c.innerHTML=t('Urgent care centres for minor issues. Check hours before going. For a life-threatening emergency, call <a href="tel:911">911</a>.','Centres de soins urgents pour les problèmes mineurs. Vérifiez les heures avant de partir. En cas de danger de mort, appelez le <a href="tel:911">911</a>.');
 const rows=hospitals.filter(includes);
 const current=rows.filter(h=>amount(h));
 const tm=Math.max(...rows.map(h=>data[h.id]?.time||0));
 const bed=Math.max(...rows.map(h=>data[h.id]?.bedTime||0));
 const note=$('#note'),s=$('#source');
 s.href=on()?'https://www.hamiltonemergencywaittimes.ca/':bc()?'https://edwaittimes.ca/legacy':'https://www.quebec.ca/sante/systeme-et-services-de-sante/organisation-des-services/donnees-systeme-sante-quebecois-services/situation-urgences';s.textContent=on()?'Hamilton ↗':bc()?'ED Wait Times BC ↗':'Québec.ca ↗';
 const unavailable=!current.length&&!danger&&rows.length;
 $('.report').dataset.stale=!!unavailable;
 let msg=danger?t('Triage determines priority. There is no published major-emergency wait.','Le triage détermine la priorité. Aucun délai n’est publié pour les urgences majeures.'):
 !rows.length?t('No dedicated children’s hospitals listed here.','Aucun hôpital pour enfants répertorié ici.'):
 bc()&&mode==='minor'?t('Metro Vancouver publishes combined estimates only. Select All ERs to see them.','Le Grand Vancouver publie des délais globaux. Sélectionnez Toutes pour les voir.'):
 busy&&!checked?t('Checking official reports…','Vérification des données…'):
 current.length?(on()?t('Average time to see a doctor over the last six hours.','Délai moyen avant de voir un médecin sur les six dernières heures.'):bc()?t('9 in 10 patients see a doctor within the time shown.','9 patients sur 10 voient un médecin dans le délai indiqué.'):t('Estimated wait to see a doctor for a non-priority case.','Délai estimé avant de voir un médecin pour un cas non prioritaire.')):
 t('No current wait estimates.','Aucun délai à jour.');
 if(unavailable&&tm&&(!fresh(tm,ttl())))msg+=t(' Last report · ',' Dernier relevé · ')+date(tm).replace(/\.$/,'')+'.';
 if(unavailable&&fresh(bed,120))msg+=t(' Stretchers · ',' Civières · ')+date(bed)+t(' (occupancy only).',' (occupation seulement).');
 if(failed&&!danger)msg+=t(' Refresh failed. Try again.',' Échec de la mise à jour. Réessayez.');
 if(checked&&!failed&&!danger)msg+=t(' Checked ',' Vérifié à ')+new Date(checked).toLocaleTimeString(fr?'fr-CA':'en-CA',{hour:'2-digit',minute:'2-digit',timeZone:bc()?'America/Vancouver':'America/Toronto'})+ (bc()?t(' PT',' HP'):t(' ET',' HE'));
 note.textContent=msg;
}
function fit(){
 map.closePopup();
 const sites=visible.length?visible:hospitals.filter(h=>h.city===city.value);
 if(sites.length)map.fitBounds(sites.map(h=>[h.lat,h.lng]),{padding:[38,48],maxZoom:14,animate:false});
}
function select(h,fromMap=false){
 selected=h.id;
 const item=list.querySelector('[data-id="'+h.id+'"]');
 for(const el of list.querySelectorAll('button[data-id]'))el.setAttribute('aria-pressed',String(el===item));
 if(item&&fromMap)list.scrollTop=item.offsetTop-list.offsetTop;
 if(!fromMap){
  if(innerWidth<=760)$('.canvas').scrollIntoView({block:'center'});
  map.setView([h.lat,h.lng],Math.max(15,map.getZoom()),{animate:false});
 }
 drawPins();
 const content=document.createElement('div');
 content.className='pop';
 content.innerHTML='<strong>'+esc(h.name)+'</strong><small>'+esc(h.address)+'</small>'+metrics(h,true)+(mode==='major'?'<a href="tel:911">'+t('Life in danger? Call 911','Vie en danger? Appelez le 911')+'</a><br>':'')+'<a href="'+esc(h.url)+'" target="_blank" rel="noreferrer">'+t('Hospital details ↗','Fiche de l’hôpital ↗')+'</a>';
 L.popup({maxWidth:Math.min(250,map.getSize().x-70),autoPanPadding:[18,25],closeButton:true}).setLatLng([h.lat,h.lng]).setContent(content).openOn(map);
}
function drawPins(){
 group.clearLayers();markers={};
 const piles=[];
 for(const h of visible){
  const p=map.latLngToLayerPoint(h),min=amount(h)?102:47;
  let found=piles.find(g=>Math.abs(g.p.x-p.x)<Math.max(g.min,min)&&Math.abs(g.p.y-p.y)<38);
  if(found)found.items.push(h);else piles.push({p,min,items:[h]});
 }
 for(const g of piles){
  const [h]=g.items,multi=g.items.length>1,v=amount(h),name=g.items.map(x=>x.name).join(' · ');
  const active=g.items.some(x=>x.id===selected);
  const badge=multi?g.items.length+(h.urgent?' × U':' × H')+(g.items.some(x=>x.kids)?' <span class="kid-mark">♥</span>':''):(h.kids?'♥':h.urgent?'U':'H')+(v?' '+v.replaceAll(' ',''):'');
  const marker=L.marker(h,{title:name,alt:name,riseOnHover:true,icon:L.divIcon({className:'pin '+(multi?'pile':h.kids?'kid':'')+(active?' active':''),html:'<b>'+badge+'</b>',iconSize:[multi?58:v?94:36,38]})}).addTo(group);
  marker.getElement().setAttribute('aria-label',name);
  marker.on('click',()=>{
    if(!multi)return select(h,true);
    const box=document.createElement('div');box.className='pop';
    for(const site of g.items){
     const opt=document.createElement('button');opt.textContent=site.name;opt.onclick=()=>select(site);box.append(opt);
    }
    L.popup({maxWidth:Math.min(260,map.getSize().x-70),maxHeight:180}).setLatLng(h).setContent(box).openOn(map);
  });
  for(const x of g.items)markers[x.id]=marker;
 }
}
map.on('zoomend',drawPins);
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
function render(reset=true){
 const filter=fold(query.value);
 const sites=hospitals.filter(includes);
 visible=sites.filter(h=>fold(h.name+h.address+(h.id==='831'?' Montreal childrens hospital':'')+(h.id==='192'?' Jewish General Hospital':'')+(h.id==='1102474'?' Centre hospitalier de universite de montreal':'')).includes(filter));
 showNote();
 $('#count').textContent=visible.length+' '+(on()&&mode==='minor'?t('urgent care centres','centres de soins'):visible.length===1?t('hospital','hôpital'):t('hospitals','hôpitaux'));
 const old=list.scrollTop,focused=document.activeElement?.dataset?.id;
 list.replaceChildren();
 if(!visible.length){
  const box=document.createElement('div');box.className='empty';
  box.textContent=sites.length?t('No match in this city.','Aucun résultat dans cette ville.'):t('The pediatric filter covers dedicated children’s hospitals only.','Ce filtre couvre les hôpitaux pour enfants uniquement.');
  const btn=document.createElement('button');btn.className='aj-button';btn.textContent=sites.length?t('Clear search','Effacer la recherche'):t(...strings.all);
  btn.onclick=()=>{query.value='';if(!sites.length)setMode('all');else render();query.focus()};box.append(btn);list.append(box);
 }
 $('.key [data-i=er]').textContent=on()&&mode==='minor'?t('Urgent care','Soins urgents'):t(...strings.er);
 $('.key i').textContent=on()&&mode==='minor'?'U':'H';
 if(reset){selected='';fit()}
 for(const h of visible){
   const el=document.createElement('button');el.className='hit';el.dataset.id=h.id;
   el.setAttribute('aria-pressed',String(h.id===selected));
   el.innerHTML='<span class="name"><i class="'+(h.kids?'kid':'')+'" aria-hidden="true">'+(h.kids?'♥':h.urgent?'U':'H')+'</i><strong>'+esc(h.name)+'</strong></span><small>'+esc(h.address)+'</small>'+metrics(h);
   el.onclick=()=>select(h);list.append(el);
   if(focused===h.id)el.focus({preventScroll:true});
 }
 list.scrollTop=reset?0:old;
 drawPins();
 if(!reset&&selected&&document.querySelector('.leaflet-popup .pop strong')){
  const h=visible.find(x=>x.id===selected);if(h)select(h,true);
 }
}
function setMode(m){
 mode=m;query.value='';
 document.querySelectorAll('[data-mode]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode)));
 render();
}
async function update(reset=false){
 const n=++seq;
 if(reset){data={};checked=0}
 busy=true;failed=false;refresh.disabled=true;refresh.setAttribute('aria-busy','true');
 if(reset)render();else $('#note').textContent=t('Checking official reports…','Vérification des données…');
 try{
  const res=await fetch('reports.json?period='+Math.floor(Date.now()/300000),{signal:AbortSignal.timeout(55000),cache:'no-store'});
  if(!res.ok)throw Error();
  const d=(await res.json())[bc()?'BC':on()?'ON':'QC'];
  if(n!==seq)return;
  if(!Object.values(d).some(x=>x.time||x.bedTime))throw Error();
  data=d;checked=Date.now();
 }catch{if(n===seq)failed=true}
 finally{if(n===seq){busy=false;refresh.disabled=false;refresh.removeAttribute('aria-busy');render(false)}}
}
async function start(){
 localize();
 try{
  hospitals=await (await fetch('hospitals.json')).json();
  city.replaceChildren();
  for(const name of new Set(hospitals.map(x=>x.city))){
    city.add(new Option(name+(name==='Vancouver'?' · BC':name==='Hamilton'?' · ON':' · QC'),name));
  }
 }catch{$('#note').textContent=t('Directory unavailable. Reload to retry.','Répertoire indisponible. Rechargez la page.');refresh.onclick=()=>location.reload();return}
 $('#lang').onclick=()=>{fr=!fr;try{localStorage.setItem('aj.language.v1',fr?'fr':'en')}catch{}localize();map.closePopup();render(false)};
 city.onchange=()=>{query.value='';update(true)};
 document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>setMode(btn.dataset.mode));
 query.oninput=()=>render();
 $('#guide').onclick=()=>$('#about').open=true;
 $('#fit').onclick=fit;
 $('#listToggle').onclick=()=>$('.canvas').scrollIntoView({block:'center'});
 $('#showList').onclick=()=>$('#panel').scrollIntoView({block:'start'});
 refresh.onclick=()=>update();
 update(true);
 let lastMobile=innerWidth<=760;
 new ResizeObserver(()=>{map.invalidateSize({pan:false});let mobile=innerWidth<=760;if(mobile!==lastMobile){lastMobile=mobile;fit()}}).observe($('#map'));
 setInterval(()=>{if(!document.hidden&&!busy)update()},300000);
 setInterval(()=>{if(!document.hidden&&visible.some(h=>{const v=data[h.id];return v&&((v.minutes&&!fresh(v.time,ttl()))||(v.bedTime&&!fresh(v.bedTime,120)))})){for(const v of Object.values(data)){if(!fresh(v.time,ttl()))v.minutes=null;if(!fresh(v.bedTime,120))v.bedTime=null}render(false)}},15000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy){render(false);if(Date.now()-checked>300000)update()}});
}
start();
