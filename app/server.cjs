const http=require('node:http'),crypto=require('node:crypto'),os=require('node:os'),fs=require('node:fs'),pathLib=require('node:path')
const {shop,advice,check}=require('./shop.cjs'),qr=require('./qr.cjs')
const networks=()=>Object.entries(os.networkInterfaces()).flatMap(([name,v])=>v.filter(x=>x.family==='IPv4'&&!x.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address)).map(x=>({name,ip:x.address}))).sort((a,b)=>Number(/VM|Virtual|WSL|VPN/i.test(a.name))-Number(/VM|Virtual|WSL|VPN/i.test(b.name)))
function svg(link){const q=qr(0,'M');q.addData(link);q.make();return q.createSvgTag(5,20)}
async function start({port=19317,path=pathLib.join(__dirname,'..','store.sqlite'),host='0.0.0.0',localAdmin=true,apiKey=''}={}){
 const db=shop(path),kitchen=crypto.randomBytes(24).toString('hex')
 const sign=n=>crypto.createHmac('sha256',db.secret).update('desk:'+n).digest('hex').slice(0,32)
 const limits=new Map()
 function limit(ip,kind,max){
 const k=ip+kind,now=Date.now()
 if(!limits.has(k)||limits.get(k).until<now)limits.set(k,{n:0,until:now+60000})
 check(++limits.get(k).n<=max,'操作频繁，稍等片刻再试')
 }
 const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 const send=(value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(value))}
 try{
 const route=req.url.split('?')[0],ip=req.socket.remoteAddress
 const hostHeader=req.headers.host
 const admin=localAdmin&&ip==='127.0.0.1'&&hostHeader==='127.0.0.1:'+port
 const token=req.headers['x-access']
 const denied=()=>send({error:'请用店主电脑打开，或重新扫描有效二维码'},403)
 if(req.method==='GET'){
 const file=({'/':'index.html','/desk':'index.html','/kitchen':'index.html','/web.js':'web.js','/style.css':'style.css','/menu.webp':'menu.webp'})[route]
 if(!file)return send({},404)
 if(route==='/desk'&&!admin)return denied()
 const mime={html:'text/html',js:'text/javascript',css:'text/css',webp:'image/webp'}[file.split('.')[1]]
 if(file==='menu.webp')res.setHeader('Cache-Control','public,max-age=3600')
 const content=fs.readFileSync(pathLib.join(__dirname,'web',file))
 res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});return res.end(content)
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!=='http://'+hostHeader))return denied()
 const parts=[];let len=0
 for await(const part of req){len+=part.length;check(len<=16000);parts.push(part)}
 const d=JSON.parse(Buffer.concat(parts).toString()),op=route.slice(5)
 if(!d||typeof d!=='object'||!route.startsWith('/api/'))return denied()
 if(op==='menu')return send(db.menu())
 if(op==='status')return send(db.find(String(d.key))||null)
 if(op==='create'||op==='ask'){
 if(!Number.isInteger(d.table)||d.table<1||d.table>99||token!==sign(d.table))return denied()
 limit(ip,op,op==='ask'?12:25)
 if(op==='create')return send(db.create(d))
 const before=db.menu(),r=await advice(d.q,before,apiKey)
 check(JSON.stringify(before)===JSON.stringify(db.menu()),'菜单有变，请重新询问')
 return send({...r,versions:r.ids.map(id=>before.find(x=>x.id===id).v)})
 }
 if(!admin&&token!==kitchen)return denied()
 if(op==='orders')return send(db.list())
 if(op==='update'){
 if(!admin&&!['收到','接单','出餐','进度'].includes(d.op))return denied()
 return send(db.update(d.id,d.op,d))
 }
 if(!admin)return denied()
 if(op==='edit')return send(db.edit(d))
 if(op==='backup'){
 const name='backup-'+Date.now()+'.sqlite'
 db.db.prepare('VACUUM INTO ?').run(pathLib.join(__dirname,'..',name))
 return send({name})
 }
 if(op==='qr'){
 const ips=networks()
 const n=d.table;check(Number.isInteger(n)&&n>=1&&n<=99)
 const ip=ips.find(x=>x.ip===d.ip)?.ip||ips[0]?.ip||'127.0.0.1'
 const base='http://'+ip+':'+port
 const url='/?table='+n+'#'+sign(n)
 return send({ips,ip,base,url,code:svg(base+url),staff:svg(base+'/kitchen#'+kitchen),ai:!!apiKey})
 }
 send({},404)
 }catch(e){send({error:e.status?e.message:'请求未完成，请检查输入或重试'},e.status||400)}
 })
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve)})
 port=server.address().port
 return {port,sign,kitchen,db,stop:()=>{server.close();server.closeAllConnections();db.close()}}
}
module.exports={start}
if(require.main===module){
 const read=require('node:readline').createInterface({input:process.stdin,terminal:false})
 read.once('line',async key=>{
 read.close()
 try{
 await start({apiKey:key.trim()})
 const url='http://127.0.0.1:19317/desk'
 console.log('陶仙居门店试用版  '+url+'\n请保持窗口打开。按 Ctrl+C 停止服务。')
 if(process.platform==='win32'&&process.env.BROWSER!=='none')require('node:child_process').spawn('explorer.exe',[url],{windowsHide:true}).on('error',()=>{})
 }catch(e){console.error(e.code==='EADDRINUSE'?'端口 19317 已被占用，请先关闭旧服务。':'启动失败，请检查目录写入权限。');process.exitCode=1}
 })
}
