import {refineGeometry,surfaceFaces,drawMesh} from './refinement.js'
import {roadGeometry,roadScene} from './road.js'
import {wakeView} from './wake.js'
import {fastback} from './car.js'
import {surfaceMap} from './surface.js'
import {createFlow} from './flow.js'
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {solver} from './solver.js'
import {install} from './importer.js'
const $=id=>document.getElementById(id),val=id=>['model','display'].includes(id)?$(id).selectedIndex:+$(id).value,fmt=n=>Number(n.toPrecision(4)).toLocaleString('pt-BR',{maximumSignificantDigits:4})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.01,100)
camera.up.set(0,0,1)
let renderer
try{renderer=new T.WebGLRenderer({canvas:$('scene'),alpha:true,antialias:true})}catch(e){
 $('file').disabled=true
 $('importError').textContent=$('err').textContent='WebGL 2 indisponível. Abra a página no Edge com aceleração gráfica para visualizar o modelo.'
 throw e
}
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
let controls=new OrbitControls(camera,renderer.domElement)
controls.minDistance=.5;controls.maxDistance=10;controls.enablePan=false
const paint=()=>renderer.render(scene,camera)
controls.addEventListener('change',paint)
function home(){
 const car=val('model')===3,roadView=car&&$('ground').value!=='free'
 controls.target.set(roadView?.13:0,0,roadView?.145:0)
 camera.position.set(-1.1,-3.2,roadView?.70:1.0).setLength((car?1.8:3.65)/Math.min(1,camera.aspect)).add(controls.target);controls.update()
 if(val('model')===4&&original.geometry.attributes.position){
 const geo=original.geometry
 if(!geo.boundingBox)geo.computeBoundingBox()
 const {min,max}=geo.boundingBox,points=[]
 for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])points.push(new T.Vector3(x,y,z))
 fitTrajectory(points)
 }else paint()
}
$('home').onclick=home
new ResizeObserver(()=>{let {clientWidth:w,clientHeight:h}=$('scene');renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();home()}).observe($('scene').parentNode)
function fitTrajectory(points){
 const sphere=new T.Box3().setFromPoints(points).getBoundingSphere(new T.Sphere())
 const dir=camera.position.clone().sub(controls.target).normalize()
 const slope=Math.tan(camera.fov*Math.PI/360)
 const view=camera.quaternion.clone().invert()
 let distance=.5
 for(const point of points){
 const v=point.clone().sub(sphere.center).applyQuaternion(view)
 distance=Math.max(distance,v.z+.15+1.13*Math.max(Math.abs(v.x)/camera.aspect,Math.abs(v.y))/slope)
 }
 controls.maxDistance=Math.max(10,distance*1.25)
 controls.target.copy(sphere.center)
 camera.position.copy(sphere.center).addScaledVector(dir,distance)
 controls.update();paint()
}
const grid=new T.GridHelper(6,36,0x415769,0x1c2d3c);grid.rotation.x=Math.PI/2;grid.position.z=-.76;scene.add(grid)
const arrows=new T.Group();scene.add(arrows)
for(let y of [-.45,0,.45])arrows.add(new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(-.97,y,0),.32,0x76ebd6,.075,.045))
controls.addEventListener("change",()=>{grid.visible=Math.abs(camera.position.z)>.15;paint()})
scene.add(new T.HemisphereLight(0xffffff,0xacbccc,1.8))
const light=new T.DirectionalLight(0xffffff,2);light.position.set(-3,-4,6);scene.add(light)
let original=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({color:0xbbcfde,side:T.DoubleSide})),
model=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
const marker=new T.Mesh(new T.SphereGeometry(1,16,12),new T.MeshBasicMaterial({color:0xffffff}))
marker.visible=false;scene.add(model,original,marker)
const graphite=new T.MeshStandardMaterial({color:0x425b71,metalness:.28,roughness:.42,side:T.DoubleSide})
const mapped=surfaceMap(),plain=original.material
let nx,localDrag,point=null
function show(){original.visible=!val('display');model.visible=!original.visible;paint();readProbe()}
$('display').onchange=()=>{probe=-1;point=null;show();stream.redraw()}
function wing(){
 let a=[],edge=[]
 for(let s of [1,-1])for(let i=0;i<=40;i++){
 let x=s===1?i/40:1-i/40
 edge.push([.65*(x-.5),s*.85*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4)])
 }
 for(let i=1;i<edge.length;i++){
 let [x,z]=edge[i-1],[X,Z]=edge[i]
 for(let y of [-.5,.5])a.push(0,y,0,x,y,z,X,y,Z)
 a.push(x,-.5,z,x,.5,z,X,.5,Z,x,-.5,z,X,.5,Z,X,-.5,Z)
 }
 return new Float32Array(a)
}
const spokes=[]
let shapes=[wing(),new T.SphereGeometry(.5,48,32).toNonIndexed().attributes.position.array,new T.BoxGeometry().toNonIndexed().attributes.position.array,fastback(spokes)]
let probe=-1;let worker,D,solid,faces,normals,shear,colors,A,q,cell,total,records=[],last,valid=false
const axes=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
const groundScene=roadScene(scene,grid)
let patch=null,meshReason='',areaCells=0,road=null,wallCells=[],roadSetup=null,cacheKey='',fileVersion=0
function settings(){
 const car=val('model')===3,user=val('model')===4,on=$('ground').value!=='free'
 const tires=on&&(car||user)&&$('wheels').value!=='none'
 $('groundOptions').hidden=!on;$('axleOptions').hidden=!car&&!user
 $('wheelSpecs').hidden=!user||!tires
 $('extra').disabled=!on
 $('adaptive').disabled=!on||val('grid')>32
 $('meshSwitch').hidden=$('adaptive').disabled
 if(!on&&val('grid')===48)$('grid').value=32
 for(let id of ['angle','yaw']){$(id).disabled=tires;if(tires)$(id).value=0}
 $('roadInfo').textContent=''
 if(!on)return null
 const L=val('length'),factor=car?1/4.6:1/L
 if(!$('clearance').value||!$('clearance').validity.valid)throw Error('Confira a distância ao chão.')
 const config={ratio:+($('ground').value==='moving'),clearance:val('clearance')/L,tires,spin:tires&&$('wheels').value==='rolling',radius:0,width:0,track:0,axles:[]}
 if(tires){
 const p=shapes[val('model')]
 let lo=Infinity,hi=-Infinity
 for(let i=0;i<p.length;i+=3){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}
 const [r,w,t,f,b]=(car?[.351,.254,1.67,.84,3.76]:['radius','tread','track','frontAxle','rearAxle'].map(val)).map(x=>x*factor)
 if(!(r>0&&r<=.5&&w>0&&t>w&&t+w<=1.1&&f>=r&&b-f>=2*r&&b+r<=hi-lo+.001))throw Error('Confira as medidas dos pneus e dos eixos em relação ao modelo.')
 Object.assign(config,{radius:r,width:w,track:t,axles:[lo+f,lo+b]})
 }
 return config
}
function roadReadout(){
 if(!road)return
 const resolved=patch?.road||road
 const speed=val('speed'),rpm=road.spin?speed*30/(Math.PI*roadSetup.radius*val('length')):0
 const units=roadSetup.tires?' · '+fmt(rpm)+' rpm · diâmetro de '+fmt(resolved.r*2)+' células':''
 $('roadInfo').textContent='Piso a '+fmt(speed*road.ratio)+' m/s'+units+'. '+(resolved.gap<3?'Folga central de '+resolved.gap+(resolved.gap===1?' célula. ':' células. ')+(resolved.gap===0?'A passagem está fechada no centro da malha.':(patch?.D||D)<48?'Use ao menos a base 24 com refinamento para avaliar o assoalho.':'O fluxo sob o modelo ainda está pouco resolvido.'):'')+(road.spin!==!!road.ratio&&roadSetup.tires?' Ensaio com escorregamento.':'')
}
function meshPreview(){
 if(!patch)return
 const tires=patch.road.centers.length>0
 $('cutTires').hidden=!tires
 const center=!tires||$('cutCenter').getAttribute('aria-pressed')==='true'
 $('meshCaption').textContent=(center?'Corte no centro do modelo. ':'Corte pelas rodas · pneus em âmbar. ')+'A borda verde delimita o bloco fino, incluindo a transição.'
 drawMesh($('meshCanvas'),patch,center)
}
for(const key of ['cutCenter','cutTires'])$(key).onclick=()=>{
 for(const id of ['cutCenter','cutTires'])$(id).setAttribute('aria-pressed',id===key?'true':'false')
 meshPreview()
}
function setGeometry(){
 stream.releaseGeometry()
 const geo=new T.BufferGeometry()
 // The free, unrotated preview can share the imported coordinates. Rotation
 // and ground alignment modify positions, so keep the source intact there.
 const source=shapes[val('model')]
 const transform=val('yaw')||val('angle')||$('ground').value!=='free'
 geo.setAttribute('position',new T.BufferAttribute(transform?source.slice():source,3))
 if(val('yaw'))geo.rotateZ(val('yaw')*Math.PI/180)
 if(val('angle'))geo.rotateY(val('angle')*Math.PI/180)
 geo.computeVertexNormals()
 original.geometry.dispose();original.geometry=geo
 return geo
}
function voxelize(preview){
 roadSetup=settings()
 D=val('grid')
 const W=5*D,B=3*D,N=W*B*B,center=[2*D,B/2,B/2],stride=[1,W,W*B]
 const nextKey=JSON.stringify([val('model'),fileVersion,D,val('angle'),val('yaw'),roadSetup,$('adaptive').checked])
 if(cacheKey!==nextKey){
 cacheKey='';groundScene.reset();road=null
 solid=new Uint8Array(N)
 const geo=preview||setGeometry()
 if(roadSetup){
 road=roadGeometry(geo,D,solid,roadSetup)
 groundScene.configure(road,D,roadSetup,geo,val('model')===3?spokes:[])
 }else{
 const pos=geo.attributes.position,tri=new T.Triangle(),box=new T.Box3(),low=new T.Vector3(),high=new T.Vector3(),shift=new T.Vector3(...center)
 for(let i=0;i<pos.count;i+=3){
 tri.setFromAttributeAndIndices(pos,i,i+1,i+2)
 if(tri.getArea()<1e-14)continue
 for(let p of [tri.a,tri.b,tri.c])p.multiplyScalar(D*.999999).add(shift)
 low.copy(tri.a).min(tri.b).min(tri.c).floor()
 high.copy(tri.a).max(tri.b).max(tri.c).floor()
 for(let z=low.z;z<=high.z;z++)for(let y=low.y;y<=high.y;y++)for(let x=low.x;x<=high.x;x++){
 let j=x+W*(y+B*z)
 if(solid[j])continue
 box.min.set(x,y,z);box.max.set(x+1,y+1,z+1)
 if(box.intersectsTriangle(tri))solid[j]=1
 }
 }
 // Fill inaccessible interior cells from an exterior flood.
 let queue=new Int32Array(N),end=1;solid[0]=2
 for(let a=0;a<end;a++){
 let i=queue[a]
 for(let d of stride)for(let j of [i-d,i+d])if(solid[j]===0){solid[j]=2;queue[end++]=j}
 }
 for(let i=0;i<N;i++)solid[i]=+(solid[i]!==2)
 }
 patch=null;meshReason=''
 if(road&&$('adaptive').checked){
 const plan=refineGeometry(geo,D,road,roadSetup)
 if(plan.reason)meshReason=plan.reason
 else patch=plan
 }
 const d=patch?.D||D
 const surf=surfaceFaces(patch?.solid||solid,patch?.shape||[W,B,B],patch?center.map((x,k)=>2*(x-patch.origin[k])):center,d,patch?0:road?.floor||0)
 ;({faces,normals,nx,wallCells,area:areaCells}=surf)
 model.geometry.dispose();model.geometry=new T.BufferGeometry()
 model.geometry.setAttribute('position',new T.BufferAttribute(surf.points,3))
 colors=new T.BufferAttribute(new Float32Array(surf.points.length),3)
 model.geometry.setAttribute('color',colors);model.geometry.computeVertexNormals()
 mapped.build(model.geometry.attributes.position,d)
 cacheKey=nextKey
 }
 const count=N-(road?road.floor*W*B:0),extra=patch?.solid.length||0
 const d=patch?.D||D
 const fmtCount=x=>x.toLocaleString('pt-BR')
 $('meshPreview').hidden=!patch
 if(patch){
 const saved=100*(1-(count+extra)/road.uniformCells)
 $('meshSummary').textContent='Base '+D+' → '+d+' no veículo · Δx local '+fmt(val('length')/d*1000)+' mm. '+fmtCount(extra)+' células no bloco. '+Math.round(saved)+'% menos células alocadas que na malha '+d+' uniforme.'
 meshPreview()
 }else $('meshSummary').textContent=!road?'Disponível com piso fixo ou móvel.':meshReason||(D>32?'Malha uniforme. Use base até 32 para refinar.':'Malha uniforme. Ative o refinamento para reduzir o espaçamento local.')
 roadReadout()
 cell=val('length')/d;A=val('area')||areaCells*cell*cell;q=.5*1.225*val('speed')**2
 $('info').textContent=fmtCount(count+extra)+' células alocadas · Δx na superfície '+fmt(cell)+' m · Área ref. '+fmt(A)+' m² · Bloqueio '+fmt(100*areaCells/(B*(B-(road?.floor||0))*(d/D)**2))+'%'
 $('low').textContent='Pressão · ≤ −'+fmt(2*q)+' Pa';$('high').textContent='≥ +'+fmt(2*q)+' Pa'
 colorize();show()
}
const palette=[0x264bdb,0x41c9f5,0xe0e9e9,0xffa04a,0xd52b35].map(c=>new T.Color(c))
const pressureRamp=[0x1836df,0x00a6ee,0x22d395,0xffca19,0xff1006].map(c=>new T.Color(c))
const friction=[0x102653,0x058ea8,0x69e5c9,0xffbd4c,0xef4035].map(c=>new T.Color(c))
function colorize(cp){
 const channel=$('surface').selectedIndex,active=channel===1,drag=channel===2
 $('contrast').hidden=channel!==0
 $('pressureKey').querySelectorAll('i').forEach((el,i)=>el.style.background=channel===0?(i?'linear-gradient(90deg,#22d395,#ffca19,#ff1006)':'linear-gradient(90deg,#1836df,#00a6ee,#22d395)'):(i?'linear-gradient(90deg,#e0e9e9,#ffa04a,#d52b35)':'linear-gradient(90deg,#264bdb,#41c9f5,#e0e9e9)'))
 if(channel===3){
 original.material=graphite
 $('pressureKey').hidden=$('shearKey').hidden=true
 $('range').textContent='Superfície neutra · clique para consultar as medições.'
 for(let i=0;i<colors.count;i++)colors.setXYZ(i,.06,.11,.17)
 colors.needsUpdate=true;readProbe();return
 }
 const values=cp?[cp,shear,localDrag][channel]:null
 const pal=active?friction:drag?palette:pressureRamp,unit=drag?' N/m²':' Pa'
 let low=Infinity,high=-Infinity
 if(values)for(let c of values){low=Math.min(low,c);high=Math.max(high,c)}
 let peak=values?Math.max(Math.abs(low),Math.abs(high),1e-8):1
 const clipped=channel===0&&val('contrast')<100
 if(values&&clipped){
 const abs=values.map(Math.abs).sort()
 peak=Math.max(peak*.05,abs[Math.floor(abs.length*val('contrast')/100)])
 }
 original.material=cp?mapped.material:plain
 if(cp)mapped.update(cp,shear,localDrag,channel,peak,pal)
 $('pressureKey').hidden=active;$('shearKey').hidden=!active
 $('pressureKey').childNodes[2].textContent=drag?'0 N/m²':'0 Pa'
 $('low').textContent=values?(clipped?'≤ −':'−')+fmt(peak*q)+unit:'—'
 $('high').textContent=values?(clipped?'≥ +':'+')+fmt(peak*q)+unit:'—'
 $('shearMax').textContent=values?fmt(peak*q)+' Pa':'—'
 const color=new T.Color()
 for(let i=0;i<faces.length;i++){
 let c=values?values[i]/peak:0
 let v=Math.max(0,Math.min(3.99999,active?4*c:c*2+2)),j=Math.floor(v)
 color.copy(pal[j]).lerp(pal[j+1],v-j)
 for(let k=0;k<6;k++)colors.setXYZ(i*6+k,color.r,color.g,color.b)
 }
 $('range').textContent=values?['Pressão relativa','Cisalhamento estimado','Arrasto local estimado'][channel]+' na malha · '+fmt(low*q)+' a '+fmt(high*q)+unit:'Aguardando simulação'
 colors.needsUpdate=true;readProbe()
}
function finish(msg){
 worker?.terminate();worker=null;$('run').disabled=!valid;$('stop').disabled=true;$('status').textContent=msg
}
const wake=wakeView(scene,paint)
const stream=createFlow(scene,paint,fitTrajectory,groundScene.tick)
const importHint=$('filename').textContent
let previousModel=0,saved=null,revision=0
function prepare(imported=false){
 const current=++revision
 const car=val('model')===3
 if(car&&previousModel!==3){
 saved=['angle','yaw','length','grid','area','re','surface','paths','ground','wheels','clearance'].map(id=>$(id).value)
 $('angle').value=$('yaw').value=0;$('length').value=4.6;$('grid').value=24;$('area').value='';$('re').value=80
 $('ground').value='moving';$('wheels').value='rolling';$('clearance').value=0;
 $('surface').value='pressure';$('paths').value='body';$('slice').checked=false
 if($('mode').value==='off')$('focus').click()
 }
 if(!car&&previousModel===3&&saved){
 ;['angle','yaw','length','grid','area','re','surface','paths','ground','wheels','clearance'].forEach((id,i)=>$(id).value=saved[i])
 if(val('model')===4){$('angle').value=$('yaw').value=0;$('area').value=''}
 }
 const changed=previousModel!==val('model')
 if(changed&&val('model')===4){$('ground').value='free';$('wheels').value='none'}
 previousModel=val('model')
 $('carinfo').hidden=!car;$('filename').hidden=car
 $('filename').textContent=val('model')===4?$('model').value+' · '+(shapes[4].length/9).toLocaleString('pt-BR')+' triângulos. Confira a dimensão em metros.':importHint
 $('carinfo').textContent='Fastback GT · '+(shapes[3].length/9).toLocaleString('pt-BR')+' triângulos · pneus de raio 0,351 m na escala de fábrica. Malha fina pode levar vários minutos.'

 arrows.visible=true;stream.clear();wake.reset()
 valid=false;finish('Configurando');$('err').textContent='';$('progress').value=0
 probe=-1;point=null;records=[];last=null;shear=null;$('csv').disabled=true
 for(let id of ['drag','lift','cd','cl'])$(id).textContent='—'
 let preview=null
 if(imported||changed&&val('model')===4){
 // Display the imported triangles even when a CFD parameter is invalid.
 groundScene.reset();cacheKey='';road=null;patch=null
 $('meshPreview').hidden=true
 $('info').textContent=$('meshSummary').textContent=$('roadInfo').textContent=''
 $('display').selectedIndex=0
 original.material=plain
 preview=setGeometry()
 show();home()
 if(imported){
 $('scene').scrollIntoView({block:'nearest'})
 return new Promise(resolve=>setTimeout(()=>{if(current===revision)complete();resolve()},32))
 }
 }
 complete()
 function complete(){
 try{
 for(let id of ['angle','yaw','length','speed','area']){
 let el=$(id);if(!el.validity.valid||(!el.value&&id!=='area'))throw Error('Confira o campo '+el.labels[0].textContent)
 }
 voxelize(preview);valid=true;finish('Pronto para simular')
 }catch(e){$('err').textContent=e.message;finish('Verifique o modelo e os parâmetros')}
 if(changed&&!preview)home()
 }
}
for(let el of document.querySelectorAll('aside input:not([type=file]),aside select:not(#display)'))el.addEventListener('input',()=>prepare())
install((data,name)=>{
 shapes[4]=data
 fileVersion++
 $('wheels').value='none';$('ground').value='free'
 $('model').options[4]=new Option(name,name);$('model').selectedIndex=4
 $('angle').value=$('yaw').value=0;$('area').value=''
 return prepare(true)
})
$('stop').onclick=()=>finish('Interrompido · resultados parciais')
$('run').onclick=()=>{
 prepare();if(!valid)return
 $('display').selectedIndex=0;show()
 total=val('steps');$('progress').max=total
 let url=URL.createObjectURL(new Blob(['('+solver.toString()+')()'],{type:'text/javascript'}))
 worker=new Worker(url);URL.revokeObjectURL(url)
 $('run').disabled=true;$('stop').disabled=false;$('status').textContent='Iniciando cálculo'
 worker.onerror=e=>{finish('Falha no cálculo');$('err').textContent=e.message||'Reduza a resolução e tente novamente.'}
 worker.onmessage=({data:{t,history,cp,error,flow,air,fineFlow,fineAir,tangential,shear:cf}})=>{
 if(error){finish(error);return}
 if(flow){arrows.visible=false;wake.record(t,flow,D,solid,model.geometry,road);stream.update(flow,air,D,solid,groundScene.staticMesh()||original.geometry,model.geometry,road,patch?{...patch,field:fineFlow,pressure:fineAir}:null)}
 let factor=1.225*(val('speed')/.06)**2*cell**2/history.length
 let drag=0,lift=0
 for(let [x,z] of history){drag+=x*factor;lift+=z*factor}
 let cd=drag/(q*A),cl=lift/(q*A)
 $('drag').textContent=fmt(drag)+' N';$('lift').textContent=fmt(lift)+' N'
 $('cd').textContent=fmt(cd);$('cl').textContent=fmt(cl)
 records.push([t,drag,lift,cd,cl]);last=cp;shear=cf;localDrag=cp.map((c,i)=>tangential[i]-nx[i]*c);colorize(cp);$('csv').disabled=false
 $('progress').value=t;$('status').textContent='Calculando · '+t+' / '+total
 if(t===total)finish('Concluído · '+total+' passos')
 }
 worker.postMessage({D,solid,faces,normals,road,wallCells,patch,Re:val('re'),total})
}
$('csv').onclick=()=>{
 let lines=['passo,arrasto_N,sustentacao_N,Cd,Cl,Re,vento_ms,dimensao_m,area_m2,ataque_deg,giro_deg,resolucao,piso,vel_piso_ms,rodas,rpm,distancia_piso_m,resolucao_local,dx_local_m']
 for(let row of records)lines.push([...row,val('re'),val('speed'),val('length'),A,val('angle'),val('yaw'),D,$('ground').value,(road?.ratio||0)*val('speed'),roadSetup?.tires?$('wheels').value:'none',road?.spin?30*val('speed')/(Math.PI*roadSetup.radius*val('length')):0,road?val('clearance'):'',patch?.D||D,cell].join(','))
 lines.push('','x_m,y_m,z_m,pressao_relativa_Pa,Cp,cisalhamento_Pa,Cf,arrasto_local_N_m2')
 let p=model.geometry.attributes.position
 for(let i=0;i<faces.length;i++)lines.push([...['getX','getY','getZ'].map(k=>(p[k](6*i)+p[k](6*i+2))*val('length')/2),last[i]*q,last[i],shear[i]*q,shear[i],localDrag[i]*q].join(','))
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}));a.download='fluxo3d.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
prepare();home()




