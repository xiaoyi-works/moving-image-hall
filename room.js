import * as T from './vendor/three.module.js';

const R=18, INNER=12.2, H=5.5, TAU=2*Math.PI, D=.286, PY=2.35;
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
const narrow=()=>innerWidth<820&&innerHeight>innerWidth;
const clamp=T.MathUtils.clamp;
const nearest=(value,to)=>value+Math.round((to-value)/TAU)*TAU;
const unitPlane=new T.PlaneGeometry(1,1), unitBox=new T.BoxGeometry(1,1,1);
const color=(color,more={})=>new T.MeshBasicMaterial({color,...more});
function texture(w,h,draw){
  const c=document.createElement('canvas'); c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace;return t;
}
function wallTexture(inner){
  const tex=texture(512,512,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h);
    (inner?[[0,'#28242b'],[.19,'#38333a'],[.53,'#3e383e'],[.85,'#353039'],[1,'#242127']]:[[0,'#28252c'],[.19,'#363138'],[.53,'#3e373b'],[.85,'#302b32'],[1,'#242026']]).forEach(([p,c])=>g.addColorStop(p,c));ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    const im=ctx.getImageData(0,0,w,h);let seed=581;
    for(let i=0;i<im.data.length;i+=4){seed=(1664525*seed+1013904223)>>>0;const n=(seed/4294967296-.5)*8;for(let j=0;j<3;j++)im.data[i+j]+=n}
    ctx.putImageData(im,0,0);
  });tex.wrapS=T.RepeatWrapping;tex.repeat.x=24;return tex;
}
function haloTexture(){
 return texture(256,384,(c,w,h)=>{
   c.save();c.translate(w/2,99);c.scale(1,1.36);
   const g=c.createRadialGradient(0,0,0,0,0,124);
   [[0,.93],[.14,.86],[.36,.60],[.62,.26],[.83,.075],[1,0]].forEach(([p,a])=>g.addColorStop(p,'rgba(255,193,112,'+a+')'));
   c.fillStyle=g;c.fillRect(-w/2,-h,w,h*2);c.restore();
 });
}
function mesh(parent,geometry,mat,x,y,z,w=1,h=1,d=1){
 const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
}
function labelTexture(f){
 return texture(640,126,(c)=>{
   c.fillStyle='#f8edda';c.font='500 39px "Songti SC","Noto Serif CJK SC",serif';c.fillText(f.title,4,52,610);
   c.fillStyle='#c0b2a0';c.font='22px DMMono,monospace';const s=Math.round(f.duration);
   c.fillText('FILM  '+f.id.slice(1)+'    /    '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0'),5,96);
 });
}
export async function createRoom(host,films,events){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.outputColorSpace=T.SRGBColorSpace;
 host.append(renderer.domElement);const scene=new T.Scene();scene.background=new T.Color(0x28252d);scene.fog=new T.Fog(0x28252d,11.5,40);
 const cam=new T.PerspectiveCamera(55,1,.05,92);
 function cylinder(r,height,mat,y){return mesh(scene,new T.CylinderGeometry(r,r,height,200,1,true),mat,0,y,0)}
 cylinder(R,H,color(0xffffff,{map:wallTexture(false),side:T.BackSide}),H/2);
 cylinder(INNER,H,color(0xffffff,{map:wallTexture(true)}),H/2);
 const floorTex=texture(1024,1024,(c,w)=>{
   const p=w/2,g=c.createRadialGradient(p,p,0,p,p,p);
   [[0,'#262229'],[INNER/R,'#332c31'],[.734,'#41393d'],[.851,'#474044'],[.965,'#383137'],[1,'#2f2930']].forEach(([n,col])=>g.addColorStop(n,col));
   c.fillStyle=g;c.fillRect(0,0,w,w);const im=c.getImageData(0,0,w,w);let seed=166;
   for(let i=0;i<im.data.length;i+=4){seed=(1664525*seed+1013904223)>>>0;const n=(seed/4294967296-.5)*5;for(let j=0;j<3;j++)im.data[i+j]+=n}c.putImageData(im,0,0);
   c.strokeStyle='rgba(22,18,23,.20)';c.lineWidth=.9;
   for(let k=0;k<64;k++){const a=k*TAU/64;c.beginPath();c.moveTo(p+p*.66*Math.cos(a),p+p*.66*Math.sin(a));c.lineTo(p+p*Math.cos(a),p+p*Math.sin(a));c.stroke()}
 });
 const floor=mesh(scene,new T.CircleGeometry(R,200),color(0xffffff,{map:floorTex}),0,0,0);floor.rotation.x=-Math.PI/2;
 const ceiling=mesh(scene,new T.CircleGeometry(R,160),color('#252229',{side:T.DoubleSide}),0,H,0);ceiling.rotation.x=Math.PI/2;
 for(const [r,side] of [[R-.012,T.BackSide],[INNER+.012,T.FrontSide]]){
   cylinder(r,.10,color('#221e24',{side}),.05);cylinder(r,.014,color('#655851',{side}),.11);
 }
 const halo=haloTexture(),haloMat=color(0xffffff,{map:halo,transparent:true,depthWrite:false,opacity:.82,side:T.DoubleSide});
 const brass=color('#9a7750'), black=color('#3c302a'), inset=color('#c3a276'), lamp=color('#d5ad76');
 const labels=new Map(),images=new Map(),loader=new T.TextureLoader(),frames=[],hits=[];
 const priorities=[2,23,27,13,8,21,18,14,15,32,5,11,16,30,1,22,3,4,6,7,9,10,12,17,19,20,24,25,26,28,29,31];
 const filmsById=new Map(films.map(f=>[f.id,f]));
 const findFilm=n=>filmsById.get('v'+String(n).padStart(2,'0'));
 const outerFilms=priorities.map(findFilm).filter(Boolean);
 const onOuterWall=new Set(outerFilms.map(f=>f.id));
 const innerOrder=[15,21,3,20,27,32,10,16,25,5,29,19,24,17,31,4,11,12,14,1,22,8,6,30];
 const innerFilms=innerOrder.map(findFilm).filter(Boolean);
 // Alternate the new arrivals with the existing inner-wall selection.
 const slots=innerFilms.map((_,index)=>index);
 const replaceable=slots.filter(i=>i%2===1).concat(slots.filter(i=>i%2===0).reverse());
 films.filter(f=>!onOuterWall.has(f.id)).forEach((film,index)=>{
   if(index<replaceable.length)innerFilms[replaceable[index]]=film;
   else outerFilms.push(film);
 });
 for(const f of films){
   const tex=loader.load(f.cover||('stills/'+f.id+'.jpg'),()=>invalidate());tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
   images.set(f.id,color(0xffffff,{map:tex}));labels.set(f.id,color(0xffffff,{map:labelTexture(f),transparent:true,depthWrite:false}));
 }
 function frame(f,theta,outer){
   const radius=outer?R-.036:INNER+.036,g=new T.Group(),a=(f.coverWidth||f.width)/(f.coverHeight||f.height);
   const ph=a>=1?1.65:2.21,pw=ph*a, sign=outer?1:-1;
   g.position.set(radius*Math.cos(theta),PY,radius*Math.sin(theta));g.rotation.y=outer?-Math.PI/2-theta:Math.PI/2-theta;scene.add(g);
   const glowW=Math.max(2.65,pw*1.48),glowH=3.6,glowGeo=new T.PlaneGeometry(glowW,glowH,32,1),pos=glowGeo.attributes.position;
   for(let i=0;i<pos.count;i++){const x=pos.getX(i);pos.setZ(i,sign*(radius-Math.sqrt(radius*radius-x*x)))}
   mesh(g,glowGeo,haloMat,0,ph/2-.40,.009);
   mesh(g,unitBox,black,0,-.012,.075,pw+.085,ph+.085,.105);
   mesh(g,unitBox,brass,0,0,.135,pw+.066,ph+.066,.035);
   mesh(g,unitPlane,inset,0,0,.158,pw+.025,ph+.025);
   const art=mesh(g,unitPlane,images.get(f.id),0,0,.161,pw,ph);
   mesh(g,unitPlane,labels.get(f.id),-pw/2+.635,-ph/2-.25,.095,1.27,1.27*126/640);
   mesh(g,unitBox,brass,0,ph/2+.24,.08,.035,.045,.15);
   mesh(g,unitBox,lamp,0,ph/2+.218,.18,Math.min(.63,pw*.39),.032,.045);
   const info={f,theta,outer,pw,ph,art};art.userData.frame=info;frames.push(info);hits.push(art);
 }
 outerFilms.forEach((film,i)=>frame(film,-i*TAU/outerFilms.length,true));
 innerFilms.forEach((film,i)=>frame(film,.004-i*TAU/innerFilms.length,false));
 function walk(th){return {th,r:narrow()?15.48:15.57,y:narrow()?1.95:1.91,yaw:narrow()?-.57:-.29,pitch:narrow()?-.045:-.055,fov:narrow()?68:55}}
 function startAngle(){return narrow()?.38:D}
 const trueStart=startAngle();let p=walk(trueStart),target=p.th,anim=null,focused=null,pointer=null,down=null,hover=null,active=true,dirty=true,raf=0,last=0;
 const ray=new T.Raycaster(),ndc=new T.Vector2();
 function invalidate(){dirty=true;if(!raf&&active)raf=requestAnimationFrame(draw)}
 function resize(){cam.aspect=host.clientWidth/Math.max(host.clientHeight,1);cam.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight,false);if(focused){p=focusPose(focused);anim=null}else if(!anim)p=walk(p.th);invalidate()}
 function apply(){if(cam.fov!==p.fov){cam.fov=p.fov;cam.updateProjectionMatrix()}const {th,r,y,yaw,pitch}=p,co=Math.cos(th),si=Math.sin(th);cam.position.set(r*co,y,r*si);cam.lookAt(r*co+Math.cos(yaw)*si+Math.sin(yaw)*co,y+pitch,r*si-Math.cos(yaw)*co+Math.sin(yaw)*si);cam.updateMatrixWorld()}
 function glide(end,duration){anim={from:{...p},to:end,start:performance.now(),len:reduce.matches?0:duration};target=end.th;invalidate()}
 function draw(now){
   raf=0;if(!active)return;const dt=Math.min(.08,(now-(last||now))/1000);last=now;let moving=false;
   if(anim){const t=anim.len?clamp((now-anim.start)/anim.len,0,1):1;for(const key of Object.keys(p)){const e=1-(1-t)**(key==='th'?4:key==='yaw'?2:3);p[key]=T.MathUtils.lerp(anim.from[key],anim.to[key],e)}if(t===1)anim=null;moving=true}
   else if(!focused&&Math.abs(p.th-target)>.000025){p=walk(reduce.matches?target:p.th+(target-p.th)*(1-Math.exp(-dt/.30)));moving=true}
   if(moving||dirty){apply();renderer.render(scene,cam);if(pointer&&!down)updateHover();dirty=false}
   if(moving||anim)invalidate();
 }
 function hit(x,y){ndc.set(x/host.clientWidth*2-1,1-y/host.clientHeight*2);ray.setFromCamera(ndc,cam);const h=ray.intersectObjects(hits,false)[0];return h&&h.distance<19?h.object.userData.frame:null}
 function updateHover(){if(!pointer)return;const f=hit(pointer.x,pointer.y);hover=f;host.style.cursor=f?'pointer':'grab';events.onHover(Boolean(focused===f&&f&&!anim),pointer)}
 function focusPose(fr){
   const base=narrow()?68:55,half=Math.tan(T.MathUtils.degToRad(base)/2);
   const distance=clamp(Math.max(fr.pw/(2*half*cam.aspect*.74),fr.ph/(2*half*.55)),2.9,5.05);
   const required=2*Math.atan(fr.pw/(2*(distance-.2)*cam.aspect*.88));
   return {th:nearest(fr.theta,p.th),r:fr.outer?R-distance:INNER+distance,y:PY-(narrow()?.23:.17),yaw:fr.outer?Math.PI/2:-Math.PI/2,pitch:0,fov:Math.max(base,T.MathUtils.radToDeg(required))};
 }
 function focus(fr){focused=fr;events.onFocus(fr.f);events.onHover(false);glide(focusPose(fr),950)}
 function back(){if(!focused)return false;focused=null;hover=null;events.onFocus(null);events.onHover(false);glide(walk(p.th+startAngle()),850);return true}
 function step(direction){if(back())return;const step=TAU/outerFilms.length;target=(Math.round((target-startAngle())/step)-direction)*step+startAngle();anim=null;invalidate()}
 host.addEventListener('wheel',e=>{e.preventDefault();if(back())return;const delta=(Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX)*(e.deltaMode===1?25:1);anim=null;target-=clamp(delta,-220,220)*.0013;invalidate()},{passive:false});
 host.addEventListener('pointerdown',e=>{if(e.button!==0)return;down={x:e.clientX,y:e.clientY,th:target,id:e.pointerId,moved:false};host.setPointerCapture(e.pointerId)});
 host.addEventListener('pointermove',e=>{pointer={x:e.clientX,y:e.clientY};if(!down){updateHover();return}const dx=e.clientX-down.x,dy=e.clientY-down.y;
   if(Math.max(Math.abs(dx),Math.abs(dy))>6&&!down.moved){down.moved=true;if(focused){back();down.exiting=true}}
   if(down.moved&&!down.exiting){anim=null;target=down.th+(Math.abs(dx)>Math.abs(dy)?dx:dy)*(narrow()?.0037:.0022);events.onHover(false);invalidate()}
 });
 host.addEventListener('pointerup',e=>{if(!down)return;const was=down;down=null;if(was.moved)return;const fr=hit(e.clientX,e.clientY);if(fr&&fr===focused){events.onOpen(fr.f,frameRect(fr))}else if(fr){focus(fr)}else back()});
 host.addEventListener('pointerleave',()=>{pointer=null;events.onHover(false)});host.addEventListener('pointercancel',()=>{down=null});
 function frameRect(fr){const v=new T.Vector3();const coords=[[-.5,-.5],[.5,.5],[-.5,.5],[.5,-.5]].map(([x,y])=>{v.set(x,y,0);fr.art.localToWorld(v);v.project(cam);return [(v.x+1)*host.clientWidth/2,(1-v.y)*host.clientHeight/2]});const xs=coords.map(a=>a[0]),ys=coords.map(a=>a[1]);return {left:Math.min(...xs),top:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)}}
 const obs=new ResizeObserver(()=>{if(active)resize()});obs.observe(host);resize();apply();
 p={...p,th:p.th+.12,r:p.r-.20};glide(walk(trueStart),1250);
 return {step,back,focusFilm(id){const copies=frames.filter(fr=>fr.f.id===id);copies.sort((a,b)=>Math.abs(nearest(a.theta,p.th)-p.th)-Math.abs(nearest(b.theta,p.th)-p.th));if(copies[0])focus(copies[0])},get focused(){return focused?.f},get rect(){return focused&&frameRect(focused)},setActive(value){active=value;if(value){resize();invalidate()}else{events.onHover(false);if(raf)cancelAnimationFrame(raf);raf=0}},dispose(){obs.disconnect();renderer.dispose()}};
}
