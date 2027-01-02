const api = globalThis.browser ?? globalThis.chrome;
let config;
let excluded = false;
function skipPage() {
  const path = globalThis.location?.pathname ?? '';
  return Boolean(config?.skipHistoryLists && /^\/(?:i\/(?:history|lists)|notifications)(?:\/|$)/.test(path));
}
const recorded = new Map();
let saveError = false;
let historyFull = false;
const historyBudget = 8 * 1024 * 1024;
// Chrome can leave an old content script running after an extension reload.
function staleContext(error) {
  if (api.runtime?.id && !error?.message?.includes('Extension context invalidated')) return false;
  observer.disconnect();
  globalThis.navigation?.removeEventListener('currententrychange', routeChanged);
  globalThis.removeEventListener?.('popstate', routeChanged);
  document.removeEventListener?.('quiet-x-route', routeChanged);
  if (timer != null) cancelAnimationFrame(timer);
  config = undefined;
  return true;
}

async function record(entries) {
  if (!Object.keys(entries).length) return;
  try {
    // Preserve existing history and leave room for settings and concurrent tabs.
    const bytes = new TextEncoder().encode(JSON.stringify(entries)).length;
    if (historyFull || await api.storage.local.getBytesInUse(null) + bytes > historyBudget) {
      historyFull = true;
      return;
    }
    if (config?.enabled === false || skipPage()) {
      for (const key of Object.keys(entries)) recorded.delete(key);
      return;
    }
    await api.storage.local.set(entries);
    saveError = false;
  } catch (error) {
    if (staleContext(error)) return;
    saveError = true;
    for (const key of Object.keys(entries)) recorded.delete(key);
  }
}
const decisions = new WeakMap();
// X positions its mobile broadcast row below a fixed toolbar. The feed starts
// after a separate, empty spacer, which must keep the toolbar's actual height.
let liveBar, liveSpacer;
function resizeSpacer() {
  if (liveSpacer && liveBar?.offsetHeight) {
    liveSpacer.style.setProperty('--quiet-x-toolbar', liveBar.offsetHeight + 'px');
  }
}
const toolbarObserver = globalThis.ResizeObserver && new ResizeObserver(resizeSpacer);
function syncLiveBar() {
  const bar = document.querySelector?.('[data-testid="TopNavBar"]');
  const row = bar?.nextElementSibling;
  const live = row?.querySelector('[role="grid"] nav [data-testid="pill-contents-container"]');
  const spacer = live && document.querySelector('header[role="banner"] > div:only-child:empty[style*="height"]');
  if (liveSpacer === spacer && liveBar === bar) return;
  toolbarObserver?.disconnect();
  liveSpacer?.style.removeProperty('--quiet-x-toolbar');
  liveBar = bar;
  liveSpacer = spacer;
  if (spacer) {
    resizeSpacer();
    toolbarObserver?.observe(bar);
  }
}
// Hide the smallest matching control or message, never its enclosing timeline.
const controls = 'button, [role="button"], a, [role="menuitem"], [role="tab"]';
function cleanPage(root) {
  const targets = new Set();
  const heading = 'h2, [role="heading"]';
  const headings = root.matches?.(heading) ? [root] : root.querySelectorAll(heading);
  for (const el of headings) {
    if (!/^(Live on X|X 直播|X 上的直播|X 上的直播空間)$/i.test(el.textContent.trim())) continue;
    const panel = el.closest('aside, section, [role="region"]');
    if (panel && !panel.closest('article') && !panel.querySelector('article, textarea') &&
        panel.querySelectorAll(heading).length === 1) targets.add(panel);
  }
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
function openedPostId() {
  return globalThis.location?.pathname.match(/^\/(?:i\/web|[\w]+)\/status\/(\d+)(?:\/|$)/)?.[1];
}
let openedId = openedPostId();
function counts(posts) {
  const entries = {};
  for (const post of posts) {
    let facts = {};
    try { facts = JSON.parse(post.dataset.quietXFacts || '{}') ?? {}; } catch {}
    const quoteSelector = '[role="link"], [data-testid="quoteTweet"]';
    const insideQuote = el => el.closest(quoteSelector);
    const parts = [...post.querySelectorAll('[data-testid="tweetText"], [data-testid="User-Name"]')];
    const body = parts.find(el => el.dataset.testid === 'tweetText' && !insideQuote(el));
    const name = parts.find(el => el.dataset.testid === 'User-Name' && !insideQuote(el));
    const text = body?.textContent ?? '';
    const handle = authorHandle(name, facts.screenName);
    // Preserve each quote's place even if it has a name and media but no text.
    const cards = new Map();
    for (const part of parts) {
      const container = insideQuote(part);
      if (!container) continue;
      if (!cards.has(container)) cards.set(container, {container});
      cards.get(container)[part.dataset.testid] = part;
    }
    const levels = [...cards.values()];
    const quotes = [];
    let nested = facts.quote;
    for (let i = 0; i < 10 && (nested || levels[i]); i++) {
      const level = levels[i];
      const node = level?.tweetText;
      const quote = nested ?? {};
      quotes.push({
        facts: {...quote, chinese: quote.chinese ?? (node?.lang ? /^zh(?:-|$)/i.test(node.lang) : undefined)},
        handle: authorHandle(level?.['User-Name'], quote.screenName),
        text: quote.text || node?.textContent || '',
        node, container: level?.container
      });
      nested = quote.quote;
    }
    if (config.exceptions.some(entry => matchesEntry(entry, handle, text) ||
        quotes.some(q => matchesEntry(entry, q.handle, q.text) ||
          matchesEntry(entry, q.handle, q.node?.textContent || '')))) {
      post.removeAttribute('data-quiet-x-hidden');
      decisions.set(post, {reason:'keep-exception', label:'Exception', handle, id:facts.id,
        text:Array.from(text.trim()).slice(0,150).join('')});
      continue;
    }
    const decision = evaluateRules(config.groups, facts, config.keywords, text);
    decision.handle = handle;
    const listed = author => config.keywords.some(entry => entry.startsWith('@') &&
      matchesEntry(entry, author, '')) ? 'Listed author' : undefined;
    const directHit = listed(handle) || pageMatch(config, text + ' ' +
      (handle?.toLowerCase() === '@grok' ? '@grok ' : '') +
      [...post.querySelectorAll('a[href="/grok" i]')].filter(a => !a.closest('[role="link"], [data-testid="quoteTweet"]')).map(() => '@grok').join(' '));
    if (directHit) {
      decision.label = directHit + (decision.reason.startsWith('match-') ? ' / ' + decision.label : '');
      decision.reason = 'match-rule';
    }
    let hide = false;
    const notes = [];
    for (const [index, q] of quotes.entries()) {
      const quoted = evaluateRules(config.groups, q.facts, config.keywords, q.text);
      const hit = listed(q.handle) || pageMatch(config, q.text + ' ' + (q.handle || ''));
      const depth = index ? ' · #' + (index + 1) : '';
      if (!hit && !quoted.reason.startsWith('match-')) {
        notes.push('Quoted post' + depth + ' · ' + quoted.label);
        continue;
      }
      hide = true;
      const direct = decision.reason.startsWith('match-') ? ' / Post · ' + decision.label : '';
      decision.label = 'Quoted post' + depth + ' · ' + (hit || quoted.label) + direct;
      decision.reason = hit ? 'match-rule' : quoted.reason;
      const quoteLink = q.container && [...q.container.querySelectorAll('a[href*="/status/"]')]
        .find(link => insideQuote(link) === q.container);
      const quoteId = q.facts.id ?? quoteLink?.pathname.match(/\/status\/(\d+)/)?.[1];
      if (/^\d{1,25}$/.test(quoteId)) decision.quoteUrl = 'https://x.com/i/status/' + quoteId;
      break;
    }
    if (!hide && notes.length) decision.label += ' / ' + notes.join(' / ');
    const time = [...post.querySelectorAll('time')].find(el => !insideQuote(el));
    const path = time?.closest('a')?.pathname;
    const id = path?.match(/\/status\/(\d+)/)?.[1] ?? String(facts.id ?? '');
    if (/^\d{1,25}$/.test(id)) decision.id = id;
    const opened = decision.id && decision.id === openedId;
    decision.hidden = !opened && (hide || Boolean(directHit) ||
      (config.hideDirect && decision.reason.startsWith('match-')));
    post.toggleAttribute('data-quiet-x-hidden', decision.hidden);
    if (decision.hidden) decision.label = 'Hidden · ' + decision.label;
    if (opened && decision.reason.startsWith('match-')) decision.label = 'Opened post · ' + decision.label;
    if (decision.id && decision.reason.startsWith('match-') && !api.extension.inIncognitoContext) {
      const key = 'match:' + id;
      if (recorded.get(key) !== decision.label + decision.quoteUrl) {
        recorded.set(key, decision.label + decision.quoteUrl);
        entries[key] = {url:'https://x.com/i/status/' + id, label:decision.label, quoteUrl:decision.quoteUrl, time:Date.now()};
        if (recorded.size > 512) recorded.delete(recorded.keys().next().value);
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
  if (!config || config.enabled === false || excluded || staleContext()) return;
  syncLiveBar();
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
// X reuses articles when navigating between the feed and a thread.
function routeChanged() {
  if (!config) return;
  const next = openedPostId();
  if (excluded !== skipPage()) {
    openedId = next;
    applyPage();
    return;
  }
  if (next === openedId) return;
  openedId = next;
  update();
}
globalThis.navigation?.addEventListener('currententrychange', routeChanged);
globalThis.addEventListener?.('popstate', routeChanged);
document.addEventListener?.('quiet-x-route', routeChanged);
const observer = new MutationObserver(mutations => {
  routeChanged();
  if (excluded || !config?.enabled) return;
  for (const mutation of mutations) {
    const target = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
    if (!target || (mutation.type === 'characterData' && target.closest('time'))) continue;
    const container = target.closest(article) || target.closest(controls + ', aside, h2, [role="heading"], [data-quiet-x-ui]');
    if (container) dirty.add(container);
    else if (mutation.type === 'childList' && !target.matches('span, p, [dir="auto"]')) {
      for (const node of mutation.addedNodes) dirty.add(node.nodeType === 1 ? node : target);
    } else dirty.add(target);
  }
  if (dirty.size) timer ??= requestAnimationFrame(() => update(false));
});
const watchedKeys = [...preferenceKeys, 'enabled'];
// Return a snapshot only when the person opens the toolbar popup.
api.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'snapshot') return;
  // Read the latest saved settings even if the storage change event is still pending.
  load().then(() => respond({saveError, historyFull, excluded, posts:excluded || config?.enabled === false ? [] :
    Array.from(document.querySelectorAll(article), post => decisions.get(post))}), () => respond(null));
  return true;
});
async function load() {
  try {
    const saved = await api.storage.local.get(watchedKeys);
    config = {...settings(saved), enabled:saved.enabled !== false};
  } catch (error) {
    if (!staleContext(error)) throw error;
    return;
  }
  applyPage();
}
function applyPage() {
  excluded = skipPage();
  openedId = openedPostId();
  const root = document.documentElement;
  const startIncluded = root && !config.skipHistoryLists && !root.hasAttribute('data-quiet-x-include-history-lists');
  root?.toggleAttribute('data-quiet-x-include-history-lists', !config.skipHistoryLists);
  if (!config.enabled || excluded) {
    root?.setAttribute('data-quiet-x-paused', '');
    observer.disconnect();
    if (timer != null) cancelAnimationFrame(timer);
    timer = null;
    dirty.clear();
    for (const el of document.querySelectorAll('[data-quiet-x-hidden], [data-quiet-x-ui]')) {
      el.removeAttribute('data-quiet-x-hidden');
      el.removeAttribute('data-quiet-x-ui');
    }
    return;
  }
  if (root && (root.hasAttribute('data-quiet-x-paused') || startIncluded)) {
    root.removeAttribute('data-quiet-x-paused');
    document.dispatchEvent(new Event('quiet-x-resume'));
  }
  observer.observe(document, { subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['data-quiet-x-facts','href','aria-label','title','data-testid'] });
  update();
}
api.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const key of Object.keys(changes)) {
    if (!key.startsWith('match:') || changes[key].newValue !== undefined) continue;
    // Paused tabs also cached matches that never made it to disk.
    if (historyFull) recorded.clear();
    else recorded.delete(key);
    historyFull = false;
    saveError = false;
  }
  if (watchedKeys.some(key => changes[key])) load();
});
load();
