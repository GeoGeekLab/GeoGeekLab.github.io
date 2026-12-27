/* Water V10.2 · Stage 7. Science-first explanations built from existing arrays.
 * Only presentation and scenario actions; no correction, finite-difference, or
 * forward-model algorithm is modified. */
(function(root){
'use strict';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fmt(x,n=6){return Number.isFinite(x)?(x!==0&&Math.abs(x)<.0001?x.toExponential(3):x.toFixed(n)):'—';}
const wavelengths=probe=>{const samples=[400,425,450,475,500,525,550,575,600,625,650,675,700];if(Number.isInteger(probe)&&probe>=400&&probe<=700&&!samples.includes(probe))samples.push(probe);return samples.sort((a,b)=>a-b);};
function table({id,title,note,headers,rows}){
 return '<details class="p7-data" id="'+esc(id)+'"><summary>'+esc(title)+'</summary><p>'+esc(note)+'</p>'+
 '<div class="p7-table-scroll" role="region" tabindex="0" aria-label="'+esc(title)+'">'+
 '<table><caption>'+esc(note)+'</caption><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+
 '</tr></thead><tbody>'+rows.map(row=>'<tr'+(row.active?' class="p7-probe-row"':'')+'><th scope="row">'+esc(row.nm)+'</th>'+
 row.values.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>';
}
function acSummary(state,data){
 const p=state.params,matched=Math.abs(p.corrAot-p.aot)<1e-12&&Math.abs(p.corrAlpha-p.alpha)<1e-12;
 const residual=data.corrected.map((v,i)=>v-data.rrs[i]);
 const rmse=Math.sqrt(residual.reduce((sum,d)=>sum+d*d,0)/residual.length);
 const bias=residual.reduce((sum,d)=>sum+d,0)/residual.length;
 return {matched,residual,rmse,bias,negativeCount:data.corrected.filter(x=>x<0).length};
}
function ac(state,data,existingChart){
 const p=state.params,stat=acSummary(state,data),idx=state.probe-400;
 const mode=stat.matched?'MATCHED FORWARD / INVERSE ASSUMPTIONS':'PERTURBED ASSUMED ATMOSPHERE';
 const domain='This is a self-consistency and model-perturbation experiment. Independent atmospheric-correction validation requires measured or independently simulated observations, which are not present here.';
 const rows=wavelengths(state.probe).map(nm=>{const i=nm-400;return {nm,active:nm===state.probe,values:[fmt(data.rrs[i],8),fmt(data.corrected[i],8),fmt(stat.residual[i],8)]};});
 return '<div class="p7-workspace p7-ac">'+
 '<section class="p7-panel p7-principle" aria-labelledby="p7-ac-heading"><span class="p7-kicker">ATMOSPHERIC CORRECTION · SAME FORWARD AND INVERSE MODEL</span>'+
 '<h3 id="p7-ac-heading">Correction is not independent validation</h3>'+
 '<p>'+domain+'</p><div class="p7-steps" role="list">'+
 '<div role="listitem"><b>01 · Forward model</b><span>Generate idealized TOA ρ* from a modeled water Rrs and assumed atmosphere; no satellite measurement.</span></div>'+
 '<div role="listitem"><b>02 · Inverse hypothesis</b><span>Apply first-order correction using independently adjustable assumed AOT and Ångström exponent, but the same model family.</span></div>'+
 '<div role="listitem"><b>03 · Conditional comparison</b><span>Compare recovered Rrs against its own forward-model reference. Matched assumptions can close by construction.</span></div>'+
 '<div role="listitem" class="p7-no-validation"><b>04 · Independent validation</b><span>NOT PERFORMED: no independent RT solver, field matchup, or instrument L1/L2 observation.</span></div></div></section>'+
 '<section class="p7-panel" aria-labelledby="p7-ac-state"><h4 id="p7-ac-state">Current experiment · '+mode+'</h4>'+
 '<div class="p7-metrics">'+
 '<div><span>Forward-model AOT(550)</span><strong>'+fmt(p.aot,4)+'</strong><small>unitless</small></div>'+
 '<div><span>Assumed inverse AOT(550)</span><strong>'+fmt(p.corrAot,4)+'</strong><small>unitless</small></div>'+
 '<div><span>Forward / inverse α</span><strong>'+fmt(p.alpha,3)+' / '+fmt(p.corrAlpha,3)+'</strong><small>Ångström exponent · unitless</small></div>'+
 '<div><span>Δ AOT / Δ α (assumed − forward)</span><strong>'+fmt(p.corrAot-p.aot,4)+' / '+fmt(p.corrAlpha-p.alpha,3)+'</strong><small>not external errors</small></div>'+
 '<div><span>Internal spectral RMSE</span><strong>'+fmt(stat.rmse,8)+'</strong><small>sr⁻¹ · 301 wavelengths</small></div>'+
 '<div><span>Signed mean residual</span><strong>'+fmt(stat.bias,8)+'</strong><small>sr⁻¹ · recovered − reference</small></div>'+
 '<div><span>Negative corrected wavelengths</span><strong>'+stat.negativeCount+'</strong><small>not clipped or hidden</small></div>'+
 '<div><span>Selected probe residual</span><strong>'+fmt(stat.residual[idx],8)+'</strong><small>sr⁻¹ at '+state.probe+' nm</small></div></div>'+
 '<p class="p7-interpret" role="note">'+(stat.matched?'Matched inverse assumptions: small internal residuals indicate same-model algebraic closure, not accuracy on measured data.':
 'Perturbed assumptions: the displayed residual is sensitivity to aerosol-parameter mismatch inside the same first-order model, not an empirical correction error.')+'</p></section>'+
 '<section class="p7-plot" aria-label="Original atmospheric correction chart and OC4 diagnostic">'+existingChart+'</section>'+
 table({id:'p7-ac-values',title:'Read reference, corrected Rrs and signed residual as numbers',note:'400–700 nm · same-model simulation · all quantities in sr⁻¹; full data in existing CSV export.',headers:['λ (nm)','Reference Rrs (sr⁻¹)','Recovered Rrs (sr⁻¹)','Recovered − reference (sr⁻¹)'],rows})+
 '</div>';
}
const fields=[['chl','Chl-a','mg m⁻³'],['ag','CDOM a_g(440)','m⁻¹'],['anap','NAP a_NAP(443)','m⁻¹'],['bbp','Particle b_bp(443)','m⁻¹'],['eta','Backscatter exponent','1'],['sg','CDOM slope','nm⁻¹'],['snap','NAP slope','nm⁻¹']];
function snapshotLabel(snapshot,fallback){
 return esc(snapshot?.name||fallback)+(snapshot?.savedAt?' · saved '+esc(snapshot.savedAt):'');
}
function compareSummary(state,models,live){
 const a=state.baseline?.params,bStored=state.snapshotB;
 const usingSaved=state.compareBSource==='saved'&&Boolean(bStored);
 const b=usingSaved?bStored.params:state.params;
 const A=models.run(a),B=usingSaved||!live?models.run(b):live;
 const residual=B.rrs.map((x,i)=>x-A.rrs[i]);
 const rmse=Math.sqrt(residual.reduce((sum,v)=>sum+v*v,0)/residual.length);
 return {usingSaved,A,B,residual,rmse};
}
function compare(state,models,existingChart,stat=compareSummary(state,models)){
 const a=state.baseline,selected=stat.usingSaved?state.snapshotB:null;
 const bName=stat.usingSaved?snapshotLabel(selected,'Saved B'):'Live working state · not a saved snapshot';
 const compared=fields.map(([key,label,unit])=>'<tr><th scope="row">'+esc(label)+'</th><td>'+fmt(a.params[key],5)+'</td><td>'+fmt((selected?.params||state.params)[key],5)+'</td><td>'+esc(unit)+'</td></tr>').join('');
 const rows=wavelengths(state.probe).map(nm=>{const i=nm-400;return {nm,active:nm===state.probe,values:[fmt(stat.A.rrs[i],8),fmt(stat.B.rrs[i],8),fmt(stat.residual[i],8)]};});
 return '<div class="p7-workspace p7-compare"><section class="p7-panel p7-principle" aria-labelledby="p7-compare-heading">'+
 '<span class="p7-kicker">SAVED REFERENCE VS SELECTED SCENARIO · SAME FORWARD MODEL</span>'+
 '<h3 id="p7-compare-heading">Which spectra are compared?</h3>'+
 '<div class="p7-identity-grid"><div><span>SCENARIO A · SNAPSHOT</span><strong>'+snapshotLabel(a,'Reference A')+'</strong><small>Fixed until Save current as A or Reset A to defaults.</small></div>'+
 '<div><span>SCENARIO B · '+(stat.usingSaved?'SAVED SNAPSHOT':'LIVE CURRENT STATE')+'</span><strong>'+bName+'</strong>'+
 '<small>'+(stat.usingSaved?'Frozen values; adjusting working controls does not change the plotted B.':
 'Updating current parameters immediately changes B; a saved B may exist but is not currently plotted.')+'</small></div></div>'+
 '<p>Both use the same 400–700 nm numerical forward model; ΔRrs = B − A (sr⁻¹). Saved scenarios preserve their parameter identities in schema v8 JSON exports; they are not measurements or field observations.</p>'+
 (state.snapshotB&&!stat.usingSaved?'<p class="p7-note">A saved B exists ('+snapshotLabel(state.snapshotB,'B')+'), but the chart currently uses live B.</p>':'')+
 '</section><section class="p7-panel" aria-labelledby="p7-compare-values"><h4 id="p7-compare-values">A and selected B · primary IOP assumptions</h4>'+
 '<div class="p7-table-scroll p7-param-table" role="region" tabindex="0" aria-label="Current A and B parameter comparison">'+
 '<table><caption>Inputs to the same optical forward model</caption><thead><tr><th scope="col">Parameter</th><th scope="col">A fixed</th><th scope="col">B '+(stat.usingSaved?'saved':'live')+'</th><th scope="col">Unit</th></tr></thead><tbody>'+compared+'</tbody></table></div>'+
 '<p class="p7-interpret">Spectral RMS(B − A): '+fmt(stat.rmse,8)+' sr⁻¹ · comparison only, not an uncertainty estimate.</p>'+
 '<div class="p7-actionrow" aria-label="Explicit comparison reset actions">'+
 '<button type="button" class="ghost-btn" data-compare-reset="live">Return B to live current state</button>'+
 '<button type="button" class="ghost-btn" data-compare-reset="clear-b" '+(!state.snapshotB?'disabled':'')+'>Clear saved B snapshot</button>'+
 '<button type="button" class="ghost-btn" data-compare-reset="defaults">Reset A to model defaults</button></div>'+
 '<p class="p7-note">Clearing saved B or resetting A changes only scenario state. It does not reset the working optical parameters or change the saved JSON schema.</p>'+
 '</section><section class="p7-plot" aria-label="Original A/B comparison spectrum">'+existingChart+'</section>'+
 table({id:'p7-compare-spectrum',title:'Read A, B and signed B − A spectral values',note:'Same model and wavelength grid, no observations · sr⁻¹. Existing CSV export contains all wavelengths.',headers:['λ (nm)','A Rrs (sr⁻¹)','B Rrs (sr⁻¹)','B − A (sr⁻¹)'],rows})+
 '</div>';
}
function sensitivity(state,result,existingChart){
 const r=result,param=r.parameter,step=r.stepPercent,idx=state.probe-400;
 const stepLo=fmt(r.baseParameter-r.lowerParameter,6),stepHi=fmt(r.upperParameter-r.baseParameter,6);
 const oneSided=r.derivativeScheme==='one-sided',isAsymmetric=r.derivativeScheme==='asymmetric two-sided';
 const rows=wavelengths(state.probe).map(nm=>{const i=nm-400;return {nm,active:nm===state.probe,values:[fmt(r.derivative[i],8),fmt(r.delta[i],8),r.elasticity[i]==null?'undefined':fmt(r.elasticity[i],6)]};});
 return '<div class="p7-workspace p7-sensitivity"><section class="p7-panel p7-principle" aria-labelledby="p7-sens-heading">'+
 '<span class="p7-kicker">LOCAL FINITE DIFFERENCE · NUMERICAL DIAGNOSTIC, NOT AN INVERSION</span>'+
 '<h3 id="p7-sens-heading">What does a parameter perturbation mean?</h3>'+
 '<p>Only <strong>'+esc(param)+'</strong> changes; all other water-state parameters remain fixed. A derivative is a change in simulated Rrs per unit change of that parameter. A finite positive-step ΔRrs is a reflectance difference, not a derivative or observed noise.</p>'+
 '<div class="p7-metrics">'+
 '<div><span>Parameter & baseline</span><strong>'+esc(param)+' = '+fmt(r.baseParameter,6)+'</strong><small>'+esc(r.derivativeUnit.replace(/^sr⁻¹ per /,''))+'</small></div>'+
 '<div><span>Requested relative numerical step</span><strong>'+step+'%</strong><small>not measurement uncertainty</small></div>'+
 '<div><span>Actual lower / upper parameter</span><strong>'+fmt(r.lowerParameter,6)+' / '+fmt(r.upperParameter,6)+'</strong><small>within configured parameter domain</small></div>'+
 '<div><span>Actual − / + step</span><strong>'+stepLo+' / '+stepHi+'</strong><small>units of '+esc(param)+'</small></div>'+
 '<div><span>Finite difference scheme</span><strong>'+esc(r.derivativeScheme)+'</strong><small>'+(oneSided?'parameter bound prevents a two-sided step':isAsymmetric?'bounds make the two-sided offsets unequal':'symmetric offsets within bounds')+'</small></div>'+
 '<div><span>Local derivative at '+state.probe+' nm</span><strong>'+fmt(r.derivative[idx],8)+'</strong><small>'+esc(r.derivativeUnit)+'</small></div>'+
 '<div><span>Positive-step ΔRrs at '+state.probe+' nm</span><strong>'+fmt(r.delta[idx],8)+'</strong><small>sr⁻¹ · upper − baseline</small></div>'+
 '<div><span>Dimensionless elasticity</span><strong>'+(r.elasticity[idx]==null?'undefined':fmt(r.elasticity[idx],5))+'</strong><small>(p / Rrs) × ∂Rrs/∂p</small></div></div>'+
 '<p class="p7-interpret">'+(oneSided?'ONE-SIDED BOUNDARY: the finite-difference stencil cannot extend below or above the parameter limit.':
 isAsymmetric?'ASYMMETRIC BOUNDARY: the two offsets differ due to the bounded parameter interval.':
 'CENTERED DIFFERENCE: numerical offsets are symmetric at this parameter state.')+
 ' Elasticity is dimensionless only where p &gt; 0 and baseline Rrs is not near zero; otherwise it is undefined.</p>'+
 '</section><section class="p7-plot" aria-label="Original local sensitivity spectra and sensor-band result">'+existingChart+'</section>'+
 table({id:'p7-sens-spectrum',title:'Read physical derivatives, positive-step differences, and elasticity',note:'Numerical finite differences of the existing semi-analytical model · not inverse accuracy or observation noise.',headers:['λ (nm)','∂Rrs/∂'+param+' ('+r.derivativeUnit+')','ΔRrs positive step (sr⁻¹)','Elasticity (unitless)'],rows})+
 '</div>';
}
// A question, a controlled change and an inspectable result. All spectra come
// from the existing model gateway. No independent cache of the session.
const study = (() => {
  const $ = id => document.getElementById(id);
  const optics = {
    chl: ['Chlorophyll-a', 'mg m⁻³'], ag: ['CDOM absorption', 'm⁻¹'],
    anap: ['NAP absorption', 'm⁻¹'], bbp: ['Particle backscattering', 'm⁻¹'],
    eta: ['Backscatter exponent', ''], sg: ['CDOM slope', 'nm⁻¹'], snap: ['NAP slope', 'nm⁻¹']
  };
  const questions = {
    path: ['Where does the signal come from?', 'Select a stage to trace light from the Sun to the sensor.', 'Model the water', 'iop'],
    atm: ['How much signal comes from the water?', 'Vary aerosol optical depth and compare the transmitted water term with path reflectance.', 'Sample sensor bands', 'sensor'],
    sensor: ['Which features survive band averaging?', 'Choose a sensor and inspect its band samples against the continuous spectrum.', 'Test correction', 'ac'],
    ac: ['How does an aerosol error affect Rrs?', 'Perturb one assumed aerosol property. Inspect the residual against the matched model.', 'Export spectra', 'csv'],
    sensitivity: ['Which wavelengths respond to one input?', 'Choose a parameter and step size. Check the local derivative and its units before comparing bands.', 'Check uncertainty', 'uncertainty'],
    uncertainty: ['Can these inputs be distinguished?', 'Select inputs and a noise level. Check rank and conditioning before interpreting local uncertainty.', 'Export Jacobian', 'u9jacobian'],
    rt: ['How does light change with depth?', 'Choose a reference case, wavelength and depth. These samples are independent of the live spectrum.', 'Water optics', 'iop']
  };
  const signed = n => Number.isFinite(n) ? (n > 0 ? '+' : '') + Number(n.toPrecision(4)) : '—';
  const format = n => Number(n.toPrecision(6)).toString();
  function pair(state, models, data) {
    const source = state.tab === 'iop' ? {...state, compareBSource:'live'} : state;
    const result = compareSummary(source, models, data);
    const a = state.baseline.params;
    const b = result.usingSaved ? state.snapshotB.params : state.params;
    const changes = Object.keys(optics).filter(k => a[k] !== b[k]);
    const peak = result.residual.reduce((best, v, i, arr) => Math.abs(v) > Math.abs(arr[best]) ? i : best, 0);
    return {...result, a, b, changes, peak};
  }

  function describe(state, result) {
    const {a, b, changes, usingSaved, peak, residual} = result;
    const review = state.tab === 'compare';
    const source = usingSaved ? 'saved' : 'live';
    const diff = residual[peak];
    if (!changes.length) {
      if (review) return ['A and B have the same water inputs',
        'The two Rrs curves coincide. Edit live water inputs to create a contrast.', 'Edit water inputs', 'edit'];
      if (state.plot !== 'rrs') return ['What shapes the spectrum?', 'Inspect the optical components or change one water input to compare its effect.', 'View Rrs', 'rrs'];
      const double = a.chl <= 12.5;
      return ['How does chlorophyll-a change Rrs?',
        'Keep A at ' + format(a.chl) + ' mg m⁻³. Set B to ' + format(a.chl * (double ? 2 : .5)) + ' mg m⁻³ and find the largest change in reflectance.',
        double ? 'Double chlorophyll-a' : 'Halve chlorophyll-a', 'trial'];
    }
    const key = changes[0], [name, unit] = optics[key];
    const summary = changes.length === 1 ?
      name + ' ' + format(a[key]) + ' → ' + format(b[key]) + ' ' + unit :
      changes.length + ' water inputs changed together';
    const statement = diff === 0 ? 'No change in modeled Rrs.' :
      'Largest |ΔRrs| at ' + (400+peak) + ' nm. B − A = ' + signed(diff) + ' sr⁻¹.';
    return [
      review ? 'A vs ' + source + ' B · ' + summary : summary,
      statement + (changes.length > 1 ? ' Effects are combined.' : ''),
      review ? 'Export A/B CSV' : 'Compare A & B →', review ? 'csv' : 'review'
    ];
  }

  function render(state, data, result) {
    const {tab, plot, probe} = state;
    const i = probe - 400;
    const error = Number.isFinite(data.corrected[i]) ? data.corrected[i] - data.rrs[i] : NaN;
    const correction = Math.abs(error) < 1e-14 ? '≈0' : signed(error);
    let [title, detail, label, action] = result ? describe(state, result) : questions[tab];
    if (tab === 'rt' && plot !== 'depth') title = plot === 'angular' ?
      'How does radiance vary with angle?' : 'How closely do the two water models agree?';
    if (tab === 'atm') {
      const fraction = data.toa[i] > 0 ? 100 * data.water[i] / data.toa[i] : null;
      if (Number.isFinite(fraction)) detail = 'At ' + probe + ' nm, transmitted water contributes ' +
        fraction.toFixed(1) + '% of modeled TOA reflectance. Vary aerosol optical depth to test the fraction.';
    }
    if (tab === 'ac') {
      detail = 'At ' + probe + ' nm, recovered − reference Rrs = ' + correction +
        ' sr⁻¹. Change the assumed aerosol properties to test the residual.';
    }
    const workspace = $('workspace');
    workspace.dataset.analysis = tab;
    workspace.dataset.observable = plot;
    if ($('spaceTitle').textContent !== title) $('spaceTitle').textContent = title;
    if ($('spaceSubtitle').textContent !== detail) $('spaceSubtitle').textContent = detail;
    const run = $('studyAction');
    run.dataset.study = action;
    if (run.textContent !== label) run.textContent = label;
    const peak = $('studyPeak');
    peak.hidden = !result || !result.residual[result.peak] || (result.peak+400 === probe && (tab==='compare'||plot==='rrs'));
    if (!peak.hidden) {
      peak.dataset.nm = result.peak+400;
      peak.textContent = 'Inspect ' + peak.dataset.nm + ' nm';
    }
    const readout = $('probeReadout');
    if (tab === 'atm' || (tab === 'sensor' && plot !== 'rrsBands')) {
      readout.innerHTML = 'TOA ρ* <b>' + format(data.toa[i]) + '</b>';
    } else if (tab === 'ac') {
      readout.innerHTML = 'ΔRrs <b>' + correction + '</b> sr⁻¹';
    } else if (tab === 'iop' && (plot === 'a' || plot === 'bb')) {
      readout.innerHTML = plot + ' <b>' + format(data[plot][i]) + '</b> m⁻¹';
    } else if (result && result.changes.length && plot !== 'all') {
      readout.innerHTML = 'ΔRrs <b>' + signed(result.residual[i]) + '</b> sr⁻¹';
    } else if (tab === 'compare') {
      readout.innerHTML = 'B · Rrs <b>' + format(result.B.rrs[i]) + '</b> sr⁻¹';
    }
    if (tab === 'iop') {
      $('sideTitle').textContent = 'Live water inputs';
      $('sideSubtitle').textContent = result.changes.length ?
        'Changed from A · ' + result.changes.map(k => optics[k][0]).join(', ') :
        'B matches reference A. Edit any value to compare.';
      $('restoreWater').disabled = !result.changes.length;
    } else if (tab === 'compare') {
      $('sideSubtitle').textContent = result.usingSaved ?
        'B is frozen. Edits affect only the live inputs. Select Live state to plot them.' :
        'B follows your edits. Save B to freeze the spectrum.';
    }
  }

  function apply(action, state) {
    if (action === 'trial') {
      state.params.chl *= state.params.chl <= 12.5 ? 2 : .5;
      state.preset = '';
    } else if (action === 'restore') {
      for (const key of Object.keys(optics)) state.params[key] = state.baseline.params[key];
      state.preset = '';
    } else if (action === 'review') {
      state.compareBSource = 'live';
      state.tab = 'compare';
      state.plot = 'overlay';
    } else if (action === 'edit' || action === 'rrs') {
      state.tab = 'iop';
      state.plot = 'rrs';
      if (action === 'edit') state.showPanel = true;
    }
  }
  return Object.freeze({pair, render, apply});
})();

root.GeoGeekV102AnalysisViews=Object.freeze({study,ac,acSummary,compare,compareSummary,sensitivity,table,wavelengths});
})(globalThis);
