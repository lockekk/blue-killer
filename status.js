const api = globalThis.browser ?? globalThis.chrome;
// A single global badge reflects the same distinct URLs as Saved matches.
let revision = 0;
async function updateTotal() {
  const current = ++revision;
  const [keys, {language}] = await Promise.all([
    api.storage.local.getKeys(), api.storage.local.get('language')
  ]);
  if (current !== revision) return;
  const total = keys.filter(key => key.startsWith('match:')).length;
  api.action.setBadgeText({text:total ? String(total) : ''});
  api.action.setTitle({title:'blue-killer · ' + (language === 'en' ? total + ' saved matches' : '已保存 ' + total + ' 条匹配记录')});
}
api.storage.onChanged.addListener(changes => {
  if (changes.language || Object.keys(changes).some(k =>
    k.startsWith('match:') && (!changes[k].oldValue || !changes[k].newValue))) updateTotal();
});
api.runtime.onStartup.addListener(updateTotal);
api.runtime.onInstalled.addListener(updateTotal);
updateTotal();
