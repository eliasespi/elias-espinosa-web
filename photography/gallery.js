import {configured,db,imageUrl,el} from './api.js?v=5';
const status=document.querySelector('#status');
const grid=document.querySelector('#collections');
const viewer=document.querySelector('#viewer');
document.querySelector('#close-viewer').onclick=()=>viewer.close();
async function loadCarousel(projects){
  if(!projects.length)return;
  const ids=encodeURIComponent('('+projects.map(p=>p.id).join(',')+')');
  const photos=await db('photo_images','select=id,path,caption,project_id,position&project_id=in.'+ids+'&order=position.asc,id.asc&limit=24');
  const slides=await Promise.all(photos.map(async photo=>{
    try{return {...photo,src:await imageUrl(photo.path)}}catch{return null}
  }));
  const items=slides.filter(Boolean);
  if(!items.length)return;
  const carousel=document.querySelector('#photo-carousel');
  const image=document.querySelector('#photo-carousel-image');
  const controls=document.querySelector('#photo-carousel-controls');
  const count=document.querySelector('#photo-count');
  let index=0,version=0;
  function show(next){
    index=(next+items.length)%items.length;
    const slide=items[index],current=++version;
    const preload=new Image();
    preload.onload=()=>{
      if(current!==version)return;
      image.src=slide.src;
      image.alt=slide.caption||projects.find(p=>p.id===slide.project_id)?.title||'Featured photograph';
      carousel.hidden=false;
      controls.hidden=items.length<2;
      count.textContent=(index+1)+' / '+items.length;
      document.querySelector('.photo-coming-soon').hidden=true;
    };
    preload.src=slide.src;
  }
  document.querySelector('#photo-prev').onclick=()=>show(index-1);
  document.querySelector('#photo-next').onclick=()=>show(index+1);
  show(0);
}
async function load(){
  if(!configured) return;
  status.textContent='Loading collections…';
  const projects=await db('photo_projects','select=*&published=eq.true&order=project_date.desc');
  const id=new URLSearchParams(location.search).get('project');
  if(id){
    document.querySelector('.photo-coming-soon')?.setAttribute('hidden','');
    const p=projects.find(x=>x.id===id);
    if(!p){status.textContent='Collection not found.';return}
    document.querySelector('#collection-title').textContent=p.title;
    document.title=p.title+' | Photography | Elias Espinosa';
    const back=el('a','← Photography','photo-back text-link');
    back.href='/photography/'; grid.before(back);
    const photos=await db('photo_images','select=*&project_id=eq.'+encodeURIComponent(id)+'&order=position.asc,id.asc');
    status.textContent=photos.length?'':'No photographs yet.';
    grid.classList.add('photo-images');
    for(const photo of photos){
      const figure=el('figure','','photo-frame'),button=el('button'),img=el('img');
      img.alt=photo.caption||p.title;img.loading='lazy';img.src=await imageUrl(photo.path);
      button.onclick=()=>{const large=document.querySelector('#large-photo');large.src=img.src;large.alt=img.alt;viewer.showModal()};
      button.append(img);figure.append(button);
      if(photo.caption)figure.append(el('figcaption',photo.caption));
      grid.append(figure);
    }
    return;
  }
  loadCarousel(projects).catch(()=>{});
  status.textContent=projects.length?'':'No collections yet.';
  projects.forEach((p,i)=>{
    const a=el('a','','photo-collection-link');
    a.href='/photography/?project='+encodeURIComponent(p.id);
    const year=p.project_date?new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',...(p.date_precision==='month'?{}:{day:'numeric'}),timeZone:'UTC'}).format(new Date(p.project_date+'T00:00:00Z')):'';
    a.append(el('span',String(i+1).padStart(2,'0'),'project-accordion-number'),el('h2',p.title),el('span',year,'photo-collection-meta'),el('span','→','photo-arrow'));
    grid.append(a);
  });
}
load().catch(()=>{status.textContent='Collections unavailable.'});
