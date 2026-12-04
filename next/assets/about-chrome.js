// About-page GeoGeek instruments: same physical behaviors and scale progression as the homepage.
(() => {
  const rail = document.getElementById('fieldDepthControl');
  const scale = document.getElementById('scale');
  const body = document.documentElement;
  const x = document.getElementById('fieldX');
  const y = document.getElementById('fieldY');
  const depth = document.getElementById('fieldDepth');
  const percent = document.getElementById('railPercent');
  const thumb = document.getElementById('railThumb');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (!rail || !scale || !x || !y || !depth || !percent || !thumb) return;

  const levels=[['1 : 250,000','SITE'],['1 : 100,000','POSITION'],['1 : 25,000','COLLECTION']];
  const stages=[...document.querySelectorAll('.about-hero, .about-reading, .about-conclusion')];
  const scaleValue=document.getElementById('scaleValue');
  const scaleLevel=document.getElementById('scaleLevel');
  const updateScale = () => {
    const center=scrollY+innerHeight*.48;
    let idx=0;
    stages.forEach((section,i)=>{if(center>=section.offsetTop)idx=i;});
    idx=Math.min(2,idx);
    scaleValue.textContent=levels[idx][0];
    scaleLevel.textContent=levels[idx][1];
    document.querySelectorAll('.scale-legend [data-scale]').forEach(entry => entry.setAttribute('data-active',String(Number(entry.dataset.scale)===idx)));
  };
  const maxScroll = () => Math.max(0, body.scrollHeight - innerHeight);
  const clamp = value => Math.max(0, Math.min(1, value));
  const updateDepth = () => {
    const p = maxScroll() ? clamp(scrollY / maxScroll()) : 0;
    const n = Math.round(p * 100);
    percent.textContent = `FIELD / ${n}%`;
    depth.textContent = `${n}%`;
    thumb.style.setProperty('--depth', `${n}%`);
    rail.setAttribute('aria-valuenow', String(n));
    rail.setAttribute('aria-valuetext', `Page depth ${n} percent`);
    updateScale();
  };
  const jump = progress => {
    const p = clamp(progress);
    scrollTo({top: p * maxScroll(), behavior: 'instant'});
    updateDepth();
  };
  const isDesktop = () => matchMedia('(min-width:768px)').matches;

  // Hide the scale only when it visually competes with the prose or figure.
  const intersects = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const updateOcclusion = () => {
    if(!isDesktop()){scale.classList.remove('is-occluded');return;}
    const sr=scale.getBoundingClientRect();
    const textNodes = document.querySelectorAll('.intro-copy h1,.intro-deck,.about-prose p,.about-conclusion h2,.coda-text p,.symbol-comparison figcaption,.symbol-comparison img');
    let blocked=false;
    for(const el of textNodes){
      const r=el.getBoundingClientRect();
      if(r.bottom<0 || r.top>innerHeight) continue;
      // Protect the actual content area, not the full column's empty whitespace.
      if(intersects({left:sr.left-10,right:sr.right+10,top:sr.top-10,bottom:sr.bottom+10},r)){blocked=true;break;}
    }
    scale.classList.toggle('is-occluded',blocked);
  };

  let scheduled=false;
  const schedule = () => {
    if(scheduled) return;
    scheduled=true;
    requestAnimationFrame(()=>{scheduled=false;updateDepth();updateOcclusion();});
  };
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  document.addEventListener('pointermove', e => {
    if (e.pointerType==='touch') return;
    x.textContent=(e.clientX/Math.max(1,innerWidth)*100).toFixed(1);
    y.textContent=(e.clientY/Math.max(1,innerHeight)*100).toFixed(1);
  },{passive:true});

  let activePointer=null;
  let priorBehavior='';
  const positionToProgress=clientY=>{
    const r=rail.getBoundingClientRect();
    return r.height ? (clientY-r.top)/r.height : 0;
  };
  const endDrag=event=>{
    if(activePointer===null || (event && event.pointerId!==activePointer)) return;
    const id=activePointer;activePointer=null;
    if(rail.hasPointerCapture?.(id)){try{rail.releasePointerCapture(id)}catch{}}
    rail.classList.remove('is-dragging');
    body.style.scrollBehavior=priorBehavior;
  };
  rail.addEventListener('pointerdown', e=>{
    if(activePointer!==null || (e.pointerType==='mouse' && e.button!==0))return;
    activePointer=e.pointerId;
    priorBehavior=body.style.scrollBehavior;
    body.style.scrollBehavior='auto';
    rail.classList.add('is-dragging');
    rail.setPointerCapture?.(e.pointerId);
    e.preventDefault();jump(positionToProgress(e.clientY));
  });
  rail.addEventListener('pointermove',e=>{
    if(e.pointerId!==activePointer)return;
    e.preventDefault();jump(positionToProgress(e.clientY));
  });
  rail.addEventListener('pointerup',endDrag);
  rail.addEventListener('pointercancel',endDrag);
  rail.addEventListener('lostpointercapture',()=>endDrag(null));
  rail.addEventListener('keydown',e=>{
    const current = maxScroll()?scrollY/maxScroll():0;
    let next=current;
    switch(e.key){
      case 'ArrowDown':case 'ArrowRight': next+=.025;break;
      case 'ArrowUp':case 'ArrowLeft': next-=.025;break;
      case 'PageDown': next+=.14;break;
      case 'PageUp': next-=.14;break;
      case 'Home': next=0;break;
      case 'End':next=1;break;
      default:return;
    }
    e.preventDefault();
    const previous=body.style.scrollBehavior;
    body.style.scrollBehavior='auto';jump(next);body.style.scrollBehavior=previous;
  });


  // Use the same navigation structure as the main Observatory.
  const toggle=document.getElementById('aboutMenuToggle');
  const mobileNav=document.getElementById('aboutMobileNav');
  if(toggle && mobileNav){
    const closeMenu=()=>{toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open navigation');mobileNav.hidden=true;};
    toggle.addEventListener('click',()=>{
      const open=toggle.getAttribute('aria-expanded')!=='true';
      toggle.setAttribute('aria-expanded',String(open));
      toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
      mobileNav.hidden=!open;
    });
    mobileNav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!mobileNav.hidden){closeMenu();toggle.focus();}});
    document.addEventListener('pointerdown',e=>{if(!mobileNav.hidden&&!e.target.closest('#aboutMenuToggle,#aboutMobileNav'))closeMenu();});
    addEventListener('resize',()=>{if(innerWidth>820)closeMenu();},{passive:true});
  }

  // Native anchor navigation; same linked brand behavior as homepage.
  // A pressed state is provided by CSS, and motion respects reduced-motion preferences.
  if(reduce.matches) body.style.scrollBehavior='auto';
  updateDepth();updateOcclusion();
})();
