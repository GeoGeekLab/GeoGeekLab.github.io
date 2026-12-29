import { scenes, flats } from './scenes.js?v=1';
import { transect } from './engine.js?v=1';

const clamp=(x,l,r)=>Math.max(l,Math.min(r,x));
const fmt=(n,d=1)=>n.toLocaleString('en-US',{maximumFractionDigits:d});
const fields={
  luma:['Luminance','Weighted RGB brightness · 0–255'],
  colour:['Colour match','Pick a sample on the image. Higher scores are closer in RGB.'],
  green:['Excess green','(2G − R − B + 510) / 4 · display RGB only'],
  edge:['Edges','Sobel gradient of luminance · clipped to 255'],
  chroma:['Saturation','HSV saturation × 255']
};
const btn=(id,label,attrs='')=>'<button type="button" id="'+id+'" '+attrs+'>'+label+'</button>';
const slider=(id,label,min,max,step=1)=>`<label class="tr-range">${label}<output id="${id}Out"></output><input id="${id}" type="range" min="${min}" max="${max}" step="${step}"></label>`;
const markup=`
<div id="traceLab" class="figure-workbench figure-layout" data-shell-enhanced="1">
  <section class="figure-stage" aria-label="Image workspace">
    <div class="tr-tools">
      <div class="tr-row" id="trTools" aria-label="Image tools" role="group">
        ${btn('pan','Probe','data-tool="pan"')}${btn('roi','Box','data-tool="box" title="Drag an analysis box"')}
        ${btn('line','Profile','data-tool="line"')}${btn('pick','Pick RGB','data-tool="pick"')}
      </div>
      <div class="tr-row" id="fwViews" aria-label="Display" role="group">
        ${['compare','overlay','trace','mask'].map(v=>btn('view-'+v,v,'data-view="'+v+'"')).join('')}
      </div>
    </div>
    <div id="fwViewport">
      <div id="fwFrame" tabindex="0" aria-label="Image. Arrow keys move the probe. Enter sets a point for the active tool.">
        <canvas id="fwCanvas" class="figure-canvas" aria-label="Input raster"></canvas>
        <canvas id="trRender" aria-label="Extracted shapes"></canvas>
        <svg id="fwSvg" aria-hidden="true" preserveAspectRatio="none">
          <rect id="trBox"/><line id="trLine"/><circle id="trA"/><circle id="trB"/><text id="trLabelA">A</text><text id="trLabelB">B</text><circle id="trPoint"/>
        </svg>
        <div id="fwDivider"><b>↔</b></div>
      </div>
      <div id="trZoom" class="tr-row">${btn('minus','−','aria-label="Zoom out"')}${btn('fit','100%','title="Fit image"')}${btn('plus','+','aria-label="Zoom in"')}</div>
      <span id="trBadge"></span>
    </div>
    <div class="tr-read"><span id="fwRead"></span>${btn('trClear','Full extent')}</div>
    <div id="trPlot">
      <div class="tr-caption"><b>A — B &nbsp; / &nbsp; PROFILE</b><span id="trDist"></span>${btn('profileCsv','CSV ↓','aria-label="Download profile CSV"')}</div>
      <div class="tr-chart">
        <div aria-hidden="true"><span>255</span><span>0</span></div>
        <canvas id="trGraph" aria-label="Field values along A to B"></canvas>
      </div>
    </div>
  </section>
  <aside class="figure-control" aria-label="Trace controls">
    <div class="tr-source">
      <div class="tr-caption"><b>01 &nbsp; / &nbsp; SOURCE</b>${btn('openImage','Open image ↗')}<input type="file" accept="image/jpeg,image/png,image/webp" id="fwFile" hidden></div>
      <select id="fwScene" aria-label="Image source">${scenes.map(s=>'<option value="'+s.id+'">'+s.title+'</option>').join('')}<option hidden value="local">Local image</option></select>
      <div class="tr-caption"><span id="fwSize"></span><a id="fwSource" target="_blank" rel="noreferrer">Credit ↗</a></div>
      <div id="trStatus" role="status"></div>
    </div>
    <div class="tr-row" id="trTabs" role="group" aria-label="Analysis pages">
      ${btn('extractTab','Extract','data-page="extract"')}${btn('regionTab','Regions','data-page="regions"')}${btn('saveTab','Export ↓','data-page="export"')}
    </div>
    <div id="trPages">
      <p id="trProvenance"></p>
      <section data-panel="extract">
        <div class="tr-caption"><b>02 &nbsp; / &nbsp; FIELD</b>${btn('fwReset','Reset')}</div>
        <div class="tr-field"><select id="fwFields" aria-label="Scalar field">${Object.entries(fields).map(([id,[title]])=>'<option value="'+id+'">'+title+'</option>').join('')}</select>
          <select id="side" aria-label="Selected pixels"><option value="high">≥ Cut</option><option value="low">&lt; Cut</option></select></div>
        <p id="trFormula"></p>
        <div class="tr-caption"><label for="fwThreshold">Threshold &nbsp; <output id="fwThresholdOut"></output></label>${btn('fwAuto','Auto · Otsu')}</div>
        <canvas id="fwHist" width="512" height="100" aria-label="Histogram, amber line marks the threshold"></canvas>
        <input type="range" id="fwThreshold" min="0" max="255" step="1" aria-label="Threshold">
        <div class="tr-caption"><span id="trStats"></span><span>0 — 255</span></div>
        ${slider('radius','Smooth radius',0,6)}
        ${slider('min','Min. region',1,500)}
        <details id="trLevels"><summary>Contour levels</summary>${slider('fwLevels','Levels',1,9,2)}${slider('fwInterval','Interval',1,50)}
          <p>Extra lines are visual guides. Only the amber threshold determines the mask and statistics.</p>
        </details>
        <label id="fwSplitWrap">Compare split<input id="fwSplit" type="range" min="0" max="100"></label>
      </section>
      <section data-panel="regions" hidden>
        <div class="tr-caption"><b>03 &nbsp; / &nbsp; MEASURE</b>${btn('regionsCsv','CSV ↓')}</div>
        <label class="tr-scale">Metres per original pixel<input type="number" id="scale" min="0" step="any" placeholder="Optional"></label>
        <p>Use only for a uniform, known scale with square pixels. Area and distance are estimates.</p>
        <p id="trExtent"></p>
        <div id="trSelected" hidden>
          <div class="tr-caption"><b id="regionLabel"></b>${btn('trDeselect','Clear')}</div>
          <p id="regionInfo"></p>
          <div class="tr-row" aria-label="Export selected region" role="group">
            ${btn('regionSvg','SVG ↓')}${btn('regionMask','Mask ↓')}${btn('regionCsv','CSV ↓')}
          </div>
        </div>
        <div class="tr-row" id="trPager" hidden>
          ${btn('prevRegions','← Prev')}<span id="trRange"></span>${btn('nextRegions','Next →')}
        </div>
        <div id="trList"></div>
        <p id="trMore"></p>
      </section>
      <section data-panel="export" hidden>
        <div class="tr-caption"><b>04 &nbsp; / &nbsp; EXPORT</b><span>Local only</span></div>
        <div id="trExports">
          ${btn('fwExportSvg','Vector boundaries <b>SVG ↓</b>')}
          ${btn('maskPng','Binary mask <b>PNG ↓</b>')}
          ${btn('fwExportPng','Image + trace <b>PNG ↓</b>')}
          ${btn('saveRegions','Region table <b>CSV ↓</b>')}
          ${btn('saveProfile','A–B profile <b>CSV ↓</b>')}
          ${btn('saveJson','Analysis settings <b>JSON ↓</b>')}
          ${btn('readJson','Restore settings <b>JSON ↑</b>')}
          <input id="jsonFile" type="file" hidden accept=".json,application/json">
        </div>
        <p>These exports cover all kept regions. For one region, select it in Regions. SVG uses original image coordinates. PNG uses the analysis grid. White = kept, black = excluded, transparent = outside the box or no data.</p>
        <p>Restore JSON with the same image open. It contains settings and source information, without image data.</p>
      </section>
      <details id="trHelp"><summary>Method &amp; shortcuts</summary>
        <p>Drop or paste a JPEG, PNG or WebP. Files stay on this device. Online presets fetch public images. Fully transparent pixels are excluded.</p>
        <p>Box restricts statistics and outlines. Profile samples A–B across the whole image. Drag or set two points with arrow keys and Enter. Probe a region to inspect it. Drag in Probe to pan.</p>
        <p>Otsu splits the visible field histogram in the box. Smoothing is a box mean before extraction. Regions share cell edges, not corners. Boundaries follow grid cells and close at the box. Smoothing and minimum size use analysis pixels.</p>
        <p>Origin at top left, x right, y down. The profile uses nearest cells along its main axis. Measures use the original pixel scale. No geographic reference or sensor calibration is inferred.</p>
      </details>
    </div>
    <div class="tr-metrics" aria-live="polite">
      <div>Coverage<strong id="fwCoverage">—</strong></div><div>Regions<strong id="trCount">—</strong></div><div>Area<strong id="trArea">—</strong></div>
    </div>
  </aside>
</div>`;

