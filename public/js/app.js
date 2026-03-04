'use strict';
// GeoSuite Pro v5 — app.js
// Key features:
// - Results show in right-panel as a scrollable TABLE with columns
// - Proper ° ′ ″ symbols everywhere
// - Map hidden by default, toggled with "Show Map" button
// - Full-screen layout

// ── Ellipsoid data ────────────────────────────────────────────────────────────
const ELLS = {
  wgs84:       {name:'WGS 84',             a:6378137.000, invf:298.257223563},
  grs80:       {name:'GRS 80',             a:6378137.000, invf:298.257222101},
  clarke1880:  {name:'Clarke 1880',        a:6378249.145, invf:293.465},
  clarke1866:  {name:'Clarke 1866',        a:6378206.400, invf:294.978698214},
  bessel1841:  {name:'Bessel 1841',        a:6377397.155, invf:299.1528128},
  airy1830:    {name:'Airy 1830',          a:6377563.396, invf:299.3249646},
  int1924:     {name:'International 1924', a:6378388.000, invf:297.0},
  krass1940:   {name:'Krassovsky 1940',    a:6378245.000, invf:298.3},
  everest1830: {name:'Everest 1830',       a:6377276.345, invf:300.8017},
};

function getEP(pfx) {
  const v = document.getElementById(`${pfx}-ell`).value;
  return v === 'custom'
    ? {ellipsoid:'custom', a:document.getElementById(`${pfx}-ca`).value, invf:document.getElementById(`${pfx}-cf`).value}
    : {ellipsoid:v};
}
function ellLabel(pfx) {
  const ep = getEP(pfx);
  return ep.ellipsoid==='custom' ? `Custom` : (ELLS[ep.ellipsoid]?.name || ep.ellipsoid);
}
function updateEll(pfx) {
  const v = document.getElementById(`${pfx}-ell`).value;
  const c = document.getElementById(`${pfx}-custom`); if(c) c.style.display=v==='custom'?'block':'none';
  const el = document.getElementById(`${pfx}-einfo`); if(!el) return;
  if(v==='custom'){el.innerHTML='<strong>Custom</strong> — enter a and 1/f below';return;}
  const e=ELLS[v], f=1/e.invf, b=e.a*(1-f), e2=2*f-f*f;
  el.innerHTML=`<strong>${e.name}</strong> &nbsp;|&nbsp; a = ${e.a.toLocaleString()} m &nbsp;|&nbsp; 1/f = ${e.invf}<br>b = ${b.toFixed(3)} m &nbsp;|&nbsp; e² = ${e2.toFixed(10)}`;
}

// ── Module navigation ─────────────────────────────────────────────────────────
let _curMod = 'c2g';
function showMod(id, btn) {
  document.querySelectorAll('.module').forEach(m=>m.style.display='none');
  document.querySelectorAll('.mtab').forEach(b=>b.classList.remove('active'));
  document.getElementById(`mod-${id}`).style.display='block';
  btn.classList.add('active');
  _curMod = id;
}

function setTab(pfx, tab, btn) {
  const root = btn.closest('.sec-body');
  root.querySelectorAll('.itab').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  const tabs = ['manual','file','pts','manual-wrap'];
  const allIds = pfx==='g2c'
    ? ['g2c-manual-wrap','g2c-file','g2c-pts']
    : [`${pfx}-manual`,`${pfx}-file`,`${pfx}-pts`];
  allIds.forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none';});
  const target = pfx==='g2c' && tab=='manual' ? 'g2c-manual-wrap' : `${pfx}-${tab}`;
  const el=document.getElementById(target); if(el) el.style.display='block';
}

function setG2CMode(mode, btn) {
  document.querySelectorAll('#mod-g2c .itab').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('g2c-dec').style.display  = mode==='dec'?'block':'none';
  document.getElementById('g2c-dms').style.display  = mode==='dms'?'block':'none';
  document.getElementById('g2c-file').style.display = 'none';
  document.getElementById('g2c-pts').style.display  = 'none';
  document.getElementById('g2c-manual-wrap').style.display = 'block';
}

// ── Error helpers ─────────────────────────────────────────────────────────────
function showErr(id,m){const e=document.getElementById(id);if(e){e.textContent='⚠ '+m;e.classList.add('show');}}
function clrErr(id){const e=document.getElementById(id);if(e)e.classList.remove('show');}

// ── DMS helpers — proper symbols °  ′  ″ ─────────────────────────────────────
function dec2dms(v){const a=Math.abs(v),D=Math.floor(a),M=Math.floor((a-D)*60),S=(a-D-M/60)*3600;return{D,M,S};}
function dmsStr(v, posD, negD){const {D,M,S}=dec2dms(v);return `${D}° ${M}′ ${S.toFixed(5)}″ ${v>=0?posD:negD}`;}
function dmsObjStr(o){return `${o.D}° ${o.M}′ ${(+o.S).toFixed(5)}″`;}
function dmsCsv(D,M,S,dir){return `${D}d${M}m${(+S).toFixed(5)}s_${dir}`;}
function dmsObjCsv(o){return o?`${o.D}d${o.M}m${(+o.S).toFixed(5)}s`:'';}

// ── RESULT TABLE ─────────────────────────────────────────────────────────────
let _lastMod='', _lastResults=[];

function showResultsTable(mod, title, columns, rows, stats=null) {
  _lastMod = mod; _lastResults = rows;
  document.getElementById('output-welcome').style.display = 'none';
  const ra = document.getElementById('results-area'); ra.style.display='flex';
  document.getElementById('result-title').textContent = title;
  const hasMappable = rows.some(r=>r._lat!=null);
  document.getElementById('btn-map-result').style.display = hasMappable ? 'inline-block' : 'none';

  let hh = '<tr>';
  columns.forEach(c=>{hh+=`<th class="col-${c.cls||'id'}">${c.label}</th>`;});
  document.getElementById('rtable-head').innerHTML = hh+'</tr>';

  let bh = '';
  rows.forEach((row,i)=>{
    bh += `<tr class="row-new" style="animation-delay:${Math.min(i*0.04,0.4)}s">`;
    columns.forEach(c=>{
      const v = row[c.key] ?? '';
      bh += `<td class="${c.key==='name'?'td-name':'col-'+(c.cls||'id')}${row._err?' td-err':''}">${v}</td>`;
    });
    bh += '</tr>';
  });
  document.getElementById('rtable-body').innerHTML = bh;

  const sb = document.getElementById('result-stats');
  if(stats) { sb.style.display='flex'; sb.innerHTML=stats; } else { sb.style.display='none'; }
  document.getElementById('result-meta').textContent = `${rows.length} row${rows.length!==1?'s':''}`;
}

