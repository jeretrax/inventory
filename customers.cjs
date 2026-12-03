'use strict';
// Read-only customer directory. Credentials stay on the server; only IDs/names reach the UI.
function createCustomerDirectory({env=process.env,fetcher=fetch}={}) {
  let cache=null, flight=null;
  const username=env.AUTOTASK_USERNAME, secret=env.AUTOTASK_SECRET, code=env.AUTOTASK_INTEGRATION_CODE;
  async function request(url, headers={}, body) {
    const u=new URL(url);
    if(u.protocol!=='https:'||!/^webservices\d*\.autotask\.net$/.test(u.hostname)||u.port||u.username||u.password) throw Error('Unexpected Autotask endpoint.');
    const response=await fetcher(u,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(10000),headers:{Accept:'application/json',...headers,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    if(!response.ok)throw Error('Autotask customer read failed.');
    return response.json();
  }
  async function refresh() {
    if(env.INVENTORY_BILL_TO_DIRECTORY!=='true')return {enabled:false,available:false,items:[]};
    if(!username||!secret||!code) return {enabled:true,available:false,items:[],message:'Autotask customer connection is not configured. Existing Bill to values are preserved.'};
    const zone=await request('https://webservices.autotask.net/atservicesrest/v1.0/zoneInformation?user='+encodeURIComponent(username));
    const base=new URL(zone.url);
    if(base.protocol!=='https:'||!/^webservices\d*\.autotask\.net$/.test(base.hostname)||base.port||base.username||base.password||base.pathname.replace(/\/$/,'')!=='/atservicesrest'||base.search||base.hash)throw Error('Unexpected Autotask zone.');
    const root=base.href.replace(/\/$/,'')+'/v1.0';
    const headers={UserName:username,Secret:secret,ApiIntegrationCode:code};
    const meta=await request(root+'/Companies/entityInformation/fields',headers);
    const fields=Array.isArray(meta)?meta:meta.fields;
    const types=fields?.find(f=>f.name==='companyType')?.picklistValues;
    const allowed=new Set((types||[]).filter(v=>/^(customer|client|internal)$/i.test(v.label)).map(v=>String(v.value)));
    if(!allowed.size)throw Error('Autotask customer types could not be identified.');
    let cursor=0;const companies=[];
    for(let page=0;page<200;page++){
      const result=await request(root+'/Companies/query',headers,{MaxRecords:500,IncludeFields:['id','companyName','companyNumber','companyType','isActive'],filter:[{op:'gt',field:'id',value:cursor}]});
      if(!Array.isArray(result.items))throw Error('Unexpected Autotask customer response.');
      if(!result.items.length)break;
      for(const item of result.items){
        if(!Number.isSafeInteger(item.id)||item.id<=cursor)throw Error('Invalid Autotask paging order.');
        cursor=item.id;
        const internal=String(item.id)===String(env.AUTOTASK_INTERNAL_COMPANY_ID||'')||(env.AUTOTASK_INTERNAL_COMPANY_NAME&&String(item.companyName).trim().toLowerCase()===env.AUTOTASK_INTERNAL_COMPANY_NAME.trim().toLowerCase());
        if(item.isActive&&(allowed.has(String(item.companyType))||internal)&&typeof item.companyName==='string'&&item.companyName.trim()) companies.push({id:String(item.id),name:internal&&env.AUTOTASK_INTERNAL_COMPANY_NAME?env.AUTOTASK_INTERNAL_COMPANY_NAME:item.companyName,number:String(item.companyNumber||''),internal});
      }
      if(!result.pageDetails?.nextPageUrl&&result.items.length<500)break;
      if(page===199)throw Error('Autotask customer list exceeds its safe page limit.');
    }
    return {enabled:true,available:true,items:companies.sort((a,b)=>Number(b.internal)-Number(a.internal)||a.name.localeCompare(b.name)),checkedAt:new Date().toISOString(),source:'Autotask'};
  }
  return {async list(){
    if(cache&&Date.now()-cache.at<300000)return cache.value;
    if(!flight)flight=refresh().then(value=>{cache={at:Date.now(),value};return value;}).catch(()=>({enabled:true,available:false,items:[],message:'Autotask customers are temporarily unavailable. Existing Bill to values are preserved.'})).finally(()=>{flight=null;});
    return flight;
  }};
}
module.exports={createCustomerDirectory};
