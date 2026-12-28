import assert from 'node:assert/strict'
import {parse} from './parse.js'
let bytes=new ArrayBuffer(120000000),d=new DataView(bytes)
d.setUint32(80,1000000,true)
for(let j=0;j<1000000;j++){d.setFloat32(108+j*50,1,true);d.setFloat32(124+j*50,1,true)}
let data=parse(bytes,false)
assert.equal(data.length,9000000)
assert.equal(data[3],.5)
// Largest full binary record count within the 120 MB file limit.
const count=Math.floor((bytes.byteLength-84)/50)
d.setUint32(80,count,true)
d.setFloat32(128+(count-1)*50,1,true)
data=parse(bytes,false)
assert.equal(data.length,count*9)
assert.equal(data.at(-1),.5)
assert.throws(()=>parse(bytes,false,200000),/200\.000/)
assert.throws(()=>parse(bytes.slice(0,-50),false),/incompleto/)
let obj='v 0 0 0\nv 1 0 0\nv 0 1 1\n'+'f -3 -2 -1\n'.repeat(220000)
assert.equal(parse(new TextEncoder().encode(obj).buffer,true).length,1980000)
console.log('120000000 bytes, '+count+' STL triangles OK; 2D limit, truncated input and OBJ 220000 OK')
