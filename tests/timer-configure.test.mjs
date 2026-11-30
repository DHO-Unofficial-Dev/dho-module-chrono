// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,reduce,canPause,validateState} from '../module/shared/timer-model.js';
import {registrationCommand} from '../module/shared/registration.js';
function setup(){let s=createState();for(const kind of ['item','tarot'])s=reduce(s,registrationCommand({item:{providerModuleId:'app.dhoport.vault',id:kind==='tarot'?'item:2':'item:1',name:kind,description:'',iconHandle:null},groupId:s.groups[0].id,kind,durationMs:kind==='tarot'?10800000:86400000}),1000);return s;}
const act=(s,i,type,extra={},now=1000)=>reduce(s,{type,id:s.timers[i].id,expectedVersion:s.timers[i].version,...extra},now);
test('일시정지 설정은 기간과 독립적이며 기존 타롯 기본 동작을 보존한다',()=>{
 let s=setup();assert.equal(canPause(s.timers[0]),false);assert.equal(canPause(s.timers[1]),true);
 s=act(s,0,'configure',{patch:{pauseEnabled:true}});s=act(s,0,'start');s=act(s,0,'pause');assert.equal(s.timers[0].durationMs,86400000);
 s=act(s,0,'configure',{patch:{pauseEnabled:false}});assert.equal(s.timers[0].status,'paused');s=act(s,0,'resume');assert.throws(()=>act(s,0,'pause'));
 s=act(s,1,'configure',{patch:{pauseEnabled:false}});assert.equal(canPause(s.timers[1]),false);assert.equal(s.timers[1].durationMs,10800000);
 assert.throws(()=>act(s,0,'configure',{patch:{pauseEnabled:'yes'}}));
});
test('공통 저장은 이름·만료일·연결을 함께 적용하고 실패하면 원본을 유지한다',()=>{
 let s=act(setup(),0,'start');const before=structuredClone(s);
 const payload={patch:{name:'변경',pauseEnabled:true},time:{expiresAt:200000},linkedIds:[s.timers[1].id]};
 const next=act(s,0,'configure',payload);assert.equal(next.timers[0].name,'변경');assert.equal(next.timers[0].expiresAt,200000);assert.equal(next.startLinks.length,1);assert.deepEqual(s,before);
 assert.throws(()=>act(s,0,'configure',{...payload,linkedIds:[crypto.randomUUID()]}));assert.deepEqual(s,before);
 assert.throws(()=>act(s,0,'configure',{...payload,time:{expiresAt:200000,id:s.timers[1].id}}));
 assert.throws(()=>reduce(next,{type:'configure',id:s.timers[0].id,expectedVersion:s.timers[0].version,patch:{name:'오래된 저장'}},2000),{code:'timer-conflict'});
});
test('시간을 편집하지 않은 저장은 일시정지 잔여시간과 만료 상태를 유지한다',()=>{
 let s=act(setup(),1,'start');s=act(s,1,'pause');const left=s.timers[1].remainingMs;
 s=act(s,1,'configure',{patch:{name:'변경'}},999999);assert.equal(s.timers[1].remainingMs,left);
 s=act(s,0,'start');s=act(s,0,'edit',{remainingMs:0});const expires=s.timers[0].expiresAt;
 s=act(s,0,'configure',{patch:{name:'만료된 항목'}},999999);assert.equal(s.timers[0].expiresAt,expires);assert.deepEqual(validateState(s),s);
});
