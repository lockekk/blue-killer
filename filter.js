(() => {
  const records = new Map();
  const reasons = new WeakMap();
  console.info('[Quiet X] active 0.2.1');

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
      blue: user?.is_blue_verified ?? user?.legacy?.is_blue_verified,
      type: user?.verification?.verified_type ?? user?.legacy?.verified_type ?? user?.verified_type,
      following: user?.relationship_perspectives?.following ?? user?.legacy?.following ?? user?.following,
      lang: item.legacy?.lang ?? item.lang
    };
  }

  function decide(ad, data, rendered, post) {
    if (ad || data?.ad) return 'hide-ad';
    if (!data && !rendered) return 'keep-no-data';
    const local = signals(rendered ?? {});
    const lang = local.lang ?? data?.lang ?? post.querySelector('[data-testid="tweetText"]')?.lang;
    if (!lang) return 'keep-language-unknown';
    if (!/^zh(?:-|$)/i.test(lang)) return 'keep-other-language';
    const type = local.type ?? data?.type;
    if (['Business', 'Government'].includes(type)) return 'keep-organization';
    const blue = local.blue ?? data?.blue;
    if (blue !== true) return blue === false ? 'keep-no-blue' : 'keep-blue-unknown';
    const following = local.following ?? data?.following;
    if (following === true) return 'keep-followed';
    return following === false ? 'hide-blue-zh-unfollowed' : 'keep-follow-unknown';
  }
  let pending = false;

  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      for (const post of document.querySelectorAll('article[data-testid="tweet"]')) {
        const href = post.querySelector('[data-testid="User-Name"] time')?.closest('a')?.pathname ??
          post.querySelector('time')?.closest('a')?.pathname;
        const id = href?.match(/\/status\/(\d+)/)?.[1];
        const placement = post.closest('[data-testid="placementTracking"]') ||
          post.querySelector('[data-testid="placementTracking"]');
        const ad = placement ||
          [...post.querySelectorAll('span')].some(span =>
            /^(Ad|Promoted|广告|廣告|推广|推廣)$/.test(span.textContent.trim()) &&
            !span.closest('[data-testid="tweetText"], [data-testid="User-Name"], [role="link"], a'));
        const rendered = renderedTweet(post, id);
        const data = records.get(id ?? String(rendered?.id_str ?? rendered?.rest_id));
        const reason = decide(ad, data, rendered, post);
        if (reason === 'hide-ad') {
          post.dataset.quietXAd = data?.ad ? 'promotion' : placement ? 'placement' : 'label';
        }
        post.toggleAttribute('data-quiet-x-hidden', reason.startsWith('hide-'));
        if (reasons.get(post) !== reason) {
          reasons.set(post, reason);
          post.setAttribute('data-quiet-x-reason', reason);
          console.info('[Quiet X]', reason, rendered ? 'page' : data ? 'network' : 'markup');
        }
      }
    });
  }

  function inspect(value) {
    if (!value || typeof value !== 'object') return;
    const tweet = value.tweet_results?.result ?? value.tweetResult?.result ??
      (value.__typename === 'Tweet' ? value : null);
    const item = tweet?.tweet ?? tweet;
    if (item?.rest_id) {
      const id = String(item.rest_id);
      const ad = Boolean(value.promotedMetadata || value.promoted_metadata || records.get(id)?.ad);
      records.set(id, { ...signals(item), ad });
      if (records.size > 10000) records.delete(records.keys().next().value);
      schedule();
    }
    for (const child of Object.values(value)) inspect(child);
  }

  // Only read responses the page already requested.
  const graphql = /^https:\/\/(?:api\.)?(?:x|twitter)\.com\/(?:i\/api\/)?graphql\//;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', () => {
      if (!graphql.test(this.responseURL)) return;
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
      if (graphql.test(response.url)) return response.clone().json().then(inspect);
    }).catch(() => {});
    return result;
  };

  new MutationObserver(schedule).observe(document, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['href', 'data-testid']
  });
  schedule();
})();
