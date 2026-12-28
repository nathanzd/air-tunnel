import {solver} from './solver.js'
import {fastback} from './car.js'
import {roadGeometry} from './road.js'
import * as T from 'three'
import assert from 'node:assert/strict'
let D=+process.argv[2]||16,total=+process.argv[3]||600,mode=process.argv[4]||'moving'
const W=D*5,B=D*3,P=B*W,N=P*B
const g=new T.BufferGeometry()
g.setAttribute('position',new T.BufferAttribute(fastback(),3))
let solid=new Uint8Array(N)
const road=roadGeometry(g,D,solid,{radius:.351/4.6,track:1.67/4.6,width:.254/4.6,axles:[-1.46/4.6,1.46/4.6],spin:mode==='moving',ratio:mode==='fixed'?0:1,tires:true})
let faces=[],normals=[],wallCells=[]
if(mode==='empty'){solid.fill(0);road.spin=false}
let front=new Set()
for(let i=0;i<N;i++)if(solid[i]){
 front.add(i/W|0)
 for(let [axis,s] of [1,W,P].entries())for(let m of [i-s,i+s])if(!solid[m]&&m>=road.floor*P){faces.push(m);normals.push(axis);wallCells.push(i)}
}
console.log({D,mode,total,gap:road.gap,wheels:road.centers.map((_,j)=>road.wheel.reduce((n,v)=>n+(v===j+1),0)),area:front.size,faces:faces.length})
globalThis.self={}
globalThis.postMessage=({t,error,history,flow})=>{
 if(error)throw Error(error)
 if(!flow)return
 assert(Number.isFinite(history.at(-1)[0])&&Number.isFinite(history.at(-1)[1]))
 const mean=i=>history.reduce((sum,h)=>sum+h[i],0)/history.length
 let max=0,min=1
 for(let i=road.floor*P;i<N;i++)if(!solid[i]){max=Math.max(max,flow[3*i]);min=Math.min(min,flow[3*i])}
 if(mode==='empty'){assert(Math.abs(max-1)<.0001&&Math.abs(min-1)<.0001);assert.equal(mean(0),0);assert.equal(mean(1),0)}
 else if(t===total||t===100)console.log({t,cd:mean(0)/(.0018*front.size),cl:mean(1)/(.0018*front.size),min,max})
}
solver()
self.onmessage({data:{D,total,road,solid,faces,normals,wallCells,Re:80}})
