import {parse} from './parse.js'

async function readModel(file,obj,max){
 const buffer=await file.arrayBuffer()
 // Keep the worker URL alive until it has loaded, including on file://.
 const code='const decode='+parse.toString()+';onmessage=({data})=>{try{const p=decode(data.buffer,data.obj,data.max);postMessage({p},[p.buffer])}catch(e){postMessage({error:e.message})}}'
 let url,worker,data
 try{
 url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 worker=new Worker(url)
 data=await new Promise((resolve,reject)=>{
 worker.onmessage=e=>resolve(e.data)
 worker.onmessageerror=worker.onerror=reject
 worker.postMessage({buffer,obj,max},[buffer])
 })
 }catch{
 // Some embedded browsers block blob workers. A transferred buffer is detached.
 return parse(buffer.byteLength?buffer:await file.arrayBuffer(),obj,max)
 }finally{
 worker?.terminate()
 if(url)URL.revokeObjectURL(url)
 }
 if(data.error)throw Error(data.error)
 return data.p
}

export function install(onModel,is2D=false){
 const picker=document.getElementById('file'),label=document.getElementById('uploadText')
 const message=document.getElementById('importError'),idle=label.textContent
 const mb=is2D?30:120
 async function load(files){
 if(!files.length||picker.disabled)return
 const file=files[0]
 message.textContent=''
 try{
 if(files.length!==1)throw Error('Escolha um arquivo por vez.')
 if(!/\.(stl|obj)$/i.test(file.name))throw Error('Escolha um arquivo .stl ou .obj.')
 if(file.size>mb*1000000)throw Error('O limite é '+mb+' MB'+(is2D?'. Use a versão 3D para arquivos de até 120 MB.':'.'))
 picker.disabled=true
 label.textContent='Lendo modelo…'
 const mesh=await readModel(file,/\.obj$/i.test(file.name),is2D?200000:undefined)
 label.textContent='Preparando a malha…'
 await new Promise(resolve=>setTimeout(resolve,0))
 await onModel(mesh,file.name)
 }catch(e){
 const reason=e instanceof DOMException?'Não foi possível abrir o arquivo. Salve uma cópia local e tente novamente.':e.message
 message.textContent=file.name+' · '+reason
 }finally{
 picker.disabled=false
 label.textContent=idle
 }
 }
 picker.onchange=()=>{
 const files=Array.from(picker.files)
 picker.value=''
 load(files)
 }
 document.addEventListener('dragover',event=>{
 if(!event.dataTransfer.types.includes('Files'))return
 event.preventDefault()
 event.dataTransfer.dropEffect='copy'
 document.body.classList.add('dropping')
 })
 document.addEventListener('dragleave',event=>{
 if(!event.relatedTarget)document.body.classList.remove('dropping')
 })
 document.addEventListener('drop',event=>{
 document.body.classList.remove('dropping')
 if(!event.dataTransfer.types.includes('Files'))return
 event.preventDefault()
 load(event.dataTransfer.files)
 })
}
