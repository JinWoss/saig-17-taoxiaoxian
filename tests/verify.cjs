const {start}=require('../app/server.cjs'),{advice}=require('../app/shop.cjs')
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{chromium}=require('playwright'),jsqr=require('jsqr'),{PNG}=require('pngjs')
;(async()=>{
 const folder=fs.mkdtempSync(path.join(require('os').tmpdir(),'tao17-')), database=path.join(folder,'trial.sqlite')
 let s=await start({port:0,path:database,host:'127.0.0.1'})
 const b=await chromium.launch({channel:'msedge'})
 try{
 const owner=await b.newPage({viewport:{width:1366,height:820}})
 await owner.goto('http://127.0.0.1:'+s.port+'/desk')
 const png=PNG.sync.read(await owner.locator('#code svg').screenshot()),decoded=jsqr(png.data,png.width,png.height)
 assert(decoded);const u=new URL(decoded.data)
 assert.equal(u.search,'?table=3');assert.equal(u.hash,'#'+s.sign(3))
 console.log('QR decoded, LAN address included:',u.hostname!=='127.0.0.1')
 await owner.screenshot({path:'tests/desk.png'})
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 u.hostname='127.0.0.1';await p.goto(u.href);await p.waitForSelector('.dish')
 await p.screenshot({path:'tests/menu.png'})
 await p.getByRole('button',{name:'大字'}).tap()
 await p.getByRole('button',{name:'加一份鱼籽炸酱面'}).tap()
 await p.getByRole('button',{name:'去结算'}).tap()
 await p.getByRole('button',{name:'确认下单'}).tap()
 await p.getByText('等待后厨接收').waitFor()
 const o=s.db.list()[0],token=s.sign(3);s.stop()
 s=await start({port:0,path:database,host:'127.0.0.1'})
 assert.equal(s.sign(3),token);assert.deepEqual(s.db.list()[0],o)
 const k=await b.newPage();await k.goto('http://127.0.0.1:'+s.port+'/kitchen')
 await k.getByText('鱼籽炸酱面',{exact:true}).waitFor();await k.waitForTimeout(300)
 assert(s.db.list()[0].seen)
 console.log('PASS order persisted, ticket displayed and acknowledged after restart')
 const menu=s.db.menu()
 const saved=global.fetch
 try{
 for(const [text,expected] of [['[1,7]',true],['[1,1]',false],['[111]',false],['error',false]]){
 global.fetch=async (url,opts)=>({json:async()=>({output:[{type:'message',content:[{type:'output_text',text}]}]})})
 const r=await advice('一人20元，面加蛋',menu,'offline-test')
 assert.equal(r.source.includes('DeepSeek'),expected);assert.equal(r.total,2000)
 }
 } finally{global.fetch=saved}
 console.log('PASS mocked gateway, bad price, unknown dish and malformed output')
 } finally {await b.close();s.stop();fs.unlinkSync(database);fs.rmdirSync(folder)}
})().catch(e=>{console.error(e);process.exitCode=1})
