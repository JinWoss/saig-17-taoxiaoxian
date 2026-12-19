const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('http'),fs=require('fs')
;(async()=>{
const s=http.createServer((req,res)=>{
 const f=req.url.split('?')[0].split('/').pop()||'index.html'
 if(!/^[a-z]+\.(html|webp|css|js)$/.test(f)||!fs.existsSync('docs/'+f)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({'js':'text/javascript','css':'text/css','html':'text/html','webp':'image/webp'})[f.split('.')[1]])
 res.end(fs.readFileSync('docs/'+f))
})
await new Promise(r=>s.listen(0,'127.0.0.1',r))
const b=await chromium.launch({channel:'msedge'})
try{
 const p=await b.newPage({viewport:{width:1400,height:880}})
 const errs=[];p.on('pageerror',e=>{errs.push(e.message);console.error(e.message)});p.setDefaultTimeout(5000)
 const click=(page,name)=>page.getByRole('button',{name,exact:true}).first().click()
 await p.goto('http://127.0.0.1:'+s.address().port+'/')
 const c=p.frameLocator('#customer'),k=p.frameLocator('#kitchen'),a=p.frameLocator('#owner')
 await click(c,'问陶小仙');await click(c,'一人20元，面加蛋');await click(c,'加入购物车')
 await click(c,'去结算');await click(c,'确认下单')
 await click(k,'接单');await p.waitForTimeout(550);await click(k,'上菜');await click(k,'鱼籽炸酱面上桌一份')
 await c.getByText('已上桌 1',{exact:true}).first().waitFor()
 await p.screenshot({path:'tests/demo-site.png'})
 await click(k,'关闭');await click(p,'店主管理');await click(a,'售罄卤蛋')
 await click(c,'继续点餐');await c.getByText('售罄',{exact:true}).waitFor()
 await p.setViewportSize({width:375,height:780});await click(p,'顾客点单');await click(c,'我的点单')
 await c.getByText('还没上 1',{exact:true}).first().waitFor()
 await click(p,'后厨接单');await click(k,'上菜');await click(k,'全部上桌')
 await click(p,'顾客点单');await c.getByText('已上桌 2',{exact:true}).first().waitFor()
 assert.deepEqual(errs,[])
 console.log('PASS Pages desktop and mobile role switching, order, partial service, menu sync')
}finally{await b.close();s.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
