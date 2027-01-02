const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const cases = [
  ['zh', true, false, true],
  ['zh-Hant', true, false, true],
  ['zh', true, true, false],
  ['zh', true, undefined, false],
  ['zh', false, false, false],
  ['en', true, false, true],
  [undefined, true, false, true],
  ['en', false, true, true, 'Ad'],
  ['zh', false, false, true, '广告'],
  ['en', false, false, false, 'Ad', true],
];
const posts = cases.map(([, , , , label, body], i) => ({
  querySelector: s => s === 'time' ? {closest: () => ({pathname: '/person/status/'+i})} : null,
  closest: () => null,
  querySelectorAll: s => s === 'time' ? [{closest: tag => tag === 'a' ? {pathname:'/person/status/'+i} : null}] : label ? [{textContent: label, closest: () => body}] : [],
  dataset: {},
  setAttribute() {},
  toggleAttribute(key, value) { this.hidden = value; }
}));
const xhr = class {
  send() { this.load(); }
  addEventListener(_, callback) { this.load = callback; }
};
vm.runInNewContext(fs.readFileSync(__dirname+'/filter.js','utf8'), {
  window: {}, XMLHttpRequest: xhr, MutationObserver: class { observe() {} },
  document: {querySelectorAll: () => posts, addEventListener() {}}, requestAnimationFrame: fn => fn()
});
const request = new xhr();
request.responseURL = 'https://x.com/i/api/graphql/id/HomeTimeline';
request.responseText = JSON.stringify(cases.map(([lang, blue, following], i) => ({
  tweet_results: {result: {rest_id: String(i), legacy: {lang},
    core: {user_results: {result: {is_blue_verified: blue, relationship_perspectives: {following}}}}
  }}
})));
request.send();
const decide = vm.runInNewContext(fs.readFileSync(__dirname+'/rules.js','utf8') +
  '\n(facts, groups) => evaluateRules(settings({groups}).groups, facts).reason.startsWith("match-")');
posts.forEach((post,i) => assert.equal(decide(JSON.parse(post.dataset.quietXFacts)), cases[i][3], 'case '+i));
const chineseOnly = [{keys:['blue','unfollowed','chinese']}];
assert.equal(decide(JSON.parse(posts[0].dataset.quietXFacts), chineseOnly), true);
assert.equal(decide(JSON.parse(posts[5].dataset.quietXFacts), chineseOnly), false);
for (const mode of ['all','any']) {
  for (const blue of [true,false,undefined]) {
    for (const chinese of [true,false,undefined]) {
      const expected = mode === 'all' ? blue && chinese : blue || chinese;
      assert.equal(decide({blue,chinese}, [{mode,keys:['blue','chinese']}]), Boolean(expected));
    }
  }
}
assert.equal(decide({ad:true}, []), false);
assert.equal(decide({blue:true}, [{mode:'all',keys:[]}]), false);
request.responseText = JSON.stringify({tweet_results:{result:{
  rest_id:'5', legacy:{lang:'en'},
  quoted_status_result:{result:{tweet:{rest_id:'99', legacy:{lang:'zh',full_text:'原文'},
    core:{user_results:{result:{is_blue_verified:true,legacy:{following:false}}}}}}}
}}});
request.send();
const outer = JSON.parse(posts[5].dataset.quietXFacts);
assert.equal(decide(outer), false);
assert.equal(decide(outer.quote), true);
assert.equal(outer.quote.id, '99');

const {evaluateRules, matchesEntry} = vm.runInNewContext(
  fs.readFileSync(__dirname+'/rules.js','utf8') + '\n({evaluateRules, matchesEntry})');
for (const text of ['bitcoin', 'BITCOIN', 'BitCoin']) {
  assert.equal(evaluateRules([], {}, ['Bitcoin'], text).reason, 'match-rule');
  assert.equal(matchesEntry('bItCoIn', null, text), true);
}

const pageMatch = vm.runInNewContext(fs.readFileSync(__dirname+'/rules.js','utf8') + '\npageMatch');
assert.equal(pageMatch({grok:true}, 'I grok this'), undefined);
assert.equal(pageMatch({grok:true}, 'Ask @grok'), 'Grok mention');
assert.equal(pageMatch({grok:true}, 'I grok this. What about Grok?'), 'Grok mention');
for (const text of ['Can Grok summarize this?', 'Talk to Grok about it', 'According to Grok, yes', 'You Grok users']) {
  assert.equal(pageMatch({grok:true},text),'Grok mention');
}
const settings = vm.runInNewContext(fs.readFileSync(__dirname+'/rules.js','utf8') + '\nsettings');
assert.equal(settings({}).hideDirect,true);
assert.equal(settings({groups:[]}).hideDirect,true);
assert.equal(settings({hideDirect:false}).hideDirect,false);

// Recent metadata survives cache pressure. Old entries can be fetched again.
request.responseText = JSON.stringify(Array.from({length:1501}, (_, i) => ({
  __typename:'Tweet', rest_id:String(i), user:{is_blue_verified:true}
})));
request.send();
assert.equal(JSON.parse(posts[0].dataset.quietXFacts).blue, undefined);
assert.equal(JSON.parse(posts[1].dataset.quietXFacts).blue, true);
