import * as T from 'three'
const $=id=>document.getElementById(id)
const fmt=x=>x.toLocaleString('pt-BR',{maximumFractionDigits:2})
// The color transfer function is shared between the ribbons and the fine lines.
// Bounds are fixed in Cp, so a change of density or camera cannot alter a value.
export function lineView(scene,paint,fit){
 const uniforms={style:{value:0},clock:{value:0},chosen:{value:-1},screen:{value:new T.Vector2()},power:{value:1}}
 const fragmentShader=`
 uniform float clock,power,chosen,style;
 vec3 velocity(float x){
 float t=clamp(x/1.35,0.,1.)*7.;
 vec3 c[8];c[0]=vec3(.051,.106,.31);c[1]=vec3(.098,.286,.671);c[2]=vec3(.067,.667,.847);c[3]=vec3(.075,.8,.682);
 c[4]=vec3(.573,.847,.388);c[5]=vec3(1.,.867,.294);c[6]=vec3(.976,.427,.137);c[7]=vec3(.737,.118,.176);
 int i=min(int(t),6);return sRGBTransferEOTF(vec4(mix(c[i],c[i+1],t-float(i)),1.)).rgb;
 }
 varying vec4 info;
 varying float opacity;
 varying float edge;
 void main(){
 float suction=smoothstep(0.,.45,-info.y);
 float compression=smoothstep(0.,.6,info.y);
 float pulse=fract(info.x*1.58-clock*.88);
 float head=smoothstep(.70,.965,pulse)*(1.-smoothstep(.965,1.,pulse));
 vec3 base=mix(vec3(.01,.31,.86),vec3(.68,1.,.94),suction);
 base=mix(base,vec3(.115,.048,.39),compression);
 if(style==1.)base=velocity(info.y);
 if(style==2.)base=vec3(.90,.98,1.);
 if(info.z<-.002)base=vec3(1.,.15,.01);
 float alpha=opacity*(.60+.36*suction+.33*head)*(1.-smoothstep(.58,1.,abs(edge)));
 if(style==2.&&info.w<0.)alpha*=.32;
 if(style==1.)alpha*=1.35;
 if(chosen>=0.){
  if(abs(chosen-info.w)>.25)alpha*=.065;
  else alpha=.98*(1.-smoothstep(.62,1.,abs(edge)));
 }
 float tail=smoothstep(.54,.69,pulse)*(1.-smoothstep(.69,.82,pulse));
 gl_FragColor=vec4(mix(base,vec3(1.),head*(style==2.?0.:.34))*(1.-(style==2.?.84:.52)*tail),clamp(alpha*power,0.,1.));
 #include <colorspace_fragment>
 }`
 const common=`
 uniform float chosen;
 varying vec4 info;
 varying float opacity;
 varying float edge;
 `
 const background=new T.LineSegments(new T.BufferGeometry(),new T.ShaderMaterial({uniforms,fragmentShader,
 transparent:true,depthWrite:false,vertexShader:common+`
 attribute vec4 values;
 void main(){
 info=values;edge=0.;
 float front=dot(position,normalize(cameraPosition));
 opacity=.225*(1.-.80*smoothstep(.10,.45,front));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`}))
 const main=new T.Mesh(new T.InstancedBufferGeometry(),new T.ShaderMaterial({uniforms,fragmentShader,
 transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
 vertexShader:common+`
 attribute vec3 startPoint,endPoint;
 attribute vec4 startData,endData;
 uniform vec2 screen;uniform float clock;
 void main(){
 vec4 a=projectionMatrix*modelViewMatrix*vec4(startPoint,1.);
 vec4 b=projectionMatrix*modelViewMatrix*vec4(endPoint,1.);
 vec2 d=(b.xy/b.w-a.xy/a.w)*screen;
 d/=max(length(d),.0001);
 vec2 normal=vec2(-d.y,d.x);
 info=mix(startData,endData,position.x);edge=position.y;opacity=1.;
 bool selected=abs(chosen-info.w)<.25;
 float beat=fract(info.x*1.58-clock*.88);
 float peak=smoothstep(.75,.965,beat)*(1.-smoothstep(.965,1.,beat));
 float width=(selected?2.65:1.04+.35*smoothstep(0.,.45,-info.y))*(1.+peak*.60);
 vec4 clip=mix(a,b,position.x);
 clip.xy+=(normal*position.y*width+d*(position.x-.5)*.48)*2./screen*clip.w;
 if(a.w<=.001||b.w<=.001)clip=vec4(2.,2.,2.,1.);
 gl_Position=clip;
 }`}))
 main.onBeforeRender=()=>uniforms.screen.value.set(Math.max(1,$('scene').clientWidth),Math.max(1,$('scene').clientHeight))
 const marker=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshBasicMaterial({color:0xffd047,depthTest:false,transparent:true}))
 marker.onBeforeRender=(_,scene,camera)=>{marker.scale.setScalar(Math.max(.009,6.5*marker.position.distanceTo(camera.position)*2*Math.tan(camera.fov*Math.PI/360)/Math.max(1,$('scene').clientHeight)))};marker.renderOrder=9;marker.visible=false
 const group=new T.Group()
 main.frustumCulled=background.frustumCulled=false
 background.renderOrder=4;main.renderOrder=6
 group.add(background,main,marker);scene.add(group)
 let focus=[],bp=[],bd=[],points=[],values=[],visible=false,inspecting=false
 function reset(){
 uniforms.style.value={pressure:0,speed:1,section:2}[$('renderStyle').value]
 focus=[];bp=[];bd=[];points=[];values=[]}
 function add(path,highlight,id){
 if(path.length<3)return
 const code=highlight?focus.length:-2
 if(highlight)focus.push(path)
 const coords=highlight?points:bp,info=highlight?values:bd
 for(let j=1;j<path.length;j++){
 const a=path[j-1],b=path[j]
 if(a.p.distanceToSquared(b.p)>.004)continue
 for(const s of [a,b]){
 coords.push(s.p.x,s.p.y,s.p.z)
 info.push(s.t+(id*.618034)%1,uniforms.style.value===0?s.cp:s.speed,s.ux,code)
 }
 }
 }
 function commit(){
 $('airLow').parentElement.hidden=uniforms.style.value!==0
 const q=.6125*(+$('speed').value)**2
 $('airLow').textContent='Ar ≤ −'+fmt(.45*q)+' Pa'
 $('airHigh').textContent='≥ +'+fmt(.6*q)+' Pa'
 background.geometry.dispose()
 const g=background.geometry=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(bp,3))
 g.setAttribute('values',new T.Float32BufferAttribute(bd,4))
 main.geometry.dispose()
 const r=main.geometry=new T.InstancedBufferGeometry()
 r.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3))
 r.setIndex([0,1,2,0,2,3])
 for(let [arr,size,key] of [[points,3,'Point'],[values,4,'Data']]){
 const data=new T.InstancedInterleavedBuffer(new Float32Array(arr),size*2)
 for(let i=0;i<2;i++)r.setAttribute((i?'end':'start')+key,new T.InterleavedBufferAttribute(data,size,i*size))
 }
 r.instanceCount=points.length/6
 bp=[];bd=[];points=[];values=[]
 $('lineNumber').max=String(Math.max(1,focus.length))
 $('inspectLine').disabled=!focus.length
 read()
 }
 function read(){
 const open=inspecting&&visible&&focus.length>0
 $('inspectPanel').hidden=!open
 $('inspectLine').textContent=open?'Ver conjunto':'Seguir uma linha'
 marker.visible=open
 const id=Math.min(focus.length-1,+$('lineNumber').value-1)
 uniforms.chosen.value=open?id:-1
 if(open){
 let path=focus[id],length=+$('length').value,V=+$('speed').value,q=.6125*V*V
 let index=Math.round((path.length-1)*+$('probeDistance').value/1000)
 let point=path[index]
 marker.position.copy(point.p);marker.scale.setScalar(.012)
 $('which').textContent='Linha '+(id+1)+' de '+focus.length
 $('reading').textContent=fmt(point.cp*q)+' Pa · '+fmt(point.speed*V)+' m/s · X '+fmt(point.raw.x*length)+' m'
 const canvas=$('plot'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height
 ctx.clearRect(0,0,w,h)
 const max=Math.max(.05,...path.map(a=>Math.abs(a.cp)))
 ctx.strokeStyle='#40505c';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke()
 const gradient=ctx.createLinearGradient(0,0,0,h)
 gradient.addColorStop(0,'#967dfd');gradient.addColorStop(.5,'#45b8f5');gradient.addColorStop(1,'#dafff8')
 ctx.strokeStyle=gradient;ctx.lineWidth=3;ctx.beginPath()
 for(let i=0;i<path.length;i++)ctx.lineTo(w*i/(path.length-1),h*(.5-.44*path[i].cp/max))
 ctx.stroke();ctx.strokeStyle='#ffd047';ctx.beginPath()
 let x=w*index/(path.length-1);ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()
 $('plotInfo').textContent='Pressão relativa ao longo da linha · mínimo '+fmt(Math.min(...path.map(a=>a.cp))*q)+' Pa · máximo '+fmt(Math.max(...path.map(a=>a.cp))*q)+' Pa'
 }
 }
 function seekLow(){
 const path=focus[+$('lineNumber').value-1]
 if(!path)return
 let j=0
 for(let i=1;i<path.length;i++)if(path[i].cp<path[j].cp)j=i
 $('probeDistance').value=1000*j/(path.length-1)
 }
 $('minAir').onclick=()=>{seekLow();read();paint()}
 $('inspectLine').onclick=()=>{inspecting=!inspecting;if(inspecting)seekLow();read();paint()}
 $('probeDistance').oninput=$('lineNumber').oninput=()=>{read();paint()}
 $('fitLine').onclick=()=>{
 const path=focus[+$('lineNumber').value-1]
 if(path)fit(path.map(s=>s.p))
 }
 function scrub(e){
 const rect=$('plot').getBoundingClientRect()
 $('probeDistance').value=1000*(e.clientX-rect.left)/rect.width;read();paint()
 }
 $('plot').onpointerdown=e=>{$('plot').setPointerCapture(e.pointerId);scrub(e)}
 $('plot').onpointermove=e=>{if($('plot').hasPointerCapture(e.pointerId))scrub(e)}
 $('linePower').oninput=()=>{uniforms.power.value=+$('linePower').value/100;paint()}
 return {group,reset,add,commit,tick(dt){uniforms.clock.value+=dt*Number($("pulseSpeed").value)},show(on){
 visible=group.visible=on;$('lineTools').hidden=!on;read()
 }}
}

