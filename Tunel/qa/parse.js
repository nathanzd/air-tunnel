// Self-contained for use in an import worker. Avoid retaining all text tokens.
export function parse(buf,obj,max=obj?1000000:2400000){
 const limit=max*9,view=new DataView(buf)
 if(!buf.byteLength)throw Error('O arquivo está vazio. Exporte o modelo novamente.')
 const count=buf.byteLength>=84?view.getUint32(80,true):0
 const binary=!obj&&count>0&&84+50*count<=buf.byteLength
 function invalid(){throw Error('Geometria inválida. Verifique os vértices e as faces do arquivo.')}
 function tooLarge(){throw Error('O modelo excede '+max.toLocaleString('pt-BR')+' triângulos.'+(max===200000?' Use a versão 3D para modelos maiores.':''))}
 if(binary&&count>max)tooLarge()
 // Binary STL already stores float32. Reuse the output array for normalization.
 let data=binary?new Float32Array(count*9):new Float64Array(Math.min(limit,Math.max(900,Math.ceil(buf.byteLength/6))))
 let n=0
 const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
 function emit(x,y,z){
 if(n+3>limit)tooLarge()
 if(n+3>data.length){
 const larger=new Float64Array(Math.min(limit,2*data.length))
 larger.set(data);data=larger
 }
 data[n++]=x;data[n++]=y;data[n++]=z
 for(let j=0;j<3;j++){
 const v=data[n-3+j]
 if(!Number.isFinite(v))invalid()
 low[j]=Math.min(low[j],v);high[j]=Math.max(high[j],v)
 }
 }
 if(binary){
 for(let i=0;i<count;i++)for(let j=0;j<3;j++){
 const a=96+50*i+12*j
 emit(view.getFloat32(a,true),view.getFloat32(a+4,true),view.getFloat32(a+8,true))
 }
 }else if(!obj){
 // Binary files can start with "solid". Check the record length first,
 // and reject incomplete binary data before decoding it as text.
 const head=new Uint8Array(buf,0,Math.min(buf.byteLength,512))
 const utf16=head[0]===255&&head[1]===254?'utf-16le':head[0]===254&&head[1]===255?'utf-16be':null
 if(!utf16&&head.includes(0))throw Error('STL binário incompleto ou sem faces. Exporte o modelo novamente.')
 const text=new TextDecoder(utf16||'utf-8').decode(buf)
 // Whitespace (including newlines) separates STL tokens. A facet may
 // occupy a single line or have line breaks between coordinates.
 const vertex=/(?:^|\s)vertex\s+(\S+)\s+(\S+)\s+(\S+)/gi
 const coordinate=s=>Number(s.replace(',','.'))
 let match
 while((match=vertex.exec(text)))emit(coordinate(match[1]),coordinate(match[2]),coordinate(match[3]))
 if(!n||n%9)throw Error('STL sem triângulos completos. Exporte em STL binário ou ASCII.')
 }else{
 const text=new TextDecoder().decode(buf)
 let vertices=new Float64Array(3000),used=0
 for(const match of text.matchAll(/[^\r\n]+/g)){
 const raw=match[0].trimStart()
 if(!/^[vf]\s/.test(raw))continue
 const tokens=raw.split('#',1)[0].trim().split(/\s+/)
 if(tokens[0]==='f'){
 if(tokens.length<4)invalid()
 let first,prev
 for(let i=1;i<tokens.length;i++){
 const id=Number(tokens[i].split('/',1)[0])
 const k=id>0?3*(id-1):used+3*id
 if(!Number.isInteger(id)||k<0||k>=used)invalid()
 if(i===1)first=k
 if(i>=3)for(const at of [first,prev,k])emit(vertices[at],vertices[at+1],vertices[at+2])
 prev=k
 }
 }else{
 if(used+3>vertices.length){
 if(used>=limit)throw Error('Excesso de vértices OBJ. Remova os vértices soltos.')
 const larger=new Float64Array(Math.min(limit,2*vertices.length));larger.set(vertices);vertices=larger
 }
 for(let j=1;j<=3;j++)vertices[used++]=Number(tokens[j])
 }
 }
 }
 if(!n||n%9)invalid()
 const extent=high.map((v,k)=>v-low[k]),L=Math.max(...extent)
 if(!Number.isFinite(L)||L<=0)invalid()
 const result=binary?data:new Float32Array(n)
 for(let i=0;i<n;i++)result[i]=(data[i]-low[i%3]-.5*extent[i%3])/L
 return result
}
