// Commons behavior 4


/* GeoGeek V12 Commons: isolated from frames 01/02. World map / solar field / location-only distance. */
(() => {
  'use strict';
  const root = document.querySelector('#frame-03.v12-commons');
  if(!root) return;
  const NS = 'http://www.w3.org/2000/svg';
  const cities = [{"name":"New York","lat":40.7128,"lon":-74.006,"region":"Americas","x":442.59,"y":183.47},{"name":"Boston / Cambridge","lat":42.3601,"lon":-71.0589,"region":"Americas","x":455.04,"y":176.85},{"name":"San Francisco Bay Area","lat":37.7749,"lon":-122.4194,"region":"Americas","x":268.03,"y":195.33},{"name":"Los Angeles","lat":34.0522,"lon":-118.2437,"region":"Americas","x":276.16,"y":210.42},{"name":"Seattle","lat":47.6062,"lon":-122.3321,"region":"Americas","x":291.32,"y":155.91},{"name":"Washington, D.C.","lat":38.9072,"lon":-77.0369,"region":"Americas","x":429.6,"y":190.75},{"name":"Chicago","lat":41.8781,"lon":-87.6298,"region":"Americas","x":397.11,"y":178.78},{"name":"Toronto","lat":43.6532,"lon":-79.3832,"region":"Americas","x":428.36,"y":171.66},{"name":"Vancouver","lat":49.2827,"lon":-123.1207,"region":"Americas","x":293.21,"y":149.29},{"name":"São Paulo","lat":-23.5505,"lon":-46.6333,"region":"Americas","x":527.6,"y":444.24},{"name":"London","lat":51.5074,"lon":-0.1278,"region":"Europe","x":699.58,"y":140.57},{"name":"Paris","lat":48.8566,"lon":2.3522,"region":"Europe","x":707.79,"y":150.97},{"name":"Berlin","lat":52.52,"lon":13.405,"region":"Europe","x":743.26,"y":136.63},{"name":"Munich","lat":48.1351,"lon":11.582,"region":"Europe","x":738.56,"y":153.82},{"name":"Zurich","lat":47.3769,"lon":8.5417,"region":"Europe","x":728.58,"y":156.82},{"name":"Amsterdam","lat":52.3676,"lon":4.9041,"region":"Europe","x":715.84,"y":137.22},{"name":"Stockholm","lat":59.3293,"lon":18.0686,"region":"Europe","x":755.0,"y":110.67},{"name":"Copenhagen","lat":55.6761,"lon":12.5683,"region":"Europe","x":739.53,"y":124.47},{"name":"Oxford","lat":51.752,"lon":-1.2577,"region":"Europe","x":695.92,"y":139.62},{"name":"Cambridge","lat":52.2053,"lon":0.1218,"region":"Europe","x":700.39,"y":137.85},{"name":"Tokyo","lat":35.6762,"lon":139.6503,"region":"Asia-Pacific","x":1197.3,"y":203.83},{"name":"Seoul","lat":37.5665,"lon":126.978,"region":"Asia-Pacific","x":1148.48,"y":196.18},{"name":"Beijing","lat":39.9042,"lon":116.4074,"region":"Asia-Pacific","x":1106.58,"y":186.73},{"name":"Shanghai","lat":31.2304,"lon":121.4737,"region":"Asia-Pacific","x":1139.95,"y":221.87},{"name":"Shenzhen","lat":22.5431,"lon":114.0579,"region":"Asia-Pacific","x":1122.47,"y":257.14},{"name":"Hong Kong","lat":22.3193,"lon":114.1694,"region":"Asia-Pacific","x":1123.06,"y":258.05},{"name":"Singapore","lat":1.3521,"lon":103.8198,"region":"Asia-Pacific","x":1093.22,"y":343.16},{"name":"Bengaluru","lat":12.9716,"lon":77.5946,"region":"Asia-Pacific","x":991.73,"y":295.99},{"name":"Sydney","lat":-33.8688,"lon":151.2093,"region":"Asia-Pacific","x":1242.4,"y":486.13},{"name":"Melbourne","lat":-37.8136,"lon":144.9631,"region":"Asia-Pacific","x":1211.43,"y":502.12},{"name":"Wuhan / GeoGeek","lat":30.5928,"lon":114.3055,"region":"Host","x":1114.88,"y":224.46}];
  const host = cities[cities.length-1];
  const regularCities = cities.slice(0,-1);
  const q = s => root.querySelector(s);
  const layer=q('#v12-cities'), shade=q('#v12-night'), route=q('#v12-connection'), tip=q('#v12-tip'), userRoute=q('#v12-user-path'), userMark=q('#v12-user-point');
  const select=q('#v12-city-select');
  const out=q('#v12-city-distance');
  const status=q('#v12-location-status');
  const result=q('#v12-result');
  let active=null;
  let userPos=null;
  if('IntersectionObserver' in window){
    const obs=new IntersectionObserver(entries=>{
      document.documentElement.classList.toggle('v12-commons-visible',entries[0]?.intersectionRatio>0.33);
    },{threshold:[0,.33,.55]});
    obs.observe(root);
  }
  const fmt = (v,digits=0) => Number(v).toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
  const svg=(name,atts,txt)=>{let n=document.createElementNS(NS,name);Object.entries(atts||{}).forEach(([k,v])=>n.setAttribute(k,v));if(txt!=null)n.textContent=txt;return n};
  const rad = deg => deg*Math.PI/180;
  // Exact WGS84 ellipsoidal inverse when GeographicLib is available, otherwise spherical great-circle distance.
  const haversine=(a,b)=>{let p=rad(b.lat-a.lat), l=rad(b.lon-a.lon), h=Math.sin(p/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(l/2)**2;return 6371.0088*2*Math.asin(Math.min(1,Math.sqrt(h)))};
  const distance=(a,b)=>{if(window.geodesic?.Geodesic?.WGS84){try{return window.geodesic.Geodesic.WGS84.Inverse(a.lat,a.lon,b.lat,b.lon).s12/1000}catch(e){}}return haversine(a,b)};
  function analogy(km){
    if(km < 110)return `roughly ${fmt(km/111.2,2)}° of latitude`;
    if(km < 1200)return `roughly ${fmt(km/408,1)} times the ISS’s typical orbital altitude`;
    if(km < 3500)return `roughly ${fmt(km/705,1)} times the nominal orbital altitude of NASA’s Aqua (705 km)`;
    if(km < 8500)return `about ${fmt(km/6371,2)} Earth radii in length`;
    if(km > 19000)return 'almost half of Earth’s equatorial circumference';
    return `about ${fmt(km/40075.017,2)} of Earth’s equatorial circumference`;
  }
  function distanceSentence(km){
    if(km<.0005)return 'We’re at the same point on Earth.';
    const number=km<1?fmt(km,2):fmt(km);
    return `We’re <strong>${number} km</strong> apart — ${analogy(km)}.`;
  }
  const methodSuffix = '';
  function latlon(t){return `${Math.abs(t.lat).toFixed(3)}°${t.lat>=0?'N':'S'} · ${Math.abs(t.lon).toFixed(3)}°${t.lon>=0?'E':'W'}`}
  const markerByName = new Map();
  function focusCity(city){
    active=city;
    markerByName.forEach((el,name)=>el.classList.toggle('is-active',name===city.name));
    if(select.value!==city.name)select.value=city.name;
    if(city.name===host.name){out.textContent='';route.replaceChildren();return;}
    const d=distance(city,host);
    out.textContent=`${fmt(d)} km to Wuhan · ${latlon(city)}`;
    route.replaceChildren();
    if(userPos)return;
    // One restrained line only; no route-network clutter.
    // The selected city is highlighted as a point; do not draw a false straight-line geodesic.
  }
  function hoverCity(city,x,y){
    tip.hidden=false;
    tip.textContent=city.name;
    const map=q('#v12Atlas').getBoundingClientRect();
    const parent=q('.v12-map-frame').getBoundingClientRect();
    tip.style.left=(x/1400*map.width+map.left-parent.left)+'px';
    tip.style.top=(y/708*map.height+map.top-parent.top-20)+'px';
  }
  const labelled=new Set(['New York','San Francisco Bay Area','London','Tokyo','Singapore','Sydney']);
  for(const city of cities){
    const g=svg('g',{class:'v12-marker'+(city===host?' v12-marker--host':''),transform:`translate(${city.x},${city.y})`,role:'button',tabindex:'0','aria-label':`${city.name}. Select city.`});
    const ring=svg('circle',{class:'v12-ring',cx:0,cy:0,r:11});
    const core=svg('circle',{class:'v12-core',cx:0,cy:0,r:4});
    const title=svg('title',{},city.name);
    g.append(ring,core,title);
    if(labelled.has(city.name)||city===host){
      const label=svg('text',{x:city.name==='London'?-11:11,y:city.name==='London'?-12:-9,'text-anchor':city.name==='London'?'end':'start',class:'v12-map-label'+(city===host?' v12-map-label--host':'')},city===host?'WUHAN':city.name==='San Francisco Bay Area'?'SAN FRANCISCO':city.name.split(' / ')[0]);
      g.append(label);
    }
    g.addEventListener('click',()=>focusCity(city));
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();focusCity(city)}});
    g.addEventListener('mouseenter',()=>hoverCity(city,city.x,city.y));
    g.addEventListener('focus',()=>hoverCity(city,city.x,city.y));
    g.addEventListener('mouseleave',()=>tip.hidden=true);
    g.addEventListener('blur',()=>tip.hidden=true);
    layer.append(g);markerByName.set(city.name,g);
  }
  // Grouped index doubles as a keyboard-friendly way to inspect crowded city dots.
  for(const region of ['Americas','Europe','Asia-Pacific']){
    const group=document.createElement('optgroup');group.label=region;
    regularCities.filter(c=>c.region===region).forEach(c=>{const o=document.createElement('option');o.value=c.name;o.textContent=c.name;group.append(o)});
    select.append(group);
  }
  const hostOption=document.createElement('option');hostOption.value=host.name;hostOption.textContent='Wuhan / GeoGeek (reference)';select.append(hostOption);
  select.addEventListener('change',()=>focusCity(cities.find(c=>c.name===select.value)||host));
  focusCity(host);

  function drawUserPosition(pos){
    userRoute.replaceChildren();userMark.replaceChildren();
    const [x,y]=project(pos.lon,pos.lat);
    // Prevent label collisions when the visitor is near a labelled Top 30 city.
    for(const city of cities){
      const label=markerByName.get(city.name)?.querySelector('.v12-map-label');
      if(label) label.style.visibility=Math.hypot(city.x-x,city.y-y)<32?'hidden':'visible';
    }
    // Interpolate the shortest great-circle arc on a sphere; split at the dateline.
    const vec=(c)=>{let a=rad(c.lat),b=rad(c.lon);return [Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)]};
    const a=vec(host),b=vec(pos);
    const omega=Math.acos(Math.max(-1,Math.min(1,a.reduce((v,n,i)=>v+n*b[i],0))));
    const d=[];
    let lastLon=null;
    for(let i=0;i<=80;i++){
      const t=i/80, w=omega<1e-8?0:Math.sin(omega);
      const v=omega<1e-8?a.map((n,j)=>n*(1-t)+b[j]*t):a.map((n,j)=>(Math.sin((1-t)*omega)/w)*n+(Math.sin(t*omega)/w)*b[j]);
      const longitude=Math.atan2(v[1],v[0])*180/Math.PI, latitude=Math.atan2(v[2],Math.hypot(v[0],v[1]))*180/Math.PI;
      const [px,py]=project(longitude,latitude);
      d.push(`${i===0||lastLon!==null&&Math.abs(longitude-lastLon)>180?'M':'L'}${px.toFixed(2)},${py.toFixed(2)}`);
      lastLon=longitude;
    }
    userRoute.append(svg('path',{d:d.join(''),class:'v12-route v12-route--user'}));
    userMark.append(svg('circle',{cx:x,cy:y,r:13,fill:'none',stroke:'#c87b56','stroke-width':1.4,'stroke-opacity':'.6'}));
    userMark.append(svg('circle',{cx:x,cy:y,r:5.2,fill:'#c87b56',stroke:'#fff','stroke-width':2.2}));
    userMark.append(svg('text',{x:x+12,y:y-12,class:'v12-map-label v12-map-label--host'},'YOU'));
  }
  function showPosition(lat,lon,source){
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat>90||lon< -180||lon>180){status.textContent='Use a latitude from −90 to 90 and a longitude from −180 to 180.';status.classList.add('is-error');return}
    userPos={lat,lon};
    const km=distance(userPos,host);
    status.textContent='';status.classList.remove('is-error');
    const label=q('.v12-result-label');label.textContent='DISTANCE / YOUR LOCATION TO WUHAN';
    result.querySelector('p').innerHTML=distanceSentence(km);
    result.querySelector('small').textContent=methodSuffix;
    drawUserPosition(userPos);
    focusCity(host);
  }
  q('#v12-locate').addEventListener('click',()=>{
    if(!navigator.geolocation){status.textContent='Location is unavailable. Use the + control for coordinates.';status.classList.add('is-error');return}
    status.textContent='';status.classList.remove('is-error');
    navigator.geolocation.getCurrentPosition(p=>{
      showPosition(p.coords.latitude,p.coords.longitude,'Browser location');
    },()=>{status.textContent='Location permission was denied. You can enter coordinates with the + control.';status.classList.add('is-error')},{enableHighAccuracy:false,timeout:12000,maximumAge:0});
  });
  const manual=q('#v12-manual-panel');
  q('#v12-manual-toggle').addEventListener('click',()=>{
    manual.hidden=!manual.hidden;
    q('#v12-manual-toggle').setAttribute('aria-expanded',String(!manual.hidden));
    if(!manual.hidden)q('#v12-lat').focus();
  });
  manual.addEventListener('submit',e=>{e.preventDefault();showPosition(Number(q('#v12-lat').value),Number(q('#v12-lon').value),'Manual coordinates');manual.hidden=true;q('#v12-manual-toggle').setAttribute('aria-expanded','false')});

  // Robinson projection in SVG coordinates. The lookup table follows Snyder's Robinson coefficients.
  const ROB_X=[1,.9986,.9954,.99,.9822,.973,.96,.9427,.9216,.8962,.8679,.835,.7986,.7597,.7186,.6732,.6213,.5722,.5322];
  const ROB_Y=[0,.062,.124,.186,.248,.31,.372,.434,.4958,.5571,.6176,.6769,.7346,.7903,.8435,.8936,.9394,.9761,1];
  const extX=16810130.626,lowY=-8625154.67,highY=8343003.65;
  function project(lon,lat){
    const idx=Math.min(17,Math.floor(Math.abs(lat)/5)),t=Math.max(0,Math.min(1,Math.abs(lat)/5-idx));
    const kx=ROB_X[idx]+(ROB_X[idx+1]-ROB_X[idx])*t;
    const ky=ROB_Y[idx]+(ROB_Y[idx+1]-ROB_Y[idx])*t;
    const x=0.8487*6378137*rad(lon)*kx;
    const y=1.3523*6378137*ky*Math.sign(lat);
    return [26+(x+extX)/(2*extX)*1348, 32+(highY-y)/(highY-lowY)*644];
  }
  // NOAA fractional-year equation: current UTC solar declination and equation of time.
  // This is an astronomical approximation, not a satellite observation feed.
  function solarUTC(now){
    const year=now.getUTCFullYear();
    const start=Date.UTC(year,0,1);
    const day=1+Math.floor((Date.UTC(year,now.getUTCMonth(),now.getUTCDate())-start)/86400000);
    const days=(year%4===0 && (year%100!==0||year%400===0))?366:365;
    const minutes=now.getUTCHours()*60+now.getUTCMinutes()+now.getUTCSeconds()/60;
    const gamma=2*Math.PI/days*(day-1+(minutes/60-12)/24);
    const eot=229.18*(.000075+.001868*Math.cos(gamma)-.032077*Math.sin(gamma)-.014615*Math.cos(2*gamma)-.040849*Math.sin(2*gamma));
    const decl=.006918-.399912*Math.cos(gamma)+.070257*Math.sin(gamma)-.006758*Math.cos(2*gamma)+.000907*Math.sin(2*gamma)-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
    let subLon=(720-minutes-eot)/4;
    subLon=((subLon+180)%360+360)%360-180;
    return {decl,subLon:rad(subLon),subLonDeg:subLon, equationOfTime:eot};
  }
  function nightShade(){
    shade.replaceChildren();
    const now=new Date(),sun=solarUTC(now);
    const atlas=q('#v12Atlas');
    atlas.dataset.solarUtc=now.toISOString();
    atlas.dataset.subsolarLatitude=(sun.decl*180/Math.PI).toFixed(4);
    atlas.dataset.subsolarLongitude=sun.subLonDeg.toFixed(4);
    const clock=root.querySelector('#v18-solar-clock');
    if(clock){const utc=now.toISOString().slice(11,16);clock.textContent=`SOLAR / ${utc} UTC`;clock.title=`Computed at ${now.toISOString()} using the NOAA approximate solar model. Updates every minute.`;}
    const delta=Math.abs(sun.decl)<1e-6?(sun.decl>=0?1e-6:-1e-6):sun.decl;
    // For negative solar declination the North Pole lies in the night hemisphere.
    const pole=delta<0?90:-90;
    const boundary=[];
    for(let longitude=-180;longitude<=180;longitude+=.75){
      const t=-Math.cos(sun.decl)*Math.cos(rad(longitude)-sun.subLon)/Math.sin(delta);
      const terminator=Math.atan(t)*180/Math.PI;
      boundary.push(project(longitude,terminator));
    }
    boundary.push(project(180,pole),project(-180,pole));
    const d='M'+boundary.map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join('L')+'Z';
    // The terminator shape follows the existing UTC solar model. Color is editorial only.
    const lineD='M'+boundary.slice(0,-2).map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join('L');
    const point=project((sun.subLon*180/Math.PI+540)%360-180, sun.decl*180/Math.PI);
    const light=document.getElementById('v17-daylight');
    light?.setAttribute('cx',point[0].toFixed(1));
    light?.setAttribute('cy',point[1].toFixed(1));
    shade.append(svg('path',{d,fill:'#020d0b','fill-opacity':'.69',class:'v17-night-fill'}));
    shade.append(svg('path',{d:lineD,fill:'none',stroke:'#d6a07a','stroke-width':'14','stroke-opacity':'.30',filter:'url(#v17-twilight-blur)',class:'v17-twilight'}));
    shade.append(svg('path',{d:lineD,fill:'none',stroke:'#dfb398','stroke-width':'1.8','stroke-opacity':'.40',class:'v17-terminator'}));
  }
  nightShade();setInterval(nightShade,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)nightShade()});window.addEventListener('focus',nightShade);window.addEventListener('pageshow',nightShade);
})();



