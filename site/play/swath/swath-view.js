(() => {
  'use strict';

  const fmtKm=v=>v>=100?Math.round(v).toLocaleString():v.toFixed(1);
  const fmtM=v=>v>=100?Math.round(v).toLocaleString():v.toFixed(1);
  const fmtRatio=v=>`${v.toFixed(v<.2?3:2)}×`;
  const pct=(before,after)=>((after/before-1)*100);

  function create({shell,content,physics,callbacks}={}) {
    if(!shell?.viewport) throw new Error('SWATH view requires a V2 shell.');
    if(!content||!physics) throw new Error('SWATH view requires content and physics.');

    shell.viewport.innerHTML=`
      <div class="swath-stage">
        <section class="swath-geometry" aria-label="Satellite swath geometry">
          ${window.GeoPlaySwathScene.markup}
          <aside class="swath-metrics" aria-label="Current sensor measurements" aria-live="polite">
            <div><span>SWATH</span><strong data-metric="swath">—</strong><small>km</small></div>
            <div><span>NADIR GSD</span><strong data-metric="gsd">—</strong><small>m</small></div>
            <div><span>EDGE GSD</span><strong data-metric="edge">—</strong><small>m</small></div>
            <div><span>ORBIT PERIOD</span><strong data-metric="period">—</strong><small>min</small></div>
          </aside>

          <div class="swath-scene-heading"><span>CROSS-TRACK VIEW</span><strong><b data-scene="samples"></b> SAMPLES</strong></div>
          <div class="swath-comparison-key" aria-label="Footprint line styles">
            <span><i class="is-current" aria-hidden="true"></i>CURRENT · SOLID</span>
            <span><i class="is-before" aria-hidden="true"></i>PREVIOUS · DASHED</span>
          </div>
          <span class="swath-not-scale">SCHEMATIC · ANGLES &amp; ALTITUDE NOT TO SCALE</span>
        </section>
      </div>`;

    shell.hud.innerHTML=`
      <section class="swath-evidence-heading"><span>MEASUREMENTS</span><strong>SPHERICAL EARTH</strong></section>
      <div class="swath-evidence-metrics-anchor"></div>
      <section class="swath-evidence-trial" aria-live="polite"></section>
      <div class="swath-ruler-anchor"></div>
      <section class="swath-evidence-legend" aria-label="Swath comparison legend">
        <span>MODEL LIMITS</span>
        <p>GSD is ground sample distance, <strong>not optical resolution</strong>. Optics, SNR and MTF are not modeled.</p>
        <p>Surface and cell count are illustrative.</p>
      </section>`;

    // Read the question before its explanation on narrow displays.
    shell.overlay.after(shell.hud);
    const rulerAnchor=shell.hud.querySelector('.swath-ruler-anchor');
    const root=shell.root;
    const svg=root.querySelector('.swath-svg');
    const scene=window.GeoPlaySwathScene.create(svg);
    const geometry=root.querySelector('.swath-geometry');
    const metrics=root.querySelector('.swath-metrics');
    const metricsAnchor=root.querySelector('.swath-evidence-metrics-anchor');
    const trialEvidence=root.querySelector('.swath-evidence-trial');
    const desktopQuery=window.matchMedia?.('(min-width:1024px)');
    function locateMetrics(){
      if(desktopQuery?.matches) metricsAnchor.appendChild(metrics);
      else geometry.appendChild(metrics);
    }
    locateMetrics();
    desktopQuery?.addEventListener?.('change',locateMetrics);

    const baseline=physics.compute(content.FREE_DEFAULT);
    function button(label,onClick,{secondary=false,disabled=false,className=''}={}){
      const node=document.createElement('button');
      node.type='button';
      node.className=`swath-action${secondary?' is-secondary':''}${className?` ${className}`:''}`;
      node.textContent=label;
      node.disabled=disabled;
      node.addEventListener('click',onClick);
      return node;
    }

    function renderGeometry(current,before=null,free=false){
      scene.render(current,before,free);
      root.dataset.compare=before?'on':'off';
      root.dataset.altitude=String(current.config.altitudeKm);
      root.dataset.fov=String(current.config.fovDeg);
      root.dataset.detectorPixels=String(current.config.detectorPixels);
      root.dataset.swathKm=current.swathKm.toFixed(3);
      root.dataset.gsdM=current.nadirGsdM.toFixed(3);

      root.querySelector('[data-metric="swath"]').textContent=fmtKm(current.swathKm);
      root.querySelector('[data-metric="gsd"]').textContent=fmtM(current.nadirGsdM);
      root.querySelector('[data-metric="edge"]').textContent=fmtM(current.edgeGsdM);
      root.querySelector('[data-metric="period"]').textContent=current.orbitalPeriodMin.toFixed(1);
      root.querySelector('[data-scene="samples"]').textContent=current.config.detectorPixels.toLocaleString();

      svg.setAttribute('aria-label',`Satellite at ${current.config.altitudeKm} kilometers with a ${current.config.fovDeg} degree field of view and ${current.config.detectorPixels} cross-track samples. Ground swath is ${fmtKm(current.swathKm)} kilometers. Nadir ground sample distance is ${fmtM(current.nadirGsdM)} meters and edge ground sample distance is ${fmtM(current.edgeGsdM)} meters.`);
    }

    function deltaRow(label,before,after,unit){
      const change=pct(before,after);
      const sign=change>=0?'+':'';
      return `<div><span>${label}</span><strong>${unit==='km'?fmtKm(after):fmtM(after)} ${unit}</strong><small>${sign}${change.toFixed(0)}%</small></div>`;
    }

    function renderGuided(snapshot,comparison){
      // Keep focus and the scroll position when changing a prediction.
      const existing=shell.overlay.querySelector('.swath-choices');
      if(snapshot.phase==='question' && existing && snapshot.selection){
        existing.querySelectorAll('button').forEach((node,i)=>{
          const selected=snapshot.selection===snapshot.experiment.choices[i].id;
          node.setAttribute('aria-pressed',String(selected));
          node.classList.toggle('is-secondary',!selected);
        });
        existing.nextElementSibling.disabled=false;
        return;
      }
      shell.overlay.innerHTML='';
      const exp=snapshot.experiment;
      const panel=document.createElement('section');
      panel.className='swath-panel swath-guided';
      panel.setAttribute('aria-label',`SWATH experiment ${snapshot.index+1} of ${snapshot.total}`);
      const topic=['FIELD OF VIEW','ORBIT HEIGHT','DETECTOR COUNT'][snapshot.index];
      panel.innerHTML=`<span>${exp.index} / 03 &nbsp; · &nbsp; ${topic}</span>`;
      if(snapshot.phase!=='revealed') panel.innerHTML+=`<h2>${exp.title}</h2><p>${exp.question}</p>`;

      if(snapshot.phase==='question'){
        const choices=document.createElement('div');
        choices.className='swath-choices';
        exp.choices.forEach(choice=>{
          const selected=snapshot.selection===choice.id;
          const node=button(choice.label,()=>callbacks.onSelect(choice.id),{secondary:!selected,className:'swath-choice'});
          node.setAttribute('aria-pressed',String(selected));
          choices.appendChild(node);
        });
        panel.appendChild(choices);
        panel.appendChild(button('COMMIT PREDICTION',callbacks.onCommit,{disabled:!snapshot.selection}));
      }else if(snapshot.phase==='committed'){
        const choice=exp.choices.find(item=>item.id===snapshot.selection);
        panel.innerHTML+=`<div class="swath-prediction"><span>YOUR PREDICTION</span><strong>${choice.label}</strong></div><div class="swath-config"><span>ALTITUDE <b>${exp.from.altitudeKm} km</b></span><span>FOV <b>${exp.from.fovDeg}°</b></span><span>SAMPLES <b>${exp.from.detectorPixels.toLocaleString()}</b></span></div>`;
        panel.appendChild(button(exp.action,callbacks.onPerturb));
      }else if(snapshot.phase==='revealed'){
        panel.classList.add(snapshot.correct?'is-correct':'is-revised');
        panel.innerHTML+=`
          <div class="swath-verdict">
            <small>${snapshot.correct?'PREDICTION HELD':'PREDICTION REVISED'}</small>
            <strong>${exp.revealTitle}</strong>
          </div>
          <div class="swath-deltas">
            ${deltaRow('SWATH',comparison.before.swathKm,comparison.after.swathKm,'km')}
            ${deltaRow('NADIR GSD',comparison.before.nadirGsdM,comparison.after.nadirGsdM,'m')}
          </div>
          <p>${exp.reveal}</p>
          <code>${exp.equation}</code>
          <div class="swath-limit">${exp.limit}</div>`;
        panel.appendChild(button(snapshot.index===snapshot.total-1?'OPEN SENSOR DESIGN':'NEXT EXPERIMENT',callbacks.onNext));
      }
      shell.overlay.appendChild(panel);
    }

    function rangeControl(key,label,step,value,unit){
      const [min,max]=physics.RANGES[key];
      return `
        <label class="swath-range">
          <span><b>${label}</b><output data-output="${key}">${Number(value).toLocaleString()} ${unit}</output></span>
          <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-free="${key}">
          <small>${Number(min).toLocaleString()}${unit?' '+unit:''} <i></i> ${Number(max).toLocaleString()}${unit?' '+unit:''}</small>
        </label>`;
    }

    function relationText(value,reference,{higher,lower,same}){
      const ratio=value/reference;
      if(Math.abs(ratio-1)<0.005) return `${same} · 1.00×`;
      return `${ratio>1?higher:lower} · ${fmtRatio(ratio)}`;
    }

    function updateFreePanel(panel,result){
      if(!panel) return;
      panel.querySelectorAll('[data-free]').forEach(input=>{
        const key=input.dataset.free;
        if(document.activeElement!==input) input.value=String(result.config[key]);
      });
      panel.querySelector('[data-output="altitudeKm"]').textContent=`${result.config.altitudeKm.toLocaleString()} km`;
      panel.querySelector('[data-output="fovDeg"]').textContent=`${result.config.fovDeg} °`;
      panel.querySelector('[data-output="detectorPixels"]').textContent=result.config.detectorPixels.toLocaleString();
      panel.querySelector('[data-design="swath"]').textContent=relationText(result.swathKm,baseline.swathKm,{higher:'WIDER',lower:'NARROWER',same:'SAME'});
      panel.querySelector('[data-design="gsd"]').textContent=relationText(result.nadirGsdM,baseline.nadirGsdM,{higher:'COARSER',lower:'FINER',same:'SAME'});
      panel.querySelector('[data-design="edge"]').textContent=`${(result.edgeGsdM/result.nadirGsdM).toFixed(3)}× NADIR`;
      panel.dataset.altitude=String(result.config.altitudeKm);
      panel.dataset.fov=String(result.config.fovDeg);
      panel.dataset.detectorPixels=String(result.config.detectorPixels);
    }

    function renderFree(snapshot,result){
      shell.overlay.innerHTML='';
      const panel=document.createElement('section');
      panel.className='swath-panel swath-free';
      panel.setAttribute('aria-label','SWATH sensor design console');
      panel.innerHTML=`
        <div class="swath-free-head">
          <span>PLAY / SENSOR DESIGN</span>
          <h2>DESIGN A SENSOR</h2>
          <p>Adjust one variable and compare the result with the reference sensor.</p>
        </div>

        <div class="swath-controls">
          ${rangeControl('altitudeKm','ALTITUDE',10,result.config.altitudeKm,'km')}
          ${rangeControl('fovDeg','FIELD OF VIEW',1,result.config.fovDeg,'°')}
          ${rangeControl('detectorPixels','CROSS-TRACK SAMPLES',16,result.config.detectorPixels,'')}
        </div>

        <div class="swath-baseline">
          <span>REFERENCE SENSOR</span>
          <strong>${baseline.config.altitudeKm} km · ${baseline.config.fovDeg}° · ${baseline.config.detectorPixels.toLocaleString()} samples</strong>
        </div>

        <div class="swath-design-deltas" aria-live="polite">
          <div><span>SWATH / REFERENCE</span><strong data-design="swath">—</strong></div>
          <div><span>GSD / REFERENCE</span><strong data-design="gsd">—</strong></div>
          <div><span>EDGE SAMPLE</span><strong data-design="edge">—</strong></div>
        </div>

        <details class="swath-model-details">
          <summary>MODEL BOUNDARY</summary>
          <ul>${content.MODEL_LIMITS.map(item=>`<li>${item}</li>`).join('')}</ul>
        </details>

        <div class="swath-free-actions"></div>`;

      panel.querySelectorAll('[data-free]').forEach(input=>{
        input.addEventListener('input',()=>callbacks.onFree(input.dataset.free,input.value));
      });
      const actions=panel.querySelector('.swath-free-actions');
      actions.appendChild(button('RESET SENSOR',callbacks.onResetFree,{secondary:true}));
      actions.appendChild(button('REPLAY GUIDED',callbacks.onRestart,{secondary:true}));
      shell.overlay.appendChild(panel);
      updateFreePanel(panel,result);
    }

    // Each row covers the same ground distance. Use the physical nadir GSD,
    // independent of the compressed detector count shown on the limb.
    function ruler(current,reference,referenceName){
      const a=current.nadirGsdM,b=reference?.nadirGsdM||a;
      const span=Math.min(Math.max(a,b)*4,Math.min(a,b)*32);
      const row=(label,m)=>`<div class="swath-strip">
        <span>${label}</span><i style="--cell:${100*m/span}%"></i><b>${fmtM(m)} m</b>
      </div>`;
      return `<div class="swath-ruler"><span>NADIR SAMPLES · ${fmtM(span)} m SPAN</span>
        ${reference?row(referenceName,reference.nadirGsdM):''}${row('CURRENT',current.nadirGsdM)}</div>`;
    }

    function renderEvidence(snapshot,model){
      if(snapshot.phase==='free'){
        const result=model.current;
        trialEvidence.innerHTML=`<span>CURRENT VS REFERENCE</span>
          <div class="swath-evidence-compare-row"><span>SWATH / REFERENCE</span><strong>${relationText(result.swathKm,baseline.swathKm,{higher:'WIDER',lower:'NARROWER',same:'SAME'})}</strong></div>
          <div class="swath-evidence-compare-row"><span>NADIR GSD / REFERENCE</span><strong>${relationText(result.nadirGsdM,baseline.nadirGsdM,{higher:'COARSER',lower:'FINER',same:'SAME'})}</strong></div>
          `;
        rulerAnchor.innerHTML=ruler(result,baseline,'REF');
        return;
      }
      if(snapshot.phase!=='revealed'){
        trialEvidence.innerHTML=`<span>BASELINE</span><p>The initial geometry is shown. ${snapshot.phase==='question'?'Choose a prediction to compare footprints.':'Apply the change to reveal both footprints.'}</p>
          `;
        rulerAnchor.innerHTML=ruler(model.comparison.before);
        return;
      }
      const c=model.comparison;
      const formatDelta=(before,after,unit)=>`<em>${unit==='km'?fmtKm(before):fmtM(before)}</em> → ${unit==='km'?fmtKm(after):fmtM(after)} ${unit}`;
      trialEvidence.innerHTML=`<span>BEFORE / AFTER</span>
        <div class="swath-evidence-compare-row"><span>GROUND SWATH / COVERAGE WIDTH</span><strong>${formatDelta(c.before.swathKm,c.after.swathKm,'km')}</strong><small>${fmtRatio(c.swathRatio)}</small></div>
        <div class="swath-evidence-compare-row"><span>NADIR GSD / GROUND SAMPLING</span><strong>${formatDelta(c.before.nadirGsdM,c.after.nadirGsdM,'m')}</strong><small>${fmtRatio(c.gsdRatio)}</small></div>
        <div class="swath-evidence-compare-row"><span>CROSS-TRACK DETECTOR SAMPLES</span><strong>${c.before.config.detectorPixels.toLocaleString()} → ${c.after.config.detectorPixels.toLocaleString()}</strong></div>
        `;
      rulerAnchor.innerHTML=ruler(c.after,c.before,'BEFORE');
    }

    function render(snapshot,model){
      if(root.dataset.playState!==snapshot.phase){
        root.scrollTop=0;
        shell.overlay.scrollTop=0;
        shell.hud.scrollTop=0;
      }
      renderEvidence(snapshot,model);
      shell.setState(snapshot.phase);
      const title=root.querySelector('.play-v2-title');
      title.textContent=snapshot.phase==='free'?'SENSOR DESIGN':'GUIDED EXPERIMENT';

      if(snapshot.phase==='free'){
        shell.setStatus('FREE EXPLORATION');
        renderGeometry(model.current,null,true);
        const existing=shell.overlay.querySelector('.swath-free');
        if(existing) updateFreePanel(existing,model.current);
        else renderFree(snapshot,model.current);
        return;
      }

      const revealed=snapshot.phase==='revealed';
      shell.setStatus(revealed?'COMPARE GEOMETRY':snapshot.phase==='committed'?'APPLY CHANGE':'OBSERVE BASELINE');
      renderGeometry(revealed?model.comparison.after:model.comparison.before,revealed?model.comparison.before:null);
      renderGuided(snapshot,model.comparison);
    }

    return Object.freeze({render,dispose(){scene.dispose();desktopQuery?.removeEventListener?.('change',locateMetrics);}});
  }

  window.GeoPlaySwathView=Object.freeze({create});
})();
