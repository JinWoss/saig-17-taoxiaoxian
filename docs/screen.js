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
const integerInRange=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b
function progress(order,op,d={}){
 const {items,state}=order
 check(state===1||state===2&&op==='进度','请先接单或刷新订单')
 if(op==='出餐')for(const i of items)i.served=i.n
 else{
 const i=items.find(row=>row.id===d.item)
 check(i&&integerInRange(d.to,0,i.n)&&Math.abs(d.to-d.from)===1,'请逐份核实数量')
 check((i.served??0)===d.from,'份数已变化，请重新核对')
 i.served=d.to
 }
 order.state=items.every(i=>i.served===i.n)?2:1
 return order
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
// 仅用于 GitHub Pages 的单浏览器体验，每个标签页独立，不连接真实门店。
const role=new URLSearchParams(location.search).get('role')
const demoKey='tao17.demo'
function demo(op,d){
 const data=JSON.parse(sessionStorage.getItem(demoKey)||'null')||{
  menu:seed.map(([name,cat,yuan,info],i)=>({id:i+1,name,cat,price:yuan*100,info,pic:i,sold:0,v:1})),orders:[]
 }
 const menu=data.menu,orders=data.orders
 const save=result=>{sessionStorage.setItem(demoKey,JSON.stringify(data));return result}
 switch(op){
 case 'menu':return menu
 case 'orders':return orders
 case 'status':return orders.find(o=>o.key===d.key)||null
 case 'ask':return advice(d.q,menu,'').then(r=>({...r,versions:r.ids.map(id=>menu.find(i=>i.id===id).v)}))
 case 'create':{
 const old=orders.find(o=>o.key===d.key);if(old)return old
 const items=d.items.map(x=>{const m=menu.find(i=>i.id===x.id);check(m&&!m.sold&&m.v===x.v,'菜品变动，请重新核对')
 return {id:m.id,pic:m.pic,price:m.price,name:m.name,n:x.n,served:0}})
 const o={id:orders.length+1,key:d.key,desk:d.table,kind:d.kind,note:d.note,items,total:items.reduce((a,b)=>a+b.price*b.n,0),ts:Date.now(),seen:0,state:0,paid:0}
 orders.unshift(o);return save(o)
 }
 case 'update':{
 const o=orders.find(i=>i.id===d.id);check(o,'请刷新订单')
 if(d.op==='进度'||d.op==='出餐')progress(o,d.op,d)
 else if(d.op==='收到')o.seen=Date.now()
 else if(d.op==='接单'){check(!o.state);o.state=1;o.seen=Date.now()}
 else if(d.op==='取消'){check(!o.paid&&o.state<2&&!o.items.some(i=>i.served),'请先核实已交付菜品');o.state=3}
 else if(d.op==='收款')o.paid=1
 return save({ok:true})
 }
 case 'edit':{
 const i=menu.findIndex(x=>x.id===d.id)
 check(d.name.trim()&&integerInRange(d.price,1,999900)&&!menu.some(x=>x.name===d.name&&x.id!==d.id),'请检查菜名和价格')
 if(i<0)menu.push({...d,id:menu.length+1,v:1})
 else {check(menu[i].v===d.v,'请刷新后再试');menu[i]={...d,v:d.v+1}}
 return save(menu)
 }
 default:throw Error('此项请使用门店版')
 }
}

const $=s=>document.querySelector(s),main=$('#main'),modal=$('#modal')
const path=role==='owner'?'/desk':role==='kitchen'?'/kitchen':'/',guest=path==='/',kds=path==='/kitchen',table=Number(new URLSearchParams(location.search).get('table'))||3
const token='trial'
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const pad=n=>('0'+n).slice(-2),num=n=>String(n).padStart(3,'0'),money=n=>'¥'+(n/100).toFixed(2).replace(/\.00$/,'')
const time=t=>new Date(t).toLocaleTimeString('zh-CN',{hour12:false})
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
const b=(action,label,cls='',attr='')=>'<button type="button" data-act="'+action+'" class="'+cls+'" '+attr+'>'+label+'</button>'
const tag=(v,c='')=>'<span class="tag '+c+'">'+v+'</span>'
const icon=(d,size=22)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
const bowl=icon('M2 12h20c-2 12-18 12-20 0ZM9 22h6M6 9c5-3-3-3 2-7m4 7c4-3-2-4 2-7m3 7 5-4m-7 6 7-3',32)
const star=icon('M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3ZM19 2v6m-3-3h6')
const brand='<div class="brand"><i>'+bowl+'</i><div><strong>陶仙居</strong><small>武汉 · 鱼籽炸酱面</small></div></div>'
const art='<svg class="bridge" viewBox="0 0 340 160" aria-hidden="true"><circle cx="228" cy="85" r="60" fill="#ffbd65"/><g fill="#144b40" stroke="#ffdf9f" stroke-width="1.5"><path d="M0 117L350 87v7L0 126Z M135 110v28h6v-28m111-10v32h7V99"/><path fill="none" d="M15 114l31-24 32 19 30-26 30 21 30-25 30 20 30-24 27 19 29-25 28 20 30-26M43 89l300-25M96 140l204-17m-156 23 127-10m-84 13 143-11"/><path d="M255 72V32h9v39m-130 9V52h9v28M131 52h15l-8-10ZM252 32h15l-8-11Z"/></g><path fill="none" stroke="#ffe4af" stroke-width="2" d="M146 28q8-2 11 5 3-9 11-8m-55-9q6-2 8 4 2-6 8-5"/></svg>'
const banner='<section class="banner">'+art+'<div><h1>过早吃点么事？</h1>'+b('ask',star+'问陶小仙','sun')+'</div></section>'
const categories=['面食','蒸点','小食','饮品']
const pic=i=>i.pic===9?'<div class="photo empty">'+bowl+'</div>':'<div class="photo" style="background-position:'+((i.pic%3)*50)+'% '+(Math.floor(i.pic/3)*50)+'%"></div>'
const notify=msg=>{const t=$('#toast');(modal.open?modal:document.body).append(t);t.textContent=msg;t.hidden=false;clearTimeout(t.timer);t.timer=setTimeout(()=>t.hidden=true,3600)}
const open=html=>{if(modal.querySelector('#toast'))document.body.append($('#toast'));modal.innerHTML=html;if(!modal.open)modal.showModal()}
const close=()=>{if(modal.querySelector('#toast'))document.body.append($('#toast'));modal.close();modal.innerHTML=''}
const head=(name,action='close',label='关闭')=>'<div class="row"><h2>'+name+'</h2>'+b(action,'×','x','aria-label="'+label+'"')+'</div>'
async function api(op,d={}){return demo(op,d)}
let menu=[],orders=[],filter='全部',kind='堂食',cart={},view='',note='',key=uid(),rec=null,answer='',question='',busy=false,sound=null
const storageKey='tao17.mine', pending=storageKey+'pending'
let track=sessionStorage.getItem(storageKey)||sessionStorage.getItem(storageKey+':mine')||''
const dish=id=>menu.find(x=>x.id===Number(id))
const lines=()=>Object.keys(cart).map(id=>({...dish(id),n:cart[id].n,old:cart[id]}))
const total=()=>lines().reduce((a,i)=>a+(i.sold?0:i.price*i.n),0)
const changed=()=>lines().some(i=>i.old.v!==i.v)
function adjust(id,delta){
 const m=dish(id);if(!m||m.sold&&delta>0)return
 const n=(cart[id]?.n||0)+delta
 if(n>30)return notify('单品每单限 30 份')
 if(n<=0)delete cart[id];else cart[id]={...(cart[id]||m),n}
 drawMenu();if($('#review'))review()
}
const qty=i=>'<span class="qty">'+(cart[i.id]?b('minus:'+i.id,'−','round minus','aria-label="减一份'+esc(i.name)+'"')+'<b>'+cart[i.id].n+'</b>':'')+b('add:'+i.id,'＋','round','aria-label="加一份'+esc(i.name)+'"')+'</span>'
function drawMenu(){
 if(!$('#dishes'))return
 $('#filters').innerHTML=['全部',...categories].map(x=>b('cat:'+x,x,filter===x?'active':'')).join('')
 $('#dishes').innerHTML=menu.filter(i=>filter==='全部'||filter===i.cat).map(i=>'<article class="dish '+(i.sold?'sold':'')+'">'+pic(i)+'<div><h3>'+esc(i.name)+'</h3><p>'+esc(i.info)+'</p><div class="row"><strong class="price">'+money(i.price)+'</strong>'+(i.sold?tag('售罄','red'):qty(i))+'</div></div></article>').join('')||'<p>本分类暂无菜品</p>'
 const count=lines().reduce((a,i)=>a+i.n,0)
 $('#cart').innerHTML='<div>'+icon('M4 8h16l1 13H3L4 8Zm4 2V6a4 4 0 0 1 8 0v4')+' '+(count?count+' 份　<strong>'+money(total())+'</strong>':'请先选菜')+'</div>'+b('review',changed()?'核对变更':'去结算','sun',count?'':'disabled')
 $('#modes').innerHTML=['堂食','打包'].map(x=>b('kind:'+x,x,x===kind?'active':'')).join('')
}
function customer(){
 view='customer'
 main.innerHTML='<header class="row">'+brand+'<div class="myTools">'+b('mine','我的点单','lite')+b('large',document.body.classList.contains('large')?'标准字':'大字','lite')+'</div></header><div class="row service"><b>'+pad(table)+' 号桌</b><span id="net"></span><span id="modes"></span></div><div id="myStatus"></div>'+banner+'<nav id="filters"></nav><section id="dishes"></section><p class="fine">试用菜单 · 菜品图片由 AI 生成，仅供示意<br>对配料有特殊要求，请先咨询店员</p><footer id="cart"></footer>'
 drawMenu();mineBadge()
}
function review(){
 const outdated=changed(),sold=lines().some(i=>i.sold)
 if($('#note'))note=$('#note').value
 const prev=lines().reduce((s,i)=>s+i.old.price*i.n,0)
 open('<section id="review">'+head('核对订单','close','返回菜单')+'<p>'+pad(table)+' 号桌　'+kind+' · 到店付款</p>'+
 (outdated?'<div class="notice">菜单有更新，请重新核对<br>原合计 '+money(prev)+'，当前可下单 '+money(total())+'</div>':'')+
 lines().map(i=>'<div class="line">'+pic(i)+'<div><b>'+esc(i.name)+'</b><p>'+(i.sold?'已售罄':(i.old.v!==i.v?'<s>'+money(i.old.price)+'</s> → ':'')+money(i.price)+' × '+i.n)+'</p></div>'+(i.sold?b('remove:'+i.id,'移除','lite','aria-label="移除'+esc(i.name)+'"'):'<b>'+money(i.price*i.n)+'</b>')+'</div>').join('')+
 '<label>给后厨留言<input id="note" maxlength="80" placeholder="例如，少葱、酱分开放" value="'+esc(note)+'"></label><div class="bill row">合计 <strong>'+money(total())+'</strong></div>'+
 (outdated?b('ack',sold?'请先移除售罄菜品':'确认变更','primary wide',sold?'disabled':''):b('submit','确认下单','primary wide',busy||!lines().length?'disabled':''))+'</section>')
}
function ask(){
 open(head('问陶小仙')+'<p>说说人数和预算。体验版使用本地菜单推荐。</p><div class="hints">'+['一人20元，面加蛋','两人50元','财鱼烧梅多少钱','有什么面'].map(q=>b('quick:'+q,q,'lite')).join('')+'</div><form id="ask"><input aria-label="点餐问题" maxlength="120" placeholder="想吃什么？" value="'+esc(question)+'"><button class="primary">发送</button></form><div id="answer"></div>')
}
async function recommend(q){
 if(!q.trim()||busy)return
 busy=true;question=q;$('#ask input').value=q
 const box=$('#answer');box.textContent='正在查今天的菜单…'
 try{
 rec=await api('ask',{q,table})
 if(!box.isConnected)return
 const list=rec.ids.map(dish)
 if(list.some((i,n)=>!i||i.sold||i.v!==rec.versions[n]))throw Error('菜单已变动，请重新问一次')
 answer=rec.msg+list.map(i=>i.name+i.price/100+'元').join('，')+(list.length?'，一共'+rec.total/100+'元':'')
 box.innerHTML='<p>'+esc(rec.source)+'</p>'+esc(rec.msg)+list.map(i=>'<div class="line">'+pic(i)+'<b>'+esc(i.name)+'</b>'+money(i.price)+'</div>').join('')+(list.length?'<div class="row bill">'+b('speak','听推荐','lite')+'<b>合计 '+money(rec.total)+'</b></div>'+b('take','加入购物车','primary wide'):'')
 }catch(e){box.textContent=e.message}finally{busy=false}
}
function ticket(o){
 const state=['等待后厨接收','制作中','已出餐','已取消'][o.state]
 return o.state===0&&o.seen?'后厨已收到':state
}
const historyKey=storageKey+':mine'
function myKeys(){
 let rows=[]
 try{rows=JSON.parse(sessionStorage.getItem(historyKey)||'[]')}catch{}
 return Array.isArray(rows)?rows.filter(r=>r&&/^[a-f0-9]{32}$/.test(r.key)&&r.ts>Date.now()-21600000):[]
}
function remember(code,ts){
 const list=[{key:code,ts},...myKeys().filter(x=>x.key!==code)]
 sessionStorage.setItem(historyKey,JSON.stringify(list))
}
function handed(o,i){return Math.min(i.n,i.served??(o.state===2?i.n:0))}
function counts(arr){
 let all=0,served=0,total=0
 for(const o of arr)if(o.state!==3){
 total+=o.total
 for(const i of o.items){all+=i.n;served+=handed(o,i)}
 }
 return {all,served,total}
}
function mineBadge(){
 const el=$('#myStatus');if(!el)return
 const {all,served}=counts(mine)
 el.innerHTML=all?b('mine','已点 '+all+' 份　·　'+(all===served?'全部完成':'还有 '+(all-served)+' 份待交付')+'　查看进度 ›','progressLink'):''
}
function slip(o){
 const pack=o.kind==='打包',done=pack?'已打包':'已上桌',waiting=pack?'待打包':'还没上'
 const cancelled=o.state===3,legacy=o.state===2&&o.items.some(i=>i.served===undefined)
 const {all,served}=counts([o])
 const rows=o.items.map(i=>{
 const count=handed(o,i)
 const labels=cancelled?tag('已取消'):legacy?tag('已出餐'):(i.n>count?tag(waiting+' × '+(i.n-count),'red'):'')+(count?tag(done+' × '+count):'')
 return '<div class="ordered">'+pic({pic:i.pic??9})+'<div><b>'+esc(i.name)+' × '+i.n+'</b><div class="marks">'+labels+'</div></div><b>'+money(i.n*i.price)+'</b></div>'
 }).join('')
 return '<article class="orderSlip"><div class="row"><b>#'+num(o.id)+' · '+o.kind+'</b><b class="stageText">'+(o.state===1&&served?'部分'+done:ticket(o))+'</b></div><p>'+time(o.ts)+' 下单　'+(cancelled?'已取消':o.paid?'已收款':'到店付款')+'</p>'+rows+(o.note?'<p>备注　'+esc(o.note)+'</p>':'')+'<div class="row subtotal"><span>'+(cancelled?'不计入合计':legacy?'历史订单':done+' '+served+' / '+all+' 份')+'</span><b>小计 '+money(o.total)+'</b></div></article>'
}
let mine=[],mineVersion=0
function status(){
 view='status'
 const {all,served,total}=counts(mine)
 const kinds=new Set(mine.map(o=>o.kind))
 const mix=kinds.size>1,pack=kinds.has('打包')
 const waiting=mix?'待交付':pack?'待打包':'还没上',done=mix?'已交付':pack?'已打包':'已上桌'
 const summary='<section class="mineSummary"><div class="row"><h1>我的点单</h1><b>'+pad(table)+' 号桌</b></div><div class="row"><span>共点 '+all+' 份 · '+mine.length+' 笔</span><strong>'+money(total)+'</strong></div><div class="meter"><i style="width:'+(all?served*100/all:0)+'%"></i></div><div class="row"><b>'+waiting+' '+(all-served)+'</b><b>'+done+' '+served+'</b></div></section>'
 main.innerHTML='<header class="row">'+brand+'<span id="net"></span></header>'+summary+(mine.length?mine.map(slip).join(''):'<p class="noOrders">还没有订单，去看看今天的菜单吧。</p>')+'<p class="fine">仅显示本浏览器近 6 小时在本桌下的单<br>进度由店员更新，历史出餐单按完成统计。</p><div class="continue">'+b('again','继续点餐','primary wide')+'</div>'
}
async function refreshMine(){
 const version=++mineVersion,keys=myKeys()
 const legacy=sessionStorage.getItem(storageKey)
 if(legacy&&!keys.some(r=>r.key===legacy))keys.unshift({key:legacy})
 const result=await Promise.all(keys.map(({key})=>api('status',{key})))
 if(version!==mineVersion)return
 if(legacy){
 const old=result[keys.findIndex(r=>r.key===legacy)]
 if(old)remember(legacy,old.ts)
 sessionStorage.removeItem(storageKey)
 }
 const list=result.filter(o=>o&&o.desk===table&&o.ts>Date.now()-21600000)
 if(JSON.stringify(list)!==JSON.stringify(mine)){
 mine=list;mineBadge()
 if(view==='status'||(track&&list.length&&!modal.open))status()
 }
 if(!list.length)track=''
}

async function submit(){
 if(busy)return
 if(!sessionStorage.getItem(pending)){
 if(!lines().length||changed())return
 sessionStorage.setItem(pending,JSON.stringify({key,kind,table,note:$('#note').value,items:lines().map(({id,n,v})=>({id,n,v}))}))
 }
 busy=true
 const d=JSON.parse(sessionStorage.getItem(pending))
 open('<h2>正在确认订单…</h2>')
 try{
 const o=await api('create',d)
 remember(d.key,o.ts);mineVersion++;mine=[o,...mine.filter(x=>x.id!==o.id)];track=d.key;sessionStorage.removeItem(pending);cart={};note='';key=uid();close();status();window.scrollTo(0,0)
 }catch(e){
 if(/变|售罄/.test(e.message)){sessionStorage.removeItem(pending);close();notify(e.message);await refresh();if(lines().length)review()}
 else open('<h2>尚未确认</h2><p>'+esc(e.message)+'</p>'+b('submit','核实并重试','primary wide')+b('abandon','联系店员核对后返回','wide'))
 }finally{busy=false}
}
let qrData,deskNo=3,network='',lastIds=new Set(),lastJSON='',editTarget
const nav=[['桌码与开店','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v4h4v3h-7z'],['菜单管理','M4 4h16v16H4zM8 9h8m-8 5h5'],['订单收银','M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9l3 3 3-3m-6 4h6m-3-1v4'],['后厨接单','M3 18h18M2 21h20M4 16a8 8 0 0 1 16 0M12 8V5M9 5h6']]
async function desk(tab=0){
 view='desk'+tab;lastJSON=''
 main.innerHTML='<aside class="sidebar">'+brand+'<nav>'+nav.map(([n,d],i)=>i===0||i===3?'':b('tab:'+i,icon(d)+n,i===tab?'active':'')).join('')+'</nav><div class="bottom">'+''+'<small>陶小仙 · 单店试用版</small></div></aside><section class="work"><header class="row"><h1>'+nav[tab][0]+'</h1><div class="row"><span id="net"></span></div></header><section id="panel"></section></section>'
 if(tab===0)await qrPage()
 if(tab===1)manager()
 if(tab===2)cashier()
 
}
let qrVersion=0
async function qrPage(mode='open'){
 const version=++qrVersion
 const r=await api('qr',{table:deskNo,ip:network})
 if(view!=='desk0'||version!==qrVersion)return
 const moved=qrData&&qrData.base!==r.base
 const changed=moved||!qrData||r.url!==qrData.url||JSON.stringify(r.ips)!==JSON.stringify(qrData.ips)||r.staff!==qrData.staff
 if(mode==='auto'&&!changed)return
 if(moved&&modal.open&&$('.staff'))close()
 qrData=r
 network=r.ip
 if(moved)notify('网络地址已变化，请重扫桌码并重新配对后厨')
 else if(mode==='manual')notify('已刷新网络，桌号保持不变')

 $('#panel').innerHTML='<section class="home"><div class="poster"><div>'+brand+'</div><h2>'+pad(deskNo)+' 号桌</h2><div id="code">'+r.code+'</div><h3>微信扫一扫 · 自助点餐</h3><p>堂食或打包，请到店付款</p></div><section class="setup"><div class="banner">'+art+'<div><h1>早啊，开门迎客。</h1><p>陶仙居 · 武汉过早</p></div></div><h2>选择桌码</h2><div class="row"><label>桌号<select id="table">'+Array.from({length:99},(_,i)=>'<option '+(i+1===deskNo?'selected':'')+' value="'+(i+1)+'">'+pad(i+1)+' 号桌</option>').join('')+'</select></label><label>门店网络<select id="network">'+r.ips.map(x=>'<option '+(x.ip===r.ip?'selected':'')+' value="'+x.ip+'">'+esc(x.name)+' · '+x.ip+'</option>').join('')+'</select></label></div><p>'+(r.ips.length?'手机和电脑需连接同一可互访的网络。地址变化后，请重扫新码并更换纸质桌牌。':'未找到局域网地址，暂时仅可本机预览。连接 Wi-Fi 后点刷新网络。')+'</p><div class="actions">'+b('print','打印桌牌','primary',r.ips.length?'':'disabled')+b('refreshNet','刷新网络','lite')+'<a class="lite" href="'+r.url+'" target="_blank">预览顾客页 ↗</a>'+b('staff','配对后厨','lite')+'</div><div class="note"><b>'+(r.ai?'DeepSeek 已配置，异常时使用菜单规则':'本地菜单推荐已启用')+'</b><p>保持服务窗口和后厨屏开启，先试下一单。请在营业前核准示例菜品、价格与图片。</p></div></section></section>'
}
function manager(){
 if(view!=='desk1')return
 $('#panel').innerHTML='<div class="row toolbar"><div><b>在售 '+menu.filter(i=>!i.sold).length+' 道</b>　售罄 '+menu.filter(i=>i.sold).length+' 道</div>'+b('edit:0','＋ 新增菜品','primary')+'</div><div class="sheet"><div class="mrow label"><span>菜品</span><span>分类</span><span>单价</span><span>状态</span><span>操作</span></div>'+menu.map(i=>'<div class="mrow"><div class="row">'+pic(i)+'<div><b>'+esc(i.name)+'</b><small>'+esc(i.info)+'</small></div></div><span>'+i.cat+'</span><b>'+money(i.price)+'</b><div>'+tag(i.sold?'售罄':'在售',i.sold?'red':'')+'</div><div>'+b('edit:'+i.id,'编辑','plain','aria-label="编辑'+esc(i.name)+'"')+b('sold:'+i.id,i.sold?'恢复':'售罄','lite','aria-label="'+(i.sold?'恢复':'售罄')+esc(i.name)+'"')+'</div></div>').join('')+'</div>'
}
function edit(id){
 const i=editTarget=dish(id)||{id:0,name:'',cat:'面食',info:'',price:0,pic:9,sold:0}
 open(head(i.id?'编辑菜品':'新增菜品')+'<form id="edit"><label>菜名<input required maxlength="24" name="name" value="'+esc(i.name)+'"></label><label>单价（元）<input type="number" min="0.01" max="9999" step="0.01" name="price" id="price" required value="'+i.price/100+'"></label><label>分类<select name="cat">'+categories.map(x=>'<option '+(x===i.cat?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label>菜品说明<input name="info" maxlength="60" value="'+esc(i.info)+'"></label><label>示意图<select name="pic">'+['鱼籽面','财鱼烧梅','牛肉面','肉酱面','热干面','对虾烧梅','卤蛋','拍黄瓜','豆浆','无图'].map((x,n)=>'<option value="'+n+'" '+(n===i.pic?'selected':'')+'>'+x+'</option>').join('')+'</select></label><p class="error"></p><button class="primary wide">保存菜品</button></form>')
}
function cashier(){
 const today=orders.filter(o=>new Date(o.ts).toDateString()===new Date().toDateString()&&o.state!==3)
 $('#panel').innerHTML='<div class="toolbar row"><h3>今日 '+today.length+' 单　实收 '+money(today.reduce((a,o)=>a+o.total*o.paid,0))+'</h3>未结清及近 24 小时</div><div class="sheet">'+(orders.map(o=>'<div class="cash"><div><b>#'+num(o.id)+'　'+pad(o.desk)+' 桌 · '+o.kind+'</b><small>'+time(o.ts)+'　'+ticket(o)+'</small></div><div>'+o.items.map(i=>esc(i.name)+' × '+i.n).join('、')+'</div><b>'+money(o.total)+'</b><div>'+(o.state===3?'已取消':o.paid?tag('已收款'):(o.state<2?b('cancel:'+o.id,'取消','plain'):'')+b('pay:'+o.id,'确认收款','primary'))+'</div></div>').join('')||'<p>暂时没有订单。</p>')+'</div>'
}
// 后厨只对当前页渲染卡片，计数、声音和待做合计覆盖所有未完成订单。
const board={filter:-1,page:0,size:1,newId:0,loaded:false,dense:sessionStorage.getItem('kdsDense')!=='no',tap:null}
const stages=['待接单','制作中','已出餐']
function kitchen(){
 view='kitchen'
 document.title='陶仙居 · 后厨接单'
 main.innerHTML='<header class="row">'+brand+'<h1>后厨接单</h1><div class="row"><span id="net"></span>'+b('density',board.dense?'卡片':'列表','lite')+b('sound','开启声音','lite')+'</div></header>'+
 '<div class="kbar"><nav id="stages"></nav><div class="pages"></div></div>'+
 '<div class="totals"></div><section id="tickets"></section>'
 window.addEventListener('resize',drawBoard)
 window.addEventListener('keydown',e=>{
 if(modal.open||!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault();board.page+=e.key==='ArrowRight'?1:-1;drawBoard()
 })
 drawBoard()
}
function queue(){
 if(board.filter===2)return orders.filter(o=>o.state===2)
 return orders.filter(o=>o.state<2&&(board.filter===-1||board.filter===o.state)).reverse()
}
function sums(){
 const result=new Map()
 for(const o of orders)if(o.state<2)for(const i of o.items)if(i.n>handed(o,i))result.set(i.name,(result.get(i.name)||0)+i.n-handed(o,i))
 return [...result].sort((a,b)=>b[1]-a[1])
}
function dishRows(items){
 return items.map(i=>'<div class="kitem"><span>'+esc(i.name)+'</span><b>× '+i.n+'</b></div>').join('')
}
function orderCard(o){
 const done=o.state===2
 const remaining=done?o.items:o.items.map(i=>({...i,n:i.n-handed(o,i)})).filter(i=>i.n>0)
 const title='查看 '+num(o.id)+' 号单详情'
 return '<article class="ticket s'+o.state+'" data-id="'+o.id+'">'+
 '<button type="button" class="ticketBody" data-act="detail:'+o.id+'" aria-label="'+title+'">'+
 '<span class="ticketTitle"><strong>'+pad(o.desk)+' 桌</strong><b>#'+num(o.id)+'</b><span class="kind '+(o.kind==='打包'?'pack':'')+'">'+o.kind+'</span><time>'+time(o.ts).slice(0,5)+'</time></span>'+
 '<span class="foodList">'+dishRows(remaining.slice(0,2))+'</span>'+
 (o.note?'<span class="knote">'+esc(o.note)+'</span>':'')+'</button>'+
 '<div class="operate"><span>'+money(o.total)+' · '+(o.paid?'已收款':'到店付')+'</span>'+
 (done?b('detail:'+o.id,'已出餐','finish'):b((o.state?'detail:':'accept:')+o.id,o.state?(o.kind==='打包'?'打包':'上菜'):'接单','step'))+'</div></article>'
}
function servingLines(o){
 const name=o.kind==='打包'?'打包':'上桌'
 return o.items.map(i=>{
 const n=handed(o,i)
 const button=(dir,label,disabled)=>b('portion:'+o.id+','+i.id+','+n+','+dir,label,dir===1?'primary':'lite','aria-label="'+esc(i.name)+(dir===1?name:'撤回')+'一份" '+(disabled?'disabled':''))
 return '<div class="serveRow"><div><b>'+esc(i.name)+'</b><small>已'+name+' '+n+' / '+i.n+'</small></div>'+button(-1,'撤回',!n)+button(1,'＋1',n>=i.n)+'</div>'
 }).join('')
}
function fullLabel(o){return o.kind==='打包'?'全部打包':'全部上桌'}
function detail(id){
 const o=orders.find(x=>x.id===id)
 if(!o||o.state===3)return notify('订单已取消或不在当前列表')
 open('<section id="orderDetail" data-id="'+id+'" data-state="'+o.state+'" data-progress="'+o.items.map(i=>i.served).join(',')+'">'+head(pad(o.desk)+' 桌 · #'+num(id))+
 '<p>'+o.kind+'　'+time(o.ts)+'　'+stages[o.state]+'</p>'+(o.state?servingLines(o):dishRows(o.items))+
 (o.note?'<div class="notice">'+esc(o.note)+'</div>':'')+
 '<div class="bill row">'+(o.paid?'已收款':'到店付款')+'<b>'+money(o.total)+'</b></div>'+
 (o.state<2?b((o.state?'serve:':'accept:')+id,o.state?fullLabel(o):'接单','primary wide'):'')+'</section>')
 modal.scrollTop=0
}
function showTotals(){
 const items=sums().map(([name,n])=>({name,n}))
 open('<section id="sumDetail">'+head('待做合计')+'<p>含全部待接单和制作中的菜品</p>'+(dishRows(items)||'暂无待做菜品')+'</section>')
}
function drawBoard(){
 const grid=$('#tickets')
 if(!grid)return
 const list=queue(),counts=[0,0,0]
 for(const o of orders)if(o.state<3)counts[o.state]++
 $('#stages').innerHTML=['进行中',...stages].map((name,i)=>b('stage:'+(i-1),name+' <strong>'+([counts[0]+counts[1],...counts][i])+'</strong>',board.filter===i-1?'chosen':'','aria-label="'+name+'" aria-pressed="'+(board.filter===i-1)+'"')).join('')
 const sum=sums()
 $('.totals').innerHTML=b('sum','待做合计 '+icon('M9 5l7 7-7 7',15),'','aria-label="待做合计"')+'<div>'+(sum.map(([name,n])=>'<span>'+esc(name)+' <b>× '+n+'</b></span>').join('')||'暂无待做菜品')+'</div>'
 // 计算保留下单信息、两行菜品、备注和触控操作区所需的空间。
 grid.classList.toggle('dense',board.dense)
 const cols=Math.max(1,Math.floor((grid.clientWidth+10)/(board.dense?590:295)))
 const rows=Math.max(1,Math.floor((grid.clientHeight+(board.dense?6:10))/(board.dense?(grid.clientWidth<552?90:68):181)))
 const size=cols*rows
 board.page=Math.floor(board.page*board.size/size)
 board.size=size
 const pages=Math.max(1,Math.ceil(list.length/size))
 board.page=Math.max(0,Math.min(board.page,pages-1))
 const visible=list.slice(board.page*size,(board.page+1)*size)
 const latest=orders.find(o=>o.id===board.newId&&o.state===0)
 if(!latest||visible.includes(latest))board.newId=0
 $('.pages').innerHTML=(board.newId?b('latest','新单 #'+num(board.newId),'latest','aria-label="跳到新单"'):'')+
 b('prev',icon('M15 5l-7 7 7 7',18),'','aria-label="上一页" '+(!board.page?'disabled':''))+
 '<span aria-live="polite">'+(board.page+1)+' / '+pages+'</span>'+
 b('next',icon('M9 5l7 7-7 7',18),'','aria-label="下一页" '+(board.page===pages-1?'disabled':''))
 grid.style.setProperty('--cols',cols);grid.style.setProperty('--rows',rows)
 grid.innerHTML=visible.map(orderCard).join('')||'<div class="kempty">'+bowl+'<b>'+(board.filter<0?'等待新订单':'暂无'+stages[board.filter]+'订单')+'</b></div>'
 // 未展示完整的菜品或备注时，让店员先看全单再操作。
 for(const [n,card] of [...grid.querySelectorAll('.ticket')].entries()){
 const o=visible[n],btn=card.querySelector('.step')
 const cut=[...card.querySelectorAll('.knote,.kitem span,.foodList,.kitem')].some(x=>x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1)
 if((cut||o.items.length>2)&&btn){
 btn.dataset.act='detail:'+o.id;btn.textContent=o.items.length>2?'看全 '+o.items.length+' 项':'看全单'
 }
 }
}
function tickets(){
 const active=orders.filter(o=>o.state<2)
 const recent=active.find(o=>o.state===0&&!lastIds.has(o.id))
 if(recent){
 if(board.loaded)board.newId=recent.id
 if(sound)beep()
 }
 board.loaded=true;lastIds=new Set(active.map(o=>o.id))
 drawBoard()
 const info=$('#orderDetail')
 if(modal.open&&info){
 const current=orders.find(o=>o.id===Number(info.dataset.id))
 if(!current||current.state===3){close();notify('订单已取消或移出列表')}
 else if(current.state!==Number(info.dataset.state)||info.dataset.progress!==current.items.map(i=>i.served).join(',')){const y=modal.scrollTop;detail(current.id);modal.scrollTop=y}
 }
 if(modal.open&&$('#sumDetail'))showTotals()
}

function beep(){
 for(const [i,f] of [660,880].entries()){
 const tone=sound.createOscillator(),g=sound.createGain(),t=sound.currentTime+.2*i
 tone.frequency.value=f;g.gain.value=.14;tone.connect(g);g.connect(sound.destination);tone.start(t);tone.stop(t+.16)
 }
}
async function refresh(){
 if(guest||view==='desk1'){
 const data=await api('menu')
 if(JSON.stringify(data)!==JSON.stringify(menu)){menu=data;if(guest){drawMenu();if($('#review'))review()}else manager()}
 }
 if(guest&&token)await refreshMine()
 if(kds||view==='desk2'){
 const next=await api('orders')
 if(JSON.stringify(next)!==lastJSON){orders=next;lastJSON=JSON.stringify(next);if(kds)tickets();else if(view==='desk2')cashier()}
 if(kds)for(const o of orders.filter(x=>!x.seen&&x.state===0))await api('update',{op:'收到',id:o.id})
 }
}
if(!guest&&!kds){
 const probe=()=>{if(view==='desk0'&&!document.hidden&&qrData)qrPage('auto').catch(()=>notify('网络检测失败，请点击刷新网络'))}
 window.addEventListener('online',probe)
 window.addEventListener('focus',probe)
 setInterval(probe,15000)
}
async function tick(){
 try{await refresh();if($('#net')){$('#net').className='online';$('#net').textContent=guest?'':'已连接'}}
 catch(e){if($('#net')){$('#net').textContent='连接异常';$('#net').className='error'};if(!main.dataset.error)notify(e.message);main.dataset.error=1}
 setTimeout(tick,1000)
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button[data-act]');if(!el||el.disabled)return
 const [a,v]=el.dataset.act.split(':'),id=Number(v)
 try{
 switch(a){
 case 'cat':filter=v;drawMenu();break
 case 'large':document.body.classList.toggle('large');customer();break
 case 'kind':kind=v;drawMenu();break
 case 'add':case 'minus':adjust(id,a==='add'?1:-1);break
 case 'ask':ask();break
 case 'quick':await recommend(v);break
 case 'take':
 if(rec.ids.some((id,n)=>dish(id)?.sold||dish(id)?.v!==rec.versions[n]))return notify('菜单已更新，请重新询问')
 rec.ids.forEach(x=>adjust(x,1));close();break
 case 'speak':
 if(!window.speechSynthesis)return notify('此设备不支持朗读，请看文字')
 speechSynthesis.cancel();const voice=new SpeechSynthesisUtterance(answer);voice.onerror=()=>{if($('#answer'))$('#answer').insertAdjacentHTML('beforeend','<p>无法朗读，请看上方文字。</p>')};voice.lang='zh-CN';speechSynthesis.speak(voice);break
 case 'review':review();break
 case 'remove':delete cart[id];drawMenu();if(lines().length)review();else close();break
 case 'ack':for(const i of lines())cart[i.id]={...dish(i.id),n:i.n};drawMenu();review();break
 case 'submit':await submit();break
 case 'abandon':if(confirm('已向店员确认订单情况？')){sessionStorage.removeItem(pending);key=uid();close()}break
 case 'mine':status();window.scrollTo(0,0);await refreshMine();break
 case 'again':track='';customer();window.scrollTo(0,0);break
 case 'close':if($('#note'))note=$('#note').value;close();break
 case 'tab':if(id===3){window.open('/kitchen','_blank','noopener');break}await desk(id);await refresh();break
 case 'print':window.print();break
 case 'backup':notify('备份已保存到门店目录 '+(await api('backup')).name);break
 case 'staff':open(head('后厨专用码')+'<p>仅供店员扫码，可查看订单和接单。服务重启后需重新配对，请勿外传。</p><div class="staff">'+qrData.staff+'</div>');break
 case 'edit':edit(id);break
 case 'sold':{const m=dish(id);menu=await api('edit',{...m,sold:1-m.sold});manager();notify('已更新在售状态');break}
 case 'pay':case 'cancel':{
 const o=orders.find(x=>x.id===id)
 open(head('#'+num(id)+' · '+money(o.total))+'<p>'+(a==='pay'?'请核对实际到账金额，此操作仅做收款记录。':'请先通知后厨停止制作。')+'</p>'+b((a==='pay'?'paid:':'void:')+id,a==='pay'?'确认已收款':'确认取消','primary wide'));break}
 case 'density':
 board.dense=!board.dense;el.textContent=board.dense?'卡片':'列表'
 sessionStorage.setItem('kdsDense',board.dense?'yes':'no');drawBoard();break
 case 'stage':board.filter=id;board.page=0;drawBoard();break
 case 'prev':case 'next':board.page+=a==='next'?1:-1;drawBoard();break
 case 'latest':board.filter=0;board.page=Math.floor(queue().findIndex(o=>o.id===board.newId)/board.size);drawBoard();break
 case 'detail':
 if(el.classList.contains('step')&&board.tap&&performance.now()-board.tap.ts<480&&Math.hypot(e.clientX-board.tap.x,e.clientY-board.tap.y)<38)break
 detail(id);break
 case 'sum':showTotals();break
 case 'portion':{
 const [oid,item,from,step]=v.split(',').map(Number)
 if(e.detail>1||el.disabled)return
 el.disabled=true
 try{await api('update',{id:oid,op:'进度',item,from,to:from+step});await refresh()}
 finally{el.disabled=false}
 break
 }
 case 'accept':case 'serve':
 // 防止点位重排或按钮切换后，双击误操作下一单或直接出餐。
 const tap=board.tap
 if(el.dataset.pending||e.detail>1||(tap&&e.detail&&performance.now()-tap.ts<480&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<38))return
 board.tap={ts:performance.now(),x:e.clientX,y:e.clientY}
 el.dataset.pending='1';el.disabled=true
 try{
 await api('update',{id,op:a==='accept'?'接单':'出餐'})
 close();await refresh()
 }finally{el.disabled=false;delete el.dataset.pending}
 break
 case 'refreshNet':await qrPage('manual');break
 case 'paid':case 'void':
 await api('update',{id,op:a==='paid'?'收款':'取消'});close();await refresh();break
 case 'sound':
 if(sound){sound.close();sound=null;el.textContent='开启声音'}
 else{sound=new AudioContext();await sound.resume();beep();el.textContent='关闭声音'}break
 }
 }catch(err){notify(err.message)}
})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 if(e.target.id==='ask')return recommend($('#ask input').value)
 if(e.target.id==='edit'){
 const obj=Object.fromEntries(new FormData(e.target))
 try{menu=await api('edit',{...editTarget,...obj,price:Math.round(Number(obj.price)*100),pic:Number(obj.pic)});close();manager();notify('菜品已保存')}
 catch(err){$('#edit .error').textContent=err.message}
 }
})
document.addEventListener('change',e=>{
 if(e.target.id==='table')deskNo=Number(e.target.value)
 else if(e.target.id==='network')network=e.target.value
 else return
 qrPage().catch(e=>notify(e.message))
})
modal.addEventListener('cancel',e=>{if(sessionStorage.getItem(pending))e.preventDefault()})
document.body.className=guest?'guest':kds?'kds':'desk'
if(guest){
 if(!token)main.innerHTML='<section class="receipt">'+brand+'<p>请扫描桌上的点餐码进入菜单。</p></section>'
 else {customer();if(sessionStorage.getItem(pending))submit()}
}else if(kds)kitchen()
else desk(1).catch(e=>notify(e.message))
tick()

