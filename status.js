// A single global badge reflects the same distinct URLs as Saved matches.
let revision = 0;
async function updateTotal() {
  const current = ++revision;
  const keys = await chrome.storage.local.getKeys();
  if (current !== revision) return;
  const total = keys.filter(key => key.startsWith('match:')).length;
  chrome.action.setBadgeText({text:String(total)});
  chrome.action.setTitle({title:'blue-killer · ' + total + ' saved matches'});
}
chrome.storage.onChanged.addListener(updateTotal);
chrome.runtime.onStartup.addListener(updateTotal);
chrome.runtime.onInstalled.addListener(updateTotal);
updateTotal();
