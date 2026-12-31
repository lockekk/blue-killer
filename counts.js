let config;
const recorded = new Map();
let saveError = false;
let historyFull = false;
const historyBudget = 8 * 1024 * 1024;
// Chrome can leave an old content script running after an extension reload.
function staleContext(error) {
  if (chrome.runtime?.id && !error?.message?.includes('Extension context invalidated')) return false;
  observer.disconnect();
  if (timer != null) cancelAnimationFrame(timer);
  config = undefined;
  return true;
}

async function record(entries) {
  if (!Object.keys(entries).length) return;
  try {
    // Preserve existing history and leave room for settings and concurrent tabs.
    const bytes = new TextEncoder().encode(JSON.stringify(entries)).length;
    if (historyFull || await chrome.storage.local.getBytesInUse(null) + bytes > historyBudget) {
      historyFull = true;
      return;
    }
    await chrome.storage.local.set(entries);
    saveError = false;
  } catch (error) {
    if (staleContext(error)) return;
    saveError = true;
    for (const key of Object.keys(entries)) recorded.delete(key);
  }
}
const decisions = new WeakMap();
// Hide the smallest matching control or message, never its enclosing timeline.
const controls = 'button, [role="button"], a, [role="menuitem"], [role="tab"]';
function cleanPage(root) {
  const targets = new Set();
  if (config.grok || config.premium) {
    const selector = controls + ', [aria-label], [title], [data-testid*="grok" i], div:not([class]), p, span, [dir="auto"], [data-testid="premium-signup-tab"]';
    const candidates = root.matches?.(selector) ? [root, ...root.querySelectorAll(selector)] : root.querySelectorAll(selector);

    for (const el of candidates) {
      if (el.tagName === 'DIV' && !el.attributes.length && el.childElementCount) continue;
      if (el.closest('input, textarea, [contenteditable="true"], [data-testid="tweetText"]')) continue;
      const control = el.closest(controls);
      if (el.closest('article') && !control) continue;
      const path = el.getAttribute('href') || '';
      const name = el.getAttribute('data-testid') || '';
      const grokTool = config.grok && (/^\/(?:i\/)?grok(?:[/?#]|$)/i.test(path) || /grok/i.test(name));
      const premiumOffer = config.premium && (name === 'premium-signup-tab' ||
        /^\/i\/premium_sign_up/.test(path));
      const label = [el.getAttribute('aria-label'), el.title,
        el.childElementCount && !el.matches(controls + ', span, p, [dir="auto"]') ? '' : el.textContent].join(' ');
      if (!grokTool && !premiumOffer && !pageMatch(config, label)) continue;
      if (el.querySelector('article, textarea, [contenteditable="true"], [data-testid="tweetText"]')) continue;
      const offer = config.premium && el.closest('[data-testid="premium-signup-tab"], aside[aria-label*="Premium" i]');
      targets.add(offer || control || el);
    }
  }
  if (root.hasAttribute?.('data-quiet-x-ui') && !targets.has(root)) root.removeAttribute('data-quiet-x-ui');
  for (const el of root.querySelectorAll('[data-quiet-x-ui]')) {
    if (!targets.has(el)) el.removeAttribute('data-quiet-x-ui');
  }
  for (const el of targets) el.toggleAttribute('data-quiet-x-ui', true);
}

function authorHandle(name, screenName) {
  if (screenName && /^\w{1,15}$/.test(screenName)) return '@' + screenName;
  const path = name?.querySelector('a[href^="/"]')?.pathname;
  const user = path?.match(/^\/(\w{1,15})\/?$/)?.[1];
  if (user) return '@' + user;
  return name?.textContent.match(/@\w{1,15}(?!\w)/g)?.at(-1);
}

const article = 'article[data-testid="tweet"]';
function counts(posts) {
  const entries = {};
  for (const post of posts) {
    let facts = {};
    try { facts = JSON.parse(post.dataset.quietXFacts || '{}') ?? {}; } catch {}
    const bodies = [...post.querySelectorAll('[data-testid="tweetText"]')];
    const quotedBody = bodies.find(el => el.closest('[role="link"], [data-testid="quoteTweet"]')) ?? bodies[1];
    const text = bodies.find(el => el !== quotedBody)?.textContent ?? '';
    const quote = facts.quote ?? {};
    const names = [...post.querySelectorAll('[data-testid="User-Name"]')];
    const quoteName = names.find(el => el.closest('[role="link"], [data-testid="quoteTweet"]')) ?? names[1];
    const handle = authorHandle(names.find(el => el !== quoteName), facts.screenName);
    const quoteHandle = authorHandle(quoteName, quote.screenName);
    const quoteText = quotedBody?.textContent || quote.text || '';
    if (config.exceptions.some(entry => matchesEntry(entry, handle, text) ||
        matchesEntry(entry, quoteHandle, quoteText) || matchesEntry(entry, quoteHandle, quote.text || ''))) {
      post.removeAttribute('data-quiet-x-hidden');
      decisions.set(post, {reason:'keep-exception', label:'Exception', handle, id:facts.id,
        text:Array.from(text.trim()).slice(0,150).join('')});
      continue;
    }
    const decision = evaluateRules(config.groups, facts, config.keywords, text);
    decision.handle = handle;
    const listed = author => config.keywords.some(entry => entry.startsWith('@') &&
      matchesEntry(entry, author, '')) ? 'Listed author' : undefined;
    const quoted = evaluateRules(config.groups, {
      ...quote,
      chinese: quote.chinese ?? (quotedBody?.lang ? /^zh(?:-|$)/i.test(quotedBody.lang) : undefined)
    }, config.keywords, quoteText);
    const directHit = listed(handle) || pageMatch(config, text + ' ' +
      (handle?.toLowerCase() === '@grok' ? '@grok ' : '') +
      [...post.querySelectorAll('a[href="/grok" i]')].filter(a => !a.closest('[role="link"], [data-testid="quoteTweet"]')).map(() => '@grok').join(' '));
    const quoteHit = listed(quoteHandle) || pageMatch(config, (quotedBody?.textContent || '') + ' ' + (quote.text || ''));
    if (directHit) {
      decision.label = directHit + (decision.reason.startsWith('match-') ? ' / ' + decision.label : '');
      decision.reason = 'match-rule';
    }
    if (quoteHit) {
      quoted.label = quoteHit + (quoted.reason.startsWith('match-') ? ' / ' + quoted.label : '');
      quoted.reason = 'match-rule';
    }
    const hide = quoted.reason.startsWith('match-');
    post.toggleAttribute('data-quiet-x-hidden', hide || Boolean(directHit));
    if (hide) {
      const direct = decision.reason.startsWith('match-') ? ' / Post · ' + decision.label : '';
      decision.label = 'Hidden · Quoted post · ' + quoted.label + direct;
      decision.reason = quoted.reason;
      const quoteId = quote.id ?? quotedBody?.closest('[role="link"], [data-testid="quoteTweet"]')
        ?.querySelector('a[href*="/status/"]')?.pathname.match(/\/status\/(\d+)/)?.[1];
      if (/^\d{1,25}$/.test(quoteId)) decision.quoteUrl = 'https://x.com/i/status/' + quoteId;
    }
    if (directHit && !hide) decision.label = 'Hidden · ' + decision.label;
    decision.hidden = hide || Boolean(directHit);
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
  }
  record(entries);
}

let timer;
const dirty = new Set();
function update(full = true) {
  timer = null;
  if (!config || staleContext()) return;
  const posts = new Set();
  if (full) {
    cleanPage(document);
    document.querySelectorAll(article).forEach(post => posts.add(post));
  } else {
    for (const root of dirty) {
      if (!root.isConnected) continue;
      cleanPage(root);
      if (root.matches(article)) posts.add(root);
      else root.querySelectorAll(article).forEach(post => posts.add(post));
    }
  }
  dirty.clear();
  counts(posts);
}
const observer = new MutationObserver(mutations => {
  for (const mutation of mutations) {
    const target = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
    if (!target || (mutation.type === 'characterData' && target.closest('time'))) continue;
    const container = target.closest(article) || target.closest(controls + ', aside, [data-quiet-x-ui]');
    if (container) dirty.add(container);
    else if (mutation.type === 'childList' && !target.matches('span, p, [dir="auto"]')) {
      for (const node of mutation.addedNodes) dirty.add(node.nodeType === 1 ? node : target);
    } else dirty.add(target);
  }
  if (dirty.size) timer ??= requestAnimationFrame(() => update(false));
});
observer.observe(document, { subtree: true, childList: true, characterData: true, attributes: true,
  attributeFilter: ['data-quiet-x-facts','href','aria-label','title','data-testid'] });
// Return a snapshot only when the person opens the toolbar popup.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'snapshot') return;
  config = message.config;
  update();
  respond({saveError, historyFull, posts:Array.from(document.querySelectorAll('article[data-testid="tweet"]'), post => {
    return decisions.get(post);
  })});
});
async function load() {
  try {
    config = settings(await chrome.storage.local.get(preferenceKeys));
  } catch (error) {
    if (!staleContext(error)) throw error;
    return;
  }
  update();
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const key of Object.keys(changes)) {
    if (!key.startsWith('match:') || changes[key].newValue !== undefined) continue;
    // Paused tabs also cached matches that never made it to disk.
    if (historyFull) recorded.clear();
    else recorded.delete(key);
    historyFull = false;
    saveError = false;
  }
  if (preferenceKeys.some(key => changes[key])) load();
});
load();
