'use strict';
const $=s=>document.querySelector(s), canvas=$('canvas'), ctx=canvas.getContext('2d');
const resetButton=$('#reset');
const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
function display(id,value,width=3){
 const out=$(id);
 const digits=value<0?'-'+String(Math.min(-value,99)).padStart(2,'0'):String(Math.min(value,999)).padStart(width,'0');
 if(out.dataset.value===digits)return;
 out.dataset.value=digits;
 out.setAttribute('aria-label',out.title+' '+value);
 out.innerHTML=[...digits].map(d=>{
  const on=d==='-'?'g':segments[d];
  const bars=['M2 0h16l-4 4H6z','M19 1v17l-4-2V5z','M19 20v17l-4-4V22z','M2 38h16l-4-4H6z','M1 20v17l4-4V22z','M1 1v17l4-2V5z','M2 19l4-2h8l4 2-4 2H6z'];
  return '<svg viewBox="0 0 20 38" aria-hidden="true">'+bars.map((p,i)=>'<path fill="'+(on.includes('abcdefg'[i])?'#ff1616':'#390606')+'" d="'+p+'"/>').join('')+'</svg>';
 }).join('');
}
const normals=[[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const mul=(a,k)=>a.map(v=>v*k);
function rotate(v,n,r){
 const c=Math.cos(r);
 return add(add(mul(v,c),cross(n,v),Math.sin(r)),n,dot(n,v)*(1-c));
}
function basis(n){
 const u=Math.abs(n[1])>.5?[1,0,0]:[n[2],0,-n[0]];
 return [u,cross(u,n)];
}
const menu=$('#mode');
try{
 const saved=localStorage.getItem('cubemine.mode');
 if([...menu.options].some(o=>o.value===saved))menu.value=saved;
}catch{}
let size,edge,mega,axes,mineCount,stepAngle,span;
let tiles,phase,elapsed,next,turn,opened,hit,dirty=true;
let camera,zoom,hover,polygons=[],W,H,D,S,X,Y;
let lossTime=0,blast=null;
let celebration=null;
const revealSeconds=1.25;
function home(){
 const yaw=menu.value==='mega'?.16:.65,pitch=.46;
 const right=[Math.cos(yaw),0,-Math.sin(yaw)],up=[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)];
 camera=[right,up,cross(right,up)];zoom=1;hover=null;dirty=true;
}
function reset(){
 sfx.stop();
 celebration=null;
 if(blast){
  canvas.classList.remove('falling');
  resize();
 }
 lossTime=0;blast=null;drag=null;clearTimeout(hold);
 home();tiles=[];phase='ready';elapsed=opened=0;next=10000;hit=null;
 mega=menu.value==='mega'?makeMega():null;
 size=mega?6:Number(menu.value);
 edge=size-1;span=mega?10.6:11.3*size/6;
 axes=mega?mega.axes:normals;
 stepAngle=mega?2*Math.PI/5:Math.PI/2;
 if(mega)tiles=mega.cells;
 else for(const n of normals){
  const [u,v]=basis(n);
  for(let a=-edge;a<=edge;a+=2)for(let b=-edge;b<=edge;b+=2){
   tiles.push({p:add(add(mul(n,edge),u,a),v,b),n,inkRight:u,open:false,mine:false,flag:false});
  }
 }
 mineCount=Math.round(tiles.length*.15);
 $('#info').textContent=tiles.length+'칸 · 지뢰 '+mineCount+'개';
 neighbors();turn=randomTurn(axes);statusUpdate();
 resetButton.dataset.state='ready';resetButton.title='새 게임';display('#time',0);display('#remaining',10,2);
}
function randomTurn(options){
 return {axis:options[Math.floor(Math.random()*options.length)],sign:Math.random()<.5?-1:1};
}
function neighbors(){
 if(mega)return megaNeighbors();
 // Centers use half-cell units. Folded diagonal neighbors are six squared units apart.
 for(const t of tiles)t.center=add(t.p,t.n);
 for(const t of tiles){
  t.near=tiles.filter(o=>{
   if(o===t)return false;
   const d=add(t.center,o.center,-1);return dot(d,d)<=8;
  });
  t.count=t.near.filter(o=>o.mine).length;
 }
}
function plant(first){
 const pool=tiles.filter(t=>t!==first&&!first.near.includes(t));
 for(let i=0;i<mineCount;i++)pool.splice(Math.floor(Math.random()*pool.length),1)[0].mine=true;
 neighbors();phase='playing';last=performance.now();
}
function act(t,flag){
 if(!t||t.open||phase==='over'||phase==='turning')return;
 if(flag){t.flag=!t.flag;sfx.play(t.flag?'flag':'unflag')}
 else{
  if(t.flag)return;
  if(phase==='ready')plant(t);
  if(t.mine){hit=t;finish(false);return}
  const before=opened,queue=[t];
  while(queue.length){
   const o=queue.pop();
   if(o.open||o.flag||o.mine)continue;
   o.open=true;opened++;
   if(!o.count)queue.push(...o.near);
  }
  if(opened===tiles.length-mineCount){finish(true);return}
  sfx.play('open',opened-before);
 }
 statusUpdate();dirty=true;
}
function finish(won){
 sfx.play(won?'win':'mine');
 last=performance.now();
 if(won)celebration=makeFireworks();
 phase='over';dirty=true;if(won)for(const t of tiles)if(t.mine)t.flag=true;
 statusUpdate();
 resetButton.dataset.state=won?'won':'lost';
 resetButton.title=(won?'성공!':'게임 오버')+' · 새 게임';
}
function makeFireworks(){
 const bursts=[
  [.23,.21,.24,'#ea1848'],[.77,.23,.51,'#124bfd'],
  [.47,.14,.89,'#ec7800'],[.16,.58,1.18,'#008d65'],
  [.84,.55,1.43,'#a022db'],[.3,.26,1.96,'#174cff'],
  [.7,.25,2.04,'#ed1741'],[.5,.17,2.22,'#ef8500']
 ].map(([x,y,start,color])=>({
  x,y,start,color,fired:false,
  sparks:Array.from({length:36},(_,i)=>{
   const angle=i*Math.PI/18+Math.random()*.07;
   const speed=(i%2?.16:.105)*(.85+Math.random()*.3);
   return {dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed,life:.7+Math.random()*.46};
  })
 }));
 return {time:0,bursts};
}
function drawFireworks(dt){
 celebration.time+=dt;
 ctx.save();
 const pixel=Math.max(2,Math.round(W/165));
 function spark(x,y,color,size){
  ctx.fillStyle=color;
  ctx.fillRect(Math.round(x*W-size/2),Math.round(y*H-size/2),size,size);
 }
 for(const burst of celebration.bursts){
  const {x,y,start,color,sparks}=burst,t=celebration.time-start;
  if(t<-.23||t>1.16)continue;
  if(t<0){
   for(let i=0;i<7;i++){
    ctx.globalAlpha=1-i/7;
    spark(x,y+4*t*t+i*.011,i?color:'#fff8bb',pixel);
   }
   continue;
  }
  if(!burst.fired){burst.fired=true;sfx.play('pop')}
  for(const {dx,dy,life} of sparks){
   if(t>=life)continue;
   for(let i=2;i>=0;i--){
    const age=Math.max(0,t-i*.032),r=1-Math.exp(-4*age);
    ctx.globalAlpha=Math.min(1,(life-t)*3)*(1-i*.32);
    const px=x+dx*r,py=y+dy*r+.14*age*age;
    spark(px,py,color,i?pixel:pixel*1.7);
    if(!i&&t<.55)spark(px,py,'#fffad2',pixel*.8);
   }
  }
 }
 ctx.restore();
 if(celebration.time>3.4)celebration=null;
}
function moving(t){return mega?dot(t.center,turn.axis)>2*mega.cut:dot(t.p,turn.axis)===edge}
function completeTurn(){
 sfx.play('lock');
 for(const t of tiles)if(moving(t)){
  if(mega){
   const spin=v=>rotate(v,turn.axis,turn.sign*stepAngle);
   t.n=spin(t.n);t.center=spin(t.center);t.inkRight=spin(t.inkRight);t.poly=t.poly.map(spin);
   continue;
  }
  const spin=v=>rotate(v,turn.axis,turn.sign*stepAngle).map(Math.round);
  t.n=spin(t.n);t.p=spin(t.p);t.inkRight=spin(t.inkRight);
 }
 neighbors();
 const options=axes.filter(n=>n!==turn.axis);
 turn=randomTurn(options);
 next+=10000;phase='playing';dirty=true;
}
function statusUpdate(){
 display('#mines',mineCount-tiles.filter(t=>t.flag).length);
}
const view=v=>camera.map(axis=>dot(axis,v));
const project=v=>[X+S*v[0],Y-S*v[1]];
function drawTile({t,c,u,v,n,quad}){
 const [x,y]=project(c);
 ctx.save();ctx.translate(x,y);ctx.transform(u[0]*S,-u[1]*S,v[0]*S,-v[1]*S,0,0);
 const mine=!!hit&&t.mine;
 const shade=Math.round(17*n[1]-13*n[0]);
 const gray=v=>'rgb('+[v,v,v].join(',')+')';
 ctx.fillStyle=gray(95+shade);
 ctx.fillRect(-.51,-.51,1.02,1.02);
 if(t.open||mine){
  ctx.fillStyle=t===hit?'#ff2020':gray((t.open?180:195)+shade);
  ctx.fillRect(-.487,-.487,.974,.974);
 }else{
  ctx.fillStyle=gray(119+shade);ctx.fillRect(-.496,-.496,.992,.992);
  ctx.fillStyle=gray(245+shade);
  ctx.beginPath();ctx.moveTo(-.496,.496);ctx.lineTo(-.496,-.496);ctx.lineTo(.496,-.496);ctx.closePath();ctx.fill();
  ctx.fillStyle=gray(191+shade+(hover===t&&phase!=='over'?15:0));
  ctx.fillRect(-.407,-.407,.814,.814);
 }
 polygons.push({t,quad});
 if(mine||t.flag||(t.open&&t.count))drawMark(t,mine);
 if(t===hit&&!blast){
  ctx.strokeStyle='#ffed94';ctx.lineWidth=.06;
  ctx.strokeRect(-.45,-.45,.9,.9);
 }
 ctx.restore();
}
function drawMark(t,mine){
 // Keep the marking in tile space, including all completed turns.
 const [right,down]=mega?megaBasis(t.n):basis(t.n);
 const a=dot(t.inkRight,right),b=dot(t.inkRight,down);
 ctx.transform(a,b,-b,a,0,0);
 if(mine){
  ctx.fillStyle='#080808';ctx.beginPath();ctx.arc(0,0,.21,0,7);ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.055;
  for(let i=0;i<8;i++){ctx.rotate(Math.PI/4);ctx.beginPath();ctx.moveTo(0,.16);ctx.lineTo(0,.31);ctx.stroke()}
 }else if(t.flag){
  ctx.fillStyle='#111';ctx.fillRect(-.03,-.32,.065,.55);ctx.fillRect(-.19,.17,.38,.08);ctx.fillRect(-.29,.25,.58,.085);
  ctx.fillStyle='#f40000';ctx.beginPath();ctx.moveTo(.02,-.36);ctx.lineTo(-.33,-.18);ctx.lineTo(.02,-.04);ctx.fill();
  if(hit&&!t.mine){ctx.strokeStyle='red';ctx.lineWidth=.08;ctx.beginPath();ctx.moveTo(-.35,-.35);ctx.lineTo(.35,.35);ctx.moveTo(.35,-.35);ctx.lineTo(-.35,.35);ctx.stroke()}
 }else{
  ctx.scale(.01,.01);
  ctx.font='900 78px Arial';ctx.textAlign='center';ctx.textBaseline='alphabetic';
  ctx.fillStyle=['','#0000da','#007100','#e00000','#000073','#800000','#006969','#111','#555','#760072','#111'][t.count]||'#111';
  if(t.count>9)ctx.scale(.68,.85);
  ctx.fillText(t.count,0,28);
 }
}
function explode(){
 sfx.play('boom');
 const {World,Vec3,Body,Box,SAPBroadphase}=CANNON;
 const world=new World({gravity:new Vec3(...mul(camera[1],-23)),allowSleep:true});
 world.broadphase=new SAPBroadphase(world);
 world.solver.iterations=6;
 world.defaultContactMaterial.restitution=.39;
 world.defaultContactMaterial.friction=.42;
 const pieces=[],origin=mul(hit.center,.5);
 // Each cubie carries all of its exposed stickers, including corners.
 const stickers=new Map();
 for(const t of tiles){
  const key=mega?axes.map((a,i)=>dot(t.center,a)>2*mega.cut?i:'').join(','):t.p.join();
  if(!stickers.has(key))stickers.set(key,[]);
  stickers.get(key).push(t);
 }
 function piece(p,labels){
  const body=new Body({mass:1,shape:new Box(new Vec3(.49,.49,.49)),position:new Vec3(...p)});
  const random=()=>Math.random()-.5;
  const outward=add(p,origin,-.18);
  const velocity=add(mul(outward,1.15+Math.random()*.45),camera[1],1.75);
  body.velocity.set(...velocity.map(v=>v+random()*1.3));
  body.angularVelocity.set(random()*4,random()*4,random()*4);
  body.linearDamping=.16;
  world.addBody(body);
  pieces.push({body,stickers:labels,start:p});
 }
 if(mega){
  for(const labels of stickers.values())piece(mul(average(labels.map(t=>t.center)),.46),labels);
 }else{
  for(let x=-edge;x<=edge;x+=2)for(let y=-edge;y<=edge;y+=2)for(let z=-edge;z<=edge;z+=2){
   const key=[x,y,z];piece(mul(key,.5),stickers.get(key.join())||[]);
  }
 }
 blast={world,pieces,clearTime:0};
 canvas.classList.add('falling');
 resize();
}
function debrisFaces(faces){
 for(const {body,stickers,start} of blast.pieces){
  const center=view(body.position.toArray());
  const [px,py]=project(center);
  if(px < -S || px > W+S || py < -S || py > H+S)continue;
  const transform=a=>view(body.quaternion.vmult(new CANNON.Vec3(...a)).toArray());
  if(mega){
   const offset=add(center,transform(start),-1);
   for(const t of stickers){
    megaFace(faces,t,transform,offset);
    const base=add(center,transform(mul(t.n,-.48)));
    const rim=t.poly.map(p=>add(transform(p),offset));
    for(let i=0;i<rim.length;i++){
     const a=rim[i],b=rim[(i+1)%rim.length];
     const n=unit(cross(add(b,a,-1),add(base,a,-1)));
     if(n[2]>.001)faces.push({n,c:average([a,b,base]),quad:[a,b,base].map(project)});
    }
   }
   continue;
  }
  for(const normal of normals){
   const n=transform(normal);
   if(n[2]<.001)continue;
   const c=add(center,n,.5),[u,v]=basis(normal).map(transform);
   const t=stickers.find(tile=>dot(tile.n,normal)===1);
   faces.push({t,n,c,u,v,quad:corners(c,u,v)});
  }
 }
}
function corners(c,u,v){
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>project(add(add(c,u,a*.5),v,b*.5)));
}
function draw(){
 dirty=false;polygons=[];
 ctx.setTransform(D,0,0,D,0,0);ctx.clearRect(0,0,W,H);
 S=Math.min(W,H)/span*zoom;
 X=W/2;Y=H/2;
 if(blast){
  // Keep the original projection as the pieces pass the board frame.
  const rect=canvas.parentElement.getBoundingClientRect();
  S=Math.min(canvas.parentElement.clientWidth,canvas.parentElement.clientHeight)/span*zoom;
  X=rect.left+rect.width/2;Y=rect.top+rect.height/2;
 }
 const r=Math.max(0,Math.min(1,(elapsed-next)/650));
 const angle=turn.sign*stepAngle*r*r*(3-2*r);
 const faces=[];
 function face(t,p,normal,spin){
  const transform=a=>view(spin?rotate(a,turn.axis,angle):a);
  const n=transform(normal);
  if(n[2]<.001)return;
  const [u,v]=basis(normal).map(transform),c=transform(p);
  const quad=corners(c,u,v);
  faces.push({t,c,u,v,n,quad});
 }
 if(blast)debrisFaces(faces);
 else if(mega){
  for(const t of tiles){
   const spin=angle&&moving(t);
   megaFace(faces,t,p=>view(spin?rotate(p,turn.axis,angle):p));
  }
  if(angle)megaCap(faces,angle);
 }
 else for(const t of tiles)face(t,mul(t.center,.5),t.n,angle&&moving(t));
 if(angle&&!mega){
  const [u,v]=basis(turn.axis);
  for(let a=-edge/2;a<=edge/2;a++)for(let b=-edge/2;b<=edge/2;b++){
   const p=add(add(mul(turn.axis,size/2-1),u,a),v,b);
   face(null,p,turn.axis,false);face(null,p,mul(turn.axis,-1),true);
  }
 }
 faces.sort((a,b)=>a.c[2]-b.c[2]);
 for(const f of faces){
  if(f.t&&mega)drawMega(f);
  else if(f.t)drawTile(f);
  else{
   ctx.beginPath();f.quad.forEach(([a,b])=>ctx.lineTo(a,b));ctx.closePath();
   const light=Math.round(151+37*f.n[1]-21*f.n[0]);
   ctx.fillStyle='rgb('+[light,light,light].join(',')+')';ctx.fill();ctx.strokeStyle='#777';ctx.stroke();
  }
 }
}
function resize(){
 W=canvas.clientWidth;H=canvas.clientHeight;D=Math.min(2,devicePixelRatio);
 canvas.width=W*D;canvas.height=H*D;dirty=true;
}
function pick(e){
 const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
 for(let i=polygons.length-1;i>=0;i--){
  const {t,quad}=polygons[i];
  if(quad.every(([a,b],j)=>{
   const [c,d]=quad[(j+1)%quad.length];return (c-a)*(y-b)-(d-b)*(x-a)>=0;
  }))return t;
 }
}
let drag,hold;
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
 if(hit||drag||![0,2].includes(e.button))return;
 sfx.unlock();
 canvas.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:pick(e),right:e.button===2,moved:false,turn};
 if(e.pointerType==='touch')hold=setTimeout(()=>{
  if(drag&&!drag.moved&&drag.turn===turn){act(drag.t,true);drag.moved=true}
 },450);
};
canvas.onpointermove=e=>{
 if(hit)return;
 if(drag){
  if(e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<5)return;
  drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
  const axis=camera[1];
  camera=camera.map(a=>rotate(a,axis,-dx*.008));
  const horizontal=camera[0];
  camera=camera.map(a=>rotate(a,horizontal,-dy*.008));
  hover=null;canvas.style.cursor='grabbing';dirty=true;
 }else if(e.pointerType==='mouse'){
  const t=pick(e);
  if(hover!==t){hover=t;dirty=true}
  canvas.style.cursor=t?'pointer':'grab';
 }
};
canvas.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 sfx.unlock();
 if(!drag.moved&&drag.turn===turn&&drag.t===pick(e))act(drag.t,drag.right);
 drag=null;canvas.style.cursor='grab';
};
canvas.onlostpointercapture=()=>{clearTimeout(hold);drag=null};
canvas.onpointerleave=()=>{hover=null;dirty=true};
canvas.onwheel=e=>{e.preventDefault();if(hit)return;zoom=Math.max(.65,Math.min(1.65,zoom*Math.exp(-e.deltaY*.001)));hover=null;dirty=true};
menu.onchange=()=>{
 try{localStorage.setItem('cubemine.mode',menu.value)}catch{}
 sfx.unlock();reset();sfx.play('reset');
};
resetButton.onclick=()=>{sfx.unlock();reset();sfx.play('reset')};
let last=performance.now();
document.addEventListener('visibilitychange',()=>last=performance.now());
function frame(now){
 if(!document.hidden&&hit){
  const dt=Math.max(0,now-last)/1000;
  lossTime+=dt;dirty=true;
  if(lossTime>=revealSeconds){
   if(!blast)explode();
   else{
    blast.world.step(1/60,Math.min(dt,.1),6);
    // Restart only once even the highest spinning cube has cleared the screen.
    const below=blast.pieces.every(({body})=>Y-S*dot(camera[1],body.position.toArray())>H+S);
    if(below)blast.clearTime+=dt;
    if(blast.clearTime>.16)reset();
   }
  }
 }
 if(!document.hidden&&(phase==='playing'||phase==='turning')){
  elapsed+=Math.max(0,now-last);
  if(elapsed>=next+650)completeTurn();
  if(elapsed>=next){
   if(phase!=='turning')sfx.play('turn');
   phase='turning';hover=null;dirty=true;
  }
 }
 display('#time',Math.floor(elapsed/1000));
 display('#remaining',Math.max(0,Math.ceil((next-elapsed)/1000)),2);
 if(dirty||celebration)draw();
 if(celebration)drawFireworks(document.hidden?0:Math.max(0,now-last)/1000);
 last=now;
 requestAnimationFrame(frame);
}
new ResizeObserver(resize).observe(canvas);resize();reset();requestAnimationFrame(frame);