function clearResults(){
  document.getElementById('output-welcome').style.display='flex';
  document.getElementById('results-area').style.display='none';
  _lastResults=[];
}

// ── MODULE 1: Cartesian → Geodetic ───────────────────────────────────────────
const C2G_COLS = [
  {label:'Name/ID',   key:'name',    cls:'id'},
  {label:'X (m)',     key:'X',       cls:'in'},
  {label:'Y (m)',     key:'Y',       cls:'in'},
  {label:'Z (m)',     key:'Z',       cls:'in'},
  {label:'Ellipsoid', key:'ell',     cls:'in'},
  {label:'Lat (°)',   key:'lat',     cls:'out'},
  {label:'Lon (°)',   key:'lon',     cls:'out'},
  {label:'Lat DMS',   key:'latDMS',  cls:'dms'},
  {label:'Lon DMS',   key:'lonDMS',  cls:'dms'},
  {label:'h (m)',     key:'h',       cls:'out'},
  {label:'Quality',   key:'qual',    cls:'extra'},
  {label:'RMSE (m)',  key:'rmse',    cls:'extra'},
];

async function convertSingle_c2g(){
  clrErr('c2g-err');
  const X=document.getElementById('c2g-X').value, Y=document.getElementById('c2g-Y').value, Z=document.getElementById('c2g-Z').value;
  if(!X||!Y||!Z) return showErr('c2g-err','Enter X, Y and Z values.');
  const nm=document.getElementById('c2g-nm').value.trim()||'PT';
  const ep=getEP('c2g');
  try{
    const r=await api.cart2geo(X,Y,Z,ep.ellipsoid,ep.a,ep.invf);
    const row={
      name:nm, X:(+X).toFixed(4), Y:(+Y).toFixed(4), Z:(+Z).toFixed(4),
      ell:ellLabel('c2g'),
      lat:r.lat.toFixed(9), lon:r.lon.toFixed(9),
      latDMS:dmsStr(r.lat,'N','S'), lonDMS:dmsStr(r.lon,'E','W'),
      h:r.h.toFixed(4), qual:r.quality, rmse:r.rmse.toExponential(4),
      _lat:r.lat, _lon:r.lon, _nm:nm
    };
    showResultsTable('c2g','Cartesian → Geodetic',C2G_COLS,[row]);
    addMarker(r.lat,r.lon,`<b>${nm}</b><br>φ = ${r.lat.toFixed(6)}°<br>λ = ${r.lon.toFixed(6)}°`,true);
  }catch(e){showErr('c2g-err',e.message);}
}

const STORE_c2g=[];
function addPt_c2g(){
  clrErr('c2g-err');
  const X=document.getElementById('c2g-X').value, Y=document.getElementById('c2g-Y').value, Z=document.getElementById('c2g-Z').value;
  if(!X||!Y||!Z) return showErr('c2g-err','Enter X, Y and Z.');
  const nm=document.getElementById('c2g-nm').value.trim()||`PT-${String(STORE_c2g.length+1).padStart(3,'0')}`;
  STORE_c2g.push({nm,X,Y,Z,ep:getEP('c2g'),done:false,res:null});
  renderPtList('c2g',STORE_c2g); jumpPts('c2g');
}
async function batchConvert_c2g(){
  for(const p of STORE_c2g.filter(p=>!p.done)){
    try{const ep=p.ep;p.res=await api.cart2geo(p.X,p.Y,p.Z,ep.ellipsoid,ep.a,ep.invf);p.done=true;}catch(e){p.err=e.message;}
  }
  renderPtList('c2g',STORE_c2g);
  const rows=STORE_c2g.map(p=>p.done?{
    name:p.nm, X:(+p.X).toFixed(4), Y:(+p.Y).toFixed(4), Z:(+p.Z).toFixed(4), ell:ELLS[p.ep?.ellipsoid]?.name||p.ep?.ellipsoid||'',
    lat:p.res.lat.toFixed(9), lon:p.res.lon.toFixed(9),
    latDMS:dmsStr(p.res.lat,'N','S'), lonDMS:dmsStr(p.res.lon,'E','W'),
    h:p.res.h.toFixed(4), qual:p.res.quality, rmse:p.res.rmse.toExponential(4),
    _lat:p.res.lat,_lon:p.res.lon,_nm:p.nm
  }:{name:p.nm,lat:'ERROR',lon:'',latDMS:p.err,lonDMS:'',h:'',qual:'',rmse:'',X:'',Y:'',Z:'',ell:'',_err:true});
  const ok=rows.filter(r=>!r._err).length,er=rows.filter(r=>r._err).length;
  showResultsTable('c2g','Cartesian → Geodetic',C2G_COLS,rows,
    `<span class="batch-stat bs-all">Total: ${rows.length}</span><span class="batch-stat bs-ok">✓ ${ok} converted</span>${er?`<span class="batch-stat bs-err">✕ ${er} errors</span>`:''}`);
}

// ── MODULE 2: Geodetic → Cartesian ───────────────────────────────────────────
const G2C_COLS = [
  {label:'Name/ID',   key:'name',   cls:'id'},
  {label:'Lat (°)',   key:'lat',    cls:'in'},
  {label:'Lon (°)',   key:'lon',    cls:'in'},
  {label:'h (m)',     key:'h',      cls:'in'},
  {label:'Ellipsoid', key:'ell',    cls:'in'},
  {label:'X (m)',     key:'X',      cls:'out'},
  {label:'Y (m)',     key:'Y',      cls:'out'},
  {label:'Z (m)',     key:'Z',      cls:'out'},
];

