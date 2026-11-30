// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,reduce,validateState} from '../module/shared/timer-model.js';
import {registrationCommand} from '../module/shared/registration.js';
function setup(){let s=createState();for(let i=0;i<3;i++)s=reduce(s,registrationCommand({item:{providerModuleId:'app.dhoport.vault',id:`item:${i}`,name:`항목${i}`,description:'',iconHandle:null},groupId:s.groups[0].id,kind:'item',durationMs:86400000}),1000);return s;}
const act=(s,i,type,extra={},now=1000)=>reduce(s,{type,id:s.timers[i].id,expectedVersion:s.timers[i].version,...extra},now);
const hide=(s,i,hidden=true)=>act(s,i,'settings',{patch:{hidden}});
test('기존 타이머는 표시 상태로 복원하고 잘못된 숨김 값은 거절한다',()=>{
 const s=setup();for(const t of s.timers)delete t.hidden;
 assert(validateState(s).timers.every(t=>t.hidden===false));
 for(const hidden of [null,0,'false'])assert.throws(()=>hide(s,0,hidden),{code:'invalid-storage'});
});
test('숨김·복원은 실행 시간과 연결·그룹 순서를 그대로 보존한다',()=>{
 let s=setup();s=act(s,0,'link-start',{ids:[s.timers[1].id]});s=act(s,0,'start');
 const original=structuredClone(s);s=hide(s,0);const hiddenVersion=s.timers[0].version;s=hide(s,0,false);
 assert.deepEqual(s.groups,original.groups);assert.deepEqual(s.startLinks,original.startLinks);
 assert.deepEqual({...s.timers[0],version:original.timers[0].version},original.timers[0]);
 assert.throws(()=>reduce(s,{type:'settings',id:s.timers[0].id,expectedVersion:hiddenVersion,patch:{hidden:true}},2000),{code:'timer-conflict'});
});
test('연결 시작은 숨긴 항목을 건너뛰고 복원 후 다시 포함한다',()=>{
 let s=setup();s=act(s,0,'link-start',{ids:[s.timers[1].id,s.timers[2].id]});s=hide(s,1);
 const hidden=structuredClone(s.timers[1]);s=act(s,0,'start');assert.deepEqual(s.timers[1],hidden);assert.equal(s.timers[2].status,'running');
 s=hide(s,1,false);s=act(s,0,'start',{},2000);assert.equal(s.timers[1].expiresAt,86402000);
});
