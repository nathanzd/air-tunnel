import * as T from 'three'
import {roadGeometry} from './road.js'

// Fit a cell-aligned box to the actual vehicle, including configured tires.
// Two coarse cells separate the interpolation boundary and the nearest solid.
export function refineGeometry(geo,D,road,setup){
 const box=new T.Box3().setFromBufferAttribute(geo.attributes.position)
 const center=[2*D,1.5*D,1.5*D]
 const lo=box.min.toArray().map((v,i)=>Math.floor(v*D+center[i]+1e-5))
 const hi=box.max.toArray().map((v,i)=>Math.ceil(v*D+center[i]-1e-5))
 if(road?.centers.length)for(const c of road.centers){
 const span=[road.r,Math.max(.501,setup.width*D/2),road.r]
 for(let k=0;k<3;k++){
 const p=[c.x,c.y,c.z][k]
 lo[k]=Math.min(lo[k],Math.floor(p-span[k]))
 hi[k]=Math.max(hi[k],Math.ceil(p+span[k]))
 }
 }
 const margin=Math.max(3,Math.ceil(.11*D))
 const origin=lo.map(x=>x-margin)
 if(road)origin[2]=road.floor
 const shape=hi.map((x,k)=>2*(x+margin+(k===0?1:0)-origin[k]))
 const [W,H,Z]=shape,N=W*H*Z
 if(D>32||N>220000)return {reason:'O bloco ultrapassa o orçamento de memória. Reduza a resolução base para ativá-lo.'}
 const solid=new Uint8Array(N)
 const fineRoad=roadGeometry(geo,2*D,solid,setup||{axles:[],radius:0,width:0,track:0,clearance:0}, {shape,origin})
 if(!solid.includes(1))return {reason:'A malha local não encontrou volume fechado. Usando a malha uniforme.'}
 return {shape,origin,solid,road:road?fineRoad:null,D:2*D}
}
export function surfaceFaces(solid,shape,shift,d,floor){
 const [W,H]=shape,stride=[1,W,W*H],points=[],front=new Set()
 const faces=[],normals=[],nx=[],wallCells=[]
 for(let i=0;i<solid.length;i++)if(solid[i]){
 front.add(i/W|0)
 const p=[i%W,(i/W|0)%H,i/(W*H)|0]
 for(let dir=0;dir<6;dir++){
 const axis=dir>>1,sign=dir%2?-1:1,j=i+stride[axis]*sign
 if(solid[j]||j<floor*W*H)continue
 wallCells.push(i);faces.push(j);normals.push(axis);nx.push(axis===0?sign:0)
 for(let corner of [0,1,3,0,3,2])for(let k=0;k<3;k++){
 const offset=k===axis?(sign+1)/2:k===(axis+1)%3?corner&1:corner>>1
 points.push((p[k]+offset-shift[k])/d)
 }
 }
 }
 if(!front.size)throw Error('Modelo sem superfície. Verifique o arquivo.')
 return {faces,normals,nx,wallCells,area:front.size,points:new Float32Array(points)}
}
export function drawMesh(canvas,patch,center){
 const ctx=canvas.getContext('2d'),{width:w,height:h}=canvas
 const [X,Y,Z]=patch.shape,sy=!center&&patch.road?.centers.length?Math.floor(patch.road.centers[0].y):Math.floor(Y/2)
 const px=Math.min(w/(X+12),h/(Z+6)),x0=(w-X*px)/2,z0=h-4
 ctx.fillStyle='#101820';ctx.fillRect(0,0,w,h)
 ctx.lineWidth=1
 function rect(x,z,size,color){ctx.strokeStyle=color;ctx.strokeRect(x0+x*px,z0-(z+size)*px,px*size,px*size)}
 for(let x=-2*Math.ceil(x0/px);x*px<w;x+=2)
 for(let z=0;z*px<h;z+=2)rect(x,z,2,'#405063')
 ctx.fillStyle='#0e2529';ctx.fillRect(x0,z0-Z*px,X*px,Z*px)
 for(let z=0;z<Z;z++)for(let x=0;x<X;x++){
 const i=x+X*(sy+Y*z)
 if(patch.solid[i]){
 ctx.fillStyle=patch.road?.wheel[i]?'#ffc36e':'#dddfe2'
 ctx.fillRect(x0+x*px,z0-(z+1)*px,px,px)
 }
 rect(x,z,1,'#427578')
 }
 ctx.strokeStyle='#84fce1';ctx.lineWidth=2;ctx.strokeRect(x0,z0-Z*px,X*px,Z*px)
}
