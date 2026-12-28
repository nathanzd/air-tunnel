import * as T from 'three'
import {MarchingCubes} from 'three/examples/jsm/objects/MarchingCubes.js'
const $=id=>document.getElementById(id)
const fmt=(n,d=2)=>n.toLocaleString('pt-BR',{maximumFractionDigits:d})
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
// Normalised derivatives in coordinates x/L and velocity u/U. Q*=Q(L/U)^2.
export function gradientMetrics(a,b,c,d,e,f,g,h,i){
 return [-.5*(a*a+e*e+i*i)-b*d-c*g-f*h,h-f,c-g,d-b]
}
export function wakeView(scene,paint){
 let D,W,B,n,x0,y0,z0,rear,mask,L,U,iso,reverse,history=[],timer,inspect=null
 const group=new T.Group();scene.add(group)
 const gold=new T.MeshPhongMaterial({color:0xffbc39,specular:0xffebbd,shininess:36,transparent:true,opacity:.52,depthWrite:false,side:T.DoubleSide})
 const red=new T.MeshBasicMaterial({color:0xff355e})
 const panel=$('wakePanel'),canvas=$('wakeCanvas'),ctx=canvas.getContext('2d')
 const arrow=new T.ConeGeometry(1,2.6,10).rotateZ(Math.PI/2)
 const temp=new T.Object3D()
 const enabled=()=>$('paths').value==='wake'&&$('mode').value!=='off'
 function reset(){
 stop();history=[];inspect=null;group.visible=false
 if(iso){group.remove(iso,reverse);iso.geometry.dispose();reverse.dispose();iso=null}
 $('wakeTime').value=0;sync()
 }
 function init(d,solid,geometry,road){
 D=d;W=5*d;B=3*d;n=2*d;L=+$('length').value;U=+$('speed').value
 const box=new T.Box3().setFromBufferAttribute(geometry.attributes.position)
 const center=box.getCenter(new T.Vector3())
 rear=Math.round(box.max.x*D)+2*D
 x0=rear-Math.round(.65*D)
 y0=clamp(Math.round(center.y*D+B/2)-D,1,B-n-1)
 z0=clamp(Math.round(center.z*D+B/2)-D,1,B-n-1)
 mask=new Uint8Array(n**3)
 for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++)
 mask[i+n*(j+n*k)]=z0+k<(road?.floor||0)?2:solid[x0+i+W*(y0+j+B*(z0+k))]
 iso=new MarchingCubes(n,gold,false,false,45000)
 iso.position.set((x0+D+.5)/D-2,(y0+D+.5)/D-1.5,(z0+D+.5)/D-1.5)
 iso.frustumCulled=false;iso.renderOrder=2
 reverse=new T.InstancedMesh(arrow,red,4096);reverse.frustumCulled=false
 group.add(iso,reverse)
 setStation()
 }
 function setStation(){
 if(!D)return
 const cross=$('wakePlane').value==='cross'
 const slider=$('station')
 slider.min=cross?rear-x0:1;slider.max=n-2
 slider.value=cross?rear-x0+Math.round(D*.12):D
 inspect=null
 }
 function record(t,flow,d,solid,geometry,road){
 if(!history.length)init(d,solid,geometry,road)
 const v=new Float32Array(n**3*3)
 for(let k=0;k<n;k++)for(let j=0;j<n;j++){
 const p=3*(x0+W*(y0+j+B*(z0+k)))
 v.set(flow.subarray(p,p+n*3),3*n*(j+n*k))
 }
 const seek=$('wakeTime'),follow=!timer&&+seek.value>=history.length-1
 if(history.length>=16&&D>32){history.splice(1,1);if(!follow&&+seek.value>0)seek.value=+seek.value-1}
 history.push({t,v})
 seek.max=history.length-1
 if(follow)seek.value=history.length-1
 sync()
 }
 function compute(frame){
 if(frame.q)return
 const {v}=frame,q=frame.q=new Float32Array(n**3),ox=frame.ox=new Float32Array(n**3),oy=frame.oy=new Float32Array(n**3)
 for(let k=1;k<n-1;k++)for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
 const a=i+n*(j+n*k)
 if(mask[a])continue
 const diff=(axis,s)=>D*.5*(v[3*(a+s)+axis]-v[3*(a-s)+axis])
 const r=gradientMetrics(diff(0,1),diff(0,n),diff(0,n*n),diff(1,1),diff(1,n),diff(1,n*n),diff(2,1),diff(2,n),diff(2,n*n))
 q[a]=r[0];ox[a]=r[1];oy[a]=r[2]
 }
 }
 function draw3D(){
 const frame=history.at(-1)
 compute(frame)
 const {v,q}=frame
 let limit=+$('qLevel').value
 iso.visible=$('showQ').checked;reverse.visible=$('showBack').checked
 iso.isolation=limit
 iso.field.set(q)
 let negatives=0,strong=0,min=Infinity
 for(let k=1;k<n-1;k++)for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
 const a=i+n*(j+n*k)
 if(mask[a]||i+x0<rear-Math.round(.31*D)){iso.field[a]=0;continue}
 if(q[a]>=limit)strong++
 if(i+x0<rear)continue
 const vx=v[3*a]
 min=Math.min(min,vx)
 if(vx>=0)continue
 if(negatives<reverse.instanceMatrix.count){
 temp.position.set((x0+i+.5)/D-2,(y0+j+.5)/D-1.5,(z0+k+.5)/D-1.5)
 temp.scale.setScalar(.32/D);temp.updateMatrix()
 reverse.setMatrixAt(negatives,temp.matrix)
 }
 negatives++
 }
 if(iso.visible)iso.update()
 reverse.count=Math.min(negatives,reverse.instanceMatrix.count);reverse.instanceMatrix.needsUpdate=true
 $('qLabel').textContent='Q* = '+fmt(limit)+'  ·  '+fmt(limit*(U/L)**2)+' s⁻²'
 $('wakeStat').textContent='3D · passo '+frame.t+' · '+(strong?fmt(strong)+' células acima do limiar Q*':'Nenhuma célula acima do limiar Q*')+' · '+(negatives?fmt(negatives)+' com retorno atrás da traseira':'Sem retorno detectado atrás da traseira')+' · mínimo de Ux '+fmt(min*U,3)+' m/s'
 }
 function sync(){
 const on=enabled()
 panel.hidden=!on;group.visible=on&&!!history.length
 if(!on){stop();paint();return}
 $('wakeWait').hidden=!!history.length;$('wakeContent').hidden=!history.length
 if(!history.length)return
 draw3D();drawSlice();paint()
 }
 const colors=[[19,65,174],[26,182,255],[12,24,43],[255,113,72],[255,211,92]]
 function drawSlice(){
 if(!history.length||panel.hidden)return
 const frame=history[+$('wakeTime').value]
 compute(frame)
 const cross=$('wakePlane').value==='cross',layer=+$('station').value
 const radius=Math.min(D-2,Math.ceil((cross?.70:.56)*D))
 const left=cross?D-radius:1,right=cross?D+radius:n-1,bottom=D-radius,top=D+radius
 const width=right-left,height=top-bottom
 const cell=Math.floor(1150/width)
 const w=width*cell,h=height*cell
 canvas.style.maxWidth=(500*width/height)+"px"
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const wx=cross?frame.ox:frame.oy
 const {v,q}=frame
 const index=(i,k)=>cross?layer+n*(i+n*k):i+n*(layer+n*k)
 const limit=cross?1.25:4
 const speed=cross?.18:1
 const fill=document.createElement('canvas');fill.width=width;fill.height=height
 const c=fill.getContext('2d'),pixels=c.createImageData(width,height)
 let back=0,peak=0
 for(let k=bottom;k<top;k++)for(let i=left;i<right;i++){
 const a=index(i,k),z=clamp(2+2*wx[a]/limit,0,3.9999),j=z|0
 const p=4*((top-1-k)*width+i-left)
 if(!mask[a]){if(v[3*a]<0)back++;peak=Math.max(peak,Math.abs(wx[a]))}
 for(let m=0;m<3;m++)pixels.data[p+m]=colors[j][m]+(colors[j+1][m]-colors[j][m])*(z-j)
 pixels.data[p+3]=255
 }
 c.putImageData(pixels,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(fill,0,0,w,h)
 const threshold=+$('qLevel').value
 for(let k=bottom;k<top;k++)for(let i=left;i<right;i++){
 const a=index(i,k),x=(i-left+.5)*cell,y=(top-k-.5)*cell
 if(mask[a]){
 ctx.fillStyle=mask[a]===2?'#070b0e':'#303943';ctx.fillRect(x-cell/2,y-cell/2,cell,cell)
 // Only mark an actual change of tangential velocity sign on consecutive horizontal wall faces.
 if(!cross&&i>left&&mask[a]===1&&mask[a-1]===1){
 for(const step of [n*n,-n*n]){
 if(mask[a+step]||mask[a-1+step])continue
 if(v[3*(a+step)]<0&&v[3*(a-1+step)]>=0){
 ctx.fillStyle='#fff700';ctx.beginPath();ctx.arc(x-cell/2,y-Math.sign(step)*cell/2,cell*.21,0,Math.PI*2);ctx.fill()
 }
 }
 }
 continue
 }
 if(q[a]>=threshold){
 ctx.strokeStyle='#ffcf46';ctx.lineWidth=Math.max(1.5,cell*.055);ctx.beginPath()
 for(const [di,dk] of [[1,0],[-1,0],[0,1],[0,-1]]){
 if(q[index(i+di,k+dk)]>=threshold)continue
 ctx.moveTo(x+(di+dk)*cell/2,y+(-dk+di)*cell/2);ctx.lineTo(x+(di-dk)*cell/2,y+(-dk-di)*cell/2)
 }
 ctx.stroke()
 }
 const u=v[3*a+(cross?1:0)],z=v[3*a+2],mag=Math.hypot(u,z)
 const rev=v[3*a]<0
 if(rev){ctx.fillStyle='#ff3160';ctx.beginPath();ctx.arc(x,y,cell*.2,0,Math.PI*2);ctx.fill()}
 if(mag<.00001)continue
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(-z,u))
 const length=cell*(.20+.61*Math.min(1,Math.sqrt(mag/speed))),head=length*.30
 ctx.beginPath();ctx.moveTo(-length/2,0);ctx.lineTo(length/2,0)
 ctx.moveTo(length/2-head,-head*.64);ctx.lineTo(length/2,0);ctx.lineTo(length/2-head,head*.64)
 ctx.lineWidth=Math.max(2,cell*.055);ctx.strokeStyle='#f8ffff';ctx.stroke();ctx.restore()
 }
 if(!cross){
 ctx.save();ctx.setLineDash([7,6]);ctx.strokeStyle='#ffffff9a';ctx.lineWidth=1.8
 const x=(rear-x0-left)*cell
 ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();ctx.restore()
 }
 $('wakeStep').textContent='Passo '+frame.t+' de '+history.at(-1).t
 $('stationText').textContent=cross?fmt((x0+layer+.5-rear)*L/D)+' m após a traseira':'Y = '+fmt(((y0+layer+.5)/D-1.5)*L)+' m'
 $('wakeScale').textContent='ω'+(cross?'x':'y')+' · ±'+fmt(limit*U/L)+' s⁻¹'
 $('wakeSummary').textContent='Neste corte · '+back+(back===1?' célula com retorno':' células com retorno')+' · pico de |ω'+(cross?'x':'y')+'| '+fmt(peak*U/L)+' s⁻¹'
 $('wakePlay').disabled=history.length<2
 if(inspect){
 const i=clamp(Math.floor(inspect[0]*width),0,width-1)+left,k=top-1-clamp(Math.floor(inspect[1]*height),0,height-1)
 const a=index(i,k)
 ctx.strokeStyle='white';ctx.lineWidth=3;ctx.strokeRect((i-left)*cell+1,(top-1-k)*cell+1,cell-2,cell-2)
 $('wakePoint').textContent=mask[a]?(mask[a]===2?'Abaixo do piso':'Célula da carroceria'):'Ux '+fmt(v[3*a]*U,3)+' m/s · ω'+(cross?'x':'y')+' '+fmt(wx[a]*U/L)+' s⁻¹ · Q* '+fmt(q[a],3)
 }else $('wakePoint').textContent='Toque no corte para medir uma célula.'
 }
 function stop(){clearInterval(timer);timer=null;$('wakePlay').textContent='Reproduzir cortes'}
 $('wakePlane').onchange=()=>{setStation();drawSlice()}
 $('station').oninput=drawSlice
 $('wakeTime').oninput=()=>{stop();drawSlice()}
 $('latest').onclick=()=>{stop();$('wakeTime').value=history.length-1;drawSlice()}
 $('wakePlay').onclick=()=>{
 if(timer){stop();return}
 $('wakePlay').textContent='Pausar cortes'
 const next=()=>{if(!document.hidden){$('wakeTime').value=(+$('wakeTime').value+1)%history.length;drawSlice()}}
 next();timer=setInterval(next,520)
 }
 canvas.onpointerdown=e=>{
 const r=canvas.getBoundingClientRect()
 inspect=[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];drawSlice()
 }
 for(let id of ['showBack','showQ','qLevel'])$(id).oninput=sync
 for(let id of ['paths','mode'])$(id).addEventListener('change',sync)
 return {sync,record,reset}
}

