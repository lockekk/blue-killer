(() => {
  // Responses can contain long quoted posts. Bound both count and retained text.
  const records = new Map();
  let cachedChars = 0;
  function remember(id, facts) {
    const size = JSON.stringify(facts).length;
    cachedChars -= records.get(id)?.size ?? 0;
    records.delete(id);
    records.set(id, {...facts, size});
    cachedChars += size;
    while (records.size > 1500 || (cachedChars > 1000000 && records.size > 1)) {
      const oldest = records.keys().next().value;
      cachedChars -= records.get(oldest).size;
      records.delete(oldest);
    }
  }

  // Opened replies can be rendered from X's in-memory cache without a new request.
  function renderedTweet(post, id) {
    const key = Object.keys(post).find(k => k.startsWith('__reactFiber$'));
    let node = post[key];
    for (let i = 0; node && i < 24; i++, node = node.return) {
      const props = node.memoizedProps;
      const tweet = props?.tweet ?? props?.data?.tweet;
      if (!tweet?.user) continue;
      const tweetId = tweet.id_str ?? tweet.rest_id;
      if (tweetId && (!id || String(tweetId) === id)) return tweet;
    }
  }

  function signals(item) {
    const user = item.user ?? item.core?.user_results?.result;
    return {
      screenName: user?.core?.screen_name ?? user?.legacy?.screen_name ?? user?.screen_name,
      blue: user?.is_blue_verified ?? user?.legacy?.is_blue_verified,
      type: user?.verification?.verified_type ?? user?.legacy?.verified_type ?? user?.verified_type,
      following: user?.relationship_perspectives?.following ?? user?.legacy?.following ?? user?.following,
      lang: item.legacy?.lang ?? item.lang
    };
  }

  function quoteOf(item, depth = 0) {
    if (depth >= 10) return;
    const result = item?.quoted_status_result?.result ?? item?.quoted_status ?? item?.quotedStatus;
    const quote = result?.tweet ?? result;
    const id = quote?.rest_id ?? quote?.id_str ?? item?.legacy?.quoted_status_id_str ?? item?.quoted_status_id_str;
    if (!quote && !id) return;
    return {
      id, ...signals(quote ?? {}), quote: quoteOf(quote, depth + 1),
      text: quote?.note_tweet?.note_tweet_results?.result?.text ?? quote?.legacy?.full_text ??
        quote?.full_text ?? quote?.text,
      ad: Boolean(quote?.promotedMetadata || quote?.promoted_metadata)
    };
  }

  function authorFacts(local, data, language) {
    const lang = local.lang ?? data?.lang ?? language;
    const type = local.type ?? data?.type;
    const following = local.following ?? data?.following;
    return {
      screenName: local.screenName ?? data?.screenName,
      blue: ['Business', 'Government'].includes(type) ? false : local.blue ?? data?.blue,
      unfollowed: typeof following === 'boolean' ? !following : undefined,
      chinese: lang ? /^zh(?:-|$)/i.test(lang) : undefined
    };
  }

  function quoteFacts(local, remote, seen = new Set(), depth = 0) {
    if ((!local && !remote) || depth >= 10) return;
    const id = local?.id ?? remote?.id;
    if (id && seen.has(String(id))) return;
    if (id) seen.add(String(id));
    if (local?.id && remote?.id && String(local.id) !== String(remote.id)) remote = undefined;
    const stored = records.get(String(id));
    // Partial quote records must not erase known follow or badge fields.
    const fallback = {...stored};
    for (const [key, value] of Object.entries(remote ?? {})) {
      if (value != null) fallback[key] = value;
    }
    return {
      id, ...authorFacts(local ?? {}, fallback),
      ad: Boolean(local?.ad || remote?.ad || stored?.ad),
      text: local?.text ?? remote?.text,
      quote: quoteFacts(local?.quote, fallback.quote, seen, depth + 1)
    };
  }

  const article = 'article[data-testid="tweet"]';
  // The isolated content script owns the switch. This script runs in X's page.
  // Skip these routes even before the isolated script has read the preferences.
  const paused = () => document.documentElement?.hasAttribute('data-quiet-x-paused') ||
    (!document.documentElement?.hasAttribute('data-quiet-x-include-history-lists') && /^\/(?:i\/(?:history|lists)|notifications)(?:\/|$)/.test(globalThis.location?.pathname ?? ''));
  // Older Firefox versions lack Navigation API events for same-document changes.
  if (!window.navigation && window.history) {
    for (const name of ['pushState','replaceState']) {
      const original = history[name];
      history[name] = function (...args) {
        const result = original.apply(this, args);
        document.dispatchEvent(new Event('quiet-x-route'));
        return result;
      };
    }
  }
  const dirty = new Set();
  let pending = false;
  let all = false;

  function changed(mutations) {
    if (paused()) return;
    for (const mutation of mutations) {
      const target = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
      if (!target || (mutation.type === 'characterData' && target.closest('time'))) continue;
      const post = target.closest(article);
      if (post) dirty.add(post);
      else {
        if (mutation.type === 'attributes') target.querySelectorAll(article).forEach(el => dirty.add(el));
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches(article)) dirty.add(node);
          else node.querySelectorAll(article).forEach(el => dirty.add(el));
        }
      }
    }
    if (dirty.size) schedule(false);
  }

  function schedule(full = true) {
    all ||= full;
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      scan();
    });
  }

  // Populate facts synchronously before the isolated script reports the resumed tab.
  document.addEventListener('quiet-x-resume', () => {
    all = true;
    scan();
  });
  function scan() {
    if (paused()) {
      dirty.clear();
      return;
    }
    const posts = all ? document.querySelectorAll(article) : [...dirty].filter(el => el.isConnected);
    dirty.clear();
    all = false;
    for (const post of posts) {
      const time = [...post.querySelectorAll('time')].find(el =>
        !el.closest('[role="link"], [data-testid="quoteTweet"]'));
      const href = time?.closest('a')?.pathname;
      const id = href?.match(/\/status\/(\d+)/)?.[1];
      const placement = post.closest('[data-testid="placementTracking"]') ||
        post.querySelector('[data-testid="placementTracking"]');
      const ad = placement ||
        [...post.querySelectorAll('span')].some(span =>
          /^(Ad|Promoted|广告|廣告|推广|推廣)$/.test(span.textContent.trim()) &&
          !span.closest('[data-testid="tweetText"], [data-testid="User-Name"], [role="link"], a'));
      const rendered = renderedTweet(post, id);
      const data = records.get(id ?? String(rendered?.id_str ?? rendered?.rest_id));
      const quote = quoteFacts(quoteOf(rendered), data?.quote);
      const body = post.querySelector('[data-testid="tweetText"]');
      const facts = JSON.stringify({
        id: id ?? rendered?.id_str ?? rendered?.rest_id,
        quote,
        ...authorFacts(signals(rendered ?? {}), data, body?.closest('[role="link"]') ? undefined : body?.lang),
        ad: Boolean(data?.ad || ad),
        source: data?.ad ? 'promotion' : placement ? 'placement' : ad ? 'label' : undefined
      });
      if (post.dataset.quietXFacts !== facts) post.dataset.quietXFacts = facts;
    }
  }

  function inspect(value) {
    if (!value || typeof value !== 'object') return;
    const tweet = value.tweet_results?.result ?? value.tweetResult?.result ??
      (value.__typename === 'Tweet' ? value : null);
    const item = tweet?.tweet ?? tweet;
    if (item?.rest_id) {
      const id = String(item.rest_id);
      const ad = Boolean(value.promotedMetadata || value.promoted_metadata || records.get(id)?.ad);
      remember(id, { ...signals(item), ad, quote: quoteOf(item) ?? records.get(id)?.quote });
      schedule();
    }
    for (const child of Object.values(value)) inspect(child);
  }

  // Only read responses the page already requested.
  const graphql = /^https:\/\/(?:api\.)?(?:x|twitter)\.com\/(?:i\/api\/)?graphql\//;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', () => {
      if (paused() || !graphql.test(this.responseURL)) return;
      try {
        inspect(this.responseType === 'json' ? this.response : JSON.parse(this.responseText));
      } catch { /* Ignore non-JSON responses. */ }
    }, { once: true });
    return send.apply(this, args);
  };
  const fetch = window.fetch;
  window.fetch = function (...args) {
    const result = fetch.apply(this, args);
    result.then(response => {
      if (!paused() && graphql.test(response.url)) return response.clone().json().then(inspect);
    }).catch(() => {});
    return result;
  };

  new MutationObserver(changed).observe(document, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['href', 'data-testid']
  });
  schedule();
})();
