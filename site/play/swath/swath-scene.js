(() => {
  'use strict';

  // The limb is a local procedural illustration, independent of the sensor model.
  const texture=new URL('limb.webp',document.currentScript.src).href;
  const samples=new Intl.NumberFormat('en-US');
  const km=v=>v>=100?samples.format(Math.round(v)):v.toFixed(1);

  function stars(){
    let seed=829;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    return Array.from({length:133},()=>`<circle cx="${Math.floor(random()*473)}" cy="${Math.floor(random()*419)}" r="${(.33+random()**4*.82).toFixed(2)}" opacity="${(.14+random()*.55).toFixed(2)}"/>`).join('');
  }

  // The aperture is at local (0,0). Only the bus and panels use foreshortening.
  const wing=`
    <g id="swWing">
      <path d="M22 -31H62M26 -27H58" stroke="#8793a1" stroke-width="4"/>
      <path d="M28 -32H59" stroke="#ffefcd"/>
      <rect x="38" y="-35" width="8" height="12" rx="2" fill="url(#swFoil)"/>
      <g transform="translate(48 -49) skewX(-9)">
        <path d="M0 0H121V42H0Z" fill="#172540" stroke="#8b9cb1"/>
        ${[1,42,83].map(x=>`<rect x="${x}" y="1" width="38" height="38" fill="url(#swPanel)" stroke="#c5d3e9" stroke-width=".85"/>`).join('')}
        <path d="M0 0H121M0 40H121" stroke="#f5e7c9" stroke-width="1.1"/>
        <rect width="121" height="40" fill="url(#swSheen)"/>
      </g>
    </g>`;
  const craft=`
    <g class="swath-satellite">
      <use href="#swWing"/><use href="#swWing" transform="scale(-1 1)"/>
      <path d="M-19 -48V-74M-17 -64H-10M21 -42V-63M24 -38L43 -66" stroke="#e5e6e9" stroke-width="1.5"/>
      <path d="M-32 -49L-19 -57H22L32 -48Z" fill="#f1ece0"/>
      <rect x="-32" y="-49" width="64" height="34" rx="2" fill="url(#swMetal)" stroke="#cecfd3"/>
      <path d="M-32 -15H32L21 -9H-21Z" fill="#46515e"/>
      <path d="M-27 -49H-12V-15H-27ZM13 -49H29V-15H13Z" fill="url(#swFoil)"/>
      <path d="M-29 -46L-12 -37L-28 -27L-12 -16M26 -48L14 -34L28 -22M-32 -22H32" stroke="#ffe9b4" opacity=".7" fill="none"/>
      <rect x="-11" y="-61" width="19" height="10" fill="url(#swMetal)"/>
      <rect x="-9" y="-47" width="18" height="13" fill="#283752" stroke="#eef4ff"/>
      <path d="M-7 -44H7M-7 -41H7M-7 -38H7" stroke="#879ebb"/>
      <rect x="-12" y="-26" width="24" height="20" rx="3" fill="url(#swMetal)" stroke="#2e333f"/>
      <rect x="-9" y="-12" width="18" height="10" fill="#2d3744"/>
      <ellipse cy="-3" rx="10" ry="4" fill="#2b1c10" stroke="#d1b485" stroke-width="2"/>
      <ellipse cy="-2" rx="6" ry="2.2" fill="#fff3c3"/>
      <circle r="30" fill="url(#swLight)"/>
    </g>`;

  const markup=`<svg class="swath-svg" role="img" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <pattern id="swStars" width="473" height="419" patternUnits="userSpaceOnUse" fill="#c3dafa">${stars()}</pattern>
      <pattern id="swPanel" width="8" height="6.4" patternUnits="userSpaceOnUse">
        <rect width="8" height="6.4" fill="#123567"/>
        <path d="M8 0H0V6.4" stroke="#9cbfff" stroke-width=".85" fill="none"/>
        <path d="M4 0V6.4" stroke="#659cfb" stroke-width=".5"/>
      </pattern>
      <linearGradient id="swSheen" x2="1" y2=".25">
        <stop stop-color="#afddff" stop-opacity=".05"/><stop offset=".5" stop-color="#89b7ff" stop-opacity=".34"/><stop offset="1" stop-color="#020c20" stop-opacity=".64"/>
      </linearGradient>
      <linearGradient id="swMetal">
        <stop stop-color="#959faf"/><stop offset=".23" stop-color="#fff"/><stop offset=".6" stop-color="#d4dae2"/><stop offset="1" stop-color="#495365"/>
      </linearGradient>
      <linearGradient id="swFoil" x2=".5" y2="1" spreadMethod="reflect">
        <stop stop-color="#7b451b"/><stop offset=".22" stop-color="#ffe8a4"/><stop offset=".52" stop-color="#b67528"/><stop offset=".78" stop-color="#ffe098"/><stop offset="1" stop-color="#83471d"/>
      </linearGradient>
      <radialGradient id="swLight"><stop stop-color="#fffbd9"/><stop offset=".15" stop-color="#ffb343" stop-opacity=".55"/><stop offset="1" stop-color="#ff9022" stop-opacity="0"/></radialGradient>
      <linearGradient id="swBeam" x2="0" y2="1">
        <stop stop-color="#ffc774" stop-opacity=".44"/><stop offset=".49" stop-color="#fc9c39" stop-opacity=".09"/>
        <stop offset=".88" stop-color="#ff9035" stop-opacity=".26"/><stop offset="1" stop-color="#ffe190" stop-opacity=".74"/>
      </linearGradient>
      <linearGradient id="swFade" x2="0" y2="1">
        <stop stop-color="#010716" stop-opacity=".08"/><stop offset=".55" stop-color="#020917" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity=".96"/>
      </linearGradient>
      <clipPath id="swClip"><path id="swSurface"/></clipPath>
      ${wing}
    </defs>
    <rect width="100%" height="100%" fill="url(#swStars)"/>
    <g class="swath-limb" stroke="#348cff" fill="none">
      <path stroke-width="23" style="filter:blur(20px)" opacity=".52"/>
      <path stroke-width="8" style="filter:blur(6px)" opacity=".84"/>
      <path stroke-width="3" stroke="#91d9ff"/>
    </g>
    <g clip-path="url(#swClip)">
      <rect class="swath-ocean" fill="#15365b"/>
      <image href="${texture}" preserveAspectRatio="none"/>
      <rect class="swath-shade" fill="url(#swFade)"/>
    </g>
    <path class="swath-beam" fill="url(#swBeam)"/>
    <g class="swath-rays" stroke="#ffc373" stroke-width="1.4" fill="none">
      <path class="swath-fan" stroke-width=".6" opacity=".21"/>
      <path class="swath-ray-left"/><path class="swath-ray-right"/>
      <path class="swath-ray-nadir" stroke="#fff" stroke-width="1" stroke-dasharray="3 5" opacity=".72"/>
      <path class="swath-angle"/>
    </g>
    <g class="swath-pixels"/>
    <path class="swath-footprint" fill="none" stroke="#ffb94e" stroke-width="4"/>
    <g class="swath-before-geometry" stroke="#83dcff" fill="none" stroke-dasharray="6 4">
      <path class="swath-before-beam" stroke-width="1.6"/>
      <path class="swath-before-footprint" stroke-width="3.5"/>
    </g>
    ${craft}
    <g class="swath-labels" fill="none">
      <path class="swath-alt-line" stroke="#8192a6"/>
      <path class="swath-fov-line" stroke="#e6af6d"/>
      <path class="swath-dimension" stroke="#ffda9c"/>
      <text class="swath-alt" text-anchor="end"/>
      <text class="swath-fov"/>
      <text class="swath-width-label" text-anchor="middle"/>
    </g>
  </svg>`;

  function create(svg){
    const el=name=>svg.querySelector('.swath-'+name);
    const path=(name,d)=>el(name).setAttribute('d',d);
    const pixels=el('pixels');
    const attr=(node,attrs)=>Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,v));
    let w=0,h=0,current,previous,design;
    const surface=x=>h*(.65+.518*(x/w-.5)**2);
    // Exact quadratic arc for any segment of the illustrated limb.
    function arc(a,b,dy=0){
      const mid=(a+b)/2,ya=surface(a),yb=surface(b);
      return `M${a} ${ya+dy}Q${mid} ${2*surface(mid)-(ya+yb)/2+dy} ${b} ${yb+dy}`;
    }
    function resize(){
      const rect=svg.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      w=rect.width;h=rect.height;
      const limb=arc(0,w);
      svg.querySelector('#swSurface').setAttribute('d',limb+`V${h}H0Z`);
      svg.querySelectorAll('.swath-limb path').forEach(node=>node.setAttribute('d',limb));
      svg.querySelectorAll('.swath-ocean,image,.swath-shade').forEach(node=>attr(node,{x:0,y:.65*h,width:w,height:.35*h}));
      paint();
    }
    // Fixed cross-track magnification per mode. Both observations use identical
    // axes. Solve the ray/parabola intersection, keeping the FOV fixed on ascent.
    function project({config}){
      const height=config.altitudeKm*(design ? .00037 : .0005);
      const m=Math.tan(config.fovDeg*Math.PI/360)*(design ? 1.56 : 3.45);
      const r=w*2*m*height/(1+Math.sqrt(1-4*.518*m*m*height));
      const x=w/2,y=h*(.65-height),a=x-r,b=x+r,z=surface(a);
      return {x,y,a,b,z,r,outline:`M${a} ${z}L${x} ${y}L${b} ${z}`};
    }
    function label(name,x,y,value){
      const node=el(name);
      attr(node,{x,y});
      node.textContent=value;
    }
    function paint(){
      if(!current||!w)return;
      const {x,y,a,b,z,r}=project(current);
      const {altitudeKm,fovDeg,detectorPixels}=current.config;
      const scale=Math.min(1.06,w/685,h/650,(y-26)/74);
      el('satellite').setAttribute('transform',`translate(${x} ${y}) scale(${scale})`);
      path('beam',arc(a,b)+`L${x} ${y}Z`);
      path('ray-left',`M${x} ${y}L${a} ${z}`);
      path('ray-right',`M${x} ${y}L${b} ${z}`);
      path('ray-nadir',`M${x} ${y}V${surface(x)}`);
      path('footprint',arc(a,b));
      if(previous){
        const old=project(previous);
        const coincident=old.r===r;
        path('before-beam',old.outline);
        path('before-footprint',arc(old.a,old.b,coincident?-6:0));
      }else{
        path('before-beam','');path('before-footprint','');
      }

      // Decimated ground cells are illustrative. The separate nadir ruler
      // uses metric distances and does not use this decimation.
      const n=Math.round(8+34*Math.log(detectorPixels/512)/Math.log(16000/512));
      const cells=[],fan=[];
      for(let i=0;i<n;i++){
        const l=a+2*r*i/n,t=a+2*r*(i+1)/n;
        cells.push(`<path d="M${l} ${surface(l)}L${t} ${surface(t)}v10L${l} ${surface(l)+10}Z"/>`);
        if(i%3===0&&i>0)fan.push(`M${x} ${y}L${l} ${surface(l)}`);
      }
      pixels.innerHTML=cells.join('');
      pixels.dataset.visualSamples=n;
      pixels.dataset.detectorPixels=detectorPixels;
      path('fan',fan.join(''));

      const y0=y+(surface(x)-y)*.40,dx=r*(y0-y)/(z-y);
      const offset=Math.min(x-82,Math.max(w*.175,dx+20));
      const axis=x-offset;
      path('alt-line',`M${axis-4} ${y}h8m-4 0V${surface(x)}m-4 0h8`);
      label('alt',axis-9,(y+surface(x))/2+4,`${samples.format(altitudeKm)} km`);
      path('angle',`M${x-dx} ${y0}q${dx} ${dx*.42} ${2*dx} 0`);
      path('fov-line',`M${x+dx} ${y0}H${x+offset}`);
      label('fov',x+offset+8,y0+4,`${fovDeg}° FOV`);
      const base=z+Math.min(33,h*.054);
      path('dimension',`M${a} ${z+13}V${base+4}M${a} ${base}H${b}M${b} ${z+13}V${base+4}`);
      label('width-label',x,base+22,`${km(current.swathKm)} km  SWATH`);
    }
    const observer=new ResizeObserver(resize);
    observer.observe(svg);
    return {
      render(result,before,free){
        current=result;previous=before;design=free;
        if(!w)resize();else paint();
      },
      dispose(){observer.disconnect();}
    };
  }

  window.GeoPlaySwathScene=Object.freeze({markup,create});
})();
