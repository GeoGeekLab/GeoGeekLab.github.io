// Site behavior 0

document.documentElement.classList.add('js');
(() => {
  const $ = (q) => document.querySelector(q);
  const menu = $('#menuToggle'), mobile = $('#mobileNav');
  const noMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const closeMenu = () => { menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation');mobile.hidden=true; };
  menu.addEventListener('click', () => { let open=menu.getAttribute('aria-expanded') !== 'true';menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');mobile.hidden=!open; });
  mobile.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!mobile.hidden){closeMenu();menu.focus()}});
  document.addEventListener('pointerdown',e=>{if(!mobile.hidden&&!e.target.closest('#menuToggle,#mobileNav'))closeMenu()});
  const stages=[...document.querySelectorAll('main > section')];
  const levels=[['1 : 250,000','SITE'],['1 : 100,000','POSITION'],['1 : 25,000','COLLECTION']];
  let lastScale = -1;
  const updateScale = () => {
    const center=window.scrollY+innerHeight*.48;
    let idx=0;
    stages.forEach((node,i)=>{if(center>=node.offsetTop)idx=i});
    idx=Math.min(2,idx);
    if (idx === lastScale) return;
    lastScale = idx;
    $('#scaleValue').textContent=levels[idx][0];$('#scaleLevel').textContent=levels[idx][1];
    document.querySelectorAll('.scale-legend [data-scale]').forEach(el=>el.setAttribute('data-active',String(+el.dataset.scale===idx)));
  };
  const hero = $('.hero');
  let lastProgress = -1;
  const updateDepth=()=>{
    let max=Math.max(1,document.documentElement.scrollHeight-innerHeight);
    let progress=Math.max(0,Math.min(100,window.scrollY/max*100));
    const p = Math.min(1, Math.max(0, window.scrollY / Math.max(hero.clientHeight,1)));
    updateScale();
    $('#railThumb').style.setProperty('--depth', progress + '%');
    const rounded = Math.round(progress);
    if (rounded !== lastProgress) {
      lastProgress = rounded;
      $('#railPercent').textContent = 'FIELD / ' + rounded + '%';
      $('#fieldDepth').textContent = rounded + '%';
      $('#fieldDepthControl').setAttribute('aria-valuenow', rounded);
      $('#fieldDepthControl').setAttribute('aria-valuetext', 'Page depth ' + rounded + ' percent');
    }
    hero.style.setProperty('--hero-exit-y', `${Math.round(p * 42)}px`);
    hero.style.setProperty('--hero-exit-alpha', String(Math.max(0,1-Math.pow(p,1.8)*1.5)));
  };
  let pending=false;
  const schedule=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;updateDepth()})};
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});noMotion.addEventListener?.('change',schedule);
  let pointerFrame = 0, latestPointer;
  addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    latestPointer = event;
    if (pointerFrame) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      const e = latestPointer;
      $('#fieldX').textContent=(e.clientX/Math.max(innerWidth,1)*100).toFixed(1);
      $('#fieldY').textContent=(e.clientY/Math.max(innerHeight,1)*100).toFixed(1);
    });
  },{passive:true});
  updateDepth();
})();


// Site behavior 1

