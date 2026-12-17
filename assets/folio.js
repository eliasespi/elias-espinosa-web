(() => {
  const find = selector => document.querySelector(selector);
  const button = (label, cls='') => {
    const b = document.createElement('button');
    b.type='button';
    b.className=cls;
    b.textContent=label;
    return b;
  };
  function swipe(surface, move) {
    let start;
    surface.addEventListener('touchstart', e => {
      start=e.touches.length===1 ? e.touches[0] : null;
    },{passive:true});
    surface.addEventListener('touchcancel',()=>start=null);
    surface.addEventListener('touchend', e => {
      if(!start) return;
      const x=e.changedTouches[0].clientX-start.clientX;
      const y=e.changedTouches[0].clientY-start.clientY;
      start=null;
      if(Math.abs(x)>Math.max(48,Math.abs(y)*1.6)) move(x<0?1:-1);
    },{passive:true});
  }
  function sequence(host, count, render) {
    const controls=document.createElement('div');
    controls.className='folio-controls';
    const number=document.createElement('output');
    number.setAttribute('aria-live','polite');
    let current=0;
    function show(index) {
      current=(index+count)%count;
      number.textContent=String(current+1).padStart(2,'0')+' / '+String(count).padStart(2,'0');
      render(current);
    }
    const step=direction=>show(current+direction);
    function arrow(delta) {
      const b=button('');
      b.setAttribute('aria-label',delta<0?'Previous photograph':'Next photograph');
      b.innerHTML='<svg viewBox="0 0 24 16" aria-hidden="true" fill="none" stroke="currentColor"><path d="'+(delta<0?'M23 8H1m7-7L1 8l7 7':'M1 8h22M16 1l7 7-7 7')+'"/></svg>';
      b.onclick=()=>step(delta);
      return b;
    }
    controls.append(arrow(-1),number,arrow(1));
    host.append(controls);
    host.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.ctrlKey)return;
      if(['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();
        step(e.key==='ArrowLeft'?-1:1);
      }
    });
    swipe(host,step);
    return show;
  }
  const hero=find('.hero-photograph');
  if(hero){
    const frames=[null];
    for(const file of ['home-boat-monochrome','home-walking-final','contact-lake-8456']){
      const img=new Image();
      img.alt='';
      img.className='folio-frame';
      img.fetchPriority='low';
      img.src='/assets/'+file+'.webp';
      hero.append(img);
      frames.push(img);
    }
    sequence(hero.parentElement,frames.length,i=>{
      frames.forEach((frame,j)=>frame?.classList.toggle('current',i===j));
    })(0);
  }
  const banner=find('.about-banner');
  if(banner){
    const photos=[...find('.about-banner-reel').querySelectorAll('img')];
    const open=button('View photographs ↗','reel-open');
    const dialog=document.createElement('dialog');
    dialog.className='folio-dialog';
    dialog.setAttribute('aria-label','Personal photographs');
    const close=button('Close ×','folio-close');
    close.onclick=()=>dialog.close();
    const picture=new Image();
    dialog.append(close,picture);
    document.body.append(dialog);
    const show=sequence(dialog,photos.length,i=>{
      picture.src=photos[i].src;
      picture.alt=photos[i].alt||'Personal photograph '+(i+1);
    });
    function view(i){
      show(i);
      dialog.showModal();
    }
    open.onclick=()=>view(0);
    banner.append(open);
    banner.addEventListener('click',e=>{
      if(e.target.matches('.about-banner-reel img')){
        open.focus({preventScroll:true});
        view(photos.findIndex(img=>img.src===e.target.src));
      }
    });
  }
  const large=find('#large-photo');
  if(large)swipe(large,d=>find(d<0?'#viewer-prev':'#viewer-next').click());
  const email=find('.contact-actions a[href^="mailto:"]');
  if(email && navigator.clipboard){
    const address=email.href.slice(7);
    const copy=button('','copy-email');
    copy.setAttribute('aria-label','Copy email address');
    copy.innerHTML='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true"><rect x="6" y="6" width="11" height="12" rx="1"/><path d="M13 4V2H2V14H4"/></svg>';
    const message=document.createElement('span');
    message.setAttribute('role','status');
    message.textContent=address;
    copy.append(message);
    let timer;
    copy.onclick=async()=>{
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(address);
        message.textContent='Email copied';
        timer=setTimeout(()=>message.textContent=address,1800);
      } catch {
        const range=document.createRange();
        range.selectNodeContents(message);
        const selection=getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
    };
    email.parentElement.append(copy);
  }
  const tabs=find('.fw-tabs');
  if(tabs && window.ResizeObserver){
    const line=document.createElement('span');
    line.className='fw-marker';
    line.setAttribute('aria-hidden','true');
    tabs.append(line);
    tabs.classList.add('has-marker');
    function position(){
      const active=tabs.querySelector('[aria-selected=true]');
      if(!active)return;
      line.style.width=active.offsetWidth+'px';
      line.style.transform='translateX('+active.offsetLeft+'px)';
      line.style.backgroundColor=getComputedStyle(active).color;
    }
    new MutationObserver(position).observe(tabs,{subtree:true,attributeFilter:['aria-selected']});
    const resize=new ResizeObserver(position);
    resize.observe(tabs);
    tabs.querySelectorAll('.fw-tab').forEach(t=>resize.observe(t));
    position();
  }
})();
