export function parse(buf,obj){
 const t=[],v=[],d=new DataView(buf),n=buf.byteLength>=84?d.getUint32(80,true):0
 if(!obj&&n&&84+50*n<=buf.byteLength){
 if(n>200000)throw Error()
 for(let j=0;j<n;j++)for(let k=0;k<9;k++)t.push(d.getFloat32(96+j*50+4*k,true))
 }else for(let line of new TextDecoder().decode(buf).split(/\r?\n/)){
 let [op,...a]=line.split('#')[0].trim().split(/\s+/)
 if(obj&&op==='v')v.push(a.slice(0,3).map(Number))
 if(obj&&op==='f'){
 let ids=a.map(s=>{let i=Number(s.split('/')[0]);return v[i<0?v.length+i:i-1]})
 for(let k=2;k<ids.length;k++){t.push(...ids[0],...ids[k-1],...ids[k]);if(t.length>1800000)throw Error()}
 }
 if(!obj&&op==='vertex')t.push(...a.slice(0,3).map(Number))
 if(t.length>1800000)throw Error()
 }
 if(!t.length||t.length%9||!t.every(Number.isFinite))throw Error()
 let lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
 t.forEach((x,i)=>{let k=i%3;lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)})
 let l=Math.max(...hi.map((x,k)=>x-lo[k]))
 if(!l||!isFinite(l))throw Error()
 return Float32Array.from(t,(x,i)=>(x-lo[i%3])/l-(hi[i%3]-lo[i%3])/(2*l))
}

