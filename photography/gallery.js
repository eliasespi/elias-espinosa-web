import {configured,db,imageUrl,el} from './api.js?v=5';

const status = document.querySelector('#status');
const grid = document.querySelector('#collections');
const title = document.querySelector('#collection-title');
const subtitle = document.querySelector('#collection-subtitle');
const label = document.querySelector('#archive-label');
const viewer = document.querySelector('#viewer');
const large = document.querySelector('#large-photo');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const signed = new Map();
let gallery = [], viewerIndex = 0, viewerVersion = 0;

function srcFor(path) {
  const old = signed.get(path);
  if (old && old.until > Date.now()) return old.value;
  const value = imageUrl(path).catch(error => {
    signed.delete(path);
    throw error;
  });
  signed.set(path, {value, until:Date.now()+13*60*1000});
  return value;
}
function formattedDate(p) {
  if (!p.project_date) return '';
  const date = new Date(p.project_date+'T00:00:00Z');
  if (Number.isNaN(date.valueOf())) return '';
  return new Intl.DateTimeFormat('en-US',{
    month:'long',year:'numeric',...(p.date_precision==='month'?{}:{day:'numeric'}),timeZone:'UTC'
  }).format(date);
}
function photosQuery(id,limit='') {
  return db('photo_images','select=id,path,caption,project_id,position&project_id=eq.'+
    encodeURIComponent(id)+'&order=position.asc,id.asc'+limit);
}
// The hub is driven entirely by the published collection records, not fixed slots.
const hub = document.querySelector('#collection-hub');
const track = document.querySelector('#hub-track');
const indexNav = document.querySelector('#hub-index');
const stage = document.querySelector('#hub-stage');
const archive = document.querySelector('#photo-archive');
const backLink = document.querySelector('.photo-back');
const previous = document.querySelector('#hub-prev');
const next = document.querySelector('#hub-next');
let records = [], selected = 0, routeVersion = 0;

