import * as T from 'three'
// Splat face measurements into a weighted volume. Sample it at each fragment,
// independent of the size and density of the original Blender triangles.
export function surfaceMap(){
 let tex,data,n,d,links
 const uniforms={volume:{value:null},dim:{value:1},scale:{value:1},channel:{value:0},limit:{value:1},ramp:{value:[]}}
 const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms,
 vertexShader:`varying vec3 localPos;
 void main(){localPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`precision highp sampler3D;
 varying vec3 localPos;
 uniform sampler3D volume;
 uniform float dim,scale,limit;
 uniform int channel;
 uniform vec3 ramp[5];
 void main(){
 vec3 p=localPos*scale+vec3(dim*.5-.5);
 ivec3 b=ivec3(floor(p));vec3 f=fract(p);
 vec4 s=vec4(0.);
 for(int i=0;i<8;i++){
 ivec3 k=ivec3(i&1,(i>>1)&1,i>>2);
 vec3 w=mix(1.-f,f,vec3(k));
 s+=texelFetch(volume,b+k,0)*w.x*w.y*w.z;
 }
 vec3 col=vec3(.15);
 if(s.w>.0001){
 float c=s[channel]/s.w/limit;
 float v=clamp(channel==1?4.*c:2.+2.*c,0.,3.99999);
 int j=int(v);
 col=mix(ramp[j],ramp[j+1],fract(v));
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`})
 function build(pos,D){
 tex?.dispose();d=D;n=2*D+8
 data=new Float32Array(n*n*n*4)
 tex=new T.Data3DTexture(data,n,n,n);tex.format=T.RGBAFormat;tex.type=T.FloatType
 tex.minFilter=tex.magFilter=T.NearestFilter;tex.needsUpdate=true
 uniforms.volume.value=tex;uniforms.dim.value=n;uniforms.scale.value=d
 links=[]
 for(let i=0;i<pos.count;i+=6){
 const p=new T.Vector3().fromBufferAttribute(pos,i).lerp(new T.Vector3().fromBufferAttribute(pos,i+2),.5).multiplyScalar(d).addScalar(n/2-.5)
 let a=[]
 for(let z=Math.ceil(p.z-2);z<=p.z+2;z++)for(let y=Math.ceil(p.y-2);y<=p.y+2;y++)for(let x=Math.ceil(p.x-2);x<=p.x+2;x++){
 const r=(p.x-x)**2+(p.y-y)**2+(p.z-z)**2
 if(r<=4)a.push(4*(x+n*(y+n*z)),Math.exp(-r/1.25))
 }
 links.push(a)
 }
 }
 function update(cp,cf,cx,channel,limit,ramp){
 data.fill(0)
 for(let i=0;i<links.length;i++){
 const a=links[i]
 for(let k=0;k<a.length;k+=2){
 const j=a[k],w=a[k+1]
 data[j]+=w*cp[i];data[j+1]+=w*cf[i];data[j+2]+=w*cx[i];data[j+3]+=w
 }
 }
 tex.needsUpdate=true;uniforms.channel.value=channel;uniforms.limit.value=limit;uniforms.ramp.value=ramp
 }
 function sample(point){
 let p=point.clone().multiplyScalar(d).addScalar(n/2-.5),a=p.clone().floor(),f=p.sub(a),s=[0,0,0,0]
 for(let i=0;i<8;i++){
 let x=i&1,y=i>>1&1,z=i>>2,j=4*(a.x+x+n*(a.y+y+n*(a.z+z)))
 let w=(x?f.x:1-f.x)*(y?f.y:1-f.y)*(z?f.z:1-f.z)
 for(let c=0;c<4;c++)s[c]+=w*data[j+c]
 }
 return s[3]>.0001?s.slice(0,3).map(v=>v/s[3]):null
 }
 return {material,build,update,sample}
}
