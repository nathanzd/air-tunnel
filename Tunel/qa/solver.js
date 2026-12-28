export function solver(){
self.onmessage=({data:input})=>{
 const {Re,total,patch}=input
 function make({D,solid,road=null,shape},capture){
 const {faces,normals,wallCells=[]}=capture?input:{faces:[],normals:[]}
 const W=shape?shape[0]:5*D,B=shape?shape[1]:3*D,H=shape?shape[2]:B,N=solid.length,U=.06,omega=1/(.5+3*U*D/Re)
 const odd=1/(.5+(3/16)/(1/omega-.5))
 const x=[],y=[],z=[],w=[],off=[],opp=[],eq=[]
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
 let d=a*a+b*b+c*c;if(d>2)continue
 x.push(a);y.push(b);z.push(c);off.push(a+W*(b+B*c));opp.push(18-opp.length)
 let weight=d===0?1/3:d===1?1/18:1/36
 w.push(weight);eq.push(weight*(1+3*a*U+(4.5*a*a-1.5)*U*U))
 }
 // Velocity of a rigid wheel at the halfway fluid/solid link, in units of U.
 // omega about -Y gives +X at the contact point. Limit the speed on stair-step protrusions.
 const P=W*B,first=road?road.floor:0
 const mirror=x.map((a,k)=>x.findIndex((v,l)=>v===a&&y[l]===y[k]&&z[l]===-z[k]))
 function wallVelocity(i,m){
 if(!road?.spin||!road.wheel[m])return [0,0]
 const c=road.centers[road.wheel[m]-1]
 const dx=((i%W)+(m%W)+1)*.5-c.x,dz=((i/P|0)+(m/P|0)+1)*.5-c.z
 const scale=1/Math.max(road.r,Math.hypot(dx,dz))
 return [-dz*scale,dx*scale]
 }
 const wheelLinks=new Map()
 if(road?.spin)for(let m=first*P;m<N;m++)if(road.wheel[m]){
 for(let k=0;k<19;k++){
 const i=m+off[k]
 if(i<first*P||solid[i])continue
 const [vx,vz]=wallVelocity(i,m)
 wheelLinks.set((i-first*P)*19+k,6*w[k]*U*(x[k]*vx+z[k]*vz))
 }
 }
 const faceSpeed=faces.map((i,j)=>wallVelocity(i,wallCells[j]))
 const baseIndex=first*P
 let f=new Float32Array((N-baseIndex)*19),g=new Float32Array(f.length),rho=new Float32Array(N)
 rho.fill(1)
 for(let i=first*P;i<N;i++)f.set(eq,(i-baseIndex)*19)
 const shifts=new Int32Array(9*19)
 for(let j=0;j<9;j++)for(let k=0;k<19;k++){
 let dy=j%3,dz=j/3|0
 shifts[j*19+k]=-off[k]+(dy===1&&y[k]>0?1:dy===2&&y[k]<0?-1:0)*W*B+(dz===1&&z[k]>0?1:dz===2&&z[k]<0?-1:0)*N
 }
 const tangential=new Float32Array(faces.length),xsum=new Float64Array(faces.length)
 const shear=new Float32Array(faces.length),sum=new Float64Array(faces.length)
 let cp=new Float32Array(faces.length),acc=new Float64Array(faces.length)
 const covered=capture?null:new Uint8Array(N)
 function step(t,report,collect){
 const endStep=shape?total*2:total
 let drag=0,lift=0
 const flow=report?new Float32Array(3*N):null
 const air=flow?new Float32Array(N):null
 for(let row=(shape&&!road?1:first)*B;row<(shape?H-1:H)*B;row++){
 if(shape&&(row%B===0||row%B===B-1))continue
 let j=row%B,l=row/B|0,h=19*((j===0?1:j===B-1?2:0)+(l===0?3:l===B-1?6:0))
 let start=row*W
 for(let i=start+1;i<start+W-1;i++){
 if(solid[i]||covered?.[i])continue
 let p=(i-baseIndex)*19,r=0,u=0,v=0,s=0,mass=0
 for(let k=0;k<19;k++){
 let m=shape?i-off[k]:i+shifts[h+k],a
 if(road&&l===first&&z[k]===1){
 // Halfway no-slip floor. Its own reaction never enters the vehicle force.
 a=f[p+opp[k]]+6*w[k]*rho[i]*U*road.ratio*x[k]
 }else if(!shape&&road&&l===B-1&&z[k]===-1){
 a=f[(i-x[k]-W*y[k]+P)%P*19+(B-1-first)*P*19+mirror[k]]
 }else if(solid[m]){
 const incident=f[p+opp[k]]
 const correction=road?.spin&&road.wheel[m]?rho[i]*(wheelLinks.get(p+k)||0):0
 a=incident+correction
 mass+=correction
 const exchange=incident+a-2*w[k]
 drag-=exchange*x[k];lift-=exchange*z[k]
 }else a=f[(m-baseIndex)*19+k]
 g[p+k]=a;r+=a;u+=a*x[k];v+=a*y[k];s+=a*z[k]
 }
 // Restore mass locally for voxelized curved moving walls via the rest population.
 if(mass){g[p+9]-=mass;r-=mass}
 if(!(r>.75&&r<1.25)){throw Error('Instabilidade numérica. Diminua Re e reinicie.')}
 rho[i]=r;u/=r;v/=r;s/=r
 if(flow){air[i]=(r-1)*2/(3*U*U);flow[3*i]=u/U;flow[3*i+1]=v/U;flow[3*i+2]=s/U}
 const base=1-1.5*(u*u+v*v+s*s)
 if(road){
 for(let k=0;k<9;k++){
 const h=p+18-k,dot=3*(u*x[k]+v*y[k]+s*z[k])
 const evenDelta=omega*(w[k]*r*(base+.5*dot*dot)-.5*(g[p+k]+g[h]))
 const oddDelta=odd*(w[k]*r*dot-.5*(g[p+k]-g[h]))
 g[p+k]+=evenDelta+oddDelta;g[h]+=evenDelta-oddDelta
 }
 g[p+9]+=omega*(r*base/3-g[p+9])
 }else for(let k=0;k<19;k++){
 let q=3*(u*x[k]+v*y[k]+s*z[k])
 g[p+k]+=omega*(w[k]*r*(base+q+.5*q*q)-g[p+k])
 }
 }
 if(shape)continue
 if(flow){flow[3*start]=1;air[start+W-1]=air[start+W-2];for(let k=0;k<3;k++)flow[3*(start+W-1)+k]=flow[3*(start+W-2)+k]}
 let end=(start+W-1-baseIndex)*19
 for(let k=0;k<19;k++){g[(start-baseIndex)*19+k]=eq[k];g[end+k]=g[end-19+k]}
 }
 ;[f,g]=[g,f]
 if(collect){
 if(t>endStep-100)for(let a=0;a<faces.length;a++)acc[a]+=rho[faces[a]]-1
 if(t>endStep-100||t%20===0||t<=2){
 for(let a=0;a<faces.length;a++){
 let i=faces[a],p=(i-baseIndex)*19,ux=0,uy=0,uz=0
 for(let k=0;k<19;k++){let value=f[p+k];ux+=x[k]*value;uy+=y[k]*value;uz+=z[k]*value}
 ux-=rho[i]*U*faceSpeed[a][0];uz-=rho[i]*U*faceSpeed[a][1]
 let normal=normals[a]
 let speed=Math.hypot(normal===0?0:ux,normal===1?0:uy,normal===2?0:uz)/(rho[i]*U)
 let cf=4*D*speed/Re
 let tx=normal===0?0:4*D*ux/(rho[i]*U*Re)
 if(t>endStep-100){sum[a]+=cf;xsum[a]+=tx}
 tangential[a]=t===endStep?xsum[a]/100:tx
 shear[a]=t===endStep?sum[a]/100:cf
 }
 }
 if(t%20===0||t<=2||t===endStep){
 for(let a=0;a<faces.length;a++)cp[a]=(t===endStep?acc[a]/100:rho[faces[a]]-1)*2/(3*U*U)
 }
 }
 return {flow,air,drag,lift}
 }
 return {W,B,H,P,baseIndex,covered,step,omega,cp,shear,tangential,x,y,z,w,get f(){return f}}
 }
 // Two-level, cell-centred overlap. Only one coarse layer is restricted
 // each cycle. Coarse distributions deeper in the patch are never stepped.
 function couple(c,b){
 const {W,B,H,P,x,y,z,w}=b,[ox,oy,oz]=patch.origin
 const outer=[],ids=[],weights=[],inner=[],blocks=[]
 const floor=!!patch.road
 for(let k=0;k<H;k++)for(let j=0;j<B;j++)for(let i=0;i<W;i++){
 const a=i+W*j+P*k
 if(i&&i<W-1&&j&&j<B-1&&(floor||k)&&k<H-1)continue
 outer.push(19*a)
 const X=ox+i*.5-.25,Y=oy+j*.5-.25,Z=Math.max(oz+k*.5-.25,input.road?.floor||0)
 const parent=Math.floor(X)+Math.floor(Y)*c.W+Math.floor(Z)*c.P-c.baseIndex
 for(let v=0;v<8;v++){
 const p=v&1,q=(v>>1)&1,r=v>>2
 ids.push(19*(parent+p+q*c.W+r*c.P))
 weights.push((p?X%1:1-X%1)*(q?Y%1:1-Y%1)*(r?Z%1:1-Z%1))
 }
 }
 const samples=[]
 for(let k=floor?0:1;k<H/2-1;k++)for(let j=1;j<B/2-1;j++)for(let i=1;i<W/2-1;i++){
 const ic=ox+i+(oy+j)*c.W+(oz+k)*c.P
 const ib=2*(i+j*W+k*P)
 c.covered[ic]=1
 samples.push(ic,ib)
 if(i!==1&&i!==W/2-2&&j!==1&&j!==B/2-2&&(floor||k!==1)&&k!==H/2-2)continue
 inner.push((ic-c.baseIndex)*19)
 for(let v=0;v<8;v++)blocks.push(19*(ib+(v&1)+((v>>1)&1)*W+(v>>2)*P))
 }
 const tmp=new Float64Array(19),previous=new Float32Array(outer.length*19)
 // Transfer conserved moments and the even non-equilibrium stress with
 // acoustic scaling. Discard unresolved odd kinetic modes at the join.
 function scale(src,dst,ratio){
 const div=1/src.omega-1
 return Math.abs(div)<.05?0:Math.max(-1.5,Math.min(1.5,ratio*(1/dst.omega-1)/div))
 }
 const up=scale(c,b,.5),down=scale(b,c,2)
 function put(f,p,gain){
 let r=0,u=0,v=0,s=0
 for(let l=0;l<19;l++){const a=tmp[l];r+=a;u+=a*x[l];v+=a*y[l];s+=a*z[l]}
 const base=r-1.5*(u*u+v*v+s*s)/r
 for(let l=0;l<=9;l++){
 const dot=3*(u*x[l]+v*y[l]+s*z[l]),j=18-l
 const e=w[l]*(base+.5*dot*dot/r)
 const even=e+gain*(.5*(tmp[l]+tmp[j])-e)
 f[p+l]=even+w[l]*dot;f[p+j]=even-w[l]*dot
 }
 }
 function prolong(first){
 const src=c.f,dst=b.f
 for(let h=0;h<outer.length;h++){
 tmp.fill(0)
 for(let a=h*8;a<h*8+8;a++){
 const offset=ids[a],wt=weights[a]
 for(let l=0;l<19;l++)tmp[l]+=wt*src[offset+l]
 }
 const start=19*h
 if(first)previous.set(tmp,start)
 else for(let l=0;l<19;l++)tmp[l]=.5*(tmp[l]+previous[start+l])
 put(dst,outer[h],up)
 }
 }
 function restrict(){
 const src=b.f,dst=c.f
 for(let h=0;h<inner.length;h++){
 tmp.fill(0)
 for(let a=h*8;a<h*8+8;a++){
 const offset=blocks[a]
 for(let l=0;l<19;l++)tmp[l]+=.125*src[offset+l]
 }
 put(dst,inner[h],down)
 }
 }
 function compose(root,local){
 for(let h=0;h<samples.length;h+=2){
 let i=samples[h],base=samples[h+1],u=0,v=0,z=0,p=0,n=0
 for(let a=0;a<8;a++){
 const j=base+(a&1)+((a>>1)&1)*W+(a>>2)*P
 if(patch.solid[j])continue
 u+=local.flow[j*3];v+=local.flow[j*3+1];z+=local.flow[j*3+2];p+=local.air[j];n++
 }
 if(n){
 root.flow[3*i]=u/n;root.flow[3*i+1]=v/n;root.flow[3*i+2]=z/n;root.air[i]=p/n
 }
 }
 }
 return {prolong,restrict,compose}
 }
 try{
 const coarse=make(input,!patch),wall=patch?make(patch,true):coarse
 const link=patch?couple(coarse,wall):null,history=[]
 for(let t=1;t<=total;t++){
 const report=t===20||t%100===0||t===total
 if(link)link.prolong(true)
 const root=coarse.step(t,report,!link)
 let drag=root.drag,lift=root.lift,local=null
 if(link){
 const first=wall.step(2*t-1,false,2*t-1>total*2-100)
 link.prolong(false)
 local=wall.step(2*t,report,true)
 link.restrict()
 if(report)link.compose(root,local)
 history.push([first.drag,first.lift]);drag=local.drag;lift=local.lift
 }
 history.push([drag,lift])
 if(t===1||t%20===0||t===total){
 const {cp,tangential,shear}=wall,{flow,air}=root
 const fineFlow=local?.flow,fineAir=local?.air
 const transfer=report?[flow.buffer,air.buffer]:[]
 if(fineFlow)transfer.push(fineFlow.buffer,fineAir.buffer)
 postMessage({t,history:history.slice(-100),cp,tangential,shear,flow,air,fineFlow,fineAir},transfer)
 }
 }
 }catch(e){postMessage({error:e.message})}
}
}
