chrome.runtime.onMessage.addListener(({ total, ads, matches, missing, follow }, sender) => {
  const tabId = sender.tab.id;
  const title = total ? [
    'Quiet X Feed · ' + total + ' posts on this page',
    'Hidden ads: ' + ads,
    'Hidden Chinese posts from unfollowed blue checks: ' + matches,
    'Kept because follow status is unknown: ' + follow,
    'Other posts with missing data: ' + missing
  ].join('\n') : 'Quiet X Feed is active. Waiting for posts.';
  chrome.action.setTitle({ tabId, title });
  chrome.action.setBadgeText({ tabId, text: total ? String(ads + matches) : '…' });
});

chrome.action.onClicked.addListener(async ({ id: tabId }) => {
  const title = await chrome.action.getTitle({ tabId });
  try {
    await chrome.tabs.sendMessage(tabId, title);
  } catch {
    await chrome.action.setBadgeText({ tabId, text: '?' });
  }
});
