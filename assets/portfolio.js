const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const animate=(el,frames)=>{if(el.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches)el.animate(frames,{duration:520,easing:'cubic-bezier(.2,.75,.2,1)'})};
const dialog=$('dialog');
const theme=$('#contrast');
function applyTheme(dark){
 document.body.classList.toggle('dark',dark);
 theme.setAttribute('aria-pressed',String(dark));
}
try{applyTheme(sessionStorage.getItem('ee-dark')==='1')}catch{}
theme.onclick=()=>{
 applyTheme(!document.body.classList.contains('dark'));
 try{sessionStorage.setItem('ee-dark',document.body.classList.contains('dark')?'1':'0')}catch{}
};
if(dialog){
const photos=all('.gallery img');let current=0;
function openImage(i){
 current=(i+photos.length)%photos.length;
 const image=$('dialog img');image.src=photos[current].src;image.alt=photos[current].alt;
 if(!dialog.open)dialog.showModal();
 animate(image,[{opacity:.25},{opacity:1}]);
}
photos.forEach((p,i)=>p.parentNode.onclick=()=>openImage(i));
$('#close').onclick=()=>dialog.close();$('#back').onclick=()=>openImage(current-1);$('#forward').onclick=()=>openImage(current+1);
document.addEventListener('keydown',e=>{
 const d=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
 if(!d||e.altKey||e.metaKey)return;
 if(dialog.open)openImage(current+d);
});
}
if($('#copy'))$('#copy').onclick=async()=>{
 const email=$('.links a').textContent.split(' ')[0];
 try{await navigator.clipboard.writeText(email);$('#copy').textContent='Copied';setTimeout(()=>$('#copy').textContent='Copy',1600)}
 catch{window.prompt('Copy email address',email)}
};
