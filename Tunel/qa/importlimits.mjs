import assert from 'node:assert/strict'
import {parse} from './parse.js'
let bytes=new ArrayBuffer(120000000),d=new DataView(bytes)
d.setUint32(80,1000000,true)
for(let j=0;j<1000000;j++){d.setFloat32(108+j*50,1,true);d.setFloat32(124+j*50,1,true)}
let data=parse(bytes,false)
assert.equal(data.length,9000000)
assert.equal(data[3],.5)
d.setUint32(80,1000001,true)
assert.throws(()=>parse(bytes,false),/milhão/)
let obj='v 0 0 0\nv 1 0 0\nv 0 1 1\n'+'f -3 -2 -1\n'.repeat(220000)
assert.equal(parse(new TextEncoder().encode(obj).buffer,true).length,1980000)
console.log('120000000 bytes, 1000000 triangles OK; rejected 1000001; OBJ 220000 OK')