function g2cInput(){
  const dms=document.getElementById('g2c-dms').style.display!=='none';
  if(!dms) return{dms:false,nm:document.getElementById('g2c-nm').value.trim(),lat:document.getElementById('g2c-lat').value,lon:document.getElementById('g2c-lon').value,h:document.getElementById('g2c-h').value||0};
  return{dms:true,nm:document.getElementById('g2c-nm2').value.trim(),latD:document.getElementById('g2c-latD').value,latM:document.getElementById('g2c-latM').value,latS:document.getElementById('g2c-latS').value,latDir:document.getElementById('g2c-latDir').value,lonD:document.getElementById('g2c-lonD').value,lonM:document.getElementById('g2c-lonM').value,lonS:document.getElementById('g2c-lonS').value,lonDir:document.getElementById('g2c-lonDir').value,h:document.getElementById('g2c-h2').value||0};
}
async function convertSingle_g2c(){
  clrErr('g2c-err');
  const c=g2cInput(),ep=getEP('g2c');
  try{
    let r,latDisp,lonDisp;
    if(c.dms){r=await api.geo2cartDMS(c.latD,c.latM,c.latS,c.latDir,c.lonD,c.lonM,c.lonS,c.lonDir,c.h,ep.ellipsoid,ep.a,ep.invf);latDisp=`${c.latD}° ${c.latM}′ ${c.latS}″ ${c.latDir}`;lonDisp=`${c.lonD}° ${c.lonM}′ ${c.lonS}″ ${c.lonDir}`;}
    else{if(!c.lat||!c.lon)return showErr('g2c-err','Enter latitude and longitude.');r=await api.geo2cart(c.lat,c.lon,c.h,ep.ellipsoid,ep.a,ep.invf);latDisp=`${(+c.lat).toFixed(9)}°`;lonDisp=`${(+c.lon).toFixed(9)}°`;}
    showResultsTable('g2c','Geodetic → Cartesian',G2C_COLS,[{name:c.nm||'PT',lat:latDisp,lon:lonDisp,h:(+c.h||0).toFixed(3),ell:ellLabel('g2c'),X:r.X.toFixed(4),Y:r.Y.toFixed(4),Z:r.Z.toFixed(4)}]);
  }catch(e){showErr('g2c-err',e.message);}
}

const STORE_g2c=[];
function addPt_g2c(){
  clrErr('g2c-err');
  const c=g2cInput();
  if(!c.dms&&(!c.lat||!c.lon))return showErr('g2c-err','Enter coordinates.');
  const nm=c.nm||`PT-${String(STORE_g2c.length+1).padStart(3,'0')}`;
  STORE_g2c.push({nm,coords:c,ep:getEP('g2c'),done:false,res:null});
  renderPtList('g2c',STORE_g2c); jumpPts('g2c');
}
async function batchConvert_g2c(){
  for(const p of STORE_g2c.filter(p=>!p.done)){
    try{const ep=p.ep,c=p.coords;
      if(c.dms)p.res=await api.geo2cartDMS(c.latD,c.latM,c.latS,c.latDir,c.lonD,c.lonM,c.lonS,c.lonDir,c.h,ep.ellipsoid,ep.a,ep.invf);
      else p.res=await api.geo2cart(c.lat,c.lon,c.h,ep.ellipsoid,ep.a,ep.invf);
      p.done=true;
    }catch(e){p.err=e.message;}
  }
  renderPtList('g2c',STORE_g2c);
  const rows=STORE_g2c.map(p=>{const c=p.coords;return p.done?{name:p.nm,lat:c.dms?`${c.latD}° ${c.latM}′ ${c.latS}″ ${c.latDir}`:`${(+c.lat).toFixed(6)}°`,lon:c.dms?`${c.lonD}° ${c.lonM}′ ${c.lonS}″ ${c.lonDir}`:`${(+c.lon).toFixed(6)}°`,h:(+c.h||0).toFixed(3),ell:ELLS[p.ep?.ellipsoid]?.name||'',X:p.res.X.toFixed(4),Y:p.res.Y.toFixed(4),Z:p.res.Z.toFixed(4)}:{name:p.nm,lat:'',lon:'',h:'',ell:'',X:'ERROR',Y:'',Z:p.err,_err:true};});
  showResultsTable('g2c','Geodetic → Cartesian',G2C_COLS,rows);
}

// ── MODULE 3: Bearing & Distance ─────────────────────────────────────────────
const BD_COLS = [
  {label:'Name',         key:'name',    cls:'id'},
  {label:'N1 (m)',       key:'N1',      cls:'in'},
  {label:'E1 (m)',       key:'E1',      cls:'in'},
  {label:'N2 (m)',       key:'N2',      cls:'in'},
  {label:'E2 (m)',       key:'E2',      cls:'in'},
  {label:'ΔN (m)',       key:'dN',      cls:'out'},
  {label:'ΔE (m)',       key:'dE',      cls:'out'},
  {label:'Distance (m)', key:'dist',    cls:'out'},
  {label:'WCB (°)',      key:'bearing', cls:'out'},
  {label:'WCB DMS',      key:'bearDMS', cls:'dms'},
];

