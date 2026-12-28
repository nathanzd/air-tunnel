import {lineView} from './lineview.js'
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
export function createTraces(scene,paint,fit){
 const view=lineView(scene,paint,fit)
 let geometry,actual,wall,source
 function bind(original,voxel){
 if(geometry===original)return
 geometry=original
 // Indirect mode preserves original triangle / CFD face ordering for picking.
 actual=new MeshBVH(original,{indirect:true})
 wall=new MeshBVH(voxel,{indirect:true})
 source=voxel.attributes.position
 }
 function trace(sample,D,kind,density,smooth,road){
 view.reset()
 let groups=[[],[],[],[]],n=source.count/6
 const p=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),h=new T.Vector3(),m=new T.Vector3()
 const nearest={point:new T.Vector3()},projected={point:new T.Vector3()}
 const step=Math.min(.019,.29/D)
 function display(p){
 if(!smooth||!wall.closestPointToPoint(p,nearest,0,1.6/D))return p.clone()
 if(!actual.closestPointToPoint(p,projected,0,3/D))return p.clone()
 let f=1-T.MathUtils.smoothstep(nearest.distance*D,.14,1.55)
 return p.clone().lerp(projected.point,f*Math.max(0,1-.007/Math.max(.007,projected.distance)))
 }
 function integrate(seed,sign){
 let path=[],time=0,measurement={}
 p.copy(seed)
 for(let k=0;k<Math.ceil(2.8/step)&&p.x<2.35&&p.x> -1.45;k++){
 if(sample(p,u,measurement)<0||u.lengthSq()<1e-6)break
 let dt=sign*step/Math.max(.055,u.length())
 path.push({p:display(p),raw:p.clone(),t:time,cp:measurement.cp,ux:u.x,speed:u.length()})
 if(sample(m.copy(p).addScaledVector(u,.5*dt),v)<0)break
 p.addScaledVector(v,dt);time+=dt
 if(k>20&&p.distanceToSquared(seed)<step*step)break
 }
 return path
 }
 function line(seed,id,hero=false){
 const path=integrate(seed,-1).reverse();path.pop();path.push(...integrate(seed,1))
 // Smooth only the visual offset introduced by the stair-step boundary.
 // Raw sample coordinates, pressure, integration time and velocity stay intact.
 if(smooth){
 const delta=path.map(item=>item.p.clone().sub(item.raw))
 const radius=Math.ceil(2.2/(D*step))
 for(let j=0;j<path.length;j++){
 let sum=0
 h.set(0,0,0)
 for(let k=Math.max(0,j-radius);k<=Math.min(j+radius,path.length-1);k++){
 const r=(j-k)/(radius+1),weight=(1-r*r)**3
 h.addScaledVector(delta[k],weight);sum+=weight
 }
 path[j].p.copy(path[j].raw).addScaledVector(h,1/sum)
 }
 }
 view.add(path,hero,id)
 }
 // Candidate seeds on exterior faces and in the downstream wake.
 let rear=-Infinity
 for(let i=0;i<n;i++){
 let j=6*i
 p.fromBufferAttribute(source,j).lerp(h.fromBufferAttribute(source,j+2),.5)
 rear=Math.max(rear,p.x)
 let axis=source.getX(j)===source.getX(j+2)?0:source.getY(j)===source.getY(j+2)?1:2
 let dir=new T.Vector3().setComponent(axis,.29/D)
 let b=p.clone().add(dir)
 if(sample(b,u)<0){dir.negate();b.copy(p).add(dir);if(sample(b,u)<0)continue}
 if(axis===2&&dir.z>0)groups[0].push(b)
 if(axis===1)groups[dir.y>0?1:2].push(b)
 if(axis===0&&dir.x>0)groups[3].push(b)
 }
 groups[3]=groups[3].filter(p=>p.x>=rear-1.1/D)
 let num=density===600?14:density===1800?32:55,id=0
 // Regular planes of seeds outside the obstacle, plus near-wall and wake seeds.
 const box=actual.getBoundingBox(new T.Box3()),center=box.getCenter(new T.Vector3())
 const rows=density===600?5:density===1800?12:20,cols=density===600?5:density===1800?11:17
 const width=box.max.y-box.min.y,height=box.max.z-box.min.z
 const section=document.getElementById('renderStyle').value==='section'
 const central=(cols-1)/2
 const station=Number(document.getElementById('planeY').value)/100
 const lead=section?station:center.y
 if(road&&kind==='body'){
 const bottom=road.floor/D-1.5
 for(let j=0;j<cols;j++){
 let y=j===central?lead:center.y+((j+.5)/cols-.5)*width
 for(let k=0;k<Math.max(1,Math.min(6,road.gap));k++){
 const seed=new T.Vector3(center.x,y,bottom+(k+.5)/D)
 if(sample(seed,u)>=0)line(seed,id++,j===central)
 }
 }
 }

 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
 const t=(j+.5)/cols-.5,gap=.055+.52*Math.pow((i+.4)/rows,1.35)
 if(kind==='body'||kind==='roof'){
 line(new T.Vector3(center.x,j===central?lead:center.y+t*(width+.16),box.max.z+gap),id++,j===central)
 }
 if(kind==='body'||kind==='sides'){
 for(const sign of [-1,1])line(new T.Vector3(center.x,center.y+sign*(width*.5+gap),center.z+t*(height+.14)),id++,kind==='sides'?j===central:!section&&j===central&&i%3===0)
 }
 if(!road&&kind==='body'&&i<rows/2)line(new T.Vector3(center.x,center.y+t*(width+.16),box.min.z-gap),id++,j===central)
 if(kind==='wake')line(new T.Vector3(rear+.14,center.y+t*(width+.22),center.z+((i+.5)/rows-.5)*(height+.22)),id++,j===central||i===Math.floor(rows/2))
 }
 for(let g=0;g<4;g++){
 if(kind!=='body'&&!(kind==='roof'&&g===0)&&!(kind==='sides'&&(g===1||g===2))&&!(kind==='wake'&&g===3))continue
 const candidates=groups[g]
 let amount=Math.min(candidates.length,Math.round(num*(kind==='body'?(g===0?1:.55):1.6)))
 for(let i=0;i<amount;i++){
 let seed=candidates[Math.floor((i+.5)*candidates.length/amount)].clone()
 if(g===3&&i%3!==0)seed.x=rear+.03+.7*((i*.618)%1)
 line(seed,id++,kind!=='body'&&i%5===0)
 }
 }
 document.getElementById("traceCount").textContent=id+" pontos de partida"
 view.commit()
 }
 function release(){geometry=actual=wall=source=null}
 return {bind,trace,release,tick:view.tick,show:view.show}
}
