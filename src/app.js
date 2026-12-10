import { DEFAULTS, simulate, phaseAt } from './physics.js';
import { EngineRenderer, drawChart } from './renderer.js?v=famous-engine-catalog-1';
import { catalog } from './data.js';

const $ = id => document.getElementById(id);
const fields = ['rpm','load','cylinders','layout','cycleType','bore','stroke','compression','advance','initialTemp','initialPressure'];let config = { ...DEFAULTS }, result = simulate(config), angle = 548, running = true, lastTime = 0, speedFactor = 1, chartKind = 'pv', libraryFilter = '', engineModelName = '';
$('libraryCount').textContent=String(catalog.length).padStart(2,'0');$('catalogTotal').textContent=`— 01 / ${catalog.length}`;
const phaseInfo = {
  power:['EXPANSIÓN','La carga caliente se expande','Los gases empujan el pistón hacia abajo y entregan trabajo al cigüeñal.'],
  exhaust:['ESCAPE','Salen los gases quemados','La válvula de escape abre y el pistón desplaza los gases hacia el colector.'],
  intake:['ADMISIÓN','Entra carga fresca','La válvula de admisión abre mientras el pistón desciende y llena el cilindro.'],
  compression:['COMPRESIÓN','La mezcla se comprime','El pistón asciende con las válvulas cerradas. Presión y temperatura aumentan.'],
};
const partTip = $('componentTip');
const engine = new EngineRenderer($('engineCanvas'), ([title, description]) => {
  partTip.innerHTML = `<b>${title}</b><button aria-label="Cerrar">×</button><p>${description}</p>`;
  partTip.classList.remove('hidden'); partTip.querySelector('button').onclick=()=>partTip.classList.add('hidden');
});
function formatter(n,d=0){return Number.isFinite(n)?n.toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';}
function refresh() {
  result = simulate(config);
  const cycleName=config.cycle==='otto'?'Otto':'Diésel ideal';
  $('engineTitle').textContent=engineModelName||`Motor de cuatro tiempos · ${cycleName}`;$('cycleBreadcrumb').textContent=engineModelName?`${config.cylinders} CILINDROS · PERFIL EDUCATIVO`:`4 TIEMPOS · ${cycleName.toUpperCase()}`;
  const layoutName={inline:'en línea',v:'en V',boxer:'bóxer',w:'en W'}[config.layout]||'en línea';
  $('engineViewTitle').textContent=engine.fullEngine?`Motor completo · ${layoutName}`:'Conjunto monocilíndrico';
  $('advance').closest('.field').classList.toggle('hidden',config.cycle==='diesel');
  $('rpmValue').textContent=formatter(config.rpm); $('torqueValue').textContent=formatter(result.metrics.torque,1);
  $('powerValue').textContent=formatter(result.metrics.power/1000,1); $('hpValue').textContent=`${formatter(result.metrics.power/735.499,1)} CV`;
  $('dispValue').textContent=formatter(result.metrics.displacement*1e6,0);
  $('pressureValue').textContent=formatter(result.metrics.maxPressure/1e5,1); $('temperatureValue').textContent=formatter(result.metrics.maxTemperature,0);
  $('efficiencyValue').textContent=formatter(result.metrics.indicatedEfficiency*100,1); $('pistonSpeedValue').textContent=formatter(result.metrics.meanPistonSpeed,1);
  $('metricFootnote').textContent=`Consumo específico estimado: ${result.metrics.bsfc==null?'—':formatter(result.metrics.bsfc,0)} g/kWh. Pérdidas mecánicas aproximadas.`;
  $('rpmLabel').textContent=`${formatter(config.rpm)} rpm`; $('loadLabel').textContent=`${formatter(config.load*100)} %`;
  $('boreLabel').textContent=`${formatter(config.bore*1000)} mm`; $('strokeLabel').textContent=`${formatter(config.stroke*1000)} mm`;
  $('compressionLabel').textContent=`${formatter(config.compression,1)} : 1`; $('advanceLabel').textContent=`${formatter(config.advance)}°`;
  $('tempLabel').textContent=`${formatter(config.initialTemp)} K`; $('pressureLabel').textContent=`${formatter(config.initialPressure/1e5,2)} bar`;
  renderChart(); renderAngle();
}
function renderAngle(){
  const a=((angle%720)+720)%720, phase=phaseAt(a), phaseData=phaseInfo[phase];
  $('angleReadout').textContent=`${String(Math.floor(a)).padStart(3,'0')}°`; $('dialAngle').textContent=`${String(Math.floor(a)).padStart(3,'0')}°`;
  $('phaseBadge').textContent=engine.fullEngine?`MOTOR COMPLETO · ${config.cylinders} CIL.`:engine.section?phaseData[0]:'VISTA EXTERIOR'; $('insightPhase').textContent=phaseData[0]; $('insightTitle').textContent=phaseData[1]; $('insightText').textContent=phaseData[2];
  const sample=result.trace[Math.min(result.trace.length-1,Math.round(a/2))]||result.trace[0];
  $('currentPressure').textContent=`${formatter(sample.pressure/1e5,2)} bar`; $('currentTemperature').textContent=`${formatter(sample.temperature,0)} K`;
  const dial = document.querySelector('.cycle-dial'); dial.style.setProperty('--angle',`${a/2}deg`);
}
function draw(){engine.draw(angle,result);renderAngle();}
function renderChart(){
  const chartMeta={pv:['Presión — volumen',`Ciclo de aire estándar · ${config.cycle==='otto'?'Otto':'Diésel ideal'}`,'bar'],ptheta:['Presión — ángulo','Evolución de presión en el cilindro','bar'],ttheta:['Temperatura — ángulo','Evolución de temperatura del gas','K'],ts:['Temperatura — entropía','Diagrama de aire estándar; intercambio de gases simplificado','K'],rpm:['Régimen — ángulo','Velocidad constante en este modelo estacionario','rpm'],performance:['Par y potencia — régimen','Curvas calculadas para la carga y geometría actuales','kW / Nm']};
  const m=chartMeta[chartKind];$('chartTitle').textContent=m[0];$('chartSubtitle').textContent=m[1];$('chartUnit').textContent=m[2];
  const legend=document.querySelector('.chart-legend');
  legend.innerHTML=chartKind==='performance'?'<span><i class="legend-dot intake-dot"></i>Potencia · eje izquierdo</span><span><i class="legend-dot hot-dot"></i>Par · escala derecha</span>':chartKind==='rpm'?'<span><i class="legend-dot intake-dot"></i>Régimen fijado en controles</span>':chartKind==='ts'?'<span><i class="legend-dot hot-dot"></i>Ciclo cerrado ideal</span><span>Entropía relativa al estado inicial</span>':'<span><i class="legend-dot hot-dot"></i>Compresión / expansión</span><span><i class="legend-dot intake-dot"></i>Intercambio de gases</span>';
  drawChart($('chartCanvas'),result,chartKind);
}
fields.forEach(id=>$(id).addEventListener('input',()=>{
  const el=$(id), value=el.tagName==='SELECT'?el.value:+el.value;engineModelName='';
  if(id==='bore'||id==='stroke')config[id]=value/1000;
  else if(id==='initialPressure')config[id]=value*1e5;
  else if(id==='load')config[id]=value/100;
  else if(id==='cycleType')config.cycle=value;
  else if(id==='layout')config.layout=value;
  else config[id]=value;
  refresh();draw();
}));
function syncFields(){fields.forEach(id=>{const el=$(id);if(!el)return;let v=config[id];if(id==='bore'||id==='stroke')v*=1000;if(id==='initialPressure')v/=1e5;if(id==='load')v*=100;if(id==='cycleType')v=config.cycle;el.value=v;});}
const presets={standard:{...DEFAULTS},performance:{...DEFAULTS,rpm:2600,bore:.086,stroke:.075,compression:12,advance:22,load:.8},torque:{...DEFAULTS,rpm:1400,bore:.095,stroke:.1,compression:9.5,load:.8},diesel:{...DEFAULTS,rpm:1800,compression:14,advance:0,cycle:'diesel',load:.7}};$('applyPreset').addEventListener('click',()=>{engineModelName='';config={...config,...presets[$('presetSelect').value]};syncFields();refresh();draw();});
function readProfiles(){try{return JSON.parse(localStorage.getItem('motorlab-profiles')||'{}');}catch{return {};}}
function updateProfileOptions(){const select=$('savedProfiles'),selected=select.value,profiles=readProfiles();select.innerHTML='<option value="">Mis configuraciones</option>';for(const name of Object.keys(profiles).sort()){const o=document.createElement('option');o.value=name;o.textContent=name;select.append(o);}if(profiles[selected])select.value=selected;}
$('saveProfile').addEventListener('click',()=>{const name=$('profileName').value.trim();if(!name){$('profileName').focus();return;}const profiles=readProfiles();profiles[name]={...config};try{localStorage.setItem('motorlab-profiles',JSON.stringify(profiles));$('profileName').value='';updateProfileOptions();$('savedProfiles').value=name;}catch{$('profileName').placeholder='No se pudo guardar';}});$('loadProfile').addEventListener('click',()=>{engineModelName='';const profile=readProfiles()[$('savedProfiles').value];if(!profile)return;config={...DEFAULTS,...profile};syncFields();refresh();draw();});
$('deleteProfile').addEventListener('click',()=>{const name=$('savedProfiles').value;if(!name)return;const profiles=readProfiles();delete profiles[name];try{localStorage.setItem('motorlab-profiles',JSON.stringify(profiles));updateProfileOptions();}catch{}});
updateProfileOptions();
$('playBtn').addEventListener('click',()=>{running=!running;$('playBtn').textContent=running?'Ⅱ':'▶';$('playBtn').setAttribute('aria-label',running?'Pausar simulación':'Iniciar simulación');});
$('stepBtn').addEventListener('click',()=>{running=false;$('playBtn').textContent='▶';angle=(angle+10)%720;draw();});
$('cycleBtn').addEventListener('click',()=>{angle=0;running=true;$('playBtn').textContent='Ⅱ';draw();});
$('speed').addEventListener('input',e=>{speedFactor=.02+(+e.target.value-1)*.016;$('speedText').textContent=`${speedFactor.toFixed(2)}×`;});
$('exportData').addEventListener('click',()=>{
  const rows=[['angle_deg','volume_m3','pressure_Pa','temperature_K','entropy_relative_J_kgK','phase'],...result.trace.map(x=>[x.angle,x.volume,x.pressure,x.temperature,x.entropy,x.phase])];
  const csv=rows.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n');
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  link.href=url;link.download=`motorlab-${config.cycle}-cycle.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('rpm').addEventListener('input',e=>$('rpmValue').textContent=formatter(+e.target.value));
$('advancedBtn').addEventListener('click',()=>{$('advancedFields').classList.toggle('hidden');$('advancedBtn').textContent=$('advancedFields').classList.contains('hidden')?'AVANZADO⌄':'AVANZADO⌃';});$('resetBtn').addEventListener('click',()=>{engineModelName='';config={...DEFAULTS};fields.forEach(id=>{const el=$(id);if(id==='cycleType')el.value='otto';else if(id==='initialPressure')el.value=1;else if(id==='load')el.value=65;else if(id==='bore'||id==='stroke')el.value=86;else el.value=config[id]??el.value;});angle=548;running=true;$('playBtn').textContent='Ⅱ';$('speed').value=3;speedFactor=.052;$('speedText').textContent='0.05×';refresh();draw();});
$('speed').value=3; speedFactor=.052; $('speedText').textContent='0.05×';
document.querySelectorAll('[data-section]').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('[data-section]').forEach(b=>{b.classList.remove('selected');b.setAttribute('aria-pressed','false');});btn.classList.add('selected');btn.setAttribute('aria-pressed','true');engine.section=btn.dataset.section==='section';renderAngle();draw();}));
document.querySelectorAll('[data-engine-view]').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('[data-engine-view]').forEach(b=>{b.classList.remove('selected');b.setAttribute('aria-pressed','false');});btn.classList.add('selected');btn.setAttribute('aria-pressed','true');engine.fullEngine=btn.dataset.engineView==='full';$('componentTip').classList.add('hidden');refresh();draw();}));
document.querySelectorAll('[data-chart]').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('[data-chart]').forEach(b=>b.classList.remove('selected'));btn.classList.add('selected');chartKind=btn.dataset.chart;renderChart();}));
function renderLibrary(){
  const grid=$('libraryGrid'), q=libraryFilter.toLocaleLowerCase('es');
  const list=catalog.filter(x=>`${x.name} ${x.type} ${x.desc}`.toLocaleLowerCase('es').includes(q));
  grid.innerHTML=''; let current='';
  for(const item of list){if(item.type!==current){current=item.type;const h=document.createElement('h2');h.className='library-category-title';h.textContent=current;grid.append(h);}const card=document.createElement('article');card.className=`library-card ${item.ready?'ready':''}`;card.innerHTML=`<div class="card-art ${item.color}"><span class="art-label">${item.type.toUpperCase()}</span><div class="engine-glyph"><i></i><b></b><em></em></div><span class="art-index">${String(catalog.indexOf(item)+1).padStart(2,'0')}</span></div><div class="card-content"><span class="card-tag">${item.tag}</span><h3>${item.name}</h3><p>${item.desc}</p><button>${item.ready?'ABRIR SIMULADOR':'MÓDULO EN PREPARACIÓN'} <span>↗</span></button></div>`;if(item.ready)card.querySelector('button').onclick=()=>{engineModelName=item.name;config={...config,...(item.config||{}),cycle:item.cycle||'otto'};syncFields();refresh();setView('simulator');draw();};grid.append(card);}
  if(!list.length)grid.innerHTML='<div class="empty-state">No hay motores que coincidan con esa búsqueda.</div>';
}
function setView(view){const lib=view==='library';$('simulatorView').classList.toggle('hidden',lib);$('libraryView').classList.toggle('hidden',!lib);document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.view===view));if(lib)renderLibrary();else{requestAnimationFrame(()=>{renderChart();draw();});}}
document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>setView(btn.dataset.view)));
document.querySelectorAll('.category-link').forEach(btn=>btn.addEventListener('click',()=>{setView('library');const t=btn.textContent.trim().split(/\s+/).slice(0,-1).join(' ');libraryFilter=t;$('searchInput').value=t;renderLibrary();}));
$('searchInput').addEventListener('input',e=>{libraryFilter=e.target.value;renderLibrary();});
window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setView('library');$('searchInput').focus();}if(e.key==='Escape'){partTip.classList.add('hidden');$('modal').classList.add('hidden');}});
$('aboutBtn').addEventListener('click',()=>$('modal').classList.remove('hidden'));$('closeModal').addEventListener('click',()=>$('modal').classList.add('hidden'));$('closeModalBottom').addEventListener('click',()=>$('modal').classList.add('hidden'));$('modal').addEventListener('click',e=>{if(e.target===$('modal'))$('modal').classList.add('hidden');});
window.addEventListener('resize',()=>{draw();renderChart();});
function frame(t){if(lastTime&&running){angle=(angle+(t-lastTime)*config.rpm*.006*speedFactor)%720;}lastTime=t;draw();requestAnimationFrame(frame);}
refresh();requestAnimationFrame(frame);
