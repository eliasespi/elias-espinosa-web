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
function applyImage(img,src) {
  return new Promise((resolve,reject)=>{
    const preload = new Image();
    preload.onload = ()=>resolve(src);
    preload.onerror = reject;
    preload.src = src;
  });
}

function album(p,i) {
  const a = el('a','','photo-album');
  a.href = '/photography/?project='+encodeURIComponent(p.id);
  a.style.setProperty('--album-delay', Math.min(i, 8)*55+'ms');
  const cover = el('div','','photo-album-cover');
  const number = el('span',String(i+1).padStart(2,'0'),'photo-album-number');
  number.setAttribute('aria-hidden','true');
  const placeholder = el('span','Photographs coming soon','photo-placeholder');
  cover.append(number,placeholder);
  const caption = el('div','','photo-album-caption');
  const arrow = el('span','↗','photo-album-arrow');
  arrow.setAttribute('aria-hidden','true');
  caption.append(el('h2',p.title),arrow);
  const date = formattedDate(p);
  if(date) caption.append(el('span',date,'photo-album-date'));
  a.append(cover,caption);
  grid.append(a);
  return {p,cover,placeholder};
}

async function loadCover(record) {
  let photos;
  try { photos = await photosQuery(record.p.id,'&limit=1'); }
  catch { record.placeholder.textContent='Preview unavailable'; return null; }
  const photo = photos[0];
  if (!photo) return null;
  try {
    const img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('load',()=>record.cover.classList.add('has-photo'),{once:true});
    img.addEventListener('error',()=>{img.remove();record.placeholder.textContent='Preview unavailable';},{once:true});
    img.src = await srcFor(photo.path);
    record.cover.prepend(img);
  } catch { record.placeholder.textContent='Preview unavailable'; }
  return photo;
}

async function loadCarousel(projects) {
  if(!projects.length) return;
  const ids = encodeURIComponent('('+projects.map(p=>p.id).join(',')+')');
  const items = await db('photo_images','select=id,path,caption,project_id,position&project_id=in.'+ids+'&order=position.asc,id.asc&limit=24');
  if(!items.length) return;
  const feature = document.querySelector('#photo-feature');
  const image = document.querySelector('#photo-carousel-image');
  const caption = document.querySelector('#photo-feature-caption');
  const controls = document.querySelector('#photo-carousel-controls');
  const count = document.querySelector('#photo-count');
  let index = 0, version = 0;
  async function show(next) {
    const current = ++version;
    index = (next+items.length)%items.length;
    const slide = items[index], project = projects.find(p=>p.id===slide.project_id);
    try {
      const src = await applyImage(image,await srcFor(slide.path));
      if(current!==version) return;
      image.src=src;
      image.alt=slide.caption||project?.title||'Featured photograph';
      caption.textContent=project?.title||'';
      feature.hidden=false;
      controls.hidden=items.length<2;
      count.textContent=String(index+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');
      image.classList.remove('is-changing');
      if(!motion.matches){void image.offsetWidth;image.classList.add('is-changing');}
    } catch {
      if(current===version && feature.hidden && next===0 && items.length>1) await show(1);
    }
  }
  document.querySelector('#photo-prev').onclick=()=>show(index-1);
  document.querySelector('#photo-next').onclick=()=>show(index+1);
  await show(0);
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

async function loadCollection(project) {
  title.textContent = project.title;
  document.title = project.title+' | Photography | Elias Espinosa';
  document.querySelector('.photo-back').hidden=false;
  const date=formattedDate(project);
  if(date){subtitle.textContent=date;subtitle.hidden=false;}
  label.textContent='Photographs';
  grid.classList.remove('photo-contact-sheet');
  grid.classList.add('photo-images');
  gallery=await photosQuery(project.id);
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
    await Promise.all(pending.slice(i,i+8).map(async ({photo,img,figure,button})=>{
      const unavailable=()=>{button.remove();figure.prepend(el('p','Photograph unavailable','photo-status'));};
      img.addEventListener('error',unavailable,{once:true});
      try{img.src=await srcFor(photo.path);}catch{unavailable();}
    }));
  }
}

async function load() {
  if(!configured){status.textContent='Photography is not available yet.';return;}
  const projects=await db('photo_projects','select=*&published=eq.true&order=project_date.desc.nullslast,created_at.desc');
  const id=new URLSearchParams(location.search).get('project');
  if(id){
    const project=projects.find(x=>x.id===id);
    if(!project){status.textContent='Collection not found.';document.querySelector('.photo-back').hidden=false;return;}
    await loadCollection(project);return;
  }
  label.textContent=projects.length+' '+(projects.length===1?'collection':'collections');
  status.textContent=projects.length?'':'Collections coming soon.';
  if(!projects.length){subtitle.hidden=false;return;}
  const records=projects.map(album);
  const covers=await Promise.all(records.map(loadCover));
  const populated=projects.filter((p,i)=>covers[i]);
  subtitle.hidden=populated.length>0;
  if(populated.length) loadCarousel(populated).catch(()=>{});
}
load().catch(()=>{status.textContent='Collections unavailable. Please try again later.';});