/* GeoGeek V6 interaction system: bounded pointer affordances, physical springs, low-motion fallback. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const actionLinks = [...document.querySelectorAll('.hero-actions a')];
  const menuToggle = document.getElementById('menuToggle');
  // Physical parameters: mass 1; per-second stiffness and damping.
  const spring = (value, k, d) => ({value, target:value, velocity:0, k, d});
  const states = actionLinks.map(el=>({el, x:spring(0,150,15),y:spring(0,150,15),scale:spring(1,260,12),pressed:false}));
  const menuSpring = spring(1,200,14);
  let tickId=0, prior=0;
  const progress = (m,dt)=>{
    const delta=m.target-m.value;
    m.velocity+=(m.k*delta-m.d*m.velocity)*dt;
    m.value+=m.velocity*dt;
    if(Math.abs(m.target-m.value)<.0001&&Math.abs(m.velocity)<.001){m.value=m.target;m.velocity=0;return false}
    return true;
  };
  const draw=(now)=>{
    tickId=0;
    if(reduce.matches)return;
    const dt=prior?Math.min(.033,Math.max(.001,(now-prior)/1000)):1/60;
    prior=now;
    let live=false;
    for(const s of states){
      // Integrating with max 33 ms prevents a big frame gap from destabilizing the spring.
      live=progress(s.x,dt)||live;live=progress(s.y,dt)||live;
      if(!s.pressed)live=progress(s.scale,dt)||live;
      s.el.style.setProperty('--mag-x',`${s.x.value.toFixed(2)}px`);
      s.el.style.setProperty('--mag-y',`${s.y.value.toFixed(2)}px`);
      s.el.style.setProperty('--press-scale',s.scale.value.toFixed(4));
    }
    live=progress(menuSpring,dt)||live;
    menuToggle.style.setProperty('--toggle-stretch',menuSpring.value.toFixed(4));
    if(live)tickId=requestAnimationFrame(draw);else prior=0;
  };
  const wake=()=>{if(!reduce.matches&&!tickId)tickId=requestAnimationFrame(draw)};
  const makeRipple=(a,x,y)=>{
    if(reduce.matches)return;
    const r=a.getBoundingClientRect(),diameter=r.width*2.4;
    const circle=document.createElement('span');circle.className='touch-ripple';circle.setAttribute('aria-hidden','true');
    circle.style.width=diameter+'px';circle.style.height=diameter+'px';
    circle.style.left=(x-r.left)+'px';circle.style.top=(y-r.top)+'px';
    a.appendChild(circle);
    circle.addEventListener('animationend',()=>circle.remove(),{once:true});
  };
  const release=(s)=>{
    if(!s.pressed)return;
    s.pressed=false;s.el.classList.remove('is-pressing');
    s.scale.target=1;s.scale.velocity=0;wake();
  };
  states.forEach(s=>{
    const a=s.el;
    a.addEventListener('pointerdown',e=>{
      if(e.button!==0||reduce.matches)return;
      s.pressed=true;s.scale.value=.94;s.scale.target=.94;s.scale.velocity=0;
      a.style.setProperty('--press-scale','.94');a.classList.add('is-pressing');
      makeRipple(a,e.clientX,e.clientY);
    });
    a.addEventListener('pointerup',()=>release(s));
    a.addEventListener('pointercancel',()=>release(s));
    a.addEventListener('pointerleave',()=>release(s));
    a.addEventListener('blur',()=>release(s));
    a.addEventListener('click',e=>{
      if(e.detail===0){const r=a.getBoundingClientRect();makeRipple(a,r.left+r.width/2,r.top+r.height/2)}
    });
  });
  const hoverMagnet=e=>{
    if(reduce.matches||!finePointer.matches||e.pointerType==='touch')return;
    for(const s of states){
      const r=s.el.getBoundingClientRect();
      const cx=r.left+r.width/2-s.x.value,cy=r.top+r.height/2-s.y.value;
      const dx=e.clientX-cx,dy=e.clientY-cy;
      const dist=Math.hypot(dx,dy);
      if(dist<=120){
        s.x.target=Math.max(-18,Math.min(18,dx*.35));
        s.y.target=Math.max(-18,Math.min(18,dy*.35));
      }else{s.x.target=0;s.y.target=0}
    }
    wake();
  };
  // Document-level range check permits a subtle magnet before the user enters the link.
  let magnetFrame = 0, pointer;
  document.addEventListener('pointermove', e => {
    if (reduce.matches || !finePointer.matches || e.pointerType === 'touch') return;
    pointer = e;
    if (!magnetFrame) magnetFrame = requestAnimationFrame(() => {
      magnetFrame = 0;
      hoverMagnet(pointer);
    });
  }, {passive:true});
  document.addEventListener('pointerleave',()=>{cancelAnimationFrame(magnetFrame);magnetFrame=0;states.forEach(s=>{s.x.target=0;s.y.target=0});wake()});
  const navElastic=()=>{
    if(reduce.matches)return;
    menuSpring.value=1.35;menuSpring.target=1;menuSpring.velocity=0;
    menuToggle.style.setProperty('--toggle-stretch','1.35');wake();
  };
  menuToggle.addEventListener('click',navElastic);
  // Replay the paragraph sequence every time the visitor actually returns to the page.
  // Hysteresis keeps minor scroll corrections from restarting the sequence.
  const profile=document.querySelector('.profile-stage');
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(reduce.matches){entry.target.classList.add('is-readable');continue}
        if(entry.intersectionRatio >= .34) entry.target.classList.add('is-readable');
        else if(entry.intersectionRatio <= .12) entry.target.classList.remove('is-readable');
      }
    },{threshold:[0,.12,.34,.55]});
    observer.observe(profile);
  }else{profile.classList.add('is-readable')}
  // The native brand anchor handles hash navigation without interception.
  reduce.addEventListener?.('change',()=>{
    if(reduce.matches){if(tickId)cancelAnimationFrame(tickId);tickId=0;prior=0;
      states.forEach(s=>{s.x.value=s.y.value=s.x.target=s.y.target=0;s.scale.value=s.scale.target=1;s.el.classList.remove('is-pressing');
        s.el.style.setProperty('--mag-x','0px');s.el.style.setProperty('--mag-y','0px');s.el.style.setProperty('--press-scale','1');});
      menuSpring.value=menuSpring.target=1;menuToggle.style.setProperty('--toggle-stretch','1');
      profile.classList.add('is-readable');
    }
  });
  // Test-readable nonvisual metadata; no extra UI or global cursor replacement.
  document.documentElement.dataset.geogeekMotion='press260-12 magnet150-15 menu200-14 ripple450';
})();


// Site behavior 2

/* V8 / depth rail: real pointer slider, direct proportional scroll, keyboard accessible. */
(() => {
  const track=document.getElementById('fieldDepthControl');
  if(!track)return;
  const root=document.documentElement;
  let activePointer=null;
  let originalScrollBehavior='';
  const maxScroll=()=>Math.max(0,root.scrollHeight-window.innerHeight);
  const jump=(progress)=>{
    const p=Math.max(0,Math.min(1,progress));
    window.scrollTo({top:p*maxScroll(),behavior:'instant'});
  };
  const positionToProgress=(clientY)=>{
    const rect=track.getBoundingClientRect();
    return rect.height>0?(clientY-rect.top)/rect.height:0;
  };
  const start=(e)=>{
    if(activePointer!==null || (e.pointerType==='mouse' && e.button!==0))return;
    activePointer=e.pointerId;
    originalScrollBehavior=root.style.scrollBehavior;
    root.style.scrollBehavior='auto';
    track.classList.add('is-dragging');
    track.setPointerCapture?.(e.pointerId);
    e.preventDefault();jump(positionToProgress(e.clientY));
  };
  const move=(e)=>{
    if(e.pointerId!==activePointer)return;
    e.preventDefault();jump(positionToProgress(e.clientY));
  };
  const stop=(e)=>{
    if(e && activePointer!==null && e.pointerId!==activePointer)return;
    if(activePointer===null)return;
    const prior=activePointer;activePointer=null;
    if(track.hasPointerCapture?.(prior)){try{track.releasePointerCapture(prior)}catch{}}
    track.classList.remove('is-dragging');
    root.style.scrollBehavior=originalScrollBehavior;
  };
  track.addEventListener('pointerdown',start);
  track.addEventListener('pointermove',move);
  track.addEventListener('pointerup',stop);
  track.addEventListener('pointercancel',stop);
  track.addEventListener('lostpointercapture',()=>stop(null));
  track.addEventListener('keydown',e=>{
    const current=maxScroll()>0?window.scrollY/maxScroll():0;
    let next=current;
    switch(e.key){
      case 'ArrowDown':case 'ArrowRight':next+=.025;break;
      case 'ArrowUp':case 'ArrowLeft':next-=.025;break;
      case 'PageDown':next+=.14;break;
      case 'PageUp':next-=.14;break;
      case 'Home':next=0;break;
      case 'End':next=1;break;
      default:return;
    }
    e.preventDefault();
    const prev=root.style.scrollBehavior;root.style.scrollBehavior='auto';
    jump(next);root.style.scrollBehavior=prev;
  });
})();

// Scale occlusion is needed before the map is loaded.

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