function readProbe(){
 marker.visible=!!last&&!!point
 let result=''
 if(marker.visible){
 marker.position.copy(point);marker.scale.setScalar(.16/D)
 let v=original.visible?mapped.sample(point):[last[probe],shear[probe],localDrag[probe]]
 result=v?'Pressão '+fmt(v[0]*q)+' Pa · Atrito '+fmt(v[1]*q)+' Pa · Arrasto local '+fmt(v[2]*q)+' N/m²':'Sem amostras próximas'
 }
 $('probe').textContent=result;paint()
}
const ray=new T.Raycaster()
let start
$('scene').addEventListener('pointerdown',e=>start=[e.clientX,e.clientY])
$('scene').addEventListener('click',e=>{
 if(!last||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
 const r=$('scene').getBoundingClientRect()
 ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
 let hit=ray.intersectObject(original.visible?original:model)[0]
 point=hit?.point||null
 probe=hit?Math.floor(hit.faceIndex/2):-1;readProbe()
})

$('side').onclick=()=>{const roadView=road&&val('model')===3
 controls.target.set(roadView?.14:0,0,roadView?.135:0);camera.position.set(0,-(val('model')===3?1.48:3.45)/Math.min(1,camera.aspect),0).add(controls.target);controls.update();paint()}


$('surface').onchange=()=>colorize(last)
let previous='speed'
$('focus').onclick=()=>{
 const mode=$('mode')
 if(mode.value==='off')mode.value=previous
 else{previous=mode.value;mode.value='off';show()}
 mode.dispatchEvent(new Event('change'))
}
$('mode').addEventListener('change',()=>{$('focus').textContent=$('mode').value==='off'?'Mostrar fluxo':'Isolar superfície'})


function inspect(x,y,z){
 controls.target.set(0,0,0)

 camera.position.set(x,y,z).setLength((val('model')===3?1.58:2.25)/Math.min(1,camera.aspect))
 controls.update();paint()
}
$('above').onclick=()=>inspect(0,-.0001,1)
$('rear').onclick=()=>inspect(1,0,0)
function windDirection(){
 const v=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion.clone().invert())
 const arrow=Math.abs(v.z)>.96?(v.z>0?'⊙ em sua direção':'⊗ para o fundo'):['→','↗','↑','↖','←','↙','↓','↘'][(8+Math.round(Math.atan2(v.y,v.x)*4/Math.PI))%8]
 $('windDir').textContent='VENTO +X '+arrow
}
controls.addEventListener('change',windDirection);windDirection()

$('quarter').onclick=()=>{
 controls.target.set(0,0,0)
 if($('mode').value==='off')$('focus').click()
 if($('slice').checked)$('slice').click()
 if($('renderStyle').value==='section')$('renderStyle').value='speed'
 $('paths').value='wake';$('paths').dispatchEvent(new Event('change'))
 const box=new T.Box3().setFromBufferAttribute(original.geometry.attributes.position)
 box.getCenter(controls.target);controls.target.x=box.max.x+.055
 const size=box.getSize(new T.Vector3())
 camera.position.set(.85,-1.9,.61).setLength(Math.max(1.55,size.z*2.45,size.y*1.85)/Math.min(1,camera.aspect)).add(controls.target);controls.update();paint()
}

$('front').onclick=()=>inspect(-1,0,0)
$('contrast').onchange=()=>colorize(last)


$('exitWake').onclick=()=>{$('paths').value='body';$('paths').dispatchEvent(new Event('change'));home()}
