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
 check(d.name.trim()&&num(d.price,1,999900)&&!menu.some(x=>x.name===d.name&&x.id!==d.id),'请检查菜名和价格')
 if(i<0)menu.push({...d,id:menu.length+1,v:1})
 else {check(menu[i].v===d.v,'请刷新后再试');menu[i]={...d,v:d.v+1}}
 return save(menu)
 }
 default:throw Error('此项请使用门店版')
 }
}
