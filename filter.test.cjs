const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const cases = [
  ['zh', true, false, true],
  ['zh-Hant', true, false, true],
  ['zh', true, true, false],
  ['zh', true, undefined, false],
  ['zh', false, false, false],
  ['en', true, false, false],
  ['en', false, true, true, 'Ad'],
  ['zh', false, false, true, '广告'],
  ['en', false, false, false, 'Ad', true],
];
const posts = cases.map(([, , , , label, body], i) => ({
  querySelector: s => s === 'time' ? {closest: () => ({pathname: '/person/status/'+i})} : null,
  closest: () => null,
  querySelectorAll: () => label ? [{textContent: label, closest: () => body}] : [],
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
  document: {querySelectorAll: () => posts}, requestAnimationFrame: fn => fn()
});
const request = new xhr();
request.responseURL = 'https://x.com/i/api/graphql/id/HomeTimeline';
request.responseText = JSON.stringify(cases.map(([lang, blue, following], i) => ({
  tweet_results: {result: {rest_id: String(i), legacy: {lang},
    core: {user_results: {result: {is_blue_verified: blue, relationship_perspectives: {following}}}}
  }}
})));
request.send();
posts.forEach((post,i) => assert.equal(post.hidden, cases[i][3], 'case '+i));