// Commons behavior 5

/* The fixed scale yields to page text whenever the two rectangles would overlap. */
(() => {
  const scale = document.getElementById('scale');
  if (!scale) return;
  const selectors = [
    '.hero-content', '.profile-content p',
    '#frame-03 .v12-concept', '#frame-03 .v12-reference',
    '#frame-03 .v12-actions', '#frame-03 .v12-result',
    '#frame-03 .v12-city-focus'
  ];
  const items = Array.from(document.querySelectorAll(selectors.join(',')));
  let frame = 0;
  const intersects = (a, b, margin = 8) =>
    a.left < b.right + margin && a.right > b.left - margin &&
    a.top < b.bottom + margin && a.bottom > b.top - margin;
  function update() {
    frame = 0;
    const sr = scale.getBoundingClientRect();
    const isOverText = items.some(node => {
      if (!node.isConnected) return false;
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
      const box = node.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || box.bottom < 0 || box.top > innerHeight) return false;
      return intersects(sr, box);
    });
    // Never hide a keyboard-focused control under a user who is operating it.
    scale.classList.toggle('is-occluded', isOverText && !scale.contains(document.activeElement));
    scale.setAttribute('aria-hidden', String(isOverText && !scale.contains(document.activeElement)));
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  addEventListener('scroll', schedule, {passive:true});
  addEventListener('resize', schedule, {passive:true});
  addEventListener('orientationchange', schedule, {passive:true});
  scale.addEventListener('focusin', schedule);
  scale.addEventListener('focusout', schedule);
  document.fonts?.ready?.then(schedule);
  const res = document.getElementById('v12-result');
  if (res) new MutationObserver(schedule).observe(res, {subtree:true, childList:true, characterData:true});
  requestAnimationFrame(schedule);
})();


