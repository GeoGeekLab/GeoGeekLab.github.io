// Optical illustration only. Spectra, predictions and parameter limits belong
// to light-physics and light-experiments. No rendered pixel is a measurement.
(() => {
  'use strict';
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, t) => a + (b-a)*t;
  function randomSequence(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // Repeatable, smoothly interpolated value noise. Keep the same clouds and
  // surface facets in both halves of a comparison, including after a resize.
  const random = randomSequence(503);
  const field = Float32Array.from({length: 256 * 256}, random);
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const a = i & 255, b = (i+1) & 255, c = (j & 255)*256, d = ((j+1) & 255)*256;
    let u = x-i, v = y-j;
    u *= u*(3-2*u);
    v *= v*(3-2*v);
    return mix(mix(field[c+a],field[c+b],u), mix(field[d+a],field[d+b],u), v);
  }
  function texture(canvas, w, h, paint) {
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pixels = ctx.createImageData(canvas.width,canvas.height);
    paint(pixels.data,canvas.width,canvas.height,ctx);
    ctx.putImageData(pixels,0,0);
    return ctx;
  }

  function cirrus(pixels,w,h) {
    const rng = randomSequence(2026);
    for (let j=0,k=0; j<h; j++) {
      const v=j/h, distance=1/(1.18-v);
      const fade=clamp(v*4)*clamp((1-v)*11);
      for (let i=0; i<w; i++) {
        const x=(i/w-.63)*distance*3, y=distance*2.7;
        const bend=noise(x*.8+12,y*.55)-.5;
        let u=x+12, t=y+bend*.46+x*.24;
        let f=0, amplitude=.48;
        for(let n=0;n<6;n++) {
          f+=amplitude*noise(u,t);
          u=u*2.1+2.6; t=t*2.07+3.9; amplitude*=.54;
        }
        const mist=clamp((f-.485)*3.35);
        const streak=clamp((noise(x*3+4,y*8+bend*4)+f-1.14)*1.75);
        pixels[k++]=214; pixels[k++]=234; pixels[k++]=255;
        pixels[k++]=fade*(106*mist*mist+32*streak*mist)+rng()*4;
      }
    }
  }

  // Perspective-compressed ridges at the interface. Only their highlighted
  // facets are shown in the sky-reflection layer. No rough-surface BRDF.
  function facets(pixels,w,h) {
    const rng=randomSequence(2025);
    for (let j=0,k=0; j<h; j++) {
      const v=j/h, z=1/(.19+v);
      const weight=Math.pow(1-v,1.55);
      for (let i=0;i<w;i++) {
        const x=(i/w-.5)*z*35, y=z*24;
        const warp=noise(x*.12+42,y*.22);
        const a=noise(x*.43,y+warp*1.5);
        const b=noise(x*1.6+6,y*2.4+a);
        const c=noise(x*5.8,y*6.1+warp);
        const slope=.51*a+.29*b+.14*c+.06*rng();
        const edge=clamp((slope-.61)*7);
        const glint=clamp((slope-.745)*14);
        pixels[k++]=8+138*edge+160*glint;
        pixels[k++]=30+141*edge+120*glint;
        pixels[k++]=57+143*edge+96*glint;
        pixels[k++]=weight*(167+62*edge+68*glint);
      }
    }
  }

  // Irregular shafts broaden with depth. Draw them once, then shear the
  // cached light field about the waterline as the source direction changes.
  function shafts(pixels,w,h) {
    const rng=randomSequence(140);
    for(let j=0,k=0;j<h;j++){
      const d=j/h, falloff=Math.exp(-3.9*d)*(1-d);
      for(let i=0;i<w;i++){
        const u=i/w;
        const s=(u-.52)/(1+.48*d)+.52;
        const wave=noise(12*s+9,d*3.5);
        const q=29*s+wave*.18;
        const band=noise(q,3)*.53+noise(q*2.9,21)*.29+noise(q*9.7,d)*.18;
        const light=Math.pow(clamp(1.95*(band-.27)),2.5);
        const fine=noise(q*17,4+d*2)*noise(q*48,2);
        const flecks=noise(q*5+27,d*56)*clamp(1-13*d);
        pixels[k++]=105;
        pixels[k++]=227;
        pixels[k++]=255;
        pixels[k++]=falloff*(10+light*(102+60*fine)+18*fine+45*flecks)+rng()*3;
      }
    }
  }
  function particles(ctx,w,h) {
    const rng=randomSequence(336);
    ctx.fillStyle='#b5f6ff';
    for(let i=0;i<1400;i++) {
      const x=w*rng(),y=h*rng(),r=.25+Math.pow(rng(),6)*1.65;
      ctx.globalAlpha=(.09+rng()*.51)*(1-y/h);
      ctx.beginPath();ctx.arc(x,y,r*w/1550,0,2*Math.PI);ctx.fill();
    }
  }

  function mount(root) {
    const world=root.querySelector('.light-world');
    const svg=world.querySelector('.light-paths');
    const sky=world.querySelector('.light-sky');
    const ocean=world.querySelector('.light-ocean');
    const clouds=sky.querySelector('canvas');
    const waves=ocean.querySelector('.light-surface-reflection');
    const volume=ocean.querySelector('.light-water-signal');
    const get=name=>svg.querySelector('.light-'+name);
    let state=null, width=0, height=0, frame=0, repaint=0;
    const point=(x,y)=>x.toFixed(2)+' '+y.toFixed(2);
    function line(name, d) { get(name).setAttribute('d',d); }
    function geometry() {
      if(!width||!height||!state)return;
      const {mode,angle,depth,sunset,reflection}=state;
      // Work in actual screen pixels. A stretched viewBox changes angles.
      svg.setAttribute('viewBox','0 0 '+width+' '+height);
      const cx=width*.53, cy=height*.53;
      const grazing=mode==='grazing';
      const theta=(angle??36)*Math.PI/180;
      const r=Math.min(width*.395,height*.41);
      const sx=angle===null?width*.777:cx+r*Math.sin(theta);
      const sy=angle===null?height*.166:cy-r*Math.cos(theta);
      const radius=Math.min(17,Math.max(10,width*.020),cy-sy-1);
      const origin=point(sx,sy), hit=point(cx,cy);
      world.style.setProperty('--source-x',sx/width*100+'%');
      world.style.setProperty('--source-y',sy/cy*100+'%');
      world.style.setProperty('--disc-size',2*radius+'px');
      world.style.setProperty('--beam-tilt',-Math.atan2(sx-cx,cy-sy)*.62+'rad');
      world.style.setProperty('--sunset',sunset);
      world.style.setProperty('--absorption',depth/8);
      world.style.setProperty('--reflection',grazing?clamp(.1+reflection*1.35):.91);
      line('ray-direct','M'+origin+' L'+hit);
      const scatter=point(mix(sx,cx,.41),mix(sy,cy,.41));
      line('ray-atmosphere','M'+scatter+' L'+point(width*.195,cy*.71));
      get('scatter-point').setAttribute('transform','translate('+scatter+')');
      get('surface-point').setAttribute('transform','translate('+hit+')');
      const surface=grazing ? 'M'+hit+' L'+point(cx-r*Math.sin(theta),sy)
        : 'M'+point(width*.285,cy*.63)+' L'+hit+' L'+point(width*.775,cy*.63);
      line('ray-surface',surface);
      const turn=point(cx-width*.096,height*.799);
      line('ray-water','M'+hit+' L'+turn+' L'+point(width*.665,cy));
      get('water-point').setAttribute('transform','translate('+turn+')');
      if(grazing) {
        const a=Math.min(56,r*.32), length=Math.min(145,r*.81);
        line('angle-normal','M'+point(cx,cy-length)+' L'+point(cx,cy+length*.44));
        line('angle-arc','M'+point(cx,cy-a)+' A'+a+' '+a+' 0 0 1 '+point(cx+a*Math.sin(theta),cy-a*Math.cos(theta)));
        get('angle-label').setAttribute('x',cx+Math.max(12,(a+13)*Math.sin(theta/2)));
        get('angle-label').setAttribute('y',cy-(a+16)*Math.cos(theta/2));
        get('angle-label').textContent='θ '+angle.toFixed(0)+'°';
        get('normal-label').setAttribute('x',cx+9);
        get('normal-label').setAttribute('y',cy-length);
      }
      const endX=cx+width*.062*depth/8,endY=cy+height*.335*depth/8;
      line('ray-depth','M'+hit+' L'+point(endX,endY));
      get('ray-depth').style.opacity=mode==='depth'&&depth>0?String(1-depth*.055):'0';
      get('depth-label').setAttribute('x',endX+12);
      get('depth-label').setAttribute('y',Math.max(endY,cy+22));
      get('depth-label').textContent=depth.toFixed(2)+' m';
      const focus=root.dataset.lightFocus;
      // One travelling highlight follows the active, present path only.
      const ray=get('ray-'+focus);
      const trace=get('trace');
      trace.setAttribute('d',ray&&!ray.classList.contains('is-off')?ray.getAttribute('d'):'');
    }

    function resize() {
      frame=0;
      const box=world.getBoundingClientRect();
      if(!box.width||!box.height||width===box.width&&height===box.height)return;
      width=box.width;height=box.height;
      geometry();
      // Rescale existing textures during a live window resize.
      clearTimeout(repaint);
      if(clouds.dataset.ready)repaint=setTimeout(paint,120);
      else paint();
    }
    function paint() {
      const ratio=Math.min(2,window.devicePixelRatio||1,1600/width,1200/height);
      const w=width*ratio,h=height*ratio;
      texture(clouds,Math.min(w,1100),Math.min(h*.53,500),cirrus);
      texture(waves,w,h*.105,facets);
      const ctx=texture(volume,w*1.32,h*.47,shafts);
      if(ctx)particles(ctx,volume.width,volume.height);
      clouds.dataset.ready="true";
    }
    const observer=new ResizeObserver(()=>{
      if(!frame)frame=requestAnimationFrame(resize);
    });
    observer.observe(world);
    return {
      render(next) {
        state=next;
        if(!width)resize();
        else geometry();
      },
      dispose() {
        observer.disconnect();
        cancelAnimationFrame(frame);
        clearTimeout(repaint);
      }
    };
  }
  window.GeoPlayLightScene=Object.freeze({mount});
})();
