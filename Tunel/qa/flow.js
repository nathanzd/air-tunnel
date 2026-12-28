import {sampleFine} from './sample.js'
import {sectionView} from './section.js'
import {createTraces} from './traces.js'
import * as T from 'three'
export function createFlow(scene,paint,fit,roadTick){
 const $=id=>document.getElementById(id)
 const planeView=sectionView(scene)
 let road=null
 const traces=createTraces(scene,paint,fit)
 let active=false,contour=false,original,voxel
 const max=3800,segments=6,points=new Float32Array(max*segments*6),colors=new Float32Array(points.length)
 const geom=new T.BufferGeometry(),pos=new T.BufferAttribute(points,3),rgb=new T.BufferAttribute(colors,3)
 geom.setAttribute('position',pos);geom.setAttribute('color',rgb)
 const lines=new T.LineSegments(geom,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.86,depthWrite:false}))
 lines.frustumCulled=false;lines.renderOrder=3
 const plane=new T.Mesh(new T.PlaneGeometry(5,3),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.68,depthWrite:false}))
 plane.position.x=.5;plane.rotation.x=Math.PI/2;plane.renderOrder=1
 const sections=new T.Group()
 scene.add(sections,lines)
 let bounds
 function locate(){
 bounds=[[B,0],[B,0]]
 for(let i=0;i<solid.length;i++)if(solid[i]){
 let y=(i/W|0)%B,z=i/(W*B)|0
 bounds[0][0]=Math.min(bounds[0][0],y);bounds[0][1]=Math.max(bounds[0][1],y)
 bounds[1][0]=Math.min(bounds[1][0],z);bounds[1][1]=Math.max(bounds[1][1],z)
 }
 }
 function drawSections(){
 const mode=$('sectionMode').value,top=mode==='top',all=mode==='all'
 $('sections').hidden=!$('slice').checked||$('mode').value==='off'
 $('sliderBox').hidden=all
 sections.visible=!!field&&!$('sections').hidden
 if(!sections.visible){$('spanInfo').textContent='';return}
 const [lo,hi]=bounds[+top],n=hi-lo+1,slider=$('sectionPos')
 slider.max=n-1;slider.step=1
 const layer=lo+Number(slider.value)
 $('offset').textContent=(top?'Z':'Y')+' = '+((layer+.5-B/2)/D*+$('length').value).toLocaleString('pt-BR',{maximumSignificantDigits:4})+' m'
 $('spanInfo').textContent=all?n+' camadas em Y · '+(n/D*+$('length').value).toLocaleString('pt-BR',{maximumSignificantDigits:4})+' m':'Camada '+(layer-lo+1)+' de '+n
 const num=all?n:1
 while(sections.children.length>num){
 const m=sections.children.at(-1);sections.remove(m);m.material.map.dispose();m.material.dispose()
 }
 for(let a=0;a<num;a++){
 let m=sections.children[a],k=all?lo+a:layer
 if(!m){
 m=new T.Mesh(plane.geometry,plane.material.clone());sections.add(m)
 }
 let tex=m.material.map
 if(!tex||tex.image.width!==W){
 tex?.dispose();tex=new T.DataTexture(new Uint8Array(W*B*4),W,B)
 tex.colorSpace=T.SRGBColorSpace;tex.magFilter=tex.minFilter=T.LinearFilter
 m.material.map=tex;m.material.needsUpdate=true
 }
 let pixels=tex.image.data
 for(let h=0;h<B;h++)for(let x=0;x<W;x++){
 let i=x+W*(top?h+B*k:k+B*h),j=4*(x+W*h)
 let c=lut[Math.min(255,Math.floor(255*scalar[i]))].getHex()
 pixels[j]=c>>16;pixels[j+1]=c>>8&255;pixels[j+2]=c&255;pixels[j+3]=solid[i]||i<W*B*floor?0:255
 }
 tex.needsUpdate=true
 let coord=(k+.5-B/2)/D
 m.position.set(.5,top?0:coord,top?coord:0);m.rotation.x=top?0:Math.PI/2
 m.material.opacity=all?1-Math.pow(.36,1/n):.68;m.renderOrder=1
 }
 }
 function centerSection(){
 if(bounds){let [a,b]=bounds[+($('sectionMode').value==='top')];$('sectionPos').max=b-a;$('sectionPos').value=Math.floor((b-a)/2)}
 drawSections();paint()
 }
 $('sectionMode').onchange=centerSection
 $('sectionPos').oninput=()=>{drawSections();paint()}
 const ramp=[0x122945,0x195f95,0x00adbf,0x76f4ce,0xffcb62].map(n=>new T.Color(n))
 const lut=Array.from({length:256},(_,i)=>{let v=i*4/255,j=Math.min(3,v|0);return ramp[j].clone().lerp(ramp[j+1],v-j)})
 let block=null,floor=0,air,field,solid,D,W,B,scalar,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,clock=0,raf,count
 const particles=Array.from({length:max},()=>new T.Vector3()),v=new T.Vector3(),mid=new T.Vector3(),next=new T.Vector3()
 function sample(p,out,measure){
 let x=(p.x+2)*D,y=(p.y+1.5)*D,z=(p.z+1.5)*D
 if(block){
 const fine=sampleFine(block,x,y,z,out,measure)
 if(fine===-1)return -1
 if(fine){
 if($('mode').value==='curl')return scalar[(x|0)+W*((y|0)+B*(z|0))]
 return out.length()/2
 }
 }
 if(x<.51||x>=W-.51||y<.51||y>=B-.51||z<(floor?floor+.001:.51)||z>=B-.51||solid[(x|0)+W*((y|0)+B*(z|0))])return -1
 const wallWeight=floor?Math.max(0,1-2*(z-floor)):0
 if(wallWeight)z=floor+.5
 x-=.5;y-=.5;z-=.5
 let base=(x|0)+W*((y|0)+B*(z|0)),a=0,cp=0,weight=0
 x%=1;y%=1;z%=1;out.set(0,0,0)
 for(let k=0;k<8;k++){
 let i=base+(k&1)+(k&2?W:0)+(k&4?W*B:0)
 let w=(k&1?x:1-x)*(k&2?y:1-y)*(k&4?z:1-z)
 if(measure&&!solid[i]){cp+=w*air[i];weight+=w}
 out.x+=w*field[3*i];out.y+=w*field[3*i+1];out.z+=w*field[3*i+2];a+=w*scalar[i]
 }
 if(wallWeight){out.multiplyScalar(1-wallWeight);out.x+=wallWeight*road.ratio}
 if(measure)measure.cp=weight?cp/weight:0
 return a
 }
 function seed(n,initial){
 let p=particles[n],r=Math.random
 for(let tries=0;tries<16;tries++){
 let wake=r()<.21
 p.set(wake?.15+r()*1.5:initial?r()*4.8-1.9:-1.94,(r()-.5)*(wake?1.1:1.85),(r()-.5)*(wake?1.1:1.85))
 if(sample(p,v)>=0)break
 }
 for(let j=n*segments*6;j<(n+1)*segments*6;j+=3)p.toArray(points,j)
 }
 function advance(dt){
 const white=$("mode").value==="speed"?.35:.14
 for(let n=0;n<count;n++){
 let p=particles[n],value=sample(p,v)
 mid.copy(p).addScaledVector(v,dt*.5)
 if(value<0||sample(mid,v)<0||sample(next.copy(p).addScaledVector(v,dt),mid)<0||Math.random()<dt*.12){seed(n,false);continue}
 let start=n*segments*6
 points.copyWithin(start,start+6,start+segments*6)
 p.toArray(points,start+segments*6-6);next.toArray(points,start+segments*6-3)
 p.copy(next)
 let c=lut[Math.min(255,Math.floor(value*255))]
 for(let k=0;k<segments;k++){
 let gain=(k+1)/segments,j=start+6*k
 
 for(let m=j;m<j+6;m+=3){
 colors[m]=(c.r+white)*gain;colors[m+1]=(c.g+white)*gain;colors[m+2]=(c.b+white)*gain
 }
 }
 }
 pos.needsUpdate=rgb.needsUpdate=true
 }
 function animate(now){
 if(!active||paused||document.hidden)return
 if(now-clock>=24){roadTick(Math.min(.06,(now-clock)*.001)*Number($("pulseSpeed").value));if(contour)traces.tick(Math.min(.06,(now-clock)*.001));else advance(Math.min(.026,(now-clock)*.00055));clock=now;paint()}
 raf=requestAnimationFrame(animate)
 }
 function play(){
 cancelAnimationFrame(raf)
 $('pause').textContent=paused?'Animar traços':'Pausar traços'
 $('pause').disabled=!active
 if(active&&!paused&&!document.hidden)raf=requestAnimationFrame(animate)
 paint()
 }
 function refresh(reset){
 let curl=$('mode').value==='curl',off=$('mode').value==='off'
 $('traceCount').textContent=''
 $('flowkey').hidden=off
 $('metric').parentElement.hidden=$('paths').value!=='volume'&&!$('slice').checked
 $('density').disabled=$('slice').disabled=off
 active=!!field&&!off;contour=$('paths').value!=='volume'
 $('paths').disabled=off;lines.visible=active&&!contour;traces.show(active&&contour);sections.visible=active&&$('slice').checked
 $('metric').textContent=curl?'Vorticidade · 0':'Velocidade · 0'
 $('limit').textContent='≥ '+(curl?8*+$('speed').value/+$('length').value:2*+$('speed').value).toLocaleString('pt-BR')+(curl?' s⁻¹':' m/s')
 $('note').textContent=!field?'Clique em Simular para calcular o vento. Os traços aparecem a partir do passo 20.':curl?'Tons quentes indicam rotação intensa, que também ocorre sem turbulência.':'Os traços seguem o campo 3D mais recente. A animação continua após o cálculo.'
  const style=$('renderStyle').value
 $('planeSettings').hidden=style!=='section'||off
 $('renderStyle').disabled=off
 planeView.draw(field,air,solid,D,road,block,active)
 if(active&&contour)$('note').textContent=({pressure:'Quanto menor a pressão do ar, mais clara a linha.',section:'Plano XZ por velocidade. As linhas brancas mostram o percurso 3D.',speed:'Linhas coloridas pela velocidade local do ar.'}[style])+' Laranja nas linhas indica retorno. '+($('display').selectedIndex===0?'Ajuste visual ao contorno original.':'Trajetórias sem ajuste.')+' Pulsos indicam direção, sem escala de tempo real.'
 if(!active){drawSections();play();return}
 let N=solid.length
 scalar=new Float32Array(N)
 const diff=(i,k,d)=>field[(i+d)*3+k]-field[(i-d)*3+k]
 for(let i=0;i<N;i++){
 if(solid[i])continue
 if(!curl)scalar[i]=Math.hypot(field[3*i],field[3*i+1],field[3*i+2])/2
 else if(i%W>0&&i%W<W-1&&(i/W|0)%B>0&&(i/W|0)%B<B-1&&i>=W*B&&i<N-W*B){
 scalar[i]=D/16*Math.hypot(diff(i,2,W)-diff(i,1,W*B),diff(i,0,W*B)-diff(i,2,1),diff(i,1,1)-diff(i,0,W))
 }
 }
 drawSections()
 if(contour){traces.bind(original,voxel);traces.trace(sample,block?.D||D,$('paths').value,+$('density').value,$('display').selectedIndex===0,block?{...road,floor:road.floor*2,gap:block.road.gap}:road);play();return}
 count=+$('density').value;geom.setDrawRange(0,count*segments*2)
 if(reset){for(let n=0;n<count;n++)seed(n,true);for(let i=0;i<segments;i++)advance(.018)}
 play()
 }
 $('renderStyle').onchange=()=>{
 if($('renderStyle').value==='section')$('slice').checked=false
 if($('paths').value==='volume')$('paths').value='body'
 refresh(true)
 }
 $('planeY').oninput=()=>{if(active)planeView.draw(field,air,solid,D,road,block,true);else $('planeOffset').textContent='Y = '+(+$('planeY').value*+$('length').value/100).toLocaleString('pt-BR')+' m';paint()}
 $('planeY').onchange=()=>refresh(true)
 $('glyphs').onchange=$('planeY').oninput
 $('paths').onchange=$('density').onchange=()=>refresh(true)
 $('mode').onchange=()=>{
 if($('mode').value==='curl'){$('slice').checked=true;if($('renderStyle').value==='section')$('renderStyle').value='speed'}
 refresh(true)
 }
 $('slice').onchange=()=>{if($('slice').checked&&$('renderStyle').value==='section')$('renderStyle').value='speed';refresh(true)}
 $('pause').onclick=()=>{paused=!paused;play()}
 document.addEventListener('visibilitychange',play)
 function releaseGeometry(){original=voxel=null;traces.release()}
 return {releaseGeometry,redraw(){refresh(true)},clear(){block=null;field=null;refresh(false)},update(data,pressure,d,mask,geo,grid,ground,fine){block=fine;road=ground;floor=road?.floor||0;air=pressure;original=geo;voxel=grid;let first=!field;field=data;D=d;W=5*D;B=3*D;solid=mask;if(first){locate();let [a,b]=bounds[+($('sectionMode').value==='top')];$('sectionPos').max=b-a;$('sectionPos').value=Math.floor((b-a)/2)}refresh(first)}}
}
