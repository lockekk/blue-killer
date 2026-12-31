(() => {
  const hidden = new Map();
  let pending = false;

  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      for (const post of document.querySelectorAll('article[data-testid="tweet"]')) {
        const href = post.querySelector('time')?.closest('a')?.pathname;
        const id = href?.match(/\/status\/(\d+)/)?.[1];
        const ad = post.closest('[data-testid="placementTracking"]') ||
          post.querySelector('[data-testid="placementTracking"]') ||
          [...post.querySelectorAll('span')].some(span =>
            /^(Ad|Promoted|广告|廣告|推广|推廣)$/.test(span.textContent.trim()) &&
            !span.closest('[data-testid="tweetText"], [data-testid="User-Name"], [role="link"], a'));
        post.toggleAttribute('data-quiet-x-hidden', Boolean(ad || hidden.get(id)));
      }
    });
  }

  function inspect(value) {
    if (!value || typeof value !== 'object') return;
    const tweet = value.tweet_results?.result;
    const item = tweet?.tweet ?? tweet;
    if (item?.rest_id) {
      const user = item.core?.user_results?.result;
      const blue = user?.is_blue_verified ?? user?.legacy?.is_blue_verified;
      const type = user?.verification?.verified_type ?? user?.legacy?.verified_type;
      const following = user?.relationship_perspectives?.following ?? user?.legacy?.following;
      const chinese = /^zh(?:-|$)/i.test(item.legacy?.lang ?? '');
      const hide = Boolean(value.promotedMetadata || value.promoted_metadata) ||
        (blue === true && !['Business', 'Government'].includes(type) &&
          following === false && chinese);
      hidden.set(String(item.rest_id), hide);
      if (hidden.size > 10000) hidden.delete(hidden.keys().next().value);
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
