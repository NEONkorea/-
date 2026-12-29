'use strict';
// The twelve vertices of an icosahedron are the face normals of its dual.
const unit=v=>mul(v,1/Math.hypot(...v));
const average=points=>mul(points.reduce((sum,p)=>add(sum,p),[0,0,0]),1/points.length);
const pointKey=p=>p.map(x=>Math.round(x*1e5)).join(',');
function megaBasis(n){
 const u=unit(cross(Math.abs(n[1])>.95?[0,0,1]:[0,1,0],n));
 return [u,cross(u,n)];
}
function clipFace(points,axis,cut,side){
 const out=[];
 points.forEach((a,i)=>{
  const b=points[(i+1)%points.length];
  const da=side*(dot(a,axis)-cut),db=side*(dot(b,axis)-cut);
  if(da>=0)out.push(a);
  if(da*db<0)out.push(add(a,add(b,a,-1),da/(da-db)));
 });
 return out;
}
function makeMega(){
 const axes=[],phi=(1+Math.sqrt(5))/2,radius=3.55;
 for(const a of [-1,1])for(const b of [-phi,phi]){
  axes.push(unit([0,a,b]),unit([a,b,0]),unit([b,0,a]));
 }
 const faces=axes.map(n=>{
  const adjacent=axes.filter(m=>m!==n&&dot(n,m)>0);
  const [u,v]=megaBasis(n),points=[];
  for(const [i,a] of adjacent.entries())for(const b of adjacent.slice(i+1)){
   if(dot(a,b)<0)continue;
   const ray=add(add(n,a),b);
   points.push(mul(ray,radius/dot(ray,n)));
  }
  const angle=p=>Math.atan2(dot(p,v),dot(p,u));
  points.sort((a,b)=>angle(a)-angle(b));
  return {n,u,points,adjacent};
 });
 // Each face has a center, five edges and five corners.
 const heights=faces[0].points.map(p=>dot(p,faces[0].adjacent[0])).sort((a,b)=>b-a);
 const cut=radius-(radius-heights[2])*.36;
 const cells=[];
 for(const {n,u,points,adjacent} of faces){
  let parts=[points];
  for(const axis of adjacent){
   parts=parts.flatMap(poly=>[1,-1].map(side=>clipFace(poly,axis,cut,side))).filter(poly=>poly.length>=3);
  }
  for(const poly of parts){
   const c=average(poly);
   const scale=Math.min(...poly.map(p=>Math.hypot(...add(p,c,-1))))*1.5;
   cells.push({n,poly,center:mul(c,2),inkRight:u,scale,flag:false,open:false,mine:false});
  }
 }
 return {axes,cut,cells};
}
function megaNeighbors(){
 const at=new Map();
 for(const t of tiles)for(const p of t.poly){
  const key=pointKey(p);
  if(!at.has(key))at.set(key,[]);
  at.get(key).push(t);
 }
 for(const t of tiles){
  const near=new Set(t.poly.flatMap(p=>at.get(pointKey(p))));
  near.delete(t);t.near=[...near];t.count=t.near.filter(o=>o.mine).length;
 }
}
function megaFace(faces,t,transform,offset=[0,0,0]){
 const n=transform(t.n);
 if(n[2]<.001)return;
 const pos=p=>add(transform(p),offset);
 const c=pos(mul(t.center,.5));
 const [u,v]=megaBasis(t.n).map(transform);
 faces.push({t,n,c,u,v,quad:t.poly.map(p=>project(pos(p)))});
}
function megaCap(faces,angle){
 const axis=turn.axis,points=new Map();
 for(const t of tiles)if(moving(t))for(const p of t.poly){
  if(Math.abs(dot(p,axis)-mega.cut)<.0001)points.set(pointKey(p),p);
 }
 const [u,v]=megaBasis(axis);
 const bearing=p=>Math.atan2(dot(p,v),dot(p,u));
 const poly=[...points.values()].sort((a,b)=>bearing(a)-bearing(b));
 const n=view(axis),c=mul(n,mega.cut);
 const quad=poly.map(p=>project(view(n[2]>0?p:rotate(p,axis,angle))));
 faces.push({n,c,quad});
}
function fillPoly(poly,color){
 ctx.fillStyle=color;ctx.beginPath();for(const p of poly)ctx.lineTo(...p);
 ctx.closePath();ctx.fill();
}
function drawMega({t,n,c,u,v,quad}){
 const mine=hit&&t.mine;
 const [x,y]=project(c);
 const gray=k=>'rgb('+Array(3).fill(Math.round(k+25*n[1]-20*n[0]+30*(n[2]-.7))).join(',')+')';
 const inset=f=>quad.map(([a,b])=>[x+(a-x)*f,y+(b-y)*f]);
 fillPoly(quad,gray(88));ctx.lineWidth=1;ctx.strokeStyle=gray(88);ctx.stroke();
 if(t.open||mine){
  fillPoly(inset(.96),t===hit?'#ff2020':gray(t.open?180:195));
 }else{
  const outer=inset(.98),inner=inset(.81);
  fillPoly(outer,gray(120));
  for(let i=0;i<outer.length;i++){
   const j=(i+1)%outer.length;
   const dx=outer[j][0]-outer[i][0],dy=outer[j][1]-outer[i][1];
   if(dx>dy)fillPoly([outer[i],outer[j],inner[j],inner[i]],gray(247));
  }
  fillPoly(inner,gray(hover===t&&phase!=='over'?208:191));
 }
 polygons.push({t,quad});
 if(mine||t.flag||(t.open&&t.count)){
  ctx.save();ctx.translate(x,y);
  const k=S*t.scale;
  ctx.transform(u[0]*k,-u[1]*k,v[0]*k,-v[1]*k,0,0);
  drawMark(t,mine);ctx.restore();
 }
}
