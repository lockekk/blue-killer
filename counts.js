let config;
const recorded = new Map();
let saveError = false;
function record(entries) {
  if (!Object.keys(entries).length) return;
  chrome.storage.local.set(entries).then(() => { saveError = false; }).catch(() => {
    saveError = true;
    for (const key of Object.keys(entries)) recorded.delete(key);
  });
}
const decisions = new WeakMap();
function counts() {
  const posts = document.querySelectorAll('article[data-testid="tweet"]');
  const entries = {};
  let ads = 0, matches = 0, missing = 0, follow = 0;
  for (const post of posts) {
    let facts = {};
    try { facts = JSON.parse(post.dataset.quietXFacts || '{}') ?? {}; } catch {}
    const text = post.querySelector('[data-testid="tweetText"]')?.textContent ?? '';
    const decision = evaluateRules(config.groups, facts, config.keywords, text);
    const path = post.querySelector('[data-testid="User-Name"] time')?.closest('a')?.pathname ??
      post.querySelector('time')?.closest('a')?.pathname;
    const id = path?.match(/\/status\/(\d+)/)?.[1] ?? String(facts.id ?? '');
    if (/^\d{1,25}$/.test(id)) decision.id = id;
    if (decision.id && decision.reason.startsWith('match-') && !chrome.extension.inIncognitoContext) {
      const key = 'match:' + id;
      if (recorded.get(key) !== decision.label) {
        recorded.set(key, decision.label);
        entries[key] = {url:'https://x.com/i/status/' + id, label:decision.label, time:Date.now()};
        if (recorded.size > 5000) recorded.delete(recorded.keys().next().value);
      }
    }
    decisions.set(post, decision);
    const {reason} = decision;
    if (post.dataset.quietXReason !== reason) post.dataset.quietXReason = reason;
    if (reason === 'match-ad') ads++;
    else if (reason === 'match-rule') matches++;
    else if (reason === 'keep-follow-unknown') follow++;
    else if (!reason || reason === 'keep-no-data' || reason.endsWith('-unknown')) missing++;
  }
  record(entries);
  return { total: posts.length, ads, matches, missing, follow };
}

let last, timer;
function update() {
  timer = null;
  if (!config) return;
  const report = counts();
  const key = JSON.stringify(report);
  if (last !== key && chrome.runtime.id) {
    last = key;
    chrome.runtime.sendMessage(report);
  }
}
new MutationObserver(() => {
  timer ??= requestAnimationFrame(update);
}).observe(document, { subtree: true, childList: true, characterData: true, attributes: true,
  attributeFilter: ['data-quiet-x-facts','href'] });
// Return a snapshot only when the person opens the toolbar popup.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'snapshot') return;
  config = message.config;
  update();
  respond({saveError, posts:Array.from(document.querySelectorAll('article[data-testid="tweet"]'), post => {
    const text = post.querySelector('[data-testid="tweetText"]')?.textContent ||
      post.querySelector('img[alt]:not([alt=""])')?.alt || '';
    const handle = post.querySelector('[data-testid="User-Name"]')?.textContent.match(/@[\w]{1,15}/)?.[0];
    return {
      handle, text: Array.from(text.trim()).slice(0, 150).join(''),
      ...decisions.get(post)
    };
  })});
});
async function load() {
  config = settings(await chrome.storage.local.get(['groups','keywords']));
  update();
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.groups || changes.keywords)) load();
});
load();