// Commons behavior 6

(() => {
  'use strict';
  const root=document.getElementById('frame-03');
  if(!root)return;
  const selector=root.querySelector('#v18-country-select');
  const info=root.querySelector('#v18-country-info');
  const clear=root.querySelector('#v18-country-clear');
  const hits=[...root.querySelectorAll('.v18-country-hit')];
  // Localized country display names derived from CountryInfo (MIT), bundled for offline use.
  const countryDisplayNames={"Afghanistan":"Afghanistan, افغانستان","Albania":"Albania, Shqipëria","Algeria":"Algeria, الجزائر","Angola":"Angola","Antarctica":"Antarctica","Argentina":"Argentina","Armenia":"Armenia, Հայաստան","Australia":"Australia","Austria":"Austria, Österreich","Azerbaijan":"Azerbaijan, Azərbaycan","Bahamas":"Bahamas","Bangladesh":"Bangladesh, বাংলাদেশ","Belarus":"Belarus, Белару́сь","Belgium":"Belgium, België","Belize":"Belize","Benin":"Benin, Bénin","Bhutan":"Bhutan, འབྲུག་ཡུལ་","Bolivia":"Bolivia","Bosnia and Herz.":"Bosnia and Herzegovina, Bosna i Hercegovina","Botswana":"Botswana","Brazil":"Brazil, Brasil","Brunei":"Brunei","Bulgaria":"Bulgaria, България","Burkina Faso":"Burkina Faso","Burundi":"Burundi","Cambodia":"Cambodia, កម្ពុជា","Cameroon":"Cameroon","Canada":"Canada","Central African Rep.":"Central African Republic, République centrafricaine","Chad":"Chad, Tchad","Chile":"Chile","China":"China, 中国","Colombia":"Colombia","Congo":"Republic of the Congo, République du Congo","Costa Rica":"Costa Rica","Croatia":"Croatia, Hrvatska","Cuba":"Cuba","Cyprus":"Cyprus, Κύπρος","Czechia":"Czechia, Česko","Côte d'Ivoire":"Côte d'Ivoire","Dem. Rep. Congo":"DR Congo, République démocratique du Congo","Denmark":"Denmark, Danmark","Djibouti":"Djibouti","Dominican Rep.":"Dominican Republic, República Dominicana","Ecuador":"Ecuador","Egypt":"Egypt, مصر","El Salvador":"El Salvador","Eq. Guinea":"Equatorial Guinea, Guinea Ecuatorial","Eritrea":"Eritrea, ኤርትራ","Estonia":"Estonia, Eesti","Ethiopia":"Ethiopia, ኢትዮጵያ","Falkland Is.":"Falkland Islands","Fiji":"Fiji","Finland":"Finland, Suomi","Fr. S. Antarctic Lands":"French Southern and Antarctic Lands, Terres australes et antarctiques françaises","France":"France","Gabon":"Gabon","Gambia":"The Gambia, Gambia","Georgia":"Georgia, საქართველო","Germany":"Germany, Deutschland","Ghana":"Ghana","Greece":"Greece, Ελλάδα","Greenland":"Greenland, Kalaallit Nunaat","Guatemala":"Guatemala","Guinea":"Guinea, Guinée","Guinea-Bissau":"Guinea-Bissau, Guiné-Bissau","Guyana":"Guyana","Haiti":"Haiti, Haïti","Honduras":"Honduras","Hungary":"Hungary, Magyarország","Iceland":"Iceland, Ísland","India":"India, भारत","Indonesia":"Indonesia","Iran":"Iran, ایران","Iraq":"Iraq, العراق","Ireland":"Ireland, Éire","Israel":"Israel, יִשְׂרָאֵל","Italy":"Italy, Italia","Jamaica":"Jamaica","Japan":"Japan, 日本","Jordan":"Jordan, الأردن","Kazakhstan":"Kazakhstan, Қазақстан","Kenya":"Kenya","Kosovo":"Kosovo, Kosovë","Kuwait":"Kuwait, الكويت","Kyrgyzstan":"Kyrgyzstan, Кыргызстан","Laos":"Laos, ລາວ","Latvia":"Latvia, Latvija","Lebanon":"Lebanon, لبنان","Lesotho":"Lesotho","Liberia":"Liberia","Libya":"Libya, ليبيا","Lithuania":"Lithuania, Lietuva","Luxembourg":"Luxembourg","Macedonia":"North Macedonia, Северна Македонија","Madagascar":"Madagascar, Madagasikara","Malawi":"Malawi","Malaysia":"Malaysia","Mali":"Mali","Mauritania":"Mauritania, موريتانيا","Mexico":"Mexico, México","Moldova":"Moldova","Mongolia":"Mongolia, Монгол улс","Montenegro":"Montenegro, Crna Gora","Morocco":"Morocco, المغرب","Mozambique":"Mozambique, Moçambique","Myanmar":"Myanmar, မြန်မာ","N. Cyprus":"Northern Cyprus, Kuzey Kıbrıs","Namibia":"Namibia","Nepal":"Nepal, नेपाल","Netherlands":"Netherlands, Nederland","New Caledonia":"New Caledonia, Nouvelle-Calédonie","New Zealand":"New Zealand","Nicaragua":"Nicaragua","Niger":"Niger","Nigeria":"Nigeria","North Korea":"North Korea, 북한","Norway":"Norway, Norge","Oman":"Oman, عمان","Pakistan":"Pakistan","Palestine":"Palestine, فلسطين","Panama":"Panama, Panamá","Papua New Guinea":"Papua New Guinea, Papua Niugini","Paraguay":"Paraguay","Peru":"Peru, Perú","Philippines":"Philippines, Pilipinas","Poland":"Poland, Polska","Portugal":"Portugal","Puerto Rico":"Puerto Rico","Qatar":"Qatar, قطر","Romania":"Romania, România","Russia":"Russia, Россия","Rwanda":"Rwanda","S. Sudan":"South Sudan","Saudi Arabia":"Saudi Arabia, العربية السعودية","Senegal":"Senegal, Sénégal","Serbia":"Serbia, Srbija","Sierra Leone":"Sierra Leone","Slovakia":"Slovakia, Slovensko","Slovenia":"Slovenia, Slovenija","Solomon Is.":"Solomon Islands","Somalia":"Somalia, Soomaaliya","Somaliland":"Somaliland","South Africa":"South Africa","South Korea":"South Korea, 대한민국","Spain":"Spain, España","Sri Lanka":"Sri Lanka, ශ්‍රී ලංකාව","Sudan":"Sudan, السودان","Suriname":"Suriname","Sweden":"Sweden, Sverige","Switzerland":"Switzerland, Schweiz","Syria":"Syria, سوريا","Taiwan":"Taiwan, 臺灣","Tajikistan":"Tajikistan, Тоҷикистон","Tanzania":"Tanzania","Thailand":"Thailand, ประเทศไทย","Timor-Leste":"Timor-Leste","Togo":"Togo","Trinidad and Tobago":"Trinidad and Tobago","Tunisia":"Tunisia, تونس","Turkey":"Turkey, Türkiye","Turkmenistan":"Turkmenistan, Türkmenistan","Uganda":"Uganda","Ukraine":"Ukraine, Україна","United Arab Emirates":"United Arab Emirates, الإمارات العربية المتحدة","United Kingdom":"United Kingdom","United States of America":"United States","Uruguay":"Uruguay","Uzbekistan":"Uzbekistan, O‘zbekiston","Vanuatu":"Vanuatu","Venezuela":"Venezuela","Vietnam":"Vietnam, Việt Nam","W. Sahara":"Western Sahara, الصحراء الغربية","Yemen":"Yemen, اليَمَن","Zambia":"Zambia","Zimbabwe":"Zimbabwe","eSwatini":"Eswatini, Swaziland"};

  const byName=new Map(hits.map(n=>[n.dataset.country,n]));
  let pinned='',hovered='';
  const countries=[...byName.keys()].sort((a,b)=>a.localeCompare(b,'en'));
  for(const name of countries){const opt=document.createElement('option');opt.value=name;opt.textContent=name;selector.append(opt)}
  function render(){
    const name=hovered||pinned;
    for(const hit of hits){hit.classList.toggle('is-hovered',hit.dataset.country===hovered);hit.classList.toggle('is-selected',hit.dataset.country===pinned)}
    clear.hidden=!pinned;
    info.hidden=!name;
    if(!name){info.textContent='';return;}
    info.textContent=countryDisplayNames[name]||name;
  }
  function setPinned(name){pinned=name||'';hovered='';selector.value=pinned;render()}
  for(const hit of hits){
    const name=hit.dataset.country;
    hit.addEventListener('pointerenter',()=>{hovered=name;render()});
    hit.addEventListener('pointerleave',()=>{hovered='';render()});
    hit.addEventListener('click',()=>setPinned(pinned===name?'':name));
  }
  selector.addEventListener('change',()=>setPinned(selector.value));
  clear.addEventListener('click',()=>setPinned(''));
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&pinned){setPinned('');if(e.target===selector)selector.focus()}});
  render();
  // Hysteresis permits replay when the visitor returns from previous screens.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(([entry])=>{
      if(reduced.matches){root.classList.add('v18-entered');return;}
      if(entry.intersectionRatio>.24)root.classList.add('v18-entered');
      else if(entry.intersectionRatio<.07)root.classList.remove('v18-entered');
    },{threshold:[0,.07,.24,.5]});
    observer.observe(root);
  }else root.classList.add('v18-entered');
  reduced.addEventListener?.('change',()=>{if(reduced.matches)root.classList.add('v18-entered')});
})();

