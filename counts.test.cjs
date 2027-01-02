const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

function fixture(local) {
  let stopped = false, changed;
  const runtime = {id:'fixture', onMessage:{addListener(){}}};
  const context = vm.createContext({
    TextEncoder, chrome:{runtime,storage:{local:{get:async()=>({}), getBytesInUse:async()=>0, ...local},onChanged:{addListener(fn){changed=fn;}}}},
    MutationObserver:class { observe(){} disconnect(){stopped=true;} },
    document:{querySelectorAll:()=>[]}, preferenceKeys:[], settings:s=>s
  });
  vm.runInContext(fs.readFileSync(__dirname+'/counts.js','utf8'),context);
  return {runtime, changed, stopped:()=>stopped, run:code=>vm.runInContext(code,context)};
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

test('history pauses before using the space reserved for settings', async () => {
  let writes = 0;
  const f = fixture({getBytesInUse:async()=>8*1024*1024-1,set:async()=>writes++});
  await f.run('record({post:1})');
  assert.equal(writes,0);
  assert.equal(f.run('historyFull'),true);
});

test('switching off during a storage check cancels the pending match and allows retry', async () => {
  let finishCheck, writes = 0;
  const f = fixture({getBytesInUse:()=>new Promise(resolve => {finishCheck=resolve;}),set:async()=>writes++});
  await new Promise(setImmediate);
  f.run('recorded.set("match:1","a")');
  const pending = f.run('record({"match:1":1})');
  f.run('config.enabled = false');
  finishCheck(0);
  await pending;
  assert.equal(writes,0);
  assert.equal(f.run('recorded.has("match:1")'),false);
});

test('history deletion invalidates matching entries in normal and paused tabs', () => {
  for (const paused of [false,true]) {
    const f = fixture({});
    f.run(`historyFull = ${paused}; recorded.set('match:1','a'); recorded.set('match:2','b')`);
    f.changed({'match:1':{oldValue:{}}}, 'local');
    assert.equal(f.run("recorded.has('match:1')"), false);
    assert.equal(f.run("recorded.has('match:2')"), !paused);
    assert.equal(f.run('historyFull'), false);
  }
});