const STORE_bd=[];
async function calcBD(){
  clrErr('bd-err');
  const nm=document.getElementById('bd-nm').value||'LINE';
  const N1=document.getElementById('bd-N1').value,E1=document.getElementById('bd-E1').value;
  const N2=document.getElementById('bd-N2').value,E2=document.getElementById('bd-E2').value;
  if(!N1||!E1||!N2||!E2)return showErr('bd-err','Enter all four coordinates.');
  try{
    const r=await api.bearing(N1,E1,N2,E2); const b=r.bearingDMS;
    showResultsTable('bd','Bearing & Distance',BD_COLS,[{name:nm,N1:(+N1).toFixed(3),E1:(+E1).toFixed(3),N2:(+N2).toFixed(3),E2:(+E2).toFixed(3),dN:r.dN.toFixed(4),dE:r.dE.toFixed(4),dist:r.dist.toFixed(4),bearing:r.bearing.toFixed(6),bearDMS:b?`${b.D}° ${b.M}′ ${(+b.S).toFixed(5)}″`:''}]);
  }catch(e){showErr('bd-err',e.message);}
}
function addPtBD(){
  clrErr('bd-err');
  const N1=document.getElementById('bd-N1').value,E1=document.getElementById('bd-E1').value;
  const N2=document.getElementById('bd-N2').value,E2=document.getElementById('bd-E2').value;
  if(!N1||!E1||!N2||!E2)return showErr('bd-err','Enter all four coordinates.');
  const nm=document.getElementById('bd-nm').value.trim()||`LINE-${String(STORE_bd.length+1).padStart(3,'0')}`;
  STORE_bd.push({nm,N1,E1,N2,E2,done:false,res:null});
  renderGenList('bd',STORE_bd); jumpPts('bd');
}
async function batchCalcBD(){
  for(const p of STORE_bd.filter(p=>!p.done)){
    try{p.res=await api.bearing(p.N1,p.E1,p.N2,p.E2);p.done=true;}catch(e){p.err=e.message;}
  }
  renderGenList('bd',STORE_bd);
  const rows=STORE_bd.map(p=>{const b=p.res?.bearingDMS;return p.done?{name:p.nm,N1:(+p.N1).toFixed(3),E1:(+p.E1).toFixed(3),N2:(+p.N2).toFixed(3),E2:(+p.E2).toFixed(3),dN:p.res.dN.toFixed(4),dE:p.res.dE.toFixed(4),dist:p.res.dist.toFixed(4),bearing:p.res.bearing.toFixed(6),bearDMS:b?`${b.D}° ${b.M}′ ${(+b.S).toFixed(5)}″`:''}:{name:p.nm,N1:'',E1:'',N2:'',E2:'',dN:'',dE:'',dist:'ERR',bearing:p.err,bearDMS:'',_err:true};});
  showResultsTable('bd','Bearing & Distance',BD_COLS,rows);
}

// ── MODULE 4: Spherical Excess ────────────────────────────────────────────────
const SE_COLS = [
  {label:'Name',        key:'name',    cls:'id'},
  {label:'Angle A',     key:'Ain',     cls:'in'},
  {label:'Angle B',     key:'Bin',     cls:'in'},
  {label:'Angle C',     key:'Cin',     cls:'in'},
  {label:'wA/wB/wC',    key:'weights', cls:'in'},
  {label:'Side a (m)',  key:'sideA',   cls:'in'},
  {label:'Sum before',  key:'sumBef',  cls:'in'},
  {label:'Excess ε',    key:'excess',  cls:'out'},
  {label:'A adjusted',  key:'Aadj',    cls:'dms'},
  {label:'B adjusted',  key:'Badj',    cls:'dms'},
  {label:'C adjusted',  key:'Cadj',    cls:'dms'},
  {label:'Sum check',   key:'sumAft',  cls:'extra'},
];

const STORE_se=[];
async function calcSE(){
  clrErr('se-err');
  const g=id=>document.getElementById(id).value||0;
  const [AD,AM,AS,BD,BM,BS,CD,CM,CS,wA,wB,wC,sA,R]=['se-AD','se-AM','se-AS','se-BD','se-BM','se-BS','se-CD','se-CM','se-CS','se-wA','se-wB','se-wC','se-a','se-R'].map(g);
  if(!wA||!wB||!wC||!sA||!R)return showErr('se-err','Enter all weights and parameters.');
  const nm=document.getElementById('se-nm').value||'TRI';
  try{
    const r=await api.spherical(AD,AM,AS,BD,BM,BS,CD,CM,CS,wA,wB,wC,sA,R);
    const E=r.excessDMS,Aa=r.A_adjDMS,Ba=r.B_adjDMS,Ca=r.C_adjDMS;
    showResultsTable('se','Spherical Excess',SE_COLS,[{
      name:nm, Ain:`${AD}° ${AM}′ ${AS}″`, Bin:`${BD}° ${BM}′ ${BS}″`, Cin:`${CD}° ${CM}′ ${CS}″`,
      weights:`${wA}/${wB}/${wC}`, sideA:(+sA).toFixed(0)+' m', sumBef:r.sumBefore?.toFixed(7)+'°',
      excess:E?`${E.D}° ${E.M}′ ${(+E.S).toFixed(5)}″`:'',
      Aadj:Aa?`${Aa.D}° ${Aa.M}′ ${(+Aa.S).toFixed(5)}″`:'',
      Badj:Ba?`${Ba.D}° ${Ba.M}′ ${(+Ba.S).toFixed(5)}″`:'',
      Cadj:Ca?`${Ca.D}° ${Ca.M}′ ${(+Ca.S).toFixed(5)}″`:'',
      sumAft:r.sumAfter?.toFixed(9)+'°'
    }]);
  }catch(e){showErr('se-err',e.message);}
}
function addPtSE(){
  clrErr('se-err');
  const g=id=>document.getElementById(id).value||0;
  const [AD,AM,AS,BD,BM,BS,CD,CM,CS,wA,wB,wC,a,R]=['se-AD','se-AM','se-AS','se-BD','se-BM','se-BS','se-CD','se-CM','se-CS','se-wA','se-wB','se-wC','se-a','se-R'].map(g);
  if(!wA||!wB||!wC||!a||!R)return showErr('se-err','Enter weights and parameters.');
  const nm=document.getElementById('se-nm').value.trim()||`TRI-${String(STORE_se.length+1).padStart(3,'0')}`;
  STORE_se.push({nm,AD,AM,AS,BD,BM,BS,CD,CM,CS,wA,wB,wC,a,R,done:false,res:null});
  renderGenList('se',STORE_se); jumpPts('se');
}
async function batchCalcSE(){
  for(const p of STORE_se.filter(p=>!p.done)){
    try{p.res=await api.spherical(p.AD,p.AM,p.AS,p.BD,p.BM,p.BS,p.CD,p.CM,p.CS,p.wA,p.wB,p.wC,p.a,p.R);p.done=true;}catch(e){p.err=e.message;}
  }
  renderGenList('se',STORE_se);
  const rows=STORE_se.map(p=>{const r=p.res,E=r?.excessDMS,Aa=r?.A_adjDMS,Ba=r?.B_adjDMS,Ca=r?.C_adjDMS;return p.done?{
    name:p.nm,Ain:`${p.AD}° ${p.AM}′ ${p.AS}″`,Bin:`${p.BD}° ${p.BM}′ ${p.BS}″`,Cin:`${p.CD}° ${p.CM}′ ${p.CS}″`,
    weights:`${p.wA}/${p.wB}/${p.wC}`,sideA:p.a+' m',sumBef:r.sumBefore?.toFixed(7)+'°',
    excess:E?`${E.D}° ${E.M}′ ${(+E.S).toFixed(5)}″`:'',
    Aadj:Aa?`${Aa.D}° ${Aa.M}′ ${(+Aa.S).toFixed(5)}″`:'',
    Badj:Ba?`${Ba.D}° ${Ba.M}′ ${(+Ba.S).toFixed(5)}″`:'',
    Cadj:Ca?`${Ca.D}° ${Ca.M}′ ${(+Ca.S).toFixed(5)}″`:'',
    sumAft:r.sumAfter?.toFixed(9)+'°'
  }:{name:p.nm,Ain:'',Bin:'',Cin:'',weights:'',sideA:'',sumBef:'',excess:'ERR',Aadj:p.err,Badj:'',Cadj:'',sumAft:'',_err:true};});
  showResultsTable('se','Spherical Excess',SE_COLS,rows);
}

