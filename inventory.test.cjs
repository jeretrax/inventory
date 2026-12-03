
'use strict';
const assert=require('node:assert/strict');
const {once}=require('node:events');
const test=require('node:test');
const {createServer,seed,SCHEMA,inStock,qtyDelta}=require('./server.cjs');
test('inventory, direct fulfillment, reconciliation, and safe local edits over HTTP',async(t)=>{
 const instance=createServer();instance.listen(0,'127.0.0.1');await once(instance,'listening');
 t.after(()=>new Promise(resolve=>{instance.close(resolve);instance.closeAllConnections();}));
 const base='http://127.0.0.1:'+instance.address().port;
 const get=p=>fetch(base+p).then(async r=>[r.status,await r.text()]);
 const submit=(data,headers={})=>fetch(base+'/record',{method:'POST',body:new URLSearchParams(data),redirect:'manual',headers});
 let result=await get('/hardware');
 assert.equal(result[0],200);
 assert.match(result[1],/Inventory &amp; Purchasing/);
 assert.equal(Object.keys(SCHEMA).length,12);
 for(const [cat,cols] of Object.entries(SCHEMA)){
   const p=cat==='Subscriptions'?'/subscriptions':'/hardware?cat='+encodeURIComponent(cat);
   const [status,html]=await get(p);assert.equal(status,200);
   for(const col of cols)assert.match(html,new RegExp('Grid column '+col.id+'"'));
 }
 result=await get('/hardware?stock=1');
 assert.match(result[1],/DEMO-001/);assert.doesNotMatch(result[1],/DEMO-002/);
 assert.equal(seed().filter(inStock).length,11);
 result=await get('/hardware?q=000102&sort=T&dir=desc');
 assert.match(result[1],/aria-sort="descending"/);assert.match(result[1],/DEMO-002/);assert.doesNotMatch(result[1],/DEMO-001/);
 result=await get('/billing');
 assert.match(result[1],/SAMPLE-TICKET-102/);assert.match(result[1],/SAMPLE-AGREEMENT-A/);assert.match(result[1],/SAMPLE-INV-102/);
 assert.match(result[1],/Usage above billed/);assert.match(result[1],/Reviewed link/);
 assert.equal(qtyDelta(seed().find(r=>r.category==='Subscriptions')),2);
 let r=await submit({id:'DEMO-002',category:'Desktops & Laptops',status:'3',routing:'direct',ticket:'SAMPLE-TICKET-102',f_J:'2026-11-24'});
 assert.equal(r.status,422);assert.match(await r.text(),/bypass office stock/);
 r=await submit({category:'Desktops & Laptops',status:'2',routing:'office',f_M:'&lt;PILOT&gt;'});
 assert.equal(r.status,422);assert.match(await r.text(),/Ordered on and Supplier order/);
 r=await submit({id:'DEMO-001',category:'Desktops & Laptops',status:'3',routing:'office',f_J:'2026-11-24',f_M:'<b>Safe sample</b>',f_T:'500.00',f_U:'9999'});
 assert.equal(r.status,303);const html=(await get(r.headers.get('location')))[1];
 assert.match(html,/&lt;b&gt;Safe sample&lt;\/b&gt;/);assert.match(html,/600\.00/);assert.doesNotMatch(html,/>9999</);
 r=await submit({id:'DEMO-013',category:'Subscriptions',status:'6',f_B:'Example Client',f_F:'Synthetic secret test only',f_N:'SAMPLE-PSA-99',committed:'10',consumed:'12',billed:'12',billingChecked:'1'});
 assert.equal(r.status,303);
 result=await get('/subscriptions');assert.doesNotMatch(result[1],/Synthetic secret test only/);assert.match(result[1],/Not stored/);
 result=await get('/billing?open=1');assert.doesNotMatch(result[1],/SAMPLE-PSA-99/);
 r=await submit({category:'Desktops & Laptops'},{origin:'https://example.invalid'});assert.equal(r.status,403);
 assert.equal((await get('/health'))[1],'{"status":"ok","mode":"synthetic"}');
});
