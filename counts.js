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
  for (const post of posts) {
    let facts = {};
    try { facts = JSON.parse(post.dataset.quietXFacts || '{}') ?? {}; } catch {}
    const bodies = [...post.querySelectorAll('[data-testid="tweetText"]')];
    const quotedBody = bodies.find(el => el.closest('[role="link"], [data-testid="quoteTweet"]')) ?? bodies[1];
    const text = bodies.find(el => el !== quotedBody)?.textContent ?? '';
    const decision = evaluateRules(config.groups, facts, config.keywords, text);
    const quote = facts.quote ?? {};
    const quoted = evaluateRules(config.groups, {
      ...quote,
      chinese: quote.chinese ?? (quotedBody?.lang ? /^zh(?:-|$)/i.test(quotedBody.lang) : undefined)
    }, config.keywords, quotedBody?.textContent || quote.text || '');
    const hide = quoted.reason.startsWith('match-');
    post.toggleAttribute('data-quiet-x-hidden', hide);
    if (hide) {
      const direct = decision.reason.startsWith('match-') ? ' / Post · ' + decision.label : '';
      decision.label = 'Hidden · Quoted post · ' + quoted.label + direct;
      decision.reason = quoted.reason;
      const quoteId = quote.id ?? quotedBody?.closest('[role="link"], [data-testid="quoteTweet"]')
        ?.querySelector('a[href*="/status/"]')?.pathname.match(/\/status\/(\d+)/)?.[1];
      if (/^\d{1,25}$/.test(quoteId)) decision.quoteUrl = 'https://x.com/i/status/' + quoteId;
    }
    decision.hidden = hide;
    const path = post.querySelector('[data-testid="User-Name"] time')?.closest('a')?.pathname ??
      post.querySelector('time')?.closest('a')?.pathname;
    const id = path?.match(/\/status\/(\d+)/)?.[1] ?? String(facts.id ?? '');
    if (/^\d{1,25}$/.test(id)) decision.id = id;
    if (decision.id && decision.reason.startsWith('match-') && !chrome.extension.inIncognitoContext) {
      const key = 'match:' + id;
      if (recorded.get(key) !== decision.label + decision.quoteUrl) {
        recorded.set(key, decision.label + decision.quoteUrl);
        entries[key] = {url:'https://x.com/i/status/' + id, label:decision.label, quoteUrl:decision.quoteUrl, time:Date.now()};
        if (recorded.size > 5000) recorded.delete(recorded.keys().next().value);
      }
    }
    decision.text = Array.from(text.trim()).slice(0,150).join('');
    decisions.set(post, decision);
    const {reason} = decision;
    if (post.dataset.quietXReason !== reason) post.dataset.quietXReason = reason;
  }
  record(entries);
}

let timer;
function update() {
  timer = null;
  if (config) counts();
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
    const handle = post.querySelector('[data-testid="User-Name"]')?.textContent.match(/@[\w]{1,15}/)?.[0];
    return {
      handle,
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