// ── MODULE 5: UTM Joints ──────────────────────────────────────────────────────
const UTM_COLS = [
  {label:'Name',         key:'name',    cls:'id'},
  {label:'N1 (m)',       key:'N1',      cls:'in'},
  {label:'E1 (m)',       key:'E1',      cls:'in'},
  {label:'Zone 1',       key:'z1',      cls:'in'},
  {label:'N2 (m)',       key:'N2',      cls:'in'},
  {label:'E2 (m)',       key:'E2',      cls:'in'},
  {label:'Zone 2',       key:'z2',      cls:'in'},
  {label:'Zone Diff',    key:'zdiff',   cls:'in'},
  {label:'Cross Hemi',   key:'xhemi',   cls:'in'},
  {label:'Distance (m)', key:'dist',    cls:'out'},
  {label:'WCB (°)',      key:'bearing', cls:'out'},
  {label:'WCB DMS',      key:'bearDMS', cls:'dms'},
];

const STORE_utm=[];
async function calcUTM(){
  clrErr('utm-err');
  const nm=document.getElementById('utm-nm').value||'JNT';
  const N1=document.getElementById('utm-N1').value,E1=document.getElementById('utm-E1').value,Z1=document.getElementById('utm-Z1').value,H1=document.getElementById('utm-H1').value;
  const N2=document.getElementById('utm-N2').value,E2=document.getElementById('utm-E2').value,Z2=document.getElementById('utm-Z2').value,H2=document.getElementById('utm-H2').value;
  if(!N1||!E1||!Z1||!N2||!E2||!Z2)return showErr('utm-err','Enter all values.');
  try{
    const r=await api.utm(N1,E1,Z1,H1,N2,E2,Z2,H2); const b=r.bearingDMS;
    showResultsTable('utm','UTM Joints',UTM_COLS,[{name:nm,N1:(+N1).toFixed(0),E1:(+E1).toFixed(0),z1:`${Z1}${H1}`,N2:(+N2).toFixed(0),E2:(+E2).toFixed(0),z2:`${Z2}${H2}`,zdiff:r.zoneDiff,xhemi:r.crossHemi?'YES':'NO',dist:r.dist.toFixed(3),bearing:r.bearing.toFixed(6),bearDMS:b?`${b.D}° ${b.M}′ ${(+b.S).toFixed(5)}″`:''}]);
  }catch(e){showErr('utm-err',e.message);}
}
function addPtUTM(){
  clrErr('utm-err');
  const N1=document.getElementById('utm-N1').value,E1=document.getElementById('utm-E1').value,Z1=document.getElementById('utm-Z1').value,H1=document.getElementById('utm-H1').value;
  const N2=document.getElementById('utm-N2').value,E2=document.getElementById('utm-E2').value,Z2=document.getElementById('utm-Z2').value,H2=document.getElementById('utm-H2').value;
  if(!N1||!E1||!Z1||!N2||!E2||!Z2)return showErr('utm-err','Enter all values.');
  const nm=document.getElementById('utm-nm').value.trim()||`JNT-${String(STORE_utm.length+1).padStart(3,'0')}`;
  STORE_utm.push({nm,N1,E1,Z1,H1,N2,E2,Z2,H2,done:false,res:null});
  renderGenList('utm',STORE_utm); jumpPts('utm');
}
async function batchCalcUTM(){
  for(const p of STORE_utm.filter(p=>!p.done)){
    try{p.res=await api.utm(p.N1,p.E1,p.Z1,p.H1,p.N2,p.E2,p.Z2,p.H2);p.done=true;}catch(e){p.err=e.message;}
  }
  renderGenList('utm',STORE_utm);
  const rows=STORE_utm.map(p=>{const b=p.res?.bearingDMS;return p.done?{name:p.nm,N1:(+p.N1).toFixed(0),E1:(+p.E1).toFixed(0),z1:`${p.Z1}${p.H1}`,N2:(+p.N2).toFixed(0),E2:(+p.E2).toFixed(0),z2:`${p.Z2}${p.H2}`,zdiff:p.res.zoneDiff,xhemi:p.res.crossHemi?'YES':'NO',dist:p.res.dist.toFixed(3),bearing:p.res.bearing.toFixed(6),bearDMS:b?`${b.D}° ${b.M}′ ${(+b.S).toFixed(5)}″`:''}:{name:p.nm,N1:'',E1:'',z1:'',N2:'',E2:'',z2:'',zdiff:'',xhemi:'',dist:'ERR',bearing:p.err,bearDMS:'',_err:true};});
  showResultsTable('utm','UTM Joints',UTM_COLS,rows);
}

