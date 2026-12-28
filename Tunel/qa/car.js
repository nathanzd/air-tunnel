import * as T from 'three'
// Closed longitudinal loft, dimensions in metres. X points toward the tail.
export function fastback(spokes=[]){
 const vertices=[]
 function tri(a,b,c){vertices.push(...a,...b,...c)}
 function quad(a,b,c,d){tri(a,b,c);tri(a,c,d)}
 const stations=[
 [-2.3,.55,.30,.46,.51,.43],[-2.27,.73,.21,.49,.56,.49],[-2.17,.84,.16,.56,.63,.55],
 [-1.90,.917,.15,.685,.72,.65],[-1.48,.95,.158,.79,.81,.68],
 [-1.1,.94,.155,.812,.87,.715],[-.87,.927,.15,.835,.935,.72],
 [-.38,.92,.15,.855,1.244,.687],[-.12,.92,.15,.86,1.344,.674],
 [.24,.925,.15,.871,1.38,.67],[.57,.933,.15,.887,1.359,.677],
 [.98,.95,.15,.915,1.255,.699],[1.44,.96,.16,.926,1.082,.735],
 [1.8,.94,.18,.935,.977,.754],[2.16,.893,.24,.927,.964,.758],
 [2.27,.85,.295,.90,.93,.74],[2.30,.81,.346,.85,.875,.71]]
 function spline(a,n,loop=false){
 return new T.CatmullRomCurve3(a.map(v=>new T.Vector3(...v)),loop,'catmullrom',.45).getPoints(n).map(p=>p.toArray())
 }
 const p=spline(stations.map(v=>v.slice(0,3)),192),r=spline(stations.map(v=>v.slice(3)),192)
 let last
 for(let i=0;i<p.length;i++){
 let [x,w,b]=p[i],[h,z,t]=r[i],gap=Math.max(.012,z-h)
 let dx=Math.abs(Math.abs(x)-1.46)
 let arch=dx<.395?.348+Math.sqrt(.395**2-dx**2):b
 let lip=Math.max(b,Math.min(h-.034,arch))
 let half=[[0,z],[t*.65,z-.08*gap],[t*.93,z-.17*gap],[t,z-.25*gap],[w*.88,h+.065*gap],[w*.967,h],[w,h-.04],[w*.992,(lip+h-.04)*.5],[w*.975,lip],[w*.735,lip],[w*.69,b],[0,b]]
 let ring=spline(half.concat(half.slice(1,-1).reverse().map(([y,z])=>[-y,z])).map(([y,z])=>[x,y,z]),80,true)
 for(let j=0;j<80;j++){
 if(last)quad(last[j],ring[j],ring[j+1],last[j+1])
 if(i===0)tri([x,0,(h+b)/2],ring[j],ring[j+1])
 if(i===p.length-1)tri([x,0,(h+b)/2],ring[j+1],ring[j])
 }
 last=ring
 }
 function add(g,x,y,z){
 const a=(g.index?g.toNonIndexed():g).attributes.position
 for(let i=0;i<a.count;i++)vertices.push(a.getX(i)+x,a.getY(i)+y,a.getZ(i)+z)
 }
 for(let s of [-1,1]){
 for(let x of [-1.46,1.46]){
 const y=s*.835
 add(new T.CylinderGeometry(.344,.344,.208,80,2),x,y,.348)
 add(new T.TorusGeometry(.29,.061,16,80).rotateX(Math.PI/2),x,y+s*.059,.348)
 add(new T.TorusGeometry(.223,.014,10,80).rotateX(Math.PI/2),x,y+s*.118,.348)
 add(new T.CylinderGeometry(.066,.066,.04,40),x,y+s*.117,.348)
 const start=vertices.length
 for(let j=0;j<10;j++){
 let angle=j*Math.PI/5
 add(new T.BoxGeometry(.184,.024,.028).translate(.128,0,0).rotateY(angle),x,y+s*.118,.348)
 }
 spokes.push({start,end:vertices.length,x:x/4.6})
 }
 add(new T.SphereGeometry(1,32,16).scale(.095,.102,.043),-.665,s*.974,.983)
 add(new T.BoxGeometry(.047,.16,.044).rotateX(s*.38),-.665,s*.875,.947)
 }
 return Float32Array.from(vertices,(v,i)=>(v-(i%3===2?.69:0))/4.6)
}
