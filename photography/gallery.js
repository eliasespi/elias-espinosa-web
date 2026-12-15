import {configured,db,imageUrl,el,albumAction} from './api.js?v=6';

const status = document.querySelector('#status');
const grid = document.querySelector('#collections');
const title = document.querySelector('#collection-title');
const subtitle = document.querySelector('#collection-subtitle');
const label = document.querySelector('#archive-label');
const viewer = document.querySelector('#viewer');
const large = document.querySelector('#large-photo');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const signed = new Map();
const lockPanel=document.querySelector('#album-lock');
const unlockForm=document.querySelector('#album-unlock');
const unlockInput=document.querySelector('#album-password');
const unlockFeedback=document.querySelector('#album-unlock-feedback');
const unlockButton=document.querySelector('#album-unlock-submit');
let unlockSession=null;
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
let records = [], selected = null, routeVersion = 0;
let coverObserver, revealObserver;

function folderHref(id) { return '/photography/?project='+encodeURIComponent(id); }
function makeCard(project,i) {
  const card = el('a','','hub-card');
  card.href=folderHref(project.id);
  card.style.setProperty('--cover-delay',String((i%3)*55)+'ms');
  card.setAttribute('aria-label','Open '+project.title);
  const paper = el('span','','hub-card-paper');
  const overlay = el('span','','hub-card-label');
  const date = formattedDate(project);
  const state = el('span',date ? date+' · Coming soon' : 'Coming soon','hub-card-state');
  overlay.append(el('span',project.title,'hub-card-wordmark'),state);
  if(project.password_protected){
    card.classList.add('is-protected');
    card.setAttribute('aria-label','Open password-protected album '+project.title);
    state.textContent='Password protected';
  }
  card.append(paper,overlay);
  card.addEventListener('click',event=>intercept(event,()=>navigate(project.id)));
  const tab = el('button',project.title);
  tab.type='button';
  tab.onclick=()=>{card.scrollIntoView({block:'center',behavior:motion.matches?'instant':'smooth'});card.focus({preventScroll:true});};
  track.append(card);
  indexNav.append(tab);
  return {project,card,tab,state,coverPromise:null};
}
function loadCover(record) {
  if(record.project.password_protected) return Promise.resolve();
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
// Load cover images only as their rows approach the viewport.
function watchCovers() {
  if(coverObserver)return;
  const byCard = new Map(records.map(record=>[record.card,record]));
  if('IntersectionObserver' in window){
    coverObserver=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        coverObserver.unobserve(entry.target);
        const record=byCard.get(entry.target);
        if(record)loadCover(record);
      }
    },{rootMargin:'300px 0px',threshold:0});
    records.forEach(record=>coverObserver.observe(record.card));
    if(!motion.matches){
      revealObserver=new IntersectionObserver(entries=>{
        for(const entry of entries){
          if(!entry.isIntersecting)continue;
          revealObserver.unobserve(entry.target);
          entry.target.classList.add('is-revealed');
        }
      },{threshold:.12});
      records.forEach(record=>revealObserver.observe(record.card));
    }
  }else records.forEach(loadCover);
}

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
  const id=new URLSearchParams(location.search).get('project');
  if(viewer.open) viewer.close();
  grid.replaceChildren();
  gallery=[];
  unlockSession=null;
  lockPanel.hidden=true;
  unlockForm.reset();
  unlockFeedback.textContent='';
  unlockButton.disabled=false;
  status.textContent='';
  subtitle.hidden=true;
  if(id){
    const record=records.find(r=>r.project.id===id);
    hub.hidden=true;archive.hidden=false;backLink.hidden=false;
    if(!record){archive.hidden=true;title.textContent='Photography';status.textContent='Collection not found.';return;}
    selected=record;
    if(scroll) window.scrollTo({top:0,behavior:'instant'});
    await loadCollection(record.project,version);
    if(scroll&&version===routeVersion) title.focus({preventScroll:true});
  }else{
    title.textContent='Photography';
    document.title='Photography | Elias Espinosa';
    backLink.hidden=true;archive.hidden=true;
    hub.hidden=false;
    stage.hidden=!records.length;
    document.querySelector('.hub-directory').hidden=!records.length;
    if(!records.length){status.textContent='Collections coming soon.';subtitle.textContent='Coming soon.';subtitle.hidden=false;}
    else watchCovers();
    if(scroll){
      if(selected){selected.card.scrollIntoView({block:'center',behavior:'instant'}); selected.card.focus({preventScroll:true});}
      else {window.scrollTo({top:0,behavior:'instant'}); title.focus({preventScroll:true});}
    }
  }
}

