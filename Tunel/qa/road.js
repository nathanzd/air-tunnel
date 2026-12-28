import * as T from 'three'
// Road axes: nose toward -X, axle along Y, up +Z. Distances in mesh cells.
export function roadGeometry(geo,D,solid,config,block=null){
 config.clearance??=0
 const W=block?.shape[0]??5*D,B=block?.shape[1]??3*D,P=W*B
 const [ox,oy,oz]=block?block.origin.map(a=>a*2):[0,0,0]
 const X=2*D-ox,Y=1.5*D-oy,Z=1.5*D-oz
 geo.computeBoundingBox()
 const bounds=geo.boundingBox
 // Compare against an independent uniform run, before snapping the floor to this grid.
 const uniformCells=60*D*D*(6*D-Math.round(3*D+2*D*(bounds.min.z-config.clearance)))
 const floor=block?0:Math.round(B/2+(bounds.min.z-config.clearance)*D)
 if(!block&&floor<2)throw Error("Distância grande demais. Reduza a distância ao piso.")
 if(!block)geo.translate(0,0,(floor-B/2)/D+config.clearance-bounds.min.z)
 const wheel=new Uint8Array(solid.length)
 const {axles,radius,track,width,spin}=config
 const r=radius*D,centers=[]
 for(const x of axles)for(const sign of [-1,1])centers.push({x:X+x*D,y:Y+sign*track*D/2,z:floor+r+config.clearance*D})
 // Ray/triangle intersections along z; center sampling prevents the conservative
 // triangle shell from filling the underbody gap. Use closed meshes only.
 const columns=new Map(),pos=geo.attributes.position
 for(let i=0;i<pos.count;i+=3){
 const ax=pos.getX(i)*D+X,ay=pos.getY(i)*D+Y
 const bx=pos.getX(i+1)*D+X,by=pos.getY(i+1)*D+Y
 const cx=pos.getX(i+2)*D+X,cy=pos.getY(i+2)*D+Y
 const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
 if(Math.abs(det)<1e-11)continue
 for(let x=Math.floor(Math.min(ax,bx,cx));x<=Math.max(ax,bx,cx);x++)
 for(let y=Math.floor(Math.min(ay,by,cy));y<=Math.max(ay,by,cy);y++){
 const dx=x+.500003-ax,dy=y+.500007-ay
 const u=(dx*(cy-ay)-dy*(cx-ax))/det,v=((bx-ax)*dy-(by-ay)*dx)/det
 if(u<0||v<0||u+v>1)continue
 const z=(pos.getZ(i)*(1-u-v)+pos.getZ(i+1)*u+pos.getZ(i+2)*v)*D+Z
 const key=x+W*y
 if(!columns.has(key))columns.set(key,[])
 columns.get(key).push(z)
 }
 }
 for(const [key,raw] of columns){
 raw.sort((a,b)=>a-b)
 const hits=raw.filter((z,i)=>!i||z-raw[i-1]>1e-5)
 for(let j=0;j+1<hits.length;j+=2){
 for(let k=Math.max(floor,Math.ceil(hits[j]-.5));k+.5<hits[j+1];k++)solid[key+k*P]=1
 }
 }
 // Cylindrical tire envelopes fill spoke and rim gaps, for both locked and rolling tests.
 if(config.tires){
 const band=Math.max(.501,width*D/2)
 for(const [j,c] of centers.entries()){
 let count=0
 for(let k=floor;k<c.z+r;k++)for(let y=Math.floor(c.y-band);y<=c.y+band;y++)
 for(let x=Math.floor(c.x-r);x<=c.x+r;x++){
 if(Math.abs(y+.5-c.y)>band||(x+.5-c.x)**2+(k+.5-c.z)**2>r*r)continue
 const i=x+W*y+P*k
 wheel[i]=j+1;solid[i]=1;count++
 }
 if(!count)throw Error('Uma roda não foi resolvida. Aumente a resolução ou confira as medidas.')
 }
 }
 let gap=0
 while(gap<Math.min(D,solid.length/P-floor)&&!solid[X+W*Y+(floor+gap)*P])gap++
 return {floor,wheel,r,centers,spin,ratio:config.ratio,gap,uniformCells}
}
export function roadScene(scene,grid){
 const rig=new T.Group(),wheels=new T.Group()
 const floor=new T.Mesh(new T.PlaneGeometry(5,3),new T.MeshBasicMaterial({color:0x17212b,side:T.DoubleSide}))
 floor.position.x=.5;floor.renderOrder=-1
 const strips=new T.Group()
 const paint=new T.MeshBasicMaterial({color:0x8be3cc})
 for(let s of [-1,1])for(let j=-5;j<=5;j++){
 const dash=new T.Mesh(new T.PlaneGeometry(.20,.006),paint);dash.position.set(.44*j,s*.355,.001);strips.add(dash)
 }
 rig.add(floor,strips,wheels);scene.add(rig)
 let setup=null,travel=0
 function reset(){
 rig.visible=false;grid.position.z=-.76;setup?.reference?.dispose();setup=null
 for(let o of wheels.children)o.geometry.dispose()
 wheels.clear()
 }
 function configure(road,d,config,geo,spokes){
 const reference=config.spin&&spokes.length?geo.clone():null
 setup={road,d,config,geo,spokes,reference};travel=0
 rig.position.z=road.floor/d-1.5;grid.position.z=rig.position.z+.0005
 rig.visible=true
 if(config.tires)for(const c of road.centers){
 let s=Math.sign(c.y-1.5*d)
 const ring=new T.Mesh(new T.RingGeometry(config.radius*.73,config.radius*.87,18,1,0,1.28).rotateX(Math.PI/2),paint)
 ring.position.set(c.x/d-2,c.y/d-1.5+s*(config.width/2+.003),config.clearance+road.r/d)
 wheels.add(ring)
 }
 tick(0)
 }
 function tick(dt){
 if(!setup)return
 const {road,config}=setup
 travel+=dt*.32
 strips.position.x=travel*road.ratio%.44
 wheels.visible=document.getElementById('display').selectedIndex===0
 const angle=road.spin?-travel/config.radius:0
 for(let w of wheels.children)w.rotation.y=angle
 if(setup.reference&&wheels.visible){
 const c=Math.cos(angle),s=Math.sin(angle)
 for(const key of ['position','normal']){
 const dest=setup.geo.attributes[key],src=setup.reference.attributes[key].array
 dest.clearUpdateRanges()
 for(const {start,end,x} of setup.spokes){
 const px=key==='position'?x:0,pz=key==='position'?rig.position.z+config.clearance+config.radius*.348/.351:0
 for(let j=start;j<end;j+=3){
 const dx=src[j]-px,dz=src[j+2]-pz
 dest.array[j]=px+c*dx+s*dz;dest.array[j+2]=pz-s*dx+c*dz
 }
 dest.addUpdateRange(start,end-start)
 }
 dest.needsUpdate=true
 }
 }
 }
 return {reset,configure,tick,staticMesh:()=>setup?.reference}
}
