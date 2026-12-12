import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/gateway.mjs';
const ctx={waitUntil(){}};
const request=body=>new Request('https://gateway.test/flights',{method:'POST',headers:{Origin:'https://hellven73.github.io','Content-Type':'application/json'},body:JSON.stringify(body)});
const env={TRAVELPAYOUTS_TOKEN:'private-test-token',REQUEST_LIMITER:{limit:async()=>({success:true})}};
const body={origin:'SYD',destination:'MEL',month:'2027-01',currency:'AUD',oneWay:false};
test('flight endpoint fails clearly without a token and rejects invalid queries',async()=>{
 const a=await worker.fetch(request(body),{REQUEST_LIMITER:env.REQUEST_LIMITER},ctx);assert.equal(a.status,503);assert.match((await a.json()).error,/Travelpayouts/);
 for(const change of [{origin:'Sydney'},{destination:'SYD'},{month:'2027-13'},{currency:'XYZ'},{oneWay:'false'}])assert.equal((await worker.fetch(request({...body,...change}),env,ctx)).status,400);
});
test('fares preserve provider price, filter stale and mismatched results, and never expose the token',async()=>{
 const original=globalThis.fetch;
 let calls=0;
 const good={origin:'SYD',destination:'MEL',depart_date:'2027-01-05',return_date:'2027-01-12',found_at:new Date().toISOString(),actual:true,value:120,number_of_changes:0};
 globalThis.fetch=async(url,options)=>{calls++;const u=new URL(url);assert.equal(u.hostname,'api.travelpayouts.com');assert.equal(u.searchParams.get('currency'),'aud');assert.equal(u.searchParams.get('one_way'),'false');assert.equal(options.headers['X-Access-Token'],env.TRAVELPAYOUTS_TOKEN);assert.ok(!u.searchParams.has('token'));return Response.json({success:true,data:[good,{...good,actual:false},{...good,value:-1},{...good,destination:'BNE'},{...good,depart_date:'2027-02-01'},{...good,found_at:'2020-01-01'}]});};
 try{const r=await worker.fetch(request(body),env,ctx);assert.equal(r.status,200);const data=await r.json();assert.equal(data.fares.length,1);assert.equal(data.fares[0].amount,120);assert.equal(data.cached,true);assert.match(data.notice,/one adult/);assert.ok(!JSON.stringify(data).includes(env.TRAVELPAYOUTS_TOKEN));assert.equal(calls,1);}finally{globalThis.fetch=original;}
});
test('flight searches use native request limiter and do not consume AI allowance',async()=>{const r=await worker.fetch(request(body),{...env,REQUEST_LIMITER:{limit:async()=>({success:false})},AI_LIMITER:{limit(){throw Error('AI limiter should not run');}}},ctx);assert.equal(r.status,429);});