function folderHref(id) { return '/photography/?project='+encodeURIComponent(id); }
function makeCard(project,i) {
  const card = el('button','','hub-card');
  card.type='button';
  const paper = el('span','','hub-card-paper');
  const overlay = el('span','','hub-card-label');
  const date = formattedDate(project);
  const state = el('span',date ? date+' · Coming soon' : 'Coming soon','hub-card-state');
  overlay.append(el('span',project.title,'hub-card-wordmark'),state);
  card.append(paper,overlay);
  card.onclick=()=>navigate(project.id);
  const tab = el('button',project.title);
  tab.type='button';
  tab.onclick=()=>select(i);
  track.append(card);
  indexNav.append(tab);
  return {project,card,tab,state,coverPromise:null};
}
function loadCover(record) {
  if(record.coverPromise) return record.coverPromise;
  record.coverPromise=(async()=>{
    try {
      const photos=await photosQuery(record.project.id,'&limit=1');
      if(!photos.length) return;
      const img=el('img');
      img.alt='';
      img.decoding='async';
      img.addEventListener('load',()=>{record.card.classList.add('has-photo');record.state.textContent=formattedDate(record.project);},{once:true});
      img.addEventListener('error',()=>{img.remove();record.state.textContent='Preview unavailable';},{once:true});
      img.src=await srcFor(photos[0].path);
      record.card.prepend(img);
    } catch { record.state.textContent='Preview unavailable'; }
  })();
  return record.coverPromise;
}
function select(index) {
  const n=records.length;
  if(!n) return;
  selected=(index+n)%n;
  const active=records[selected];
  // Only the active album and its immediate neighbors receive a visible position.
  for(let i=0;i<n;i++){
    const record=records[i];
    let offset=i-selected;
    if(n>2 && offset>n/2) offset-=n;
    if(n>2 && offset< -n/2) offset+=n;
    const isActive=i===selected, isNear=Math.abs(offset)<=1;
    record.card.style.setProperty('--offset',String(Math.max(-2,Math.min(2,offset))));
    record.card.style.zIndex=String(isActive?3:isNear?2:1);
    record.card.classList.toggle('is-active',isActive);
    record.card.classList.toggle('is-near',isNear);
    record.card.tabIndex=isNear?0:-1;
    record.card.setAttribute('aria-hidden',String(!isNear));
    record.card.setAttribute('aria-label','Open '+record.project.title);
    if(isActive) record.tab.setAttribute('aria-current','true');
    else record.tab.removeAttribute('aria-current');
    if(isNear) loadCover(record);
  }
  const position=document.querySelector('#hub-position');
  position.textContent=String(selected+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');
  position.setAttribute('aria-label',active.project.title+', collection '+(selected+1)+' of '+n);
  previous.disabled=next.disabled=n<2;

}
previous.onclick=()=>select(selected-1);
next.onclick=()=>select(selected+1);
hub.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
    event.preventDefault();
    select(selected+(event.key==='ArrowLeft'?-1:1));
  }else if(event.key==='Home'||event.key==='End'){
    event.preventDefault();
    select(event.key==='Home'?0:records.length-1);
  }
});
let swipeStart=null, suppressClickUntil=0;
stage.addEventListener('pointerdown',event=>{
  if(event.button!==0&&event.pointerType!=='touch') return;
  swipeStart={x:event.clientX,y:event.clientY,id:event.pointerId};
});
stage.addEventListener('pointerup',event=>{
  if(!swipeStart||event.pointerId!==swipeStart.id) return;
  const dx=event.clientX-swipeStart.x,dy=event.clientY-swipeStart.y;
  swipeStart=null;
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.25){
    suppressClickUntil=Date.now()+350;
    select(selected+(dx<0?1:-1));
  }
});
let wheelOffset=0, lastWheel=0;
stage.addEventListener('wheel',event=>{
  const dx=event.shiftKey?event.deltaY:event.deltaX;
  if(!event.shiftKey&&Math.abs(dx)<=Math.abs(event.deltaY)) return;
  if(!dx) return;
  event.preventDefault();
  wheelOffset+=dx;
  const now=Date.now();
  if(Math.abs(wheelOffset)>48&&now-lastWheel>450){
    select(selected+(wheelOffset>0?1:-1));
    wheelOffset=0;
    lastWheel=now;
  }
},{passive:false});
stage.addEventListener('pointercancel',()=>{swipeStart=null;});
stage.addEventListener('click',event=>{
  if(Date.now()<suppressClickUntil){event.preventDefault();event.stopImmediatePropagation();}
},true);

function intercept(event,action){
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
  event.preventDefault();
  action();
}
backLink.addEventListener('click',event=>intercept(event,()=>navigate(null)));

function navigate(id) {
  const destination=id?folderHref(id):'/photography/';
  history.pushState({},'',destination);
  renderRoute({scroll:true}).catch(routeError);
}

function routeError() {
  status.textContent='Collections unavailable. Please try again later.';
}
async function renderRoute({scroll=false}={}) {
  const version=++routeVersion;
  swipeStart=null; suppressClickUntil=0; wheelOffset=0;
  const id=new URLSearchParams(location.search).get('project');
  if(viewer.open) viewer.close();
  grid.replaceChildren();
  gallery=[];
  status.textContent='';
  subtitle.hidden=true;
  if(id){
    const record=records.find(r=>r.project.id===id);
    hub.hidden=true;archive.hidden=false;backLink.hidden=false;
    if(!record){archive.hidden=true;title.textContent='Photography';status.textContent='Collection not found.';return;}
    selected=records.indexOf(record);
    if(scroll) window.scrollTo({top:0,behavior:'instant'});
    await loadCollection(record.project,version);
    if(scroll&&version===routeVersion) title.focus({preventScroll:true});
  }else{
    title.textContent='Photography';
    document.title='Photography | Elias Espinosa';
    backLink.hidden=true;archive.hidden=true;
    hub.hidden=false;
    stage.hidden=!records.length;
    document.querySelector('.hub-focus').hidden=!records.length;
    document.querySelector('.hub-directory').hidden=!records.length;
    if(!records.length){status.textContent='Collections coming soon.';subtitle.textContent='Coming soon.';subtitle.hidden=false;}
    else select(selected);
    if(scroll){window.scrollTo({top:0,behavior:'instant'}); title.focus({preventScroll:true});}
  }
}