// ── Batch point list renderers ────────────────────────────────────────────────
function renderPtList(pfx, store){
  const el=document.getElementById(`${pfx}-ptlist`), act=document.getElementById(`${pfx}-ptact`);
  const badge=document.getElementById(`${pfx}-pbadge`);
  if(badge)badge.textContent=store.length?`(${store.length})`:'';
  if(!store.length){el.innerHTML='<div class="pt-empty">No points yet.<br>Add manually or import CSV.</div>';if(act)act.classList.remove('show');return;}
  if(act)act.classList.add('show');
  let h='<table class="ptlist-table"><thead><tr><th>#</th><th>Name</th><th>Input</th><th>Status</th><th></th></tr></thead><tbody>';
  store.forEach((p,i)=>{
    const inp=pfx==='c2g'?`X=${(+p.X).toFixed(0)}`:`φ=${p.coords?.dms?'DMS':(+(p.coords?.lat||0)).toFixed(4)}°`;
    const st=p.done?'st-d':p.err?'st-e':'st-p';
    h+=`<tr><td style="color:var(--tx3)">${i+1}</td><td class="ptnm">${p.nm}</td><td style="font-size:.59rem;color:var(--tx2)">${inp}</td><td><span class="stbadge ${st}">${p.done?'✓':p.err?'✕':'…'}</span></td><td><button class="tbtn tdel" onclick="delPt('${pfx}',${i})">✕</button></td></tr>`;
  });
  el.innerHTML=h+'</tbody></table>';
}
function renderGenList(pfx, store){
  const el=document.getElementById(`${pfx}-ptlist`),act=document.getElementById(`${pfx}-ptact`);
  const badge=document.getElementById(`${pfx}-pbadge`);
  if(badge)badge.textContent=store.length?`(${store.length})`:'';
  if(!store.length){el.innerHTML='<div class="pt-empty">No items yet.</div>';if(act)act.classList.remove('show');return;}
  if(act)act.classList.add('show');
  let h='<table class="ptlist-table"><thead><tr><th>#</th><th>Name</th><th>Status</th><th></th></tr></thead><tbody>';
  store.forEach((p,i)=>{
    const st=p.done?'st-d':p.err?'st-e':'st-p';
    h+=`<tr><td style="color:var(--tx3)">${i+1}</td><td class="ptnm">${p.nm}</td><td><span class="stbadge ${st}">${p.done?'✓':p.err?'✕':'…'}</span></td><td><button class="tbtn tdel" onclick="delGen('${pfx}',${i})">✕</button></td></tr>`;
  });
  el.innerHTML=h+'</tbody></table>';
}
function delPt(pfx,i){
  if(pfx==='c2g')STORE_c2g.splice(i,1);else STORE_g2c.splice(i,1);
  renderPtList(pfx,pfx==='c2g'?STORE_c2g:STORE_g2c);
}
function delGen(pfx,i){
  if(pfx==='bd')STORE_bd.splice(i,1);else if(pfx==='se')STORE_se.splice(i,1);else STORE_utm.splice(i,1);
  renderGenList(pfx,pfx==='bd'?STORE_bd:pfx==='se'?STORE_se:STORE_utm);
}
function clearAll(pfx){
  if(!confirm('Clear all items?'))return;
  const map={c2g:STORE_c2g,g2c:STORE_g2c,bd:STORE_bd,se:STORE_se,utm:STORE_utm};
  if(map[pfx])map[pfx].length=0;
  if(pfx==='c2g'||pfx==='g2c')renderPtList(pfx,map[pfx]);
  else renderGenList(pfx,map[pfx]);
}
function jumpPts(pfx){
  const tabs=document.querySelectorAll(`#mod-${pfx} .itab`);
  const last=Array.from(tabs).at(-1); if(last)last.click();
}

// ── File import ───────────────────────────────────────────────────────────────
const DEF_COLS={
  c2g:['name','X','Y','Z'],g2c:['name','lat','lon','h'],
  bd:['name','N1','E1','N2','E2'],
  se:['name','AD','AM','AS','BD','BM','BS','CD','CM','CS','wA','wB','wC','sideA','R'],
  utm:['name','N1','E1','Zone1','Hemi1','N2','E2','Zone2','Hemi2'],
};
const _fdata={};

function fileLoad(evt,pfx){
  const file=evt.target.files[0]; if(!file)return;
  _fdata[pfx]=file;
  const st=document.getElementById(`${pfx}-fst`);
  if(st){st.textContent=`✓  "${file.name}" ready — click Import`;st.classList.add('show');}
  const reader=new FileReader();
  reader.onload=e=>{
    const lines=e.target.result.trim().split(/\r?\n/).filter(l=>l.trim()).slice(0,8);
    if(!lines.length)return;
    const sep=lines[0].includes('\t')?'\t':',';
    const first=lines[0].split(sep).map(c=>c.trim().replace(/^"|"$/g,''));
    const isHdr=isNaN(parseFloat(first[1]));
    const cols=isHdr?first:DEF_COLS[pfx];
    const rows=(isHdr?lines.slice(1):lines).slice(0,4);
    const pe=document.getElementById(`${pfx}-csvprev`);
    const pc=document.getElementById(`${pfx}-prevcols`);
    const pr=document.getElementById(`${pfx}-prevrows`);
    if(!pe||!pc||!pr)return;
    pc.innerHTML=cols.map(c=>`<span class="csv-prev-col">${c}</span>`).join('');
    const total=lines.length-(isHdr?1:0);
    pr.innerHTML=`<div class="csv-prev-meta">${total} data row(s) — sample:</div>`
      +rows.map(l=>`<div class="csv-sample">${l.length>90?l.slice(0,90)+'…':l}</div>`).join('');
    pe.classList.add('show');
  };
  reader.readAsText(file);
}

