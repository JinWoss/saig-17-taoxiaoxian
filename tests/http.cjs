const test=require('node:test'),a=require('node:assert/strict')
const {start}=require('../app/server.cjs')
test('table code, remote access control and receipt',async t=>{
 const s=await start({port:0,path:':memory:',host:'127.0.0.1',localAdmin:false})
 t.after(()=>s.stop())
 const base='http://127.0.0.1:'+s.port
 const api=async(op,data={},token='')=>{const r=await fetch(base+'/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','x-access':token},body:JSON.stringify(data)});return [r.status,await r.json()]}
 a.equal((await api('edit'))[0],403);a.equal((await api('orders'))[0],403)
 a.equal((await api('edit',{},s.kitchen))[0],403)
 const code=s.sign(3), req={table:3,key:'c'.repeat(32),kind:'打包',items:[{id:1,n:1,v:1}]}
 a.equal((await api('create',req,s.sign(4)))[0],403)
 const [status,o]=await api('create',req,code)
 a.equal(status,200);a.equal(o.total,1800)
 a.equal((await api('orders',{},s.kitchen))[1][0].kind,'打包')
 await api('update',{id:o.id,op:'收到'},s.kitchen)
 a.ok((await api('status',{key:req.key}))[1].seen)
 a.equal((await api('update',{id:o.id,op:'收款'},s.kitchen))[0],403)
 a.equal((await fetch(base+'/../server.cjs')).status,404)
})