const style=document.createElement('link');
style.rel='stylesheet';
style.href=new URL('./workbench.css?v=2',import.meta.url).href;
document.head.append(style);

export function mount({stage,signal=new AbortController().signal}){
  if(signal.aborted)return;
  const description=document.getElementById('instrumentDescription');
  if(description)description.textContent='Isolate features, measure connected regions and sample a profile across your image.';
  const conditions=document.getElementById('instrumentConditions');
  if(conditions)conditions.innerHTML='<div><dt>INPUT</dt><dd>RGB · local or preset</dd></div><div><dt>METHOD</dt><dd>Pixel boundaries · 4-neighbour</dd></div><div><dt>OUTPUT</dt><dd>SVG · PNG · CSV · JSON</dd></div><div><dt>LIMIT</dt><dd>Image space · no georeference</dd></div>';
  stage.innerHTML=markup;
  const root=stage.querySelector('#traceLab'), $=id=>root.querySelector('#'+id);
  const canvas=$('fwCanvas'),render=$('trRender'),frame=$('fwFrame'),viewport=$('fwViewport');
  const worker=new Worker(new URL('./worker.js?v=1',import.meta.url),{type:'module'});
  let img,grid,result,samples=[],source,original,sx,sy,settings,active=0,gen=0,seq=0,pending=false;
  const footer=stage.parentElement.querySelector('.instrument-foot');
  const units=document.createElement('span');
  units.id='traceUnits';
  footer?.prepend(units);
  let first=0;
  const pageSize=8;
  let view='compare',tool='pan',page='extract',zoom=1,dx=0,dy=0,split=50,drag,anchor;
  let timer,loading=false,running=false,dirty=false,newImage=false,stopped=false;
  const w=()=>img.width,h=()=>img.height,full=()=>[0,0,w(),h()];
  const defaults=()=>({field:'luma',colour:[80,150,160],side:'high',box:full(),radius:1,min:w()*h()<120?1:12,
    line:[Math.floor(w()*.1),Math.floor(h()*.6),Math.floor(w()*.9),Math.floor(h()*.4)],
    auto:true,cut:128,levels:3,interval:24,scale:0});
  function status(msg,error=false){$('trStatus').textContent=msg;$('trStatus').classList.toggle('warn',error);}
  function pressed(parent,key,value){
    for(const b of $(parent).querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset[key]===value));
  }
  function tab(next){
    page=next;pressed('trTabs','page',page);
    for(const panel of root.querySelectorAll('[data-panel]'))panel.hidden=panel.dataset.panel!==page;
    $('trPages').scrollTop=0;
    if(next==='regions'&&active)$('trSelected').scrollIntoView({block:'nearest'});
  }
  const hint=()=>({pan:'Probe a cell · drag to pan · scroll to zoom',line:'Drag A → B to sample a profile',box:'Drag a box to restrict the analysis',pick:'Select a pixel to match its colour'})[tool];
  function choose(next){
    tool=next;anchor=null;drag=null;frame.dataset.tool=tool;
    pressed('trTools','tool',tool);$('fwRead').textContent=hint();
  }
  function setView(next){
    if(result&&!pending&&!result.paths&&next!=='mask'){status('Reduce detail to enable vector views.',true);return;}
    view=next;pressed('fwViews','view',view);
    $('fwSplitWrap').hidden=$('fwDivider').hidden=view!=='compare';
    $('trBadge').textContent={compare:'RGB   /   TRACE',trace:'BOUNDARIES',overlay:'RGB + TRACE',mask:'KEPT PIXELS'}[view];
    wipe();paint();
  }
  function wipe(){
    $('fwSplit').value=split;
    $('fwDivider').style.left=split+'%';
    render.style.clipPath=view==='compare'?'inset(0 0 0 '+split+'%)':'none';
  }
  function sync(){
    const s=settings;
    $('fwFields').value=s.field; $('side').value=s.side; $('scale').value=s.scale||'';
    $('trFormula').textContent=fields[s.field][1]+(s.field==='colour'?' RGB '+s.colour.join(', '):'');
    $('fwAuto').setAttribute('aria-pressed',String(s.auto));
    for(const [id,k] of Object.entries({fwThreshold:'cut',fwLevels:'levels',fwInterval:'interval',radius:'radius',min:'min'})){
      $(id).value=s[k];
      $(id+'Out').textContent=s[k]+(id==='radius'?' px':id==='min'?' cells':'');
    }
    $('trClear').hidden=s.box.join()===full().join();
  }
  function dispatch(){
    if(running||stopped||!dirty)return;
    running=true;dirty=false;
    worker.postMessage({id:seq,source:newImage?img:null,settings});newImage=false;
  }
  function calculate(){
    first=active=0;$('trSelected').hidden=true;seq++;pending=dirty=true;
    sync();lock();status('Tracing…');clearTimeout(timer);timer=setTimeout(dispatch,45);
  }
  function lock(){
    const busy=pending||loading||!result;
    $('trSelected').inert=$('trPager').inert=$('trList').inert=busy;
    for(const b of root.querySelectorAll('#trExports button,#profileCsv,#regionsCsv'))b.disabled=busy;
    $('fwExportPng').disabled=busy||!result.paths;
    $('fwExportSvg').disabled=busy||result.limited||!result.paths?.size;
    $('regionsCsv').disabled=$('saveRegions').disabled=busy||!result.regions.length;
    root.dataset.busy=String(busy);
  }
  function fail(message){
    pending=running=false;result=grid=null;lock();status(message,true);
  }
  worker.onerror=()=>fail('Analysis could not start. Reopen the instrument.');
  worker.onmessage=({data})=>{
    if(stopped)return;
    running=false;
    if(data.id!==seq){dispatch();return;}
    if(data.error){fail('Analysis failed. Try a smaller image.');return;}
    ({grid,result}=data);settings.cut=result.cut;pending=false;
    sync();lock();
    if(!result.paths)setView('mask');else paint();
    measure();hist();
    if(!loading)status(!result.stats.n?'No valid pixels here. Change the box.':
      result.limited||result.count>30000?'Dense boundaries. Increase smoothing or minimum size, or use fewer levels.':
      result.stats.flat?'Uniform field · no automatic split.':
      !result.count?'Nothing kept. Try a different threshold.':'Drop or paste an image · processed locally',result.limited||!result.count);
  };
  function resize(){
    if(!img)return;
    const W=viewport.clientWidth,H=viewport.clientHeight;
    const fit=Math.min((W-20)/w(),(H-16)/h())*zoom;
    const rw=Math.max(1,fit*w()),rh=Math.max(1,fit*h());
    const limX=Math.max(0,(rw-W)/2),limY=Math.max(0,(rh-H)/2);
    dx=clamp(dx,-limX,limX);dy=clamp(dy,-limY,limY);
    Object.assign(frame.style,{width:rw+'px',height:rh+'px',left:(W-rw)/2+dx+'px',top:(H-rh)/2+dy+'px'});
    $('fit').textContent=Math.round(zoom*100)+'%';
    marks();
  }
  function magnify(factor,x=0,y=0){
    const z=clamp(zoom*factor,1,10);
    dx=x+(dx-x)*z/zoom; dy=y+(dy-y)*z/zoom;zoom=z;resize();
  }
  const attr=(id,obj)=>Object.entries(obj).forEach(([k,v])=>$(id).setAttribute(k,v));
  function marks(box=settings.box,line=settings.line){
    const [x,y,r,b]=box,[ax,ay,bx,by]=line;
    const radius=4*w()/Math.max(1,frame.clientWidth);
    attr('trBox',{x,y,width:r-x,height:b-y,opacity:box.join()===full().join()?0:1});
    attr('trLine',{x1:ax+.5,x2:bx+.5,y1:ay+.5,y2:by+.5});
    attr('trA',{cx:ax+.5,cy:ay+.5,r:radius});
    attr('trB',{cx:bx+.5,cy:by+.5,r:radius});
    attr('trPoint',{r:radius});
    for(const [id,u,v] of [['trLabelA',ax,ay],['trLabelB',bx,by]]){
      attr(id,{x:clamp(u+.5+radius*2,0,w()-radius*3),y:clamp(v+.5-radius*2,radius*3,h()),'font-size':radius*3});
    }
  }
  function mask(ctx,binary,only=0){
    const out=ctx.createImageData(w(),h()),[x,y,r,b]=settings.box;
    for(let j=y;j<b;j++)for(let i=j*w()+x;i<j*w()+r;i++)if(grid.valid[i]){
      const k=i*4, on=only ? result.labels[i]===only : result.labels[i]>0;
      out.data[k]=out.data[k+1]=out.data[k+2]=on?255:0;
      out.data[k+3]=255;
    }
    ctx.putImageData(out,0,0);
    if(!binary){
      ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#223440';
      ctx.fillRect(0,0,w(),h());ctx.globalCompositeOperation='source-over';
    }
  }
  function draw(ctx,mode,selection){
    ctx.clearRect(0,0,w(),h());
    if(mode==='mask'){mask(ctx,false);return;}
    if(mode==='overlay')ctx.drawImage(canvas,0,0);
    ctx.fillStyle=mode==='overlay'?'rgba(4,17,25,.24)':'#06131d';ctx.fillRect(0,0,w(),h());
    if(!result.paths){mask(ctx,false);return;}
    ctx.lineJoin='round';
    ctx.lineWidth=Math.max(.5,w()/1150);
    for(const {d} of result.extra){
      ctx.strokeStyle='rgba(156,207,219,.60)';ctx.stroke(new Path2D(d));
    }
    ctx.lineWidth=Math.max(.65,w()/750);
    for(const [id,d] of result.paths){
      const path=new Path2D(d);
      ctx.fillStyle=selection===id?'rgba(127,225,255,.45)':'rgba(244,188,109,.08)';
      ctx.fill(path,'evenodd');ctx.strokeStyle=selection===id?'#9be9ff':'#ffd18d';ctx.stroke(path);
    }
  }
  function paint(){
    if(!result||pending)return;
    draw(render.getContext('2d'),view,active);
  }
  function hist(){
    const {bins,mean,sd,n}=result.stats;
    $('trStats').textContent=n?'μ '+fmt(mean)+'  ·  σ '+fmt(sd):'No data';
    const ctx=$('fwHist').getContext('2d'),peak=Math.sqrt(Math.max(1,...bins));
    ctx.clearRect(0,0,512,100);
    bins.forEach((num,i)=>{
      const h=Math.sqrt(num)/peak*94;
      ctx.fillStyle=(settings.side==='high'?i>=settings.cut:i<settings.cut)?'#8cc7db':'#3f5b6a';
      ctx.fillRect(i*2,100-h,2,h);
    });
    ctx.fillStyle='#ffcd85';ctx.fillRect(settings.cut*2,0,2,100);
  }
  function area(n){
    const scale=settings.scale||1;
    const a=n*sx*sy*scale**2;
    if(settings.scale&&a>=1e6)return fmt(a/1e6,3)+' km²';
    return (a&&a<.01?a.toPrecision(3):fmt(a,2))+(settings.scale?' m²':' px²');
  }
  function measure(){
    if(!result||pending)return;
    const {pixels,count,stats,labels}=result;
    $('fwCoverage').textContent=stats.n?fmt(pixels/stats.n*100,2)+'%':'—';
    $('trCount').textContent=fmt(count);$('trArea').textContent=area(pixels);
    const [x,y,r,b]=settings.box;
    $('trExtent').textContent=fmt(pixels)+' of '+fmt(stats.n)+' valid cells · box '+(r-x)+' × '+(b-y)+' · largest first';
    units.textContent=settings.scale?'INPUT SCALE / '+settings.scale+' m per source px':'IMAGE SPACE / UNCALIBRATED';
    const info=conditions?.querySelector('dd');
    if(info)info.textContent=source.id==='local'?'Local · '+source.width+' × '+source.height:source.name;
    regionList();
    samples=transect(img,grid.values,grid.valid,labels,settings.line,sx,sy);
    profileLabel();graph();
  }
  function regionList(){
    const {count,regions,paths}=result;
    const current=regions.find(r=>r.id===active);
    $('trSelected').hidden=!current;
    if(current){
      $('regionLabel').textContent='REGION '+active+'  /  '+area(current.pixels);
      $('regionInfo').textContent='Centre ('+fmt(current.x*sx)+', '+fmt(current.y*sy)+') px · mean '+fmt(current.mean);
      $('regionSvg').disabled=!paths?.has(active);
    }
    $('trPager').hidden=regions.length<=pageSize;
    $('prevRegions').disabled=first===0;
    $('nextRegions').disabled=first+pageSize>=count;
    $('trRange').textContent=(first+1)+'–'+Math.min(first+pageSize,count)+' of '+count;
    const list=$('trList');list.replaceChildren();
    for(const row of regions.slice(first,first+pageSize)){
      const b=document.createElement('button');b.type='button';b.dataset.region=row.id;
      for(const v of ['#'+row.id,area(row.pixels),'μ '+fmt(row.mean)]){
        const label=document.createElement('span');label.textContent=v;b.appendChild(label);
      }
      b.setAttribute('aria-pressed',String(active===row.id));list.appendChild(b);
    }
    $('trMore').textContent=count>30000?'Region table exceeds 30,000 rows. Filter small regions.':
      !count?'No regions. Adjust the cut.':'Select a region on the image or in the list to export it separately.';
  }
  function turnPage(delta){
    if(!result||pending||loading)return;
    first+=delta*pageSize;regionList();
  }
  $('prevRegions').onclick=()=>turnPage(-1);
  $('nextRegions').onclick=()=>turnPage(1);
  $('trDeselect').onclick=()=>selectRegion(active);
  const distance=d=>fmt(d*(settings.scale||1),2)+(settings.scale?' m':' px');
  function profileLabel(p){
    if(!samples.length)return;
    $('trDist').textContent=p?'A + '+distance(p.d)+' · '+(p.v===null?'No data':'F '+p.v):
      distance(samples.at(-1).d)+' · '+samples.length+' samples';
  }
  function graph(index=-1){
    const g=$('trGraph'),W=g.width=Math.max(100,g.clientWidth*2),H=g.height=Math.max(48,g.clientHeight*2);
    if(!samples.length)return;
    const c=g.getContext('2d'),px=i=>i*(W-2)/Math.max(1,samples.length-1)+1,py=v=>4+(255-v)*(H-8)/255;
    c.fillStyle='#253c48';
    for(let j=0;j<9;j++)c.fillRect(j*(W-1)/8,0,1,H);
    for(let j=0;j<3;j++)c.fillRect(0,py(j*127.5),W,1);
    c.strokeStyle='#e5b06e';c.lineWidth=2;c.setLineDash([7,6]);
    c.beginPath();c.moveTo(0,py(settings.cut));c.lineTo(W,py(settings.cut));c.stroke();
    c.strokeStyle='#99daee';c.setLineDash([]);c.lineWidth=2.7;c.beginPath();
    let gap=true;
    samples.forEach(({v},i)=>{
      if(v===null){gap=true;return;}
      if(gap)c.moveTo(px(i),py(v));else c.lineTo(px(i),py(v));gap=false;
    });
    c.stroke();
    if(index>=0){c.fillStyle='#fff';c.fillRect(px(index),0,2,H);}
  }
  function selectRegion(id){
    if(!result||pending||loading)return;
    active=active===id?0:id;
    if(active){
      const rank=result.regions.findIndex(row=>row.id===active);
      first=rank<0?0:Math.floor(rank/pageSize)*pageSize;
    }
    if(view!=='overlay')setView('overlay');else paint();
    regionList();
    $('trPages').scrollTop=0;
    if(active&&page==='regions'&&$('trSelected').offsetParent){
      $('trSelected').scrollIntoView({block:'nearest'});
    }
  }
  $('trList').onclick=e=>{
    const id=Number(e.target.closest('button')?.dataset.region);if(id&&!pending)selectRegion(id);
  };
  const point=e=>{
    const r=frame.getBoundingClientRect();
    return [clamp(Math.floor((e.clientX-r.left)*w()/r.width),0,w()-1),clamp(Math.floor((e.clientY-r.top)*h()/r.height),0,h()-1)];
  };
  let cursor=[0,0];
  function probe([x,y]){
    if(!result||pending)return;
    cursor=[x,y];const i=y*w()+x;
    const rgb=img.data.slice(i*4,i*4+3),id=result.labels[i];
    $('fwRead').textContent='X '+fmt((x+.5)*sx)+'  Y '+fmt((y+.5)*sy)+'   ·   '+(grid.valid[i]?'RGB '+rgb.join(' ')+'   ·   F '+grid.values[i]+(id?'  /  #'+id:''):'NO DATA');
    attr('trPoint',{cx:x+.5,cy:y+.5,opacity:1});
  }
  function leave(){
    attr('trPoint',{opacity:0});$('fwRead').textContent=hint();
  }
  $('trGraph').onpointermove=e=>{
    if(!samples.length||pending)return;
    const r=$('trGraph').getBoundingClientRect();
    const i=clamp(Math.round((e.clientX-r.left)/r.width*(samples.length-1)),0,samples.length-1),p=samples[i];
    probe([Math.floor(p.x/sx),Math.floor(p.y/sy)]);profileLabel(p);graph(i);
  };
  $('trGraph').onpointerleave=()=>{leave();profileLabel();graph();};
  function boxFor([x,y],[a,b]){
    return [Math.min(x,a),Math.min(y,b),Math.max(x,a)+1,Math.max(y,b)+1];
  }
  function commit(a,b){
    const i=b[1]*w()+b[0];
    if(tool==='pick'){
      if(!img.data[i*4+3]){status('Pick an opaque pixel.',true);return;}
      Object.assign(settings,{field:'colour',colour:Array.from(img.data.slice(i*4,i*4+3)),side:'high',cut:226,auto:false});
      tab('extract');choose('pan');setView('overlay');calculate();
    }else if(tool==='line'){
      settings.line=[...a,...b];marks();measure();choose('pan');
    }else if(tool==='box'){
      settings.box=boxFor(a,b);marks();calculate();choose('pan');
    }else if(result&&!pending&&result.labels[i]){selectRegion(result.labels[i]);tab('regions');}
  }
  frame.onpointerdown=e=>{
    if(!img||drag||e.button!==0)return;
    e.preventDefault();frame.focus({preventScroll:true});
    drag={id:e.pointerId,p:point(e),x:e.clientX,y:e.clientY,dx,dy,wipe:$('fwDivider').contains(e.target)};
    frame.setPointerCapture(e.pointerId);
  };
  frame.onpointermove=e=>{
    if(!img)return;
    if(!drag){probe(point(e));return;}
    if(e.pointerId!==drag.id)return;
    const p=point(e);
    if(drag.wipe){
      const r=frame.getBoundingClientRect();
      split=clamp(Math.round((e.clientX-r.left)/r.width*100),0,100);wipe();
    }else if(tool==='pan'){
      dx=drag.dx+e.clientX-drag.x;dy=drag.dy+e.clientY-drag.y;resize();
    }else if(tool==='line')marks(settings.box,[...drag.p,...p]);
    else if(tool==='box')marks(boxFor(drag.p,p));
    probe(p);
  };
  frame.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const d=drag;drag=null;
    if(d.wipe)return;
    if(tool!=='pan'||Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)commit(d.p,point(e));
  };
  frame.onpointercancel=()=>{drag=null;marks();};
  frame.onpointerleave=leave;
  frame.onkeydown=e=>{
    if(!img)return;
    let [x,y]=cursor;
    switch(e.key){
      case 'ArrowLeft':x--;break;case 'ArrowRight':x++;break;
      case 'ArrowDown':y++;break;case 'ArrowUp':y--;break;
      case 'Enter':
        if(!anchor&&['box','line'].includes(tool)){anchor=cursor;$('fwRead').textContent='Start set · move to end and press Enter';}
        else {commit(anchor||cursor,cursor);anchor=null;}
        e.preventDefault();return;
      default:return;
    }
    e.preventDefault();probe([clamp(x,0,w()-1),clamp(y,0,h()-1)]);
  };
  frame.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();const r=viewport.getBoundingClientRect();
    magnify(e.deltaY<0?1.2:1/1.2,e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
  },{passive:false});
  $('minus').onclick=()=>magnify(1/1.4);
  $('plus').onclick=()=>magnify(1.4);
  $('fit').onclick=()=>magnify(.01);
  $('fwSplit').oninput=e=>{split=+e.target.value;wipe();};
  $('trClear').onclick=()=>{settings.box=full();marks();calculate();};
  $('fwAuto').onclick=()=>{settings.auto=true;calculate();};
  $('fwFields').onchange=e=>{
    settings.field=e.target.value;settings.auto=true;calculate();
    choose(settings.field==='colour'?'pick':'pan');
  };
  $('side').onchange=e=>{settings.side=e.target.value;calculate();};
  $('scale').onchange=e=>{
    const s=e.target.valueAsNumber;
    settings.scale=s>=1e-8&&s<=1e8?s:0;
    if(e.target.value&&!settings.scale)status('Enter a positive scale between 10⁻⁸ and 10⁸.',true);
    e.target.value=settings.scale||'';measure();
  };
  for(const [id,key] of Object.entries({fwThreshold:'cut',fwLevels:'levels',fwInterval:'interval',radius:'radius',min:'min'})){
    $(id).oninput=e=>{settings[key]=+e.target.value;if(key==='cut')settings.auto=false;calculate();};
  }
  $('fwHist').onclick=e=>{
    const r=e.currentTarget.getBoundingClientRect();
    settings.cut=clamp(Math.floor((e.clientX-r.left)/r.width*256),0,255);settings.auto=false;calculate();
  };
  $('fwViews').onclick=e=>{if(e.target.dataset.view)setView(e.target.dataset.view);};
  $('trTools').onclick=e=>{if(e.target.dataset.tool)choose(e.target.dataset.tool);};
  $('trTabs').onclick=e=>{if(e.target.dataset.page)tab(e.target.dataset.page);};
  function reset(){
    settings=defaults();cursor=[Math.floor(w()/2),Math.floor(h()/2)];
    zoom=1;dx=dy=0;split=50;choose('pan');leave();resize();tab('extract');calculate();setView('compare');
  }
  $('fwReset').onclick=reset;
  function accept(image,name,id,W=image.width,H=image.height){
    loading=false;source={name,id,width:W,height:H};
    img=image;sx=W/w();sy=H/h();samples=[];grid=result=null;newImage=true;
    for(const c of [canvas,render]){c.width=w();c.height=h();}
    canvas.getContext('2d').putImageData(image,0,0);
    attr('fwSvg',{viewBox:'0 0 '+w()+' '+h()});
    $('fwScene').value=id;$('fwScene').lastElementChild.textContent=id==='local'?name:'Local image';
    const scene=scenes.find(s=>s.id===id);
    $('fwSource').hidden=!scene?.page;
    if(scene?.page)$('fwSource').href=scene.page;
    $('fwScene').title=scene?.description||name;
    $('trProvenance').textContent=(scene?.description||'Local raster · '+name)+' Use image coordinates unless a uniform pixel scale is known.';
    $('fwSize').textContent=W+' × '+H+(sx!==1||sy!==1?' → '+w()+' × '+h():' px');
    reset();
  }
  let controller;
  async function open(file,id='local'){
    const ticket=++gen;
    controller?.abort();controller=new AbortController();
    if(id==='delta'){accept(flats(),scenes[0].title,id);return;}
    const scene=scenes.find(s=>s.id===id);
    loading=true;lock();status(scene?'Loading public preset…':'Decoding local image…');
    let bitmap;
    try{
      if(scene){
        const res=await fetch(scene.src,{signal:controller.signal,referrerPolicy:'no-referrer'});
        if(!res.ok)throw Error();
        file=await res.blob();
      }
      if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>40*1024*1024)throw Error();
      bitmap=await createImageBitmap(file);
      if(stopped||ticket!==gen)return;
      const W=bitmap.width,H=bitmap.height;
      const ratio=Math.min(1,2048/Math.max(W,H),Math.sqrt(1600000/(W*H)));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(W*ratio));c.height=Math.max(1,Math.round(H*ratio));
      const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0,c.width,c.height);
      accept(ctx.getImageData(0,0,c.width,c.height),scene?.title||file.name||'Clipboard',id,W,H);
    }catch{
      if(ticket!==gen||stopped)return;
      loading=false;lock();$('fwScene').value=source.id;
      status(scene?'Preset unavailable. Check the connection or open a local image.':'Cannot read file. Use JPEG, PNG or WebP up to 40 MB.',true);
    }finally{bitmap?.close();}
  }
  $('fwScene').onchange=e=>open(null,e.target.value);
  $('openImage').onclick=()=>$('fwFile').click();
  $('fwFile').onchange=e=>{if(e.target.files[0])open(e.target.files[0]);e.target.value='';};
  root.ondragover=e=>e.preventDefault();
  root.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files[0])open(e.dataTransfer.files[0]);};
  const paste=e=>{if(e.clipboardData?.files[0]){e.preventDefault();open(e.clipboardData.files[0]);}};
  document.addEventListener('paste',paste,{signal});

  // The pixel checksum detects accidental image mismatches; the file name can change.
  function signature(){
    let n=0;for(const v of img.data)n=(Math.imul(n,31)+v)>>>0;
    return [source.width,source.height,w(),h(),n].join('-');
  }
  function manifest(){
    return {version:1,source,grid:[w(),h()],signature:signature(),settings,
      coordinates:'Original pixel corners, top left origin, x right, y down. Settings in grid cells. Scale in metres per original pixel, 0 = unknown.',
      kept:result.pixels,valid:result.stats.n,count:result.count};
  }
  function download(name,content,type){
    if(!content){status('Export failed.',true);return;}
    const a=document.createElement('a');
    a.href=URL.createObjectURL(type?new Blob([content],{type}):content);
    a.download='trace-'+name;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  function exportCsv(name,header,rows){
    const tail=['field','cut','side','metres_per_px','source_width','source_height','grid_width','grid_height'];
    const metadata=[settings.field,result.cut,settings.side,settings.scale||'',source.width,source.height,w(),h()];
    const content=[header.concat(tail),...rows.map(row=>row.concat(metadata))].map(row=>row.join(',')).join('\r\n');
    download(name+'.csv',content,'text/csv;charset=utf-8');
  }
  $('saveProfile').onclick=$('profileCsv').onclick=()=>{
    const s=settings.scale;
    exportCsv('profile',['distance_px','distance_m','x_px','y_px','r','g','b','value','region_id'],samples.map(p=>
      [p.d,s?p.d*s:'',p.x,p.y,...(p.v===null?['','','']:p.rgb),p.v,p.id]));
  };
  const filename=(only,kind)=>only?'region-'+only:kind;
  function regionCsv(only=0){
    const s=settings.scale;
    exportCsv(filename(only,'regions'),['region_id','grid_cells','area_px2','area_m2','centroid_x_px','centroid_y_px','mean_value','left_px','top_px','right_px','bottom_px'],
      result.regions.filter(r=>!only||r.id===only).map(r=>[r.id,r.pixels,r.pixels*sx*sy,s?r.pixels*sx*sy*s*s:'',r.x*sx,r.y*sy,r.mean,...r.box.map((v,i)=>v*(i%2?sy:sx))]));
  };
  $('saveRegions').onclick=$('regionsCsv').onclick=()=>regionCsv();
  $('regionCsv').onclick=()=>regionCsv(active);
  function regionSvg(only=0){
    const {width,height}=source;
    const data=manifest();
    if(only){
      data.regionId=only;
      data.kept=result.regions.find(row=>row.id===only).pixels;
      data.count=1;
    }
    const paths=only?[[only,result.paths.get(only)]]:[...result.paths];
    const guides=only?[]:result.extra;
    const meta=JSON.stringify(data).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const xml=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
<metadata>${meta}</metadata><g transform="scale(${sx} ${sy})" fill="none" fill-rule="evenodd" stroke-linejoin="round">
<g id="guides" stroke="#568299" stroke-width=".7">${guides.map(l=>'<path data-cut="'+l.cut+'" d="'+l.d+'"/>').join('')}</g>
<g id="regions" data-cut="${result.cut}" stroke="#b25e20" stroke-width="1">${paths.map(([id,d])=>'<path id="region-'+id+'" d="'+d+'"/>').join('')}</g></g></svg>`;
    download(filename(only,'regions')+'.svg',xml,'image/svg+xml');
  };
  $('fwExportSvg').onclick=()=>regionSvg();
  $('regionSvg').onclick=()=>regionSvg(active);
  $('regionMask').onclick=()=>png(true,active);
  function png(binary,only=0){
    const c=document.createElement('canvas');c.width=w();c.height=h();
    const ctx=c.getContext('2d');if(binary)mask(ctx,true,only);else draw(ctx,'overlay',0);
    c.toBlob(blob=>download(binary?filename(only,'mask')+'.png':'overlay.png',blob),'image/png');
  }
  $('fwExportPng').onclick=()=>png(false);
  $('maskPng').onclick=()=>png(true);
  $('saveJson').onclick=()=>download('settings.json',JSON.stringify(manifest(),null,2),'application/json');
  $('readJson').onclick=()=>$('jsonFile').click();
  $('jsonFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      if(file.size>64000)throw Error();
      const data=JSON.parse(await file.text()),s=data.settings;
      if(stopped||loading||pending)return;
      if(data.version!==1||data.signature!==signature()){status('Open the matching image before restoring settings.',true);return;}
      const within=(n,max,min=0)=>Number.isInteger(n)&&n>=min&&n<=max;
      const vector=(a,max)=>Array.isArray(a)&&a.length===max.length&&max.every((v,i)=>within(a[i],v));
      if(!Object.hasOwn(fields,s.field)||typeof s.field!=='string'||!['low','high'].includes(s.side)||
        !vector(s.colour,[255,255,255])||!vector(s.line,[w()-1,h()-1,w()-1,h()-1])||
        !vector(s.box,[w()-1,h()-1,w(),h()])||s.box[0]>=s.box[2]||s.box[1]>=s.box[3]||
        !within(s.min,500,1)||!within(s.cut,255)||!within(s.interval,50,1)||!within(s.radius,6)||
        ![1,3,5,7,9].includes(s.levels)||typeof s.auto!=='boolean'||!Number.isFinite(s.scale)||
        !(s.scale===0||s.scale>=1e-8&&s.scale<=1e8))throw Error();
      settings=Object.fromEntries(Object.keys(defaults()).map(k=>[k,s[k]]));
      choose('pan');marks();tab('extract');calculate();
    }catch{status('Invalid settings. Choose an exported Trace JSON file.',true);}
  };
  const observer=new ResizeObserver(()=>{resize();graph();});
  observer.observe(viewport);observer.observe($('trGraph'));
  function cleanup(){
    if(stopped)return;
    stopped=true;controller?.abort();clearTimeout(timer);worker.terminate();observer.disconnect();
    units.remove();document.removeEventListener('paste',paste);root.remove();
  }
  signal.addEventListener('abort',cleanup,{once:true});
  open(null,'delta');
  return cleanup;
}

(window.GeoGeekInstrumentMounts ??= {}).figure=mount;
window.GeoFigureWorkbench={version:'3',mount,scenes};
