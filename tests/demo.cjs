const {chromium}=require('playwright'),assert=require('node:assert/strict'),{start}=require('../app/server.cjs')
;(async()=>{
 const s=await start({path:':memory:',host:'127.0.0.1',port:0})
 const browser=await chromium.launch({channel:'msedge'}),base='http://127.0.0.1:'+s.port
 try{
 const errs=[],page=async(w,h,m=false)=>{
 const p=await browser.newPage({viewport:{width:w,height:h},isMobile:m,hasTouch:m,deviceScaleFactor:m?2:1})
 p.on('pageerror',e=>{console.log(e.message);errs.push(e.message)});p.setDefaultTimeout(5000);return p}
 const p=await page(390,844,true),k=await page(1366,820),a=await page(1440,920)
 const click=(p,n)=>p.getByRole('button',{name:n,exact:true}).first().click()
 const shot=async(p,name)=>{await p.waitForTimeout(230);assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1));await p.screenshot({path:'演示截图/'+name+'.png'})}
 await a.goto(base+'/desk');await a.locator('#code svg').waitFor()
 await k.goto(base+'/kitchen');await p.goto(base+'/?table=3#'+s.sign(3))
 await p.getByText('鱼籽炸酱面',{exact:true}).first().waitFor()
 await click(p,'问陶小仙');await click(p,'一人20元，面加蛋');await p.getByText('加入购物车',{exact:true}).waitFor()
 await shot(p,'01-菜单推荐');await click(p,'加入购物车');await click(p,'去结算')
 await p.locator('#note').fill('少葱，酱分开放');await shot(p,'02-金额核对')
 await click(p,'确认下单');await k.getByText('少葱，酱分开放',{exact:true}).waitFor()
 await p.getByText('后厨已收到',{exact:true}).waitFor();await shot(k,'03-后厨收单')
 await click(k,'接单');await p.getByText('制作中',{exact:true}).waitFor();await click(k,'上菜');await click(k,'全部上桌')
 await p.getByText('已出餐',{exact:true}).waitFor(); await click(p,'继续点餐')
 await click(p,'加一份鱼籽炸酱面');await click(p,'加一份卤蛋');await click(p,'去结算')
 await click(a,'菜单管理');await click(a,'编辑鱼籽炸酱面');await a.locator('#price').fill('19');await click(a,'保存菜品')
 await click(a,'售罄卤蛋');await a.getByRole('button',{name:'恢复卤蛋'}).waitFor()
 await a.locator('#toast').waitFor({state:'hidden'});await shot(a,'04-店主改价售罄');await p.getByText(/已售罄/).first().waitFor();await shot(p,'05-购物车同步')
 await click(p,'移除卤蛋');await click(p,'确认变更');await click(p,'返回菜单');await click(p,'大字');await click(p,'打包')
 for(const [width,height] of [[320,676],[844,390],[768,1024]]){
 await p.setViewportSize({width,height});assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1))}
 await p.setViewportSize({width:390,height:844});await click(p,'去结算');await click(p,'确认下单')
 await k.getByText('打包',{exact:true}).first().waitFor()
 assert.equal(s.db.list()[0].total,1900);assert.equal(s.db.list()[1].total,2000)
 await click(a,'恢复卤蛋');await click(a,'订单收银');await click(a,'确认收款');await click(a,'确认已收款')
 assert(s.db.list().some(x=>x.paid))
 await click(a,'菜单管理');await click(a,'＋ 新增菜品')
 await a.locator('input[name=name]').fill('小碗拌面');await a.locator('#price').fill('8.50');await click(a,'保存菜品')
 await a.getByText('小碗拌面',{exact:true}).waitFor()
 await click(p,'继续点餐');await p.getByText('小碗拌面',{exact:true}).waitFor()
 await click(p,'问陶小仙');await click(p,'有什么面');await p.locator('#answer').getByText(/小碗拌面/).waitFor()
 await click(p,'关闭');await click(p,'标准字')
 await click(k,'开启声音');await click(k,'关闭声音')
 await click(a,'桌码与开店');await a.locator('#table').selectOption('5')
 await a.locator('.poster h2',{hasText:'05 号桌'}).waitFor()
 await click(a,'配对后厨');await a.locator('.staff svg').waitFor();await click(a,'关闭')
 assert.deepEqual(errs,[]);console.log('PASS mobile, kitchen, owner, live changes, takeaway, receipt')
 } finally {await browser.close();s.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
