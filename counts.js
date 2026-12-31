function counts() {
  const posts = document.querySelectorAll('article[data-testid="tweet"]');
  let ads = 0, matches = 0, missing = 0, follow = 0;
  for (const post of posts) {
    const reason = post.dataset.quietXReason;
    if (reason === 'hide-ad') ads++;
    else if (reason === 'hide-blue-zh-unfollowed') matches++;
    else if (reason === 'keep-follow-unknown') follow++;
    else if (!reason || reason === 'keep-no-data' || reason.endsWith('-unknown')) missing++;
  }
  return { total: posts.length, ads, matches, missing, follow };
}

let last, timer;
function update() {
  timer = null;
  const report = counts();
  const key = JSON.stringify(report);
  if (last !== key && chrome.runtime.id) {
    last = key;
    chrome.runtime.sendMessage(report);
  }
}
new MutationObserver(() => {
  timer ??= setTimeout(update, 300);
}).observe(document, { subtree: true, childList: true, attributes: true,
  attributeFilter: ['data-quiet-x-reason'] });
chrome.runtime.onMessage.addListener(message => {
  if (typeof message === 'string') window.alert(message);
});
update();
