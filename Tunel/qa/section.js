import {sampleFine} from './sample.js'
import * as T from 'three'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2})
export function sectionView(scene){
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d')
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 const plane=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,transparent:true,opacity:.90,depthWrite:false}))
 plane.rotation.x=Math.PI/2;plane.renderOrder=1
 scene.add(plane)
 const ramp=[[13,27,79],[25,73,171],[17,170,216],[19,204,174],[146,216,99],[255,221,75],[249,109,35],[188,30,45]]
 const lut=Array.from({length:256},(_,i)=>{
 const t=i/255*(ramp.length-1),j=Math.min(ramp.length-2,t|0)
 return ramp[j].map((a,k)=>Math.round(a+(ramp[j+1][k]-a)*(t-j)))
 })
 let last=null
 const velocity=new T.Vector3()
 function draw(field,pressure,solid,D,road,block,on){
 const type=$('renderStyle').value
 const show=on&&type==='section'
 plane.visible=show
 $('planeSettings').hidden=type!=='section'
 $('fieldKey').hidden=!on||type==='pressure'
 const V=+$('speed').value
 $('fieldEnd').textContent='≥ '+fmt(V*1.35)+' m/s'
 $('fieldMid').textContent=fmt(V*.675)+' m/s'
 $('localVTK').hidden=!on||!block
 if(!on){last=null;$('vtk').disabled=true;return}
 last={field,pressure,solid,D,road,block}
 $('vtk').disabled=false
 if(!show)return
 const W=D*5,B=D*3,cut=+$('planeY').value/100
 const zero=road?road.floor:Math.floor(.55*D)
 const max=Math.min(B,Math.ceil(2.58*D)),rows=max-zero
 $('planeOffset').textContent='Y = '+fmt(cut*+$('length').value)+' m'
 plane.position.set(.5,cut,(max+zero)/2/D-1.5)
 plane.scale.set(5,rows/D,1)
 const layer=cut*D+B/2-.5,y=layer|0,dy=layer-y
 const grid=new Float32Array(rows*W*2)
 for(let k=0;k<rows;k++)for(let i=0;i<W;i++){
 let base=i+W*(y+B*(zero+k)),p=2*(i+k*W)
 if(block&&sampleFine(block,i+.5,layer+.5,zero+k+.5,velocity)){grid[p]=velocity.x;grid[p+1]=velocity.z;continue}
 for(let s=0;s<2;s++){
 const v=3*(base+s*W),w=s?dy:1-dy
 for(let j=0;j<2;j++)grid[p+j]+=w*field[v+2*j]
 }
 }
 canvas.width=1400;canvas.height=Math.round(1400*rows/W)
 const image=ctx.createImageData(canvas.width,canvas.height)
 const px=image.data
 for(let j=0;j<canvas.height;j++){
 let z=(canvas.height-j-.5)*rows/canvas.height-.5
 let k=Math.max(0,Math.min(rows-2,Math.floor(z))),dz=Math.max(0,Math.min(1,z-k))
 for(let i=0;i<canvas.width;i++){
 let x=(i+.5)*W/canvas.width-.5,h=Math.min(W-2,Math.max(0,Math.floor(x))),dx=Math.max(0,Math.min(1,x-h))
 let u=0,v=0,speedZ=0
 for(let s=0;s<4;s++){
 let a=h+(s&1),b=k+(s>>1),idx=a+W*(y+B*(zero+b))
 const wt=(s&1?dx:1-dx)*(s&2?dz:1-dz)
 const l=3*idx,r=l+3*W
 for(let c=0;c<3;c++){
 const speed=field[l+c]*(1-dy)+field[r+c]*dy
 if(c===0)u+=wt*speed;else if(c===1)v+=wt*speed;else speedZ+=wt*speed
 }
 }
 if(road&&z<0){const f=(z+.5)*2;u=f*u+(1-f)*road.ratio;v*=f;speedZ*=f}
 if(block&&sampleFine(block,x+.5,layer+.5,zero+z+.5,velocity)){u=velocity.x;v=velocity.y;speedZ=velocity.z}
 const color=lut[Math.min(255,Math.round(Math.sqrt(u*u+v*v+speedZ*speedZ)*255/1.35))]
 let p=(i+j*canvas.width)*4
 px[p]=color[0];px[p+1]=color[1];px[p+2]=color[2];px[p+3]=255
 }
 }
 ctx.putImageData(image,0,0)
 if($('glyphs').checked){
 const stride=Math.max(1,Math.ceil(D/12)),pitch=1400/W
 for(let j=1;j<rows;j+=stride)for(let i=1;i<W;i+=stride){
 const p=(j*W+i)*2,u=grid[p],v=grid[p+1],a=Math.hypot(u,v)
 if(a<.001)continue
 let len=pitch*stride*Math.min(.89,.22+.5*a)
 ctx.save();ctx.translate((i+.5)*pitch,canvas.height-(j+.5)*pitch)
 ctx.rotate(-Math.atan2(v,u))
 ctx.beginPath();ctx.moveTo(-len/2,0);ctx.lineTo(len/2,0);ctx.lineTo(len*.2,-len*.18);ctx.moveTo(len/2,0);ctx.lineTo(len*.2,len*.18)
 ctx.strokeStyle=u<0?'#ff4367':'rgba(0,14,34,.8)';ctx.lineWidth=1.75;ctx.stroke();ctx.restore()
 }
 }
 tex.needsUpdate=true
 }
 // Legacy VTK binary STRUCTURED_POINTS with samples at lattice cell centers.
 $('vtk').onclick=()=>save(false)
 $('localVTK').onclick=()=>save(true)
 function save(local){
 if(!last)return
 const {D,road}=last
 let {field,pressure,solid}=last
 let W=5*D,B=3*D,k=road?.floor||0,start=k*W*B,H=B-k,N=W*B*H
 const L=+$('length').value,V=+$('speed').value
 let dx=L/D,origin=[-2*L+.5*dx,-1.5*L+.5*dx,-1.5*L+(k+.5)*dx]
 if(local){
 const b=last.block,[w,h,n]=b.shape
 W=w-4;B=h-4;H=n-2;N=W*B*H;start=0;dx=L/b.D
 origin=b.origin.map((a,i)=>((a*2+(i===2?0:2)+.5)*dx)-(i===0?2:1.5)*L)
 field=new Float32Array(N*3);pressure=new Float32Array(N);solid=new Uint8Array(N)
 for(let z=0;z<H;z++)for(let y=0;y<B;y++){
 const src=2+w*(y+2+h*z),dst=W*(y+B*z)
 field.set(b.field.subarray(3*src,3*(src+W)),3*dst)
 solid.set(b.solid.subarray(src,src+W),dst);pressure.set(b.pressure.subarray(src,src+W),dst)
 }
 }
 const parts=['# vtk DataFile Version 3.0\nFluxo 3D - instantaneous field (SI)\nBINARY\nDATASET STRUCTURED_POINTS\n',
 'DIMENSIONS '+W+' '+B+' '+H+'\nORIGIN '+origin.join(' ')+'\nSPACING '+[dx,dx,dx].join(' ')+'\nPOINT_DATA '+N+'\nVECTORS U float\n']
 function floats(arr,from,n,scale){
 const buf=new ArrayBuffer(4*n),v=new DataView(buf)
 for(let i=0;i<n;i++)v.setFloat32(4*i,arr[from+i]*scale,false)
 parts.push(buf)
 }
 floats(field,3*start,3*N,V)
 parts.push('\nSCALARS p_relative float 1\nLOOKUP_TABLE default\n')
 floats(pressure,start,N,.6125*V*V)
 parts.push('\nSCALARS solid unsigned_char 1\nLOOKUP_TABLE default\n',solid.subarray(start),'\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(parts,{type:'application/octet-stream'}));a.download=local?'fluxo3d-local.vtk':'fluxo3d.vtk';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),4000)
 }
 return {draw}
}