async function fileImport(pfx){
  clrErr(`${pfx}-ferr`);
  const file=_fdata[pfx];
  if(!file)return showErr(`${pfx}-ferr`,'No file selected.');
  const fd=new FormData(); fd.append('file',file);
  if(pfx==='c2g'||pfx==='g2c'){const ep=getEP(pfx);Object.entries(ep).forEach(([k,v])=>{if(v!==undefined)fd.append(k,v);});}
  const EP={c2g:'cart2geo/batch',g2c:'geo2cart/batch',bd:'bearing/batch',se:'spherical/batch',utm:'utm/batch'};
  try{
    const res=await fetch(`/api/${EP[pfx]}`,{method:'POST',body:fd});
    const json=await res.json();
    if(!json.ok)throw new Error(json.error||'API error');
    json.data.forEach(r=>{
      const e={nm:r.name,done:!r.error,res:r.error?null:r,err:r.error||null};
      if(pfx==='c2g'){Object.assign(e,{X:r.input?.X,Y:r.input?.Y,Z:r.input?.Z,ep:getEP(pfx)});STORE_c2g.push(e);}
      else if(pfx==='g2c'){e.coords=r.input;e.ep=getEP(pfx);STORE_g2c.push(e);}
      else if(pfx==='bd'){Object.assign(e,r.input);STORE_bd.push(e);}
      else if(pfx==='se'){Object.assign(e,r.input);STORE_se.push(e);}
      else if(pfx==='utm'){Object.assign(e,r.input);STORE_utm.push(e);}
    });
    const st=document.getElementById(`${pfx}-fst`);
    const ok=json.data.filter(r=>!r.error).length,sk=json.data.filter(r=>r.error).length;
    if(st){st.textContent=`✓  ${ok} imported${sk?`  (${sk} errors)`:''}`; st.classList.add('show');}
    _fdata[pfx]=null;
    if(pfx==='c2g'||pfx==='g2c')renderPtList(pfx,pfx==='c2g'?STORE_c2g:STORE_g2c);
    else renderGenList(pfx,pfx==='bd'?STORE_bd:pfx==='se'?STORE_se:STORE_utm);
    jumpPts(pfx);
    if(pfx==='c2g')batchConvert_c2g();
    else if(pfx==='g2c')batchConvert_g2c();
    else if(pfx==='bd')batchCalcBD();
    else if(pfx==='se')batchCalcSE();
    else if(pfx==='utm')batchCalcUTM();
  }catch(e){showErr(`${pfx}-ferr`,e.message);}
}

// ── CSV Export ────────────────────────────────────────────────────────────────
function exportLastCSV(){ exportCSV(_lastMod); }
function mapResultPts(){
  clearMarkers();
  _lastResults.filter(r=>r._lat!=null).forEach(r=>{
    addMarker(r._lat,r._lon,`<b>${r._nm||r.name}</b><br>φ=${r._lat?.toFixed(5)}°<br>λ=${r._lon?.toFixed(5)}°`,false);
  });
  if(_lastResults.filter(r=>r._lat!=null).length>1){
    const bounds=_lastResults.filter(r=>r._lat!=null).map(r=>[r._lat,r._lon]);
    map.fitBounds(bounds,{padding:[30,30]});
  }
}

function exportCSV(pfx){
  const dcsv=o=>o?`${o.D}d${o.M}m${(+o.S).toFixed(5)}s`:'';
  function ddms(v,p,n){const a=Math.abs(v),D=Math.floor(a),M=Math.floor((a-D)*60),S=(a-D-M/60)*3600;return`${D}d${M}m${S.toFixed(5)}s_${v>=0?p:n}`;}
  let csv='',fn=`GeoSuite_${pfx}_export.csv`;
  if(pfx==='c2g'){
    if(!STORE_c2g.length)return alert('No data.');
    csv='Name,X_m,Y_m,Z_m,Ellipsoid,Lat_deg,Lon_deg,Lat_DMS,Lon_DMS,H_m,Quality,RMSE_m\n';
    STORE_c2g.forEach(p=>{const r=p.res;csv+=`${p.nm},${p.X},${p.Y},${p.Z},${p.ep?.ellipsoid||''},${r?r.lat.toFixed(9):''},${r?r.lon.toFixed(9):''},${r?ddms(r.lat,'N','S'):''},${r?ddms(r.lon,'E','W'):''},${r?r.h.toFixed(4):''},${r?.quality||''},${r?r.rmse.toExponential(4):''}\n`;});
  }else if(pfx==='g2c'){
    if(!STORE_g2c.length)return alert('No data.');
    csv='Name,Lat,Lon,H_m,Ellipsoid,X_m,Y_m,Z_m\n';
    STORE_g2c.forEach(p=>{const r=p.res,c=p.coords||{};csv+=`${p.nm},${c.lat||''},${c.lon||''},${c.h||0},${p.ep?.ellipsoid||''},${r?r.X.toFixed(4):''},${r?r.Y.toFixed(4):''},${r?r.Z.toFixed(4):''}\n`;});
  }else if(pfx==='bd'){
    if(!STORE_bd.length)return alert('No data.');
    csv='Name,N1_m,E1_m,N2_m,E2_m,dN_m,dE_m,Distance_m,WCB_deg,WCB_DMS\n';
    STORE_bd.forEach(p=>{const r=p.res,b=r?.bearingDMS;csv+=`${p.nm},${p.N1},${p.E1},${p.N2},${p.E2},${r?r.dN.toFixed(4):''},${r?r.dE.toFixed(4):''},${r?r.dist.toFixed(4):''},${r?r.bearing.toFixed(6):''},${b?dcsv(b):''}\n`;});
  }else if(pfx==='se'){
    if(!STORE_se.length)return alert('No data.');
    csv='Name,A_in,B_in,C_in,wA,wB,wC,sideA_m,R_m,Excess_DMS,A_adj,B_adj,C_adj,SumCheck\n';
    STORE_se.forEach(p=>{const r=p.res;csv+=`${p.nm},${p.AD}d${p.AM}m${p.AS}s,${p.BD}d${p.BM}m${p.BS}s,${p.CD}d${p.CM}m${p.CS}s,${p.wA},${p.wB},${p.wC},${p.a||p.sideA},${p.R},${r?dcsv(r.excessDMS):''},${r?dcsv(r.A_adjDMS):''},${r?dcsv(r.B_adjDMS):''},${r?dcsv(r.C_adjDMS):''},${r?r.sumAfter.toFixed(9):''}\n`;});
  }else if(pfx==='utm'){
    if(!STORE_utm.length)return alert('No data.');
    csv='Name,N1,E1,Zone1,N2,E2,Zone2,Distance_m,WCB_deg,WCB_DMS,ZoneDiff,CrossHemi\n';
    STORE_utm.forEach(p=>{const r=p.res,b=r?.bearingDMS;csv+=`${p.nm},${p.N1},${p.E1},${p.Z1}${p.H1},${p.N2},${p.E2},${p.Z2}${p.H2},${r?r.dist.toFixed(3):''},${r?r.bearing.toFixed(6):''},${b?dcsv(b):''},${r?.zoneDiff||''},${r?.crossHemi||''}\n`;});
  }else return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
  a.download=fn; a.click();
}

