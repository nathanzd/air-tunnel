const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const url=process.argv[2]||require('url').pathToFileURL(require('path').resolve('index.html')).href
const pts=['0 0 0','1 0 0','0 1 0','0 0 1']
const ascii='solid teste\n'+[[0,1,2],[0,3,1],[0,2,3],[1,3,2]].map(f=>'facet normal 0 0 0 outer loop '+f.map(i=>'vertex '+pts[i]).join(' ')+' endloop endfacet').join('\n')+'\nendsolid teste'
const obj='v '+pts.join('\nv ')+'\nf 1 2 3\nf 1 4 2\nf 1 3 4\nf 2 4 3'
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
 const p=await browser.newPage({viewport:{width:1440,height:920}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.setDefaultTimeout(12000)
 async function choose(file,keyboard=false){
 const open=p.waitForEvent('filechooser')
 if(keyboard)await p.press('#file','Enter')
 else await p.click('#upload')
 await (await open).setFiles(file)
 await p.waitForFunction(()=>!document.getElementById('file').disabled)
 }
 for(const dim of [3,2]){
 await p.goto(dim===3?url:new URL('Tunel/index.html'+new URL(url).search,url).href)
 const name=dim===3?'#filename':'#name'
 if(dim===3)await p.selectOption('#model',{index:3})
 await choose('Tunel/Fastback-GT.stl')
 assert.match(await p.innerText(name),/Fastback-GT\.stl/)
 assert.equal(await p.innerText('#importError'),'')
 assert.equal(await p.innerText(dim===3?'#err':'#error'),'')
 if(dim===3){
 // An invalid flow parameter used to leave the old mesh on screen.
 await p.setViewportSize({width:390,height:900})
 await p.fill('#speed','')
 await p.selectOption('#display',{index:1})
 await choose('Tunel/Fastback-GT.stl')
 assert.equal(await p.isDisabled('#run'),true)
 assert.equal(await p.evaluate(()=>document.querySelector('#display').selectedIndex),0)
 const box=await p.locator('#scene').boundingBox()
 assert(box.y>=-1&&box.y+box.height<=901)
 if(process.env.STL_PREVIEW)await p.locator('figure').screenshot({path:process.env.STL_PREVIEW})
 await p.fill('#speed','10')
 await p.setViewportSize({width:1440,height:920})
 await p.selectOption('#grid','10')
 await p.selectOption('#steps','600')
 await p.click('#run')
 await p.waitForFunction(()=>document.getElementById('stop').disabled,null,{timeout:60000})
 assert.match(await p.innerText('#status'),/Concluído/)
 console.log('STL binary',await p.innerText('#status'),await p.innerText('#cd'))
 }
 const sample=(name,data)=>({name,mimeType:'application/octet-stream',buffer:Buffer.from(data)})
 await choose(sample('incompleto.stl',new Uint8Array(100)))
 assert.match(await p.innerText('#importError'),/incompleto/)
 assert.match(await p.innerText(name),/Fastback-GT/)
 await choose(sample('Tetra.STL',ascii),true)
 assert.match(await p.innerText(name),/Tetra.STL · 4 /)
 assert.equal(await p.innerText('#importError'),'')
 await choose(sample('Tetra.STL',ascii.replaceAll('vertex','\r\nVERTEX')))
 assert.match(await p.innerText(name),/Tetra.STL · 4 /)
 await choose(sample('Peca.obj',obj))
 assert.match(await p.innerText(name),/Peca.obj/)
 await p.evaluate(data=>{
 const dt=new DataTransfer()
 dt.items.add(new File([data],'arrastado.stl'))
 for(const type of ['dragover','drop'])document.querySelector('canvas').dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt}))
 },ascii)
 await p.waitForFunction(id=>document.querySelector(id).textContent.includes('arrastado.stl'),name)
 await p.evaluate(()=>{window.Worker=class{constructor(){throw Error('Worker disabled for test')}}})
 await choose(sample('alternativo.stl',ascii))
 assert.match(await p.innerText(name),/alternativo.stl/)
 for(const width of [320,390,768,1440]){
 await p.setViewportSize({width,height:920})
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
 }
 console.log(dim+'D OK',await p.innerText(name))
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
