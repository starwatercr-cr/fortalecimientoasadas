import {test} from 'node:test';
import assert from 'node:assert/strict';
import {countPending,config} from '../netlify/functions/negative-deadline-email.mjs';

test('daily reminder counts only open deadlines and does not request contact details',async()=>{
  assert.equal(config.schedule,'0 14 * * *');
  const count=await countPending({base:'https://example.supabase.co',key:'sb_secret_test',today:'2026-12-18',fetcher:async url=>{
    assert.match(url,/select=timeline:details-%3Etimeline/);
    assert(!url.includes('phone')&&!url.includes('email'));
    return {ok:true,json:async()=>[{timeline:[{dueDate:'2026-12-17',completedAt:null},{dueDate:'2026-12-18',completedAt:null},{dueDate:'2026-12-18',completedAt:'2026-12-18'},{dueDate:'2026-12-19',completedAt:null}]}]};
  }});
  assert.equal(count,2);
});
