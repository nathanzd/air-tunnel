import {solver} from './solver.js'
import {fastback} from './car.js'
import {roadGeometry} from './road.js'
import {refineGeometry,surfaceFaces} from './refinement.js'
import * as T from 'three'
import assert from 'node:assert/strict'
const D=+process.argv[2]||16,total=+process.argv[3]||600,mode=process.argv[4]||'auto'
const W=D*5,B=D*3,P=B*W,N=P*B
const g=new T.BufferGeometry()
g.setAttribute('position',new T.BufferAttribute(fastback(),3))
let solid=new Uint8Array(N)
const setup={radius:.351/4.6,track:1.67/4.6,width:.254/4.6,axles:[-1.46/4.6,1.46/4.6],spin:true,ratio:1,tires:true}
const road=roadGeometry(g,D,solid,setup)
const patch=mode==='uniform'?null:refineGeometry(g,D,road,setup)
const d=patch?.D||D
if(patch)assert(!patch.reason,patch.reason)
const {faces,normals,wallCells,area}=surfaceFaces(patch?.solid||solid,patch?.shape||[W,B,B],[0,0,0],d,patch?0:road.floor)
console.log({D,mode,total,fine:patch?.shape,gap:patch?.road.gap||road.gap,area:area/d**2,faces:faces.length})
if(mode==='empty'){solid.fill(0);patch.solid.fill(0);road.spin=patch.road.spin=false;faces.length=0;wallCells.length=0}
globalThis.self={}
let done=false
globalThis.postMessage=({t,error,history,flow,cp,fineFlow})=>{
 if(error)throw Error(error)
 if(!flow)return
 const mean=i=>history.reduce((sum,h)=>sum+h[i],0)/history.length
 let max=0,min=1
 for(let i=road.floor*P;i<N;i++)if(!solid[i]){max=Math.max(max,flow[3*i]);min=Math.min(min,flow[3*i])}
 assert(Number.isFinite(min)&&Number.isFinite(max))
 if(mode==='empty'){assert(Math.abs(max-1)<.0001&&Math.abs(min-1)<.0001);assert.equal(mean(0),0);assert.equal(mean(1),0)}
 if(t===total||t===100)console.log({t,cd:mean(0)/(.0018*area),cl:mean(1)/(.0018*area),min,max})
 if(t===total)done=true
}
solver()
console.time('runtime')
self.onmessage({data:{D,total,road,solid,faces,normals,wallCells,Re:80,patch}})
console.timeEnd('runtime');assert(done)
