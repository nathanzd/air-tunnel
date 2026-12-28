export function solver(){
self.onmessage=({data:{D,solid,faces,normals,Re,total}})=>{
 const W=5*D,B=3*D,N=W*B*B,U=.06,omega=1/(.5+3*U*D/Re)
 const x=[],y=[],z=[],w=[],off=[],opp=[],eq=[]
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
 let d=a*a+b*b+c*c;if(d>2)continue
 x.push(a);y.push(b);z.push(c);off.push(a+W*(b+B*c));opp.push(18-opp.length)
 let weight=d===0?1/3:d===1?1/18:1/36
 w.push(weight);eq.push(weight*(1+3*a*U+(4.5*a*a-1.5)*U*U))
 }
 let f=new Float32Array(N*19),g=f.slice(),rho=new Float32Array(N)
 for(let i=0;i<N;i++)f.set(eq,i*19)
 const shifts=new Int32Array(9*19)
 for(let j=0;j<9;j++)for(let k=0;k<19;k++){
 let dy=j%3,dz=j/3|0
 shifts[j*19+k]=-off[k]+(dy===1&&y[k]>0?1:dy===2&&y[k]<0?-1:0)*W*B+(dz===1&&z[k]>0?1:dz===2&&z[k]<0?-1:0)*N
 }
 const tangential=new Float32Array(faces.length),xsum=new Float64Array(faces.length)
 const shear=new Float32Array(faces.length),sum=new Float64Array(faces.length)
 let history=[],cp=new Float32Array(faces.length),acc=new Float64Array(faces.length)
 for(let t=1;t<=total;t++){
 let drag=0,lift=0
 const flow=t===20||t%100===0||t===total?new Float32Array(3*N):null
 const air=flow?new Float32Array(N):null
 for(let row=0;row<B*B;row++){
 let j=row%B,l=row/B|0,h=19*((j===0?1:j===B-1?2:0)+(l===0?3:l===B-1?6:0))
 let start=row*W
 for(let i=start+1;i<start+W-1;i++){
 if(solid[i])continue
 let p=i*19,r=0,u=0,v=0,s=0
 for(let k=0;k<19;k++){
 let m=i+shifts[h+k],a
 if(solid[m]){
 a=f[p+opp[k]]
 drag-=2*(a-w[k])*x[k];lift-=2*(a-w[k])*z[k]
 }else a=f[m*19+k]
 g[p+k]=a;r+=a;u+=a*x[k];v+=a*y[k];s+=a*z[k]
 }
 if(!(r>.75&&r<1.25)){postMessage({error:'Instabilidade numérica. Diminua Re e reinicie.'});return}
 rho[i]=r;u/=r;v/=r;s/=r
 if(flow){air[i]=(r-1)*2/(3*U*U);flow[3*i]=u/U;flow[3*i+1]=v/U;flow[3*i+2]=s/U}
 const base=1-1.5*(u*u+v*v+s*s)
 for(let k=0;k<19;k++){
 let q=3*(u*x[k]+v*y[k]+s*z[k])
 g[p+k]+=omega*(w[k]*r*(base+q+.5*q*q)-g[p+k])
 }
 }
 if(flow){flow[3*start]=1;air[start+W-1]=air[start+W-2];for(let k=0;k<3;k++)flow[3*(start+W-1)+k]=flow[3*(start+W-2)+k]}
 let end=(start+W-1)*19
 for(let k=0;k<19;k++){g[start*19+k]=eq[k];g[end+k]=g[end-19+k]}
 }
 ;[f,g]=[g,f]
 history.push([drag,lift])
 if(t>total-100)for(let a=0;a<faces.length;a++)acc[a]+=rho[faces[a]]-1
 if(t>total-100||t%20===0||t===1){
 for(let a=0;a<faces.length;a++){
 let i=faces[a],p=i*19,ux=0,uy=0,uz=0
 for(let k=0;k<19;k++){let value=f[p+k];ux+=x[k]*value;uy+=y[k]*value;uz+=z[k]*value}
 let normal=normals[a]
 let speed=Math.hypot(normal===0?0:ux,normal===1?0:uy,normal===2?0:uz)/(rho[i]*U)
 let cf=4*D*speed/Re
 let tx=normal===0?0:4*D*ux/(rho[i]*U*Re)
 if(t>total-100){sum[a]+=cf;xsum[a]+=tx}
 tangential[a]=t===total?xsum[a]/100:tx
 shear[a]=t===total?sum[a]/100:cf
 }
 }
 if(t%20===0||t===1){
 for(let a=0;a<faces.length;a++)cp[a]=(t===total?acc[a]/100:rho[faces[a]]-1)*2/(3*U*U)
 postMessage({t,history:history.slice(-100),cp,shear,tangential,air,flow},flow?[air.buffer,flow.buffer]:[])
 }
 }
}
}


