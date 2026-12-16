/* Progressive enhancement: no pre-hidden content, no third-party dependencies. */
(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const page = document.body.dataset.page;
  const active = new Map();
  const ease = 'cubic-bezier(.22,1,.36,1)';
  const seen = new WeakSet();

  function enter(el, {delay=0, duration=780, distance=14, mask=false, from=.55}={}) {
    if (!el || motion.matches || !el.animate || seen.has(el) || el.closest('[hidden]')) return;
    seen.add(el);
    // WAAPI effects are never persisted. The base CSS remains the visible final state.
    const start = {opacity:from, ...(distance ? {transform:`translateY(${distance}px)`} : {}), ...(mask ? {clipPath:'inset(0 0 12% 0)'} : {})};
    const end = {opacity:1, ...(distance ? {transform:'translateY(0)'} : {}), ...(mask ? {clipPath:'inset(0 0 0% 0)'} : {})};
    const animation = el.animate([start,end], {duration, delay, easing:ease, fill:'backwards'});
    active.set(el,animation);
    animation.onfinish = animation.oncancel = () => active.delete(el);
  }
  function cancelAll() {
    for (const anim of active.values()) anim.cancel();
    active.clear();
  }
  function finishFocus(event) {
    for (const [el,anim] of active) if (el === event.target || el.contains(event.target)) anim.cancel();
  }
  document.addEventListener('focusin', finishFocus);
  window.addEventListener('pagehide', cancelAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAll(); });

  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        let index=0;
        for (const {target,isIntersecting} of entries) {
          if (!isIntersecting) continue;
          observer.unobserve(target);
          enter(target,{delay:Math.min(index++,3)*75, duration:850, distance:12, from:.74, mask:true});
        }
      },{threshold:.12}) : null;
  function watch(el) { if (el && !motion.matches) observer ? observer.observe(el) : enter(el); }

  // Keep the home page's existing photographic and pointer choreography.
  if (page !== 'home' && page !== 'studio') {
    enter(document.querySelector('.site-header .nav-bar'),{distance:-7,from:.76,duration:600});
  }
  if (page === 'about') {
    enter(document.querySelector('.about-profile-heading h1'),{delay:110,duration:900,distance:20,mask:true});
    enter(document.querySelector('.about-profile-photo'),{delay:180,duration:1100,distance:16,from:.72,mask:true});
    document.querySelectorAll('.about-profile-text p').forEach((el,i) => enter(el,{delay:230+i*90,duration:730,from:.84}));
    watch(document.querySelector('.about-banner'));

    // Orvante's scroll-driven word fill, adapted to the real biography.
    // Words stay legible at every position and are readable as normal text.
    const statement = document.querySelector('.about-profile-text p:first-child');
    if (statement && !motion.matches && statement.childElementCount === 0) {
      const parts = statement.textContent.split(/(\s+)/);
      const words = parts.filter(part => part.trim());
      let index=0;
      const fragment=document.createDocumentFragment();
      for (const part of parts) {
        if (!part.trim()) {fragment.append(document.createTextNode(part));continue;}
        const span=document.createElement('span');
        span.className='cine-word';span.textContent=part;
        span.style.setProperty('--cine-word-start',String(index++/Math.max(1,words.length-1)));
        fragment.append(span);
      }
      statement.replaceChildren(fragment);
      let frame=0;
      function update() {
        frame=0;
        if (motion.matches) {statement.style.removeProperty('--cine-progress');return;}
        const r=statement.getBoundingClientRect();
        const progress=Math.max(0,Math.min(1.22,(innerHeight*.91-r.top)/Math.max(innerHeight*.47,r.height)*1.22));
        statement.style.setProperty('--cine-progress',progress.toFixed(3));
      }
      const queue=()=>{if(!frame)frame=requestAnimationFrame(update);};
      addEventListener('scroll',queue,{passive:true});
      addEventListener('resize',queue,{passive:true});
      motion.addEventListener('change',queue);
      update();
    }
  } else if (page === 'photography') {
    enter(document.querySelector('.photo-intro'),{delay:90,mask:true,duration:900});
    // The gallery already owns its per-card and lightbox animations.
  } else if (page === 'projects' && document.body.classList.contains('fieldwork-page')) {
    enter(document.querySelector('.fw-heading h1'),{delay:100,mask:true,duration:900,distance:18});
    enter(document.querySelector('.fw-description'),{delay:220,from:.70});
    enter(document.querySelector('.fw-window'),{delay:280,duration:1050,distance:18,from:.8,mask:true});
  } else if (page === 'projects') {
    // Let each existing project logo animation remain in control.
    document.querySelectorAll('.project-banner').forEach(watch);
  } else if (page === 'contact') {
    document.querySelectorAll('.contact-button').forEach((el,i)=>enter(el,{delay:150+i*100,duration:750,from:.65,distance:9}));
  }
  motion.addEventListener('change', e => {if (e.matches) {observer?.disconnect();cancelAll();}});
})();
