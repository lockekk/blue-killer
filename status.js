// A single global badge reflects the same distinct URLs as Saved matches.
let revision = 0;
async function updateTotal() {
  const current = ++revision;
  const [keys, {language}] = await Promise.all([
    chrome.storage.local.getKeys(), chrome.storage.local.get('language')
  ]);
  if (current !== revision) return;
  const total = keys.filter(key => key.startsWith('match:')).length;
  chrome.action.setBadgeText({text:total ? String(total) : ''});
  chrome.action.setTitle({title:'blue-killer · ' + (language === 'zh' ? '已保存 ' + total + ' 条匹配记录' : total + ' saved matches')});
}
chrome.storage.onChanged.addListener(changes => {
  if (changes.language || Object.keys(changes).some(k =>
    k.startsWith('match:') && (!changes[k].oldValue || !changes[k].newValue))) updateTotal();
});
chrome.runtime.onStartup.addListener(updateTotal);
chrome.runtime.onInstalled.addListener(updateTotal);
updateTotal();
