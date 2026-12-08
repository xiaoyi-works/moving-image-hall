const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
const video=$('video'), dialog=$('drawer'), query=$('query'), reduced=matchMedia('(prefers-reduced-motion:reduce)');
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
let films=[],byId=new Map(),room,mode='gallery',latest=null,origin='gallery',filter='all',drawerRows=[],galleryFailed=false;
let saved=new Set();try{const v=JSON.parse(localStorage.getItem('motion-hall-saved')||'[]');if(Array.isArray(v))saved=new Set(v)}catch{}
const duration=sec=>{const n=Math.round(sec);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
const cover=f=>f.cover||('stills/'+f.id+'.jpg'), file=f=>'media/'+f.id+'.mp4';
const poster=(f,lazy=false)=>{const img=new Image();img.alt='';if(lazy)img.loading='lazy';img.decoding='async';img.src=cover(f);return img};
const orientation=f=>f.width>=f.height?'横屏':'竖屏';
function setRoute(value){const hash=value==='gallery'?'#gallery':'#'+value;if(location.hash!==hash)history.pushState(null,'',hash)}
function navState(view){
 mode=view;document.body.dataset.view=view;
 $('gallery').hidden=view!=='gallery';$('indexView').hidden=view!=='index';$('playerView').hidden=view!=='player';
 room?.setActive(view==='gallery');
 for(const b of all('[data-go]')){if(b.dataset.go===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
 if(view!=='player'){video.pause();if(video.hasAttribute('src')){video.removeAttribute('src');video.load()}$('playError').hidden=true}
 document.title=view==='player'&&latest?latest.title+' · 光影回廊':view==='index'?'影片索引 · 光影回廊':'光影回廊 · Motion Hall';
}
function go(view,update=true,fromBack=false){
 if(view==='gallery'&&galleryFailed)view='index';
 const returnFilm=mode==='player'&&view==='gallery'?latest:null;
 if(dialog.open)dialog.close();navState(view);
 if(returnFilm)room?.focusFilm(returnFilm.id);
 if(view==='index'){renderGrid();if(!fromBack)$('indexView').scrollTop=0}
 if(update)setRoute(view);
}
function setFocus(f){
 document.body.classList.toggle('focused',!!f);$('floatPlay').hidden=true;
 $('heroTitle').textContent=f?f.title:'MOTION HALL';
 $('kicker').textContent=f?'选中短片':'短片放映展';
 $('subKicker').textContent=f?'FILM '+f.id.slice(1)+'  /  '+duration(f.duration):'MOVING IMAGE EXHIBITION';
 $('mainAction').querySelector('span').textContent=f?'播放短片':'浏览全部影片';
 $('mainAction').querySelector('use').setAttribute('href',f?'#play':'#diag');
 $('hint').innerHTML=f?'再次点击画框，播放短片<br>点击空处或按 Esc 返回展厅':'滚动或拖动，沿展廊漫游<br>点击画框，靠近作品';
}
function setHover(visible,pt){
 const b=$('floatPlay');if(!visible||!matchMedia('(hover:hover)').matches||mode!=='gallery'){b.hidden=true;return}
 b.hidden=false;b.style.left=pt.x+'px';b.style.top=pt.y+'px';
}
function card(f){
 const b=document.createElement('button');b.className='card';b.setAttribute('aria-label','播放《'+f.title+'》');
 const thumb=document.createElement('span');thumb.className='thumb';thumb.append(poster(f,true));const time=document.createElement('time');time.textContent=duration(f.duration);thumb.append(time);
 const t=document.createElement('strong');t.textContent=f.title;b.append(thumb,t);b.onclick=()=>openFilm(f,true,thumb.getBoundingClientRect());return b;
}
function renderGrid(){
 const q=query.value.trim().toLowerCase();const matches=films.filter(f=>(filter==='all'||(filter==='portrait')===(f.height>f.width))&&(!q||(f.title+' '+f.filename).toLowerCase().includes(q)));
 $('filmGrid').replaceChildren(...matches.map(card));$('filmCount').textContent=(matches.length===films.length?films.length:matches.length+' / '+films.length)+' 部影片';$('noResults').hidden=matches.length>0;
}
function flyer(f,from){
 if(!from||!from.width||reduced.matches)return;
 const rect=$('screen').getBoundingClientRect(),scale=Math.min(rect.width/f.width,rect.height/f.height),w=f.width*scale,h=f.height*scale;
 const end={left:rect.left+(rect.width-w)/2,top:rect.top+(rect.height-h)/2,width:w,height:h};
 const img=poster(f);img.setAttribute('aria-hidden','true');Object.assign(img.style,{position:'fixed',pointerEvents:'none',zIndex:'9',objectFit:'contain',transformOrigin:'0 0',left:end.left+'px',top:end.top+'px',width:w+'px',height:h+'px'});document.body.append(img);
 const anim=img.animate([{transform:'translate('+(from.left-end.left)+'px,'+(from.top-end.top)+'px) scale('+from.width/w+','+from.height/h+')',opacity:1},{transform:'none',opacity:0}],{duration:350,easing:'cubic-bezier(.25,.75,.25,1)'});anim.onfinish=()=>img.remove();anim.oncancel=()=>img.remove();
}
function openFilm(f,userAction=false,fromRect=null,update=true){
 if(!f)return;
 if(mode!=='player')origin=mode;
 if(dialog.open)dialog.close();latest=f;navState('player');if(update)setRoute('film/'+f.id);
 $('playerBack').querySelector('span').textContent=origin==='index'?'返回片库':'返回展厅';
 $('filmTitle').textContent=f.title;$('filmMeta').textContent=duration(f.duration)+'  /  '+orientation(f);
 const idx=films.indexOf(f),next=films[(idx+1)%films.length];$('nextFilm').querySelector('img').src=cover(next);$('nextFilm').querySelector('span').textContent=next.title;$('nextFilm').onclick=()=>openFilm(next,true);
 $('screen').style.aspectRatio=f.width+'/'+f.height;$('playError').hidden=true;video.poster=cover(f);video.src=file(f);video.preload='metadata';video.setAttribute('aria-label',f.title);video.load();
 if(userAction)video.play().catch(()=>{});
 $('playerView').scrollTop=0;syncSaved();flyer(f,fromRect);$('playerBack').focus({preventScroll:true});
}
function syncSaved(){
 const n=saved.size;$('savedCount').hidden=!n;$('savedCount').textContent=n;
 if(latest){const yes=saved.has(latest.id);$('saveFilm').setAttribute('aria-pressed',String(yes));$('saveFilm').querySelector('span').textContent=yes?'已加入待看':'加入待看'}
 if(dialog.open)renderSaved();
}
function toggleSave(id){if(saved.has(id))saved.delete(id);else saved.add(id);try{localStorage.setItem('motion-hall-saved',JSON.stringify([...saved]))}catch{}syncSaved()}
function renderSaved(){
 drawerRows=[...saved].map(id=>byId.get(id)).filter(Boolean);
 const rows=drawerRows.map(f=>{const row=document.createElement('div');row.className='saved-row';const go=document.createElement('button'),remove=document.createElement('button'),t=document.createElement('span');t.textContent=f.title;go.append(poster(f,true),t);go.onclick=()=>openFilm(f,true);remove.className='remove';remove.innerHTML=icon('close');remove.setAttribute('aria-label','移除《'+f.title+'》');remove.onclick=()=>toggleSave(f.id);row.append(go,remove);return row});
 if(!rows.length){const p=document.createElement('p');p.textContent='片单还是空的。播放短片时，点「加入待看」就能在这里找到它。';rows.push(p)}
 $('savedFilms').replaceChildren(...rows);
}
function openSearch(){go('index');query.focus()}
all('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
all('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;all('[data-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===b)));renderGrid()});
$('previous').onclick=()=>room?.step(-1);$('next').onclick=()=>room?.step(1);
$('mainAction').onclick=()=>room?.focused?openFilm(room.focused,true,room.rect):go('index');$('floatPlay').onclick=()=>openFilm(room?.focused,true,room?.rect);
$('searchButton').onclick=openSearch;query.oninput=renderGrid;$('watchlistButton').onclick=()=>{dialog.showModal();renderSaved()};$('closeDrawer').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()});
$('saveFilm').onclick=()=>latest&&toggleSave(latest.id);$('playerBack').onclick=()=>go(origin);$('retry').onclick=()=>{if(latest){$('playError').hidden=true;video.load();video.play().catch(()=>{})}};
video.addEventListener('error',()=>{if(mode==='player'&&video.hasAttribute('src'))$('playError').hidden=false});video.addEventListener('canplay',()=>{$('playError').hidden=true});
document.addEventListener('keydown',e=>{
 if(dialog.open)return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch();return}
 if(e.key==='Escape'){if(mode==='player')go(origin);else if(mode==='index')go('gallery');else room?.back();return}
 if(mode!=='gallery'||['INPUT','VIDEO'].includes(e.target.tagName))return;
 if(['ArrowDown','ArrowRight','ArrowLeft','ArrowUp'].includes(e.key)){e.preventDefault();room?.step(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)}
 if(e.key==='Enter'&&e.target.tagName!=='BUTTON'&&room?.focused)openFilm(room.focused,true,room.rect);
});
function route(){
 const hash=location.hash.slice(1);
 if(hash.startsWith('film/')&&byId.has(hash.slice(5))){openFilm(byId.get(hash.slice(5)),false,null,false);return}
 if(hash==='stills'){go('index',false,true);requestAnimationFrame(()=>$('stills').scrollIntoView({block:'start'}));return}
 go(hash==='index'?'index':'gallery',false,true);
}
window.addEventListener('popstate',()=>{if(films.length)route()});
try{
 const res=await fetch('films.json');if(!res.ok)throw Error('films');films=await res.json();byId=new Map(films.map(f=>[f.id,f]));saved=new Set([...saved].filter(id=>byId.has(id)));syncSaved();
 await document.fonts.load('14px DMMono');
 try{const mod=await import('./room.js');room=await mod.createRoom($('room'),films,{onFocus:setFocus,onHover:setHover,onOpen:(f,rect)=>openFilm(f,true,rect)})}
 catch(e){console.warn('3D renderer unavailable',e);galleryFailed=true;all('[data-go="gallery"]').forEach(b=>{if(!b.classList.contains('brand'))b.hidden=true})}
 route();document.body.classList.add('ready');
}catch(e){$('loading').textContent='展厅载入失败，请刷新重试。';console.error(e)}
