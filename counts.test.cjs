const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

function fixture(local) {
  let stopped = false;
  const runtime = {id:'fixture', onMessage:{addListener(){}}};
  const context = vm.createContext({
    chrome:{runtime,storage:{local:{get:async()=>({}), ...local},onChanged:{addListener(){}}}},
    MutationObserver:class { observe(){} disconnect(){stopped=true;} },
    document:{querySelectorAll:()=>[]}, preferenceKeys:[], settings:s=>s
  });
  vm.runInContext(fs.readFileSync(__dirname+'/counts.js','utf8'),context);
  return {runtime, stopped:()=>stopped, run:code=>vm.runInContext(code,context)};
}

test('a stale tab stops processing mutations', async () => {
  const f = fixture({});
  await new Promise(setImmediate);
  f.runtime.id = undefined;
  f.run('update()');
  assert.ok(f.stopped());
});

for (const method of ['get','set']) {
  test('reload during storage.'+method+' stops the old observer', async () => {
    const f = fixture({[method](){throw Error('Extension context invalidated.')}});
    if (method === 'set') await f.run('record({post:1})');
    assert.ok(f.stopped());
  });
}

test('storage quota failure stays visible and retryable', async () => {
  const f = fixture({set:async()=>{throw Error('quota')}});
  await f.run('recorded.set("post",1); record({post:1})');
  assert.equal(f.run('saveError && !recorded.has("post")'), true);
  assert.equal(f.stopped(), false);
});
