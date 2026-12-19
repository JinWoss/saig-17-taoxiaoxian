const {chromium}=require('playwright'),assert=require('node:assert/strict'),{start}=require('../app/server.cjs')
;(async()=>{
 const s=await start({path:':memory:',port:0,host:'127.0.0.1'})
 const browser=await chromium.launch({channel:'msedge'}),base='http://127.0.0.1:'+s.port
 try{
 const url=base+'/?table=3#'+s.sign(3)
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),other=await browser.newPage(),k=await browser.newPage()
 const errors=[]
 for(const page of [p,other,k]){page.setDefaultTimeout(4500);page.on('pageerror',e=>errors.push(e.message))}
 const click=(page,name)=>page.getByRole('button',{name,exact:true}).first().click()
 await k.goto(base+'/kitchen'); await p.goto(url)
 await click(p,'加一份鱼籽炸酱面');await click(p,'加一份鱼籽炸酱面')
 await click(p,'加一份卤蛋');await click(p,'去结算');await click(p,'确认下单')
 await click(k,'接单');await click(k,'查看 001 号单详情')
 await click(k,'鱼籽炸酱面上桌一份')
 await p.locator('.mineSummary',{hasText:'已上桌 1'}).waitFor()
 await p.getByText('还没上 2',{exact:true}).first().waitFor()
 await p.screenshot({path:'docs/progress.png'})
 await other.goto(url);await click(other,'我的点单')
 assert(!(await other.locator('body').innerText()).includes('#001'))
 await click(p,'继续点餐');await click(p,'加一份豆浆')
 await click(p,'去结算');await click(p,'确认下单')
 await p.reload();await p.locator('.orderSlip').nth(1).waitFor()
 assert.equal(await p.locator('.orderSlip').count(),2)
 await p.getByText('还没上 3',{exact:true}).first().waitFor()
 await click(k,'鱼籽炸酱面撤回一份')
 await p.getByText('还没上 4',{exact:true}).first().waitFor()
 await click(k,'全部上桌');await p.getByText('已上桌 3',{exact:true}).first().waitFor()
 await click(p,'继续点餐');await click(p,'我的点单')
 await p.getByText('还没上 1',{exact:true}).first().waitFor()
 for(const width of [320,375,430]){await p.setViewportSize({width,height:720});assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1))}
 assert.deepEqual(errors,[])
 console.log('PASS two meals, partial handoff, undo, reload, customer isolation and responsive views')
 }finally{await browser.close();s.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
