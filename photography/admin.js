import {request,db,setToken,imageUrl,objectPath,el,albumAction} from './api.js?v=6';
const login=document.querySelector('#login'),editor=document.querySelector('#editor'),notice=document.querySelector('#notice'),projects=document.querySelector('#projects');
let busy=false,activeId=null; const library=document.querySelector('#library'),search=document.querySelector('#search'),dialog=document.querySelector('#new-dialog'); let collections=[];
function say(s){notice.textContent=s}
function button(label,action){const b=el('button',label);b.type='button';b.onclick=()=>run(action);return b}
async function run(action){if(busy)return;busy=true;editor.setAttribute('aria-busy','true');document.body.classList.add('working');try{await action()}catch(e){say(e.message+' Please try again or sign in again.')}finally{busy=false;editor.removeAttribute('aria-busy');document.body.classList.remove('working')}}
async function signOut(){try{await request('/auth/v1/logout',{method:'POST'})}catch{}setToken('');editor.hidden=true;login.hidden=false;projects.replaceChildren();library.replaceChildren();activeId=null;login.reset();say('Signed out.')}
if(location.protocol!=='https:'){login.hidden=true;say('HTTPS is required. Do not enter your password over HTTP.')}
login.onsubmit=e=>{e.preventDefault();run(async()=>{if(location.protocol!=='https:')throw Error('HTTPS required.');const form=new FormData(login);const session=await request('/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.get('email'),password:form.get('password')})});setToken(session.access_token);login.reset();const allowed=await db('photo_admins','select=user_id');if(!allowed.length){await signOut();throw Error('This account is not authorized.')}login.hidden=true;editor.hidden=false;say('Signed in.');await render()})};
document.querySelector('#logout').onclick=()=>run(signOut);
function dateFields(form,date='',precision='month'){
 const label=el('label','Date format'),mode=el('select');mode.name='precision';
 for(const [value,name] of [['month','Month and year'],['day','Full date']]){const option=el('option',name);option.value=value;mode.append(option)}
 mode.value=precision;mode.querySelector('[value="'+precision+'"]').defaultSelected=true;label.append(mode);
 const dateLabel=el('label','Date'),input=el('input');input.name='date';
 function sync(){const old=input.value;input.type=mode.value==='month'?'month':'date';input.value=old?(mode.value==='month'?old.slice(0,7):old.length===7?old+'-01':old):''}
 sync();input.value=mode.value==='month'?date.slice(0,7):date;mode.onchange=sync;dateLabel.append(input);
 form.append(label,dateLabel);
}
function datePayload(f){const value=String(f.get('date')||''),precision=f.get('precision')==='month'?'month':'day';return {project_date:value?(precision==='month'?value+'-01':value):null,date_precision:precision}}
const create=document.querySelector('#create');dateFields(create);
document.querySelector('#create').onsubmit=e=>{e.preventDefault();run(async()=>{const f=new FormData(e.target);const created=await db('photo_projects','',{method:'POST',body:JSON.stringify({title:String(f.get('title')).trim(),...datePayload(f)})});activeId=created[0].id;dialog.close();e.target.reset();e.target.elements.precision.dispatchEvent(new Event('change'));await render();say('Folder created.')})};
const projectQuery=id=>'id=eq.'+encodeURIComponent(id);
const imageQuery=id=>'id=eq.'+encodeURIComponent(id);
async function removeFile(path){await request('/storage/v1/object/photography/'+objectPath(path),{method:'DELETE'})}
document.querySelector('#new').onclick=()=>{dialog.showModal();create.elements.title.focus()};
document.querySelector('#cancel').onclick=()=>dialog.close();
search.oninput=()=>renderLibrary();
function renderLibrary(){
 library.replaceChildren();const q=search.value.toLowerCase().trim();
 for(const p of collections.filter(p=>p.title.toLowerCase().includes(q))){
  const b=el('button','','collection-row');b.type='button';b.setAttribute('aria-pressed',String(p.id===activeId));
  b.append(el('strong',p.title),el('small',(p.published?'Published':'Draft')+(p.password_protected?' · Password protected':'')));b.onclick=()=>run(async()=>{if(document.querySelector('#projects form[data-dirty]')&&!confirm('Discard unsaved edits?'))return;activeId=p.id;await render()});library.append(b)
 }
 if(!library.children.length)library.append(el('p',q?'No matching folders.':'No folders yet.','muted'));
}
async function render(){
 const rows=await db('photo_projects','select=*&order=created_at.desc');projects.replaceChildren();
 collections=rows;if(!rows.some(p=>p.id===activeId))activeId=rows[0]?.id||null;renderLibrary();
 if(!activeId){const empty=el('div','','empty');empty.append(el('h2','Your photography library'),el('p','Create a folder to organize and publish your photographs.'),button('New folder',async()=>dialog.showModal()));projects.append(empty);return}
 for(const p of rows.filter(p=>p.id===activeId)){
 const item=el('section','','studio-item'),title=el('h2',p.title),state=el('p',(p.published?'Published':'Draft')+(p.password_protected?' · Password protected':''));
 const actions=el('div','','studio-actions');
 actions.append(button(p.published?'Unpublish':'Publish folder',async()=>{if(!p.published&&!confirm('Publish this folder to your public portfolio?'))return;await db('photo_projects',projectQuery(p.id),{method:'PATCH',body:JSON.stringify({published:!p.published})});await render()}));
 const rename=el('form'),label=el('label','Folder name'),input=el('input');input.value=p.title;input.required=true;input.maxLength=200;label.append(input);const save=el('button','Save name');rename.append(label,save);rename.onsubmit=e=>{e.preventDefault();run(async()=>{await db('photo_projects',projectQuery(p.id),{method:'PATCH',body:JSON.stringify({title:input.value.trim()})});await render()})};
 const dateEdit=el('form');dateFields(dateEdit,p.project_date||'',p.date_precision||'day');dateEdit.append(el('button','Save date'));dateEdit.onsubmit=e=>{e.preventDefault();run(async()=>{await db('photo_projects',projectQuery(p.id),{method:'PATCH',body:JSON.stringify(datePayload(new FormData(dateEdit)))});await render();say('Date saved.')})};
 const access=el('section','','album-access');
 const accessHeading=el('div','','album-access-heading');
 accessHeading.append(el('h3','Album access'),el('span',p.password_protected?'Password protected':'Public access','album-access-badge'));
 const accessText=el('p',p.password_protected?'Visitors need the shared password to see any photographs. You can change it below.':'Anyone can view photographs in this folder when it is published. Set a password to restrict access.','muted');
 const passwordForm=el('form','','album-password-form');
 const passwordLabel=el('label',p.password_protected?'New album password':'Album password');
 const passwordInput=el('input');passwordInput.type='password';passwordInput.name='albumPassword';passwordInput.autocomplete='new-password';passwordInput.required=true;passwordInput.minLength=8;passwordInput.maxLength=72;
 passwordLabel.append(passwordInput);
 const show=el('label','','album-show-password'),showBox=el('input');showBox.type='checkbox';showBox.onchange=()=>{passwordInput.type=showBox.checked?'text':'password'};show.append(showBox,el('span','Show password'));
 const savePassword=el('button',p.password_protected?'Change password':'Enable password protection');
 savePassword.className='primary';savePassword.type='submit';
 passwordForm.append(passwordLabel,show,savePassword);
 passwordForm.onsubmit=e=>{e.preventDefault();run(async()=>{
   const password=passwordInput.value;
   if(password.length<8||new TextEncoder().encode(password).length>72)throw Error('Use at least 8 characters and at most 72 bytes.');
   const result=await albumAction('set_password',p.id,{password});
   passwordInput.value='';
   if(result.status!=='ok')throw Error('Unable to save password protection.');
   await render();say('Password protection saved.');
 })};
 const accessActions=el('div','','album-access-actions');
 const copyLink=button('Copy album link',async()=>{
   await navigator.clipboard.writeText(new URL('/photography/?project='+encodeURIComponent(p.id),location.origin).href);say('Album link copied. Share the password separately.');
 });
 accessActions.append(copyLink);
 if(p.password_protected)accessActions.append(button('Remove password protection',async()=>{
   if(!confirm('Remove the password? If this folder is published, anyone will be able to view its photographs.'))return;
   const result=await albumAction('set_password',p.id,{password:null});
   if(result.status!=='ok')throw Error('Unable to remove password protection.');
   await render();say('Password protection removed.');
 }));
 access.append(accessHeading,accessText,passwordForm,el('p','Passwords cannot be recovered after saving; keep a copy to share.','muted'),accessActions);
 const photos=await db('photo_images','select=*&project_id=eq.'+encodeURIComponent(p.id)+'&order=position.asc,id.asc');
 actions.append(button('Delete folder',async()=>{if(!confirm('Delete this folder and its photographs?'))return;for(const photo of photos)await removeFile(photo.path);await db('photo_projects',projectQuery(p.id),{method:'DELETE'});await render()}));
 const upload=el('form'),uploadLabel=el('label','Add photos'),files=el('input');files.type='file';files.multiple=true;files.accept='image/jpeg,image/png,image/webp,image/avif';files.required=true;uploadLabel.append(files);upload.className='upload-zone';uploadLabel.append(el('span','Choose photos or drop them here','muted'));upload.append(uploadLabel,el('button','Upload photos'));files.onchange=()=>say(files.files.length+' photos selected. Click Upload photos to add them.');upload.ondragover=e=>{e.preventDefault();upload.classList.add('dragging')};upload.ondragleave=()=>upload.classList.remove('dragging');upload.ondrop=e=>{e.preventDefault();upload.classList.remove('dragging');files.files=e.dataTransfer.files;files.dispatchEvent(new Event('change'))};
 upload.onsubmit=e=>{e.preventDefault();run(async()=>{const batch=[...files.files];if(!batch.length)return;for(const f of batch){if(!['image/jpeg','image/png','image/webp','image/avif'].includes(f.type)||f.size>20971520)throw Error('Use JPEG, PNG, WebP or AVIF under 20 MB.')}let pos=Math.max(-1,...photos.map(x=>x.position))+1;let count=0;for(const file of batch){if(!['image/jpeg','image/png','image/webp','image/avif'].includes(file.type)||file.size>20971520)throw Error('Use JPEG, PNG, WebP or AVIF under 20 MB.');const path=p.id+'/'+crypto.randomUUID()+'.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'}[file.type]);await request('/storage/v1/object/photography/'+objectPath(path),{method:'POST',headers:{'Content-Type':file.type},body:file});try{await db('photo_images','',{method:'POST',body:JSON.stringify({project_id:p.id,path,position:pos++})})}catch(e){await removeFile(path).catch(()=>{});throw e}say('Uploading '+(++count)+' of '+batch.length+' photos…')}await render();say(count+' photos uploaded.')})};
 const heading=el('div','','detail-heading');heading.append(title,state,actions);const details=el('div','','details');details.append(rename,dateEdit);item.append(heading,details,access,el('h3','Photos ('+photos.length+')'),upload);const photoGrid=el('div','','photo-grid');item.append(photoGrid);
 for(let i=0;i<photos.length;i++){const photo=photos[i],row=el('div','','studio-photo'),img=el('img');img.alt=photo.caption||'';try{img.src=await imageUrl(photo.path)}catch{}const cap=el('input');cap.value=photo.caption||'';cap.placeholder='Caption / alt text';cap.setAttribute('aria-label','Photo caption');img.loading='lazy';row.append(img,cap,button('Save caption',async()=>{await db('photo_images',imageQuery(photo.id),{method:'PATCH',body:JSON.stringify({caption:cap.value})});say('Caption saved.')}),button('Delete',async()=>{if(!confirm('Delete this photograph?'))return;await removeFile(photo.path);await db('photo_images',imageQuery(photo.id),{method:'DELETE'});await render()}));if(i>0)row.append(button('Move up',async()=>{const prev=photos[i-1];await db('photo_images',imageQuery(photo.id),{method:'PATCH',body:JSON.stringify({position:prev.position})});await db('photo_images',imageQuery(prev.id),{method:'PATCH',body:JSON.stringify({position:photo.position})});await render()}));if(i<photos.length-1)row.append(button('Move down',async()=>{const next=photos[i+1];await db('photo_images',imageQuery(photo.id),{method:'PATCH',body:JSON.stringify({position:next.position})});await db('photo_images',imageQuery(next.id),{method:'PATCH',body:JSON.stringify({position:photo.position})});await render()}));photoGrid.append(row)}
 projects.append(item); for(const form of item.querySelectorAll('form:not(.upload-zone)'))form.addEventListener('input',()=>form.dataset.dirty='true');
 }
}
