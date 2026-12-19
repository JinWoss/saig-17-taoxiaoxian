const {DatabaseSync}=require('node:sqlite')
const {randomBytes}=require('node:crypto')
const seed=[
 ['鱼籽炸酱面','面食',18,'鱼籽酱拌碱面，咸鲜颗粒香'],
 ['财鱼烧梅','蒸点',12,'鱼肉糯米馅，现蒸三只'],
 ['牛肉炸酱面','面食',16,'酱香牛肉块，浓郁微辣'],
 ['猪肉炸酱面','面食',12,'肉末香干酱，配爽口瓜丝'],
 ['武汉热干面','面食',6,'芝麻酱拌面，配萝卜丁'],
 ['对虾烧梅','蒸点',16,'虾仁鲜香，竹笼三只'],
 ['卤蛋','小食',2,'酱香入味，一枚对切'],
 ['拍黄瓜','小食',6,'蒜香醋拌，清脆爽口'],
 ['豆浆','饮品',4,'温热一杯，淡淡豆香']
]
function check(ok,msg='输入有误，请检查后重试'){if(!ok)throw Object.assign(Error(msg),{status:400})}
const text=(v,n)=>{check(typeof v==='string'&&v.length<=n);return v.trim()}
const num=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b
function progress(order,op,d={}){
 const {items,state}=order
 check(state===1||state===2&&op==='进度','请先接单或刷新订单')
 if(op==='出餐')for(const i of items)i.served=i.n
 else{
 const i=items.find(row=>row.id===d.item)
 check(i&&num(d.to,0,i.n)&&Math.abs(d.to-d.from)===1,'请逐份核实数量')
 check((i.served??0)===d.from,'份数已变化，请重新核对')
 i.served=d.to
 }
 order.state=items.every(i=>i.served===i.n)?2:1
 return order
}
function shop(path){
 const db=new DatabaseSync(path)
 const query=(sql,...p)=>db.prepare(sql).all(...p),run=(sql,...p)=>db.prepare(sql).run(...p)
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}
 db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS menu(id INTEGER PRIMARY KEY,name TEXT UNIQUE,cat TEXT,price INTEGER,info TEXT,pic INTEGER,sold INTEGER DEFAULT 0,v INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT,key TEXT UNIQUE,desk INTEGER,kind TEXT,note TEXT,items TEXT,total INTEGER,ts INTEGER,seen INTEGER DEFAULT 0,state INTEGER DEFAULT 0,paid INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS settings(secret TEXT);
 CREATE TABLE IF NOT EXISTS log(ts INTEGER,data TEXT);`)
 if(!query('SELECT * FROM settings').length)tx(()=>{
 run('INSERT INTO settings VALUES (?)',randomBytes(32).toString('hex'))
 seed.forEach(([name,cat,yuan,info],pic)=>run('INSERT INTO menu(name,cat,price,info,pic) VALUES (?,?,?,?,?)',name,cat,yuan*100,info,pic))
 })
 const menu=()=>query('SELECT * FROM menu ORDER BY id')
 function edit(d){
 const name=text(d.name,24),info=text(d.info,60)
 check(name&&['面食','蒸点','小食','饮品'].includes(d.cat)&&num(d.price,1,999900)&&num(d.pic,0,9)&&num(d.sold,0,1),'请检查菜名、分类和价格')
 check(!/最正宗|第一|最佳|最好|顶级|全网最|绝对|功效|治病|治疗|降压|降糖|养胃|减肥|排毒|增强免疫|保健|疗效/.test(name+info),'请去掉极限词或功效宣传')
 return tx(()=>{
 check(!menu().some(x=>x.name===name&&x.id!==d.id),'菜名重复')
 const values=[name,d.cat,d.price,info,d.pic,d.sold]
 if(d.id)check(run('UPDATE menu SET name=?,cat=?,price=?,info=?,pic=?,sold=?,v=v+1 WHERE id=? AND v=?',...values,d.id,d.v).changes,'菜单已更新，请重新打开')
 else run('INSERT INTO menu(name,cat,price,info,pic,sold) VALUES (?,?,?,?,?,?)',...values)
 run('INSERT INTO log VALUES(?,?)',Date.now(),JSON.stringify(values))
 return menu()
 })
 }
 const unpack=({key,items,...o})=>({...o,items:JSON.parse(items)})
 const find=key=>query('SELECT * FROM orders WHERE key=?',key).map(unpack)[0]
 function create(d){return tx(()=>{
 check(typeof d.key==='string'&&/^[a-f0-9]{32}$/.test(d.key))
 const prev=find(d.key);if(prev)return prev
 check(num(d.table,1,99)&&['堂食','打包'].includes(d.kind))
 check(Array.isArray(d.items)&&num(d.items.length,1,50)&&new Set(d.items.map(x=>x?.id)).size===d.items.length)
 const all=menu(), items=d.items.map(x=>{
 const m=all.find(i=>i.id===x?.id);check(m&&num(x.n,1,30))
 check(!m.sold,m.name+'已售罄，请移除');check(m.v===x.v,'菜品或价格已变化，请重新核对')
 return {id:m.id,name:m.name,price:m.price,pic:m.pic,n:x.n,served:0}
 })
 const total=items.reduce((a,b)=>a+b.price*b.n,0)
 run('INSERT INTO orders(key,desk,kind,note,items,total,ts) VALUES (?,?,?,?,?,?,?)',d.key,d.table,d.kind,text(d.note??'',80),JSON.stringify(items),total,Date.now())
 return find(d.key)
 })}
 function update(id,op,d={}){
 check(num(id,1,1e9))
 if(op==='进度'||op==='出餐'||op==='取消')return tx(()=>{
 const o=query('SELECT * FROM orders WHERE id=?',id).map(unpack)[0]
 check(o,'订单不存在')
 if(op==='取消'){
 check(o.state<2&&!o.paid&&!o.items.some(i=>i.served),'已收款或有已交付菜品，请先核实并更正')
 run('UPDATE orders SET state=3 WHERE id=?',id)
 }else{
 progress(o,op,d)
 run('UPDATE orders SET state=?,items=? WHERE id=?',o.state,JSON.stringify(o.items),id)
 }
 return {ok:true}
 })
 const actions={'收到':'seen=? WHERE id=? AND seen=0 AND state=0','接单':'state=1,seen=CASE WHEN seen=0 THEN ? ELSE seen END WHERE id=? AND state=0','收款':'paid=1 WHERE id=? AND paid=0 AND state!=3'}
 check(Object.hasOwn(actions,op)&&num(id,1,1e9))
 const result=run('UPDATE orders SET '+actions[op],...(['收到','接单'].includes(op)?[Date.now(),id]:[id]))
 check(result.changes||op==='收到','状态已变化，请刷新')
 return {ok:true}
 }
 return {db,menu,edit,create,update,find,secret:query('SELECT * FROM settings')[0].secret,
 list:()=>query('SELECT * FROM orders WHERE state<2 OR (state=2 AND paid=0) OR ts>? ORDER BY id DESC',Date.now()-86400000).map(unpack),close:()=>db.close()}
}
async function advice(q,menu,key){
 q=text(q,120);check(q)
 const empty=msg=>({ids:[],msg,total:0,source:'菜单助手'})
 if(/过敏|忌口|不能吃|成分|清真|无麸|孕|疾病|功效|血糖|治病|减肥|营养|不吃|不要|无辣|素食/.test(q))return empty('特殊饮食需求请先向店员核实配料和做法，确认后再选菜。')
 const m=menu.filter(d=>!d.sold)
 const sold=menu.find(i=>i.sold&&q.includes(i.name))
 if(sold)return empty(sold.name+'今天已售罄，请换一道菜。')
 if(/菜单|什么面|哪些面|哪些菜|有什么|有啥|什么菜/.test(q)){
 const list=m.filter(i=>!q.includes('面')||i.cat==='面食')
 return {...empty(list.length?list.map(i=>i.name+' '+i.price/100+'元').join('，'):'暂时没有这类菜品'),browse:true}
 }
 const arabic=q.replace(/([一二三四五六七八九]?)十([一二三四五六七八九]?)/g,(_,a,b)=>(a?'一二三四五六七八九'.indexOf(a)+1:1)*10+(b?'一二三四五六七八九'.indexOf(b)+1:0)).replace(/[一二两三四五六七八九]/g,x=>'1223456789'['一二两三四五六七八九'.indexOf(x)])
 const people=Number(arabic.match(/(\d+)\s*(?:个)?[人位]/)?.[1]||1)
 const budget=Number(arabic.match(/(\d+(?:\.\d+)?)\s*[元块]/)?.[1]??arabic.match(/预算\s*(\d+(?:\.\d+)?)/)?.[1]??9999)*100
 if(people<1||people>10)return empty('请按 1 到 10 人分组选择。')
 const direct=m.filter(d=>q.includes(d.name))
 const egg=m.find(d=>d.name==='卤蛋')
 const wantEgg=/加蛋|配蛋|加个蛋/.test(q)&&egg
 const pricing=/多少钱|价格|几元/.test(q)
 if(pricing&&!direct.length&&!m.some(i=>q.includes(i.name.slice(0,2))))return empty('请告诉我完整菜名，或直接看菜单上的标价。')
 let ids=[],source='本店菜单',msg='按在售菜单搭配，点一下就能加到购物车。'
 if(key&&!pricing){
 try{
 const res=await fetch('https://llm.markyin.com/v1/responses',{method:'POST',redirect:'error',signal:AbortSignal.timeout(7500),
 headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'deepseek-v4.1-flash-1214',stream:false,input:'你是面馆店员。只输出 JSON 数组，元素是推荐菜的整数编号，按份数重复。根据问题选在售菜，点名菜品优先，每人一份主食，不超过预算，价格为分。无法满足或涉及过敏则返回 []。菜单 '+JSON.stringify(m.map(({id,name,price,info})=>({id,name,price,info})))+' 顾客问题 '+JSON.stringify(q)})})
 const out=await res.json()
 const raw=out.output.flatMap(x=>x.content||[]).find(x=>x.type==='output_text').text
 const arr=JSON.parse(raw.match(/\[[\d,\s]*\]/)[0])
 if(arr.length&&(!wantEgg||arr.includes(egg.id))&&arr.length<=people*4&&arr.every(id=>m.some(d=>d.id===id))&&direct.every(d=>arr.includes(d.id))&&arr.reduce((s,id)=>s+m.find(d=>d.id===id).price,0)<=budget){
 ids=arr;source='DeepSeek · 已核价'
 }
 }catch{}
 }
 if(!ids.length){
 const mains=m.filter(i=>['面食','蒸点'].includes(i.cat))
 const target=direct[0]||m.find(i=>q.includes(i.name.slice(0,2)))
 const add=d=>{if(d&&d.price<=left){left-=d.price;ids.push(d.id)}}
 let left=budget
 if(target&&people===1){
 for(const i of direct.length?direct:[target])add(i)
 if(!ids.length||direct.some(i=>!ids.includes(i.id)))return empty('点名的菜品超过预算，请调整预算。')
 if(wantEgg&&!ids.includes(egg.id))add(egg)
 }
 else {
 for(let i=0;i<people;i++){
 const ok=mains.filter(d=>(!q.includes('面')||d.cat==='面食')&&d.price<=(left-(wantEgg?egg.price:0))/(people-i))
 add(ok.find(d=>d.id===target?.id)||ok[i%ok.length])
 }
 if(ids.length<people)return empty('当前预算配不齐每人一份主食，试试调整预算。')
 }
 if(!target&&!/多少钱|价格|几元/.test(q)){
 if(/蛋/.test(q)||people===1)add(m.find(x=>x.name==='卤蛋'))
 if(people>1)add(m.find(x=>x.name==='拍黄瓜'))
 if(/喝|豆浆/.test(q))add(m.find(x=>x.name==='豆浆'))
 }
 }
 if(!ids.length)return empty('暂时没有合适的在售搭配，请调整预算或直接点菜。')
 if(/价格|多少钱|几元/.test(q))msg='以下为当前菜单价。'
 return {ids,msg,source,total:ids.reduce((s,id)=>s+m.find(x=>x.id===id).price,0)}
}
module.exports={shop,advice,check}
