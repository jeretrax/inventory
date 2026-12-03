'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {createServer,seed}=require('./server.cjs');
const {createCustomerDirectory}=require('./customers.cjs');
test('inline partial saves preserve hidden fields and billing review; Bill to accepts only directory IDs',async t=>{
 const rows=seed();const item=rows.find(r=>r.category==='Desktops & Laptops');item.billingChecked=true;item.fields.Y='Keep this hidden note';
 const directory={async list(){return {enabled:true,available:true,items:[{id:'42',name:'Example MSP',number:'TC',internal:true},{id:'77',name:'Example Customer',number:'EC'}]};}};
 const server=createServer({initial:rows,customerDirectory:directory});server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});
 const base='http://127.0.0.1:'+server.address().port;
 const post=data=>fetch(base+'/record',{method:'POST',body:new URLSearchParams({id:item.id,category:item.category,...data}),redirect:'manual'});
 let result=await fetch(base+'/record?id='+item.id);let html=await result.text();
 assert.match(html,/select name="billToCustomerId"/);assert.match(html,/value="autotask:42"/);assert.match(html,/Example MSP/);
 result=await post({f_M:'Inline model',billingChecked:'1'});assert.equal(result.status,303);
 html=await fetch(base+'/record?id='+item.id).then(r=>r.text());assert.match(html,/Inline model/);assert.match(html,/Keep this hidden note/);assert.match(html,/name="billingChecked" value="1" checked/);
 result=await post({f_C:'Invented customer',billingChecked:'1'});assert.equal(result.status,422);
 result=await post({billToCustomerId:'autotask:99999',billingChecked:'1'});assert.equal(result.status,422);
 result=await post({billToCustomerId:'autotask:42',billingChecked:'1'});assert.equal(result.status,303);
 html=await fetch(base+'/record?id='+item.id).then(r=>r.text());assert.match(html,/value="autotask:42" selected/);
 result=await fetch(base+'/inline.js');assert.equal(result.status,200);assert.match(result.headers.get('content-security-policy'),/connect-src 'self'/);assert.match(await result.text(),/Only changed cells/);
});
test('missing Autotask credentials do not invent a customer list',async()=>{
 const directory=createCustomerDirectory({env:{},fetcher(){throw Error('Should not call API');}});
 const state=await directory.list();assert.equal(state.available,false);assert.deepEqual(state.items,[]);
});
test('Autotask directory filters active customers and includes actual internal account; credentials stay in requests',async()=>{
 const calls=[];
 const fetcher=async(url,options)=>{
  calls.push({url:String(url),options});
  const data=String(url).includes('zoneInformation')?{url:'https://webservices2.autotask.net/atservicesrest/',ci:1}:String(url).endsWith('/fields')?{fields:[{name:'companyType',picklistValues:[{label:'Customer',value:1},{label:'Vendor',value:2}]}]}:{items:[{id:10,companyName:'Customer A',companyType:1,isActive:true},{id:11,companyName:'Vendor B',companyType:2,isActive:true},{id:12,companyName:'Inactive',companyType:1,isActive:false},{id:13,companyName:'Example MSP',companyType:2,isActive:true}]};
  return {ok:true,json:async()=>data};
 };
 const directory=createCustomerDirectory({env:{INVENTORY_BILL_TO_DIRECTORY:'true',AUTOTASK_INTERNAL_COMPANY_NAME:'Example MSP',AUTOTASK_USERNAME:'test',AUTOTASK_SECRET:'secret-for-test',AUTOTASK_INTEGRATION_CODE:'test-code'},fetcher});
 const state=await directory.list();assert.equal(state.available,true);assert.deepEqual(state.items.map(x=>x.id),['13','10']);assert.equal(state.items[0].internal,true);assert.doesNotMatch(JSON.stringify(state),/secret-for-test|test-code/);
 await directory.list();assert.equal(calls.length,3);
});

test('Bill to stays free text when the optional directory is deferred',async t=>{
 const rows=seed(),item=rows.find(r=>r.category==='Desktops & Laptops');
 const server=createServer({initial:rows,customerDirectory:createCustomerDirectory({env:{}})});server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});
 const base='http://127.0.0.1:'+server.address().port;
 let html=await fetch(base+'/record?id='+item.id).then(r=>r.text());assert.doesNotMatch(html,/select name="billToCustomerId"/);assert.match(html,/name="f_C"/);
 const result=await fetch(base+'/record',{method:'POST',body:new URLSearchParams({id:item.id,category:item.category,f_C:'Example Internal'}),redirect:'manual'});assert.equal(result.status,303);
 html=await fetch(base+'/record?id='+item.id).then(r=>r.text());assert.match(html,/Example Internal/);
});