async function showViewer(index) {
  if(!gallery.length) return;
  viewerIndex=(index+gallery.length)%gallery.length;
  const photo=gallery[viewerIndex], version=++viewerVersion;
  document.querySelector('#viewer-count').textContent=(viewerIndex+1)+' / '+gallery.length;
  document.querySelector('#viewer-caption').textContent=photo.caption||'';
  large.alt=photo.caption||title.textContent;
  large.removeAttribute('src');
  try {
    const src=await srcFor(photo.path);
    if(version!==viewerVersion) return;
    large.src=src;
  } catch {
    if(version!==viewerVersion) return;
    document.querySelector('#viewer-caption').textContent='Photograph unavailable. Please try again.';
  }
}
function openViewer(index) {
  if(!viewer.open) viewer.showModal();
  showViewer(index);
}
document.querySelector('#close-viewer').onclick=()=>viewer.close();
document.querySelector('#viewer-prev').onclick=()=>showViewer(viewerIndex-1);
document.querySelector('#viewer-next').onclick=()=>showViewer(viewerIndex+1);
viewer.addEventListener('close',()=>{viewerVersion++;large.removeAttribute('src');});
viewer.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'){event.preventDefault();showViewer(viewerIndex-1);}
  if(event.key==='ArrowRight'){event.preventDefault();showViewer(viewerIndex+1);}
});
viewer.addEventListener('click',event=>{if(event.target===viewer) viewer.close();});

async function loadCollection(project,version) {
  title.textContent = project.title;
  document.title = project.title+' | Photography | Elias Espinosa';
  document.querySelector('.photo-back').hidden=false;
  const date=formattedDate(project);
  if(date){subtitle.textContent=date;subtitle.hidden=false;}
  label.textContent='Photographs';
  status.textContent='Loading photographs…';
  const photos=await photosQuery(project.id);
  if(version!==routeVersion)return;
  gallery=photos;
  label.textContent=gallery.length+' '+(gallery.length===1?'photograph':'photographs');
  status.textContent=gallery.length?'':'Photographs coming soon.';
  document.querySelector('#viewer-prev').disabled=gallery.length<2;
  document.querySelector('#viewer-next').disabled=gallery.length<2;
  const pending=gallery.map((photo,i)=>{
    const figure=el('figure','','photo-frame'),button=el('button'),img=el('img');
    button.type='button';
    button.setAttribute('aria-label','View photograph '+(i+1));
    img.alt=photo.caption||project.title;
    img.loading='lazy';img.decoding='async';
    button.onclick=()=>openViewer(i);
    button.append(img);figure.append(button);
    if(photo.caption)figure.append(el('figcaption',photo.caption));
    grid.append(figure);
    return {photo,img,figure,button};
  });
  // Limit concurrent signing so larger albums don't overwhelm the storage API.
  for(let i=0;i<pending.length;i+=8){
    if(version!==routeVersion)return;
    await Promise.all(pending.slice(i,i+8).map(async ({photo,img,figure,button})=>{
      const unavailable=()=>{button.remove();figure.prepend(el('p','Photograph unavailable','photo-status'));};
      img.addEventListener('error',unavailable,{once:true});
      try{img.src=await srcFor(photo.path);}catch{unavailable();}
    }));
  }
}

async function load() {
  if(!configured){status.textContent='Photography is not available yet.';return;}
  // Pagination keeps the index scalable beyond the API's default row limit.
  const projects=[];
  for(let offset=0;;offset+=100){
    const page=await db('photo_projects','select=*&published=eq.true&order=project_date.desc.nullslast,created_at.desc,id.asc&limit=100&offset='+offset);
    projects.push(...page);
    if(page.length<100)break;
  }
  records=projects.map(makeCard);
  document.querySelector('#hub-total').textContent=records.length+' '+(records.length===1?'collection':'collections');
  await renderRoute();
  window.addEventListener('popstate',()=>renderRoute().catch(routeError));
}
load().catch(routeError);