// ── Map ───────────────────────────────────────────────────────────────────────
let map, _markers=[];
let _mapOpen=false;

function initMap(){
  map = L.map('map', {
    worldCopyJump: true,
    center: [20, 0],
    zoom: 2
  });

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OSM &copy; CartoDB',
    maxZoom: 19
  }).addTo(map);

  setTimeout(() => { map.invalidateSize(); }, 500);
}

function toggleMap(){
  _mapOpen=!_mapOpen;
  const pane=document.getElementById('map-pane');
  const btn=document.getElementById('mapToggleBtn');
  pane.classList.toggle('open',_mapOpen);
  btn.textContent='';
  const svg=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>`;
  btn.innerHTML=svg+(_mapOpen?' Hide Map':' Show Map');
  if(_mapOpen) setTimeout(()=>map&&map.invalidateSize(),360);
}

function mkIcon(col='#f59e0b'){
  return L.divIcon({html:`<div style="width:12px;height:12px;background:${col};border:2px solid rgba(255,255,255,.9);border-radius:50%;box-shadow:0 0 10px ${col}90"></div>`,className:'',iconSize:[12,12],iconAnchor:[6,6],popupAnchor:[0,-10]});
}
function clearMarkers(){_markers.forEach(m=>map.removeLayer(m));_markers=[];setMapInfo('Markers cleared');}

function addMarker(lat, lon, popup, fly=true, col='#f59e0b'){
  if(!_mapOpen) toggleMap();

  setTimeout(() => {
    map.invalidateSize();
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lon);
    if (isNaN(latitude) || isNaN(longitude)) return;

    const m = L.marker([latitude, longitude], {icon: mkIcon(col)}).addTo(map);
    m.bindPopup(`<div style="font-family:Arial, sans-serif; font-size:12px; line-height:1.8">${popup}</div>`, {maxWidth:240}).openPopup();
    _markers.push(m);

    if(fly) map.flyTo([latitude, longitude], 4, {duration: 1.5});
    setMapInfo(`${_markers.length} marker${_markers.length!==1?'s':''} plotted`);
  }, 400); 
}

function setMapInfo(t){const el=document.getElementById('mapInfo');if(el)el.innerHTML=`<strong>MAP VIEW</strong>&nbsp;&nbsp;${t}`;}
function mapAll(pfx){
  clearMarkers();
  const pts=(pfx==='c2g'?STORE_c2g:STORE_g2c).filter(p=>p.done&&p.res?.lat!=null);
  if(!pts.length)return alert('No converted points.');
  pts.forEach(p=>addMarker(p.res.lat,p.res.lon,`<b>${p.nm}</b><br>φ=${p.res.lat.toFixed(5)}°<br>λ=${p.res.lon.toFixed(5)}°`,false,'#06b6d4'));
  if(pts.length>1)map.fitBounds(pts.map(p=>[p.res.lat,p.res.lon]),{padding:[40,40]});
  else map.setView([pts[0].res.lat,pts[0].res.lon],12);
}

// ── Drop zones ────────────────────────────────────────────────────────────────
function setupDrop(pfx){
  const dz=document.getElementById(`${pfx}-dz`); if(!dz)return;
  dz.addEventListener('dragover',e=>{e.preventDefault();dz.classList.add('over');});
  dz.addEventListener('dragleave',()=>dz.classList.remove('over'));
  dz.addEventListener('drop',e=>{
    e.preventDefault();dz.classList.remove('over');
    const f=e.dataTransfer.files[0]; if(!f)return;
    const dt=new DataTransfer();dt.items.add(f);
    const inp=dz.querySelector('input[type=file]');
    if(inp){inp.files=dt.files;fileLoad({target:{files:dt.files}},pfx);}
  });
}

// ── Boot ──────────────────────────────────────────────────────────────────────
window.addEventListener('load',()=>{
  initMap();
  updateEll('c2g'); updateEll('g2c');
  ['c2g','g2c','bd','se','utm'].forEach(setupDrop);
});

Object.assign(window,{
  showMod,setTab,setG2CMode,updateEll,toggleMap,
  convertSingle_c2g,addPt_c2g,batchConvert_c2g,
  convertSingle_g2c,addPt_g2c,batchConvert_g2c,
  calcBD,addPtBD,batchCalcBD,
  calcSE,addPtSE,batchCalcSE,
  calcUTM,addPtUTM,batchCalcUTM,
  delPt,delGen,clearAll,mapAll,clearMarkers,
  fileLoad,fileImport,exportCSV,exportLastCSV,
  clearResults,mapResultPts,
});