async function showViewer(index) {
  if(!gallery.length) return;
  viewerIndex=(index+gallery.length)%gallery.length;
  const photo=gallery[viewerIndex], version=++viewerVersion;
  document.querySelector('#viewer-count').textContent=(viewerIndex+1)+' / '+gallery.length;
  document.querySelector('#viewer-caption').textContent=photo.caption||'';
  large.alt=photo.caption||title.textContent;
  large.classList.remove('is-developed');
  large.removeAttribute('src');
  try {
    const src=await srcForPhoto(photo);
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
large.addEventListener('load',()=>{
  if(viewer.open&&large.hasAttribute('src')&&large.naturalWidth)large.classList.add('is-developed');
});
large.addEventListener('error',()=>{
  if(viewer.open&&large.hasAttribute('src'))document.querySelector('#viewer-caption').textContent='Photograph unavailable. Please try again.';
});
viewer.addEventListener('close',()=>{viewerVersion++;large.classList.remove('is-developed');large.removeAttribute('src');});
viewer.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'){event.preventDefault();showViewer(viewerIndex-1);}
  if(event.key==='ArrowRight'){event.preventDefault();showViewer(viewerIndex+1);}
});
viewer.addEventListener('click',event=>{if(event.target===viewer) viewer.close();});

async function srcForPhoto(photo) {
  if(!photo.protected) return srcFor(photo.path);
  const session=unlockSession;
  if(!session) throw Error('Album is locked.');
  if(photo.src&&photo.expiresAt>Date.now()) return photo.src;
  const result=await albumAction('image',session.album,{token:session.token,photo:photo.id});
  if(result.status!=='ok'||unlockSession!==session) throw Error('Album access expired.');
  photo.src=result.photo.src;
  photo.expiresAt=result.photo.expiresAt;
  return photo.src;
}

async function loadCollection(project,version) {
  title.textContent=project.title;
  document.title=project.title+' | Photography | Elias Espinosa';
  backLink.hidden=false;
  const date=formattedDate(project);
  if(date){subtitle.textContent=date;subtitle.hidden=false;}
  label.textContent='Photographs';
  if(project.password_protected){
    archive.hidden=true;
    lockPanel.hidden=false;
    status.textContent='';
    return;
  }
  status.textContent='Loading photographs…';
  const photos=await photosQuery(project.id);
  await renderPhotos(project,version,photos);
}

unlockForm.addEventListener('submit',async event=>{
  event.preventDefault();
  if(unlockButton.disabled||!selected?.project.password_protected)return;
  const project=selected.project, version=routeVersion;
  const password=unlockInput.value;
  unlockButton.disabled=true;
  unlockFeedback.textContent='Checking password…';
  try {
    const result=await albumAction('unlock',project.id,{password});
    if(version!==routeVersion)return;
    unlockInput.value='';
    if(result.status==='limited'){unlockFeedback.textContent='Too many attempts. Please try again in five minutes.';return;}
    if(result.status!=='ok'){unlockFeedback.textContent='That password was incorrect or this album is unavailable.';unlockInput.focus();return;}
    const session={album:project.id,token:result.token};
    unlockSession=session;
    unlockFeedback.textContent='Loading photographs…';
    const photos=[];
    let offset=0;
    do {
      const page=await albumAction('photos',project.id,{token:session.token,offset});
      if(version!==routeVersion||unlockSession!==session)return;
      if(page.status!=='ok')throw Error('Unable to load the protected collection.');
      photos.push(...page.photos.map(photo=>({...photo,protected:true})));
      offset=page.nextOffset;
    }while(offset!==null);
    lockPanel.hidden=true;
    archive.hidden=false;
    unlockFeedback.textContent='';
    await renderPhotos(project,version,photos);
    if(version===routeVersion)title.focus({preventScroll:true});
  }catch{
    if(version===routeVersion){unlockSession=null;gallery=[];grid.replaceChildren();archive.hidden=true;lockPanel.hidden=false;unlockFeedback.textContent='Unable to unlock the album. Please try again.';}
  }finally{
    if(version===routeVersion)unlockButton.disabled=false;
  }
});

async function renderPhotos(project,version,photos){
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
    img.addEventListener('load',()=>img.classList.add('is-developed'),{once:true});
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
      try{img.src=await srcForPhoto(photo);}catch{unavailable();}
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
  // Balance incomplete final rows without gaps: 5→3+2, 7→3+2+2.
  const remainder=records.length%3;
  if(records.length===1)records[0].card.classList.add('hub-card--full');
  else if(remainder===2)records.slice(-2).forEach(r=>r.card.classList.add('hub-card--half'));
  else if(remainder===1)records.slice(-4).forEach(r=>r.card.classList.add('hub-card--half'));
  document.querySelector('#hub-total').textContent=records.length+' '+(records.length===1?'collection':'collections');
  await renderRoute();
  window.addEventListener('popstate',()=>renderRoute().catch(routeError));
}
load().catch(routeError);

